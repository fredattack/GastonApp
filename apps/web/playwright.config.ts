import { defineConfig } from '@playwright/test';
import fs from 'fs';

/**
 * Parcours de bout en bout, dans un vrai navigateur, contre l'API locale
 * et le foyer de démonstration (voir tests/e2e/support/demo.ts).
 *
 * Trois largeurs : téléphone 390, tablette 820, ordinateur 1440.
 * Les parcours tournent sur téléphone ; les captures sur les trois.
 */
const preinstalled = '/opt/pw-browsers/chromium';
const executablePath =
  process.env.PW_CHROMIUM_PATH ||
  (fs.existsSync(preinstalled) ? preinstalled : undefined);

const browser = {
  browserName: 'chromium' as const,
  launchOptions: { executablePath, args: ['--lang=fr-BE'] },
  locale: 'fr-BE',
  timezoneId: 'Europe/Brussels',
  colorScheme: 'light' as const,
};

export default defineConfig({
  testDir: './tests/e2e',
  testIgnore: ['**/legacy/**'],
  globalSetup: './tests/e2e/support/global-setup.ts',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 8_000 },
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:4480',
    trace: 'off',
    ...browser,
  },
  projects: [
    {
      name: 'telephone',
      testIgnore: ['**/legacy/**', '**/*.captures.spec.ts', '**/*.offline.spec.ts', '**/*.update.spec.ts'],
      use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
    },
    {
      // Sans réseau : contre l'application construite (pnpm build && pnpm preview, port 4481),
      // car le service worker n'existe pas en mode développement.
      name: 'hors-ligne',
      testMatch: '**/*.offline.spec.ts',
      use: {
        baseURL: process.env.E2E_PREVIEW_URL || 'http://localhost:4481',
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      },
    },
    {
      name: 'captures-telephone',
      testMatch: '**/*.captures.spec.ts',
      use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
    },
    {
      name: 'captures-tablette',
      testMatch: '**/*.captures.spec.ts',
      use: { viewport: { width: 820, height: 1180 }, hasTouch: true },
    },
    {
      name: 'captures-ordinateur',
      testMatch: '**/*.captures.spec.ts',
      use: { viewport: { width: 1440, height: 900 } },
    },
  ],
});
