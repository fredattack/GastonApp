import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { test, expect, type Page } from '@playwright/test';

/**
 * Mise à jour après un déploiement, contre le nginx de production (front/.deploy/nginx.conf)
 * servant le dossier E2E_UPDATE_SERVE_DIR. Les versions A et B sont deux constructions
 * (GASTON_VERSION=version-A puis version-B). « Déployer B » copie B par-dessus A, comme le scp du déploiement.
 */
const serveDir = process.env.E2E_UPDATE_SERVE_DIR ?? '';
const distA = process.env.E2E_UPDATE_DIST_A ?? '';
const distB = process.env.E2E_UPDATE_DIST_B ?? '';
const proofDir = process.env.E2E_UPDATE_PROOF_DIR ?? path.resolve(__dirname, '../../../../../preuves/maj-auto');

const WAIT_FOR_UPDATE_MS = 100_000;

function serve(dist: string, { replace }: { replace: boolean }) {
  if (replace) {
    for (const entry of fs.readdirSync(serveDir)) {
      fs.rmSync(path.join(serveDir, entry), { recursive: true, force: true });
    }
  }
  execFileSync('cp', ['-R', `${dist}/.`, serveDir]);
}

async function deployVersionB(page: Page) {
  // nginx derives the ETag from mtime (in seconds) and size; A and B have sw.js files of equal size,
  // so a copy within the same second as A would be answered 304 and B would never be seen.
  await page.waitForTimeout(1_100);
  serve(distB, { replace: false });
}

const servedVersion = (page: Page) =>
  page.locator('meta[name="gaston-version"]').getAttribute('content');

async function installVersionA(page: Page) {
  serve(distA, { replace: true });
  await page.goto('/login');
  await expect(page.getByTestId('login-page')).toBeVisible();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20_000 });
  expect(await servedVersion(page)).toBe('version-A');
  await page.evaluate(() => {
    (window as unknown as { pageDeLaVersionA: boolean }).pageDeLaVersionA = true;
  });
}

async function capture(page: Page, name: string) {
  fs.mkdirSync(proofDir, { recursive: true });
  await page.screenshot({ path: path.join(proofDir, `${name}.png`) });
}

test.describe('Mise à jour automatique après un déploiement', () => {
  test.skip(!serveDir || !distA || !distB, 'E2E_UPDATE_SERVE_DIR, E2E_UPDATE_DIST_A et E2E_UPDATE_DIST_B requis');
  test.setTimeout(180_000);

  test('la page installée en version A passe seule en version B, sans geste', async ({ page }) => {
    await installVersionA(page);
    await capture(page, '1-version-A-installee-telephone-390');

    await deployVersionB(page);

    await expect.poll(() => servedVersion(page), { timeout: WAIT_FOR_UPDATE_MS, intervals: [1_000] }).toBe('version-B');
    await expect(page.getByTestId('login-page')).toBeVisible();
    expect(await page.evaluate(() => 'pageDeLaVersionA' in window)).toBe(false);
    await expect(page.getByTestId('app-update-banner')).toHaveCount(0);
    await capture(page, '2-version-B-sans-geste-telephone-390');
  });

  test('pendant une saisie : pas de rechargement, le bandeau propose de recharger', async ({ page }) => {
    await installVersionA(page);
    const email = page.locator('#email');
    await email.fill('saisie.en.cours@exemple.be');
    await email.focus();

    await deployVersionB(page);

    await expect(page.getByTestId('app-update-banner')).toBeVisible({ timeout: WAIT_FOR_UPDATE_MS });
    await expect(page.getByTestId('app-update-banner')).toContainText('Nouvelle version de Gaston.');
    expect(await servedVersion(page)).toBe('version-A');
    await expect(email).toHaveValue('saisie.en.cours@exemple.be');
    expect(await page.evaluate(() => 'pageDeLaVersionA' in window)).toBe(true);

    for (const [label, width, height] of [
      ['telephone-390', 390, 844],
      ['tablette-820', 820, 1180],
      ['ordinateur-1440', 1440, 900],
    ] as const) {
      await page.setViewportSize({ width, height });
      await capture(page, `3-bandeau-pendant-une-saisie-${label}`);
    }
    await page.setViewportSize({ width: 390, height: 844 });

    await page.getByTestId('app-update-reload').click();
    await expect.poll(() => servedVersion(page), { timeout: 20_000 }).toBe('version-B');
    await expect(page.getByTestId('app-update-banner')).toHaveCount(0);
    await capture(page, '4-apres-recharger-version-B-telephone-390');
  });
});
