/* =========================================================================
   RIDE GUNS — 지프 화물칸 거치 무기 3종(중기관총·개틀링·번개포)과 드랍 아이템·투사체 모델
   - 능력치는 GUNS 에서만 바꾼다. 배열은 강화 단계 1~5 의 값이다.
   - 스테이지 1 의 손에 드는 총(weapons-hd.js)과는 능력치도 모델도 따로 쓴다.
   - 총 모델 좌표: 총구 = -Z, 손잡이 = 원점 근처 +Z.
   ========================================================================= */
(() => {
  'use strict';
  const { MeshBuilder, paint, glowMat } = window.ApexRideKit;
  // 탄약과 과열이 없어 계속 쏠 수 있다. up: 단계가 오를 때 보여 줄 문구 (2~5단계)
  // kick: 총이 뒤로 밀리는 정도, climb·sway: 한 발마다 조준점이 위·옆으로 튀는 각도(라디안), shake: 화면 흔들림
  // glow: 단계별 탄 색, width: 단계별 탄 굵기, push: 맞은 적이 밀려나는 거리(m)
  const GUNS = [
    { id: 'hammer', name: '해머 중기관총', tag: '묵직한 관통 · 보스', css: '#ffc815', hex: 0xffc060, sfx: 'barrett', vol: 0.62, kick: 0.095, climb: 0.019, sway: 0.007, shake: 0.40, spread: 0.003, push: [0.35, 0.4, 0.5, 0.6, 0.75],
      rpm: [470, 500, 530, 565, 600], dmg: [50, 60, 74, 90, 108], pierce: [1, 2, 2, 3, 5], burst: [0, 0, 0, 4, 3], // burst: 몇 발마다 폭발탄이 나가는지
      glow: [0xffc040, 0xffa820, 0xff8a10, 0xff6a08, 0xff4a00], width: [0.12, 0.14, 0.165, 0.19, 0.22],
      up: ['철갑탄: 적 2명 관통', '대구경: 피해와 밀쳐 내는 힘 증가', '4발마다 폭발탄', '황금 총열: 3발마다 폭발탄, 5명 관통'] },
    { id: 'twister', name: '트위스터 개틀링', tag: '쏠수록 빨라짐 · 요격', css: '#4cc9ff', hex: 0x8fdcff, sfx: 'ar', vol: 0.52, kick: 0.030, climb: 0.0028, sway: 0.0050, shake: 0.24, spread: 0.013, spin: 0.35, push: [0.04, 0.04, 0.05, 0.05, 0.06],
      rpm: [1050, 1150, 1250, 1350, 1500], ramp: 0.4, dmg: [13, 15.5, 18, 21.5, 25], pierce: [1, 1, 1, 1, 1], reach: [0.25, 0.45, 0.8, 0.95, 1.3], lines: [1, 1, 2, 2, 3], // ramp: 계속 쏘면 더해지는 연사 비율, reach: 투사체를 스쳐도 맞는 거리(m), lines: 한 번에 보이는 탄줄기 수
      glow: [0x35b8ff, 0x18a4ff, 0x1c86ff, 0x5a5cff, 0xff4a10], width: [0.068, 0.074, 0.08, 0.088, 0.098],
      up: ['근접 신관: 스쳐도 요격', '쌍열 사격: 탄줄기 2개', '피해·연사 증가', '황금 총열: 불타는 탄줄기 3개'] },
    { id: 'thunder', name: '썬더 번개포', tag: '여럿을 잇는 번개 · 무리', css: '#c08aff', hex: 0xb070ff, kick: 0.035, climb: 0.004, sway: 0.004, shake: 0.20, spread: 0, push: [0, 0, 0, 0, 0],
      rpm: [400, 430, 460, 500, 540], dmg: [40, 47, 56, 68, 84], cone: [0.10, 0.11, 0.12, 0.13, 0.15], range: 46, chain: [2, 3, 4, 5, 7], jump: [6.5, 7, 7.5, 8.5, 10], storm: [0, 0, 0, 0, 7], // cone: 조준점에서 이만큼(라디안) 안의 적을 알아서 잡는다, chain: 옮겨붙는 수, jump: 옮겨붙는 거리(m), storm: 몇 번마다 벼락이 치는지
      glow: [0xa060ff, 0x9a4cff, 0x8a3cff, 0x6a48ff, 0xffb400], width: [0.16, 0.18, 0.205, 0.235, 0.27],
      up: ['연쇄 +1: 적 4명까지', '연쇄 +1: 더 멀리 옮겨붙음', '연쇄 +1: 피해 증가', '황금 코일: 연쇄 7회와 벼락'] }
  ];
  // 다음 단계까지 필요한 강화 부품 수
  const NEED = [3, 5, 8, 12], MAX_LV = 5;
  const H = Math.PI / 2, STEEL = 0x59626e, DARK = 0x23272e, OLIVE = 0x6a7440, BRASS = 0xd9a63a, YEL = 0xffc020;

  function hands(b, colors, z = 0.2) { // 세로 손잡이를 양쪽 바깥에서 감아쥔 두 손. 손 도형은 손에 드는 총과 같다(hands-hd.js)
    const { shape, arm, flip } = window.ApexHands, A = arm(), D = colors.dress || 'plate', Q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), C = { glove: colors.glove, trim: colors.trim, sleeve: colors.sleeve, plate: colors.plate || 0xaab4c2, wrap: colors.trim };
    [1, -1].forEach(s => {
      const h = shape({ a: 0.021, b: 0.021, n: 2, th0: -0.20, thumb: 'up', wrist: [0.10, -0.24, 1] }), at = [0.105 * s, 0.012, z + 0.02]; Q.setFromUnitVectors(Z, new THREE.Vector3(0.42, -0.62, 1).normalize());
      const add = (g, k) => b.geo(s < 0 ? flip(g) : g, C[k], at); ['glove', D].forEach(k => add(h[k], k)); ['sleeve', 'trim', D].forEach(k => { const g = A[k].clone(); if (k === 'sleeve') g.scale(1, 1, 1.7); add(g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(Q)).translate(h.wrist.x, h.wrist.y, h.wrist.z), k); });
    });
  }
  function grips(b, z = 0.2) { [-1, 1].forEach(s => b.tube([0.105 * s, 0.01, z + 0.02], 0.021, 0.021, 0.19, 0x2b2320, 8, [H, 0, 0])); b.box([0, 0.105, z + 0.01], [0.27, 0.025, 0.04], STEEL); b.box([0, -0.09, z + 0.01], [0.27, 0.025, 0.04], STEEL); b.box([0, 0.02, z - 0.02], [0.05, 0.06, 0.05], 0xc22a1e); }
  function mount(b, z = -0.1) { b.box([0, -0.15, z], [0.13, 0.08, 0.26], DARK); [-1, 1].forEach(s => b.box([0.095 * s, -0.10, z], [0.025, 0.18, 0.16], OLIVE)); b.geo(new THREE.CylinderGeometry(0.045, 0.06, 0.55, 12), STEEL, [0, -0.44, z]); }

  const BUILD = {
    hammer(b, spin, gold) { // 두꺼운 방열 재킷과 탄통, 양쪽 방탄판
      const M = gold ? BRASS : STEEL;
      b.box([0, 0, -0.10], [0.135, 0.17, 0.56], OLIVE); b.box([0, 0.095, -0.12], [0.11, 0.03, 0.44], DARK); b.box([0, 0.12, -0.02], [0.05, 0.03, 0.05], YEL);
      b.tube([0, 0.005, -0.62], 0.062, 0.062, 0.50, M, 14); for (let i = 0; i < 6; i++) b.tube([0, 0.005, -0.42 - i * 0.08], 0.071, 0.071, 0.022, DARK, 14);
      b.tube([0, 0.005, -1.03], 0.034, 0.034, 0.36, DARK, 12); b.tube([0, 0.005, -1.24], 0.040, 0.060, 0.11, M, 12); b.box([0, 0.095, -0.86], [0.012, 0.07, 0.02], YEL);
      b.box([0.21, -0.075, -0.10], [0.17, 0.21, 0.30], OLIVE); b.box([0.21, 0.035, -0.10], [0.18, 0.02, 0.31], DARK); b.box([0.21, -0.07, 0.054], [0.10, 0.08, 0.01], YEL);
      for (let i = 0; i < 6; i++) b.tube([0.165 - i * 0.018, 0.055 + Math.sin(i / 5 * Math.PI) * 0.028, -0.12], 0.0095, 0.0095, 0.13, BRASS, 6);
      [-1, 1].forEach(s => { b.box([0.235 * s, -0.02, -0.38], [0.21, 0.26, 0.018], OLIVE, [0, -0.28 * s, 0]); b.box([0.235 * s, -0.122, -0.372], [0.20, 0.035, 0.022], YEL, [0, -0.28 * s, 0]); });
      grips(b); mount(b);
    },
    twister(b, spin, gold) { // 여섯 총열이 함께 도는 개틀링. spin 은 도는 부분
      const M = gold ? BRASS : 0x7f8b98, C = 0x2f6f96;
      b.tube([0, 0, -0.06], 0.115, 0.115, 0.34, C, 16); b.tube([0, 0, 0.12], 0.075, 0.10, 0.06, DARK, 16); b.tube([0, 0, -0.245], 0.124, 0.124, 0.05, DARK, 16); b.box([0, 0.135, -0.05], [0.06, 0.05, 0.24], DARK); b.box([0, 0.165, -0.12], [0.02, 0.02, 0.08], 0x9fe6ff);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; spin.tube([Math.cos(a) * 0.062, Math.sin(a) * 0.062, -0.70], 0.0185, 0.0185, 0.88, M, 9); }
      [-0.40, -0.72, -1.06].forEach((z, i) => spin.tube([0, 0, z], 0.090, 0.090, i === 2 ? 0.05 : 0.03, i === 2 ? C : DARK, 16)); spin.tube([0, 0, -0.7], 0.02, 0.02, 0.8, DARK, 8);
      b.tube([-0.23, -0.10, -0.06], 0.135, 0.135, 0.24, C, 16, [0, H, 0]); b.tube([-0.23, -0.10, -0.06], 0.085, 0.085, 0.255, YEL, 16, [0, H, 0]); for (let i = 0; i < 7; i++) b.box([-0.18 + i * 0.022, 0.045 + Math.sin(i / 6 * Math.PI) * 0.05, -0.06], [0.018, 0.035, 0.10], BRASS, [0, 0, -0.5 + i * 0.16]);
      grips(b); mount(b, -0.06);
    },
    thunder(b, spin, gold) { // 감긴 코일과 세 갈래 전극. spin 은 도는 고리
      const M = gold ? BRASS : 0x8a93a6, C = gold ? 0xffc020 : 0x6a3cc0, L = 0xd9b8ff;
      b.box([0, 0, 0.02], [0.17, 0.18, 0.28], C); b.box([0, 0.11, 0.0], [0.09, 0.04, 0.24], DARK); b.box([0, 0.145, -0.04], [0.025, 0.04, 0.03], L);
      b.tube([0, 0.02, -0.42], 0.052, 0.052, 0.62, DARK, 14); for (let i = 0; i < 6; i++) b.tube([0, 0.02, -0.20 - i * 0.085], 0.108 - i * 0.007, 0.108 - i * 0.007, 0.036, i % 2 ? M : C, 18);
      for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + H; b.box([Math.cos(a) * 0.105, 0.02 + Math.sin(a) * 0.105, -0.80], [0.03, 0.03, 0.26], M, [0, 0, a]); b.geo(new THREE.SphereGeometry(0.030, 10, 8), L, [Math.cos(a) * 0.095, 0.02 + Math.sin(a) * 0.095, -0.95]); }
      b.geo(new THREE.SphereGeometry(0.058, 14, 10), L, [0, 0.02, -0.80]);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; spin.box([Math.cos(a) * 0.138, Math.sin(a) * 0.138, 0], [0.05, 0.075, 0.07], i % 2 ? C : M, [0, 0, a]); }
      [-1, 1].forEach(s => { b.tube([0.20 * s, -0.02, -0.02], 0.062, 0.062, 0.24, M, 12); b.tube([0.20 * s, -0.02, -0.02], 0.066, 0.066, 0.06, L, 12); b.box([0.13 * s, -0.02, -0.02], [0.10, 0.035, 0.08], DARK); });
      grips(b); mount(b, 0);
    }
  };
  const SPIN_AT = { hammer: [0, 0, 0], twister: [0, 0, 0], thunder: [0, 0.02, -0.66] }, MUZZLE = { hammer: [0, 0.005, -1.32], twister: [0, 0.05, -1.14], thunder: [0, 0.02, -0.98] };

  // colors: 고른 캐릭터의 소매·장갑 색
  function createGun(def, colors) {
    const root = new THREE.Group(), spinG = new THREE.Group(); spinG.position.set(...SPIN_AT[def.id]);
    const skins = [false, true].map(gold => { // 5단계에서 황금 총열로 바꿔 끼운다
      const b = new MeshBuilder(), s = new MeshBuilder(); BUILD[def.id](b, s, gold); const g = b.mesh(paint(), false), sm = s.pos.length ? s.mesh(paint(), false) : new THREE.Object3D(); root.add(g); spinG.add(sm); return [g, sm];
    });
    const hb = new MeshBuilder(); hands(hb, colors); const handMesh = hb.mesh(paint(), false); root.add(spinG, handMesh);
    // 3단계부터 붙는 냉각 코일과 옆 판
    const cb = new MeshBuilder(); [-1, 1].forEach(s => { cb.box([0.10 * s, 0.10, -0.30], [0.05, 0.07, 0.34], DARK, [0, 0, 0.5 * s]); }); const add3 = cb.mesh(paint(), false); root.add(add3);
    const coilMat = glowMat(def.hex, 1.4), coil = new THREE.Group(); [-0.18, -0.26, -0.34, -0.42].forEach(z => [-1, 1].forEach(s => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.055, 0.03), coilMat); m.position.set(0.128 * s, 0.113, z); m.rotation.z = 0.5 * s; coil.add(m); })); root.add(coil);
    const flash = new THREE.Group(), fm = new THREE.MeshBasicMaterial({ color: def.glow[0], transparent: true, opacity: 0.95, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide }), fw = fm.clone(); fw.color.setHex(0xfffbe0);
    { // 뾰족한 별 모양 총구 화염
      const sh = new THREE.Shape(); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, r = i % 2 ? 0.05 : 0.17 + (i % 4) * 0.02; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(r, 0); } const star = new THREE.Mesh(new THREE.ShapeGeometry(sh), fm); const cone = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.42, 7, 1, true), fm); cone.rotation.x = -H; cone.position.z = -0.2; const hot = new THREE.Mesh(star.geometry, fw), tip = new THREE.Mesh(cone.geometry, fw); hot.scale.setScalar(0.55); hot.position.z = 0.012; tip.rotation.x = -H; tip.scale.set(0.5, 0.7, 0.5); tip.position.z = -0.14; [star, cone, hot, tip].forEach((m, i) => { m.renderOrder = i < 2 ? 9 : 10; }); flash.add(star, cone, hot, tip);
    }
    flash.position.set(...MUZZLE[def.id]); flash.visible = false; root.add(flash);
    function setLevel(lv) { skins.forEach(([a, b], i) => { a.visible = b.visible = (lv >= 5) === !!i; }); add3.visible = coil.visible = lv >= 3; fm.color.setHex(def.glow[lv - 1]).convertSRGBToLinear(); coilMat.color.setHex(def.glow[lv - 1]).convertSRGBToLinear().multiplyScalar(1.4); }
    setLevel(1);
    return { root, spin: spinG, flash, hands: handMesh, muzzle: new THREE.Vector3(...MUZZLE[def.id]), setLevel };
  }

  /* ------------------------------ 아이템 ------------------------------ */
  const ITEMS = { part: { name: '강화 부품', css: '#ffc815', hex: 0xffc020 }, bomb: { name: '폭탄', css: '#ff6a4a', hex: 0xff4a2a }, repair: { name: '수리 키트', css: '#4ade80', hex: 0x40e070 } };
  function createItem(kind) {
    const g = new THREE.Group(), b = new MeshBuilder();
    if (kind === 'part') { b.tube([0, 0, 0], 0.30, 0.30, 0.16, YEL, 20); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; b.box([Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0], [0.15, 0.13, 0.16], YEL, [0, 0, a]); } b.tube([0, 0, 0], 0.15, 0.15, 0.20, 0x3a2f20, 16); b.box([0, 0.02, 0.11], [0.05, 0.16, 0.03], 0xffffff); b.box([0, 0.07, 0.112], [0.13, 0.05, 0.03], 0xffffff, [0, 0, 0]); }
    else if (kind === 'bomb') { b.geo(new THREE.SphereGeometry(0.34, 18, 14), 0x23242c); b.geo(new THREE.CylinderGeometry(0.11, 0.12, 0.12, 12), 0x8a8f98, [0, 0.36, 0]); b.geo(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 6), 0xd9b98a, [0.03, 0.5, 0], [0, 0, -0.4]); b.box([0, 0.02, 0.31], [0.22, 0.10, 0.08], 0xff4a2a); }
    else { b.box([0, 0, 0], [0.62, 0.46, 0.34], 0xf3efe2); b.box([0, 0, 0.175], [0.34, 0.11, 0.02], 0x22a34a); b.box([0, 0, 0.175], [0.11, 0.34, 0.022], 0x22a34a); b.box([0, 0, -0.175], [0.34, 0.11, 0.02], 0x22a34a); b.box([0, 0, -0.175], [0.11, 0.34, 0.022], 0x22a34a); b.box([0, 0.26, 0], [0.24, 0.06, 0.08], 0x3a3f46); }
    const body = b.mesh(paint()); g.add(body);
    if (kind === 'bomb') { const f = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), glowMat(0xffb020, 2)); f.position.set(0.07, 0.6, 0); body.add(f); }
    // 어디서나 눈에 띄게 카메라를 바라보는 빛 테두리
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.78, 32), new THREE.MeshBasicMaterial({ color: ITEMS[kind].hex, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })); g.add(halo);
    return { root: g, body, halo };
  }

  /* ------------------------------ 투사체 ------------------------------ */
  // 날아오는 공격. 모델의 앞은 +Z, 가운데에서 코끝까지가 1 이고 실제 크기는 ride-run.js 의 SHOT_SIZE 가 정한다
  const SHOT_LOOK = {
    orb:     { body: 0x3a3038, nose: 0xff6a1a, band: 0xffc020, fin: 0xc22a1e, fire: 0xff7a1a, r: 0.27 },
    plasma:  { body: 0x2c3a5c, nose: 0x3aa0ff, band: 0xdff2ff, fin: 0x5a78c8, fire: 0x4a9cff, r: 0.30 },
    missile: { body: 0xe9e2d2, nose: 0xd42a1e, band: 0xd42a1e, fin: 0x3a3f46, fire: 0xffa030, r: 0.26, big: true }
  };
  function createShot(kind) {
    const g = new THREE.Group(), b = new MeshBuilder(), L = SHOT_LOOK[kind], add = (geo, mat, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.z = z; g.add(m); return m; };
    if (L) {
      const r = L.r; b.tube([0, 0, -0.10], r, r * 0.92, 1.0, L.body, 16); b.tube([0, 0, 0.55], r * 0.72, r, 0.30, L.nose, 16); b.tube([0, 0, 0.85], 0.02, r * 0.72, 0.30, L.nose, 16);
      b.tube([0, 0, 0.36], r * 1.05, r * 1.05, 0.08, L.band, 16); b.tube([0, 0, -0.42], r * 1.04, r * 1.04, 0.10, L.band, 16); b.tube([0, 0, -0.68], r * 0.62, r * 0.85, 0.18, 0x1c1a1e, 14);
      for (let i = 0; i < 4; i++) { const a = i * H + H / 2, c = Math.cos(a), s = Math.sin(a); b.box([c * r * 1.5, s * r * 1.5, -0.46], [r * 1.3, 0.05, 0.34], L.fin, [0, 0, a]); b.box([c * r * 1.95, s * r * 1.95, -0.62], [r * 0.5, 0.055, 0.26], L.fin, [0, 0, a]); }
      // 상어 얼굴: 눈과 이빨. 어디로 날아오는지 한눈에 보인다
      [-1, 1].forEach(s => { b.geo(new THREE.SphereGeometry(r * 0.30, 10, 8), 0xffffff, [s * r * 0.72, r * 0.52, 0.50]); b.geo(new THREE.SphereGeometry(r * 0.15, 8, 6), 0x141014, [s * r * 0.86, r * 0.58, 0.66]); });
      for (let i = 0; i < 7; i++) { const a = -H + (i - 3) * 0.36; b.geo(new THREE.ConeGeometry(r * 0.15, r * 0.36, 4), 0xffffff, [Math.cos(a) * r * 1.0, Math.sin(a) * r * 1.0, 0.56], [H, 0, 0]); }
      const f = new THREE.SphereGeometry(r * 0.78, 14, 10); f.scale(1, 1, 1.7); f.translate(0, 0, -r * 0.9); const outer = add(f, new THREE.MeshBasicMaterial({ color: L.fire, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }), -0.70), inner = add(f, glowMat(0xfff0b0, 1.5), -0.70); inner.scale.set(0.5, 0.5, 0.55); g.userData.flame = [outer, inner];
    } else {
      b.geo(new THREE.SphereGeometry(0.72, 18, 14), 0x2a2630); [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].forEach(([x, y, z]) => { const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x, y, z)), e = new THREE.Euler().setFromQuaternion(q); b.geo(new THREE.ConeGeometry(0.16, 0.36, 8), 0x8a8f98, [x * 0.82, y * 0.82, z * 0.82], [e.x, e.y, e.z]); });
      g.userData.band = add(new THREE.TorusGeometry(0.71, 0.06, 6, 28), glowMat(0xff3a10, 2)); g.userData.band.rotation.set(0.7, 0.4, 0);
    }
    const body = b.mesh(paint(), false); g.add(body);
    // 조준이 맞으면 켜지는 붉은 윤곽
    const hull = body.geometry.clone(), P = hull.attributes.position, N = hull.attributes.normal; for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) + N.getX(i) * 0.055, P.getY(i) + N.getY(i) * 0.055, P.getZ(i) + N.getZ(i) * 0.055);
    const mat = glowMat(0xff2a1a, 1.6); mat.side = THREE.BackSide; g.userData.hot = add(hull, mat); return g;
  }

  window.ApexRideGuns = { GUNS, NEED, MAX_LV, ITEMS, createGun, createItem, createShot };
})();
