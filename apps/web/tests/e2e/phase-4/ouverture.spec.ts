import { test, expect } from '@playwright/test';
import {
  addMenu,
  api,
  API_URL,
  legibilityProblems,
  line,
  openAs,
  resetDemo,
  sheetOf,
  sheetReady,
  totalOf,
  watchForCrashes,
} from '../support/demo';

test.describe('Phase 4 : ouverture', () => {
  test.beforeEach(() => resetDemo());

  test('un nouveau foyer s\'inscrit et crée ses trois premiers menus en moins de deux minutes, sans aide', async ({ page }) => {
    const problems = watchForCrashes(page);
    const email = `nouveau-${Date.now()}@essai.gaston.test`;
    const start = Date.now();

    await page.goto('/repas');
    await expect(page).toHaveURL(/\/login/);
    await page.getByTestId('login-register').click();
    expect(await legibilityProblems(page)).toEqual([]);
    await page.getByTestId('register-name').fill('Maud');
    await page.getByTestId('register-email').fill(email);
    await page.getByTestId('register-password').fill('croquettes-2026');
    await page.getByTestId('register-submit').click();

    await expect(page.getByTestId('onboarding-page')).toBeVisible();
    await page.getByRole('button', { name: 'Plus tard' }).click();
    await expect(page.getByTestId('today-page')).toBeVisible();
    await page.getByTestId('nav-repas').click();
    await expect(page.getByTestId('sheet-empty')).toContainText('Votre feuille est vide');
    await addMenu(page, { label: 'Filou', newPet: { name: 'Filou', species: 'cat' }, slots: ['morning', 'evening'], grams: '120', food: 'croquettes' });
    await addMenu(page, { label: 'Mistigri', newPet: { name: 'Mistigri', species: 'cat' }, slots: ['morning', 'evening'], grams: '40', food: 'patee' });
    await addMenu(page, { label: 'Les poules', newPet: { name: 'Les poules', species: 'other' }, slots: ['morning'], grams: '300', food: 'croquettes', note: 'Grain dans le seau bleu' });

    await expect(page.getByTestId('line-label')).toHaveText(['Filou', 'Mistigri', 'Les poules']);
    await expect(page.getByTestId('total-croquettes')).toHaveText('540 g');
    await expect(page.getByTestId('total-patee')).toHaveText('80 g');
    expect(Date.now() - start).toBeLessThan(120_000);
    await expect(line(page, 'Filou').getByTestId('line-quantity')).toHaveText('2 × 120 g');
    await expect(line(page, 'Les poules').getByTestId('line-quantity')).toHaveText('300 g');
    await expect(line(page, 'Les poules').getByTestId('line-note')).toContainText('Grain dans le seau bleu');

    await page.getByTestId('nav-plus').click();
    await page.getByTestId('plus-animaux').click();
    for (const name of ['Filou', 'Mistigri', 'Les poules']) await expect(page.getByText(name).first()).toBeVisible();

    // Le nouveau foyer ne voit rien du foyer de démonstration, et inversement.
    await expect(page.getByText('Marley')).toHaveCount(0);
    const demo = await sheetOf('camille');
    expect(demo.lines.map((item) => item.label)).not.toContain('Filou');
    expect(demo.lines).toHaveLength(7);
    expect(problems).toEqual([]);
  });

  test('l\'inscription explique ses refus en français', async ({ page }) => {
    await page.goto('/register');
    await page.getByTestId('register-submit').click();
    await expect(page.getByTestId('register-error')).toHaveText('Indiquez votre prénom.');

    await page.getByTestId('register-name').fill('Camille bis');
    await page.getByTestId('register-email').fill('camille@demo.gaston.test');
    await page.getByTestId('register-password').fill('court');
    await page.getByTestId('register-submit').click();
    await expect(page.getByTestId('register-error')).toHaveText('Le mot de passe doit faire au moins 8 caractères.');

    await page.getByTestId('register-password').fill('assez-long-cette-fois');
    await page.getByTestId('register-submit').click();
    await expect(page.getByTestId('register-error')).toHaveText('Un compte existe déjà avec cette adresse e-mail.');
  });

  test('une personne supprime son compte : mot de passe demandé, la feuille reste aux autres', async ({ page }) => {
    await openAs(page, 'alex', '/plus');
    await page.getByTestId('plus-compte').click();
    await expect(page.getByTestId('account-name')).toHaveText('Alex');
    await expect(page.getByTestId('household-delete')).toHaveCount(0);
    expect(await legibilityProblems(page)).toEqual([]);

    await page.getByTestId('account-delete').click();
    await page.getByTestId('delete-password').fill('pas-le-bon');
    await page.getByTestId('delete-submit').click();
    await expect(page.getByTestId('delete-error')).toHaveText('Le mot de passe est incorrect. Rien n\'a été supprimé.');

    await page.getByTestId('delete-password').fill('demo-gaston');
    await page.getByTestId('delete-submit').click();
    await expect(page).toHaveURL(/\/login\?adieu=compte/);
    await expect(page.getByTestId('login-farewell')).toHaveText('Votre compte est supprimé.');

    // Le compte n'existe plus ; la feuille de Camille est intacte.
    const login = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ email: 'alex@demo.gaston.test', password: 'demo-gaston' }),
    });
    expect(login.status).toBe(422);
    const sheet = await sheetOf('camille');
    expect(sheet.lines).toHaveLength(7);
    expect(totalOf(sheet, 'croquettes')).toBe(1180);
    const family = await api<{ members: Array<{ name: string }> }>('camille', 'GET', '/family');
    expect(family.body.members.map((member) => member.name)).toEqual(['Camille']);

    // L'appareil a tout oublié : la feuille ne s'ouvre plus sans se reconnecter.
    await page.goto('/repas');
    await expect(page).toHaveURL(/\/login/);
  });

  test('la personne responsable supprime le foyer : tout est effacé, l\'autre personne garde un compte vide, le voisin n\'est pas touché', async ({ page, browser }) => {
    await openAs(page, 'camille', '/compte');
    await page.getByTestId('household-delete').click();
    await expect(page.getByTestId('delete-confirm')).toContainText('Supprimer tout le foyer ?');
    await page.getByTestId('delete-cancel').click();
    await expect(page.getByTestId('delete-confirm')).toHaveCount(0);

    await page.getByTestId('household-delete').click();
    await page.getByTestId('delete-password').fill('demo-gaston');
    await page.getByTestId('delete-submit').click();
    await expect(page.getByTestId('login-farewell')).toHaveText('Le foyer et toutes ses données sont supprimés.');

    const alex = await (await browser.newContext()).newPage();
    await openAs(alex, 'alex', '/repas');
    await sheetReady(alex);
    await expect(alex.getByTestId('sheet-empty')).toBeVisible();

    const neighbour = await sheetOf('dominique');
    expect(neighbour.lines.map((item) => [item.label, item.quantity_per_meal])).toEqual([['Rex', 300]]);
  });

  test('se déconnecter efface la feuille et l\'écran des repas gardés sur l\'appareil', async ({ page }) => {
    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    const kept = () => page.evaluate(() => ['gaston.feuille.menus.derniere', 'gaston.feuille.menus.attente', 'gaston.repas.ecran'].map((key) => localStorage.getItem(key)));
    const [cached, , screen] = await kept();
    expect(cached).not.toBeNull();
    expect(screen).toBe('sheet');
    await page.evaluate(() => sessionStorage.setItem('e2e_logged_out', '1'));

    await page.goto('/compte');
    await page.getByTestId('account-logout').click();
    await expect(page).toHaveURL(/\/login/);
    expect(await kept()).toEqual([null, null, null]);
    expect(await page.evaluate(() => localStorage.getItem('auth_token'))).toBeNull();
  });
});
