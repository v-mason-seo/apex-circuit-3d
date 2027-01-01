/* =========================================================================
   RACE MODELS — 황무지의 개조 차량 5종. 낡은 차체에 철판·가시·배기관·보호대를 덧댔다
   좌표: 바닥 중심이 원점, 앞 = +Z, 왼쪽 = +X, 단위 m. 재질은 race-look.js, 도형은 race-shapes.js
   ========================================================================= */
(() => {
  'use strict';
  const { MeshBuilder } = window.ApexRideKit, { round, loft, cyl, ball, tire, rod } = window.ApexRaceShapes, H = Math.PI / 2;
  const GLASS = 0x141a1e, DARK = 0x1d1b1b, STEEL = 0x6c6a66, IRON = 0x45423f, RUST = 0x7a3a1c, BONE = 0xd9cba4, YEL = 0xe8b020, CLOTH = 0x8a2a1c, both = f => [-1, 1].forEach(f), within = (v, a, b) => v > a && v < b;

  /* 부품. m: 쇠(녹슨다), d: 고무·천·뼈(녹슬지 않는다), g: 빛 */
  const spike = (m, p, r, len = 0.42, w = 0.075, hex = STEEL) => m.geo(new THREE.ConeGeometry(w, len, 6).translate(0, len / 2, 0), hex, p, r);
  const bar = (m, a, b, r = 0.045, hex = IRON) => { const o = rod(a, b, r); m.geo(o.geo, hex, o.at); };
  const lamp = (m, g, x, y, z, r = 0.15) => both(e => { m.geo(cyl(r * 1.25, r * 1.1, 0.16, 12), DARK, [x * e, y, z], [H, 0, 0]); g.geo(cyl(r, r, 0.05, 12), 0xffdf9a, [x * e, y, z + 0.1], [H, 0, 0]); m.box([x * e, y, z + 0.14], [r * 2.3, 0.035, 0.03], IRON); });
  const tail = (g, x, y, z) => both(e => g.box([x * e, y, z], [0.24, 0.12, 0.06], 0xff3a1c));
  // 덧댄 철판. 모서리에 볼트가 박혀 있다
  const plate = (m, p, [w, h, t], hex, r = [0, 0, 0], side = false) => { m.box(p, side ? [t, h, w] : [w, h, t], hex, r); if (!r[0] && !r[1] && !r[2]) both(a => both(b => m.box(side ? [p[0], p[1] + b * (h / 2 - 0.07), p[2] + a * (w / 2 - 0.07)] : [p[0] + a * (w / 2 - 0.07), p[1] + b * (h / 2 - 0.07), p[2]], side ? [t + 0.05, 0.055, 0.055] : [0.055, 0.055, t + 0.05], IRON))); };
  const skull = (d, g, p, k = 1, r = 0) => { const c = Math.cos(r), s = Math.sin(r), at = (x, y, z) => [p[0] + (x * c + z * s) * k, p[1] + y * k, p[2] + (z * c - x * s) * k], R = [0, r, 0]; d.geo(ball(0.2 * k, 9).scale(1, 0.95, 1.1), BONE, at(0, 0.08, 0), R); d.box(at(0, -0.1, 0.08), [0.22 * k, 0.15 * k, 0.2 * k], BONE, R); both(e => { d.box(at(0.085 * e, 0.07, 0.19), [0.095 * k, 0.1 * k, 0.06 * k], DARK, R); d.geo(new THREE.ConeGeometry(0.05 * k, 0.42 * k, 6), BONE, at(0.3 * e, 0.24, 0), [0, r, -1.05 * e]); }); };
  const stack = (m, x, y, z, h, lean = 0) => { m.geo(cyl(0.085, 0.1, h, 9), STEEL, [x, y + h / 2, z], [lean, 0, 0]); m.geo(cyl(0.115, 0.115, 0.12, 9), IRON, [x, y + h * 0.25, z + lean * -h * 0.25], [lean, 0, 0]); m.geo(cyl(0.1, 0.085, 0.14, 9), DARK, [x, y + h, z + lean * h / 2], [lean, 0, 0]); };
  const drum = (m, p, r = [0, 0, 0], hex = CLOTH) => { m.geo(cyl(0.29, 0.29, 0.86, 12), hex, p, r); [-0.24, 0.24].forEach(o => { const v = new THREE.Vector3(0, o, 0).applyEuler(new THREE.Euler(...r)); m.geo(cyl(0.31, 0.31, 0.06, 12), IRON, [p[0] + v.x, p[1] + v.y, p[2] + v.z], r); }); };
  // 보닛 밖으로 드러난 엔진과 흡기구
  const blower = (m, x, y, z, k = 1) => { m.box([x, y, z], [0.62 * k, 0.3 * k, 0.72 * k], IRON); m.box([x, y + 0.24 * k, z], [0.44 * k, 0.22 * k, 0.6 * k], STEEL); m.box([x, y + 0.45 * k, z + 0.04], [0.52 * k, 0.24 * k, 0.44 * k], YEL); m.box([x, y + 0.46 * k, z + 0.27 * k], [0.42 * k, 0.15 * k, 0.04], DARK); both(e => [-0.24, 0, 0.24].forEach(q => bar(m, [x + 0.3 * k * e, y + 0.02, z + q * k], [x + 0.56 * k * e, y - 0.2 * k, z + q * k - 0.14], 0.045 * k, STEEL))); };
  const flag = (d, m, x, y, z, h, hex) => { m.geo(cyl(0.022, 0.03, h, 5), IRON, [x, y + h / 2, z], [-0.12, 0, 0]); [0, 1, 2].forEach(i => d.box([x, y + h * 0.9 - 0.02 * i, z - 0.34 - i * 0.26 - h * 0.1], [0.025, 0.42 - i * 0.1, 0.28], hex, [0.14 * i, (i % 2 ? 0.25 : -0.2), 0])); };
  // 창문에 덧댄 쇠살
  const mesh = (m, x, y, z0, z1, h, n) => { for (let i = 0; i <= n; i++) m.box([x, y, z0 + (z1 - z0) * i / n], [0.05, h, 0.05], IRON); [-0.25, 0.25].forEach(k => m.box([x, y + h * k, (z0 + z1) / 2], [0.045, 0.045, z1 - z0], IRON)); };

  const BUILD = {
    bus(m, d, g, C = 0xd98a1e) {
      m.box([0, 0.72, -0.1], [1.9, 0.3, 6.0], DARK);
      m.geo(loft([[-3.05, 0.62, 1.62, 1.2, 1.22], [1.75, 0.62, 1.62, 1.2, 1.22], [2.0, 0.62, 1.5, 1.08, 1.02], [2.95, 0.66, 1.42, 0.98, 0.92]], (z, t) => (within(t, 0.42, 0.56) ? DARK : C), { cap: 0.1, pow: 8 }), 0);
      m.geo(loft([[-3.02, 1.55, 2.95, 1.2, 1.1], [1.45, 1.55, 2.95, 1.2, 1.1], [1.72, 1.55, 2.85, 1.15, 1.02]], (z, t, u) => (t > 0.84 ? C : t < 0.14 ? C : z > 1.4 && Math.abs(u) < 0.9 ? GLASS : Math.abs(u) > 0.9 && z > -2.8 && z < 1.3 && ((z + 2.8) % 0.84) > 0.14 ? GLASS : C), { cuts: [-2.8, 1.3], cap: 0.1, pow: 9, seg: 44 }), 0);
      // 옆구리 장갑판과 가시, 창살
      both(e => { [[-2.3, 1.25, IRON], [-0.95, 1.3, RUST], [0.5, 1.4, STEEL]].forEach(([z, w, c], i) => plate(m, [1.27 * e, 1.14 + (i % 2) * 0.08, z], [w, 0.78, 0.08], c, [0, 0, 0], true)); for (let i = 0; i < 7; i++) spike(m, [1.3 * e, 1.05 + (i % 2) * 0.28, -2.7 + i * 0.62], [0, 0, -H * e], 0.42); mesh(m, 1.19 * e, 2.22, -2.7, 1.2, 0.86, 9); plate(m, [1.2 * e, 2.24, -1.5], [0.85, 0.7, 0.06], RUST, [0, 0, 0], true); });
      // 앞: 두꺼운 밀판과 해골
      m.box([0, 0.72, 3.32], [2.9, 0.85, 0.16], STEEL, [-0.28, 0, 0]); m.box([0, 0.34, 3.5], [3.0, 0.14, 0.3], IRON, [-0.5, 0, 0]); for (let i = -3; i <= 3; i++) { spike(m, [i * 0.42, 0.72, 3.4], [H * 0.9, 0, 0], 0.55, 0.09); m.box([i * 0.42, 1.0, 3.3], [0.08, 0.5, 0.1], i % 2 ? YEL : DARK, [-0.28, 0, 0]); } both(e => bar(m, [0.8 * e, 0.8, 2.6], [1.0 * e, 0.8, 3.28], 0.08)); skull(d, g, [0, 1.62, 2.86], 1.5); lamp(m, g, 0.72, 1.3, 2.98, 0.17);
      [-0.5, 0, 0.5].forEach(x => m.box([x, 2.3, 1.78], [0.06, 1.0, 0.05], IRON, [-0.1, 0, 0])); m.box([0, 2.72, 1.72], [2.0, 0.26, 0.08], RUST, [-0.1, 0, 0]);
      // 지붕: 난간, 드럼통, 조명, 깃발
      both(e => { bar(m, [1.02 * e, 3.32, -2.7], [1.02 * e, 3.32, 1.1]); [-2.7, -1.45, -0.2, 1.1].forEach(z => { bar(m, [1.02 * e, 2.92, z], [1.02 * e, 3.36, z]); spike(m, [1.02 * e, 3.34, z], [0, 0, -0.3 * e], 0.34, 0.05); }); bar(m, [-1.02, 3.32, e > 0 ? 1.1 : -2.7], [1.02, 3.32, e > 0 ? 1.1 : -2.7]); stack(m, 1.06 * e, 1.9, -3.05, 1.7, -0.14); flag(d, m, 0.95 * e, 3.0, -2.65, 1.7, e > 0 ? CLOTH : 0x2b2622); });
      drum(m, [-0.45, 3.24, -2.0], [H, 0, 0]); drum(m, [0.25, 3.24, -2.0], [H, 0, 0], 0x3f5a4a); d.geo(tire(0.46, 0.28).rotateZ(H), DARK, [0.3, 3.1, -0.7]); d.box([-0.45, 3.14, -0.6], [0.8, 0.4, 0.9], 0x6a5236, [0, 0.2, 0]); for (let i = -1; i <= 1; i++) { m.box([i * 0.5, 3.12, 1.15], [0.34, 0.26, 0.2], DARK); g.box([i * 0.5, 3.12, 1.26], [0.26, 0.18, 0.03], 0xffdf9a); }
      m.box([0, 1.5, -3.12], [1.2, 1.5, 0.07], RUST); m.box([0, 1.5, -3.17], [0.12, 1.5, 0.05], IRON); tail(g, 0.95, 1.1, -3.16); m.box([0, 0.62, -3.25], [2.4, 0.22, 0.2], STEEL);
      return { wheels: [[1.05, 2.0, 0.56, 0.42], [1.05, -1.9, 0.6, 0.55]], hub: STEEL, pipes: [1.06, 3.6, -3.3, true] };
    },
    truck(m, d, g, C = 0x74803a) {
      m.box([0, 0.78, -0.3], [1.3, 0.34, 5.6], DARK);
      // 머리
      m.geo(loft([[0.95, 0.7, 1.72, 1.16, 1.14], [1.75, 0.7, 1.72, 1.16, 1.1], [1.95, 0.7, 1.55, 0.82, 0.78], [3.0, 0.74, 1.46, 0.74, 0.7]], (z, t) => (within(t, 0.3, 0.4) ? DARK : C), { cap: 0.1, pow: 7 }), 0);
      m.geo(loft([[0.95, 1.65, 2.62, 1.12, 1.0], [1.55, 1.65, 2.62, 1.12, 1.0], [1.86, 1.65, 2.5, 1.06, 0.9]], (z, t, u) => (t > 0.8 || t < 0.16 ? C : z > 1.5 ? (Math.abs(u) < 0.88 ? GLASS : C) : Math.abs(u) > 0.9 && within(z, 1.02, 1.5) ? GLASS : C), { cuts: [1.02, 1.5], cap: 0.08, pow: 8 }), 0);
      both(e => { m.geo(loft([[1.75, 0.78, 1.18, 0.24, 0.2], [2.9, 0.78, 1.14, 0.24, 0.18]], RUST, { cap: 0.1 }), 0, [0.96 * e, 0, 0]); plate(m, [1.17 * e, 1.3, 1.35], [0.7, 0.55, 0.07], STEEL, [0, 0, 0], true); mesh(m, 1.12 * e, 2.15, 1.0, 1.55, 0.7, 3); stack(m, 1.02 * e, 1.1, 0.72, 2.5); stack(m, 0.8 * e, 1.1, 0.66, 2.1); });
      m.box([0, 2.3, 1.95], [1.9, 0.07, 0.06], IRON); m.box([0, 2.05, 2.0], [1.95, 0.07, 0.06], IRON); m.box([0, 2.74, 1.95], [2.1, 0.08, 0.55], C, [0.25, 0, 0]); blower(m, 0, 1.62, 2.45, 1.15);
      // 앞: 제설판처럼 벌어진 쇠 밀판
      both(e => { m.box([0.66 * e, 0.72, 3.35], [1.5, 1.05, 0.13], STEEL, [-0.12, 0.48 * e, 0]); m.box([0.66 * e, 1.22, 3.3], [1.5, 0.12, 0.2], YEL, [-0.12, 0.48 * e, 0]); [0.25, 0.7, 1.15].forEach(x => spike(m, [x * e, 0.5, 3.68 - x * 0.5], [H, 0, 0.3 * -e], 0.5, 0.08)); }); m.box([0, 0.72, 3.68], [0.16, 1.15, 0.16], IRON); lamp(m, g, 0.5, 1.5, 3.08, 0.15); skull(d, g, [0, 1.86, 3.0], 1.1);
      // 짐칸: 가시 울타리 안의 기름통과 대포 자리
      m.box([0, 1.02, -1.45], [2.4, 0.16, 4.0], RUST); both(e => { [[-2.75, 1.1, IRON], [-1.55, 1.15, C], [-0.35, 1.05, STEEL]].forEach(([z, w, c], i) => plate(m, [1.2 * e, 1.5 + (i % 2) * 0.1, z], [w, 0.85, 0.08], c, [0, 0, 0], true)); for (let i = 0; i < 6; i++) { m.box([1.2 * e, 1.95, -3.2 + i * 0.68], [0.1, 0.9, 0.1], IRON); spike(m, [1.2 * e, 2.38, -3.2 + i * 0.68], [0, 0, -0.35 * e], 0.45); } bar(m, [1.2 * e, 2.25, -3.3], [1.2 * e, 2.25, 0.2], 0.05); bar(m, [-1.15, 2.25, -3.35], [1.15, 2.25, -3.35], 0.05); flag(d, m, 1.1 * e, 1.9, -3.3, 2.1, e > 0 ? CLOTH : 0x2b2622); });
      m.geo(cyl(0.74, 0.74, 2.5, 16), 0x8f8a80, [0, 1.86, -1.25], [H, 0, 0]); [-2.1, -1.25, -0.4].forEach(z => m.geo(cyl(0.78, 0.78, 0.12, 16), IRON, [0, 1.86, z], [H, 0, 0])); m.geo(cyl(0.2, 0.2, 0.3, 10), IRON, [0, 2.66, -1.25]); both(e => drum(m, [0.55 * e, 1.55, -2.95], [0, 0, 0], e > 0 ? 0x3f5a4a : CLOTH)); tail(g, 0.95, 1.05, -3.5); plate(m, [0, 1.45, -3.42], [2.2, 0.7, 0.08], RUST);
      return { wheels: [[1.02, 2.1, 0.58, 0.42], [1.02, -1.25, 0.6, 0.6], [1.02, -2.6, 0.6, 0.6]], hub: YEL, pipes: [1.02, 3.6, 0.72, true] };
    },
    mini(m, d, g, C = 0xcf5426) {
      // 지붕을 잘라 내고 쇠파이프를 두른 딱정벌레 차
      m.geo(loft([[-1.3, 0.5, 1.12, 0.66, 0.5], [-0.7, 0.46, 1.16, 0.74, 0.66], [0.5, 0.46, 1.08, 0.74, 0.64], [1.35, 0.5, 0.86, 0.56, 0.4]], (z, t) => (t < 0.22 ? DARK : C), { cap: 0.2, pow: 3 }), 0);
      m.geo(loft([[-1.0, 1.02, 1.5, 0.6, 0.4], [-0.55, 1.02, 1.74, 0.66, 0.46], [0.2, 1.02, 1.74, 0.66, 0.46], [0.62, 1.0, 1.4, 0.62, 0.42]], (z, t, u) => (t > 0.82 ? C : z > 0.3 ? GLASS : Math.abs(u) > 0.7 && within(z, -0.7, 0.2) ? GLASS : C), { cuts: [-0.7, 0.2, 0.3], cap: 0.12, pow: 3.2 }), 0);
      both(e => { [[0.98, 0.42], [-0.98, 0.5]].forEach(([z, r]) => m.geo(new THREE.TorusGeometry(r, 0.1, 6, 12, Math.PI).rotateY(H).scale(2.2, 1, 1), z > 0 ? C : RUST, [0.84 * e, 0.48, z])); const P = [[0.5, 0.95, 1.25], [0.62, 1.86, 0.45], [0.62, 1.94, -0.62], [0.52, 1.0, -1.5]]; for (let i = 0; i < 3; i++) bar(m, P[i].map((v, k) => (k ? v : v * e)), P[i + 1].map((v, k) => (k ? v : v * e)), 0.045, IRON); g.geo(cyl(0.13, 0.13, 0.08, 10), 0xffdf9a, [0.42 * e, 2.05, 0.5], [H, 0, 0]); m.geo(cyl(0.16, 0.13, 0.14, 10), DARK, [0.42 * e, 2.05, 0.42], [H, 0, 0]); spike(m, [0.86 * e, 0.62, 0], [0, 0, -H * e], 0.34, 0.06); spike(m, [0.86 * e, 0.62, 0.4], [0, 0, -H * e], 0.34, 0.06); m.geo(cyl(0.07, 0.09, 0.9, 8), STEEL, [0.3 * e, 1.02, -1.68], [-0.9, 0, 0]); });
      [0.45, -0.62].forEach(z => bar(m, [-0.62, z > 0 ? 1.86 : 1.94, z], [0.62, z > 0 ? 1.86 : 1.94, z])); m.box([0, 0.92, -1.42], [0.66, 0.4, 0.46], IRON); m.box([0, 1.16, -1.42], [0.4, 0.16, 0.36], YEL); d.geo(tire(0.34, 0.22).rotateZ(H), DARK, [0, 2.06, -0.16]); d.box([0, 2.24, -0.16], [0.5, 0.18, 0.4], 0x6a5236, [0, 0.3, 0]);
      both(e => bar(m, [0.5 * e, 0.5, 1.4], [0.62 * e, 0.62, 1.78], 0.05)); bar(m, [-0.7, 0.62, 1.78], [0.7, 0.62, 1.78], 0.06, STEEL); bar(m, [-0.5, 0.92, 1.7], [0.5, 0.92, 1.7], 0.05, STEEL); skull(d, g, [0, 1.06, 1.32], 0.95); lamp(m, g, 0.5, 0.82, 1.42, 0.12); tail(g, 0.5, 0.85, -1.5); flag(d, m, -0.62, 1.2, -1.35, 1.6, CLOTH);
      return { wheels: [[0.84, 1.0, 0.4, 0.3], [0.86, -1.0, 0.48, 0.44]], hub: YEL, pipes: [0.3, 1.3, -2.0, false] };
    },
    police(m, d, g, C = 0x2f4a6c) {
      const door = z => within(z, -0.85, 0.55);
      m.geo(loft([[-1.95, 0.5, 1.06, 0.92, 0.86], [-1.0, 0.46, 1.1, 0.97, 0.9], [0.6, 0.46, 1.08, 0.97, 0.9], [1.9, 0.5, 0.96, 0.9, 0.82]], (z, t, u) => (t < 0.2 ? DARK : door(z) && Math.abs(u) > 0.8 ? 0xcfc6b0 : C), { cuts: [-0.85, 0.55], cap: 0.14, pow: 5 }), 0);
      m.geo(loft([[-1.3, 1.02, 1.5, 0.84, 0.66], [-0.95, 1.02, 1.7, 0.86, 0.7], [0.2, 1.02, 1.7, 0.86, 0.7], [0.8, 1.0, 1.34, 0.82, 0.62]], (z, t, u) => (t > 0.8 || t < 0.14 ? C : z > 0.25 || z < -0.95 ? (Math.abs(u) < 0.9 ? GLASS : C) : Math.abs(z + 0.3) < 0.07 ? C : GLASS), { cuts: [-0.95, -0.37, -0.23, 0.25], cap: 0.12, pow: 5 }), 0);
      both(e => { plate(m, [0.99 * e, 0.84, -0.15], [1.25, 0.42, 0.07], 0xbdb39c, [0, 0, 0], true); m.geo(cyl(0.17, 0.17, 0.05, 5), YEL, [1.035 * e, 0.84, -0.15], [0, 0, H]); mesh(m, 0.84 * e, 1.38, -0.9, 0.3, 0.5, 4); plate(m, [0.96 * e, 0.84, 1.45], [0.6, 0.36, 0.06], RUST, [0, 0, 0], true); [-1.55, -1.2].forEach(z => spike(m, [0.95 * e, 0.9, z], [0, 0, -H * e], 0.36, 0.065)); bar(m, [0.72 * e, 1.02, 0.95], [0.64 * e, 1.8, 0.2]); bar(m, [0.64 * e, 1.8, 0.2], [0.64 * e, 1.8, -0.95]); bar(m, [0.64 * e, 1.8, -0.95], [0.74 * e, 1.06, -1.75]); [0.3, 0.55].forEach(z => m.geo(cyl(0.055, 0.055, 0.7, 8), STEEL, [1.02 * e, 0.5, z - 0.4], [H, 0, 0])); });
      bar(m, [-0.64, 1.8, 0.2], [0.64, 1.8, 0.2]); bar(m, [-0.64, 1.8, -0.95], [0.64, 1.8, -0.95]); m.box([0, 1.76, -0.35], [1.2, 0.09, 0.34], DARK); m.box([0, 1.16, 1.2], [0.9, 0.1, 0.7], DARK); blower(m, 0, 1.2, 1.25, 0.82);
      // 앞: 경찰용 밀대를 겹쳐 만든 충각
      m.box([0, 0.62, 2.16], [1.7, 0.18, 0.16], STEEL); m.box([0, 0.98, 2.14], [1.25, 0.1, 0.12], STEEL); both(e => { m.box([0.42 * e, 0.8, 2.18], [0.13, 0.7, 0.16], IRON); m.box([0.78 * e, 0.72, 2.05], [0.12, 0.4, 0.3], IRON, [0, 0.5 * e, 0]); }); [-0.66, -0.22, 0.22, 0.66].forEach(x => spike(m, [x, 0.62, 2.2], [H, 0, 0], 0.42)); lamp(m, g, 0.64, 0.86, 1.98, 0.13); tail(g, 0.66, 0.9, -2.08); m.box([0, 0.55, -2.1], [1.7, 0.18, 0.14], STEEL); d.geo(tire(0.38, 0.26).rotateX(0.35).rotateY(H), DARK, [0, 1.14, -1.72]); flag(d, m, 0.72, 1.05, -1.75, 1.6, 0x2b2622);
      return { wheels: [[0.9, 1.25, 0.43, 0.32], [0.92, -1.25, 0.48, 0.42]], hub: STEEL, siren: true, pipes: [1.02, 0.5, -0.5, false] };
    },
    sport(m, d, g, C = 0xc02a1e) {
      // 바퀴가 드러난 납작한 경주차. 뒤에 제트 엔진을 달았다
      const line = u => Math.abs(u) < 0.26;
      m.geo(loft([[-1.5, 0.42, 1.0, 0.62, 0.5], [-0.6, 0.38, 1.02, 0.72, 0.58], [0.3, 0.36, 0.86, 0.62, 0.46], [1.3, 0.38, 0.66, 0.36, 0.26], [2.1, 0.4, 0.54, 0.26, 0.18]], (z, t, u, ny) => (ny > 0.3 && line(u) ? 0xd8cdb4 : t < 0.16 ? DARK : C), { cap: 0.14, pow: 3.4, ring: 56 }), 0);
      m.geo(loft([[-0.85, 0.96, 1.16, 0.44, 0.3], [-0.45, 0.94, 1.42, 0.46, 0.32], [0.1, 0.88, 1.36, 0.44, 0.28], [0.5, 0.82, 0.98, 0.4, 0.26]], (z, t, u) => (z < -0.42 || t > 0.9 ? C : GLASS), { cuts: [-0.42], cap: 0.1, pow: 3 }), 0);
      both(e => { m.box([0.72 * e, 0.62, -0.2], [0.36, 0.36, 1.5], IRON); plate(m, [0.92 * e, 0.66, -0.2], [1.2, 0.34, 0.05], RUST, [0, 0, 0], true); [0.15, -0.15, -0.45].forEach(z => bar(m, [0.5 * e, 0.95, z], [0.95 * e, 1.15, z - 0.35], 0.05, STEEL)); bar(m, [0.3 * e, 0.55, 1.5], [0.85 * e, 0.45, 1.3], 0.045); bar(m, [0.3 * e, 0.75, 1.2], [0.85 * e, 0.5, 1.3], 0.04); bar(m, [0.42 * e, 0.92, 0.42], [0.36 * e, 1.52, -0.5], 0.04); bar(m, [0.36 * e, 1.52, -0.5], [0.44 * e, 1.0, -1.2], 0.04); m.box([0.72 * e, 1.52, -1.72], [0.06, 0.5, 0.62], IRON); bar(m, [0.45 * e, 0.95, -1.4], [0.5 * e, 1.5, -1.7], 0.04); });
      bar(m, [-0.36, 1.52, -0.5], [0.36, 1.52, -0.5], 0.04); m.box([0, 1.66, -1.72], [1.9, 0.07, 0.5], C, [-0.16, 0, 0]); m.box([0, 1.74, -1.95], [1.9, 0.12, 0.05], YEL); m.geo(cyl(0.34, 0.28, 1.5, 14), STEEL, [0, 0.98, -1.5], [H, 0, 0]); m.geo(cyl(0.3, 0.38, 0.3, 14), IRON, [0, 0.98, -2.3], [H, 0, 0]); m.geo(cyl(0.38, 0.38, 0.1, 14), YEL, [0, 0.98, -0.95], [H, 0, 0]); g.geo(cyl(0.24, 0.24, 0.04, 14), 0xff8a2a, [0, 0.98, -2.44], [H, 0, 0]);
      m.box([0, 0.4, 2.15], [1.85, 0.06, 0.4], STEEL); both(e => { m.box([0.92 * e, 0.5, 2.12], [0.05, 0.28, 0.46], RUST); spike(m, [0.45 * e, 0.42, 2.3], [H, 0, 0], 0.36, 0.055); }); skull(d, g, [0, 0.72, 1.86], 0.75); lamp(m, g, 0.36, 0.72, 1.55, 0.1); tail(g, 0.55, 0.8, -1.62);
      return { wheels: [[0.92, 1.3, 0.4, 0.34], [0.9, -1.2, 0.52, 0.52]], hub: YEL, pipes: [0, 0.98, -2.45, false] };
    }
  };

  let flameM, sirens;
  // tint: 차체 색을 바꿀 때 (추격자). tint 가 있으면 지붕에 총을, 없으면(내 차) 옆과 뒤에 꼬챙이를 단다
  function createModel(spec, tint) {
    const { metal, matte, glow } = window.ApexRaceLook.materials(), { glowMat } = window.ApexRideKit; flameM = flameM || glowMat(0xff8a24, 1.9); sirens = sirens || [glowMat(0xff2a20, 1.8), glowMat(0xffa020, 1.8)];
    const root = new THREE.Group(), body = new THREE.Group(), m = new MeshBuilder(), d = new MeshBuilder(), g = new MeshBuilder(), D = BUILD[spec.id](m, d, g, tint); root.add(body); body.add(m.mesh(metal), d.mesh(matte), new THREE.Mesh(g.build(), glow));
    const part = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); body.add(o); return o; };
    const siren = D.siren ? [-1, 1].map((e, i) => part(round(0.44, 0.17, 0.26, 0.05), sirens[i], 0.32 * e, 1.88, -0.35)) : null;
    // 터보 불꽃: 선 배기관은 위로, 누운 배기관은 뒤로 뿜는다
    const [px, py, pz, upright] = D.pipes, flames = (px ? [-1, 1] : [0]).map(e => { const k = px ? 0.17 : 0.3, o = part(new THREE.ConeGeometry(k, px ? 1.1 : 2.0, 9).rotateX(-H).translate(0, 0, px ? -0.55 : -1), flameM, px * e, py, pz); if (upright) o.rotation.x = 1.15; o.visible = false; return o; });
    // 바퀴: 깍두기 타이어와 볼트 박힌 휠
    const wheels = []; D.wheels.forEach(([x, z, r, w]) => both(e => {
      const o = new THREE.Group(), t = new MeshBuilder().geo(tire(r * 0.95, w), 0x211f1f), h = new MeshBuilder().geo(cyl(r * 0.6, r * 0.6, w * 0.94, 14), D.hub, [0, 0, 0], [0, 0, H]).geo(cyl(r * 0.46, r * 0.46, w * 0.98, 14), 0x2c2826, [0, 0, 0], [0, 0, H]).geo(cyl(r * 0.16, r * 0.2, w * 1.16, 8), D.hub, [0, 0, 0], [0, 0, H]);
      for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; t.box([0, Math.cos(a) * r * 0.97, Math.sin(a) * r * 0.97], [w * 0.96, r * 0.12, r * 0.17], 0x2c2927, [a, (i % 2 ? 0.25 : -0.25), 0]); } for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; h.box([w * 0.46 * e, Math.cos(a) * r * 0.32, Math.sin(a) * r * 0.32], [w * 0.14, r * 0.42, r * 0.13], D.hub, [a, 0, 0]); }
      const spin = new THREE.Group(); spin.add(t.mesh(matte), h.mesh(metal)); o.add(spin); o.position.set((x + 0.03) * e, r, z); root.add(o); wheels.push({ o, spin, r, front: z > 0 });
    }));
    // 추격자의 지붕 총. 쏠 상대 쪽으로 돈다
    let gun = null, spikes = null;
    if (tint !== undefined) { const b = new MeshBuilder(); gun = new THREE.Group(); b.geo(cyl(0.34, 0.42, 0.3, 10), IRON, [0, -0.3, 0]); b.box([0, 0, 0], [0.42, 0.34, 0.8], STEEL); both(e => { b.geo(cyl(0.075, 0.075, 1.5, 8), DARK, [0.13 * e, 0.03, 1.0], [H, 0, 0]); b.geo(cyl(0.11, 0.11, 0.2, 8), YEL, [0.13 * e, 0.03, 1.7], [H, 0, 0]); b.box([0.42 * e, 0.12, 0.1], [0.06, 0.62, 0.7], RUST); }); b.box([0, 0.1, -0.5], [0.5, 0.3, 0.3], YEL); gun.add(b.mesh(metal)); gun.position.set(0, spec.gun, -0.2); body.add(gun); }
    // 내 차의 꼬챙이: 평소에는 차체 안에 숨어 있다가 옆과 뒤로 튀어나온다
    else {
      const [w, l] = spec.size, one = (x, z, r) => { const b = new MeshBuilder(), o = new THREE.Group(); b.geo(cyl(0.11, 0.15, 1.9, 7).translate(0, 0.95, 0), STEEL, [0, 0, 0], [H, 0, 0]); b.geo(new THREE.ConeGeometry(0.3, 0.9, 7).translate(0, 2.2, 0), 0xe9e2cf, [0, 0, 0], [H, 0, 0]); [0.7, 1.3].forEach(q => b.geo(cyl(0.2, 0.2, 0.14, 7), CLOTH, [0, 0, q], [H, 0, 0])); o.add(b.mesh(metal)); o.position.set(x, 0.85, z); o.rotation.y = r; o.scale.z = 0.02; root.add(o); return o; };
      spikes = []; both(e => [-0.28, 0, 0.28].forEach(k => spikes.push(one(w * 0.42 * e, l * k, H * e)))); [-0.3, 0.3].forEach(k => spikes.push(one(w * k, -l * 0.46, Math.PI))); spikes.forEach(o => { o.visible = false; });
    }
    let t = 0;
    // o: { speed, steer(+ 오른쪽), roll, squat, boost, aim: 총이 볼 방향(차 기준), stab: 꼬챙이가 나온 정도(0~1) }
    function update(dt, o) {
      t += dt; wheels.forEach(w => { w.spin.rotation.x += o.speed * dt / w.r; w.o.rotation.y = w.front ? -o.steer * 0.5 : 0; });
      const k = Math.min(1, Math.abs(o.speed) / 10 + 0.3); body.rotation.set(o.squat + Math.sin(t * 23) * 0.004 * k, 0, o.roll + Math.sin(t * 17) * 0.005 * k); body.position.y = (o.bounce || 0) + Math.sin(t * 34) * 0.012 * k;
      if (gun) gun.rotation.y = o.aim || 0; if (spikes) spikes.forEach(s => { s.visible = o.stab > 0.02; s.scale.z = Math.max(0.02, o.stab || 0); });
      flames.forEach(f => { f.visible = o.boost; if (o.boost) f.scale.set(1, 1, 0.7 + Math.random() * 0.8); }); if (siren) siren.forEach((s, i) => { s.visible = (Math.floor(t * 5) % 2 === 0) === (i === 0); });
    }
    return { root, body, update };
  }
  window.ApexRaceModels = { createModel };
})();
