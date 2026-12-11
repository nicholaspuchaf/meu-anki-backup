// Additive local import using the exact same validation and FSRS code as the UI.
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { isDeepStrictEqual } from 'node:util';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const [database, ...files] = process.argv.slice(2);
if (!database || !files.length)
  throw new Error(
    'Usage: node frontend/scripts/import-native-flashcards.mjs DATABASE PACKET.json ...'
  );
const packets = files.map((file) => JSON.parse(readFileSync(resolve(file), 'utf8')));
const vite = await createServer({
  configFile: false,
  logLevel: 'silent',
  root: resolve(root, 'frontend'),
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: 'custom'
});
try {
  const { prepareFlashcardImport, flashcardPacketSchema } = await vite.ssrLoadModule(
    '/src/lib/flashcard-import.ts'
  );
  const { applyMutation } = await vite.ssrLoadModule('/src/lib/domain.ts');
  packets.forEach((packet) => flashcardPacketSchema.parse(packet));
  const binary = resolve(root, 'backend/target/debug/meu-anki-library');
  const dbPath = resolve(database);
  // SQLite's backup API captures a consistent snapshot, including committed WAL data.
  mkdirSync(resolve(root, 'backups'), { recursive: true });
  const backupDirectory = mkdtempSync(resolve(root, 'backups/native-import-'));
  const backup = resolve(backupDirectory, 'before-import.sqlite3');
  execFileSync('python3', [
    '-c',
    'import sqlite3,sys; from pathlib import Path; s=sqlite3.connect(Path(sys.argv[1]).as_uri()+"?mode=ro",uri=True); d=sqlite3.connect(sys.argv[2]); s.backup(d); d.close(); s.close()',
    dbPath,
    backup
  ]);
  const load = () =>
    JSON.parse(
      execFileSync(binary, ['load', dbPath], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
    );
  const before = load();
  let next = before;
  const now = new Date();
  for (const packet of packets)
    next = applyMutation(next, prepareFlashcardImport(packet, next, now));
  // One optimistic, transactional save for the entire set of files.
  next.revision = before.revision + 1;
  const saved = JSON.parse(
    execFileSync(binary, ['save', dbPath], {
      input: JSON.stringify({ expectedRevision: before.revision, library: next }),
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024
    })
  );
  const reopened = load();
  const comparable = (library) => ({
    ...library,
    tags: [...library.tags].sort(),
    collections: [...library.collections].sort(),
    notes: [...library.notes].sort((a, b) => a.id.localeCompare(b.id)),
    cards: [...library.cards].sort((a, b) => a.id.localeCompare(b.id)),
    reviews: [...library.reviews].sort((a, b) => a.id.localeCompare(b.id))
  });
  if (!isDeepStrictEqual(comparable(saved), comparable(reopened)))
    throw new Error('Reopened database differs from saved library');
  for (const card of before.cards) {
    if (JSON.stringify(card) !== JSON.stringify(saved.cards.find((item) => item.id === card.id)))
      throw new Error('An existing review card changed unexpectedly');
  }
  if (JSON.stringify(before.reviews) !== JSON.stringify(saved.reviews))
    throw new Error('Review history changed unexpectedly');
  console.log(
    JSON.stringify(
      {
        database: dbPath,
        backup,
        revision: saved.revision,
        addedNotes: saved.notes.length - before.notes.length,
        addedCards: saved.cards.length - before.cards.length,
        totalNotes: saved.notes.length,
        totalCards: saved.cards.length,
        reviews: saved.reviews.length,
        collections: saved.collections
      },
      null,
      2
    )
  );
} finally {
  await vite.close();
}
