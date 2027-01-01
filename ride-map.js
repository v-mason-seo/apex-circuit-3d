/* =========================================================================
   RIDE MAP — 무너진 도심의 아스팔트 도로와 마지막 광장
   - path(s, d): 길을 따라 s(m) 간 지점에서 오른쪽으로 d(m) 떨어진 곳. 길이 L 을 지나면 광장 가운데를 도는 원이 된다.
   - 60m 구획마다 건물·잔해를 메시 하나로 합쳐, 화면에 보이는 구획만 그린다.
   - 배치는 stages/stage-NN.js 의 seed 로 정해져 매번 같다. game.js 의 arena 와 같은 이름의 함수를 갖춰 타이틀 배경으로도 쓴다.
   ========================================================================= */
(() => {
  'use strict';
  const { MeshBuilder, rng } = window.ApexRideKit;
  const CHUNK = 60, ROAD = 7, WALK = 11, FRONT = 14.5, PLAZA = 66, ORBIT = 27, START = -14, STEP = 2;
  const WALLS = [0xb9a184, 0xa8a59a, 0xb27a5c, 0x8f9aa0, 0xc4b48e, 0x9c6a52, 0x8b8f7a], INK = 0x1a1c22, CONC = 0x9a978e, RUST = 0x7a3f22;

  function canvasTex(w, h, draw, rx = 1, ry = 1) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; t.encoding = THREE.sRGBEncoding; return t; }
  function crack(g, r, x, y, len, w) { g.lineWidth = w; g.beginPath(); g.moveTo(x, y); let a = r() * 6.28; for (let i = 0; i < len; i++) { a += (r() - 0.5) * 1.3; x += Math.cos(a) * 13; y += Math.sin(a) * 13; g.lineTo(x, y); if (r() < 0.2 && len > 5) { g.stroke(); crack(g, r, x, y, Math.floor(len / 2), w * 0.7); g.lineWidth = w; g.beginPath(); g.moveTo(x, y); } } g.stroke(); }
  // 갈라지고 때운 아스팔트. lines 면 차선까지 그린다
  function asphalt(lines) {
    const r = rng(lines ? 91 : 47);
    return canvasTex(1024, 1024, (g, W, H) => {
      g.fillStyle = '#5b5c60'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 9000; i++) { const v = 70 + r() * 50; g.fillStyle = `rgba(${v},${v},${v + 3},.5)`; g.fillRect(r() * W, r() * H, 2 + r() * 2, 2 + r() * 2); }
      for (let i = 0; i < 12; i++) { g.fillStyle = i % 3 ? 'rgba(58,58,62,.75)' : 'rgba(112,108,102,.45)'; g.save(); g.translate(r() * W, r() * H); g.rotate((r() - 0.5) * 0.3); g.fillRect(0, 0, 60 + r() * 150, 50 + r() * 120); g.restore(); }
      if (lines) { // 닳아서 끊긴 차선. 가로 = 도로 폭 14m, 세로 = 14m
        const worn = (x, w, y0, y1, c) => { g.fillStyle = c; g.fillRect(x, y0, w, y1 - y0); g.fillStyle = 'rgba(86,86,90,.85)'; for (let i = 0; i < 26; i++) g.fillRect(x - 2 + r() * w, y0 + r() * (y1 - y0), 3 + r() * 12, 3 + r() * 16); };
        worn(W / 2 - 17, 11, 0, H, '#d9a520'); worn(W / 2 + 6, 11, 0, H, '#d9a520'); [0.25, 0.75].forEach(k => { worn(W * k - 7, 14, 60, 460, '#dedbd0'); worn(W * k - 7, 14, 590, 960, '#dedbd0'); }); worn(26, 12, 0, H, '#dedbd0'); worn(W - 38, 12, 0, H, '#dedbd0');
      }
      g.strokeStyle = '#26262a'; for (let i = 0; i < 13; i++) crack(g, r, r() * W, r() * H, 6 + r() * 12, 2 + r() * 3);
      for (let i = 0; i < 5; i++) { const x = r() * W, y = r() * H, q = 26 + r() * 46; g.fillStyle = '#2f2e31'; g.beginPath(); for (let k = 0; k < 11; k++) { const a = k / 11 * 6.28, m = q * (0.7 + r() * 0.5); g.lineTo(x + Math.cos(a) * m, y + Math.sin(a) * m); } g.fill(); g.fillStyle = '#4a4744'; g.beginPath(); g.arc(x + 4, y + 5, q * 0.6, 0, 7); g.fill(); }
    });
  }
  const grime = () => { const r = rng(12); return canvasTex(512, 512, (g, W, H) => { // 벽에 곱하는 얼룩
    g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, W, H); for (let i = 0; i < 46; i++) { g.fillStyle = `rgba(90,78,64,${0.06 + r() * 0.12})`; g.beginPath(); g.ellipse(r() * W, r() * H, 20 + r() * 70, 14 + r() * 50, r() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(60,50,44,${0.10 + r() * 0.16})`; g.fillRect(r() * W, r() * H, 3 + r() * 7, 40 + r() * 130); } g.strokeStyle = 'rgba(50,42,38,.75)'; for (let i = 0; i < 8; i++) crack(g, r, r() * W, r() * H, 5 + r() * 8, 1.5 + r() * 2);
  }); };

  /* ------------------------------ 구조물 ------------------------------ */
  // 앞면이 +Z 를 보는 무너진 건물. w: 폭, d: 깊이, n: 층수
  function ruin(b, r, w, d, n, hex, detail = true) {
    const nb = Math.max(2, Math.round(w / 3.3)), bw = w / nb, F = 3.3, mode = Math.floor(r() * 4), k0 = r(), h = [];
    for (let i = 0; i < nb; i++) { const u = nb > 1 ? i / (nb - 1) : 0, c = mode === 0 ? 1 - 0.75 * u : (mode === 1 ? 0.25 + 0.75 * u : (mode === 2 ? 0.35 + Math.abs(u - k0) * 1.2 : 0.8 + r() * 0.25)); h.push(Math.max(1, Math.min(n, Math.round(n * c + (r() - 0.5) * 1.4)))); }
    const hx = (q, k) => { _c.setHex(q).multiplyScalar(k); return _c.getHex(); }, soot = hx(hex, 0.5), trim = hx(hex, 1.13), shop = [0x2f6f8a, 0xa83a2a, 0x3f7a4a, 0xc08a2a][Math.floor(r() * 4)];
    for (let i = 0; i < nb; i++) {
      const x = -w / 2 + bw * (i + 0.5), top = h[i];
      b.box([x, top * F / 2, -0.85], [bw, top * F - 0.2, 0.1], INK); // 창 안쪽의 어둠
      for (let f = 0; f < top; f++) {
        const y = f * F, last = f === top - 1, cut = last ? 0.25 + r() * 0.65 : 1, burnt = r() < 0.16 ? soot : hex;
        b.box([x - bw / 2, y + F * cut / 2, 0], [0.75, F * cut, 0.5], f ? burnt : trim, [0, 0, last ? (r() - 0.5) * 0.10 : 0], 0.12);
        if (f === 0) { if (r() < 0.55) b.box([x, 2.7, 0.12], [bw - 0.5, 0.6, 0.28], shop, [0, 0, r() < 0.3 ? 0.16 : 0]); if (r() < 0.4) b.box([x, 1.1, -0.1], [bw - 0.7, 2.2, 0.12], 0x7d8288, [0, 0, 0]); continue; }
        if (!last || r() < 0.6) b.box([x, y + 0.5, 0], [bw - 0.7, last ? 0.5 + r() * 0.5 : 1.0, 0.36], burnt, [0, 0, 0], 0.18);
        if (!last) { b.box([x, y + F - 0.2, 0], [bw - 0.7, 0.42, 0.36], burnt); if (detail && r() < 0.5) b.box([x, y + 1.02, 0.18], [bw - 0.6, 0.10, 0.32], trim); if (detail && r() < 0.35) b.box([x + (r() - 0.5) * 0.5, y + 1.95, -0.15], [0.09, 1.9, 0.09], 0x4a3a30, [0, 0, (r() - 0.5) * 0.7]); }
      }
      // 위로 드러난 바닥판, 부러진 철근
      b.box([x, top * F - F + 0.02, -d / 2], [bw, 0.28, d - 0.2], CONC); if (top > 1 && r() < 0.7) b.box([x, (top - 1) * F - F, -d / 2], [bw, 0.28, d - 0.2], CONC);
      if (detail) { for (let q = 0; q < 3; q++) b.box([x - bw / 2 + (q - 1) * 0.2, (top - 1) * F + F * 0.75, 0], [0.05, 1.0 + r() * 1.2, 0.05], RUST, [(r() - 0.5) * 0.9, 0, (r() - 0.5) * 0.9]); if (top > 2 && r() < 0.3) b.box([x, (top - 1) * F - 0.7, 0.7], [bw * 0.9, 0.24, 2.6], CONC, [0.75 + r() * 0.4, 0, (r() - 0.5) * 0.3]); }
    }
    [[-1, h[0]], [1, h[nb - 1]]].forEach(([s, top]) => { // 옆벽
      for (let f = 0; f < top; f++) { const last = f === top - 1, len = last ? d * (0.35 + r() * 0.5) : d; b.box([s * w / 2, f * F + F / 2, -len / 2], [0.42, F, len], r() < 0.15 ? soot : hex, [0, 0, 0], 0.12); if (!last && detail) for (let q = 0; q < Math.floor(d / 4); q++) b.box([s * (w / 2 + 0.02), f * F + 1.9, -2 - q * 4], [0.42, 1.4, 1.5], INK); }
    });
    for (let i = 0, m = detail ? 5 + Math.floor(r() * 5) : 2; i < m; i++) { const x = (r() - 0.5) * w, z = 0.6 + r() * 2.0; r() < 0.5 ? b.rock([x, 0.2, z], 0.35 + r() * 0.75, r() < 0.5 ? CONC : hex, r) : b.box([x, 0.3, z], [0.9 + r() * 1.8, 0.24, 0.8 + r()], CONC, [(r() - 0.5) * 0.9, r() * 3, (r() - 0.5) * 0.7]); }
  }
  const _c = new THREE.Color();
  const PROPS = {
    wreck(b, r) { // 불타 버린 승용차
      const c = [0x6a3a2a, 0x4c4642, 0x3f5560, 0x7a6234][Math.floor(r() * 4)], t = (r() - 0.5) * 0.08; b.box([0, 0.55, 0], [1.8, 0.55, 4.1], c, [t, 0, t]); b.box([0, 1.08, -0.2], [1.55, 0.55, 2.0], INK, [t, 0, t]); b.box([0, 1.40, -0.2], [1.5, 0.08, 1.8], c, [t + 0.05, 0, t]); [-1, 1].forEach(s => [0.8, -1.2].forEach(z => b.box([0.72 * s, 1.1, z], [0.08, 0.62, 0.08], c, [z > 0 ? -0.5 : 0.4, 0, 0]))); b.box([0.1, 0.92, 1.35], [1.6, 0.07, 1.2], c, [-0.5 * r(), 0.1, 0]);
      [-1, 1].forEach(s => [1.3, -1.3].forEach(z => { if (r() < 0.75) b.tube([0.85 * s, 0.33, z], 0.33, 0.33, 0.22, 0x1c1c1e, 12, [0, Math.PI / 2, 0]); })); b.box([0, 0.6, 2.06], [1.7, 0.16, 0.08], 0x8a8f94);
    },
    bus(b, r) { const c = 0xb8862a; b.box([0, 1.65, 0], [2.5, 2.1, 9], c, [0, 0, 0.12], 0.2); b.box([0, 2.0, 0], [2.56, 0.85, 8.2], INK, [0, 0, 0.12]); for (let i = -3; i <= 3; i++) b.box([0, 2.0, i * 1.25], [2.6, 0.9, 0.14], c, [0, 0, 0.12]); b.box([0, 1.95, 4.5], [2.1, 1.0, 0.1], INK, [0, 0, 0.12]); [-1, 1].forEach(s => [3, -3].forEach(z => b.tube([1.1 * s, 0.5, z], 0.5, 0.5, 0.3, 0x1c1c1e, 14, [0, Math.PI / 2, 0]))); },
    jersey(b, r) { [-1.05, 1.05].forEach((x, i) => { b.box([x, 0.25, 0], [2, 0.5, 0.75], CONC, [0, (r() - 0.5) * 0.2, 0]); b.box([x, 0.72, 0], [2, 0.55, 0.30], CONC, [0, (r() - 0.5) * 0.2, 0]); b.box([x, 0.72, 0.155], [0.55, 0.22, 0.02], i ? 0xd9a520 : 0xb83a24); }); },
    hedgehog(b) { [[0.8, 0, 0.8], [-0.8, 0, 0.8], [0, 0.8, 1.6]].forEach(q => b.box([0, 0.75, 0], [0.17, 2.3, 0.17], RUST, q)); },
    barrels(b, r) { for (let i = 0; i < 3; i++) b.geo(new THREE.CylinderGeometry(0.31, 0.31, 0.92, 12), i % 2 ? 0x3f6a7a : 0x6a6a5c, [(i - 1) * 0.7, i === 2 ? 0.31 : 0.46, (r() - 0.5) * 0.7], i === 2 ? [Math.PI / 2, 0, r()] : [0, 0, 0]); },
    rubble(b, r) { for (let i = 0; i < 7; i++) r() < 0.6 ? b.rock([(r() - 0.5) * 2.6, 0.15, (r() - 0.5) * 2.2], 0.3 + r() * 0.65, r() < 0.5 ? CONC : 0x9c6a52, r) : b.box([(r() - 0.5) * 2, 0.35, (r() - 0.5) * 2], [1.4, 0.2, 0.9], CONC, [(r() - 0.5), r() * 3, (r() - 0.5)]); b.box([0, 0.8, 0], [0.05, 1.5, 0.05], RUST, [0.5, 0, 0.4]); },
    lamp(b, r) { const t = r() < 0.4 ? 0.35 + r() * 0.3 : (r() - 0.5) * 0.1; b.geo(new THREE.CylinderGeometry(0.07, 0.11, 7, 8), 0x4a4f55, [-Math.sin(t) * 3.4, Math.cos(t) * 3.4, 0], [0, 0, t]); const x = -Math.sin(t) * 6.9, y = Math.cos(t) * 6.9; b.box([x - 0.7, y, 0], [1.6, 0.09, 0.12], 0x4a4f55, [0, 0, t]); b.box([x - 1.4, y - 0.05, 0], [0.55, 0.14, 0.26], 0x2a2c30, [0, 0, t]); },
    sign(b, r) { b.box([0, 1.7, 0], [0.09, 3.4, 0.09], 0x6a6f75, [0, 0, 0.12]); b.box([-0.2, 3.1, 0.06], [1.7, 0.8, 0.06], [0x2a6a4a, 0x2a4f8a][Math.floor(r() * 2)], [0, 0, 0.12]); b.box([-0.2, 3.1, 0.10], [1.2, 0.12, 0.02], 0xf0ead8, [0, 0, 0.12]); b.box([-0.35, 2.88, 0.10], [0.8, 0.09, 0.02], 0xf0ead8, [0, 0, 0.12]); }
  };

  function createRideMap() {
    let L = 0, table = [], end = null, chunks = [], fires = [], gates = [], spots = [], group = null, seedNow = -1;
    const MAT = { get city() { return cityMat(); }, get road() { return (this._r = this._r || new THREE.MeshStandardMaterial({ map: asphalt(true), roughness: 0.93, metalness: 0 })); }, get lot() { return (this._l = this._l || new THREE.MeshStandardMaterial({ map: asphalt(false), roughness: 0.95, metalness: 0 })); } };

    // 완만하게 굽은 길을 2m 간격 표로 만든다
    const bend = s => 0.34 * Math.sin(s / 150) + 0.22 * Math.sin(s / 71 + 0.4) - 0.22 * Math.sin(0.4);
    function plan(len) {
      L = len; table = []; let x = 0, z = 0; for (let s = 0; s <= L + STEP * 2; s += STEP) { const h = bend(s); table.push([x, z, h]); x += Math.sin(h) * STEP; z += Math.cos(h) * STEP; }
      const e = road(L); end = { x: e.x - Math.cos(e.h) * ORBIT, z: e.z + Math.sin(e.h) * ORBIT, h: e.h };
    }
    function road(s) { if (s <= 0) return { x: 0, z: s, h: 0 }; const i = Math.min(table.length - 2, Math.floor(s / STEP)), k = s / STEP - i, a = table[i], b = table[i + 1]; return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, h: a[2] + (b[2] - a[2]) * k }; }
    // 오른쪽 = (-cos h, sin h). 광장에서는 오른쪽에 있는 중심을 두고 돈다
    function path(s, d = 0, out = {}) {
      let x, z, h; if (s <= L) ({ x, z, h } = road(s)); else { const a = (s - L) / ORBIT; h = end.h - a; x = end.x + Math.cos(h) * ORBIT; z = end.z - Math.sin(h) * ORBIT; }
      out.x = x - Math.cos(h) * d; out.z = z + Math.sin(h) * d; out.h = h; return out;
    }
    const curve = s => (s > L ? -1 / ORBIT : (road(s + 4).h - road(s).h) / 4);

    function ribbon(s0, s1, cols, mat, v = 14) { // cols: [d, 높이, u]
      const pos = [], uv = [], idx = [], n = cols.length, p = {}; let row = 0;
      for (let s = s0; s <= s1 + 0.01; s += 4, row++) { cols.forEach(([d, y, u]) => { path(Math.min(s, s1), d, p); pos.push(p.x, y, p.z); uv.push(u, s / v); }); if (row) for (let i = 0; i < n - 1; i++) { const a = (row - 1) * n + i, b = a + n; idx.push(a, a + 1, b, a + 1, b + 1, b); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
    }
    const inPlaza = (x, z, pad = 0) => Math.hypot(x - end.x, z - end.z) < PLAZA + pad;

    function build(def) {
      const r = rng(def.seed || 7), p = {}; chunks = []; fires = []; spots = []; gates = (def.gates || []).slice();
      for (let s0 = -60; s0 < L; s0 += CHUNK) {
        const g = new THREE.Group(), b = new MeshBuilder(), s1 = Math.min(L, s0 + CHUNK);
        g.add(ribbon(s0, s1, [[-ROAD, 0.02, 0], [ROAD, 0.02, 1]], MAT.road)); // 오른쪽이 +d 이지만 텍스처는 좌우 대칭
        g.add(ribbon(s0, s1, [[-70, -0.02, -5], [-WALK - 3, 0.0, -1], [-ROAD, 0.0, -0.5]], MAT.lot), ribbon(s0, s1, [[ROAD, 0.0, 0.5], [WALK + 3, 0.0, 1], [70, -0.02, 5]], MAT.lot));
        [-1, 1].forEach(side => {
          for (let s = s0 + 2; s < s1; s += 4) { path(s, side * (ROAD + WALK) / 2, p); if (!inPlaza(p.x, p.z, 2) && r() < 0.93) b.at(p.x, 0, p.z, p.h).box([0, 0.07, 0], [WALK - ROAD, 0.17 + r() * 0.05, 3.95], 0xa8a294, [(r() - 0.5) * 0.02, 0, (r() - 0.5) * 0.03]); }
          let s = s0 + r() * 3; if (s0 >= 0) while (s < s1 - 4) { // 길가 건물
            const w = 11 + r() * 11, d = 9 + r() * 6; path(s + w / 2, side * FRONT, p); if (!inPlaza(p.x, p.z, 10) && r() < 0.92) { b.at(p.x, 0, p.z, p.h + side * Math.PI / 2); ruin(b, r, w, d, 2 + Math.floor(r() * r() * 7 + r() * 2), WALLS[Math.floor(r() * WALLS.length)]); }
            else if (r() < 0.9 && !inPlaza(p.x, p.z, 8)) { b.at(p.x, 0, p.z, r() * 6); PROPS.rubble(b, r); } s += w + (r() < 0.3 ? 5 : 1.2);
          }
          for (let q = 0; q < 2 && s0 >= 0; q++) { // 뒤쪽에 솟은 빌딩의 윤곽
            path(s0 + r() * CHUNK, side * (44 + r() * 26), p); if (inPlaza(p.x, p.z, 34)) continue; const w = 13 + r() * 10, h = 24 + r() * 34, c = [0x7d7b80, 0x8a7a70, 0x6f7a82][Math.floor(r() * 3)]; b.at(p.x, 0, p.z, r() * 3);
            b.box([0, h / 2, 0], [w, h, w * 0.8], c); b.box([w * 0.18, h + 3, 0], [w * 0.62, 8, w * 0.7], c, [0, 0, 0.14]); b.box([-w * 0.3, h + 1, 0], [w * 0.2, 6, w * 0.5], c, [0, 0, -0.2]); for (let y = 5; y < h - 2; y += 4.2) [[0, w * 0.4], [0, -w * 0.4]].forEach(([, z]) => b.box([(r() - 0.5) * 2, y, z], [w * (0.5 + r() * 0.35), 1.7, 0.2], INK)); for (let y = 5; y < h - 2; y += 4.2) [w / 2, -w / 2].forEach(x => b.box([x, y, 0], [0.2, 1.7, w * 0.55], INK));
          }
        });
        const put = (kind, s, d, yaw) => { path(s, d, p); if (inPlaza(p.x, p.z, -4)) return; b.at(p.x, 0, p.z, p.h + yaw); PROPS[kind](b, r); spots.push({ s, d, kind }); if (kind === 'wreck' && r() < 0.6 || kind === 'bus') fires.push({ x: p.x, y: 1.3, z: p.z, s, k: kind === 'bus' ? 1.6 : 1, acc: 0 }); };
        for (let s = s0 + 6; s < s1 && s0 >= 0; s += 9 + r() * 7) { // 길가 잔해. 지프가 지나는 가운데는 비워 둔다
          const side = r() < 0.5 ? -1 : 1, k = r(); k < 0.36 ? put('wreck', s, side * (5.6 + r() * 3.4), r() * 6) : k < 0.55 ? put('jersey', s, side * (6 + r() * 3), Math.PI / 2 + (r() - 0.5)) : k < 0.68 ? put('barrels', s, side * (8 + r() * 2.5), r() * 6) : k < 0.80 ? put('hedgehog', s, side * (6.5 + r() * 2), r()) : k < 0.95 ? put('rubble', s, side * (8 + r() * 4), r() * 6) : put('bus', s, side * 8.6, (r() - 0.5) * 0.7);
        }
        for (let s = s0 + 12; s < s1 && s0 >= 0; s += 30) { put('lamp', s, ROAD + 0.8, 0); put('lamp', s + 15, -ROAD - 0.8, Math.PI); if (r() < 0.5) put('sign', s + 8, (r() < 0.5 ? -1 : 1) * (ROAD + 1.6), Math.PI); }
        if (s0 < 0) lab(b, r);
        b.base = null; if (b.pos.length) { const m = b.mesh(MAT.city); g.add(m); } finish(g, (s0 + s1) / 2);
      }
      plaza(r); gates.forEach(q => { q.group = barricade(q.s, r); });
    }
    function finish(g, s) { g.traverse(o => { if (o.isMesh) { o.userData.s = s; } o.updateMatrix(); o.matrixAutoUpdate = false; }); group.add(g); chunks.push({ g, s }); g.updateMatrixWorld(true); }

    // 출발점: 스테이지 1 의 연구동. 부서진 정문으로 뛰쳐나온다
    function lab(b, r) {
      b.at(-15, 0, 0.5, 0); ruin(b, r, 20, 12, 5, 0xb8bfc4); b.at(15, 0, 0.5, 0); ruin(b, r, 20, 12, 5, 0xb8bfc4); b.at(0, 0, 0, 0);
      b.box([0, 7.4, 0], [11, 4.4, 1.2], 0xb8bfc4, [0, 0, 0], 0.1); b.box([0, 5.5, 0.5], [10.4, 0.5, 0.5], 0xd9a520); b.box([0, 7.6, 0.7], [7.2, 1.7, 0.2], 0x23303a); b.box([0, 7.6, 0.82], [5.6, 0.24, 0.04], 0xff5a3a); b.box([0, 8.0, 0.82], [4.0, 0.18, 0.04], 0xf0ead8);
      [-1, 1].forEach(s => { b.box([5.1 * s, 2.7, -8], [0.5, 5.6, 17], 0x6a7078); b.box([4.3 * s, 2.4, 1.0], [1.7, 4.4, 0.2], 0x7d868e, [0, s * 1.1, s * 0.1]); for (let i = 0; i < 4; i++) b.box([4.8 * s, 4.4, -2 - i * 4], [0.1, 0.18, 2.4], 0xffe6a0); }); b.box([0, 5.5, -8], [10.6, 0.5, 17], 0x4a4f55); b.box([0, 2.7, -17], [10.6, 6, 0.4], 0x23272c);
      for (let i = 0; i < 9; i++) b.rock([(i % 2 ? -1 : 1) * (3.4 + r() * 3), 0.2, 1.5 + r() * 5], 0.3 + r() * 0.6, CONC, r);
    }
    // 마지막 광장: 둥글게 둘러선 폐허와 한가운데 무너진 분수대
    function plaza(r) {
      const g = new THREE.Group(), b = new MeshBuilder(), disc = new THREE.CircleGeometry(PLAZA + 40, 56), U = disc.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * 15, U.getY(i) * 15); disc.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(disc, MAT.lot); m.position.set(end.x, 0.012, end.z); m.receiveShadow = true; g.add(m);
      const ringM = new THREE.Mesh(new THREE.RingGeometry(ORBIT - 5, ORBIT + 5, 64, 1), new THREE.MeshStandardMaterial({ color: 0x54555a, roughness: 0.95 })); ringM.rotation.x = -Math.PI / 2; ringM.position.set(end.x, 0.03, end.z); ringM.receiveShadow = true; g.add(ringM);
      [ORBIT - 5, ORBIT + 5].forEach(q => { const n = Math.round(q * 1.1); for (let i = 0; i < n; i++) if (r() < 0.8) { const a = i / n * Math.PI * 2; b.at(end.x + Math.cos(a) * q, 0, end.z + Math.sin(a) * q, -a); b.box([0, 0.045, 0], [0.28, 0.03, 2.6], 0xd9a520); } });
      const back = Math.atan2(-Math.cos(end.h), -Math.sin(end.h)); // 들어온 길 쪽은 비운다
      for (let i = 0, n = 20; i < n; i++) { const a = i / n * Math.PI * 2, x = end.x + Math.cos(a) * (PLAZA + 3), z = end.z + Math.sin(a) * (PLAZA + 3), q = {}; let near = 1e9; for (let s = L - 130; s < L; s += 6) { path(s, 0, q); near = Math.min(near, Math.hypot(q.x - x, q.z - z)); } if (near < 19) continue; b.at(x, 0, z, -a - Math.PI / 2); ruin(b, r, 17 + r() * 4, 11, 3 + Math.floor(r() * 5), WALLS[Math.floor(r() * WALLS.length)]); }
      for (let i = 0; i < 34; i++) { const a = r() * Math.PI * 2, d = ORBIT + 9 + r() * 25, x = end.x + Math.cos(a) * d, z = end.z + Math.sin(a) * d, q = {}; let near = 1e9; for (let s = L - 70; s < L; s += 5) { path(s, 0, q); near = Math.min(near, Math.hypot(q.x - x, q.z - z)); } if (near < 8) continue; b.at(x, 0, z, r() * 6); const k = ['wreck', 'rubble', 'hedgehog', 'jersey', 'barrels', 'wreck'][Math.floor(r() * 6)]; PROPS[k](b, r); if (k === 'wreck') fires.push({ x, y: 1.2, z, s: L + 40, k: 1, acc: 0 }); }
      b.at(end.x, 0, end.z, 0); for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; if (r() < 0.75) b.box([Math.cos(a) * 9.5, 0.4, Math.sin(a) * 9.5], [0.9, 0.9 + r() * 0.5, 3.1], CONC, [0, -a, (r() - 0.5) * 0.3]); if (r() < 0.6) b.rock([Math.cos(a) * (7 + r() * 6), 0.2, Math.sin(a) * (7 + r() * 6)], 0.5 + r() * 0.9, CONC, r); }
      b.base = null; g.add(b.mesh(MAT.city)); finish(g, L + 40); chunks[chunks.length - 1].far = true; void back;
    }
    // 정차 구간의 바리케이드. 적을 모두 막아 내면 터뜨리고 지나간다
    function barricade(s, r) {
      const g = new THREE.Group(), b = new MeshBuilder(), p = path(s, 0, {}); const at = (d, z, yaw, k) => { b.at(-d, 0, z, yaw); PROPS[k](b, r); };
      at(-1.6, 0, 1.4, 'wreck'); at(2.6, 0.3, 1.75, 'wreck'); at(0.4, -1.6, 0, 'jersey'); at(-5.2, 0, 0.2, 'jersey'); at(5.8, -0.3, -0.2, 'jersey'); at(-3.6, -1.6, 0, 'hedgehog'); at(3.8, -1.8, 0.5, 'hedgehog'); b.base = null; const m = b.mesh(MAT.city); g.add(m); g.position.set(p.x, 0, p.z); g.rotation.y = p.h; group.add(g); return g;
    }

    function buildArena({ arenaGroup, stage }) {
      while (arenaGroup.children.length) arenaGroup.remove(arenaGroup.children[0]);
      if (group && seedNow === stage.no) { arenaGroup.add(group); gates.forEach(q => { q.group.visible = true; }); return; } // 재도전 때는 다시 만들지 않는다
      if (group) group.traverse(o => { if (o.geometry) o.geometry.dispose(); });
      group = new THREE.Group(); seedNow = stage.no; plan(window.ApexRideMap.roadLength(stage)); build({ seed: stage.map.seed, gates: window.ApexRideMap.gatesOf(stage).map(s => ({ s })) }); arenaGroup.add(group);
    }
    // 안개 너머 구획은 그리지 않는다
    function focus(s, fx, dt) {
      s = Math.min(s, L + 40); // 광장을 도는 동안에는 더 나아가지 않는다
      chunks.forEach(c => { c.g.visible = c.s > s - 110 && c.s < s + 235; });
      if (fx) fires.forEach(f => { if (Math.abs(f.s - s) > 85) return; f.acc -= dt; if (f.acc > 0) return; f.acc = 0.11 + Math.random() * 0.08; _a.set(f.x + (Math.random() - 0.5) * 0.9, f.y, f.z + (Math.random() - 0.5) * 0.9); _b.set((Math.random() - 0.5) * 0.4, 2.1 + Math.random(), 0.4); if (Math.random() < 0.6) fx.puff(_a, _b, { size0: 0.75 * f.k, size1: 0.1, life: 0.55, color: 0xffd050, color1: 0xff5a14 }); if (Math.random() < 0.28) { _a.y += 0.7; fx.puff(_a, _b.multiplyScalar(1.3), { size0: 0.5 * f.k, size1: 2.5 * f.k, life: 1.9, color: 0x3a3532, color1: 0x5a524c, a: 0.75 }); } });
    }
    const _a = new THREE.Vector3(), _b = new THREE.Vector3();

    return {
      isRide: true, ARENA_RADIUS: 60, buildArena, path, curve, focus, get L() { return L; }, get center() { return end; }, get gates() { return gates; }, get spots() { return spots; },
      updateArena() {}, getRaycastMeshes: () => [], getFloorHeightAt: () => ({ y: 0 }), resolveCircleCollision: () => ({ hitWall: false })
    };
  }
  // 도로 길이와 정차 지점은 스테이지 파일의 구간 목록에서 계산한다
  const roadLength = st => st.legs.reduce((a, g) => a + (g.len || 0), 0) + 40;
  const gatesOf = st => { let s = 0; const out = []; st.legs.forEach(g => { s += g.len || 0; if (g.type === 'hold') out.push(s + 9.5); }); return out; };
  // 레이싱 스테이지가 함께 쓰는 벽 재질
  let wall = null; const cityMat = () => (wall = wall || new THREE.MeshStandardMaterial({ vertexColors: true, map: grime(), roughness: 0.95, metalness: 0 }));
  window.ApexRideMap = { createRideMap, roadLength, gatesOf, ORBIT, ROAD, FRONT, START, WALLS, asphalt, ruin, cityMat };
})();
