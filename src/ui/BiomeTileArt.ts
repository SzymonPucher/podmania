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

function hash2D(ix: number, iy: number, seed: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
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
 * Voronoi cellular distance helper: returns { d1, edge, cellId } where `edge = d2 - d1`
 * approaches 0 along cracks/plate boundaries.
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
 * Computes an organic edge-hugging proximity mask [0..1]:
 * - 1.0 right along the tile border and corners
 * - 0.0 across the calm center area so text stays crisp and ultra-readable
 */
function computeBorderMask(
  u: number,
  v: number,
  noiseVal: number,
  edgeReach = 0.24,
  cornerBoost = 0.18
): number {
  const dx = Math.min(u, 1 - u);
  const dy = Math.min(v, 1 - v);
  // Distance from closest edge
  const edgeDist = Math.min(dx, dy);
  // Extra organic encroachment in the four corners
  const cornerDist = Math.hypot(dx, dy);
  const edgeWeight = clamp01(1 - edgeDist / edgeReach);
  const cornerWeight = clamp01(1 - cornerDist / (edgeReach + cornerBoost));
  const raw = Math.max(edgeWeight, cornerWeight * 0.96);
  // Modulate boundary with fractal noise so it creeps naturally like real frost/rock/sand
  const noisy = raw + (noiseVal - 0.5) * 0.42 * (0.25 + raw * 0.75);
  return smoothstep(clamp01((noisy - 0.14) / 0.74));
}

/**
 * Generates (and caches) a realistic, border-hugging elemental background data URL for a biome card.
 * Keeps the center calm and dark for maximum text readability while framing the edges and corners
 * with organic, physical elemental detail (frost, molten basalt, sand, clouds, crystals, sulfur, nebula).
 */
export function getBiomeCardBackgroundUrl(biome: MapBiome, variantIndex: number): string {
  const v = ((variantIndex - 1) % 3 + 3) % 3;
  const key = `border-v2:${biome}:${v}`;
  const cached = TEXTURE_CACHE.get(key);
  if (cached) return cached;

  const baseW = 280;
  const baseH = 190;
  const outW = 560;
  const outH = 380;

  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = baseW;
  baseCanvas.height = baseH;
  const baseCtx = baseCanvas.getContext('2d');

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const ctx = outCanvas.getContext('2d');

  if (!baseCtx || !ctx) return '';

  const seed = (biome.charCodeAt(0) * 197 + biome.charCodeAt(biome.length - 1) * 71 + v * 1237) >>> 0;
  const img = baseCtx.createImageData(baseW, baseH);
  const data = img.data;

  switch (biome) {
    case 'glacier':
      paintGlacierFrostBase(data, baseW, baseH, seed);
      baseCtx.putImageData(img, 0, 0);
      ctx.drawImage(baseCanvas, 0, 0, outW, outH);
      paintGlacierFrostDetails(ctx, outW, outH, seed);
      break;
    case 'volcanic':
      paintVolcanicBorderBase(data, baseW, baseH, seed);
      baseCtx.putImageData(img, 0, 0);
      ctx.drawImage(baseCanvas, 0, 0, outW, outH);
      paintVolcanicBorderDetails(ctx, outW, outH, seed);
      break;
    case 'desert':
      paintDesertBorderBase(data, baseW, baseH, seed);
      baseCtx.putImageData(img, 0, 0);
      ctx.drawImage(baseCanvas, 0, 0, outW, outH);
      paintDesertBorderDetails(ctx, outW, outH, seed);
      break;
    case 'skyway':
      paintSkywayBorderBase(data, baseW, baseH, seed);
      baseCtx.putImageData(img, 0, 0);
      ctx.drawImage(baseCanvas, 0, 0, outW, outH);
      paintSkywayBorderDetails(ctx, outW, outH, seed);
      break;
    case 'desert_geode':
      paintGeodeBorderBase(data, baseW, baseH, seed);
      baseCtx.putImageData(img, 0, 0);
      ctx.drawImage(baseCanvas, 0, 0, outW, outH);
      paintGeodeBorderDetails(ctx, outW, outH, seed);
      break;
    case 'badlands':
      paintBadlandsBorderBase(data, baseW, baseH, seed);
      baseCtx.putImageData(img, 0, 0);
      ctx.drawImage(baseCanvas, 0, 0, outW, outH);
      paintBadlandsBorderDetails(ctx, outW, outH, seed);
      break;
    case 'starlight':
      paintStarlightBorderBase(data, baseW, baseH, seed);
      baseCtx.putImageData(img, 0, 0);
      ctx.drawImage(baseCanvas, 0, 0, outW, outH);
      paintStarlightBorderDetails(ctx, outW, outH, seed);
      break;
  }

  const url = outCanvas.toDataURL('image/jpeg', 0.9);
  TEXTURE_CACHE.set(key, url);
  return url;
}

/* ============================================================================
 * 1. GLACIER — Real frosted glass border with hoarfrost rime & dendritic ice fern crystals
 * ============================================================================ */
function paintGlacierFrostBase(data: Uint8ClampedArray, w: number, h: number, seed: number): void {
  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;

      // Multi-scale frost noise: broad organic ice creep + fine crystalline frost powder grain
      const creepNoise = fbm(u * 5.2, v * 4.2, seed + 13, 4);
      const crystalNoise = fbm(u * 14, v * 11, seed + 57, 4);
      const fineGrain = hash2D(x, y, seed + 211);
      const microIce = fbm(u * 32, v * 24, seed + 131, 3);

      const border = computeBorderMask(u, v, creepNoise * 0.72 + crystalNoise * 0.28, 0.23, 0.22);
      const thickRim = computeBorderMask(u, v, crystalNoise, 0.11, 0.14);

      // Calm deep cold-slate interior for crisp text legibility
      let r = lerp(10, 14, v);
      let g = lerp(18, 25, v);
      let b = lerp(29, 39, v);

      // Translucent cold glacial blue subsurface haze just behind the frost
      const iceHalo = smoothstep(clamp01(border * 1.25));
      r = lerp(r, 26 + crystalNoise * 28, iceHalo * 0.52);
      g = lerp(g, 82 + crystalNoise * 64, iceHalo * 0.62);
      b = lerp(b, 128 + crystalNoise * 76, iceHalo * 0.72);

      // Lacy feathery frost veil creeping inward from the border
      const lacyFrost = clamp01(border * (0.45 + 0.9 * crystalNoise) * (0.65 + 0.55 * microIce));
      r = lerp(r, 182 + fineGrain * 34, lacyFrost * 0.72);
      g = lerp(g, 224 + fineGrain * 26, lacyFrost * 0.76);
      b = lerp(b, 248 + fineGrain * 7, lacyFrost * 0.82);

      // Dense glittering white hoarfrost crust right at the outer border & corners
      const rime = clamp01(thickRim * (0.6 + 0.75 * microIce) + thickRim * fineGrain * 0.28);
      r = lerp(r, 232, rime * 0.78);
      g = lerp(g, 246, rime * 0.82);
      b = lerp(b, 255, rime * 0.86);

      const idx = (y * w + x) * 4;
      data[idx] = Math.min(255, Math.max(0, r));
      data[idx + 1] = Math.min(255, Math.max(0, g));
      data[idx + 2] = Math.min(255, Math.max(0, b));
      data[idx + 3] = 255;
    }
  }
}

/**
 * Draws realistic branching dendritic "Jack Frost" ice fern crystals growing inward from the edges.
 */
function drawFrostFernBranch(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  length: number,
  depth: number,
  rng: () => number
): void {
  if (depth <= 0 || length < 5) return;

  const steps = depth >= 3 ? 5 : 3;
  const stepLen = length / steps;
  let cx = x;
  let cy = y;
  let curAngle = angle;

  for (let s = 0; s < steps; s++) {
    curAngle += (rng() - 0.5) * 0.16;
    const nx = cx + Math.cos(curAngle) * stepLen;
    const ny = cy + Math.sin(curAngle) * stepLen;

    const fade = (1 - s / (steps + 1)) * (depth / 3);
    ctx.strokeStyle = `rgba(224, 248, 255, ${(0.14 + fade * 0.36).toFixed(2)})`;
    ctx.lineWidth = Math.max(0.55, depth * 0.55 * (1 - s * 0.12));
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(nx, ny);
    ctx.stroke();

    // Fine crystalline feather needles sprouting at ~52–62° (hexagonal ice crystal angle ~60°!)
    const sideLen = length * (0.34 - s * 0.04) * (0.75 + rng() * 0.45);
    const hexAng = 0.92 + (rng() - 0.5) * 0.18; // ~53-60 deg
    if (depth > 1) {
      drawFrostFernBranch(ctx, nx, ny, curAngle + hexAng, sideLen, depth - 1, rng);
      drawFrostFernBranch(ctx, nx, ny, curAngle - hexAng, sideLen, depth - 1, rng);
    } else {
      // Delicate frost tip needles
      ctx.strokeStyle = `rgba(235, 250, 255, ${(0.18 + rng() * 0.22).toFixed(2)})`;
      ctx.lineWidth = 0.55;
      ctx.beginPath();
      ctx.moveTo(nx, ny);
      ctx.lineTo(nx + Math.cos(curAngle + 1.04) * sideLen * 0.8, ny + Math.sin(curAngle + 1.04) * sideLen * 0.8);
      ctx.moveTo(nx, ny);
      ctx.lineTo(nx + Math.cos(curAngle - 1.04) * sideLen * 0.8, ny + Math.sin(curAngle - 1.04) * sideLen * 0.8);
      ctx.stroke();
    }

    cx = nx;
    cy = ny;
  }
}

function paintGlacierFrostDetails(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const rng = mulberry32(seed + 409);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.globalCompositeOperation = 'screen';

  // Grow realistic Jack Frost fern crystals inward from all 4 corners and along edges
  const origins: Array<[number, number, number, number]> = [
    // [x, y, baseAngle, length]
    [0, 0, 0.65, 92],
    [0, 28, 0.28, 66],
    [36, 0, 1.15, 64],
    [w, 0, Math.PI - 0.65, 96],
    [w, 34, Math.PI - 0.26, 68],
    [w - 42, 0, Math.PI - 1.15, 62],
    [0, h, -0.62, 92],
    [40, h, -1.18, 62],
    [w, h, -Math.PI + 0.62, 94],
    [w - 38, h, -Math.PI + 1.16, 66],
    // Subtle mid-edge frost fronds
    [w * (0.34 + rng() * 0.14), 0, Math.PI * 0.5 + (rng() - 0.5) * 0.5, 44],
    [w * (0.62 + rng() * 0.14), 0, Math.PI * 0.5 + (rng() - 0.5) * 0.5, 42],
    [w * (0.42 + rng() * 0.18), h, -Math.PI * 0.5 + (rng() - 0.5) * 0.5, 44],
    [0, h * (0.42 + rng() * 0.16), (rng() - 0.5) * 0.45, 44],
    [w, h * (0.42 + rng() * 0.16), Math.PI + (rng() - 0.5) * 0.45, 46],
  ];

  for (const [ox, oy, ang, len] of origins) {
    drawFrostFernBranch(ctx, ox, oy, ang + (rng() - 0.5) * 0.18, len * (0.85 + rng() * 0.3), 3, rng);
  }

  // Sparkling frozen hoarfrost micro-crystals concentrated along the outer border
  for (let i = 0; i < 190; i++) {
    let gx: number;
    let gy: number;
    const side = i % 4;
    if (side === 0) {
      gx = rng() * w;
      gy = Math.pow(rng(), 2.4) * h * 0.28;
    } else if (side === 1) {
      gx = rng() * w;
      gy = h - Math.pow(rng(), 2.4) * h * 0.28;
    } else if (side === 2) {
      gx = Math.pow(rng(), 2.4) * w * 0.24;
      gy = rng() * h;
    } else {
      gx = w - Math.pow(rng(), 2.4) * w * 0.24;
      gy = rng() * h;
    }
    const rad = 0.6 + rng() * 1.5;
    ctx.fillStyle = `rgba(232, 250, 255, ${(0.25 + rng() * 0.6).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(gx, gy, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/* ============================================================================
 * 2. VOLCANIC — Charred basalt crust & glowing molten lava framing the border
 * ============================================================================ */
function paintVolcanicBorderBase(data: Uint8ClampedArray, w: number, h: number, seed: number): void {
  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;

      const creep = fbm(u * 4.8, v * 4.0, seed + 17, 4);
      const border = computeBorderMask(u, v, creep, 0.22, 0.2);

      // Calm dark obsidian-charcoal interior for high text readability
      let r = 16;
      let g = 13;
      let b = 17;

      if (border > 0.01) {
        const warpX = fbm(u * 4.5, v * 4.5, seed + 31, 3) * 0.75;
        const warpY = fbm(u * 4.5 + 3.2, v * 4.5 + 1.8, seed + 47, 3) * 0.75;
        const basalt = fbm(u * 15, v * 12, seed + 101, 3);
        const vor = voronoiEdge(u * 6.0 + warpX, v * 4.4 + warpY, seed + 53);

        const core = clamp01(1 - vor.edge / 0.055);
        const molten = clamp01(1 - vor.edge / 0.14);
        const glow = clamp01(1 - vor.edge / 0.34);

        // Cracked dark charred rock
        let br = 22 + basalt * 24 + vor.cellId * 8;
        let bg = 13 + basalt * 12 + vor.cellId * 4;
        let bb = 14 + basalt * 12 + vor.cellId * 5;

        // Fiery heat spill + molten orange-gold veins
        br += glow * glow * 160;
        bg += glow * glow * 42;
        bb += glow * glow * 6;

        br = lerp(br, 255, molten * 0.94);
        bg = lerp(bg, 118, molten * 0.9);
        bb = lerp(bb, 12, molten * 0.75);

        br = lerp(br, 255, core);
        bg = lerp(bg, 244, core * 0.95);
        bb = lerp(bb, 155, core * 0.85);

        r = lerp(r, br, border);
        g = lerp(g, bg, border);
        b = lerp(b, bb, border);
      }

      const idx = (y * w + x) * 4;
      data[idx] = Math.min(255, Math.max(0, r));
      data[idx + 1] = Math.min(255, Math.max(0, g));
      data[idx + 2] = Math.min(255, Math.max(0, b));
      data[idx + 3] = 255;
    }
  }
}

function paintVolcanicBorderDetails(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const rng = mulberry32(seed + 701);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Warm fiery rim glow along corners & bottom edge
  const cornerGlows: Array<[number, number, number]> = [
    [w * 0.92, h * 0.92, w * 0.34],
    [w * 0.08, h * 0.94, w * 0.3],
    [w * 0.94, h * 0.08, w * 0.28],
    [w * 0.06, h * 0.08, w * 0.24],
  ];
  for (const [gx, gy, rad] of cornerGlows) {
    const g = ctx.createRadialGradient(gx, gy, 4, gx, gy, rad);
    g.addColorStop(0, 'rgba(255, 105, 18, 0.34)');
    g.addColorStop(0.5, 'rgba(220, 38, 38, 0.12)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  // Drifting glowing embers hugging the outer perimeter
  for (let i = 0; i < 60; i++) {
    let ex: number;
    let ey: number;
    const side = i % 4;
    if (side === 0) {
      ex = rng() * w;
      ey = h - Math.pow(rng(), 2.2) * h * 0.26;
    } else if (side === 1) {
      ex = rng() * w;
      ey = Math.pow(rng(), 2.2) * h * 0.22;
    } else if (side === 2) {
      ex = Math.pow(rng(), 2.2) * w * 0.22;
      ey = rng() * h;
    } else {
      ex = w - Math.pow(rng(), 2.2) * w * 0.22;
      ey = rng() * h;
    }
    const r = 0.9 + rng() * 2.1;
    const g = ctx.createRadialGradient(ex, ey, 0, ex, ey, r * 2.5);
    g.addColorStop(0, 'rgba(255, 248, 190, 0.95)');
    g.addColorStop(0.45, 'rgba(255, 125, 22, 0.72)');
    g.addColorStop(1, 'rgba(255, 40, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ex, ey, r * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/* ============================================================================
 * 3. DESERT — Real wind-blown desert sand, fine grain & terracotta strata on the border
 * ============================================================================ */
function paintDesertBorderBase(data: Uint8ClampedArray, w: number, h: number, seed: number): void {
  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;

      const creep = fbm(u * 4.5, v * 3.8, seed + 19, 4);
      const border = computeBorderMask(u, v, creep, 0.23, 0.2);

      // Calm warm-espresso dark interior for crisp text legibility
      let r = 20;
      let g = 16;
      let b = 15;

      if (border > 0.01) {
        const warp = fbm(u * 3.2, v * 3.2, seed + 41, 3) * 1.1;
        const ripple = Math.sin((v * 34 + u * 8 + warp * 5.2) * Math.PI) * 0.5 + 0.5;
        const dune = fbm(u * 4.8 + warp * 0.4, v * 5.2, seed + 83, 4);
        const sandGrain = hash2D(x, y, seed + 227);

        const shade = dune * 0.58 + ripple * 0.28 + sandGrain * 0.14;
        const sunCorner = clamp01(1 - Math.hypot(u - 0.92, v - 0.12) * 1.35);

        const sr = lerp(112, 226, shade) + sunCorner * 34;
        const sg = lerp(56, 146, shade) + sunCorner * 28;
        const sb = lerp(28, 82, shade) + sunCorner * 14;

        r = lerp(r, sr, border * 0.92);
        g = lerp(g, sg, border * 0.92);
        b = lerp(b, sb, border * 0.92);
      }

      const idx = (y * w + x) * 4;
      data[idx] = Math.min(255, Math.max(0, r));
      data[idx + 1] = Math.min(255, Math.max(0, g));
      data[idx + 2] = Math.min(255, Math.max(0, b));
      data[idx + 3] = 255;
    }
  }
}

function paintDesertBorderDetails(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const rng = mulberry32(seed + 503);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  // Warm sunlight kiss on upper-right corner
  const sun = ctx.createRadialGradient(w * 0.94, h * 0.08, 4, w * 0.92, h * 0.1, w * 0.34);
  sun.addColorStop(0, 'rgba(255, 236, 185, 0.48)');
  sun.addColorStop(0.45, 'rgba(245, 158, 11, 0.16)');
  sun.addColorStop(1, 'rgba(180, 83, 9, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, w, h);

  // Fine wind-blown sunlit sand grains around edges
  for (let i = 0; i < 120; i++) {
    const side = i % 4;
    const px =
      side === 2
        ? Math.pow(rng(), 2.2) * w * 0.22
        : side === 3
          ? w - Math.pow(rng(), 2.2) * w * 0.22
          : rng() * w;
    const py =
      side === 0
        ? Math.pow(rng(), 2.2) * h * 0.22
        : side === 1
          ? h - Math.pow(rng(), 2.2) * h * 0.22
          : rng() * h;
    ctx.fillStyle = `rgba(254, 224, 172, ${(0.18 + rng() * 0.36).toFixed(2)})`;
    ctx.fillRect(px, py, 1.3, 1.3);
  }
  ctx.restore();
}

/* ============================================================================
 * 4. SKYWAY — Real billowing sunlit clouds & atmospheric sky framing the border
 * ============================================================================ */
function paintSkywayBorderBase(data: Uint8ClampedArray, w: number, h: number, seed: number): void {
  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;

      const cloudWarp = fbm(u * 3.4, v * 3.0, seed + 13, 3) * 0.65;
      const cloudN = fbm(u * 4.6 + cloudWarp, v * 3.8 + cloudWarp * 0.5, seed + 61, 4);
      const border = computeBorderMask(u, v, cloudN, 0.24, 0.22);

      // Calm deep cobalt-slate center for effortless text reading
      let r = lerp(12, 16, v);
      let g = lerp(20, 26, v);
      let b = lerp(36, 44, v);

      if (border > 0.01) {
        // Atmospheric azure sky + warm sunlit cumulus billows around edges
        const skyR = lerp(30, 125, v);
        const skyG = lerp(88, 168, v);
        const skyB = lerp(178, 226, v);

        const cloudTop = fbm(u * 4.6 + cloudWarp, (v - 0.04) * 3.8 + cloudWarp * 0.5, seed + 61, 3);
        const cloudMask = clamp01((cloudN - 0.36) * 2.35);
        const cloudLit = clamp01(0.55 + (cloudN - cloudTop) * 3.6 + (1 - v) * 0.25);

        const cr = lerp(112, 255, cloudLit);
        const cg = lerp(146, 248, cloudLit);
        const cb = lerp(194, 238, cloudLit);

        const br = lerp(skyR, cr, cloudMask * 0.8);
        const bg = lerp(skyG, cg, cloudMask * 0.8);
        const bb = lerp(skyB, cb, cloudMask * 0.78);

        r = lerp(r, br, border * 0.9);
        g = lerp(g, bg, border * 0.9);
        b = lerp(b, bb, border * 0.92);
      }

      const idx = (y * w + x) * 4;
      data[idx] = Math.min(255, Math.max(0, r));
      data[idx + 1] = Math.min(255, Math.max(0, g));
      data[idx + 2] = Math.min(255, Math.max(0, b));
      data[idx + 3] = 255;
    }
  }
}

function paintSkywayBorderDetails(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const rng = mulberry32(seed + 811);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  // Soft sunlit gold haze on the upper-right sky rim
  const sunX = w * (0.86 + rng() * 0.1);
  const sunY = h * 0.06;
  const sun = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, w * 0.36);
  sun.addColorStop(0, 'rgba(255, 248, 222, 0.58)');
  sun.addColorStop(0.4, 'rgba(253, 224, 150, 0.18)');
  sun.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, w, h);

  // Soft volumetric cloud puffs tucked into the corners
  const puffs: Array<[number, number, number]> = [
    [w * 0.06, h * 0.94, 72],
    [w * 0.18, h * 0.98, 56],
    [w * 0.92, h * 0.94, 76],
    [w * 0.8, h * 0.99, 54],
    [w * 0.08, h * 0.06, 62],
  ];
  for (const [px, py, rad] of puffs) {
    const g = ctx.createRadialGradient(px, py, 4, px, py, rad);
    g.addColorStop(0, 'rgba(255, 250, 240, 0.32)');
    g.addColorStop(0.55, 'rgba(186, 230, 253, 0.14)');
    g.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/* ============================================================================
 * 5. DESERT GEODE — Real faceted amethyst & turquoise crystal druzy encrusting the border
 * ============================================================================ */
function paintGeodeBorderBase(data: Uint8ClampedArray, w: number, h: number, seed: number): void {
  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;

      const creep = fbm(u * 5.0, v * 4.2, seed + 23, 4);
      const border = computeBorderMask(u, v, creep, 0.23, 0.22);

      // Calm deep twilight-plum dark center
      let r = 17;
      let g = 13;
      let b = 26;

      if (border > 0.01) {
        const vor = voronoiEdge(u * 8.0, v * 6.0, seed + 127);
        const stone = fbm(u * 12, v * 10, seed + 5, 3);
        const facetEdge = clamp01(1 - vor.edge / 0.14);
        const isTeal = vor.cellId > 0.72;

        let cr = isTeal ? lerp(20, 62, stone) : lerp(74, 186, stone) + vor.cellId * 34;
        let cg = isTeal ? lerp(104, 218, stone) : lerp(26, 82, stone);
        let cb = isTeal ? lerp(118, 212, stone) : lerp(128, 245, stone);

        // Specular faceted crystal ridge highlights
        cr = lerp(cr, isTeal ? 185 : 244, facetEdge * 0.6);
        cg = lerp(cg, isTeal ? 252 : 210, facetEdge * 0.6);
        cb = lerp(cb, 255, facetEdge * 0.7);

        r = lerp(r, cr, border * 0.9);
        g = lerp(g, cg, border * 0.9);
        b = lerp(b, cb, border * 0.92);
      }

      const idx = (y * w + x) * 4;
      data[idx] = Math.min(255, Math.max(0, r));
      data[idx + 1] = Math.min(255, Math.max(0, g));
      data[idx + 2] = Math.min(255, Math.max(0, b));
      data[idx + 3] = 255;
    }
  }
}

function paintGeodeBorderDetails(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const rng = mulberry32(seed + 613);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  // Faceted crystal clusters sprouting inward from all 4 corners
  const corners: Array<[number, number, number]> = [
    [0, 0, 0.72],
    [w, 0, Math.PI - 0.72],
    [0, h, -0.72],
    [w, h, -Math.PI + 0.72],
  ];
  for (const [cx, cy, baseAng] of corners) {
    for (let i = 0; i < 4; i++) {
      const ang = baseAng + (i - 1.5) * 0.34 + (rng() - 0.5) * 0.14;
      const len = 36 + rng() * 44;
      const halfW = 8 + rng() * 10;
      const tipX = cx + Math.cos(ang) * len;
      const tipY = cy + Math.sin(ang) * len;
      const px = -Math.sin(ang) * halfW;
      const py = Math.cos(ang) * halfW;
      const isTeal = i === 1 && rng() > 0.35;

      const grad = ctx.createLinearGradient(tipX, tipY, cx, cy);
      if (isTeal) {
        grad.addColorStop(0, 'rgba(153, 246, 228, 0.58)');
        grad.addColorStop(0.6, 'rgba(20, 184, 166, 0.25)');
        grad.addColorStop(1, 'rgba(17, 94, 89, 0.05)');
      } else {
        grad.addColorStop(0, 'rgba(233, 213, 255, 0.62)');
        grad.addColorStop(0.6, 'rgba(168, 85, 247, 0.28)');
        grad.addColorStop(1, 'rgba(76, 29, 149, 0.06)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(cx + px, cy + py);
      ctx.lineTo(cx - px, cy - py);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = isTeal ? 'rgba(204, 251, 241, 0.6)' : 'rgba(243, 232, 255, 0.58)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(cx + px * 0.2, cy + py * 0.2);
      ctx.stroke();
    }
  }

  // Sparkling druzy crystal glints around perimeter
  for (let i = 0; i < 70; i++) {
    const side = i % 4;
    const sx =
      side === 2
        ? Math.pow(rng(), 2.2) * w * 0.22
        : side === 3
          ? w - Math.pow(rng(), 2.2) * w * 0.22
          : rng() * w;
    const sy =
      side === 0
        ? Math.pow(rng(), 2.2) * h * 0.22
        : side === 1
          ? h - Math.pow(rng(), 2.2) * h * 0.22
          : rng() * h;
    ctx.fillStyle =
      i % 3 === 0
        ? `rgba(153, 246, 228, ${(0.3 + rng() * 0.55).toFixed(2)})`
        : `rgba(245, 208, 254, ${(0.3 + rng() * 0.55).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 0.8 + rng() * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/* ============================================================================
 * 6. BADLANDS — Cracked weathered shale crust & glowing sulfur fissures on the border
 * ============================================================================ */
function paintBadlandsBorderBase(data: Uint8ClampedArray, w: number, h: number, seed: number): void {
  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;

      const creep = fbm(u * 4.8, v * 4.0, seed + 31, 4);
      const border = computeBorderMask(u, v, creep, 0.22, 0.2);

      // Calm dark slate-charcoal center
      let r = 14;
      let g = 18;
      let b = 13;

      if (border > 0.01) {
        const warpX = fbm(u * 4.6, v * 4.6, seed + 59, 3) * 0.68;
        const warpY = fbm(u * 4.6 + 2.9, v * 4.6 + 4.3, seed + 73, 3) * 0.68;
        const shale = fbm(u * 14, v * 12, seed + 7, 3);
        const vor = voronoiEdge(u * 6.2 + warpX, v * 4.6 + warpY, seed + 89);

        const fissure = clamp01(1 - vor.edge / 0.09);
        const halo = clamp01(1 - vor.edge / 0.26);

        let br = 30 + shale * 38 + vor.cellId * 12;
        let bg = 38 + shale * 46 + vor.cellId * 16;
        let bb = 22 + shale * 24 + vor.cellId * 10;

        br += halo * halo * 52;
        bg += halo * halo * 106;
        bb += halo * halo * 16;

        br = lerp(br, 190, fissure * 0.86);
        bg = lerp(bg, 248, fissure * 0.92);
        bb = lerp(bb, 74, fissure * 0.74);

        r = lerp(r, br, border);
        g = lerp(g, bg, border);
        b = lerp(b, bb, border);
      }

      const idx = (y * w + x) * 4;
      data[idx] = Math.min(255, Math.max(0, r));
      data[idx + 1] = Math.min(255, Math.max(0, g));
      data[idx + 2] = Math.min(255, Math.max(0, b));
      data[idx + 3] = 255;
    }
  }
}

function paintBadlandsBorderDetails(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const rng = mulberry32(seed + 919);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  // Soft rising caustic vapor wisps around the corners
  const vents: Array<[number, number, number]> = [
    [w * 0.08, h * 0.92, 68],
    [w * 0.92, h * 0.9, 72],
    [w * 0.94, h * 0.12, 56],
    [w * 0.06, h * 0.14, 52],
  ];
  for (const [vx, vy, rad] of vents) {
    const g = ctx.createRadialGradient(vx, vy, 4, vx, vy, rad);
    g.addColorStop(0, 'rgba(163, 230, 53, 0.26)');
    g.addColorStop(0.55, 'rgba(101, 163, 13, 0.1)');
    g.addColorStop(1, 'rgba(24, 34, 20, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(vx, vy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Acid vent spores hugging the border
  for (let i = 0; i < 45; i++) {
    const side = i % 4;
    const px =
      side === 2
        ? Math.pow(rng(), 2.2) * w * 0.22
        : side === 3
          ? w - Math.pow(rng(), 2.2) * w * 0.22
          : rng() * w;
    const py =
      side === 0
        ? Math.pow(rng(), 2.2) * h * 0.22
        : side === 1
          ? h - Math.pow(rng(), 2.2) * h * 0.22
          : rng() * h;
    const pr = 0.9 + rng() * 1.8;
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
 * 7. STARLIGHT — Deep cosmic void center framed by swirling nebula & stars on the border
 * ============================================================================ */
function paintStarlightBorderBase(data: Uint8ClampedArray, w: number, h: number, seed: number): void {
  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;

      const wx = fbm(u * 3.2, v * 3.2, seed + 17, 3) * 0.95;
      const wy = fbm(u * 3.2 + 4.3, v * 3.2 + 2.1, seed + 43, 3) * 0.95;
      const neb1 = fbm(u * 3.8 + wx, v * 3.2 + wy, seed + 79, 4);
      const neb2 = fbm(u * 2.8 - wy * 0.6, v * 3.4 + wx * 0.6, seed + 151, 4);
      const border = computeBorderMask(u, v, neb1 * 0.65 + neb2 * 0.35, 0.24, 0.24);

      // Deep pitch-indigo space center
      let r = 8;
      let g = 10;
      let b = 22;

      if (border > 0.01) {
        const band1 = clamp01((neb1 - 0.3) * 2.1);
        const band2 = clamp01((neb2 - 0.38) * 2.2);

        let nr = 12 + band1 * 56 + band2 * 86;
        let ng = 16 + band1 * 72 + band2 * 38;
        let nb = 40 + band1 * 168 + band2 * 124;

        const filament = clamp01(1 - Math.abs(neb1 - 0.56) * 9) * band1;
        nr += filament * 42;
        ng += filament * 135;
        nb += filament * 165;

        r = lerp(r, nr, border * 0.9);
        g = lerp(g, ng, border * 0.9);
        b = lerp(b, nb, border * 0.94);
      }

      const idx = (y * w + x) * 4;
      data[idx] = Math.min(255, Math.max(0, r));
      data[idx + 1] = Math.min(255, Math.max(0, g));
      data[idx + 2] = Math.min(255, Math.max(0, b));
      data[idx + 3] = 255;
    }
  }
}

function paintStarlightBorderDetails(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const rng = mulberry32(seed + 1013);
  ctx.save();

  // Subtle shaded crescent planet tucked neatly into the upper-right corner
  const px = w * 0.92;
  const py = h * 0.14;
  const pr = 30 + rng() * 10;

  ctx.globalCompositeOperation = 'screen';
  const atmo = ctx.createRadialGradient(px, py, pr * 0.8, px, py, pr * 1.65);
  atmo.addColorStop(0, 'rgba(129, 140, 248, 0.36)');
  atmo.addColorStop(0.5, 'rgba(56, 189, 248, 0.14)');
  atmo.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = atmo;
  ctx.beginPath();
  ctx.arc(px, py, pr * 1.65, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalCompositeOperation = 'source-over';
  const body = ctx.createRadialGradient(px - pr * 0.38, py - pr * 0.38, pr * 0.08, px, py, pr);
  body.addColorStop(0, 'rgba(165, 180, 252, 0.62)');
  body.addColorStop(0.45, 'rgba(49, 46, 129, 0.78)');
  body.addColorStop(1, 'rgba(8, 11, 28, 0.95)');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(px, py, pr, 0, Math.PI * 2);
  ctx.fill();

  // Crisp realistic starfield concentrated along the outer nebula rim
  ctx.globalCompositeOperation = 'screen';
  const starColors = ['224, 242, 254', '248, 250, 252', '199, 210, 254', '254, 243, 199'];
  for (let i = 0; i < 120; i++) {
    const side = i % 4;
    const sx =
      side === 2
        ? Math.pow(rng(), 2.0) * w * 0.28
        : side === 3
          ? w - Math.pow(rng(), 2.0) * w * 0.28
          : rng() * w;
    const sy =
      side === 0
        ? Math.pow(rng(), 2.0) * h * 0.28
        : side === 1
          ? h - Math.pow(rng(), 2.0) * h * 0.28
          : rng() * h;
    const bright = rng() > 0.86;
    const sr = bright ? 1.2 + rng() * 1.1 : 0.45 + rng() * 0.9;
    const col = starColors[Math.floor(rng() * starColors.length)];

    if (bright) {
      const bloom = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr * 4.2);
      bloom.addColorStop(0, `rgba(${col}, 0.95)`);
      bloom.addColorStop(0.32, `rgba(${col}, 0.35)`);
      bloom.addColorStop(1, `rgba(${col}, 0)`);
      ctx.fillStyle = bloom;
      ctx.beginPath();
      ctx.arc(sx, sy, sr * 4.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = `rgba(${col}, ${(0.28 + rng() * 0.56).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
