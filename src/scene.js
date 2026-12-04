import { THEMES } from './themes.js';

const { random: R, sin: S, cos: C, pow: P, min: M, max: X, hypot: H, abs: A, floor: F, sqrt: Q } = Math;
const TAU = Math.PI * 2;
const MIN_Y = -2.75;
const MAX_Y = 2.95;
const TREE_H = MAX_Y - MIN_Y;

function glowSprite(hex, size = 32, core = 0.28) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const h = size / 2;
  const grad = g.createRadialGradient(h, h, 0, h, h, h);
  if (core > 0) {
    grad.addColorStop(0, '#fff');
    grad.addColorStop(core, hex);
    grad.addColorStop(0.62, hex + '55');
  } else {
    grad.addColorStop(0, hex);
    grad.addColorStop(0.45, hex + 'aa');
  }
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

export function createChristmasTreeScene(canvas, callbacks = {}) {
  const ctx = canvas.getContext('2d', { alpha: true });
  let width = 390;
  let height = 844;
  let themeIdx = 0;
  let prevThemeIdx = 0;
  let waveActive = false;
  let waveProgress = -0.2;
  let lastAutoWave = 0;

  let rotY = 0;
  let velY = 0;
  let rotX = -0.11;
  let velX = 0;
  let zoom = 1;
  let targetZoom = 1;
  let isDragging = false;
  let isPinching = false;

  const pointers = new Map();
  let downTime = 0;
  let movedDist = 0;
  let pinchStartDist = 1;
  let pinchStartZoom = 1;

  const sprites = THEMES.map((t) => ({
    pine: t.pine.map((c) => glowSprite(c, 28, 0.2)),
    ribbon: t.ribbon.map((c) => glowSprite(c, 32, 0.34)),
    orn: t.ornaments.map((c) => glowSprite(c, 40, 0.36)),
    halo: t.halo.map((c) => glowSprite(c, 28, 0)),
    wave: glowSprite(t.wave, 40, 0.42),
    fw: t.fireworks.map((c) => glowSprite(c, 34, 0.34)),
  }));
  const snowSprite = glowSprite('#eef8ff', 22, 0);

  // Twinkling starry sky
  const stars = Array.from({ length: 145 }, () => ({
    u: R(),
    v: R() * 0.88,
    r: 0.6 + R() * 1.55,
    p: R() * TAU,
    sp: 0.9 + R() * 2.2,
    glint: R() < 0.14,
  }));

  // 3D Particle Layered Christmas Tree + Spiral Gold-Pink Ribbon + Ornaments
  const treeParticles = [];
  const tiers = 7;
  const tierFlare = (h, k) => {
    const f = h * tiers - F(h * tiers);
    return 1 + k * P(1 - f, 1.35) * (1 - h * 0.45);
  };

  for (let i = 0; i < 1320; i++) {
    const h = P(R(), 0.84);
    const maxR = (1 - h) * 2.18 * tierFlare(h, 0.18) + 0.04;
    const rad = P(R(), 0.42);
    const r = maxR * rad;
    const a = R() * TAU;
    treeParticles.push({
      tp: 0,
      x: C(a) * r,
      y: MIN_Y + h * TREE_H,
      z: S(a) * r,
      ny: h,
      ci: rad > 0.78 ? 2 : rad > 0.42 ? 1 : 0,
      sz: 2.1 + R() * 2.9,
      p: R() * TAU,
      sp: 1.2 + R() * 2.1,
      al: 0.48 + rad * 0.45,
    });
  }

  for (let strand = 0; strand < 2; strand++) {
    for (let i = 0; i < 170; i++) {
      const h = i / 169;
      const r = (1 - h) * 2.24 * tierFlare(h, 0.15) + 0.09 + (R() - 0.5) * 0.11;
      const a = h * 4.5 * TAU + strand * Math.PI;
      treeParticles.push({
        tp: 1,
        x: C(a) * r,
        y: MIN_Y + 0.1 + h * (TREE_H - 0.18) + (R() - 0.5) * 0.08,
        z: S(a) * r,
        ny: h,
        ci: (strand + (i % 3 === 0 ? 1 : 0)) % 2,
        sz: 3.1 + R() * 2.6,
        p: h * 14 + strand * 2.2,
        sp: 2.8,
        al: 0.78 + R() * 0.22,
      });
    }
  }

  for (let i = 0; i < 88; i++) {
    const h = 0.05 + P(R(), 0.9) * 0.88;
    const r = ((1 - h) * 2.18 * tierFlare(h, 0.17) + 0.06) * (0.86 + R() * 0.16);
    const a = R() * TAU;
    treeParticles.push({
      tp: 2,
      x: C(a) * r,
      y: MIN_Y + h * TREE_H,
      z: S(a) * r,
      ny: h,
      ci: i % 4,
      sz: 5.4 + R() * 3.8,
      p: R() * TAU,
      sp: 1.8 + R() * 2.5,
      al: 0.88,
    });
  }

  // Base stardust halo
  const haloParticles = Array.from({ length: 210 }, (_, i) => {
    const ring = i % 3;
    return {
      r: 1.45 + ring * 0.68 + (R() - 0.5) * 0.42,
      a: R() * TAU,
      y: MIN_Y - 0.12 + (R() - 0.5) * 0.18,
      sp: (0.18 + (2 - ring) * 0.08) * (ring === 1 ? -1 : 1),
      ci: ring ? 1 : 0,
      sz: 2.2 + R() * 2.7,
      p: R() * TAU,
    };
  });

  // 5 Interactive 3D gift boxes
  const giftBoxes = [
    [0.35, 1.75, 0.42, '#d62839', '#9e1b28', '#ef476f', '#ffd166'],
    [1.55, 1.92, 0.38, '#1d4e89', '#12325a', '#2b6cb0', '#ffe8a3'],
    [2.75, 1.78, 0.36, '#7b2cbf', '#521b82', '#9d4edd', '#ffd6e8'],
    [3.95, 1.88, 0.4, '#c1492f', '#8c311d', '#e06449', '#ffd166'],
    [5.2, 1.82, 0.37, '#118ab2', '#0a5d7a', '#24a8d4', '#ffe082'],
  ].map(([a, r, s, body, side, top, rib], i) => ({
    x: C(a) * r,
    y: MIN_Y + s * 0.42,
    z: S(a) * r,
    s,
    body,
    side,
    top,
    rib,
    bob: i * 1.3,
    sx: 0,
    sy: 0,
    hitR: 28,
  }));

  // 3D snowfall
  const snowflakes = Array.from({ length: 95 }, () => ({
    x: (R() - 0.5) * 9.5,
    y: (R() - 0.5) * 9,
    z: (R() - 0.5) * 7,
    vy: 0.38 + R() * 0.58,
    dr: 0.25 + R() * 0.45,
    p: R() * TAU,
    sz: 2.2 + R() * 3.8,
    al: 0.32 + R() * 0.52,
  }));

  const fireworks = [];

  const getCamera = () => {
    const portrait = height >= width;
    const minD = M(width, height);
    return {
      cx: width * 0.5,
      cy: height * (portrait ? 0.53 : 0.52),
      camY: 0.05,
      dist: portrait ? 10.2 : 9.4,
      fov: (portrait ? minD * 1.48 : minD * 1.18) * zoom,
    };
  };

  const project = (x, y, z, cy, sy, cx, sx, cam) => {
    const x1 = x * cy - z * sy;
    const z1 = x * sy + z * cy;
    const y2 = y * cx - z1 * sx;
    const z2 = y * sx + z1 * cx;
    const depth = cam.dist + z2;
    if (depth <= 1.2) return null;
    const scale = cam.fov / depth;
    return { sx: cam.cx + x1 * scale, sy: cam.cy - (y2 - cam.camY) * scale, scale, depth };
  };

  const spawnFirework = (ox, oy, oz) => {
    const pLen = THEMES[themeIdx].fireworks.length;
    const c1 = (R() * pLen) | 0;
    const c2 = (c1 + 1 + ((R() * (pLen - 1)) | 0)) % pLen;
    const burst = [];
    for (let i = 0; i < 64; i++) {
      const u = R() * 2 - 1;
      const phi = R() * TAU;
      const st = Q(1 - u * u);
      const spd = 1.15 + R() * 1.75;
      burst.push({
        x: ox, y: oy, z: oz, px: ox, py: oy, pz: oz,
        vx: st * C(phi) * spd,
        vy: u * spd + 0.35,
        vz: st * S(phi) * spd,
        age: 0,
        life: 1.05 + R() * 0.55,
        ci: i % 3 ? c1 : c2,
        ti: themeIdx,
        sz: 3.2 + R() * 2.8,
        tw: R() * TAU,
      });
    }
    fireworks.push(burst);
    if (fireworks.length > 7) fireworks.shift();
  };

  const triggerLightWave = () => {
    waveActive = true;
    waveProgress = -0.14;
    lastAutoWave = elapsed;
  };

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    width = X(1, rect.width || innerWidth);
    height = X(1, rect.height || innerHeight);
    const dpr = M(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  // Pointer / touch / pinch / wheel interaction
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture?.(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      isDragging = true;
      isPinching = false;
      downTime = performance.now();
      movedDist = 0;
    } else if (pointers.size === 2) {
      isDragging = false;
      isPinching = true;
      const [p0, p1] = [...pointers.values()];
      pinchStartDist = H(p1.x - p0.x, p1.y - p0.y) || 1;
      pinchStartZoom = targetZoom;
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (isPinching && pointers.size >= 2) {
      const [p0, p1] = [...pointers.values()];
      targetZoom = X(0.72, M(1.55, pinchStartZoom * (H(p1.x - p0.x, p1.y - p0.y) / pinchStartDist)));
      movedDist += 20;
    } else if (isDragging && pointers.size === 1) {
      movedDist += H(dx, dy);
      rotY += dx * 0.0085;
      velY = dx * 0.0085;
      rotX = X(-0.42, M(0.32, rotX + dy * 0.0045));
      velX = dy * 0.0045;
    }
  });

  const endPtr = (e) => {
    if (!pointers.delete(e.pointerId)) return;
    if (pointers.size === 0) {
      if (!isPinching && movedDist < 12 && performance.now() - downTime < 340) {
        for (const g of giftBoxes) {
          if (H(e.clientX - g.sx, e.clientY - g.sy) <= g.hitR) {
            callbacks.onTapGift?.();
            isDragging = isPinching = false;
            return;
          }
        }
        const cam = getCamera();
        spawnFirework(
          ((e.clientX - cam.cx) / cam.fov) * cam.dist,
          -((e.clientY - cam.cy) / cam.fov) * cam.dist + cam.camY,
          (R() - 0.5) * 1.4
        );
        callbacks.onTapFirework?.();
      }
      isDragging = isPinching = false;
    } else if (pointers.size === 1) {
      isPinching = false;
      isDragging = true;
    }
  };
  canvas.addEventListener('pointerup', endPtr);
  canvas.addEventListener('pointercancel', endPtr);
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      targetZoom = X(0.72, M(1.55, targetZoom - e.deltaY * 0.0008));
    },
    { passive: false }
  );

  addEventListener('resize', resize);
  let paused = false;
  let lastTime = performance.now();
  let elapsed = 0;
  document.addEventListener('visibilitychange', () => {
    paused = document.hidden;
    if (!paused) lastTime = performance.now();
  });
  resize();

  const drawGift = (g, sx, sy, sz) => {
    const w = sz * 0.92;
    const h = sz * 0.72;
    const d = sz * 0.28;
    ctx.save();
    ctx.translate(sx, sy);

    ctx.globalAlpha = 0.25;
    const gl = ctx.createRadialGradient(0, h * 0.35, 2, 0, h * 0.35, w * 0.9);
    gl.addColorStop(0, g.rib);
    gl.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gl;
    ctx.beginPath();
    ctx.arc(0, h * 0.35, w * 0.9, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 0.95;

    const poly = (pts, col) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.fill();
    };
    poly([[-w * 0.5, -h * 0.3], [0, -h * 0.3 + d], [0, h * 0.5 + d * 0.7], [-w * 0.5, h * 0.5]], g.body);
    poly([[0, -h * 0.3 + d], [w * 0.5, -h * 0.3], [w * 0.5, h * 0.5], [0, h * 0.5 + d * 0.7]], g.side);
    poly([[0, -h * 0.3 - d * 0.9], [w * 0.54, -h * 0.3], [0, -h * 0.3 + d], [-w * 0.54, -h * 0.3]], g.top);

    ctx.strokeStyle = g.rib;
    ctx.lineWidth = X(2, w * 0.14);
    ctx.beginPath();
    ctx.moveTo(-w * 0.25, -h * 0.3 + d * 0.5);
    ctx.lineTo(-w * 0.25, h * 0.5 + d * 0.35);
    ctx.moveTo(w * 0.25, -h * 0.3 + d * 0.5);
    ctx.lineTo(w * 0.25, h * 0.5 + d * 0.35);
    ctx.stroke();

    ctx.lineWidth = X(1.8, w * 0.12);
    ctx.beginPath();
    ctx.moveTo(-w * 0.26, -h * 0.3 - d * 0.45);
    ctx.lineTo(w * 0.26, -h * 0.3 + d * 0.45);
    ctx.moveTo(w * 0.26, -h * 0.3 - d * 0.45);
    ctx.lineTo(-w * 0.26, -h * 0.3 + d * 0.45);
    ctx.stroke();

    ctx.fillStyle = g.rib;
    ctx.beginPath();
    ctx.arc(-w * 0.1, -h * 0.3 - d * 0.25, w * 0.11, 0, TAU);
    ctx.arc(w * 0.1, -h * 0.3 - d * 0.25, w * 0.11, 0, TAU);
    ctx.fill();
    ctx.restore();
  };

  const drawStar = (sx, sy, radius, theme) => {
    const r = radius * (0.92 + 0.1 * S(elapsed * 3.1));
    ctx.save();
    ctx.translate(sx, sy);

    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 3.4);
    halo.addColorStop(0, theme.starCore);
    halo.addColorStop(0.28, theme.starOuter + 'aa');
    halo.addColorStop(0.65, theme.starOuter + '22');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, r * 3.4, 0, TAU);
    ctx.fill();

    ctx.save();
    ctx.rotate(elapsed * 0.28);
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 4);
      const len = i % 2 ? r * 1.65 : r * 2.5;
      const rg = ctx.createLinearGradient(-len, 0, len, 0);
      rg.addColorStop(0, 'rgba(255,255,255,0)');
      rg.addColorStop(0.5, theme.starCore);
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(-len, -1.1, len * 2, 2.2);
    }
    ctx.restore();

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 ? r * 0.44 : r;
      const x = C(ang) * rad;
      const y = S(ang) * rad;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath();
    const sg = ctx.createRadialGradient(0, -r * 0.15, r * 0.08, 0, 0, r);
    sg.addColorStop(0, '#fff');
    sg.addColorStop(0.45, theme.starCore);
    sg.addColorStop(1, theme.starOuter);
    ctx.fillStyle = sg;
    ctx.fill();

    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = '#fff';
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.24, 0, TAU);
    ctx.fill();
    ctx.restore();
  };

  const loop = (now) => {
    requestAnimationFrame(loop);
    if (paused) return;
    const dt = M(0.05, (now - lastTime) / 1000);
    lastTime = now;
    elapsed += dt;

    if (!isDragging) {
      rotY += velY + 0.24 * dt;
      velY *= P(0.06, dt);
      rotX = X(-0.42, M(0.32, rotX + velX));
      velX *= P(0.04, dt);
      rotX += (-0.11 - rotX) * M(1, dt * 0.7);
    }
    zoom += (targetZoom - zoom) * M(1, dt * 8.5);

    if (!waveActive && elapsed - lastAutoWave > 7.5) {
      prevThemeIdx = themeIdx;
      triggerLightWave();
    }
    if (waveActive) {
      waveProgress += dt * 0.72;
      if (waveProgress > 1.28) {
        waveActive = false;
        prevThemeIdx = themeIdx;
      }
    }

    for (const s of snowflakes) {
      s.y -= s.vy * dt;
      s.x += S(elapsed * 0.9 + s.p) * s.dr * dt;
      if (s.y < -4.4) {
        s.y = 4.6;
        s.x = (R() - 0.5) * 9.5;
        s.z = (R() - 0.5) * 7;
      }
    }

    for (let b = fireworks.length - 1; b >= 0; b--) {
      let alive = 0;
      for (const p of fireworks[b]) {
        p.age += dt;
        if (p.age >= p.life) continue;
        alive++;
        p.px = p.x; p.py = p.y; p.pz = p.z;
        const drag = P(0.18, dt);
        p.vx *= drag;
        p.vy = p.vy * drag - 1.35 * dt;
        p.vz *= drag;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      }
      if (!alive) fireworks.splice(b, 1);
    }

    // Render
    const theme = THEMES[themeIdx];
    const curSp = sprites[themeIdx];
    const prevSp = sprites[prevThemeIdx];
    const cam = getCamera();
    ctx.clearRect(0, 0, width, height);

    const g1 = ctx.createRadialGradient(cam.cx, cam.cy - height * 0.08, 10, cam.cx, cam.cy - height * 0.06, M(width, height) * 0.62);
    g1.addColorStop(0, theme.aurora[0]);
    g1.addColorStop(0.55, theme.aurora[1]);
    g1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, width, height);

    const par = ((rotY * 18) % width + width) % width;
    ctx.fillStyle = '#fff';
    for (const st of stars) {
      const sx = (st.u * width - par * 0.25 + width) % width;
      const sy = st.v * height;
      const tw = 0.28 + 0.72 * (0.5 + 0.5 * S(elapsed * st.sp + st.p));
      ctx.globalAlpha = tw * 0.85;
      ctx.beginPath();
      ctx.arc(sx, sy, st.r, 0, TAU);
      ctx.fill();
      if (st.glint && tw > 0.78) {
        ctx.globalAlpha = (tw - 0.7) * 1.4;
        ctx.fillRect(sx - st.r * 3.2, sy - 0.4, st.r * 6.4, 0.8);
        ctx.fillRect(sx - 0.4, sy - st.r * 3.2, 0.8, st.r * 6.4);
      }
    }

    const cy = C(rotY);
    const sy = S(rotY);
    const cx = C(rotX);
    const sx = S(rotX);
    ctx.globalCompositeOperation = 'lighter';

    for (const hp of haloParticles) {
      const a = hp.a + elapsed * hp.sp;
      const pr = project(C(a) * hp.r, hp.y, S(a) * hp.r, cy, sy, cx, sx, cam);
      if (!pr) continue;
      const r = (hp.sz * pr.scale) / 62;
      if (r < 0.4) continue;
      ctx.globalAlpha = M(0.9, (0.55 + 0.45 * S(elapsed * 2.3 + hp.p)) * (7.5 / pr.depth));
      ctx.drawImage(curSp.halo[hp.ci], pr.sx - r, pr.sy - r, r * 2, r * 2);
    }

    for (const p of treeParticles) {
      const pr = project(p.x, p.y, p.z, cy, sy, cx, sx, cam);
      if (!pr) continue;
      const spSet = waveActive && p.ny > waveProgress ? prevSp : curSp;
      const sprite = p.tp === 0 ? spSet.pine[p.ci] : p.tp === 1 ? spSet.ribbon[p.ci] : spSet.orn[p.ci];
      const pulse = 0.68 + 0.32 * S(elapsed * p.sp + p.p);
      let wb = 0;
      if (waveActive) {
        const d = A(p.ny - waveProgress);
        if (d < 0.14) wb = P(1 - d / 0.14, 1.6);
      }
      const r = (p.sz * (1 + wb * 0.72) * pr.scale) / 58;
      if (r < 0.35) continue;
      ctx.globalAlpha = M(1, p.al * pulse * X(0.45, M(1.25, 10.5 / pr.depth)) + wb * 0.45);
      ctx.drawImage(sprite, pr.sx - r, pr.sy - r, r * 2, r * 2);
      if (wb > 0.35) {
        const wr = r * 1.45;
        ctx.globalAlpha = wb * 0.65;
        ctx.drawImage(curSp.wave, pr.sx - wr, pr.sy - wr, wr * 2, wr * 2);
      }
    }

    ctx.globalCompositeOperation = 'source-over';
    const pg = [];
    for (const g of giftBoxes) {
      const pr = project(g.x, g.y + S(elapsed * 1.8 + g.bob) * 0.04, g.z, cy, sy, cx, sx, cam);
      if (pr) {
        g.sx = pr.sx;
        g.sy = pr.sy;
        g.hitR = X(24, g.s * pr.scale * 0.92);
        pg.push({ g, pr });
      }
    }
    pg.sort((a, b) => b.pr.depth - a.pr.depth);
    for (const { g, pr } of pg) drawGift(g, pr.sx, pr.sy, g.s * pr.scale);

    const starPr = project(0, MAX_Y + 0.28, 0, cy, sy, cx, sx, cam);
    if (starPr) drawStar(starPr.sx, starPr.sy, X(14, starPr.scale * 0.42), theme);

    ctx.globalCompositeOperation = 'lighter';
    for (const burst of fireworks) {
      for (const p of burst) {
        if (p.age >= p.life) continue;
        const lt = p.age / p.life;
        const al = P(1 - lt, 1.45) * (0.72 + 0.28 * S(elapsed * 22 + p.tw));
        const dep = cam.dist + p.z;
        if (dep <= 1.2) continue;
        const sc = cam.fov / dep;
        const x1 = cam.cx + p.x * sc;
        const y1 = cam.cy - (p.y - cam.camY) * sc;
        const psc = cam.fov / X(1.2, cam.dist + p.pz);

        ctx.strokeStyle = THEMES[p.ti].fireworks[p.ci];
        ctx.globalAlpha = al * 0.55;
        ctx.lineWidth = X(1, (p.sz * sc) / 140);
        ctx.beginPath();
        ctx.moveTo(cam.cx + p.px * psc, cam.cy - (p.py - cam.camY) * psc);
        ctx.lineTo(x1, y1);
        ctx.stroke();

        const r = (p.sz * (1 - lt * 0.4) * sc) / 48;
        ctx.globalAlpha = M(1, al * 1.15);
        ctx.drawImage(sprites[p.ti].fw[p.ci], x1 - r, y1 - r, r * 2, r * 2);
      }
    }

    for (const s of snowflakes) {
      const pr = project(s.x, s.y, s.z, cy * 0.4 + 0.6, sy * 0.4, cx * 0.5, sx * 0.5, cam);
      if (!pr) continue;
      const r = (s.sz * pr.scale) / 68;
      if (r < 0.5 || r > 22) continue;
      ctx.globalAlpha = s.al * M(1, 9 / pr.depth);
      ctx.drawImage(snowSprite, pr.sx - r, pr.sy - r, r * 2, r * 2);
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  };

  requestAnimationFrame(loop);

  return {
    cycleTheme() {
      prevThemeIdx = themeIdx;
      themeIdx = (themeIdx + 1) % THEMES.length;
      triggerLightWave();
      return THEMES[themeIdx];
    },
    triggerLightWave,
    launchFestiveSalvo() {
      [[-1.75, 2.15, -0.5], [1.8, 1.75, 0.3], [0.1, 2.85, -0.8]].forEach(([x, y, z], i) => {
        setTimeout(() => {
          spawnFirework(x + (R() - 0.5) * 0.4, y, z);
          callbacks.onTapFirework?.();
        }, i * 240);
      });
    },
    getStats: () => ({
      themeIndex: themeIdx,
      rotY: Number(rotY.toFixed(3)),
      zoom: Number(zoom.toFixed(3)),
      fireworksCount: fireworks.length,
      treeParticles: treeParticles.length,
    }),
  };
}
