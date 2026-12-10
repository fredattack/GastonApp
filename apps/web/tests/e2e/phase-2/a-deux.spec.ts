import { test, expect, Page } from '@playwright/test';
import {
  api,
  houseDay,
  legibilityProblems,
  line,
  markMeal,
  newHousehold,
  openAs,
  openWithToken,
  resetDemo,
  sheetReady,
  watchForCrashes,
} from '../support/demo';

const inviteLink = async (page: Page): Promise<string> => {
  await openAs(page, 'camille', '/plus');
  await page.getByTestId('plus-foyer').click();
  await page.getByTestId('household-invite').click();
  return (await page.getByTestId('household-link-url').innerText()).trim();
};

const todayAt = (time: string): Date => {
  const day = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Brussels' }).format(new Date());
  const offset = new Intl.DateTimeFormat('en', { timeZone: 'Europe/Brussels', timeZoneName: 'longOffset' })
    .formatToParts(new Date()).find((part) => part.type === 'timeZoneName')!.value.replace('GMT', '') || '+00:00';
  return new Date(`${day}T${time}:00${offset}`);
};

test.describe('Phase 2 : usage quotidien à deux', () => {
  test.beforeEach(() => resetDemo());

  test('rejoindre le foyer par un lien, sans compte, en moins d\'une minute', async ({ browser }) => {
    const camille = await (await browser.newContext()).newPage();
    const url = await inviteLink(camille);
    expect(url).toMatch(/\/rejoindre\/[A-Za-z0-9]{64}$/);

    const guest = await (await browser.newContext()).newPage();
    const problems = watchForCrashes(guest);
    const start = Date.now();
    await guest.goto(url);
    await expect(guest.getByTestId('join-title')).toHaveText('Camille vous invite à rejoindre « Foyer de démonstration »');
    await guest.getByTestId('join-name').fill('Noé');
    await guest.getByTestId('join-email').fill(`noe-${Date.now()}@essai.gaston.test`);
    await guest.getByTestId('join-password').fill('un-mot-de-passe');
    await guest.getByTestId('join-submit').click();

    await expect(guest.getByTestId('today-page')).toBeVisible();
    await guest.getByTestId('nav-repas').click();
    await sheetReady(guest);
    await expect(guest.getByTestId('line-label')).toHaveCount(7);
    await expect(guest.getByTestId('total-croquettes')).toHaveText('1180 g');
    expect(Date.now() - start).toBeLessThan(60_000);
    expect(problems).toEqual([]);

    await camille.reload();
    await expect(camille.getByTestId('household-members')).toContainText('Noé');
    await expect(camille.getByTestId('household-members')).toContainText('Camille');
  });

  test('rejoindre le foyer par un lien avec un compte existant, connecté ou non', async ({ browser }) => {
    const camille = await (await browser.newContext()).newPage();
    const url = await inviteLink(camille);

    // Déjà connectée sur son téléphone.
    const first = await newHousehold('Robin');
    const connected = await (await browser.newContext()).newPage();
    await openWithToken(connected, first.token, first.userId, new URL(url).pathname);
    await expect(connected.getByTestId('join-page')).toContainText('Vous êtes connecté en tant que Robin');
    await connected.getByTestId('join-confirm').click();
    await expect(connected.getByTestId('today-page')).toBeVisible();
    await connected.goto('/repas');
    await sheetReady(connected);
    await expect(connected.getByTestId('line-label')).toHaveCount(7);

    // A un compte, mais n'est pas connectée sur cet appareil.
    const second = await newHousehold('Sacha');
    const signedOut = await (await browser.newContext()).newPage();
    await signedOut.goto(url);
    await signedOut.getByTestId('join-login').click();
    await signedOut.locator('input[type=email]').fill(second.email);
    await signedOut.locator('input[type=password]').fill('demo-gaston-long');
    await signedOut.locator('button[type=submit]').click();
    await expect(signedOut.getByTestId('join-confirm')).toBeVisible();
    await signedOut.getByTestId('join-confirm').click();
    await expect(signedOut.getByTestId('today-page')).toBeVisible();
    await signedOut.goto('/repas');
    await sheetReady(signedOut);
    await expect(signedOut.getByTestId('total-patee')).toHaveText('600 g');

    const family = await api<{ members: Array<{ name: string }> }>('camille', 'GET', '/family');
    expect(family.body.members.map((member) => member.name)).toEqual(['Camille', 'Alex', 'Robin', 'Sacha']);
  });

  test('un lien coupé ne laisse plus entrer personne, et le dit clairement', async ({ browser }) => {
    const camille = await (await browser.newContext()).newPage();
    const url = await inviteLink(camille);
    await camille.getByTestId('household-revoke').click();
    await expect(camille.getByTestId('household-message')).toContainText('Le lien est coupé');

    const guest = await (await browser.newContext()).newPage();
    await guest.goto(url);
    await expect(guest.getByTestId('join-invalid')).toContainText('Ce lien n\'est plus valable');
    await expect(guest.getByTestId('join-submit')).toHaveCount(0);
  });

  test('« c\'est fait » avec le prénom et l\'heure, visible chez l\'autre en moins de 30 secondes, annulable', async ({ browser }) => {
    test.setTimeout(90_000);
    const camille = await (await browser.newContext()).newPage();
    const alex = await (await browser.newContext()).newPage();
    await openAs(camille, 'camille', '/repas');
    await openAs(alex, 'alex', '/repas');
    await sheetReady(camille);
    await sheetReady(alex);

    const start = Date.now();
    await line(camille, 'Marley').getByTestId('line-check').click();
    await expect(line(camille, 'Marley').getByTestId('line-done')).toContainText(/Camille, \d{1,2}\sh\s\d{2}/);
    await expect(line(alex, 'Marley').getByTestId('line-done')).toContainText(/Camille, \d{1,2}\sh\s\d{2}/, { timeout: 30_000 });
    expect(Date.now() - start).toBeLessThan(30_000);
    await expect(line(alex, 'Marley').getByTestId('line-check')).toHaveAttribute('aria-pressed', 'true');

    // Alex annule : la coche disparaît chez Camille aussi.
    await line(alex, 'Marley').getByTestId('line-check').click();
    await expect(line(alex, 'Marley').getByTestId('line-check')).toHaveAttribute('aria-pressed', 'false');
    await expect(line(camille, 'Marley').getByTestId('line-check')).toHaveAttribute('aria-pressed', 'false', { timeout: 30_000 });
  });

  test('tout le repas d\'un toucher, annulable ; le repas suivant repart à zéro ; la veille reste consultable', async ({ page }) => {
    const yesterday = houseDay(1);
    expect(await markMeal('alex', 'Pablo', 'evening', { date: yesterday, at: `${yesterday}T18:35:00+01:00` })).toBe(201);

    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    await page.getByTestId('slot-morning').click();
    await expect(page.getByTestId('slot-progress')).toHaveText(/^0\D+7\D*$/);

    await page.getByTestId('slot-all-done').click();
    await expect(page.locator('[data-testid="line-check"][aria-pressed="true"]')).toHaveCount(7);
    await expect(page.getByTestId('sheet-notice')).toContainText('Tout le repas est marqué comme donné.');

    await expect(page.getByTestId('slot-all-done')).toHaveCount(0);

    await page.getByTestId('slot-evening').click();
    await expect(page.locator('[data-testid="line-check"][aria-pressed="true"]')).toHaveCount(0);
    await expect(line(page, 'Marley').getByTestId('line-check')).toHaveAttribute('aria-pressed', 'false');
    await expect(line(page, 'Pablo').getByTestId('line-check')).toHaveAttribute('aria-pressed', 'false');
    await expect(line(page, 'Lewis').getByTestId('line-check')).toHaveCount(0);
    await expect(line(page, 'Lewis').getByTestId('line-elsewhere')).toHaveText('le matin');

    await page.getByTestId('slot-morning').click();
    await page.getByTestId('notice-undo').click();
    await expect(page.locator('[data-testid="line-check"][aria-pressed="true"]')).toHaveCount(0);

    // La veille : consultable, non modifiable.
    await page.getByTestId('sheet-day-toggle').click();
    await expect(page.getByTestId('sheet-date')).toContainText('Hier');
    await page.getByTestId('slot-evening').click();
    await expect(line(page, 'Pablo').getByTestId('line-done')).toContainText(/Alex, 18\sh\s35/);
    await expect(line(page, 'Pablo').getByTestId('line-check')).toBeDisabled();
    await expect(page.getByTestId('sheet-add')).toHaveCount(0);
    await page.getByTestId('sheet-day-toggle').click();
    await expect(page.getByTestId('sheet-date')).not.toContainText('Hier');
  });

  test('trace des modifications : ancienne valeur, nouvelle, par qui, quand', async ({ browser }) => {
    const camille = await (await browser.newContext()).newPage();
    await openAs(camille, 'camille', '/repas');
    await sheetReady(camille);
    await line(camille, 'Pablo').getByTestId('line-quantity').click();
    for (const key of ['3', '6', '5']) await camille.getByTestId(`pad-key-${key}`).click();
    await camille.getByTestId('pad-save').click();
    await expect(line(camille, 'Pablo').getByTestId('line-quantity')).toHaveText('2 × 365 g');
    await line(camille, 'Pablo').getByTestId('line-open').click();
    await camille.getByTestId('editor-note').fill('Séparer Pablo');
    await camille.getByTestId('editor-save').click();
    await expect(line(camille, 'Pablo').getByTestId('line-note')).toContainText('Séparer Pablo');

    const alex = await (await browser.newContext()).newPage();
    await openAs(alex, 'alex', '/repas');
    await sheetReady(alex);
    await line(alex, 'Pablo').getByTestId('line-quantity').click();
    await expect(alex.getByTestId('pad-previous')).toContainText(/Était 400\sg, changé par Camille aujourd'hui/);
    await alex.getByTestId('pad-cancel').click();

    await line(alex, 'Pablo').getByTestId('line-open').click();
    const history = alex.getByTestId('editor-history');
    await expect(history).toContainText(/Quantité \(matin\) : 400\sg → 365\sg, par Camille, aujourd'hui à \d{1,2}\sh\s\d{2}/);
    await expect(history).toContainText(/Quantité \(soir\) : 400\sg → 365\sg, par Camille/);
    await expect(history).toContainText(/Menu créé \(matin\) : 400\sg de Croquettes/);
    expect(await legibilityProblems(alex, '[data-testid="line-editor"]')).toEqual([]);
  });

  test('trace des modifications : une note changée est racontée aussi', async ({ page }) => {
    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    await line(page, 'Pablo').getByTestId('line-open').click();
    await page.getByTestId('editor-note').fill('Séparer Pablo');
    await page.getByTestId('editor-save').click();
    await expect(line(page, 'Pablo').getByTestId('line-note')).toContainText('Séparer Pablo');

    await page.reload();
    await sheetReady(page);
    await line(page, 'Pablo').getByTestId('line-open').click();
    await expect(page.getByTestId('editor-history')).toContainText('Note (matin) : rien → Séparer Pablo, par Camille');
    await expect(page.getByTestId('sheet-last-change')).toContainText('par Camille');
  });

  test('rappel d\'un repas non coché : désactivé par défaut, affiché une fois activé', async ({ page }) => {
    await page.clock.setFixedTime(todayAt('10:00'));
    await openAs(page, 'camille', '/repas');
    await sheetReady(page);
    await expect(page.getByTestId('sheet-reminder')).toHaveCount(0);

    await page.getByTestId('sheet-settings').click();
    await expect(page.getByTestId('toggle-reminder')).toHaveAttribute('aria-checked', 'false');
    await page.getByTestId('toggle-reminder').click();
    await page.getByTestId('settings-close').click();
    await expect(page.getByTestId('sheet-reminder')).toHaveText('Le repas du matin n\'est pas coché pour 7 lignes.');

    // Une fois le repas coché, le rappel disparaît.
    await page.getByTestId('slot-morning').click();
    await page.getByTestId('slot-all-done').click();
    await expect(page.getByTestId('sheet-reminder')).toHaveCount(0);

    // Le réglage est propre à Camille : Alex n'a aucun rappel.
    const settings = await api<{ remind_unchecked: boolean }>('alex', 'GET', '/feeding/settings');
    expect(settings.body.remind_unchecked).toBe(false);
  });
});
