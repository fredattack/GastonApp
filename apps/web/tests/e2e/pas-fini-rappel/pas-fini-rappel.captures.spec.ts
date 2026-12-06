import { test, expect } from '@playwright/test';
import { capture, expectNoHorizontalOverflow, openAs, resetDemo, sheetReady } from '../support/demo';
import { row } from '../frp-25/support';

const FRED_SAID = "Tous les animaux ont mangé ce matin, sauf Pablo qui n'a pas tout terminé, et Lewis qui n'a pas tout terminé.";
const FOLDER = 'pas-fini-rappel';

test('captures : proposition sur la page Assistant, marque et geste sur la page des repas, rappel sur la ligne', async ({ page }, testInfo) => {
  resetDemo();
  await openAs(page, 'camille', '/ai-assistant');
  await page.getByTestId('chat-input').fill(FRED_SAID);
  await page.getByTestId('chat-input').press('Enter');
  await expect(page.getByTestId('leftover-proposal')).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await capture(page, testInfo, FOLDER, '1-assistant-propose-le-rappel');
  await page.getByTestId('leftover-refuse').click();

  await openAs(page, 'camille', '/feuille');
  await sheetReady(page);
  await page.getByTestId('slot-morning').click();
  await expect(row(page, 'Pablo').getByTestId('line-leftover-create')).toBeVisible();
  await row(page, 'Pablo').scrollIntoViewIfNeeded();
  await expectNoHorizontalOverflow(page);
  await capture(page, testInfo, FOLDER, '2-repas-pas-fini-sans-rappel');

  await row(page, 'Pablo').getByTestId('line-leftover-create').click();
  await expect(row(page, 'Pablo').getByTestId('leftover-proposal')).toBeVisible();
  await row(page, 'Pablo').scrollIntoViewIfNeeded();
  await capture(page, testInfo, FOLDER, '3-geste-creer-un-rappel');

  await row(page, 'Pablo').getByTestId('leftover-accept').click();
  await expect(row(page, 'Pablo').getByTestId('line-leftover-reminder')).toBeVisible();
  await row(page, 'Pablo').scrollIntoViewIfNeeded();
  await expectNoHorizontalOverflow(page);
  await capture(page, testInfo, FOLDER, '4-rappel-sur-la-ligne');
});
