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

    // Sculpted Articulated Tactical Gloved Hand (Tapered Forearm, Velcro Wrist Cuff, Contoured Palm, Carbon Knuckles, Thumb & 4 Gripping Fingers!)
    function addTacticalHand(parent, x, y, z, side = 1, rotX = 0.2) {
      const h = new THREE.Group();
      h.position.set(x, y, z);
      h.rotation.set(rotX, side * 0.16, 0);
      // Tapered tactical jacket forearm sleeve
      addCyl(h, 0.032, 0.044, 0.24, 12, MAT.sleeve, side * 0.015, -0.042, 0.155, Math.PI / 2 - 0.24, side * 0.12, 0);
      // Rounded wrist cuff + tactical watch/strap
      addCyl(h, 0.031, 0.033, 0.034, 12, MAT.gloveTrim, side * 0.004, -0.014, 0.052, Math.PI / 2 - 0.16, 0, 0);
      // Contoured palm + carbon knuckle shell
      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 10), MAT.glove);
      palm.scale.set(0.92, 0.72, 1.15);
      h.add(palm);
      addBox(h, 0.056, 0.012, 0.022, MAT.carbon, 0, 0.023, -0.016);
      // 4 Curved articulated gloved fingers wrapping the grip/forend!
      for (let f = 0; f < 4; f++) {
        const fx = -0.021 + f * 0.014;
        addCyl(h, 0.0072, 0.0080, 0.034, 7, MAT.glove, fx, 0.009, -0.034, Math.PI / 2 + 0.45, 0, 0);
        addCyl(h, 0.0064, 0.0072, 0.028, 7, MAT.gloveTrim, fx, -0.012, -0.042, 0.35, 0, 0);
      }
      // Articulated opposing thumb
      addCyl(h, 0.0082, 0.0092, 0.040, 7, MAT.glove, -side * 0.030, 0.014, -0.012, Math.PI / 2 - 0.35, -side * 0.55, 0);
      parent.add(h);
      return h;
    }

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
       4. AAA SCULPTED 3D BUILDERS FOR THE 5 SIGNATURE WEAPONS (WITH/WITHOUT HANDS)
       ----------------------------------------------------------------------- */
    function buildWeaponModel(meta, includeHands = true) {
      const root = new THREE.Group();
      const defaultOptic = new THREE.Group();
      root.add(defaultOptic);
      const anim = {
        slide: null,
        bolt: null,
        pump: null,
        magPivot: null,
        warhead: null,
        leftHand: null
      };
      let muzzlePos = new THREE.Vector3(0, 0.05, -0.55);
      let ejectPos = new THREE.Vector3(0.035, 0.05, -0.04);

      if (meta.id === 0) {
        // =====================================================================
        // 01: BERETTA M9A3 TACTICAL 9MM (Two-Tone FDE Frame + Open-Top Matte Slide + Match Barrel + X300 Light)
        // =====================================================================
        // Beveled Ergonomic Lower Frame + Beavertail + Dust Cover Rail
        addExtrudedProfile(root, [
          [-0.145, 0.004], [-0.145, 0.032], [0.088, 0.032], [0.098, 0.022],
          [0.072, 0.004], [0.064, -0.006], [0.012, -0.004], [-0.048, -0.002],
          [-0.062, 0.002], [-0.138, 0.002]
        ], 0.030, MAT.tan, 0.0025);

        // Ergonomic Angled Pistol Grip + Flared Magwell
        addExtrudedProfile(root, [
          [0.006, 0.002], [0.066, 0.006], [0.086, -0.106], [0.082, -0.114],
          [0.022, -0.106], [0.012, -0.022]
        ], 0.029, MAT.tan, 0.003);
        // Checkered Black G10 Side Grip Panels (Left & Right)
        [-0.0165, 0.0165].forEach(gx => {
          addExtrudedProfile(root, [
            [0.016, -0.010], [0.060, -0.008], [0.076, -0.094], [0.030, -0.090]
          ], 0.004, MAT.gripRub, 0.001, gx);
        });
        // Contoured Trigger Guard + Curved Chrome Trigger
        addBox(root, 0.011, 0.005, 0.058, MAT.tan, 0, -0.029, -0.018);
        addBox(root, 0.011, 0.032, 0.006, MAT.tan, 0, -0.013, -0.045, 0.14, 0, 0);
        addBox(root, 0.005, 0.020, 0.007, MAT.chrome, 0, -0.010, -0.012, 0.42, 0, 0);
        // Takedown Lever + Mag Release Button
        addCyl(root, 0.0045, 0.0045, 0.038, 8, MAT.steelDark, 0, 0.016, -0.056, 0, 0, Math.PI / 2);
        addCyl(root, 0.004, 0.004, 0.036, 8, MAT.steelDark, 0, -0.012, 0.012, 0, 0, Math.PI / 2);

        // Removable 15-Round Magazine with Extended Tactical Baseplate
        const magPivot = new THREE.Group();
        magPivot.position.set(0, -0.062, 0.044);
        addBox(magPivot, 0.023, 0.116, 0.038, MAT.steelDark, 0, 0, 0, 0.22, 0, 0);
        addBox(magPivot, 0.033, 0.016, 0.048, MAT.gunmetal, 0, -0.060, 0.015, 0.22, 0, 0);
        addCyl(magPivot, 0.0042, 0.0042, 0.022, 8, MAT.brass, 0, 0.058, -0.012); // Top 9mm round!
        root.add(magPivot);
        anim.magPivot = magPivot;

        // Beveled Matte-Black Open-Top Beretta Slide + Cocking Serrations + Ambi Safety + Spur Hammer
        const slide = new THREE.Group();
        addExtrudedProfile(slide, [
          [-0.156, 0.031], [-0.156, 0.056], [-0.142, 0.066], [0.068, 0.066],
          [0.076, 0.054], [0.074, 0.031]
        ], 0.032, MAT.gunmetal, 0.0028);
        // Rear & Front Tactile Cocking Serrations
        for (let k = 0; k < 7; k++) {
          addBox(slide, 0.039, 0.024, 0.0032, MAT.steelDark, 0, 0.048, 0.010 + k * 0.008);
        }
        for (let k = 0; k < 4; k++) {
          addBox(slide, 0.039, 0.018, 0.003, MAT.steelDark, 0, 0.047, -0.125 + k * 0.008);
        }
        // Exposed Chrome Chamber Hood + Ejection Port
        addBox(slide, 0.024, 0.016, 0.048, MAT.chrome, 0.006, 0.055, -0.038);
        // Ambi Slide Safety Levers + Exposed Cocked Hammer
        addCyl(slide, 0.006, 0.006, 0.044, 8, MAT.steelDark, 0, 0.054, 0.048, 0, 0, Math.PI / 2);
        addExtrudedProfile(slide, [
          [0.072, 0.036], [0.092, 0.058], [0.084, 0.064], [0.068, 0.048]
        ], 0.008, MAT.steelBrsh, 0.001);
        // Rear Tritium U-Notch Sight + Glowing Front Tritium Blade (Aligned at exact y = 0.076!)
        const slideOptic = new THREE.Group();
        addOptic(slideOptic, 'tritium', 0.066, -0.006);
        slide.add(slideOptic);
        anim.slideOptic = slideOptic;
        addBox(slide, 0.0045, 0.011, 0.014, MAT.steelDark, 0, 0.072, -0.142);
        addBox(slide, 0.0040, 0.0040, 0.0040, MAT.tritium, 0, 0.076, -0.136);
        root.add(slide);
        anim.slide = slide;

        // Match-Grade Polished Stainless Threaded Barrel + Thread Protector Cap
        addCyl(root, 0.0105, 0.0105, 0.14, 16, MAT.chrome, 0, 0.047, -0.125);
        addCyl(root, 0.0118, 0.0118, 0.022, 14, MAT.steelDark, 0, 0.047, -0.186);
        addCyl(root, 0.0065, 0.0065, 0.006, 12, MAT.gripRub, 0, 0.047, -0.196); // Bore hole!

        // Underbarrel SureFire X300 Weapon Light + Green Laser Emitter
        addBox(root, 0.026, 0.016, 0.068, MAT.steelDark, 0, -0.004, -0.105);
        addCyl(root, 0.012, 0.011, 0.034, 14, MAT.gunmetal, 0, -0.006, -0.146);
        addCyl(root, 0.0095, 0.0095, 0.004, 12, MAT.lensBlue, 0, -0.006, -0.163);
        addCyl(root, 0.0038, 0.0038, 0.012, 8, MAT.laserGrn, 0.012, 0.004, -0.138);

        if (includeHands) {
          addTacticalHand(root, 0, -0.074, 0.050, 1, 0.25);
          anim.leftHand = addTacticalHand(root, -0.032, -0.082, 0.042, -1, 0.22);
        }
        muzzlePos.set(0, 0.047, -0.21);
        ejectPos.set(0.032, 0.055, -0.038);

      } else if (meta.id === 1) {
        // =====================================================================
        // 02: M4A1 SOPMOD II (Beveled AR-15 Receiver + M-LOK Rail + Curved PMAG + EOTech + PEQ-15 + Crane Stock)
        // =====================================================================
        // Sculpted Upper & Lower Receiver with Magwell Flare
        addExtrudedProfile(root, [
          [-0.215, 0.012], [-0.215, 0.076], [0.095, 0.076], [0.102, 0.062],
          [0.096, 0.006], [0.056, -0.018], [-0.056, -0.018], [-0.085, -0.036],
          [-0.188, -0.036], [-0.205, 0.004]
        ], 0.046, MAT.gunmetal, 0.003);
        // Brass Deflector + Forward Assist + Charging Handle
        addBox(root, 0.018, 0.022, 0.024, MAT.steelDark, 0.030, 0.056, 0.018, 0, 0.35, 0);
        addCyl(root, 0.007, 0.008, 0.034, 10, MAT.steelDark, 0.029, 0.044, 0.048, Math.PI / 2, 0.35, 0);
        addBox(root, 0.042, 0.012, 0.020, MAT.steelDark, 0, 0.068, 0.104);
        // Trigger Guard + Curved Trigger + Selector Switch
        addBox(root, 0.012, 0.005, 0.062, MAT.steelDark, 0, -0.044, -0.012);
        addBox(root, 0.005, 0.022, 0.007, MAT.chrome, 0, -0.028, -0.008, 0.32, 0, 0);
        addCyl(root, 0.006, 0.006, 0.058, 8, MAT.steelBrsh, 0, 0.002, 0.038, 0, 0, Math.PI / 2);

        // Ergonomic Magpul Pistol Grip
        addExtrudedProfile(root, [
          [0.024, -0.010], [0.076, -0.006], [0.106, -0.118], [0.060, -0.126], [0.032, -0.032]
        ], 0.030, MAT.gripRub, 0.003);

        // Buffer Tube + SOPMOD Crane Collapsible Stock + Rubber Buttpad
        addCyl(root, 0.018, 0.018, 0.24, 14, MAT.steelDark, 0, 0.046, 0.215);
        addExtrudedProfile(root, [
          [0.145, 0.064], [0.345, 0.064], [0.352, -0.062], [0.312, -0.064], [0.165, 0.016]
        ], 0.042, MAT.polymer, 0.0035);
        addBox(root, 0.044, 0.128, 0.014, MAT.gripRub, 0, 0.001, 0.355);

        // Free-Float M-LOK Tactical Handguard w/ Ventilation Slots + Angled Foregrip (AFG)
        addExtrudedProfile(root, [
          [-0.525, 0.012], [-0.525, 0.074], [-0.216, 0.074], [-0.216, 0.012]
        ], 0.048, MAT.carbon, 0.003);
        for (let v = 0; v < 5; v++) {
          addBox(root, 0.056, 0.010, 0.034, MAT.steelDark, 0, 0.044, -0.26 - v * 0.054);
          addBox(root, 0.056, 0.008, 0.028, MAT.gunmetal, 0, 0.024, -0.26 - v * 0.054);
        }
        // Angled Tactical Foregrip under handguard
        addExtrudedProfile(root, [
          [-0.42, 0.010], [-0.30, 0.010], [-0.315, -0.034], [-0.385, -0.026]
        ], 0.032, MAT.tan, 0.0025);

        // Full-Length Top Picatinny Rail + Low-Profile PEQ-15 Laser Module + SureFire Flashlight (Zero sightline obstruction!)
        addPicatinnyRail(root, 0, 0.079, -0.51, 0.09);
        addBox(root, 0.044, 0.016, 0.074, MAT.tan, 0.006, 0.088, -0.43);
        addCyl(root, 0.0045, 0.0045, 0.014, 10, MAT.laserGrn, 0.018, 0.088, -0.472);
        addCyl(root, 0.0045, 0.0045, 0.014, 10, MAT.steelDark, -0.008, 0.088, -0.472);
        addCyl(root, 0.013, 0.012, 0.095, 12, MAT.steelDark, 0.036, 0.044, -0.45);
        addCyl(root, 0.010, 0.010, 0.004, 12, MAT.lensBlue, 0.036, 0.044, -0.498);

        // Chrome Bolt Carrier Group inside Ejection Port
        anim.bolt = addBox(root, 0.014, 0.020, 0.074, MAT.chrome, 0.024, 0.048, -0.055);
        anim.slide = anim.bolt;

        // Curved 30-Round Tan PMAG Magazine with Ribbing & Brass Window!
        const magPivot = new THREE.Group();
        magPivot.position.set(0, -0.068, -0.145);
        addExtrudedProfile(magPivot, [
          [-0.032, 0.042], [0.032, 0.042], [0.024, -0.048], [0.002, -0.125],
          [-0.058, -0.112], [-0.038, -0.042]
        ], 0.028, MAT.tan, 0.002);
        addBox(magPivot, 0.031, 0.054, 0.016, MAT.brass, 0, -0.036, -0.018, -0.14, 0, 0);
        addBox(magPivot, 0.034, 0.012, 0.066, MAT.steelDark, 0, -0.122, -0.028, -0.22, 0, 0);
        root.add(magPivot);
        anim.magPivot = magPivot;

        // Heavy Carbine Barrel + Low-Profile Gas Block + Ported Tactical Compensator
        addCyl(root, 0.013, 0.015, 0.28, 16, MAT.steelDark, 0, 0.045, -0.62);
        addBox(root, 0.020, 0.034, 0.028, MAT.steelDark, 0, 0.052, -0.57);
        addCyl(root, 0.017, 0.016, 0.068, 14, MAT.gunmetal, 0, 0.045, -0.775);
        for (let g = 0; g < 3; g++) addBox(root, 0.038, 0.008, 0.009, MAT.gripRub, 0, 0.045, -0.755 - g * 0.016);

        // EOTech EXPS3 Holographic Sight (auto-hidden if reddot or acog4x is mounted!)
        addOptic(defaultOptic, 'holo', 0.083, -0.05);
        if (includeHands) {
          addTacticalHand(root, 0, -0.078, 0.065, 1, 0.24);
          anim.leftHand = addTacticalHand(root, -0.032, -0.022, -0.35, -1, 0.12);
        }
        muzzlePos.set(0, 0.045, -0.82);
        ejectPos.set(0.038, 0.050, -0.055);

      } else if (meta.id === 2) {
        // =====================================================================
        // 03: M870 TACTICAL BREACHER PUMP (Rounded Steel Receiver + Heat Shield + 6-Shell Side Saddle + Breacher Choke)
        // =====================================================================
        // Rounded-Top Sculpted Steel Receiver
        addExtrudedProfile(root, [
          [-0.21, 0.000], [-0.21, 0.068], [-0.19, 0.078], [0.095, 0.078],
          [0.125, 0.058], [0.118, -0.002]
        ], 0.048, MAT.steelDark, 0.004);
        // Chrome Bolt Visible in Ejection Port + Trigger Guard
        addBox(root, 0.014, 0.022, 0.076, MAT.chrome, 0.025, 0.044, -0.065);
        addBox(root, 0.012, 0.005, 0.056, MAT.steelDark, 0, -0.030, 0.020);
        addBox(root, 0.005, 0.022, 0.007, MAT.chrome, 0, -0.014, 0.025, 0.30, 0, 0);

        // Contoured Walnut Monte Carlo Stock + Rubber Recoil Pad
        addExtrudedProfile(root, [
          [0.105, 0.052], [0.155, 0.044], [0.365, 0.042], [0.375, -0.082],
          [0.165, -0.044], [0.075, -0.092], [0.044, -0.088], [0.082, -0.002]
        ], 0.040, MAT.walnut, 0.0045);
        addBox(root, 0.042, 0.126, 0.018, MAT.gripRub, 0, -0.020, 0.376);

        // Heavy 18.5" Barrel + Ventilated Steel Heat Shield + Magazine Tube + Clamp + Toothed Breacher Choke
        addCyl(root, 0.018, 0.020, 0.52, 18, MAT.steelDark, 0, 0.056, -0.46);
        addCyl(root, 0.0225, 0.0225, 0.34, 16, MAT.gunmetal, 0, 0.059, -0.39); // Heat shield shroud
        for (let h = 0; h < 7; h++) addBox(root, 0.048, 0.007, 0.014, MAT.gripRub, 0, 0.066, -0.25 - h * 0.042);
        addCyl(root, 0.0155, 0.0155, 0.48, 16, MAT.gunmetal, 0, 0.017, -0.44); // Under-barrel mag tube
        addBox(root, 0.036, 0.058, 0.024, MAT.steelDark, 0, 0.036, -0.60);     // Barrel-to-tube tactical clamp
        // Aggressive Breacher Standoff Muzzle Choke
        addCyl(root, 0.022, 0.019, 0.056, 12, MAT.steelBrsh, 0, 0.056, -0.735);
        for (let g = 0; g < 3; g++) addBox(root, 0.046, 0.008, 0.008, MAT.gripRub, 0, 0.056, -0.72 - g * 0.014);

        // 6-Shell Tactical Side-Saddle Carrier (Red 12ga Hulls + Brass Bases!)
        addBox(root, 0.010, 0.032, 0.175, MAT.steelDark, -0.031, 0.034, -0.065);
        for (let s = 0; s < 6; s++) {
          const sz = -0.135 + s * 0.028;
          addCyl(root, 0.0082, 0.0082, 0.052, 10, MAT.shellRed, -0.038, 0.036, sz, 0, 0, 0);
          addCyl(root, 0.0088, 0.0088, 0.014, 10, MAT.brass,    -0.038, 0.064, sz, 0, 0, 0);
        }

        // Ribbed Tactical Pump Forend
        const pump = new THREE.Group();
        pump.position.set(0, 0.016, -0.36);
        addCyl(pump, 0.029, 0.028, 0.22, 14, MAT.walnut, 0, 0, 0);
        for (let r = 0; r < 6; r++) addCyl(pump, 0.0305, 0.0305, 0.008, 14, MAT.gripRub, 0, 0, -0.08 + r * 0.032);
        if (includeHands) anim.leftHand = addTacticalHand(pump, -0.028, -0.036, 0.01, -1, 0.12);
        root.add(pump);
        anim.pump = pump;

        // Top Picatinny Rail + Ghost-Ring Tritium Sights (Aligned at exact y = 0.095!)
        addPicatinnyRail(root, 0, 0.081, -0.18, 0.08);
        addOptic(defaultOptic, 'tritium', 0.085, -0.04);
        addBox(root, 0.006, 0.016, 0.016, MAT.steelDark, 0, 0.086, -0.68);
        addBox(root, 0.0045, 0.0045, 0.0045, MAT.tritium, 0, 0.095, -0.675);
        if (includeHands) addTacticalHand(root, 0, -0.072, 0.062, 1, 0.24);
        muzzlePos.set(0, 0.056, -0.77);
        ejectPos.set(0.038, 0.048, -0.065);

      } else if (meta.id === 3) {
        // =====================================================================
        // 04: BARRETT M82A1 .50 BMG (Chamfered Steel Chassis + Fluted Barrel + Arrowhead Tank Brake + Nightforce Scope)
        // =====================================================================
        // Heavy Chamfered Upper/Lower Steel Chassis + Carry Handle
        addExtrudedProfile(root, [
          [-0.34, 0.000], [-0.34, 0.082], [-0.32, 0.092], [0.16, 0.092],
          [0.18, 0.076], [0.18, -0.008], [0.06, -0.018], [-0.26, -0.018], [-0.33, 0.000]
        ], 0.060, MAT.steelDark, 0.0035);
        // Side Ventilation Cooling Slots + Bolt Handle
        for (let v = 0; v < 5; v++) addBox(root, 0.068, 0.012, 0.036, MAT.gunmetal, 0, 0.056, -0.28 + v * 0.056);
        addBox(root, 0.022, 0.022, 0.095, MAT.chrome, 0.031, 0.052, -0.05);
        anim.bolt = addCyl(root, 0.0095, 0.0095, 0.072, 12, MAT.chrome, 0.056, 0.052, 0.01, 0, 0, Math.PI / 2);

        // Heavy Padded Buttstock + Cheek Riser + Monopod
        addExtrudedProfile(root, [
          [0.175, 0.084], [0.42, 0.084], [0.43, -0.058], [0.36, -0.058], [0.175, -0.008]
        ], 0.052, MAT.tan, 0.0035);
        addBox(root, 0.056, 0.146, 0.022, MAT.gripRub, 0, 0.013, 0.432);
        addCyl(root, 0.010, 0.010, 0.075, 10, MAT.steelDark, 0, -0.072, 0.36, 0, 0, 0);

        // Ergonomic Grip + Trigger Guard
        addExtrudedProfile(root, [
          [0.024, -0.014], [0.074, -0.010], [0.104, -0.122], [0.056, -0.128], [0.032, -0.036]
        ], 0.032, MAT.gripRub, 0.003);
        addBox(root, 0.014, 0.006, 0.062, MAT.steelDark, 0, -0.048, -0.014);

        // Massive 10-Round .50 BMG Steel Box Magazine with Ribbing!
        const magPivot = new THREE.Group();
        magPivot.position.set(0, -0.084, -0.17);
        addExtrudedProfile(magPivot, [
          [-0.062, 0.072], [0.062, 0.072], [0.056, -0.082], [-0.068, -0.074]
        ], 0.038, MAT.steelDark, 0.0025);
        for (let r = 0; r < 3; r++) addBox(magPivot, 0.045, 0.128, 0.010, MAT.gunmetal, 0, -0.005, -0.036 + r * 0.036);
        addCyl(magPivot, 0.007, 0.007, 0.095, 8, MAT.brass, 0, 0.074, 0); // Massive .50 BMG cartridge!
        root.add(magPivot);
        anim.magPivot = magPivot;

        // Heavy Fluted Match Barrel + Folded Tactical Bipod
        addCyl(root, 0.020, 0.026, 0.66, 18, MAT.steelDark, 0, 0.052, -0.66);
        for (let fl = 0; fl < 6; fl++) {
          const fa = (fl / 6) * Math.PI * 2;
          addCyl(root, 0.004, 0.004, 0.50, 6, MAT.gunmetal, Math.cos(fa) * 0.022, 0.052 + Math.sin(fa) * 0.022, -0.64);
        }
        // Folded Bipod Legs w/ Rubber Feet
        [-0.046, 0.046].forEach(bx => {
          addCyl(root, 0.009, 0.009, 0.28, 10, MAT.gunmetal, bx, -0.008, -0.48);
          addCyl(root, 0.014, 0.014, 0.026, 10, MAT.gripRub, bx, -0.008, -0.62);
        });

        // Iconic Twin-Chamber Arrowhead Tank Muzzle Brake!
        addExtrudedProfile(root, [
          [-1.06, 0.030], [-0.95, 0.024], [-0.95, 0.080], [-1.06, 0.074]
        ], 0.076, MAT.steelDark, 0.003);
        addBox(root, 0.092, 0.016, 0.024, MAT.steelBrsh, 0, 0.052, -0.98);
        addBox(root, 0.092, 0.016, 0.024, MAT.steelBrsh, 0, 0.052, -1.03);

        // Full-Length Top Rail + Nightforce 8x Sniper Scope (auto-hidden if reddot or acog4x is mounted!)
        addPicatinnyRail(root, 0, 0.094, -0.32, 0.14);
        addOptic(defaultOptic, 'sniper', 0.098, -0.06);
        if (includeHands) {
          addTacticalHand(root, 0, -0.080, 0.062, 1, 0.24);
          anim.leftHand = addTacticalHand(root, -0.036, -0.022, -0.34, -1, 0.10);
        }
        muzzlePos.set(0, 0.052, -1.09);
        ejectPos.set(0.046, 0.056, -0.04);

      } else if (meta.build) {
        const made = window.ApexArsenal.build(meta, { root, anim, MAT, addBox, addCyl, addExtrudedProfile, addTacticalHand, hands: includeHands });
        muzzlePos.set(...made.muzzle); if (made.eject) ejectPos.set(...made.eject);
      } else {
        // =====================================================================
        // 05: RPG-7V2 TACTICAL LAUNCHER (Flared Venturi + Heat-Shield Bands + PGO-7 Scope + Sculpted PG-7V Warhead)
        // =====================================================================
        // Main Launch Tube + Flared Venturi Rear Exhaust Cone + Expansion Chamber
        addCyl(root, 0.044, 0.044, 0.88, 22, MAT.steelDark, 0, 0.046, -0.14);
        addCyl(root, 0.056, 0.045, 0.14, 20, MAT.gunmetal, 0, 0.046, -0.02);
        addCyl(root, 0.072, 0.044, 0.15, 20, MAT.gunmetal, 0, 0.046, 0.34); // Flared Venturi exhaust!
        // Walnut Heat-Shield Wrap + 3 Machined Steel Retaining Clamps
        addCyl(root, 0.054, 0.054, 0.32, 20, MAT.walnut, 0, 0.046, -0.16);
        [-0.30, -0.16, -0.02].forEach(bz => addCyl(root, 0.057, 0.057, 0.016, 20, MAT.steelBrsh, 0, 0.046, bz));
        // Front Muzzle Reinforcing Collar
        addCyl(root, 0.051, 0.051, 0.038, 20, MAT.steelBrsh, 0, 0.046, -0.56);

        // Dual Ergonomic Grips (Front Firing Grip w/ Trigger Guard + Rear Support Grip)
        addExtrudedProfile(root, [
          [-0.36, 0.004], [-0.30, 0.004], [-0.28, -0.108], [-0.33, -0.112]
        ], 0.028, MAT.walnut, 0.003);
        addBox(root, 0.012, 0.005, 0.052, MAT.steelDark, 0, -0.036, -0.38);
        addExtrudedProfile(root, [
          [-0.14, 0.004], [-0.09, 0.004], [-0.07, -0.096], [-0.12, -0.100]
        ], 0.026, MAT.walnut, 0.003);

        // Folding Ladder Iron Sight + Side-Mounted PGO-7 Optical Scope!
        addBox(defaultOptic, 0.014, 0.068, 0.014, MAT.steelDark, 0, 0.112, -0.50);
        addBox(defaultOptic, 0.024, 0.006, 0.008, MAT.tritium, 0, 0.128, -0.50);
        addBox(root, 0.026, 0.036, 0.022, MAT.steelDark, -0.046, 0.082, -0.22);
        addCyl(root, 0.018, 0.016, 0.15, 16, MAT.gunmetal, -0.056, 0.108, -0.22);
        addCyl(root, 0.015, 0.015, 0.004, 14, MAT.lensBlue, -0.056, 0.108, -0.145);

        // Sculpted PG-7V Anti-Tank Warhead (Nose Piezo Fuse + Conical Olive Body + Yellow Stencil Band + Fins!)
        const warhead = new THREE.Group();
        warhead.position.set(0, 0.046, -0.66);
        addCyl(warhead, 0.016, 0.078, 0.21, 20, MAT.olive, 0, 0, -0.05);
        addCyl(warhead, 0.079, 0.079, 0.022, 20, MAT.brass, 0, 0,  0.048); // Explosive warning band!
        addCyl(warhead, 0.078, 0.034, 0.12, 20, MAT.olive, 0, 0,  0.11);
        addCyl(warhead, 0.020, 0.016, 0.042, 14, MAT.steelBrsh, 0, 0, -0.17); // Piezo nose fuse!
        addCyl(warhead, 0.010, 0.014, 0.018, 12, MAT.chrome, 0, 0, -0.198);
        root.add(warhead);
        anim.warhead = warhead;

        if (includeHands) {
          addTacticalHand(root, 0, -0.062, -0.11, 1, 0.2);
          anim.leftHand = addTacticalHand(root, -0.032, -0.052, -0.34, -1, 0.1);
        }
        muzzlePos.set(0, 0.046, -0.88);
      }

      // =====================================================================
      // 3D ATTACHABLE GUNSMITH PART MOUNTS (Physically Appears on Gun in 3D!)
      // =====================================================================
      const attachments3D = {};
      if (includeHands && !meta.build) { // arsenal.js 의 총은 부착물이 성능에만 반영된다
        const mz = muzzlePos;
        const railY = getOpticRailY(meta.id);
        const railZ = meta.id === 0 ? -0.02 : -0.06;
        const underY = meta.id === 0 ? -0.008 : 0.004;
        const underZ = meta.id === 0 ? -0.11 : -0.34;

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

        // 5) Tactical Vertical Foregrip
        const vgGrp = new THREE.Group();
        addBox(vgGrp, 0.028, 0.012, 0.042, MAT.steelDark, 0, underY, underZ);
        addCyl(vgGrp, 0.014, 0.015, 0.105, 12, MAT.gripRub, 0, underY - 0.056, underZ, 0, 0, 0);
        for (let r = 0; r < 4; r++) addCyl(vgGrp, 0.016, 0.016, 0.006, 12, MAT.carbon, 0, underY - 0.025 - r * 0.020, underZ, 0, 0, 0);
        vgGrp.visible = false; root.add(vgGrp); attachments3D.vgrip = vgGrp;

        // 5B) Angled Tactical Foregrip (AFG)
        const agGrp = new THREE.Group();
        addBox(agGrp, 0.032, 0.014, 0.115, MAT.steelDark, 0, underY - 0.004, underZ);
        addBox(agGrp, 0.030, 0.032, 0.088, MAT.gripRub,   0, underY - 0.024, underZ + 0.006, -0.34, 0, 0);
        agGrp.visible = false; root.add(agGrp); attachments3D.agrip = agGrp;

        // 5C) Folding Tactical Bipod
        const bpGrp = new THREE.Group();
        addBox(bpGrp, 0.042, 0.018, 0.042, MAT.steelDark, 0, underY - 0.008, underZ - 0.04);
        [-0.038, 0.038].forEach(bx => {
          addCyl(bpGrp, 0.007, 0.007, 0.18, 8, MAT.gunmetal, bx, underY - 0.022, underZ - 0.12);
          addCyl(bpGrp, 0.011, 0.011, 0.022, 8, MAT.gripRub, bx, underY - 0.022, underZ - 0.21);
        });
        bpGrp.visible = false; root.add(bpGrp); attachments3D.bipod = bpGrp;

        // 6) Live 3D Green Tactical Laser Sight Module + Projected Laser Beam!
        const lasGrp = new THREE.Group();
        addBox(lasGrp, 0.022, 0.022, 0.068, MAT.tan, 0.032, underY + 0.026, underZ);
        addCyl(lasGrp, 0.005, 0.005, 0.012, 8, MAT.laserGrn, 0.032, underY + 0.026, underZ - 0.036);
        const beamGeo = new THREE.CylinderGeometry(0.0018, 0.0018, 36, 6);
        beamGeo.rotateX(Math.PI / 2);
        beamGeo.translate(0, 0, -18);
        const beamMat = new THREE.MeshBasicMaterial({ color: 0x00ff66, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false });
        const beamMesh = new THREE.Mesh(beamGeo, beamMat);
        beamMesh.position.set(0.032, underY + 0.026, underZ - 0.04);
        lasGrp.add(beamMesh);
        lasGrp.visible = false; root.add(lasGrp); attachments3D.laser = lasGrp;

        // 6B) Tactical Collapsible Stock & 6C) Precision Heavy Sniper Stock
        const stockZ = meta.id === 0 ? 0.16 : 0.26;
        const tsGrp = new THREE.Group();
        addCyl(tsGrp, 0.014, 0.014, 0.16, 10, MAT.steelDark, 0, 0.036, stockZ);
        addBox(tsGrp, 0.040, 0.11, 0.09, MAT.carbon, 0, 0.01, stockZ + 0.09);
        addBox(tsGrp, 0.042, 0.115, 0.016, MAT.gripRub, 0, 0.01, stockZ + 0.14);
        tsGrp.visible = false; root.add(tsGrp); attachments3D.tacstock = tsGrp;

        const hsGrp = new THREE.Group();
        addBox(hsGrp, 0.046, 0.125, 0.18, MAT.tan, 0, 0.012, stockZ + 0.07);
        addBox(hsGrp, 0.036, 0.032, 0.11, MAT.gripRub, 0, 0.082, stockZ + 0.05);
        addBox(hsGrp, 0.048, 0.132, 0.022, MAT.steelDark, 0, 0.012, stockZ + 0.165);
        hsGrp.visible = false; root.add(hsGrp); attachments3D.heavystock = hsGrp;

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

    // 근접 무기: 앞을 향한 전술 나이프. hands 가 false 면 3인칭용으로 손을 뺀다
    const knifeSteel = new THREE.MeshStandardMaterial({ color: 0xaebfd0, metalness: 0.25, roughness: 0.35 });
    function createKnifeModel(hands = true) {
      const g = new THREE.Group();
      addExtrudedProfile(g, [[-0.045, -0.024], [-0.30, -0.024], [-0.375, 0.006], [-0.325, 0.026], [-0.045, 0.026]], 0.009, knifeSteel);
      addBox(g, 0.004, 0.012, 0.20, MAT.steelDark, 0, 0.012, -0.17);
      addBox(g, 0.030, 0.078, 0.016, MAT.steelDark, 0, 0, -0.036);
      addBox(g, 0.026, 0.038, 0.125, MAT.gripRub, 0, 0, 0.034);
      for (let i = 0; i < 4; i++) addBox(g, 0.029, 0.041, 0.008, MAT.polymer, 0, 0, -0.006 + i * 0.027);
      addBox(g, 0.030, 0.044, 0.018, MAT.gold, 0, 0, 0.104);
      if (hands) {
        // 휘두를 때 소매 끝이 화면에 드러나지 않게, 소매를 손목 쪽은 그대로 두고 뒤로만 늘인다
        const sleeve = addTacticalHand(g, 0.004, -0.018, 0.045, 1, 0.12).children[0], axis = new THREE.Vector3(0, 1, 0).applyQuaternion(sleeve.quaternion), k = 5;
        sleeve.position.addScaledVector(axis, Math.sign(axis.z) * 0.24 * (k - 1) / 2); sleeve.scale.y *= k;
      }
      return g;
    }

    // 1인칭 손과 소매를 고른 캐릭터에 맞춘다. 단색이 또렷하도록 무늬는 뺀다
    function setHandStyle({ sleeve, glove, trim }) {
      [[MAT.sleeve, sleeve], [MAT.glove, glove], [MAT.gloveTrim, trim]].forEach(([m, hex]) => { m.color.setHex(hex).convertSRGBToLinear(); if (m.map) { m.map = null; m.needsUpdate = true; } });
    }
    // 휘두르는 무기용 손: 소매를 뒤로 길게 늘여 끝이 화면에 드러나지 않게 한다
    function addMeleeHand(g, side = 1) {
      const h = addTacticalHand(g, 0.004 * side, -0.012, 0.03, side, 0.12), sl = h.children[0], axis = new THREE.Vector3(0, 1, 0).applyQuaternion(sl.quaternion), k = 5;
      sl.position.addScaledVector(axis, Math.sign(axis.z) * 0.24 * (k - 1) / 2); sl.scale.y *= k; return h;
    }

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
