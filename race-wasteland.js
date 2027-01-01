/* =========================================================================
   RACE WASTELAND — 길가의 황무지 풍경: 판잣집, 감시탑, 폐차, 선인장, 해골 기둥. 자리는 race-track.js 의 plan() 이 정하고, 여기서는 모양만 만든다
   - build(T, group): 구역별로 한 덩어리로 묶어 그린다. 큰 지형지물(다리·철문·기찻길)은 race-landmarks.js 가 맡는다.
   - createDust(): 카메라 둘레에 날리는 모래와 불티.
   ========================================================================= */
(() => {
  'use strict';
  const { cyl, ball, tire, rod } = window.ApexRaceShapes, { MeshBuilder } = window.ApexRideKit, H = Math.PI / 2, both = f => [-1, 1].forEach(f);
  const DARK = 0x231f1d, IRON = 0x4a4542, STEEL = 0x77736c, RUST = 0x8a4322, WOOD = 0x6b4a30, BONE = 0xdccfa8, YEL = 0xe8b020, RED = 0x9a2c1c, SHEET = [0x8a4a2a, 0x6f6a62, 0x5f6f68, 0x9a6a34, 0x7a3f2a], CAR = [0x7a4a30, 0x5a6a6a, 0x8a7a50, 0x6a2f24, 0x4f5548];
  // 세워 둔 막대. 기울기는 a → b
  const beam = (b, p, q, r, hex) => { const o = rod(p, q, r, 6); b.geo(o.geo, hex, o.at); };
  const skull = (b, x, y, z, k = 1) => { b.geo(ball(0.24 * k, 8).scale(1, 0.95, 1.1), BONE, [x, y, z]); b.box([x, y - 0.2 * k, z + 0.08 * k], [0.26 * k, 0.16 * k, 0.24 * k], BONE); both(e => { b.box([x + 0.1 * k * e, y + 0.02, z + 0.23 * k], [0.11 * k, 0.12 * k, 0.07 * k], DARK); b.geo(new THREE.ConeGeometry(0.06 * k, 0.55 * k, 6), BONE, [x + 0.38 * k * e, y + 0.18 * k, z], [0, 0, -1.0 * e]); }); };
  const rag = (b, x, y, z, hex, k = 1) => [0, 1, 2].forEach(i => b.box([x + 0.05 * i, y - i * 0.06, z - 0.3 * k - i * 0.42 * k], [0.05, (0.7 - i * 0.16) * k, 0.46 * k], hex, [0.12 * i, i % 2 ? 0.3 : -0.2, 0]));
  // 뼈대만 남은 폐차
  function wreck(b, hex, r = Math.random) {
    b.box([0, 0.55, 0], [1.8, 0.55, 4.0], hex); b.box([0, 0.88, 1.35], [1.6, 0.14, 1.2], hex, [0.12, 0, 0]); b.box([0, 1.5, -0.35], [1.4, 0.1, 1.5], hex, [0.04, 0, 0.05]); both(e => { beam(b, [0.75 * e, 0.85, 0.75], [0.66 * e, 1.5, 0.35], 0.05, hex); beam(b, [0.75 * e, 0.85, -1.35], [0.66 * e, 1.5, -1.05], 0.05, hex); beam(b, [0.76 * e, 0.85, -0.3], [0.68 * e, 1.5, -0.3], 0.05, hex); });
    b.box([0, 0.95, -0.3], [1.3, 0.3, 1.9], DARK); [[0.85, 1.25], [-0.85, 1.25], [0.85, -1.25], [-0.85, -1.25]].forEach(([x, z]) => r() < 0.7 && b.geo(tire(0.36, 0.26), DARK, [x, 0.32, z], [0, (r() - 0.5) * 0.5, 0])); both(e => b.geo(cyl(0.14, 0.14, 0.08, 9), STEEL, [0.6 * e, 0.62, 2.02], [H, 0, 0]));
  }
  // s: 쇠와 판자(녹슨다), m: 그 밖, g: 빛, l: 바위(지층 무늬)
  const DRAW = {
    rock(c, o, r) { const k = o.size; c.l.rock([0, 0.35 * k, 0], 1.35 * k, 0xffffff, r); c.l.rock([1.05 * k, 0.1, 0.4 * k], 0.7 * k, 0xffffff, r); if (k > 1.2) c.l.rock([-0.4 * k, 1.25 * k, 0], 0.85 * k, 0xffffff, r); },
    cactus({ m }, o) { const k = o.size * 1.15, C = o.tone < 0.5 ? 0x5f7a3a : 0x6f7f3a; m.geo(cyl(0.24 * k, 0.28 * k, 2.6 * k, 8), C, [0, 1.3 * k, 0]); m.geo(ball(0.24 * k, 8), C, [0, 2.6 * k, 0]); both(e => { const y = (e > 0 ? 1.2 : 1.65) * k; m.geo(cyl(0.15 * k, 0.15 * k, 0.6 * k, 7), C, [0.45 * k * e, y, 0], [0, 0, H]); m.geo(cyl(0.15 * k, 0.16 * k, 0.9 * k, 7), C, [0.72 * k * e, y + 0.42 * k, 0]); m.geo(ball(0.16 * k, 7), C, [0.72 * k * e, y + 0.88 * k, 0]); }); },
    bush({ m }, o, r) { const k = o.size; for (let i = 0; i < 9; i++) { const a = i * 2.4, l = (0.5 + r() * 0.5) * k; beam(m, [0, 0, 0], [Math.cos(a) * l * 0.8, l, Math.sin(a) * l * 0.8], 0.035, i % 2 ? 0x9a7a3c : 0x7a5f34); } },
    deadtree({ m }, o, r) { const k = o.size * 1.3; beam(m, [0, -0.2, 0], [0.15 * k, 1.9 * k, 0.1], 0.17 * k, 0x4f3b2e); for (let i = 0; i < 5; i++) { const a = i * 1.9 + r(), y = (1.1 + i * 0.22) * k, q = [Math.cos(a) * (0.9 + r() * 0.5) * k, y + (0.5 + r() * 0.5) * k, Math.sin(a) * 0.9 * k]; beam(m, [0.12 * k, y, 0.05], q, 0.075 * k, 0x4f3b2e); beam(m, q, [q[0] * 1.3, q[1] + 0.5 * k, q[2] * 0.8], 0.04 * k, 0x4f3b2e); } },
    bones({ m }, o) { const k = o.size * 1.2; for (let i = 0; i < 6; i++) { const z = (i - 2.5) * 0.55 * k, h = (1.1 - Math.abs(i - 2) * 0.16) * k; both(e => { beam(m, [0.55 * k * e, -0.1, z], [0.7 * k * e, h * 0.7, z], 0.06 * k, BONE); beam(m, [0.7 * k * e, h * 0.7, z], [0.15 * k * e, h * 1.25, z], 0.05 * k, BONE); }); } skull(m, 0, 0.45 * k, 2.1 * k, 1.8 * k); },
    wreck({ s }, o, r) { wreck(s, CAR[Math.floor(o.tone * CAR.length)], r); },
    tires({ m }, o, r) { [[0, 0, 4], [0.8, 0.25, 2], [-0.4, 0.75, 3]].forEach(([x, z, n]) => { for (let i = 0; i < n; i++) m.geo(tire(0.42, 0.27).rotateZ(H), i % 3 ? DARK : 0x2f2a27, [x + (r() - 0.5) * 0.12, 0.13 + i * 0.27, z + (r() - 0.5) * 0.12]); }); },
    drums({ s }, o, r) { [[0, 0], [0.7, 0.15], [0.25, 0.7]].forEach(([x, z], i) => { const c = [RED, 0x3f5a4a, YEL][(i + Math.floor(o.tone * 3)) % 3]; s.geo(cyl(0.3, 0.3, 0.9, 11), c, [x, 0.45, z]); [0.22, 0.66].forEach(y => s.geo(cyl(0.32, 0.32, 0.06, 11), IRON, [x, y, z])); }); }, // tone 이 0.5 보다 크면 race-run.js 가 불을 피운다
    totem({ m, s }, o) { const k = o.size; beam(s, [0, -0.3, 0], [0.08, 2.8 * k, 0], 0.08, WOOD); beam(s, [-0.7 * k, 2.1 * k, 0], [0.7 * k, 2.25 * k, 0], 0.05, WOOD); skull(m, 0.05, 2.6 * k, 0.12, 1.25 * k); both(e => rag(m, 0.62 * k * e, 1.85 * k, 0.1, e > 0 ? RED : 0x3a322c, 0.7)); [0.5, 0.9].forEach(y => s.geo(new THREE.ConeGeometry(0.06, 0.5, 5), STEEL, [0.2, y, 0], [0, 0, -1.2])); },
    shack({ s, m, g }, o, r) { // 앞(문) = +Z
      const W = 4 + o.tone, D = 3.4, h = 2.5, C = () => SHEET[Math.floor(r() * SHEET.length)], n = 6; [[0, D / 2, 0], [0, -D / 2, 0], [W / 2, 0, H], [-W / 2, 0, H]].forEach(([x, z, t]) => { const L = t ? D : W; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * L - L / 2, hh = h * (0.9 + r() * 0.22); s.box(t ? [x, hh / 2, u] : [u, hh / 2, z], [L / n + 0.05, hh, 0.09], C(), [0, t, (r() - 0.5) * 0.05]); } });
      for (let i = 0; i < 5; i++) s.box([(i - 2) * (W + 0.8) / 5, h + 0.22 + (i % 2) * 0.05, 0], [(W + 0.9) / 5 + 0.08, 0.08, D + 1.2], C(), [0.1, 0, (r() - 0.5) * 0.06]); m.box([-0.5, 0.95, D / 2 + 0.06], [1.0, 1.9, 0.1], DARK); m.box([1.2, 1.5, D / 2 + 0.06], [0.9, 0.6, 0.1], DARK); g.box([1.2, 1.5, D / 2 + 0.1], [0.7, 0.42, 0.06], 0xffb04a); s.box([1.2, 1.5, D / 2 + 0.16], [0.08, 0.66, 0.05], IRON);
      s.geo(cyl(0.16, 0.16, 1.6, 8), IRON, [W / 2 - 0.6, h + 0.9, -0.8]); beam(s, [-W / 2 + 0.3, h, D / 2], [-W / 2 + 0.2, h + 2.4, D / 2], 0.05, IRON); rag(m, -W / 2 + 0.2, h + 2.1, D / 2, RED, 1.1); m.geo(tire(0.4, 0.26).rotateZ(H), DARK, [0.8, h + 0.45, 0.4]); skull(m, 0.35, 2.3, D / 2 + 0.2, 0.9);
      for (let i = 0; i < 5; i++) s.geo(new THREE.ConeGeometry(0.09, 1.3, 5), STEEL, [W / 2 + 0.5, 0.4, (i - 2) * 0.7], [0.1 * (i - 2), 0, -0.7]);
    },
    tower({ s, m, g }, o, r) { // 감시탑
      const h = 6.4; both(e => both(f => { beam(s, [1.5 * e, -0.3, 1.5 * f], [0.95 * e, h, 0.95 * f], 0.11, IRON); })); for (let i = 0; i < 3; i++) { const y = 0.6 + i * 1.9, w0 = 1.45 - i * 0.17, w1 = w0 - 0.17; both(e => { beam(s, [-w0, y, w0 * e], [w1, y + 1.9, w1 * e], 0.05, RUST); beam(s, [w0 * e, y, -w0], [w1 * e, y + 1.9, w1], 0.05, RUST); }); }
      s.box([0, h, 0], [2.9, 0.16, 2.9], WOOD); for (let i = 0; i < 4; i++) { const a = i * H; for (let k = -1; k <= 1; k++) s.box([Math.sin(a) * 1.4 + Math.cos(a) * k * 0.9, h + 0.55, Math.cos(a) * 1.4 - Math.sin(a) * k * 0.9], [0.86, 0.9 + r() * 0.3, 0.08], SHEET[(i + k + 5) % 5], [0, a, 0]); } both(e => both(f => beam(s, [1.25 * e, h, 1.25 * f], [1.25 * e, h + 2.1, 1.25 * f], 0.06, IRON))); s.box([0, h + 2.2, 0], [3.3, 0.1, 3.3], RUST, [0.08, 0, 0.05]);
      m.geo(cyl(0.3, 0.24, 0.4, 10), DARK, [0, h + 1.35, 1.35], [H, 0, 0]); g.geo(cyl(0.25, 0.25, 0.06, 10), 0xffdf9a, [0, h + 1.35, 1.58], [H, 0, 0]); rag(m, 1.3, h + 3.4, 0, RED, 1.5); beam(s, [1.3, h + 2.1, 0], [1.3, h + 3.9, 0], 0.05, IRON);
    },
    tank({ s, m }, o) { s.geo(cyl(1.35, 1.35, 4.4, 16), o.tone < 0.5 ? 0x8f8a7c : 0x8a5a34, [0, 2.1, 0], [H, 0, 0]); [-1.7, 0, 1.7].forEach(z => s.geo(cyl(1.4, 1.4, 0.16, 16), IRON, [0, 2.1, z], [H, 0, 0])); both(e => [-1.4, 1.4].forEach(z => s.box([0.9 * e, 0.4, z], [0.24, 1.3, 0.24], IRON))); s.box([1.37, 2.1, 0], [0.06, 0.8, 2.2], YEL); [-0.7, 0, 0.7].forEach(z => m.box([1.41, 2.1, z], [0.04, 0.8, 0.26], DARK, [0.6, 0, 0])); beam(s, [0, 3.4, 1], [0, 4.2, 1], 0.12, IRON); beam(s, [0, 4.2, 1], [1.6, 4.2, 1], 0.1, IRON); beam(s, [1.6, 4.2, 1], [1.6, 0, 1], 0.1, IRON); },
    pole({ s, m }, o) { const a = (o.tone - 0.5) * 0.24, h = 6.6, x = Math.sin(a) * h; beam(s, [0, -0.4, 0], [x, h, 0], 0.13, WOOD); beam(s, [x - 1.2, h - 0.7, 0], [x + 1.2, h - 0.5, 0], 0.07, WOOD); [-1, 0.9].forEach(k => m.geo(cyl(0.07, 0.09, 0.22, 7), 0x9fb0a4, [x + k, h - 0.4, 0])); beam(m, [x + 1, h - 0.45, 0], [x + 1.5, 2.6, 0.6], 0.025, DARK); },
    warn({ s, m }) { both(e => beam(s, [0.5 * e, -0.3, 0], [0.5 * e, 1.5, 0], 0.06, IRON)); s.box([0, 1.95, 0], [1.9, 1.3, 0.1], YEL, [0, 0, 0.06]); both(e => m.box([0.78 * e, 1.95, 0.07], [0.2, 1.3, 0.03], DARK, [0, 0, 0.35])); skull(m, 0, 2.1, 0.14, 1.25); },
    billboard({ s, m }, o) { both(e => { beam(s, [2.3 * e, -0.5, 0], [2.3 * e, 6.4, 0], 0.15, IRON); beam(s, [2.3 * e, 0, -1.8], [2.3 * e, 3.6, 0], 0.08, IRON); }); s.box([0, 4.9, 0.1], [6.2, 2.9, 0.14], 0x9a8a68, [0, 0, 0.03]); const c = o.tone < 0.5; m.box([-1.7, 4.9, 0.2], [2.5, 2.5, 0.05], c ? RED : 0x2f5a66, [0, 0, 0.03]); skull(m, -1.7, 5.1, 0.3, 2.6); [5.7, 5.0, 4.3].forEach((y, i) => m.box([1.2 - i * 0.15, y, 0.2], [2.6 - i * 0.5, 0.36, 0.05], i ? DARK : RED, [0, 0, 0.03])); s.box([2.5, 3.7, 0.2], [1.2, 0.8, 0.06], RUST, [0, 0, 0.5]); },
    ruin({ c }, o, r) { const P = window.ApexRideMap; P.ruin(c, r, 7.5 + o.tone * 3, 5, 2 + Math.floor(o.size * 97) % 4, P.WALLS[Math.floor(o.tone * P.WALLS.length)], false); }
  };

  function build(T, group, M) {
    const cells = {}, r = T.random(31), KEYS = { s: [M.metal, true], m: [M.matte, true], l: [M.land, true], c: [window.ApexRideMap.cityMat(), true], g: [M.glow, false] };
    const at = (x, z) => { const k = `${Math.floor(x / 60)},${Math.floor(z / 60)}`; return (cells[k] = cells[k] || Object.fromEntries(Object.keys(KEYS).map(n => [n, new MeshBuilder()]))); };
    const on = (x, y, z, turn = 0) => { const c = at(x, z); Object.values(c).forEach(b => b.at(x, y, z, turn)); return c; }, p = {}, side = (s, e, d) => { T.path(s, 0, p); const w = p.w; return T.path(s, e * (w + d), {}); }, floor = q => T.ground(q.x, q.z, T.locate(q.x, q.z, -1, {}));
    T.props.forEach(o => DRAW[o.kind](on(o.x, o.y, o.z, o.turn), o, r));
    // 급한 커브 바깥쪽: 고철을 이어 붙인 난간과 화살표 판
    T.rails.forEach(({ s0, s1, side: e }) => {
      for (let s = s0, i = 0; s < s1; s += 2, i++) { const a = side(s, e, 1.9), n = side(s + 2, e, 1.9), y = (floor(a) + floor(n)) / 2, L = Math.hypot(n.x - a.x, n.z - a.z), c = on((a.x + n.x) / 2, y, (a.z + n.z) / 2, Math.atan2(n.x - a.x, n.z - a.z)), tilt = -Math.atan2(floor(n) - floor(a), L); c.s.box([0, 0.55, 0], [0.12, 0.8 + (i % 3) * 0.14, L + 0.1], SHEET[i % 5], [tilt, 0, (i % 2 ? 0.1 : -0.06)]); c.s.box([0, 0.5, -L / 2], [0.16, 1.3, 0.16], IRON); if (i % 2) c.m.geo(tire(0.38, 0.24), DARK, [-0.16 * e, 0.4, 0]); else c.s.geo(new THREE.ConeGeometry(0.07, 0.6, 5), STEEL, [0.1 * e, 1.05, 0], [0, 0, 0.5 * e]); }
      for (let s = s0 + 4; s < s1 - 2; s += 9) { const a = side(s, e, 3.1), c = on(a.x, floor(a), a.z, a.h + Math.PI); both(k => c.s.box([0.6 * k, 0.8, 0], [0.1, 1.7, 0.1], IRON)); c.s.box([0, 1.7, 0.04], [1.9, 1.05, 0.1], YEL, [0, 0, 0.05]); [-0.4, 0.15].forEach(o => both(v => c.m.box([-e * (o + 0.12), 1.7 + v * 0.17, 0.12], [0.55, 0.17, 0.05], DARK, [0, 0, e * v * 0.75]))); }
    });
    // 낭떠러지 가장자리의 말뚝. 난간은 없다
    T.passes.forEach(q => { for (let s = q.s0; s < q.s1; s += 7) { const a = side(s, q.cliff, 0.35), c = on(a.x, a.y - 0.05, a.z, a.h); c.s.box([0, 0.45, 0], [0.13, 1.0, 0.13], RED, [(r() - 0.5) * 0.4, 0, (r() - 0.5) * 0.5]); c.s.box([0, 0.75, 0], [0.15, 0.2, 0.15], 0xd8cdb0); } });
    // 점프대 양옆의 깃발과 해골
    T.jumps.forEach(j => both(e => { const a = side(j.s + j.len * 0.5, e, 0.1), c = on(a.x, a.y - 0.4, a.z, a.h); beam(c.s, [0, 0, 0], [0.3 * e * -1, 3.6, 0], 0.08, IRON); rag(c.m, -0.3 * e, 3.3, 0, YEL, 1.3); skull(c.m, -0.1 * e, 1.7, -0.14, 1.2); }));
    window.ApexRaceLandmarks.draw(T, on, side, floor, { beam, skull, rag, SHEET });
    Object.values(cells).forEach(c => Object.entries(KEYS).forEach(([k, [mat, cast]]) => { const b = c[k]; b.base = null; if (!b.pos.length) return; const o = b.mesh(mat, cast); o.receiveShadow = cast; o.matrixAutoUpdate = false; group.add(o); }));
  }
  // 카메라 둘레에 바람을 타고 흐르는 모래와 불티. 끝으로 나간 알갱이는 반대쪽에서 다시 나온다
  function createDust() {
    const N = 300, g = new THREE.BufferGeometry(), a = new Float32Array(N * 3); for (let i = 0; i < a.length; i++) a[i] = Math.random(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uC: { value: new THREE.Vector3() }, uH: { value: 800 } }, vertexShader: 'uniform float uT, uH; uniform vec3 uC; varying float vK; void main(){ vK = position.z; vec3 B = vec3(60.0, 22.0, 60.0); vec3 p = position * B + vec3(uT * (5.0 + position.y * 6.0), sin(uT * 1.3 + position.x * 30.0) * 1.1, uT * 2.0 + cos(uT + position.y * 30.0)); p = mod(p - uC, B) - B * 0.5 + uC; vec4 v = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = (0.05 + position.z * 0.09) * projectionMatrix[1][1] * uH * 0.5 / -v.z; }', fragmentShader: 'varying float vK; void main(){ if (length(gl_PointCoord - 0.5) > 0.5) discard; gl_FragColor = vK > 0.86 ? vec4(1.0, 0.55, 0.16, 0.9) : vec4(0.93, 0.72, 0.46, 0.5); }' });
    const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = 9; return { mesh: m, update(t, c, h) { mat.uniforms.uT.value = t; mat.uniforms.uC.value.copy(c); mat.uniforms.uH.value = h; } };
  }
  window.ApexRaceWasteland = { build, createDust, wreck, beam, skull, rag, DRAW };
})();
