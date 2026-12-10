import { test, expect } from '@playwright/test';
import { openAs, resetDemo, sheetReady, watchForCrashes } from '../support/demo';
import {
  foodsOf,
  fredsMorning,
  givePackages,
  croquettesForLewisAtMorning,
  lewisMorning,
  openCalculator,
  result,
  stockOf,
  treatsForAthos,
} from './support';

test.describe('FRP-91 : calculer les boîtes et boudins à sortir', () => {
  test.beforeEach(() => resetDemo());

  test("l'exemple de Fred : 2 boîtes, restera 50 g ; 2 boudins, restera 850 g ; tailles et restes gardés pour le foyer", async ({ page, browser }) => {
    const crashes = watchForCrashes(page);
    await fredsMorning();
    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    await page.getByTestId('slot-morning').click();
    await openCalculator(page);

    await expect(page.getByTestId('box-scope-morning')).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByTestId('box-need-patee')).toHaveText('2150 g');
    await expect(page.getByTestId('box-need-croquettes')).toHaveText('1450 g');
    await expect(result(page, 'patee')).toContainText('à prendre');

    await givePackages(page, 'patee', 'boîte', ['800']);
    await givePackages(page, 'croquettes', 'boudin', ['1000']);
    await page.getByTestId('box-opened-patee').fill('600');
    await page.getByTestId('box-opened-croquettes').fill('300');

    await expect(result(page, 'patee')).toContainText('Sortir 2 boîtes de 800 g');
    await expect(result(page, 'patee')).toContainText('Restera 50 g après le repas');
    await expect(result(page, 'croquettes')).toContainText('Sortir 2 boudins de 1 kg');
    await expect(result(page, 'croquettes')).toContainText('Restera 850 g après le repas');

    await page.getByTestId('box-save').click();
    await expect(page.getByTestId('box-calculator')).toHaveCount(0);

    const foods = await foodsOf('alex');
    expect(foods.patee.packages).toEqual({ label: 'boîte', sizes: [800] });
    expect(foods.croquettes.packages).toEqual({ label: 'boudin', sizes: [1000] });
    const stock = await stockOf('alex');
    expect(stock.patee.opened?.quantity).toBe(50);
    expect(stock.croquettes.opened?.quantity).toBe(850);

    const other = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'fr-BE', timezoneId: 'Europe/Brussels' });
    const alex = await other.newPage();
    await openAs(alex, 'alex', '/repas');
    await sheetReady(alex);
    await alex.getByTestId('slot-morning').click();
    await openCalculator(alex);
    await expect(alex.getByTestId('box-opened-patee')).toHaveValue('50');
    await expect(alex.getByTestId('box-opened-croquettes')).toHaveValue('850');
    await expect(result(alex, 'patee')).toContainText('Sortir 3 boîtes de 800 g');
    await expect(result(alex, 'patee')).toContainText('Restera 300 g après le repas');
    await expect(result(alex, 'croquettes')).toContainText('Sortir 1 boudin de 1 kg');
    await expect(result(alex, 'croquettes')).toContainText('Restera 400 g après le repas');
    await other.close();

    expect(crashes).toEqual([]);
  });

  test('deux tailles : la combinaison au plus petit surplus ; la journée prend le total du jour', async ({ page }) => {
    await fredsMorning();
    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    await page.getByTestId('slot-morning').click();
    const totalPatee = await page.getByTestId('total-patee').innerText();
    const totalCroquettes = await page.getByTestId('total-croquettes').innerText();
    await openCalculator(page);

    await givePackages(page, 'patee', 'boîte', ['600', '800']);
    await page.getByTestId('box-opened-patee').fill('1000');
    await expect(result(page, 'patee')).toContainText('Sortir 2 boîtes de 600 g');
    await expect(result(page, 'patee')).toContainText('Restera 50 g après le repas');
    await page.getByTestId('box-opened-patee').fill('600');
    await expect(result(page, 'patee')).toContainText('Sortir 2 boîtes de 800 g');

    await page.getByTestId('box-scope-day').click();
    await expect(page.getByTestId('box-need-patee')).toHaveText(totalPatee);
    await expect(page.getByTestId('box-need-croquettes')).toHaveText(totalCroquettes);

    await page.getByTestId('box-save').click();
    await expect(page.getByTestId('box-calculator')).toHaveCount(0);
    expect((await foodsOf('camille')).patee.packages).toEqual({ label: 'boîte', sizes: [600, 800] });
  });

  test("une ligne qui n'est pas en grammes est montrée sans calcul ; les totaux et les réserves ne bougent pas", async ({ page }) => {
    await treatsForAthos();
    const stockBefore = await stockOf('camille');
    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    await page.getByTestId('slot-morning').click();
    const totalsBefore = await page.getByTestId('sheet-totals').getAttribute('aria-label');

    await openCalculator(page);
    const treats = page.getByTestId('box-food-friandises|sachet');
    await expect(treats).toContainText('2 sachet');
    await expect(page.getByTestId('box-no-calc-friandises|sachet')).toContainText('pas de calcul');
    await page.getByTestId('box-opened-patee').fill('100');
    await page.getByTestId('box-save').click();
    await expect(page.getByTestId('box-calculator')).toHaveCount(0);

    await expect(page.getByTestId('sheet-totals')).toHaveAttribute('aria-label', totalsBefore ?? '');
    const stockAfter = await stockOf('camille');
    const withoutOpened = (stock: typeof stockAfter) =>
      Object.fromEntries(Object.entries(stock).map(([key, item]) => [key, { ...item, opened: undefined }]));
    expect(withoutOpened(stockAfter)).toEqual(withoutOpened(stockBefore));
    expect(stockAfter.patee.opened?.quantity).toBe(0);
  });

  test("le conditionnement et le reste ouvert d'un foyer ne passent pas chez le voisin", async ({ page }) => {
    await fredsMorning();
    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    await page.getByTestId('slot-morning').click();
    await openCalculator(page);
    await givePackages(page, 'patee', 'boîte', ['800']);
    await page.getByTestId('box-opened-patee').fill('600');
    await page.getByTestId('box-save').click();
    await expect(page.getByTestId('box-calculator')).toHaveCount(0);

    const neighbourFoods = await foodsOf('dominique');
    expect(Object.values(neighbourFoods).every((food) => food.packages === null)).toBe(true);
    const neighbourStock = await stockOf('dominique');
    expect(Object.values(neighbourStock).every((item) => !item.opened)).toBe(true);
  });
  test('un animal à deux aliments au même repas : chaque aliment compte dans son propre calcul', async ({ page }) => {
    const crashes = watchForCrashes(page);
    await fredsMorning();
    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    await page.getByTestId('slot-morning').click();

    await croquettesForLewisAtMorning(page, '60');
    await expect.poll(lewisMorning).toEqual(['croquettes 60', 'patee 160']);

    await openCalculator(page);
    await expect(page.getByTestId('box-need-patee')).toHaveText('2150\u00a0g');
    await expect(page.getByTestId('box-need-croquettes')).toHaveText('1510\u00a0g');
    await givePackages(page, 'patee', 'boîte', ['800']);
    await givePackages(page, 'croquettes', 'boudin', ['1000']);
    await page.getByTestId('box-opened-patee').fill('600');
    await page.getByTestId('box-opened-croquettes').fill('300');

    await expect(result(page, 'patee')).toContainText('Sortir 2 boîtes de 800 g');
    await expect(result(page, 'patee')).toContainText('Restera 50 g après le repas');
    await expect(result(page, 'croquettes')).toContainText('Sortir 2 boudins de 1 kg');
    await expect(result(page, 'croquettes')).toContainText('Restera 790 g après le repas');

    await page.getByTestId('box-save').click();
    await expect(page.getByTestId('box-calculator')).toHaveCount(0);
    const stock = await stockOf('camille');
    expect(stock.patee.opened?.quantity).toBe(50);
    expect(stock.croquettes.opened?.quantity).toBe(790);
    await expect(page.locator('[data-label="Lewis"] [data-testid="line-check"]')).toHaveCount(1);
    expect(crashes).toEqual([]);
  });
});
