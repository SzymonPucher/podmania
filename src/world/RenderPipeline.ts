import * as THREE from 'three';

const FULLSCREEN_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const PREFILTER_FRAG = /* glsl */ `
  uniform sampler2D tInput;
  uniform vec2 uTexelSize;
  uniform float uThreshold;
  uniform float uKnee;
  varying vec2 vUv;

  vec3 softThreshold(vec3 col) {
    float br = max(col.r, max(col.g, col.b));
    float rq = clamp(br - uThreshold + uKnee, 0.0, 2.0 * uKnee);
    rq = (rq * rq) / max(4.0 * uKnee, 1e-4);
    float weight = max(rq, br - uThreshold) / max(br, 1e-4);
    return col * weight;
  }

  void main() {
    vec2 o = uTexelSize * 1.5;
    vec3 a = softThreshold(texture2D(tInput, vUv + vec2(-o.x, -o.y)).rgb);
    vec3 b = softThreshold(texture2D(tInput, vUv + vec2( o.x, -o.y)).rgb);
    vec3 c = softThreshold(texture2D(tInput, vUv + vec2(-o.x,  o.y)).rgb);
    vec3 d = softThreshold(texture2D(tInput, vUv + vec2( o.x,  o.y)).rgb);
    // Karis-weighted average prevents single-pixel specular fireflies
    float wa = 1.0 / (1.0 + max(a.r, max(a.g, a.b)));
    float wb = 1.0 / (1.0 + max(b.r, max(b.g, b.b)));
    float wc = 1.0 / (1.0 + max(c.r, max(c.g, c.b)));
    float wd = 1.0 / (1.0 + max(d.r, max(d.g, d.b)));
    vec3 sum = (a * wa + b * wb + c * wc + d * wd) / max(wa + wb + wc + wd, 1e-4);
    gl_FragColor = vec4(sum, 1.0);
  }
`;

const DOWNSAMPLE_FRAG = /* glsl */ `
  uniform sampler2D tInput;
  uniform vec2 uHalfPixel;
  varying vec2 vUv;

  void main() {
    vec3 sum = texture2D(tInput, vUv).rgb * 4.0;
    sum += texture2D(tInput, vUv - uHalfPixel).rgb;
    sum += texture2D(tInput, vUv + uHalfPixel).rgb;
    sum += texture2D(tInput, vUv + vec2(uHalfPixel.x, -uHalfPixel.y)).rgb;
    sum += texture2D(tInput, vUv - vec2(uHalfPixel.x, -uHalfPixel.y)).rgb;
    gl_FragColor = vec4(sum * 0.125, 1.0);
  }
`;

const UPSAMPLE_FRAG = /* glsl */ `
  uniform sampler2D tInput;
  uniform vec2 uHalfPixel;
  uniform float uScatter;
  varying vec2 vUv;

  void main() {
    vec2 h = uHalfPixel;
    vec3 sum = texture2D(tInput, vUv + vec2(-h.x * 2.0, 0.0)).rgb;
    sum += texture2D(tInput, vUv + vec2(-h.x,  h.y)).rgb * 2.0;
    sum += texture2D(tInput, vUv + vec2(0.0,   h.y * 2.0)).rgb;
    sum += texture2D(tInput, vUv + vec2( h.x,  h.y)).rgb * 2.0;
    sum += texture2D(tInput, vUv + vec2( h.x * 2.0, 0.0)).rgb;
    sum += texture2D(tInput, vUv + vec2( h.x, -h.y)).rgb * 2.0;
    sum += texture2D(tInput, vUv + vec2(0.0,  -h.y * 2.0)).rgb;
    sum += texture2D(tInput, vUv + vec2(-h.x, -h.y)).rgb * 2.0;
    gl_FragColor = vec4(sum * (uScatter / 12.0), 1.0);
  }
`;

const FINAL_COMPOSITE_FRAG = /* glsl */ `
  uniform sampler2D tScene;
  uniform sampler2D tBloom;
  uniform float uBloomStrength;
  uniform float uExposure;
  varying vec2 vUv;

  vec3 podRrtOdtFit(vec3 v) {
    vec3 a = v * (v + 0.0245786) - 0.000090537;
    vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
    return a / b;
  }

  vec3 podAcesFilmic(vec3 color) {
    const mat3 ACESInputMat = mat3(
      vec3(0.59719, 0.07600, 0.02840),
      vec3(0.35458, 0.90834, 0.13383),
      vec3(0.04823, 0.01566, 0.83777)
    );
    const mat3 ACESOutputMat = mat3(
      vec3( 1.60475, -0.10208, -0.00327),
      vec3(-0.53108,  1.10813, -0.07276),
      vec3(-0.07367, -0.00605,  1.07602)
    );
    color *= uExposure / 0.6;
    color = ACESInputMat * color;
    color = podRrtOdtFit(color);
    color = ACESOutputMat * color;
    return clamp(color, 0.0, 1.0);
  }

  vec3 podLinearToSRGB(vec3 c) {
    vec3 lo = c * 12.92;
    vec3 hi = 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
    return mix(lo, hi, step(vec3(0.0031308), c));
  }

  float podIgnDither(vec2 p) {
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
  }

  void main() {
    vec3 hdr = texture2D(tScene, vUv).rgb + texture2D(tBloom, vUv).rgb * uBloomStrength;
    vec3 srgb = podLinearToSRGB(podAcesFilmic(hdr));
    // Sub-LSB dithering eliminates 8-bit sky gradient banding
    float dither = (podIgnDither(gl_FragCoord.xy) - 0.5) / 255.0;
    gl_FragColor = vec4(clamp(srgb + dither, 0.0, 1.0), 1.0);
  }
`;

const BLOOM_MIPS = 3;

/**
 * Lightweight HDR render pipeline with Dual-Kawase 4-mip bloom fused directly
 * into ACES Filmic tone-mapping & sRGB output (single full-res HDR target,
 * eliminating ping-pong full-res bloom blend passes and backbuffer MSAA overhead).
 */
export class RenderPipeline {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.Camera;
  private readonly sceneTarget: THREE.WebGLRenderTarget;
  private readonly bloomMips: THREE.WebGLRenderTarget[] = [];

  private readonly fsScene = new THREE.Scene();
  private readonly fsCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly fsMesh: THREE.Mesh;

  private readonly prefilterMat: THREE.ShaderMaterial;
  private readonly downsampleMat: THREE.ShaderMaterial;
  private readonly upsampleMat: THREE.ShaderMaterial;
  private readonly compositeMat: THREE.ShaderMaterial;

  private renderW = 1;
  private renderH = 1;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    width: number,
    height: number,
    dpr: number,
    options?: { bloomStrength?: number; bloomThreshold?: number; bloomScatter?: number }
  ) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;

    const rw = Math.max(1, Math.floor(width * dpr));
    const rh = Math.max(1, Math.floor(height * dpr));
    this.renderW = rw;
    this.renderH = rh;

    this.sceneTarget = new THREE.WebGLRenderTarget(rw, rh, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false,
    });
    this.sceneTarget.texture.generateMipmaps = false;

    let bw = Math.max(16, Math.floor(rw / 4));
    let bh = Math.max(16, Math.floor(rh / 4));
    for (let i = 0; i < BLOOM_MIPS; i++) {
      const rt = new THREE.WebGLRenderTarget(bw, bh, {
        type: THREE.HalfFloatType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthBuffer: false,
        stencilBuffer: false,
      });
      rt.texture.generateMipmaps = false;
      this.bloomMips.push(rt);
      bw = Math.max(4, Math.floor(bw / 2));
      bh = Math.max(4, Math.floor(bh / 2));
    }

    // Single fullscreen triangle (avoids quad diagonal overdraw)
    const triGeo = new THREE.BufferGeometry();
    triGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)
    );
    triGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));

    this.prefilterMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: PREFILTER_FRAG,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      uniforms: {
        tInput: { value: this.sceneTarget.texture },
        uTexelSize: { value: new THREE.Vector2(1 / rw, 1 / rh) },
        uThreshold: { value: options?.bloomThreshold ?? 1.05 },
        uKnee: { value: 0.22 },
      },
    });

    this.downsampleMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: DOWNSAMPLE_FRAG,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      uniforms: {
        tInput: { value: null },
        uHalfPixel: { value: new THREE.Vector2() },
      },
    });

    this.upsampleMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: UPSAMPLE_FRAG,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      transparent: true,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      uniforms: {
        tInput: { value: null },
        uHalfPixel: { value: new THREE.Vector2() },
        uScatter: { value: options?.bloomScatter ?? 0.72 },
      },
    });

    this.compositeMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: FINAL_COMPOSITE_FRAG,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      uniforms: {
        tScene: { value: this.sceneTarget.texture },
        tBloom: { value: this.bloomMips[0].texture },
        uBloomStrength: { value: options?.bloomStrength ?? 0.36 },
        uExposure: { value: renderer.toneMappingExposure },
      },
    });

    this.fsMesh = new THREE.Mesh(triGeo, this.compositeMat);
    this.fsMesh.frustumCulled = false;
    this.fsScene.add(this.fsMesh);
  }

  public setSize(width: number, height: number, dpr: number): void {
    const rw = Math.max(1, Math.floor(width * dpr));
    const rh = Math.max(1, Math.floor(height * dpr));
    if (rw === this.renderW && rh === this.renderH) return;
    this.renderW = rw;
    this.renderH = rh;

    this.sceneTarget.setSize(rw, rh);
    this.prefilterMat.uniforms.uTexelSize.value.set(1 / rw, 1 / rh);

    let bw = Math.max(16, Math.floor(rw / 4));
    let bh = Math.max(16, Math.floor(rh / 4));
    for (let i = 0; i < BLOOM_MIPS; i++) {
      this.bloomMips[i].setSize(bw, bh);
      bw = Math.max(4, Math.floor(bw / 2));
      bh = Math.max(4, Math.floor(bh / 2));
    }
  }

  public render(): void {
    const renderer = this.renderer;
    const prevAutoClear = renderer.autoClear;

    // 1. Main HDR scene pass
    renderer.setRenderTarget(this.sceneTarget);
    renderer.autoClear = true;
    renderer.render(this.scene, this.camera);

    renderer.autoClear = false;

    // 2. Prefilter + quarter-res downsample into mip[0]
    this.fsMesh.material = this.prefilterMat;
    this.prefilterMat.uniforms.tInput.value = this.sceneTarget.texture;
    renderer.setRenderTarget(this.bloomMips[0]);
    renderer.render(this.fsScene, this.fsCamera);

    // 3. Dual-Kawase downsample chain
    this.fsMesh.material = this.downsampleMat;
    for (let i = 0; i < BLOOM_MIPS - 1; i++) {
      const src = this.bloomMips[i];
      const dst = this.bloomMips[i + 1];
      this.downsampleMat.uniforms.tInput.value = src.texture;
      this.downsampleMat.uniforms.uHalfPixel.value.set(0.5 / src.width, 0.5 / src.height);
      renderer.setRenderTarget(dst);
      renderer.render(this.fsScene, this.fsCamera);
    }

    // 4. Dual-Kawase additive upsample chain back to mip[0]
    this.fsMesh.material = this.upsampleMat;
    for (let i = BLOOM_MIPS - 1; i > 0; i--) {
      const src = this.bloomMips[i];
      const dst = this.bloomMips[i - 1];
      this.upsampleMat.uniforms.tInput.value = src.texture;
      this.upsampleMat.uniforms.uHalfPixel.value.set(0.5 / dst.width, 0.5 / dst.height);
      renderer.setRenderTarget(dst);
      renderer.render(this.fsScene, this.fsCamera);
    }

    // 5. Fused HDR composite + ACES Filmic tone-mapping + sRGB + IGN dithering to screen
    this.fsMesh.material = this.compositeMat;
    this.compositeMat.uniforms.tScene.value = this.sceneTarget.texture;
    this.compositeMat.uniforms.tBloom.value = this.bloomMips[0].texture;
    this.compositeMat.uniforms.uExposure.value = renderer.toneMappingExposure;
    renderer.setRenderTarget(null);
    renderer.render(this.fsScene, this.fsCamera);

    renderer.autoClear = prevAutoClear;
  }

  public dispose(): void {
    this.sceneTarget.dispose();
    for (const rt of this.bloomMips) rt.dispose();
    this.fsMesh.geometry.dispose();
    this.prefilterMat.dispose();
    this.downsampleMat.dispose();
    this.upsampleMat.dispose();
    this.compositeMat.dispose();
  }
}
