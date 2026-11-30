import { test, expect } from '@playwright/test';
import { api, capture, expectNoHorizontalOverflow, openAs, resetDemo } from '../support/demo';
import { fakeMicrophone, petId } from '../frp-25/support';
import { addPet, dictateFromTab, menu, menuLine, openMenuTab } from './support';

const FOLDER = 'fiche-menu';

test.describe("Fiche d'un animal, onglet Alimentation : captures", () => {
  test.beforeEach(() => resetDemo());

  test('avec menu, menu suspendu, sans menu', async ({ page }, testInfo) => {
    const zorro = await addPet('Zorro');
    const marley = await petId('camille', 'Marley');
    const center = (testId: string) =>
      page.getByTestId(testId).last().evaluate((element) => element.scrollIntoView({ block: 'center' }));
    const shot = async (name: string, fromTop = true) => {
      if (fromTop) await page.evaluate(() => window.scrollTo(0, 0));
      await expectNoHorizontalOverflow(page);
      await capture(page, testInfo, FOLDER, name);
    };
    await fakeMicrophone(page);

    await openAs(page, 'camille', '/content/pets');
    await openMenuTab(page, marley);
    await expect(page.getByTestId('pet-menu-line')).toHaveCount(1);
    await shot('1-avec-menu');

    await menuLine(page, 'patee').getByTestId('pet-menu-edit').click();
    await expect(page.getByTestId('line-editor')).toBeVisible();
    await shot('2-modifier-le-menu');
    await page.getByTestId('editor-suspend').click();
    await expect(menuLine(page, 'patee')).toHaveAttribute('data-active', 'false');
    await page.getByRole('button', { name: 'Fermer le message' }).click();
    await shot('3-menu-suspendu');

    const lewis = await petId('camille', 'Lewis');
    expect(
      (await api('camille', 'PUT', '/feeding/menus', {
        pet_ids: [lewis],
        meal_slots: ['evening'],
        food_type: 'Croquettes',
        quantity: 60,
        notes: 'Dans le garage, séparé des autres',
      })).status,
    ).toBe(200);
    await openMenuTab(page, lewis);
    await expect(page.getByTestId('pet-menu-line')).toHaveCount(2);
    await menuLine(page, 'patee').getByTestId('pet-menu-edit').click();
    await page.getByTestId('editor-suspend').click();
    await expect(menuLine(page, 'patee')).toHaveAttribute('data-active', 'false');
    await page.getByRole('button', { name: 'Fermer le message' }).click();
    await shot('4-un-menu-en-service-un-menu-suspendu');
    await center('pet-menu-resume');
    await shot('4-un-menu-en-service-un-menu-suspendu-suite', false);

    await openMenuTab(page, zorro);
    await expect(page.getByTestId('pet-menu-empty')).toBeVisible();
    await shot('5-sans-menu');

    await page.getByTestId('pet-menu-create').click();
    await expect(page.getByTestId('line-editor')).toBeVisible();
    await shot('6-creer-son-menu');
    await page.keyboard.press('Escape');

    await dictateFromTab(page, 'Zorro mange 120 grammes de croquettes le matin');
    await shot('7-dicter-son-menu');
    await page.getByTestId('voice-confirm').click();
    await expect(page.getByTestId('voice-outcome')).toHaveAttribute('data-tone', 'ok');
    await page.getByTestId('voice-close').click();
    await expect(menuLine(page, 'croquettes').getByTestId('pet-menu-quantity')).toHaveText(/^120\sg$/);
    await expect(menu(page)).toBeVisible();
    await shot('8-menu-dicte-dans-la-fiche');

    await page.getByTestId('pet-menu-sheet-link').click();
    await page.getByTestId('slot-morning').click();
    await page.locator('[data-testid^="line-"][data-label="Zorro"]').scrollIntoViewIfNeeded();
    await shot('9-le-meme-menu-sur-la-feuille', false);
  });
});
