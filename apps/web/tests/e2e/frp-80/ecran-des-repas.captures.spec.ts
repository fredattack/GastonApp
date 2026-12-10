import { test, expect } from '@playwright/test';
import { capture, expectNoHorizontalOverflow, line, openAs, resetDemo, sheetReady } from '../support/demo';
import { openLineMenu, orderRow } from './support';

const FOLDER = 'frp-80';

test.describe('FRP-80 : écran des repas, captures', () => {
  test.beforeEach(() => resetDemo());

  test('le bouton « ... », les menus suspendus, l\'ordre, supprimer et dupliquer', async ({ page }, testInfo) => {
    const shot = async (name: string) => {
      await expectNoHorizontalOverflow(page);
      await capture(page, testInfo, FOLDER, name);
    };

    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    await page.getByTestId('slot-morning').click();
    await shot('1-la-feuille-avec-le-bouton-trois-points');

    await openLineMenu(page, 'Pablo');
    await shot('2-menu-d-un-menu-en-service');
    await page.getByTestId('line-menu-suspend').click();
    await expect(page.getByTestId('sheet-notice')).toContainText('Pablo est suspendu');
    await openLineMenu(page, 'Lewis');
    await page.getByTestId('line-menu-suspend').click();
    await expect(page.getByTestId('sheet-notice')).toContainText('Lewis est suspendu');

    await page.getByTestId('sheet-toggle-suspended').scrollIntoViewIfNeeded();
    await shot('3-menus-suspendus-masques');

    await page.getByTestId('sheet-toggle-suspended').click();
    await page.getByTestId('group-suspended').scrollIntoViewIfNeeded();
    await shot('4-menus-suspendus-affiches');
    await openLineMenu(page, 'Lewis');
    await shot('5-menu-d-un-menu-suspendu');
    await page.keyboard.press('Escape');

    await page.getByTestId('sheet-order-pets').click();
    await expect(page.getByTestId('pet-order')).toBeVisible();
    await shot('6-ordre-des-animaux');
    await orderRow(page, 'Athos').getByTestId('pet-order-handle').focus();
    for (let step = 0; step < 5; step++) await page.keyboard.press('ArrowUp');
    await shot('7-athos-monte-en-tete');
    await page.getByTestId('pet-order-save').click();
    await expect(page.getByTestId('line-label').first()).toHaveText('Athos');
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot('8-la-feuille-dans-le-nouvel-ordre');

    await openLineMenu(page, 'Marley');
    await page.getByTestId('line-menu-delete').click();
    await expect(page.getByTestId('delete-menu')).toBeVisible();
    await shot('9-confirmer-la-suppression');
    await page.getByTestId('delete-menu-cancel').click();

    await openLineMenu(page, 'Marley');
    await page.getByTestId('line-menu-duplicate').click();
    await expect(page.getByTestId('line-editor')).toContainText('Dupliquer le menu');
    await shot('10-dupliquer-ouvre-l-editeur');

    await page.getByTestId('line-editor').getByRole('button', { name: /fermer/i }).first().click();
    await openLineMenu(page, 'Marley');
    await page.getByTestId('line-menu-delete').click();
    await page.getByTestId('delete-menu-confirm').click();
    await expect(line(page, 'Marley')).toHaveCount(0);
    await shot('11-menu-supprime');
  });
});
