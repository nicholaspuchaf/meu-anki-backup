import { expect, test } from '@playwright/test';

for (const english of [false, true]) {
  test(`backup: escolhe destino, aguarda gravação e exporta JSON completo (${english ? 'en' : 'pt-BR'})`, async ({
    page
  }) => {
    await page.addInitScript(() => {
      const state = window as unknown as { saved: string; finishSave: () => void };
      Object.defineProperty(window, 'showSaveFilePicker', {
        value: async () => ({
          createWritable: async () => ({
            write: async (contents: string) => {
              state.saved = contents;
            },
            close: () =>
              new Promise<void>((resolve) => {
                state.finishSave = resolve;
              }),
            abort: async () => {}
          })
        })
      });
    });
    await page.goto('/');
    if (english) await page.getByRole('button', { name: 'Switch to English' }).click();
    const button = page.getByRole('button', {
      name: english ? 'Export backup' : 'Exportar backup',
      exact: true
    });
    await button.click();
    await expect(button).toBeDisabled();
    await expect(page.locator('.alert.success')).not.toBeVisible();
    await page.waitForFunction(
      () => typeof (window as unknown as { finishSave: unknown }).finishSave === 'function'
    );
    const saved = await page.evaluate(() =>
      JSON.parse((window as unknown as { saved: string }).saved)
    );
    expect(saved.format).toBe('meu-anki-backup');
    expect(saved.library.notes).toEqual([]);
    expect(saved.library.reviews).toEqual([]);
    await page.evaluate(() => (window as unknown as { finishSave: () => void }).finishSave());
    await expect(page.locator('.alert.success')).toContainText(
      english ? 'Backup saved' : 'Backup salvo'
    );
    await expect(button).toBeEnabled();
  });
}

for (const failure of ['cancel', 'write']) {
  test(`backup: ${failure} não anuncia sucesso`, async ({ page }) => {
    await page.addInitScript((failure) => {
      Object.defineProperty(window, 'showSaveFilePicker', {
        value: async () => {
          if (failure === 'cancel') throw new DOMException('Cancelled', 'AbortError');
          return {
            createWritable: async () => ({
              write: async () => {
                throw new Error('Disk full');
              },
              close: async () => {},
              abort: async () => {}
            })
          };
        }
      });
    }, failure);
    await page.goto('/');
    const button = page.getByRole('button', { name: 'Exportar backup', exact: true });
    await button.click();
    await expect(button).toBeEnabled();
    await expect(page.locator('.alert.success')).not.toBeVisible();
    if (failure === 'write')
      await expect(page.getByRole('alert')).toContainText('Não foi possível salvar');
    else await expect(page.getByRole('alert')).not.toBeVisible();
  });
}
