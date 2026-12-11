import { createEmptyCard, fsrs, generatorParameters, Rating, type Card as FsrsCard } from 'ts-fsrs';
import { z } from 'zod';
import { AppError } from './errors';
import type { MessageKey } from './i18n';
import { templateIds, templateLabels } from './templates';
import {
  normalizeCollectionPath,
  collectionRegistry,
  collectionContains
} from './collection-paths';

const collectionPathSchema = z.string().trim().min(1).max(1000);

const timestamp = z.iso.datetime();
export const noteSchema = z
  .object({
    id: z.string().min(1),
    kind: z.enum(templateIds),
    title: z.string().trim().min(1).max(200),
    prompt: z.string().trim().min(1).max(100_000),
    answer: z.string().max(100_000),
    css: z.string().max(20_000),
    tags: z.array(z.string().min(1).max(80)).max(100),
    collection: z.string().trim().max(1000).default(''),
    collections: z.array(collectionPathSchema).max(100).optional(),
    createdAt: timestamp,
    updatedAt: timestamp
  })
  .transform((note) => {
    const collections = canonicalCollections(
      note.collections ?? (note.collection ? [note.collection] : [])
    );
    return { ...note, collections, collection: collections[0] ?? '' };
  });

export const scheduleSchema = z.object({
  due: timestamp,
  stability: z.number().finite().nonnegative(),
  difficulty: z.number().finite().nonnegative(),
  elapsed_days: z.number().finite().nonnegative(),
  scheduled_days: z.number().finite().nonnegative(),
  learning_steps: z.number().int().nonnegative(),
  reps: z.number().int().nonnegative(),
  lapses: z.number().int().nonnegative(),
  state: z.number().int().min(0).max(3),
  last_review: timestamp.optional()
});

export const cardSchema = z.object({
  id: z.string().min(1),
  noteId: z.string().min(1),
  variant: z.string(),
  schedule: scheduleSchema,
  suspended: z.boolean(),
  retired: z.boolean().default(false),
  needsImprovement: z.boolean().default(false)
});
export const reviewSchema = z.object({
  id: z.string().min(1),
  cardId: z.string().min(1),
  reviewedAt: timestamp,
  rating: z.number().int().min(1).max(4),
  before: scheduleSchema,
  after: scheduleSchema,
  scheduler: z.literal('ts-fsrs@5.4.2'),
  parameters: z.record(z.string(), z.unknown())
});
export const librarySchema = z.object({
  version: z.literal(1),
  revision: z.number().int().nonnegative(),
  tags: z.array(z.string().trim().min(1).max(80)).default([]),
  collections: z.array(collectionPathSchema).default([]),
  notes: z.array(noteSchema),
  cards: z.array(cardSchema),
  reviews: z.array(reviewSchema)
});

export type Note = z.infer<typeof noteSchema>;
export type Card = z.infer<typeof cardSchema>;
export type Review = z.infer<typeof reviewSchema>;
export type Library = z.infer<typeof librarySchema>;
export type Grade = Rating.Again | Rating.Hard | Rating.Good | Rating.Easy;
export type Mutation =
  | { kind: 'saveNote'; note: Note; cards: Card[] }
  | { kind: 'importNotes'; notes: Note[]; cards: Card[] }
  | { kind: 'review'; card: Card; review: Review }
  | { kind: 'setCardStatus'; cardId: string; retired?: boolean; needsImprovement?: boolean }
  | { kind: 'addTags'; tags: string[] }
  | { kind: 'renameTag'; from: string; to: string }
  | { kind: 'deleteTag'; tag: string }
  | { kind: 'addCollections'; collections: string[] }
  | { kind: 'renameCollection'; from: string; to: string }
  | { kind: 'deleteCollection'; collection: string }
  | { kind: 'replace'; library: Library };

export const kinds: Record<Note['kind'], MessageKey> = templateLabels;
export const grades: { value: Grade; label: MessageKey; key: string }[] = [
  { value: Rating.Again, label: 'grade.again', key: '1' },
  { value: Rating.Hard, label: 'grade.hard', key: '2' },
  { value: Rating.Good, label: 'grade.good', key: '3' },
  { value: Rating.Easy, label: 'grade.easy', key: '4' }
];
export const parameters = generatorParameters({ request_retention: 0.9, enable_fuzz: false });
const scheduler = fsrs(parameters);

export function emptyLibrary(): Library {
  return { version: 1, revision: 0, tags: [], collections: [], notes: [], cards: [], reviews: [] };
}

export function tagKey(tag: string): string {
  return tag.trim().toLowerCase();
}

export function canonicalTags(tags: string[]): string[] {
  return canonicalNames(tags, 80);
}

export function canonicalCollections(collections: string[]): string[] {
  return canonicalNames(collections.map(normalizeCollectionPath), 1000);
}

function canonicalNames(tags: string[], maxLength: number): string[] {
  const unique = new Map<string, string>();
  for (const value of tags) {
    const tag = z.string().trim().min(1).max(maxLength).parse(value);
    if (!unique.has(tagKey(tag))) unique.set(tagKey(tag), tag);
  }
  return [...unique.values()];
}

export function serializeSchedule(card: FsrsCard): Card['schedule'] {
  return scheduleSchema.parse({
    ...card,
    due: card.due.toISOString(),
    last_review: card.last_review?.toISOString()
  });
}

function hydrate(card: Card): FsrsCard {
  return {
    ...card.schedule,
    due: new Date(card.schedule.due),
    last_review: card.schedule.last_review ? new Date(card.schedule.last_review) : undefined
  };
}

const clozePattern = /\{\{c([1-9]\d*)::([^{}]+)\}\}/g;
export function variants(note: Note): string[] {
  if (note.kind !== 'cloze') return ['front'];
  const ids = [...note.prompt.matchAll(clozePattern)].map((match) => `c${match[1]}`);
  if (!ids.length) throw new AppError('error.missingCloze');
  return [...new Set(ids)].sort();
}

export function prepareNote(
  input: Note,
  library: Library,
  now = new Date()
): Extract<Mutation, { kind: 'saveNote' }> {
  const note = noteSchema.parse(input);
  if (note.kind !== 'cloze' && !note.answer.trim()) throw new AppError('error.missingAnswer');
  const cards = variants(note).map((variant): Card => {
    const id = `${note.id}:${variant}`;
    return (
      library.cards.find((card) => card.id === id) ?? {
        id,
        noteId: note.id,
        variant,
        schedule: serializeSchedule(createEmptyCard(now)),
        suspended: false,
        retired: false,
        needsImprovement: false
      }
    );
  });
  return { kind: 'saveNote', note, cards };
}

export function clozeText(note: Note, card: Card, revealed: boolean): string {
  return note.prompt.replace(clozePattern, (_, id: string, answer: string) =>
    `c${id}` === card.variant && !revealed ? '[…]' : answer
  );
}

export function dueCards(library: Library, now = new Date()): Card[] {
  return library.cards
    .filter((card) => !card.suspended && !card.retired && new Date(card.schedule.due) <= now)
    .sort((a, b) => a.schedule.due.localeCompare(b.schedule.due) || a.id.localeCompare(b.id));
}

export function reviewCardsForCollection(
  library: Library,
  collection: string,
  includeDescendants = true,
  now = new Date()
): Card[] {
  const noteIds = new Set(
    library.notes
      .filter((note) =>
        note.collections.some((path) =>
          includeDescendants
            ? collectionContains(collection, path)
            : tagKey(path) === tagKey(collection)
        )
      )
      .map((note) => note.id)
  );
  return dueCards(library, now).filter((card) => noteIds.has(card.noteId));
}

export function previewReview(card: Card, now: Date) {
  return scheduler.repeat(hydrate(card), now);
}

export function prepareReview(card: Card, rating: Grade, now = new Date()): Mutation {
  const result = scheduler.next(hydrate(card), now, rating);
  const next = { ...card, schedule: serializeSchedule(result.card) };
  return {
    kind: 'review',
    card: next,
    review: {
      id: crypto.randomUUID(),
      cardId: card.id,
      reviewedAt: now.toISOString(),
      rating,
      before: card.schedule,
      after: next.schedule,
      scheduler: 'ts-fsrs@5.4.2',
      parameters: { ...parameters }
    }
  };
}

export function validateLibrary(input: unknown): Library {
  const library = librarySchema.parse(input);
  // Additive migration: old backups and IndexedDB libraries derive the registry from their notes.
  library.tags = canonicalTags([...library.tags, ...library.notes.flatMap((note) => note.tags)]);
  const names = new Map(library.tags.map((tag) => [tagKey(tag), tag]));
  library.notes = library.notes.map((note) => ({
    ...note,
    tags: canonicalTags(note.tags).map((tag) => names.get(tagKey(tag))!)
  }));
  library.collections = collectionRegistry([
    ...library.collections,
    ...library.notes.flatMap((note) => note.collections)
  ]);
  const collectionNames = new Map(library.collections.map((name) => [tagKey(name), name]));
  library.notes = library.notes.map((note) => {
    const collections = note.collections.map((name) => collectionNames.get(tagKey(name))!);
    return { ...note, collections, collection: collections[0] ?? '' };
  });
  for (const entries of [library.notes, library.cards, library.reviews]) {
    if (new Set(entries.map((item) => item.id)).size !== entries.length)
      throw new AppError('error.duplicateIds');
  }
  const notes = new Map(library.notes.map((note) => [note.id, note]));
  const cards = new Set(library.cards.map((card) => card.id));
  for (const card of library.cards) {
    const note = notes.get(card.noteId);
    if (!note || card.id !== `${note.id}:${card.variant}`)
      throw new AppError('error.cardWithoutNote');
  }
  if (library.reviews.some((review) => !cards.has(review.cardId)))
    throw new AppError('error.reviewWithoutCard');
  return library;
}

export function applyMutation(current: Library, mutation: Mutation): Library {
  let next = structuredClone(current);
  if (mutation.kind === 'setCardStatus') {
    const card = next.cards.find((item) => item.id === mutation.cardId);
    if (!card || card.suspended) throw new AppError('error.cardUnavailable');
    if (mutation.retired !== undefined) card.retired = mutation.retired;
    if (mutation.needsImprovement !== undefined) card.needsImprovement = mutation.needsImprovement;
  }
  if (mutation.kind === 'importNotes') {
    // A single repository commit keeps the whole import atomic.
    for (const note of mutation.notes) {
      next.notes = [...next.notes.filter((item) => item.id !== note.id), note];
    }
    for (const card of mutation.cards) {
      next.cards = [...next.cards.filter((item) => item.id !== card.id), card];
    }
  }
  if (mutation.kind === 'replace') next = validateLibrary(mutation.library);
  if (mutation.kind === 'addTags') next.tags = canonicalTags([...next.tags, ...mutation.tags]);
  if (mutation.kind === 'renameTag') {
    const from = tagKey(mutation.from);
    if (!next.tags.some((tag) => tagKey(tag) === from)) throw new AppError('error.tagMissing');
    const [to] = canonicalTags([mutation.to]);
    const target =
      next.tags.find((tag) => tagKey(tag) === tagKey(to) && tagKey(tag) !== from) ?? to;
    next.tags = canonicalTags(next.tags.map((tag) => (tagKey(tag) === from ? target : tag)));
    next.notes = next.notes.map((note) => ({
      ...note,
      tags: canonicalTags(note.tags.map((tag) => (tagKey(tag) === from ? target : tag)))
    }));
  }
  if (mutation.kind === 'deleteTag') {
    const key = tagKey(mutation.tag);
    next.tags = next.tags.filter((tag) => tagKey(tag) !== key);
    next.notes = next.notes.map((note) => ({
      ...note,
      tags: note.tags.filter((tag) => tagKey(tag) !== key)
    }));
  }
  if (mutation.kind === 'addCollections')
    next.collections = canonicalCollections([...next.collections, ...mutation.collections]);
  if (mutation.kind === 'renameCollection') {
    const from = tagKey(mutation.from);
    const source = next.collections.find((name) => tagKey(name) === from);
    if (!source) throw new AppError('error.collectionMissing');
    const [to] = canonicalCollections([mutation.to]);
    const target =
      next.collections.find((name) => tagKey(name) === tagKey(to) && tagKey(name) !== from) ?? to;
    if (tagKey(target) !== from && collectionContains(source, target))
      throw new AppError('error.collectionCycle');
    const move = (name: string) =>
      collectionContains(source, name) ? target + name.slice(source.length) : name;
    next.collections = canonicalCollections(next.collections.map(move));
    next.notes = next.notes.map((note) => {
      const collections = canonicalCollections(note.collections.map(move));
      return { ...note, collections, collection: collections[0] ?? '' };
    });
  }
  if (mutation.kind === 'deleteCollection') {
    next.collections = next.collections.filter(
      (name) => !collectionContains(mutation.collection, name)
    );
    next.notes = next.notes.map((note) => {
      const collections = note.collections.filter(
        (name) => !collectionContains(mutation.collection, name)
      );
      return { ...note, collections, collection: collections[0] ?? '' };
    });
  }
  if (mutation.kind === 'saveNote') {
    const { note, cards } = mutation;
    next.notes = [...next.notes.filter((item) => item.id !== note.id), note];
    // Removed variants are suspended, preserving their review history and identity.
    next.cards = next.cards.map((card) =>
      card.noteId === note.id ? { ...card, suspended: true } : card
    );
    for (const card of cards) {
      next.cards = [
        ...next.cards.filter((item) => item.id !== card.id),
        { ...card, suspended: false }
      ];
    }
  }
  if (mutation.kind === 'review') {
    const previous = current.cards.find((card) => card.id === mutation.card.id);
    if (!previous || previous.suspended || previous.retired)
      throw new AppError('error.cardUnavailable');
    if (JSON.stringify(previous.schedule) !== JSON.stringify(mutation.review.before))
      throw new AppError('error.cardChanged');
    next.cards = next.cards.map((card) =>
      card.id === mutation.card.id
        ? {
            ...mutation.card,
            retired: previous.retired,
            needsImprovement: previous.needsImprovement
          }
        : card
    );
    next.reviews.push(mutation.review);
  }
  next.revision = current.revision + 1;
  return validateLibrary(next);
}
