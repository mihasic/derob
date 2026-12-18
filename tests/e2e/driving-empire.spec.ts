import { expect, test } from '@playwright/test';

interface DerobHandle {
  telemetry: {
    playerPos: { x: number; y: number; z: number };
    isInVehicle: boolean;
    speedMph: number;
    nitro: number;
    raceActive: boolean;
    activeVehicleSpecId: string | null;
  };
  store: {
    getState: () => {
      cash: number;
      ownedVehicles: { id: string; specId: string; upgrades: { engine: number }; customization: { primaryColor: string } }[];
    };
  };
}

test.describe('Driving Empire Web — Full E2E & Visual Audit', () => {
  test('boot, avatar walk, driving physics, cash-per-mile, Ferrari purchase, customization, persistence, race & night visuals', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`PAGEERROR: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(`CONSOLE_ERROR: ${msg.text()}`);
      }
    });

    await page.goto('/');
    await page.waitForSelector('[data-testid="cash-display"]');
    await page.waitForSelector('[data-testid="minimap-widget"]');

    // Wait briefly for initial 3D scene & GLBs to render cleanly
    await page.waitForTimeout(1200);

    // 1. Verify WebGL canvas & Bacon Hair avatar on-foot walk
    const initialPos = await page.evaluate(() => {
      const h = (window as unknown as { __DEROB__: DerobHandle }).__DEROB__;
      return { ...h.telemetry.playerPos };
    });

    await page.keyboard.down('KeyW');
    await page.waitForTimeout(600);
    await page.keyboard.up('KeyW');

    const movedPos = await page.evaluate(() => {
      const h = (window as unknown as { __DEROB__: DerobHandle }).__DEROB__;
      return { ...h.telemetry.playerPos };
    });
    const walkDist = Math.hypot(movedPos.x - initialPos.x, movedPos.z - initialPos.z);
    expect(walkDist).toBeGreaterThan(1.5);

    await page.screenshot({ path: 'test-results/01-spawn-avatar.png' });

    // 2. Enter vehicle, accelerate with Nitro Boost, verify speed & cash-per-mile
    const cashBeforeDrive = await page.evaluate(() => (window as unknown as { __DEROB__: DerobHandle }).__DEROB__.store.getState().cash);
    await page.getByTestId('quick-drive-btn').click();
    await page.waitForSelector('[data-testid="speedometer-cluster"]');

    await page.keyboard.down('KeyW');
    await page.keyboard.down('ShiftLeft');
    await page.waitForTimeout(2600);
    await page.keyboard.up('ShiftLeft');
    await page.keyboard.up('KeyW');

    const driveCheck = await page.evaluate(() => {
      const h = (window as unknown as { __DEROB__: DerobHandle }).__DEROB__;
      return {
        isInVehicle: h.telemetry.isInVehicle,
        speedMph: h.telemetry.speedMph,
        nitro: h.telemetry.nitro,
        cash: h.store.getState().cash,
      };
    });
    expect(driveCheck.isInVehicle).toBe(true);
    expect(driveCheck.speedMph).toBeGreaterThan(30);
    expect(driveCheck.nitro).toBeLessThan(98);
    expect(driveCheck.cash).toBeGreaterThan(cashBeforeDrive);

    await page.screenshot({ path: 'test-results/02-driving-hud.png' });

    // 3. Redeem Promo Code BACONHAIR (+$250,000 + 3 Kits) in Settings
    await page.getByTestId('dock-settings').click();
    await page.waitForSelector('[data-testid="settings-modal"]');
    await page.getByTestId('promo-code-input').fill('BACONHAIR');
    await page.getByTestId('redeem-code-btn').click();
    await page.getByTestId('close-modal-btn').click();

    const cashAfterCode = await page.evaluate(() => (window as unknown as { __DEROB__: DerobHandle }).__DEROB__.store.getState().cash);
    expect(cashAfterCode).toBeGreaterThanOrEqual(285000);

    // 4. Open Dealership 3D Turntable, inspect Ferrari 458 GLB & Purchase!
    await page.getByTestId('dock-dealership').click();
    await page.waitForSelector('[data-testid="dealership-modal"]');
    await page.getByTestId('dealer-card-scuderia-458-italia').click();
    await page.waitForTimeout(1400); // allow Draco Ferrari GLB & turntable to settle
    await page.screenshot({ path: 'test-results/03-dealership-ferrari.png' });

    await page.getByTestId('buy-vehicle-btn').click();
    await page.waitForTimeout(1000);

    const activeSpecAfterBuy = await page.evaluate(
      () => (window as unknown as { __DEROB__: DerobHandle }).__DEROB__.telemetry.activeVehicleSpecId,
    );
    expect(activeSpecAfterBuy).toBe('scuderia-458-italia');

    // 5. Open Live 3D Customization Studio, upgrade Engine + Paint Color + Underglow
    await page.getByTestId('dock-customize').click();
    await page.waitForSelector('[data-testid="customize-modal"]');
    await page.getByTestId('upgrade-engine-btn').click();
    await page.getByTestId('custom-tab-paint').click();
    await page.getByTestId('paint-color-#eab308').click();
    await page.waitForTimeout(800);
    await page.screenshot({ path: 'test-results/04-customization-studio.png' });
    await page.getByTestId('close-modal-btn').click();

    // 6. Start Drag Race & verify live Race HUD
    await page.getByTestId('dock-races').click();
    await page.waitForSelector('[data-testid="races-modal"]');
    await page.getByTestId('start-race-drag-quarter-mile').click();
    await page.waitForSelector('[data-testid="live-race-hud"]');
    await page.waitForTimeout(1200);
    await page.screenshot({ path: 'test-results/05-race-active.png' });

    // 7. Switch to Night Mode to verify headlights, underglow & streetlamps
    await page.getByTestId('dock-settings').click();
    await page.waitForSelector('[data-testid="settings-modal"]');
    await page.getByTestId('time-of-day-select').selectOption('night');
    await page.getByTestId('close-modal-btn').click();
    await page.waitForTimeout(600);
    await page.screenshot({ path: 'test-results/06-night-driving.png' });

    // 8. Reload & verify localStorage persistence (Ferrari + Engine Level 1 + Paint #eab308)
    await page.reload();
    await page.waitForSelector('[data-testid="cash-display"]');
    const persisted = await page.evaluate(() => {
      const h = (window as unknown as { __DEROB__: DerobHandle }).__DEROB__;
      const ferrari = h.store.getState().ownedVehicles.find((v) => v.specId === 'scuderia-458-italia');
      return {
        hasFerrari: Boolean(ferrari),
        engineLvl: ferrari?.upgrades.engine ?? 0,
        color: ferrari?.customization.primaryColor ?? '',
      };
    });
    expect(persisted.hasFerrari).toBe(true);
    expect(persisted.engineLvl).toBe(1);
    expect(persisted.color.toLowerCase()).toBe('#eab308');

    // Assert zero console/page errors throughout entire session!
    expect(errors).toEqual([]);
  });

  test('tablet touch mode controls (on-foot joystick + driving pedals) and rich action elements', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`PAGEERROR: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`CONSOLE_ERROR: ${msg.text()}`);
    });

    await page.setViewportSize({ width: 1180, height: 820 }); // Landscape iPad / Tablet viewport!
    await page.goto('/');
    await page.waitForSelector('[data-testid="toggle-tablet-mode-btn"]');

    // Enable Tablet Touch Mode -> On-foot virtual joystick should appear
    await page.getByTestId('toggle-tablet-mode-btn').click();
    await page.waitForSelector('[data-testid="touch-onfoot-controls"]');
    await page.waitForSelector('[data-testid="touch-joystick"]');

    // Enter car via on-foot tablet DRIVE button (or __DEROB__) -> Driving touch pedals appear!
    await page.evaluate(() => {
      const h = (window as unknown as { __DEROB__: { enterVehicle: () => void; teleport: (p: { x: number; y: number; z: number }, h: number) => void } }).__DEROB__;
      h.enterVehicle();
      h.teleport({ x: 0, y: 0.5, z: 32 }, 0); // Looking straight down rich Downtown Blvd toward Cash Ring, Stunt Ramp, Speed Trap & Drawbridge!
    });
    await page.waitForSelector('[data-testid="touch-driving-controls"]');
    await page.waitForSelector('[data-testid="touch-gas"]');
    await page.waitForSelector('[data-testid="touch-nitro"]');

    // Hold Tablet GAS + NITRO pedals with pointer events to blast straight through Golden Cash Ring & Stunt Ramp!
    const gasBox = await page.getByTestId('touch-gas').boundingBox();
    expect(gasBox).not.toBeNull();
    await page.mouse.move(gasBox!.x + gasBox!.width / 2, gasBox!.y + gasBox!.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(2200);

    const speedViaTouch = await page.evaluate(
      () => (window as unknown as { __DEROB__: DerobHandle }).__DEROB__.telemetry.speedMph,
    );
    expect(speedViaTouch).toBeGreaterThan(25);
    await page.screenshot({ path: 'test-results/07-tablet-driving-action.png' });
    await page.mouse.up();

    expect(errors).toEqual([]);
  });

  test('Brookhaven RP two-in-one: Avatar Editor, Backpack C4 Bank Vault Heist, Emotes & House Fire Extinguisher', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`PAGEERROR: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`CONSOLE_ERROR: ${msg.text()}`);
    });

    await page.goto('/');
    await page.waitForSelector('[data-testid="dock-brookhaven_rp"]');

    // 1. Open Brookhaven RP Studio: customize RP Name, Crown hat, equip C4 Bomb & Dance emote
    await page.getByTestId('dock-brookhaven_rp').click();
    await page.waitForSelector('[data-testid="brookhaven-rp-modal"]');
    await page.getByTestId('rp-name-input').fill('KingBacon');
    await page.getByTestId('rp-hat-crown').click();
    await page.getByTestId('bh-tab-backpack').click();
    await page.getByTestId('tool-c4').click();
    await page.getByTestId('bh-tab-emotes').click();
    await page.getByTestId('emote-dance').click();
    await page.waitForTimeout(700);
    await page.screenshot({ path: 'test-results/08-brookhaven-rp-studio.png' });
    await page.getByTestId('close-modal-btn').click();

    // 2. Teleport inside Brookhaven Bank & blow open Vault with C4 tool, then grab Gold Loot (+$35,000)!
    const cashBefore = await page.evaluate(
      () => (window as unknown as { __DEROB__: DerobHandle }).__DEROB__.store.getState().cash,
    );
    await page.evaluate(() => {
      const h = (window as unknown as { __DEROB__: { teleport: (p: { x: number; y: number; z: number }, r: number) => void } }).__DEROB__;
      h.teleport({ x: -72, y: 0.5, z: 17 }, Math.PI);
    });
    await page.waitForSelector('[data-testid="use-tool-btn"]');
    await page.getByTestId('use-tool-btn').click(); // Detonate C4 on Bank Vault!
    await page.waitForTimeout(400);

    // Step inside vault & collect gold loot with [E]
    await page.evaluate(() => {
      const h = (window as unknown as { __DEROB__: { teleport: (p: { x: number; y: number; z: number }, r: number) => void } }).__DEROB__;
      h.teleport({ x: -72, y: 0.5, z: 11 }, Math.PI);
    });
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(400);

    const cashAfterHeist = await page.evaluate(
      () => (window as unknown as { __DEROB__: DerobHandle }).__DEROB__.store.getState().cash,
    );
    expect(cashAfterHeist).toBeGreaterThanOrEqual(cashBefore + 35000);

    // 3. Brookhaven House Fire Disaster + Fire Extinguisher Hero Rescue (+$5,000)!
    await page.getByTestId('dock-houses').click();
    await page.waitForSelector('[data-testid="houses-modal"]');
    await page.getByTestId('bh-toggle-fire-btn').click();
    await page.getByTestId('teleport-bh-home-btn').click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'test-results/09-brookhaven-house-fire.png' });

    // Equip Fire Extinguisher & spray to put out the fire!
    await page.getByTestId('dock-brookhaven_rp').click();
    await page.getByTestId('bh-tab-backpack').click();
    await page.getByTestId('tool-extinguisher').click();
    await page.getByTestId('close-modal-btn').click();
    await page.getByTestId('use-tool-btn').click();
    await page.waitForTimeout(400);

    const cashAfterFire = await page.evaluate(
      () => (window as unknown as { __DEROB__: DerobHandle }).__DEROB__.store.getState().cash,
    );
    expect(cashAfterFire).toBeGreaterThanOrEqual(cashAfterHeist + 5000);

    // 4. Verify Upside-Down Car Physics Guard (roof stays above ground!) & One-Tap Flip Upright Button!
    await page.evaluate(() => {
      const h = (window as unknown as {
        __DEROB__: {
          enterVehicle: () => void;
          engine: {
            activeVehiclePhysics: {
              chassisBody: {
                setRotation: (q: { x: number; y: number; z: number; w: number }, wake: boolean) => void;
                setTranslation: (v: { x: number; y: number; z: number }, wake: boolean) => void;
              };
            };
          };
        };
      }).__DEROB__;
      h.enterVehicle();
      h.engine.activeVehiclePhysics.chassisBody.setTranslation({ x: 0, y: 0.2, z: 270 }, true);
      h.engine.activeVehiclePhysics.chassisBody.setRotation({ x: 0, y: 0, z: 1, w: 0 }, true);
    });
    await page.waitForSelector('[data-testid="flip-car-btn"]');
    const upsideDownY = await page.evaluate(
      () => (window as unknown as { __DEROB__: { telemetry: { vehiclePos: { y: number } } } }).__DEROB__.telemetry.vehiclePos.y,
    );
    expect(upsideDownY).toBeGreaterThan(0.85);
    await page.getByTestId('flip-car-btn').click();
    await page.waitForTimeout(450);

    // Capture Dutch landscape showcase: Amsterdam stepped-gable canal houses, Herengracht canal, Leiden Windmills & Erasmusbrug ahead!
    await page.screenshot({ path: 'test-results/10-dutch-canals-windmills.png' });

    const recovered = await page.evaluate(() => {
      const h = (window as unknown as {
        __DEROB__: {
          telemetry: { isUpsideDown: boolean; vehiclePos: { y: number } };
        };
      }).__DEROB__;
      return {
        isUpsideDown: h.telemetry.isUpsideDown,
        y: h.telemetry.vehiclePos.y,
      };
    });
    expect(recovered.isUpsideDown).toBe(false);
    expect(recovered.y).toBeGreaterThan(0.35);

    // Verify Euros (€) and Russian Metric (КМ/Ч) are rendered cleanly on HUD!
    const cashText = await page.getByTestId('cash-display').innerText();
    expect(cashText).toContain('€');
    const speedoText = await page.getByTestId('speedometer-cluster').innerText();
    expect(speedoText).toContain('КМ/Ч');

    // 5. Exit car, walk up to parked Bavaria S400 Sports Sedan on Maple Drive (-14, 16) & press [F] to drive IT!
    await page.keyboard.press('KeyF'); // exit current car
    await page.evaluate(() => {
      const h = (window as unknown as { __DEROB__: { teleport: (p: { x: number; y: number; z: number }, r: number) => void } }).__DEROB__;
      h.teleport({ x: -12, y: 0.5, z: 16 }, -Math.PI / 2);
    });
    await page.waitForTimeout(200);
    await page.keyboard.press('KeyF'); // enter parked street car!
    await page.waitForTimeout(400);

    const switchedSpec = await page.evaluate(
      () => (window as unknown as { __DEROB__: DerobHandle }).__DEROB__.telemetry.activeVehicleSpecId,
    );
    expect(switchedSpec).toBe('bavaria-m4-sedan');

    expect(errors).toEqual([]);
  });

  test('solid wall collision physics: walking avatar, dynamic bank vault door & high-speed driving impact', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`PAGEERROR: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`CONSOLE_ERROR: ${msg.text()}`);
    });

    await page.goto('/');
    await page.waitForSelector('[data-testid="cash-display"]');
    await page.waitForTimeout(800);

    // 1. On-foot solid wall collision: walk straight into Dealership back wall (south face at z = -80.8)
    await page.evaluate(() => {
      const h = (window as unknown as { __DEROB__: { teleport: (p: { x: number; y: number; z: number }, r: number) => void } }).__DEROB__;
      h.teleport({ x: 0, y: 0.05, z: -78.2 }, Math.PI);
    });
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(1000);
    await page.keyboard.up('KeyW');

    const walkBlockedZ = await page.evaluate(
      () => (window as unknown as { __DEROB__: DerobHandle }).__DEROB__.telemetry.playerPos.z,
    );
    expect(walkBlockedZ).toBeGreaterThan(-81.2); // Stopped cleanly by solid wall (would be ~-85 without physics)
    expect(walkBlockedZ).toBeLessThan(-79.0); // Actually moved forward up against the wall

    // 2. Dynamic Bank Vault door: solid when closed (south face z = 14.9), walkable after C4 blows it open!
    await page.evaluate(() => {
      const h = (window as unknown as { __DEROB__: { teleport: (p: { x: number; y: number; z: number }, r: number) => void } }).__DEROB__;
      h.teleport({ x: -72, y: 0.05, z: 16.5 }, Math.PI);
    });
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(900);
    await page.keyboard.up('KeyW');

    const closedVaultZ = await page.evaluate(
      () => (window as unknown as { __DEROB__: DerobHandle }).__DEROB__.telemetry.playerPos.z,
    );
    expect(closedVaultZ).toBeGreaterThan(14.7); // Blocked by steel vault door

    // Open vault door via C4 -> now walk right through into the vault!
    await page.getByTestId('dock-brookhaven_rp').click();
    await page.waitForSelector('[data-testid="brookhaven-rp-modal"]');
    await page.getByTestId('bh-tab-backpack').click();
    await page.getByTestId('tool-c4').click();
    await page.getByTestId('close-modal-btn').click();
    await page.getByTestId('use-tool-btn').click();
    await page.waitForTimeout(250);

    await page.keyboard.down('KeyW');
    await page.waitForTimeout(950);
    await page.keyboard.up('KeyW');

    const openVaultZ = await page.evaluate(
      () => (window as unknown as { __DEROB__: DerobHandle }).__DEROB__.telemetry.playerPos.z,
    );
    expect(openVaultZ).toBeLessThan(13.8); // Passed cleanly through opened vault doorway!

    // 3. Driving solid wall collision: accelerate straight into Downtown skyscraper at (-95, -90), south face z = -71
    await page.evaluate(() => {
      const h = (window as unknown as {
        __DEROB__: {
          enterVehicle: () => void;
          teleport: (p: { x: number; y: number; z: number }, r: number) => void;
        };
      }).__DEROB__;
      h.enterVehicle();
      h.teleport({ x: -95, y: 0.6, z: -56 }, Math.PI);
    });
    await page.keyboard.down('KeyW');
    await page.keyboard.down('ShiftLeft');
    await page.waitForTimeout(2100);
    await page.keyboard.up('ShiftLeft');
    await page.keyboard.up('KeyW');

    const carImpact = await page.evaluate(() => {
      const h = (window as unknown as {
        __DEROB__: { telemetry: { vehiclePos: { x: number; y: number; z: number }; speedKmh: number } };
      }).__DEROB__;
      return h.telemetry.vehiclePos;
    });
    expect(carImpact.z).toBeLessThan(-64); // Car accelerated toward tower
    expect(carImpact.z).toBeGreaterThan(-73.5); // Car stopped/bounced outside building wall (did NOT pass through z = -71!)
    expect(carImpact.y).toBeGreaterThan(0.25); // Car stayed cleanly above ground

    // 4. Hard braking stability test: accelerate fast on straight road then slam brakes -> must NOT flip upside down!
    await page.evaluate(() => {
      const h = (window as unknown as { __DEROB__: { teleport: (p: { x: number; y: number; z: number }, r: number) => void } }).__DEROB__;
      h.teleport({ x: 0, y: 0.6, z: 40 }, 0);
    });
    await page.keyboard.down('KeyW');
    await page.keyboard.down('ShiftLeft');
    await page.waitForTimeout(1600);
    await page.keyboard.up('ShiftLeft');
    await page.keyboard.up('KeyW');
    await page.keyboard.down('KeyS');
    await page.waitForTimeout(1400);
    await page.keyboard.up('KeyS');

    const brakeCheck = await page.evaluate(() => {
      const h = (window as unknown as { __DEROB__: { telemetry: { isUpsideDown: boolean; vehiclePos: { y: number } } } }).__DEROB__;
      return { isUpsideDown: h.telemetry.isUpsideDown, y: h.telemetry.vehiclePos.y };
    });
    expect(brakeCheck.isUpsideDown).toBe(false);
    expect(brakeCheck.y).toBeGreaterThan(0.35);

    // 5. One-click Home Teleport button + Openable Front Door + Multi-room Home Interior!
    await page.getByTestId('quick-home-btn').click();
    await page.waitForTimeout(350);
    // Walk up to closed front door (z = 117)
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(600);
    await page.keyboard.up('KeyW');
    const beforeDoorZ = await page.evaluate(
      () => (window as unknown as { __DEROB__: DerobHandle }).__DEROB__.telemetry.playerPos.z,
    );
    expect(beforeDoorZ).toBeGreaterThan(116.8); // Closed front door blocks entry

    // Open front door with [E] & walk straight inside into the colorful 2-floor interior!
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(350);
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(650);
    await page.keyboard.up('KeyW');
    const insideHome = await page.evaluate(() => {
      const h = (window as unknown as {
        __DEROB__: DerobHandle & { engine: { camera: { position: { x: number; y: number; z: number } } } };
      }).__DEROB__;
      return {
        playerZ: h.telemetry.playerPos.z,
        camZ: h.engine.camera.position.z,
        camY: h.engine.camera.position.y,
      };
    });
    expect(insideHome.playerZ).toBeLessThan(115.2); // Walked cleanly inside the home!
    await page.screenshot({ path: 'test-results/11-russian-home-interior.png' });

    // Close front door or stand inside back bedroom & verify indoor camera raycast keeps camera INSIDE the room!
    await page.evaluate(() => {
      const h = (window as unknown as { __DEROB__: { teleport: (p: { x: number; y: number; z: number }, r: number) => void } }).__DEROB__;
      // Stand inside Bedroom 1 facing back wall (-Z) so camera behind player is pushed against closed door / partition wall at z = 108
      h.teleport({ x: 47.5, y: 0.3, z: 105.8 }, Math.PI);
    });
    await page.waitForTimeout(450);
    const bedroomCam = await page.evaluate(() => {
      const h = (window as unknown as {
        __DEROB__: { engine: { camera: { position: { x: number; y: number; z: number } } } };
      }).__DEROB__;
      return { z: h.engine.camera.position.z, y: h.engine.camera.position.y };
    });
    expect(bedroomCam.z).toBeLessThan(108.1); // Camera stayed cleanly INSIDE Bedroom 1 (did NOT clip past partition wall z=108)!
    expect(bedroomCam.y).toBeLessThan(4.8);   // Camera stayed cleanly below Floor 2 ceiling!

    // Walk up the wooden staircase onto Floor 2 (y >= 4.8m)!
    await page.evaluate(() => {
      const h = (window as unknown as { __DEROB__: { teleport: (p: { x: number; y: number; z: number }, r: number) => void } }).__DEROB__;
      h.teleport({ x: 42 + 10.45, y: 0.3, z: 108 + 7.7 }, Math.PI);
    });
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(1050);
    await page.keyboard.up('KeyW');
    const upstairsY = await page.evaluate(
      () => (window as unknown as { __DEROB__: DerobHandle }).__DEROB__.telemetry.playerPos.y,
    );
    expect(upstairsY).toBeGreaterThan(4.5); // Walked smoothly up to Floor 2!
    // Verify the top stair landing opens cleanly into Floor 2 hallway (can walk -X past stairwell railing)
    await page.evaluate(() => {
      const h = (window as unknown as { __DEROB__: { teleport: (p: { x: number; y: number; z: number }, r: number) => void } }).__DEROB__;
      h.teleport({ x: 42 + 10.2, y: 5.1, z: 108 + 1.0 }, -Math.PI / 2);
    });
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(450);
    await page.keyboard.up('KeyW');
    const landedHallX = await page.evaluate(
      () => (window as unknown as { __DEROB__: DerobHandle }).__DEROB__.telemetry.playerPos.x,
    );
    expect(landedHallX).toBeLessThan(50.8); // Walked straight from top of stairs into Floor 2 hall!

    await page.evaluate(() => {
      const h = (window as unknown as { __DEROB__: { teleport: (p: { x: number; y: number; z: number }, r: number) => void } }).__DEROB__;
      h.teleport({ x: 42, y: 5.1, z: 108 + 4.5 }, Math.PI);
    });
    await page.waitForTimeout(400);
    await page.screenshot({ path: 'test-results/12-home-second-floor.png' });

    // Capture exterior view of the 2-story home & normal pitched roof
    await page.evaluate(() => {
      const h = (window as unknown as { __DEROB__: { teleport: (p: { x: number; y: number; z: number }, r: number) => void } }).__DEROB__;
      h.teleport({ x: 42, y: 0.05, z: 108 + 26 }, Math.PI);
    });
    await page.waitForTimeout(400);
    await page.screenshot({ path: 'test-results/15-home-exterior-roof.png' });

    // 6. Verify Street Cats exist, pet a street cat (+€250), AND cat rides with player in the car!
    const cashBeforeCat = await page.evaluate(
      () => (window as unknown as { __DEROB__: DerobHandle }).__DEROB__.store.getState().cash,
    );
    const catCount = await page.evaluate(() => {
      const h = (window as unknown as {
        __DEROB__: {
          teleport: (p: { x: number; y: number; z: number }, r: number) => void;
          engine: { cats: { cats: { pos: { x: number; y: number; z: number } }[] } };
        };
      }).__DEROB__;
      const c0 = h.engine.cats.cats[0];
      h.teleport({ x: c0.pos.x, y: 0.05, z: c0.pos.z + 1.5 }, Math.PI);
      return h.engine.cats.cats.length;
    });
    expect(catCount).toBeGreaterThanOrEqual(16);
    await page.waitForTimeout(200);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(250);
    const cashAfterCat = await page.evaluate(
      () => (window as unknown as { __DEROB__: DerobHandle }).__DEROB__.store.getState().cash,
    );
    expect(cashAfterCat).toBeGreaterThanOrEqual(cashBeforeCat + 250);
    await page.screenshot({ path: 'test-results/13-street-cat-petted.png' });

    // Enter vehicle & drive away — verify the petted cat stays riding WITH the player in the car!
    await page.evaluate(() => {
      const h = (window as unknown as { __DEROB__: { enterVehicle: () => void; teleport: (p: { x: number; y: number; z: number }, r: number) => void } }).__DEROB__;
      h.enterVehicle();
      h.teleport({ x: 0, y: 0.6, z: 50 }, 0);
    });
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(1400);
    await page.keyboard.up('KeyW');

    const catInCar = await page.evaluate(() => {
      const h = (window as unknown as {
        __DEROB__: {
          telemetry: { vehiclePos: { x: number; y: number; z: number } };
          engine: {
            cats: {
              getFollowingCat: () => {
                followingPlayer: boolean;
                ridingInVehicle: boolean;
                pos: { x: number; y: number; z: number };
              } | null;
            };
          };
        };
      }).__DEROB__;
      const cat = h.engine.cats.getFollowingCat();
      const vp = h.telemetry.vehiclePos;
      return {
        hasCat: Boolean(cat),
        following: Boolean(cat?.followingPlayer),
        riding: Boolean(cat?.ridingInVehicle),
        distToCar: cat ? Math.hypot(cat.pos.x - vp.x, cat.pos.z - vp.z) : 999,
      };
    });
    expect(catInCar.hasCat).toBe(true);
    expect(catInCar.following).toBe(true);
    expect(catInCar.riding).toBe(true);
    expect(catInCar.distToCar).toBeLessThan(2.5);
    await page.screenshot({ path: 'test-results/14-cat-in-car.png' });

    // Exit car & verify cat hops out right next to the player and keeps following!
    await page.keyboard.press('KeyF');
    await page.waitForTimeout(300);
    const catAfterExit = await page.evaluate(() => {
      const h = (window as unknown as {
        __DEROB__: {
          telemetry: { playerPos: { x: number; y: number; z: number } };
          engine: {
            cats: {
              getFollowingCat: () => {
                followingPlayer: boolean;
                ridingInVehicle: boolean;
                pos: { x: number; y: number; z: number };
              } | null;
            };
          };
        };
      }).__DEROB__;
      const cat = h.engine.cats.getFollowingCat();
      const pp = h.telemetry.playerPos;
      return {
        following: Boolean(cat?.followingPlayer),
        riding: Boolean(cat?.ridingInVehicle),
        distToPlayer: cat ? Math.hypot(cat.pos.x - pp.x, cat.pos.z - pp.z) : 999,
      };
    });
    expect(catAfterExit.following).toBe(true);
    expect(catAfterExit.riding).toBe(false);
    expect(catAfterExit.distToPlayer).toBeLessThan(4.5);

    // 7. Put away car (Убрать машину), verify only chosen car can be spawned & parked next to house, AND choose a new house!
    await page.getByTestId('despawn-car-btn').click();
    await page.waitForTimeout(200);
    await page.waitForSelector('[data-testid="open-garage-car-btn"]');
    const afterDespawn = await page.evaluate(() => {
      const h = (window as unknown as {
        __DEROB__: { telemetry: { hasActiveVehicle: boolean; activeVehicleSpecId: string | null } };
      }).__DEROB__;
      return { has: h.telemetry.hasActiveVehicle, spec: h.telemetry.activeVehicleSpecId };
    });
    expect(afterDespawn.has).toBe(false);
    expect(afterDespawn.spec).toBeNull();

    // Open Garage via "Выбрать машину" and park ONLY the chosen car right next to our home!
    await page.getByTestId('open-garage-car-btn').click();
    await page.waitForSelector('[data-testid="garage-modal"]');
    await page.getByTestId('park-home-wayfort-civic-rs').click();
    await page.waitForTimeout(300);

    // Open House Picker via top-bar "Выбрать дом", choose Dutch Canal House (Домик у канала) & view it!
    await page.getByTestId('quick-choose-house-btn').click();
    await page.waitForSelector('[data-testid="houses-modal"]');
    await page.getByTestId('bh-house-style-canal_townhouse').click();
    await page.getByTestId('close-modal-btn').click();
    await page.evaluate(() => {
      const h = (window as unknown as { __DEROB__: { teleport: (p: { x: number; y: number; z: number }, r: number) => void } }).__DEROB__;
      h.teleport({ x: 48, y: 0.05, z: 136 }, Math.PI);
    });
    await page.waitForTimeout(450);

    const parkedCheck = await page.evaluate(() => {
      const h = (window as unknown as {
        __DEROB__: {
          telemetry: { hasActiveVehicle: boolean; vehiclePos: { x: number; y: number; z: number } };
          store: { getState: () => { brookhavenHome: { style: string } } };
        };
      }).__DEROB__;
      return {
        hasCar: h.telemetry.hasActiveVehicle,
        carPos: h.telemetry.vehiclePos,
        houseStyle: h.store.getState().brookhavenHome.style,
      };
    });
    expect(parkedCheck.hasCar).toBe(true);
    expect(parkedCheck.houseStyle).toBe('canal_townhouse');
    expect(Math.hypot(parkedCheck.carPos.x - 57.2, parkedCheck.carPos.z - 118.2)).toBeLessThan(4.0);
    await page.screenshot({ path: 'test-results/16-chosen-house-and-driveway-car.png' });

    // 8. Pet a SECOND cat -> verify BOTH cats follow together & ride together, then tell 1 cat "Не ходи"!
    await page.evaluate(() => {
      const h = (window as unknown as {
        __DEROB__: {
          teleport: (p: { x: number; y: number; z: number }, r: number) => void;
          engine: { cats: { cats: { pos: { x: number; y: number; z: number } }[] } };
        };
      }).__DEROB__;
      const c1 = h.engine.cats.cats[1];
      h.teleport({ x: c1.pos.x, y: 0.05, z: c1.pos.z + 1.5 }, Math.PI);
    });
    await page.waitForTimeout(200);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(250);

    const twoCatsCount = await page.evaluate(() => {
      const h = (window as unknown as {
        __DEROB__: { engine: { cats: { getFollowingCats: () => unknown[] } } };
      }).__DEROB__;
      return h.engine.cats.getFollowingCats().length;
    });
    expect(twoCatsCount).toBe(2);
    await page.waitForSelector('[data-testid="following-cats-bar"]');
    await page.waitForSelector('[data-testid="unfollow-all-cats-btn"]');

    // Dismiss the second cat via HUD "Не ходи ×" button -> 1 cat remains following!
    await page.getByTestId('unfollow-cat-cat-1').click();
    await page.waitForTimeout(200);
    const afterDismissCount = await page.evaluate(() => {
      const h = (window as unknown as {
        __DEROB__: { engine: { cats: { getFollowingCats: () => unknown[] } } };
      }).__DEROB__;
      return h.engine.cats.getFollowingCats().length;
    });
    expect(afterDismissCount).toBe(1);

    // 9. Ride Dutch Bicycle from Garage & visually check rider + pedaling pose!
    await page.getByTestId('dock-garage').click();
    await page.waitForSelector('[data-testid="garage-modal"]');
    await page.getByTestId('spawn-vehicle-amsterdam-city-bike').click();
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      const h = (window as unknown as { __DEROB__: { teleport: (p: { x: number; y: number; z: number }, r: number) => void } }).__DEROB__;
      h.teleport({ x: 0, y: 0.6, z: 45 }, 0);
    });
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(900);
    await page.keyboard.up('KeyW');
    await page.screenshot({ path: 'test-results/17-bicycle-riding.png' });

    // 10. Ride Motorcycle (apex-moto-rr) & visually inspect seated pose (must NOT sink into motorcycle!)
    await page.keyboard.press('KeyF'); // exit bicycle
    await page.evaluate(() => {
      const h = (window as unknown as { __DEROB__: { teleport: (p: { x: number; y: number; z: number }, r: number) => void } }).__DEROB__;
      h.teleport({ x: 42, y: 0.05, z: -29 }, Math.PI);
    });
    await page.waitForTimeout(250);
    await page.keyboard.press('KeyF'); // hop onto parked Apex Moto RR!
    await page.waitForTimeout(800);
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(700);
    await page.keyboard.up('KeyW');
    await page.screenshot({ path: 'test-results/18-motorcycle-riding.png' });

    // 11. Visit Café, open Café Menu with [E], drink Soda & hold Burger!
    await page.keyboard.press('KeyF'); // exit motorcycle
    await page.evaluate(() => {
      const h = (window as unknown as { __DEROB__: { engine: { teleportToCafe: () => void } } }).__DEROB__;
      h.engine.teleportToCafe();
    });
    await page.waitForTimeout(350);
    await page.keyboard.press('KeyE'); // open Café menu inside the Café!
    await page.waitForSelector('[data-testid="cafe-modal"]');
    await page.getByTestId('cafe-consume-soda').click();
    await page.waitForTimeout(300);
    const equippedDrink = await page.evaluate(
      () => (window as unknown as { __DEROB__: { store: { getState: () => { equippedTool: string } } } }).__DEROB__.store.getState().equippedTool,
    );
    expect(equippedDrink).toBe('soda');
    await page.screenshot({ path: 'test-results/19-cafe-drink-and-food.png' });

    // Verify Daily Rewards section is removed from Quests modal
    await page.getByTestId('dock-quests').click();
    await page.waitForSelector('[data-testid="quests-modal"]');
    await expect(page.locator('[data-testid="claim-daily-btn"]')).toHaveCount(0);
    await page.getByTestId('close-modal-btn').click();

    expect(errors).toEqual([]);
  });
});
