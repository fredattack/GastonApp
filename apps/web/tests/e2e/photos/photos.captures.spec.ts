import { test, expect, type Page, type TestInfo } from '@playwright/test';
import { api, capture, expectNoHorizontalOverflow, openAs, resetDemo, sheetReady } from '../support/demo';
import { expectPhotoShown, petId, phonePhoto } from './support';

const FOLDER = 'frp-79/photos';

const shot = async (page: Page, testInfo: TestInfo, name: string) => {
  await expectNoHorizontalOverflow(page);
  await capture(page, testInfo, FOLDER, name);
};

test.describe('Photos des animaux : captures', () => {
  test.beforeEach(() => resetDemo());

  test('profil, liste, feuille, galerie et visionneuse', async ({ page }, testInfo) => {
    const marley = await petId('Marley');
    const pepper = await petId('Pepper');
    await openAs(page, 'camille', `/content/pets/${pepper}`);
    await page.getByTestId('pet-profile-input').setInputFiles(await phonePhoto(page, 'Pepper', 20));
    await expectPhotoShown(page.getByTestId('pet-profile-avatar'));

    await page.goto(`/content/pets/${marley}`);
    await expect(page.getByTestId('pet-profile-change')).toHaveText('Ajouter une photo');
    await shot(page, testInfo, '1-fiche-sans-photo');

    await page.getByTestId('pet-profile-input').setInputFiles(await phonePhoto(page, 'Marley', 200));
    await expectPhotoShown(page.getByTestId('pet-profile-avatar'));
    await shot(page, testInfo, '2-fiche-avec-photo-de-profil');

    await page.goto('/content/pets');
    await expectPhotoShown(page.getByTestId('pet-card-Marley').getByTestId('pet-card-avatar'));
    await shot(page, testInfo, '3-liste-des-animaux');

    await page.goto('/feuille');
    await sheetReady(page);
    await expectPhotoShown(page.locator('[data-testid^="line-"][data-label="Marley"]').getByTestId('line-photo'));
    await shot(page, testInfo, '4-feuille-des-repas');

    await page.goto(`/content/pets/${marley}`);
    await page.getByTestId('pet-tab-galleries').click();
    await page.getByTestId('pet-gallery-input').setInputFiles([
      await phonePhoto(page, 'Promenade', 100),
      await phonePhoto(page, 'Sieste', 260, 2000, 3000),
      await phonePhoto(page, 'Jardin', 330),
    ]);
    await expect(page.getByTestId('pet-gallery-photo')).toHaveCount(4);
    await expect(page.getByText('3 photos ajoutées.')).toBeHidden({ timeout: 10_000 });
    await shot(page, testInfo, '5-galerie');

    await page.getByTestId('pet-gallery-photo').nth(1).click();
    const large = page.getByTestId('pet-photo-large');
    await expect.poll(() => large.evaluate((element) => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await shot(page, testInfo, '6-photo-en-grand');

    await page.getByTestId('pet-photo-delete').click();
    await shot(page, testInfo, '7-confirmer-la-suppression');

    const { body } = await api<{ data: unknown[] }>('camille', 'GET', `/pets/${marley}/photos`);
    expect(body.data).toHaveLength(4);
  });
});
