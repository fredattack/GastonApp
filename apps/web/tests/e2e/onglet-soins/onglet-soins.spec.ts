import { test, expect } from '@playwright/test';
import { api, openAs, resetDemo, watchForCrashes } from '../support/demo';
import { createTreatment, openCares, openPetMenu, treatmentRow } from './support';

test.describe('Onglet Soins de la fiche animal', () => {
  test.beforeEach(() => resetDemo());

  test('les traitements de Marley sont listés : dose fractionnée, repas, début et « en continu »', async ({ page }) => {
    const problems = watchForCrashes(page);
    await createTreatment('Marley', 'Cortivet', '1/2', 'comprimé', ['morning', 'evening'], { instructions: 'Dans la pâtée' });
    await createTreatment('Pablo', 'Smecta', '1', 'sachet', ['evening']);
    await openAs(page, 'camille', '/content/pets');
    await page.getByTestId('pet-card-Marley').getByTestId('pet-card-name').click();
    await page.getByTestId('pet-tab-cares').click();

    const row = page.getByTestId('pet-care-current').getByTestId('pet-treatment-Cortivet');
    await expect(row.getByTestId('pet-treatment-dose')).toHaveText('½ comprimé');
    await expect(row.getByTestId('pet-treatment-meals')).toContainText('matin, soir');
    await expect(row.getByTestId('pet-treatment-period')).toContainText(/depuis le .+, en continu/);
    await expect(row).toContainText('Dans la pâtée');
    await expect(treatmentRow(page, 'Smecta')).toHaveCount(0);
    await expect(page.getByText('Bientôt disponible')).toHaveCount(0);
    expect(problems).toEqual([]);
  });

  test('ajouter, modifier puis arrêter un traitement depuis l\'onglet Soins', async ({ page }) => {
    const problems = watchForCrashes(page);
    await openAs(page, 'camille', '/content/pets');
    await openCares(page, 'Marley');
    await expect(page.getByTestId('pet-care-empty')).toContainText('Aucun traitement en cours pour Marley');

    await page.getByTestId('pet-add-treatment').click();
    await expect(page.getByTestId('treatment-pet-Marley')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('treatment-medication').fill('Cortivet');
    await page.getByTestId('treatment-quantity-¾').click();
    await page.getByTestId('treatment-unit-comprimé').click();
    await page.getByTestId('treatment-save').click();
    await expect(page.getByTestId('pet-care-message')).toContainText('Traitement ajouté pour Marley.');
    await expect(treatmentRow(page, 'Cortivet').getByTestId('pet-treatment-dose')).toHaveText('¾ comprimé');

    await treatmentRow(page, 'Cortivet').getByTestId('pet-treatment-edit').click();
    await expect(page.getByTestId('treatment-medication')).toHaveValue('Cortivet');
    await page.getByTestId('treatment-quantity-½').click();
    await page.getByTestId('treatment-save').click();
    await expect(page.getByTestId('pet-care-message')).toContainText('Le traitement de Marley est modifié.');
    await expect(treatmentRow(page, 'Cortivet').getByTestId('pet-treatment-dose')).toHaveText('½ comprimé');

    await treatmentRow(page, 'Cortivet').getByTestId('pet-treatment-stop').click();
    await page.getByTestId('pet-treatment-stop-confirm').click();
    await expect(page.getByTestId('pet-care-message')).toContainText('Le traitement Cortivet de Marley est arrêté.');
    await expect(page.getByTestId('pet-care-empty')).toBeVisible();
    await page.getByTestId('pet-care-finished-toggle').click();
    await expect(treatmentRow(page, 'Cortivet')).toHaveAttribute('data-state', 'finished');

    const { body } = await api<{ care: Record<string, { medication: string }[]> }>('camille', 'GET', '/feeding/sheet');
    expect(Object.values(body.care).flat().map((item) => item.medication)).not.toContain('Cortivet');
    expect(problems).toEqual([]);
  });

  test('menu de la liste : « Ajouter un traitement » ouvre l\'onglet Soins avec l\'éditeur', async ({ page }) => {
    await openAs(page, 'camille', '/content/pets');
    await openPetMenu(page, 'Marley');
    await page.getByTestId('pet-action-add-treatment').click();
    await expect(page).toHaveURL(/onglet=soins/);
    await expect(page.getByTestId('pet-tab-cares')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('treatment-editor')).toBeVisible();
    await expect(page.getByTestId('treatment-pet-Marley')).toHaveAttribute('aria-pressed', 'true');
  });

  test('menu de la liste : « Ajouter un menu » ouvre l\'onglet Nourriture, plus de rendez-vous', async ({ page }) => {
    await openAs(page, 'camille', '/content/pets');
    await openPetMenu(page, 'Marley');
    await expect(page.getByText(/rendez-vous/i)).toHaveCount(0);
    await page.getByTestId('pet-action-add-menu').click();
    await expect(page).toHaveURL(/onglet=alimentation/);
    await expect(page.getByTestId('pet-tab-fooding')).toHaveAttribute('aria-pressed', 'true');
  });
});
