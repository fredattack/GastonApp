import { test, expect } from '@playwright/test';
import {
  api,
  capture,
  expectNoHorizontalOverflow,
  houseDay,
  lineOf,
  markMeal,
  markWholeDay,
  openAs,
  resetDemo,
  sheetOf,
  shownSlot,
} from '../support/demo';
import { petId } from '../frp-25/support';
import { createTreatment } from '../onglet-soins/support';

const FOLDER = 'aujourdhui';

test.describe('Captures : page Aujourd\'hui', () => {
  test.beforeEach(() => resetDemo());

  test('la journée du foyer, puis la feuille au même moment', async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    await markWholeDay('camille', houseDay(1));
    const mina = await petId('camille', 'Mina');
    await createTreatment('Marley', 'Cortivet', '1/2', 'comprimé', ['morning', 'evening'], { ends_on: houseDay(-4) });
    await createTreatment('Pablo', 'Cortivet', '1/2', 'comprimé', ['morning', 'evening'], { ends_on: houseDay(-4) });
    await createTreatment('Mina', 'Semintra', '1', 'ml', ['morning', 'evening']);

    const sheet = await sheetOf('camille');
    const slot = shownSlot(sheet);
    const care = (sheet as unknown as { care: Record<string, Array<{ treatment_id: number; pet_name: string; medication: string }>> }).care[slot];
    const pablo = care.find((item) => item.pet_name === 'Pablo')!;
    const minaCare = care.find((item) => item.pet_name === 'Mina')!;
    await api('camille', 'POST', '/treatments/doses', { doses: [{ treatment_id: pablo.treatment_id, meal_slot: slot }], not_taken: true });
    await api('camille', 'POST', '/treatments/doses', { doses: [{ treatment_id: minaCare.treatment_id, meal_slot: slot }] });

    for (const label of ['Marley', 'Pablo', 'Mina & Suki']) await markMeal('camille', label, slot);
    const pepper = lineOf(await sheetOf('camille'), 'Pepper & Salt').meals.find((meal) => meal.slot === slot)!;
    await api('camille', 'POST', '/feeding/mark-unfinished', { schedule_ids: pepper.schedule_ids });

    const start = new Date();
    start.setDate(start.getDate() + 3);
    start.setHours(10, 30, 0, 0);
    await api('camille', 'POST', '/events', {
      title: 'Vétérinaire de Mina',
      type: 'appointment',
      start_date: start.toISOString(),
      is_recurring: false,
      is_full_day: false,
      petId: [mina],
    });

    await openAs(page, 'camille', '/aujourdhui');
    await expect(page.getByTestId('today-page')).toHaveAttribute('data-status', 'ready', { timeout: 20_000 });
    await expect(page.getByTestId('today-week-event')).toBeVisible();
    await expect(page.getByTestId('today-not-taken')).toBeVisible();
    await expect(page.getByTestId('today-unfinished')).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await capture(page, testInfo, FOLDER, '1-aujourdhui', true);

    await page.getByTestId('today-meals-current').click();
    await expect(page.getByTestId('sheet-page')).toBeVisible();
    await expect(page.getByTestId('slot-progress')).toBeVisible();
    await capture(page, testInfo, FOLDER, '2-la-feuille-au-meme-moment');

    await page.goto('/plus');
    await expect(page.getByTestId('plus-animaux')).toBeVisible();
    await capture(page, testInfo, FOLDER, '3-plus-avec-animaux');
  });
});
