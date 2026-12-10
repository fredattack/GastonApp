import { test, expect } from '@playwright/test';
import { api, expectNoHorizontalOverflow, openAs, resetDemo, watchForCrashes } from '../support/demo';
import { fakeMicrophone, petId, recordedMeals, row, say } from './support';

test.describe('FRP-25 : la feuille est une vue des menus existants', () => {
  test.beforeEach(() => resetDemo());

  test('la feuille lit les menus existants : sept lignes et les totaux par aliment, sans rien saisir', async ({ page }) => {
    const problems = watchForCrashes(page);
    await openAs(page, 'camille', '/repas');

    await expect(page.getByTestId('sheet-page')).toHaveAttribute('data-status', 'ready');
    await expect(page.getByTestId('line-label')).toHaveText(['Pepper & Salt', 'Marley', 'Pablo', 'Lewis', 'Athos', '8 chats', 'Mina & Suki']);
    await expect(page.getByTestId('total-croquettes')).toHaveText(/1180\sg/);
    await expect(page.getByTestId('total-patee')).toHaveText(/600\sg/);
    await expect(row(page, 'Pepper & Salt').getByTestId('line-quantity')).toContainText('2 × 50 g');
    await expect(row(page, '8 chats').getByTestId('line-quantity')).toContainText('50 g');
    await expectNoHorizontalOverflow(page);
    expect(problems).toEqual([]);
  });

  test('un menu enregistré par l\'écran des repas d\'avant apparaît sur la feuille, et inversement', async ({ page }) => {
    const { status, body } = await api<{ id: number }>('camille', 'POST', '/pets', { name: 'Zorro', species: 'dog', is_active: true });
    expect(status).toBe(201);
    const zorro = (body as { id?: number; data?: { id: number } }).id ?? (body as { data: { id: number } }).data.id;
    expect((await api('camille', 'POST', '/feeding/schedules', { pet_id: zorro, meal_slot: 'evening', food_type: 'Pâtée', quantity: 90 })).status).toBe(201);

    await openAs(page, 'camille', '/repas');
    await page.getByTestId('slot-evening').click();
    await expect(row(page, 'Zorro').getByTestId('line-quantity')).toContainText('90 g');
    await expect(page.getByTestId('total-patee')).toHaveText(/690\sg/);

    await row(page, 'Zorro').getByTestId('line-quantity').click();
    await page.getByTestId('pad-step-10').click();
    await page.getByTestId('pad-save').click();
    await expect(page.getByTestId('total-patee')).toHaveText(/700\sg/);

    await expect
      .poll(async () => {
        const { body: groups } = await api<{ pet_name: string; schedules: { quantity: string }[] }[]>('camille', 'GET', '/feeding/schedules');
        return Number(groups.find((group) => group.pet_name === 'Zorro')?.schedules[0].quantity);
      })
      .toBe(100);
  });

  test('un menu créé à la voix apparaît sur la feuille sans autre saisie', async ({ page }) => {
    expect((await api('camille', 'POST', '/pets', { name: 'Zorro', species: 'dog', is_active: true })).status).toBe(201);
    await fakeMicrophone(page);
    await openAs(page, 'camille', '/repas');
    await expect(row(page, 'Zorro')).toHaveCount(0);

    await say(page, 'Zorro mange 120 grammes de croquettes matin et soir');
    await expect(page.getByTestId('voice-outcome')).toContainText('Zorro');
    await expect(page.getByTestId('voice-outcome')).toContainText('nouvelle ration de 120 g de Croquettes');
    await page.getByTestId('voice-confirm').click();
    await expect(page.getByTestId('voice-outcome')).toHaveAttribute('data-tone', 'ok');
    await page.getByTestId('voice-close').click();

    await expect(row(page, 'Zorro').getByTestId('line-quantity')).toContainText('2 × 120 g');
    await expect(row(page, 'Zorro').getByTestId('line-type')).toHaveText('croquettes');
    await expect(page.getByTestId('total-croquettes')).toHaveText(/1420\sg/);
  });

  test('un menu modifié à la voix change la ligne et les totaux de la feuille', async ({ page }) => {
    await fakeMicrophone(page);
    await openAs(page, 'camille', '/repas');
    await page.getByTestId('slot-evening').click();
    await expect(row(page, 'Marley').getByTestId('line-quantity')).toContainText('2 × 220 g');

    await say(page, 'Marley mange 250 grammes de pâtée le soir');
    await expect(page.getByTestId('voice-outcome')).toContainText('220 g de Pâtée → 250 g de Pâtée');
    await page.getByTestId('voice-confirm').click();
    await expect(page.getByTestId('voice-outcome')).toHaveAttribute('data-tone', 'ok');
    await page.getByTestId('voice-close').click();

    await expect(row(page, 'Marley').getByTestId('line-quantity')).toContainText('250 g');
    await expect(page.getByTestId('total-patee')).toHaveText(/630\sg/);
    await page.getByTestId('slot-morning').click();
    await expect(row(page, 'Marley').getByTestId('line-quantity')).toContainText('220 g');
  });

  test('une demande de menu refusée à l\'écran ne change rien', async ({ page }) => {
    await fakeMicrophone(page);
    await openAs(page, 'camille', '/repas');

    await say(page, 'Marley mange 250 grammes de pâtée le soir');
    await page.getByTestId('voice-cancel').click();
    await page.keyboard.press('Escape');

    await expect(page.getByTestId('total-patee')).toHaveText(/600\sg/);
  });

  test('cocher sur la feuille et dire « j\'ai nourri les chiens ce matin » produisent le même enregistrement', async ({ page }) => {
    await fakeMicrophone(page);
    await openAs(page, 'camille', '/repas');
    await page.getByTestId('slot-morning').click();

    await say(page, "J'ai nourri les chiens ce matin");
    await expect(page.getByTestId('voice-outcome')).toHaveAttribute('data-tone', 'ok');
    await page.getByTestId('voice-close').click();

    const dogs = ['Pepper & Salt', 'Marley', 'Pablo', 'Lewis', 'Athos'];
    for (const label of dogs) {
      await expect(row(page, label).getByTestId('line-check')).toHaveAttribute('aria-pressed', 'true');
      await expect(row(page, label).getByTestId('line-done')).toContainText('Camille');
    }
    await expect(row(page, '8 chats').getByTestId('line-check')).toHaveAttribute('aria-pressed', 'false');
    const byVoice = await recordedMeals('camille', 'morning', 'dog');
    expect(byVoice).toHaveLength(6);
    expect(byVoice.every((meal) => meal.is_done && meal.fed_by === 'Camille')).toBe(true);

    for (const label of dogs) {
      await row(page, label).getByTestId('line-check').click();
      await expect(row(page, label).getByTestId('line-check')).toHaveAttribute('aria-pressed', 'false');
    }
    await expect.poll(async () => (await recordedMeals('camille', 'morning', 'dog')).filter((meal) => meal.is_done).length).toBe(0);

    for (const label of dogs) {
      await row(page, label).getByTestId('line-check').click();
      await expect(row(page, label).getByTestId('line-done')).toContainText('Camille');
    }
    await expect.poll(async () => recordedMeals('camille', 'morning', 'dog')).toEqual(byVoice);
  });

  test('un repas coché sur la feuille est coché sur l\'écran par animal, et l\'assistant le sait', async ({ page }) => {
    await fakeMicrophone(page);
    await openAs(page, 'camille', '/repas');
    await page.getByTestId('slot-morning').click();
    await row(page, 'Marley').getByTestId('line-check').click();
    await expect(row(page, 'Marley').getByTestId('line-done')).toContainText('Camille');

    await say(page, "J'ai nourri Marley ce matin");
    await expect(page.getByTestId('voice-outcome')).toHaveAttribute('data-tone', 'ok');
    const marley = (await recordedMeals('camille', 'morning')).filter((meal) => meal.pet_name === 'Marley');
    expect(marley).toHaveLength(1);
    expect(marley[0].is_done).toBe(true);

    await page.goto('/feeding');
    await expect(page.getByTestId('feeding-title')).toBeVisible();
    await page.getByRole('button', { name: /matin/i }).first().click();
    await expect(page.getByText('1/16').first()).toBeVisible();
  });

  test('chaque personne choisit son écran des repas dans les réglages', async ({ browser }) => {
    const camilleContext = await browser.newContext();
    const camille = await camilleContext.newPage();
    await openAs(camille, 'camille', '/repas');
    await camille.getByTestId('sheet-settings').click();
    await camille.getByTestId('screen-dashboard').click();
    await expect(camille.getByTestId('feeding-home-dashboard')).toBeVisible();
    await expect(camille.getByTestId('feeding-title')).toHaveText('Repas du jour');
    await expect(camille.getByTestId('nav-repas')).toBeVisible();

    await camille.reload();
    await expect(camille.getByTestId('feeding-home-dashboard')).toBeVisible();
    expect((await api<{ screen: string }>('camille', 'GET', '/feeding/settings')).body.screen).toBe('dashboard');

    const alexContext = await browser.newContext();
    const alex = await alexContext.newPage();
    await openAs(alex, 'alex', '/repas');
    await expect(alex.getByTestId('sheet-page')).toBeVisible();
    expect((await api<{ screen: string }>('alex', 'GET', '/feeding/settings')).body.screen).toBe('sheet');

    await camille.getByTestId('feeding-screen-switch').click();
    await camille.getByTestId('screen-sheet').click();
    await expect(camille.getByTestId('sheet-page')).toBeVisible();
    await expect(camille.getByTestId('line-label')).toHaveCount(7);

    await camilleContext.close();
    await alexContext.close();
  });

  test('le choix de l\'écran suit la personne sur un autre appareil', async ({ browser }) => {
    expect((await api('alex', 'PUT', '/feeding/settings', { screen: 'dashboard' })).status).toBe(200);
    const context = await browser.newContext();
    const page = await context.newPage();
    await openAs(page, 'alex', '/repas');
    await expect(page.getByTestId('feeding-home-dashboard')).toBeVisible();
    await page.goto('/feuille');
    await expect(page.getByTestId('sheet-page')).toBeVisible();
    await context.close();
  });

  test('un micro est sur l\'écran des repas, quel que soit l\'écran choisi, sans passer par « Plus »', async ({ page }) => {
    await fakeMicrophone(page);
    await openAs(page, 'camille', '/repas');
    await expect(page.getByTestId('sheet-voice')).toBeVisible();
    await expect(page.getByTestId('sheet-voice')).toHaveAccessibleName(/Assistant vocal/);

    await page.getByTestId('sheet-settings').click();
    await page.getByTestId('screen-dashboard').click();
    const mic = page.getByTestId('feeding-voice').getByRole('button', { name: 'Commande vocale' });
    await expect(mic).toBeVisible();

    await page.evaluate(() => {
      (window as unknown as { __phrase?: string }).__phrase = "J'ai nourri les chats ce matin";
    });
    await mic.click();
    await expect(page.getByTestId('feeding-voice').getByRole('button', { name: /Arrêter/ })).toBeVisible();
    await page.waitForTimeout(300);
    await page.getByTestId('feeding-voice').getByRole('button', { name: /Arrêter/ }).click();
    await expect.poll(async () => (await recordedMeals('camille', 'morning', 'cat')).filter((meal) => meal.is_done).length).toBe(10);
  });

  test('ajouter un menu depuis la feuille écrit le menu de l\'animal, que l\'assistant retrouve', async ({ page }) => {
    await openAs(page, 'camille', '/repas');
    await page.getByTestId('sheet-add').click();
    await page.getByTestId('editor-new-pet').click();
    await page.getByTestId('editor-new-pet-name').fill('Zorro');
    await page.getByTestId('editor-grams').fill('120');
    await page.getByTestId('editor-save').click();

    await expect(row(page, 'Zorro').getByTestId('line-quantity')).toContainText('2 × 120 g');
    const zorro = await petId('camille', 'Zorro');
    const { body } = await api<{ pet_id: number; schedules: { meal_slot: string; quantity: string; food_type: string }[] }[]>('camille', 'GET', '/feeding/schedules');
    const menus = body.find((group) => group.pet_id === zorro)?.schedules ?? [];
    expect(menus.map((menu) => [menu.meal_slot, Number(menu.quantity), menu.food_type]).sort()).toEqual([
      ['evening', 120, 'Croquettes'],
      ['morning', 120, 'Croquettes'],
    ]);
  });

  test('ce que la feuille savait faire reste possible : mode mur et lien du gardien lisent les menus', async ({ browser, page }) => {
    await openAs(page, 'camille', '/mur');
    await expect(page.getByTestId('wall-lines').locator('li')).toHaveCount(7);
    await expect(page.getByTestId('wall-total-croquettes')).toContainText('1180');
    await page.locator('[data-label="Marley"]').getByTestId('wall-check').click();
    await expect(page.locator('[data-label="Marley"]').getByTestId('wall-check')).toHaveAttribute('aria-pressed', 'true');

    const link = await api<{ token: string }>('camille', 'POST', '/family/sitter-links', { label: 'La voisine', can_check: true });
    expect(link.status).toBe(201);
    const context = await browser.newContext();
    const sitter = await context.newPage();
    await sitter.goto(`/gardien/${link.body.token}`);
    await expect(sitter.getByTestId('sitter-lines').locator('> li')).toHaveCount(7);
    await expect(sitter.locator('[data-label="Marley"]').getByTestId('sitter-done').first()).toContainText('Camille');
    await sitter.locator('[data-label="Pablo"]').getByTestId('sitter-check').first().click();
    await expect(sitter.locator('[data-label="Pablo"]').getByTestId('sitter-done').first()).toContainText('La voisine');
    await context.close();

    await page.goto('/repas');
    const slot = page.getByTestId('slot-morning');
    await slot.click();
    await expect(row(page, 'Pablo').getByTestId('line-done')).toContainText('La voisine');
  });
});
