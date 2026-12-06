import { expect, Page } from '@playwright/test';
import { api } from '../support/demo';
import { petId } from '../frp-25/support';

export const treatmentRow = (page: Page, medication: string) => page.getByTestId(`pet-treatment-${medication}`);

export async function createTreatment(pet: string, medication: string, quantity: string, unit: string, slots: string[], extra: Record<string, unknown> = {}): Promise<void> {
  const id = await petId('camille', pet);
  const { status } = await api('camille', 'POST', '/treatments', { pet_ids: [id], medication, quantity, unit, meal_slots: slots, ...extra });
  expect(status).toBe(201);
}

export async function openCares(page: Page, pet: string): Promise<void> {
  const id = await petId('camille', pet);
  await page.goto(`/content/pets/${id}?onglet=soins`);
  await expect(page.getByTestId('pet-care-tab')).toBeVisible();
}

export async function openPetMenu(page: Page, pet: string): Promise<void> {
  await page.getByTestId(`pet-card-${pet}`).getByLabel('Actions').click();
}
