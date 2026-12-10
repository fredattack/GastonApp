import { test, expect } from '@playwright/test';
import { api, capture, expectNoHorizontalOverflow, houseDay, legibilityProblems, markMeal, markWholeDay, openAs, resetDemo, sheetOf, shownSlot } from '../support/demo';

test.describe('Phase 3 : captures', () => {
  test.beforeEach(() => resetDemo());

  test('le mode mur', async ({ page, browser }, testInfo) => {
    const slot = shownSlot(await sheetOf('alex'));
    for (const label of ['Pepper & Salt', 'Marley', 'Pablo']) {
      await markMeal('alex', label, slot);
    }
    await openAs(page, 'camille', '/mur');
    await expect(page.getByTestId('wall-page')).toHaveAttribute('data-status', 'ready');
    await capture(page, testInfo, 'phase-3/mur', 'mur');
    await expectNoHorizontalOverflow(page);
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(1);

    // La tablette posée en paysage, cas d'usage principal du mode mur.
    if (page.viewportSize()!.width === 820) {
      const landscape = await (await browser.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true })).newPage();
      await openAs(landscape, 'camille', '/mur');
      await expect(landscape.getByTestId('wall-page')).toHaveAttribute('data-status', 'ready');
      await landscape.evaluate(() => document.fonts.ready);
      await landscape.screenshot({ path: '../../preuves/phase-3/mur/mur-tablette-paysage-1180.png', animations: 'disabled' });
    }
  });

  test('historique et réserves', async ({ page }, testInfo) => {
    await markWholeDay('alex', houseDay(1));
    await markMeal('camille', 'Pepper & Salt', 'morning');
    await api('camille', 'PUT', '/feeding/stock', { food_type: 'Croquettes', quantity: 12500 });

    await openAs(page, 'camille', '/historique');
    await expect(page.getByTestId('history-days')).toBeVisible();
    await capture(page, testInfo, 'phase-3/historique', 'trente-jours');
    await expectNoHorizontalOverflow(page);
    expect(await legibilityProblems(page)).toEqual([]);

    await page.goto('/reserves');
    await expect(page.getByTestId('stock-estimate')).toBeVisible();
    await capture(page, testInfo, 'phase-3/reserves', 'estimation', true);
    await expectNoHorizontalOverflow(page);
    expect(await legibilityProblems(page)).toEqual([]);

    await page.goto('/plus');
    await expect(page.getByTestId('plus-page')).toBeVisible();
    await capture(page, testInfo, 'phase-3/plus', 'plus', true);
    expect(await legibilityProblems(page)).toEqual([]);
  });

  test('assistant : confirmation d\'une ration et plafond', async ({ page }, testInfo) => {
    let calls = 0;
    await page.route('**/api/v1-0-0/ai', async (route) => {
      calls += 1;
      await route.fulfill(calls === 1
        ? { status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'needs_confirmation', requestType: 'updateFeedingSchedule', message: 'Cette demande modifie une ration : Pablo, repas du matin : 400 g → 380 g. Confirmes-tu ?', conversationResponse: 'Cette demande modifie une ration : Pablo, repas du matin : 400 g → 380 g. Confirmes-tu ?', emotionalTone: 'neutral', result: {} }) }
        : { status: 429, contentType: 'application/json', body: JSON.stringify({ status: 'failed', failureReason: 'daily_cost_cap_reached', message: 'Le plafond d\'utilisation de l\'assistant est atteint pour aujourd\'hui. Il sera de nouveau disponible demain.' }) });
    });
    await openAs(page, 'camille', '/ai-assistant');
    const input = page.locator('textarea').first();
    await input.fill('Pablo passe à 380 g le matin');
    await input.press('Enter');
    await expect(page.getByText(/Cette demande modifie une ration/).first()).toBeVisible();
    await expect(page.getByTestId('ai-confirm')).toBeVisible();
    await capture(page, testInfo, 'phase-3/assistant', '1-confirmation-demandee');
    await input.fill('Et Marley ?');
    await input.press('Enter');
    await expect(page.getByText(/plafond d'utilisation/).first()).toBeVisible();
    await capture(page, testInfo, 'phase-3/assistant', '2-plafond-du-jour-atteint');
  });
});
