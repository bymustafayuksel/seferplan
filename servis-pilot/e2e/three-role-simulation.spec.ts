import { test, expect } from '@playwright/test';

test('3-Rol Canlı Sürüş Simülasyonu (İK + Şoför GPS + Çalışan Canlı Harita)', async ({ browser, request }) => {
  // Sunucu demo modunda değilse canlı veriye dokunmamak için simülasyonu atla
  const homeRes = await request.get('/');
  const html = await homeRes.text();
  test.skip(!html.includes('Pilotu keşfet') && !html.includes('SeferPlan’ı keşfet'), 'Simülasyon yalnızca demo modunda çalışır');

  const adminCtx = await browser.newContext();
  const driverCtx = await browser.newContext({
    geolocation: { latitude: 40.735, longitude: 31.604 },
    permissions: ['geolocation'],
  });
  const employeeCtx = await browser.newContext();

  try {
    const adminPage = await adminCtx.newPage();
    const driverPage = await driverCtx.newPage();
    const employeePage = await employeeCtx.newPage();

    await Promise.all([adminPage.goto('/'), driverPage.goto('/'), employeePage.goto('/')]);

    await adminPage.getByRole('button', { name: /İK \/ Yönetici/ }).click();
    await driverPage.getByRole('button', { name: /Şoför/ }).click();
    await employeePage.getByRole('button', { name: /Çalışan/ }).click();

    await expect(driverPage.locator('.driver-stops-card')).toBeVisible();
    await expect(employeePage.locator('.map-card')).toBeVisible();

    // Şoför onay kutusunu işaretleyip seferi başlatır
    const startBtn = driverPage.getByRole('button', { name: /Seferi başlat/ });
    if (await startBtn.isVisible()) {
      await driverPage.locator('.driver-panel input[type="checkbox"]').check();
      await startBtn.click();
    }

    // Çalışan 5 sn sorgusu içinde canlı durumunu görür
    await expect(employeePage.locator('.live-dot')).toBeVisible({ timeout: 15_000 });

    // Şoför seferi bitirir; çalışan ekranında canlı nokta kapanır
    await driverPage.getByRole('button', { name: /Seferi bitir/ }).click();
    await expect(employeePage.locator('.live-dot')).toHaveCount(0, { timeout: 15_000 });
  } finally {
    await Promise.all([adminCtx.close(), driverCtx.close(), employeeCtx.close()]);
  }
});
