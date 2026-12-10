import { test, expect } from '@playwright/test';
import {
  api,
  expectNoHorizontalOverflow,
  legibilityProblems,
  line,
  lineOf,
  openAs,
  resetDemo,
  sheetOf,
  sheetReady,
  totalOf,
  watchForCrashes,
} from '../support/demo';
import { fakeMicrophone, petId, say } from '../frp-25/support';
import { addPet, menu, menuLine, openMenuTab, text } from '../fiche-menu/support';
import { editor, foodsOf, newFood, onlySlots, openLine, openMorningSheet, proposedFoods, settingsOf } from './support';

const ROYAL = 'Royal Canin Medium Adult';
const ROYAL_KEY = 'royal-canin-medium-adult';

test.describe("Quantité par animal ou pour le groupe, et aliments du foyer", () => {
  test.beforeEach(() => resetDemo());

  test("un aliment ajouté avec sa marque sur un animal est proposé ensuite sur un autre : dans la fiche, sur la feuille et à l'assistant", async ({ page }) => {
    const problems = watchForCrashes(page);
    const zorro = await addPet('Zorro');
    await fakeMicrophone(page);
    expect((await foodsOf('camille')).map((food) => food.name)).toEqual(['Croquettes', 'Pâtée']);

    await openAs(page, 'camille', `/content/pets/${zorro}?onglet=alimentation`);
    await expect(menu(page)).toHaveAttribute('data-status', 'ready');
    await page.getByTestId('pet-menu-create').click();
    await expect(proposedFoods(page)).toHaveText(['Croquettes', 'Pâtée']);
    await expect(page.getByTestId('editor-quantity-mode')).toHaveCount(0);
    await onlySlots(page, ['morning']);
    await page.getByTestId('editor-grams').fill('120');
    await newFood(page, ROYAL, 'Royal Canin', 'croquettes');
    expect(await legibilityProblems(page, '[data-testid="line-editor"]')).toEqual([]);
    await expectNoHorizontalOverflow(page);
    await page.getByTestId('editor-save').click();
    await expect(menuLine(page, ROYAL_KEY).getByTestId('pet-menu-food')).toHaveText(ROYAL);
    expect(await text(menuLine(page, ROYAL_KEY).getByTestId('pet-menu-quantity'))).toBe('120 g');

    const added = (await foodsOf('camille')).find((food) => food.key === ROYAL_KEY);
    expect(added).toMatchObject({ name: ROYAL, brand: 'Royal Canin', type: 'croquettes' });

    const lewis = await petId('camille', 'Lewis');
    await openMenuTab(page, lewis);
    await page.getByTestId('pet-menu-add').click();
    await expect(proposedFoods(page)).toHaveText(['Croquettes', 'Pâtée', ROYAL]);
    await page.getByTestId('editor-food-search').fill('royal');
    await expect(proposedFoods(page)).toHaveText([ROYAL]);
    await expect(page.getByTestId('editor-food-other')).toHaveText('Ajouter « royal »');
    await page.getByTestId('editor-food-search').fill('royal canin medium adult');
    await expect(page.getByTestId('editor-food-other')).toHaveText('Ajouter un aliment');
    await page.getByTestId(`editor-food-${ROYAL_KEY}`).click();
    await onlySlots(page, ['evening']);
    await page.getByTestId('editor-grams').fill('90');
    await page.getByTestId('editor-save').click();
    await expect(menuLine(page, ROYAL_KEY).getByTestId('pet-menu-food')).toHaveText(ROYAL);

    await page.goto('/repas');
    await sheetReady(page);
    await page.getByTestId('sheet-add').click();
    await expect(proposedFoods(page)).toHaveText(['Croquettes', 'Pâtée', ROYAL]);
    await page.keyboard.press('Escape');

    await say(page, 'Marley mange 100 grammes de royal canin medium adult le soir');
    await expect(page.getByTestId('voice-outcome')).toContainText(`100 g de ${ROYAL}`);
    await page.getByTestId('voice-confirm').click();
    await expect(page.getByTestId('voice-outcome')).toHaveAttribute('data-tone', 'ok');
    await page.getByTestId('voice-close').click();

    const foods = await foodsOf('camille');
    expect(foods.map((food) => food.name)).toEqual(['Croquettes', 'Pâtée', ROYAL]);
    const fed = (await sheetOf('camille')).lines.filter((item) => item.food_key === ROYAL_KEY);
    expect(fed.flatMap((item) => item.pet_ids).sort()).toEqual([zorro, lewis, await petId('camille', 'Marley')].sort());
    expect(fed.map((item) => item.food_type)).toEqual([ROYAL, ROYAL, ROYAL]);
    expect((await foodsOf('dominique')).map((food) => food.name)).toEqual(['Croquettes', 'Pâtée']);
    expect(problems).toEqual([]);
  });

  test('50 g par animal pour le groupe de 8 chats font 400 g au total ; le choix est retenu à la réouverture', async ({ page }) => {
    const problems = watchForCrashes(page);
    await openAs(page, 'camille', '/repas');
    await openMorningSheet(page);
    expect(totalOf(await sheetOf('camille'), 'croquettes')).toBe(1180);

    await openLine(page, '8 chats');
    await expect(page.getByTestId('editor-mode-group')).toHaveAttribute('aria-checked', 'true');
    await expect(editor(page).getByLabel('Grammes par repas, pour tout le groupe')).toHaveValue('50');
    await expect(page.getByTestId('editor-grams-other')).toHaveText(/^Soit 6,25\sg par repas pour chacun des 8 animaux\.$/);

    await page.getByTestId('editor-mode-pet').click();
    await expect(editor(page).getByLabel('Grammes par repas, par animal')).toHaveValue('6,25');
    await page.getByTestId('editor-grams').fill('50');
    await expect(page.getByTestId('editor-grams-other')).toHaveText(/^Soit 400\sg par repas pour les 8 animaux\.$/);
    expect(await legibilityProblems(page, '[data-testid="line-editor"]')).toEqual([]);
    await expectNoHorizontalOverflow(page);
    await page.getByTestId('editor-save').click();

    await expect(line(page, '8 chats').getByTestId('line-quantity')).toContainText(/400\sg/);
    await expect(line(page, '8 chats').getByTestId('line-per-pet')).toHaveText(/50\sg chacun/);
    await expect.poll(async () => lineOf(await sheetOf('camille'), '8 chats').meals[0].quantity).toBe(400);
    const sheet = await sheetOf('camille');
    expect((lineOf(sheet, '8 chats') as unknown as { quantity_per_pet: number }).quantity_per_pet).toBe(50);
    expect(totalOf(sheet, 'croquettes')).toBe(1530);
    expect((await settingsOf('camille')).quantity_mode).toBe('pet');
    expect((await settingsOf('alex')).quantity_mode).toBe('group');

    await openLine(page, '8 chats');
    await expect(page.getByTestId('editor-mode-pet')).toHaveAttribute('aria-checked', 'true');
    await expect(editor(page).getByLabel('Grammes par repas, par animal')).toHaveValue('50');
    await page.keyboard.press('Escape');

    await page.reload();
    await openMorningSheet(page);
    await openLine(page, '8 chats');
    await expect(page.getByTestId('editor-mode-pet')).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByTestId('editor-grams')).toHaveValue('50');
    await expect(page.getByTestId('editor-grams-other')).toHaveText(/^Soit 400\sg par repas pour les 8 animaux\.$/);
    expect(problems).toEqual([]);
  });

  test("400 g pour tout le groupe de 8 chats font 50 g par animal ; un groupe qui ne se partage pas rond reste juste au centième", async ({ page }) => {
    const problems = watchForCrashes(page);
    await openAs(page, 'camille', '/repas');
    await openMorningSheet(page);

    await openLine(page, '8 chats');
    await expect(page.getByTestId('editor-mode-group')).toHaveAttribute('aria-checked', 'true');
    await page.getByTestId('editor-grams').fill('400');
    await expect(page.getByTestId('editor-grams-other')).toHaveText(/^Soit 50\sg par repas pour chacun des 8 animaux\.$/);
    await page.getByTestId('editor-save').click();

    await expect(line(page, '8 chats').getByTestId('line-quantity')).toContainText(/400\sg/);
    await expect(line(page, '8 chats').getByTestId('line-per-pet')).toHaveText(/50\sg chacun/);
    await expect.poll(async () => lineOf(await sheetOf('camille'), '8 chats').meals[0].quantity).toBe(400);
    expect((await settingsOf('camille')).quantity_mode).toBe('group');

    await page.getByTestId('sheet-add').click();
    for (const name of ['Azur', 'Biscotte', 'Caramel']) await editor(page).locator(`[data-pet="${name}"]`).click();
    await onlySlots(page, ['morning']);
    await page.getByTestId('editor-grams').fill('100');
    await expect(page.getByTestId('editor-grams-other')).toHaveText(
      /^Soit 33,33\sg par repas pour chacun des 3 animaux\. Au centième près : 99,99\sg en tout\.$/,
    );
    await page.getByTestId('editor-save').click();
    await expect(line(page, '3 chats').getByTestId('line-quantity')).toContainText(/99,99\sg/);
    await expect(line(page, '3 chats').getByTestId('line-per-pet')).toHaveText(/33,33\sg chacun/);

    const sheet = await sheetOf('camille');
    expect(lineOf(sheet, '3 chats').meals[0].quantity).toBe(99.99);
    expect(lineOf(sheet, '5 chats').meals[0].quantity).toBe(250);
    expect(totalOf(sheet, 'croquettes')).toBe(1479.99);
    expect(sheet.totals.all).toBe(2079.99);
    await expect(page.getByTestId('sheet-totals')).toContainText(/1479,99\sg/);
    expect(problems).toEqual([]);
  });

  test('« Dur » puis « dur » ne font qu\'un aliment', async ({ page }) => {
    const problems = watchForCrashes(page);
    await fakeMicrophone(page);
    await openAs(page, 'camille', '/repas');
    await openMorningSheet(page);

    await openLine(page, 'Athos');
    await newFood(page, 'Dur');
    await expect(page.getByTestId('editor-food-kind-croquettes')).toHaveAttribute('aria-checked', 'true');
    await page.getByTestId('editor-save').click();
    await expect(line(page, 'Athos').getByTestId('line-type')).toHaveText('dur');

    await openLine(page, 'Lewis');
    await expect(proposedFoods(page)).toHaveText(['Croquettes', 'Pâtée', 'Dur']);
    await page.getByTestId('editor-food-search').fill('DUR');
    await expect(proposedFoods(page)).toHaveText(['Dur']);
    await expect(page.getByTestId('editor-food-other')).toHaveText('Ajouter un aliment');
    await page.getByTestId('editor-food-search').fill('');
    await newFood(page, 'dur');
    await expect(page.getByTestId('editor-food-known')).toContainText('« Dur » est déjà dans vos aliments');
    await expect(page.getByTestId('editor-food-brand')).toHaveCount(0);
    await page.getByTestId('editor-save').click();
    await expect(line(page, 'Athos').getByTestId('line-type')).toHaveText('dur');
    await expect.poll(async () => (await sheetOf('camille')).lines.filter((item) => item.food_key === 'dur').length).toBe(2);

    await say(page, 'Pablo mange 300 grammes de dur le matin');
    await page.getByTestId('voice-confirm').click();
    await expect(page.getByTestId('voice-outcome')).toHaveAttribute('data-tone', 'ok');
    await page.getByTestId('voice-close').click();

    const foods = await foodsOf('camille');
    expect(foods.map((food) => food.name)).toEqual(['Croquettes', 'Pâtée', 'Dur']);
    const menus = (await sheetOf('camille')).lines.filter((item) => item.food_key === 'dur');
    expect([...new Set(menus.map((item) => item.food_type))]).toEqual(['Dur']);
    expect(menus.flatMap((item) => item.pet_ids)).toHaveLength(3);

    expect((await api('camille', 'POST', '/feeding/foods', { name: 'DUR' })).status).toBe(200);
    expect(await foodsOf('camille')).toHaveLength(3);
    expect(problems).toEqual([]);
  });

  test("pour un animal seul, pas de choix : ni sur sa ligne, ni dans sa fiche", async ({ page }) => {
    expect((await api('camille', 'PUT', '/feeding/settings', { quantity_mode: 'pet' })).status).toBe(200);
    await openAs(page, 'camille', '/repas');
    await openMorningSheet(page);

    await openLine(page, 'Marley');
    await expect(page.getByTestId('editor-quantity-mode')).toHaveCount(0);
    await expect(editor(page).getByLabel('Grammes par repas', { exact: true })).toHaveValue('220');
    await expect(page.getByTestId('editor-grams-other')).toHaveCount(0);
    await page.keyboard.press('Escape');

    await openMenuTab(page, await petId('camille', 'Azur'));
    await menuLine(page, 'croquettes').getByTestId('pet-menu-edit').click();
    await expect(page.getByTestId('editor-for-pet')).toHaveText('Pour Azur');
    await expect(page.getByTestId('editor-quantity-mode')).toHaveCount(0);
    await expect(page.getByTestId('editor-grams')).toHaveValue('6,25');
    await page.getByTestId('editor-grams').fill('8');
    await page.getByTestId('editor-save').click();
    await expect(menuLine(page, 'croquettes').getByTestId('pet-menu-quantity')).toHaveText(/^8\sg$/);
    await expect
      .poll(async () => (await sheetOf('camille')).lines.find((item) => item.label === '7 chats')?.meals[0].quantity)
      .toBe(43.75);
  });
});
