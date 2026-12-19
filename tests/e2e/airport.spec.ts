import { expect, test } from '@playwright/test';
import type { GameEngine } from '../../src/engine/GameEngine';
import type { GameStoreState } from '../../src/store/useGameStore';

declare global {
  interface Window {
    __DEROB__: { engine: GameEngine; store: { getState(): GameStoreState } };
  }
}

test('hangar fleet, runway, lift and persistent profile', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('cash-display').waitFor();
  await page.evaluate(() => {
    const { engine, store } = window.__DEROB__;
    store.getState().updateSettings({ masterVolume: 0.37 });
  });
  await page.getByTestId('quick-airport-btn').click();
  await page.waitForFunction(() => window.__DEROB__.engine.avatar.root.position.z > 1180);
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'test-results/hangar.png' });
  await page.keyboard.down('w');
  await page.waitForFunction(() =>
    window.__DEROB__.engine.map.airfield.nearby(window.__DEROB__.engine.avatar.root.position),
  );
  await page.keyboard.up('w');
  await page.keyboard.press('f');
  await expect(page.getByText(/Swift GT/)).toBeVisible();
  await page.keyboard.press('r');
  const heights = await page.evaluate(() => {
    const { engine } = window.__DEROB__;
    const field = engine.map.airfield;
    return field.planes.map((plane) => {
      engine.teleportTo(plane.stand.clone().addScalar(2).setY(0.1));
      engine.toggleEnterExitVehicle();
      if (plane.group.position.distanceTo(plane.stand) > 0.01) throw Error('Boarding moved aircraft');
      if (plane.jet ? plane.stand.z !== 1240 : plane.stand.z >= 1180) throw Error('Incorrect parking');
      const initialHeading = field.heading;
      const input = { ...engine.input.state, handbrake: true };
      for (let i = 0; i < 60; i++) field.step(1 / 60, input);
      if (plane.group.position.y > 0.16) throw Error('Stationary takeoff');
      input.forward = true;
      for (let i = 0; i < (plane.jet ? 900 : 480); i++) {
        const error = field.step(1 / 60, input);
        if (error) throw Error(error + ' ' + field.active?.name + ' ' + field.active?.group.position.toArray());
      }
      const y = plane.group.position.y;
      input.left = true;
      for (let i = 0; i < 60; i++) field.step(1 / 60, input);
      if (field.heading <= initialHeading) throw Error('Failed to turn');
      engine.returnToHangar();
      return y;
    });
  });
  expect(heights).toHaveLength(5);
  heights.forEach((y) => expect(y).toBeGreaterThan(10));
  await page.evaluate(() => window.__DEROB__.engine.teleportTo({ x: -103, y: 0.1, z: 1189 }, Math.PI));
  await page.waitForTimeout(500);
  await page.waitForFunction(() => !localStorage.getItem('derob_driving_empire_v1'));
  await page.reload();
  await page.getByTestId('cash-display').waitFor();
  expect(await page.evaluate(() => window.__DEROB__.engine.avatar.root.position.z)).toBeCloseTo(1189, 0);
  expect(await page.evaluate(() => window.__DEROB__.store.getState().settings.masterVolume)).toBe(0.37);
});

test('imports older saves and lands the airliner on the runway', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seed')) {
      localStorage.setItem('derob_driving_empire_v1', JSON.stringify({ state: { cash: 87654 }, version: 0 }));
      sessionStorage.setItem('seed', '1');
    }
  });
  await page.goto('/');
  await page.getByTestId('cash-display').waitFor();
  expect(await page.evaluate(() => window.__DEROB__.store.getState().cash)).toBe(87654);
  await page.waitForFunction(() => !localStorage.getItem('derob_driving_empire_v1'));
  await page.reload();
  await page.getByTestId('cash-display').waitFor();
  expect(await page.evaluate(() => window.__DEROB__.store.getState().cash)).toBe(87654);
  await page.evaluate(() => {
    const { engine } = window.__DEROB__;
    engine.teleportTo({ x: -289, y: 0.1, z: 1231 }, Math.PI);
    engine.toggleEnterExitVehicle();
    const field = engine.map.airfield;
    const input = { ...engine.input.state, forward: true, handbrake: true };
    for (let i = 0; i < 1000 && field.active!.group.position.y < 4; i++) field.step(1 / 60, input);
  });
  await expect(page.getByText(/Haven Air 320/)).toBeVisible();
  await page.screenshot({ path: 'test-results/airliner.png' });
  const stop = await page.evaluate(() => {
    const { engine } = window.__DEROB__;
    const field = engine.map.airfield;
    const input = { ...engine.input.state, backward: true };
    const p = field.active!.group.position;
    if (p.y < 4) throw Error('Failed to climb');
    for (let i = 0; i < 600; i++) {
      const error = field.step(1 / 60, input);
      if (error) throw Error(error + ' ' + field.active?.name + ' ' + field.active?.group.position.toArray());
    }
    return { speed: field.speed, y: p.y, x: p.x };
  });
  expect(stop.speed).toBe(0);
  expect(stop.y).toBe(0.15);
  expect(stop.x).toBeLessThan(350);
});

test('taxi, leave the plane on the apron and parachute back to walking', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('cash-display').waitFor();
  await page.evaluate(() => {
    const { engine } = window.__DEROB__;
    engine.teleportTo({ x: -103, y: 0.1, z: 1171 }, Math.PI);
  });
  await page.keyboard.press('f');
  await expect(page.getByText(/Swift GT/)).toBeVisible();
  const parked = await page.evaluate(() => {
    const field = window.__DEROB__.engine.map.airfield;
    const input = { ...window.__DEROB__.engine.input.state, forward: true };
    for (let i = 0; i < 165; i++) field.step(1 / 60, input);
    input.forward = false;
    input.backward = true;
    for (let i = 0; i < 120; i++) field.step(1 / 60, input);
    return field.active!.group.position.z;
  });
  expect(parked).toBeGreaterThan(1180);
  await page.keyboard.press('f');
  await page.waitForFunction(() => !window.__DEROB__.engine.map.airfield.active);
  expect(await page.evaluate(() => window.__DEROB__.engine.avatar.root.position.z)).toBeCloseTo(parked + 2, 0);
  await page.keyboard.press('f');
  await page.evaluate(() => {
    const { engine } = window.__DEROB__;
    const field = engine.map.airfield;
    const input = { ...engine.input.state, forward: true, handbrake: true };
    for (let i = 0; i < 600 && field.active!.group.position.y < 16; i++) {
      const error = field.step(1 / 60, input);
      if (error) throw Error(error + ' ' + field.active?.name + ' ' + field.active?.group.position.toArray());
    }
  });
  await page.keyboard.press('f');
  await expect(page.getByText(/Парашют ·/)).toBeVisible();
  await page.keyboard.down('a');
  await page.waitForFunction(() => window.__DEROB__.engine.parachute.heading > 0.8);
  await page.keyboard.up('a');
  await page.screenshot({ path: 'test-results/parachute.png' });
  await page.waitForFunction(() => !window.__DEROB__.engine.parachute.visible);
  const landed = await page.evaluate(() => window.__DEROB__.engine.avatar.root.position.toArray());
  expect(landed[1]).toBeLessThan(0.25);
  await page.keyboard.down('w');
  await page.waitForFunction(([x, , z]) => {
    const p = window.__DEROB__.engine.avatar.root.position;
    return Math.hypot(p.x - x, p.z - z) > 1;
  }, landed);
  await page.keyboard.up('w');
});

test('both helicopters lift, hover and land on their own pads', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('cash-display').waitFor();
  await page.evaluate(() => window.__DEROB__.engine.teleportTo({ x: -64, y: 0.1, z: 1214 }, Math.PI));
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'test-results/helipads.png' });
  const results = await page.evaluate(() => {
    const { engine } = window.__DEROB__,
      field = engine.map.airfield;
    return field.helicopters.map((h) => {
      engine.teleportTo({ x: h.stand.x, y: 0.1, z: h.stand.z + 5 });
      engine.toggleEnterExitVehicle();
      if (field.active !== h) throw Error('Incorrect helicopter');
      const input = { ...engine.input.state, handbrake: true };
      const advance = (frames: number) => {
        for (let i = 0; i < frames; i++) {
          const error = field.step(1 / 60, input);
          if (error) throw Error(error);
        }
      };
      advance(120);
      input.handbrake = false;
      advance(120);
      const top = h.group.position.y;
      const hover = field.climb;
      input.backward = true;
      advance(360);
      const y = h.group.position.y;
      engine.toggleEnterExitVehicle();
      return { top, hover, y };
    });
  });
  expect(results).toHaveLength(2);
  for (const flight of results) {
    expect(flight.top).toBeGreaterThan(12);
    expect(flight.hover).toBeCloseTo(0, 1);
    expect(flight.y).toBeCloseTo(0.15, 2);
  }
});

test('road clearance for rings and gravity for a dropped car', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('cash-display').waitFor();
  const clearance = await page.evaluate(() => {
    const { engine } = window.__DEROB__;
    const { map } = engine;
    engine.activeVehiclePhysics!.teleport({ x: 4, y: 22, z: 72 }, 0);
    return map.cashRings.map(({ pos, mesh }) => {
      const { radius, tube } = (mesh.geometry as import('three').TorusGeometry).parameters;
      return pos.y - radius - tube - 0.16 - map.roadHeight(pos.x, pos.z);
    });
  });
  expect(Math.min(...clearance)).toBeGreaterThan(0.1);
  await page.waitForFunction(() => window.__DEROB__.engine.activeVehiclePhysics!.airborne);
  await page.waitForFunction(() => window.__DEROB__.engine.activeVehiclePhysics!.chassisBody.linvel().y < -5);
  await page.waitForFunction(() => {
    const v = window.__DEROB__.engine.activeVehiclePhysics!;
    return !v.airborne && Math.abs(v.chassisBody.linvel().y) < 0.5;
  });
  await page.waitForTimeout(550);
  const y = await page.evaluate(() => window.__DEROB__.engine.activeVehicleEntity!.root.position.y);
  expect(y).toBeLessThan(0.2);
  expect(y).toBeGreaterThan(-0.06);
});

test('fighter crosses both map seams and can bank sharply at speed', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('cash-display').waitFor();
  const result = await page.evaluate(() => {
    const { engine } = window.__DEROB__;
    const field = engine.map.airfield;
    const jet = field.planes.find((p) => p.military)!;
    engine.teleportTo({ x: jet.stand.x + 3, y: 0.1, z: jet.stand.z + 3 });
    engine.toggleEnterExitVehicle();
    const input = { ...engine.input.state, forward: true, handbrake: true };
    const advance = (steps: number) => {
      for (let i = 0; i < steps; i++) {
        const error = field.step(1 / 60, input);
        if (error) throw Error(error);
      }
    };
    advance(300);
    const acceleration = field.speed;
    advance(1200);
    const p = jet.group.position;
    const z = p.z;
    const altitude = p.y;
    field.heading = Math.PI / 2;
    p.x = 5998;
    advance(1);
    const x = p.x;
    input.left = true;
    advance(120);
    return {
      acceleration,
      x,
      z,
      altitude,
      speed: field.speed,
      turn: field.heading - Math.PI / 2,
      active: field.active === jet,
    };
  });
  expect(result.active).toBe(true);
  expect(result.acceleration).toBeGreaterThan(125);
  expect(result.z).toBeLessThan(-1500);
  expect(result.x).toBeLessThan(-5900);
  expect(result.altitude).toBeGreaterThan(500);
  expect(result.speed).toBeGreaterThan(310);
  expect(result.turn).toBeGreaterThan(0.38);
});

test('distant ground stays stable under subpixel flight camera motion', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('cash-display').waitFor();
  const fraction = await page.evaluate(() => {
    const { renderer, camera } = window.__DEROB__.engine;
    const gl = renderer.getContext();
    const { drawingBufferWidth: width, drawingBufferHeight: height } = gl;
    const view = camera.clone();
    const capture = (x: number) => {
      view.position.set(x, 600, 1100);
      view.lookAt(x, 0, 0);
      window.__DEROB__.engine.renderView(view, 10);
      const pixels = new Uint8Array(width * height * 4);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      return pixels;
    };
    const a = capture(0);
    const b = capture(0.02);
    let changed = 0;
    for (let i = 0; i < a.length; i += 4) {
      if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 45) changed++;
    }
    return changed / (width * height);
  });
  expect(fraction).toBeLessThan(0.01);
});

test('eastern roads reach the canal village and parachute descent responds to S', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('cash-display').waitFor();
  await page.getByTestId('minimap-widget').click();
  await page.getByTestId('teleport-poi-linde').click();
  await page.waitForFunction(() => window.__DEROB__.engine.avatar.root.position.x > 1200);
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'test-results/village.png' });
  const data = await page.evaluate(() => {
    const { engine } = window.__DEROB__;
    const chute = engine.parachute;
    const descend = (backward: boolean) => {
      let dy = 0;
      for (let i = 0; i < 120; i++) dy = chute.step(1 / 60, { ...engine.input.state, backward }).y;
      return -60 * dy;
    };
    const roads = [
      [825, 0, 1, 0, 555],
      [1180, 0, 0, -1, 480],
      [1180, -100, 1, 0, 200],
      [1180, -140, 1, 0, 200],
    ];
    return {
      speed: [descend(false), descend(true), descend(false)],
      hits: roads.map(([x, z, dx, dz, length]) =>
        engine.physics.castStaticRay({ x, y: 1, z }, { x: dx, y: 0, z: dz }, length),
      ),
    };
  });
  expect(data.hits).toEqual([null, null, null, null]);
  expect(data.speed[1]).toBeGreaterThan(data.speed[0] * 3);
  expect(data.speed[2]).toBeCloseTo(4.5, 1);
});

test('palm crowns clear the rendered road surfaces', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('cash-display').waitFor();
  const clearance = await page.evaluate(() => {
    const { root } = window.__DEROB__.engine.map;
    const palms = root.getObjectByName('Roadside palms') as import('three').InstancedMesh;
    const roads = root.children.filter((child) => child.name === 'Road surface') as import('three').Mesh<
      import('three').PlaneGeometry
    >[];
    if (!roads.length || !palms.count) throw Error('Missing road or palm geometry');
    const matrix = palms.matrix.clone();
    let distance = Infinity;
    for (let i = 0; i < palms.count; i++) {
      palms.getMatrixAt(i, matrix);
      const center = palms.localToWorld(palms.position.clone().setFromMatrixPosition(matrix));
      for (const road of roads) {
        const { width, height } = road.geometry.parameters;
        const p = road.worldToLocal(center.clone());
        distance = Math.min(
          distance,
          Math.hypot(Math.max(0, Math.abs(p.x) - width / 2), Math.max(0, Math.abs(p.y) - height / 2)),
        );
      }
    }
    return distance;
  });
  expect(clearance).toBeGreaterThan(5.4);
});

test('Ласик and Лучик live inside and come home when dismissed', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('cash-display').waitFor();
  await page.evaluate(() => window.__DEROB__.engine.teleportTo({ x: 42, y: 0.3, z: 113 }, Math.PI));
  await page.waitForFunction(
    () => window.__DEROB__.engine.cats.cats.filter((c) => c.indoor && c.group.visible).length === 2,
  );
  await page.screenshot({ path: 'test-results/home-pets.png' });
  const names = await page.evaluate(() => {
    const { cats } = window.__DEROB__.engine;
    return cats.cats
      .filter((c) => c.indoor)
      .map((c) => {
        cats.petCat(c.id);
        c.pos.set(950, 0, -83);
        cats.unfollowCat(c.id);
        return [c.name, c.pos.x, c.pos.y, c.pos.z];
      });
  });
  expect(names).toEqual([
    ['Ласик', 40.4, 0.26, 113.8],
    ['Лучик', 43.5, 0.26, 113.8],
  ]);
});

test('walk from the kitchen wing across the entrance to the bottom stair', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('cash-display').waitFor();
  await page.evaluate(() => window.__DEROB__.engine.teleportTo({ x: 28, y: 0.32, z: 115.86 }, Math.PI));
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'test-results/kitchen.png' });
  await page.evaluate(() => {
    window.__DEROB__.engine.cameraCtrl.orbitYaw = -Math.PI / 2;
  });
  await page.keyboard.down('w');
  await page.waitForFunction(() => window.__DEROB__.engine.avatar.root.position.x > 51.9, null, {
    timeout: 15000,
  });
  await page.keyboard.up('w');
  await page.evaluate(() => {
    window.__DEROB__.engine.cameraCtrl.orbitYaw = 0;
  });
  await page.keyboard.down('w');
  await page.waitForFunction(() => window.__DEROB__.engine.avatar.root.position.y > 1.8, null, { timeout: 7000 });
  await page.keyboard.up('w');
});

test('coffee clears after the sip without removing another item', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('cash-display').waitFor();
  await page.evaluate(() => window.__DEROB__.engine.orderCafeItem('coffee', true));
  await page.waitForFunction(() => window.__DEROB__.store.getState().equippedTool === 'none');
  await page.evaluate(() => {
    const { engine } = window.__DEROB__;
    engine.orderCafeItem('coffee', true);
    engine.orderCafeItem('burger', false);
  });
  await page.waitForTimeout(1400);
  expect(await page.evaluate(() => window.__DEROB__.store.getState().equippedTool)).toBe('burger');
});

test('expanded western Dutch town Molendam is drivable, unobstructed, and coastal roads have sandy shoulders', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByTestId('cash-display').waitFor();
  await page.getByTestId('minimap-widget').click();
  await page.getByTestId('teleport-poi-molendam').click();
  await page.waitForFunction(() => window.__DEROB__.engine.avatar.root.position.x < -1440);
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'test-results/molendam-canal.png' });

  // Inspect Marktplein & Church Tower view
  await page.evaluate(() => {
    window.__DEROB__.engine.teleportTo({ x: -1395, y: 0.2, z: -65 }, Math.PI);
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'test-results/molendam-market.png' });

  // Inspect South Coastal Highway & Airport Causeway sandy embankments
  await page.evaluate(() => {
    window.__DEROB__.engine.teleportTo({ x: 0, y: 0.2, z: 860 }, 0);
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'test-results/coastal-causeway-sand.png' });

  const checks = await page.evaluate(() => {
    const { engine } = window.__DEROB__;
    // Raycast down N206 polder approach + all Molendam roads & canal bridges at y = 1
    const roadRays: [number, number, number, number, number][] = [
      [-825, 0, -1, 0, 895], // N206 + Hoofdstraat + Central Drawbridge (-825 -> -1720)
      [-1320, -200, 0, 1, 400], // Oostsingel
      [-1720, -200, 0, 1, 400], // Westsingel
      [-1720, -200, 1, 0, 400], // Noordgracht + North Bridge
      [-1720, 200, 1, 0, 400], // Zuidgracht + South Bridge
      [-1494, -200, 0, 1, 400], // Oostkade
      [-1546, -200, 0, 1, 400], // Westkade
    ];
    const hits = roadRays.map(([x, z, dx, dz, length]) =>
      engine.physics.castStaticRay({ x, y: 1, z }, { x: dx, y: 0, z: dz }, length),
    );

    // Verify vehicle physics allows driving past the old -1490 limit deep into Molendam (-1680)
    const vp = engine.activeVehiclePhysics!;
    vp.teleport({ x: -1680, y: 0.6, z: 0 }, -Math.PI / 2);
    for (let i = 0; i < 10; i++) {
      vp.step(1 / 60, engine.input.state, false);
    }
    const carX = vp.chassisBody.translation().x;
    const garageZone = engine.map.interactiveZones.find((z) => z.id === 'zone-garage-molendam');
    return { hits, carX, hasGarage: Boolean(garageZone) };
  });

  expect(checks.hits).toEqual([null, null, null, null, null, null, null]);
  expect(checks.carX).toBeLessThan(-1650);
  expect(checks.hasGarage).toBe(true);
});
