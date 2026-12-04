import * as THREE from 'three';
import { THEMES } from './themes.js';

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpRGB(target, source, t) {
  target.r = lerp(target.r, source[0], t);
  target.g = lerp(target.g, source[1], t);
  target.b = lerp(target.b, source[2], t);
}

// Create a soft radial glow texture for sprites/halos (zero external image assets)
function createGlowTexture(size = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.18, 'rgba(255, 245, 210, 0.85)');
  grad.addColorStop(0.45, 'rgba(255, 215, 130, 0.28)');
  grad.addColorStop(1.0, 'rgba(255, 200, 100, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createFivePointStarGeometry(outerR = 0.44, innerR = 0.19, depth = 0.12) {
  const shape = new THREE.Shape();
  const points = 5;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points + Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.045,
    bevelThickness: 0.045,
  });
  geom.center();
  return geom;
}

export class ChristmasTreeScene {
  constructor(canvas, { onTapFirework, onTapGift } = {}) {
    this.canvas = canvas;
    this.onTapFirework = onTapFirework || (() => {});
    this.onTapGift = onTapGift || (() => {});

    this.themeIndex = 0;
    this.targetTheme = THEMES[0];

    this.waveActive = false;
    this.waveY = -6.0;
    this.clock = new THREE.Clock();

    // Orbit camera spherical coordinates
    this.targetCenter = new THREE.Vector3(0, 0.45, 0);
    this.spherical = {
      theta: 0.25,
      phi: Math.PI * 0.46,
      radius: this._getDefaultRadius(),
    };
    this.targetSpherical = { ...this.spherical };
    this.autoRotateSpeed = 0.18;
    this.lastInteractTime = 0;

    // Fireworks pool
    this.fireworks = [];

    // Raycaster for 3D gift boxes
    this.raycaster = new THREE.Raycaster();
    this.giftMeshes = [];
    this.giftGroups = [];

    this._initRenderer();
    this._initScene();
    this._initLights();
    this._initStarfield();
    this._initAurora();
    this._initTreeParticles();
    this._initSpiralRibbon();
    this._initOrnaments();
    this._initTreeTopStar();
    this._initSnowGroundRing();
    this._initGiftBoxes();
    this._initSnowflakes();
    this._initControls();

    this._onResize = this._handleResize.bind(this);
    window.addEventListener('resize', this._onResize);

    this._animate = this._loop.bind(this);
    this._rafId = requestAnimationFrame(this._animate);
  }

  _getDefaultRadius() {
    const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
    return aspect < 0.72 ? 15.6 : 11.2;
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x040916, 0.022);

    this.camera = new THREE.PerspectiveCamera(
      46,
      window.innerWidth / Math.max(window.innerHeight, 1),
      0.1,
      120
    );
    this._updateCameraPosition();

    this.treeGroup = new THREE.Group();
    this.scene.add(this.treeGroup);

    this.glowTex = createGlowTexture(128);
  }

  _initLights() {
    const ambient = new THREE.AmbientLight(0x88aadd, 0.75);
    this.scene.add(ambient);

    this.starLight = new THREE.PointLight(0xffe08a, 3.2, 16, 1.5);
    this.starLight.position.set(0, 4.35, 0);
    this.treeGroup.add(this.starLight);

    const warmFill = new THREE.PointLight(0xffb86c, 1.8, 12, 1.6);
    warmFill.position.set(2.8, -1.8, 3.2);
    this.scene.add(warmFill);

    const coolRim = new THREE.PointLight(0x6ad4ff, 1.4, 14, 1.6);
    coolRim.position.set(-3.4, 1.2, -3.2);
    this.scene.add(coolRim);
  }

  _initStarfield() {
    const count = 1700;
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const phases = new Float32Array(count);
    const colors = new Float32Array(count * 3);

    const starPalette = [
      new THREE.Color(0xffffff),
      new THREE.Color(0xd8ecff),
      new THREE.Color(0xfff1d0),
      new THREE.Color(0xb8d8ff),
    ];

    for (let i = 0; i < count; i++) {
      const r = 24 + Math.random() * 42;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) * 0.75 + 4.0;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      scales[i] = 0.7 + Math.random() * 2.2;
      phases[i] = Math.random() * Math.PI * 2;

      const c = starPalette[Math.floor(Math.random() * starPalette.length)];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geom.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geom.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

    this.starfieldMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: `
        attribute float aScale;
        attribute float aPhase;
        attribute vec3 aColor;
        uniform float uTime;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vColor = aColor;
          float twinkle = 0.55 + 0.45 * sin(uTime * (1.2 + mod(aPhase, 1.8)) + aPhase * 6.0);
          vAlpha = twinkle;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPos;
          gl_PointSize = aScale * uPixelRatio * (110.0 / -mvPos.z);
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float glow = exp(-d * d * 18.0);
          gl_FragColor = vec4(vColor, glow * vAlpha * 0.92);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.starfield = new THREE.Points(geom, this.starfieldMat);
    this.scene.add(this.starfield);
  }

  _initAurora() {
    const geom = new THREE.PlaneGeometry(36, 11, 48, 8);
    // Curve the aurora gently in the background
    const pos = geom.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = -Math.pow(x * 0.085, 2) * 3.8;
      pos.setZ(i, z);
    }
    geom.computeVertexNormals();

    this.auroraMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColorA: { value: new THREE.Color(...THEMES[0].auroraA) },
        uColorB: { value: new THREE.Color(...THEMES[0].auroraB) },
      },
      vertexShader: `
        varying vec2 vUv;
        uniform float uTime;
        void main() {
          vUv = uv;
          vec3 p = position;
          p.y += sin(p.x * 0.25 + uTime * 0.45) * 0.65;
          p.z += cos(p.x * 0.18 - uTime * 0.32) * 0.75;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uTime;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        void main() {
          float wave1 = sin(vUv.x * 9.0 + uTime * 0.45) * 0.5 + 0.5;
          float wave2 = sin(vUv.x * 16.0 - uTime * 0.65 + vUv.y * 2.5) * 0.5 + 0.5;
          float curtains = pow(wave1 * 0.6 + wave2 * 0.4, 1.8);
          float vertFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.2, vUv.y);
          float horizFade = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
          vec3 col = mix(uColorA, uColorB, vUv.y * 0.7 + wave1 * 0.3);
          float alpha = curtains * vertFade * horizFade * 0.22;
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });

    this.auroraMesh = new THREE.Mesh(geom, this.auroraMat);
    this.auroraMesh.position.set(0, 6.2, -16.5);
    this.scene.add(this.auroraMesh);
  }

  _initTreeParticles() {
    const count = 9200;
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const colorMix = new Float32Array(count);
    const phases = new Float32Array(count);

    const treeBottom = -3.35;
    const treeHeight = 7.45;
    const maxBaseRadius = 2.72;
    const tiers = 7.0;

    for (let i = 0; i < count; i++) {
      // Slightly denser near middle/bottom for lush silhouette
      const hNorm = Math.pow(Math.random(), 0.88);
      const y = treeBottom + hNorm * treeHeight;

      // Layered Christmas tree bough shaping
      const tierPhase = (hNorm * tiers) % 1.0;
      const tierFlare = 0.76 + 0.28 * Math.pow(1.0 - tierPhase, 0.75);
      const coneRadius = (1.0 - hNorm * 0.96) * maxBaseRadius * tierFlare;

      // Volumetric distribution: denser towards the outer needles
      const radialBias = Math.pow(Math.random(), 0.42);
      const r = coneRadius * radialBias;
      const angle = Math.random() * Math.PI * 2;

      // Gentle bough droop at outer tips
      const droop = (1.0 - hNorm) * radialBias * 0.22;

      positions[i * 3] = Math.cos(angle) * r;
      positions[i * 3 + 1] = y - droop;
      positions[i * 3 + 2] = Math.sin(angle) * r;

      scales[i] = (0.65 + Math.random() * 1.45) * (0.75 + 0.35 * radialBias);
      colorMix[i] = radialBias; // 0 = deep inner pine, 1 = bright outer tips
      phases[i] = Math.random() * Math.PI * 2;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geom.setAttribute('aMix', new THREE.BufferAttribute(colorMix, 1));
    geom.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.pineMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uColorDeep: { value: new THREE.Color(...THEMES[0].pineDeep) },
        uColorPrimary: { value: new THREE.Color(...THEMES[0].pinePrimary) },
        uColorSecondary: { value: new THREE.Color(...THEMES[0].pineSecondary) },
        uWaveY: { value: -8.0 },
        uWaveColor: { value: new THREE.Color(...THEMES[0].waveColor) },
      },
      vertexShader: `
        attribute float aScale;
        attribute float aMix;
        attribute float aPhase;
        uniform float uTime;
        uniform float uPixelRatio;
        uniform vec3 uColorDeep;
        uniform vec3 uColorPrimary;
        uniform vec3 uColorSecondary;
        uniform float uWaveY;
        uniform vec3 uWaveColor;

        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vec3 pos = position;
          // Subtle living shimmer breeze
          pos.x += sin(uTime * 1.1 + aPhase + pos.y * 0.9) * 0.015;
          pos.z += cos(uTime * 1.0 + aPhase + pos.y * 0.8) * 0.015;

          float shimmer = 0.72 + 0.28 * sin(uTime * 2.2 + aPhase * 5.0);

          // Bottom-to-top luminous wave effect
          float distWave = abs(pos.y - uWaveY);
          float waveGlow = exp(-distWave * distWave * 1.8);

          vec3 baseCol = mix(uColorDeep, uColorPrimary, smoothstep(0.0, 0.65, aMix));
          baseCol = mix(baseCol, uColorSecondary, smoothstep(0.65, 1.0, aMix));
          vColor = mix(baseCol, uWaveColor * 1.45, waveGlow * 0.85);
          vAlpha = (0.55 + 0.45 * aMix) * shimmer + waveGlow * 0.55;

          vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPos;
          gl_PointSize = aScale * (1.0 + waveGlow * 0.9) * uPixelRatio * (44.0 / -mvPos.z);
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float core = exp(-d * d * 28.0);
          float halo = exp(-d * d * 8.0) * 0.42;
          vec3 col = vColor + vec3(0.22) * core;
          gl_FragColor = vec4(col, (core + halo) * vAlpha * 0.64);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.pinePoints = new THREE.Points(geom, this.pineMat);
    this.treeGroup.add(this.pinePoints);
  }

  _initSpiralRibbon() {
    const count = 2400;
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const progress = new Float32Array(count);
    const phases = new Float32Array(count);

    const treeBottom = -3.3;
    const treeHeight = 7.38;
    const maxBaseRadius = 2.84;
    const turns = 4.6;

    for (let i = 0; i < count; i++) {
      const strand = i % 2; // Dual intertwined golden ribbons
      const t = Math.random();
      const y = treeBottom + t * treeHeight;
      const baseR = (1.0 - t * 0.94) * maxBaseRadius;
      const angle = t * Math.PI * 2 * turns + strand * Math.PI;

      // Ribbon width scatter
      const spreadAngle = (Math.random() - 0.5) * 0.14;
      const spreadY = (Math.random() - 0.5) * 0.14;
      const spreadR = (Math.random() - 0.5) * 0.12;

      const r = baseR + spreadR;
      positions[i * 3] = Math.cos(angle + spreadAngle) * r;
      positions[i * 3 + 1] = y + spreadY;
      positions[i * 3 + 2] = Math.sin(angle + spreadAngle) * r;

      scales[i] = 0.8 + Math.random() * 1.7;
      progress[i] = t;
      phases[i] = Math.random() * Math.PI * 2;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geom.setAttribute('aProgress', new THREE.BufferAttribute(progress, 1));
    geom.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.ribbonMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uColorA: { value: new THREE.Color(...THEMES[0].ribbonA) },
        uColorB: { value: new THREE.Color(...THEMES[0].ribbonB) },
        uWaveY: { value: -8.0 },
      },
      vertexShader: `
        attribute float aScale;
        attribute float aProgress;
        attribute float aPhase;
        uniform float uTime;
        uniform float uPixelRatio;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uWaveY;

        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          // Flowing light stream climbing up the spiral
          float stream = 0.55 + 0.45 * sin(aProgress * 28.0 - uTime * 4.2 + aPhase * 0.5);
          float sparkle = pow(0.5 + 0.5 * sin(uTime * 5.0 + aPhase * 9.0), 3.0);

          float distWave = abs(position.y - uWaveY);
          float waveGlow = exp(-distWave * distWave * 1.8);

          vColor = mix(uColorB, uColorA, stream * 0.7 + sparkle * 0.3) * (1.05 + waveGlow * 0.7);
          vAlpha = 0.55 + 0.45 * stream + sparkle * 0.4 + waveGlow * 0.4;

          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPos;
          float taper = 0.55 + 0.45 * (1.0 - aProgress);
          gl_PointSize = aScale * taper * (0.8 + 0.35 * stream + waveGlow * 0.65) * uPixelRatio * (38.0 / -mvPos.z);
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float core = exp(-d * d * 30.0);
          float halo = exp(-d * d * 8.0) * 0.48;
          gl_FragColor = vec4(vColor + vec3(0.3) * core, (core + halo) * vAlpha * 0.68);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.ribbonPoints = new THREE.Points(geom, this.ribbonMat);
    this.treeGroup.add(this.ribbonPoints);
  }

  _initOrnaments() {
    const count = 270;
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const colorIdx = new Float32Array(count);
    const phases = new Float32Array(count);

    const treeBottom = -3.15;
    const treeHeight = 6.95;
    const maxBaseRadius = 2.68;
    const goldenAngle = 2.3999632;

    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const hNorm = Math.pow(t, 0.78);
      const y = treeBottom + hNorm * treeHeight;
      const tierPhase = (hNorm * 7.0) % 1.0;
      const tierFlare = 0.8 + 0.24 * Math.pow(1.0 - tierPhase, 0.75);
      const r = (1.0 - hNorm * 0.93) * maxBaseRadius * tierFlare * (0.92 + Math.random() * 0.14);
      const angle = i * goldenAngle + (Math.random() - 0.5) * 0.25;

      positions[i * 3] = Math.cos(angle) * r;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(angle) * r;

      scales[i] = 2.4 + Math.random() * 2.2;
      colorIdx[i] = i % 4;
      phases[i] = Math.random() * Math.PI * 2;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geom.setAttribute('aColorIdx', new THREE.BufferAttribute(colorIdx, 1));
    geom.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    const o = THEMES[0].ornaments;
    this.ornamentMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uOrn0: { value: new THREE.Color(...o[0]) },
        uOrn1: { value: new THREE.Color(...o[1]) },
        uOrn2: { value: new THREE.Color(...o[2]) },
        uOrn3: { value: new THREE.Color(...o[3]) },
        uWaveY: { value: -8.0 },
      },
      vertexShader: `
        attribute float aScale;
        attribute float aColorIdx;
        attribute float aPhase;
        uniform float uTime;
        uniform float uPixelRatio;
        uniform vec3 uOrn0;
        uniform vec3 uOrn1;
        uniform vec3 uOrn2;
        uniform vec3 uOrn3;
        uniform float uWaveY;

        varying vec3 vColor;
        varying float vPulse;

        void main() {
          if (aColorIdx < 0.5) vColor = uOrn0;
          else if (aColorIdx < 1.5) vColor = uOrn1;
          else if (aColorIdx < 2.5) vColor = uOrn2;
          else vColor = uOrn3;

          float pulse = 0.72 + 0.28 * sin(uTime * 2.6 + aPhase * 4.0);
          float distWave = abs(position.y - uWaveY);
          float waveGlow = exp(-distWave * distWave * 1.6);

          vPulse = pulse + waveGlow * 0.85;

          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPos;
          gl_PointSize = aScale * (0.9 + 0.2 * pulse + waveGlow * 0.6) * uPixelRatio * (56.0 / -mvPos.z);
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vPulse;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          // Jewel sphere look: bright specular core + rich colored halo
          float sphere = smoothstep(0.32, 0.08, d);
          float halo = exp(-d * d * 8.5) * 0.85;
          vec3 col = vColor * (0.85 + 0.5 * sphere) + vec3(0.65) * exp(-d * d * 48.0);
          gl_FragColor = vec4(col, (sphere * 0.75 + halo) * vPulse);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.ornamentPoints = new THREE.Points(geom, this.ornamentMat);
    this.treeGroup.add(this.ornamentPoints);
  }

  _initTreeTopStar() {
    this.starGroup = new THREE.Group();
    this.starGroup.position.set(0, 4.35, 0);

    const starGeom = createFivePointStarGeometry(0.42, 0.17, 0.08);
    this.starMat = new THREE.MeshStandardMaterial({
      color: THEMES[0].starColor,
      emissive: THEMES[0].starColor,
      emissiveIntensity: 1.15,
      metalness: 0.4,
      roughness: 0.25,
    });
    this.starMesh = new THREE.Group();
    const starA = new THREE.Mesh(starGeom, this.starMat);
    const starB = new THREE.Mesh(starGeom, this.starMat);
    starB.rotation.y = Math.PI / 2;
    this.starMesh.add(starA, starB);
    this.starGroup.add(this.starMesh);

    // Outer luminous starburst halo
    this.starHaloMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: new THREE.Color(...THEMES[0].starGlow),
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.starHalo = new THREE.Sprite(this.starHaloMat);
    this.starHalo.scale.set(2.1, 2.1, 1);
    this.starGroup.add(this.starHalo);

    // Inner intense core halo
    const innerHaloMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: 0xfff8dc,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.starInnerHalo = new THREE.Sprite(innerHaloMat);
    this.starInnerHalo.scale.set(0.95, 0.95, 1);
    this.starGroup.add(this.starInnerHalo);

    this.treeGroup.add(this.starGroup);
  }

  _initSnowGroundRing() {
    const count = 2600;
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const radialNorm = new Float32Array(count);
    const phases = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      // Concentric glowing rings + scattered stardust
      let r;
      if (i % 4 === 0) {
        // Accent reflection rings
        const ringChoices = [1.8, 2.75, 3.6, 4.4];
        r = ringChoices[i % ringChoices.length] + (Math.random() - 0.5) * 0.24;
      } else {
        r = 0.4 + Math.pow(Math.random(), 0.7) * 4.7;
      }
      const angle = Math.random() * Math.PI * 2;
      positions[i * 3] = Math.cos(angle) * r;
      positions[i * 3 + 1] = -3.48 + (Math.random() - 0.5) * 0.08;
      positions[i * 3 + 2] = Math.sin(angle) * r;

      scales[i] = 0.6 + Math.random() * 1.4;
      radialNorm[i] = Math.min(r / 4.8, 1.0);
      phases[i] = Math.random() * Math.PI * 2;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geom.setAttribute('aRadial', new THREE.BufferAttribute(radialNorm, 1));
    geom.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.groundMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uInnerColor: { value: new THREE.Color(...THEMES[0].groundInner) },
        uOuterColor: { value: new THREE.Color(...THEMES[0].groundOuter) },
      },
      vertexShader: `
        attribute float aScale;
        attribute float aRadial;
        attribute float aPhase;
        uniform float uTime;
        uniform float uPixelRatio;
        uniform vec3 uInnerColor;
        uniform vec3 uOuterColor;
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          float ripple = 0.65 + 0.35 * sin(aRadial * 14.0 - uTime * 2.1 + aPhase);
          vColor = mix(uInnerColor, uOuterColor, aRadial);
          vAlpha = (1.0 - aRadial * 0.72) * ripple;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPos;
          gl_PointSize = aScale * uPixelRatio * (38.0 / -mvPos.z);
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float glow = exp(-d * d * 14.0);
          gl_FragColor = vec4(vColor, glow * vAlpha * 0.62);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.groundRing = new THREE.Points(geom, this.groundMat);
    this.treeGroup.add(this.groundRing);
  }

  _initGiftBoxes() {
    const specs = [
      { angle: 0.45, dist: 1.95, size: [0.56, 0.48, 0.56], boxColor: 0xd62839, ribbonColor: 0xffd166 },
      { angle: 1.65, dist: 2.15, size: [0.48, 0.56, 0.48], boxColor: 0x1d70a2, ribbonColor: 0xffe8a3 },
      { angle: 2.95, dist: 1.9, size: [0.52, 0.42, 0.52], boxColor: 0x7b2cbf, ribbonColor: 0xffafcc },
      { angle: 4.15, dist: 2.1, size: [0.46, 0.46, 0.46], boxColor: 0xe76f51, ribbonColor: 0xfff3b0 },
      { angle: 5.35, dist: 1.85, size: [0.6, 0.44, 0.5], boxColor: 0x168aad, ribbonColor: 0xffd166 },
    ];

    specs.forEach((s, idx) => {
      const group = new THREE.Group();
      const [w, h, d] = s.size;

      const boxMat = new THREE.MeshStandardMaterial({
        color: s.boxColor,
        emissive: s.boxColor,
        emissiveIntensity: 0.28,
        roughness: 0.35,
        metalness: 0.25,
      });
      const boxMesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxMat);
      boxMesh.userData.isGift = true;
      group.add(boxMesh);
      this.giftMeshes.push(boxMesh);

      const ribMat = new THREE.MeshStandardMaterial({
        color: s.ribbonColor,
        emissive: s.ribbonColor,
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.55,
      });
      const rib1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, h + 0.03, 0.09), ribMat);
      const rib2 = new THREE.Mesh(new THREE.BoxGeometry(0.09, h + 0.03, d + 0.03), ribMat);
      rib1.userData.isGift = true;
      rib2.userData.isGift = true;
      group.add(rib1, rib2);

      // Cute bow loops on top
      const bowGeom = new THREE.TorusGeometry(0.09, 0.028, 8, 16);
      const bow1 = new THREE.Mesh(bowGeom, ribMat);
      bow1.position.set(-0.07, h * 0.5 + 0.06, 0);
      bow1.rotation.z = 0.45;
      const bow2 = new THREE.Mesh(bowGeom, ribMat);
      bow2.position.set(0.07, h * 0.5 + 0.06, 0);
      bow2.rotation.z = -0.45;
      group.add(bow1, bow2);

      group.position.set(
        Math.cos(s.angle) * s.dist,
        -3.46 + h * 0.5,
        Math.sin(s.angle) * s.dist
      );
      group.rotation.y = -s.angle + 0.4;
      group.userData = { baseY: group.position.y, phase: idx * 1.3 };

      this.treeGroup.add(group);
      this.giftGroups.push(group);
    });
  }

  _initSnowflakes() {
    const count = 820;
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const speeds = new Float32Array(count);
    const phases = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 20;
      positions[i * 3 + 1] = Math.random() * 14 - 5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 20;
      scales[i] = 0.8 + Math.random() * 2.1;
      speeds[i] = 0.45 + Math.random() * 0.9;
      phases[i] = Math.random() * Math.PI * 2;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geom.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    geom.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.snowMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: `
        attribute float aScale;
        attribute float aSpeed;
        attribute float aPhase;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vAlpha;

        void main() {
          vec3 pos = position;
          float fall = mod(pos.y - uTime * aSpeed + 5.0, 14.0) - 5.0;
          pos.y = fall;
          pos.x += sin(uTime * 0.65 + aPhase + fall * 0.4) * 0.55;
          pos.z += cos(uTime * 0.55 + aPhase * 1.3 + fall * 0.35) * 0.45;

          vAlpha = smoothstep(-5.0, -3.5, fall) * smoothstep(9.0, 7.2, fall) * 0.82;
          vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPos;
          gl_PointSize = aScale * uPixelRatio * (52.0 / -mvPos.z);
        }
      `,
      fragmentShader: `
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float soft = exp(-d * d * 12.0);
          gl_FragColor = vec4(0.92, 0.97, 1.0, soft * vAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.snowflakes = new THREE.Points(geom, this.snowMat);
    this.scene.add(this.snowflakes);
  }

  // Launch a radiant 3D firework at world position
  spawnFireworkAtWorld(worldPos) {
    const palette = this.targetTheme.fireworkPalette;
    const primaryCol = palette[Math.floor(Math.random() * palette.length)];
    const secondaryCol = palette[Math.floor(Math.random() * palette.length)];

    const count = 135;
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);

    const isRingStyle = Math.random() < 0.35;

    for (let i = 0; i < count; i++) {
      positions[i * 3] = worldPos.x;
      positions[i * 3 + 1] = worldPos.y;
      positions[i * 3 + 2] = worldPos.z;

      let vx, vy, vz;
      if (isRingStyle && i < 65) {
        const a = (i / 65) * Math.PI * 2;
        const speed = 2.6 + Math.random() * 0.45;
        vx = Math.cos(a) * speed;
        vy = (Math.random() - 0.5) * 0.45;
        vz = Math.sin(a) * speed;
      } else {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = 1.1 + Math.pow(Math.random(), 0.55) * 2.9;
        vx = Math.sin(phi) * Math.cos(theta) * speed;
        vy = Math.cos(phi) * speed + 0.55;
        vz = Math.sin(phi) * Math.sin(theta) * speed;
      }

      velocities[i * 3] = vx;
      velocities[i * 3 + 1] = vy;
      velocities[i * 3 + 2] = vz;

      const mixCol = Math.random() < 0.65 ? primaryCol : secondaryCol;
      colors[i * 3] = Math.min(1, mixCol[0] + (Math.random() - 0.5) * 0.15);
      colors[i * 3 + 1] = Math.min(1, mixCol[1] + (Math.random() - 0.5) * 0.15);
      colors[i * 3 + 2] = Math.min(1, mixCol[2] + (Math.random() - 0.5) * 0.15);

      sizes[i] = 1.6 + Math.random() * 2.4;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geom.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uOpacity: { value: 1.0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        uniform float uPixelRatio;
        varying vec3 vColor;
        void main() {
          vColor = aColor;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPos;
          gl_PointSize = aSize * uPixelRatio * (72.0 / -mvPos.z);
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        varying vec3 vColor;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float core = exp(-d * d * 28.0);
          float halo = exp(-d * d * 7.0) * 0.7;
          gl_FragColor = vec4(vColor + vec3(0.45) * core, (core + halo) * uOpacity);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const points = new THREE.Points(geom, mat);
    this.scene.add(points);

    this.fireworks.push({
      points,
      geom,
      mat,
      velocities,
      age: 0,
      maxAge: 1.65 + Math.random() * 0.45,
    });
  }

  spawnFireworkAtScreen(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);

    // Intersect a camera-facing plane passing near the tree center
    const camDir = new THREE.Vector3();
    this.camera.getWorldDirection(camDir);
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(camDir, this.targetCenter);
    const hitPoint = new THREE.Vector3();
    this.raycaster.ray.intersectPlane(plane, hitPoint);

    if (hitPoint) {
      this.spawnFireworkAtWorld(hitPoint);
    }
  }

  launchFestiveSalvo() {
    const spots = [
      new THREE.Vector3(-2.4, 2.8, 0.8),
      new THREE.Vector3(2.3, 3.2, -0.5),
      new THREE.Vector3(0.1, 4.4, 0.6),
    ];
    spots.forEach((pos, idx) => {
      window.setTimeout(() => {
        this.spawnFireworkAtWorld(pos);
        this.onTapFirework();
      }, idx * 210);
    });
  }

  // Trigger luminous wave + switch to next theme
  cycleTheme() {
    this.themeIndex = (this.themeIndex + 1) % THEMES.length;
    this.targetTheme = THEMES[this.themeIndex];
    this.triggerLightWave();
    return this.targetTheme;
  }

  triggerLightWave() {
    this.waveActive = true;
    this.waveY = -4.2;
  }

  _initControls() {
    const pointers = new Map();
    let dragStart = null;
    let totalMove = 0;
    let initialPinchDist = null;
    let initialRadius = this.targetSpherical.radius;

    const getPinchDist = () => {
      const pts = Array.from(pointers.values());
      if (pts.length < 2) return 0;
      const dx = pts[0].x - pts[1].x;
      const dy = pts[0].y - pts[1].y;
      return Math.hypot(dx, dy);
    };

    const onPointerDown = (e) => {
      if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
      this.canvas.setPointerCapture?.(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.lastInteractTime = performance.now();

      if (pointers.size === 1) {
        dragStart = { x: e.clientX, y: e.clientY, time: performance.now() };
        totalMove = 0;
        initialPinchDist = null;
      } else if (pointers.size === 2) {
        dragStart = null;
        initialPinchDist = getPinchDist();
        initialRadius = this.targetSpherical.radius;
      }
    };

    const onPointerMove = (e) => {
      if (!pointers.has(e.pointerId)) return;
      const prev = pointers.get(e.pointerId);
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.lastInteractTime = performance.now();

      if (pointers.size === 1) {
        totalMove += Math.hypot(dx, dy);
        this.targetSpherical.theta -= dx * 0.0072;
        this.targetSpherical.phi = Math.max(
          0.32,
          Math.min(Math.PI * 0.54, this.targetSpherical.phi - dy * 0.0052)
        );
      } else if (pointers.size === 2 && initialPinchDist) {
        const dist = getPinchDist();
        if (dist > 10) {
          const scale = initialPinchDist / dist;
          this.targetSpherical.radius = Math.max(6.2, Math.min(18.5, initialRadius * scale));
        }
      }
    };

    const onPointerUp = (e) => {
      const wasSingle = pointers.size === 1;
      pointers.delete(e.pointerId);
      if (pointers.size < 2) initialPinchDist = null;

      if (wasSingle && dragStart) {
        const elapsed = performance.now() - dragStart.time;
        if (totalMove < 12 && elapsed < 360) {
          this._handleTap(e.clientX, e.clientY);
        }
      }
      dragStart = null;
    };

    const onWheel = (e) => {
      e.preventDefault();
      this.lastInteractTime = performance.now();
      this.targetSpherical.radius = Math.max(
        6.2,
        Math.min(18.5, this.targetSpherical.radius + e.deltaY * 0.008)
      );
    };

    this.canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    this.canvas.addEventListener('wheel', onWheel, { passive: false });
  }

  _handleTap(clientX, clientY) {
    // Check if user tapped one of the 3D gift boxes under the tree
    const rect = this.canvas.getBoundingClientRect();
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);

    const hits = this.raycaster.intersectObjects(this.giftMeshes, false);
    if (hits.length > 0) {
      this.onTapGift();
      return;
    }

    this.spawnFireworkAtScreen(clientX, clientY);
    this.onTapFirework();
  }

  _updateCameraPosition() {
    const { theta, phi, radius } = this.spherical;
    this.camera.position.x = this.targetCenter.x + radius * Math.sin(phi) * Math.sin(theta);
    this.camera.position.y = this.targetCenter.y + radius * Math.cos(phi);
    this.camera.position.z = this.targetCenter.z + radius * Math.sin(phi) * Math.cos(theta);
    this.camera.lookAt(this.targetCenter);
  }

  _handleResize() {
    const w = window.innerWidth;
    const h = Math.max(window.innerHeight, 1);
    const pr = Math.min(window.devicePixelRatio || 1, 2);

    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h);

    this.starfieldMat.uniforms.uPixelRatio.value = pr;
    this.pineMat.uniforms.uPixelRatio.value = pr;
    this.ribbonMat.uniforms.uPixelRatio.value = pr;
    this.ornamentMat.uniforms.uPixelRatio.value = pr;
    this.groundMat.uniforms.uPixelRatio.value = pr;
    this.snowMat.uniforms.uPixelRatio.value = pr;
  }

  _updateThemeColors(dt) {
    const k = Math.min(1, dt * 3.8);
    const th = this.targetTheme;

    lerpRGB(this.pineMat.uniforms.uColorDeep.value, th.pineDeep, k);
    lerpRGB(this.pineMat.uniforms.uColorPrimary.value, th.pinePrimary, k);
    lerpRGB(this.pineMat.uniforms.uColorSecondary.value, th.pineSecondary, k);
    lerpRGB(this.pineMat.uniforms.uWaveColor.value, th.waveColor, k);

    lerpRGB(this.ribbonMat.uniforms.uColorA.value, th.ribbonA, k);
    lerpRGB(this.ribbonMat.uniforms.uColorB.value, th.ribbonB, k);

    lerpRGB(this.ornamentMat.uniforms.uOrn0.value, th.ornaments[0], k);
    lerpRGB(this.ornamentMat.uniforms.uOrn1.value, th.ornaments[1], k);
    lerpRGB(this.ornamentMat.uniforms.uOrn2.value, th.ornaments[2], k);
    lerpRGB(this.ornamentMat.uniforms.uOrn3.value, th.ornaments[3], k);

    lerpRGB(this.groundMat.uniforms.uInnerColor.value, th.groundInner, k);
    lerpRGB(this.groundMat.uniforms.uOuterColor.value, th.groundOuter, k);

    lerpRGB(this.auroraMat.uniforms.uColorA.value, th.auroraA, k);
    lerpRGB(this.auroraMat.uniforms.uColorB.value, th.auroraB, k);

    lerpRGB(this.starHaloMat.color, th.starGlow, k);
    lerpRGB(this.starMat.emissive, th.starGlow, k);
    lerpRGB(this.starLight.color, th.starGlow, k);
  }

  _updateFireworks(dt) {
    for (let i = this.fireworks.length - 1; i >= 0; i--) {
      const fw = this.fireworks[i];
      fw.age += dt;
      if (fw.age >= fw.maxAge) {
        this.scene.remove(fw.points);
        fw.geom.dispose();
        fw.mat.dispose();
        this.fireworks.splice(i, 1);
        continue;
      }

      const posAttr = fw.geom.attributes.position;
      const arr = posAttr.array;
      const vel = fw.velocities;
      const drag = Math.pow(0.975, dt * 60);

      for (let j = 0; j < arr.length; j += 3) {
        vel[j] *= drag;
        vel[j + 1] = vel[j + 1] * drag - 1.95 * dt;
        vel[j + 2] *= drag;

        arr[j] += vel[j] * dt;
        arr[j + 1] += vel[j + 1] * dt;
        arr[j + 2] += vel[j + 2] * dt;
      }
      posAttr.needsUpdate = true;

      const lifeRatio = fw.age / fw.maxAge;
      const shimmer = 0.85 + 0.15 * Math.sin(fw.age * 26.0);
      fw.mat.uniforms.uOpacity.value = Math.pow(1.0 - lifeRatio, 1.45) * shimmer;
    }
  }

  _loop() {
    this._rafId = requestAnimationFrame(this._animate);

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.getElapsedTime();

    // Gentle auto-rotation when idle
    const idleMs = performance.now() - this.lastInteractTime;
    if (idleMs > 1800) {
      this.targetSpherical.theta += this.autoRotateSpeed * dt;
    }

    // Smooth camera damping
    const damp = Math.min(1, dt * 6.5);
    this.spherical.theta = lerp(this.spherical.theta, this.targetSpherical.theta, damp);
    this.spherical.phi = lerp(this.spherical.phi, this.targetSpherical.phi, damp);
    this.spherical.radius = lerp(this.spherical.radius, this.targetSpherical.radius, damp);
    this._updateCameraPosition();

    // Update shaders
    this.starfieldMat.uniforms.uTime.value = elapsed;
    this.auroraMat.uniforms.uTime.value = elapsed;
    this.pineMat.uniforms.uTime.value = elapsed;
    this.ribbonMat.uniforms.uTime.value = elapsed;
    this.ornamentMat.uniforms.uTime.value = elapsed;
    this.groundMat.uniforms.uTime.value = elapsed;
    this.snowMat.uniforms.uTime.value = elapsed;

    // Luminous wave sweep from bottom to top
    if (this.waveActive) {
      this.waveY += dt * 7.2;
      if (this.waveY > 6.5) {
        this.waveActive = false;
        this.waveY = -8.0;
      }
      this.pineMat.uniforms.uWaveY.value = this.waveY;
      this.ribbonMat.uniforms.uWaveY.value = this.waveY;
      this.ornamentMat.uniforms.uWaveY.value = this.waveY;
    }

    // Animate tree top star
    this.starMesh.rotation.y = elapsed * 0.75;
    const starPulse = 1.95 + Math.sin(elapsed * 2.8) * 0.22;
    this.starHalo.scale.set(starPulse, starPulse, 1);

    // Subtle floating bob on 3D gift boxes
    for (const g of this.giftGroups) {
      g.position.y = g.userData.baseY + Math.sin(elapsed * 1.9 + g.userData.phase) * 0.035;
    }

    // Slow sky drift
    this.starfield.rotation.y = elapsed * 0.012;

    this._updateThemeColors(dt);
    this._updateFireworks(dt);

    this.renderer.render(this.scene, this.camera);
  }
}
