import * as THREE from 'three';

/**
 * Procedural endless Dustveil Gorge desert canyon flyby for the main menu backdrop.
 * Single fullscreen shader pass — zero track loaded at boot, never disappears,
 * and styled directly after Dustveil Gorge's daylight desert canyon palette:
 * azure desert sky with drifting wispy clouds, warm sun halo, layered red-ochre
 * sandstone canyon walls with horizontal strata, sandy racing floor, and golden dust haze.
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

        float fbm2(vec2 p) {
          float v = 0.0;
          float amp = 0.5;
          mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 3; i++) {
            v += amp * valueNoise(p);
            p = rot * p * 2.04;
            amp *= 0.5;
          }
          return v;
        }

        // Gently winding Dustveil Gorge centerline
        float canyonCenterX(float z) {
          return sin(z * 0.034) * 4.4 + cos(z * 0.015) * 2.6;
        }

        // Procedural desert sandstone canyon heightfield
        float terrainHeight(vec2 xz) {
          float cx = canyonCenterX(xz.y);
          float dx = abs(xz.x - cx);

          // Wide sandy canyon floor (~7.5m wide) rising into steep eroded sandstone cliffs
          float cliffStart = 3.9 + (valueNoise(vec2(xz.y * 0.08, sign(xz.x - cx) * 3.1)) - 0.5) * 1.4;
          float wallMask = smoothstep(cliffStart, cliffStart + 6.8, dx);
          float plateauMask = smoothstep(cliffStart + 5.5, cliffStart + 18.0, dx);

          float broad = fbm2(xz * 0.085);
          float detail = valueNoise(xz * 0.34 + 7.2);

          // Natural stepped desert mesa ledges (soft eroded strata shelves)
          float rawWall = wallMask * (3.4 + broad * 10.5) + plateauMask * (3.2 + broad * 5.2);
          float shelf = rawWall + sin(rawWall * 1.45) * 0.24 + (detail - 0.5) * 0.55 * wallMask;

          // Subtle wind-swept sand dunes/ripples on the canyon floor
          float floorDune = (1.0 - wallMask) * (valueNoise(xz * 0.24) - 0.5) * 0.26;
          return mix(floorDune, shelf, wallMask);
        }

        vec3 terrainNormal(vec2 xz) {
          float eps = 0.24;
          float hL = terrainHeight(xz - vec2(eps, 0.0));
          float hR = terrainHeight(xz + vec2(eps, 0.0));
          float hD = terrainHeight(xz - vec2(0.0, eps));
          float hU = terrainHeight(xz + vec2(0.0, eps));
          return normalize(vec3(hL - hR, 2.0 * eps, hD - hU));
        }

        vec3 renderDesertSky(vec3 rd, vec3 sunDir) {
          // Dustveil Gorge exact daylight palette (EnvironmentSetup desert biome)
          vec3 skyTop = vec3(0.176, 0.424, 0.875);      // #2d6cdf
          vec3 skyHorizon = vec3(0.953, 0.835, 0.647);  // #f3d5a5
          vec3 sunColor = vec3(1.0, 0.945, 0.839);      // #fff1d6
          vec3 cloudColor = vec3(1.0, 0.953, 0.867);    // #fff3dd

          float h = clamp(rd.y, 0.0, 1.0);
          vec3 sky = mix(skyHorizon, skyTop, pow(h, 0.55));

          // Warm desert sun disc + atmospheric scattering halo
          float sunDot = max(dot(rd, sunDir), 0.0);
          sky += sunColor * pow(sunDot, 10.0) * 0.32;
          sky += sunColor * pow(sunDot, 96.0) * 0.65;
          sky += vec3(1.0, 0.98, 0.92) * smoothstep(0.9982, 0.9994, sunDot) * 1.1;

          // Soft drifting high-altitude desert clouds
          if (rd.y > 0.03) {
            vec2 cloudUv = rd.xz / (rd.y + 0.22) * 1.15 + vec2(uTime * 0.014, -uTime * 0.022);
            float c = fbm2(cloudUv);
            float cloudMask = smoothstep(0.48, 0.78, c) * smoothstep(0.03, 0.22, rd.y) * smoothstep(0.92, 0.42, rd.y);
            sky = mix(sky, cloudColor, cloudMask * 0.36);
          }

          return sky;
        }

        void main() {
          float aspect = uResolution.x / max(1.0, uResolution.y);
          vec2 p = (vUv - 0.5) * 2.0;
          p.x *= aspect;

          // Smooth endless flyby down the Dustveil Gorge canyon opening
          float flyZ = -uTime * 14.0;
          float camX = canyonCenterX(flyZ);
          float aheadX = canyonCenterX(flyZ - 16.0);
          float sway = (aheadX - camX) * 0.05;

          vec3 ro = vec3(camX, 3.35 + sin(uTime * 0.6) * 0.14, flyZ);
          vec3 target = vec3(aheadX, 2.55, flyZ - 20.0);
          vec3 fwd = normalize(target - ro);
          vec3 right = normalize(cross(fwd, vec3(0.0, 1.0, 0.0)));
          vec3 up = cross(right, fwd);

          // Gentle natural banking into canyon bends
          float bank = clamp(-sway * 0.38, -0.055, 0.055);
          float cb = cos(bank);
          float sb = sin(bank);
          vec2 bp = vec2(p.x * cb - p.y * sb, p.x * sb + p.y * cb);

          float focal = aspect < 1.0 ? 1.15 : 1.42;
          vec3 rd = normalize(fwd * focal + right * bp.x + up * bp.y);

          // High warm desert sun matching Dustveil Gorge
          vec3 sunDir = normalize(vec3(0.42, 0.58, -0.70));
          vec3 fogColor = vec3(0.937, 0.827, 0.659); // #efd3a8

          vec3 skyCol = renderDesertSky(rd, sunDir);
          vec3 col = skyCol;

          // Raymarch the sandstone canyon
          float t = 1.2;
          float maxDist = 105.0;
          float hitDist = -1.0;

          for (int i = 0; i < 48; i++) {
            vec3 pos = ro + rd * t;
            float h = terrainHeight(pos.xz);
            float diff = pos.y - h;
            if (diff < 0.055 * (1.0 + t * 0.028)) {
              hitDist = t;
              break;
            }
            t += max(0.30, diff * 0.52);
            if (t > maxDist) break;
          }

          if (hitDist > 0.0) {
            vec3 hitPos = ro + rd * hitDist;
            vec3 nrm = terrainNormal(hitPos.xz);
            float cx = canyonCenterX(hitPos.z);
            float dx = abs(hitPos.x - cx);
            float isWall = smoothstep(3.4, 6.2, dx);

            // Dustveil Gorge exact material palette (BiomeTextures desert)
            vec3 colGroove = vec3(0.722, 0.486, 0.298);    // #b87c4c
            vec3 colDirtEdge = vec3(0.831, 0.608, 0.384);  // #d49b62
            vec3 colTerra = vec3(0.659, 0.353, 0.227);     // #a85a3a
            vec3 colSandstone = vec3(0.788, 0.514, 0.310); // #c9834f
            vec3 colStrata = vec3(0.561, 0.263, 0.157);    // #8f4328
            vec3 colRim = vec3(0.875, 0.678, 0.478);       // #dfad7a

            // Sandy canyon floor: worn racing groove in center -> golden sand shoulders
            float grooveMix = smoothstep(1.2, 3.8, dx);
            float sandRipple = valueNoise(vec2((hitPos.x - cx) * 1.4, hitPos.z * 0.38)) * 0.14;
            vec3 floorCol = mix(colGroove, colDirtEdge, grooveMix) * (0.94 + sandRipple);

            // Canyon walls: horizontal sedimentary sandstone strata + sun-baked rim tops
            float strataWave = sin(hitPos.y * 2.15 + valueNoise(hitPos.xz * 0.18) * 1.9);
            float strataFine = sin(hitPos.y * 6.4 + valueNoise(hitPos.xz * 0.45) * 1.2);
            vec3 wallCol = mix(colSandstone, colTerra, smoothstep(-0.35, 0.55, strataWave));
            wallCol = mix(wallCol, colStrata, smoothstep(0.45, 0.92, strataFine) * 0.55);

            // Lighter sun-bleached sandstone on flatter upper ledges & rim caps
            float flatTop = smoothstep(0.62, 0.92, nrm.y) * smoothstep(2.2, 6.5, hitPos.y);
            wallCol = mix(wallCol, colRim, flatTop * 0.72);

            // Subtle fine rock grain
            float grain = valueNoise(hitPos.xz * 1.9 + hitPos.y * 1.3);
            wallCol *= (0.92 + grain * 0.16);

            vec3 albedo = mix(floorCol, wallCol, isWall);

            // Natural daylight desert lighting (warm sun + azure sky bounce + warm sand bounce)
            float ndl = max(dot(nrm, sunDir), 0.0);
            float hemi = clamp(nrm.y * 0.5 + 0.5, 0.0, 1.0);
            vec3 ambient = mix(vec3(0.52, 0.36, 0.24), vec3(0.50, 0.64, 0.84), hemi) * 0.52;
            vec3 sunLight = vec3(1.0, 0.92, 0.78) * ndl * 0.92;

            // Soft canyon cavity occlusion near the base of cliffs
            float cliffAO = mix(1.0, 0.80 + 0.20 * smoothstep(0.0, 3.2, hitPos.y), isWall);
            vec3 lit = albedo * (ambient + sunLight) * cliffAO;

            // Warm dusty desert atmospheric fog blending smoothly into the horizon
            float fogAmt = 1.0 - exp(-pow(hitDist * 0.0155, 1.45));
            col = mix(lit, fogColor, clamp(fogAmt, 0.0, 1.0));
          }

          // Gentle natural edge vignette so the centered menu card stays crisp
          vec2 vigUv = vUv - 0.5;
          float vig = 1.0 - dot(vigUv, vigUv) * 0.26;
          col *= clamp(vig, 0.78, 1.0);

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
