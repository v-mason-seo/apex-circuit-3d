/* =========================================================================
   RACE TRACK — 트랙 데이터(stages/stage-NN.js 의 track)를 길·지형·나무로 바꾼다
   - plan(def): 순수 계산. 길 따라 잰 거리 s 와 가운데에서 오른쪽으로 잰 d 로 위치를 다룬다. 주행 물리와 화면이 같은 높이 함수를 쓴다.
   - createRaceTrack(): 화면에 그리는 쪽. game.js 의 맵(arena) 규격을 따른다.
   ========================================================================= */
(() => {
  'use strict';
  const GAP = 2, CELL = 3, MARGIN = 84, SHOULDER = 3, RIDGE = 0.3, RAIL = 1.9; // 길 표본 간격, 지형 격자 크기, 트랙 바깥 여유, 갓길 폭, 갓길 눈둔덕 높이, 난간까지의 거리 (m)
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
  const random = seed => { let s = seed % 2147483647 || 1; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };

  function plan(def) {
    /* 길 가운데 선: 점을 부드럽게 잇고 같은 간격으로 다시 나눈다 */
    const P = def.points, m = P.length, raw = [], cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    for (let i = 0; i < m; i++) for (let k = 0; k < 40; k++) { const q = [P[(i + m - 1) % m], P[i], P[(i + 1) % m], P[(i + 2) % m]]; raw.push([0, 1, 2, 3].map(a => cr(q[0][a], q[1][a], q[2][a], q[3][a], k / 40))); }
    raw.push(raw[0]); const acc = [0]; for (let i = 1; i < raw.length; i++) acc.push(acc[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][2] - raw[i - 1][2]));
    const L = acc[acc.length - 1], N = Math.round(L / GAP), ds = L / N, X = [], Y = [], Z = [], W = [], H = [];
    for (let i = 0, j = 0; i < N; i++) { const s = i * ds; while (acc[j + 1] < s) j++; const t = (s - acc[j]) / (acc[j + 1] - acc[j] || 1), a = raw[j], b = raw[j + 1]; X.push(lerp(a[0], b[0], t)); Y.push(lerp(a[1], b[1], t)); Z.push(lerp(a[2], b[2], t)); W.push(lerp(a[3], b[3], t)); }
    for (let i = 0; i < N; i++) { const a = (i + N - 1) % N, b = (i + 1) % N; H.push(Math.atan2(X[b] - X[a], Z[b] - Z[a])); }
    const T0 = def.start || 0, wrapS = s => ((s % L) + L) % L, jumps = def.jumps || [];
    const jumpAt = s => { for (const j of jumps) if (s >= j.s && s <= j.s + j.len) return j.h * Math.pow((s - j.s) / j.len, 1.4); return 0; };
    // 굽은 정도 (1/m). + 는 오른쪽으로 굽는다
    const bend = s => { const i = Math.floor(wrapS(s) / ds), a = H[(i + N - 2) % N], b = H[(i + 2) % N]; return -Math.atan2(Math.sin(b - a), Math.cos(b - a)) / (4 * ds); };
    function path(s, d, o) {
      s = wrapS(s); const f = s / ds, i = Math.floor(f) % N, j = (i + 1) % N, t = f - Math.floor(f), dh = Math.atan2(Math.sin(H[j] - H[i]), Math.cos(H[j] - H[i]));
      o.h = H[i] + dh * t; o.w = lerp(W[i], W[j], t); o.y = lerp(Y[i], Y[j], t) + jumpAt(s); o.x = lerp(X[i], X[j], t) - Math.cos(o.h) * d; o.z = lerp(Z[i], Z[j], t) + Math.sin(o.h) * d; return o;
    }
    // 가장 가까운 길. hint 근처부터 찾아서, 길이 겹쳐 지나는 곳에서도 달리던 길을 놓치지 않는다
    function locate(x, z, hint, o) {
      let best = -1, bd = 1e18; const see = i => { const dx = x - X[i], dz = z - Z[i], q = dx * dx + dz * dz; if (q < bd) { bd = q; best = i; } };
      if (hint >= 0) for (let k = -20; k <= 20; k++) see((hint + k + N) % N);
      if (hint < 0 || bd > (W[best] + 16) ** 2) { bd = 1e18; for (let i = 0; i < N; i++) see(i); }
      let i = best, dx = x - X[i], dz = z - Z[i], along = dx * Math.sin(H[i]) + dz * Math.cos(H[i]); if (along < 0) { i = (i + N - 1) % N; dx = x - X[i]; dz = z - Z[i]; }
      const j = (i + 1) % N, ex = X[j] - X[i], ez = Z[j] - Z[i], n = Math.hypot(ex, ez), t = clamp((dx * ex + dz * ez) / (n * n), 0, 1);
      o.i = best; o.s = wrapS((i + t) * ds); o.d = (-dx * ez + dz * ex) / n; o.w = lerp(W[i], W[j], t); o.y = lerp(Y[i], Y[j], t) + jumpAt(o.s); return o;
    }

    /* 지형: 길 가까이는 길 높이를 따르고, 멀어질수록 언덕이 된다 */
    const r = random(def.seed || 7), ph = [r() * 6, r() * 6, r() * 6, r() * 6];
    const hills = (x, z) => 9 + Math.sin(x * 0.021 + ph[0]) * 8 + Math.cos(z * 0.018 + ph[1]) * 8 + Math.sin((x + z) * 0.037 + ph[2]) * 4 + Math.cos((x - z) * 0.052 + ph[3]) * 2;
    const x0 = Math.min(...X) - MARGIN, z0 = Math.min(...Z) - MARGIN, nx = Math.ceil((Math.max(...X) + MARGIN - x0) / CELL) + 1, nz = Math.ceil((Math.max(...Z) + MARGIN - z0) / CELL) + 1, G = new Float32Array(nx * nz);
    /* 눈에 띄는 지형. 산길(한쪽은 비탈, 한쪽은 절벽), 다리 밑 협곡, 기찻길 */
    const passes = def.passes || [], bridges = (def.bridges || []).map(b => { const m = path((b.s0 + b.s1) / 2, 0, {}); return { ...b, x: m.x, y: m.y, z: m.z, fx: Math.sin(m.h), fz: Math.cos(m.h), half: (b.s1 - b.s0) / 2 }; }), onBridge = s => bridges.some(b => s >= b.s0 && s <= b.s1);
    let train = null; if (def.train) { const c = path(def.train.s, 0, {}); train = { s: def.train.s, x: c.x, y: c.y, z: c.z, h: c.h, dx: -Math.cos(c.h), dz: Math.sin(c.h), a: def.train.left, b: def.train.right }; } // 기차는 왼쪽(-a)에서 오른쪽(+b)으로 지난다
    function shape(x, z, y, edge, i) {
      const s = i * ds + clamp((x - X[i]) * Math.sin(H[i]) + (z - Z[i]) * Math.cos(H[i]), -4, 4); passes.forEach(p => { const k = smooth(p.s0 - 14, p.s0 + 6, s) * (1 - smooth(p.s1 - 10, p.s1 + 22, s)); if (!k) return; const d = -(x - X[i]) * Math.cos(H[i]) + (z - Z[i]) * Math.sin(H[i]); y += d * p.cliff > 0 ? -k * p.drop * smooth(3.4, 9, edge) : k * p.rise * smooth(4.5, 22, edge) * (1 - smooth(28, 42, edge)); });
      bridges.forEach(b => { const dx = x - b.x, dz = z - b.z, along = Math.abs(dx * b.fx + dz * b.fz), across = Math.abs(dx * b.fz - dz * b.fx); if (along < b.half) y = lerp(y, b.y - b.depth, (1 - smooth(b.half * 0.45, b.half * 0.98, along)) * (1 - smooth(48, 70, across))); });
      if (train) { const dx = x - train.x, dz = z - train.z, u = dx * train.dx + dz * train.dz, v = Math.abs(dx * train.dz - dz * train.dx), out = Math.max(-train.a - u, u - train.b); if (out < 0) y = lerp(train.y - 0.12, y, smooth(4, 13, v)); else y += 8.5 * smooth(-1, 5, out) * (1 - smooth(9, 22, out)) * (1 - smooth(5, 16, v)) * smooth(5, 14, edge) + lerp(train.y - y, 0, Math.max(smooth(0, 10, out), smooth(4, 13, v))); }
      return y;
    }
    // 얼어붙은 연못: 길에서 가장 멀리 떨어진 안쪽 빈터
    const mx = X.reduce((a, b) => a + b) / N, mz = Z.reduce((a, b) => a + b) / N; let pond = null;
    for (let x = x0 + MARGIN; x < x0 + (nx - 1) * CELL - MARGIN; x += 4) for (let z = z0 + MARGIN; z < z0 + (nz - 1) * CELL - MARGIN; z += 4) { let e = 1e9, y = 0; for (let i = 0; i < N; i += 2) { const q = Math.hypot(x - X[i], z - Z[i]) - W[i]; if (q < e) { e = q; y = Y[i]; } } const score = Math.min(e, 22) - Math.hypot(x - mx, z - mz) * 0.05; if (e > 15 && (!pond || score > pond.score)) pond = { x, z, y: y - 0.9, r: Math.min(12, e - 9), score }; }
    for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) {
      const x = x0 + a * CELL, z = z0 + b * CELL; let sum = 0, y = 0, edge = 1e9;
      let at = 0; for (let i = 0; i < N; i += 3) { const q = (x - X[i]) ** 2 + (z - Z[i]) ** 2, w = 1 / (q * q + 20); sum += w; y += Y[i] * w; const e = Math.sqrt(q) - W[i]; if (e < edge) { edge = e; at = i; } }
      G[b * nx + a] = lerp(y / sum - 0.55, Math.max(y / sum - 6, hills(x, z)), smooth(9, 50, edge));
      if (pond) G[b * nx + a] = lerp(pond.y, G[b * nx + a], smooth(pond.r + 1, pond.r + 9, Math.hypot(x - pond.x, z - pond.z)));
      G[b * nx + a] = shape(x, z, G[b * nx + a], edge, at);
    }
    // 화면의 삼각형과 같은 면에서 높이를 읽는다
    function terrain(x, z) {
      const u = clamp((x - x0) / CELL, 0, nx - 1.001), v = clamp((z - z0) / CELL, 0, nz - 1.001), a = Math.floor(u), b = Math.floor(v), s = u - a, t = v - b, k = b * nx + a, p = G[k], q = G[k + 1], w = G[k + nx], e = G[k + nx + 1];
      return s + t < 1 ? p + (q - p) * s + (w - p) * t : e + (w - e) * (1 - s) + (q - e) * (1 - t);
    }
    // q: 같은 자리(또는 바로 옆)를 locate 한 결과
    const _q = {}, ridge = e => RIDGE * Math.sin(Math.PI * clamp(e / SHOULDER, 0, 1)) ** 2;
    function ground(x, z, q) {
      locate(x, z, q.i, _q); const e = Math.abs(_q.d) - _q.w; if (e <= 0) return _q.y;
      return e < SHOULDER ? lerp(_q.y, terrain(x, z), e / SHOULDER) + ridge(e) : terrain(x, z);
    }

    /* 지름길: 길의 두 지점을 잇는 눈 다진 오솔길. near: 가장 가까운 자리 { u 따라간 거리, d 떨어진 거리 }, at: u 지점의 위치 */
    let trail = null; if (def.trail) {
      const t = def.trail, a = path(t.from, 0, {}), b = path(t.to, 0, {}), C = [[a.x - Math.sin(a.h) * 10, a.z - Math.cos(a.h) * 10], [a.x, a.z], ...t.mid, [b.x, b.z], [b.x + Math.sin(b.h) * 10, b.z + Math.cos(b.h) * 10]], pts = [{ x: a.x, z: a.z, u: 0 }]; for (let i = 1; i < C.length - 2; i++) for (let k = 1; k <= 24; k++) { const x = cr(C[i - 1][0], C[i][0], C[i + 1][0], C[i + 2][0], k / 24), z = cr(C[i - 1][1], C[i][1], C[i + 1][1], C[i + 2][1], k / 24), l = pts[pts.length - 1]; pts.push({ x, z, u: l.u + Math.hypot(x - l.x, z - l.z) }); }
      trail = { from: t.from, to: t.to, w: t.w, pts, len: pts[pts.length - 1].u, near(x, z) { let d = 1e9, u = 0; for (const p of pts) { const q = Math.hypot(p.x - x, p.z - z); if (q < d) { d = q; u = p.u; } } return { u, d }; }, at(u) { return pts.find(p => p.u >= u) || pts[pts.length - 1]; } };
    }
    // 건물과 나무를 놓지 않는 자리: 기찻길, 지름길, 협곡, 산길
    const reserved = (x, z, rad) => (train && Math.abs((x - train.x) * train.dz - (z - train.z) * train.dx) < 3.6 + rad && Math.abs((x - train.x) * train.dx + (z - train.z) * train.dz) < Math.max(train.a, train.b) + 14) || (trail && trail.near(x, z).d < trail.w + 0.5 + rad) || bridges.some(b => Math.abs((x - b.x) * b.fx + (z - b.z) * b.fz) < b.half + rad && Math.abs((x - b.x) * b.fz - (z - b.z) * b.fx) < 72);
    const steep = s => onBridge(s) || passes.some(p => s > p.s0 - 12 && s < p.s1 + 12);

    /* 급한 커브 바깥쪽 난간. 부딪히면 안쪽으로 밀려난다 */
    const rails = [], sharp = [-1, 1].map(e => { const on = []; for (let i = 0; i < N; i++) { let hit = false; for (let k = -5; k <= 5; k++) if (-Math.sign(bend((i + k) * ds)) === e && Math.abs(bend((i + k) * ds)) > 0.019) hit = true; if (trail && (e > 0) === (def.trail.side > 0) && (Math.abs(i * ds - trail.from) < 9 || Math.abs(i * ds - trail.to) < 9)) hit = false; on.push(hit); } for (let i = 1, from = -1; i < N; i++) { if (on[i] && !on[i - 1]) from = i; if (from >= 0 && (!on[i] || i === N - 1)) { rails.push({ s0: from * ds, s1: i * ds, side: e }); from = -1; } } return on; });
    const railAt = (s, side) => sharp[side < 0 ? 0 : 1][Math.floor(wrapS(s) / ds) % N], railOff = (s, side) => (onBridge(s) ? 0.35 : railAt(s, side) ? RAIL : 0); // 길 가장자리에서 난간까지의 거리. 0 이면 난간이 없다

    /* 마을과 숲. r: 부딪히는 둥근 기둥의 반지름 */
    const props = [], folk = [], q = {}, inVillage = s => (def.village || []).some(([a, b]) => s >= a && s <= b);
    const gap = (x, z) => { locate(x, z, -1, q); return Math.abs(q.d) - q.w; }, off = (x, z) => (pond ? Math.hypot(x - pond.x, z - pond.z) - pond.r : 99), free = (x, z, rad) => !reserved(x, z, rad) && props.every(p => Math.hypot(p.x - x, p.z - z) > p.space + rad);
    const put = (kind, x, z, rad, turn, o = {}) => { let y = 1e9; for (let i = 0; i < 6; i++) y = Math.min(y, terrain(x + Math.cos(i) * rad * 0.7, z + Math.sin(i) * rad * 0.7)); const p = { kind, x, z, y, turn, r: rad, space: rad, tone: r(), size: 0.85 + r() * 0.4, ...o }; props.push(p); return p; };
    if (def.church !== undefined) { const p = path(def.church, 0, {}), e = def.churchSide || 1, c = path(def.church, e * (p.w + 11), {}); put('church', c.x, c.z, 4.4, c.h + e * Math.PI / 2, { space: 6.5 }); }
    for (let s = 8; s < L - 6; s += 8) for (const e of [-1, 1]) { if (r() > (inVillage(s) ? 0.82 : 0.12) || steep(s)) continue; const w = path(s, 0, {}).w, d = w + 6.4 + r() * 2.5, c = path(s, e * d, {}); if (gap(c.x, c.z) < 5.6 || off(c.x, c.z) < 5 || !free(c.x, c.z, 3.6) || Math.abs(s - T0) < 12) continue; put('house', c.x, c.z, 2.9, c.h + e * Math.PI / 2 + (r() - 0.5) * 0.3, { space: 3.7 }); }
    for (let s = 14; s < L; s += 14) { const e = Math.round(s / 14) % 2 ? 1 : -1; if (!inVillage(s) || railAt(s, e)) continue; const c = path(s, e * (path(s, 0, {}).w + 2.5), {}); if (gap(c.x, c.z) > 2 && free(c.x, c.z, 0.4)) put('lamp', c.x, c.z, 0.25, 0, { space: 0.5 }); }
    [-1, 1].forEach(e => { for (let i = 0; i < 11; i++) { const s = def.start - 10 + i * 2.6 + r(), c = path(s, e * (path(s, 0, {}).w + 3.4 + (i % 2) * 1.1), {}); if (free(c.x, c.z, 0.4)) folk.push({ x: c.x, y: terrain(c.x, c.z), z: c.z, turn: c.h + e * Math.PI / 2, beat: r() * 6 }); } });
    (def.stalls || []).forEach(([s, e]) => { const c = path(s, e * (path(s, 0, {}).w + 5), {}); if (gap(c.x, c.z) < 4 || !free(c.x, c.z, 1.4)) return; put('stall', c.x, c.z, 1.3, c.h + e * Math.PI / 2, { space: 2 }); [-0.9, 0.8].forEach(v => { const f = path(s + v, e * (path(s, 0, {}).w + 3.3), {}); folk.push({ x: f.x, y: terrain(f.x, f.z), z: f.z, turn: c.h - e * Math.PI / 2, beat: r() * 6 }); }); });
    if (pond) for (let i = 0; i < 7; i++) folk.push({ x: pond.x, y: pond.y + 0.05, z: pond.z, r: 2 + i * (pond.r - 3.4) / 6, turn: r() * 6, skate: (i % 2 ? -1 : 1) * (0.35 + r() * 0.3), beat: 0 });
    for (let i = 0; i < 6000 && props.length < 620; i++) {
      const x = x0 + 14 + r() * ((nx - 1) * CELL - 28), z = z0 + 14 + r() * ((nz - 1) * CELL - 28), e = gap(x, z), k = r(); if (e < 3.8 || off(x, z) < 2 || (e > 45 && r() < 0.5) || (inVillage(q.s) && e < 16 && r() < 0.6)) continue;
      const kind = e < 9 && k < 0.07 ? 'snowman' : k < 0.8 ? 'pine' : k < 0.91 ? 'bush' : 'rock', rad = { snowman: 0.6, pine: 0.45, bush: 0.7, rock: 1.1 }[kind]; if (e < rad + 3.4 || !free(x, z, 1.1)) continue; q.near = path(q.s, 0, {});
      put(kind, x, z, rad, kind === 'snowman' ? Math.atan2(q.near.x - x, q.near.z - z) : r() * 6, { space: 1.2, size: kind === 'pine' ? 0.85 + r() * 0.65 : 0.8 + r() * 0.4 });
    }
    const strings = (def.strings || []).filter(s => !railAt(s, 1) && !railAt(s, -1));
    const _p = {}, grid = new Map(), cellOf = (x, z) => Math.floor(x / 8) * 1000 + Math.floor(z / 8); props.forEach(p => { const c = cellOf(p.x, p.z); if (!grid.has(c)) grid.set(c, []); grid.get(c).push(p); });
    // near: 같은 자리를 locate 한 결과. 난간을 볼 때만 쓴다
    function collide(x, z, rad, near) {
      if (near) { const e = Math.sign(near.d), off = railOff(near.s, e), over = Math.abs(near.d) + rad * 0.75 - near.w - off; if (off && over > 0 && over < rad + 1.2) { const h = path(near.s, 0, _p).h; return { nx: e * Math.cos(h), nz: -e * Math.sin(h), depth: over, rail: true }; } }
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const list = grid.get(cellOf(x + a * 8, z + b * 8)); if (list) for (const p of list) { const dx = x - p.x, dz = z - p.z, n = Math.hypot(dx, dz), depth = p.r + rad - n; if (depth > 0) return { nx: n ? dx / n : 1, nz: n ? dz / n : 0, depth, p }; } } return null;
    }
    return { def, L, N, ds, X, Y, Z, W, H, start: T0, line: T0 + 6, checkpoints: def.checkpoints || [], passes, bridges, onBridge, steep, train, trail, reserved, signals: [], jumps, rails, strings, folk, pond, random, path, bend, locate, terrain, ground, collide, props, grid: { G, nx, nz, x0, z0 } };
  }

  /* ------------------------------ 화면 ------------------------------ */
  function createRaceTrack() {
    let group = null, T = null, built = null, roadMat = null, rampMat = null, town = null;
    // 깨끗한 아스팔트: 흰 차선, 바퀴가 지나 살짝 짙은 자리, 가장자리에 번진 눈
    function roadTexture() {
      const c = document.createElement('canvas'), w = c.width = 1024, h = c.height = 1024, g = c.getContext('2d'), r = random(5); g.fillStyle = '#5b6474'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.045)' : 'rgba(20,28,44,.05)'; const q = 1 + r() * 2.5; g.fillRect(r() * w, r() * h, q, q); }
      [0.27, 0.42, 0.58, 0.73].forEach(u => { const k = g.createLinearGradient((u - 0.05) * w, 0, (u + 0.05) * w, 0); k.addColorStop(0, 'rgba(38,46,64,0)'); k.addColorStop(0.5, 'rgba(38,46,64,.20)'); k.addColorStop(1, 'rgba(38,46,64,0)'); g.fillStyle = k; g.fillRect((u - 0.05) * w, 0, 0.1 * w, h); });
      g.fillStyle = '#f7f9fc'; [0.065, 0.935].forEach(u => g.fillRect(u * w - 8, 0, 16, h)); [0, 0.5].forEach(v => { g.beginPath(); const x = w / 2 - 8, y = (v + 0.1) * h, q = 0.27 * h; g.moveTo(x, y + 8); g.arc(x + 8, y + 8, 8, Math.PI, 0); g.lineTo(x + 16, y + q); g.arc(x + 8, y + q, 8, 0, Math.PI); g.fill(); });
      [0, 1].forEach(e => { for (let i = 0; i < 150; i++) { const y = r() * h, q = 8 + r() * r() * 34, x = e ? w : 0; [y, y - h, y + h].forEach(v => { const k = g.createRadialGradient(x, v, q * 0.4, x, v, q); k.addColorStop(0, 'rgba(240,246,253,.95)'); k.addColorStop(1, 'rgba(240,246,253,0)'); g.fillStyle = k; g.fillRect(x - q, v - q, q * 2, q * 2); }); } });
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = 16; return t;
    }
    const geo = (pos, idx, { uv, col } = {}) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };

    function build() {
      const LK = window.ApexRaceLook, M = LK.materials(), { G, nx, nz, x0, z0 } = T.grid, p = {}, add = (m, cast = false) => { m.receiveShadow = true; m.castShadow = cast; m.updateMatrix(); m.matrixAutoUpdate = false; group.add(m); return m; };
      roadMat = roadMat || LK.clean(new THREE.MeshStandardMaterial({ map: roadTexture(), roughness: 0.62, envMapIntensity: 0.6 })); rampMat = rampMat || LK.clean(new THREE.MeshStandardMaterial({ color: 0xff7d1f, roughness: 0.6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
      { // 눈밭: 움푹한 곳은 푸르게, 볼록한 곳은 희게
        const pos = [], idx = [], col = []; for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) { const k = b * nx + a, y = G[k], at = (i, j) => G[clamp(b + j, 0, nz - 1) * nx + clamp(a + i, 0, nx - 1)], c = clamp(0.62 + (y - (at(-2, 0) + at(2, 0) + at(0, -2) + at(0, 2)) / 4) * 0.5, 0, 1); pos.push(x0 + a * CELL, y, z0 + b * CELL); col.push(lerp(0.56, 0.87, c), lerp(0.70, 0.90, c), lerp(0.92, 0.95, c)); }
        for (let b = 0; b < nz - 1; b++) for (let a = 0; a < nx - 1; a++) { const k = b * nx + a; idx.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1); } add(new THREE.Mesh(geo(pos, idx, { col }), M.snow));
      }
      // 길과 갓길의 눈둔덕. 점프대 끝은 앞뒤로 두 줄을 넣어 뚝 끊긴 면을 만든다
      const rows = []; for (let i = 0; i <= T.N; i++) rows.push(i * T.ds); T.jumps.forEach(j => rows.push(j.s + 0.001, j.s + j.len - 0.001, j.s + j.len + 0.001)); T.bridges.forEach(b => rows.push(b.s0, b.s1)); rows.sort((a, b) => a - b);
      const tiles = Math.round(T.L / 11) / T.L, rp = [], ru = [], ri = [], C = 7; rows.forEach((s, k) => { [-1, 1].forEach(e => { T.path(s, 0, p); T.path(s, e * p.w, p); rp.push(p.x, p.y, p.z); ru.push(e < 0 ? 0 : 1, s * tiles); }); if (k) { const a = (k - 1) * 2, b = k * 2; ri.push(a, a + 1, b, a + 1, b + 1, b); } });
      add(new THREE.Mesh(geo(rp, ri, { uv: ru }), roadMat));
      [-1, 1].forEach(e => { const sp = [], si = [], sc = []; rows.forEach((s, k) => { for (let i = 0; i < C; i++) { const f = i / (C - 1) * SHOULDER; T.path(s, 0, p); T.path(s, e * (p.w + f), p); sp.push(p.x, lerp(p.y, T.terrain(p.x, p.z), f / SHOULDER) + RIDGE * Math.sin(Math.PI * f / SHOULDER) ** 2 + (i === C - 1 ? 0.03 : 0), p.z); sc.push(0.84, 0.89, 0.96); if (k && i && !(T.onBridge(s) && T.onBridge(rows[k - 1]))) { const a = (k - 1) * C + i - 1, b = k * C + i - 1; si.push(...(e > 0 ? [a, a + 1, b, a + 1, b + 1, b] : [a + 1, a, b + 1, a, b, b + 1])); } } }); add(new THREE.Mesh(geo(sp, si, { col: sc }), M.snow)); });
      T.jumps.forEach(j => { // 점프대 바닥의 주황 화살표 줄무늬
        const pos = [], idx = [], n = 5, q = {}; for (let i = 0; i < n; i++) [-1, 1].forEach(e => { const c = pos.length / 3; [0, 1].forEach(v => [0, 0.5, 1].forEach(k => { const s = Math.min(j.s + j.len - 0.05, j.s + (i + v * 0.5 + (1 - k) * 0.45) * j.len / n); T.path(s, 0, q); T.path(s, e * (q.w - 0.8) * k, q); pos.push(q.x, q.y + 0.05, q.z); })); [[0, 1, 3], [1, 4, 3], [1, 2, 4], [2, 5, 4]].forEach(t => idx.push(...t.map(v => v + c))); }); add(new THREE.Mesh(geo(pos, idx), rampMat)).renderOrder = 1;
      });
      if (T.trail) { // 지름길: 바퀴에 다져져 살짝 푸른 눈길
        const pos = [], idx = [], col = [], { pts, w } = T.trail, A = 9; pts.forEach((c, k) => { const n = pts[Math.min(k + 1, pts.length - 1)], l = pts[Math.max(k - 1, 0)], h = Math.atan2(n.x - l.x, n.z - l.z); for (let i = 0; i < A; i++) { const v = i / (A - 1) * 2 - 1, x = c.x - Math.cos(h) * v * w, z = c.z + Math.sin(h) * v * w, t = Math.abs(Math.abs(v) - 0.42) < 0.14 ? 0.80 : Math.abs(v) > 0.95 ? 1.12 : 0.92; pos.push(x, T.ground(x, z, { i: -1 }) + (Math.abs(v) > 0.95 ? 0.02 : 0.07), z); col.push(0.50 * t, 0.66 * t, 0.86 * t); if (k && i) { const a = (k - 1) * A + i - 1, b = k * A + i - 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } } });
        // 길과 겹치는 양 끝은 그리지 않는다
        const keep = []; for (let i = 0; i < idx.length; i += 3) { const v = idx[i] * 3, q = T.locate(pos[v], pos[v + 2], -1, {}); if (Math.abs(q.d) > q.w - 0.2) keep.push(idx[i], idx[i + 1], idx[i + 2]); } add(new THREE.Mesh(geo(pos, keep, { col }), M.snow));
      }
      T.bridges.forEach(b => { const o = add(new THREE.Mesh(new THREE.PlaneGeometry(b.half * 1.25, 110).rotateX(-Math.PI / 2), M.ice)); o.position.set(b.x, b.y - b.depth + 0.5, b.z); o.rotation.y = Math.atan2(b.fx, b.fz) + Math.PI / 2; o.updateMatrix(); });
      if (T.pond) { const o = add(new THREE.Mesh(new THREE.CircleGeometry(T.pond.r + 1.6, 56).rotateX(-Math.PI / 2), M.ice)); o.position.set(T.pond.x, T.pond.y + 0.04, T.pond.z); o.updateMatrix(); }
      town = window.ApexRaceVillage.build(T, group, M); group.updateMatrixWorld(true);
    }
    function buildArena({ arenaGroup, stage }) {
      while (arenaGroup.children.length) arenaGroup.remove(arenaGroup.children[0]);
      if (built !== stage) { if (group) group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); group = new THREE.Group(); T = plan(stage.track); built = stage; build(); } // 재도전 때는 다시 만들지 않는다
      arenaGroup.add(group);
    }
    return {
      isRide: true, // 걸어 다니는 전투 쪽(fps-system.js)이 이 맵에는 적·상자·표적을 놓지 않게 하는 표시
      ARENA_RADIUS: 60, buildArena, get track() { return T; }, updateArena: dt => { if (town) town.update(dt); }, getRaycastMeshes: () => [], getFloorHeightAt: () => ({ y: 0 }), resolveCircleCollision: () => ({ hitWall: false })
    };
  }
  window.ApexRaceTrack = { plan, createRaceTrack };
})();
