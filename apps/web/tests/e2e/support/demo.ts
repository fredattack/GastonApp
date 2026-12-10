import { expect, Page, TestInfo } from '@playwright/test';
import { execFileSync, execSync } from 'child_process';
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
  sessions.clear();
}

export function recordWeight(person: Person, petId: number, value: number, measuredAt: string): void {
  const code = `\\App\\Models\\Metric::withoutGlobalScopes()->forceCreate(['pet_id' => ${petId}, 'owner_id' => \\App\\Models\\User::where('email', '${PEOPLE[person].email}')->value('id'), 'type' => 'weight', 'value' => ${value}, 'unit' => 'kg', 'measured_at' => '${measuredAt}']);`;
  execFileSync('php', ['artisan', 'tinker', '--env=e2e', `--execute=${code}`], { cwd: API_DIR, stdio: 'pipe' });
}

/** Sessions gardées pour les appels directs à l'API : la connexion est limitée par minute. */
const sessions = new Map<Person, { token: string; userId: string }>();

async function apiSession(person: Person, fresh = false): Promise<{ token: string; userId: string }> {
  const known = sessions.get(person);
  if (known && !fresh) return known;
  const session = await apiLogin(person);
  sessions.set(person, session);
  return session;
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
  const call = async (fresh: boolean) => {
    const { token } = await apiSession(person, fresh);
    return fetch(`${API_URL}${url}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: data === undefined ? undefined : JSON.stringify(data),
    });
  };
  let response = await call(false);
  if (response.status === 401) response = await call(true);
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
export async function openAs(page: Page, person: Person, url = '/repas'): Promise<void> {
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

/** Crée un foyer tout neuf (feuille vide) et renvoie de quoi s'y connecter. */
export async function newHousehold(name = 'Nouveau foyer'): Promise<{ token: string; userId: string; email: string }> {
  const email = `foyer-${Date.now()}-${Math.floor(Math.random() * 1e6)}@essai.gaston.test`;
  const response = await fetch(`${API_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ name, email, password: PASSWORD + '-long', password_confirmation: PASSWORD + '-long' }),
  });
  if (!response.ok) throw new Error(`Inscription refusée : ${response.status}`);
  const body = await response.json();
  return { token: body.data.token, userId: String(body.data.user.id), email };
}

export async function openWithToken(page: Page, token: string, userId: string, url = '/repas'): Promise<void> {
  await page.addInitScript(
    ([t, id]) => {
      localStorage.setItem('auth_token', t);
      localStorage.setItem('auth_user_id', id);
    },
    [token, userId],
  );
  await page.goto(url);
}

/** La feuille est affichée et à jour. */
export async function sheetReady(page: Page): Promise<void> {
  await expect(page.getByTestId('sheet-page')).toHaveAttribute('data-status', 'ready');
}

export const line = (page: Page, label: string) => page.locator(`[data-testid^="line-"][data-label="${label}"]`);

export type Slot = 'morning' | 'noon' | 'evening';

export interface MenuInput {
  /** Le libellé attendu de la ligne une fois le menu enregistré. */
  label: string;
  /** Animaux déjà connus du foyer, par leur nom. */
  pets?: string[];
  /** Un animal créé en même temps que son menu. */
  newPet?: { name: string; species?: 'dog' | 'cat' | 'other' };
  slots: Slot[];
  /** Grammes par repas, pour toute la ligne. */
  grams: string;
  /** « croquettes », « patee », ou le nom libre d'un autre aliment. */
  food: string;
  note?: string;
}

/** Ajoute un menu par l'écran, comme une vraie personne. */
export async function addMenu(page: Page, data: MenuInput): Promise<void> {
  const first = page.getByTestId('sheet-add-first');
  await (await first.isVisible() ? first : page.getByTestId('sheet-add')).click();
  const editor = page.getByTestId('line-editor');
  for (const name of data.pets ?? []) {
    await editor.locator(`[data-pet="${name}"]`).click();
  }
  if (data.newPet) {
    const chip = page.getByTestId('editor-new-pet');
    if ((await chip.getAttribute('aria-pressed')) !== 'true') await chip.click();
    await page.getByTestId('editor-new-pet-name').fill(data.newPet.name);
    await page.getByTestId('editor-new-pet-species').selectOption(data.newPet.species ?? 'dog');
  }
  for (const slot of ['morning', 'noon', 'evening'] as const) {
    const chip = page.getByTestId(`editor-slot-${slot}`);
    const pressed = (await chip.getAttribute('aria-pressed')) === 'true';
    if (pressed !== data.slots.includes(slot)) await chip.click();
  }
  await page.getByTestId('editor-grams').fill(data.grams);
  if (data.food === 'croquettes' || data.food === 'patee') {
    await page.getByTestId(`editor-food-${data.food}`).click();
  } else {
    await page.getByTestId('editor-food-other').click();
    await page.getByTestId('editor-food-name').fill(data.food);
  }
  if (data.note) await page.getByTestId('editor-note').fill(data.note);
  await page.getByTestId('editor-save').click();
  await expect(line(page, data.label)).toBeVisible();
}

export interface ApiMeal {
  slot: Slot;
  quantity: number;
  schedule_ids: number[];
  total: number;
  done: number;
  check: { by: string; at: string } | null;
}

export interface ApiLine {
  id: string;
  label: string;
  pet_ids: number[];
  food_type: string;
  food_key: string;
  note: string | null;
  is_active: boolean;
  meals_per_day: number;
  quantity_per_meal: number | null;
  schedule_ids: number[];
  meals: ApiMeal[];
}

export interface ApiSheet {
  date: string;
  current_slot: Slot;
  lines: ApiLine[];
  totals: { by_food: Array<{ key: string; food_type: string; quantity: number }>; all: number };
  settings: Record<string, unknown>;
}

export const houseDay = (back = 0): string =>
  new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Brussels' }).format(new Date(Date.now() - back * 24 * 3600 * 1000));

/** La feuille telle que l'API la calcule pour cette personne. */
export async function sheetOf(person: Person, date?: string): Promise<ApiSheet> {
  const response = await api<ApiSheet>(person, 'GET', `/feeding/sheet${date ? `?date=${date}` : ''}`);
  if (response.status !== 200) throw new Error(`Feuille illisible pour ${person} : ${response.status}`);
  return response.body;
}

/** Le repas que la feuille et le mode mur montrent d'office à cette heure (le foyer de démonstration n'a pas de repas de midi). */
export const shownSlot = (sheet: ApiSheet): Slot => (sheet.current_slot === 'evening' ? 'evening' : 'morning');

export const lineOf = (sheet: ApiSheet, label: string): ApiLine => {
  const found = sheet.lines.find((item) => item.label === label);
  if (!found) throw new Error(`Ligne « ${label} » absente de la feuille`);
  return found;
};

export const totalOf = (sheet: ApiSheet, key: string): number | undefined =>
  sheet.totals.by_food.find((item) => item.key === key)?.quantity;

/** Marque un repas comme donné par l'API, au nom de la personne (pour préparer un parcours). */
export async function markMeal(
  person: Person,
  label: string,
  slot: Slot,
  options: { date?: string; at?: string } = {},
): Promise<number> {
  const date = options.date ?? houseDay();
  const meal = lineOf(await sheetOf(person, date), label).meals.find((item) => item.slot === slot);
  if (!meal) throw new Error(`« ${label} » n'a pas de repas ${slot}`);
  const response = await api(person, 'POST', '/feeding/mark-batch', {
    schedule_ids: meal.schedule_ids,
    date,
    ...(options.at ? { fed_at: options.at } : {}),
  });
  return response.status;
}

/** Marque tous les repas d'un jour comme donnés. */
export async function markWholeDay(person: Person, date: string): Promise<void> {
  const sheet = await sheetOf(person, date);
  await api(person, 'POST', '/feeding/mark-batch', {
    schedule_ids: sheet.lines.filter((item) => item.is_active).flatMap((item) => item.schedule_ids),
    date,
  });
}

/**
 * Lisibilité mesurée dans la page : corps d'au moins 16 px, zones tactiles d'au moins 44 px,
 * contraste du texte d'au moins 4,5:1. Renvoie la liste des manquements.
 */
export async function legibilityProblems(page: Page, rootSelector = '#root'): Promise<string[]> {
  return page.evaluate((selector) => {
    const problems: string[] = [];
    const root = document.querySelector(selector);
    if (!root) return ['racine introuvable'];
    const visible = (el: Element) => {
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none' && Number(style.opacity) > 0.05;
    };
    const parse = (color: string): [number, number, number, number] => {
      const m = color.match(/rgba?\(([^)]+)\)/);
      if (!m) return [0, 0, 0, 0];
      const parts = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
      return [parts[0], parts[1], parts[2], parts[3] === undefined ? 1 : parts[3]];
    };
    const lum = ([r, g, b]: number[]) => {
      const f = (c: number) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const background = (el: Element | null): number[] => {
      let node: Element | null = el;
      while (node) {
        const [r, g, b, a] = parse(getComputedStyle(node).backgroundColor);
        if (a > 0.9) return [r, g, b];
        node = node.parentElement;
      }
      return [255, 255, 255];
    };
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const seen = new Set<Element>();
    while (walker.nextNode()) {
      const text = (walker.currentNode.textContent || '').trim();
      const el = walker.currentNode.parentElement;
      if (!text || !el || seen.has(el) || !visible(el)) continue;
      if (el.closest('.sr-only')) continue;
      seen.add(el);
      const style = getComputedStyle(el);
      const size = parseFloat(style.fontSize);
      if (size < 15.9) problems.push(`texte de ${size.toFixed(1)} px : « ${text.slice(0, 30)} »`);
      const fg = parse(style.color);
      const ratio = (() => {
        const a = lum(fg) + 0.05; const b = lum(background(el)) + 0.05;
        return a > b ? a / b : b / a;
      })();
      if (fg[3] > 0.1 && ratio < 4.5) problems.push(`contraste ${ratio.toFixed(2)} : « ${text.slice(0, 30)} »`);
    }
    root.querySelectorAll('button, a[href], input, select, [role="tab"], [role="radio"], [role="switch"]').forEach((el) => {
      if (!visible(el) || (el as HTMLElement).tabIndex === -1) return;
      const rect = el.getBoundingClientRect();
      if (rect.width < 43.5 || rect.height < 43.5) {
        problems.push(`zone tactile ${Math.round(rect.width)}x${Math.round(rect.height)} : « ${(el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 30)} »`);
      }
    });
    return problems;
  }, rootSelector);
}
