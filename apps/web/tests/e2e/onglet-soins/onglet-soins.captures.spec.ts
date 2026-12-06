import { test, expect } from '@playwright/test';
import { capture, expectNoHorizontalOverflow, openAs, resetDemo } from '../support/demo';
import { createTreatment, openCares, openPetMenu, treatmentRow } from './support';

const FOLDER = 'onglet-soins';

test.describe('Captures : onglet Soins', () => {
  test.beforeEach(() => resetDemo());

  test('liste, ajout depuis le menu, arrêt et traitements finis', async ({ page }, testInfo) => {
    await createTreatment('Marley', 'Cortivet', '1/2', 'comprimé', ['morning', 'evening'], { instructions: 'Dans la pâtée' });
    await createTreatment('Marley', 'Collyre', '2', 'goutte', ['noon'], { ends_on: '2027-01-15' });
    await createTreatment('Marley', 'Metacam', '3/4', 'ml', ['evening']);

    await openAs(page, 'camille', '/content/pets');
    await openPetMenu(page, 'Marley');
    await capture(page, testInfo, FOLDER, '1-menu-de-la-liste');

    await page.getByTestId('pet-action-add-treatment').click();
    await expect(page.getByTestId('treatment-editor')).toBeVisible();
    await expect(page.getByTestId('treatment-pet-Marley')).toHaveAttribute('aria-pressed', 'true');
    await capture(page, testInfo, FOLDER, '2-editeur-ouvert-pour-marley');

    await page.getByTestId('treatment-medication').fill('Vermifuge');
    await page.getByTestId('treatment-quantity-¼').click();
    await page.getByTestId('treatment-save').click();
    await expect(treatmentRow(page, 'Vermifuge')).toBeVisible();
    await openCares(page, 'Marley');
    await expect(treatmentRow(page, 'Cortivet')).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await capture(page, testInfo, FOLDER, '3-onglet-soins-liste', true);

    await treatmentRow(page, 'Metacam').getByTestId('pet-treatment-stop').click();
    await treatmentRow(page, 'Metacam').scrollIntoViewIfNeeded();
    await capture(page, testInfo, FOLDER, '4-arreter-confirmation');
    await page.getByTestId('pet-treatment-stop-confirm').click();
    await expect(page.getByTestId('pet-care-message')).toContainText('arrêté');
    await page.getByTestId('pet-care-finished-toggle').click();
    await expect(treatmentRow(page, 'Metacam')).toHaveAttribute('data-state', 'finished');
    await expectNoHorizontalOverflow(page);
    await capture(page, testInfo, FOLDER, '5-traitements-finis', true);
  });
});
