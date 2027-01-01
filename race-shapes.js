/* =========================================================================
   RACE SHAPES — 둥근 도형과 막대 (차와 황무지 구조물이 함께 쓴다)
   - round: 모서리가 둥근 상자. 위로 갈수록 좁아지게 할 수 있다
   - loft: 앞뒤로 단면을 이어 만든 매끈한 덩어리 (차체, 지붕). 자리마다 색을 다르게 칠할 수 있다
   - lathe / dome / cyl: 돌려 만든 도형
   ========================================================================= */
(() => {
  'use strict';
  const _c = new THREE.Color(), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // w, h, l: 크기. r: 모서리 반지름. o.tx, o.tz: 윗면의 비율, o.dz: 윗면을 앞뒤로 민 거리
  function round(w, h, l, r = 0.08, o = {}) {
    r = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, l / 2 - 0.001); const n = o.seg || 3, g = new THREE.BoxGeometry(1, 1, 1, n * 2 + 1, n * 2 + 1, n * 2 + 1), P = g.attributes.position, N = g.attributes.normal, H = [w / 2, h / 2, l / 2], tx = o.tx === undefined ? 1 : o.tx, tz = o.tz === undefined ? 1 : o.tz, dz = o.dz || 0, q = [0, 0, 0], v = [0, 0, 0];
    const spread = (t, half) => { const i = Math.round((t + 0.5) * (n * 2 + 1)); return i <= n ? -half + r * (i / n) : half - r * ((n * 2 + 1 - i) / n); }; // 칸을 모서리 쪽에 몰아 준다
    for (let i = 0; i < P.count; i++) {
      [P.getX(i), P.getY(i), P.getZ(i)].forEach((t, a) => { v[a] = spread(t, H[a]); q[a] = clamp(v[a], r - H[a], H[a] - r); });
      let nx = v[0] - q[0], ny = v[1] - q[1], nz = v[2] - q[2]; const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L; let x = q[0] + nx * r, y = q[1] + ny * r, z = q[2] + nz * r;
      const k = y / h + 0.5, sx = 1 + (tx - 1) * k, sz = 1 + (tz - 1) * k, ax = (tx - 1) / h, az = (tz - 1) / h; const mx = nx / sx, mz = nz / sz; ny -= mx * x * ax + mz * (z * az + dz / h); x *= sx; z = z * sz + dz * k;
      const M = Math.hypot(mx, ny, mz) || 1; P.setXYZ(i, x, y, z); N.setXYZ(i, mx / M, ny / M, mz / M);
    }
    return g;
  }
  /* S: [z, 아래 y, 위 y, 아래 반폭, 위 반폭] 목록(뒤에서 앞으로). color(z, t, u, ny): 자리의 색. t 는 높이(0~1), u 는 좌우(-1~1)
     cuts: 색이 바뀌는 z. 그 자리에서 면을 나눠 경계가 반듯해진다 */
  function loft(S, color, { cuts = [], seg = 26, ring = 44, pow = 4.5, cap = 0.14, ease = 3 } = {}) {
    const z0 = S[0][0], z1 = S[S.length - 1][0], K = 80, tab = []; for (let i = 0; i <= K; i++) { const z = z0 + (z1 - z0) * i / K; let j = 0; while (j < S.length - 2 && S[j + 1][0] < z) j++; const a = S[j], b = S[j + 1], t = clamp((z - a[0]) / (b[0] - a[0]), 0, 1); tab.push([1, 2, 3, 4].map(k => a[k] + (b[k] - a[k]) * t)); }
    for (let p = 0; p < ease; p++) { const c = tab.map(v => v.slice()); for (let i = 1; i < K; i++) for (let k = 0; k < 4; k++) { const n = Math.min(2, i, K - i); let s = 0; for (let q = -n; q <= n; q++) s += c[i + q][k]; tab[i][k] = s / (n * 2 + 1); } }
    const at = z => { const f = clamp((z - z0) / (z1 - z0), 0, 1) * K, i = Math.min(K - 1, Math.floor(f)); return tab[i].map((v, k) => v + (tab[i + 1][k] - v) * (f - i)); };
    const zs = []; for (let i = 0; i <= seg; i++) zs.push(z0 + (z1 - z0) * i / seg); cuts.forEach(c => { if (c > z0 && c < z1) { const i = zs.reduce((m, z, k) => (Math.abs(z - c) < Math.abs(zs[m] - c) ? k : m), 1); zs[clamp(i, 1, seg - 1)] = c; } }); zs.sort((a, b) => a - b);
    const rows = []; for (let k = 4; k > 0; k--) { const a = k / 4 * Math.PI / 2; rows.push([z0 - cap * Math.sin(a), cap * (1 - Math.cos(a)), z0]); } zs.forEach(z => rows.push([z, 0, z])); for (let k = 1; k <= 4; k++) { const a = k / 4 * Math.PI / 2; rows.push([z1 + cap * Math.sin(a), cap * (1 - Math.cos(a)), z1]); }
    const pos = [], meta = [], idx = [], e = 2 / pow;
    rows.forEach(([z, inset, zr]) => { const [y0, y1, w0, w1] = at(zr), m = (y0 + y1) / 2, hh = Math.max(0.01, (y1 - y0) / 2 - inset); for (let i = 0; i < ring; i++) { const a = i / ring * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), cx = Math.sign(c) * Math.pow(Math.abs(c), e), cy = Math.sign(s) * Math.pow(Math.abs(s), e), t = (cy + 1) / 2; pos.push(cx * Math.max(0.01, w0 + (w1 - w0) * t - inset), m + cy * hh, z); meta.push([zr, t, cx]); } });
    const R = rows.length; for (let j = 0; j < R - 1; j++) for (let i = 0; i < ring; i++) { const a = j * ring + i, b = j * ring + (i + 1) % ring, c = a + ring, d = b + ring; idx.push(a, b, c, b, d, c); }
    // 앞뒤 끝은 같은 높이의 좌우 점을 가로로 이어 막는다. 앞유리처럼 높이로 나뉘는 색이 반듯하게 나온다
    [[0, 1], [R - 1, 0]].forEach(([j, flip]) => { const q = ring / 4, o = j * ring; for (let i = -q; i < q; i++) { const a = o + (i + ring) % ring, b = o + (i + 1 + ring) % ring, c = o + ring / 2 - i, d = o + ring / 2 - i - 1; idx.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c])); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const f = g.toNonIndexed(), col = []; g.dispose();
    for (let i = 0; i < idx.length; i += 6) { let z = 0, t = 0, u = 0; for (let k = 0; k < 6; k++) { const m = meta[idx[i + k]]; z += m[0] / 6; t += m[1] / 6; u += m[2] / 6; } const y = f.attributes.normal.getY(i); _c.setHex(typeof color === 'function' ? color(z, t, u, y) : color).convertSRGBToLinear(); for (let k = 0; k < 6; k++) col.push(_c.r, _c.g, _c.b); }
    f.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return f;
  }
  const lathe = (pts, seg = 20) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  const cyl = (r0, r1, h, seg = 14) => new THREE.CylinderGeometry(r0, r1, h, seg), ball = (r, seg = 16) => new THREE.SphereGeometry(r, seg, Math.max(6, seg * 0.7 | 0));
  // 옆으로 눕힌 바퀴(축 = X). 타이어 어깨가 둥글다
  const tire = (r, w) => lathe([[r * 0.62, -w / 2], [r * 0.86, -w / 2], [r * 0.97, -w * 0.38], [r, -w * 0.18], [r, w * 0.18], [r * 0.97, w * 0.38], [r * 0.86, w / 2], [r * 0.62, w / 2]], 26).rotateZ(-Math.PI / 2);
  // 두 점을 잇는 막대. { geo, at }: 도형과 놓을 자리
  function rod(a, b, r, seg = 7) {
    const v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = v.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.multiplyScalar(1 / L));
    return { geo: cyl(r, r, L, seg).applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q)), at: a.map((n, i) => (n + b[i]) / 2) };
  }
  window.ApexRaceShapes = { round, loft, lathe, cyl, ball, tire, rod };
})();
