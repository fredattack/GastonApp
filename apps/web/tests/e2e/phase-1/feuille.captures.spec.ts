import { test, expect } from '@playwright/test';
import {
  addMenu,
  capture,
  expectNoHorizontalOverflow,
  legibilityProblems,
  line,
  newHousehold,
  openAs,
  openWithToken,
  resetDemo,
  sheetReady,
} from '../support/demo';

test.describe('Phase 1 : captures', () => {
  test.beforeEach(() => resetDemo());

  test('la feuille à l\'ouverture, le pavé, l\'éditeur de menu', async ({ page }, testInfo) => {
    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    await capture(page, testInfo, 'phase-1/ouverture', 'feuille');
    await expectNoHorizontalOverflow(page);
    expect(await legibilityProblems(page)).toEqual([]);

    await page.getByTestId('slot-evening').click();
    await expect(line(page, 'Lewis').getByTestId('line-elsewhere')).toBeVisible();
    await capture(page, testInfo, 'phase-1/ouverture', 'onglet-soir');
    await expectNoHorizontalOverflow(page);
    expect(await legibilityProblems(page)).toEqual([]);
    await page.getByTestId('slot-morning').click();

    await line(page, 'Pablo').getByTestId('line-quantity').click();
    await capture(page, testInfo, 'phase-1/quantite', '1-pave-ouvert');
    await page.getByTestId('pad-step--10').click();
    await capture(page, testInfo, 'phase-1/quantite', '2-pas-moins-dix');
    await page.getByTestId('pad-save').click();
    await expect(page.getByTestId('total-croquettes')).toHaveText('1160 g');
    await capture(page, testInfo, 'phase-1/quantite', '3-valide-totaux-a-jour-annuler');
    await page.getByTestId('notice-undo').click();
    await expect(page.getByTestId('total-croquettes')).toHaveText('1180 g');

    await page.getByTestId('sheet-add').click();
    await capture(page, testInfo, 'phase-1/lignes', '1-ajouter-vide');
    await page.getByTestId('editor-save').click();
    await capture(page, testInfo, 'phase-1/lignes', '2-ajouter-erreurs');
    await page.keyboard.press('Escape');
    await addMenu(page, { label: 'Tortue', newPet: { name: 'Tortue', species: 'other' }, slots: ['morning'], grams: '30', food: 'patee', note: 'Salade en plus' });
    await page.getByRole('button', { name: 'Fermer le message' }).click();

    await line(page, 'Athos').getByTestId('line-open').click();
    await capture(page, testInfo, 'phase-1/lignes', '3-modifier-une-ligne');
    await page.getByTestId('editor-suspend').click();
    await page.getByTestId('sheet-toggle-suspended').click();
    await expect(page.getByTestId('group-suspended')).toBeVisible();
    await page.getByTestId('group-suspended').scrollIntoViewIfNeeded();
    await capture(page, testInfo, 'phase-1/lignes', '4-ligne-suspendue-et-ligne-ajoutee');
    await expectNoHorizontalOverflow(page);
  });

  test('les réglages d\'affichage', async ({ page }, testInfo) => {
    await openAs(page, 'camille', '/repas');
    await sheetReady(page);

    await page.getByTestId('sheet-settings').click();
    await capture(page, testInfo, 'phase-1/reglages', '1-panneau');
    expect(await legibilityProblems(page, '[data-testid="settings-sheet"]')).toEqual([]);

    await page.getByTestId('group-type').click();
    await page.getByTestId('settings-close').click();
    await capture(page, testInfo, 'phase-1/reglages', '2-par-aliment');
    await expectNoHorizontalOverflow(page);

    await page.getByTestId('sheet-settings').click();
    await page.getByTestId('group-meal').click();
    await page.getByTestId('settings-close').click();
    await capture(page, testInfo, 'phase-1/reglages', '3-par-repas');
    await expectNoHorizontalOverflow(page);

    await page.getByTestId('sheet-settings').click();
    await page.getByTestId('group-animal').click();
    await page.getByTestId('toggle-merge').click();
    await page.getByTestId('settings-close').click();
    await expect(page.getByTestId('line-label')).toHaveCount(16);
    await capture(page, testInfo, 'phase-1/reglages', '6-une-ligne-par-animal');
    await expectNoHorizontalOverflow(page);
    await page.getByTestId('sheet-settings').click();
    await page.getByTestId('toggle-merge').click();
    await page.getByTestId('settings-close').click();
    await expect(page.getByTestId('line-label')).toHaveCount(7);

    await page.getByTestId('sheet-settings').click();
    await page.getByTestId('group-animal').click();
    await page.getByTestId('size-xlarge').click();
    await page.getByTestId('settings-close').click();
    await capture(page, testInfo, 'phase-1/reglages', '4-tres-grand-texte');
    await expectNoHorizontalOverflow(page);
    expect(await legibilityProblems(page)).toEqual([]);

    await page.getByTestId('sheet-settings').click();
    await page.getByTestId('toggle-totals').click();
    await page.getByTestId('toggle-checks').click();
    await page.getByTestId('size-normal').click();
    await page.getByTestId('settings-close').click();
    await capture(page, testInfo, 'phase-1/reglages', '5-sans-totaux-ni-coches');
  });

  test('les états : chargement, vide, sans réseau, erreur', async ({ page, browser }, testInfo) => {
    const viewport = page.viewportSize()!;
    const fresh = await newHousehold();

    await page.route('**/api/v1-0-0/feeding/sheet', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 2500));
      await route.continue();
    });
    await openAs(page, 'camille', '/repas');
    await expect(page.getByTestId('sheet-loading')).toBeVisible();
    await capture(page, testInfo, 'phase-1/etats', '1-chargement');
    await sheetReady(page);
    await page.unroute('**/api/v1-0-0/feeding/sheet');

    // La dernière feuille connue, quand le réseau manque.
    await page.route('**/api/v1-0-0/**', (route) => route.abort('internetdisconnected'));
    await page.reload();
    await expect(page.getByTestId('sheet-offline')).toBeVisible();
    await capture(page, testInfo, 'phase-1/etats', '2-sans-reseau-derniere-feuille-connue');
    await expectNoHorizontalOverflow(page);
    expect(await legibilityProblems(page)).toEqual([]);

    const empty = await (await browser.newContext({ viewport })).newPage();
    await openWithToken(empty, fresh.token, fresh.userId, '/repas');
    await expect(empty.getByTestId('sheet-empty')).toBeVisible();
    await capture(empty, testInfo, 'phase-1/etats', '3-feuille-vide');
    expect(await legibilityProblems(empty)).toEqual([]);

    const down = await (await browser.newContext({ viewport })).newPage();
    await down.route('**/api/v1-0-0/feeding/sheet', (route) => route.abort('internetdisconnected'));
    await openWithToken(down, fresh.token, fresh.userId, '/repas');
    await expect(down.getByTestId('sheet-error')).toBeVisible();
    await capture(down, testInfo, 'phase-1/etats', '4-sans-reseau-rien-en-memoire');
    expect(await legibilityProblems(down)).toEqual([]);

    const broken = await (await browser.newContext({ viewport })).newPage();
    await broken.route('**/api/v1-0-0/feeding/sheet', (route) => route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }));
    await openWithToken(broken, fresh.token, fresh.userId, '/repas');
    await expect(broken.getByTestId('sheet-error')).toBeVisible();
    await capture(broken, testInfo, 'phase-1/etats', '5-erreur-du-serveur');
  });

  test('l\'entrée « Plus »', async ({ page }, testInfo) => {
    await openAs(page, 'camille', '/plus');
    await expect(page.getByTestId('plus-page')).toBeVisible();
    await capture(page, testInfo, 'phase-1/lisibilite', 'plus');
    await expectNoHorizontalOverflow(page);
    expect(await legibilityProblems(page)).toEqual([]);
  });
});
