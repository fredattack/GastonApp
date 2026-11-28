import { test, expect } from '@playwright/test';
import { api, capture, expectNoHorizontalOverflow, legibilityProblems, openAs, resetDemo } from '../support/demo';

test.describe('Phase 3 : captures', () => {
  test.beforeEach(() => resetDemo());

  test('le mode mur', async ({ page, browser }, testInfo) => {
    const sheet = await api<{ lines: Array<{ id: number; label: string }> }>('alex', 'GET', '/sheet');
    for (const label of ['Pepper & Salt', 'Marley', 'Lewis']) {
      await api('alex', 'POST', '/sheet/checks', { line_id: sheet.body.lines.find((item) => item.label === label)!.id, meal: 1 });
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

  test('gardien et vacances', async ({ page, browser }, testInfo) => {
    const viewport = page.viewportSize()!;
    await openAs(page, 'camille', '/vacances');
    await expect(page.getByTestId('sitter-form')).toBeVisible();
    await capture(page, testInfo, 'phase-3/gardien', '1-preparer-un-lien');
    expect(await legibilityProblems(page)).toEqual([]);

    await page.getByTestId('sitter-label').fill('La voisine');
    await page.getByTestId('sitter-new-instructions').fill('Pablo mange à part, dans la cuisine.\nLes croquettes sont dans le cellier.\nEn cas de souci, appeler Camille.');
    await page.getByTestId('sitter-new-can-check').click();
    await page.getByTestId('sitter-create').click();
    await expect(page.getByTestId('sitter-url')).toBeVisible();
    await capture(page, testInfo, 'phase-3/gardien', '2-lien-pret-avec-consignes', true);
    await expectNoHorizontalOverflow(page);
    const url = (await page.getByTestId('sitter-url').first().innerText()).trim();

    const sitter = await (await browser.newContext({ viewport })).newPage();
    await sitter.goto(url);
    await expect(sitter.getByTestId('sitter-title')).toBeVisible();
    await sitter.locator('[data-label="Marley"]').getByTestId('sitter-check').first().click();
    await expect(sitter.getByTestId('sitter-done')).toBeVisible();
    await capture(sitter, testInfo, 'phase-3/gardien', '3-ce-que-voit-le-gardien');
    await capture(sitter, testInfo, 'phase-3/gardien', '4-ce-que-voit-le-gardien-page-entiere', true);
    await expectNoHorizontalOverflow(sitter);
    expect(await legibilityProblems(sitter)).toEqual([]);

    await page.goto('/');
    await page.getByTestId('slot-matin').click();
    await expect(page.locator('[data-label="Marley"]').getByTestId('line-done')).toContainText('La voisine');
    await capture(page, testInfo, 'phase-3/gardien', '5-coche-du-gardien-vue-par-le-foyer');

    await page.goto('/vacances');
    await page.getByTestId('sitter-revoke').click();
    await sitter.reload();
    await expect(sitter.getByTestId('sitter-invalid')).toBeVisible();
    await capture(sitter, testInfo, 'phase-3/gardien', '6-lien-coupe');
  });

  test('historique et réserves', async ({ page }, testInfo) => {
    const day = (back: number) => new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Brussels' }).format(new Date(Date.now() - back * 24 * 3600 * 1000));
    const sheet = await api<{ lines: Array<{ id: number; meals_per_day: number }> }>('alex', 'GET', '/sheet');
    for (const item of sheet.body.lines) {
      for (let meal = 1; meal <= item.meals_per_day; meal += 1) {
        await api('alex', 'POST', '/sheet/checks', { line_id: item.id, meal, date: day(1) });
      }
    }
    await api('camille', 'POST', '/sheet/checks', { line_id: sheet.body.lines[0].id, meal: 1 });
    await api('camille', 'PUT', '/sheet/stock', { food_type: 'dur', quantity: 12500 });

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
