import { expect, Locator, Page } from '@playwright/test';
import { api } from '../support/demo';

export interface FakePhoto {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

/** Une photo de téléphone, dessinée dans le navigateur : pas d'image tierce dans le dépôt. */
export async function phonePhoto(page: Page, name: string, hue: number, width = 3000, height = 2000): Promise<FakePhoto> {
  const dataUrl = await page.evaluate(
    ([label, h, w, ht]) => {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = ht;
      const context = canvas.getContext('2d')!;
      const gradient = context.createLinearGradient(0, 0, w, ht);
      gradient.addColorStop(0, `hsl(${h}, 55%, 70%)`);
      gradient.addColorStop(1, `hsl(${(h + 60) % 360}, 45%, 40%)`);
      context.fillStyle = gradient;
      context.fillRect(0, 0, w, ht);
      context.fillStyle = 'rgba(255,255,255,0.85)';
      const paw = (x: number, y: number, r: number) => {
        context.beginPath();
        context.ellipse(x, y, r, r * 0.85, 0, 0, Math.PI * 2);
        context.fill();
        [-1.1, -0.4, 0.4, 1.1].forEach((angle) => {
          context.beginPath();
          context.arc(x + Math.sin(angle) * r * 1.35, y - Math.cos(angle) * r * 1.25, r * 0.38, 0, Math.PI * 2);
          context.fill();
        });
      };
      paw(w * 0.5, ht * 0.55, Math.min(w, ht) * 0.18);
      context.font = `bold ${Math.round(ht * 0.09)}px sans-serif`;
      context.textAlign = 'center';
      context.fillText(label as string, w / 2, ht * 0.92);
      return canvas.toDataURL('image/jpeg', 0.92);
    },
    [name, hue, width, height] as const,
  );
  return { name: `${name}.jpg`, mimeType: 'image/jpeg', buffer: Buffer.from(dataUrl.split(',')[1], 'base64') };
}

export async function petId(name: string): Promise<number> {
  const { body } = await api<{ data: { id: number; name: string }[] }>('camille', 'GET', '/pets');
  const pet = body.data.find((item) => item.name === name);
  if (!pet) throw new Error(`Animal ${name} introuvable`);
  return pet.id;
}

export async function expectPhotoShown(image: Locator): Promise<void> {
  await expect(image).toHaveAttribute('data-photo', 'oui');
  await expect.poll(() => image.evaluate((element) => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
}
