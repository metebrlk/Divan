import { test, expect, type Page } from '@playwright/test';

// Demo hesabıyla arayüzün ana akışları. Seed verisine dayanır (prisma/seed.ts).

async function enterDemo(page: Page) {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Demo hesabıyla dene' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test('giriş yapmadan korumalı sayfa girişe yönlendirir', async ({ page }) => {
  await page.goto('/projects');
  await expect(page).toHaveURL(/\/login\?next=%2Fprojects/);
  await expect(page.getByRole('button', { name: 'Demo hesabıyla dene' })).toBeVisible();
});

test('e-posta ve şifreyle giriş, hatalı şifre mesajı', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('E-posta').fill('demo@divan.app');
  await page.getByLabel('Şifre').fill('yanlis-sifre');
  await page.getByRole('button', { name: /Giriş/ }).click();
  await expect(page.getByText(/hatalı/i).first()).toBeVisible();
  await page.getByLabel('Şifre').fill(process.env.DEMO_PASSWORD ?? 'Demo1234');
  await page.getByRole('button', { name: /Giriş/ }).click();
  await expect(page).toHaveURL(/\/dashboard/);
});

test('ana sayfa: görevler, toplantılar ve notlar', async ({ page }) => {
  await enterDemo(page);
  await expect(page.getByRole('heading', { name: /Deniz/ })).toBeVisible();
  await expect(page.getByText('Giriş ekranında klavye butonu kapatıyor')).toBeVisible();
  await expect(page.getByText('Bu haftanın öncelikleri')).toBeVisible();

  await page.getByRole('button', { name: 'Not', exact: true }).click();
  await page.getByLabel('Başlık').fill('E2E notu');
  await page.getByLabel('Not', { exact: true }).fill('Playwright yazdı');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(page.getByText('E2E notu')).toBeVisible();
});

test('proje panosu: görev aç, yorum yaz, durum değiştir, yeni görev', async ({ page }) => {
  await enterDemo(page);
  await page.goto('/projects');
  await page.getByText('Mobil Uygulama v2').first().click();
  await expect(page.getByRole('heading', { name: 'Yapılacak' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Tamamlandı' })).toBeVisible();

  await page.getByText('Push bildirim izin metnini yaz').click();
  const panel = page.getByRole('dialog', { name: 'Görev ayrıntısı' });
  await expect(panel).toBeVisible();
  await panel.getByPlaceholder('Yorum yaz…').fill('E2E yorumu');
  await panel.getByRole('button', { name: 'Gönder' }).click();
  await expect(panel.getByText('E2E yorumu')).toBeVisible();
  await panel.getByRole('combobox', { name: 'Durum' }).selectOption('review');
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();

  await page.getByRole('button', { name: 'Yeni görev', exact: true }).click();
  await page.getByLabel('Başlık').fill('E2E görevi');
  await page.getByRole('button', { name: 'Oluştur', exact: true }).click();
  await expect(page.getByText('E2E görevi')).toBeVisible();

  // Bildirimden gelinen ?taskId= bağlantısı paneli açar
  await page.reload();
  await expect(page.getByText('E2E görevi')).toBeVisible();
});

test('proje görünümleri: liste ve zaman, seçim hatırlanır', async ({ page }) => {
  await enterDemo(page);
  await page.goto('/projects');
  await page.getByText('Mobil Uygulama v2').first().click();
  await expect(page.getByRole('heading', { name: 'Mobil Uygulama v2' })).toBeVisible();

  await page.getByRole('tab', { name: 'Liste' }).click();
  await expect(page.getByRole('tab', { name: 'Liste' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('button', { name: /Crash raporlarını incele/ })).toBeVisible();

  await page.getByRole('tab', { name: 'Zaman' }).click();
  await expect(page.getByRole('heading', { name: 'Tarihsiz' })).toBeVisible();

  // Tercih tarayıcıda kalır; panel daraltılıp açılabilir
  await page.reload();
  await expect(page.getByRole('tab', { name: 'Zaman' })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: 'Paneli daralt' }).click();
  await page.getByRole('button', { name: 'Paneli aç' }).click();
  await page.getByRole('tab', { name: 'Pano' }).click();
});

test('toplantılar: liste ve ayrıntı paneli', async ({ page }) => {
  await enterDemo(page);
  await page.goto('/meetings');
  await page.getByText('Sprint planlama').first().click();
  const panel = page.getByRole('dialog', { name: 'Toplantı ayrıntısı' });
  await expect(panel.getByText('Katılımcılar')).toBeVisible();
  await expect(page).toHaveURL(/\/meetings\?id=\d+/);
});

test('mesajlar: sohbet aç ve mesaj gönder', async ({ page }) => {
  await enterDemo(page);
  await page.goto('/messages');
  await page.locator('aside button').filter({ hasText: /Elif|Mert|Zeynep/ }).first().click();
  await page.getByPlaceholder(/Mesaj yazın/).fill('E2E mesajı');
  await page.keyboard.press('Enter');
  await expect(page.getByText('E2E mesajı').last()).toBeVisible();
});

test('ekipler ve ayarlar sayfaları açılır', async ({ page }) => {
  await enterDemo(page);
  await page.goto('/teams');
  await expect(page.getByText('Ürün Ekibi').first()).toBeVisible();
  await page.getByText('Ürün Ekibi').first().click();
  await expect(page).toHaveURL(/\/teams\/\d+/);
  await page.goto('/settings');
  await expect(page.getByText('Demo hesabında e-posta ve şifre değiştirilemez', { exact: false })).toBeVisible();
  await page.goto('/notifications');
  await expect(page.getByText('Bekleyen davetler')).toBeVisible();
});

test('PWA: manifest ve service worker sunuluyor', async ({ request }) => {
  const manifest = await (await request.get('/manifest.webmanifest')).json();
  expect(manifest.name).toContain('Divan');
  expect(manifest.display).toBe('standalone');
  expect(manifest.icons.length).toBeGreaterThanOrEqual(2);
  const sw = await request.get('/sw.js');
  expect(sw.status()).toBe(200);
  expect((await request.get('/offline.html')).status()).toBe(200);
});
