/* =========================================================================
   APEX STRIKE 3D — SECTOR-8 VALORANT TACTICAL LABYRINTH (v21.0)
   - Single Bespoke Winding 8-Room Campaign Map (Every Room Unique Size/Shape!)
   - Non-Linear Twisting Path (E -> N -> E -> N -> W -> Long W -> N -> E):
       01. 컨테이너 에어락   (56 × 48m)  — CQB Start, Glass Peek, Shutter Switch, Breach Wall
       02. 사이버 서버 L-홀  (86 × 54m)  — Lasers + Fuse Box, Stealth Camera, One-Way Teleporter
       03. 어센트 아트리움   (64 × 88m)  — Ascent Shutter & 2F Bridge Switches, Glass Mid, Breach Wall
       04. 화학 정유 파운드리 (96 × 68m) — Ceiling Auto-Turret + Lasers + Fuse Box, Zipline Catwalk
       05. 바인드 텔레포트 격납고 (70 × 60m) — Bind Flank Teleporter, 2F Bridge Switch, Breach Wall
       06. 메트로 롱 플랫폼  (108 × 44m) — Long Sniper Lane, 2 Enterable Trains, Lasers + Turret + Camera
       07. 스플릿 킬하우스   (72 × 72m)  — SWAT Destructible Maze, Breach Wall, Turret, Camera, Bridge
       08. 커맨드 헬기장     (92 × 88m)  — Grand Finale Helipad, Turrets, Lasers, Teleporter, Extraction Pod!
   - Strict Per-Room Isolation via Locked Hydraulic Blast Doors + Glowing Exit Guides
   - Universal Mission Anchors in ALL 8 Rooms (Capture Pad, 3 Spike/Relay Cores, 2F Heaven, HVT Spot)
   - Diegetic Room-Clear Reward Vault (Green Supply Pad vs Gold Hack Pad)
   - 100% Exact Hitboxes & Full 3D Rigid-Body Physics Integration
   ========================================================================= */
(() => {
  'use strict';

  function createSector8System() {
    // 8 Distinct Non-Overlapping Rooms Forming a Twisting Valorant Labyrinth!
    // Every pair (i -> i+1) shares an exact edge with ONE 10m-wide Hydraulic Blast Door!
    const ROOM_SPECS = [
      {
        id: 0, code: '01', name: '컨테이너 에어락',
        x0: -140, x1: -84, z0: 72, z1: 120,      // 56 × 48m
        exitSide: 'E', exitCoord: 96,            // Door at x = -84, z = [91..101] -> R02
        entrySide: null, entryCoord: null,
        accent: 0x38bdf8, floorKey: 'concrete', botCount: 14
      },
      {
        id: 1, code: '02', name: '사이버 서버 L-홀',
        x0: -84, x1: 2, z0: 66, z1: 120,         // 86 × 54m
        entrySide: 'W', entryCoord: 96,
        exitSide: 'N', exitCoord: -24,           // Door at z = 66, x = [-29..-19] -> R03
        accent: 0x00f5d4, floorKey: 'server', botCount: 18
      },
      {
        id: 2, code: '03', name: '어센트 아트리움',
        x0: -56, x1: 8, z0: -22, z1: 66,         // 64 × 88m
        entrySide: 'S', entryCoord: -24,
        exitSide: 'E', exitCoord: 12,            // Door at x = 8, z = [7..17] -> R04
        accent: 0xfde047, floorKey: 'atrium', botCount: 22
      },
      {
        id: 3, code: '04', name: '화학 정유 파운드리',
        x0: 8, x1: 104, z0: -22, z1: 46,         // 96 × 68m
        entrySide: 'W', entryCoord: 12,
        exitSide: 'N', exitCoord: 68,            // Door at z = -22, x = [63..73] -> R05
        accent: 0xf59e0b, floorKey: 'foundry', botCount: 26
      },
      {
        id: 4, code: '05', name: '바인드 텔레포트 격납고',
        x0: 34, x1: 104, z0: -82, z1: -22,       // 70 × 60m
        entrySide: 'S', entryCoord: 68,
        exitSide: 'W', exitCoord: -52,           // Door at x = 34, z = [-57..-47] -> R06
        accent: 0x4ade80, floorKey: 'hangar', botCount: 22
      },
      {
        id: 5, code: '06', name: '메트로 롱 플랫폼',
        x0: -74, x1: 34, z0: -76, z1: -32,       // 108 × 44m
        entrySide: 'E', entryCoord: -52,
        exitSide: 'N', exitCoord: -48,           // Door at z = -76, x = [-53..-43] -> R07
        accent: 0x38bdf8, floorKey: 'metro', botCount: 24
      },
      {
        id: 6, code: '07', name: '스플릿 킬하우스',
        x0: -104, x1: -32, z0: -148, z1: -76,    // 72 × 72m
        entrySide: 'S', entryCoord: -48,
        exitSide: 'E', exitCoord: -114,          // Door at x = -32, z = [-119..-109] -> R08
        accent: 0xf97316, floorKey: 'kill', botCount: 26
      },
      {
        id: 7, code: '08', name: '커맨드 헬기장',
        x0: -32, x1: 60, z0: -170, z1: -82,      // 92 × 88m
        entrySide: 'W', entryCoord: -114,
        exitSide: null, exitCoord: null,         // Final Extraction Helipad!
        accent: 0xfacc15, floorKey: 'heli', botCount: 28
      }
    ];

    const TOTAL_BOTS = ROOM_SPECS.reduce((s, r) => s + r.botCount, 0); // 180 enemies across 8 winding rooms!
    const OVERALL_BOUNDS = (() => {
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      ROOM_SPECS.forEach(r => {
        if (r.x0 < minX) minX = r.x0;
        if (r.x1 > maxX) maxX = r.x1;
        if (r.z0 < minZ) minZ = r.z0;
        if (r.z1 > maxZ) maxZ = r.z1;
      });
      return { minX, maxX, minZ, maxZ, width: maxX - minX, length: maxZ - minZ };
    })();

    // Procedural Crisp Valorant-Style Floor & Architectural Textures
    function makeValorantFloorTex(baseHex, lineHex, stripeHex, seed = 1) {
      const W = 512, H = 512;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const ctx = c.getContext('2d');
      ctx.fillStyle = baseHex; ctx.fillRect(0, 0, W, H);
      let s = seed >>> 0;
      const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
      for (let i = 0; i < 450; i++) {
        ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.028)' : 'rgba(0,0,0,0.05)';
        ctx.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 7, 2 + rnd() * 7);
      }
      ctx.strokeStyle = lineHex; ctx.lineWidth = 2;
      for (let i = 0; i <= 8; i++) {
        const p = (i / 8) * W;
        ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, H); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(W, p); ctx.stroke();
      }
      if (stripeHex) {
        ctx.fillStyle = stripeHex; ctx.globalAlpha = 0.20;
        ctx.fillRect(0, 0, W, 12); ctx.fillRect(0, H - 12, W, 12);
        ctx.globalAlpha = 1;
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    function makeServerRackTex() {
      const W = 256, H = 512;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, W, H);
      for (let y = 12; y < H - 12; y += 22) {
        ctx.fillStyle = '#1e293b'; ctx.fillRect(14, y, W - 28, 16);
        for (let x = 24; x < W - 36; x += 18) {
          const on = ((x * 7 + y * 13) % 11) > 2;
          ctx.fillStyle = on ? (((x + y) % 5 === 0) ? '#facc15' : '#00f5d4') : '#334155';
          ctx.fillRect(x, y + 5, 7, 5);
        }
      }
      const tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    function makeBreachWallTex() {
      const W = 256, H = 256;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#5c5852'; ctx.fillRect(0, 0, W, H);
      // Heavy jagged concrete fracture cracks
      ctx.strokeStyle = '#1c1917'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(28, 18); ctx.lineTo(118, 92); ctx.lineTo(94, 152); ctx.lineTo(188, 236); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(226, 36); ctx.lineTo(136, 128); ctx.lineTo(62, 224); ctx.stroke();
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 4;
      ctx.strokeRect(10, 10, W - 20, H - 20);
      // Amber tactical "BLAST X" stencil
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(76, 76); ctx.lineTo(180, 180); ctx.moveTo(180, 76); ctx.lineTo(76, 180); ctx.stroke();
      const tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    const boardConc = window.ApexFX.createBoardConcreteSuite();
    const steelBlue = window.ApexFX.createCorrugatedSteelSuite('#23405c', '#15283a', 'RAD-01');
    const steelRed  = window.ApexFX.createCorrugatedSteelSuite('#7a2923', '#421915', 'HAZMAT');
    const steelOlv  = window.ApexFX.createCorrugatedSteelSuite('#2d5a46', '#163529', 'RADIANITE');
    const steelRust = window.ApexFX.createCorrugatedSteelSuite('#784c2a', '#422814', 'FOUNDRY');

    const FLOOR_TEXS = {
      concrete: makeValorantFloorTex('#2b323d', 'rgba(148,163,184,0.22)', '#38bdf8', 11),
      server:   makeValorantFloorTex('#0e1726', 'rgba(0,245,212,0.24)', '#00f5d4', 22),
      atrium:   makeValorantFloorTex('#433a31', 'rgba(255,241,214,0.22)', '#fde047', 33),
      foundry:  makeValorantFloorTex('#2a2522', 'rgba(245,158,11,0.22)', '#f59e0b', 44),
      hangar:   makeValorantFloorTex('#283336', 'rgba(74,222,128,0.20)', '#4ade80', 55),
      metro:    makeValorantFloorTex('#1f2630', 'rgba(148,163,184,0.24)', '#38bdf8', 66),
      kill:     makeValorantFloorTex('#332c24', 'rgba(249,115,22,0.22)', '#f97316', 77),
      heli:     makeValorantFloorTex('#242d38', 'rgba(250,204,21,0.24)', '#facc15', 88)
    };

    function makeBlastDoorTex() {
      const W = 512, H = 256;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#1e2733'; ctx.fillRect(0, 0, W, H);
      // Heavy vertical hydraulic blast ribs & rivets
      for (let x = 0; x < W; x += 64) {
        ctx.fillStyle = '#141b24'; ctx.fillRect(x, 0, 8, H);
        ctx.fillStyle = '#334155'; ctx.fillRect(x + 8, 0, 10, H);
        ctx.fillStyle = '#475569';
        ctx.fillRect(x + 28, 22, 6, 6); ctx.fillRect(x + 28, H - 56, 6, 6);
      }
      // Horizontal reinforcement seam
      ctx.fillStyle = '#0f172a'; ctx.fillRect(0, H * 0.48, W, 10);
      // Industrial yellow-black hazard chevron stripe along bottom edge
      ctx.save();
      ctx.beginPath(); ctx.rect(0, H - 38, W, 38); ctx.clip();
      ctx.fillStyle = '#eab308'; ctx.fillRect(0, H - 38, W, 38);
      ctx.fillStyle = '#0b0f17';
      for (let x = -64; x < W + 64; x += 40) {
        ctx.beginPath(); ctx.moveTo(x, H - 38); ctx.lineTo(x + 20, H - 38); ctx.lineTo(x - 10, H); ctx.lineTo(x - 30, H); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      // Center blast lock stencil
      ctx.fillStyle = 'rgba(226,232,240,0.45)';
      ctx.font = 'bold 24px monospace'; ctx.textAlign = 'center';
      ctx.fillText('HYDRAULIC BLAST GATE · SEC-8', W * 0.5, H * 0.42);
      const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    function makeSectorSignTex(code, name, accentHex) {
      const W = 512, H = 160;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#0c1220'; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = accentHex; ctx.lineWidth = 6; ctx.strokeRect(6, 6, W - 12, H - 12);
      ctx.fillStyle = accentHex; ctx.fillRect(14, 14, 118, H - 28);
      ctx.fillStyle = '#070b14'; ctx.font = '900 66px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(code, 73, H * 0.52);
      ctx.fillStyle = '#f8fafc'; ctx.textAlign = 'left'; ctx.font = 'bold 22px monospace';
      ctx.fillText(`SECTOR ${code}`, 152, 54);
      ctx.fillStyle = accentHex; ctx.font = 'bold 28px sans-serif';
      ctx.fillText(name, 152, 106);
      const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    function makeDoorSignTex(unlocked, nextCode = '') {
      const W = 512, H = 96;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const ctx = c.getContext('2d');
      ctx.fillStyle = unlocked ? '#052e2b' : '#2a090e'; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = unlocked ? '#00f5d4' : '#ef4444'; ctx.lineWidth = 6; ctx.strokeRect(4, 4, W - 8, H - 8);
      ctx.fillStyle = unlocked ? '#00f5d4' : '#ff4d5a';
      ctx.font = '900 38px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(unlocked ? `EXIT OPEN ▸ SECTOR ${nextCode}` : 'LOCKED · CLEAR MISSION', W * 0.5, H * 0.52);
      const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    const serverTex = makeServerRackTex();
    const breachTex = makeBreachWallTex();
    const blastDoorTex = makeBlastDoorTex();

    const MAT = {
      wallOuter: new THREE.MeshStandardMaterial({ map: boardConc.map, bumpMap: boardConc.bumpMap, bumpScale: 0.03, color: 0x4b5563, roughness: 0.85, metalness: 0.14 }),
      wallInner: new THREE.MeshStandardMaterial({ map: boardConc.map, bumpMap: boardConc.bumpMap, bumpScale: 0.025, color: 0x6b7280, roughness: 0.82, metalness: 0.10 }),
      concrete:  new THREE.MeshStandardMaterial({ map: boardConc.map, bumpMap: boardConc.bumpMap, bumpScale: 0.02, color: 0x87909e, roughness: 0.86, metalness: 0.08 }),
      radCrate:  new THREE.MeshStandardMaterial({ map: steelOlv.map, bumpMap: steelOlv.bumpMap, bumpScale: 0.035, color: 0x10b981, roughness: 0.42, metalness: 0.45 }),
      steelDark: new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.42, metalness: 0.74 }),
      roofDeck:  new THREE.MeshStandardMaterial({ color: 0x141a24, roughness: 0.68, metalness: 0.55, side: THREE.DoubleSide }),
      skylight:  new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.14, side: THREE.DoubleSide }),
      steelDeck: new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.54, metalness: 0.58 }),
      blastDoor: new THREE.MeshStandardMaterial({ map: blastDoorTex, roughness: 0.36, metalness: 0.78 }),
      shutter:   new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.76 }),
      breachWall:new THREE.MeshStandardMaterial({ map: breachTex, roughness: 0.90, metalness: 0.05 }),
      contBlue:  new THREE.MeshStandardMaterial({ map: steelBlue.map, bumpMap: steelBlue.bumpMap, bumpScale: 0.04, roughness: 0.62, metalness: 0.36 }),
      contRed:   new THREE.MeshStandardMaterial({ map: steelRed.map,  bumpMap: steelRed.bumpMap,  bumpScale: 0.04, roughness: 0.62, metalness: 0.36 }),
      contOlv:   new THREE.MeshStandardMaterial({ map: steelOlv.map,  bumpMap: steelOlv.bumpMap,  bumpScale: 0.04, roughness: 0.62, metalness: 0.36 }),
      contRust:  new THREE.MeshStandardMaterial({ map: steelRust.map, bumpMap: steelRust.bumpMap, bumpScale: 0.04, roughness: 0.65, metalness: 0.36 }),
      server:    new THREE.MeshStandardMaterial({ map: serverTex, emissiveMap: serverTex, emissive: new THREE.Color(0x38bdf8), emissiveIntensity: 0.75, roughness: 0.32, metalness: 0.65 }),
      pipeYel:   new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.42, metalness: 0.52 }),
      woodDesk:  new THREE.MeshStandardMaterial({ color: 0x6b4c32, roughness: 0.74, metalness: 0.06 }),
      plywood:   new THREE.MeshStandardMaterial({ color: 0x9c7648, roughness: 0.88, metalness: 0.04 }),
      sandbag:   new THREE.MeshStandardMaterial({ color: 0x7a6b52, roughness: 0.94, metalness: 0.02 }),
      apcArmor:  new THREE.MeshStandardMaterial({ color: 0x384232, roughness: 0.68, metalness: 0.38 }),
      trainBody: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.38, metalness: 0.68 }),
      trainTrim: new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.32, metalness: 0.45 }),
      crate:     new THREE.MeshStandardMaterial({ color: 0x8a653a, roughness: 0.86, metalness: 0.05 }),
      tire:      new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.92, metalness: 0.04 }),
      cone:      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.50, metalness: 0.08 }),
      drumBlue:  new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.42, metalness: 0.62 }),
      barrelRed: new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.40, metalness: 0.52 }),
      barrelStr: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 }),
      screenGlow:new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 2.2 }),
      lampCyan:  new THREE.MeshStandardMaterial({ color: 0xe0f7ff, emissive: 0x38bdf8, emissiveIntensity: 2.4 }),
      lampWarm:  new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffcf86, emissiveIntensity: 2.4 }),
      glassPane: new THREE.MeshPhysicalMaterial({ color: 0xa5d8f3, roughness: 0.08, metalness: 0.12, transparent: true, opacity: 0.34, side: THREE.DoubleSide }),
      heliLine:  new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.88, depthWrite: false }),
      laserRed:  new THREE.MeshBasicMaterial({ color: 0xff1e38, transparent: true, opacity: 0.88, depthWrite: false }),
      portalCyan:new THREE.MeshBasicMaterial({ color: 0x00f5d4, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false }),
      ziplineMat:new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 }),
      fuseBody:  new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.65, roughness: 0.42, metalness: 0.5 }),
      switchOn:  new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 1.5, roughness: 0.35 }),
      turretMat: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.82 }),
      camBody:   new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.65 })
    };

    // World & Interactive Registries
    const coverBoxes = [];
    const walkableSurfaces = [];
    const ceilingSlabs = [];
    const coverMeshes = [];
    const interactiveMeshes = []; // Fuse boxes, switches, turrets, cameras, mission cores!
    const debrisPlanks = [];
    const jumpPads = [];
    const roomsMeta = [];
    const spawnSpots = [];

    // Sector-8 Gimmick Registries
    const blastDoors = [];
    const lasers = [];
    const fuseBoxes = [];
    const turrets = [];
    const switches = [];
    const cameras = [];
    const teleporters = [];
    const ziplines = [];
    const breachWalls = [];
    const vaults = [];
    let extractionPod = null;
    let arenaRootRef = null;

    const plankGeo = new THREE.BoxGeometry(0.95, 0.14, 0.28);
    const plankMat = new THREE.MeshStandardMaterial({ color: 0x8b6239, roughness: 0.88 });
    const concChunkGeo = new THREE.DodecahedronGeometry(0.36, 0);
    const concChunkMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.92 });
    const glassShardGeo = new THREE.ConeGeometry(0.14, 0.34, 4);
    const glassShardMat = new THREE.MeshPhysicalMaterial({ color: 0xcff4ff, roughness: 0.06, metalness: 0.18, transparent: true, opacity: 0.72 });

    function shatterCoverBox(box, impactPos, impulseVel) {
      if (box.broken) return;
      box.broken = true;
      box.respawnTimer = 99999;
      if (box.mesh) box.mesh.visible = false;
      if (!arenaRootRef) return;
      const isGlass = !!box.isGlass;
      const isBreach = !!box.isBreachWall;
      const count = isBreach ? 22 : (isGlass ? 16 : 10);
      const geo = isBreach ? concChunkGeo : (isGlass ? glassShardGeo : plankGeo);
      const mat = isBreach ? concChunkMat : (isGlass ? glassShardMat : plankMat);
      for (let i = 0; i < count; i++) {
        const pm = new THREE.Mesh(geo, mat);
        const sx = impactPos ? impactPos.x : box.cx;
        const sy = impactPos ? impactPos.y : (box.baseY + (box.topY - box.baseY) * 0.5);
        const sz = impactPos ? impactPos.z : box.cz;
        pm.position.set(sx + (Math.random() - 0.5) * 2.2, sy + (Math.random() - 0.5) * 1.8, sz + (Math.random() - 0.5) * 2.2);
        const ang = Math.random() * Math.PI * 2;
        const spd = (isBreach ? 7 : 4) + Math.random() * 8;
        const vel = new THREE.Vector3(Math.cos(ang) * spd, 3.5 + Math.random() * 6.5, Math.sin(ang) * spd);
        if (impulseVel) vel.addScaledVector(impulseVel, 0.45);
        arenaRootRef.add(pm);
        debrisPlanks.push({
          mesh: pm, vel,
          rotVel: new THREE.Vector3(10 + Math.random() * 12, 8 + Math.random() * 12, 10 + Math.random() * 12),
          life: isBreach ? 2.1 : 1.5
        });
      }
    }

    // Subtract an array of [a, b] intervals from [minC, maxC] -> returns clean non-overlapping solid wall intervals!
    function subtractIntervals(minC, maxC, cuts) {
      let segs = [[minC, maxC]];
      for (let c = 0; c < cuts.length; c++) {
        const [ca, cb] = cuts[c];
        if (cb <= ca) continue;
        const next = [];
        for (let s = 0; s < segs.length; s++) {
          const [sa, sb] = segs[s];
          if (cb <= sa || ca >= sb) { next.push([sa, sb]); }
          else {
            if (ca > sa + 0.05) next.push([sa, ca]);
            if (cb < sb - 0.05) next.push([cb, sb]);
          }
        }
        segs = next;
      }
      return segs;
    }

    function buildArena({ arenaGroup, physicsWorld = null }) {
      while (arenaGroup.children.length) arenaGroup.remove(arenaGroup.children[0]);
      if (physicsWorld && physicsWorld.clearWorld) physicsWorld.clearWorld();
      arenaRootRef = arenaGroup;

      coverBoxes.length = 0;
      walkableSurfaces.length = 0;
      ceilingSlabs.length = 0;
      coverMeshes.length = 0;
      interactiveMeshes.length = 0;
      debrisPlanks.length = 0;
      jumpPads.length = 0;
      roomsMeta.length = 0;
      spawnSpots.length = 0;
      blastDoors.length = 0;
      lasers.length = 0;
      fuseBoxes.length = 0;
      turrets.length = 0;
      switches.length = 0;
      cameras.length = 0;
      teleporters.length = 0;
      ziplines.length = 0;
      breachWalls.length = 0;
      vaults.length = 0;
      extractionPod = null;

      const wallH = 11.0;
      const T = 0.85;
      const DOOR_W = 10.0;
      const DOOR_H = 4.6;

      function addCoverOBB(cx, cz, w, h, d, yaw, mat, surfaceMat, label, opts = {}) {
        const baseY = opts.baseY || 0;
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(cx, baseY + h * 0.5, cz);
        m.rotation.y = yaw;
        m.castShadow = true; m.receiveShadow = true;
        m.userData.surfaceMat = surfaceMat;
        arenaGroup.add(m); coverMeshes.push(m);
        const box = {
          cx, cz, hx: w * 0.5, hz: d * 0.5,
          cos: Math.cos(-yaw), sin: Math.sin(-yaw),
          yaw, baseY, topY: baseY + h,
          label, matType: surfaceMat,
          destructible: !!opts.destructible,
          isGlass: !!opts.isGlass,
          isBreachWall: !!opts.isBreachWall,
          isBlastDoor: !!opts.isBlastDoor,
          roomId: opts.roomId ?? -1,
          hp: opts.hp || 45, maxHp: opts.hp || 45,
          broken: false, respawnTimer: 0, mesh: m
        };
        m.userData.coverBox = box;
        coverBoxes.push(box);
        if (opts.isBreachWall) breachWalls.push(box);
        return box;
      }

      function addBreakableGlass(cx, cz, w, h, d, baseY) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), MAT.glassPane);
        m.position.set(cx, baseY + h * 0.5, cz);
        m.userData.surfaceMat = 'glass';
        arenaGroup.add(m); coverMeshes.push(m);
        const box = {
          cx, cz, hx: Math.max(0.24, w * 0.5), hz: Math.max(0.24, d * 0.5),
          cos: 1, sin: 0, yaw: 0, baseY, topY: baseY + h,
          label: 'glass', matType: 'glass',
          destructible: true, isGlass: true, hp: 1, maxHp: 1,
          broken: false, respawnTimer: 0, mesh: m
        };
        m.userData.coverBox = box;
        coverBoxes.push(box);
        return box;
      }

      function addFloorSlab(cx, cz, w, d, topY, thickness, mat, isCeiling = false) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, thickness, d), mat);
        m.position.set(cx, topY - thickness * 0.5, cz);
        m.castShadow = true; m.receiveShadow = true;
        m.userData.surfaceMat = 'metal';
        arenaGroup.add(m); coverMeshes.push(m);
        const surf = { cx, cz, hx: w * 0.5, hz: d * 0.5, cos: 1, sin: 0, yLow: topY, yHigh: topY, isRamp: false, active: true };
        walkableSurfaces.push(surf);
        if (isCeiling) {
          ceilingSlabs.push({ minX: cx - w * 0.5, maxX: cx + w * 0.5, minZ: cz - d * 0.5, maxZ: cz + d * 0.5, bottomY: topY - thickness, topY });
        }
        return { mesh: m, surf };
      }

      function addStairRamp(cx, cz, w, len, yLow, yHigh, dir) {
        const isX = (dir === '+x' || dir === '-x');
        const stepCount = Math.max(8, Math.round((yHigh - yLow) / 0.30));
        const stepH = (yHigh - yLow) / stepCount;
        const stepD = len / stepCount;
        for (let s = 0; s < stepCount; s++) {
          const frac = (s + 0.5) / stepCount;
          const sy = yLow + (s + 1) * stepH;
          const stMesh = new THREE.Mesh(new THREE.BoxGeometry(isX ? stepD + 0.05 : w, stepH, isX ? w : stepD + 0.05), MAT.steelDeck);
          if (dir === '-z') stMesh.position.set(cx, sy - stepH * 0.5, cz + len * 0.5 - frac * len);
          else if (dir === '+z') stMesh.position.set(cx, sy - stepH * 0.5, cz - len * 0.5 + frac * len);
          else if (dir === '+x') stMesh.position.set(cx - len * 0.5 + frac * len, sy - stepH * 0.5, cz);
          else stMesh.position.set(cx + len * 0.5 - frac * len, sy - stepH * 0.5, cz);
          stMesh.userData.surfaceMat = 'metal';
          arenaGroup.add(stMesh); coverMeshes.push(stMesh);
        }
        walkableSurfaces.push({
          cx, cz, hx: (isX ? len : w) * 0.5 + 0.2, hz: (isX ? w : len) * 0.5 + 0.2,
          cos: 1, sin: 0, yLow, yHigh, isRamp: true, rampDir: dir, active: true
        });
      }

      // Dynamic Rigid-Body Props (Full 3D Physics!)
      const addDynProp = (mesh, opts) => {
        arenaGroup.add(mesh);
        if (physicsWorld) physicsWorld.registerRigidBody({ mesh, pos: mesh.position, ...opts });
        else { mesh.userData.surfaceMat = opts.matType || 'wood'; coverMeshes.push(mesh); }
      };
      const drumGeo = new THREE.CylinderGeometry(0.46, 0.46, 1.28, 12);
      const crateGeo = new THREE.BoxGeometry(1.05, 1.05, 1.05);
      const tireGeo = new THREE.TorusGeometry(0.55, 0.24, 8, 12); tireGeo.rotateX(Math.PI / 2);
      const coneGeo = new THREE.ConeGeometry(0.28, 0.78, 8);

      const spawnBarrel = (x, y, z, explosive = true) => {
        const g = new THREE.Group(); g.position.set(x, y + 0.64, z);
        g.add(new THREE.Mesh(drumGeo, explosive ? MAT.barrelRed : MAT.drumBlue));
        if (explosive) g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.22, 12), MAT.barrelStr));
        addDynProp(g, { halfExtents: new THREE.Vector3(0.46, 0.64, 0.46), radius: 0.48, mass: 22, restitution: 0.36, matType: 'metal', destructible: explosive, explosive, hp: explosive ? 34 : 999, kind: explosive ? 'fuel_barrel' : 'oil_drum' });
      };
      const spawnCrate = (x, y, z) => {
        const m = new THREE.Mesh(crateGeo, MAT.crate); m.position.set(x, y + 0.525, z);
        addDynProp(m, { halfExtents: new THREE.Vector3(0.525, 0.525, 0.525), radius: 0.62, mass: 16, restitution: 0.26, matType: 'wood', destructible: true, hp: 46, kind: 'wood_crate' });
      };
      const spawnTire = (x, y, z) => {
        const m = new THREE.Mesh(tireGeo, MAT.tire); m.position.set(x, y + 0.24, z);
        addDynProp(m, { halfExtents: new THREE.Vector3(0.68, 0.24, 0.68), radius: 0.68, mass: 12, restitution: 0.58, matType: 'wood', kind: 'tire' });
      };
      const spawnCone = (x, y, z) => {
        const m = new THREE.Mesh(coneGeo, MAT.cone); m.position.set(x, y + 0.39, z);
        addDynProp(m, { halfExtents: new THREE.Vector3(0.28, 0.39, 0.28), radius: 0.30, mass: 3.2, restitution: 0.45, matType: 'wood', kind: 'traffic_cone' });
      };
      const spawnMonitor = (x, y, z) => {
        const g = new THREE.Group(); g.position.set(x, y + 0.32, z);
        g.add(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.58, 0.10), MAT.steelDark));
        const scr = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.46, 0.03), MAT.screenGlow); scr.position.z = 0.06; g.add(scr);
        addDynProp(g, { halfExtents: new THREE.Vector3(0.48, 0.30, 0.08), mass: 6.5, restitution: 0.32, matType: 'metal', destructible: true, hp: 34, kind: 'monitor' });
      };
      const spawnLamp = (x, y, z, warm = false) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.18, 0.52), warm ? MAT.lampWarm : MAT.lampCyan);
        m.position.set(x, y, z); arenaGroup.add(m);
        if (physicsWorld) physicsWorld.registerRigidBody({ mesh: m, pos: m.position, halfExtents: new THREE.Vector3(2.1, 0.15, 0.3), mass: 0, matType: 'glass', lightBulb: true, kind: 'light' });
        else { m.userData.surfaceMat = 'glass'; coverMeshes.push(m); }
      };

      // =====================================================================
      // GIMMICK BUILDERS (LASERS, FUSE BOXES, TURRETS, SWITCHES, CAMERAS, TELEPORTERS, ZIPLINES)
      // =====================================================================
      function addLaserTripwire(roomId, x1, z1, x2, z2, y, mode = 'high') {
        const dx = x2 - x1, dz = z2 - z1;
        const len = Math.hypot(dx, dz) || 1;
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, len, 8), MAT.laserRed);
        beam.position.set((x1 + x2) * 0.5, y, (z1 + z2) * 0.5);
        beam.rotation.z = Math.PI * 0.5;
        beam.rotation.y = -Math.atan2(dz, dx);
        arenaGroup.add(beam);
        // End emitters
        [[x1, z1], [x2, z2]].forEach(([ex, ez]) => {
          const em = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), MAT.steelDark);
          em.position.set(ex, y, ez); arenaGroup.add(em);
        });
        lasers.push({ id: lasers.length, roomId, x1, z1, x2, z2, y, mode, active: true, mesh: beam });
      }

      function addFuseBox(roomId, x, y, z) {
        const g = new THREE.Group();
        g.position.set(x, y, z);
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 0.55), MAT.fuseBody.clone());
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.22, 0.60), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
        led.position.y = 0.25;
        g.add(body, led);
        arenaGroup.add(g);
        // Vertical high-visibility yellow power conduit rising to overhead trusses so players immediately read "Power Box"!
        const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, Math.max(2, wallH - y), 8), MAT.pipeYel);
        conduit.position.set(0, (wallH - y) * 0.5 + 0.5, 0);
        g.add(conduit);
        const fb = { id: fuseBoxes.length, roomId, x, y, z, broken: false, group: g, bodyMesh: body, ledMesh: led };
        body.userData.surfaceMat = 'metal';
        body.userData.fuseBox = fb;
        led.userData.fuseBox = fb;
        interactiveMeshes.push(body, led);
        fuseBoxes.push(fb);
        return fb;
      }

      function addCeilingTurret(roomId, x, y, z) {
        const g = new THREE.Group();
        g.position.set(x, y, z);
        const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 0.55, 10), MAT.steelDark);
        mount.position.y = 0.35;
        const head = new THREE.Group();
        const pod = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.72, 1.15), MAT.turretMat.clone());
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.35, 8), MAT.steelDark);
        barrel.rotation.x = Math.PI * 0.5; barrel.position.set(0, -0.05, 0.88);
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.20, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2238 }));
        eye.position.set(0, 0.08, 0.58);
        const laser = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 34, 6), new THREE.MeshBasicMaterial({ color: 0xff2238, transparent: true, opacity: 0.55, depthWrite: false }));
        laser.rotation.x = Math.PI * 0.5; laser.position.set(0, 0, 17.5);
        laser.visible = false;
        head.add(pod, barrel, eye, laser);
        g.add(mount, head);
        arenaGroup.add(g);
        const tur = {
          id: turrets.length, roomId, x, y, z, pos: new THREE.Vector3(x, y, z),
          hp: 75, maxHp: 75, alive: true, disabled: false,
          lockTimer: 0, fireCd: 0.4,
          group: g, head, podMesh: pod, eyeMesh: eye, laserMesh: laser
        };
        pod.userData.surfaceMat = 'metal';
        pod.userData.turret = tur;
        eye.userData.turret = tur;
        interactiveMeshes.push(pod, eye);
        turrets.push(tur);
        return tur;
      }

      function addTacticalSwitch(roomId, sx, sy, sz, kind, targetCfg) {
        // Shootable Green Ascent Switch controlling either a Bulletproof Shutter OR an Extendable 2F Heaven Bridge!
        const swMesh = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.95, 0.45), MAT.switchOn.clone());
        swMesh.position.set(sx, sy, sz);
        arenaGroup.add(swMesh);

        let targetBox = null, targetMesh = null, targetSurf = null;
        if (kind === 'shutter') {
          const { cx, cz, w, h, d, yaw = 0 } = targetCfg;
          // Starts OPEN (lifted up) — shoot switch to slam shut blocking enemy sightlines!
          targetBox = addCoverOBB(cx, cz, w, h, d, yaw, MAT.shutter, 'metal', 'tac_shutter', { baseY: 0, roomId });
          targetBox.broken = true; // Open initially!
          targetBox.mesh.position.y = h * 0.5 + h + 0.4;
          targetMesh = targetBox.mesh;
        } else if (kind === 'bridge') {
          const { cx, cz, w, d, topY } = targetCfg;
          const res = addFloorSlab(cx, cz, w, d, topY, 0.30, MAT.steelDeck, false);
          targetMesh = res.mesh;
          targetSurf = res.surf;
          targetSurf.active = false;
          targetMesh.scale.set(0.06, 1, 0.06);
          targetMesh.visible = false;
        }

        const sw = {
          id: switches.length, roomId, kind, x: sx, y: sy, z: sz,
          activated: false, progress: 0,
          mesh: swMesh, targetBox, targetMesh, targetSurf, targetCfg
        };
        swMesh.userData.surfaceMat = 'metal';
        swMesh.userData.tacSwitch = sw;
        interactiveMeshes.push(swMesh);
        switches.push(sw);
        return sw;
      }

      function addSecurityCamera(roomId, x, y, z, baseYaw = 0, sweepArc = 0.85) {
        const g = new THREE.Group();
        g.position.set(x, y, z);
        const head = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.85), MAT.camBody.clone());
        const lens = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
        lens.position.set(0, -0.04, 0.44);
        // Translucent 3D Scanning Vision Cone!
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(5.5, 19.0, 14, 1, true),
          new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })
        );
        cone.rotation.x = -Math.PI * 0.5 + 0.25;
        cone.position.set(0, -2.5, 9.6);
        head.add(body, lens, cone);
        g.add(head);
        arenaGroup.add(g);
        const camObj = {
          id: cameras.length, roomId, x, y, z, pos: new THREE.Vector3(x, y, z),
          baseYaw, sweepArc, curYaw: baseYaw,
          alive: true, alertGauge: 0, alarmTriggered: false,
          group: g, head, bodyMesh: body, lensMesh: lens, coneMesh: cone
        };
        body.userData.surfaceMat = 'metal';
        body.userData.secCamera = camObj;
        lens.userData.secCamera = camObj;
        interactiveMeshes.push(body, lens);
        cameras.push(camObj);
        return camObj;
      }

      function addTeleporter(roomId, x1, y1, z1, x2, y2, z2, outYaw = 0) {
        // Valorant Bind-Style One-Way Flank Teleporter Portal!
        const entryGrp = new THREE.Group();
        entryGrp.position.set(x1, y1, z1);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.14, 10, 24), MAT.portalCyan);
        ring.rotation.x = Math.PI * 0.5; ring.position.y = 0.12;
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 3.0, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0x00f5d4, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false }));
        pillar.position.y = 1.5;
        entryGrp.add(ring, pillar);
        arenaGroup.add(entryGrp);

        const exitRing = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.55, 24), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false }));
        exitRing.rotation.x = -Math.PI * 0.5; exitRing.position.set(x2, y2 + 0.05, z2);
        arenaGroup.add(exitRing);

        teleporters.push({ id: teleporters.length, roomId, x1, y1, z1, x2, y2, z2, outYaw, ringMesh: ring, pillarMesh: pillar });
      }

      function addZipline(roomId, x, z, yLow, yHigh, exitX, exitZ) {
        const h = Math.max(2, yHigh - yLow);
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, h + 1.4, 8), MAT.ziplineMat);
        cable.position.set(x, yLow + h * 0.5 + 0.6, z);
        const halo = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.35, 20), MAT.portalCyan);
        halo.rotation.x = -Math.PI * 0.5; halo.position.set(x, yLow + 0.06, z);
        const topRing = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.08, 8, 16), MAT.ziplineMat);
        topRing.rotation.x = Math.PI * 0.5; topRing.position.set(x, yHigh + 1.1, z);
        arenaGroup.add(cable, halo, topRing);
        ziplines.push({ id: ziplines.length, roomId, x, z, yLow, yHigh, exitX, exitZ, haloMesh: halo });
      }

      function addMissionCoreProp(roomId, idx, x, y, z) {
        const g = new THREE.Group();
        g.position.set(x, y, z);
        const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 1.25, 8), MAT.steelDark);
        ped.position.y = 0.625;
        const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 1.5, roughness: 0.25 }));
        crystal.position.y = 1.65;
        const ring = new THREE.Mesh(new THREE.RingGeometry(2.4, 2.75, 24), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false }));
        ring.rotation.x = -Math.PI * 0.5; ring.position.y = 0.06;
        g.add(ped, crystal, ring);
        g.visible = false; // Activated cleanly when that room's mission needs Spike Cores / Relay Terminals!
        arenaGroup.add(g);
        const core = {
          id: `${roomId}_${idx}`, roomId, idx, x, y, z,
          state: 'idle', progress: 0,
          group: g, pedMesh: ped, crystalMesh: crystal, ringMesh: ring
        };
        ped.userData.missionCore = core;
        crystal.userData.missionCore = core;
        ped.userData.surfaceMat = 'metal';
        crystal.userData.surfaceMat = 'metal';
        interactiveMeshes.push(ped, crystal);
        return core;
      }

      // =====================================================================
      // 1) BUILD ALL 8 WINDING ROOMS (AIRTIGHT WALLS + HYDRAULIC BLAST DOORS!)
      // =====================================================================
      const cMats = [MAT.contBlue, MAT.contRed, MAT.contOlv, MAT.contRust];

      ROOM_SPECS.forEach((spec, idx) => {
        const { id, code, name, x0, x1, z0, z1, exitSide, exitCoord, accent, floorKey } = spec;
        const rw = x1 - x0, rd = z1 - z0;
        const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;

        // Floor Slab
        const fTex = FLOOR_TEXS[floorKey].clone();
        fTex.needsUpdate = true;
        fTex.repeat.set(Math.max(4, Math.round(rw / 10)), Math.max(4, Math.round(rd / 10)));
        const flMesh = new THREE.Mesh(
          new THREE.BoxGeometry(rw - 0.1, 0.2, rd - 0.1),
          new THREE.MeshStandardMaterial({ map: fTex, roughness: 0.76, metalness: 0.12 })
        );
        flMesh.position.set(cx, -0.1, cz); flMesh.receiveShadow = true; flMesh.userData.surfaceMat = 'concrete';
        arenaGroup.add(flMesh); coverMeshes.push(flMesh);

        // Overhead Steel Trusses, Industrial Enclosed Ceiling Deck (Rooms 01-07) & Diegetic Wall Sector Signage!
        const trussCount = Math.max(2, Math.round(rd / 28));
        for (let t = 0; t < trussCount; t++) {
          const tz = z0 + rd * ((t + 0.5) / trussCount);
          const beam = new THREE.Mesh(new THREE.BoxGeometry(rw - 2, 0.55, 0.8), MAT.steelDark);
          beam.position.set(cx, wallH - 0.4, tz); beam.userData.surfaceMat = 'metal';
          arenaGroup.add(beam); coverMeshes.push(beam);
          spawnLamp(cx - rw * 0.24, wallH - 0.95, tz, id === 2 || id === 6);
          spawnLamp(cx + rw * 0.24, wallH - 0.95, tz, id === 2 || id === 6);
        }
        // Rooms 01..07 are enclosed indoor military/tech bunker halls with central framed skylights; Room 08 is open-sky Helipad!
        if (id < 7) {
          const skyW = rw * 0.36, skyD = rd * 0.36;
          const sideW = (rw - skyW) * 0.5;
          const deckL = new THREE.Mesh(new THREE.BoxGeometry(sideW, 0.35, rd), MAT.roofDeck);
          deckL.position.set(x0 + sideW * 0.5, wallH + 0.18, cz);
          const deckR = new THREE.Mesh(new THREE.BoxGeometry(sideW, 0.35, rd), MAT.roofDeck);
          deckR.position.set(x1 - sideW * 0.5, wallH + 0.18, cz);
          const endD = (rd - skyD) * 0.5;
          const deckN = new THREE.Mesh(new THREE.BoxGeometry(skyW, 0.35, endD), MAT.roofDeck);
          deckN.position.set(cx, wallH + 0.18, z0 + endD * 0.5);
          const deckS = new THREE.Mesh(new THREE.BoxGeometry(skyW, 0.35, endD), MAT.roofDeck);
          deckS.position.set(cx, wallH + 0.18, z1 - endD * 0.5);
          const skyPane = new THREE.Mesh(new THREE.PlaneGeometry(skyW, skyD), MAT.skylight);
          skyPane.rotation.x = Math.PI * 0.5; skyPane.position.set(cx, wallH + 0.08, cz);
          arenaGroup.add(deckL, deckR, deckN, deckS, skyPane);
        }
        // Physical 3D Stencil Sector Identification Signboard mounted high on interior wall!
        const accentCss = '#' + accent.toString(16).padStart(6, '0');
        const signMat = new THREE.MeshBasicMaterial({ map: makeSectorSignTex(code, name, accentCss), side: THREE.DoubleSide });
        const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 3.0), signMat);
        if (exitSide === 'N') { signMesh.position.set(cx, 7.6, z1 - 0.85); signMesh.rotation.y = Math.PI; }
        else if (exitSide === 'S') { signMesh.position.set(cx, 7.6, z0 + 0.85); }
        else if (exitSide === 'E') { signMesh.position.set(x0 + 0.85, 7.6, cz); signMesh.rotation.y = Math.PI * 0.5; }
        else { signMesh.position.set(x1 - 0.85, 7.6, cz); signMesh.rotation.y = -Math.PI * 0.5; }
        arenaGroup.add(signMesh);

        // Compute Shared Edge Overlaps with EARLIER Rooms (j < idx) to Guarantee Zero Duplicate Walls & Zero Gaps!
        const cutsN = [], cutsS = [], cutsW = [], cutsE = [];
        for (let j = 0; j < idx; j++) {
          const prev = ROOM_SPECS[j];
          // Shared N wall (this z0 === prev z1)
          if (Math.abs(z0 - prev.z1) < 0.1) {
            const oa = Math.max(x0, prev.x0), ob = Math.min(x1, prev.x1);
            if (ob > oa + 0.1) cutsN.push([oa, ob]);
          }
          // Shared S wall (this z1 === prev z0)
          if (Math.abs(z1 - prev.z0) < 0.1) {
            const oa = Math.max(x0, prev.x0), ob = Math.min(x1, prev.x1);
            if (ob > oa + 0.1) cutsS.push([oa, ob]);
          }
          // Shared W wall (this x0 === prev x1)
          if (Math.abs(x0 - prev.x1) < 0.1) {
            const oa = Math.max(z0, prev.z0), ob = Math.min(z1, prev.z1);
            if (ob > oa + 0.1) cutsW.push([oa, ob]);
          }
          // Shared E wall (this x1 === prev x0)
          if (Math.abs(x1 - prev.x0) < 0.1) {
            const oa = Math.max(z0, prev.z0), ob = Math.min(z1, prev.z1);
            if (ob > oa + 0.1) cutsE.push([oa, ob]);
          }
        }

        // Cut out THIS room's Exit Blast Doorway (width 10m) & Build Hydraulic Blast Door + Glowing Floor Guide!
        let doorObj = null;
        if (exitSide && exitCoord !== null) {
          const da = exitCoord - DOOR_W * 0.5, db = exitCoord + DOOR_W * 0.5;
          let dx = 0, dz = 0, dw = 0, dd = 0;
          let inPt = null, outPt = null;
          if (exitSide === 'N') {
            cutsN.push([da, db]);
            dx = exitCoord; dz = z0; dw = DOOR_W; dd = T;
            addCoverOBB(dx, dz, DOOR_W, wallH - DOOR_H, T, 0, MAT.wallInner, 'concrete', 'door_lintel', { baseY: DOOR_H });
            inPt = { x: dx, z: dz + 9 }; outPt = { x: dx, z: dz - 7 };
          } else if (exitSide === 'S') {
            cutsS.push([da, db]);
            dx = exitCoord; dz = z1; dw = DOOR_W; dd = T;
            addCoverOBB(dx, dz, DOOR_W, wallH - DOOR_H, T, 0, MAT.wallInner, 'concrete', 'door_lintel', { baseY: DOOR_H });
            inPt = { x: dx, z: dz - 9 }; outPt = { x: dx, z: dz + 7 };
          } else if (exitSide === 'E') {
            cutsE.push([da, db]);
            dx = x1; dz = exitCoord; dw = T; dd = DOOR_W;
            addCoverOBB(dx, dz, T, wallH - DOOR_H, DOOR_W, 0, MAT.wallInner, 'concrete', 'door_lintel', { baseY: DOOR_H });
            inPt = { x: dx - 9, z: dz }; outPt = { x: dx + 7, z: dz };
          } else if (exitSide === 'W') {
            cutsW.push([da, db]);
            dx = x0; dz = exitCoord; dw = T; dd = DOOR_W;
            addCoverOBB(dx, dz, T, wallH - DOOR_H, DOOR_W, 0, MAT.wallInner, 'concrete', 'door_lintel', { baseY: DOOR_H });
            inPt = { x: dx + 9, z: dz }; outPt = { x: dx - 7, z: dz };
          }

          // Solid Sliding Hydraulic Blast Door Leaf + Glowing Status Strip + Physical Overhead LOCKED / EXIT OPEN Signboard!
          const dBox = addCoverOBB(dx, dz, dw, DOOR_H, dd, 0, MAT.blastDoor, 'metal', `blast_door_${id}`, { baseY: 0, isBlastDoor: true, roomId: id });
          const stripMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
          const strip = new THREE.Mesh(
            new THREE.BoxGeometry(exitSide === 'N' || exitSide === 'S' ? DOOR_W - 0.6 : T + 0.25, 0.34, exitSide === 'E' || exitSide === 'W' ? DOOR_W - 0.6 : T + 0.25),
            stripMat
          );
          strip.position.set(dx, DOOR_H + 0.28, dz);
          arenaGroup.add(strip);

          const nextSpec = ROOM_SPECS[id + 1];
          const nextCode = nextSpec ? nextSpec.code : '08';
          const lockedTex = makeDoorSignTex(false, nextCode);
          const openTex = makeDoorSignTex(true, nextCode);
          const doorSignMat = new THREE.MeshBasicMaterial({ map: lockedTex, side: THREE.DoubleSide });
          const doorSign = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 1.35), doorSignMat);
          const off = T * 0.5 + 0.14;
          if (exitSide === 'N') { doorSign.position.set(dx, DOOR_H + 1.32, dz + off); }
          else if (exitSide === 'S') { doorSign.position.set(dx, DOOR_H + 1.32, dz - off); doorSign.rotation.y = Math.PI; }
          else if (exitSide === 'E') { doorSign.position.set(dx - off, DOOR_H + 1.32, dz); doorSign.rotation.y = -Math.PI * 0.5; }
          else { doorSign.position.set(dx + off, DOOR_H + 1.32, dz); doorSign.rotation.y = Math.PI * 0.5; }
          arenaGroup.add(doorSign);

          // Glowing Animated Floor Chevron Guide Path Leading Straight Through the Unlocked Exit!
          const guideGrp = new THREE.Group();
          guideGrp.visible = false;
          const dirX = outPt.x - inPt.x, dirZ = outPt.z - inPt.z;
          const gAng = Math.atan2(dirX, dirZ);
          for (let g = 0; g < 6; g++) {
            const t = g / 5;
            const gx = inPt.x + dirX * t, gz = inPt.z + dirZ * t;
            const chev = new THREE.Mesh(
              new THREE.ConeGeometry(0.95, 1.5, 3),
              new THREE.MeshBasicMaterial({ color: 0x00f5d4, transparent: true, opacity: 0.85, depthWrite: false })
            );
            chev.rotation.x = Math.PI * 0.5;
            chev.rotation.z = -gAng;
            chev.position.set(gx, 0.08, gz);
            guideGrp.add(chev);
          }
          arenaGroup.add(guideGrp);

          // Diegetic Room-Clear Tactical Reward Vault (2 Side-by-Side Walk-Over Pads in Exit Vestibule!)
          const perpX = (exitSide === 'N' || exitSide === 'S') ? 1 : 0;
          const perpZ = (exitSide === 'E' || exitSide === 'W') ? 1 : 0;
          const vx = inPt.x, vz = inPt.z;
          const vGrp = new THREE.Group();
          vGrp.visible = false;
          const makeVaultPad = (px, pz, colHex) => {
            const pGrp = new THREE.Group(); pGrp.position.set(px, 0.06, pz);
            const r = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.55, 24), new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false }));
            r.rotation.x = -Math.PI * 0.5;
            const b = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 2.2, 8, 1, true), new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false }));
            b.position.y = 1.1;
            pGrp.add(r, b); vGrp.add(pGrp);
            return { x: px, z: pz, grp: pGrp };
          };
          const supplyPad = makeVaultPad(vx - perpX * 3.0, vz - perpZ * 3.0, 0x22c55e); // Green: HP+AP+Ammo+Frag!
          const hackPad   = makeVaultPad(vx + perpX * 3.0, vz + perpZ * 3.0, 0xfacc15); // Gold: +120P & Weaken Next Room!
          arenaGroup.add(vGrp);
          const vaultObj = { roomId: id, active: false, claimed: false, group: vGrp, supplyPad, hackPad };
          vaults.push(vaultObj);

          doorObj = {
            roomId: id, nextRoomId: id + 1, exitSide, x: dx, z: dz, w: dw, d: dd,
            mesh: dBox.mesh, baseY: DOOR_H * 0.5, box: dBox,
            stripMat, doorSignMat, openTex, guideGrp, vault: vaultObj,
            unlocked: false, openProgress: 0, inPt, outPt
          };
          blastDoors.push(doorObj);
        }

        // Build Solid Perimeter Segments After Subtracting Shared Overlaps & Exit Cutout!
        subtractIntervals(x0, x1, cutsN).forEach(([a, b]) => addCoverOBB((a + b) * 0.5, z0, b - a, wallH, T, 0, MAT.wallOuter, 'concrete', `r${id}_N`));
        subtractIntervals(x0, x1, cutsS).forEach(([a, b]) => addCoverOBB((a + b) * 0.5, z1, b - a, wallH, T, 0, MAT.wallOuter, 'concrete', `r${id}_S`));
        subtractIntervals(z0, z1, cutsW).forEach(([a, b]) => addCoverOBB(x0, (a + b) * 0.5, T, wallH, b - a, 0, MAT.wallOuter, 'concrete', `r${id}_W`));
        subtractIntervals(z0, z1, cutsE).forEach(([a, b]) => addCoverOBB(x1, (a + b) * 0.5, T, wallH, b - a, 0, MAT.wallOuter, 'concrete', `r${id}_E`));

        // Universal Capture Pad Ring (Visible when No-Hit Hold Mission is active in this room!)
        const capX = cx, capZ = cz;
        const capGrp = new THREE.Group();
        capGrp.position.set(capX, 0.05, capZ);
        const capRing = new THREE.Mesh(
          new THREE.RingGeometry(4.1, 4.65, 36),
          new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false })
        );
        capRing.rotation.x = -Math.PI * 0.5;
        const capBeam = new THREE.Mesh(
          new THREE.CylinderGeometry(4.3, 4.3, 3.6, 24, 1, true),
          new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })
        );
        capBeam.position.y = 1.8;
        capGrp.add(capRing, capBeam);
        capGrp.visible = false;
        arenaGroup.add(capGrp);

        // Universal 3 Mission Cores (Spaced cleanly inside every room for Spike Defuse & Relay Sync!)
        const cOffX = rw * 0.28, cOffZ = rd * 0.26;
        const cores = [
          addMissionCoreProp(id, 0, cx - cOffX, 0, cz - cOffZ),
          addMissionCoreProp(id, 1, cx + cOffX, 0, cz),
          addMissionCoreProp(id, 2, cx - cOffX * 0.3, 0, cz + cOffZ)
        ];

        // Room Metadata Container (filled with exact Heaven Zone & HVT Spot below!)
        const rmMeta = {
          id, code, name, x0, x1, z0, z1, cx, cz, width: rw, depth: rd,
          accent, botCount: spec.botCount,
          blastDoor: doorObj,
          capturePad: { x: capX, y: 0, z: capZ, r: 4.65, group: capGrp, ringMesh: capRing },
          cores,
          heavenZone: { x0: cx - 10, x1: cx + 10, z0: cz - 10, z1: cz + 10, floorY: 3.6 },
          hvtSpot: { x: cx + rw * 0.18, y: 0, z: cz - rd * 0.18 }
        };
        roomsMeta.push(rmMeta);

        const addSpot = (x, y, z, role) => {
          const sx = Math.max(x0 + 3, Math.min(x1 - 3, x));
          const sz = Math.max(z0 + 3, Math.min(z1 - 3, z));
          spawnSpots.push({ x: sx, y, z: sz, role, roomId: id });
        };

        // ===================================================================
        // ROOM-SPECIFIC BESPOKE VALORANT ARCHITECTURE & GIMMICKS!
        // ===================================================================
        if (id === 0) {
          // 01. CONTAINER AIRLOCK (56×48m, x:-140..-84, z:72..120, spawn SW -> exit E at z=96)
          // Valorant Split-style Mid Elbow + Radianite Crates + 2F Container Heaven + Zipline + Shutter Switch + Breach Wall!
          addCoverOBB(-112, 96, 12.0, 3.4, 3.2, 0.15, MAT.contBlue, 'metal', 'r0_cont1');
          addCoverOBB(-100, 108, 10.5, 3.4, 3.0, -0.1, MAT.radCrate, 'metal', 'r0_rad');
          // 2F Heaven Sniper Container Deck on North side (y = 3.6m) + Stair Ramp + Vertical Zipline!
          addFloorSlab(-108, 80, 22, 9.5, 3.6, 0.30, MAT.steelDeck, true);
          addCoverOBB(-108, 84.5, 16, 1.15, 0.45, 0, MAT.concrete, 'concrete', 'r0_para', { baseY: 3.6 });
          addStairRamp(-123.5, 80, 3.2, 9.0, 0, 3.6, '+x');
          addZipline(0, -96, 82, 0, 3.6, -100, 80);
          rmMeta.heavenZone = { x0: -119, x1: -97, z0: 75, z1: 85, floorY: 3.6 };

          // Breakable Observation Glass Wall + Grenade-Breachable Shortcut Wall on South flank!
          addBreakableGlass(-102, 96, 0.16, 3.2, 8.5, 0.1);
          addCoverOBB(-96, 114, 0.75, 4.0, 10.5, 0, MAT.breachWall, 'concrete', 'r0_breach', { isBreachWall: true, roomId: 0 });
          // Ascent Remote Shutter Switch cutting off East Exit sightline!
          addTacticalSwitch(0, -118, 1.8, 104, 'shutter', { cx: -92, cz: 96, w: 0.6, h: 3.8, d: 9.5 });

          spawnCrate(-120, 0, 96); spawnCrate(-120, 1.06, 96);
          spawnBarrel(-104, 0, 91, true); spawnBarrel(-93, 0, 104, true);
          spawnCone(-126, 0, 104); spawnCone(-126, 0, 100);
          addSpot(-108, 3.6, 80, 'sniper');
          addSpot(-96, 0, 88, 'assault');
          addSpot(-94, 0, 106, 'rusher');
          addSpot(-104, 0, 98, 'heavy');
          rmMeta.hvtSpot = { x: -94, y: 0, z: 84 };
        } else if (id === 1) {
          // 02. CYBER SERVER L-HALL (86×54m, x:-84..2, z:66..120, entry W z=96 -> exit N x=-24)
          // Glowing Server Aisles + Security Lasers (Slide under / Jump over) + Wall Fuse Box + Stealth Camera + Bind Teleporter!
          [-64, -46, -24, -8].forEach((rx, si) => {
            addCoverOBB(rx, 86, 2.2, 3.6, 11.0, 0, MAT.server, 'metal', 'r1_rack');
            addCoverOBB(rx, 106, 2.2, 3.6, 10.0, 0, MAT.server, 'metal', 'r1_rack');
            addSpot(rx + 6, 0, 96, si % 2 === 0 ? 'rusher' : 'assault');
          });
          // 2F Server Control Catwalk Heaven (y = 3.8m) along East wall + Stair + Zipline!
          addFloorSlab(-5, 92, 11, 32, 3.8, 0.30, MAT.steelDeck, true);
          addStairRamp(-5, 112.5, 3.2, 9.0, 0, 3.8, '-z');
          addZipline(1, -11.5, 84, 0, 3.8, -6, 84);
          rmMeta.heavenZone = { x0: -10.5, x1: 0.5, z0: 76, z1: 108, floorY: 3.8 };
          addSpot(-5, 3.8, 86, 'sniper');

          // Security Laser Tripwires across Server Corridor + Power Fuse Box to shut them down!
          addLaserTripwire(1, -56, 79, -36, 79, 1.38, 'high'); // Slide [C] under!
          addLaserTripwire(1, -56, 96, -36, 96, 0.48, 'low');  // Jump over!
          addFuseBox(1, -60, 2.2, 116);

          // Rotating Stealth Security Camera overlooking Exit N!
          addSecurityCamera(1, -24, 5.4, 70, 0, 0.95);
          // Bind One-Way Teleporter: SW corner (-76, 113) -> NE Flank behind servers (-10, 74)!
          addTeleporter(1, -76, 0, 113, -10, 0, 74, Math.PI * 0.5);

          spawnMonitor(-36, 1.0, 96); spawnBarrel(-40, 0, 82, true); spawnCrate(-68, 0, 82);
          rmMeta.hvtSpot = { x: -12, y: 0, z: 78 };
        } else if (id === 2) {
          // 03. ASCENT MID ATRIUM (64×88m, x:-56..8, z:-22..66, entry S x=-24 -> exit E z=12)
          // Wide Valorant Ascent Mid Lane + Glass Office Cubicles + Shutter Switch + 2F Heaven Bridge Switch + Breach Wall + Camera!
          // Twin 2F Heaven Balconies (West & East, y = 4.0m) connected by a SHOOTABLE EXTENDABLE BRIDGE!
          addFloorSlab(-46, 20, 14, 34, 4.0, 0.30, MAT.steelDeck, true);
          addStairRamp(-46, 41.5, 3.2, 9.5, 0, 4.0, '-z');
          addZipline(2, -37.5, 16, 0, 4.0, -44, 16);
          addFloorSlab(-2, 20, 14, 34, 4.0, 0.30, MAT.steelDeck, true);
          addStairRamp(-2, -1.5, 3.2, 9.5, 0, 4.0, '+z');
          rmMeta.heavenZone = { x0: -53, x1: 5, z0: 3, z1: 37, floorY: 4.0 };

          // Shoot Switch to Extend 2F Mid Catwalk Bridge across the Atrium!
          addTacticalSwitch(2, -37, 1.8, 36, 'bridge', { cx: -24, cz: 20, w: 30, d: 4.8, topY: 4.0 });
          // Shoot Switch to Drop Bulletproof Blast Shutter blocking sniper sightline!
          addTacticalSwitch(2, -12, 1.8, 46, 'shutter', { cx: -24, cz: 6, w: 14, h: 3.8, d: 0.6 });

          // Glass Executive Cubicles & Mid Radianite Cover
          [[-32, 42], [-14, 42], [-24, 22], [-34, -4]].forEach(([bx, bz]) => {
            addCoverOBB(bx, bz, 7.5, 1.25, 1.5, 0, MAT.woodDesk, 'wood', 'r2_desk');
            addBreakableGlass(bx, bz - 4.2, 8.5, 3.0, 0.14, 0.1);
            spawnMonitor(bx, 1.25, bz);
            addSpot(bx, 0, bz + 2.5, 'assault');
          });
          // Grenade-Breachable Secret Wall into North-East Flank!
          addCoverOBB(-10, -8, 0.75, 4.2, 12.0, 0, MAT.breachWall, 'concrete', 'r2_breach', { isBreachWall: true, roomId: 2 });
          addSecurityCamera(2, -24, 5.6, -16, 0, 1.0);
          addSpot(-46, 4.0, 20, 'sniper'); addSpot(-2, 4.0, 20, 'sniper');
          spawnBarrel(-24, 0, 14, true); spawnCrate(-18, 0, 28);
          rmMeta.hvtSpot = { x: -24, y: 0, z: -12 };
        } else if (id === 3) {
          // 04. CHEMICAL FOUNDRY (96×68m, x:8..104, z:-22..46, entry W z=12 -> exit N x=68)
          // Giant Silos, Elevated Steel Catwalk (4.2m) + Zipline + Ceiling Auto-Turret + Lasers + Fuse Box + Barrel Chains!
          addFloorSlab(56, 12, 54, 5.2, 4.2, 0.30, MAT.steelDeck, true);
          addStairRamp(24.5, 12, 3.2, 9.5, 0, 4.2, '+x');
          addStairRamp(87.5, 12, 3.2, 9.5, 0, 4.2, '-x');
          addZipline(3, 56, 16.5, 0, 4.2, 56, 12);
          rmMeta.heavenZone = { x0: 29, x1: 83, z0: 9, z1: 15, floorY: 4.2 };

          // 4 Giant Industrial Chemical Silos + Explosive Barrels!
          [[32, -6], [78, -6], [34, 30], [82, 30]].forEach(([sx, sz], si) => {
            const tank = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 9.2, 16), si % 2 === 0 ? MAT.contRust : MAT.steelDeck);
            tank.position.set(sx, 4.6, sz); tank.userData.surfaceMat = 'metal';
            arenaGroup.add(tank); coverMeshes.push(tank);
            coverBoxes.push({ cx: sx, cz: sz, hx: 3.3, hz: 3.3, cos: 1, sin: 0, yaw: 0, baseY: 0, topY: 9.2, label: 'r3_silo', matType: 'metal', destructible: false, broken: false });
            spawnBarrel(sx + 5.0, 0, sz, true);
            spawnBarrel(sx + 5.0, 0, sz + 1.6, true);
            addSpot(sx - 6, 0, sz, si % 2 === 0 ? 'heavy' : 'rusher');
          });
          // Overhead Yellow Pipe + Ceiling Auto-Turret + Dual Lasers + Wall Fuse Box!
          const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 76, 10), MAT.pipeYel);
          pipe.rotation.z = Math.PI * 0.5; pipe.position.set(56, 7.6, -6); pipe.userData.surfaceMat = 'metal';
          arenaGroup.add(pipe); coverMeshes.push(pipe);

          addCeilingTurret(3, 68, 6.2, -10);
          addLaserTripwire(3, 56, -15, 80, -15, 1.38, 'high');
          addLaserTripwire(3, 56, -11, 80, -11, 0.48, 'low');
          addFuseBox(3, 98, 2.2, 12);

          addSpot(46, 4.2, 12, 'sniper'); addSpot(68, 4.2, 12, 'assault');
          rmMeta.hvtSpot = { x: 86, y: 0, z: -8 };
        } else if (id === 4) {
          // 05. BIND TELEPORT HANGAR (70×60m, x:34..104, z:-82..-22, entry S x=68 -> exit W z=-52)
          // Armored APC Hulls + Bind One-Way Flank Teleporter + 2F Command Balcony + Bridge Switch + Breach Wall!
          [[54, -46], [82, -56], [68, -68]].forEach(([ax, az], ai) => {
            addCoverOBB(ax, az, 4.4, 2.3, 9.6, ai === 1 ? 0.32 : -0.22, MAT.apcArmor, 'metal', 'r4_apc');
            spawnTire(ax + 3.8, 0, az + 2.8); spawnCrate(ax - 4.0, 0, az - 2.0);
            addSpot(ax + 4.5, 0, az - 2.5, ai === 1 ? 'heavy' : 'assault');
          });
          // 2F Hangar Heaven Deck on East wall + Shootable Bridge Switch to Center Platform!
          addFloorSlab(94, -52, 14, 34, 4.0, 0.30, MAT.steelDeck, true);
          addStairRamp(94, -30.5, 3.2, 9.5, 0, 4.0, '-z');
          addZipline(4, 85.5, -52, 0, 4.0, 92, -52);
          addTacticalSwitch(4, 84, 1.8, -32, 'bridge', { cx: 74, cz: -52, w: 26, d: 4.5, topY: 4.0 });
          rmMeta.heavenZone = { x0: 61, x1: 101, z0: -69, z1: -35, floorY: 4.0 };

          // Bind One-Way Teleporter: South-East Entrance (96, -28) -> North-West Behind Exit Cover (44, -74)!
          addTeleporter(4, 96, 0, -28, 44, 0, -74, Math.PI);
          // Grenade-Breachable Secret Flank Shortcut on North-West Wing (never blocks main Exit W!)
          addCoverOBB(48, -68, 0.75, 4.0, 11.5, 0, MAT.breachWall, 'concrete', 'r4_breach', { isBreachWall: true, roomId: 4 });
          addSpot(94, 4.0, -52, 'sniper');
          spawnBarrel(64, 0, -52, true);
          rmMeta.hvtSpot = { x: 46, y: 0, z: -66 };
        } else if (id === 5) {
          // 06. METRO LONG PLATFORM (108×44m, x:-74..34, z:-76..-32, entry E z=-52 -> exit N x=-48)
          // Ultra-Long Sniper Corridor + 2 Enterable Armored Subway Cars + Elevated Overpass Heaven + Turret + Lasers + Camera!
          [[-32, -58], [6, -46]].forEach(([tx, tz]) => {
            addCoverOBB(tx - 13, tz, 0.6, 3.5, 4.6, 0, MAT.trainBody, 'metal', 'r5_train');
            addCoverOBB(tx + 13, tz, 0.6, 3.5, 4.6, 0, MAT.trainBody, 'metal', 'r5_train');
            addFloorSlab(tx, tz, 26.5, 4.8, 3.6, 0.28, MAT.trainTrim, true);
            [-2.25, 2.25].forEach(sz => {
              addCoverOBB(tx - 8.5, tz + sz, 8.0, 1.1, 0.32, 0, MAT.trainBody, 'metal', 'r5_sill');
              addBreakableGlass(tx - 8.5, tz + sz, 7.6, 1.7, 0.12, 1.1);
              addCoverOBB(tx + 8.5, tz + sz, 8.0, 1.1, 0.32, 0, MAT.trainBody, 'metal', 'r5_sill');
              addBreakableGlass(tx + 8.5, tz + sz, 7.6, 1.7, 0.12, 1.1);
            });
            addSpot(tx - 5, 0, tz, 'rusher'); addSpot(tx + 5, 0, tz, 'assault');
          });
          // Overhead Station Bridge Heaven (y = 3.8m) + Stairs + Zipline!
          addFloorSlab(-16, -54, 10, 36, 3.8, 0.30, MAT.steelDeck, true);
          addStairRamp(-16, -34.5, 3.2, 8.5, 0, 3.8, '-z');
          addZipline(5, -22.5, -54, 0, 3.8, -16, -54);
          rmMeta.heavenZone = { x0: -21, x1: -11, z0: -72, z1: -36, floorY: 3.8 };
          addSpot(-16, 3.8, -54, 'sniper');

          // Security Lasers + Ceiling Turret + Fuse Box + Stealth Camera guarding West Exit N!
          addLaserTripwire(5, -40, -68, -40, -40, 1.38, 'high');
          addCeilingTurret(5, -54, 6.2, -54);
          addFuseBox(5, -18, 2.2, -72);
          addSecurityCamera(5, -48, 5.4, -71, 0, 0.9);
          spawnCone(18, 0, -54); spawnBarrel(-48, 0, -56, true);
          rmMeta.hvtSpot = { x: -62, y: 0, z: -54 };
        } else if (id === 6) {
          // 07. SPLIT KILLHOUSE MAZE (72×72m, x:-104..-32, z:-148..-76, entry S x=-48 -> exit E z=-114)
          // Tight SWAT Destructible Plywood Walls + Grenade Breach Wall + 2F Observer Catwalk + Turret + Camera + Bridge Switch!
          [[-82, -124], [-54, -124], [-82, -98], [-54, -98]].forEach(([kx, kz], ki) => {
            addCoverOBB(kx, kz - 7, 13, 3.1, 0.45, 0, MAT.plywood, 'wood', 'r6_ply', { destructible: true, hp: 45 });
            addCoverOBB(kx, kz + 7, 13, 3.1, 0.45, 0, MAT.concrete, 'concrete', 'r6_wall');
            addCoverOBB(kx - 6.5, kz, 0.45, 3.1, 13, 0, ki % 2 === 0 ? MAT.plywood : MAT.concrete, ki % 2 === 0 ? 'wood' : 'concrete', 'r6_side', ki % 2 === 0 ? { destructible: true, hp: 45 } : {});
            spawnCrate(kx + 2, 0, kz); spawnBarrel(kx - 2, 0, kz + 3, ki % 2 === 1);
            addSpot(kx, 0, kz, ki % 2 === 0 ? 'rusher' : 'assault');
          });
          // Overhead SWAT Observer Catwalk Heaven (y = 4.2m) + Stair + Zipline + Bridge Switch!
          addFloorSlab(-68, -112, 48, 4.4, 4.2, 0.28, MAT.steelDeck, true);
          addStairRamp(-96.5, -112, 3.0, 9.0, 0, 4.2, '+x');
          addZipline(6, -42, -112, 0, 4.2, -46, -112);
          addTacticalSwitch(6, -68, 1.8, -82, 'bridge', { cx: -68, cz: -130, w: 4.5, d: 30, topY: 4.2 });
          rmMeta.heavenZone = { x0: -92, x1: -44, z0: -145, z1: -109, floorY: 4.2 };

          // Grenade-Breachable Secret Killhouse Side Flank Shortcut (never blocks main Exit E!)
          addCoverOBB(-48, -134, 0.75, 4.0, 11.5, 0, MAT.breachWall, 'concrete', 'r6_breach', { isBreachWall: true, roomId: 6 });
          addCeilingTurret(6, -44, 6.2, -126);
          addFuseBox(6, -98, 2.2, -94);
          addSecurityCamera(6, -38, 5.4, -104, -Math.PI * 0.5, 0.9);
          addSpot(-68, 4.2, -112, 'sniper');
          rmMeta.hvtSpot = { x: -86, y: 0, z: -136 };
        } else {
          // 08. COMMAND HELIPAD FINALE (92×88m, x:-32..60, z:-170..-82, entry W z=-114 -> Extraction Pod!)
          // Giant Painted H Helipad, Radial Blast Walls, Twin 4.6m Sniper Towers, Turret, Lasers, Teleporter & EXTRACTION POD!
          const hx = 16, hz = -126;
          const hRing = new THREE.Mesh(new THREE.RingGeometry(15.5, 17.0, 48), MAT.heliLine);
          hRing.rotation.x = -Math.PI * 0.5; hRing.position.set(hx, 0.04, hz); arenaGroup.add(hRing);
          const hL = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 16), MAT.heliLine); hL.rotation.x = -Math.PI * 0.5; hL.position.set(hx - 5.5, 0.04, hz); arenaGroup.add(hL);
          const hR = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 16), MAT.heliLine); hR.rotation.x = -Math.PI * 0.5; hR.position.set(hx + 5.5, 0.04, hz); arenaGroup.add(hR);
          const hM = new THREE.Mesh(new THREE.PlaneGeometry(11, 2.2), MAT.heliLine); hM.rotation.x = -Math.PI * 0.5; hM.position.set(hx, 0.04, hz); arenaGroup.add(hM);

          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            const bx = hx + Math.cos(a) * 24, bz = hz + Math.sin(a) * 24;
            addCoverOBB(bx, bz, 8.8, 1.85, 1.3, -a + Math.PI * 0.5, MAT.concrete, 'concrete', 'r7_blast');
            spawnBarrel(bx + Math.cos(a) * 3.2, 0, bz + Math.sin(a) * 3.2, k % 2 === 0);
            addSpot(bx - Math.cos(a) * 3.8, 0, bz - Math.sin(a) * 3.8, k % 2 === 0 ? 'heavy' : 'assault');
          }
          // Twin 2F Command Control Towers (y = 4.6m) + Stairs + Zipline!
          [[-16, -152], [46, -100]].forEach(([tx, tz], ti) => {
            addFloorSlab(tx, tz, 13, 13, 4.6, 0.34, MAT.steelDeck, true);
            addCoverOBB(tx, tz - 6.5, 13, 1.25, 0.5, 0, MAT.concrete, 'concrete', 'r7_para', { baseY: 4.6 });
            addBreakableGlass(tx + (ti === 0 ? 6.5 : -6.5), tz, 0.14, 2.4, 9.5, 4.6);
            addStairRamp(tx, tz + 11.5, 3.2, 10.0, 0, 4.6, '-z');
            addSpot(tx, 4.6, tz, 'sniper');
          });
          addZipline(7, -8, -152, 0, 4.6, -14, -152);
          rmMeta.heavenZone = { x0: -25, x1: 54, z0: -162, z1: -92, floorY: 4.4 };

          // Final Room Gimmicks: Twin Ceiling Turrets + Laser Gate + Fuse Box + Bind Teleporter!
          addCeilingTurret(7, 36, 6.4, -142);
          addLaserTripwire(7, 2, -156, 28, -156, 1.38, 'high');
          addFuseBox(7, -26, 2.2, -92);
          addTeleporter(7, -22, 0, -90, 48, 0, -154, Math.PI * 0.75);

          // FINAL EXTRACTION POD (Sculpted Armoured VTOL Extraction Capsule + 4 Landing Struts + Amber Flood-Beacons + Sky Beam!)
          const ex = 44, ez = -152;
          const podGrp = new THREE.Group();
          podGrp.position.set(ex, 0, ez);
          const podBase = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 5.4, 0.45, 24), MAT.steelDark);
          podBase.position.y = 0.22;
          const podRing = new THREE.Mesh(new THREE.RingGeometry(4.3, 5.2, 32), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false }));
          podRing.rotation.x = -Math.PI * 0.5; podRing.position.y = 0.48;
          // Armoured Hovering Extraction Capsule Canopy + 4 Hydraulic Struts + Floodlight Beacons!
          const podCapsule = new THREE.Group();
          podCapsule.position.y = 4.6;
          const capHull = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.1, 2.2, 8), MAT.steelDeck);
          const capDome = new THREE.Mesh(new THREE.SphereGeometry(2.4, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), MAT.steelDark);
          capDome.position.y = 1.1;
          const capGlow = new THREE.Mesh(new THREE.TorusGeometry(2.85, 0.14, 8, 24), new THREE.MeshBasicMaterial({ color: 0x00f5d4 }));
          capGlow.rotation.x = Math.PI * 0.5; capGlow.position.y = -0.95;
          podCapsule.add(capHull, capDome, capGlow);
          for (let s = 0; s < 4; s++) {
            const sa = (s / 4) * Math.PI * 2 + Math.PI * 0.25;
            const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.4, 0.45), MAT.steelDark);
            pylon.position.set(Math.cos(sa) * 4.5, 1.7, Math.sin(sa) * 4.5);
            const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
            beacon.position.set(Math.cos(sa) * 4.5, 3.55, Math.sin(sa) * 4.5);
            podGrp.add(pylon, beacon);
          }
          const podBeam = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.4, 24.0, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0x00f5d4, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false }));
          podBeam.position.y = 12.0;
          podGrp.add(podBase, podRing, podCapsule, podBeam);
          podGrp.visible = false;
          arenaGroup.add(podGrp);
          extractionPod = { x: ex, y: 0, z: ez, r: 5.2, active: false, group: podGrp, ringMesh: podRing, capsuleMesh: podCapsule, beamMesh: podBeam };
          rmMeta.hvtSpot = { x: 16, y: 0, z: -126 };
        }
      });

      return { coverCount: coverBoxes.length, roomCount: roomsMeta.length };
    }

    // =====================================================================
    // GIMMICK INTERACTION & DOOR UNLOCK API
    // =====================================================================
    function unlockRoomExit(roomId) {
      const door = blastDoors.find(d => d.roomId === roomId);
      if (!door || door.unlocked) return false;
      door.unlocked = true;
      if (door.stripMat) door.stripMat.color.setHex(0x00f5d4);
      if (door.doorSignMat && door.openTex) {
        door.doorSignMat.map = door.openTex;
        door.doorSignMat.needsUpdate = true;
      }
      if (door.guideGrp) door.guideGrp.visible = true;
      if (door.vault) {
        door.vault.active = true;
        door.vault.claimed = false;
        door.vault.group.visible = true;
      }
      return true;
    }

    function disableFuseBox(fb) {
      if (!fb || fb.broken) return false;
      fb.broken = true;
      if (fb.bodyMesh && fb.bodyMesh.material) { fb.bodyMesh.material.color.setHex(0x1e293b); fb.bodyMesh.material.emissiveIntensity = 0; }
      if (fb.ledMesh) fb.ledMesh.visible = false;
      // Shut down ALL lasers AND turrets in this room!
      lasers.forEach(l => { if (l.roomId === fb.roomId) { l.active = false; l.mesh.visible = false; } });
      turrets.forEach(t => {
        if (t.roomId === fb.roomId && t.alive) {
          t.disabled = true; t.laserMesh.visible = false;
          if (t.eyeMesh && t.eyeMesh.material) t.eyeMesh.material.color.setHex(0x334155);
        }
      });
      return true;
    }

    function toggleTacticalSwitch(sw) {
      if (!sw) return false;
      sw.activated = !sw.activated;
      if (sw.mesh && sw.mesh.material) {
        sw.mesh.material.color.setHex(sw.activated ? 0x38bdf8 : 0x22c55e);
        sw.mesh.material.emissive.setHex(sw.activated ? 0x0ea5e9 : 0x16a34a);
      }
      if (sw.kind === 'shutter' && sw.targetBox) {
        // activated = SLAM SHUT (solid cover); !activated = OPEN
        sw.targetBox.broken = !sw.activated;
      } else if (sw.kind === 'bridge' && sw.targetSurf && sw.targetMesh) {
        sw.targetSurf.active = sw.activated;
        sw.targetMesh.visible = sw.activated;
        if (sw.activated) sw.targetMesh.scale.set(1, 1, 1);
        else sw.targetMesh.scale.set(0.06, 1, 0.06);
      }
      return sw.activated;
    }

    function breachWallsInRadius(center, radius) {
      const brokenList = [];
      for (let i = 0; i < breachWalls.length; i++) {
        const bw = breachWalls[i];
        if (bw.broken) continue;
        const d = Math.hypot(bw.cx - center.x, bw.cz - center.z);
        if (d <= radius + Math.max(bw.hx, bw.hz)) {
          shatterCoverBox(bw, center, new THREE.Vector3(bw.cx - center.x, 0.5, bw.cz - center.z).normalize().multiplyScalar(12));
          brokenList.push(bw);
        }
      }
      return brokenList;
    }

    function getRoomAt(x, z) {
      for (let i = 0; i < roomsMeta.length; i++) {
        const r = roomsMeta[i];
        if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return r;
      }
      // Fallback: nearest room by center
      let best = roomsMeta[0], bestD = Infinity;
      for (let i = 0; i < roomsMeta.length; i++) {
        const r = roomsMeta[i];
        const d = Math.hypot(x - r.cx, z - r.cz);
        if (d < bestD) { bestD = d; best = r; }
      }
      return best || { id: 0, code: '01', name: '컨테이너 에어락', x0: -140, x1: -84, z0: 72, z1: 120, cx: -112, cz: 96 };
    }

    function getFloorHeightAt(x, z, currentFootY = 0) {
      let bestY = 0;
      for (let i = 0; i < walkableSurfaces.length; i++) {
        const s = walkableSurfaces[i];
        if (s.active === false) continue;
        const dx = x - s.cx, dz = z - s.cz;
        const lx = dx * s.cos - dz * s.sin;
        const lz = dx * s.sin + dz * s.cos;
        if (Math.abs(lx) <= s.hx && Math.abs(lz) <= s.hz) {
          let sy = s.yHigh;
          if (s.isRamp) {
            let t = 0;
            if (s.rampDir === '+z') t = (lz + s.hz) / (s.hz * 2);
            else if (s.rampDir === '+x') t = (lx + s.hx) / (s.hx * 2);
            else if (s.rampDir === '-x') t = (s.hx - lx) / (s.hx * 2);
            else t = (s.hz - lz) / (s.hz * 2);
            t = Math.max(0, Math.min(1, t));
            sy = s.yLow + (s.yHigh - s.yLow) * t;
          }
          if (sy <= currentFootY + 0.58 && sy > bestY) bestY = sy;
        }
      }
      return { y: bestY, onJumpLip: false };
    }

    function getCeilingHeightAt(x, z, currentFootY = 0) {
      let lowestCeil = Infinity;
      for (let i = 0; i < ceilingSlabs.length; i++) {
        const c = ceilingSlabs[i];
        if (x >= c.minX && x <= c.maxX && z >= c.minZ && z <= c.maxZ) {
          if (c.bottomY > currentFootY + 0.45 && c.bottomY < lowestCeil) lowestCeil = c.bottomY;
        }
      }
      return lowestCeil;
    }

    function resolveCircleCollision(pos, radius, isCar = false, speed = 0, impulseVel = null, eyeHeight = 1.72) {
      let hitWall = false;
      const footY = isCar ? (pos.y || 0) : Math.max(0, (pos.y || eyeHeight) - eyeHeight);
      const headY = isCar ? (footY + 1.8) : (footY + Math.max(0.92, eyeHeight + 0.08));

      for (let iter = 0; iter < 3; iter++) {
        let movedThisIter = false;
        for (let i = 0; i < coverBoxes.length; i++) {
          const b = coverBoxes[i];
          if (b.broken) continue;
          if (footY >= b.topY - 0.12) continue;
          if (headY <= b.baseY + 0.08) continue;

          const dx = pos.x - b.cx, dz = pos.z - b.cz;
          const lx = dx * b.cos - dz * b.sin;
          const lz = dx * b.sin + dz * b.cos;
          const nearX = Math.max(-b.hx, Math.min(lx, b.hx));
          const nearZ = Math.max(-b.hz, Math.min(lz, b.hz));
          const ox = lx - nearX, oz = lz - nearZ;
          const dSq = ox * ox + oz * oz;

          if (dSq < radius * radius) {
            hitWall = true;
            movedThisIter = true;
            let pushLX = 0, pushLZ = 0;
            if (dSq > 1e-6) {
              const d = Math.sqrt(dSq);
              const push = radius - d;
              pushLX = (ox / d) * push; pushLZ = (oz / d) * push;
            } else {
              const dl = Math.abs(lx + b.hx), dr = Math.abs(b.hx - lx);
              const dt = Math.abs(lz + b.hz), db = Math.abs(b.hz - lz);
              const m = Math.min(dl, dr, dt, db);
              if (m === dl) pushLX = -(b.hx + radius + lx);
              else if (m === dr) pushLX = (b.hx + radius - lx);
              else if (m === dt) pushLZ = -(b.hz + radius + lz);
              else pushLZ = (b.hz + radius - lz);
            }
            const pLen = Math.hypot(pushLX, pushLZ);
            if (pLen > radius * 1.35) {
              const sc = (radius * 1.35) / pLen;
              pushLX *= sc; pushLZ *= sc;
            }
            pos.x += pushLX * b.cos + pushLZ * b.sin;
            pos.z += -pushLX * b.sin + pushLZ * b.cos;
          }
        }
        if (!movedThisIter) break;
      }

      // Safety fallback: ensure position stays inside the union of all 8 rooms!
      let insideAny = false;
      for (let i = 0; i < roomsMeta.length; i++) {
        const r = roomsMeta[i];
        if (pos.x >= r.x0 - 0.1 && pos.x <= r.x1 + 0.1 && pos.z >= r.z0 - 0.1 && pos.z <= r.z1 + 0.1) { insideAny = true; break; }
      }
      if (!insideAny && roomsMeta.length) {
        const rm = getRoomAt(pos.x, pos.z);
        pos.x = Math.max(rm.x0 + 1.0, Math.min(rm.x1 - 1.0, pos.x));
        pos.z = Math.max(rm.z0 + 1.0, Math.min(rm.z1 - 1.0, pos.z));
        hitWall = true;
      }
      return { hitWall, smashedCrate: false };
    }

    function moveCircleWithCollision(pos, dx, dz, radius = 0.48, eyeHeight = 1.72) {
      const dist = Math.hypot(dx, dz);
      if (dist < 1e-6) return resolveCircleCollision(pos, radius, false, 0, null, eyeHeight);
      const steps = Math.max(1, Math.ceil(dist / 0.18));
      const sx = dx / steps, sz = dz / steps;
      let hitWall = false;
      for (let s = 0; s < steps; s++) {
        pos.x += sx; pos.z += sz;
        if (resolveCircleCollision(pos, radius, false, 0, null, eyeHeight).hitWall) hitWall = true;
      }
      return { hitWall };
    }

    function damageCoverMesh(mesh, dmg, hitPoint, hitDir = null) {
      const box = mesh && mesh.userData ? mesh.userData.coverBox : null;
      if (!box || box.broken) return { destroyed: false, isGlass: false, isBreachWall: false };
      if (box.isBreachWall) {
        // Bullet-resistant — must be breached by Frag Grenade [G] or RPG!
        return { destroyed: false, isGlass: false, isBreachWall: true };
      }
      if (!box.destructible) return { destroyed: false, isGlass: false, isBreachWall: false };
      box.hp -= dmg;
      if (box.hp <= 0) {
        shatterCoverBox(box, hitPoint, hitDir ? hitDir.clone().multiplyScalar(8.5) : null);
        return { destroyed: true, isGlass: !!box.isGlass, isBreachWall: false };
      }
      return { destroyed: false, isGlass: !!box.isGlass, isBreachWall: false };
    }

    function updateArena(dt) {
      const safeDt = Math.min(0.05, dt || 0.016);
      const now = performance.now ? performance.now() * 0.001 : 0;

      // 1) Animate Unlocked Hydraulic Blast Doors Sliding Open + Guide Chevrons!
      for (let i = 0; i < blastDoors.length; i++) {
        const d = blastDoors[i];
        if (d.unlocked && d.openProgress < 1) {
          d.openProgress = Math.min(1, d.openProgress + safeDt * 1.45);
          d.mesh.position.y = d.baseY + d.openProgress * 4.9;
          if (d.openProgress > 0.30) d.box.broken = true;
        }
        if (d.guideGrp && d.guideGrp.visible) {
          d.guideGrp.children.forEach((ch, ci) => {
            if (ch.material) ch.material.opacity = 0.45 + 0.50 * Math.max(0, Math.sin(now * 6 - ci * 0.85));
          });
        }
      }

      // 2) Animate Ascent Remote Blast Shutters Smoothly Slamming Down/Up!
      for (let i = 0; i < switches.length; i++) {
        const sw = switches[i];
        if (sw.kind === 'shutter' && sw.targetMesh && sw.targetCfg) {
          const h = sw.targetCfg.h;
          const targetY = sw.activated ? (h * 0.5) : (h * 1.5 + 0.4);
          sw.targetMesh.position.y += (targetY - sw.targetMesh.position.y) * Math.min(1, safeDt * 10);
        }
      }

      // 3) Spin Teleporter Rings, Zipline Halos, Capture Pads, Cores & Extraction Pod!
      teleporters.forEach(tp => { tp.ringMesh.rotation.z = now * 2.4; });
      ziplines.forEach(zl => { zl.haloMesh.rotation.z = -now * 1.8; });
      roomsMeta.forEach(rm => {
        if (rm.capturePad.group.visible) rm.capturePad.ringMesh.rotation.z = now * 1.6;
        rm.cores.forEach(c => {
          if (c.group.visible) {
            c.crystalMesh.rotation.y = now * 2.4;
            c.crystalMesh.position.y = 1.65 + Math.sin(now * 3.5 + c.idx) * 0.14;
          }
        });
      });
      if (extractionPod && extractionPod.active) {
        extractionPod.ringMesh.rotation.z = now * 2.2;
        if (extractionPod.capsuleMesh) {
          extractionPod.capsuleMesh.position.y = 4.6 + Math.sin(now * 2.8) * 0.32;
          extractionPod.capsuleMesh.rotation.y = now * 0.65;
        }
      }

      // 4) Step Shattered Wall / Glass / Concrete Breach Debris!
      for (let i = debrisPlanks.length - 1; i >= 0; i--) {
        const dp = debrisPlanks[i];
        dp.life -= safeDt;
        dp.vel.y -= 20 * safeDt;
        dp.mesh.position.addScaledVector(dp.vel, safeDt);
        if (dp.mesh.position.y < 0.08) { dp.mesh.position.y = 0.08; dp.vel.y *= -0.38; dp.vel.x *= 0.6; dp.vel.z *= 0.6; }
        dp.mesh.rotation.x += dp.rotVel.x * safeDt;
        dp.mesh.rotation.y += dp.rotVel.y * safeDt;
        dp.mesh.rotation.z += dp.rotVel.z * safeDt;
        if (dp.life <= 0) {
          if (arenaRootRef) arenaRootRef.remove(dp.mesh);
          debrisPlanks.splice(i, 1);
        }
      }
    }

    return {
      isSector8: true,
      get ARENA_RADIUS() { return Math.hypot(OVERALL_BOUNDS.width * 0.5, OVERALL_BOUNDS.length * 0.5); },
      get MAP_WIDTH() { return OVERALL_BOUNDS.width; },
      get MAP_LENGTH() { return OVERALL_BOUNDS.length; },
      getBounds: () => OVERALL_BOUNDS,
      setLength: () => {},
      getEnemyTargetCount: () => TOTAL_BOTS,
      getRooms: () => roomsMeta,
      getRoomAt,
      getSpawnSpots: () => spawnSpots,
      getPlayerSpawn: () => ({ x: -130, y: 0, z: 110, heading: Math.PI * 0.71 }),
      buildArena,
      updateArena,
      // Gimmick & Door API
      unlockRoomExit,
      disableFuseBox,
      toggleTacticalSwitch,
      breachWallsInRadius,
      getBlastDoors: () => blastDoors,
      getLasers: () => lasers,
      getFuseBoxes: () => fuseBoxes,
      getTurrets: () => turrets,
      getSwitches: () => switches,
      getCameras: () => cameras,
      getTeleporters: () => teleporters,
      getZiplines: () => ziplines,
      getBreachWalls: () => breachWalls,
      getVaults: () => vaults,
      getExtractionPod: () => extractionPod,
      // No Blue Zone in Sector-8 (Room-by-Room Mission Progression instead!)
      resetBlueZone: () => {},
      updateBlueZone: () => ({ outside: false, radius: 9999, targetRadius: 9999, shrinking: false, timer: 0, phase: 1, maxShrunk: false, disabled: true }),
      getBlueZone: () => ({ radius: 9999, dps: 0, disabled: true }),
      getFloorHeightAt,
      getCeilingHeightAt,
      checkJumpPadAt: () => null,
      getJumpPads: () => jumpPads,
      resolveCircleCollision,
      moveCircleWithCollision,
      damageCoverMesh,
      getCoverBoxes: () => coverBoxes,
      getRaycastMeshes: () => coverMeshes.filter(m => m.visible !== false && (!m.userData.coverBox || !m.userData.coverBox.broken)).concat(interactiveMeshes.filter(m => m.visible !== false && (!m.parent || m.parent.visible !== false)))
    };
  }

  window.ApexSector8 = { createSector8System };
})();
