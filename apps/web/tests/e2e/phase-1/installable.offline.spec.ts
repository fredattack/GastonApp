import { test, expect } from '@playwright/test';
import { openAs, resetDemo, sheetReady } from '../support/demo';

test.describe('Phase 1 : installable et lisible sans réseau', () => {
  test.beforeEach(() => resetDemo());

  test('l\'application s\'installe sur l\'écran d\'accueil sous le nom de Gaston', async ({ page, baseURL }) => {
    await page.goto('/login');
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    expect(href).toBeTruthy();

    const manifest = await (await fetch(new URL(href!, baseURL).toString())).json();
    expect(manifest.short_name).toBe('Gaston');
    expect(manifest.name).toContain('Gaston');
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBe('/');
    expect(manifest.lang).toBe('fr');
    expect(manifest.icons.map((icon: { sizes: string }) => icon.sizes)).toEqual(
      expect.arrayContaining(['192x192', '512x512']),
    );
    expect(JSON.stringify(manifest)).not.toMatch(/vristo/i);

    const controlled = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      return !!registration.active;
    });
    expect(controlled).toBe(true);
  });

  test('sans réseau : la session reste ouverte et la dernière feuille connue s\'affiche avec sa date', async ({ page, context }) => {
    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    await expect(page.getByTestId('total-croquettes')).toHaveText('1180 g');
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    // Un second passage laisse le service worker prendre la page en charge.
    await page.reload();
    await sheetReady(page);

    await context.setOffline(true);
    await page.reload();

    await expect(page).not.toHaveURL(/\/login/);
    await sheetReady(page);
    await expect(page.getByTestId('sheet-offline')).toContainText('Pas de réseau. Feuille enregistrée aujourd\'hui à');
    await expect(page.getByTestId('line-label')).toHaveCount(7);
    await expect(page.getByTestId('total-croquettes')).toHaveText('1180 g');
    await expect(page.getByTestId('total-patee')).toHaveText('600 g');
    await expect(page.getByTestId('sheet-empty')).toHaveCount(0);

    await context.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect(page.getByTestId('sheet-offline')).toHaveCount(0);
  });
});
