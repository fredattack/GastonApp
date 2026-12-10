import { test, expect } from '@playwright/test';
import { capture, expectNoHorizontalOverflow, openAs, resetDemo, sheetReady } from '../support/demo';
import { croquettesForLewisAtMorning, fredsMorning, givePackages, openCalculator, result, treatsForAthos } from './support';

const FOLDER = 'calcul-boites';

test.describe('FRP-91 : calcul des boîtes, captures', () => {
  test.beforeEach(() => resetDemo());

  test("le bouton, l'exemple de Fred, deux tailles, la journée, l'autre appareil", async ({ page, browser }, testInfo) => {
    const shot = async (name: string) => {
      await expectNoHorizontalOverflow(page);
      await capture(page, testInfo, FOLDER, name);
    };

    await treatsForAthos();
    await fredsMorning();
    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    await page.getByTestId('slot-morning').click();
    await shot('1-ligne-des-totaux-avec-le-bouton');

    await openCalculator(page);
    await shot('2-fenetre-sans-conditionnement');

    await givePackages(page, 'patee', 'boîte', ['800']);
    await page.getByTestId('box-opened-patee').fill('600');
    await expect(result(page, 'patee')).toContainText('Sortir 2 boîtes de 800 g');
    await page.getByTestId('box-food-patee').scrollIntoViewIfNeeded();
    await shot('3-mou-2-boites-restera-50-g');

    await givePackages(page, 'croquettes', 'boudin', ['1000']);
    await page.getByTestId('box-opened-croquettes').fill('300');
    await expect(result(page, 'croquettes')).toContainText('Sortir 2 boudins de 1 kg');
    await page.getByTestId('box-result-croquettes').scrollIntoViewIfNeeded();
    await shot('4-dur-2-boudins-restera-850-g');

    await page.getByTestId('box-food-friandises|sachet').scrollIntoViewIfNeeded();
    await shot('5-ligne-sans-grammes-sans-calcul');

    await page.getByTestId('box-save').click();
    await expect(page.getByTestId('box-calculator')).toHaveCount(0);

    const other = await browser.newContext({ viewport: page.viewportSize()!, hasTouch: testInfo.project.use.hasTouch, locale: 'fr-BE', timezoneId: 'Europe/Brussels' });
    const alex = await other.newPage();
    await openAs(alex, 'alex', '/repas');
    await sheetReady(alex);
    await alex.getByTestId('slot-morning').click();
    await openCalculator(alex);
    await expect(alex.getByTestId('box-opened-patee')).toHaveValue('50');
    await alex.evaluate(() => document.fonts.ready);
    await capture(alex, testInfo, FOLDER, '6-autre-appareil-taille-et-reste-repris');

    await alex.getByTestId('box-pack-patee').click();
    await alex.getByTestId('box-packages-patee-add-size').click();
    await alex.getByTestId('box-packages-patee-size-1').fill('600');
    await alex.getByTestId('box-opened-patee').fill('1000');
    await expect(result(alex, 'patee')).toContainText('Sortir 2 boîtes de 600 g');
    await alex.getByTestId('box-result-patee').scrollIntoViewIfNeeded();
    await capture(alex, testInfo, FOLDER, '7-deux-tailles-plus-petit-surplus');

    await alex.getByTestId('box-scope-day').click();
    await alex.getByTestId('box-scope').scrollIntoViewIfNeeded();
    await capture(alex, testInfo, FOLDER, '8-journee-total-du-jour');
    await other.close();
  });
  test('un animal à deux aliments au même repas', async ({ page }, testInfo) => {
    await fredsMorning();
    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    await page.getByTestId('slot-morning').click();
    await croquettesForLewisAtMorning(page, '60');
    await page.locator('[data-label="Lewis"]').first().scrollIntoViewIfNeeded();
    await expectNoHorizontalOverflow(page);
    await capture(page, testInfo, FOLDER, '9-lewis-deux-aliments-au-matin', true);

    await openCalculator(page);
    await givePackages(page, 'patee', 'boîte', ['800']);
    await givePackages(page, 'croquettes', 'boudin', ['1000']);
    await page.getByTestId('box-opened-patee').fill('600');
    await page.getByTestId('box-opened-croquettes').fill('300');
    await expect(result(page, 'croquettes')).toContainText('Restera 790 g après le repas');
    await page.getByTestId('box-result-croquettes').scrollIntoViewIfNeeded();
    await expectNoHorizontalOverflow(page);
    await capture(page, testInfo, FOLDER, '10-deux-aliments-chacun-son-calcul');
  });
});
