export interface RecentUpdateCategory {
  title: string;
  items: string[];
}

export interface RecentUpdateEntry {
  id: string;
  title: string;
  date: string;
  accent: 'amber' | 'cyan';
  reason: string;
  categories: RecentUpdateCategory[];
}

export const RECENT_UPDATES: readonly RecentUpdateEntry[] = [
  {
    id: 'gold-time-ghost',
    title: 'Gold Time Ghost',
    date: 'Dec 30, 2026 · 20:15',
    accent: 'cyan',
    reason: 'Reason: A gold time is easier to chase when you can see it on the track.',
    categories: [
      {
        title: 'Time Trial',
        items: [
          'Every track you have not won gold on now has a hologram pod that finishes in exactly the gold time. Beat it to the line and gold is yours.',
          'The ghost flies the fastest pod modification for each track and follows the same physics as you.',
          'It disappears once you have earned gold on the track.',
        ],
      },
      {
        title: 'Flying Engines',
        items: ['Base acceleration and top speed are now 7% below the Stock Pod (was 5%), to balance the new uplift and handling.'],
      },
      {
        title: 'Nitro Boosters',
        items: ['Nitro now gives 1.8x engine power (was 2x), so it no longer dominates short tracks.'],
      },
      {
        title: 'Air Drag',
        items: [
          'Air drag is now about 70% stronger in flight, so pods no longer reach extreme speeds on long jumps. Flying Engines feel it the most.',
          'Ground drag went down by the same amount: acceleration and top speed on the ground are unchanged.',
        ],
      },
      {
        title: 'Cooled Engines',
        items: [
          'New overdrive: +15% engine power while the coolant flows.',
          'Vector Landing Boost raised from 50% to 80%.',
        ],
      },
    ],
  },
  {
    id: 'rocket-thrust-cockpit-and-thrust-levels',
    title: 'Rocket Thrust Tuning, First-Person View & Custom Thrust Levels',
    date: 'Dec 29, 2026 · 10:09',
    accent: 'cyan',
    reason:
      'Reason: Tested higher rocket-engine thrust with lighter hover drag to make throttle management more rewarding, added a cockpit camera for closer immersion, and opened up custom keyboard thrust settings.',
    categories: [
      {
        title: 'Propulsion & Hover Drag',
        items: [
          'Raised base rocket engine thrust to 1.3× for punchier acceleration and sharper throttle control.',
          'Reduced linear ground drag (0.12 → 0.025) so pods carry momentum more like hovering craft dominated by air drag (quadratic air drag and lateral grip remain unchanged).',
          'Updated Stock Pod equilibrium speeds to ~276 km/h (30%), ~430 km/h (70%), and ~517 km/h (100%).',
        ],
      },
      {
        title: 'Pod Stance',
        items: [
          'Widened lateral engine spacing by 20% (±1.35 → ±1.62), updating ground probes, dust wakes, exhaust/damage VFX, and overheat blast origins to match.',
        ],
      },
      {
        title: 'First-Person Cockpit View',
        items: [
          'Added a selectable First-Person View in Settings with a custom cockpit interior, live speed/hull/thrust display, dual heat gauges, animated throttle levers, and a physics-driven charm.',
          'Raised the pilot eye height so the dashboard covers less of the bottom of the screen and both engines stay clearly visible ahead.',
        ],
      },
      {
        title: 'Controls',
        items: [
          'Added configurable keyboard thrust levels and multi-key averaging.',
        ],
      },
    ],
  },
  {
    id: 'original-music-and-countdown-pause',
    title: 'Original Music & Countdown Pause',
    date: 'Dec 10, 2026 · 17:00',
    accent: 'amber',
    reason:
      'Reason: Races needed a soundtrack of their own, and players could not pause the game until the starting countdown had finished.',
    categories: [
      {
        title: 'Music',
        items: [
          'Added an original menu theme that loops while you browse the menus.',
          'Added 11 original race tracks, played as a shuffled playlist that keeps going across restarts and moves on to the next track when one ends.',
          'Music cross-fades smoothly between the menu and the race.',
          'Music is available to every player, with no sign-in required. Adjust it with the Music Volume slider in Options.',
        ],
      },
      {
        title: 'Countdown Pause',
        items: [
          'Esc, the gamepad Start button and the HUD pause button now open the pause menu during the pre-race countdown.',
          'The countdown freezes while paused and continues where it left off, and your race time is not affected.',
        ],
      },
    ],
  },
  {
    id: 'sixty-maps-new-terrain-and-forks',
    title: '35 New Maps, New Terrain & Split-Route Forks',
    date: 'Dec 10, 2026 · 14:58',
    accent: 'cyan',
    reason:
      'Reason: 25 maps were not enough variety, so the campaign now has 60 maps (15 per difficulty tier) built around new terrain, branching routes and a refreshed race menu.',
    categories: [
      {
        title: 'New Maps 26–60',
        items: [
          '35 new maps bring every tier to 15 tracks: maps 26–34 join Easy, 35–42 Medium, 43–51 Hard and 52–60 Expert.',
          'Highlights include Alpine Ski Jump, Twin-Canyon Crossroads, Nebula Corkscrew Viaduct, Crevasse Twin-Span and the new Expert finale, Supernova Crucible.',
          'Every map in the game now has its own banner image in the track list.',
        ],
      },
      {
        title: 'New Terrain Elements',
        items: [
          'More than 30 new track elements, including kicker ramps, compression dips, cliff shelves, ice sheets, crater crossings, debris slaloms, precision gates and cave-mouth jumps.',
          'Banked Corkscrew: a fully banked spiral that twists the track around the pod.',
          'Wide-track sections such as delta fans, bowl arenas, dune seas and funnel narrows let you pick your own line.',
          'Technique sections reward skill: magma wall bends that heat the side of the pod facing the lava, thermal streams, gully drop-ins, rim roads and the narrow Ice Bridge.',
          'Starlight biome terrain: ion conduits, obsidian trenches and lunar craters.',
          'Twin Void Spans (Rock Bridge Pair): two rock bridges cross a deep chasm, and one has collapsed. The broken side changes every run, so watch for amber fissures (collapsed) and emerald crystals (safe).',
          'Each surface now has its own grip and drag, and small bumps jolt the pod based on their size.',
        ],
      },
      {
        title: 'Split-Route Forks',
        items: [
          'The track can now split into two separate routes around a rock island and merge again later. There are 10 different forks.',
          'Some forks favour a particular pod (Nitro, Cooled or Flying Engines against Stock, or one mod against another), and others offer a risky shortcut against a safe detour.',
          'Pylons and guide strips on each route are tinted with the colour of the pod or risk level that route suits.',
        ],
      },
      {
        title: 'Changes Affecting All Maps',
        items: [
          'Falling off the track now only wrecks you once you drop 100 m below the lowest point of the track. Landing on a lower part of the track is legal, which opens a ~700 m shortcut on Zephyr Ridge and Obsidian Vortex.',
          'Wall collisions now stop at the visible top of each wall, so you no longer hit invisible barriers above it.',
          'Crosswind zones are much stronger: gusts push the pod harder, reduce side grip, slowly turn it into the wind and kick up blowing dust.',
          'Cave entrances and exits now have a rock face above the opening, and cave colours match the surrounding walls.',
          'Bridges and other shared structures were restyled to match the rest of the game.',
        ],
      },
      {
        title: 'Race Menu Redesign',
        items: [
          'Map cards show scenic banners and cleaner subtitles, and the Ranks button is easier to find.',
          'Race buttons glow in each biome’s colour, with energy, warp and shockwave effects on hover and press (reduced when your system asks for less motion).',
          'Start Game is now a single tabbed Race Setup screen, with clearly numbered pod and difficulty steps, and your chosen pod glows so it is easy to spot.',
        ],
      },
    ],
  },
  {
    id: 'messenger-external-browser-prompt',
    title: 'External Browser Prompt for Messenger',
    date: 'Dec 4, 2026 · 13:11',
    accent: 'amber',
    reason:
      'Reason: Opening the game inside Messenger’s in-app browser breaks Google login, so mobile users now see a clear prompt to switch to a dedicated browser.',
    categories: [
      {
        title: 'In-App Browser Detection & Banner',
        items: [
          'Automatically detects Messenger / Facebook in-app browsers via User-Agent (FBAN / FBAV).',
          'Displays a top banner instructing players to tap the three dots (•••) in the top-right corner and choose Open in external browser (or Open in Safari / Chrome).',
          'Includes a quick Copy Link button and a dismissible Got it button for players who want to continue as a guest.',
        ],
      },
    ],
  },
  {
    id: 'airborne-engine-speed-buff',
    title: 'Airborne Engine Speed Buff & Pod Rebalance',
    date: 'Dec 4, 2026 · 12:21',
    accent: 'cyan',
    reason:
      'Reason: Flying Engines were too powerful compared to Stock, Nitro, and Cooled pods, so the other builds were buffed while keeping Flying Engines focused on mid-air speed.',
    categories: [
      {
        title: 'Base Speed & Landings',
        items: [
          'Raised base propulsion and reduced drag (~396 km/h top speed on Stock Pod), while keeping Flying Engines at its original ~376 km/h grounded speed to emphasize its airborne low-drag speed gains.',
          'Strengthened Vector Landing Boosts with a shorter 0.20s air-time threshold, longer 2.5s duration, and bigger jump speed rewards.',
        ],
      },
      {
        title: 'Pod Modifications',
        items: [
          'Nitro Boosters: Doubled tank to 10s (refills each lap), switched to 2x multiplicative engine power with normal drag, reduced heat (+14%/s) and hull wear (-2.5%/s), and added a 30% Vector Landing Boost.',
          'Cooled Engines: Doubled cryo-coolant tank to 10s (refills each lap), lightened weight penalty to -3%, added a 10% passive thermal bonus, and added a 50% Vector Landing Boost.',
        ],
      },
      {
        title: 'Rendering',
        items: [
          'Added fixed-timestep render interpolation for smoother pod and chase camera motion between 120 Hz physics ticks.',
        ],
      },
      {
        title: 'Balance Verdict & Pod Niches',
        items: [
          'All 4 pods are now genuinely competitive: 2x Nitro thrust with normal drag caps peak speed near ~558 km/h (fixing 1,000+ km/h runaway speeds), and 30% Vector Boost keeps it from stalling on jumps.',
          'Stock Pod: Best on Glacier tracks and technical jump-rich courses (100% Vector Boost + free mid-air cooling).',
          'Cooled Engines: Best on long, hot, low-jump endurance tracks and multi-lap loops (~384 km/h sustained for ~45s per lap with zero hull burn).',
          'Nitro Boosters: Best on fast, open sprint tracks and long straights (~558 km/h at 100%, ~457 km/h at 70%, plus 30% Vector Boost on landings).',
          'Flying Engines: Best on huge-air, skyway, and void-gap tracks (+150–185 km/h mid-air gains on 1.5–2s jumps + air-steering shortcuts) and the most forgiving overall.',
        ],
      },
    ],
  },
  {
    id: 'wall-collision-physics-tuning',
    title: 'Wall Collision Physics Tuning',
    date: 'Dec 4, 2026 · 10:54',
    accent: 'amber',
    reason:
      'Reason: Players reported annoying and overly punishing wall collisions that abruptly killed momentum on light scrapes.',
    categories: [
      {
        title: 'Wall Sliding & Alignment',
        items: [
          'Shallow wall contact (< 14° impact angle) now glides smoothly along canyon walls instead of bouncing.',
          'Added gradual parallel yaw alignment so the pod naturally straightens out along the wall.',
          'Added continuous wall-slide friction (0.36/s speed scrub) and speed-scaled hull wear (up to 5%/s) while grinding walls.',
        ],
      },
      {
        title: 'Bounce & Track Stability',
        items: [
          'Glancing hits (14°–40°) deflect cleanly with brief lateral grip grace, while steep hits (≥ 40°) apply damped reflection.',
          'Added a 0.18s wall-bounce cooldown to prevent multi-tick 120 Hz damage and speed-loss stacking.',
          'Refined track boundary collision geometry for more consistent wall contact across canyon segments.',
        ],
      },
    ],
  },
  {
    id: 'checkpoints-and-track-list-navigation',
    title: 'Checkpoints & Track List Navigation',
    date: 'Dec 3, 2026 · 19:36',
    accent: 'cyan',
    reason:
      'Reason: High-flying jumps could miss checkpoint trigger caps, and exiting a race sent players back to the main menu instead of the track list.',
    categories: [
      {
        title: 'Checkpoints',
        items: [
          'Removed the vertical trigger cap on checkpoints so high jumps through gates always register.',
          'Replaced overhead checkpoint arches with twin beacon pillars.',
        ],
      },
      {
        title: 'Menu Navigation',
        items: [
          'Returning to the menu from the pause screen now goes directly back to the track list.',
          'Returning to the menu after finishing a race now goes directly back to the track list.',
        ],
      },
    ],
  },
];
