import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import fixture from '../../../fixtures/library.json';
import { browserRepository } from './repository';
import { emptyLibrary, validateLibrary } from './domain';

describe('persistência no navegador', () => {
  it('reabre conteúdo e histórico e impede sobrescrita por uma janela desatualizada', async () => {
    const name = `test-${crypto.randomUUID()}`;
    const first = await browserRepository(name);
    const stale = await browserRepository(name);
    const initial = await stale.load();
    const stored = await first.commit(emptyLibrary(), {
      kind: 'replace',
      library: validateLibrary(fixture)
    });
    first.close();
    const reopened = await browserRepository(name);
    expect(await reopened.load()).toEqual(stored);
    await expect(
      stale.commit(initial, { kind: 'replace', library: emptyLibrary() })
    ).rejects.toThrow('error.conflict');
    expect(await reopened.load()).toEqual(stored);
    stale.close();
    reopened.close();
  });
});
