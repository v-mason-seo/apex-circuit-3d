/* =========================================================================
   RACE LANDMARKS — 트랙의 큰 지형지물 모양: 협곡 다리, 기찻길과 굴, 건널목, 지름길 표지, 체크포인트 깃발
   race-village.js 의 build() 가 부른다. on(x, y, z, 방향): 그 자리에 놓을 조각 모음 { m 무광, s 눈, g 빛 }. 조각의 앞 = +Z, 오른쪽 = -X
   ========================================================================= */
(() => {
  'use strict';
  const { round, cyl, ball } = window.ApexRaceShapes, H = Math.PI / 2, both = f => [-1, 1].forEach(f), SNOW = 0xf6faff, RED = 0xe8392f, WHITE = 0xfffaf0, WOOD = 0x9a6238, DARK = 0x2b2f3a, STONE = 0x8d99ab;
  function draw(T, on, side, floor) {
    const p = {};
    /* 다리: 두꺼운 상판, 빨간 난간, 나무 교각 */
    T.bridges.forEach(b => {
      const n = Math.round((b.s1 - b.s0) / 3), L = (b.s1 - b.s0) / n; for (let i = 0; i < n; i++) {
        const a = T.path(b.s0 + i * L, 0, {}), q = T.path(b.s0 + (i + 1) * L, 0, {}), c = on((a.x + q.x) / 2, (a.y + q.y) / 2, (a.z + q.z) / 2, Math.atan2(q.x - a.x, q.z - a.z)), w = (a.w + q.w) / 2, tilt = [-Math.atan2(q.y - a.y, L), 0, 0], l = L + 0.12; c.m.geo(round(w * 2 + 1.1, 0.6, l, 0.05), WOOD, [0, -0.36, 0], tilt);
        both(e => { const x = (w + 0.34) * e; c.m.geo(round(0.34, 0.24, l, 0.05), WHITE, [x, 0.06, 0], tilt); [0.62, 1.0].forEach(h => c.m.geo(round(0.14, 0.16, l, 0.05), RED, [x, h, 0], tilt)); c.s.geo(round(0.2, 0.1, l, 0.045), SNOW, [x, 1.12, 0], tilt); c.m.geo(cyl(0.12, 0.12, 1.25, 10), RED, [x, 0.5, -L / 2]); });
        if (i % 3 === 1) { const y = T.terrain(c0(a, q).x, c0(a, q).z), h = (a.y + q.y) / 2 - y; if (h > 2) { both(e => { c.m.geo(cyl(0.2, 0.26, h, 10), WOOD, [w * 0.75 * e, -h / 2 - 0.4, 0], [0, 0, 0.1 * e]); }); for (let k = 1.6; k < h - 0.5; k += 2.6) c.m.geo(round(w * 2, 0.24, 0.2, 0.05), 0xb07845, [0, -k - 0.6, 0]); both(e => c.m.geo(round(0.16, Math.hypot(w * 1.5, h * 0.7), 0.16, 0.04), 0x7d5029, [0, -h / 2 - 0.4, 0.15 * e], [0, 0, Math.atan2(w * 1.5, h * 0.7) * e])); } }
      }
      [b.s0, b.s1].forEach(s => both(e => { const a = side(s, e, 0.6), c = on(a.x, a.y, a.z, a.h); c.m.geo(round(0.8, 1.9, 0.8, 0.12), STONE, [0, 0.5, 0]); c.s.geo(round(0.95, 0.26, 0.95, 0.12), SNOW, [0, 1.55, 0]); c.g.geo(ball(0.22, 12), 0xffe3a0, [0, 1.92, 0]); }));
    });
    function c0(a, q) { return { x: (a.x + q.x) / 2, z: (a.z + q.z) / 2 }; }
    /* 기찻길: 침목과 두 줄 레일, 양 끝의 돌 굴, 건널목 경고판 */
    if (T.train) {
      const t = T.train, h = Math.atan2(t.dx, t.dz), w = T.path(t.s, 0, p).w, at = u => on(t.x + t.dx * u, t.y - 0.1, t.z + t.dz * u, h);
      for (let u = -t.a - 6; u < t.b + 6; u += 1.4) { const c = at(u); if (Math.abs(u) > w) c.m.geo(round(2.5, 0.16, 0.42, 0.05), 0x7d5029, [0, 0.03, 0]); both(e => c.m.geo(round(0.12, 0.2, 1.44, 0.03), 0x77808f, [0.85 * e, Math.abs(u) > w ? 0.16 : 0.07, 0])); if (Math.abs(u) < w) c.m.geo(round(2.7, 0.06, 1.42, 0.02), 0xa8764a, [0, 0.12, 0]); }
      [[-t.a, 1], [t.b, -1]].forEach(([u, e]) => { const c = on(t.x + t.dx * u, t.y, t.z + t.dz * u, h + (e > 0 ? 0 : Math.PI)); c.m.geo(new THREE.TorusGeometry(2.5, 0.55, 10, 22, Math.PI).scale(1, 1.1, 1.5), STONE, [0, 1.6, 0]); both(k => c.m.geo(round(1.15, 2.6, 1.7, 0.12), STONE, [2.5 * k, 0.6, 0])); c.m.geo(new THREE.CircleGeometry(2.5, 24).scale(1, 1.1, 1), 0x0c1018, [0, 1.6, -0.5]); c.m.geo(new THREE.PlaneGeometry(5, 2), 0x0c1018, [0, 0.8, -0.5]); c.m.geo(round(0.9, 1.0, 1.8, 0.1), 0xa7b2c2, [0, 4.5, 0]); for (let i = 0; i < 7; i++) { const a = (i + 0.5) / 7 * Math.PI; c.s.geo(ball(0.6, 12).scale(1.2, 0.6, 1.5), SNOW, [Math.cos(a) * 3, 1.75 + Math.sin(a) * 3.2, -0.1]); } });
      both(e => { const a = side(t.s - 5.2, e, 1.3), y = floor(a), c = on(a.x, y, a.z, a.h); T.signals.push({ x: a.x, y, z: a.z, h: a.h }); c.m.geo(cyl(0.1, 0.12, 3.4, 10), DARK, [0, 1.6, 0]); both(k => c.m.geo(round(1.9, 0.3, 0.08, 0.04), k > 0 ? WHITE : RED, [0, 3.1, -0.1 - k * 0.03], [0, 0, 0.7 * k])); c.m.geo(round(1.3, 0.55, 0.14, 0.12), DARK, [0, 2.15, 0]); c.s.geo(ball(0.2, 10).scale(1, 0.6, 1), SNOW, [0, 3.36, 0]); });
      both(e => { const a = T.path(t.s - 6, 0, {}), c = on(a.x, a.y, a.z, a.h); c.m.geo(new THREE.BoxGeometry(a.w * 0.9, 0.02, 0.45), 0xffffff, [a.w * 0.46 * e, 0.03, 0]); });
    }
    // 화살표나 느낌표를 붙인 길가 표지판. kind: 'left' | 'right' | 'ball'
    const board = (s, e, gap, kind) => { const a = side(s, e, gap), c = on(a.x, floor(a), a.z, a.h + Math.PI); both(k => c.m.geo(cyl(0.07, 0.07, 1.9, 8), WOOD, [0.55 * k, 0.9, 0])); if (kind === 'ball') { c.m.geo(round(1.7, 1.35, 0.14, 0.1), 0xffc531, [0, 2.05, 0]); c.m.geo(ball(0.36, 14).scale(1, 1, 0.3), 0xffffff, [0.2, 1.92, 0.1]); [0, 0.24, 0.48].forEach(d => c.m.geo(round(0.4, 0.09, 0.05, 0.02), DARK, [-0.45 + d * 0.3, 2.0 + d, 0.1], [0, 0, -0.5])); } else { const k = kind === 'right' ? 1 : -1; c.m.geo(round(2.3, 0.95, 0.14, 0.1), 0x2f9fd8, [0, 2.0, 0]); c.m.geo(round(1.1, 0.2, 0.06, 0.03), 0xffffff, [-0.12 * k, 2.0, 0.1]); both(v => c.m.geo(round(0.62, 0.2, 0.06, 0.03), 0xffffff, [0.42 * k, 2.0 + v * 0.17, 0.1], [0, 0, -v * k * 0.75])); } c.s.geo(round(kind === 'ball' ? 1.8 : 2.4, 0.18, 0.3, 0.08), SNOW, [0, kind === 'ball' ? 2.78 : 2.53, 0]); };
    if (T.trail) { const e = T.def.trail.side; board(T.trail.from + 5, e, 1.8, e > 0 ? 'right' : 'left'); T.trail.pts.forEach((q, i) => { if (i % 9 !== 4 || Math.abs(T.locate(q.x, q.z, -1, p).d) < 8) return; const n = T.trail.pts[i + 1] || q, a = Math.atan2(n.x - q.x, n.z - q.z); both(k => { const x = q.x - Math.cos(a) * k * (T.trail.w + 0.5), z = q.z + Math.sin(a) * k * (T.trail.w + 0.5), c = on(x, T.terrain(x, z), z, a); c.m.geo(cyl(0.07, 0.07, 1.3, 8), 0x2f9fd8, [0, 0.55, 0]); c.m.geo(round(0.05, 0.34, 0.5, 0.02), 0xffd23f, [0, 1.05, -0.26]); c.s.geo(ball(0.11, 8), SNOW, [0, 1.24, 0]); }); }); }
    (T.def.snowballs || []).forEach(q => board(q.s - 30, -q.side, 1.9, 'ball'));
    // 체크포인트: 길 양쪽의 파란 깃발
    T.checkpoints.forEach(s => { if (T.onBridge(s)) return; both(e => { const a = side(s, e, 1.2), c = on(a.x, floor(a), a.z, a.h); c.m.geo(cyl(0.08, 0.1, 3.0, 10), 0xffffff, [0, 1.4, 0]); c.m.geo(ball(0.15, 10), 0xffcf3a, [0, 2.95, 0]); c.m.geo(round(0.07, 0.75, 1.25, 0.03), 0x2f7fe0, [0, 2.4, -0.62]); c.m.geo(round(0.08, 0.2, 1.26, 0.02), 0xffffff, [0, 2.4, -0.62]); }); });
  }
  window.ApexRaceLandmarks = { draw };
})();
