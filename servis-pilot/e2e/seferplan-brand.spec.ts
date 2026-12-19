import { test, expect } from '@playwright/test';

test('SeferPlan kurumsal kimlik, tema geçişi, PWA manifesti ve yeni API uç noktaları', async ({ page, request }) => {
  const manifestRes = await request.get('/manifest.webmanifest');
  expect(manifestRes.ok()).toBeTruthy();
  const manifest = await manifestRes.json();
  expect(manifest.short_name).toBe('SeferPlan');

  await page.goto('/');
  await expect(page).toHaveTitle(/SeferPlan/);
  await expect(page.locator('.brand-name')).toContainText('SeferPlan');

  // Tema geçişi (Koyu <-> Açık)
  const html = page.locator('html');
  const initialTheme = await html.getAttribute('data-theme');
  await page.locator('.theme-toggle').click();
  expect(await html.getAttribute('data-theme')).not.toBe(initialTheme);

  // Demo modundaysa İK girişi ve zıplamasız sekme geçişlerini de doğrula
  const demoAdminBtn = page.getByRole('button', { name: /İK \/ Yönetici/ });
  if ((await demoAdminBtn.count()) > 0) {
    await demoAdminBtn.click();
    const nav = page.locator('.topbar-tabs');
    await expect(nav).toBeVisible();

    await nav.getByRole('button', { name: 'Sefer & Yolcular' }).click();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await expect(page.getByRole('button', { name: /Yeni Sefer/ })).toBeVisible();

    await nav.getByRole('button', { name: 'Km & Hakediş' }).click();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await expect(page.getByRole('button', { name: /Excel Mutabakat İndir/ })).toBeVisible();
  }

  // Excel şablonu ve Push VAPID uç noktaları
  const tplRes = await page.request.get('/api/import-excel');
  expect(tplRes.status()).toBe(200);
  expect(tplRes.headers()['content-type']).toContain('spreadsheetml.sheet');

  const pushRes = await page.request.get('/api/push');
  expect(pushRes.status()).toBe(200);
  const pushJson = await pushRes.json();
  expect(typeof pushJson.publicKey).toBe('string');
});
