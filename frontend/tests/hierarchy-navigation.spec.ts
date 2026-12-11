import { expect, test, type Page } from '@playwright/test';
import fixture from '../../fixtures/library.json' with { type: 'json' };

async function restoreTree(page: Page) {
  const definitions = [
    { id: 'root', title: 'Cartão da pasta principal', collections: ['Programação'] },
    {
      id: 'rust',
      title: 'Cartão de Rust',
      collections: ['Programação/Rust', 'Programação/Rust/Ownership']
    },
    { id: 'deep', title: 'Cartão de Ownership', collections: ['Programação/Rust/Ownership'] },
    { id: 'similar', title: 'Cartão de outro assunto', collections: ['Programação/Rustacean'] }
  ];
  const library = {
    ...fixture,
    revision: 0,
    reviews: [],
    collections: ['Programação/Rust/Ownership', 'Programação/Rustacean'],
    notes: definitions.map((definition) => ({
      ...fixture.notes[0],
      ...definition,
      collection: definition.collections[0]
    })),
    cards: definitions.map((definition) => ({
      ...fixture.cards[0],
      id: `${definition.id}:front`,
      noteId: definition.id,
      schedule: {
        ...fixture.cards[0].schedule,
        due: '2020-01-01T00:00:00.000Z',
        last_review: '2020-01-01T00:00:00.000Z'
      }
    }))
  };
  await page.getByLabel('Selecionar backup', { exact: true }).evaluate((element, library) => {
    const transfer = new DataTransfer();
    transfer.items.add(
      new File([JSON.stringify({ format: 'meu-anki-backup', version: 1, library })], 'tree.json', {
        type: 'application/json'
      })
    );
    const input = element as HTMLInputElement;
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, library);
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Substituir biblioteca', exact: true })
    .click();
  await expect(page.locator('.alert.success')).toContainText('restaurada');
}

async function nav(page: Page, name: string) {
  await page
    .getByRole('navigation', { name: 'Seções', exact: true })
    .getByRole('button', { name: new RegExp(`^${name}`) })
    .click();
}

for (const viewport of [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 844, height: 390 }
]) {
  test(`${viewport.width}px: navegação inferior sem cobrir conteúdo ou duplicar seções`, async ({
    page
  }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Sua biblioteca.' })).toBeVisible();
    const menu = page.getByRole('navigation', { name: 'Seções', exact: true });
    await expect(menu).toHaveCSS('position', 'fixed');
    const box = await menu.boundingBox();
    expect(Math.round(box!.y + box!.height)).toBe(viewport.height);
    expect(box!.y).toBeGreaterThan(viewport.height - 100);
    expect(await menu.getByRole('button').count()).toBe(4);
    await expect(page.locator('.study-banner')).toHaveCount(0);
    await nav(page, 'Coleções');
    await expect(menu.getByRole('button', { name: /^Coleções/ })).toHaveAttribute(
      'aria-current',
      'page'
    );
    await page.getByLabel('Nome da coleção', { exact: true }).fill('Nova pasta');
    await page.getByRole('button', { name: 'Criar coleção', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Nova pasta', exact: true })).toBeVisible();
    await nav(page, 'Biblioteca');
    await page.getByRole('button', { name: 'Criar cartão', exact: true }).click();
    await page.getByLabel('Título', { exact: true }).fill('Um cartão no celular');
    await page.getByLabel('Pergunta', { exact: true }).fill('Qual é a pergunta?');
    await page.getByLabel('Resposta e critérios de acerto').fill('Uma resposta.');
    const save = page.getByRole('button', { name: 'Salvar cartão', exact: true });
    await save.scrollIntoViewIfNeeded();
    const saveBox = await save.boundingBox();
    expect(saveBox!.y + saveBox!.height).toBeLessThanOrEqual(box!.y);
    await save.click();
    await expect(
      page.locator('.note-card').getByRole('heading', { name: 'Um cartão no celular' })
    ).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);
    if (viewport.width === 390)
      await page.screenshot({ path: 'test-results/mobile-bottom-navigation.png', fullPage: false });
  });
}

for (const width of [390, 1280]) {
  test(`${width}px: pasta, subpasta e sub-subpasta selecionam o escopo correto`, async ({
    page
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/');
    await restoreTree(page);
    const select = page.locator('.collection-select select');
    await select.selectOption('Programação');
    await expect(page.locator('.note-card')).toHaveCount(4);
    await page.getByRole('checkbox', { name: 'Incluir subcoleções' }).uncheck();
    await expect(page.locator('.note-card')).toHaveCount(1);
    await page.getByRole('button', { name: 'Começar revisão', exact: true }).click();
    await expect(page.getByRole('progressbar')).toHaveAttribute('max', '1');
    await page.getByRole('button', { name: 'Voltar à biblioteca', exact: true }).click();
    await select.selectOption('Programação/Rust');
    await expect(page.locator('.note-card')).toHaveCount(2);
    await page.getByRole('button', { name: 'Começar revisão', exact: true }).click();
    await expect(page.getByRole('progressbar')).toHaveAttribute('max', '2');
    await page.getByRole('button', { name: 'Voltar à biblioteca', exact: true }).click();
    await select.selectOption('Programação/Rust/Ownership');
    await expect(page.locator('.note-card')).toHaveCount(2);
    await nav(page, 'Coleções');
    await page.getByRole('button', { name: 'Revisar coleção Programação', exact: true }).click();
    await expect(page.getByRole('progressbar')).toHaveAttribute('max', '4');
    await page.getByRole('button', { name: 'Voltar à biblioteca', exact: true }).click();
    await nav(page, 'Coleções');
    await page
      .getByRole('button', { name: 'Criar subcoleção de Programação/Rust/Ownership', exact: true })
      .click();
    await expect(page.getByRole('combobox', { name: 'Coleção pai', exact: true })).toHaveValue(
      'Programação/Rust/Ownership'
    );
    await page.getByLabel('Nome da coleção', { exact: true }).fill('Borrowing');
    await page.getByRole('button', { name: 'Criar coleção', exact: true }).click();
    await expect(page.locator('[data-path="Programação/Rust/Ownership/Borrowing"]')).toBeVisible();
    await page.screenshot({ path: `test-results/nested-collections-${width}.png`, fullPage: true });
    await page
      .getByRole('main')
      .getByRole('button', { name: 'Recolher Programação/Rust', exact: true })
      .click();
    await expect(page.locator('[data-path="Programação/Rust/Ownership"]')).not.toBeVisible();
    await page
      .getByRole('main')
      .getByRole('button', { name: 'Expandir Programação/Rust', exact: true })
      .click();
    await page.getByRole('combobox', { name: 'Coleção pai', exact: true }).selectOption('');
    await page.getByLabel('Nome da coleção', { exact: true }).fill('Preparação');
    await page.getByRole('button', { name: 'Criar coleção', exact: true }).click();
    await expect(page.locator('[data-path="Preparação"]')).toBeVisible();
    await page
      .getByRole('button', { name: 'Renomear ou mesclar: Programação/Rust', exact: true })
      .click();
    const destination = page.getByRole('combobox', { name: 'Mover para', exact: true });
    await expect(destination.locator('option[value="Programação/Rust/Ownership"]')).toHaveCount(0);
    await destination.selectOption('Preparação');
    await page.getByRole('button', { name: 'Salvar nome', exact: true }).click();
    await expect(page.locator('[data-path="Preparação/Rust/Ownership/Borrowing"]')).toBeVisible();
    await expect(page.locator('[data-path="Programação/Rust"]')).toHaveCount(0);
    await page
      .getByRole('button', { name: 'Excluir coleção Preparação/Rust', exact: true })
      .click();
    await expect(page.getByRole('dialog')).toContainText('todas as suas subcoleções');
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Excluir coleção', exact: true })
      .click();
    await expect(page.locator('[data-path="Preparação/Rust/Ownership"]')).toHaveCount(0);
    await nav(page, 'Biblioteca');
    await select.selectOption('');
    await expect(page.locator('.note-card')).toHaveCount(4);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
}
