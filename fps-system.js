/* =========================================================================
   APEX CIRCUIT 3D — AAA TACTICAL FPS COMBAT ENGINE (v10.0)
   - Articulated Left-Hand Reload Choreography (Zero Ghost Reload!)
   - 6 Tactical Enemy AI Bots (Cover LOS, Red-Tracer Fire, Headshots, Roadkill!)
   - Player HP (100) / Armor (50) + Damage Vignette + Finite Reserve Ammo & Supplies
   - Wall-Aligned Bullet Holes, Bouncing Shell Casings w/ Clink SFX
   - Wet-Puddle & Dry-Asphalt Footsteps + Multi-Layer Volumetric Explosions
   - 5 Signature Weapons (Pistol Default + Low-Probability Map Drops)
   ========================================================================= */
(() => {
  'use strict';

  function createFPSSystem(deps) {
    const {
      scene,
      camera,
      weaponsHD,
      arenaSystem,
      physicsWorld,
      getCarObject,
      getWorldRaycastTargets,
      getAudioCtx,
      isSoundOn,
      getPoints,
      onSpendPoints,
      onAwardPoints,
      onPlayerFired,
      onHitRival,
      onPlayerDeath,
      showToast,
      getEnemyQuality
    } = deps;

    let combatDirector = null;
    function setDirector(dir) { combatDirector = dir; }
    const sfx = window.ApexSoundFX ? window.ApexSoundFX.createSoundEngine(getAudioCtx, isSoundOn) : null;

    /* -----------------------------------------------------------------------
       0. EXACT WORLD-SPACE WET TARMAC PUDDLE DETECTOR (MIRRORS shaders-fx.js!)
       ----------------------------------------------------------------------- */
    function fract(v) { return v - Math.floor(v); }
    function rHash(px, pz) {
      let x = fract(px * 127.1), y = fract(pz * 311.7);
      const d = x * (x + 34.5) + y * (y + 34.5);
      x += d; y += d;
      return fract(x * y);
    }
    function rNoise(px, pz) {
      const ix = Math.floor(px), iz = Math.floor(pz);
      let fx = px - ix, fz = pz - iz;
      fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz);
      const a = rHash(ix, iz), b = rHash(ix + 1, iz), c = rHash(ix, iz + 1), d = rHash(ix + 1, iz + 1);
      return (a + (b - a) * fx) + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fz;
    }
    function smoothstep(e0, e1, x) {
      const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
      return t * t * (3 - 2 * t);
    }
    function getRoadPuddleWetness(x, z) {
      if (arenaSystem && arenaSystem.isStage) return 0; // 실내에는 물웅덩이가 없다
      const n = rNoise(x * 0.025, z * 0.025) * 0.65 + rNoise(x * 0.09, z * 0.09) * 0.35;
      return smoothstep(0.52, 0.76, n);
    }
    function isWaterImpactAt(pt, hitObj) {
      if (hitObj && hitObj.userData && hitObj.userData.surfaceMat === 'tarmac' && pt.y <= 0.35) {
        const wet = getRoadPuddleWetness(pt.x, pt.z);
        if (wet > 0.14) return { isWater: true, wetness: wet };
      }
      return { isWater: false, wetness: 0 };
    }

    /* -----------------------------------------------------------------------
       1. FPS STATE, FINITE RESERVE AMMO & PLAYER HP / ARMOR
       ----------------------------------------------------------------------- */
    const initMags = weaponsHD.WEAPON_CATALOG.map(w => w.magSize);
    const initReserves = weaponsHD.WEAPON_CATALOG.map(w => w.startReserve || w.magSize * 4);

    const fps = {
      active: false,
      armoryOpen: false,
      paused: false,
      pointerLocked: false,
      mouseSens: (typeof localStorage !== 'undefined' && parseFloat(localStorage.getItem('apex_sens'))) || 1.0,
      baseFov: (typeof localStorage !== 'undefined' && parseInt(localStorage.getItem('apex_fov'), 10)) || 68,
      shotsFired: 0,
      shotsHit: 0,
      deathCineTimer: 0,
      victoryCineTimer: 0,
      deployDrawTimer: 0,
      lrfAcc: 0,
      pos: new THREE.Vector3(0, 1.72, 10),
      velY: 0,
      onGround: true,
      crouch: false,
      eyeHeight: 1.72,
      yaw: 0,
      pitch: 0,
      bobTime: 0,
      lastStepPhase: 0,
      swayX: 0,
      swayY: 0,
      camShake: 0,
      camRoll: 0,
      crosshairBloom: 0,
      killFlash: 0,
      impactFX: 0,
      killPulseFX: 0,
      // 2nd-Order Spring-Damper Mechanical Recoil Engine (Works crisply in BOTH Hipfire & ADS!)
      vmSpring: { z: 0, zV: 0, pitch: 0, pitchV: 0, roll: 0, rollV: 0, camP: 0, camPV: 0 },

      // Combat vitals & Survival Medkits ([H] to Heal!)
      hp: 100,
      maxHp: 100,
      armor: 50,
      maxArmor: 50,
      medkits: 2,
      healCooldown: 0,
      thirdPerson: false,
      playerStride: 0,
      curPose: 'idle',
      pvpDuelMode: false,
      mpActive: false,
      heartbeatAcc: 0,
      zoneOutside: false,
      lastDamageTime: -10,
      damageFlash: 0,
      kills: 0,
      critChance: 0, critMult: 1.8, // 스테이지 모드의 레벨로만 오른다 (stage-run.js)

      // v12.0 Stylish Action: Bullet-Time, Hit-Stop, Dash, Power Slide & Double/Triple Jump!
      bulletTimeActive: false,
      btEnergy: 100,
      maxBtEnergy: 100,
      autoBtTimer: 0,
      hitStopTimer: 0,
      dashCharges: 2,
      maxDashCharges: 2,
      dashRecharge: 0,
      dashTimer: 0,
      dashDirX: 0,
      dashDirZ: 0,
      dashInvuln: 0,
      slideTimer: 0,
      slideDirX: 0,
      slideDirZ: 0,
      airJumpsLeft: 1,
      maxAirJumps: 1,
      jumpPadCd: 0,
      ejectVelX: 0,
      ejectVelZ: 0,
      fovKick: 0,

      // Shared Gunsmith Parts Inventory + Per-Weapon 5-Slot Mounts (muzzle, optic, underbarrel, stock, mag)!
      ownedParts: new Set(),
      equippedAttachments: weaponsHD.WEAPON_CATALOG.map(() => ({ muzzle: null, optic: null, underbarrel: null, stock: null, mag: null })),
      shopTab: 'weapons',
      gunsmithWeaponId: 0,

      // v18.0 2 Tactical Utilities (Frag + Recon) + Knife Melee + Recon Scan + Directional Damage + Kill Streak!
      utilities: { frag: 2, recon: 2 },
      reconTimer: 0,
      flashBlind: 0,
      knifeTimer: 0,
      knifeCd: 0,
      meleeOut: false, knifeDir: 1, // 휠로 나이프를 꺼내 든 상태. weaponIdx 는 마지막으로 든 총을 그대로 가리킨다
      dirDmgTimer: 0,
      dirDmgAngle: 0,
      killStreakCount: 0,
      killStreakTimer: 0,
      breachCleared: 0,

      // 5 Signature Weapons + 3 Shared Ammo Pools (light = Pistol+AR, shell = Shotgun, heavy = Sniper+RPG!)
      weaponIdx: 0,
      ownedWeapons: new Set([0]),
      quickSlots: [0, 1, 2, 3, 4],
      mags: initMags.slice(),
      ammoPools: { light: 60, shell: 16, heavy: 8 },
      ammo: initMags[0],
      reloading: false,
      reloadTimer: 0,
      reloadStageFired: 0,
      pumpCycleTimer: 0,
      fireCooldown: 0,
      mouseDown: false,
      ads: false,
      adsBlend: 0,
      recoilKick: 0,
      recoilPitch: 0,
      flashTimer: 0,

      // Mobile virtual input
      touchMoveX: 0,
      touchMoveZ: 0,
      touchRun: false,  // 이동 스틱을 끝까지 밀었다
      touchFire: false, // 발사 버튼을 누르고 있다. 단발 총도 이어서 쏜다

      combo: 0,
      comboTimer: 0,
      sessionHits: 0,
      sessionScore: 0
    };

    const vmPivot = new THREE.Group();
    vmPivot.visible = false;
    camera.add(vmPivot);

    // Full Articulated Multi-Joint 3rd-Person Player Character Rig (Toggled via [P]!)
    const legacyPlayerRig = window.ApexHumanRig ? window.ApexHumanRig.createHumanRig({ isPlayer: true }) : null;
    let playerRig = legacyPlayerRig; const heroRigs = {}; // 캐릭터 모델을 받으면 바꿔 끼운다 (selectHero)
    let player3pWeaponMesh = null;
    if (playerRig) {
      playerRig.root.visible = false;
      scene.add(playerRig.root);
    }
    function syncPlayer3pWeapon(wId) {
      if (!playerRig) return;
      if (player3pWeaponMesh) { playerRig.weaponSocket.remove(player3pWeaponMesh); player3pWeaponMesh = null; }
      const wm = weaponsHD.createPickupMesh(wId);
      wm.rotation.y = Math.PI; // Align muzzle (-Z) with character forward (+Z)
      wm.scale.setScalar(1.05);
      playerRig.weaponSocket.add(wm);
      player3pWeaponMesh = wm;
    }

    // Real-Time Multiplayer Rival Human Operator (Full Joint Rig + Face + Weapon + PvP Hitboxes!)
    const mpRival = {
      active: false, alive: true, rig: null, weaponMesh: null, weaponIdx: -1,
      pos: new THREE.Vector3(0, 0, -28), targetPos: new THREE.Vector3(0, 0, -28),
      yaw: 0, targetYaw: 0, pitch: 0, pose: 'idle', stride: 0, hp: 100, hitFlash: 0,
      hitMeshes: []
    };

    function setMultiplayerMode({ active = false, mode = 'pve', spawnX = 0, spawnZ = 18 } = {}) {
      fps.mpActive = !!active;
      fps.pvpDuelMode = active && mode === 'duel';
      // Hide/show NPC bots cleanly (PvP Duel = pure 1v1 human vs human; PvE = both players vs bots & boss!)
      enemyGroup.visible = !fps.pvpDuelMode;

      if (active) {
        if (!mpRival.rig && window.ApexHumanRig) {
          mpRival.rig = window.ApexHumanRig.createHumanRig({ role: 'rival' });
          // Exact Per-Bone Anatomical PvP Hitboxes (Head/Helmet/Chest/Abdomen/Arms/Legs!)
          mpRival.hitMeshes = [];
          const parts = mpRival.rig.hitParts || [mpRival.rig.headMesh, mpRival.rig.bodyMesh];
          parts.forEach(m => {
            m.userData.rivalRef = mpRival;
            mpRival.hitMeshes.push(m);
          });
          scene.add(mpRival.rig.root);
        }
        mpRival.active = true;
        mpRival.alive = true;
        mpRival.hp = 100;
        if (mpRival.rig) mpRival.rig.root.visible = true;
        syncRivalWeapon(0);
        fps.pos.set(spawnX, 1.72, spawnZ);
        fps.yaw = spawnZ > 0 ? 0 : Math.PI;
      } else {
        mpRival.active = false;
        if (mpRival.rig) mpRival.rig.root.visible = false;
      }
    }

    function syncRivalWeapon(wId) {
      if (!mpRival.rig || mpRival.weaponIdx === wId) return;
      mpRival.weaponIdx = wId;
      if (mpRival.weaponMesh) { mpRival.rig.weaponSocket.remove(mpRival.weaponMesh); mpRival.weaponMesh = null; }
      const wm = weaponsHD.createPickupMesh(wId);
      wm.rotation.y = Math.PI; wm.scale.setScalar(1.05);
      mpRival.rig.weaponSocket.add(wm);
      mpRival.weaponMesh = wm;
    }

    function updateRivalNetState(st) {
      if (!mpRival.active || !st) return;
      mpRival.targetPos.set(Number(st.x) || 0, Number(st.y) || 0, Number(st.z) || 0);
      mpRival.targetYaw = Number(st.yaw) || 0;
      mpRival.pitch = Number(st.pitch) || 0;
      mpRival.pose = st.pose || 'idle';
      mpRival.hp = Number(st.hp) ?? 100;
      mpRival.alive = st.alive !== false;
      if (typeof st.weaponIdx === 'number') syncRivalWeapon(st.weaponIdx);
      if (mpRival.rig) mpRival.rig.root.visible = mpRival.alive;
    }

    function spawnRivalShot(origin, dir, sfxType = 'ar') {
      const o = new THREE.Vector3(origin.x, origin.y, origin.z);
      const d = new THREE.Vector3(dir.x, dir.y, dir.z).normalize();
      const bGrp = new THREE.Group();
      bGrp.add(new THREE.Mesh(bulletGeo, enemyBulletMat));
      const tl = new THREE.Mesh(trailGeo, enemyTrailMat); tl.position.z = -0.78; bGrp.add(tl);
      bGrp.position.copy(o); bGrp.lookAt(o.clone().add(d));
      scene.add(bGrp);
      enemyBullets.push({ mesh: bGrp, pos: o, vel: d.multiplyScalar(320), life: 0.9, visualOnly: true });
      const dist = o.distanceTo(fps.pos);
      playWeaponSfx(sfxType, Math.max(0.15, 0.85 - dist / 140), false, o);
    }

    function getPlayerNetState() {
      return {
        x: Math.round(fps.pos.x * 100) / 100,
        y: Math.round((fps.pos.y - fps.eyeHeight) * 100) / 100,
        z: Math.round(fps.pos.z * 100) / 100,
        yaw: Math.round((fps.yaw + Math.PI) * 1000) / 1000,
        pitch: Math.round(fps.pitch * 1000) / 1000,
        pose: fps.curPose,
        weaponIdx: fps.weaponIdx,
        hp: Math.ceil(fps.hp),
        armor: Math.ceil(fps.armor),
        kills: fps.kills,
        alive: fps.hp > 0
      };
    }

    const vmSway = new THREE.Group();
    vmPivot.add(vmSway);

    const vmFillLight = new THREE.PointLight(0xfff4e0, 0.85, 3.0);
    vmFillLight.position.set(0.35, 0.42, 0.28);
    vmPivot.add(vmFillLight);

    const muzzleLight = new THREE.PointLight(0xffaa44, 0, 16);
    muzzleLight.position.set(0.18, -0.06, -0.9);
    vmPivot.add(muzzleLight);

    const blastLight = new THREE.PointLight(0xff8c2b, 0, 48);
    scene.add(blastLight);
    let blastLightTimer = 0;

    let currentVM = null;
    const knifeVM = weaponsHD.createKnifeModel(); knifeVM.visible = false;

    function resetVMAnimParts(vm) {
      if (!vm || !vm.anim) return;
      const a = vm.anim;
      if (a.slide) a.slide.position.set(0, 0, 0);
      if (a.bolt && a.bolt !== a.slide && a.bolt.userData.baseZ !== undefined) a.bolt.position.z = a.bolt.userData.baseZ;
      if (a.magPivot) {
        if (a.magPivot.userData.basePos) a.magPivot.position.copy(a.magPivot.userData.basePos);
        a.magPivot.rotation.set(0, 0, 0);
        a.magPivot.visible = true;
      }
      if (a.leftHand && a.leftHand.userData.basePos) {
        a.leftHand.position.copy(a.leftHand.userData.basePos);
        a.leftHand.rotation.copy(a.leftHand.userData.baseRot);
      }
      if (a.pump) a.pump.position.z = -0.36;
      if (a.warhead) {
        a.warhead.position.set(0, 0.045, -0.66);
        a.warhead.visible = fps.mags[fps.weaponIdx] > 0;
      }
    }

    function equipWeapon(idx, silent = false) {
      const count = weaponsHD.COUNT;
      const safeId = ((idx % count) + count) % count;
      if (!fps.ownedWeapons.has(safeId)) {
        if (!silent && showToast) {
          const w = weaponsHD.WEAPON_CATALOG[safeId];
          showToast(`[${w.num}] ${w.name} 미보유 — [B] 무기고에서 ${(w.price || 0).toLocaleString()}P로 구매하세요!`);
        }
        return false;
      }
      fps.meleeOut = false; knifeVM.visible = false;
      fps.weaponIdx = safeId;
      const model = weaponsHD.getWeaponModel(fps.weaponIdx);
      if (currentVM && currentVM.group.parent === vmSway) vmSway.remove(currentVM.group);
      currentVM = model;
      if (currentVM.anim.magPivot && !currentVM.anim.magPivot.userData.basePos) {
        currentVM.anim.magPivot.userData.basePos = currentVM.anim.magPivot.position.clone();
      }
      if (currentVM.anim.bolt && currentVM.anim.bolt.userData.baseZ === undefined) {
        currentVM.anim.bolt.userData.baseZ = currentVM.anim.bolt.position.z;
      }
      if (currentVM.anim.leftHand && !currentVM.anim.leftHand.userData.basePos) {
        currentVM.anim.leftHand.userData.basePos = currentVM.anim.leftHand.position.clone();
        currentVM.anim.leftHand.userData.baseRot = currentVM.anim.leftHand.rotation.clone();
      }

      fps.gunThrown = false; currentVM.group.visible = true;
      currentVM.group.position.set(0, 0, 0);
      currentVM.group.rotation.set(0, 0, 0);
      vmSway.add(currentVM.group);

      fps.ammo = fps.mags[safeId];
      fps.reloading = false;
      fps.reloadTimer = 0;
      fps.pumpCycleTimer = 0;
      fps.fireCooldown = 0.14;
      fps.recoilKick = 0.085;
      resetVMAnimParts(currentVM);
      if (weaponsHD.applyAttachmentsToModel) {
        weaponsHD.applyAttachmentsToModel(currentVM, fps.equippedAttachments[safeId]);
      }
      fps.gunsmithWeaponId = safeId;
      syncPlayer3pWeapon(safeId);
      if (!silent && sfx) sfx.playEquipSfx();

      updateFPSHud();
      return true;
    }

    function cycleOwnedWeapon(dir) {
      if (fps.dual) return;
      // 총들 다음 칸이 나이프다: 총 1 → 총 2 → 나이프 → 총 1
      const guns = stage.active ? stage.S.bag.map((_, i) => i) : Array.from(fps.ownedWeapons).sort((a, b) => a - b);
      const cur = fps.meleeOut ? guns.length : guns.indexOf(stage.active ? stage.S.cur : fps.weaponIdx), n = guns.length + 1, next = (cur + dir + n) % n;
      if (next === guns.length) drawKnife(); else if (stage.active) stage.select(guns[next]); else equipWeapon(guns[next], false);
    }
    function drawKnife() {
      if (!currentVM || fps.meleeOut) return false;
      fps.meleeOut = true; fps.ads = false; fps.gunThrown = false; fps.reloading = false; fps.reloadTimer = 0; fps.pumpCycleTimer = 0; resetVMAnimParts(currentVM);
      currentVM.group.visible = false; if (currentVM.flashGrp) currentVM.flashGrp.visible = false;
      vmSway.add(knifeVM); knifeVM.visible = true; fps.knifeCd = Math.max(fps.knifeCd, 0.16); fps.recoilKick = 0.085;
      if (playerRig) { if (player3pWeaponMesh) playerRig.weaponSocket.remove(player3pWeaponMesh); player3pWeaponMesh = weaponsHD.createKnifeModel(false); player3pWeaponMesh.rotation.y = Math.PI; player3pWeaponMesh.scale.setScalar(1.3); playerRig.weaponSocket.add(player3pWeaponMesh); }
      if (sfx) sfx.playEquipSfx(); updateFPSHud(); return true;
    }
    // 캐릭터를 고르면 3인칭 모델과 1인칭 손을 바꾼다
    function selectHero(id) {
      if (!heroes.select(id)) return;
      weaponsHD.setHandStyle(heroes.hero.hands);
      const next = heroRigs[id] || (heroRigs[id] = window.ApexHeroes.createRig(id)) || legacyPlayerRig;
      if (next === playerRig || !next) return;
      if (playerRig) { if (player3pWeaponMesh) playerRig.weaponSocket.remove(player3pWeaponMesh); scene.remove(playerRig.root); }
      player3pWeaponMesh = null; playerRig = next; playerRig.root.visible = false; scene.add(playerRig.root); syncPlayer3pWeapon(fps.weaponIdx);
    }
    // [F]: 나이프를 꺼내거나 마지막 총으로 돌아간다
    function toggleKnife() { if (fps.dual || !fps.active || fps.armoryOpen || fps.paused) return; if (fps.meleeOut) { if (stage.active) stage.select(stage.S.cur); else equipWeapon(fps.weaponIdx, false); } else drawKnife(); }

    /* -----------------------------------------------------------------------
       2. REALISTIC AUDIO: 4-LAYER GUNSHOT, FOOTSTEPS (DRY/WET), SHELL CLINK!
       ----------------------------------------------------------------------- */
    let cachedNoiseBuf = null;
    function getNoiseBuffer(ctx) {
      if (cachedNoiseBuf && cachedNoiseBuf.sampleRate === ctx.sampleRate) return cachedNoiseBuf;
      const len = Math.floor(ctx.sampleRate * 1.2);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      cachedNoiseBuf = buf;
      return buf;
    }

    function makeDistortionCurve(amount) {
      const n = 256, curve = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const x = (i * 2) / n - 1;
        curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
      }
      return curve;
    }

    // 소리가 난 곳을 듣는 쪽 기준 좌우(-1~1)와 거리로 바꾼다
    const _ear = new THREE.Vector3();
    function heardAt(pos) {
      if (!pos) return null;
      _ear.set(pos.x - camera.position.x, 0, pos.z - camera.position.z); const dist = _ear.length(); if (dist < 0.01) return { pan: 0, dist: 0 };
      const e = camera.matrixWorld.elements, rl = Math.hypot(e[0], e[2]) || 1;
      return { pan: (_ear.x * e[0] + _ear.z * e[2]) / (dist * rl) * Math.min(1, dist / 3) * 0.8, dist };
    }

    function playWeaponSfx(sfxType, gainScale = 1.0, suppressed = false, pos = null) {
      if (sfx) { sfx.playGunshot(sfxType, gainScale, suppressed, heardAt(pos)); return; }
      if (!isSoundOn()) return;
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const nBuf = getNoiseBuffer(ctx);
        const master = ctx.createGain();
        master.gain.setValueAtTime(0.45 * gainScale, t);
        master.connect(ctx.destination);

        const prof = {
          pistol:   { crackHz: 3800, blastHz: 1850, subHz: 125, dur: 0.14, tail: 0.24, drive: 26 },
          ar:       { crackHz: 3600, blastHz: 1650, subHz: 112, dur: 0.16, tail: 0.34, drive: 38 },
          shotgun:  { crackHz: 2400, blastHz: 950,  subHz: 78,  dur: 0.30, tail: 0.52, drive: 56 },
          barrett:  { crackHz: 2200, blastHz: 780,  subHz: 62,  dur: 0.42, tail: 0.72, drive: 72 },
          launcher: { crackHz: 1400, blastHz: 620,  subHz: 58,  dur: 0.46, tail: 0.55, drive: 42 }
        }[sfxType] || { crackHz: 3500, blastHz: 1600, subHz: 110, dur: 0.16, tail: 0.30, drive: 34 };

        const crackSrc = ctx.createBufferSource(); crackSrc.buffer = nBuf;
        const crackFlt = ctx.createBiquadFilter(); crackFlt.type = 'bandpass';
        crackFlt.frequency.setValueAtTime(prof.crackHz, t); crackFlt.Q.value = 1.2;
        const crackGain = ctx.createGain();
        crackGain.gain.setValueAtTime(1.15, t); crackGain.gain.exponentialRampToValueAtTime(0.001, t + 0.028);
        crackSrc.connect(crackFlt); crackFlt.connect(crackGain); crackGain.connect(master);
        crackSrc.start(t, Math.random() * 0.4, 0.04);

        const blastSrc = ctx.createBufferSource(); blastSrc.buffer = nBuf;
        const blastFlt = ctx.createBiquadFilter(); blastFlt.type = 'lowpass';
        blastFlt.frequency.setValueAtTime(prof.blastHz * 1.8, t);
        blastFlt.frequency.exponentialRampToValueAtTime(240, t + prof.dur);
        const shaper = ctx.createWaveShaper(); shaper.curve = makeDistortionCurve(prof.drive);
        const blastGain = ctx.createGain();
        blastGain.gain.setValueAtTime(0.95, t); blastGain.gain.exponentialRampToValueAtTime(0.001, t + prof.dur);
        blastSrc.connect(blastFlt); blastFlt.connect(shaper); shaper.connect(blastGain); blastGain.connect(master);
        blastSrc.start(t, Math.random() * 0.4, prof.dur + 0.05);

        const subOsc = ctx.createOscillator(); subOsc.type = 'triangle';
        subOsc.frequency.setValueAtTime(prof.subHz * 1.5, t);
        subOsc.frequency.exponentialRampToValueAtTime(28, t + Math.min(0.18, prof.dur));
        const subGain = ctx.createGain();
        subGain.gain.setValueAtTime(0.85, t); subGain.gain.exponentialRampToValueAtTime(0.001, t + Math.min(0.20, prof.dur));
        subOsc.connect(subGain); subGain.connect(master);
        subOsc.start(t); subOsc.stop(t + Math.min(0.22, prof.dur));

        if (gainScale > 0.5) {
          [0.065, 0.155].forEach((delay, idx) => {
            const echoSrc = ctx.createBufferSource(); echoSrc.buffer = nBuf;
            const echoFlt = ctx.createBiquadFilter(); echoFlt.type = 'bandpass';
            echoFlt.frequency.setValueAtTime(idx === 0 ? 780 : 480, t + delay); echoFlt.Q.value = 0.9;
            const echoGain = ctx.createGain();
            echoGain.gain.setValueAtTime(idx === 0 ? 0.24 : 0.11, t + delay);
            echoGain.gain.exponentialRampToValueAtTime(0.001, t + delay + prof.tail);
            echoSrc.connect(echoFlt); echoFlt.connect(echoGain); echoGain.connect(master);
            echoSrc.start(t + delay, Math.random() * 0.3, prof.tail + 0.05);
          });
        }
      } catch (e) {}
    }

    function playFootstepSfx(isWet, isLand = false) {
      if (sfx) { sfx.playFootstep(isWet, isLand); return; }
      if (!isSoundOn()) return;
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const src = ctx.createBufferSource(); src.buffer = getNoiseBuffer(ctx);
        const flt = ctx.createBiquadFilter();
        flt.type = 'bandpass';
        flt.frequency.setValueAtTime(isWet ? (isLand ? 1500 : 1950) : (isLand ? 420 : 680), t);
        flt.Q.value = isWet ? 2.4 : 1.1;
        const g = ctx.createGain();
        const dur = isWet ? (isLand ? 0.19 : 0.13) : (isLand ? 0.11 : 0.065);
        g.gain.setValueAtTime((isLand ? 0.24 : 0.11) * (isWet ? 1.3 : 1.0), t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        src.connect(flt); flt.connect(g); g.connect(ctx.destination);
        src.start(t, Math.random() * 0.5, dur + 0.02);
      } catch (e) {}
    }

    function playShellClinkSfx(isShotgun = false) {
      if (sfx) { sfx.playShellClink(isShotgun); return; }
      if (!isSoundOn()) return;
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const osc = ctx.createOscillator(); const g = ctx.createGain();
        osc.type = isShotgun ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(isShotgun ? 840 : 4100 + Math.random() * 900, t);
        osc.frequency.exponentialRampToValueAtTime(isShotgun ? 420 : 2800, t + 0.045);
        g.gain.setValueAtTime(0.055, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
        osc.connect(g); g.connect(ctx.destination);
        osc.start(t); osc.stop(t + 0.055);
      } catch (e) {}
    }

    function playExplosionSfx(dist, pos = null) {
      if (sfx) { sfx.playExplosion(dist < 60, pos ? heardAt(pos) : { pan: 0, dist }); return; }
      if (!isSoundOn()) return;
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const atten = Math.max(0.18, 1.0 - dist / 160);
        const master = ctx.createGain();
        master.gain.setValueAtTime(0.75 * atten, t); master.connect(ctx.destination);
        const nSrc = ctx.createBufferSource(); nSrc.buffer = getNoiseBuffer(ctx);
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
        lp.frequency.setValueAtTime(920, t); lp.frequency.exponentialRampToValueAtTime(75, t + 1.15);
        const ng = ctx.createGain(); ng.gain.setValueAtTime(1.2, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 1.18);
        nSrc.connect(lp); lp.connect(ng); ng.connect(master); nSrc.start(t, 0, 1.2);
        const osc = ctx.createOscillator(); osc.type = 'sine';
        osc.frequency.setValueAtTime(82, t); osc.frequency.exponentialRampToValueAtTime(18, t + 0.65);
        const og = ctx.createGain(); og.gain.setValueAtTime(1.1, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.70);
        osc.connect(og); og.connect(master); osc.start(t); osc.stop(t + 0.72);
      } catch (e) {}
    }

    function playReloadStageSfx(stage) {
      if (sfx) { sfx.playReloadStage(stage, currentVM ? currentVM.meta.reloadStyle : 'rifle_mag'); return; }
      if (!isSoundOn()) return;
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const osc = ctx.createOscillator(); const g = ctx.createGain();
        if (stage === 1) {
          osc.type = 'triangle'; osc.frequency.setValueAtTime(520, t); osc.frequency.exponentialRampToValueAtTime(240, t + 0.065);
          g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
        } else if (stage === 2) {
          osc.type = 'square'; osc.frequency.setValueAtTime(340, t); osc.frequency.exponentialRampToValueAtTime(780, t + 0.055);
          g.gain.setValueAtTime(0.15, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
        } else {
          osc.type = 'sawtooth'; osc.frequency.setValueAtTime(940, t); osc.frequency.setValueAtTime(1320, t + 0.06);
          g.gain.setValueAtTime(0.15, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
        }
        osc.connect(g); g.connect(ctx.destination); osc.start(t); osc.stop(t + 0.14);
      } catch (e) {}
    }

    function playWaterSplashSfx(big = false) {
      if (sfx) { sfx.playImpact('water'); return; }
      if (!isSoundOn()) return;
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const dur = big ? 0.55 : 0.24;
        const src = ctx.createBufferSource(); src.buffer = getNoiseBuffer(ctx);
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = big ? 1.4 : 2.6;
        bp.frequency.setValueAtTime(big ? 1150 : 1900, t); bp.frequency.exponentialRampToValueAtTime(big ? 380 : 660, t + dur);
        const g = ctx.createGain(); g.gain.setValueAtTime(big ? 0.45 : 0.28, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        src.connect(bp); bp.connect(g); g.connect(ctx.destination); src.start(t, Math.random() * 0.3, dur + 0.04);
      } catch (e) {}
    }

    function playSurfaceImpactSfx(surfaceMat, pos = null) {
      if (sfx) { sfx.playImpact(surfaceMat, heardAt(pos)); return; }
      if (!isSoundOn()) return;
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const osc = ctx.createOscillator(); const g = ctx.createGain();
        if (surfaceMat === 'metal') {
          osc.type = 'triangle'; osc.frequency.setValueAtTime(2400 + Math.random() * 900, t); osc.frequency.exponentialRampToValueAtTime(1100, t + 0.16);
          g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        } else if (surfaceMat === 'wood') {
          osc.type = 'square'; osc.frequency.setValueAtTime(280, t); osc.frequency.exponentialRampToValueAtTime(110, t + 0.07);
          g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
        } else {
          osc.type = 'sine'; osc.frequency.setValueAtTime(190, t); osc.frequency.exponentialRampToValueAtTime(65, t + 0.07);
          g.gain.setValueAtTime(0.14, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
        }
        osc.connect(g); g.connect(ctx.destination); osc.start(t); osc.stop(t + 0.2);
      } catch (e) {}
    }

    function playHitSfx(kind, pos = null) {
      if (sfx) { sfx.playHit(kind === 'bullseye' ? 'kill' : kind, heardAt(pos)); return; }
      if (!isSoundOn()) return;
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const osc = ctx.createOscillator(); const g = ctx.createGain();
        if (kind === 'bullseye' || kind === 'headshot') {
          osc.type = 'sine'; osc.frequency.setValueAtTime(1240, t); osc.frequency.setValueAtTime(1760, t + 0.05);
          g.gain.setValueAtTime(0.28, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        } else if (kind === 'steel') {
          osc.type = 'triangle'; osc.frequency.setValueAtTime(1820, t); osc.frequency.exponentialRampToValueAtTime(920, t + 0.24);
          g.gain.setValueAtTime(0.28, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
        } else if (kind === 'hurt') {
          osc.type = 'sawtooth'; osc.frequency.setValueAtTime(160, t); osc.frequency.exponentialRampToValueAtTime(60, t + 0.14);
          g.gain.setValueAtTime(0.28, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        } else {
          osc.type = 'sine'; osc.frequency.setValueAtTime(760, t); osc.frequency.exponentialRampToValueAtTime(420, t + 0.08);
          g.gain.setValueAtTime(0.20, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
        }
        osc.connect(g); g.connect(ctx.destination); osc.start(t); osc.stop(t + 0.3);
      } catch (e) {}
    }

    function playCarCrashSfx(intensity = 0.7) {
      if (!isSoundOn()) return;
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const src = ctx.createBufferSource(); src.buffer = getNoiseBuffer(ctx);
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1400, t); lp.frequency.exponentialRampToValueAtTime(180, t + 0.32);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.42 * intensity, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
        src.connect(lp); lp.connect(g); g.connect(ctx.destination); src.start(t, 0, 0.36);
      } catch (e) {}
    }

    /* -----------------------------------------------------------------------
       3. TARGETS, 6 TACTICAL ENEMY AI BOTS, RARE WEAPON DROPS & AMMO CRATES
       ----------------------------------------------------------------------- */
    const targetGroup = new THREE.Group();
    scene.add(targetGroup);
    const targets = [];
    const hitMeshes = [];

    const enemyGroup = new THREE.Group();
    scene.add(enemyGroup);
    const enemies = [];       // Active 22-slot 3D articulated rig pool streamed around the player!
    const worldBots = [];     // Full 200 (2x) / 400 (4x) real Battle Royale combatants tracked across entire map!
    const MAX_ACTIVE_3D_BOTS = 24;
    let totalSector8Bots = 180;
    let streamBotAcc = 0;
    let zoneBotAcc = 0;
    const enemyHitMeshes = [];
    const enemyBullets = [];

    // =========================================================================
    // SECTOR-8 VALORANT LABYRINTH — 8 HARD RANDOM MISSIONS + 7 TACTICAL GIMMICKS
    // =========================================================================
    const SECTOR8_MISSION_POOL = [
      { type: 'no_hit_hold',    title: '무피격 거점 사수',   short: '거점 15초 유지 (피격 시 0초 리셋)' },
      { type: 'spike_defuse',   title: '스파이크 3중 해체',  short: '45초 내 코어 3개 해체 (피격 시 중단)' },
      { type: 'headshot_purge', title: '헤드샷 정밀 섬멸',   short: '방 전멸 + 헤드샷 5회 이상' },
      { type: 'heaven_kills',   title: '헤븐 고지대 제압',   short: '2층 헤븐에서 적 6명 처치' },
      { type: 'relay_sync',     title: '터미널 연쇄 동기화', short: '첫 타격 후 20초 내 단말기 3대 연쇄 가동' },
      { type: 'hvt_hunt',       title: 'VIP 암살 작전',      short: '황금 방패 지휘관(HVT) + 호위 전멸' },
      { type: 'no_stop',        title: '논스톱 블리츠',      short: '2.5초 정지 시 전기 피해 · 방 전멸' },
      { type: 'kill_chain',     title: '연속 킬 체인',       short: '4.5초 내 3연속 킬 2회 + 잔여 소탕' }
    ];

    const sector8State = {
      activeRoomId: 0,
      highestUnlockedRoom: 0,
      roomMissions: [],
      nextRoomWeaken: false,
      extractionActive: false,
      extractionTimer: 30.0,
      extractionDone: false,
      teleporterCd: 0,
      laserZapCd: 0,
      ziplineTarget: null,
      standStillTimer: 0,
      noStopZapCd: 0,
      breachHintCd: 0,
      lastPosX: 0,
      lastPosZ: 0
    };

    function getRoomAliveCount(roomId) {
      let c = 0;
      for (let i = 0; i < worldBots.length; i++) {
        if (worldBots[i].alive && worldBots[i].roomId === roomId) c++;
      }
      return c;
    }

    function spawnRoomReinforcements(roomId, count, reason = '', isHvt = false) {
      if (!arenaSystem || !arenaSystem.isSector8 || !arenaSystem.getRooms) return;
      const rooms = arenaSystem.getRooms();
      const rm = rooms[roomId];
      if (!rm) return;
      const roles = ['rusher', 'assault', 'heavy', 'assault'];
      for (let i = 0; i < count; i++) {
        const role = isHvt ? 'heavy' : roles[i % roles.length];
        const st = ROLE_STATS[role] || ROLE_STATS.assault;
        let rx, rz;
        if (isHvt && rm.hvtSpot) {
          rx = rm.hvtSpot.x; rz = rm.hvtSpot.z;
        } else {
          rx = rm.x0 + 5 + Math.random() * Math.max(4, (rm.x1 - rm.x0) - 10);
          rz = rm.z0 + 5 + Math.random() * Math.max(4, (rm.z1 - rm.z0) - 10);
          if (Math.hypot(rx - fps.pos.x, rz - fps.pos.z) < 10) {
            rx = (fps.pos.x < rm.cx) ? (rm.x1 - 7) : (rm.x0 + 7);
            rz = (fps.pos.z < rm.cz) ? (rm.z1 - 7) : (rm.z0 + 7);
          }
        }
        const p = new THREE.Vector3(rx, 1.72, rz);
        arenaSystem.resolveCircleCollision(p, 0.7, false);
        const cx = Math.max(rm.x0 + 1.5, Math.min(rm.x1 - 1.5, p.x));
        const cz = Math.max(rm.z0 + 1.5, Math.min(rm.z1 - 1.5, p.z));
        const hpVal = isHvt ? 420 : st.hp;
        worldBots.push({
          id: worldBots.length, x: cx, y: 0, z: cz, role, roomId,
          isHvt: !!isHvt,
          hp: hpVal, maxHp: hpVal, alive: true, stunTimer: 0, garrisonIdx: -1, boundSlot: null
        });
      }
      totalSector8Bots += count;
      if (reason) pushKillFeed(reason, isHvt ? 'head' : 'obj');
    }

    function activateRoomMission(roomId) {
      if (!arenaSystem || !arenaSystem.isSector8 || !arenaSystem.getRooms) return;
      const rooms = arenaSystem.getRooms();
      const rm = rooms[roomId];
      const m = sector8State.roomMissions[roomId];
      if (!rm || !m) return;
      sector8State.activeRoomId = roomId;
      if (m.activated) return;
      m.activated = true;

      // Apply previous room Gold Vault debuff (-25% enemy HP in this room!)
      if (sector8State.nextRoomWeaken) {
        sector8State.nextRoomWeaken = false;
        for (let i = 0; i < worldBots.length; i++) {
          const vb = worldBots[i];
          if (vb.alive && vb.roomId === roomId) {
            vb.hp = Math.max(25, Math.round(vb.hp * 0.75));
            vb.maxHp = vb.hp;
            if (vb.boundSlot) applyKind(vb.boundSlot);
          }
        }
        pushKillFeed(`⚡ 전술 금고 해킹 효과 발동! [${rm.code}] 적 방어력 -25% 약화!`, 'obj');
      }

      if (rm.capturePad && rm.capturePad.group) {
        rm.capturePad.group.visible = (m.type === 'no_hit_hold');
      }
      if (rm.cores) {
        const showCores = (m.type === 'spike_defuse' || m.type === 'relay_sync');
        const colHex = m.type === 'spike_defuse' ? 0xf97316 : 0x38bdf8;
        rm.cores.forEach(c => {
          c.group.visible = showCores;
          c.state = 'idle';
          c.progress = 0;
          if (c.crystalMesh && c.crystalMesh.material) {
            c.crystalMesh.material.color.setHex(colHex);
            c.crystalMesh.material.emissive.setHex(colHex);
          }
          if (c.ringMesh && c.ringMesh.material) c.ringMesh.material.color.setHex(colHex);
        });
      }
      if (m.type === 'hvt_hunt' && !m.hvtSpawned) {
        m.hvtSpawned = true;
        spawnRoomReinforcements(roomId, 1, `★ [${rm.code}] VIP 황금 방패 지휘관 출현!`, true);
      }
      pushKillFeed(`[${rm.code}] ${rm.name} — 미션: ${m.title}`, 'obj');
      showSectorCallout(`SECTOR ${rm.code} · 진입`, rm.name, `미션: ${m.title}`, '');
    }

    function initSector8Missions() {
      sector8State.activeRoomId = 0;
      sector8State.highestUnlockedRoom = 0;
      sector8State.roomMissions = [];
      sector8State.nextRoomWeaken = false;
      sector8State.extractionActive = false;
      sector8State.extractionTimer = 30.0;
      sector8State.extractionDone = false;
      sector8State.teleporterCd = 0;
      sector8State.laserZapCd = 0;
      sector8State.ziplineTarget = null;
      sector8State.standStillTimer = 0;
      sector8State.noStopZapCd = 0;
      sector8State.breachHintCd = 0;
      if (!arenaSystem || !arenaSystem.isSector8) return;

      // Fisher-Yates shuffle so all 8 hard missions appear randomly across the 8 rooms without repeats!
      const pool = SECTOR8_MISSION_POOL.slice();
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
      }
      for (let r = 0; r < 8; r++) {
        const spec = pool[r % pool.length];
        sector8State.roomMissions.push({
          roomId: r, type: spec.type, title: spec.title, short: spec.short,
          activated: false, completed: false,
          holdTimer: 0,
          spikeTimer: 45.0,
          relayTimer: 0, relayStarted: false,
          headshots: 0,
          heavenKills: 0,
          hvtSpawned: false, hvtKilled: false,
          recentKills: [], chainsDone: 0
        });
      }
      activateRoomMission(0);
    }

    function completeRoomMission(roomId) {
      if (!arenaSystem || !arenaSystem.isSector8 || !arenaSystem.getRooms) return;
      const rooms = arenaSystem.getRooms();
      const rm = rooms[roomId];
      const m = sector8State.roomMissions[roomId];
      if (!rm || !m || m.completed) return;
      m.completed = true;
      if (rm.capturePad && rm.capturePad.group) rm.capturePad.group.visible = false;
      if (rm.cores) rm.cores.forEach(c => { c.group.visible = false; });

      if (sfx) sfx.playObjectiveClear();
      if (onAwardPoints) onAwardPoints(100);
      fps.sessionScore += 100;

      if (roomId < 7) {
        sector8State.highestUnlockedRoom = Math.max(sector8State.highestUnlockedRoom, roomId + 1);
        if (arenaSystem.unlockRoomExit) arenaSystem.unlockRoomExit(roomId);
        const nextRm = rooms[roomId + 1];
        if (sfx && sfx.playBlastDoorOpen) sfx.playBlastDoorOpen();
        fps.camShake = Math.min(0.24, fps.camShake + 0.085);
        pushKillFeed(`★ [${rm.code}] 미션 클리어! +100P · 출구 개방 → [${nextRm.code}] ${nextRm.name}`, 'head');
        showSectorCallout(`SECTOR ${rm.code} CLEAR · +100P`, '방폭문 개방 완료!', `보상 금고 선택 후 ▸ [${nextRm.code}] ${nextRm.name} 이동`, 'clear');
      } else if (!sector8State.extractionActive) {
        // Room 08 Cleared -> Trigger FINAL 30-SECOND EXTRACTION COUNTDOWN!
        sector8State.extractionActive = true;
        sector8State.extractionTimer = 30.0;
        const pod = arenaSystem.getExtractionPod ? arenaSystem.getExtractionPod() : null;
        if (pod) { pod.active = true; pod.group.visible = true; }
        if (sfx) sfx.playZoneHorn();
        fps.camShake = Math.min(0.32, fps.camShake + 0.14);
        showSectorCallout('⚠ FINAL EXTRACTION · 30.0s', '최종 코어 기폭 개시!', '30초 안에 헬기장 탈출 포드로 질주하라!', 'warn');
        spawnRoomReinforcements(7, 6, '★ 최종 코어 기폭! 30초 내 헬기장 탈출 포드로 도달하라!', false);
      }
      updateFPSHud();
    }

    function triggerRelayCore(core) {
      if (!core || !arenaSystem || !arenaSystem.isSector8) return false;
      const m = sector8State.roomMissions[core.roomId];
      if (!m || m.completed || m.type !== 'relay_sync' || core.state === 'done') return false;
      core.state = 'done';
      if (core.crystalMesh && core.crystalMesh.material) {
        core.crystalMesh.material.color.setHex(0x22c55e);
        core.crystalMesh.material.emissive.setHex(0x22c55e);
      }
      if (core.ringMesh && core.ringMesh.material) core.ringMesh.material.color.setHex(0x22c55e);
      if (!m.relayStarted) {
        m.relayStarted = true;
        m.relayTimer = 20.0;
        pushKillFeed('⚡ 단말기 연쇄 시작! 20초 안에 나머지 단말기 2대 타격!', 'obj');
      }
      const rm = arenaSystem.getRooms()[core.roomId];
      const doneCnt = rm ? rm.cores.filter(c => c.state === 'done').length : 0;
      if (sfx) sfx.playEquipSfx();
      pushKillFeed(`단말기 동기화 (${doneCnt}/3)`, 'obj');
      if (doneCnt >= 3) completeRoomMission(core.roomId);
      return true;
    }

    const dropGroup = new THREE.Group();
    scene.add(dropGroup);
    const supplyDrops = [];   // Green/Yellow Ammo + Medkit crates!

    function makeBullseyeTex() {
      const c = document.createElement('canvas'); c.width = 256; c.height = 256;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, 256, 256);
      [{ r: 122, col: '#1e293b' }, { r: 96, col: '#f8fafc' }, { r: 72, col: '#2563eb' }, { r: 48, col: '#ef4444' }, { r: 22, col: '#facc15' }].forEach(rg => {
        ctx.beginPath(); ctx.arc(128, 128, rg.r, 0, Math.PI * 2); ctx.fillStyle = rg.col; ctx.fill();
      });
      const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; return tex;
    }

    const TMAT = {
      bullseye: new THREE.MeshStandardMaterial({ map: makeBullseyeTex(), roughness: 0.65, metalness: 0.05 }),
      woodPost: new THREE.MeshStandardMaterial({ color: 0x6b472b, roughness: 0.85 }),
      steel:    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.88, roughness: 0.25 }),
      steelOrg: new THREE.MeshStandardMaterial({ color: 0xf97316, metalness: 0.4, roughness: 0.45 }),
      barrel:   new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.45, roughness: 0.40 }),
      barrelStr:new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 }),
      droneBody:new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.28 }),
      droneGlow:new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 3.2 }),
      rail:     new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.4 }),
      // Enemy AI Tactical Soldier Materials
      botArmor: new THREE.MeshStandardMaterial({ color: 0x262d38, roughness: 0.65, metalness: 0.35 }),
      botVest:  new THREE.MeshStandardMaterial({ color: 0x3f4938, roughness: 0.78, metalness: 0.15 }),
      botHelmet:new THREE.MeshStandardMaterial({ color: 0x1b2028, roughness: 0.48, metalness: 0.45 }),
      botVisor: new THREE.MeshStandardMaterial({ color: 0xff2a3c, emissive: 0xff1e32, emissiveIntensity: 3.2 }),
      botGun:   new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.4, metalness: 0.8 }),
      supplyBox:new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.6, metalness: 0.2 }),
      supplyTop:new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.7 })
    };

    function addTarget(type, x, y, z, yaw = 0, extra = {}) {
      const root = new THREE.Group();
      root.position.set(x, y, z); root.rotation.y = yaw;
      let hitMesh = null, radius = 1.25, maxHp = 40;
      if (type === 'bullseye') {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.2, 0.24), TMAT.woodPost); post.position.y = 1.1; root.add(post);
        const board = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.16, 24), TMAT.bullseye); board.rotation.x = Math.PI / 2; board.position.y = 2.5; root.add(board);
        hitMesh = board; radius = 1.3; maxHp = 9999;
      } else if (type === 'moving') {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.22, 0.3), TMAT.rail); rail.position.y = 0.25; root.add(rail);
        const carriage = new THREE.Group();
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.8, 0.22), TMAT.steel); post.position.y = 1.1; carriage.add(post);
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.16, 22), TMAT.bullseye); disc.rotation.x = Math.PI / 2; disc.position.y = 2.35; carriage.add(disc);
        root.add(carriage); hitMesh = disc; radius = 1.15; maxHp = 9999; extra.carriage = carriage;
      } else if (type === 'steel') {
        const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.24, 0.9), TMAT.rail); base.position.y = 0.12; root.add(base);
        const hinge = new THREE.Group(); hinge.position.y = 0.24;
        const plate = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.1, 0.14), TMAT.steelOrg); plate.position.y = 1.15;
        const head = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.16, 14), TMAT.steel); head.rotation.x = Math.PI / 2; head.position.y = 2.48;
        hinge.add(plate, head); root.add(hinge); hitMesh = plate; radius = 1.1; maxHp = 35; extra.hinge = hinge;
      } else if (type === 'drone') {
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.95, 14, 12), TMAT.droneBody);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.12, 8, 20), TMAT.droneGlow); ring.rotation.x = Math.PI / 2;
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), TMAT.droneGlow); eye.position.z = 0.82;
        root.add(body, ring, eye); hitMesh = body; radius = 1.25; maxHp = 55;
      } else if (type === 'barrel') {
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 1.85, 16), TMAT.barrel); cyl.position.y = 0.92;
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.79, 0.79, 0.28, 16), TMAT.barrelStr); band.position.y = 0.92;
        root.add(cyl, band); hitMesh = cyl; radius = 0.95; maxHp = 30;
      }
      targetGroup.add(root);
      const tObj = { type, root, hitMesh, radius, hp: maxHp, maxHp, knocked: false, respawnTimer: 0, basePos: new THREE.Vector3(x, y, z), phase: Math.random() * Math.PI * 2, speed: extra.speed || 1.6, carriage: extra.carriage || null, hinge: extra.hinge || null };
      hitMesh.userData.targetRef = tObj;
      targets.push(tObj); hitMeshes.push(hitMesh);
    }

    function spawnSupplyCrate(x, z, temporary = false) {
      const grp = new THREE.Group();
      grp.position.set(x, 0, z);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.54, 0.62), TMAT.supplyBox); box.position.y = 0.27;
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.10, 0.66), TMAT.supplyTop); lid.position.y = 0.56;
      grp.add(box, lid);
      dropGroup.add(grp);
      supplyDrops.push({ root: grp, pos: new THREE.Vector3(x, 0.4, z), active: true, respawnTimer: 0, temporary });
    }

    function playBulletTimeSfx(entering) {
      if (sfx) { sfx.playBulletTime(entering); return; }
      if (!isSoundOn()) return;
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const osc = ctx.createOscillator(); osc.type = 'sine';
        osc.frequency.setValueAtTime(entering ? 190 : 48, t);
        osc.frequency.exponentialRampToValueAtTime(entering ? 38 : 220, t + 0.34);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.28, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
        osc.connect(g); g.connect(ctx.destination);
        osc.start(t); osc.stop(t + 0.38);
      } catch (e) {}
    }

    function playDashSfx(isJumpPad = false) {
      if (sfx) { sfx.playDash(isJumpPad); return; }
      if (!isSoundOn()) return;
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const src = ctx.createBufferSource(); src.buffer = getNoiseBuffer(ctx);
        const flt = ctx.createBiquadFilter(); flt.type = 'bandpass';
        flt.frequency.setValueAtTime(isJumpPad ? 420 : 1200, t);
        flt.frequency.exponentialRampToValueAtTime(isJumpPad ? 2200 : 320, t + 0.22);
        const g = ctx.createGain();
        g.gain.setValueAtTime(isJumpPad ? 0.32 : 0.24, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        src.connect(flt); flt.connect(g); g.connect(ctx.destination);
        src.start(t, 0, 0.25);
        if (isJumpPad) {
          const osc = ctx.createOscillator(); osc.type = 'triangle';
          osc.frequency.setValueAtTime(220, t); osc.frequency.exponentialRampToValueAtTime(880, t + 0.26);
          const og = ctx.createGain(); og.gain.setValueAtTime(0.22, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
          osc.connect(og); og.connect(ctx.destination); osc.start(t); osc.stop(t + 0.3);
        }
      } catch (e) {}
    }

    function playKillChimeSfx(isHead = false) {
      if (!isSoundOn()) return;
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const freqs = isHead ? [880, 1318.5, 1760] : [659.2, 987.8];
        freqs.forEach((f, idx) => {
          const osc = ctx.createOscillator(); osc.type = 'triangle';
          osc.frequency.setValueAtTime(f, t + idx * 0.032);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.18, t + idx * 0.032);
          g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.032 + 0.22);
          osc.connect(g); g.connect(ctx.destination);
          osc.start(t + idx * 0.032); osc.stop(t + idx * 0.032 + 0.24);
        });
      } catch (e) {}
    }

    function spawnEnemyShatter(pos, knockDir) {
      const gibGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
      const colors = [0xef4444, 0xf97316, 0x334155, 0xfacc15, 0x1e293b];
      for (let i = 0; i < 14; i++) {
        const col = colors[i % colors.length];
        const m = new THREE.Mesh(gibGeo, new THREE.MeshBasicMaterial({ color: col }));
        m.position.set(pos.x + (Math.random() - 0.5) * 0.6, pos.y + 0.7 + Math.random() * 0.9, pos.z + (Math.random() - 0.5) * 0.6);
        m.scale.setScalar(0.65 + Math.random() * 0.9);
        const ang = Math.random() * Math.PI * 2;
        const spd = 5.5 + Math.random() * 9.5;
        const vel = new THREE.Vector3(Math.cos(ang) * spd, 4.5 + Math.random() * 8.5, Math.sin(ang) * spd);
        if (knockDir) vel.addScaledVector(knockDir, 7.5);
        scene.add(m);
        shrapnel.push({ mesh: m, vel, life: 0.75 + Math.random() * 0.45 });
      }
      // Bright kill flash burst ring!
      const ring = new THREE.Mesh(rippleGeo, new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
      ring.position.set(pos.x, pos.y + 1.0, pos.z);
      scene.add(ring);
      shockRings.push({ mesh: ring, life: 0.32, maxLife: 0.32, growSpeed: 5.5 });
    }

    function getAmmoType(wId) {
      const w = weaponsHD.WEAPON_CATALOG[wId];
      return (w && w.ammoType) || 'light';
    }
    function getWeaponReserve(wId) {
      return fps.ammoPools[getAmmoType(wId)] || 0;
    }

    const ROLE_STATS = {
      assault: { hp: 82,  pts: 18, spd: 4.5, range: 52, dmg: 6,  label: '돌격병' },
      rusher:  { hp: 68,  pts: 20, spd: 6.6, range: 20, dmg: 8,  label: '돌파병' },
      sniper:  { hp: 72,  pts: 28, spd: 3.3, range: 96, dmg: 14, label: '저격수' },
      heavy:   { hp: 165, pts: 40, spd: 2.8, range: 44, dmg: 8,  label: '중장갑병' }
    };

    // -----------------------------------------------------------------------
    // 총기 스킬(weapon-skills.js)·전리품(gun-loot.js)·적 행동(enemy-ai.js) 연결
    // -----------------------------------------------------------------------
    // 효과음: [파형, 시작 Hz, 끝 Hz, 길이, 크기]. noise 는 잡음
    const FX_SOUNDS = {
      zap: ['sawtooth', 1900, 240, 0.13, 0.10], freeze: ['triangle', 2400, 700, 0.30, 0.14], shatter: ['noise', 5200, 1400, 0.28, 0.20], ping: ['triangle', 2600, 1500, 0.10, 0.12],
      hole: ['sine', 60, 210, 0.60, 0.28], nova: ['sine', 420, 50, 0.45, 0.32], boom: ['noise', 900, 90, 0.32, 0.30], chest: ['square', 330, 990, 0.30, 0.08],
      orb: ['sawtooth', 520, 130, 0.24, 0.12], slash: ['noise', 2800, 700, 0.14, 0.16], charge: ['sawtooth', 90, 210, 0.45, 0.20], growl: ['sawtooth', 130, 58, 0.40, 0.18], fuse: ['square', 700, 1500, 0.40, 0.08],
      level: ['triangle', 520, 1560, 0.55, 0.22], lock: ['sawtooth', 150, 45, 0.45, 0.26], unlock: ['square', 260, 780, 0.32, 0.08], roar: ['sawtooth', 120, 34, 1.30, 0.42], spawn: ['noise', 1500, 160, 0.45, 0.20],
      deny: ['square', 220, 140, 0.12, 0.10], aim: ['triangle', 2600, 2600, 0.10, 0.10], cannon: ['sawtooth', 70, 420, 2.60, 0.16], beam: ['noise', 1800, 80, 1.10, 0.40], page: ['noise', 3000, 900, 0.12, 0.06],
      clink: ['triangle', 1800, 900, 0.10, 0.10], pad: ['sine', 180, 760, 0.35, 0.24], sizzle: ['noise', 4200, 1800, 0.40, 0.10], key: ['triangle', 660, 1320, 0.40, 0.18], power: ['sawtooth', 90, 360, 0.70, 0.26], screech: ['sawtooth', 900, 320, 0.30, 0.12], squelch: ['noise', 900, 200, 0.25, 0.18], quake: ['sine', 70, 30, 0.60, 0.34]
    };
    const fxSoundAt = {};
    function playFxSound(name, dist = 0, pos = null) {
      const d = FX_SOUNDS[name], gain = d ? d[4] * Math.max(0, 1 - dist / 60) : 0, now = performance.now();
      if (!d || gain < 0.01 || !isSoundOn() || now - (fxSoundAt[name] || 0) < 55) return;
      const ctx = getAudioCtx(); if (!ctx) return;
      fxSoundAt[name] = now;
      if (sfx && sfx.playFx(name, pos ? heardAt(pos) : { pan: 0, dist })) return;
      try {
        const t = ctx.currentTime, g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + d[3]); g.connect((sfx && sfx.output()) || ctx.destination);
        if (d[0] === 'noise') {
          const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(); src.buffer = getNoiseBuffer(ctx); f.type = 'lowpass';
          f.frequency.setValueAtTime(d[1], t); f.frequency.exponentialRampToValueAtTime(d[2], t + d[3]); src.connect(f); f.connect(g); src.start(t, 0, d[3] + 0.02);
        } else {
          const o = ctx.createOscillator(); o.type = d[0]; o.frequency.setValueAtTime(d[1], t); o.frequency.exponentialRampToValueAtTime(d[2], t + d[3]); o.connect(g); o.start(t); o.stop(t + d[3] + 0.02);
        }
      } catch (e) {}
    }

    // 바닥·투척용 총 모델: 종류마다 한 번만 만들고 재질별로 합쳐서 돌려 쓴다
    const gunModels = {};
    function gunModel(wId) {
      if (!gunModels[wId]) {
        const src = weaponsHD.createPickupMesh(wId), byMat = new Map(), out = new THREE.Group(); src.updateMatrixWorld(true);
        const inv = src.matrixWorld.clone().invert();
        src.traverseVisible(o => {
          if (!o.isMesh || Array.isArray(o.material) || !o.geometry.attributes.uv || !o.geometry.attributes.normal) return;
          const g0 = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, g = new THREE.BufferGeometry();
          ['position', 'normal', 'uv'].forEach(k => g.setAttribute(k, g0.attributes[k].clone()));
          g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
          if (!byMat.has(o.material)) byMat.set(o.material, []); byMat.get(o.material).push(g);
        });
        byMat.forEach((list, mat) => out.add(new THREE.Mesh(THREE.BufferGeometryUtils.mergeBufferGeometries(list), mat)));
        gunModels[wId] = out;
      }
      return gunModels[wId].clone();
    }
    const _losRay = new THREE.Raycaster(); _losRay.layers.enable(1);
    function wallBetween(a, b) {
      const walls = getWorldRaycastTargets ? getWorldRaycastTargets() : [], d = b.clone().sub(a), len = d.length();
      if (!walls.length || len < 1e-4) return false;
      _losRay.set(a, d.multiplyScalar(1 / len)); _losRay.far = len;
      return hitWalls(_losRay, walls).length > 0;
    }
    function skillRing(pos, color, grow) {
      const m = new THREE.Mesh(rippleGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
      m.position.copy(pos); scene.add(m); shockRings.push({ mesh: m, life: 0.4, maxLife: 0.4, growSpeed: grow });
    }
    // 연출만 하는 폭발. 피해는 부르는 쪽에서 준다
    function skillBoom(pos, r, color) {
      const near = Math.min(1, pos.distanceTo(camera.position) / (r * 2.5)); // 눈앞에서 터지면 불꽃을 줄여 화면을 가리지 않는다
      for (let i = 0; i < (near < 0.35 ? 0 : 6); i++) {
        const m = new THREE.Mesh(puffGeo, new THREE.MeshBasicMaterial({ color: i % 3 ? color : 0xffffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
        const a = Math.random() * Math.PI * 2, s0 = r * 0.10 * near; m.position.copy(pos); m.scale.setScalar(s0); scene.add(m);
        fireballs.push({ mesh: m, vel: new THREE.Vector3(Math.cos(a) * r, Math.random() * r, Math.sin(a) * r), startScale: s0, endScale: r * 0.26 * near, life: 0.26, maxLife: 0.26 });
      }
      skillRing(pos, color, r * 3.5); playFxSound('boom', pos.distanceTo(camera.position), pos);
      fps.camShake = Math.min(0.3, fps.camShake + Math.max(0, 0.07 * (1 - pos.distanceTo(fps.pos) / 40)));
    }
    // 스킬·폭발의 2차 피해. 화면 흔들림이나 추가 스킬 발동 없이 피해만 준다
    const hurtEnemy = (bot, dmg, o = {}) => damageEnemy(bot, dmg, false, null, false, null, 5, o.name || '', 'chest', { quiet: true, color: o.color });

    const skills = window.ApexWeaponSkills.createSkillSystem({
      scene, fps, enemies, catalog: weaponsHD.WEAPON_CATALOG, hurt: hurtEnemy, los: (a, b) => !wallBetween(a, b),
      magSize: wId => getWeaponMods(wId).magSize, tracer: (a, b, c, w) => spawnTracerStreak(a, b, c, w), ring: skillRing, boom: skillBoom, sound: playFxSound,
      pickupMesh: gunModel, refresh: () => updateFPSHud(), drainCap: () => stage.guard().drain,
      rocket(pos, dir) {
        const mesh = createFlyingRocketMesh(); mesh.scale.setScalar(0.55); mesh.position.copy(pos); scene.add(mesh);
        activeRockets.push({ mesh, pos: pos.clone(), vel: dir.clone().multiplyScalar(62), life: 3, smokeAcc: 0, radius: 5, mini: true, homing: true });
      },
      pull(bot, dx, dz) { if (bot.isBoss) return; bot.pos.x += dx; bot.pos.z += dz; keepOutOfWalls(bot.pos, 0.55); }
    });
    const _colPos = new THREE.Vector3();
    function keepOutOfWalls(foot, radius) {
      if (!arenaSystem) return;
      _colPos.set(foot.x, foot.y + 1.72, foot.z); arenaSystem.resolveCircleCollision(_colPos, radius, false); foot.x = _colPos.x; foot.z = _colPos.z;
    }
    const lootFloor = (x, z, y) => (arenaSystem ? arenaSystem.getFloorHeightAt(x, z, y).y : 0);
    const loot = window.ApexGunLoot.createLootSystem({
      scene, fps, catalog: weaponsHD.WEAPON_CATALOG, pickupMesh: gunModel, floorAt: lootFloor,
      settle(p) { keepOutOfWalls(p, 0.9); p.y = lootFloor(p.x, p.z, p.y); return p; },
      take: (wId, gun) => (stage.active ? stage.take(wId, gun) : takeGun(wId, gun)), feed: (t, k) => pushKillFeed(t, k),
      sound: n => { if (n === 'equip') { if (sfx) sfx.playEquipSfx(); } else playFxSound(n); },
      // 스테이지 모드: 총마다 부착물을 달고, 가방이 차면 들고 있는 총과 바꾼다
      decorate: (wId, gun) => (stage.active ? stage.decorate(wId, gun) : gun), partNames: gun => (stage.active ? stage.partNames(gun) : []),
      compare: wId => (stage.active ? stage.compare() : (fps.ownedWeapons.has(wId) ? { wId, gun: fps.guns[wId] } : null)), dropRate: () => (stage.active ? stage.STAGE.loot.dropRate : 0.2), guns: () => (stage.active ? stage.STAGE.loot.guns : null)
    });
    const enemyAI = window.ApexEnemyAI.createEnemyAI({
      scene, fps, enemies, arena: () => arenaSystem, blocked: wallBetween, sound: playFxSound,
      damagePlayer: (dmg, from) => damagePlayer(dmg, performance.now() * 0.001, from),
      onBomb: bot => damageEnemy(bot, 99999, false, null, false, null, 5, '자폭'),
      puff: (pos, color, r) => skillBoom(pos, 1 + r * 3, color), streak: (a, b, c, r) => spawnTracerStreak(a, b, c, r, true), summon: (e, kind, n) => stage.summon(e, kind, n)
    });
    // 스테이지 4 의 총기(arsenal.js): 날아가는 탄과 빔
    const _hitN = new THREE.Matrix3();
    const arsenal = window.ApexArsenal.createArsenal({
      scene, fps, camera, enemies, skills: Object.assign(Object.create(skills), { quiet: (b, dmg, color, name) => hurtEnemy(b, dmg, { color, name }) }), sfx: () => sfx, fx: playFxSound, ring: skillRing, boom: skillBoom, los: (a, b) => !wallBetween(a, b),
      tracer: (a, b, c, r, solid) => spawnTracerStreak(a, b, c, r, solid), doomSfx: () => playFxSound('beam'),
      foe(ray) {
        const seen = new Set(), all = ray.intersectObjects(enemyHitMeshes, false).filter(h => h.object.userData.enemyRef.alive), out = [];
        all.forEach(h0 => { const bot = h0.object.userData.enemyRef; if (seen.has(bot)) return; seen.add(bot); const h = preferHead(h0, all); out.push({ bot, point: h.point, distance: h.distance, isHead: !!h.object.userData.isHead, zone: h.object.userData.hitZone }); });
        return out;
      },
      wall(ray) {
        const env = getWorldRaycastTargets ? hitWalls(ray, getWorldRaycastTargets())[0] : null, ph = physicsWorld && physicsWorld.getRaycastMeshes ? ray.intersectObjects(physicsWorld.getRaycastMeshes(), false)[0] : null;
        const h = !env ? ph : !ph ? env : (ph.distance < env.distance ? ph : env); if (!h) return null;
        const normal = h.face ? h.face.normal.clone().applyMatrix3(_hitN.getNormalMatrix(h.object.matrixWorld)).normalize() : new THREE.Vector3(0, 1, 0); if (normal.dot(ray.ray.direction) > 0) normal.negate();
        return { point: h.point.clone(), normal, distance: h.distance, object: h.object };
      },
      strike(h, dir, dmg, impulse) {
        const ud = h.object.userData || {};
        if (ud.physicsBody && physicsWorld) { const body = ud.physicsBody, r = physicsWorld.hitBodyWithBullet(body, h.point, dir, impulse, dmg); if (r.explosive) spawnVolumetricExplosion(body.pos, 13.5, true); else spawnSurfaceImpact(h.point, body.matType || 'wood', h.normal); return; }
        spawnImpactFlash(h.point, false); spawnSurfaceImpact(h.point, ud.surfaceMat || 'concrete', h.normal);
      },
      hit(bot, dmg, { point, dir = null, knock = 6, wId, shot, isHead = false, zone = 'chest', burn = false }) {
        if (!bot.alive) return; if (!shot.counted) { shot.counted = true; fps.shotsHit++; }
        const dealt = damageEnemy(bot, dmg * (isHead ? skills.headMult(wId) : 1), isHead, point, false, dir, knock, '', zone); if (!dealt) return;
        if (burn && bot.alive) skills.ignite(bot, 16 + dmg * 0.8, 2.5); skills.onHit(wId, bot, dealt, isHead, point, shot);
      },
      blast(pos, radius, damage, wId, shot) { spawnVolumetricExplosion(pos, radius, true, { damage, onHit: (e, dealt) => skills.onHit(wId, e, dealt, false, pos, shot) }); blastJump(pos, radius); }
    });
    // 퀘이크의 로켓 점프: 발밑에서 터뜨리면 몸이 떠오른다. 내 폭발은 나를 다치게 하지 않는다
    function blastJump(pos, radius) {
      if (!stage.active || !stage.STAGE.blastJump || !fps.active) return; const d = pos.distanceTo(new THREE.Vector3(fps.pos.x, fps.pos.y - 1.2, fps.pos.z)), r = Math.min(5, radius);
      if (d < r) { fps.velY = Math.max(fps.velY, 14 * (1 - 0.5 * d / r)); fps.onGround = false; }
    }
    // 스테이지 진행(방 전투·레벨·가방·보스·지도)은 stage-run.js 가 맡고, 여기서는 필요한 기능만 넘긴다
    const stage = window.ApexStageRun.createStageRun({
      scene, fps, enemies, enemyAI, loot, worldBots, roles: ROLE_STATS, catalog: weaponsHD.WEAPON_CATALOG, parts: weaponsHD.ATTACHMENT_CATALOG,
      arena: () => arenaSystem, magSize: wId => getWeaponMods(wId).magSize, equip: (wId, silent) => equipWeapon(wId, silent), drawKnife: () => drawKnife(), sound: playFxSound, ring: skillRing, boom: skillBoom,
      feed: (t, k) => pushKillFeed(t, k), callout: (...a) => showSectorCallout(...a), supply: (x, z) => spawnSupplyCrate(x, z, true), supplies: () => supplyDrops,
      hurtPlayer: (dmg, from) => damagePlayer(dmg, performance.now() * 0.001, from), killEnemy: b => damageEnemy(b, 99999, false, null, false, null, 5, '연쇄 붕괴', 'chest', { quiet: true }),
      quad: sec => skills.quad(sec), buffs: () => skills.buffs(), refresh: () => updateFPSHud(), spawnBoss: spawnStageBoss, win: () => { if (combatDirector) combatDirector.endMatch('victory'); }
    });
    const heroes = window.ApexHeroes.createHeroSystem({
      scene, camera, fps, vmSway, addHand: (g, side) => weaponsHD.addMeleeHand(g, side), rig: () => playerRig, slash: o => knifeStrike(o),
      sound: n => playFxSound(n), boom: skillBoom, ring: skillRing, feed: (t, k) => pushKillFeed(t, k), callout: (...a) => showSectorCallout(...a), refresh: () => updateFPSHud(),
      showWeapon(on) { // 쌍검을 드는 동안 들고 있던 총·나이프를 숨긴다
        if (!on && fps.reloading) { fps.reloading = false; fps.reloadTimer = 0; fps.gunThrown = false; if (currentVM) resetVMAnimParts(currentVM); }
        if (currentVM) currentVM.group.visible = on && !fps.meleeOut; knifeVM.visible = on && fps.meleeOut;
      }
    });
    // 총·폭발이 헬기 보스와 추격차에 주는 피해에도 캐릭터 배율을 곱한다
    const hitBossCopter = (dmg, weak, pt) => { heroes.onDamage(dmg * fps.dmgMul); return combatDirector.damageBoss(dmg * fps.dmgMul, weak, pt); };
    function spawnStageBoss({ name, hp, scale, model = 'baron', tint = null, x, z, roomId }) {
      const rig = window.ApexDemonRig.createDemon(model, { scale, tint }), bot = createPooledRigSlot('heavy', rig);
      Object.assign(bot, { isBoss: true, roleLabel: name, hp, maxHp: hp, hpMul: 1, roomId, alive: true, targetScale: 1, spawnScale: 0.4, bounty: 300, K: { label: name, hp: 5 }, kind: 'boss' });
      bot.pos.set(x, 0, z); bot.spawnPos.copy(bot.pos); bot.root.position.copy(bot.pos); bot.root.visible = true;
      return bot;
    }
    const gunCard = document.getElementById('gun-card');
    if (gunCard) gunCard.addEventListener('pointerdown', ev => { ev.preventDefault(); loot.interact(); });
    // 자폭병이 터질 때: 주변 적과 플레이어 모두 피해
    function explodeBomber(bot) {
      const K = enemyAI.KINDS[bot.kind], p = new THREE.Vector3(bot.pos.x, bot.pos.y + 1, bot.pos.z);
      skillBoom(p, K.blast, K.acid ? 0x8cf01a : 0xff7a1a); if (K.acid) { enemyAI.pool(bot.pos.x, bot.pos.z, K.acid, 6); playFxSound('squelch', p.distanceTo(camera.position), p); } playExplosionSfx(p.distanceTo(camera.position), p);
      enemies.forEach(b => { if (b !== bot && b.alive && b.pos.distanceTo(bot.pos) < K.blast) hurtEnemy(b, 130, { color: K.acid ? '#9aff3a' : '#ff9a3a', name: K.acid ? '산성 폭발' : '폭발통' }); });
      const d = p.distanceTo(fps.pos);
      if (fps.active && d < K.blast && !wallBetween(p, fps.pos)) damagePlayer(Math.round(K.hit * (1 - 0.6 * d / K.blast)), performance.now() * 0.001, bot.pos);
    }
    // 피격 섬광이 끝난 뒤의 기본 발광: 상태 이상 > 지휘관 > 없음
    function restTint(e) {
      if (!e.torsoMat) return;
      const t = skills.tintOf(e);
      e.torsoMat.emissive.setHex(t ? t[0] : (e.isHvt ? 0xd97706 : 0x000000));
      e.torsoMat.emissiveIntensity = t ? t[1] : (e.isHvt ? 0.85 : 0);
    }

    // 전투 중 처음 나올 때 끊기지 않도록 미리 그려 둘 것들: 대기 중인 적과 순간 이펙트
    function warmTargets() {
      const p = new THREE.Vector3(camera.position.x, -40, camera.position.z);
      skillRing(p, 0xffffff, 1);
      if (arenaSystem && arenaSystem.isStage) stage.warm();
      if (arenaSystem && arenaSystem.isStage && stage.STAGE.loot.guns) arsenal.warm(p);
      return enemies.map(e => e.root);
    }

    function getAliveWorldBotCount() {
      let c = 0;
      for (let i = 0; i < worldBots.length; i++) if (worldBots[i].alive) c++;
      return c;
    }

    // -----------------------------------------------------------------------
    // 교체 가능한 GLB 적 모델 (models/enemies/models.json). 준비되기 전이나 실패 시에는 기존 도형 모델을 쓴다.
    // -----------------------------------------------------------------------
    const enemyModels = { cfg: null, templates: {}, frustum: new THREE.Frustum(), vp: new THREE.Matrix4() };
    let maxActiveBots = MAX_ACTIVE_3D_BOTS;

    function currentEnemyQuality() {
      const q = enemyModels.cfg.quality;
      return q[getEnemyQuality ? getEnemyQuality() : 'high'] || q.high;
    }
    // 역할마다 여러 외형(variants)을 차례로 돌려 써서 같은 얼굴이 몰리지 않게 한다. 불러오지 못한 모델은 건너뛴다
    const variantTurn = {};
    const demonOf = v => (v.model.startsWith('demon:') && window.ApexDemonRig ? v.model.slice(6) : null); // 코드로 만든 악마
    function pickEnemyVariant(role) {
      const rc = enemyModels.cfg && enemyModels.cfg.roles[role];
      if (!rc) return null;
      const list = (rc.variants || [rc]).filter(v => enemyModels.templates[v.model] || demonOf(v));
      if (!list.length) return null;
      variantTurn[role] = (variantTurn[role] || 0) + 1;
      return list[(variantTurn[role] - 1) % list.length];
    }
    function createEnemyRig(role) {
      const rc = pickEnemyVariant(role), tpl = rc && enemyModels.templates[rc.model], demon = rc && demonOf(rc);
      if (demon) return Object.assign(window.ApexDemonRig.createDemon(demon, { scale: rc.scale || 1, tint: rc.tint }), { enemyKind: rc.kind });
      if (tpl) {
        try { return Object.assign(window.ApexEnemyRig.createEnemy(tpl, { role, tint: rc.tint, scale: rc.scale, mask: rc.mask, melee: rc.melee }), { enemyKind: rc.kind }); }
        catch (err) { console.warn('[적 모델] 생성 실패, 기존 모델 사용:', err); delete enemyModels.templates[rc.model]; }
      }
      return window.ApexHumanRig.createHumanRig({ isPlayer: false, role });
    }
    // 종류 이름으로 적 하나를 만든다 (ride-run.js). 모델을 아직 못 받았으면 null
    function variantsOf(kind) { return enemyModels.cfg ? Object.entries(enemyModels.cfg.roles).flatMap(([role, r]) => (r.variants || []).filter(v => v.kind === kind && (demonOf(v) || enemyModels.templates[v.model])).map(v => [role, v])) : []; }
    function makeRigOf(kind) {
      const list = variantsOf(kind); if (!list.length) return null;
      variantTurn[kind] = (variantTurn[kind] || 0) + 1; const [role, v] = list[variantTurn[kind] % list.length], demon = demonOf(v);
      if (demon) return window.ApexDemonRig.createDemon(demon, { scale: v.scale || 1, tint: v.tint });
      try { return window.ApexEnemyRig.createEnemy(enemyModels.templates[v.model], { role, tint: v.tint, scale: v.scale, mask: v.mask, melee: v.melee }); } catch (err) { console.warn('[적 모델] 생성 실패:', err); return null; }
    }
    function disposeEnemyRig(rig) {
      if (rig.isGlb) { rig.dispose(); return; }
      if (rig.root.parent) rig.root.parent.remove(rig.root);
      rig.root.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    }
    const HEAD_HIT_SCALE = 1.3;
    // 같은 적의 머리와 몸통·팔 판정이 겹치면 머리를 우선한다. 먼저 닿은 몸통보다 0.7m 넘게 뒤에 있는 머리는 가려진 것으로 본다
    function preferHead(hit, hits) { const e = hit.object.userData.enemyRef; return hit.object.userData.isHead ? hit : (hits.find(h => h.object.userData.isHead && h.object.userData.enemyRef === e && h.distance - hit.distance < 0.7 * ((e.rig && e.rig.stature) || 1)) || hit); }
    function attachRigToSlot(bot, rig) {
      Object.assign(bot, {
        rig, root: rig.root, bodyMesh: rig.bodyMesh, torsoMat: rig.torsoMat, headMesh: rig.headMesh,
        flashMesh: rig.flashMesh, laserBeam: rig.laserBeam
      });
      enemyAI.assign(bot, rig.enemyKind);
      // 머리 판정이 보이는 머리보다 작아 정조준해도 빗나가던 문제: 머리 구만 키운다
      (rig.hitParts || [rig.bodyMesh, rig.headMesh]).forEach(m => { if (m.userData.isHead) m.scale.setScalar(HEAD_HIT_SCALE); m.userData.enemyRef = bot; enemyHitMeshes.push(m); });
    }
    // 종류별 이름과 체력 배수. 가상 적(vBot)의 체력은 배수를 곱하기 전 값이다
    function applyKind(bot) {
      const mul = bot.K && !bot.isHvt ? bot.K.hp : 1, vb = bot.vBot;
      bot.hpMul = mul; bot.hp = vb.hp * mul; bot.maxHp = vb.maxHp * mul;
      if (bot.K && !bot.isHvt) bot.roleLabel = bot.K.label;
    }
    // 전투 중에도 안전하게 외형만 바꾼다 (체력·위치·AI 상태는 유지)
    function swapEnemyRigs() {
      enemyHitMeshes.length = 0;
      enemies.forEach(bot => {
        if (bot.isBoss || bot.fixedKind) { bot.rig.hitParts.forEach(m => enemyHitMeshes.push(m)); return; }
        const old = bot.rig, rig = createEnemyRig(bot.rigRole);
        rig.root.position.copy(old.root.position); rig.root.quaternion.copy(old.root.quaternion);
        rig.root.scale.copy(old.root.scale); rig.root.visible = old.root.visible;
        disposeEnemyRig(old); enemyGroup.add(rig.root); attachRigToSlot(bot, rig);
        if (bot.alive && bot.vBot) { applyKind(bot); restTint(bot); }
      });
    }
    async function loadEnemyModels() {
      const api = window.ApexEnemyRig;
      if (!api || !THREE.GLTFLoader || !THREE.SkeletonUtils) return false;
      try {
        const cfg = await api.loadConfig(), templates = {};
        enemyModels.cfg = cfg;
        const q = currentEnemyQuality(), ids = [...new Set(Object.values(cfg.roles).flatMap(r => (r.variants || [r]).map(v => v.model)))].filter(id => id !== api.LEGACY && !id.startsWith('demon:'));
        await Promise.all(ids.map(async id => {
          try {
            if (!cfg.models[id]) throw new Error('models.json 에 등록되지 않은 모델');
            templates[id] = await api.loadTemplate(cfg.models[id], q);
          } catch (err) { console.warn(`[적 모델] "${id}" 를 불러오지 못해 기존 모델을 씁니다:`, err); }
        }));
        enemyModels.templates = templates;
        setEnemyQuality(); swapEnemyRigs();
        return Object.keys(templates).length > 0;
      } catch (err) { console.warn('[적 모델] 설정을 읽지 못해 기존 모델을 씁니다:', err); return false; }
    }
    function setEnemyQuality() {
      if (!enemyModels.cfg) return;
      const q = currentEnemyQuality();
      Object.values(enemyModels.templates).forEach(t => { t.quality = q; });
      maxActiveBots = Math.min(MAX_ACTIVE_3D_BOTS, q.maxEnemies);
    }
    function poseEnemy(e, opts) {
      if (e.rig.isGlb) e.rig.setPose(opts.pose, opts);
      else window.ApexHumanRig.animateHumanRig(e.rig, e.stridePhase, opts);
    }

    function createPooledRigSlot(role = 'assault', rig = createEnemyRig(role)) {
      rig.root.visible = false;
      enemyGroup.add(rig.root);
      const st = ROLE_STATS[role] || ROLE_STATS.assault;
      const bot = {
        role, rigRole: role, roleLabel: st.label, stridePhase: Math.random() * 6.28, moveSpd: 0, recoilAnim: 0,
        aimCharge: 0, baseSpd: st.spd, attackRange: st.range, bulletDmg: st.dmg, bounty: st.pts,
        hp: st.hp, maxHp: st.hp, alive: false, dying: false, respawnTimer: 0, fallTimer: 0,
        hitFlash: 0, flinchTimer: 0, flinchSide: 1, headFlinch: 0,
        stunTimer: 0, crouchTimer: 0, fragCd: 7 + Math.random() * 8, garrisonIdx: -1,
        vBot: null,
        knockVel: new THREE.Vector3(),
        ragVel: new THREE.Vector3(),
        ragAngX: 0, ragAngZ: 0,
        pos: new THREE.Vector3(0, 0, 0),
        spawnPos: new THREE.Vector3(0, 0, 0),
        patrolPts: [], patrolIdx: 0, fireCd: 0.9 + Math.random() * 1.1, flashTimer: 0, strafeDir: Math.random() < 0.5 ? 1 : -1
      };
      // Register ALL 23 exact per-bone anatomical hitboxes (head, helmet, jaw, chest, pelvis, arms, hands, thighs, shins, boots!)
      attachRigToSlot(bot, rig);
      enemies.push(bot);
      return bot;
    }

    // 스테이지가 적 종류를 직접 정할 때(foes.rigs): 코드로 만든 모델을 종류별로 마련해 둔다. 모자라면 그때 하나 더 만든다
    function createKindSlot(kind) { const F = window.ApexStageRun.FOES[kind]; return Object.assign(createPooledRigSlot(F ? F[0] : 'heavy', Object.assign(window.ApexDemonRig.createDemon(kind), { enemyKind: kind })), { fixedKind: kind }); }
    const kindRigs = () => (arenaSystem && arenaSystem.isStage && window.ApexStages.current().foes && window.ApexStages.current().foes.rigs) || null;

    function bindVirtualBotToSlot(slot, vb) {
      const st = ROLE_STATS[vb.role] || ROLE_STATS.assault;
      slot.vBot = vb;
      vb.boundSlot = slot;
      slot.role = vb.role;
      slot.roomId = vb.roomId ?? -1;
      slot.isHvt = !!vb.isHvt;
      slot.wasSummoned = !!vb.summoned;
      slot.roleLabel = vb.isHvt ? (vb.label || '★ VIP 지휘관') : st.label;
      slot.baseSpd = vb.isHvt ? 3.2 : st.spd;
      slot.attackRange = st.range;
      slot.bulletDmg = vb.isHvt ? 11 : st.dmg;
      slot.bounty = vb.isHvt ? 120 : st.pts;
      enemyAI.assign(slot, slot.rig.enemyKind); skills.clear(slot);
      applyKind(slot);
      slot.stunTimer = vb.stunTimer || 0;
      slot.garrisonIdx = vb.garrisonIdx ?? -1;
      slot.alive = true;
      slot.dying = false;
      slot.fallTimer = 0;
      slot.hitFlash = 0;
      slot.flinchTimer = 0;
      slot.headFlinch = 0;
      slot.aimCharge = 0;
      if (slot.rig && slot.rig.helmetGroup) slot.rig.helmetGroup.visible = true;
      if (slot.rig && slot.rig.isGlb) slot.rig.reset();
      slot.fireCd = 0.65 + Math.random() * 0.9;
      slot.losCached = false; slot.losTimer = Math.random() * 0.1;
      slot.knockVel.set(0, 0, 0);
      slot.pos.set(vb.x, vb.y, vb.z);
      slot.spawnPos.set(vb.x, vb.y, vb.z);
      slot.root.position.copy(slot.pos);
      slot.root.rotation.set(0, Math.random() * Math.PI * 2, 0);
      slot.targetScale = vb.isHvt ? 1.22 : 1.0;
      slot.spawnScale = 0.35;
      slot.root.scale.setScalar(slot.targetScale * slot.spawnScale);
      slot.root.visible = true;
      if (slot.torsoMat) {
        slot.torsoMat.emissive.setHex(vb.isHvt ? 0xd97706 : 0x000000);
        slot.torsoMat.emissiveIntensity = vb.isHvt ? 0.85 : 0;
      }
      if (slot.laserBeam) slot.laserBeam.visible = false;
    }

    function unbindSlot(slot) {
      if (slot.vBot) {
        if (slot.alive) {
          slot.vBot.x = slot.pos.x;
          slot.vBot.y = slot.pos.y;
          slot.vBot.z = slot.pos.z;
          slot.vBot.hp = slot.hp / (slot.hpMul || 1);
          slot.vBot.stunTimer = slot.stunTimer;
        }
        slot.vBot.boundSlot = null;
        slot.vBot = null;
      }
      slot.alive = false;
      if (!slot.dying) slot.root.visible = false;
      if (slot.laserBeam) slot.laserBeam.visible = false;
    }

    // 도시 맵의 적·표적·상자를 깔지 않는 곳: 건물 스테이지와 지프 스테이지
    const bareArena = () => !!(arenaSystem && (arenaSystem.isStage || arenaSystem.isRide));
    function populateWorldBots() {
      worldBots.length = 0;
      if (bareArena()) return; // 스테이지는 방에 들어갈 때 stage-run.js 가 적을 부른다
      const roles = ['assault', 'assault', 'assault', 'rusher', 'rusher', 'sniper', 'heavy'];
      let seed = 1337;
      const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

      // SECTOR-8 VALORANT LABYRINTH: Strictly isolate exact enemy quotas per room + shuffle 8 hard missions!
      if (arenaSystem && arenaSystem.isSector8) {
        const spots = arenaSystem.getSpawnSpots ? arenaSystem.getSpawnSpots() : [];
        const rooms = arenaSystem.getRooms ? arenaSystem.getRooms() : [];
        const pSpawn = arenaSystem.getPlayerSpawn ? arenaSystem.getPlayerSpawn() : { x: -130, z: 110 };

        rooms.forEach(rm => {
          const targetInRoom = rm.botCount || 20;
          let placed = 0;
          // 1) Seed curated spots for this specific room first
          for (let i = 0; i < spots.length && placed < targetInRoom; i++) {
            const sp = spots[i];
            if (sp.roomId !== rm.id) continue;
            if (rm.id === 0 && Math.hypot(sp.x - pSpawn.x, sp.z - pSpawn.z) < 16) continue;
            const st = ROLE_STATS[sp.role] || ROLE_STATS.assault;
            worldBots.push({
              id: worldBots.length, x: sp.x, y: sp.y, z: sp.z, role: sp.role, roomId: rm.id,
              hp: st.hp, maxHp: st.hp, alive: true, stunTimer: 0, garrisonIdx: sp.y > 0.5 ? 1 : -1,
              boundSlot: null
            });
            placed++;
          }
          // 2) Fill remaining quota strictly inside this room's inner bounds!
          while (placed < targetInRoom) {
            const role = roles[(worldBots.length + placed) % roles.length];
            const st = ROLE_STATS[role];
            let x = rm.x0 + 5 + rand() * Math.max(6, (rm.x1 - rm.x0) - 10);
            let z = rm.z0 + 5 + rand() * Math.max(6, (rm.z1 - rm.z0) - 10);
            if (rm.id === 0 && Math.hypot(x - pSpawn.x, z - pSpawn.z) < 16) {
              x = rm.cx + 12; z = rm.cz - 8;
            }
            const p = new THREE.Vector3(x, 1.72, z);
            arenaSystem.resolveCircleCollision(p, 0.72, false);
            const cx = Math.max(rm.x0 + 1.5, Math.min(rm.x1 - 1.5, p.x));
            const cz = Math.max(rm.z0 + 1.5, Math.min(rm.z1 - 1.5, p.z));
            worldBots.push({
              id: worldBots.length, x: cx, y: 0, z: cz, role, roomId: rm.id,
              hp: st.hp, maxHp: st.hp, alive: true, stunTimer: 0, garrisonIdx: -1,
              boundSlot: null
            });
            placed++;
          }
        });
        totalSector8Bots = worldBots.length;
        initSector8Missions();
        return;
      }

      const scale = (arenaSystem && arenaSystem.getMapScale) ? arenaSystem.getMapScale() : 2;
      const R = arenaSystem ? arenaSystem.ARENA_RADIUS : 720;
      const totalBots = scale === 4 ? 400 : 200; // 200 on 2x small map, 400 on 4x mega map!

      // 1) Seed all hardcoded fun hotspots first!
      for (let i = 0; i < ENEMY_HOTSPOTS.length && worldBots.length < totalBots; i++) {
        const h = ENEMY_HOTSPOTS[i];
        if (Math.hypot(h.x, h.z) > R - 24) continue;
        const st = ROLE_STATS[h.role] || ROLE_STATS.assault;
        worldBots.push({
          id: worldBots.length, x: h.x, y: h.y, z: h.z, role: h.role,
          hp: st.hp, maxHp: st.hp, alive: true, stunTimer: 0, garrisonIdx: h.y > 0.5 ? 1 : -1,
          boundSlot: null
        });
      }

      // 2) Populate remaining combatants across outer avenues, compounds, bunkers & city rings
      while (worldBots.length < totalBots) {
        const idx = worldBots.length;
        const role = roles[idx % roles.length];
        const st = ROLE_STATS[role];
        let x = 0, z = 0;
        if (idx % 5 === 0) {
          const hs = ENEMY_HOTSPOTS[Math.floor(rand() * ENEMY_HOTSPOTS.length)];
          if (Math.hypot(hs.x, hs.z) < R - 30) {
            const a = rand() * Math.PI * 2, d = 6 + rand() * 22;
            x = hs.x + Math.cos(a) * d; z = hs.z + Math.sin(a) * d;
          } else {
            const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * (R - 45);
            x = Math.cos(a) * r; z = Math.sin(a) * r;
          }
        } else {
          const a = rand() * Math.PI * 2;
          const r = 24 + Math.sqrt(rand()) * (R - 56);
          x = Math.cos(a) * r; z = Math.sin(a) * r;
        }
        if (Math.hypot(x, z - (R - 56)) < 26) z -= 36;
        worldBots.push({
          id: idx, x, y: 0, z, role,
          hp: st.hp, maxHp: st.hp, alive: true, stunTimer: 0, garrisonIdx: -1,
          boundSlot: null
        });
      }
    }

    function streamActiveBots(playerPos, bzRadius, bzDps, dt) {
      if (fps.pvpDuelMode) return;
      const isS8 = !!(arenaSystem && arenaSystem.isSector8);

      // A) Blue Zone Storm Attrition on ALL 200 / 400 Virtual World Combatants (Urban Warzone only!)
      if (!isS8) {
        zoneBotAcc += dt;
        if (zoneBotAcc >= 0.5) {
          const stepDt = zoneBotAcc;
          zoneBotAcc = 0;
          let changed = false;
          for (let i = 0; i < worldBots.length; i++) {
            const vb = worldBots[i];
            if (!vb.alive) continue;
            if (vb.boundSlot && vb.boundSlot.alive) {
              vb.x = vb.boundSlot.pos.x; vb.y = vb.boundSlot.pos.y; vb.z = vb.boundSlot.pos.z;
              vb.hp = vb.boundSlot.hp / (vb.boundSlot.hpMul || 1);
            }
            const distC = Math.hypot(vb.x, vb.z);
            if (distC > bzRadius) {
              if (!vb.boundSlot && (vb.id % 3 === 0)) {
                const inv = 1 / (distC || 1);
                vb.x -= vb.x * inv * 5.2 * stepDt;
                vb.z -= vb.z * inv * 5.2 * stepDt;
              }
              const stormDmg = (bzDps || 4) * 2.4 * stepDt;
              vb.hp -= stormDmg;
              if (vb.boundSlot && vb.boundSlot.alive) vb.boundSlot.hp = vb.hp * (vb.boundSlot.hpMul || 1);
              if (vb.hp <= 0) {
                vb.alive = false; vb.hp = 0; changed = true;
                if (vb.boundSlot) {
                  const sl = vb.boundSlot;
                  sl.vBot = null; vb.boundSlot = null;
                  sl.alive = false; sl.dying = false; sl.root.visible = false;
                }
              }
            }
          }
          if (changed) updateFPSHud();
        }
      }

      // B) Stream Nearest 24 Alive World Combatants into Active 3D Rig Pool!
      streamBotAcc += dt;
      if (streamBotAcc < 0.25) return;
      streamBotAcc = 0;

      const curRoomId = (isS8 && arenaSystem.getRoomAt) ? arenaSystem.getRoomAt(playerPos.x, playerPos.z).id : -1;

      // Unbind distant rigs (or rigs in non-active rooms on Sector-8 so active room ALWAYS gets full 3D slots!)
      for (let i = 0; i < enemies.length; i++) {
        const sl = enemies[i];
        if (sl.alive && sl.vBot) {
          if (isS8) {
            if (sl.roomId !== curRoomId && Math.abs(sl.roomId - curRoomId) > 1) unbindSlot(sl);
          } else {
            const d = Math.hypot(sl.pos.x - playerPos.x, sl.pos.z - playerPos.z);
            if (d > 175) unbindSlot(sl);
          }
        }
      }

      const freeSlots = [];
      let busySlots = 0;
      for (let i = 0; i < enemies.length; i++) {
        if (enemies[i].isBoss) continue;
        if (!enemies[i].alive && !enemies[i].dying) freeSlots.push(enemies[i]);
        else if (enemies[i].alive) busySlots++;
      }
      let openSlots = kindRigs() ? maxActiveBots - busySlots : Math.min(freeSlots.length, maxActiveBots - busySlots); // 저사양에서는 동시 인원을 줄인다
      if (openSlots <= 0) return;

      const candidates = [];
      for (let i = 0; i < worldBots.length; i++) {
        const vb = worldBots[i];
        if (!vb.alive || vb.boundSlot) continue;
        if (isS8) {
          // Only stream bots in current room (priority 0) or next unlocked room (priority 1)!
          if (vb.roomId !== curRoomId && vb.roomId > sector8State.highestUnlockedRoom) continue;
          const dSq = (vb.x - playerPos.x) * (vb.x - playerPos.x) + (vb.z - playerPos.z) * (vb.z - playerPos.z);
          const prio = (vb.roomId === curRoomId ? 0 : 100000) + (vb.isHvt ? -50000 : 0);
          candidates.push({ vb, dSq: dSq + prio });
        } else {
          const dSq = (vb.x - playerPos.x) * (vb.x - playerPos.x) + (vb.z - playerPos.z) * (vb.z - playerPos.z);
          if (dSq <= 165 * 165) candidates.push({ vb, dSq });
        }
      }
      candidates.sort((a, b) => a.dSq - b.dSq);
      // Match each virtual bot to a free 3D rig of its EXACT archetype role (Assault/Rusher/Sniper/Heavy)!
      for (let i = 0; i < candidates.length && openSlots > 0; i++, openSlots--) {
        const vb = candidates[i].vb;
        let slotIdx = vb.kind ? freeSlots.findIndex(sl => sl.rig.enemyKind === vb.kind) : -1; // 스테이지는 종류까지 지정한다
        if (slotIdx < 0 && vb.kind && kindRigs()) { bindVirtualBotToSlot(createKindSlot(vb.kind), vb); continue; }
        if (slotIdx < 0) slotIdx = freeSlots.findIndex(sl => sl.rigRole === vb.role);
        if (slotIdx < 0) slotIdx = 0;
        const chosenSlot = freeSlots.splice(slotIdx, 1)[0];
        bindVirtualBotToSlot(chosenSlot, vb);
      }
    }

    // -----------------------------------------------------------------------
    // HARDCODED FUN TACTICAL ENEMY SPAWN HOTSPOTS (Indoor 1F/2F, Towers, Bunkers, Ambush Alleys!)
    // -----------------------------------------------------------------------
    const ENEMY_HOTSPOTS = [
      // Inner City Core & Ambush Corners (Always inside even final shrink!)
      { x:  20.5, y: 0.0, z:  24.5, role: 'rusher' },   // Metro Cafe Storefront
      { x:  29.0, y: 0.0, z:  22.5, role: 'assault' },  // Metro Cafe Bar
      { x: -19.5, y: 4.2, z: -29.0, role: 'sniper' },   // Command HQ 2F Window N
      { x: -19.5, y: 4.2, z: -22.5, role: 'assault' },  // Command HQ 2F Window S
      { x: -25.0, y: 0.0, z: -25.0, role: 'rusher' },   // Command HQ 1F Lobby
      { x:  37.5, y: 3.2, z: -29.0, role: 'sniper' },   // Warehouse 2F Catwalk
      { x:  26.0, y: 0.0, z: -25.0, role: 'heavy' },    // Warehouse Loading Bay
      { x: -27.0, y: 4.2, z:  32.0, role: 'sniper' },   // Precinct 2F Sniper Window
      { x: -34.0, y: 0.0, z:  31.0, role: 'assault' },  // Precinct Booking Desk
      { x:  16.0, y: 0.0, z:  -6.0, role: 'rusher' },   // East Crossroad L-Ambush
      { x: -16.0, y: 0.0, z:   6.0, role: 'assault' },  // West Crossroad L-Ambush
      { x:   8.0, y: 0.0, z: -38.0, role: 'heavy' },    // North Avenue Barrier
      { x:  -8.0, y: 0.0, z:  36.0, role: 'assault' },  // South Avenue Barrier
      // Mid-Ring Watchtowers, Hangar & Bunkers (R = 65m..260m)
      { x:  52.0, y: 3.2, z:  63.0, role: 'sniper' },   // Hangar Control Room
      { x:  40.0, y: 0.0, z:  66.0, role: 'heavy' },    // Hangar Floor
      { x: 118.0, y: 4.6, z:   0.0, role: 'sniper' },   // East Sniper Watchtower
      { x:-118.0, y: 4.6, z:   0.0, role: 'sniper' },   // West Sniper Watchtower
      { x:   0.0, y: 4.6, z:-148.0, role: 'sniper' },   // North Sniper Watchtower
      { x:   0.0, y: 4.6, z: 148.0, role: 'sniper' },   // South Sniper Watchtower
      { x:  74.0, y: 0.0, z:  30.0, role: 'rusher' },   // Container Yard E
      { x: -64.0, y: 0.0, z: -52.0, role: 'assault' },  // Container Yard NW
      { x: 190.0, y: 0.0, z: 110.0, role: 'heavy' },    // SE Concrete Bunker
      { x:-190.0, y: 0.0, z: 110.0, role: 'assault' },  // SW Concrete Bunker
      { x: 190.0, y: 0.0, z:-110.0, role: 'assault' },  // NE Concrete Bunker
      { x:-190.0, y: 0.0, z:-110.0, role: 'rusher' },   // NW Concrete Bunker
      { x: 250.0, y: 0.0, z:   0.0, role: 'heavy' },    // East Highway Bunker
      { x:-250.0, y: 0.0, z:   0.0, role: 'heavy' },    // West Highway Bunker
      { x:   0.0, y: 0.0, z: 250.0, role: 'assault' },  // South Highway Bunker
      { x:   0.0, y: 0.0, z:-250.0, role: 'assault' },  // North Highway Bunker
      // Outer 2x / 4x District Checkpoints & Container Mazes (R = 360m..1050m)
      { x: 350.0, y: 0.0, z:  90.0, role: 'sniper' },
      { x:-350.0, y: 0.0, z: -90.0, role: 'heavy' },
      { x:  90.0, y: 0.0, z: 350.0, role: 'assault' },
      { x: -90.0, y: 0.0, z:-350.0, role: 'rusher' },
      { x: 520.0, y: 0.0, z:-160.0, role: 'heavy' },
      { x:-520.0, y: 0.0, z: 160.0, role: 'sniper' },
      { x:  14.0, y: 0.0, z: 540.0, role: 'assault' },
      { x: -14.0, y: 0.0, z: 610.0, role: 'rusher' },
      { x:  38.0, y: 0.0, z: 430.0, role: 'sniper' },
      { x: -38.0, y: 0.0, z: 360.0, role: 'heavy' },
      { x: 780.0, y: 0.0, z: 220.0, role: 'assault' },
      { x:-780.0, y: 0.0, z:-220.0, role: 'heavy' },
      { x:  18.0, y: 0.0, z: 1240.0, role: 'assault' },
      { x: -18.0, y: 0.0, z: 1120.0, role: 'rusher' },
      { x:  44.0, y: 0.0, z:  960.0, role: 'sniper' }
    ];

    function pickSafeHotspot(maxRadius, avoidPos) {
      const capR = Math.max(42, (maxRadius || 350) - 8);
      const valid = ENEMY_HOTSPOTS.filter(h => {
        const r = Math.hypot(h.x, h.z);
        if (r > capR) return false;
        if (avoidPos && Math.hypot(h.x - avoidPos.x, h.z - avoidPos.z) < 15) return false;
        return true;
      });
      const pool = valid.length ? valid : ENEMY_HOTSPOTS.slice(0, 12);
      return pool[Math.floor(Math.random() * pool.length)];
    }

    function spawnBossReinforcements(count = 2) {
      if (fps.pvpDuelMode) return;
      for (let i = 0; i < count; i++) {
        const hs = pickSafeHotspot(46, fps.pos);
        const role = i === 0 ? 'heavy' : 'rusher';
        const st = ROLE_STATS[role];
        worldBots.push({
          id: worldBots.length, x: hs.x, y: hs.y, z: hs.z, role,
          hp: st.hp, maxHp: st.hp, alive: true, stunTimer: 0, garrisonIdx: -1, boundSlot: null
        });
      }
      pushKillFeed(`보스 정예 증원 ${count}명 투입!`, 'obj');
      updateFPSHud();
    }

    // -----------------------------------------------------------------------
    // v17.0 LIVE ROTATING BUILDING BREACH & CLEAR OBJECTIVES (ALL 5 BUILDINGS!)
    // -----------------------------------------------------------------------
    const BREACH_SITES = [
      {
        name: '메트로 글래스 카페', x: 25, y: 0.1, z: 26, r: 9.5,
        defenders: [
          { x: 20.5, y: 0, z: 24.5, role: 'rusher' },
          { x: 29.0, y: 0, z: 22.5, role: 'assault' },
          { x: 26.0, y: 0, z: 28.0, role: 'assault' },
          { x: 21.5, y: 0, z: 30.5, role: 'heavy' }
        ]
      },
      {
        name: '지휘 본부 2F', x: -23, y: 4.2, z: -26, r: 8.5,
        defenders: [
          { x: -19.5, y: 4.2, z: -29.0, role: 'sniper' },
          { x: -19.5, y: 4.2, z: -22.5, role: 'assault' },
          { x: -25.0, y: 0.0, z: -24.5, role: 'rusher' },
          { x: -26.5, y: 0.0, z: -28.5, role: 'heavy' }
        ]
      },
      {
        name: '물류 창고', x: 28, y: 0.1, z: -28, r: 10.5,
        defenders: [
          { x: 37.5, y: 3.2, z: -29.0, role: 'sniper' },
          { x: 25.0, y: 0.0, z: -23.5, role: 'rusher' },
          { x: 30.5, y: 0.0, z: -31.5, role: 'assault' },
          { x: 27.5, y: 0.0, z: -27.5, role: 'heavy' }
        ]
      },
      {
        name: '전술 경찰서 2F', x: -33, y: 4.2, z: 33, r: 9.5,
        defenders: [
          { x: -27.0, y: 4.2, z: 31.0, role: 'sniper' },
          { x: -27.0, y: 4.2, z: 36.0, role: 'assault' },
          { x: -34.0, y: 0.0, z: 30.0, role: 'rusher' },
          { x: -36.0, y: 0.0, z: 37.0, role: 'heavy' }
        ]
      },
      {
        name: '산업 격납고', x: 42, y: 0.1, z: 65, r: 11.5,
        defenders: [
          { x: 52.0, y: 3.2, z: 63.0, role: 'sniper' },
          { x: 38.5, y: 0.0, z: 62.5, role: 'rusher' },
          { x: 44.0, y: 0.0, z: 68.5, role: 'assault' },
          { x: 40.0, y: 0.0, z: 66.0, role: 'heavy' }
        ]
      }
    ];

    const breachOp = { siteIdx: 0, progress: 0, beaconGrp: null, ringMesh: null };
    function setupBreachBeacon() {
      if (breachOp.beaconGrp) scene.remove(breachOp.beaconGrp);
      const grp = new THREE.Group();
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.45, 36, 12, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })
      );
      beam.position.y = 18;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(2.6, 3.1, 32),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false })
      );
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.09;
      grp.add(beam, ring);
      scene.add(grp);
      breachOp.beaconGrp = grp;
      breachOp.ringMesh = ring;
      syncBreachBeaconPos();
    }
    function syncBreachBeaconPos() {
      const s = BREACH_SITES[breachOp.siteIdx % BREACH_SITES.length];
      if (breachOp.beaconGrp) {
        breachOp.beaconGrp.position.set(s.x, s.y, s.z);
        breachOp.beaconGrp.visible = !fps.pvpDuelMode;
      }
    }
    function deployGarrisonForSite(siteIdx) {
      const site = BREACH_SITES[siteIdx % BREACH_SITES.length];
      site.defenders.forEach((d) => {
        const st = ROLE_STATS[d.role] || ROLE_STATS.assault;
        worldBots.push({
          id: worldBots.length, x: d.x, y: d.y, z: d.z, role: d.role,
          hp: st.hp, maxHp: st.hp, alive: true, stunTimer: 0, garrisonIdx: 1, boundSlot: null
        });
      });
    }

    // 도시 맵의 총기 상자 위치 (중심가)
    const LOOT_SPOTS = [
      [ 20,  20], [-20, -20], [ 34, -22], [-34,  22],
      [ 66,  36], [ 66, -36], [-66,  40], [-66, -40],
      [ 36,  72], [-36,  72], [ 40, -72], [-40, -72],
      [ 96,  86], [-96,  86], [ 96, -86], [-96, -86]
    ];

    function placeGunChests() {
      if (arenaSystem && arenaSystem.isRide) return;
      if (arenaSystem && arenaSystem.isStage) { stage.placeChests(); return; }
      if (arenaSystem && arenaSystem.isSector8) {
        const sp = arenaSystem.getPlayerSpawn(), h = sp.heading;
        loot.addChest(sp.x + Math.sin(h) * 6 + Math.cos(h) * 3.6, sp.z + Math.cos(h) * 6 - Math.sin(h) * 3.6, h + Math.PI);
        arenaSystem.getRooms().forEach(rm => { if (rm.id > 0) loot.addChest(rm.cx - 4, rm.cz - 4, Math.random() * 6.28); });
        return;
      }
      const R = arenaSystem ? arenaSystem.ARENA_RADIUS : 720;
      loot.addChest(-3.6, R - 63, 0); // 시작 지점 바로 앞
      LOOT_SPOTS.forEach(([x, z]) => loot.addChest(x, z, Math.random() * 6.28));
      [0.45, 0.72].forEach((q, k) => { for (let i = 0; i < 8; i++) { const a = (i + k * 0.5) / 8 * Math.PI * 2; loot.addChest(Math.cos(a) * R * q, Math.sin(a) * R * q, -a); } });
    }

    function buildShootingTargets() {
      while (targetGroup.children.length) targetGroup.remove(targetGroup.children[0]);
      enemies.forEach(e => disposeEnemyRig(e.rig));
      while (enemyGroup.children.length) enemyGroup.remove(enemyGroup.children[0]);
      while (dropGroup.children.length) dropGroup.remove(dropGroup.children[0]);
      targets.length = 0; hitMeshes.length = 0;
      enemies.length = 0; enemyHitMeshes.length = 0;
      supplyDrops.length = 0; loot.clear(); enemyAI.clear();

      // 1) Interactive Targets around Arena (Urban Warzone only — Sector-8 has its own 8 bespoke rooms!)
      const isStageMap = bareArena();
      if (!isStageMap && (!arenaSystem || !arenaSystem.isSector8)) {
        for (let i = -2; i <= 2; i++) addTarget('bullseye', i * 4.5, 0, -44, 0);
        for (let i = -1; i <= 1; i++) addTarget('steel', i * 6.0, 0, -54, 0);
        addTarget('barrel', -13, 0, -48, 0); addTarget('barrel', 13, 0, -48, 0);
        addTarget('moving', 0, 0, -68, 0, { speed: 1.7 });
        [[14, 22, 'barrel', 0], [-14, -22, 'barrel', 0], [28, -16, 'barrel', 0], [-22, 33, 'barrel', 0],
         [42, 52, 'barrel', 0], [52, 14, 'steel', -Math.PI / 2], [-52, -14, 'steel', Math.PI / 2],
         [0, 56, 'moving', Math.PI], [82, 82, 'barrel', 0], [-82, 82, 'barrel', 0]].forEach(([x, z, t, yaw]) => addTarget(t, x, 0, z, yaw));
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          addTarget('drone', Math.cos(a) * 78, 8.2 + (i % 2) * 2.5, Math.sin(a) * 78, -a, { speed: 1.2 + (i % 3) * 0.2 });
        }
      }

      // 2) Populate 100~500 (Sector-8) or 200/400 (Urban) Real Combatants + 24 Active 3D Rig Streaming Pool!
      breachOp.siteIdx = 0;
      breachOp.progress = 0;
      populateWorldBots();
      if (arenaSystem && arenaSystem.isRide) { if (breachOp.beaconGrp) breachOp.beaconGrp.visible = false; return; } // 지프 스테이지의 적은 ride-run.js 가 따로 만든다
      const poolRoles = ['assault', 'rusher', 'sniper', 'heavy'];
      if (kindRigs()) Object.entries(kindRigs()).forEach(([kind, n]) => { for (let i = 0; i < n; i++) createKindSlot(kind); });
      else for (let i = 0; i < MAX_ACTIVE_3D_BOTS; i++) {
        createPooledRigSlot(poolRoles[i % poolRoles.length]);
      }
      if (!isStageMap && (!arenaSystem || !arenaSystem.isSector8)) setupBreachBeacon();
      else if (breachOp.beaconGrp) breachOp.beaconGrp.visible = false;

      // 3) 총기 상자: 시작 지점과 각 구역 (적을 처치해도 총이 떨어진다)
      placeGunChests();
      // 4) 6 Tactical Medkit / Armor Crates around Cover (HP & Armor ONLY — Ammo must be bought with Points!)
      if (isStageMap) { /* 회복품은 의무실과 방 클리어 보상으로만 나온다 */ }
      else if (!arenaSystem || !arenaSystem.isSector8) {
        [[18, -18], [-18, 18], [58, 0], [-58, 0], [0, 62], [0, -76]].forEach(([x, z]) => spawnSupplyCrate(x, z, false));
      } else if (arenaSystem.getRooms) {
        arenaSystem.getRooms().forEach(rm => spawnSupplyCrate(rm.cx + 3.5, rm.cz + 3.5, false));
      }
    }

    // 총을 손에 든다. 같은 종류를 이미 갖고 있었다면 이전 등급·스킬을 돌려준다
    function takeGun(wId, gun) {
      const old = fps.ownedWeapons.has(wId) ? { wId, gun: fps.guns[wId] } : null;
      fps.ownedWeapons.add(wId);
      fps.guns[wId] = window.ApexWeaponSkills.copyGun(gun); skills.learn(gun);
      fps.mags[wId] = getWeaponMods(wId).magSize;
      equipWeapon(wId, true);
      return old;
    }

    /* -----------------------------------------------------------------------
       4. REAL BALLISTIC BULLETS, WALL-ALIGNED DECALS, BOUNCING SHELLS & EXPLOSIONS
       ----------------------------------------------------------------------- */
    const activeBullets = [], activeRockets = [], smokePuffs = [], fireballs = [];
    const shrapnel = [], shockRings = [], waterDrops = [], shellCasings = [], bulletHoles = [];
    const activeGrenades = [], plantedC4s = [], smokeClouds = [], reconDomes = [];

    const UTIL_CATALOG = [
      { id: 'frag',  key: 'G', name: '세열 수류탄', price: 45, max: 5, imgKey: 'u_frag' },
      { id: 'recon', key: 'Z', name: '정찰 펄스',   price: 55, max: 4, imgKey: 'u_recon' }
    ];

    const _projV = new THREE.Vector3();
    function spawnDamageNumber(worldPos, dmg, isHead = false, isKill = false, color = '', isCrit = false) {
      const layer = document.getElementById('fps-dmg-layer');
      if (!layer || !worldPos || (color && layer.childElementCount > 26)) return;
      _projV.copy(worldPos);
      _projV.y += 0.22;
      _projV.project(camera);
      if (_projV.z > 1) return;
      const sx = (_projV.x * 0.5 + 0.5) * window.innerWidth + (Math.random() - 0.5) * 18;
      const sy = (-_projV.y * 0.5 + 0.5) * window.innerHeight + (Math.random() - 0.5) * 12;
      const el = document.createElement('div');
      el.className = 'dmg-float' + (isHead ? ' crit' : '') + (isKill ? ' kill' : '');
      el.textContent = isKill
        ? (isHead ? `☠ ${Math.round(dmg)}!` : `☠ ${Math.round(dmg)}`)
        : (isHead ? `헤드샷 ${Math.round(dmg)}!` : `${Math.round(dmg)}`);
      el.style.left = `${sx.toFixed(1)}px`;
      el.style.top = `${sy.toFixed(1)}px`;
      if (color && !isKill) { el.style.color = color; el.classList.add('skill'); }
      if (isCrit) { el.classList.add('lucky'); el.textContent = `${isHead ? '헤드샷 ' : ''}치명타 ${Math.round(dmg)}!`; }
      layer.appendChild(el);
      setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 640);
    }

    let sectorCalloutTimer = null;
    function showSectorCallout(eyebrow, title, sub = '', kind = '') {
      const wrap = document.getElementById('fps-sector-callout');
      if (!wrap) return;
      const eb = document.getElementById('sc-eyebrow');
      const tt = document.getElementById('sc-title');
      const sb = document.getElementById('sc-sub');
      if (eb) eb.textContent = eyebrow || '';
      if (tt) tt.textContent = title || '';
      if (sb) sb.textContent = sub || '';
      wrap.classList.remove('show', 'warn', 'clear');
      if (kind) wrap.classList.add(kind);
      void wrap.offsetWidth;
      wrap.classList.add('show');
      if (sectorCalloutTimer) clearTimeout(sectorCalloutTimer);
      sectorCalloutTimer = setTimeout(() => { wrap.classList.remove('show'); }, 3250);
    }

    function flashArmorySpend(cost) {
      const el = document.getElementById('armory-pts-delta');
      if (!el || !cost) return;
      el.textContent = `-${cost} P`;
      el.classList.remove('pop');
      void el.offsetWidth;
      el.classList.add('pop');
    }

    function triggerEndCinematic(outcome) {
      fps.mouseDown = false;
      fps.ads = false;
      fps.paused = false;
      closePauseMenu(true);
      closeArmory(true);
      if (outcome === 'wasted') {
        fps.deathCineTimer = 1.25;
        if (sfx && sfx.playDeathFlatline) sfx.playDeathFlatline();
        const dv = document.getElementById('fps-death-vignette');
        if (dv) dv.classList.add('active');
        if (typeof document !== 'undefined' && document.body) document.body.classList.add('death-cine');
      } else if (outcome === 'victory') {
        fps.victoryCineTimer = 1.10;
        if (sfx && sfx.playVictoryFanfare) sfx.playVictoryFanfare();
      }
    }

    function triggerBossArrivalFX() {
      if (sfx && sfx.playBossArrival) sfx.playBossArrival();
      fps.camShake = Math.min(0.32, fps.camShake + 0.16);
      showSectorCallout('⚠ FINAL BOSS ALERT', 'APEX VALKYRIE MK-II 출현!', '주황색 터빈 약점(2× 치명타)을 집중 타격하라!', 'warn');
    }

    function pushKillFeed(text, kind = '') {
      const kf = document.getElementById('fps-killfeed');
      if (!kf) return;
      const line = document.createElement('div');
      line.className = 'kf-line' + (kind ? ` ${kind}` : '');
      line.textContent = text;
      kf.appendChild(line);
      while (kf.children.length > 5) kf.removeChild(kf.firstChild);
      setTimeout(() => { if (line.parentNode) line.parentNode.removeChild(line); }, 3450);
    }

    function showDirectionalDamage(attackerPos) {
      if (!attackerPos) return;
      const dx = attackerPos.x - fps.pos.x;
      const dz = attackerPos.z - fps.pos.z;
      const fwdX = -Math.sin(fps.yaw), fwdZ = -Math.cos(fps.yaw);
      const rgtX =  Math.cos(fps.yaw), rgtZ = -Math.sin(fps.yaw);
      const localF = dx * fwdX + dz * fwdZ;
      const localR = dx * rgtX + dz * rgtZ;
      fps.dirDmgAngle = Math.atan2(localR, localF);
      fps.dirDmgTimer = 0.85;
      const arc = document.getElementById('fps-dir-dmg');
      if (arc) {
        arc.style.transform = `rotate(${(fps.dirDmgAngle * 180 / Math.PI).toFixed(1)}deg)`;
        arc.style.opacity = '1';
      }
    }

    function isLineBlockedBySmoke(p1, p2) {
      if (!smokeClouds.length) return false;
      const abX = p2.x - p1.x, abY = p2.y - p1.y, abZ = p2.z - p1.z;
      const abLenSq = abX * abX + abY * abY + abZ * abZ || 1;
      for (let i = 0; i < smokeClouds.length; i++) {
        const sc = smokeClouds[i];
        const t = Math.max(0, Math.min(1, ((sc.pos.x - p1.x) * abX + (sc.pos.y - p1.y) * abY + (sc.pos.z - p1.z) * abZ) / abLenSq));
        const cx = p1.x + abX * t - sc.pos.x;
        const cy = p1.y + abY * t - sc.pos.y;
        const cz = p1.z + abZ * t - sc.pos.z;
        if (cx * cx + cy * cy + cz * cz <= sc.radius * sc.radius) return true;
      }
      return false;
    }

    function shatterNearbyGlass(center, radius) {
      if (!arenaSystem || !arenaSystem.damageCoverMesh || !getWorldRaycastTargets) return;
      const envT = getWorldRaycastTargets();
      let broke = false;
      for (let i = 0; i < envT.length; i++) {
        const m = envT[i];
        const cb = m.userData && m.userData.coverBox;
        if (cb && cb.isGlass && !cb.broken) {
          const d = Math.hypot(cb.cx - center.x, (cb.baseY + 1) - center.y, cb.cz - center.z);
          if (d <= radius) {
            arenaSystem.damageCoverMesh(m, 999, new THREE.Vector3(cb.cx, cb.baseY + 1, cb.cz), new THREE.Vector3(cb.cx - center.x, 0.3, cb.cz - center.z).normalize());
            broke = true;
          }
        }
      }
      if (broke && sfx) sfx.playGlassShatter();
    }

    function throwUtility(type) {
      if (!fps.active || fps.armoryOpen) return false;
      if ((fps.utilities[type] || 0) <= 0) { if (sfx) sfx.playDryFire(); return false; }
      fps.utilities[type]--;
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
      const origin = camera.position.clone().addScaledVector(dir, 0.75);
      const vel = dir.multiplyScalar(type === 'smoke' ? 21 : 25);
      vel.y += 4.2;

      const colorMap = { frag: 0x3f6212, flash: 0xe2e8f0, smoke: 0x38bdf8 };
      const gGrp = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 0.16, 10),
        new THREE.MeshStandardMaterial({ color: colorMap[type] || 0x475569, metalness: 0.4, roughness: 0.45 })
      );
      const glow = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 8, 6),
        new THREE.MeshBasicMaterial({ color: type === 'frag' ? 0xff4d4d : (type === 'flash' ? 0xfef08a : 0x38bdf8) })
      );
      glow.position.y = 0.09;
      gGrp.add(body, glow);
      gGrp.position.copy(origin);
      scene.add(gGrp);

      activeGrenades.push({
        type, mesh: gGrp, pos: origin, vel,
        fuse: type === 'flash' ? 1.05 : (type === 'smoke' ? 1.15 : 1.75),
        bounced: false
      });
      if (sfx) sfx.playKnifeSlash();
      fps.recoilKick = Math.min(0.16, fps.recoilKick + 0.09);
      updateFPSHud();
      return true;
    }

    function triggerC4() {
      if (!fps.active || fps.armoryOpen) return false;
      if (plantedC4s.length > 0) {
        // Detonate ALL planted C4 charges with massive tactical breach shockwave!
        while (plantedC4s.length) {
          const c = plantedC4s.pop();
          scene.remove(c.mesh);
          shatterNearbyGlass(c.pos, 15);
          spawnVolumetricExplosion(c.pos, 14, true);
          enemies.forEach(e => {
            if (!e.alive) return;
            const d = e.pos.distanceTo(c.pos);
            if (d <= 14) damageEnemy(e, Math.round(280 * (1 - d / 17)), false, c.pos, false, e.pos.clone().sub(c.pos).normalize(), 16, 'C4 폭파');
          });
        }
        updateFPSHud();
        return true;
      }
      if ((fps.utilities.c4 || 0) <= 0) { if (sfx) sfx.playDryFire(); return false; }
      fps.utilities.c4--;
      raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
      const envT = getWorldRaycastTargets ? getWorldRaycastTargets() : [];
      const hits = envT.length ? hitWalls(raycaster, envT) : [];
      let plantPos;
      if (hits.length && hits[0].distance <= 11.0) {
        plantPos = hits[0].point.clone().addScaledVector(raycaster.ray.direction, -0.08);
      } else {
        const fwd = raycaster.ray.direction.clone();
        const tx = fps.pos.x + fwd.x * 4.5, tz = fps.pos.z + fwd.z * 4.5;
        const fy = arenaSystem ? arenaSystem.getFloorHeightAt(tx, tz, fps.pos.y).y : 0;
        plantPos = new THREE.Vector3(tx, fy + 0.08, tz);
      }
      const cGrp = new THREE.Group();
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.11, 0.20), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 }));
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2222 }));
      led.position.set(0, 0.07, 0);
      cGrp.add(pack, led);
      cGrp.position.copy(plantPos);
      scene.add(cGrp);
      plantedC4s.push({ mesh: cGrp, blinkMesh: led, pos: plantPos });
      if (sfx) sfx.playC4Beep();
      pushKillFeed('C4 설치 완료 — [E] 재입력으로 원격 폭파!', 'obj');
      updateFPSHud();
      return true;
    }

    function triggerReconPulse() {
      if (!fps.active || fps.armoryOpen) return false;
      if ((fps.utilities.recon || 0) <= 0) { if (sfx) sfx.playDryFire(); return false; }
      fps.utilities.recon--;
      fps.reconTimer = 9.0;
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(1.0, 24, 16),
        new THREE.MeshBasicMaterial({ color: 0x00f5d4, transparent: true, opacity: 0.26, wireframe: true, depthWrite: false })
      );
      dome.position.copy(fps.pos);
      scene.add(dome);
      reconDomes.push({ mesh: dome, pos: fps.pos.clone(), radius: 1, maxRadius: 95, life: 1.15, maxLife: 1.15 });
      if (sfx) sfx.playReconPulse();
      pushKillFeed('정찰 펄스 가동 — 9초간 벽 투시 활성', 'obj');
      updateFPSHud();
      return true;
    }

    function triggerKnifeSlash() {
      if (!fps.active || fps.armoryOpen || fps.paused || fps.deathCineTimer > 0 || fps.knifeCd > 0) return false;
      fps.knifeCd = KNIFE_CD;
      fps.knifeTimer = KNIFE_SWING; fps.knifeDir = -fps.knifeDir;
      return knifeStrike({ dmg: KNIFE_DMG, range: 3.6, cone: 0.45, name: '전술 나이프' });
    }
    const KNIFE_CD = 0.8, KNIFE_SWING = 0.34; // 나이프를 다시 휘두르기까지의 시간과 한 번 휘두르는 동작 시간 (초)
    const KNIFE_DMG = 45; // 나이프 1회 피해. 일반 적은 2번, 중장갑은 4번 베어야 쓰러진다
    // 앞쪽 부채꼴을 베는 근접 공격. 나이프와 쌍검이 같이 쓴다
    function knifeStrike({ dmg, range, cone, name }) {
      fps.fovKick = Math.min(10, fps.fovKick + 4.5);
      if (sfx) sfx.playKnifeSlash();

      // Shatter glass OR physically knock flying any rigid-body prop in front of Knife Slash!
      raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
      const envT = getWorldRaycastTargets ? getWorldRaycastTargets() : [];
      const physT = (physicsWorld && physicsWorld.getRaycastMeshes) ? physicsWorld.getRaycastMeshes() : [];
      const meleeTargets = envT.concat(physT);
      const gHits = meleeTargets.length ? raycaster.intersectObjects(meleeTargets, false) : [];
      if (gHits.length && gHits[0].distance <= 3.3) {
        const h = gHits[0];
        if (h.object.userData && h.object.userData.physicsBody && physicsWorld) {
          physicsWorld.hitBodyWithBullet(h.object.userData.physicsBody, h.point, raycaster.ray.direction, 135, 45);
          spawnSurfaceImpact(h.point, h.object.userData.surfaceMat || 'wood', new THREE.Vector3(0, 1, 0));
        } else if (arenaSystem && arenaSystem.damageCoverMesh) {
          const r = arenaSystem.damageCoverMesh(h.object, 999, h.point, raycaster.ray.direction);
          if (r.isGlass && r.destroyed && sfx) sfx.playGlassShatter();
        }
      }

      // Close-range lethal melee lunge cone (3.6m)!
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
      let hitAny = false;
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!e.alive) continue;
        const eCenter = new THREE.Vector3(e.pos.x, e.pos.y + 1.15, e.pos.z);
        const toE = eCenter.sub(fps.pos);
        const dist = toE.length();
        const size = Math.max(0, ((e.rig && e.rig.stature) || 1) - 1) * 1.6; // 덩치가 큰 적은 몸통 두께만큼 더 멀리서 닿는다
        if (dist <= range + size && toE.normalize().dot(fwd) > cone && (!fps.dual || !wallBetween(fps.pos, new THREE.Vector3(e.pos.x, e.pos.y + 1.15, e.pos.z)))) {
          damageEnemy(e, dmg, false, new THREE.Vector3(e.pos.x, e.pos.y + 1.2, e.pos.z), false, fwd, 14.0, name);
          if (!e.alive && stage.active && stage.STAGE.knifeHeal && fps.hp < fps.maxHp) { fps.hp = Math.min(fps.maxHp, fps.hp + stage.STAGE.knifeHeal); skillRing(new THREE.Vector3(e.pos.x, 0.3, e.pos.z), 0x4ade80, 12); pushKillFeed(`🔪 마무리 일격 · 체력 +${stage.STAGE.knifeHeal}`, 'obj'); updateFPSHud(); }
          hitAny = true;
        }
      }
      if (fps.pvpDuelMode && mpRival.active && mpRival.alive) {
        const rCenter = new THREE.Vector3(mpRival.pos.x, mpRival.pos.y + 1.15, mpRival.pos.z);
        const toR = rCenter.sub(fps.pos);
        if (toR.length() <= 3.6 && toR.normalize().dot(fwd) > 0.45) {
          if (sfx) sfx.playHit('hit');
          flashHitMarker(false);
          if (onHitRival) onHitRival(KNIFE_DMG, false);
          hitAny = true;
        }
      }
      if (hitAny) fps.camShake = Math.min(0.18, fps.camShake + 0.08);
      return true;
    }

    function buyUtility(utilId) {
      const u = UTIL_CATALOG.find(x => x.id === utilId);
      if (!u) return false;
      if ((fps.utilities[utilId] || 0) >= u.max) return false;
      const curPts = getPoints ? getPoints() : 0;
      if (curPts < u.price) return false;
      if (onSpendPoints && !onSpendPoints(u.price)) return false;
      fps.utilities[utilId] = (fps.utilities[utilId] || 0) + 1;
      if (sfx) sfx.playPurchase();
      updateFPSHud();
      renderArmoryGrid();
      return true;
    }

    const bulletGeo = new THREE.CylinderGeometry(0.012, 0.016, 0.22, 6); bulletGeo.rotateX(Math.PI / 2);
    const bulletMat = new THREE.MeshBasicMaterial({ color: 0xffdf85 });
    const enemyBulletMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
    const trailGeo  = new THREE.CylinderGeometry(0.008, 0.002, 1.45, 5); trailGeo.rotateX(Math.PI / 2);
    const trailMat  = new THREE.MeshBasicMaterial({ color: 0xffc864, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false });
    const enemyTrailMat = new THREE.MeshBasicMaterial({ color: 0xff2a3c, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });

    const puffGeo   = new THREE.DodecahedronGeometry(0.65, 1);
    const sparkGeo  = new THREE.BoxGeometry(0.09, 0.09, 0.28);
    const dropGeo   = new THREE.SphereGeometry(0.085, 6, 5);
    const dropMat   = new THREE.MeshPhysicalMaterial({ color: 0xdcf4ff, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.88, clearcoat: 1.0 });
    const plumeGeo  = new THREE.ConeGeometry(0.34, 1.5, 8);
    const rippleGeo = new THREE.RingGeometry(0.18, 0.30, 20); rippleGeo.rotateX(-Math.PI / 2);
    // Flat decal geometry facing +Z so quaternion.setFromUnitVectors((0,0,1), worldNormal) aligns flush to ANY wall OR floor!!
    const decalGeo  = new THREE.CircleGeometry(0.095, 10);
    const holeMat   = new THREE.MeshBasicMaterial({ color: 0x0b0d11, transparent: true, opacity: 0.86, depthWrite: false, side: THREE.DoubleSide });
    const craterGeo = new THREE.CircleGeometry(2.6, 18); craterGeo.rotateX(-Math.PI / 2);
    const craterMat = new THREE.MeshBasicMaterial({ color: 0x101114, transparent: true, opacity: 0.78, depthWrite: false });
    const brassShellGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.032, 6);
    const redShellGeo   = new THREE.CylinderGeometry(0.012, 0.012, 0.052, 7);
    const brassShellMat = new THREE.MeshStandardMaterial({ color: 0xe5b442, metalness: 0.92, roughness: 0.22 });
    const redShellMat   = new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.2, roughness: 0.45 });
    const _zAxis = new THREE.Vector3(0, 0, 1);

    function spawnSmokePuff(pos, vel, startScale, endScale, life, colorHex, opacity = 0.58) {
      const m = new THREE.Mesh(puffGeo, new THREE.MeshStandardMaterial({
        color: colorHex, roughness: 1.0, metalness: 0.0, transparent: true, opacity, depthWrite: false
      }));
      m.position.copy(pos); m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      m.scale.setScalar(startScale); scene.add(m);
      smokePuffs.push({ mesh: m, vel, startScale, endScale, life, maxLife: life, startOp: opacity });
    }

    function spawnVolumetricExplosion(pos, radius, triggerChain = true, opts = {}) {
      const distToCam = pos.distanceTo(camera.position);
      fps.camShake = Math.min(0.45, fps.camShake + Math.max(0.04, (1.0 - distToCam / 95) * 0.38));
      blastLight.position.set(pos.x, pos.y + 2.2, pos.z); blastLight.intensity = 18.0; blastLightTimer = 0.28;
      playExplosionSfx(distToCam, pos);

      if (pos.y <= 0.8 && getRoadPuddleWetness(pos.x, pos.z) > 0.14) {
        spawnWaterSplash(new THREE.Vector3(pos.x, 0.05, pos.z), 3.0);
      }

      const firePalette = [0xfff6cc, 0xffc83b, 0xff771a, 0xd9380a];
      for (let i = 0; i < 16; i++) {
        const fm = new THREE.Mesh(puffGeo, new THREE.MeshBasicMaterial({
          color: firePalette[i % 4], transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        const ang = Math.random() * Math.PI * 2, r = Math.random() * 1.4, s0 = 0.6 + Math.random() * 0.9;
        fm.position.set(pos.x + Math.cos(ang) * r, pos.y + 0.4 + Math.random() * 1.2, pos.z + Math.sin(ang) * r);
        fm.scale.setScalar(s0); scene.add(fm);
        fireballs.push({ mesh: fm, vel: new THREE.Vector3(Math.cos(ang) * (2.5 + Math.random() * 5.5), 4.5 + Math.random() * 7.5, Math.sin(ang) * (2.5 + Math.random() * 5.5)), startScale: s0, endScale: 2.8 + Math.random() * 3.4, life: 0.34 + Math.random() * 0.32, maxLife: 0.66 });
      }
      for (let i = 0; i < 22; i++) {
        const ang = Math.random() * Math.PI * 2, r = Math.random() * 2.4;
        spawnSmokePuff(new THREE.Vector3(pos.x + Math.cos(ang) * r, pos.y + 0.6 + Math.random() * 2.0, pos.z + Math.sin(ang) * r), new THREE.Vector3(Math.cos(ang) * (1.2 + Math.random() * 3.2), 3.2 + Math.random() * 6.2, Math.sin(ang) * (1.2 + Math.random() * 3.2)), 0.9 + Math.random() * 0.9, 4.5 + Math.random() * 4.0, 1.5 + Math.random() * 1.2, i % 3 === 0 ? 0x1e2024 : 0x3a3d42, 0.68);
      }
      for (let i = 0; i < 26; i++) {
        const sm = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xffe49e : 0xff7b22 }));
        sm.position.set(pos.x, pos.y + 0.5, pos.z);
        const ang = Math.random() * Math.PI * 2, spd = 8 + Math.random() * 18;
        scene.add(sm); shrapnel.push({ mesh: sm, vel: new THREE.Vector3(Math.cos(ang) * spd, 6 + Math.random() * 14, Math.sin(ang) * spd), life: 0.8 + Math.random() * 0.7 });
      }
      const ringM = new THREE.Mesh(rippleGeo, new THREE.MeshBasicMaterial({ color: 0xd8c8b0, transparent: true, opacity: 0.82, depthWrite: false, side: THREE.DoubleSide }));
      ringM.position.set(pos.x, Math.max(0.06, pos.y * 0.1), pos.z); scene.add(ringM);
      shockRings.push({ mesh: ringM, life: 0.55, maxLife: 0.55, growSpeed: 32.0 });

      if (pos.y < 1.5) {
        const cr = new THREE.Mesh(craterGeo, craterMat); cr.position.set(pos.x, 0.032, pos.z);
        scene.add(cr); bulletHoles.push(cr); if (bulletHoles.length > 84) scene.remove(bulletHoles.shift());
      }

      const fromEnemy = !!(opts && opts.fromEnemy);
      const skipEnemies = !!(opts && opts.skipEnemies) || fromEnemy;

      if (physicsWorld && physicsWorld.applyExplosionImpulse) {
        // Enemy grenades push physics props visually but pass 0 barrel-chain damage so enemies NEVER blow themselves up!
        physicsWorld.applyExplosionImpulse(pos, radius * 1.2, 290, fromEnemy ? 0 : 195);
      }
      if (!fromEnemy && arenaSystem && arenaSystem.breachWallsInRadius) {
        const breached = arenaSystem.breachWallsInRadius(pos, Math.max(6.5, radius * 0.65));
        if (breached && breached.length) {
          pushKillFeed('★ 비밀 우회로 균열 벽 폭파 개통!', 'head');
        }
      }

      if (triggerChain && !fromEnemy) {
        targets.forEach(t => { if (t.knocked) return; const wp = new THREE.Vector3(); t.hitMesh.getWorldPosition(wp); if (wp.distanceTo(pos) <= radius) damageTarget(t, 190, wp, false); });
        if (!skipEnemies) {
          enemies.forEach(e => { if (!e.alive) return; if (e.pos.distanceTo(pos) <= radius) { const dealt = damageEnemy(e, opts.damage || 240, false, pos); if (opts.onHit) opts.onHit(e, dealt); } });
        }
        if (combatDirector) {
          const re = combatDirector.getRadarEntities();
          re.pursuitCars.forEach(pc => { if (pc.alive && pc.pos.distanceTo(pos) <= radius + 2) combatDirector.damagePursuitCar(pc, 220, pos); });
          if (re.boss && re.boss.alive && re.boss.pos.distanceTo(pos) <= radius + 12) hitBossCopter(320, false, pos);
        }
      }
    }

    function spawnWaterSplash(pos, power = 1.0) {
      const dropCount = Math.min(36, Math.round(16 * power));
      for (let i = 0; i < dropCount; i++) {
        const m = new THREE.Mesh(dropGeo, dropMat);
        m.position.set(pos.x + (Math.random() - 0.5) * 0.25, pos.y + 0.08, pos.z + (Math.random() - 0.5) * 0.25);
        const ang = Math.random() * Math.PI * 2, spd = (1.1 + Math.random() * 2.8) * Math.sqrt(power), vy = (4.4 + Math.random() * 5.6) * Math.sqrt(power);
        m.scale.setScalar((0.55 + Math.random() * 1.1) * Math.min(2.0, power)); scene.add(m);
        waterDrops.push({ mesh: m, vel: new THREE.Vector3(Math.cos(ang) * spd, vy, Math.sin(ang) * spd), floorY: pos.y, life: 0.55 + Math.random() * 0.35 });
      }
      const plume = new THREE.Mesh(plumeGeo, new THREE.MeshBasicMaterial({ color: 0xe0f7ff, transparent: true, opacity: 0.72, depthWrite: false }));
      plume.position.set(pos.x, pos.y + 0.38 * power, pos.z); scene.add(plume);
      fireballs.push({ mesh: plume, vel: new THREE.Vector3(0, 1.2, 0), startScale: 0.5 * power, endScale: 1.45 * power, life: 0.26, maxLife: 0.26, isPlume: true });
      for (let r = 0; r < 2; r++) {
        const ring = new THREE.Mesh(rippleGeo, new THREE.MeshBasicMaterial({ color: 0xe8f8ff, transparent: true, opacity: 0.78 - r * 0.2, depthWrite: false, side: THREE.DoubleSide }));
        ring.position.set(pos.x, pos.y + 0.045, pos.z); scene.add(ring);
        shockRings.push({ mesh: ring, life: 0.60 + r * 0.18, maxLife: 0.60 + r * 0.18, growSpeed: (4.6 + r * 2.0) * Math.sqrt(power) });
      }
      playWaterSplashSfx(power > 1.8);
    }

    function spawnSurfaceImpact(pos, surfaceMat, worldNormal) {
      playSurfaceImpactSfx(surfaceMat, pos);
      if (surfaceMat === 'metal') {
        for (let i = 0; i < 7; i++) {
          const sm = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: 0xffe07d }));
          sm.position.copy(pos); const ang = Math.random() * Math.PI * 2; scene.add(sm);
          shrapnel.push({ mesh: sm, vel: new THREE.Vector3(Math.cos(ang) * 6, 2 + Math.random() * 5, Math.sin(ang) * 6), life: 0.25 + Math.random() * 0.2 });
        }
      } else if (surfaceMat === 'wood') {
        spawnSmokePuff(pos, new THREE.Vector3(0, 1.4, 0), 0.22, 0.85, 0.42, 0x9c7448, 0.52);
      } else {
        spawnSmokePuff(pos, new THREE.Vector3(0, 1.6, 0), 0.25, 0.95, 0.46, 0x8e9299, 0.48);
        for (let i = 0; i < 4; i++) {
          const sm = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: 0xffcb74 }));
          sm.position.copy(pos); scene.add(sm);
          shrapnel.push({ mesh: sm, vel: new THREE.Vector3((Math.random() - 0.5) * 6, 2 + Math.random() * 4, (Math.random() - 0.5) * 6), life: 0.2 });
        }
      }
      // WALL & FLOOR ALIGNED BULLET HOLE DECAL (works on vertical containers, concrete barriers AND asphalt!)
      const n = (worldNormal && worldNormal.lengthSq() > 0.01) ? worldNormal.clone().normalize() : new THREE.Vector3(0, 1, 0);
      const decal = new THREE.Mesh(decalGeo, holeMat);
      decal.position.copy(pos).addScaledVector(n, 0.025);
      decal.quaternion.setFromUnitVectors(_zAxis, n);
      scene.add(decal);
      bulletHoles.push(decal);
      if (bulletHoles.length > 84) scene.remove(bulletHoles.shift());
    }

    function ejectShellCasing(meta) {
      if (!currentVM || meta.shellType === 'none') return;
      const isRed = meta.shellType === 'shotgun_red', isHeavy = meta.shellType === 'brass_heavy';
      const m = new THREE.Mesh(isRed ? redShellGeo : brassShellGeo, isRed ? redShellMat : brassShellMat);
      if (isHeavy) m.scale.set(1.45, 1.65, 1.45);
      const wp = currentVM.ejectPos.clone(); currentVM.group.localToWorld(wp); m.position.copy(wp);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
      const vel = right.multiplyScalar(2.4 + Math.random() * 1.4).addScaledVector(up, 1.8 + Math.random() * 1.1);
      scene.add(m);
      shellCasings.push({
        mesh: m, vel, isRed, bounced: false,
        rotVel: new THREE.Vector3(12 + Math.random() * 14, 10 + Math.random() * 14, 8 + Math.random() * 10),
        life: 2.2
      });
      if (shellCasings.length > 42) scene.remove(shellCasings.shift().mesh);
    }

    function createFlyingRocketMesh() {
      const g = new THREE.Group();
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.28, 10), new THREE.MeshStandardMaterial({ color: 0x45543a, roughness: 0.5 }));
      head.rotation.x = Math.PI / 2; head.position.z = 0.24;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.52, 8), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7 }));
      body.rotation.x = Math.PI / 2;
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.42, 8), new THREE.MeshBasicMaterial({ color: 0xffaa33, blending: THREE.AdditiveBlending, depthWrite: false }));
      flame.rotation.x = -Math.PI / 2; flame.position.z = -0.44;
      g.add(head, body, flame); return g;
    }

    /* -----------------------------------------------------------------------
       5. VISCERAL AAA HIT-FEEL: 4-PRONG HITMARKERS, BLOOD/SPARK SPRAY,
          HELMET POP-OFF, ENEMY FLINCH STAGGER & KILL BANNERS!
       ----------------------------------------------------------------------- */
    let hitMarkerTimer = 0;
    const flyingHelmets = [];
    const activeTracers = [];
    const impactFlashes = [];
    const tracerBeamGeo = new THREE.CylinderGeometry(1, 0.55, 1, 5); tracerBeamGeo.rotateX(Math.PI / 2);
    const impactFlashGeo = new THREE.OctahedronGeometry(0.28, 0);
    const impactRingGeo = new THREE.RingGeometry(0.16, 0.34, 24);
    const impactLight = new THREE.PointLight(0xffcf66, 0, 14);
    scene.add(impactLight);
    let impactLightTimer = 0;
    const helmetPopGeo = new THREE.SphereGeometry(0.155, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58);
    const helmetPopMat = new THREE.MeshStandardMaterial({ color: 0x202630, roughness: 0.42, metalness: 0.62 });
    const helmetGoldMat = new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.30, metalness: 0.85 });

    function spawnTracerStreak(fromPos, toPos, colorHex = 0xffe49e, radius = 0.016, solid = false) { // solid: 밝은 벽 앞에서도 보이도록 색을 덮어 칠한다
      const dist = fromPos.distanceTo(toPos);
      if (dist < 0.35) return;
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex, transparent: true, opacity: 0.92,
        blending: solid ? THREE.NormalBlending : THREE.AdditiveBlending, depthWrite: false
      });
      const m = new THREE.Mesh(tracerBeamGeo, mat);
      m.position.copy(fromPos).add(toPos).multiplyScalar(0.5);
      m.lookAt(toPos);
      m.scale.set(radius, radius, dist);
      scene.add(m);
      activeTracers.push({ mesh: m, life: 0.075, maxLife: 0.075 });
    }

    function spawnImpactFlash(pt, isHead = false, isKill = false) {
      // Giant high-visibility 3D starburst core + dual shockwave ring right on target impact point!
      const mat = new THREE.MeshBasicMaterial({
        color: isHead ? 0xfef08a : (isKill ? 0xff4d4d : 0xffbb55),
        transparent: true, opacity: 1.0,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
      const m = new THREE.Mesh(impactFlashGeo, mat);
      m.position.copy(pt);
      m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      const s0 = isKill ? (isHead ? 3.2 : 2.5) : (isHead ? 2.4 : 1.55);
      m.scale.setScalar(s0);
      scene.add(m);
      impactFlashes.push({ mesh: m, life: isKill ? 0.14 : 0.11, maxLife: isKill ? 0.14 : 0.11, s0 });
      // Crisp expanding camera-facing 3D impact shock ring on EVERY hit!
      const ring = new THREE.Mesh(
        impactRingGeo,
        new THREE.MeshBasicMaterial({
          color: isHead ? 0xfacc15 : (isKill ? 0xff2a3c : 0xffffff),
          transparent: true, opacity: 0.96, depthWrite: false, side: THREE.DoubleSide
        })
      );
      ring.position.copy(pt);
      ring.lookAt(camera.position);
      scene.add(ring);
      shockRings.push({ mesh: ring, life: isKill ? 0.30 : 0.22, maxLife: isKill ? 0.30 : 0.22, growSpeed: isKill ? 7.8 : (isHead ? 6.2 : 4.2) });

      impactLight.position.copy(pt);
      impactLight.color.setHex(isHead ? 0xfacc15 : (isKill ? 0xff3b30 : 0xffaa33));
      impactLight.intensity = isKill ? 18.0 : (isHead ? 14.0 : 9.0);
      impactLightTimer = 0.095;
    }

    function flashHitMarker(mode = 'hit') {
      const m = (mode === true) ? 'gold' : (mode === false ? 'hit' : mode);
      const isKill = (m === 'kill' || m === 'headkill');
      const isGold = (m === 'gold' || m === 'head' || m === 'headkill');
      hitMarkerTimer = isKill ? 0.28 : (isGold ? 0.22 : 0.16);
      const hm = document.getElementById('fps-hitmarker');
      if (hm) {
        hm.classList.remove('show', 'gold', 'kill', 'pop');
        void hm.offsetWidth; // Retrigger crisp punch pop animation on every single bullet!
        hm.classList.add('show', 'pop');
        if (isGold) hm.classList.add('gold');
        if (isKill) hm.classList.add('kill');
      }
    }

    function popKillBanner(text, isGold = false) {
      const el = document.getElementById('fps-streak-banner');
      if (!el) return;
      el.textContent = text;
      el.style.color = isGold ? '#facc15' : '#ff4d5a';
      el.classList.remove('pop');
      void el.offsetWidth;
      el.classList.add('pop');
    }

    function spawnImpactBurst(pos, hitDir, isHead, isKill) {
      // MASSIVE, UNMISTAKABLE directional crimson blood plume + blazing Kevlar spark shower!
      const bloodN = isKill ? 24 : (isHead ? 18 : 12);
      const sparkN = isKill ? 16 : (isHead ? 14 : 8);
      const baseDir = hitDir ? hitDir.clone().normalize() : new THREE.Vector3(0, 0.3, 1);
      for (let i = 0; i < bloodN; i++) {
        const col = i % 3 === 0 ? 0xff1e2d : (i % 3 === 1 ? 0xdc2626 : 0x7f1d1d);
        const m = new THREE.Mesh(dropGeo, new THREE.MeshBasicMaterial({ color: col }));
        m.scale.setScalar((isKill ? 2.15 : 1.55) * (0.7 + Math.random() * 0.9));
        m.position.copy(pos);
        const spraySign = i < bloodN * 0.70 ? 1 : -0.5;
        const vel = new THREE.Vector3(
          baseDir.x * spraySign * (7 + Math.random() * 9.5) + (Math.random() - 0.5) * 6.5,
          2.8 + Math.random() * 6.5,
          baseDir.z * spraySign * (7 + Math.random() * 9.5) + (Math.random() - 0.5) * 6.5
        );
        scene.add(m);
        shrapnel.push({ mesh: m, vel, life: 0.52 + Math.random() * 0.34 });
      }
      for (let i = 0; i < sparkN; i++) {
        const sm = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: isHead ? 0xffffff : 0xffd166, depthWrite: false }));
        sm.scale.set(1.6, 1.6, 2.6);
        sm.position.copy(pos);
        const ang = Math.random() * Math.PI * 2;
        const spd = 8 + Math.random() * 14;
        scene.add(sm);
        shrapnel.push({ mesh: sm, vel: new THREE.Vector3(Math.cos(ang) * spd, 4 + Math.random() * 8.5, Math.sin(ang) * spd), life: 0.34 + Math.random() * 0.25 });
      }
      // Additive full-body impact aura flash right on the enemy so hits glow unmistakably at 80m!
      const aura = new THREE.Mesh(
        impactFlashGeo,
        new THREE.MeshBasicMaterial({
          color: isHead ? 0xfacc15 : (isKill ? 0xff2a3c : 0xffffff),
          transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false
        })
      );
      aura.position.copy(pos);
      aura.scale.set(isKill ? 2.4 : 1.6, isKill ? 3.4 : 2.2, isKill ? 2.4 : 1.6);
      scene.add(aura);
      impactFlashes.push({ mesh: aura, life: 0.10, maxLife: 0.10, s0: isKill ? 2.4 : 1.6 });
    }

    function spawnFlyingHelmet(pos, hitDir, isGold = false) {
      const m = new THREE.Mesh(helmetPopGeo, isGold ? helmetGoldMat : helmetPopMat);
      m.position.set(pos.x, pos.y + 1.72, pos.z);
      const d = hitDir ? hitDir.clone().normalize() : new THREE.Vector3(0, 0, 1);
      const vel = new THREE.Vector3(d.x * 5.5 + (Math.random() - 0.5) * 3.0, 6.8 + Math.random() * 2.5, d.z * 5.5 + (Math.random() - 0.5) * 3.0);
      scene.add(m);
      flyingHelmets.push({
        mesh: m, vel,
        rotVel: new THREE.Vector3(14 + Math.random() * 10, 10 + Math.random() * 10, 12 + Math.random() * 8),
        life: 2.2
      });
    }

    function damagePlayer(amount, tSec, attackerPos = null) {
      if (!fps.active || fps.dashInvuln > 0 || fps.stealth || fps.hp <= 0) return; // 이미 쓰러졌으면 같은 순간의 다음 피격이 되살리지 않게 한다
      fps.lastDamageTime = tSec;
      fps.damageFlash = 1.0;
      fps.camShake = Math.min(0.28, fps.camShake + 0.10);
      if (stage.active) amount = Math.round(amount * stage.hurtMul());
      if (attackerPos) showDirectionalDamage(attackerPos);
      playHitSfx('hurt', attackerPos);
      if (fps.armor > 0) {
        const absorb = Math.min(fps.armor, Math.ceil(amount * (stage.guard().absorb || 0.65)));
        fps.armor -= absorb;
        fps.hp -= (amount - absorb);
      } else {
        fps.hp -= amount;
      }
      // Sector-8 Hard Mission Damage Penalties (No-Hit Hold 0s Reset + Spike Defuse Interrupt!)
      if (arenaSystem && arenaSystem.isSector8 && amount > 0) {
        const m = sector8State.roomMissions[sector8State.activeRoomId];
        if (m && !m.completed) {
          if (m.type === 'no_hit_hold' && m.holdTimer > 0) {
            m.holdTimer = 0;
            if (sfx && sfx.playMissionReset) sfx.playMissionReset();
            showSectorCallout('⚠ MISSION INTERRUPTED', '피격! 거점 타이머 리셋', '무피격 15초 유지 조건이 초기화되었습니다', 'warn');
            pushKillFeed('피격! 무피격 거점 타이머 0초 리셋!', 'head');
          } else if (m.type === 'spike_defuse' && arenaSystem.getRooms) {
            const rm = arenaSystem.getRooms()[sector8State.activeRoomId];
            if (rm && rm.cores) {
              let broke = false;
              rm.cores.forEach(c => { if (c.state !== 'done' && c.progress > 0) { c.progress = 0; broke = true; } });
              if (broke) {
                if (sfx && sfx.playMissionReset) sfx.playMissionReset();
                showSectorCallout('⚠ DEFUSE INTERRUPTED', '피격! 스파이크 해체 중단', '엄폐물 확보 후 다시 해체를 진행하세요', 'warn');
                pushKillFeed('피격! 스파이크 해체 중단!', 'head');
              }
            }
          }
        }
      }
      if (fps.hp <= 0) {
        fps.hp = 0;
        if (fps.mpActive && onPlayerDeath) {
          onPlayerDeath();
        } else if (combatDirector && combatDirector.director.matchState === 'playing') {
          combatDirector.endMatch('wasted');
        } else {
          fps.hp = fps.maxHp; fps.armor = fps.maxArmor;
          fps.pos.set(0, 1.72, 12); fps.velY = 0; fps.combo = 0;
        }
      }
      updateFPSHud();
    }

    function damageEnemy(bot, dmg, isHead, hitPoint, isRoadkill = false, hitDir = null, knockForce = 6.5, sourceName = '', hitZone = 'chest', fx = null) {
      if (!bot.alive) return 0;
      const reconBonus = fps.reconTimer > 0 ? 1.15 : 1.0;
      const zoneMult = isHead ? 2.5 : (hitZone === 'arm' ? 0.85 : (hitZone === 'leg' ? 0.80 : 1.0));
      if (bot.isBoss && stage.bossGuard()) return 0; // 등장·페이즈 전환 중에는 무적
      const critMul = fx && fx.quiet ? 1 : stage.rollCrit(), isCrit = critMul > 1;
      const finalDmg = Math.max(1, Math.round(dmg * zoneMult * reconBonus * critMul * skills.amp(bot) * fps.dmgMul));
      heroes.onDamage(Math.min(finalDmg, bot.hp)); if (bot.hp <= finalDmg) heroes.onKill(isHead);
      bot.hp -= finalDmg;
      if (fx && fx.quiet && bot.hp > 0) { // 스킬의 2차 피해는 숫자만 띄운다
        spawnDamageNumber(new THREE.Vector3(bot.pos.x, bot.pos.y + 1.2, bot.pos.z), finalDmg, false, false, fx.color);
        return finalDmg;
      }

      // VISCERAL HIT-FLINCH + PHYSICAL STAGGER + BLOOD/KEVLAR SPARK BURST!
      bot.hitFlash = 0.14;
      bot.flinchTimer = isHead ? 0.34 : 0.24;
      bot.headFlinch = isHead ? 1.0 : 0.35;
      bot.flinchSide = Math.random() < 0.5 ? -1 : 1;
      if (bot.torsoMat) { bot.torsoMat.emissive.setHex(isHead ? 0xfacc15 : 0xff6655); bot.torsoMat.emissiveIntensity = 3.2; }
      if (hitDir) {
        bot.knockVel.x += hitDir.x * knockForce;
        bot.knockVel.z += hitDir.z * knockForce;
        bot.knockVel.clampLength(0, 34 / ((bot.rig && bot.rig.mass) || 1)); // 산탄이 겹쳐도 과하게 날아가지 않게, 큰 괴물은 덜 밀리게
      }
      const popPt = hitPoint ? hitPoint.clone() : new THREE.Vector3(bot.pos.x, bot.pos.y + (isHead ? 1.65 : 1.15), bot.pos.z);
      spawnImpactBurst(popPt, hitDir, isHead, bot.hp <= 0);

      if (bot.hp <= 0) {
        bot.alive = false;
        bot.dying = true;
        bot.fallTimer = 2.6;
        // POP HELMET FLYING OFF ON HEADSHOT KILL!!
        if (isHead && bot.rig && bot.rig.helmetGroup) {
          bot.rig.helmetGroup.visible = false;
          spawnFlyingHelmet(bot.pos, hitDir, bot.isHvt || bot.role === 'heavy');
          if (sfx && sfx.playHelmetPop) sfx.playHelmetPop(heardAt(bot.pos));
        }
        // True Physics Ragdoll Launch Velocity & Spin from Killing Ballistic Momentum!
        const launch = Math.min(22, Math.max(5.5, knockForce * 1.28));
        if (hitDir) {
          bot.ragVel.set(hitDir.x * launch, Math.min(9.0, 2.8 + launch * 0.34), hitDir.z * launch);
        } else {
          bot.ragVel.set((Math.random() - 0.5) * 4, 3.5, (Math.random() - 0.5) * 4);
        }
        bot.ragAngX = -(5.2 + launch * 0.28);
        bot.ragAngZ = (Math.random() - 0.5) * 4.0;
        if (bot.vBot) {
          bot.vBot.alive = false;
          bot.vBot.hp = 0;
          bot.vBot.boundSlot = null;
          bot.vBot = null;
        }
        if (bot.laserBeam) bot.laserBeam.visible = false;
        fps.kills++; fps.sessionHits++;
        fps.hitStopTimer = isRoadkill ? 0.028 : (isHead ? 0.068 : 0.048);
        fps.killFlash = isHead ? 1.0 : 0.78;
        fps.impactFX = Math.min(1.0, fps.impactFX + (isHead ? 0.95 : 0.70));
        fps.killPulseFX = isHead ? 1.0 : 0.80;
        fps.fovKick = Math.min(18, fps.fovKick + (isHead ? 6.2 : 4.2));
        fps.camShake = Math.min(0.36, fps.camShake + (isHead ? 0.11 : 0.072));
        fps.btEnergy = Math.min(fps.maxBtEnergy, fps.btEnergy + 18);

        // Escalating Valorant-style multi-kill streak audio + crisp center kill emblem!
        fps.killStreakCount = fps.killStreakTimer > 0 ? fps.killStreakCount + 1 : 1;
        fps.killStreakTimer = 5.5;

        const feverMult = (combatDirector && combatDirector.director.feverTimer > 0) ? 1.35 : 1;
        const baseBounty = bot.bounty || 18;
        const pts = Math.round((isHead ? baseBounty + 8 : baseBounty) * feverMult);
        fps.sessionScore += pts;
        if (onAwardPoints) onAwardPoints(pts);

        spawnDamageNumber(popPt, finalDmg, isHead, true, '', isCrit);
        spawnEnemyShatter(bot.pos, hitDir);
        if (sfx && sfx.playKillStreak) { const at = heardAt(bot.pos); sfx.playKillStreak(fps.killStreakCount, isHead, at); sfx.playEnemyDie(bot.isBoss ? 'BOSS' : (bot.rig && bot.rig.enemyKind), at); }
        else if (sfx) sfx.playHit(isHead ? 'headshot' : 'kill');
        else playKillChimeSfx(isHead);
        flashHitMarker(isHead ? 'headkill' : 'kill');
        if (fps.killStreakCount >= 5) popKillBanner('★ ACE! ★', true);
        else if (fps.killStreakCount === 4) popKillBanner('QUADRA KILL!', true);
        else if (fps.killStreakCount === 3) popKillBanner('TRIPLE KILL!', true);
        else if (fps.killStreakCount === 2) popKillBanner('DOUBLE KILL!', isHead);
        else if (isHead) popKillBanner('✦ HEADSHOT!', true);
        if (stage.active) { if (bot.isBoss) { bot.ragVel.set(0, 1.5, 0); bot.ragAngX = -2.2; } stage.onKill(bot); } // 처치로는 체력을 얻지 못한다: 회복 상자를 떨어뜨리지 않는다
        if (!fps.pvpDuelMode) { if (!bot.isBoss) loot.onKill(bot); skills.onKill(bot); if (bot.K && bot.K.blast) explodeBomber(bot); }

        const wName = sourceName || (currentVM ? currentVM.meta.catLabel : '사격');
        const streakTag = fps.killStreakCount >= 5 ? ' · ACE!' : (fps.killStreakCount >= 2 ? ` · ${fps.killStreakCount}연속` : '');
        pushKillFeed(`${wName} ${isHead ? '✦ 헤드샷 ' : ''}▸ ${bot.roleLabel || '적'} +${pts}P${streakTag}`, isHead ? 'head' : '');

        if (combatDirector) combatDirector.registerKill({ isHead, isRoadkill });

        // Sector-8 Per-Room Hard Mission Kill Progress Tracker!
        if (arenaSystem && arenaSystem.isSector8 && !fps.pvpDuelMode && bot.roomId >= 0) {
          const m = sector8State.roomMissions[bot.roomId];
          const rm = arenaSystem.getRooms ? arenaSystem.getRooms()[bot.roomId] : null;
          if (m && !m.completed) {
            if (isHead) m.headshots++;
            const footNow = Math.max(0, fps.pos.y - fps.eyeHeight);
            if (rm && rm.heavenZone && footNow >= rm.heavenZone.floorY - 0.85) {
              m.heavenKills++;
            }
            if (bot.isHvt) {
              m.hvtKilled = true;
              pushKillFeed('★ VIP 황금 방패 지휘관 암살 성공!', 'head');
            }
            if (m.type === 'kill_chain') {
              const nowS = performance.now ? performance.now() * 0.001 : 0;
              m.recentKills.push(nowS);
              m.recentKills = m.recentKills.filter(ts => (nowS - ts) <= 4.5);
              if (m.recentKills.length >= 3) {
                m.chainsDone++;
                m.recentKills.length = 0;
                pushKillFeed(`★ 연속 킬 체인 달성! (${Math.min(2, m.chainsDone)}/2)`, 'head');
              }
            }
          }
        }
      } else {
        spawnDamageNumber(popPt, finalDmg, isHead, false, '', isCrit);
        fps.impactFX = Math.min(1.0, fps.impactFX + (isHead ? 0.80 : 0.42));
        fps.fovKick = Math.min(16, fps.fovKick + (isHead ? 3.2 : 1.35));
        fps.camShake = Math.min(0.30, fps.camShake + (isHead ? 0.075 : 0.034));
        if (isHead) fps.hitStopTimer = Math.max(fps.hitStopTimer, 0.030);
        playHitSfx(isHead ? 'headshot' : 'hit', bot.pos);
        flashHitMarker(isHead ? 'head' : 'hit');
      }
      updateFPSHud();
      return finalDmg;
    }

    function checkCarRoadkill(carPos, carSpeed) {
      if (Math.abs(carSpeed) < 12) return false;
      let hit = false;
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!e.alive) continue;
        if (Math.hypot(e.pos.x - carPos.x, e.pos.z - carPos.z) < 3.1) {
          damageEnemy(e, 999, false, e.pos, true);
          playCarCrashSfx(0.8);
          hit = true;
        }
      }
      return hit;
    }

    function damageTarget(t, dmg, hitPoint, allowChain = true) {
      dmg *= fps.dmgMul;
      if (t.knocked) return;
      fps.combo = Math.min(20, fps.combo + 1); fps.comboTimer = 3.2;
      const mult = Math.min(5, 1 + Math.floor(fps.combo / 4));
      let basePts = 30, label = '', isGold = false;

      if (t.type === 'bullseye' || t.type === 'moving') {
        const center = new THREE.Vector3(); t.hitMesh.getWorldPosition(center);
        const dist = center.distanceTo(hitPoint);
        if (dist < 0.36) { basePts = t.type === 'moving' ? 140 : 100; label = `BULLSEYE +${basePts * mult}P`; isGold = true; playHitSfx('bullseye'); }
        else if (dist < 0.78) { basePts = 55; label = `INNER +${basePts * mult}P`; playHitSfx('hit'); }
        else { basePts = 25; label = `+${basePts * mult}P`; playHitSfx('hit'); }
        t.hitMesh.scale.set(1.08, 1.0, 1.08); setTimeout(() => { if (t.hitMesh) t.hitMesh.scale.set(1, 1, 1); }, 85);
      } else if (t.type === 'steel') {
        t.hp -= dmg; playHitSfx('steel');
        if (t.hp <= 0) { t.knocked = true; t.respawnTimer = 3.2; basePts = 80; label = `STEEL DOWN +${basePts * mult}P`; isGold = true; }
        else { basePts = 20; label = `+${basePts * mult}P`; }
      } else if (t.type === 'drone') {
        t.hp -= dmg;
        if (t.hp <= 0) { t.knocked = true; t.root.visible = false; t.respawnTimer = 4.5; basePts = 150; label = `DRONE DESTROYED +${basePts * mult}P`; isGold = true; spawnVolumetricExplosion(hitPoint, 6, false); }
        else { basePts = 30; label = `+${basePts * mult}P`; playHitSfx('steel'); }
      } else if (t.type === 'barrel') {
        t.hp -= dmg;
        if (t.hp <= 0) { t.knocked = true; t.root.visible = false; t.respawnTimer = 6.5; basePts = 100; label = `BOOM! +${basePts * mult}P`; isGold = true; spawnVolumetricExplosion(hitPoint, 15, allowChain); }
        else { basePts = 20; label = `+${basePts * mult}P`; playHitSfx('steel'); }
      }

      const awarded = 0; // Points come from real combat kills, not target range farming!
      fps.sessionHits++;
      flashHitMarker(isGold); updateFPSHud();
    }

    /* -----------------------------------------------------------------------
       6. FIRING & ARTICULATED LEFT-HAND RELOAD CHOREOGRAPHY (NO GHOST RELOAD!)
       ----------------------------------------------------------------------- */
    // 벽·엄폐물 판정: 먼저 경계 구로 선 근처의 물체만 추린 뒤 정밀 검사한다 (결과는 전체 검사와 같음).
    // 움직이는 문을 위해 경계는 0.25초마다 갱신하고 그 사이 이동분만큼 여유(2m)를 둔다.
    const wallBounds = new WeakMap(), _wallC = new THREE.Vector3(), _wallNear = [];
    function hitWalls(ray, targets) {
      const now = performance.now(), o = ray.ray.origin, d = ray.ray.direction, far = ray.far;
      _wallNear.length = 0;
      for (let i = 0; i < targets.length; i++) {
        const m = targets[i];
        let b = wallBounds.get(m);
        if (!b || now > b.until) {
          const g = m.geometry;
          if (!g.boundingSphere) g.computeBoundingSphere();
          _wallC.copy(g.boundingSphere.center).applyMatrix4(m.matrixWorld);
          if (!b) wallBounds.set(m, b = {});
          b.x = _wallC.x; b.y = _wallC.y; b.z = _wallC.z;
          b.r = g.boundingSphere.radius * m.matrixWorld.getMaxScaleOnAxis() + 2;
          b.until = now + 250 + Math.random() * 60;
        }
        const x = b.x - o.x, y = b.y - o.y, z = b.z - o.z;
        const t = Math.max(0, Math.min(far, x * d.x + y * d.y + z * d.z));
        const px = x - d.x * t, py = y - d.y * t, pz = z - d.z * t;
        if (px * px + py * py + pz * pz <= b.r * b.r) _wallNear.push(m);
      }
      return _wallNear.length ? ray.intersectObjects(_wallNear, false) : [];
    }

    const raycaster = new THREE.Raycaster();
    raycaster.layers.enable(1); // 저사양에서 그리지 않는 먼 소품(레이어 1)도 판정에는 포함

    function getWeaponMods(wId) {
      const meta = weaponsHD.WEAPON_CATALOG[wId] || weaponsHD.WEAPON_CATALOG[0];
      const eq = fps.equippedAttachments[wId] || {};
      let recoilMult = 1.0, spreadMult = 1.0, reloadMult = 1.0, magMult = 1.0, adsFov = meta.adsFov, adsSpeedMult = 1.0, suppressed = false;
      const cat = weaponsHD.ATTACHMENT_CATALOG || [];
      Object.values(eq).forEach(attId => {
        if (!attId) return;
        const a = cat.find(x => x.id === attId);
        if (!a) return;
        if (a.recoilMult) recoilMult *= a.recoilMult;
        if (a.spreadMult) spreadMult *= a.spreadMult;
        if (a.reloadMult) reloadMult *= a.reloadMult;
        if (a.magMult) magMult *= a.magMult;
        if (a.adsFovDelta) adsFov = Math.max(14, adsFov + a.adsFovDelta);
        if (a.adsFovOverride) adsFov = Math.min(adsFov, meta.id === 3 ? 12 : a.adsFovOverride);
        if (a.adsSpeedMult) adsSpeedMult *= a.adsSpeedMult;
        if (a.suppressed) suppressed = true;
      });
      // When reddot or holo is mounted on Barrett sniper, use crisp fast reflex zoom instead of forced 8× sniper FOV
      if (meta.id === 3 && (eq.optic === 'reddot' || eq.optic === 'holo')) adsFov = 42;
      const opticCfg = weaponsHD.getOpticAdsConfig
        ? weaponsHD.getOpticAdsConfig(meta, eq)
        : { adsOffset: meta.adsOffset, aimY: -meta.adsOffset.y, hasScopeOverlay: meta.id === 3 || eq.optic === 'acog4x' || eq.optic === 'scope8x' || eq.optic === 'scope16x', scopeLabel: '' };
      return {
        recoilMult, spreadMult, reloadMult, adsFov, adsSpeedMult, suppressed,
        adsOffset: opticCfg.adsOffset,
        hasScopeOverlay: !!opticCfg.hasScopeOverlay,
        scopeLabel: opticCfg.scopeLabel || '',
        magSize: Math.max(meta.magSize, Math.round(meta.magSize * magMult)),
        reloadSec: meta.reloadSec * reloadMult
      };
    }

    function buyOrToggleAttachment(wId, attId) {
      if (!fps.ownedWeapons.has(wId)) return false;
      const cat = weaponsHD.ATTACHMENT_CATALOG || [];
      const part = cat.find(x => x.id === attId);
      if (!part) return false;
      const eq = fps.equippedAttachments[wId];

      // Shared Parts Inventory: buy ONCE, equip freely onto ANY of your weapons (mutually exclusive within same slot only)!
      if (!fps.ownedParts.has(attId)) {
        const curPts = getPoints ? getPoints() : 0;
        if (curPts < part.price) { if (sfx) sfx.playDryFire(); return false; }
        if (onSpendPoints && !onSpendPoints(part.price)) return false;
        fps.ownedParts.add(attId);
        eq[part.slot] = attId;
        if (sfx) sfx.playPurchase();
      } else {
        eq[part.slot] = (eq[part.slot] === attId) ? null : attId;
        if (sfx) sfx.playEquipSfx();
      }

      const mods = getWeaponMods(wId);
      if (fps.mags[wId] > mods.magSize) fps.mags[wId] = mods.magSize;
      if ((part.id === 'extmag' || part.id === 'drum') && eq.mag === part.id) fps.mags[wId] = mods.magSize;
      if (wId === fps.weaponIdx && currentVM && weaponsHD.applyAttachmentsToModel) {
        weaponsHD.applyAttachmentsToModel(currentVM, eq);
        fps.ammo = fps.mags[wId];
      }
      updateFPSHud();
      renderArmoryGrid();
      return true;
    }

    function startReload() {
      if (!currentVM || fps.reloading || fps.meleeOut || fps.dual) return;
      const wId = fps.weaponIdx;
      const mods = getWeaponMods(wId);
      if (fps.mags[wId] >= mods.magSize) return;
      // Free Unlimited Tactical Reserve Ammo (No annoying ammo buying — just crisp mag reload choreography!)
      const thrown = skills.onReload(wId, fps.mags[wId], camera.position.clone().addScaledVector(camera.getWorldDirection(new THREE.Vector3()), 0.6), camera.getWorldDirection(new THREE.Vector3()));
      if (thrown) { fps.mags[wId] = 0; fps.ammo = 0; fps.gunThrown = true; }
      fps.reloading = true;
      fps.reloadTimer = mods.reloadSec;
      fps.reloadStageFired = 0;
      playReloadStageSfx(1);
      updateFPSHud();
    }

    // Smart Auto-Lock Car Roof Autocannon (Auto-aims onto nearest enemy/pursuit/boss in forward cone!)
    let carCannonCd = 0;
    let carCannonSide = 1;
    function fireCarCannon(carPos, carHeading, carPitch = 0) {
      if (carCannonCd > 0) return;
      if (combatDirector && combatDirector.director.matchState !== 'playing') return;
      carCannonCd = 0.105; // ~570 RPM twin autocannon!
      carCannonSide *= -1;
      const fwd = new THREE.Vector3(Math.sin(carHeading), Math.max(-0.02, -carPitch + 0.02), Math.cos(carHeading)).normalize();
      const right = new THREE.Vector3(Math.cos(carHeading), 0, -Math.sin(carHeading));
      const origin = carPos.clone().addScaledVector(fwd, 2.5).addScaledVector(right, carCannonSide * 0.78);
      origin.y += 1.05;

      // Smart Lock-On Cone: 34° default, 52° with Homing Car Turret upgrade!
      const minCos = Math.cos((34 * Math.PI) / 180);
      let bestDir = fwd.clone();
      let bestScore = Infinity;
      const tryLock = (tPos, bonusWeight = 1.0) => {
        const toT = tPos.clone().sub(origin);
        const dist = toT.length();
        if (dist < 3 || dist > 155) return;
        const dir = toT.multiplyScalar(1 / dist);
        const dot = dir.dot(fwd);
        if (dot >= minCos) {
          const score = dist * bonusWeight * (1.25 - dot * 0.5);
          if (score < bestScore) { bestScore = score; bestDir = dir; }
        }
      };
      for (let i = 0; i < enemies.length; i++) {
        if (enemies[i].alive) tryLock(new THREE.Vector3(enemies[i].pos.x, enemies[i].pos.y + 1.25, enemies[i].pos.z), 1.0);
      }
      if (combatDirector) {
        const rd = combatDirector.getRadarData();
        if (rd.pursuits) rd.pursuits.forEach(p => { if (p.alive) tryLock(new THREE.Vector3(p.pos.x, 1.1, p.pos.z), 0.9); });
        if (rd.boss && rd.boss.alive) tryLock(rd.boss.pos.clone(), 0.75);
      }

      const bGrp = new THREE.Group();
      bGrp.add(new THREE.Mesh(bulletGeo, bulletMat));
      const tl = new THREE.Mesh(trailGeo, trailMat); tl.position.z = -0.78; bGrp.add(tl);
      bGrp.position.copy(origin); bGrp.lookAt(origin.clone().add(bestDir));
      scene.add(bGrp);
      activeBullets.push({
        mesh: bGrp, pos: origin, vel: bestDir.multiplyScalar(720),
        damage: 40, sfxType: 'ar', life: 0.75,
        isFirstPellet: true, fromCar: true,
        explosiveCar: false, pierceLeft: 0
      });
      playWeaponSfx('ar', 0.68);
    }

    function spawnAirdropWeapons() {}

    function applyUpgrade() { /* All roguelike upgrades completely removed! */ }

    function toggleBulletTime(forceState) {
      if (!fps.active || fps.armoryOpen) return;
      const next = (forceState !== undefined) ? !!forceState : !fps.bulletTimeActive;
      if (next && fps.btEnergy < 12) {
        if (showToast) showToast('불릿 타임 에너지 충전 중...');
        return;
      }
      if (next !== fps.bulletTimeActive) {
        fps.bulletTimeActive = next;
        if (!next) fps.autoBtTimer = 0;
        playBulletTimeSfx(next);
        const vig = document.getElementById('fps-bt-vignette');
        if (vig) vig.classList.toggle('active', next);
        updateFPSHud();
      }
    }

    function triggerDash(keys) {
      if (!fps.active || fps.armoryOpen || fps.dashTimer > 0) return;
      if (fps.dashCharges <= 0) return;
      fps.dashCharges--;
      fps.dashTimer = 0.18;
      fps.dashInvuln = 0.28;
      fps.fovKick = Math.min(14, fps.fovKick + 11.5);
      const fwdX = -Math.sin(fps.yaw), fwdZ = -Math.cos(fps.yaw);
      const rgtX =  Math.cos(fps.yaw), rgtZ = -Math.sin(fps.yaw);
      let dx = 0, dz = 0;
      if (keys && keys.up)    { dx += fwdX; dz += fwdZ; }
      if (keys && keys.down)  { dx -= fwdX; dz -= fwdZ; }
      if (keys && keys.right) { dx += rgtX; dz += rgtZ; }
      if (keys && keys.left)  { dx -= rgtX; dz -= rgtZ; }
      const len = Math.hypot(dx, dz);
      if (len > 0.01) { fps.dashDirX = dx / len; fps.dashDirZ = dz / len; }
      else { fps.dashDirX = fwdX; fps.dashDirZ = fwdZ; }
      playDashSfx(false);
      updateFPSHud();
    }

    function triggerJump() {
      if (!fps.active || fps.armoryOpen) return;
      if (fps.onGround) {
        fps.velY = 8.9;
        fps.onGround = false;
        fps.crouch = false;
        fps.slideTimer = 0;
        fps.airJumpsLeft = fps.maxAirJumps;
      } else if (fps.airJumpsLeft > 0) {
        fps.airJumpsLeft--;
        fps.velY = 9.4;
        fps.fovKick = Math.min(12, fps.fovKick + 6.0);
        playDashSfx(false);
      }
    }

    function getTimeScale() {
      if (fps.deathCineTimer > 0) return 0.16;
      if (fps.victoryCineTimer > 0) return 0.30;
      if (fps.hitStopTimer > 0) return 0.02;
      if (fps.active && fps.bulletTimeActive) return 0.28;
      return 1.0;
    }

    function useMedkit() {
      if (!fps.active || fps.armoryOpen || fps.paused) return false;
      if (fps.medkits <= 0 || fps.hp >= fps.maxHp || fps.healCooldown > 0) return false;
      fps.medkits--;
      fps.healCooldown = 0.7;
      fps.hp = Math.max(fps.hp, Math.min(fps.maxHp, fps.hp + 65));
      if (sfx) sfx.playHeal();
      const hv = document.getElementById('fps-heal-vignette');
      if (hv) { hv.classList.remove('pulse'); void hv.offsetWidth; hv.classList.add('pulse'); }
      fps.fovKick = Math.min(10, fps.fovKick + 3.5);
      updateFPSHud();
      return true;
    }

    function buyMedkit() {
      const cost = 45;
      const curPts = getPoints ? getPoints() : 0;
      if (curPts < cost) { if (sfx) sfx.playDryFire(); return false; }
      if (onSpendPoints && !onSpendPoints(cost)) return false;
      fps.medkits++;
      if (sfx) sfx.playPurchase();
      flashArmorySpend(cost);
      updateFPSHud(); renderArmoryGrid('g_medkit');
      return true;
    }

    function buyArmor() {
      const cost = 55;
      if (fps.armor >= fps.maxArmor) { if (sfx) sfx.playDryFire(); return false; }
      const curPts = getPoints ? getPoints() : 0;
      if (curPts < cost) { if (sfx) sfx.playDryFire(); return false; }
      if (onSpendPoints && !onSpendPoints(cost)) return false;
      fps.armor = fps.maxArmor;
      if (sfx) sfx.playPurchase();
      flashArmorySpend(cost);
      updateFPSHud(); renderArmoryGrid('g_armor');
      return true;
    }

    function toggleThirdPerson() {
      if (!fps.active) return;
      fps.thirdPerson = !fps.thirdPerson;
      if (playerRig) playerRig.root.visible = fps.thirdPerson;
      if (sfx) sfx.playAimSfx(fps.thirdPerson);
      updateFPSHud();
    }

    function resetRunState() {
      heroes.reset();
      if (fps.meleeOut) equipWeapon(fps.weaponIdx, true);
      stage.stop(); fps.maxHp = 100;
      fps.hp = fps.maxHp; fps.armor = fps.maxArmor;
      fps.medkits = 3; fps.healCooldown = 0; fps.zoneOutside = false;
      fps.kills = 0; fps.sessionHits = 0; fps.sessionScore = 0;
      fps.shotsFired = 0; fps.shotsHit = 0;
      fps.deathCineTimer = 0; fps.victoryCineTimer = 0; fps.deployDrawTimer = 0.65;
      fps.paused = false;
      fps.combo = 0; fps.comboTimer = 0; fps.damageFlash = 0;
      const dv = document.getElementById('fps-death-vignette'); if (dv) dv.classList.remove('active');
      const lv = document.getElementById('fps-lowhp-vignette'); if (lv) lv.classList.remove('active');
      const rlRing = document.getElementById('fps-reload-ring'); if (rlRing) rlRing.classList.remove('active');
      if (typeof document !== 'undefined' && document.body) document.body.classList.remove('death-cine');
      closePauseMenu(true);
      fps.bulletTimeActive = false; fps.btEnergy = 100; fps.autoBtTimer = 0; fps.hitStopTimer = 0;
      fps.maxDashCharges = 2; fps.dashCharges = 2; fps.dashTimer = 0; fps.dashInvuln = 0;
      fps.slideTimer = 0; fps.maxAirJumps = 1; fps.airJumpsLeft = 1; fps.fovKick = 0;
      fps.ownedParts = new Set();
      fps.equippedAttachments = weaponsHD.WEAPON_CATALOG.map(() => ({ muzzle: null, optic: null, underbarrel: null, stock: null, mag: null }));
      fps.shopTab = 'weapons'; fps.gunsmithWeaponId = 0;
      fps.utilities = { frag: 2, recon: 2 };
      fps.reconTimer = 0; fps.flashBlind = 0; fps.knifeTimer = 0; fps.knifeCd = 0;
      fps.dirDmgTimer = 0; fps.killStreakCount = 0; fps.killStreakTimer = 0; fps.breachCleared = 0;
      while (activeGrenades.length) scene.remove(activeGrenades.pop().mesh);
      while (plantedC4s.length) scene.remove(plantedC4s.pop().mesh);
      while (smokeClouds.length) scene.remove(smokeClouds.pop().group);
      while (reconDomes.length) scene.remove(reconDomes.pop().mesh);
      while (flyingHelmets.length) scene.remove(flyingHelmets.pop().mesh);
      while (activeTracers.length) scene.remove(activeTracers.pop().mesh);
      while (impactFlashes.length) scene.remove(impactFlashes.pop().mesh);
      fps.camRoll = 0; fps.crosshairBloom = 0; fps.killFlash = 0;
      fps.impactFX = 0; fps.killPulseFX = 0;
      fps.vmSpring = { z: 0, zV: 0, pitch: 0, pitchV: 0, roll: 0, rollV: 0, camP: 0, camPV: 0 };
      const kf = document.getElementById('fps-killfeed'); if (kf) kf.innerHTML = '';
      const rl = document.getElementById('fps-recon-layer'); if (rl) rl.innerHTML = '';
      const fl = document.getElementById('fps-flash-overlay'); if (fl) fl.style.opacity = '0';
      const dd = document.getElementById('fps-dir-dmg'); if (dd) dd.style.opacity = '0';
      fps.ownedWeapons = new Set([0]);
      fps.mags = weaponsHD.WEAPON_CATALOG.map(w => w.magSize);
      fps.ammoPools = { light: 60, shell: 16, heavy: 8 };
      fps.reloading = false;
      skills.reset(); arsenal.clear(); fps.haste = 0;
      if (arenaSystem && arenaSystem.resetBlueZone) arenaSystem.resetBlueZone();
      equipWeapon(0, true);
      buildShootingTargets();
      const vig = document.getElementById('fps-damage-vignette'); if (vig) vig.style.opacity = '0';
      const btVig = document.getElementById('fps-bt-vignette'); if (btVig) btVig.classList.remove('active');
      const zVig = document.getElementById('fps-zone-vignette'); if (zVig) zVig.classList.remove('active');
      if (arenaSystem && arenaSystem.isStage) stage.start();
      updateFPSHud();
    }

    function applyReloadChoreography(vm, prog) {
      const style = vm.meta.reloadStyle;
      const a = vm.anim;
      const lh = a.leftHand;
      const lhBase = lh && lh.userData.basePos ? lh.userData.basePos : null;
      let tiltX = 0, tiltY = 0, tiltZ = 0, dropY = 0;

      if (prog > 0.48 && fps.reloadStageFired < 1) { fps.reloadStageFired = 1; playReloadStageSfx(2); }
      if (prog > 0.78 && fps.reloadStageFired < 2) { fps.reloadStageFired = 2; playReloadStageSfx(3); }

      if (style === 'pistol_mag') {
        tiltZ = Math.sin(prog * Math.PI) * 0.52; tiltX = Math.sin(prog * Math.PI) * 0.20;
        if (a.magPivot && a.magPivot.userData.basePos) {
          const bp = a.magPivot.userData.basePos;
          const drop = prog < 0.35 ? prog / 0.35 : (prog < 0.65 ? (0.65 - prog) / 0.30 : 0);
          a.magPivot.position.set(bp.x, bp.y - drop * 0.24, bp.z + drop * 0.05);
          // LEFT HAND physically tracks the magazine out & back in, then reaches up to rack slide!
          if (lh && lhBase) {
            if (prog < 0.68) lh.position.set(lhBase.x, lhBase.y - drop * 0.22, lhBase.z + drop * 0.04);
            else {
              const rp = (prog - 0.68) / 0.32;
              const rack = Math.sin(rp * Math.PI);
              lh.position.set(lhBase.x + 0.01, lhBase.y + 0.11 * rack, lhBase.z - 0.06 + rack * 0.06);
            }
          }
        }
        if (a.slide && prog > 0.72) a.slide.position.z = Math.sin(((prog - 0.72) / 0.28) * Math.PI) * 0.055;
      } else if (style === 'rifle_mag' || style === 'sniper_bolt') {
        tiltZ = Math.sin(prog * Math.PI) * 0.46; tiltX = Math.sin(prog * Math.PI) * 0.16; dropY = Math.sin(prog * Math.PI) * 0.04;
        if (a.magPivot && a.magPivot.userData.basePos) {
          const bp = a.magPivot.userData.basePos;
          const drop = prog < 0.38 ? prog / 0.38 : (prog < 0.68 ? (0.68 - prog) / 0.30 : 0);
          a.magPivot.position.set(bp.x, bp.y - drop * 0.28, bp.z);
          if (lh && lhBase) {
            if (prog < 0.68) lh.position.set(bp.x - 0.015, bp.y - drop * 0.26, bp.z + 0.02);
            else {
              const rp = (prog - 0.68) / 0.32;
              const rack = Math.sin(rp * Math.PI);
              lh.position.set(lhBase.x + 0.02, lhBase.y + 0.07 * rack, -0.08 + rack * 0.09);
            }
          }
        }
        if (a.bolt && prog > 0.74) a.bolt.position.z = a.bolt.userData.baseZ + Math.sin(((prog - 0.74) / 0.26) * Math.PI) * 0.085;
      } else if (style === 'shotgun_pump') {
        tiltX = Math.sin(prog * Math.PI) * 0.40; tiltZ = Math.sin(prog * Math.PI) * 0.42;
        if (prog < 0.72) {
          const pulse = Math.max(0, Math.sin(prog * Math.PI * 6));
          dropY = -pulse * 0.028;
          if (lh && lhBase) lh.position.set(lhBase.x + 0.02, lhBase.y - 0.06 + pulse * 0.08, lhBase.z + 0.26);
        } else {
          if (lh && lhBase) lh.position.copy(lhBase);
          if (a.pump) a.pump.position.z = -0.36 + Math.sin(((prog - 0.72) / 0.28) * Math.PI) * 0.14;
        }
      } else if (style === 'rpg_warhead') {
        tiltX = -Math.sin(prog * Math.PI) * 0.30; tiltZ = Math.sin(prog * Math.PI) * 0.22;
        if (a.warhead) {
          if (prog < 0.25) a.warhead.visible = false;
          else {
            a.warhead.visible = true;
            const slideP = Math.min(1, (prog - 0.25) / 0.50);
            a.warhead.position.z = -1.25 + slideP * 0.59;
            if (lh && lhBase) lh.position.set(lhBase.x, lhBase.y + 0.07, a.warhead.position.z + 0.16);
          }
        }
      } else if (vm.meta.build) return arsenal.reloadPose(vm, prog);
      return { tiltX, tiltY, tiltZ, dropY };
    }

    // =========================================================================
    // 0ms FRAME-0 INSTANT HITSCAN SOLVER (VALORANT / COD SNAPPY ZERO-LAG HIT-REG!)
    // Supports Enemy Piercing, Wood Penetration, Glass Shatter, Grazing Ricochet,
    // Rigid-Body Physics Impulse & ALL Sector-8 Interactive Gimmicks!
    // =========================================================================
    const _hitRay = new THREE.Raycaster();
    _hitRay.layers.enable(1); // 저사양에서 그리지 않는 먼 소품(레이어 1)도 판정에는 포함
    const _hitNMat = new THREE.Matrix3();

    function resolveInstantShotRay({
      muzzlePos, origin, dir, damage, sfxType, isFirstPellet,
      knockForce, impulse, penetration, pierceLeft, ricochetsLeft, tracerColor,
      envTargets, physMeshes, pursuitMeshes, bossMeshes, carObj, shotBatch, wId = -1
    }) {
      let curOrig = origin.clone();
      let curDir = dir.clone().normalize();
      let curVisStart = muzzlePos.clone();
      let curDmg = damage;
      let penLeft = penetration || 0;
      let prcLeft = pierceLeft || 0;
      let ricLeft = ricochetsLeft || 0;
      const tracerRad = sfxType === 'barrett' ? 0.052 : (sfxType === 'shotgun' ? 0.024 : 0.030);
      const hitBotsThisRay = new Set();

      for (let hop = 0; hop < 4; hop++) {
        _hitRay.set(curOrig, curDir);
        _hitRay.far = 260;

        const rHits = (fps.pvpDuelMode && mpRival.active && mpRival.alive && mpRival.hitMeshes.length) ? _hitRay.intersectObjects(mpRival.hitMeshes, false) : [];
        const bHitsRaw = fps.pvpDuelMode ? [] : _hitRay.intersectObjects(enemyHitMeshes, false);
        const bHit0 = bHitsRaw.find(bh => bh.object.userData.enemyRef && bh.object.userData.enemyRef.alive && !hitBotsThisRay.has(bh.object.userData.enemyRef)), bHit = bHit0 && preferHead(bHit0, bHitsRaw);
        const pHits = pursuitMeshes.length ? _hitRay.intersectObjects(pursuitMeshes, false) : [];
        const gHits = bossMeshes.length ? _hitRay.intersectObjects(bossMeshes, false) : [];
        const tHits = _hitRay.intersectObjects(hitMeshes, false);
        const phHits = physMeshes.length ? _hitRay.intersectObjects(physMeshes, false) : [];
        const eHits = envTargets.length ? hitWalls(_hitRay, envTargets) : [];
        const cHits = (carObj && fps.active) ? _hitRay.intersectObject(carObj, true) : [];

        const candidates = [];
        if (rHits.length) candidates.push({ kind: 'rival', hit: rHits[0] });
        if (bHit) candidates.push({ kind: 'enemy', hit: bHit });
        if (pHits.length && pHits[0].object.userData.pursuitRef && pHits[0].object.userData.pursuitRef.alive) candidates.push({ kind: 'pursuit', hit: pHits[0] });
        if (gHits.length) candidates.push({ kind: 'boss', hit: gHits[0] });
        if (tHits.length) candidates.push({ kind: 'target', hit: tHits[0] });
        if (phHits.length) candidates.push({ kind: 'physics', hit: phHits[0] });
        if (eHits.length) candidates.push({ kind: 'env', hit: eHits[0] });
        if (cHits.length) candidates.push({ kind: 'car', hit: cHits[0] });
        candidates.sort((a, z) => a.hit.distance - z.hit.distance);

        if (!candidates.length) {
          const farPt = curOrig.clone().addScaledVector(curDir, 175);
          spawnTracerStreak(curVisStart, farPt, tracerColor, tracerRad);
          break;
        }

        const top = candidates[0], h = top.hit;
        const worldNormal = h.face
          ? h.face.normal.clone().applyMatrix3(_hitNMat.getNormalMatrix(h.object.matrixWorld)).normalize()
          : new THREE.Vector3(0, 1, 0);
        spawnTracerStreak(curVisStart, h.point, tracerColor, tracerRad);

        if (top.kind === 'rival') {
          const isHead = !!h.object.userData.isHead;
          const zone = h.object.userData.hitZone || 'chest';
          const zoneM = isHead ? 2.2 : (zone === 'arm' ? 0.85 : (zone === 'leg' ? 0.80 : 1.0));
          const pvpDmg = Math.round(curDmg * zoneM);
          if (!shotBatch.countedHit) { fps.shotsHit++; shotBatch.countedHit = true; }
          mpRival.hitFlash = 0.14;
          if (mpRival.rig && mpRival.rig.torsoMat) { mpRival.rig.torsoMat.emissive.setHex(isHead ? 0xfacc15 : 0xffffff); mpRival.rig.torsoMat.emissiveIntensity = 3.0; }
          if (sfx && !shotBatch.playedSfx) { sfx.playHit(isHead ? 'headshot' : 'hit'); shotBatch.playedSfx = true; }
          flashHitMarker(isHead ? 'head' : 'hit');
          spawnImpactFlash(h.point, isHead);
          spawnImpactBurst(h.point, curDir, isHead, false);
          if (onHitRival) onHitRival(pvpDmg, isHead);
          break;
        } else if (top.kind === 'enemy') {
          const botRef = h.object.userData.enemyRef;
          hitBotsThisRay.add(botRef);
          if (!shotBatch.countedHit) { fps.shotsHit++; shotBatch.countedHit = true; }
          const isHead = !!h.object.userData.isHead;
          const zone = h.object.userData.hitZone || 'chest';
          const willKill = botRef.hp - Math.round(curDmg * fps.dmgMul * (isHead ? 2.5 : 1.0)) <= 0;
          spawnImpactFlash(h.point, isHead, willKill);
          const dealt = damageEnemy(botRef, curDmg * (isHead ? skills.headMult(wId) : 1), isHead, h.point, false, curDir, knockForce, '', zone);
          if (wId >= 0) skills.onHit(wId, botRef, dealt, isHead, h.point, shotBatch);
          if (prcLeft > 0) {
            prcLeft--;
            curDmg *= 0.82;
            curOrig = h.point.clone().addScaledVector(curDir, 0.72);
            curVisStart = h.point.clone();
            continue;
          }
          break;
        } else if (top.kind === 'physics' && physicsWorld) {
          const pBody = h.object.userData.physicsBody;
          const res = physicsWorld.hitBodyWithBullet(pBody, h.point, curDir, impulse || 80, curDmg);
          spawnImpactFlash(h.point, false);
          if (res.isLight) {
            if (sfx) sfx.playGlassShatter();
            spawnSurfaceImpact(h.point, 'metal', worldNormal);
            break;
          } else if (res.explosive) {
            spawnVolumetricExplosion(pBody.pos, 13.5, true);
            break;
          } else {
            spawnSurfaceImpact(h.point, pBody.matType || 'wood', worldNormal);
            if (penLeft > 0 && pBody.matType === 'wood') {
              penLeft--; curDmg *= 0.75;
              curOrig = h.point.clone().addScaledVector(curDir, 0.68);
              curVisStart = h.point.clone();
              continue;
            }
            break;
          }
        } else if (top.kind === 'pursuit' && combatDirector) {
          const killed = combatDirector.damagePursuitCar(h.object.userData.pursuitRef, curDmg * fps.dmgMul, h.point);
          flashHitMarker(killed ? 'kill' : 'hit');
          spawnImpactFlash(h.point, killed);
          spawnSurfaceImpact(h.point, 'metal', worldNormal);
          break;
        } else if (top.kind === 'boss' && combatDirector) {
          const weak = !!h.object.userData.isWeakpoint;
          if (!shotBatch.countedHit) { fps.shotsHit++; shotBatch.countedHit = true; }
          hitBossCopter(curDmg, weak, h.point);
          playHitSfx(weak ? 'headshot' : 'hit');
          flashHitMarker(weak ? 'head' : 'hit');
          spawnImpactFlash(h.point, weak);
          spawnSurfaceImpact(h.point, 'metal', worldNormal);
          break;
        } else if (top.kind === 'target') {
          const tRef = h.object.userData.targetRef;
          if (tRef && !tRef.knocked) damageTarget(tRef, curDmg, h.point, true);
          spawnImpactFlash(h.point, false);
          spawnSurfaceImpact(h.point, 'metal', worldNormal);
          break;
        } else if (top.kind === 'car') {
          spawnSurfaceImpact(h.point, 'metal', worldNormal);
          break;
        } else {
          // Sector-8 Interactive Gimmicks + Glass + Destructible Cover + Grazing Metal/Concrete Ricochet!
          const ud = h.object.userData || {};
          if (arenaSystem && arenaSystem.isSector8 && ud.fuseBox && !ud.fuseBox.broken) {
            arenaSystem.disableFuseBox(ud.fuseBox);
            spawnImpactFlash(h.point, true);
            spawnSurfaceImpact(h.point, 'metal', worldNormal);
            if (sfx) sfx.playGlassShatter();
            if (onAwardPoints) onAwardPoints(30);
            flashHitMarker('head');
            pushKillFeed('⚡ 전력 배전반 파괴! 해당 구역 레이저·포탑 정지 +30P', 'obj');
            break;
          } else if (arenaSystem && arenaSystem.isSector8 && ud.tacSwitch) {
            const on = arenaSystem.toggleTacticalSwitch(ud.tacSwitch);
            spawnImpactFlash(h.point, false);
            spawnSurfaceImpact(h.point, 'metal', worldNormal);
            if (sfx) sfx.playEquipSfx();
            flashHitMarker('hit');
            pushKillFeed(ud.tacSwitch.kind === 'shutter'
              ? (on ? '🛡 어센트 방탄 셔터 전개! 적 사선 차단!' : '🛡 방탄 셔터 개방!')
              : (on ? '🌉 2층 헤븐 전술 다리 전개 완료!' : '🌉 2층 헤븐 다리 접힘!'), 'obj');
            break;
          } else if (arenaSystem && arenaSystem.isSector8 && ud.turret && ud.turret.alive) {
            const tur = ud.turret;
            tur.hp -= curDmg;
            spawnImpactFlash(h.point, tur.hp <= 0);
            spawnSurfaceImpact(h.point, 'metal', worldNormal);
            playHitSfx(tur.hp <= 0 ? 'kill' : 'hit');
            flashHitMarker(tur.hp <= 0 ? 'kill' : 'hit');
            if (tur.hp <= 0) {
              tur.alive = false; tur.group.visible = false; tur.head.visible = false; tur.laserMesh.visible = false;
              spawnVolumetricExplosion(tur.pos, 6.5, false);
              if (onAwardPoints) onAwardPoints(35);
              pushKillFeed('★ 천장 자동 포탑 파괴! +35P', 'head');
            }
            break;
          } else if (arenaSystem && arenaSystem.isSector8 && ud.secCamera && ud.secCamera.alive) {
            const cam = ud.secCamera;
            cam.alive = false; cam.group.visible = false; cam.head.visible = false;
            spawnImpactFlash(h.point, true);
            spawnSurfaceImpact(h.point, 'metal', worldNormal);
            if (sfx) sfx.playGlassShatter();
            if (onAwardPoints) onAwardPoints(25);
            flashHitMarker('head');
            pushKillFeed('★ 감시 카메라 무력화! 은신 확보 +25P', 'obj');
            break;
          } else if (arenaSystem && arenaSystem.isSector8 && ud.missionCore) {
            spawnImpactFlash(h.point, true);
            spawnSurfaceImpact(h.point, 'metal', worldNormal);
            if (triggerRelayCore(ud.missionCore)) flashHitMarker('head');
            break;
          } else {
            const wInfo = isWaterImpactAt(h.point, h.object);
            if (wInfo.isWater) {
              if (isFirstPellet || Math.random() < 0.4) spawnWaterSplash(h.point, sfxType === 'barrett' ? 1.85 : (sfxType === 'shotgun' ? 0.95 : 1.15));
              break;
            }
            const surf = (h.object.userData && h.object.userData.surfaceMat) || 'concrete';
            const dmgRes = arenaSystem ? arenaSystem.damageCoverMesh(h.object, curDmg, h.point, curDir) : { destroyed: false, isGlass: false };
            if (dmgRes.isBreachWall) {
              spawnSurfaceImpact(h.point, 'concrete', worldNormal);
              if (sector8State.breachHintCd <= 0) {
                sector8State.breachHintCd = 2.5;
                pushKillFeed('균열 우회로 벽 — 세열 수류탄 [G] 또는 RPG로 폭파 가능!', 'obj');
              }
              break;
            } else if (dmgRes.isGlass && dmgRes.destroyed) {
              if (sfx) sfx.playGlassShatter();
              curOrig = h.point.clone().addScaledVector(curDir, 0.30);
              curVisStart = h.point.clone();
              continue;
            } else if (penLeft > 0 && surf === 'wood' && dmgRes.destroyed) {
              spawnSurfaceImpact(h.point, 'wood', worldNormal);
              penLeft--; curDmg *= 0.72;
              curOrig = h.point.clone().addScaledVector(curDir, 0.55);
              curVisStart = h.point.clone();
              continue;
            } else {
              spawnSurfaceImpact(h.point, surf, worldNormal);
              if (dmgRes.destroyed) playSurfaceImpactSfx('wood');
              const grazing = Math.abs(curDir.dot(worldNormal));
              if (ricLeft > 0 && (surf === 'metal' || surf === 'concrete') && grazing < 0.36) {
                ricLeft--; curDmg *= 0.65;
                const dot2 = 2 * curDir.dot(worldNormal);
                curDir = curDir.clone().sub(worldNormal.clone().multiplyScalar(dot2)).normalize();
                curOrig = h.point.clone().addScaledVector(worldNormal, 0.08);
                curVisStart = h.point.clone();
                continue;
              }
              break;
            }
          }
        }
      }
    }

    function fireSingleShot() {
      if (!currentVM || fps.reloading) return;
      const meta = currentVM.meta;
      const wId = fps.weaponIdx;
      if (fps.mags[wId] <= 0) { startReload(); return; }

      const mods = getWeaponMods(wId);
      const sm = skills.shotMods(wId, meta);
      if (!sm.free) fps.mags[wId]--;
      fps.ammo = fps.mags[wId];
      fps.shotsFired++;
      fps.fireCooldown = 60 / (meta.rpm * sm.rate * arsenal.rate(meta));
      const recKick = meta.recoilKick * mods.recoilMult;
      const recPitch = meta.recoilPitch * mods.recoilMult;

      // HIGH-IMPACT 2ND-ORDER SPRING-DAMPER MECHANICAL RECOIL IMPULSE (UNMISTAKABLE STEEL KICK!)
      const spProf = {
        pistol:   { zV: 2.65, pV: 2.95, rV: 1.35, camV: 0.78, fov: 3.2, bloom: 9.5,  shake: 0.085, imp: 0.34 },
        ar:       { zV: 2.95, pV: 3.25, rV: 1.65, camV: 0.92, fov: 4.0, bloom: 11.5, shake: 0.098, imp: 0.42 },
        shotgun:  { zV: 5.80, pV: 6.40, rV: 2.90, camV: 2.35, fov: 9.8, bloom: 24.0, shake: 0.240, imp: 0.82 },
        barrett:  { zV: 6.80, pV: 7.20, rV: 3.30, camV: 2.75, fov: 12.0,bloom: 26.0, shake: 0.285, imp: 0.92 },
        launcher: { zV: 6.20, pV: 5.80, rV: 2.60, camV: 2.40, fov: 10.5,bloom: 22.0, shake: 0.255, imp: 0.85 }
      }[meta.sfxType] || meta.spring || { zV: 2.8, pV: 3.1, rV: 1.5, camV: 0.85, fov: 3.8, bloom: 10.5, shake: 0.09, imp: 0.38 };
      const adsScale = fps.ads ? 0.72 : 1.0;
      const rM = mods.recoilMult;
      fps.vmSpring.zV     += spProf.zV * rM * adsScale;
      fps.vmSpring.pitchV += spProf.pV * rM * adsScale;
      fps.vmSpring.rollV  += (Math.random() < 0.5 ? -1 : 1) * spProf.rV * rM * adsScale;
      fps.vmSpring.camPV  += spProf.camV * rM * (fps.ads ? 0.62 : 1.0);
      fps.impactFX = Math.min(1.0, fps.impactFX + spProf.imp * (mods.suppressed ? 0.5 : 1.0));

      fps.recoilKick = Math.min(0.32, fps.recoilKick + recKick * 1.45);
      fps.recoilPitch = Math.min(0.18, fps.recoilPitch + recPitch * 1.35);
      fps.pitch = Math.min(1.38, fps.pitch + recPitch * (fps.ads ? 0.36 : 0.78));
      fps.camShake = Math.min(0.36, fps.camShake + spProf.shake * rM);
      fps.camRoll += (Math.random() < 0.5 ? -1 : 1) * spProf.rV * 0.026 * rM;
      fps.fovKick = Math.min(18, fps.fovKick + spProf.fov * (fps.ads ? 0.68 : 1.0));
      fps.crosshairBloom = Math.min(30, fps.crosshairBloom + spProf.bloom);
      fps.flashTimer = mods.suppressed ? 0.024 : 0.082;

      if (meta.reloadStyle === 'shotgun_pump') fps.pumpCycleTimer = 0.42;
      if (meta.reloadStyle === 'rpg_warhead' && currentVM.anim.warhead) currentVM.anim.warhead.visible = false;

      ejectShellCasing(meta);

      const muzzleWorld = currentVM.muzzlePos.clone(); currentVM.group.localToWorld(muzzleWorld);
      muzzleLight.color.setHex(meta.muzzleColor); const flare = meta.flare || 1; muzzleLight.intensity = mods.suppressed ? 1.4 : 9.5 * flare; // flare 가 작은 무기는 총구 화염 대신 제 탄이 눈에 띈다
      if (currentVM.flashGrp) {
        currentVM.flashGrp.visible = !mods.suppressed;
        currentVM.flashGrp.rotation.z = Math.random() * Math.PI * 2;
        const fSc = (meta.sfxType === 'barrett' || meta.sfxType === 'shotgun' ? 1.45 : 1.05) * (0.85 + Math.random() * 0.45) * flare;
        currentVM.flashGrp.scale.setScalar(fSc);
      }
      if (flare === 1) spawnSmokePuff(muzzleWorld, new THREE.Vector3((Math.random() - 0.5) * 0.45, 0.85, (Math.random() - 0.5) * 0.45), 0.10, 0.44, 0.38, 0xb6becb, mods.suppressed ? 0.12 : 0.32);
      playWeaponSfx(meta.sfxType, 1.0, mods.suppressed);

      // Exact Camera Center Ray (0ms Frame-0 Instant Hitscan for Pistol/AR/Shotgun/Barrett!)
      raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
      const aimOrigin = raycaster.ray.origin.clone();
      const aimFwd = raycaster.ray.direction.clone().normalize();
      const envT = getWorldRaycastTargets ? getWorldRaycastTargets() : [];
      const physT = (physicsWorld && physicsWorld.getRaycastMeshes) ? physicsWorld.getRaycastMeshes() : [];
      const pursuitM = combatDirector ? combatDirector.getPursuitHitMeshes() : [];
      const bossM = combatDirector ? combatDirector.getBossHitMeshes() : [];
      const carObj = getCarObject ? getCarObject() : null;

      // 유도탄: 조준선이 이미 적에 닿아 있으면 그대로 두고, 빗나갈 때만 가까운 적 쪽으로 휜다
      const seek = sm.homing && !raycaster.intersectObjects(enemyHitMeshes, false).some(h => h.object.userData.enemyRef.alive) ? skills.homingTarget(aimOrigin, aimFwd) : null;

      if (meta.shot) { // arsenal.js 의 탄. 조준점으로 모이는 방향을 넘긴다
        const wide = (fps.ads ? meta.adsSpread : meta.spread) * mods.spreadMult, hits = envT.length ? raycaster.intersectObjects(envT.concat(hitMeshes), false) : [], eHit = raycaster.intersectObjects(enemyHitMeshes, false).find(h => h.object.userData.enemyRef.alive);
        const far = Math.min(hits.length ? hits[0].distance : 120, eHit ? eHit.distance : 120), goal = aimOrigin.clone().addScaledVector(seek ? seek.dir : aimFwd, Math.max(1.6, far)), UP = new THREE.Vector3(0, 1, 0);
        // 벽에 붙어 서면 총구가 벽 너머로 나가므로, 그때는 눈앞에서 나가게 한다
        const from = wallBetween(aimOrigin, muzzleWorld) ? aimOrigin.clone().addScaledVector(aimFwd, 0.1) : muzzleWorld;
        arsenal.fire({ meta, sm, wId, muzzle: from, origin: aimOrigin, fwd: aimFwd, aim(off, eye) {
          const d = eye ? (seek ? seek.dir : aimFwd).clone() : goal.clone().sub(from).normalize(); if (off) d.applyAxisAngle(UP, off);
          return d.add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(wide)).normalize();
        } });
      } else if (meta.fireMode === 'projectile') {
        const aimTargets = envT.concat(physT, pursuitM, bossM, hitMeshes);
        const centerHits = aimTargets.length ? raycaster.intersectObjects(aimTargets, false) : [];
        const convergePoint = (centerHits.length && centerHits[0].distance > 1.2)
          ? centerHits[0].point.clone()
          : aimOrigin.clone().addScaledVector(aimFwd, 180);
        const baseDir = convergePoint.clone().sub(muzzleWorld).normalize();
        for (let k = 0; k <= sm.extra; k++) {
          const dir = baseDir.clone(), off = k ? (k % 2 ? 1 : -1) * Math.ceil(k / 2) * sm.spread : 0;
          if (off) dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), off);
          const rMesh = createFlyingRocketMesh(); rMesh.position.copy(muzzleWorld); rMesh.lookAt(muzzleWorld.clone().add(dir)); scene.add(rMesh);
          const main = k === 0;
          activeRockets.push({ mesh: rMesh, pos: muzzleWorld.clone(), vel: dir.multiplyScalar(sm.homing ? 90 : 142), life: 3.5, smokeAcc: 0, radius: (meta.explosionRadius || 16) * (main ? 1 : 0.55), wId, homing: sm.homing, damage: 240 * sm.dmg * (main ? 1 : sm.extraDmg) });
        }
      } else {
        const spread = (fps.ads ? meta.adsSpread : meta.spread) * mods.spreadMult;
        const basePellets = meta.pellets || 1, pellets = basePellets + sm.extra;
        const impulseMap = { barrett: 290, ar: 96, pistol: 64, shotgun: 68 };
        const penMap = { barrett: 2, ar: 1, pistol: 0, shotgun: 0 };
        const pierceMap = { barrett: 2, ar: 0, pistol: 0, shotgun: 0 };
        const knockMap = { barrett: 24.0, shotgun: 18.0, ar: 8.5, pistol: 7.5 };
        const camRight = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).normalize();
        const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion).normalize();
        const shotBatch = { playedSfx: false };

        for (let p = 0; p < pellets; p++) {
          const extra = p >= basePellets, wide = spread + (extra ? sm.spread : 0);
          const offX = (Math.random() - 0.5) * wide;
          const offY = (Math.random() - 0.5) * wide;
          const dir = (seek ? seek.dir : aimFwd).clone().addScaledVector(camRight, offX).addScaledVector(camUp, offY).normalize();
          resolveInstantShotRay({
            muzzlePos: muzzleWorld,
            origin: aimOrigin,
            dir,
            damage: meta.damage * (stage.active ? stage.gunPower(wId) : 1) * sm.dmg * (extra ? sm.extraDmg : 1),
            wId,
            sfxType: meta.sfxType,
            isFirstPellet: p === 0,
            knockForce: knockMap[meta.sfxType] || meta.knock || 8.0,
            impulse: impulseMap[meta.sfxType] || 75,
            penetration: penMap[meta.sfxType] || 0,
            pierceLeft: (pierceMap[meta.sfxType] || meta.pierce || 0) + (sm.pierce || 0),
            ricochetsLeft: 1,
            tracerColor: sm.color || meta.tracerColor || 0xffe49e,
            envTargets: envT,
            physMeshes: physT,
            pursuitMeshes: pursuitM,
            bossMeshes: bossM,
            carObj,
            shotBatch
          });
        }
      }

      skills.onShot(wId, muzzleWorld, aimFwd);

      if (fps.mpActive && onPlayerFired) {
        onPlayerFired(muzzleWorld, aimFwd, meta.sfxType);
      }

      if (fps.mags[wId] <= 0) startReload();
      updateFPSHud();
    }

    function triggerFire(isInitialClick) {
      if (!currentVM || fps.armoryOpen || fps.paused || fps.reloading || fps.deathCineTimer > 0) return;
      if (fps.dual) { heroes.slash(); return; }
      if (fps.meleeOut) { triggerKnifeSlash(); return; }
      if (fps.fireCooldown > 0) return;
      if (currentVM.meta.fireMode === 'semi' || currentVM.meta.fireMode === 'projectile') { if (!isInitialClick) return; fireSingleShot(); }
      else fireSingleShot();
    }

    /* -----------------------------------------------------------------------
       7. ENTER / EXIT FPS + INPUT + MOBILE TOUCH API
       ----------------------------------------------------------------------- */
    function enterFPS(carPos, carHeading, ejectSpeed = 0) {
      if (fps.active) return;
      fps.active = true; fps.armoryOpen = false;
      const isEjectLaunch = Math.abs(ejectSpeed) > 13;
      const rightX = Math.cos(carHeading), rightZ = -Math.sin(carHeading);
      const spawnX = isEjectLaunch ? carPos.x : (carPos.x + rightX * 3.6);
      const spawnZ = isEjectLaunch ? carPos.z : (carPos.z + rightZ * 3.6);
      const startY = arenaSystem ? arenaSystem.getFloorHeightAt(spawnX, spawnZ, carPos.y + 1).y : 0;
      fps.pos.set(spawnX, startY + (isEjectLaunch ? 2.6 : 1.72), spawnZ);
      if (arenaSystem) arenaSystem.resolveCircleCollision(fps.pos, 0.58, false);
      fps.velY = isEjectLaunch ? 14.8 : 0;
      fps.onGround = !isEjectLaunch;
      fps.airJumpsLeft = fps.maxAirJumps;
      fps.ejectVelX = isEjectLaunch ? Math.sin(carHeading) * Math.min(20, Math.abs(ejectSpeed) * 0.45) : 0;
      fps.ejectVelZ = isEjectLaunch ? Math.cos(carHeading) * Math.min(20, Math.abs(ejectSpeed) * 0.45) : 0;
      fps.crouch = false; fps.eyeHeight = 1.72;
      fps.yaw = carHeading + Math.PI; fps.pitch = isEjectLaunch ? -0.18 : 0;
      fps.ads = false; fps.adsBlend = 0; fps.mouseDown = false;

      if (!currentVM) equipWeapon(0, true);
      vmPivot.visible = true;
      camera.near = 0.08; camera.fov = 68; camera.updateProjectionMatrix();

      const hud = document.getElementById('fps-hud'); if (hud) hud.classList.add('visible');
      if (isEjectLaunch) {
        fps.autoBtTimer = 1.65;
        fps.fovKick = 12;
        toggleBulletTime(true);
        playDashSfx(true);
        if (showToast) showToast('⚡ SUPER EJECT-LAUNCH! 공중 불릿 타임 발동!');
      } else {
        if (showToast && !stage.active) showToast('전투 아레나! [Q] 불릿타임 · [V] 대시 · [SPACE×2] 이단점프 · [F] 탑승');
      }
      updateFPSHud(); requestLock();
    }

    function exitFPS() {
      if (!fps.active) return;
      heroes.end(true);
      fps.active = false; fps.armoryOpen = false; fps.mouseDown = false; fps.ads = false; fps.crouch = false;
      loot.hideCard(); arsenal.clear();
      fps.bulletTimeActive = false; fps.autoBtTimer = 0;
      const btVig = document.getElementById('fps-bt-vignette'); if (btVig) btVig.classList.remove('active');
      vmPivot.visible = false;
      camera.rotation.order = 'XYZ'; camera.near = 0.5; camera.fov = 60; camera.updateProjectionMatrix();

      const hud = document.getElementById('fps-hud'); if (hud) hud.classList.remove('visible');
      const scope = document.getElementById('fps-sniper-scope'); if (scope) scope.classList.remove('active');
      closeArmory(); closePauseMenu(true);
      if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
    }

    function openPauseMenu(silent = false) {
      if (!fps.active || fps.armoryOpen || fps.deathCineTimer > 0 || fps.victoryCineTimer > 0) return;
      if (combatDirector && combatDirector.director.matchState !== 'playing') return;
      fps.paused = true; fps.mouseDown = false; fps.ads = false;
      const el = document.getElementById('fps-pause-overlay');
      if (el) el.classList.add('open');
      if (!silent && sfx && sfx.playPauseClick) sfx.playPauseClick(true);
    }

    function closePauseMenu(silent = false) {
      fps.paused = false;
      const el = document.getElementById('fps-pause-overlay');
      if (el) el.classList.remove('open');
      if (!silent && sfx && sfx.playPauseClick) sfx.playPauseClick(false);
    }

    function setMouseSensitivity(v) {
      fps.mouseSens = Math.max(0.35, Math.min(2.4, Number(v) || 1.0));
      try { if (typeof localStorage !== 'undefined') localStorage.setItem('apex_sens', String(fps.mouseSens)); } catch (e) {}
    }

    function setBaseFov(v) {
      fps.baseFov = Math.max(58, Math.min(96, Math.round(Number(v) || 68)));
      try { if (typeof localStorage !== 'undefined') localStorage.setItem('apex_fov', String(fps.baseFov)); } catch (e) {}
    }

    function requestLock() {
      const el = document.getElementById('canvas-container');
      if (window.ApexTouch.on()) return; // 휴대폰에는 마우스를 가둘 일이 없다
      if (el && el.requestPointerLock && !fps.armoryOpen && !fps.paused) { try { el.requestPointerLock(); } catch (e) {} }
    }

    document.addEventListener('pointerlockchange', () => {
      fps.pointerLocked = !!document.pointerLockElement;
      if (fps.pointerLocked) {
        closePauseMenu(true);
      } else if (fps.active && !fps.armoryOpen && !fps.deathCineTimer && !fps.victoryCineTimer) {
        if (!combatDirector || combatDirector.director.matchState === 'playing') {
          openPauseMenu(false);
        }
      }
    });

    window.addEventListener('mousemove', e => {
      if (!fps.active || !fps.pointerLocked || fps.armoryOpen || fps.paused || fps.deathCineTimer > 0) return;
      const sens = (fps.ads ? 0.0012 : 0.0022) * fps.mouseSens;
      fps.yaw -= e.movementX * sens;
      fps.pitch = Math.max(-1.38, Math.min(1.38, fps.pitch - e.movementY * sens));
      fps.swayX = Math.max(-0.04, Math.min(0.04, fps.swayX - e.movementX * 0.00018));
      fps.swayY = Math.max(-0.04, Math.min(0.04, fps.swayY + e.movementY * 0.00018));
    });

    window.addEventListener('mousedown', e => {
      if (!fps.active || fps.armoryOpen || fps.paused || fps.deathCineTimer > 0) return;
      if (e.target && e.target.closest && e.target.closest('#fps-armory, #stage-panel, #hud-minimap, #fps-pause-overlay, #match-result-overlay, #global-utils, #touch-pad, button')) return;
      if (!fps.pointerLocked) { requestLock(); return; }
      if (e.button === 0) { fps.mouseDown = true; triggerFire(true); }
      else if (e.button === 2) { fps.ads = true; if (sfx) sfx.playAimSfx(true); }
    });
    window.addEventListener('mouseup', e => {
      if (e.button === 0) fps.mouseDown = false;
      if (e.button === 2) { if (fps.ads && sfx) sfx.playAimSfx(false); fps.ads = false; }
    });
    window.addEventListener('contextmenu', e => { if (fps.active) e.preventDefault(); });
    window.addEventListener('wheel', e => {
      if (!fps.active || fps.armoryOpen || fps.paused) return;
      cycleOwnedWeapon(e.deltaY > 0 ? 1 : -1);
    }, { passive: true });

    /* -----------------------------------------------------------------------
       8. AAA TACTICAL WORKBENCH ARMORY [B] (5-SLOT LOADOUT + LIVE STATS!)
       ----------------------------------------------------------------------- */
    function buyWeapon(wId) {
      const w = weaponsHD.WEAPON_CATALOG[wId];
      if (!w) return false;
      if (fps.ownedWeapons.has(wId)) {
        equipWeapon(wId, false);
        renderArmoryGrid(`w${wId}`);
        return true;
      }
      const cost = w.price || 0;
      const curPts = getPoints ? getPoints() : 0;
      if (curPts < cost) { if (sfx) sfx.playDryFire(); return false; }
      if (onSpendPoints && !onSpendPoints(cost)) return false;
      fps.ownedWeapons.add(wId);
      fps.mags[wId] = w.magSize;
      if (sfx) sfx.playPurchase();
      flashArmorySpend(cost);
      equipWeapon(wId, true);
      renderArmoryGrid(`w${wId}`);
      return true;
    }

    function buyAmmoPool() { return false; }
    function buyAllAmmo() { return false; }

    function renderArmoryGrid(highlightKey = '') {
      const grid = document.getElementById('armory-grid');
      const tabs = document.getElementById('armory-tabs');
      const bench = document.getElementById('armory-bench-bar');
      const ptsBadge = document.getElementById('armory-points-val');
      const curPts = getPoints ? getPoints() : 0;
      if (ptsBadge) ptsBadge.textContent = `${curPts.toLocaleString()} P`;
      if (!grid) return;

      if (fps.shopTab === 'ammo' || fps.shopTab === 'utils') fps.shopTab = 'gear';
      if (tabs) {
        tabs.style.display = 'flex';
        tabs.className = 'armory-mode-tabs';
        tabs.innerHTML = `
          <button type="button" class="armory-mode-tab ${fps.shopTab === 'weapons' ? 'active' : ''}" data-tab="weapons">[1] 무기 (5)</button>
          <button type="button" class="armory-mode-tab ${fps.shopTab === 'parts' ? 'active' : ''}" data-tab="parts">[2] 파츠 장착 (18)</button>
          <button type="button" class="armory-mode-tab ${fps.shopTab === 'gear' ? 'active' : ''}" data-tab="gear">[3] 장비 · 유틸 (4)</button>
          <button type="button" class="armory-mode-tab ${fps.shopTab === 'skills' ? 'active' : ''}" data-tab="skills">[4] 총기 스킬 (${window.ApexWeaponSkills.SKILLS.length})</button>
        `;
        tabs.querySelectorAll('button').forEach(b => {
          b.addEventListener('click', () => { fps.shopTab = b.dataset.tab; renderArmoryGrid(); });
        });
      }
      grid.innerHTML = '';
      if (bench) bench.style.display = ['parts', 'skills'].includes(fps.shopTab) ? 'flex' : 'none';

      const getImg = (k) => (weaponsHD.getShopPreview ? weaponsHD.getShopPreview(k) : '');

      function makeTile({ imgKey, name, subMeta, statBars, badge, priceTag, active, locked, dim, onClick }) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'shop-tile' + (active ? ' equipped' : '') + (locked ? ' locked' : '') + (dim ? ' dim' : '') + (highlightKey && highlightKey === imgKey ? ' just-bought' : '');
        const imgUrl = getImg(imgKey);
        const barsHtml = statBars ? `<div class="shop-mini-bars">${statBars.map(r => `<div class="shop-mini-row"><span>${r.lbl}</span><div class="shop-mini-track"><i style="width:${Math.min(100, Math.max(8, r.val))}%;"></i></div></div>`).join('')}</div>` : '';
        card.innerHTML = `
          <div class="shop-tile-media">
            ${imgUrl ? `<img src="${imgUrl}" alt="${name}">` : `<div class="shop-tile-fallback">${name}</div>`}
            ${badge ? `<span class="shop-tile-badge">${badge}</span>` : ''}
            ${priceTag ? `<span class="shop-tile-price">${priceTag}</span>` : ''}
          </div>
          <div class="shop-tile-body">
            <div class="shop-tile-name">${name}</div>
            ${subMeta ? `<div class="shop-tile-meta">${subMeta}</div>` : ''}
            ${barsHtml}
          </div>
        `;
        card.addEventListener('click', onClick);
        return card;
      }

      if (fps.shopTab === 'weapons') {
        weaponsHD.WEAPON_CATALOG.filter(w => !w.build).forEach(w => {
          const owned = fps.ownedWeapons.has(w.id);
          const equipped = w.id === fps.weaponIdx;
          const canBuy = curPts >= (w.price || 0);
          const mods = getWeaponMods(w.id);
          const st = w.stats || { dmg: 70, rof: 60, acc: 80 };
          grid.appendChild(makeTile({
            imgKey: `w${w.id}`,
            name: w.name,
            subMeta: `${w.desc} · 탄창 ${mods.magSize}발 / ∞<br>${window.ApexWeaponSkills.GRADES[fps.guns[w.id].grade].name} ${fps.guns[w.id].skills.map(id => window.ApexWeaponSkills.BY_ID[id].icon + window.ApexWeaponSkills.BY_ID[id].name).join(' ')}`,
            statBars: [
              { lbl: '화력', val: st.dmg },
              { lbl: '연사', val: st.rof },
              { lbl: '명중', val: Math.min(100, Math.round(st.acc / Math.max(0.5, mods.spreadMult))) }
            ],
            badge: equipped ? '장착 중' : (owned ? '보유 · 클릭 장착' : `${w.catLabel}`),
            priceTag: owned ? '장착' : `${w.price} P`,
            active: equipped,
            locked: !owned,
            dim: !owned && !canBuy,
            onClick: () => {
              if (owned) { equipWeapon(w.id, false); closeArmory(); requestLock(); }
              else buyWeapon(w.id);
            }
          }));
        });
        return;
      }

      if (fps.shopTab === 'gear') {
        grid.appendChild(makeTile({
          imgKey: 'g_medkit',
          name: '구급상자 [H]',
          subMeta: '즉시 체력 +65 회복',
          badge: `보유 ${fps.medkits}`,
          priceTag: '45 P',
          active: false, locked: false, dim: curPts < 45,
          onClick: () => buyMedkit()
        }));
        grid.appendChild(makeTile({
          imgKey: 'g_armor',
          name: '전술 방탄판',
          subMeta: '방탄 AP 최대(50) 복구 · 피해 65% 흡수',
          badge: `AP ${Math.ceil(fps.armor)}/${fps.maxArmor}`,
          priceTag: fps.armor >= fps.maxArmor ? '최대' : '55 P',
          active: fps.armor >= fps.maxArmor, locked: false, dim: curPts < 55 || fps.armor >= fps.maxArmor,
          onClick: () => buyArmor()
        }));
        UTIL_CATALOG.forEach(u => {
          const cnt = fps.utilities[u.id] || 0;
          const full = cnt >= u.max;
          grid.appendChild(makeTile({
            imgKey: u.imgKey,
            name: `${u.name} [${u.key}]`,
            subMeta: u.id === 'frag' ? '광역 폭발 · 균열 벽 폭파' : '9초간 벽 투시 · 피해 +15%',
            badge: `${cnt} / ${u.max}`,
            priceTag: full ? '최대' : `${u.price} P`,
            active: cnt > 0, locked: false, dim: full || curPts < u.price,
            onClick: () => { if (buyUtility(u.id)) { flashArmorySpend(u.price); renderArmoryGrid(u.imgKey); } }
          }));
        });
        return;
      }

      if (fps.shopTab === 'skills') { renderSkillTab(grid, bench, getImg); return; }

      // TAB: SHARED GUNSMITH WORKBENCH (5-SLOT LOADOUT + LIVE STATS + 18 PARTS!)
      if (!fps.ownedWeapons.has(fps.gunsmithWeaponId)) fps.gunsmithWeaponId = fps.weaponIdx;
      const wId = fps.gunsmithWeaponId;
      const wmCur = weaponsHD.WEAPON_CATALOG[wId];
      const eq = fps.equippedAttachments[wId];
      const mods = getWeaponMods(wId);
      const slotLabels = { muzzle: '총구', optic: '조준경', underbarrel: '하부', stock: '개머리판', mag: '탄창' };

      if (bench) {
        const recRed = Math.round((1 - mods.recoilMult) * 100);
        const accBoost = Math.round((1 - mods.spreadMult) * 100);
        const relRed = Math.round((1 - mods.reloadSec / wmCur.reloadSec) * 100);
        const wBtnsHtml = Array.from(fps.ownedWeapons).sort((a, b) => a - b).map(oid => {
          const wm = weaponsHD.WEAPON_CATALOG[oid];
          const img = getImg(`w${oid}`);
          return `<button type="button" class="gunsmith-wbtn${oid === wId ? ' active' : ''}" data-wid="${oid}">${img ? `<img src="${img}" alt="${wm.name}">` : ''}<span>${wm.name}</span></button>`;
        }).join('');
        const slotsHtml = (weaponsHD.ATTACHMENT_SLOTS || []).map(sl => {
          const pid = eq[sl.key];
          const pObj = pid ? (weaponsHD.ATTACHMENT_CATALOG || []).find(x => x.id === pid) : null;
          return `<div class="bench-slot-pill${pObj ? ' filled' : ''}"><small>${sl.label}</small><strong>${pObj ? pObj.name : '비어 있음'}</strong></div>`;
        }).join('');
        bench.innerHTML = `
          <div class="bench-top">
            <div class="bench-weapons">${wBtnsHtml}</div>
            <div class="bench-live-stats">
              <span>탄창 <b class="${mods.magSize > wmCur.magSize ? 'boosted' : ''}">${mods.magSize}발</b></span>
              <span>장전 <b class="${relRed > 0 ? 'boosted' : ''}">${mods.reloadSec.toFixed(2)}s</b></span>
              <span>반동 제어 <b class="${recRed > 0 ? 'boosted' : ''}">${recRed > 0 ? '-' + recRed + '%' : '기본'}</b></span>
              <span>집탄 보정 <b class="${accBoost > 0 ? 'boosted' : ''}">${accBoost > 0 ? '+' + accBoost + '%' : '기본'}</b></span>
              ${mods.suppressed ? '<span><b class="boosted">소음기 활성</b></span>' : ''}
            </div>
          </div>
          <div class="bench-slots-row">${slotsHtml}</div>
        `;
        bench.querySelectorAll('.gunsmith-wbtn').forEach(b => {
          b.addEventListener('click', () => {
            const oid = Number(b.dataset.wid);
            fps.gunsmithWeaponId = oid;
            equipWeapon(oid, true);
            renderArmoryGrid();
          });
        });
      }

      (weaponsHD.ATTACHMENT_CATALOG || []).forEach(part => {
        const isOwned = fps.ownedParts.has(part.id);
        const isEq = eq[part.slot] === part.id;
        grid.appendChild(makeTile({
          imgKey: `p_${part.id}`,
          name: part.name,
          subMeta: part.summary || slotLabels[part.slot],
          badge: isEq ? `장착 중 · ${slotLabels[part.slot]}` : (isOwned ? `보유 · ${slotLabels[part.slot]}` : slotLabels[part.slot]),
          priceTag: isEq ? '해제' : (isOwned ? '장착' : `${part.price} P`),
          active: isEq,
          locked: !isOwned,
          dim: !isOwned && curPts < part.price,
          onClick: () => {
            const wasOwned = fps.ownedParts.has(part.id);
            if (buyOrToggleAttachment(wId, part.id)) {
              if (!wasOwned) flashArmorySpend(part.price);
              renderArmoryGrid(`p_${part.id}`);
            }
          }
        }));
      });
    }
    // [4] 총기 스킬: 등급에 따라 1·2·3개를 골라 낀다
    function renderSkillTab(grid, bench, getImg) {
      const { TEST_MODE, GRADES, SKILLS, BY_ID } = window.ApexWeaponSkills, cat = weaponsHD.WEAPON_CATALOG;
      if (!cat[fps.skillWeaponId] || !(TEST_MODE || fps.ownedWeapons.has(fps.skillWeaponId))) fps.skillWeaponId = fps.weaponIdx;
      const wId = fps.skillWeaponId, gun = fps.guns[wId], g = GRADES[gun.grade];
      const redraw = () => { if (sfx) sfx.playEquipSfx(); updateFPSHud(); renderArmoryGrid(); };
      if (bench) {
        const slots = Array.from({ length: g.slots }, (_, i) => { const s = BY_ID[gun.skills[i]]; return `<div class="bench-slot-pill${s ? ' filled' : ''}"><small>스킬 ${i + 1}</small><strong>${s ? `${s.icon} ${s.name}` : '비어 있음'}</strong></div>`; }).join('');
        bench.innerHTML = `
          <div class="bench-top">
            <div class="bench-weapons">${cat.filter(w => TEST_MODE || fps.ownedWeapons.has(w.id)).map(w => { const img = getImg(`w${w.id}`); return `<button type="button" class="gunsmith-wbtn${w.id === wId ? ' active' : ''}" data-wid="${w.id}">${img ? `<img src="${img}" alt="">` : ''}<span>${w.name}${fps.ownedWeapons.has(w.id) ? '' : ' (미보유)'}</span></button>`; }).join('')}</div>
            <div class="grade-row"><span>등급${TEST_MODE ? ' (테스트 모드)' : ''}</span>${GRADES.map((q, i) => `<button type="button" class="grade-btn${i === gun.grade ? ' active' : ''}" style="--gc:${q.css}" data-grade="${i}" ${TEST_MODE ? '' : 'disabled'}>${q.name} · ${q.slots}칸</button>`).join('')}</div>
          </div>
          <div class="bench-slots-row">${slots}</div>`;
        bench.querySelectorAll('.gunsmith-wbtn').forEach(b => b.addEventListener('click', () => { fps.skillWeaponId = Number(b.dataset.wid); redraw(); }));
        bench.querySelectorAll('.grade-btn').forEach(b => b.addEventListener('click', () => { if (skills.setGrade(wId, Number(b.dataset.grade))) redraw(); }));
      }
      SKILLS.filter(s => !s.late).forEach(s => {
        const on = gun.skills.includes(s.id), open = skills.unlocked.has(s.id), b = document.createElement('button');
        b.type = 'button'; b.className = 'skill-tile' + (on ? ' equipped' : '') + (open ? '' : ' dim'); b.dataset.skill = s.id;
        b.innerHTML = `<span class="skill-icon">${s.icon}</span><span class="skill-text"><b>${s.name}</b><i>${s.desc}</i></span><em>${on ? '장착 중' : (open ? '장착' : '미발견')}</em>`;
        b.addEventListener('click', () => { if (skills.toggle(wId, s.id)) redraw(); });
        grid.appendChild(b);
      });
    }
    // view: 스테이지에서 열 화면. 'bag' 가방 [B] / 'map' 지도 [M]
    function openArmory(view = 'bag') {
      if (!fps.active || fps.deathCineTimer > 0) return;
      closePauseMenu(true);
      fps.armoryOpen = true; fps.mouseDown = false; fps.ads = false;
      if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
      if (stage.active) { // 스테이지에는 상점이 없다
        stage.openPanel(view); fps.armoryOpen = stage.S.panel; if (sfx && sfx.playArmoryToggle) sfx.playArmoryToggle(true); return;
      }
      const el = document.getElementById('fps-armory'); if (el) el.classList.add('open');
      if (sfx && sfx.playArmoryToggle) sfx.playArmoryToggle(true);
      renderArmoryGrid();
    }
    function closeArmory(silent = false) {
      const wasOpen = fps.armoryOpen;
      fps.armoryOpen = false; stage.closePanel();
      const el = document.getElementById('fps-armory'); if (el) el.classList.remove('open');
      if (wasOpen && !silent && sfx && sfx.playArmoryToggle) sfx.playArmoryToggle(false);
    }
    function toggleArmory(view = '') {
      if (fps.armoryOpen && stage.active && view && stage.S.view !== view) { stage.openPanel(view); return; } // 지도 ↔ 가방 바로 전환
      if (fps.armoryOpen) { closeArmory(); requestLock(); } else openArmory(view || 'bag');
    }
    function setArmoryTab(tabKey) {
      if (!fps.armoryOpen || stage.active) return;
      if (['weapons', 'parts', 'gear', 'skills'].includes(tabKey)) { fps.shopTab = tabKey; renderArmoryGrid(); }
    }

    /* -----------------------------------------------------------------------
       9. HUD SYNC & PER-FRAME PHYSICS / AI BOTS / BALLISTICS / FOOTSTEPS LOOP
       ----------------------------------------------------------------------- */
    function updateFPSHud() {
      if (!currentVM) return;
      const m = currentVM.meta, wId = fps.weaponIdx;
      const nameEl = document.getElementById('fps-weapon-name');
      const catEl  = document.getElementById('fps-weapon-cat');
      const ammoEl = document.getElementById('fps-ammo-cur');
      const maxEl  = document.getElementById('fps-ammo-max');
      const scoreEl= document.getElementById('fps-target-score');
      const comboEl= document.getElementById('fps-combo-badge');
      const hpBar  = document.getElementById('fps-hp-bar');
      const apBar  = document.getElementById('fps-ap-bar');
      const hpVal  = document.getElementById('fps-hp-val');

      const curPts = getPoints ? getPoints() : 0;
      const { GRADES, BY_ID, gunName } = window.ApexWeaponSkills, gun = fps.guns[wId], duel = fps.pvpDuelMode;
      if (nameEl && fps.dual) { nameEl.textContent = heroes.hero.ult.name; nameEl.style.setProperty('--gc', heroes.hero.css); }
      else if (nameEl && fps.meleeOut) { nameEl.textContent = '전술 나이프'; nameEl.style.setProperty('--gc', '#ffffff'); }
      else if (nameEl) { nameEl.textContent = duel ? m.name : gunName(gun, m.name); nameEl.style.setProperty('--gc', duel ? '#ffffff' : GRADES[gun.grade].css); }
      const skEl = document.getElementById('fps-gun-skills');
      if (skEl) skEl.innerHTML = fps.dual ? '<span>좌클릭으로 베기 · 무적 · 은신</span>' : fps.meleeOut ? `<span>좌클릭으로 베기 · 피해 ${KNIFE_DMG}</span>` : duel ? '' : gun.skills.map(id => `<span>${BY_ID[id].icon} ${BY_ID[id].name}${id === 'frenzy' && skills.state.frenzy ? ` ×${skills.state.frenzy}` : ''}</span>`).join('');
      if (catEl)  catEl.textContent  = fps.reloading ? '재장전' : (fps.thirdPerson ? '3인칭 [P]' : '1인칭 [P]');
      if (ammoEl) ammoEl.textContent = fps.meleeOut || fps.dual ? '∞' : fps.reloading ? '--' : String(fps.mags[wId]);
      if (maxEl)  maxEl.textContent  = fps.meleeOut || fps.dual ? '' : '/ ∞';
      if (scoreEl) scoreEl.textContent = fps.pvpDuelMode
        ? `킬 ${fps.kills} · ${curPts.toLocaleString()} P`
        : stage.active ? `LV.${stage.S.level} · 킬 ${fps.kills}`
        : `생존 적 ${getAliveWorldBotCount()} · 킬 ${fps.kills} · ${curPts.toLocaleString()} P`;
      if (comboEl) comboEl.style.opacity = '0';
      if (hpBar) hpBar.style.width = `${Math.max(0, Math.min(100, (fps.hp / fps.maxHp) * 100))}%`;
      if (apBar) apBar.style.width = `${Math.max(0, Math.min(100, (fps.armor / fps.maxArmor) * 100))}%`;
      if (hpVal) hpVal.textContent = `HP ${Math.ceil(fps.hp)}${stage.active || fps.hpMul > 1 ? `/${fps.maxHp}` : ''} · AP ${Math.ceil(fps.armor)} · ${window.ApexTouch.key('[H] ')}구급 ${fps.medkits}`;

      const btBar = document.getElementById('fps-bt-bar');
      const btLabel = document.getElementById('fps-bt-label');
      const dashEl = document.getElementById('fps-dash-pips');
      if (btBar) btBar.style.width = `${Math.max(0, Math.min(100, (fps.btEnergy / fps.maxBtEnergy) * 100))}%`;
      if (btLabel) btLabel.textContent = fps.bulletTimeActive ? '슬로우 [Q]' : '불릿타임 [Q]';
      if (dashEl) {
        let p = '';
        for (let i = 0; i < fps.maxDashCharges; i++) p += (i < fps.dashCharges ? '◆ ' : '◇ ');
        dashEl.textContent = `대시 [V] ${p.trim()}`;
      }
      const lv = document.getElementById('fps-lowhp-vignette');
      if (lv) lv.classList.toggle('active', fps.hp > 0 && fps.hp <= 30);
      if (stage.active) stage.syncHud();

      // Compact Zero-Background Owned Weapon Slot Strip ([1] M9A3  [2] M4A1 ...)
      const stripEl = document.getElementById('fps-weapon-strip');
      if (stripEl) {
        const shortNames = ['M9A3', 'M4A1', 'M870', 'BARRETT', 'RPG-7', ...weaponsHD.WEAPON_CATALOG.slice(5).map(w => w.short)], tag = k => window.ApexTouch.key(`<b>[${k}]</b>`);
        stripEl.innerHTML = stage.active ? Array.from({ length: stage.STAGE.bag }, (_, i) => {
          const it = stage.S.bag[i];
          return `<span class="ws-item${i === stage.S.cur && !fps.meleeOut ? ' active' : ''}" data-slot="${i}" style="--gc:${it ? GRADES[it.gun.grade].css : '#8b8478'}">${tag(i + 1)}${it ? shortNames[it.wId] : '빈 칸'}</span>`;
        }).join('') : Array.from(fps.ownedWeapons).sort((a, b) => a - b).map(id => {
          return `<span class="ws-item${id === wId && !fps.meleeOut ? ' active' : ''}" data-slot="${id}" style="--gc:${duel ? '#ffffff' : GRADES[fps.guns[id].grade].css}">${tag(id + 1)}${shortNames[id] || weaponsHD.WEAPON_CATALOG[id].catLabel}</span>`;
        }).join('');
        stripEl.innerHTML += `<span class="ws-item${fps.meleeOut ? ' active' : ''}" data-slot="knife" style="--gc:#ffffff">${tag(stage.active ? stage.STAGE.bag + 1 : 'F')}나이프</span>`;
      }

      // Update 2-Utility Bottom Hotbar (Frag + Recon ONLY!)
      const uMap = [['util-frag', 'frag'], ['util-recon', 'recon']];
      uMap.forEach(([domId, key]) => {
        const el = document.getElementById(domId);
        if (!el) return;
        const cnt = fps.utilities[key] || 0;
        const iEl = el.querySelector('i');
        el.classList.toggle('empty', cnt <= 0);
        if (iEl) iEl.textContent = String(cnt);
      });
      // 탄창이 30% 이하로 남으면 비기 전에 장전하라고 알린다 (세 발 이하인 총은 다 쏘면 저절로 장전되므로 뺀다)
      const gunOut = !fps.meleeOut && !fps.dual, mag = getWeaponMods(wId).magSize, left = fps.mags[wId];
      const low = gunOut && !fps.reloading && left > 0 && left <= Math.floor(mag * 0.3);
      const hintEl = document.getElementById('fps-reload-hint'), rlSlot = document.getElementById('util-reload');
      if (ammoEl) ammoEl.classList.toggle('low', low);
      if (hintEl) { hintEl.textContent = `${window.ApexTouch.key('[R] ')}장전하세요`; hintEl.classList.toggle('show', low); }
      if (rlSlot) { rlSlot.classList.toggle('armed', low); rlSlot.classList.toggle('empty', !gunOut || fps.reloading || left >= mag); }
      window.ApexTouch.sync(fps, { low, off: !gunOut || fps.reloading || left >= mag });
    }

    const _segRay = new THREE.Raycaster();
    _segRay.layers.enable(1); // 저사양에서 그리지 않는 먼 소품(레이어 1)도 판정에는 포함
    const _nMat = new THREE.Matrix3();

    function updateFPS(dt, tSec, keys, carPos, rawDt = dt) {
      // Unscaled Hit-Stop & Bullet-Time Energy Management
      if (fps.hitStopTimer > 0) fps.hitStopTimer = Math.max(0, fps.hitStopTimer - rawDt);
      if (fps.jumpPadCd > 0) fps.jumpPadCd = Math.max(0, fps.jumpPadCd - rawDt);
      if (fps.dashInvuln > 0) fps.dashInvuln = Math.max(0, fps.dashInvuln - rawDt);
      if (fps.fovKick > 0) fps.fovKick = Math.max(0, fps.fovKick - rawDt * 28);

      if (fps.active) {
        if (fps.bulletTimeActive) {
          if (fps.autoBtTimer > 0) {
            fps.autoBtTimer -= rawDt;
            if (fps.autoBtTimer <= 0) toggleBulletTime(false);
          } else {
            fps.btEnergy = Math.max(0, fps.btEnergy - 24 * rawDt);
            if (fps.btEnergy <= 0) toggleBulletTime(false);
          }
        } else if (fps.btEnergy < fps.maxBtEnergy) {
          fps.btEnergy = Math.min(fps.maxBtEnergy, fps.btEnergy + 12 * rawDt);
        }
        if (fps.dashCharges < fps.maxDashCharges) {
          fps.dashRecharge += rawDt;
          if (fps.dashRecharge >= 1.45) {
            fps.dashRecharge = 0;
            fps.dashCharges++;
            updateFPSHud();
          }
        }
        const btBar = document.getElementById('fps-bt-bar');
        if (btBar) btBar.style.width = `${Math.max(0, Math.min(100, (fps.btEnergy / fps.maxBtEnergy) * 100))}%`;
      }
      // 1) Update static/moving targets
      for (let i = 0; i < targets.length; i++) {
        const t = targets[i];
        if (t.knocked) {
          t.respawnTimer -= dt;
          if (t.type === 'steel' && t.hinge) t.hinge.rotation.x += (-Math.PI * 0.48 - t.hinge.rotation.x) * Math.min(1, dt * 14);
          if (t.respawnTimer <= 0) { t.knocked = false; t.hp = t.maxHp; t.root.visible = true; }
        } else {
          if (t.type === 'steel' && t.hinge) t.hinge.rotation.x += (0 - t.hinge.rotation.x) * Math.min(1, dt * 10);
          else if (t.type === 'moving' && t.carriage) t.carriage.position.x = Math.sin(tSec * t.speed + t.phase) * 4.6;
          else if (t.type === 'drone') {
            t.root.position.x = t.basePos.x + Math.sin(tSec * t.speed + t.phase) * 4.2;
            t.root.position.y = t.basePos.y + Math.sin(tSec * t.speed * 1.7 + t.phase) * 1.2;
            t.root.position.z = t.basePos.z + Math.cos(tSec * t.speed + t.phase) * 2.4;
            t.root.rotation.y = tSec * 1.6;
          }
        }
      }

      // 1B) Update 7 Articulated Human Enemy Soldiers (4 Archetypes: Assault, Fast Rusher, Laser Sniper, Gold Heavy!)
      if (carCannonCd > 0) carCannonCd -= dt;
      const envTargets = getWorldRaycastTargets ? getWorldRaycastTargets() : [];
      const activeTargetPos = fps.active ? fps.pos : (carPos || fps.pos);
      stage.update(dt, rawDt);
      const wantedLvl = combatDirector && !stage.active ? combatDirector.director.wantedLevel : 1; // 스테이지 난이도는 방 깊이로만 오른다

      // Update Real-Time Multiplayer Rival Human Operator!
      if (mpRival.active && mpRival.rig) {
        const prevX = mpRival.pos.x, prevZ = mpRival.pos.z;
        mpRival.pos.lerp(mpRival.targetPos, Math.min(1, rawDt * 14));
        let dYaw = mpRival.targetYaw - mpRival.yaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        mpRival.yaw += dYaw * Math.min(1, rawDt * 14);
        const rSpd = Math.hypot(mpRival.pos.x - prevX, mpRival.pos.z - prevZ) / Math.max(0.004, rawDt);
        mpRival.stride += rawDt * (rSpd > 0.3 ? rSpd * 1.5 : 1.0);
        mpRival.rig.root.position.copy(mpRival.pos);
        mpRival.rig.root.rotation.y = mpRival.yaw;
        if (mpRival.hitFlash > 0) {
          mpRival.hitFlash -= rawDt;
          if (mpRival.hitFlash <= 0 && mpRival.rig.torsoMat) { mpRival.rig.torsoMat.emissive.setHex(0x000000); mpRival.rig.torsoMat.emissiveIntensity = 0; }
        }
        if (window.ApexHumanRig) {
          window.ApexHumanRig.animateHumanRig(mpRival.rig, mpRival.stride, {
            pose: mpRival.pose, speed: rSpd, aim: mpRival.pose === 'aim', slide: mpRival.pose === 'slide',
            crouch: mpRival.pose === 'crouch', reload: mpRival.pose === 'reload', airborne: mpRival.pose === 'airborne',
            aimPitch: mpRival.pitch
          });
        }
      }

      // Stream nearest 22 alive bots from the 200/400 world population + apply Blue Zone storm attrition!
      const bzNow = arenaSystem && arenaSystem.getBlueZone ? arenaSystem.getBlueZone() : { radius: 700, dps: 4 };
      streamActiveBots(activeTargetPos, bzNow.radius, bzNow.dps, dt);
      enemyModels.frustum.setFromProjectionMatrix(enemyModels.vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));

      if (!fps.pvpDuelMode) skills.update(dt);
      for (let i = 0; i < (fps.pvpDuelMode ? 0 : enemies.length); i++) {
        const e = enemies[i];
        if (!e.alive) {
          if (e.laserBeam) e.laserBeam.visible = false;
          // True Physics Ragdoll Flight, Gravity, Floor Bounce & Wall Collision!
          if (e.dying) {
            e.fallTimer -= dt;
            e.ragVel.y -= 21.0 * dt;
            e.pos.addScaledVector(e.ragVel, dt);
            const fY = arenaSystem ? arenaSystem.getFloorHeightAt(e.pos.x, e.pos.z, Math.max(0, e.pos.y)).y : 0;
            if (e.pos.y <= fY) {
              e.pos.y = fY;
              e.ragVel.y = Math.abs(e.ragVel.y) > 2.2 ? -e.ragVel.y * 0.28 : 0;
              e.ragVel.x *= Math.max(0, 1 - 9.0 * dt);
              e.ragVel.z *= Math.max(0, 1 - 9.0 * dt);
              e.ragAngX *= Math.max(0, 1 - 8.0 * dt);
              e.ragAngZ *= Math.max(0, 1 - 8.0 * dt);
            }
            if (arenaSystem && arenaSystem.resolveCircleCollision(e.pos, 0.5, false).hitWall) {
              e.ragVel.x *= -0.35; e.ragVel.z *= -0.35;
            }
            e.root.rotation.x = Math.max(-Math.PI * 0.5, e.root.rotation.x + e.ragAngX * dt);
            e.root.rotation.z = Math.max(-0.55, Math.min(0.55, e.root.rotation.z + e.ragAngZ * dt));
            const sinkP = e.fallTimer < 0.55 ? (1.0 - Math.max(0, e.fallTimer / 0.55)) : 0;
            e.root.position.set(e.pos.x, e.pos.y + 0.16 - sinkP * 0.48, e.pos.z);
            e.root.scale.setScalar((e.targetScale || 1.0) * (1.0 - sinkP * 0.55));
            if (e.rig.isGlb) e.rig.update(dt, camera, enemyModels.frustum, true);
            if (e.fallTimer <= 0) { e.dying = false; e.root.visible = false; }
          }
          continue;
        }
        // Smooth Scale-In for newly streamed bots (Zero abrupt 165m Pop-In!)
        if (e.spawnScale !== undefined && e.spawnScale < 1.0) {
          e.spawnScale = Math.min(1.0, e.spawnScale + dt * 4.8);
          e.root.scale.setScalar((e.targetScale || 1.0) * e.spawnScale);
        }
        if (e.flashTimer > 0) { e.flashTimer -= dt; if (e.flashTimer <= 0) e.flashMesh.visible = false; }
        if (e.hitFlash > 0) {
          e.hitFlash -= dt;
          if (e.hitFlash <= 0) restTint(e);
        } else if (e.fx || (e.K && e.K.blast)) restTint(e);
        if (e.knockVel.lengthSq() > 0.04) {
          e.pos.x += e.knockVel.x * dt;
          e.pos.z += e.knockVel.z * dt;
          e.knockVel.multiplyScalar(Math.max(0, 1 - dt * 8.5));
          if (arenaSystem && e.pos.y < 0.5) arenaSystem.resolveCircleCollision(e.pos, 0.55, false);
        }

        // Flashbang Stun State: enemy covers face, stumbles helplessly & CANNOT shoot!
        if (e.stunTimer > 0) {
          e.stunTimer -= dt;
          if (e.laserBeam) e.laserBeam.visible = false;
          e.root.rotation.y += dt * 3.8;
          e.stridePhase += dt * 4.5;
          poseEnemy(e, { pose: 'crouch', speed: e.rig.isGlb ? 0 : 1.5, crouch: true });
          e.root.position.copy(e.pos);
          if (e.rig.isGlb) e.rig.update(dt, camera, enemyModels.frustum);
          continue;
        }

        // 빙결·감전: 그 자리에 굳는다
        if (!e.isBoss && skills.isStunned(e)) {
          if (e.laserBeam) e.laserBeam.visible = false;
          e.root.position.copy(e.pos);
          if (e.rig.isGlb) e.rig.update(dt, camera, enemyModels.frustum, true);
          continue;
        }

        const dToPlayer = e.pos.distanceTo(activeTargetPos);
        const s8LockedRoom = !!(arenaSystem && arenaSystem.isSector8 && e.roomId >= 0 && e.roomId > sector8State.highestUnlockedRoom);
        // 벽 검사는 비싸므로 적마다 엇갈려 약 0.1초에 한 번만 하고 결과를 재사용한다
        e.losTimer = (e.losTimer === undefined ? Math.random() * 0.1 : e.losTimer) - rawDt;
        const canCheckLOS = fps.active && !fps.stealth && !s8LockedRoom && dToPlayer < (e.role === 'sniper' ? 96 : 75);
        let hasLOS = canCheckLOS && !!e.losCached;
        if (!canCheckLOS) e.losCached = false;
        else if (e.losTimer <= 0) {
          e.losTimer = 0.09 + Math.random() * 0.03;
          hasLOS = false;
          const eyeOrigin = new THREE.Vector3(e.pos.x, e.pos.y + 1.55 * (e.rig.stature || 1), e.pos.z);
          if (!isLineBlockedBySmoke(eyeOrigin, fps.pos)) {
            const toP = fps.pos.clone().sub(eyeOrigin);
            const distP = toP.length();
            _segRay.set(eyeOrigin, toP.normalize());
            _segRay.far = distP - 0.3;
            const blocked = envTargets.length ? hitWalls(_segRay, envTargets).length > 0 : false;
            hasLOS = !blocked;
          }
          e.losCached = hasLOS;
        }

        const runSpd = (e.baseSpd || 4.5) * (wantedLvl >= 3 ? 1.15 : 1.0) * (e.fx && e.fx.chill > 0 ? 0.55 : 1);
        let curSpd = 0;
        let isAiming = false;
        let isCrouchPeek = false;
        let act = null;
        if (e.recoilAnim > 0) e.recoilAnim = Math.max(0, e.recoilAnim - dt * 5.0);
        if (e.crouchTimer > 0) e.crouchTimer -= dt;
        if (e.fragCd > 0) e.fragCd -= dt;

        if (e.K && !e.K.gun) { // 괴물·사이코는 enemy-ai.js 가 움직인다
          act = e.isBoss ? stage.bossStep(e, dt) : enemyAI.step(e, dt, { los: hasLOS, target: activeTargetPos, awake: fps.active && !fps.stealth && !s8LockedRoom && (hasLOS || e.garrisonIdx < 0 || !e.K.keep) }); // 근접형은 배치 위치를 지키지 않고 쫓아온다
          if (!e.alive) continue; // 자폭
          curSpd = act.speed; isAiming = act.aiming;
        } else if (hasLOS && dToPlayer < (e.attackRange || 48)) {
          const dx = fps.pos.x - e.pos.x, dz = fps.pos.z - e.pos.z;
          const yawToP = Math.atan2(dx, dz);
          e.root.rotation.y = yawToP;
          isAiming = true;

          // Tactical Enemy Frag Grenade Throw when player camps mid-range (gives Dash/Slide thrill!)
          if ((e.role === 'assault' || e.role === 'heavy') && e.fragCd <= 0 && dToPlayer > 12 && dToPlayer < 36) {
            e.fragCd = 13 + Math.random() * 8;
            const gOrig = new THREE.Vector3(e.pos.x, e.pos.y + 1.55 * (e.rig.stature || 1), e.pos.z);
            const toP = fps.pos.clone().sub(gOrig);
            const tFlight = Math.max(0.7, Math.min(1.4, toP.length() / 20));
            const gVel = new THREE.Vector3(toP.x / tFlight, (toP.y + 0.5 * 19.5 * tFlight * tFlight) / tFlight, toP.z / tFlight);
            const eg = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2b2b }));
            eg.position.copy(gOrig); scene.add(eg);
            activeGrenades.push({ type: 'enemy_frag', mesh: eg, pos: gOrig, vel: gVel, fuse: 2.1, bounced: false, shooterPos: e.pos.clone() });
          }

          // Snipers hold still & project a dramatic red laser sight before firing!
          if (e.role === 'sniper') {
            if (e.laserBeam) {
              e.laserBeam.visible = true;
              e.laserBeam.scale.z = Math.max(0.02, (dToPlayer - 4) / 65); // 눈앞까지 뻗어 화면을 가리지 않게 4m 앞에서 끊는다
            }
            isCrouchPeek = e.pos.y > 1.5; // 2F Window Snipers crouch-peek cleanly!
            e.aimCharge += dt;
            if (e.aimCharge >= 1.50) {
              e.aimCharge = 0; e.flashMesh.visible = true; e.flashTimer = 0.07; e.recoilAnim = 0.45;
              const mOrigin = new THREE.Vector3(e.pos.x, e.pos.y + 1.42 * (e.rig.stature || 1), e.pos.z);
              const aimDir = fps.pos.clone().sub(mOrigin).normalize();
              aimDir.x += (Math.random() - 0.5) * 0.055; aimDir.y += (Math.random() - 0.5) * 0.04; aimDir.z += (Math.random() - 0.5) * 0.055; aimDir.normalize();
              const bGrp = new THREE.Group();
              bGrp.add(new THREE.Mesh(bulletGeo, enemyBulletMat));
              const tl = new THREE.Mesh(trailGeo, enemyTrailMat); tl.position.z = -0.78; bGrp.add(tl);
              bGrp.position.copy(mOrigin); bGrp.lookAt(mOrigin.clone().add(aimDir)); scene.add(bGrp);
              enemyBullets.push({ mesh: bGrp, pos: mOrigin, vel: aimDir.multiplyScalar(205), dmg: e.bulletDmg, life: 1.2, shooterPos: e.pos.clone() });
              playWeaponSfx('barrett', Math.max(0.20, 0.72 - dToPlayer / 150), false, e.pos);
            }
          } else {
            // Assault / Rusher / Heavy: Indoor defenders hold tactical angles; street bots strafe & crouch-peek!
            if (e.garrisonIdx < 0 || e.pos.y < 0.5) {
              const sx = Math.cos(yawToP) * e.strafeDir, sz = -Math.sin(yawToP) * e.strafeDir;
              const stSpd = e.role === 'heavy' ? 1.4 : (e.role === 'rusher' ? 3.8 : 2.6);
              e.pos.x += sx * stSpd * dt; e.pos.z += sz * stSpd * dt;
              curSpd = stSpd;
              if (arenaSystem && arenaSystem.resolveCircleCollision(e.pos, 0.55, false).hitWall) e.strafeDir *= -1;
            } else {
              isCrouchPeek = Math.sin(tSec * 1.8 + i) > 0.25;
            }

            e.fireCd -= dt;
            if (e.fireCd <= 0) {
              e.fireCd = Math.max(0.82, (e.role === 'heavy' ? 0.92 : 1.28) - wantedLvl * 0.06) + Math.random() * 0.50;
              e.flashMesh.visible = true; e.flashTimer = 0.06; e.recoilAnim = 0.28;
              const mOrigin = new THREE.Vector3(e.pos.x, e.pos.y + (isCrouchPeek ? 1.08 : 1.38), e.pos.z);
              const aimDir = fps.pos.clone().sub(mOrigin).normalize();
              aimDir.x += (Math.random() - 0.5) * 0.11; aimDir.y += (Math.random() - 0.5) * 0.08; aimDir.z += (Math.random() - 0.5) * 0.11; aimDir.normalize();
              const bGrp = new THREE.Group();
              bGrp.add(new THREE.Mesh(bulletGeo, enemyBulletMat));
              const tl = new THREE.Mesh(trailGeo, enemyTrailMat); tl.position.z = -0.78; bGrp.add(tl);
              bGrp.position.copy(mOrigin); bGrp.lookAt(mOrigin.clone().add(aimDir)); scene.add(bGrp);
              enemyBullets.push({ mesh: bGrp, pos: mOrigin, vel: aimDir.multiplyScalar(114), dmg: e.bulletDmg || 6, life: 1.4, shooterPos: e.pos.clone() });
              playWeaponSfx(e.role === 'rusher' ? 'shotgun' : 'ar', Math.max(0.14, 0.52 - dToPlayer / 140), false, e.pos);
            }
          }
        } else {
          if (e.laserBeam) e.laserBeam.visible = false;
          e.aimCharge = 0;
          // Garrison defenders hold their building / 2F positions; Street bots actively flank player!
          if (fps.stealth) { /* 모습이 보이지 않아 그 자리에서 두리번거린다 */ e.root.rotation.y += Math.sin(tSec * 3 + i) * dt * 1.6; }
          else if (e.garrisonIdx < 0 && !s8LockedRoom) {
            const dx = activeTargetPos.x - e.pos.x, dz = activeTargetPos.z - e.pos.z;
            const dist = Math.hypot(dx, dz) || 1;
            const minDist = e.role === 'rusher' ? 5 : (e.role === 'sniper' ? 32 : 14);
            if (dist > minDist) {
              e.pos.x += (dx / dist) * runSpd * dt; e.pos.z += (dz / dist) * runSpd * dt;
              e.root.rotation.y = Math.atan2(dx, dz);
              curSpd = runSpd;
              if (arenaSystem) arenaSystem.resolveCircleCollision(e.pos, 0.55, false);
            }
          } else {
            // Garrison / Locked-room guards keep scanning toward player direction inside their own room!
            e.root.rotation.y = Math.atan2(activeTargetPos.x - e.pos.x, activeTargetPos.z - e.pos.z);
          }
        }
        // STRICT PER-ROOM ISOLATION CLAMP ON SECTOR-8 (Enemies can NEVER cross into another room!)
        if (arenaSystem && (arenaSystem.isSector8 || (arenaSystem.isStage && !arenaSystem.isTrail)) && e.roomId >= 0 && arenaSystem.getRooms) {
          const rmClamp = arenaSystem.getRooms()[e.roomId];
          if (rmClamp) {
            const clampedX = Math.max(rmClamp.x0 + 1.2, Math.min(rmClamp.x1 - 1.2, e.pos.x));
            const clampedZ = Math.max(rmClamp.z0 + 1.2, Math.min(rmClamp.z1 - 1.2, e.pos.z));
            if (clampedX !== e.pos.x || clampedZ !== e.pos.z) {
              e.pos.x = clampedX; e.pos.z = clampedZ;
              e.strafeDir *= -1;
            }
          }
        }
        if (e.flinchTimer > 0) e.flinchTimer = Math.max(0, e.flinchTimer - dt);
        if (e.headFlinch > 0) e.headFlinch = Math.max(0, e.headFlinch - dt * 3.8);
        e.stridePhase += dt * (curSpd > 0.2 ? curSpd * 1.9 : 1.1);
        {
          const botPose = isCrouchPeek ? 'crouch' : (curSpd > 5.8 ? 'run' : (curSpd > 0.35 ? 'walk' : (isAiming ? 'aim' : 'idle')));
          const flStr = e.flinchTimer > 0 ? Math.min(1, e.flinchTimer / 0.24) : 0;
          poseEnemy(e, {
            pose: botPose, attack: act ? act.attack : 0, charge: !!(act && act.charge), speed: curSpd, aim: isAiming, crouch: isCrouchPeek, recoil: e.recoilAnim,
            flinch: flStr, flinchSide: e.flinchSide || 1, headFlinch: e.headFlinch || 0,
            // GLB 만 상하 조준을 쓴다. 기존 모델은 지금까지의 자세를 유지한다.
            aimPitch: e.rig.isGlb && isAiming ? Math.atan2(fps.pos.y - (e.pos.y + 1.4 * (e.rig.stature || 1)), Math.max(1, Math.hypot(fps.pos.x - e.pos.x, fps.pos.z - e.pos.z))) : 0
          });
        }
        e.root.position.copy(e.pos);
        if (e.rig.isGlb) e.rig.update(dt, camera, enemyModels.frustum);
      }

      // 1B-2) Step Active 3D Tactical Utilities (Frag / Flash / Smoke / Enemy Frag / Planted C4 / Recon Dome!)
      for (let i = activeGrenades.length - 1; i >= 0; i--) {
        const g = activeGrenades[i];
        g.fuse -= dt;
        g.vel.y -= 19.5 * dt;
        g.pos.addScaledVector(g.vel, dt);
        const fY = arenaSystem ? arenaSystem.getFloorHeightAt(g.pos.x, g.pos.z, g.pos.y + 0.3).y : 0;
        if (g.pos.y <= fY + 0.08) {
          g.pos.y = fY + 0.08;
          if (Math.abs(g.vel.y) > 1.8) { if (sfx) sfx.playGrenadeBounce(); g.bounced = true; }
          g.vel.y *= -0.42; g.vel.x *= 0.64; g.vel.z *= 0.64;
        }
        if (arenaSystem && arenaSystem.resolveCircleCollision(g.pos, 0.22, false).hitWall) {
          g.vel.x *= -0.45; g.vel.z *= -0.45;
          if (sfx) sfx.playGrenadeBounce();
        }
        g.mesh.position.copy(g.pos);
        g.mesh.rotation.x += dt * 7; g.mesh.rotation.z += dt * 5;

        if (g.fuse <= 0) {
          scene.remove(g.mesh);
          activeGrenades.splice(i, 1);
          if (g.type === 'frag' || g.type === 'enemy_frag') {
            const isEnemyG = g.type === 'enemy_frag';
            shatterNearbyGlass(g.pos, 12);
            // Enemy grenades NEVER damage enemies or trigger friendly-fire barrel chains!
            spawnVolumetricExplosion(g.pos, 11.5, !isEnemyG, { fromEnemy: isEnemyG, skipEnemies: true });
            if (g.type === 'frag') {
              enemies.forEach(en => {
                if (!en.alive) return;
                const d = en.pos.distanceTo(g.pos);
                if (d <= 11.5) damageEnemy(en, Math.round(220 * (1 - d / 14)), false, en.pos, false, en.pos.clone().sub(g.pos).normalize(), 16, '세열 수류탄');
              });
              if (fps.pvpDuelMode && mpRival.active && mpRival.alive) {
                const rd = mpRival.pos.distanceTo(g.pos);
                if (rd <= 10 && onHitRival) onHitRival(Math.round(140 * (1 - rd / 12)), false);
              }
            } else {
              const pd = fps.pos.distanceTo(g.pos);
              if (pd <= 9.5) damagePlayer(Math.round(48 * (1 - pd / 11)), tSec, g.pos);
            }
          } else if (g.type === 'flash') {
            const pDist = fps.pos.distanceTo(g.pos);
            if (sfx) sfx.playFlashbang(pDist < 7.5);
            shatterNearbyGlass(g.pos, 6);
            const fRing = new THREE.Mesh(rippleGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide }));
            fRing.position.copy(g.pos); scene.add(fRing);
            shockRings.push({ mesh: fRing, life: 0.35, maxLife: 0.35, growSpeed: 18 });
            let blindedCount = 0;
            enemies.forEach(en => {
              if (!en.alive) return;
              if (en.pos.distanceTo(g.pos) <= 17.0) { en.stunTimer = 4.5; blindedCount++; }
            });
            if (blindedCount > 0) pushKillFeed(`섬광탄 적중! 적 ${blindedCount}명 4.5초 실명`, 'obj');
            if (pDist < 6.5) fps.flashBlind = Math.max(fps.flashBlind, 0.72 * (1 - pDist / 6.5));
          } else if (g.type === 'smoke') {
            if (sfx) sfx.playSmokeHiss();
            const sGrp = new THREE.Group();
            sGrp.position.copy(g.pos);
            for (let k = 0; k < 7; k++) {
              const puff = new THREE.Mesh(
                puffGeo,
                new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 1.0, transparent: true, opacity: 0.76, depthWrite: false })
              );
              const a = (k / 7) * Math.PI * 2;
              puff.position.set(Math.cos(a) * (k === 0 ? 0 : 2.3), 1.4 + (k % 3) * 0.75, Math.sin(a) * (k === 0 ? 0 : 2.3));
              puff.scale.setScalar(k === 0 ? 3.8 : 3.0);
              sGrp.add(puff);
            }
            scene.add(sGrp);
            smokeClouds.push({ group: sGrp, pos: g.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), radius: 6.2, life: 12.0, maxLife: 12.0 });
          }
        }
      }
      for (let i = plantedC4s.length - 1; i >= 0; i--) {
        plantedC4s[i].blinkMesh.visible = Math.sin(tSec * 12) > 0;
      }
      for (let i = smokeClouds.length - 1; i >= 0; i--) {
        const sc = smokeClouds[i];
        sc.life -= dt;
        const fade = Math.min(1, sc.life / 2.2);
        const grow = Math.min(1, (sc.maxLife - sc.life) / 0.75);
        sc.group.scale.setScalar(0.35 + grow * 0.65);
        sc.group.rotation.y += dt * 0.22;
        sc.group.children.forEach(ch => { if (ch.material) ch.material.opacity = 0.74 * fade; });
        if (sc.life <= 0) { scene.remove(sc.group); smokeClouds.splice(i, 1); }
      }
      for (let i = reconDomes.length - 1; i >= 0; i--) {
        const rd = reconDomes[i];
        rd.life -= rawDt;
        const p = 1 - Math.max(0, rd.life / rd.maxLife);
        rd.mesh.scale.setScalar(1 + p * rd.maxRadius);
        rd.mesh.material.opacity = (1 - p) * 0.34;
        if (rd.life <= 0) { scene.remove(rd.mesh); rd.mesh.material.dispose(); reconDomes.splice(i, 1); }
      }

      // 1B-3) Objective Bar: Sector-8 Valorant 8-Room Missions & Tactical Gimmicks OR Urban Building Breach!
      const objBarEl = document.getElementById('fps-objective-bar');
      if (objBarEl) objBarEl.style.display = (fps.active && !fps.pvpDuelMode) ? 'flex' : 'none';
      if (fps.active && !fps.pvpDuelMode && arenaSystem && arenaSystem.isSector8) {
        const rooms = arenaSystem.getRooms ? arenaSystem.getRooms() : [];
        const curRm = arenaSystem.getRoomAt ? arenaSystem.getRoomAt(fps.pos.x, fps.pos.z) : rooms[0];
        if (curRm && curRm.id !== sector8State.activeRoomId) {
          activateRoomMission(curRm.id);
        }
        const m = curRm ? sector8State.roomMissions[curRm.id] : null;
        const footNow = Math.max(0, fps.pos.y - fps.eyeHeight);
        const headNow = footNow + Math.max(0.95, fps.eyeHeight + 0.06);

        if (sector8State.teleporterCd > 0) sector8State.teleporterCd = Math.max(0, sector8State.teleporterCd - rawDt);
        if (sector8State.laserZapCd > 0) sector8State.laserZapCd = Math.max(0, sector8State.laserZapCd - rawDt);
        if (sector8State.breachHintCd > 0) sector8State.breachHintCd = Math.max(0, sector8State.breachHintCd - rawDt);

        // GIMMICK 1: Security Laser Tripwires (Slide/Crouch under high, Jump over low, OR shoot Fuse Box!)
        if (arenaSystem.getLasers) {
          const lList = arenaSystem.getLasers();
          for (let i = 0; i < lList.length; i++) {
            const l = lList[i];
            if (!l.active || (curRm && l.roomId !== curRm.id)) continue;
            if (footNow >= l.y + 0.14 || headNow <= l.y - 0.14) continue; // Cleared via Jump or Slide/Crouch!
            const abX = l.x2 - l.x1, abZ = l.z2 - l.z1;
            const lenSq = abX * abX + abZ * abZ || 1;
            const t = Math.max(0, Math.min(1, ((fps.pos.x - l.x1) * abX + (fps.pos.z - l.z1) * abZ) / lenSq));
            const px = l.x1 + abX * t, pz = l.z1 + abZ * t;
            if (Math.hypot(fps.pos.x - px, fps.pos.z - pz) < 0.56 && sector8State.laserZapCd <= 0) {
              sector8State.laserZapCd = 0.65;
              if (sfx) sfx.playZoneZap();
              damagePlayer(14, tSec, new THREE.Vector3(px, l.y, pz));
              pushKillFeed('⚡ 보안 레이저 피격! 배전반 사격 또는 슬라이드[C]/점프 회피!', 'head');
            }
          }
        }

        // GIMMICK 2: Ceiling Auto-Turrets (Track player in room, telegraph red laser, fire bursts; shoot turret or Fuse Box!)
        if (arenaSystem.getTurrets) {
          const tList = arenaSystem.getTurrets();
          for (let i = 0; i < tList.length; i++) {
            const tur = tList[i];
            if (!tur.alive || tur.disabled || (curRm && tur.roomId !== curRm.id)) {
              if (tur.laserMesh) tur.laserMesh.visible = false;
              continue;
            }
            const distT = tur.pos.distanceTo(fps.pos);
            let tLOS = false;
            if (distT < 38 && !fps.stealth) {
              const toP = fps.pos.clone().sub(tur.pos).normalize();
              _segRay.set(tur.pos, toP); _segRay.far = distT - 0.4;
              const hits = envTargets.length ? hitWalls(_segRay, envTargets) : [];
              tLOS = hits.length === 0 || (hits[0].object.userData && hits[0].object.userData.turret === tur);
            }
            if (tLOS) {
              tur.head.lookAt(fps.pos);
              tur.laserMesh.visible = true;
              tur.lockTimer += dt;
              if (tur.lockTimer >= 0.72) {
                tur.fireCd -= dt;
                if (tur.fireCd <= 0) {
                  tur.fireCd = 0.36;
                  const dir = fps.pos.clone().sub(tur.pos).normalize();
                  dir.x += (Math.random() - 0.5) * 0.06; dir.y += (Math.random() - 0.5) * 0.04; dir.z += (Math.random() - 0.5) * 0.06; dir.normalize();
                  const bGrp = new THREE.Group();
                  bGrp.add(new THREE.Mesh(bulletGeo, enemyBulletMat));
                  const tl = new THREE.Mesh(trailGeo, enemyTrailMat); tl.position.z = -0.78; bGrp.add(tl);
                  bGrp.position.copy(tur.pos); bGrp.lookAt(tur.pos.clone().add(dir)); scene.add(bGrp);
                  enemyBullets.push({ mesh: bGrp, pos: tur.pos.clone(), vel: dir.multiplyScalar(140), dmg: 9, life: 1.0, shooterPos: tur.pos.clone() });
                  playWeaponSfx('ar', 0.42);
                }
              }
            } else {
              tur.lockTimer = Math.max(0, tur.lockTimer - dt * 1.5);
              tur.laserMesh.visible = false;
              tur.head.rotation.y += dt * 0.8;
            }
          }
        }

        // GIMMICK 3: Rotating Security Cameras & Stealth Alarm (Shoot to stay stealth; get spotted -> 3 elite guards!)
        if (arenaSystem.getCameras) {
          const cList = arenaSystem.getCameras();
          for (let i = 0; i < cList.length; i++) {
            const cam = cList[i];
            if (!cam.alive) continue;
            cam.curYaw = cam.baseYaw + Math.sin(tSec * 0.85 + cam.id * 1.7) * cam.sweepArc;
            cam.head.rotation.y = cam.curYaw;
            if (!curRm || cam.roomId !== curRm.id || cam.alarmTriggered) continue;
            const dx = fps.pos.x - cam.x, dz = fps.pos.z - cam.z;
            const distC = Math.hypot(dx, dz);
            const fwdX = Math.sin(cam.curYaw), fwdZ = Math.cos(cam.curYaw);
            const dot = distC > 0.1 ? ((dx / distC) * fwdX + (dz / distC) * fwdZ) : 1;
            let spotted = false;
            if (distC < 22 && dot > 0.86 && !fps.stealth) {
              const toP = fps.pos.clone().sub(cam.pos).normalize();
              _segRay.set(cam.pos, toP); _segRay.far = distC - 0.5;
              const hits = envTargets.length ? hitWalls(_segRay, envTargets) : [];
              spotted = hits.length === 0 || (hits[0].object.userData && hits[0].object.userData.secCamera === cam);
            }
            if (spotted) {
              cam.alertGauge = Math.min(1.15, cam.alertGauge + dt);
              if (cam.coneMesh && cam.coneMesh.material) cam.coneMesh.material.color.setHex(0xef4444);
              if (cam.alertGauge >= 1.1) {
                cam.alarmTriggered = true;
                if (sfx) sfx.playZoneHorn();
                spawnRoomReinforcements(cam.roomId, 3, '⚠ 감시 카메라 경보 발동! 정예 증원 3명 투입!', false);
              }
            } else {
              cam.alertGauge = Math.max(0, cam.alertGauge - dt * 0.8);
              if (cam.coneMesh && cam.coneMesh.material) cam.coneMesh.material.color.setHex(0xfacc15);
            }
          }
        }

        // GIMMICK 4: Bind One-Way Teleporters!
        if (arenaSystem.getTeleporters && sector8State.teleporterCd <= 0) {
          const tpList = arenaSystem.getTeleporters();
          for (let i = 0; i < tpList.length; i++) {
            const tp = tpList[i];
            if (Math.hypot(fps.pos.x - tp.x1, fps.pos.z - tp.z1) < 1.55 && Math.abs(footNow - tp.y1) < 1.4) {
              fps.pos.set(tp.x2, tp.y2 + fps.eyeHeight, tp.z2);
              fps.velY = 0;
              fps.yaw = tp.outYaw;
              fps.fovKick = Math.min(14, fps.fovKick + 12);
              sector8State.teleporterCd = 3.0;
              playDashSfx(true);
              pushKillFeed('⚡ 단방향 텔레포터 우회 이동!', 'obj');
              break;
            }
          }
        }

        // GIMMICK 5: Vertical Ziplines up to 2F Heaven!
        if (arenaSystem.getZiplines) {
          if (sector8State.ziplineTarget) {
            const zl = sector8State.ziplineTarget;
            fps.velY = 0;
            fps.pos.x += (zl.x - fps.pos.x) * Math.min(1, rawDt * 12);
            fps.pos.z += (zl.z - fps.pos.z) * Math.min(1, rawDt * 12);
            fps.pos.y += 16.5 * rawDt;
            if (fps.pos.y >= zl.yHigh + fps.eyeHeight) {
              fps.pos.set(zl.exitX, zl.yHigh + fps.eyeHeight, zl.exitZ);
              fps.velY = 0; fps.onGround = true;
              sector8State.ziplineTarget = null;
            }
          } else {
            const zlList = arenaSystem.getZiplines();
            for (let i = 0; i < zlList.length; i++) {
              const zl = zlList[i];
              if (Math.hypot(fps.pos.x - zl.x, fps.pos.z - zl.z) < 1.25 && footNow < zl.yHigh - 0.8) {
                sector8State.ziplineTarget = zl;
                playDashSfx(true);
                pushKillFeed('▲ 수직 짚라인 상승 — 2층 헤븐 진입!', 'obj');
                break;
              }
            }
          }
        }

        // GIMMICK 6: Diegetic Room-Clear Tactical Reward Vault (Green Supply Pad vs Gold Hack Pad!)
        if (arenaSystem.getVaults) {
          const vList = arenaSystem.getVaults();
          for (let i = 0; i < vList.length; i++) {
            const v = vList[i];
            if (!v.active || v.claimed) continue;
            if (Math.hypot(fps.pos.x - v.supplyPad.x, fps.pos.z - v.supplyPad.z) < 1.85) {
              v.claimed = true; v.active = false; v.group.visible = false;
              fps.hp = Math.max(fps.hp, Math.min(fps.maxHp, fps.hp + 65));
              fps.armor = fps.maxArmor;
              fps.medkits++;
              fps.utilities.frag = Math.min(5, (fps.utilities.frag || 0) + 2);
              fps.utilities.recon = Math.min(4, (fps.utilities.recon || 0) + 1);
              if (sfx) sfx.playHeal();
              pushKillFeed('✚ 보급 금고 획득! HP·방탄·구급상자·수류탄·정찰 보충!', 'obj');
              updateFPSHud();
            } else if (Math.hypot(fps.pos.x - v.hackPad.x, fps.pos.z - v.hackPad.z) < 1.85) {
              v.claimed = true; v.active = false; v.group.visible = false;
              sector8State.nextRoomWeaken = true;
              if (onAwardPoints) onAwardPoints(120);
              fps.sessionScore += 120;
              if (sfx) sfx.playPurchase();
              pushKillFeed('⚡ 전술 금고 획득! +120P · 다음 방 적 체력 -25% 약화!', 'head');
              updateFPSHud();
            }
          }
        }

        // ACTIVE ROOM HARD RANDOM MISSION SIMULATION (ALL 8 MISSIONS — ZERO SOFTLOCKS!)
        const objTitleEl = document.getElementById('fps-obj-title');
        const objFillEl = document.getElementById('fps-obj-fill');
        let titleText = '';
        let pct = 0;

        if (sector8State.extractionActive && !sector8State.extractionDone) {
          // GIMMICK 7: ROOM 08 FINAL 30-SECOND EXTRACTION COUNTDOWN!
          sector8State.extractionTimer = Math.max(0, sector8State.extractionTimer - rawDt);
          const pod = arenaSystem.getExtractionPod ? arenaSystem.getExtractionPod() : null;
          const distPod = pod ? Math.hypot(fps.pos.x - pod.x, fps.pos.z - pod.z) : 99;
          titleText = `★ 최종 탈출! 헬기장 포드로 이동 (${Math.round(distPod)}m) · 남은 시간 ${sector8State.extractionTimer.toFixed(1)}초`;
          pct = (sector8State.extractionTimer / 30.0) * 100;
          if (pod && distPod <= pod.r) {
            sector8State.extractionDone = true;
            if (sfx) sfx.playObjectiveClear();
            pushKillFeed('★ 8섹터 컴플렉스 최종 탈출 성공! MISSION CLEARED!', 'head');
            if (combatDirector && combatDirector.endMatch) setTimeout(() => combatDirector.endMatch('victory'), 650);
          } else if (sector8State.extractionTimer <= 0) {
            sector8State.extractionDone = true;
            pushKillFeed('✕ 시설 자폭 완료! 탈출 실패!', 'head');
            if (combatDirector && combatDirector.endMatch) combatDirector.endMatch('wasted');
          }
        } else if (curRm && m) {
          const rmAlive = getRoomAliveCount(curRm.id);
          if (m.completed) {
            const nextRm = rooms[curRm.id + 1];
            titleText = nextRm
              ? `✓ [${curRm.code}] 클리어! ▸ 개방된 출구로 [${nextRm.code}] ${nextRm.name} 진입`
              : `✓ [${curRm.code}] 클리어!`;
            pct = 100;
          } else if (m.type === 'no_hit_hold') {
            const dCap = Math.hypot(fps.pos.x - curRm.capturePad.x, fps.pos.z - curRm.capturePad.z);
            const inCap = dCap <= curRm.capturePad.r && footNow < 1.8;
            if (inCap) {
              m.holdTimer = Math.min(15.0, m.holdTimer + rawDt);
              if (m.holdTimer >= 15.0) completeRoomMission(curRm.id);
            }
            pct = (m.holdTimer / 15.0) * 100;
            titleText = `[${curRm.code}] 무피격 거점 사수 · ${m.holdTimer.toFixed(1)} / 15.0초 ${inCap ? '(유지 중!)' : `(${Math.round(dCap)}m)`} · 적 ${rmAlive}`;
          } else if (m.type === 'spike_defuse') {
            m.spikeTimer = Math.max(0, m.spikeTimer - rawDt);
            let doneCnt = 0;
            curRm.cores.forEach(c => {
              if (c.state === 'done') { doneCnt++; return; }
              const dc = Math.hypot(fps.pos.x - c.x, fps.pos.z - c.z);
              if (dc <= 3.3 && Math.abs(footNow - c.y) < 1.8) {
                c.progress = Math.min(2.0, c.progress + rawDt);
                if (c.progress >= 2.0) {
                  c.state = 'done';
                  doneCnt++;
                  if (c.crystalMesh && c.crystalMesh.material) { c.crystalMesh.material.color.setHex(0x22c55e); c.crystalMesh.material.emissive.setHex(0x22c55e); }
                  if (c.ringMesh && c.ringMesh.material) c.ringMesh.material.color.setHex(0x22c55e);
                  if (sfx) sfx.playEquipSfx();
                  pushKillFeed(`스파이크 해체 완료! (${doneCnt}/3)`, 'obj');
                }
              } else {
                c.progress = Math.max(0, c.progress - rawDt * 0.6);
              }
            });
            if (doneCnt >= 3) completeRoomMission(curRm.id);
            else if (m.spikeTimer <= 0) {
              m.spikeTimer = 45.0;
              damagePlayer(18, tSec);
              curRm.cores.forEach(c => { if (c.state !== 'done') c.progress = 0; });
              spawnRoomReinforcements(curRm.id, 2, '⚠ 스파이크 시간 초과! 충격파 피해 + 증원 2명 — 재시도!', false);
            }
            pct = (doneCnt / 3) * 100;
            titleText = `[${curRm.code}] 스파이크 3중 해체 (${doneCnt}/3) · 제한시간 ${m.spikeTimer.toFixed(1)}초 · 적 ${rmAlive}`;
          } else if (m.type === 'headshot_purge') {
            if (rmAlive === 0 && m.headshots < 5) {
              spawnRoomReinforcements(curRm.id, Math.max(2, 5 - m.headshots), '⚠ 헤드샷 할당 미달! 보충 분대 투입!', false);
            } else if (rmAlive === 0 && m.headshots >= 5) {
              completeRoomMission(curRm.id);
            }
            pct = Math.min(100, (m.headshots / 5) * 50 + (rmAlive === 0 ? 50 : Math.max(0, 1 - rmAlive / (curRm.botCount || 15)) * 50));
            titleText = `[${curRm.code}] 헤드샷 정밀 섬멸 · 헤드샷 ${m.headshots}/5 · 잔여 적 ${rmAlive}`;
          } else if (m.type === 'heaven_kills') {
            const need = Math.max(0, 6 - m.heavenKills);
            if (need === 0) completeRoomMission(curRm.id);
            else if (rmAlive < need) {
              spawnRoomReinforcements(curRm.id, Math.max(3, need - rmAlive + 1), '▲ 헤븐 표적 보충 투입! 2층 고지대에서 사격!', false);
            }
            const onHeaven = curRm.heavenZone && footNow >= curRm.heavenZone.floorY - 0.85;
            pct = (Math.min(6, m.heavenKills) / 6) * 100;
            titleText = `[${curRm.code}] 헤븐 고지대 제압 (${m.heavenKills}/6킬) ${onHeaven ? '★ 2F 고지대 활성!' : '· 계단/짚라인으로 2층 이동!'}`;
          } else if (m.type === 'relay_sync') {
            const doneCnt = curRm.cores.filter(c => c.state === 'done').length;
            // Also allow walking right up to a terminal (dist < 2.2m) in addition to shooting it!
            curRm.cores.forEach(c => {
              if (c.state !== 'done' && Math.hypot(fps.pos.x - c.x, fps.pos.z - c.z) < 2.3) triggerRelayCore(c);
            });
            if (m.relayStarted && doneCnt < 3) {
              m.relayTimer = Math.max(0, m.relayTimer - rawDt);
              if (m.relayTimer <= 0) {
                m.relayStarted = false;
                curRm.cores.forEach(c => {
                  c.state = 'idle';
                  if (c.crystalMesh && c.crystalMesh.material) { c.crystalMesh.material.color.setHex(0x38bdf8); c.crystalMesh.material.emissive.setHex(0x38bdf8); }
                  if (c.ringMesh && c.ringMesh.material) c.ringMesh.material.color.setHex(0x38bdf8);
                });
                pushKillFeed('⚠ 단말기 연쇄 시간 초과 — 3대 초기화! 다시 사격!', 'head');
              }
            }
            pct = (doneCnt / 3) * 100;
            titleText = `[${curRm.code}] 터미널 연쇄 동기화 (${doneCnt}/3) ${m.relayStarted ? `· 남은 ${m.relayTimer.toFixed(1)}초!` : '· 단말기 3대 연속 사격!'}`;
          } else if (m.type === 'hvt_hunt') {
            if (m.hvtKilled && rmAlive === 0) completeRoomMission(curRm.id);
            pct = (m.hvtKilled ? 50 : 0) + Math.max(0, 1 - rmAlive / ((curRm.botCount || 15) + 1)) * 50;
            titleText = `[${curRm.code}] VIP 암살 작전 · ${m.hvtKilled ? 'VIP 처치 완료!' : '★ 황금 지휘관 생존'} · 잔여 적 ${rmAlive}`;
          } else if (m.type === 'no_stop') {
            const movedDist = Math.hypot(fps.pos.x - sector8State.lastPosX, fps.pos.z - sector8State.lastPosZ);
            const hSpd = movedDist / Math.max(0.004, rawDt);
            if (hSpd < 0.55) {
              sector8State.standStillTimer += rawDt;
              if (sector8State.standStillTimer >= 2.5) {
                sector8State.noStopZapCd -= rawDt;
                if (sector8State.noStopZapCd <= 0) {
                  sector8State.noStopZapCd = 0.65;
                  if (sfx) sfx.playZoneZap();
                  damagePlayer(8, tSec);
                }
              }
            } else {
              sector8State.standStillTimer = 0;
              sector8State.noStopZapCd = 0;
            }
            if (rmAlive === 0) completeRoomMission(curRm.id);
            pct = Math.max(0, 1 - rmAlive / (curRm.botCount || 15)) * 100;
            const warn = sector8State.standStillTimer > 1.2 ? ` ⚠ 정지 위험 (${Math.max(0, 2.5 - sector8State.standStillTimer).toFixed(1)}s)` : '';
            titleText = `[${curRm.code}] 논스톱 블리츠 · 잔여 적 ${rmAlive}${warn}`;
          } else if (m.type === 'kill_chain') {
            if (m.chainsDone < 2 && rmAlive < 3) {
              spawnRoomReinforcements(curRm.id, 4, '⚡ 연속 킬 체인용 4인 분대 증원!', false);
            } else if (m.chainsDone >= 2 && rmAlive === 0) {
              completeRoomMission(curRm.id);
            }
            pct = (Math.min(2, m.chainsDone) / 2) * 60 + (rmAlive === 0 ? 40 : Math.max(0, 1 - rmAlive / (curRm.botCount || 15)) * 40);
            titleText = `[${curRm.code}] 연속 킬 체인 (4.5초 3킬: ${Math.min(2, m.chainsDone)}/2) · 잔여 적 ${rmAlive}`;
          }
        }
        sector8State.lastPosX = fps.pos.x;
        sector8State.lastPosZ = fps.pos.z;
        if (objTitleEl && titleText) objTitleEl.textContent = titleText;
        if (objFillEl) objFillEl.style.width = `${Math.max(0, Math.min(100, pct)).toFixed(1)}%`;
      } else if (fps.active && !fps.pvpDuelMode && !stage.active) {
        const site = BREACH_SITES[breachOp.siteIdx % BREACH_SITES.length];
        if (breachOp.ringMesh) breachOp.ringMesh.rotation.z = tSec * 1.4;
        const distObj = Math.hypot(fps.pos.x - site.x, fps.pos.z - site.z);
        const footNow = Math.max(0, fps.pos.y - fps.eyeHeight);
        const insideZone = distObj <= site.r && Math.abs(footNow - site.y) < 2.3;
        const defendersLeft = enemies.filter(en => en.alive && en.garrisonIdx >= 0 && Math.hypot(en.pos.x - site.x, en.pos.z - site.z) <= site.r + 3).length;
        if (insideZone) {
          const capRate = defendersLeft === 0 ? 34 : 18;
          breachOp.progress = Math.min(100, breachOp.progress + capRate * rawDt);
          if (breachOp.progress >= 100) {
            breachOp.progress = 0;
            fps.breachCleared++;
            if (sfx) sfx.playObjectiveClear();
            if (onAwardPoints) onAwardPoints(85);
            fps.hp = Math.max(fps.hp, Math.min(fps.maxHp, fps.hp + 30));
            fps.armor = Math.min(fps.maxArmor, fps.armor + 20);
            fps.utilities.frag = Math.min(5, (fps.utilities.frag || 0) + 1);
            pushKillFeed(`★ ${site.name} 점령 완료! +85P · 수류탄 보급`, 'obj');
            breachOp.siteIdx = (breachOp.siteIdx + 1) % BREACH_SITES.length;
            syncBreachBeaconPos();
            deployGarrisonForSite(breachOp.siteIdx);
            updateFPSHud();
          }
        } else if (breachOp.progress > 0) {
          breachOp.progress = Math.max(0, breachOp.progress - 6 * rawDt);
        }
        const objTitleEl = document.getElementById('fps-obj-title');
        const objFillEl = document.getElementById('fps-obj-fill');
        if (objTitleEl) {
          objTitleEl.textContent = insideZone
            ? `점령 중: ${site.name} (${Math.round(breachOp.progress)}%) · 잔여 적 ${defendersLeft}`
            : `작전 구역: ${site.name} · ${Math.round(distObj)}m (적 ${defendersLeft})`;
        }
        if (objFillEl) objFillEl.style.width = `${breachOp.progress.toFixed(1)}%`;
      }

      // 1C) Update Enemy Bullets (blocked by cover, damages player if hit!)
      for (let i = enemyBullets.length - 1; i >= 0; i--) {
        const eb = enemyBullets[i];
        eb.life -= dt;
        const step = eb.vel.clone().multiplyScalar(dt);
        const dir = step.clone().normalize();
        _segRay.set(eb.pos, dir); _segRay.far = step.length() + 0.15;
        const eHits = envTargets.length ? hitWalls(_segRay, envTargets) : [];
        let dead = false;
        if (eHits.length) {
          dead = true;
          const h = eHits[0];
          const wn = h.face ? h.face.normal.clone().applyMatrix3(_nMat.getNormalMatrix(h.object.matrixWorld)).normalize() : new THREE.Vector3(0, 1, 0);
          spawnSurfaceImpact(h.point, (h.object.userData && h.object.userData.surfaceMat) || 'concrete', wn);
        } else {
          eb.pos.add(step); eb.mesh.position.copy(eb.pos);
          if (!eb.visualOnly && fps.active && eb.pos.distanceTo(fps.pos) < 0.72) {
            dead = true;
            damagePlayer(eb.dmg || 11, tSec, eb.shooterPos || eb.pos);
          }
        }
        if (dead || eb.life <= 0) { scene.remove(eb.mesh); enemyBullets.splice(i, 1); }
      }

      // 1D) 총기 드롭·상자, 적의 화염구, 자동 획득 보급품
      if (!fps.pvpDuelMode) enemyAI.updateOrbs(dt);
      loot.update(dt, tSec, camera);
      for (let i = supplyDrops.length - 1; i >= 0; i--) {
        const sp = supplyDrops[i];
        if (!sp.active) {
          sp.respawnTimer -= dt;
          if (sp.respawnTimer <= 0) { sp.active = true; sp.root.visible = true; }
          continue;
        }
        sp.root.rotation.y = tSec * 1.1 + i;
        if (fps.active && Math.hypot(fps.pos.x - sp.pos.x, fps.pos.z - sp.pos.z) < 2.2) {
          fps.hp = Math.max(fps.hp, Math.min(fps.maxHp, fps.hp + 35));
          fps.armor = Math.min(fps.maxArmor, fps.armor + 25);
          playReloadStageSfx(2);
          pushKillFeed('✚ 구급 보급 획득! HP +35 · 방탄 +25', 'obj');
          updateFPSHud();
          if (sp.temporary) { dropGroup.remove(sp.root); supplyDrops.splice(i, 1); }
          else { sp.active = false; sp.root.visible = false; sp.respawnTimer = 28.0; }
        }
      }

      // 2) Step Player Bullets (Exact Anatomical Hitboxes + Rigid-Body Physics + Ricochet + Penetration!)
      const carObj = getCarObject ? getCarObject() : null;
      const pursuitMeshes = combatDirector ? combatDirector.getPursuitHitMeshes() : [];
      const bossMeshes = combatDirector ? combatDirector.getBossHitMeshes() : [];
      const physMeshes = (physicsWorld && physicsWorld.getRaycastMeshes) ? physicsWorld.getRaycastMeshes() : [];
      const bulletDt = fps.bulletTimeActive ? rawDt * 0.85 : dt;
      for (let i = activeBullets.length - 1; i >= 0; i--) {
        const b = activeBullets[i]; b.life -= bulletDt; b.vel.y -= (b.gravity !== undefined ? b.gravity : 2.0) * bulletDt;
        const stepVec = b.vel.clone().multiplyScalar(bulletDt);
        const dir = stepVec.clone().normalize();

        _segRay.set(b.pos, dir); _segRay.far = stepVec.length() + 0.42;
        const bHits = fps.pvpDuelMode ? [] : _segRay.intersectObjects(enemyHitMeshes, false);
        const rHits = (fps.pvpDuelMode && mpRival.active && mpRival.alive && mpRival.hitMeshes.length) ? _segRay.intersectObjects(mpRival.hitMeshes, false) : [];
        const pHits = pursuitMeshes.length ? _segRay.intersectObjects(pursuitMeshes, false) : [];
        const gHits = bossMeshes.length ? _segRay.intersectObjects(bossMeshes, false) : [];
        const tHits = _segRay.intersectObjects(hitMeshes, false);
        const phHits = physMeshes.length ? _segRay.intersectObjects(physMeshes, false) : [];
        const eHits = envTargets.length ? hitWalls(_segRay, envTargets) : [];
        const cHits = (carObj && fps.active && !b.fromCar) ? _segRay.intersectObject(carObj, true) : [];

        const candidates = [];
        if (rHits.length) candidates.push({ kind: 'rival', hit: rHits[0] });
        if (bHits.length && bHits[0].object.userData.enemyRef && bHits[0].object.userData.enemyRef.alive) candidates.push({ kind: 'enemy', hit: bHits[0] });
        if (pHits.length && pHits[0].object.userData.pursuitRef && pHits[0].object.userData.pursuitRef.alive) candidates.push({ kind: 'pursuit', hit: pHits[0] });
        if (gHits.length) candidates.push({ kind: 'boss', hit: gHits[0] });
        if (tHits.length) candidates.push({ kind: 'target', hit: tHits[0] });
        if (phHits.length) candidates.push({ kind: 'physics', hit: phHits[0] });
        if (eHits.length) candidates.push({ kind: 'env', hit: eHits[0] });
        if (cHits.length) candidates.push({ kind: 'car', hit: cHits[0] });
        candidates.sort((a, z) => a.hit.distance - z.hit.distance);

        let hit = false;
        if (candidates.length) {
          hit = true;
          const top = candidates[0], h = top.hit;
          const worldNormal = h.face ? h.face.normal.clone().applyMatrix3(_nMat.getNormalMatrix(h.object.matrixWorld)).normalize() : new THREE.Vector3(0, 1, 0);

          if (top.kind === 'rival') {
            const isHead = !!h.object.userData.isHead;
            const zone = h.object.userData.hitZone || 'chest';
            const zoneM = isHead ? 2.2 : (zone === 'arm' ? 0.85 : (zone === 'leg' ? 0.80 : 1.0));
            const pvpDmg = Math.round(b.damage * zoneM);
            mpRival.hitFlash = 0.12;
            if (mpRival.rig && mpRival.rig.torsoMat) { mpRival.rig.torsoMat.emissive.setHex(isHead ? 0xfacc15 : 0xffffff); mpRival.rig.torsoMat.emissiveIntensity = 2.6; }
            if (sfx) sfx.playHit(isHead ? 'headshot' : 'hit');
            flashHitMarker(isHead);
            spawnSmokePuff(h.point, new THREE.Vector3(0, 1.0, 0), 0.14, 0.45, 0.26, 0x991b1b, 0.65);
            if (onHitRival) onHitRival(pvpDmg, isHead);
          } else if (top.kind === 'enemy') {
            const zone = h.object.userData.hitZone || 'chest';
            damageEnemy(h.object.userData.enemyRef, b.damage, !!h.object.userData.isHead, h.point, false, dir, b.knockForce || 6.5, '', zone);
            spawnSmokePuff(h.point, new THREE.Vector3(0, 1.0, 0), 0.14, 0.45, 0.26, 0x991b1b, 0.65);
            if (b.explosiveCar) spawnVolumetricExplosion(h.point, 7.5, false);
            if (b.pierceLeft && b.pierceLeft > 0) {
              b.pierceLeft--;
              hit = false;
              b.pos.copy(h.point).addScaledVector(dir, 0.85);
              b.mesh.position.copy(b.pos);
            }
          } else if (top.kind === 'physics' && physicsWorld) {
            const pBody = h.object.userData.physicsBody;
            const res = physicsWorld.hitBodyWithBullet(pBody, h.point, dir, b.impulse || 70, b.damage);
            if (res.isLight) {
              if (sfx) sfx.playGlassShatter();
              spawnSurfaceImpact(h.point, 'metal', worldNormal);
            } else if (res.explosive) {
              spawnVolumetricExplosion(pBody.pos, 13.5, true);
            } else {
              spawnSurfaceImpact(h.point, pBody.matType || 'wood', worldNormal);
              // High-power Rifle / .50 BMG penetrates wooden crates & continues out the back!
              if (b.penetration > 0 && pBody.matType === 'wood') {
                b.penetration--;
                b.damage *= 0.72;
                b.vel.multiplyScalar(0.76);
                hit = false;
                b.pos.copy(h.point).addScaledVector(dir, 0.65);
                b.mesh.position.copy(b.pos);
              }
            }
          } else if (top.kind === 'pursuit' && combatDirector) {
            const killed = combatDirector.damagePursuitCar(h.object.userData.pursuitRef, b.damage * fps.dmgMul, h.point);
            flashHitMarker(killed, killed ? 'INTERCEPTOR DOWN +300P' : `-${Math.round(b.damage)}`);
            spawnSurfaceImpact(h.point, 'metal', worldNormal);
            if (b.explosiveCar) spawnVolumetricExplosion(h.point, 7.5, false);
          } else if (top.kind === 'boss' && combatDirector) {
            const weak = !!h.object.userData.isWeakpoint;
            hitBossCopter(b.damage, weak, h.point);
            playHitSfx(weak ? 'headshot' : 'steel');
            flashHitMarker(weak, weak ? `WEAKPOINT -${Math.round(b.damage * 2)}` : `-${Math.round(b.damage)}`);
            spawnSurfaceImpact(h.point, 'metal', worldNormal);
            if (b.explosiveCar) spawnVolumetricExplosion(h.point, 7.5, false);
          } else if (top.kind === 'target') {
            const tRef = h.object.userData.targetRef;
            if (tRef && !tRef.knocked) damageTarget(tRef, b.damage, h.point, true);
            spawnSurfaceImpact(h.point, 'metal', worldNormal);
          } else if (top.kind === 'car') {
            spawnSurfaceImpact(h.point, 'metal', worldNormal);
            if (carObj) { carObj.position.y += 0.06; setTimeout(() => { if (carObj) carObj.position.y = Math.max(0, carObj.position.y - 0.06); }, 60); }
          } else {
            // SECTOR-8 INTERACTIVE GIMMICK SHOOTING (Fuse Boxes, Ascent Switches, Turrets, Cameras, Relay Terminals!)
            const ud = h.object.userData || {};
            if (arenaSystem && arenaSystem.isSector8 && ud.fuseBox && !ud.fuseBox.broken) {
              arenaSystem.disableFuseBox(ud.fuseBox);
              spawnSurfaceImpact(h.point, 'metal', worldNormal);
              if (sfx) sfx.playGlassShatter();
              if (onAwardPoints) onAwardPoints(30);
              flashHitMarker(true);
              pushKillFeed('⚡ 전력 배전반 파괴! 해당 구역 레이저·포탑 정지 +30P', 'obj');
            } else if (arenaSystem && arenaSystem.isSector8 && ud.tacSwitch) {
              const on = arenaSystem.toggleTacticalSwitch(ud.tacSwitch);
              spawnSurfaceImpact(h.point, 'metal', worldNormal);
              if (sfx) sfx.playEquipSfx();
              flashHitMarker(false);
              pushKillFeed(ud.tacSwitch.kind === 'shutter'
                ? (on ? '🛡 어센트 방탄 셔터 전개! 적 사선 차단!' : '🛡 방탄 셔터 개방!')
                : (on ? '🌉 2층 헤븐 전술 다리 전개 완료!' : '🌉 2층 헤븐 다리 접힘!'), 'obj');
            } else if (arenaSystem && arenaSystem.isSector8 && ud.turret && ud.turret.alive) {
              const tur = ud.turret;
              tur.hp -= b.damage;
              spawnSurfaceImpact(h.point, 'metal', worldNormal);
              flashHitMarker(tur.hp <= 0);
              if (tur.hp <= 0) {
                tur.alive = false; tur.group.visible = false; tur.head.visible = false; tur.laserMesh.visible = false;
                spawnVolumetricExplosion(tur.pos, 6.5, false);
                if (onAwardPoints) onAwardPoints(35);
                pushKillFeed('★ 천장 자동 포탑 파괴! +35P', 'head');
              }
            } else if (arenaSystem && arenaSystem.isSector8 && ud.secCamera && ud.secCamera.alive) {
              const cam = ud.secCamera;
              cam.alive = false; cam.group.visible = false; cam.head.visible = false;
              spawnSurfaceImpact(h.point, 'metal', worldNormal);
              if (sfx) sfx.playGlassShatter();
              if (onAwardPoints) onAwardPoints(25);
              flashHitMarker(true);
              pushKillFeed('★ 감시 카메라 무력화! 은신 확보 +25P', 'obj');
            } else if (arenaSystem && arenaSystem.isSector8 && ud.missionCore) {
              spawnSurfaceImpact(h.point, 'metal', worldNormal);
              if (triggerRelayCore(ud.missionCore)) flashHitMarker(true);
            } else {
              const wInfo = isWaterImpactAt(h.point, h.object);
              if (wInfo.isWater) {
                if (b.isFirstPellet || Math.random() < 0.4) spawnWaterSplash(h.point, b.sfxType === 'barrett' ? 1.85 : (b.sfxType === 'shotgun' ? 0.95 : 1.15));
              } else {
                const surf = (h.object.userData && h.object.userData.surfaceMat) || 'concrete';
                const dmgRes = arenaSystem ? arenaSystem.damageCoverMesh(h.object, b.damage, h.point, dir) : { destroyed: false, isGlass: false };
                if (dmgRes.isBreachWall) {
                  spawnSurfaceImpact(h.point, 'concrete', worldNormal);
                  if (sector8State.breachHintCd <= 0) {
                    sector8State.breachHintCd = 2.5;
                    pushKillFeed('균열 우회로 벽 — 세열 수류탄 [G] 또는 RPG로 폭파 가능!', 'obj');
                  }
                } else if (dmgRes.isGlass && dmgRes.destroyed) {
                  if (sfx) sfx.playGlassShatter();
                  hit = false;
                  b.pos.copy(h.point).addScaledVector(dir, 0.32);
                  b.mesh.position.copy(b.pos);
                } else if (b.penetration > 0 && surf === 'wood' && dmgRes.destroyed) {
                  spawnSurfaceImpact(h.point, 'wood', worldNormal);
                  b.penetration--;
                  b.damage *= 0.72;
                  hit = false;
                  b.pos.copy(h.point).addScaledVector(dir, 0.55);
                  b.mesh.position.copy(b.pos);
                } else {
                  spawnSurfaceImpact(h.point, surf, worldNormal);
                  if (dmgRes.destroyed) playSurfaceImpactSfx('wood');
                  const grazing = Math.abs(dir.dot(worldNormal));
                  if (b.ricochetsLeft > 0 && (surf === 'metal' || surf === 'concrete') && grazing < 0.36) {
                    b.ricochetsLeft--;
                    const dot2 = 2 * dir.dot(worldNormal);
                    const refl = dir.clone().sub(worldNormal.clone().multiplyScalar(dot2)).normalize();
                    const newSpd = b.vel.length() * 0.72;
                    b.vel.copy(refl.multiplyScalar(newSpd));
                    b.damage *= 0.65;
                    b.pos.copy(h.point).addScaledVector(worldNormal, 0.08);
                    b.mesh.position.copy(b.pos);
                    b.mesh.lookAt(b.pos.clone().add(b.vel));
                    hit = false;
                  }
                }
              }
            }
          }
        } else {
          b.pos.add(stepVec); b.mesh.position.copy(b.pos); b.mesh.lookAt(b.pos.clone().add(b.vel));
          const maxR = (arenaSystem ? arenaSystem.ARENA_RADIUS : 720) + 40;
          if (b.pos.y <= 0.02 || Math.hypot(b.pos.x, b.pos.z) >= maxR) hit = true;
        }
        if (hit || b.life <= 0) { scene.remove(b.mesh); activeBullets.splice(i, 1); }
      }

      // 3) Step 3D RPG Rockets (also hits Pursuit Cars & ★5 Boss Gunship!)
      for (let i = activeRockets.length - 1; i >= 0; i--) {
        const rk = activeRockets[i]; rk.life -= dt; if (!rk.homing) rk.vel.y -= 5.2 * dt;
        if (rk.homing) { // 앞쪽의 적을 향해 방향을 튼다
          rk.seekCd = (rk.seekCd || 0) - dt; const v = rk.vel.length(), fwd = rk.vel.clone().multiplyScalar(1 / v);
          if (rk.seekCd <= 0) { rk.seekCd = 0.08; const t = skills.homingTarget(rk.pos, fwd, 50, 80); rk.seek = t ? t.bot : null; }
          if (rk.seek && rk.seek.alive) { const to = new THREE.Vector3(rk.seek.pos.x, rk.seek.pos.y + 1.1, rk.seek.pos.z).sub(rk.pos).normalize(); rk.vel.copy(fwd.lerp(to, Math.min(1, dt * 9)).normalize().multiplyScalar(v)); }
        }
        const stepVec = rk.vel.clone().multiplyScalar(dt), dir = stepVec.clone().normalize();
        rk.smokeAcc += dt;
        if (rk.smokeAcc >= 0.022) {
          rk.smokeAcc = 0;
          spawnSmokePuff(rk.pos.clone().addScaledVector(dir, -0.5), new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.8, (Math.random() - 0.5) * 0.8), 0.28, 1.35, 0.95, 0xcbd5e1, 0.55);
        }
        _segRay.set(rk.pos, dir); _segRay.far = stepVec.length() + 0.55;
        const bHits = _segRay.intersectObjects(enemyHitMeshes, false);
        const pHits = pursuitMeshes.length ? _segRay.intersectObjects(pursuitMeshes, false) : [];
        const gHits = bossMeshes.length ? _segRay.intersectObjects(bossMeshes, false) : [];
        const tHits = _segRay.intersectObjects(hitMeshes, false);
        const phHits = physMeshes.length ? _segRay.intersectObjects(physMeshes, false) : [];
        const eHits = envTargets.length ? hitWalls(_segRay, envTargets) : [];
        let detPos = null;
        if (gHits.length) detPos = gHits[0].point;
        else if (pHits.length && pHits[0].object.userData.pursuitRef.alive) detPos = pHits[0].point;
        else if (bHits.length && bHits[0].object.userData.enemyRef.alive) detPos = bHits[0].point;
        else if (tHits.length) detPos = tHits[0].point;
        else if (phHits.length) detPos = phHits[0].point;
        else if (eHits.length) detPos = eHits[0].point;
        else {
          rk.pos.add(stepVec); rk.mesh.position.copy(rk.pos); rk.mesh.lookAt(rk.pos.clone().add(rk.vel));
          const maxR = (arenaSystem ? arenaSystem.ARENA_RADIUS : 720) + 40;
          if (rk.pos.y <= 0.15 || Math.hypot(rk.pos.x, rk.pos.z) >= maxR || rk.life <= 0) detPos = rk.pos.clone();
        }
        if (detPos) {
          scene.remove(rk.mesh); activeRockets.splice(i, 1);
          blastJump(detPos, 5);
          if (rk.mini) { skillBoom(detPos, rk.radius, 0xff9a3a); enemies.forEach(e => { if (e.alive && e.pos.distanceTo(detPos) <= rk.radius) hurtEnemy(e, 85, { color: '#ffb05a', name: '보너스 로켓' }); }); }
          else {
            const shot = {}; // 한 발의 폭발은 산탄 한 묶음처럼 다룬다
            spawnVolumetricExplosion(detPos, rk.radius, true, { damage: rk.damage, onHit: rk.wId === undefined ? null : (e, dealt) => skills.onHit(rk.wId, e, dealt, false, detPos, shot) });
          }
        }
      }

      // 4) Particles, Bouncing Shells w/ Clink SFX, Water & Explosions
      if (blastLightTimer > 0) { blastLightTimer -= dt; blastLight.intensity = Math.max(0, (blastLightTimer / 0.28) * 18.0); }
      for (let i = fireballs.length - 1; i >= 0; i--) {
        const f = fireballs[i]; f.life -= dt; const p = 1.0 - Math.max(0, f.life / f.maxLife);
        f.mesh.position.addScaledVector(f.vel, dt); f.vel.multiplyScalar(0.95);
        if (f.isPlume) f.mesh.scale.set(0.5 + p * 0.9, Math.sin(p * Math.PI) * f.endScale, 0.5 + p * 0.9);
        else f.mesh.scale.setScalar(f.startScale + p * (f.endScale - f.startScale));
        f.mesh.material.opacity = Math.max(0, (1 - p) * 0.92);
        if (f.life <= 0) { scene.remove(f.mesh); f.mesh.material.dispose(); fireballs.splice(i, 1); }
      }
      for (let i = smokePuffs.length - 1; i >= 0; i--) {
        const s = smokePuffs[i]; s.life -= dt; const p = 1.0 - Math.max(0, s.life / s.maxLife);
        s.mesh.position.addScaledVector(s.vel, dt); s.vel.multiplyScalar(0.97);
        s.mesh.scale.setScalar(s.startScale + p * (s.endScale - s.startScale));
        s.mesh.material.opacity = Math.max(0, (1 - p) * s.startOp);
        if (s.life <= 0) { scene.remove(s.mesh); s.mesh.material.dispose(); smokePuffs.splice(i, 1); }
      }
      for (let i = shrapnel.length - 1; i >= 0; i--) {
        const sp = shrapnel[i]; sp.life -= dt; sp.vel.y -= 20.0 * dt; sp.mesh.position.addScaledVector(sp.vel, dt);
        if (sp.mesh.position.y < 0.08) { sp.mesh.position.y = 0.08; sp.vel.y *= -0.45; sp.vel.x *= 0.65; sp.vel.z *= 0.65; }
        sp.mesh.rotation.x += 12 * dt; sp.mesh.rotation.y += 10 * dt;
        if (sp.life <= 0) { scene.remove(sp.mesh); sp.mesh.material.dispose(); shrapnel.splice(i, 1); }
      }
      for (let i = shockRings.length - 1; i >= 0; i--) {
        const rp = shockRings[i]; rp.life -= dt; const p = 1.0 - Math.max(0, rp.life / rp.maxLife);
        rp.mesh.scale.setScalar(0.35 + p * rp.growSpeed); rp.mesh.material.opacity = Math.max(0, (1 - p) * 0.78);
        if (rp.life <= 0) { scene.remove(rp.mesh); rp.mesh.material.dispose(); shockRings.splice(i, 1); }
      }
      for (let i = waterDrops.length - 1; i >= 0; i--) {
        const d = waterDrops[i]; d.life -= dt; d.vel.y -= 18.5 * dt; d.mesh.position.addScaledVector(d.vel, dt);
        if (d.life <= 0 || d.mesh.position.y < d.floorY - 0.1) { scene.remove(d.mesh); waterDrops.splice(i, 1); }
      }
      for (let i = shellCasings.length - 1; i >= 0; i--) {
        const sc = shellCasings[i]; sc.life -= dt; sc.vel.y -= 16.0 * dt; sc.mesh.position.addScaledVector(sc.vel, dt);
        const fY = arenaSystem ? arenaSystem.getFloorHeightAt(sc.mesh.position.x, sc.mesh.position.z, sc.mesh.position.y).y : 0;
        if (sc.mesh.position.y <= fY + 0.025) {
          sc.mesh.position.y = fY + 0.025;
          if (!sc.bounced) { sc.bounced = true; playShellClinkSfx(sc.isRed); }
          sc.vel.y *= -0.44; sc.vel.x *= 0.58; sc.vel.z *= 0.58; sc.rotVel.multiplyScalar(0.5);
        }
        sc.mesh.rotation.x += sc.rotVel.x * dt; sc.mesh.rotation.y += sc.rotVel.y * dt; sc.mesh.rotation.z += sc.rotVel.z * dt;
        if (sc.life <= 0) { scene.remove(sc.mesh); shellCasings.splice(i, 1); }
      }
      // Step Popped-Off Headshot Helmets + Instant Luminous Tracers + 3D Impact Starburst Flashes!
      if (impactLightTimer > 0) { impactLightTimer -= rawDt; impactLight.intensity = Math.max(0, (impactLightTimer / 0.07) * 9.0); }
      for (let i = activeTracers.length - 1; i >= 0; i--) {
        const tr = activeTracers[i]; tr.life -= rawDt;
        const frac = Math.max(0, tr.life / tr.maxLife);
        tr.mesh.material.opacity = frac * 0.92;
        if (tr.life <= 0) { scene.remove(tr.mesh); tr.mesh.material.dispose(); activeTracers.splice(i, 1); }
      }
      for (let i = impactFlashes.length - 1; i >= 0; i--) {
        const fl = impactFlashes[i]; fl.life -= rawDt;
        const frac = Math.max(0, fl.life / fl.maxLife);
        fl.mesh.scale.setScalar(fl.s0 * (0.5 + (1 - frac) * 1.15));
        fl.mesh.material.opacity = frac * 0.95;
        if (fl.life <= 0) { scene.remove(fl.mesh); fl.mesh.material.dispose(); impactFlashes.splice(i, 1); }
      }
      for (let i = flyingHelmets.length - 1; i >= 0; i--) {
        const fh = flyingHelmets[i]; fh.life -= dt; fh.vel.y -= 18.0 * dt; fh.mesh.position.addScaledVector(fh.vel, dt);
        const fY = arenaSystem ? arenaSystem.getFloorHeightAt(fh.mesh.position.x, fh.mesh.position.z, fh.mesh.position.y).y : 0;
        if (fh.mesh.position.y <= fY + 0.14) {
          fh.mesh.position.y = fY + 0.14;
          fh.vel.y *= -0.42; fh.vel.x *= 0.62; fh.vel.z *= 0.62; fh.rotVel.multiplyScalar(0.58);
        }
        fh.mesh.rotation.x += fh.rotVel.x * dt; fh.mesh.rotation.y += fh.rotVel.y * dt; fh.mesh.rotation.z += fh.rotVel.z * dt;
        if (fh.life <= 0) { scene.remove(fh.mesh); flyingHelmets.splice(i, 1); }
      }

      if (!fps.active) return;

      heroes.update(rawDt);
      // Damage Vignette Decay & Out-of-Combat Regeneration
      if (fps.damageFlash > 0) {
        fps.damageFlash = Math.max(0, fps.damageFlash - dt * 2.6);
        const vig = document.getElementById('fps-damage-vignette');
        if (vig) vig.style.opacity = String(fps.damageFlash * 0.85);
      }
      if (tSec - fps.lastDamageTime > 3.8 && (fps.hp < fps.maxHp || fps.armor < fps.maxArmor)) {
        const regen = stage.regenMul(); // 스테이지에 따라 전투 중에는 느려지거나 멈춘다
        if (fps.hp < fps.maxHp) fps.hp = Math.min(fps.maxHp, fps.hp + 12 * regen * dt); // 메가 체력으로 넘친 몫은 깎지 않는다
        fps.armor = Math.min(fps.maxArmor, fps.armor + 9 * regen * dt);
        updateFPSHud();
      }
      if (hitMarkerTimer > 0) { hitMarkerTimer -= rawDt; if (hitMarkerTimer <= 0) { const hm = document.getElementById('fps-hitmarker'); if (hm) hm.classList.remove('show', 'gold', 'kill', 'pop'); } }
      if (fps.killFlash > 0) {
        fps.killFlash = Math.max(0, fps.killFlash - rawDt * 3.8);
        const kfEl = document.getElementById('fps-kill-flash');
        if (kfEl) kfEl.style.opacity = String(fps.killFlash.toFixed(2));
      }
      if (fps.impactFX > 0) fps.impactFX = Math.max(0, fps.impactFX - rawDt * 7.5);
      if (fps.killPulseFX > 0) fps.killPulseFX = Math.max(0, fps.killPulseFX - rawDt * 4.8);
      if (fps.crosshairBloom > 0) {
        fps.crosshairBloom = Math.max(0, fps.crosshairBloom - rawDt * 48);
        const ch = document.getElementById('fps-crosshair');
        if (ch) {
          const ex = Math.round(fps.crosshairBloom);
          const sz = 28 + ex * 2;
          ch.style.width = `${sz}px`; ch.style.height = `${sz}px`;
          const ct = ch.querySelector('.ch-t'), cb = ch.querySelector('.ch-b'), cl = ch.querySelector('.ch-l'), cr = ch.querySelector('.ch-r'), cd = ch.querySelector('.ch-dot');
          const mid = sz * 0.5;
          if (ct) ct.style.left = `${mid - 1}px`;
          if (cb) cb.style.left = `${mid - 1}px`;
          if (cl) cl.style.top  = `${mid - 1}px`;
          if (cr) cr.style.top  = `${mid - 1}px`;
          if (cd) { cd.style.left = `${mid - 1.5}px`; cd.style.top = `${mid - 1.5}px`; }
        }
      }
      if (fps.comboTimer > 0) { fps.comboTimer -= dt; if (fps.comboTimer <= 0) { fps.combo = 0; updateFPSHud(); } }

      // 5) 1st-Person Hyper-Movement (Runs at crisp playerDt so Bullet-Time feels godlike!)
      const pDt = fps.bulletTimeActive ? rawDt * 0.72 : rawDt;
      const targetEye = (fps.crouch || fps.slideTimer > 0) ? 0.96 : 1.72;
      fps.eyeHeight += (targetEye - fps.eyeHeight) * Math.min(1, pDt * 14);

      const moveSpeed = fps.crouch ? 4.8 : (keys.drift || (fps.touchRun && !fps.ads) ? 14.5 : (fps.ads ? 5.4 : 9.4)) * fps.speedMul * (fps.haste > 0 ? 1.4 : 1);
      const fwdX = -Math.sin(fps.yaw), fwdZ = -Math.cos(fps.yaw);
      const rgtX =  Math.cos(fps.yaw), rgtZ = -Math.sin(fps.yaw);
      let mx = 0, mz = 0;
      if (!fps.armoryOpen) {
        if (keys.up)    { mx += fwdX; mz += fwdZ; }
        if (keys.down)  { mx -= fwdX; mz -= fwdZ; }
        if (keys.right) { mx += rgtX; mz += rgtZ; }
        if (keys.left)  { mx -= rgtX; mz -= rgtZ; }
        if (Math.abs(fps.touchMoveX) > 0.05 || Math.abs(fps.touchMoveZ) > 0.05) {
          mx += rgtX * fps.touchMoveX + fwdX * fps.touchMoveZ;
          mz += rgtZ * fps.touchMoveX + fwdZ * fps.touchMoveZ;
        }
      }
      const mLen = Math.hypot(mx, mz);

      // Sub-Stepped Zero-TP Swept Movement (Dash / Power Slide / Walk / Run — NEVER tunnels or TPs through walls!)
      let moveDX = 0, moveDZ = 0;
      if (fps.dashTimer > 0) {
        fps.dashTimer -= rawDt;
        moveDX += fps.dashDirX * 29.0 * rawDt;
        moveDZ += fps.dashDirZ * 29.0 * rawDt;
      } else if (fps.slideTimer > 0) {
        fps.slideTimer -= pDt;
        const slideSpd = 10.0 + (fps.slideTimer / 0.55) * 11.5;
        moveDX += fps.slideDirX * slideSpd * pDt;
        moveDZ += fps.slideDirZ * slideSpd * pDt;
      } else if (mLen > 0.001) {
        moveDX += (mx / mLen) * moveSpeed * pDt;
        moveDZ += (mz / mLen) * moveSpeed * pDt;
        fps.bobTime += pDt * (fps.crouch ? 6.5 : (keys.drift ? 13.5 : 9.5));
        const stepPhase = Math.floor(fps.bobTime / Math.PI);
        if (fps.onGround && stepPhase !== fps.lastStepPhase) {
          fps.lastStepPhase = stepPhase;
          const onPuddle = fps.pos.y < 2.0 && getRoadPuddleWetness(fps.pos.x, fps.pos.z) > 0.14;
          playFootstepSfx(onPuddle, false);
          if (onPuddle) {
            const ring = new THREE.Mesh(rippleGeo, new THREE.MeshBasicMaterial({ color: 0xe0f7ff, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide }));
            ring.position.set(fps.pos.x, 0.04, fps.pos.z); scene.add(ring);
            shockRings.push({ mesh: ring, life: 0.38, maxLife: 0.38, growSpeed: 2.6 });
          }
        }
      }
      if (Math.hypot(fps.ejectVelX, fps.ejectVelZ) > 0.2) {
        moveDX += fps.ejectVelX * pDt;
        moveDZ += fps.ejectVelZ * pDt;
        const drag = Math.max(0, 1 - pDt * (fps.onGround ? 7.0 : 1.2));
        fps.ejectVelX *= drag; fps.ejectVelZ *= drag;
      }

      if (arenaSystem && arenaSystem.moveCircleWithCollision) {
        arenaSystem.moveCircleWithCollision(fps.pos, moveDX, moveDZ, 0.48, fps.eyeHeight);
      } else {
        fps.pos.x += moveDX; fps.pos.z += moveDZ;
        if (arenaSystem) arenaSystem.resolveCircleCollision(fps.pos, 0.48, false);
      }

      const footY = Math.max(0, fps.pos.y - fps.eyeHeight);
      const floorInfo = arenaSystem ? arenaSystem.getFloorHeightAt(fps.pos.x, fps.pos.z, footY) : { y: 0 };
      const groundY = floorInfo.y;
      const ceilingY = (arenaSystem && arenaSystem.getCeilingHeightAt) ? arenaSystem.getCeilingHeightAt(fps.pos.x, fps.pos.z, footY) : Infinity;

      // Glowing Cyan Aerial Launch Jump Pad Trigger!
      if (arenaSystem && arenaSystem.checkJumpPadAt && fps.jumpPadCd <= 0) {
        const jp = arenaSystem.checkJumpPadAt(fps.pos.x, fps.pos.z, footY);
        if (jp) {
          fps.velY = jp.launchVy;
          fps.onGround = false;
          fps.airJumpsLeft = fps.maxAirJumps;
          fps.jumpPadCd = 0.65;
          fps.fovKick = Math.min(14, fps.fovKick + 10);
          playDashSfx(true);
        }
      }

      const wasAir = !fps.onGround;
      const preLandVy = fps.velY;
      fps.velY -= 22.0 * pDt;
      fps.pos.y += fps.velY * pDt;
      // Ceiling Head-Bump Check -> Prevents jumping through building ceilings or TP-ing upstairs!
      if (fps.velY > 0 && fps.pos.y + 0.14 > ceilingY) {
        fps.pos.y = Math.max(groundY + fps.eyeHeight, ceilingY - 0.14);
        fps.velY = 0;
      }
      if (!wasAir && fps.velY <= 0 && arenaSystem && arenaSystem.isTrail && fps.pos.y - fps.eyeHeight - groundY < 0.35) fps.pos.y = groundY + fps.eyeHeight; // 내리막에서 발이 뜨지 않게 붙인다
      if (fps.pos.y <= groundY + fps.eyeHeight) {
        fps.pos.y = groundY + fps.eyeHeight; fps.velY = 0; fps.onGround = true;
        fps.airJumpsLeft = fps.maxAirJumps;
        if (wasAir) {
          const wetLand = groundY < 0.2 && getRoadPuddleWetness(fps.pos.x, fps.pos.z) > 0.14;
          playFootstepSfx(wetLand, true);
          if (wetLand) spawnWaterSplash(new THREE.Vector3(fps.pos.x, 0.04, fps.pos.z), 0.75);
        }
      }

      // Camera Transform (1st-Person OR 3rd-Person Over-The-Shoulder via [P]!) + Blue Zone Update!
      if (fps.healCooldown > 0) fps.healCooldown = Math.max(0, fps.healCooldown - rawDt);
      if (fps.hp > 0 && fps.hp <= 30) {
        fps.heartbeatAcc += rawDt;
        if (fps.heartbeatAcc >= 0.95) { fps.heartbeatAcc = 0; if (sfx) sfx.playHeartbeat(); }
      }
      if (arenaSystem && arenaSystem.updateBlueZone) {
        const bz = arenaSystem.updateBlueZone(dt, tSec, fps.pos,
          (zDmg) => { if (sfx) sfx.playZoneZap(); damagePlayer(zDmg, tSec); },
          (phaseNum) => {
            if (sfx) sfx.playZoneHorn();
            pushKillFeed(`자기장 ${phaseNum}단계 축소 시작 · 생존 적 ${getAliveWorldBotCount()}명`, 'obj');
          },
          () => {
            // Maximum Blue Zone shrink reached -> Spawn the 4-pattern APEX VALKYRIE MK-II Final Boss!
            if (sfx) sfx.playZoneHorn();
            if (combatDirector && combatDirector.triggerZoneMaxBoss) {
              combatDirector.triggerZoneMaxBoss();
              pushKillFeed('★ 자기장 최대 축소! 최종 보스 APEX VALKYRIE 출현!', 'head');
            }
          }
        );
        fps.zoneOutside = bz.outside;
        const zVig = document.getElementById('fps-zone-vignette');
        if (zVig) zVig.classList.toggle('active', bz.outside);
        const zHud = document.getElementById('fps-zone-status');
        if (zHud) {
          if (stage.active) {
            zHud.textContent = `STAGE ${stage.STAGE.no} · ${stage.STAGE.name}`; zHud.style.color = '#ffc815';
          } else if (bz.disabled) {
            const cleared = sector8State.roomMissions.filter(x => x.completed).length;
            zHud.textContent = sector8State.extractionActive
              ? `★ 최종 탈출 ${sector8State.extractionTimer.toFixed(1)}s`
              : `8섹터 미로 · 클리어 ${cleared}/8방`;
            zHud.style.color = sector8State.extractionActive ? '#facc15' : '#00f5d4';
          } else {
            const sec = Math.ceil(bz.timer);
            zHud.textContent = bz.outside
              ? `자기장 밖! (${Math.round(bz.radius)}m)`
              : (bz.maxShrunk ? `최종 자기장 (${Math.round(bz.radius)}m) · 보스전`
                : (bz.shrinking ? `자기장 ${bz.phase}단계 축소 중 ${Math.round(bz.radius)}m` : `자기장 ${bz.phase}단계 ${Math.round(bz.radius)}m · ${sec}s`));
            zHud.style.color = bz.outside ? '#f87171' : (bz.maxShrunk ? '#facc15' : (bz.shrinking ? '#38bdf8' : '#e2e8f0'));
          }
        }
      }

      // Animate Articulated 3rd-Person Player Character Rig with ALL 8 Full-Body Poses!
      const actualSpeed = (fps.dashTimer > 0) ? 14 : (fps.slideTimer > 0 ? 10 : (mLen > 0.001 ? moveSpeed : 0));
      fps.curPose = fps.slideTimer > 0 ? 'slide'
        : (!fps.onGround ? 'airborne'
        : (fps.crouch ? 'crouch'
        : (fps.reloading ? 'reload'
        : (fps.ads ? 'aim'
        : (actualSpeed > 10.5 ? 'run'
        : (actualSpeed > 0.35 ? 'walk' : 'idle'))))));
      fps.playerStride += pDt * (actualSpeed > 0.2 ? actualSpeed * 1.45 : 1.0);
      if (playerRig) {
        playerRig.root.position.set(fps.pos.x, fps.pos.y - fps.eyeHeight, fps.pos.z);
        playerRig.root.rotation.y = fps.yaw + Math.PI;
        if (playerRig.isGlb) {
          if (playerRig.root.visible) {
            playerRig.setPose(fps.curPose === 'crouch' || fps.curPose === 'slide' ? 'crouch' : 'idle', { speed: actualSpeed * 0.62, aim: actualSpeed < 11 || fps.ads || fps.mouseDown, aimPitch: fps.pitch, recoil: fps.recoilKick * 2.2 });
            playerRig.update(rawDt, camera, null);
          }
        } else if (window.ApexHumanRig) {
          window.ApexHumanRig.animateHumanRig(playerRig, fps.playerStride, {
            pose: fps.curPose, speed: actualSpeed, crouch: fps.crouch, slide: fps.slideTimer > 0,
            airborne: !fps.onGround, aim: fps.ads, reload: fps.reloading,
            aimPitch: fps.pitch, recoil: fps.recoilKick
          });
        }
      }

      // Step 2nd-Order Spring-Damper Recoil Engine (Snappy heavy mechanical steel feel in Hipfire AND ADS!)
      const sp = fps.vmSpring;
      const sDt = Math.min(0.025, rawDt);
      const stepSp = (posK, velK, k, d) => {
        const a = -k * sp[posK] - d * sp[velK];
        sp[velK] += a * sDt;
        sp[posK] += sp[velK] * sDt;
      };
      stepSp('z', 'zV', 340, 26);
      stepSp('pitch', 'pitchV', 310, 24);
      stepSp('roll', 'rollV', 280, 22);
      stepSp('camP', 'camPV', 260, 22);

      // Death & Victory Cinematic Camera State (Smooth ground collapse & roll on KIA!)
      if (fps.deathCineTimer > 0) fps.deathCineTimer = Math.max(0, fps.deathCineTimer - rawDt);
      if (fps.victoryCineTimer > 0) fps.victoryCineTimer = Math.max(0, fps.victoryCineTimer - rawDt);
      if (fps.deployDrawTimer > 0) fps.deployDrawTimer = Math.max(0, fps.deployDrawTimer - rawDt);
      const isDyingCam = fps.hp <= 0 || fps.deathCineTimer > 0;
      const deathProgress = isDyingCam ? Math.min(1, 1.0 - fps.deathCineTimer / 1.25) : 0;

      fps.camShake = Math.max(0, fps.camShake - rawDt * 1.65);
      fps.camRoll += (0 - fps.camRoll) * Math.min(1, rawDt * 18);
      const shakeX = (Math.random() - 0.5) * fps.camShake * 0.55;
      const shakeY = (Math.random() - 0.5) * fps.camShake * 0.55;
      camera.rotation.order = 'YXZ';
      camera.rotation.y = fps.yaw + shakeX * 0.36;
      camera.rotation.x = Math.max(-1.38, Math.min(1.38, fps.pitch + sp.camP * 0.55 + shakeY * 0.36 + deathProgress * 0.28));
      camera.rotation.z = (fps.slideTimer > 0 ? 0.065 : 0) + fps.camRoll + sp.roll * 0.14 + deathProgress * 0.62;

      const curMods = getWeaponMods(fps.weaponIdx);
      const isSniperScopePre = !!(currentVM && curMods.hasScopeOverlay && fps.adsBlend > 0.78);
      const camDropY = isDyingCam ? (deathProgress * (fps.eyeHeight - 0.34)) : 0;
      if (fps.thirdPerson && !isSniperScopePre && !isDyingCam) {
        const backDist = 3.2 - fps.adsBlend * 1.35;
        const camBack = new THREE.Vector3(Math.sin(fps.yaw) * Math.cos(fps.pitch), -Math.sin(fps.pitch), Math.cos(fps.yaw) * Math.cos(fps.pitch)).normalize();
        const camRight = new THREE.Vector3(Math.cos(fps.yaw), 0, -Math.sin(fps.yaw));
        const pivot = new THREE.Vector3(fps.pos.x, fps.pos.y + 0.12, fps.pos.z).addScaledVector(camRight, 0.62);
        let safeDist = backDist;
        if (envTargets.length) {
          _segRay.set(pivot, camBack); _segRay.far = backDist + 0.35;
          const wallHits = hitWalls(_segRay, envTargets);
          if (wallHits.length) safeDist = Math.max(0.65, wallHits[0].distance - 0.35);
        }
        const cp = pivot.addScaledVector(camBack, safeDist);
        camera.position.set(cp.x + shakeX, Math.max(groundY + 0.45, cp.y + shakeY), cp.z);
        if (playerRig) playerRig.root.visible = true;
      } else {
        camera.position.set(fps.pos.x + shakeX, Math.max(groundY + 0.30, fps.pos.y - camDropY + shakeY), fps.pos.z);
        if (playerRig) playerRig.root.visible = false;
      }

      // Weapon Cooldown, Attachment-Scaled Reload + Center Crosshair Reload Ring!
      if (fps.fireCooldown > 0) fps.fireCooldown -= pDt;
      let relPose = { tiltX: 0, tiltY: 0, tiltZ: 0, dropY: 0 };
      const rlRing = document.getElementById('fps-reload-ring');
      const rlArc = document.getElementById('fps-reload-arc');
      if (fps.reloading && currentVM) {
        fps.reloadTimer -= pDt;
        const prog = Math.min(1, 1.0 - Math.max(0, fps.reloadTimer / curMods.reloadSec));
        relPose = applyReloadChoreography(currentVM, prog);
        if (fps.gunThrown) currentVM.group.visible = prog > 0.45; // 던진 총은 잠시 사라졌다가 새로 나타난다
        if (rlRing && rlArc) {
          rlRing.classList.add('active');
          rlArc.style.strokeDashoffset = (150.8 * (1 - prog)).toFixed(1);
        }
        if (fps.reloadTimer <= 0) {
          const wId = fps.weaponIdx;
          fps.mags[wId] = curMods.magSize;
          fps.ammo = fps.mags[wId];
          fps.reloading = false; fps.gunThrown = false; currentVM.group.visible = true;
          resetVMAnimParts(currentVM);
          if (rlRing) rlRing.classList.remove('active');
          updateFPSHud();
        }
      } else {
        if (rlRing) rlRing.classList.remove('active');
        if (fps.mouseDown && !fps.armoryOpen && !fps.paused && !isDyingCam) triggerFire(fps.touchFire);
      }
      arsenal.update(pDt, currentVM, fps.mouseDown && !isDyingCam);

      if (fps.pumpCycleTimer > 0 && currentVM && currentVM.anim.pump && !fps.reloading) {
        fps.pumpCycleTimer -= pDt;
        const p = 1.0 - Math.max(0, fps.pumpCycleTimer / 0.42);
        currentVM.anim.pump.position.z = -0.36 + Math.sin(p * Math.PI) * 0.13;
        if (fps.pumpCycleTimer <= 0) currentVM.anim.pump.position.z = -0.36;
      }

      if (fps.meleeOut) fps.ads = false;
      const targetAds = (fps.ads && !fps.reloading && !fps.armoryOpen && !fps.paused && !isDyingCam) ? 1.0 : 0.0;
      fps.adsBlend += (targetAds - fps.adsBlend) * Math.min(1, rawDt * 13 * curMods.adsSpeedMult);
      const baseFov = fps.baseFov || 68;
      const desiredFov = baseFov + (curMods.adsFov - baseFov) * fps.adsBlend + fps.fovKick * (1 - fps.adsBlend * 0.45);
      if (Math.abs(camera.fov - desiredFov) > 0.05) { camera.fov = desiredFov; camera.updateProjectionMatrix(); }
      const isSniperScope = !!(currentVM && curMods.hasScopeOverlay && fps.adsBlend > 0.78 && !isDyingCam);
      const scopeEl = document.getElementById('fps-sniper-scope');
      if (scopeEl) {
        scopeEl.classList.toggle('active', isSniperScope);
        if (isSniperScope) {
          const magEl = document.getElementById('scope-mag');
          if (magEl && curMods.scopeLabel) magEl.textContent = curMods.scopeLabel;
          const isAcog = !!(curMods.scopeLabel && curMods.scopeLabel.indexOf('4×') >= 0);
          const milG = document.getElementById('scope-reticle-mildot');
          const acogG = document.getElementById('scope-reticle-acog');
          if (milG) milG.style.display = isAcog ? 'none' : '';
          if (acogG) acogG.style.display = isAcog ? '' : 'none';
          const svgEl = document.getElementById('scope-svg');
          if (svgEl) {
            const bx = Math.sin(tSec * 1.45) * 2.2;
            const by = Math.cos(tSec * 1.15) * 2.8;
            svgEl.style.transform = `translate(${bx.toFixed(1)}px, ${by.toFixed(1)}px)`;
          }
          fps.lrfAcc += rawDt;
          if (fps.lrfAcc >= 0.065) {
            fps.lrfAcc = 0;
            const rangeEl = document.getElementById('scope-range');
            if (rangeEl) {
              _hitRay.setFromCamera(new THREE.Vector2(0, 0), camera);
              _hitRay.far = 320;
              const bossM = combatDirector ? combatDirector.getBossHitMeshes() : [];
              const eH = enemyHitMeshes.length ? _hitRay.intersectObjects(enemyHitMeshes, false).find(h => h.object.userData.enemyRef && h.object.userData.enemyRef.alive) : null;
              const bH = bossM.length ? _hitRay.intersectObjects(bossM, false)[0] : null;
              const wH = envTargets.length ? hitWalls(_hitRay, envTargets)[0] : null;
              const lockedHit = (eH && (!wH || eH.distance <= wH.distance)) ? eH : ((bH && (!wH || bH.distance <= wH.distance)) ? bH : null);
              if (lockedHit) {
                rangeEl.textContent = `TARGET ${lockedHit.distance.toFixed(1)}m`;
                rangeEl.classList.add('locked');
              } else if (wH) {
                rangeEl.textContent = `LRF ${wH.distance.toFixed(1)}m`;
                rangeEl.classList.remove('locked');
              } else {
                rangeEl.textContent = 'LRF >320m';
                rangeEl.classList.remove('locked');
              }
            }
          }
        }
      }
      const chEl = document.getElementById('fps-crosshair');
      if (chEl) {
        if (isSniperScope || isDyingCam) chEl.style.opacity = '0';
        else if (!fps.thirdPerson) chEl.style.opacity = String(Math.max(0, Math.min(1, 1 - (fps.adsBlend - 0.18) * 2.1)));
        else chEl.style.opacity = '1';
      }
      vmPivot.visible = fps.active && !isSniperScope && !fps.thirdPerson && !isDyingCam;

      // Subtle Deploy Draw Lift (0.65s weapon draw when dropping into combat!)
      const depDrop = fps.deployDrawTimer > 0 ? Math.pow(fps.deployDrawTimer / 0.65, 2) * 0.24 : 0;
      relPose.dropY += depDrop;
      relPose.tiltX -= depDrop * 1.4;

      fps.swayX += (0 - fps.swayX) * Math.min(1, dt * 10);
      fps.swayY += (0 - fps.swayY) * Math.min(1, dt * 10);
      fps.recoilKick += (0 - fps.recoilKick) * Math.min(1, dt * 14);
      fps.recoilPitch += (0 - fps.recoilPitch) * Math.min(1, dt * 12);

      // Lock 3D red-dot/optic dead-center onto exact bullet trajectory (0, 0) during ADS!
      const adsDamp = Math.max(0, 1.0 - fps.adsBlend);
      const bobAmp = (mLen > 0.001 ? 1.0 : 0.12) * adsDamp;
      const bobX = Math.cos(fps.bobTime) * 0.011 * bobAmp;
      const bobY = Math.abs(Math.sin(fps.bobTime)) * 0.012 * bobAmp;
      const swX = fps.swayX * adsDamp;
      const swY = fps.swayY * adsDamp;
      const adsOff = curMods.adsOffset || (currentVM && currentVM.meta.adsOffset) || { x: 0, y: -0.105, z: -0.32 };
      const hipX = 0.22, hipY = -0.20, hipZ = -0.44;
      vmSway.position.set(
        hipX + (adsOff.x - hipX) * fps.adsBlend + bobX + swX,
        hipY + (adsOff.y - hipY) * fps.adsBlend - bobY + swY - relPose.dropY - sp.z * 0.06,
        hipZ + (adsOff.z - hipZ) * fps.adsBlend + Math.max(-0.04, Math.min(0.24, sp.z * 0.92))
      );
      // Tactical Timers: Recon Wallhack, Flash Whiteout, Directional Damage Arc, Kill Streak & Knife Slash!
      if (fps.reconTimer > 0) fps.reconTimer = Math.max(0, fps.reconTimer - rawDt);
      if (fps.killStreakTimer > 0) { fps.killStreakTimer = Math.max(0, fps.killStreakTimer - rawDt); if (fps.killStreakTimer <= 0) fps.killStreakCount = 0; }
      if (fps.knifeCd > 0) fps.knifeCd = Math.max(0, fps.knifeCd - rawDt);
      if (fps.knifeTimer > 0) fps.knifeTimer = Math.max(0, fps.knifeTimer - rawDt);
      if (fps.flashBlind > 0) {
        fps.flashBlind = Math.max(0, fps.flashBlind - rawDt * 0.55);
        const flEl = document.getElementById('fps-flash-overlay');
        if (flEl) flEl.style.opacity = String(fps.flashBlind.toFixed(2));
      }
      if (fps.dirDmgTimer > 0) {
        fps.dirDmgTimer = Math.max(0, fps.dirDmgTimer - rawDt);
        const ddEl = document.getElementById('fps-dir-dmg');
        if (ddEl) ddEl.style.opacity = String(Math.min(1, fps.dirDmgTimer / 0.45).toFixed(2));
      }

      // Snappy Knife Diagonal Slash + Spring-Driven Muzzle Climb (Stays Alive & Punchy in ADS too!)
      const swing = fps.knifeTimer > 0 ? Math.sin((fps.knifeTimer / KNIFE_SWING) * Math.PI) : 0, kP = fps.meleeOut ? swing * 0.25 : swing;
      if (fps.meleeOut) { // 좌우로 번갈아 베는 동작
        const across = Math.cos((fps.knifeTimer / KNIFE_SWING) * Math.PI) * swing, d = fps.knifeDir;
        knifeVM.position.set(-0.10 * swing + d * across * 0.26, 0.03 + swing * 0.07, -0.02 - swing * 0.26);
        knifeVM.rotation.set(0.42 - swing * 0.35, 0.48 + d * across * 0.62, -0.35 + d * swing * 1.05);
      }
      vmSway.position.x -= kP * 0.24;
      vmSway.position.z -= kP * 0.14;
      vmSway.rotation.set(
        sp.pitch * (fps.ads ? 0.52 : 1.05) + relPose.tiltX - kP * 0.55,
        swX * 1.4 + relPose.tiltY + kP * 0.85,
        -swX * 1.8 + sp.roll * 0.65 + relPose.tiltZ + kP * 0.65
      );

      // Update Projected Enemy Tracker / Recon Wallhack Tags, Floating HP Bars & Enemy Grenade Warnings!
      // On Sector-8 Facility, cap full text labels to nearest 10 active-room targets so HUD stays crisp & readable!
      const reconLayer = document.getElementById('fps-recon-layer');
      if (reconLayer) {
        let html = '';
        const w = window.innerWidth, h = window.innerHeight;
        const alwaysTrack = !!(arenaSystem && arenaSystem.isSector8);
        const visList = [];
        for (let i = 0; i < (fps.pvpDuelMode ? 0 : enemies.length); i++) {
          const en = enemies[i];
          if (!en.alive || en.isBoss) continue;
          const showTag = alwaysTrack || (stage.active && en.vBot && stage.foesLeft() <= 2) || // 마지막 적을 찾아 헤매지 않게 표시한다
             fps.reconTimer > 0 || en.stunTimer > 0 || en.hp < en.maxHp;
          if (!showTag) continue;
          _projV.set(en.pos.x, en.pos.y + 2.15 * ((en.rig && en.rig.stature) || 1), en.pos.z).project(camera);
          if (_projV.z > 1 || _projV.x < -1.04 || _projV.x > 1.04 || _projV.y < -1.04 || _projV.y > 1.04) continue;
          visList.push({ en, sx: (_projV.x * 0.5 + 0.5) * w, sy: (-_projV.y * 0.5 + 0.5) * h, dist: en.pos.distanceTo(fps.pos) });
        }
        visList.sort((a, b) => a.dist - b.dist);
        for (let i = 0; i < visList.length; i++) {
          const { en, sx, sy, dist } = visList[i];
          const pct = Math.max(0, Math.min(100, (en.hp / en.maxHp) * 100));
          const showFullLbl = i < 10 || en.isHvt || en.stunTimer > 0 || fps.reconTimer > 0;
          const fxIcons = skills.icons(en);
          const lbl = en.stunTimer > 0 ? '✦ 섬광 실명' : fxIcons + (showFullLbl && (alwaysTrack || fps.reconTimer > 0) ? ` ${en.roleLabel} ${Math.round(dist)}m` : '');
          html += `<div class="recon-tag" style="left:${sx.toFixed(0)}px;top:${sy.toFixed(0)}px;">${lbl ? `<span class="recon-lbl${en.stunTimer > 0 ? ' stun' : ''}">${lbl}</span>` : ''}<div class="recon-hp-track"><div class="recon-hp-fill" style="width:${pct.toFixed(0)}%;"></div></div></div>`;
        }
        // Sector-8 3D Tactical Waypoints: Unlocked Exit Blast Door, Active Mission Cores/Capture Pad, Vault Pads & Extraction Pod!
        if (alwaysTrack && arenaSystem.getRooms) {
          const rooms = arenaSystem.getRooms();
          const curRm = arenaSystem.getRoomAt ? arenaSystem.getRoomAt(fps.pos.x, fps.pos.z) : rooms[0];
          const addBeacon = (wx, wy, wz, text, cls = 'stun') => {
            _projV.set(wx, wy, wz).project(camera);
            if (_projV.z > 1) return;
            const sx = Math.max(78, Math.min(w - 78, (_projV.x * 0.5 + 0.5) * w));
            const sy = Math.max(92, Math.min(h - 90, (-_projV.y * 0.5 + 0.5) * h));
            html += `<div class="recon-tag" style="left:${sx.toFixed(0)}px;top:${sy.toFixed(0)}px;"><span class="recon-lbl ${cls}">${text}</span></div>`;
          };
          if (curRm) {
            const m = sector8State.roomMissions[curRm.id];
            if (m && !m.completed) {
              if (m.type === 'no_hit_hold') {
                const d = Math.round(Math.hypot(curRm.capturePad.x - fps.pos.x, curRm.capturePad.z - fps.pos.z));
                addBeacon(curRm.capturePad.x, 2.2, curRm.capturePad.z, `◆ 무피격 거점 (${d}m)`);
              } else if (m.type === 'spike_defuse' || m.type === 'relay_sync') {
                curRm.cores.forEach((c, ci) => {
                  if (c.state === 'done') return;
                  const d = Math.round(Math.hypot(c.x - fps.pos.x, c.z - fps.pos.z));
                  addBeacon(c.x, 2.4, c.z, m.type === 'spike_defuse' ? `💣 스파이크 #${ci + 1} (${d}m)` : `⚡ 단말기 #${ci + 1} 사격 (${d}m)`);
                });
              }
            }
            // Unlocked Blast Door Exit Waypoint + Reward Vault Pads!
            if (curRm.blastDoor && curRm.blastDoor.unlocked) {
              const bd = curRm.blastDoor;
              const nextRm = rooms[bd.nextRoomId];
              const d = Math.round(Math.hypot(bd.x - fps.pos.x, bd.z - fps.pos.z));
              if (nextRm) addBeacon(bd.x, 3.2, bd.z, `▸ 출구 개방: [${nextRm.code}] ${nextRm.name} (${d}m)`);
              if (bd.vault && bd.vault.active && !bd.vault.claimed) {
                addBeacon(bd.vault.supplyPad.x, 1.9, bd.vault.supplyPad.z, '✚ 보급 금고 (HP/장비)');
                addBeacon(bd.vault.hackPad.x, 1.9, bd.vault.hackPad.z, '⚡ 전술 금고 (+120P/약화)');
              }
            }
            // Active Fuse Box indicator inside current room!
            if (arenaSystem.getFuseBoxes) {
              arenaSystem.getFuseBoxes().forEach(fb => {
                if (!fb.broken && fb.roomId === curRm.id) {
                  const d = Math.round(Math.hypot(fb.x - fps.pos.x, fb.z - fps.pos.z));
                  if (d < 42) addBeacon(fb.x, fb.y + 1.1, fb.z, `⚡ 배전반 사격 (${d}m)`);
                }
              });
            }
          }
          // Room-8 Final Extraction Pod Waypoint!
          if (sector8State.extractionActive && arenaSystem.getExtractionPod) {
            const pod = arenaSystem.getExtractionPod();
            if (pod && pod.active) {
              const d = Math.round(Math.hypot(pod.x - fps.pos.x, pod.z - fps.pos.z));
              addBeacon(pod.x, 4.2, pod.z, `★ 최종 탈출 포드 ${sector8State.extractionTimer.toFixed(1)}s (${d}m)`, 'grenade');
            }
          }
        }
        for (let i = 0; i < activeGrenades.length; i++) {
          const gr = activeGrenades[i];
          if (gr.type !== 'enemy_frag') continue;
          _projV.set(gr.pos.x, gr.pos.y + 0.45, gr.pos.z).project(camera);
          if (_projV.z > 1) continue;
          const sx = (_projV.x * 0.5 + 0.5) * w, sy = (-_projV.y * 0.5 + 0.5) * h;
          html += `<div class="recon-tag" style="left:${sx.toFixed(0)}px;top:${sy.toFixed(0)}px;"><span class="recon-lbl grenade">⚠ 수류탄 ${Math.round(gr.pos.distanceTo(fps.pos))}m</span></div>`;
        }
        reconLayer.innerHTML = html;
      }

      if (currentVM && !fps.reloading && currentVM.anim.slide) currentVM.anim.slide.position.z = fps.recoilKick * 0.58;
      if (fps.flashTimer > 0) {
        fps.flashTimer -= dt;
        if (fps.flashTimer <= 0) { if (currentVM && currentVM.flashGrp) currentVM.flashGrp.visible = false; muzzleLight.intensity = 0; }
      }

      const promptEl = document.getElementById('fps-car-prompt');
      if (promptEl && carPos) promptEl.classList.toggle('show', fps.pos.distanceTo(carPos) < 9.5 && !fps.armoryOpen);
    }

    function canEnterCar(carPos) { return fps.active && carPos && fps.pos.distanceTo(carPos) < 9.5; }
    function toggleCrouch(keys) {
      // Pressing C while moving fast triggers a stylish Power Slide!
      const moving = keys && (keys.up || keys.down || keys.left || keys.right);
      if (!fps.crouch && moving && fps.onGround && fps.slideTimer <= 0) {
        const fwdX = -Math.sin(fps.yaw), fwdZ = -Math.cos(fps.yaw);
        const rgtX =  Math.cos(fps.yaw), rgtZ = -Math.sin(fps.yaw);
        let dx = 0, dz = 0;
        if (keys.up)    { dx += fwdX; dz += fwdZ; }
        if (keys.down)  { dx -= fwdX; dz -= fwdZ; }
        if (keys.right) { dx += rgtX; dz += rgtZ; }
        if (keys.left)  { dx -= rgtX; dz -= rgtZ; }
        const len = Math.hypot(dx, dz) || 1;
        fps.slideDirX = dx / len; fps.slideDirZ = dz / len;
        fps.slideTimer = 0.55;
        fps.fovKick = Math.min(12, fps.fovKick + 7.5);
        playDashSfx(false);
        return;
      }
      fps.crouch = !fps.crouch;
      fps.slideTimer = 0;
      updateFPSHud();
    }

    return {
      setDirector,
      fps,
      heroes, selectHero, activateUlt: () => heroes.activate(),
      equipWeapon: (idx, silent) => (fps.dual ? false : stage.active ? (idx === stage.STAGE.bag ? drawKnife() : stage.select(idx, silent)) : equipWeapon(idx, silent)),
      toggleKnife,
      stage,
      cycleOwnedWeapon,
      interact: () => loot.interact(),
      skills, loot, enemyAI,
      startReload,
      toggleCrouch,
      toggleBulletTime,
      triggerDash,
      triggerJump,
      applyUpgrade,
      getTimeScale,
      enterFPS,
      exitFPS,
      canEnterCar,
      openArmory,
      closeArmory,
      toggleArmory,
      setArmoryTab,
      openPauseMenu,
      closePauseMenu,
      requestLock,
      setMouseSensitivity,
      setBaseFov,
      showSectorCallout,
      triggerEndCinematic,
      triggerBossArrivalFX,
      playDeployCue: () => { if (sfx && sfx.playDeployCue) sfx.playDeployCue(); },
      playRoundBanner: (won) => { if (sfx && sfx.playRoundBanner) sfx.playRoundBanner(won); },
      getMatchMetrics: () => ({
        shotsFired: fps.shotsFired,
        shotsHit: fps.shotsHit,
        sessionScore: fps.sessionScore,
        isSector8: !!(arenaSystem && arenaSystem.isSector8),
        clearedRooms: sector8State.roomMissions.filter(x => x.completed).length,
        totalRooms: 8,
        ...(stage.active ? stage.metrics() : {})
      }),
      buyWeapon,
      buyAmmoPool,
      buyAllAmmo,
      buyOrToggleAttachment,
      getWeaponMods,
      useMedkit,
      buyMedkit,
      buyArmor,
      throwUtility,
      triggerReconPulse,
      triggerKnifeSlash,
      buyUtility,
      spawnBossReinforcements,
      loadEnemyModels, warmTargets,
      sfx, playFxSound, heardAt, makeRigOf, hasRigOf: kind => variantsOf(kind).length > 0,
      setEnemyQuality,
      getObjectiveSite: () => ((fps.pvpDuelMode || (arenaSystem && (arenaSystem.isSector8 || arenaSystem.isStage))) ? null : BREACH_SITES[breachOp.siteIdx % BREACH_SITES.length]),
      toggleThirdPerson,
      setMultiplayerMode,
      updateRivalNetState,
      spawnRivalShot,
      getPlayerNetState,
      getRivalRadarPos: () => (mpRival.active && mpRival.alive ? mpRival.pos : null),
      getAdsBlend: () => fps.adsBlend,
      getImpactFX: () => ({ impact: fps.impactFX, killPulse: fps.killPulseFX }),
      buildShootingTargets,
      spawnAirdropWeapons,
      resetRunState,
      fireCarCannon,
      damagePlayer,
      updateFPS,
      updateFPSHud,
      checkCarRoadkill,
      playCarCrashSfx,
      isWaterImpactAt,
      spawnWaterSplash,
      spawnVolumetricExplosion,
      playPropImpact: (matType, intensity) => {
        if (intensity > 0.2) playSurfaceImpactSfx(matType === 'metal' ? 'metal' : 'wood');
      },
      handlePropBreak: (body, hitPos, hitDir) => {
        if (!body) return;
        const p = hitPos || body.pos;
        if (body.explosive) {
          spawnVolumetricExplosion(p, 13.5, true);
          return;
        }
        if (body.lightBulb) {
          if (sfx) sfx.playGlassShatter();
          for (let k = 0; k < 8; k++) {
            const sm = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: 0xfff3b0 }));
            sm.position.copy(p); scene.add(sm);
            shrapnel.push({ mesh: sm, vel: new THREE.Vector3((Math.random() - 0.5) * 6, 1 + Math.random() * 4, (Math.random() - 0.5) * 6), life: 0.45 });
          }
          return;
        }
        playSurfaceImpactSfx(body.matType || 'wood');
        const col = body.matType === 'metal' ? 0x64748b : 0x8b6239;
        for (let k = 0; k < 10; k++) {
          const deb = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: col }));
          deb.scale.set(1.8, 1.2, 2.2);
          deb.position.set(p.x + (Math.random() - 0.5) * 0.6, p.y + (Math.random() - 0.5) * 0.5, p.z + (Math.random() - 0.5) * 0.6);
          const ang = Math.random() * Math.PI * 2;
          const v = new THREE.Vector3(Math.cos(ang) * (3 + Math.random() * 6), 3 + Math.random() * 6, Math.sin(ang) * (3 + Math.random() * 6));
          if (hitDir) v.addScaledVector(hitDir, 4.5);
          scene.add(deb);
          shrapnel.push({ mesh: deb, vel: v, life: 0.8 + Math.random() * 0.4 });
        }
      },
      setTouchMove: (x, z, run = false) => { fps.touchMoveX = x; fps.touchMoveZ = z; fps.touchRun = run; },
      addTouchLook: (dx, dy) => {
        if (!fps.active || fps.armoryOpen || fps.paused || fps.deathCineTimer > 0) return;
        const k = (fps.ads ? 0.0032 : 0.0055) * fps.mouseSens;
        fps.yaw -= dx * k;
        fps.pitch = Math.max(-1.38, Math.min(1.38, fps.pitch - dy * k));
      },
      setTouchFire: (down) => { fps.mouseDown = fps.touchFire = down; if (down) triggerFire(true); },
      toggleAds: () => { if (fps.armoryOpen || fps.paused || fps.meleeOut) return; fps.ads = !fps.ads; if (sfx) sfx.playAimSfx(fps.ads); updateFPSHud(); },
      getRadarData: () => ({ active: fps.active, pos: fps.pos, yaw: fps.yaw, enemies, worldBots, drops: loot.drops.concat(loot.chests), supplies: supplyDrops }),
      getSector8State: () => sector8State,
      completeRoomMission,
      triggerRelayCore,
      getTargetCount: () => targets.length,
      getEnemyCount: () => getAliveWorldBotCount(),
      getDropCount: () => loot.drops.length
    };
  }

  window.ApexFPS = {
    createFPSSystem
  };
})();
