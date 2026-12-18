# 02 — Wayfort Open-World Map & UI/HUD Design Specification

To feel unmistakably like **Roblox Driving Empire** (and avoid looking like a bare Three.js tech demo), both the **Wayfort open-world map** and the **HUD/Menus** must be visually cohesive, crisp, and faithful to the game's California coastal aesthetic and clean modern UI.

---

## 1. Wayfort Map Blueprint (California-Inspired Open World)

Target playable world footprint: **~3.2 km × 3.2 km** (`-1600m` to `+1600m` on X/Z), carefully proportioned so every district is rich in landmarks while keeping draw calls low and sightlines epic.

```text
                           [NORTH: MOUNTAIN RANGE & OBSERVATORY]
                                (Cross Country Start, Hairpins)
                                         |
   [NW: CIRCUIT RACEWAY] -------- [NORTH HIGHWAY] -------- [NE: SUBURBAN HILLS]
   (2-Lap Pro Track, Grandstands)         |                 (Houses Dealership, Villas)
            |                             |                          |
   [WEST: DRAG STRIP] ------ [DOWNTOWN WAYFORT (0,0)] ----- [EAST: OUTLAW HIDEOUT]
   (1/4-Mile Strip)          - Spawn Plaza                  - Industrial Docks
            |                - Cars & Bikes Dealership      - Warehouse / Containers
            |                - Main Customization Garage             |
            |                - Skyscrapers & Rush Hour Loop          |
            |                             |                          |
   [SW: COASTAL HIGHWAY] ---- [WAYFORT DRAWBRIDGE] -------- [SE: RIDGELINE PIER & MARINA]
   (4-Lane High-Speed Run)    (Jump Ramp Sprint!)           - Boats Dealership
            |                             |                 - Beach Boardwalk & Car Meet
            +---------------- [SOUTH BAY WATER] ------------+
                                          |
                              [AIRPORT ISLAND (Bridge)]
                              - Runway & Hangar
                              - Aircraft Dealership
```

### Key Landmarks & Functional Zones
1. **Downtown Wayfort `(0, 0)`**:
   - Central spawn plaza with palm-lined boulevards, crosswalks, traffic lights, glass skyscrapers, and storefronts.
   - **Cars & Motorcycles Dealership**: Glass-fronted showroom with rotating spotlight display cars + walk-in interaction zone.
   - **Main Customization Garage**: Directly behind the dealership with glowing blue drive-in modification bays.
   - **Police HQ** & multiple interactive **ATMs** for Outlaw/Police jobs.
2. **Wayfort Interstate & Coastal Highway**:
   - Wide 4-lane asphalt loop encircling the map with overhead highway gantry signs, center jersey barriers, streetlights, and a 2.2 km high-speed straightaway for the **Highway Race** & top-speed testing (300+ MPH).
3. **Wayfort International Circuit (NW)**:
   - Dedicated raceway with red/white apex curbs, tire barriers, start/finish gantry arch, pit lane, and spectator grandstands for the **Circuit Race**.
4. **Drag Strip (West)**:
   - Twin-lane dedicated straight track with Christmas Tree staging lights, concrete walls, burnout box, and timing boards.
5. **Wayfort Drawbridge & Ridgeline Pier (South/SE)**:
   - Iconic bascule drawbridge (can tilt slightly upward during Drawbridge Sprint for big air!) leading to sandy beaches, palm trees, boardwalk Car Meet plaza, and the **Boats Dealership** marina dock.
6. **Mount Wayfort & Observatory (North)**:
   - Elevated terrain with winding switchback canyon roads, scenic overlook, tunnels/rock arches, and the starting grid for the **Cross Country Race**.
7. **Suburban Neighborhood & Houses Dealership (NE)**:
   - Palm-lined residential cul-de-sacs with purchasable bungalows, modern villas, and multi-car display driveways.
8. **Airport Island (Far South)**:
   - Connected by a causeway bridge, featuring a long runway (also great for top-speed runs!) and the **Aircraft Dealership**.

### Environment, Atmosphere & Ambient Life
- **Dynamic Day/Night Cycle** (configurable speed or lockable to Morning / Noon / Golden Sunset / Night in Settings):
  - Smoothly interpolates sun azimuth/elevation, sky dome / HDRI exposure, directional shadow tint, fog color, and automatically switches on **streetlights, building window glows, dealership spotlights, and AI vehicle headlights** at dusk!
- **PBR Reflections**: PMREM environment map so glossy/metallic/chrome car paint reflects the sky and surroundings realistically.
- **Ambient AI Traffic**: Pooled low-poly traffic vehicles following road splines with lane offsets, smooth braking for obstacles, and despawn/respawn around the player radius (toggleable in Settings, denser in Rush Hour Race).

---

## 2. UI / HUD Visual Design Specification

Driving Empire's UI is famous for being **sleek, vibrant, legible, and uncluttered**—dark translucent frosted-glass panels (`rgba(15, 20, 30, 0.78)`, `backdrop-filter: blur(12px)`), subtle crisp 1px borders (`rgba(255,255,255,0.12)`), vivid accent colors (Electric Cyan `#00d2ff`, Cash Emerald `#22c55e`, Nitro Orange/Blue `#f97316` / `#38bdf8`, Race Gold `#facc15`), bold condensed athletic numerals for speed/RPM, and clean vector icons (Lucide).

### 2.1 Free-Roam HUD Layout

```text
+---------------------------------------------------------------------------------+
| [$ 125,450] (+$420)  [Lvl 4 · Street]         [N ── 045° ── E]   [  MINIMAP  ]  |
| [Active Quest: Drive 5 mi (3.2/5.0)]                             [  GPS/MAP  ]  |
|                                                                  [  Wayfort  ]  |
| [Icon Dock - Left]                                                              |
|  🚗 Garage / Vehicles                                                           |
|  🏪 Dealership                                                                  |
|  🏁 Races                                                                       |
|  🗺️ Teleport / Map                                                              |
|  📋 Quests & Daily                                                              |
|  🚔 Teams / Jobs                                                                |
|  🏠 Houses                                                                      |
|  ⚙️ Settings & Codes                                                            |
|                                                                                 |
|                                                                                 |
|                                                      [Lights][Doors][Cam][Flip] |
|                                                      +-----------------------+  |
| [Bottom-Left: Controls Hint / Keybinds]              |   RPM ARC  [ 142 ]    |  |
| [Team Badge] [Clean Streak 1.25x]                    |   GEAR [4]  MPH       |  |
|                                                      |  NITRO [========--]   |  |
+---------------------------------------------------------------------------------+
```

### 2.2 Detailed HUD Components
1. **Top-Left Cash & Progression Pill**:
   - Animated rolling cash counter (`$125,450`), floating green `+$420` per-mile earn popups, License badge, and collapsible active Quest progress bar.
2. **Top-Right Live Minimap**:
   - Crisp rounded-square 2D canvas radar rotated to heading (or North-up toggle).
   - Renders road network, water, districts, player arrow, GPS waypoint route line, nearby race portals (flag icons), dealerships, garages, ATMs, and AI racers during races.
   - Clicking expands the **Full Interactive Wayfort Map** with 1-click **Teleport** and **Set GPS Waypoint**.
3. **Bottom-Right Speedometer Cluster (Visible when Driving)**:
   - Custom high-DPI SVG **Radial Tachometer** (0–9k RPM with redline glow & smooth spring needle).
   - Large bold digital **Speed readout** (`MPH` / `KM/H` toggleable).
   - **Gear Indicator** (`R`, `N`, `1`–`7` + `AUTO` / `MAN` pill).
   - **Nitro / Boost Bar** with glowing segmented fill & pulsing ready indicator.
   - **Telemetry Icons**: Left/Right turn arrows, Headlights, High Beams, Handbrake, Cruise Control active indicator.
   - Compact **Quick Vehicle Action Bar** above speedometer: Toggle Lights, Open Doors, Switch Camera, Recover/Flip, Exit Car.
4. **Left Navigation Dock**:
   - Clean vertical pill buttons with crisp SVG icons and hover tooltips:
     - **Vehicles (Garage Spawner)**: Grid of owned vehicles with 3D thumbnail/preview, stats, odometer, Favorite star, **Spawn**, **Customize** (if Mobile Customization unlocked or inside garage), **Sell**.
     - **Dealership**: Fullscreen-overlay transparent 3D turntable camera! Bottom scrollable vehicle cards with price/tier badges, top filter/sort bar, right-side stat comparison bars, **Test Drive** and **Purchase** buttons.
     - **Customization Studio**: Live 3D orbit camera around your car inside the illuminated garage bay! Left category tabs (`Performance`, `Paint`, `Rims`, `Bodykit/Spoiler`, `Stance`, `Lights/Underglow`, `Plate & Horn`), real-time before/after stat delta bars (`+14 MPH`, `-0.3s 0-60`), instant live preview on the 3D car before buying!
     - **Races Menu**: Card list of all 6 races showing track thumbnail, laps, best time, max payout, difficulty, and **Teleport & Start** button.
     - **Quests & Daily Rewards**: 7-day login calendar + active missions with one-click Claim animations.
     - **Teams / Jobs**: Switch between Citizen, Police/Security, Outlaw + active mission tracker.
     - **Houses**: View/buy/teleport to owned houses & assign display garage slots.
     - **Settings & Codes**: Graphics quality (High/Med/Low shadows & traffic), MPH/KMH, Auto/Manual default, Time of Day lock, Sound volumes, Keybind guide, Promo Code redemption box, Save Export/Reset.
5. **Race HUD Overlay**:
   - Top-center live Position (`1st / 6`), Lap (`2 / 2`), Checkpoint (`12 / 28`), Race Timer, and Split Delta (`-0.42s` green / `+0.31s` red).
   - Full-center crisp **3 – 2 – 1 – GO!** countdown with launch RPM sweet-spot meter.
   - Post-race **Podium & Rewards Modal** with confetti/accent glow, leaderboard table, cash + XP breakdown, and quick rematch.
6. **Responsive / Touch Controls**:
   - Automatically displays touch steering/gas/brake/nitro buttons on touch viewports while keeping desktop keyboard controls clean.
