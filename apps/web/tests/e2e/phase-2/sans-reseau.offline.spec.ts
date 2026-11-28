import { test, expect } from '@playwright/test';
import { api, line, openAs, resetDemo, sheetReady } from '../support/demo';

test.describe('Phase 2 : coches et modifications sans réseau', () => {
  test.beforeEach(() => resetDemo());

  test('une quantité changée sans réseau reste « en attente », puis part une seule fois au retour du réseau', async ({ page, context }) => {
    await openAs(page, 'camille', '/');
    await sheetReady(page);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await sheetReady(page);

    await context.setOffline(true);
    await line(page, 'Pablo').getByTestId('line-quantity').click();
    await page.getByTestId('pad-step--10').click();
    await page.getByTestId('pad-save').click();
    await line(page, 'Athos').getByTestId('line-check').click();

    await expect(line(page, 'Pablo').getByTestId('line-quantity')).toContainText('2 × 390 g');
    await expect(line(page, 'Pablo').getByTestId('line-waiting')).toHaveText('en attente');
    await expect(page.getByTestId('total-dur')).toHaveText('1160 g');
    await expect(page.getByTestId('sheet-offline')).toContainText('2 changements en attente d\'envoi');

    // Rien n'est encore arrivé au serveur.
    const before = await api<{ totals: { dur: number } }>('alex', 'GET', '/sheet');
    expect(before.body.totals.dur).toBe(1180);

    await context.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect(page.getByTestId('sheet-offline')).toHaveCount(0);
    await expect(line(page, 'Pablo').getByTestId('line-waiting')).toHaveCount(0);

    const after = await api<{ totals: { dur: number }; lines: Array<{ id: number; label: string; meals: Array<{ check: unknown }> }> }>('alex', 'GET', '/sheet');
    expect(after.body.totals.dur).toBe(1160);
    const pablo = after.body.lines.find((item) => item.label === 'Pablo')!;
    const changes = await api<{ changes: Array<{ field: string }> }>('alex', 'GET', `/sheet/lines/${pablo.id}/changes`);
    expect(changes.body.changes.filter((change) => change.field === 'quantity_per_meal')).toHaveLength(1);
    expect(after.body.lines.flatMap((item) => item.meals).filter((meal) => meal.check)).toHaveLength(1);
  });
});
