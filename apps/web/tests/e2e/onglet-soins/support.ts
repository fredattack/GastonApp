import { expect as baseExpect, Page } from '@playwright/test';
import { api, openAs } from '../support/demo';
import { petId } from '../frp-25/support';

export const LOADED = 60_000;

export const expect = baseExpect.configure({ timeout: 20_000 });

export const treatmentRow = (page: Page, medication: string) => page.getByTestId(`pet-treatment-${medication}`);

export async function createTreatment(pet: string, medication: string, quantity: string, unit: string, slots: string[], extra: Record<string, unknown> = {}): Promise<void> {
  const id = await petId('camille', pet);
  const { status } = await api('camille', 'POST', '/treatments', { pet_ids: [id], medication, quantity, unit, meal_slots: slots, ...extra });
  expect(status).toBe(201);
}

export async function openCares(page: Page, pet: string): Promise<void> {
  const id = await petId('camille', pet);
  await openAs(page, 'camille', `/content/pets/${id}?onglet=soins`);
  await expect(page.getByTestId('pet-care-tab')).toBeVisible({ timeout: LOADED });
}

export async function openPetMenu(page: Page, pet: string): Promise<void> {
  await page.getByTestId(`pet-card-${pet}`).getByLabel('Actions').click();
}

export async function openPetsList(page: Page, pet = 'Marley'): Promise<void> {
  await openAs(page, 'camille', '/content/pets');
  await expect(page.getByTestId(`pet-card-${pet}`)).toBeVisible({ timeout: LOADED });
}
