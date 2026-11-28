import { test, expect, Page } from '@playwright/test';
import {
  api,
  expectNoHorizontalOverflow,
  legibilityProblems,
  line,
  openAs,
  resetDemo,
  sheetReady,
  watchForCrashes,
} from '../support/demo';

const createSitterLink = async (page: Page, options: { canCheck?: boolean; instructions?: string } = {}): Promise<string> => {
  await openAs(page, 'camille', '/plus');
  await page.getByTestId('plus-vacances').click();
  await page.getByTestId('sitter-label').fill('La voisine');
  if (options.instructions) await page.getByTestId('sitter-new-instructions').fill(options.instructions);
  if (options.canCheck) await page.getByTestId('sitter-new-can-check').click();
  await page.getByTestId('sitter-create').click();
  await expect(page.getByTestId('vacation-message')).toContainText('Le lien pour La voisine est prêt');
  return (await page.getByTestId('sitter-url').first().innerText()).trim();
};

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
    await expect(wall.getByTestId('wall-totals')).toContainText('dur 1180 g');
    await expect(wall.getByTestId('wall-totals')).toBeInViewport({ ratio: 1 });

    // Lisible à trois mètres : le texte des lignes fait au moins 36 px sur une tablette.
    const size = await wall.locator('[data-testid="wall-ration"]').first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(size).toBeGreaterThanOrEqual(36);
    await expectNoHorizontalOverflow(wall);

    // Se met à jour seul : une coche faite ailleurs apparaît sans rien toucher.
    const sheet = await api<{ lines: Array<{ id: number; label: string }> }>('alex', 'GET', '/sheet');
    await api('alex', 'POST', '/sheet/checks', { line_id: sheet.body.lines.find((item) => item.label === 'Marley')!.id, meal: 1 });
    await api('alex', 'POST', '/sheet/checks', { line_id: sheet.body.lines.find((item) => item.label === 'Lewis')!.id, meal: 1 });
    await expect(wall.locator('[data-label="Lewis"]').getByTestId('wall-check')).toHaveAttribute('aria-pressed', 'true', { timeout: 30_000 });
    await expect(wall.locator('[data-label="Lewis"]').getByTestId('wall-done')).toContainText('Alex');

    // Les coches se font au doigt.
    await wall.locator('[data-label="Athos"]').getByTestId('wall-check').click();
    await expect(wall.locator('[data-label="Athos"]').getByTestId('wall-check')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => {
      const fresh = await api<{ lines: Array<{ label: string; meals: Array<{ check: { by: string } | null }> }> }>('alex', 'GET', '/sheet');
      return fresh.body.lines.find((item) => item.label === 'Athos')?.meals[0].check?.by;
    }).toBe('Camille');

    await wall.getByTestId('wall-exit').click();
    await sheetReady(wall);
    expect(problems).toEqual([]);
  });

  test('lien de lecture pour un gardien : sans compte, lecture seule par défaut, révocable', async ({ browser }) => {
    const camille = await (await browser.newContext()).newPage();
    const url = await createSitterLink(camille, { instructions: 'Pablo mange à part.\nLes croquettes sont dans le cellier.' });
    expect(url).toMatch(/\/gardien\/[A-Za-z0-9]{64}$/);

    const sitter = await (await browser.newContext()).newPage();
    const problems = watchForCrashes(sitter);
    const start = Date.now();
    await sitter.goto(url);
    await expect(sitter.getByTestId('sitter-title')).toHaveText('La feuille de « Foyer de démonstration »');
    expect(Date.now() - start).toBeLessThan(15_000);
    await expect(sitter.locator('[data-testid^="sitter-line-"]')).toHaveCount(7);
    await expect(sitter.locator('[data-label="Marley"]')).toContainText('Matin : 220 g');
    await expect(sitter.locator('[data-label="Marley"]')).toContainText('Soir : 220 g');
    await expect(sitter.locator('[data-label="Marley"]')).toContainText('pâtée (mou)');
    await expect(sitter.getByTestId('sitter-notes')).toContainText('Pablo mange à part.');
    await expect(sitter.getByTestId('total-dur')).toHaveText('1180 g');

    // Lecture seule par défaut : aucune coche possible, aucune navigation vers le reste.
    await expect(sitter.getByTestId('sitter-check')).toHaveCount(0);
    await expect(sitter.getByTestId('sitter-readonly')).toBeVisible();
    await expect(sitter.getByTestId('app-nav')).toHaveCount(0);
    expect(await legibilityProblems(sitter)).toEqual([]);
    await expectNoHorizontalOverflow(sitter);
    expect(problems).toEqual([]);

    // Révocable : le lien cesse de marcher tout de suite.
    await camille.getByTestId('sitter-revoke').click();
    await expect(camille.getByTestId('vacation-message')).toContainText('est coupé');
    await sitter.reload();
    await expect(sitter.getByTestId('sitter-invalid')).toContainText('Ce lien n\'est plus valable');
  });

  test('mode vacances : consignes pour le gardien, ses coches visibles à distance par le foyer', async ({ browser }) => {
    test.setTimeout(90_000);
    const camille = await (await browser.newContext()).newPage();
    const url = await createSitterLink(camille, { canCheck: true, instructions: 'Clé sous le pot bleu.' });

    // Camille corrige une consigne après coup.
    await camille.getByTestId('sitter-instructions').fill('Clé sous le pot bleu. Rentrer les chats le soir.');
    await camille.getByTestId('sitter-instructions').blur();
    await expect(camille.getByTestId('vacation-message')).toHaveText('Enregistré.');

    const sitter = await (await browser.newContext()).newPage();
    await sitter.goto(url);
    await expect(sitter.getByTestId('sitter-notes')).toContainText('Rentrer les chats le soir.');
    await sitter.locator('[data-label="Marley"]').getByTestId('sitter-check').first().click();
    await expect(sitter.locator('[data-label="Marley"]').getByTestId('sitter-done')).toContainText('Donné par La voisine');

    // À distance, le foyer voit la coche du gardien sur sa feuille.
    const alex = await (await browser.newContext()).newPage();
    await openAs(alex, 'alex', '/');
    await sheetReady(alex);
    await alex.getByTestId('slot-matin').click();
    await expect(line(alex, 'Marley').getByTestId('line-done')).toContainText('La voisine');

    // Le foyer retire le droit de cocher : le gardien repasse en lecture seule.
    await camille.getByTestId('sitter-can-check').click();
    await expect(camille.getByTestId('vacation-message')).toHaveText('Enregistré.');
    await sitter.reload();
    await expect(sitter.getByTestId('sitter-title')).toBeVisible();
    await expect(sitter.getByTestId('sitter-check')).toHaveCount(0);
  });

  test('historique des 30 derniers jours et estimation des réserves', async ({ page }) => {
    const day = (back: number) => new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Brussels' }).format(new Date(Date.now() - back * 24 * 3600 * 1000));
    const sheet = await api<{ lines: Array<{ id: number; meals_per_day: number }> }>('alex', 'GET', '/sheet');
    for (const item of sheet.body.lines) {
      for (let meal = 1; meal <= item.meals_per_day; meal += 1) {
        await api('alex', 'POST', '/sheet/checks', { line_id: item.id, meal, date: day(1) });
      }
    }
    await api('camille', 'POST', '/sheet/checks', { line_id: sheet.body.lines[0].id, meal: 1 });

    await openAs(page, 'camille', '/plus');
    await page.getByTestId('plus-historique').click();
    await expect(page.getByTestId('history-days').locator('li')).toHaveCount(30);
    await expect(page.getByTestId(`history-${day(0)}`)).toHaveAttribute('data-status', 'partial');
    await expect(page.getByTestId(`history-${day(0)}`)).toContainText('Donné en partie : 1 repas sur 11, par Camille');
    await expect(page.getByTestId(`history-${day(1)}`)).toContainText('Tout a été donné : 11 repas sur 11, par Alex');
    await expect(page.getByTestId(`history-${day(2)}`)).toContainText('Rien de coché');
    expect(await legibilityProblems(page)).toEqual([]);

    await page.goto('/plus');
    await page.getByTestId('plus-reserves').click();
    const dur = page.getByTestId('stock-dur');
    await expect(dur).toContainText('1180 g par jour');
    await expect(dur.getByTestId('stock-unknown')).toHaveText('Réserve pas encore notée.');
    await dur.getByTestId('stock-save').click();
    await expect(page.getByTestId('stock-error')).toContainText('Indiquez ce qu\'il reste, en kilos');
    await dur.getByTestId('stock-input').fill('12,5');
    await dur.getByTestId('stock-save').click();
    await expect(dur.getByTestId('stock-estimate')).toContainText('Il reste environ 10 jours');
    await expect(dur.getByTestId('stock-estimate')).toContainText(/environ 12,5\skg, noté aujourd'hui/);

    // L'estimation suit la feuille : si Pablo mange moins, les réserves durent plus longtemps.
    const pablo = (await api<{ lines: Array<{ id: number; label: string }> }>('camille', 'GET', '/sheet')).body.lines.find((item) => item.label === 'Pablo')!;
    await api('camille', 'PATCH', `/sheet/lines/${pablo.id}`, { quantity_per_meal: 200 });
    await page.reload();
    await expect(page.getByTestId('stock-dur').getByTestId('stock-estimate')).toContainText('Il reste environ 16 jours');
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
    const sheet = await api<{ lines: Array<{ label: string; quantity_per_meal: number }> }>('camille', 'GET', '/sheet');
    expect(sheet.body.lines.find((item) => item.label === 'Pablo')?.quantity_per_meal).toBe(400);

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
