import { test, expect } from '@playwright/test';
import { expectNoHorizontalOverflow, newHousehold, openAs, openWithToken, resetDemo, sheetOf, watchForCrashes } from '../support/demo';
import { careRow, openHealth, seedHealth } from './support';

type CareSheet = { care: Record<string, { pet_name: string; medication: string; done: boolean; not_taken: boolean }[]> };

const careOf = async (pet: string, slot: string) => {
  const sheet = (await sheetOf('camille')) as unknown as CareSheet;
  return sheet.care[slot].find((item) => item.pet_name === pet && item.medication === 'Cortivet')!;
};

test.describe('Page Santé', () => {
  test.beforeEach(async () => {
    resetDemo();
    await seedHealth();
  });

  test('l\'entrée Santé mène à /sante : soins du jour, pas finis, traitements, rendez-vous et poids', async ({ page }) => {
    const problems = watchForCrashes(page);
    await openAs(page, 'camille', '/repas');
    await page.getByTestId('nav-sante').click();
    await expect(page).toHaveURL(/\/sante$/);
    await expect(page.getByTestId('health-page')).toHaveAttribute('data-status', 'ready');
    await expect(page.getByTestId('nav-sante')).toHaveAttribute('aria-current', 'page');

    await expect(page.getByTestId('missed-care')).toContainText('Pablo n\'a pas pris Cortivet au repas du matin · rappel à');
    await expect(careRow(page, 0, 'Marley', 'Cortivet')).toHaveAttribute('data-state', 'given');
    await expect(careRow(page, 0, 'Pablo', 'Cortivet')).toHaveAttribute('data-state', 'not-taken');
    await expect(careRow(page, 0, 'Mina', 'Semintra')).toHaveAttribute('data-state', 'todo');
    await expect(careRow(page, 1, 'Pablo', 'Cortivet')).toHaveAttribute('data-state', 'todo');

    await expect(page.getByTestId('unfinished-meals')).toContainText('Pepper');
    await expect(page.getByTestId('unfinished-meals')).toContainText(/Matin · reste à donner · rappel \d\d:\d\d/);

    const cortivet = page.getByTestId('treatment-Cortivet');
    await expect(cortivet).toContainText('Marley');
    await expect(cortivet).toContainText('Pablo');
    await expect(cortivet.getByTestId('treatment-end')).toContainText('(6 jours)');
    await expect(page.getByTestId('treatment-Semintra').getByTestId('treatment-end')).toHaveText('en continu');

    const appointments = page.getByTestId('appointment');
    await expect(appointments.nth(0)).toHaveAttribute('data-overdue', 'true');
    await expect(appointments.nth(0)).toContainText('Vermifuge des chats');
    await expect(appointments.nth(1)).toContainText('Contrôle rénal');
    await expect(page.getByTestId('weight-Mina')).toContainText('3,8 kg');
    await expect(page.getByTestId('weight-Mina')).toContainText('−0,2 kg');
    await expectNoHorizontalOverflow(page);
    expect(problems).toEqual([]);
  });

  test('cocher un soin et « Pas pris » depuis Santé font la même chose que sous la feuille', async ({ page }) => {
    await openAs(page, 'camille', '/sante');
    await openHealth(page);

    await careRow(page, 1, 'Marley', 'Cortivet').getByTestId('care-check').click();
    await expect(careRow(page, 1, 'Marley', 'Cortivet')).toHaveAttribute('data-state', 'given');
    expect((await careOf('Marley', 'evening')).done).toBe(true);

    await careRow(page, 1, 'Pablo', 'Cortivet').getByTestId('care-refused').click();
    await expect(careRow(page, 1, 'Pablo', 'Cortivet')).toHaveAttribute('data-state', 'not-taken');
    expect((await careOf('Pablo', 'evening')).not_taken).toBe(true);

    await page.goto('/feuille');
    await expect(page.getByTestId('sheet-page')).toHaveAttribute('data-status', 'ready');
    const evening = page.getByRole('tab', { name: /Soir/ });
    if (await evening.count()) await evening.first().click();
    await expect(page.getByTestId('care-Marley-Cortivet')).toHaveAttribute('data-state', 'given');
    await expect(page.getByTestId('care-Pablo-Cortivet')).toHaveAttribute('data-state', 'not-taken');
  });

  test('onglet Par animal : seulement ce qui concerne Mina', async ({ page }) => {
    await openAs(page, 'camille', '/sante');
    await openHealth(page);
    await page.getByTestId('health-tab-pet').click();
    await page.getByTestId('health-pet-Mina').click();
    await expect(page.getByTestId('health-pet-Mina')).toHaveAttribute('aria-checked', 'true');

    await expect(page.getByTestId('treatment-Cortivet')).toHaveCount(0);
    await expect(page.getByTestId('treatment-Semintra')).toBeVisible();
    await expect(page.getByTestId('missed-care')).toHaveCount(0);
    await expect(page.getByTestId('appointment')).toHaveCount(1);
    await expect(page.getByTestId('appointment')).toContainText('Contrôle rénal');
    await expect(page.getByTestId('weight-Mina')).toBeVisible();

    await page.getByTestId('health-pet-Lewis').click();
    await expect(page.getByTestId('today-care-empty')).toHaveText('Aucun soin à donner aujourd\'hui pour Lewis.');
    await expect(page.getByTestId('treatments-empty')).toHaveText('Aucun traitement en cours pour Lewis.');
    await expect(page.getByTestId('care-block')).toHaveCount(0);
  });

  test('foyer sans traitement : des messages clairs, aucun bloc vide', async ({ page }) => {
    const { token, userId } = await newHousehold('Foyer sans soins');
    await openWithToken(page, token, userId, '/sante');
    await openHealth(page);
    await expect(page.getByTestId('today-care-empty')).toHaveText('Aucun soin à donner aujourd\'hui.');
    await expect(page.getByTestId('treatments-empty')).toHaveText('Aucun traitement en cours.');
    await expect(page.getByTestId('appointments-empty')).toBeVisible();
    await expect(page.getByTestId('care-block')).toHaveCount(0);
    await expect(page.getByTestId('health-weights')).toHaveCount(0);
    await expectNoHorizontalOverflow(page);
  });
});
