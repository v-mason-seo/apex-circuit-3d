/* =========================================================================
   RACE LANDMARKS — 길의 큰 지형지물 모양: 무너진 고가도로, 쇠줄 다리, 기찻길과 굴, 지름길 표지, 목적지의 철문
   race-wasteland.js 의 build() 가 부른다. on(x, y, z, 방향): 그 자리에 놓을 조각 모음 { s 쇠, m 그 밖, l 바위, c 콘크리트, g 빛 }. 조각의 앞 = +Z, 오른쪽 = -X
   ========================================================================= */
(() => {
  'use strict';
  const { cyl } = window.ApexRaceShapes, H = Math.PI / 2, both = f => [-1, 1].forEach(f), DARK = 0x231f1d, IRON = 0x4a4542, STEEL = 0x77736c, RUST = 0x8a4322, WOOD = 0x6b4a30, YEL = 0xe8b020, RED = 0x9a2c1c, CONC = 0x9a8f80;
  const GATE = { half: 6.4, height: 9 }; // 철문의 반폭과 높이 (m)
  function draw(T, on, side, floor, { beam, skull, rag, SHEET }) {
    const r = T.random(57), at = (s, dy = 0) => { const a = T.path(s, 0, {}); return { ...on(a.x, a.y + dy, a.z, a.h), a }; };
    // 두 점을 잇는 막대를 길과 상관없이 놓는다
    const span = (p, q, rad, hex) => beam(on(0, 0, 0, 0).s, p, q, rad, hex);
    T.bridges.forEach(b => {
      const n = Math.round((b.s1 - b.s0) / 3), L = (b.s1 - b.s0) / n, w0 = T.path((b.s0 + b.s1) / 2, 0, {}).w, rope = b.kind === 'rope', pt = (s, e, d, y) => { const a = T.path(s, 0, {}), q = T.path(s, e * (a.w + d), {}); return [q.x, q.y + y, q.z]; };
      if (rope) { // 강철 밧줄에 매단 철판 다리
        for (let s = b.s0; s < b.s1; s += 0.95) { const c = at(s + 0.47), w = c.a.w; c.s.box([(r() - 0.5) * 0.25, -0.1, 0], [w * 2 + 0.5 + r() * 0.5, 0.18, 0.88], r() < 0.5 ? WOOD : SHEET[Math.floor(r() * 5)], [0, (r() - 0.5) * 0.04, 0]); }
        both(e => { for (let i = 0; i < n; i++) span(pt(b.s0 + i * L, e, 0.15, -0.35), pt(b.s0 + (i + 1) * L, e, 0.15, -0.35), 0.16, IRON); });
        const towers = [b.s0 + 1, b.s1 - 1], TOP = 11, sag = s => { const k = (s - towers[0]) / (towers[1] - towers[0]); return 1.5 + (TOP - 1.5) * (2 * k - 1) ** 2; };
        towers.forEach((s, i) => { both(e => { span(pt(s, e, 0.9, -8), pt(s, e, 0.5, TOP + 1), 0.42, RUST); const q = T.path(s, e * (w0 + 0.7), {}), c = on(q.x, q.y, q.z, q.h); for (let k = 0; k < 5; k++) c.s.geo(new THREE.ConeGeometry(0.12, 1.1, 5), STEEL, [0.5 * -e, 2 + k * 1.6, 0], [0, 0, H * 0.8 * e]); rag(c.m, 0, TOP + 0.4, 0, i ? YEL : RED, 1.7); span(pt(s, e, 0.5, TOP), pt(s + (i ? 16 : -16), e, 3.5, -0.5), 0.1, IRON); }); [3.9 + 2, TOP].forEach(y => span(pt(s, -1, 0.6, y), pt(s, 1, 0.6, y), 0.28, RUST)); const c = at(s); skull(c.m, 0, 6.7, i ? 0 : -0.3, 4.2); });
        both(e => { let last = null; for (let s = towers[0]; s <= towers[1] + 0.01; s += (towers[1] - towers[0]) / 30) { const p = pt(s, e, 0.45, sag(s)); if (last) span(last, p, 0.1, DARK); last = p; span(p, pt(s, e, 0.3, -0.1), 0.035, IRON); } });
      } else { // 군데군데 부서진 고가도로
        for (let i = 0; i < n; i++) {
          const s = b.s0 + (i + 0.5) * L; if (T.holeAt(s)) continue; const c = at(s), w = c.a.w, J = j => T.jumps.some(q => s > q.s && s < q.s + q.len); c.c.box([0, -0.62, 0], [w * 2 + 0.7, 1.1, L + 0.05], CONC, [0, 0, 0], 0.3); both(e => c.c.box([w * 0.55 * e, -1.5, 0], [0.8, 0.9, L + 0.05], CONC, [0, 0, 0], 0.3));
          both(e => { const k = r(); if (k < 0.34 && !J()) c.c.box([(w + 0.16) * e, 0.25, 0], [0.3, 0.5 + r() * 0.5, L * (0.5 + r() * 0.5)], CONC, [(r() - 0.5) * 0.12, 0, 0]); else if (k < 0.7) for (let q = 0; q < 3; q++) c.s.box([(w + 0.2) * e, 0.0 + r() * 0.2, (q - 1) * 0.8], [0.05, 0.9 + r() * 0.5, 0.05], RUST, [(r() - 0.5) * 1.2, 0, -e * (0.4 + r() * 0.9)]); });
        }
        // 끊긴 자리의 철근, 벌어진 콘크리트
        if (b.hole) [[b.hole[0], 1], [b.hole[1], -1]].forEach(([s, f]) => { const c = at(s, f > 0 ? -1.6 : 0), w = c.a.w; for (let i = -5; i <= 5; i++) { c.s.box([i * w / 5.4, -0.5 - r() * 0.5, f * (0.5 + r() * 0.6)], [0.07, 0.07, 1.6 + r() * 1.3], RUST, [(r() - 0.3) * 0.9 * f, (r() - 0.5) * 0.8, 0]); c.c.box([i * w / 5.4, -0.8, f * r() * 0.5], [0.95, 0.9, 0.7 + r() * 0.7], CONC, [r() * 0.3, 0, r() * 0.2], 0.3); } });
        for (let s = b.s0 + 18; s < b.s1 - 10; s += 27) { const c = at(s), gy = T.terrain(c.a.x, c.a.z), h = c.a.y - gy; if (h < 5 || T.holeAt(s)) continue; both(e => c.c.box([w0 * 0.55 * e, -h / 2 - 1.6, 0], [1.7, h, 2.0], CONC, [0, 0, 0], 0.45)); c.c.box([0, -2.5, 0], [w0 * 2 + 0.5, 1.2, 2.4], CONC, [0, 0, 0], 0.3); c.c.box([0, -h * 0.6, 0], [w0 * 1.3, 0.9, 1.2], CONC); }
      }
      [b.s0, b.s1].forEach((s, i) => both(e => { const q = T.path(s + (i ? 1 : -1), e * (w0 + 1.3), {}), c = on(q.x, q.y, q.z, q.h); c.c.box([0, 0.5, 0], [1.1, 2.2, 1.1], CONC, [0, 0.2, 0]); c.s.box([0, 1.7, 0], [1.2, 0.24, 1.2], YEL, [0, 0.2, 0]); skull(c.m, 0, 2.15, i ? 0.2 : -0.2, 1.3); }));
    });
    /* 기찻길: 침목과 두 줄 레일, 양 끝의 굴, 건널목 경고판 */
    if (T.train) {
      const t = T.train, h = Math.atan2(t.dx, t.dz), w = T.path(t.s, 0, {}).w, put = u => on(t.x + t.dx * u, t.y - 0.1, t.z + t.dz * u, h);
      for (let u = -t.a - 6; u < t.b + 6; u += 1.4) { const c = put(u), out = Math.abs(u) > w; if (out) c.s.box([0, 0.03, 0], [2.6, 0.16, 0.42], WOOD, [0, (r() - 0.5) * 0.1, 0]); both(e => c.s.box([0.85 * e, out ? 0.16 : 0.07, 0], [0.12, 0.2, 1.44], RUST)); if (!out) c.s.box([0, 0.12, 0], [2.7, 0.06, 1.42], SHEET[1]); }
      [[-t.a, 1], [t.b, -1]].forEach(([u, e]) => { const c = on(t.x + t.dx * u, t.y, t.z + t.dz * u, h + (e > 0 ? 0 : Math.PI)); both(k => c.c.box([2.9 * k, 2.2, 0], [1.3, 5.6, 2], CONC)); c.c.box([0, 5.2, 0], [7.4, 1.3, 2.2], CONC, [0, 0, 0.03]); c.m.box([0, 2.2, -0.6], [4.8, 5.2, 0.1], 0x0c0a0a); skull(c.m, 0, 5.2, 1.2, 2.6); both(k => rag(c.m, 3.1 * k, 4.6, 1.2, RED, 1.4)); });
      both(e => { const a = side(t.s - 5.2, e, 1.3), y = floor(a), c = on(a.x, y, a.z, a.h); T.signals.push({ x: a.x, y, z: a.z, h: a.h }); c.s.box([0, 1.6, 0], [0.16, 3.5, 0.16], IRON); both(k => c.s.box([0, 3.1, -0.1 - k * 0.03], [1.9, 0.3, 0.07], k > 0 ? YEL : RED, [0, 0, 0.7 * k])); c.s.box([0, 2.15, 0], [1.4, 0.55, 0.14], DARK); });
    }
    /* 지름길: 들머리의 화살표 판과 길을 따라 꽂은 말뚝 */
    if (T.trail) {
      const e = T.def.trail.side, a = side(T.trail.from + 6, e, 2.6), c = on(a.x, floor(a), a.z, a.h + Math.PI); both(k => c.s.box([0.8 * k, 1.1, 0], [0.12, 2.4, 0.12], WOOD)); c.s.box([0, 2.2, 0], [2.6, 1.05, 0.12], SHEET[0], [0, 0, -0.05]); c.m.box([-0.15 * e, 2.2, 0.1], [1.3, 0.22, 0.05], 0xe8dcc0); both(v => c.m.box([0.5 * e, 2.2 + v * 0.19, 0.1], [0.72, 0.22, 0.05], 0xe8dcc0, [0, 0, -v * e * 0.75]));
      T.trail.pts.forEach((q, i) => { if (i % 8 !== 4 || Math.abs(T.locate(q.x, q.z, -1, {}).d) < 8) return; const n = T.trail.pts[i + 1] || q, g = Math.atan2(n.x - q.x, n.z - q.z); both(k => { const x = q.x - Math.cos(g) * k * (T.trail.w + 0.6), z = q.z + Math.sin(g) * k * (T.trail.w + 0.6), d = on(x, T.terrain(x, z), z, g); d.s.box([0, 0.6, 0], [0.13, 1.5, 0.13], WOOD, [0, 0, (r() - 0.5) * 0.3]); rag(d.m, 0, 1.15, 0, RED, 0.55); }); });
    }
    { // 출발: 쓰러진 도로 표지판 문
      const c = at(T.start + 46), w = c.a.w + 2.2; both(e => c.s.box([w * e, 3, 0], [0.5, 6.6, 0.5], IRON)); c.s.box([0, 6, 0], [w * 2 + 0.6, 0.35, 0.4], IRON, [0, 0, 0.05]); c.s.box([-1.6, 5.3, -0.25], [5.4, 1.9, 0.12], 0x3f6a4a, [0, 0, 0.09]); c.m.box([-1.9, 5.55, -0.33], [3.4, 0.26, 0.04], 0xe8dcc0, [0, 0, 0.09]); c.m.box([-1.3, 5.0, -0.33], [2.4, 0.26, 0.04], 0xe8dcc0, [0, 0, 0.09]); c.s.box([w - 1.6, 4.3, -0.2], [2, 1.4, 0.1], YEL, [0, 0, 0.5]);
    }
    { // 목적지: 절벽 사이를 막은 요새의 벽. 문짝은 race-events.js 가 움직인다
      const c = at(T.finish), G = GATE; both(e => { c.c.box([(G.half + 2.6) * e, 6.5, 0], [5.2, 15, 5], CONC, [0, 0, 0], 0.4); for (let i = 0; i < 5; i++) c.s.box([(G.half + 7.5 + i * 3.4) * e, 4 + (i % 2), 0.4 * (i % 2)], [3.5, 13 + (i % 3) * 1.4, 0.7], SHEET[i], [0, 0, (r() - 0.5) * 0.05]); c.s.box([(G.half + 2.6) * e, 14.3, 0], [6, 0.7, 5.8], RUST); for (let i = 0; i < 4; i++) c.s.geo(new THREE.ConeGeometry(0.3, 2.6, 6), STEEL, [(G.half + 0.9 + i * 1.2) * e, 15.8, -2], [-0.3, 0, 0]); c.g.box([(G.half + 2.6) * e, 9.5, -2.55], [1.5, 1.0, 0.1], 0xffb04a); skull(c.m, (G.half + 2.6) * e, 6.4, -3.1, 4.4); both(k => rag(c.m, (G.half + 2.6 + k * 2) * e, 12.6, -2.9, k > 0 ? RED : DARK, 2.6)); c.s.box([G.half * e, G.height / 2, 0], [0.7, G.height + 1, 1.6], YEL); for (let y = 0.6; y < G.height; y += 1.5) c.m.box([(G.half - 0.02) * e, y, -0.82], [0.72, 0.6, 0.05], DARK, [0, 0, 0.6]); });
      c.s.box([0, G.height + 1.6, 0], [G.half * 2 + 4, 3, 3.6], RUST); c.s.box([0, G.height + 1.6, -1.9], [7.4, 2.1, 0.2], DARK); skull(c.m, 0, G.height + 1.8, -2.4, 5.2); for (let i = -4; i <= 4; i++) c.s.geo(new THREE.ConeGeometry(0.2, 1.7, 6), STEEL, [i * 1.5, G.height + 3.9, -1], [-0.25, 0, 0]); [-5, 5].forEach(x => c.g.geo(cyl(0.45, 0.45, 0.14, 12), 0xffdf9a, [x, G.height + 1.6, -1.95], [H, 0, 0]));
      for (let i = 0; i < 10; i++) c.m.box([(i - 4.5) * c.a.w / 5, 0.03, -3.4], [c.a.w / 5, 0.03, 1.2], i % 2 ? DARK : YEL);
    }
  }
  window.ApexRaceLandmarks = { draw, GATE };
})();
