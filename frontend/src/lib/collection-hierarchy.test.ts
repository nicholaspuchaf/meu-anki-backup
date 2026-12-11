import { describe, expect, it } from 'vitest';
import fixture from '../../../fixtures/library.json';
import { applyMutation, emptyLibrary, reviewCardsForCollection, validateLibrary } from './domain';
import { collectionContains, collectionRegistry, collectionTree } from './collection-paths';

function sample() {
  const library = validateLibrary(fixture);
  const note = library.notes[0];
  const card = library.cards[0];
  library.collections = [];
  library.notes = [
    { ...note, collections: ['Root', 'Root/Sub'] },
    { ...note, id: 'deep', collections: ['Root/Sub/Deep'] },
    { ...note, id: 'similar', collections: ['Root/Submarine'] }
  ];
  library.cards = [
    card,
    { ...card, id: 'deep:front', noteId: 'deep' },
    { ...card, id: 'similar:front', noteId: 'similar' }
  ];
  return validateLibrary(library);
}
const now = new Date('2030-01-01T00:00:00Z');

describe('pastas de coleções', () => {
  it('cria os ancestrais e normaliza os nomes sem níveis inválidos', () => {
    expect(collectionRegistry([' Programação / Rust / Ownership ', 'programação/Redes'])).toEqual([
      'Programação',
      'Programação/Rust',
      'Programação/Rust/Ownership',
      'Programação/Redes'
    ]);
    expect(collectionTree(['A/B/C']).map((row) => [row.path, row.depth, row.hasChildren])).toEqual([
      ['A', 0, true],
      ['A/B', 1, true],
      ['A/B/C', 2, false]
    ]);
    for (const path of ['A//B', '/A', 'A/', 'A/../B', 'A/./B', 'x'.repeat(101)]) {
      expect(() =>
        applyMutation(emptyLibrary(), { kind: 'addCollections', collections: [path] })
      ).toThrow();
    }
  });

  it('seleciona uma pasta ou uma subpasta sem duplicar cartões ou confundir prefixos', () => {
    const library = sample();
    expect(reviewCardsForCollection(library, 'Root', true, now)).toHaveLength(3);
    expect(reviewCardsForCollection(library, 'Root', false, now)).toHaveLength(1);
    expect(reviewCardsForCollection(library, 'Root/Sub', true, now)).toHaveLength(2);
    expect(reviewCardsForCollection(library, 'Root/Sub', false, now)).toHaveLength(1);
    expect(
      reviewCardsForCollection(library, 'Root/Sub/Deep', true, now).map((card) => card.noteId)
    ).toEqual(['deep']);
    expect(collectionContains('Root/Sub', 'Root/Submarine')).toBe(false);
  });

  it('move e mescla toda a subárvore, impede ciclos e preserva o histórico', () => {
    let library = sample();
    const initial = structuredClone(library);
    expect(() =>
      applyMutation(library, { kind: 'renameCollection', from: 'Root', to: 'Root/Sub/Loop' })
    ).toThrow('error.collectionCycle');
    expect(library).toEqual(initial);
    library = applyMutation(library, { kind: 'addCollections', collections: ['Target/Sub'] });
    library = applyMutation(library, { kind: 'renameCollection', from: 'Root', to: 'Target' });
    expect(library.collections).toContain('Target/Sub/Deep');
    expect(library.collections).not.toContain('Root');
    expect(library.notes[1].collections).toEqual(['Target/Sub/Deep']);
    library = applyMutation(library, { kind: 'deleteCollection', collection: 'Target/Sub' });
    expect(library.collections).not.toContain('Target/Sub/Deep');
    expect(library.notes[1].collections).toEqual([]);
    expect(library.notes[2].collections).toEqual(['Target/Submarine']);
    expect(library.cards).toEqual(initial.cards);
    expect(library.reviews).toEqual(initial.reviews);
    expect(validateLibrary(JSON.parse(JSON.stringify(library)))).toEqual(library);
  });
});
