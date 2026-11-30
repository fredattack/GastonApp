import { expect, Page } from '@playwright/test';
import { api } from '../support/demo';

export const menu = (page: Page) => page.getByTestId('pet-menu');

export const menuLine = (page: Page, food: string) =>
  page.locator(`[data-testid="pet-menu-line"][data-food="${food}"]`);

export const text = async (locator: ReturnType<Page['locator']>): Promise<string> =>
  ((await locator.first().innerText()) ?? '').replace(/\s+/g, ' ').trim();

export async function addPet(name: string, species: 'dog' | 'cat' = 'dog'): Promise<number> {
  const { status, body } = await api<{ id?: number; data?: { id: number } }>('camille', 'POST', '/pets', {
    name,
    species,
    is_active: true,
  });
  expect(status).toBe(201);
  return (body.id ?? body.data?.id) as number;
}

export async function openMenuTab(page: Page, petId: number): Promise<void> {
  await page.goto(`/content/pets/${petId}`);
  await page.getByTestId('pet-tab-fooding').click();
  await expect(menu(page)).toHaveAttribute('data-status', 'ready');
}

export async function dictateFromTab(page: Page, phrase: string): Promise<void> {
  await page.evaluate((said) => {
    (window as unknown as { __phrase?: string }).__phrase = said;
  }, phrase);
  await page.getByTestId('pet-menu-dictate').click();
  await expect(page.getByTestId('voice-sheet')).toBeVisible();
  await page.getByTestId('voice-mic').click();
  await expect(page.getByTestId('voice-text')).toHaveValue(phrase);
  await page.getByTestId('voice-mic').click();
  await expect(page.getByTestId('voice-outcome')).toBeVisible();
}
