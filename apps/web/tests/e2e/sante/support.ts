import { expect, Page } from '@playwright/test';
import { api, houseDay, lineOf, sheetOf } from '../support/demo';
import { petId } from '../frp-25/support';

interface Proposal {
  dose_ids?: number[];
  feeding_log_ids?: number[];
  suggested_at: string;
}

const inDays = (days: number, clock: string): string => `${houseDay(-days)} ${clock}:00`;

export async function prescribe(pets: string[], medication: string, quantity: string, unit: string, slots: string[], extra: Record<string, unknown> = {}): Promise<void> {
  const ids = await Promise.all(pets.map((pet) => petId('camille', pet)));
  const { status } = await api('camille', 'POST', '/treatments', { pet_ids: ids, medication, quantity, unit, meal_slots: slots, ...extra });
  expect(status).toBe(201);
}

async function careId(pet: string, medication: string, slot: string): Promise<number> {
  const sheet = (await sheetOf('camille')) as unknown as { care: Record<string, { pet_name: string; medication: string; treatment_id: number }[]> };
  const item = sheet.care[slot].find((candidate) => candidate.pet_name === pet && candidate.medication === medication);
  if (!item) throw new Error(`Soin introuvable : ${pet} ${medication} ${slot}`);
  return item.treatment_id;
}

export async function giveCare(pet: string, medication: string, slot: string, notTaken = false): Promise<Proposal | null> {
  const treatmentId = await careId(pet, medication, slot);
  const { status, body } = await api<{ proposal: Proposal | null }>('camille', 'POST', '/treatments/doses', {
    doses: [{ treatment_id: treatmentId, meal_slot: slot }],
    ...(notTaken ? { not_taken: true } : {}),
  });
  expect(status).toBeLessThan(300);
  return body.proposal;
}

export async function seedHealth(): Promise<void> {
  await prescribe(['Marley', 'Pablo'], 'Cortivet', '1/2', 'comprimé', ['morning', 'evening'], { ends_on: houseDay(-6), instructions: 'Dans la pâtée' });
  await prescribe(['Mina'], 'Semintra', '1', 'ml', ['morning']);
  await giveCare('Marley', 'Cortivet', 'morning');
  const missed = await giveCare('Pablo', 'Cortivet', 'morning', true);
  if (missed?.dose_ids) {
    await api('camille', 'POST', '/treatments/reminders', { dose_ids: missed.dose_ids, remind_at: missed.suggested_at });
  }

  const pepperSalt = lineOf(await sheetOf('camille'), 'Pepper & Salt');
  const morning = pepperSalt.meals.find((meal) => meal.slot === 'morning')!;
  const { body } = await api<{ proposal: Proposal | null }>('camille', 'POST', '/feeding/mark-unfinished', {
    schedule_ids: morning.schedule_ids.slice(0, 1),
    eaten_schedule_ids: morning.schedule_ids.slice(1),
  });
  if (body.proposal?.feeding_log_ids) {
    await api('camille', 'POST', '/feeding/leftover-reminders', { feeding_log_ids: body.proposal.feeding_log_ids, remind_at: body.proposal.suggested_at });
  }

  const mina = await petId('camille', 'Mina');
  const cats = await Promise.all(['Azur', 'Biscotte', 'Caramel'].map((pet) => petId('camille', pet)));
  const event = async (title: string, type: string, start: string, pets: number[]): Promise<void> => {
    const fields = { title, type, petId: pets, is_recurring: false, is_full_day: false };
    const created = await api<{ data?: { id: number }; id?: number }>('camille', 'POST', '/events', { ...fields, start_date: inDays(1, '09:00') });
    expect(created.status).toBeLessThan(300);
    const id = created.body.data?.id ?? created.body.id;
    const moved = await api('camille', 'PUT', `/events/${id}`, { ...fields, start_date: start });
    expect(moved.status).toBeLessThan(300);
  };
  await event('Contrôle rénal', 'appointment', inDays(3, '10:30'), [mina]);
  await event('Vermifuge des chats', 'deworming', inDays(-2, '09:00'), cats);

  for (const [value, back] of [[4.1, 64], [4.0, 33], [3.8, 3]] as const) {
    const { status } = await api('camille', 'POST', '/metrics', { pet_id: mina, type: 'weight', value, measured_at: inDays(-back, '09:00') });
    expect(status).toBeLessThan(300);
  }
}

export async function openHealth(page: Page): Promise<void> {
  await page.goto('/sante');
  await expect(page.getByTestId('health-page')).toHaveAttribute('data-status', 'ready');
}

export const careRow = (page: Page, slot: number, pet: string, medication: string) =>
  page.getByTestId('health-care').getByTestId('care-block').nth(slot).getByTestId(`care-${pet}-${medication}`);
