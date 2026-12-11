import { afterEach, describe, expect, it, vi } from 'vitest';
import { saveJson } from './transfer';

const native = vi.hoisted(() => ({ isTauri: vi.fn(), invoke: vi.fn() }));
vi.mock('@tauri-apps/api/core', () => native);

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe('salvar JSON no destino escolhido', () => {
  it('aguarda o comando nativo terminar e envia conteúdo Unicode completo', async () => {
    native.isTauri.mockReturnValue(true);
    let complete!: (value: boolean) => void;
    native.invoke.mockImplementation(
      () =>
        new Promise((resolve) => {
          complete = resolve;
        })
    );
    let finished = false;
    const pending = saveJson({ título: 'Revisão', reviews: [{ rating: 3 }] }, 'backup.json').then(
      (result) => {
        finished = true;
        return result;
      }
    );
    await Promise.resolve();
    expect(finished).toBe(false);
    expect(native.invoke).toHaveBeenCalledWith('export_json', {
      filename: 'backup.json',
      contents: JSON.stringify({ título: 'Revisão', reviews: [{ rating: 3 }] }, null, 2)
    });
    complete(true);
    expect(await pending).toBe('saved');
  });
  it('distingue cancelamento nativo de falha de gravação', async () => {
    native.isTauri.mockReturnValue(true);
    native.invoke.mockResolvedValueOnce(false).mockRejectedValueOnce(new Error('disk full'));
    expect(await saveJson({}, 'b.json')).toBe('cancelled');
    await expect(saveJson({}, 'b.json')).rejects.toThrow('disk full');
  });
  it('usa o seletor web e só confirma depois de fechar a gravação', async () => {
    native.isTauri.mockReturnValue(false);
    const writable = {
      write: vi.fn().mockResolvedValue(undefined),
      close: vi.fn().mockResolvedValue(undefined),
      abort: vi.fn()
    };
    const picker = vi.fn().mockResolvedValue({ createWritable: async () => writable });
    vi.stubGlobal('window', { showSaveFilePicker: picker });
    expect(await saveJson({ notes: ['ação'] }, 'backup.json')).toBe('saved');
    expect(picker.mock.calls[0][0].suggestedName).toBe('backup.json');
    expect(writable.write).toHaveBeenCalledWith(JSON.stringify({ notes: ['ação'] }, null, 2));
    expect(writable.close).toHaveBeenCalledOnce();
  });
  it('cancelar o seletor não inicia um download alternativo', async () => {
    native.isTauri.mockReturnValue(false);
    vi.stubGlobal('window', {
      showSaveFilePicker: vi.fn().mockRejectedValue(new DOMException('Cancelled', 'AbortError'))
    });
    expect(await saveJson({}, 'b.json')).toBe('cancelled');
  });
  it('aborta a escrita web que falha e propaga o erro', async () => {
    native.isTauri.mockReturnValue(false);
    const writable = {
      write: vi.fn().mockRejectedValue(new Error('permission denied')),
      close: vi.fn(),
      abort: vi.fn().mockResolvedValue(undefined)
    };
    vi.stubGlobal('window', {
      showSaveFilePicker: async () => ({ createWritable: async () => writable })
    });
    await expect(saveJson({}, 'b.json')).rejects.toThrow('permission denied');
    expect(writable.abort).toHaveBeenCalledOnce();
    expect(writable.close).not.toHaveBeenCalled();
  });
  it('informa apenas início de download quando não há seletor web', async () => {
    vi.useFakeTimers();
    native.isTauri.mockReturnValue(false);
    vi.stubGlobal('window', {});
    const anchor = { href: '', download: '', click: vi.fn() };
    vi.stubGlobal('document', { createElement: () => anchor });
    const revoke = vi.fn();
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:test', revokeObjectURL: revoke });
    expect(await saveJson({}, 'b.json')).toBe('downloaded');
    expect(anchor.download).toBe('b.json');
    expect(anchor.click).toHaveBeenCalledOnce();
    await vi.runAllTimersAsync();
    expect(revoke).toHaveBeenCalledWith('blob:test');
  });
});
