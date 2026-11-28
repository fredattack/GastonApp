import { test, expect } from '@playwright/test';
import {
  addLine,
  api,
  expectNoHorizontalOverflow,
  legibilityProblems,
  line,
  newHousehold,
  openAs,
  openWithToken,
  resetDemo,
  sheetReady,
  watchForCrashes,
} from '../support/demo';

test.describe('Phase 1 : la feuille', () => {
  test.beforeEach(() => resetDemo());

  test('à l\'ouverture, sans rien toucher : qui mange quoi, combien, et les totaux, en moins de 5 secondes', async ({ page }) => {
    const problems = watchForCrashes(page);
    const start = Date.now();
    await openAs(page, 'camille', '/');
    await expect(page.getByTestId('total-dur')).toHaveText('1180 g');
    await expect(page.getByTestId('total-mou')).toHaveText('600 g');
    expect(Date.now() - start).toBeLessThan(5000);

    const expected: Array<[string, string, string]> = [
      ['Pepper & Salt', '2 × 50 g', 'dur'],
      ['Marley', '2 × 220 g', 'mou'],
      ['Pablo', '2 × 400 g', 'dur'],
      ['Lewis', '160 g', 'mou'],
      ['Athos', '200 g', 'dur'],
      ['8 chats', '50 g', 'dur'],
      ['2 chats', '2 × 15 g', 'dur'],
    ];
    const labels = await page.getByTestId('line-label').allTextContents();
    expect(labels).toEqual(expected.map(([label]) => label));
    for (const [label, ration, type] of expected) {
      await expect(line(page, label).getByTestId('line-quantity')).toHaveText(ration);
      await expect(line(page, label).getByTestId('line-type')).toHaveText(type);
      await expect(line(page, label)).toBeInViewport({ ratio: 1 });
    }
    await expect(page.getByTestId('sheet-totals')).toBeInViewport({ ratio: 1 });
    await expectNoHorizontalOverflow(page);
    expect(problems).toEqual([]);
  });

  test('changer une quantité : 3 touchers, moins de 10 secondes, pavé numérique, totaux immédiats, annulation', async ({ page }) => {
    await openAs(page, 'camille', '/');
    await sheetReady(page);

    const start = Date.now();
    await line(page, 'Pablo').getByTestId('line-quantity').click(); // toucher 1
    await expect(page.getByTestId('quantity-pad')).toBeVisible();
    await expect(page.locator('input:visible')).toHaveCount(0); // pavé intégré, pas de clavier du téléphone
    await page.getByTestId('pad-step--10').click(); // toucher 2
    await page.getByTestId('pad-save').click(); // toucher 3
    await expect(line(page, 'Pablo').getByTestId('line-quantity')).toHaveText('2 × 390 g');
    await expect(page.getByTestId('total-dur')).toHaveText('1160 g');
    expect(Date.now() - start).toBeLessThan(10_000);

    await expect.poll(async () => {
      const sheet = await api<{ lines: Array<{ label: string; quantity_per_meal: number }> }>('alex', 'GET', '/sheet');
      return sheet.body.lines.find((item) => item.label === 'Pablo')?.quantity_per_meal;
    }).toBe(390);

    await expect(page.getByTestId('sheet-notice')).toContainText('Pablo : 2 × 390 g.');
    await page.getByTestId('notice-undo').click();
    await expect(line(page, 'Pablo').getByTestId('line-quantity')).toHaveText('2 × 400 g');
    await expect(page.getByTestId('total-dur')).toHaveText('1180 g');
    await expect.poll(async () => {
      const sheet = await api<{ totals: { dur: number } }>('alex', 'GET', '/sheet');
      return sheet.body.totals.dur;
    }).toBe(1180);
  });

  test('taper une valeur au pavé et changer le nombre de repas', async ({ page }) => {
    await openAs(page, 'camille', '/');
    await sheetReady(page);

    await line(page, 'Lewis').getByTestId('line-quantity').click();
    for (const key of ['7', ',', '5']) await page.getByTestId(`pad-key-${key}`).click();
    await page.getByTestId('pad-meals-2').click();
    await page.getByTestId('pad-save').click();

    await expect(line(page, 'Lewis').getByTestId('line-quantity')).toHaveText('2 × 7,5 g');
    await expect(page.getByTestId('total-mou')).toHaveText('455 g');
  });

  test('ajouter, suspendre, reprendre, retirer et réordonner une ligne depuis le même écran', async ({ page }) => {
    await openAs(page, 'camille', '/');
    await sheetReady(page);

    const start = Date.now();
    await addLine(page, { label: 'Tortue', meals: 1, grams: '30', type: 'mou', note: 'Salade en plus' });
    expect(Date.now() - start).toBeLessThan(30_000);
    await expect(page.getByTestId('total-mou')).toHaveText('630 g');
    await expect(line(page, 'Tortue').getByTestId('line-note')).toContainText('Salade en plus');

    // Suspendre : 2 touchers, la ligne quitte les totaux mais reste visible.
    await line(page, 'Athos').getByTestId('line-open').click();
    await page.getByTestId('editor-suspend').click();
    await expect(page.getByTestId('total-dur')).toHaveText('980 g');
    await expect(page.getByTestId('group-suspended')).toContainText('Athos');
    await expect(page.getByTestId('sheet-notice')).toContainText('Athos est suspendu');

    // Reprendre.
    await line(page, 'Athos').getByTestId('line-resume').click();
    await expect(page.getByTestId('total-dur')).toHaveText('1180 g');
    await expect(page.getByTestId('group-suspended')).toHaveCount(0);

    // Retirer : 2 touchers, annulable.
    await line(page, 'Tortue').getByTestId('line-open').click();
    await page.getByTestId('editor-remove').click();
    await expect(line(page, 'Tortue')).toHaveCount(0);
    await expect(page.getByTestId('total-mou')).toHaveText('600 g');
    await page.getByTestId('notice-undo').click();
    await expect(line(page, 'Tortue')).toBeVisible();
    await expect(page.getByTestId('total-mou')).toHaveText('630 g');

    // Réordonner : Marley monte en tête.
    await line(page, 'Marley').getByTestId('line-open').click();
    await page.getByTestId('editor-up').click();
    await page.getByRole('button', { name: 'Fermer' }).last().click();
    await expect(page.getByTestId('line-label').first()).toHaveText('Marley');
    await page.reload();
    await sheetReady(page);
    await expect(page.getByTestId('line-label').first()).toHaveText('Marley');
  });

  test('modifier le nom, le type et la note d\'une ligne', async ({ page }) => {
    await openAs(page, 'camille', '/');
    await sheetReady(page);

    await line(page, '8 chats').getByTestId('line-open').click();
    await page.getByTestId('editor-label').fill('9 chats');
    await page.getByTestId('editor-type-mou').click();
    await page.getByTestId('editor-note').fill('Dans la grange');
    await page.getByTestId('editor-save').click();

    await expect(line(page, '9 chats').getByTestId('line-type')).toHaveText('mou');
    await expect(line(page, '9 chats').getByTestId('line-note')).toContainText('Dans la grange');
    await expect(page.getByTestId('total-dur')).toHaveText('1130 g');
    await expect(page.getByTestId('total-mou')).toHaveText('650 g');
  });

  test('réglages d\'affichage : propres à chaque personne, enregistrés sur le compte', async ({ browser }) => {
    const camille = await (await browser.newContext()).newPage();
    await openAs(camille, 'camille', '/');
    await sheetReady(camille);

    await camille.getByTestId('sheet-settings').click();
    await camille.getByTestId('group-type').click();
    await expect(camille.getByTestId('group-dur')).toContainText('Croquettes');
    await expect(camille.getByTestId('group-total-dur')).toHaveText('1180 g par jour');
    await expect(camille.getByTestId('group-total-mou')).toHaveText('600 g par jour');

    await camille.getByTestId('group-meal').click();
    await expect(camille.getByTestId('group-matin')).toContainText('Matin');
    await expect(camille.getByTestId('group-matin').getByTestId('line-quantity').nth(1)).toHaveText('220 g');
    await expect(camille.getByTestId('group-jour')).toContainText('Lewis');

    await camille.getByTestId('sort-alpha').click();
    await camille.getByTestId('size-xlarge').click();
    await camille.getByTestId('toggle-totals').click();
    await camille.getByTestId('toggle-checks').click();
    await camille.getByTestId('settings-close').click();

    await expect(camille.getByTestId('sheet-totals')).toHaveCount(0);
    await expect(camille.getByTestId('line-check')).toHaveCount(0);
    const size = await camille.getByTestId('line-label').first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(size).toBeGreaterThan(23);

    // Enregistré sur le compte : un autre appareil retrouve les mêmes réglages.
    const otherDevice = await (await browser.newContext()).newPage();
    await openAs(otherDevice, 'camille', '/');
    await sheetReady(otherDevice);
    await expect(otherDevice.getByTestId('group-matin')).toBeVisible();
    await expect(otherDevice.getByTestId('sheet-totals')).toHaveCount(0);

    // Alex garde l'affichage par défaut.
    const alex = await (await browser.newContext()).newPage();
    await openAs(alex, 'alex', '/');
    await sheetReady(alex);
    await expect(alex.getByTestId('group-all')).toBeVisible();
    await expect(alex.getByTestId('sheet-totals')).toBeVisible();
    await expect(alex.getByTestId('line-check')).toHaveCount(7);
  });

  test('vrais états : chargement, feuille vide, panne de réseau et erreur du serveur sont distincts', async ({ page, browser }) => {
    // Chargement.
    await page.route('**/api/v1-0-0/sheet', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      await route.continue();
    });
    await openAs(page, 'camille', '/');
    await expect(page.getByTestId('sheet-loading')).toBeVisible();
    await sheetReady(page);
    await page.unroute('**/api/v1-0-0/sheet');

    // Feuille vide : un foyer tout neuf.
    const fresh = await newHousehold();
    const empty = await (await browser.newContext()).newPage();
    await openWithToken(empty, fresh.token, fresh.userId, '/');
    await expect(empty.getByTestId('sheet-empty')).toContainText('Votre feuille est vide');
    await expect(empty.getByTestId('sheet-error')).toHaveCount(0);

    // Panne de réseau sans feuille connue : une erreur, jamais une liste vide.
    const down = await (await browser.newContext()).newPage();
    await down.route('**/api/v1-0-0/sheet', (route) => route.abort('internetdisconnected'));
    await openWithToken(down, fresh.token, fresh.userId, '/');
    await expect(down.getByTestId('sheet-error')).toContainText('Pas de réseau');
    await expect(down.getByTestId('sheet-empty')).toHaveCount(0);
    await down.unroute('**/api/v1-0-0/sheet');
    await down.getByTestId('sheet-retry').click();
    await expect(down.getByTestId('sheet-empty')).toBeVisible();

    // Erreur du serveur.
    const broken = await (await browser.newContext()).newPage();
    await broken.route('**/api/v1-0-0/sheet', (route) => route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"Server Error"}' }));
    await openWithToken(broken, fresh.token, fresh.userId, '/');
    await expect(broken.getByTestId('sheet-error')).toContainText('n\'a pas pu être chargée');
    await expect(broken.getByTestId('sheet-error')).not.toContainText('Pas de réseau');
  });

  test('une ligne invalide est expliquée en français, sans rien enregistrer', async ({ page }) => {
    await openAs(page, 'camille', '/');
    await sheetReady(page);

    await page.getByTestId('sheet-add').click();
    await page.getByTestId('editor-save').click();
    await expect(page.getByTestId('line-editor')).toContainText('Indiquez qui mange.');
    await expect(page.getByTestId('line-editor')).toContainText('Indiquez les grammes par repas.');
    await expect(page.getByTestId('line-label')).toHaveCount(7);
  });

  test('lisibilité : corps de 16 px au moins, zones tactiles de 44 px au moins, contrastes de 4,5:1 au moins', async ({ page }) => {
    await openAs(page, 'camille', '/');
    await sheetReady(page);
    expect(await legibilityProblems(page)).toEqual([]);

    await line(page, 'Pablo').getByTestId('line-quantity').click();
    expect(await legibilityProblems(page, '[data-testid="quantity-pad"]')).toEqual([]);
    await page.getByTestId('pad-cancel').click();

    await line(page, 'Pablo').getByTestId('line-open').click();
    expect(await legibilityProblems(page, '[data-testid="line-editor"]')).toEqual([]);
    await page.keyboard.press('Escape');

    await page.getByTestId('sheet-settings').click();
    expect(await legibilityProblems(page, '[data-testid="settings-sheet"]')).toEqual([]);
    await page.keyboard.press('Escape');

    await page.getByTestId('nav-plus').click();
    await expect(page.getByTestId('plus-page')).toBeVisible();
    expect(await legibilityProblems(page)).toEqual([]);
  });

  test('plus aucun reste d\'anglais ni de gabarit sur les écrans du quotidien', async ({ page }) => {
    await openAs(page, 'camille', '/');
    await sheetReady(page);
    const leftovers = /\b(today|yesterday|loading|settings|save|cancel|delete|edit|morning|evening|feeding|vristo|dashboard|lorem)\b/i;

    expect(await page.locator('#root').innerText()).not.toMatch(leftovers);
    await page.getByTestId('nav-plus').click();
    await expect(page.getByTestId('plus-page')).toBeVisible();
    expect(await page.locator('#root').innerText()).not.toMatch(leftovers);
    expect(await page.title()).toBe('Gaston');
  });
});
