import { test, expect } from '@playwright/test';
import {
  expectNoHorizontalOverflow,
  legibilityProblems,
  lineOf,
  openAs,
  resetDemo,
  sheetOf,
  watchForCrashes,
} from '../support/demo';
import { fakeMicrophone, petId, row, say } from '../frp-25/support';
import { addPet, dictateFromTab, menu, menuLine, openMenuTab, text } from './support';

test.describe("Fiche d'un animal : l'onglet Alimentation affiche son menu", () => {
  test.beforeEach(() => resetDemo());

  test('un menu dicté pour Zorro apparaît sur la feuille et dans son onglet Alimentation, avec la même quantité', async ({ page }) => {
    const problems = watchForCrashes(page);
    const zorro = await addPet('Zorro');
    await fakeMicrophone(page);
    await openAs(page, 'camille', '/repas');
    await expect(row(page, 'Zorro')).toHaveCount(0);

    await say(page, 'Zorro mange 120 grammes de croquettes le matin');
    await expect(page.getByTestId('voice-outcome')).toContainText('nouvelle ration de 120 g de Croquettes');
    await page.getByTestId('voice-confirm').click();
    await expect(page.getByTestId('voice-outcome')).toHaveAttribute('data-tone', 'ok');
    await page.getByTestId('voice-close').click();

    await page.getByTestId('slot-morning').click();
    await expect(row(page, 'Zorro').getByTestId('line-type')).toHaveText('croquettes');
    const onSheet = await text(row(page, 'Zorro').getByTestId('line-quantity'));
    expect(onSheet).toBe('120 g');

    await openMenuTab(page, zorro);
    const line = menuLine(page, 'croquettes');
    await expect(line).toHaveAttribute('data-active', 'true');
    await expect(line.getByTestId('pet-menu-food')).toHaveText('Croquettes');
    await expect(line.getByTestId('pet-menu-meal-morning')).toContainText('Matin');
    expect(await text(line.getByTestId('pet-menu-quantity'))).toBe(onSheet);
    await expect(page.getByTestId('pet-menu-suspended')).toHaveCount(0);
    expect(lineOf(await sheetOf('camille'), 'Zorro').meals[0].quantity).toBe(120);

    await expectNoHorizontalOverflow(page);
    expect(await legibilityProblems(page, '[data-testid="pet-menu"]')).toEqual([]);
    expect(problems).toEqual([]);
  });

  test("depuis l'onglet, on dicte et on modifie le menu : la feuille suit, au centième près", async ({ page }) => {
    const problems = watchForCrashes(page);
    const zorro = await addPet('Zorro');
    await fakeMicrophone(page);
    await openAs(page, 'camille', `/content/pets/${zorro}?onglet=alimentation`);
    await expect(menu(page)).toHaveAttribute('data-status', 'ready');

    await dictateFromTab(page, 'Zorro mange 150 grammes de croquettes le matin');
    await page.getByTestId('voice-confirm').click();
    await expect(page.getByTestId('voice-outcome')).toHaveAttribute('data-tone', 'ok');
    await expect(page.getByTestId('voice-close')).toHaveText('Voir le menu de Zorro');
    await page.getByTestId('voice-close').click();
    await expect(menuLine(page, 'croquettes').getByTestId('pet-menu-quantity')).toHaveText(/^150\sg$/);

    await menuLine(page, 'croquettes').getByTestId('pet-menu-edit').click();
    await expect(page.getByTestId('editor-for-pet')).toHaveText('Pour Zorro');
    await page.getByTestId('editor-grams').fill('130,25');
    await page.getByTestId('editor-save').click();
    await expect(menuLine(page, 'croquettes').getByTestId('pet-menu-quantity')).toHaveText(/^130,25\sg$/);
    await expect.poll(async () => lineOf(await sheetOf('camille'), 'Zorro').meals[0].quantity).toBe(130.25);
    const inTab = await text(menuLine(page, 'croquettes').getByTestId('pet-menu-quantity'));

    await page.getByTestId('pet-menu-sheet-link').click();
    await page.getByTestId('slot-morning').click();
    expect(await text(row(page, 'Zorro').getByTestId('line-quantity'))).toBe(inTab);
    expect(problems).toEqual([]);
  });

  test("un animal sans menu montre un état vide et l'accès pour créer son menu", async ({ page }) => {
    const problems = watchForCrashes(page);
    const zorro = await addPet('Zorro');
    await openAs(page, 'camille', '/content/pets');
    await openMenuTab(page, zorro);

    const empty = page.getByTestId('pet-menu-empty');
    await expect(empty).toContainText("Zorro n'a pas encore de menu");
    await expect(empty.getByTestId('pet-menu-create')).toBeVisible();
    await expect(empty.getByTestId('pet-menu-dictate')).toBeVisible();
    await expect(page.getByTestId('pet-menu-line')).toHaveCount(0);
    await expectNoHorizontalOverflow(page);
    expect(await legibilityProblems(page, '[data-testid="pet-menu"]')).toEqual([]);

    await empty.getByTestId('pet-menu-create').click();
    await expect(page.getByTestId('line-editor')).toBeVisible();
    await expect(page.getByTestId('editor-for-pet')).toHaveText('Pour Zorro');
    await page.getByTestId('editor-grams').fill('90');
    await page.getByTestId('editor-save').click();

    const line = menuLine(page, 'croquettes');
    await expect(line.getByTestId('pet-menu-meal-morning').getByTestId('pet-menu-quantity')).toHaveText(/^90\sg$/);
    await expect(line.getByTestId('pet-menu-meal-evening').getByTestId('pet-menu-quantity')).toHaveText(/^90\sg$/);
    await expect(line.getByTestId('pet-menu-daily')).toHaveText(/^180\sg$/);
    await expect(page.getByTestId('pet-menu-empty')).toHaveCount(0);

    await page.goto('/feuille');
    await expect(row(page, 'Zorro').getByTestId('line-quantity')).toContainText('2 × 90 g');
    expect(problems).toEqual([]);
  });

  test("un menu suspendu reste lisible dans l'onglet, marqué « Suspendu », et se reprend", async ({ page }) => {
    const problems = watchForCrashes(page);
    const marley = await petId('camille', 'Marley');
    await openAs(page, 'camille', '/content/pets');
    await openMenuTab(page, marley);
    const line = menuLine(page, 'patee');
    await expect(line.getByTestId('pet-menu-meal-morning').getByTestId('pet-menu-quantity')).toHaveText(/^220\sg$/);

    await line.getByTestId('pet-menu-edit').click();
    await page.getByTestId('editor-suspend').click();
    await expect(line).toHaveAttribute('data-active', 'false');
    await expect(line.getByTestId('pet-menu-suspended')).toHaveText('Suspendu');
    await expect(line.getByTestId('pet-menu-meal-evening').getByTestId('pet-menu-quantity')).toHaveText(/^220\sg$/);
    await expect.poll(async () => lineOf(await sheetOf('camille'), 'Marley').is_active).toBe(false);
    expect(await legibilityProblems(page, '[data-testid="pet-menu"]')).toEqual([]);

    await line.getByTestId('pet-menu-resume').click();
    await expect(line).toHaveAttribute('data-active', 'true');
    await expect(page.getByTestId('pet-menu-suspended')).toHaveCount(0);
    await expect.poll(async () => lineOf(await sheetOf('camille'), 'Marley').is_active).toBe(true);
    expect(problems).toEqual([]);
  });

  test("un chat du groupe « 8 chats » voit sa part, et la modifier ne touche que lui", async ({ page }) => {
    const azur = await petId('camille', 'Azur');
    await openAs(page, 'camille', '/repas');
    await page.getByTestId('slot-morning').click();
    await expect(row(page, '8 chats').getByTestId('line-quantity')).toContainText('50 g');
    await expect(row(page, '8 chats').getByTestId('line-per-pet')).toHaveText(/^6,25\sg chacun$/);

    await openMenuTab(page, azur);
    await expect(menuLine(page, 'croquettes').getByTestId('pet-menu-quantity')).toHaveText(/^6,25\sg$/);

    await menuLine(page, 'croquettes').getByTestId('pet-menu-edit').click();
    await expect(page.getByTestId('editor-grams')).toHaveValue('6,25');
    await page.getByTestId('editor-note').fill('Au calme');
    await page.getByTestId('editor-save').click();
    await expect(menuLine(page, 'croquettes').getByTestId('pet-menu-note')).toContainText('Au calme');
    await expect(menuLine(page, 'croquettes').getByTestId('pet-menu-quantity')).toHaveText(/^6,25\sg$/);
    await expect.poll(async () => lineOf(await sheetOf('camille'), 'Azur').meals[0].quantity).toBe(6.25);

    await menuLine(page, 'croquettes').getByTestId('pet-menu-edit').click();
    await page.getByTestId('editor-grams').fill('10');
    await page.getByTestId('editor-save').click();
    await expect(menuLine(page, 'croquettes').getByTestId('pet-menu-quantity')).toHaveText(/^10\sg$/);

    await expect
      .poll(async () => (await sheetOf('camille')).lines.map((item) => `${item.label}:${item.meals[0].quantity}`))
      .toEqual(expect.arrayContaining(['Azur:10', '7 chats:43.75']));
  });
});
