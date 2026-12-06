import { expect, Page } from '@playwright/test';
import { openAs } from '../support/demo';

export const FRED_SAID =
  "il me reste 40 g de dur et 910 g de mou, les boudins de dur font 800 g, le boudin de mou fait 1 kg, qu'est-ce que je dois sortir pour nourrir tout le monde aujourd'hui";

export async function askAssistant(page: Page, phrase: string): Promise<void> {
  await openAs(page, 'camille', '/ai-assistant');
  const input = page.getByTestId('chat-input');
  await input.fill(phrase);
  await input.press('Enter');
  await expect(page.getByTestId('assistant-opening')).toBeVisible();
}

export const cell = (page: Page, what: string, key: string) => page.getByTestId(`assistant-opening-${what}-${key}`);
