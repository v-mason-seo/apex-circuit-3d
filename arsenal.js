/* =========================================================================
   ARSENAL — 스테이지 4 에서 나오는 총기 11종 (무기 번호 5~15)
   - CATALOG: 능력치. 형식은 weapons-hd.js 의 WEAPON_CATALOG 와 같고, 아래 값이 더 있다.
       short: 화면 아래 칸에 적는 이름, trait: 정보 카드의 한 줄 특징, parts: 달려 나올 수 있는 부착물,
       spring: 반동의 세기, shot: 탄의 종류(SHOTS 의 이름. 없으면 즉시 맞는 총알), pierce·knock: 즉시 맞는 총알의 관통·밀쳐내기
   - BUILD: 1인칭·바닥 모델. 앞은 -Z, 단위 m. 돌려준 muzzle 에서 불꽃과 탄이 나온다.
   - SHOTS: 쏘는 방법. 날아가는 탄은 shots 목록에 넣고 step 이 매 프레임 움직인다.
   총은 어느 스테이지에서나 만들 수 있지만, 스테이지 파일의 loot.guns 에 적은 곳에서만 나온다.
   ========================================================================= */
(() => {
  'use strict';
  const T = Math.PI * 2, H = Math.PI / 2, rnd = (a, b) => a + Math.random() * (b - a);
  const def = (id, o) => ({
    id, num: String(id + 1).padStart(2, '0'), cat: 'arsenal', desc: o.trait, fireMode: 'auto', shellType: 'none', startReserve: 60, maxReserve: 240, pellets: 1, price: 0, ammoPrice: 0, ammoPack: 0, ammoType: 'heavy',
    spread: 0.008, adsSpread: 0.001, adsFov: 50, recoilKick: 0.03, recoilPitch: 0.008, explosionRadius: 0, rarityColor: o.muzzleColor, dropWeight: 0, parts: ['extmag', 'quickmag', 'tacstock'], stats: { dmg: 80, rof: 50, acc: 80, mob: 70 }, ...o
  });
  const spring = (zV, pV, rV, camV, fov, bloom, shake, imp) => ({ zV, pV, rV, camV, fov, bloom, shake, imp });

  const CATALOG = [
    def(5, { catLabel: '쌍발 산탄총', short: '쌍발', name: '쌍둥이 (더블 배럴)', trait: '두 총열을 한 번에. 코앞에서는 무엇이든 한 방', fireMode: 'semi', ammoType: 'shell', reloadStyle: 'x_break', shellType: 'shotgun_red', rpm: 150, magSize: 2, reloadSec: 1.25, damage: 17, pellets: 20,
      spread: 0.15, adsSpread: 0.10, adsOffset: { x: 0, y: -0.092, z: -0.30 }, recoilKick: 0.17, recoilPitch: 0.07, muzzleColor: 0xff8a24, tracerColor: 0xffc070, sfxType: 'twin', knock: 26, spring: spring(7.6, 8.4, 3.6, 3.2, 14, 28, 0.32, 1) }),
    def(6, { catLabel: '개틀링', short: '개틀링', name: '재봉틀 (개틀링)', trait: '예열될수록 빨라진다. 조준하고 있으면 미리 돈다', ammoType: 'light', reloadStyle: 'x_drum', shellType: 'brass', rpm: 1150, magSize: 130, reloadSec: 2.9, damage: 20,
      spread: 0.034, adsSpread: 0.018, adsFov: 56, adsOffset: { x: 0, y: -0.15, z: -0.30 }, recoilKick: 0.018, recoilPitch: 0.0035, muzzleColor: 0xffc23a, tracerColor: 0xffe27a, sfxType: 'gatling', knock: 4, spring: spring(1.5, 1.2, 1.1, 0.35, 1.6, 6, 0.05, 0.2) }),
    def(7, { catLabel: '플라즈마 소총', short: '플라즈마', name: '푸른 은하 (플라즈마)', trait: '빠르게 날아가 터지는 푸른 덩어리', shot: 'plasma', flare: 0.45, reloadStyle: 'x_cell', rpm: 540, magSize: 48, reloadSec: 1.9, damage: 40,
      spread: 0.012, adsOffset: { x: 0, y: -0.142, z: -0.30 }, recoilKick: 0.022, muzzleColor: 0x2fb8ff, tracerColor: 0x5ad0ff, sfxType: 'plasma', spring: spring(1.9, 1.6, 0.9, 0.4, 2, 7, 0.05, 0.2) }),
    def(8, { catLabel: '못총', short: '못총', name: '목수의 한 (네일건)', trait: '못이 적을 꿰뚫고 벽에 박힌다', shot: 'nail', flare: 0.45, ammoType: 'light', reloadStyle: 'x_drum', rpm: 700, magSize: 64, reloadSec: 1.8, damage: 33,
      spread: 0.014, adsOffset: { x: 0, y: -0.122, z: -0.30 }, recoilKick: 0.026, muzzleColor: 0xffa040, tracerColor: 0xffc888, sfxType: 'nail', spring: spring(2.1, 1.7, 1.3, 0.45, 2, 7, 0.055, 0.22) }),
    def(9, { catLabel: '번개총', short: '번개총', name: '피뢰침 (라이트닝)', trait: '닿는 동안 계속 감전. 옆의 적에게 옮겨붙는다', shot: 'arc', flare: 0.3, reloadStyle: 'x_cell', rpm: 840, magSize: 100, reloadSec: 2.0, damage: 21,
      spread: 0, adsSpread: 0, adsOffset: { x: 0, y: -0.126, z: -0.30 }, recoilKick: 0.007, recoilPitch: 0.0008, muzzleColor: 0x9ad8ff, tracerColor: 0x0a7aff, sfxType: 'arc', spring: spring(0.5, 0.4, 0.5, 0.1, 0.4, 2, 0.02, 0.06) }),
    def(10, { catLabel: '레일건', short: '레일건', name: '바늘귀 (레일건)', trait: '한 줄로 선 적을 전부 꿰뚫는다', fireMode: 'semi', shot: 'rail', flare: 0.5, reloadStyle: 'x_cell', rpm: 52, magSize: 5, reloadSec: 2.2, damage: 230,
      spread: 0.0, adsSpread: 0, adsFov: 30, adsOffset: { x: 0, y: -0.139, z: -0.28 }, recoilKick: 0.15, recoilPitch: 0.045, muzzleColor: 0x3dffa0, tracerColor: 0x62ffb4, sfxType: 'rail', spring: spring(6, 5.6, 2.4, 2, 10, 20, 0.22, 0.8) }),
    def(11, { catLabel: '유탄 발사기', short: '유탄', name: '통통이 (유탄포)', trait: '벽과 바닥에 튕기다 적에 닿으면 폭발', fireMode: 'semi', shot: 'grenade', reloadStyle: 'x_drum', rpm: 125, magSize: 6, reloadSec: 2.4, damage: 165, explosionRadius: 5.5,
      spread: 0.004, adsOffset: { x: 0, y: -0.138, z: -0.30 }, recoilKick: 0.10, recoilPitch: 0.03, muzzleColor: 0xff8a2a, tracerColor: 0xffb060, sfxType: 'lobber', spring: spring(4.6, 4.2, 1.8, 1.5, 7, 16, 0.16, 0.55) }),
    def(12, { catLabel: '종말 병기', short: '마침표', name: '마침표 (종말포)', trait: '모았다 쏜다. 지나가며 지지고, 터지면 방이 조용해진다', fireMode: 'semi', shot: 'doom', reloadStyle: 'x_cell', rpm: 34, magSize: 1, reloadSec: 4.4, damage: 620, explosionRadius: 15,
      spread: 0, adsOffset: { x: 0, y: -0.20, z: -0.24 }, recoilKick: 0.05, recoilPitch: 0.01, muzzleColor: 0x5cff3a, tracerColor: 0x8aff5a, sfxType: 'doom', parts: ['quickmag', 'tacstock'], spring: spring(1.2, 0.8, 0.6, 0.2, 2, 6, 0.05, 0.2) }),
    def(13, { catLabel: '리볼버', short: '리볼버', name: '마지막 인사 (리볼버)', trait: '느리지만 정확하고 아프다. 머리를 노릴 것', fireMode: 'semi', ammoType: 'light', reloadStyle: 'x_wheel', shellType: 'none', rpm: 165, magSize: 6, reloadSec: 1.7, damage: 112,
      spread: 0.003, adsSpread: 0, adsFov: 46, adsOffset: { x: 0, y: -0.102, z: -0.34 }, recoilKick: 0.11, recoilPitch: 0.045, muzzleColor: 0xffb13a, tracerColor: 0xfff0b0, sfxType: 'magnum', pierce: 1, knock: 17, spring: spring(4.4, 6.6, 1.9, 1.7, 7, 17, 0.16, 0.6) }),
    def(14, { catLabel: '톱날 발사기', short: '톱날', name: '회전 초밥 (톱날포)', trait: '톱날이 벽을 튕겨 다니며 계속 벤다', fireMode: 'semi', shot: 'saw', flare: 0.3, reloadStyle: 'x_drum', rpm: 105, magSize: 7, reloadSec: 2.1, damage: 88,
      spread: 0.002, adsOffset: { x: 0, y: -0.135, z: -0.30 }, recoilKick: 0.09, recoilPitch: 0.022, muzzleColor: 0xff5a2a, tracerColor: 0xffd0b0, sfxType: 'saw', spring: spring(4, 3.2, 2.4, 1.1, 5, 13, 0.13, 0.45) }),
    def(15, { catLabel: '화염방사기', short: '화염', name: '회식 불판 (화염방사기)', trait: '가까운 적을 한꺼번에 굽는다. 벽 너머는 못 굽는다', shot: 'flame', flare: 0.3, reloadStyle: 'x_cell', rpm: 720, magSize: 110, reloadSec: 2.3, damage: 15,
      spread: 0.05, adsSpread: 0.03, adsOffset: { x: 0, y: -0.126, z: -0.30 }, recoilKick: 0.006, recoilPitch: 0.0008, muzzleColor: 0xff7a1a, tracerColor: 0xff9a3a, sfxType: 'flame', spring: spring(0.5, 0.4, 0.6, 0.1, 0.4, 2, 0.02, 0.05) })
  ];
  const BY_ID = Object.fromEntries(CATALOG.map(w => [w.id, w]));

  /* ------------------------------ 모델 ------------------------------ */
  const mats = {};
  const paint = (hex, rough = 0.5, metal = 0.25) => mats[`p${hex}`] || (mats[`p${hex}`] = new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal }));
  const glow = hex => mats[`g${hex}`] || (mats[`g${hex}`] = new THREE.MeshBasicMaterial({ color: hex }));
  // k: { root, anim, MAT, box, cyl, prof, hand, hands }
  const grip = (k, mat, z = 0.06) => { k.prof([[z - 0.03, 0.01], [z + 0.026, 0.01], [z + 0.062, -0.115], [z + 0.008, -0.122]], 0.036, mat, 0.005); k.box(0.008, 0.005, 0.06, k.MAT.steelDark, 0, -0.034, z - 0.055); k.box(0.006, 0.026, 0.006, k.MAT.steelDark, 0, -0.022, z - 0.05); if (k.hands) k.hand(0, -0.074, z + 0.004, 1, 0.24); };
  const group = (k, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); k.root.add(g); return g; };
  const ringAt = (p, r, t, mat, x, y, z, rx = 0, ry = 0) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, t, 8, 20), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); p.add(m); return m; };
  const ballAt = (p, r, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat); m.position.set(x, y, z); p.add(m); return m; };
  const left = (k, x, y, z, rx = 0.12) => { if (k.hands) k.anim.leftHand = k.hand(x, y, z, -1, rx); };

  const BUILD = {
    5(k) { // 쌍발 산탄총: 나란한 굵은 총열, 호두나무, 꺾이는 약실
      const { MAT } = k, b = group(k, 0, 0.022, -0.06); k.anim.hinge = b;
      [-0.027, 0.027].forEach(x => { k.cyl(0.0265, 0.029, 0.50, 18, MAT.gunmetal, x, 0.036, -0.25, H, 0, 0, b); k.cyl(0.031, 0.031, 0.026, 18, MAT.gold, x, 0.036, -0.49, H, 0, 0, b); k.cyl(0.019, 0.019, 0.006, 14, paint(0x050505, 1, 0), x, 0.036, -0.504, H, 0, 0, b); k.cyl(0.021, 0.021, 0.05, 14, MAT.shellRed, x, 0.036, 0.004, H, 0, 0, b); k.cyl(0.0225, 0.0225, 0.008, 14, MAT.brass, x, 0.036, 0.03, H, 0, 0, b); });
      k.box(0.016, 0.012, 0.46, MAT.steelBrsh, 0, 0.062, -0.25, 0, 0, 0, b); ballAt(b, 0.008, MAT.brass, 0, 0.074, -0.47); k.box(0.082, 0.036, 0.22, MAT.walnut, 0, 0.002, -0.24, 0, 0, 0, b); k.box(0.088, 0.012, 0.03, MAT.gold, 0, 0.0, -0.345, 0, 0, 0, b);
      k.prof([[-0.06, 0.0], [-0.06, 0.08], [0.02, 0.084], [0.07, 0.05], [0.07, 0.0]], 0.076, MAT.steelBrsh, 0.006); k.box(0.08, 0.03, 0.06, MAT.gold, 0, 0.034, -0.01); [-0.02, 0.02].forEach(x => k.box(0.012, 0.034, 0.016, MAT.steelDark, x, 0.092, 0.03, -0.5));
      k.prof([[0.05, 0.056], [0.05, -0.004], [0.12, -0.02], [0.27, -0.11], [0.32, -0.10], [0.30, 0.016], [0.16, 0.05]], 0.05, MAT.walnut, 0.008); k.box(0.058, 0.12, 0.014, MAT.gripRub, 0, -0.044, 0.318, -0.15);
      if (k.hands) k.hand(0, -0.046, 0.11, 1, 0.3); left(k, 0, -0.018, -0.30, 0.06); return { muzzle: [0, 0.058, -0.60], eject: [0.04, 0.06, 0] };
    },
    6(k) { // 개틀링: 도는 여섯 총열, 공사장 노랑, 커다란 탄통
      const { MAT } = k, Y = paint(0xf2b01c, 0.45, 0.2), B = paint(0x1b1d20, 0.6, 0.3), s = group(k, 0, 0.04, -0.16); k.anim.spin = s;
      for (let i = 0; i < 6; i++) { const a = i / 6 * T; k.cyl(0.0125, 0.0125, 0.46, 10, MAT.steelDark, Math.cos(a) * 0.041, Math.sin(a) * 0.041, -0.23, H, 0, 0, s); k.cyl(0.0165, 0.0165, 0.03, 10, MAT.brass, Math.cos(a) * 0.041, Math.sin(a) * 0.041, -0.455, H, 0, 0, s); }
      [-0.05, -0.24, -0.41].forEach(z => k.cyl(0.062, 0.062, 0.02, 18, MAT.gunmetal, 0, 0, z, H, 0, 0, s)); k.cyl(0.014, 0.014, 0.44, 8, MAT.chrome, 0, 0, -0.22, H, 0, 0, s);
      k.box(0.13, 0.13, 0.24, Y, 0, 0.04, -0.03); for (let i = 0; i < 4; i++) k.box(0.133, 0.026, 0.02, B, 0, -0.004 + i * 0.03, -0.12 + i * 0.022, 0, 0, 0); k.cyl(0.075, 0.075, 0.05, 18, B, 0, 0.04, -0.155); k.cyl(0.05, 0.058, 0.09, 16, MAT.gunmetal, 0, 0.05, 0.13);
      k.cyl(0.078, 0.078, 0.12, 20, paint(0x4c5a34, 0.6, 0.2), 0, -0.09, -0.05, 0, 0, H); k.cyl(0.05, 0.05, 0.126, 16, Y, 0, -0.09, -0.05, 0, 0, H); k.box(0.03, 0.07, 0.03, MAT.brass, 0.066, -0.02, -0.05, 0, 0, 0.3);
      [-0.10, 0.07].forEach(z => k.box(0.018, 0.05, 0.018, B, 0, 0.125, z)); k.cyl(0.014, 0.014, 0.20, 10, MAT.gripRub, 0, 0.15, -0.015); k.box(0.006, 0.03, 0.006, glow(0xff5a1a), 0, 0.125, -0.17);
      grip(k, MAT.gripRub, 0.10); left(k, -0.078, -0.01, -0.13, 0.05); return { muzzle: [0, 0.08, -0.68], eject: [0.08, 0.03, 0] };
    },
    7(k) { // 플라즈마 소총: 흰 상자형 몸체, 빛나는 코일
      const { MAT } = k, W = paint(0xdfe6ec, 0.35, 0.15), N = paint(0x1d3a66, 0.5, 0.3), G = glow(0x36c4ff); k.anim.pulse = [];
      k.prof([[-0.34, 0.0], [-0.36, 0.06], [-0.30, 0.10], [0.06, 0.10], [0.13, 0.05], [0.12, 0.0], [-0.10, -0.03]], 0.09, W, 0.008); k.box(0.10, 0.035, 0.30, N, 0, 0.012, -0.15); for (let i = 0; i < 5; i++) k.box(0.104, 0.008, 0.026, G, 0, 0.052, -0.26 + i * 0.05, 0.5);
      k.cyl(0.020, 0.020, 0.25, 12, G, 0, 0.128, -0.14); for (let i = 0; i < 6; i++) k.anim.pulse.push(ringAt(k.root, 0.029, 0.007, MAT.gunmetal, 0, 0.128, -0.25 + i * 0.044)); k.box(0.05, 0.05, 0.03, N, 0, 0.122, -0.285); k.box(0.05, 0.05, 0.03, N, 0, 0.122, 0.0);
      [0.03, 0.075].forEach(y => k.box(0.06, 0.02, 0.16, N, 0, y, -0.42)); k.box(0.03, 0.03, 0.15, G, 0, 0.053, -0.41); k.box(0.07, 0.08, 0.02, MAT.gunmetal, 0, 0.053, -0.49); const cell = group(k, 0, -0.06, -0.14); k.box(0.055, 0.10, 0.08, N, 0, 0, 0, 0, 0, 0, cell); k.box(0.058, 0.06, 0.03, G, 0, 0, 0, 0, 0, 0, cell); k.anim.magPivot = cell;
      grip(k, MAT.gripRub); left(k, -0.01, -0.035, -0.28, 0.1); return { muzzle: [0, 0.053, -0.54] };
    },
    8(k) { // 못총: 녹슨 주황, 사각 총구 네 개, 옆에 감긴 못 드럼
      const { MAT } = k, O = paint(0xc4501a, 0.7, 0.2), S = paint(0x3a332c, 0.7, 0.4), s = group(k, 0, 0.045, -0.24); k.anim.spin = s; k.anim.step = true;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, y]) => { k.box(0.03, 0.03, 0.34, MAT.gunmetal, x * 0.021, y * 0.021, -0.16, 0, 0, 0, s); k.box(0.016, 0.016, 0.01, paint(0x050505, 1, 0), x * 0.021, y * 0.021, -0.332, 0, 0, 0, s); }); [-0.06, -0.28].forEach(z => k.box(0.092, 0.092, 0.022, O, 0, 0, z, 0, 0, 0, s));
      k.prof([[-0.24, -0.02], [-0.26, 0.10], [0.04, 0.10], [0.13, 0.04], [0.12, -0.01]], 0.086, O, 0.006); k.box(0.09, 0.02, 0.28, S, 0, 0.034, -0.09); for (let i = 0; i < 5; i++) ballAt(k.root, 0.007, MAT.steelBrsh, 0.046, 0.076, -0.20 + i * 0.05);
      const d = group(k, -0.078, 0.01, -0.10); k.cyl(0.066, 0.066, 0.05, 18, S, 0, 0, 0, 0, 0, H, d); for (let i = 0; i < 12; i++) { const a = i / 12 * T; k.cyl(0.0045, 0.0045, 0.062, 6, MAT.chrome, 0, Math.cos(a) * 0.052, Math.sin(a) * 0.052, 0, 0, H, d); } k.anim.drum = d;
      ringAt(k.root, 0.07, 0.011, paint(0x20242a, 0.9, 0), 0.03, 0.05, 0.11, 0, H); k.cyl(0.02, 0.02, 0.10, 10, MAT.brass, 0.032, 0.11, -0.02); k.box(0.014, 0.022, 0.014, MAT.steelDark, 0, 0.11, -0.22);
      grip(k, MAT.gripRub); left(k, 0, -0.03, -0.30, 0.1); return { muzzle: [0, 0.045, -0.62] };
    },
    9(k) { // 번개총: 구리 고리와 유리관, 앞으로 갈라진 두 전극
      const { MAT } = k, C = paint(0xc8692a, 0.3, 0.7), E = glow(0xbfeaff), D = paint(0x2a2440, 0.6, 0.3); k.anim.pulse = [];
      k.prof([[-0.16, -0.02], [-0.20, 0.07], [0.02, 0.095], [0.13, 0.05], [0.12, -0.01]], 0.08, D, 0.008); k.cyl(0.014, 0.014, 0.42, 10, C, 0, 0.055, -0.30); [[-0.20, 0.060], [-0.27, 0.052], [-0.34, 0.044], [-0.41, 0.036]].forEach(([z, r]) => k.anim.pulse.push(ringAt(k.root, r, 0.011, C, 0, 0.055, z)));
      [-1, 1].forEach(s => { k.cyl(0.006, 0.010, 0.15, 8, MAT.chrome, s * 0.032, 0.055, -0.53, H, 0, -s * 0.18); ballAt(k.root, 0.013, E, s * 0.026, 0.055, -0.605); });
      ballAt(k.root, 0.032, E, 0, 0.108, -0.03); ringAt(k.root, 0.04, 0.006, C, 0, 0.108, -0.03); ringAt(k.root, 0.04, 0.006, C, 0, 0.108, -0.03, 0, H); [-1, 1].forEach(s => { ringAt(k.root, 0.05, 0.007, paint(0xb01f2a, 0.7, 0), s * 0.045, 0.03, -0.14, 0, H); });
      const cell = group(k, 0, -0.07, -0.10); k.cyl(0.03, 0.03, 0.10, 12, MAT.brass, 0, 0, 0, 0, 0, 0, cell); k.cyl(0.031, 0.031, 0.04, 12, E, 0, 0, 0, 0, 0, 0, cell); k.anim.magPivot = cell;
      grip(k, MAT.gripRub); left(k, 0, -0.01, -0.26, 0.1); return { muzzle: [0, 0.055, -0.62] };
    },
    10(k) { // 레일건: 길고 얇은 두 레일, 사이로 흐르는 초록빛
      const { MAT } = k, D = paint(0x23302c, 0.45, 0.4), G = glow(0x35ff9a); k.anim.pulse = [];
      [0.022, 0.088].forEach(y => k.box(0.036, 0.024, 0.72, MAT.steelBrsh, 0, y, -0.42)); k.box(0.014, 0.018, 0.68, G, 0, 0.055, -0.41); for (let i = 0; i < 6; i++) { k.box(0.062, 0.10, 0.028, D, 0, 0.055, -0.16 - i * 0.108); k.box(0.065, 0.016, 0.012, G, 0, 0.055, -0.16 - i * 0.108); }
      k.prof([[-0.14, -0.02], [-0.14, 0.10], [0.06, 0.104], [0.24, 0.07], [0.25, -0.05], [0.20, -0.06], [0.11, 0.0]], 0.064, D, 0.006); k.box(0.07, 0.05, 0.10, MAT.gunmetal, 0, 0.05, 0.0); k.cyl(0.016, 0.016, 0.17, 14, MAT.steelDark, 0, 0.139, -0.04); k.cyl(0.022, 0.017, 0.04, 14, MAT.steelDark, 0, 0.139, -0.14); k.cyl(0.018, 0.018, 0.003, 14, MAT.opticGlass, 0, 0.139, -0.161); k.box(0.016, 0.03, 0.05, MAT.steelDark, 0, 0.116, -0.04);
      const cell = group(k, 0, -0.05, -0.08); k.box(0.04, 0.08, 0.06, MAT.gunmetal, 0, 0, 0, 0, 0, 0, cell); k.box(0.043, 0.05, 0.02, G, 0, 0, 0, 0, 0, 0, cell); k.anim.magPivot = cell; grip(k, MAT.gripRub); left(k, 0, -0.018, -0.30, 0.08); return { muzzle: [0, 0.055, -0.82] };
    },
    11(k) { // 유탄 발사기: 짧고 뚱뚱한 포신, 탄두가 보이는 회전 탄창
      const { MAT } = k, O = paint(0x5d6b34, 0.6, 0.15), R = paint(0xe8701a, 0.45, 0.1); k.cyl(0.058, 0.058, 0.26, 20, O, 0, 0.055, -0.36); k.cyl(0.066, 0.066, 0.03, 20, MAT.gunmetal, 0, 0.055, -0.485); k.cyl(0.046, 0.046, 0.008, 18, paint(0x050505, 1, 0), 0, 0.055, -0.499); [-0.28, -0.40].forEach(z => k.cyl(0.062, 0.062, 0.016, 20, R, 0, 0.055, z));
      const d = group(k, 0, 0.035, -0.16); k.anim.drum = d; k.cyl(0.088, 0.088, 0.11, 18, MAT.gunmetal, 0, 0, 0, H, 0, 0, d); for (let i = 0; i < 6; i++) { const a = i / 6 * T; k.cyl(0.026, 0.026, 0.02, 12, R, Math.cos(a) * 0.056, Math.sin(a) * 0.056, 0.06, H, 0, 0, d); const b = ballAt(d, 0.024, R, Math.cos(a) * 0.056, Math.sin(a) * 0.056, -0.052); b.scale.z = 1.3; }
      k.prof([[-0.09, 0.0], [-0.09, 0.115], [0.04, 0.11], [0.11, 0.05], [0.11, 0.0]], 0.05, O, 0.006); k.prof([[0.08, 0.05], [0.08, 0.0], [0.24, -0.06], [0.28, -0.06], [0.28, 0.05]], 0.04, MAT.polymer, 0.006); k.box(0.006, 0.034, 0.03, MAT.steelDark, 0.012, 0.132, -0.10); k.box(0.006, 0.034, 0.03, MAT.steelDark, -0.012, 0.132, -0.10); k.box(0.005, 0.03, 0.006, glow(0xff8a2a), 0, 0.13, -0.47);
      grip(k, MAT.walnut); k.prof([[-0.40, 0.0], [-0.35, 0.0], [-0.345, -0.09], [-0.39, -0.09]], 0.032, MAT.walnut, 0.005); left(k, 0, -0.04, -0.37, 0.1); return { muzzle: [0, 0.055, -0.54] };
    },
    12(k) { // 종말포: 발톱 우리에 갇힌 초록 구슬
      const { MAT } = k, B = paint(0xd6c8a4, 0.7, 0), D = paint(0x2c3a2a, 0.5, 0.4), G = glow(0x66ff3a), orb = group(k, 0, 0.07, -0.42); ballAt(orb, 0.068, G, 0, 0, 0); ballAt(orb, 0.04, glow(0xf0ffd8), 0, 0, 0).scale.set(1.2, 1.2, 1.2); k.anim.orb = orb;
      k.prof([[-0.24, -0.05], [-0.27, 0.05], [-0.24, 0.16], [0.02, 0.17], [0.14, 0.09], [0.14, -0.02]], 0.15, D, 0.012); [-1, 1].forEach(s => { k.box(0.02, 0.10, 0.28, MAT.gunmetal, s * 0.085, 0.06, -0.08); for (let i = 0; i < 4; i++) k.box(0.022, 0.012, 0.05, G, s * 0.09, 0.03 + i * 0.022, -0.14 + i * 0.035); });
      for (let i = 0; i < 5; i++) { const a = i / 5 * T + H, x = Math.cos(a), y = Math.sin(a); k.cyl(0.016, 0.024, 0.20, 8, B, x * 0.098, 0.07 + y * 0.098, -0.36, H, 0, 0); const t = k.cyl(0.002, 0.016, 0.13, 8, B, x * 0.088, 0.07 + y * 0.088, -0.52, 0, 0, 0); t.lookAt(new THREE.Vector3(x * 0.02, 0.07 + y * 0.02, -0.66)); t.rotateX(H); }
      ringAt(k.root, 0.10, 0.016, MAT.gunmetal, 0, 0.07, -0.28); k.cyl(0.03, 0.03, 0.22, 12, MAT.brass, 0.05, 0.185, -0.08); k.cyl(0.03, 0.03, 0.22, 12, MAT.brass, -0.05, 0.185, -0.08); k.box(0.05, 0.03, 0.02, G, 0, 0.19, 0.03); grip(k, MAT.gripRub, 0.08); left(k, -0.07, -0.05, -0.22, 0.12); return { muzzle: [0, 0.07, -0.64] };
    },
    13(k) { // 리볼버: 길고 무거운 은색 총열, 금 공이치기
      const { MAT } = k; k.cyl(0.017, 0.019, 0.34, 16, MAT.chrome, 0, 0.064, -0.26); k.box(0.012, 0.014, 0.33, MAT.steelBrsh, 0, 0.085, -0.255); k.box(0.016, 0.022, 0.24, MAT.steelBrsh, 0, 0.038, -0.21); k.box(0.005, 0.018, 0.02, MAT.redDot, 0, 0.099, -0.41); k.cyl(0.010, 0.010, 0.005, 12, paint(0x050505, 1, 0), 0, 0.064, -0.432);
      const d = group(k, 0, 0.046, -0.045); k.anim.drum = d; k.cyl(0.035, 0.035, 0.076, 18, MAT.steelBrsh, 0, 0, 0, H, 0, 0, d); for (let i = 0; i < 6; i++) { const a = i / 6 * T; k.cyl(0.0085, 0.0085, 0.08, 8, MAT.brass, Math.cos(a) * 0.022, Math.sin(a) * 0.022, 0, H, 0, 0, d); k.cyl(0.006, 0.006, 0.05, 6, MAT.gunmetal, Math.cos(a + 0.52) * 0.036, Math.sin(a + 0.52) * 0.036, -0.02, H, 0, 0, d); }
      k.box(0.026, 0.014, 0.14, MAT.steelBrsh, 0, 0.088, -0.045); k.box(0.026, 0.014, 0.13, MAT.steelBrsh, 0, 0.004, -0.045); k.prof([[-0.005, 0.0], [-0.005, 0.094], [0.035, 0.088], [0.05, 0.03], [0.03, 0.0]], 0.028, MAT.steelBrsh, 0.004); k.box(0.012, 0.036, 0.014, MAT.gold, 0, 0.094, 0.05, 0.6); [-0.009, 0.009].forEach(x => k.box(0.005, 0.014, 0.01, MAT.steelDark, x, 0.099, 0.018)); k.box(0.03, 0.02, 0.04, MAT.gold, 0, 0.03, 0.01);
      k.prof([[-0.005, 0.004], [0.045, 0.03], [0.095, -0.09], [0.08, -0.125], [0.032, -0.118], [0.03, -0.05]], 0.034, MAT.walnut, 0.007); k.box(0.008, 0.005, 0.06, MAT.steelDark, 0, -0.03, -0.02); if (k.hands) k.hand(0, -0.062, 0.058, 1, 0.24); left(k, -0.02, -0.084, 0.03, 0.2); return { muzzle: [0, 0.064, -0.47], eject: [0.04, 0.05, -0.04] };
    },
    14(k) { // 톱날 발사기: 앞쪽에 눕힌 커다란 톱날, 배기관 달린 엔진
      const { MAT } = k, R = paint(0xb5241c, 0.5, 0.2), D = paint(0x24262a, 0.6, 0.4), s = group(k, 0, 0.05, -0.38); k.anim.disc = s; k.cyl(0.10, 0.10, 0.007, 24, MAT.chrome, 0, 0, 0, 0, 0, 0, s); for (let i = 0; i < 12; i++) { const a = i / 12 * T; k.box(0.03, 0.006, 0.022, MAT.steelBrsh, Math.cos(a) * 0.106, 0, Math.sin(a) * 0.106, 0, -a + 0.6, 0, s); } k.cyl(0.034, 0.034, 0.02, 14, R, 0, 0, 0, 0, 0, 0, s);
      [-1, 1].forEach(q => { k.box(0.02, 0.034, 0.34, R, q * 0.078, 0.018, -0.24); k.box(0.024, 0.05, 0.05, D, q * 0.078, 0.02, -0.40); }); k.box(0.17, 0.03, 0.04, D, 0, 0.005, -0.18); k.prof([[-0.20, -0.02], [-0.20, 0.085], [-0.05, 0.11], [0.08, 0.10], [0.13, 0.04], [0.12, -0.01]], 0.11, R, 0.008); for (let i = 0; i < 4; i++) k.box(0.12, 0.012, 0.014, D, 0, 0.10 - Math.abs(i - 1.5) * 0.004, -0.11 + i * 0.03);
      [0, 1].forEach(i => { k.cyl(0.014, 0.014, 0.12, 10, MAT.chrome, 0.064, 0.09 - i * 0.034, 0.02, H, 0, 0); k.cyl(0.018, 0.014, 0.03, 10, MAT.chrome, 0.064, 0.09 - i * 0.034, 0.09, H, 0, 0); }); k.cyl(0.03, 0.03, 0.04, 14, paint(0xf2b01c), -0.066, 0.06, -0.03, 0, 0, H); k.box(0.008, 0.03, 0.01, MAT.steelDark, 0, 0.124, -0.02); grip(k, MAT.gripRub); left(k, -0.07, -0.02, -0.24, 0.1); return { muzzle: [0, 0.05, -0.52] };
    },
    15(k) { // 화염방사기: 빨간 연료통, 구멍 뚫린 방열관, 늘 켜져 있는 불씨
      const { MAT } = k, R = paint(0xd6301e, 0.4, 0.2), D = paint(0x2b2724, 0.7, 0.4), Y = paint(0xf2b01c, 0.5, 0.1); k.cyl(0.016, 0.016, 0.46, 12, MAT.steelDark, 0, 0.06, -0.36); k.cyl(0.034, 0.034, 0.26, 16, D, 0, 0.06, -0.33); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) k.cyl(0.008, 0.008, 0.012, 8, glow(0xff6a12), s * 0.031, 0.06, -0.23 - i * 0.05, 0, 0, H); k.cyl(0.040, 0.022, 0.07, 16, MAT.brass, 0, 0.06, -0.59); k.cyl(0.005, 0.005, 0.12, 6, MAT.chrome, 0, 0.018, -0.57); const f = group(k, 0, 0.024, -0.645); k.cyl(0.001, 0.012, 0.045, 8, glow(0x46b4ff), 0, 0, 0, -H, 0, 0, f); k.anim.pilot = f;
      k.prof([[-0.20, -0.005], [-0.20, 0.09], [0.04, 0.10], [0.12, 0.05], [0.12, 0.0]], 0.07, D, 0.006); k.box(0.074, 0.02, 0.20, Y, 0, 0.07, -0.08); const t = group(k, 0, -0.065, -0.17); k.cyl(0.046, 0.046, 0.18, 18, R, 0, 0, 0, H, 0, 0, t); [-0.09, 0.09].forEach(z => { const b = ballAt(t, 0.046, R, 0, 0, z); b.scale.z = 0.5; }); k.cyl(0.0475, 0.0475, 0.03, 18, Y, 0, 0, -0.02, H, 0, 0, t); k.cyl(0.013, 0.013, 0.03, 8, MAT.brass, 0, 0, 0.125, H, 0, 0, t); k.anim.magPivot = t;
      ringAt(k.root, 0.05, 0.008, paint(0x17181a, 0.9, 0), 0.02, -0.01, -0.04, 0, H); k.box(0.006, 0.02, 0.01, MAT.steelDark, 0, 0.115, -0.16); grip(k, MAT.gripRub); left(k, 0, -0.005, -0.33, 0.1); return { muzzle: [0, 0.06, -0.66] };
    }
  };
  function build(meta, kit) {
    const { root, addBox, addCyl, addExtrudedProfile, addTacticalHand, MAT, anim, hands } = kit;
    return BUILD[meta.id]({ root, MAT, anim, hands, box: (w, h, d, mat, x, y, z, rx, ry, rz, p) => addBox(p || root, w, h, d, mat, x, y, z, rx, ry, rz), cyl: (rt, rb, len, seg, mat, x, y, z, rx, ry, rz, p) => addCyl(p || root, rt, rb, len, seg, mat, x, y, z, rx, ry, rz), prof: (pts, th, mat, bevel, x) => addExtrudedProfile(root, pts, th, mat, bevel, x), hand: (x, y, z, side, rx) => addTacticalHand(root, x, y, z, side, rx) });
  }

  /* ------------------------------ 발사와 탄 ------------------------------
     ctx: { scene, fps, camera, enemies, skills, sfx(), fx(name, dist), tracer(a, b, color, r), ring(pos, color, grow), boom(pos, r, color), smoke(pos, vel, s0, s1, life, color, op), blast(pos, r, dmg, onHit),
            foe(ray) -> 맞은 적 { bot, point, isHead, zone, distance }[], wall(ray) -> { point, normal, distance }|null, strike(hit, dir, dmg, impulse), hit(bot, dmg, o), los(a, b), floor(x, z, y) } */
  function createArsenal(ctx) {
    const { scene, fps, enemies, camera } = ctx, V = (x, y, z) => new THREE.Vector3(x, y, z), ray = new THREE.Raycaster(); ray.layers.enable(1);
    const shots = [], stuck = [], coils = [], geo = {}, add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }; let heat = 0, charge = null, discAt = -9, step = 0, t = 0, bed = null;
    const chest = b => V(b.pos.x, b.pos.y + 1.1 * ((b.rig && b.rig.stature) || 1), b.pos.z), size = b => 0.55 * ((b.rig && b.rig.stature) || 1);
    const G = (k, f) => geo[k] || (geo[k] = f()), basic = (hex, op) => (op ? new THREE.MeshBasicMaterial({ color: hex, opacity: op, ...add }) : new THREE.MeshBasicMaterial({ color: hex })), M = {};
    const mat = (k, f) => M[k] || (M[k] = f());
    const LOOK = {
      plasma() { const g = new THREE.Group(); g.add(new THREE.Mesh(G('ball', () => new THREE.SphereGeometry(1, 12, 8)), mat('pc', () => basic(0xe6faff))), new THREE.Mesh(G('ball'), mat('ph', () => basic(0x1f9cff, 0.55)))); g.children[0].scale.setScalar(0.09); g.children[1].scale.set(0.2, 0.2, 0.34); return g; },
      nail() { return new THREE.Mesh(G('nail', () => { const g = new THREE.CylinderGeometry(0.016, 0.006, 0.46, 6); g.rotateX(-H); return g; }), mat('nm', () => basic(0xffc07a))); },
      grenade() { const g = new THREE.Group(); g.add(new THREE.Mesh(G('ball', () => new THREE.SphereGeometry(1, 12, 8)), mat('gm', () => new THREE.MeshStandardMaterial({ color: 0xe8701a, roughness: 0.5 }))), new THREE.Mesh(G('band', () => new THREE.TorusGeometry(0.125, 0.024, 6, 16)), mat('gb', () => basic(0xfff0a0)))); g.children[0].scale.setScalar(0.125); return g; },
      saw() { const g = new THREE.Group(), d = new THREE.Mesh(G('disc', () => { const s = new THREE.Shape(), n = 14; for (let i = 0; i <= n * 2; i++) { const a = i / (n * 2) * T, r = i % 2 ? 0.30 : 0.40; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const q = new THREE.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: false }); q.rotateX(H); return q; }), mat('sm', () => new THREE.MeshStandardMaterial({ color: 0xd8dde2, metalness: 0.6, roughness: 0.3, emissive: 0xff5a2a, emissiveIntensity: 0.35 }))), r = new THREE.Mesh(G('sr', () => { const q = new THREE.TorusGeometry(0.4, 0.03, 6, 24); q.rotateX(H); return q; }), mat('so', () => basic(0xff7a3a, 0.6))); g.add(d, r); return g; },
      flame() { const m = new THREE.Mesh(G('ico', () => new THREE.IcosahedronGeometry(1, 1)), basic(0xffb23a, 0.85)); m.material.blending = THREE.NormalBlending; return m; },
      doom() { const g = new THREE.Group(); g.add(new THREE.Mesh(G('ball', () => new THREE.SphereGeometry(1, 12, 8)), mat('dc', () => basic(0xf4ffe0))), new THREE.Mesh(G('ico', () => new THREE.IcosahedronGeometry(1, 1)), mat('dm', () => basic(0x4cff2a, 0.5))), new THREE.Mesh(G('ico'), mat('do', () => basic(0x1ea010, 0.35)))); g.children[0].scale.setScalar(0.42); g.children[1].scale.setScalar(0.75); g.children[2].scale.setScalar(1.1); return g; }
    };
    const put = (kind, o) => { const mesh = LOOK[kind](); mesh.position.copy(o.pos); if (kind !== 'flame') mesh.lookAt(o.pos.clone().add(o.vel)); scene.add(mesh); shots.push({ kind, mesh, age: 0, grav: 0, hit: new Map(), shot: {}, pierce: 0, bounce: 0, ...o }); if (shots.length > 160) drop(shots[0]); };
    const drop = s => { const i = shots.indexOf(s); if (i >= 0) shots.splice(i, 1); scene.remove(s.mesh); if (s.kind === 'flame') s.mesh.material.dispose(); };
    function zig(a, b, color, w = 0.03, amp = 0.35) { const n = Math.max(2, Math.min(9, Math.round(a.distanceTo(b) / 2.2))); let p = a.clone(); for (let i = 1; i <= n; i++) { const q = a.clone().lerp(b, i / n); if (i < n) q.add(V(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(amp * 2)); ctx.tracer(p, q, color, w * 2.4, true); ctx.tracer(p, q, 0xffffff, w, true); p = q; } }
    const near = (from, r, not, n) => enemies.filter(b => b.alive && !not.includes(b)).map(b => ({ b, d: chest(b).distanceTo(from) })).filter(q => q.d < r).sort((a, b) => a.d - b.d).slice(0, n).map(q => q.b);

    // 조준점으로 모이는 방향. extra 발은 옆으로 벌어진다
    function fan(s, n, f, eye) { for (let i = 0; i < n + s.sm.extra; i++) { const more = i >= n, k = more ? i - n + 1 : 0, off = more ? (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.max(0.07, s.sm.spread) : 0; f(s.aim(off, eye), more ? s.sm.extraDmg : 1); } }
    const SHOTS = {
      plasma: s => fan(s, 1, (d, k) => put('plasma', { pos: s.muzzle.clone(), vel: d.multiplyScalar(64), dmg: s.dmg * k, life: 2, wId: s.wId, homing: s.sm.homing, pierce: s.sm.pierce })),
      nail: s => fan(s, 1, (d, k) => put('nail', { pos: s.muzzle.clone(), vel: d.multiplyScalar(96), dmg: s.dmg * k, life: 1.6, wId: s.wId, homing: s.sm.homing, pierce: 2 + s.sm.pierce })),
      grenade: s => fan(s, 1, (d, k) => put('grenade', { pos: s.muzzle.clone(), vel: d.multiplyScalar(27).add(V(0, 3.4, 0)), dmg: s.dmg * k, life: 2.4, grav: 17, bounce: 9, wId: s.wId, homing: s.sm.homing, r: s.meta.explosionRadius })),
      saw: s => fan(s, 1, (d, k) => put('saw', { pos: s.muzzle.clone(), vel: d.multiplyScalar(36), dmg: s.dmg * k, life: 3.6, bounce: 7 + s.sm.pierce * 2, pierce: 99, wId: s.wId, homing: s.sm.homing })),
      flame: s => fan(s, 2, (d, k) => { d.add(V(rnd(-.05, .05), rnd(-.03, .05), rnd(-.05, .05))).normalize(); put('flame', { pos: s.muzzle.clone(), vel: d.multiplyScalar(rnd(15, 19)), dmg: s.dmg * k, life: rnd(.5, .62), pierce: 99, wId: s.wId }); }),
      doom: s => { charge = { t: 0.7, s }; ctx.fx('hole', 0); },
      arc(s) {
        const aim = ctx.skills.homingTarget(s.origin, s.fwd, 7, 26), color = s.sm.color || s.meta.tracerColor; let from = s.muzzle; ray.set(s.origin, s.fwd); ray.far = 26; const w = ctx.wall(ray), f = ctx.foe(ray).find(h => !w || h.distance < w.distance), bot = f ? f.bot : aim && aim.bot;
        if (!bot) { const end = w ? w.point : s.origin.clone().addScaledVector(s.fwd, 26); zig(from, end, color, 0.026); if (w && Math.random() < .3) ctx.strike(w, s.fwd, s.dmg, 10); return; }
        const p = f ? f.point : chest(bot); zig(from, p, color, 0.055, 0.45); zig(from, p, 0x1a4aff, 0.03, 0.8); ctx.hit(bot, s.dmg, { point: p, dir: s.fwd, knock: 1.5, wId: s.wId, shot: {}, isHead: !!(f && f.isHead) }); const seen = [bot]; from = p;
        for (let i = 0; i < 2 + s.sm.extra; i++) { const b = near(from, 8, seen, 4).find(q => ctx.los(from, chest(q))); if (!b) break; const c = chest(b); zig(from, c, color, 0.024); ctx.hit(b, s.dmg * 0.55, { point: c, dir: s.fwd, knock: 1, wId: s.wId, shot: {} }); seen.push(b); from = c; }
      },
      rail(s) {
        fan(s, 1, (d, k) => {
          ray.set(s.origin, d); ray.far = 200; const w = ctx.wall(ray), seen = new Set(), end = w ? w.point : s.origin.clone().addScaledVector(d, 120), shot = {};
          ctx.foe(ray).forEach(h => { if (seen.has(h.bot) || (w && h.distance > w.distance)) return; seen.add(h.bot); ctx.hit(h.bot, s.dmg * k * (s.sm.pierce ? 1.2 : 1), { point: h.point, dir: d, knock: 20, wId: s.wId, shot, isHead: h.isHead, zone: h.zone }); });
          if (w) ctx.strike(w, d, s.dmg * k, 260); coil(s.muzzle, end, s.sm.color || s.meta.tracerColor);
        }, true);
      }
    };
    function coil(a, b, color) { // 곧은 심지를 나선이 감싼 자국이 잠시 남는다
      const len = a.distanceTo(b), g = new THREE.Group(), line = new THREE.Line(G('helix', () => { const p = []; for (let i = 0; i <= 900; i++) { const q = i / 900, an = q * 60 * T; p.push(V(Math.cos(an) * 0.13, Math.sin(an) * 0.13, q)); } return new THREE.BufferGeometry().setFromPoints(p); }), new THREE.LineBasicMaterial({ color, ...add, opacity: 1 })), core = new THREE.Mesh(G('core', () => { const q = new THREE.CylinderGeometry(0.03, 0.03, 1, 6, 1, true); q.rotateX(H); q.translate(0, 0, .5); return q; }), new THREE.MeshBasicMaterial({ color: 0xffffff, ...add, opacity: 1 }));
      g.add(line, core); g.position.copy(a); g.lookAt(b); g.scale.set(1, 1, len); scene.add(g); coils.push({ g, t: 0.7 }); ctx.ring(b, color, 4);
    }

    function fire(s) { s.dmg = s.meta.damage * s.sm.dmg; s.sm.pierce = s.sm.pierce || 0; discAt = t; step++; SHOTS[s.meta.shot](s); }
    const rate = meta => (meta.sfxType === 'gatling' ? 0.22 + 0.78 * heat : 1);

    function burst(s, p) { // 탄의 끝
      if (s.kind === 'grenade') ctx.blast(p, s.r, s.dmg, s.wId, s.shot);
      else if (s.kind === 'plasma') { ctx.ring(p, 0x36b8ff, 2.4); near(p, 2.1, [...s.hit.keys()], 5).forEach(b => ctx.hit(b, s.dmg * 0.45, { point: chest(b), dir: null, knock: 2, wId: s.wId, shot: s.shot })); }
      else if (s.kind === 'doom') {
        ctx.boom(p, 8, 0x5cff3a); ctx.ring(p, 0xf0ffd0, 46); ctx.ring(p, 0x4cff2a, 30); ctx.fx('beam', 0); fps.camShake = 0.36; fps.fovKick = 14;
        near(p, 15, [], 40).forEach(b => { const c = chest(b); if (!ctx.los(p, c) && c.distanceTo(p) > 3) return; zig(p, c, 0x8aff5a, 0.06, 0.8); ctx.hit(b, s.dmg * (1 - 0.4 * c.distanceTo(p) / 15), { point: c, dir: c.clone().sub(p).normalize(), knock: 16, wId: s.wId, shot: {} }); });
      }
    }
    function fly(s, dt) {
      s.age += dt; s.life -= dt; s.vel.y -= s.grav * dt; const sp = s.vel.length() || 1, dir = s.vel.clone().multiplyScalar(1 / sp);
      if (s.homing && (s.seek = s.seek > 0 ? s.seek - dt : 0) <= 0) { s.seek = 0.07; const q = ctx.skills.homingTarget(s.pos, dir, 45, 50); s.goal = q ? q.bot : null; }
      if (s.goal && s.goal.alive) { dir.lerp(chest(s.goal).sub(s.pos).normalize(), Math.min(1, dt * 9)).normalize(); s.vel.copy(dir).multiplyScalar(sp); }
      const far = sp * dt; ray.set(s.pos, dir); ray.far = far + (s.kind === 'flame' ? 0.1 : 0.16); const w = ctx.wall(ray);
      const strike = (b, p, isHead, zone) => { s.hit.set(b, s.age); ctx.hit(b, s.dmg, { point: p, dir, knock: { nail: 5, plasma: 4, saw: 9, flame: 0.6 }[s.kind] || 8, wId: s.wId, shot: s.shot, isHead, zone, burn: s.kind === 'flame' }); };
      const again = { saw: 0.34, doom: 0.16 }[s.kind] || 99, fresh = b => !s.hit.has(b) || s.age - s.hit.get(b) > again;
      if (s.kind === 'doom') { // 지나가는 동안 보이는 적을 모두 지진다
        near(s.pos, 12, [], 8).forEach(b => { if (!fresh(b)) return; const c = chest(b); if (!ctx.los(s.pos, c)) return; s.hit.set(b, s.age); zig(s.pos, c, 0x8aff5a, 0.035, 0.5); ctx.skills.quiet(b, s.dmg * 0.07, '#9aff6a', '종말포'); });
      }
      const hits = ctx.foe(ray).filter(h => !w || h.distance <= w.distance);
      if (!hits.length && (s.kind === 'saw' || s.kind === 'flame' || s.kind === 'plasma' || s.kind === 'doom')) { const r = { saw: 0.35, flame: 0.35 + s.age * 1.3, plasma: 0.12, doom: 0.7 }[s.kind]; enemies.forEach(b => { if (b.alive && Math.hypot(b.pos.x - s.pos.x, b.pos.z - s.pos.z) < size(b) + r && s.pos.y > b.pos.y - .2 && s.pos.y < b.pos.y + 2.1 * ((b.rig && b.rig.stature) || 1) + r) hits.push({ bot: b, point: s.pos.clone().lerp(chest(b), .4) }); }); }
      for (const h of hits) {
        if (!h.bot.alive || !fresh(h.bot)) continue;
        if (s.kind === 'grenade' || s.kind === 'doom') { drop(s); burst(s, h.point.clone()); return; }
        strike(h.bot, h.point, h.isHead, h.zone); if (s.pierce-- <= 0) { drop(s); burst(s, h.point.clone()); return; }
      }
      if (w) {
        if (s.bounce > 0) {
          s.bounce--; s.pos.copy(w.point).addScaledVector(w.normal, 0.14); s.vel.reflect(w.normal).multiplyScalar(s.kind === 'grenade' ? 0.62 : 1); ctx.fx(s.kind === 'saw' ? 'ping' : 'clink', s.pos.distanceTo(fps.pos));
          if (s.kind === 'saw') { ctx.ring(w.point, 0xffb070, 1.2); const b = near(s.pos, 15, [], 6).find(q => ctx.los(s.pos, chest(q))); if (b) { const v = chest(b).sub(s.pos).normalize(); s.vel.copy(v.multiplyScalar(sp)); } else s.vel.y *= 0.3; }
          s.mesh.position.copy(s.pos); return;
        }
        if (s.kind !== 'flame') ctx.strike(w, dir, s.dmg, 60); drop(s);
        if (s.kind === 'nail') { s.mesh.position.copy(w.point).addScaledVector(dir, -0.14); scene.add(s.mesh); stuck.push({ m: s.mesh, t: 5 }); if (stuck.length > 48) scene.remove(stuck.shift().m); } else burst(s, w.point.clone().addScaledVector(w.normal, 0.1)); return;
      }
      s.pos.addScaledVector(dir, far); s.mesh.position.copy(s.pos);
      if (s.kind === 'flame') { const k = s.age; s.vel.multiplyScalar(1 - 1.9 * dt); s.vel.y += 2.4 * dt; s.mesh.scale.setScalar(0.1 + k * 1.7); s.mesh.rotation.x += dt * 7; s.mesh.material.opacity = Math.max(0, 0.85 * Math.min(1, s.life * 4)); s.mesh.material.color.setHSL(0.11 - Math.min(0.1, k * 0.17), 1, 0.6 - k * 0.35); }
      else if (s.kind === 'saw') { s.mesh.rotation.set(Math.sin(s.age * 9) * 0.12, s.mesh.rotation.y + dt * 42, 0); }
      else if (s.kind === 'grenade') { s.mesh.rotation.x += dt * 9; s.mesh.children[1].scale.setScalar(s.age * 8 % 1 < .5 ? 1 : 1.25); }
      else if (s.kind === 'doom') { s.mesh.children[1].rotation.y += dt * 5; s.mesh.children[2].rotation.x -= dt * 4; s.mesh.children[2].scale.setScalar(1.1 + Math.sin(s.age * 24) * 0.12); if (Math.random() < dt * 30) ctx.ring(s.pos, 0x4cff2a, 3); }
      else s.mesh.lookAt(s.pos.clone().add(s.vel));
      if (s.life <= 0) { drop(s); if (s.kind === 'grenade' || s.kind === 'doom' || s.kind === 'plasma') burst(s, s.pos.clone()); }
    }

    // vm: 지금 든 총. firing: 방아쇠를 누르고 있는가
    function update(dt, vm, firing) {
      t += dt; const meta = vm && vm.meta, mine = meta && meta.build, a = mine ? vm.anim : null, spun = mine && meta.sfxType === 'gatling', on = fps.active && !fps.reloading && !fps.meleeOut && !fps.paused && firing;
      heat = Math.max(0, Math.min(1, heat + (spun && !fps.reloading && !fps.meleeOut && (firing || fps.ads) ? dt * 1.35 : -dt * 1.1))); const S = ctx.sfx();
      if (S && S.bed) { // 누르는 동안 이어지는 소리
        const b = on && meta.sfxType === 'arc' ? ['arc', { gain: 0.5, ease: 0.05 }] : on && meta.sfxType === 'flame' ? ['wind', { gain: 0.9, rate: 2.2, ease: 0.06 }] : spun && heat > 0.02 ? ['kart_mid', { gain: 0.16 * heat, rate: 0.7 + heat * 0.9, ease: 0.06 }] : null;
        if (b) S.bed('gun', ...b); else if (bed) S.bed('gun', bed, { gain: 0, ease: 0.05 }); bed = b && b[0];
      }
      if (a) { // 총의 움직이는 부품
        if (a.drum && meta.reloadStyle === 'x_wheel' && !fps.reloading) a.drum.position.x = 0;
        const since = t - discAt, hot = Math.max(0, 1 - since * 4); if (a.spin) { if (a.step) a.spin.rotation.z += (step * H - a.spin.rotation.z) * Math.min(1, dt * 26); else a.spin.rotation.z -= heat * dt * 30; }
        if (a.drum && !fps.reloading) { const g = step * T / 6, ax = meta.id === 8 ? 'x' : 'z'; a.drum.rotation[ax] += (g - a.drum.rotation[ax]) * Math.min(1, dt * 18); }
        if (a.pulse) a.pulse.forEach((r, i) => r.scale.setScalar(1 + (0.05 + hot * 0.16) * Math.sin(t * 22 - i * 1.1))); if (a.disc) { a.disc.rotation.y += dt * (on ? 40 : 14); a.disc.visible = since > 0.32 && !(fps.reloading && fps.mags[meta.id] <= 0); }
        if (a.orb) { const k = charge ? 1 + (0.7 - charge.t) * 1.1 : fps.reloading ? 0.35 : since < 1 ? 0.3 + since * 0.5 : 0.9; a.orb.scale.setScalar(k * (1 + Math.sin(t * (charge ? 60 : 7)) * 0.06)); } if (a.pilot) a.pilot.scale.setScalar(0.8 + Math.random() * 0.5); if (a.hinge && !fps.reloading) a.hinge.rotation.x = 0;
      }
      if (charge) { charge.t -= dt; fps.camShake = Math.max(fps.camShake, 0.05); if (charge.t <= 0) { const s = charge.s; charge = null; if (fps.active && fps.hp > 0) { const d = camera.getWorldDirection(V()); ctx.doomSfx(); put('doom', { pos: camera.position.clone().addScaledVector(d, 1.3), vel: d.multiplyScalar(20), dmg: s.dmg, life: 4, wId: s.wId, homing: s.sm.homing }); fps.vmSpring.zV += 9; fps.vmSpring.pitchV += 6; fps.camShake = 0.3; } } }
      for (let i = shots.length - 1; i >= 0; i--) if (shots[i]) fly(shots[i], dt);
      for (let i = stuck.length - 1; i >= 0; i--) if ((stuck[i].t -= dt) <= 0) { scene.remove(stuck[i].m); stuck.splice(i, 1); }
      for (let i = coils.length - 1; i >= 0; i--) { const c = coils[i]; c.t -= dt; const k = Math.max(0, c.t / 0.7); c.g.children[0].material.opacity = k; c.g.children[1].material.opacity = Math.max(0, k * 2 - 1); c.g.scale.x = c.g.scale.y = 1 + (1 - k) * 1.3; if (c.t <= 0) { scene.remove(c.g); c.g.children.forEach(o => o.material.dispose()); coils.splice(i, 1); } }
    }

    // 재장전 동작. fps-system 의 applyReloadChoreography 가 부른다
    function reloadPose(vm, p) {
      const a = vm.anim, s = Math.sin(p * Math.PI), lh = a.leftHand, lb = lh && lh.userData.basePos, drop = p < .38 ? p / .38 : p < .68 ? (.68 - p) / .3 : 0, out = { tiltX: 0.2 * s, tiltY: 0, tiltZ: 0.4 * s, dropY: 0.03 * s };
      switch (vm.meta.reloadStyle) {
        case 'x_break': { const o = p < .22 ? p / .22 : p < .74 ? 1 : Math.max(0, (.86 - p) / .12); a.hinge.rotation.x = o * 0.62; out.tiltX = 0.30 * o; out.tiltZ = 0.22 * o; if (lb) lh.position.set(lb.x, lb.y - o * 0.10, lb.z + (p > .3 && p < .7 ? .22 : 0)); break; }
        case 'x_drum': case 'x_wheel': if (a.drum) { a.drum.rotation[vm.meta.id === 8 ? 'x' : 'z'] += 0.16 + s * 0.2; if (vm.meta.reloadStyle === 'x_wheel') a.drum.position.x = -0.055 * Math.min(1, s * 1.8); } out.tiltZ = -0.5 * s; out.tiltX = 0.34 * s; if (lb) lh.position.set(lb.x + .02, lb.y - drop * 0.12, lb.z + drop * 0.10); break;
        default: if (a.magPivot && a.magPivot.userData.basePos) { const b = a.magPivot.userData.basePos; a.magPivot.position.set(b.x, b.y - drop * 0.26, b.z); if (lb && p < .68) lh.position.set(b.x - .015, b.y - drop * 0.24, b.z + .02); else if (lb) lh.position.copy(lb); }
      }
      return out;
    }
    const clear = () => { while (shots.length) drop(shots[0]); stuck.splice(0).forEach(s => scene.remove(s.m)); coils.splice(0).forEach(c => scene.remove(c.g)); charge = null; heat = 0; };
    // 처음 쏠 때 끊기지 않도록 탄 모양을 한 번씩 그려 둔다
    const warm = p => { Object.keys(LOOK).forEach(k => put(k, { pos: p.clone(), vel: V(0, 0, .01), dmg: 0, life: .05, wId: 7 })); coil(p, p.clone().add(V(0, 0, 1)), 0x62ffb4); };
    return { fire, rate, update, reloadPose, clear, warm, shots, get charging() { return !!charge; } };
  }

  window.ApexArsenal = { CATALOG, BY_ID, build, createArsenal };
})();
