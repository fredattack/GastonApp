import { expect, Page } from '@playwright/test';
import { openAs, sheetReady, Slot } from '../support/demo';
import { petId } from '../frp-25/support';

export async function openSheetWithThreeMeals(page: Page): Promise<void> {
  await openAs(page, 'camille', '/feuille');
  await sheetReady(page);
  for (const slot of ['morning', 'noon', 'evening'] as Slot[]) {
    await expect(page.getByTestId(`slot-${slot}`)).toBeVisible();
  }
}

export async function allDoneFitsTheScreen(page: Page): Promise<void> {
  const width = page.viewportSize()?.width ?? 0;
  const box = await page.getByTestId('slot-all-done').boundingBox();
  expect(box, 'le bouton « Tout est donné » est affiché').not.toBeNull();
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width);
}

export async function openPetCard(page: Page, pet: string, tab = ''): Promise<void> {
  const id = await petId('camille', pet);
  await openAs(page, 'camille', `/content/pets/${id}${tab ? `?onglet=${tab}` : ''}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}
