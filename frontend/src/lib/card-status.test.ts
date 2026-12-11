import { describe, expect, it } from 'vitest';
import fixture from '../../../fixtures/library.json';
import {
  applyMutation,
  dueCards,
  emptyLibrary,
  prepareNote,
  prepareReview,
  validateLibrary,
  type Note
} from './domain';
import { Rating } from 'ts-fsrs';

const now = new Date('2026-10-27T12:00:00Z');
describe('aposentadoria e marca de melhoria', () => {
  it('aceita backups antigos e aposenta sem apagar histórico ou alterar o agendamento', () => {
    const initial = validateLibrary(fixture);
    const card = initial.cards[0];
    expect(card.retired).toBe(false);
    expect(card.needsImprovement).toBe(false);
    const retired = applyMutation(initial, {
      kind: 'setCardStatus',
      cardId: card.id,
      retired: true
    });
    expect(dueCards(retired, now)).toHaveLength(0);
    expect(retired.cards[0].schedule).toEqual(card.schedule);
    expect(retired.reviews).toEqual(initial.reviews);
    expect(retired.notes).toEqual(initial.notes);
    expect(() => applyMutation(retired, prepareReview(card, Rating.Good, now))).toThrow(
      'error.cardUnavailable'
    );
    const restored = applyMutation(retired, {
      kind: 'setCardStatus',
      cardId: card.id,
      retired: false
    });
    expect(dueCards(restored, now)).toHaveLength(1);
    expect(restored.cards[0].schedule).toEqual(card.schedule);
  });
  it('a melhoria persiste durante revisões e edição, sem alterar o SRS ao marcar', () => {
    const initial = validateLibrary(fixture);
    const card = initial.cards[0];
    let library = applyMutation(initial, {
      kind: 'setCardStatus',
      cardId: card.id,
      needsImprovement: true
    });
    expect(library.cards[0].schedule).toEqual(card.schedule);
    expect(dueCards(library, now)).toHaveLength(1);
    // A previously prepared review must not silently discard a new flag.
    library = applyMutation(library, prepareReview(card, Rating.Good, now));
    expect(library.cards[0].needsImprovement).toBe(true);
    library = applyMutation(library, { kind: 'setCardStatus', cardId: card.id, retired: true });
    library = applyMutation(
      library,
      prepareNote({ ...library.notes[0], title: 'Melhor título' }, library, now)
    );
    expect(library.cards[0].retired).toBe(true);
    expect(library.cards[0].needsImprovement).toBe(true);
    const backup = validateLibrary(JSON.parse(JSON.stringify(library)));
    expect(backup.cards).toEqual(library.cards);
  });
  it('aposenta somente uma variante de lacuna e não confunde aposentadoria com variante removida', () => {
    const note: Note = {
      ...validateLibrary(fixture).notes[0],
      id: 'clozes',
      kind: 'cloze',
      prompt: '{{c1::a}} e {{c2::b}}'
    };
    let library = applyMutation(emptyLibrary(), prepareNote(note, emptyLibrary(), now));
    library = applyMutation(library, { kind: 'setCardStatus', cardId: 'clozes:c1', retired: true });
    expect(dueCards(library, now).map((card) => card.variant)).toEqual(['c2']);
    library = applyMutation(library, prepareNote({ ...note, prompt: '{{c1::a}}' }, library, now));
    expect(library.cards.find((card) => card.variant === 'c2')?.suspended).toBe(true);
    expect(library.cards.find((card) => card.variant === 'c1')?.retired).toBe(true);
    expect(dueCards(library, now)).toHaveLength(0);
  });
});
