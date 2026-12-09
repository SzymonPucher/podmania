import type { MapBiome } from '../types';

export interface BiomeTileMeta {
  /** Short, easily-localizable biome label. */
  label: string;
}

export const BIOME_TILE_META: Record<MapBiome, BiomeTileMeta> = {
  desert: { label: 'Desert' },
  volcanic: { label: 'Volcanic' },
  glacier: { label: 'Glacier' },
  skyway: { label: 'Skyway' },
  desert_geode: { label: 'Geode' },
  badlands: { label: 'Badlands' },
  starlight: { label: 'Starlight' },
};

const BANNER_CACHE = new Map<string, string>();

// Deterministic PRNG (Mulberry32)
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash1D(i: number, seed: number): number {
  let n = Math.imul(i, 374761393) + Math.imul(seed, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(t: number): number {
  const c = t < 0 ? 0 : t > 1 ? 1 : t;
  return c * c * (3 - 2 * c);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function noise1D(x: number, seed: number): number {
  const i = Math.floor(x);
  const f = smoothstep(x - i);
  return lerp(hash1D(i, seed), hash1D(i + 1, seed), f);
}

function fbm1D(x: number, seed: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise1D(x * freq, seed + i * 73);
    norm += amp;
    freq *= 2.05;
    amp *= 0.5;
  }
  return sum / norm;
}

/**
 * Generates (and caches) a painterly widescreen scenic vista data URL (560×184)
 * for a Step 3 map card's header banner. Uses 3 subtle variants per biome.
 */
export function getBiomeBannerUrl(biome: MapBiome, variantIndex: number): string {
  const v = ((variantIndex - 1) % 3 + 3) % 3;
  const key = `scenic-v3:${biome}:${v}`;
  const cached = BANNER_CACHE.get(key);
  if (cached) return cached;

  const w = 560;
  const h = 184;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const seed = (biome.charCodeAt(0) * 211 + biome.charCodeAt(biome.length - 1) * 89 + v * 1543) >>> 0;

  switch (biome) {
    case 'glacier':
      paintGlacierVista(ctx, w, h, seed, v);
      break;
    case 'volcanic':
      paintVolcanicVista(ctx, w, h, seed, v);
      break;
    case 'desert':
      paintDesertVista(ctx, w, h, seed, v);
      break;
    case 'skyway':
      paintSkywayVista(ctx, w, h, seed, v);
      break;
    case 'desert_geode':
      paintGeodeVista(ctx, w, h, seed, v);
      break;
    case 'badlands':
      paintBadlandsVista(ctx, w, h, seed, v);
      break;
    case 'starlight':
      paintStarlightVista(ctx, w, h, seed, v);
      break;
  }

  const url = canvas.toDataURL('image/jpeg', 0.9);
  BANNER_CACHE.set(key, url);
  return url;
}

/* ============================================================================
 * Helpers for painterly landscape drawing
 * ============================================================================ */
function drawStars(
  ctx: CanvasRenderingContext2D,
  w: number,
  maxH: number,
  count: number,
  rng: () => number,
  brightRate = 0.1
): void {
  const tints = ['235, 246, 255', '255, 255, 255', '205, 220, 255', '255, 242, 210'];
  for (let i = 0; i < count; i++) {
    const sx = rng() * w;
    const sy = Math.pow(rng(), 1.35) * maxH;
    const isBright = rng() < brightRate;
    const r = isBright ? 1.2 + rng() * 1.1 : 0.45 + rng() * 0.85;
    const col = tints[Math.floor(rng() * tints.length)];

    if (isBright) {
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 4.5);
      g.addColorStop(0, `rgba(${col}, 0.95)`);
      g.addColorStop(0.35, `rgba(${col}, 0.35)`);
      g.addColorStop(1, `rgba(${col}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, r * 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = `rgba(${col}, ${(0.25 + rng() * 0.62).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawSoftCloudPuff(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  topColor: string,
  bottomColor: string
): void {
  const g = ctx.createLinearGradient(x, y - ry, x, y + ry);
  g.addColorStop(0, topColor);
  g.addColorStop(0.6, bottomColor);
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawRidgeSilhouette(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  baseY: number,
  amp: number,
  freq: number,
  seed: number,
  fill: string | CanvasGradient,
  jagged = false
): void {
  ctx.beginPath();
  ctx.moveTo(0, h);
  const steps = 80;
  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * w;
    let n = fbm1D((i / steps) * freq, seed, 4);
    if (jagged) {
      n = 1 - Math.abs(n * 2 - 1); // ridged mountain peaks
      n = Math.pow(n, 1.35);
    }
    const y = baseY - n * amp;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

/* ============================================================================
 * 1. GLACIER — Polar aurora sky, sunlit 3D alpine peaks, frozen glacier canyon & mist
 * ============================================================================ */
function paintGlacierVista(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  variant: number
): void {
  const rng = mulberry32(seed + 101);

  // Arctic twilight sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#07172b');
  sky.addColorStop(0.42, '#0f365c');
  sky.addColorStop(0.78, '#2b7aa8');
  sky.addColorStop(1, '#79c2e6');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Crisp polar stars
  drawStars(ctx, w, h * 0.52, 42, rng, 0.08);

  // Shimmering Aurora Borealis curtain ribbons
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const auroraOffset = variant * 55;
  for (let band = 0; band < 2; band++) {
    const baseY = 30 + band * 22;
    for (let x = 0; x < w; x += 6) {
      const t = (x + auroraOffset) / w;
      const wave =
        Math.sin(t * Math.PI * 2.6 + band * 1.4) * 16 +
        Math.cos(t * Math.PI * 5.2 + band) * 7;
      const intensity = Math.sin(t * Math.PI) * (0.45 + 0.55 * noise1D(x * 0.025, seed + band * 31));
      if (intensity <= 0.05) continue;
      const curtainH = 34 + intensity * 44;
      const yTop = baseY + wave - curtainH * 0.45;
      const g = ctx.createLinearGradient(x, yTop, x, yTop + curtainH);
      g.addColorStop(0, 'rgba(56, 189, 248, 0)');
      g.addColorStop(0.4, `rgba(${band === 0 ? '45, 212, 191' : '56, 189, 248'}, ${(0.28 * intensity).toFixed(3)})`);
      g.addColorStop(0.8, `rgba(${band === 0 ? '125, 211, 252' : '165, 180, 252'}, ${(0.18 * intensity).toFixed(3)})`);
      g.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, yTop, 7, curtainH);
    }
  }
  ctx.restore();

  // Distant hazy ice range
  const farGrad = ctx.createLinearGradient(0, 56, 0, h);
  farGrad.addColorStop(0, '#5a9ec7');
  farGrad.addColorStop(0.6, '#235982');
  farGrad.addColorStop(1, '#102d47');
  drawRidgeSilhouette(ctx, w, h, h * 0.84, 72, 4.4, seed + 19, farGrad, true);

  // Midground 3D-faceted snow-capped glacial peaks (lit face + cool shadow face)
  const peakCount = 6;
  const shift = variant * 28 - 20;
  for (let i = 0; i < peakCount; i++) {
    const px = (i / (peakCount - 1)) * (w + 60) - 30 + shift + (rng() - 0.5) * 44;
    const peakY = 58 + rng() * 38;
    const baseW = 115 + rng() * 85;
    const ridgeX = px + (rng() - 0.35) * 26;

    // Shadowed left slope (deep glacial indigo-blue)
    const shadowG = ctx.createLinearGradient(px, peakY, px - baseW * 0.5, h);
    shadowG.addColorStop(0, '#2a6f9c');
    shadowG.addColorStop(0.45, '#133b5c');
    shadowG.addColorStop(1, '#091b2e');
    ctx.fillStyle = shadowG;
    ctx.beginPath();
    ctx.moveTo(px, peakY);
    ctx.lineTo(px - baseW * 0.62, h);
    ctx.lineTo(ridgeX, h);
    ctx.closePath();
    ctx.fill();

    // Sunlit right snow slope (bright icy frost white -> glacier cyan)
    const litG = ctx.createLinearGradient(px, peakY, px + baseW * 0.45, h);
    litG.addColorStop(0, '#e6f7ff');
    litG.addColorStop(0.32, '#8ed3f2');
    litG.addColorStop(0.72, '#286d96');
    litG.addColorStop(1, '#0c243a');
    ctx.fillStyle = litG;
    ctx.beginPath();
    ctx.moveTo(px, peakY);
    ctx.lineTo(ridgeX, h);
    ctx.lineTo(px + baseW * 0.62, h);
    ctx.closePath();
    ctx.fill();

    // Crisp snow crest highlight along ridge line
    ctx.strokeStyle = 'rgba(235, 250, 255, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(px, peakY);
    ctx.lineTo(ridgeX, lerp(peakY, h, 0.58));
    ctx.stroke();
  }

  // Foreground translucent ice shelf & low alpine frost mist
  const mist = ctx.createLinearGradient(0, h * 0.62, 0, h);
  mist.addColorStop(0, 'rgba(186, 230, 253, 0)');
  mist.addColorStop(0.65, 'rgba(125, 211, 252, 0.24)');
  mist.addColorStop(1, 'rgba(11, 22, 36, 0.92)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, h * 0.62, w, h * 0.38);

  // Fine drifting snow flurries
  for (let i = 0; i < 45; i++) {
    const fx = rng() * w;
    const fy = rng() * h;
    ctx.fillStyle = `rgba(235, 250, 255, ${(0.22 + rng() * 0.45).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(fx, fy, 0.6 + rng() * 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
}

/* ============================================================================
 * 2. VOLCANIC — Smoldering crimson sky, smoking volcanic caldera & molten lava river
 * ============================================================================ */
function paintVolcanicVista(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  variant: number
): void {
  const rng = mulberry32(seed + 202);

  // Fiery smoldering volcanic sky
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#0f060a');
  sky.addColorStop(0.38, '#361013');
  sky.addColorStop(0.72, '#8c2414');
  sky.addColorStop(1, '#e85d1a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Furnace glow behind the caldera
  const glowX = w * (0.58 + (variant - 1) * 0.14);
  const furnace = ctx.createRadialGradient(glowX, h * 0.72, 10, glowX, h * 0.72, w * 0.48);
  furnace.addColorStop(0, 'rgba(255, 190, 60, 0.62)');
  furnace.addColorStop(0.35, 'rgba(255, 86, 20, 0.34)');
  furnace.addColorStop(1, 'rgba(20, 6, 8, 0)');
  ctx.fillStyle = furnace;
  ctx.fillRect(0, 0, w, h);

  // Dark ash storm clouds underlit by magma
  for (let i = 0; i < 7; i++) {
    const cx = rng() * w;
    const cy = 18 + rng() * 44;
    drawSoftCloudPuff(
      ctx,
      cx,
      cy,
      65 + rng() * 75,
      18 + rng() * 16,
      'rgba(20, 8, 12, 0.72)',
      'rgba(180, 52, 18, 0.36)'
    );
  }

  // Distant volcanic caldera range
  const farVolc = ctx.createLinearGradient(0, 54, 0, h);
  farVolc.addColorStop(0, '#471715');
  farVolc.addColorStop(1, '#17080a');
  drawRidgeSilhouette(ctx, w, h, h * 0.86, 76, 3.8, seed + 41, farVolc, true);

  // Foreground jagged obsidian canyon walls framing a central lava valley
  const canyon = ctx.createLinearGradient(0, 74, 0, h);
  canyon.addColorStop(0, '#290f10');
  canyon.addColorStop(0.55, '#18090b');
  canyon.addColorStop(1, '#0d0608');
  ctx.fillStyle = canyon;
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.44);
  ctx.lineTo(w * 0.16, h * 0.56);
  ctx.lineTo(w * 0.34, h * 0.76);
  ctx.lineTo(w * 0.52, h * 0.8);
  ctx.lineTo(w * 0.74, h * 0.66);
  ctx.lineTo(w * 0.88, h * 0.48);
  ctx.lineTo(w, h * 0.42);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Perspective glowing molten lava river winding from the caldera down into the canyon floor
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const startX = glowX;
  const endX = w * (0.42 + (variant - 1) * 0.08);
  const drawLavaStream = (lineW: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineW;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(startX, h * 0.72);
    ctx.bezierCurveTo(
      startX - 48,
      h * 0.8,
      endX + 55,
      h * 0.86,
      endX,
      h + 8
    );
    ctx.stroke();
  };
  drawLavaStream(26, 'rgba(220, 38, 12, 0.32)');
  drawLavaStream(12, 'rgba(255, 115, 20, 0.72)');
  drawLavaStream(4.5, 'rgba(255, 240, 150, 0.95)');

  // Secondary glowing lava vein along caldera slope
  ctx.strokeStyle = 'rgba(255, 130, 28, 0.55)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(w * 0.84, h * 0.58);
  ctx.quadraticCurveTo(w * 0.76, h * 0.72, w * 0.66, h * 0.84);
  ctx.stroke();

  // Rising bright volcanic sparks & embers
  for (let i = 0; i < 42; i++) {
    const ex = rng() * w;
    const ey = rng() * h;
    const r = 0.8 + rng() * 1.9;
    const g = ctx.createRadialGradient(ex, ey, 0, ex, ey, r * 2.6);
    g.addColorStop(0, 'rgba(255, 248, 185, 0.95)');
    g.addColorStop(0.45, 'rgba(255, 120, 20, 0.65)');
    g.addColorStop(1, 'rgba(255, 40, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ex, ey, r * 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/* ============================================================================
 * 3. DESERT — Golden sunset over Monument-Valley sandstone mesas & wind-carved dunes
 * ============================================================================ */
function paintDesertVista(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  variant: number
): void {
  const rng = mulberry32(seed + 303);

  // Sweeping golden-hour desert sky
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#1a2f59');
  sky.addColorStop(0.36, '#6e3d3a');
  sky.addColorStop(0.68, '#d47c3c');
  sky.addColorStop(1, '#f7ca7c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Low glowing desert sun near horizon
  const sunX = w * (0.76 - variant * 0.1);
  const sunY = h * 0.56;
  const halo = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 130);
  halo.addColorStop(0, 'rgba(255, 248, 220, 0.95)');
  halo.addColorStop(0.22, 'rgba(253, 210, 125, 0.52)');
  halo.addColorStop(0.6, 'rgba(245, 138, 45, 0.18)');
  halo.addColorStop(1, 'rgba(245, 138, 45, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);

  // Warm wispy high-altitude sunset cirrus streaks
  for (let i = 0; i < 5; i++) {
    drawSoftCloudPuff(
      ctx,
      rng() * w,
      24 + rng() * 44,
      80 + rng() * 90,
      7 + rng() * 7,
      'rgba(255, 226, 175, 0.22)',
      'rgba(217, 119, 6, 0.08)'
    );
  }

  // Far hazy Monument-Valley flat-top mesas
  const drawMesaLayer = (
    yBase: number,
    mesaH: number,
    colorTop: string,
    colorBot: string,
    count: number,
    sOff: number
  ) => {
    const g = ctx.createLinearGradient(0, yBase - mesaH, 0, h);
    g.addColorStop(0, colorTop);
    g.addColorStop(1, colorBot);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, yBase);
    for (let i = 0; i < count; i++) {
      const segW = w / count;
      const x0 = i * segW;
      const hasMesa = hash1D(i + sOff, seed) > 0.35;
      if (hasMesa) {
        const ml = x0 + segW * (0.12 + hash1D(i + sOff + 5, seed) * 0.14);
        const mr = x0 + segW * (0.72 + hash1D(i + sOff + 9, seed) * 0.18);
        const mh = mesaH * (0.55 + hash1D(i + sOff + 13, seed) * 0.45);
        ctx.lineTo(ml - 14, yBase);
        ctx.lineTo(ml, yBase - mh);
        ctx.lineTo(mr, yBase - mh + (hash1D(i + sOff + 17, seed) - 0.5) * 6);
        ctx.lineTo(mr + 16, yBase);
      } else {
        ctx.lineTo(x0 + segW * 0.5, yBase - mesaH * 0.16);
      }
    }
    ctx.lineTo(w, yBase);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  };

  drawMesaLayer(h * 0.68, 42, '#b86843', '#753924', 5, 11);
  drawMesaLayer(h * 0.78, 52, '#8c3f21', '#451c10', 4, 37);

  // Foreground sweeping wind-carved sand dunes with sunlit ridge crests
  const dune1 = ctx.createLinearGradient(0, h * 0.7, 0, h);
  dune1.addColorStop(0, '#d68240');
  dune1.addColorStop(0.5, '#7c3618');
  dune1.addColorStop(1, '#26110a');
  ctx.fillStyle = dune1;
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.82);
  ctx.bezierCurveTo(w * 0.25, h * 0.68, w * 0.55, h * 0.88, w, h * 0.74);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  const dune2 = ctx.createLinearGradient(0, h * 0.8, 0, h);
  dune2.addColorStop(0, '#964720');
  dune2.addColorStop(1, '#1a0c08');
  ctx.fillStyle = dune2;
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.9);
  ctx.bezierCurveTo(w * 0.38, h * 0.82, w * 0.68, h * 0.95, w, h * 0.84);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
}

/* ============================================================================
 * 4. SKYWAY — Radiant cerulean sky, crepuscular sunbeams, aerial arch & cloud sea
 * ============================================================================ */
function paintSkywayVista(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  variant: number
): void {
  const rng = mulberry32(seed + 404);

  // High-altitude crisp azure-to-sunlit-gold sky
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#0c2c6b');
  sky.addColorStop(0.45, '#1d63b8');
  sky.addColorStop(0.78, '#7cc0eb');
  sky.addColorStop(1, '#fae3b4');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Sun flare + diagonal crepuscular light shafts
  const sunX = w * (0.8 - variant * 0.12);
  const sunY = h * 0.14;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const sun = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 155);
  sun.addColorStop(0, 'rgba(255, 250, 232, 0.92)');
  sun.addColorStop(0.28, 'rgba(253, 224, 155, 0.4)');
  sun.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 4; i++) {
    const sx = sunX - 24 + i * 24;
    const ex = sx - 165 - i * 22;
    const beam = ctx.createLinearGradient(sx, 0, ex, h);
    beam.addColorStop(0, 'rgba(255, 250, 230, 0.18)');
    beam.addColorStop(0.65, 'rgba(186, 230, 253, 0.06)');
    beam.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx + 28, 0);
    ctx.lineTo(ex + 64, h);
    ctx.lineTo(ex, h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Distant cloud-piercing spire & sleek aerial skyway viaduct silhouette
  ctx.save();
  ctx.fillStyle = 'rgba(28, 56, 102, 0.5)';
  // Left & right distant rock pinnacles
  const spireL = w * (0.24 + variant * 0.04);
  const spireR = w * (0.64 + variant * 0.03);
  ctx.beginPath();
  ctx.moveTo(spireL - 32, h);
  ctx.lineTo(spireL - 12, h * 0.44);
  ctx.lineTo(spireL + 10, h * 0.48);
  ctx.lineTo(spireL + 28, h);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(spireR - 26, h);
  ctx.lineTo(spireR - 8, h * 0.5);
  ctx.lineTo(spireR + 14, h * 0.46);
  ctx.lineTo(spireR + 34, h);
  ctx.closePath();
  ctx.fill();

  // Slender sweeping skybridge deck connecting the two spires
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.45)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(spireL - 4, h * 0.54);
  ctx.quadraticCurveTo((spireL + spireR) * 0.5, h * 0.48, spireR + 4, h * 0.56);
  ctx.stroke();
  ctx.restore();

  // Lush multi-layered sunlit volumetric cloud sea across lower horizon
  for (let layer = 0; layer < 2; layer++) {
    const baseY = layer === 0 ? h * 0.78 : h * 0.92;
    const count = layer === 0 ? 11 : 13;
    for (let i = 0; i < count; i++) {
      const cx = (i / (count - 1)) * (w + 40) - 20 + (rng() - 0.5) * 28;
      const cy = baseY + (rng() - 0.5) * 18;
      const rx = 44 + rng() * 44;
      const ry = 22 + rng() * 20;
      drawSoftCloudPuff(
        ctx,
        cx,
        cy,
        rx,
        ry,
        layer === 0 ? 'rgba(255, 250, 238, 0.84)' : 'rgba(241, 247, 255, 0.92)',
        layer === 0 ? 'rgba(130, 174, 218, 0.56)' : 'rgba(72, 114, 168, 0.65)'
      );
    }
  }
}

/* ============================================================================
 * 5. DESERT GEODE — Twilight sandstone canyon & glowing amethyst/teal crystal spires
 * ============================================================================ */
function paintGeodeVista(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  variant: number
): void {
  const rng = mulberry32(seed + 505);

  // Twilight desert-to-amethyst sky
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#140a33');
  sky.addColorStop(0.45, '#431a66');
  sky.addColorStop(0.78, '#914258');
  sky.addColorStop(1, '#d68a52');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  drawStars(ctx, w, h * 0.46, 32, rng, 0.08);

  // Far sandstone canyon silhouette
  const farG = ctx.createLinearGradient(0, 62, 0, h);
  farG.addColorStop(0, '#5e2c3f');
  farG.addColorStop(1, '#1d0d29');
  drawRidgeSilhouette(ctx, w, h, h * 0.84, 58, 3.6, seed + 29, farG, false);

  // Crystalline luminous mist rising from the geode basin
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const cGlowX = w * (0.68 - variant * 0.14);
  const cGlow = ctx.createRadialGradient(cGlowX, h * 0.86, 8, cGlowX, h * 0.86, 155);
  cGlow.addColorStop(0, 'rgba(216, 180, 254, 0.58)');
  cGlow.addColorStop(0.45, 'rgba(139, 92, 246, 0.25)');
  cGlow.addColorStop(1, 'rgba(46, 16, 101, 0)');
  ctx.fillStyle = cGlow;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  // Foreground dark canyon rim
  drawRidgeSilhouette(ctx, w, h, h * 0.92, 42, 4.2, seed + 67, '#190c26', true);

  // Towering 3D-shaded translucent amethyst & turquoise crystal spires
  const drawCrystalSpire = (
    bx: number,
    by: number,
    len: number,
    halfW: number,
    tilt: number,
    isTeal: boolean
  ) => {
    const tipX = bx + Math.sin(tilt) * len;
    const tipY = by - Math.cos(tilt) * len;
    const midX = bx + Math.sin(tilt) * (len * 0.72);
    const midY = by - Math.cos(tilt) * (len * 0.72);
    const perpX = Math.cos(tilt) * halfW;
    const perpY = Math.sin(tilt) * halfW;

    // Lit facet (left)
    const lit = ctx.createLinearGradient(tipX, tipY, bx, by);
    if (isTeal) {
      lit.addColorStop(0, '#ccfbf1');
      lit.addColorStop(0.35, '#2dd4bf');
      lit.addColorStop(1, '#115e59');
    } else {
      lit.addColorStop(0, '#f3e8ff');
      lit.addColorStop(0.35, '#c084fc');
      lit.addColorStop(1, '#4c1d95');
    }
    ctx.fillStyle = lit;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(midX - perpX, midY - perpY);
    ctx.lineTo(bx - perpX * 0.9, by - perpY * 0.9);
    ctx.lineTo(bx, by);
    ctx.closePath();
    ctx.fill();

    // Shadowed facet (right)
    const shd = ctx.createLinearGradient(tipX, tipY, bx, by);
    if (isTeal) {
      shd.addColorStop(0, '#5eead4');
      shd.addColorStop(0.45, '#0f766e');
      shd.addColorStop(1, '#082f2e');
    } else {
      shd.addColorStop(0, '#a855f7');
      shd.addColorStop(0.45, '#581c87');
      shd.addColorStop(1, '#1e0b38');
    }
    ctx.fillStyle = shd;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx + perpX * 0.9, by + perpY * 0.9);
    ctx.lineTo(midX + perpX, midY + perpY);
    ctx.closePath();
    ctx.fill();

    // Crisp specular center ridge highlight
    ctx.strokeStyle = isTeal ? 'rgba(204, 251, 241, 0.72)' : 'rgba(245, 208, 254, 0.75)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(bx, by);
    ctx.stroke();
  };

  // Right crystal cluster
  const rx = w * (0.76 - variant * 0.05);
  drawCrystalSpire(rx - 28, h + 6, 86, 13, -0.22, true);
  drawCrystalSpire(rx, h + 8, 122, 18, 0.08, false);
  drawCrystalSpire(rx + 32, h + 6, 94, 14, 0.28, false);
  drawCrystalSpire(rx + 56, h + 10, 68, 11, 0.42, true);

  // Smaller left cluster for balance
  const lx = w * (0.14 + variant * 0.04);
  drawCrystalSpire(lx - 14, h + 8, 72, 11, -0.26, false);
  drawCrystalSpire(lx + 12, h + 8, 56, 9, 0.16, true);

  // Pinpoint crystalline sparkle glints
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 24; i++) {
    const sx = rng() * w;
    const sy = h * 0.35 + rng() * h * 0.6;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(153, 246, 228, 0.78)' : 'rgba(245, 208, 254, 0.8)';
    ctx.beginPath();
    ctx.arc(sx, sy, 0.7 + rng() * 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/* ============================================================================
 * 6. BADLANDS — Stormy sulfurous sky, jagged shale buttes & glowing acid vents
 * ============================================================================ */
function paintBadlandsVista(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  variant: number
): void {
  const rng = mulberry32(seed + 606);

  // Moody olive-ochre sulfurous storm sky
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#0d1712');
  sky.addColorStop(0.42, '#223320');
  sky.addColorStop(0.76, '#566b38');
  sky.addColorStop(1, '#9db559');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Brooding storm clouds backlit by sulfurous horizon
  for (let i = 0; i < 6; i++) {
    drawSoftCloudPuff(
      ctx,
      rng() * w,
      20 + rng() * 44,
      70 + rng() * 80,
      16 + rng() * 16,
      'rgba(18, 28, 18, 0.74)',
      'rgba(132, 204, 22, 0.18)'
    );
  }

  // Far eroded badlands spires
  const farB = ctx.createLinearGradient(0, 56, 0, h);
  farB.addColorStop(0, '#3f4f2b');
  farB.addColorStop(1, '#182112');
  drawRidgeSilhouette(ctx, w, h, h * 0.84, 68, 4.8, seed + 17, farB, true);

  // Glowing geothermal sulfur vents in the valley
  const ventX = w * (0.48 + (variant - 1) * 0.14);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const acidGlow = ctx.createRadialGradient(ventX, h * 0.9, 8, ventX, h * 0.88, 150);
  acidGlow.addColorStop(0, 'rgba(217, 249, 157, 0.72)');
  acidGlow.addColorStop(0.35, 'rgba(132, 204, 22, 0.38)');
  acidGlow.addColorStop(1, 'rgba(24, 34, 20, 0)');
  ctx.fillStyle = acidGlow;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  // Foreground jagged shale cliffs framing the glowing acid trench
  const foreB = ctx.createLinearGradient(0, 82, 0, h);
  foreB.addColorStop(0, '#26301b');
  foreB.addColorStop(1, '#0e140a');
  drawRidgeSilhouette(ctx, w, h, h * 0.94, 52, 5.2, seed + 79, foreB, true);

  // Glowing acid fissure pool & rising caustic vapor wisps
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = 'rgba(190, 242, 100, 0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(ventX - 58, h * 0.95);
  ctx.quadraticCurveTo(ventX, h * 0.88, ventX + 68, h * 0.96);
  ctx.stroke();

  for (let i = 0; i < 28; i++) {
    const px = ventX + (rng() - 0.5) * 240;
    const py = h * 0.38 + rng() * h * 0.58;
    const r = 0.8 + rng() * 1.6;
    ctx.fillStyle = `rgba(217, 249, 157, ${(0.25 + rng() * 0.55).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/* ============================================================================
 * 7. STARLIGHT — Deep cosmos, sweeping nebula, ringed gas giant & obsidian horizon
 * ============================================================================ */
function paintStarlightVista(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  variant: number
): void {
  const rng = mulberry32(seed + 707);

  // Deep cosmic obsidian sky
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#040614');
  sky.addColorStop(0.55, '#0e1336');
  sky.addColorStop(1, '#1f1d54');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Painterly sweeping cosmic nebula clouds
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const nebCenters: Array<[number, number, number, string, string]> = [
    [w * 0.28, h * 0.42, 150, 'rgba(99, 102, 241, 0.34)', 'rgba(30, 27, 75, 0)'],
    [w * 0.55, h * 0.36, 130, 'rgba(56, 189, 248, 0.24)', 'rgba(15, 23, 42, 0)'],
    [w * 0.78, h * 0.52, 145, 'rgba(168, 85, 247, 0.26)', 'rgba(30, 27, 75, 0)'],
  ];
  for (const [nx, ny, nr, c0, c1] of nebCenters) {
    const g = ctx.createRadialGradient(nx + variant * 14, ny, 8, nx + variant * 14, ny, nr);
    g.addColorStop(0, c0);
    g.addColorStop(1, c1);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();

  // Razor-sharp multi-scale starfield
  drawStars(ctx, w, h * 0.85, 95, rng, 0.12);

  // Majestic shaded ringed gas giant rising over the horizon
  const px = w * (0.74 - variant * 0.12);
  const py = h * 0.52;
  const pr = 42;

  // Back half of planet rings
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-0.26);
  ctx.strokeStyle = 'rgba(165, 180, 252, 0.36)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(0, 0, pr * 2.05, pr * 0.42, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Planet atmosphere rim glow
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const atmo = ctx.createRadialGradient(px, py, pr * 0.84, px, py, pr * 1.48);
  atmo.addColorStop(0, 'rgba(129, 140, 248, 0.45)');
  atmo.addColorStop(0.5, 'rgba(56, 189, 248, 0.14)');
  atmo.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = atmo;
  ctx.beginPath();
  ctx.arc(px, py, pr * 1.48, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Planet shaded crescent sphere
  const body = ctx.createRadialGradient(px - pr * 0.42, py - pr * 0.42, pr * 0.08, px, py, pr);
  body.addColorStop(0, '#c7d2fe');
  body.addColorStop(0.32, '#6366f1');
  body.addColorStop(0.68, '#1e1b4b');
  body.addColorStop(1, '#070a1c');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(px, py, pr, 0, Math.PI * 2);
  ctx.fill();

  // Front half of planet rings
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-0.26);
  const ringGrad = ctx.createLinearGradient(-pr * 2, 0, pr * 2, 0);
  ringGrad.addColorStop(0, 'rgba(165, 180, 252, 0.15)');
  ringGrad.addColorStop(0.45, 'rgba(224, 231, 255, 0.72)');
  ringGrad.addColorStop(0.75, 'rgba(56, 189, 248, 0.52)');
  ringGrad.addColorStop(1, 'rgba(129, 140, 248, 0.12)');
  ctx.strokeStyle = ringGrad;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, pr * 2.05, pr * 0.42, 0, 0, Math.PI);
  ctx.stroke();
  ctx.restore();

  // Dark obsidian canyon horizon silhouette + glowing cyan ion conduit rail
  drawRidgeSilhouette(ctx, w, h, h * 0.92, 34, 4.5, seed + 83, '#0a0e24', true);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const rail = ctx.createLinearGradient(0, h * 0.92, w, h * 0.88);
  rail.addColorStop(0, 'rgba(56, 189, 248, 0)');
  rail.addColorStop(0.35, 'rgba(56, 189, 248, 0.65)');
  rail.addColorStop(0.7, 'rgba(129, 140, 248, 0.65)');
  rail.addColorStop(1, 'rgba(129, 140, 248, 0)');
  ctx.strokeStyle = rail;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(w * 0.1, h * 0.95);
  ctx.quadraticCurveTo(w * 0.5, h * 0.87, w * 0.9, h * 0.93);
  ctx.stroke();
  ctx.restore();
}
