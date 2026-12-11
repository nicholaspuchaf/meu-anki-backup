import { describe, expect, it } from 'vitest';
import fixture from '../../../fixtures/library.json';
import { applyMutation, dueCards, emptyLibrary, validateLibrary } from './domain';

describe('coleções independentes e múltiplos vínculos', () => {
  it('migra o campo legado sem perder os cartões ou as revisões', () => {
    const legacy: Record<string, unknown> = structuredClone(fixture);
    delete legacy.collections;
    for (const note of legacy.notes as Record<string, unknown>[]) delete note.collections;
    const library = validateLibrary(legacy);
    expect(library.collections).toEqual(['Rust']);
    expect(library.notes[0].collections).toEqual(['Rust']);
    expect(library.cards).toHaveLength(1);
    expect(library.reviews).toHaveLength(1);
  });

  it('preserva coleções vazias no backup e valida limites de tamanho', () => {
    const library = applyMutation(emptyLibrary(), {
      kind: 'addCollections',
      collections: ['Entrevistas', ' entrevistas ']
    });
    expect(library.collections).toEqual(['Entrevistas']);
    expect(validateLibrary(JSON.parse(JSON.stringify(library))).collections).toEqual([
      'Entrevistas'
    ]);
    expect(() =>
      applyMutation(library, { kind: 'addCollections', collections: ['x'.repeat(101)] })
    ).toThrow();
  });

  it('mescla coleções, remove vínculos e preserva identidade e agendamento', () => {
    const initial = validateLibrary(fixture);
    initial.notes[0].collections.push('Entrevistas');
    let library = validateLibrary(initial);
    library = applyMutation(library, { kind: 'renameCollection', from: 'Rust', to: 'entrevistas' });
    expect(library.collections).toEqual(['Entrevistas']);
    expect(library.notes[0].collections).toEqual(['Entrevistas']);
    expect(library.notes[0].collection).toBe('Entrevistas');
    expect(dueCards(library, new Date('2030-01-01T00:00:00Z'))).toHaveLength(1);
    library = applyMutation(library, { kind: 'deleteCollection', collection: 'Entrevistas' });
    expect(library.collections).toEqual([]);
    expect(library.notes[0].collections).toEqual([]);
    expect(library.notes[0].collection).toBe('');
    expect(library.cards).toEqual(initial.cards);
    expect(library.reviews).toEqual(initial.reviews);
    expect(validateLibrary(library).notes[0].collections).toEqual([]);
  });
});
