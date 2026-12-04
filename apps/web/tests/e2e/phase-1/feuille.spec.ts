import { test, expect } from '@playwright/test';
import {
  addMenu,
  api,
  expectNoHorizontalOverflow,
  legibilityProblems,
  line,
  lineOf,
  newHousehold,
  openAs,
  openWithToken,
  resetDemo,
  sheetOf,
  sheetReady,
  totalOf,
  watchForCrashes,
} from '../support/demo';

test.describe('Phase 1 : la feuille', () => {
  test.beforeEach(() => resetDemo());

  test('à l\'ouverture, sans rien toucher : qui mange quoi, combien, et les totaux, en moins de 5 secondes', async ({ page }) => {
    const problems = watchForCrashes(page);
    const start = Date.now();
    await openAs(page, 'camille', '/');
    await expect(page.getByTestId('total-croquettes')).toHaveText('1180 g');
    await expect(page.getByTestId('total-patee')).toHaveText('600 g');
    expect(Date.now() - start).toBeLessThan(5000);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Les repas');

    const expected: Array<[string, string, string]> = [
      ['Pepper & Salt', '2 × 50 g', 'croquettes'],
      ['Marley', '2 × 220 g', 'pâtée'],
      ['Pablo', '2 × 400 g', 'croquettes'],
      ['Lewis', '160 g', 'pâtée'],
      ['Athos', '200 g', 'croquettes'],
      ['8 chats', '50 g', 'croquettes'],
      ['Mina & Suki', '2 × 15 g', 'croquettes'],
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
    await expect(page.getByTestId('total-croquettes')).toHaveText('1160 g');
    expect(Date.now() - start).toBeLessThan(10_000);

    // C'est le menu de Pablo lui-même qui a changé, pour ses deux repas.
    await expect.poll(async () => lineOf(await sheetOf('alex'), 'Pablo').meals.map((meal) => meal.quantity)).toEqual([390, 390]);

    await expect(page.getByTestId('sheet-notice')).toContainText('Pablo : 2 × 390 g.');
    await page.getByTestId('notice-undo').click();
    await expect(line(page, 'Pablo').getByTestId('line-quantity')).toHaveText('2 × 400 g');
    await expect(page.getByTestId('total-croquettes')).toHaveText('1180 g');
    await expect.poll(async () => totalOf(await sheetOf('alex'), 'croquettes')).toBe(1180);
  });

  test('taper une valeur au pavé et ajouter le repas du soir', async ({ page }) => {
    await openAs(page, 'camille', '/');
    await sheetReady(page);

    await line(page, 'Lewis').getByTestId('line-quantity').click();
    await expect(page.getByTestId('pad-slot-morning')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('pad-slot-evening')).toHaveAttribute('aria-pressed', 'false');
    for (const key of ['7', ',', '5']) await page.getByTestId(`pad-key-${key}`).click();
    await page.getByTestId('pad-slot-evening').click();
    await page.getByTestId('pad-save').click();

    await expect(line(page, 'Lewis').getByTestId('line-quantity')).toHaveText('2 × 7,5 g');
    await expect(page.getByTestId('total-patee')).toHaveText('455 g');
    await expect.poll(async () => lineOf(await sheetOf('alex'), 'Lewis').meals.map((meal) => [meal.slot, meal.quantity])).toEqual([
      ['morning', 7.5],
      ['evening', 7.5],
    ]);

    // Le nouveau repas est resté de la pâtée et se coche comme les autres.
    await page.reload();
    await sheetReady(page);
    await expect(line(page, 'Lewis').getByTestId('line-type')).toHaveText('pâtée');
    await page.getByTestId('slot-evening').click();
    await expect(line(page, 'Lewis').getByTestId('line-check')).toBeVisible();
  });

  test('un menu du matin seul : dans l\'onglet Soir, sa ligne dit « le matin » et n\'a pas de coche', async ({ page }) => {
    await openAs(page, 'camille', '/');
    await sheetReady(page);

    await expect(page.getByTestId('slot-bar').getByRole('tab')).toHaveText(['Matin', 'Soir']);
    await page.getByTestId('slot-morning').click();
    await expect(page.getByTestId('line-check')).toHaveCount(7);
    await expect(page.getByTestId('slot-progress')).toHaveText(/^0\D+7\D*$/);
    await expect(page.getByTestId('line-elsewhere')).toHaveCount(0);

    await page.getByTestId('slot-evening').click();
    await expect(page.getByTestId('line-check')).toHaveCount(4);
    await expect(page.getByTestId('slot-progress')).toHaveText(/^0\D+4\D*$/);
    for (const label of ['Lewis', 'Athos', '8 chats']) {
      await expect(line(page, label).getByTestId('line-elsewhere')).toHaveText('le matin');
      await expect(line(page, label).getByTestId('line-check')).toHaveCount(0);
      await expect(line(page, label).getByTestId('line-quantity')).toBeVisible();
    }
    await expect(line(page, 'Marley').getByTestId('line-check')).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });

  test('ajouter un menu, suspendre, reprendre, annuler une suspension et réordonner depuis le même écran', async ({ page, browser }) => {
    await openAs(page, 'camille', '/');
    await sheetReady(page);

    const start = Date.now();
    await addMenu(page, { label: 'Tortue', newPet: { name: 'Tortue', species: 'other' }, slots: ['morning'], grams: '30', food: 'patee', note: 'Salade en plus' });
    expect(Date.now() - start).toBeLessThan(30_000);
    await expect(page.getByTestId('total-patee')).toHaveText('630 g');
    await expect(line(page, 'Tortue').getByTestId('line-note')).toContainText('Salade en plus');
    await expect(page.getByTestId('sheet-notice')).toContainText('Le menu est ajouté à la feuille.');

    // L'animal a été créé avec son menu : il est maintenant proposé dans « Qui mange ? ».
    const pets = await api<{ data: Array<{ name: string; species: string }> }>('camille', 'GET', '/pets');
    expect(pets.body.data.filter((pet) => pet.name === 'Tortue')).toHaveLength(1);

    // Suspendre : 2 touchers, la ligne quitte les totaux ; les menus suspendus sont masqués, un lien les montre.
    await page.getByTestId('slot-morning').click();
    await line(page, 'Athos').getByTestId('line-open').click();
    await page.getByTestId('editor-suspend').click();
    await expect(page.getByTestId('total-croquettes')).toHaveText('980 g');
    await expect(page.getByTestId('group-suspended')).toHaveCount(0);
    await expect(page.getByTestId('sheet-toggle-suspended')).toHaveText('Afficher le menu suspendu');
    await page.getByTestId('sheet-toggle-suspended').click();
    await expect(page.getByTestId('group-suspended')).toContainText('Suspendues (hors totaux)');
    await expect(page.getByTestId('group-suspended')).toContainText('Athos, 200 g de croquettes');
    await expect(page.getByTestId('sheet-notice')).toContainText('Athos est suspendu, hors des totaux.');
    await expect(line(page, 'Athos').getByTestId('line-check')).toHaveCount(0);

    // Reprendre, par le bouton « ... » de la ligne.
    await line(page, 'Athos').getByTestId('line-menu').click();
    await page.getByTestId('line-menu-resume').click();
    await expect(page.getByTestId('total-croquettes')).toHaveText('1180 g');
    await expect(page.getByTestId('group-suspended')).toHaveCount(0);
    await expect(page.getByTestId('sheet-notice')).toContainText('Athos est de retour sur la feuille.');

    // On ne retire plus une ligne (cela effacerait l'historique de ses repas) : on la suspend, et c'est annulable.
    await line(page, 'Tortue').getByTestId('line-open').click();
    await expect(page.getByTestId('editor-remove')).toHaveCount(0);
    await page.getByTestId('editor-suspend').click();
    await expect(page.getByTestId('total-patee')).toHaveText('600 g');
    await expect(page.getByTestId('group-suspended')).toContainText('Tortue');
    await page.getByTestId('notice-undo').click();
    await expect(page.getByTestId('group-suspended')).toHaveCount(0);
    await expect(page.getByTestId('total-patee')).toHaveText('630 g');
    await expect.poll(async () => lineOf(await sheetOf('alex'), 'Tortue').is_active).toBe(true);

    // Réordonner : Marley monte en tête, pour tout le foyer.
    await line(page, 'Marley').getByTestId('line-open').click();
    await page.getByTestId('editor-up').click();
    await expect(page.getByTestId('editor-up')).toBeDisabled();
    await page.getByRole('button', { name: 'Fermer' }).last().click();
    await expect(page.getByTestId('line-label').first()).toHaveText('Marley');
    await page.reload();
    await sheetReady(page);
    await expect(page.getByTestId('line-label').first()).toHaveText('Marley');

    const alex = await (await browser.newContext()).newPage();
    await openAs(alex, 'alex', '/');
    await sheetReady(alex);
    await expect(alex.getByTestId('line-label').first()).toHaveText('Marley');
  });

  test('modifier l\'aliment, la note et les animaux d\'une ligne', async ({ page }) => {
    await openAs(page, 'camille', '/');
    await sheetReady(page);

    await line(page, '8 chats').getByTestId('line-open').click();
    await expect(page.getByTestId('line-editor')).toContainText('Modifier le menu');
    await expect(page.getByTestId('editor-label')).toHaveCount(0);
    await expect(page.getByTestId('editor-pets').locator('[aria-pressed="true"]')).toHaveCount(8);
    await page.getByTestId('editor-food-patee').click();
    await page.getByTestId('editor-note').fill('Dans la grange');
    await page.getByTestId('editor-save').click();

    await expect(line(page, '8 chats').getByTestId('line-type')).toHaveText('pâtée');
    await expect(line(page, '8 chats').getByTestId('line-note')).toContainText('Dans la grange');
    await expect(page.getByTestId('total-croquettes')).toHaveText('1130 g');
    await expect(page.getByTestId('total-patee')).toHaveText('650 g');

    // Un aliment au nom libre a son propre total.
    await line(page, 'Athos').getByTestId('line-open').click();
    await page.getByTestId('editor-food-other').click();
    await page.getByTestId('editor-food-name').fill('Viande crue');
    await page.getByTestId('editor-save').click();
    await expect(line(page, 'Athos').getByTestId('line-type')).toHaveText('viande crue');
    await expect(page.getByTestId('total-viande-crue')).toHaveText('200 g');
    await expect(page.getByTestId('total-croquettes')).toHaveText('930 g');
    await expectNoHorizontalOverflow(page);

    // Retirer un animal d'une ligne : la ligne porte le nom de celui qui reste, l'autre menu est suspendu.
    await line(page, 'Mina & Suki').getByTestId('line-open').click();
    await page.getByTestId('line-editor').locator('[data-pet="Suki"]').click();
    await page.getByTestId('editor-save').click();
    await expect(line(page, 'Mina').getByTestId('line-quantity')).toHaveText('2 × 15 g');
    await expect(line(page, 'Mina & Suki')).toHaveCount(0);
    await page.getByTestId('sheet-toggle-suspended').click();
    await expect(page.getByTestId('group-suspended')).toContainText('Suki');
    await expect(page.getByTestId('total-croquettes')).toHaveText('930 g');
  });

  test('deux animaux au même menu sont réunis sur une ligne, sauf si la personne préfère une ligne par animal', async ({ page, browser }) => {
    await openAs(page, 'camille', '/');
    await sheetReady(page);
    await expect(line(page, 'Pepper & Salt').getByTestId('line-quantity')).toHaveText('2 × 50 g');

    await page.getByTestId('sheet-settings').click();
    await expect(page.getByTestId('toggle-merge')).toHaveAttribute('aria-checked', 'true');
    await page.getByTestId('toggle-merge').click();
    await page.getByTestId('settings-close').click();

    await expect(page.getByTestId('line-label')).toHaveCount(16);
    await expect(line(page, 'Pepper & Salt')).toHaveCount(0);
    await expect(line(page, 'Pepper').getByTestId('line-quantity')).toHaveText('2 × 25 g');
    await expect(line(page, 'Salt').getByTestId('line-quantity')).toHaveText('2 × 25 g');
    await expect(line(page, 'Azur')).toBeVisible();
    await expect(line(page, '8 chats')).toHaveCount(0);
    await expect(page.getByTestId('total-patee')).toHaveText('600 g');
    await expectNoHorizontalOverflow(page);

    // Le réglage est celui de Camille : Alex garde les lignes réunies.
    const alex = await (await browser.newContext()).newPage();
    await openAs(alex, 'alex', '/');
    await sheetReady(alex);
    await expect(alex.getByTestId('line-label')).toHaveCount(7);
  });

  test('une ligne par animal ne change pas les totaux du jour', async ({ page }) => {
    await api('camille', 'PUT', '/feeding/settings', { merge_same_menu: false });
    await openAs(page, 'camille', '/');
    await sheetReady(page);
    await expect(page.getByTestId('line-label')).toHaveCount(16);
    await expect(page.getByTestId('total-croquettes')).toHaveText('1180 g');
    await expect(page.getByTestId('total-patee')).toHaveText('600 g');
  });

  test('réglages d\'affichage : propres à chaque personne, enregistrés sur le compte', async ({ browser }) => {
    const camille = await (await browser.newContext()).newPage();
    await openAs(camille, 'camille', '/');
    await sheetReady(camille);

    await camille.getByTestId('sheet-settings').click();
    await camille.getByTestId('group-type').click();
    await expect(camille.getByTestId('group-croquettes')).toContainText('Croquettes');
    await expect(camille.getByTestId('group-total-croquettes')).toHaveText('1180 g par jour');
    await expect(camille.getByTestId('group-total-patee')).toHaveText('600 g par jour');
    await expect(camille.getByTestId('group-patee').getByTestId('line-label')).toHaveText(['Marley', 'Lewis']);

    await camille.getByTestId('group-meal').click();
    await expect(camille.getByTestId('group-morning')).toContainText('Matin');
    await expect(camille.getByTestId('group-total-morning')).toHaveText('croquettes 715 g · pâtée 380 g');
    await expect(camille.getByTestId('group-morning').getByTestId('line-quantity').nth(1)).toHaveText('220 g');
    await expect(camille.getByTestId('group-morning')).toContainText('Lewis');
    await expect(camille.getByTestId('group-evening')).toContainText('Soir');
    await expect(camille.getByTestId('group-evening').getByTestId('line-label')).toHaveText(['Pepper & Salt', 'Marley', 'Pablo', 'Mina & Suki']);
    await expect(camille.getByTestId('group-jour')).toHaveCount(0);

    await camille.getByTestId('sort-alpha').click();
    await camille.getByTestId('size-xlarge').click();
    await camille.getByTestId('toggle-totals').click();
    await camille.getByTestId('toggle-checks').click();
    await camille.getByTestId('settings-close').click();

    await expect(camille.getByTestId('sheet-totals')).toHaveCount(0);
    await expect(camille.getByTestId('line-check')).toHaveCount(0);
    await expect(camille.getByTestId('group-morning').getByTestId('line-label').first()).toHaveText('8 chats');
    const size = await camille.getByTestId('line-label').first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(size).toBeGreaterThan(23);

    // Enregistré sur le compte : un autre appareil retrouve les mêmes réglages.
    const otherDevice = await (await browser.newContext()).newPage();
    await openAs(otherDevice, 'camille', '/');
    await sheetReady(otherDevice);
    await expect(otherDevice.getByTestId('group-morning')).toBeVisible();
    await expect(otherDevice.getByTestId('sheet-totals')).toHaveCount(0);

    // Alex garde l'affichage par défaut.
    const alex = await (await browser.newContext()).newPage();
    await openAs(alex, 'alex', '/');
    await sheetReady(alex);
    await expect(alex.getByTestId('group-all')).toBeVisible();
    await expect(alex.getByTestId('sheet-totals')).toBeVisible();
    await alex.getByTestId('slot-morning').click();
    await expect(alex.getByTestId('line-check')).toHaveCount(7);
  });

  test('vrais états : chargement, feuille vide, panne de réseau et erreur du serveur sont distincts', async ({ page, browser }) => {
    // Chargement.
    await page.route('**/api/v1-0-0/feeding/sheet', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      await route.continue();
    });
    await openAs(page, 'camille', '/');
    await expect(page.getByTestId('sheet-loading')).toBeVisible();
    await sheetReady(page);
    await page.unroute('**/api/v1-0-0/feeding/sheet');

    // Feuille vide : un foyer tout neuf.
    const fresh = await newHousehold();
    const empty = await (await browser.newContext()).newPage();
    await openWithToken(empty, fresh.token, fresh.userId, '/');
    await expect(empty.getByTestId('sheet-empty')).toContainText('Votre feuille est vide');
    await expect(empty.getByTestId('sheet-error')).toHaveCount(0);

    // Panne de réseau sans feuille connue : une erreur, jamais une liste vide.
    const down = await (await browser.newContext()).newPage();
    await down.route('**/api/v1-0-0/feeding/sheet', (route) => route.abort('internetdisconnected'));
    await openWithToken(down, fresh.token, fresh.userId, '/');
    await expect(down.getByTestId('sheet-error')).toContainText('Pas de réseau');
    await expect(down.getByTestId('sheet-empty')).toHaveCount(0);
    await down.unroute('**/api/v1-0-0/feeding/sheet');
    await down.getByTestId('sheet-retry').click();
    await expect(down.getByTestId('sheet-empty')).toBeVisible();

    // Erreur du serveur.
    const broken = await (await browser.newContext()).newPage();
    await broken.route('**/api/v1-0-0/feeding/sheet', (route) => route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"Server Error"}' }));
    await openWithToken(broken, fresh.token, fresh.userId, '/');
    await expect(broken.getByTestId('sheet-error')).toContainText('n\'a pas pu être chargée');
    await expect(broken.getByTestId('sheet-error')).not.toContainText('Pas de réseau');
  });

  test('un menu invalide est expliqué en français, sans rien enregistrer', async ({ page }) => {
    await openAs(page, 'camille', '/');
    await sheetReady(page);

    await page.getByTestId('sheet-add').click();
    await expect(page.getByTestId('line-editor')).toContainText('Ajouter un menu');
    await page.getByTestId('editor-slot-morning').click();
    await page.getByTestId('editor-slot-evening').click();
    await page.getByTestId('editor-food-other').click();
    await page.getByTestId('editor-save').click();
    await expect(page.getByTestId('line-editor')).toContainText('Indiquez qui mange.');
    await expect(page.getByTestId('line-editor')).toContainText('Choisissez au moins un repas.');
    await expect(page.getByTestId('line-editor')).toContainText('Indiquez les grammes par repas.');
    await expect(page.getByTestId('line-editor')).toContainText('Indiquez l\'aliment.');
    await expect(page.getByTestId('line-editor')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('line-label')).toHaveCount(7);
    expect((await sheetOf('camille')).lines).toHaveLength(7);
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
