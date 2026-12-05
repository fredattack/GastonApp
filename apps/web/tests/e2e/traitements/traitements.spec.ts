import { test, expect, Page } from '@playwright/test';
import { api, openAs, resetDemo, sheetReady, watchForCrashes } from '../support/demo';
import { petId } from '../frp-25/support';
import { openVoice, write } from '../cest-note/support';
import { addTreatment, careRow, careToday, totalsText } from './support';

const evening = async (page: Page) => {
  await openAs(page, 'camille', '/');
  await sheetReady(page);
  await page.getByTestId('slot-evening').click();
};

const createCortivet = async (pets: string[] = ['Marley']) => {
  const ids = await Promise.all(pets.map((name) => petId('camille', name)));
  await api('camille', 'POST', '/treatments', {
    pet_ids: ids, medication: 'Cortivet', quantity: '1/2', unit: 'comprimé', meal_slots: ['evening'],
  });
};

const createSitterLink = async (page: Page): Promise<string> => {
  await openAs(page, 'camille', '/plus');
  await page.getByTestId('plus-vacances').click();
  await page.getByTestId('sitter-label').fill('La voisine');
  await page.getByTestId('sitter-new-can-check').click();
  await page.getByTestId('sitter-create').click();
  await expect(page.getByTestId('vacation-message')).toContainText('Le lien pour La voisine est prêt');
  return (await page.getByTestId('sitter-url').first().innerText()).trim();
};

test.describe('Traitements : un médicament au repas, coché sur la feuille', () => {
  test.beforeEach(() => resetDemo());

  test('formulaire : ½ comprimé pour Marley et Pablo le soir, un soin par animal, rien dans les totaux', async ({ page }) => {
    const problems = watchForCrashes(page);
    await evening(page);
    const totalsBefore = await totalsText(page);

    await addTreatment(page, { pets: ['Marley', 'Pablo'], medication: 'Cortivet', quick: '½', unit: 'comprimé', slots: ['evening'], instructions: 'Dans une boulette de pâtée' });
    await expect(page.getByTestId('treatment-preview')).toContainText('½ comprimé');
    await page.getByTestId('treatment-save').click();
    await expect(page.getByTestId('treatment-editor')).toHaveCount(0);

    const block = page.getByTestId('care-block');
    await expect(block).toContainText('Soins du soir');
    await expect(careRow(page, 'Marley', 'Cortivet').getByTestId('care-dose')).toHaveText('½ comprimé');
    await expect(careRow(page, 'Pablo', 'Cortivet').getByTestId('care-dose')).toHaveText('½ comprimé');
    await expect(block).toContainText('Dans une boulette de pâtée');
    expect(await totalsText(page)).toBe(totalsBefore);

    await careRow(page, 'Marley', 'Cortivet').getByTestId('care-check').click();
    await expect(careRow(page, 'Marley', 'Cortivet').getByTestId('care-given')).toBeVisible();
    expect(await totalsText(page)).toBe(totalsBefore);

    const care = await careToday();
    expect(care.evening.map((item) => `${item.pet_name} ${item.dose} ${item.done}`).sort()).toEqual(['Marley ½ comprimé true', 'Pablo ½ comprimé false']);
    expect(care.morning).toEqual([]);
    expect(problems).toEqual([]);
  });

  test('saisie libre 1 1/2 et unité libre : la feuille affiche « 1 ½ sachet »', async ({ page }) => {
    await evening(page);
    await addTreatment(page, { pets: ['Lewis'], medication: 'Smecta', free: '1 1/2', slots: ['evening'] });
    await page.getByTestId('treatment-unit-free').fill('sachet');
    await expect(page.getByTestId('treatment-preview')).toContainText('1 ½ sachet');
    await page.getByTestId('treatment-save').click();
    await expect(careRow(page, 'Lewis', 'Smecta').getByTestId('care-dose')).toHaveText('1 ½ sachet');
  });

  test('pas pris : le soin reste à refaire et le rappel s\'accepte, comme le repas pas fini', async ({ page }) => {
    await createCortivet();
    await evening(page);

    await careRow(page, 'Marley', 'Cortivet').getByTestId('care-refused').click();
    await expect(page.getByTestId('leftover-message')).toContainText("Marley n'a pas pris Cortivet. Je vous rappelle à");
    await page.getByTestId('leftover-accept').click();
    await expect(page.getByTestId('leftover-saved')).toContainText(/redonner Cortivet à Marley/i);
    await expect(careRow(page, 'Marley', 'Cortivet').getByTestId('care-not-taken')).toBeVisible();
    await expect(page.getByTestId('leftover-reminders')).toContainText('Redonner Cortivet à Marley');

    await careRow(page, 'Marley', 'Cortivet').getByTestId('care-check').click();
    await expect(careRow(page, 'Marley', 'Cortivet').getByTestId('care-given')).toBeVisible();
    expect((await careToday()).evening[0]).toMatchObject({ done: true, not_taken: false });
  });

  test('gardien : il voit le soin du soir et le coche, le foyer le voit', async ({ page, browser }) => {
    await createCortivet();
    const url = await createSitterLink(page);

    const sitter = await (await browser.newContext()).newPage();
    await sitter.goto(url);
    const row = sitter.getByTestId('care-Marley-Cortivet');
    await expect(row.getByTestId('care-dose')).toHaveText('½ comprimé');
    await row.getByTestId('care-check').click();
    await expect(row.getByTestId('care-given')).toContainText('La voisine');

    const care = await careToday();
    expect(care.evening[0]).toMatchObject({ pet_name: 'Marley', done: true });
  });

  test('voix (doublure) : « un demi comprimé » crée le traitement après confirmation, puis « j\'ai donné » coche le soin', async ({ page }) => {
    await evening(page);
    await openVoice(page);
    await write(page, 'Marley prend un demi comprimé de Cortivet le soir pendant 10 jours');
    await expect(page.getByTestId('voice-outcome')).toContainText('½ comprimé de Cortivet');
    const created = page.waitForResponse((response) => response.url().endsWith('/ai') && response.request().postDataJSON()?.confirmed === true);
    await page.getByTestId('voice-confirm').click();
    expect((await (await created).json()).message).toContain('Traitement ajouté. Marley : ½ comprimé de Cortivet, soir');
    await expect(page.getByTestId('voice-outcome')).toHaveAttribute('data-tone', 'ok');
    await page.getByTestId('voice-close').click();
    await expect(careRow(page, 'Marley', 'Cortivet').getByTestId('care-dose')).toHaveText('½ comprimé');

    await openVoice(page);
    const marked = page.waitForResponse((response) => response.url().endsWith('/ai'));
    await write(page, "J'ai donné son Cortivet à Marley ce soir");
    expect((await (await marked).json()).message).toBe('Soin du soir coché : Marley : ½ comprimé de Cortivet.');
    await expect(page.getByTestId('voice-outcome')).toHaveAttribute('data-tone', 'ok');
    await page.getByTestId('voice-close').click();
    await expect(careRow(page, 'Marley', 'Cortivet').getByTestId('care-given')).toBeVisible();
  });

  test('écran par animal : le soin du soir de Marley se coche aussi depuis sa fiche', async ({ page }) => {
    await createCortivet();
    const id = await petId('camille', 'Marley');
    await openAs(page, 'camille', `/content/pets/${id}`);
    await page.getByTestId('pet-tab-fooding').click();
    const row = page.getByTestId('pet-care-evening').getByTestId('care-Marley-Cortivet');
    await expect(row.getByTestId('care-dose')).toHaveText('½ comprimé');
    await row.getByTestId('care-check').click();
    await expect(row.getByTestId('care-given')).toBeVisible();
    expect((await careToday()).evening[0].done).toBe(true);
  });

  test('suspendre le traitement le retire de la feuille', async ({ page }) => {
    await createCortivet();
    await evening(page);
    await careRow(page, 'Marley', 'Cortivet').getByTestId('care-open').click();
    await expect(page.getByTestId('treatment-editor')).toBeVisible();
    await page.getByTestId('treatment-suspend').click();
    await expect(page.getByTestId('treatment-editor')).toHaveCount(0);
    await expect(careRow(page, 'Marley', 'Cortivet')).toHaveCount(0);
  });
});
