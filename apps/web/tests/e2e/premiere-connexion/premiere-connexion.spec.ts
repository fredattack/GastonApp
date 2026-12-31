import { expect, Page, test } from '@playwright/test';
import { expectNoHorizontalOverflow, legibilityProblems, newHousehold, openWithToken, resetDemo, watchForCrashes } from '../support/demo';

const press = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).click();

const say = async (page: Page, sentence: string) => {
  await page.getByLabel('Votre phrase').fill(sentence);
  await press(page, 'Envoyer');
};

test.describe('La première connexion', () => {
  test.beforeAll(() => resetDemo());

  test('un élevage de 5 chiens et 6 chats se crée avec l\'assistant, en gardant le brouillon', async ({ page }) => {
    const problems = watchForCrashes(page);
    const { token, userId } = await newHousehold('Claire Dupont');
    await openWithToken(page, token, userId, '/');

    await expect(page).toHaveURL(/\/onboarding$/);
    await press(page, 'Commencer avec Gaston');
    await expect(page.getByText(/OpenAI/)).toHaveCount(0);
    await press(page, 'J\'accepte');

    await say(page, 'J\'ai un petit élevage, cinq chiens et six chats.');
    await expect(page.getByTestId('onboarding-count-dog')).toHaveText('5');
    await expect(page.getByTestId('onboarding-count-cat')).toHaveText('6');
    await press(page, 'C\'est bien ça');
    await say(page, 'Trois golden retrievers et deux bergers australiens.');
    await expect(page.getByText('Le compte est bon, 5 sur 5.')).toBeVisible();
    await say(page, 'Les goldens, Nala, Oscar et Praline. Les bergers, Ruby et Tango.');
    await say(page, 'Non, Ruby est une golden, pas un berger.');
    await expect(page.getByText('Corrigé. Ruby : Golden retriever.')).toBeVisible();
    await expectNoHorizontalOverflow(page);
    expect(await legibilityProblems(page)).toEqual([]);
    await press(page, 'Oui, c\'est juste');
    await say(page, 'Oscar et Tango sont des mâles, les autres des femelles.');
    await press(page, 'Passer aux chats');
    await say(page, 'Quatre maine coons, Isis, Loki, Moka et Plume. Et deux sacrés de Birmanie, dont Neige.');
    await expect(page.getByText(/Il manque un nom/)).toBeVisible();

    await page.goto('/');
    await expect(page.getByText('On reprend où vous en étiez ?')).toBeVisible();
    await page.getByRole('link', { name: 'Continuer avec Gaston' }).click();
    await say(page, 'Saphir.');
    await press(page, 'Oui, c\'est juste');
    await press(page, 'Passer');
    await press(page, 'Créer les 11 fiches');
    await expect(page.getByText('11 fiches créées.')).toBeVisible();
    await press(page, 'Terminer');

    await expect(page.getByTestId('onboarding-complete')).toContainText('animaux à compléter avec Gaston');
    await page.goto('/content/pets');
    for (const name of ['Nala', 'Tango', 'Isis', 'Saphir']) await expect(page.getByText(name).first()).toBeVisible();
    expect(problems).toEqual([]);
  });

  test('sans l\'assistant, les fiches se remplissent à la main', async ({ page }) => {
    const { token, userId } = await newHousehold('Maud');
    await openWithToken(page, token, userId, '/onboarding');
    await press(page, 'Remplir moi-même');
    await press(page, 'Un chien de plus');
    await page.getByLabel('Nom, chien 1').fill('Filou');
    await press(page, 'Tout vérifier');
    await press(page, /^Créer /);
    await press(page, /^Les repas/);
    await expect(page).toHaveURL(/\/repas$/);
    await page.goto('/content/pets');
    await expect(page.getByText('Filou').first()).toBeVisible();
  });
});
