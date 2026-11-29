import { test, expect } from '@playwright/test';
import { api, line, lineOf, openAs, resetDemo, sheetOf, sheetReady, totalOf } from '../support/demo';

test.describe('Phase 2 : coches et modifications sans réseau', () => {
  test.beforeEach(() => resetDemo());

  test('une quantité changée sans réseau reste « en attente », même l\'application rouverte, puis part une seule fois au retour du réseau', async ({ page, context }) => {
    await openAs(page, 'camille', '/');
    await sheetReady(page);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await sheetReady(page);

    await page.getByTestId('slot-morning').click();
    await context.setOffline(true);
    await line(page, 'Pablo').getByTestId('line-quantity').click();
    await page.getByTestId('pad-step--10').click();
    await page.getByTestId('pad-save').click();
    await line(page, 'Athos').getByTestId('line-check').click();

    await expect(line(page, 'Pablo').getByTestId('line-quantity')).toContainText('2 × 390 g');
    await expect(line(page, 'Pablo').getByTestId('line-waiting')).toHaveText('en attente');
    await expect(page.getByTestId('total-croquettes')).toHaveText('1160 g');
    await expect(page.getByTestId('sheet-offline')).toContainText('2 changements en attente d\'envoi');

    // Rien n'est encore arrivé au serveur.
    expect(totalOf(await sheetOf('alex'), 'croquettes')).toBe(1180);

    // L'application fermée puis rouverte sans réseau garde les deux gestes en attente.
    await page.reload();
    await sheetReady(page);
    await expect(line(page, 'Pablo').getByTestId('line-quantity')).toContainText('2 × 390 g');
    await expect(page.getByTestId('sheet-offline')).toContainText('2 changements en attente d\'envoi');

    await context.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect(page.getByTestId('sheet-offline')).toHaveCount(0);
    await expect(line(page, 'Pablo').getByTestId('line-waiting')).toHaveCount(0);

    const after = await sheetOf('alex');
    expect(totalOf(after, 'croquettes')).toBe(1160);
    const pablo = lineOf(after, 'Pablo');
    expect(pablo.meals.map((meal) => meal.quantity)).toEqual([390, 390]);

    // Une seule modification par menu (matin, soir), et une seule coche : rien n'est parti deux fois.
    const query = pablo.schedule_ids.map((id) => `schedule_ids[]=${id}`).join('&');
    const changes = await api<{ changes: Array<{ field: string; meal_slot: string; new_value: string }> }>('alex', 'GET', `/feeding/schedules/changes?${query}`);
    const quantities = changes.body.changes.filter((change) => change.field === 'quantity');
    expect(quantities.map((change) => change.meal_slot).sort()).toEqual(['evening', 'morning']);
    const checked = after.lines.flatMap((item) => item.meals.filter((meal) => meal.check).map((meal) => `${item.label} ${meal.slot} ${meal.done}/${meal.total}`));
    expect(checked).toEqual(['Athos morning 1/1']);
  });
});
