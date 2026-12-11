import { expect, test, type Page } from '@playwright/test';
import fixture from '../../fixtures/library.json' with { type: 'json' };

async function fits(page: Page) {
  const size = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth
  }));
  expect(size.document).toBeLessThanOrEqual(size.viewport + 1);
  expect(size.body).toBeLessThanOrEqual(size.viewport + 1);
}

test('bandeira troca a língua, preserva rascunho e persiste junto com o tema', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Criar cartão', exact: true }).click();
  await page.getByLabel('Título', { exact: true }).fill('Conteúdo que não deve ser traduzido');
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue(
    'Conteúdo que não deve ser traduzido'
  );
  await expect(page.getByLabel('Card type')).toContainText('Question and answer');
  await page.getByRole('button', { name: 'Switch to dark mode' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveCSS('background-color', 'rgb(8, 14, 24)');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Your library.' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Mudar para português' }).click();
  await expect(page.getByRole('heading', { name: 'Sua biblioteca.' })).toBeVisible();
  await page.getByRole('button', { name: 'Ativar modo claro' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('segue o sistema até a escolha manual e mantém a escolha ao reabrir', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('button', { name: 'Ativar modo escuro' }).click();
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

const sizes = [
  { width: 320, height: 568 },
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 600, height: 960 },
  { width: 768, height: 1024 },
  { width: 844, height: 390 },
  { width: 1280, height: 800 }
];

for (const size of sizes) {
  for (const language of ['pt-BR', 'en'] as const) {
    for (const theme of ['light', 'dark'] as const) {
      test(`${size.width}×${size.height} ${language} ${theme}: biblioteca, editor, revisão e diálogo`, async ({
        page
      }) => {
        await page.setViewportSize(size);
        await page.addInitScript(
          ({ language, theme }) => {
            localStorage.setItem('meu-anki.locale', language);
            localStorage.setItem('meu-anki.theme', theme);
          },
          { language, theme }
        );
        const english = language === 'en';
        await page.goto('/');
        await expect(
          page.getByRole('heading', { name: english ? 'Your library.' : 'Sua biblioteca.' })
        ).toBeVisible();
        await fits(page);
        const flag = page.getByRole('button', {
          name: english ? 'Mudar para português' : 'Switch to English'
        });
        const flagBox = await flag.boundingBox();
        expect(flagBox?.width).toBeGreaterThanOrEqual(44);
        expect(flagBox?.height).toBeGreaterThanOrEqual(44);
        expect(flagBox!.x + flagBox!.width).toBeLessThanOrEqual(size.width);
        expect(flagBox!.y).toBeLessThan(210);
        const themeButton = page.locator('.appearance-controls button').last();
        await expect(flag).toHaveCSS('border-top-width', '0px');
        await expect(themeButton).toHaveCSS('border-top-width', '0px');
        const themeBox = await themeButton.boundingBox();
        const personalBox = await page.locator('.local-badge').boundingBox();
        expect(flagBox!.x).toBeLessThan(themeBox!.x);
        expect(themeBox!.x + themeBox!.width).toBeLessThanOrEqual(personalBox!.x);
        const flagImage = await flag.locator('svg').boundingBox();
        expect(flagImage!.width).toBeGreaterThan(flagImage!.height);

        await page
          .getByRole('button', { name: english ? 'Create card' : 'Criar cartão', exact: true })
          .click();
        await page
          .getByLabel(english ? 'Title' : 'Título', { exact: true })
          .fill('DistributedSystems'.repeat(9));
        await page
          .getByLabel(english ? 'Question' : 'Pergunta', { exact: true })
          .fill('https://example.test/' + 'LongQuestion'.repeat(40));
        await page
          .getByLabel(english ? 'Answer and success criteria' : 'Resposta e critérios de acerto')
          .fill('Uma resposta com explicação. An answer with an explanation.');
        await page
          .getByRole('combobox', { name: english ? 'Collections' : 'Coleções', exact: true })
          .fill('Collection'.repeat(10));
        await page
          .getByRole('combobox', { name: english ? 'Collections' : 'Coleções', exact: true })
          .press('Enter');
        await page.getByLabel('Tags', { exact: true }).fill('longtag'.repeat(10));
        await page.getByLabel('Tags', { exact: true }).press('Enter');
        await fits(page);
        await page
          .getByRole('button', { name: english ? 'Save card' : 'Salvar cartão', exact: true })
          .click();
        await expect(page.locator('.alert.success')).toContainText(
          english ? 'Card saved.' : 'Cartão salvo.'
        );
        await fits(page);
        if (size.width <= 800) {
          await page
            .getByRole('combobox', { name: english ? 'Filter tag' : 'Filtrar tag', exact: true })
            .selectOption('longtag'.repeat(10));
          await fits(page);
        }
        await page
          .getByRole('button', { name: english ? 'Start review' : 'Começar revisão', exact: true })
          .click();
        await page
          .getByRole('button', { name: english ? 'Show answer' : 'Mostrar resposta', exact: true })
          .click();
        await fits(page);
        if (size.width <= 430) {
          const buttons = page.locator('.rating');
          for (const button of await buttons.all()) {
            const box = await button.boundingBox();
            expect(box!.width).toBeGreaterThanOrEqual(100);
            expect(box!.height).toBeGreaterThanOrEqual(44);
          }
        }
        if (theme === 'dark' && language === 'en' && [320, 390, 1280].includes(size.width)) {
          await page.screenshot({
            path: `test-results/dark-review-${size.width}.png`,
            fullPage: true
          });
        }
        await page.getByRole('button', { name: english ? 'Easy' : 'Fácil', exact: false }).click();
        await page
          .getByRole('button', {
            name: english ? 'Back to library' : 'Voltar à biblioteca',
            exact: true
          })
          .last()
          .click();
        await page.evaluate((library) => {
          const file = new File(
            [JSON.stringify({ format: 'meu-anki-backup', version: 1, library })],
            'backup.json',
            { type: 'application/json' }
          );
          const transfer = new DataTransfer();
          transfer.items.add(file);
          const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
          input.files = transfer.files;
          input.dispatchEvent(new Event('change', { bubbles: true }));
        }, fixture);
        await expect(page.getByRole('dialog')).toBeVisible();
        await fits(page);
        const dialog = await page.getByRole('dialog').boundingBox();
        expect(dialog!.x).toBeGreaterThanOrEqual(0);
        expect(dialog!.y).toBeGreaterThanOrEqual(0);
        expect(dialog!.x + dialog!.width).toBeLessThanOrEqual(size.width);
        expect(dialog!.y + dialog!.height).toBeLessThanOrEqual(size.height);
        await page
          .getByRole('button', { name: english ? 'Cancel' : 'Cancelar', exact: true })
          .click();
      });
    }
  }
}

test('HTML livre acompanha tema e idioma mantendo o isolamento', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await page.getByRole('button', { name: 'Switch to dark mode' }).click();
  await page.getByRole('button', { name: 'Create card', exact: true }).click();
  await page.getByLabel('Title', { exact: true }).fill('HTML theme');
  await page.getByLabel('Card type').selectOption('html');
  await page.getByLabel('Front · HTML').fill('<h1>Hello</h1><script>alert(1)</script>');
  await page.getByLabel('Back · HTML').fill('<p>Answer</p>');
  await page.getByRole('button', { name: 'Save card' }).click();
  await page.getByRole('button', { name: 'Start review' }).click();
  const frame = page.frameLocator('iframe[title="Card question"]');
  await expect(frame.locator('html')).toHaveAttribute('lang', 'en');
  await expect(frame.locator('body')).toHaveCSS('background-color', 'rgb(18, 29, 43)');
  await expect(frame.locator('body')).toHaveCSS('color', 'rgb(244, 247, 251)');
  await expect(frame.locator('script')).toHaveCount(0);
  await page.getByRole('button', { name: 'Back to library', exact: true }).first().click();
  await page.getByRole('button', { name: 'Switch to light mode' }).click();
  await page.getByRole('button', { name: 'Start review', exact: true }).click();
  await expect(frame.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
});
