/* =========================================================================
   GUNS — 손에 드는 총 16종의 모델 (번호는 무기 목록과 같다: 0~4 기본, 5~15 스테이지 4·5)
   - 앞은 -Z, 단위 m. 손잡이·앞손잡이를 만들 때 쥐는 손을 함께 만들어서, 총마다 손이 제 손잡이에 꼭 맞는다.
   - k.grip(): 방아쇠가 달린 오른손 손잡이, k.fore(): 세로 앞손잡이, k.cradle(): 총열 덮개를 아래에서 받치는 왼손,
     k.support(): 권총을 두 손으로 감싸는 왼손, k.grab(): 재장전할 때만 나타나는 왼손
   - 돌려준 muzzle 에서 불꽃과 탄이 나온다. 조준기 높이는 무기 목록의 adsOffset 과 맞춰야 한다.
   ========================================================================= */
(() => {
  'use strict';
  const T = Math.PI * 2, H = Math.PI / 2, { loft, merge } = window.ApexHands, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const mats = {};
  const paint = (hex, rough = 0.5, metal = 0.25) => mats[`p${hex}`] || (mats[`p${hex}`] = new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal }));
  const glow = hex => mats[`g${hex}`] || (mats[`g${hex}`] = new THREE.MeshBasicMaterial({ color: hex }));
  const HOLE = () => paint(0x050505, 1, 0);

  // 조준하지 않을 때 총을 드는 자세 (기본 위치에서 옮길 거리와 기울기)
  const HOLD = {
    0: { x: -0.085, y: 0.076, z: -0.02, ry: 0.07, rz: 0.02 }, 1: { x: -0.045, y: 0.038, z: 0.05, ry: 0.055, rz: -0.03 }, 2: { x: -0.045, y: 0.042, z: 0.05, ry: 0.055, rz: -0.03 },
    3: { x: -0.030, y: 0.024, z: 0.07, ry: 0.050, rz: -0.03 }, 4: { x: -0.020, y: 0.052, z: -0.03, ry: 0.060, rz: -0.02 }, 5: { x: -0.045, y: 0.036, z: 0.05, ry: 0.060, rz: -0.03 },
    6: { x: -0.030, y: 0.000, z: -0.01, ry: 0.060, rz: 0.00 }, 7: { x: -0.045, y: 0.022, z: 0.00, ry: 0.060, rz: -0.03 }, 8: { x: -0.045, y: 0.026, z: 0.00, ry: 0.060, rz: -0.03 },
    9: { x: -0.045, y: 0.026, z: 0.00, ry: 0.060, rz: -0.03 }, 10: { x: -0.035, y: 0.022, z: 0.05, ry: 0.050, rz: -0.03 }, 11: { x: -0.040, y: 0.024, z: 0.02, ry: 0.060, rz: -0.03 },
    12: { x: -0.020, y: -0.018, z: -0.03, ry: 0.060, rz: 0.00 }, 13: { x: -0.085, y: 0.064, z: -0.01, ry: 0.07, rz: 0.02 }, 14: { x: -0.035, y: 0.016, z: 0.00, ry: 0.060, rz: -0.02 }, 15: { x: -0.045, y: 0.024, z: 0.01, ry: 0.060, rz: -0.03 }
  };

  const LONG = V(-0.05, -0.50, -0.20); // 장총을 받치는 왼팔의 팔꿈치: 총 아래쪽 (카메라 기준)
  const HIP = { x: 0.22, y: -0.20, z: -0.44 }; // 조준하지 않을 때 총이 놓이는 기본 위치 (카메라 기준)

  /* ------------------------------ 재장전 ------------------------------
     왼손(grabHand)이 앞손잡이를 놓고 탄창으로 가서, 쥐고 빼고, 새것을 끼우고, 노리쇠를 당긴 뒤 제자리로 돌아온다. p: 진행도 0~1
     돌려주는 값은 총 전체의 기울기다. */
  const ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }, span = (p, a, b) => ease((p - a) / (b - a)), baseOf = (anim, o) => anim.base.find(b => b.o === o);
  const _a = V(0, 0, 0), _m = new THREE.Matrix4();
  function rest(anim, loaded = true) {
    if (!anim.base) return; anim.base.forEach(b => { b.o.position.copy(b.p); b.o.rotation.copy(b.r); }); if (anim.magPivot) anim.magPivot.visible = true; if (anim.warhead) anim.warhead.visible = loaded; anim.newDisc = false;
    if (anim.grabHand) { anim.grabHand.visible = false; if (anim.holdHand) anim.holdHand.visible = true; }
  }
  // 왼손을 keys 를 따라 옮긴다. keys: [진행도, 위치][] (위치가 null 이면 앞손잡이 자리)
  function reach(anim, root, p, keys) {
    const h = anim.grabHand; if (!h) return; root.updateMatrixWorld(true); const away = p > 0.02 && p < 0.985; h.visible = away; if (anim.holdHand) anim.holdHand.visible = !away;
    const at = q => q || (anim.holdHand ? anim.holdHand.getWorldPosition(_a).applyMatrix4(_m.copy(root.matrixWorld).invert()).clone() : h.userData.home); let i = 0; while (i < keys.length - 2 && p > keys[i + 1][0]) i++;
    h.position.lerpVectors(at(keys[i][1]), at(keys[i + 1][1]), span(p, keys[i][0], keys[i + 1][0]));
  }
  function reload(vm, p) {
    const a = vm.anim, root = vm.group, style = vm.meta.reloadStyle, s = Math.sin(p * Math.PI), h = a.grabHand, home = h && h.userData.home, off = (x, y, z) => home.clone().add(V(x, y, z)), carry = h && h.userData.carry, out = { tiltX: 0.20 * s, tiltY: 0, tiltZ: -0.38 * s, dropY: -0.055 * s }; if (!a.base) return out;
    rest(a, a.warhead ? a.warhead.visible : true);
    if (style === 'shotgun_pump') { // 한 발씩 밀어 넣고 펌프를 당긴다
      const n = 4, end = 0.74, c = Math.min(p / end, 0.9999) * n, f = c % 1, low = off(-0.07, -0.13, 0.05); out.tiltX = 0.24 * s; out.tiltZ = -0.48 * s;
      if (p < end) { const k = Math.floor(c), keys = []; for (let i = 0; i < n; i++) { const t = i / n * end; keys.push([t + (i ? 0 : 0.03), i ? off(0, 0, -0.016) : null], [t + 0.42 * end / n, low], [t + 0.82 * end / n, off(0, 0, 0)]); } keys[0][0] = 0; keys.push([end, null]); reach(a, root, p, keys); carry.visible = f > 0.36 && f < 0.90 && k < n; out.dropY -= 0.010 * Math.max(0, Math.sin((f - 0.75) * 4 * Math.PI)) * (f > 0.75 ? 1 : 0); }
      a.pump.position.z = baseOf(a, a.pump).p.z + Math.sin(span(p, 0.78, 0.98) * Math.PI) * 0.13; return out;
    }
    if (style === 'rpg_warhead') { // 새 탄두를 아래에서 가져와 통에 끼운다
      const b = baseOf(a, a.warhead).p, k = 1 - span(p, 0.26, 0.56), q = 1 - span(p, 0.56, 0.74), d = V(-0.10 * k, -0.34 * k, -0.16 * q - 0.10 * k); a.warhead.visible = p > 0.24; a.warhead.position.copy(b).add(d); a.warhead.rotation.x = 0.5 * k; out.tiltX = -0.10 * s; out.tiltZ = 0.16 * s; out.tiltY = -0.06 * s;
      reach(a, root, p, [[0, null], [0.24, off(-0.10, -0.34, -0.26)], [0.76, home], [1, null]]); if (p > 0.24 && p < 0.76) h.position.copy(home).add(d); return out;
    }
    if (style === 'x_break') { // 꺾어서 두 발을 한꺼번에 넣는다
      const o = p < 0.6 ? span(p, 0.02, 0.20) : 1 - span(p, 0.74, 0.88); a.hinge.rotation.x = -o * 0.52; out.tiltX = 0.26 * o; out.tiltZ = 0.24 * o; out.dropY = 0.02 * o; if (p > 0.16) reach(a, root, p, [[0.16, null], [0.34, off(-0.10, -0.16, 0.10)], [0.56, off(0, 0.030, 0.012)], [0.62, off(0, 0.022, -0.006)], [0.72, off(-0.07, -0.06, 0.05)], [1, null]]); if (carry) carry.visible = p > 0.30 && p < 0.60; return out;
    }
    if (style === 'x_wheel') { // 탄창을 옆으로 젖히고 여섯 발을 넣는다
      const o = span(p, 0.06, 0.22) * (1 - span(p, 0.74, 0.86)), b = baseOf(a, a.drum); a.drum.position.set(b.p.x - 0.048 * o, b.p.y - 0.012 * o, b.p.z); a.drum.rotation.z = b.r.z + span(p, 0.76, 0.98) * Math.PI * 2; out.tiltX = 0.34 * o; out.tiltZ = 0.30 * o; reach(a, root, p, [[0, null], [0.28, off(-0.08, -0.16, 0.10)], [0.52, off(-0.018, -0.030, 0.046)], [0.60, off(-0.018, -0.030, 0.030)], [0.74, off(-0.06, -0.06, 0.05)], [0.82, off(-0.012, -0.020, 0.016)], [1, null]]); if (carry) carry.visible = p > 0.24 && p < 0.62; return out;
    }
    if (style === 'x_drum') { // 둥근 탄창·톱날을 갈아 끼운다
      out.tiltX = 0.24 * s; out.tiltZ = (vm.meta.id === 6 ? 0.30 : -0.26) * s; const o = span(p, 0.14, 0.34) * (1 - span(p, 0.46, 0.66)), side = vm.meta.id === 6 ? 0.06 : -0.16;
      if (a.drum && vm.meta.id !== 11) { const b = baseOf(a, a.drum); a.drum.position.set(b.p.x + side * o, b.p.y - 0.26 * o, b.p.z + 0.05 * o); } else if (a.drum) a.drum.rotation.z += span(p, 0.24, 0.66) * Math.PI * 2;
      if (carry) { carry.visible = p > 0.24 && p < 0.62; a.newDisc = p >= 0.62; }
      reach(a, root, p, [[0, null], [0.14, home], [0.66, home], [0.76, home], [1, null]]); if (h && p > 0.14 && p < 0.70) { if (vm.meta.id === 11) h.position.add(V(-0.012 * Math.sin(p * 40), -0.03 * Math.sin(p * 20), 0)); else h.position.add(V(side * o, -0.26 * o, 0.05 * o)); } return out;
    }
    // 탄창을 빼고 끼우는 총: 권총·소총·저격총·배터리·연료통
    const o = span(p, 0.13, 0.36) * (1 - span(p, 0.46, 0.68)), tap = Math.sin(span(p, 0.68, 0.76) * Math.PI) * 0.012, rk = h && h.userData.rack, back = Math.sin(span(p, 0.84, 0.97) * Math.PI); if (style === 'pistol_mag') { out.tiltZ = -0.30 * s; out.tiltX = 0.28 * s; out.dropY = -0.075 * s; }
    if (a.magPivot) { const b = baseOf(a, a.magPivot); a.magPivot.position.set(b.p.x - 0.10 * o, b.p.y - 0.26 * o + tap, b.p.z + 0.07 * o); a.magPivot.rotation.x = b.r.x + 0.30 * o; a.magPivot.visible = o < 0.97; }
    if (!h) { out.tiltZ = -0.16 * s; out.tiltX = 0.30 * s; return out; }
    reach(a, root, p, [[0, null], [0.12, home], [0.76, home], ...(rk ? [[0.84, rk], [0.91, rk.clone().add(V(0, 0, 0.05))]] : []), [1, null]]); if (p > 0.12 && p < 0.76) h.position.add(V(-0.10 * o, -0.26 * o + tap, 0.07 * o));
    if (rk && a.slide && a.slide !== a.bolt) a.slide.position.z = back * 0.050; else if (rk && a.bolt) a.bolt.position.z = baseOf(a, a.bolt).p.z + back * 0.075; return out;
  }

  function createGuns(MAT, hands) {
    function kit(root, anim, withHands, id) {
      const k = { root, anim, MAT, withHands };
      const put = (geo, mat, p) => { const m = new THREE.Mesh(geo, mat); (p || root).add(m); return m; };
      k.put = put;
      k.group = (x = 0, y = 0, z = 0, p) => { const g = new THREE.Group(); g.position.set(x, y, z); (p || root).add(g); return g; };
      k.box = (w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0, p) => { const m = put(new THREE.BoxGeometry(w, h, d), mat, p); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m; };
      k.cyl = (rt, rb, len, seg, mat, x, y, z, rx = H, ry = 0, rz = 0, p) => { const m = put(new THREE.CylinderGeometry(rt, rb, len, seg), mat, p); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m; };
      // 옆모습(z, y)을 두께만큼 밀어낸 판. 모서리를 깎는다
      k.prof = (pts, th, mat, bevel = 0.004, x = 0, p) => {
        const s = new THREE.Shape(); pts.forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b))); s.closePath(); const t = Math.max(0.001, th - bevel * 2);
        const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1 }); g.translate(0, 0, -t / 2); g.rotateY(-H);
        const m = put(g, mat, p); m.position.x = x; return m;
      };
      // 앞뒤로 굵기가 변하는 몸통. sec: [z, y, 옆 반지름, 위아래 반지름][]
      k.body = (sec, mat, n = 3.5, p) => put(loft(sec.map(([z, y, w, h]) => ({ p: V(0, y, z), w, t: h })), V(1, 0, 0), { seg: 20, n, cap0: false, cap1: false }), mat, p);
      k.pipe = (pts, r, mat, p, seg = 8) => put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => V(...q)), false, 'centripetal'), pts.length * 6, r, seg), mat, p);
      k.ring = (r, t, mat, x, y, z, rx = 0, ry = 0, p) => { const m = put(new THREE.TorusGeometry(r, t, 8, 22), mat, p); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); return m; };
      k.ball = (r, mat, x, y, z, p) => { const m = put(new THREE.SphereGeometry(r, 16, 12), mat, p); m.position.set(x, y, z); return m; };
      k.both = f => [-1, 1].forEach(f);
      k.bolts = (list, x, mat = MAT.steelBrsh, r = 0.0052) => list.forEach(([y, z]) => k.both(s => k.cyl(r, r, 0.006, 6, mat, s * x, y, z, 0, 0, H)));
      k.rail = (y, z0, z1, w = 0.024) => { const n = Math.max(3, Math.round(Math.abs(z1 - z0) / 0.026)); k.box(w, 0.007, Math.abs(z1 - z0), MAT.steelDark, 0, y, (z0 + z1) / 2); for (let i = 0; i < n; i++) k.box(w * 1.16, 0.007, 0.013, MAT.gunmetal, 0, y + 0.0045, z0 + (z1 - z0) * (i + 0.5) / n); };
      // 총을 든 자세에서 팔꿈치가 있는 쪽으로 손목을 꺾어, 손과 팔이 자연스럽게 이어지게 한다
      const P = HOLD[id], stand = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(P.rx || 0, P.ry || 0, P.rz || 0)).setPosition(HIP.x + P.x, HIP.y + P.y, HIP.z + P.z);
      const hold = (key, parent, side, g) => {
        if (!withHands) return null; const host = parent || root, m = stand.clone(), chain = []; for (let o = host; o && o !== root; o = o.parent) chain.unshift(o); chain.forEach(o => { o.updateMatrix(); m.multiply(o.matrix); });
        m.multiply(new THREE.Matrix4().compose(V(...(g.at || [0, 0, 0])), g.quat || new THREE.Quaternion().setFromEuler(new THREE.Euler(...(g.rot || [0, 0, 0]))), V(1, 1, 1)));
        const long = side < 0 && id !== 0 && id !== 13; if (long) g.elbow = g.elbow || LONG.toArray(); const e = (long ? V(...g.elbow) : window.ApexHands.ELBOW[side].clone()).applyMatrix4(m.invert()).normalize(), w = V(...g.wrist).normalize(); e.x *= side; w.lerp(e, g.bend === undefined ? 0.65 : g.bend).normalize();
        const h = hands.hand(host, side, { ...g, wrist: [w.x, w.y, w.z] }); if (key) anim[key] = h; return h;
      };

      // 손가락 자국이 있는 권총 손잡이와 방아쇠, 오른손. y·z: 손바닥 가운데, rake: 아래쪽이 뒤로 눕는 각도
      k.grip = ({ y = -0.056, z = 0.062, rake = 0.24, a = 0.0165, b = 0.0255, mat = MAT.gripRub, top = 0.060, low = 0.062, guard = MAT.steelDark, trig = MAT.chrome, butt = null, reach = 0.026, high = 0.004, two = false, p } = {}) => {
        const g = k.group(0, y, z, p); g.rotation.x = -rake;
        const S = [[top, a * 0.96, b * 1.04, 0], [0.040, a, b * 0.98, 0.001], [0.020, a * 1.04, b * 0.96, 0], [0.000, a * 1.08, b * 1.02, 0], [-0.020, a * 1.05, b * 0.97, 0], [-low + 0.014, a * 1.06, b * 1.06, 0.001], [-low, a * 1.12, b * 1.18, 0.002]];
        put(loft(S.map(([q, w, t, o]) => ({ p: V(0, q, o), w, t })), V(1, 0, 0), { seg: 18, n: 3, cap0: false, cap1: false }), mat, g);
        put(loft([-low - 0.008, -low + 0.004].map(q => ({ p: V(0, q, 0.002), w: a * 1.2, t: b * 1.24 })), V(1, 0, 0), { seg: 18, n: 3.4, cap0: false, cap1: false }), butt || MAT.steelDark, g);
        const f = -b - reach; if (guard) { k.pipe([[0, 0.014, -b + 0.004], [0, 0.0115, -b - 0.018], [0, 0.0125, f - 0.014], [0, 0.026, f - 0.026], [0, 0.056, f - 0.024]], 0.0036, guard, g); k.pipe([[0, 0.058, f + 0.002], [0, 0.044, f - 0.004], [0, 0.031, f - 0.001], [0, 0.024, f - 0.007]], 0.0036, trig, g, 6); }
        hold('rightHand', g, 1, { at: [0, high, 0], a: a * 1.05, b, index: 'trigger', web: two, trig: [0, 0.035 - high, f - 0.006], th0: two ? -0.50 : -0.24, wrist: [two ? -0.55 : -0.30, -0.26, 1], bend: two ? 0.26 : 0.34 }); k.handle = { y, z, rake, a, b }; return g;
      };
      // 권총: 오른손 위를 덮어 쥐는 왼손
      k.support = ({ y, z, rake, a, b } = k.handle) => { const g = k.group(0, y, z); g.rotation.x = -rake; hold('leftHand', g, -1, { at: [-0.004, 0.004, -0.004], a: a + 0.0150, b: b + 0.0165, n: 2.6, th0: -0.46, thumb: 'fwd', wrist: [-0.36, -0.26, 1], bend: 0.30 }); };
      // 세로 앞손잡이와 왼손
      k.fore = ({ y = -0.055, z = -0.30, x = 0, rake = -0.10, roll = 0, a = 0.0160, b = 0.0180, mat = MAT.gripRub, top = 0.055, low = 0.052, cap = MAT.steelDark, p, hide = false } = {}) => {
        const g = k.group(x, y, z, p); g.rotation.set(-rake, 0, roll); const q = k.group(0, 0, 0, g);
        put(loft([[top, a, b], [0.030, a * 1.04, b], [0.010, a * 1.10, b * 1.06], [-0.012, a * 1.04, b], [-low, a * 1.12, b * 1.1]].map(([h, w, t]) => ({ p: V(0, h, 0), w, t })), V(1, 0, 0), { seg: 16, n: 2.6, cap0: false, cap1: false }), mat, q);
        put(loft([-low - 0.008, -low + 0.004].map(h => ({ p: V(0, h, 0), w: a * 1.24, t: b * 1.24 })), V(1, 0, 0), { seg: 16, n: 2.6, cap0: false, cap1: false }), cap, q);
        const h = hold(hide ? null : 'leftHand', g, -1, { a: a * 1.06, b: b * 1.04, n: 2.6, th0: -0.24, wrist: [-0.16, -0.30, 1], bend: 0.42, thumbY: 0.030 }); g.userData.hand = h; return g;
      };
      // 가로로 누운 몸통(총열 덮개·펌프)을 아래에서 받쳐 쥔 왼손. h·w: 몸통의 위아래·옆 반지름
      const X = V(1, 0, 0), B0 = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 1, 0), V(0, 0, -1), V(-1, 0, 0)));
      k.cradle = ({ y = 0.04, z = -0.34, h = 0.030, w = 0.027, roll = 0.16, skew = 0.26, n = 3, p } = {}) => {
        const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), skew).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), roll)).multiply(B0);
        return hold('leftHand', p, -1, { at: [0, y, z], quat: q, a: h, b: w, n, th0: 0.10, thumb: 'up', size: 1.12, wrist: [0.34, -0.46, 0.84], thumbRise: 0.016 });
      };
      // 재장전 때만 보이는 왼손. part(탄창 등)를 쥔 자리에 두고, reloadPose 가 움직인다
      k.grab = ({ at, a = 0.016, b = 0.026, rot = [0, 0, 0], carry = null, rack = null }) => { if (!withHands) return; const h = hold(null, root, -1, { at, rot, a, b, n: 3, th0: -0.2, wrist: [0.25, -0.45, 1], thumbY: 0.030 }); h.visible = false; if (carry) { const c = carry(); h.add(c); h.userData.carry = c; } h.userData.home = h.position.clone(); h.userData.rack = rack && V(...rack); anim.grabHand = h; };
      // 개머리판: 어깨 쪽이 넓고 고무판이 달린다
      k.stock = (pts, th, mat, pad) => { const g = k.group(); k.prof(pts, th, mat, 0.007, 0, g); if (pad) k.prof(pad, th + 0.004, MAT.gripRub, 0.005, 0, g); anim.stock = g; return g; };
      return k;
    }

    // 움직이지 않는 조각을 재질별로 합쳐 그리기 횟수를 줄인다. anim 이 가리키는 조각은 남긴다
    function bake(root, anim) {
      const keep = new Set(); Object.values(anim).forEach(v => (Array.isArray(v) ? v : [v]).forEach(o => o && o.isObject3D && keep.add(o)));
      const moving = o => keep.has(o) || o.userData.keep || o.userData.arm;
      const gather = (host, o, m, out) => o.children.forEach(c => {
        if (moving(c)) { if (o !== host) { out.move.push([c, m.clone()]); } else out.sub.push(c); return; } c.updateMatrix(); const w = new THREE.Matrix4().multiplyMatrices(m, c.matrix);
        if (c.isMesh) { if (!out.by.has(c.material)) out.by.set(c.material, []); const g = c.geometry.clone().applyMatrix4(w); out.by.get(c.material).push(g); } else gather(host, c, w, out);
      });
      (function run(host) {
        if (host.isMesh || host.userData.arm) return; const out = { by: new Map(), sub: [], move: [] }; gather(host, host, new THREE.Matrix4(), out);
        out.move.forEach(([c, m]) => { const h = new THREE.Group(); m.decompose(h.position, h.quaternion, h.scale); h.add(c); h.userData.keep = true; out.sub.push(h); }); // 기울어진 그룹 안의 손은 그 기울기째 옮긴다
        host.children.slice().forEach(c => host.remove(c)); out.by.forEach((l, mat) => host.add(new THREE.Mesh(merge(l), mat))); out.sub.forEach(c => { host.add(c); run(c.children.length === 1 && c.userData.keep && !keep.has(c) ? c.children[0] : c); });
      })(root);
    }

    const BUILD = {
      0(k) { // 권총: 모래색 몸통과 검은 슬라이드
        const { anim } = k, tan = MAT.tan;
        k.prof([[-0.172, 0.006], [-0.172, 0.033], [0.084, 0.033], [0.100, 0.026], [0.092, 0.012], [0.070, 0.002], [0.064, -0.012], [-0.020, -0.012], [-0.060, 0.000], [-0.150, 0.000]], 0.031, tan, 0.004);
        k.box(0.033, 0.006, 0.090, MAT.steelDark, 0, 0.011, -0.110); k.box(0.034, 0.005, 0.030, MAT.steelBrsh, 0, 0.024, -0.030); k.bolts([[0.010, 0.040], [0.006, -0.052]], 0.0165, MAT.steelDark, 0.0045);
        k.grip({ y: -0.056, z: 0.050, rake: 0.20, a: 0.0165, b: 0.0240, mat: tan, guard: tan, top: 0.056, butt: MAT.steelDark, high: 0.014, two: true }); { const g = k.group(0, -0.056, 0.050); g.rotation.x = -0.20; k.both(s => { k.prof([[-0.017, 0.040], [0.018, 0.040], [0.018, -0.048], [-0.018, -0.048]], 0.006, MAT.gripRub, 0.002, s * 0.0165, g); k.cyl(0.0045, 0.0045, 0.004, 8, MAT.gold, s * 0.0200, 0.012, 0, 0, 0, H, g); }); }
        const mag = k.group(0, -0.062, 0.051); mag.rotation.x = 0; { const g = k.group(0, 0, 0, mag); g.rotation.x = -0.20; k.box(0.022, 0.118, 0.036, MAT.steelBrsh, 0, 0.000, 0, 0, 0, 0, g); k.prof([[-0.030, -0.060], [0.032, -0.060], [0.032, -0.074], [-0.034, -0.074]], 0.037, MAT.steelDark, 0.004, 0, g); k.cyl(0.0045, 0.0045, 0.024, 8, MAT.brass, 0, 0.062, -0.004, H, 0, 0, g); } anim.magPivot = mag;
        const s = k.group(); anim.slide = s;
        k.prof([[-0.176, 0.036], [-0.176, 0.056], [-0.160, 0.067], [0.082, 0.067], [0.092, 0.056], [0.092, 0.035], [-0.172, 0.035]], 0.034, MAT.gunmetal, 0.005, 0, s); for (let i = 0; i < 6; i++) k.box(0.0355, 0.022, 0.0036, MAT.steelDark, 0, 0.051, 0.030 + i * 0.008, 0.18, 0, 0, s); for (let i = 0; i < 4; i++) k.box(0.0355, 0.020, 0.0036, MAT.steelDark, 0, 0.051, -0.146 + i * 0.008, 0.18, 0, 0, s);
        k.box(0.022, 0.014, 0.052, MAT.chrome, 0.0065, 0.0605, -0.040, 0, 0, 0, s); k.box(0.0352, 0.005, 0.240, MAT.steelBrsh, 0, 0.0372, -0.044, 0, 0, 0, s); k.cyl(0.0052, 0.0052, 0.040, 8, MAT.steelBrsh, 0, 0.050, 0.020, 0, 0, H, s); k.prof([[0.084, 0.040], [0.104, 0.062], [0.098, 0.069], [0.080, 0.052]], 0.010, MAT.steelBrsh, 0.002, 0, s);
        const o = k.group(0, 0, 0, s); anim.slideOptic = o; k.both(q => { k.box(0.0095, 0.013, 0.012, MAT.steelDark, q * 0.0095, 0.0725, 0.062, 0, 0, 0, o); k.box(0.004, 0.004, 0.003, MAT.tritium, q * 0.0095, 0.0755, 0.069, 0, 0, 0, o); }); k.prof([[-0.166, 0.066], [-0.146, 0.066], [-0.152, 0.0785], [-0.158, 0.0785]], 0.0046, MAT.steelDark, 0.0008, 0, o); k.box(0.0036, 0.004, 0.003, MAT.tritium, 0, 0.076, -0.1495, 0, 0, 0, o);
        k.cyl(0.0108, 0.0108, 0.05, 16, MAT.chrome, 0, 0.050, -0.180); k.cyl(0.0130, 0.0130, 0.020, 14, MAT.steelDark, 0, 0.050, -0.202); k.cyl(0.0068, 0.0068, 0.003, 12, HOLE(), 0, 0.050, -0.2125);
        k.prof([[-0.172, -0.001], [-0.088, -0.001], [-0.092, -0.022], [-0.168, -0.022]], 0.026, MAT.steelDark, 0.004); k.cyl(0.0095, 0.0095, 0.004, 14, MAT.lensBlue, 0, -0.0115, -0.1735); k.cyl(0.0115, 0.0115, 0.008, 14, MAT.gunmetal, 0, -0.0115, -0.170);
        k.support(); k.grab({ at: [0, -0.118, 0.058], rot: [-0.2, 0, 0], a: 0.015, b: 0.022, rack: [-0.006, 0.040, 0.052] });
        return { muzzle: [0, 0.050, -0.225], eject: [0.032, 0.055, -0.038], under: [0, -0.022, -0.125], noAlt: true };
      },
      1(k) { // 돌격소총: 각진 몸통, 주황 포인트, 휘어진 탄창
        const { anim } = k, O = paint(0xd9641c, 0.55, 0.1);
        k.prof([[-0.215, 0.020], [-0.215, 0.076], [0.098, 0.076], [0.112, 0.062], [0.112, 0.030], [0.096, 0.012], [-0.205, 0.012]], 0.046, MAT.gunmetal, 0.006);
        k.prof([[-0.196, 0.018], [0.100, 0.018], [0.098, -0.008], [0.060, -0.020], [-0.094, -0.020], [-0.102, -0.046], [-0.196, -0.040]], 0.042, MAT.steelDark, 0.005);
        k.prof([[-0.190, 0.008], [-0.108, 0.008], [-0.112, -0.034], [-0.186, -0.030]], 0.0465, MAT.gunmetal, 0.003); k.prof([[0.010, 0.070], [0.086, 0.070], [0.096, 0.056], [0.030, 0.056]], 0.050, O, 0.002);
        k.box(0.012, 0.020, 0.026, MAT.steelDark, 0.027, 0.052, 0.020, 0, 0.35, 0); k.box(0.050, 0.010, 0.022, MAT.steelDark, 0, 0.073, 0.104); k.bolts([[0.000, 0.080], [0.000, -0.088], [0.004, 0.020]], 0.022); k.cyl(0.0060, 0.0060, 0.052, 8, O, 0, -0.006, 0.040, 0, 0, H); k.box(0.006, 0.006, 0.020, O, -0.025, -0.004, 0.034, 0.5);
        anim.bolt = k.box(0.010, 0.020, 0.074, MAT.chrome, 0.0215, 0.048, -0.055); anim.slide = anim.bolt; k.box(0.0035, 0.030, 0.090, MAT.steelDark, 0.0222, 0.027, -0.055, 0, 0, 0.35);
        k.grip({ z: 0.066, rake: 0.30, b: 0.0250 });
        k.cyl(0.0165, 0.0165, 0.17, 14, MAT.steelDark, 0, 0.046, 0.185); for (let i = 0; i < 4; i++) k.box(0.010, 0.008, 0.012, MAT.gunmetal, 0, 0.029, 0.140 + i * 0.026);
        k.stock([[0.190, 0.072], [0.330, 0.072], [0.342, 0.060], [0.342, -0.066], [0.318, -0.072], [0.288, -0.052], [0.262, 0.008], [0.200, 0.020]], 0.040, MAT.polymer, [[0.340, 0.070], [0.356, 0.066], [0.358, -0.066], [0.340, -0.070]]); k.box(0.0415, 0.010, 0.090, O, 0, 0.056, 0.268, 0, 0, 0, anim.stock);
        // 총열 덮개: 여덟 모로 깎고 옆에 통풍 구멍
        k.body([[-0.214, 0.044, 0.0255, 0.032], [-0.235, 0.044, 0.0285, 0.034], [-0.500, 0.044, 0.0270, 0.0325], [-0.522, 0.044, 0.0235, 0.0290]], MAT.carbon, 5); for (let i = 0; i < 5; i++) k.both(s => { k.box(0.004, 0.012, 0.034, MAT.steelDark, s * 0.0272, 0.054, -0.262 - i * 0.052); k.box(0.004, 0.012, 0.034, MAT.steelDark, s * 0.0268, 0.033, -0.262 - i * 0.052); }); k.box(0.0590, 0.0700, 0.012, O, 0, 0.044, -0.232);
        k.rail(0.079, -0.505, 0.090); k.prof([[-0.470, 0.086], [-0.395, 0.086], [-0.395, 0.100], [-0.462, 0.102]], 0.040, MAT.tan, 0.003); k.cyl(0.0045, 0.0045, 0.006, 10, MAT.laserGrn, 0.010, 0.094, -0.4705); k.cyl(0.0045, 0.0045, 0.006, 10, HOLE(), -0.010, 0.094, -0.4705);
        k.cyl(0.0125, 0.0125, 0.20, 16, MAT.steelDark, 0, 0.045, -0.62); k.prof([[-0.566, 0.034], [-0.538, 0.034], [-0.538, 0.070], [-0.556, 0.070]], 0.026, MAT.gunmetal, 0.003); k.cyl(0.0175, 0.0165, 0.075, 8, MAT.gunmetal, 0, 0.045, -0.752); for (let i = 0; i < 3; i++) k.box(0.037, 0.010, 0.008, HOLE(), 0, 0.047, -0.732 - i * 0.018); k.cyl(0.0085, 0.0085, 0.003, 12, HOLE(), 0, 0.045, -0.7905);
        const mag = k.group(0, -0.068, -0.145); anim.magPivot = mag; k.prof([[-0.033, 0.050], [0.031, 0.050], [0.026, -0.030], [0.008, -0.104], [-0.054, -0.090], [-0.038, -0.030]], 0.027, MAT.tan, 0.003, 0, mag); [0, 1, 2].forEach(i => k.box(0.0288, 0.005, 0.052, MAT.steelDark, 0, -0.030 - i * 0.022, -0.006 - i * 0.006, -0.14 - i * 0.07, 0, 0, mag)); k.prof([[-0.062, -0.090], [0.014, -0.106], [0.011, -0.119], [-0.066, -0.103]], 0.034, MAT.steelDark, 0.003, 0, mag); k.cyl(0.0055, 0.0045, 0.050, 8, MAT.brass, 0, 0.056, 0, H, 0, 0, mag);
        optic(k, 'holo', 0.083, -0.05);
        k.cradle({ y: 0.040, z: -0.305, h: 0.031, w: 0.0275 }); k.grab({ at: [0, -0.126, -0.155], rot: [0.16, 0, 0], a: 0.0145, b: 0.030, rack: [-0.034, 0.052, 0.085] });
        return { muzzle: [0, 0.045, -0.80], eject: [0.038, 0.050, -0.055], under: [0, 0.006, -0.365] };
      },
      2(k) { // 산탄총: 호두나무와 강철, 옆구리에 매단 예비탄
        const { anim } = k, W = MAT.walnut;
        k.prof([[-0.210, 0.004], [-0.210, 0.066], [-0.194, 0.080], [0.086, 0.080], [0.122, 0.060], [0.122, 0.006], [0.100, -0.010], [-0.080, -0.010], [-0.100, 0.000]], 0.048, MAT.steelDark, 0.007); k.prof([[-0.190, 0.014], [-0.190, 0.026], [0.100, 0.026], [0.100, 0.014]], 0.050, MAT.steelBrsh, 0.002); k.bolts([[0.000, -0.040], [0.000, 0.084], [0.060, 0.084]], 0.0245);
        k.box(0.006, 0.024, 0.080, MAT.chrome, 0.0225, 0.046, -0.065); k.cyl(0.005, 0.005, 0.024, 8, MAT.steelBrsh, 0.032, 0.046, -0.045, 0, 0, H);
        k.grip({ z: 0.074, rake: 0.34, a: 0.0175, b: 0.0255, mat: W, top: 0.062, butt: MAT.steelBrsh });
        k.stock([[0.104, 0.058], [0.180, 0.048], [0.352, 0.050], [0.362, 0.040], [0.366, -0.084], [0.340, -0.090], [0.200, -0.030], [0.112, -0.004]], 0.042, W, [[0.360, 0.052], [0.380, 0.048], [0.386, -0.084], [0.364, -0.090]]); k.prof([[0.190, 0.058], [0.300, 0.058], [0.300, 0.040], [0.190, 0.036]], 0.046, MAT.gripRub, 0.004, 0, anim.stock); k.box(0.050, 0.070, 0.014, MAT.steelBrsh, 0, 0.026, 0.118, -0.05);
        k.cyl(0.0180, 0.0195, 0.52, 18, MAT.steelDark, 0, 0.056, -0.47); k.body([[-0.214, 0.060, 0.0240, 0.0240], [-0.560, 0.060, 0.0240, 0.0240]], MAT.gunmetal, 2.4); for (let i = 0; i < 7; i++) k.both(s => k.box(0.006, 0.010, 0.026, HOLE(), s * 0.0195, 0.0745, -0.240 - i * 0.046, 0, 0, -s * 0.8)); k.box(0.010, 0.004, 0.33, MAT.steelBrsh, 0, 0.0845, -0.388);
        k.cyl(0.0155, 0.0155, 0.44, 16, MAT.gunmetal, 0, 0.017, -0.43); k.cyl(0.0185, 0.0185, 0.020, 16, MAT.steelBrsh, 0, 0.017, -0.655); k.prof([[-0.632, 0.000], [-0.604, 0.000], [-0.604, 0.080], [-0.632, 0.080]], 0.034, MAT.steelDark, 0.005); k.cyl(0.0250, 0.0220, 0.060, 10, MAT.steelBrsh, 0, 0.056, -0.740); for (let i = 0; i < 5; i++) { const a = i / 5 * T; k.box(0.010, 0.010, 0.016, MAT.steelBrsh, Math.cos(a) * 0.019, 0.056 + Math.sin(a) * 0.019, -0.776, 0, 0, a); } k.cyl(0.0150, 0.0150, 0.004, 14, HOLE(), 0, 0.056, -0.770);
        k.box(0.010, 0.034, 0.172, MAT.gripRub, -0.0275, 0.036, -0.075); for (let i = 0; i < 6; i++) { const z = -0.146 + i * 0.0285; k.cyl(0.0095, 0.0095, 0.050, 12, MAT.shellRed, -0.0385, 0.040, z, 0); k.cyl(0.0103, 0.0103, 0.013, 12, MAT.brass, -0.0385, 0.013, z, 0); }
        const p = k.group(0, 0.016, -0.36); anim.pump = p; k.body([[0.108, 0, 0.0240, 0.0240], [0.096, 0, 0.0305, 0.0290], [-0.096, 0, 0.0305, 0.0290], [-0.108, 0, 0.0240, 0.0240]], W, 2.8, p); for (let i = 0; i < 7; i++) k.body([[-0.078 + i * 0.026 - 0.004, 0, 0.0322, 0.0306], [-0.078 + i * 0.026 + 0.004, 0, 0.0322, 0.0306]], MAT.gripRub, 2.8, p);
        k.cradle({ y: 0.000, z: 0.000, h: 0.0300, w: 0.0310, n: 2.8, p });
        k.rail(0.083, -0.180, 0.070); const o = k.group(); o.userData.optic = true; k.both(q => { k.box(0.0095, 0.014, 0.012, MAT.steelDark, q * 0.0105, 0.0930, 0.020, 0, 0, 0, o); k.box(0.004, 0.004, 0.003, MAT.tritium, q * 0.0105, 0.0950, 0.0268, 0, 0, 0, o); }); k.prof([[-0.700, 0.070], [-0.672, 0.070], [-0.680, 0.097], [-0.688, 0.097]], 0.005, MAT.steelDark, 0.001); k.box(0.0045, 0.0045, 0.004, MAT.tritium, 0, 0.0945, -0.6775);
        k.grab({ at: [0, -0.060, -0.030], rot: [0, 0, 1.25], a: 0.011, b: 0.011, carry: () => { const c = new THREE.Group(); k.cyl(0.0098, 0.0098, 0.052, 10, MAT.shellRed, 0, 0.038, -0.004, 0, 0, 0, c); k.cyl(0.0106, 0.0106, 0.014, 10, MAT.brass, 0, 0.010, -0.004, 0, 0, 0, c); return c; } });
        return { muzzle: [0, 0.056, -0.80], eject: [0.038, 0.048, -0.065], under: [0, -0.016, 0.0], underPump: true };
      },
      3(k) { // 대물 저격총: 긴 강철 몸통, 화살촉 제퇴기
        const { anim } = k, D = MAT.steelDark;
        k.prof([[-0.330, 0.020], [-0.330, 0.080], [-0.314, 0.092], [0.150, 0.092], [0.176, 0.078], [0.176, 0.014], [0.160, 0.004], [-0.320, 0.004]], 0.058, D, 0.007); k.prof([[-0.240, 0.010], [0.170, 0.010], [0.150, -0.014], [0.060, -0.020], [-0.100, -0.020], [-0.108, -0.034], [-0.236, -0.034]], 0.052, MAT.olive, 0.006); for (let i = 0; i < 5; i++) k.both(s => k.box(0.004, 0.014, 0.034, HOLE(), s * 0.0285, 0.058, -0.292 + i * 0.050, 0.35)); k.bolts([[0.030, 0.140], [0.030, -0.300], [-0.004, 0.100], [-0.012, -0.120]], 0.0285, MAT.steelBrsh, 0.006);
        k.box(0.006, 0.024, 0.104, MAT.chrome, 0.0270, 0.056, -0.020); const bolt = k.group(0, 0, 0.01); anim.bolt = bolt; k.cyl(0.0075, 0.0075, 0.050, 10, MAT.chrome, 0.050, 0.052, 0, 0, 0, H - 0.35, bolt); k.ball(0.0125, MAT.steelBrsh, 0.073, 0.043, 0, bolt);
        k.grip({ z: 0.066, rake: 0.28, a: 0.0180, b: 0.0260, top: 0.060 });
        k.stock([[0.170, 0.084], [0.398, 0.084], [0.410, 0.072], [0.412, -0.062], [0.388, -0.070], [0.330, -0.052], [0.300, -0.010], [0.180, -0.008]], 0.050, MAT.tan, [[0.408, 0.086], [0.430, 0.080], [0.434, -0.062], [0.410, -0.072]]); k.prof([[0.220, 0.098], [0.370, 0.098], [0.370, 0.078], [0.214, 0.078]], 0.052, MAT.gripRub, 0.006, 0, anim.stock); k.box(0.052, 0.016, 0.110, D, 0, 0.030, 0.290, 0, 0, 0, anim.stock); k.cyl(0.0095, 0.0095, 0.070, 10, D, 0, -0.080, 0.372, 0, 0, 0, anim.stock); k.cyl(0.0140, 0.0140, 0.012, 10, MAT.gripRub, 0, -0.118, 0.372, 0, 0, 0, anim.stock);
        const mag = k.group(0, -0.084, -0.170); anim.magPivot = mag; k.prof([[-0.062, 0.072], [0.060, 0.072], [0.056, -0.062], [-0.064, -0.054]], 0.038, D, 0.004, 0, mag); [-0.034, 0.000, 0.034].forEach(z => k.box(0.0400, 0.100, 0.010, MAT.gunmetal, 0, 0.000, z, 0, 0, 0, mag)); k.prof([[-0.070, -0.050], [0.062, -0.058], [0.060, -0.074], [-0.072, -0.066]], 0.044, MAT.gripRub, 0.004, 0, mag); k.cyl(0.0080, 0.0070, 0.096, 8, MAT.brass, 0, 0.078, 0, H, 0, 0, mag);
        k.body([[-0.326, 0.048, 0.0290, 0.0380], [-0.345, 0.048, 0.0330, 0.0390], [-0.545, 0.048, 0.0310, 0.0365], [-0.565, 0.048, 0.0250, 0.0310]], MAT.olive, 4.5); for (let i = 0; i < 4; i++) k.both(s => k.box(0.004, 0.012, 0.030, HOLE(), s * 0.0316, 0.064, -0.380 - i * 0.046)); k.box(0.0680, 0.0800, 0.012, D, 0, 0.048, -0.342);
        k.cyl(0.0195, 0.0225, 0.44, 18, D, 0, 0.052, -0.76); for (let i = 0; i < 6; i++) { const a = i / 6 * T; k.cyl(0.0042, 0.0042, 0.34, 6, MAT.gunmetal, Math.cos(a) * 0.0205, 0.052 + Math.sin(a) * 0.0205, -0.75); } k.box(0.060, 0.020, 0.030, D, 0, 0.012, -0.585); k.both(s => { k.cyl(0.0085, 0.0085, 0.24, 10, MAT.gunmetal, s * 0.030, 0.006, -0.70, H, 0, 0); k.cyl(0.0125, 0.0105, 0.030, 10, MAT.gripRub, s * 0.030, 0.006, -0.82, H, 0, 0); });
        k.prof([[-1.085, 0.030], [-1.065, 0.022], [-0.965, 0.026], [-0.965, 0.078], [-1.065, 0.082], [-1.085, 0.074]], 0.050, D, 0.005); k.both(s => [0, 1].forEach(i => { k.box(0.034, 0.052, 0.012, MAT.steelBrsh, s * 0.036, 0.052, -0.992 - i * 0.046, 0, s * 0.55, 0); k.box(0.010, 0.034, 0.016, HOLE(), s * 0.0235, 0.052, -1.008 - i * 0.046); })); k.cyl(0.0110, 0.0110, 0.003, 12, HOLE(), 0, 0.052, -1.0862);
        k.rail(0.094, -0.320, 0.140); optic(k, 'sniper', 0.098, -0.06); k.cradle({ y: 0.046, z: -0.370, h: 0.0365, w: 0.0315, skew: 0.22 }); k.grab({ at: [0, -0.122, -0.172], a: 0.021, b: 0.056, rack: [0.052, 0.046, 0.05] });
        return { muzzle: [0, 0.052, -1.10], eject: [0.046, 0.056, -0.04], under: [0, 0.006, -0.430] };
      },
      4(k) { // 로켓런처: 어깨에 얹는 긴 통, 나무 덮개, 손잡이 두 개
        const { anim } = k, D = MAT.steelDark, W = MAT.walnut;
        k.cyl(0.044, 0.044, 0.96, 22, D, 0, 0.046, -0.08); k.cyl(0.055, 0.055, 0.28, 20, W, 0, 0.046, -0.175); [-0.318, -0.225, -0.125, -0.032].forEach(z => k.cyl(0.0575, 0.0575, 0.014, 20, MAT.steelBrsh, 0, 0.046, z)); k.cyl(0.056, 0.046, 0.05, 20, MAT.gunmetal, 0, 0.046, 0.035); k.cyl(0.074, 0.046, 0.10, 20, MAT.gunmetal, 0, 0.046, 0.440); k.cyl(0.068, 0.068, 0.004, 20, HOLE(), 0, 0.046, 0.4895); k.ring(0.0725, 0.006, MAT.steelBrsh, 0, 0.046, 0.489); k.cyl(0.047, 0.047, 0.10, 20, MAT.gripRub, 0, 0.046, 0.200); k.cyl(0.052, 0.052, 0.036, 20, MAT.steelBrsh, 0, 0.046, -0.545); k.box(0.030, 0.010, 0.12, MAT.gripRub, 0, -0.002, 0.13);
        k.prof([[-0.112, 0.010], [0.012, 0.010], [0.004, -0.018], [-0.104, -0.018]], 0.034, D, 0.005); k.grip({ y: -0.070, z: -0.020, rake: 0.16, a: 0.0170, b: 0.0240, mat: W, top: 0.060, butt: D });
        k.prof([[-0.392, 0.012], [-0.318, 0.012], [-0.326, -0.014], [-0.384, -0.014]], 0.038, D, 0.005); k.fore({ y: -0.068, z: -0.355, rake: 0.06, mat: W, top: 0.060, a: 0.0170, b: 0.0190 });
        const o = k.group(); o.userData.optic = true; k.prof([[-0.512, 0.088], [-0.488, 0.088], [-0.494, 0.142], [-0.506, 0.142]], 0.008, D, 0.001, 0, o); k.both(s => k.box(0.005, 0.040, 0.008, D, s * 0.014, 0.120, -0.50, 0, 0, 0, o)); k.box(0.033, 0.005, 0.008, D, 0, 0.141, -0.50, 0, 0, 0, o); k.box(0.007, 0.007, 0.004, MAT.tritium, 0, 0.128, -0.4935, 0, 0, 0, o);
        k.prof([[-0.262, 0.076], [-0.198, 0.076], [-0.204, 0.100], [-0.256, 0.100]], 0.018, D, 0.003, -0.050); k.cyl(0.0190, 0.0175, 0.14, 16, MAT.gunmetal, -0.058, 0.112, -0.23); k.cyl(0.0225, 0.0190, 0.03, 16, D, -0.058, 0.112, -0.305); k.cyl(0.0215, 0.0235, 0.026, 16, MAT.gripRub, -0.058, 0.112, -0.152); k.cyl(0.0165, 0.0165, 0.003, 14, MAT.lensBlue, -0.058, 0.112, -0.138);
        const w = k.group(0, 0.046, -0.66); anim.warhead = w; k.cyl(0.014, 0.076, 0.20, 20, MAT.olive, 0, 0, -0.06, -H, 0, 0, w); k.cyl(0.080, 0.080, 0.020, 20, MAT.shellRed, 0, 0, 0.048, H, 0, 0, w); k.cyl(0.082, 0.082, 0.008, 20, MAT.brass, 0, 0, 0.064, H, 0, 0, w); k.cyl(0.076, 0.032, 0.09, 20, MAT.olive, 0, 0, 0.108, -H, 0, 0, w); k.cyl(0.012, 0.016, 0.036, 12, MAT.steelBrsh, 0, 0, -0.172, -H, 0, 0, w);
        w.children[0].rotation.x = -H; w.children[3].rotation.x = H; // 앞뒤로 뾰족한 탄두
        k.grab({ at: [0, 0.046, -0.50], rot: [H, 0, 0], a: 0.030, b: 0.030 });
        return { muzzle: [0, 0.046, -0.88], under: [0, -0.01, -0.20], noAlt: true };
      },
      5(k) { // 쌍발 산탄총: 나란한 굵은 총열, 금장, 꺾이는 약실
        const { anim } = k, W = MAT.walnut, b = k.group(0, 0.022, -0.06); anim.hinge = b;
        k.both(s => { const x = s * 0.0265; k.cyl(0.0260, 0.0285, 0.50, 18, MAT.gunmetal, x, 0.036, -0.25, H, 0, 0, b); k.cyl(0.0305, 0.0305, 0.030, 18, MAT.gold, x, 0.036, -0.488, H, 0, 0, b); k.cyl(0.0190, 0.0190, 0.004, 14, HOLE(), x, 0.036, -0.5035, H, 0, 0, b); k.cyl(0.0210, 0.0210, 0.05, 14, MAT.shellRed, x, 0.036, 0.000, H, 0, 0, b); k.cyl(0.0225, 0.0225, 0.007, 14, MAT.brass, x, 0.036, 0.0262, H, 0, 0, b); });
        k.box(0.016, 0.010, 0.46, MAT.steelBrsh, 0, 0.063, -0.25, 0, 0, 0, b); k.ball(0.0070, MAT.brass, 0, 0.0720, -0.470, b); k.body([[-0.100, 0.006, 0.040, 0.020], [-0.114, 0.004, 0.0450, 0.0260], [-0.300, 0.006, 0.0420, 0.0230], [-0.336, 0.012, 0.0340, 0.0150]], W, 2.8, b); k.body([[-0.116, 0.005, 0.0468, 0.0275], [-0.126, 0.005, 0.0468, 0.0275]], MAT.gold, 2.8, b); k.prof([[-0.098, -0.014], [-0.006, -0.014], [-0.006, 0.030], [-0.098, 0.030]], 0.070, MAT.steelBrsh, 0.005, 0, b);
        k.prof([[-0.066, 0.000], [-0.062, 0.022], [-0.030, 0.026], [-0.028, 0.082], [0.020, 0.088], [0.072, 0.060], [0.082, 0.020], [0.060, -0.008], [-0.050, -0.010]], 0.074, MAT.steelBrsh, 0.008); k.both(s => { k.prof([[-0.022, 0.016], [-0.022, 0.070], [0.016, 0.074], [0.050, 0.050], [0.048, 0.012]], 0.006, MAT.gold, 0.002, s * 0.0360); k.prof([[0.014, 0.078], [0.030, 0.078], [0.046, 0.104], [0.036, 0.110], [0.018, 0.094]], 0.011, MAT.steelDark, 0.002, s * 0.019); }); k.box(0.012, 0.008, 0.045, MAT.gold, 0, 0.0865, 0.046, 0.5);
        k.grip({ y: -0.050, z: 0.094, rake: 0.46, a: 0.0185, b: 0.0250, mat: W, top: 0.064, butt: MAT.gold }); k.stock([[0.072, 0.062], [0.120, 0.050], [0.312, 0.046], [0.322, 0.036], [0.330, -0.084], [0.304, -0.092], [0.176, -0.030], [0.092, -0.012]], 0.046, W, [[0.318, 0.048], [0.338, 0.044], [0.348, -0.084], [0.326, -0.092]]); k.prof([[0.296, 0.050], [0.306, 0.050], [0.314, -0.092], [0.304, -0.094]], 0.048, MAT.gold, 0.002, 0, anim.stock);
        k.cradle({ y: 0.004, z: -0.215, h: 0.0280, w: 0.0430, n: 2.8, roll: 0.20, p: b }); k.grab({ at: [-0.010, 0.050, 0.070], rot: [0.9, 0, 0.3], a: 0.020, b: 0.020, carry: () => { const c = new THREE.Group(); k.both(s => { k.cyl(0.0190, 0.0190, 0.055, 12, MAT.shellRed, s * 0.020, 0.040, 0, 0, 0, 0, c); k.cyl(0.0205, 0.0205, 0.010, 12, MAT.brass, s * 0.020, 0.010, 0, 0, 0, 0, c); }); return c; } });
        return { muzzle: [0, 0.058, -0.60], eject: [0.04, 0.06, 0] };
      },
      6(k) { // 개틀링: 도는 여섯 총열, 공사장 노랑, 옆으로 뻗은 손잡이
        const { anim } = k, Y = paint(0xf2b01c, 0.45, 0.2), B = paint(0x1b1d20, 0.6, 0.3), G = paint(0x4c5a34, 0.6, 0.2), s = k.group(0, 0.04, -0.16); anim.spin = s;
        for (let i = 0; i < 6; i++) { const a = i / 6 * T, x = Math.cos(a) * 0.041, y = Math.sin(a) * 0.041; k.cyl(0.0125, 0.0125, 0.46, 10, MAT.steelDark, x, y, -0.23, H, 0, 0, s); k.cyl(0.0165, 0.0165, 0.032, 10, MAT.brass, x, y, -0.455, H, 0, 0, s); k.cyl(0.0085, 0.0085, 0.003, 8, HOLE(), x, y, -0.4715, H, 0, 0, s); } [-0.05, -0.24, -0.41].forEach(z => k.cyl(0.061, 0.061, 0.018, 18, MAT.gunmetal, 0, 0, z, H, 0, 0, s)); k.cyl(0.014, 0.014, 0.44, 8, MAT.chrome, 0, 0, -0.22, H, 0, 0, s);
        k.body([[-0.170, 0.040, 0.070, 0.070], [-0.160, 0.040, 0.077, 0.077], [-0.130, 0.040, 0.077, 0.077], [-0.122, 0.040, 0.066, 0.066]], B, 2.3); k.body([[-0.126, 0.040, 0.064, 0.064], [-0.110, 0.040, 0.070, 0.068], [0.040, 0.040, 0.068, 0.066], [0.070, 0.042, 0.056, 0.054]], Y, 4); for (let i = 0; i < 3; i++) k.both(q => k.box(0.004, 0.120, 0.020, B, q * 0.0700, 0.040, -0.082 + i * 0.044, 0.62)); k.body([[0.066, 0.042, 0.050, 0.048], [0.080, 0.042, 0.054, 0.052], [0.132, 0.042, 0.050, 0.048], [0.150, 0.042, 0.036, 0.034]], MAT.gunmetal, 2.4); for (let i = 0; i < 8; i++) { const a = i / 8 * T; k.box(0.008, 0.010, 0.046, B, Math.cos(a) * 0.0515, 0.042 + Math.sin(a) * 0.0495, 0.106, 0, 0, a); } k.cyl(0.020, 0.020, 0.006, 12, Y, 0, 0.042, 0.152); k.bolts([[0.084, -0.098], [0.084, 0.030], [-0.006, 0.030]], 0.071, MAT.steelBrsh, 0.007);
        // 오른쪽 탄통과 탄띠
        const d = k.group(0.112, -0.040, -0.040); anim.drum = d; k.cyl(0.072, 0.072, 0.092, 20, G, 0, 0, 0, 0, 0, H, d); k.cyl(0.048, 0.048, 0.098, 16, Y, 0, 0, 0, 0, 0, H, d); k.cyl(0.018, 0.018, 0.104, 12, B, 0, 0, 0, 0, 0, H, d); for (let i = 0; i < 6; i++) { const a = i / 6 * T; k.box(0.096, 0.010, 0.010, B, 0, Math.cos(a) * 0.071, Math.sin(a) * 0.071, a, 0, 0, d); } k.box(0.060, 0.030, 0.060, B, 0.070, 0.010, -0.040); for (let i = 0; i < 5; i++) k.cyl(0.0060, 0.0060, 0.060, 8, MAT.brass, 0.118 - i * 0.012, 0.040 + Math.sin(i / 4 * Math.PI) * 0.018, -0.040);
        k.both(q => k.box(0.016, 0.034, 0.016, B, 0, 0.118, q * 0.060 - 0.030)); k.body([[-0.108, 0.136, 0.010, 0.008], [0.048, 0.136, 0.010, 0.008]], B, 3); k.prof([[-0.118, 0.136], [-0.106, 0.136], [-0.110, 0.158], [-0.114, 0.158]], 0.006, MAT.steelDark, 0.001); k.box(0.006, 0.006, 0.004, glow(0xff5a1a), 0, 0.152, -0.1045); k.both(q => k.box(0.007, 0.012, 0.008, B, q * 0.009, 0.148, 0.036));
        // 왼손: 몸통 왼쪽에 단 세로 손잡이
        k.prof([[-0.116, 0.010], [-0.060, 0.010], [-0.060, 0.034], [-0.116, 0.034]], 0.060, B, 0.005, -0.090); k.fore({ x: -0.112, y: -0.028, z: -0.088, rake: 0.10, roll: -0.16, a: 0.0170, b: 0.0190, top: 0.050 });
        k.grip({ z: 0.096, y: -0.066, top: 0.070, a: 0.0175 }); k.prof([[0.000, -0.010], [0.130, -0.010], [0.116, -0.030], [0.030, -0.030]], 0.044, B, 0.005); k.grab({ at: [0.080, -0.060, -0.010], rot: [0, -0.6, 0], a: 0.026, b: 0.050 });
        return { muzzle: [0, 0.08, -0.68], eject: [0.08, 0.03, 0] };
      },
      7(k) { // 플라즈마 소총: 흰 껍데기, 빛나는 코일
        const { anim } = k, W = paint(0xdfe6ec, 0.35, 0.15), N = paint(0x1d3a66, 0.5, 0.3), G = glow(0x36c4ff), B = paint(0x20242c, 0.6, 0.2); anim.pulse = [];
        k.prof([[-0.330, 0.010], [-0.345, 0.056], [-0.300, 0.096], [0.020, 0.100], [0.104, 0.070], [0.128, 0.040], [0.110, 0.004], [0.030, -0.014], [-0.090, -0.020], [-0.100, 0.000]], 0.070, N, 0.008); k.both(s => { k.prof([[-0.318, 0.030], [-0.326, 0.056], [-0.290, 0.090], [-0.030, 0.094], [-0.056, 0.030]], 0.014, W, 0.005, s * 0.0375); k.prof([[-0.038, 0.030], [-0.012, 0.094], [0.018, 0.094], [0.094, 0.066], [0.114, 0.038], [0.098, 0.014], [-0.020, 0.010]], 0.014, W, 0.005, s * 0.0375); for (let i = 0; i < 5; i++) k.box(0.004, 0.030, 0.012, G, s * 0.0445, 0.060, -0.262 + i * 0.042, 0.45); k.box(0.004, 0.008, 0.060, G, s * 0.0445, 0.050, 0.045, 0.30); });
        k.cyl(0.020, 0.020, 0.22, 12, G, 0, 0.122, -0.15); for (let i = 0; i < 5; i++) anim.pulse.push(k.ring(0.027, 0.0065, MAT.gunmetal, 0, 0.122, -0.238 + i * 0.044)); k.prof([[-0.286, 0.094], [-0.262, 0.094], [-0.262, 0.136], [-0.276, 0.136]], 0.040, W, 0.005); k.prof([[-0.040, 0.094], [-0.004, 0.094], [-0.016, 0.136], [-0.040, 0.136]], 0.040, W, 0.005); k.prof([[-0.276, 0.134], [-0.262, 0.134], [-0.266, 0.149], [-0.272, 0.149]], 0.005, B, 0.001); k.box(0.005, 0.005, 0.004, G, 0, 0.1425, -0.2605); k.both(s => k.box(0.007, 0.012, 0.010, B, s * 0.009, 0.1395, -0.026));
        [0.030, 0.078].forEach(y => k.prof([[-0.325, y - 0.012], [-0.500, y - 0.009], [-0.510, y], [-0.500, y + 0.009], [-0.325, y + 0.012]], 0.050, W, 0.004)); k.box(0.024, 0.026, 0.16, G, 0, 0.054, -0.410); k.box(0.060, 0.080, 0.016, MAT.gunmetal, 0, 0.054, -0.440);
        k.body([[0.110, 0.046, 0.028, 0.026], [0.140, 0.046, 0.030, 0.028], [0.160, 0.046, 0.024, 0.022]], B, 2.4); k.stock([[0.150, 0.062], [0.290, 0.062], [0.304, 0.050], [0.304, -0.056], [0.280, -0.062], [0.262, -0.040], [0.244, 0.020], [0.150, 0.026]], 0.036, W, [[0.300, 0.064], [0.316, 0.060], [0.318, -0.056], [0.300, -0.064]]); k.box(0.0375, 0.008, 0.10, G, 0, 0.044, 0.218, 0, 0, 0, anim.stock);
        const c = k.group(0, -0.052, -0.14); anim.magPivot = c; k.prof([[-0.040, 0.046], [0.040, 0.046], [0.034, -0.042], [-0.044, -0.034]], 0.050, N, 0.006, 0, c); k.box(0.0520, 0.046, 0.024, G, 0, 0.004, 0, 0, 0, 0, c); k.prof([[-0.050, -0.032], [0.040, -0.040], [0.040, -0.054], [-0.050, -0.046]], 0.054, W, 0.005, 0, c);
        k.grip({}); k.body([[-0.190, 0.006, 0.0340, 0.0260], [-0.205, 0.004, 0.0380, 0.0290], [-0.300, 0.008, 0.0340, 0.0240], [-0.318, 0.014, 0.0280, 0.0160]], B, 3.4); k.cradle({ y: 0.022, z: -0.258, h: 0.0450, w: 0.0410, roll: 0.16, n: 3.4 }); k.grab({ at: [0, -0.078, -0.144], a: 0.026, b: 0.036 });
        return { muzzle: [0, 0.054, -0.54] };
      },
      8(k) { // 못총: 녹슨 주황, 사각 총구 네 개, 왼쪽 못 드럼
        const { anim } = k, O = paint(0xc4501a, 0.7, 0.2), S = paint(0x3a332c, 0.7, 0.4), s = k.group(0, 0.045, -0.24); anim.spin = s; anim.step = true;
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, y]) => { k.prof([[-0.325, y * 0.021 - 0.015], [-0.325, y * 0.021 + 0.015], [0.010, y * 0.021 + 0.015], [0.010, y * 0.021 - 0.015]], 0.030, MAT.gunmetal, 0.004, x * 0.021, s); k.box(0.016, 0.016, 0.004, HOLE(), x * 0.021, y * 0.021, -0.3255, 0, 0, 0, s); }); [-0.050, -0.285].forEach(z => k.prof([[z - 0.011, -0.046], [z - 0.011, 0.046], [z + 0.011, 0.046], [z + 0.011, -0.046]], 0.092, O, 0.005, 0, s));
        k.prof([[-0.236, 0.004], [-0.250, 0.030], [-0.250, 0.086], [-0.226, 0.100], [0.030, 0.100], [0.110, 0.066], [0.122, 0.036], [0.104, 0.004], [0.020, -0.014], [-0.090, -0.014]], 0.078, O, 0.009); k.prof([[-0.220, 0.024], [-0.220, 0.042], [0.108, 0.042], [0.112, 0.030], [0.104, 0.024]], 0.082, S, 0.003); k.bolts([[0.074, -0.222], [0.074, -0.176], [0.074, -0.130], [0.074, -0.084], [0.074, -0.038], [0.074, 0.008], [0.012, -0.060]], 0.0395, MAT.steelBrsh, 0.0068); k.prof([[0.040, 0.050], [0.056, 0.080], [0.098, 0.064], [0.108, 0.048]], 0.060, S, 0.004);
        const d = k.group(-0.074, 0.012, -0.085); anim.drum = d; k.cyl(0.064, 0.064, 0.046, 18, S, 0, 0, 0, 0, 0, H, d); k.cyl(0.040, 0.040, 0.052, 14, O, 0, 0, 0, 0, 0, H, d); k.cyl(0.012, 0.012, 0.058, 8, MAT.steelBrsh, 0, 0, 0, 0, 0, H, d); for (let i = 0; i < 12; i++) { const a = i / 12 * T; k.cyl(0.0042, 0.0042, 0.058, 6, MAT.chrome, 0, Math.cos(a) * 0.052, Math.sin(a) * 0.052, 0, 0, H, d); }
        k.pipe([[0.030, 0.088, -0.020], [0.050, 0.120, 0.030], [0.046, 0.096, 0.100], [0.018, 0.046, 0.118]], 0.0095, paint(0x20242a, 0.9, 0)); k.cyl(0.019, 0.019, 0.09, 12, MAT.brass, 0.022, 0.106, -0.055); k.cyl(0.012, 0.012, 0.10, 10, MAT.steelBrsh, 0.022, 0.106, -0.055); k.prof([[-0.226, 0.098], [-0.204, 0.098], [-0.210, 0.130], [-0.218, 0.130]], 0.006, MAT.steelDark, 0.001); k.box(0.005, 0.005, 0.004, MAT.redDot, 0, 0.1225, -0.2075); k.both(q => k.box(0.008, 0.020, 0.010, MAT.steelDark, q * 0.010, 0.110, 0.020));
        k.stock([[0.104, 0.064], [0.240, 0.058], [0.256, 0.046], [0.262, -0.050], [0.240, -0.058], [0.216, -0.030], [0.190, 0.016], [0.108, 0.016]], 0.034, S, [[0.254, 0.060], [0.270, 0.056], [0.278, -0.050], [0.258, -0.060]]); k.grip({ mat: MAT.walnut });
        k.prof([[-0.300, 0.004], [-0.236, 0.010], [-0.236, -0.012], [-0.300, -0.012]], 0.040, S, 0.005); k.fore({ y: -0.058, z: -0.268, rake: 0.08, mat: MAT.walnut, top: 0.050 }); k.grab({ at: [-0.088, -0.022, -0.075], a: 0.024, b: 0.046, rot: [0, 0.2, 0] });
        return { muzzle: [0, 0.045, -0.62] };
      },
      9(k) { // 번개총: 구리 고리와 유리관, 앞으로 갈라진 두 전극
        const { anim } = k, C = paint(0xc8692a, 0.3, 0.7), E = glow(0xbfeaff), D = paint(0x2a2440, 0.6, 0.3), P = paint(0x5a3fa0, 0.5, 0.2), R = paint(0xb01f2a, 0.7, 0); anim.pulse = [];
        k.prof([[-0.160, 0.000], [-0.186, 0.040], [-0.160, 0.078], [-0.060, 0.086], [0.050, 0.084], [0.108, 0.058], [0.118, 0.034], [0.100, 0.004], [0.020, -0.014], [-0.080, -0.014]], 0.064, D, 0.009); k.both(s => { k.prof([[-0.150, 0.018], [-0.168, 0.040], [-0.146, 0.068], [0.040, 0.072], [0.088, 0.052], [0.084, 0.018]], 0.012, P, 0.004, s * 0.0330); k.ring(0.026, 0.005, C, s * 0.0395, 0.044, -0.100, 0, H); k.cyl(0.021, 0.021, 0.004, 16, E, s * 0.0395, 0.044, -0.100, 0, 0, H); k.box(0.004, 0.005, 0.070, C, s * 0.0395, 0.044, -0.010); k.box(0.004, 0.005, 0.050, C, s * 0.0395, 0.058, -0.010); });
        k.cyl(0.013, 0.013, 0.40, 10, C, 0, 0.055, -0.32); k.cyl(0.030, 0.034, 0.030, 16, MAT.gunmetal, 0, 0.055, -0.190); [[-0.225, 0.052], [-0.300, 0.046], [-0.370, 0.041], [-0.435, 0.036]].forEach(([z, r]) => { anim.pulse.push(k.ring(r, 0.0095, C, 0, 0.055, z)); for (let i = 0; i < 3; i++) { const a = i / 3 * T + H; k.box(0.005, r, 0.008, MAT.gunmetal, Math.cos(a) * r * 0.5, 0.055 + Math.sin(a) * r * 0.5, z, 0, 0, a - H); } });
        k.both(s => { k.pipe([[0, 0.055, -0.470], [s * 0.030, 0.055, -0.500], [s * 0.040, 0.055, -0.545], [s * 0.024, 0.055, -0.595]], 0.0075, MAT.chrome); k.ball(0.0125, E, s * 0.024, 0.055, -0.602); });
        k.ball(0.028, E, 0, 0.104, -0.060); k.ring(0.032, 0.0048, C, 0, 0.104, -0.060); k.ring(0.032, 0.0048, C, 0, 0.104, -0.060, 0, H); k.cyl(0.026, 0.034, 0.014, 16, MAT.gunmetal, 0, 0.084, -0.060, 0); k.both(s => k.pipe([[s * 0.020, 0.080, 0.030], [s * 0.044, 0.096, 0.000], [s * 0.050, 0.076, -0.080], [s * 0.026, 0.060, -0.190]], 0.0065, R)); k.prof([[-0.172, 0.070], [-0.152, 0.074], [-0.158, 0.134], [-0.164, 0.134]], 0.005, MAT.steelDark, 0.001); k.box(0.006, 0.006, 0.004, E, 0, 0.1265, -0.1555); k.both(s => k.box(0.007, 0.044, 0.010, MAT.steelDark, s * 0.011, 0.102, 0.028));
        const c = k.group(0, -0.058, -0.10); anim.magPivot = c; k.cyl(0.027, 0.027, 0.090, 14, MAT.brass, 0, 0, 0, 0, 0, 0, c); k.cyl(0.028, 0.028, 0.046, 14, E, 0, 0, 0, 0, 0, 0, c); [-0.040, 0.040].forEach(y => k.cyl(0.0305, 0.0305, 0.012, 14, C, 0, y, 0, 0, 0, 0, c)); for (let i = 0; i < 4; i++) { const a = i / 4 * T; k.box(0.005, 0.080, 0.005, C, Math.cos(a) * 0.0285, 0, Math.sin(a) * 0.0285, 0, 0, 0, c); }
        k.body([[0.108, 0.040, 0.026, 0.024], [0.136, 0.040, 0.022, 0.020]], C, 2.3); k.stock([[0.126, 0.056], [0.246, 0.054], [0.262, 0.042], [0.266, -0.050], [0.244, -0.058], [0.222, -0.030], [0.196, 0.018], [0.126, 0.024]], 0.032, P, [[0.260, 0.056], [0.276, 0.052], [0.282, -0.050], [0.262, -0.060]]); k.grip({ butt: C });
        k.body([[-0.214, 0.016, 0.020, 0.016], [-0.226, 0.008, 0.026, 0.022], [-0.322, 0.008, 0.026, 0.022], [-0.334, 0.016, 0.020, 0.016]], D, 3); k.cradle({ y: 0.012, z: -0.275, h: 0.0270, w: 0.0270 }); k.grab({ at: [0, -0.078, -0.10], a: 0.026, b: 0.026 });
        return { muzzle: [0, 0.055, -0.62] };
      },
      10(k) { // 레일건: 길고 얇은 두 레일, 사이로 흐르는 초록빛
        const { anim } = k, D = paint(0x23302c, 0.45, 0.4), L = paint(0xd8e0dc, 0.4, 0.2), G = glow(0x35ff9a);
        [0.020, 0.090].forEach((y, i) => k.prof([[-0.120, y - 0.012], [-0.760, y - 0.012], [-0.790, y + (i ? 0.004 : -0.004)], [-0.760, y + 0.012], [-0.120, y + 0.012]], 0.036, MAT.steelBrsh, 0.004)); k.box(0.012, 0.016, 0.640, G, 0, 0.055, -0.440); for (let i = 0; i < 5; i++) { const z = -0.330 - i * 0.100; k.prof([[z - 0.016, 0.000], [z - 0.008, 0.110], [z + 0.022, 0.110], [z + 0.014, 0.000]], 0.054, D, 0.005); k.both(s => k.box(0.004, 0.030, 0.010, G, s * 0.0265, 0.055, z + 0.002, 0.08)); }
        k.prof([[-0.280, 0.004], [-0.290, 0.050], [-0.270, 0.104], [0.060, 0.108], [0.130, 0.088], [0.130, 0.014], [0.100, 0.000], [0.020, -0.016], [-0.100, -0.016], [-0.120, 0.000]], 0.060, D, 0.008); k.both(s => { k.prof([[-0.250, 0.030], [-0.262, 0.084], [-0.030, 0.090], [-0.050, 0.030]], 0.010, L, 0.004, s * 0.0300); k.prof([[-0.030, 0.028], [-0.010, 0.090], [0.050, 0.092], [0.112, 0.076], [0.112, 0.028]], 0.010, L, 0.004, s * 0.0300); k.box(0.004, 0.008, 0.150, G, s * 0.0350, 0.050, -0.150); k.box(0.004, 0.022, 0.022, G, s * 0.0350, 0.052, 0.040); });
        k.stock([[0.126, 0.086], [0.330, 0.078], [0.344, 0.064], [0.346, -0.070], [0.320, -0.078], [0.262, -0.030], [0.220, 0.006], [0.126, 0.018]], 0.046, D, [[0.342, 0.080], [0.360, 0.076], [0.364, -0.070], [0.342, -0.080]]); k.prof([[0.160, 0.092], [0.280, 0.088], [0.280, 0.070], [0.160, 0.072]], 0.050, L, 0.005, 0, anim.stock); k.box(0.0475, 0.008, 0.080, G, 0, 0.046, 0.276, 0.1, 0, 0, anim.stock);
        k.cyl(0.0165, 0.0165, 0.17, 16, MAT.steelDark, 0, 0.139, -0.04); k.cyl(0.0240, 0.0175, 0.045, 16, MAT.steelDark, 0, 0.139, -0.142); k.cyl(0.0175, 0.0215, 0.034, 16, MAT.gripRub, 0, 0.139, 0.050); k.cyl(0.0200, 0.0200, 0.003, 14, MAT.opticGlass, 0, 0.139, -0.1645); k.cyl(0.008, 0.008, 0.014, 10, G, 0, 0.158, -0.04, 0); [-0.085, 0.008].forEach(z => k.prof([[z - 0.014, 0.104], [z + 0.014, 0.104], [z + 0.010, 0.128], [z - 0.010, 0.128]], 0.020, MAT.steelDark, 0.003));
        const c = k.group(0, -0.046, -0.08); anim.magPivot = c; k.prof([[-0.032, 0.040], [0.032, 0.040], [0.028, -0.036], [-0.036, -0.030]], 0.042, MAT.gunmetal, 0.005, 0, c); k.box(0.0440, 0.040, 0.020, G, 0, 0.004, 0, 0, 0, 0, c); k.prof([[-0.040, -0.028], [0.034, -0.034], [0.034, -0.046], [-0.040, -0.040]], 0.046, L, 0.004, 0, c);
        k.grip({}); k.body([[-0.290, 0.008, 0.026, 0.018], [-0.304, 0.004, 0.030, 0.022], [-0.400, 0.004, 0.030, 0.022], [-0.414, 0.008, 0.026, 0.018]], MAT.gripRub, 3.4); k.cradle({ y: 0.020, z: -0.352, h: 0.0390, w: 0.0310, n: 3.4, skew: 0.22 }); k.grab({ at: [0, -0.070, -0.083], a: 0.022, b: 0.030 });
        return { muzzle: [0, 0.055, -0.82] };
      },
      11(k) { // 유탄 발사기: 짧고 뚱뚱한 포신, 탄두가 보이는 회전 탄창
        const { anim } = k, O = paint(0x5d6b34, 0.6, 0.15), R = paint(0xe8701a, 0.45, 0.1), D = MAT.steelDark;
        k.cyl(0.056, 0.056, 0.25, 20, O, 0, 0.055, -0.365); k.cyl(0.065, 0.065, 0.036, 20, MAT.gunmetal, 0, 0.055, -0.480); k.ring(0.056, 0.0085, R, 0, 0.055, -0.498); k.cyl(0.047, 0.047, 0.004, 18, HOLE(), 0, 0.055, -0.4975); [-0.290, -0.415].forEach(z => k.cyl(0.0600, 0.0600, 0.014, 20, R, 0, 0.055, z)); for (let i = 0; i < 6; i++) { const a = i / 6 * T; k.box(0.012, 0.012, 0.085, MAT.gunmetal, Math.cos(a) * 0.055, 0.055 + Math.sin(a) * 0.055, -0.353, 0, 0, a); }
        const d = k.group(0, 0.035, -0.16); anim.drum = d; k.body([[-0.056, 0, 0.078, 0.078], [-0.046, 0, 0.088, 0.088], [0.046, 0, 0.088, 0.088], [0.056, 0, 0.078, 0.078]], MAT.gunmetal, 2, d); for (let i = 0; i < 6; i++) { const a = i / 6 * T, x = Math.cos(a), y = Math.sin(a); k.cyl(0.0255, 0.0255, 0.010, 14, R, x * 0.053, y * 0.053, 0.058, H, 0, 0, d); k.cyl(0.0120, 0.0120, 0.012, 10, MAT.brass, x * 0.053, y * 0.053, 0.059, H, 0, 0, d); k.ball(0.0235, R, x * 0.053, y * 0.053, -0.056, d).scale.z = 1.25; const q = i / 6 * T + T / 12; k.cyl(0.013, 0.013, 0.090, 8, D, Math.cos(q) * 0.086, Math.sin(q) * 0.086, 0, H, 0, 0, d); }
        k.prof([[-0.092, -0.008], [-0.092, 0.114], [0.030, 0.114], [0.096, 0.080], [0.112, 0.044], [0.100, 0.006], [0.030, -0.014], [-0.060, -0.014]], 0.048, O, 0.008); k.box(0.030, 0.022, 0.20, O, 0, 0.126, -0.180); k.bolts([[0.090, -0.070], [0.090, 0.020], [0.010, -0.050]], 0.0245, MAT.steelBrsh, 0.007); k.prof([[-0.050, 0.030], [-0.050, 0.070], [0.060, 0.070], [0.082, 0.046], [0.076, 0.030]], 0.052, R, 0.002); k.both(s => k.box(0.006, 0.028, 0.026, D, s * 0.012, 0.136, 0.000)); k.prof([[-0.478, 0.112], [-0.456, 0.112], [-0.462, 0.145], [-0.472, 0.145]], 0.006, D, 0.001); k.box(0.005, 0.005, 0.004, glow(0xff8a2a), 0, 0.1385, -0.4605);
        k.stock([[0.100, 0.076], [0.246, 0.060], [0.262, 0.048], [0.268, -0.054], [0.246, -0.064], [0.200, -0.020], [0.176, 0.016], [0.104, 0.020]], 0.040, MAT.polymer, [[0.260, 0.062], [0.278, 0.058], [0.286, -0.054], [0.264, -0.066]]); k.grip({ mat: MAT.walnut, a: 0.0175 }); k.box(0.030, 0.016, 0.070, D, 0, -0.006, -0.380); k.fore({ y: -0.066, z: -0.380, rake: 0.08, mat: MAT.walnut, top: 0.056, a: 0.0175, b: 0.0195 }); k.grab({ at: [-0.060, -0.020, -0.155], rot: [0, 0, -0.5], a: 0.030, b: 0.050 });
        return { muzzle: [0, 0.055, -0.54] };
      },
      12(k) { // 종말포: 발톱 우리에 갇힌 초록 구슬
        const { anim } = k, B = paint(0xd6c8a4, 0.7, 0), D = paint(0x2c3a2a, 0.5, 0.4), Q = paint(0x49603c, 0.55, 0.3), G = glow(0x66ff3a), orb = k.group(0, 0.07, -0.42); k.ball(0.066, G, 0, 0, 0, orb); k.ball(0.050, glow(0xf0ffd8), 0, 0, 0.030, orb); anim.orb = orb;
        k.prof([[-0.240, -0.030], [-0.262, 0.050], [-0.236, 0.146], [-0.040, 0.158], [0.060, 0.134], [0.124, 0.084], [0.124, 0.022], [0.090, -0.012], [-0.060, -0.040]], 0.118, D, 0.014); k.both(s => { k.prof([[-0.220, 0.000], [-0.236, 0.050], [-0.214, 0.130], [-0.050, 0.140], [-0.080, 0.000]], 0.024, Q, 0.008, s * 0.0640); k.prof([[-0.060, 0.010], [-0.036, 0.136], [0.040, 0.118], [0.098, 0.074], [0.098, 0.026], [0.070, 0.004]], 0.024, Q, 0.008, s * 0.0640); for (let i = 0; i < 4; i++) k.box(0.005, 0.014, 0.090, G, s * 0.0755, 0.028 + i * 0.026, -0.150 + i * 0.005, 0.12); k.box(0.005, 0.070, 0.012, G, s * 0.0755, 0.066, 0.016, 0.4); }); k.bolts([[0.116, -0.060], [0.020, 0.060], [0.016, -0.200]], 0.0770, MAT.brass, 0.009);
        for (let i = 0; i < 5; i++) { const a = i / 5 * T + H, x = Math.cos(a), y = Math.sin(a); k.put(loft([[0.082, -0.255, 0.024], [0.108, -0.330, 0.021], [0.112, -0.410, 0.017], [0.088, -0.490, 0.012], [0.040, -0.550, 0.004]].map(([r, z, t]) => ({ p: V(x * r, 0.07 + y * r, z), w: t, t })), V(-y, x, 0), { seg: 10, n: 2.4 }), B); } k.ring(0.096, 0.015, MAT.gunmetal, 0, 0.07, -0.275); k.ring(0.096, 0.006, G, 0, 0.07, -0.292);
        k.both(s => { k.body([[-0.190, 0, 0.0260, 0.0260], [-0.176, 0, 0.030, 0.030], [-0.010, 0, 0.030, 0.030], [0.004, 0, 0.0240, 0.0240]], MAT.brass, 2, k.group(s * 0.044, 0.168, 0)); [-0.150, -0.030].forEach(z => k.ring(0.030, 0.004, D, s * 0.044, 0.168, z)); k.pipe([[s * 0.044, 0.168, 0.004], [s * 0.046, 0.166, 0.040], [s * 0.040, 0.120, 0.070]], 0.009, paint(0x17181a, 0.9, 0)); }); k.prof([[-0.200, 0.150], [-0.180, 0.150], [-0.186, 0.206], [-0.194, 0.206]], 0.007, D, 0.001); k.box(0.007, 0.007, 0.004, G, 0, 0.2005, -0.1825); k.both(s => k.box(0.009, 0.054, 0.012, D, s * 0.013, 0.176, 0.026)); k.body([[0.118, 0.054, 0.040, 0.030], [0.140, 0.054, 0.044, 0.034], [0.152, 0.054, 0.036, 0.026]], MAT.gunmetal, 3); for (let i = 0; i < 3; i++) k.box(0.056, 0.007, 0.005, G, 0, 0.040 + i * 0.014, 0.1515);
        k.grip({ z: 0.066, y: -0.070, a: 0.0180, top: 0.070 }); k.prof([[-0.172, -0.006], [-0.108, -0.006], [-0.108, 0.018], [-0.172, 0.018]], 0.060, D, 0.005, -0.100); k.fore({ x: -0.118, y: -0.046, z: -0.140, rake: 0.10, roll: -0.16, a: 0.0175, b: 0.0195, top: 0.052 });
        return { muzzle: [0, 0.07, -0.64] };
      },
      13(k) { // 리볼버: 길고 무거운 은색 총열, 금 공이치기
        const { anim } = k, S = MAT.steelBrsh;
        k.cyl(0.0170, 0.0185, 0.33, 16, MAT.chrome, 0, 0.064, -0.258); k.prof([[-0.418, 0.078], [-0.090, 0.078], [-0.090, 0.092], [-0.410, 0.090]], 0.014, S, 0.002); for (let i = 0; i < 5; i++) k.box(0.0150, 0.005, 0.022, HOLE(), 0, 0.0845, -0.360 + i * 0.056); k.prof([[-0.418, 0.030], [-0.408, 0.054], [-0.084, 0.054], [-0.084, 0.026], [-0.380, 0.026]], 0.022, S, 0.004); k.cyl(0.0215, 0.0205, 0.016, 16, S, 0, 0.064, -0.418); k.cyl(0.0095, 0.0095, 0.003, 12, HOLE(), 0, 0.064, -0.4268); k.prof([[-0.412, 0.090], [-0.380, 0.090], [-0.392, 0.108], [-0.402, 0.108]], 0.005, MAT.shellRed, 0.001);
        const d = k.group(0, 0.046, -0.045); anim.drum = d; k.body([[-0.040, 0, 0.0320, 0.0320], [-0.034, 0, 0.0355, 0.0355], [0.034, 0, 0.0355, 0.0355], [0.038, 0, 0.0330, 0.0330]], S, 2, d); for (let i = 0; i < 6; i++) { const a = i / 6 * T; k.cyl(0.0088, 0.0088, 0.006, 10, MAT.brass, Math.cos(a) * 0.0215, Math.sin(a) * 0.0215, 0.0395, H, 0, 0, d); k.cyl(0.0060, 0.0060, 0.052, 8, MAT.gunmetal, Math.cos(a + T / 12) * 0.0365, Math.sin(a + T / 12) * 0.0365, -0.014, H, 0, 0, d); }
        k.prof([[-0.094, 0.080], [0.030, 0.080], [0.034, 0.094], [-0.094, 0.094]], 0.026, S, 0.004); k.prof([[-0.094, -0.004], [0.020, -0.006], [0.020, 0.010], [-0.094, 0.010]], 0.026, S, 0.004); k.prof([[-0.002, -0.004], [-0.002, 0.094], [0.032, 0.092], [0.058, 0.056], [0.066, 0.020], [0.050, -0.006]], 0.030, S, 0.005); k.bolts([[0.046, 0.030], [0.014, 0.014]], 0.0152, MAT.gold, 0.0055); k.prof([[0.036, 0.078], [0.052, 0.070], [0.074, 0.098], [0.070, 0.108], [0.056, 0.100]], 0.012, MAT.gold, 0.002); k.both(x => k.box(0.005, 0.013, 0.010, MAT.steelDark, x * 0.0085, 0.0985, 0.018));
        k.grip({ y: -0.060, z: 0.058, rake: 0.28, a: 0.0175, b: 0.0240, mat: MAT.walnut, guard: S, trig: MAT.gold, top: 0.064, butt: MAT.gold, reach: 0.028, high: 0.014, two: true }); k.support(); k.grab({ at: [-0.030, 0.006, -0.040], rot: [0.5, 0, 0.5], a: 0.020, b: 0.020, carry: () => { const c = new THREE.Group(); k.cyl(0.014, 0.014, 0.010, 12, MAT.steelDark, 0, 0.040, 0, 0, 0, 0, c); for (let i = 0; i < 6; i++) { const a = i / 6 * T; k.cyl(0.0062, 0.0062, 0.030, 8, MAT.brass, Math.cos(a) * 0.016, 0.056, Math.sin(a) * 0.016, 0, 0, 0, c); } return c; } });
        return { muzzle: [0, 0.064, -0.47], eject: [0.04, 0.05, -0.04] };
      },
      14(k) { // 톱날 발사기: 앞쪽에 눕힌 커다란 톱날, 배기관 달린 엔진
        const { anim } = k, R = paint(0xb5241c, 0.5, 0.2), D = paint(0x24262a, 0.6, 0.4), Y = paint(0xf2b01c, 0.5, 0.1), s = k.group(0, 0.05, -0.38); anim.disc = s; k.cyl(0.10, 0.10, 0.007, 28, MAT.chrome, 0, 0, 0, 0, 0, 0, s); for (let i = 0; i < 14; i++) { const a = i / 14 * T; k.box(0.030, 0.0062, 0.020, MAT.steelBrsh, Math.cos(a) * 0.104, 0, Math.sin(a) * 0.104, 0, -a + 0.7, 0, s); } k.cyl(0.040, 0.040, 0.011, 16, Y, 0, 0, 0, 0, 0, 0, s); k.cyl(0.016, 0.016, 0.022, 8, D, 0, 0, 0, 0, 0, 0, s); for (let i = 0; i < 5; i++) { const a = i / 5 * T; k.cyl(0.011, 0.011, 0.0085, 10, D, Math.cos(a) * 0.066, 0, Math.sin(a) * 0.066, 0, 0, 0, s); }
        k.both(q => { k.prof([[-0.180, 0.000], [-0.180, 0.036], [-0.390, 0.032], [-0.424, 0.018], [-0.400, 0.004]], 0.022, R, 0.005, q * 0.0700); k.box(0.006, 0.010, 0.170, Y, q * 0.0815, 0.018, -0.285); k.cyl(0.012, 0.012, 0.030, 10, MAT.steelBrsh, q * 0.070, 0.018, -0.390, 0, 0, H); }); k.box(0.140, 0.030, 0.030, D, 0, 0.016, -0.190);
        k.prof([[-0.200, 0.000], [-0.208, 0.040], [-0.188, 0.086], [-0.050, 0.108], [0.050, 0.100], [0.106, 0.068], [0.118, 0.036], [0.098, 0.002], [0.020, -0.016], [-0.090, -0.016]], 0.092, R, 0.011); for (let i = 0; i < 5; i++) k.box(0.0960, 0.050, 0.008, D, 0, 0.072, -0.108 + i * 0.024, -0.14); k.prof([[-0.200, 0.012], [-0.204, 0.032], [0.104, 0.032], [0.106, 0.018], [0.100, 0.012]], 0.096, D, 0.003); k.bolts([[0.064, 0.060], [0.056, -0.170]], 0.0465, MAT.steelBrsh, 0.008);
        [0, 1].forEach(i => k.pipe([[0.040, 0.080 - i * 0.030, -0.060], [0.066, 0.084 - i * 0.030, -0.040], [0.070, 0.088 - i * 0.030, 0.030], [0.074, 0.104 - i * 0.030, 0.100]], 0.0125, MAT.chrome)); k.cyl(0.028, 0.028, 0.030, 16, Y, -0.050, 0.060, 0.020, 0, 0, H); k.cyl(0.010, 0.010, 0.040, 8, D, -0.050, 0.060, 0.020, 0, 0, H); k.cyl(0.018, 0.018, 0.012, 12, Y, 0, 0.110, 0.020, 0); k.prof([[-0.174, 0.084], [-0.152, 0.088], [-0.158, 0.141], [-0.166, 0.141]], 0.006, D, 0.001); k.box(0.006, 0.006, 0.004, glow(0xffb020), 0, 0.1355, -0.1555); k.both(q => k.box(0.007, 0.036, 0.010, D, q * 0.012, 0.118, 0.056));
        k.grip({ a: 0.0175 }); k.body([[0.110, 0.040, 0.038, 0.028], [0.136, 0.040, 0.034, 0.024]], D, 3); k.ring(0.016, 0.005, MAT.steelBrsh, 0, 0.040, 0.142); k.prof([[-0.256, -0.004], [-0.196, 0.006], [-0.196, -0.014], [-0.256, -0.018]], 0.040, D, 0.005); k.fore({ y: -0.064, z: -0.228, rake: 0.06, top: 0.052, mat: MAT.gripRub }); k.grab({ at: [-0.100, 0.046, -0.360], rot: [0, 0.3, H], a: 0.010, b: 0.016, carry: () => { const c = new THREE.Group(); k.cyl(0.10, 0.10, 0.007, 28, MAT.chrome, 0.004, -0.095, 0, 0, 0, H, c); k.cyl(0.040, 0.040, 0.011, 16, Y, 0.004, -0.095, 0, 0, 0, H, c); return c; } });
        return { muzzle: [0, 0.05, -0.52] };
      },
      15(k) { // 화염방사기: 빨간 연료통, 구멍 뚫린 방열관, 늘 켜져 있는 불씨
        const { anim } = k, R = paint(0xd6301e, 0.4, 0.2), D = paint(0x2b2724, 0.7, 0.4), Y = paint(0xf2b01c, 0.5, 0.1), K = paint(0x17181a, 0.9, 0);
        k.cyl(0.015, 0.015, 0.44, 12, MAT.steelDark, 0, 0.06, -0.37); k.body([[-0.200, 0.060, 0.030, 0.030], [-0.212, 0.060, 0.036, 0.036], [-0.455, 0.060, 0.034, 0.034], [-0.470, 0.060, 0.026, 0.026]], D, 2.2); for (let i = 0; i < 5; i++) { k.both(s => k.cyl(0.0085, 0.0085, 0.006, 10, glow(0xff6a12), s * 0.0350, 0.066, -0.240 - i * 0.046, 0, 0, H)); k.cyl(0.0085, 0.0085, 0.006, 10, glow(0xff6a12), 0, 0.0945, -0.240 - i * 0.046, 0); } k.cyl(0.0420, 0.0200, 0.085, 18, MAT.brass, 0, 0.06, -0.585, -H); k.cyl(0.0330, 0.0330, 0.004, 16, HOLE(), 0, 0.06, -0.6265); k.ring(0.041, 0.005, MAT.steelBrsh, 0, 0.06, -0.626); k.pipe([[0, 0.030, -0.440], [0, 0.014, -0.500], [0, 0.012, -0.580], [0, 0.020, -0.625]], 0.0045, MAT.chrome); const f = k.group(0, 0.026, -0.645); k.cyl(0.001, 0.012, 0.045, 8, glow(0x46b4ff), 0, 0, 0, -H, 0, 0, f); anim.pilot = f;
        k.prof([[-0.196, 0.004], [-0.206, 0.040], [-0.190, 0.084], [-0.060, 0.098], [0.040, 0.096], [0.100, 0.066], [0.112, 0.036], [0.096, 0.004], [0.020, -0.014], [-0.090, -0.014]], 0.066, D, 0.008); k.prof([[-0.182, 0.050], [-0.170, 0.076], [-0.056, 0.088], [0.034, 0.086], [0.084, 0.062], [0.092, 0.050]], 0.070, Y, 0.003); k.both(s => { k.cyl(0.018, 0.018, 0.006, 16, MAT.steelBrsh, s * 0.0340, 0.026, 0.040, 0, 0, H); k.box(0.004, 0.012, 0.003, R, s * 0.0378, 0.030, 0.038, 0.7); }); k.bolts([[0.022, -0.170], [0.022, -0.100]], 0.0335, MAT.steelBrsh, 0.006);
        const t = k.group(0, -0.060, -0.150); anim.magPivot = t; k.put(loft([[0.062, 0.030], [0.050, 0.043], [-0.072, 0.043], [-0.086, 0.030]].map(([z, r]) => ({ p: V(0, 0, z), w: r, t: r })), V(1, 0, 0), { seg: 20 }), R, t); k.cyl(0.0448, 0.0448, 0.020, 20, Y, 0, 0, -0.010, H, 0, 0, t); k.cyl(0.0448, 0.0448, 0.008, 20, MAT.steelBrsh, 0, 0, 0.030, H, 0, 0, t); k.cyl(0.0120, 0.0120, 0.030, 8, MAT.brass, 0, 0.046, 0.010, 0, 0, 0, t); k.pipe([[0.020, 0.010, 0.060], [0.044, 0.020, 0.075], [0.046, 0.062, 0.070], [0.034, 0.086, 0.060]], 0.0065, K, t);
        k.prof([[-0.186, 0.082], [-0.164, 0.086], [-0.170, 0.132], [-0.178, 0.132]], 0.006, MAT.steelDark, 0.001); k.box(0.006, 0.006, 0.004, glow(0xff8a2a), 0, 0.1265, -0.1675); k.both(s => k.box(0.007, 0.036, 0.010, MAT.steelDark, s * 0.011, 0.110, 0.036)); k.body([[0.104, 0.040, 0.026, 0.022], [0.126, 0.040, 0.022, 0.018]], MAT.gunmetal, 2.6); k.pipe([[0, 0.040, 0.120], [0, 0.040, 0.210], [0, -0.010, 0.256], [0, -0.050, 0.262]], 0.0090, MAT.steelBrsh); k.pipe([[0, 0.050, 0.120], [0, 0.056, 0.230], [0, 0.046, 0.262], [0, -0.050, 0.266]], 0.0090, MAT.steelBrsh); k.prof([[0.254, 0.056], [0.274, 0.052], [0.280, -0.060], [0.258, -0.066]], 0.040, K, 0.005);
        k.grip({}); k.body([[-0.300, 0.046, 0.032, 0.030], [-0.310, 0.046, 0.0385, 0.0370], [-0.400, 0.046, 0.0385, 0.0370], [-0.410, 0.046, 0.032, 0.030]], MAT.walnut, 3); k.cradle({ y: 0.046, z: -0.355, h: 0.0380, w: 0.0385 }); k.grab({ at: [-0.006, -0.066, -0.155], rot: [0, 0, -0.9], a: 0.036, b: 0.050 });
        return { muzzle: [0, 0.06, -0.66] };
      }
    };
    // 기본 조준경 (부착물을 달면 숨긴다)
    let addOptic = null; const optic = (k, type, y, z) => { const g = k.group(); g.userData.optic = true; addOptic(g, type, y, z); };

    function build(id, withHands, opticFn) {
      addOptic = opticFn; const root = new THREE.Group(), anim = {}, k = kit(root, anim, withHands, id), made = BUILD[id](k), optics = k.group(); anim.optics = optics;
      root.children.slice().forEach(c => { if (c.userData.optic) optics.add(c); });
      if (withHands && made.under && !made.noAlt) { const g = k.fore({ y: made.under[1] - 0.062, z: made.under[2], rake: 0, hide: true, p: made.underPump ? anim.pump : null }); anim.vgrip = g; } // 수직 손잡이를 달면 그것을 쥔다
      bake(root, anim); anim.holdHand = anim.leftHand || null; if (anim.grabHand && anim.grabHand.userData.carry) anim.grabHand.userData.carry.visible = false;
      anim.base = ['slide', 'bolt', 'pump', 'magPivot', 'warhead', 'drum', 'hinge'].filter(n => anim[n]).map(n => ({ o: anim[n], p: anim[n].position.clone(), r: anim[n].rotation.clone() })); // 움직이는 부품의 제자리
      if (anim.vgrip) anim.vgrip.visible = false;
      return { root, anim, defaultOptic: optics, ...made };
    }
    // 바꿔 다는 개머리판 두 가지. 원래 개머리판이 붙어 있던 자리(기관부 뒤)에서 시작한다
    function stocks(root, anim) {
      let z = 0.045, y = 0.018, S = 0.72; if (anim.stock) { const o = new THREE.Box3().setFromObject(anim.stock); z = o.min.z + 0.004; y = o.max.y - 0.006; S = 1; }
      const make = draw => { const g = new THREE.Group(), k = kit(g, {}, false, 0); draw((pts, th, mat, bevel = 0.006) => k.prof(pts.map(([a, b]) => [a, b]), th, mat, bevel), k); g.position.set(0, y, z); g.scale.setScalar(S); g.visible = false; root.add(g); return g; };
      return {
        tacstock: make((prof, k) => { k.cyl(0.0125, 0.0125, 0.150, 14, MAT.steelDark, 0, -0.026, 0.060); k.cyl(0.0190, 0.0190, 0.012, 14, MAT.steelBrsh, 0, -0.026, 0.004); prof([[0.066, -0.002], [0.176, 0], [0.188, -0.012], [0.190, -0.122], [0.168, -0.128], [0.122, -0.052], [0.066, -0.048]], 0.036, MAT.carbon); prof([[0.186, 0], [0.202, -0.006], [0.204, -0.122], [0.186, -0.126]], 0.040, MAT.gripRub, 0.005); }),
        heavystock: make((prof, k) => { prof([[-0.008, -0.006], [0.226, 0], [0.240, -0.012], [0.242, -0.128], [0.216, -0.134], [0.126, -0.066], [-0.008, -0.050]], 0.044, MAT.tan, 0.007); prof([[0.060, 0.018], [0.200, 0.018], [0.206, -0.004], [0.052, -0.008]], 0.038, MAT.gripRub, 0.006); prof([[0.238, 0.002], [0.258, -0.004], [0.260, -0.128], [0.238, -0.132]], 0.048, MAT.steelDark, 0.005); })
      };
    }
    return { build, stocks };
  }
  window.ApexGuns = { createGuns, reload, rest, HOLD, HIP, paint, glow };
})();
