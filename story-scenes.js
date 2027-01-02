/* =========================================================================
   STORY SCENES — 컷신에 쓰는 작은 3D 무대. 게임의 캐릭터·보스·지프·미니카 모델을 그대로 세운다.
   - 장면 하나 = SCENES 의 함수. 무대를 만들고 { views, update } 를 돌려준다.
     views: 카메라. from → to 로 T 초 동안 움직인다. 숫자 여섯 개는 [카메라 x y z, 바라보는 곳 x y z]
     update(t, dt): 매 프레임 움직임. t 는 장면이 시작된 뒤의 시간(초)
   - 좌표: 캐릭터와 차의 앞 = +Z, 단위 m. 황무지 장면은 레이싱 스테이지의 구조물(race-wasteland.js)을 함께 쓴다.
   ========================================================================= */
(() => {
  'use strict';
  const { MeshBuilder, paint, glowMat, rng } = window.ApexRideKit, H = Math.PI / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

  function createStage(env) {
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, 0.1, 600), pool = new Map(); let set = null, view = null, key = '', t = 0, vt = 0, cast = null, live = [];
    const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.8), sun = new THREE.DirectionalLight(0xffffff, 1.2); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.03; scene.add(hemi, sun, sun.target);
    let root = null;

    /* ------------------------------ 무대 부품 ------------------------------ */
    const add = o => { root.add(o); return o; };
    function light(sky, ground, hk, color, k, from, span = 9) { hemi.color.set(sky); hemi.groundColor.set(ground); hemi.intensity = hk; sun.color.set(color); sun.intensity = k; sun.position.set(...from); sun.target.position.set(0, 0, 0); const c = sun.shadow.camera; c.left = c.bottom = -span; c.right = c.top = span; c.near = 1; c.far = 90; c.updateProjectionMatrix(); }
    function sky(stops, draw) {
      const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 512); stops.forEach((s, i) => q.addColorStop(i / (stops.length - 1), s)); g.fillStyle = q; g.fillRect(0, 0, 1024, 512); if (draw) draw(g);
      if (scene.background && scene.background.dispose) scene.background.dispose(); const x = new THREE.CanvasTexture(c); x.encoding = THREE.sRGBEncoding; scene.background = x;
    }
    const streaks = (css, n, seed) => g => { const r = rng(seed); g.fillStyle = css; for (let i = 0; i < n; i++) { const x = r() * 1024, y = r() * 330, w = 80 + r() * 260, h = 4 + r() * 16; g.beginPath(); g.ellipse(x, y, w, h, -0.06, 0, 7); g.fill(); } };
    // 소용돌이치는 지옥문
    function portal(r, a, b, x, y, z) {
      const mat = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) } }, vertexShader: 'varying vec2 v; void main(){ v = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying vec2 v; uniform float uT; uniform vec3 uA, uB; void main(){ float r = length(v), a = atan(v.y, v.x), e = 0.86 + 0.07 * sin(a * 7.0 + uT * 3.0) + 0.05 * sin(a * 13.0 - uT * 4.0); if (r > e) discard; float s = sin(a * 3.0 + r * 11.0 - uT * 4.5) * 0.5 + 0.5; vec3 c = mix(uB, uA, step(0.55, s * (0.35 + r))); c = mix(vec3(0.01), c, smoothstep(0.05, 0.4, r)); if (r > e - 0.07) c = uA * 2.4; gl_FragColor = vec4(c, 1.0); }' });
      const m = add(new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), mat)); m.position.set(x, y, z); return m;
    }
    // 떠다니는 불티나 모래. v: 초당 움직임
    function motes(n, color, size, box, v) {
      const g = new THREE.BufferGeometry(), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) a[i * 3 + k] = box[k] + (Math.random() - 0.5) * box[k + 3]; g.setAttribute('position', new THREE.BufferAttribute(a, 3));
      const p = add(new THREE.Points(g, new THREE.PointsMaterial({ color, size, map: dot(), transparent: true, depthWrite: false, sizeAttenuation: true }))); p.frustumCulled = false; live.push((time, dt) => { for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { let q = a[i * 3 + k] + (v[k] + Math.sin(time * 1.7 + i) * 0.25) * dt; const lo = box[k] - box[k + 3] / 2, w = box[k + 3]; if (q < lo) q += w; if (q > lo + w) q -= w; a[i * 3 + k] = q; } g.attributes.position.needsUpdate = true; });
    }
    let dotTex = null; function dot() { if (dotTex) return dotTex; const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); g.arc(16, 16, 13, 0, 7); g.fill(); return (dotTex = new THREE.CanvasTexture(c)); }
    function ground(hex, w = 120, d = 120, mat = paint()) { const b = new MeshBuilder(); b.box([0, -0.25, 0], [w, 0.5, d], hex); return add(b.mesh(mat, false)); }
    // 부서진 빌딩 숲
    function towers(b, seed, n, place, hex) { const r = rng(seed); for (let i = 0; i < n; i++) { const [x, z] = place(i, r), w = 6 + r() * 7, h = 12 + r() * 26, c = hex[Math.floor(r() * hex.length)]; b.box([x, h / 2, z], [w, h, w], c); b.box([x + (r() - 0.5) * 3, h + 1.4, z], [w * 0.55, 3.4, w * 0.6], c, [0, 0, (r() - 0.5) * 0.5]); const s = z > 0 ? -1 : 1; for (let y = 3; y < h - 2; y += 3.2) for (let q = -1; q <= 1; q++) if (r() > 0.35) { b.box([x + q * w * 0.28, y, z + s * (w / 2 + 0.03)], [w * 0.17, 1.5, 0.12], r() > 0.8 ? 0xffa040 : 0x15151c); b.box([x - Math.sign(x || 1) * (w / 2 + 0.03), y, z + q * w * 0.28], [0.12, 1.5, w * 0.17], r() > 0.85 ? 0xffa040 : 0x15151c); } } }

    /* ------------------------------ 배우 ------------------------------ */
    const once = (k, make) => { if (!pool.has(k)) pool.set(k, make()); return pool.get(k); };
    function hero(id, x, y, z, ry = 0, parent = root) {
      const a = once(`hero-${id}`, () => { const rig = window.ApexHeroes.createRig(id); if (!rig) return null; if (id === 'east') rig.setDual([window.ApexHeroes.createSword(), window.ApexHeroes.createSword()]); else if (env.gunMesh) { const g = env.gunMesh(); g.rotation.y = Math.PI; rig.weaponSocket.add(g); } return { rig, o: rig.root }; });
      if (!a) { pool.delete(`hero-${id}`); return { o: new THREE.Group(), pose() {}, slash() {} }; } // 모델을 아직 못 받았으면 빈자리로 둔다
      a.rig.reset(); a.o.position.set(x, y, z); a.o.rotation.set(0, ry, 0); a.o.scale.setScalar(1); parent.add(a.o); let pose = 'idle', opt = { aim: false, speed: 0 };
      if (a.rig.setSlash) a.rig.setSlash(0, 1); live.push((time, dt) => { a.rig.setPose(pose, opt); a.rig.update(dt, cam, null); });
      return { o: a.o, id, pose: (p, q = {}) => { pose = p; opt = { aim: false, speed: 0, ...q }; }, slash: (k, s) => id === 'east' && a.rig.setSlash(k, s) };
    }
    function demon(kind, n, x, z, ry = 0, scale = 1, tint = null) {
      const d = once(`demon-${kind}-${n}-${scale}`, () => window.ApexDemonRig.createDemon(kind, { scale, tint })); d.reset(); d.root.visible = true; d.root.position.set(x, 0, z); d.root.rotation.set(0, ry, 0); root.add(d.root); let opt = {}; live.push((time, dt) => { d.setPose('idle', opt); d.update(dt, cam, null); }); return { o: d.root, act: o => { opt = o; } };
    }
    function jeep(x, z, ry = 0) { const j = once('jeep', () => { const q = window.ApexRideJeep.createJeep(), b = new MeshBuilder(); b.box([0, 1.12, 0.1], [0.3, 0.26, 0.62], 0x33373d); b.tube([-0.09, 1.16, 0.85], 0.045, 0.06, 1.1, 0x6d747c, 10); b.tube([0.09, 1.16, 0.85], 0.045, 0.06, 1.1, 0x6d747c, 10); b.box([0, 1.12, -0.32], [0.42, 0.07, 0.08], 0xffc020); q.post.add(b.mesh(paint())); return q; }); j.root.position.set(x, 0, z); j.root.rotation.set(0, ry, 0); root.add(j.root); return j; }
    function crew(j) { const a = hero(cast.me, 0, 0, -0.62, 0, j.post), b = hero(cast.pal, 0, 0, 0, 0, j.seat); b.pose('crouch'); return { a, b }; }
    function car(id, tint, x, z, ry = 0, parent = root) { const m = once(`car-${id}-${tint}`, () => window.ApexRaceModels.createModel(window.ApexRaceCars.get(id), tint)); m.root.visible = true; m.root.position.set(x, 0, z); m.root.rotation.set(0, ry, 0); parent.add(m.root); const c = { o: m.root, speed: 0, steer: 0, boost: false }; live.push((time, dt) => m.update(dt, { speed: c.speed, steer: c.steer, roll: 0, squat: 0, boost: c.boost })); return c; }
    // 여명의 열쇠
    function dawnKey(x, y, z, hex = 0xffd76a) { const g = new THREE.Group(), gold = glowMat(hex, 1.7), bit = (geo, px, py, r = 0) => { const m = new THREE.Mesh(geo, gold); m.position.set(px, py, 0); m.rotation.z = r; g.add(m); }; bit(new THREE.TorusGeometry(0.15, 0.035, 8, 24), 0, 0.3); bit(new THREE.OctahedronGeometry(0.075), 0, 0.3); bit(new THREE.BoxGeometry(0.055, 0.46, 0.055), 0, -0.08); bit(new THREE.BoxGeometry(0.16, 0.05, 0.05), 0.08, -0.27); bit(new THREE.BoxGeometry(0.11, 0.05, 0.05), 0.06, -0.16); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; bit(new THREE.BoxGeometry(0.022, 0.09, 0.022), Math.sin(a) * 0.24, 0.3 + Math.cos(a) * 0.24, -a); } g.position.set(x, y, z); return add(g); }

    /* 연구동 안 */
    function lab(hex = 0x5c6572) {
      const b = new MeshBuilder(); for (let x = -4; x <= 4; x++) for (let z = -4; z <= 3; z++) b.box([x * 2, -0.06, z * 2], [1.94, 0.12, 1.94], (x + z) % 2 ? 0x4a4f58 : 0x434851);
      b.box([0, 3, -8.5], [20, 6, 0.4], hex); for (let i = -4; i <= 4; i++) { b.box([i * 2.2, 3, -8.2], [0.22, 6, 0.3], 0x39404a); } b.box([0, 0.9, -8.15], [20, 0.25, 0.2], 0xffc815);
      [-1, 1].forEach(s => { b.box([s * 8.4, 3, -1], [0.4, 6, 16], hex); for (let z = -6; z <= 4; z += 2.5) { b.box([s * 7.4, 1.2, z], [1.4, 2.4, 1.5], 0x2c323b); b.box([s * 6.66, 1.6, z], [0.06, 0.5, 1.1], s > 0 ? 0x59c3e8 : 0x7ddc5a); b.box([s * 6.66, 0.9, z + 0.2], [0.06, 0.12, 0.6], 0xff5a3c); } });
      for (let i = -1; i <= 1; i++) b.box([i * 5, 5.4, -3], [0.3, 0.3, 14], 0x8a4a2a); b.box([-4.4, 0.35, -2.2], [1.5, 0.7, 0.9], 0x7a5a3a, [0, 0.5, 0.2]); b.box([4.7, 0.3, -3], [1.7, 0.1, 1], 0x8d949d, [0.3, 0.3, 0.6]); return add(b.mesh(paint()));
    }
    /* 군락: 갈비뼈 아치와 알이 늘어선 굴 */
    function nestSet() {
      sky(['#1a0a1a', '#4a1838', '#8a3048']); light('#ffb0c8', '#4a1a38', 0.8, '#ffc890', 1.5, [4, 9, 9], 12); ground(0x5a2a48, 60, 80); const b = new MeshBuilder(), r = rng(17), bone = 0xe0cda8;
      for (let z = 4; z > -24; z -= 4) { b.geo(new THREE.TorusGeometry(7.2, 0.34, 7, 22, Math.PI), bone, [0, 0, z]); [-1, 1].forEach(s => { b.rock([s * (8 + r()), 1.4, z - 2], 2.6 + r(), 0x7a3a56, r); b.rock([s * (6.9 + r()), 5.6, z - 1.6], 2.2 + r(), 0x662c4a, r); }); }
      for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, x = s * (4.4 + r() * 1.8), z = 2 - i * 1.9, h = 0.6 + r() * 0.5; b.geo(new THREE.SphereGeometry(h * 0.62, 10, 8).scale(1, 1.5, 1), 0xb0705a, [x, h * 0.8, z]); b.geo(new THREE.SphereGeometry(h * 0.24, 8, 6), 0xffb04a, [x, h * 1.68, z]); } b.rock([0, 3, -26], 8, 0x4a1c38, r); add(b.mesh(paint())); motes(70, 0xffa0c0, 0.09, [0, 3, -4, 14, 6, 20], [0.1, 0.35, 0]);
    }
    /* 황무지: 붉은 절벽과 모래땅. list: [구조물 이름, x, z, 방향, 크기, 변형(0~1)] */
    function waste(list, seed = 3) {
      const M = window.ApexRaceLook.materials(), W = window.ApexRaceWasteland, r = rng(seed), c = Object.fromEntries(['s', 'm', 'l', 'c', 'g'].map(k => [k, new MeshBuilder()]));
      sky(['#4a2a3c', '#b4502c', '#f09a4c', '#ffd28a'], streaks('rgba(70,24,30,.25)', 14, seed)); light('#ffd6b4', '#5a3a34', 0.66, '#ffcf9a', 1.3, [11, 13, 12], 15); c.l.geo(new THREE.PlaneGeometry(260, 200, 1, 1).rotateX(-H), 0xffffff);
      for (let i = 0; i < 12; i++) { const h = 14 + r() * 22, w = 9 + r() * 9; c.l.geo(new THREE.CylinderGeometry(w * 0.72, w, h, 9, 5), 0xffffff, [(i - 5.5) * 17 + r() * 8, h / 2 - 1, -62 - r() * 26], [0, r() * 6, 0]); }
      list.forEach(([k, x, z, ry = 0, size = 1, tone = 0.4]) => { Object.values(c).forEach(b => b.at(x, 0, z, ry)); W.DRAW[k](c, { kind: k, size, tone }, r); }); [[c.s, M.metal], [c.m, M.matte], [c.l, M.land], [c.g, M.glow], [c.c, window.ApexRideMap.cityMat()]].forEach(([b, m]) => { if (b.pos.length) { const o = add(b.mesh(m, m !== M.glow)); o.receiveShadow = m !== M.glow; } }); motes(80, 0xffc890, 0.11, [0, 4, 2, 34, 9, 24], [3.5, 0.2, 0.5]); return { M, W };
    }
    const RAIDERS = [['bus', 0x8c2f22, 0, 0], ['truck', 0x5d6b35, -4.6, -2.6], ['police', 0x3c4038, 4.3, -1.6], ['sport', 0x6b3fa0, 7.6, -4.4], ['mini', 0xb5502a, -8.2, -4.2]];

    /* ------------------------------ 장면 ------------------------------ */
    const SCENES = {
      // 도시 위에 지옥문이 열린다
      rift() {
        sky(['#1b1024', '#5a1c2a', '#c2482a', '#ffb05a'], streaks('rgba(20,8,16,.35)', 16, 5)); light('#ff9a70', '#2a1420', 0.7, '#ff7a3a', 1.5, [0, 30, -20], 40); ground(0x2c2830, 260, 200);
        const b = new MeshBuilder(); towers(b, 11, 26, (i, r) => [(i % 13 - 6) * 13 + r() * 5, -34 - Math.floor(i / 13) * 20 - r() * 8], [0x4a4350, 0x5a4b50, 0x3b3946]); b.box([0, 6, -22], [16, 12, 9], 0x6b7280); b.box([0, 12.4, -22], [17, 0.8, 10], 0xffc815); for (let i = -3; i <= 3; i++) for (let y = 2; y < 11; y += 3) b.box([i * 2.1, y, -17.4], [1.3, 1.6, 0.2], 0x9fe6ff); add(b.mesh(paint(), false));
        const p = portal(9.5, 0xff5a1a, 0x7a0a10, 0, 27, -27), beam = add(new THREE.Mesh(new THREE.CylinderGeometry(1.5, 0.5, 10, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0.75, side: THREE.DoubleSide }))); beam.position.set(0, 17.5, -24.5); beam.rotation.x = -0.25; motes(90, 0xffa050, 0.5, [0, 18, -18, 70, 36, 30], [0.5, 2.4, 0]);
        const S = [0, 1, 2, 3, 4, 5].map(i => demon('skull', `r${i}`, 0, 0, 0, 2.4)); let hit = false;
        return { views: { wide: { from: [-7, 3, 20, 0, 14, -24], to: [5, 4, 15, 0, 18, -26], T: 9, fov: 52 } }, update(time) { const k = smooth((time - 0.7) / 1.1); p.scale.setScalar(Math.max(0.001, k * (1 + Math.sin(time * 3) * 0.02))); p.material.uniforms.uT.value = time; beam.scale.set(1 + Math.sin(time * 20) * 0.15, 1, 1); beam.visible = time > 0.3; if (time > 0.7 && !hit) { hit = true; env.sound('roar'); env.sound('boom'); } S.forEach((d, i) => { const q = Math.max(0, time - 1.8 - i * 0.35), u = Math.min(1, q / 4.5); d.o.visible = q > 0 && u < 1; d.o.position.set(Math.sin(i * 2.4) * 24 * u, 27 - 18 * u + Math.sin(time * 5 + i) * 0.8, -26 + 42 * u); d.act({ charge: true }); }); } };
      },
      // 연구동에 떨어진 두 영웅
      wake() {
        sky(['#0b0f16', '#0b0f16']); light('#b9d2ff', '#5a2a1c', 0.8, '#ffe2b8', 1.35, [3, 7, 7]); lab(); const p = portal(1.9, 0xff6a24, 0x6a0a18, 0, 2.6, -7.9), a = hero(cast.me, -1.05, 0, 0, 0.18), b = hero(cast.pal, 1.05, 0, -0.35, -0.2); motes(36, 0xffa860, 0.07, [0, 2.5, -2, 12, 5, 9], [0.1, 0.5, 0.2]); let thud = 0;
        return { views: { me: { from: [-2.2, 1.15, 4.3, -0.95, 1.05, 0], to: [-1.7, 1.25, 3.5, -0.95, 1.15, 0], T: 5 }, pal: { from: [2.4, 1.1, 4.0, 1.0, 1.05, -0.3], to: [1.9, 1.25, 3.2, 1.0, 1.15, -0.3], T: 5 }, both: { from: [0, 1.5, 6.4, 0, 1.15, 0], to: [0, 1.45, 5.2, 0, 1.15, 0], T: 14 } },
          update(time) { p.material.uniforms.uT.value = time; [a, b].forEach((h, i) => { const k = clamp((time + (i ? 0.05 : 0.1)) / 0.45, 0, 1); h.o.position.y = (1 - k * k) * 4; if (k >= 1 && thud < 1) { thud = 1; env.sound('boom', 10); } h.pose(time < 0.95 ? 'crouch' : 'idle'); }); [a, b].forEach((h, i) => { const q = (time - 1 - i * 5.2) / 0.5; h.slash(q > 0 && q < 2 ? q % 1 : 0, q < 1 ? 1 : -1); }); } };
      },
      // 보스가 떨어뜨린 열쇠
      key() {
        sky(['#120c14', '#120c14']); light('#ffd9a0', '#3a1c18', 0.6, '#ffc870', 1.5, [0, 6, 4]); lab(0x54464a); const k = dawnKey(0, 1.5, 0.6), a = hero(cast.me, -1.25, 0, -0.55, 0.85), b = hero(cast.pal, 1.4, 0, -1.2, -0.75); const L = add(new THREE.PointLight(0xffd070, 2.2, 9)); L.position.set(0, 1.6, 0.7); motes(50, 0xffe09a, 0.07, [0, 1.6, 0, 6, 4, 5], [0, 0.7, 0]);
        const r = new MeshBuilder(), n = rng(4); for (let i = 0; i < 16; i++) r.rock([(n() - 0.5) * 9, 0.15, -2.2 - n() * 4], 0.3 + n() * 0.5, 0x6a4038, n); add(r.mesh(paint()));
        return { views: { near: { from: [0.5, 1.35, 3.6, 0, 1.4, 0], to: [-0.3, 1.5, 4.4, 0, 1.2, -0.3], T: 8 } }, update(time) { k.position.y = 1.5 + Math.sin(time * 2) * 0.07; k.rotation.y = time * 1.6; L.intensity = 2 + Math.sin(time * 6) * 0.4; } };
      },
      // 복도를 메우고 달려오는 악마들
      horde() {
        sky(['#1a0608', '#3a0c0c']); light('#ff8a60', '#2a0a10', 0.75, '#ff9a50', 1.4, [2, 7, 9], 12); const b = new MeshBuilder(); b.box([0, -0.1, -14], [9, 0.2, 50], 0x4a434a); [-1, 1].forEach(s => { b.box([s * 4.6, 2.6, -14], [0.4, 5.2, 50], 0x5c4a4e); for (let z = 6; z > -38; z -= 4) { b.box([s * 4.3, 2.6, z], [0.35, 5.2, 0.5], 0x33282e); b.box([s * 4.36, 4.2, z - 2], [0.1, 0.25, 1.4], 0xff5a2a); } }); b.box([0, 5.3, -14], [9, 0.3, 50], 0x2b2228); add(b.mesh(paint())); motes(50, 0xff8a40, 0.1, [0, 2, -6, 9, 5, 24], [0, 0.6, 3]);
        const D = [['imp', -2.2, 0], ['pinky', 1.9, -1.5], ['imp', 0.2, -3], ['brute', -1.7, -6], ['imp', 2.7, -5.5], ['baron', 1.4, -9.5], ['skull', -0.6, -1.2], ['skull', 2.2, -3.6]].filter(q => window.ApexDemonRig.KINDS.includes(q[0])).map(([k, x, z], i) => { const d = demon(k, `h${i}`, x, z); return { d, x, z, fly: k === 'skull' }; });
        return { views: { run: { from: [0.8, 0.9, 7.2, 0, 1.5, -2], to: [-0.6, 1.4, 8.6, 0, 1.4, -2], T: 6, fov: 52 } }, update(time) { D.forEach(({ d, x, z, fly }, i) => { d.act({ speed: 6.5, attack: (time * 0.8 + i * 0.37) % 1 > 0.6 ? 0.4 : 0, charge: fly }); d.o.position.set(x + Math.sin(time * 2 + i) * 0.18, fly ? 1.7 + Math.sin(time * 5 + i) * 0.25 : 0, z - 5 + smooth(time / 3.5) * 8); }); if (!this.r && time > 0.3) { this.r = 1; env.sound('roar'); } } };
      },
      // 달리는 지프
      drive() {
        sky(['#4a2440', '#b04a3a', '#ff9a4a', '#ffd38a'], streaks('rgba(60,20,40,.28)', 14, 9)); light('#ffc89a', '#3a2836', 0.75, '#ffd09a', 1.6, [-9, 12, 8], 13); ground(0x3a3840, 120, 220); const road = new THREE.Group(), LEN = 96; add(road);
        [0, 1].forEach(q => { const b = new MeshBuilder(); towers(b, 21, 14, (i, r) => [(i % 2 ? 1 : -1) * (15 + r() * 4), Math.floor(i / 2) * 13.5 - 42], [0x6a5a5c, 0x7a6660, 0x565562]); for (let i = 0; i < 12; i++) b.box([0, 0.02, i * 8 - 46], [0.28, 0.04, 3.4], 0xffc815); const r = rng(8); for (let i = 0; i < 12; i++) b.rock([(i % 2 ? 1 : -1) * (6 + r() * 2), 0.2, r() * 90 - 45], 0.5 + r() * 0.9, 0x7a6e68, r); const m = b.mesh(paint(), false); m.position.z = q * LEN; road.add(m); });
        const j = jeep(0, 0), c = crew(j), D = [['pinky', -3.4, -9], ['imp', 2.7, -10], ['pinky', 1.2, -14], ['imp', -1.4, -16], ['skull', -2, -8], ['skull', 3.3, -12]].map(([k, x, z], i) => ({ d: demon(k, `d${i}`, x, z), x, z, fly: k === 'skull' })); c.a.pose('idle', { aim: true }); motes(50, 0xffc890, 0.12, [0, 2, 0, 16, 5, 40], [0, 0.2, -13]); let bang = 0;
        const flash = add(new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.75, 5).rotateX(H).translate(0, 0, 0.38), glowMat(0xffd060, 2.2)));
        return { views: { side: { from: [8.5, 1.7, 5.5, 0, 1.35, 0.2], to: [6.2, 1.9, 6.8, 0, 1.3, 0], T: 10, fov: 36 }, gun: { from: [-2.7, 2.5, 3.8, 0, 1.75, -0.8], to: [-3.4, 2.7, 3.0, 0, 1.8, -0.8], T: 10, fov: 46 }, chase: { from: [1.7, 3.1, 7.2, 0, 1.2, -5], to: [-2.6, 3.7, 8.2, 0, 1.1, -5], T: 7, fov: 46 } },
          update(time, dt) { road.children.forEach((m, i) => { m.position.z = i * LEN - (time * 14) % LEN; }); j.root.position.x = Math.sin(time * 1.3) * 0.35; j.root.rotation.y = Math.cos(time * 1.3) * 0.04; j.update(dt, 14, Math.cos(time * 1.3) * 0.1, time); c.a.o.rotation.y = key.endsWith('gun') ? Math.sin(time) * 0.3 : 0; D.forEach(({ d, x, z, fly }, i) => { d.act({ speed: 8, charge: fly }); d.o.position.set(x + Math.sin(time + i) * 0.4, fly ? 2 + Math.sin(time * 4 + i) * 0.4 : 0, z + Math.sin(time * 0.7 + i * 2) * 1.6); });
            const s = time % 0.32; flash.visible = s < 0.07 && !key.endsWith('side'); flash.rotation.z = time * 30; flash.position.set(j.root.position.x, 2.1, 0.3); if (flash.visible && time - bang > 0.25) { bang = time; env.sound('ping', 42); } } };
      },
      // 기름이 떨어져 멈춘 지프
      gate() {
        sky(['#4a3a5e', '#a85a4a', '#f0a060', '#ffc88a'], streaks('rgba(60,24,40,.25)', 12, 6)); light('#ffd6b0', '#5a4038', 0.8, '#ffd6a0', 1.45, [-8, 12, 9], 14); ground(0x7a6250, 200, 200); const b = new MeshBuilder(), r = rng(15);
        for (let i = 0; i < 9; i++) { const h = 20 + r() * 20; b.geo(new THREE.CylinderGeometry(9 + r() * 4, 14 + r() * 4, h, 8), i % 2 ? 0x9a5a3c : 0x854a34, [(i - 4) * 19 + r() * 6, h / 2 - 2, -80 - r() * 10], [0, r() * 6, 0]); }
        [-1, 1].forEach(s => { b.box([s * 9, 4.5, -7], [4, 9, 4], 0x837a78); b.box([s * 9, 9.3, -7], [4.6, 0.7, 4.6], 0xffc815); b.box([s * 9, 5, -4.9], [2.2, 3, 0.2], 0xd8453a); }); for (let i = 0; i < 26; i++) b.rock([(r() - 0.5) * 24, 0.1, -9 + r() * 7], 0.4 + r() * 1.0, i % 3 ? 0x7d7472 : 0x6a3a34, r); b.box([0, 0.02, 10], [7, 0.04, 40], 0x4c4a50); add(b.mesh(paint()));
        const j = jeep(-1.6, -0.6, Math.PI - 0.55), a = hero(cast.me, 1.5, 0, 1.0, -0.2), c = hero(cast.pal, 0.35, 0, 1.9, -0.75), S = [...Array(9)].map(() => add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), new THREE.MeshStandardMaterial({ color: 0x55525a, roughness: 1 })))); j.update(0, 0, 0, 0); motes(60, 0xffc890, 0.12, [0, 5, -4, 26, 10, 24], [1.6, 0.2, 0]);
        return { views: { jeep: { from: [1.4, 1.5, 8.6, 0, 1.15, 0], to: [0.7, 1.6, 7.4, 0, 1.15, 0], T: 9, fov: 40 } },
          update(time) { const f = new THREE.Vector3(0, 1.3, 1.9).applyMatrix4(j.root.matrixWorld); S.forEach((m, i) => { const k = (time * 0.32 + i / S.length) % 1; m.position.set(f.x + Math.sin(i * 3 + time) * 0.25 * k + k * 0.7, f.y + k * 3.6, f.z); m.scale.setScalar((0.3 + k * 1.7) * (k > 0.8 ? (1 - k) * 5 : 1)); }); } };
      },
      // 쓰러진 몰록 곁의 버려진 차들
      wrecks() {
        waste([['wreck', -9.5, -3, 0.9, 1, 0.1], ['wreck', 9.8, -5, 2.1, 1, 0.7], ['tires', 7.2, 1.5], ['drums', -7.4, 2.2, 0, 1, 0.9], ['drums', 5.6, -7.5, 1, 1, 0.2], ['tower', -14, -12, 0.5], ['billboard', 14, -13, -0.4, 1, 0.3], ['totem', -4.6, -6.4, 0.3, 1.2], ['cactus', 13, 2, 0, 1.2], ['deadtree', -13, 4, 0, 1.2], ['rock', 17, -3, 0, 1.6], ['rock', -18, -4, 1, 1.7]], 5);
        const B = window.ApexStages.get(2).boss, d = demon(B.model, 'boss', 1, -12.5, 0, B.scale, B.tint); d.o.rotation.set(-1.5, 0.12, 0); d.o.position.y = -1.6; // 뒤로 나자빠졌다
        [['police', undefined, -0.4, 0.6, 0.5], ['truck', undefined, 4.6, -3.2, -0.6], ['sport', undefined, -4.4, -1.2, 1.1], ['bus', undefined, -8.6, -8, 0.4], ['mini', undefined, 3.6, 2.6, -0.9]].forEach(([id, c, x, z, ry]) => car(id, c, x, z, ry)); const a = hero(cast.me, -1.5, 0, 4.6, 0.25), c = hero(cast.pal, 0.6, 0, 4.9, -0.35);
        return { views: { wide: { from: [-9, 4.2, 15, 0, 2.2, -4], to: [6, 3.4, 14, 0, 2.0, -3], T: 10, fov: 48 }, crew: { from: [1.6, 1.3, 9.4, -0.5, 1.15, 3], to: [0.2, 1.35, 8.5, -0.5, 1.2, 3], T: 10, fov: 42 } }, update(time) { const back = key.endsWith('wide'); a.o.rotation.y = back ? Math.PI - 0.2 : 0.25; c.o.rotation.y = back ? Math.PI + 0.25 : -0.35; } };
      },
      // 차를 되찾으러 온 약탈자들
      raiders() {
        waste([['rock', -12, -7, 0, 1.7], ['rock', 13, -8, 1, 1.8], ['totem', -5.2, 3.2, 0.2, 1.1], ['totem', 6.4, 3.4, -0.2, 1.1], ['billboard', -13, -15, 0.3, 1, 0.3], ['tower', 13, -16, -0.3], ['deadtree', 11, 2, 0, 1.1], ['bones', -11, 3, 0.8, 1]], 8);
        const C = RAIDERS.map(([id, t, x, z]) => Object.assign(car(id, t, x, z, -x * 0.012), { x, z })), D = [demon('baron', 'j0', 0, 0, 0, 0.9), demon('imp', 'j1', 0, 0, 0, 0.9), demon('imp', 'j2', 0, 0, 0, 0.9)], roof = [[0, 3, -0.4, 0], [-4.6, 2.1, -4.6, 1], [-4.2, 2.1, -3.6, 2]], puffs = [...Array(16)].map(() => add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 1), new THREE.MeshStandardMaterial({ color: 0xc08a58, roughness: 1 })))); let yell = false;
        return { views: { boss: { from: [-3.6, 1.1, 10.5, 0, 3.2, 0], to: [-2.0, 1.3, 9.0, 0, 3.5, 0], T: 9, fov: 46 }, charge: { from: [3.5, 0.9, 17, 0, 1.8, 0], to: [-2.5, 1.2, 18, 0, 1.9, 0], T: 9, fov: 44 } },
          update(time) { const run = key.endsWith('charge'); C.forEach((q, i) => { q.speed = run ? 22 : 0; q.boost = run && i % 2 === 1; q.o.position.set(q.x + (run ? Math.sin(time * 1.6 + i * 2) * 0.35 : 0), Math.abs(Math.sin(time * (run ? 15 : 9) + i)) * 0.045, q.z + (run ? Math.sin(time * 1.1 + i * 1.7) * 1.2 : 0)); }); D.forEach((d, i) => { const [x, y, z, c] = roof[i], q = C[c ? 1 : 0].o.position; d.o.position.set(x - C[c ? 1 : 0].x + q.x, y + q.y, z - C[c ? 1 : 0].z + q.z); d.act({ attack: (time * 0.7 + i * 0.4) % 1 > 0.55 ? 0.35 : 0 }); });
            puffs.forEach((m, i) => { const k = (time * 0.9 + i / puffs.length) % 1, q = C[i % C.length]; m.visible = run; m.position.set(q.o.position.x + Math.sin(i * 7) * 1.2, 0.4 + k * 2.2, q.o.position.z - 3.4 - k * 6); m.scale.setScalar(0.4 + k * 1.5 * (k > 0.75 ? (1 - k) * 4 : 1)); }); if (!yell && time > 0.3) { yell = true; env.sound('roar'); } } };
      },
      // 떨어지는 철문과 문밖에 남은 추격자들
      shut() {
        const { M, W } = waste([['rock', -17, 2, 0, 1.7], ['rock', 17, 1, 1, 1.8], ['drums', -7.6, 4.5, 0, 1, 0.9], ['drums', 7.8, 4.2, 1, 1, 0.9], ['tires', 9.4, 5.4]], 12), w = new MeshBuilder(), t = new MeshBuilder(), g = new MeshBuilder(), SH = [0x8a4a2a, 0x6f6a62, 0x5f6f68, 0x9a6a34];
        [-1, 1].forEach(e => { w.box([e * 7.6, 5, 0], [3.4, 10, 3.4], 0x8a8074); for (let i = 0; i < 4; i++) w.box([e * (11 + i * 3.2), 3.6 + (i % 2) * 0.8, 0], [3.3, 7.4 + (i % 2) * 1.6, 0.6], SH[i]); W.skull(t, e * 7.6, 5.6, 2, 3); g.box([e * 7.6, 8, 1.75], [1.1, 0.7, 0.1], 0xffb04a); for (let i = 0; i < 3; i++) w.geo(new THREE.ConeGeometry(0.25, 1.8, 6), 0x77736c, [e * (6.6 + i), 10.8, 0]); }); w.box([0, 9.4, 0], [13, 2, 2.6], 0x8a4322); W.skull(t, 0, 9.5, 1.7, 3.8); add(w.mesh(M.metal)); add(t.mesh(M.matte)); add(new THREE.Mesh(g.build(), M.glow));
        const d = new MeshBuilder(); for (let i = -3; i <= 3; i++) d.box([i * 1.68, 4, 0], [1.62, 8, 0.4], SH[(i + 3) % 4]); [1.3, 4, 6.7].forEach(y => { d.box([0, y, 0.3], [11.8, 0.45, 0.25], 0x4a4542); for (let i = -4; i <= 4; i++) d.geo(new THREE.ConeGeometry(0.13, 0.7, 6), 0x77736c, [i * 1.25, y, 0.7], [H, 0, 0]); }); const door = add(d.mesh(M.metal)), C = [['truck', 0x5d6b35, -2.6, 15], ['mini', 0xb5502a, 2.4, 14]].map(([id, c, x, z]) => Object.assign(car(id, c, x, z, Math.PI), { x, z })); let hit = false;
        return { views: { slam: { from: [-7, 2.0, 15.5, 0, 3.4, 0], to: [-4.6, 2.2, 13.8, 0, 3.6, 0], T: 9, fov: 50 } }, update(time) { const k = clamp((time - 0.5) / 0.5, 0, 1), s = smooth(time / 1.9); door.position.y = 7.6 * (1 - k * k); if (k >= 1 && !hit) { hit = true; env.sound('boom', 6); } const jolt = k >= 1 ? Math.exp(-(time - 1) * 6) * Math.sin(time * 60) * 0.12 : 0; door.position.x = jolt; C.forEach((q, i) => { q.speed = s < 1 ? 12 : 0; q.o.position.z = q.z - s * (i ? 7.6 : 7.2); q.o.position.x = q.x; q.o.rotation.x = s > 0.9 && s < 1 ? 0.04 : 0; }); } };
      },
      // 천문대의 문 너머
      summit() {
        sky(['#0b1230', '#23305e', '#5a4a86', '#c77a8a'], g => { const r = rng(5); g.fillStyle = '#fff'; for (let i = 0; i < 170; i++) { const s = r() * 1.7 + 0.4; g.beginPath(); g.arc(r() * 1024, r() * 330, s, 0, 7); g.fill(); } }); light('#a8b8ff', '#2a2440', 0.75, '#c8d4ff', 1.15, [-7, 11, 9], 13); ground(0x6f5a62, 160, 90); const b = new MeshBuilder(); b.geo(new THREE.CylinderGeometry(6, 6.5, 6, 20), 0x8b8494, [0, 3, -11]); b.geo(new THREE.SphereGeometry(6, 22, 10, 0, Math.PI * 2, 0, H), 0xb0a8b8, [0, 6, -11]); b.geo(new THREE.CylinderGeometry(6.25, 6.25, 0.5, 20), 0xffc815, [0, 6, -11]); b.tube([1.7, 11, -7.5], 0.75, 0.95, 7, 0x5a6478, 14, [-0.7, 0.2, 0]); b.geo(new THREE.TorusGeometry(2.25, 0.3, 8, 28), 0x4a4658, [0, 2.4, -4.2]); for (let i = 0; i < 5; i++) b.box([0, 0.06 * (5 - i), -3.7 + i * 0.35], [4.6, 0.12 * (5 - i), 0.36], 0x77708a); add(b.mesh(paint()));
        const p = portal(2.35, 0x59c3e8, 0x1a1050, 0, 2.4, -4.2), k = dawnKey(-0.2, 1.75, -0.4), other = dawnKey(0, 2.2, -4.0, 0xff5a7a), M = new THREE.MeshBasicMaterial({ color: 0x05040c }), shade = new THREE.Group(), bit = (g, y) => { const m = new THREE.Mesh(g, M); m.position.y = y; shade.add(m); }; bit(new THREE.SphereGeometry(0.28, 12, 8), 1.95); bit(new THREE.CylinderGeometry(0.22, 0.62, 1.7, 9), 0.85); shade.position.set(0, 0.75, -4.1); add(shade); const eye = glowMat(0xff5a7a, 2); [-0.1, 0.1].forEach(x => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), eye); m.position.set(x, 1.98, 0.27); shade.add(m); });
        hero(cast.me, -1.35, 0, 0.3, Math.PI - 0.35); hero(cast.pal, 1.45, 0, 0.6, Math.PI + 0.35); motes(70, 0xffd9b0, 0.08, [0, 4, 0, 22, 9, 14], [0.9, 0.2, 0]); let hit = false;
        return { views: { door: { from: [0.2, 3.4, 13, 0, 3.6, -6], to: [0, 2.2, 8.5, 0, 2.4, -4], T: 5, fov: 44 }, shade: { from: [0, 1.9, 6.2, 0, 2.0, -4], to: [0, 1.85, 4.4, 0, 2.1, -4], T: 7, fov: 44 } }, update(time) { p.material.uniforms.uT.value = time; k.position.y = 1.75 + Math.sin(time * 2) * 0.06; k.position.x += ((key.endsWith('shade') ? -0.85 : -0.2) - k.position.x) * 0.06; k.rotation.y = time * 1.4; const q = key.endsWith('shade') ? smooth((vt - 0.3) / 1.4) : 0; shade.visible = other.visible = q > 0.01; shade.scale.setScalar(0.6 + q * 0.4); other.position.set(0.95, 2.2 + Math.sin(time * 2) * 0.06, -3.95); other.scale.setScalar(0.01 + q * 0.95); other.rotation.y = -time * 1.4; if (q > 0.05 && !hit) { hit = true; env.sound('hole'); env.sound('lock'); } } };
      },
      // 보스 이름 카드
      throne() {
        sky(['#2a0608', '#8a1c14', '#ff7a2a']); light('#ff9a70', '#3a0a10', 0.75, '#ffd0a0', 1.6, [4, 8, 9], 10); lab(0x6a3a38); motes(60, 0xffa040, 0.1, [0, 2.5, 0, 10, 6, 9], [0, 1.6, 0]); const B = window.ApexStages.get(1).boss, d = demon(B.model, 'boss', 0, -1.6, 0, B.scale, B.tint);
        return { views: { rise: { from: [2.2, 0.7, 7.6, 0.6, 2.3, -1.6], to: [1.5, 0.6, 6.6, 0.6, 2.5, -1.6], T: 0.6, fov: 50 } }, update(time) { d.act({ attack: clamp(time * 0.75, 0, 0.42) }); if (!this.r) { this.r = 1; env.sound('roar'); } } };
      },
      plaza() {
        sky(['#3a1a30', '#b0402a', '#ffb05a'], streaks('rgba(40,10,20,.35)', 12, 2)); light('#ffb080', '#3a1c20', 0.75, '#ffd8a0', 1.6, [8, 16, 18], 18); ground(0x4a444a); const b = new MeshBuilder(); towers(b, 31, 10, (i, r) => [(i - 4.5) * 11 + r() * 3, -24 - r() * 8], [0x5a4a50, 0x6a5450]); add(b.mesh(paint(), false)); motes(70, 0xffa040, 0.22, [0, 6, 2, 26, 14, 16], [0, 2.4, 0]); const B = window.ApexStages.get(2).boss, d = demon(B.model, 'boss', 0, -2, 0, B.scale, B.tint);
        return { views: { rise: { from: [5, 1.2, 17, 1.8, 4.6, -2], to: [3.4, 1.0, 14.6, 1.8, 5, -2], T: 0.6, fov: 52 } }, update(time) { d.act({ aim: true, recoil: Math.max(0, Math.sin(time * 9)) * 0.6 }); if (!this.r) { this.r = 1; env.sound('roar'); } } };
      },
      // 4장: 문 양쪽에서 열쇠가 돌고, 낫을 든 벌레가 들어온다
      hatch() {
        sky(['#160a1c', '#3a1434', '#7a2f4a']); light('#ffb0c0', '#3a1830', 0.8, '#ffd0a0', 1.5, [3, 8, 9], 11); ground(0x5a4a58, 60, 60); const b = new MeshBuilder(); [-1, 1].forEach(s => { b.box([s * 3.1, 3, -4], [1.1, 6, 1.6], 0x4a4658); b.box([s * 7.4, 3.4, -4.4], [7.6, 6.8, 0.8], 0x6a6478); b.box([s * 3.1, 3, -3.1], [0.3, 5, 0.2], 0xffc815); }); b.box([0, 6.3, -4], [7.4, 1.2, 1.8], 0x4a4658); add(b.mesh(paint()));
        const L = [-1, 1].map(s => { const d = new MeshBuilder(); d.box([0, 2.85, 0], [2.6, 5.7, 0.4], 0x77708a); d.box([0, 2.85, 0.24], [1.7, 4.4, 0.12], 0x5a5470); d.box([-s * 1.15, 2.85, 0.28], [0.16, 5.2, 0.12], 0xff5a7a); return add(d.mesh(paint())); }), p = portal(3.4, 0xff4a8a, 0x3a0a3a, 0, 2.9, -7), k = dawnKey(-0.45, 1.9, -3.1), o = dawnKey(0.45, 1.9, -3.1, 0xff5a7a), a = hero(cast.me, -1.7, 0, 1.3, Math.PI - 0.3), c = hero(cast.pal, 1.9, 0, 1.7, Math.PI + 0.3), D = [['ripper', -0.9], ['ripper', 0.9], ['ripper', 0], ['spitter', -1.5], ['ripper', 1.6], ['ripper', -2], ['hulk', 0.2], ['ripper', 1.1]].map(([n, x], i) => ({ d: demon(n, `t${i}`, x, -9), x, i })); motes(50, 0xff9ac0, 0.08, [0, 3, 0, 12, 6, 9], [0, 0.4, 0.5]); let hit = false;
        return { views: { keys: { from: [1.6, 1.6, 2.8, 0, 2.3, -3.4], to: [0.9, 1.8, 1.9, 0, 2.2, -3.4], T: 6, fov: 48 }, swarm: { from: [0.3, 1.2, 6.8, 0, 1.6, -3], to: [-0.5, 1.5, 7.8, 0, 1.5, -3], T: 8, fov: 48 } }, update(time) { const sw = key.endsWith('swarm'), q = sw ? smooth(vt / 0.9) : 0; p.material.uniforms.uT.value = time; [k, o].forEach((m, i) => { m.visible = !sw; m.rotation.z = smooth((time - 1) / 1.2) * (i ? -1.57 : 1.57); }); L.forEach((m, i) => { m.position.set((i ? 1 : -1) * (1.32 + q * 2.5), 0, -3.9); }); if (sw && !hit) { hit = true; env.sound('unlock'); env.sound('screech'); } a.pose('idle', { aim: sw }); c.pose('idle', { aim: sw });
          D.forEach(({ d, x, i }) => { const t0 = Math.max(0, sw ? vt - 0.5 - i * 0.28 : 0), z = Math.min(i === 6 ? -3.4 : -0.7 - (i % 3) * 0.9, -9 + t0 * 5.5); d.o.visible = sw; d.o.position.set(x * (1 + Math.max(0, z + 4) * 0.16), 0, z); d.act({ speed: z < -1.8 && z > -8.9 ? 6 : 0, attack: ((time * 0.7 + i * 0.37) % 1) * 0.44 }); }); } };
      },
      // 군락 안. 벽과 바닥이 모두 살이다
      nest() {
        nestSet(); const a = hero(cast.me, -1.3, 0, 2.2, Math.PI - 0.25), c = hero(cast.pal, 1.3, 0, 2.6, Math.PI + 0.25), D = [['ripper', -4.5, -6, 0.6], ['ripper', 4.2, -7, -0.5], ['brood', 0, -11, 0]].map(([n, x, z, ry], i) => demon(n, `n${i}`, x, z, ry));
        return { views: { wide: { from: [0, 2.2, 9.5, 0, 2.6, -6], to: [0, 1.9, 7.2, 0, 2.4, -6], T: 12, fov: 52 }, quiet: { from: [-2.4, 1.4, -1.6, 0, 1.2, 2.4], to: [-1.6, 1.5, -2.2, 0, 1.2, 2.4], T: 9, fov: 44 } }, update() { const q = key.endsWith('quiet'); a.o.rotation.y = q ? Math.PI + 0.15 : Math.PI - 0.25; c.o.rotation.y = q ? Math.PI - 0.15 : Math.PI + 0.25; D.forEach((d, i) => { d.o.visible = !q; if (i === 2) d.o.position.y = 1; d.act({}); }); } };
      },
      // 4장 보스 이름 카드
      brood() {
        nestSet(); const B = window.ApexStages.get(4).boss, d = demon(B.model, 'boss', 0, -2, 0, 1.15, B.tint);
        return { views: { rise: { from: [3.0, 0.8, 7.4, 1.1, 2.4, -1.6], to: [2.2, 0.7, 6.2, 1.1, 2.6, -1.6], T: 0.6, fov: 52 } }, update(time) { d.act({ attack: clamp(time * 0.75, 0, 0.42) }); if (!this.r) { this.r = 1; env.sound('roar'); } } };
      },
      // 5장: 깨진 알이 놓인 정글
      jungle() {
        sky(['#1f5a5c', '#5a9a72', '#b8d890', '#dcecb0'], streaks('rgba(240,250,210,.35)', 9, 4)); light('#dcf0c8', '#3a4a2a', 0.8, '#fff0c0', 1.35, [8, 12, 9], 13); ground(0x46603a, 120, 90); const b = new MeshBuilder(), r = rng(23), G = [0x2f7430, 0x3f8a2c, 0x5a9c2e, 0x24623a], ball = (x, y, z, w, h, c) => b.geo(new THREE.IcosahedronGeometry(1, 1).scale(w, h, w), c, [x, y, z]);
        b.box([0, 0.01, -8], [4.6, 0.06, 60], 0x7a5a38);
        for (let i = 0; i < 34; i++) { const s = i % 2 ? 1 : -1, x = s * (5.5 + r() * 15), z = 2 - r() * 34, h = 8 + r() * 7; b.geo(new THREE.CylinderGeometry(0.34, 0.75, h, 8), 0x6a4a30, [x, h / 2, z]); for (let k = 0; k < 3; k++) ball(x + r() * 4 - 2, h + r() * 1.6, z + r() * 4 - 2, 2.4 + r(), 1.5 + r() * 0.5, G[(i + k) % 4]); }
        for (let i = 0; i < 46; i++) { const s = i % 2 ? 1 : -1, x = s * (3.1 + r() * 7), z = 5 - r() * 26; for (let k = 0; k < 5; k++) { const a = k * 1.256 + i; b.geo(new THREE.ConeGeometry(0.16, 1.3, 4), G[i % 4], [x + Math.sin(a) * 0.4, 0.5, z + Math.cos(a) * 0.4], [Math.cos(a) * 0.8, 0, -Math.sin(a) * 0.8]); } }
        const shell = new THREE.SphereGeometry(0.62, 12, 8, 0, Math.PI * 2, H * 0.9, H * 1.1); b.geo(shell, 0xd8a890, [0.3, 0.62, 3.4]); for (let i = 0; i < 7; i++) { const a = i * 0.9; b.geo(new THREE.ConeGeometry(0.17, 0.34, 3), 0xe8c0a8, [0.3 + Math.sin(a) * 0.56, 0.78, 3.4 + Math.cos(a) * 0.56]); } for (let i = 0; i < 7; i++) b.geo(new THREE.CylinderGeometry(0.1 + i * 0.04, 0.1 + i * 0.04, 0.03, 8), 0x3a2a1c, [(i % 2 ? 0.25 : -0.25) * (1 + i * 0.2), 0.055, 2.2 - i * 1.5]);
        add(b.mesh(paint())); motes(60, 0xeaffa0, 0.09, [0, 2.5, 0, 16, 5, 16], [0.15, 0.1, 0]); const a = hero(cast.me, -1.5, 0, 0.6, 0), c = hero(cast.pal, 1.7, 0, 0.2, 0);
        return { views: { egg: { from: [1.9, 1.5, 7.4, 0.3, 1.25, 2.8], to: [1.3, 1.3, 6.5, 0.3, 1.2, 2.8], T: 9, fov: 44 }, wide: { from: [0, 2.2, 8.5, 0, 2.4, -6], to: [0, 1.9, 6.4, 0, 2.3, -6], T: 11, fov: 52 }, crew: { from: [0.3, 1.45, 5.4, 0, 1.3, 0], to: [0, 1.5, 4.6, 0, 1.3, 0], T: 9, fov: 42 } }, update() { const k = key.endsWith('crew'), back = key.endsWith('wide'); a.o.rotation.y = back ? Math.PI - 0.15 : k ? 0.2 : 0.55; c.o.rotation.y = back ? Math.PI + 0.15 : k ? -0.2 : -0.4; } };
      },
      // 여제가 쓰러진 사막
      dunes() {
        waste([['rock', -13, -9, 0, 1.9], ['rock', 15, -12, 1, 2.2], ['bones', -8, -3, 0.6, 1.1], ['cactus', 9, -2, 0, 1.2], ['cactus', -12, 2, 0, 1.1], ['rock', 20, 1, 0.5, 1.5]], 9); motes(60, 0xffdca0, 0.1, [0, 2, 0, 22, 5, 16], [2.4, 0.1, 0]);
        const B = window.ApexStages.get(5).boss, d = demon(B.model, 'boss', 2, -9, 0.5, B.scale, B.tint); d.o.rotation.set(0, 0.5, Math.PI * 0.94); d.o.position.y = 3.1; const a = hero(cast.me, -1.4, 0, 3.4, 0.25), c = hero(cast.pal, 0.9, 0, 3.7, -0.3); // 뒤집혀 누웠다
        return { views: { quiet: { from: [1.4, 1.4, 8.6, -0.2, 1.3, 2], to: [0.4, 1.45, 7.9, -0.2, 1.3, 2], T: 10, fov: 44 }, wide: { from: [-8, 4, 14, 0, 2, -4], to: [-5, 3.4, 15, 0, 2.2, -4], T: 11, fov: 48 } }, update() {} };
      },
      // 5장 보스 이름 카드
      empress() {
        waste([['rock', -12, -9, 0, 2], ['rock', 12, -10, 1, 2.1], ['bones', 8, -3, 0.8, 1]], 6); motes(60, 0xffd090, 0.14, [0, 2, 0, 18, 6, 12], [3, 0.4, 0]); const B = window.ApexStages.get(5).boss, d = demon(B.model, 'boss', 0, -3, 0, B.scale, B.tint);
        return { views: { rise: { from: [-2.4, 2.2, 12.4, -2.6, 1.5, -2], to: [-2.0, 1.8, 11.2, -2.4, 1.4, -2], T: 0.6, fov: 54 } }, update(time) { const k = smooth(time / 0.5); d.o.position.y = -5 * (1 - k); d.act({ attack: clamp(time * 0.75, 0, 0.42) }); if (!this.r) { this.r = 1; env.sound('roar'); } } };
      }
    };

    /* ------------------------------ 진행 ------------------------------ */
    // 무대를 치운다. 배우와 차는 다음 장면에서 다시 쓰므로 떼어 두기만 한다
    function clear() {
      if (!root) return; pool.forEach(a => { const o = a.o || a.root; if (o.parent) o.parent.remove(o); }); root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && (o.material.isShaderMaterial || o.isPoints || o.material.map)) { if (o.material.map && o.material.map !== dotTex) o.material.map.dispose(); o.material.dispose(); } }); scene.remove(root); root = null; live = []; set = null;
    }
    function show(name, v, people) {
      cast = people; if (!set || set.name !== name) { clear(); root = new THREE.Group(); scene.add(root); set = SCENES[name](); set.name = name; t = 0; } view = set.views[v]; key = `${name}-${v}`; vt = 0; render(0.001);
    }
    function render(dt) {
      if (!set) return; t += dt; vt += dt; const asp = innerWidth / innerHeight, k = smooth(vt / view.T), a = view.from, b = view.to, m = i => a[i] + (b[i] - a[i]) * k, f = view.fov || 38;
      cam.aspect = asp; cam.fov = asp < 1.45 ? Math.min(82, 2 * Math.atan(Math.tan(f * Math.PI / 360) * 1.45 / asp) * 180 / Math.PI) : f; cam.updateProjectionMatrix(); cam.position.set(m(0), m(1), m(2)); cam.lookAt(m(3), m(4), m(5)); cam.updateMatrixWorld();
      scene.updateMatrixWorld(); set.update(t, dt); live.forEach(fn => fn(t, dt)); env.draw(scene, cam);
    }
    return { show, render, hide: clear, get key() { return key; } };
  }
  window.ApexStoryScenes = { createStage };
})();
