# PodMania

[![Version](https://img.shields.io/badge/version-1.0.0-38bdf8.svg)](./package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178c6.svg)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-0.170-000000.svg)](https://threejs.org/)
[![Vite](https://img.shields.io/badge/Vite-6.0-646cff.svg)](https://vitejs.dev/)
[![Deploy to GitHub Pages](https://github.com/SzymonPucher/podmania/actions/workflows/deploy.yml/badge.svg)](https://github.com/SzymonPucher/podmania/actions/workflows/deploy.yml)

**PodMania** is a browser-based 3D twin-engine podracer time-trial game built with Three.js and TypeScript. Combining the pure time-attack precision of *TrackMania* with the visceral, dual-turbine feel of podracing, PodMania challenges you to master independent left/right engine thrust, thermal management, repulsorlift jumps, and high-speed dirt drifting across 25 handcrafted tracks.

**[Play Live on GitHub Pages](https://szymonpucher.github.io/podmania/)**

---

## Key Features

- **Twin-Engine Differential Steering:** No standard arrow-key steering—control the left and right turbines independently across four discrete power levels (`-30%`, `30%`, `70%`, `100%`) to carve turns, drift through corners, and lean like a motorcycle.
- **25 Handcrafted Tracks Across 4 Tiers:** Progress through **Easy** (6 tracks), **Medium** (7 tracks), **Hard** (6 tracks), and **Expert** (6 tracks) courses featuring canyons, arches, glacier halfpipes, acid calderas, helixes, and trans-planetary marathons.
- **Medals & Scoring:** Beat **Bronze**, **Silver**, and **Gold** target times on every track to earn mastery stars and climb the scoreboards.
- **Gold Time Ghost:** Until you earn three stars on a track, a blue hologram pod races you and crosses the line in exactly the gold time. Finish ahead of it and gold is yours.
- **Thermal & Hull Simulation:** Pushing 100% thrust builds engine heat; overheating damages your hull, and hard landings or wall impacts degrade top speed and acceleration across progressive malfunction tiers.
- **Airborne Physics & Vector Landing Boost:** Cut thrust before touchdown and time your landing cleanly to trigger a **Vector Landing Boost**, or risk mid-air engine overload.
- **4 Pod Modifications:** Customize your loadout before each run with **Stock**, **Nitro Boosters**, **Cooled Engines**, or **Flying Engines**.
- **Global Leaderboards & Cloud Sync:** Optional Firebase Authentication (Google Sign-In) and Firestore integration for global track leaderboards, with automatic local storage fallback.
- **PWA & Custom Audio:** Installable Progressive Web App with offline caching, dynamic Web Audio engine synthesis, and custom-generated thruster and collision sound effects.

---

## Controls

All keybindings are **fully remappable** in-game. Default layout:

### Engine Thrust
| Power Level | Left Engine | Right Engine | Effect |
| :--- | :---: | :---: | :--- |
| **100% Thrust** | `F` | `K` | Maximum acceleration; generates engine heat (`+10%/s`) |
| **70% Thrust** | `D` | `L` | High-speed cruising; cools engines (`-5%/s`) |
| **30% Thrust** | `S` | `;` | Cornering & modulation; cools engines (`-10%/s`) |
| **Reverse (-30%)** | `A` | `'` | Braking, tight pivots, and rapid deceleration |

### Utility & Abilities
| Action | Default Key | Description |
| :--- | :---: | :--- |
| **Pod Ability** | `Space` | Activate **Nitro Boosters** or **Cooled Engines** tank (when equipped) |
| **Respawn** | `Backspace` | Reset to the last cleared checkpoint |
| **Restart Run** | `R` | Instant restart from the starting gate |
| **Minimal HUD** | `H` | Toggle clean/minimal HUD mode |
| **Toggle Mute** | `M` | Mute or unmute game audio |

---

## Pod Modifications

Choose a modification before launching a run to match the demands of the track:

| Modification | Activation | Strengths | Trade-offs |
| :--- | :---: | :--- | :--- |
| **Unmodified Pod** | — | Full 100% base acceleration & top speed; full Vector Landing Boost | No auxiliary tank or airborne stabilization |
| **Nitro Boosters** | Hold `Space` | 10s multi-burst tank with `1.8x` engine power; 30% Vector Landing Boost | `-5%` base speed/accel, `+14%/s` heat, and `-2.5%/s` hull damage while active |
| **Cooled Engines** | Hold `Space` | 10s multi-burst cryo-coolant (`-30%/s` heat on both engines) with a `+15%` engine power overdrive while it flows; 80% Vector Landing Boost | `-3%` base speed/accel |
| **Flying Engines** | Passive | Thrust-powered uplift for longer jumps; +35% mid-air steering with less drift; +10% ground cornering; zero airborne engine damage; keep engines firing freely on landings | `-7%` base speed/accel; disables Vector Landing Boost |

---

## Track Roster

PodMania v1.0.0 ships with **25 tracks** organized into four difficulty tiers:

- **Easy (6):** Dustveil, Sunstone Arches, Emerald Oasis Loop, Glacier Halfpipe, Cloudspan Causeway, Amber Mesa
- **Medium (7):** Frostspire, Zenith Skyway, Cinder Bowl Loop, Copperhead Whoops, Overpass Canyon, Zephyr Ridge, Shale Cascade
- **Hard (6):** Crimson Rift, Dune Labyrinth, Acid Caldera, Reactor Gates Loop, Widowmaker Helix, Great Rift Odyssey
- **Expert (6):** Skyfall Ruins, Graveyard Gauntlet, Obsidian Vortex, Cryo Abyss Run, Colossus Grand Prix, Trans-Planetary Marathon

---

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v20+ recommended)
- npm (included with Node.js)

### Installation & Local Development

```bash
# Clone the repository
git clone https://github.com/SzymonPucher/podmania.git
cd podmania

# Install dependencies
npm install

# Start the Vite development server
npm run dev
```

On Windows, you can also use the included helper script, which installs dependencies if needed and opens the browser automatically:

```powershell
.\start-local.ps1          # Start dev server
.\start-local.ps1 -Preview # Build production bundle and start preview server
```

### Build & Preview

```bash
# Type-check and build for production
npm run build

# Preview the production build locally
npm run preview
```

### Gold Time Ghosts

The ghosts in `public/ghosts/` are recordings of headless runs with the game's own physics. For every track the build script tests all pod modifications, takes the fastest one, and tunes the driver until the run ends in exactly the gold time. After changing physics, a track, or a gold time, record them again:

```bash
# Check that every ghost is still a valid run in the gold time
npm run ghosts:verify

# Record missing and outdated ghosts, or only the given tracks
npm run ghosts:build
npm run ghosts:build -- map1 map7
```

### Optional: Firebase Leaderboards Configuration

PodMania works offline and locally out of the box. To enable global leaderboards and Google Sign-In, create a `.env.local` file in the project root with your Firebase web app credentials:

```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_APP_ID=your_app_id
```

Firestore security rules are located in [`firebase/firestore.rules`](./firebase/firestore.rules).

---

## Project Structure

```text
podmania/
├── .github/workflows/   # GitHub Pages CI/CD deployment workflow
├── docs/                # Terrain elements catalog & design notes
├── firebase/            # Firestore security rules
├── public/              # PWA manifest, service worker, icons, and audio assets
├── scripts/             # Python scripts for procedural thruster & collision audio
├── src/
│   ├── core/            # Input, keybindings, scoring, audio, storage, Firebase
│   ├── maps/            # 25 track definitions and map registry
│   ├── pod/             # Physics simulation, pod mesh builder, VFX, disassembly
│   ├── ui/              # HUD controller and animated How-To-Play modal
│   └── world/           # Track builder, biome textures, race cameras, checkpoints
├── index.html           # Application shell and HUD styling
├── package.json         # Dependencies and npm scripts
└── vite.config.ts       # Vite configuration and semantic version injection
```

---

## Deployment

Pushes to `main` automatically trigger [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml), which runs `npm run build` and deploys the `./dist` bundle to GitHub Pages.
