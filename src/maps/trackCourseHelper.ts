import type {
  ForkElementId,
  ForkRouteHint,
  TrackFeature,
  TrackForkDef,
  TrackStationDef,
} from '../types';

export interface SegmentOpts {
  canyonWidth: number;
  endWidth?: number;
  wallHeight?: number;
  endWallHeight?: number;
  bankingDeg?: number;
  endBankingDeg?: number;
  feature?: TrackFeature;
  checkpointAtEnd?: boolean;
  checkpointAtStart?: boolean;
  checkpointAtStep?: number;
  extra?: Partial<TrackStationDef>;
}

interface LocalForkPoint {
  lat: number;
  dy: number;
  fwd: number;
  w: number;
  wall?: number;
  bank?: number;
  feat: TrackFeature;
  extra?: Partial<TrackStationDef>;
}

interface ForkTemplate {
  mainFavors: ForkRouteHint;
  branchFavors: ForkRouteHint;
  splitWidth: number;
  mergeWidth: number;
  mergeFwd: number;
  mergeDy: number;
  main: LocalForkPoint[];
  branch: LocalForkPoint[];
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

/**
 * Verified 120 Hz split-route fork templates adapted directly from `DEV_SPLIT_ROUTES`
 * in local coordinates (`lat` = +right, `dy` = vertical delta, `fwd` = forward distance).
 */
const FORK_TEMPLATES: Record<ForkElementId, ForkTemplate> = {
  fork_switchback_kickers: {
    mainFavors: 'nitro',
    branchFavors: 'none',
    splitWidth: 28,
    mergeWidth: 34,
    mergeFwd: 1190,
    mergeDy: 0,
    main: [
      { lat: -26, dy: 0, fwd: 100, w: 28, feat: 'fork_mouth' },
      { lat: -48, dy: 5, fwd: 215, w: 28, bank: 10, feat: 'normal' },
      { lat: -74, dy: 14, fwd: 340, w: 28, bank: 12, feat: 'normal' },
      { lat: -46, dy: 22, fwd: 465, w: 28, bank: -12, feat: 'normal' },
      { lat: -70, dy: 24, fwd: 600, w: 28, bank: 10, feat: 'normal' },
      { lat: -48, dy: 13, fwd: 745, w: 28, bank: -8, feat: 'normal' },
      { lat: -32, dy: 4, fwd: 890, w: 28, feat: 'normal' },
      { lat: -20, dy: 0, fwd: 1035, w: 30, feat: 'fork_mouth' },
    ],
    branch: [
      { lat: 28, dy: 0, fwd: 100, w: 30, feat: 'fork_mouth' },
      { lat: 96, dy: 0, fwd: 205, w: 32, bank: -8, feat: 'normal' },
      { lat: 174, dy: 0, fwd: 315, w: 34, bank: -4, feat: 'kicker_rollers' },
      { lat: 232, dy: 0, fwd: 450, w: 34, feat: 'kicker_rollers' },
      { lat: 254, dy: 0, fwd: 595, w: 34, feat: 'kicker_rollers' },
      { lat: 236, dy: 0, fwd: 735, w: 34, feat: 'kicker_rollers' },
      { lat: 184, dy: 0, fwd: 870, w: 34, bank: 12, feat: 'normal' },
      { lat: 114, dy: 0, fwd: 985, w: 34, bank: 12, feat: 'normal' },
      { lat: 50, dy: 0, fwd: 1075, w: 34, bank: 8, feat: 'normal' },
      { lat: 18, dy: 0, fwd: 1135, w: 34, feat: 'fork_mouth' },
    ],
  },

  fork_glide_ladder: {
    mainFavors: 'flying',
    branchFavors: 'none',
    splitWidth: 28,
    mergeWidth: 28,
    mergeFwd: 1215,
    mergeDy: -24,
    main: [
      { lat: -26, dy: 0, fwd: 110, w: 28, feat: 'fork_mouth' },
      { lat: -62, dy: 0, fwd: 230, w: 30, feat: 'normal' },
      { lat: -70, dy: 0, fwd: 340, w: 34, feat: 'glide_valley' },
      { lat: -70, dy: -2, fwd: 530, w: 36, feat: 'glide_valley' },
      { lat: -70, dy: -4, fwd: 720, w: 36, feat: 'glide_valley' },
      { lat: -70, dy: -6, fwd: 910, w: 34, feat: 'glide_valley' },
      { lat: -52, dy: -18, fwd: 1020, w: 30, feat: 'normal' },
      { lat: -26, dy: -24, fwd: 1110, w: 28, feat: 'fork_mouth' },
    ],
    branch: [
      { lat: 28, dy: 0, fwd: 110, w: 28, feat: 'fork_mouth' },
      { lat: 62, dy: 0, fwd: 225, w: 30, feat: 'normal' },
      { lat: 74, dy: -2, fwd: 350, w: 32, feat: 'stepped_cascade' },
      { lat: 78, dy: -8, fwd: 525, w: 32, feat: 'stepped_cascade' },
      { lat: 78, dy: -14, fwd: 700, w: 32, feat: 'stepped_cascade' },
      { lat: 72, dy: -20, fwd: 875, w: 32, feat: 'stepped_cascade' },
      { lat: 54, dy: -24, fwd: 1005, w: 30, feat: 'normal' },
      { lat: 26, dy: -24, fwd: 1110, w: 28, feat: 'fork_mouth' },
    ],
  },

  fork_twin_gaps: {
    mainFavors: 'nitro',
    branchFavors: 'none',
    splitWidth: 28,
    mergeWidth: 34,
    mergeFwd: 1200,
    mergeDy: -6,
    main: [
      { lat: -24, dy: 0, fwd: 110, w: 30, feat: 'fork_mouth' },
      { lat: -54, dy: 8, fwd: 225, w: 30, bank: -8, feat: 'normal' },
      { lat: -46, dy: 20, fwd: 345, w: 30, bank: 8, feat: 'normal' },
      { lat: -46, dy: 26, fwd: 460, w: 28, feat: 'gap_ramp' },
      { lat: -46, dy: 26, fwd: 650, w: 28, feat: 'void_gap', extra: { voidGapLengthM: 160 } },
      { lat: -46, dy: 20, fwd: 790, w: 34, feat: 'landing_slope' },
      { lat: -36, dy: 6, fwd: 925, w: 32, feat: 'normal' },
      { lat: -20, dy: -2, fwd: 1060, w: 32, feat: 'fork_mouth' },
    ],
    branch: [
      { lat: 28, dy: 0, fwd: 100, w: 30, feat: 'fork_mouth' },
      { lat: 104, dy: 0, fwd: 195, w: 32, bank: -8, feat: 'normal' },
      { lat: 178, dy: 0, fwd: 315, w: 32, bank: -4, feat: 'normal' },
      { lat: 196, dy: 0, fwd: 450, w: 32, feat: 'gap_ramp' },
      { lat: 186, dy: 0, fwd: 565, w: 32, feat: 'gap_ramp' },
      { lat: 162, dy: -4, fwd: 730, w: 34, feat: 'void_gap', extra: { voidGapLengthM: 168 } },
      { lat: 128, dy: -9, fwd: 885, w: 38, feat: 'landing_slope' },
      { lat: 78, dy: -8, fwd: 1015, w: 36, bank: 10, feat: 'normal' },
      { lat: 28, dy: -6, fwd: 1115, w: 34, feat: 'fork_mouth' },
    ],
  },

  fork_cavern_shelf: {
    mainFavors: 'cooled',
    branchFavors: 'none',
    splitWidth: 28,
    mergeWidth: 28,
    mergeFwd: 1170,
    mergeDy: 0,
    main: [
      { lat: -25, dy: 0, fwd: 110, w: 28, feat: 'fork_mouth' },
      { lat: -42, dy: 0, fwd: 230, w: 24, feat: 'cave' },
      { lat: -46, dy: 0, fwd: 365, w: 24, feat: 'stalactite_corridor' },
      { lat: -46, dy: 0, fwd: 515, w: 25, feat: 'vent_floor' },
      { lat: -46, dy: 0, fwd: 660, w: 25, feat: 'vent_floor' },
      { lat: -46, dy: 0, fwd: 810, w: 25, feat: 'vent_floor' },
      { lat: -42, dy: 0, fwd: 945, w: 24, feat: 'stalactite_corridor' },
      { lat: -25, dy: 0, fwd: 1060, w: 28, feat: 'fork_mouth' },
    ],
    branch: [
      { lat: 28, dy: 0, fwd: 110, w: 28, feat: 'fork_mouth' },
      {
        lat: 82,
        dy: 0,
        fwd: 225,
        w: 26,
        wall: 44,
        bank: 5,
        feat: 'cliff_shelf',
        extra: { shelfOpenSide: 'right' },
      },
      { lat: 136, dy: 0, fwd: 380, w: 30, feat: 'kicker_rollers' },
      { lat: 156, dy: 0, fwd: 560, w: 32, feat: 'kicker_rollers' },
      { lat: 140, dy: 0, fwd: 745, w: 30, feat: 'kicker_rollers' },
      {
        lat: 88,
        dy: 0,
        fwd: 910,
        w: 26,
        wall: 44,
        bank: 5,
        feat: 'cliff_shelf',
        extra: { shelfOpenSide: 'right' },
      },
      { lat: 28, dy: 0, fwd: 1060, w: 28, feat: 'fork_mouth' },
    ],
  },

  fork_abyss_shortcut: {
    mainFavors: 'risky',
    branchFavors: 'safe',
    splitWidth: 28,
    mergeWidth: 28,
    mergeFwd: 1075,
    mergeDy: 0,
    main: [
      { lat: -26, dy: 0, fwd: 110, w: 26, feat: 'fork_mouth' },
      { lat: -42, dy: 0, fwd: 225, w: 22, feat: 'normal' },
      { lat: -42, dy: 0, fwd: 345, w: 15, wall: 14, feat: 'bridge_deck' },
      { lat: -42, dy: 0, fwd: 480, w: 22, wall: 14, feat: 'crumbling_bridge' },
      { lat: -42, dy: 0, fwd: 615, w: 22, wall: 14, feat: 'crumbling_bridge' },
      { lat: -42, dy: 0, fwd: 735, w: 15, wall: 14, feat: 'bridge_deck' },
      { lat: -42, dy: 0, fwd: 855, w: 22, feat: 'normal' },
      { lat: -26, dy: 0, fwd: 965, w: 26, feat: 'fork_mouth' },
    ],
    branch: [
      { lat: 28, dy: 0, fwd: 100, w: 30, feat: 'fork_mouth' },
      { lat: 94, dy: 0, fwd: 225, w: 34, bank: -8, feat: 'normal' },
      { lat: 162, dy: 0, fwd: 365, w: 34, bank: -4, feat: 'water_ford' },
      { lat: 194, dy: 0, fwd: 535, w: 34, bank: 6, feat: 'water_ford' },
      { lat: 168, dy: 0, fwd: 700, w: 34, bank: 8, feat: 'water_ford' },
      { lat: 98, dy: 0, fwd: 845, w: 34, bank: 8, feat: 'normal' },
      { lat: 30, dy: 0, fwd: 965, w: 30, feat: 'fork_mouth' },
    ],
  },

  fork_gauntlet_bypass: {
    mainFavors: 'risky',
    branchFavors: 'safe',
    splitWidth: 28,
    mergeWidth: 28,
    mergeFwd: 1155,
    mergeDy: -10,
    main: [
      { lat: -25, dy: 0, fwd: 110, w: 30, feat: 'fork_mouth' },
      { lat: -42, dy: -1, fwd: 225, w: 36, feat: 'normal' },
      { lat: -42, dy: -3, fwd: 365, w: 36, feat: 'barrier_hurdle' },
      { lat: -42, dy: -5, fwd: 505, w: 36, feat: 'barrier_hurdle' },
      { lat: -42, dy: -7, fwd: 650, w: 36, feat: 'barrier_hurdle' },
      { lat: -42, dy: -8, fwd: 790, w: 36, feat: 'barrier_hurdle' },
      { lat: -42, dy: -9, fwd: 930, w: 36, feat: 'barrier_hurdle' },
      { lat: -25, dy: -10, fwd: 1045, w: 30, feat: 'fork_mouth' },
    ],
    branch: [
      { lat: 28, dy: 0, fwd: 110, w: 30, feat: 'fork_mouth' },
      { lat: 92, dy: -1, fwd: 245, w: 34, bank: -8, feat: 'normal' },
      { lat: 162, dy: -3, fwd: 405, w: 34, bank: -4, feat: 'water_ford' },
      { lat: 196, dy: -5, fwd: 585, w: 34, bank: 6, feat: 'water_ford' },
      { lat: 168, dy: -7, fwd: 770, w: 34, bank: 8, feat: 'water_ford' },
      { lat: 96, dy: -9, fwd: 930, w: 34, bank: 8, feat: 'normal' },
      { lat: 30, dy: -10, fwd: 1055, w: 30, feat: 'fork_mouth' },
    ],
  },

  fork_hazard_cut: {
    mainFavors: 'risky',
    branchFavors: 'safe',
    splitWidth: 28,
    mergeWidth: 28,
    mergeFwd: 1005,
    mergeDy: 0,
    main: [
      { lat: -25, dy: 0, fwd: 110, w: 28, feat: 'fork_mouth' },
      { lat: -42, dy: 0, fwd: 230, w: 26, feat: 'gully_dropin' },
      { lat: -46, dy: 0, fwd: 365, w: 26, feat: 'gully_dropin' },
      { lat: -46, dy: 0, fwd: 505, w: 26, feat: 'hazard_pit' },
      { lat: -46, dy: 0, fwd: 650, w: 26, feat: 'hazard_pit' },
      { lat: -42, dy: 0, fwd: 785, w: 24, bank: -10, feat: 'off_camber' },
      { lat: -25, dy: 0, fwd: 900, w: 28, feat: 'fork_mouth' },
    ],
    branch: [
      { lat: 28, dy: 0, fwd: 100, w: 30, feat: 'fork_mouth' },
      { lat: 88, dy: 0, fwd: 225, w: 34, bank: -8, feat: 'normal' },
      { lat: 146, dy: 0, fwd: 370, w: 34, bank: -4, feat: 'water_ford' },
      { lat: 172, dy: 0, fwd: 535, w: 34, bank: 6, feat: 'water_ford' },
      { lat: 146, dy: 0, fwd: 695, w: 34, bank: 8, feat: 'water_ford' },
      { lat: 88, dy: 0, fwd: 830, w: 34, bank: 8, feat: 'normal' },
      { lat: 28, dy: 0, fwd: 920, w: 30, feat: 'fork_mouth' },
    ],
  },

  fork_climb_furnace: {
    mainFavors: 'nitro',
    branchFavors: 'cooled',
    splitWidth: 28,
    mergeWidth: 32,
    mergeFwd: 1160,
    mergeDy: 0,
    main: [
      { lat: -26, dy: 0, fwd: 100, w: 28, feat: 'fork_mouth' },
      { lat: -50, dy: 5, fwd: 215, w: 28, bank: 10, feat: 'normal' },
      { lat: -78, dy: 14, fwd: 340, w: 28, bank: 12, feat: 'normal' },
      { lat: -48, dy: 22, fwd: 465, w: 28, bank: -12, feat: 'normal' },
      { lat: -74, dy: 24, fwd: 600, w: 28, bank: 10, feat: 'normal' },
      { lat: -50, dy: 13, fwd: 745, w: 28, bank: -8, feat: 'normal' },
      { lat: -34, dy: 4, fwd: 890, w: 28, feat: 'normal' },
      { lat: -20, dy: 0, fwd: 1035, w: 30, feat: 'fork_mouth' },
    ],
    branch: [
      { lat: 26, dy: 0, fwd: 100, w: 28, feat: 'fork_mouth' },
      { lat: 92, dy: 0, fwd: 215, w: 30, bank: -6, feat: 'vent_floor' },
      { lat: 152, dy: 0, fwd: 370, w: 30, feat: 'vent_floor' },
      { lat: 176, dy: 0, fwd: 560, w: 30, feat: 'vent_floor' },
      { lat: 154, dy: 0, fwd: 750, w: 30, feat: 'vent_floor' },
      { lat: 96, dy: 0, fwd: 910, w: 30, bank: 6, feat: 'vent_floor' },
      { lat: 30, dy: 0, fwd: 1055, w: 30, feat: 'fork_mouth' },
    ],
  },

  fork_thermal_glide: {
    mainFavors: 'cooled',
    branchFavors: 'flying',
    splitWidth: 28,
    mergeWidth: 28,
    mergeFwd: 1215,
    mergeDy: -24,
    main: [
      { lat: -25, dy: 0, fwd: 110, w: 28, feat: 'fork_mouth' },
      { lat: -46, dy: -3, fwd: 245, w: 28, feat: 'vent_floor' },
      { lat: -52, dy: -7, fwd: 410, w: 28, feat: 'vent_floor' },
      { lat: -52, dy: -11, fwd: 580, w: 28, feat: 'vent_floor' },
      { lat: -52, dy: -15, fwd: 745, w: 28, feat: 'vent_floor' },
      { lat: -46, dy: -20, fwd: 910, w: 28, feat: 'vent_floor' },
      { lat: -26, dy: -24, fwd: 1080, w: 28, feat: 'fork_mouth' },
    ],
    branch: [
      { lat: 26, dy: 0, fwd: 110, w: 28, feat: 'fork_mouth' },
      { lat: 62, dy: 0, fwd: 230, w: 30, feat: 'normal' },
      { lat: 70, dy: 0, fwd: 340, w: 34, feat: 'glide_valley' },
      { lat: 70, dy: -2, fwd: 530, w: 36, feat: 'glide_valley' },
      { lat: 70, dy: -4, fwd: 720, w: 36, feat: 'glide_valley' },
      { lat: 70, dy: -6, fwd: 910, w: 34, feat: 'glide_valley' },
      { lat: 52, dy: -18, fwd: 1020, w: 30, feat: 'normal' },
      { lat: 26, dy: -24, fwd: 1110, w: 28, feat: 'fork_mouth' },
    ],
  },

  fork_glide_switchback: {
    mainFavors: 'flying',
    branchFavors: 'nitro',
    splitWidth: 28,
    mergeWidth: 32,
    mergeFwd: 1215,
    mergeDy: -24,
    main: [
      { lat: -28, dy: 0, fwd: 100, w: 28, feat: 'fork_mouth' },
      { lat: -94, dy: 0, fwd: 210, w: 32, bank: 6, feat: 'normal' },
      { lat: -158, dy: 0, fwd: 345, w: 34, feat: 'glide_valley' },
      { lat: -182, dy: -2, fwd: 535, w: 36, feat: 'glide_valley' },
      { lat: -182, dy: -4, fwd: 730, w: 36, feat: 'glide_valley' },
      { lat: -158, dy: -6, fwd: 920, w: 34, feat: 'glide_valley' },
      { lat: -96, dy: -18, fwd: 1035, w: 32, bank: -8, feat: 'normal' },
      { lat: -32, dy: -24, fwd: 1120, w: 30, feat: 'fork_mouth' },
    ],
    branch: [
      { lat: 26, dy: 0, fwd: 115, w: 28, feat: 'fork_mouth' },
      { lat: 46, dy: 5, fwd: 245, w: 28, bank: -10, feat: 'normal' },
      { lat: 70, dy: 12, fwd: 380, w: 28, bank: -12, feat: 'normal' },
      { lat: 42, dy: 12, fwd: 520, w: 28, bank: 12, feat: 'normal' },
      { lat: 64, dy: 2, fwd: 670, w: 28, bank: -10, feat: 'normal' },
      { lat: 44, dy: -10, fwd: 825, w: 28, bank: 8, feat: 'normal' },
      { lat: 30, dy: -19, fwd: 970, w: 28, feat: 'normal' },
      { lat: 18, dy: -24, fwd: 1100, w: 30, feat: 'fork_mouth' },
    ],
  },
};

/**
 * Deterministic 3D track course builder using heading/arc/straight primitives
 * (`headingDeg = 0` points along `-Z`, positive turns RIGHT toward `+X`, negative turns LEFT).
 */
export class CourseBuilder {
  public readonly stations: TrackStationDef[] = [];
  public readonly forks: TrackForkDef[] = [];
  public x: number;
  public y: number;
  public z: number;
  public headingDeg: number;

  constructor(
    start: {
      x?: number;
      y?: number;
      z?: number;
      headingDeg?: number;
      canyonWidth?: number;
      wallHeight?: number;
      bankingDeg?: number;
      feature?: TrackFeature;
    } = {}
  ) {
    this.x = start.x ?? 0;
    this.y = start.y ?? 0;
    this.z = start.z ?? 20;
    this.headingDeg = start.headingDeg ?? 0;
    this.stations.push({
      pos: [round1(this.x), round1(this.y), round1(this.z)],
      canyonWidth: start.canyonWidth ?? 32,
      wallHeight: start.wallHeight ?? 24,
      bankingDeg: start.bankingDeg ?? 0,
      feature: start.feature ?? 'normal',
    });
  }

  public get fwd(): [number, number] {
    const rad = (this.headingDeg * Math.PI) / 180;
    return [Math.sin(rad), -Math.cos(rad)];
  }

  public get right(): [number, number] {
    const rad = (this.headingDeg * Math.PI) / 180;
    return [Math.cos(rad), Math.sin(rad)];
  }

  public pushAt(
    x: number,
    y: number,
    z: number,
    canyonWidth: number,
    wallHeight: number,
    bankingDeg: number,
    feature: TrackFeature,
    extra: Partial<TrackStationDef> = {}
  ): this {
    this.x = x;
    this.y = y;
    this.z = z;
    this.stations.push({
      pos: [round1(x), round1(y), round1(z)],
      canyonWidth: round1(canyonWidth),
      wallHeight: round1(wallHeight),
      bankingDeg: round1(bankingDeg),
      feature,
      ...extra,
    });
    return this;
  }

  /** Appends `steps` collinear straight stations totaling `totalLen` meters and `totalDy` elevation change. */
  public straight(
    totalLen: number,
    steps: number,
    totalDy: number,
    opts: SegmentOpts
  ): this {
    const [fx, fz] = this.fwd;
    const stepLen = totalLen / steps;
    const stepDy = totalDy / steps;
    const w0 = opts.canyonWidth;
    const w1 = opts.endWidth ?? w0;
    const wh0 = opts.wallHeight ?? 26;
    const wh1 = opts.endWallHeight ?? wh0;
    const b0 = opts.bankingDeg ?? 0;
    const b1 = opts.endBankingDeg ?? b0;
    const feat = opts.feature ?? 'normal';

    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      this.x += fx * stepLen;
      this.y += stepDy;
      this.z += fz * stepLen;
      const cp =
        (opts.checkpointAtStart && i === 1) ||
        (opts.checkpointAtEnd && i === steps) ||
        opts.checkpointAtStep === i;
      this.stations.push({
        pos: [round1(this.x), round1(this.y), round1(this.z)],
        canyonWidth: round1(lerp(w0, w1, t)),
        wallHeight: round1(lerp(wh0, wh1, t)),
        bankingDeg: round1(lerp(b0, b1, t)),
        feature: feat,
        ...(cp ? { checkpoint: true } : {}),
        ...(opts.extra ?? {}),
      });
    }
    return this;
  }

  /**
   * Appends a smooth circular arc turning `angleDeg` (+ = right, - = left) over `totalLen` meters
   * across `steps` stations.
   */
  public arc(
    angleDeg: number,
    totalLen: number,
    steps: number,
    totalDy: number,
    opts: SegmentOpts
  ): this {
    if (Math.abs(angleDeg) < 0.01) {
      return this.straight(totalLen, steps, totalDy, opts);
    }
    const totalRad = (angleDeg * Math.PI) / 180;
    const radius = totalLen / Math.abs(totalRad);
    const sign = Math.sign(angleDeg); // +1 = right, -1 = left
    const [rx, rz] = this.right;
    // Circle center sits at `sign * radius` along `right`
    const cx = this.x + rx * sign * radius;
    const cz = this.z + rz * sign * radius;
    const startH = (this.headingDeg * Math.PI) / 180;
    const startY = this.y;

    const w0 = opts.canyonWidth;
    const w1 = opts.endWidth ?? w0;
    const wh0 = opts.wallHeight ?? 26;
    const wh1 = opts.endWallHeight ?? wh0;
    const b0 = opts.bankingDeg ?? 0;
    const b1 = opts.endBankingDeg ?? b0;
    const feat = opts.feature ?? 'normal';

    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const h = startH + totalRad * t;
      const curRx = Math.cos(h);
      const curRz = Math.sin(h);
      this.x = cx - curRx * sign * radius;
      this.z = cz - curRz * sign * radius;
      this.y = startY + totalDy * t;
      const cp =
        (opts.checkpointAtStart && i === 1) ||
        (opts.checkpointAtEnd && i === steps) ||
        opts.checkpointAtStep === i;
      this.stations.push({
        pos: [round1(this.x), round1(this.y), round1(this.z)],
        canyonWidth: round1(lerp(w0, w1, t)),
        wallHeight: round1(lerp(wh0, wh1, t)),
        bankingDeg: round1(lerp(b0, b1, t)),
        feature: feat,
        ...(cp ? { checkpoint: true } : {}),
        ...(opts.extra ?? {}),
      });
    }
    this.headingDeg += angleDeg;
    return this;
  }

  /**
   * Appends a verified split-route fork aligned to the current cursor `(x, y, z, headingDeg)`.
   * Automatically emits `fromStation`, main stations, `toStation`, and the `TrackForkDef`.
   * Set `mirror: true` to flip left/right sides (useful on loops to keep the wider branch outward).
   */
  public fork(
    id: ForkElementId,
    opts: {
      scaleFwd?: number;
      scaleLat?: number;
      mirror?: boolean;
      extraDy?: number;
      wallHeight?: number;
    } = {}
  ): this {
    const tpl = FORK_TEMPLATES[id];
    const sf = opts.scaleFwd ?? 1.0;
    const sl = (opts.scaleLat ?? 1.0) * (opts.mirror ? -1 : 1);
    const bankFlip = opts.mirror ? -1 : 1;
    const extraDy = opts.extraDy ?? 0;
    const defaultWall = opts.wallHeight ?? 28;
    const [fx, fz] = this.fwd;
    const [rx, rz] = this.right;
    // Advance 128m forward (1.35x of 95m) for the split station so it never duplicates
    // the previous station and scales cleanly with sf.
    const ox = this.x + fx * (128 * sf);
    const oy = this.y;
    const oz = this.z + fz * (128 * sf);

    const toStationDef = (pt: LocalForkPoint): TrackStationDef => {
      const pFrac = pt.fwd / tpl.mergeFwd;
      const wx = ox + rx * (pt.lat * sl) + fx * (pt.fwd * sf);
      const wz = oz + rz * (pt.lat * sl) + fz * (pt.fwd * sf);
      const wy = oy + pt.dy + extraDy * pFrac;
      const extra: Partial<TrackStationDef> = pt.extra ? { ...pt.extra } : {};
      if (extra.shelfOpenSide && opts.mirror) {
        extra.shelfOpenSide = extra.shelfOpenSide === 'right' ? 'left' : 'right';
      }
      if (extra.voidGapLengthM !== undefined) {
        extra.voidGapLengthM = Math.round(extra.voidGapLengthM * sf);
      }
      return {
        pos: [round1(wx), round1(wy), round1(wz)],
        canyonWidth: pt.w,
        wallHeight: pt.wall ?? defaultWall,
        bankingDeg: (pt.bank ?? 0) * bankFlip,
        feature: pt.feat,
        ...extra,
      };
    };

    // Split station at current cursor
    const fromStation = this.stations.length;
    this.stations.push({
      pos: [round1(ox), round1(oy), round1(oz)],
      canyonWidth: tpl.splitWidth,
      wallHeight: defaultWall,
      bankingDeg: 0,
      feature: 'fork_mouth',
    });

    // Main interior stations
    for (const pt of tpl.main) {
      this.stations.push(toStationDef(pt));
    }

    // Merge station
    const mx = ox + fx * (tpl.mergeFwd * sf);
    const mz = oz + fz * (tpl.mergeFwd * sf);
    const my = oy + tpl.mergeDy + extraDy;
    const toStation = this.stations.length;
    this.stations.push({
      pos: [round1(mx), round1(my), round1(mz)],
      canyonWidth: tpl.mergeWidth,
      wallHeight: defaultWall,
      bankingDeg: 0,
      feature: 'fork_mouth',
    });

    // Branch interior stations
    const branchStations = tpl.branch.map(toStationDef);
    this.forks.push({
      id,
      fromStation,
      toStation,
      stations: branchStations,
      mainFavors: tpl.mainFavors,
      branchFavors: tpl.branchFavors,
    });

    this.x = mx;
    this.y = my;
    this.z = mz;
    return this;
  }

  /** Marks the last pushed station as a checkpoint. */
  public markCheckpoint(): this {
    if (this.stations.length > 0) {
      this.stations[this.stations.length - 1].checkpoint = true;
    }
    return this;
  }

  /**
   * Appends a smooth Hermite return curve from current `(x, y, z, headingDeg)` back to
   * a target closing point `(tx, ty, tz)` heading `targetHeadingDeg` (excluding the final
   * target point itself so `isLoop: true` wraps seamlessly back to station 0).
   */
  public closeLoopTo(
    tx: number,
    ty: number,
    tz: number,
    targetHeadingDeg: number,
    steps: number,
    opts: SegmentOpts & { tangentScale?: number }
  ): this {
    const p0x = this.x;
    const p0y = this.y;
    const p0z = this.z;
    const dist = Math.hypot(tx - p0x, tz - p0z);
    const tScale = (opts.tangentScale ?? 1.15) * dist;
    const [f0x, f0z] = this.fwd;
    const thRad = (targetHeadingDeg * Math.PI) / 180;
    const f1x = Math.sin(thRad);
    const f1z = -Math.cos(thRad);
    const m0x = f0x * tScale;
    const m0z = f0z * tScale;
    const m1x = f1x * tScale;
    const m1z = f1z * tScale;

    const w0 = opts.canyonWidth;
    const w1 = opts.endWidth ?? w0;
    const wh0 = opts.wallHeight ?? 24;
    const wh1 = opts.endWallHeight ?? wh0;
    const b0 = opts.bankingDeg ?? 0;
    const b1 = opts.endBankingDeg ?? 0;
    const feat = opts.feature ?? 'normal';

    for (let i = 1; i <= steps; i++) {
      const t = i / (steps + 1);
      const t2 = t * t;
      const t3 = t2 * t;
      const h00 = 2 * t3 - 3 * t2 + 1;
      const h10 = t3 - 2 * t2 + t;
      const h01 = -2 * t3 + 3 * t2;
      const h11 = t3 - t2;
      const px = h00 * p0x + h10 * m0x + h01 * tx + h11 * m1x;
      const pz = h00 * p0z + h10 * m0z + h01 * tz + h11 * m1z;
      const py = lerp(p0y, ty, t);
      const cp =
        (opts.checkpointAtStart && i === 1) ||
        (opts.checkpointAtEnd && i === steps) ||
        opts.checkpointAtStep === i;
      this.stations.push({
        pos: [round1(px), round1(py), round1(pz)],
        canyonWidth: round1(lerp(w0, w1, t)),
        wallHeight: round1(lerp(wh0, wh1, t)),
        bankingDeg: round1(lerp(b0, b1, t)),
        feature: i === steps ? 'finish_basin' : feat,
        ...(cp ? { checkpoint: true } : {}),
        ...(opts.extra ?? {}),
      });
    }
    this.x = tx;
    this.y = ty;
    this.z = tz;
    this.headingDeg = targetHeadingDeg;
    return this;
  }

  public build(): { stations: TrackStationDef[]; forks?: TrackForkDef[] } {
    return this.forks.length > 0
      ? { stations: this.stations, forks: this.forks }
      : { stations: this.stations };
  }
}
