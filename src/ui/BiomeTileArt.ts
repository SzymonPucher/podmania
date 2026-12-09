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

const TEXTURE_CACHE = new Map<string, string>();

// Deterministic PRNG (Mulberry32) so every biome variant looks rich and consistent
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2D(ix: number, iy: number, seed: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function valueNoise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smoothstep(x - ix);
  const fy = smoothstep(y - iy);
  const v00 = hash2D(ix, iy, seed);
  const v10 = hash2D(ix + 1, iy, seed);
  const v01 = hash2D(ix, iy + 1, seed);
  const v11 = hash2D(ix + 1, iy + 1, seed);
  return lerp(lerp(v00, v10, fx), lerp(v01, v11, fx), fy);
}

function fbm(x: number, y: number, seed: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise(x * freq, y * freq, seed + i * 97);
    norm += amp;
    freq *= 2.04;
    amp *= 0.5;
  }
  return sum / norm;
}

/**
 * Voronoi cellular distance helper: returns { d1, edge } where `edge = d2 - d1`
 * is near 0 along cracks/plate boundaries (ideal for lava veins, ice cracks, and cracked earth).
 */
function voronoiEdge(x: number, y: number, seed: number): { d1: number; edge: number; cellId: number } {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let d1 = 99;
  let d2 = 99;
  let cellId = 0;

  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = ix + dx;
      const cy = iy + dy;
      const px = cx + 0.14 + 0.72 * hash2D(cx, cy, seed);
      const py = cy + 0.14 + 0.72 * hash2D(cx, cy, seed + 521);
      const dist = Math.hypot(x - px, y - py);
      if (dist < d1) {
        d2 = d1;
        d1 = dist;
        cellId = hash2D(cx, cy, seed + 1301);
      } else if (dist < d2) {
        d2 = dist;
      }
    }
  }
  return { d1, edge: d2 - d1, cellId };
}

/**
 * Generates (and caches) a rich, procedural elemental background data URL for a biome card.
 * Uses 3 deterministic variants per biome so neighboring tiles feel organic and distinct.
 */
export function getBiomeCardBackgroundUrl(biome: MapBiome, variantIndex: number): string {
  const v = ((variantIndex - 1) % 3 + 3) % 3;
  const key = `${biome}:${v}`;
  const cached = TEXTURE_CACHE.get(key);
  if (cached) return cached;

  const baseW = 240;
  const baseH = 156;
  const outW = 480;
  const outH = 312;

  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = baseW;
  baseCanvas.height = baseH;
  const baseCtx = baseCanvas.getContext('2d');

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const ctx = outCanvas.getContext('2d');

  if (!baseCtx || !ctx) return '';

  const seed = (biome.charCodeAt(0) * 131 + biome.charCodeAt(biome.length - 1) * 53 + v * 997) >>> 0;
  const img = baseCtx.createImageData(baseW, baseH);
  const data = img.data;

  switch (biome) {
    case 'glacier':
      paintGlacierBase(data, baseW, baseH, seed);
      baseCtx.putImageData(img, 0, 0);
      ctx.drawImage(baseCanvas, 0, 0, outW, outH);
      paintGlacierDetails(ctx, outW, outH, seed);
      break;
    case 'volcanic':
      paintVolcanicBase(data, baseW, baseH, seed);
      baseCtx.putImageData(img, 0, 0);
      ctx.drawImage(baseCanvas, 0, 0, outW, outH);
      paintVolcanicDetails(ctx, outW, outH, seed);
      break;
    case 'desert':
      paintDesertBase(data, baseW, baseH, seed);
      baseCtx.putImageData(img, 0, 0);
      ctx.drawImage(baseCanvas, 0, 0, outW, outH);
      paintDesertDetails(ctx, outW, outH, seed);
      break;
    case 'skyway':
      paintSkywayBase(data, baseW, baseH, seed);
      baseCtx.putImageData(img, 0, 0);
      ctx.drawImage(baseCanvas, 0, 0, outW, outH);
      paintSkywayDetails(ctx, outW, outH, seed);
      break;
    case 'desert_geode':
      paintGeodeBase(data, baseW, baseH, seed);
      baseCtx.putImageData(img, 0, 0);
      ctx.drawImage(baseCanvas, 0, 0, outW, outH);
      paintGeodeDetails(ctx, outW, outH, seed);
      break;
    case 'badlands':
      paintBadlandsBase(data, baseW, baseH, seed);
      baseCtx.putImageData(img, 0, 0);
      ctx.drawImage(baseCanvas, 0, 0, outW, outH);
      paintBadlandsDetails(ctx, outW, outH, seed);
      break;
    case 'starlight':
      paintStarlightBase(data, baseW, baseH, seed);
      baseCtx.putImageData(img, 0, 0);
      ctx.drawImage(baseCanvas, 0, 0, outW, outH);
      paintStarlightDetails(ctx, outW, outH, seed);
      break;
  }

  const url = outCanvas.toDataURL('image/jpeg', 0.88);
  TEXTURE_CACHE.set(key, url);
  return url;
}

/* ============================================================================
 * 1. GLACIER — Deep translucent frozen ice, frost rime & crystalline fractures
 * ============================================================================ */
function paintGlacierBase(data: Uint8ClampedArray, w: number, h: number, seed: number): void {
  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const warpX = fbm(u * 3.5, v * 3.5, seed + 11, 3) * 0.65;
      const warpY = fbm(u * 3.5 + 4.1, v * 3.5 + 2.3, seed + 29, 3) * 0.65;

      const iceDepth = fbm(u * 4.2 + warpX, v * 3.4 + warpY, seed, 4);
      const vor = voronoiEdge(u * 5.2 + warpX * 0.8, v * 3.6 + warpY * 0.8, seed + 71);

      // Sharp crystalline fracture highlights where Voronoi cell edges meet
      const crack = clamp01(1 - vor.edge / 0.085);
      const subCrack = clamp01(1 - vor.edge / 0.22);

      // Hoarfrost rim near top & outer corners
      const edgeFrost = clamp01(
        (Math.pow(1 - v, 2.2) * 0.72 + Math.pow(Math.abs(u - 0.5) * 2, 2.4) * 0.32) *
          (0.55 + 0.65 * fbm(u * 10, v * 10, seed + 193, 3))
      );

      // Deep glacial sapphire -> icy cyan -> bright frost white
      let r = lerp(10, 42, iceDepth) + subCrack * 28 + vor.cellId * 14;
      let g = lerp(42, 128, iceDepth) + subCrack * 56 + vor.cellId * 22;
      let b = lerp(76, 178, iceDepth) + subCrack * 64 + vor.cellId * 18;

      // Specular ice fracture lines
      r = lerp(r, 215, crack * 0.72);
      g = lerp(g, 244, crack * 0.78);
      b = lerp(b, 255, crack * 0.85);

      // Top/edge frozen hoarfrost glaze
      r = lerp(r, 214, edgeFrost * 0.58);
      g = lerp(g, 240, edgeFrost * 0.62);
      b = lerp(b, 255, edgeFrost * 0.68);

      const idx = (y * w + x) * 4;
      data[idx] = Math.min(255, Math.max(0, r));
      data[idx + 1] = Math.min(255, Math.max(0, g));
      data[idx + 2] = Math.min(255, Math.max(0, b));
      data[idx + 3] = 255;
    }
  }
}

function paintGlacierDetails(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const rng = mulberry32(seed + 409);

  // Diagonal icy light sheen across frozen surface
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const sheen = ctx.createLinearGradient(0, 0, w * 0.9, h * 0.85);
  sheen.addColorStop(0, 'rgba(210, 246, 255, 0.24)');
  sheen.addColorStop(0.28, 'rgba(125, 211, 252, 0.06)');
  sheen.addColorStop(0.55, 'rgba(224, 247, 255, 0.16)');
  sheen.addColorStop(1, 'rgba(14, 116, 144, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  // Crisp realistic branching ice fractures (dark subsurface shadow + bright specular edge)
  ctx.globalCompositeOperation = 'source-over';
  const crackCount = 4;
  for (let c = 0; c < crackCount; c++) {
    let px = c % 2 === 0 ? rng() * w * 0.35 : w * (0.65 + rng() * 0.35);
    let py = rng() * h * 0.85;
    let angle = c % 2 === 0 ? (rng() - 0.35) * 0.9 : Math.PI + (rng() - 0.5) * 0.9;
    const pts: [number, number][] = [[px, py]];
    const segs = 7 + Math.floor(rng() * 5);
    for (let s = 0; s < segs; s++) {
      const len = 18 + rng() * 34;
      angle += (rng() - 0.5) * 0.72;
      px += Math.cos(angle) * len;
      py += Math.sin(angle) * len;
      pts.push([px, py]);
    }

    // Subsurface dark crack depth
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y + 1.4) : ctx.lineTo(x, y + 1.4)));
    ctx.strokeStyle = 'rgba(4, 24, 46, 0.55)';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Specular frozen white-cyan fissure
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.strokeStyle = 'rgba(224, 248, 255, 0.75)';
    ctx.lineWidth = 1.15;
    ctx.stroke();

    // Small splinter offshoot
    if (pts.length > 3) {
      const [bx, by] = pts[2];
      const bAng = angle + (rng() > 0.5 ? 0.7 : -0.7);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(bAng) * 26, by + Math.sin(bAng) * 26);
      ctx.lineTo(bx + Math.cos(bAng + 0.3) * 44, by + Math.sin(bAng + 0.3) * 44);
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.lineWidth = 0.85;
      ctx.stroke();
    }
  }

  // Fine frost crystal glints
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 65; i++) {
    const gx = rng() * w;
    const gy = rng() * h;
    const rad = 0.7 + rng() * 1.6;
    ctx.fillStyle = `rgba(224, 248, 255, ${(0.22 + rng() * 0.55).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(gx, gy, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/* ============================================================================
 * 2. VOLCANIC — Charred basalt stone plates over real glowing fire & molten lava
 * ============================================================================ */
function paintVolcanicBase(data: Uint8ClampedArray, w: number, h: number, seed: number): void {
  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const warpX = fbm(u * 3.8, v * 3.8, seed + 17, 3) * 0.9;
      const warpY = fbm(u * 3.8 + 5.2, v * 3.8 + 1.9, seed + 37, 3) * 0.9;

      const basalt = fbm(u * 12, v * 10, seed + 101, 4);
      const vor = voronoiEdge(u * 4.4 + warpX, v * 3.1 + warpY, seed + 53);

      // Molten lava rivers between dark basalt plates — stronger toward lower/right zones
      const heatBias = 0.75 + 0.45 * v + 0.25 * u;
      const lavaEdge = vor.edge / heatBias;

      const core = clamp01(1 - lavaEdge / 0.042);
      const molten = clamp01(1 - lavaEdge / 0.11);
      const glow = clamp01(1 - lavaEdge / 0.28);

      // Dark rough volcanic basalt base
      let r = 18 + basalt * 28 + vor.cellId * 10;
      let g = 11 + basalt * 16 + vor.cellId * 5;
      let b = 13 + basalt * 16 + vor.cellId * 6;

      // Ambient fiery crimson-orange heat spill onto adjacent basalt
      r += glow * glow * 135;
      g += glow * glow * 34;
      b += glow * glow * 6;

      // Incandescent molten lava channel
      r = lerp(r, 255, molten * 0.92);
      g = lerp(g, 118, molten * 0.88);
      b = lerp(b, 14, molten * 0.75);

      // White-hot yellow lava core
      r = lerp(r, 255, core);
      g = lerp(g, 242, core * 0.95);
      b = lerp(b, 145, core * 0.85);

      const idx = (y * w + x) * 4;
      data[idx] = Math.min(255, Math.max(0, r));
      data[idx + 1] = Math.min(255, Math.max(0, g));
      data[idx + 2] = Math.min(255, Math.max(0, b));
      data[idx + 3] = 255;
    }
  }
}

function paintVolcanicDetails(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const rng = mulberry32(seed + 701);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Soft fiery furnace underglow rising from the bottom
  const underGlow = ctx.createRadialGradient(w * 0.72, h * 1.08, 12, w * 0.7, h * 0.95, w * 0.72);
  underGlow.addColorStop(0, 'rgba(255, 110, 20, 0.42)');
  underGlow.addColorStop(0.45, 'rgba(220, 38, 38, 0.16)');
  underGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = underGlow;
  ctx.fillRect(0, 0, w, h);

  // Realistic glowing floating fire embers & sparks (mix of bokeh and sharp sparks)
  for (let i = 0; i < 48; i++) {
    const ex = rng() * w;
    const ey = rng() * h;
    const isBokeh = rng() < 0.25;
    const r = isBokeh ? 3.5 + rng() * 5 : 0.9 + rng() * 1.9;
    const g = ctx.createRadialGradient(ex, ey, 0, ex, ey, r * 2.2);
    if (isBokeh) {
      g.addColorStop(0, 'rgba(255, 160, 45, 0.35)');
      g.addColorStop(0.5, 'rgba(255, 72, 10, 0.16)');
      g.addColorStop(1, 'rgba(255, 40, 0, 0)');
    } else {
      g.addColorStop(0, 'rgba(255, 248, 185, 0.95)');
      g.addColorStop(0.45, 'rgba(255, 130, 25, 0.72)');
      g.addColorStop(1, 'rgba(255, 40, 0, 0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ex, ey, r * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/* ============================================================================
 * 3. DESERT — Real sun-baked earth, sandstone strata & wind-rippled sand dunes
 * ============================================================================ */
function paintDesertBase(data: Uint8ClampedArray, w: number, h: number, seed: number): void {
  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      // Sweeping organic dune elevation + wind-carved fine sand ripples
      const warp = fbm(u * 2.6, v * 2.6, seed + 19, 3) * 1.4;
      const duneWave = Math.sin((u * 4.2 + v * 6.5 + warp * 1.7) * Math.PI * 0.85) * 0.5 + 0.5;
      const fineRipples = Math.sin((v * 28 + u * 6 + warp * 4.8) * Math.PI) * 0.5 + 0.5;
      const grain = fbm(u * 26, v * 22, seed + 83, 3);
      const rockStrata = fbm(u * 3.2, v * 11 + warp * 0.5, seed + 149, 4);

      // Sunlit directional lighting from upper-right
      const sunLight = clamp01(1 - Math.hypot(u - 0.86, v - 0.14) * 1.05);
      const shade = duneWave * 0.62 + fineRipples * 0.18 + rockStrata * 0.2;

      // Rich terracotta / red-rock / golden-ochre earth palette
      let r = lerp(74, 214, shade) + grain * 18 + sunLight * 42;
      let g = lerp(34, 132, shade) + grain * 12 + sunLight * 34;
      let b = lerp(18, 72, shade) + grain * 8 + sunLight * 18;

      // Subtle deeper canyon shadow toward lower-left
      const shadowMask = clamp01((1 - u) * 0.35 + v * 0.3);
      r *= 1 - shadowMask * 0.28;
      g *= 1 - shadowMask * 0.32;
      b *= 1 - shadowMask * 0.3;

      const idx = (y * w + x) * 4;
      data[idx] = Math.min(255, Math.max(0, r));
      data[idx + 1] = Math.min(255, Math.max(0, g));
      data[idx + 2] = Math.min(255, Math.max(0, b));
      data[idx + 3] = 255;
    }
  }
}

function paintDesertDetails(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const rng = mulberry32(seed + 503);
  ctx.save();

  // Warm atmospheric desert sunlight bloom in upper-right
  ctx.globalCompositeOperation = 'screen';
  const sun = ctx.createRadialGradient(w * 0.88, h * 0.14, 6, w * 0.85, h * 0.18, w * 0.56);
  sun.addColorStop(0, 'rgba(255, 240, 195, 0.52)');
  sun.addColorStop(0.35, 'rgba(245, 165, 65, 0.22)');
  sun.addColorStop(1, 'rgba(180, 83, 9, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, w, h);

  // Subtle sunlit drifting sand dust streaks
  for (let i = 0; i < 6; i++) {
    const sy = h * (0.2 + rng() * 0.7);
    const grad = ctx.createLinearGradient(0, sy, w, sy - 24);
    grad.addColorStop(0, 'rgba(254, 215, 170, 0)');
    grad.addColorStop(0.5, 'rgba(254, 215, 170, 0.08)');
    grad.addColorStop(1, 'rgba(254, 215, 170, 0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 6 + rng() * 14;
    ctx.beginPath();
    ctx.moveTo(0, sy);
    ctx.quadraticCurveTo(w * 0.5, sy - 18 + rng() * 24, w, sy - 14);
    ctx.stroke();
  }
  ctx.restore();
}

/* ============================================================================
 * 4. SKYWAY — Real high-altitude atmospheric sky, sunlit clouds & sunbeams
 * ============================================================================ */
function paintSkywayBase(data: Uint8ClampedArray, w: number, h: number, seed: number): void {
  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;

      // Real high-altitude atmospheric sky gradient (deep zenith blue -> bright horizon blue -> warm gold mist)
      const horizon = Math.pow(v, 1.55);
      let r = lerp(22, 138, horizon);
      let g = lerp(68, 178, horizon);
      let b = lerp(152, 224, horizon);

      // Warm golden sunlight wash along lower-right horizon
      const goldWash = clamp01((v * 0.75 + u * 0.45) - 0.38);
      r = lerp(r, 232, goldWash * 0.45);
      g = lerp(g, 198, goldWash * 0.35);
      b = lerp(b, 148, goldWash * 0.22);

      // Multi-octave volumetric cumulus clouds
      const warp = fbm(u * 2.5, v * 2.2, seed + 13, 3) * 0.65;
      const cloudN = fbm(u * 3.6 + warp, v * 2.8 + warp * 0.4, seed + 61, 4);
      const cloudMask = clamp01((cloudN - 0.44 + v * 0.14) * 2.45);

      // Sunlit cloud top vs shadowed slate-blue cloud base (computed by sampling slightly higher)
      const cloudTop = fbm(u * 3.6 + warp, (v - 0.045) * 2.8 + warp * 0.4, seed + 61, 3);
      const cloudLit = clamp01(0.55 + (cloudN - cloudTop) * 3.4 + (1 - v) * 0.25);

      const cr = lerp(92, 255, cloudLit);
      const cg = lerp(124, 248, cloudLit);
      const cb = lerp(168, 236, cloudLit);

      r = lerp(r, cr, cloudMask * 0.76);
      g = lerp(g, cg, cloudMask * 0.76);
      b = lerp(b, cb, cloudMask * 0.74);

      const idx = (y * w + x) * 4;
      data[idx] = Math.min(255, Math.max(0, r));
      data[idx + 1] = Math.min(255, Math.max(0, g));
      data[idx + 2] = Math.min(255, Math.max(0, b));
      data[idx + 3] = 255;
    }
  }
}

function paintSkywayDetails(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const rng = mulberry32(seed + 811);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  // Soft golden sun glow & diagonal crepuscular sunbeams piercing the clouds
  const sunX = w * (0.78 + rng() * 0.14);
  const sunY = h * 0.08;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, w * 0.62);
  sunGlow.addColorStop(0, 'rgba(255, 248, 220, 0.68)');
  sunGlow.addColorStop(0.28, 'rgba(253, 224, 150, 0.24)');
  sunGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, w, h);

  // Diagonal light shafts
  for (let i = 0; i < 4; i++) {
    const startX = sunX - 20 + i * 26;
    const endX = startX - w * (0.42 + i * 0.08);
    const beam = ctx.createLinearGradient(startX, 0, endX, h);
    beam.addColorStop(0, 'rgba(255, 248, 224, 0.16)');
    beam.addColorStop(0.6, 'rgba(186, 230, 253, 0.06)');
    beam.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(startX, 0);
    ctx.lineTo(startX + 34 + rng() * 26, 0);
    ctx.lineTo(endX + 75, h);
    ctx.lineTo(endX, h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/* ============================================================================
 * 5. DESERT GEODE — Cracked mineral earth revealing glowing amethyst & turquoise crystals
 * ============================================================================ */
function paintGeodeBase(data: Uint8ClampedArray, w: number, h: number, seed: number): void {
  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const warpX = fbm(u * 3.4, v * 3.4, seed + 23, 3) * 0.65;
      const warpY = fbm(u * 3.4 + 3.7, v * 3.4 + 1.4, seed + 41, 3) * 0.65;

      const stone = fbm(u * 8.5 + warpX, v * 7.5 + warpY, seed + 5, 4);
      const vor = voronoiEdge(u * 5.5 + warpX * 0.7, v * 4.2 + warpY * 0.7, seed + 127);

      // Warm canyon sandstone outer crust transitioning into deep crystalline amethyst interior
      const cavernMask = clamp01(1.15 - Math.hypot((u - 0.62) * 1.15, (v - 0.52) * 1.1));
      const facetEdge = clamp01(1 - vor.edge / 0.12);

      // Outer terracotta-brown rock
      const rockR = lerp(52, 138, stone);
      const rockG = lerp(28, 72, stone);
      const rockB = lerp(24, 48, stone);

      // Inner glowing amethyst + teal crystal facets
      const isTeal = vor.cellId > 0.74;
      const crysR = isTeal ? lerp(18, 56, stone) : lerp(58, 178, stone) + vor.cellId * 38;
      const crysG = isTeal ? lerp(88, 210, stone) : lerp(22, 76, stone);
      const crysB = isTeal ? lerp(112, 205, stone) : lerp(108, 238, stone) + vor.cellId * 24;

      let r = lerp(rockR, crysR, cavernMask);
      let g = lerp(rockG, crysG, cavernMask);
      let b = lerp(rockB, crysB, cavernMask);

      // Crisp specular mineral facet edges
      r = lerp(r, isTeal ? 175 : 238, facetEdge * cavernMask * 0.55);
      g = lerp(g, isTeal ? 250 : 202, facetEdge * cavernMask * 0.55);
      b = lerp(b, 255, facetEdge * cavernMask * 0.65);

      const idx = (y * w + x) * 4;
      data[idx] = Math.min(255, Math.max(0, r));
      data[idx + 1] = Math.min(255, Math.max(0, g));
      data[idx + 2] = Math.min(255, Math.max(0, b));
      data[idx + 3] = 255;
    }
  }
}

function paintGeodeDetails(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const rng = mulberry32(seed + 613);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  // Luminous violet-teal crystalline core glow
  const glow = ctx.createRadialGradient(w * 0.76, h * 0.55, 8, w * 0.74, h * 0.55, w * 0.48);
  glow.addColorStop(0, 'rgba(216, 180, 254, 0.34)');
  glow.addColorStop(0.5, 'rgba(139, 92, 246, 0.14)');
  glow.addColorStop(1, 'rgba(46, 16, 101, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Translucent shaded crystal prisms growing along right edge
  const shards = 6;
  for (let i = 0; i < shards; i++) {
    const baseX = w * (0.64 + rng() * 0.38);
    const baseY = h * (0.85 + rng() * 0.25);
    const len = 55 + rng() * 95;
    const width = 14 + rng() * 20;
    const tilt = -Math.PI * 0.5 + (rng() - 0.55) * 0.55;
    const tipX = baseX + Math.cos(tilt) * len;
    const tipY = baseY + Math.sin(tilt) * len;
    const perpX = -Math.sin(tilt) * width * 0.5;
    const perpY = Math.cos(tilt) * width * 0.5;
    const isTeal = i % 3 === 0;

    const grad = ctx.createLinearGradient(tipX, tipY, baseX, baseY);
    if (isTeal) {
      grad.addColorStop(0, 'rgba(153, 246, 228, 0.58)');
      grad.addColorStop(0.55, 'rgba(20, 184, 166, 0.26)');
      grad.addColorStop(1, 'rgba(17, 94, 89, 0.05)');
    } else {
      grad.addColorStop(0, 'rgba(233, 213, 255, 0.62)');
      grad.addColorStop(0.55, 'rgba(168, 85, 247, 0.28)');
      grad.addColorStop(1, 'rgba(76, 29, 149, 0.06)');
    }

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(baseX + perpX, baseY + perpY);
    ctx.lineTo(baseX - perpX, baseY - perpY);
    ctx.closePath();
    ctx.fill();

    // Specular ridge edge
    ctx.strokeStyle = isTeal ? 'rgba(204, 251, 241, 0.55)' : 'rgba(243, 232, 255, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(baseX + perpX * 0.2, baseY + perpY * 0.2);
    ctx.stroke();
  }

  // Tiny mineral crystal sparkles
  for (let i = 0; i < 36; i++) {
    const sx = w * (0.35 + rng() * 0.65);
    const sy = rng() * h;
    const sr = 0.8 + rng() * 1.5;
    ctx.fillStyle =
      i % 3 === 0
        ? `rgba(153, 246, 228, ${(0.3 + rng() * 0.55).toFixed(2)})`
        : `rgba(245, 208, 254, ${(0.3 + rng() * 0.55).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/* ============================================================================
 * 6. BADLANDS — Cracked weathered shale earth, glowing sulfur fissures & acid mist
 * ============================================================================ */
function paintBadlandsBase(data: Uint8ClampedArray, w: number, h: number, seed: number): void {
  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const warpX = fbm(u * 4.2, v * 4.2, seed + 31, 3) * 0.72;
      const warpY = fbm(u * 4.2 + 2.9, v * 4.2 + 5.1, seed + 59, 3) * 0.72;

      const shale = fbm(u * 13, v * 10, seed + 7, 4);
      const vor = voronoiEdge(u * 4.8 + warpX, v * 3.5 + warpY, seed + 89);

      // Glowing acid-lime sulfur cracks & fumarole seepage
      const fissure = clamp01(1 - vor.edge / 0.085);
      const halo = clamp01(1 - vor.edge / 0.25);

      // Weathered olive-slate & dark mudstone earth
      let r = 28 + shale * 38 + vor.cellId * 14;
      let g = 36 + shale * 46 + vor.cellId * 16;
      let b = 22 + shale * 26 + vor.cellId * 10;

      // Toxic chartreuse mineral glow around fissures
      r += halo * halo * 46;
      g += halo * halo * 98;
      b += halo * halo * 16;

      r = lerp(r, 186, fissure * 0.85);
      g = lerp(g, 248, fissure * 0.92);
      b = lerp(b, 72, fissure * 0.72);

      // Rising sulfur vapor haze
      const vapor = fbm(u * 3.2 - v * 0.6, v * 2.8, seed + 211, 3);
      const vaporMask = clamp01((vapor - 0.45) * 1.7) * (0.25 + 0.55 * v);
      r = lerp(r, 128, vaporMask * 0.4);
      g = lerp(g, 178, vaporMask * 0.45);
      b = lerp(b, 68, vaporMask * 0.35);

      const idx = (y * w + x) * 4;
      data[idx] = Math.min(255, Math.max(0, r));
      data[idx + 1] = Math.min(255, Math.max(0, g));
      data[idx + 2] = Math.min(255, Math.max(0, b));
      data[idx + 3] = 255;
    }
  }
}

function paintBadlandsDetails(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const rng = mulberry32(seed + 919);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  // Soft billowing caustic sulfur mist plumes
  for (let i = 0; i < 5; i++) {
    const cx = w * (0.15 + rng() * 0.75);
    const cy = h * (0.4 + rng() * 0.6);
    const rad = 55 + rng() * 85;
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
    g.addColorStop(0, 'rgba(163, 230, 53, 0.22)');
    g.addColorStop(0.55, 'rgba(101, 163, 13, 0.1)');
    g.addColorStop(1, 'rgba(24, 34, 20, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glowing rising acid vent spores
  for (let i = 0; i < 34; i++) {
    const px = rng() * w;
    const py = rng() * h;
    const pr = 1 + rng() * 2;
    const g = ctx.createRadialGradient(px, py, 0, px, py, pr * 2.4);
    g.addColorStop(0, 'rgba(217, 249, 157, 0.85)');
    g.addColorStop(0.5, 'rgba(132, 204, 22, 0.42)');
    g.addColorStop(1, 'rgba(132, 204, 22, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, pr * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/* ============================================================================
 * 7. STARLIGHT — Real deep cosmos, swirling nebula clouds & multi-scale starfield
 * ============================================================================ */
function paintStarlightBase(data: Uint8ClampedArray, w: number, h: number, seed: number): void {
  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;

      // Domain-warped cosmic nebula gas clouds
      const wx = fbm(u * 2.8, v * 2.8, seed + 17, 3) * 1.1;
      const wy = fbm(u * 2.8 + 4.3, v * 2.8 + 2.1, seed + 43, 3) * 1.1;
      const neb1 = fbm(u * 3.1 + wx, v * 2.6 + wy, seed + 79, 4);
      const neb2 = fbm(u * 2.4 - wy * 0.7, v * 3.0 + wx * 0.7, seed + 151, 4);

      const band1 = clamp01((neb1 - 0.36) * 2.1);
      const band2 = clamp01((neb2 - 0.44) * 2.2);

      // Deep space indigo-black void
      let r = 7 + band1 * 48 + band2 * 76;
      let g = 10 + band1 * 56 + band2 * 34;
      let b = 26 + band1 * 145 + band2 * 112;

      // Cyan ionized filament glow along nebula ridges
      const filament = clamp01(1 - Math.abs(neb1 - 0.56) * 10) * band1;
      r += filament * 36;
      g += filament * 118;
      b += filament * 155;

      const idx = (y * w + x) * 4;
      data[idx] = Math.min(255, Math.max(0, r));
      data[idx + 1] = Math.min(255, Math.max(0, g));
      data[idx + 2] = Math.min(255, Math.max(0, b));
      data[idx + 3] = 255;
    }
  }
}

function paintStarlightDetails(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const rng = mulberry32(seed + 1013);
  ctx.save();

  // Subtle shaded crescent planet with atmospheric rim light in upper-right
  const px = w * (0.78 + rng() * 0.1);
  const py = h * (0.24 + rng() * 0.1);
  const pr = 34 + rng() * 14;

  // Planet atmosphere halo
  ctx.globalCompositeOperation = 'screen';
  const atmo = ctx.createRadialGradient(px, py, pr * 0.82, px, py, pr * 1.6);
  atmo.addColorStop(0, 'rgba(129, 140, 248, 0.34)');
  atmo.addColorStop(0.45, 'rgba(56, 189, 248, 0.14)');
  atmo.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = atmo;
  ctx.beginPath();
  ctx.arc(px, py, pr * 1.6, 0, Math.PI * 2);
  ctx.fill();

  // Shaded planet body
  ctx.globalCompositeOperation = 'source-over';
  const body = ctx.createRadialGradient(px - pr * 0.38, py - pr * 0.38, pr * 0.08, px, py, pr);
  body.addColorStop(0, 'rgba(165, 180, 252, 0.58)');
  body.addColorStop(0.45, 'rgba(49, 46, 129, 0.72)');
  body.addColorStop(1, 'rgba(8, 11, 28, 0.92)');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(px, py, pr, 0, Math.PI * 2);
  ctx.fill();

  // Crisp realistic multi-scale starfield with color temperature variation
  ctx.globalCompositeOperation = 'screen';
  const starColors = [
    '224, 242, 254', // blue-white
    '248, 250, 252', // pure white
    '199, 210, 254', // indigo-white
    '254, 243, 199', // warm star
  ];
  for (let i = 0; i < 130; i++) {
    const sx = rng() * w;
    const sy = rng() * h;
    const bright = rng() > 0.88;
    const sr = bright ? 1.3 + rng() * 1.2 : 0.45 + rng() * 0.95;
    const col = starColors[Math.floor(rng() * starColors.length)];
    const alpha = bright ? 0.88 : 0.28 + rng() * 0.55;

    if (bright) {
      const bloom = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr * 4.5);
      bloom.addColorStop(0, `rgba(${col}, 0.95)`);
      bloom.addColorStop(0.3, `rgba(${col}, 0.35)`);
      bloom.addColorStop(1, `rgba(${col}, 0)`);
      ctx.fillStyle = bloom;
      ctx.beginPath();
      ctx.arc(sx, sy, sr * 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = `rgba(${col}, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
