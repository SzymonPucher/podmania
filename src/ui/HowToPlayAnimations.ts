import { t as tr } from '../i18n';
import { POD_CONFIG } from '../pod/PodConfig';

export type HowToPlayTabId =
  | 'controls'
  | 'turning'
  | 'overheating'
  | 'hull'
  | 'landings_boost'
  | 'landings_avoid'
  | 'configs';

export type HowToPlaySceneId =
  | 'controls_keyboard'
  | 'controls_mobile'
  | 'controls_xbox'
  | 'turning'
  | 'overheating'
  | 'hull'
  | 'landings_boost'
  | 'landings_avoid'
  | 'configs_stock'
  | 'configs_nitro'
  | 'configs_cooled'
  | 'configs_flying';

export interface HowToPlaySubOption {
  id: HowToPlaySceneId;
  label: string;
}

export interface HowToPlayTopic {
  id: HowToPlayTabId;
  tabLabel: string;
  title: string;
  defaultScene: HowToPlaySceneId;
  subOptions?: HowToPlaySubOption[];
  takeaways: Partial<Record<HowToPlaySceneId, string[]>>;
}

export interface FrameRenderResult {
  phaseText: string;
  phaseTone: 'neutral' | 'amber' | 'cyan' | 'green' | 'red';
  progress: number;
}

const COAST_OFF_SEC = POD_CONFIG.minEnginesOffSec;
const FLARE_WINDOW_MS = Math.round(POD_CONFIG.thrustFlareWindowSec * 1000);
const HIGH_AIR_CLEARANCE_M = POD_CONFIG.highAirDamageClearance;
const TAKEOFF_GRACE_SEC = POD_CONFIG.takeoffThrustGraceSec;

/** Values filled into the `{placeholders}` of the How to Play copy. */
export const HOW_TO_PLAY_PARAMS: Record<string, number> = {
  coast: COAST_OFF_SEC,
  flare: FLARE_WINDOW_MS,
  highAir: HIGH_AIR_CLEARANCE_M,
  grace: TAKEOFF_GRACE_SEC,
  nitroTank: POD_CONFIG.nitroTankSec,
  nitroMult: POD_CONFIG.nitroPowerMult,
  nitroWeight: Math.round((1 - POD_CONFIG.nitroWeightScale) * 100),
  nitroHeat: POD_CONFIG.nitroOverheatRate,
  nitroVector: Math.round(POD_CONFIG.nitroVectorBoostScale * 100),
  nitroHull: POD_CONFIG.nitroHullDamageRate,
  nitroHullFull: Math.round(POD_CONFIG.nitroHullDamageRate * POD_CONFIG.nitroTankSec),
  coolHeat: Math.round((1 - POD_CONFIG.cooledPassiveHeatRateMult) * 100),
  coolCool: Math.round((POD_CONFIG.cooledPassiveCoolRateMult - 1) * 100),
  coolTank: POD_CONFIG.coolantTankSec,
  coolantRate: POD_CONFIG.coolantCoolRate,
  coolPower: Math.round((POD_CONFIG.coolantPowerMult - 1) * 100),
  coolWeight: Math.round((1 - POD_CONFIG.cooledWeightScale) * 100),
  coolVector: Math.round(POD_CONFIG.cooledVectorBoostScale * 100),
  flyWeight: Math.round((1 - POD_CONFIG.flyingSpeedScale) * 100),
};

export const HOW_TO_PLAY_TOPICS: HowToPlayTopic[] = [
  {
    id: 'controls',
    tabLabel: 'Controls',
    title: 'Twin-Engine Control Scheme',
    defaultScene: 'controls_keyboard',
    subOptions: [
      { id: 'controls_keyboard', label: 'Keyboard' },
      { id: 'controls_mobile', label: 'Mobile Touch' },
      { id: 'controls_xbox', label: 'Xbox Controller' },
    ],
    takeaways: {
      controls_keyboard: [
        '<strong>Left Engine:</strong> <kbd>A</kbd> -30% (Reverse) · <kbd>S</kbd> 30% · <kbd>D</kbd> 70% · <kbd>F</kbd> 100% · Release = 0%.',
        '<strong>Right Engine:</strong> <kbd>K</kbd> 100% · <kbd>L</kbd> 70% · <kbd>;</kbd> 30% · <kbd>\'</kbd> -30% (Reverse) · Release = 0%.',
        '<strong>Mod Tank:</strong> Hold <kbd>Space</kbd> for Nitro Boost or Engine Coolant (if equipped).',
        '<strong>Quick Keys:</strong> <kbd>Backspace</kbd> Last CP · <kbd>R</kbd> Restart · <kbd>H</kbd> Minimal HUD · <kbd>Esc</kbd> Pause.',
      ],
      controls_mobile: [
        '<strong>Twin Sliders:</strong> Left &amp; right screen halves control each engine independently. Higher = more thrust; release = 0%.',
        '<strong>Full Snap &amp; Reverse:</strong> Top 20% of each rail snaps to <strong>100%</strong>; sliding below the bottom notch engages <strong>-30% Reverse</strong>.',
        '<strong>Center Mod Zone:</strong> Slide either finger inward past the dashed line to activate <strong>Nitro</strong> or <strong>Coolant</strong> while keeping throttle.',
      ],
      controls_xbox: [
        '<strong>Left Stick (Up / Down):</strong> Smoothly controls <strong>Left Engine</strong> from <strong>0% to 100%</strong> forward, or pull down for <strong>-30% Reverse</strong>. Center = 0%.',
        '<strong>Right Stick (Up / Down):</strong> Smoothly controls <strong>Right Engine</strong> from <strong>0% to 100%</strong> forward, or pull down for <strong>-30% Reverse</strong>. Center = 0%.',
        '<strong>Mod Tank:</strong> Hold <kbd>RB</kbd> (Right Bumper) to activate <strong>Nitro Boost</strong> or <strong>Engine Coolant</strong> (if equipped).',
        '<strong>Quick Buttons:</strong> <kbd>View</kbd> Last Checkpoint · <kbd>Menu</kbd> Pause / Resume.',
        '<strong>Menus:</strong> <kbd>D-Pad</kbd> / <kbd>Left Stick</kbd> Navigate · <kbd>A</kbd> Select · <kbd>B</kbd> Back · <kbd>LB</kbd>/<kbd>RB</kbd> Tabs · <kbd>Right Stick</kbd> Scroll.',
      ],
    },
  },
  {
    id: 'turning',
    tabLabel: 'Turning',
    title: 'Differential-Thrust Turning',
    defaultScene: 'turning',
    takeaways: {
      turning: [
        '<strong>No Steering Wheel:</strong> You turn strictly by creating a thrust difference between your Left and Right engines.',
        '<strong>Push Outside, Cut Inside:</strong> More <strong>Right</strong> thrust turns <strong>Left</strong> (and vice versa). The pod leans into the turn for extra carving grip.',
        '<strong>Hairpin Airbrake:</strong> Drop the inside engine to <strong>0%</strong> or <strong>-30% Reverse</strong> while keeping the outside at 100% to whip around tight corners.',
        '<strong>Mid-Air Physics:</strong> Thrusters apply full thrust and rotation in mid-air, curving your flight path in an arc (standard engines still take high-air overload damage).',
      ],
    },
  },
  {
    id: 'overheating',
    tabLabel: 'Overheating',
    title: 'Engine Heat & Lockout',
    defaultScene: 'overheating',
    takeaways: {
      overheating: [
        '<strong>Independent Heat:</strong> Each engine tracks heat from 0% to 100%. Heat scales smoothly above <strong>80%</strong> thrust (<strong>0%/s</strong>) up to <strong>+10%/s</strong> at <strong>100%</strong>.',
        '<strong>Overheat Penalty:</strong> Hitting <strong>100%</strong> deals <strong>-10% Hull</strong> and locks that engine to <strong>0%</strong> until it cools back down to <strong>70%</strong>.',
        '<strong>Cooling Rates:</strong> Scales smoothly with throttle: <strong>70%</strong> cools <strong>-5%/s</strong> · <strong>30%</strong> cools <strong>-10%/s</strong> · <strong>0%</strong> cools <strong>-20%/s</strong>. Water fords &amp; Coolant speed this up.',
      ],
    },
  },
  {
    id: 'hull',
    tabLabel: 'Hull Integrity',
    title: 'Hull Integrity & Speed Tiers',
    defaultScene: 'hull',
    takeaways: {
      hull: [
        '<strong>Performance Penalties:</strong> Dropping below <strong>75%</strong> cuts speed &amp; accel by <strong>-5%</strong>, below <strong>50%</strong> by <strong>-10%</strong>, and below <strong>25%</strong> by <strong>-20%</strong>.',
        '<strong>0% = Wrecked:</strong> Reaching 0% triggers Rapid Unscheduled Disassembly. Respawn at your last checkpoint (<kbd>Backspace</kbd>) to restore 100% hull.',
        '<strong>Watch Out For:</strong> Un-flared landings, firing standard engines high in mid-air, overheats (-10%), wall scrapes, and &gt;200 km/h head-on hits.',
      ],
    },
  },
  {
    id: 'landings_boost',
    tabLabel: 'Safe Landing & Boost',
    title: 'Safe Landing & Vector Boost',
    defaultScene: 'landings_boost',
    takeaways: {
      landings_boost: [
        '<strong>1. Shut Off Mid-Air ({coast}s Cooldown):</strong> Cut <strong>both</strong> boosters to <strong>0%</strong> for at least <strong>{coast}s</strong> until <em>COAST READY</em>. Firing above {highAir}m (after {grace}s grace) damages your hull and resets the timer.',
        '<strong>2. Ignite Within {flare} ms Before Touchdown:</strong> Turn <strong>both</strong> boosters back on in the final <strong>{flare} ms</strong> before hitting the ground for <strong>0% damage</strong> and a <strong>Vector Boost</strong>.',
        '<strong>Any Forward % Works:</strong> You do <em>not</em> need 100% — any forward thrust on both engines (30%, 70%, 100%, or touch >0%) triggers a safe landing, with higher % giving a stronger speed boost.',
        '<strong>Flying Engines Mod:</strong> Prevents airborne booster damage and skips the cooldown (keep boosters on to land safely, without Vector Boost).',
      ],
    },
  },
  {
    id: 'landings_avoid',
    tabLabel: 'Air Damage & Crashes',
    title: 'Air Damage & Crashes',
    defaultScene: 'landings_avoid',
    takeaways: {
      landings_avoid: [
        '<strong>Airborne Booster Damage:</strong> Using standard boosters mid-air above <strong>{highAir}m</strong> (after {grace}s takeoff grace) damages your hull continuously and resets the <strong>{coast}s</strong> cooldown.',
        '<strong>Missed {flare} ms Flare:</strong> Landing without both boosters active (or before the {coast}s cooldown finishes) causes <strong>-6% to -55%</strong> hull damage and scrubs <strong>35%</strong> speed.',
      ],
    },
  },
  {
    id: 'configs',
    tabLabel: 'Pod Configs',
    title: 'Pod Configurations & Mods',
    defaultScene: 'configs_stock',
    subOptions: [
      { id: 'configs_stock', label: 'Stock' },
      { id: 'configs_nitro', label: 'Nitro' },
      { id: 'configs_cooled', label: 'Cooling' },
      { id: 'configs_flying', label: 'Flying' },
    ],
    takeaways: {
      configs_stock: [
        '<strong class="htp-bonus">Zero Weight Penalty:</strong> <span class="htp-bonus">Full <strong>100%</strong> base acceleration &amp; top speed (~517 km/h) — fastest baseline of all pods.</span>',
        '<strong class="htp-bonus">Full Vector Boost:</strong> <span class="htp-bonus">Executing a clean 0.2s mid-air cut + pre-touchdown flare grants <strong>100% Vector Landing Boost</strong>.</span>',
        '<strong class="htp-tradeoff">Trade-off:</strong> <span class="htp-tradeoff">No <kbd>Space</kbd> / <kbd>RB</kbd> mod tank, and standard engines take airborne overload damage above <strong>{highAir}m</strong>.</span>',
      ],
      configs_nitro: [
        '<strong class="htp-bonus">{nitroTank}s Nitro Tank (Lap Refill):</strong> <span class="htp-bonus">Hold <kbd>Space</kbd> (or <kbd>RB</kbd> / center mod zone) for <strong>{nitroMult}x applied engine power</strong> (e.g. 200% at 100%, 140% at 70%). Refills on each new lap.</span>',
        '<strong class="htp-tradeoff">Trade-off — Weight, Heat &amp; Landings:</strong> <span class="htp-tradeoff"><strong>-{nitroWeight}%</strong> base accel &amp; top speed, <strong>+{nitroHeat}%/s</strong> heat while active, and <strong>{nitroVector}%</strong> Vector Landing Boost.</span>',
        '<strong class="htp-tradeoff">Trade-off — Hull Burn:</strong> <span class="htp-tradeoff">Deals <strong>-{nitroHull}%/s</strong> hull damage while firing nitro (up to <strong>-{nitroHullFull}%</strong> for a full tank) — use in controlled bursts.</span>',
      ],
      configs_cooled: [
        '<strong class="htp-bonus">Passive Thermal Shielding:</strong> <span class="htp-bonus"><strong>-{coolHeat}%</strong> slower heat buildup and <strong>+{coolCool}%</strong> faster passive cooling at all times.</span>',
        '<strong class="htp-bonus">{coolTank}s Cryo-Coolant Tank (Lap Refill):</strong> <span class="htp-bonus">Hold <kbd>Space</kbd> (or <kbd>RB</kbd> / center mod zone) for <strong>-{coolantRate}%/s</strong> heat on both engines and an overdrive of <strong>+{coolPower}%</strong> engine power. Refills on each new lap.</span>',
        '<strong class="htp-tradeoff">Trade-off — Weight &amp; Landings:</strong> <span class="htp-tradeoff"><strong>-{coolWeight}%</strong> base acceleration &amp; top speed and <strong>{coolVector}%</strong> Vector Landing Boost.</span>',
      ],
      configs_flying: [
        '<strong class="htp-bonus">Aero Uplift &amp; Air Control:</strong> <span class="htp-bonus">Engine thrust generates lift for longer jumps, with <strong>35%</strong> stronger mid-air steering and less sideways drift. Cut engines to drop faster.</span>',
        '<strong class="htp-bonus">Wing Grip:</strong> <span class="htp-bonus"><strong>10%</strong> better steering and grip when cornering on the ground.</span>',
        '<strong class="htp-bonus">Zero Mid-Air Damage:</strong> <span class="htp-bonus">Stabilized aero-turbines let you fire thrusters freely in mid-air to steer and accelerate with <strong>0%</strong> overload damage.</span>',
        '<strong class="htp-bonus">Airborne Speed Gains:</strong> <span class="htp-bonus">Allows you to utilize low-drag airborne acceleration to push well past grounded top speed through big air.</span>',
        '<strong class="htp-bonus">No {coast}s Cooldown Needed:</strong> <span class="htp-bonus">Keep boosters on through jumps and land safely without cutting engines.</span>',
        '<strong class="htp-tradeoff">Trade-off — Speed &amp; Landings:</strong> <span class="htp-tradeoff"><strong>-{flyWeight}%</strong> base accel &amp; top speed (~476 km/h) and disables <strong>Vector Landing Boost</strong> on touchdown.</span>',
      ],
    },
  },
];

const C = {
  bg: '#090e17',
  grid: 'rgba(148, 163, 184, 0.08)',
  panel: 'rgba(15, 23, 42, 0.85)',
  border: 'rgba(255, 255, 255, 0.14)',
  text: '#f8fafc',
  muted: '#94a3b8',
  amber: '#f59e0b',
  gold: '#fbbf24',
  cyan: '#38bdf8',
  green: '#34d399',
  lightGreen: '#86efac',
  red: '#f87171',
  lightRed: '#fca5a5',
  orange: '#f97316',
  plasma: '#e040fb',
};

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scrollOffset = 0
): void {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, w, h);

  const step = 32;
  ctx.strokeStyle = C.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= w; x += step) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, h);
  }
  const yStart = ((scrollOffset % step) + step) % step;
  for (let y = yStart; y <= h; y += step) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
  }
  ctx.stroke();
}

function drawGaugeBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  frac: number,
  color: string,
  label: string,
  valText: string
): void {
  ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = C.muted;
  ctx.textAlign = 'left';
  ctx.fillText(tr(label).toUpperCase(), x, y - 5);

  ctx.fillStyle = C.text;
  ctx.textAlign = 'right';
  ctx.fillText(valText, x + w, y - 5);

  drawRoundedRect(ctx, x, y, w, h, h * 0.5);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.fill();

  const fillW = Math.max(0, Math.min(1, frac)) * w;
  if (fillW > 0.5) {
    drawRoundedRect(ctx, x, y, fillW, h, h * 0.5);
    ctx.fillStyle = color;
    ctx.fill();
  }
}

interface TopDownPodOpts {
  cx: number;
  cy: number;
  angle: number;
  scale?: number;
  pLeft: number;
  pRight: number;
  heatLeft?: number;
  heatRight?: number;
  cockpitSwing?: number;
  roll?: number;
  nitro?: boolean;
  boost?: boolean;
  vibration?: number;
  timeSec: number;
}

function drawPodTopDown(
  ctx: CanvasRenderingContext2D,
  opts: TopDownPodOpts
): void {
  const {
    cx,
    cy,
    angle,
    scale = 1,
    pLeft,
    pRight,
    heatLeft = 0,
    heatRight = 0,
    cockpitSwing = 0,
    roll = 0,
    nitro = false,
    boost = false,
    vibration = 0,
    timeSec,
  } = opts;

  const vibX = vibration > 0 ? Math.sin(timeSec * 57) * vibration : 0;
  const vibY = vibration > 0 ? Math.cos(timeSec * 63) * vibration : 0;

  ctx.save();
  ctx.translate(cx + vibX, cy + vibY);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  const engSpread = 22 * (1 - Math.abs(roll) * 0.16);
  const engY = -18;
  const cockX = cockpitSwing * 18;
  const cockY = 30 + Math.abs(cockpitSwing) * 4;

  // Tether cables from engines to cockpit
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.65)';
  ctx.lineWidth = 2;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * engSpread, engY + 14);
    ctx.quadraticCurveTo(
      side * engSpread * 0.55 + cockX * 0.35,
      (engY + 14 + cockY) * 0.5,
      cockX + side * 4,
      cockY - 8
    );
    ctx.stroke();
  }

  // Crackling magenta plasma binder between engine tips
  ctx.strokeStyle = C.plasma;
  ctx.lineWidth = 2.5;
  ctx.shadowColor = C.plasma;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  const segs = 7;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const bx = lerp(-engSpread + 4, engSpread - 4, t);
    const jitter =
      i === 0 || i === segs
        ? 0
        : Math.sin(timeSec * 28 + i * 3.7) * 3.2;
    const by = engY - 12 + jitter;
    if (i === 0) ctx.moveTo(bx, by);
    else ctx.lineTo(bx, by);
  }
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Draw left & right engines
  const drawEngine = (side: -1 | 1, power: number, heat: number) => {
    const ex = side * engSpread;
    const ey = engY - power * 4;

    // Exhaust plume (back) or reverse puff (front)
    if (power > 0.04) {
      const plumeLen = (14 + power * 34) * (nitro || boost ? 1.45 : 1);
      const grad = ctx.createLinearGradient(ex, ey + 18, ex, ey + 18 + plumeLen);
      grad.addColorStop(
        0,
        nitro ? '#ec4899' : boost ? C.cyan : C.gold
      );
      grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(ex - 5, ey + 18);
      ctx.lineTo(ex + 5, ey + 18);
      ctx.lineTo(
        ex + Math.sin(timeSec * 40 + side) * 2,
        ey + 18 + plumeLen
      );
      ctx.closePath();
      ctx.fill();
    } else if (power < -0.04) {
      const revLen = 18;
      const grad = ctx.createLinearGradient(ex, ey - 18, ex, ey - 18 - revLen);
      grad.addColorStop(0, C.red);
      grad.addColorStop(1, 'rgba(248, 113, 113, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(ex - 6, ey - 18);
      ctx.lineTo(ex + 6, ey - 18);
      ctx.lineTo(ex, ey - 18 - revLen);
      ctx.closePath();
      ctx.fill();
    }

    // Nacelle body
    const heatMix = clamp01(heat / 100);
    const bodyColor =
      heatMix > 0.75
        ? '#ef4444'
        : heatMix > 0.45
          ? '#f97316'
          : '#cbd5e1';
    drawRoundedRect(ctx, ex - 6.5, ey - 18, 13, 36, 5);
    ctx.fillStyle = bodyColor;
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Intake nosecone
    ctx.fillStyle = nitro ? '#f97316' : '#38bdf8';
    ctx.beginPath();
    ctx.arc(ex, ey - 14, 3.2, 0, Math.PI * 2);
    ctx.fill();
  };

  drawEngine(-1, pLeft, heatLeft);
  drawEngine(1, pRight, heatRight);

  // Trailing cockpit
  ctx.save();
  ctx.translate(cockX, cockY);
  ctx.rotate(cockpitSwing * 0.35);
  drawRoundedRect(ctx, -8, -12, 16, 24, 7);
  ctx.fillStyle = '#e2e8f0';
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Canopy
  drawRoundedRect(ctx, -4.5, -5, 9, 10, 4);
  ctx.fillStyle = C.cyan;
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawKeycap(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  keyLabel: string,
  subLabel: string,
  state: 'idle' | 'pos' | 'rev' | 'mod'
): void {
  drawRoundedRect(ctx, x, y, w, h, 7);
  if (state === 'pos') {
    ctx.fillStyle = 'rgba(245, 158, 11, 0.38)';
    ctx.strokeStyle = C.amber;
  } else if (state === 'rev') {
    ctx.fillStyle = 'rgba(248, 113, 113, 0.38)';
    ctx.strokeStyle = C.red;
  } else if (state === 'mod') {
    ctx.fillStyle = 'rgba(249, 115, 22, 0.38)';
    ctx.strokeStyle = C.orange;
  } else {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  }
  ctx.fill();
  ctx.lineWidth = state === 'idle' ? 1 : 2;
  ctx.stroke();

  const isNarrow = w < 36;
  ctx.textAlign = 'center';
  ctx.fillStyle = C.text;
  ctx.font = `800 ${isNarrow ? 11 : 13}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillText(keyLabel, x + w * 0.5, y + h * (subLabel ? 0.46 : 0.58));

  if (subLabel) {
    ctx.fillStyle = state === 'idle' ? C.muted : '#fef3c7';
    ctx.font = `600 ${isNarrow ? 8 : 9.5}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillText(subLabel, x + w * 0.5, y + h * 0.8);
  }
}

/* -------------------------------------------------------------------------- */
/*  Scene 1A: Controls — Keyboard                                             */
/* -------------------------------------------------------------------------- */
function renderControlsKeyboard(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number
): FrameRenderResult {
  const dur = 8.4;
  const t = timeSec % dur;
  const progress = t / dur;

  // Beats:
  // 0.0-2.0: Full thrust F + K
  // 2.0-4.2: Stepped throttle D + L (70%) -> S + ; (30%) -> A + ' (-30% rev)
  // 4.2-6.4: Differential carve F (100%) + ; (30%) -> turns RIGHT
  // 6.4-8.4: Spacebar Nitro/Coolant + F + K
  let pL = 0;
  let pR = 0;
  let activeL = '';
  let activeR = '';
  let spaceOn = false;
  let podAngle = 0;
  let swing = 0;
  let phaseText = 'FULL THRUST: F + K';
  let phaseTone: FrameRenderResult['phaseTone'] = 'amber';

  if (t < 2.0) {
    pL = 1;
    pR = 1;
    activeL = 'F';
    activeR = 'K';
    phaseText = 'FULL THRUST: F (100%) + K (100%)';
    phaseTone = 'amber';
  } else if (t < 2.8) {
    pL = 0.7;
    pR = 0.7;
    activeL = 'D';
    activeR = 'L';
    phaseText = 'CRUISE / COOL: D (70%) + L (70%)';
    phaseTone = 'cyan';
  } else if (t < 3.5) {
    pL = 0.3;
    pR = 0.3;
    activeL = 'S';
    activeR = ';';
    phaseText = 'LIGHT THRUST: S (30%) + ; (30%)';
    phaseTone = 'cyan';
  } else if (t < 4.3) {
    pL = -0.3;
    pR = -0.3;
    activeL = 'A';
    activeR = "'";
    phaseText = 'REVERSE AIRBRAKE: A (-30%) + \' (-30%)';
    phaseTone = 'red';
  } else if (t < 6.4) {
    pL = 1.0;
    pR = 0.3;
    activeL = 'F';
    activeR = ';';
    const turnEase = Math.sin(clamp01((t - 4.3) / 2.1) * Math.PI);
    podAngle = turnEase * 0.42;
    swing = -turnEase * 0.65;
    phaseText = 'TURN RIGHT: LEFT HIGH (F) + RIGHT LOW (;)';
    phaseTone = 'green';
  } else {
    pL = 1.0;
    pR = 1.0;
    activeL = 'F';
    activeR = 'K';
    spaceOn = true;
    phaseText = 'MOD TANK: HOLD SPACE (NITRO / COOLANT)';
    phaseTone = 'amber';
  }

  drawBackdrop(ctx, w, h, t * 140);

  const isCompact = w < 480;

  // Pod preview in upper-center
  drawPodTopDown(ctx, {
    cx: w * 0.5,
    cy: isCompact ? h * 0.30 : h * 0.29,
    angle: podAngle,
    scale: isCompact ? 0.72 : 1.02,
    pLeft: pL,
    pRight: pR,
    cockpitSwing: swing,
    nitro: spaceOn,
    timeSec,
  });

  // Left & Right Keycap Clusters
  const gap = isCompact ? 3 : 6;
  const centerGap = isCompact ? 14 : 44;
  const sidePad = isCompact ? 10 : 20;
  const maxKeyW = Math.floor((w - sidePad * 2 - centerGap - gap * 6) / 8);
  const keyW = Math.max(24, Math.min(48, maxKeyW));
  const keyH = isCompact ? 36 : 44;
  const clusterW = keyW * 4 + gap * 3;
  const yKeys = isCompact ? h * 0.56 : h * 0.54;
  const leftStartX = w * 0.5 - clusterW - centerGap * 0.5;
  const rightStartX = w * 0.5 + centerGap * 0.5;

  ctx.font = `800 ${isCompact ? 9 : 10}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = C.muted;
  ctx.textAlign = 'left';
  ctx.fillText(tr('LEFT ENGINE'), leftStartX, yKeys - 7);
  ctx.textAlign = 'right';
  ctx.fillText(tr('RIGHT ENGINE'), rightStartX + clusterW, yKeys - 7);

  const leftKeys = [
    { k: 'A', s: '-30%', rev: true },
    { k: 'S', s: '30%', rev: false },
    { k: 'D', s: '70%', rev: false },
    { k: 'F', s: '100%', rev: false },
  ];
  leftKeys.forEach((item, i) => {
    const isAct = activeL === item.k;
    drawKeycap(
      ctx,
      leftStartX + i * (keyW + gap),
      yKeys,
      keyW,
      keyH,
      item.k,
      item.s,
      isAct ? (item.rev ? 'rev' : 'pos') : 'idle'
    );
  });

  const rightKeys = [
    { k: 'K', s: '100%', rev: false },
    { k: 'L', s: '70%', rev: false },
    { k: ';', s: '30%', rev: false },
    { k: "'", s: '-30%', rev: true },
  ];
  rightKeys.forEach((item, i) => {
    const isAct = activeR === item.k;
    drawKeycap(
      ctx,
      rightStartX + i * (keyW + gap),
      yKeys,
      keyW,
      keyH,
      item.k,
      item.s,
      isAct ? (item.rev ? 'rev' : 'pos') : 'idle'
    );
  });

  // Spacebar
  const spaceW = Math.min(240, isCompact ? w * 0.58 : w * 0.42);
  const spaceH = isCompact ? 29 : 34;
  drawKeycap(
    ctx,
    w * 0.5 - spaceW * 0.5,
    yKeys + keyH + (isCompact ? 9 : 12),
    spaceW,
    spaceH,
    'SPACE',
    tr('Nitro / Coolant'),
    spaceOn ? 'mod' : 'idle'
  );

  return { phaseText, phaseTone, progress };
}

/* -------------------------------------------------------------------------- */
/*  Scene 1B: Controls — Mobile Touch                                         */
/* -------------------------------------------------------------------------- */
function renderControlsMobile(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number
): FrameRenderResult {
  const dur = 8.4;
  const t = timeSec % dur;
  const progress = t / dur;

  drawBackdrop(ctx, w, h, t * 90);

  const isCompact = w < 480;

  // Stylized phone frame (leave clearance for top phase & live badges)
  const phoneW = Math.min(w - (isCompact ? 16 : 40), 440);
  const py = isCompact ? 34 : 26;
  const phoneH = Math.max(140, h - py - 12);
  const px = (w - phoneW) * 0.5;

  drawRoundedRect(ctx, px, py, phoneW, phoneH, isCompact ? 14 : 16);
  ctx.fillStyle = 'rgba(13, 19, 30, 0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Center divider & mid-zone lines (29% / 71%)
  const midL = px + phoneW * 0.29;
  const midR = px + phoneW * 0.71;
  ctx.setLineDash([5, 5]);
  ctx.strokeStyle = 'rgba(249, 115, 22, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(midL, py + 18);
  ctx.lineTo(midL, py + phoneH - 14);
  ctx.moveTo(midR, py + 18);
  ctx.lineTo(midR, py + phoneH - 14);
  ctx.stroke();
  ctx.setLineDash([]);

  // Left & Right rails
  const railTop = py + phoneH * 0.16;
  const railBot = py + phoneH * 0.9;
  const railZero = py + phoneH * 0.77;
  const railFull = railTop + (railBot - railTop) * 0.2;
  const railInset = isCompact ? 16 : 22;
  const railLX = px + railInset;
  const railRX = px + phoneW - railInset;

  for (const rx of [railLX, railRX]) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = isCompact ? 2.5 : 3;
    ctx.beginPath();
    ctx.moveTo(rx, railTop);
    ctx.lineTo(rx, railBot);
    ctx.stroke();

    // Zero notch
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rx - 5, railZero);
    ctx.lineTo(rx + 5, railZero);
    ctx.stroke();
  }

  ctx.font = `700 ${isCompact ? 8 : 9}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = C.muted;
  ctx.textAlign = 'left';
  const lblX = railLX + (isCompact ? 7 : 10);
  ctx.fillText(isCompact ? '100%' : tr('100% SNAP'), lblX, railFull + 3);
  ctx.fillText(isCompact ? '0%' : tr('0% NEUTRAL'), lblX, railZero + 3);
  ctx.fillText(isCompact ? '-30%' : tr('-30% REV'), lblX, railBot + 3);

  // Animate two fingers
  let fLX = px + phoneW * 0.15;
  let fLY = railZero;
  let fRX = px + phoneW * 0.85;
  let fRY = railZero;
  let inMid = false;
  let pL = 0;
  let pR = 0;
  let phaseText = 'SLIDE UP FOR THROTTLE';
  let phaseTone: FrameRenderResult['phaseTone'] = 'amber';

  if (t < 2.2) {
    const k = smoothstep(0.1, 1.4, t);
    fLY = lerp(railZero, railFull - 8, k);
    fRY = lerp(railZero, railFull - 8, k);
    pL = k;
    pR = k;
    phaseText = 'SLIDE UP: TOP 20% SNAPS TO 100%';
    phaseTone = 'amber';
  } else if (t < 4.3) {
    const k = smoothstep(2.2, 3.2, t);
    fLY = lerp(railFull - 8, railBot, k);
    fRY = railFull - 8;
    pL = lerp(1, -0.3, k);
    pR = 1;
    phaseText = 'BELOW NOTCH: -30% REVERSE (SHARP LEFT)';
    phaseTone = 'red';
  } else if (t < 6.5) {
    const kUp = smoothstep(4.3, 4.7, t);
    const kIn = smoothstep(4.65, 5.45, t);
    fLY = lerp(railBot, railFull, kUp);
    fRY = railFull;
    fLX = lerp(px + phoneW * 0.15, px + phoneW * 0.36, kIn);
    pL = lerp(-0.3, 1, kUp);
    pR = 1;
    inMid = kIn > 0.6;
    phaseText = 'SLIDE INWARD: ACTIVATE NITRO / COOLANT';
    phaseTone = 'amber';
  } else {
    fLY = railZero;
    fRY = railZero;
    pL = 0;
    pR = 0;
    phaseText = 'RELEASE FINGER = 0% IDLE';
    phaseTone = 'cyan';
  }

  // Rail fills
  const drawRailFill = (rx: number, p: number) => {
    ctx.lineWidth = 4;
    if (p > 0.02) {
      ctx.strokeStyle = inMid ? C.orange : p >= 0.99 ? C.amber : '#fff';
      ctx.beginPath();
      ctx.moveTo(rx, railZero);
      ctx.lineTo(rx, lerp(railZero, railTop, p));
      ctx.stroke();
    } else if (p < -0.02) {
      ctx.strokeStyle = C.red;
      ctx.beginPath();
      ctx.moveTo(rx, railZero);
      ctx.lineTo(rx, lerp(railZero, railBot, Math.abs(p) / 0.3));
      ctx.stroke();
    }
  };
  drawRailFill(railLX, pL);
  drawRailFill(railRX, pR);

  // Pod in center of phone — turn gradually in proportion to differential thrust
  const turnFactor = Math.max(-1, Math.min(1, (pL - pR) / 1.3));
  const mobilePodScale = Math.min(0.86, Math.max(0.56, Math.min(phoneW / 380, phoneH / 205) * 0.86));
  drawPodTopDown(ctx, {
    cx: w * 0.5,
    cy: py + phoneH * 0.5,
    angle: turnFactor * 0.42,
    scale: mobilePodScale,
    pLeft: pL,
    pRight: pR,
    cockpitSwing: -turnFactor * 0.65,
    nitro: inMid,
    timeSec,
  });

  if (inMid) {
    ctx.font = `800 ${isCompact ? 9 : 10}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = C.orange;
    ctx.textAlign = 'center';
    ctx.fillText(isCompact ? tr('NITRO / COOL') : tr('NITRO / COOL ACTIVE'), w * 0.5, py + 16);
  }

  // Finger rings
  const fingerR = isCompact ? 12 : 17;
  const drawFinger = (fx: number, fy: number, active: boolean, rev: boolean, mod: boolean) => {
    ctx.beginPath();
    ctx.arc(fx, fy, fingerR, 0, Math.PI * 2);
    ctx.fillStyle = active ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.03)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = mod
      ? C.orange
      : rev
        ? C.red
        : active
          ? C.amber
          : 'rgba(255,255,255,0.35)';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(fx, fy, isCompact ? 2.5 : 3, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
  };

  drawFinger(fLX, fLY, t < 6.5, pL < 0, inMid);
  drawFinger(fRX, fRY, t < 6.5, pR < 0, false);

  return { phaseText, phaseTone, progress };
}

/* -------------------------------------------------------------------------- */
/*  Scene 1C: Controls — Xbox Controller                                      */
/* -------------------------------------------------------------------------- */
function renderControlsXbox(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number
): FrameRenderResult {
  const dur = 8.4;
  const t = timeSec % dur;
  const progress = t / dur;

  // Beats:
  // 0.0-2.1: Smooth push up on both sticks -> 100% Full Thrust
  // 2.1-3.9: Pull down on both sticks -> -30% Reverse Airbrake
  // 3.9-6.1: Left Stick UP (100%) + Right Stick LOW (25%) -> Carve Right
  // 6.1-8.4: Both Sticks UP (100%) + Hold RB -> Nitro / Coolant
  let stickL = 0; // +1 = up, -1 = down
  let stickR = 0;
  let rbHeld = false;
  let podAngle = 0;
  let swing = 0;
  let phaseText = 'FULL THRUST: PUSH BOTH STICKS UP';
  let phaseTone: FrameRenderResult['phaseTone'] = 'amber';

  if (t < 2.1) {
    const k = smoothstep(0.05, 0.9, t);
    stickL = k;
    stickR = k;
    phaseText = 'FULL THRUST: LEFT & RIGHT STICKS UP (100%)';
    phaseTone = 'amber';
  } else if (t < 3.9) {
    const k = smoothstep(2.1, 2.75, t);
    stickL = lerp(1, -1, k);
    stickR = lerp(1, -1, k);
    phaseText = 'REVERSE AIRBRAKE: PULL STICKS DOWN (-30%)';
    phaseTone = 'red';
  } else if (t < 6.1) {
    const k = smoothstep(3.9, 4.5, t);
    stickL = lerp(-1, 1, k);
    stickR = lerp(-1, 0.25, k);
    const turnEase = Math.sin(clamp01((t - 4.1) / 2.0) * Math.PI);
    podAngle = turnEase * 0.42;
    swing = -turnEase * 0.65;
    phaseText = 'CARVE RIGHT: LEFT STICK HIGH + RIGHT LOW';
    phaseTone = 'green';
  } else {
    const k = smoothstep(6.1, 6.6, t);
    stickL = 1;
    stickR = lerp(0.25, 1, k);
    rbHeld = t > 6.35;
    phaseText = 'MOD TANK: HOLD RB (NITRO / COOLANT)';
    phaseTone = 'amber';
  }

  const pL = stickL >= 0 ? stickL : stickL * 0.3;
  const pR = stickR >= 0 ? stickR : stickR * 0.3;

  drawBackdrop(ctx, w, h, t * 130);

  const isCompact = w < 480;

  // Pod preview in upper-center
  drawPodTopDown(ctx, {
    cx: w * 0.5,
    cy: isCompact ? h * 0.28 : h * 0.26,
    angle: podAngle,
    scale: isCompact ? 0.66 : 0.94,
    pLeft: pL,
    pRight: pR,
    cockpitSwing: swing,
    nitro: rbHeld,
    timeSec,
  });

  // Stylized Xbox Controller body in lower half
  const sideMargin = isCompact ? 46 : 68;
  const padW = Math.max(170, Math.min(w - sideMargin * 2, 320));
  const padH = Math.min(h * (isCompact ? 0.40 : 0.44), 112);
  const padX = (w - padW) * 0.5;
  const padY = isCompact ? h * 0.54 : h * 0.5;

  // Shoulder Bumpers (LB / RB) along top of controller
  const bumperW = padW * 0.28;
  const bumperH = isCompact ? 17 : 20;
  const lbX = padX + padW * 0.08;
  const rbX = padX + padW - padW * 0.08 - bumperW;
  const bumperY = padY - (isCompact ? 10 : 12);

  // LB (idle)
  drawRoundedRect(ctx, lbX, bumperY, bumperW, bumperH, 7);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 1.5;
  ctx.fill();
  ctx.stroke();
  ctx.font = `700 ${isCompact ? 9 : 10}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = C.muted;
  ctx.textAlign = 'center';
  ctx.fillText('LB', lbX + bumperW * 0.5, bumperY + (isCompact ? 11.5 : 13.5));

  // RB (Nitro / Coolant)
  drawRoundedRect(ctx, rbX, bumperY, bumperW, bumperH, 7);
  ctx.fillStyle = rbHeld ? 'rgba(249, 115, 22, 0.45)' : 'rgba(255, 255, 255, 0.08)';
  ctx.strokeStyle = rbHeld ? C.orange : 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = rbHeld ? 2.2 : 1.5;
  if (rbHeld) {
    ctx.shadowColor = C.orange;
    ctx.shadowBlur = 12;
  }
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.font = `800 ${isCompact ? 8.5 : 10}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = rbHeld ? '#fff' : C.text;
  ctx.fillText('RB · MOD', rbX + bumperW * 0.5, bumperY + (isCompact ? 11.5 : 13.5));

  // Main Controller Shell
  drawRoundedRect(ctx, padX, padY, padW, padH, isCompact ? 20 : 26);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Center Xbox Guide Emblem + View / Menu utility buttons
  const midX = padX + padW * 0.5;
  const guideY = padY + padH * 0.28;
  const guideR = isCompact ? 8 : 10;
  ctx.beginPath();
  ctx.arc(midX, guideY, guideR, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(52, 211, 153, 0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.font = `900 ${isCompact ? 9 : 10}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = C.green;
  ctx.textAlign = 'center';
  ctx.fillText('X', midX, guideY + 3);

  // View (CP) & Menu (Pause) mini pills
  const utilY = padY + padH * 0.63;
  const utilOffset = Math.min(24, padW * 0.11);
  const utilR = isCompact ? 6.5 : 8;
  for (const item of [
    { x: midX - utilOffset, sym: '⧉', lbl: 'CP' },
    { x: midX + utilOffset, sym: '☰', lbl: tr('PAUSE') },
  ]) {
    ctx.beginPath();
    ctx.arc(item.x, utilY, utilR, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.font = `700 ${isCompact ? 7 : 8}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = C.text;
    ctx.fillText(item.sym, item.x, utilY + 2.5);
    ctx.fillStyle = C.muted;
    ctx.font = `700 ${isCompact ? 7 : 8}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillText(item.lbl, item.x, utilY + (isCompact ? 15 : 18));
  }

  // Analog Stick helper
  const wellR = Math.min(26, Math.max(16, Math.min(padW * 0.105, padH * 0.27)));
  const knobR = Math.round(wellR * 0.52);
  const travel = Math.round(wellR * 0.46);
  const drawAnalogStick = (
    cx: number,
    cy: number,
    stickVal: number,
    power: number,
    label: string,
    side: 'left' | 'right'
  ) => {
    const knobY = cy - stickVal * travel;

    // Vertical travel guide line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - wellR + 4);
    ctx.lineTo(cx, cy + wellR - 4);
    ctx.stroke();

    // Stick well
    ctx.beginPath();
    ctx.arc(cx, cy, wellR, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
    ctx.fill();
    ctx.strokeStyle =
      rbHeld && power > 0
        ? C.orange
        : power > 0.05
          ? C.amber
          : power < -0.05
            ? C.red
            : 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = Math.abs(power) > 0.05 ? 2 : 1.5;
    ctx.stroke();

    // Thumbstick cap
    ctx.beginPath();
    ctx.arc(cx, knobY, knobR, 0, Math.PI * 2);
    ctx.fillStyle =
      rbHeld && power > 0
        ? 'rgba(249, 115, 22, 0.45)'
        : power > 0.05
          ? 'rgba(245, 158, 11, 0.4)'
          : power < -0.05
            ? 'rgba(248, 113, 113, 0.42)'
            : 'rgba(148, 163, 184, 0.25)';
    ctx.fill();
    ctx.strokeStyle =
      rbHeld && power > 0
        ? C.orange
        : power > 0.05
          ? C.amber
          : power < -0.05
            ? C.red
            : '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = `800 ${isCompact ? 8.5 : 10}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = C.text;
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, knobY + 3);

    // Side readout outside controller
    const pct = Math.round(power * 100);
    const textX = side === 'left' ? padX - (isCompact ? 6 : 12) : padX + padW + (isCompact ? 6 : 12);
    ctx.textAlign = side === 'left' ? 'right' : 'left';
    ctx.font = `800 ${isCompact ? 8.5 : 10}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = C.muted;
    ctx.fillText(
      tr(side === 'left' ? (isCompact ? 'L ENG' : 'LEFT ENG') : (isCompact ? 'R ENG' : 'RIGHT ENG')),
      textX,
      cy - 5
    );
    ctx.font = `800 ${isCompact ? 12 : 14}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle =
      power < -0.02 ? C.red : rbHeld && power > 0 ? C.orange : power > 0.02 ? C.amber : C.text;
    ctx.fillText(`${pct}%`, textX, cy + 11);
  };

  const stickInset = isCompact ? 0.21 : 0.23;
  drawAnalogStick(padX + padW * stickInset, padY + padH * 0.52, stickL, pL, 'LS', 'left');
  drawAnalogStick(padX + padW * (1 - stickInset), padY + padH * 0.52, stickR, pR, 'RS', 'right');

  return { phaseText, phaseTone, progress };
}

/* -------------------------------------------------------------------------- */
/*  Scene 2: Turning — Differential Thrust                                    */
/* -------------------------------------------------------------------------- */
function renderTurning(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number
): FrameRenderResult {
  const dur = 9.0;
  const t = timeSec % dur;
  const progress = t / dur;

  // Static grid backdrop (map stays fixed while pod traverses it)
  drawBackdrop(ctx, w, h, 0);

  // Sample 2-turn track geometry in virtual coordinates (Y-down):
  // Straight 1 -> Turn 1 (Carve Left) -> Mid Straight -> Turn 2 (Hairpin Right) -> Exit Straight
  const L1 = 90;
  const R1 = 88;
  const dTheta1 = (-70 * Math.PI) / 180;
  const arc1 = R1 * Math.abs(dTheta1);
  const Lmid = 26;
  const R2 = 36;
  const dTheta2 = (135 * Math.PI) / 180;
  const arc2 = R2 * dTheta2;
  const L2 = 105;

  const s1 = L1;
  const s2 = s1 + arc1;
  const s3 = s2 + Lmid;
  const s4 = s3 + arc2;
  const totalLen = s4 + L2;

  const theta0 = 0;
  const theta1 = theta0 + dTheta1;
  const theta2 = theta1 + dTheta2;

  const p0 = { x: 25, y: 148 };
  const p1 = { x: p0.x + L1, y: p0.y };
  const c1 = { x: p1.x, y: p1.y - R1 };
  const p2 = {
    x: c1.x - R1 * Math.sin(theta1),
    y: c1.y + R1 * Math.cos(theta1),
  };
  const p3 = {
    x: p2.x + Lmid * Math.cos(theta1),
    y: p2.y + Lmid * Math.sin(theta1),
  };
  const c2 = {
    x: p3.x - R2 * Math.sin(theta1),
    y: p3.y + R2 * Math.cos(theta1),
  };
  const p4 = {
    x: c2.x + R2 * Math.sin(theta2),
    y: c2.y - R2 * Math.cos(theta2),
  };
  const p5 = {
    x: p4.x + L2 * Math.cos(theta2),
    y: p4.y + L2 * Math.sin(theta2),
  };

  // Fit track cleanly above the bottom thrust meters
  const padX = w < 380 ? 14 : 28;
  const topY = 16;
  const bottomY = h - 54;
  const availW = Math.max(120, w - padX * 2);
  const availH = Math.max(80, bottomY - topY);
  const virtW = 348;
  const virtH = 172;
  const virtCx = 171;
  const virtCy = 100;
  const mapScale = Math.min(availW / virtW, availH / virtH);
  const toX = (vx: number) => w * 0.5 + (vx - virtCx) * mapScale;
  const toY = (vy: number) => topY + availH * 0.5 + (vy - virtCy) * mapScale;

  const traceCenterline = () => {
    ctx.beginPath();
    ctx.moveTo(toX(p0.x), toY(p0.y));
    ctx.lineTo(toX(p1.x), toY(p1.y));
    ctx.arc(
      toX(c1.x),
      toY(c1.y),
      R1 * mapScale,
      Math.PI / 2,
      Math.PI / 2 + dTheta1,
      true
    );
    ctx.lineTo(toX(p3.x), toY(p3.y));
    ctx.arc(
      toX(c2.x),
      toY(c2.y),
      R2 * mapScale,
      theta1 - Math.PI / 2,
      theta2 - Math.PI / 2,
      false
    );
    ctx.lineTo(toX(p5.x), toY(p5.y));
  };

  const trackW = 56 * mapScale;

  // Outer canyon barrier glow
  ctx.save();
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  traceCenterline();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
  ctx.lineWidth = trackW + 6;
  ctx.stroke();

  // Dark track roadbed
  traceCenterline();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.lineWidth = trackW;
  ctx.stroke();

  // Dashed center racing line
  traceCenterline();
  ctx.setLineDash([8 * mapScale, 8 * mapScale]);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.setLineDash([]);

  // Inside apex curb highlights for Turn 1 (amber) and Turn 2 (red)
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(
    toX(c1.x),
    toY(c1.y),
    (R1 - 28) * mapScale,
    Math.PI / 2 - 0.12,
    Math.PI / 2 + dTheta1 + 0.12,
    true
  );
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.65)';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(
    toX(c2.x),
    toY(c2.y),
    (R2 - 28) * mapScale,
    theta1 - Math.PI / 2 + 0.15,
    theta2 - Math.PI / 2 - 0.15,
    false
  );
  ctx.strokeStyle = 'rgba(248, 113, 113, 0.75)';
  ctx.stroke();

  // Start & finish gate ticks
  const drawGate = (pt: { x: number; y: number }, th: number, color: string) => {
    const nx = -Math.sin(th) * 28 * mapScale;
    const ny = Math.cos(th) * 28 * mapScale;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(toX(pt.x) - nx, toY(pt.y) - ny);
    ctx.lineTo(toX(pt.x) + nx, toY(pt.y) + ny);
    ctx.stroke();
  };
  drawGate(p0, theta0, 'rgba(56, 189, 248, 0.55)');
  drawGate(p5, theta2, 'rgba(52, 211, 153, 0.55)');
  ctx.restore();

  // Sample position and tangent along the track at arc-length s
  const sampleTrack = (dist: number) => {
    const s = Math.max(0, Math.min(totalLen, dist));
    if (s <= s1) {
      return { x: p0.x + s, y: p0.y, theta: theta0 };
    }
    if (s <= s2) {
      const u = (s - s1) / arc1;
      const th = theta0 + dTheta1 * u;
      return {
        x: c1.x - R1 * Math.sin(th),
        y: c1.y + R1 * Math.cos(th),
        theta: th,
      };
    }
    if (s <= s3) {
      const ds = s - s2;
      return {
        x: p2.x + ds * Math.cos(theta1),
        y: p2.y + ds * Math.sin(theta1),
        theta: theta1,
      };
    }
    if (s <= s4) {
      const u = (s - s3) / arc2;
      const th = theta1 + dTheta2 * u;
      return {
        x: c2.x + R2 * Math.sin(th),
        y: c2.y - R2 * Math.cos(th),
        theta: th,
      };
    }
    const ds = s - s4;
    return {
      x: p4.x + ds * Math.cos(theta2),
      y: p4.y + ds * Math.sin(theta2),
      theta: theta2,
    };
  };

  // Map time t -> distance s with slight slowdown in the hairpin reverse-airbrake
  let s: number;
  if (t < 1.9) {
    s = lerp(0, s1, t / 1.9);
  } else if (t < 4.3) {
    s = lerp(s1, s2, (t - 1.9) / 2.4);
  } else if (t < 4.9) {
    s = lerp(s2, s3, (t - 4.3) / 0.6);
  } else if (t < 7.3) {
    s = lerp(s3, s4, (t - 4.9) / 2.4);
  } else {
    s = lerp(s4, totalLen, (t - 7.3) / 1.7);
  }

  // Determine thrust, lean, cockpit swing, and phase banner from current segment
  let pL = 1;
  let pR = 1;
  let swing = 0;
  let roll = 0;
  let slip = 0;
  let phaseText = 'BALANCED THRUST (100% / 100%) = STRAIGHT';
  let phaseTone: FrameRenderResult['phaseTone'] = 'cyan';

  if (s > s1 && s <= s2) {
    const k = Math.sin(clamp01((s - s1) / arc1) * Math.PI);
    pL = lerp(1, 0.3, k);
    pR = 1;
    swing = 0.7 * k;
    roll = 0.55 * k;
    slip = -0.14 * k;
    phaseText = 'CARVE LEFT: RIGHT 100% > LEFT 30%';
    phaseTone = 'amber';
  } else if (s > s3 && s <= s4) {
    const k = Math.sin(clamp01((s - s3) / arc2) * Math.PI);
    pL = 1;
    pR = lerp(1, -0.3, k);
    swing = -0.95 * k;
    roll = -0.75 * k;
    slip = 0.22 * k;
    phaseText = 'HAIRPIN RIGHT: LEFT 100% + RIGHT -30% REVERSE';
    phaseTone = 'red';
  }

  // Subtle fading motion wake behind the pod
  const wakeSteps = 14;
  const wakeLen = 58;
  for (let i = wakeSteps; i >= 1; i--) {
    const frac = i / wakeSteps;
    const ws = s - frac * wakeLen;
    if (ws < 0) continue;
    const wp = sampleTrack(ws);
    ctx.fillStyle =
      phaseTone === 'red'
        ? `rgba(248, 113, 113, ${(1 - frac) * 0.35})`
        : phaseTone === 'amber'
          ? `rgba(245, 158, 11, ${(1 - frac) * 0.35})`
          : `rgba(56, 189, 248, ${(1 - frac) * 0.35})`;
    ctx.beginPath();
    ctx.arc(toX(wp.x), toY(wp.y), (1 - frac) * 4.5 * mapScale + 1, 0, Math.PI * 2);
    ctx.fill();
  }

  const pose = sampleTrack(s);
  const fadeAlpha =
    t < 0.25 ? t / 0.25 : t > dur - 0.25 ? (dur - t) / 0.25 : 1;

  ctx.save();
  ctx.globalAlpha = clamp01(fadeAlpha);
  drawPodTopDown(ctx, {
    cx: toX(pose.x),
    cy: toY(pose.y),
    angle: pose.theta + Math.PI / 2 + slip,
    scale: Math.max(0.45, Math.min(0.85, mapScale * 0.5)),
    pLeft: pL,
    pRight: pR,
    cockpitSwing: swing,
    roll,
    timeSec,
  });
  ctx.restore();

  // Live thrust meters in bottom corners
  const margin = w < 380 ? 14 : 24;
  const barW = w < 380 ? Math.min(124, w * 0.38) : Math.min(150, w * 0.28);
  const leftLabel = w < 380 ? 'Left' : 'Left Thrust';
  const rightLabel = w < 380 ? 'Right' : 'Right Thrust';
  drawGaugeBar(
    ctx,
    margin,
    h - 30,
    barW,
    9,
    Math.abs(pL),
    pL < 0 ? C.red : C.amber,
    leftLabel,
    `${Math.round(pL * 100)}%`
  );
  drawGaugeBar(
    ctx,
    w - barW - margin,
    h - 30,
    barW,
    9,
    Math.abs(pR),
    pR < 0 ? C.red : C.amber,
    rightLabel,
    `${Math.round(pR * 100)}%`
  );

  return { phaseText, phaseTone, progress };
}

/* -------------------------------------------------------------------------- */
/*  Scene 3: Overheating — Heat & Lockout                                     */
/* -------------------------------------------------------------------------- */
function renderOverheating(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number
): FrameRenderResult {
  const dur = 9.0;
  const t = timeSec % dur;
  const progress = t / dur;

  drawBackdrop(ctx, w, h, 0);

  // Beats:
  // 0.0-3.2: Running 100% -> Heat climbs 40% -> 100%
  // 3.2-5.6: OVERHEAT LOCKOUT! Engine forced 0%, -10% Hull pop, cools 100% -> 70%
  // 5.6-9.0: Recovered! Feathering at 70% -> cools slowly (-5%/s)
  let heat = 40;
  let overheated = false;
  let hull = 100;
  let power = 1.0;
  let phaseText = '100% THRUST: +10%/s HEAT BUILDUP';
  let phaseTone: FrameRenderResult['phaseTone'] = 'amber';

  if (t < 3.2) {
    heat = lerp(40, 100, t / 3.2);
    power = 1.0;
  } else if (t < 5.6) {
    overheated = true;
    hull = 90;
    power = 0;
    heat = lerp(100, 70, (t - 3.2) / 2.4);
    phaseText = 'OVERHEAT! -10% HULL · LOCKED TO 0% UNTIL 70%';
    phaseTone = 'red';
  } else {
    hull = 90;
    power = 0.7;
    heat = lerp(70, 52, (t - 5.6) / 3.4);
    phaseText = 'RECOVERED AT 70% · FEATHER AT 70% (-5%/s COOL)';
    phaseTone = 'green';
  }

  // Close-up turbine nacelle on left
  const cx = w * 0.28;
  const cy = h * 0.5;
  const heatFrac = clamp01(heat / 100);
  const vib = overheated ? 2.5 : power > 0.9 ? 1.0 : 0;

  ctx.save();
  ctx.translate(
    cx + Math.sin(timeSec * 55) * vib,
    cy + Math.cos(timeSec * 61) * vib
  );

  // Glow aura when hot
  if (heatFrac > 0.6) {
    ctx.beginPath();
    ctx.arc(0, 0, 54, 0, Math.PI * 2);
    ctx.fillStyle = overheated
      ? 'rgba(239, 68, 68, 0.22)'
      : 'rgba(249, 115, 22, 0.14)';
    ctx.fill();
  }

  // Exhaust flame
  if (power > 0) {
    const len = 34 + power * 36;
    const g = ctx.createLinearGradient(0, 42, 0, 42 + len);
    g.addColorStop(0, power >= 0.99 ? C.gold : C.cyan);
    g.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-12, 42);
    ctx.lineTo(12, 42);
    ctx.lineTo(Math.sin(timeSec * 36) * 3, 42 + len);
    ctx.closePath();
    ctx.fill();
  }

  // Nacelle cylinder
  drawRoundedRect(ctx, -18, -46, 36, 90, 12);
  ctx.fillStyle =
    overheated || heatFrac > 0.85
      ? '#ef4444'
      : heatFrac > 0.55
        ? '#f97316'
        : '#cbd5e1';
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Spinning intake blades
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(0, -34, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = C.cyan;
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const a = timeSec * (power * 16 + 2) + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(Math.cos(a) * 9, -34 + Math.sin(a) * 9);
    ctx.stroke();
  }
  ctx.restore();

  // Telemetry panel on right
  const px = w * 0.48;
  const pw = w * 0.44;
  drawRoundedRect(ctx, px, h * 0.2, pw, h * 0.62, 12);
  ctx.fillStyle = C.panel;
  ctx.fill();
  ctx.strokeStyle = overheated ? C.red : C.border;
  ctx.lineWidth = overheated ? 2 : 1;
  ctx.stroke();

  const bx = px + 18;
  const bw = pw - 36;

  drawGaugeBar(
    ctx,
    bx,
    h * 0.34,
    bw,
    12,
    heatFrac,
    overheated || heat >= 85 ? C.red : heat >= 55 ? C.orange : C.amber,
    'Engine Heat',
    overheated ? `OVERHEAT ${Math.round(heat)}%` : `${Math.round(heat)}%`
  );

  // 70% unlock marker
  const markerX = bx + bw * 0.7;
  ctx.strokeStyle = C.green;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(markerX, h * 0.34 - 3);
  ctx.lineTo(markerX, h * 0.34 + 15);
  ctx.stroke();
  ctx.font = '700 9.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = C.green;
  ctx.textAlign = 'center';
  ctx.fillText(tr('70% UNLOCK'), markerX, h * 0.34 + 27);

  drawGaugeBar(
    ctx,
    bx,
    h * 0.56,
    bw,
    10,
    power,
    overheated ? C.red : C.cyan,
    'Applied Thrust',
    overheated ? tr('LOCKED (0%)') : `${Math.round(power * 100)}%`
  );

  drawGaugeBar(
    ctx,
    bx,
    h * 0.73,
    bw,
    10,
    hull / 100,
    hull >= 75 ? C.cyan : C.gold,
    'Hull Integrity',
    `${hull}%`
  );

  return { phaseText, phaseTone, progress };
}

/* -------------------------------------------------------------------------- */
/*  Scene 4: Hull Integrity & Malfunction Tiers                               */
/* -------------------------------------------------------------------------- */
function renderHullIntegrity(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number
): FrameRenderResult {
  const dur = 10.0;
  const t = timeSec % dur;
  const progress = t / dur;

  drawBackdrop(ctx, w, h, t < 8.0 ? t * 130 : 0);

  let hull = 100;
  let penalty = 0;
  let color = C.cyan;
  let phaseText = '100%–75% HULL: NOMINAL (FULL SPEED)';
  let phaseTone: FrameRenderResult['phaseTone'] = 'cyan';

  if (t < 2.0) {
    hull = 100;
    penalty = 0;
    color = C.cyan;
  } else if (t < 4.0) {
    hull = 68;
    penalty = 5;
    color = '#facc15';
    phaseText = '< 75% HULL: -5% ACCEL & MAX SPEED';
    phaseTone = 'amber';
  } else if (t < 6.0) {
    hull = 42;
    penalty = 10;
    color = C.amber;
    phaseText = '< 50% HULL: -10% ACCEL & MAX SPEED';
    phaseTone = 'amber';
  } else if (t < 8.0) {
    hull = 18;
    penalty = 20;
    color = C.red;
    phaseText = '< 25% HULL: -20% ACCEL & MAX SPEED';
    phaseTone = 'red';
  } else {
    hull = 0;
    penalty = 100;
    color = C.red;
    phaseText = '0% HULL: RAPID UNSCHEDULED DISASSEMBLY!';
    phaseTone = 'red';
  }

  const podX = w * 0.3;
  const podY = h * 0.5;

  if (hull > 0) {
    const vib = penalty === 0 ? 0 : penalty * 0.16;
    drawPodTopDown(ctx, {
      cx: podX,
      cy: podY,
      angle: 0,
      scale: 1.15,
      pLeft: 1 - penalty / 100,
      pRight: 1 - penalty / 100,
      heatLeft: penalty >= 20 ? 70 : 0,
      heatRight: penalty >= 20 ? 70 : 0,
      vibration: vib,
      timeSec,
    });
  } else {
    // Stylized disassembly burst
    const k = clamp01((t - 8.0) / 1.8);
    ctx.save();
    ctx.translate(podX, podY);
    const parts = [
      { dx: -48, dy: -26, r: 0.9, w: 12, h: 28 },
      { dx: 52, dy: -18, r: -1.1, w: 12, h: 28 },
      { dx: 6, dy: 42, r: 0.5, w: 16, h: 20 },
    ];
    for (const p of parts) {
      ctx.save();
      ctx.translate(p.dx * k, p.dy * k);
      ctx.rotate(p.r * k * 2.5);
      drawRoundedRect(ctx, -p.w * 0.5, -p.h * 0.5, p.w, p.h, 4);
      ctx.fillStyle = '#cbd5e1';
      ctx.fill();
      ctx.restore();
    }
    if (k < 0.5) {
      ctx.beginPath();
      ctx.arc(0, 0, 12 + k * 70, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(248, 113, 113, ${1 - k * 2})`;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Right side hull & speed readout
  const px = w * 0.5;
  const pw = w * 0.43;
  drawRoundedRect(ctx, px, h * 0.22, pw, h * 0.58, 12);
  ctx.fillStyle = C.panel;
  ctx.fill();
  ctx.strokeStyle = hull < 25 ? C.red : C.border;
  ctx.lineWidth = hull < 25 ? 2 : 1;
  ctx.stroke();

  const bx = px + 18;
  const bw = pw - 36;
  drawGaugeBar(
    ctx,
    bx,
    h * 0.36,
    bw,
    12,
    hull / 100,
    color,
    'Hull Integrity',
    hull > 0 ? `${hull}%` : '0% WRECKED'
  );

  // Tier ticks at 25%, 50%, 75%
  for (const frac of [0.25, 0.5, 0.75]) {
    const tx = bx + bw * frac;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tx, h * 0.36);
    ctx.lineTo(tx, h * 0.36 + 12);
    ctx.stroke();
  }

  const maxSpeed = hull > 0 ? Math.round(376 * (1 - penalty / 100)) : 0;
  ctx.textAlign = 'left';
  ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = C.muted;
  ctx.fillText(tr('EFFECTIVE TOP SPEED'), bx, h * 0.56);

  ctx.font = '900 24px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = color;
  ctx.fillText(`${maxSpeed} KM/H`, bx, h * 0.69);

  if (penalty > 0 && hull > 0) {
    ctx.textAlign = 'right';
    ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = C.red;
    ctx.fillText(`-${penalty}%`, bx + bw, h * 0.69);
  }

  return { phaseText, phaseTone, progress };
}

/* -------------------------------------------------------------------------- */
/*  Scene 5A: Jump Landings — Perfect Vector Boost                            */
/* -------------------------------------------------------------------------- */
function drawSidePod(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  pitch: number,
  thrust: number,
  boost: boolean,
  overload: boolean,
  timeSec: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(pitch);

  // Tether + trailing cockpit
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-4, 0);
  ctx.lineTo(-26, 4);
  ctx.stroke();

  drawRoundedRect(ctx, -38, -2, 16, 10, 4);
  ctx.fillStyle = '#e2e8f0';
  ctx.fill();

  // Exhaust plume
  if (thrust > 0.05) {
    const len = 18 + thrust * 24;
    const g = ctx.createLinearGradient(-4, 0, -4 - len, 0);
    g.addColorStop(0, boost ? C.cyan : C.gold);
    g.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-4, -5);
    ctx.lineTo(-4, 5);
    ctx.lineTo(-4 - len, Math.sin(timeSec * 40) * 2);
    ctx.closePath();
    ctx.fill();
  }

  // Main engine nacelle
  drawRoundedRect(ctx, -6, -7, 30, 14, 6);
  ctx.fillStyle = overload ? C.red : '#cbd5e1';
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.restore();
}

function renderLandingsBoost(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number
): FrameRenderResult {
  const dur = 13.0;
  const t = timeSec % dur;
  const progress = t / dur;

  const isSecondRun = t >= 6.8;
  const rt = isSecondRun ? t - 6.8 : t;
  const runDur = isSecondRun ? 6.2 : 6.8;

  drawBackdrop(ctx, w, h, 0);

  // Terrain profile: launch ramp -> chasm -> landing slope
  const groundY = h * 0.78;
  const rampEndX = w * 0.25;
  const landStartX = w * 0.68;

  ctx.fillStyle = 'rgba(180, 120, 70, 0.28)';
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.lineTo(w * 0.14, groundY);
  ctx.lineTo(rampEndX, groundY - 46);
  ctx.lineTo(rampEndX + 20, h);
  ctx.lineTo(landStartX - 24, h);
  ctx.lineTo(landStartX, groundY - 12);
  ctx.lineTo(w, groundY + 12);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.lineTo(w * 0.14, groundY);
  ctx.lineTo(rampEndX, groundY - 46);
  ctx.moveTo(landStartX, groundY - 12);
  ctx.lineTo(w, groundY + 12);
  ctx.stroke();

  // High-Air reference line from POD_CONFIG
  const highAirY = groundY - 82;
  ctx.setLineDash([5, 5]);
  ctx.strokeStyle = 'rgba(248, 113, 113, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(rampEndX, highAirY);
  ctx.lineTo(landStartX, highAirY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = '700 9.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(248, 113, 113, 0.8)';
  ctx.textAlign = 'center';
  ctx.fillText(tr('AIRBORNE THRUST >{highAir}m = HULL DMG', { highAir: HIGH_AIR_CLEARANCE_M }), w * 0.46, highAirY - 6);

  // 150 ms pre-touchdown flare target zone
  const flareZoneX = landStartX + 6;
  const flareZoneY = groundY - 22;
  const inFlareWindow = !isSecondRun && rt >= 4.78 && rt < 5.05;
  ctx.save();
  ctx.beginPath();
  ctx.arc(flareZoneX, flareZoneY, 22, Math.PI * 0.9, Math.PI * 1.65);
  ctx.strokeStyle = inFlareWindow ? C.green : 'rgba(52, 211, 153, 0.35)';
  ctx.lineWidth = inFlareWindow ? 3 : 2;
  ctx.stroke();
  ctx.font = '700 9px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = C.green;
  ctx.textAlign = 'right';
  ctx.fillText(tr('{flare}ms WINDOW', { flare: FLARE_WINDOW_MS }), flareZoneX - 18, flareZoneY - 16);
  ctx.restore();

  // Trajectory & pod state for Run 1 (with flare right before ground) and Run 2 (no power applied)
  const launchEnd = 1.2;
  const touchTime = 5.05;
  const flareStart = 4.82; // right before touching the ground

  let px = w * 0.08;
  let py = groundY - 14;
  let pitch = 0;
  let thrust = 1;
  let boost = false;
  let overload = false;
  let hull = 100;
  let coastFrac = 0;
  let stepIndex = 0;
  let phaseTone: FrameRenderResult['phaseTone'] = 'amber';

  if (rt < launchEnd) {
    const k = rt / launchEnd;
    px = lerp(w * 0.06, rampEndX, k);
    py = k < 0.5 ? groundY - 14 : lerp(groundY - 14, groundY - 60, (k - 0.5) * 2);
    pitch = k < 0.5 ? 0 : -0.35;
    thrust = 1;
    stepIndex = 0;
  } else if (rt < touchTime) {
    const airK = (rt - launchEnd) / (touchTime - launchEnd);
    px = lerp(rampEndX, landStartX + 20, airK);
    const arc = Math.sin(airK * Math.PI);
    py = lerp(groundY - 60, groundY - 24, airK) - arc * 105;
    pitch = lerp(-0.35, 0.28, airK);
    coastFrac = clamp01((rt - launchEnd) / 1.1);

    if (!isSecondRun && rt >= flareStart) {
      thrust = 1;
      stepIndex = 3;
      phaseTone = 'green';
    } else {
      thrust = 0;
      stepIndex = coastFrac >= 1 ? 2 : 1;
      if (isSecondRun) {
        phaseTone = coastFrac >= 1 ? 'red' : 'amber';
      } else {
        phaseTone = coastFrac >= 1 ? 'cyan' : 'amber';
      }
    }
  } else {
    const k = clamp01((rt - touchTime) / (runDur - touchTime));
    if (!isSecondRun) {
      px = lerp(landStartX + 20, w * 0.94, k);
      py = lerp(groundY - 24, groundY - 2, k);
      pitch = 0.08;
      thrust = 1;
      boost = true;
      stepIndex = 3;
      phaseTone = 'green';

      if (k < 0.45) {
        const sk = k / 0.45;
        ctx.beginPath();
        ctx.ellipse(landStartX + 20, groundY - 10, 12 + sk * 46, 5 + sk * 14, 0.08, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(56, 189, 248, ${1 - sk})`;
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    } else {
      // No power applied: hard impact! Slows down, hull drops, red shockwave & sparks
      px = lerp(landStartX + 20, w * 0.81, Math.pow(k, 0.65));
      py = lerp(groundY - 24, groundY - 7, k);
      pitch = 0.24;
      thrust = 0;
      overload = true;
      hull = 64;
      stepIndex = 2;
      phaseTone = 'red';

      if (k < 0.55) {
        const sk = k / 0.55;
        ctx.beginPath();
        ctx.ellipse(landStartX + 20, groundY - 10, 10 + sk * 42, 4 + sk * 12, 0.08, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(248, 113, 113, ${1 - sk})`;
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }
  }

  drawSidePod(ctx, px, py, pitch, thrust, boost, overload, timeSec);

  // Coast Ready radial badge while airborne
  if (rt >= launchEnd && rt < touchTime) {
    const rx = w - 52;
    const ry = 82;
    ctx.beginPath();
    ctx.arc(rx, ry, 18, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(rx, ry, 18, -Math.PI / 2, -Math.PI / 2 + coastFrac * Math.PI * 2);
    ctx.strokeStyle = coastFrac >= 1 ? C.green : C.cyan;
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.font = '800 8.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = coastFrac >= 1 ? C.green : C.text;
    ctx.textAlign = 'center';
    ctx.fillText(coastFrac >= 1 ? tr('READY') : `${COAST_OFF_SEC}s`, rx, ry + 3);
  }

  // Compact Hull bar top-right
  drawGaugeBar(
    ctx,
    w - 156,
    24,
    136,
    8,
    hull / 100,
    hull > 75 ? C.cyan : C.red,
    'Hull',
    `${hull}%`
  );

  // Live L/R booster status readout (top-left, aligned with Hull label)
  ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = thrust === 0 ? (isSecondRun && rt >= touchTime ? C.red : C.cyan) : C.green;
  ctx.fillText(
    thrust === 0 ? tr('BOOSTERS: 0% / 0% (OFF)') : tr('BOOSTERS: ON (ANY >0% SAFE)'),
    14,
    19
  );

  // Compact 3-step timeline indicator centered along bottom
  const steps = [
    tr('1. CUT ({coast}s)', { coast: COAST_OFF_SEC }),
    tr('2. READY'),
    tr('3. FLARE ({flare}ms)', { flare: FLARE_WINDOW_MS }),
  ];
  ctx.textAlign = 'center';
  const stepStr = steps
    .map((s, idx) => (idx + 1 === stepIndex ? `[${s}]` : s))
    .join('  →  ');
  ctx.fillStyle = isSecondRun && rt >= touchTime ? C.red : stepIndex >= 2 ? C.green : C.muted;
  ctx.font = w < 380 ? '700 8.5px "Segoe UI", system-ui, sans-serif' : '700 9.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(stepStr, w * 0.5, h - 12);

  return { phaseText: '', phaseTone, progress };
}

/* -------------------------------------------------------------------------- */
/*  Scene 6: Air Damage & Crashes                                             */
/* -------------------------------------------------------------------------- */
function renderLandingsAvoid(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number
): FrameRenderResult {
  const dur = 7.4;
  const t = timeSec % dur;
  const progress = t / dur;

  drawBackdrop(ctx, w, h, 0);

  const groundY = h * 0.78;
  const rampEndX = w * 0.22;
  const landStartX = w * 0.65;
  const landSlopeY = (x: number) =>
    lerp(groundY - 12, groundY + 12, clamp01((x - landStartX) / (w - landStartX)));

  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.lineTo(rampEndX, groundY - 40);
  ctx.moveTo(landStartX, groundY - 12);
  ctx.lineTo(w, groundY + 12);
  ctx.stroke();

  const highAirY = groundY - 78;
  ctx.setLineDash([5, 5]);
  ctx.strokeStyle = 'rgba(248, 113, 113, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(rampEndX, highAirY);
  ctx.lineTo(landStartX, highAirY);
  ctx.stroke();
  ctx.setLineDash([]);

  // First half: Air Overload + Speed/Distance + Crash (0 - 3.7s). Second half: Un-flared Shorter Hard Impact (3.7 - 7.4s).
  const isOverloadBeat = t < 3.7;
  const localT = isOverloadBeat ? t / 3.7 : (t - 3.7) / 3.7;
  const impactStart = 0.7;
  const isImpact = localT >= impactStart;
  const impactK = clamp01((localT - impactStart) / (1 - impactStart));

  const shortLandX = landStartX + 16;
  const farLandX = w * 0.83;
  const landX = isOverloadBeat ? farLandX : shortLandX;
  const slideEndX = isOverloadBeat ? w * 0.95 : w * 0.82;
  const landY = landSlopeY(landX);

  let px: number;
  let py: number;
  if (!isImpact) {
    const k = localT / impactStart;
    // Thrusters in mid-air accelerate the pod forward and carry it further
    const xK = isOverloadBeat ? lerp(k, k * k, 0.25) : k;
    px = lerp(rampEndX, landX, xK);
    const arcHeight = isOverloadBeat ? 108 : 92;
    py = lerp(groundY - 56, landY - 8, k) - Math.sin(k * Math.PI) * arcHeight;
  } else {
    px = lerp(landX, slideEndX, impactK);
    py = landSlopeY(px) - 2;
    if (impactK < 0.6) {
      ctx.beginPath();
      ctx.arc(landX, landY, 10 + impactK * 45, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(248, 113, 113, ${1 - impactK * 1.6})`;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  const phaseTone: FrameRenderResult['phaseTone'] = 'red';

  ctx.font = '700 9.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(248, 113, 113, 0.85)';
  ctx.textAlign = 'center';
  ctx.fillText(tr('HIGH AIR (>{highAir}m)', { highAir: HIGH_AIR_CLEARANCE_M }), w * 0.43, highAirY - 6);

  let hull = 100;
  if (isOverloadBeat) {
    const airK = clamp01(localT / impactStart);
    hull = isImpact ? 32 : Math.round(lerp(100, 68, airK));
    const pitch = isImpact ? 0.22 : lerp(-0.3, 0.22, airK);

    if (!isImpact) {
      // Speed streaks behind the pod to show mid-air acceleration
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 3; i++) {
        const sy = py - 8 + i * 7;
        const len = 18 + (i % 2) * 10;
        ctx.beginPath();
        ctx.moveTo(px - 22, sy);
        ctx.lineTo(px - 22 - len, sy + 2);
        ctx.stroke();
      }
    }

    drawSidePod(ctx, px, py, pitch, 1.0, false, true, timeSec);
    if (!isImpact) {
      // Sparks during airborne engine overload
      ctx.fillStyle = C.red;
      for (let i = 0; i < 5; i++) {
        const sx = px - 10 + Math.sin(timeSec * 30 + i * 2) * 18;
        const sy = py + Math.cos(timeSec * 35 + i * 3) * 14;
        ctx.fillRect(sx, sy, 3, 3);
      }
    } else {
      // Distance comparison marker vs no-thrust landing
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(shortLandX, landSlopeY(shortLandX) + 12);
      ctx.lineTo(farLandX, landSlopeY(farLandX) + 12);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '800 8.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = C.cyan;
      ctx.textAlign = 'center';
      ctx.fillText(tr('+SPEED · FURTHER'), (shortLandX + farLandX) * 0.5, landSlopeY(farLandX) + 24);
    }
  } else {
    hull = isImpact ? 64 : 100;
    drawSidePod(ctx, px, py, 0.22, 0, false, isImpact, timeSec);
  }

  ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = isOverloadBeat ? C.red : C.red;
  ctx.fillText(isOverloadBeat ? tr('AIR THRUST:') : tr('NO THRUST:'), 14, 22);
  ctx.fillText(
    isOverloadBeat ? tr('IMPACT & THRUST DMG') : tr('IMPACT DMG'),
    14,
    35
  );

  drawGaugeBar(
    ctx,
    w - 180,
    28,
    156,
    10,
    hull / 100,
    hull > 75 ? C.cyan : C.red,
    'Hull Integrity',
    `${hull}%`
  );

  return { phaseText: '', phaseTone, progress };
}

/* -------------------------------------------------------------------------- */
/*  Scene 7A: Pod Configs — Stock                                             */
/* -------------------------------------------------------------------------- */
function renderConfigsStock(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number
): FrameRenderResult {
  const dur = 4.6;
  const t = timeSec % dur;
  const progress = t / dur;

  drawBackdrop(ctx, w, h, t * 145);

  const podX = w * 0.3;
  const podY = h * 0.5;
  drawPodTopDown(ctx, {
    cx: podX,
    cy: podY,
    angle: 0,
    scale: 1.15,
    pLeft: 1.0,
    pRight: 1.0,
    heatLeft: 25,
    heatRight: 25,
    timeSec,
  });

  const px = w * 0.5;
  const pw = w * 0.43;
  drawRoundedRect(ctx, px, h * 0.19, pw, h * 0.62, 12);
  ctx.fillStyle = C.panel;
  ctx.fill();
  ctx.strokeStyle = C.cyan;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const bx = px + 16;
  const bw = pw - 32;
  drawGaugeBar(ctx, bx, h * 0.32, bw, 10, 1.0, C.cyan, 'Speed', '100%');

  ctx.textAlign = 'left';
  ctx.font = '800 10.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = C.lightGreen;
  ctx.fillText(tr('✓ 100% SPEED'), bx, h * 0.51);
  ctx.fillText(tr('✓ VECTOR BOOST'), bx, h * 0.61);

  ctx.fillStyle = C.lightRed;
  ctx.fillText(tr('✗ NO MOD TANK'), bx, h * 0.72);

  return {
    phaseText: '',
    phaseTone: 'cyan',
    progress,
  };
}

/* -------------------------------------------------------------------------- */
/*  Scene 7B: Pod Configs — Nitro                                             */
/* -------------------------------------------------------------------------- */
function renderConfigsNitro(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number
): FrameRenderResult {
  const dur = 5.2;
  const t = timeSec % dur;
  const progress = t / dur;
  const nitroStart = 0.2;
  const nitroEnd = 0.75;
  const isNitro = progress >= nitroStart && progress < nitroEnd;
  const nitroK = isNitro
    ? (progress - nitroStart) / (nitroEnd - nitroStart)
    : progress >= nitroEnd
      ? 1
      : 0;

  drawBackdrop(ctx, w, h, t * (isNitro ? 230 : 130));

  const podX = w * 0.3;
  const podY = h * 0.5;
  const coolAfter = progress >= nitroEnd ? (progress - nitroEnd) / (1 - nitroEnd) : 0;
  const heat = isNitro ? lerp(25, 84, nitroK) : progress >= nitroEnd ? lerp(84, 62, coolAfter) : 25;
  const hull = isNitro ? Math.round(lerp(100, 89, nitroK)) : progress >= nitroEnd ? 89 : 100;
  const tankFrac = isNitro ? lerp(1.0, 0.56, nitroK) : progress >= nitroEnd ? 0.56 : 1.0;

  drawPodTopDown(ctx, {
    cx: podX,
    cy: podY,
    angle: 0,
    scale: 1.15,
    pLeft: isNitro ? 1.5 : 1.0,
    pRight: isNitro ? 1.5 : 1.0,
    heatLeft: heat,
    heatRight: heat,
    vibration: isNitro ? 1.4 : 0,
    timeSec,
  });

  if (isNitro) {
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.65)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const lx = podX - 58 - ((timeSec * 220 + i * 24) % 48);
      const ly = podY - 26 + i * 17;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx - 20, ly);
      ctx.stroke();
    }
  }

  const px = w * 0.5;
  const pw = w * 0.43;
  drawRoundedRect(ctx, px, h * 0.14, pw, h * 0.72, 12);
  ctx.fillStyle = C.panel;
  ctx.fill();
  ctx.strokeStyle = isNitro ? C.orange : C.border;
  ctx.lineWidth = isNitro ? 1.8 : 1;
  ctx.stroke();

  const bx = px + 16;
  const bw = pw - 32;
  drawGaugeBar(ctx, bx, h * 0.24, bw, 8, tankFrac, C.orange, 'Nitro', `${Math.round(tankFrac * 100)}%`);
  drawGaugeBar(ctx, bx, h * 0.38, bw, 8, heat / 100, heat > 75 ? C.red : C.amber, 'Heat', `${Math.round(heat)}%`);
  drawGaugeBar(ctx, bx, h * 0.52, bw, 8, hull / 100, hull < 95 ? C.red : C.cyan, 'Hull', `${hull}%`);

  ctx.textAlign = 'left';
  ctx.font = '800 9.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = C.lightGreen;
  ctx.fillText(tr('✓ +50% POWER'), bx, h * 0.65);
  ctx.fillStyle = C.lightRed;
  ctx.fillText(tr('✗ -5% SPEED'), bx, h * 0.73);
  ctx.fillText(tr('✗ 20%/s NITRO HULL BURN'), bx, h * 0.81);

  return {
    phaseText: '',
    phaseTone: 'amber',
    progress,
  };
}

/* -------------------------------------------------------------------------- */
/*  Scene 7C: Pod Configs — Cooled Engines                                    */
/* -------------------------------------------------------------------------- */
function renderConfigsCooled(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number
): FrameRenderResult {
  const dur = 5.4;
  const t = timeSec % dur;
  const progress = t / dur;
  const coolStart = 0.38;
  const isCooling = progress >= coolStart;
  const coolK = isCooling ? (progress - coolStart) / (1 - coolStart) : 0;
  const heat = isCooling ? lerp(88, 24, clamp01(coolK * 1.15)) : lerp(68, 88, progress / coolStart);
  const tankFrac = isCooling ? lerp(1.0, 0.5, coolK) : 1.0;

  drawBackdrop(ctx, w, h, t * 145);

  const podX = w * 0.3;
  const podY = h * 0.5;
  drawPodTopDown(ctx, {
    cx: podX,
    cy: podY,
    angle: 0,
    scale: 1.15,
    pLeft: 1.0,
    pRight: 1.0,
    heatLeft: heat,
    heatRight: heat,
    timeSec,
  });

  if (isCooling) {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.75)';
    for (let i = 0; i < 8; i++) {
      const mx = podX - 24 + Math.sin(timeSec * 8 + i * 1.7) * 26;
      const my = podY + Math.cos(timeSec * 9 + i * 2.1) * 28;
      ctx.beginPath();
      ctx.arc(mx, my, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const px = w * 0.5;
  const pw = w * 0.43;
  drawRoundedRect(ctx, px, h * 0.19, pw, h * 0.62, 12);
  ctx.fillStyle = C.panel;
  ctx.fill();
  ctx.strokeStyle = isCooling ? C.cyan : C.border;
  ctx.lineWidth = isCooling ? 1.8 : 1;
  ctx.stroke();

  const bx = px + 16;
  const bw = pw - 32;
  drawGaugeBar(ctx, bx, h * 0.31, bw, 9, tankFrac, C.cyan, 'Coolant', `${Math.round(tankFrac * 100)}%`);
  drawGaugeBar(
    ctx,
    bx,
    h * 0.49,
    bw,
    9,
    heat / 100,
    heat > 75 ? C.red : isCooling ? C.cyan : C.amber,
    'Heat (100%)',
    `${Math.round(heat)}%`
  );

  ctx.textAlign = 'left';
  ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = C.lightGreen;
  ctx.fillText(tr('✓ -30%/s HEAT, +20% POWER'), bx, h * 0.66);
  ctx.fillStyle = C.lightRed;
  ctx.fillText(tr('✗ -3% SPEED'), bx, h * 0.75);

  return {
    phaseText: '',
    phaseTone: isCooling ? 'cyan' : 'amber',
    progress,
  };
}

/* -------------------------------------------------------------------------- */
/*  Scene 7D: Pod Configs — Flying Engines                                    */
/* -------------------------------------------------------------------------- */
function renderConfigsFlying(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number
): FrameRenderResult {
  const dur = 4.6;
  const t = timeSec % dur;
  const progress = t / dur;
  drawBackdrop(ctx, w, h, 0);

  const groundY = h * 0.76;
  const rampEndX = w * 0.22;
  const landStartX = w * 0.68;

  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.lineTo(rampEndX, groundY - 40);
  ctx.moveTo(landStartX, groundY - 12);
  ctx.lineTo(w, groundY + 12);
  ctx.stroke();

  const highAirY = groundY - 76;
  ctx.setLineDash([5, 5]);
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(rampEndX, highAirY);
  ctx.lineTo(landStartX, highAirY);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.font = '700 9.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = C.green;
  ctx.textAlign = 'center';
  ctx.fillText(tr('HIGH AIR (>{highAir}m) · 0% DMG', { highAir: HIGH_AIR_CLEARANCE_M }), w * 0.45, highAirY - 6);

  const airEnd = 0.7;
  const isAir = progress < airEnd;
  let px: number;
  let py: number;
  let pitch: number;

  if (isAir) {
    const k = progress / airEnd;
    px = lerp(rampEndX, landStartX + 20, k);
    py = lerp(groundY - 56, groundY - 18, k) - Math.sin(k * Math.PI) * 98;
    pitch = lerp(-0.32, 0.14, k);
  } else {
    const k = (progress - airEnd) / (1 - airEnd);
    px = lerp(landStartX + 20, w * 0.94, k);
    py = lerp(groundY - 18, groundY - 2, k);
    pitch = 0.08;
    if (k < 0.45) {
      const sk = k / 0.45;
      ctx.beginPath();
      ctx.ellipse(landStartX + 20, groundY - 10, 10 + sk * 38, 4 + sk * 10, 0.08, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(52, 211, 153, ${1 - sk})`;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  }

  drawSidePod(ctx, px, py, pitch, 1.0, false, false, timeSec);
  drawGaugeBar(ctx, w - 156, 24, 136, 9, 1.0, C.green, 'Hull', '100%');

  ctx.textAlign = 'left';
  ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = C.lightGreen;
  ctx.fillText(tr('✓ 0% AIR DMG'), 14, 22);
  ctx.fillStyle = C.lightRed;
  ctx.fillText(tr('✗ NO VECTOR BOOST'), 14, 36);

  return {
    phaseText: '',
    phaseTone: isAir ? 'green' : 'amber',
    progress,
  };
}

export function renderHowToPlayFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  sceneId: HowToPlaySceneId,
  timeSec: number
): FrameRenderResult {
  switch (sceneId) {
    case 'controls_keyboard':
      return renderControlsKeyboard(ctx, w, h, timeSec);
    case 'controls_mobile':
      return renderControlsMobile(ctx, w, h, timeSec);
    case 'controls_xbox':
      return renderControlsXbox(ctx, w, h, timeSec);
    case 'turning':
      return renderTurning(ctx, w, h, timeSec);
    case 'overheating':
      return renderOverheating(ctx, w, h, timeSec);
    case 'hull':
      return renderHullIntegrity(ctx, w, h, timeSec);
    case 'landings_boost':
      return renderLandingsBoost(ctx, w, h, timeSec);
    case 'landings_avoid':
      return renderLandingsAvoid(ctx, w, h, timeSec);
    case 'configs_stock':
      return renderConfigsStock(ctx, w, h, timeSec);
    case 'configs_nitro':
      return renderConfigsNitro(ctx, w, h, timeSec);
    case 'configs_cooled':
      return renderConfigsCooled(ctx, w, h, timeSec);
    case 'configs_flying':
      return renderConfigsFlying(ctx, w, h, timeSec);
  }
}
