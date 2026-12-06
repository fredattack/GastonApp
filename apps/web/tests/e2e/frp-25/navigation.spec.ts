import { test, expect } from '@playwright/test';
import { expectNoHorizontalOverflow, openAs, resetDemo } from '../support/demo';
import { brokenImages, emptyIcons, watchAssets } from './support';

const ENTRIES = [
  ['aujourdhui', '/aujourdhui', 'today-page'],
  ['repas', '/', 'sheet-page'],
  ['assistant', '/ai-assistant', 'ai-assistant-page'],
  ['agenda', '/calendar', 'event-calendar'],
  ['sante', '/sante', 'health-page'],
  ['plus', '/plus', 'plus-page'],
] as const;

const EXISTING_SCREENS = [
  '/',
  '/feuille',
  '/feeding',
  '/content/pets',
  '/content/pets/create',
  '/calendar',
  '/aujourdhui',
  '/tableau-de-bord',
  '/sante',
  '/ai-assistant',
  '/profile',
  '/plus',
  '/foyer',
  '/compte',
  '/historique',
  '/reserves',
  '/vacances',
  '/mur',
  '/components-showcase',
  '/cgu',
  '/privacy',
];

test.describe('FRP-25 : navigation et écrans existants', () => {
  test.beforeAll(() => resetDemo());

  test('les écrans existants sont en accès direct et l\'assistant vocal est au centre', async ({ page }) => {
    await openAs(page, 'camille', '/');
    const nav = page.getByTestId('app-nav');
    await expect(nav).toBeVisible();

    for (const [id, url, landmark] of ENTRIES) {
      const prefix = (await page.getByTestId('app-nav').count()) > 0 ? 'nav' : 'tab';
      await page.getByTestId(`${prefix}-${id}`).click();
      await expect(page).toHaveURL(new RegExp(`${url === '/' ? '/$' : url}`));
      if (landmark) await expect(page.getByTestId(landmark)).toBeVisible();
      await expect(page.getByText('Unexpected Application Error')).toHaveCount(0);
      await page.waitForLoadState('networkidle');
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), { message: `débordement sur ${url}` })
        .toBeLessThanOrEqual(1);
    }

    await page.goto('/');
    const viewport = page.viewportSize()!;
    const box = (await page.getByTestId('nav-assistant').boundingBox())!;
    expect(Math.abs(box.x + box.width / 2 - viewport.width / 2)).toBeLessThanOrEqual(2);
    expect(box.width).toBeGreaterThanOrEqual(56);
    await expect(page.getByTestId('nav-assistant')).toHaveAccessibleName('Assistant vocal');

    const order = await nav.locator('a').evaluateAll((links) => links.map((link) => link.getAttribute('data-testid')));
    expect(order).toEqual(['nav-aujourdhui', 'nav-repas', 'nav-animaux', 'nav-assistant', 'nav-agenda', 'nav-sante', 'nav-plus']);
    await expect(page.getByTestId('nav-animaux')).toBeHidden();
  });

  test('la même navigation suit la personne sur les anciens écrans', async ({ page }) => {
    await openAs(page, 'camille', '/content/pets');
    const bar = page.getByTestId('mobile-tab-bar');
    await expect(bar).toBeVisible();
    const order = await bar.locator('a').evaluateAll((links) => links.map((link) => link.getAttribute('data-testid')));
    expect(order).toEqual(['tab-aujourdhui', 'tab-repas', 'tab-animaux', 'tab-assistant', 'tab-agenda', 'tab-sante', 'tab-plus']);

    await page.getByTestId('tab-assistant').click();
    await expect(page.getByTestId('ai-assistant-page')).toBeVisible();
    await expect(page.getByTestId('app-nav')).toBeVisible();
    await page.getByTestId('nav-repas').click();
    await expect(page.getByTestId('sheet-page')).toBeVisible();
  });

  test('« Plus » ne cache plus aucun écran du quotidien', async ({ page }) => {
    await openAs(page, 'camille', '/plus');
    await expect(page.getByTestId('plus-page')).toBeVisible();
    for (const gone of ['plus-calendrier', 'plus-sante', 'plus-assistant']) {
      await expect(page.getByTestId(gone)).toHaveCount(0);
    }
    await page.getByTestId('plus-repas-par-animal').click();
    await expect(page.getByTestId('feeding-title')).toBeVisible();
  });

  test('chaque écran existant s\'ouvre sans image ni icône manquante', async ({ page }) => {
    const external: string[] = [];
    const problems = watchAssets(page, external);
    await openAs(page, 'camille', '/');

    for (const url of EXISTING_SCREENS) {
      await page.goto(url);
      await page.waitForLoadState('networkidle');
      await expect(page.getByText('Unexpected Application Error'), url).toHaveCount(0);
      expect(await brokenImages(page), `images cassées sur ${url}`).toEqual([]);
      expect(await emptyIcons(page), `icônes vides sur ${url}`).toBe(0);
      expect(await page.locator('body').innerText(), `écran vide : ${url}`).not.toBe('');
    }

    const pet = page.locator('[data-testid^="pet-card"], a[href^="/content/pets/"]').first();
    await page.goto('/content/pets');
    await page.waitForLoadState('networkidle');
    if ((await pet.count()) > 0) {
      await pet.click();
      await page.waitForLoadState('networkidle');
      expect(await brokenImages(page), 'images cassées sur la fiche animal').toEqual([]);
    }

    expect(problems.join('\n')).toBe('');
    // Seules images venues d'ailleurs : les photos d'exemple de la page de démonstration des composants.
    expect(external.filter((url) => !url.startsWith('https://images.unsplash.com/'))).toEqual([]);
  });
});
