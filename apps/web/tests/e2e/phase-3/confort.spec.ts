import { test, expect, Page } from '@playwright/test';
import {
  api,
  expectNoHorizontalOverflow,
  houseDay,
  legibilityProblems,
  line,
  lineOf,
  markMeal,
  markWholeDay,
  openAs,
  resetDemo,
  sheetOf,
  sheetReady,
  shownSlot,
  watchForCrashes,
} from '../support/demo';

test.describe('Phase 3 : confort', () => {
  test.beforeEach(() => resetDemo());

  test('mode mur : plein écran pour tablette, tout tient sans défiler, lisible de loin, à jour seul', async ({ browser }) => {
    test.setTimeout(90_000);
    const wall = await (await browser.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true })).newPage();
    const problems = watchForCrashes(wall);
    await openAs(wall, 'camille', '/plus');
    await wall.getByTestId('plus-mur').click();
    await expect(wall.getByTestId('wall-page')).toHaveAttribute('data-status', 'ready');

    // Aucune navigation, tout tient à l'écran.
    await expect(wall.getByTestId('app-nav')).toHaveCount(0);
    await expect(wall.locator('[data-testid^="wall-line-"]')).toHaveCount(7);
    const scroll = await wall.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    expect(scroll).toBeLessThanOrEqual(1);
    await expect(wall.getByTestId('wall-total-croquettes')).toHaveText('croquettes 1180 g');
    await expect(wall.getByTestId('wall-total-patee')).toHaveText('pâtée 600 g');
    await expect(wall.getByTestId('wall-totals')).toBeInViewport({ ratio: 1 });

    // Lisible à trois mètres : le texte des lignes fait au moins 36 px sur une tablette.
    const size = await wall.locator('[data-testid="wall-ration"]').first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(size).toBeGreaterThanOrEqual(36);
    await expectNoHorizontalOverflow(wall);

    // Se met à jour seul : une coche faite ailleurs apparaît sans rien toucher.
    const slot = shownSlot(await sheetOf('alex'));
    await markMeal('alex', 'Marley', slot);
    await markMeal('alex', 'Pepper & Salt', slot);
    await expect(wall.locator('[data-label="Pepper & Salt"]').getByTestId('wall-check')).toHaveAttribute('aria-pressed', 'true', { timeout: 30_000 });
    await expect(wall.locator('[data-label="Pepper & Salt"]').getByTestId('wall-done')).toContainText('Alex');
    await expect(wall.locator('[data-label="Marley"]').getByTestId('wall-check')).toHaveAttribute('aria-pressed', 'true');

    // Les coches se font au doigt.
    await wall.locator('[data-label="Pablo"]').getByTestId('wall-check').click();
    await expect(wall.locator('[data-label="Pablo"]').getByTestId('wall-check')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => lineOf(await sheetOf('alex'), 'Pablo').meals.find((meal) => meal.slot === slot)?.check?.by).toBe('Camille');

    await wall.getByTestId('wall-exit').click();
    await sheetReady(wall);
    expect(problems).toEqual([]);
  });

  test('historique des 30 derniers jours et estimation des réserves', async ({ page }) => {
    const day = houseDay;
    await markWholeDay('alex', day(1));
    await markMeal('camille', 'Pepper & Salt', 'morning');

    await openAs(page, 'camille', '/plus');
    await page.getByTestId('plus-historique').click();
    await expect(page.getByTestId('history-days').locator('li')).toHaveCount(30);
    await expect(page.getByTestId(`history-${day(0)}`)).toHaveAttribute('data-status', 'partial');
    await expect(page.getByTestId(`history-${day(0)}`)).toContainText('Donné en partie : 2 repas sur 22, par Camille');
    await expect(page.getByTestId(`history-${day(1)}`)).toContainText('Tout a été donné : 22 repas sur 22, par Alex');
    await expect(page.getByTestId(`history-${day(2)}`)).toContainText('Rien de coché');
    expect(await legibilityProblems(page)).toEqual([]);

    await page.goto('/plus');
    await page.getByTestId('plus-reserves').click();
    const dur = page.getByTestId('stock-croquettes');
    await expect(dur).toContainText('Croquettes');
    await expect(page.getByTestId('stock-patee')).toContainText('600 g par jour');
    await expect(dur).toContainText('1180 g par jour');
    await expect(dur.getByTestId('stock-unknown')).toHaveText('Réserve pas encore notée.');
    await dur.getByTestId('stock-save').click();
    await expect(page.getByTestId('stock-error')).toContainText('Indiquez ce qu\'il reste, en kilos');
    await dur.getByTestId('stock-input').fill('12,5');
    await dur.getByTestId('stock-save').click();
    await expect(dur.getByTestId('stock-estimate')).toContainText('Il reste environ 10 jours');
    await expect(dur.getByTestId('stock-estimate')).toContainText(/environ 12,5\skg, noté aujourd'hui/);

    const pablo = lineOf(await sheetOf('camille'), 'Pablo');
    await api('camille', 'PUT', '/feeding/menus', { pet_ids: pablo.pet_ids, meal_slots: ['morning', 'evening'], replaces: pablo.schedule_ids, group_quantity: 200 });
    await page.reload();
    await expect(page.getByTestId('stock-croquettes')).toContainText('780 g par jour');
    await expect(page.getByTestId('stock-croquettes').getByTestId('stock-estimate')).toContainText('Il reste environ 16 jours');
    expect(await legibilityProblems(page)).toEqual([]);
  });

  test('assistant : « Confirmer » envoie la confirmation, et seulement à ce moment', async ({ page }) => {
    const bodies: Array<{ confirmed?: boolean }> = [];
    await page.route('**/api/v1-0-0/ai', async (route) => {
      const body = route.request().postDataJSON();
      bodies.push(body);
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(body.confirmed
          ? { status: 'executed', requestType: 'updateFeedingSchedule', message: 'La ration de Pablo est passée à 380 g.', conversationResponse: 'La ration de Pablo est passée à 380 g.', result: {} }
          : { status: 'needs_confirmation', requestType: 'updateFeedingSchedule', message: 'Cette demande modifie une ration. Confirmes-tu ?', conversationResponse: 'Cette demande modifie une ration. Confirmes-tu ?', result: {} }),
      });
    });
    await openAs(page, 'camille', '/ai-assistant');
    const input = page.locator('textarea').first();
    await input.fill('Pablo passe à 380 g le matin');
    await input.press('Enter');
    await expect(page.getByTestId('ai-confirm')).toBeVisible();
    expect(bodies.map((body) => !!body.confirmed)).toEqual([false]);

    await page.getByTestId('ai-confirm').click();
    await expect(page.getByTestId('ai-outcome')).toHaveText('La ration de Pablo est passée à 380 g.');
    expect(bodies.map((body) => !!body.confirmed)).toEqual([false, true]);
  });

  test('assistant : une modification de ration attend une confirmation, et le plafond du jour est annoncé', async ({ page }) => {
    // Le modèle n'est jamais appelé : les réponses de l'API sont celles que l'API renvoie dans ces deux cas
    // (prouvés côté API par AiSafeguardsTest), rejouées ici pour vérifier ce que la personne voit à l'écran.
    let calls = 0;
    await page.route('**/api/v1-0-0/ai', async (route) => {
      calls += 1;
      const body = route.request().postDataJSON();
      if (calls === 1) {
        expect(body.confirmed).toBeFalsy();
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            status: 'needs_confirmation',
            requestType: 'updateFeedingSchedule',
            message: 'Cette demande modifie une ration : Pablo, repas du matin : 400 g → 380 g. Confirmes-tu ?',
            conversationResponse: 'Cette demande modifie une ration : Pablo, repas du matin : 400 g → 380 g. Confirmes-tu ?',
            emotionalTone: 'neutral',
            result: {},
          }),
        });
      } else {
        await route.fulfill({
          status: 429,
          contentType: 'application/json',
          body: JSON.stringify({
            status: 'failed',
            failureReason: 'daily_cost_cap_reached',
            message: 'Le plafond d\'utilisation de l\'assistant est atteint pour aujourd\'hui. Il sera de nouveau disponible demain.',
          }),
        });
      }
    });

    await openAs(page, 'camille', '/ai-assistant');
    const input = page.locator('textarea').first();
    await input.fill('Pablo passe à 380 g le matin');
    await input.press('Enter');
    await expect(page.getByText('Cette demande modifie une ration : Pablo, repas du matin : 400 g → 380 g. Confirmes-tu ?').first()).toBeVisible();

    // Rien n'a changé sur la feuille tant que la personne n'a pas confirmé.
    expect(lineOf(await sheetOf('camille'), 'Pablo').quantity_per_meal).toBe(400);

    // « Ne rien changer » : aucun appel de confirmation ne part.
    await expect(page.getByTestId('ai-confirm')).toBeVisible();
    await page.getByTestId('ai-cancel').click();
    await expect(page.getByTestId('ai-outcome')).toHaveText('Rien n\'a été modifié.');
    expect(calls).toBe(1);

    await input.fill('Et Marley ?');
    await input.press('Enter');
    await expect(page.getByText(/plafond d'utilisation de l'assistant est atteint/).first()).toBeVisible();
  });
});
