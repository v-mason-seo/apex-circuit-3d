/* =========================================================================
   APEX CIRCUIT 3D — 10 MUSEUM-GRADE HERO 3D WEAPONS ENGINE
   Every weapon has bespoke high-craft PBR geometry, Picatinny rails, optics,
   tactical gloved hands, brass shell ejection port, AND dedicated articulated
   reload-animation pivots (magPivot, slide, bolt, pump, cylinderPivot,
   warhead, barrelSpin) for authentic multi-stage AAA reload choreography!
   ========================================================================= */
(() => {
  'use strict';

  function createWeaponSystem() {
    /* -----------------------------------------------------------------------
       1. ULTRA-CRISP 512×512 REALISTIC PBR WEAPON TEXTURES + BUMP MAPS
       (Parkerized Gunmetal w/ Edge Wear & Serial Markings, Checkered Grip,
        Deep Walnut Wood Grain, 2x2 Forged Carbon Weave, Brushed Steel/Gold)
       ----------------------------------------------------------------------- */
    function makeReceiverSuite(baseHex, wearHex, markings, seed) {
      const W = 512, H = 512;
      const ac = document.createElement('canvas'); ac.width = W; ac.height = H;
      const actx = ac.getContext('2d');
      const bc = document.createElement('canvas'); bc.width = W; bc.height = H;
      const bctx = bc.getContext('2d');

      let s = seed >>> 0;
      const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

      // Base parkerized metal coat
      actx.fillStyle = baseHex; actx.fillRect(0, 0, W, H);
      bctx.fillStyle = '#808080'; bctx.fillRect(0, 0, W, H);

      // Fine horizontal CNC machining & brushed steel grain
      for (let i = 0; i < 1600; i++) {
        const y = Math.floor(rnd() * H);
        const w = 40 + rnd() * 220;
        const x = rnd() * W;
        actx.fillStyle = rnd() > 0.5 ? wearHex : '#0c0e12';
        actx.globalAlpha = 0.03 + rnd() * 0.06;
        actx.fillRect(x, y, w, 1);
        bctx.fillStyle = rnd() > 0.5 ? '#969696' : '#6c6c6c';
        bctx.globalAlpha = 0.14;
        bctx.fillRect(x, y, w, 1);
      }

      // Micro-pitting & matte parkerized grain
      for (let i = 0; i < 3200; i++) {
        const x = rnd() * W, y = rnd() * H;
        actx.fillStyle = rnd() > 0.5 ? '#ffffff' : '#000000';
        actx.globalAlpha = 0.035;
        actx.fillRect(x, y, 2, 2);
      }

      // Machined panel seams, recessed pins & hex screws
      actx.globalAlpha = 0.55;
      actx.strokeStyle = '#0a0c10'; actx.lineWidth = 3;
      actx.strokeRect(14, 14, W - 28, H - 28);
      actx.strokeStyle = wearHex; actx.lineWidth = 1.5;
      actx.strokeRect(17, 17, W - 34, H - 34);
      bctx.globalAlpha = 0.85;
      bctx.strokeStyle = '#202020'; bctx.lineWidth = 4;
      bctx.strokeRect(14, 14, W - 28, H - 28);

      // Realistic steel receiver rivets & takedown pins
      [[64, 96], [64, 416], [448, 96], [448, 416], [256, 420]].forEach(([px, py]) => {
        actx.globalAlpha = 0.85;
        actx.beginPath(); actx.arc(px, py, 10, 0, Math.PI * 2);
        actx.fillStyle = '#111419'; actx.fill();
        actx.beginPath(); actx.arc(px, py, 7, 0, Math.PI * 2);
        actx.fillStyle = wearHex; actx.fill();
        bctx.beginPath(); bctx.arc(px, py, 10, 0, Math.PI * 2);
        bctx.fillStyle = '#d0d0d0'; bctx.fill();
      });

      // Subtle laser-etched tactical serial & fire-selector markings
      if (markings) {
        actx.globalAlpha = 0.65;
        actx.fillStyle = '#cbd5e1';
        actx.font = 'bold 20px monospace';
        actx.fillText(markings, 46, 230);
        actx.font = 'bold 16px monospace';
        actx.fillText('SAFE   SEMI   AUTO', 46, 265);
        actx.fillText('SN: APX-9042-MIL', 46, 294);
      }

      actx.globalAlpha = 1; bctx.globalAlpha = 1;
      const map = new THREE.CanvasTexture(ac);
      map.wrapS = map.wrapT = THREE.RepeatWrapping; map.encoding = THREE.sRGBEncoding;
      const bumpMap = new THREE.CanvasTexture(bc);
      bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
      return { map, bumpMap };
    }

    function makeKnurledGripSuite() {
      const W = 256, H = 256;
      const ac = document.createElement('canvas'); ac.width = W; ac.height = H;
      const actx = ac.getContext('2d');
      const bc = document.createElement('canvas'); bc.width = W; bc.height = H;
      const bctx = bc.getContext('2d');
      actx.fillStyle = '#15181e'; actx.fillRect(0, 0, W, H);
      bctx.fillStyle = '#404040'; bctx.fillRect(0, 0, W, H);
      // Real diamond checkering pattern!
      const step = 12;
      for (let y = 0; y < H; y += step) {
        for (let x = 0; x < W; x += step) {
          actx.fillStyle = '#252a33';
          actx.beginPath();
          actx.moveTo(x + step * 0.5, y + 1);
          actx.lineTo(x + step - 1, y + step * 0.5);
          actx.lineTo(x + step * 0.5, y + step - 1);
          actx.lineTo(x + 1, y + step * 0.5);
          actx.closePath(); actx.fill();

          bctx.fillStyle = '#e5e5e5';
          bctx.beginPath();
          bctx.moveTo(x + step * 0.5, y + 1);
          bctx.lineTo(x + step - 1, y + step * 0.5);
          bctx.lineTo(x + step * 0.5, y + step - 1);
          bctx.lineTo(x + 1, y + step * 0.5);
          bctx.closePath(); bctx.fill();
        }
      }
      const map = new THREE.CanvasTexture(ac);
      map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(2, 2); map.encoding = THREE.sRGBEncoding;
      const bumpMap = new THREE.CanvasTexture(bc);
      bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping; bumpMap.repeat.set(2, 2);
      return { map, bumpMap };
    }

    function makeCarbonSuite() {
      const W = 256, H = 256;
      const ac = document.createElement('canvas'); ac.width = W; ac.height = H;
      const actx = ac.getContext('2d');
      const bc = document.createElement('canvas'); bc.width = W; bc.height = H;
      const bctx = bc.getContext('2d');
      actx.fillStyle = '#111419'; actx.fillRect(0, 0, W, H);
      bctx.fillStyle = '#505050'; bctx.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 8) {
        for (let x = 0; x < W; x += 8) {
          const odd = ((x / 8 + y / 8) % 2) === 0;
          actx.fillStyle = odd ? '#262c37' : '#161a21';
          actx.fillRect(x, y, 7, 7);
          actx.fillStyle = odd ? '#3f4959' : '#0e1116';
          actx.fillRect(x + 1, y + 1, 4, 2);
          bctx.fillStyle = odd ? '#c8c8c8' : '#686868';
          bctx.fillRect(x + 1, y + 1, 6, 6);
        }
      }
      const map = new THREE.CanvasTexture(ac);
      map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(3, 3); map.encoding = THREE.sRGBEncoding;
      const bumpMap = new THREE.CanvasTexture(bc);
      bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping; bumpMap.repeat.set(3, 3);
      return { map, bumpMap };
    }

    function makeWalnutSuite() {
      const W = 512, H = 256;
      const ac = document.createElement('canvas'); ac.width = W; ac.height = H;
      const actx = ac.getContext('2d');
      const bc = document.createElement('canvas'); bc.width = W; bc.height = H;
      const bctx = bc.getContext('2d');
      actx.fillStyle = '#5a2f15'; actx.fillRect(0, 0, W, H);
      bctx.fillStyle = '#808080'; bctx.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 1) {
        const wave = Math.sin(y * 0.11) * 24 + Math.cos(y * 0.045) * 14;
        const dark = Math.sin(y * 0.24 + wave * 0.04) > 0;
        actx.fillStyle = dark ? '#3c1d0b' : '#7a4522';
        actx.globalAlpha = 0.34;
        actx.fillRect(0, y, W, 1);
        actx.fillStyle = '#995c31';
        actx.globalAlpha = 0.16;
        actx.fillRect((wave + W) % W, y, 160, 1);
        bctx.fillStyle = dark ? '#646464' : '#9c9c9c';
        bctx.globalAlpha = 0.4;
        bctx.fillRect(0, y, W, 1);
      }
      actx.globalAlpha = 1; bctx.globalAlpha = 1;
      const map = new THREE.CanvasTexture(ac);
      map.wrapS = map.wrapT = THREE.RepeatWrapping; map.encoding = THREE.sRGBEncoding;
      const bumpMap = new THREE.CanvasTexture(bc);
      bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
      return { map, bumpMap };
    }

    const gunmetalSuite = makeReceiverSuite('#2b313b', '#7b8798', 'MIL-SPEC 5.56 / 9MM', 101);
    const darkSteelSuite = makeReceiverSuite('#191d24', '#566070', 'CAL .50 / 7.62', 202);
    const brshSteelSuite = makeReceiverSuite('#8d9baa', '#d5dee8', '', 303);
    const goldSuite      = makeReceiverSuite('#dfb12c', '#fff0a6', 'DEAGLE .50 AE', 404);
    const tanSuite       = makeReceiverSuite('#b89b72', '#d8c5a3', 'FDE CERAKOTE', 505);
    const oliveSuite     = makeReceiverSuite('#46543a', '#6c7c5d', 'ORDNANCE', 606);
    const arcticSuite    = makeReceiverSuite('#dce3ec', '#ffffff', 'KRISS .45 ACP', 707);
    const gripSuite      = makeKnurledGripSuite();
    const carbonSuite    = makeCarbonSuite();
    const walnutSuite    = makeWalnutSuite();

    const MAT = {
      gunmetal:  new THREE.MeshStandardMaterial({ map: gunmetalSuite.map, bumpMap: gunmetalSuite.bumpMap, bumpScale: 0.004, metalness: 0.84, roughness: 0.32, envMapIntensity: 1.55 }),
      steelDark: new THREE.MeshStandardMaterial({ map: darkSteelSuite.map, bumpMap: darkSteelSuite.bumpMap, bumpScale: 0.004, metalness: 0.88, roughness: 0.26, envMapIntensity: 1.65 }),
      steelBrsh: new THREE.MeshStandardMaterial({ map: brshSteelSuite.map, bumpMap: brshSteelSuite.bumpMap, bumpScale: 0.003, metalness: 0.90, roughness: 0.24, envMapIntensity: 1.80 }),
      chrome:    new THREE.MeshPhysicalMaterial({ map: brshSteelSuite.map, metalness: 0.96, roughness: 0.10, clearcoat: 0.85, envMapIntensity: 2.0 }),
      gold:      new THREE.MeshPhysicalMaterial({ map: goldSuite.map, bumpMap: goldSuite.bumpMap, bumpScale: 0.003, metalness: 0.94, roughness: 0.16, clearcoat: 0.9, envMapIntensity: 2.0 }),
      carbon:    new THREE.MeshPhysicalMaterial({ map: carbonSuite.map, bumpMap: carbonSuite.bumpMap, bumpScale: 0.005, metalness: 0.34, roughness: 0.28, clearcoat: 0.85, clearcoatRoughness: 0.18 }),
      polymer:   new THREE.MeshStandardMaterial({ map: darkSteelSuite.map, bumpMap: darkSteelSuite.bumpMap, bumpScale: 0.003, metalness: 0.10, roughness: 0.72 }),
      gripRub:   new THREE.MeshStandardMaterial({ map: gripSuite.map, bumpMap: gripSuite.bumpMap, bumpScale: 0.008, metalness: 0.06, roughness: 0.88 }),
      tan:       new THREE.MeshStandardMaterial({ map: tanSuite.map, bumpMap: tanSuite.bumpMap, bumpScale: 0.004, metalness: 0.18, roughness: 0.56 }),
      olive:     new THREE.MeshStandardMaterial({ map: oliveSuite.map, bumpMap: oliveSuite.bumpMap, bumpScale: 0.004, metalness: 0.22, roughness: 0.54 }),
      arctic:    new THREE.MeshStandardMaterial({ map: arcticSuite.map, bumpMap: arcticSuite.bumpMap, bumpScale: 0.003, metalness: 0.22, roughness: 0.36 }),
      walnut:    new THREE.MeshStandardMaterial({ map: walnutSuite.map, bumpMap: walnutSuite.bumpMap, bumpScale: 0.006, metalness: 0.06, roughness: 0.46 }),
      brass:     new THREE.MeshStandardMaterial({ color: 0xdca83c, metalness: 0.90, roughness: 0.24 }),
      shellRed:  new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.15, roughness: 0.42 }),
      lensBlue:  new THREE.MeshPhysicalMaterial({ color: 0xdbeafe, metalness: 0.05, roughness: 0.04, transparent: true, opacity: 0.10, depthWrite: false, emissive: 0x000000, emissiveIntensity: 0.0 }),
      opticGlass:new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.0, roughness: 0.03, transparent: true, opacity: 0.045, depthWrite: false, emissive: 0x000000, emissiveIntensity: 0.0 }),
      glove:     new THREE.MeshStandardMaterial({ map: gripSuite.map, bumpMap: gripSuite.bumpMap, bumpScale: 0.004, color: 0x2a2f38, metalness: 0.06, roughness: 0.82 }),
      sleeve:    new THREE.MeshStandardMaterial({ map: oliveSuite.map, bumpMap: oliveSuite.bumpMap, bumpScale: 0.004, metalness: 0.22, roughness: 0.54 }),
      gloveTrim: new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.28, roughness: 0.52 }),
      plate:     new THREE.MeshStandardMaterial({ color: 0xaab4c2, metalness: 0.30, roughness: 0.45 }),
      tritium:   new THREE.MeshBasicMaterial({ color: 0x4ade80 }),
      redDot:    new THREE.MeshBasicMaterial({ color: 0xff2b2b }),
      laserGrn:  new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 3.6 })
    };

    /* -----------------------------------------------------------------------
       2. 5 SIGNATURE WEAPONS, 18 SHARED GUNSMITH PARTS & 3 AMMO TYPES
       ----------------------------------------------------------------------- */
    const ATTACHMENT_SLOTS = [
      { key: 'muzzle',      label: '총구' },
      { key: 'optic',       label: '조준경' },
      { key: 'underbarrel', label: '하부' },
      { key: 'stock',       label: '개머리판' },
      { key: 'mag',         label: '탄창' }
    ];

    const ATTACHMENT_CATALOG = [
      // Muzzle (4)
      { id: 'suppressor',  slot: 'muzzle',      name: '소음기',          price: 90,  recoilMult: 0.80, suppressed: true, summary: '저소음 · 반동 -20%' },
      { id: 'compensator', slot: 'muzzle',      name: '보정기',          price: 80,  recoilMult: 0.65, spreadMult: 0.82, summary: '반동 -35% · 집탄 +18%' },
      { id: 'flashhider',  slot: 'muzzle',      name: '소염기',          price: 65,  recoilMult: 0.82, spreadMult: 0.88, summary: '반동 -18% · 집탄 +12%' },
      { id: 'muzzlebrake', slot: 'muzzle',      name: '머즐 브레이크',    price: 115, recoilMult: 0.52, spreadMult: 0.90, summary: '반동 -48% · 집탄 +10%' },
      // Optic (5) — mutually exclusive in optic slot!
      { id: 'reddot',      slot: 'optic',       name: '레드닷',          price: 70,  adsFovDelta: -8, adsSpeedMult: 1.35, summary: '조준 속도 +35% · 근중거리' },
      { id: 'holo',        slot: 'optic',       name: '홀로그램',        price: 85,  adsFovDelta: -10, adsSpeedMult: 1.25, summary: '광시야 조준 · 속도 +25%' },
      { id: 'acog4x',      slot: 'optic',       name: '4배율 스코프',     price: 130, adsFovOverride: 24, summary: '4× ACOG 쉐브론 광학' },
      { id: 'scope8x',     slot: 'optic',       name: '8배율 스코프',     price: 190, adsFovOverride: 15, summary: '8× 밀도트 정밀 저격' },
      { id: 'scope16x',    slot: 'optic',       name: '16배율 스코프',    price: 280, adsFovOverride: 9,  summary: '16× 초장거리 거리계' },
      // Underbarrel (4)
      { id: 'vgrip',       slot: 'underbarrel', name: '수직 손잡이',      price: 75,  spreadMult: 0.58, recoilMult: 0.86, summary: '집탄 +42% · 반동 -14%' },
      { id: 'agrip',       slot: 'underbarrel', name: '앵글 그립',        price: 85,  adsSpeedMult: 1.38, recoilMult: 0.90, summary: '조준 속도 +38% · 반동 -10%' },
      { id: 'laser',       slot: 'underbarrel', name: '전술 레이저',      price: 95,  spreadMult: 0.42, summary: '지향사격 집탄 +58% · 3D빔' },
      { id: 'bipod',       slot: 'underbarrel', name: '접이식 양각대',    price: 110, recoilMult: 0.60, spreadMult: 0.72, summary: '반동 -40% · 집탄 +28%' },
      // Stock (2)
      { id: 'tacstock',    slot: 'stock',       name: '전술 개머리판',    price: 90,  adsSpeedMult: 1.30, recoilMult: 0.82, summary: '조준 속도 +30% · 반동 -18%' },
      { id: 'heavystock',  slot: 'stock',       name: '저격용 개머리판',  price: 135, recoilMult: 0.64, spreadMult: 0.78, summary: '반동 -36% · 집탄 +22%' },
      // Magazine (3)
      { id: 'extmag',      slot: 'mag',         name: '대용량 탄창',      price: 100, magMult: 1.50, summary: '장탄 수 +50%' },
      { id: 'quickmag',    slot: 'mag',         name: '고속 결합 탄창',   price: 95,  reloadMult: 0.62, summary: '재장전 시간 -38%' },
      { id: 'drum',        slot: 'mag',         name: '60발 드럼 탄창',   price: 180, magMult: 2.00, reloadMult: 1.12, summary: '장탄 수 ×2.0 (초대용량)' }
    ];

    const AMMO_CATALOG = [
      { id: 'light', name: '경량탄 (권총·소총)', price: 35, pack: 45, max: 240, start: 60 },
      { id: 'shell', name: '12G 산탄',          price: 45, pack: 12, max: 64,  start: 16 },
      { id: 'heavy', name: '중화기탄 (저격·로켓)', price: 70, pack: 6,  max: 36,  start: 8 }
    ];

    const CATEGORIES = [
      { key: 'all',      label: '전체 (5)' },
      { key: 'pistol',   label: '권총 (기본)' },
      { key: 'ar',       label: '돌격소총' },
      { key: 'shotgun',  label: '샷건' },
      { key: 'sniper',   label: '저격총' },
      { key: 'launcher', label: '중화기' }
    ];

    const WEAPON_CATALOG = [
      {
        id: 0, num: '01', cat: 'pistol', catLabel: '권총', name: '권총 (M9A3)',
        desc: '기본 지급', ammoType: 'light',
        fireMode: 'semi', reloadStyle: 'pistol_mag', shellType: 'brass',
        rpm: 440, magSize: 15, startReserve: 45, maxReserve: 240, reloadSec: 1.55, damage: 38, pellets: 1,
        price: 0, ammoPrice: 35, ammoPack: 45,
        spread: 0.0055, adsSpread: 0.0002, adsFov: 52, adsOffset: { x: 0.0, y: -0.076, z: -0.32 },
        recoilKick: 0.036, recoilPitch: 0.012,
        muzzleColor: 0xffb84d, tracerColor: 0xffe49e, sfxType: 'pistol', explosionRadius: 0,
        rarityColor: 0x94a3b8, dropWeight: 0,
        stats: { dmg: 55, rof: 65, acc: 84, mob: 98 }
      },
      {
        id: 1, num: '02', cat: 'ar', catLabel: '소총', name: '돌격소총 (M4A1)',
        desc: '자동 연사', ammoType: 'light',
        fireMode: 'auto', reloadStyle: 'rifle_mag', shellType: 'brass',
        rpm: 780, magSize: 30, startReserve: 60, maxReserve: 240, reloadSec: 1.85, damage: 36, pellets: 1,
        price: 240, ammoPrice: 35, ammoPack: 45,
        spread: 0.006, adsSpread: 0.00025, adsFov: 44, adsOffset: { x: 0.0, y: -0.114, z: -0.30 },
        recoilKick: 0.038, recoilPitch: 0.012,
        muzzleColor: 0xffb347, tracerColor: 0xffe49e, sfxType: 'ar', explosionRadius: 0,
        rarityColor: 0x38bdf8, dropWeight: 42,
        stats: { dmg: 72, rof: 80, acc: 86, mob: 80 }
      },
      {
        id: 2, num: '03', cat: 'shotgun', catLabel: '샷건', name: '산탄총 (M870)',
        desc: '근거리 8발 산탄', ammoType: 'shell',
        fireMode: 'semi', reloadStyle: 'shotgun_pump', shellType: 'shotgun_red',
        rpm: 84, magSize: 8, startReserve: 16, maxReserve: 64, reloadSec: 2.35, damage: 22, pellets: 8,
        price: 320, ammoPrice: 45, ammoPack: 12,
        spread: 0.034, adsSpread: 0.016, adsFov: 50, adsOffset: { x: 0.0, y: -0.095, z: -0.32 },
        recoilKick: 0.115, recoilPitch: 0.044,
        muzzleColor: 0xff8c2b, tracerColor: 0xffd27a, sfxType: 'shotgun', explosionRadius: 0,
        rarityColor: 0xf97316, dropWeight: 32,
        stats: { dmg: 96, rof: 28, acc: 58, mob: 76 }
      },
      {
        id: 3, num: '04', cat: 'sniper', catLabel: '저격총', name: '저격총 (BARRETT)',
        desc: '8배율 초고화력', ammoType: 'heavy',
        fireMode: 'semi', reloadStyle: 'sniper_bolt', shellType: 'brass_heavy',
        rpm: 72, magSize: 10, startReserve: 8, maxReserve: 36, reloadSec: 2.75, damage: 195, pellets: 1,
        price: 520, ammoPrice: 70, ammoPack: 6,
        spread: 0.012, adsSpread: 0.0, adsFov: 18, adsOffset: { x: 0.0, y: -0.137, z: -0.26 },
        recoilKick: 0.18, recoilPitch: 0.068,
        muzzleColor: 0xff942e, tracerColor: 0xffe799, sfxType: 'barrett', explosionRadius: 0,
        rarityColor: 0xc084fc, dropWeight: 18,
        stats: { dmg: 100, rof: 30, acc: 98, mob: 48 }
      },
      {
        id: 4, num: '05', cat: 'launcher', catLabel: '로켓', name: '로켓런처 (RPG-7)',
        desc: '광역 폭발', ammoType: 'heavy',
        fireMode: 'projectile', reloadStyle: 'rpg_warhead', shellType: 'none',
        rpm: 38, magSize: 1, startReserve: 4, maxReserve: 36, reloadSec: 2.35, damage: 280, pellets: 1,
        price: 720, ammoPrice: 70, ammoPack: 6,
        spread: 0.003, adsSpread: 0.0, adsFov: 46, adsOffset: { x: 0.0, y: -0.128, z: -0.34 },
        recoilKick: 0.19, recoilPitch: 0.062,
        muzzleColor: 0xff6b22, tracerColor: 0xff8833, sfxType: 'launcher', explosionRadius: 16,
        rarityColor: 0xfacc15, dropWeight: 8,
        stats: { dmg: 100, rof: 18, acc: 78, mob: 50 }
      },
      // 5번부터는 arsenal.js 에 있다. 스테이지 파일의 loot.guns 에 적은 곳에서만 나오고, 무기고에는 보이지 않는다
      ...(window.ApexArsenal ? window.ApexArsenal.CATALOG.map(w => ({ ...w, build: true })) : [])
    ];

    /* -----------------------------------------------------------------------
       3. HIGH-CRAFT MODULAR PRIMITIVES & ATTACHMENTS
       ----------------------------------------------------------------------- */
    function addBox(parent, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      if (rx || ry || rz) m.rotation.set(rx, ry, rz);
      parent.add(m);
      return m;
    }

    function addCyl(parent, rt, rb, len, segs, mat, x, y, z, rx = Math.PI / 2, ry = 0, rz = 0) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, len, segs), mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      parent.add(m);
      return m;
    }

    function addPicatinnyRail(parent, x, y, zStart, zEnd, width = 0.026) {
      const len = Math.abs(zEnd - zStart);
      const midZ = (zStart + zEnd) * 0.5;
      addBox(parent, width, 0.006, len, MAT.steelDark, x, y, midZ);
      const count = Math.min(20, Math.max(3, Math.floor(len / 0.020)));
      for (let i = 0; i < count; i++) {
        const z = zStart + (zEnd - zStart) * ((i + 0.5) / count);
        addBox(parent, width * 1.14, 0.007, 0.010, MAT.gunmetal, x, y + 0.004, z);
      }
    }

    function addOptic(parent, type, yTop, zPos) {
      if (type === 'tritium' || type === 'iron') {
        const dotMat = type === 'tritium' ? MAT.tritium : MAT.steelBrsh;
        addBox(parent, 0.010, 0.014, 0.014, MAT.steelDark, -0.012, yTop + 0.008, zPos + 0.06);
        addBox(parent, 0.010, 0.014, 0.014, MAT.steelDark,  0.012, yTop + 0.008, zPos + 0.06);
        addBox(parent, 0.004, 0.004, 0.004, dotMat, -0.012, yTop + 0.010, zPos + 0.068);
        addBox(parent, 0.004, 0.004, 0.004, dotMat,  0.012, yTop + 0.010, zPos + 0.068);
        return;
      }
      if (type === 'reflex') {
        // Wide-aperture crystal-clear Reflex Sight with pinpoint laser-zeroed Red Dot!
        addBox(parent, 0.038, 0.008, 0.052, MAT.steelDark, 0, yTop + 0.004, zPos);
        addBox(parent, 0.0036, 0.032, 0.012, MAT.steelDark, -0.019, yTop + 0.024, zPos - 0.010);
        addBox(parent, 0.0036, 0.032, 0.012, MAT.steelDark,  0.019, yTop + 0.024, zPos - 0.010);
        addBox(parent, 0.041, 0.0036, 0.012, MAT.steelDark,  0, yTop + 0.040, zPos - 0.010);
        addBox(parent, 0.034, 0.028, 0.0015, MAT.opticGlass, 0, yTop + 0.024, zPos - 0.010);
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0014, 10, 8), MAT.redDot);
        dot.position.set(0, yTop + 0.024, zPos - 0.008);
        dot.renderOrder = 25;
        parent.add(dot);
      } else if (type === 'holo') {
        // Wide-aperture EOTech Holographic Sight with ultra-clear glass & crisp pinpoint Red Dot!
        addBox(parent, 0.048, 0.012, 0.070, MAT.steelDark, 0, yTop + 0.006, zPos);
        addBox(parent, 0.0048, 0.040, 0.046, MAT.gunmetal, -0.023, yTop + 0.031, zPos);
        addBox(parent, 0.0048, 0.040, 0.046, MAT.gunmetal,  0.023, yTop + 0.031, zPos);
        addBox(parent, 0.050, 0.0048, 0.046, MAT.gunmetal,  0, yTop + 0.051, zPos);
        addBox(parent, 0.040, 0.032, 0.0015, MAT.opticGlass, 0, yTop + 0.031, zPos - 0.004);
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0014, 10, 8), MAT.redDot);
        dot.position.set(0, yTop + 0.031, zPos);
        dot.renderOrder = 25;
        parent.add(dot);
      } else if (type === 'sniper') {
        addBox(parent, 0.024, 0.026, 0.020, MAT.steelDark, 0, yTop + 0.014, zPos + 0.055);
        addBox(parent, 0.024, 0.026, 0.020, MAT.steelDark, 0, yTop + 0.014, zPos - 0.055);
        addCyl(parent, 0.017, 0.017, 0.25, 18, MAT.steelDark, 0, yTop + 0.039, zPos);
        addCyl(parent, 0.028, 0.018, 0.080, 18, MAT.gunmetal,  0, yTop + 0.039, zPos - 0.145);
        addCyl(parent, 0.022, 0.018, 0.050, 18, MAT.gunmetal,  0, yTop + 0.039, zPos + 0.130);
        addCyl(parent, 0.020, 0.020, 0.002, 18, MAT.opticGlass,0, yTop + 0.039, zPos + 0.155);
        addCyl(parent, 0.010, 0.010, 0.020, 12, MAT.steelBrsh, 0, yTop + 0.060, zPos, 0, 0, 0);
        addCyl(parent, 0.009, 0.009, 0.020, 12, MAT.steelBrsh, 0.021, yTop + 0.039, zPos, 0, 0, Math.PI / 2);
      }
    }

    // 손과 팔은 hands-hd.js, 총 16종의 모델은 guns-hd.js 에 있다
    const hands = window.ApexHands.createHands(MAT), guns = window.ApexGuns.createGuns(MAT, hands);

    function addExtrudedProfile(parent, pts, thickness, mat, bevel = 0.0028, xOff = 0) {
      const shape = new THREE.Shape();
      shape.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: thickness,
        bevelEnabled: bevel > 0,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 2
      });
      // Map 2D (z_2d, y_2d) extruded along +Z -> rotate Y so profile lies in YZ plane & centered on X!
      geo.translate(0, 0, -thickness * 0.5);
      geo.rotateY(-Math.PI / 2);
      const m = new THREE.Mesh(geo, mat);
      if (xOff) m.position.x = xOff;
      parent.add(m);
      return m;
    }

    /* -----------------------------------------------------------------------
       4. 총 모델에 부착물과 총구 화염을 단다
       ----------------------------------------------------------------------- */
    function buildWeaponModel(meta, includeHands = true) {
      const made = guns.build(meta.id, includeHands, addOptic), { root, anim, defaultOptic } = made;
      const muzzlePos = new THREE.Vector3(...made.muzzle), ejectPos = new THREE.Vector3(...(made.eject || [0.035, 0.05, -0.04]));

      // =====================================================================
      // 3D ATTACHABLE GUNSMITH PART MOUNTS (Physically Appears on Gun in 3D!)
      // =====================================================================
      const attachments3D = {};
      if (includeHands && !meta.build) { // 5번부터의 총은 부착물이 성능에만 반영된다
        const mz = muzzlePos;
        const railY = getOpticRailY(meta.id);
        const railZ = meta.id === 0 ? -0.02 : -0.06;
        const [, underY, underZ] = made.under, underHost = made.underPump ? anim.pump : root; // 하부 부착물은 왼손이 받치는 자리에 단다
        const aheadZ = underZ - (meta.id === 0 || meta.id === 4 ? 0 : made.underPump ? 0.04 : 0.10); // 앵글 그립과 양각대는 손 앞에 단다

        // 1) Tactical Cylindrical Suppressor (Matte Black + Baffle Grooves)
        const supGrp = new THREE.Group();
        addCyl(supGrp, 0.019, 0.019, 0.21, 16, MAT.steelDark, mz.x, mz.y, mz.z - 0.09);
        for (let b = 0; b < 4; b++) addCyl(supGrp, 0.0205, 0.0205, 0.007, 16, MAT.gunmetal, mz.x, mz.y, mz.z - 0.03 - b * 0.042);
        supGrp.visible = false; root.add(supGrp); attachments3D.suppressor = supGrp;

        // 2) Ported Steel Compensator / Muzzle Brake
        const compGrp = new THREE.Group();
        addBox(compGrp, 0.042, 0.032, 0.088, MAT.steelBrsh, mz.x, mz.y, mz.z - 0.04);
        for (let g = 0; g < 3; g++) addBox(compGrp, 0.048, 0.011, 0.012, MAT.gripRub, mz.x, mz.y, mz.z - 0.018 - g * 0.022);
        compGrp.visible = false; root.add(compGrp); attachments3D.compensator = compGrp;

        // 2B) 3-Prong Tactical Flash Hider
        const fhGrp = new THREE.Group();
        addCyl(fhGrp, 0.015, 0.016, 0.068, 12, MAT.steelDark, mz.x, mz.y, mz.z - 0.032);
        for (let p = 0; p < 3; p++) {
          const a = (p / 3) * Math.PI * 2;
          addBox(fhGrp, 0.005, 0.005, 0.042, MAT.steelBrsh, mz.x + Math.cos(a) * 0.013, mz.y + Math.sin(a) * 0.013, mz.z - 0.058);
        }
        fhGrp.visible = false; root.add(fhGrp); attachments3D.flashhider = fhGrp;

        // 2C) Heavy Twin-Baffle Tank Muzzle Brake
        const mbGrp = new THREE.Group();
        addBox(mbGrp, 0.056, 0.038, 0.105, MAT.gunmetal, mz.x, mz.y, mz.z - 0.05);
        addBox(mbGrp, 0.064, 0.014, 0.018, MAT.steelBrsh, mz.x, mz.y, mz.z - 0.03);
        addBox(mbGrp, 0.064, 0.014, 0.018, MAT.steelBrsh, mz.x, mz.y, mz.z - 0.072);
        mbGrp.visible = false; root.add(mbGrp); attachments3D.muzzlebrake = mbGrp;

        // 3) Reflex Red-Dot Optic (Ultra-clear glass + laser-zeroed red dot at y = railY + 0.024!)
        const rdGrp = new THREE.Group();
        addOptic(rdGrp, 'reflex', railY, railZ);
        rdGrp.visible = false; root.add(rdGrp); attachments3D.reddot = rdGrp;

        // 3B) Holographic Wide-Window Optic (y = railY + 0.031!)
        const hlGrp = new THREE.Group();
        addOptic(hlGrp, 'holo', railY, railZ);
        hlGrp.visible = false; root.add(hlGrp); attachments3D.holo = hlGrp;

        // 4) 4x ACOG Optical Scope (Sculpted Tube + Fiber Strip + Ultra-Clear Optical Lens)
        const acogGrp = new THREE.Group();
        addBox(acogGrp, 0.032, 0.018, 0.072, MAT.steelDark, 0, railY + 0.010, railZ);
        addCyl(acogGrp, 0.017, 0.017, 0.145, 16, MAT.tan, 0, railY + 0.034, railZ);
        addCyl(acogGrp, 0.024, 0.017, 0.045, 16, MAT.steelDark, 0, railY + 0.034, railZ - 0.075);
        addCyl(acogGrp, 0.019, 0.019, 0.002, 14, MAT.opticGlass, 0, railY + 0.034, railZ + 0.074);
        addBox(acogGrp, 0.005, 0.005, 0.068, MAT.redDot, 0, railY + 0.054, railZ - 0.01);
        acogGrp.visible = false; root.add(acogGrp); attachments3D.acog4x = acogGrp;

        // 4B) 8x Tactical Rifle Scope
        const s8Grp = new THREE.Group();
        addOptic(s8Grp, 'sniper', railY, railZ);
        s8Grp.visible = false; root.add(s8Grp); attachments3D.scope8x = s8Grp;

        // 4C) 16x Ultra-Precision Long-Range Sniper Scope (Extended Sunshade + Oversized Turrets!)
        const s16Grp = new THREE.Group();
        addBox(s16Grp, 0.026, 0.028, 0.022, MAT.steelDark, 0, railY + 0.015, railZ + 0.065);
        addBox(s16Grp, 0.026, 0.028, 0.022, MAT.steelDark, 0, railY + 0.015, railZ - 0.065);
        addCyl(s16Grp, 0.019, 0.019, 0.34, 18, MAT.steelDark, 0, railY + 0.042, railZ - 0.03);
        addCyl(s16Grp, 0.033, 0.020, 0.11, 18, MAT.gunmetal,  0, railY + 0.042, railZ - 0.22);
        addCyl(s16Grp, 0.024, 0.019, 0.055, 18, MAT.gunmetal, 0, railY + 0.042, railZ + 0.14);
        addCyl(s16Grp, 0.022, 0.022, 0.002, 16, MAT.opticGlass, 0, railY + 0.042, railZ + 0.168);
        addCyl(s16Grp, 0.012, 0.012, 0.026, 12, MAT.gold,     0, railY + 0.066, railZ, 0, 0, 0);
        addCyl(s16Grp, 0.011, 0.011, 0.026, 12, MAT.gold,     0.024, railY + 0.042, railZ, 0, 0, Math.PI / 2);
        s16Grp.visible = false; root.add(s16Grp); attachments3D.scope16x = s16Grp;

        // 5) 수직 손잡이: 소총·산탄총·저격총은 왼손이 이 손잡이를 쥔 모습으로 바뀐다
        if (anim.vgrip) attachments3D.vgrip = anim.vgrip;
        else {
          const vg = new THREE.Group(); addBox(vg, 0.028, 0.012, 0.042, MAT.steelDark, 0, underY, underZ); addCyl(vg, 0.014, 0.016, 0.062, 12, MAT.gripRub, 0, underY - 0.034, underZ, 0, 0, 0);
          vg.visible = false; root.add(vg); attachments3D.vgrip = vg;
        }

        // 5B) Angled Tactical Foregrip (AFG)
        const agGrp = new THREE.Group();
        addBox(agGrp, 0.032, 0.014, 0.115, MAT.steelDark, 0, underY - 0.004, aheadZ);
        addBox(agGrp, 0.030, 0.032, 0.088, MAT.gripRub,   0, underY - 0.024, aheadZ + 0.006, -0.34, 0, 0);
        agGrp.visible = false; underHost.add(agGrp); attachments3D.agrip = agGrp;

        // 5C) Folding Tactical Bipod
        const bpGrp = new THREE.Group();
        addBox(bpGrp, 0.042, 0.018, 0.042, MAT.steelDark, 0, underY - 0.008, aheadZ - 0.01);
        [-0.038, 0.038].forEach(bx => {
          addCyl(bpGrp, 0.007, 0.007, 0.18, 8, MAT.gunmetal, bx, underY - 0.022, aheadZ - 0.09);
          addCyl(bpGrp, 0.011, 0.011, 0.022, 8, MAT.gripRub, bx, underY - 0.022, aheadZ - 0.18);
        });
        bpGrp.visible = false; underHost.add(bpGrp); attachments3D.bipod = bpGrp;

        // 6) Live 3D Green Tactical Laser Sight Module + Projected Laser Beam!
        const lasGrp = new THREE.Group();
        addBox(lasGrp, 0.022, 0.022, 0.068, MAT.tan, 0.034, underY + 0.030, aheadZ);
        addCyl(lasGrp, 0.005, 0.005, 0.012, 8, MAT.laserGrn, 0.034, underY + 0.030, aheadZ - 0.036);
        const beamGeo = new THREE.CylinderGeometry(0.0018, 0.0018, 36, 6);
        beamGeo.rotateX(Math.PI / 2);
        beamGeo.translate(0, 0, -18);
        const beamMat = new THREE.MeshBasicMaterial({ color: 0x00ff66, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false });
        const beamMesh = new THREE.Mesh(beamGeo, beamMat);
        beamMesh.position.set(0.034, underY + 0.030, aheadZ - 0.04);
        lasGrp.add(beamMesh);
        lasGrp.visible = false; underHost.add(lasGrp); attachments3D.laser = lasGrp;

        // 6B) 개머리판 두 가지
        Object.assign(attachments3D, guns.stocks(root, anim));

        // 7) Extended Magazine, 8) Quick-Draw Coupled Mag & 9) 60-Round Drum Mag!
        const magHost = anim.magPivot || root;
        const extGrp = new THREE.Group();
        addBox(extGrp, 0.032, 0.072, 0.052, MAT.steelDark, 0, -0.115, 0.012, 0.16, 0, 0);
        addBox(extGrp, 0.036, 0.014, 0.058, MAT.brass, 0, -0.152, 0.018, 0.16, 0, 0);
        extGrp.visible = false; magHost.add(extGrp); attachments3D.extmag = extGrp;

        const qkGrp = new THREE.Group();
        addBox(qkGrp, 0.036, 0.016, 0.058, MAT.tan, 0, -0.105, 0.012, 0.16, 0, 0);
        const pullLoop = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0045, 6, 14), MAT.shellRed);
        pullLoop.rotation.y = Math.PI / 2; pullLoop.position.set(0, -0.132, 0.016);
        qkGrp.add(pullLoop);
        qkGrp.visible = false; magHost.add(qkGrp); attachments3D.quickmag = qkGrp;

        const drGrp = new THREE.Group();
        addCyl(drGrp, 0.074, 0.074, 0.052, 18, MAT.steelDark, 0, -0.095, 0.0);
        addCyl(drGrp, 0.048, 0.048, 0.056, 14, MAT.gunmetal,  0, -0.095, 0.0);
        drGrp.visible = false; magHost.add(drGrp); attachments3D.drum = drGrp;
      }

      if (!includeHands) return { group: root, meta };

      // Multi-Layered 3D Starburst Muzzle Flash (Bright White-Gold Core + Crossed Radial Petals!)
      const flashCoreMat = new THREE.MeshBasicMaterial({
        color: 0xfff8dc, transparent: true, opacity: 0.96,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      });
      const flashPetalMat = new THREE.MeshBasicMaterial({
        color: meta.muzzleColor, transparent: true, opacity: 0.84,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      });
      const flashGrp = new THREE.Group();
      flashGrp.position.copy(muzzlePos);
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), flashCoreMat);
      core.scale.set(1.2, 1.2, 2.8); core.position.z = -0.06;
      flashGrp.add(core);
      for (let p = 0; p < 6; p++) {
        const petal = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.28, 5), flashPetalMat);
        petal.rotation.z = (p / 6) * Math.PI * 2 + Math.PI / 6;
        petal.rotation.x = -Math.PI / 2 + (p % 2 === 0 ? 0.55 : -0.55);
        petal.position.z = -0.10;
        flashGrp.add(petal);
      }
      const sideJet = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.045, 0.34, 6), flashPetalMat);
      sideJet.rotation.z = Math.PI / 2; sideJet.position.z = -0.04;
      flashGrp.add(sideJet);
      flashGrp.visible = false;
      root.add(flashGrp);
      if (meta.build) flashGrp.traverse(o => { if (o.isMesh && o.material !== flashCoreMat) { o.material = o.material.clone(); o.material.color.setHex(meta.muzzleColor); } });

      root.traverse(obj => {
        if (obj.isMesh) { obj.frustumCulled = false; obj.renderOrder = 10; }
      });

      return { group: root, meta, muzzlePos, ejectPos, flashGrp, anim, attachments3D, defaultOptic };
    }

    // Single source of truth for rail height & exact zeroed optic ADS alignment!
    function getOpticRailY(weaponId) {
      if (weaponId === 0) return 0.068;
      if (weaponId === 3) return 0.098;
      if (weaponId === 4) return 0.106;
      return 0.084;
    }

    function getOpticAdsConfig(meta, attState) {
      const opticId = (attState && attState.optic) || null;
      const railY = getOpticRailY(meta.id);
      if (opticId === 'reddot') {
        const dotY = railY + 0.024;
        const z = meta.id === 0 ? -0.26 : (meta.id === 3 ? -0.24 : -0.28);
        return { adsOffset: { x: 0.0, y: -dotY, z }, aimY: dotY, hasScopeOverlay: false, scopeLabel: '' };
      }
      if (opticId === 'holo') {
        const dotY = railY + 0.031;
        const z = meta.id === 0 ? -0.26 : -0.28;
        return { adsOffset: { x: 0.0, y: -dotY, z }, aimY: dotY, hasScopeOverlay: false, scopeLabel: '' };
      }
      if (opticId === 'acog4x') {
        const axisY = railY + 0.034;
        return { adsOffset: { x: 0.0, y: -axisY, z: -0.24 }, aimY: axisY, hasScopeOverlay: true, scopeLabel: '4× ACOG' };
      }
      if (opticId === 'scope8x') {
        const axisY = railY + 0.039;
        return { adsOffset: { x: 0.0, y: -axisY, z: -0.24 }, aimY: axisY, hasScopeOverlay: true, scopeLabel: '8× TACTICAL' };
      }
      if (opticId === 'scope16x') {
        const axisY = railY + 0.042;
        return { adsOffset: { x: 0.0, y: -axisY, z: -0.22 }, aimY: axisY, hasScopeOverlay: true, scopeLabel: '16× PRECISION' };
      }
      // Default built-in sight (M9A3 iron, M4A1 EOTech holo, M870 ghost-ring, Barrett 8x sniper, RPG ladder)
      return {
        adsOffset: { x: meta.adsOffset.x, y: meta.adsOffset.y, z: meta.adsOffset.z },
        aimY: -meta.adsOffset.y,
        hasScopeOverlay: meta.id === 3,
        scopeLabel: meta.id === 3 ? '8× BARRETT' : ''
      };
    }

    function applyAttachmentsToModel(vm, attState) {
      if (!vm || !vm.attachments3D) return;
      const activeIds = new Set(Object.values(attState || {}).filter(Boolean));
      Object.keys(vm.attachments3D).forEach(k => {
        vm.attachments3D[k].visible = activeIds.has(k);
      });
      // Hide built-in optic (EOTech holo, iron sights, Barrett 8x scope) whenever an external optic is mounted!
      const hasCustomOptic = !!(attState && attState.optic);
      if (vm.defaultOptic) vm.defaultOptic.visible = !hasCustomOptic;
      if (vm.anim && vm.anim.slideOptic) vm.anim.slideOptic.visible = !hasCustomOptic;
      if (vm.anim && vm.anim.stock) vm.anim.stock.visible = !(attState && attState.stock); // 바꿔 단 개머리판만 보인다
      if (vm.anim && vm.anim.vgrip) { vm.anim.holdHand = activeIds.has('vgrip') ? vm.anim.vgrip.userData.hand : vm.anim.leftHand; vm.anim.leftHand.visible = vm.anim.holdHand === vm.anim.leftHand; }
    }

    const modelCache = new Map();
    function getWeaponModel(id) {
      const safeId = ((id % WEAPON_CATALOG.length) + WEAPON_CATALOG.length) % WEAPON_CATALOG.length;
      if (!modelCache.has(safeId)) modelCache.set(safeId, buildWeaponModel(WEAPON_CATALOG[safeId], true));
      return modelCache.get(safeId);
    }

    function createPickupMesh(id) {
      const safeId = ((id % WEAPON_CATALOG.length) + WEAPON_CATALOG.length) % WEAPON_CATALOG.length;
      return buildWeaponModel(WEAPON_CATALOG[safeId], false).group;
    }

    // 근접 무기: 쥔 주먹의 엄지 쪽으로 날이 뻗는 전술 나이프. 원점 = 손잡이 가운데, 칼끝 = +Y, 날 = -Z. hands 가 false 면 3인칭용으로 손을 뺀다
    const knifeSteel = new THREE.MeshStandardMaterial({ color: 0xaebfd0, metalness: 0.25, roughness: 0.35 }), knifeEdge = new THREE.MeshStandardMaterial({ color: 0xe9f1f8, metalness: 0.2, roughness: 0.25 });
    function createKnifeModel(withHand = true) {
      const g = new THREE.Group(), k = new THREE.Group(); // k: 프로필이 (z, y) 평면에 놓이므로 그대로 쓴다
      addExtrudedProfile(k, [[0.017, 0.062], [0.018, 0.215], [0.008, 0.262], [-0.014, 0.312], [-0.020, 0.250], [-0.019, 0.062]], 0.0075, knifeSteel, 0.0015);
      addExtrudedProfile(k, [[-0.013, 0.082], [-0.014, 0.250], [-0.0155, 0.322], [-0.0265, 0.250], [-0.0255, 0.082]], 0.0028, knifeEdge, 0.0008);
      addBox(k, 0.0120, 0.110, 0.005, MAT.steelDark, 0, 0.140, 0.003); for (let i = 0; i < 5; i++) addBox(k, 0.0085, 0.008, 0.007, MAT.steelDark, 0, 0.084 + i * 0.016, 0.0205, 0.5, 0, 0);
      addExtrudedProfile(k, [[-0.038, 0.050], [-0.032, 0.062], [0.028, 0.062], [0.036, 0.050]], 0.026, MAT.steelDark, 0.003);
      const L = (sec, mat, n) => k.add(new THREE.Mesh(window.ApexHands.loft(sec.map(([y, w, t]) => ({ p: new THREE.Vector3(0, y, 0), w, t })), new THREE.Vector3(1, 0, 0), { seg: 16, n: n || 2.6, cap0: false, cap1: false }), mat));
      L([[-0.060, 0.0135, 0.0180], [-0.030, 0.0140, 0.0172], [0.000, 0.0150, 0.0190], [0.030, 0.0140, 0.0172], [0.052, 0.0135, 0.0180]], MAT.gripRub); [-0.046, 0.046].forEach(y => L([[y - 0.003, 0.0155, 0.0200], [y + 0.003, 0.0155, 0.0200]], MAT.gold)); L([[-0.078, 0.0110, 0.0150], [-0.072, 0.0160, 0.0205], [-0.060, 0.0160, 0.0205]], MAT.gold);
      g.add(k); if (withHand) g.userData.hand = hands.hand(g, 1, { a: 0.0150, b: 0.0185, n: 2.6, th0: -0.15, wrist: [0.06, -0.62, 0.78], thumbY: 0.031, flex: 0.36 });
      else { k.rotation.x = -Math.PI / 2; } // 3인칭에서는 칼끝이 앞(-Z)을 본다
      return g;
    }

    // 1인칭 손과 소매를 고른 캐릭터에 맞춘다. 단색이 또렷하도록 무늬는 뺀다
    function setHandStyle({ sleeve, glove, trim, plate, dress }) {
      [[MAT.sleeve, sleeve], [MAT.glove, glove], [MAT.gloveTrim, trim], [MAT.plate, plate || 0xaab4c2]].forEach(([m, hex]) => { m.color.setHex(hex).convertSRGBToLinear(); if (m.map) { m.map = null; m.needsUpdate = true; } }); hands.setDress(dress || 'plate');
    }
    // 쌍검용 손: 손잡이가 Z 축(칼끝 -Z)인 무기를 쥔다
    function addMeleeHand(g, side = 1) { return hands.hand(g, side, { at: [0, 0, 0.022], rot: [-Math.PI / 2, 0, 0], a: 0.0155, b: 0.0160, n: 2.2, th0: -0.10, wrist: [0.08, -0.50, 0.86], thumbY: 0.030, flex: 0.45 }); }

    const previewCache = {};
    const shopPreviewCache = {};

    // Standalone High-Craft 3D Studio Product Models for ALL Parts, Ammo, Utilities & Gear!
    function buildShopItem3D(key) {
      const g = new THREE.Group();
      if (key === 'p_suppressor') {
        addCyl(g, 0.032, 0.032, 0.34, 20, MAT.steelDark, 0, 0, 0, 0, 0, Math.PI / 2);
        for (let b = 0; b < 5; b++) addCyl(g, 0.0345, 0.0345, 0.011, 20, MAT.gunmetal, -0.11 + b * 0.055, 0, 0, 0, 0, Math.PI / 2);
        addCyl(g, 0.025, 0.025, 0.035, 16, MAT.steelBrsh, -0.18, 0, 0, 0, 0, Math.PI / 2);
      } else if (key === 'p_compensator') {
        addBox(g, 0.17, 0.075, 0.068, MAT.steelBrsh, 0, 0, 0);
        for (let i = 0; i < 3; i++) addBox(g, 0.022, 0.082, 0.024, MAT.steelDark, -0.04 + i * 0.042, 0, 0);
        addCyl(g, 0.028, 0.028, 0.04, 14, MAT.gunmetal, -0.10, 0, 0, 0, 0, Math.PI / 2);
      } else if (key === 'p_flashhider') {
        addCyl(g, 0.026, 0.028, 0.075, 16, MAT.steelDark, -0.055, 0, 0, 0, 0, Math.PI / 2);
        for (let p = 0; p < 3; p++) {
          const a = (p / 3) * Math.PI * 2;
          addBox(g, 0.10, 0.012, 0.012, MAT.steelBrsh, 0.03, Math.cos(a) * 0.022, Math.sin(a) * 0.022);
        }
      } else if (key === 'p_muzzlebrake') {
        addBox(g, 0.21, 0.088, 0.092, MAT.gunmetal, 0, 0, 0);
        addBox(g, 0.034, 0.095, 0.098, MAT.steelDark, -0.045, 0, 0);
        addBox(g, 0.034, 0.095, 0.098, MAT.steelDark,  0.045, 0, 0);
        addCyl(g, 0.028, 0.028, 0.04, 14, MAT.steelBrsh, -0.12, 0, 0, 0, 0, Math.PI / 2);
      } else if (key === 'p_reddot') {
        addBox(g, 0.14, 0.028, 0.085, MAT.steelDark, 0, -0.048, 0);
        addBox(g, 0.028, 0.095, 0.014, MAT.gunmetal, -0.02, 0.012, -0.042);
        addBox(g, 0.028, 0.095, 0.014, MAT.gunmetal, -0.02, 0.012,  0.042);
        addBox(g, 0.028, 0.014, 0.098, MAT.gunmetal, -0.02, 0.058,  0);
        addBox(g, 0.006, 0.075, 0.072, MAT.lensBlue, -0.02, 0.012,  0);
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.008, 10, 8), MAT.redDot);
        dot.position.set(-0.015, 0.012, 0); g.add(dot);
      } else if (key === 'p_holo') {
        addBox(g, 0.17, 0.034, 0.096, MAT.steelDark, 0, -0.055, 0);
        addBox(g, 0.12, 0.105, 0.016, MAT.tan, 0, 0.012, -0.046);
        addBox(g, 0.12, 0.105, 0.016, MAT.tan, 0, 0.012,  0.046);
        addBox(g, 0.12, 0.016, 0.108, MAT.tan, 0, 0.062,  0);
        addBox(g, 0.006, 0.076, 0.076, MAT.lensBlue, 0, 0.012, 0);
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8), MAT.redDot);
        dot.position.set(0.006, 0.012, 0); g.add(dot);
      } else if (key === 'p_acog4x') {
        addBox(g, 0.13, 0.036, 0.052, MAT.steelDark, 0, -0.048, 0);
        addCyl(g, 0.034, 0.034, 0.22, 18, MAT.tan, -0.01, 0.012, 0, 0, 0, Math.PI / 2);
        addCyl(g, 0.048, 0.035, 0.085, 18, MAT.steelDark, 0.11, 0.012, 0, 0, 0, Math.PI / 2);
        addBox(g, 0.11, 0.012, 0.012, MAT.redDot, 0.01, 0.052, 0);
      } else if (key === 'p_scope8x') {
        addBox(g, 0.04, 0.048, 0.042, MAT.steelDark, -0.06, -0.038, 0);
        addBox(g, 0.04, 0.048, 0.042, MAT.steelDark,  0.06, -0.038, 0);
        addCyl(g, 0.028, 0.028, 0.29, 18, MAT.steelDark, 0, 0.01, 0, 0, 0, Math.PI / 2);
        addCyl(g, 0.044, 0.030, 0.095, 18, MAT.gunmetal, 0.145, 0.01, 0, 0, 0, Math.PI / 2);
        addCyl(g, 0.036, 0.030, 0.065, 18, MAT.gunmetal, -0.14, 0.01, 0, 0, 0, Math.PI / 2);
        addCyl(g, 0.018, 0.018, 0.034, 12, MAT.steelBrsh, 0, 0.045, 0, 0, 0, 0);
      } else if (key === 'p_scope16x') {
        addBox(g, 0.042, 0.052, 0.045, MAT.steelDark, -0.08, -0.04, 0);
        addBox(g, 0.042, 0.052, 0.045, MAT.steelDark,  0.08, -0.04, 0);
        addCyl(g, 0.030, 0.030, 0.36, 18, MAT.steelDark, -0.01, 0.012, 0, 0, 0, Math.PI / 2);
        addCyl(g, 0.054, 0.032, 0.13, 18, MAT.gunmetal,  0.19, 0.012, 0, 0, 0, Math.PI / 2);
        addCyl(g, 0.038, 0.030, 0.075, 18, MAT.gunmetal, -0.19, 0.012, 0, 0, 0, Math.PI / 2);
        addCyl(g, 0.022, 0.022, 0.042, 12, MAT.gold, 0, 0.054, 0, 0, 0, 0);
        addCyl(g, 0.020, 0.020, 0.042, 12, MAT.gold, 0, 0.012, 0.038, Math.PI / 2, 0, 0);
      } else if (key === 'p_vgrip') {
        addBox(g, 0.085, 0.026, 0.058, MAT.steelDark, 0, 0.072, 0);
        addCyl(g, 0.028, 0.031, 0.18, 14, MAT.gripRub, 0, -0.025, 0, 0, 0, 0);
        for (let r = 0; r < 4; r++) addCyl(g, 0.032, 0.032, 0.012, 14, MAT.carbon, 0, 0.03 - r * 0.038, 0, 0, 0, 0);
      } else if (key === 'p_agrip') {
        addBox(g, 0.21, 0.026, 0.058, MAT.steelDark, 0, 0.032, 0);
        addBox(g, 0.15, 0.058, 0.054, MAT.gripRub, 0.01, -0.016, 0, 0, 0, -0.34);
        addBox(g, 0.035, 0.042, 0.056, MAT.carbon, -0.085, 0.005, 0);
      } else if (key === 'p_laser') {
        addBox(g, 0.17, 0.054, 0.092, MAT.tan, 0, 0, 0);
        addCyl(g, 0.016, 0.016, 0.035, 12, MAT.laserGrn, 0.095, 0.008, 0.022, 0, 0, Math.PI / 2);
        addCyl(g, 0.016, 0.016, 0.035, 12, MAT.steelDark, 0.095, 0.008, -0.022, 0, 0, Math.PI / 2);
        addBox(g, 0.055, 0.014, 0.055, MAT.steelDark, -0.02, 0.032, 0);
      } else if (key === 'p_bipod') {
        addBox(g, 0.07, 0.035, 0.068, MAT.steelDark, 0, 0.068, 0);
        addCyl(g, 0.013, 0.013, 0.21, 10, MAT.gunmetal, 0, -0.035, -0.055, -0.45, 0, 0);
        addCyl(g, 0.013, 0.013, 0.21, 10, MAT.gunmetal, 0, -0.035,  0.055,  0.45, 0, 0);
        addCyl(g, 0.022, 0.022, 0.026, 10, MAT.gripRub, 0, -0.125, -0.10, 0, 0, 0);
        addCyl(g, 0.022, 0.022, 0.026, 10, MAT.gripRub, 0, -0.125,  0.10, 0, 0, 0);
      } else if (key === 'p_tacstock') {
        addCyl(g, 0.026, 0.026, 0.22, 14, MAT.steelDark, -0.04, 0.036, 0, 0, 0, Math.PI / 2);
        addBox(g, 0.16, 0.14, 0.056, MAT.carbon, 0.05, -0.01, 0);
        addBox(g, 0.026, 0.15, 0.060, MAT.gripRub, 0.135, -0.01, 0);
      } else if (key === 'p_heavystock') {
        addBox(g, 0.24, 0.145, 0.064, MAT.tan, 0, -0.01, 0);
        addBox(g, 0.14, 0.042, 0.052, MAT.gripRub, -0.02, 0.078, 0);
        addBox(g, 0.032, 0.155, 0.068, MAT.steelDark, 0.125, -0.01, 0);
      } else if (key === 'p_extmag') {
        addBox(g, 0.075, 0.24, 0.046, MAT.tan, 0, 0, 0, 0, 0, -0.14);
        addBox(g, 0.086, 0.026, 0.054, MAT.steelDark, 0.018, -0.12, 0, 0, 0, -0.14);
        addBox(g, 0.022, 0.095, 0.050, MAT.brass, -0.005, 0.01, 0, 0, 0, -0.14);
      } else if (key === 'p_quickmag') {
        addBox(g, 0.068, 0.20, 0.040, MAT.steelDark, 0, 0, -0.03, 0, 0, -0.12);
        addBox(g, 0.068, 0.20, 0.040, MAT.gunmetal,  0, 0,  0.03, 0, 0, -0.12);
        addBox(g, 0.082, 0.034, 0.115, MAT.tan, 0, 0.01, 0);
        const lp = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.008, 8, 16), MAT.shellRed);
        lp.position.set(0.015, -0.118, 0); g.add(lp);
      } else if (key === 'p_drum') {
        addCyl(g, 0.115, 0.115, 0.078, 22, MAT.steelDark, 0, -0.03, 0, Math.PI / 2, 0, 0);
        addCyl(g, 0.072, 0.072, 0.086, 18, MAT.gunmetal,  0, -0.03, 0, Math.PI / 2, 0, 0);
        addBox(g, 0.062, 0.095, 0.042, MAT.steelDark, 0, 0.095, 0);
      } else if (key === 'a_light') {
        addBox(g, 0.16, 0.11, 0.10, MAT.olive, -0.03, -0.01, -0.02);
        addBox(g, 0.165, 0.022, 0.105, MAT.brass, -0.03, 0.03, -0.02);
        for (let i = 0; i < 5; i++) {
          const bx = -0.05 + i * 0.034;
          addCyl(g, 0.012, 0.012, 0.095, 10, MAT.brass, bx, -0.01, 0.065, 0, 0, 0);
          const tip = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.036, 10), MAT.gold);
          tip.position.set(bx, 0.056, 0.065); g.add(tip);
        }
      } else if (key === 'a_shell') {
        addBox(g, 0.16, 0.10, 0.10, MAT.shellRed, -0.03, -0.01, -0.02);
        for (let i = 0; i < 4; i++) {
          const bx = -0.04 + i * 0.044;
          addCyl(g, 0.017, 0.017, 0.088, 12, MAT.shellRed, bx, 0.005, 0.062, 0, 0, 0);
          addCyl(g, 0.0185, 0.0185, 0.026, 12, MAT.brass, bx, -0.048, 0.062, 0, 0, 0);
        }
      } else if (key === 'a_heavy') {
        addBox(g, 0.18, 0.12, 0.10, MAT.olive, -0.03, -0.01, -0.02);
        addBox(g, 0.19, 0.024, 0.108, MAT.steelDark, -0.03, 0.055, -0.02);
        for (let i = 0; i < 3; i++) {
          const bx = -0.03 + i * 0.052;
          addCyl(g, 0.016, 0.018, 0.135, 12, MAT.brass, bx, 0.0, 0.068, 0, 0, 0);
          const tip = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.055, 12), MAT.gold);
          tip.position.set(bx, 0.095, 0.068); g.add(tip);
        }
      } else if (key === 'u_frag') {
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 14), MAT.olive);
        body.scale.set(0.95, 1.08, 0.95); g.add(body);
        addCyl(g, 0.026, 0.032, 0.045, 12, MAT.steelDark, 0, 0.115, 0, 0, 0, 0);
        addBox(g, 0.022, 0.11, 0.014, MAT.steelBrsh, 0.055, 0.065, 0, 0, 0, -0.35);
        const pin = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.005, 8, 16), MAT.chrome);
        pin.position.set(-0.045, 0.122, 0); g.add(pin);
      } else if (key === 'u_recon') {
        addCyl(g, 0.072, 0.082, 0.14, 18, MAT.steelDark, 0, -0.01, 0, 0, 0, 0);
        addCyl(g, 0.078, 0.078, 0.018, 18, new THREE.MeshBasicMaterial({ color: 0x00f5d4 }), 0, 0.015, 0, 0, 0, 0);
        addCyl(g, 0.078, 0.078, 0.014, 18, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }), 0, -0.032, 0, 0, 0, 0);
        addCyl(g, 0.008, 0.010, 0.095, 8, MAT.steelBrsh, 0, 0.10, 0, 0, 0, 0);
      } else if (key === 'g_medkit') {
        addBox(g, 0.20, 0.15, 0.085, MAT.tan, 0, 0, 0);
        addBox(g, 0.18, 0.022, 0.09, MAT.steelDark, 0, 0.082, 0);
        addBox(g, 0.078, 0.024, 0.012, MAT.shellRed, 0, 0, 0.046);
        addBox(g, 0.024, 0.078, 0.012, MAT.shellRed, 0, 0, 0.046);
      } else if (key === 'g_armor') {
        addBox(g, 0.18, 0.21, 0.042, MAT.steelDark, 0, 0, 0);
        addBox(g, 0.14, 0.15, 0.052, MAT.carbon, 0, -0.01, 0);
        addBox(g, 0.042, 0.055, 0.048, MAT.steelDark, -0.065, 0.125, 0);
        addBox(g, 0.042, 0.055, 0.048, MAT.steelDark,  0.065, 0.125, 0);
        addBox(g, 0.12, 0.025, 0.058, MAT.tan, 0, 0.04, 0);
      }
      return g;
    }

    function renderWeaponPreviews(mainRenderer) {
      if (!mainRenderer || typeof document === 'undefined') return previewCache;
      try {
        const W = 520, H = 300;
        const pScene = new THREE.Scene();
        pScene.background = new THREE.Color(0x8a5a22);
        const pCam = new THREE.PerspectiveCamera(32, W / H, 0.02, 20);
        // 3-Point AAA Tactical Studio Lighting + Subtle Floor Grid Reflection Plane!
        const keyL = new THREE.DirectionalLight(0xfff6e8, 2.75); keyL.position.set(2.4, 3.0, 2.6);
        const rimL = new THREE.DirectionalLight(0x38bdf8, 2.10); rimL.position.set(-2.6, 1.8, -2.2);
        const goldL = new THREE.DirectionalLight(0xfacc15, 0.85); goldL.position.set(1.2, -1.6, 2.4);
        const ambL = new THREE.HemisphereLight(0xe0f2fe, 0x162033, 1.35);
        pScene.add(keyL, rimL, goldL, ambL);

        const prevTarget = mainRenderer.getRenderTarget();
        const prevSize = new THREE.Vector2();
        mainRenderer.getSize(prevSize);
        const prevPR = mainRenderer.getPixelRatio();
        const prevTone = mainRenderer.toneMapping;
        const prevEnc = mainRenderer.outputEncoding;

        mainRenderer.setRenderTarget(null);
        mainRenderer.setPixelRatio(1);
        mainRenderer.setSize(W, H, false);
        mainRenderer.toneMapping = THREE.ACESFilmicToneMapping;
        mainRenderer.outputEncoding = THREE.sRGBEncoding;

        // 게임 화면과 같은 잉크 외곽선·색감으로 썸네일을 찍는다
        const toonFX = window.ApexFX && window.ApexFX.ApexPostFX ? new window.ApexFX.ApexPostFX(mainRenderer, W, H) : null;
        if (toonFX) { toonFX.lite = true; toonFX.garageMode = 1.0; toonFX.exposure = 1.25; }
        const shoot = () => { if (toonFX) toonFX.render(pScene, pCam); else mainRenderer.render(pScene, pCam); };

        // Generous Studio Framing so Long Weapons (Barrett / RPG-7 / M870) NEVER clip edges!
        const views = [
          { cam: [0.42, 0.08, -0.02], look: [0, 0.01, -0.03] },   // Pistol M9A3
          { cam: [1.05, 0.16, -0.14], look: [0, 0.01, -0.18] },   // M4A1
          { cam: [1.08, 0.16, -0.13], look: [0, 0.01, -0.19] },   // M870
          { cam: [1.46, 0.20, -0.22], look: [0, 0.02, -0.28] },   // Barrett M82
          { cam: [1.26, 0.18, -0.18], look: [0, 0.03, -0.22] }    // RPG-7
        ];

        for (let id = 0; id < WEAPON_CATALOG.length; id++) {
          const grp = buildWeaponModel(WEAPON_CATALOG[id], false).group;
          grp.rotation.y = 0.24;
          grp.rotation.z = -0.04;
          pScene.add(grp);
          const v = views[id] || { cam: [1.15, 0.18, -0.16], look: [0, 0.0, -0.20] };
          pCam.position.set(v.cam[0], v.cam[1], v.cam[2]);
          pCam.lookAt(v.look[0], v.look[1], v.look[2]);
          shoot();
          const url = mainRenderer.domElement.toDataURL('image/png');
          previewCache[id] = url;
          shopPreviewCache[`w${id}`] = url;
          pScene.remove(grp);
        }

        // Render all 18 Gunsmith Parts + 2 Utilities + 2 Gear Items (NO dead ammo renders!)
        const itemKeys = [
          ...ATTACHMENT_CATALOG.map(a => `p_${a.id}`),
          'u_frag', 'u_recon', 'g_medkit', 'g_armor'
        ];
        itemKeys.forEach(k => {
          const grp = buildShopItem3D(k);
          grp.rotation.y = -0.44;
          grp.rotation.x = 0.18;
          pScene.add(grp);
          const dist = (k === 'p_scope16x' || k === 'p_suppressor' || k === 'p_scope8x') ? 0.68 : 0.52;
          pCam.position.set(0.0, 0.07, dist);
          pCam.lookAt(0, 0, 0);
          shoot();
          shopPreviewCache[k] = mainRenderer.domElement.toDataURL('image/png');
          pScene.remove(grp);
        });

        if (toonFX) toonFX.dispose();
        mainRenderer.setPixelRatio(prevPR);
        mainRenderer.setSize(prevSize.x, prevSize.y, false);
        mainRenderer.toneMapping = prevTone;
        mainRenderer.outputEncoding = prevEnc;
        mainRenderer.setRenderTarget(prevTarget);
      } catch (e) {}
      return previewCache;
    }

    return {
      CATEGORIES,
      ATTACHMENT_SLOTS,
      ATTACHMENT_CATALOG,
      AMMO_CATALOG,
      WEAPON_CATALOG,
      COUNT: WEAPON_CATALOG.length,
      getWeaponModel,
      createKnifeModel,
      setHandStyle,
      addMeleeHand,
      poseArms: hands.poseArms,
      HOLD: window.ApexGuns.HOLD,
      applyAttachmentsToModel,
      getOpticRailY,
      getOpticAdsConfig,
      createPickupMesh,
      renderWeaponPreviews,
      getWeaponPreview: (id) => previewCache[id] || '',
      getShopPreview: (key) => shopPreviewCache[key] || ''
    };
  }

  window.ApexWeaponsHD = {
    createWeaponSystem
  };
})();
