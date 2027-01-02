/* =========================================================================
   HANDS — 1인칭 손과 팔
   - 손은 "손잡이"를 기준으로 만든다. 손잡이의 굵기(a: 옆, b: 앞뒤 반지름)를 주면 손가락 마디가
     그 둘레를 따라 감기므로, 총마다 손잡이만 정하면 손 모양이 저절로 맞는다.
   - 손잡이 좌표(오른손): 손잡이 축 = Y(검지 쪽이 +), 앞 = -Z, 손바닥 = +X, 손목 = +Z. 왼손은 X 를 뒤집는다.
   - 팔꿈치는 카메라에 붙어 있다. 총이나 손이 움직이면 poseArms 가 손목과 팔꿈치를 이어 준다.
   ========================================================================= */
(() => {
  'use strict';
  const V = (x, y, z) => new THREE.Vector3(x, y, z), ARM = 0.30;
  const ELBOW = { 1: V(0.25, -0.44, 0.16), '-1': V(-0.30, -0.44, 0.06) }; // 카메라 기준 팔꿈치 위치 (오른팔, 왼팔)
  const pw = (v, n) => Math.sign(v) * Math.pow(Math.abs(v), 2 / n);

  /* 여러 도형을 재질 하나의 메시로 합친다 */
  function merge(list) {
    const pos = [], nor = [], uv = [], idx = [];
    list.forEach(g => {
      const b = pos.length / 3, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
      for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(b + g.index.getX(i)); else for (let i = 0; i < P.count; i++) idx.push(b + i);
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
  }

  /* 길을 따라 단면을 이어 붙인 통. rings: { p: 중심, w: 폭 방향 반지름, t: 두께 방향 반지름 }[]
     side: 폭 방향의 기준 벡터, n: 단면의 각진 정도(2 = 타원, 4 = 둥근 사각형) */
  function loft(rings, side, { seg = 12, n = 2, cap0 = true, cap1 = true } = {}) {
    const pos = [], uv = [], idx = [], R = rings.slice();
    const dome = (r, q, out) => [0.38, 0.72, 0.95].map(k => { const c = Math.sqrt(1 - k * k), d = r.p.clone().sub(q.p).normalize(); return { p: r.p.clone().addScaledVector(d, Math.min(r.w, r.t) * k), w: r.w * c, t: r.t * c, s: r.s }; }).sort(() => (out ? 0 : 0));
    if (cap1) R.push(...dome(rings[rings.length - 1], rings[rings.length - 2], true));
    if (cap0) R.unshift(...dome(rings[0], rings[1], false).reverse());
    R.forEach((r, i) => {
      const d = R[Math.min(R.length - 1, i + 1)].p.clone().sub(R[Math.max(0, i - 1)].p).normalize(), s = (r.s || side).clone(); s.addScaledVector(d, -s.dot(d)).normalize(); const u = d.clone().cross(s);
      for (let j = 0; j < seg; j++) { const a = j / seg * Math.PI * 2, c = pw(Math.cos(a), n) * r.w, q = pw(Math.sin(a), n) * r.t; pos.push(r.p.x + s.x * c + u.x * q, r.p.y + s.y * c + u.y * q, r.p.z + s.z * c + u.z * q); uv.push(j / seg, i / R.length); }
    });
    for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + (j + 1) % seg, c = a + seg, d = b + seg; idx.push(a, b, c, b, d, c); }
    [[0, 1], [R.length - 1, 0]].forEach(([i, flip]) => { const r = R[i], m = pos.length / 3; pos.push(r.p.x, r.p.y, r.p.z); uv.push(0.5, 0.5); for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + (j + 1) % seg; flip ? idx.push(m, b, a) : idx.push(m, a, b); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  // 마디를 지나는 손가락. 마디에서 조금 굵어진다
  function digit(joints, radii, side) {
    const pts = [], rr = []; joints.forEach((p, i) => { if (i) { const q = joints[i - 1]; [0.3, 0.7].forEach(k => { pts.push(q.clone().lerp(p, k)); rr.push((radii[i - 1] + (radii[i] - radii[i - 1]) * k) * 0.95); }); } pts.push(p); rr.push(radii[i]); });
    const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), N = (pts.length - 1) * 2, rings = [];
    for (let i = 0; i <= N; i++) { const k = i / N, f = k * (pts.length - 1), a = Math.floor(f), b = Math.min(pts.length - 1, a + 1), r = rr[a] + (rr[b] - rr[a]) * (f - a); rings.push({ p: c.getPoint(k), w: r, t: r * 0.94 }); }
    return loft(rings, side, { seg: 10 });
  }

  /* 손 하나의 도형. g: { a, b, n, th0, index: 'trigger'|'wrap'|'along', trig: [x,y,z], thumb: 'over'|'fwd'|'up', wrist: [x,y,z], size } */
  function shape(g) {
    const S = g.size || 1, a = g.a / S, b = g.b / S, n = g.n || 3, T = { glove: [], trim: [], plate: [], wrap: [] };
    const at = (th, o, y) => V(pw(Math.cos(th), n) * (a + o), y, -pw(Math.sin(th), n) * (b + o));
    const walk = (th, len, o, dir = 1) => { let p = at(th, o, 0), q = p, d = 0; while (d < len) { th += dir * 0.02; q = at(th, o, 0); d += q.distanceTo(p); p = q; } return th; };
    const th0 = g.th0 === undefined ? -0.15 : g.th0, Y = [0.0295, 0.0098, -0.0098, -0.0280], LEN = [[0.040, 0.025, 0.019], [0.043, 0.028, 0.021], [0.040, 0.026, 0.020], [0.032, 0.020, 0.018]], FR = [0.0100, 0.0104, 0.0100, 0.0088];
    const back = V(pw(Math.cos(th0), n), 0, -pw(Math.sin(th0), n)), K = Y.map((y, i) => at(th0, 0.0155, y).add(V(0, 0, [0.000, -0.002, 0.000, 0.005][i])));
    const fingers = [];
    for (let i = 0; i < 4; i++) {
      const r = FR[i], y = Y[i]; let J;
      if (!i && g.index === 'trigger') { const t = V(...(g.trig || [0, 0.034, -(b * S) - 0.030])).multiplyScalar(1 / S), m = K[0].clone().lerp(t, 0.5); J = [K[0], V(Math.max(a, t.x) + 0.017, m.y + 0.004, K[0].z + (t.z - K[0].z) * 0.62), V(t.x + 0.015, t.y + 0.002, t.z - 0.004), V(t.x - 0.004, t.y, t.z - 0.003)]; }
      else if (!i && g.index === 'along') J = [K[0], K[0].clone().add(V(0.002, 0.008, -0.040)), K[0].clone().add(V(-0.001, 0.011, -0.064)), K[0].clone().add(V(-0.005, 0.011, -0.083))];
      else { const A = [th0]; LEN[i].forEach((l, k) => A.push(walk(A[k], l, r + 0.002))); J = [K[i], at(A[1], r + 0.0045, y), at(A[2], r + 0.002, y * 0.98), at(A[3], r - 0.0005, y * 0.96)]; }
      fingers.push(J); T.glove.push(digit(J, [r * 1.16, r * 1.08, r * 0.98, r * 0.86], V(0, 1, 0)));
    }
    // 손바닥: 손가락 뿌리에서 손목까지
    const wd = V(...(g.wrist || [-0.06, -0.14, 1])).normalize(), kc = at(th0, 0.0125, 0.001), W = kc.clone().addScaledVector(wd, 0.088), up = V(0, 1, 0), tilt = up.clone().addScaledVector(wd, -up.dot(wd)).normalize();
    const mid = k => kc.clone().lerp(W, k).addScaledVector(back, 0.005 * Math.sin(k * Math.PI));
    T.glove.push(loft([{ p: kc.clone().addScaledVector(wd, -0.006), w: 0.036, t: 0.0115, s: up }, { p: mid(0.14), w: 0.0395, t: 0.0150, s: up }, { p: mid(0.38), w: 0.0395, t: 0.0175, s: up }, { p: mid(0.66), w: 0.0345, t: 0.0185, s: tilt }, { p: mid(0.88), w: 0.0280, t: 0.0190, s: tilt }, { p: W.clone().addScaledVector(wd, 0.002), w: 0.0255, t: 0.0205, s: tilt }], up, { seg: 16, n: 2.6 }));
    // 엄지: 두툼한 뿌리에서 시작한다
    const root = mid(0.62).addScaledVector(up, 0.018); let Th;
    if (g.thumb === 'fwd') Th = [root, V(a + 0.011, 0.040, b * 0.25), V(a + 0.010, 0.049, -b * 0.55 - 0.006), V(a + 0.006, 0.051, -b - 0.022)];
    else { const s = g.thumb === 'up' ? -1.05 : -1.25, A1 = walk(s, 0.020, 0.012, -1), A2 = walk(A1, 0.030, 0.011, -1), A3 = walk(A2, 0.024, 0.010, -1), y = g.thumbY === undefined ? 0.034 : g.thumbY; Th = [root, at(A1, 0.0135, y * 0.9), at(A2, 0.0115, y + 0.003), at(A3, 0.0095, y + (g.thumbRise === undefined ? 0.004 : g.thumbRise))]; }
    T.glove.push(digit(Th, [0.0175, 0.0140, 0.0118, 0.0098], V(0, 1, 0)));
    T.glove.push(loft([{ p: root.clone().lerp(Th[1], 0.25).addScaledVector(up, -0.004), w: 0.017, t: 0.012 }, { p: K[0].clone().lerp(Th[1], 0.5).addScaledVector(up, -0.006), w: 0.015, t: 0.009 }, { p: K[0].clone().addScaledVector(up, -0.006), w: 0.012, t: 0.009 }], up, { seg: 10 })); // 엄지와 검지 사이의 살
    if (g.web) T.glove.push(loft([[0.034, 0.0130, 0.0070, 0.004], [0.022, 0.0175, 0.0105, 0.006], [0.000, 0.0195, 0.0120, 0.008], [-0.022, 0.0185, 0.0115, 0.008], [-0.038, 0.0140, 0.0080, 0.006]].map(([y, w, t, o]) => ({ p: V(0.005, y, b + o), w, t })), V(1, 0, 0), { seg: 14, n: 2.4 })); // 권총 손잡이 뒤를 감싸는 손바닥 살
    // 서양 기사: 손등과 마디의 강철판
    const plateAt = (k, w, t) => ({ p: mid(k).addScaledVector(back, 0.0115), w, t, s: k > 0.6 ? tilt : up });
    T.plate.push(loft([plateAt(0.06, 0.036, 0.0095), plateAt(0.30, 0.0385, 0.0120), plateAt(0.55, 0.036, 0.0125), plateAt(0.78, 0.031, 0.0120)], up, { seg: 14, n: 3.4 }));
    fingers.forEach((J, i) => { if (!i && g.index === 'trigger') return; const d = J[1].clone().sub(J[0]), m = J[0].clone().addScaledVector(d, 0.52), o = V(m.x, 0, m.z).normalize(), r = FR[i]; T.plate.push(loft([0.26, 0.5, 0.8].map(k => ({ p: J[0].clone().addScaledVector(d, k).addScaledVector(o, r * 0.42), w: r * 1.0, t: r * 0.82 })), up, { seg: 10, n: 3 })); });
    // 동양 검객: 손바닥을 감은 천
    [0.44, 0.58, 0.72].forEach((k, i) => T.wrap.push(loft([-0.065, 0.065].map(d => ({ p: mid(k + d), w: [0.0415, 0.0388, 0.0350][i], t: [0.0198, 0.0205, 0.0206][i], s: up.clone().addScaledVector(wd, (i - 1) * 0.14) })), up, { seg: 16, n: 2.6, cap0: false, cap1: false })));
    const M = new THREE.Matrix4().makeScale(S, S, S), out = {}; Object.keys(T).forEach(k => { if (T[k].length) out[k] = merge(T[k]).applyMatrix4(M); }); out.wrist = W.multiplyScalar(S); return out;
  }
  // 소매: 손목(원점)에서 +Z 로 ARM 만큼
  let armGeo = null;
  const arm = () => armGeo || (armGeo = {
    sleeve: loft([[0.016, 0.0290], [0.05, 0.0350], [0.11, 0.0415], [0.15, 0.0450], [0.158, 0.0480], [0.168, 0.0455], [0.20, 0.0480], [0.208, 0.0505], [0.218, 0.0480], [ARM, 0.0510]].map(([z, r]) => ({ p: V(0, 0, z), w: r, t: r * 0.92 })), V(1, 0, 0), { seg: 16, cap0: false, cap1: false }),
    trim: merge([loft([[-0.006, 0.0285], [0.006, 0.0325], [0.030, 0.0345], [0.040, 0.0330]].map(([z, r]) => ({ p: V(0, 0, z), w: r, t: r * 0.92 })), V(1, 0, 0), { seg: 16, n: 2.3, cap0: false, cap1: false })]),
    plate: merge([loft([[0.034, 0.0385], [0.046, 0.0430], [0.090, 0.0475], [0.128, 0.0520], [0.134, 0.0490]].map(([z, r]) => ({ p: V(0, 0, z), w: r, t: r * 0.92 })), V(1, 0, 0), { seg: 12, n: 2.8, cap0: false, cap1: false }), ...[0.052, 0.112].map(z => loft([z, z + 0.014].map(q => ({ p: V(0, 0, q), w: 0.0455 + (q - 0.05) * 0.06, t: 0.0425 + (q - 0.05) * 0.06 })), V(1, 0, 0), { seg: 12, n: 2.8, cap0: false, cap1: false }))]),
    wrap: merge([0.044, 0.062, 0.080, 0.098].map((z, i) => loft([z, z + 0.015].map(q => ({ p: V(0, 0, q), w: 0.0360 + i * 0.0018, t: 0.0335 + i * 0.0018, s: V(1, 0, i % 2 ? 0.16 : -0.10) })), V(1, 0, 0), { seg: 16, cap0: false, cap1: false })))
  });
  const flip = g => { const q = g.clone(); ['position', 'normal'].forEach(k => { const A = q.attributes[k]; for (let i = 0; i < A.count; i++) A.setX(i, -A.getX(i)); }); const I = q.index; for (let i = 0; i < I.count; i += 3) { const t = I.getX(i); I.setX(i, I.getX(i + 1)); I.setX(i + 1, t); } return q; };

  /* ------------------------------ 베는 동작 ------------------------------
     p: 손의 위치(카메라 기준), tip: 칼끝이 향하는 쪽, edge: 날이 향하는 쪽(베는 방향). 칼날이 늘 움직이는 방향을 앞장서게 잡았다.
     stab: 당겼다가 앞으로 곧게 찌른다, fore: 오른쪽 위에서 왼쪽 아래로 벤다. 팔뚝은 poseArms 가 손목이 꺾이지 않는 쪽으로 돌린다 */
  const SWING = {
    knife: [0.19, -0.185, -0.45, -0.34, 0.80, -0.50, 0.06, -0.50, -0.86], sword: [0.27, -0.27, -0.46, -0.20, 0.52, -0.83, -0.10, -0.85, -0.50],
    stab: [[0.20, 0.23, -0.19, -0.34, -0.20, 0.44, -0.88, -0.60, 0.62, 0.40], [0.34, 0.09, -0.155, -0.60, -0.12, 0.30, -0.95, -0.70, 0.66, 0.30], [0.50, 0.085, -0.150, -0.62, -0.12, 0.29, -0.95, -0.70, 0.66, 0.30], [0.74, 0.17, -0.180, -0.47, -0.26, 0.62, -0.74, -0.30, 0.10, -0.50]],
    fore: [[0.18, 0.25, -0.06, -0.43, 0.30, 0.90, -0.30, -0.55, 0.25, -0.80], [0.36, 0.08, -0.09, -0.52, -0.16, 0.66, -0.74, -0.88, -0.36, -0.20], [0.52, -0.09, -0.15, -0.48, -0.66, 0.36, -0.66, -0.62, -0.62, 0.30], [0.66, -0.11, -0.19, -0.46, -0.68, 0.34, -0.64, -0.55, -0.70, 0.30]]
  };
  const X0 = V(0, 0, 0), Y0 = V(0, 0, 0), Z0 = V(0, 0, 0), B = new THREE.Matrix4(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion();
  // k: 자세 9칸, axis: 'y' 칼끝이 +Y 인 칼 / '-z' 칼끝이 -Z 인 검, m: -1 이면 왼손
  function aim(k, axis, m, out) { const T = V(k[3] * m, k[4], k[5]).normalize(), E = V(k[6] * m, k[7], k[8]); E.addScaledVector(T, -E.dot(T)).normalize(); X0.crossVectors(E, T); if (axis === 'y') { Y0.copy(T); Z0.copy(E).negate(); } else { Z0.copy(T).negate(); Y0.copy(E).negate(); } return out.setFromRotationMatrix(B.makeBasis(X0, Y0, Z0)); }
  // u: 0~1 진행도. 0 이거나 1 이면 쉬는 자세. origin: 부모 그룹이 놓인 자리(카메라 기준)
  function swing(obj, u, move, { rest = 'knife', axis = 'y', mirror = 1, origin = null } = {}) {
    const R = SWING[rest], drop = rest === 'sword' ? -0.05 : 0, K = [[0, ...R], ...SWING[move].map(q => q.map((v, n) => n === 2 ? v + drop : v)), [1, ...R]]; let i = 0; while (i < K.length - 2 && u > K[i + 1][0]) i++;
    const a = K[i], b = K[i + 1]; let k = Math.max(0, Math.min(1, (u - a[0]) / (b[0] - a[0]))); k = i === 0 ? 1 - (1 - k) * (1 - k) : i === 1 ? k * k : i === 2 ? 1 - (1 - k) * (1 - k) : k * k * (3 - 2 * k);
    obj.position.set((a[1] + (b[1] - a[1]) * k) * mirror, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k); if (origin) obj.position.sub(origin);
    obj.quaternion.copy(aim(a.slice(1), axis, mirror, q0)).slerp(aim(b.slice(1), axis, mirror, q1), k); return i === 1 || i === 2;
  }

  function createHands(MAT) {
    const dress = { plate: [], wrap: [] }, mats = { glove: MAT.glove, trim: MAT.gloveTrim, sleeve: MAT.sleeve, plate: MAT.plate, wrap: MAT.gloveTrim }; let kind = 'plate';
    const put = (parent, geo, k) => { const m = new THREE.Mesh(geo, mats[k]); if (dress[k]) { dress[k].push(m); m.visible = k === kind; } parent.add(m); return m; };
    // side: 1 오른손, -1 왼손. at·rot: 손잡이 가운데의 위치와 기울기(부모 기준)
    function hand(parent, side, grip) {
      const h = new THREE.Group(), s = shape(grip), fix = g => (side < 0 ? flip(g) : g); h.position.set(...(grip.at || [0, 0, 0])); if (grip.rot) h.rotation.set(...grip.rot); if (grip.quat) h.quaternion.copy(grip.quat);
      ['glove', 'plate', 'wrap'].forEach(k => s[k] && put(h, fix(s[k]), k));
      const f = new THREE.Group(), A = arm(); f.position.copy(s.wrist); f.position.x *= side; ['sleeve', 'trim', 'plate', 'wrap'].forEach(k => put(f, A[k], k)); h.add(f);
      h.userData.sleeve = f.children[0]; h.userData.arm = f; h.userData.side = side; h.userData.elbow = grip.elbow ? V(...grip.elbow) : null; h.userData.flex = grip.flex; h.userData.wrist = V(...(grip.wrist || [-0.06, -0.14, 1])).normalize(); h.userData.wrist.x *= side; parent.add(h); return h;
    }
    // 손목에서 팔꿈치까지 팔을 잇는다. pivot: 카메라에 붙은 기준 그룹
    const inv = new THREE.Matrix4(), rel = new THREE.Matrix4(), e = V(0, 0, 0), ax = V(0, 0, 0), zAxis = V(0, 0, 1);
    function poseArms(root, pivot) {
      root.updateWorldMatrix(true, true); inv.copy(pivot.matrixWorld);
      root.traverseVisible(h => { const f = h.userData.arm; if (!f) return; rel.copy(h.matrixWorld).invert().multiply(inv); e.copy(h.userData.elbow || ELBOW[h.userData.side]).applyMatrix4(rel).sub(f.position); let d = e.length() || 1; e.multiplyScalar(1 / d);
        if (h.userData.flex) { const w = h.userData.wrist, t = w.angleTo(e); if (t > h.userData.flex) { ax.crossVectors(w, e).normalize(); e.copy(w).applyAxisAngle(ax, h.userData.flex); d = Math.max(d, 0.75); } } // 휘두르는 무기: 손목은 flex(라디안)까지만 꺾이고 나머지는 팔뚝이 따라간다
        f.quaternion.setFromUnitVectors(zAxis, e); h.userData.sleeve.scale.z = Math.max(1, d / ARM); });
    }
    function setDress(k) { kind = k; Object.entries(dress).forEach(([n, l]) => l.forEach(m => { m.visible = n === k; })); }
    return { hand, poseArms, setDress };
  }

  window.ApexHands = { createHands, swing, shape, loft, merge, flip, arm, ELBOW, ARM };
})();
