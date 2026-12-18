# 03 — Free-to-Use 3D Models, Textures, HDRIs & Asset References

All external assets selected for this project use permissive free licenses (**CC0 1.0 Public Domain**, **MIT**, or **CC-BY 4.0**) and use web-native formats (`.glb`/`.gltf`, `.hdr`, `.jpg`/`.webp`). Every reference and license is tracked here so attribution stays clean and verifiable.

---

## 1. Player Character Model Reference

- **Reference Image (Saved Locally)**: [`docs/assets/player-avatar-reference.png`](./assets/player-avatar-reference.png)
- **Visual Spec**: Classic Roblox R15/R6 "Bacon Hair" avatar:
  - Pale peach rounded cylinder head (`#e6d2c3`), smile/dot-eye face canvas texture, sculpted layered spiky chestnut-brown hair (`#7b431c` / `#b36a28`).
  - Beveled blocky torso wearing an open black short-sleeve jacket (`#1b1c20`) over a blue t-shirt (`#1479b8`) with black motorcycle chest graphic.
  - Blocky arms with C-shaped claw hands, dark textured denim jeans (`#1e2624`), black-and-white sneakers.
- **Implementation Approach**:
  - Built as a dedicated, cleanly articulated **Three.js Rigged Character Module** (`src/entities/PlayerAvatar.ts`) with hierarchical bone pivots (Root, Pelvis, Torso, Neck/Head, Left/Right Shoulders, Elbows, Hips, Knees) + procedural high-res CanvasTextures for the face, motorcycle shirt, jacket seam, denim weave, and sneaker details — guaranteeing 100% fidelity to the attached reference image with zero external licensing issues and full idle/walk/sprint/jump/seated-driving animation support.

---

## 2. Vehicle 3D Models (`.glb` / `.gltf`)

To deliver a rich, authentic Driving Empire dealership roster (15–25+ distinct vehicles across all classes) without ugly primitive boxes:

### 2.1 Flagship High-Detail PBR Showcase Car(s)
| Asset | Source / Creator | Direct URL | Format | License | Usage in Game |
| --- | --- | --- | --- | --- | --- |
| **Ferrari 458 Italia (`ferrari.glb`)** | `vicent091036` via **Three.js Official Examples** | https://github.com/mrdoob/three.js/blob/dev/examples/models/gltf/ferrari.glb | `.glb` (Draco) | CC-BY 4.0 (Three.js examples attribution) | Flagship Supercar — includes separate wheel meshes (`wheel_fl/fr/rl/rr`), clearcoat `body` material, `details`, `glass`, interior & steering wheel |
| **Khronos glTF Sample Vehicles** | Khronos Group | https://github.com/KhronosGroup/glTF-Sample-Assets | `.glb` / `.gltf` | CC0 / CC-BY (per-model README) | Reference PBR materials (clearcoat, iridescence, sheen) and optional showcase props |

### 2.2 Complete Cohesive Stylized Vehicle Fleet (CC0 Public Domain)
| Pack | Creator | Official URL | Format | License | Vehicles Included |
| --- | --- | --- | --- | --- | --- |
| **Kenney Car Kit** | Kenney.nl | https://kenney.nl/assets/car-kit | `.glb` / `.obj` / `.fbx` | **CC0 1.0** | 30+ vehicles: Hatchback, Sedan, Sports Sedan, Coupe, Race Car, Formula/Track Racer, SUV, Luxury SUV, Pickup Truck, Delivery Van, Taxi, Police Cruiser, Ambulance, Fire Truck, Garbage Truck, plus separate wheels & traffic cones |
| **Quaternius Cars Pack** | Quaternius (via Official & Poly Pizza) | https://quaternius.com/packs/cars.html<br>https://poly.pizza/bundle/cars-quaternius | `.glb` / `.fbx` | **CC0 1.0** | Stylized Sports Car, Muscle Car, Supercar, Pickup, SUV, Taxi, Police Car, Hatchback (clean silhouette, easy paint/material swaps) |
| **Kenney Watercraft Pack** | Kenney.nl | https://kenney.nl/assets/watercraft-pack | `.glb` / `.fbx` | **CC0 1.0** | 30+ watercraft: Speedboats, Sport Yachts, Tugboats, Sailboats, Jetskis for **Boats Dealership** |
| **PMNDRS Market CC0 Models** | Poimandres Community | https://market.pmnd.rs<br>https://github.com/pmndrs/market | `.glb` | **CC0 1.0** | Minified Three.js-ready CC0 cars, motorcycles, helicopters, palm trees, and street furniture |

### 2.3 Expandable Hero Supercars, Motorcycles & Helicopters (CC0 / CC-BY)
For additional realistic high-poly hero hypercars, sportbikes, and helicopters, Sketchfab provides automated `.glb` downloads filtered strictly to **CC0** and **CC-BY 4.0**:
- **Sports & Supercars (CC0 / CC-BY)**:
  `https://sketchfab.com/search?features=downloadable&licenses=32572a23ccbc4df398e94fef1e5ae557&licenses=d540fbe3fccf41889a74ab2e53fc7d4f&q=sports+car+supercar+low+poly&sort_by=-relevance`
- **Motorcycles & Helicopters (CC0 / CC-BY)**:
  `https://sketchfab.com/search?features=downloadable&licenses=32572a23ccbc4df398e94fef1e5ae557&licenses=d540fbe3fccf41889a74ab2e53fc7d4f&q=motorcycle+helicopter+low+poly&sort_by=-relevance`

> **Model Upgrade Strategy (No "Flat Low-Poly" Look):**
> Every loaded `.glb` car is automatically enhanced at runtime by our **Vehicle Material & Attachment Pipeline**:
> - Converts body meshes to `MeshPhysicalMaterial` with dynamic `clearcoat`, `clearcoatRoughness`, `metalness`, and `iridescence` driven by the player's chosen paint finish (`Gloss`, `Metallic`, `Matte`, `Chrome`, `Pearlescent`).
> - Upgrades glass meshes to realistic tinted reflective clearcoat glass (`transmission`/`opacity` + envMap reflections).
> - Detaches/mounts wheel meshes onto independent physics suspension hubs so wheels spin, steer, compress over bumps, and support **Rim Swaps**, **Brake Calipers**, **Camber**, and **Offset**.
> - Attaches real **Headlight SpotLights + Emissive Lenses**, **Brake/Taillight Bloom**, **Turn Signal Blinkers**, **Underglow Lights**, **Dynamic Exhaust Nitro Flames**, **Custom License Plate Mesh**, and **Attachable 3D Spoilers**.

---

## 3. World Environment, Buildings, Roads & Nature (CC0 Public Domain)

| Asset Pack | Creator | Official URL | Format | License | Usage in Wayfort Map |
| --- | --- | --- | --- | --- | --- |
| **Kenney City Kit (Roads)** | Kenney.nl | https://kenney.nl/assets/city-kit-roads | `.glb` | **CC0 1.0** | Road intersections, curves, bridges, streetlights, traffic signals, road signs |
| **Kenney City Kit (Commercial)** | Kenney.nl | https://kenney.nl/assets/city-kit-commercial | `.glb` | **CC0 1.0** | Downtown Wayfort skyscrapers, offices, dealership-style glass structures |
| **Kenney City Kit (Suburban)** | Kenney.nl | https://kenney.nl/assets/city-kit-suburban | `.glb` | **CC0 1.0** | Residential district houses, driveways, garages, fences for **Houses Dealership** |
| **Kenney Nature Kit** | Kenney.nl | https://kenney.nl/assets/nature-kit | `.glb` | **CC0 1.0** | Palm trees, pines, cliffs, boulders, bushes, coastal foliage |
| **Kenney Racing Kit** | Kenney.nl | https://kenney.nl/assets/racing-kit | `.glb` | **CC0 1.0** | Circuit Raceway grandstands, start/finish arches, tire barriers, pit garages, cones |

*All repeated world props (trees, streetlights, buildings, barriers) are rendered via `THREE.InstancedMesh` to keep draw calls under ~150 even across the full 3.2 km × 3.2 km map.*

---

## 4. PBR Textures & HDRI Skyboxes (Poly Haven — CC0 Public Domain)

All assets from **[Poly Haven](https://polyhaven.com)** are **CC0 1.0 Public Domain** and available directly via CDN or bundled locally in `public/assets/`:

| Category | Recommended Assets | Official URL | License | Usage |
| --- | --- | --- | --- | --- |
| **Daytime Sky HDRI** | `kloofendal_48d_partly_cloudy_puresky` (1K `.hdr`) | https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky | **CC0 1.0** | California sunlit sky + crisp car clearcoat reflections |
| **Sunset Sky HDRI** | `kloppenheim_02_puresky` (1K `.hdr`) | https://polyhaven.com/a/kloppenheim_02_puresky | **CC0 1.0** | Golden-hour Wayfort sunset & coastal glow |
| **Garage Studio HDRI** | `autoshop_01` (1K `.hdr`) | https://polyhaven.com/a/autoshop_01 | **CC0 1.0** | Showroom & Customization Garage reflections |
| **Road Asphalt PBR** | `asphalt_02` / `asphalt_pit_lane` (diff, nor_gl, rough) | https://polyhaven.com/a/asphalt_02 | **CC0 1.0** | High-grip asphalt road & highway surfaces |
| **Sidewalk / Concrete** | `concrete_pavement` | https://polyhaven.com/a/concrete_pavement | **CC0 1.0** | Plazas, curbs, garage floors, pier decks |
| **Coastal Sand / Grass** | `coast_sand_01` / `aerial_grass_rock` | https://polyhaven.com/a/coast_sand_01 | **CC0 1.0** | Wayfort beaches, hills, and mountain slopes |

---

## 5. Audio & UI Icon Assets

| Category | Source / Strategy | URL | License | Usage |
| --- | --- | --- | --- | --- |
| **Dynamic Engine & SFX Synth** | Procedural **Web Audio API** (`src/audio/SoundEngine.ts`) | Built-in | MIT (Project) | Continuous RPM-linked multi-oscillator engine roar, turbo spool/BOV, supercharger whine, exhaust pops, nitro jet, tire drift screech, blinker tick, horns, police siren, countdown beeps, cash chimes |
| **UI / Impact SFX (Optional)** | Kenney Interface & Impact Sounds | https://kenney.nl/assets/interface-sounds | **CC0 1.0** | Crisp UI clicks, purchase fanfare, collision thuds |
| **UI Icons** | **Lucide Icons** (`lucide-react` / SVG) | https://lucide.dev | **ISC / MIT** | Sharp vector icons for HUD dock, dealership filters, speedometer indicators, and customization tabs |
| **Fonts** | Google Fonts / Bundled (`Rajdhani` / `Chakra Petch` + `Inter`) | https://fonts.google.com | **OFL** | Athletic racing numerals on speedometer & clean modern Roblox-style menu typography |

---

## 6. Asset Bundling & Attribution Policy

1. **Local First (`public/assets/`)**: During implementation, selected CC0/CC-BY `.glb` models and `.hdr`/PBR textures will be downloaded into `public/assets/models/`, `public/assets/textures/`, and `public/assets/hdri/` (with a script `scripts/fetch-assets.mjs` for reproducibility) so the game loads fast, works offline, and never breaks in Playwright tests due to third-party CDN flakiness.
2. **In-Game Credits Modal**: A dedicated **Credits & Licenses** link in the Settings menu will list every creator (Kenney, Quaternius, Poly Haven, Three.js / `vicent091036`, Lucide) with their exact license.
3. **Graceful Procedural Fallbacks**: Every asset loader includes a stylized procedural PBR fallback mesh so missing or slow-loading assets never crash or leave invisible hitboxes.
