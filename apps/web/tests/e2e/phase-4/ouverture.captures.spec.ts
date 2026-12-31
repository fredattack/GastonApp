import { test, expect } from '@playwright/test';
import { addMenu, capture, expectNoHorizontalOverflow, legibilityProblems, openAs, resetDemo } from '../support/demo';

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
    await page.getByRole('button', { name: 'Plus tard' }).click();
    await page.getByTestId('nav-repas').click();
    await expect(page.getByTestId('sheet-empty')).toBeVisible();
    await capture(page, testInfo, 'phase-4/inscription', '4-feuille-vide');

    await page.getByTestId('sheet-add-first').click();
    await page.getByTestId('editor-new-pet-name').fill('Filou');
    await page.getByTestId('editor-new-pet-species').selectOption('cat');
    await page.getByTestId('editor-grams').fill('120');
    await capture(page, testInfo, 'phase-4/inscription', '4b-premier-menu-avec-un-nouvel-animal');
    await page.keyboard.press('Escape');
    await addMenu(page, { label: 'Filou', newPet: { name: 'Filou', species: 'cat' }, slots: ['morning', 'evening'], grams: '120', food: 'croquettes' });
    await addMenu(page, { label: 'Mistigri', newPet: { name: 'Mistigri', species: 'cat' }, slots: ['morning', 'evening'], grams: '40', food: 'patee' });
    await addMenu(page, { label: 'Les poules', newPet: { name: 'Les poules', species: 'other' }, slots: ['morning'], grams: '300', food: 'croquettes', note: 'Grain dans le seau bleu' });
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
