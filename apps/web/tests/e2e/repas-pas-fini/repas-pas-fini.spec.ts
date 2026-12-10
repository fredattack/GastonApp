import { test, expect } from '@playwright/test';
import { api, openAs, resetDemo, sheetReady } from '../support/demo';
import { row } from '../frp-25/support';
import { openVoice, write } from '../cest-note/support';
import { ALL_MORNING, agendaTitles, laterClock, mealsOfMorning, openMealEnd, remindersToday } from './support';

const FRED_SAID = "Tous les animaux ont mangé ce matin, sauf Pablo qui n'a pas tout terminé, et Lewis qui n'a pas tout terminé.";

const expectedMeals = ALL_MORNING.map((name) => `${name} ${['Pablo', 'Lewis'].includes(name) ? 'pas fini' : 'mangé'}`).sort();

test.describe('Repas pas fini et rappel pour le reste', () => {
  test.beforeEach(() => resetDemo());

  test('feuille : tous ont mangé sauf Pablo et Lewis, rappel accepté à une autre heure, visible sur la feuille et dans l\'agenda', async ({ page }) => {
    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    await openMealEnd(page);

    await page.getByTestId('meal-end-pet-Pablo').click();
    await page.getByTestId('meal-end-pet-Lewis').click();
    await expect(page.getByTestId('meal-end-save')).toHaveText('Enregistrer : 14 mangés, 2 pas finis');
    await page.getByTestId('meal-end-save').click();

    await expect(page.getByTestId('meal-end-done')).toContainText('sauf Pablo et Lewis : pas fini');
    await expect(page.getByTestId('leftover-message')).toContainText("Pablo et Lewis n'ont pas tout fini. Je vous rappelle à");
    const proposed = await page.getByTestId('leftover-time').inputValue();
    expect(proposed).toMatch(/^\d\d:\d\d$/);
    const chosen = laterClock(proposed);
    await page.getByTestId('leftover-time').fill(chosen);
    await page.getByTestId('leftover-accept').click();
    await expect(page.getByTestId('leftover-saved')).toContainText(`Rappel à ${chosen} : donner le reste de la portion à Pablo et Lewis`);
    await page.getByTestId('meal-end-close').click();

    expect(await mealsOfMorning()).toEqual(expectedMeals);
    await expect(page.getByTestId('leftover-reminders')).toContainText(`${chosen} · Donner le reste de la portion à Pablo et Lewis`);
    await expect(row(page, 'Pablo').getByTestId('line-unfinished')).toHaveText('pas fini');
    await expect(row(page, 'Lewis').getByTestId('line-unfinished')).toHaveText('pas fini');
    await expect(row(page, 'Marley').getByTestId('line-unfinished')).toHaveCount(0);
    await expect(row(page, 'Marley').getByTestId('line-check')).toHaveAttribute('aria-pressed', 'true');
    expect(await agendaTitles()).toEqual(['Donner le reste de la portion à Pablo et Lewis']);

    await page.getByTestId('leftover-given').click();
    await expect(page.getByTestId('leftover-reminders')).toHaveCount(0);
    expect((await remindersToday())[0].is_done).toBe(true);
  });

  test('feuille : refuser le rappel garde « pas fini » et n\'ajoute rien à l\'agenda', async ({ page }) => {
    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    await openMealEnd(page);
    await page.getByTestId('meal-end-pet-Pablo').click();
    await page.getByTestId('meal-end-save').click();

    await page.getByTestId('leftover-refuse').click();
    await expect(page.getByTestId('leftover-refused')).toContainText('Pas de rappel');
    await page.getByTestId('meal-end-close').click();

    await expect(row(page, 'Pablo').getByTestId('line-unfinished')).toHaveText('pas fini');
    await expect(page.getByTestId('leftover-reminders')).toHaveCount(0);
    expect(await remindersToday()).toEqual([]);
    expect(await agendaTitles()).toEqual([]);
  });

  test('voix (doublure) : la phrase de Fred coche tout le monde, marque Pablo et Lewis, et le rappel s\'accepte', async ({ page }) => {
    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    await openVoice(page);

    await write(page, FRED_SAID);

    await expect(page.getByTestId('voice-outcome')).toHaveAttribute('data-tone', 'ok');
    await expect(page.getByTestId('voice-outcome')).not.toContainText("Rien n'a été noté");
    await expect(page.getByTestId('leftover-message')).toContainText("Pablo et Lewis n'ont pas tout fini");
    await page.getByTestId('leftover-accept').click();
    await expect(page.getByTestId('leftover-saved')).toContainText('donner le reste de la portion à Pablo et Lewis');
    await page.getByTestId('voice-close').click();

    expect(await mealsOfMorning()).toEqual(expectedMeals);
    await expect(page.getByTestId('leftover-reminders')).toContainText('Donner le reste de la portion à Pablo et Lewis');
    expect(await agendaTitles()).toEqual(['Donner le reste de la portion à Pablo et Lewis']);
  });

  test('écran par animal : le même formulaire marque Pablo pas fini', async ({ page }) => {
    await api('camille', 'PUT', '/feeding/settings', { screen: 'dashboard' });
    await openAs(page, 'camille', '/repas');
    await page.getByTestId('dashboard-unfinished').click();
    await expect(page.getByTestId('meal-end')).toBeVisible();

    await page.getByTestId('meal-end-pet-Pablo').click();
    await page.getByTestId('meal-end-save').click();
    await page.getByTestId('leftover-accept').click();
    await expect(page.getByTestId('leftover-saved')).toContainText('Pablo');
    await page.getByTestId('meal-end-close').click();

    await expect(page.getByTestId('pet-row-unfinished')).toHaveCount(1);
    expect((await remindersToday()).map((reminder) => reminder.title)).toEqual(['Donner le reste de la portion à Pablo']);
  });
});
