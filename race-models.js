/* =========================================================================
   RACE MODELS — 미니카 5종. 짧고 통통한 비율에 큰 바퀴, 반짝이는 도장의 장난감 자동차
   좌표: 바닥 중심이 원점, 앞 = +Z, 왼쪽 = +X, 단위 m. 재질은 race-look.js, 도형은 race-shapes.js
   ========================================================================= */
(() => {
  'use strict';
  const { MeshBuilder } = window.ApexRideKit, { round, loft, cyl, ball, tire } = window.ApexRaceShapes, H = Math.PI / 2;
  const GLASS = 0x1c2f45, DARK = 0x22252d, CHROME = 0xd3dbe4, WHITE = 0xfaf7f0, both = f => [-1, 1].forEach(f), within = (v, a, b) => v > a && v < b;
  // 창문 색: 앞뒤 유리와 옆 창. z0~z1 사이에서 기둥(pillars)만 차체 색으로 남긴다
  const cabin = (body, roof, [t0, t1], z0, z1, pillars, half) => (z, t, u) => { if (t > t1) return roof; if (t < t0) return body; if (z < z0 || z > z1) return Math.abs(u) < 0.9 ? GLASS : body; return pillars.some(p => Math.abs(z - p) < half) ? body : GLASS; };
  const edges = (z0, z1, pillars, half) => [z0, z1, ...pillars.flatMap(p => [p - half, p + half])];
  // b: 반짝이는 도장, m: 무광(플라스틱·나무), g: 빛나는 부분
  const lamp = (b, g, x, y, z, r) => both(e => { b.geo(cyl(r * 1.22, r * 1.22, 0.1, 18), CHROME, [x * e, y, z], [H, 0, 0]); g.geo(ball(r, 14).scale(1, 1, 0.5), 0xfff3c4, [x * e, y, z + 0.04]); });
  const tail = (g, x, y, z, w = 0.26, h = 0.15) => both(e => g.geo(round(w, h, 0.1, 0.045), 0xff3a2c, [x * e, y, z]));
  const plate = (m, y, z, back) => { m.geo(round(0.46, 0.17, 0.04, 0.03), WHITE, [0, y, z]); [-0.12, 0, 0.12].forEach(x => m.geo(round(0.06, 0.09, 0.02, 0.01), 0x33415c, [x, y, z + (back ? -0.02 : 0.02)])); };
  const mirrors = (b, x, y, z, c) => both(e => b.geo(round(0.2, 0.16, 0.12, 0.05), c, [x * e, y, z]));
  const BUILD = {
    bus(b, m, g, C = 0xffb414) {
      const P = [-1.45, -0.7, 0.05, 0.75], z0 = -2.05, z1 = 1.12;
      b.geo(loft([[-2.28, 0.42, 1.3, 1.0, 1.04], [1.5, 0.42, 1.3, 1.0, 1.04], [1.72, 0.42, 1.22, 0.98, 0.94], [2.3, 0.44, 1.1, 0.9, 0.84]], (z, t) => (within(t, 0.52, 0.62) || within(t, 0.24, 0.31) ? DARK : C), { cap: 0.16, pow: 5 }), 0);
      b.geo(loft([[-2.26, 1.12, 2.5, 1.03, 0.94], [1.2, 1.12, 2.5, 1.03, 0.94], [1.4, 1.12, 2.4, 1.0, 0.88]], cabin(C, WHITE, [0.3, 0.74], z0, z1, P, 0.075), { cuts: edges(z0, z1, P, 0.075), cap: 0.16, pow: 6, seg: 30 }), 0);
      both(e => both(f => { b.geo(cyl(0.12, 0.14, 0.12, 14), DARK, [0.55 * e, 2.47, f > 0 ? 1.2 : -2.05]); g.geo(ball(0.115, 12), f * e > 0 ? 0xff5a3c : 0xffc84a, [0.55 * e, 2.56, f > 0 ? 1.2 : -2.05]); }));
      m.geo(round(1.9, 0.24, 0.24, 0.1), DARK, [0, 0.5, 2.42]); m.geo(round(1.95, 0.22, 0.2, 0.09), DARK, [0, 0.5, -2.42]); for (let i = -2; i <= 2; i++) m.geo(round(0.09, 0.34, 0.05, 0.02), DARK, [i * 0.17, 0.86, 2.46]);
      m.geo(cyl(0.27, 0.27, 0.05, 8), 0xe23b30, [1.18, 1.32, 0.95], [0, 0, H]); m.geo(round(0.02, 0.07, 0.3, 0.01), WHITE, [1.21, 1.32, 0.95]); [-1.2, 0.3].forEach(z => b.geo(round(0.62, 0.1, 0.5, 0.05), C, [0, 2.52, z])); mirrors(m, 1.12, 1.62, 1.42, DARK); plate(m, 0.78, -2.43, true);
      lamp(b, g, 0.62, 0.86, 2.42, 0.16); tail(g, 0.78, 0.98, -2.42); return { wheels: [[0.92, 1.5, 0.46, 0.36], [0.92, -1.4, 0.46, 0.36]], hub: 0xf2e7c9 };
    },
    truck(b, m, g, C = 0x2c8fe6) {
      const z0 = 0.72, z1 = 1.5; m.geo(round(1.5, 0.26, 4.7, 0.1), DARK, [0, 0.55, -0.05]);
      b.geo(loft([[0.42, 0.46, 1.3, 1.0, 1.0], [1.55, 0.46, 1.3, 1.0, 1.0], [1.8, 0.46, 1.2, 0.98, 0.9], [2.32, 0.46, 1.08, 0.9, 0.8]], (z, t) => (within(t, 0.34, 0.44) ? WHITE : C), { cap: 0.16, pow: 4.5 }), 0);
      b.geo(loft([[0.42, 1.1, 2.12, 0.99, 0.84], [1.25, 1.1, 2.12, 0.99, 0.84], [1.62, 1.1, 1.98, 0.96, 0.76]], cabin(C, WHITE, [0.26, 0.76], z0, z1, [], 0), { cuts: [z0, z1], cap: 0.15, pow: 4.5 }), 0);
      m.geo(round(2.1, 0.14, 2.75, 0.06), 0x9a6638, [0, 0.98, -1.12]); both(e => { [1.18, 1.42].forEach(y => m.geo(round(0.09, 0.17, 2.75, 0.04), 0xc98d50, [1.02 * e, y, -1.12])); [-2.4, -1.5, -0.6, 0.2].forEach(z => m.geo(round(0.11, 0.62, 0.13, 0.04), 0x7d5029, [1.08 * e, 1.26, z])); }); [1.18, 1.42].forEach(y => m.geo(round(2.06, 0.17, 0.09, 0.04), 0xc98d50, [0, y, -2.48]));
      [[-0.46, 0.0, 0.84, 0xff6b6b, 0xfff2c9], [0.5, -0.12, 0.72, 0x55c98a, 0xffffff], [-0.5, -0.98, 0.74, 0xffc94a, 0xe85a4f], [0.44, -1.02, 0.92, 0xb48ae8, 0xffffff], [-0.42, -1.9, 0.88, 0x58b8f0, 0xffe07a], [0.52, -1.96, 0.7, 0xff9a4a, 0xffffff]].forEach(([x, z, s, c, t], i) => { const r = i * 0.13 - 0.3; b.geo(round(s, s, s, 0.08), c, [x, 1.05 + s / 2, z], [0, r, 0]); b.geo(round(s + 0.03, s + 0.03, s * 0.18, 0.02), t, [x, 1.05 + s / 2, z], [0, r, 0]); b.geo(round(s * 0.18, s + 0.03, s + 0.03, 0.02), t, [x, 1.05 + s / 2, z], [0, r, 0]); both(e => b.geo(ball(s * 0.15, 10).scale(1.3, 0.8, 0.8), t, [x + Math.cos(r) * s * 0.17 * e, 1.1 + s, z - Math.sin(r) * s * 0.17 * e])); });
      both(e => b.geo(cyl(0.075, 0.075, 1.25, 12), CHROME, [0.9 * e, 1.72, 0.3])); b.geo(round(1.95, 0.22, 0.22, 0.1), CHROME, [0, 0.52, 2.44]); for (let i = -2; i <= 2; i++) b.geo(round(0.1, 0.32, 0.05, 0.02), CHROME, [i * 0.17, 0.84, 2.48]); [-0.4, 0, 0.4].forEach(x => g.geo(ball(0.07, 10), 0xffc04a, [x, 2.16, 1.3]));
      mirrors(b, 1.08, 1.55, 1.55, CHROME); lamp(b, g, 0.62, 0.86, 2.44, 0.15); tail(g, 0.8, 0.8, -2.5); return { wheels: [[0.9, 1.5, 0.48, 0.38], [0.9, -0.75, 0.48, 0.4], [0.9, -1.78, 0.48, 0.4]], hub: CHROME };
    },
    mini(b, m, g, C = 0x35c99a) {
      const P = [-0.32], z0 = -0.92, z1 = 0.4;
      b.geo(loft([[-1.3, 0.34, 0.92, 0.84, 0.76], [-0.6, 0.32, 1.02, 0.9, 0.84], [0.5, 0.32, 1.0, 0.9, 0.82], [1.28, 0.34, 0.8, 0.82, 0.68]], (z, t) => (t < 0.2 ? WHITE : C), { cap: 0.2, pow: 3.4 }), 0);
      b.geo(loft([[-1.12, 0.84, 1.52, 0.8, 0.6], [-0.9, 0.84, 1.68, 0.82, 0.64], [0.2, 0.84, 1.7, 0.82, 0.64], [0.66, 0.84, 1.42, 0.78, 0.56]], cabin(C, WHITE, [0.2, 0.76], z0, z1, P, 0.06), { cuts: edges(z0, z1, P, 0.06), cap: 0.18, pow: 3.4 }), 0);
      both(e => { m.geo(round(0.07, 0.08, 1.0, 0.03), DARK, [0.4 * e, 1.75, -0.32]); b.geo(cyl(0.045, 0.045, 0.4, 8), CHROME, [0.42 * e, 0.36, -1.5], [H, 0, 0]); }); b.geo(round(0.72, 0.3, 0.52, 0.08), 0xd9764a, [-0.06, 1.93, -0.55]); m.geo(round(0.75, 0.32, 0.08, 0.03), 0x7d4a2a, [-0.06, 1.93, -0.55]); b.geo(round(0.5, 0.22, 0.4, 0.07), 0xf4cf5b, [0.05, 1.9, 0.02]); // 여행 가방
      both(f => b.geo(round(1.46, 0.17, 0.16, 0.075), CHROME, [0, 0.42, f * 1.5])); mirrors(b, 0.9, 1.05, 0.5, C); plate(m, 0.6, -1.5, true); lamp(b, g, 0.5, 0.74, 1.43, 0.17); tail(g, 0.55, 0.76, -1.47, 0.2, 0.16); m.geo(round(0.5, 0.1, 0.05, 0.03), DARK, [0, 0.62, 1.5]); return { wheels: [[0.78, 0.88, 0.39, 0.3], [0.78, -0.88, 0.39, 0.3]], hub: WHITE };
    },
    police(b, m, g, C = 0x2350c8) {
      const P = [-0.42], z0 = -1.02, z1 = 0.36, door = z => within(z, -1.0, 0.5);
      b.geo(loft([[-1.75, 0.34, 0.86, 0.9, 0.84], [-1.0, 0.32, 0.95, 0.95, 0.88], [0.5, 0.32, 0.94, 0.95, 0.88], [1.72, 0.34, 0.78, 0.9, 0.78]], (z, t, u) => (door(z) && Math.abs(u) > 0.8 ? WHITE : z > 1.0 && Math.abs(u) < 0.34 && t > 0.6 && z < 1.5 ? WHITE : C), { cuts: [-1.0, 0.5, 1.0, 1.5], cap: 0.18, pow: 4 }), 0);
      b.geo(loft([[-1.35, 0.8, 1.32, 0.84, 0.64], [-1.0, 0.8, 1.5, 0.86, 0.68], [0.1, 0.8, 1.52, 0.86, 0.68], [0.72, 0.8, 1.16, 0.82, 0.6]], cabin(C, WHITE, [0.2, 0.76], z0, z1, P, 0.06), { cuts: edges(z0, z1, P, 0.06), cap: 0.16, pow: 3.8 }), 0);
      m.geo(round(1.16, 0.1, 0.36, 0.05), DARK, [0, 1.55, -0.42]); b.geo(round(0.2, 0.17, 0.32, 0.05), CHROME, [0, 1.66, -0.42]); both(e => { b.geo(cyl(0.19, 0.19, 0.03, 5), 0xffcf3a, [0.955 * e, 0.66, -0.25], [0, 0, H]); m.geo(round(0.1, 0.42, 0.12, 0.04), DARK, [0.36 * e, 0.62, 1.96]); }); both(f => m.geo(round(1.66, 0.19, 0.18, 0.08), DARK, [0, 0.43, f * 1.93]));
      mirrors(b, 0.91, 1.02, 0.45, C); plate(m, 0.62, -1.92, true); lamp(b, g, 0.62, 0.66, 1.84, 0.14); tail(g, 0.62, 0.7, -1.92); return { wheels: [[0.85, 1.14, 0.41, 0.31], [0.85, -1.14, 0.41, 0.31]], hub: CHROME, siren: true };
    },
    sport(b, m, g, C = 0xf0352b) {
      const z0 = -0.6, z1 = 0.22, line = u => within(Math.abs(u), 0.08, 0.27);
      b.geo(loft([[-1.72, 0.3, 0.86, 0.96, 0.86], [-1.0, 0.27, 0.92, 1.03, 0.9], [-0.1, 0.27, 0.8, 0.98, 0.84], [0.95, 0.27, 0.74, 1.0, 0.82], [1.78, 0.28, 0.5, 0.88, 0.66]], (z, t, u, ny) => (ny > 0.35 && line(u) ? WHITE : t < 0.12 ? DARK : C), { cap: 0.17, pow: 3.2, ring: 60 }), 0);
      b.geo(loft([[-1.42, 0.7, 0.92, 0.72, 0.5], [-0.75, 0.7, 1.24, 0.8, 0.54], [-0.1, 0.7, 1.27, 0.8, 0.54], [0.72, 0.62, 0.82, 0.74, 0.48]], (z, t, u, ny) => (t > 0.8 && within(z, -0.85, 0.05) ? (line(u) ? WHITE : C) : within(z, z0 - 0.08, z0) ? C : GLASS), { cuts: [-0.85, z0 - 0.08, z0, 0.05], cap: 0.14, pow: 3, ring: 60 }), 0);
      b.geo(round(1.92, 0.08, 0.46, 0.035), C, [0, 1.24, -1.66], [-0.12, 0, 0]); both(e => { m.geo(round(0.08, 0.42, 0.22, 0.03), DARK, [0.62 * e, 1.02, -1.62], [0.15, 0, 0]); b.geo(round(0.07, 0.24, 0.5, 0.03), C, [0.95 * e, 1.26, -1.66]); b.geo(cyl(0.095, 0.095, 0.24, 14), CHROME, [0.34 * e, 0.38, -1.9], [H, 0, 0]); m.geo(round(0.05, 0.2, 0.55, 0.02), DARK, [0.985 * e, 0.6, -0.4]); });
      m.geo(round(1.7, 0.07, 0.34, 0.03), DARK, [0, 0.27, 1.85]); m.geo(round(1.0, 0.13, 0.08, 0.04), DARK, [0, 0.4, 1.93]); mirrors(b, 0.84, 0.92, 0.42, C); both(e => { b.geo(ball(0.2, 14).scale(0.85, 0.5, 1.25), CHROME, [0.6 * e, 0.6, 1.62], [0.25, 0, 0]); g.geo(ball(0.17, 14).scale(0.85, 0.5, 1.25), 0xfff3c4, [0.6 * e, 0.625, 1.66], [0.25, 0, 0]); }); [0.42, 0.68].forEach(x => both(e => g.geo(ball(0.095, 12).scale(1, 1, 0.5), 0xff3a2c, [x * e, 0.68, -1.88]))); return { wheels: [[0.84, 1.12, 0.4, 0.32], [0.84, -1.12, 0.43, 0.38]], hub: 0xf0c04a };
    }
  };

  let flameM, sirens;
  // tint: 차체 색을 바꿀 때 (상대 차)
  function createModel(spec, tint) {
    const { paint, matte, glow } = window.ApexRaceLook.materials(), { glowMat } = window.ApexRideKit; flameM = flameM || glowMat(0x58c8ff, 1.6); sirens = sirens || [glowMat(0xff2a30, 1.8), glowMat(0x2f6bff, 1.8)];
    const root = new THREE.Group(), body = new THREE.Group(), b = new MeshBuilder(), m = new MeshBuilder(), g = new MeshBuilder(), D = BUILD[spec.id](b, m, g, tint); root.add(body); body.add(b.mesh(paint), m.mesh(matte), new THREE.Mesh(g.build(), glow));
    const part = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); body.add(o); return o; };
    const siren = D.siren ? [-1, 1].map((e, i) => part(round(0.44, 0.17, 0.3, 0.07), sirens[i], 0.34 * e, 1.66, -0.42)) : null;
    const flames = [-1, 1].map(e => { const o = part(new THREE.ConeGeometry(0.17, 1.2, 12).rotateX(-H).translate(0, 0, -0.6), flameM, 0.36 * e, 0.42, -spec.size[1] / 2); o.visible = false; return o; });
    // 바퀴: 둥근 타이어, 밝은 휠, 살 다섯 개. 바퀴집은 검은 반원으로 파인 것처럼 보이게 한다
    const wheels = []; D.wheels.forEach(([x, z, r, w]) => both(e => {
      const o = new THREE.Group(), t = new MeshBuilder().geo(tire(r, w), 0x25272d), h = new MeshBuilder().geo(cyl(r * 0.66, r * 0.66, w * 0.86, 22), 0x30343c, [0, 0, 0], [0, 0, H]).geo(new THREE.TorusGeometry(r * 0.6, r * 0.075, 8, 24), D.hub, [w * 0.44 * e, 0, 0], [0, H, 0]).geo(cyl(r * 0.2, r * 0.2, w * 1.02, 14), D.hub, [0, 0, 0], [0, 0, H]); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; h.geo(round(w * 0.12, r * 0.44, r * 0.17, 0.02), D.hub, [w * 0.42 * e, Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36], [a, 0, 0]); }
      const spin = new THREE.Group(); spin.add(t.mesh(matte), h.mesh(paint)); o.add(spin); o.position.set((x + 0.03) * e, r, z); root.add(o); wheels.push({ o, spin, r, front: z > 0 });
      const arch = part(cyl(r * 1.16, r * 1.16, 0.16, 24).rotateZ(H), matte, (x + w * 0.5 - 0.14) * e, r + 0.03, z); const n = arch.geometry.attributes.position.count; arch.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(n * 3).fill(0.012), 3));
    }));
    let t = 0;
    // o: { speed, steer(+ 오른쪽), roll, squat, boost }
    function update(dt, o) {
      t += dt; wheels.forEach(w => { w.spin.rotation.x += o.speed * dt / w.r; w.o.rotation.y = w.front ? -o.steer * 0.5 : 0; });
      body.rotation.set(o.squat, 0, o.roll); body.position.y = (o.bounce || 0) + Math.sin(t * 34) * 0.007 * Math.min(1, Math.abs(o.speed) / 8 + 0.4);
      flames.forEach(f => { f.visible = o.boost; if (o.boost) f.scale.set(1, 1, 0.7 + Math.random() * 0.7); }); if (siren) siren.forEach((s, i) => { s.visible = (Math.floor(t * 5) % 2 === 0) === (i === 0); });
    }
    return { root, body, update };
  }
  window.ApexRaceModels = { createModel };
})();
