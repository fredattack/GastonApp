import { expect, Page, TestInfo } from '@playwright/test';
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));

export const API_URL =
  process.env.E2E_API_URL || 'http://localhost:3008/api/v1-0-0';

/** Dossier de l'API (pour remettre le foyer de démonstration à zéro). */
const API_DIR = process.env.GASTON_API_DIR || path.resolve(here, '../../../../../..');

const PASSWORD = process.env.DEMO_PASSWORD || 'demo-gaston';

export const PEOPLE = {
  camille: { email: 'camille@demo.gaston.test', name: 'Camille' },
  alex: { email: 'alex@demo.gaston.test', name: 'Alex' },
  dominique: { email: 'dominique@voisin.gaston.test', name: 'Dominique' },
} as const;

export type Person = keyof typeof PEOPLE;

/** Remet la base des parcours dans l'état du foyer de démonstration. */
export function resetDemo(): void {
  if (!fs.existsSync(path.join(API_DIR, 'artisan'))) {
    throw new Error(`API introuvable dans ${API_DIR} (variable GASTON_API_DIR)`);
  }
  execSync('php artisan migrate:fresh --seed --env=e2e --force', {
    cwd: API_DIR,
    stdio: 'pipe',
  });
}

export async function apiLogin(person: Person): Promise<{ token: string; userId: string }> {
  const response = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ email: PEOPLE[person].email, password: PASSWORD }),
  });
  if (!response.ok) {
    throw new Error(`Connexion de ${person} refusée : ${response.status}`);
  }
  const body = await response.json();
  return { token: body.data.token, userId: String(body.data.user.id) };
}

export async function api<T = unknown>(
  person: Person,
  method: string,
  url: string,
  data?: unknown,
): Promise<{ status: number; body: T }> {
  const { token } = await apiLogin(person);
  const response = await fetch(`${API_URL}${url}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const text = await response.text();
  let body: unknown = text;
  try {
    body = JSON.parse(text);
  } catch {
    // réponse sans JSON
  }
  return { status: response.status, body: body as T };
}

/** Ouvre l'application déjà connectée en tant que la personne donnée. */
export async function openAs(page: Page, person: Person, url = '/'): Promise<void> {
  const { token, userId } = await apiLogin(person);
  await page.addInitScript(
    ([t, id]) => {
      if (!sessionStorage.getItem('e2e_logged_out')) {
        localStorage.setItem('auth_token', t);
        localStorage.setItem('auth_user_id', id);
      }
    },
    [token, userId],
  );
  await page.goto(url);
}

/** Connexion par le formulaire, comme une vraie personne. */
export async function loginThroughForm(page: Page, person: Person): Promise<void> {
  await page.goto('/login');
  await page.locator('input[type=email]').fill(PEOPLE[person].email);
  await page.locator('input[type=password]').fill(PASSWORD);
  await page.locator('button[type=submit]').click();
  await expect(page).not.toHaveURL(/\/login/);
}

/** Aucune page ne doit planter : erreurs JavaScript et réponses 5xx relevées. */
export function watchForCrashes(page: Page): string[] {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(`erreur page : ${error.message}`));
  page.on('response', (response) => {
    if (response.status() >= 500) {
      problems.push(`${response.status()} ${response.url()}`);
    }
  });
  return problems;
}

const WIDTH_NAMES: Record<number, string> = { 390: 'telephone-390', 820: 'tablette-820', 1440: 'ordinateur-1440' };

/**
 * Capture rangée dans front/preuves/<dossier>/<nom>-<largeur>.png.
 * Le dossier est de la forme « phase-1/feuille ».
 */
export async function capture(page: Page, testInfo: TestInfo, folder: string, name: string, fullPage = false): Promise<void> {
  const width = page.viewportSize()?.width ?? 0;
  const dir = path.resolve(here, '../../../../../preuves', folder);
  fs.mkdirSync(dir, { recursive: true });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
  await page.screenshot({
    path: path.join(dir, `${name}-${WIDTH_NAMES[width] ?? width}.png`),
    fullPage,
    animations: 'disabled',
  });
  void testInfo;
}

/** Rien ne déborde : pas de défilement horizontal de la page. */
export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, 'la page ne doit pas déborder en largeur').toBeLessThanOrEqual(1);
}
