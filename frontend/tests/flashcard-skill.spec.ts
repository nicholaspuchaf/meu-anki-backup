import { expect, test } from '@playwright/test';
import packet from '../../fixtures/generated-flashcards.json' with { type: 'json' };
import type { Library } from '../src/lib/domain';

for (const english of [false, true]) {
  test(`skill: importa todos os templates sem duplicar nem perder revisões (${english ? 'en' : 'pt-BR'})`, async ({
    page
  }) => {
    await page.setViewportSize({ width: english ? 1280 : 320, height: 800 });
    await page.goto('/');
    if (english) await page.getByRole('button', { name: 'Switch to English' }).click();
    const input = page.getByLabel(
      english ? 'Select flashcards file' : 'Selecionar arquivo de cartões'
    );
    const upload = async (data: unknown) => {
      await input.evaluate((element, data) => {
        const transfer = new DataTransfer();
        transfer.items.add(
          new File([JSON.stringify(data)], 'cartoes.json', { type: 'application/json' })
        );
        (element as HTMLInputElement).files = transfer.files;
        element.dispatchEvent(new Event('change', { bubbles: true }));
      }, data);
    };
    await expect(
      page.getByRole('button', { name: english ? 'Import cards' : 'Importar cartões', exact: true })
    ).toBeVisible();
    await upload(packet);
    await expect(page.locator('.alert.success')).toContainText(
      english ? 'Cards imported' : 'Cartões importados'
    );
    await expect(page.locator('.note-card')).toHaveCount(4);
    await expect(page.locator('body')).toHaveJSProperty('scrollWidth', english ? 1280 : 320);
    await page.reload();
    await expect(page.locator('.note-card')).toHaveCount(4);
    await page
      .getByRole('button', { name: english ? 'Start review' : 'Começar revisão', exact: true })
      .click();
    await page
      .getByRole('button', { name: english ? 'Show answer' : 'Mostrar resposta', exact: true })
      .click();
    await page.getByRole('button', { name: english ? /Easy/ : /Fácil/ }).click();
    await page
      .getByRole('navigation', { name: english ? 'Sections' : 'Seções', exact: true })
      .getByRole('button', { name: english ? /^Library/ : /^Biblioteca/ })
      .click();
    const readLibrary = () =>
      page.evaluate(async () => {
        const db = await new Promise<IDBDatabase>((resolve, reject) => {
          const request = indexedDB.open('meu-anki');
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
        try {
          return await new Promise<Library>((resolve, reject) => {
            const request = db.transaction('library').objectStore('library').get('current');
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
          });
        } finally {
          db.close();
        }
      });
    const before = await readLibrary();
    expect(before.cards).toHaveLength(5);
    expect(before.reviews).toHaveLength(1);
    await upload(packet);
    await expect(page.locator('.alert.success')).toContainText(
      english ? 'Cards imported' : 'Cartões importados'
    );
    await expect(page.locator('.note-card')).toHaveCount(4);
    const after = await readLibrary();
    expect(after.cards).toEqual(before.cards);
    expect(after.reviews).toEqual(before.reviews);
    await upload({
      ...packet,
      cards: [packet.cards[0], { ...packet.cards[1], prompt: '{{c0::broken}}' }]
    });
    await expect(page.locator('.alert.error')).toContainText(
      english ? 'Invalid flashcards file' : 'Arquivo de cartões inválido'
    );
    await expect(page.locator('.note-card')).toHaveCount(4);
    const unchanged = await readLibrary();
    expect(unchanged.revision).toEqual(after.revision);
    expect(unchanged.cards).toEqual(after.cards);
  });
}
