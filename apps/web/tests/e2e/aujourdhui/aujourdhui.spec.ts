import { test, expect, Page } from '@playwright/test';
import {
  api,
  expectNoHorizontalOverflow,
  houseDay,
  line,
  loginThroughForm,
  markWholeDay,
  openAs,
  resetDemo,
  sheetOf,
  sheetReady,
  watchForCrashes,
} from '../support/demo';
import { createTreatment } from '../onglet-soins/support';

const sheetProgress = async (page: Page): Promise<string> => {
  await page.goto('/repas');
  await sheetReady(page);
  const text = (await page.getByTestId('slot-progress').innerText()).replace(/\s+/g, ' ');
  const [done, total] = text.match(/\d+/g) ?? [];
  return `${done}/${total}`;
};

const todayReady = async (page: Page): Promise<void> => {
  await expect(page.getByTestId('today-page')).toHaveAttribute('data-status', 'ready', { timeout: 20_000 });
};

const counter = (page: Page, id: string) => page.getByTestId(`${id}-value`);

test.describe('Page Aujourd\'hui', () => {
  test.beforeEach(() => resetDemo());

  test('la connexion ouvre la page Aujourd\'hui, entrée active dans la navigation', async ({ page }) => {
    const problems = watchForCrashes(page);
    await loginThroughForm(page, 'camille');
    await expect(page).toHaveURL(/\/$/);
    await todayReady(page);
    await expect(page.getByRole('heading', { level: 1, name: 'Aujourd\'hui' })).toBeVisible();
    await expect(page.getByTestId('nav-aujourdhui')).toHaveAttribute('aria-current', 'page');
    await expect(page.getByTestId('nav-repas')).not.toHaveAttribute('aria-current', 'page');
    await expectNoHorizontalOverflow(page);
    expect(problems).toEqual([]);
  });

  test('l\'ancienne adresse /aujourdhui mène à l\'accueil', async ({ page }) => {
    await openAs(page, 'camille', '/aujourdhui');
    await expect(page).toHaveURL(/\/$/);
    await todayReady(page);
  });

  test('une adresse inconnue affiche la page introuvable', async ({ page }) => {
    const problems = watchForCrashes(page);
    await openAs(page, 'camille', '/nulle-part');
    await expect(page.getByTestId('not-found-page')).toBeVisible();
    await page.getByTestId('not-found-home').click();
    await todayReady(page);
    expect(problems).toEqual([]);
  });

  test('les chiffres égalent ceux de la feuille, avant et après une coche', async ({ page }) => {
    await openAs(page, 'camille', '/repas');
    const before = await sheetProgress(page);

    await page.goto('/');
    await todayReady(page);
    await expect(counter(page, 'today-meals-current')).toHaveText(before);
    const [, total] = before.split('/');
    await expect(page.getByTestId('today-unchecked')).toContainText(`${total} repas`);

    await page.goto('/repas');
    await sheetReady(page);
    await line(page, 'Marley').getByTestId('line-check').click();
    await expect(line(page, 'Marley').getByTestId('line-check')).toHaveAttribute('aria-pressed', 'true');
    const after = await sheetProgress(page);
    expect(after).not.toBe(before);

    await page.goto('/');
    await todayReady(page);
    await expect(counter(page, 'today-meals-current')).toHaveText(after);
    await expect(page.getByTestId('today-unchecked')).not.toContainText('Marley');
  });

  test('hier, soins pas pris, pas finis et fin de traitement de la semaine', async ({ page }) => {
    await markWholeDay('camille', houseDay(1));
    const yesterday = await sheetOf('camille', houseDay(1));
    const expected = yesterday.lines.filter((item) => item.is_active).flatMap((item) => item.meals).filter((meal) => !meal.check_with).length;

    const endsOn = houseDay(-3);
    await createTreatment('Marley', 'Cortivet', '1/2', 'comprimé', ['morning', 'evening'], { ends_on: endsOn });
    const sheet = await sheetOf('camille');
    const slot = sheet.current_slot === 'evening' ? 'evening' : 'morning';
    const care = (sheet as unknown as { care: Record<string, Array<{ treatment_id: number; medication: string }>> }).care[slot];
    const cortivet = care.find((item) => item.medication === 'Cortivet')!;
    expect((await api('camille', 'POST', '/treatments/doses', { doses: [{ treatment_id: cortivet.treatment_id, meal_slot: slot }], not_taken: true })).status).toBeLessThan(300);

    await openAs(page, 'camille', '/');
    await todayReady(page);
    await expect(page.getByTestId('today-yesterday')).toContainText('Tous les repas donnés');
    await expect(page.getByTestId('today-yesterday-meals')).toHaveText(`${expected}/${expected}`);
    await expect(page.getByTestId('today-not-taken')).toContainText('Marley n\'a pas pris Cortivet');
    await expect(counter(page, 'today-care-current')).toHaveText('0/1');
    await expect(page.getByTestId('today-week-treatment')).toContainText('Fin du Cortivet de Marley');

    await page.getByTestId('today-week-treatment').click();
    await expect(page).toHaveURL(/\/content\/pets\/\d+\?onglet=soins/);
  });

  test('« Quoi sortir » ouvre le calcul de la feuille sur le repas suivant', async ({ page }) => {
    await openAs(page, 'camille', '/');
    await todayReady(page);
    const first = page.locator('[data-testid^="today-takeout-"]').first();
    await expect(first).toBeVisible();
    await first.click();
    await expect(page.getByTestId('box-calculator')).toBeVisible();
    await expect(page).toHaveURL(/\/feuille$/);
  });

  test('l\'entrée active est la bonne sur chaque page', async ({ page }) => {
    await openAs(page, 'camille', '/');
    for (const [url, id] of [
      ['/', 'aujourdhui'],
      ['/repas', 'repas'],
      ['/feuille', 'repas'],
      ['/ai-assistant', 'assistant'],
      ['/plus', 'plus'],
      ['/foyer', null],
    ] as const) {
      await page.goto(url);
      await page.waitForLoadState('networkidle');
      const current = page.getByTestId('app-nav').locator('[aria-current="page"]');
      if (id) {
        await expect(current, url).toHaveCount(1);
        await expect(current, url).toHaveAttribute('data-testid', `nav-${id}`);
      } else {
        await expect(current, url).toHaveCount(0);
      }
    }
    await page.goto('/calendar');
    await expect(page.getByTestId('tab-agenda')).toHaveAttribute('aria-current', 'page');
    await expect(page.getByTestId('mobile-tab-bar').locator('[aria-current="page"]')).toHaveCount(1);
  });
});
