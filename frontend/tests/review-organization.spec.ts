import { expect, test } from '@playwright/test';
import fixture from '../../fixtures/library.json' with { type: 'json' };
import type { Library } from '../src/lib/domain';

for (const english of [false, true]) {
  test(`revisão: aposenta uma variante, marca melhoria e preserva histórico (${english ? 'en' : 'pt-BR'})`, async ({
    page
  }) => {
    await page.setViewportSize({ width: english ? 1280 : 320, height: 844 });
    await page.goto('/');
    if (english) await page.getByRole('button', { name: 'Switch to English' }).click();
    const library = {
      ...fixture,
      notes: [
        ...fixture.notes,
        {
          ...fixture.notes[0],
          id: 'status',
          title: 'Duas ideias',
          kind: 'cloze',
          prompt: 'Primeira: {{c1::alfa}}. Segunda: {{c2::beta}}.'
        }
      ],
      cards: [
        ...fixture.cards,
        ...['c1', 'c2'].map((variant) => ({
          ...fixture.cards[0],
          id: `status:${variant}`,
          noteId: 'status',
          variant,
          schedule: { ...fixture.cards[0].schedule, due: '2020-01-01T00:00:00.000Z' }
        }))
      ]
    };
    await page
      .getByLabel(english ? 'Select backup' : 'Selecionar backup', { exact: true })
      .evaluate((element, library) => {
        const transfer = new DataTransfer();
        transfer.items.add(
          new File(
            [JSON.stringify({ format: 'meu-anki-backup', version: 1, library })],
            'study.json',
            { type: 'application/json' }
          )
        );
        (element as HTMLInputElement).files = transfer.files;
        element.dispatchEvent(new Event('change', { bubbles: true }));
      }, library);
    await page
      .getByRole('dialog')
      .getByRole('button', {
        name: english ? 'Replace library' : 'Substituir biblioteca',
        exact: true
      })
      .click();
    await expect(page.locator('.alert.success')).toContainText(english ? 'restored' : 'restaurada');
    const load = () =>
      page.evaluate(async () => {
        const db = await new Promise<IDBDatabase>((resolve) => {
          const request = indexedDB.open('meu-anki');
          request.onsuccess = () => resolve(request.result);
        });
        try {
          return await new Promise<Library>((resolve) => {
            const request = db.transaction('library').objectStore('library').get('current');
            request.onsuccess = () => resolve(request.result);
          });
        } finally {
          db.close();
        }
      });
    const before = await load();
    await page
      .getByRole('button', { name: english ? 'Start review' : 'Começar revisão', exact: true })
      .click();
    await expect(page.locator('.topbar')).toHaveCount(0);
    await expect(
      page.locator('.review-card').getByRole('heading', { name: 'Duas ideias', exact: true })
    ).toHaveCount(0);
    if (!english) {
      await expect(page.locator('.sidebar .brand')).not.toBeVisible();
      await expect(page.locator('.sidebar')).toHaveCSS('height', '0px');
      await expect(page.getByRole('navigation', { name: 'Seções', exact: true })).toBeVisible();
    } else {
      await expect(page.locator('.sidebar .brand')).toBeVisible();
    }
    await expect(
      page.getByRole('heading', { name: english ? 'Your review.' : 'Sua revisão.', exact: true })
    ).toHaveCount(0);
    await expect(page.locator('.review-card .plain-content').first()).toContainText(
      'Primeira: […]. Segunda: beta.'
    );
    await expect(page.locator('.review-card')).toHaveCSS('border-top-left-radius', '0px');
    const extras = page.getByRole('group', {
      name: english ? 'Organize card' : 'Organizar cartão'
    });
    const flag = extras.getByRole('button', {
      name: english ? 'Mark for improvement' : 'Marcar para melhoria',
      exact: true
    });
    await expect(flag).toHaveCSS('border-top-left-radius', '0px');
    await flag.click();
    await expect(
      extras.getByRole('button', {
        name: english ? 'Remove improvement mark' : 'Remover marca de melhoria',
        exact: true
      })
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.review-card .plain-content').first()).toContainText(
      'Primeira: […]. Segunda: beta.'
    );
    await page
      .getByRole('button', { name: english ? 'Show answer' : 'Mostrar resposta', exact: true })
      .click();
    await expect(page.locator('.rating-grid button')).toHaveCount(4);
    await expect(
      page
        .locator('.rating-grid')
        .getByRole('button', { name: english ? 'Retire card' : 'Aposentar cartão', exact: true })
    ).toHaveCount(0);
    await extras
      .getByRole('button', { name: english ? 'Retire card' : 'Aposentar cartão', exact: true })
      .click();
    await expect(page.locator('.review-card .plain-content').first()).toContainText(
      'Primeira: alfa. Segunda: […].'
    );
    await expect(page.getByRole('progressbar')).toHaveAttribute('value', '1');
    const after = await load();
    expect(after.cards.find((card) => card.id === 'status:c1')?.retired).toBe(true);
    expect(after.cards.find((card) => card.id === 'status:c1')?.needsImprovement).toBe(true);
    expect(after.cards.find((card) => card.id === 'status:c2')?.retired).toBe(false);
    expect(after.cards.map((card) => card.schedule)).toEqual(
      before.cards.map((card) => card.schedule)
    );
    expect(after.reviews).toEqual(before.reviews);
    await page.reload();
    await page
      .getByRole('button', {
        name: english ? 'Retired flashcards' : 'Flashcards aposentados',
        exact: true
      })
      .click();
    await expect(page.locator('.card-status-row')).toHaveCount(1);
    await expect(page.locator('.card-status-row')).toContainText('(c1)');
    await page
      .getByRole('button', { name: english ? 'Reactivate card' : 'Reativar cartão', exact: true })
      .click();
    await expect(page.locator('.card-status-row')).toHaveCount(0);
    await page
      .getByRole('button', {
        name: english ? 'Marked for improvement' : 'Marcados para melhoria',
        exact: true
      })
      .click();
    await expect(page.locator('.card-status-row')).toHaveCount(1);
    await page
      .getByRole('button', { name: english ? 'Edit content' : 'Editar conteúdo', exact: true })
      .click();
    await page
      .getByLabel(english ? 'Title' : 'Título', { exact: true })
      .fill('Duas ideias revisadas');
    await page
      .getByRole('button', { name: english ? 'Save card' : 'Salvar cartão', exact: true })
      .click();
    await expect(page.locator('.card-status-row')).toContainText('Duas ideias revisadas');
    await page
      .getByRole('button', {
        name: english ? 'Remove improvement mark' : 'Remover marca de melhoria',
        exact: true
      })
      .click();
    await expect(page.locator('.card-status-row')).toHaveCount(0);
    const final = await load();
    expect(final.cards.find((card) => card.id === 'status:c1')?.retired).toBe(false);
    expect(final.cards.find((card) => card.id === 'status:c1')?.needsImprovement).toBe(false);
    expect(final.reviews).toEqual(before.reviews);
    await page
      .getByRole('navigation', { name: english ? 'Sections' : 'Seções', exact: true })
      .getByRole('button', { name: english ? /^Review/ : /^Revisar/ })
      .click();
    await expect(page.locator('.review-card .plain-content').first()).toContainText(
      'Primeira: […]. Segunda: beta.'
    );
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
      english ? 1280 : 320
    );
  });
}
