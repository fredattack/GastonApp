import { test, expect } from '@playwright/test';
import { api, capture, expectNoHorizontalOverflow, line, openAs, resetDemo } from '../support/demo';
import { petId } from '../frp-25/support';
import { menuLine, openMenuTab } from '../fiche-menu/support';
import { editor, newFood, openLine, openMorningSheet, proposedFoods } from './support';

const FOLDER = 'aliments-quantite';

test.describe('Quantité par animal ou pour le groupe, aliments du foyer : captures', () => {
  test.beforeEach(() => resetDemo());

  test("l'éditeur d'un menu, la feuille et la fiche", async ({ page }, testInfo) => {
    const center = (testId: string) =>
      page.getByTestId(testId).last().evaluate((element) => element.scrollIntoView({ block: 'center' }));
    const shot = async (name: string) => {
      await expectNoHorizontalOverflow(page);
      await capture(page, testInfo, FOLDER, name);
    };
    for (const food of [
      { name: 'Royal Canin Medium Adult', brand: 'Royal Canin', type: 'croquettes' },
      { name: 'Bouchées en sauce', brand: "Hill's", type: 'patee' },
      { name: 'Thon' },
      { name: 'Dur' },
    ]) {
      expect((await api('camille', 'POST', '/feeding/foods', food)).status).toBe(201);
    }

    await openAs(page, 'camille', '/repas');
    await openMorningSheet(page);

    await openLine(page, '8 chats');
    await page.getByTestId('editor-mode-pet').click();
    await page.getByTestId('editor-grams').fill('50');
    await center('editor-grams');
    await shot('1-quantite-par-animal');

    await page.getByTestId('editor-mode-group').click();
    await page.getByTestId('editor-grams').fill('400');
    await center('editor-grams');
    await shot('2-quantite-pour-tout-le-groupe');

    await expect(proposedFoods(page)).toHaveCount(6);
    await center('editor-foods');
    await shot('3-aliments-du-foyer');

    await page.getByTestId('editor-food-search').fill('royal');
    await expect(proposedFoods(page)).toHaveCount(1);
    await center('editor-foods');
    await shot('4-recherche-d-un-aliment');

    await page.getByTestId('editor-food-search').fill('');
    await newFood(page, 'Pro Plan Sterilised', 'Purina', 'croquettes');
    await center('editor-new-food');
    await shot('5-ajouter-un-aliment-avec-sa-marque');

    await page.getByTestId('editor-food-name').fill('dur');
    await expect(page.getByTestId('editor-food-known')).toBeVisible();
    await center('editor-new-food');
    await shot('6-dur-existe-deja');

    await page.getByTestId('editor-food-royal-canin-medium-adult').click();
    await page.getByTestId('editor-mode-pet').click();
    await page.getByTestId('editor-grams').fill('50');
    await page.getByTestId('editor-save').click();
    await expect(line(page, '8 chats').getByTestId('line-per-pet')).toHaveText(/50\sg chacun/);
    await page.getByRole('button', { name: 'Fermer le message' }).click();
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot('7-la-feuille-400-g-pour-le-groupe-50-g-chacun');

    await openLine(page, 'Marley');
    await expect(page.getByTestId('editor-quantity-mode')).toHaveCount(0);
    await center('editor-grams');
    await shot('8-un-animal-seul-pas-de-choix');
    await page.keyboard.press('Escape');

    await openMenuTab(page, await petId('camille', 'Azur'));
    await expect(menuLine(page, 'royal-canin-medium-adult')).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot('9-fiche-onglet-alimentation');

    await menuLine(page, 'royal-canin-medium-adult').getByTestId('pet-menu-edit').click();
    await expect(editor(page)).toBeVisible();
    await center('editor-foods');
    await shot('10-fiche-modifier-le-menu');
  });
});
