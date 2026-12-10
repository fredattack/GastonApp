import { expect, Page } from '@playwright/test';
import { api, line, openAs, sheetReady } from '../support/demo';
import { petId } from '../frp-25/support';
import { givePackages, openCalculator, result } from '../calcul-boites/support';

export type Slot = 'morning' | 'noon' | 'evening';

export async function pateeForLewisAtNoon(): Promise<void> {
  const lewis = await petId('camille', 'Lewis');
  const { status } = await api('camille', 'PUT', '/feeding/menus', {
    pet_ids: [lewis],
    meal_slots: ['noon'],
    food_type: 'Pâtée',
    quantity: 300,
  });
  expect(status).toBe(200);
}

export async function openOn(page: Page, slot: Slot): Promise<void> {
  await openAs(page, 'camille', '/repas');
  await sheetReady(page);
  await page.getByTestId(`slot-${slot}`).click();
  await expect(line(page, 'Lewis').first()).toBeVisible();
  await openCalculator(page);
}

export async function packAndOpen(page: Page): Promise<void> {
  await givePackages(page, 'patee', 'boîte', ['800']);
  await givePackages(page, 'croquettes', 'boudin', ['1000']);
  await page.getByTestId('box-opened-patee').fill('50');
  await page.getByTestId('box-opened-croquettes').fill('0');
}

export const chip = (page: Page, slot: Slot | 'day') => page.getByTestId(`box-scope-${slot}`);

export async function choose(page: Page, wanted: Slot[]): Promise<void> {
  const all: Slot[] = ['morning', 'noon', 'evening'];
  for (const slot of all.filter((each) => wanted.includes(each))) {
    if ((await chip(page, slot).getAttribute('aria-checked')) !== 'true') await chip(page, slot).click();
  }
  for (const slot of all.filter((each) => !wanted.includes(each))) {
    if ((await chip(page, slot).getAttribute('aria-checked')) === 'true') await chip(page, slot).click();
  }
  for (const slot of all) {
    await expect(chip(page, slot)).toHaveAttribute('aria-checked', String(wanted.includes(slot)));
  }
}

export { result };
