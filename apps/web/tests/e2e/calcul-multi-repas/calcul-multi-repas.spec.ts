import { test, expect } from '@playwright/test';
import { resetDemo, watchForCrashes } from '../support/demo';
import { stockOf } from '../calcul-boites/support';
import { chip, choose, openOn, packAndOpen, pateeForLewisAtNoon, result, type Slot } from './support';

const CASES: {
  name: string;
  slots: Slot[];
  title: string;
  patee: [string, string, string];
  croquettes: [string, string, string] | null;
}[] = [
  { name: 'Matin seul', slots: ['morning'], title: 'ce repas', patee: ['380', '1 boîte de 800 g', '470 g après le repas'], croquettes: ['715', '1 boudin de 1 kg', '285 g après le repas'] },
  { name: 'Midi seul', slots: ['noon'], title: 'ce repas', patee: ['300', '1 boîte de 800 g', '550 g après le repas'], croquettes: null },
  { name: 'Soir seul', slots: ['evening'], title: 'ce repas', patee: ['220', '1 boîte de 800 g', '630 g après le repas'], croquettes: ['465', '1 boudin de 1 kg', '535 g après le repas'] },
  { name: 'Matin + Soir', slots: ['morning', 'evening'], title: 'ces repas', patee: ['600', '1 boîte de 800 g', '250 g après ces repas'], croquettes: ['1180', '2 boudins de 1 kg', '820 g après ces repas'] },
  { name: 'les trois', slots: ['morning', 'noon', 'evening'], title: 'ces repas', patee: ['900', '2 boîtes de 800 g', '750 g après ces repas'], croquettes: ['1180', '2 boudins de 1 kg', '820 g après ces repas'] },
];

test.describe('Calcul des boîtes sur plusieurs repas (D-84)', () => {
  test.beforeEach(async () => {
    resetDemo();
    await pateeForLewisAtNoon();
  });

  test('Matin seul, Midi seul, Soir seul, Matin + Soir, les trois : besoin et à sortir justes', async ({ page }) => {
    const crashes = watchForCrashes(page);
    await openOn(page, 'morning');
    await expect(chip(page, 'morning')).toHaveAttribute('aria-checked', 'true');
    await expect(chip(page, 'day')).toHaveAttribute('aria-checked', 'false');
    await packAndOpen(page);

    for (const each of CASES) {
      await test.step(each.name, async () => {
        await choose(page, each.slots);
        await expect(page.getByTestId('box-calculator')).toContainText(`Quoi sortir pour ${each.title} ?`);
        await expect(page.getByTestId('box-need-patee')).toHaveText(`${each.patee[0]} g`);
        await expect(result(page, 'patee')).toContainText(`Sortir ${each.patee[1]}`);
        await expect(result(page, 'patee')).toContainText(`Restera ${each.patee[2]}`);
        if (each.croquettes) {
          await expect(page.getByTestId('box-need-croquettes')).toHaveText(`${each.croquettes[0]} g`);
          await expect(result(page, 'croquettes')).toContainText(`Sortir ${each.croquettes[1]}`);
          await expect(result(page, 'croquettes')).toContainText(`Restera ${each.croquettes[2]}`);
        } else {
          await expect(page.getByTestId('box-food-croquettes')).toHaveCount(0);
        }
      });
    }
    expect(crashes).toEqual([]);
  });

  test('« Toute la journée » allume tous les repas, égal à la ligne des totaux ; le dernier repas ne s’éteint pas', async ({ page }) => {
    await openOn(page, 'noon');
    const totalPatee = await page.getByTestId('total-patee').innerText();
    await expect(chip(page, 'noon')).toHaveAttribute('aria-checked', 'true');
    await expect(chip(page, 'morning')).toHaveAttribute('aria-checked', 'false');

    await chip(page, 'noon').click();
    await expect(chip(page, 'noon')).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByTestId('box-need-patee')).toHaveText('300 g');

    await chip(page, 'day').click();
    for (const slot of ['morning', 'noon', 'evening', 'day'] as const) {
      await expect(chip(page, slot)).toHaveAttribute('aria-checked', 'true');
    }
    await expect(page.getByTestId('box-need-patee')).toHaveText(totalPatee);
    await expect(page.getByTestId('box-calculator')).toContainText('Quoi sortir pour ces repas ?');
  });

  test('Matin + Soir : le reste gardé est celui des deux repas ; le choix repart du repas affiché', async ({ page }) => {
    await openOn(page, 'morning');
    await packAndOpen(page);
    await choose(page, ['morning', 'evening']);
    await expect(result(page, 'patee')).toContainText('Restera 250 g après ces repas');
    await page.getByTestId('box-save').click();
    await expect(page.getByTestId('box-calculator')).toHaveCount(0);

    const stock = await stockOf('camille');
    expect(stock.patee.opened?.quantity).toBe(250);
    expect(stock.croquettes.opened?.quantity).toBe(820);

    await page.getByTestId('totals-calculate').click();
    await expect(chip(page, 'morning')).toHaveAttribute('aria-checked', 'true');
    await expect(chip(page, 'evening')).toHaveAttribute('aria-checked', 'false');
    await expect(page.getByTestId('box-opened-patee')).toHaveValue('250');
    await expect(page.getByTestId('box-calculator')).toContainText('Quoi sortir pour ce repas ?');
  });
});
