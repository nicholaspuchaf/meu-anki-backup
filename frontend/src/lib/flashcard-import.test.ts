import { describe, expect, it } from 'vitest';
import { Rating } from 'ts-fsrs';
import packet from '../../../fixtures/generated-flashcards.json';
import fixture from '../../../fixtures/library.json';
import { catalog, templateIds } from './templates';
import { applyMutation, clozeText, emptyLibrary, prepareReview, validateLibrary } from './domain';
import { flashcardPacketSchema, prepareFlashcardImport } from './flashcard-import';

const now = new Date('2026-10-26T12:00:00.000Z');

describe('arquivos produzidos pela skill', () => {
  it('aceita todos os exemplos do catálogo e cria variantes revisáveis', () => {
    const examples = Object.values(catalog.templates).map((template) => template.example);
    expect(examples.map((card) => card.templateId).sort()).toEqual([...templateIds].sort());
    expect(flashcardPacketSchema.parse({ ...packet, cards: examples }).cards).toHaveLength(4);
    const library = applyMutation(
      emptyLibrary(),
      prepareFlashcardImport(packet, emptyLibrary(), now)
    );
    expect(library.notes).toHaveLength(4);
    expect(library.cards).toHaveLength(5);
    expect(library.collections).toContain('Programação/Rust');
    expect(library.collections).toContain('Programação/Rust/Ownership');
    const note = library.notes.find((note) => note.kind === 'cloze')!;
    const cards = library.cards.filter((card) => card.noteId === note.id);
    expect(
      clozeText(
        note,
        cards.find((card) => card.variant === 'c1')!,
        false
      )
    ).toContain('[…]');
    expect(
      cards.every((card) => card.schedule.reps === 0 && card.schedule.due === now.toISOString())
    ).toBe(true);
  });

  it('adiciona atomicamente sem substituir a biblioteca e preserva revisão ao reimportar', () => {
    const initial = validateLibrary(fixture);
    let library = applyMutation(initial, prepareFlashcardImport(packet, initial, now));
    expect(library.notes).toHaveLength(initial.notes.length + 4);
    expect(library.cards).toHaveLength(initial.cards.length + 5);
    expect(library.reviews).toEqual(initial.reviews);
    library = applyMutation(library, prepareReview(library.cards.at(-1)!, Rating.Good, now));
    const before = structuredClone(library);
    const tagged = structuredClone(packet);
    tagged.cards[0].tags.push('entrevistas');
    library = applyMutation(library, prepareFlashcardImport(tagged, library, now));
    expect(library.notes).toHaveLength(before.notes.length);
    expect(library.cards).toEqual(before.cards);
    expect(library.reviews).toEqual(before.reviews);
    expect(library.notes.find((note) => note.title === packet.cards[0].title)?.tags).toContain(
      'entrevistas'
    );
    expect(library.revision).toBe(before.revision + 1);
  });

  it('mescla conteúdos repetidos no mesmo arquivo e não aceita agendamento fornecido pela IA', () => {
    const input = { ...packet, cards: [packet.cards[0], { ...packet.cards[0], tags: ['extra'] }] };
    const mutation = prepareFlashcardImport(input, emptyLibrary(), now);
    expect(mutation.notes).toHaveLength(1);
    expect(mutation.cards).toHaveLength(1);
    expect(mutation.notes[0].tags).toEqual(['rust', 'extra']);
    expect(() =>
      prepareFlashcardImport(
        { ...packet, cards: [{ ...packet.cards[0], schedule: {} }] },
        emptyLibrary()
      )
    ).toThrow();
  });

  it.each([
    { ...packet, templateRevision: 'future' },
    { ...packet, cards: [] },
    { ...packet, cards: [{ ...packet.cards[0], templateId: 'invented' }] },
    { ...packet, cards: [{ ...packet.cards[0], answer: ' ' }] },
    { ...packet, cards: [{ ...packet.cards[0], collections: ['Programação/../Rust'] }] },
    { ...packet, cards: [{ ...packet.cards[1], prompt: 'Erro {{c1::x}} e {{c0::y}}' }] },
    { ...packet, cards: [{ ...packet.cards[1], prompt: '{{c1::{{c2::x}}}}' }] }
  ])('rejeita o lote inteiro sem alterar estado existente', (input) => {
    const library = validateLibrary(fixture);
    const previous = structuredClone(library);
    expect(() => prepareFlashcardImport(input, library)).toThrow();
    expect(library).toEqual(previous);
  });
});
