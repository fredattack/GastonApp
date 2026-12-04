import { test, expect } from '@playwright/test';
import { api, API_URL, openAs, resetDemo, sheetReady, watchForCrashes } from '../support/demo';
import { expectPhotoShown, petId, phonePhoto } from './support';

test.describe('Photos des animaux', () => {
  test.beforeEach(() => resetDemo());

  test('photo de profil : ajouter, voir dans la liste et sur la feuille, changer, retirer', async ({ page }) => {
    const crashes = watchForCrashes(page);
    await openAs(page, 'camille', '/content/pets');

    const card = page.getByTestId('pet-card-Marley');
    await expect(card.getByTestId('pet-card-avatar')).toHaveAttribute('data-photo', 'non');
    await card.click();

    const block = page.getByTestId('pet-profile-photo');
    await expect(block.getByTestId('pet-profile-change')).toHaveText('Ajouter une photo');
    const upload = page.waitForResponse((response) => response.url().includes('/photos') && response.request().method() === 'POST');
    await page.getByTestId('pet-profile-input').setInputFiles(await phonePhoto(page, 'Marley', 30));
    const sent = await upload;
    expect(sent.status()).toBe(201);
    const body = await sent.json();
    expect(body.data.width).toBe(1600);
    expect(Math.abs(body.data.height - 1067)).toBeLessThanOrEqual(1);

    await expect(page.getByText('Photo de Marley enregistrée.')).toBeVisible();
    await expectPhotoShown(page.getByTestId('pet-profile-avatar'));
    await expect(block.getByTestId('pet-profile-change')).toHaveText('Changer la photo');

    await page.goto('/content/pets');
    await expectPhotoShown(page.getByTestId('pet-card-Marley').getByTestId('pet-card-avatar'));
    await expect(page.getByTestId('pet-card-Pepper').getByTestId('pet-card-avatar')).toHaveAttribute('data-photo', 'non');

    await page.goto('/feuille');
    await sheetReady(page);
    const marleyLine = page.locator('[data-testid^="line-"][data-label="Marley"]');
    await expectPhotoShown(marleyLine.getByTestId('line-photo'));
    await expect(page.locator('[data-testid^="line-"][data-label="Pepper & Salt"]').getByTestId('line-photos')).toHaveCount(0);

    await page.goto(`/content/pets/${await petId('Marley')}`);
    const firstUrl = await page.getByTestId('pet-profile-avatar').getAttribute('src');
    await page.getByTestId('pet-profile-input').setInputFiles(await phonePhoto(page, 'Marley 2', 200));
    await expect.poll(() => page.getByTestId('pet-profile-avatar').getAttribute('src')).not.toBe(firstUrl);
    await expectPhotoShown(page.getByTestId('pet-profile-avatar'));

    await page.getByTestId('pet-profile-remove').click();
    await expect(page.getByText('Photo retirée du profil. Elle reste dans la galerie.')).toBeVisible();
    await expect(page.getByTestId('pet-profile-avatar')).toHaveAttribute('data-photo', 'non');
    await expect(page.getByTestId('pet-profile-from-gallery')).toBeVisible();

    expect(crashes).toEqual([]);
  });

  test('galerie : ajouter depuis le téléphone, voir en grand, choisir la photo de profil, supprimer', async ({ page }) => {
    const crashes = watchForCrashes(page);
    const marley = await petId('Marley');
    await openAs(page, 'camille', `/content/pets/${marley}`);

    await page.getByTestId('pet-tab-galleries').click();
    await expect(page.getByText('Ajoutez des photos de Marley depuis le téléphone : appareil photo ou galerie.')).toBeVisible();
    await expect(page.getByTestId('pet-gallery-input')).toHaveAttribute('accept', 'image/*');

    await page.getByTestId('pet-gallery-input').setInputFiles([
      await phonePhoto(page, 'Promenade', 100),
      await phonePhoto(page, 'Sieste', 260, 2000, 3000),
      await phonePhoto(page, 'Jardin', 330),
    ]);
    await expect(page.getByText('3 photos ajoutées.')).toBeVisible();
    await expect(page.getByTestId('pet-gallery-count')).toHaveText('3 photos');
    const thumbs = page.getByTestId('pet-gallery-photo');
    await expect(thumbs).toHaveCount(3);
    for (const thumb of await thumbs.locator('img').all()) {
      await expect
        .poll(() => thumb.evaluate((element) => Math.max((element as HTMLImageElement).naturalWidth, (element as HTMLImageElement).naturalHeight)))
        .toBe(400);
    }

    await thumbs.nth(1).click();
    const viewer = page.getByTestId('pet-photo-viewer');
    await expect(viewer.getByTestId('pet-photo-position')).toHaveText('2 / 3');
    const large = viewer.getByTestId('pet-photo-large');
    await expect.poll(() => large.evaluate((element) => (element as HTMLImageElement).naturalHeight)).toBe(1600);

    await viewer.getByTestId('pet-photo-make-profile').click();
    await expect(viewer.getByTestId('pet-photo-is-profile')).toBeVisible();
    await expectPhotoShown(page.getByTestId('pet-profile-avatar'));

    await viewer.getByTestId('pet-photo-next').click();
    await expect(viewer.getByTestId('pet-photo-position')).toHaveText('3 / 3');
    await viewer.getByTestId('pet-photo-delete').click();
    await expect(viewer.getByTestId('pet-photo-confirm')).toContainText('Supprimer cette photo ?');
    await viewer.getByTestId('pet-photo-delete-confirm').click();
    await expect(page.getByText('Photo supprimée.')).toBeVisible();
    await expect(viewer.getByTestId('pet-photo-position')).toHaveText('2 / 2');

    await viewer.getByTestId('pet-photo-close').click();
    await expect(viewer).toHaveCount(0);
    await expect(thumbs).toHaveCount(2);
    await expect(page.getByTestId('pet-gallery-profile-badge')).toHaveCount(1);

    await page.reload();
    await page.getByTestId('pet-tab-galleries').click();
    await expect(page.getByTestId('pet-gallery-photo')).toHaveCount(2);

    expect(crashes).toEqual([]);
  });

  test("un fichier qui n'est pas une photo est refusé avec la raison", async ({ page }) => {
    await openAs(page, 'camille', `/content/pets/${await petId('Marley')}`);
    await page.getByTestId('pet-profile-input').setInputFiles({
      name: 'ordonnance.jpg',
      mimeType: 'image/jpeg',
      buffer: Buffer.from('ce n’est pas une photo'),
    });

    await expect(page.getByTestId('pet-profile-error')).toHaveText('Envoyez une photo JPEG, PNG ou WebP.');
    await expect(page.getByTestId('pet-profile-avatar')).toHaveAttribute('data-photo', 'non');
  });

  test("les photos d'un foyer ne se voient pas depuis un autre foyer", async ({ page }) => {
    const marley = await petId('Marley');
    await openAs(page, 'camille', `/content/pets/${marley}`);
    await page.getByTestId('pet-profile-input').setInputFiles(await phonePhoto(page, 'Marley', 30));
    await expectPhotoShown(page.getByTestId('pet-profile-avatar'));
    const { body } = await api<{ data: { id: string; url: string }[] }>('camille', 'GET', `/pets/${marley}/photos`);
    const photo = body.data[0];

    const neighbour = await api('dominique', 'GET', `/pets/${marley}/photos`);
    expect(neighbour.status).toBe(404);
    const theirs = await api<{ data: { name: string; photo: unknown }[] }>('dominique', 'GET', '/pets');
    expect(JSON.stringify(theirs.body)).not.toContain(photo.id);
    expect((await api('dominique', 'DELETE', `/pets/${marley}/photos/${photo.id}`)).status).toBe(404);

    const origin = new URL(API_URL).origin;
    expect((await fetch(`${origin}${photo.url}`)).status).toBe(200);
    expect((await fetch(`${origin}${photo.url.split('?')[0]}`)).status).toBe(403);
    expect((await fetch(`${origin}${photo.url.replace('signature=', 'signature=0')}`)).status).toBe(403);
  });
});
