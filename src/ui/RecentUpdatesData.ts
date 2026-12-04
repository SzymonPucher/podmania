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
