# 01 — Roblox Driving Empire: Complete Game Mechanics Specification

This document consolidates deep research into **Roblox Driving Empire** (Wayfort / Voldex) so every core mechanic, loop, control, and progression hook is preserved in the Three.js web implementation.

---

## 1. Core Gameplay Loop

1. **Spawn in Downtown Wayfort** as the player avatar (on foot) near the main **Cars & Motorcycles Dealership**.
2. **Acquire or Spawn a Starter Vehicle** (affordable starter hatchback/sedan or free starter grant + starter cash).
3. **Earn Cash** by:
   - **Driving Miles** (passive per-mile payout scaled by speed, vehicle tier, clean driving streak, and multipliers).
   - **Competing in Races** (Highway, Circuit, Cross Country, Drag, Drawbridge, Rush Hour) against AI opponents & personal ghost times.
   - **Completing Daily Quests, Driving Milestones, Daily Login Streaks, and Promo Codes**.
   - **Role/Job Gameplay** (Security/Police chases & speed-trap bounties; Outlaw ATM heists & getaway drops).
4. **Upgrade & Customize** vehicles inside physical **Customization Garages**, personal **House Garages**, or **Mobile Customization**.
5. **Expand the Collection** across Cars, Motorcycles, Boats, Aircraft, and Houses — showcasing builds at Car Meets and residential garages.

---

## 2. Economy, Cash-per-Mile & Progression

### 2.1 Cash-per-Mile Formula
Driving continuously tracks distance traveled (`miles` / `km` on both vehicle odometer and lifetime stats) and awards cash at regular ticks (e.g., every 0.1 mi or every 2 seconds while moving above minimum speed):

```text
CashEarned = DistanceMiles * BaseRatePerMile * VehicleTierMultiplier * SpeedBonus * CleanStreakBonus * ActiveBoostMultiplier
```

- **Base Rate**: Tuned so starter cars earn ~$350–$600/mile and high-tier hypercars scale up to ~$1,500–$3,000/mile, making both cruising and racing rewarding.
- **Speed Bonus**: Higher sustained cruising speed increases earnings efficiency (rewarding highway runs).
- **Clean Driving Streak**: Driving without hard collisions builds a multiplier (`1.0x` → `1.25x` → `1.5x`). Crashing resets the streak.
- **Boost Multipliers**: Unlockable VIP / 2x Cash events / temporary boost buffs.
- **UI Feedback**: Floating `+ $XXX` cash ticker near the cash counter + odometer accumulation per vehicle.

### 2.2 Daily Rewards, Quests, Licenses & Promo Codes
- **Daily Login Streak (7-Day Cycle)**: Consecutive days award escalating Cash, exclusive Wraps/Rims, and Tuning Kits.
- **Daily & Rotating Quests**: 3 active tasks at a time (e.g., *"Drive 15 miles"*, *"Win 2 Highway Races"*, *"Reach 180 MPH"*, *"Drift for 10 seconds"*, *"Customize a car's rims"*). Instant Claim button with cash + XP/Tuning Kit rewards.
- **Playtime Milestone Rewards**: Free cash/kit drops at 5m, 15m, 30m, 60m session intervals.
- **Driver Licenses / Skill Tiers**: Progression tiers (`Learner` → `Street` → `Pro` → `Hyper` → `Apex`) unlocked via total miles + race podiums, unlocking higher race payout brackets and prestige badges.
- **Promo Codes**: Accessible in **Settings → Codes** (case-sensitive text input). Pre-seeded with fun web codes (e.g., `WAYFORT`, `STARTER50K`, `DRIFTKING`, `TURBO`) granting cash, wraps, or tuning kits.

---

## 3. Player Avatar & On-Foot Mechanics

### 3.1 Avatar Appearance (Matched to Reference)
Based on `docs/assets/player-avatar-reference.png` (classic Roblox "Bacon Hair" avatar):
- **Head**: Pale peach rounded Roblox cylinder head (`#e6d2c3`), classic dot eyes & smile face texture, layered spiky chestnut/auburn "Bacon Hair" (`#7b431c` with `#b36a28` highlights).
- **Torso**: Blocky beveled R15 torso with an open matte-black short-sleeve jacket (`#1b1c20`) over a cerulean blue t-shirt (`#1479b8`) featuring the black motorcycle chest graphic.
- **Arms & Hands**: Black short sleeves, pale forearms, iconic Roblox C-shaped claw hands.
- **Legs & Shoes**: Dark textured charcoal-pine denim jeans (`#1e2624`) and black/white low-top sneakers with white toe caps and ribbed soles.

### 3.2 Avatar Movement & Interactions
- **On-Foot Controls**: `W/A/S/D` walk, `Shift` sprint, `Space` jump, camera-relative movement, smooth articulated limb swing animations (idle breathing, walk, sprint, jump/fall).
- **Entering & Exiting Vehicles**:
  - Proximity prompt (`[E]` or `[F] Drive`) appears when near any owned/spawned vehicle's door.
  - Entering seats the avatar cleanly in the driver's seat (hands positioned on steering wheel, subtle steering wheel turn animation synced to steering input!).
  - Exiting places the avatar safely beside the driver door (collision-checked so they never spawn inside walls).
- **Walkable Hubs**: Avatar can walk through the **Main Dealership showroom** (inspecting cars on pedestals), inside **Customization Garages**, on **Piers/Marinas**, and inside **Owned Houses**.

---

## 4. Controls & Keybinds (Full Driving Empire Parity)

| Action | Primary Key | Alternate / Touch | Notes |
| --- | --- | --- | --- |
| Accelerate | `W` | `↑` / Touch Gas | Analog smoothing for crisp feel |
| Brake / Reverse | `S` | `↓` / Touch Brake | Smooth transition from braking to reverse at 0 mph |
| Steer Left / Right | `A` / `D` | `←` / `→` / Tilt/Buttons | Speed-sensitive steering curve (less twitchy at 200+ mph) |
| Handbrake / Drift | `Space` | `B` | Locks rear wheels, initiates controlled drift + tire smoke/marks |
| Nitro / Boost | `Shift` | `N` / HUD Boost Button | Drains boost gauge, triggers exhaust flames + FOV punch + speed surge; auto-recharges |
| Enter / Exit Vehicle | `F` | `E` (when on foot) | Seamless avatar <-> driver seat transition |
| Headlights Toggle | `L` | `H` (short press / HUD) | Low beams + illuminated taillights & dashboard |
| High Beams | `J` | HUD Lights Drawer | Brighter long-throw beam cone (requires headlights on) |
| Left / Right Turn Signal | `Z` / `C` | HUD Signal Buttons | Blinking amber indicators + audible relay click |
| Hazard Lights | `X` | HUD Signal Buttons | Both blinkers flash simultaneously |
| Horn | `H` | `G` / HUD Horn | Vehicle-class pitch (customizable horn tones) |
| Cruise Control | `Y` | HUD Toggle | Holds current speed until brake/throttle override |
| Auto / Manual Toggle | `M` | Settings / HUD | Switches automatic vs manual gearbox |
| Shift Up / Shift Down | `E` / `Q` | — | Active when Manual mode is enabled |
| Camera Mode / Zoom | `V` / Scroll | Right-Click Drag | Orbit free-cam, chase (near/far), hood/bumper, first-person cockpit |
| Flip / Recover Vehicle | `R` | HUD Recover | Unstucks or flips car upright onto nearest road |
| Open Doors / Hood / Trunk | `T` (radial/panel) | Vehicle Controls UI | Animates doors/hood/trunk on supported models |

---

## 5. Vehicles, Stats & Dealership System

### 5.1 Vehicle Categories & Dealerships
1. **Cars & Motorcycles Dealership (Downtown Wayfort)**:
   - Categories: **Starter / Hatchbacks**, **Sedans & Coupes**, **Muscle**, **JDM / Tuners**, **SUVs & Trucks**, **Sports**, **Supercars**, **Hypercars**, **Service / Police**, **Motorcycles**.
   - **Limited-Edition Vehicles**: Highlighted with badge & unique serial number (`#0042 / 5000`).
2. **Boats Dealership (Ridgeline Marina / Coast)**:
   - Speedboats, Jetskis, Sport Yachts with buoyant water physics & wake trails.
3. **Aircraft Dealership (Wayfort Airport Island)**:
   - Helicopters / Light Planes (Phase 2/3 stretch or simplified arcade flight controller).
4. **Houses Dealership (Residential District)**:
   - Blueprint Shop UI to buy Starter Bungalow, Suburban Villa, Coastal Mansion, or Penthouse Garage.

### 5.2 Vehicle Stats Model
Every vehicle defines base stats (normalized `0–100` UI bars + real physics parameters):
- **Top Speed** (MPH / KMH — e.g., 105 MPH starter → 315 MPH hypercar)
- **Acceleration** (0–60 MPH time in seconds — e.g., 8.5s → 1.9s)
- **Handling** (cornering grip & lateral slip threshold)
- **Braking** (deceleration force & stopping distance)
- **Boost / Nitro** (peak boost thrust, duration, recharge rate)
- **Drivetrain** (`FWD`, `RWD`, `AWD`) — directly affects traction, launch, and drift behavior!
- **Weight / Mass** & **Openable Doors / Bodykit Support** flags.

### 5.3 Dealership UI & Features
- **3D Showroom Turntable** with dynamic HDRI lighting and smooth camera orbit.
- **Filter & Sort**: By Category, Brand/Class, Price (Low→High / High→Low), Top Speed, Acceleration, Handling, Bodykit Support, Owned/Unowned, Search bar.
- **Test Drive**: 60-second temporary spawn outside the dealership before buying.
- **Vehicle Spawner (Garage)**: Instant spawn/despawn anywhere on flat road, favorite/pin cars, view per-car odometer miles, sell vehicle (70% refund), and vehicle lock/key toggle.

---

## 6. Performance Tuning & Visual Customization

Accessible by driving into any **Customization Garage** bay (behind dealerships / city hubs), inside an owned **House Garage**, or via **Mobile Customization** (unlockable upgrade).

### 6.1 Performance Upgrades (5–6 Tiers + Tuning Kits)
Each upgrade visibly updates the car's stat bars AND dynamically updates the Rapier3D vehicle physics parameters:
1. **Engine**: Stock → Street → Sport → Race → Pro → Ultimate (boosts horsepower & top speed).
2. **Forced Induction (Aspiration)**: Naturally Aspirated vs **Turbocharger** (higher top-end power + blow-off valve sound) vs **Supercharger** (instant low-end torque + whine sound).
3. **Transmission**: Faster shift times, optimized gear ratios, higher top gear speed.
4. **Brakes**: Stock → Carbon → Ceramic → Racing (shorter stopping distance, glowing brake rotors under heavy braking).
5. **Tires**: Street → Sport → Semi-Slick → Slick / Drift Compound (alters lateral friction & drift angle).
6. **Suspension**: Improves roll stability, bump absorption, and cornering grip.
7. **Nitrous System**: Increases boost force, tank capacity, and recharge speed.
8. **Weight Reduction**: Lowers chassis mass in physics simulation for sharper 0–60 and agility.

### 6.2 Visual Customization
- **Primary & Secondary Paint**: Full color picker + curated presets + **Material Finishes**:
  - `Gloss` (clearcoat 1.0, low roughness)
  - `Metallic` (high metalness + clearcoat sparkle)
  - `Matte` (high roughness, zero clearcoat)
  - `Chrome` (metalness 1.0, roughness 0.05)
  - `Iridescent / Pearlescent` (clearcoat + sheen/iridescence PBR properties)
- **Wraps / Liveries**: Racing stripes, carbon fiber, camo, geometric/neon fades (canvas/procedural PBR textures).
- **Rims / Wheels**: Multiple 3D wheel styles + Rim Color + Brake Caliper Color.
- **Spoilers & Bodykits**: Attachable 3D wings/splitters/wide fenders per supported car.
- **Window Tint**: Slider from 0% (clear) to 95% (limo black) + tint hue.
- **Underglow / Neon**: Toggleable under-chassis point/rect light + emissive tube with full RGB + pulse mode.
- **Stance Tuning**: Live sliders for **Ride Height** (slammed ↔ lifted), **Wheel Camber** (0° to -15°), and **Wheel Offset / Track Width**.
- **License Plate**: Custom text (up to 8 chars) & plate style rendered onto a crisp canvas texture on the rear/front bumper.
- **Exhaust Flame Color**: Orange (stock), Blue, Purple, Cyan, Green backfire & nitro flames.
- **Custom Horn**: Standard, Sport Dual-Tone, Truck Airhorn, Classic Musical.

---

## 7. Races & Events

Players can drive to glowing physical **Race Start Portals** on the map OR quick-join via the **Races Menu** (teleporting directly to the starting grid).

### 7.1 The 6 Permanent Race Disciplines
1. **Highway Race (Sprint)**:
   - Long high-speed stretch along the Wayfort Coastal & Interstate Highway.
   - 1 Sprint Lap, 4–8 racers (AI opponents scaled to player car tier + ghost).
   - Rewards raw Top Speed & Nitro timing. Fast grind (~$18k–$35k 1st place).
2. **Circuit Race (Technical Track)**:
   - Closed-loop Wayfort International Raceway with chicanes, hairpins, sweeping banked corners, grandstands, and curbing.
   - **2 Laps**, 6–8 racers. Rewards Handling, Braking & Racing Lines. High payout (~$45k–$93k 1st place).
3. **Cross Country Race (Endurance)**:
   - Full-map point-to-point tour: Mountain Switchbacks → Observatory → Highway → Bridge → Downtown Finish.
   - **1 Long Lap**, 6–8 racers. Highest payout (~$50k–$93k 1st place).
4. **Drag Race (Quarter-Mile)**:
   - Dedicated 2-lane straight Drag Strip with Christmas Tree countdown lights.
   - 1v1 Head-to-Head (~8–14 seconds). Tests 0–60 Launch, Manual Shifting & Nitro burst. Quick payout (~$6k–$15k).
5. **Drawbridge Sprint**:
   - Fast city-to-coast sprint featuring the signature **Wayfort Drawbridge jump ramp** near the start and tight urban obstacles toward the finish.
   - 1 Sprint Lap. Mid-high payout (~$25k–$47k 1st place).
6. **Rush Hour Race**:
   - Dense Downtown Wayfort street circuit weaving around ambient AI traffic & 90° intersections.
   - 1–2 Laps. Tests Acceleration, Agility & Braking. Mid-high payout (~$30k–$55k 1st place).

### 7.2 Race Mechanics & Flow
- **Lobby / Grid Countdown**: 3-2-1-GO with launch revving (holding gas in the green RPM band triggers a **Perfect Launch** boost!).
- **Checkpoints**: Tall translucent blue/cyan vertical light pillars + ground chevron ring + directional GPS arrow pointing to the next gate.
- **Missed Checkpoint Recovery**: Automatic warning + `R` instant reset to last cleared checkpoint.
- **Live Race HUD**: Position (`1st / 6`), Lap (`1 / 2`), Checkpoint counter (`8 / 24`), Elapsed Time, Best Lap / Split Delta vs Personal Best Ghost.
- **Finish Podium**: Post-race modal with Final Time, Personal Best badge, Top Speed achieved, Cash + XP Breakdown, **Race Again** / **Return to Free Roam** buttons.

---

## 8. Jobs, Teams & Social/World Activities

Players can switch roles anytime via the **Teams / Jobs** panel:
1. **Citizen (Default)**: Free roam, cruising, racing, car meets, buying houses/cars.
2. **Security / Police**:
   - Access to Police Cruisers with toggleable **Red/Blue Lightbar & Siren**, Speed Radar HUD (displays speed of targeted/nearby vehicles), and **Pursuit Missions** (intercept AI Outlaw getaway cars to earn arrest bounties).
3. **Outlaw / Criminal**:
   - Interactive **ATMs** scattered around Downtown & Piers. Pull up and hold `[E]` to rob an ATM (triggers Wanted Stars & Police AI pursuit), then escape to the **Outlaw Hideout** drop-off zone to launder the cash payload.
4. **Car Meets**:
   - Designated scenic Car Meet plazas (Pier Boardwalk, Downtown Plaza, Observatory Overlook) with parking bays, open-doors/headlights/underglow showcase camera mode (Photo Mode!).

---

## 9. Houses & Personal Garages

- **Residential Neighborhood & Coastal Hills** with interactive house plots.
- Purchasing a house at the **Houses Dealership** lets players:
  - Set it as their **Spawn Point** or fast-teleport home.
  - Display **2 to 6 of their owned vehicles** physically parked in the driveway and indoor glass garage!
  - Customize vehicles directly in their home garage bay.
- State persists automatically in `localStorage` (with JSON export/import save backup).
