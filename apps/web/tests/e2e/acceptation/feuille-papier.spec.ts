import { test, expect, Page } from '@playwright/test';
import {
  addMenu,
  API_URL,
  line,
  newHousehold,
  openAs,
  openWithToken,
  resetDemo,
  sheetOf,
  sheetReady,
} from '../support/demo';

/**
 * Les cas d'acceptation « feuille papier » (A1 à A14), devenus des tests.
 * La feuille est une vue des menus : chaque ligne papier est saisie comme le menu
 * de ses animaux. Aucun cas ne portait sur l'impression.
 * A12 (sans réseau) est dans feuille-papier.offline.spec.ts.
 */
const CATS = ['Azur', 'Biscotte', 'Caramel', 'Domino', 'Écume', 'Filou', 'Grisou', 'Hermine'];

test.describe('Acceptation : remplacer la feuille papier', () => {
  test.describe('en partant d\'un foyer tout neuf', () => {
    let page: Page;
    let token: string;

    const createPet = async (name: string, species: string): Promise<void> => {
      const response = await fetch(`${API_URL}/pets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name, species, is_active: true }),
      });
      expect(response.ok, `création de ${name}`).toBe(true);
    };

    test.beforeAll(async ({ browser }) => {
      resetDemo();
      const household = await newHousehold('Delphine');
      token = household.token;
      page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'fr-BE', timezoneId: 'Europe/Brussels' })).newPage();
      await openWithToken(page, household.token, household.userId, '/repas');
      await sheetReady(page);
    });

    test('A1 : créer un animal par le formulaire', async () => {
      await page.goto('/content/pets/create');
      await page.locator('input[name=name]').fill('Marley');
      await page.getByRole('button', { name: 'Enregistrer' }).click();
      await expect(page).toHaveURL(/\/content\/pets$/);
      await expect(page.getByText('Marley').first()).toBeVisible();
      await page.goto('/repas');
      await sheetReady(page);
    });

    test('A2 : la ligne partagée « Pepper & Salt : 2 x 50 g » naît de deux animaux au même menu', async () => {
      await addMenu(page, { label: 'Pepper', newPet: { name: 'Pepper', species: 'dog' }, slots: ['morning', 'evening'], grams: '25', food: 'croquettes' });
      await expect(line(page, 'Pepper').getByTestId('line-quantity')).toHaveText('2 × 25 g');
      await addMenu(page, { label: 'Pepper & Salt', newPet: { name: 'Salt', species: 'dog' }, slots: ['morning', 'evening'], grams: '25', food: 'croquettes' });
      await expect(line(page, 'Pepper & Salt').getByTestId('line-quantity')).toHaveText('2 × 50 g');
      await expect(page.getByTestId('line-label')).toHaveCount(1);
      await expect(page.getByTestId('total-croquettes')).toHaveText('100 g');
    });

    test('A3 : les lignes de groupe « 8 chats : 50 g » et « Mina & Suki : 2 x 15 g », saisies pour le groupe', async () => {
      for (const name of [...CATS, 'Mina', 'Suki']) await createPet(name, 'cat');
      await page.reload();
      await sheetReady(page);

      await addMenu(page, { label: '8 chats', pets: CATS, slots: ['morning'], grams: '50', food: 'croquettes' });
      await addMenu(page, { label: 'Mina & Suki', pets: ['Mina', 'Suki'], slots: ['morning', 'evening'], grams: '15', food: 'croquettes' });
      await expect(line(page, '8 chats').getByTestId('line-quantity')).toHaveText('50 g');
      await expect(line(page, 'Mina & Suki').getByTestId('line-quantity')).toHaveText('2 × 15 g');
      await expect(page.getByTestId('total-croquettes')).toHaveText('180 g');
    });

    test('A4 : saisir les autres rations depuis l\'écran', async () => {
      await addMenu(page, { label: 'Marley', pets: ['Marley'], slots: ['morning', 'evening'], grams: '220', food: 'patee' });
      await addMenu(page, { label: 'Pablo', newPet: { name: 'Pablo', species: 'dog' }, slots: ['morning', 'evening'], grams: '400', food: 'croquettes' });
      await addMenu(page, { label: 'Lewis', newPet: { name: 'Lewis', species: 'dog' }, slots: ['morning'], grams: '160', food: 'patee' });
      await addMenu(page, { label: 'Athos', newPet: { name: 'Athos', species: 'dog' }, slots: ['morning'], grams: '200', food: 'croquettes' });
      await expect(page.getByTestId('line-label')).toHaveCount(7);
    });

    test('A5 : un ou deux repas par jour', async () => {
      await expect(line(page, 'Marley').getByTestId('line-quantity')).toHaveText('2 × 220 g');
      await expect(line(page, 'Lewis').getByTestId('line-quantity')).toHaveText('160 g');
      await page.getByTestId('slot-evening').click();
      await expect(line(page, 'Marley').getByTestId('line-check')).toBeVisible();
      await expect(line(page, 'Lewis').getByTestId('line-check')).toHaveCount(0);
      await expect(line(page, 'Lewis').getByTestId('line-elsewhere')).toHaveText('le matin');
      await page.getByTestId('slot-morning').click();
      await expect(line(page, 'Lewis').getByTestId('line-check')).toBeVisible();
    });

    test('A6 : croquettes et pâtée sont proposées d\'office, tout autre aliment reste possible', async () => {
      await expect(line(page, 'Marley').getByTestId('line-type')).toHaveText('pâtée');
      await expect(line(page, 'Pablo').getByTestId('line-type')).toHaveText('croquettes');
      await page.getByTestId('sheet-add').click();
      const foods = page.getByTestId('line-editor').getByRole('group', { name: 'Aliment' }).getByRole('button');
      await expect(foods).toHaveText(['Croquettes', 'Pâtée', 'Ajouter un aliment']);
      await expect(page.getByTestId('editor-food-name')).toHaveCount(0);
      await page.getByTestId('editor-food-other').click();
      await expect(page.getByTestId('editor-food-name')).toBeVisible();
      await page.keyboard.press('Escape');
    });

    test('A7 : les totaux du jour se calculent seuls, 600 g de pâtée et 1180 g de croquettes', async () => {
      await expect(page.getByTestId('total-patee')).toHaveText('600 g');
      await expect(page.getByTestId('total-croquettes')).toHaveText('1180 g');
    });

    test('A8 : modifier Pablo en quelques secondes, les deux repas d\'un coup', async () => {
      const start = Date.now();
      await line(page, 'Pablo').getByTestId('line-quantity').click();
      for (const key of ['3', '6', '5']) await page.getByTestId(`pad-key-${key}`).click();
      await page.getByTestId('pad-save').click();
      await expect(line(page, 'Pablo').getByTestId('line-quantity')).toHaveText('2 × 365 g');
      await expect(page.getByTestId('total-croquettes')).toHaveText('1110 g');
      expect(Date.now() - start).toBeLessThan(10_000);
    });
  });

  test.describe('dans le foyer de démonstration', () => {
    test.beforeEach(() => resetDemo());

    test('A9 : cocher un repas, l\'annuler, puis tout cocher d\'un toucher', async ({ page }) => {
      await openAs(page, 'camille', '/repas');
      await sheetReady(page);

      await page.getByTestId('slot-morning').click();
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
      await openAs(camille, 'camille', '/repas');
      await openAs(alex, 'alex', '/repas');
      await sheetReady(camille);
      await sheetReady(alex);
      expect(await alex.getByTestId('line-label').allTextContents()).toEqual(await camille.getByTestId('line-label').allTextContents());

      await camille.locator('[data-label="Marley"]').getByTestId('line-check').click();
      await expect(alex.locator('[data-label="Marley"]').getByTestId('line-done')).toContainText('Camille', { timeout: 30_000 });
      await expect(alex.locator('[data-label="Marley"]').getByTestId('line-done')).toContainText(/\d{1,2}\sh\s\d{2}/);
    });

    test('A13 : le jour et l\'heure affichés sont ceux de la maison', async ({ page }) => {
      await openAs(page, 'camille', '/repas');
      await sheetReady(page);

      const today = new Intl.DateTimeFormat('fr-BE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Brussels' }).format(new Date());
      await expect(page.getByTestId('sheet-date')).toContainText(today);

      await line(page, 'Pablo').getByTestId('line-check').click();
      const expected = new Intl.DateTimeFormat('fr-BE', { hour: 'numeric', minute: '2-digit', hour12: false, timeZone: 'Europe/Brussels' })
        .formatToParts(new Date());
      const hour = Number(expected.find((part) => part.type === 'hour')!.value);
      await expect(line(page, 'Pablo').getByTestId('line-done')).toContainText(new RegExp(`Camille, (${hour}|${(hour + 1) % 24})\\sh\\s\\d{2}`));

      expect((await sheetOf('camille')).date).toBe(new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Brussels' }).format(new Date()));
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

      await page.goto('/repas');
      await sheetReady(page);
      await page.getByTestId('sheet-add').click();
      await page.getByTestId('editor-save').click();
      await expect(page.getByText('Indiquez qui mange.')).toBeVisible();
    });
  });
});
