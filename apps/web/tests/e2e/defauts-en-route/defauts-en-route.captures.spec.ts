import { test, expect } from '@playwright/test';
import { capture, expectNoHorizontalOverflow, openAs, resetDemo, sheetReady } from '../support/demo';
import { pateeForLewisAtNoon } from '../calcul-multi-repas/support';
import { addPet } from '../fiche-menu/support';
import { fakeMicrophone, row, say } from '../frp-25/support';
import { openPetCard, openSheetWithThreeMeals } from './support';

const FOLDER = 'defauts-en-route';

test.describe('Défauts relevés en route, captures', () => {
  test.beforeEach(() => resetDemo());

  test('feuille à trois repas, fiche titrée au nom de l\'animal, menu dicté sans repas', async ({ page }, testInfo) => {
    await pateeForLewisAtNoon();
    await openSheetWithThreeMeals(page);
    await page.getByTestId('slot-noon').click();
    await expectNoHorizontalOverflow(page);
    await capture(page, testInfo, FOLDER, '1-feuille-trois-repas-midi');

    await openPetCard(page, 'Marley', 'soins');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Marley');
    await capture(page, testInfo, FOLDER, '2-fiche-titree-marley');

    await addPet('Zorro');
    await fakeMicrophone(page);
    await openAs(page, 'camille', '/feuille');
    await sheetReady(page);
    await say(page, 'Zorro mange 120 grammes de croquettes');
    await expect(page.getByTestId('voice-outcome')).toContainText('nouvelle ration de 120 g de Croquettes');
    await capture(page, testInfo, FOLDER, '3-menu-dicte-sans-repas');
    await page.getByTestId('voice-confirm').click();
    await page.getByTestId('voice-close').click();
    await expect(row(page, 'Zorro').getByTestId('line-quantity')).toContainText('120');
    await row(page, 'Zorro').scrollIntoViewIfNeeded();
    await capture(page, testInfo, FOLDER, '4-zorro-sur-la-feuille');
  });
});
