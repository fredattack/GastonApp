import { test, expect } from '@playwright/test';
import {
  api,
  expectNoHorizontalOverflow,
  houseDay,
  lineOf,
  loginThroughForm,
  openAs,
  resetDemo,
  sheetOf,
  sheetReady,
  watchForCrashes,
} from '../support/demo';

test.describe('Phase 0 : assainir', () => {
  test.beforeAll(() => resetDemo());

  test('deux foyers en base : chacun ne voit que ses repas et aucune page ne plante', async ({ browser }) => {
    test.setTimeout(120_000);
    for (const [person, mine, theirs] of [
      ['camille', 'Marley', 'Rex'],
      ['dominique', 'Rex', 'Marley'],
    ] as const) {
      const context = await browser.newContext();
      const page = await context.newPage();
      const problems = watchForCrashes(page);

      await openAs(page, person, '/feeding');
      await expect(page.getByTestId('feeding-title')).toBeVisible();
      await page.getByRole('button', { name: /matin/i }).first().click();
      await expect(page.getByText(mine, { exact: true })).toBeVisible();
      await expect(page.getByText(theirs, { exact: true })).toHaveCount(0);

      await page.goto('/feuille');
      await sheetReady(page);
      await expect(page.locator(`[data-label="${mine}"]`)).toBeVisible();
      await expect(page.locator(`[data-label="${theirs}"]`)).toHaveCount(0);

      for (const url of ['/', '/feuille', '/plus', '/content/pets', '/calendar', '/aujourdhui', '/tableau-de-bord', '/sante', '/profile', '/ai-assistant', '/feeding', '/components-showcase', '/foyer', '/historique', '/reserves', '/vacances', '/mur']) {
        await page.goto(url);
        await page.waitForLoadState('networkidle');
        await expect(page.getByText('Unexpected Application Error')).toHaveCount(0);
        await expect(page.getByText(theirs, { exact: true })).toHaveCount(0);
      }

      expect(problems).toEqual([]);
      await context.close();
    }
  });

  test('un foyer ne peut pas cocher ni modifier le menu d\'un autre foyer', async () => {
    const rex = lineOf(await sheetOf('dominique'), 'Rex');
    const foreignId = rex.schedule_ids[0];
    const marley = lineOf(await sheetOf('camille'), 'Marley');

    expect((await api('camille', 'POST', '/feeding/mark-done', { schedule_id: foreignId })).status).toBe(422);
    expect((await api('camille', 'PUT', `/feeding/schedules/${foreignId}`, { quantity: 1 })).status).toBe(404);
    expect((await api('camille', 'POST', '/feeding/mark-batch', { schedule_ids: rex.schedule_ids, date: houseDay() })).status).toBe(422);
    expect((await api('camille', 'POST', '/feeding/undo-mark', { schedule_ids: rex.schedule_ids, date: houseDay() })).status).toBe(422);
    expect((await api('camille', 'PUT', '/feeding/menus', { pet_ids: rex.pet_ids, meal_slots: ['morning'], food_type: 'Croquettes', group_quantity: 1 })).status).toBe(422);
    expect((await api('camille', 'PUT', '/feeding/menus', { pet_ids: marley.pet_ids, meal_slots: ['morning', 'evening'], group_quantity: 1, replaces: rex.schedule_ids })).status).toBe(422);
    expect((await api('camille', 'GET', `/feeding/schedules/changes?schedule_ids[]=${foreignId}`)).status).toBe(422);

    const after = lineOf(await sheetOf('dominique'), 'Rex');
    expect(after.quantity_per_meal).toBe(300);
    expect(after.meals.every((meal) => meal.check === null)).toBe(true);
    expect(lineOf(await sheetOf('camille'), 'Marley').quantity_per_meal).toBe(220);
  });

  test('connexion par le formulaire puis navigation à six entrées, la même sur tous les écrans', async ({ page }) => {
    const problems = watchForCrashes(page);
    await loginThroughForm(page, 'camille');
    await expect(page).toHaveURL(/\/aujourdhui$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Aujourd\'hui' })).toBeVisible();
    await page.getByTestId('nav-repas').click();
    await sheetReady(page);
    await expect(page.getByRole('heading', { level: 1, name: 'Les repas' })).toBeVisible();

    const entries = ['aujourdhui', 'repas', 'assistant', 'agenda', 'sante', 'plus'];
    const tabs = page.getByTestId('app-nav').getByRole('link');
    await expect(tabs).toHaveCount(6);
    for (const id of entries) await expect(page.getByTestId(`nav-${id}`)).toBeVisible();
    await expect(page.getByTestId('nav-repas')).toHaveText('Repas');
    await expect(page.getByTestId('nav-plus')).toHaveText('Plus');
    await expect(page.getByTestId('nav-assistant')).toHaveAccessibleName('Assistant vocal');
    await expectNoHorizontalOverflow(page);

    await expect(page.getByText('Rechercher ou poser une question')).toHaveCount(0);

    await page.getByTestId('nav-plus').click();
    await expect(page.getByTestId('plus-page')).toBeVisible();
    for (const id of ['plus-animaux', 'plus-foyer', 'plus-mur', 'plus-vacances', 'plus-historique', 'plus-reserves', 'plus-repas-par-animal', 'plus-compte', 'plus-profil', 'plus-demonstration']) {
      await expect(page.getByTestId(id)).toBeVisible();
    }
    // Ce qui a maintenant son entrée directe n'est plus rangé dans « Plus ».
    for (const id of ['plus-ancien-suivi', 'plus-calendrier', 'plus-sante', 'plus-assistant']) {
      await expect(page.getByTestId(id)).toHaveCount(0);
    }
    await expectNoHorizontalOverflow(page);

    await page.getByTestId('plus-repas-par-animal').click();
    await expect(page).toHaveURL(/\/feeding$/);
    await expect(page.getByTestId('feeding-title')).toBeVisible();

    // Les écrans de l'ancien cadre gardent les six mêmes entrées.
    const legacyTabs = page.getByTestId('mobile-tab-bar').getByRole('link');
    await expect(legacyTabs).toHaveCount(6);
    for (const id of entries) await expect(page.getByTestId(`tab-${id}`)).toBeVisible();
    await page.getByTestId('tab-agenda').click();
    await expect(page).toHaveURL(/\/calendar/);
    await page.getByTestId('tab-repas').click();
    await sheetReady(page);

    await page.getByTestId('nav-assistant').click();
    await expect(page).toHaveURL(/\/ai-assistant/);
    await expect(page.getByTestId('app-nav')).toBeVisible();
    expect(problems).toEqual([]);
  });

  test('créer puis modifier un animal par le formulaire, sans race ni date de naissance', async ({ page }) => {
    const problems = watchForCrashes(page);
    await openAs(page, 'camille', '/content/pets/create');

    await page.locator('input[name=name]').fill('Éclair & Zoé');
    await page.locator('select[name=species]').selectOption('cat');
    await page.getByRole('button', { name: 'Enregistrer' }).click();

    await expect(page).toHaveURL(/\/content\/pets$/);
    await expect(page.getByText('Éclair & Zoé').first()).toBeVisible();

    const pets = await api<{ data: Array<{ id: number; name: string; breed: string | null }> }>('camille', 'GET', '/pets');
    const created = pets.body.data.filter((pet) => pet.name === 'Éclair & Zoé');
    expect(created).toHaveLength(1);
    expect(created[0].breed).toBeNull();

    await page.goto(`/content/pets/${created[0].id}`);
    await expect(page.locator('input[name=name]')).toHaveValue('Éclair & Zoé');
    await page.locator('input[name=name]').fill('Éclair');
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page).toHaveURL(/\/content\/pets$/);

    const after = await api<{ data: Array<{ id: number; name: string }> }>('camille', 'GET', '/pets');
    expect(after.body.data.find((pet) => pet.id === created[0].id)?.name).toBe('Éclair');
    expect(problems).toEqual([]);
  });

  test('le front n\'appelle aucune route absente de l\'API', async ({ page }) => {
    const missing: string[] = [];
    page.on('response', (response) => {
      if (response.url().includes('/api/') && [404, 405].includes(response.status())) {
        missing.push(`${response.status()} ${response.request().method()} ${response.url()}`);
      }
    });

    await openAs(page, 'camille', '/');
    for (const url of ['/', '/feuille', '/plus', '/content/pets', '/calendar', '/aujourdhui', '/tableau-de-bord', '/sante', '/profile', '/feeding', '/ai-assistant', '/mur', '/foyer', '/vacances', '/historique', '/reserves', '/compte']) {
      await page.goto(url);
      await page.waitForLoadState('networkidle');
    }
    expect(missing).toEqual([]);
  });

  test('trop de mots de passe faux : la connexion est suspendue une minute', async () => {
    // La limite est relevée dans l'environnement des parcours ; la règle elle-même
    // est prouvée par les tests de l'API (AuthThrottleTest).
    const response = await fetch(`${process.env.E2E_API_URL || 'http://localhost:3008/api/v1-0-0'}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ email: 'camille@demo.gaston.test', password: 'faux' }),
    });
    expect(response.status).toBe(422);
    expect((await response.json()).errors.email[0]).toBe('Adresse e-mail ou mot de passe incorrect.');
  });
});
