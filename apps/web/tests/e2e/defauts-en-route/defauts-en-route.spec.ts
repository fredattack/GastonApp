import { test, expect } from '@playwright/test';
import { expectNoHorizontalOverflow, resetDemo, sheetReady, openAs } from '../support/demo';
import { pateeForLewisAtNoon } from '../calcul-multi-repas/support';
import { fakeMicrophone, row, say } from '../frp-25/support';
import { addPet } from '../fiche-menu/support';
import { allDoneFitsTheScreen, openPetCard, openSheetWithThreeMeals } from './support';

test.describe('Défauts relevés en route', () => {
  test.beforeEach(() => resetDemo());

  test('la feuille à trois repas tient dans la largeur du téléphone, à chaque repas', async ({ page }) => {
    await pateeForLewisAtNoon();
    await openSheetWithThreeMeals(page);
    for (const slot of ['morning', 'noon', 'evening']) {
      await page.getByTestId(`slot-${slot}`).click();
      await expect(page.getByTestId(`slot-${slot}`)).toHaveAttribute('aria-selected', 'true');
      await expectNoHorizontalOverflow(page);
      await allDoneFitsTheScreen(page);
    }
  });

  test('la fiche d\'un animal porte son nom en titre, quel que soit l\'onglet', async ({ page }) => {
    await openPetCard(page, 'Marley');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Marley');
    await openPetCard(page, 'Marley', 'soins');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Marley');
    await expect(page.getByText('Modifier un animal')).toHaveCount(0);
  });

  test('« Zorro mange 120 grammes de croquettes », sans repas, est compris et arrive sur la feuille', async ({ page }) => {
    await addPet('Zorro');
    await fakeMicrophone(page);
    await openAs(page, 'camille', '/feuille');
    await sheetReady(page);
    await expect(row(page, 'Zorro')).toHaveCount(0);

    await say(page, 'Zorro mange 120 grammes de croquettes');
    await expect(page.getByTestId('voice-outcome')).toContainText('nouvelle ration de 120 g de Croquettes');
    await page.getByTestId('voice-confirm').click();
    await expect(page.getByTestId('voice-outcome')).toHaveAttribute('data-tone', 'ok');
    await page.getByTestId('voice-close').click();

    await expect(row(page, 'Zorro').getByTestId('line-quantity')).toContainText('120');
  });
});
