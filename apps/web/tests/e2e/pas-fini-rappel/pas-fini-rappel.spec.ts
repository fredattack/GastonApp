import { test, expect } from '@playwright/test';
import { openAs, resetDemo, sheetReady } from '../support/demo';
import { row } from '../frp-25/support';
import { agendaTitles, openMealEnd, remindersToday } from '../repas-pas-fini/support';

const FRED_SAID = "Tous les animaux ont mangé ce matin, sauf Pablo qui n'a pas tout terminé, et Lewis qui n'a pas tout terminé.";

async function sayOnAssistantPage(page: import('@playwright/test').Page, phrase: string): Promise<void> {
  await openAs(page, 'camille', '/ai-assistant');
  const input = page.getByTestId('chat-input');
  await input.fill(phrase);
  await input.press('Enter');
}

test.describe('Repas pas fini : rappel proposé partout, bien visible sur la page des repas', () => {
  test.beforeEach(() => resetDemo());

  test('page Assistant (le chemin du 06/12) : la phrase de Fred propose le rappel, et l\'accepter le met sur la feuille', async ({ page }) => {
    await sayOnAssistantPage(page, FRED_SAID);

    await expect(page.getByTestId('assistant-leftover').getByTestId('leftover-message')).toContainText(
      "Pablo et Lewis n'ont pas tout fini. Je vous rappelle à",
    );
    const proposed = await page.getByTestId('leftover-time').inputValue();
    await page.getByTestId('leftover-accept').click();
    await expect(page.getByTestId('leftover-saved')).toContainText(`Rappel à ${proposed}`);
    expect(await agendaTitles()).toEqual(['Donner le reste de la portion à Pablo et Lewis']);

    await openAs(page, 'camille', '/feuille');
    await sheetReady(page);
    await page.getByTestId('slot-morning').click();
    await expect(row(page, 'Pablo')).toHaveAttribute('data-unfinished', 'true');
    await expect(row(page, 'Pablo').getByTestId('line-leftover-reminder')).toHaveText(`Rappel à ${proposed} pour le reste`);
    await expect(row(page, 'Pablo').getByTestId('line-leftover-create')).toHaveCount(0);
  });

  test('page Assistant refusée : la page des repas marque Pablo et Lewis et offre le geste qui crée le rappel', async ({ page }) => {
    await sayOnAssistantPage(page, FRED_SAID);
    await page.getByTestId('leftover-refuse').click();
    expect(await remindersToday()).toEqual([]);

    await openAs(page, 'camille', '/feuille');
    await sheetReady(page);
    await page.getByTestId('slot-morning').click();

    for (const name of ['Pablo', 'Lewis']) {
      await expect(row(page, name)).toHaveAttribute('data-unfinished', 'true');
      await expect(row(page, name).getByTestId('line-unfinished')).toHaveText('pas fini');
      await expect(row(page, name).getByTestId('line-check-unfinished')).toBeVisible();
    }
    await expect(row(page, 'Marley')).not.toHaveAttribute('data-unfinished', 'true');
    await expect(row(page, 'Marley').getByTestId('line-leftover-create')).toHaveCount(0);

    await row(page, 'Pablo').getByTestId('line-leftover-create').click();
    await expect(row(page, 'Pablo').getByTestId('leftover-message')).toContainText("Pablo et Lewis n'ont pas tout fini");
    const proposed = await row(page, 'Pablo').getByTestId('leftover-time').inputValue();
    await row(page, 'Pablo').getByTestId('leftover-accept').click();

    await expect(row(page, 'Lewis').getByTestId('line-leftover-reminder')).toHaveText(`Rappel à ${proposed} pour le reste`);
    await expect(row(page, 'Pablo').getByTestId('line-leftover-reminder')).toHaveText(`Rappel à ${proposed} pour le reste`);
    await expect(page.getByTestId('leftover-reminders')).toContainText('Donner le reste de la portion à Pablo et Lewis');
    expect(await agendaTitles()).toEqual(['Donner le reste de la portion à Pablo et Lewis']);
  });

  test('formulaire de fin de repas : la proposition reste là, et le reste donné se lit sur la ligne', async ({ page }) => {
    await openAs(page, 'camille', '/feuille');
    await sheetReady(page);
    await openMealEnd(page);
    await page.getByTestId('meal-end-pet-Pablo').click();
    await page.getByTestId('meal-end-save').click();
    await expect(page.getByTestId('leftover-message')).toContainText("Pablo n'a pas tout fini");
    await page.getByTestId('leftover-accept').click();
    await page.getByTestId('meal-end-close').click();

    await expect(row(page, 'Pablo').getByTestId('line-leftover-reminder')).toContainText('pour le reste');
    await page.getByTestId('leftover-given').click();
    await expect(row(page, 'Pablo').getByTestId('line-leftover-reminder')).toHaveText('Reste donné');
  });
});
