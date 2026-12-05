import { test, expect } from '@playwright/test';
import { capture, expectNoHorizontalOverflow, resetDemo } from '../support/demo';
import { chip, choose, openOn, packAndOpen, pateeForLewisAtNoon, result } from './support';

const FOLDER = 'calcul-multi-repas';

test.describe('Calcul des boîtes sur plusieurs repas, captures', () => {
  test.beforeEach(async () => {
    resetDemo();
    await pateeForLewisAtNoon();
  });

  test('un repas, Matin + Soir, les trois, le dernier repas gardé', async ({ page }, testInfo) => {
    const shot = async (name: string) => {
      await expectNoHorizontalOverflow(page);
      await capture(page, testInfo, FOLDER, name);
    };

    await openOn(page, 'morning');
    await packAndOpen(page);
    await page.getByTestId('box-scope').scrollIntoViewIfNeeded();
    await shot('1-ouverture-matin-seul');

    await choose(page, ['noon']);
    await expect(result(page, 'patee')).toContainText('Restera 550 g après le repas');
    await page.getByTestId('box-scope').scrollIntoViewIfNeeded();
    await shot('2-midi-seul');

    await choose(page, ['evening']);
    await expect(result(page, 'croquettes')).toContainText('Restera 535 g après le repas');
    await page.getByTestId('box-scope').scrollIntoViewIfNeeded();
    await shot('3-soir-seul');

    await choose(page, ['morning', 'evening']);
    await expect(result(page, 'patee')).toContainText('Sortir 1 boîte de 800 g');
    await expect(result(page, 'croquettes')).toContainText('Sortir 2 boudins de 1 kg');
    await page.getByTestId('box-scope').scrollIntoViewIfNeeded();
    await shot('4-matin-et-soir');

    await chip(page, 'day').click();
    await expect(result(page, 'patee')).toContainText('Sortir 2 boîtes de 800 g');
    await page.getByTestId('box-scope').scrollIntoViewIfNeeded();
    await shot('5-toute-la-journee');
    await page.getByTestId('box-result-croquettes').scrollIntoViewIfNeeded();
    await shot('6-toute-la-journee-croquettes');
  });
});
