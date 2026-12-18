# Driving Empire Web (Three.js) — Research, Mechanics & Engineering Docs

This `docs/` folder is the single source of truth for recreating **Roblox Driving Empire** (originally developed by Voldex) as a high-polish, open-world web driving & racing game built with **Three.js**, **TypeScript**, and **Rapier3D**.

## Document Index

1. **[01-GAME-MECHANICS.md](./01-GAME-MECHANICS.md)** — Deep-research specification of every core Roblox Driving Empire system:
   - Economy & Cash-per-Mile formula, Daily Rewards, Quests, Promo Codes, Licenses
   - Driving Physics, Transmission (Auto/Manual), Nitro/Boost, Drift, Controls & Keybinds
   - Vehicle Classes, Dealerships (Cars, Motorcycles, Boats, Aircraft, Houses), Spawner & Test Drives
   - Performance Tuning & Visual Customization (Paint, Finishes, Rims, Bodykits, Stance, Underglow, Doors)
   - Races & Events (Highway, Circuit, Cross Country, Drag, Drawbridge, Rush Hour)
   - Jobs / Teams (Citizen, Security/Police, Outlaw/Criminal), Car Meets, Houses & Garages
   - Player Avatar ("Bacon Hair") on-foot movement, showroom walking & seated driving rig
2. **[02-WORLD-MAP-AND-UI.md](./02-WORLD-MAP-AND-UI.md)** — Wayfort (California-inspired) open-world map blueprint, districts, race layouts, lighting/day-night cycle, ambient traffic, and complete Driving Empire HUD/UI visual & UX specification.
3. **[03-ASSET-REFERENCES.md](./03-ASSET-REFERENCES.md)** — Curated catalog of free-to-use 3D models (`.glb`/`.gltf`), PBR textures, HDRI skyboxes, audio, and UI assets with verified sources, licenses (`CC0`, `MIT`, `CC-BY`), attribution rules, and the [player avatar reference](./assets/player-avatar-reference.png).
4. **[04-THREEJS-ARCHITECTURE-AND-PLAN.md](./04-THREEJS-ARCHITECTURE-AND-PLAN.md)** — Full Three.js technical architecture, physics & rendering pipeline, state persistence, phased build roadmap, performance budgets, and automated **Playwright + macOS WebView** verification plan.

## Player Avatar Reference

![Player Avatar Reference](./assets/player-avatar-reference.png)

*Saved at `docs/assets/player-avatar-reference.png` — classic Roblox "Bacon Hair" avatar used as the visual specification for the articulated 3D player character rig.*
