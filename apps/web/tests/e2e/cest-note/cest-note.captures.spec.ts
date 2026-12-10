import { test, expect } from '@playwright/test';
import { capture, expectNoHorizontalOverflow, openAs, resetDemo, sheetReady } from '../support/demo';
import { fakeMicrophone, row, say } from '../frp-25/support';
import { openVoice, refuseMicrophone, write } from './support';

const FOLDER = 'cest-note';

test.describe("Jamais « C'est noté » quand rien n'est coché : captures", () => {
  test.beforeEach(() => resetDemo());

  const shot = async (page: import('@playwright/test').Page, testInfo: import('@playwright/test').TestInfo, name: string) => {
    await expectNoHorizontalOverflow(page);
    await capture(page, testInfo, FOLDER, name);
  };

  test('rien coché, puis coché', async ({ page }, testInfo) => {
    await fakeMicrophone(page);
    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    await page.getByTestId('slot-morning').click();
    await openVoice(page);

    await write(page, "J'ai nourri les chats ce midi");
    await expect(page.getByTestId('voice-outcome')).toContainText("Rien n'a été noté.");
    await shot(page, testInfo, '1-rien-n-a-ete-note');

    await page.getByTestId('voice-text').fill('');
    await page.keyboard.press('Escape');
    await say(page, "J'ai nourri les chiens ce matin");
    await expect(page.getByTestId('voice-outcome')).toHaveAttribute('data-tone', 'ok');
    await shot(page, testInfo, '2-c-est-note');

    await page.getByTestId('voice-close').click();
    await expect(row(page, 'Marley').getByTestId('line-check')).toHaveAttribute('aria-pressed', 'true');
    await shot(page, testInfo, '3-chiens-coches-sur-la-feuille');
  });

  test('micro refusé', async ({ page }, testInfo) => {
    await refuseMicrophone(page);
    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    await openVoice(page);
    await page.getByTestId('voice-mic').click();
    await expect(page.getByTestId('voice-unsupported')).toContainText('Le micro est refusé');
    await expect(page.getByTestId('voice-mic')).toHaveAccessibleName('Parler');
    await shot(page, testInfo, '4-micro-refuse');
  });
});
