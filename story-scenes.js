/* =========================================================================
   STORY SCENES — 컷신에 쓰는 작은 3D 무대. 게임의 캐릭터·보스·지프·미니카 모델을 그대로 세운다.
   - 장면 하나 = SCENES 의 함수. 무대를 만들고 { views, update } 를 돌려준다.
     views: 카메라. from → to 로 T 초 동안 움직인다. 숫자 여섯 개는 [카메라 x y z, 바라보는 곳 x y z]
     update(t, dt): 매 프레임 움직임. t 는 장면이 시작된 뒤의 시간(초)
   - 좌표: 캐릭터와 차의 앞 = +Z, 단위 m. 눈 마을 장면(clean: true)은 레이싱처럼 빗금 없는 맑은 화면으로 그린다.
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
    // 떠다니는 불티나 눈. v: 초당 움직임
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
    /* 눈 마을 */
    function snowland(seed, hills = true) {
      const M = window.ApexRaceLook.materials(), b = new MeshBuilder(), r = rng(seed); b.box([0, -0.25, 0], [160, 0.5, 160], 0xf2f7ff); if (hills) for (let i = 0; i < 11; i++) { const x = (i - 5) * 15 + r() * 6, h = 16 + r() * 20; b.geo(new THREE.ConeGeometry(12 + r() * 6, h, 7), 0x8fa6c8, [x, h / 2 - 2, -58 - r() * 14], [0, r() * 6, 0]); b.geo(new THREE.ConeGeometry(5.5, h * 0.42, 7), 0xffffff, [x, h * 0.8 - 2 + 0.6, -58 + 1], [0, r() * 6, 0]); } add(b.mesh(M.snow, false)); return { M, r };
    }
    function trees(M, list) { const b = new MeshBuilder(); list.forEach(([x, z, s = 1]) => { b.geo(new THREE.CylinderGeometry(0.16 * s, 0.22 * s, 0.9 * s, 8), 0x7a5236, [x, 0.4 * s, z]); [0, 1, 2].forEach(i => { b.geo(new THREE.ConeGeometry((1.3 - i * 0.3) * s, 1.5 * s, 10), 0x2f8a63, [x, (1.4 + i * 0.85) * s, z]); b.geo(new THREE.ConeGeometry((0.85 - i * 0.2) * s, 0.8 * s, 10), 0xffffff, [x, (1.8 + i * 0.85) * s, z]); }); }); add(b.mesh(M.matte)); }
    function houses(M, list) {
      const b = new MeshBuilder(), g = new MeshBuilder(), { round, gable } = window.ApexRaceShapes, W = [0xffd9a0, 0xf7a58c, 0xa8d8c8, 0xf3e3c4, 0xc7b6e8]; list.forEach(([x, z, ry = 0], i) => { [b, g].forEach(q => q.at(x, 0, z, ry)); b.geo(round(4.2, 2.8, 4, 0.12), W[i % 5], [0, 1.4, 0]); b.geo(gable(4.2, 2, 3.9), W[i % 5], [0, 2.75, 0]); [-1, 1].forEach(s => b.geo(round(3.5, 0.34, 4.9, 0.15), 0xffffff, [s * 1.28, 3.72, 0], [0, 0, -s * 0.76])); b.geo(round(0.7, 1.6, 0.7, 0.08), 0xa8604a, [1.1, 4.4, -0.8]); b.geo(round(0.95, 1.7, 0.16, 0.06), 0x8a4a34, [0, 0.9, 2.03]); [-1.35, 1.35].forEach(q => { b.geo(round(1, 1, 0.12, 0.05), 0xffffff, [q, 1.6, 2.02]); g.geo(round(0.76, 0.76, 0.14, 0.04), 0xffdf7a, [q, 1.6, 2.04]); }); }); add(b.mesh(M.matte)); add(new THREE.Mesh(g.build(), M.glow));
    }
    function lights(M, x0, x1, y, z) { const g = new MeshBuilder(), C = [0xff5a4a, 0xffc83a, 0x4fd17a, 0x4aa8ff, 0xff7ac8]; for (let i = 0; i <= 18; i++) { const k = i / 18; g.geo(new THREE.SphereGeometry(0.13, 8, 6), C[i % 5], [x0 + (x1 - x0) * k, y - Math.sin(k * Math.PI) * 1.1, z]); } add(new THREE.Mesh(g.build(), M.glow)); }
    function banner(M, text, w, x, y, z, ry = 0) {
      const c = document.createElement('canvas'); c.width = 1024; c.height = 160; const g = c.getContext('2d'); g.fillStyle = '#ff4b3a'; g.fillRect(0, 0, 1024, 160); for (let i = 0; i < 32; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#fff' : '#22252d'; g.fillRect(i * 32, j * 14, 32, 14); g.fillRect(i * 32, 132 + j * 14, 32, 14); } g.fillStyle = '#fff'; g.font = "74px 'Black Han Sans', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 512, 84); const tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 4;
      const m = add(new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.156), new THREE.MeshBasicMaterial({ map: tx, side: THREE.DoubleSide }))); m.position.set(x, y, z); m.rotation.y = ry; const b = new MeshBuilder(); [-1, 1].forEach(s => b.tube([x + s * (w / 2 + 0.12), y / 2 + 0.3, z], 0.12, 0.12, y + 1.2, 0xd8453a, 10, [H, 0, 0])); add(b.mesh(M.matte));
    }
    const snowSky = () => sky(['#3f8fe0', '#8cc6f5', '#ffe6cf', '#ffd3b8']), snowSun = () => light('#dcebff', '#b9c6e4', 0.75, '#fff0d6', 1.5, [9, 16, 12], 14);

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
      // 멈춘 지프와 눈 덮인 산
      gate() {
        sky(['#2f5f9e', '#8fb6d8', '#ffd0a8', '#ff9f6a']); light('#d6e4ff', '#5a4a4a', 0.8, '#ffdcb0', 1.4, [-8, 12, 9], 14); ground(0x6e6a6c, 200, 200); const b = new MeshBuilder(), r = rng(15);
        for (let i = 0; i < 9; i++) { const x = (i - 4) * 17 + r() * 6, h = 24 + r() * 22; b.geo(new THREE.ConeGeometry(15, h, 6), 0x6d84aa, [x, h / 2 - 2, -80], [0, r() * 6, 0]); b.geo(new THREE.ConeGeometry(6.6, h * 0.42, 6), 0xf4f9ff, [x, h * 0.79 - 1.4, -79], [0, r() * 6, 0]); } b.geo(new THREE.ConeGeometry(17, 40, 7), 0x7a92b8, [4, 18, -66]); b.geo(new THREE.ConeGeometry(7.2, 17, 7), 0xf4f9ff, [4, 30.2, -65.6]); b.geo(new THREE.CylinderGeometry(2.6, 2.9, 4.4, 14), 0x9a8f86, [4, 37.4, -65.6]); b.geo(new THREE.SphereGeometry(2.7, 16, 10), 0xffc815, [4, 39.8, -65.6]);
        [-1, 1].forEach(s => { b.box([s * 9, 4.5, -7], [4, 9, 4], 0x837a78); b.box([s * 9, 9.3, -7], [4.6, 0.7, 4.6], 0xffc815); b.box([s * 9, 5, -4.9], [2.2, 3, 0.2], 0xd8453a); }); for (let i = 0; i < 26; i++) b.rock([(r() - 0.5) * 24, 0.1, -9 + r() * 7], 0.4 + r() * 1.0, i % 3 ? 0x7d7472 : 0x6a3a34, r); b.box([0, 0.02, 10], [7, 0.04, 40], 0x4c4a50); add(b.mesh(paint()));
        const j = jeep(-1.6, -0.6, Math.PI - 0.55), a = hero(cast.me, 1.5, 0, 1.0, -0.2), c = hero(cast.pal, 0.35, 0, 1.9, -0.75), S = [...Array(9)].map(() => add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), new THREE.MeshStandardMaterial({ color: 0x55525a, roughness: 1 })))); j.update(0, 0, 0, 0); motes(60, 0xffffff, 0.13, [0, 5, -4, 26, 10, 24], [0.6, -1.2, 0]);
        return { views: { jeep: { from: [1.4, 1.5, 8.6, 0, 1.15, 0], to: [0.7, 1.6, 7.4, 0, 1.15, 0], T: 9, fov: 40 }, mountain: { from: [0.9, 1.2, 9.6, 1, 2.6, -8], to: [1.1, 1.0, 10.4, 1.6, 9, -30], T: 5, fov: 54 } },
          update(time) { const f = new THREE.Vector3(0, 1.3, 1.9).applyMatrix4(j.root.matrixWorld); S.forEach((m, i) => { const k = (time * 0.32 + i / S.length) % 1; m.position.set(f.x + Math.sin(i * 3 + time) * 0.25 * k + k * 0.7, f.y + k * 3.6, f.z); m.scale.setScalar((0.3 + k * 1.7) * (k > 0.8 ? (1 - k) * 5 : 1)); }); if (key.endsWith('mountain')) { a.o.rotation.y = Math.PI - 0.15; c.o.rotation.y = Math.PI + 0.2; } } };
      },
      // 겨울 축제 마을
      village: Object.assign(() => {
        snowSky(); snowSun(); const { M } = snowland(3); houses(M, [[-10, -9, 0.35], [-15, -2, 0.9], [10, -9, -0.35], [15.5, -2, -0.9], [-4.6, -15, 0.1], [5, -15, -0.1]]); trees(M, [[-18, -10, 1.6], [18, -10, 1.7], [-9, 2.5, 1.1], [9.5, 3, 1.2], [-20, 4, 1.8], [20, 5, 1.7], [0, -19, 1.8], [-13, 8, 1.4], [13, 9, 1.4]]); lights(M, -9, 9, 6.4, -4.6); lights(M, -9.5, 9.5, 5.6, -8);
        const b = new MeshBuilder(); b.box([0, 0.02, 2], [8.6, 0.05, 40], 0xaab4c8); for (let i = 0; i < 10; i++) for (let k = 0; k < 2; k++) b.box([(i - 4.5) * 0.86, 0.06, -1.6 + k * 0.86], [0.86, 0.03, 0.86], (i + k) % 2 ? 0x22252d : 0xffffff); add(b.mesh(M.matte, false)); banner(M, '겨울 축제 레이스', 8.8, 0, 5.1, -2.4); motes(110, 0xffffff, 0.12, [0, 6, 2, 34, 12, 30], [0.4, -1.3, 0.1]);
        const bus = car('bus', 0x2fb3c6, -2.4, 1.2, 0.35), mini = car('mini', undefined, 1.9, 2.2, -0.12), red = car('sport', 0x8a5be8, 2.4, -3.6, 0), truck = car('truck', 0x4f9e55, -1.7, -6.4, 0), pol = car('police', undefined, 2.3, -9, 0), C = [bus, mini, red, truck, pol], a = hero(cast.me, 0.1, 0, 3.7, -0.15), c = hero(cast.pal, 3.6, 0, 3.4, -0.5);
        return { views: { wide: { from: [-13, 9, 25, 0, 2.6, -5], to: [6, 5.5, 21, 0, 2.6, -4], T: 9, fov: 42 }, granny: { from: [-6, 2.0, 8.6, -2.3, 1.45, 1.2], to: [-5.2, 1.7, 7.4, -2.3, 1.5, 1.2], T: 9, fov: 40 }, grid: { from: [4.8, 1.9, 9.6, 1.0, 1.3, 1.5], to: [3.0, 1.8, 8.6, 1.0, 1.35, 1.5], T: 10, fov: 42 } },
          update(time) { C.forEach((q, i) => { q.o.position.y = Math.abs(Math.sin(time * 9 + i)) * 0.035; }); if (key.endsWith('granny')) bus.o.rotation.z = Math.sin(time * 14) * 0.015; } };
      }, { clean: true }),
      // 산마루에서 내려다보는 추격대
      hill() {
        sky(['#2a1a34', '#7a3048', '#e06a40', '#ffb870'], streaks('rgba(30,10,26,.35)', 14, 3)); light('#ffb090', '#3a4468', 0.75, '#ff9a60', 1.5, [6, 9, 10], 12); ground(0xd6def0, 200, 90); const b = new MeshBuilder(), r = rng(6); for (let i = 0; i < 9; i++) { const h = 16 + r() * 14; b.geo(new THREE.ConeGeometry(11, h, 6), 0x5a5570, [(i - 4) * 14, h / 2 - 3, -46], [0, r() * 6, 0]); } for (let i = 0; i < 14; i++) b.rock([(r() - 0.5) * 22, 0.1, 2 + r() * 2], 0.4 + r() * 0.7, 0xa9b4cc, r); add(b.mesh(paint()));
        const D = [['baron', 0, -1.6, 1.15], ['imp', -2.1, 0.2, 1], ['imp', 2.3, 0, 1], ['pinky', -4.2, -0.8, 1], ['pinky', 4.4, -0.6, 1], ['imp', -5.8, -2.6, 1], ['imp', 6.2, -2.4, 1]].map(([k, x, z, s], i) => demon(k, `w${i}`, x, z, -x * 0.05, s)); motes(80, 0xffffff, 0.1, [0, 4, 2, 26, 9, 16], [1.8, -1.1, 0]);
        return { views: { watch: { from: [-3.2, 0.7, 9, 0, 1.7, -1], to: [2.4, 0.9, 8, 0, 1.7, -1], T: 9, fov: 46 } }, update(time) { D.forEach((d, i) => d.act({ speed: 0, attack: i === 0 && time > 0.8 && time < 2 ? (time - 0.8) / 1.2 : 0 })); if (!this.r && time > 0.8) { this.r = 1; env.sound('roar'); } } };
      },
      // 차 세 대를 싣고 떠나는 막차
      train: Object.assign(() => {
        snowSky(); snowSun(); const { M } = snowland(9), land = new THREE.Group(), LEN = 60, { round, cyl } = window.ApexRaceShapes; [0, 1, 2].forEach(q => { const keep = root; root = new THREE.Group(); const r = rng(12); trees(M, [...Array(12)].map((_, i) => [i * 5 - 30 + r() * 3, -5.5 - r() * 13, 1 + r()])); const b = new MeshBuilder(); for (let x = -30; x < 30; x += 1.5) b.box([x, 0.06, 0], [0.4, 0.12, 3], 0x8a5a3c); [-0.9, 0.9].forEach(z => b.box([0, 0.2, z], [60, 0.14, 0.14], 0xc4ccd8)); root.add(b.mesh(M.matte)); const g = root; root = keep; g.position.x = q * LEN; land.add(g); }); add(land);
        const tr = add(new THREE.Group()), b = new MeshBuilder(), wheel = (x, r) => [-1, 1].forEach(s => b.geo(cyl(r, r, 0.22, 18), 0x30343c, [x, r + 0.22, s * 0.95], [H, 0, 0]));
        b.geo(cyl(0.95, 0.95, 3.6, 22), 0xe2483c, [8.6, 1.95, 0], [0, 0, H]); b.geo(cyl(1.02, 1.02, 0.24, 22), 0xffc83a, [10.2, 1.95, 0], [0, 0, H]); b.geo(cyl(0.4, 0.26, 1.3, 14), 0x30343c, [9.5, 3.4, 0]); b.geo(round(2, 2.7, 2.4, 0.14), 0x2f6fc4, [6, 2.2, 0]); b.geo(round(2.4, 0.28, 2.8, 0.12), 0xffffff, [6, 3.7, 0]); b.geo(round(6.4, 0.4, 2.1, 0.1), 0x30343c, [7.9, 0.85, 0]); b.geo(new THREE.ConeGeometry(1.1, 1, 4), 0xffc83a, [11.3, 0.65, 0], [0, H / 2, -H]); [5.6, 7.4, 8.9, 10.2].forEach(x => wheel(x, 0.45));
        [0.6, -5.4, -11.4].forEach(x => { b.geo(round(5.5, 0.34, 2.7, 0.1), 0x9a6638, [x, 0.95, 0]); b.box([x + 3.1, 0.8, 0], [0.8, 0.14, 0.2], 0x30343c); [-1.8, 1.8].forEach(q => wheel(x + q, 0.33)); }); tr.add(b.mesh(M.matte));
        [['mini', undefined, 0.6], ['bus', 0x2fb3c6, -5.4], ['truck', 0x4f9e55, -11.4]].forEach(([id, c, x]) => { car(id, c, x, 0, H, tr).o.position.y = 1.12; }); const puff = window.ApexRaceLook.clean(new THREE.MeshStandardMaterial({ color: 0xf4f7ff, roughness: 1 })), S = [...Array(10)].map(() => add(new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), puff))); motes(90, 0xffffff, 0.12, [0, 6, 4, 40, 12, 24], [-7, -1.2, 0]); let honk = false;
        return { views: { ride: { from: [12.5, 3.2, 13, 2, 2, 0], to: [-3, 3.6, 14.5, -2, 1.9, 0], T: 9, fov: 44 } }, update(time) { land.children.forEach((g, i) => { g.position.x = (i - 1) * LEN + 30 - (time * 9) % LEN; }); tr.position.y = Math.abs(Math.sin(time * 8)) * 0.03; S.forEach((m, i) => { const k = (time * 0.6 + i / S.length) % 1; m.position.set(9.5 - k * 9, 4.2 + k * 2.6 + Math.sin(i * 2) * 0.3, Math.sin(i * 5) * 0.4 * k); m.scale.setScalar(0.4 + k * 1.9 * (k > 0.8 ? (1 - k) * 5 : 1)); }); if (!honk && time > 0.4) { honk = true; env.blip(392, 0.7, 0.09); env.blip(494, 0.7, 0.09); } } };
      }, { clean: true }),
      // 빈 결승선에 도착한 추격대
      empty: Object.assign(() => {
        snowSky(); snowSun(); const { M } = snowland(3); houses(M, [[-10, -9, 0.35], [10, -9, -0.35], [-4.6, -15, 0.1], [5, -15, -0.1]]); trees(M, [[-9, 0, 1.2], [9.5, 0, 1.3], [-16, -4, 1.6], [16, -4, 1.7]]); const b = new MeshBuilder(); b.box([0, 0.02, 2], [8.6, 0.05, 40], 0xaab4c8); for (let i = 0; i < 10; i++) for (let k = 0; k < 2; k++) b.box([(i - 4.5) * 0.86, 0.06, 2.8 + k * 0.86], [0.86, 0.03, 0.86], (i + k) % 2 ? 0x22252d : 0xffffff); add(b.mesh(M.matte, false)); banner(M, '축제는 끝났습니다', 8.8, 0, 5.1, -2.4); motes(90, 0xffffff, 0.12, [0, 5, 2, 24, 10, 20], [0.3, -1, 0]);
        const D = [['baron', 0, 0, 1.1], ['imp', -2, 1.2, 1], ['imp', 2.2, 1.1, 1], ['pinky', -3.8, -0.4, 1]].map(([k, x, z, s], i) => demon(k, `w${i}`, x, z, 0, s));
        return { views: { line: { from: [0.6, 1.7, 10.6, -1.8, 2.7, 0], to: [-1, 1.8, 11.4, -2, 2.6, 0], T: 7, fov: 52 } }, update(time) { D.forEach((d, i) => { d.o.position.z = [0, 1.2, 1.1, -0.4][i] - (1 - smooth(time / 1.2)) * 7; d.act({ speed: time < 1.2 ? 6 : 0 }); if (time > 1.3) d.o.rotation.y = Math.sin((time - 1.3) * 2.2 + i * 1.7) * 0.75; }); } };
      }, { clean: true }),
      // 천문대의 문 너머
      summit() {
        sky(['#0b1230', '#23305e', '#5a4a86', '#c77a8a'], g => { const r = rng(5); g.fillStyle = '#fff'; for (let i = 0; i < 170; i++) { const s = r() * 1.7 + 0.4; g.beginPath(); g.arc(r() * 1024, r() * 330, s, 0, 7); g.fill(); } }); light('#a8b8ff', '#2a2440', 0.75, '#c8d4ff', 1.15, [-7, 11, 9], 13); ground(0xc9d4ec, 160, 90); const b = new MeshBuilder(); b.geo(new THREE.CylinderGeometry(6, 6.5, 6, 20), 0x8b8494, [0, 3, -11]); b.geo(new THREE.SphereGeometry(6, 22, 10, 0, Math.PI * 2, 0, H), 0xb0a8b8, [0, 6, -11]); b.geo(new THREE.CylinderGeometry(6.25, 6.25, 0.5, 20), 0xffc815, [0, 6, -11]); b.tube([1.7, 11, -7.5], 0.75, 0.95, 7, 0x5a6478, 14, [-0.7, 0.2, 0]); b.geo(new THREE.TorusGeometry(2.25, 0.3, 8, 28), 0x4a4658, [0, 2.4, -4.2]); for (let i = 0; i < 5; i++) b.box([0, 0.06 * (5 - i), -3.7 + i * 0.35], [4.6, 0.12 * (5 - i), 0.36], 0x77708a); add(b.mesh(paint()));
        const p = portal(2.35, 0x59c3e8, 0x1a1050, 0, 2.4, -4.2), k = dawnKey(-0.2, 1.75, -0.4), other = dawnKey(0, 2.2, -4.0, 0xff5a7a), M = new THREE.MeshBasicMaterial({ color: 0x05040c }), shade = new THREE.Group(), bit = (g, y) => { const m = new THREE.Mesh(g, M); m.position.y = y; shade.add(m); }; bit(new THREE.SphereGeometry(0.28, 12, 8), 1.95); bit(new THREE.CylinderGeometry(0.22, 0.62, 1.7, 9), 0.85); shade.position.set(0, 0.75, -4.1); add(shade); const eye = glowMat(0xff5a7a, 2); [-0.1, 0.1].forEach(x => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), eye); m.position.set(x, 1.98, 0.27); shade.add(m); });
        hero(cast.me, -1.35, 0, 0.3, Math.PI - 0.35); hero(cast.pal, 1.45, 0, 0.6, Math.PI + 0.35); motes(70, 0xdfe9ff, 0.09, [0, 4, 0, 22, 9, 14], [0.9, -0.8, 0]); let hit = false;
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
      }
    };

    /* ------------------------------ 진행 ------------------------------ */
    // 무대를 치운다. 배우와 차는 다음 장면에서 다시 쓰므로 떼어 두기만 한다
    function clear() {
      if (!root) return; pool.forEach(a => { const o = a.o || a.root; if (o.parent) o.parent.remove(o); }); root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && (o.material.isShaderMaterial || o.isPoints || o.material.map)) { if (o.material.map && o.material.map !== dotTex) o.material.map.dispose(); o.material.dispose(); } }); scene.remove(root); root = null; live = []; set = null;
    }
    function show(name, v, people) {
      cast = people; if (!set || set.name !== name) { clear(); root = new THREE.Group(); scene.add(root); const make = SCENES[name]; set = make(); set.name = name; set.clean = !!make.clean; t = 0; } view = set.views[v]; key = `${name}-${v}`; vt = 0; render(0.001);
    }
    function render(dt) {
      if (!set) return; t += dt; vt += dt; const asp = innerWidth / innerHeight, k = smooth(vt / view.T), a = view.from, b = view.to, m = i => a[i] + (b[i] - a[i]) * k, f = view.fov || 38;
      cam.aspect = asp; cam.fov = asp < 1.45 ? Math.min(82, 2 * Math.atan(Math.tan(f * Math.PI / 360) * 1.45 / asp) * 180 / Math.PI) : f; cam.updateProjectionMatrix(); cam.position.set(m(0), m(1), m(2)); cam.lookAt(m(3), m(4), m(5)); cam.updateMatrixWorld();
      scene.updateMatrixWorld(); set.update(t, dt); live.forEach(fn => fn(t, dt)); env.draw(scene, cam, set.clean);
    }
    return { show, render, hide: clear, get key() { return key; } };
  }
  window.ApexStoryScenes = { createStage };
})();
