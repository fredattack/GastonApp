import { expect, Page } from '@playwright/test';
import { api, ApiSheet, Person } from '../support/demo';

export interface ApiFood {
  id: number;
  key: string;
  name: string;
  packages: { label: string; sizes: number[] } | null;
}

export interface ApiStock {
  key: string;
  measured: number | null;
  remaining: number | null;
  opened?: { quantity: number; by: string } | null;
}

export async function sheetOf(person: Person): Promise<ApiSheet> {
  const { status, body } = await api<ApiSheet>(person, 'GET', '/feeding/sheet');
  expect(status).toBe(200);
  return body;
}

export async function foodsOf(person: Person): Promise<Record<string, ApiFood>> {
  const { body } = await api<{ foods: ApiFood[] }>(person, 'GET', '/feeding/foods');
  return Object.fromEntries(body.foods.map((food) => [food.key, food]));
}

export async function stockOf(person: Person): Promise<Record<string, ApiStock>> {
  const { body } = await api<{ stock: ApiStock[] }>(person, 'GET', '/feeding/stock');
  return Object.fromEntries(body.stock.map((item) => [item.key, item]));
}

export async function fredsMorning(): Promise<void> {
  const sheet = await sheetOf('camille');
  const morningOf = (label: string) =>
    sheet.lines.find((item) => item.label === label)!.meals.find((meal) => meal.slot === 'morning')!;
  const set = async (label: string, quantity: number) => {
    const meal = morningOf(label);
    expect(meal.schedule_ids).toHaveLength(1);
    const { status } = await api('camille', 'PUT', `/feeding/schedules/${meal.schedule_ids[0]}`, { quantity });
    expect(status).toBe(200);
  };
  const othersInMorning = (food: string, except: string) =>
    sheet.lines
      .filter((item) => item.is_active && item.food_key === food && item.label !== except)
      .reduce((sum, item) => sum + (item.meals.find((meal) => meal.slot === 'morning')?.quantity ?? 0), 0);
  await set('Marley', 2150 - othersInMorning('patee', 'Marley'));
  await set('Pablo', 1450 - othersInMorning('croquettes', 'Pablo'));
}

export async function treatsForAthos(): Promise<void> {
  const sheet = await sheetOf('camille');
  const meal = sheet.lines.find((item) => item.label === 'Athos')!.meals[0];
  const { status } = await api('camille', 'PUT', `/feeding/schedules/${meal.schedule_ids[0]}`, {
    food_type: 'Friandises',
    unit: 'sachet',
    quantity: 2,
  });
  expect(status).toBe(200);
}

export async function openCalculator(page: Page): Promise<void> {
  await page.getByTestId('totals-calculate').click();
  await expect(page.getByTestId('box-calculator')).toBeVisible();
}

export async function givePackages(page: Page, key: string, container: string, sizes: string[]): Promise<void> {
  await page.getByTestId(`box-pack-${key}`).click();
  await page.getByTestId(`box-packages-${key}-container-${container}`).click();
  for (const [index, size] of sizes.entries()) {
    if (index > 0) await page.getByTestId(`box-packages-${key}-add-size`).click();
    await page.getByTestId(`box-packages-${key}-size-${index}`).fill(size);
  }
}

export const result = (page: Page, key: string) => page.getByTestId(`box-result-${key}`);

export async function croquettesForLewisAtMorning(page: Page, grams: string): Promise<void> {
  await page.getByTestId('sheet-add').click();
  const editor = page.getByTestId('line-editor');
  await editor.locator('[data-pet="Lewis"]').click();
  for (const slot of ['noon', 'evening'] as const) {
    const chip = page.getByTestId(`editor-slot-${slot}`);
    if ((await chip.getAttribute('aria-pressed')) === 'true') await chip.click();
  }
  const morning = page.getByTestId('editor-slot-morning');
  if ((await morning.getAttribute('aria-pressed')) !== 'true') await morning.click();
  await page.getByTestId('editor-grams').fill(grams);
  await page.getByTestId('editor-food-croquettes').click();
  await page.getByTestId('editor-save').click();
  await expect(editor).toHaveCount(0);
}

export async function lewisMorning(): Promise<string[]> {
  const sheet = await sheetOf('camille');
  return sheet.lines
    .filter((item) => item.label === 'Lewis' && item.is_active)
    .flatMap((item) => item.meals.filter((meal) => meal.slot === 'morning').map((meal) => `${item.food_key} ${meal.quantity}`))
    .sort();
}
