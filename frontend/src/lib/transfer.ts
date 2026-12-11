import { isTauri, invoke } from '@tauri-apps/api/core';

export type SaveResult = 'saved' | 'cancelled' | 'downloaded';
type Writable = {
  write: (data: string) => Promise<void>;
  close: () => Promise<void>;
  abort: () => Promise<void>;
};
type SaveWindow = Window & {
  showSaveFilePicker?: (options: {
    suggestedName: string;
    types: { description: string; accept: Record<string, string[]> }[];
  }) => Promise<{ createWritable: () => Promise<Writable> }>;
};

export async function saveJson(data: unknown, filename: string): Promise<SaveResult> {
  const contents = JSON.stringify(data, null, 2);
  if (isTauri()) {
    const saved = await invoke<boolean>('export_json', { filename, contents });
    return saved ? 'saved' : 'cancelled';
  }
  const browser = window as SaveWindow;
  if (browser.showSaveFilePicker) {
    let destination;
    try {
      // Keep this call in the click's activation context, before any asynchronous work.
      destination = await browser.showSaveFilePicker({
        suggestedName: filename,
        types: [{ description: 'JSON', accept: { 'application/json': ['.json'] } }]
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
      throw error;
    }
    const writable = await destination.createWritable();
    try {
      await writable.write(contents);
      await writable.close();
    } catch (error) {
      await writable.abort().catch(() => {});
      throw error;
    }
    return 'saved';
  }
  // Browsers without a save picker use their configured download destination.
  const url = URL.createObjectURL(new Blob([contents], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}
