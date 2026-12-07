import * as THREE from './vendor/three.module.min.js';

const ASSET_URLS = {
  livingBg: 'assets/s3-coastal-living-bg.png',
  livingBgWide: 'assets/s3-coastal-living-bg-wide.png',
  qPeek: 'assets/xiaojing-s3-peek-sheet.png',
  charSheet: 'assets/xiaojing-s3-sheet.png'
};

const SPRITE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Faithful 1:1 sRGB passthrough preserving exact community whale-girl palette
const SPRITE_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D tMap;
  uniform vec2 uFrameOffset;
  uniform vec2 uFrameScale;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec2 uv = uFrameOffset + vUv * uFrameScale;
    vec4 tex = texture2D(tMap, uv);
    if (tex.a < 0.01) discard;
    gl_FragColor = vec4(tex.rgb, tex.a * uOpacity);
  }
`;

// Crisp sunny morning coastal living room tuned cleanly to balance the community character
const BACKDROP_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D tBg;
  uniform float uReveal;
  varying vec2 vUv;

  void main() {
    vec3 raw = texture2D(tBg, vUv).rgb;
    float luma = dot(raw, vec3(0.2126, 0.7152, 0.0722));
    vec3 roomCol = clamp(mix(vec3(luma), raw, 1.08), 0.0, 1.0);
    vec3 introWhite = vec3(0.988, 0.994, 1.0);
    vec3 finalCol = mix(introWhite, roomCol, smoothstep(0.0, 1.0, uReveal));
    gl_FragColor = vec4(finalCol, 1.0);
  }
`;

const GODRAY_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uReveal;
  varying vec2 vUv;

  void main() {
    float diag = vUv.x * 0.82 - vUv.y * 0.58;
    float beam1 = pow(max(0.0, sin(diag * 9.5 + uTime * 0.16)), 4.0);
    float beam2 = pow(max(0.0, sin(diag * 15.0 - 1.1 + uTime * 0.11)), 5.0);
    float maskY = smoothstep(0.16, 0.55, vUv.y) * smoothstep(0.95, 0.45, vUv.y);
    float maskX = smoothstep(0.08, 0.28, vUv.x) * smoothstep(0.94, 0.58, vUv.x);
    float alpha = (beam1 * 0.55 + beam2 * 0.45) * maskY * maskX * uReveal * 0.06;
    gl_FragColor = vec4(1.0, 0.98, 0.92, alpha);
  }
`;

const MOTES_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uReveal;
  attribute float aScale;
  attribute float aPhase;
  varying float vAlpha;

  void main() {
    vec3 p = position;
    p.y = mod(p.y + uTime * (0.045 + aScale * 0.035) + aPhase, 4.0) - 2.0;
    p.x += sin(uTime * 0.55 + aPhase * 2.7) * 0.04;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = (3.5 + aScale * 7.5) * (4.6 / max(1.5, -mv.z));

    float yFade = smoothstep(-1.95, -1.25, p.y) * smoothstep(1.95, 1.25, p.y);
    vAlpha = yFade * (uReveal * 0.34) * (0.45 + 0.55 * sin(uTime * 1.1 + aPhase));
  }
`;

const MOTES_FRAGMENT_SHADER = /* glsl */ `
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float soft = pow(1.0 - d * 2.0, 1.8);
    gl_FragColor = vec4(1.0, 0.98, 0.91, soft * clamp(vAlpha, 0.0, 1.0));
  }
`;

const SHADOW_FRAGMENT_SHADER = /* glsl */ `
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float d = length((vUv - 0.5) * vec2(2.0, 2.2));
    float a = smoothstep(1.0, 0.0, d);
    gl_FragColor = vec4(0.30, 0.36, 0.46, a * a * 0.22 * uOpacity);
  }
`;

function easeOutCubic(t) {
  return 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
}

/**
 * S3 ("Meet Xiaojing") WebGL Stage:
 * - Responsive aspect-cover background fitting at any viewport ratio (zero edge gaps or stretching)
 * - 3-depth layered handheld parallax ("手机拿放跟随" via DeviceOrientation + DeviceMotion + CoreMotion bridge + smooth spring desktop preview)
 * - Community open-source whale-girl palette + 1:1 uncompressed 2-frame Sprite Sheet blinking in BOTH Act 1 & Act 2
 */
export class XiaojingS3Stage {
  constructor(options) {
    this.container = options.container;
    this.canvas = options.canvas;
    this.onPhaseChange = options.onPhaseChange || (() => {});
    this.onAssetsReady = options.onAssetsReady || (() => {});

    this.running = false;
    this.phase = 'idle';
    this.introStartMs = 0;
    this.revealStartMs = 0;
    this.rafId = null;
    this.handheld = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, baseBeta: null, hasSensor: false };
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.texturesReady = false;
    this.useFallback = false;

    this._initScene();
  }

  _initScene() {
    try {
      const width = this.container.clientWidth || 390;
      const height = this.container.clientHeight || 812;

      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance'
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(width, height, false);
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 40);
      this.camera.position.set(0, 0, 6.0);

      this._buildBackdrop();
      this._buildAtmosphere();
      this._buildCharacters();
      this._loadTextures();
      this._bindHandheld();
    } catch (err) {
      console.warn('S3 WebGL fallback active:', err);
      this.useFallback = true;
    }
  }

  _buildBackdrop() {
    // Base 1x1 plane; dynamically scaled in resize() using exact frustum cover math
    this.bgMat = new THREE.ShaderMaterial({
      uniforms: {
        tBg: { value: null },
        uReveal: { value: 0 }
      },
      vertexShader: SPRITE_VERTEX_SHADER,
      fragmentShader: BACKDROP_FRAGMENT_SHADER,
      depthWrite: false
    });
    this.bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.bgMat);
    this.bgMesh.position.set(0, 0, -2.2);
    this.scene.add(this.bgMesh);
  }

  _buildAtmosphere() {
    this.godRayMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uReveal: { value: 0 }
      },
      vertexShader: SPRITE_VERTEX_SHADER,
      fragmentShader: GODRAY_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.godRayMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.godRayMat);
    this.godRayMesh.position.set(0, 0, -1.6);
    this.scene.add(this.godRayMesh);

    const count = 34;
    const pos = new Float32Array(count * 3);
    const scale = new Float32Array(count);
    const phase = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3 + 0] = (Math.random() - 0.5) * 2.1;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 3.8;
      pos[i * 3 + 2] = -0.8 + Math.random() * 1.5;
      scale[i] = Math.random();
      phase[i] = Math.random() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aScale', new THREE.BufferAttribute(scale, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    this.moteMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uReveal: { value: 0 } },
      vertexShader: MOTES_VERTEX_SHADER,
      fragmentShader: MOTES_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false
    });
    this.motes = new THREE.Points(geo, this.moteMat);
    this.scene.add(this.motes);
  }

  _createSpriteMat(cols = 1) {
    return new THREE.ShaderMaterial({
      uniforms: {
        tMap: { value: null },
        uFrameOffset: { value: new THREE.Vector2(0, 0) },
        uFrameScale: { value: new THREE.Vector2(1 / cols, 1) },
        uOpacity: { value: 0 }
      },
      vertexShader: SPRITE_VERTEX_SHADER,
      fragmentShader: SPRITE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false
    });
  }

  _buildCharacters() {
    // Unit 1x1 planes sized dynamically in _layout() against visible frustum
    this.peekMat = this._createSpriteMat(2);
    this.peekMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.peekMat);
    this.peekMesh.position.set(0, -1, 0.25);
    this.scene.add(this.peekMesh);

    this.shadowMat = new THREE.ShaderMaterial({
      uniforms: { uOpacity: { value: 0 } },
      vertexShader: SPRITE_VERTEX_SHADER,
      fragmentShader: SHADOW_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false
    });
    this.shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.20), this.shadowMat);
    this.shadowMesh.position.set(0, -0.70, 0.22);
    this.shadowMesh.visible = false;
    this.scene.add(this.shadowMesh);

    this.waveMat = this._createSpriteMat(2);
    this.waveMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.waveMat);
    this.waveMesh.position.set(0, 0.16, 0.25);
    this.waveMesh.visible = false;
    this.scene.add(this.waveMesh);
  }

  _loadTextures() {
    const loader = new THREE.TextureLoader();
    const maxAniso = this.renderer ? Math.min(8, this.renderer.capabilities.getMaxAnisotropy()) : 1;
    const loaded = {};
    const keys = Object.keys(ASSET_URLS);
    let done = 0;

    for (const key of keys) {
      loader.load(
        ASSET_URLS[key],
        (tex) => {
          // Keep raw sRGB values in unlit ShaderMaterials to avoid sRGB->Linear darken/oversaturate crush
          tex.colorSpace = THREE.NoColorSpace;
          tex.minFilter = THREE.LinearMipmapLinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.anisotropy = maxAniso;
          tex.generateMipmaps = true;
          loaded[key] = tex;
          done += 1;
          if (done === keys.length) {
            this.textures = loaded;
            const w = this.container.clientWidth || 390;
            const h = Math.max(1, this.container.clientHeight || 812);
            const isWide = (w / h) > 0.68;
            this.bgMat.uniforms.tBg.value = isWide ? loaded.livingBgWide : loaded.livingBg;
            this.peekMat.uniforms.tMap.value = loaded.qPeek;
            this.waveMat.uniforms.tMap.value = loaded.charSheet;
            this.texturesReady = true;
            this.resize();
            this.onAssetsReady();
          }
        },
        undefined,
        () => {
          done += 1;
        }
      );
    }
  }

  _bindHandheld() {
    this._onDeviceOrientation = (e) => {
      if (e.gamma == null || e.beta == null) return;
      this.handheld.hasSensor = true;
      if (this.handheld.baseBeta === null) {
        this.handheld.baseBeta = e.beta;
      } else {
        // Slowly adapt resting hold angle so picking up / setting down never saturates
        this.handheld.baseBeta += (e.beta - this.handheld.baseBeta) * 0.015;
      }
      this.handheld.tx = Math.max(-1, Math.min(1, e.gamma / 22));
      this.handheld.ty = Math.max(-1, Math.min(1, (e.beta - this.handheld.baseBeta) / 18));
    };
    this._onDeviceMotion = (e) => {
      const acc = e.acceleration;
      if (!acc || acc.z == null) return;
      // Subtle lift/set-down depth pulse along Z axis
      const pulse = Math.max(-1, Math.min(1, acc.z / 6.5));
      this.handheld.tz = Math.max(-1, Math.min(1, this.handheld.tz * 0.85 + pulse * 0.35));
    };
    this._onPointerMove = (e) => {
      if (this.handheld.hasSensor || e.pointerType === 'touch') return;
      const rect = this.container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      this.handheld.tx = Math.max(-1, Math.min(1, nx * 0.65));
      this.handheld.ty = Math.max(-1, Math.min(1, ny * 0.65));
    };
    this._onPointerLeave = () => {
      if (this.handheld.hasSensor) return;
      this.handheld.tx = 0;
      this.handheld.ty = 0;
      this.handheld.tz = 0;
    };
    window.addEventListener('deviceorientation', this._onDeviceOrientation, { passive: true });
    window.addEventListener('devicemotion', this._onDeviceMotion, { passive: true });
    this.container.addEventListener('pointermove', this._onPointerMove, { passive: true });
    this.container.addEventListener('pointerleave', this._onPointerLeave, { passive: true });
  }

  /**
   * Public CoreMotion / WKWebView bridge hook for native iOS "手机拿放跟随" 3D parallax.
   * nx, ny in [-1, 1]; lift in [-1, 1] (pick-up/put-down depth breathing).
   */
  setHandheldTilt(nx, ny, lift = 0) {
    this.handheld.hasSensor = true;
    this.handheld.tx = Math.max(-1, Math.min(1, Number(nx) || 0));
    this.handheld.ty = Math.max(-1, Math.min(1, Number(ny) || 0));
    this.handheld.tz = Math.max(-1, Math.min(1, Number(lift) || 0));
  }

  requestGyroPermissionIfNeeded() {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission().catch(() => {});
    }
    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
      DeviceMotionEvent.requestPermission().catch(() => {});
    }
  }

  _getVisibleSize(zDepth) {
    const dist = this.camera.position.z - zDepth;
    const visH = 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * dist;
    return { visW: visH * this.camera.aspect, visH };
  }

  _layoutCoverPlane(mesh, imgW, imgH, bleed = 1.06) {
    const { visW, visH } = this._getVisibleSize(mesh.position.z);
    const imgAspect = imgW / imgH;
    const scale = Math.max((visW * bleed) / imgAspect, visH * bleed);
    mesh.scale.set(scale * imgAspect, scale, 1);
    return { visW, visH, scale };
  }

  resize() {
    if (this.useFallback || !this.renderer) return;
    const width = this.container.clientWidth || 390;
    const height = Math.max(1, this.container.clientHeight || 812);
    const isWide = (width / height) > 0.68;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);

    if (this.textures) {
      this.bgMat.uniforms.tBg.value = isWide ? this.textures.livingBgWide : this.textures.livingBg;
    }

    // Responsive dual-aspect cover fit with extra bleed (1.10) for edge-safe handheld parallax
    const imgW = isWide ? 1264 : 768;
    const imgH = isWide ? 848 : 1376;
    const bgFit = this._layoutCoverPlane(this.bgMesh, imgW, imgH, 1.10);
    this._layoutCoverPlane(this.godRayMesh, imgW, imgH, 1.10);

    // Responsive sizing at character depth z = 0.25
    const charPlane = this._getVisibleSize(0.25);

    // Act 1 Q-peek (1024x1015 per cell, ZERO squash):
    // Head/torso sit +32px right in PNG; proportional width keeps symmetric L/R margins at all aspect ratios
    const peekW = isWide
      ? Math.min(charPlane.visW * 0.68, charPlane.visH * 0.60)
      : Math.min(charPlane.visW * 1.15, charPlane.visH * 0.66);
    const peekH = peekW * (1015 / 1024);
    this.peekMesh.scale.set(peekW, peekH, 1);
    this.peekBaseX = -peekW * 0.031;
    this.peekBaseY = -charPlane.visH / 2 + peekH / 2 - peekH * 0.045;
    if (this.phase === 'intro') {
      this.peekMesh.position.set(this.peekBaseX, this.peekBaseY, 0.25);
    }

    // Act 2 Grounded Standing Waving Xiaojing (879x1200 per cell):
    // Lock her shoes dynamically onto the plush whale rug (~65.5% landscape / ~68.5% foldable / ~65.5% portrait)
    const isLandscapeWide = (width / height) > 1.15;
    const bgTotalH = bgFit.scale;
    const rugTargetRatioFromTop = isLandscapeWide ? 0.655 : (isWide ? 0.685 : 0.655);
    const worldYAtBg = (0.5 - rugTargetRatioFromTop) * bgTotalH;
    const scaleToCharDepth = (6.0 - 0.25) / (6.0 - (-2.2));
    const rugGroundY = worldYAtBg * scaleToCharDepth;

    const waveH = isLandscapeWide
      ? Math.min(charPlane.visH * 0.42, charPlane.visW * 0.62)
      : (isWide
        ? Math.min(charPlane.visH * 0.44, charPlane.visW * 0.66)
        : Math.min(charPlane.visH * 0.49, charPlane.visW * 1.02));
    const waveW = waveH * (879 / 1200);
    this.waveMesh.scale.set(waveW, waveH, 1);
    // Shoes end at 95.3% down frame -> align anchor onto rugGroundY cleanly
    this.waveRestX = waveW * 0.009;
    this.waveRestY = rugGroundY + waveH * 0.453;
    this.waveMesh.position.set(this.waveRestX, this.waveRestY, 0.25);

    this.shadowBaseX = -0.02;
    this.shadowBaseY = rugGroundY + 0.01;
    this.shadowMesh.position.set(this.shadowBaseX, this.shadowBaseY, 0.22);
    this.shadowMesh.scale.set(waveW * 0.68, 1, 1);
  }

  start() {
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.running = true;
    const now = performance.now();
    this.introStartMs = now;
    this.revealStartMs = 0;

    if (this.reduced) {
      this.phase = 'reveal';
      this.revealStartMs = now - 1200;
      this.onPhaseChange('reveal', true);
    } else {
      this.phase = 'intro';
      this.onPhaseChange('intro', false);
    }

    if (!this.useFallback) {
      this.resize();
      if (!this.rafId) {
        this._tick(now);
      }
    }
  }

  skipToReveal() {
    if (!this.running || this.phase === 'reveal') return;
    this.requestGyroPermissionIfNeeded();
    this.phase = 'reveal';
    this.revealStartMs = performance.now();
    this.onPhaseChange('reveal', false);
  }

  stop() {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _updateIntro(now) {
    const dt = Math.max(0, (now - this.introStartMs) / 1000);
    const fade = easeOutCubic(Math.min(1, (now - this.introStartMs) / 280));
    this.bgMat.uniforms.uReveal.value = 0;
    this.godRayMat.uniforms.uReveal.value = 0;
    this.moteMat.uniforms.uReveal.value = 0;

    this.waveMesh.visible = false;
    this.shadowMesh.visible = false;
    this.peekMesh.visible = true;

    this.peekMesh.position.set(this.peekBaseX + this.handheld.x * 0.006, this.peekBaseY, 0.25);
    this.peekMat.uniforms.uOpacity.value = fade;

    // Gentle Act 1 periodic happy blink every ~3.4s while resting flush on bottom edge
    const peekCycle = (dt + 1.1) % 3.4;
    const peekFrame = peekCycle < 0.18 ? 1 : 0;
    this.peekMat.uniforms.uFrameOffset.value.set(peekFrame * 0.5, 0);
  }

  _updateReveal(now) {
    const dt = Math.max(0, (now - this.revealStartMs) / 1000);

    if (dt < 0.36) {
      const out = easeOutCubic(dt / 0.35);
      this.peekMesh.visible = true;
      this.peekMesh.position.y = this.peekBaseY - 0.68 * out;
      this.peekMat.uniforms.uOpacity.value = 1 - out;
    } else {
      this.peekMesh.visible = false;
      this.peekMat.uniforms.uOpacity.value = 0;
    }

    const bgT = easeOutCubic((dt - 0.05) / 0.90);
    this.bgMat.uniforms.uReveal.value = bgT;
    this.godRayMat.uniforms.uReveal.value = bgT;
    this.moteMat.uniforms.uReveal.value = bgT;

    const charT = Math.min(1, Math.max(0, (dt - 0.18) / 0.72));
    if (charT > 0) {
      const e = easeOutCubic(charT);
      const fgX = this.handheld.x * 0.022;
      const fgY = -this.handheld.y * 0.014;
      this.waveMesh.visible = true;
      this.shadowMesh.visible = true;
      this.waveMesh.position.set(this.waveRestX + fgX, this.waveRestY - 0.025 * (1 - e) + fgY, 0.25);
      this.waveMat.uniforms.uOpacity.value = e;

      // Crisp 2-frame Sprite Sheet happy crescent blink every ~3.8s
      const blinkCycle = (dt + 1.4) % 3.8;
      const frameCol = blinkCycle < 0.19 ? 1 : 0;
      this.waveMat.uniforms.uFrameOffset.value.set(frameCol * 0.5, 0);

      this.shadowMesh.position.set(this.shadowBaseX + fgX, this.shadowBaseY + fgY, 0.22);
      this.shadowMat.uniforms.uOpacity.value = e;
    } else {
      this.waveMesh.visible = false;
      this.shadowMesh.visible = false;
    }
  }

  _tick = (now) => {
    if (!this.running) return;
    this.rafId = requestAnimationFrame(this._tick);

    const elapsedSec = now / 1000;
    if (!this.reduced) {
      this.handheld.x += (this.handheld.tx - this.handheld.x) * 0.055;
      this.handheld.y += (this.handheld.ty - this.handheld.y) * 0.055;
      this.handheld.z += (this.handheld.tz - this.handheld.z) * 0.06;
      this.handheld.tz *= 0.94;
    } else {
      this.handheld.x = 0;
      this.handheld.y = 0;
      this.handheld.z = 0;
    }

    this.godRayMat.uniforms.uTime.value = elapsedSec;
    this.moteMat.uniforms.uTime.value = elapsedSec;

    if (this.phase === 'intro') {
      this._updateIntro(now);
    } else if (this.phase === 'reveal') {
      this._updateReveal(now);
    }

    // Smooth handheld 3D window parallax (keep Act 1 horizontal camera drift subtle so edge bleed stays 0px)
    const camDrift = this.phase === 'reveal' ? 1 : 0.20;
    this.camera.position.x = this.handheld.x * 0.068 * camDrift;
    this.camera.position.y = -this.handheld.y * 0.044 * camDrift;
    this.camera.position.z = 6.0 - this.handheld.z * 0.14 * camDrift;
    this.camera.lookAt(0, 0, -0.4);

    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    this.stop();
    if (this._onDeviceOrientation) {
      window.removeEventListener('deviceorientation', this._onDeviceOrientation);
    }
    if (this._onDeviceMotion) {
      window.removeEventListener('devicemotion', this._onDeviceMotion);
    }
    if (this._onPointerMove) {
      this.container.removeEventListener('pointermove', this._onPointerMove);
    }
    if (this._onPointerLeave) {
      this.container.removeEventListener('pointerleave', this._onPointerLeave);
    }
    this.renderer?.dispose();
  }
}
