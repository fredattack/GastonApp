import { test, expect } from '@playwright/test';
import { resetDemo, sheetReady, openAs, watchForCrashes } from '../support/demo';
import { foodsOf, openCalculator, result, stockOf } from '../calcul-boites/support';
import { askAssistant, cell, FRED_SAID } from './support';

test.describe("HDD-189 : l'assistant répond « qu'est-ce que je dois sortir aujourd'hui ? »", () => {
  test.beforeEach(() => resetDemo());

  test("la phrase de Fred : boudins à sortir par aliment, calculés sur les menus ; tailles et restes gardés après confirmation, et l'écran des repas reprend le même calcul", async ({ page }) => {
    const crashes = watchForCrashes(page);
    await askAssistant(page, FRED_SAID);

    await expect(page.getByTestId('assistant-opening-croquettes')).toContainText('Croquettes (dur)');
    await expect(cell(page, 'need', 'croquettes')).toHaveText('1180 g');
    await expect(cell(page, 'opened', 'croquettes')).toHaveText('40 g');
    await expect(cell(page, 'take', 'croquettes')).toHaveText('2 boudins de 800 g');
    await expect(cell(page, 'rest', 'croquettes')).toHaveText('460 g');
    await expect(page.getByTestId('assistant-opening-patee')).toContainText('Pâtée (mou)');
    await expect(cell(page, 'need', 'patee')).toHaveText('600 g');
    await expect(cell(page, 'opened', 'patee')).toHaveText('910 g');
    await expect(cell(page, 'take', 'patee')).toHaveText('Rien à ouvrir');
    await expect(cell(page, 'rest', 'patee')).toHaveText('310 g');
    await expect(page.getByText('Pour la journée, sors 2 boudins de 800 g de croquettes. Rien à ouvrir en pâtée : le reste ouvert suffit.', { exact: false })).toBeVisible();
    await expect(page.getByText("Rien n'a été noté")).toHaveCount(0);

    expect((await foodsOf('camille')).croquettes.packages).toBeNull();
    await page.getByTestId('ai-confirm').click();
    await expect(page.getByTestId('assistant-opening-saved')).toBeVisible();

    const foods = await foodsOf('alex');
    expect(foods.croquettes.packages).toEqual({ label: 'boudin', sizes: [800] });
    expect(foods.patee.packages).toEqual({ label: 'boudin', sizes: [1000] });
    const stock = await stockOf('alex');
    expect(stock.croquettes.opened?.quantity).toBe(460);
    expect(stock.patee.opened?.quantity).toBe(310);

    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    await openCalculator(page);
    await page.getByTestId('box-scope-day').click();
    await expect(page.getByTestId('box-opened-croquettes')).toHaveValue('460');
    await expect(page.getByTestId('box-need-croquettes')).toHaveText('1180 g');
    await expect(result(page, 'croquettes')).toContainText('Sortir 1 boudin de 800 g');
    await expect(result(page, 'croquettes')).toContainText('Restera 80 g après ces repas');
    await expect(result(page, 'patee')).toContainText('Sortir 1 boudin de 1 kg');
    await expect(result(page, 'patee')).toContainText('Restera 710 g après ces repas');

    expect(crashes).toEqual([]);
  });

  test('sans rien dire de neuf, la réponse vient tout de suite, sans confirmation, avec ce qui est gardé', async ({ page }) => {
    await askAssistant(page, FRED_SAID);
    await page.getByTestId('ai-confirm').click();
    await expect(page.getByTestId('assistant-opening-saved')).toBeVisible();

    await askAssistant(page, "qu'est-ce que je dois sortir ce soir ?");
    await expect(page.getByTestId('ai-confirm')).toHaveCount(0);
    await expect(cell(page, 'opened', 'croquettes').last()).toHaveText('460 g');
    await expect(cell(page, 'take', 'croquettes').last()).not.toHaveText('');
    await expect(page.getByText('Pour le soir', { exact: false }).last()).toBeVisible();
  });
});
