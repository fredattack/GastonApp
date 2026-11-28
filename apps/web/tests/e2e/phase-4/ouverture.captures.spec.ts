import { test, expect } from '@playwright/test';
import { addLine, capture, expectNoHorizontalOverflow, legibilityProblems, openAs, resetDemo } from '../support/demo';

test.describe('Phase 4 : captures', () => {
  test.beforeEach(() => resetDemo());

  test('inscription d\'un nouveau foyer et première feuille', async ({ page }, testInfo) => {
    await page.goto('/login');
    await expect(page.getByTestId('login-page')).toBeVisible();
    await capture(page, testInfo, 'phase-4/inscription', '1-connexion');
    expect(await legibilityProblems(page)).toEqual([]);

    await page.getByTestId('login-register').click();
    await capture(page, testInfo, 'phase-4/inscription', '2-creer-son-foyer');
    await page.getByTestId('register-submit').click();
    await capture(page, testInfo, 'phase-4/inscription', '3-refus-explique');
    expect(await legibilityProblems(page)).toEqual([]);

    await page.getByTestId('register-name').fill('Maud');
    await page.getByTestId('register-email').fill(`maud-${Date.now()}-${page.viewportSize()!.width}@essai.gaston.test`);
    await page.getByTestId('register-password').fill('croquettes-2026');
    await page.getByTestId('register-submit').click();
    await expect(page.getByTestId('sheet-empty')).toBeVisible();
    await capture(page, testInfo, 'phase-4/inscription', '4-feuille-vide');

    await addLine(page, { label: 'Filou', meals: 2, grams: '120', type: 'dur' });
    await addLine(page, { label: 'Mistigri', meals: 2, grams: '40', type: 'mou' });
    await addLine(page, { label: 'Les poules', meals: 1, grams: '300', type: 'dur', note: 'Grain dans le seau bleu' });
    await page.getByRole('button', { name: 'Fermer le message' }).click();
    await capture(page, testInfo, 'phase-4/inscription', '5-premiere-feuille-de-trois-lignes');
    await expectNoHorizontalOverflow(page);
    expect(await legibilityProblems(page)).toEqual([]);
  });

  test('mon compte et les suppressions', async ({ page }, testInfo) => {
    await openAs(page, 'camille', '/compte');
    await expect(page.getByTestId('account-page')).toBeVisible();
    await capture(page, testInfo, 'phase-4/suppression', '1-mon-compte');
    expect(await legibilityProblems(page)).toEqual([]);

    await page.getByTestId('household-delete').click();
    await page.getByTestId('delete-password').fill('pas-le-bon');
    await page.getByTestId('delete-submit').click();
    await expect(page.getByTestId('delete-error')).toBeVisible();
    await page.getByTestId('delete-confirm').scrollIntoViewIfNeeded();
    await capture(page, testInfo, 'phase-4/suppression', '2-confirmation-et-mot-de-passe-refuse', true);
    await expectNoHorizontalOverflow(page);
    expect(await legibilityProblems(page)).toEqual([]);

    await page.getByTestId('delete-password').fill('demo-gaston');
    await page.getByTestId('delete-submit').click();
    await expect(page.getByTestId('login-farewell')).toBeVisible();
    await capture(page, testInfo, 'phase-4/suppression', '3-foyer-supprime');
  });
});
