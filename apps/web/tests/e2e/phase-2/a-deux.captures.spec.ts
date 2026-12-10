import { test, expect } from '@playwright/test';
import {
  api,
  capture,
  expectNoHorizontalOverflow,
  houseDay,
  legibilityProblems,
  line,
  lineOf,
  markMeal,
  openAs,
  resetDemo,
  sheetOf,
  sheetReady,
} from '../support/demo';

test.describe('Phase 2 : captures', () => {
  test.beforeEach(() => resetDemo());

  test('le foyer, son lien, et la page pour rejoindre', async ({ page, browser }, testInfo) => {
    const viewport = page.viewportSize()!;
    await openAs(page, 'camille', '/foyer');
    await expect(page.getByTestId('household-members')).toBeVisible();
    await capture(page, testInfo, 'phase-2/rejoindre', '1-mon-foyer');
    expect(await legibilityProblems(page)).toEqual([]);

    await page.getByTestId('household-invite').click();
    await expect(page.getByTestId('household-link-url')).toBeVisible();
    await capture(page, testInfo, 'phase-2/rejoindre', '2-lien-a-envoyer');
    await expectNoHorizontalOverflow(page);
    expect(await legibilityProblems(page)).toEqual([]);
    const url = (await page.getByTestId('household-link-url').innerText()).trim();

    const guest = await (await browser.newContext({ viewport })).newPage();
    await guest.goto(url);
    await expect(guest.getByTestId('join-title')).toBeVisible();
    await capture(guest, testInfo, 'phase-2/rejoindre', '3-invitation-sans-compte');
    expect(await legibilityProblems(guest)).toEqual([]);
    await guest.getByTestId('join-submit').click();
    await expect(guest.getByTestId('join-error')).toBeVisible();
    await capture(guest, testInfo, 'phase-2/rejoindre', '4-invitation-champs-manquants');

    const alex = await (await browser.newContext({ viewport })).newPage();
    await openAs(alex, 'dominique', new URL(url).pathname);
    await expect(alex.getByTestId('join-confirm')).toBeVisible();
    await capture(alex, testInfo, 'phase-2/rejoindre', '5-invitation-avec-compte');

    await page.getByTestId('household-revoke').click();
    await guest.reload();
    await expect(guest.getByTestId('join-invalid')).toBeVisible();
    await capture(guest, testInfo, 'phase-2/rejoindre', '6-lien-coupe');
  });

  test('c\'est fait, la veille, la trace des modifications, l\'attente sans réseau, le rappel', async ({ page }, testInfo) => {
    const yesterday = houseDay(1);
    const sheet = await sheetOf('alex');
    for (const item of sheet.lines) {
      await markMeal('alex', item.label, 'morning', { date: yesterday, at: `${yesterday}T07:35:00+01:00` });
    }
    await markMeal('alex', 'Pepper & Salt', 'morning');
    await markMeal('alex', 'Athos', 'morning');
    const pablo = lineOf(sheet, 'Pablo');
    await api('camille', 'PUT', '/feeding/menus', {
      pet_ids: pablo.pet_ids,
      meal_slots: ['morning', 'evening'],
      replaces: pablo.schedule_ids,
      group_quantity: 365,
      notes: 'Séparer Pablo',
    });

    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    await page.getByTestId('slot-morning').click();
    await line(page, 'Marley').getByTestId('line-check').click();
    await expect(line(page, 'Marley').getByTestId('line-done')).toContainText('Camille');
    await capture(page, testInfo, 'phase-2/cest-fait', '1-coches-avec-prenom-et-heure');
    await expectNoHorizontalOverflow(page);
    expect(await legibilityProblems(page)).toEqual([]);

    await page.getByTestId('slot-all-done').click();
    await expect(page.getByTestId('sheet-notice')).toBeVisible();
    await capture(page, testInfo, 'phase-2/cest-fait', '2-tout-est-donne-annulable');

    await page.getByTestId('slot-evening').click();
    await page.getByRole('button', { name: 'Fermer le message' }).click();
    await capture(page, testInfo, 'phase-2/cest-fait', '3-repas-suivant-remis-a-zero');

    await page.getByTestId('sheet-day-toggle').click();
    await expect(page.getByTestId('sheet-date')).toContainText('Hier');
    await page.getByTestId('slot-morning').click();
    await expect(line(page, 'Marley').getByTestId('line-done')).toContainText('Alex');
    await capture(page, testInfo, 'phase-2/cest-fait', '4-la-veille-en-lecture');
    await page.getByTestId('sheet-day-toggle').click();
    await sheetReady(page);

    await line(page, 'Pablo').getByTestId('line-quantity').click();
    await expect(page.getByTestId('pad-previous')).toBeVisible();
    await capture(page, testInfo, 'phase-2/trace', '1-ancienne-valeur-dans-le-pave');
    await page.getByTestId('pad-cancel').click();
    await line(page, 'Pablo').getByTestId('line-open').click();
    await expect(page.getByTestId('editor-history')).toBeVisible();
    await page.getByTestId('editor-history').scrollIntoViewIfNeeded();
    await capture(page, testInfo, 'phase-2/trace', '2-ce-qui-a-change');
    await page.keyboard.press('Escape');

    // Sans réseau : les gestes restent visibles « en attente ».
    await page.getByTestId('slot-evening').click();
    await page.route('**/api/v1-0-0/**', (route) => route.abort('internetdisconnected'));
    await line(page, 'Marley').getByTestId('line-check').click();
    await line(page, 'Mina & Suki').getByTestId('line-quantity').click();
    await page.getByTestId('pad-step-5').click();
    await page.getByTestId('pad-save').click();
    await expect(page.getByTestId('sheet-offline')).toContainText('2 changements en attente');
    await page.getByRole('button', { name: 'Fermer le message' }).click();
    await capture(page, testInfo, 'phase-2/sans-reseau', '1-gestes-en-attente');
    await expectNoHorizontalOverflow(page);
    expect(await legibilityProblems(page)).toEqual([]);

    await page.unroute('**/api/v1-0-0/**');
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect(page.getByTestId('sheet-offline')).toHaveCount(0);
    await capture(page, testInfo, 'phase-2/sans-reseau', '2-envoye-au-retour-du-reseau');
  });

  test('le rappel d\'un repas non coché', async ({ page }, testInfo) => {
    const day = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Brussels' }).format(new Date());
    await page.clock.setFixedTime(new Date(`${day}T09:00:00Z`));
    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    await page.getByTestId('sheet-settings').click();
    await page.getByTestId('toggle-reminder').scrollIntoViewIfNeeded();
    await capture(page, testInfo, 'phase-2/rappel', '1-reglage-desactive-par-defaut');
    await page.getByTestId('toggle-reminder').click();
    await page.getByTestId('settings-close').click();
    await expect(page.getByTestId('sheet-reminder')).toBeVisible();
    await capture(page, testInfo, 'phase-2/rappel', '2-rappel-affiche');
    expect(await legibilityProblems(page)).toEqual([]);
  });
});
