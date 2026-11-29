import { expect, Page } from '@playwright/test';
import { api, Person } from '../support/demo';

export const row = (page: Page, label: string) => page.locator(`[data-testid^="line-"][data-label="${label}"]`);

/**
 * Remplace le micro du navigateur par une doublure : « parler » rend la phrase donnée.
 * Tout le reste (envoi, assistant, écriture des menus) est réel.
 */
export async function fakeMicrophone(page: Page): Promise<void> {
  await page.addInitScript(() => {
    class FakeRecognition {
      lang = '';
      onstart: (() => void) | null = null;
      onresult: ((event: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      start() {
        setTimeout(() => this.onstart?.(), 10);
        setTimeout(() => {
          const said = (window as unknown as { __phrase?: string }).__phrase ?? '';
          this.onresult?.({ results: [[{ transcript: said }]] });
        }, 40);
      }
      stop() {
        setTimeout(() => this.onend?.(), 10);
      }
    }
    for (const name of ['SpeechRecognition', 'webkitSpeechRecognition']) {
      Object.defineProperty(window, name, { value: FakeRecognition, configurable: true, writable: true });
    }
  });
}

/** Dit une phrase dans le micro de l'écran des repas, et attend la réponse de l'assistant. */
export async function say(page: Page, phrase: string): Promise<void> {
  await page.evaluate((text) => {
    (window as unknown as { __phrase?: string }).__phrase = text;
  }, phrase);
  await page.getByTestId('sheet-voice').click();
  await expect(page.getByTestId('voice-sheet')).toBeVisible();
  await page.getByTestId('voice-mic').click();
  await expect(page.getByTestId('voice-text')).toHaveValue(phrase);
  await page.getByTestId('voice-mic').click();
  await expect(page.getByTestId('voice-outcome')).toBeVisible();
}

interface TodayItem {
  schedule_id: number;
  pet_name: string;
  pet_species: string;
  meal_slot: string;
  is_done: boolean;
  fed_by: string | null;
}

/** Les repas enregistrés du jour, lus dans l'API des repas (celle d'avant la feuille). */
export async function recordedMeals(person: Person, slot: string, species?: string) {
  const { body } = await api<{ slots: Record<string, { items: TodayItem[] }> }>(person, 'GET', '/feeding/today');
  return body.slots[slot].items
    .filter((item) => !species || item.pet_species === species)
    .map(({ schedule_id, pet_name, meal_slot, is_done, fed_by }) => ({ schedule_id, pet_name, meal_slot, is_done, fed_by }))
    .sort((a, b) => a.schedule_id - b.schedule_id);
}

export async function petId(person: Person, name: string): Promise<number> {
  const { body } = await api<{ data?: { id: number; name: string }[] } | { id: number; name: string }[]>(person, 'GET', '/pets');
  const list = Array.isArray(body) ? body : (body.data ?? []);
  const pet = list.find((item) => item.name === name);
  if (!pet) throw new Error(`Animal introuvable : ${name}`);
  return pet.id;
}

/** Aucune image cassée, aucune ressource refusée, aucune erreur de page. */
export function watchAssets(page: Page, external: string[] = []): string[] {
  const problems: string[] = [];
  const ours = (url: string) => /^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(url);
  page.on('pageerror', (error) => problems.push(`erreur page : ${error.message}`));
  page.on('requestfailed', (request) => {
    if (!['image', 'font', 'stylesheet', 'script'].includes(request.resourceType())) return;
    if (ours(request.url())) problems.push(`ressource non chargée : ${request.url()}`);
    else external.push(request.url());
  });
  page.on('response', (response) => {
    const type = response.request().resourceType();
    if (response.status() >= 400 && ['image', 'font', 'stylesheet', 'script'].includes(type)) {
      problems.push(`${response.status()} ${response.url()}`);
    }
    if (response.status() >= 500) problems.push(`${response.status()} ${response.url()}`);
  });
  return problems;
}

export async function brokenImages(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Array.from(document.images)
      .filter((image) => image.complete && image.naturalWidth === 0)
      .map((image) => image.currentSrc || image.src),
  );
}

/** Icônes vides : un SVG affiché sans aucun tracé. */
export async function emptyIcons(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      Array.from(document.querySelectorAll('svg')).filter((svg) => {
        const box = svg.getBoundingClientRect();
        return box.width > 0 && box.height > 0 && svg.querySelectorAll('path, circle, rect, line, polyline, polygon, use, ellipse').length === 0;
      }).length,
  );
}
