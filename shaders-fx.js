/* =========================================================================
   APEX CIRCUIT 3D — PHOTOREALISTIC SHADER, PBR TEXTURE & HDR POST-FX ENGINE
   Zero-dependency Three.js r128 compatible AAA rendering pipeline
   ========================================================================= */
(() => {
  'use strict';

  // Deterministic fast PRNG for reproducible ultra-detailed procedural maps
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Smooth 2D value noise + fBm for natural organic puddles, terrain, bark, rocks
  function makeNoise2D(seed) {
    const rng = mulberry32(seed);
    const perm = new Uint8Array(512);
    const vals = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      perm[i] = i;
      vals[i] = rng();
    }
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = perm[i]; perm[i] = perm[j]; perm[j] = tmp;
    }
    for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];

    function sample(x, y, periodX = 256, periodY = 256) {
      const xi0 = ((Math.floor(x) % periodX) + periodX) % periodX;
      const yi0 = ((Math.floor(y) % periodY) + periodY) % periodY;
      const xi1 = (xi0 + 1) % periodX;
      const yi1 = (yi0 + 1) % periodY;
      const xf = x - Math.floor(x);
      const yf = y - Math.floor(y);
      const u = xf * xf * (3 - 2 * xf);
      const v = yf * yf * (3 - 2 * yf);
      const h00 = vals[perm[(perm[xi0 & 255] + (yi0 & 255)) & 255]];
      const h10 = vals[perm[(perm[xi1 & 255] + (yi0 & 255)) & 255]];
      const h01 = vals[perm[(perm[xi0 & 255] + (yi1 & 255)) & 255]];
      const h11 = vals[perm[(perm[xi1 & 255] + (yi1 & 255)) & 255]];
      const nx0 = h00 + (h10 - h00) * u;
      const nx1 = h01 + (h11 - h01) * u;
      return nx0 + (nx1 - nx0) * v;
    }

    function fbm(x, y, octaves = 4, periodX = 256, periodY = 256) {
      let sum = 0, amp = 0.5, freq = 1, norm = 0;
      for (let o = 0; o < octaves; o++) {
        sum += sample(x * freq, y * freq, periodX * freq, periodY * freq) * amp;
        norm += amp;
        amp *= 0.5;
        freq *= 2;
      }
      return sum / norm;
    }
    return { sample, fbm };
  }

  // Convert a grayscale Float32Array heightmap into a tileable tangent-space NormalMap CanvasTexture
  function heightToNormalTexture(heightData, w, h, strength = 2.4, repeatX = 1, repeatY = 1, aniso = 8) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y++) {
      const ym = (y - 1 + h) % h;
      const yp = (y + 1) % h;
      for (let x = 0; x < w; x++) {
        const xm = (x - 1 + w) % w;
        const xp = (x + 1) % w;
        const tl = heightData[ym * w + xm];
        const t  = heightData[ym * w + x];
        const tr = heightData[ym * w + xp];
        const l  = heightData[y * w + xm];
        const r  = heightData[y * w + xp];
        const bl = heightData[yp * w + xm];
        const b  = heightData[yp * w + x];
        const br = heightData[yp * w + xp];

        const dx = (tr + 2 * r + br - tl - 2 * l - bl) * strength;
        const dy = (bl + 2 * b + br - tl - 2 * t - tr) * strength;
        let nx = -dx, ny = -dy, nz = 1.0;
        const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        nx /= len; ny /= len; nz /= len;
        const idx = (y * w + x) * 4;
        d[idx]     = Math.round((nx * 0.5 + 0.5) * 255);
        d[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
        d[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = aniso;
    return tex;
  }

  /* =========================================================================
     1. ULTRA-HIGH-CRAFT PBR TEXTURE SUITES
     ========================================================================= */

  // 1A) Automotive Metallic Flake Clearcoat Normal Map (real GT7/GTA6 paint sparkle!)
  function createMetallicFlakeNormalMap() {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const d = img.data;
    const rng = mulberry32(918273);
    for (let i = 0; i < size * size; i++) {
      const idx = i * 4;
      // Micro-sparkle metallic flakes tilted slightly in tangent space
      const isFlake = rng() > 0.35;
      const nx = isFlake ? (rng() - 0.5) * 0.34 : (rng() - 0.5) * 0.04;
      const ny = isFlake ? (rng() - 0.5) * 0.34 : (rng() - 0.5) * 0.04;
      const nz = Math.sqrt(Math.max(0.01, 1 - nx * nx - ny * ny));
      d[idx]     = Math.round((nx * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 16);
    return tex;
  }

  // 1B) 2x2 Twill Carbon Fiber Albedo + Normal Map
  function createCarbonPBR() {
    const size = 256;
    const c = document.createElement('canvas'); c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    const hData = new Float32Array(size * size);
    const cell = 16;
    ctx.fillStyle = '#0c0e12';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const cx = Math.floor(x / cell);
        const cy = Math.floor(y / cell);
        const lx = (x % cell) / cell;
        const ly = (y % cell) / cell;
        const phase = (cx + cy) % 4;
        const warp = phase < 2;
        const ridge = warp
          ? Math.sin(lx * Math.PI) * (0.6 + 0.4 * Math.sin(ly * Math.PI))
          : Math.sin(ly * Math.PI) * (0.6 + 0.4 * Math.sin(lx * Math.PI));
        hData[y * size + x] = ridge;
        const shade = Math.round(14 + ridge * (warp ? 38 : 26));
        ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const map = new THREE.CanvasTexture(c);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(10, 10);
    map.encoding = THREE.sRGBEncoding;
    const normalMap = heightToNormalTexture(hData, size, size, 1.8, 10, 10, 8);
    return { map, normalMap };
  }

  // 1C) Perforated Alcantara + Leather Stitch Normal + Albedo
  function createAlcantaraPBR() {
    const size = 256;
    const c = document.createElement('canvas'); c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    const rng = mulberry32(4411);
    const hData = new Float32Array(size * size);
    ctx.fillStyle = '#181a20';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const grain = (rng() - 0.5) * 0.25;
        let h = 0.6 + grain;
        const gx = x % 16, gy = y % 16;
        const d2 = (gx - 8) * (gx - 8) + (gy - 8) * (gy - 8);
        if (d2 < 3.5) h = 0.08;
        hData[y * size + x] = h;
        const v = Math.max(8, Math.min(48, Math.round(h * 38)));
        ctx.fillStyle = `rgb(${v},${v + 1},${v + 4})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    // Diamond stitching accent
    ctx.strokeStyle = 'rgba(120, 130, 150, 0.22)';
    ctx.lineWidth = 1.4;
    for (let i = -size; i < size * 2; i += 48) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + size, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i + size, 0); ctx.lineTo(i, size); ctx.stroke();
    }
    const map = new THREE.CanvasTexture(c);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(4, 4);
    map.encoding = THREE.sRGBEncoding;
    const normalMap = heightToNormalTexture(hData, size, size, 1.6, 4, 4, 4);
    return { map, normalMap };
  }

  // 1D) Tire Tread + Sidewall Performance Texture & Normal Map
  function createTirePBR() {
    const w = 256, h = 256;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    const hData = new Float32Array(w * h);
    const rng = mulberry32(7331);
    ctx.fillStyle = '#17191e';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let elev = 0.85 + (rng() - 0.5) * 0.08;
        // 3 deep circumferential rain grooves
        if (Math.abs(x - 84) < 5 || Math.abs(x - 128) < 6 || Math.abs(x - 172) < 5) elev = 0.08;
        // Directional V-sipes
        const chevronL = ((y + Math.floor(x * 0.55)) % 22);
        const chevronR = ((y + Math.floor((w - x) * 0.55)) % 22);
        if ((x < 124 && chevronL < 4) || (x > 132 && chevronR < 4)) elev = Math.min(elev, 0.2);
        hData[y * w + x] = elev;
        const v = Math.round(14 + elev * 20);
        ctx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const map = new THREE.CanvasTexture(c);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(1, 8);
    map.encoding = THREE.sRGBEncoding;
    const normalMap = heightToNormalTexture(hData, w, h, 2.8, 1, 8, 8);
    return { map, normalMap };
  }

  // 1E) Cross-Drilled Carbon-Ceramic Brake Rotor PBR
  function createRotorPBR() {
    const size = 256;
    const c = document.createElement('canvas'); c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    const hData = new Float32Array(size * size);
    const cx = 128, cy = 128;
    const grad = ctx.createRadialGradient(cx, cy, 24, cx, cy, 126);
    grad.addColorStop(0, '#22262e');
    grad.addColorStop(0.32, '#3a404c');
    grad.addColorStop(0.36, '#9ba3b0');
    grad.addColorStop(0.62, '#c5cbd6');
    grad.addColorStop(0.90, '#9fa7b5');
    grad.addColorStop(1.0, '#444a56');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    // Concentric brake pad wear grooves
    ctx.strokeStyle = 'rgba(30,34,42,0.28)';
    for (let r = 48; r < 120; r += 3) {
      ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    }
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = x - cx, dy = y - cy;
        const r = Math.hypot(dx, dy);
        hData[y * size + x] = (r > 44 && r < 120) ? 0.8 + Math.sin(r * 1.4) * 0.08 : 0.45;
      }
    }
    // Swept cooling slots + drilled ventilation holes
    ctx.strokeStyle = '#151820';
    ctx.lineWidth = 3.2;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 50, cy + Math.sin(a) * 50);
      ctx.lineTo(cx + Math.cos(a + 0.34) * 116, cy + Math.sin(a + 0.34) * 116);
      ctx.stroke();
      ctx.fillStyle = '#0c0e13';
      for (let d = 56; d <= 108; d += 13) {
        const hx = cx + Math.cos(a + 0.16) * d;
        const hy = cy + Math.sin(a + 0.16) * d;
        ctx.beginPath(); ctx.arc(hx, hy, 2.7, 0, Math.PI * 2); ctx.fill();
        const ix = Math.round(hx), iy = Math.round(hy);
        for (let oy = -3; oy <= 3; oy++) {
          for (let ox = -3; ox <= 3; ox++) {
            const px = ix + ox, py = iy + oy;
            if (px >= 0 && px < size && py >= 0 && py < size && ox * ox + oy * oy <= 9) {
              hData[py * size + px] = 0.05;
            }
          }
        }
      }
    }
    const map = new THREE.CanvasTexture(c);
    map.encoding = THREE.sRGBEncoding;
    const normalMap = heightToNormalTexture(hData, size, size, 2.2, 1, 1, 4);
    return { map, normalMap };
  }

  // 1F) ULTRA-REALISTIC WET-AFTER-RAIN ASPHALT ROAD PBR SUITE (1024x1024 Albedo + Normal + Puddle Roughness)
  function createWetAsphaltSuite(aniso = 12) {
    const W = 1024, H = 1024;
    const albedoC = document.createElement('canvas'); albedoC.width = W; albedoC.height = H;
    const actx = albedoC.getContext('2d');
    const roughC = document.createElement('canvas'); roughC.width = W; roughC.height = H;
    const rctx = roughC.getContext('2d');

    const aImg = actx.createImageData(W, H);
    const rImg = rctx.createImageData(W, H);
    const aD = aImg.data;
    const rD = rImg.data;
    const hData = new Float32Array(W * H);

    const macroNoise = makeNoise2D(102938);
    const puddleNoise = makeNoise2D(556677);
    const rng = mulberry32(884422);

    for (let y = 0; y < H; y++) {
      const vNorm = y / H;
      for (let x = 0; x < W; x++) {
        const uNorm = x / W;
        // Tire-track ruts along left & right lanes
        const laneDist1 = Math.abs(uNorm - 0.28);
        const laneDist2 = Math.abs(uNorm - 0.72);
        const tireWear = Math.exp(-laneDist1 * laneDist1 * 110) + Math.exp(-laneDist2 * laneDist2 * 110);
        const shoulderWear = Math.max(0, 1.0 - Math.min(uNorm, 1.0 - uNorm) * 14);

        const macro = macroNoise.fbm(uNorm * 8, vNorm * 8, 4, 8, 8);
        const micro = (rng() - 0.5) * 0.34;
        const finePebble = (rng() > 0.86 ? 0.24 : 0) - (rng() > 0.86 ? 0.18 : 0);

        // Realistic rain puddles clustered organically in wheel ruts & shoulders
        const pVal = puddleNoise.fbm(uNorm * 5, vNorm * 5, 4, 5, 5) + tireWear * 0.14 + shoulderWear * 0.08;
        const puddleMask = Math.max(0, Math.min(1, (pVal - 0.56) * 5.2));

        // Base asphalt value (wet puddles darken asphalt significantly — physically accurate!)
        let base = 36 + macro * 22 + micro * 18 + finePebble * 22;
        base -= tireWear * 7;
        base *= (1.0 - puddleMask * 0.44);
        base = Math.max(10, Math.min(92, base));

        const idx = (y * W + x) * 4;
        aD[idx]     = Math.round(base * 0.96);
        aD[idx + 1] = Math.round(base * 1.00);
        aD[idx + 2] = Math.round(base * 1.08);
        aD[idx + 3] = 255;

        // Roughness: coarse damp asphalt (~0.76), smooth tire track (~0.46), mirror puddle (~0.05!)
        let rough = 0.78 - tireWear * 0.22 + (macro - 0.5) * 0.14 + micro * 0.12;
        rough = rough * (1.0 - puddleMask) + 0.045 * puddleMask;
        const rv = Math.max(10, Math.min(245, Math.round(rough * 255)));
        rD[idx] = rD[idx + 1] = rD[idx + 2] = rv;
        rD[idx + 3] = 255;

        // Height for normal map: puddles flatten micro-bumps cleanly to mirror surface
        const bump = (macro * 0.35 + (micro + 0.5) * 0.45 + finePebble * 0.35) * (1.0 - puddleMask * 0.92);
        hData[y * W + x] = bump;
      }
    }
    actx.putImageData(aImg, 0, 0);
    rctx.putImageData(rImg, 0, 0);

    // Tar-sealed realistic road cracks (glossy black tar lines!)
    actx.strokeStyle = 'rgba(11, 13, 18, 0.78)';
    rctx.strokeStyle = 'rgb(42, 42, 42)';
    for (let k = 0; k < 14; k++) {
      let cx = rng() * W, cy = rng() * H;
      actx.lineWidth = 1.6 + rng() * 1.8;
      rctx.lineWidth = actx.lineWidth + 1.2;
      actx.beginPath(); actx.moveTo(cx, cy);
      rctx.beginPath(); rctx.moveTo(cx, cy);
      for (let s = 0; s < 14; s++) {
        cx += (rng() - 0.5) * 58;
        cy += (rng() - 0.2) * 54;
        actx.lineTo(cx, cy);
        rctx.lineTo(cx, cy);
      }
      actx.stroke();
      rctx.stroke();
    }

    // Crisp weathered shoulder edge lines (double-coated reflective highway paint)
    function drawWeatheredLine(x, y, w, h, color) {
      actx.fillStyle = color;
      actx.fillRect(x, y, w, h);
      // Slight tire scuffing wear over paint
      for (let i = 0; i < 45; i++) {
        actx.fillStyle = 'rgba(20, 24, 32, 0.24)';
        actx.fillRect(x + rng() * w, y + rng() * h, 2 + rng() * 4, 2 + rng() * 8);
      }
      rctx.fillStyle = 'rgba(130, 130, 130, 0.75)';
      rctx.fillRect(x, y, w, h);
    }

    drawWeatheredLine(28, 0, 18, H, '#E8EEF5');
    drawWeatheredLine(W - 46, 0, 18, H, '#E8EEF5');
    // Subtle inner shoulder safety rumble strip texture
    for (let y = 0; y < H; y += 24) {
      actx.fillStyle = 'rgba(10, 12, 16, 0.45)';
      actx.fillRect(10, y, 14, 10);
      actx.fillRect(W - 24, y, 14, 10);
    }
    // Double dashed amber highway center line (GTA Vice City / California highway style!)
    for (let y = 24; y < H; y += 128) {
      drawWeatheredLine(W * 0.5 - 14, y, 10, 68, '#F7B731');
      drawWeatheredLine(W * 0.5 + 4, y, 10, 68, '#F7B731');
    }
    // Subtle secondary lane divider dashes
    for (let y = 40; y < H; y += 160) {
      drawWeatheredLine(W * 0.26, y, 6, 56, 'rgba(220, 232, 246, 0.45)');
      drawWeatheredLine(W * 0.74 - 6, y, 6, 56, 'rgba(220, 232, 246, 0.45)');
    }

    const map = new THREE.CanvasTexture(albedoC);
    map.wrapS = THREE.ClampToEdgeWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = aniso;
    map.encoding = THREE.sRGBEncoding;

    const roughnessMap = new THREE.CanvasTexture(roughC);
    roughnessMap.wrapS = THREE.ClampToEdgeWrapping;
    roughnessMap.wrapT = THREE.RepeatWrapping;
    roughnessMap.anisotropy = aniso;

    const normalMap = heightToNormalTexture(hData, W, H, 2.2, 1, 1, aniso);
    normalMap.wrapS = THREE.ClampToEdgeWrapping;
    normalMap.wrapT = THREE.RepeatWrapping;

    return { map, roughnessMap, normalMap };
  }

  // 1F-2) GTA6-GRADE PHOTOREALISTIC TACTICAL ASPHALT SUITE (1024x1024 Matte Coarse Aggregate + Real Sobel Normal + Roughness!)
  function createTacticalAsphaltSuite(aniso = 16) {
    const W = 1024, H = 1024;
    const albedoC = document.createElement('canvas'); albedoC.width = W; albedoC.height = H;
    const actx = albedoC.getContext('2d');
    const roughC = document.createElement('canvas'); roughC.width = W; roughC.height = H;
    const rctx = roughC.getContext('2d');

    const aImg = actx.createImageData(W, H);
    const rImg = rctx.createImageData(W, H);
    const aD = aImg.data, rD = rImg.data;
    const hData = new Float32Array(W * H);

    const macroN = makeNoise2D(91827);
    const midN   = makeNoise2D(44719);
    const rng    = mulberry32(66109);

    for (let y = 0; y < H; y++) {
      const v = y / H;
      for (let x = 0; x < W; x++) {
        const u = x / W;
        const mac = macroN.fbm(u * 5, v * 5, 4, 5, 5);
        const mid = midN.fbm(u * 16, v * 16, 3, 16, 16);
        const grain = (rng() - 0.5) * 0.42;
        // Real crushed-stone aggregate flecks (light granite pebbles + dark basalt chips!)
        const chipR = rng();
        const pebble = chipR > 0.89 ? (0.30 + rng() * 0.22) : (chipR < 0.14 ? -0.22 : 0.0);

        // Authentic weathered dry asphalt tone (warm-cool charcoal stone, NOT flat dark plastic!)
        const lum = Math.max(28, Math.min(128, 62 + (mac - 0.5) * 28 + (mid - 0.5) * 18 + grain * 18 + pebble * 42));
        const warmShift = (chipR > 0.93) ? 6 : 0;
        const idx = (y * W + x) * 4;
        aD[idx]     = Math.min(255, Math.round(lum * 1.01 + warmShift));
        aD[idx + 1] = Math.min(255, Math.round(lum * 1.00 + warmShift * 0.6));
        aD[idx + 2] = Math.min(255, Math.round(lum * 0.98));
        aD[idx + 3] = 255;

        // True Matte Stone Roughness (0.80 .. 0.96 -> ZERO fake glossy plastic sheen!)
        const rough = Math.max(0.76, Math.min(0.97, 0.88 + (mid - 0.5) * 0.12 - pebble * 0.08 + grain * 0.06));
        const rv = Math.round(rough * 255);
        rD[idx] = rD[idx + 1] = rD[idx + 2] = rv;
        rD[idx + 3] = 255;

        hData[y * W + x] = Math.max(0, Math.min(1, 0.5 + (mid - 0.5) * 0.35 + grain * 0.35 + pebble * 0.55));
      }
    }
    actx.putImageData(aImg, 0, 0);
    rctx.putImageData(rImg, 0, 0);

    // Subtle weathered concrete/asphalt expansion seams & organic jagged hairline cracks
    actx.strokeStyle = 'rgba(22, 24, 28, 0.68)';
    rctx.strokeStyle = 'rgb(165, 165, 165)';
    for (let k = 0; k < 22; k++) {
      let cx = rng() * W, cy = rng() * H;
      actx.lineWidth = 1.0 + rng() * 1.6;
      rctx.lineWidth = actx.lineWidth + 1.0;
      actx.beginPath(); actx.moveTo(cx, cy);
      rctx.beginPath(); rctx.moveTo(cx, cy);
      for (let s = 0; s < 16; s++) {
        cx += (rng() - 0.5) * 44;
        cy += (rng() - 0.5) * 44;
        actx.lineTo(cx, cy); rctx.lineTo(cx, cy);
      }
      actx.stroke(); rctx.stroke();
    }
    // Subtle sun-faded dusty aggregate patches & oil drips
    for (let i = 0; i < 38; i++) {
      const px = rng() * W, py = rng() * H, pr = 18 + rng() * 64;
      const g = actx.createRadialGradient(px, py, 2, px, py, pr);
      const isOil = rng() < 0.25;
      g.addColorStop(0, isOil ? 'rgba(18,20,24,0.34)' : 'rgba(128,124,118,0.16)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      actx.fillStyle = g;
      actx.beginPath(); actx.arc(px, py, pr, 0, Math.PI * 2); actx.fill();
    }

    const map = new THREE.CanvasTexture(albedoC);
    map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = aniso; map.encoding = THREE.sRGBEncoding;
    const roughnessMap = new THREE.CanvasTexture(roughC);
    roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping; roughnessMap.anisotropy = aniso;
    const normalMap = heightToNormalTexture(hData, W, H, 3.4, 1, 1, aniso);
    normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
    return { map, roughnessMap, normalMap };
  }

  // 1F-3) ULTRA-DETAILED ARCHITECTURAL BOARD-FORMED CONCRETE PBR SUITE (512x512 Albedo + Normal + Roughness)
  function createBoardConcreteSuite(aniso = 16) {
    const W = 512, H = 512;
    const ac = document.createElement('canvas'); ac.width = W; ac.height = H;
    const actx = ac.getContext('2d');
    const rc = document.createElement('canvas'); rc.width = W; rc.height = H;
    const rctx = rc.getContext('2d');
    const hData = new Float32Array(W * H);
    const n1 = makeNoise2D(51923);
    const rng = mulberry32(81234);

    const aImg = actx.createImageData(W, H), rImg = rctx.createImageData(W, H);
    for (let y = 0; y < H; y++) {
      const boardBand = Math.floor(y / 64);
      const boardShade = ((boardBand * 37) % 11) - 5;
      const isSeam = (y % 64) < 3;
      for (let x = 0; x < W; x++) {
        const f = n1.fbm((x / W) * 6, (y / H) * 6, 4, 6, 6);
        const pit = rng() < 0.04 ? -0.28 : (rng() - 0.5) * 0.16;
        const dirtBottom = Math.pow(y / H, 2.2) * 28;
        let lum = 148 + boardShade + (f - 0.5) * 34 + pit * 36 - dirtBottom;
        if (isSeam) lum -= 28;
        lum = Math.max(42, Math.min(205, lum));
        const idx = (y * W + x) * 4;
        aImg.data[idx]     = Math.round(lum * 1.01);
        aImg.data[idx + 1] = Math.round(lum * 0.99);
        aImg.data[idx + 2] = Math.round(lum * 0.95);
        aImg.data[idx + 3] = 255;
        const rv = Math.round(Math.max(0.78, Math.min(0.98, 0.89 + (f - 0.5) * 0.12 - pit * 0.1)) * 255);
        rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv; rImg.data[idx + 3] = 255;
        hData[y * W + x] = isSeam ? 0.15 : Math.max(0, Math.min(1, 0.55 + (f - 0.5) * 0.3 + pit * 0.6));
      }
    }
    actx.putImageData(aImg, 0, 0);
    rctx.putImageData(rImg, 0, 0);
    // Cast tie-rod holes + rust rain runoff streaks
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const hx = 64 + c * 128, hy = 32 + r * 128;
        actx.fillStyle = '#36393e'; actx.beginPath(); actx.arc(hx, hy, 5.5, 0, Math.PI * 2); actx.fill();
        const sg = actx.createLinearGradient(hx, hy, hx, hy + 72);
        sg.addColorStop(0, 'rgba(92, 58, 36, 0.36)'); sg.addColorStop(1, 'rgba(92, 58, 36, 0)');
        actx.fillStyle = sg; actx.fillRect(hx - 4, hy + 4, 8, 72);
      }
    }
    const map = new THREE.CanvasTexture(ac); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = aniso; map.encoding = THREE.sRGBEncoding;
    const roughnessMap = new THREE.CanvasTexture(rc); roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping; roughnessMap.anisotropy = aniso;
    const normalMap = heightToNormalTexture(hData, W, H, 2.8, 1, 1, aniso);
    return { map, roughnessMap, normalMap };
  }

  // 1F-4) TRUE CORRUGATED STEEL SHIPPING CONTAINER PBR SUITE (512x512 Albedo + Real Corrugation Normal + Roughness!)
  function createCorrugatedSteelSuite(baseHex, rustHex, code, aniso = 16) {
    const W = 512, H = 512;
    const ac = document.createElement('canvas'); ac.width = W; ac.height = H;
    const actx = ac.getContext('2d');
    const rc = document.createElement('canvas'); rc.width = W; rc.height = H;
    const rctx = rc.getContext('2d');
    const hData = new Float32Array(W * H);
    const rng = mulberry32((code.charCodeAt(0) * 997) + 12345);

    actx.fillStyle = baseHex; actx.fillRect(0, 0, W, H);
    rctx.fillStyle = '#9e9e9e'; rctx.fillRect(0, 0, W, H);
    // Real trapezoidal corrugated steel ribs!
    for (let x = 0; x < W; x++) {
      const phase = (x % 24) / 24;
      const rib = phase < 0.35 ? 1.0 : (phase < 0.5 ? 1.0 - (phase - 0.35) / 0.15 : (phase < 0.85 ? 0.0 : (phase - 0.85) / 0.15));
      for (let y = 0; y < H; y++) {
        const edgeFrame = (y < 28 || y > H - 28 || x < 18 || x > W - 18);
        hData[y * W + x] = edgeFrame ? 0.92 : (0.18 + rib * 0.72);
      }
      if (rib < 0.25) { actx.fillStyle = 'rgba(0,0,0,0.22)'; actx.fillRect(x, 28, 1, H - 56); }
      else if (rib > 0.85) { actx.fillStyle = 'rgba(255,255,255,0.08)'; actx.fillRect(x, 28, 1, H - 56); }
    }
    // Weathered rust chips, edge scrapes & rain grime
    for (let i = 0; i < 220; i++) {
      const rx = rng() * W, ry = rng() * H, rw = 4 + rng() * 26, rh = 3 + rng() * 14;
      actx.fillStyle = rng() < 0.55 ? rustHex : 'rgba(18, 20, 24, 0.28)';
      actx.globalAlpha = 0.22 + rng() * 0.35;
      actx.fillRect(rx, ry, rw, rh);
      rctx.fillStyle = '#e5e5e5'; rctx.globalAlpha = 0.55; rctx.fillRect(rx, ry, rw, rh);
    }
    actx.globalAlpha = 1; rctx.globalAlpha = 1;
    // Heavy steel structural perimeter beams + industrial stencil
    actx.strokeStyle = 'rgba(12, 16, 22, 0.75)'; actx.lineWidth = 22; actx.strokeRect(11, 11, W - 22, H - 22);
    actx.fillStyle = 'rgba(241, 245, 249, 0.72)'; actx.font = 'bold 42px monospace'; actx.fillText(code, 42, 108);
    actx.font = 'bold 20px monospace'; actx.fillText('MAX GROSS 30,480 KG', 42, 142);

    const map = new THREE.CanvasTexture(ac); map.anisotropy = aniso; map.encoding = THREE.sRGBEncoding;
    const roughnessMap = new THREE.CanvasTexture(rc); roughnessMap.anisotropy = aniso;
    const normalMap = heightToNormalTexture(hData, W, H, 4.2, 1, 1, aniso);
    return { map, roughnessMap, normalMap };
  }

  // 1G) 10 REALISTIC ARCHITECTURAL FACADE SUITES (Limestone, Brick, Art-Deco Stucco, Curtain-Wall Glass, Miami Condos — ZERO cheap neon stripes!)
  function createBuildingFacadeSuites(aniso = 8) {
    const styles = [
      // 0: Reflective Silver-Blue Curtain-Wall Corporate Glass
      { base: '#34465c', mullion: '#1c2633', glassTint: '#4f7396', warm: '#ffe0a3', cool: '#d9ecff', cols: 7, rows: 20, style: 'glass' },
      // 1: Miami Art-Deco Coral & Cream Stucco Hotel
      { base: '#d9b59c', mullion: '#b58d73', glassTint: '#364d63', warm: '#ffd591', cool: '#fff2d6', cols: 5, rows: 14, style: 'deco' },
      // 2: Modern White Miami Beach Luxury Condo (glass balconies + warm concrete)
      { base: '#cfd6df', mullion: '#8e99a8', glassTint: '#2c4c6b', warm: '#ffe2ad', cool: '#e0f2fe', cols: 6, rows: 18, style: 'balcony' },
      // 3: Historic Red Brick Loft & Warehouse
      { base: '#7d3c30', mullion: '#47221b', glassTint: '#283645', warm: '#ffca7a', cool: '#ffe4b5', cols: 5, rows: 12, style: 'brick' },
      // 4: Sunlit Warm Beige Limestone Financial Tower
      { base: '#a69882', mullion: '#6e6354', glassTint: '#2b4054', warm: '#ffe4a8', cool: '#d8e8f8', cols: 6, rows: 18, style: 'stone' },
      // 5: Teal-Emerald Coastal Curtain-Wall Tower
      { base: '#284a54', mullion: '#162b33', glassTint: '#3c7a89', warm: '#ffe4ad', cool: '#c7f0ff', cols: 8, rows: 22, style: 'glass' },
      // 6: Terracotta Mediterranean Apartment Block
      { base: '#b87654', mullion: '#7d4d34', glassTint: '#2e3f52', warm: '#ffd082', cool: '#ffebd0', cols: 5, rows: 13, style: 'balcony' },
      // 7: Weathered Brutalist Urban Concrete Office
      { base: '#6f7782', mullion: '#444b54', glassTint: '#243447', warm: '#ffdca0', cool: '#dce8f5', cols: 7, rows: 16, style: 'stone' },
      // 8: Champagne Bronze Luxury High-Rise
      { base: '#6e5f4b', mullion: '#3d3428', glassTint: '#594b36', warm: '#ffe3a8', cool: '#fff0cc', cols: 6, rows: 20, style: 'glass' },
      // 9: Industrial Port Steel & Concrete Warehouse
      { base: '#505c69', mullion: '#2c343d', glassTint: '#253340', warm: '#ffcb77', cool: '#dbeafe', cols: 4, rows: 10, style: 'brick' }
    ];

    return styles.map((st, idx) => {
      const W = 512, H = 1024;
      const ac = document.createElement('canvas'); ac.width = W; ac.height = H;
      const actx = ac.getContext('2d');
      const ec = document.createElement('canvas'); ec.width = W; ec.height = H;
      const ectx = ec.getContext('2d');
      const rc = document.createElement('canvas'); rc.width = W; rc.height = H;
      const rctx = rc.getContext('2d');
      const rng = mulberry32(4100 + idx * 777);

      actx.fillStyle = st.base;
      actx.fillRect(0, 0, W, H);
      ectx.fillStyle = '#000000';
      ectx.fillRect(0, 0, W, H);
      rctx.fillStyle = st.style === 'glass' ? '#585858' : '#d2d2d2';
      rctx.fillRect(0, 0, W, H);

      // Authentic material surface weathering (brick mortar courses, limestone blocks, concrete stains)
      if (st.style === 'brick') {
        actx.fillStyle = 'rgba(0,0,0,0.14)';
        for (let y = 0; y < H; y += 10) actx.fillRect(0, y, W, 1.5);
        for (let i = 0; i < 650; i++) {
          actx.fillStyle = rng() > 0.5 ? 'rgba(255,215,180,0.06)' : 'rgba(20,8,4,0.12)';
          actx.fillRect(rng() * W, rng() * H, 18 + rng() * 14, 8);
        }
      } else {
        for (let i = 0; i < 420; i++) {
          actx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.06)';
          actx.fillRect(rng() * W, rng() * H, 24 + rng() * 48, 12 + rng() * 24);
        }
      }

      const padX = st.style === 'glass' ? 8 : 16;
      const padY = st.style === 'glass' ? 10 : 14;
      const winW = (W - padX * (st.cols + 1)) / st.cols;
      const winH = (H - padY * (st.rows + 1)) / st.rows;

      // Vertical architectural pilasters
      for (let col = 0; col <= st.cols; col++) {
        const px = col * (winW + padX);
        actx.fillStyle = st.mullion;
        actx.fillRect(px, 0, padX, H);
      }

      for (let r = 0; r < st.rows; r++) {
        const floorLitBias = rng();
        const isMechFloor = (r === Math.floor(st.rows * 0.48) && st.rows >= 16);
        const isLobby = (r >= st.rows - 2);
        const y = padY + r * (winH + padY);

        // Floor spandrel / balcony concrete slab overhang shadow
        actx.fillStyle = st.mullion;
        actx.fillRect(0, y - padY, W, padY);
        if (st.style === 'balcony') {
          actx.fillStyle = 'rgba(255,255,255,0.22)';
          actx.fillRect(0, y - padY, W, 4);
          actx.fillStyle = 'rgba(0,0,0,0.28)';
          actx.fillRect(0, y, W, 6);
        }

        for (let col = 0; col < st.cols; col++) {
          const x = padX + col * (winW + padX);
          rctx.fillStyle = '#1a1a1a'; // Glossy architectural window glass
          rctx.fillRect(x, y, winW, winH);

          if (isMechFloor && !isLobby) {
            actx.fillStyle = '#1b222c';
            actx.fillRect(x, y, winW, winH);
            actx.fillStyle = '#333d4d';
            for (let ly = y + 4; ly < y + winH - 2; ly += 6) actx.fillRect(x + 2, ly, winW - 4, 2);
            continue;
          }

          // Natural realistic occupancy (warm apartment lights & office interiors — NOT neon rave!)
          const litChance = isLobby ? 0.85 : (floorLitBias > 0.45 ? 0.48 : 0.16);
          const isLit = rng() < litChance;
          if (isLit) {
            const cTop = (rng() < 0.72 || isLobby) ? st.warm : st.cool;
            const g = ectx.createLinearGradient(x, y, x, y + winH);
            g.addColorStop(0.0, cTop);
            g.addColorStop(0.55, cTop);
            g.addColorStop(1.0, '#3a2d24');
            ectx.fillStyle = g;
            ectx.fillRect(x + 2, y + 2, winW - 4, winH - 4);
            // Daytime/sunset albedo shows realistic reflective glass tinted slightly warm inside
            const ag = actx.createLinearGradient(x, y, x, y + winH);
            ag.addColorStop(0, st.glassTint);
            ag.addColorStop(1, '#263445');
            actx.fillStyle = ag;
            actx.fillRect(x + 1, y + 1, winW - 2, winH - 2);

            if (rng() < 0.40 && !isLobby) {
              const blindH = winH * (0.25 + rng() * 0.45);
              ectx.fillStyle = 'rgba(12, 16, 22, 0.75)';
              ectx.fillRect(x + 2, y + 2, winW - 4, blindH);
            }
          } else {
            // Sky-reflecting realistic architectural glass pane
            const g = actx.createLinearGradient(x, y, x, y + winH);
            g.addColorStop(0, st.glassTint);
            g.addColorStop(0.5, '#1b2838');
            g.addColorStop(1, '#2c3d52');
            actx.fillStyle = g;
            actx.fillRect(x + 1, y + 1, winW - 2, winH - 2);
          }

          // Window frame mullions & balcony glass railing
          actx.fillStyle = st.mullion;
          actx.fillRect(x + winW * 0.5 - 1, y, 2, winH);
          ectx.fillStyle = '#000000';
          ectx.fillRect(x + winW * 0.5 - 1, y, 2, winH);
          if (st.style === 'balcony' && !isLobby) {
            actx.fillStyle = 'rgba(180, 210, 235, 0.35)';
            actx.fillRect(x, y + winH * 0.62, winW, winH * 0.38);
          }
        }
      }

      // Ground-floor architectural stone cornice & warm retail entrance trim
      actx.fillStyle = st.mullion;
      actx.fillRect(0, H - 14, W, 14);

      const map = new THREE.CanvasTexture(ac);
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.anisotropy = aniso;
      map.encoding = THREE.sRGBEncoding;

      const emissiveMap = new THREE.CanvasTexture(ec);
      emissiveMap.wrapS = emissiveMap.wrapT = THREE.RepeatWrapping;
      emissiveMap.anisotropy = aniso;
      emissiveMap.encoding = THREE.sRGBEncoding;

      const roughnessMap = new THREE.CanvasTexture(rc);
      roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
      roughnessMap.anisotropy = aniso;

      return { map, emissiveMap, roughnessMap };
    });
  }

  // 1H) Organic Non-Grid Urban Ground Micro-Detail Texture + Normal Map (ZERO square tile grid!)
  function createPhotorealGroundSuite(isDark, themeType, aniso = 8) {
    const W = 512, H = 512;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(W, H);
    const d = img.data;
    const hData = new Float32Array(W * H);
    const n1 = makeNoise2D(2026);
    const rng = mulberry32(3031);

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const u = x / W, v = y / H;
        const f = n1.fbm(u * 6, v * 6, 4, 6, 6);
        const micro = (rng() - 0.5) * 0.22;
        // Neutral organic micro-aggregate base (biome colors & large-scale anti-tiling come from World-Space Shader!)
        const base = 152 + (f - 0.5) * 48 + micro * 34;
        const idx = (y * W + x) * 4;
        d[idx]     = Math.max(40, Math.min(245, Math.round(base * 0.99)));
        d[idx + 1] = Math.max(40, Math.min(245, Math.round(base * 1.00)));
        d[idx + 2] = Math.max(40, Math.min(245, Math.round(base * 0.98)));
        d[idx + 3] = 255;
        hData[y * W + x] = f * 0.65 + (micro + 0.5) * 0.35;
      }
    }
    ctx.putImageData(img, 0, 0);
    const map = new THREE.CanvasTexture(c);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(64, 64);
    map.anisotropy = aniso;
    map.encoding = THREE.sRGBEncoding;

    const normalMap = heightToNormalTexture(hData, W, H, 1.9, 64, 64, aniso);
    return { map, normalMap };
  }

  // World-Space Anti-Tiling Multi-Biome City Ground Shader (Beach Sand + Central Park Grass + Port Concrete + Urban Blocks!)
  function enhanceCityGroundMaterial(groundMat) {
    const uniforms = {
      uTimeOfDay: { value: 1.0 } // 0 = Night, 1 = Golden Sunset, 2 = Bright Day
    };
    groundMat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGroundWorld;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGroundWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');

      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', /* glsl */`
          #include <common>
          uniform float uTimeOfDay;
          varying vec3 vGroundWorld;
          float gHash(vec2 p) {
            p = fract(p * vec2(127.1, 311.7));
            p += dot(p, p + 34.5);
            return fract(p.x * p.y);
          }
          float gNoise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(gHash(i), gHash(i + vec2(1.0, 0.0)), f.x),
              mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), f.x),
              f.y
            );
          }
          float gFbm(vec2 p) {
            float v = 0.0; float a = 0.5;
            for (int i = 0; i < 4; i++) {
              v += a * gNoise(p);
              p = p * 2.07 + vec2(19.3, 7.7);
              a *= 0.5;
            }
            return v;
          }
        `)
        .replace('#include <map_fragment>', /* glsl */`
          #include <map_fragment>
          {
            vec2 wp = vGroundWorld.xz;
            float nMacro = gFbm(wp * 0.0028);
            float nMid   = gFbm(wp * 0.014 + vec2(4.2, 9.1));
            float nFine  = gNoise(wp * 0.075);

            // Real geographic GTA 6 Vice City ground biomes in linear PBR space (ZERO repeating grid!)
            // 1) Urban weathered concrete / asphalt district base
            vec3 urbanBase = mix(vec3(0.14, 0.15, 0.16), vec3(0.27, 0.26, 0.24), nMacro);
            urbanBase = mix(urbanBase, vec3(0.10, 0.11, 0.12), smoothstep(0.45, 0.72, nMid));

            // 2) Golden Miami Beach Sand along Ocean Drive east coast (x > 740)
            float beachMask = smoothstep(715.0, 865.0, wp.x + (nMacro - 0.5) * 140.0) * smoothstep(-620.0, -340.0, wp.z) * smoothstep(660.0, 440.0, wp.z);
            vec3 sandCol = mix(vec3(0.50, 0.38, 0.20), vec3(0.66, 0.52, 0.29), nMid);

            // 3) Lush Tropical City Park Grass & Winding Walking Paths in Central Park & Sunset Hills
            float parkDist = length(wp - vec2(140.0, 40.0));
            float parkMask = smoothstep(430.0, 210.0, parkDist + (nMacro - 0.5) * 150.0);
            float hillsMask = smoothstep(320.0, 140.0, length(wp - vec2(-290.0, 290.0)) + (nMacro - 0.5) * 110.0);
            float grassMask = clamp(max(parkMask, hillsMask) + smoothstep(0.68, 0.84, nMacro) * 0.45, 0.0, 1.0) * (1.0 - beachMask);
            vec3 grassCol = mix(vec3(0.06, 0.18, 0.04), vec3(0.14, 0.30, 0.07), nMid);
            float trailMask = smoothstep(0.0, 0.065, abs(nMacro - 0.52) + abs(nMid - 0.5) * 0.18);
            grassCol = mix(vec3(0.32, 0.26, 0.18), grassCol, trailMask);

            // 4) Industrial Port Vice concrete & oil-stained dock apron (x < -590)
            float portMask = smoothstep(-540.0, -720.0, wp.x + (nMacro - 0.5) * 110.0);
            vec3 portCol = mix(vec3(0.18, 0.19, 0.20), vec3(0.11, 0.12, 0.13), smoothstep(0.35, 0.72, nMid));

            vec3 biome = mix(urbanBase, portCol, portMask);
            biome = mix(biome, grassCol, grassMask);
            biome = mix(biome, sandCol, beachMask);

            // Preserve crisp close-up aggregate grain from the non-grid micro texture without darkening biomes
            float microGrain = clamp(dot(diffuseColor.rgb, vec3(0.333)) * 2.85, 0.72, 1.28);
            biome *= microGrain * (0.90 + nFine * 0.20);
            float dayLit = mix(0.50, 1.05, clamp(uTimeOfDay * 0.65, 0.0, 1.0));
            diffuseColor.rgb = biome * dayLit;
          }
        `);
    };
    groundMat.customProgramCacheKey = () => 'apex-city-ground-biomes-v1';
    return uniforms;
  }

  // 1I) High-Resolution Cyberpunk / Vice-City LED Billboards
  function createRichBillboards(aniso = 8) {
    const configs = [
      { bg1: '#0b0d1f', bg2: '#ff1e56', accent: '#00f5d4', title: 'VICE APEX', sub: 'MIDNIGHT GRAND PRIX · LIVE 4K', tag: 'CH.01' },
      { bg1: '#071326', bg2: '#00b4d8', accent: '#ffd166', title: 'LEONIDA GT', sub: 'TURBOCHARGED COASTLINE SERIES', tag: 'LIVE' },
      { bg1: '#180828', bg2: '#c026d3', accent: '#38bdf8', title: 'SOLARIS X', sub: 'HYPERCAR ENGINEERING LABS', tag: 'NEW' },
      { bg1: '#1d1007', bg2: '#f97316', accent: '#fef08a', title: 'NITRO 98', sub: 'HIGH-OCTANE SYNTHETIC FUEL', tag: 'PRO' }
    ];
    return configs.map(cfg => {
      const c = document.createElement('canvas'); c.width = 768; c.height = 384;
      const ctx = c.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 768, 384);
      g.addColorStop(0, cfg.bg1);
      g.addColorStop(1, cfg.bg2);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 768, 384);

      // Geometric light streaks
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = cfg.accent;
      ctx.beginPath();
      ctx.moveTo(460, 0); ctx.lineTo(768, 0); ctx.lineTo(768, 384); ctx.lineTo(340, 384);
      ctx.closePath(); ctx.fill();
      ctx.restore();

      // Glowing border frame
      ctx.strokeStyle = cfg.accent;
      ctx.lineWidth = 8;
      ctx.strokeRect(14, 14, 740, 356);

      // Corner badge
      ctx.fillStyle = cfg.accent;
      ctx.fillRect(36, 36, 118, 42);
      ctx.fillStyle = '#08101c';
      ctx.font = '900 24px Orbitron, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cfg.tag, 95, 58);

      // Main headline
      ctx.shadowColor = cfg.accent;
      ctx.shadowBlur = 24;
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 84px Orbitron, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(cfg.title, 384, 186);

      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.font = '700 24px sans-serif';
      ctx.fillText(cfg.sub, 384, 276);

      // LED matrix scanlines
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      for (let y = 0; y < 384; y += 6) ctx.fillRect(0, y, 768, 2);

      const tex = new THREE.CanvasTexture(c);
      tex.anisotropy = aniso;
      tex.encoding = THREE.sRGBEncoding;
      return tex;
    });
  }

  // 1J) Soft Under-Car Contact AO Shadow Texture
  function createContactShadowTexture() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 512);
    // Deep oval core right under chassis + feathered penumbra
    const g = ctx.createRadialGradient(128, 256, 16, 128, 256, 124);
    g.addColorStop(0.0, 'rgba(0, 0, 0, 0.94)');
    g.addColorStop(0.55, 'rgba(0, 0, 0, 0.78)');
    g.addColorStop(0.82, 'rgba(0, 0, 0, 0.28)');
    g.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.save();
    ctx.translate(128, 256);
    ctx.scale(0.92, 1.88);
    ctx.translate(-128, -256);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 512);
    ctx.restore();
    return new THREE.CanvasTexture(c);
  }

  // 1K) Volumetric Light Halo & Light Pool Texture
  function createLightHaloTexture() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 2, 128, 128, 126);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    g.addColorStop(0.18, 'rgba(255, 255, 255, 0.65)');
    g.addColorStop(0.48, 'rgba(255, 255, 255, 0.16)');
    g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  }

  // 1L) Showroom Reflective Epoxy Concrete Floor Texture + Roughness
  function createShowroomFloorPBR() {
    const W = 512, H = 512;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    const rc = document.createElement('canvas'); rc.width = W; rc.height = H;
    const rctx = rc.getContext('2d');
    const n = makeNoise2D(6201);
    const aImg = ctx.createImageData(W, H);
    const rImg = rctx.createImageData(W, H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const f = n.fbm((x / W) * 6, (y / H) * 6, 4, 6, 6);
        const joint = (x % 128 < 2 || y % 128 < 2) ? 0.55 : 1.0;
        const v = Math.round((16 + f * 18) * joint);
        const idx = (y * W + x) * 4;
        aImg.data[idx]     = Math.round(v * 0.92);
        aImg.data[idx + 1] = Math.round(v * 0.98);
        aImg.data[idx + 2] = Math.round(v * 1.15);
        aImg.data[idx + 3] = 255;
        const rv = Math.round(32 + f * 58 + (joint < 1 ? 95 : 0));
        rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = Math.min(255, rv);
        rImg.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(aImg, 0, 0);
    rctx.putImageData(rImg, 0, 0);
    const map = new THREE.CanvasTexture(c);
    map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(8, 8);
    map.encoding = THREE.sRGBEncoding;
    const roughnessMap = new THREE.CanvasTexture(rc);
    roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping; roughnessMap.repeat.set(8, 8);
    return { map, roughnessMap };
  }

  /* =========================================================================
     2. PHOTOREALISTIC MULTI-MODE PMREM ENVIRONMENT MAP GENERATOR
     ========================================================================= */
  function buildPhotorealEnvMap(renderer, mode = 'nightCity') {
    if (!THREE.PMREMGenerator) return null;
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();

      // High-contrast HDR-style equirectangular sky/studio reflection canvas
      const W = 512, H = 256;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const ctx = c.getContext('2d');

      if (mode === 'garage') {
        // Luxury GT7 / GTA6 Photography Studio Softbox Environment
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0.0, '#121a2d');
        g.addColorStop(0.35, '#1d2942');
        g.addColorStop(0.50, '#2a3752');
        g.addColorStop(0.54, '#0c111c');
        g.addColorStop(1.0, '#05070d');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);

        // Long overhead studio LED softboxes (creates razor-sharp curved reflections on car bodywork!)
        const drawSoftbox = (x, y, w, h, col) => {
          ctx.save();
          ctx.shadowColor = col;
          ctx.shadowBlur = 14;
          ctx.fillStyle = col;
          ctx.fillRect(x, y, w, h);
          ctx.restore();
        };
        drawSoftbox(40, 26, 432, 18, '#ffffff');
        drawSoftbox(60, 62, 175, 14, '#e0f2fe');
        drawSoftbox(280, 62, 175, 14, '#fff2db');
        drawSoftbox(20, 108, 120, 12, '#38bdf8');
        drawSoftbox(196, 106, 120, 14, '#ffffff');
        drawSoftbox(372, 108, 120, 12, '#ff8a5b');
      } else if (mode === 'day') {
        // Bright Crisp Tropical Coastal Daylight (Miami / Leonida Afternoon)
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0.0, '#1e5aa8');
        g.addColorStop(0.32, '#4d96e3');
        g.addColorStop(0.49, '#b8dcf5');
        g.addColorStop(0.52, '#d8e9f2');
        g.addColorStop(0.57, '#4c5766');
        g.addColorStop(1.0, '#2a3038');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        const sg = ctx.createRadialGradient(340, 62, 5, 340, 62, 55);
        sg.addColorStop(0, '#ffffff');
        sg.addColorStop(0.3, '#fff9db');
        sg.addColorStop(1, 'rgba(255, 250, 220, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath(); ctx.arc(340, 62, 55, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.fillRect(20, 64, 150, 12);
        ctx.fillRect(210, 76, 190, 14);
      } else if (mode === 'dusk') {
        // GTA 6 Golden-Hour Miami Sunset Environment (Warm amber-peach-blue!)
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0.0, '#1e3568');
        g.addColorStop(0.24, '#565082');
        g.addColorStop(0.41, '#d97862');
        g.addColorStop(0.49, '#ffab5e');
        g.addColorStop(0.52, '#ffe099');
        g.addColorStop(0.56, '#473c3c');
        g.addColorStop(1.0, '#211f24');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);

        // Blazing low golden-hour sun
        const sg = ctx.createRadialGradient(360, 118, 4, 360, 118, 66);
        sg.addColorStop(0, '#ffffff');
        sg.addColorStop(0.24, '#fff2bd');
        sg.addColorStop(0.55, 'rgba(255, 160, 82, 0.62)');
        sg.addColorStop(1, 'rgba(255, 110, 80, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath(); ctx.arc(360, 118, 66, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = 'rgba(255, 218, 170, 0.48)';
        ctx.fillRect(20, 74, 180, 10);
        ctx.fillRect(230, 86, 220, 12);
      } else {
        // Realistic Metropolitan Clear Night Environment (Warm sodium/white city glow — NOT Tron!)
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0.0, '#070b14');
        g.addColorStop(0.30, '#111b2e');
        g.addColorStop(0.47, '#222b3d');
        g.addColorStop(0.51, '#3b332f');
        g.addColorStop(0.55, '#14171f');
        g.addColorStop(1.0, '#080a0e');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);

        const mg = ctx.createRadialGradient(370, 68, 4, 370, 68, 48);
        mg.addColorStop(0, '#ffffff');
        mg.addColorStop(0.3, '#dbeafe');
        mg.addColorStop(1, 'rgba(150, 190, 240, 0)');
        ctx.fillStyle = mg;
        ctx.beginPath(); ctx.arc(370, 68, 48, 0, Math.PI * 2); ctx.fill();

        // Natural warm window & streetlamp city horizon reflections
        const cityCols = ['#ffd999', '#ffe8ba', '#ffffff', '#b8d8ff', '#ffbe73'];
        const rng = mulberry32(8088);
        for (let i = 0; i < 48; i++) {
          ctx.fillStyle = cityCols[i % cityCols.length];
          ctx.globalAlpha = 0.35 + rng() * 0.45;
          const bx = rng() * W;
          const bw = 6 + rng() * 24;
          const bh = 6 + rng() * 20;
          ctx.fillRect(bx, 126 - bh, bw, bh);
        }
        ctx.globalAlpha = 1.0;
        ctx.fillStyle = 'rgba(255, 238, 204, 0.58)';
        for (let x = 24; x < W; x += 64) ctx.fillRect(x, 42, 26, 4);
      }

      const equirect = new THREE.CanvasTexture(c);
      equirect.mapping = THREE.EquirectangularReflectionMapping;
      equirect.encoding = THREE.sRGBEncoding;
      const rt = pmrem.fromEquirectangular(equirect);
      equirect.dispose();
      pmrem.dispose();
      return rt;
    } catch (e) {
      return null;
    }
  }

  /* =========================================================================
     3. GLSL ATMOSPHERIC SCATTERING + VOLUMETRIC CLOUDS + MILKY WAY SKY DOME
     ========================================================================= */
  function createPhotorealSkyDome() {
    const uniforms = {
      uTime: { value: 0 },
      uDusk: { value: 1.0 },      // 0 = Night, 1 = Golden Hour Sunset
      uDay: { value: 0.0 },       // 1 = Bright Tropical Daylight
      uIsCity: { value: 1.0 },
      uSunDir: { value: new THREE.Vector3(0.62, 0.19, -0.76).normalize() }
    };

    const mat = new THREE.ShaderMaterial({
      uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: /* glsl */`
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */`
        uniform float uTime;
        uniform float uDusk;
        uniform float uDay;
        uniform float uIsCity;
        uniform vec3 uSunDir;
        varying vec3 vWorldDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float noise2(vec2 p) {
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
          float a = 0.5;
          mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
          for (int i = 0; i < 5; i++) {
            v += a * noise2(p);
            p = rot * p * 2.04 + vec2(13.7, 7.1);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, -0.15, 1.0);
          float horizon = pow(1.0 - clamp(dir.y, 0.0, 1.0), 3.6);
          float lowGlow = pow(1.0 - clamp(dir.y, 0.0, 1.0), 8.5);

          // ---- REALISTIC METRO NIGHT PALETTE (Natural warm city horizon, NO Tron rave) ----
          vec3 nightZenith = vec3(0.015, 0.024, 0.055);
          vec3 nightMid    = vec3(0.042, 0.064, 0.115);
          vec3 nightHoriz  = vec3(0.16, 0.13, 0.14);
          vec3 nightCol = mix(nightZenith, nightMid, smoothstep(0.65, 0.08, h));
          nightCol = mix(nightCol, nightHoriz, horizon * 0.85);
          nightCol += vec3(0.28, 0.19, 0.12) * lowGlow * 0.45;

          // ---- GTA 6 MIAMI GOLDEN-HOUR SUNSET PALETTE ----
          vec3 duskZenith = vec3(0.11, 0.22, 0.48);
          vec3 duskMid    = vec3(0.52, 0.36, 0.54);
          vec3 duskHoriz  = vec3(1.12, 0.56, 0.30);
          vec3 duskCol = mix(duskZenith, duskMid, smoothstep(0.68, 0.16, h));
          duskCol = mix(duskCol, duskHoriz, horizon);

          // ---- BRIGHT TROPICAL DAYLIGHT PALETTE ----
          vec3 dayZenith = vec3(0.12, 0.38, 0.82);
          vec3 dayMid    = vec3(0.36, 0.65, 0.94);
          vec3 dayHoriz  = vec3(0.76, 0.88, 0.96);
          vec3 dayCol = mix(dayZenith, dayMid, smoothstep(0.72, 0.16, h));
          dayCol = mix(dayCol, dayHoriz, horizon);

          vec3 sky = mix(nightCol, duskCol, uDusk);
          sky = mix(sky, dayCol, uDay);

          // ---- SUN / MOON + ATMOSPHERIC MIE SCATTERING CORONA ----
          vec3 daySunDir = normalize(vec3(0.45, 0.62, -0.64));
          vec3 celDir = normalize(mix(mix(vec3(0.52, 0.36, -0.77), uSunDir, uDusk), daySunDir, uDay));
          float mu = max(dot(dir, celDir), 0.0);
          float sunlitAmt = clamp(uDusk + uDay, 0.0, 1.0);
          float mieHalo = pow(mu, mix(22.0, 8.0, sunlitAmt)) * mix(0.28, 0.72, sunlitAmt);
          float tightCorona = pow(mu, mix(180.0, 85.0, sunlitAmt)) * mix(0.80, 1.45, sunlitAmt);
          float disk = smoothstep(mix(0.9986, 0.9978, sunlitAmt), mix(0.9994, 0.9991, sunlitAmt), mu);

          vec3 celTint = mix(mix(vec3(0.80, 0.88, 1.0), vec3(1.0, 0.68, 0.34), uDusk), vec3(1.0, 0.95, 0.82), uDay);
          sky += celTint * mieHalo + mix(vec3(0.92, 0.96, 1.0), vec3(1.0, 0.92, 0.72), sunlitAmt) * tightCorona;
          sky += mix(vec3(1.3, 1.35, 1.45), vec3(2.5, 2.1, 1.4), sunlitAmt) * disk;

          // ---- CRISP TWINKLING STARFIELD (NIGHT ONLY) ----
          float nightVis = clamp(1.0 - uDusk - uDay, 0.0, 1.0) * smoothstep(0.02, 0.28, dir.y);
          if (dir.y > 0.02 && nightVis > 0.02) {
            vec2 sUv = dir.xz / (dir.y + 0.32) * 125.0;
            vec2 sId = floor(sUv);
            vec2 sF = fract(sUv) - 0.5;
            float rnd = hash21(sId);
            if (rnd > 0.965) {
              float dStar = length(sF);
              float twinkle = 0.72 + 0.28 * sin(uTime * (2.2 + rnd * 5.0) + rnd * 90.0);
              float star = smoothstep(0.16, 0.02, dStar) * twinkle * ((rnd - 0.965) / 0.035);
              vec3 starCol = mix(vec3(0.75, 0.88, 1.0), vec3(1.0, 0.90, 0.74), fract(rnd * 31.7));
              sky += starCol * star * 1.35 * nightVis;
            }
          }

          // ---- VOLUMETRIC DRIFTING CUMULUS CLOUDS ----
          if (dir.y > 0.015) {
            vec2 cloudUv = dir.xz / (dir.y + 0.19) * 1.15;
            vec2 wind1 = vec2(uTime * 0.010, uTime * 0.004);
            vec2 wind2 = vec2(-uTime * 0.005, uTime * 0.008);
            float nA = fbm(cloudUv + wind1);
            float nB = fbm(cloudUv * 2.1 + wind2 + vec2(nA * 0.65));
            float density = smoothstep(0.48, 0.80, nA * 0.65 + nB * 0.35);
            float horizonFade = smoothstep(0.015, 0.22, dir.y);
            float cAlpha = density * horizonFade * 0.82;

            float cloudLit = pow(mu, 3.5) * 0.82 + 0.18;
            vec3 cBase = mix(mix(vec3(0.05, 0.06, 0.10), vec3(0.32, 0.24, 0.34), uDusk), vec3(0.68, 0.76, 0.86), uDay);
            vec3 cRim  = mix(mix(vec3(0.26, 0.32, 0.44), vec3(1.38, 0.78, 0.46), uDusk), vec3(1.12, 1.12, 1.10), uDay);
            float edgeGlow = smoothstep(0.85, 0.35, density) * cloudLit;
            vec3 cloudCol = mix(cBase, cRim, clamp(edgeGlow + (1.0 - nB) * 0.38, 0.0, 1.0));
            sky = mix(sky, cloudCol, cAlpha);
          }

          if (dir.y < 0.0) {
            vec3 groundBounce = mix(mix(vec3(0.04, 0.05, 0.07), vec3(0.28, 0.22, 0.22), uDusk), vec3(0.45, 0.56, 0.68), uDay);
            sky = mix(sky, groundBounce, smoothstep(0.0, -0.18, dir.y));
          }

          gl_FragColor = vec4(sky, 1.0);
        }
      `
    });

    const mesh = new THREE.Mesh(new THREE.SphereGeometry(4200, 40, 24), mat);
    mesh.frustumCulled = false;
    return { mesh, uniforms };
  }

  /* =========================================================================
     4. GLSL REAL-TIME ANIMATED WATER / OCEAN / LAKE SHADER
     ========================================================================= */
  function createPhotorealWaterMaterial() {
    const uniforms = {
      uTime: { value: 0 },
      uDusk: { value: 1.0 },
      uDay: { value: 0.0 },
      uIsCity: { value: 1.0 },
      uSunDir: { value: new THREE.Vector3(0.62, 0.19, -0.76).normalize() },
      uFogColor: { value: new THREE.Color(0x6b4f5a) },
      uFogDensity: { value: 0.00022 }
    };

    const mat = new THREE.ShaderMaterial({
      uniforms,
      transparent: false,
      vertexShader: /* glsl */`
        uniform float uTime;
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          // Subtle physical swell
          wp.y += sin(wp.x * 0.045 + uTime * 1.4) * 0.12 + cos(wp.z * 0.055 - uTime * 1.1) * 0.10;
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */`
        uniform float uTime;
        uniform float uDusk;
        uniform float uDay;
        uniform float uIsCity;
        uniform vec3 uSunDir;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        varying vec3 vWorldPos;

        float wave(vec2 p, float t) {
          float w = 0.0;
          w += sin(p.x * 0.18 + t * 1.6 + cos(p.y * 0.12)) * 0.45;
          w += sin(p.y * 0.26 - t * 2.1 + sin(p.x * 0.19)) * 0.35;
          w += sin((p.x + p.y) * 0.42 + t * 2.8) * 0.22;
          w += cos((p.x * 0.72 - p.y * 0.64) - t * 3.4) * 0.14;
          return w;
        }

        void main() {
          vec2 p = vWorldPos.xz;
          float e = 0.35;
          float h0 = wave(p, uTime);
          float hx = wave(p + vec2(e, 0.0), uTime);
          float hz = wave(p + vec2(0.0, e), uTime);
          vec3 N = normalize(vec3((h0 - hx) * 0.26, 1.0, (h0 - hz) * 0.26));

          vec3 V = normalize(cameraPosition - vWorldPos);
          float NdotV = max(dot(N, V), 0.0);
          float fresnel = 0.04 + 0.96 * pow(1.0 - NdotV, 4.2);

          vec3 deepCol = mix(mix(vec3(0.02, 0.05, 0.09), vec3(0.04, 0.15, 0.22), uDusk), vec3(0.04, 0.30, 0.44), uDay);
          vec3 reflCol = mix(mix(vec3(0.09, 0.13, 0.20), vec3(0.86, 0.48, 0.36), uDusk), vec3(0.48, 0.74, 0.96), uDay);
          vec3 col = mix(deepCol, reflCol, fresnel);

          // Realistic golden-hour / sunlight / moonlight glitter path on ocean waves (NO fake neon!)
          vec3 daySunDir = normalize(vec3(0.45, 0.62, -0.64));
          vec3 L = normalize(mix(mix(vec3(0.52, 0.36, -0.77), uSunDir, uDusk), daySunDir, uDay));
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), 160.0);
          float broadSpec = pow(max(dot(N, H), 0.0), 24.0);
          vec3 specTint = mix(mix(vec3(0.80, 0.88, 1.0), vec3(1.0, 0.78, 0.46), uDusk), vec3(1.0, 0.98, 0.90), uDay);
          col += specTint * (spec * 2.4 + broadSpec * 0.42);

          // Exponential squared fog matching Three.js FogExp2
          float dist = length(cameraPosition - vWorldPos);
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
          col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    return { mat, uniforms };
  }

  /* =========================================================================
     5. WET-AFTER-RAIN ASPHALT ROAD SHADER ENHANCEMENT (DYNAMIC REFLECTION BOUNCE)
     ========================================================================= */
  function enhanceWetRoadMaterial(roadMat) {
    const uniforms = {
      uTime: { value: 0 },
      uDusk: { value: 1.0 },
      uDay: { value: 0.0 },
      uIsCity: { value: 1.0 },
      uCarPos: { value: new THREE.Vector3(0, 0, 0) },
      uCarFwd: { value: new THREE.Vector3(0, 0, 1) },
      uBrakeIntensity: { value: 0.4 },
      uBoostColor: { value: new THREE.Color(0x38bdf8) },
      uBoostIntensity: { value: 0.0 }
    };

    roadMat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vApexRoadWorld;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvApexRoadWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');

      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', /* glsl */`
          #include <common>
          uniform float uTime;
          uniform float uDusk;
          uniform float uDay;
          uniform float uIsCity;
          uniform vec3 uCarPos;
          uniform vec3 uCarFwd;
          uniform float uBrakeIntensity;
          uniform vec3 uBoostColor;
          uniform float uBoostIntensity;
          varying vec3 vApexRoadWorld;
          float rHash(vec2 p) {
            p = fract(p * vec2(127.1, 311.7));
            p += dot(p, p + 34.5);
            return fract(p.x * p.y);
          }
          float rNoise(vec2 p) {
            vec2 i = floor(p); vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(rHash(i), rHash(i + vec2(1.0, 0.0)), f.x), mix(rHash(i + vec2(0.0, 1.0)), rHash(i + vec2(1.0, 1.0)), f.x), f.y);
          }
        `)
        .replace('#include <map_fragment>', /* glsl */`
          #include <map_fragment>
          {
            // World-space anti-tiling asphalt variation (tar repairs, sun-bleached patches, damp dark oil streaks!)
            float wMac = rNoise(vApexRoadWorld.xz * 0.018);
            float wMid = rNoise(vApexRoadWorld.xz * 0.065 + vec2(7.3, 3.1));
            float patchTone = 0.78 + wMac * 0.34 + (wMid - 0.5) * 0.16;
            // Occasional dark fresh-asphalt repair patches so no two road segments repeat!
            float repairPatch = smoothstep(0.74, 0.80, rNoise(vApexRoadWorld.xz * 0.032 + vec2(14.0, 22.0)));
            diffuseColor.rgb *= mix(patchTone, 0.62, repairPatch * 0.55);
          }
        `)
        .replace('#include <tonemapping_fragment>', /* glsl */`
          {
            // World-space non-repeating organic rain puddle mask combined with base micro-roughness!
            float worldPuddle = smoothstep(0.56, 0.78, rNoise(vApexRoadWorld.xz * 0.025) * 0.65 + rNoise(vApexRoadWorld.xz * 0.09) * 0.35);
            float wetness = clamp((0.55 - roughnessFactor) * 1.4 * worldPuddle + worldPuddle * 0.55, 0.0, 1.0);
            vec3 viewDirW = normalize(cameraPosition - vApexRoadWorld);
            float grazing = pow(1.0 - clamp(viewDirW.y, 0.0, 1.0), 3.2);

            // Natural sky, sunset & warm streetlamp reflections in damp puddles (NO fake cyan/pink Tron stripes!)
            vec3 envRefl = mix(mix(vec3(0.10, 0.13, 0.20), vec3(0.95, 0.54, 0.34), uDusk), vec3(0.52, 0.72, 0.92), uDay);
            gl_FragColor.rgb += envRefl * wetness * (0.14 + 0.86 * grazing) * mix(0.45, 0.35, uDay);

            // Dynamic wet-asphalt reflection bounce from player car headlights, taillights & boost
            vec3 toFrag = vApexRoadWorld - uCarPos;
            float distSq = dot(toFrag, toFrag);
            if (distSq < 1800.0) {
              float fwdDot = dot(toFrag, uCarFwd);
              float sideDist = length(toFrag - uCarFwd * fwdDot);
              float nightBoost = mix(1.0, 0.25, uDay);
              if (fwdDot > 1.5 && fwdDot < 44.0) {
                float beamFalloff = exp(-fwdDot * 0.072) * exp(-sideDist * sideDist / (4.0 + fwdDot * 0.85));
                gl_FragColor.rgb += vec3(1.0, 0.98, 0.94) * beamFalloff * (0.20 + wetness * 0.55) * nightBoost;
              }
              if (fwdDot < 2.2 && fwdDot > -18.0) {
                float rearFalloff = exp(-max(0.0, -fwdDot) * 0.24) * exp(-sideDist * sideDist * 0.14);
                gl_FragColor.rgb += vec3(1.15, 0.08, 0.10) * rearFalloff * (0.20 + uBrakeIntensity * 0.55) * (0.30 + wetness * 1.05) * nightBoost;
                if (uBoostIntensity > 0.05) {
                  gl_FragColor.rgb += uBoostColor * rearFalloff * uBoostIntensity * (0.40 + wetness * 1.15);
                }
              }
            }
          }
          #include <tonemapping_fragment>
        `);
    };
    roadMat.customProgramCacheKey = () => 'apex-wet-road-v3';
    return uniforms;
  }

  function enhanceTacticalGroundMaterial(groundMat) {
    const uniforms = {
      uTime: { value: 0 },
      uDusk: { value: 0.0 },
      uDay:  { value: 0.0 }
    };
    groundMat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vTacWorld;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvTacWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', /* glsl */`
          #include <common>
          uniform float uTime;
          uniform float uDusk;
          uniform float uDay;
          varying vec3 vTacWorld;
          float tHash(vec2 p) {
            p = fract(p * vec2(127.1, 311.7));
            p += dot(p, p + 34.5);
            return fract(p.x * p.y);
          }
          float tNoise(vec2 p) {
            vec2 i = floor(p); vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(tHash(i), tHash(i + vec2(1.0, 0.0)), f.x), mix(tHash(i + vec2(0.0, 1.0)), tHash(i + vec2(1.0, 1.0)), f.x), f.y);
          }
        `)
        .replace('#include <map_fragment>', /* glsl */`
          #include <map_fragment>
          {
            // World-space anti-tiling weathered asphalt & concrete aggregate patches (ZERO plastic repetition!)
            float wMac = tNoise(vTacWorld.xz * 0.015);
            float wMid = tNoise(vTacWorld.xz * 0.055 + vec2(5.1, 9.4));
            float wFine = tNoise(vTacWorld.xz * 0.24 + vec2(1.7, 3.2));
            float repair = smoothstep(0.73, 0.79, tNoise(vTacWorld.xz * 0.028 + vec2(12.0, 18.0)));
            float dust = smoothstep(0.58, 0.85, tNoise(vTacWorld.xz * 0.021 + vec2(31.0, 7.0)));
            vec3 tone = diffuseColor.rgb * (0.82 + wMac * 0.28 + (wMid - 0.5) * 0.14 + (wFine - 0.5) * 0.08);
            tone = mix(tone, tone * 0.68, repair * 0.48);
            tone = mix(tone, tone + vec3(0.045, 0.040, 0.032), dust * 0.35);
            // Localized subtle damp rain puddles (<10% surface only — crisp dark wet rim!)
            float pN = tNoise(vTacWorld.xz * 0.025) * 0.65 + tNoise(vTacWorld.xz * 0.09) * 0.35;
            float puddleRim = smoothstep(0.71, 0.77, pN);
            tone *= (1.0 - puddleRim * 0.34);
            diffuseColor.rgb = tone;
          }
        `)
        .replace('#include <roughnessmap_fragment>', /* glsl */`
          #include <roughnessmap_fragment>
          {
            float pN = tNoise(vTacWorld.xz * 0.025) * 0.65 + tNoise(vTacWorld.xz * 0.09) * 0.35;
            float puddle = smoothstep(0.75, 0.83, pN);
            // Dry matte asphalt everywhere (0.84..0.95), ONLY tiny recessed puddles reflect!
            roughnessFactor = mix(max(0.80, roughnessFactor), 0.14, puddle);
          }
        `);
    };
    groundMat.customProgramCacheKey = () => 'apex-tactical-ground-v1';
    return uniforms;
  }

  /* =========================================================================
     6. ZERO-DEPENDENCY MULTI-PASS HDR BLOOM + FILMIC COLOR GRADING PIPELINE
     ========================================================================= */
  class ApexPostFX {
    constructor(renderer, width, height) {
      this.renderer = renderer;
      this.enabled = true;
      this.bloomStrength = 0.62;
      this.exposure = 1.08;
      this.speedFactor = 0.0;
      this.boostFactor = 0.0;
      this.duskFactor = 0.0;
      this.garageMode = 0.0;
      this.adsZoom = 0.0;
      this.supported = false;
      this.lite = false; // true 면 블룸을 건너뛰고 외곽선과 색 보정만 한다 (저사양용)

      try {
        const gl = renderer.getContext();
        const isWebGL2 = (typeof WebGL2RenderingContext !== 'undefined') && (gl instanceof WebGL2RenderingContext);
        // MUST explicitly enable EXT_color_buffer_float / EXT_color_buffer_half_float before rendering to HalfFloatType!
        let canRenderHalfFloat = false;
        if (isWebGL2) {
          canRenderHalfFloat = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
        } else {
          canRenderHalfFloat = !!(
            gl.getExtension('OES_texture_half_float') &&
            gl.getExtension('OES_texture_half_float_linear') &&
            gl.getExtension('EXT_color_buffer_half_float')
          );
        }
        const rtType = canRenderHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType;
        this.isHDR = canRenderHalfFloat;
        this._verifiedFBO = false;
        const dpr = renderer.getPixelRatio();
        const pw = Math.max(2, Math.floor(width * dpr));
        const ph = Math.max(2, Math.floor(height * dpr));
        const rtOpts = {
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
          format: THREE.RGBAFormat,
          type: rtType,
          depthBuffer: true,
          stencilBuffer: false
        };
        const bloomOpts = {
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
          format: THREE.RGBAFormat,
          type: rtType,
          depthBuffer: false,
          stencilBuffer: false
        };

        this.sceneRT = new THREE.WebGLRenderTarget(pw, ph, rtOpts);
        this.sceneRT.texture.name = 'ApexSceneHDR';
        // 잉크 외곽선용 깊이 텍스처 (지원하지 않는 기기는 외곽선만 빠진다)
        this.hasDepth = isWebGL2 || !!gl.getExtension('WEBGL_depth_texture');
        if (this.hasDepth) {
          this.sceneRT.depthTexture = new THREE.DepthTexture(pw, ph, THREE.UnsignedIntType);
          this.sceneRT.depthTexture.minFilter = this.sceneRT.depthTexture.magFilter = THREE.NearestFilter;
        }
        this.bloomA = new THREE.WebGLRenderTarget(Math.max(2, pw >> 1), Math.max(2, ph >> 1), bloomOpts);
        this.bloomB = new THREE.WebGLRenderTarget(Math.max(2, pw >> 1), Math.max(2, ph >> 1), bloomOpts);
        this.bloomWideA = new THREE.WebGLRenderTarget(Math.max(2, pw >> 2), Math.max(2, ph >> 2), bloomOpts);
        this.bloomWideB = new THREE.WebGLRenderTarget(Math.max(2, pw >> 2), Math.max(2, ph >> 2), bloomOpts);

        this.quadScene = new THREE.Scene();
        this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        const quadGeo = new THREE.PlaneGeometry(2, 2);

        const baseVS = /* glsl */`
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = vec4(position.xy, 0.0, 1.0);
          }
        `;

        // Pass 1: Smooth-knee HDR bright threshold extraction
        this.brightMat = new THREE.ShaderMaterial({
          uniforms: {
            tDiffuse: { value: null },
            uThreshold: { value: this.isHDR ? 0.85 : 0.72 },
            uKnee: { value: 0.35 }
          },
          depthTest: false, depthWrite: false,
          vertexShader: baseVS,
          fragmentShader: /* glsl */`
            uniform sampler2D tDiffuse;
            uniform float uThreshold;
            uniform float uKnee;
            varying vec2 vUv;
            void main() {
              vec3 c = texture2D(tDiffuse, vUv).rgb;
              float br = max(c.r, max(c.g, c.b));
              float rq = clamp(br - uThreshold + uKnee, 0.0, 2.0 * uKnee);
              rq = (rq * rq) / (4.0 * uKnee + 0.0001);
              float weight = max(rq, br - uThreshold) / max(br, 0.0001);
              // Cap ultra-hot fireflies cleanly
              vec3 outC = min(c * weight, vec3(6.0));
              gl_FragColor = vec4(outC, 1.0);
            }
          `
        });

        // Pass 2: 9-tap Separable Gaussian Blur
        this.blurMat = new THREE.ShaderMaterial({
          uniforms: {
            tDiffuse: { value: null },
            uTexel: { value: new THREE.Vector2(1 / width, 1 / height) },
            uDir: { value: new THREE.Vector2(1, 0) }
          },
          depthTest: false, depthWrite: false,
          vertexShader: baseVS,
          fragmentShader: /* glsl */`
            uniform sampler2D tDiffuse;
            uniform vec2 uTexel;
            uniform vec2 uDir;
            varying vec2 vUv;
            void main() {
              vec2 off1 = uDir * uTexel * 1.4117647;
              vec2 off2 = uDir * uTexel * 3.2941176;
              vec2 off3 = uDir * uTexel * 5.1764705;
              vec3 sum = texture2D(tDiffuse, vUv).rgb * 0.1964825;
              sum += (texture2D(tDiffuse, vUv + off1).rgb + texture2D(tDiffuse, vUv - off1).rgb) * 0.2969069;
              sum += (texture2D(tDiffuse, vUv + off2).rgb + texture2D(tDiffuse, vUv - off2).rgb) * 0.0944703;
              sum += (texture2D(tDiffuse, vUv + off3).rgb + texture2D(tDiffuse, vUv - off3).rgb) * 0.0103813;
              gl_FragColor = vec4(sum, 1.0);
            }
          `
        });

        // Pass 3: Filmic ACES Composite + Dual Bloom + GPU Combat Impact Chromatic Warp & Exposure Punch!
        this.impact = 0.0;
        this.killPulse = 0.0;
        this.compMat = new THREE.ShaderMaterial({
          uniforms: {
            tScene: { value: null },
            tBloomTight: { value: null },
            tBloomWide: { value: null },
            tDepth: { value: null },
            uInk: { value: 0.0 },
            uNear: { value: 0.1 },
            uFar: { value: 1000 },
            uPixelAngle: { value: 0.001 },
            uTexel: { value: new THREE.Vector2(1 / pw, 1 / ph) },
            uLineWidth: { value: 1.0 },
            uBloomStrength: { value: this.bloomStrength },
            uExposure: { value: this.exposure },
            uSpeed: { value: 0.0 },
            uBoost: { value: 0.0 },
            uImpact: { value: 0.0 },
            uKillPulse: { value: 0.0 },
            uDusk: { value: 0.0 },
            uGarage: { value: 0.0 }
          },
          depthTest: false, depthWrite: false,
          vertexShader: baseVS,
          fragmentShader: /* glsl */`
            uniform sampler2D tScene;
            uniform sampler2D tBloomTight;
            uniform sampler2D tBloomWide;
            uniform float uBloomStrength;
            uniform float uExposure;
            uniform float uSpeed;
            uniform float uBoost;
            uniform float uImpact;
            uniform float uKillPulse;
            uniform float uDusk;
            uniform float uGarage;
            uniform sampler2D tDepth;
            uniform float uInk;
            uniform float uNear;
            uniform float uFar;
            uniform float uPixelAngle;
            uniform vec2 uTexel;
            uniform float uLineWidth;
            varying vec2 vUv;

            float lumOf(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

            // 1/z 는 평면 위에서 화면 좌표에 대해 정확히 직선이다.
            // 그래서 2차 차분이 0이 아닌 곳이 곧 물체 윤곽이나 모서리이고, 비스듬한 바닥에는 선이 생기지 않는다.
            float invZ(vec2 uv) {
              return 1.0 / uNear - texture2D(tDepth, uv).x * (1.0 / uNear - 1.0 / uFar);
            }

            float penHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
            float penNoise(vec2 p) {
              vec2 i = floor(p), f = fract(p);
              f = f * f * (3.0 - 2.0 * f);
              return mix(mix(penHash(i), penHash(i + vec2(1.0, 0.0)), f.x),
                         mix(penHash(i + vec2(0.0, 1.0)), penHash(i + vec2(1.0)), f.x), f.y);
            }

            // x = 잉크 선, y = 볼록한 모서리 안쪽의 닳은 듯한 밝은 선
            vec2 inkLine(vec2 uv) {
              float c = invZ(uv);
              // 가까울수록 굵게, 펜으로 누른 것처럼 굵기가 들쭉날쭉하게. 좌우 대칭이 깨지지 않도록 정수 픽셀만 쓴다
              vec2 pen = uv / (uTexel * uLineWidth);
              float press = 0.55 + 0.95 * penNoise(pen * 0.035);
              float px = max(1.0, floor(uLineWidth * mix(1.8, 1.0, smoothstep(3.0, 26.0, 1.0 / c)) * press + 0.5));
              vec2 o = uTexel * px;
              float l = invZ(uv - vec2(o.x, 0.0)), r = invZ(uv + vec2(o.x, 0.0));
              float d = invZ(uv - vec2(0.0, o.y)), u = invZ(uv + vec2(0.0, o.y));
              float a = invZ(uv - o), b = invZ(uv + o);
              float e = max(max(abs(l + r - 2.0 * c), abs(d + u - 2.0 * c)), abs(a + b - 2.0 * c) * 0.7);
              float nearest = max(c, max(max(l, r), max(d, u)));
              float z = 1.0 / nearest;
              // 24비트 깊이의 반올림 오차는 선으로 보지 않는다
              float err = 2.5e-7 / uNear;
              e = max(0.0, e - err) / nearest;
              float crease = smoothstep(1.1, 2.2, e / (uPixelAngle * px)) * (1.0 - smoothstep(8.0, 38.0, z));
              float outline = smoothstep(0.035, 0.09, e) * mix(1.0, 0.35, smoothstep(20.0, 260.0, z)) * (1.0 - smoothstep(600.0, 1500.0, z));

              float worn = 0.0;
              if (z < 26.0) {
                vec2 w = o * 2.0 + uTexel * uLineWidth;
                float wl = invZ(uv - vec2(w.x, 0.0)), wr = invZ(uv + vec2(w.x, 0.0));
                float wd = invZ(uv - vec2(0.0, w.y)), wu = invZ(uv + vec2(0.0, w.y));
                float h = max(0.0, max(2.0 * c - wl - wr, 2.0 * c - wd - wu) - err) / c;
                worn = smoothstep(0.8, 1.6, h / (uPixelAngle * (w.x / uTexel.x))) * (1.0 - smoothstep(0.03, 0.05, h))
                     * smoothstep(0.42, 0.58, penNoise(pen * 0.06 + 31.0)) * (1.0 - smoothstep(12.0, 26.0, z));
              }
              return vec2(max(crease * 0.80, outline), worn);
            }

            // 외곽선이 없는 색 경계의 계단 현상만 가볍게 정리
            vec3 softSample(vec2 uv) {
              vec3 m = texture2D(tScene, uv).rgb;
              vec3 nw = texture2D(tScene, uv + uTexel * vec2(-0.5, -0.5)).rgb;
              vec3 ne = texture2D(tScene, uv + uTexel * vec2(0.5, -0.5)).rgb;
              vec3 sw = texture2D(tScene, uv + uTexel * vec2(-0.5, 0.5)).rgb;
              vec3 se = texture2D(tScene, uv + uTexel * vec2(0.5, 0.5)).rgb;
              return (min(m, vec3(4.0)) + min(nw, vec3(4.0)) + min(ne, vec3(4.0)) + min(sw, vec3(4.0)) + min(se, vec3(4.0))) * 0.2;
            }

            vec3 acesFilm(vec3 x) {
              const float a = 2.51;
              const float b = 0.03;
              const float c = 2.43;
              const float d = 0.59;
              const float e = 0.14;
              return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
            }

            void main() {
              vec2 center = vUv - 0.5;
              float dist = length(center);

              // GPU Radial Lens Shockwave Zoom-Punch on Gunshot / Headshot / Kill (keeps center sight razor-sharp!)
              float impWarp = (uImpact * 0.022 + uKillPulse * 0.036) * smoothstep(0.14, 0.72, dist) * (1.0 - uGarage);
              vec2 uvW = vUv - center * impWarp;

              // Peripheral Chromatic Aberration Lens Split on Speed, Nitro & Combat Impacts!
              float caAmt = (uSpeed * 0.0014 + uBoost * 0.0042 + uImpact * 0.007 + uKillPulse * 0.012) * smoothstep(0.15, 0.72, dist) * (1.0 - uGarage);
              vec2 dir = center * caAmt;
              vec3 sceneCol;
              if (caAmt > 0.00015) {
                sceneCol.r = texture2D(tScene, uvW + dir).r;
                sceneCol.g = texture2D(tScene, uvW).g;
                sceneCol.b = texture2D(tScene, uvW - dir).b;
                // Peripheral radial motion streak on nitro OR heavy kill shockwave!
                float blurAmt = max(uBoost, uKillPulse * 0.85);
                if (blurAmt > 0.08) {
                  vec2 mDir = center * blurAmt * 0.014 * smoothstep(0.22, 0.75, dist);
                  vec3 blurTap = 0.5 * (texture2D(tScene, uvW - mDir).rgb + texture2D(tScene, uvW - mDir * 2.0).rgb);
                  sceneCol = mix(sceneCol, blurTap, blurAmt * 0.30);
                }
              } else {
                sceneCol = softSample(uvW);
              }
              // 총구 화염·폭발처럼 아주 밝은 곳 위에는 잉크를 덜 올린다
              vec2 ink = uInk > 0.0 ? inkLine(uvW) * uInk * (1.0 - smoothstep(1.6, 3.5, lumOf(sceneCol))) : vec2(0.0);

              vec3 bTight = texture2D(tBloomTight, uvW).rgb;
              vec3 bWide  = texture2D(tBloomWide, uvW).rgb;
              float bScale = uBloomStrength * (1.0 + uBoost * 0.28 + uImpact * 0.55 + uKillPulse * 0.90 - uGarage * 0.25);
              vec3 hdr = sceneCol + (bTight * 0.55 + bWide * 0.65) * bScale;

              // Filmic exposure + Muzzle/Kill Sensor Exposure Punch!
              float dynExp = uExposure * (1.0 + uImpact * 0.20 + uKillPulse * 0.38);
              vec3 col = acesFilm(hdr * dynExp);

              // 코믹북 색 보정: 명암을 부드럽게 단계로 묶고, 그늘은 푸르게 밝은 곳은 따뜻하게
              float lum = lumOf(col);
              float ls = sqrt(lum) * 9.0;
              float lq = (floor(ls) + smoothstep(0.25, 0.75, fract(ls))) / 9.0;
              col *= mix(1.0, lq * lq / max(lum, 0.001), 0.55 * smoothstep(0.01, 0.05, lum));
              col = mix(col, col * col * (3.0 - 2.0 * col), 0.20);
              col = col * 0.975 + vec3(0.010, 0.011, 0.016);
              vec3 shadowTint = mix(vec3(0.88, 0.96, 1.14), vec3(1.02, 0.90, 1.12), uDusk);
              vec3 hiTint     = mix(vec3(1.09, 1.01, 0.86), vec3(1.11, 0.99, 0.84), uDusk);
              col *= mix(shadowTint, hiTint, smoothstep(0.08, 0.55, lum));
              if (uKillPulse > 0.02) {
                col = mix(col, smoothstep(0.04, 0.96, col) * vec3(1.08, 1.03, 0.96), uKillPulse * 0.45);
              }

              col = max(mix(vec3(lumOf(col)), col, 1.30 + uKillPulse * 0.22), vec3(0.0));
              col = mix(col, min(col * 1.55 + vec3(0.07, 0.06, 0.045), vec3(1.0)), ink.y * 0.75);
              col = mix(col, vec3(0.010, 0.008, 0.012), ink.x);

              // Filmic lens vignette + crisp golden/crimson impact edge pulse
              float vig = 1.0 - smoothstep(0.46, 0.98, dist) * (0.20 + uBoost * 0.12 + uImpact * 0.14);
              col *= vig;
              col += vec3(0.32, 0.18, 0.04) * uKillPulse * smoothstep(0.38, 0.92, dist);

              // Convert linear -> sRGB
              col = pow(max(col, vec3(0.0)), vec3(1.0 / 2.2));

              // Interleaved Gradient Noise micro-dither to abolish 8-bit sky/fog banding
              float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
              col += (ign - 0.5) / 255.0;

              gl_FragColor = vec4(col, 1.0);
            }
          `
        });

        this.quadMesh = new THREE.Mesh(quadGeo, this.compMat);
        this.quadMesh.frustumCulled = false;
        this.quadScene.add(this.quadMesh);
        this.supported = true;
      } catch (e) {
        this.supported = false;
      }
    }

    setSize(w, h) {
      if (!this.supported) return;
      const dpr = this.renderer.getPixelRatio();
      const pw = Math.max(2, Math.floor(w * dpr));
      const ph = Math.max(2, Math.floor(h * dpr));
      this.sceneRT.setSize(pw, ph);
      this.bloomA.setSize(Math.max(2, pw >> 1), Math.max(2, ph >> 1));
      this.bloomB.setSize(Math.max(2, pw >> 1), Math.max(2, ph >> 1));
      this.bloomWideA.setSize(Math.max(2, pw >> 2), Math.max(2, ph >> 2));
      this.bloomWideB.setSize(Math.max(2, pw >> 2), Math.max(2, ph >> 2));
    }

    dispose() {
      if (!this.supported) return;
      [this.sceneRT, this.bloomA, this.bloomB, this.bloomWideA, this.bloomWideB].forEach(rt => rt.dispose());
      if (this.sceneRT.depthTexture) this.sceneRT.depthTexture.dispose();
      [this.brightMat, this.blurMat, this.compMat].forEach(m => m.dispose());
      this.quadMesh.geometry.dispose();
    }

    // 한 번 만든 셰이더는 버리지 않는다. three 는 마지막 재질이 사라지면 셰이더도 지워서, 짧은 이펙트마다 다시 컴파일하며 끊긴다
    pinPrograms() {
      const list = this.renderer.info.programs;
      if (!list || list.length === this._pinned) return;
      this._pins = this._pins || new WeakSet();
      list.forEach(p => { if (!this._pins.has(p)) { this._pins.add(p); p.usedTimes++; } });
      this._pinned = list.length;
    }

    // 전투 중에 처음 나타날 물체를 로딩 화면 뒤에서 미리 한 번 그려, 셰이더 컴파일과 GPU 업로드를 끝내 둔다
    prewarm(scene, camera, hidden = []) {
      const shown = [], uncut = [];
      hidden.forEach(root => root.traverse(o => { if (!o.visible && !o.userData.hitZone && !o.userData.coverBox) { o.visible = true; shown.push(o); } }));
      scene.traverseVisible(o => { if (o.frustumCulled && (o.isMesh || o.isSprite || o.isLine || o.isPoints)) { o.frustumCulled = false; uncut.push(o); } });
      this.renderer.shadowMap.needsUpdate = this.renderer.shadowMap.enabled;
      this.render(scene, camera);
      uncut.forEach(o => { o.frustumCulled = true; }); shown.forEach(o => { o.visible = false; });
      this.renderer.shadowMap.needsUpdate = this.renderer.shadowMap.enabled;
    }

    render(scene, camera) {
      const r = this.renderer;
      this.pinPrograms();
      if (!this.enabled || !this.supported) {
        r.setRenderTarget(null);
        r.render(scene, camera);
        return;
      }

      const prevTone = r.toneMapping;
      const prevEnc = r.outputEncoding;
      // Render scene linearly into HDR buffer (Composite pass handles ACES + sRGB!)
      r.toneMapping = THREE.NoToneMapping;
      r.outputEncoding = THREE.LinearEncoding;

      const look = this.look, sceneRT = look ? look.target(this) : this.sceneRT; // look: 만화풍 대신 쓰는 후처리 (race-look.js)
      r.setRenderTarget(sceneRT);
      if (!this._verifiedFBO) {
        this._verifiedFBO = true;
        const gl = r.getContext();
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
          this.supported = false;
          this.enabled = false;
          r.setRenderTarget(null);
          r.toneMapping = THREE.ACESFilmicToneMapping;
          r.outputEncoding = THREE.sRGBEncoding;
          r.render(scene, camera);
          return;
        }
      }
      r.clear();
      r.render(scene, camera);

      if (!this.lite) {
        // Pass 1: Bright pass -> bloomA (half res)
        this.quadMesh.material = this.brightMat;
        this.brightMat.uniforms.tDiffuse.value = sceneRT.texture;
        r.setRenderTarget(this.bloomA);
        r.render(this.quadScene, this.quadCam);

        // Pass 2: Tight blur H & V on half res
        this.quadMesh.material = this.blurMat;
        this.blurMat.uniforms.uTexel.value.set(1 / this.bloomA.width, 1 / this.bloomA.height);
        this.blurMat.uniforms.tDiffuse.value = this.bloomA.texture;
        this.blurMat.uniforms.uDir.value.set(1, 0);
        r.setRenderTarget(this.bloomB);
        r.render(this.quadScene, this.quadCam);

        this.blurMat.uniforms.tDiffuse.value = this.bloomB.texture;
        this.blurMat.uniforms.uDir.value.set(0, 1);
        r.setRenderTarget(this.bloomA);
        r.render(this.quadScene, this.quadCam);

        // Pass 3: Wide atmospheric bloom on quarter res (2 ping-pong passes)
        this.blurMat.uniforms.uTexel.value.set(1 / this.bloomWideA.width, 1 / this.bloomWideA.height);
        this.blurMat.uniforms.tDiffuse.value = this.bloomA.texture;
        this.blurMat.uniforms.uDir.value.set(1.4, 0);
        r.setRenderTarget(this.bloomWideA);
        r.render(this.quadScene, this.quadCam);

        this.blurMat.uniforms.tDiffuse.value = this.bloomWideA.texture;
        this.blurMat.uniforms.uDir.value.set(0, 1.4);
        r.setRenderTarget(this.bloomWideB);
        r.render(this.quadScene, this.quadCam);

        this.blurMat.uniforms.tDiffuse.value = this.bloomWideB.texture;
        this.blurMat.uniforms.uDir.value.set(2.0, 0);
        r.setRenderTarget(this.bloomWideA);
        r.render(this.quadScene, this.quadCam);

        this.blurMat.uniforms.tDiffuse.value = this.bloomWideA.texture;
        this.blurMat.uniforms.uDir.value.set(0, 2.0);
        r.setRenderTarget(this.bloomWideB);
        r.render(this.quadScene, this.quadCam);
      }

      if (look) { look.compose(this, camera, sceneRT); r.toneMapping = prevTone; r.outputEncoding = prevEnc; return; }

      // Pass 4: Final Filmic Composite to Screen
      this.quadMesh.material = this.compMat;
      this.compMat.uniforms.tScene.value = this.sceneRT.texture;
      this.compMat.uniforms.tBloomTight.value = this.bloomA.texture;
      this.compMat.uniforms.tBloomWide.value = this.bloomWideB.texture;
      // Suppress bloom & speed blur cleanly while aiming/zoomed so sights & scopes stay RAZOR-SHARP!
      const zoomSharp = 1.0 - Math.min(1.0, this.adsZoom || 0.0) * 0.82;
      this.compMat.uniforms.uBloomStrength.value = this.lite ? 0.0 : this.bloomStrength * zoomSharp;
      const cu = this.compMat.uniforms;
      cu.uInk.value = this.hasDepth ? 1.0 : 0.0;
      cu.tDepth.value = this.sceneRT.depthTexture;
      cu.uNear.value = camera.near;
      cu.uFar.value = camera.far;
      cu.uTexel.value.set(1 / this.sceneRT.width, 1 / this.sceneRT.height);
      cu.uPixelAngle.value = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) / this.sceneRT.height;
      // 해상도와 관계없이 비슷한 굵기 (720p 기준 약 1px, 양쪽으로 그려져 2px 남짓)
      cu.uLineWidth.value = Math.max(1, Math.round(this.sceneRT.height / 720));
      this.compMat.uniforms.uExposure.value = this.exposure;
      this.compMat.uniforms.uSpeed.value = this.speedFactor * zoomSharp;
      this.compMat.uniforms.uBoost.value = this.boostFactor * zoomSharp;
      this.compMat.uniforms.uImpact.value = this.impact || 0.0;
      this.compMat.uniforms.uKillPulse.value = this.killPulse || 0.0;
      this.compMat.uniforms.uDusk.value = this.duskFactor;
      this.compMat.uniforms.uGarage.value = this.garageMode;

      r.setRenderTarget(null);
      r.render(this.quadScene, this.quadCam);

      r.toneMapping = prevTone;
      r.outputEncoding = prevEnc;
    }
  }

  window.ApexFX = {
    mulberry32,
    makeNoise2D,
    heightToNormalTexture,
    createMetallicFlakeNormalMap,
    createCarbonPBR,
    createAlcantaraPBR,
    createTirePBR,
    createRotorPBR,
    createWetAsphaltSuite,
    createTacticalAsphaltSuite,
    createBoardConcreteSuite,
    createCorrugatedSteelSuite,
    createBuildingFacadeSuites,
    createPhotorealGroundSuite,
    createRichBillboards,
    createContactShadowTexture,
    createLightHaloTexture,
    createShowroomFloorPBR,
    buildPhotorealEnvMap,
    createPhotorealSkyDome,
    createPhotorealWaterMaterial,
    enhanceWetRoadMaterial,
    enhanceTacticalGroundMaterial,
    enhanceCityGroundMaterial,
    ApexPostFX
  };
})();
