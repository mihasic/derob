import { expect, test } from '@playwright/test';

test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 568 } });

test('phone controls stay reachable after rotation and support two thumbs', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('touch-joystick')).toBeVisible();
  await expect(page.getByTestId('cash-display')).toBeHidden();
  const menu = page.getByRole('button', { name: 'Меню' });
  await menu.tap();
  await expect(page.getByRole('navigation')).toBeVisible();
  await menu.tap();
  await page.getByRole('button', { name: 'ЗА РУЛЬ' }).tap();
  await expect(page.getByTestId('touch-gas')).toBeVisible();
  const client = await page.context().newCDPSession(page);
  for (const [width, height] of [[320, 568], [393, 852], [852, 393]]) {
    await client.send('Emulation.setDeviceMetricsOverride', { width, height, mobile: true, deviceScaleFactor: 1 });
    const points = await page.getByTestId('touch-driving-controls').locator('button').evaluateAll(buttons =>
      buttons.map(button => {
        const rect = button.getBoundingClientRect();
        const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
        if (rect.width > 64 || rect.height < 44 || rect.left < 0 || rect.right > innerWidth || rect.bottom > innerHeight ||
            !button.contains(document.elementFromPoint(x, y))) throw Error(button.dataset.testid);
        return [button.dataset.testid, { x, y }];
      }));
    const byId = Object.fromEntries(points);
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart',
      touchPoints: [byId['touch-gas'], byId['touch-steer-left']] });
    for (const id of ['touch-gas', 'touch-steer-left']) {
      await expect(page.getByTestId(id)).toHaveClass(/scale-95/);
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(page.getByTestId('touch-gas')).not.toHaveClass(/scale-95/);
  }
});

test('a nearby cat does not replace the car entry prompt after exiting', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('touch-joystick')).toBeVisible();
  await page.evaluate(() => {
    const { engine } = window.__DEROB__;
    engine.cats.petCat(engine.cats.cats[0].id);
    engine.enterActiveVehicle();
    engine.teleportTo({ x: 0, y: 0.6, z: 50 }, 0);
  });
  await expect(page.getByTestId('touch-driving-controls')).toBeVisible();
  await page.getByRole('button', { name: 'Выйти', exact: true }).tap();
  await expect.poll(() => page.evaluate(() => {
    const { telemetry } = window.__DEROB__ as unknown as { telemetry: { nearFollowingCat: unknown } };
    return Boolean(telemetry.nearFollowingCat);
  })).toBe(true);
  await page.getByRole('button', { name: '🚗 Сесть за руль', exact: true }).tap();
  await expect(page.getByTestId('touch-driving-controls')).toBeVisible();
});
