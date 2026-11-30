import { expect, Page } from '@playwright/test';
import { api, line, Person, sheetReady } from '../support/demo';

export interface ApiFood {
  id: number;
  name: string;
  brand: string | null;
  type: string;
  key: string;
}

export async function foodsOf(person: Person): Promise<ApiFood[]> {
  const { status, body } = await api<{ foods: ApiFood[] }>(person, 'GET', '/feeding/foods');
  expect(status).toBe(200);
  return body.foods;
}

export async function settingsOf(person: Person): Promise<Record<string, unknown>> {
  const { body } = await api<Record<string, unknown>>(person, 'GET', '/feeding/settings');
  return body;
}

export const editor = (page: Page) => page.getByTestId('line-editor');

export const proposedFoods = (page: Page) => page.getByTestId('editor-foods').locator('[data-food]');

export async function openLine(page: Page, label: string): Promise<void> {
  await line(page, label).getByTestId('line-open').click();
  await expect(editor(page)).toContainText('Modifier le menu');
}

export async function openMorningSheet(page: Page): Promise<void> {
  await sheetReady(page);
  await page.getByTestId('slot-morning').click();
}

export async function newFood(page: Page, name: string, brand?: string, kind?: 'croquettes' | 'patee' | 'autre'): Promise<void> {
  await page.getByTestId('editor-food-other').click();
  await page.getByTestId('editor-food-name').fill(name);
  if (brand) await page.getByTestId('editor-food-brand').fill(brand);
  if (kind) await page.getByTestId(`editor-food-kind-${kind}`).click();
}

export async function onlySlots(page: Page, wanted: Array<'morning' | 'noon' | 'evening'>): Promise<void> {
  for (const slot of ['morning', 'noon', 'evening'] as const) {
    const chip = page.getByTestId(`editor-slot-${slot}`);
    if (((await chip.getAttribute('aria-pressed')) === 'true') !== wanted.includes(slot)) await chip.click();
  }
}
