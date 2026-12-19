import { expect, test } from '@playwright/test';

// Software WebGL on hosted runners is too slow for wall-clock driving assertions.
test.use({ viewport: { width: 1120, height: 730 } });
test('arcade release boots the production scene', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.url().startsWith('http://127.0.0.1:4173/') && response.status() >= 400)
      errors.push(response.url());
  });
  await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await expect(page.getByTestId('cash-display')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId('minimap-widget')).toBeVisible({ timeout: 60_000 });
  await page.waitForFunction(() => {
    const state = (window as any).__DEROB__?.telemetry;
    return Number.isFinite(state?.playerPos?.x) &&
      Array.from(document.querySelectorAll('canvas')).some(c =>
        c.width > 0 && c.height > 0 && c.getContext('webgl2')?.isContextLost() === false);
  }, undefined, { timeout: 90_000 });
  expect(errors).toEqual([]);
});
