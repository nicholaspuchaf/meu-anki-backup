import { expect, test, type Page } from '@playwright/test';

async function openTags(page: Page) {
  await page.locator('.sidebar > nav').first().getByRole('button', { name: /^Tags/ }).click();
}
async function createTag(page: Page, name: string) {
  await page.getByLabel('Nome da tag', { exact: true }).fill(name);
  await page.getByRole('button', { name: 'Criar tag', exact: true }).click();
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
}

test('tags independentes, sugestões, Enter, remoção, renomeação, mesclagem e exportação', async ({
  page
}) => {
  await page.goto('/');
  await openTags(page);
  await createTag(page, 'Rust');
  await createTag(page, 'Entrevistas');
  await page.reload();
  await openTags(page);
  await expect(page.getByRole('heading', { name: 'Rust', exact: true })).toBeVisible();
  await page
    .locator('.sidebar > nav')
    .first()
    .getByRole('button', { name: /^Biblioteca/ })
    .click();
  await page.getByRole('button', { name: 'Criar cartão', exact: true }).click();
  await page.getByLabel('Título', { exact: true }).fill('Ownership');
  await page.getByLabel('Pergunta', { exact: true }).fill('Quantos donos?');
  await page.getByLabel('Resposta e critérios de acerto').fill('Um dono.');
  const input = page.getByRole('combobox', { name: 'Tags', exact: true });
  await input.fill('ru');
  await expect(page.getByRole('option', { name: /Rust/ })).toBeVisible();
  await input.press('Enter');
  await expect(page.getByRole('button', { name: 'Remover tag Rust', exact: true })).toBeVisible();
  await input.fill('Fundamentos');
  await input.press('Enter');
  await expect(
    page.getByRole('button', { name: 'Remover tag Fundamentos', exact: true })
  ).toBeVisible();
  await page.getByRole('button', { name: 'Remover tag Fundamentos', exact: true }).click();
  await page.getByRole('button', { name: 'Salvar cartão', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Ownership', exact: true })).toBeVisible();
  await openTags(page);
  await expect(page.getByRole('heading', { name: 'Fundamentos', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Renomear ou mesclar: Rust', exact: true }).click();
  await page.getByLabel('Novo nome para Rust').fill('Entrevistas');
  await page.getByRole('button', { name: 'Salvar nome', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Rust', exact: true })).not.toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar tags', exact: true }).click();
  const file = await download;
  const path = await file.path();
  await page.getByRole('button', { name: 'Excluir tag Entrevistas', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Excluir tag', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Entrevistas', exact: true })).not.toBeVisible();
  await page.getByLabel('Selecionar arquivo de tags').setInputFiles(path!);
  await expect(page.getByRole('heading', { name: 'Entrevistas', exact: true })).toBeVisible();
  await page
    .locator('.sidebar > nav')
    .first()
    .getByRole('button', { name: /^Biblioteca/ })
    .click();
  await page.getByRole('heading', { name: 'Ownership', exact: true }).click();
  await expect(page.getByLabel('Pergunta', { exact: true })).toHaveValue('Quantos donos?');
  await expect(
    page
      .locator('.tag-picker')
      .filter({ has: page.getByRole('combobox', { name: 'Tags', exact: true }) })
      .locator('.tag-chip')
  ).toHaveCount(0);
});

test('três propostas preservam o rascunho, exibem prévia e lembram a escolha', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Criar cartão', exact: true }).click();
  await page.getByLabel('Título', { exact: true }).fill('Como funciona o ownership?');
  await page
    .getByLabel('Pergunta', { exact: true })
    .fill('O que acontece ao mover um valor em Rust?');
  await page
    .getByLabel('Resposta e critérios de acerto')
    .fill('A propriedade é transferida e a variável anterior deixa de ser válida.');
  for (const [layout, title] of [
    ['studio', 'Estúdio'],
    ['focus', 'Foco'],
    ['notebook', 'Caderno']
  ]) {
    await page.getByRole('radio', { name: new RegExp(title) }).check();
    await expect(page.locator(`.composer-${layout}`)).toBeVisible();
    await expect(page.getByLabel('Título', { exact: true })).toHaveValue(
      'Como funciona o ownership?'
    );
    await expect(page.getByLabel('Pergunta', { exact: true })).toHaveValue(
      'O que acontece ao mover um valor em Rust?'
    );
    await page.screenshot({ path: `test-results/editor-${layout}.png`, fullPage: true });
  }
  await page.getByRole('button', { name: 'Salvar cartão', exact: true }).click();
  await expect(
    page
      .locator('.note-card')
      .getByRole('heading', { name: 'Como funciona o ownership?', exact: true })
  ).toBeVisible();
  await page.reload();
  await page.getByRole('heading', { name: 'Como funciona o ownership?', exact: true }).click();
  await expect(page.getByRole('radio', { name: /Caderno/ })).toBeChecked();
  await expect(page.locator('.composer-preview')).toContainText(
    'O que acontece ao mover um valor em Rust?'
  );
  await page.locator('.preview-switch').getByRole('button', { name: 'Verso', exact: true }).click();
  await expect(page.locator('.composer-preview')).toContainText('A propriedade é transferida');
});

for (const width of [320, 390, 768]) {
  test(`${width}px: propostas de editor, tags e leitura sem transbordamento`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/');
    await page.getByRole('button', { name: 'Criar cartão', exact: true }).click();
    await page.getByLabel('Título', { exact: true }).fill('Uma ideia importante');
    await page
      .getByLabel('Pergunta', { exact: true })
      .fill('Como transformar estudo em conhecimento?');
    await page
      .getByLabel('Resposta e critérios de acerto')
      .fill('Praticando recuperação ativa e revisão espaçada.');
    for (const layout of ['Estúdio', 'Foco', 'Caderno']) {
      await page.getByRole('radio', { name: new RegExp(layout) }).check();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
    await page.getByRole('combobox', { name: 'Tags', exact: true }).fill('estudos');
    await page.getByRole('combobox', { name: 'Tags', exact: true }).press('Enter');
    await expect(
      page.getByRole('button', { name: 'Remover tag estudos', exact: true })
    ).toBeVisible();
    await page.getByRole('button', { name: 'Salvar cartão', exact: true }).click();
    await page.getByRole('button', { name: 'Começar revisão', exact: true }).click();
    await page.getByRole('button', { name: 'Aumentar texto' }).click();
    await expect(page.locator('.review-card .plain-content')).toHaveCSS('font-size', '20px');
    await page.getByRole('button', { name: 'Ocultar navegação para estudar' }).click();
    await expect(page.locator('.sidebar')).not.toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await page.screenshot({ path: `test-results/reading-${width}.png`, fullPage: true });
    await page.getByRole('button', { name: 'Mostrar navegação' }).click();
    await page.getByRole('button', { name: 'Voltar à biblioteca', exact: true }).click();
    await openTags(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
}
test.beforeEach(async ({ page }) => {
  // Existing round-trip tests exercise the fallback used without a web save picker.
  await page.addInitScript(() =>
    Object.defineProperty(window, 'showSaveFilePicker', { value: undefined, configurable: true })
  );
});
