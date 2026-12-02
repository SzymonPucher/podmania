import * as THREE from 'three';

/**
 * Proposition #1: "Topographic LIDAR Map (Canyon Contours)" main menu backdrop.
 * Single fullscreen procedural shader pass — zero track loaded at boot, never disappears,
 * and fills the viewport evenly so an always-centered menu card floats cleanly above it:
 * - Slowly scrolling canyon topography with mathematically uniform cyan & amber contour lines
 * - Winding dashed amber racing spline threading down the canyon floor
 * - Pulsing diamond checkpoint beacons with expanding LIDAR ping rings
 * - Gentle sweeping LIDAR scan wave & subtle edge coordinate ticks
 */
export class MenuBackdrop {
  public readonly scene = new THREE.Scene();
  public readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  private readonly geometry: THREE.PlaneGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly mesh: THREE.Mesh;

  constructor() {
    this.geometry = new THREE.PlaneGeometry(2, 2);
    this.material = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uResolution: { value: new THREE.Vector2(1280, 720) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        precision highp float;

        uniform float uTime;
        uniform vec2 uResolution;

        varying vec2 vUv;

        float hash21(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.53);
          return fract(p.x * p.y);
        }

        float valueNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float amp = 0.5;
          mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 4; i++) {
            v += amp * valueNoise(p);
            p = rot * p * 2.02;
            amp *= 0.5;
          }
          return v;
        }

        // Gently winding canyon centerline (spans across the screen so it frames the centered menu)
        float canyonCenterX(float y) {
          return sin(y * 0.42) * 1.15 + cos(y * 0.19) * 0.62;
        }

        // Continuous topographic elevation field [0..~2.4]
        float elevation(vec2 p) {
          float cx = canyonCenterX(p.y);
          float dx = abs(p.x - cx);

          // Deep carved canyon channel rising into broad mesa ridges
          float valley = smoothstep(0.32, 1.75, dx);
          float outerMesa = smoothstep(1.35, 3.1, dx);

          float nBroad = fbm(p * 0.46 + vec2(4.2, 1.7));
          float nDetail = valueNoise(p * 1.35 + vec2(9.1, 3.3));

          float h = valley * (0.45 + nBroad * 1.35) + outerMesa * (0.35 + nBroad * 0.55);
          h += (nDetail - 0.5) * 0.12 * valley;
          // Gentle floor variation inside the canyon channel
          h += (1.0 - valley) * nBroad * 0.14;
          return h;
        }

        void main() {
          float aspect = uResolution.x / max(1.0, uResolution.y);
          float minDim = max(1.0, min(uResolution.x, uResolution.y));
          float pxSize = 1.0 / minDim;

          // World-space map coordinates (zoomed cleanly for both desktop & mobile portrait)
          float mapScale = aspect < 1.0 ? 3.8 : 4.2;
          vec2 centered = (vUv - 0.5) * vec2(aspect, 1.0);
          float scrollY = uTime * 0.24;
          vec2 mp = centered * mapScale + vec2(0.0, scrollY);

          // Sample elevation & analytical gradient for mathematically uniform contour line thickness
          float eps = 0.014;
          float h = elevation(mp);
          float hx = elevation(mp + vec2(eps, 0.0)) - elevation(mp - vec2(eps, 0.0));
          float hy = elevation(mp + vec2(0.0, eps)) - elevation(mp - vec2(0.0, eps));
          float gradMag = max(length(vec2(hx, hy)) / (2.0 * eps), 0.08);

          // 1. Deep tactical blueprint navy-slate base tinted subtly by elevation
          vec3 colDeep = vec3(0.022, 0.045, 0.095);
          vec3 colMid  = vec3(0.038, 0.082, 0.155);
          vec3 colHigh = vec3(0.058, 0.118, 0.205);
          vec3 col = mix(colDeep, colMid, smoothstep(0.05, 0.95, h));
          col = mix(col, colHigh, smoothstep(0.95, 1.85, h));

          // 2. Subtle tactical coordinate grid + crosshair intersections
          vec2 gridUv = mp * 1.25;
          vec2 gFrac = abs(fract(gridUv - 0.5) - 0.5);
          float gridLine = smoothstep(0.022, 0.0, min(gFrac.x, gFrac.y));
          col += vec3(0.14, 0.42, 0.65) * gridLine * 0.13;

          vec2 crossFrac = abs(fract(mp * 0.625 - 0.5) - 0.5);
          float crossH = smoothstep(0.018, 0.0, crossFrac.y) * smoothstep(0.09, 0.05, crossFrac.x);
          float crossV = smoothstep(0.018, 0.0, crossFrac.x) * smoothstep(0.09, 0.05, crossFrac.y);
          col += vec3(0.22, 0.74, 0.97) * max(crossH, crossV) * 0.28;

          // 3. Sweeping LIDAR scan wave (top -> bottom) that briefly energizes contours
          float scanPos = 1.15 - fract(uTime * 0.11) * 1.35;
          float scanDist = vUv.y - scanPos;
          float scanTrail = smoothstep(0.24, 0.0, scanDist) * step(0.0, scanDist);
          float scanEdge = exp(-abs(scanDist) * 110.0);
          float scanBoost = 1.0 + scanTrail * 0.65 + scanEdge * 1.35;

          // 4. Crisp anti-aliased Topographic Elevation Contours
          float minorFreq = 12.5;
          float minorPhase = abs(fract(h * minorFreq + 0.5) - 0.5);
          float minorDist = minorPhase / (gradMag * minorFreq);
          float minorWidth = pxSize * mapScale * 1.05;
          float minorLine = smoothstep(minorWidth * 1.65, minorWidth * 0.35, minorDist);

          float majorFreq = 3.125; // Every 4th contour is an index contour
          float majorPhase = abs(fract(h * majorFreq + 0.5) - 0.5);
          float majorDist = majorPhase / (gradMag * majorFreq);
          float majorWidth = pxSize * mapScale * 1.55;
          float majorLine = smoothstep(majorWidth * 1.7, majorWidth * 0.35, majorDist);

          // Color palette: cyan canyon contours transitioning to warm amber on high ridge peaks
          float peakMix = smoothstep(1.18, 1.68, h);
          vec3 cyanMinor = vec3(0.22, 0.74, 0.97);   // #38bdf8
          vec3 cyanMajor = vec3(0.49, 0.83, 0.99);   // #7dd3fc
          vec3 amberPeak = vec3(0.98, 0.68, 0.15);   // #f59e0b / #fbbf24

          vec3 minorCol = mix(cyanMinor, amberPeak, peakMix * 0.75);
          vec3 majorCol = mix(cyanMajor, amberPeak, peakMix);

          col += minorCol * minorLine * 0.36 * scanBoost;
          col += majorCol * majorLine * 0.68 * scanBoost;

          // Subtle LIDAR scan beam glow overlay
          col += vec3(0.22, 0.74, 0.97) * (scanTrail * 0.055 + scanEdge * 0.22);

          // 5. Dashed Racing Line Spline winding down the canyon channel
          float cx = canyonCenterX(mp.y);
          float cxSlope = (canyonCenterX(mp.y + 0.02) - canyonCenterX(mp.y - 0.02)) / 0.04;
          float perpDist = abs(mp.x - cx) / sqrt(1.0 + cxSlope * cxSlope);

          // Soft canyon-track corridor aura
          float trackAura = exp(-perpDist * 5.2) * 0.16;
          col += vec3(0.22, 0.74, 0.97) * trackAura;

          // Animated amber dashed center racing line
          float dashCycle = fract(mp.y * 2.2 - uTime * 1.15);
          float dashMask = smoothstep(0.04, 0.1, dashCycle) * smoothstep(0.62, 0.56, dashCycle);
          float splineWidth = pxSize * mapScale * 1.8;
          float splineCore = smoothstep(splineWidth * 1.8, splineWidth * 0.35, perpDist) * dashMask;
          col += vec3(0.98, 0.75, 0.14) * splineCore * 0.85;

          // 6. Pulsing Checkpoint Gate Beacons spaced along the canyon spline
          float gateSpacing = 2.1;
          float gateIdx = floor(mp.y / gateSpacing + 0.5);
          float gateY = gateIdx * gateSpacing;
          vec2 gatePos = vec2(canyonCenterX(gateY), gateY);
          vec2 gd = mp - gatePos;
          float diamond = abs(gd.x) + abs(gd.y);
          float radial = length(gd);

          // Crisp hollow diamond marker
          float diaRing = smoothstep(0.032, 0.008, abs(diamond - 0.11));
          float diaDot = smoothstep(0.035, 0.01, radial);

          // Expanding concentric LIDAR ping ring per gate
          float pingPhase = fract(uTime * 0.45 + gateIdx * 0.37);
          float pingRadius = 0.10 + pingPhase * 0.42;
          float pingFade = (1.0 - pingPhase) * (1.0 - pingPhase);
          float pingRing = smoothstep(0.024, 0.005, abs(radial - pingRadius)) * pingFade;

          vec3 gateCol = mod(gateIdx, 2.0) < 0.5
            ? vec3(0.98, 0.75, 0.14)   // Amber checkpoint
            : vec3(0.38, 0.85, 0.99);  // Cyan checkpoint
          col += gateCol * (diaRing * 0.95 + diaDot * 0.85 + pingRing * 0.65);

          // 7. Subtle edge elevation ruler ticks along far left & right margins
          float edgeLeft = smoothstep(0.022, 0.0, vUv.x);
          float edgeRight = smoothstep(0.022, 0.0, 1.0 - vUv.x);
          float edgeMask = max(edgeLeft, edgeRight);
          if (edgeMask > 0.001) {
            float tickCoord = (vUv.y * 28.0) + uTime * 1.6;
            float tickMinor = smoothstep(0.09, 0.0, abs(fract(tickCoord) - 0.5));
            float tickMajor = smoothstep(0.07, 0.0, abs(fract(tickCoord * 0.25) - 0.5));
            float tickLen = mix(0.011, 0.02, tickMajor);
            float inTick = step(min(vUv.x, 1.0 - vUv.x), tickLen);
            col += vec3(0.35, 0.78, 0.98) * inTick * max(tickMinor * 0.32, tickMajor * 0.72);
          }

          // Gentle radial vignette so the centered menu card sits with crisp contrast
          vec2 vigUv = vUv - 0.5;
          float vig = 1.0 - dot(vigUv, vigUv) * 0.55;
          col *= clamp(vig, 0.58, 1.0);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
  }

  public setSize(width: number, height: number): void {
    this.material.uniforms.uResolution.value.set(Math.max(1, width), Math.max(1, height));
  }

  public update(elapsed: number, _dt: number): void {
    this.material.uniforms.uTime.value = elapsed;
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
