import { describe, expect, it } from 'vitest';
import fixture from '../../../fixtures/library.json';
import { applyMutation, emptyLibrary, validateLibrary } from './domain';

describe('registro independente de tags', () => {
  it('migra bibliotecas antigas e mantém tags sem cartões', () => {
    const legacy = structuredClone(fixture) as Record<string, unknown>;
    delete legacy.tags;
    const library = validateLibrary(legacy);
    expect(library.tags).toEqual(['rust']);
    const next = applyMutation(library, {
      kind: 'addTags',
      tags: ['Entrevistas', ' RUST ', 'entrevistas']
    });
    expect(next.tags).toEqual(['rust', 'Entrevistas']);
    expect(validateLibrary(JSON.parse(JSON.stringify(next))).tags).toContain('Entrevistas');
  });

  it('renomeia, mescla e exclui sem alterar cartões nem histórico', () => {
    let library = validateLibrary(fixture);
    library = applyMutation(library, { kind: 'addTags', tags: ['programação'] });
    const cards = structuredClone(library.cards);
    const reviews = structuredClone(library.reviews);
    library = applyMutation(library, { kind: 'renameTag', from: 'rust', to: 'programação' });
    expect(library.tags).toEqual(['programação']);
    expect(library.notes[0].tags).toEqual(['programação']);
    library = applyMutation(library, { kind: 'deleteTag', tag: 'programação' });
    expect(library.tags).toEqual([]);
    expect(library.notes[0].tags).toEqual([]);
    expect(library.cards).toEqual(cards);
    expect(library.reviews).toEqual(reviews);
  });

  it('rejeita tags inválidas antes de alterar o estado', () => {
    const library = emptyLibrary();
    expect(() => applyMutation(library, { kind: 'addTags', tags: [' '] })).toThrow();
    expect(() => applyMutation(library, { kind: 'addTags', tags: ['x'.repeat(81)] })).toThrow();
    expect(library.tags).toEqual([]);
  });
});
