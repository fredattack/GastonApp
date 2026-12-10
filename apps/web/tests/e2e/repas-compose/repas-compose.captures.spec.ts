import { test, expect, Page } from '@playwright/test';
import {
  api,
  capture,
  expectNoHorizontalOverflow,
  openAs,
  resetDemo,
  sheetOf,
  sheetReady,
  watchForCrashes,
} from '../support/demo';
import { openVoice, write } from '../cest-note/support';
import { openMealEnd } from '../repas-pas-fini/support';

const FOLDER = 'repas-compose';

const lineOfFood = (page: Page, label: string, food: string) =>
  page
    .locator(`[data-testid^="line-"][data-label="${label}"]`)
    .filter({ has: page.getByTestId('line-type').filter({ hasText: new RegExp(`^${food}$`, 'i') }) });

interface TodayItem {
  pet_name: string;
  is_done: boolean;
  unfinished: boolean;
  foods?: Array<{ food_type: string; quantity: number }>;
}

async function lewisMenus(): Promise<string[]> {
  const sheet = await sheetOf('camille');
  return sheet.lines
    .filter((item) => item.label === 'Lewis' && item.is_active)
    .flatMap((item) => item.meals.filter((meal) => meal.slot === 'morning').map((meal) => `${item.food_type} ${meal.quantity}`))
    .sort();
}

async function lewisMorningLogs(): Promise<TodayItem[]> {
  const { body } = await api<{ slots: { morning: { items: TodayItem[] } } }>('camille', 'GET', '/feeding/today');
  return body.slots.morning.items.filter((item) => item.pet_name === 'Lewis');
}

async function addCroquettesToLewis(page: Page): Promise<void> {
  await page.getByTestId('sheet-add').click();
  const editor = page.getByTestId('line-editor');
  await editor.locator('[data-pet="Lewis"]').click();
  for (const slot of ['noon', 'evening'] as const) {
    const chip = page.getByTestId(`editor-slot-${slot}`);
    if ((await chip.getAttribute('aria-pressed')) === 'true') await chip.click();
  }
  const morning = page.getByTestId('editor-slot-morning');
  if ((await morning.getAttribute('aria-pressed')) !== 'true') await morning.click();
  await page.getByTestId('editor-grams').fill('60');
  await page.getByTestId('editor-food-croquettes').click();
}

test.describe('FRP-88 : repas composé', () => {
  test.beforeEach(() => resetDemo());

  test('ajouter un aliment au repas de Lewis, une seule case, le refus D-69 et le menu « ... »', async ({ page }, testInfo) => {
    const problems = watchForCrashes(page);
    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    await page.getByTestId('slot-morning').click();

    await addCroquettesToLewis(page);
    await expect(page.getByTestId('editor-replaces')).toHaveText(
      'Lewis a déjà « Pâtée » au matin : « Croquettes » s\'y ajoutera. Pour remplacer, modifiez ce menu.',
    );
    await expectNoHorizontalOverflow(page);
    await page.getByTestId('editor-replaces').scrollIntoViewIfNeeded();
    await capture(page, testInfo, FOLDER, '1-ajout-avertissement-informatif');
    await page.getByTestId('editor-save').click();

    await expect(lineOfFood(page, 'Lewis', 'croquettes')).toBeVisible();
    await expect(lineOfFood(page, 'Lewis', 'pâtée')).toBeVisible();
    await expect.poll(lewisMenus).toEqual(['Croquettes 60', 'Pâtée 160']);

    const ownerChecks = page.locator('[data-label="Lewis"] [data-testid="line-check"]');
    await expect(ownerChecks).toHaveCount(1);
    await expect(page.locator('[data-label="Lewis"] [data-testid="line-check-with"]')).toHaveCount(1);
    await expect(page.locator('[data-label="Lewis"] [data-testid="line-checked-with"]')).toHaveCount(1);
    await capture(page, testInfo, FOLDER, '2-feuille-deux-aliments-une-case', true);

    await ownerChecks.click();
    await expect.poll(async () => (await lewisMorningLogs()).every((item) => item.is_done)).toBe(true);
    await expect(page.locator('[data-label="Lewis"] [data-testid="line-check-with"]')).toHaveAttribute('data-checked', 'true');
    await capture(page, testInfo, FOLDER, '3-lewis-coche-les-deux-aliments', true);

    const croquettes = lineOfFood(page, 'Lewis', 'croquettes');
    await croquettes.getByTestId('line-menu').click();
    expect(await page.getByTestId('line-menu-list').getByRole('menuitem').allInnerTexts()).toEqual([
      'Modifier', 'Dupliquer', 'Suspendre', "Changer l'ordre des animaux", 'Supprimer',
    ]);
    await page.getByTestId('line-menu-edit').click();
    await page.getByTestId('editor-food-patee').click();
    await expect(page.getByTestId('editor-food-taken')).toHaveText(
      'Lewis a déjà « Pâtée » au matin. Pour changer sa quantité, modifiez cette ligne-là.',
    );
    await page.getByTestId('editor-food-taken').scrollIntoViewIfNeeded();
    await capture(page, testInfo, FOLDER, '4-refus-aliment-deja-au-repas');
    await page.getByTestId('editor-save').click();
    await expect(page.getByTestId('line-editor')).toBeVisible();
    await page.getByTestId('line-editor').getByRole('button', { name: /fermer/i }).first().click();
    expect(await lewisMenus()).toEqual(['Croquettes 60', 'Pâtée 160']);

    await lineOfFood(page, 'Lewis', 'croquettes').getByTestId('line-menu').click();
    await page.getByTestId('line-menu-suspend').click();
    await expect(lineOfFood(page, 'Lewis', 'croquettes')).toHaveCount(0);
    await expect(page.locator('[data-label="Lewis"] [data-testid="line-check"]')).toHaveCount(1);
    await expect(page.locator('[data-label="Lewis"] [data-testid="line-check-with"]')).toHaveCount(0);
    await capture(page, testInfo, FOLDER, '5-croquettes-suspendues-masquees', true);

    await page.getByTestId('sheet-toggle-suspended').click();
    await expect(page.getByTestId('group-suspended')).toContainText('Lewis, 60 g de croquettes');
    await capture(page, testInfo, FOLDER, '5b-menus-suspendus-affiches', true);
    await page.getByTestId('group-suspended').locator('[data-label="Lewis"]').getByTestId('line-menu').click();
    await page.getByTestId('line-menu-resume').click();
    await expect(page.getByTestId('sheet-notice')).toContainText('de retour sur la feuille');
    await expect.poll(lewisMenus).toEqual(['Croquettes 60', 'Pâtée 160']);
    await expect(lineOfFood(page, 'Lewis', 'croquettes')).toHaveAttribute('data-testid', /:a$/);

    await lineOfFood(page, 'Lewis', 'croquettes').getByTestId('line-menu').click();
    await page.getByTestId('line-menu-duplicate').click();
    await expect(page.getByTestId('line-editor')).toBeVisible();
    await page.getByTestId('line-editor').getByRole('button', { name: /fermer/i }).first().click();

    await lineOfFood(page, 'Lewis', 'croquettes').getByTestId('line-menu').click();
    await page.getByTestId('line-menu-delete').click();
    await expect(page.getByTestId('delete-menu-what')).toHaveText('Lewis : croquettes, 60 g');
    await page.getByTestId('delete-menu-confirm').click();
    await expect(lineOfFood(page, 'Lewis', 'croquettes')).toHaveCount(0);
    await expect.poll(lewisMenus).toEqual(['Pâtée 160']);
    await expect(page.locator('[data-label="Lewis"] [data-testid="line-check"]')).toHaveCount(1);

    expect(problems).toEqual([]);
  });

  test('composer un repas neuf de deux aliments, chacun avec ses grammes', async ({ page }, testInfo) => {
    const problems = watchForCrashes(page);
    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    await page.getByTestId('slot-morning').click();
    await page.getByTestId('sheet-add').click();
    const editor = page.getByTestId('line-editor');
    await editor.locator('[data-pet="Marley"]').click();
    for (const slot of ['noon', 'evening'] as const) {
      const chip = page.getByTestId(`editor-slot-${slot}`);
      if ((await chip.getAttribute('aria-pressed')) === 'true') await chip.click();
    }
    const morning = page.getByTestId('editor-slot-morning');
    if ((await morning.getAttribute('aria-pressed')) !== 'true') await morning.click();
    await page.getByTestId('editor-grams').fill('100');
    await page.getByTestId('editor-food-croquettes').click();
    await page.getByTestId('editor-add-portion').click();
    await page.getByTestId('editor-portion-food').selectOption({ label: 'Pâtée' });
    await page.getByTestId('editor-portion-grams').fill('90');
    await expectNoHorizontalOverflow(page);
    await page.getByTestId('editor-portion').scrollIntoViewIfNeeded();
    await capture(page, testInfo, FOLDER, '6-composer-deux-aliments');
    await page.getByTestId('editor-save').click();

    await expect(lineOfFood(page, 'Marley', 'croquettes')).toBeVisible();
    const marley = (await sheetOf('camille')).lines
      .filter((item) => item.label === 'Marley' && item.is_active)
      .flatMap((item) => item.meals.filter((meal) => meal.slot === 'morning').map((meal) => `${item.food_type} ${meal.quantity}`))
      .sort();
    expect(marley).toEqual(['Croquettes 100', 'Pâtée 90']);
    expect(problems).toEqual([]);
  });

  test('écran des repas, mur et lien gardien : Lewis une fois, ses deux aliments, une case', async ({ page, browser }, testInfo) => {
    const lewis = (await sheetOf('camille')).lines.find((item) => item.label === 'Lewis')!;
    const added = await api('camille', 'PUT', '/feeding/menus', {
      pet_ids: lewis.pet_ids,
      meal_slots: ['morning'],
      version: 2,
      portions: [{ food_type: 'Croquettes', group_quantity: 60 }],
    });
    expect(added.status).toBeLessThan(300);

    await openAs(page, 'camille', '/feeding');
    await expect(page.getByTestId('feeding-foods-Lewis').first()).toBeVisible();
    await expect(page.locator('[data-testid="feeding-pet-row-Lewis"]')).toHaveCount(1);
    await expect(page.getByTestId('feeding-foods-Lewis')).toHaveText('60 g croquettes + 160 g pâtée');
    await capture(page, testInfo, FOLDER, '7-ecran-des-repas-lewis-une-fois', true);

    await page.goto('/mur');
    await expect(page.getByTestId('wall-check-with').first()).toBeVisible();
    await capture(page, testInfo, FOLDER, '8-mur-une-case-par-animal', true);

    await page.goto('/plus');
    await page.getByTestId('plus-vacances').click();
    await page.getByTestId('sitter-label').fill('La voisine');
    await page.getByTestId('sitter-new-can-check').click();
    await page.getByTestId('sitter-create').click();
    const url = (await page.getByTestId('sitter-url').first().innerText()).trim();

    const sitter = await (await browser.newContext({ viewport: page.viewportSize() ?? undefined })).newPage();
    const problems = watchForCrashes(sitter);
    await sitter.goto(url);
    await expect(sitter.getByTestId('sitter-check-with')).toHaveCount(1);
    const lewisRows = sitter.locator('[data-label="Lewis"]');
    await expect(lewisRows).toHaveCount(2);
    await lewisRows.getByTestId('sitter-check').click();
    await expect.poll(async () => (await lewisMorningLogs()).every((item) => item.is_done)).toBe(true);
    await capture(sitter, testInfo, FOLDER, '9-gardien-lewis-coche-ses-deux-aliments', true);
    expect(problems).toEqual([]);
  });

  test('pas fini et voix sur un repas composé', async ({ page }, testInfo) => {
    const lewis = (await sheetOf('camille')).lines.find((item) => item.label === 'Lewis')!;
    await api('camille', 'PUT', '/feeding/menus', {
      pet_ids: lewis.pet_ids,
      meal_slots: ['morning'],
      version: 2,
      portions: [{ food_type: 'Croquettes', group_quantity: 60 }],
    });

    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    await openMealEnd(page);
    await page.getByTestId('meal-end-pet-Lewis').click();
    await capture(page, testInfo, FOLDER, '10-pas-fini-lewis-une-fois');
    await page.getByTestId('meal-end-save').click();
    await expect(page.getByTestId('leftover-proposal')).toBeVisible();
    await page.getByTestId('leftover-accept').click();
    await expect(page.getByTestId('leftover-saved')).toBeVisible();
    await expect.poll(async () => (await lewisMorningLogs()).map((item) => item.unfinished)).toEqual([true]);
    const today = await api<{ slots: { morning: { items: TodayItem[] } } }>('camille', 'GET', '/feeding/today');
    expect(today.body.slots.morning.items.filter((item) => item.pet_name === 'Lewis')).toHaveLength(1);
    await page.getByTestId('meal-end-close').click();
    await capture(page, testInfo, FOLDER, '11-pas-fini-rappel', true);

    await openVoice(page);
    await write(page, 'Lewis mange 40 g de croquettes et 60 g de pâtée le matin');
    await expect(page.getByTestId('voice-outcome')).toContainText('40 g de Croquettes');
    await expect(page.getByTestId('voice-outcome')).toContainText('60 g de Pâtée');
    await capture(page, testInfo, FOLDER, '12-voix-confirmation-deux-aliments');
    await page.getByTestId('voice-confirm').click();
    await expect.poll(lewisMenus).toEqual(['Croquettes 40', 'Pâtée 60']);
  });
});
