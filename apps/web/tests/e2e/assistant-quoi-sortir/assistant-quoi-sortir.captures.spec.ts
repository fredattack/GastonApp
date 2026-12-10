import { test, expect } from '@playwright/test';
import { capture, expectNoHorizontalOverflow, openAs, resetDemo, sheetReady } from '../support/demo';
import { openCalculator } from '../calcul-boites/support';
import { askAssistant, FRED_SAID } from './support';

const FOLDER = 'assistant-quoi-sortir';

test("captures : la réponse de l'assistant, la confirmation, puis l'écran des repas", async ({ page }, testInfo) => {
  resetDemo();
  await askAssistant(page, FRED_SAID);
  await page.getByTestId('assistant-opening').scrollIntoViewIfNeeded();
  await expectNoHorizontalOverflow(page);
  await capture(page, testInfo, FOLDER, '1-assistant-quoi-sortir');

  await page.getByTestId('ai-confirm').click();
  await expect(page.getByTestId('assistant-opening-saved')).toBeVisible();
  await page.getByTestId('assistant-opening-saved').scrollIntoViewIfNeeded();
  await expectNoHorizontalOverflow(page);
  await capture(page, testInfo, FOLDER, '2-assistant-restes-gardes');

  await openAs(page, 'camille', '/repas');
  await sheetReady(page);
  await openCalculator(page);
  await page.getByTestId('box-scope-day').click();
  await expect(page.getByTestId('box-result-croquettes')).toContainText('Sortir 1 boudin de 800 g');
  await expectNoHorizontalOverflow(page);
  await capture(page, testInfo, FOLDER, '3-ecran-repas-meme-calcul');
});
