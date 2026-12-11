import { expect, test, type Page } from '@playwright/test';

async function openCollections(page: Page) {
  await page
    .locator('.sidebar > nav')
    .first()
    .getByRole('button', { name: /^(Coleções|Collections)/ })
    .click();
}

for (const english of [false, true]) {
  test(`coleções: gestão, sugestões, vínculos, revisão e exportação (${english ? 'en' : 'pt-BR'})`, async ({
    page
  }) => {
    await page.setViewportSize({ width: english ? 1280 : 390, height: 844 });
    await page.goto('/');
    if (english) await page.getByRole('button', { name: 'Switch to English' }).click();
    await openCollections(page);
    for (const name of ['Sistemas', 'Entrevistas']) {
      await page
        .getByLabel(english ? 'Collection name' : 'Nome da coleção', { exact: true })
        .fill(name);
      await page
        .getByRole('button', { name: english ? 'Create collection' : 'Criar coleção', exact: true })
        .click();
      await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    }
    await page.reload();
    await openCollections(page);
    await expect(page.getByRole('heading', { name: 'Sistemas', exact: true })).toBeVisible();
    await page
      .locator('.sidebar > nav')
      .first()
      .getByRole('button', { name: /^(Biblioteca|Library)/ })
      .click();
    await page
      .getByRole('button', { name: english ? 'Create card' : 'Criar cartão', exact: true })
      .click();
    await page
      .getByLabel(english ? 'Title' : 'Título', { exact: true })
      .fill('Consistência distribuída');
    await page
      .getByLabel(english ? 'Question' : 'Pergunta', { exact: true })
      .fill('O que significa consistência eventual?');
    await page
      .getByLabel(english ? 'Answer and success criteria' : 'Resposta e critérios de acerto')
      .fill('As réplicas convergem na ausência de novas atualizações.');
    await page
      .getByRole('button', {
        name: english ? 'Remove collection My studies' : 'Remover coleção Meus estudos',
        exact: true
      })
      .click();
    const picker = page.getByRole('combobox', {
      name: english ? 'Collections' : 'Coleções',
      exact: true
    });
    await picker.fill('sis');
    await expect(page.getByRole('option', { name: /Sistemas/ })).toBeVisible();
    await picker.press('Enter');
    await picker.fill('Entrevistas');
    await picker.press('Enter');
    await picker.fill('Algoritmos');
    await picker.press('Enter');
    await page
      .getByRole('button', {
        name: english ? 'Remove collection Algoritmos' : 'Remover coleção Algoritmos',
        exact: true
      })
      .click();
    await page
      .getByRole('button', { name: english ? 'Save card' : 'Salvar cartão', exact: true })
      .click();
    await expect(
      page.locator('.note-card').getByRole('heading', { name: 'Consistência distribuída' })
    ).toBeVisible();
    await page.reload();
    await expect(page.locator('.note-card')).toHaveCount(1);
    for (const name of ['Sistemas', 'Entrevistas']) {
      await page.locator('.collection-select select').selectOption(name);
      await expect(page.locator('.note-card')).toHaveCount(1);
    }
    await page.locator('.collection-select select').selectOption('');
    await page
      .getByRole('button', { name: english ? 'Start review' : 'Começar revisão', exact: true })
      .click();
    await expect(page.getByRole('progressbar')).toHaveAttribute('max', '1');
    await page
      .getByRole('button', { name: english ? 'Show answer' : 'Mostrar resposta', exact: true })
      .click();
    await page.getByRole('button', { name: english ? /Easy/ : /Fácil/ }).click();
    await page
      .getByRole('button', {
        name: english ? 'Back to library' : 'Voltar à biblioteca',
        exact: true
      })
      .last()
      .click();
    await page.locator('.collection-select select').selectOption('Sistemas');
    await openCollections(page);
    await page
      .getByRole('button', {
        name: `${english ? 'Rename or merge' : 'Renomear ou mesclar'}: Sistemas`,
        exact: true
      })
      .click();
    await page
      .getByLabel(english ? 'New name for Sistemas' : 'Novo nome para Sistemas')
      .fill('Entrevistas');
    await page
      .getByRole('button', { name: english ? 'Save name' : 'Salvar nome', exact: true })
      .click();
    await expect(page.getByRole('heading', { name: 'Sistemas', exact: true })).not.toBeVisible();
    await expect(page.getByRole('heading', { name: 'Algoritmos', exact: true })).toBeVisible();
    const download = page.waitForEvent('download');
    await page
      .getByRole('button', {
        name: english ? 'Export collections' : 'Exportar coleções',
        exact: true
      })
      .click();
    const file = await download;
    const path = await file.path();
    await page
      .getByRole('button', {
        name: english ? 'Delete collection Entrevistas' : 'Excluir coleção Entrevistas',
        exact: true
      })
      .click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: english ? 'Delete collection' : 'Excluir coleção', exact: true })
      .click();
    await expect(page.getByRole('heading', { name: 'Entrevistas', exact: true })).not.toBeVisible();
    await page
      .getByLabel(english ? 'Select collections file' : 'Selecionar arquivo de coleções')
      .setInputFiles(path!);
    await expect(page.getByRole('heading', { name: 'Entrevistas', exact: true })).toBeVisible();
    await page
      .locator('.sidebar > nav')
      .first()
      .getByRole('button', { name: /^(Biblioteca|Library)/ })
      .click();
    await expect(page.locator('.note-card')).toHaveCount(1);
    await expect(page.locator('.note-card')).toContainText(english ? 'Unassigned' : 'Sem coleção');
    const backup = page.waitForEvent('download');
    await page
      .getByRole('button', { name: english ? 'Export backup' : 'Exportar backup', exact: true })
      .click();
    const backupFile = await backup;
    await page
      .getByLabel(english ? 'Select backup' : 'Selecionar backup')
      .setInputFiles((await backupFile.path())!);
    await expect(page.getByRole('dialog')).toContainText(english ? '1 review' : '1 revisão');
    await page.getByRole('button', { name: english ? 'Cancel' : 'Cancelar', exact: true }).click();
    await page
      .locator('.note-card')
      .getByRole('heading', { name: 'Consistência distribuída' })
      .click();
    await expect(page.locator('.tag-picker').first().locator('.tag-chip')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
      english ? 1280 : 390
    );
  });
}
test.beforeEach(async ({ page }) => {
  // Existing round-trip tests exercise the fallback used without a web save picker.
  await page.addInitScript(() =>
    Object.defineProperty(window, 'showSaveFilePicker', { value: undefined, configurable: true })
  );
});
