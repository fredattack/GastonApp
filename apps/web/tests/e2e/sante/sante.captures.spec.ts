import { test, expect } from '@playwright/test';
import { capture, expectNoHorizontalOverflow, openAs, resetDemo } from '../support/demo';
import { openHealth, seedHealth } from './support';

const FOLDER = 'sante';

test.describe('Captures : page Santé', () => {
  test.beforeEach(async () => {
    resetDemo();
    await seedHealth();
  });

  test('aujourd\'hui et par animal', async ({ page }, testInfo) => {
    await openAs(page, 'camille', '/sante');
    await openHealth(page);
    await expect(page.getByTestId('weight-Mina')).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await capture(page, testInfo, FOLDER, '1-aujourdhui');
    await page.getByTestId('health-unfinished').scrollIntoViewIfNeeded();
    await page.getByTestId('health-page').evaluate((element) => element.scrollBy(0, element.clientHeight / 3));
    await capture(page, testInfo, FOLDER, '2-aujourdhui-milieu');
    await page.getByTestId('health-weights').scrollIntoViewIfNeeded();
    await capture(page, testInfo, FOLDER, '3-aujourdhui-bas');

    await page.getByTestId('health-tab-pet').click();
    await page.getByTestId('health-pet-Mina').click();
    await expect(page.getByTestId('treatment-Semintra')).toBeVisible();
    await expect(page.getByTestId('treatment-Cortivet')).toHaveCount(0);
    await expectNoHorizontalOverflow(page);
    await capture(page, testInfo, FOLDER, '4-par-animal-mina');
  });
});
