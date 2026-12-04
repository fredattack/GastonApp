import { expect, Locator, Page } from '@playwright/test';
import { api, line, Person } from '../support/demo';

export interface ApiLine {
  id: string;
  label: string;
  is_active: boolean;
  pet_ids: number[];
  schedule_ids?: number[];
  meals: Array<{ slot: string; quantity: number; schedule_ids: number[]; check: { by: string } | null }>;
}

export interface ApiSheet {
  lines: ApiLine[];
  pets: Array<{ id: number; name: string }>;
  settings: Record<string, unknown>;
}

export async function sheetOf(person: Person, date?: string): Promise<ApiSheet> {
  const { status, body } = await api<ApiSheet>(person, 'GET', `/feeding/sheet${date ? `?date=${date}` : ''}`);
  expect(status).toBe(200);
  return body;
}

export const labelsOf = async (person: Person, date?: string): Promise<string[]> =>
  (await sheetOf(person, date)).lines.map((item) => item.label);

export const petNamesOf = async (person: Person): Promise<string[]> =>
  (await sheetOf(person)).pets.map((pet) => pet.name);

export const orderRows = (page: Page) => page.getByTestId('pet-order-list').locator('li');

export const orderRow = (page: Page, name: string) => page.locator(`[data-testid^="pet-order-"][data-pet="${name}"]`);

export async function orderedNames(page: Page): Promise<string[]> {
  return orderRows(page).evaluateAll((rows) => rows.map((row) => row.getAttribute('data-pet') ?? ''));
}

export async function openLineMenu(page: Page, label: string): Promise<void> {
  await line(page, label).getByTestId('line-menu').click();
  await expect(page.getByTestId('line-menu-list')).toBeVisible();
}

export async function menuEntries(page: Page): Promise<string[]> {
  return page.getByTestId('line-menu-list').getByRole('menuitem').allInnerTexts();
}

const centerOf = async (locator: Locator) => {
  const box = await locator.boundingBox();
  if (!box) throw new Error('élément invisible');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

export async function dragWithMouse(page: Page, from: string, to: string): Promise<void> {
  const start = await centerOf(orderRow(page, from).getByTestId('pet-order-handle'));
  const end = await centerOf(orderRow(page, to));
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  const steps = 12;
  for (let step = 1; step <= steps; step++) {
    await page.mouse.move(start.x, start.y + ((end.y - 8 - start.y) * step) / steps);
  }
  await page.mouse.up();
}

export async function dragWithFinger(page: Page, from: string, to: string): Promise<void> {
  const start = await centerOf(orderRow(page, from).getByTestId('pet-order-handle'));
  const end = await centerOf(orderRow(page, to));
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: string, x: number, y: number) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }],
    });
  await touch('touchStart', start.x, start.y);
  const steps = 12;
  const lastY = end.y - 8;
  for (let step = 1; step <= steps; step++) {
    await touch('touchMove', start.x, start.y + ((lastY - start.y) * step) / steps);
    await page.waitForTimeout(16);
  }
  await touch('touchEnd', start.x, lastY);
  await cdp.detach();
}
