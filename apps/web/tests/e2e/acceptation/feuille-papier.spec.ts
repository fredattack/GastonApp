import { test, expect, Page } from '@playwright/test';
import {
  addLine,
  api,
  line,
  newHousehold,
  openAs,
  openWithToken,
  resetDemo,
  sheetReady,
} from '../support/demo';

/**
 * Les cas d'acceptation « feuille papier » de l'audit qualité (A1 à A14),
 * devenus des tests. Aucun ne portait sur l'impression.
 * A12 (sans réseau) est dans feuille-papier.offline.spec.ts.
 */
const PAPER = [
  { label: 'Pepper & Salt', meals: 2, grams: '50', type: 'dur' },
  { label: 'Marley', meals: 2, grams: '220', type: 'mou' },
  { label: 'Pablo', meals: 2, grams: '400', type: 'dur' },
  { label: 'Lewis', meals: 1, grams: '160', type: 'mou' },
  { label: 'Athos', meals: 1, grams: '200', type: 'dur' },
  { label: '8 chats', meals: 1, grams: '50', type: 'dur' },
  { label: '2 chats', meals: 2, grams: '15', type: 'dur' },
] as const;

test.describe('Acceptation : remplacer la feuille papier', () => {
  test.describe('en partant d\'un foyer tout neuf', () => {
    let page: Page;

    test.beforeAll(async ({ browser }) => {
      resetDemo();
      const household = await newHousehold('Delphine');
      page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'fr-BE', timezoneId: 'Europe/Brussels' })).newPage();
      await openWithToken(page, household.token, household.userId, '/');
      await sheetReady(page);
    });

    test('A1 : créer un animal par le formulaire', async () => {
      await page.goto('/content/pets/create');
      await page.locator('input[name=name]').fill('Marley');
      await page.getByRole('button', { name: 'Enregistrer' }).click();
      await expect(page).toHaveURL(/\/content\/pets$/);
      await expect(page.getByText('Marley').first()).toBeVisible();
      await page.goto('/');
      await sheetReady(page);
    });

    test('A2 : la ligne partagée « Pepper & Salt : 2 x 50 g »', async () => {
      await addLine(page, PAPER[0]);
      await expect(line(page, 'Pepper & Salt').getByTestId('line-quantity')).toHaveText('2 × 50 g');
      await expect(page.getByTestId('total-dur')).toHaveText('100 g');
    });

    test('A3 : les lignes de groupe « 8 chats : 50 g » et « 2 chats : 2 x 15 g »', async () => {
      await addLine(page, PAPER[5]);
      await addLine(page, PAPER[6]);
      await expect(line(page, '8 chats').getByTestId('line-quantity')).toHaveText('50 g');
      await expect(line(page, '2 chats').getByTestId('line-quantity')).toHaveText('2 × 15 g');
      await expect(page.getByTestId('total-dur')).toHaveText('180 g');
    });

    test('A4 : saisir les autres rations depuis l\'écran', async () => {
      for (const item of [PAPER[1], PAPER[2], PAPER[3], PAPER[4]]) await addLine(page, item);
      await expect(page.getByTestId('line-label')).toHaveCount(7);
    });

    test('A5 : un ou deux repas par jour', async () => {
      await expect(line(page, 'Marley').getByTestId('line-quantity')).toHaveText('2 × 220 g');
      await expect(line(page, 'Lewis').getByTestId('line-quantity')).toHaveText('160 g');
      await page.getByTestId('slot-soir').click();
      await expect(line(page, 'Marley').getByTestId('line-check')).toBeVisible();
      await page.getByTestId('slot-matin').click();
    });

    test('A6 : dur et mou sont deux valeurs fermées', async () => {
      await expect(line(page, 'Marley').getByTestId('line-type')).toHaveText('mou');
      await expect(line(page, 'Pablo').getByTestId('line-type')).toHaveText('dur');
      await page.getByTestId('sheet-add').click();
      await expect(page.getByTestId('line-editor').getByRole('radiogroup', { name: 'Type d\'aliment' }).getByRole('radio')).toHaveCount(2);
      await page.keyboard.press('Escape');
    });

    test('A7 : les totaux du jour se calculent seuls, 600 g mou et 1180 g dur', async () => {
      await expect(page.getByTestId('total-mou')).toHaveText('600 g');
      await expect(page.getByTestId('total-dur')).toHaveText('1180 g');
    });

    test('A8 : modifier Pablo en quelques secondes, les deux repas d\'un coup', async () => {
      const start = Date.now();
      await line(page, 'Pablo').getByTestId('line-quantity').click();
      for (const key of ['3', '6', '5']) await page.getByTestId(`pad-key-${key}`).click();
      await page.getByTestId('pad-save').click();
      await expect(line(page, 'Pablo').getByTestId('line-quantity')).toHaveText('2 × 365 g');
      await expect(page.getByTestId('total-dur')).toHaveText('1110 g');
      expect(Date.now() - start).toBeLessThan(10_000);
    });
  });

  test.describe('dans le foyer de démonstration', () => {
    test.beforeEach(() => resetDemo());

    test('A9 : cocher un repas, l\'annuler, puis tout cocher d\'un toucher', async ({ page }) => {
      await openAs(page, 'camille', '/');
      await sheetReady(page);

      await line(page, 'Marley').getByTestId('line-check').click();
      await expect(line(page, 'Marley').getByTestId('line-check')).toHaveAttribute('aria-pressed', 'true');
      await line(page, 'Marley').getByTestId('line-check').click();
      await expect(line(page, 'Marley').getByTestId('line-check')).toHaveAttribute('aria-pressed', 'false');

      await page.getByTestId('slot-all-done').click();
      await expect(page.locator('[data-testid="line-check"][aria-pressed="true"]')).toHaveCount(7);
      await expect(page.getByTestId('slot-all-done')).toHaveCount(0);
    });

    test('A10 et A11 : l\'autre personne du foyer voit la même feuille, et qui a nourri', async ({ browser }) => {
      const camille = await (await browser.newContext()).newPage();
      const alex = await (await browser.newContext()).newPage();
      await openAs(camille, 'camille', '/');
      await openAs(alex, 'alex', '/');
      await sheetReady(camille);
      await sheetReady(alex);
      expect(await alex.getByTestId('line-label').allTextContents()).toEqual(await camille.getByTestId('line-label').allTextContents());

      await camille.locator('[data-label="Marley"]').getByTestId('line-check').click();
      await expect(alex.locator('[data-label="Marley"]').getByTestId('line-done')).toContainText('Camille', { timeout: 30_000 });
      await expect(alex.locator('[data-label="Marley"]').getByTestId('line-done')).toContainText(/\d{1,2}\sh\s\d{2}/);
    });

    test('A13 : le jour et l\'heure affichés sont ceux de la maison', async ({ page }) => {
      await openAs(page, 'camille', '/');
      await sheetReady(page);

      const today = new Intl.DateTimeFormat('fr-BE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Brussels' }).format(new Date());
      await expect(page.getByTestId('sheet-date')).toHaveText(today);

      await line(page, 'Pablo').getByTestId('line-check').click();
      const expected = new Intl.DateTimeFormat('fr-BE', { hour: 'numeric', minute: '2-digit', hour12: false, timeZone: 'Europe/Brussels' })
        .formatToParts(new Date());
      const hour = Number(expected.find((part) => part.type === 'hour')!.value);
      await expect(line(page, 'Pablo').getByTestId('line-done')).toContainText(new RegExp(`Camille, (${hour}|${(hour + 1) % 24})\\sh\\s\\d{2}`));

      const sheet = await api<{ date: string }>('camille', 'GET', '/sheet');
      expect(sheet.body.date).toBe(new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Brussels' }).format(new Date()));
    });

    test('A14 : les messages d\'erreur se comprennent, en français', async ({ page }) => {
      await page.goto('/login');
      await page.locator('input[type=email]').fill('camille@demo.gaston.test');
      await page.locator('input[type=password]').fill('pas-le-bon');
      await page.locator('button[type=submit]').click();
      await expect(page.getByText('Adresse e-mail ou mot de passe incorrect.')).toBeVisible();

      await openAs(page, 'camille', '/content/pets/create');
      await page.getByRole('button', { name: 'Enregistrer' }).click();
      await expect(page.getByText('Le nom est obligatoire')).toBeVisible();

      await page.goto('/');
      await sheetReady(page);
      await page.getByTestId('sheet-add').click();
      await page.getByTestId('editor-save').click();
      await expect(page.getByText('Indiquez qui mange.')).toBeVisible();
    });
  });
});
