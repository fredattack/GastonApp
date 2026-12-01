import { expect, Page } from '@playwright/test';
import { recordedMeals } from '../frp-25/support';

export async function openVoice(page: Page): Promise<void> {
  await page.getByTestId('sheet-voice').click();
  await expect(page.getByTestId('voice-sheet')).toBeVisible();
}

export async function write(page: Page, phrase: string): Promise<void> {
  await page.getByTestId('voice-text').fill(phrase);
  await page.getByTestId('voice-send').click();
  await expect(page.getByTestId('voice-outcome')).toBeVisible();
}

export async function checkedToday(): Promise<string[]> {
  const meals = [...(await recordedMeals('camille', 'morning')), ...(await recordedMeals('camille', 'evening'))];
  return meals.filter((meal) => meal.is_done).map((meal) => `${meal.pet_name} ${meal.meal_slot}`).sort();
}

export async function refuseMicrophone(page: Page): Promise<void> {
  await page.addInitScript(() => {
    class RefusedRecognition {
      lang = '';
      onstart: (() => void) | null = null;
      onresult: ((event: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      onerror: ((event: { error: string }) => void) | null = null;
      start() {
        setTimeout(() => this.onerror?.({ error: 'not-allowed' }), 20);
        setTimeout(() => this.onend?.(), 30);
      }
      stop() {
        setTimeout(() => this.onend?.(), 10);
      }
    }
    for (const name of ['SpeechRecognition', 'webkitSpeechRecognition']) {
      Object.defineProperty(window, name, { value: RefusedRecognition, configurable: true, writable: true });
    }
  });
}

export const DOGS = ['Pepper & Salt', 'Marley', 'Pablo', 'Lewis', 'Athos'];
