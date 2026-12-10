import { test } from '@playwright/test';
import { capture, expectNoHorizontalOverflow, openAs, resetDemo } from '../support/demo';

test.describe('Phase 0 : captures', () => {
  test.beforeAll(() => resetDemo());

  test('écrans touchés par la phase 0', async ({ page }, testInfo) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await capture(page, testInfo, 'phase-0/connexion', 'connexion');

    await openAs(page, 'camille', '/repas');
    await page.waitForLoadState('networkidle');
    await capture(page, testInfo, 'phase-0/navigation', 'ouverture');
    await expectNoHorizontalOverflow(page);

    await page.goto('/plus');
    await page.waitForLoadState('networkidle');
    await capture(page, testInfo, 'phase-0/navigation', 'plus');
    await expectNoHorizontalOverflow(page);

    await page.goto('/feeding');
    await page.waitForLoadState('networkidle');
    await capture(page, testInfo, 'phase-0/navigation', 'repas-par-animal');
    await expectNoHorizontalOverflow(page);

    await page.goto('/content/pets');
    await page.waitForLoadState('networkidle');
    await capture(page, testInfo, 'phase-0/animaux', 'liste');
    await expectNoHorizontalOverflow(page);

    await page.goto('/content/pets/create');
    await page.waitForLoadState('networkidle');
    await capture(page, testInfo, 'phase-0/animaux', 'formulaire');
    await expectNoHorizontalOverflow(page);
  });
});
