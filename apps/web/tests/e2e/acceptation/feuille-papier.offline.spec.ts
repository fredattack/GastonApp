import { test, expect } from '@playwright/test';
import { api, line, openAs, resetDemo, sheetReady } from '../support/demo';

test.describe('Acceptation : sans réseau', () => {
  test.beforeEach(() => resetDemo());

  test('A12 : cocher trois repas sans réseau dans la remise, tout part au retour du réseau, sans doublon', async ({ page, context }) => {
    await openAs(page, 'alex', '/');
    await sheetReady(page);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await sheetReady(page);

    await context.setOffline(true);
    for (const label of ['Marley', 'Pablo', 'Lewis']) {
      await line(page, label).getByTestId('line-check').click();
      await expect(line(page, label).getByTestId('line-check')).toHaveAttribute('aria-pressed', 'true');
    }
    await expect(page.getByTestId('sheet-offline')).toContainText('3 changements en attente d\'envoi');
    await expect(line(page, 'Marley').getByTestId('line-done')).toContainText('en attente d\'envoi');

    // Même en rouvrant l'application sans réseau, les coches sont toujours là.
    await page.reload();
    await sheetReady(page);
    await expect(page.locator('[data-testid="line-check"][aria-pressed="true"]')).toHaveCount(3);

    await context.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect(page.getByTestId('sheet-offline')).toHaveCount(0);
    await expect(line(page, 'Marley').getByTestId('line-done')).toContainText(/Alex, \d{1,2}\sh\s\d{2}/);

    const sheet = await api<{ lines: Array<{ label: string; meals: Array<{ check: { by: string } | null }> }> }>('camille', 'GET', '/sheet');
    const checked = sheet.body.lines.filter((item) => item.meals.some((meal) => meal.check));
    expect(checked.map((item) => item.label).sort()).toEqual(['Lewis', 'Marley', 'Pablo']);
    expect(sheet.body.lines.flatMap((item) => item.meals).filter((meal) => meal.check)).toHaveLength(3);
  });
});
