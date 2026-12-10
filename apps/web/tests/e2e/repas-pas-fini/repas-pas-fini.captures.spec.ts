import { test, expect } from '@playwright/test';
import { capture, expectNoHorizontalOverflow, openAs, resetDemo, sheetReady } from '../support/demo';
import { openVoice, write } from '../cest-note/support';
import { openMealEnd } from './support';

const FOLDER = 'repas-pas-fini';

test.describe('Captures : repas pas fini et rappel', () => {
  test.beforeEach(() => resetDemo());

  test('formulaire, proposition, feuille, agenda', async ({ page }, testInfo) => {
    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    await capture(page, testInfo, FOLDER, '1-feuille-bouton-pas-fini');

    await openMealEnd(page);
    await page.getByTestId('meal-end-pet-Pablo').click();
    await page.getByTestId('meal-end-pet-Lewis').click();
    await capture(page, testInfo, FOLDER, '2-formulaire-pablo-lewis-pas-fini');

    await page.getByTestId('meal-end-save').click();
    await expect(page.getByTestId('leftover-proposal')).toBeVisible();
    await capture(page, testInfo, FOLDER, '3-proposition-de-rappel');

    await page.getByTestId('leftover-accept').click();
    await expect(page.getByTestId('leftover-saved')).toBeVisible();
    await capture(page, testInfo, FOLDER, '4-rappel-ajoute');

    await page.getByTestId('meal-end-close').click();
    await expect(page.getByTestId('leftover-reminders')).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await capture(page, testInfo, FOLDER, '5-feuille-rappel-et-pas-fini');

    await page.goto('/calendar');
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'Jour', exact: true }).click();
    const event = page.getByText('Donner le reste de la portion à Pablo et Lewis').first();
    await event.scrollIntoViewIfNeeded();
    await expect(event).toBeVisible();
    await capture(page, testInfo, FOLDER, '6-agenda-jour');
  });

  test('voix', async ({ page }, testInfo) => {
    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    await openVoice(page);
    await write(page, "Tous les animaux ont mangé ce matin, sauf Pablo qui n'a pas tout terminé, et Lewis qui n'a pas tout terminé.");
    await expect(page.getByTestId('leftover-proposal')).toBeVisible();
    await capture(page, testInfo, FOLDER, '7-voix-proposition');
  });
});
