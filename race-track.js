/* =========================================================================
   RACE TRACK — 트랙 데이터(stages/stage-NN.js 의 track)를 길·지형·구조물로 바꾼다
   - plan(def): 순수 계산. 길 따라 잰 거리 s 와 가운데에서 오른쪽으로 잰 d 로 위치를 다룬다. 주행 물리와 화면이 같은 높이 함수를 쓴다.
   - createRaceTrack(): 화면에 그리는 쪽. game.js 의 맵(arena) 규격을 따른다.
   ========================================================================= */
(() => {
  'use strict';
  const GAP = 2, CELL = 3, MARGIN = 84, SHOULDER = 3, RIDGE = 0.25, RAIL = 1.9, LIP = 0.35; // 길 표본 간격, 지형 격자 크기, 트랙 바깥 여유, 갓길 폭, 갓길 모래둔덕 높이, 난간까지의 거리, 다리 가장자리에서 버틸 수 있는 폭 (m)
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
  const random = seed => { let s = seed % 2147483647 || 1; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };

  function plan(def) {
    /* 길 가운데 선: 점을 부드럽게 잇고 같은 간격으로 다시 나눈다. 출발지에서 목적지까지 한 번만 지난다 */
    const P = def.points, m = P.length, raw = [], cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    for (let i = 0; i < m - 1; i++) for (let k = 0; k < 40; k++) { const q = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(m - 1, i + 2)]]; raw.push([0, 1, 2, 3].map(a => cr(q[0][a], q[1][a], q[2][a], q[3][a], k / 40))); }
    raw.push(P[m - 1].slice()); const acc = [0]; for (let i = 1; i < raw.length; i++) acc.push(acc[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][2] - raw[i - 1][2]));
    const L = acc[acc.length - 1], N = Math.round(L / GAP), ds = L / N, X = [], Y = [], Z = [], W = [], H = [];
    for (let i = 0, j = 0; i <= N; i++) { const s = Math.min(L, i * ds); while (j < raw.length - 2 && acc[j + 1] < s) j++; const t = (s - acc[j]) / (acc[j + 1] - acc[j] || 1), a = raw[j], b = raw[j + 1]; X.push(lerp(a[0], b[0], t)); Y.push(lerp(a[1], b[1], t)); Z.push(lerp(a[2], b[2], t)); W.push(lerp(a[3], b[3], t)); }
    for (let i = 0; i <= N; i++) { const a = Math.max(0, i - 1), b = Math.min(N, i + 1); H.push(Math.atan2(X[b] - X[a], Z[b] - Z[a])); }
    const jumps = def.jumps || [], idx = i => clamp(i, 0, N);
    const jumpAt = s => { for (const j of jumps) if (s >= j.s && s <= j.s + j.len) return j.h * Math.pow((s - j.s) / j.len, 1.4); return 0; };
    // 굽은 정도 (1/m). + 는 오른쪽으로 굽는다
    const bend = s => { const i = idx(Math.floor(s / ds)), a = H[idx(i - 2)], b = H[idx(i + 2)]; return -Math.atan2(Math.sin(b - a), Math.cos(b - a)) / (4 * ds); };
    // 양 끝을 넘어가면 그 방향으로 곧게 잇는다
    function path(s, d, o) {
      const q = clamp(s, 0, L), f = q / ds, i = Math.min(N - 1, Math.floor(f)), j = i + 1, t = f - i, dh = Math.atan2(Math.sin(H[j] - H[i]), Math.cos(H[j] - H[i]));
      o.h = H[i] + dh * t; o.w = lerp(W[i], W[j], t); o.y = lerp(Y[i], Y[j], t) + jumpAt(q); o.x = lerp(X[i], X[j], t) - Math.cos(o.h) * d + Math.sin(o.h) * (s - q); o.z = lerp(Z[i], Z[j], t) + Math.sin(o.h) * d + Math.cos(o.h) * (s - q); return o;
    }
    // 가장 가까운 길. hint 근처부터 찾아서, 다른 구간이 가까이 지나는 곳에서도 달리던 길을 놓치지 않는다
    function locate(x, z, hint, o) {
      let best = -1, bd = 1e18; const see = i => { if (i < 0 || i > N) return; const dx = x - X[i], dz = z - Z[i], q = dx * dx + dz * dz; if (q < bd) { bd = q; best = i; } };
      if (hint >= 0) for (let k = -20; k <= 20; k++) see(hint + k);
      if (best < 0 || bd > (W[best] + 30) ** 2) { bd = 1e18; for (let i = 0; i <= N; i++) see(i); }
      let i = best; if (i === N || (i > 0 && (x - X[i]) * Math.sin(H[i]) + (z - Z[i]) * Math.cos(H[i]) < 0)) i--;
      const j = i + 1, dx = x - X[i], dz = z - Z[i], ex = X[j] - X[i], ez = Z[j] - Z[i], n = Math.hypot(ex, ez), t = clamp((dx * ex + dz * ez) / (n * n), 0, 1);
      o.i = best; o.s = (i + t) * ds; o.d = (-dx * ez + dz * ex) / n; o.w = lerp(W[i], W[j], t); o.y = lerp(Y[i], Y[j], t) + jumpAt(o.s); return o;
    }

    /* 눈에 띄는 지형. 산길(한쪽은 암벽, 한쪽은 낭떠러지), 협곡 위의 다리(hole: 상판이 끊긴 구간), 기찻길 */
    const passes = def.passes || [], bridges = (def.bridges || []).map(b => { const m = path((b.s0 + b.s1) / 2, 0, {}); return { ...b, x: m.x, y: m.y, z: m.z, fx: Math.sin(m.h), fz: Math.cos(m.h), half: (b.s1 - b.s0) / 2 }; });
    const bridgeAt = s => bridges.find(b => s >= b.s0 && s <= b.s1) || null, onBridge = s => !!bridgeAt(s), holeAt = s => bridges.some(b => b.hole && s > b.hole[0] && s < b.hole[1]), passAt = s => passes.find(p => s >= p.s0 && s <= p.s1) || null;
    // 떨어질 수 있는 쪽. -1 왼쪽, 1 오른쪽, 2 양쪽, 0 없음
    const drop = s => { if (onBridge(s)) return 2; const p = passAt(s); return p ? p.cliff : 0; };
    let train = null; if (def.train) { const c = path(def.train.s, 0, {}); train = { s: def.train.s, x: c.x, y: c.y, z: c.z, h: c.h, dx: -Math.cos(c.h), dz: Math.sin(c.h), a: def.train.left, b: def.train.right }; } // 기차는 왼쪽(-a)에서 오른쪽(+b)으로 지난다

    /* 지형: 길 가까이는 길 높이를 따르고, 멀어질수록 깎아지른 바위산(메사)이 된다 */
    const r = random(def.seed || 7), ph = [r() * 6, r() * 6, r() * 6, r() * 6];
    const wave = (x, z) => Math.sin(x * 0.023 + ph[0]) + Math.cos(z * 0.019 + ph[1]) + Math.sin((x + z) * 0.035 + ph[2]) * 0.6 + Math.cos((x - z) * 0.051 + ph[3]) * 0.4;
    const mesa = (x, z) => { const v = wave(x, z), e = Math.sin(x * 0.19 + z * 0.13) * 0.06 + Math.sin(z * 0.23 - x * 0.11) * 0.05; return v * 1.6 + smooth(0.35, 0.55, v + e) * 15 + smooth(1.1, 1.28, v + e) * 17 + smooth(1.75, 1.9, v + e) * 15; };
    const x0 = Math.min(...X) - MARGIN, z0 = Math.min(...Z) - MARGIN, nx = Math.ceil((Math.max(...X) + MARGIN - x0) / CELL) + 1, nz = Math.ceil((Math.max(...Z) + MARGIN - z0) / CELL) + 1, G = new Float32Array(nx * nz);
    function shape(x, z, y, edge, i) {
      const s = i * ds + clamp((x - X[i]) * Math.sin(H[i]) + (z - Z[i]) * Math.cos(H[i]), -4, 4);
      passes.forEach(p => { const k = smooth(p.s0 - 12, p.s0 + 4, s) * (1 - smooth(p.s1 - 4, p.s1 + 14, s)); if (!k) return; const d = -(x - X[i]) * Math.cos(H[i]) + (z - Z[i]) * Math.sin(H[i]); y += d * p.cliff > 0 ? -k * p.drop * smooth(1.2, 7.5, edge) : k * p.rise * smooth(3.4, 10, edge) * (1 - smooth(34, 48, edge)); });
      bridges.forEach(b => { const dx = x - b.x, dz = z - b.z, along = Math.abs(dx * b.fx + dz * b.fz), across = Math.abs(dx * b.fz - dz * b.fx); if (along < b.half) y = lerp(y, b.y - b.depth, (1 - smooth(b.half - 9, b.half - 0.5, along)) * (1 - smooth(78, 100, across)) * (onBridge(s) ? 1 : smooth(4, 20, edge))); });
      if (train) { const dx = x - train.x, dz = z - train.z, u = dx * train.dx + dz * train.dz, v = Math.abs(dx * train.dz - dz * train.dx), out = Math.max(-train.a - u, u - train.b); if (out < 0) y = lerp(train.y - 0.12, y, smooth(4, 13, v)); else y += 8.5 * smooth(-1, 5, out) * (1 - smooth(9, 22, out)) * (1 - smooth(5, 16, v)) * smooth(5, 14, edge) + lerp(train.y - y, 0, Math.max(smooth(0, 10, out), smooth(4, 13, v))); }
      return y;
    }
    const near = []; for (let i = 0; i <= N; i += 3) near.push(i);
    for (let b = 0; b < nz; b++) {
      const z = z0 + b * CELL, row = near.filter(i => Math.abs(Z[i] - z) < 190); // 먼 길은 높이에 거의 영향이 없다
      for (let a = 0; a < nx; a++) {
        const x = x0 + a * CELL; let sum = 0, y = 0, edge = 1e9, at = 0;
        for (const i of row) { const q = (x - X[i]) ** 2 + (z - Z[i]) ** 2, w = 1 / (q * q + 20); sum += w; y += Y[i] * w; const e = Math.sqrt(q) - W[i]; if (e < edge) { edge = e; at = i; } }
        G[b * nx + a] = shape(x, z, y / sum - 0.55 + mesa(x, z) * smooth(9, 46, edge), edge, at);
      }
    }
    // 화면의 삼각형과 같은 면에서 높이를 읽는다
    function terrain(x, z) {
      const u = clamp((x - x0) / CELL, 0, nx - 1.001), v = clamp((z - z0) / CELL, 0, nz - 1.001), a = Math.floor(u), b = Math.floor(v), s = u - a, t = v - b, k = b * nx + a, p = G[k], q = G[k + 1], w = G[k + nx], e = G[k + nx + 1];
      return s + t < 1 ? p + (q - p) * s + (w - p) * t : e + (w - e) * (1 - s) + (q - e) * (1 - t);
    }
    // 갓길의 높이. e: 길 가장자리에서 떨어진 거리. 낭떠러지 쪽은 둔덕 없이 바로 꺾여 내려간다
    const shoulder = (e, y, g, cliff) => { const k = e / SHOULDER; return cliff ? lerp(y, g, smooth(0.2, 1, k)) : lerp(y, g, k) + RIDGE * Math.sin(Math.PI * clamp(k, 0, 1)) ** 2; };
    const _q = {}, isCliff = (s, d) => { const p = passAt(s); return !!p && d * p.cliff > 0; };
    // q: 같은 자리(또는 바로 옆)를 locate 한 결과, y: 차의 높이. 다리 밑으로 떨어진 차는 상판이 아니라 협곡 바닥을 밟는다
    function ground(x, z, q, y) {
      locate(x, z, q.i, _q); const e = Math.abs(_q.d) - _q.w; if (onBridge(_q.s)) return e <= LIP && !holeAt(_q.s) && !(y < _q.y - 1.4) ? _q.y : terrain(x, z);
      return e <= 0 ? _q.y : e < SHOULDER ? shoulder(e, _q.y, terrain(x, z), isCliff(_q.s, _q.d)) : terrain(x, z);
    }

    /* 지름길: 길의 두 지점을 잇는 흙길. near: 가장 가까운 자리 { u 따라간 거리, d 떨어진 거리 }, at: u 지점의 위치 */
    let trail = null; if (def.trail) {
      const t = def.trail, a = path(t.from, 0, {}), b = path(t.to, 0, {}), C = [[a.x - Math.sin(a.h) * 10, a.z - Math.cos(a.h) * 10], [a.x, a.z], ...t.mid, [b.x, b.z], [b.x + Math.sin(b.h) * 10, b.z + Math.cos(b.h) * 10]], pts = [{ x: a.x, z: a.z, u: 0 }]; for (let i = 1; i < C.length - 2; i++) for (let k = 1; k <= 24; k++) { const x = cr(C[i - 1][0], C[i][0], C[i + 1][0], C[i + 2][0], k / 24), z = cr(C[i - 1][1], C[i][1], C[i + 1][1], C[i + 2][1], k / 24), l = pts[pts.length - 1]; pts.push({ x, z, u: l.u + Math.hypot(x - l.x, z - l.z) }); }
      trail = { from: t.from, to: t.to, w: t.w, pts, len: pts[pts.length - 1].u, near(x, z) { let d = 1e9, u = 0; for (const p of pts) { const q = Math.hypot(p.x - x, p.z - z); if (q < d) { d = q; u = p.u; } } return { u, d }; }, at(u) { return pts.find(p => p.u >= u) || pts[pts.length - 1]; } };
    }
    // 구조물을 놓지 않는 자리: 기찻길, 지름길, 협곡
    const reserved = (x, z, rad) => (train && Math.abs((x - train.x) * train.dz - (z - train.z) * train.dx) < 3.6 + rad && Math.abs((x - train.x) * train.dx + (z - train.z) * train.dz) < Math.max(train.a, train.b) + 14) || (trail && trail.near(x, z).d < trail.w + 0.5 + rad) || bridges.some(b => Math.abs((x - b.x) * b.fx + (z - b.z) * b.fz) < b.half + rad && Math.abs((x - b.x) * b.fz - (z - b.z) * b.fx) < 102);
    const steep = s => onBridge(s) || passes.some(p => s > p.s0 - 12 && s < p.s1 + 12);

    /* 급한 커브 바깥쪽의 고철 난간. 부딪히면 안쪽으로 밀려난다. 낭떠러지와 다리에는 난간이 없다 */
    const rails = [], sharp = [-1, 1].map(e => { const on = []; for (let i = 0; i <= N; i++) { const s = i * ds; let hit = false; for (let k = -5; k <= 5; k++) if (-Math.sign(bend((i + k) * ds)) === e && Math.abs(bend((i + k) * ds)) > 0.019) hit = true; if (drop(s) === 2 || drop(s) === e || (trail && (e > 0) === (def.trail.side > 0) && (Math.abs(s - trail.from) < 9 || Math.abs(s - trail.to) < 9))) hit = false; on.push(hit); } for (let i = 1, from = -1; i <= N; i++) { if (on[i] && !on[i - 1]) from = i; if (from >= 0 && (!on[i] || i === N)) { rails.push({ s0: from * ds, s1: i * ds, side: e }); from = -1; } } return on; });
    const railAt = (s, side) => sharp[side < 0 ? 0 : 1][idx(Math.floor(s / ds))];

    /* 길가의 구조물. r: 부딪히는 둥근 기둥의 반지름. 약탈자 야영지(camps)와 무너진 도시(ruins) 구간에 모여 있다 */
    const props = [], q = {}, within = (list, s) => (list || []).some(([a, b]) => s >= a && s <= b), inCamp = s => within(def.camps, s), inRuins = s => s >= (def.ruins || [0, 0])[0] && s < (def.ruins || [0, 0])[1];
    const gap = (x, z) => { locate(x, z, -1, q); return Math.abs(q.d) - q.w; }, flat = (x, z, k) => Math.max(Math.abs(terrain(x + k, z) - terrain(x - k, z)), Math.abs(terrain(x, z + k) - terrain(x, z - k))) < k * 0.9, free = (x, z, rad) => !reserved(x, z, rad) && props.every(p => Math.hypot(p.x - x, p.z - z) > p.space + rad);
    const put = (kind, x, z, rad, turn, o = {}) => { let y = 1e9; for (let i = 0; i < 6; i++) y = Math.min(y, terrain(x + Math.cos(i) * rad * 0.7, z + Math.sin(i) * rad * 0.7)); const p = { kind, x, z, y, turn, r: rad, space: rad, tone: r(), size: 0.85 + r() * 0.4, ...o }; props.push(p); return p; };
    const beside = (s, e, d) => { const w = path(s, 0, {}).w; return path(s, e * (w + d), {}); };
    for (let s = 6; s < L; s += 13) for (const e of [-1, 1]) { if (!inRuins(s) || steep(s) || r() < 0.12) continue; const c = beside(s, e, 11 + r() * 5); if (gap(c.x, c.z) < 9 || !flat(c.x, c.z, 4) || !free(c.x, c.z, 5.6)) continue; put('ruin', c.x, c.z, 5.2, c.h - e * Math.PI / 2, { space: 5.8 }); }
    for (let s = 20; s < L - 8; s += 11) for (const e of [-1, 1]) { const camp = inCamp(s), k = r(); if (k > (camp ? 0.8 : 0.1) || steep(s) || inRuins(s)) continue; const c = beside(s, e, 6.5 + r() * 3), kind = r() < 0.66 ? 'shack' : r() < 0.5 ? 'tower' : 'tank', rad = kind === 'tower' ? 1.7 : 2.9; if (gap(c.x, c.z) < 5.6 || !flat(c.x, c.z, 3) || !free(c.x, c.z, rad + 0.6)) continue; put(kind, c.x, c.z, rad, c.h - e * Math.PI / 2 + (r() - 0.5) * 0.4, { space: rad + 0.7 }); }
    for (let s = 30; s < L - 8; s += 46) { const e = Math.round(s / 46) % 2 ? 1 : -1, c = beside(s, e, 4.2); if (steep(s) || railAt(s, e) || gap(c.x, c.z) < 3.6 || !free(c.x, c.z, 0.5)) continue; put('pole', c.x, c.z, 0.3, c.h, { space: 0.6 }); }
    (def.signs || []).forEach(([s, e, kind]) => { const c = beside(s, e, kind === 'billboard' ? 7.5 : 4); if (gap(c.x, c.z) > 2 && free(c.x, c.z, 1)) put(kind, c.x, c.z, 1.1, c.h + Math.PI, { space: 2.2 }); });
    for (let i = 0; i < 12000 && props.length < 900; i++) {
      const x = x0 + 14 + r() * ((nx - 1) * CELL - 28), z = z0 + 14 + r() * ((nz - 1) * CELL - 28), e = gap(x, z), k = r(); if (e < 3.8 || e > 70 || (e > 34 && r() < 0.6) || !flat(x, z, 2)) continue;
      const camp = inCamp(q.s) || inRuins(q.s), kind = e < 14 && camp && k < 0.5 ? ['wreck', 'tires', 'drums', 'totem'][Math.floor(r() * 4)] : e < 12 && k < 0.1 ? 'totem' : e < 16 && k < 0.2 ? 'wreck' : k < 0.5 ? 'rock' : k < 0.68 ? 'cactus' : k < 0.84 ? 'bush' : k < 0.95 ? 'deadtree' : 'bones', rad = { wreck: 1.7, tires: 1, drums: 0.9, totem: 0.5, rock: 1.3, cactus: 0.45, bush: 0.3, deadtree: 0.4, bones: 1.2 }[kind];
      if (e < rad + 3.4 || !free(x, z, rad)) continue; put(kind, x, z, rad, r() * 6.28, { space: rad + 0.4, size: kind === 'rock' ? 0.8 + r() * r() * 1.6 : 0.8 + r() * 0.5 });
    }
    props.forEach(p => { if (p.kind === 'rock') p.r = 1.15 * p.size; });
    const _p = {}, grid = new Map(), cellOf = (x, z) => Math.floor(x / 8) * 1000 + Math.floor(z / 8); props.forEach(p => { const c = cellOf(p.x, p.z); if (!grid.has(c)) grid.set(c, []); grid.get(c).push(p); });
    // near: 같은 자리를 locate 한 결과. 난간을 볼 때만 쓴다. y: 차의 높이. 낭떠러지 아래로 떨어지는 차는 길가의 물건에 걸리지 않는다
    function collide(x, z, rad, near, y) {
      if (near) { const e = Math.sign(near.d), over = Math.abs(near.d) + rad * 0.75 - near.w - RAIL; if (railAt(near.s, e) && over > 0 && over < rad + 1.2) { const h = path(near.s, 0, _p).h; return { nx: e * Math.cos(h), nz: -e * Math.sin(h), depth: over, rail: true }; } }
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const list = grid.get(cellOf(x + a * 8, z + b * 8)); if (list) for (const p of list) { const dx = x - p.x, dz = z - p.z, n = Math.hypot(dx, dz), depth = p.r + rad - n; if (depth > 0 && !(y > p.y + 6)) return { nx: n ? dx / n : 1, nz: n ? dz / n : 0, depth, p }; } } return null;
    }
    return { def, L, N, ds, X, Y, Z, W, H, start: def.start || 0, finish: def.finish, checkpoints: def.checkpoints || [], passes, bridges, onBridge, bridgeAt, holeAt, drop, isCliff, shoulder, steep, train, trail, reserved, signals: [], jumps, rails, random, path, bend, locate, terrain, ground, collide, props, grid: { G, nx, nz, x0, z0 } };
  }

  /* ------------------------------ 화면 ------------------------------ */
  function createRaceTrack() {
    let group = null, T = null, built = null, roadMat = null, rampMat = null;
    // 2스테이지와 같은 갈라진 아스팔트. 가장자리에 모래가 밀려와 있다
    function roadTexture() {
      const t = window.ApexRideMap.asphalt(true), c = t.image, w = c.width, h = c.height, g = c.getContext('2d'), r = random(5);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, q = 40 + r() * 120, k = g.createRadialGradient(x, y, 0, x, y, q); k.addColorStop(0, 'rgba(150,112,80,.42)'); k.addColorStop(1, 'rgba(150,112,80,0)'); g.fillStyle = k; g.fillRect(x - q, y - q, q * 2, q * 2); }
      [0, 1].forEach(e => { for (let i = 0; i < 170; i++) { const y = r() * h, q = 16 + r() * r() * 84, x = e ? w : 0; [y, y - h, y + h].forEach(v => { const k = g.createRadialGradient(x, v, q * 0.45, x, v, q); k.addColorStop(0, 'rgba(160,122,90,.95)'); k.addColorStop(1, 'rgba(160,122,90,0)'); g.fillStyle = k; g.fillRect(x - q, v - q, q * 2, q * 2); }); } });
      t.anisotropy = 16; return t;
    }
    const geo = (pos, idx, { uv, col } = {}) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };

    function build() {
      const M = window.ApexRaceLook.materials(), { G, nx, nz, x0, z0 } = T.grid, p = {}, add = (m, cast = false) => { m.receiveShadow = true; m.castShadow = cast; m.updateMatrix(); m.matrixAutoUpdate = false; group.add(m); return m; };
      roadMat = roadMat || new THREE.MeshStandardMaterial({ map: roadTexture(), roughness: 0.93 }); rampMat = rampMat || new THREE.MeshStandardMaterial({ color: 0xe8b020, roughness: 0.7, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
      const tone = (a, b) => { const y = G[b * nx + a], at = (i, j) => G[clamp(b + j, 0, nz - 1) * nx + clamp(a + i, 0, nx - 1)]; return clamp(0.92 + (y - (at(-2, 0) + at(2, 0) + at(0, -2) + at(0, 2)) / 4) * 0.09, 0.55, 1.12); }; // 움푹한 곳은 어둡게
      // 협곡 바닥과 낭떠러지 아래는 깊을수록 어둡고 보랏빛이 돈다
      const deep = []; [...T.bridges, ...T.passes].forEach(q => { for (let s = q.s0; s <= q.s1; s += 18) { const c = T.path(s, 0, {}); deep.push([c.x, c.y - 3, c.z]); } }); const shade = (x, y, z) => { let k = 0; for (const c of deep) { const d = c[1] - y; if (d > 0) k = Math.max(k, Math.min(1, d / 26) * clamp(1.6 - Math.hypot(x - c[0], z - c[2]) / 110, 0, 1)); } return k; };
      const B = 24; for (let b0 = 0; b0 < nz - 1; b0 += B) for (let a0 = 0; a0 < nx - 1; a0 += B) { // 땅을 조각내서 보이는 곳만 그린다. 경계의 밝기가 이어지도록 법선은 격자에서 바로 구한다
        const pos = [], idx = [], col = [], nor = [], w = Math.min(B, nx - 1 - a0), h = Math.min(B, nz - 1 - b0); let far = true;
        for (let b = b0; b <= b0 + h; b++) for (let a = a0; a <= a0 + w; a++) { const y = G[b * nx + a], t = tone(a, b), k = shade(x0 + a * CELL, y, z0 + b * CELL), at = (i, j) => G[clamp(b + j, 0, nz - 1) * nx + clamp(a + i, 0, nx - 1)], n = [at(-1, 0) - at(1, 0), CELL * 2, at(0, -1) - at(0, 1)], l = Math.hypot(...n); pos.push(x0 + a * CELL, y, z0 + b * CELL); col.push(t * (1 - 0.56 * k), t * (1 - 0.62 * k), t * (1 - 0.34 * k)); nor.push(n[0] / l, n[1] / l, n[2] / l); }
        for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) { const k = b * (w + 1) + a, q = k + w + 1; idx.push(k, q, k + 1, k + 1, q, q + 1); }
        const cx = x0 + (a0 + w / 2) * CELL, cz = z0 + (b0 + h / 2) * CELL; for (let i = 0; i <= T.N && far; i += 6) if (Math.hypot(T.X[i] - cx, T.Z[i] - cz) < 150) far = false; if (far) continue;
        const g = geo(pos, idx, { col }); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); add(new THREE.Mesh(g, M.land), true);
      }
      // 길과 갓길. 점프대 끝은 앞뒤로 두 줄을 넣어 뚝 끊긴 면을 만들고, 끊긴 다리와 쇠줄 다리(철판을 따로 깐다)에는 길을 그리지 않는다
      const rows = []; for (let i = 0; i <= T.N; i++) rows.push(i * T.ds); T.jumps.forEach(j => rows.push(j.s + 0.001, j.s + j.len - 0.001, j.s + j.len + 0.001)); T.bridges.forEach(b => { rows.push(b.s0, b.s1); if (b.hole) rows.push(...b.hole); }); rows.sort((a, b) => a - b);
      const bare = (a, b) => { const q = T.bridgeAt((a + b) / 2); return !!q && (q.kind === 'rope' || T.holeAt((a + b) / 2)); }, LEN = 30, C = 7;
      for (let k0 = 0; k0 < rows.length - 1; k0 += LEN) {
        const part = rows.slice(k0, k0 + LEN + 1), rp = [], ru = [], ri = []; part.forEach((s, k) => { [-1, 1].forEach(e => { T.path(s, 0, p); T.path(s, e * p.w, p); rp.push(p.x, p.y, p.z); ru.push(e < 0 ? 0 : 1, s / 11); }); if (k && !bare(part[k - 1], s)) { const a = (k - 1) * 2, b = k * 2; ri.push(a, a + 1, b, a + 1, b + 1, b); } }); if (ri.length) add(new THREE.Mesh(geo(rp, ri, { uv: ru }), roadMat));
        const sp = [], si = [], sc = []; [-1, 1].forEach(e => { const o = sp.length / 3; part.forEach((s, k) => { for (let i = 0; i < C; i++) { const f = i / (C - 1) * SHOULDER; T.path(s, 0, p); const cliff = T.isCliff(s, e); T.path(s, e * (p.w + f), p); sp.push(p.x, T.shoulder(f, p.y, T.terrain(p.x, p.z), cliff) + (i === C - 1 ? 0.03 : 0), p.z); sc.push(0.98, 0.98, 0.98); if (k && i && !(T.onBridge(s) && T.onBridge(part[k - 1]))) { const a = o + (k - 1) * C + i - 1, b = o + k * C + i - 1; si.push(...(e > 0 ? [a, a + 1, b, a + 1, b + 1, b] : [a + 1, a, b + 1, a, b, b + 1])); } } }); }); if (si.length) add(new THREE.Mesh(geo(sp, si, { col: sc }), M.land));
      }
      T.jumps.forEach(j => { // 점프대 바닥의 노란 화살표
        const pos = [], idx = [], n = 5, q = {}; for (let i = 0; i < n; i++) [-1, 1].forEach(e => { const c = pos.length / 3; [0, 1].forEach(v => [0, 0.5, 1].forEach(k => { const s = Math.min(j.s + j.len - 0.05, j.s + (i + v * 0.5 + (1 - k) * 0.45) * j.len / n); T.path(s, 0, q); T.path(s, e * (q.w - 0.8) * k, q); pos.push(q.x, q.y + 0.05, q.z); })); [[0, 1, 3], [1, 4, 3], [1, 2, 4], [2, 5, 4]].forEach(t => idx.push(...t.map(v => v + c))); }); add(new THREE.Mesh(geo(pos, idx), rampMat)).renderOrder = 1;
      });
      if (T.trail) { // 지름길: 바퀴에 다져져 짙어진 흙길
        const pos = [], idx = [], col = [], { pts, w } = T.trail, A = 9; pts.forEach((c, k) => { const n = pts[Math.min(k + 1, pts.length - 1)], l = pts[Math.max(k - 1, 0)], h = Math.atan2(n.x - l.x, n.z - l.z); for (let i = 0; i < A; i++) { const v = i / (A - 1) * 2 - 1, x = c.x - Math.cos(h) * v * w, z = c.z + Math.sin(h) * v * w, t = Math.abs(Math.abs(v) - 0.42) < 0.14 ? 0.56 : Math.abs(v) > 0.95 ? 0.95 : 0.74; pos.push(x, T.ground(x, z, { i: -1 }) + (Math.abs(v) > 0.95 ? 0.02 : 0.08), z); col.push(t, t, t); if (k && i) { const a = (k - 1) * A + i - 1, b = k * A + i - 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } } });
        // 길과 겹치는 양 끝은 그리지 않는다
        const keep = []; for (let i = 0; i < idx.length; i += 3) { const v = idx[i] * 3, q = T.locate(pos[v], pos[v + 2], -1, {}); if (Math.abs(q.d) > q.w - 0.2) keep.push(idx[i], idx[i + 1], idx[i + 2]); } add(new THREE.Mesh(geo(pos, keep, { col }), M.land));
      }
      window.ApexRaceWasteland.build(T, group, M); group.updateMatrixWorld(true);
    }
    function buildArena({ arenaGroup, stage }) {
      while (arenaGroup.children.length) arenaGroup.remove(arenaGroup.children[0]);
      if (built !== stage) { if (group) group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); group = new THREE.Group(); T = plan(stage.track); built = stage; build(); } // 재도전 때는 다시 만들지 않는다
      arenaGroup.add(group);
    }
    return {
      isRide: true, // 걸어 다니는 전투 쪽(fps-system.js)이 이 맵에는 적·상자·표적을 놓지 않게 하는 표시
      ARENA_RADIUS: 60, buildArena, get track() { return T; }, updateArena() {}, getRaycastMeshes: () => [], getFloorHeightAt: () => ({ y: 0 }), resolveCircleCollision: () => ({ hitWall: false })
    };
  }
  window.ApexRaceTrack = { plan, createRaceTrack };
})();
