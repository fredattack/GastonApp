import { test, expect } from '@playwright/test';
import { openAs, resetDemo, sheetReady } from '../support/demo';
import { fakeMicrophone, row, say } from '../frp-25/support';
import { DOGS, checkedToday, openVoice, refuseMicrophone, write } from './support';

test.describe("Jamais « C'est noté » quand rien n'est coché", () => {
  test.beforeEach(() => resetDemo());

  test("une phrase de groupe qui ne trouve aucun repas dit que rien n'a été noté, et rien n'est coché", async ({ page }) => {
    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    await page.getByTestId('slot-morning').click();
    await openVoice(page);

    await write(page, "J'ai nourri les chats ce midi");

    const outcome = page.getByTestId('voice-outcome');
    await expect(outcome).toHaveAttribute('data-tone', 'error');
    await expect(outcome).not.toContainText(/c'est noté/i);
    await expect(outcome).toContainText("Rien n'a été noté.");
    await expect(outcome).toContainText('Aucun chat n\'a de repas du midi prévu');
    await expect(outcome).toContainText("par exemple « J'ai nourri");
    await expect(page.getByTestId('voice-close')).toHaveCount(0);
    await expect(page.getByTestId('voice-text')).toHaveValue("J'ai nourri les chats ce midi");
    expect(await checkedToday()).toEqual([]);

    await page.keyboard.press('Escape');
    for (const label of [...DOGS, '8 chats', 'Mina & Suki']) {
      await expect(row(page, label).getByTestId('line-check')).toHaveAttribute('aria-pressed', 'false');
    }
  });

  test("un animal inconnu : rien n'a été noté, et l'écran dit quoi dire à la place", async ({ page }) => {
    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    await openVoice(page);

    await write(page, "J'ai nourri Zorro ce matin");

    const outcome = page.getByTestId('voice-outcome');
    await expect(outcome).toHaveAttribute('data-tone', 'error');
    await expect(outcome).not.toContainText(/c'est noté/i);
    await expect(outcome).toContainText("Rien n'a été noté.");
    await expect(outcome).toContainText(/zorro/i);
    expect(await checkedToday()).toEqual([]);
  });

  test('« les chiens ont mangé ce matin », rangé en repas unique par l\'assistant, coche bien chaque chien', async ({ page }) => {
    await fakeMicrophone(page);
    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    await page.getByTestId('slot-morning').click();

    await say(page, 'Les chiens ont mangé ce matin');

    await expect(page.getByTestId('voice-outcome')).toHaveAttribute('data-tone', 'ok');
    await expect(page.getByTestId('voice-outcome')).toContainText("C'est noté");
    await page.getByTestId('voice-close').click();
    for (const label of DOGS) {
      await expect(row(page, label).getByTestId('line-check')).toHaveAttribute('aria-pressed', 'true');
      await expect(row(page, label).getByTestId('line-done')).toContainText('Camille');
    }
    await expect(row(page, '8 chats').getByTestId('line-check')).toHaveAttribute('aria-pressed', 'false');
    expect(await checkedToday()).toEqual(
      ['Athos', 'Lewis', 'Marley', 'Pablo', 'Pepper', 'Salt'].map((name) => `${name} morning`),
    );
  });

  test("« j'ai nourri les chiens ce matin » affiche la confirmation et coche les chiens", async ({ page }) => {
    await fakeMicrophone(page);
    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    await page.getByTestId('slot-morning').click();

    await say(page, "J'ai nourri les chiens ce matin");

    await expect(page.getByTestId('voice-outcome')).toHaveAttribute('data-tone', 'ok');
    await expect(page.getByTestId('voice-outcome')).toContainText("C'est noté");
    await page.getByTestId('voice-close').click();
    for (const label of DOGS) {
      await expect(row(page, label).getByTestId('line-check')).toHaveAttribute('aria-pressed', 'true');
    }
    expect(await checkedToday()).toHaveLength(6);
  });

  test('micro refusé : un message dit quoi faire et le bouton revient au repos', async ({ page }) => {
    await refuseMicrophone(page);
    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    await openVoice(page);

    await page.getByTestId('voice-mic').click();

    await expect(page.getByTestId('voice-unsupported')).toContainText('Le micro est refusé');
    await expect(page.getByTestId('voice-unsupported')).toContainText('écrivez votre phrase');
    await expect(page.getByTestId('voice-mic')).toHaveAttribute('data-phase', 'idle');
    await expect(page.getByTestId('voice-mic')).toHaveAccessibleName('Parler');
    await expect(page.getByTestId('voice-mic')).toBeEnabled();

    await write(page, "J'ai nourri Marley ce matin");
    await expect(page.getByTestId('voice-outcome')).toHaveAttribute('data-tone', 'ok');
    expect(await checkedToday()).toEqual(['Marley morning']);
  });
});
