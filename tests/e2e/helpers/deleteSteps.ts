import { expect, type Page } from '@playwright/test';

/** Taps "Continue deleting" with nothing picked until the DELETE field shows. */
export async function walkToDeleteField(page: Page) {
  const field = page.getByTestId('delete-type-input');
  await expect(page.getByRole('heading', { name: 'Why are you leaving?' })).toBeVisible();
  await page.getByRole('button', { name: 'Continue deleting' }).click();
  await expect(page.getByRole('heading', { name: 'Before you go' })).toBeVisible();
  await page.getByRole('button', { name: 'Continue deleting' }).click();
  // The hide offer shows only for a visible profile.
  const offer = page.getByRole('heading', { name: 'Hide instead?' });
  await expect(field.or(offer)).toBeVisible();
  if (await offer.isVisible()) await page.getByRole('button', { name: 'Continue deleting' }).click();
  await expect(field).toBeVisible();
}
