import { expect, Page } from '@playwright/test';
import { api, Person } from '../support/demo';

export interface CareItem {
  pet_name: string;
  medication: string;
  dose: string;
  done: boolean;
  not_taken: boolean;
}

export type CareBySlot = Record<'morning' | 'noon' | 'evening', CareItem[]>;

export async function careToday(person: Person = 'camille'): Promise<CareBySlot> {
  const { body } = await api<{ care: CareBySlot }>(person, 'GET', '/feeding/sheet');
  return body.care;
}

export async function totalsText(page: Page): Promise<string> {
  return (await page.getByTestId('sheet-totals').innerText()).trim();
}

export const careRow = (page: Page, pet: string, medication: string) => page.getByTestId(`care-${pet}-${medication}`);

export interface TreatmentInput {
  pets: string[];
  medication: string;
  quick?: string;
  free?: string;
  unit?: string;
  slots: ('morning' | 'noon' | 'evening')[];
  instructions?: string;
}

export async function addTreatment(page: Page, data: TreatmentInput): Promise<void> {
  await page.getByTestId('sheet-add-treatment').click();
  const editor = page.getByTestId('treatment-editor');
  await expect(editor).toBeVisible();
  for (const name of data.pets) {
    await page.getByTestId(`treatment-pet-${name}`).click();
  }
  await page.getByTestId('treatment-medication').fill(data.medication);
  if (data.quick) await page.getByTestId(`treatment-quantity-${data.quick}`).click();
  if (data.free) await page.getByTestId('treatment-quantity-free').fill(data.free);
  if (data.unit) await page.getByTestId(`treatment-unit-${data.unit}`).click();
  for (const slot of ['morning', 'noon', 'evening'] as const) {
    const chip = page.getByTestId(`treatment-slot-${slot}`);
    const pressed = (await chip.getAttribute('aria-pressed')) === 'true';
    if (pressed !== data.slots.includes(slot)) await chip.click();
  }
  if (data.instructions) await page.getByTestId('treatment-instructions').fill(data.instructions);
}
