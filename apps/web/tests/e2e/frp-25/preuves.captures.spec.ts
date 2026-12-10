import { test, expect } from '@playwright/test';
import { api, capture, expectNoHorizontalOverflow, openAs, resetDemo } from '../support/demo';
import { fakeMicrophone, row, say } from './support';

const settle = async (page: import('@playwright/test').Page) => {
  await page.waitForLoadState('networkidle');
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth))
    .toBeLessThanOrEqual(1);
};

test.describe('FRP-25 : captures', () => {
  test.beforeEach(() => resetDemo());

  test('la feuille, vue des menus', async ({ page }, testInfo) => {
    await openAs(page, 'camille', '/repas');
    await expect(page.getByTestId('line-label')).toHaveCount(7);
    await page.getByTestId('slot-morning').click();
    await capture(page, testInfo, 'frp-25/vue-des-menus', '1-feuille-matin');
    await expectNoHorizontalOverflow(page);

    await row(page, 'Marley').getByTestId('line-check').click();
    await row(page, 'Pepper & Salt').getByTestId('line-check').click();
    await expect(row(page, 'Marley').getByTestId('line-done')).toContainText('Camille');
    await capture(page, testInfo, 'frp-25/vue-des-menus', '2-repas-coches');

    await page.getByTestId('slot-evening').click();
    await capture(page, testInfo, 'frp-25/vue-des-menus', '3-feuille-soir');

    await row(page, '8 chats').getByTestId('line-quantity').click();
    await expect(page.getByTestId('quantity-pad')).toBeVisible();
    await capture(page, testInfo, 'frp-25/vue-des-menus', '4-quantite-du-groupe');
    await page.getByTestId('pad-cancel').click();

    await row(page, 'Marley').getByTestId('line-open').click();
    await expect(page.getByTestId('line-editor')).toBeVisible();
    await capture(page, testInfo, 'frp-25/vue-des-menus', '5-modifier-un-menu');
    await page.keyboard.press('Escape');

    await page.getByTestId('sheet-settings').click();
    await page.getByTestId('group-type').click();
    await page.getByTestId('settings-close').click();
    await capture(page, testInfo, 'frp-25/vue-des-menus', '6-rangee-par-aliment');
  });

  test('la voix écrit sur la feuille', async ({ page }, testInfo) => {
    expect((await api('camille', 'POST', '/pets', { name: 'Zorro', species: 'dog', is_active: true })).status).toBe(201);
    await fakeMicrophone(page);
    await openAs(page, 'camille', '/repas');
    await page.getByTestId('slot-morning').click();

    await page.getByTestId('sheet-voice').click();
    await expect(page.getByTestId('voice-sheet')).toBeVisible();
    await capture(page, testInfo, 'frp-25/voix', '1-micro-sur-l-ecran-des-repas');
    await page.keyboard.press('Escape');

    await say(page, 'Zorro mange 120 grammes de croquettes matin et soir');
    await capture(page, testInfo, 'frp-25/voix', '2-confirmation-du-menu');
    await page.getByTestId('voice-confirm').click();
    await expect(page.getByTestId('voice-outcome')).toHaveAttribute('data-tone', 'ok');
    await capture(page, testInfo, 'frp-25/voix', '3-menu-enregistre');
    await page.getByTestId('voice-close').click();
    await expect(row(page, 'Zorro')).toBeVisible();
    await row(page, 'Zorro').scrollIntoViewIfNeeded();
    await capture(page, testInfo, 'frp-25/voix', '4-le-menu-est-sur-la-feuille');

    await say(page, "J'ai nourri les chiens ce matin");
    await expect(page.getByTestId('voice-outcome')).toHaveAttribute('data-tone', 'ok');
    await page.getByTestId('voice-close').click();
    await expect(row(page, 'Pablo').getByTestId('line-done')).toContainText('Camille');
    await page.getByTestId('sheet-lines').evaluate((element) => element.parentElement?.scrollTo(0, 0));
    await capture(page, testInfo, 'frp-25/voix', '5-j-ai-nourri-les-chiens-ce-matin');
    await expectNoHorizontalOverflow(page);
  });

  test('chaque personne choisit son écran des repas', async ({ page }, testInfo) => {
    await openAs(page, 'camille', '/repas');
    await page.getByTestId('sheet-settings').click();
    await expect(page.getByTestId('settings-sheet')).toBeVisible();
    await capture(page, testInfo, 'frp-25/ecran-des-repas', '1-reglage');
    await page.getByTestId('screen-dashboard').click();
    await expect(page.getByTestId('feeding-home-dashboard')).toBeVisible();
    await page.getByRole('button', { name: /matin/i }).first().click();
    await settle(page);
    await capture(page, testInfo, 'frp-25/ecran-des-repas', '2-ecran-par-animal');
    await page.getByTestId('feeding-screen-switch').click();
    await capture(page, testInfo, 'frp-25/ecran-des-repas', '3-revenir-a-la-feuille');
    await page.getByTestId('screen-sheet').click();
    await expect(page.getByTestId('sheet-page')).toBeVisible();
  });

  test('navigation et écrans existants', async ({ page }, testInfo) => {
    await openAs(page, 'camille', '/repas');
    await expect(page.getByTestId('line-label')).toHaveCount(7);
    for (const [url, name] of [
      ['/aujourdhui', '0-aujourdhui'],
      ['/', '1-repas'],
      ['/content/pets', '2-animaux'],
      ['/ai-assistant', '3-assistant'],
      ['/calendar', '4-agenda'],
      ['/sante', '5-sante'],
      ['/plus', '6-plus'],
    ] as const) {
      await page.goto(url);
      await settle(page);
      await capture(page, testInfo, 'frp-25/navigation', name);
    }

    for (const [url, name] of [
      ['/feeding', 'repas-par-animal'],
      ['/content/pets/create', 'formulaire-animal'],
      ['/profile', 'profil'],
      ['/foyer', 'foyer'],
      ['/compte', 'compte'],
      ['/historique', 'historique'],
      ['/reserves', 'reserves'],
      ['/vacances', 'gardien-et-vacances'],
    ] as const) {
      await page.goto(url);
      await settle(page);
      await capture(page, testInfo, 'frp-25/ecrans-existants', name);
    }

    await page.goto('/content/pets');
    await settle(page);
    await page.getByText('Marley', { exact: true }).first().click();
    await settle(page);
    await capture(page, testInfo, 'frp-25/ecrans-existants', 'fiche-animal');
  });

  test('mode mur et lien du gardien', async ({ browser, page }, testInfo) => {
    const link = await api<{ token: string }>('camille', 'POST', '/family/sitter-links', {
      label: 'La voisine', can_check: true, instructions: 'Pablo mange à part. Les croquettes sont dans le cellier.',
    });
    await openAs(page, 'camille', '/mur');
    await expect(page.getByTestId('wall-lines').locator('li')).toHaveCount(7);
    await page.locator('[data-label="Marley"]').getByTestId('wall-check').click();
    await capture(page, testInfo, 'frp-25/mur-gardien', '1-mode-mur');

    const context = await browser.newContext({ viewport: page.viewportSize() ?? undefined });
    const sitter = await context.newPage();
    await sitter.goto(`/gardien/${link.body.token}`);
    await expect(sitter.getByTestId('sitter-lines').locator('> li')).toHaveCount(7);
    await sitter.locator('[data-label="Pablo"]').getByTestId('sitter-check').first().click();
    await expect(sitter.locator('[data-label="Pablo"]').getByTestId('sitter-done').first()).toContainText('La voisine');
    await capture(sitter, testInfo, 'frp-25/mur-gardien', '2-ce-que-voit-le-gardien');
    await context.close();
  });
});
