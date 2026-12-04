export interface RecentUpdateChange {
  category: string;
  text: string;
}

export interface RecentUpdateEntry {
  id: string;
  prNumber: number;
  title: string;
  date: string;
  accent: 'amber' | 'cyan';
  summary: string;
  changes: RecentUpdateChange[];
}

export const RECENT_UPDATES: readonly RecentUpdateEntry[] = [
  {
    id: 'pr-4-wall-collision-physics',
    prNumber: 4,
    title: 'Wall Collision Physics Tuning',
    date: 'Dec 4, 2026',
    accent: 'amber',
    summary:
      'Overhauled canyon wall impacts with smooth shallow wall-sliding, angle-based bounces, and improved track boundary contact.',
    changes: [
      {
        category: 'Physics',
        text: 'Shallow wall contact (< 14° impact angle) now glides smoothly along canyon walls with realistic parallel yaw alignment.',
      },
      {
        category: 'Physics',
        text: 'Added continuous wall-slide friction (0.36/s speed scrub) and speed-scaled hull wear (up to 5%/s) while grinding walls.',
      },
      {
        category: 'Physics',
        text: 'Angle-based wall bounce zones: glancing hits (14°–40°) deflect cleanly with brief lateral grip grace, while steep hits (≥ 40°) apply damped reflection.',
      },
      {
        category: 'Stability',
        text: 'Added a 0.18s wall-bounce cooldown to prevent multi-tick 120 Hz damage and speed-loss stacking.',
      },
      {
        category: 'Tracks',
        text: 'Refined track boundary collision geometry for more consistent wall contact across canyon segments.',
      },
    ],
  },
  {
    id: 'pr-5-airborne-engine-speed-buff',
    prNumber: 5,
    title: 'Airborne Engine Speed Buff & Pod Rebalance',
    date: 'Dec 4, 2026',
    accent: 'cyan',
    summary:
      'Rebalanced Stock, Nitro, and Cooled pods with higher base speed and doubled mod tanks, while preserving Flying Engines airborne low-drag speed gains and adding render interpolation.',
    changes: [
      {
        category: 'Speed',
        text: 'Raised base propulsion & reduced drag (~396 km/h top speed on Stock Pod) while keeping Flying Engines at its original ~376 km/h grounded top speed to highlight its airborne low-drag speed gains.',
      },
      {
        category: 'Landings',
        text: 'Strengthened Vector Landing Boosts with a shorter 0.20s air-time threshold, longer 2.5s duration, and bigger jump speed rewards.',
      },
      {
        category: 'Nitro Mod',
        text: 'Doubled nitro tank to 10s (refills each lap), switched to 2x multiplicative engine power with normal drag, lowered heat (+14%/s) & hull wear (-2.5%/s), and added a 30% Vector Landing Boost.',
      },
      {
        category: 'Cooled Mod',
        text: 'Doubled cryo-coolant tank to 10s (refills each lap), lightened weight penalty to -3%, added a 10% passive thermal bonus, and added a 50% Vector Landing Boost.',
      },
      {
        category: 'Rendering',
        text: 'Added fixed-timestep render interpolation for smoother pod and chase camera motion between 120 Hz physics ticks.',
      },
    ],
  },
];
