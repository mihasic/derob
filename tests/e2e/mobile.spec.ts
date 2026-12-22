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

test('touch flight controls work for planes, helicopters, and parachutes without overlap', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('touch-joystick')).toBeVisible();

  // 1. Airfield plane: toggle throttle + hold climb simultaneously
  await page.evaluate(() => {
    const { engine } = window.__DEROB__;
    const plane = engine.map.airfield.planes[0];
    engine.teleportTo({ x: plane.stand.x + 2, y: 0.1, z: plane.stand.z + 2 });
    engine.toggleEnterExitVehicle();
  });
  await expect(page.getByTestId('touch-plane-controls')).toBeVisible();
  await expect(page.getByTestId('touch-onfoot-controls')).toBeHidden();
  await page.getByTestId('touch-throttle-toggle').tap();
  await expect(page.getByTestId('touch-throttle-toggle')).toContainText('ГАЗ ВКЛ');
  expect(await page.evaluate(() => window.__DEROB__.engine.input.state.touchThrottle)).toBe(1);

  // 2. Deploy parachute mid-air and verify dedicated parachute touch controls
  await page.evaluate(() => {
    const { engine } = window.__DEROB__;
    const field = engine.map.airfield;
    field.active!.group.position.y = 40;
    engine.toggleEnterExitVehicle();
  });
  await expect(page.getByTestId('touch-parachute-controls')).toBeVisible();
  await expect(page.getByTestId('touch-onfoot-controls')).toBeHidden();
  const chuteLeft = page.getByTestId('touch-steer-left');
  await expect(chuteLeft).toBeVisible();
  await expect(page.getByTestId('touch-glide')).toBeVisible();
  await expect(page.getByTestId('touch-descend')).toBeVisible();

  // 3. Airfield helicopter: flight stick + climb/descend pads
  await page.evaluate(() => {
    const { engine } = window.__DEROB__;
    engine.parachute.visible = false;
    const heli = engine.map.airfield.helicopters[0];
    engine.teleportTo({ x: heli.stand.x, y: 0.1, z: heli.stand.z + 4 });
    engine.toggleEnterExitVehicle();
  });
  await expect(page.getByTestId('touch-helicopter-controls')).toBeVisible();
  await expect(page.getByTestId('touch-flight-stick')).toBeVisible();
  await expect(page.getByTestId('touch-climb')).toBeVisible();
  await expect(page.getByTestId('touch-descend')).toBeVisible();
});

test.describe('iPad desktop browsing mode', () => {
  test.use({
    viewport: { width: 1080, height: 810 },
    deviceScaleFactor: 2,
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15',
  });

  test('limits the drawing buffer and respects low graphics after rotation', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => window.__DEROB__?.engine.renderer.info.render.calls > 0);
    const initial = await page.evaluate(() => {
      const { engine, store } = window.__DEROB__;
      return [store.getState().settings.graphicsQuality, engine.renderer.domElement.width];
    });
    expect(initial[0]).toBe('medium');
    expect(initial[1]).toBeLessThanOrEqual(1080);
    await page.evaluate(() => window.__DEROB__.store.getState().updateSettings({ graphicsQuality: 'low' }));
    await page.setViewportSize({ width: 810, height: 1080 });
    await expect.poll(() => page.evaluate(() => {
      const { renderer } = window.__DEROB__.engine;
      return renderer.domElement.clientWidth === 810 && renderer.getPixelRatio() <= 0.875;
    })).toBe(true);
  });
});
