import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { AppError } from './errors';
import {
  applyMutation,
  emptyLibrary,
  validateLibrary,
  type Library,
  type Mutation
} from './domain';

export interface Repository {
  label: 'storage.browser' | 'storage.native';
  load(): Promise<Library>;
  commit(current: Library, mutation: Mutation): Promise<Library>;
  close(): void;
}

interface Database extends DBSchema {
  library: { key: string; value: Library };
}

export async function browserRepository(name = 'meu-anki'): Promise<Repository> {
  const db: IDBPDatabase<Database> = await openDB<Database>(name, 1, {
    upgrade(database) {
      database.createObjectStore('library');
    },
    blocking() {
      db.close();
    }
  });
  return {
    label: 'storage.browser',
    async load() {
      return validateLibrary((await db.get('library', 'current')) ?? emptyLibrary());
    },
    async commit(current, mutation) {
      const next = applyMutation(current, mutation);
      const tx = db.transaction('library', 'readwrite');
      const stored = await tx.store.get('current');
      if ((stored?.revision ?? 0) !== current.revision) {
        tx.abort();
        await tx.done.catch(() => undefined);
        throw new AppError('error.conflict');
      }
      await tx.store.put(next, 'current');
      await tx.done;
      return next;
    },
    close() {
      db.close();
    }
  };
}

export async function createRepository(): Promise<Repository> {
  const { isTauri, invoke } = await import('@tauri-apps/api/core');
  if (!isTauri()) return browserRepository();
  return {
    label: 'storage.native',
    async load() {
      return validateLibrary(await invoke('load_library'));
    },
    async commit(current, mutation) {
      const next = applyMutation(current, mutation);
      return validateLibrary(
        await invoke('save_library', { expectedRevision: current.revision, library: next })
      );
    },
    close() {}
  };
}
