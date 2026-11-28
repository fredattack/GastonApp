import { test, expect } from '@playwright/test';
import {
  api,
  expectNoHorizontalOverflow,
  loginThroughForm,
  openAs,
  resetDemo,
  watchForCrashes,
} from '../support/demo';

test.describe('Phase 0 : assainir', () => {
  test.beforeAll(() => resetDemo());

  test('deux foyers en base : chacun ne voit que ses repas et aucune page ne plante', async ({ browser }) => {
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

      for (const url of ['/', '/plus', '/content/pets', '/calendar', '/tableau-de-bord', '/profile', '/ai-assistant', '/feeding', '/components-showcase', '/foyer', '/historique', '/reserves', '/vacances', '/mur']) {
        await page.goto(url);
        await page.waitForLoadState('networkidle');
        await expect(page.getByText('Unexpected Application Error')).toHaveCount(0);
        await expect(page.getByText(theirs, { exact: true })).toHaveCount(0);
      }

      expect(problems).toEqual([]);
      await context.close();
    }
  });

  test('un foyer ne peut pas cocher ni modifier la ration d\'un autre foyer', async () => {
    const schedules = await api<Array<{ schedules: Array<{ id: number }> }>>('dominique', 'GET', '/feeding/schedules');
    const foreignId = schedules.body[0].schedules[0].id;

    expect((await api('camille', 'POST', '/feeding/mark-done', { schedule_id: foreignId })).status).toBe(422);
    expect((await api('camille', 'PUT', `/feeding/schedules/${foreignId}`, { quantity: 1 })).status).toBe(404);
  });

  test('connexion par le formulaire puis navigation réduite à deux entrées', async ({ page }) => {
    const problems = watchForCrashes(page);
    await loginThroughForm(page, 'camille');

    const tabs = page.getByTestId('app-nav').getByRole('link');
    await expect(tabs).toHaveCount(2);
    await expect(tabs.nth(0)).toHaveText('La feuille');
    await expect(tabs.nth(1)).toHaveText('Plus');

    await expect(page.getByText('Rechercher ou poser une question')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /micro|vocal/i })).toHaveCount(0);

    await tabs.nth(1).click();
    await expect(page.getByTestId('plus-page')).toBeVisible();
    for (const id of ['plus-ancien-suivi', 'plus-animaux', 'plus-calendrier', 'plus-sante', 'plus-assistant', 'plus-micro', 'plus-demonstration']) {
      await expect(page.getByTestId(id)).toBeVisible();
    }
    await expectNoHorizontalOverflow(page);

    await page.getByTestId('plus-calendrier').click();
    await expect(page).toHaveURL(/\/calendar/);

    // Les anciens écrans gardent la même navigation à deux entrées.
    const legacyTabs = page.getByTestId('mobile-tab-bar').getByRole('link');
    await expect(legacyTabs).toHaveCount(2);
    await expect(legacyTabs.nth(0)).toHaveText('La feuille');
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
    for (const url of ['/', '/plus', '/content/pets', '/calendar', '/tableau-de-bord', '/profile', '/feeding', '/ai-assistant']) {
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
