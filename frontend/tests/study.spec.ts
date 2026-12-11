import { expect, test } from '@playwright/test';

test('cria, reabre e revisa um cartão com backup restaurável', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Criar cartão', exact: true }).click();
  await page.getByLabel('Título', { exact: true }).fill('Ownership em Rust');
  await page.getByLabel('Pergunta', { exact: true }).fill('Quantos donos pode ter um valor?');
  await page.getByLabel('Resposta e critérios de acerto').fill('Um único dono.');
  await page.getByLabel('Tags', { exact: true }).fill('rust');
  await page.getByLabel('Tags', { exact: true }).press('Enter');
  await page.getByLabel('Tags', { exact: true }).fill('fundamentos');
  await page.getByLabel('Tags', { exact: true }).press('Enter');
  await page.getByRole('button', { name: 'Salvar cartão' }).click();
  await expect(
    page.locator('.note-card').getByRole('heading', { name: 'Ownership em Rust' })
  ).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Ownership em Rust' })).toBeVisible();
  await page.getByRole('heading', { name: 'Ownership em Rust' }).click();
  await expect(page.getByLabel('Resposta e critérios de acerto')).toHaveValue('Um único dono.');
  await page.getByRole('button', { name: 'Salvar cartão' }).click();
  await page.getByRole('button', { name: 'Começar revisão' }).click();
  await expect(page.getByText('Quantos donos pode ter um valor?', { exact: true })).toBeVisible();
  await expect(page.getByText('Um único dono.', { exact: true })).not.toBeVisible();
  await page.getByRole('button', { name: 'Mostrar resposta' }).click();
  await expect(page.getByText('Um único dono.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Fácil/ }).click();
  await expect(page.getByRole('heading', { name: 'Mais um passo dado.' })).toBeVisible();
  await page.getByRole('button', { name: 'Voltar à biblioteca', exact: true }).last().click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar backup' }).click();
  const file = await download;
  const path = await file.path();
  expect(path).toBeTruthy();
  await page.getByLabel('Selecionar backup').setInputFiles(path!);
  await expect(page.getByRole('dialog')).toContainText('1 nota, 1 cartão e 1 revisão');
  await page.getByRole('button', { name: 'Substituir biblioteca' }).click();
  await expect(page.getByRole('status')).toContainText('restaurada');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Ownership em Rust' })).toBeVisible();
});

test('gera lacunas e a interface cabe em uma tela móvel', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Criar cartão', exact: true }).click();
  await page.getByLabel('Título', { exact: true }).fill('Rust');
  await page.getByLabel('Tipo de cartão').selectOption('cloze');
  await page
    .getByLabel('Texto com lacunas')
    .fill('Rust usa {{c1::ownership}} e {{c2::borrowing}}.');
  await page.getByRole('button', { name: 'Salvar cartão' }).click();
  await page.getByRole('button', { name: 'Começar revisão' }).click();
  await expect(page.getByText('Rust usa […] e borrowing.', { exact: true })).toBeVisible();
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 390);
  await page.screenshot({ path: 'test-results/mobile-review.png', fullPage: true });
});

test('HTML não executa scripts nem estilos fora do cartão', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Criar cartão', exact: true }).click();
  await page.getByLabel('Título', { exact: true }).fill('HTML isolado');
  await page.getByLabel('Tipo de cartão').selectOption('html');
  await page
    .getByLabel('Frente · HTML')
    .fill(
      '<h1>Uma pergunta</h1><script>parent.document.body.dataset.compromised="yes"</script><img src=x onerror="alert(1)">'
    );
  await page.getByLabel('Verso · HTML').fill('<p>Uma resposta</p>');
  await page.getByLabel('CSS do cartão').fill('body { background: #fff; }');
  await page.getByRole('button', { name: 'Salvar cartão' }).click();
  await page.getByRole('button', { name: 'Começar revisão' }).click();
  const frame = page.frameLocator('iframe');
  await expect(frame.getByRole('heading', { name: 'Uma pergunta' })).toBeVisible();
  await expect(frame.locator('script, img')).toHaveCount(0);
  await expect(page.locator('body')).not.toHaveAttribute('data-compromised');
});

test('reabre e salva conteúdo offline após o primeiro carregamento', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>((resolve) =>
        navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), {
          once: true
        })
      );
    }
  });
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: 'Criar cartão', exact: true }).click();
  await page.getByLabel('Título', { exact: true }).fill('Criado offline');
  await page.getByLabel('Pergunta', { exact: true }).fill('Funciona sem conexão?');
  await page.getByLabel('Resposta e critérios de acerto').fill('Sim.');
  await page.getByRole('button', { name: 'Salvar cartão' }).click();
  await expect(
    page.locator('.note-card').getByRole('heading', { name: 'Criado offline' })
  ).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Criado offline' })).toBeVisible();
});
test.beforeEach(async ({ page }) => {
  // Existing round-trip tests exercise the fallback used without a web save picker.
  await page.addInitScript(() =>
    Object.defineProperty(window, 'showSaveFilePicker', { value: undefined, configurable: true })
  );
});
