import { test, expect } from '@playwright/test';
import { api, capture, expectNoHorizontalOverflow, openAs, resetDemo, sheetReady } from '../support/demo';
import { petId } from '../frp-25/support';
import { openVoice, write } from '../cest-note/support';
import { addTreatment, careRow, careToday, totalsText } from './support';

const FOLDER = 'traitements';

test.describe('Captures : traitements', () => {
  test.beforeEach(() => resetDemo());

  test('formulaire, bloc Soins, pas pris et rappel, fiche de l\'animal', async ({ page }, testInfo) => {
    await openAs(page, 'camille', '/');
    await sheetReady(page);
    await page.getByTestId('slot-evening').click();
    const totalsBefore = await totalsText(page);

    await addTreatment(page, { pets: ['Marley', 'Pablo'], medication: 'Cortivet', quick: '½', unit: 'comprimé', slots: ['evening'], instructions: 'Dans une boulette de pâtée' });
    await expect(page.getByTestId('treatment-preview')).toContainText('½ comprimé');
    await expectNoHorizontalOverflow(page);
    await capture(page, testInfo, FOLDER, '1-formulaire-demi-comprime');

    await page.getByTestId('treatment-save').click();
    await expect(careRow(page, 'Marley', 'Cortivet')).toBeVisible();
    await page.getByTestId('care-block').scrollIntoViewIfNeeded();
    expect(await totalsText(page)).toBe(totalsBefore);
    await expectNoHorizontalOverflow(page);
    await capture(page, testInfo, FOLDER, '2-feuille-soins-du-soir');

    await careRow(page, 'Marley', 'Cortivet').getByTestId('care-check').click();
    await expect(careRow(page, 'Marley', 'Cortivet').getByTestId('care-given')).toBeVisible();
    await careRow(page, 'Pablo', 'Cortivet').getByTestId('care-refused').click();
    await expect(page.getByTestId('leftover-proposal')).toBeVisible();
    await capture(page, testInfo, FOLDER, '3-pas-pris-proposition-de-rappel');

    await page.getByTestId('leftover-accept').click();
    await expect(page.getByTestId('leftover-saved')).toBeVisible();
    await page.getByTestId('care-block').scrollIntoViewIfNeeded();
    await capture(page, testInfo, FOLDER, '4-coche-et-pas-pris');

    const care = (await careToday()).evening.map((item) => `${item.pet_name} ${item.done} ${item.not_taken}`).sort();
    expect(care).toEqual(['Marley true false', 'Pablo false true']);

    const id = await petId('camille', 'Marley');
    await page.goto(`/content/pets/${id}`);
    await page.getByTestId('pet-tab-fooding').click();
    await expect(page.getByTestId('pet-care-evening').getByTestId('care-Marley-Cortivet')).toBeVisible();
    await page.getByTestId('pet-care-evening').scrollIntoViewIfNeeded();
    await expectNoHorizontalOverflow(page);
    await capture(page, testInfo, FOLDER, '5-fiche-de-marley');
  });

  test('gardien et voix', async ({ page, browser }, testInfo) => {
    const ids = await Promise.all(['Marley', 'Lewis'].map((name) => petId('camille', name)));
    await api('camille', 'POST', '/treatments', { pet_ids: [ids[0]], medication: 'Cortivet', quantity: '3/4', unit: 'comprimé', meal_slots: ['evening'] });
    await api('camille', 'POST', '/treatments', { pet_ids: [ids[1]], medication: 'Smecta', quantity: '1 1/2', unit: 'sachet', meal_slots: ['evening'] });

    await openAs(page, 'camille', '/plus');
    await page.getByTestId('plus-vacances').click();
    await page.getByTestId('sitter-label').fill('La voisine');
    await page.getByTestId('sitter-new-can-check').click();
    await page.getByTestId('sitter-create').click();
    const url = (await page.getByTestId('sitter-url').first().innerText()).trim();

    const sitter = await (await browser.newContext({ viewport: page.viewportSize() ?? undefined })).newPage();
    await sitter.goto(url);
    await sitter.getByTestId('care-Marley-Cortivet').getByTestId('care-check').click();
    await expect(sitter.getByTestId('care-Marley-Cortivet').getByTestId('care-given')).toBeVisible();
    await expect(sitter.getByTestId('care-Lewis-Smecta').getByTestId('care-dose')).toHaveText('1 ½ sachet');
    await sitter.getByTestId('care-Marley-Cortivet').scrollIntoViewIfNeeded();
    await expectNoHorizontalOverflow(sitter);
    await capture(sitter, testInfo, FOLDER, '6-gardien-coche');

    await page.goto('/');
    await sheetReady(page);
    await page.getByTestId('slot-evening').click();
    await openVoice(page);
    await write(page, 'Mina prend un demi comprimé de Cortivet le soir pendant 3 jours');
    await expect(page.getByTestId('voice-outcome')).toContainText('½ comprimé de Cortivet');
    await capture(page, testInfo, FOLDER, '7-voix-confirmation-demi');
  });
});
