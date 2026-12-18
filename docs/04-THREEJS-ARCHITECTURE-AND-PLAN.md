# 04 — Three.js Technical Architecture & Phased Implementation Plan

This document defines how we build **Driving Empire Web** in **Three.js + TypeScript**, matching the mechanics in [`01-GAME-MECHANICS.md`](./01-GAME-MECHANICS.md), the map & UI in [`02-WORLD-MAP-AND-UI.md`](./02-WORLD-MAP-AND-UI.md), and the 3D assets in [`03-ASSET-REFERENCES.md`](./03-ASSET-REFERENCES.md), verified end-to-end with **Playwright** (and optional macOS WebView).

---

## 1. Tech Stack

| Layer | Choice | Rationale |
| --- | --- | --- |
| **Build & Bundler** | **Vite + TypeScript** | Instant HMR, fast ESM bundling, clean asset pipeline (`public/assets/`). |
| **3D Engine** | **Three.js** (`three` + `GLTFLoader` + `DRACOLoader` + `RGBELoader`) | Full control over WebGL2 renderer, ACES Filmic tone mapping, PMREM HDRI reflections, `MeshPhysicalMaterial` clearcoat car paint, instancing, shadows, and post-processing. |
| **Physics Engine** | **Rapier3D** (`@dimforge/rapier3d-compat`) | Rust/WASM rigid-body engine with built-in **`DynamicRayCastVehicleController`** (suspension raycasts, tire grip, anti-roll, wheel telemetry) + fast kinematic character controller for the on-foot avatar + trimesh/heightfield terrain collisions. |
| **UI Layer** | **React 19 + Tailwind CSS + Lucide Icons** (or Zustand store bridge) | Enables crisp, studio-grade Driving Empire HUD, SVG speedometer, interactive Canvas minimap, Dealership turntable UI, and live Garage Customization Studio without fighting raw DOM strings. Game loop runs in Three.js outside React's render tree (`requestAnimationFrame`), publishing throttled telemetry (~20–30 Hz) to HUD via lightweight store/refs so React never drops 3D frame rate! |
| **State & Persistence** | **Zustand + `localStorage`** | Clean reactive state for Cash, Owned Vehicles, Upgrades/Visual Tunes, Houses, Quests, Daily Streak, Race Records, License Tier, Settings, and Redeemed Codes. |
| **Audio** | **Web Audio API** (`SoundEngine`) | Zero-latency RPM-coupled engine synthesizer, turbo/supercharger whine, nitro burn, tire screech, blinkers, horn, police siren, UI & checkpoint chimes. |
| **E2E & Visual QA** | **Playwright (`@playwright/test`)** + optional **macOS WKWebView smoke harness** | Automated WebGL testing in Chromium (already cached on host at `~/Library/Caches/ms-playwright`), plus visual screenshot inspection of every HUD screen, garage, dealership, avatar, and race state. |

---

## 2. Project Directory Architecture

```text
derob/
├── docs/                                # All Driving Empire specs & references (this folder)
│   ├── README.md
│   ├── 01-GAME-MECHANICS.md
│   ├── 02-WORLD-MAP-AND-UI.md
│   ├── 03-ASSET-REFERENCES.md
│   ├── 04-THREEJS-ARCHITECTURE-AND-PLAN.md
│   └── assets/player-avatar-reference.png
├── public/
│   └── assets/
│       ├── models/vehicles/             # Downloaded CC0/CC-BY GLBs (ferrari.glb, Kenney/Quaternius cars, boats)
│       ├── models/world/                # Kenney City/Roads/Suburban/Nature/Racing GLBs
│       ├── textures/                    # Poly Haven CC0 asphalt, concrete, sand, grass
│       └── hdri/                        # Poly Haven CC0 sky & garage studio .hdr maps
├── scripts/
│   └── fetch-assets.mjs                 # Reproducible asset downloader + license manifest verifier
├── src/
│   ├── main.tsx                         # App entry
│   ├── App.tsx                          # Canvas mount + HUD / Modal overlays
│   ├── engine/
│   │   ├── GameEngine.ts                # Core Three.js + Rapier3D loop, fixed physics step (60Hz)
│   │   ├── AssetManager.ts              # Cached GLTF/Draco/HDRI/Texture loader + procedural fallback
│   │   ├── InputManager.ts              # Keyboard + mouse orbit + touch controls + rebindable map
│   │   ├── CameraController.ts          # Orbit, Chase (near/far), Hood, Cockpit, Turntable, Garage, Photo modes
│   │   └── LightingSystem.ts            # Dynamic Day/Night cycle, HDRI PMREM, shadows, streetlamps
│   ├── physics/
│   │   ├── PhysicsWorld.ts              # Rapier3D WASM init, collision groups, raycasts
│   │   ├── VehiclePhysics.ts            # DynamicRayCastVehicleController + drivetrain (FWD/RWD/AWD),
│   │   │                                # Auto/Manual gearbox, drift assist, nitro thrust, stance & upgrades
│   │   ├── BoatPhysics.ts               # Water buoyancy + thrust/rudder for Boats Dealership
│   │   └── CharacterPhysics.ts          # On-foot capsule controller, walk/sprint/jump & ground checks
│   ├── entities/
│   │   ├── PlayerAvatar.ts              # Articulated Roblox "Bacon Hair" 3D character matching reference PNG
│   │   ├── VehicleEntity.ts             # GLB assembly, PBR paint/finish/wrap, rims/calipers, spoiler,
│   │   │                                # headlights/blinkers/underglow, license plate, doors, particles
│   │   ├── TrafficManager.ts            # Pooled AI ambient traffic along road splines
│   │   └── AIRacer.ts                   # Waypoint spline-following AI racers + rubber-banding & ghosts
│   ├── world/
│   │   ├── WayfortMap.ts                # 3.2km × 3.2km terrain, coastal water, road network graph
│   │   ├── DistrictsBuilder.ts          # Downtown, Dealerships, Garages, Circuit, Drag Strip,
│   │   │                                # Drawbridge, Pier/Marina, Mountain Observatory, Suburbs, Airport
│   │   ├── InstancedProps.ts            # InstancedMesh trees, palms, streetlights, barriers, buildings
│   │   └── InteractiveZones.ts          # Dealership entrances, garage bays, race portals, ATMs, house plots
│   ├── gameplay/
│   │   ├── EconomySystem.ts             # Cash-per-mile odometer ticks, clean streak, daily rewards, codes
│   │   ├── RaceManager.ts               # 6 permanent races, countdown, checkpoints, lap splits, podium
│   │   ├── QuestSystem.ts               # Rotating daily quests, driving milestones, license tiers
│   │   ├── JobSystem.ts                 # Citizen, Police (radar/siren/pursuits), Outlaw (ATM heist/hideout)
│   │   └── HouseSystem.ts               # Residential properties, spawn-at-home, multi-car display driveways
│   ├── data/
│   │   ├── vehicles.ts                  # 20+ vehicles catalog (classes, stats, prices, GLB paths, limiteds)
│   │   ├── upgrades.ts                  # Performance upgrade tiers, tuning kits, rims, wraps, spoilers
│   │   ├── races.ts                     # Checkpoint splines, laps, payout tables for all 6 races
│   │   ├── houses.ts                    # Purchasable houses, coordinates, garage capacities
│   │   └── codes.ts                     # Redeemable promo codes
│   ├── audio/
│   │   └── SoundEngine.ts               # Procedural Web Audio engine synth, turbo, nitro, drift, UI, sirens
│   ├── store/
│   │   ├── useGameStore.ts              # Persistent player profile & game UI state (Zustand + localStorage)
│   │   └── telemetry.ts                 # High-frequency ref store (speed, RPM, gear, nitro, minimap pose)
│   └── ui/
│       ├── HUD.tsx                      # Root HUD coordinator
│       ├── Speedometer.tsx              # High-DPI SVG radial tachometer + MPH/KMH + gear + nitro + signals
│       ├── Minimap.tsx                  # Live Canvas radar + expandable interactive Wayfort teleport map
│       ├── SideDock.tsx                 # Sleek Driving Empire icon navigation rail
│       ├── DealershipModal.tsx          # 3D Turntable showroom + filter/sort/compare/test-drive/buy
│       ├── GarageModal.tsx              # Vehicle Spawner + Live 3D Customization & Tuning Studio
│       ├── RacesModal.tsx               # Race selector + Live Race HUD + Finish Podium
│       ├── QuestsModal.tsx              # Daily Rewards calendar + Active Quests + License progress
│       ├── JobsModal.tsx                # Team selector (Citizen / Police / Outlaw) + Pursuit/Heist HUD
│       ├── HousesModal.tsx              # Blueprint House Shop + Garage Display Slot Manager
│       └── SettingsModal.tsx            # Graphics, Units, Time of Day, Audio, Keybinds, Promo Codes, Credits
├── tests/
│   ├── e2e/
│   │   ├── boot-and-avatar.spec.ts      # WebGL boot, zero console errors, avatar walk & screenshot
│   │   ├── driving-and-economy.spec.ts  # Spawn car, accelerate, steer, nitro, cash-per-mile & odometer
│   │   ├── dealership-and-garage.spec.ts# Buy car, apply paint/rims/engine upgrade, verify stat & save
│   │   ├── races-and-jobs.spec.ts       # Start race, clear checkpoints, verify HUD + Police/Outlaw flow
│   │   └── ui-visual-audit.spec.ts      # Captures full-viewport PNGs of every screen for visual inspection
│   └── webview/
│       └── macos-webview-smoke.swift    # Optional WKWebView check on macOS (Safari/WebKit engine parity)
└── playwright.config.ts
```

---

## 3. Key Technical Design Decisions

### 3.1 Arcade-Sim Vehicle Feel (Why Driving Empire Feels Great)
Raw realistic physics in browsers often spin out uncontrollably at 200+ MPH. Our `VehiclePhysics.ts` pairs Rapier3D's `DynamicRayCastVehicleController` with carefully tuned arcade-sim assists:
- **Speed-Sensitive Steering**: Max steering angle smoothly tapers from `32°` at low speeds to `6°` at 250 MPH, preventing twitchy highway crashes.
- **Anti-Roll & Downforce**: Applies subtle speed-proportional downward force (`0.5 * rho * Cl * v^2`) and lateral angular damping so supercars stay planted at 280+ MPH while still feeling lively over the Drawbridge jump.
- **Controlled Drift State**: Holding Handbrake (`Space`/`B`) temporarily reduces rear lateral grip (`frictionSlip`) and adds yaw assist so players can hold clean, controllable drifts with tire smoke and skid marks.
- **Auto / Manual Gearbox**: 6–7 realistic gear ratios per car, crisp RPM climb & rev-limiter bounce, and `Shift Up (E)` / `Shift Down (Q)` in Manual mode with slight acceleration bonus for good shifts.
- **Nitro / Boost**: Smooth FOV widen (`60° → 74°`), blue/custom exhaust flame cones, particle trail, turbo roar, and +25–35% longitudinal thrust while tank > 0; auto-recharges after 1.5s cooldown.

### 3.2 Visual Quality & Performance Budgets
To ensure crisp visuals at **60 FPS** in browser WebGL2 (and reliable rendering in headless Playwright):
- **Renderer**: `ACESFilmicToneMapping`, `SRGBColorSpace`, soft PCF shadow map (`2048×2048` cascading around player car so shadows stay razor-sharp everywhere on the 3.2 km map!).
- **Materials**: Real HDRI PMREM reflections + `MeshPhysicalMaterial` clearcoat on vehicles so every car gleams like a showroom supercar.
- **Draw Calls**: Keep `< 180` draw calls via `InstancedMesh` for trees, lampposts, buildings, barriers, and road props, plus distance culling / fog blending.
- **Deterministic Test Hooks (`window.__DEROB__`)**: Expose a clean debug/test handle in dev/test builds so Playwright can inspect live telemetry (position, speed, cash, owned cars, current race checkpoint, FPS, WebGL context health) and test gameplay deterministically without flaky sleeps.

---

## 4. Phased Implementation Roadmap

### Phase 1 — Foundation, Asset Pipeline & Player Avatar
1. Initialize Vite + React + TypeScript + Tailwind + Three.js + Rapier3D + Zustand + Playwright project.
2. Create `scripts/fetch-assets.mjs` to fetch and locally bundle verified CC0/CC-BY `.glb` vehicles (including `ferrari.glb` + Kenney Car Kit / City / Nature / Racing / Watercraft packs) and Poly Haven CC0 HDRI + PBR road/ground textures into `public/assets/`.
3. Build `GameEngine`, `PhysicsWorld`, `LightingSystem` (Day/Night + HDRI), and the articulated **"Bacon Hair" `PlayerAvatar`** matching `docs/assets/player-avatar-reference.png` with walk/sprint/jump animations.

### Phase 2 — Wayfort Open World & Core Driving Physics
4. Construct the **Wayfort 3.2 km × 3.2 km map**: Downtown spawn plaza, Cars Dealership showroom, Customization Garage bays, 4-lane Coastal/Interstate Highway, Circuit Raceway, Drag Strip, Drawbridge & Ridgeline Pier/Marina (with animated water), Mountain Observatory switchbacks, Suburban neighborhood, and Airport Island.
5. Implement `VehiclePhysics` (`DynamicRayCastVehicleController`), `VehicleEntity` (clearcoat paint, separate spinning/steering wheels, headlights/blinkers/brake lights, exhaust flames, underglow, license plate, openable doors, seated avatar), `CameraController` (chase/orbit/hood/cockpit), and `SoundEngine` (Web Audio RPM synth).
6. Implement seamless **Enter/Exit Vehicle (`F`/`E`)** between on-foot avatar and driving.

### Phase 3 — Driving Empire HUD, Economy & Customization Studio
7. Build the polished **Driving Empire HUD**: SVG radial speedometer/tachometer, live Canvas minimap + expandable interactive teleport/GPS map, cash counter with floating `+$` cash-per-mile popups, clean driving streak, left icon dock, and vehicle quick-controls.
8. Build the **Dealership UI** (3D turntable camera, 20+ vehicles across all classes including boats, sorting/filtering, Test Drive, Buy) and **Vehicle Spawner (Garage)**.
9. Build the **Customization & Performance Tuning Studio** (live 3D orbit in garage bay, all 8 performance upgrade categories affecting real physics + all visual mods: paint finishes, wraps, rims, calipers, spoilers, window tint, stance height/camber/offset, underglow, custom license plate, flame color, horn).

### Phase 4 — All 6 Races, Jobs, Houses, Quests & Ambient Traffic
10. Implement **RaceManager** + **AIRacer** + **Ghost Replay** for all 6 permanent races (*Highway, Circuit 2-Lap, Cross Country, Drag, Drawbridge Sprint, Rush Hour*) with 3-2-1-GO launch, glowing checkpoint beams, missed-checkpoint recovery, live splits, and podium rewards.
11. Implement **Quests & Daily Login Rewards**, **Promo Codes**, **Driver Licenses**, **Ambient AI Traffic**, **Jobs/Teams** (*Citizen, Police with siren/radar/pursuits, Outlaw with ATM heists/hideout*), and **Houses & Multi-Car Display Garages**.

### Phase 5 — Playwright & System WebView Verification + Visual Polish
12. Write and run the full **Playwright E2E + Visual Audit suite** (verifying WebGL boot, zero JS/WebGL errors, avatar movement, entering/driving cars, nitro, cash-per-mile, buying & upgrading cars, customization persistence, starting & completing a race, and capturing screenshots of every UI screen to visually verify quality).
13. Run an optional **macOS `WKWebView` / WebKit verification** (via Playwright WebKit or a minimal Swift `WKWebView` harness against the local Vite build) to confirm smooth rendering and input handling in macOS system WebView as well as Chromium.

---

## 5. Verification Plan (Playwright + System WebView)

- **Automated Checks (Playwright Chromium with WebGL)**:
  - Launches Vite dev/preview server via `playwright.config.ts` `webServer`.
  - Runs with hardware/SwiftShader WebGL enabled (`--use-gl=angle`, `--enable-webgl`).
  - Fails immediately on any `pageerror` or `console.error` (including WebGL shader errors or 404 asset loads).
  - Exercises real keyboard inputs (`KeyW`, `KeyA`, `KeyD`, `ShiftLeft`, `KeyF`, `KeyL`, `KeyM`, `KeyE`, `Space`) and asserts physics displacement, speed increase, nitro consumption/recharge, and cash-per-mile increments.
  - Exercises UI flows: Dealership purchase → Garage spawn → Customization paint/rim/engine upgrade → Reload page → verify persistence in `localStorage`.
  - Exercises Race flow: Teleport to Drag/Highway race → countdown → pass checkpoints → verify HUD timer/checkpoint progression.
  - Saves full-resolution screenshots of: Spawn/Avatar, Driving HUD, Dealership 3D Turntable, Customization Studio, Minimap/Full Map, Active Race, and Night Mode — inspected directly to guarantee visual polish.
- **System WebView Check (macOS)**:
  - Runs a lightweight `WKWebView` check (or Playwright WebKit) against the built bundle to confirm Safari/WebKit WebGL2, Web Audio unlock, and CSS backdrop-filter rendering parity.
