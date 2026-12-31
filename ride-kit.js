/* =========================================================================
   RIDE KIT — 차량 사격 스테이지(ride-*.js)가 함께 쓰는 부품
   - MeshBuilder: 상자·원기둥을 색만 다른 메시 하나로 합친다. 도시 한 구획이나 차 한 대가 그리기 명령 1회로 끝난다.
   - createFX: 미리 만들어 두고 돌려 쓰는 연기·불꽃·예광탄·충격파. 전투 중에는 새로 만들지 않아 끊기지 않는다.
   ========================================================================= */
(() => {
  'use strict';
  const FACES = [ // 법선, 네 꼭짓점(±1), UV 에 쓸 축
    [[1, 0, 0], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], 2, 1], [[-1, 0, 0], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], 2, 1],
    [[0, 1, 0], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], 0, 2], [[0, -1, 0], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], 0, 2],
    [[0, 0, 1], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], 0, 1], [[0, 0, -1], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], 0, 1]
  ];
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _n = new THREE.Matrix3(), _v = new THREE.Vector3(), _c = new THREE.Color();

  class MeshBuilder {
    constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = []; this.base = null; }
    // 이후에 더하는 조각을 모두 이 변환 안에 놓는다 (건물 하나를 길가에 세울 때)
    at(x, y, z, rotY = 0) { this.base = new THREE.Matrix4().makeRotationY(rotY).setPosition(x, y, z); return this; }
    _matrix(p, r) { _m.compose(_p.set(p[0], p[1], p[2]), _q.setFromEuler(_e.set(r[0], r[1], r[2])), _s); if (this.base) _m.premultiply(this.base); _n.getNormalMatrix(_m); }
    // size: 전체 크기, shade: 아래쪽을 어둡게 하는 정도
    box(p, size, hex, r = [0, 0, 0], shade = 0) {
      this._matrix(p, r); _c.setHex(hex).convertSRGBToLinear(); const h = size.map(v => v / 2);
      for (const [n, vs, ua, va] of FACES) {
        const b = this.pos.length / 3; _v.set(n[0], n[1], n[2]).applyMatrix3(_n).normalize(); const nx = _v.x, ny = _v.y, nz = _v.z;
        for (const q of vs) {
          _v.set(q[0] * h[0], q[1] * h[1], q[2] * h[2]).applyMatrix4(_m); this.pos.push(_v.x, _v.y, _v.z); this.nor.push(nx, ny, nz);
          this.uv.push(q[ua] * h[ua] / 4 + p[ua] / 4, q[va] * h[va] / 4 + p[va] / 4); const k = q[1] < 0 ? 1 - shade : 1; this.col.push(_c.r * k, _c.g * k, _c.b * k);
        }
        this.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
      return this;
    }
    geo(g, hex, p = [0, 0, 0], r = [0, 0, 0]) {
      this._matrix(p, r); _c.setHex(hex).convertSRGBToLinear(); const b = this.pos.length / 3, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color; // 색이 이미 칠해진 도형은 그 색을 쓴다
      for (let i = 0; i < P.count; i++) {
        _v.fromBufferAttribute(P, i).applyMatrix4(_m); this.pos.push(_v.x, _v.y, _v.z); _v.fromBufferAttribute(N, i).applyMatrix3(_n).normalize(); this.nor.push(_v.x, _v.y, _v.z);
        this.uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); if (C) this.col.push(C.getX(i), C.getY(i), C.getZ(i)); else this.col.push(_c.r, _c.g, _c.b);
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) this.idx.push(b + g.index.getX(i)); else for (let i = 0; i < P.count; i++) this.idx.push(b + i);
      g.dispose(); return this;
    }
    // 축이 Z 인 원기둥 (총열·바퀴처럼 눕힌 것이 많다). r0: +Z 쪽 반지름
    tube(p, r0, r1, len, hex, seg = 12, rot = [0, 0, 0]) { const g = new THREE.CylinderGeometry(r0, r1, len, seg); g.rotateX(Math.PI / 2); return this.geo(g, hex, p, rot); }
    // 모서리가 깨진 돌덩이
    rock(p, r, hex, rnd) {
      const g = new THREE.IcosahedronGeometry(r, 0), P = g.attributes.position, seen = {};
      for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map(v => v.toFixed(2)).join(), f = seen[k] = seen[k] || 0.65 + rnd() * 0.6; P.setXYZ(i, P.getX(i) * f, P.getY(i) * f * 0.75, P.getZ(i) * f); }
      g.computeVertexNormals(); return this.geo(g, hex, p, [0, rnd() * 6, 0]);
    }
    build() {
      const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
      f('position', this.pos, 3); f('normal', this.nor, 3); f('uv', this.uv, 2); f('color', this.col, 3); g.setIndex(this.idx); g.computeBoundingSphere(); return g;
    }
    mesh(mat, cast = true) { const m = new THREE.Mesh(this.build(), mat); m.castShadow = cast; m.receiveShadow = true; return m; }
  }

  const mats = {};
  // 차·총처럼 매끈한 것과 빛나는 부분에 쓰는 공용 재질
  const paint = () => (mats.paint = mats.paint || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.25 }));
  const glowMat = (hex, k = 1) => { const c = new THREE.Color(hex).convertSRGBToLinear().multiplyScalar(k); return new THREE.MeshBasicMaterial({ color: c }); };
  function rng(seed) { let s = seed % 2147483647 || 1; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

  /* ------------------------------ 이펙트 ------------------------------ */
  // soft: 잉크 선 없는 부드러운 뭉게구름 (레이싱 스테이지)
  function createFX(scene, { soft = false } = {}) {
    const group = new THREE.Group(); scene.add(group);
    // 만화풍 뭉게구름: 경계가 딱 떨어지고 가장자리에 잉크 선이 있다. glow 는 테두리 없이 더해지는 빛
    function cloud(max, glow) {
      const g = new THREE.BufferGeometry(), A = {}; [['position', 3], ['aColor', 3], ['aData', 3]].forEach(([n, s]) => { A[n] = new THREE.BufferAttribute(new Float32Array(max * s), s); A[n].setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, A[n]); });
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uH: { value: 800 } },
        vertexShader: 'attribute vec3 aColor; attribute vec3 aData; varying vec3 vC; varying vec2 vD; uniform float uH; void main(){ vC=aColor; vD=aData.yz; vec4 p=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*p; gl_PointSize=min(480.0, aData.x*projectionMatrix[1][1]*uH/max(0.1,-p.z)); }',
        fragmentShader: glow
          ? 'varying vec3 vC; varying vec2 vD; void main(){ float r=length(gl_PointCoord-0.5)*2.0; float a=1.0-smoothstep(0.25,1.0,r); gl_FragColor=vec4(vC*a*vD.x,a*vD.x); }'
          : soft ? 'varying vec3 vC; varying vec2 vD; void main(){ vec2 q=gl_PointCoord-0.5; float r=length(q)*2.0; float a=1.0-smoothstep(0.35,1.0,r); float lit=0.86+0.14*smoothstep(-0.4,0.4,q.x*0.4-q.y); gl_FragColor=vec4(vC*lit,a*vD.x); }'
          : 'varying vec3 vC; varying vec2 vD; void main(){ vec2 q=gl_PointCoord-0.5; float n=atan(q.y,q.x); float r=length(q)*2.0; float e=0.86+0.07*sin(n*5.0+vD.y*20.0)+0.05*sin(n*9.0-vD.y*31.0); if(r>e) discard; float ink=smoothstep(e-0.15,e-0.09,r); float lit=q.x*0.5-q.y>0.02?1.0:0.72; gl_FragColor=vec4(vC*lit*(1.0-ink*0.75),vD.x); }'
      });
      const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = glow ? 6 : 5; group.add(pts);
      const list = []; const free = Array.from({ length: max }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), c: new THREE.Color(), c1: null }));
      return { A, g, mat, list, free, max };
    }
    const smoke = cloud(560, false), glow = cloud(560, true), _col = new THREE.Color();
    // o: size0,size1, life, color, color1(끝 색), a(불투명도), grav, drag
    function emit(sys, p, v, o) {
      const q = sys.free.pop() || sys.list.shift(); if (!q) return;
      q.p.copy(p); q.v.copy(v); q.c.setHex(o.color).convertSRGBToLinear(); q.c1 = o.color1 === undefined ? null : (q._c1 = q._c1 || new THREE.Color()).setHex(o.color1).convertSRGBToLinear();
      q.t = 0; q.life = o.life; q.s0 = o.size0; q.s1 = o.size1; q.a = o.a === undefined ? 1 : o.a; q.grav = o.grav || 0; q.drag = o.drag || 0; q.seed = Math.random(); sys.list.push(q);
    }
    function stepCloud(sys, dt) {
      const { A, list } = sys;
      for (let i = list.length - 1; i >= 0; i--) { const q = list[i]; q.t += dt; if (q.t >= q.life) { list.splice(i, 1); sys.free.push(q); continue; } q.v.y -= q.grav * dt; if (q.drag) q.v.multiplyScalar(Math.max(0, 1 - q.drag * dt)); q.p.addScaledVector(q.v, dt); if (q.grav > 0 && q.p.y < 0.05) { q.p.y = 0.05; q.v.y *= -0.35; q.v.x *= 0.6; q.v.z *= 0.6; } }
      list.forEach((q, i) => {
        const k = q.t / q.life, e = 1 - (1 - k) * (1 - k); _col.copy(q.c); if (q.c1) _col.lerp(q.c1, Math.min(1, k * 1.6));
        A.position.setXYZ(i, q.p.x, q.p.y, q.p.z); A.aColor.setXYZ(i, _col.r, _col.g, _col.b); A.aData.setXYZ(i, (q.s0 + (q.s1 - q.s0) * e) * (sys === smoke && k > 0.7 ? (1 - k) / 0.3 : 1), q.a * (sys === glow ? 1 - k : 1), q.seed);
      });
      sys.g.setDrawRange(0, list.length); Object.values(A).forEach(a => { a.needsUpdate = true; });
    }

    // 예광탄: 색 있는 겉빛과 흰 심지. 밝은 하늘 앞에서도 보이도록 빛을 더하지 않고 덮어 그리고, 멀어질수록 굵게 해서 화면에서 가늘어지지 않게 한다
    const eye = new THREE.Vector3(), flat = (o = {}) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false, ...o });
    const traceGeo = new THREE.CylinderGeometry(0.5, 0.06, 1, 7).rotateX(Math.PI / 2).translate(0, 0, 0.5), tipGeo = new THREE.SphereGeometry(0.5, 8, 6), tracers = [], ZP = new THREE.Vector3(0, 0, 1), _d = new THREE.Vector3();
    for (let i = 0; i < 70; i++) { const m = new THREE.Mesh(traceGeo, flat({ opacity: 0.85 })), core = new THREE.Mesh(traceGeo, flat({ color: 0xfffbe8 })), ink = new THREE.Mesh(traceGeo, flat({ color: 0x120c0a, opacity: 0.75 })); core.scale.set(0.45, 0.45, 0.97); ink.scale.set(1.5, 1.5, 1.01); ink.renderOrder = 6; m.renderOrder = 7; core.renderOrder = 8; m.frustumCulled = core.frustumCulled = ink.frustumCulled = false; const halo = new THREE.Mesh(traceGeo, flat({ opacity: 0.34, blending: THREE.AdditiveBlending })); halo.scale.set(3.4, 3.4, 1); halo.renderOrder = 5; halo.frustumCulled = false; halo.material.color = m.material.color; // 겉에 번지는 빛
      const tip = new THREE.Mesh(tipGeo, flat({ color: 0xffffff })); tip.renderOrder = 9; tip.frustumCulled = false; // 날아가는 탄두
      m.add(core, ink, halo); m.visible = tip.visible = false; group.add(tip); group.add(m); tracers.push({ m, tip, t: 0, a: new THREE.Vector3(), d: new THREE.Vector3() }); }
    let ti = 0; const SHELL = 420; // 보이는 탄두의 속도(m/s). 맞는 판정은 쏘는 순간에 끝난다
    // w: 굵기, life: 남아 있는 시간(초). 총구 뒤에서 보면 짧은 빛줄기는 점으로 눌려 보이므로, 표적까지 이어졌다가 꼬리부터 빨려 들어가게 한다
    function tracer(a, b, hex, w = 0.05, life = 0.08) {
      const t = tracers[ti = (ti + 1) % tracers.length], len = _d.copy(b).sub(a).length(); if (len < 0.5) return; _d.multiplyScalar(1 / len);
      t.m.visible = true; t.t = 0; t.len = len; t.w = w; t.life = Math.max(life, len / SHELL + 0.045); t.tip.quaternion.setFromUnitVectors(ZP, _d); t.a.copy(a); t.d.copy(_d); t.m.quaternion.setFromUnitVectors(ZP, _d); t.m.material.color.setHex(hex).convertSRGBToLinear(); stepTracer(t, 0);
    }
    function stepTracer(t, dt) {
      t.t += dt; const k = t.t / t.life; if (k >= 1) { t.m.visible = t.tip.visible = false; return; }
      // 꼬리는 화면에서 고르게 줄어들도록 거리의 역수로 움직인다
      const head = Math.min(t.len, 6 + t.t * SHELL), tail = Math.min(head - 0.1, 1.6 * k / (1 - k)), w = t.w * Math.max(1, 0.16 * head) * (1 - k * 0.4); t.m.position.copy(t.a).addScaledVector(t.d, tail); t.m.scale.set(w, w, head - tail);
      const fly = t.tip.visible = head < t.len; if (fly) { t.tip.position.copy(t.a).addScaledVector(t.d, head); t.tip.scale.set(w * 1.5, w * 1.5, w * 5); }
    }
    // 번개: 꺾인 띠를 한 덩어리로 모아 그린다. 0.035초마다 모양이 바뀐다
    const SEG = 9, MAXB = 40, bolts = [], layers = [[1, 0.92, 7], [0.3, 1, 8]].map(([k, o, order]) => { const g = new THREE.BufferGeometry(), n = SEG * MAXB * 12; ['position', 'color'].forEach(q => { const A = new THREE.BufferAttribute(new Float32Array(n * 3), 3); A.setUsage(THREE.DynamicDrawUsage); g.setAttribute(q, A); }); const m = new THREE.Mesh(g, flat({ vertexColors: true, opacity: o, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = order; g.setDrawRange(0, 0); group.add(m); return { g, k }; });
    const _u = new THREE.Vector3(), _v = new THREE.Vector3(), _p0 = new THREE.Vector3(), _p1 = new THREE.Vector3(), CORE = new THREE.Color(0xf4fbff);
    function bolt(a, b, hex, w = 0.12, life = 0.12) { if (bolts.length >= MAXB) bolts.shift(); bolts.push({ a: a.clone(), b: b.clone(), c: new THREE.Color(hex).convertSRGBToLinear(), w, life, t: 0, re: 0, off: [] }); }
    function stepBolts(dt) {
      if (!bolts.length && !layers[0].on) return; for (let i = bolts.length - 1; i >= 0; i--) { const q = bolts[i]; q.t += dt; q.re -= dt; if (q.t >= q.life) { bolts.splice(i, 1); continue; } if (q.re <= 0) { q.re = 0.035; q.off = Array.from({ length: SEG + 1 }, () => [Math.random() * 2 - 1, Math.random() * 2 - 1]); } }
      layers.forEach(L => {
        const P = L.g.attributes.position, C = L.g.attributes.color; let n = 0; const put = (p, u, k, c) => { P.setXYZ(n, p.x + u.x * k, p.y + u.y * k, p.z + u.z * k); C.setXYZ(n++, c.r, c.g, c.b); };
        bolts.forEach(q => {
          _d.copy(q.b).sub(q.a); const len = _d.length() || 1; _d.multiplyScalar(1 / len); _u.set(-_d.z, 0, _d.x); if (_u.lengthSq() < 0.01) _u.set(1, 0, 0); _u.normalize(); _v.crossVectors(_d, _u); const jag = Math.min(1.1, len * 0.07), c = L.k < 0.5 ? CORE : q.c, fade = 1 - (q.t / q.life) * 0.7;
          const at = (i, o) => { const e = i === 0 || i === SEG ? 0 : jag, f = q.off[i]; return o.copy(q.a).addScaledVector(_d, len * i / SEG).addScaledVector(_u, f[0] * e).addScaledVector(_v, f[1] * e); };
          for (let i = 0; i < SEG; i++) { at(i, _p0); at(i + 1, _p1); const w0 = q.w * L.k * fade * (0.5 + 0.06 * _p0.distanceTo(eye)), w1 = q.w * L.k * fade * (0.5 + 0.06 * _p1.distanceTo(eye)); [_u, _v].forEach(u => { put(_p0, u, -w0, c); put(_p0, u, w0, c); put(_p1, u, w1, c); put(_p0, u, -w0, c); put(_p1, u, w1, c); put(_p1, u, -w1, c); }); }
        });
        L.g.setDrawRange(0, n); L.on = n > 0; P.needsUpdate = C.needsUpdate = true;
      });
    }
    // 바닥 충격파
    const ringGeo = new THREE.RingGeometry(0.82, 1, 40), rings = []; let ri = 0;
    for (let i = 0; i < 30; i++) { const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); m.visible = false; group.add(m); rings.push({ m, t: 0, life: 1 }); }
    function ring(p, hex, r1, life = 0.45, face = null) { const r = rings[ri = (ri + 1) % rings.length]; r.m.visible = true; r.m.position.copy(p); if (face) r.m.quaternion.copy(face); else r.m.rotation.set(-Math.PI / 2, 0, 0); r.m.material.color.setHex(hex); r.t = 0; r.life = life; r.r1 = r1; }

    const V = () => new THREE.Vector3(), a = V(), b = V(), rnd = (x, y) => x + Math.random() * (y - x);
    function burst(sys, p, n, sp, o, up = 0) { for (let i = 0; i < n; i++) { a.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(sp * rnd(0.35, 1)); a.y += up; emit(sys, p, a, o); } }
    function boom(p, r, hex = 0xff8a1a) {
      const k = r / 5; b.copy(p);
      burst(glow, b, 2, 0.5, { size0: r * 1.6, size1: r * 2.6, life: 0.16, color: 0xffe9a8, a: 0.8 });
      burst(smoke, b, Math.min(12, 5 + Math.round(r)), 4 + r * 1.1, { size0: 1.1 * k + 0.5, size1: 3.4 * k + 0.9, life: rnd(0.45, 0.6), color: 0xfff0a0, color1: hex, drag: 3.2 }, 2);
      burst(smoke, b, Math.min(9, 3 + Math.round(r * 0.7)), 2.6 + r * 0.5, { size0: 0.8 * k + 0.4, size1: 4.2 * k + 0.8, life: rnd(0.8, 1.25), color: 0x5a4a40, color1: 0x2c2826, a: 0.9, drag: 2.2 }, 3.4);
      burst(glow, b, 12, 9 + r * 1.6, { size0: 0.34, size1: 0.1, life: 0.6, color: 0xffb040, grav: 16 }, 4);
      ring(b, hex, r * 1.5);
    }
    const spark = (p, hex = 0xffc060, n = 5) => burst(glow, p, n, 6, { size0: 0.28, size1: 0.05, life: 0.24, color: hex, grav: 12 }, 1);
    // 총알이 박히는 순간: 잉크 선이 있는 불꽃 덩어리와 파편. k 가 클수록 크다
    const farK = p => Math.min(2.6, Math.max(1, p.distanceTo(eye) / 12)); // 멀리서 맞아도 화면에서 작아지지 않게 하는 배율
    function impact(p, hex, k = 1) { k *= farK(p); a.set(0, 0, 0); emit(glow, p, a, { size0: 1.5 * k, size1: 0.5 * k, life: 0.1, color: hex, a: 0.8 }); a.set(0, 0.6, 0); emit(smoke, p, a, { size0: 0.42 * k, size1: 0.95 * k, life: 0.11, color: 0xfff6c8, color1: hex }); burst(smoke, p, Math.round(1 + k * 1.5), 7 + k * 3, { size0: 0.17 * k, size1: 0.03, life: 0.26, color: hex, grav: 14 }, 2); }
    const dust = (p, hex = 0x9a8c78) => burst(smoke, p, 2, 1.6, { size0: 0.25, size1: 0.9, life: 0.4, color: hex, a: 0.9, drag: 2 }, 1.6);
    const blood = (p, n = 5) => burst(smoke, p, n, 5, { size0: 0.34, size1: 0.1, life: 0.42, color: 0xb01818, grav: 14 }, 2.2);
    const puff = (p, v, o) => emit(smoke, p, v, o), light = (p, v, o) => emit(glow, p, v, o);

    function update(dt, viewH) {
      smoke.mat.uniforms.uH.value = glow.mat.uniforms.uH.value = viewH * 0.5; stepCloud(smoke, dt); stepCloud(glow, dt);
      tracers.forEach(t => { if (t.m.visible) stepTracer(t, dt); }); stepBolts(dt);
      rings.forEach(r => { if (!r.m.visible) return; r.t += dt; const k = r.t / r.life; if (k >= 1) { r.m.visible = false; return; } r.m.scale.setScalar(0.2 + r.r1 * (1 - (1 - k) * (1 - k))); r.m.material.opacity = 0.85 * (1 - k); });
    }
    function clear() { [smoke, glow].forEach(s => { s.free.push(...s.list.splice(0)); s.g.setDrawRange(0, 0); }); bolts.length = 0; stepBolts(0); tracers.concat(rings).forEach(t => { t.m.visible = false; if (t.tip) t.tip.visible = false; }); }
    // 첫 등장 때 끊기지 않게 로딩 화면 뒤에서 한 번씩 그려 둔다
    function warm(p) { boom(p, 1); tracer(p, a.copy(p).setY(p.y - 2).clone(), 0xffffff); bolt(p, a.clone(), 0xffffff); update(0.001, 800); }
    clear();
    return { group, eye, farK, boom, spark, impact, bolt, dust, blood, puff, light, tracer, ring, update, clear, warm };
  }

  window.ApexRideKit = { MeshBuilder, paint, glowMat, rng, createFX };
})();
