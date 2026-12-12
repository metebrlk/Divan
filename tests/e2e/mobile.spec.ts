import { test, expect } from '@playwright/test';

// Telefon görünümü: alt gezinme çubuğu ve tek sütunlu düzen.

test('telefonda demo girişi ve alt gezinme', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Demo hesabıyla dene' }).click();
  await expect(page).toHaveURL(/\/dashboard/);

  const nav = page.getByRole('navigation', { name: 'Ana menü' });
  await expect(nav).toBeVisible();
  await nav.getByRole('link', { name: /Projeler/ }).click();
  await expect(page).toHaveURL(/\/projects/);
  await page.getByText('Mobil Uygulama v2').first().click();
  await expect(page.getByRole('heading', { name: 'Yapılacak' })).toBeVisible();

  // Yatay taşma olmamalı (sayfa genişliği görünüm alanını aşmamalı)
  await page.goto('/dashboard');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});
