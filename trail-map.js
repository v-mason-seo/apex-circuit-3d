/* =========================================================================
   TRAIL MAP — 방과 문이 없는 야외 스테이지. 정글에서 사막으로 이어지는 길 하나를 앞(-Z)으로 나아간다
   - plan(seed, map): 넓은 구역과 그 사이 고갯길을 한 줄로 잇는다. THREE 를 쓰지 않아 tools/check-stages.mjs 에서도 돌린다.
   - createTrailSystem(): 3D 로 세운다. dungeon-map.js 의 시스템과 같은 함수를 내놓으므로 전투·이동 코드는 어느 쪽인지 몰라도 된다.
   - 구역은 rooms, 고갯길은 halls 로 내놓는다. 왼쪽·오른쪽 끝은 앞으로 간 거리 s(= -z)에 따라 정해지고, 그 바깥은 비탈과 절벽이다.
   - 구역의 바닥은 높이 0, 고갯길만 둥글게 솟아 다음 구역이 고개를 넘는 순간 보인다.
   스테이지 파일의 map: { kind: 'trail', dry: [사막이 시작되는 구역, 다 마르는 구역], areas: [{ name, kind, len, half, set, gate, bog, item }] }
     kind start 시작 / combat 전투 / elite 정예 / rest 쉼터 / boss 보스,  set 아래 SETS 의 소품 묶음
     gate: 다 처치해야 걷히는 장애물('thorn' 가시덤불, 'storm' 모래 폭풍),  bog: 독늪 수,  item: 바위 위에 놓을 강화 아이템
   ========================================================================= */
(() => {
  'use strict';
  const STEP = 0.5, PASS = 7, CHUNK = 24, rng = seed => { let s = (seed % 2147483646) + 1; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
  const hash = (i, j) => { const q = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return q - Math.floor(q); };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = ss(0, 1, x - i), v = ss(0, 1, y - j); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v); };

  // 구역에 놓는 소품: [종류, 비중]. 크기는 아래 SIZE
  const SETS = {
    grove:  [['trunk', 4], ['rock', 3], ['log', 2], ['stump', 2]],
    marsh:  [['trunk', 3], ['rock', 2], ['stump', 3], ['log', 2]],
    ruins:  [['column', 4], ['wall', 4], ['trunk', 1], ['rock', 1]],
    scrub:  [['rock', 3], ['dead', 3], ['boulder', 2], ['log', 1]],
    bones:  [['rib', 4], ['boulder', 3], ['skull', 1], ['cactus', 1]],
    wrecks: [['wreck', 4], ['box', 3], ['boulder', 2], ['cactus', 1]],
    spires: [['spire', 4], ['boulder', 3], ['cactus', 2], ['rib', 1]],
    oasis:  [['palm', 4], ['rock', 2]],
    arena:  [['spire', 1]]
  };
  // 둥근 것은 r, 네모난 것은 [긴 쪽, 짧은 쪽]. h: 높이 범위
  const SIZE = {
    trunk: { r: [.8, 1.25], h: [13, 18] }, rock: { r: [1.2, 2.1], h: [1.3, 2.6] }, stump: { r: [.9, 1.3], h: [.7, 1.0] }, log: { box: [[5, 7.5], [1.2, 1.5]], h: [1.1, 1.3] }, column: { r: [.7, .85], h: [2.2, 5.5] }, wall: { box: [[4, 6.5], [1, 1.2]], h: [1.5, 3] }, palm: { r: [.45, .55], h: [7, 9.5] },
    dead: { r: [.45, .6], h: [5, 7] }, boulder: { r: [1.4, 2.6], h: [1.5, 3.2] }, cactus: { r: [.5, .6], h: [3, 4.6] }, rib: { r: [.55, .7], h: [5.5, 7.5] }, skull: { r: [2.2, 2.5], h: [2.8, 3.2] }, spire: { r: [1.4, 2.1], h: [7, 12] }, wreck: { box: [[5, 6], [2.4, 2.6]], h: [1.7, 1.72] }, box: { box: [[5.8, 6.2], [2.5, 2.6]], h: [2.5, 2.6] }
  };

  /* ------------------------------ 1. 길 그리기 (THREE 없이) ------------------------------ */
  function plan(seed, map) {
    const R = rng(seed), rooms = [], halls = [], segs = []; let s = 0, x = 0, depth = 0, turn = R() < .5 ? -1 : 1;
    map.areas.forEach((a, i) => {
      if (i) { const len = 27 + R() * 8, to = x + turn * (7 + R() * 8), g = { s0: s, s1: s + len, xa: x, xb: to, half: PASS, hump: 1.5 + R() * 1.9, pass: true }; turn = Math.abs(to) > 26 ? -Math.sign(to) : R() < .3 ? turn : -turn; segs.push(g); halls.push({ id: `p${i}`, isHall: true, name: '고갯길', s0: s, s1: s + len, rooms: [i - 1, i], theme: 'trail' }); s += len; x = to; }
      const boss = a.kind === 'boss', len = a.len || 50, to = boss ? x : x + (R() - .5) * 12; if (a.kind === 'combat' || a.kind === 'elite') depth++;
      segs.push({ s0: s, s1: s + len, xa: x, xb: to, half: a.half || 20, hump: 0, boss });
      rooms.push({ id: i, kind: a.kind, main: true, theme: 'trail', name: a.name, set: a.set, gate: a.gate || null, item: a.item || null, bogs: a.bog || 0, depth: boss ? depth + 1 : Math.max(1, depth), s0: s, s1: s + len, h: 60, key: null, doors: [], props: [], free: [], loose: [], items: [], pads: [] });
      s += len; x = to;
    });
    const end = s, n = Math.ceil(end / STEP) + 1, left = new Float32Array(n), right = new Float32Array(n), high = new Float32Array(n), k0 = R() * 900;
    let q = 0; for (let i = 0; i < n; i++) {
      const at = Math.min(end, i * STEP); while (q < segs.length - 1 && at > segs[q].s1) q++; const g = segs[q], t = (at - g.s0) / (g.s1 - g.s0), c = mix(g.xa, g.xb, ss(0, 1, t)), open = g.pass ? 0 : ss(0, 9, at - g.s0) * ss(0, 9, g.s1 - at), w = PASS + (g.half - PASS) * open, amp = g.boss ? .6 : .6 + 2.6 * open;
      left[i] = c - w - (noise(at * .11 + k0, 3.3) - .5) * 2 * amp; right[i] = c + w + (noise(at * .11 + k0, 9.7) - .5) * 2 * amp; high[i] = g.pass ? g.hump * Math.sin(Math.PI * t) ** 2 : 0;
    }
    const look = (T, v) => { const f = clamp(v, 0, end) / STEP, i = Math.min(n - 2, Math.floor(f)); return mix(T[i], T[i + 1], f - i); };
    const L = { seed, rooms, halls, end, map, leftAt: v => look(left, v), rightAt: v => look(right, v), highAt: v => look(high, v), barriers: [] };
    rooms.concat(halls).forEach(z => {
      z.z0 = -z.s1; z.z1 = -z.s0; z.cz = (z.z0 + z.z1) / 2; z.d = z.s1 - z.s0; let a = 1e9, b = -1e9; for (let v = z.s0; v <= z.s1; v += 1) { a = Math.min(a, L.leftAt(v)); b = Math.max(b, L.rightAt(v)); } z.x0 = a; z.x1 = b;
      if (z.kind === 'boss') { const c = segs[segs.length - 1].xa, w = segs[segs.length - 1].half * .74; z.cx = c; z.x0 = c - w; z.x1 = c + w; z.z0 += 7; z.z1 -= 7; } else z.cx = (L.leftAt(-z.cz) + L.rightAt(-z.cz)) / 2; z.w = z.x1 - z.x0; // 보스가 머무는 네모
    });
    const door = (rm, v, nz) => rm.doors.push({ x: (L.leftAt(v) + L.rightAt(v)) / 2, z: -v, nx: 0, nz, alongX: false, roomId: rm.id });
    rooms.forEach(rm => { if (rm.id < rooms.length - 1) door(rm, rm.s1, -1); if (rm.id) door(rm, rm.s0, 1); });
    const first = rooms[0]; L.spawn = { x: (L.leftAt(12) + L.rightAt(12)) / 2, y: 1.72, z: -12, heading: Math.PI };
    rooms.forEach(rm => fill(L, rm, R));
    rooms.forEach(rm => { if (rm.gate) L.barriers.push({ roomId: rm.id, kind: rm.gate, s: rm.s1 + 3, shut: true }); if (rm.kind === 'boss') L.barriers.push({ roomId: rm.id, kind: 'rocks', s: rm.s0 - 2.5, shut: false, behind: true }); });
    const di = map.dry || [0, 0]; L.dry = [rooms[di[0]].s0, rooms[di[1]].s0 + 1]; L.spawnRoom = first; return L;
  }
  const isBox = p => p.r === undefined;
  const reach = p => (isBox(p) ? Math.hypot(p.w, p.d) / 2 : p.r);
  function inProp(p, x, z, m) { return isBox(p) ? Math.abs(x - p.x) < p.w / 2 + m && Math.abs(z - p.z) < p.d / 2 + m : Math.hypot(x - p.x, z - p.z) < p.r + m; }
  function fill(L, rm, R) {
    const range = ([a, b]) => a + R() * (b - a), mid = v => (L.leftAt(v) + L.rightAt(v)) / 2, clear = (x, z, r, gap) => x - r - 2 > L.leftAt(-z) && x + r + 2 < L.rightAt(-z) && !rm.props.some(p => (p.flat ? Math.hypot(x - p.x, z - p.z) < p.r + r + .6 : Math.hypot(x - p.x, z - p.z) < reach(p) + r + gap)) && !(rm.kind === 'start' && Math.hypot(x - L.spawn.x, z - L.spawn.z) < r + 9);
    const spot = (r, gap, edge = 7) => { for (let t = 0; t < 60; t++) { const v = rm.s0 + edge + r + R() * (rm.d0 - 2 * (edge + r)), x = mix(L.leftAt(v), L.rightAt(v), R()); if (clear(x, -v, r, gap)) return { x, z: -v }; } return null; };
    rm.d0 = rm.s1 - rm.s0; const put = p => { Object.assign(p, isBox(p) ? { x0: p.x - p.w / 2, x1: p.x + p.w / 2, z0: p.z - p.d / 2, z1: p.z + p.d / 2 } : { w: undefined, x0: p.x - p.r, x1: p.x + p.r, z0: p.z - p.r, z1: p.z + p.r }); rm.props.push(p); return p; };
    // 올라설 수 있는 바위 단과 비탈, 그 옆의 도약대. 단 위에는 아이템을 놓는다
    const dry = L.map.dry && rm.id >= L.map.dry[0] + 1;
    if (rm.kind === 'combat' || rm.kind === 'elite') for (let k = 0; k < (rm.d0 > 54 ? 2 : 1); k++) {
      const f = spot(5.6, 2.2, 9); if (!f) continue; const h = 1.7 + R() * .6, side = R() < .5 ? -1 : 1, sx = side * 4.6;
      put({ kind: 'deck', x: f.x, z: f.z, w: 5.4, d: 5.4, h, dry }); put({ kind: 'slope', x: f.x + sx, z: f.z, w: 3.8, d: 3, h, ramp: [-side, 0], dry });
      if (k === 0 && rm.item) rm.items.push({ kind: rm.item, x: f.x, y: h, z: f.z });
      const pz = f.z + 4.6, px = f.x; if (px - 1.5 > L.leftAt(-pz) && px + 1.5 < L.rightAt(-pz)) { rm.pads.push({ x: px, z: pz, vy: 13.5 }); rm.props.push({ kind: 'pad', flat: true, pad: true, x: px, z: pz, r: 1.3, h: 0, x0: px - 1.3, x1: px + 1.3, z0: pz - 1.3, z1: pz + 1.3 }); }
    }
    for (let k = 0; k < rm.bogs; k++) { const r = 2.6 + R() * 1.6, f = spot(r, 1.4, 9); if (f) rm.props.push({ kind: 'acid', flat: true, x: f.x, z: f.z, r, h: 0, x0: f.x - r, x1: f.x + r, z0: f.z - r, z1: f.z + r }); }
    const set = SETS[rm.set] || SETS.grove, sum = set.reduce((a, q) => a + q[1], 0), area = rm.d0 * (L.rightAt(rm.s0 + rm.d0 / 2) - L.leftAt(rm.s0 + rm.d0 / 2)), want = rm.kind === 'boss' ? 6 : Math.round(area / (rm.kind === 'start' || rm.kind === 'rest' ? 170 : 115));
    for (let k = 0; k < want; k++) {
      let r0 = R() * sum, kind = set[0][0]; for (const [n, w] of set) { r0 -= w; if (r0 <= 0) { kind = n; break; } } const Z = SIZE[kind], h = range(Z.h), turnBox = R() < .5;
      const body = Z.box ? { w: range(Z.box[0]), d: range(Z.box[1]) } : { r: range(Z.r) }; if (Z.box && turnBox) { const t = body.w; body.w = body.d; body.d = t; }
      const r = Z.box ? Math.hypot(body.w, body.d) / 2 : body.r, f = spot(r, rm.kind === 'boss' ? 6 : 2.6); if (f) put({ kind, ...f, ...body, h });
    }
    for (let v = rm.s0 + 1.5; v < rm.s1 - 1; v += 1.6) for (let x = L.leftAt(v) + 1.6; x < L.rightAt(v) - 1.5; x += 1.6) { if (rm.props.some(p => inProp(p, x, -v, 1))) continue; if (rm.kind === 'boss' && (x < rm.x0 + 1 || x > rm.x1 - 1 || -v < rm.z0 + 1 || -v > rm.z1 - 1)) continue; rm.free.push({ x, z: -v, door: Math.min(v - rm.s0, rm.s1 - v) + 2 }); }
    const loose = { combat: 4, elite: 5, rest: 1, start: 2, boss: 0 }[rm.kind] || 0; for (let t = 0; t < 60 && rm.loose.length < loose; t++) { const f = rm.free[Math.floor(R() * rm.free.length)]; if (!f || f.door < 7 || Math.hypot(f.x - mid(-f.z), 0) < 2 || rm.loose.some(o => Math.hypot(o.x - f.x, o.z - f.z) < 4) || (rm.kind === 'start' && Math.hypot(f.x - L.spawn.x, f.z - L.spawn.z) < 8)) continue; rm.loose.push({ x: f.x, z: f.z, kind: R() < .65 ? 'barrel' : 'crate' }); }
  }
  // 입구에서 출구까지 몸(반지름 0.6)이 지나갈 수 있는지 1m 칸으로 확인한다
  function walkable(L, rm) {
    const x0 = Math.floor(Math.min(...[0, .25, .5, .75, 1].map(t => L.leftAt(mix(rm.s0, rm.s1, t))))) - 6, W = 80, D = Math.floor(rm.s1 - rm.s0), ok = (i, j) => { const v = rm.s0 + j + .5, x = x0 + i; return x > L.leftAt(v) + .6 && x < L.rightAt(v) - .6 && !rm.props.some(p => !p.flat && !p.ramp && p.kind !== 'deck' && inProp(p, x, -v, .6)) && !rm.props.some(p => p.kind === 'acid' && inProp(p, x, -v, .2)) && !rm.props.some(p => (p.kind === 'deck' || p.ramp) && inProp(p, x, -v, .6)); };
    const seen = new Uint8Array(W * D), q = []; for (let i = 0; i < W; i++) if (ok(i, 0)) { seen[i] = 1; q.push([i, 0]); }
    while (q.length) { const [i, j] = q.pop(); if (j === D - 1) return true; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= W || v >= D || seen[v * W + u] || !ok(u, v)) return; seen[v * W + u] = 1; q.push([u, v]); }); } return false;
  }

  /* ------------------------------ 2. 3D 로 세우기 ------------------------------ */
  function createTrailSystem() {
    let L = null, root = null, physics = null, bounds = { minX: -100, maxX: 100, minZ: -100, maxZ: 100, width: 200, length: 200 }, chunks = [], rays = [], solids = [], cells = [], dome = null, motes = null, clock = 0, here = 0, biome = 0;
    const trash = [], mats = {}, M = (id, make) => mats[id] || (mats[id] = make()), uTime = { value: 0 }, uDry = { value: null }, boxes = [];

    // 색과 흔들림(uv.x)을 정점에 담아 한 덩어리로 모은다
    class Tris {
      constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; this.q = new THREE.Color(); this.v = new THREE.Vector3(); this.w = new THREE.Vector3(); this.m = new THREE.Matrix4(); this.nm = new THREE.Matrix3(); this.e = new THREE.Euler(); this.r = new THREE.Quaternion(); this.s = new THREE.Vector3(); }
      hex(h) { this.q.set(h).convertSRGBToLinear(); return this.q; }
      // o: { x, y, z, s | sx·sy·sz, rx, ry, rz, c 색, sway 흔들림, dark 아래쪽을 어둡게 하는 정도 }
      add(g, o) {
        const c = this.hex(o.c), cr = c.r, cg = c.g, cb = c.b, k = o.s || 1, P = g.attributes.position, N = g.attributes.normal, b = this.p.length / 3, dark = o.dark === undefined ? .25 : o.dark;
        this.m.compose(this.w.set(o.x, o.y, o.z), this.r.setFromEuler(this.e.set(o.rx || 0, o.ry || 0, o.rz || 0)), this.s.set(o.sx || k, o.sy || k, o.sz || k)); this.nm.getNormalMatrix(this.m);
        for (let i = 0; i < P.count; i++) { this.v.fromBufferAttribute(P, i).applyMatrix4(this.m); this.p.push(this.v.x, this.v.y, this.v.z); this.v.fromBufferAttribute(N, i).applyMatrix3(this.nm).normalize(); this.n.push(this.v.x, this.v.y, this.v.z); const f = 1 - dark * (.5 - this.v.y * .5); this.c.push(cr * f, cg * f, cb * f); this.u.push(o.sway || 0, 0); }
        if (g.index) for (let i = 0; i < g.index.count; i++) this.i.push(b + g.index.getX(i)); else for (let i = 0; i < P.count; i++) this.i.push(b + i); return this;
      }
      box(x, y, z, w, h, d, c, ry = 0, rx = 0, rz = 0) { return this.add(G.box, { x, y, z, sx: w, sy: h, sz: d, c, ry, rx, rz }); }
      // 밑점 a 에서 끝점 b 로 가는 기둥
      limb(a, b, ra, rb, c, seg = 7, sway = 0) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length() || 1, g = new THREE.CylinderGeometry(rb, ra, len, seg, 1, true); g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.multiplyScalar(1 / len)))); const o = A.add(B).multiplyScalar(.5); this.add(g, { x: o.x, y: o.y, z: o.z, c, sway }); g.dispose(); return this; }
      // 휘어진 잎 하나: 뿌리에서 yaw 쪽으로 뻗으며 처진다
      blade(x, y, z, yaw, len, wide, rise, drop, c, sway = .4, seg = 3) {
        const col = this.hex(c), r = col.r, g = col.g, bl = col.b, sx = Math.sin(yaw), sz = Math.cos(yaw), b = this.p.length / 3;
        for (let i = 0; i <= seg; i++) { const t = i / seg, h = y + rise * t - drop * t * t, w = wide * Math.sin(Math.PI * (.18 + .82 * t)) * .5 + .01, px = x + sx * len * t, pz = z + sz * len * t, k = .72 + .4 * t; [-1, 1].forEach(q => { this.p.push(px + sz * w * q, h - (q ? .06 * wide : 0), pz - sx * w * q); this.n.push(sz * q * .35, .93, -sx * q * .35); this.c.push(r * k, g * k, bl * k); this.u.push(sway * t, 0); }); if (i) { const a = b + i * 2; this.i.push(a - 2, a - 1, a, a, a - 1, a + 1); } }
        return this;
      }
      mesh(mat, cast, recv, rank) {
        if (!this.p.length) return null; const g = new THREE.BufferGeometry(); [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['uv', this.u, 2]].forEach(([k, a, s]) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s))); g.setIndex(this.i); trash.push(g);
        const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = recv; m.renderOrder = rank; m.matrixAutoUpdate = false; return m;
      }
    }

    /* ---- 바탕 도형 ---- */
    const G = {};
    function shapes() {
      if (G.box) return; G.box = new THREE.BoxGeometry(1, 1, 1); G.cone = new THREE.ConeGeometry(1, 1, 7).translate(0, .5, 0); G.cyl = new THREE.CylinderGeometry(1, 1, 1, 10).translate(0, .5, 0); G.ring = new THREE.TorusGeometry(1, .12, 6, 14); G.ball = new THREE.SphereGeometry(1, 10, 7);
      const lump = (detail, amt, flat, k) => { let g = new THREE.IcosahedronGeometry(1, detail); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), f = 1 - amt * hash(Math.round(x * 31) + k * 17, Math.round(y * 37) + Math.round(z * 41)); P.setXYZ(i, x * f, y * f, z * f); } if (flat) g.computeVertexNormals(); return g; };
      G.rocks = [0, 1, 2, 3].map(k => lump(1, .34, true, k)); G.blobs = [0, 1, 2, 3].map(k => lump(1, .24, false, k + 9));
    }

    /* ---- 재질: 땅은 높이·기울기·거리로 정글의 풀과 사막의 모래를 섞는다 ---- */
    const LAND = `vec3 p = vToonPos, dn = cross(dFdx(p), dFdy(p)); float up = abs(dn.y) / max(length(dn), 1e-9), big = toonNoise(p.xz * 0.05), mid = toonNoise(p.xz * 0.23 + 7.0), fine = toonNoise(p.xz * 1.15);
      float dry = smoothstep(uDry.x, uDry.y, -p.z + (big - 0.5) * 46.0), path = vColor.r, shade = vColor.g;
      vec3 grass = mix(vec3(0.040, 0.105, 0.022), vec3(0.085, 0.185, 0.032), smoothstep(0.35, 0.65, big)); grass = mix(grass, vec3(0.135, 0.215, 0.040), smoothstep(0.58, 0.64, mid) * 0.55); grass *= 1.0 - 0.28 * smoothstep(0.60, 0.66, fine);
      vec3 mud = mix(vec3(0.120, 0.072, 0.036), vec3(0.185, 0.118, 0.058), smoothstep(0.45, 0.55, mid)); mud *= 1.0 - 0.22 * smoothstep(0.62, 0.68, fine);
      vec3 green = mix(grass, mud, smoothstep(0.42, 0.58, path + (mid - 0.5) * 0.5)), bank = mix(vec3(0.060, 0.050, 0.034), vec3(0.120, 0.100, 0.062), smoothstep(0.4, 0.6, toonNoise(vec2((p.x + p.z) * 0.5, p.y * 1.1)))); bank = mix(bank, vec3(0.050, 0.120, 0.026), smoothstep(0.50, 0.58, toonNoise(p.xz * 0.4 + p.y * 0.35)) * 0.8);
      green = mix(bank, green, smoothstep(0.58, 0.72, up));
      vec3 sand = mix(vec3(0.400, 0.232, 0.118), vec3(0.520, 0.325, 0.172), smoothstep(0.35, 0.65, big)); sand *= 0.90 + 0.16 * smoothstep(0.45, 0.60, mid); sand *= 1.0 - 0.13 * smoothstep(0.60, 0.72, sin(p.x * 1.1 + p.z * 2.6 + big * 16.0) * 0.5 + 0.5) * (1.0 - path); sand *= 1.0 - 0.14 * path;
      float h = p.y * 0.42 + toonNoise(p.xz * 0.06) * 2.6, band = toonNoise(vec2(floor(h * 1.6), 3.7)), crack = smoothstep(0.66, 0.74, toonNoise(vec2((p.x + p.z) * 0.55, p.y * 0.10)));
      vec3 rock = mix(vec3(0.215, 0.072, 0.036), vec3(0.450, 0.185, 0.085), band); rock *= 1.0 - 0.35 * smoothstep(0.80, 0.95, fract(h * 1.6)); rock *= 1.0 - 0.42 * crack;
      diffuseColor.rgb = mix(green, mix(rock, sand, smoothstep(0.62, 0.76, up)), dry) * shade;`;
    const landMat = () => M('land', () => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }); m.onBeforeCompile = sh => { sh.uniforms.uDry = uDry; sh.fragmentShader = 'uniform vec2 uDry;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n{ ${LAND} }`); }; m.customProgramCacheKey = () => 'trail-land'; return m; });
    const solidMat = () => M('solid', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, metalness: 0 }));
    const leafMat = () => M('leaf', () => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, metalness: 0, side: THREE.DoubleSide }); m.onBeforeCompile = sh => { sh.uniforms.uTime = uTime; sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float w = uTime * 1.5 + position.x * 0.21 + position.z * 0.17; transformed += vec3(sin(w), sin(w * 1.7) * 0.25, cos(w * 0.8)) * uv.x * 0.32; }'); }; m.customProgramCacheKey = () => 'trail-leaf'; return m; });
    const glowMat = () => M('glow', () => new THREE.MeshBasicMaterial({ vertexColors: true }));
    const rayMat = () => M('ray', () => new THREE.MeshBasicMaterial({ color: 0xff00ff, side: THREE.DoubleSide }));
    const poolMat = () => M('pool', () => window.ApexHive.poolMaterial((id, size, draw) => { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }));

    /* ---- 땅의 높이. d: 길 가장자리에서 바깥으로 나간 거리 ---- */
    const dryAt = s => ss(L.dry[0], L.dry[1], s);
    function landY(x, s, d, side) {
      const base = L.highAt(s); if (d <= 0) return base; const k = L.seed % 97, a = noise(x * .06 + k, s * .06), b = noise(x * .025 - k, s * .025 + 5), t = dryAt(s);
      const wet = 2.5 * ss(0, 1.5, d) + (3.5 + 5 * a) * ss(1.2, 13, d) + 10 * b * ss(10, 48, d), H = 5 + 11 * noise(s * .035 + side * 40, k), dune = H * (.58 * ss(0, 1.3, d) + .42 * ss(3, 4.4, d)) + 7 * (b - .25) * ss(9, 50, d);
      return base + mix(wet, dune, t);
    }
    const place = (x, s) => { const c = clamp(s, 0, L.end), l = L.leftAt(c), r = L.rightAt(c), end = Math.max(0, -s, s - L.end), d = Math.max(l - x, x - r, end); return landY(x, s, d, x < (l + r) / 2 ? -1 : 1); };
    // 줄마다 왼쪽 비탈 → 길 → 오른쪽 비탈 순서로 점을 놓은 격자
    function grid(step, offs, inner) {
      const A = 46, rows = Math.ceil((L.end + A * 2) / step) + 1, cols = offs.length * 2 + inner - 1, pos = new Float32Array(rows * cols * 3), col = new Float32Array(rows * cols * 3);
      for (let j = 0; j < rows; j++) {
        const s = -A + j * step, c = clamp(s, 0, L.end), l = L.leftAt(c), r = L.rightAt(c), end = Math.max(0, -s, s - L.end), mid = (l + r) / 2;
        for (let i = 0; i < cols; i++) {
          const inL = i < offs.length, inR = i >= cols - offs.length, d = inL ? offs[offs.length - 1 - i] : inR ? offs[i - cols + offs.length] : 0, x = inL ? l - d : inR ? r + d : mix(l, r, (i - offs.length + 1) / inner), q = (j * cols + i) * 3, out = Math.max(d, end), y = landY(x, s, out, i < cols / 2 ? -1 : 1);
          pos[q] = x; pos[q + 1] = y; pos[q + 2] = -s; const edge = Math.min(x - l, r - x); col[q] = out > 0 ? 0 : 1 - ss(1.6, 5.2, Math.abs(x - mid)); col[q + 1] = out > 0 ? mix(.62, 1, ss(.2, 2.6, out)) : mix(.66, 1, ss(0, 2.4, edge)); col[q + 2] = 1;
        }
      }
      return { rows, cols, pos, col, step, A };
    }
    function buildLand() {
      const g = grid(2, [0, .45, 1.1, 1.9, 3, 4.2, 6, 9, 14, 21, 30, 42, 58], 9), nor = new Float32Array(g.pos.length), P = g.pos, at = (i, j) => (clamp(j, 0, g.rows - 1) * g.cols + clamp(i, 0, g.cols - 1)) * 3;
      for (let j = 0; j < g.rows; j++) for (let i = 0; i < g.cols; i++) { const a = at(i - 1, j), b = at(i + 1, j), c = at(i, j - 1), d = at(i, j + 1), ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[c], vy = P[d + 1] - P[c + 1], vz = P[d + 2] - P[c + 2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const n = Math.hypot(nx, ny, nz) * (ny < 0 ? -1 : 1) || 1, q = at(i, j); nor[q] = nx / n; nor[q + 1] = ny / n; nor[q + 2] = nz / n; }
      const ray = grid(4, [0, 1.3, 4.4, 14, 42], 1);
      const cut = (q, mat, n0, c) => { const per = CHUNK / q.step, j0 = Math.round((c * CHUNK - 48 + q.A) / q.step), a = Math.max(0, j0), b = Math.min(q.rows - 1, j0 + per); if (b <= a) return null; const idx = []; for (let j = 0; j < b - a; j++) for (let i = 0; i < q.cols - 1; i++) { const v = j * q.cols + i; idx.push(v, v + 1, v + q.cols, v + 1, v + q.cols + 1, v + q.cols); } const geo = new THREE.BufferGeometry(), sub = (T, s) => new THREE.BufferAttribute(T.slice(a * q.cols * s, (b + 1) * q.cols * s), s); geo.setAttribute('position', sub(q.pos, 3)); if (n0) { geo.setAttribute('normal', sub(nor, 3)); geo.setAttribute('color', sub(q.col, 3)); } geo.setIndex(idx); geo.computeBoundingSphere(); trash.push(geo); return new THREE.Mesh(geo, mat); };
      chunks.forEach((ch, c) => { const m = cut(g, landMat(), true, c); if (m) { m.receiveShadow = true; m.renderOrder = 12; m.matrixAutoUpdate = false; ch.group.add(m); } const r = cut(ray, rayMat(), false, c); if (r) { r.visible = false; r.userData.surfaceMat = 'dirt'; root.add(r); r.updateMatrixWorld(true); ch.rays.push(r); } });
    }
    const chunkOf = s => chunks[clamp(Math.floor((s + 48) / CHUNK), 0, chunks.length - 1)];

    /* ---- 판정용 도형: 화면에는 그리지 않고 탄·시야에만 쓴다 ---- */
    function addSolid(p) {
      const wood = ['trunk', 'log', 'stump', 'dead', 'palm', 'cactus'].includes(p.kind), surf = wood ? 'wood' : ['wreck', 'box'].includes(p.kind) ? 'metal' : 'concrete', ch = chunkOf(-p.z), ray = (g, x, y, z, sx, sy, sz) => { const m = new THREE.Mesh(g, rayMat()); m.visible = false; m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.userData.surfaceMat = surf; root.add(m); m.updateMatrixWorld(true); ch.rays.push(m); return m; };
      const b = { cx: p.x, cz: p.z, hx: isBox(p) ? p.w / 2 : p.r, hz: isBox(p) ? p.d / 2 : p.r, rad: reach(p), round: !isBox(p), cos: 1, sin: 0, yaw: 0, baseY: 0, topY: p.h, matType: surf, destructible: false, isGlass: false, isBreachWall: false, broken: false, hp: 1, maxHp: 1, mesh: null, isProp: true, ramp: p.ramp || null, step: p.kind === 'stump' || p.kind === 'log' };
      if (p.ramp) { const n = 5; for (let i = 0; i < n; i++) { const t = (i + .5) / n - .5, h = p.h * (i + 1) / n; ray(G.box, p.x + p.ramp[0] * t * p.w, h / 2, p.z, p.w / n, h, p.d); } } else b.mesh = b.round ? ray(G.cyl, p.x, 0, p.z, p.r * .94, p.h, p.r * .94) : ray(G.box, p.x, p.h / 2, p.z, p.w, p.h, p.d);
      boxes.push(b); const a = Math.floor((-p.z - b.hz - 3) / 8), z = Math.floor((-p.z + b.hz + 3) / 8); for (let i = Math.max(0, a); i <= z; i++) (cells[i] = cells[i] || []).push(b);
    }
    const NONE = [], near = z => cells[Math.floor(-z / 8)] || NONE;

    /* ---- 그리기 ---- */
    const LEAF = ['#3f8a2c', '#2f7430', '#5a9c2e', '#24623a', '#76a832'], BARK = ['#6a4a30', '#57402c', '#7a5636'], STONE = ['#8b8f7c', '#7a7f6c', '#9b9c86'], SAND = ['#c9803f', '#b56a36', '#d99654', '#a85a30'], BONEC = '#eadfc2';
    function trunk(B, F, R, x, y, z, r, h) { // 판근이 달린 큰 나무
      const c = BARK[Math.floor(R() * 3)], lx = (R() - .5) * 2.2, lz = (R() - .5) * 2.2, top = [x + lx, y + h * .8, z + lz]; B.limb([x, y - .5, z], [x + lx * .4, y + h * .42, z + lz * .4], r, r * .66, c, 8); B.limb([x + lx * .4, y + h * .42, z + lz * .4], top, r * .66, r * .36, c, 7);
      for (let i = 0; i < 5; i++) { const a = i * 1.256 + R(), q = r * (1.45 + R() * .5); B.limb([x + Math.cos(a) * q, y - .25, z + Math.sin(a) * q], [x + Math.cos(a) * r * .55, y + 1.5 + R(), z + Math.sin(a) * r * .55], r * .2, r * .34, c, 5); }
      const n = 5; for (let i = 0; i < n; i++) { const a = i / n * 6.28 + R(), q = i ? 2.2 + R() * 1.8 : 0, s = 2.5 + R() * 1.5, px = top[0] + Math.cos(a) * q, pz = top[2] + Math.sin(a) * q, py = top[1] + (i ? R() * 1.6 - .8 : 1.7); if (i) B.limb([x + lx * .7, y + h * .62, z + lz * .7], [px, py, pz], r * .26, r * .12, c, 5); F.add(G.blobs[i % 4], { x: px, y: py, z: pz, sx: s, sy: s * .62, sz: s, ry: R() * 6, c: LEAF[Math.floor(R() * 5)], sway: .35, dark: .62 }); }
      for (let i = 0; i < 3; i++) { const a = R() * 6.28, q = 1.6 + R() * 1.8, len = 2.5 + R() * 4; F.limb([top[0] + Math.cos(a) * q, top[1], top[2] + Math.sin(a) * q], [top[0] + Math.cos(a) * q, top[1] - len, top[2] + Math.sin(a) * q], .05, .03, '#4f7a2a', 4, .5); }
    }
    function palm(B, F, R, x, y, z, r, h) { let a = [x, y - .3, z]; const lx = (R() - .5) * 2.6, lz = (R() - .5) * 2.6, n = 5; for (let i = 1; i <= n; i++) { const t = i / n, b = [x + lx * t * t, y + h * t, z + lz * t * t]; B.limb(a, b, r * (1.05 - t * .45), r * (.85 - t * .4), i % 2 ? '#8a6a44' : '#7a5a38', 7); a = b; } for (let i = 0; i < 9; i++) F.blade(a[0], a[1], a[2], i / 9 * 6.28 + R() * .3, 3.6 + R(), 1.1, 1.4, 3.4, LEAF[i % 5], .8, 5); for (let i = 0; i < 3; i++) B.add(G.ball, { x: a[0] + Math.cos(i * 2.1) * .35, y: a[1] - .3, z: a[2] + Math.sin(i * 2.1) * .35, s: .24, c: '#7a4a24' }); }
    function fern(F, R, x, y, z, k = 1) { const n = 6, c = LEAF[Math.floor(R() * 5)], a0 = R() * 6; for (let i = 0; i < n; i++) F.blade(x, y, z, a0 + i / n * 6.28, (1 + R() * .5) * k, .42 * k, (1 + R() * .3) * k, .85 * k, c, .25); }
    function tuft(F, R, x, y, z, dry) { const c = dry ? ['#b9a04a', '#a08a3a', '#c9b05a'][Math.floor(R() * 3)] : LEAF[Math.floor(R() * 5)]; for (let i = 0; i < 4; i++) F.blade(x, y, z, R() * 6.28, .28 + R() * .2, .1, .5 + R() * .45, .12, c, .3, 2); }
    function cactus(B, R, x, y, z, r, h) { const c = ['#4a6a42', '#557548'][Math.floor(R() * 2)]; B.add(G.cyl, { x, y: y - .2, z, sx: r * .8, sy: h * .92, sz: r * .8, c }); B.add(G.ball, { x, y: y + h * .72 + .2 * h, z, sx: r * .8, sy: r * .8, sz: r * .8, c }); const a = R() * 6; [0, 2.6].forEach((o, i) => { const q = a + o, hx = Math.cos(q), hz = Math.sin(q), y0 = y + h * (.36 + i * .14), l = r * 2; B.limb([x, y0, z], [x + hx * l, y0 + .1, z + hz * l], r * .42, r * .42, c, 7); B.limb([x + hx * l, y0, z + hz * l], [x + hx * l, y0 + h * .3, z + hz * l], r * .42, r * .36, c, 7); B.add(G.ball, { x: x + hx * l, y: y0 + h * .3, z: z + hz * l, s: r * .36, c: i ? '#e85a8a' : c }); }); }
    function rock(B, R, x, y, z, r, h, c, sink = .3) { B.add(G.rocks[Math.floor(R() * 4)], { x, y: y + h * .5 - sink * .5, z, sx: r * 1.12, sy: h * .62 + sink * .5, sz: r * 1.12, ry: R() * 6, c, dark: .4 }); }
    // 지층이 쌓인 사막 바위
    function strata(B, R, x, y, z, r, h, cap = 1.25) { const n = Math.max(2, Math.round(h / 1.5)); for (let i = 0; i < n; i++) { const t = i / (n - 1), q = r * (i === n - 1 ? cap : 1.05 - t * .42 + (i % 2) * .1), a = h / n; B.add(G.rocks[i % 4], { x: x + (R() - .5) * .2, y: y + a * (i + .5), z: z + (R() - .5) * .2, sx: q, sy: a * .86, sz: q, ry: R() * 6, c: SAND[i % 4], dark: .35 }); } }
    function rib(B, x, y, z, r, h, dir) { let a = [x, y - .5, z]; for (let i = 1; i <= 6; i++) { const t = i / 6, b = [x + dir * (Math.sin(t * 2.4) * .9 - t * .2) * h * .42, y + h * Math.sin(t * 1.72), z]; B.limb(a, b, r * (1 - t * .7) * .8, r * (.86 - t * .7) * .8 + .04, BONEC, 7); a = b; } }
    function skull(B, GL, R, x, y, z, r, h) { const a = R() * .8 - .4, sx = Math.sin(a), cz = Math.cos(a), at = (f, u, s) => ({ x: x + sx * f + cz * s, y: y + u, z: z + cz * f - sx * s }), c = BONEC; B.add(G.blobs[1], { ...at(-.3, h * .55, 0), sx: r * .95, sy: h * .56, sz: r, ry: a, c }); B.add(G.blobs[2], { ...at(r * .75, h * .3, 0), sx: r * .62, sy: h * .32, sz: r * .7, ry: a, c: '#dccfae' }); [-1, 1].forEach(s => { B.add(G.ball, { ...at(r * .5, h * .66, s * r * .48), s: r * .27, c: '#1a1210' }); const p = at(-.1, h * .85, s * r * .7), q = at(r * .3, h * 1.45, s * r * 1.5); B.limb([p.x, p.y, p.z], [q.x, q.y, q.z], r * .2, .04, '#c9b88e', 6); for (let i = 0; i < 4; i++) { const t = at(r * (1.35 - i * .2), .25, s * r * (.2 + i * .1)); B.add(G.cone, { x: t.x, y: t.y + .5, z: t.z, sx: .12, sy: .7, sz: .12, rx: Math.PI, c }); } }); }
    function wreck(B, GL, R, p) { // 모래에 반쯤 묻힌 차
      const long = p.w > p.d, W = long ? p.w : p.d, D = long ? p.d : p.w, ry = long ? 0 : Math.PI / 2, c = ['#a34a2e', '#4a7a86', '#b08a3a', '#7a7f78'][Math.floor(R() * 4)], at = (u, y, v, w, h, d, col) => B.box(p.x + (long ? u : v), y, p.z + (long ? v : u), w, h, d, col, ry, 0, 0); at(0, .62, 0, W, .75, D, c); at(-W * .08, 1.25, 0, W * .46, .7, D * .86, c); at(-W * .08, 1.28, 0, W * .48, .46, D * .7, '#20262a'); at(-W * .08, 1.28, 0, W * .38, .46, D * .88, '#20262a'); at(-W * .08, p.h - .06, 0, W * .5, .12, D * .9, '#6a3a28'); at(W * .5, .6, 0, .18, .3, D * .95, '#3a3634'); [-1, 1].forEach(s => [-1, 1].forEach(t => B.add(G.cyl, { x: p.x + (long ? s * W * .32 : t * D * .48 - .15), y: .42, z: p.z + (long ? t * D * .48 - .15 : s * W * .32), sx: .46, sy: .3, sz: .46, rx: long ? Math.PI / 2 : 0, rz: long ? 0 : -Math.PI / 2, c: '#1d1a1a' }))); B.add(G.rocks[0], { x: p.x + (long ? -W * .5 : 0), y: 0, z: p.z + (long ? 0 : -W * .5), sx: long ? 1.2 : 1.6, sy: .7, sz: long ? 1.6 : 1.2, c: '#c98a4a', dark: .1 });
    }
    function crate(B, R, p) { const c = ['#b5532c', '#3f7f88', '#c0962e'][Math.floor(R() * 3)], long = p.w > p.d; B.box(p.x, p.h / 2, p.z, p.w - .1, p.h, p.d - .1, c); const n = 8, W = long ? p.w : p.d; for (let i = 0; i < n; i++) { const u = -W / 2 + (i + .5) * W / n; B.box(p.x + (long ? u : 0), p.h / 2, p.z + (long ? 0 : u), long ? .16 : p.w, p.h - .3, long ? p.d : .16, '#2c2622'); } [0.08, p.h - .08].forEach(y => B.box(p.x, y, p.z, p.w + .04, .18, p.d + .04, '#4a3a30')); }
    function prop(p, B, F, GL, PL, R) {
      switch (p.kind) {
        case 'trunk': trunk(B, F, R, p.x, 0, p.z, p.r, p.h); fern(F, R, p.x + p.r + .7, 0, p.z + .5, .9); fern(F, R, p.x - p.r - .6, 0, p.z - .6, .8); break;
        case 'palm': palm(B, F, R, p.x, 0, p.z, p.r, p.h); break;
        case 'rock': rock(B, R, p.x, 0, p.z, p.r, p.h, STONE[Math.floor(R() * 3)]); F.add(G.blobs[1], { x: p.x, y: p.h * .9, z: p.z, sx: p.r * .7, sy: .22, sz: p.r * .7, c: '#5a8a2c', dark: .5 }); for (let i = 0; i < 3; i++) { const a = R() * 6.28; tuft(F, R, p.x + Math.cos(a) * p.r * 1.1, 0, p.z + Math.sin(a) * p.r * 1.1, dryAt(-p.z) > .5); } break;
        case 'stump': B.add(G.cyl, { x: p.x, y: -.1, z: p.z, sx: p.r, sy: p.h + .1, sz: p.r, c: '#5e432c' }); B.add(G.cyl, { x: p.x, y: p.h - .02, z: p.z, sx: p.r * .86, sy: .04, sz: p.r * .86, c: '#c29a62', dark: 0 }); B.add(G.cyl, { x: p.x, y: p.h, z: p.z, sx: p.r * .45, sy: .04, sz: p.r * .45, c: '#a07a48', dark: 0 }); fern(F, R, p.x + p.r, 0, p.z, .6); break;
        case 'log': { const long = p.w > p.d, W = (long ? p.w : p.d) / 2, r = (long ? p.d : p.w) / 2, q = s => [p.x + (long ? s * W : 0), r * .92, p.z + (long ? 0 : s * W)]; B.limb(q(-1), q(1), r, r * .9, '#63472e', 9); [-1, 1].forEach(s => { const e = q(s); B.add(G.cyl, { x: e[0] - (long ? .05 : 0), y: e[1], z: e[2] - (long ? 0 : .05), sx: r * .9, sy: .1, sz: r * .9, rx: long ? 0 : Math.PI / 2, rz: long ? -Math.PI / 2 : 0, c: '#b98d58', dark: 0 }); }); for (let i = 0; i < 4; i++) { const t = (R() - .5) * 1.7, e = q(t); F.add(G.blobs[i], { x: e[0], y: r * 1.8, z: e[2], sx: .7, sy: .18, sz: .7, c: '#5f952e' }); } for (let i = 0; i < 3; i++) { const e = q(R() * 1.6 - .8), o = (R() < .5 ? -1 : 1) * (r + .1); B.add(G.cyl, { x: e[0] + (long ? 0 : o), y: r, z: e[2] + (long ? o : 0), sx: .24, sy: .07, sz: .24, c: '#e8a04a' }); } break; }
        case 'column': { const c = STONE[Math.floor(R() * 3)]; B.box(p.x, .2, p.z, p.r * 2.5, .44, p.r * 2.5, c); const n = Math.round((p.h - .4) / .95); for (let i = 0; i < n; i++) B.add(G.cyl, { x: p.x + (R() - .5) * .1, y: .42 + i * .95, z: p.z + (R() - .5) * .1, sx: p.r * (.86 - (i % 2) * .06), sy: .9, sz: p.r * (.86 - (i % 2) * .06), ry: R(), c }); if (p.h > 4) B.box(p.x, .42 + n * .95 + .2, p.z, p.r * 2.4, .42, p.r * 2.4, c, R() * .3); F.add(G.blobs[0], { x: p.x, y: p.h * .9, z: p.z, sx: p.r, sy: .25, sz: p.r, c: '#5a8a2c' }); for (let i = 0; i < 4; i++) { const a = R() * 6.28; F.limb([p.x + Math.cos(a) * p.r * .95, p.h * .9, p.z + Math.sin(a) * p.r * .95], [p.x + Math.cos(a) * p.r, p.h * (.2 + R() * .4), p.z + Math.sin(a) * p.r], .07, .03, '#4f8a2c', 4); } break; }
        case 'wall': { const long = p.w > p.d, W = long ? p.w : p.d, n = Math.round(W / 1.25), m = Math.max(2, Math.round(p.h / .62)); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { if (j === m - 1 && R() < .4) continue; const u = -W / 2 + (i + .5) * W / n + (j % 2 ? .12 : -.12), h = p.h / m; B.box(p.x + (long ? u : 0), h * (j + .5), p.z + (long ? 0 : u), long ? W / n - .05 : p.w - .06 + R() * .1, h - .04, long ? p.d - .06 + R() * .1 : W / n - .05, STONE[Math.floor(R() * 3)]); } for (let i = 0; i < 4; i++) { const u = (R() - .5) * W * .9; F.add(G.blobs[i], { x: p.x + (long ? u : 0), y: p.h * .93, z: p.z + (long ? 0 : u), sx: .7, sy: .24, sz: .7, c: '#4f8a2c' }); } [.35, -.3].forEach((u, i) => GL.box(p.x + (long ? u * W : (i ? -1 : 1) * p.w * .52), p.h * .5, p.z + (long ? (i ? -1 : 1) * p.d * .52 : u * W), long ? .5 : .05, .5, long ? .05 : .5, '#6affc8')); break; }
        case 'dead': { let a = [p.x, -.3, p.z]; const c = '#8a6e56', lx = R() - .5, lz = R() - .5; for (let i = 1; i <= 3; i++) { const b = [p.x + lx * i * .7 + (i % 2) * .3, p.h * i / 3.4, p.z + lz * i * .7]; B.limb(a, b, p.r * (1.1 - i * .25), p.r * (.85 - i * .24), c, 6); if (i > 1 || R() < .5) for (let k = 0; k < 2; k++) { const q = R() * 6.28, e = [b[0] + Math.cos(q) * 1.7, b[1] + .8 + R(), b[2] + Math.sin(q) * 1.7]; B.limb(b, e, p.r * .3, .05, c, 5); B.limb(e, [e[0] + Math.cos(q + .8) * .8, e[1] + .7, e[2] + Math.sin(q + .8) * .8], .07, .02, c, 4); } a = b; } break; }
        case 'boulder': strata(B, R, p.x, -.2, p.z, p.r * .98, p.h + .2, .9); break;
        case 'spire': strata(B, R, p.x, -.2, p.z, p.r, p.h, 1.35); break;
        case 'cactus': cactus(B, R, p.x, 0, p.z, p.r, p.h); break;
        case 'rib': rib(B, p.x, 0, p.z, p.r, p.h, p.x < (L.leftAt(-p.z) + L.rightAt(-p.z)) / 2 ? 1 : -1); break;
        case 'skull': skull(B, GL, R, p.x, 0, p.z, p.r, p.h); break;
        case 'wreck': wreck(B, GL, R, p); break;
        case 'box': crate(B, R, p); break;
        case 'deck': { const C = p.dry ? SAND : STONE; B.box(p.x, p.h / 2, p.z, p.w - .2, p.h - .02, p.d - .2, C[1]); B.box(p.x, p.h - .12, p.z, p.w, .26, p.d, C[2]); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28, u = clamp(Math.cos(a) * 1.5, -1, 1), v = clamp(Math.sin(a) * 1.5, -1, 1); B.add(G.rocks[i % 4], { x: p.x + u * (p.w / 2 - .25), y: p.h * .28, z: p.z + v * (p.d / 2 - .25), sx: .62, sy: p.h * .4, sz: .62, ry: R() * 6, c: C[i % 3], dark: .4 }); } if (!p.dry) for (let i = 0; i < 4; i++) F.add(G.blobs[i], { x: p.x + (i % 2 ? 1 : -1) * p.w * .44, y: p.h, z: p.z + (i < 2 ? 1 : -1) * p.d * .44, sx: .7, sy: .16, sz: .7, c: '#5a8f2c' }); break; }
        case 'slope': { const C = p.dry ? SAND : STONE, n = 5; for (let i = 0; i < n; i++) { const t = (i + .5) / n - .5, h = p.h * (i + 1) / n; B.box(p.x + p.ramp[0] * t * p.w, h / 2, p.z, p.w / n + .02, h, p.d, C[i % 3]); } break; }
        case 'pad': { const dry = dryAt(-p.z) > .5; if (dry) { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; B.add(G.rocks[i % 4], { x: p.x + Math.cos(a) * 1.15, y: .08, z: p.z + Math.sin(a) * 1.15, s: .34, c: SAND[i % 4] }); } GL.add(G.cyl, { x: p.x, y: 0, z: p.z, sx: .95, sy: .07, sz: .95, c: '#ffb23a', dark: 0 }); GL.add(G.cyl, { x: p.x, y: .03, z: p.z, sx: .5, sy: .07, sz: .5, c: '#fff0b0', dark: 0 }); } else { B.add(G.cyl, { x: p.x, y: 0, z: p.z, sx: .5, sy: .25, sz: .5, c: '#e8d8b8' }); B.add(G.ball, { x: p.x, y: .2, z: p.z, sx: 1.2, sy: .26, sz: 1.2, c: '#e0453a', dark: .3 }); for (let i = 0; i < 6; i++) GL.add(G.ball, { x: p.x + Math.cos(i * 1.05) * .72, y: .38, z: p.z + Math.sin(i * 1.05) * .72, sx: .15, sy: .07, sz: .15, c: '#fff4c8', dark: 0 }); } break; }
        case 'acid': { const c = PL.hex('#8fd42a'), b = PL.p.length / 3, n = 26; for (let i = 0; i <= n; i++) { const a = i / n * 6.283, q = i === n ? 0 : p.r * (1 + .1 * Math.sin(a * 3 + p.x)), x = i === n ? p.x : p.x + Math.cos(a) * q, z = i === n ? p.z : p.z + Math.sin(a) * q; PL.p.push(x, .05, z); PL.n.push(0, 1, 0); PL.c.push(c.r, c.g, c.b); PL.u.push(x / 5, z / 5); if (i < n) PL.i.push(b + n, b + (i + 1) % n, b + i); } for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, q = p.r * 1.05, x = p.x + Math.cos(a) * q, z = p.z + Math.sin(a) * q; if (i % 3) rock(B, R, x, 0, z, .24 + R() * .28, .3, '#4c5638'); else for (let k = 0; k < 3; k++) { const u = x + (R() - .5) * .5, v = z + (R() - .5) * .5, h = 1 + R() * .7; F.limb([u, 0, v], [u, h, v], .035, .025, '#5f8a34', 4, .25); F.limb([u, h * .78, v], [u, h, v], .075, .07, '#7a4a28', 5, .25); } } break; }
      }
    }
    // 고갯길 위를 가로지르는 아치
    function arch(h, B, F, R) {
      const s = (h.s0 + h.s1) / 2, l = L.leftAt(s) - .6, r = L.rightAt(s) + .6, y = L.highAt(s), dry = dryAt(s) > .5, n = 12, H = 7.6 + R() * 2, P = i => { const t = i / n; return [mix(l, r, t), y - .6 + Math.sin(Math.PI * t) ** .6 * H, -s + Math.sin(t * 5 + s) * .8]; };
      for (let i = 0; i < n; i++) { const a = P(i), b = P(i + 1); if (dry) { const k = .5 + Math.abs(i + .5 - n / 2) / n; B.add(G.rocks[i % 4], { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: a[2], sx: 1.7, sy: 1.15 + k * .8, sz: 1.5 + k, ry: R() * 6, c: SAND[i % 3], dark: .4 }); } else { B.limb(a, b, 1.05 - .2 * Math.sin(Math.PI * i / n), 1.05 - .2 * Math.sin(Math.PI * (i + 1) / n), i % 2 ? '#5f4630' : '#6a4e34', 8); F.add(G.blobs[i % 4], { x: b[0], y: b[1] + .8, z: b[2], sx: 1.2, sy: .45, sz: 1.2, c: LEAF[i % 5], sway: .1, dark: .5 }); if (i > 2 && i < n - 2) for (let k = 0; k < 2; k++) { const x = b[0] + R() - .5, z = b[2] + R() - .5; F.limb([x, b[1] - .6, z], [x, b[1] - 1.6 - R() * 2.4, z], .05, .02, '#57852c', 4, .6); } } }
    }
    function dress(ch, s0, B, F, lite) { // 길 밖의 숲과 바위, 길 위의 풀
      const R = rng(L.seed + 31 + Math.round(s0 + 100) * 7), side = (sg, d, s) => { const c = clamp(s, 0, L.end); return (sg < 0 ? L.leftAt(c) : L.rightAt(c)) + sg * d; };
      const wall = (x, s, d) => { const t = dryAt(s), y = place(x, s); if (R() >= t) { if (d > 9 || R() < .7) trunk(B, F, R, x, y, -s, .6 + R() * .55, 10 + R() * 7); else { palm(B, F, R, x, y, -s, .4, 6 + R() * 3); } } else if (R() < .5) { const k = R(); if (k < .35) cactus(B, R, x, y, -s, .5, 3 + R() * 1.6); else if (k < .8) strata(B, R, x, y - .4, -s, 1.2 + R() * 1.6, 1.6 + R() * 3, 1); else prop({ kind: 'dead', x, z: -s, r: .4, h: 5 }, B, F, null, null, R); } };
      for (let s = s0; s < s0 + CHUNK; s += 4.6) [-1, 1].forEach(g => { const d = 3.2 + R() * 3, u = s + R() * 3; wall(side(g, d, u), u, d); if (!lite || R() < .5) { const e = 10 + R() * 9, v = s + R() * 4; wall(side(g, e, v), v, e); } });
      if (s0 < 0 || s0 > L.end - CHUNK) for (let i = 0; i < 9; i++) { const s = s0 < 0 ? -4 - R() * 16 : L.end + 4 + R() * 16, c = clamp(s, 0, L.end), x = mix(L.leftAt(c), L.rightAt(c), (i + R()) / 9); if (s >= s0 && s < s0 + CHUNK) wall(x, s, 8); }
      const n = lite ? 34 : 74; for (let i = 0; i < n; i++) { const s = s0 + R() * CHUNK; if (s < 0 || s > L.end) continue; const l = L.leftAt(s), r = L.rightAt(s), t = dryAt(s), edge = R() < .6, x = edge ? (R() < .5 ? l + R() * 2.6 - .5 : r - R() * 2.6 + .5) : mix(l, r, R()); if (!edge && Math.abs(x - (l + r) / 2) < 2.6) continue; if (R() > t) { if (edge && R() < .55) fern(F, R, x, place(x, s), -s, .8 + R() * .7); else tuft(F, R, x, place(x, s), -s, false); } else if (R() < .45) tuft(F, R, x, place(x, s), -s, true); else if (edge && R() < .6) rock(B, R, x, place(x, s), -s, .3 + R() * .5, .4 + R() * .4, SAND[Math.floor(R() * 4)], .1); }
      for (let i = 0; i < 3; i++) { const s = s0 + R() * CHUNK, t = dryAt(s); if (s < 0 || s > L.end || R() < t) continue; const g = R() < .5 ? -1 : 1, x = side(g, -.9, s), y = place(x, s), c = ['#ff6a9a', '#ffc23a', '#b06aff'][i]; for (let k = 0; k < 5; k++) { const a = k * 1.256; F.blade(x, y + .55, -s, a, .36, .24, .2, .12, c, .15, 2); } F.limb([x, y, -s], [x, y + .55, -s], .03, .02, '#4f8a2c', 4, .1); }
    }

    /* ---- 길을 막는 장애물: 가시덤불, 모래 폭풍, 낙석 ---- */
    function buildBarrier(b) {
      const l = L.leftAt(b.s) - 1, r = L.rightAt(b.s) + 1, y = L.highAt(b.s), R = rng(L.seed + Math.round(b.s)), T = new Tris(), W = r - l; b.z = -b.s; b.x = (l + r) / 2; b.y = b.shut ? 0 : 1; b.g = new THREE.Group(); b.g.position.set(0, 0, 0); root.add(b.g);
      if (b.kind === 'thorn') for (let i = 0; i < 26; i++) { let a = [mix(l, r, R()), y - .4, b.z + (R() - .5) * 1.6]; const c = ['#4a2f3a', '#5c3540', '#3a2630'][i % 3], dx = (R() - .5) * 2.4; for (let k = 1; k <= 4; k++) { const q = [a[0] + dx * Math.cos(k * .8), a[1] + 1.5 - k * .12, b.z + (R() - .5) * 1.6]; T.limb(a, q, .34 - k * .05, .30 - k * .05, c, 6); T.limb([(a[0] + q[0]) / 2, (a[1] + q[1]) / 2, (a[2] + q[2]) / 2], [(a[0] + q[0]) / 2 + (R() - .5) * 1.4, (a[1] + q[1]) / 2 + .4, (a[2] + q[2]) / 2 + (R() < .5 ? -1 : 1) * .9], .12, .005, '#e0c8a0', 5); a = q; } }
      if (b.kind === 'rocks') for (let i = 0; i < 24; i++) { const h = 1.6 + R() * 1.8; rock(T, R, mix(l, r, (i % 12 + R()) / 12), y + (i < 12 ? 0 : 2.2), b.z + (R() - .5), 1.3 + R() * .7, h, SAND[i % 4]); }
      if (b.kind === 'storm') { // 소용돌이치는 모래 벽
        const g = new THREE.PlaneGeometry(W + 4, 13, 1, 1), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime, uA: { value: 1 } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'varying vec2 vU; uniform float uTime, uA; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} void main(){ vec2 p=vec2(vU.x*7.0-uTime*1.5,vU.y*5.0+sin(uTime*.7+vU.x*6.0)*.4); float q=n(p)*.6+n(p*2.7+uTime*.6)*.4; q=floor(q*6.0)/6.0; vec3 c=mix(vec3(.38,.17,.06),vec3(.80,.48,.20),q); gl_FragColor=vec4(c, uA*.95*smoothstep(1.0,.68,vU.y+q*.25-.1)); }' }); trash.push(g, m);
        b.fade = m.uniforms.uA; [-.7, .7].forEach((o, i) => { const q = new THREE.Mesh(g, m); q.position.set(b.x + i * 2, y + 6.2, b.z + o); q.renderOrder = 20; b.g.add(q); });
      }
      const m = T.mesh(solidMat(), true, true, 11); if (m) { m.matrixAutoUpdate = true; b.g.add(m); }
      const rg = new THREE.BoxGeometry(W, 12, 1.4); trash.push(rg); b.ray = new THREE.Mesh(rg, rayMat()); b.ray.visible = false; b.ray.userData.surfaceMat = b.kind === 'thorn' ? 'wood' : 'concrete'; root.add(b.ray); chunkOf(b.s).rays.push(b.ray); setBarrier(b);
    }
    function setBarrier(b) { b.ray.position.set(b.x, b.shut ? 5 : -80, b.z); b.ray.updateMatrixWorld(true); }
    function stepBarrier(b, dt) { const want = b.shut ? 0 : 1; if (b.y === want) { b.g.visible = b.y < 1; return; } b.y = clamp(b.y + (want ? dt * .8 : -dt * 2.6), 0, 1); b.g.visible = b.y < 1; if (b.fade) b.fade.value = 1 - b.y; else b.g.position.y = -7.5 * b.y * b.y; }

    /* ---- 하늘과 떠다니는 것 ---- */
    function buildSky() {
      const m = M('sky', () => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uFog: { value: new THREE.Color() }, uDryK: { value: 0 }, uTime },
        vertexShader: 'varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: 'varying vec3 vD; uniform vec3 uFog; uniform float uDryK,uTime; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} void main(){ vec3 d=normalize(vD); float y=max(d.y,0.0); vec3 top=mix(vec3(.10,.36,.42),vec3(.09,.30,.56),uDryK), low=mix(vec3(.55,.74,.44),vec3(.92,.60,.30),uDryK); vec3 c=mix(low,top,smoothstep(.10,.62,y)); vec2 q=d.xz/(y+.22); float k=n(q*1.3+uTime*.006)*.62+n(q*3.1-uTime*.004)*.38; float cl=smoothstep(.56,.60,k)*smoothstep(.10,.26,y); float sh=smoothstep(.63,.67,k); c=mix(c,mix(vec3(.98,.93,.80),vec3(.84,.74,.62),sh),cl*.88); vec3 s=normalize(vec3(.734,.637,-.233)); float a=dot(d,s); c+=vec3(1.0,.82,.5)*.35*pow(max(a,0.0),14.0); c=mix(c,vec3(1.0,.97,.84),smoothstep(.9945,.9955,a)); float az=atan(d.x,d.z); float hill=.055+.06*n(vec2(az*5.0,2.0))+.035*floor(n(vec2(az*9.0,7.0))*4.0)/4.0; vec3 far=mix(vec3(.30,.48,.34),vec3(.70,.38,.22),uDryK); c=mix(c,mix(uFog,far,.55),1.0-smoothstep(hill-.002,hill+.002,d.y)); c=mix(c,uFog,1.0-smoothstep(.0,.06,d.y)); gl_FragColor=vec4(c,1.0); }' }));
      const g = new THREE.SphereGeometry(320, 32, 18); trash.push(g); dome = new THREE.Mesh(g, m); dome.frustumCulled = false; dome.renderOrder = 30; root.add(dome);
      const n = 150, P = new Float32Array(n * 3), pg = new THREE.BufferGeometry(); for (let i = 0; i < n * 3; i++) P[i] = (Math.random() - .5) * 2; pg.setAttribute('position', new THREE.BufferAttribute(P, 3)); trash.push(pg);
      motes = new THREE.Points(pg, M('motes', () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime, uDryK: { value: 0 }, uAt: { value: new THREE.Vector3() } }, vertexShader: 'uniform float uTime,uDryK; uniform vec3 uAt; varying float vA; void main(){ vec3 w=position*vec3(22.0,7.0,22.0); w+=vec3(sin(uTime*.5+position.y*9.0)*1.2+uTime*mix(.3,7.0,uDryK),sin(uTime*.7+position.x*9.0)*.8,cos(uTime*.4+position.z*9.0)); vec3 r=vec3(22.0,7.0,22.0); w=mod(w-uAt+r,r*2.0)-r+uAt; vec4 p=viewMatrix*vec4(w,1.0); vA=.5+.5*sin(uTime*2.0+position.x*40.0); gl_Position=projectionMatrix*p; gl_PointSize=clamp(44.0/max(1.0,-p.z),1.5,9.0); }', fragmentShader: 'uniform float uDryK; varying float vA; void main(){ float r=length(gl_PointCoord-.5); if(r>.5) discard; gl_FragColor=vec4(mix(vec3(.93,1.0,.55),vec3(.95,.72,.45),uDryK),mix(vA*.8,.42,uDryK)); }' }))); motes.frustumCulled = false; motes.renderOrder = 31; root.add(motes);
    }

    function buildArena({ arenaGroup, physicsWorld = null, seed = null, layout } = {}) {
      while (arenaGroup.children.length) arenaGroup.remove(arenaGroup.children[0]); if (physicsWorld && physicsWorld.clearWorld) physicsWorld.clearWorld(); shapes();
      trash.splice(0).forEach(o => o.dispose()); boxes.length = 0; cells = []; rays = []; root = arenaGroup; physics = physicsWorld; L = plan(seed === null ? (Math.random() * 0x7ffffff0) >>> 0 : seed, layout); uDry.value = new THREE.Vector2(L.dry[0], L.dry[1]);
      const all = L.rooms.concat(L.halls); bounds = { minX: Math.min(...all.map(r => r.x0)) - 2, maxX: Math.max(...all.map(r => r.x1)) + 2, minZ: -L.end - 2, maxZ: 2 }; bounds.width = bounds.maxX - bounds.minX; bounds.length = bounds.maxZ - bounds.minZ;
      chunks = Array.from({ length: Math.ceil((L.end + 96) / CHUNK) }, (_, i) => { const group = new THREE.Group(); root.add(group); return { s: i * CHUNK - 48, group, rays: [], B: new Tris(), F: new Tris(), G: new Tris(), P: new Tris() }; });
      buildLand(); const lite = !!(window.ApexTouch && window.ApexTouch.on()), R = rng(L.seed + 5);
      L.rooms.forEach(rm => rm.props.forEach(p => { const c = chunkOf(-p.z); prop(p, c.B, c.F, c.G, c.P, R); if (!p.flat) addSolid(p); }));
      L.halls.forEach(h => { const c = chunkOf((h.s0 + h.s1) / 2); arch(h, c.B, c.F, R); }); chunks.forEach(c => dress(c, c.s, c.B, c.F, lite));
      chunks.forEach(c => { [c.B.mesh(solidMat(), true, true, 11), c.F.mesh(leafMat(), true, true, 11), c.G.mesh(glowMat(), false, false, 11), c.P.mesh(poolMat(), false, false, 13)].forEach(m => { if (m) c.group.add(m); }); c.B = c.F = c.G = c.P = null; });
      L.barriers.forEach(buildBarrier); if (physics) L.rooms.forEach(rm => rm.loose.forEach(addLoose)); buildSky(); here = null; focus(L.spawn, 0);
    }
    function addLoose(o) {
      const barrel = o.kind === 'barrel', b = new Tris(); if (barrel) { b.add(G.cyl, { x: 0, y: -.63, z: 0, sx: .46, sy: 1.26, sz: .46, c: '#d6322a' }); [-.44, .32].forEach(y => b.add(G.cyl, { x: 0, y, z: 0, sx: .49, sy: .12, sz: .49, c: '#7a1712' })); b.add(G.cyl, { x: 0, y: -.13, z: 0, sx: .475, sy: .3, sz: .475, c: '#ffc815' }); } else { b.box(0, 0, 0, 1.02, 1.02, 1.02, '#b07b42'); [.46, -.46].forEach(y => b.box(0, y, 0, 1.08, .14, 1.08, '#6b4623')); }
      const m = b.mesh(solidMat(), true, true, 11); m.matrixAutoUpdate = true; m.position.set(o.x, barrel ? .64 : .53, o.z); root.add(m); physics.registerRigidBody(barrel ? { mesh: m, pos: m.position, halfExtents: new THREE.Vector3(.46, .64, .46), radius: .48, mass: 22, restitution: .3, matType: 'metal', destructible: true, explosive: true, hp: 34, kind: 'barrel' } : { mesh: m, pos: m.position, halfExtents: new THREE.Vector3(.52, .52, .52), mass: 14, restitution: .3, matType: 'wood', destructible: true, hp: 46, kind: 'crate' });
    }

    /* ------------------------------ 위치와 표시 ------------------------------ */
    const zoneAt = s => L.rooms.find(r => s >= r.s0 && s <= r.s1) || L.halls.find(h => s >= h.s0 && s <= h.s1) || null;
    const getZoneAt = (x, z) => (L ? zoneAt(clamp(-z, 0, L.end)) : null);
    function getRoomAt(x, z) { let b = null, bd = Infinity; L.rooms.forEach(r => { const d = Math.max(r.s0 + z, 0, -z - r.s1); if (d < bd) { bd = d; b = r; } }); return b; }
    // 가까운 땅만 그리고, 탄 판정도 그 안에서만 한다
    function focus(p, dt) {
      if (!L) return; const s = clamp(-p.z, 0, L.end), at = Math.floor(s / 6); L.barriers.forEach(b => stepBarrier(b, dt)); biome = ss(L.dry[0] - 20, L.dry[1], s); dome.position.set(p.x, 0, p.z); mats.sky.uniforms.uDryK.value = mats.motes.uniforms.uDryK.value = biome; mats.motes.uniforms.uAt.value.set(p.x, 3.5, p.z);
      if (at === here) return; here = at; rays = []; chunks.forEach(c => { const d = c.s + CHUNK / 2 - s, on = d > -125 && d < 168; c.group.visible = on; if (on) rays.push(...c.rays); });
    }
    // 정글에서 사막으로 갈수록 빛과 안개를 바꾼다. o: { fog, back, hemi, sun, post, zoom } / A·B: 스테이지의 look 과 look.to
    const _a = new Map(), lin = h => { if (!_a.has(h)) _a.set(h, new THREE.Color(h)); return _a.get(h); };
    function tint(o, A) {
      const Z = A.to || A, k = biome; o.fog.color.copy(lin(A.fog)).lerp(lin(Z.fog), k); o.back.copy(o.fog.color); o.fog.density = mix(A.density, Z.density, k) * (1 - (o.zoom || 0) * .88); mats.sky.uniforms.uFog.value.copy(o.fog.color);
      o.hemi.color.copy(lin(A.hemi[0])).lerp(lin(Z.hemi[0]), k); o.hemi.groundColor.copy(lin(A.hemi[1])).lerp(lin(Z.hemi[1]), k); o.hemi.intensity = mix(A.hemi[2], Z.hemi[2], k); o.sun.color.copy(lin(A.sun[0])).lerp(lin(Z.sun[0]), k); o.sun.intensity = mix(A.sun[1], Z.sun[1], k); o.post.exposure = mix(A.exposure, Z.exposure, k);
    }

    /* ------------------------------ 이동·판정 ------------------------------ */
    const rampY = (b, x) => b.topY * clamp(((x - b.cx) * b.ramp[0] + b.hx) / (2 * b.hx), 0, 1);
    function resolveCircleCollision(pos, radius, isCar = false, speed = 0, impulse = null, eyeHeight = 1.72) {
      if (!L) return { hitWall: false, smashedCrate: false }; let hitWall = false; const footY = Math.max(0, (pos.y || eyeHeight) - eyeHeight), headY = footY + Math.max(.92, eyeHeight + .08);
      for (let it = 0; it < 3; it++) {
        let moved = false; const list = near(pos.z);
        for (let i = 0; i < list.length; i++) {
          const b = list[i], dx = pos.x - b.cx, dz = pos.z - b.cz; if (Math.abs(dx) > b.hx + radius || Math.abs(dz) > b.hz + radius || footY >= b.topY - .12 || headY <= b.baseY + .08 || (b.step && footY >= b.topY - .6) || (b.ramp && footY >= rampY(b, pos.x) - .6)) continue;
          if (b.round) { const d = Math.hypot(dx, dz), R = b.hx + radius; if (d >= R) continue; hitWall = moved = true; if (d > 1e-4) { pos.x += dx / d * (R - d); pos.z += dz / d * (R - d); } else pos.x += R; continue; }
          const nx = clamp(dx, -b.hx, b.hx), nz = clamp(dz, -b.hz, b.hz), ox = dx - nx, oz = dz - nz, q = ox * ox + oz * oz; if (q >= radius * radius) continue; hitWall = moved = true;
          if (q > 1e-6) { const d = Math.sqrt(q), k = (radius - d) / d; pos.x += ox * k; pos.z += oz * k; } else { const px = b.hx + radius - Math.abs(dx), pz = b.hz + radius - Math.abs(dz); if (px < pz) pos.x += Math.min(px, radius * 1.35) * (dx < 0 ? -1 : 1); else pos.z += Math.min(pz, radius * 1.35) * (dz < 0 ? -1 : 1); }
        }
        if (!moved) break;
      }
      for (let i = 0; i < L.barriers.length; i++) { const b = L.barriers[i], d = pos.z - b.z, R = .8 + radius; if (b.shut && Math.abs(d) < R) { pos.z = b.z + (d < 0 ? -R : R); hitWall = true; } }
      const z = clamp(pos.z, -L.end + radius + .4, -radius - .4); if (z !== pos.z) { pos.z = z; hitWall = true; } const l = L.leftAt(-z) + radius, r = L.rightAt(-z) - radius; if (pos.x < l) { pos.x = l; hitWall = true; } else if (pos.x > r) { pos.x = r; hitWall = true; }
      return { hitWall, smashedCrate: false };
    }
    function moveCircleWithCollision(pos, dx, dz, radius = .48, eyeHeight = 1.72) { const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .18)); let hitWall = false; for (let i = 0; i < n; i++) { pos.x += dx / n; pos.z += dz / n; if (resolveCircleCollision(pos, radius, false, 0, null, eyeHeight).hitWall) hitWall = true; } return { hitWall }; }
    function getFloorHeightAt(x, z, footY = 0) {
      if (!L) return { y: 0, onJumpLip: false }; let y = L.highAt(-z); const list = near(z);
      for (let i = 0; i < list.length; i++) { const b = list[i], dx = Math.abs(x - b.cx), dz = Math.abs(z - b.cz); if (dx > b.hx + .1 || dz > b.hz + .1) continue; if (b.ramp) { const r = rampY(b, x); if (r > y && r <= footY + .75) y = r; continue; } if (b.topY > 4 || b.topY <= y || b.topY > footY + .58 || (b.round && Math.hypot(dx, dz) > b.hx + .1)) continue; y = b.topY; }
      return { y, onJumpLip: false };
    }
    function updateArena(dt) { clock += dt; uTime.value = clock; if (mats.pool) mats.pool.userData.step(dt); }

    const ZONE = { outside: false, radius: 9999, targetRadius: 9999, shrinking: false, timer: 0, phase: 1, maxShrunk: false, disabled: true, dps: 0 };
    return {
      isStage: true, isTrail: true, sunOffset: { x: 258, y: 224, z: -82 }, ARENA_RADIUS: 200, MAP_WIDTH: 200, MAP_LENGTH: 200,
      buildArena, updateArena, focus, tint, getBounds: () => bounds, setLength() {}, getEnemyTargetCount: () => 0, getSeed: () => (L ? L.seed : 0), getPlan: () => L,
      getRooms: () => (L ? L.rooms : []), getHalls: () => (L ? L.halls : []), getDoors: () => [], getBarriers: () => (L ? L.barriers : []), getRoomAt, getZoneAt, getSpawnSpots: () => [], getPlayerSpawn: () => L.spawn,
      markRoom() {}, KEYS: {}, openGate() {}, hazardAt(x, z) { const r = getZoneAt(x, z); return (r && r.props && r.props.find(p => p.kind === 'acid' && Math.hypot(x - p.x, z - p.z) < p.r)) || null; },
      // 길을 막는 장애물을 내리거나(off) 올린다(on). 보스 구역은 들어온 길을 막는다
      lockRoom(id, on) { L.barriers.forEach(b => { if (b.roomId === id && (b.behind || !on) && b.shut !== on) { b.shut = on; setBarrier(b); } }); },
      resetBlueZone() {}, updateBlueZone: () => ZONE, getBlueZone: () => ZONE, getFloorHeightAt, getCeilingHeightAt: () => 60, getJumpPads: () => [],
      checkJumpPadAt(x, z, footY = 0) { const r = getZoneAt(x, z), p = r && r.pads && r.pads.find(q => Math.hypot(q.x - x, q.z - z) < 1.15); return p && footY < .4 ? { launchVy: p.vy } : null; },
      resolveCircleCollision, moveCircleWithCollision, damageCoverMesh: () => ({ destroyed: false, isGlass: false, isBreachWall: false }), getCoverBoxes: () => boxes, getRaycastMeshes: () => rays, getBreachWalls: () => [], breachWallsInRadius: () => []
    };
  }

  window.ApexTrail = { plan, walkable, createTrailSystem, SETS, SIZE };
})();
