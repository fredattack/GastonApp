import { expect, Page } from '@playwright/test';
import { api, houseDay } from '../support/demo';

export interface Reminder {
  id: number;
  at: string;
  title: string;
  pet_names: string[];
  is_done: boolean;
}

export async function remindersToday(): Promise<Reminder[]> {
  const { body } = await api<{ leftover_reminders: Reminder[] }>('camille', 'GET', '/feeding/sheet');
  return body.leftover_reminders;
}

export async function mealsOfMorning(): Promise<string[]> {
  const { body } = await api<{ slots: { morning: { items: { pet_name: string; is_done: boolean; unfinished: boolean }[] } } }>(
    'camille',
    'GET',
    '/feeding/today',
  );
  return body.slots.morning.items
    .filter((item) => item.is_done)
    .map((item) => `${item.pet_name} ${item.unfinished ? 'pas fini' : 'mangé'}`)
    .sort();
}

export async function agendaTitles(): Promise<string[]> {
  const day = houseDay();
  const { body } = await api<unknown>(
    'camille',
    'GET',
    `/events/for-calendar?filters[start_date]=${day} 00:00:00&filters[end_date]=${day} 23:59:59`,
  );
  return JSON.stringify(body).match(/Donner le reste de la portion à [^"]+/g) ?? [];
}

export function laterClock(proposed: string): string {
  return proposed === '23:40' ? '23:45' : '23:40';
}

export async function openMealEnd(page: Page): Promise<void> {
  await page.getByTestId('slot-morning').click();
  await page.getByTestId('slot-unfinished').click();
  await expect(page.getByTestId('meal-end')).toBeVisible();
}

export const ALL_MORNING = [
  'Athos', 'Azur', 'Biscotte', 'Caramel', 'Domino', 'Filou', 'Grisou', 'Hermine', 'Lewis', 'Marley', 'Mina', 'Pablo', 'Pepper', 'Salt', 'Suki', 'Écume',
];
