import { z } from 'zod';
import { catalog, templateIds } from './templates';
import {
  canonicalCollections,
  canonicalTags,
  prepareNote,
  type Library,
  type Mutation,
  type Note
} from './domain';

const limits = catalog.limits;
export const flashcardPacketSchema = z.strictObject({
  format: z.literal(catalog.format),
  version: z.literal(catalog.version),
  templateRevision: z.literal(catalog.revision),
  cards: z
    .array(
      z
        .strictObject({
          templateId: z.enum(templateIds),
          title: z.string().trim().min(1).max(limits.title),
          prompt: z.string().trim().min(1).max(limits.text),
          answer: z.string().max(limits.text),
          css: z.string().max(limits.css),
          tags: z.array(z.string().trim().min(1).max(limits.tag)).max(limits.groups),
          collections: z.array(z.string().trim().min(1).max(limits.collection)).max(limits.groups)
        })
        .superRefine((card, context) => {
          if (card.templateId !== 'cloze' && !card.answer.trim())
            context.addIssue({ code: 'custom', path: ['answer'], message: 'Answer is required.' });
          if (card.templateId !== 'html' && card.css.trim())
            context.addIssue({ code: 'custom', path: ['css'], message: 'CSS requires html.' });
          if (card.templateId === 'cloze') {
            const remainder = card.prompt.replace(/\{\{c[1-9]\d*::[^{}]+\}\}/g, '');
            if (remainder === card.prompt || remainder.includes('{{') || remainder.includes('}}'))
              context.addIssue({
                code: 'custom',
                path: ['prompt'],
                message: 'Invalid cloze syntax.'
              });
          }
          try {
            canonicalCollections(card.collections);
          } catch {
            context.addIssue({
              code: 'custom',
              path: ['collections'],
              message: 'Invalid collection path.'
            });
          }
        })
    )
    .min(1)
    .max(limits.batch)
});

export type FlashcardPacket = z.infer<typeof flashcardPacketSchema>;

function fingerprint(note: Pick<Note, 'kind' | 'title' | 'prompt' | 'answer' | 'css'>): string {
  return JSON.stringify([note.kind, note.title, note.prompt, note.answer, note.css]);
}

export function prepareFlashcardImport(
  input: unknown,
  library: Library,
  now = new Date()
): Extract<Mutation, { kind: 'importNotes' }> {
  // Parse every draft before generating any IDs or changing the library.
  const packet = flashcardPacketSchema.parse(input);
  const existing = new Map(library.notes.map((note) => [fingerprint(note), note]));
  const notes = new Map<string, Note>();
  const cards: Extract<Mutation, { kind: 'importNotes' }>['cards'] = [];
  for (const draft of packet.cards) {
    const content = {
      kind: draft.templateId,
      title: draft.title,
      prompt: draft.prompt,
      answer: draft.answer,
      css: draft.css
    };
    const key = fingerprint(content);
    const previous = existing.get(key);
    const collections = canonicalCollections([
      ...(previous?.collections ?? []),
      ...draft.collections
    ]);
    const note: Note = {
      ...content,
      id: previous?.id ?? crypto.randomUUID(),
      tags: canonicalTags([...(previous?.tags ?? []), ...draft.tags]),
      collections,
      collection: collections[0] ?? '',
      createdAt: previous?.createdAt ?? now.toISOString(),
      updatedAt: now.toISOString()
    };
    if (!previous) cards.push(...prepareNote(note, library, now).cards);
    notes.set(note.id, note);
    existing.set(key, note);
  }
  return { kind: 'importNotes', notes: [...notes.values()], cards };
}
