# 05 — Brookhaven RP × Driving Empire (Two-in-One Merge Specification)

This document defines how **Roblox Brookhaven RP** is merged directly into **Driving Empire Web**, creating a unified, local single-player sandbox combining:
- **Brookhaven RP**: Living town square, enterable buildings (Bank, Hospital, Police Station, Fire Station, Café, Grocery, High School, Secret Agency Rooms), NPC townsfolk, Avatar Editor (Name/Bio, Adult/Teen/Kid scale, outfits, hats/hair), 12 interactive 3D held Backpack Tools (Flashlight, Vault C4 Bomb, Fire Extinguisher, Coffee, Guitar, Skateboard, Balloon, etc.), 8 Emotes, Roleplay Jobs (Police, Firefighter, Doctor, Barista, Student, Outlaw, Racer), and enterable claimable Houses with House Controls (Lock, Paint, Safe, Fire Disaster, Furniture).
- **Driving Empire**: Full 16+ CC0/CC-BY 3D vehicle fleet (Ferrari 458, Kenney Car Kit, motorcycles, boats, helicopter), Rapier3D driving physics, Dealership 3D turntable, Live Customization & 8-track Tuning Studio, all 6 permanent Races, Stunt Jumps, Speed Traps, Golden Cash Rings, and multi-touch Tablet Mode.

## Independent Versioned Release Strategy
Every working milestone is compiled with `npm run release -- <version-slug> "<summary>"` into its own standalone folder under `releases/<version-slug>/` without ever overwriting earlier versions:
- `releases/v1.0-driving-empire/` — Driving Empire Web + 14 CC0 GLB cars + stunts/rings/speed traps + Tablet Mode.
- `releases/v2.0-brookhaven-town/` — Adds Brookhaven Town Square, enterable Bank/Hospital/Police/Fire/Café/School + Secret Agency rooms + interactive Bank Vault + living NPC townsfolk.
- `releases/v2.1-brookhaven-rp-tools-avatar/` — Adds Brookhaven Avatar Editor (outfits/hats/scale/bio), 12 interactive 3D Backpack Tools (Flashlight, C4 Bomb, Fire Extinguisher, Guitar, Skateboard, Balloon, Coffee, etc.), Emotes Wheel, and expanded Town RP Jobs.
- `releases/v2.2-brookhaven-houses-full/` — Adds Brookhaven claimable enterable Houses, House Controls (Lock/Lights/Paint/Fire Disaster/Safe/Furniture) + full Playwright & macOS WKWebView verification.
