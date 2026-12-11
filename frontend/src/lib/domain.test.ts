import { describe, expect, it } from 'vitest';
import { Rating } from 'ts-fsrs';
import fixture from '../../../fixtures/library.json';
import {
  applyMutation,
  clozeText,
  dueCards,
  emptyLibrary,
  prepareNote,
  prepareReview,
  validateLibrary,
  type Note
} from './domain';

const now = new Date('2026-10-25T12:00:00.000Z');
function note(overrides: Partial<Note> = {}): Note {
  return {
    id: 'n1',
    kind: 'basic',
    title: 'Ownership',
    prompt: 'Quantos donos?',
    answer: 'Um.',
    css: '',
    collection: 'Rust',
    collections: ['Rust'],
    tags: ['rust'],
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    ...overrides
  };
}
function create(input = note()) {
  return applyMutation(emptyLibrary(), prepareNote(input, emptyLibrary(), now));
}

describe('conteúdo e revisão', () => {
  it('preserva o histórico e o agendamento ao editar uma nota', () => {
    let library = create();
    library = applyMutation(library, prepareReview(library.cards[0], Rating.Good, now));
    const schedule = library.cards[0].schedule;
    library = applyMutation(
      library,
      prepareNote(note({ title: 'Título corrigido' }), library, now)
    );
    expect(library.cards).toHaveLength(1);
    expect(library.cards[0].schedule).toEqual(schedule);
    expect(library.reviews).toHaveLength(1);
  });

  it('gera uma pergunta por número de lacuna e mantém variantes removidas suspensas', () => {
    const input = note({
      kind: 'cloze',
      prompt: '{{c1::Rust}} usa {{c2::ownership}}. {{c1::Rust}} não tem GC.'
    });
    let library = create(input);
    expect(library.cards.map((card) => card.variant)).toEqual(['c1', 'c2']);
    expect(clozeText(input, library.cards[0], false)).toBe('[…] usa ownership. […] não tem GC.');
    library = applyMutation(
      library,
      prepareNote({ ...input, prompt: '{{c2::Ownership}}' }, library, now)
    );
    expect(library.cards.find((card) => card.variant === 'c1')?.suspended).toBe(true);
    expect(dueCards(library, now)).toHaveLength(1);
    library = applyMutation(library, prepareNote(input, library, now));
    expect(library.cards.every((card) => !card.suspended)).toBe(true);
  });

  it('distingue erro e acerto difícil e persiste os dados necessários do FSRS', () => {
    const library = create();
    const again = prepareReview(library.cards[0], Rating.Again, now);
    const easy = prepareReview(library.cards[0], Rating.Easy, now);
    if (again.kind !== 'review' || easy.kind !== 'review')
      throw new Error('Tipo de mutação inesperado');
    expect(new Date(easy.card.schedule.due).getTime()).toBeGreaterThan(
      new Date(again.card.schedule.due).getTime()
    );
    const result = applyMutation(library, easy);
    expect(result.reviews[0].parameters.request_retention).toBe(0.9);
    expect(result.reviews[0].before.reps).toBe(0);
    expect(result.cards[0].schedule.reps).toBe(1);
    expect(dueCards(result, now)).toHaveLength(0);
  });

  it('rejeita backup corrompido sem alterar o original', () => {
    const library = create();
    const invalid = structuredClone(library);
    invalid.cards[0].noteId = 'missing';
    expect(() => applyMutation(library, { kind: 'replace', library: invalid })).toThrow();
    expect(library.cards[0].noteId).toBe('n1');
    expect(validateLibrary(fixture).reviews).toHaveLength(1);
  });

  it('impede nota sem resposta ou lacunas válidas', () => {
    expect(() => create(note({ answer: '' }))).toThrow('error.missingAnswer');
    expect(() => create(note({ kind: 'cloze', prompt: 'Sem lacunas' }))).toThrow(
      'error.missingCloze'
    );
  });
});
