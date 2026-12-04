import { test, expect, Page } from '@playwright/test';
import { api, expectNoHorizontalOverflow, line, openAs, resetDemo, sheetReady, watchForCrashes } from '../support/demo';
import {
  dragWithFinger,
  dragWithMouse,
  labelsOf,
  menuEntries,
  openLineMenu,
  orderedNames,
  orderRow,
  petNamesOf,
  sheetOf,
} from './support';

const yesterday = () => {
  const day = new Date(Date.now() - 86_400_000);
  return day.toLocaleDateString('sv-SE', { timeZone: 'Europe/Brussels' });
};

async function openMeals(page: Page): Promise<string[]> {
  const problems = watchForCrashes(page);
  await openAs(page, 'camille', '/');
  await sheetReady(page);
  await page.getByTestId('slot-morning').click();
  return problems;
}

async function suspendWithMenu(page: Page, label: string): Promise<void> {
  await openLineMenu(page, label);
  await page.getByTestId('line-menu-suspend').click();
  await expect(page.getByTestId('sheet-notice')).toContainText(`${label} est suspendu`);
}

test.describe('FRP-80 : écran des repas (téléphone)', () => {
  test.beforeEach(() => resetDemo());

  test("glisser Athos en tête au doigt : l'ordre vaut pour tout le foyer, après rechargement", async ({ page }) => {
    const problems = await openMeals(page);
    await expect(page.getByTestId('line-label').first()).toHaveText('Pepper & Salt');

    await page.getByTestId('sheet-order-pets').click();
    await expect(page.getByTestId('pet-order')).toBeVisible();
    await dragWithFinger(page, 'Athos', 'Pepper');
    expect((await orderedNames(page)).slice(0, 3)).toEqual(['Athos', 'Pepper', 'Salt']);
    await expectNoHorizontalOverflow(page);
    await page.getByTestId('pet-order-save').click();

    await expect(page.getByTestId('sheet-notice')).toContainText("L'ordre des animaux est enregistré pour tout le foyer.");
    await expect(page.getByTestId('line-label').first()).toHaveText('Athos');
    await expect.poll(async () => (await labelsOf('alex'))[0]).toBe('Athos');
    expect((await petNamesOf('alex'))[0]).toBe('Athos');
    expect((await labelsOf('camille', yesterday()))[0]).toBe('Athos');

    await page.reload();
    await sheetReady(page);
    await expect(page.getByTestId('line-label').first()).toHaveText('Athos');
    expect(problems).toEqual([]);
  });

  test("l'ordre se change aussi au clavier et par les flèches, sans glisser", async ({ page }) => {
    await openMeals(page);
    await page.getByTestId('sheet-order-pets').click();

    const handle = orderRow(page, 'Marley').getByTestId('pet-order-handle');
    await handle.focus();
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    await expect(page.getByTestId('pet-order-live')).toHaveText('Marley : place 1 sur 16.');
    await expect(orderRow(page, 'Pablo').getByTestId('pet-order-up')).toBeEnabled();
    await orderRow(page, 'Pablo').getByTestId('pet-order-up').click();
    await orderRow(page, 'Pablo').getByTestId('pet-order-up').click();
    await orderRow(page, 'Pablo').getByTestId('pet-order-up').click();
    expect((await orderedNames(page)).slice(0, 4)).toEqual(['Pablo', 'Marley', 'Pepper', 'Salt']);
    await expect(orderRow(page, 'Pablo').getByTestId('pet-order-up')).toBeDisabled();
    await page.getByTestId('pet-order-save').click();

    await expect.poll(async () => (await labelsOf('alex')).slice(0, 3)).toEqual(['Pablo', 'Marley', 'Pepper & Salt']);
  });

  test('les menus suspendus sont masqués ; un lien discret les montre, et le choix est retenu pour la personne', async ({ page }) => {
    await openMeals(page);
    await expect(page.getByTestId('sheet-toggle-suspended')).toHaveCount(0);

    await suspendWithMenu(page, 'Lewis');
    await expect(line(page, 'Lewis')).toHaveCount(0);
    await expect(page.getByTestId('group-suspended')).toHaveCount(0);
    await expect(page.getByTestId('sheet-toggle-suspended')).toHaveText('Afficher le menu suspendu');

    await page.getByTestId('sheet-toggle-suspended').click();
    await expect(page.getByTestId('group-suspended')).toContainText('Lewis');
    await expect(page.getByTestId('sheet-toggle-suspended')).toHaveText('Masquer les menus suspendus');
    await expect.poll(async () => (await sheetOf('camille')).settings.show_suspended).toBe(true);
    expect((await sheetOf('alex')).settings.show_suspended).toBe(false);

    await page.reload();
    await sheetReady(page);
    await expect(page.getByTestId('group-suspended')).toContainText('Lewis');

    await page.getByTestId('sheet-toggle-suspended').click();
    await expect(page.getByTestId('group-suspended')).toHaveCount(0);
  });

  test('le bouton « ... » remplace « Reprendre » : Reprendre, Modifier, Dupliquer, Supprimer', async ({ page }) => {
    await openMeals(page);

    await openLineMenu(page, 'Pablo');
    expect(await menuEntries(page)).toEqual(['Modifier', 'Dupliquer', 'Suspendre', "Changer l'ordre des animaux", 'Supprimer']);
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('line-menu-list')).toHaveCount(0);

    await suspendWithMenu(page, 'Pablo');
    await page.getByTestId('sheet-toggle-suspended').click();
    await expect(page.getByTestId('line-resume')).toHaveCount(0);
    await openLineMenu(page, 'Pablo');
    expect(await menuEntries(page)).toEqual(['Reprendre', 'Modifier', 'Dupliquer', "Changer l'ordre des animaux", 'Supprimer']);
    await expectNoHorizontalOverflow(page);

    await page.getByTestId('line-menu-edit').click();
    await expect(page.getByTestId('line-editor')).toContainText('Modifier le menu');
    await page.getByTestId('line-editor').getByRole('button', { name: /fermer/i }).first().click();

    await openLineMenu(page, 'Pablo');
    await page.getByTestId('line-menu-resume').click();
    await expect(page.getByTestId('sheet-notice')).toContainText('Pablo est de retour sur la feuille.');
    await expect(page.getByTestId('group-suspended')).toHaveCount(0);
    await expect.poll(async () => (await sheetOf('alex')).lines.find((item) => item.label === 'Pablo')?.is_active).toBe(true);
  });

  test('avec un réseau lent, le menu « ... » d\'un menu suspendu reste ouvert quand une relecture de la feuille revient en retard', async ({ page }) => {
    await openMeals(page);
    await page.route('**/feeding/sheet?**', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.continue();
    });
    await page.route('**/feeding/sheet', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.continue();
    });

    await openLineMenu(page, 'Lewis');
    await page.getByTestId('line-menu-suspend').click();
    await expect(line(page, 'Lewis')).toHaveCount(0);
    await page.getByTestId('sheet-toggle-suspended').click();
    await expect(page.getByTestId('group-suspended')).toContainText('Lewis');
    await openLineMenu(page, 'Lewis');
    await page.waitForTimeout(2500);
    await expect(page.getByTestId('line-menu-list')).toBeVisible();
    await page.getByTestId('line-menu-resume').click();
    await expect(page.getByTestId('sheet-notice')).toContainText('Lewis est de retour sur la feuille.');
  });

  test('supprimer efface le menu pour de bon après confirmation ; les jours passés restent lisibles', async ({ page }) => {
    const before = await sheetOf('camille');
    const lewis = before.lines.find((item) => item.label === 'Lewis')!;
    const marley = before.lines.find((item) => item.label === 'Marley')!;
    for (const ids of [lewis.meals[0].schedule_ids, marley.meals[0].schedule_ids]) {
      expect((await api('alex', 'POST', '/feeding/mark-batch', { schedule_ids: ids, date: yesterday() })).status).toBeLessThan(300);
    }
    const problems = await openMeals(page);

    await openLineMenu(page, 'Lewis');
    await page.getByTestId('line-menu-delete').click();
    await expect(page.getByTestId('delete-menu')).toContainText('Supprimer ce menu ?');
    await expect(page.getByTestId('delete-menu-what')).toHaveText('Lewis : pâtée, 160 g');
    await expect(page.getByTestId('delete-menu-suspend')).toBeVisible();
    await page.getByTestId('delete-menu-cancel').click();
    await expect(line(page, 'Lewis')).toHaveCount(1);
    expect((await labelsOf('alex'))).toContain('Lewis');

    await openLineMenu(page, 'Lewis');
    await page.getByTestId('line-menu-delete').click();
    await page.getByTestId('delete-menu-confirm').click();
    await expect(page.getByTestId('sheet-notice')).toContainText('Le menu de Lewis est supprimé, avec 1 repas coché.');
    await expect(line(page, 'Lewis')).toHaveCount(0);

    expect(await labelsOf('alex')).not.toContain('Lewis');
    const past = await sheetOf('alex', yesterday());
    expect(past.lines.map((item) => item.label)).not.toContain('Lewis');
    expect(past.lines.find((item) => item.label === 'Marley')?.meals[0].check?.by).toBeTruthy();
    expect((await petNamesOf('alex'))).toContain('Lewis');
    const history = await api<{ days: unknown[] }>('camille', 'GET', '/feeding/sheet/history?days=7');
    expect(history.status).toBe(200);
    expect(problems).toEqual([]);
  });

  test("dupliquer ouvre aussitôt l'éditeur sur une copie, enregistrée pour un autre animal", async ({ page }) => {
    const { pets } = await sheetOf('camille');
    const id = (name: string) => pets.find((pet) => pet.name === name)!.id;
    await openMeals(page);

    await openLineMenu(page, 'Lewis');
    await page.getByTestId('line-menu-duplicate').click();
    const editor = page.getByTestId('line-editor');
    await expect(editor).toContainText('Dupliquer le menu');
    await expect(page.getByTestId('editor-copy-of')).toContainText('Copie du menu de Lewis');
    await expect(page.getByTestId(`editor-pet-${id('Lewis')}`)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('editor-grams')).toHaveValue('160');
    await expect(page.getByTestId('editor-replaces')).toContainText('celui de Lewis au matin');

    await page.getByTestId(`editor-pet-${id('Lewis')}`).click();
    await page.getByTestId(`editor-pet-${id('Athos')}`).click();
    await page.getByTestId('editor-slot-morning').click();
    await page.getByTestId('editor-slot-evening').click();
    await expect(page.getByTestId('editor-replaces')).toHaveCount(0);
    await page.getByTestId('editor-save').click();
    await expect(editor).toHaveCount(0);

    const after = await sheetOf('alex');
    const athos = after.lines.filter((item) => item.pet_ids.includes(id('Athos')));
    expect(athos.flatMap((item) => item.meals.map((meal) => meal.slot)).sort()).toEqual(['evening', 'morning']);
    const lewis = after.lines.find((item) => item.label === 'Lewis')!;
    expect(lewis.meals.map((meal) => [meal.slot, meal.quantity])).toEqual([['morning', 160]]);
  });
});

test.describe('FRP-80 : écran des repas (ordinateur)', () => {
  test.use({ viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false });
  test.beforeEach(() => resetDemo());

  test("glisser à la souris, et le menu « ... » s'ouvre au bon endroit", async ({ page }) => {
    const problems = await openMeals(page);
    await page.getByTestId('sheet-order-pets').click();
    await dragWithMouse(page, 'Lewis', 'Pepper');
    expect((await orderedNames(page)).slice(0, 2)).toEqual(['Lewis', 'Pepper']);
    await page.getByTestId('pet-order-save').click();
    await expect(page.getByTestId('line-label').first()).toHaveText('Lewis');
    await expect.poll(async () => (await labelsOf('alex'))[0]).toBe('Lewis');

    await openLineMenu(page, 'Pablo');
    const button = await line(page, 'Pablo').getByTestId('line-menu').boundingBox();
    const list = await page.getByTestId('line-menu-list').boundingBox();
    expect(list!.x + list!.width).toBeLessThanOrEqual(1440);
    expect(Math.abs(list!.x + list!.width - (button!.x + button!.width))).toBeLessThan(2);
    await page.mouse.click(10, 10);
    await expect(page.getByTestId('line-menu-list')).toHaveCount(0);
    await expectNoHorizontalOverflow(page);
    expect(problems).toEqual([]);
  });
});
