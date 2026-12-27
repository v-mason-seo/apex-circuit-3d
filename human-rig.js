/* =========================================================================
   APEX STRIKE 3D — AAA NEXT-GEN TACTICAL OPERATOR RIGS (v22.0)
   - High-Res 512x512 Procedural PBR Suites (Ripstop MultiCam, MOLLE Plate Carrier,
     Ceramic Ballistic Armor, Sculpted Skin Shading & Metallic Edge Wear)
   - 4 Iconic, Distinct Enemy Archetypes + Player & Rival Operators:
       * assault : Spec-Ops Trooper (FAST Helmet, Quad-NVG Glowing Lenses, Comtac,
                   Mandible Guard, MOLLE Plate Carrier, Radio Whip Antenna, M4A1 Carbine)
       * rusher  : Cyber-Breacher CQB (Armored Hood, Glowing Crimson Cyber-Visor,
                   Shotgun Shell Bandolier, Shoulder Chem-Lights, Tactical Breacher Shotgun)
       * sniper  : Phantom Recon Marksman (Draped Ghillie Hood & Shoulder Mantle,
                   Dual Thermal Optics, Long-Barrel Anti-Materiel Sniper w/ 16x Scope & Bipod)
       * heavy   : Juggernaut Exo-Trooper (Massive Ballistic Gorget Collar, Layered Pauldrons,
                   Armored Riot Visor Helmet, Twin-Core Power Pack, Drum-Mag Heavy LMG)
   - Exact 24+ Per-Bone Anatomical Hitboxes (head/chest/arm/leg)
   - Detachable Pop-Off Helmet Group (flies off spinning on Headshot Kills!)
   - Full 8-Pose Animation + Real-Time Bullet Hit-Flinch / Stagger Recoil!
   ========================================================================= */
(() => {
  'use strict';

  function makeRipstopCamoSuite(baseHex, p1Hex, p2Hex, p3Hex, seed = 11) {
    const W = 512, H = 512;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    const b = document.createElement('canvas'); b.width = W; b.height = H;
    const bctx = b.getContext('2d');

    ctx.fillStyle = baseHex; ctx.fillRect(0, 0, W, H);
    bctx.fillStyle = '#808080'; bctx.fillRect(0, 0, W, H);

    let s = seed >>> 0;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

    // Digital / MultiCam Tactical Patches
    const cols = [p1Hex, p2Hex, p3Hex];
    for (let i = 0; i < 95; i++) {
      ctx.fillStyle = cols[i % 3];
      ctx.globalAlpha = 0.28 + rnd() * 0.28;
      const x = rnd() * W, y = rnd() * H;
      const rx = 16 + rnd() * 44, ry = 10 + rnd() * 30;
      ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rnd() * Math.PI, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Fine Ripstop Crosshatch Weave (Visible on Albedo AND Bump Map!)
    ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 1;
    bctx.strokeStyle = 'rgba(255,255,255,0.22)'; bctx.lineWidth = 1;
    for (let p = 0; p < W; p += 8) {
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, H); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(W, p); ctx.stroke();
      bctx.beginPath(); bctx.moveTo(p, 0); bctx.lineTo(p, H); bctx.stroke();
      bctx.beginPath(); bctx.moveTo(0, p); bctx.lineTo(W, p); bctx.stroke();
    }
    // Tactical Seam Stitching & Cargo Pocket Creases
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 2;
    bctx.strokeStyle = '#303030'; bctx.lineWidth = 3;
    [128, 256, 384].forEach(y => {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      bctx.beginPath(); bctx.moveTo(0, y); bctx.lineTo(W, y); bctx.stroke();
    });

    const map = new THREE.CanvasTexture(c);
    map.wrapS = map.wrapT = THREE.RepeatWrapping; map.encoding = THREE.sRGBEncoding;
    const bumpMap = new THREE.CanvasTexture(b);
    bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
    return { map, bumpMap };
  }

  function makePlateCarrierSuite(baseHex, trimHex, accentHex) {
    const W = 512, H = 512;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    const b = document.createElement('canvas'); b.width = W; b.height = H;
    const bctx = b.getContext('2d');

    ctx.fillStyle = baseHex; ctx.fillRect(0, 0, W, H);
    bctx.fillStyle = '#707070'; bctx.fillRect(0, 0, W, H);

    // Ballistic Kevlar Diagonal Micro-Weave
    ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 1;
    for (let i = -H; i < W + H; i += 6) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + H, H); ctx.stroke();
    }
    // Horizontal MOLLE Webbing Straps with Vertical Bar-Tack Stitches!
    for (let y = 42; y < H - 40; y += 54) {
      ctx.fillStyle = trimHex; ctx.fillRect(16, y, W - 32, 26);
      bctx.fillStyle = '#d8d8d8'; bctx.fillRect(16, y, W - 32, 26);
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(16, y + 26, W - 32, 4);
      bctx.fillStyle = '#252525'; bctx.fillRect(16, y + 26, W - 32, 4);
      for (let x = 36; x < W - 36; x += 48) {
        ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(x, y + 2, 4, 22);
        bctx.fillStyle = '#ffffff'; bctx.fillRect(x, y + 2, 4, 22);
      }
    }
    // Upper Velcro Unit Patch & Metallic Edge Highlights
    ctx.fillStyle = accentHex; ctx.fillRect(156, 56, 200, 56);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 4;
    ctx.strokeRect(158, 58, 196, 52);

    const map = new THREE.CanvasTexture(c);
    map.encoding = THREE.sRGBEncoding;
    const bumpMap = new THREE.CanvasTexture(b);
    return { map, bumpMap };
  }

  function makeArmorPlateTex(baseHex, stripeHex) {
    const W = 256, H = 256;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseHex; ctx.fillRect(0, 0, W, H);
    // Carbon fiber hex/diagonal grain + tactical panel lines + hazard stripe
    ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.lineWidth = 2;
    for (let i = 0; i < W; i += 12) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, H); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(W, i); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, W - 16, H - 16);
    if (stripeHex) {
      ctx.fillStyle = stripeHex;
      ctx.fillRect(22, H - 40, W - 44, 14);
    }
    // Edge wear metallic scuffs
    ctx.strokeStyle = 'rgba(226,232,240,0.18)'; ctx.lineWidth = 2;
    ctx.strokeRect(14, 14, W - 28, H - 28);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  let sharedMatCache = null;
  function getMats(role) {
    if (!sharedMatCache) {
      const pUni  = makeRipstopCamoSuite('#1e293b', '#0f172a', '#334155', '#0ea5e9', 101);
      const rUni  = makeRipstopCamoSuite('#3d1924', '#1f0c12', '#5b1e2e', '#991b1b', 155);
      const aUni  = makeRipstopCamoSuite('#2e343c', '#1b2026', '#464d56', '#5a4e3f', 202);
      const ruUni = makeRipstopCamoSuite('#2b2024', '#161214', '#5c1a22', '#3a2c2f', 255);
      const sUni  = makeRipstopCamoSuite('#253227', '#161f18', '#3e4d3a', '#4f4835', 303);
      const hUni  = makeRipstopCamoSuite('#24272f', '#12151a', '#393e4a', '#524938', 404);

      const pVest = makePlateCarrierSuite('#142033', '#0b1320', '#0284c7');
      const rVest = makePlateCarrierSuite('#4a1420', '#2b0a12', '#e11d48');
      const aVest = makePlateCarrierSuite('#272d34', '#171b20', '#dc2626');
      const ruVest= makePlateCarrierSuite('#36171d', '#1c0b0e', '#f43f5e');
      const sVest = makePlateCarrierSuite('#263024', '#171e16', '#84cc16');
      const hVest = makePlateCarrierSuite('#20242c', '#111419', '#f59e0b');

      const carbonTex = makeArmorPlateTex('#1d222b', '#dc2626');
      const heavyTex  = makeArmorPlateTex('#262a33', '#f59e0b');
      const goldTex   = makeArmorPlateTex('#c68a1c', '#fef08a');

      sharedMatCache = {
        skin:       new THREE.MeshStandardMaterial({ color: 0xd4a17e, roughness: 0.64, metalness: 0.03 }),
        skinDark:   new THREE.MeshStandardMaterial({ color: 0xb07c5b, roughness: 0.72, metalness: 0.02 }),
        lips:       new THREE.MeshStandardMaterial({ color: 0xa15e52, roughness: 0.62, metalness: 0.02 }),
        eyeWhite:   new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22, metalness: 0.0 }),
        eyeIris:    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.14, metalness: 0.1 }),
        hair:       new THREE.MeshStandardMaterial({ color: 0x1a1715, roughness: 0.88, metalness: 0.02 }),
        boot:       new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.72, metalness: 0.18 }),
        bootSole:   new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.90, metalness: 0.04 }),
        glove:      new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.74, metalness: 0.14 }),
        carbon:     new THREE.MeshStandardMaterial({ map: carbonTex, roughness: 0.42, metalness: 0.56 }),
        heavyPlate: new THREE.MeshStandardMaterial({ map: heavyTex,  roughness: 0.36, metalness: 0.68 }),
        goldArmor:  new THREE.MeshStandardMaterial({ map: goldTex,   roughness: 0.28, metalness: 0.84 }),
        gunMetal:   new THREE.MeshStandardMaterial({ color: 0x1a1f27, roughness: 0.34, metalness: 0.84 }),
        gunPoly:    new THREE.MeshStandardMaterial({ color: 0x2a303a, roughness: 0.65, metalness: 0.22 }),
        brass:      new THREE.MeshStandardMaterial({ color: 0xd9a838, roughness: 0.26, metalness: 0.90 }),
        ghillie:    new THREE.MeshStandardMaterial({ color: 0x33402f, roughness: 0.96, metalness: 0.02 }),
        scarf:      new THREE.MeshStandardMaterial({ color: 0x4b4237, roughness: 0.92, metalness: 0.02 }),
        pad:        new THREE.MeshStandardMaterial({ color: 0x171b22, roughness: 0.52, metalness: 0.34 }),
        shellRed:   new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, metalness: 0.15 }),
        visorRed:   new THREE.MeshStandardMaterial({ color: 0xff2238, emissive: 0xff1e32, emissiveIntensity: 2.8, roughness: 0.12, metalness: 0.4 }),
        visorCyan:  new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 2.5, roughness: 0.12, metalness: 0.4 }),
        visorAmber: new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 2.6, roughness: 0.12, metalness: 0.4 }),
        chemGreen:  new THREE.MeshBasicMaterial({ color: 0x4ade80 }),
        chemRed:    new THREE.MeshBasicMaterial({ color: 0xff2a3c }),
        laserRed:   new THREE.MeshBasicMaterial({ color: 0xff1e2d, transparent: true, opacity: 0.88, depthWrite: false }),

        pUniform:   new THREE.MeshStandardMaterial({ map: pUni.map,  bumpMap: pUni.bumpMap,  bumpScale: 0.025, roughness: 0.82, metalness: 0.08 }),
        rUniform:   new THREE.MeshStandardMaterial({ map: rUni.map,  bumpMap: rUni.bumpMap,  bumpScale: 0.025, roughness: 0.82, metalness: 0.08 }),
        aUniform:   new THREE.MeshStandardMaterial({ map: aUni.map,  bumpMap: aUni.bumpMap,  bumpScale: 0.028, roughness: 0.84, metalness: 0.08 }),
        ruUniform:  new THREE.MeshStandardMaterial({ map: ruUni.map, bumpMap: ruUni.bumpMap, bumpScale: 0.028, roughness: 0.80, metalness: 0.12 }),
        sUniform:   new THREE.MeshStandardMaterial({ map: sUni.map,  bumpMap: sUni.bumpMap,  bumpScale: 0.030, roughness: 0.90, metalness: 0.04 }),
        hUniform:   new THREE.MeshStandardMaterial({ map: hUni.map,  bumpMap: hUni.bumpMap,  bumpScale: 0.025, roughness: 0.70, metalness: 0.24 }),

        pVest:      new THREE.MeshStandardMaterial({ map: pVest.map,  bumpMap: pVest.bumpMap,  bumpScale: 0.032, roughness: 0.68, metalness: 0.26 }),
        rVest:      new THREE.MeshStandardMaterial({ map: rVest.map,  bumpMap: rVest.bumpMap,  bumpScale: 0.032, roughness: 0.68, metalness: 0.26 }),
        aVest:      new THREE.MeshStandardMaterial({ map: aVest.map,  bumpMap: aVest.bumpMap,  bumpScale: 0.032, roughness: 0.72, metalness: 0.24 }),
        ruVest:     new THREE.MeshStandardMaterial({ map: ruVest.map, bumpMap: ruVest.bumpMap, bumpScale: 0.032, roughness: 0.66, metalness: 0.28 }),
        sVest:      new THREE.MeshStandardMaterial({ map: sVest.map,  bumpMap: sVest.bumpMap,  bumpScale: 0.032, roughness: 0.78, metalness: 0.16 }),
        hVest:      new THREE.MeshStandardMaterial({ map: hVest.map,  bumpMap: hVest.bumpMap,  bumpScale: 0.035, roughness: 0.46, metalness: 0.58 })
      };
    }

    const uniformMap = {
      player: sharedMatCache.pUniform,
      rival:  sharedMatCache.rUniform,
      assault:sharedMatCache.aUniform,
      rusher: sharedMatCache.ruUniform,
      sniper: sharedMatCache.sUniform,
      heavy:  sharedMatCache.hUniform
    };
    const vestMap = {
      player: sharedMatCache.pVest,
      rival:  sharedMatCache.rVest,
      assault:sharedMatCache.aVest,
      rusher: sharedMatCache.ruVest,
      sniper: sharedMatCache.sVest,
      heavy:  sharedMatCache.hVest
    };
    return {
      ...sharedMatCache,
      uniform: uniformMap[role] || sharedMatCache.aUniform,
      vest:    (vestMap[role] || sharedMatCache.aVest).clone()
    };
  }

  // Detailed Role-Specific Tactical NPC Weapons (Matches weapons-hd.js Craft!)
  function buildDetailedNpcWeapon(role, M) {
    const g = new THREE.Group();
    let flashPosZ = 0.68;

    if (role === 'sniper') {
      // Anti-Materiel Long-Barrel Marksman Rifle w/ 16x Scope, Muzzle Brake & Folded Bipod!
      const rec = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.105, 0.54), M.gunMetal);
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.115, 0.30), M.gunPoly);
      stock.position.set(0, -0.015, -0.36);
      const handg = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.082, 0.36), M.gunPoly);
      handg.position.set(0, 0.012, 0.36);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.022, 0.74, 10), M.gunMetal);
      barrel.rotation.x = Math.PI * 0.5; barrel.position.set(0, 0.024, 0.62);
      const brake = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.044, 0.11), M.gunMetal);
      brake.position.set(0, 0.024, 1.00);
      const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.34, 10), M.gunMetal);
      scope.rotation.x = Math.PI * 0.5; scope.position.set(0, 0.095, 0.08);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.02, 10), M.visorRed);
      lens.rotation.x = Math.PI * 0.5; lens.position.set(0, 0.095, 0.25);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.17, 0.11), M.pad);
      mag.position.set(0, -0.11, 0.08);
      g.add(rec, stock, handg, barrel, brake, scope, lens, mag);
      flashPosZ = 1.08;
    } else if (role === 'rusher') {
      // Tactical CQB Breaching Shotgun w/ Heatshield, Underbarrel Pump & Shell Saddle!
      const rec = new THREE.Mesh(new THREE.BoxGeometry(0.070, 0.098, 0.42), M.gunMetal);
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.11, 0.24), M.gunPoly);
      stock.position.set(0, -0.02, -0.28);
      const bbl = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.022, 0.52, 10), M.gunMetal);
      bbl.rotation.x = Math.PI * 0.5; bbl.position.set(0, 0.028, 0.36);
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.46, 8), M.gunPoly);
      tube.rotation.x = Math.PI * 0.5; tube.position.set(0, -0.015, 0.34);
      const pump = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.064, 0.22), M.carbon);
      pump.position.set(0, -0.020, 0.32);
      for (let s = 0; s < 4; s++) {
        const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.055, 6), M.shellRed);
        sh.position.set(0.042, 0.01, -0.06 + s * 0.036);
        g.add(sh);
      }
      g.add(rec, stock, bbl, tube, pump);
      flashPosZ = 0.66;
    } else if (role === 'heavy') {
      // Heavy Squad Drum-Mag LMG Autocannon w/ Ventilated Shroud & Box/Drum Feed!
      const rec = new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.125, 0.56), M.gunMetal);
      const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.46, 10), M.heavyPlate);
      shroud.rotation.x = Math.PI * 0.5; shroud.position.set(0, 0.02, 0.44);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.26, 8), M.gunMetal);
      barrel.rotation.x = Math.PI * 0.5; barrel.position.set(0, 0.02, 0.74);
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.11, 14), M.pad);
      drum.rotation.z = Math.PI * 0.5; drum.position.set(0, -0.11, 0.10);
      const carry = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.24), M.gunPoly);
      carry.position.set(0, 0.095, 0.04);
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.12, 0.26), M.gunPoly);
      stock.position.set(0, -0.015, -0.34);
      g.add(rec, shroud, barrel, drum, carry, stock);
      flashPosZ = 0.90;
    } else {
      // Spec-Ops M4A1 Tactical Carbine w/ Holo Sight, Rail Handguard, Foregrip & Curved Mag!
      const rec = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.102, 0.42), M.gunMetal);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.072, 0.34), M.gunPoly);
      rail.position.set(0, 0.012, 0.32);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.26, 8), M.gunMetal);
      barrel.rotation.x = Math.PI * 0.5; barrel.position.set(0, 0.016, 0.56);
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.105, 0.26), M.gunPoly);
      stock.position.set(0, -0.01, -0.30);
      const holo = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.052, 0.088), M.pad);
      holo.position.set(0, 0.082, 0.02);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.19, 0.072), M.pad);
      mag.position.set(0, -0.115, 0.10); mag.rotation.x = 0.22;
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.11, 8), M.gunPoly);
      grip.position.set(0, -0.065, 0.34);
      g.add(rec, rail, barrel, stock, holo, mag, grip);
      flashPosZ = 0.72;
    }

    const flashMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshBasicMaterial({ color: 0xffb833, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    flashMesh.scale.set(0.9, 0.9, 1.8);
    flashMesh.position.set(0, 0.02, flashPosZ);
    flashMesh.visible = false;
    g.add(flashMesh);

    let laserBeam = null;
    if (role === 'sniper') {
      const lGeo = new THREE.CylinderGeometry(0.009, 0.009, 65, 6);
      lGeo.rotateX(Math.PI * 0.5);
      lGeo.translate(0, 0, 32.5);
      laserBeam = new THREE.Mesh(lGeo, M.laserRed);
      laserBeam.position.set(0, 0.03, 0.65);
      laserBeam.visible = false;
      g.add(laserBeam);
    }

    return { group: g, flashMesh, laserBeam };
  }

  function createHumanRig({ isPlayer = false, role = null } = {}) {
    const finalRole = role || (isPlayer ? 'player' : 'assault');
    const M = getMats(finalRole);
    const root = new THREE.Group();
    const isHeavy = finalRole === 'heavy';
    const isSniper = finalRole === 'sniper';
    const isRusher = finalRole === 'rusher';
    const bodyScale = isHeavy ? 1.46 : (isRusher ? 1.24 : 1.30);
    const hitParts = [];
    const regHit = (mesh, zone) => {
      mesh.userData.hitZone = zone;
      mesh.userData.isHead = (zone === 'head');
      hitParts.push(mesh);
      return mesh;
    };

    // 1) ANATOMICAL PELVIS, WAR BELT, DUMP POUCH & THIGH HOLSTER
    const hips = new THREE.Group();
    hips.position.set(0, 0.94, 0);
    root.add(hips);
    const pelvisMesh = regHit(new THREE.Mesh(new THREE.BoxGeometry(0.37 * bodyScale, 0.19, 0.25 * bodyScale), M.uniform), 'chest');
    hips.add(pelvisMesh);
    // Tactical War Belt w/ Buckle & Side Pouches
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.41 * bodyScale, 0.072, 0.28 * bodyScale), M.pad);
    belt.position.y = 0.045; hips.add(belt);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.062, 0.03), M.brass);
    buckle.position.set(0, 0.045, 0.148 * bodyScale); hips.add(buckle);
    const dumpPouch = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.15, 0.10), M.pad);
    dumpPouch.position.set(-0.22 * bodyScale, -0.02, -0.04); hips.add(dumpPouch);

    // 2) SPINE -> SCULPTED CHEST + MULTI-LAYER CRYE PLATE CARRIER + ROLE ARMOR!
    const spine = new THREE.Group();
    spine.position.set(0, 0.09, 0);
    hips.add(spine);
    const abdomen = regHit(new THREE.Mesh(new THREE.CylinderGeometry(0.168 * bodyScale, 0.158 * bodyScale, 0.22, 12), M.uniform), 'chest');
    abdomen.position.y = 0.10; spine.add(abdomen);
    // Side Cummerbund Straps
    [-1, 1].forEach(side => {
      const cumb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.15, 0.24 * bodyScale), M.pad);
      cumb.position.set(side * 0.19 * bodyScale, 0.14, 0); spine.add(cumb);
    });

    const chest = new THREE.Group();
    chest.position.set(0, 0.21, 0);
    spine.add(chest);
    // Core Sculpted Upper Torso + Tapered Shoulder Yoke
    const torsoMesh = regHit(new THREE.Mesh(new THREE.BoxGeometry(0.42 * bodyScale, 0.37, 0.27 * bodyScale), M.vest), 'chest');
    torsoMesh.position.y = 0.185;
    chest.add(torsoMesh);

    // Angled Front & Back Ballistic SAPI Armor Plates!
    const plateMat = isHeavy ? M.heavyPlate : M.carbon;
    const frontPlate = regHit(new THREE.Mesh(new THREE.BoxGeometry(0.32 * bodyScale, 0.32, 0.055), plateMat), 'chest');
    frontPlate.position.set(0, 0.195, 0.145 * bodyScale);
    frontPlate.rotation.x = -0.06;
    chest.add(frontPlate);
    const backPlate = regHit(new THREE.Mesh(new THREE.BoxGeometry(0.32 * bodyScale, 0.33, 0.06), plateMat), 'chest');
    backPlate.position.set(0, 0.195, -0.145 * bodyScale);
    chest.add(backPlate);

    // Armored Shoulder Straps + Tactical Radio PTT + Glowing Role Chem-Light!
    [-1, 1].forEach(side => {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.06, 0.31 * bodyScale), M.pad);
      strap.position.set(side * 0.135 * bodyScale, 0.375, 0);
      chest.add(strap);
    });
    const chem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.13, 6),
      (finalRole === 'player') ? M.chemGreen : M.chemRed
    );
    chem.rotation.z = 0.35; chem.position.set(-0.13 * bodyScale, 0.29, 0.175 * bodyScale);
    chest.add(chem);

    // Role-Specific Chest & Back Equipment!
    if (isRusher) {
      // Breacher Diagonal Shotgun Shell Bandolier + Twin Shoulder Strobes!
      for (let s = -2; s <= 2; s++) {
        const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.065, 6), M.shellRed);
        sh.position.set(s * 0.048 * bodyScale, 0.15 + s * 0.025, 0.182 * bodyScale);
        sh.rotation.z = -0.45;
        chest.add(sh);
      }
      const pack = regHit(new THREE.Mesh(new THREE.BoxGeometry(0.24 * bodyScale, 0.28, 0.11), M.carbon), 'chest');
      pack.position.set(0, 0.20, -0.20 * bodyScale); chest.add(pack);
    } else if (isHeavy) {
      // Juggernaut Heavy Ballistic Gorget Collar + Layered Chest Shield + Twin-Core Exo Backpack!
      const gorget = new THREE.Mesh(new THREE.CylinderGeometry(0.20 * bodyScale, 0.24 * bodyScale, 0.12, 12, 1, true), M.heavyPlate);
      gorget.position.set(0, 0.39, 0.02); chest.add(gorget);
      const exoPack = regHit(new THREE.Mesh(new THREE.BoxGeometry(0.36 * bodyScale, 0.42, 0.20), M.heavyPlate), 'chest');
      exoPack.position.set(0, 0.21, -0.24 * bodyScale); chest.add(exoPack);
      [-0.10, 0.10].forEach(vx => {
        const core = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.16, 10), M.visorAmber);
        core.position.set(vx * bodyScale, 0.24, -0.345 * bodyScale); chest.add(core);
      });
      // Triple Heavy Drum Pouches
      for (let p = -1; p <= 1; p++) {
        const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.155, 0.075), M.goldArmor);
        pouch.position.set(p * 0.115 * bodyScale, 0.11, 0.182 * bodyScale); chest.add(pouch);
      }
    } else if (isSniper) {
      // Phantom Recon Draped Ghillie Shoulder Mantle + Back Cape + Compact Harness!
      const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * bodyScale, 0.34 * bodyScale, 0.24, 10), M.ghillie);
      mantle.position.set(0, 0.30, -0.02); chest.add(mantle);
      const cape = new THREE.Mesh(new THREE.BoxGeometry(0.46 * bodyScale, 0.56, 0.045), M.ghillie);
      cape.position.set(0, 0.06, -0.20 * bodyScale); cape.rotation.x = 0.12; chest.add(cape);
      for (let p = -1; p <= 1; p += 2) {
        const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.13, 0.06), M.pad);
        pouch.position.set(p * 0.10 * bodyScale, 0.12, 0.172 * bodyScale); chest.add(pouch);
      }
    } else {
      // Spec-Ops Assault / Player / Rival: 3 Curved Rifle Mag Pouches + Tactical Comms Pack + Whip Antenna!
      for (let p = -1; p <= 1; p++) {
        const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.145, 0.068), M.pad);
        pouch.position.set(p * 0.105 * bodyScale, 0.11, 0.178 * bodyScale);
        chest.add(pouch);
        const magTip = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.042, 0.048), M.gunPoly);
        magTip.position.set(p * 0.105 * bodyScale, 0.195, 0.178 * bodyScale);
        chest.add(magTip);
      }
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.115 * bodyScale, 0.042, 8, 16), M.scarf);
      scarf.rotation.x = Math.PI * 0.5; scarf.position.set(0, 0.37, 0.01); chest.add(scarf);
      const pack = regHit(new THREE.Mesh(new THREE.BoxGeometry(0.30 * bodyScale, 0.36, 0.15), M.pad), 'chest');
      pack.position.set(0, 0.20, -0.21 * bodyScale); chest.add(pack);
      // Shoulder Comms Radio Whip Antenna!
      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.010, 0.52, 6), M.gunMetal);
      antenna.position.set(-0.14 * bodyScale, 0.52, -0.22 * bodyScale);
      antenna.rotation.x = -0.14;
      chest.add(antenna);
    }

    // 3) NECK + SCULPTED HUMAN HEAD + DETACHABLE ROLE-SPECIFIC BALLISTIC HELMET / VISOR!
    const neck = new THREE.Group();
    neck.position.set(0, 0.38, 0);
    chest.add(neck);
    const neckCyl = regHit(new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.10, 12), M.skin), 'head');
    neckCyl.position.y = 0.048; neck.add(neckCyl);

    const head = new THREE.Group();
    head.position.set(0, 0.10, 0);
    neck.add(head);
    const hSc = isHeavy ? 1.18 : 1.09;

    const headHit = regHit(new THREE.Mesh(new THREE.SphereGeometry(0.132 * hSc, 16, 14), M.skin), 'head');
    headHit.scale.set(0.92, 1.06, 0.98); headHit.position.y = 0.11;
    head.add(headHit);
    const jaw = regHit(new THREE.Mesh(new THREE.CylinderGeometry(0.098 * hSc, 0.068 * hSc, 0.092, 12), M.skin), 'head');
    jaw.scale.set(0.95, 1.0, 0.94); jaw.position.set(0, 0.044, 0.022);
    head.add(jaw);

    // Facial Features (Eyes, Brows, Nose, Mouth, Ears — always visible underneath/when helmet pops off!)
    [-0.118 * hSc, 0.118 * hSc].forEach(ex => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), M.skinDark);
      ear.scale.set(0.45, 1.1, 0.72); ear.position.set(ex, 0.10, -0.005); head.add(ear);
    });
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.044, 8), M.skinDark);
    nose.rotation.x = Math.PI * 0.42; nose.position.set(0, 0.095, 0.130 * hSc); head.add(nose);
    [-0.042 * hSc, 0.042 * hSc].forEach(ex => {
      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), M.eyeWhite);
      sclera.scale.set(1.15, 0.72, 0.65); sclera.position.set(ex, 0.120, 0.112 * hSc); head.add(sclera);
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.010, 8, 8), M.eyeIris);
      iris.position.set(ex, 0.120, 0.122 * hSc); head.add(iris);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.009, 0.012), M.hair);
      brow.position.set(ex, 0.142, 0.116 * hSc); brow.rotation.z = ex < 0 ? -0.12 : 0.12; head.add(brow);
    });
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.010, 0.012), M.lips);
    mouth.position.set(0, 0.056, 0.114 * hSc); head.add(mouth);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.134 * hSc, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.48), M.hair);
    hair.position.set(0, 0.118, -0.005); head.add(hair);

    // DETACHABLE HIGH-DETAIL BALLISTIC HELMET / VISOR GROUP (Pops flying off on Headshot Kill!)
    const helmetGroup = new THREE.Group();
    head.add(helmetGroup);
    if (isHeavy) {
      // Juggernaut Full-Face Armored Riot Helmet + Glowing Slit Visor + Brow Plate!
      const shell = regHit(new THREE.Mesh(new THREE.SphereGeometry(0.162 * hSc, 16, 12), M.heavyPlate), 'head');
      shell.scale.set(1.02, 1.06, 1.08); shell.position.set(0, 0.115, -0.005); helmetGroup.add(shell);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.24 * hSc, 0.058, 0.095), M.goldArmor);
      brow.position.set(0, 0.175, 0.115 * hSc); helmetGroup.add(brow);
      const visorSlit = new THREE.Mesh(new THREE.BoxGeometry(0.20 * hSc, 0.038, 0.04), M.visorAmber);
      visorSlit.position.set(0, 0.122, 0.152 * hSc); helmetGroup.add(visorSlit);
      const chinGuard = new THREE.Mesh(new THREE.BoxGeometry(0.21 * hSc, 0.088, 0.10), M.carbon);
      chinGuard.position.set(0, 0.045, 0.115 * hSc); helmetGroup.add(chinGuard);
    } else if (isRusher) {
      // Cyber-Breacher Recon Helmet + Sleek Glowing Neon-Crimson Angular Cyber-Visor!
      const hood = regHit(new THREE.Mesh(new THREE.SphereGeometry(0.148 * hSc, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), M.carbon), 'head');
      hood.position.set(0, 0.126, -0.008); helmetGroup.add(hood);
      const visorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.22 * hSc, 0.072, 0.09), M.pad);
      visorFrame.position.set(0, 0.118, 0.102 * hSc); helmetGroup.add(visorFrame);
      const visorGlow = new THREE.Mesh(new THREE.BoxGeometry(0.195 * hSc, 0.046, 0.045), M.visorRed);
      visorGlow.position.set(0, 0.118, 0.135 * hSc); helmetGroup.add(visorGlow);
      const mask = new THREE.Mesh(new THREE.BoxGeometry(0.15 * hSc, 0.072, 0.08), M.carbon);
      mask.position.set(0, 0.052, 0.104 * hSc); helmetGroup.add(mask);
    } else if (isSniper) {
      // Phantom Recon Ghillie Sniper Hood + Dual Thermal Glowing Optics!
      const hood = regHit(new THREE.Mesh(new THREE.SphereGeometry(0.156 * hSc, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.65), M.ghillie), 'head');
      hood.position.set(0, 0.128, -0.010); helmetGroup.add(hood);
      [-0.046 * hSc, 0.046 * hSc].forEach(gx => {
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.085, 10), M.pad);
        tube.rotation.x = Math.PI * 0.5; tube.position.set(gx, 0.122, 0.128 * hSc); helmetGroup.add(tube);
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.015, 10), M.visorRed);
        lens.rotation.x = Math.PI * 0.5; lens.position.set(gx, 0.122, 0.170 * hSc); helmetGroup.add(lens);
      });
    } else {
      // Spec-Ops Ops-Core FAST Helmet + Panoramic Quad-Tube NVG Goggles + Comtac Ear-Pro + Half-Mask!
      const hlm = regHit(new THREE.Mesh(new THREE.SphereGeometry(0.150 * hSc, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), M.carbon), 'head');
      hlm.position.set(0, 0.128, -0.008); helmetGroup.add(hlm);
      // Comtac Ear-Pro Headsets
      [-0.142 * hSc, 0.142 * hSc].forEach(ex => {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.036, 10), M.pad);
        cup.rotation.z = Math.PI * 0.5; cup.position.set(ex, 0.105, -0.005); helmetGroup.add(cup);
      });
      // Quad-Tube Panoramic Night-Vision Goggles (Glowing Cyan for Player, Crimson for Enemies!)
      const nvgMount = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.055), M.pad);
      nvgMount.position.set(0, 0.176, 0.128 * hSc); helmetGroup.add(nvgMount);
      const lensMat = (finalRole === 'player') ? M.visorCyan : M.visorRed;
      [-0.068, -0.024, 0.024, 0.068].forEach(nx => {
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.072, 8), M.gunMetal);
        tube.rotation.x = Math.PI * 0.5; tube.position.set(nx, 0.152, 0.148 * hSc); helmetGroup.add(tube);
        const lns = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 8), lensMat);
        lns.rotation.x = Math.PI * 0.5; lns.position.set(nx, 0.152, 0.184 * hSc); helmetGroup.add(lns);
      });
      // Ballistic Half-Face Mandible Respirator Mask
      if (finalRole !== 'player') {
        const mask = new THREE.Mesh(new THREE.BoxGeometry(0.14 * hSc, 0.068, 0.08), M.pad);
        mask.position.set(0, 0.055, 0.102 * hSc); helmetGroup.add(mask);
      }
    }

    // 4) SCULPTED ARTICULATED ARMS WITH LAYERED PAULDRONS, ELBOW GUARDS & TACTICAL GLOVES
    function buildArm(side) {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.275 * bodyScale, 0.32, 0);
      chest.add(shoulder);
      // Heavy Layered Ballistic Shoulder Pauldron!
      const pauldron = regHit(new THREE.Mesh(
        new THREE.BoxGeometry(0.12 * bodyScale, isHeavy ? 0.22 : 0.15, 0.16 * bodyScale),
        isHeavy ? M.heavyPlate : (isSniper ? M.ghillie : M.carbon)
      ), 'arm');
      pauldron.position.set(side * 0.03, -0.02, 0);
      pauldron.rotation.z = -side * 0.22;
      shoulder.add(pauldron);

      const upperArm = regHit(new THREE.Mesh(new THREE.CylinderGeometry(0.074 * bodyScale, 0.064 * bodyScale, 0.29, 10), M.uniform), 'arm');
      upperArm.position.y = -0.145; shoulder.add(upperArm);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.29, 0);
      shoulder.add(elbow);
      const elbowGuard = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.10, 0.095), M.carbon);
      elbowGuard.position.set(0, 0, -0.025); elbow.add(elbowGuard);
      const forearm = regHit(new THREE.Mesh(new THREE.CylinderGeometry(0.060 * bodyScale, 0.048 * bodyScale, 0.27, 10), isHeavy ? M.heavyPlate : M.uniform), 'arm');
      forearm.position.y = -0.135; elbow.add(forearm);

      const wrist = new THREE.Group();
      wrist.position.set(0, -0.27, 0);
      elbow.add(wrist);
      const hand = regHit(new THREE.Mesh(new THREE.BoxGeometry(0.070, 0.098, 0.090), M.glove), 'arm');
      hand.position.y = -0.045; wrist.add(hand);
      return { shoulder, elbow, wrist, hand };
    }
    const armL = buildArm(-1);
    const armR = buildArm(1);

    const weaponSocket = new THREE.Group();
    weaponSocket.position.set(-0.04, -0.04, 0.14);
    armR.wrist.add(weaponSocket);

    let flashMesh = null;
    let laserBeam = null;
    if (finalRole !== 'player' && finalRole !== 'rival') {
      const wp = buildDetailedNpcWeapon(finalRole, M);
      weaponSocket.add(wp.group);
      flashMesh = wp.flashMesh;
      laserBeam = wp.laserBeam;
    }

    // 5) SCULPTED TACTICAL LEGS WITH DROP-LEG HOLSTER, HARD-SHELL KNEE GUARDS & MULTI-PIECE COMBAT BOOTS!
    function buildLeg(side) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.128 * bodyScale, -0.06, 0);
      hips.add(hip);
      const thigh = regHit(new THREE.Mesh(new THREE.CylinderGeometry(0.106 * bodyScale, 0.086 * bodyScale, 0.45, 10), M.uniform), 'leg');
      thigh.position.y = -0.225; hip.add(thigh);
      // Drop-Leg Tactical Pistol Holster (Right) & Cargo Mag Rig (Left)
      const thighStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.104 * bodyScale, 0.096 * bodyScale, 0.055, 10), M.pad);
      thighStrap.position.y = -0.18; hip.add(thighStrap);
      const holster = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.17, 0.11), M.carbon);
      holster.position.set(side * 0.105 * bodyScale, -0.19, 0.01); hip.add(holster);

      const knee = new THREE.Group();
      knee.position.set(0, -0.45, 0);
      hip.add(knee);
      const kneeGuard = regHit(new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.135, 0.085), isHeavy ? M.goldArmor : M.carbon), 'leg');
      kneeGuard.position.set(0, 0, 0.055); knee.add(kneeGuard);
      const shin = regHit(new THREE.Mesh(new THREE.CylinderGeometry(0.082 * bodyScale, 0.062 * bodyScale, 0.42, 10), isHeavy ? M.heavyPlate : M.uniform), 'leg');
      shin.position.y = -0.21; knee.add(shin);

      const ankle = new THREE.Group();
      ankle.position.set(0, -0.42, 0);
      knee.add(ankle);
      // Multi-Piece Sculpted Tactical Combat Boot (Ankle Cuff + Upper + Reinforced Toe Cap + Lug Sole!)
      const bootCuff = regHit(new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.072, 0.12, 8), M.boot), 'leg');
      bootCuff.position.set(0, 0.02, 0); ankle.add(bootCuff);
      const bootUpper = regHit(new THREE.Mesh(new THREE.BoxGeometry(0.122, 0.082, 0.25), M.boot), 'leg');
      bootUpper.position.set(0, -0.036, 0.055); ankle.add(bootUpper);
      const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.064, 8, 6), M.carbon);
      toeCap.scale.set(0.95, 0.62, 1.0); toeCap.position.set(0, -0.042, 0.165); ankle.add(toeCap);
      const lugSole = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.032, 0.28), M.bootSole);
      lugSole.position.set(0, -0.082, 0.062); ankle.add(lugSole);
      return { hip, knee, ankle };
    }
    const legL = buildLeg(-1);
    const legR = buildLeg(1);

    return {
      root, hips, spine, chest, neck, head, helmetGroup,
      armL, armR, legL, legR,
      weaponSocket, flashMesh, laserBeam,
      bodyMesh: torsoMesh,
      headMesh: headHit,
      hitParts,
      torsoMat: M.vest,
      role: finalRole
    };
  }

  // FULL 8-POSE PROCEDURAL SKELETAL ANIMATION + REAL-TIME HIT-FLINCH / STAGGER ENGINE!
  function animateHumanRig(rig, phase, opts = {}) {
    const {
      speed = 0, crouch = false, slide = false, airborne = false,
      aim = false, reload = false, aimPitch = 0, recoil = 0,
      flinch = 0, flinchSide = 0, headFlinch = 0
    } = opts;

    const pose = opts.pose || (
      slide ? 'slide' :
      airborne ? 'airborne' :
      crouch ? 'crouch' :
      (speed > 10.5 ? 'run' : (speed > 0.35 ? 'walk' : (aim ? 'aim' : 'idle')))
    );

    const stride = Math.sin(phase);
    const strideOpp = Math.sin(phase + Math.PI);
    const rec = recoil * 1.45;
    const fl = Math.max(0, Math.min(1, flinch));
    const hfl = Math.max(0, Math.min(1, headFlinch));

    rig.hips.rotation.set(0, 0, 0);
    rig.spine.rotation.set(0, 0, 0);
    rig.chest.rotation.set(0, 0, 0);
    rig.head.rotation.set(0, 0, 0);

    if (pose === 'slide') {
      rig.hips.position.y = 0.28;
      rig.hips.rotation.x = -0.82;
      rig.spine.rotation.x = 0.22;
      rig.chest.rotation.x = 0.45 - aimPitch * 0.4;
      rig.head.rotation.x = 0.35 - aimPitch * 0.45;
      rig.legR.hip.rotation.set(-0.55, 0, 0.08); rig.legR.knee.rotation.set(0.14, 0, 0); rig.legR.ankle.rotation.set(-0.45, 0, 0);
      rig.legL.hip.rotation.set(-0.10, 0, -0.22); rig.legL.knee.rotation.set(2.15, 0, 0); rig.legL.ankle.rotation.set(-0.30, 0, 0);
    } else if (pose === 'airborne') {
      rig.hips.position.y = 0.98;
      rig.spine.rotation.x = 0.14;
      rig.chest.rotation.x = -aimPitch * 0.45 - rec * 0.6;
      rig.head.rotation.x = -aimPitch * 0.55;
      rig.legL.hip.rotation.set(-0.62, 0, 0); rig.legL.knee.rotation.set(1.08, 0, 0); rig.legL.ankle.rotation.set(-0.28, 0, 0);
      rig.legR.hip.rotation.set( 0.28, 0, 0); rig.legR.knee.rotation.set(0.62, 0, 0); rig.legR.ankle.rotation.set(-0.20, 0, 0);
    } else if (pose === 'crouch') {
      const mv = Math.min(1, speed / 4.5);
      rig.hips.position.y = 0.60 + Math.abs(Math.cos(phase)) * 0.025 * mv;
      rig.spine.rotation.x = 0.34;
      rig.chest.rotation.x = -0.10 - aimPitch * 0.45 - rec * 0.7;
      rig.head.rotation.x = -0.18 - aimPitch * 0.55;
      rig.legL.hip.rotation.set(-1.05 + stride * 0.35 * mv, 0, 0); rig.legL.knee.rotation.set(1.58 - stride * 0.22 * mv, 0, 0); rig.legL.ankle.rotation.set(-0.48, 0, 0);
      rig.legR.hip.rotation.set(-1.05 + strideOpp * 0.35 * mv, 0, 0); rig.legR.knee.rotation.set(1.58 - strideOpp * 0.22 * mv, 0, 0); rig.legR.ankle.rotation.set(-0.48, 0, 0);
    } else if (pose === 'run') {
      rig.hips.position.y = 0.90 + Math.abs(Math.cos(phase)) * 0.068;
      rig.spine.rotation.x = 0.32;
      rig.spine.rotation.y = Math.cos(phase) * 0.16;
      rig.chest.rotation.x = -0.12 - aimPitch * 0.35 - rec * 0.6;
      rig.head.rotation.x = -0.18 - aimPitch * 0.45;
      rig.legL.hip.rotation.set(stride * 0.96, 0, 0); rig.legL.knee.rotation.set(Math.max(0.08, stride < 0 ? -stride * 1.48 : stride * 0.35), 0, 0); rig.legL.ankle.rotation.set(-stride * 0.38, 0, 0);
      rig.legR.hip.rotation.set(strideOpp * 0.96, 0, 0); rig.legR.knee.rotation.set(Math.max(0.08, strideOpp < 0 ? -strideOpp * 1.48 : strideOpp * 0.35), 0, 0); rig.legR.ankle.rotation.set(-strideOpp * 0.38, 0, 0);
    } else if (pose === 'walk') {
      const mv = Math.min(1, speed / 7.5);
      rig.hips.position.y = 0.93 + Math.abs(Math.cos(phase)) * 0.032 * mv;
      rig.spine.rotation.x = 0.10;
      rig.spine.rotation.y = Math.cos(phase) * 0.07 * mv;
      rig.chest.rotation.x = -aimPitch * 0.45 - rec * 0.7;
      rig.head.rotation.x = -aimPitch * 0.55;
      rig.legL.hip.rotation.set(stride * 0.52 * mv, 0, 0); rig.legL.knee.rotation.set(Math.max(0.05, (stride < 0 ? -stride * 0.85 : stride * 0.16) * mv), 0, 0); rig.legL.ankle.rotation.set(-stride * 0.20 * mv, 0, 0);
      rig.legR.hip.rotation.set(strideOpp * 0.52 * mv, 0, 0); rig.legR.knee.rotation.set(Math.max(0.05, (strideOpp < 0 ? -strideOpp * 0.85 : strideOpp * 0.16) * mv), 0, 0); rig.legR.ankle.rotation.set(-strideOpp * 0.20 * mv, 0, 0);
    } else if (pose === 'aim') {
      rig.hips.position.y = 0.90;
      rig.hips.rotation.y = -0.22;
      rig.spine.rotation.x = 0.14;
      rig.spine.rotation.y = 0.22;
      rig.chest.rotation.x = -aimPitch * 0.45 - rec * 0.9;
      rig.head.rotation.set(-aimPitch * 0.52, -0.06, -0.14);
      rig.legL.hip.rotation.set(-0.24, 0.12, -0.06); rig.legL.knee.rotation.set(0.32, 0, 0); rig.legL.ankle.rotation.set(-0.08, 0, 0);
      rig.legR.hip.rotation.set( 0.18, -0.15, 0.06); rig.legR.knee.rotation.set(0.24, 0, 0); rig.legR.ankle.rotation.set(-0.10, 0, 0);
    } else {
      const breath = Math.sin(phase * 1.4) * 0.014;
      rig.hips.position.y = 0.94 + breath * 0.4;
      rig.spine.rotation.x = 0.05 + breath;
      rig.chest.rotation.x = -aimPitch * 0.42 - rec * 0.7;
      rig.head.rotation.x = -aimPitch * 0.50;
      rig.legL.hip.rotation.set(-0.08, 0, -0.05); rig.legL.knee.rotation.set(0.12, 0, 0); rig.legL.ankle.rotation.set(-0.04, 0, 0);
      rig.legR.hip.rotation.set( 0.08, 0,  0.05); rig.legR.knee.rotation.set(0.10, 0, 0); rig.legR.ankle.rotation.set(-0.04, 0, 0);
    }

    // VISCERAL BULLET HIT-FLINCH / STAGGER OVERLAY (Snaps chest & head violently backward/sideways on impact!)
    if (fl > 0.005 || hfl > 0.005) {
      rig.spine.rotation.x -= fl * 0.42;
      rig.spine.rotation.y += fl * flinchSide * 0.36;
      rig.chest.rotation.x -= fl * 0.35;
      rig.chest.rotation.z += fl * flinchSide * 0.24;
      rig.head.rotation.x -= (fl * 0.45 + hfl * 0.72);
      rig.head.rotation.z += (fl + hfl) * flinchSide * 0.32;
    }

    if (reload) {
      const rp = Math.sin(phase * 3.5);
      rig.armR.shoulder.rotation.set(-1.15 - aimPitch * 0.2, -0.25, 0.28);
      rig.armR.elbow.rotation.set(-0.72, 0.15, 0);
      rig.armR.wrist.rotation.set(0.45, 0, -0.35);
      rig.armL.shoulder.rotation.set(-0.55 - rp * 0.65, 0.65, -0.18);
      rig.armL.elbow.rotation.set(-1.15 - rp * 0.45, -0.25, 0);
      rig.armL.wrist.rotation.set(0.35, 0, 0);
    } else if (aim || pose === 'aim') {
      rig.armR.shoulder.rotation.set(-1.46 - aimPitch * 0.35 - rec - fl * 0.32, -0.26, 0.14);
      rig.armR.elbow.rotation.set(-0.74, 0.18, 0);
      rig.armR.wrist.rotation.set(0.68, 0, 0);
      rig.armL.shoulder.rotation.set(-1.38 - aimPitch * 0.35 - rec * 0.8 - fl * 0.30, 0.64, -0.18);
      rig.armL.elbow.rotation.set(-0.98, -0.24, 0);
      rig.armL.wrist.rotation.set(0.42, 0, 0);
    } else if (pose === 'run') {
      const sw = Math.sin(phase) * 0.18;
      rig.armR.shoulder.rotation.set(-0.92 + sw, -0.42, 0.12);
      rig.armR.elbow.rotation.set(-1.05, 0.25, 0);
      rig.armR.wrist.rotation.set(0.45, 0, 0);
      rig.armL.shoulder.rotation.set(-0.88 - sw, 0.72, -0.12);
      rig.armL.elbow.rotation.set(-1.12, -0.25, 0);
      rig.armL.wrist.rotation.set(0.35, 0, 0);
    } else {
      rig.armR.shoulder.rotation.set(-1.26 - aimPitch * 0.35 - rec - fl * 0.35, -0.18, 0.08);
      rig.armR.elbow.rotation.set(-0.58, 0.15, 0);
      rig.armR.wrist.rotation.set(0.55, 0, 0);
      rig.armL.shoulder.rotation.set(-1.18 - aimPitch * 0.35 - rec * 0.8 - fl * 0.35, 0.58, -0.15);
      rig.armL.elbow.rotation.set(-0.88, -0.22, 0);
      rig.armL.wrist.rotation.set(0.35, 0, 0);
    }
  }

  window.ApexHumanRig = {
    createHumanRig,
    animateHumanRig
  };
})();
