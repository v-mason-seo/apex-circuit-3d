/* =========================================================================
   STAGE RUN — 스테이지 한 판의 진행
   - 방 전투(문 잠금 → 웨이브 → 개방), 레벨·경험치·치명타, 총기 가방, 보스, 미니맵·전체 지도
   - 맵은 dungeon-map.js 가 만들고, 여기서는 arena() 로 받아 쓴다. 다른 모드에서는 active 가 false 라 아무 일도 하지 않는다.
   - 밸런스 숫자는 아래 STAGE 와 LEVEL 에 모아 두었다.
   ========================================================================= */
(() => {
  'use strict';
  const STAGE = {
    no: 1, name: '점령당한 연구동', bag: 2, // bag: 들고 다닐 수 있는 총 수
    enemies: depth => 6 + Math.round(depth * 1.4), waveSize: 8, hpPerDepth: 0.14,
    dropRate: 0.1, clearGun: 0.45,
    boss: { name: '연구동의 폭군 바알', hp: 23000, scale: 2.05 }
  };
  const LEVEL = { hp: 12, heal: 40, critBase: 0.05, crit: 0.03, critMax: 0.6, multBase: 1.8, mult: 0.06, need: lv => 45 + (lv - 1) * 32 };
  // 적 종류: [역할, 경험치, 처음 나오는 깊이, 비중]. 역할은 fps-system 의 ROLE_STATS 와 맞춘다
  const FOES = { imp: ['assault', 12, 1, 4], marauder: ['assault', 12, 1, 3], skull: ['rusher', 8, 1, 3], psycho: ['rusher', 13, 1, 2], bomber: ['rusher', 12, 2, 1], sniper: ['sniper', 16, 3, 1.2], pinky: ['rusher', 22, 3, 1.2], gazer: ['assault', 20, 3, 1.2], brute: ['heavy', 26, 4, 0.9], mancubus: ['heavy', 28, 4, 0.8] };
  const HEAVY = new Set(['brute', 'mancubus', 'pinky', 'gazer']);
  const ORB = { fan: { color: 0xff5a14, core: 0xffe9a0, speed: 23, r: 0.44, dmg: 13 }, spiral: { color: 0xd040ff, core: 0xffe0ff, speed: 11, r: 0.36, dmg: 9 } };

  function createStageRun(ctx) {
    const { fps, enemies, enemyAI, loot, catalog, worldBots, scene } = ctx, { GRADES, BY_ID, rollGun, gunName, copyGun } = window.ApexWeaponSkills;
    const S = { active: false, over: false, level: 1, xp: 0, bag: [], cur: 0, rooms: [], fight: null, seen: new Set(), trail: [], boss: null, time: 0, panel: false, view: 'map', zone: null, gunsFound: 0, crits: 0 };
    const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)], $ = id => document.getElementById(id), arena = () => ctx.arena();
    const isStage = () => !!(arena() && arena().isStage);

    /* ------------------------------ 레벨 ------------------------------ */
    function applyLevel() { fps.maxHp = (100 + LEVEL.hp * (S.level - 1)) * (fps.hpMul || 1); fps.critChance = Math.min(LEVEL.critMax, LEVEL.critBase + LEVEL.crit * (S.level - 1)); fps.critMult = LEVEL.multBase + LEVEL.mult * (S.level - 1); }
    function gainXp(n) {
      S.xp += n; let ups = 0; while (S.xp >= LEVEL.need(S.level)) { S.xp -= LEVEL.need(S.level); S.level++; ups++; }
      if (ups) {
        applyLevel(); if (fps.hp > 0) fps.hp = Math.min(fps.maxHp, fps.hp + LEVEL.heal * ups);
        const el = $('stage-levelup'); if (el) { el.innerHTML = `<b>LEVEL UP!</b><span>LV.${S.level} · 최대 체력 ${fps.maxHp} · 치명타 ${pct(fps.critChance)}</span>`; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }
        ctx.sound('level'); ctx.feed(`★ 레벨 ${S.level} 달성! 체력 ${LEVEL.heal * ups} 회복 · 최대 체력 +${LEVEL.hp * ups} · 치명타 +${Math.round(LEVEL.crit * 100 * ups)}%`, 'head'); ctx.ring(new THREE.Vector3(fps.pos.x, 0.2, fps.pos.z), 0xffc815, 14);
      }
      syncHud();
    }
    const pct = v => `${Math.round(v * 100)}%`;
    // 치명타 판정. 2차 피해(화상 등)에는 적용하지 않는다
    function rollCrit() { if (!S.active || Math.random() >= fps.critChance) return 1; S.crits++; return fps.critMult; }

    /* ------------------------------ 가방 ------------------------------ */
    const PARTS = { 0: ['suppressor', 'compensator', 'flashhider', 'reddot', 'holo', 'laser', 'extmag', 'quickmag'], 1: null, 2: ['compensator', 'flashhider', 'reddot', 'holo', 'vgrip', 'laser', 'tacstock', 'extmag', 'quickmag'], 3: ['suppressor', 'muzzlebrake', 'acog4x', 'scope8x', 'bipod', 'heavystock', 'extmag', 'quickmag'], 4: ['reddot', 'holo', 'tacstock', 'extmag', 'quickmag'] };
    const NOT_AR = new Set(['scope16x', 'scope8x']), partOf = id => ctx.parts.find(p => p.id === id);
    // 주운 총마다 부착물이 다르게 달려 나온다: 일반 0~1, 희귀 1~2, 전설 2~3개
    function decorate(wId, gun) {
      if (!S.active || gun.parts) return gun; const n = gun.grade + (Math.random() < 0.5 ? 1 : 0), eq = { muzzle: null, optic: null, underbarrel: null, stock: null, mag: null };
      const pool = ctx.parts.filter(p => (PARTS[wId] ? PARTS[wId].includes(p.id) : !NOT_AR.has(p.id)));
      for (let i = 0; i < n; i++) { const free = pool.filter(p => !eq[p.slot]); if (!free.length) break; const p = pick(free); eq[p.slot] = p.id; }
      gun.parts = eq; return gun;
    }
    const partNames = gun => Object.values(gun.parts || {}).filter(Boolean).map(id => partOf(id).name);
    const item = () => S.bag[S.cur];
    function stow() { const it = item(); if (it) it.mag = fps.mags[it.wId]; }
    // 같은 종류 두 자루도 들 수 있게, 총을 바꿀 때마다 그 종류의 상태(스킬·탄창·부착물)를 통째로 갈아 끼운다
    function select(i, silent = false) {
      if (!S.bag[i]) return false; if (i !== S.cur) stow(); S.cur = i; const it = S.bag[i];
      fps.ownedWeapons = new Set(S.bag.map(b => b.wId)); fps.guns[it.wId] = it.gun; fps.equippedAttachments[it.wId] = it.gun.parts; fps.mags[it.wId] = Math.min(it.mag === null ? 999 : it.mag, ctx.magSize(it.wId));
      ctx.equip(it.wId, silent); if (S.panel) drawPanel(); return true;
    }
    function take(wId, gun) {
      const it = { wId, gun: copyGun(decorate(wId, gun)), mag: null }; let old = null; S.gunsFound++; stow();
      if (S.bag.length < STAGE.bag) { S.bag.push(it); select(S.bag.length - 1, true); } else { old = item(); S.bag[S.cur] = it; select(S.cur, true); }
      return old && { wId: old.wId, gun: old.gun };
    }
    const compare = () => (S.bag.length < STAGE.bag ? { free: `${S.bag.length}/${STAGE.bag}` } : { wId: item().wId, gun: item().gun });

    /* ------------------------------ 방 전투 ------------------------------ */
    function planRoom(rm) {
      const st = { state: 'idle', waves: [], total: 0, killed: 0 }; if (rm.kind !== 'combat' && rm.kind !== 'elite') { st.state = 'clear'; return st; }
      const names = Object.keys(FOES).filter(k => FOES[k][2] <= rm.depth), sum = names.reduce((a, k) => a + FOES[k][3], 0), list = []; let heavy = 0; const cap = rm.depth >= 5 ? 3 : 2;
      const n = STAGE.enemies(rm.depth) - (rm.kind === 'elite' ? 2 : 0);
      while (list.length < n) { let r = Math.random() * sum, k = names[0]; for (const q of names) { r -= FOES[q][3]; if (r <= 0) { k = q; break; } } if (HEAVY.has(k)) { if (heavy >= cap) continue; heavy++; } list.push({ kind: k }); }
      list.sort((a, b) => HEAVY.has(a.kind) - HEAVY.has(b.kind)); // 강한 적은 뒤 웨이브로
      const half = Math.min(STAGE.waveSize, Math.ceil(n / 2)); st.waves = [list.slice(0, half), list.slice(half)].filter(w => w.length);
      if (rm.kind === 'elite') st.waves[st.waves.length - 1].push({ kind: 'baron', elite: true });
      st.total = st.waves.reduce((a, w) => a + w.length, 0); return st;
    }
    function spotsIn(rm, n, minPlayer = 9) {
      const pool = rm.free.filter(f => f.door > 3.5 && Math.hypot(f.x - fps.pos.x, f.z - fps.pos.z) > minPlayer), out = [], src = pool.length >= n ? pool : rm.free;
      for (let t = 0; t < 200 && out.length < n; t++) { const f = pick(src); if (t > 120 || out.every(o => Math.hypot(o.x - f.x, o.z - f.z) > 3)) out.push(f); } return out;
    }
    function spawnFoes(rm, list, summoned = false) {
      const spots = spotsIn(rm, list.length); list.forEach((f, i) => {
        const p = spots[i] || rm.free[0], role = f.elite ? 'heavy' : FOES[f.kind][0], base = ctx.roles[role].hp, hp = f.elite ? 900 : Math.round(base * (1 + STAGE.hpPerDepth * (rm.depth - 1)));
        worldBots.push({ id: worldBots.length, x: p.x, y: 0, z: p.z, role, kind: f.kind, roomId: rm.id, hp, maxHp: hp, alive: true, stunTimer: 0, garrisonIdx: -1, boundSlot: null, isHvt: !!f.elite, label: f.elite ? '★ 정예 지옥 남작' : null, summoned });
        ctx.ring(new THREE.Vector3(p.x, 0.15, p.z), f.elite ? 0xffc815 : 0xff3b1f, 7); ctx.boom(new THREE.Vector3(p.x, 1, p.z), 1.6, 0xff4a1a);
      }); ctx.sound('spawn');
    }
    const alive = () => worldBots.reduce((n, b) => n + (b.alive ? 1 : 0), 0);

    function enterRoom(rm) {
      const st = S.rooms[rm.id];
      if (rm.kind === 'boss' && !S.boss) { arena().lockRoom(rm.id, true); ctx.sound('lock'); beginBoss(rm); return; }
      if (st.state !== 'idle') return;
      st.state = 'fight'; S.fight = { rm, st, wave: -1, t: 0.7 }; arena().lockRoom(rm.id, true); ctx.sound('lock');
      ctx.callout(rm.kind === 'elite' ? '⚠ 정예 출현' : '⚠ 문이 잠겼다', rm.name, `적 ${st.total}명을 모두 처치하면 문이 열립니다`, 'warn');
    }
    function stepFight(dt) {
      const F = S.fight; if (!F) return; F.t -= dt; if (F.t > 0) return;
      const left = alive(), more = F.wave + 1 < F.st.waves.length;
      if (more && (F.wave < 0 || left <= 2)) { F.wave++; F.t = 1.0; spawnFoes(F.rm, F.st.waves[F.wave]); if (F.wave > 0) ctx.feed('⚠ 적 증원 출현!', 'head'); return; }
      if (!more && left === 0) clearRoom(F);
    }
    function clearRoom({ rm, st }) {
      st.state = 'clear'; S.fight = null; arena().lockRoom(rm.id, false); arena().markRoom(rm.id); ctx.sound('unlock'); worldBots.length = 0;
      const left = S.rooms.filter(r => r.state !== 'clear').length; placeLabel(); const near = spotsIn(rm, 2, 2.5).sort((a, b) => Math.hypot(a.x - fps.pos.x, a.z - fps.pos.z) - Math.hypot(b.x - fps.pos.x, b.z - fps.pos.z));
      if (near[0]) ctx.supply(near[0].x, near[0].z);
      if (near[1] && rm.kind !== 'elite' && Math.random() < STAGE.clearGun) loot.spawn(new THREE.Vector3(near[1].x, 1, near[1].z), { gun: rollGun(rm.depth >= 4 && Math.random() < 0.5 ? 1 : 0) });
      gainXp(10 + rm.depth * 3); ctx.callout('구역 확보', rm.name, left ? '문이 열렸습니다. 보스가 있는 제어실을 찾으세요' : '모든 구역을 확보했습니다', 'clear');
    }

    /* ------------------------------ 보스 ------------------------------ */
    const B = { waves: [], marks: [] }, flat = (g, c, o) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); m.rotation.x = -Math.PI / 2; scene.add(m); return m; };
    const discGeo = new THREE.CircleGeometry(1, 28), rimGeo = new THREE.RingGeometry(0.9, 1, 36), waveGeo = new THREE.RingGeometry(0.955, 1, 64), laneGeo = new THREE.PlaneGeometry(1, 1);
    const wipe = m => { scene.remove(m); m.material.dispose(); };
    function clearHazards() { B.waves.splice(0).forEach(w => wipe(w.m)); B.marks.splice(0).forEach(k => { wipe(k.disc); wipe(k.rim); }); if (B.lane) { wipe(B.lane); B.lane = null; } }
    function beginBoss(rm) {
      const e = ctx.spawnBoss({ name: STAGE.boss.name, hp: STAGE.boss.hp, scale: STAGE.boss.scale, x: rm.cx, z: rm.cz, roomId: rm.id }); S.boss = e; clearHazards();
      Object.assign(B, { e, rm, phase: 1, cd: 0.6, act: 'intro', t: 0, n: 0, last: '', inv: 2.4, talk: 0 }); e.root.rotation.y = Math.atan2(fps.pos.x - rm.cx, fps.pos.z - rm.cz);
      ctx.callout(`STAGE ${STAGE.no} BOSS`, STAGE.boss.name, '기둥 뒤로 숨고, 바닥의 충격파는 점프로 넘으세요', 'warn'); ctx.sound('roar'); fps.camShake = 0.3; syncHud();
    }
    const begin = a => { B.act = a; B.t = 0; B.n = 0; B.hit = false; if (a !== 'intro') B.last = a; };
    function aimYaw(e, dt, k = 5) { const w = Math.atan2(fps.pos.x - e.pos.x, fps.pos.z - e.pos.z); let d = w - e.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); e.root.rotation.y += d * Math.min(1, dt * k); return w; }
    function shoot(e, yaw, o, y = 2.9) { // 플레이어 높이로 내려오는 탄
      const from = new THREE.Vector3(e.pos.x + Math.sin(yaw) * 1.5, y, e.pos.z + Math.cos(yaw) * 1.5), d = Math.max(4, Math.hypot(fps.pos.x - from.x, fps.pos.z - from.z)); enemyAI.spawnOrb(from, new THREE.Vector3(Math.sin(yaw), (fps.pos.y - 0.3 - y) / d, Math.cos(yaw)).normalize(), o, e.pos.clone());
    }
    function mark(x, z, r, delay, dmg) { const disc = flat(discGeo, 0xff3010, 0.3), rim = flat(rimGeo, 0xffb030, 0.9); [disc, rim].forEach((m, i) => { m.position.set(x, 0.06 + i * 0.01, z); m.scale.setScalar(i ? r : 0.01); }); B.marks.push({ disc, rim, x, z, r, t: 0, delay, dmg }); }
    function wave(x, z, dmg, speed = 15) { const m = flat(waveGeo, 0xff7a1a, 0.95); m.position.set(x, 0.12, z); B.waves.push({ m, x, z, r: 1.5, speed, dmg, hit: false }); }
    const hurt = (n, from) => ctx.hurtPlayer(n, from), distTo = (x, z) => Math.hypot(fps.pos.x - x, fps.pos.z - z);

    function stepHazards(dt) {
      for (let i = B.waves.length - 1; i >= 0; i--) {
        const w = B.waves[i]; w.r += w.speed * dt; w.m.scale.setScalar(w.r); w.m.material.opacity = Math.max(0.15, 0.95 - w.r / 34);
        if (!w.hit && Math.abs(distTo(w.x, w.z) - w.r) < 0.75) { if (fps.pos.y - fps.eyeHeight < 0.55) { w.hit = true; hurt(w.dmg, new THREE.Vector3(w.x, 1, w.z)); } }
        if (w.r > 30) { wipe(w.m); B.waves.splice(i, 1); }
      }
      for (let i = B.marks.length - 1; i >= 0; i--) {
        const k = B.marks[i]; k.t += dt; k.disc.scale.setScalar(Math.max(0.01, k.r * Math.min(1, k.t / k.delay))); if (k.t < k.delay) continue;
        ctx.boom(new THREE.Vector3(k.x, 0.8, k.z), k.r, 0xff5a1a); if (distTo(k.x, k.z) < k.r && fps.pos.y - fps.eyeHeight < 2) hurt(k.dmg, new THREE.Vector3(k.x, 1, k.z)); wipe(k.disc); wipe(k.rim); B.marks.splice(i, 1);
      }
    }
    function nextAct(dist) {
      const pool = ['fan', 'fan']; if (dist < 18) pool.push('slam', 'slam'); if (dist > 7) pool.push('charge', 'charge'); if (B.phase >= 2) pool.push('rain', 'rain'); if (B.phase >= 3) pool.push('spiral', 'spiral');
      const list = pool.filter(a => a !== B.last); return pick(list.length ? list : pool);
    }
    // enemy-ai 의 step 과 같은 모양의 자세 정보를 돌려준다
    function bossStep(e, dt) {
      const out = { speed: 0, aiming: true, attack: 0, charge: false }, dist = distTo(e.pos.x, e.pos.z); if (S.over || !fps.active) return out;
      if (e.fx) { e.fx.frozen = 0; e.fx.stun = 0; } e.stunTimer = 0; e.knockVel.set(0, 0, 0); if (B.inv > 0) B.inv -= dt;
      const hpP = e.hp / e.maxHp, want = hpP < 0.34 ? 3 : (hpP < 0.67 ? 2 : 1);
      if (want > B.phase) {
        B.phase = want; B.inv = 1.6; begin('intro'); if (B.lane) { wipe(B.lane); B.lane = null; } ctx.sound('roar'); fps.camShake = 0.3; wave(e.pos.x, e.pos.z, 14, 13);
        spawnFoes(B.rm, want === 2 ? [{ kind: 'imp' }, { kind: 'skull' }, { kind: 'skull' }] : [{ kind: 'imp' }, { kind: 'imp' }, { kind: 'skull' }, { kind: 'psycho' }], true);
        ctx.callout(`${want}페이즈`, want === 2 ? '바알이 분노합니다' : '바알이 폭주합니다', want === 2 ? '붉은 원에서 벗어나세요' : '마지막 공세입니다', 'warn'); ctx.supply(...(({ x, z }) => [x, z])(pick(B.rm.free)));
      }
      B.t += dt; const fast = 1 + (B.phase - 1) * 0.12, t = B.t * fast, A = arena();
      const go = (dx, dz, sp) => { e.pos.x += dx * sp * dt; e.pos.z += dz * sp * dt; const p = new THREE.Vector3(e.pos.x, 1.72, e.pos.z), hit = A.resolveCircleCollision(p, 1.5, false).hitWall; const r = B.rm; e.pos.x = Math.max(r.x0 + 1.6, Math.min(r.x1 - 1.6, p.x)); e.pos.z = Math.max(r.z0 + 1.6, Math.min(r.z1 - 1.6, p.z)); return hit; };
      switch (B.act) {
        case 'intro': aimYaw(e, dt); out.attack = 0.42; if (B.t > (B.phase === 1 ? 2 : 1.3)) { begin(null); B.cd = 0.5; } break;
        case 'fan': { // 부채꼴 화염탄
          const yaw = aimYaw(e, dt, 6), n = B.phase, k = t - 0.55; out.attack = k < 0 ? t / 0.55 * 0.44 : 0.5 + (k % 0.45) * 0.9;
          if (k > B.n * 0.45 && B.n < n) { const m = 4 + B.phase; for (let i = 0; i < m; i++) shoot(e, yaw + (i - (m - 1) / 2) * 0.17 + (B.n % 2 ? 0.085 : 0), ORB.fan); B.n++; ctx.sound('orb', dist); } if (k > n * 0.45 + 0.3) begin(null); break;
        }
        case 'slam': aimYaw(e, dt, 3); out.attack = t < 0.95 ? t / 0.95 * 0.44 : Math.min(1, 0.5 + (t - 0.95)); // 충격파: 점프로 피한다
          if (B.n === 0) { B.n = 1; mark(e.pos.x, e.pos.z, 4.6, 0.95 / fast, 22); } if (t > 0.95 && B.n === 1) { B.n = 2; wave(e.pos.x, e.pos.z, 16); fps.camShake = Math.min(0.3, fps.camShake + 0.2); } if (B.phase >= 2 && t > 1.45 && B.n === 2) { B.n = 3; wave(e.pos.x, e.pos.z, 16); } if (t > 1.8) begin(null); break;
        case 'charge': // 돌진: 바닥에 길을 먼저 보여 준다
          if (t < 0.8) { const y = aimYaw(e, dt, t < 0.55 ? 8 : 0); if (!B.lane) B.lane = flat(laneGeo, 0xff3010, 0.35); const yaw = t < 0.55 ? y : e.root.rotation.y; B.lane.scale.set(3, 20, 1); B.lane.rotation.set(-Math.PI / 2, 0, yaw); B.lane.position.set(e.pos.x + Math.sin(e.root.rotation.y) * 10, 0.07, e.pos.z + Math.cos(e.root.rotation.y) * 10); B.lane.rotation.z = e.root.rotation.y; out.attack = 0.4; B.dx = Math.sin(e.root.rotation.y); B.dz = Math.cos(e.root.rotation.y); break; }
          if (B.lane) { wipe(B.lane); B.lane = null; ctx.sound('charge', dist); }
          if (t < 1.85 && !B.stop) { out.charge = true; out.speed = 20; const hit = go(B.dx, B.dz, 20 * fast); if (!B.hit && dist < 2.7 && fps.pos.y - fps.eyeHeight < 3) { B.hit = true; hurt(24, e.pos); } if (hit && t > 0.95) { B.stop = true; B.t = 1.85 / fast; fps.camShake = Math.min(0.3, fps.camShake + 0.2); } break; }
          if (t > 2.75) { B.stop = false; begin(null); } break; // 멈춘 뒤 잠깐이 반격 기회
        case 'rain': aimYaw(e, dt); out.attack = 0.42; if (B.n === 0 || (B.n < B.phase && t > B.n * 0.9)) { B.n++; mark(fps.pos.x, fps.pos.z, 3, 1.15, 18); for (let i = 0; i < 3 + B.phase; i++) { const f = pick(B.rm.free); mark(f.x, f.z, 3, 1.15 + i * 0.08, 18); } } if (t > B.phase * 0.9 + 0.5) begin(null); break;
        case 'spiral': e.root.rotation.y += dt * 2.6; out.attack = 0.5; if (t > 0.5 && t - 0.5 > B.n * 0.13 && B.n < 20) { B.n++; for (let i = 0; i < 3; i++) shoot(e, e.root.rotation.y + i * 2.094, ORB.spiral, 1.5); if (B.n % 3 === 0) ctx.sound('orb', dist); } if (t > 3.4) begin(null); break;
        case 'melee': aimYaw(e, dt, 7); out.attack = Math.min(1, t / 0.9); if (t > 0.45 && !B.hit) { B.hit = true; ctx.sound('slash', dist); if (dist < 4.6 && fps.pos.y - fps.eyeHeight < 2.6) hurt(18, e.pos); } if (t > 0.95) begin(null); break;
        default: { // 다음 공격까지 다가온다
          const yaw = aimYaw(e, dt); B.cd -= dt; if (dist > 5) { go(Math.sin(yaw), Math.cos(yaw), 4.6 * fast); out.speed = 4.6 * fast; }
          if (dist < 3.8 && B.cd < 0.6) { begin('melee'); B.cd = 0.8; } else if (B.cd <= 0) { B.stop = false; begin(nextAct(dist)); B.cd = rnd(0.7, 1.2) / fast; }
        }
      }
      return out;
    }
    function bossDown() {
      S.over = true; clearHazards(); enemyAI.clear(); fps.dashInvuln = 9; gainXp(150); ctx.sound('roar'); ctx.callout('보스 처치', `${STAGE.boss.name} 격파!`, '연구동을 되찾았습니다', 'clear');
      enemies.forEach(e => { if (e.alive && !e.isBoss) ctx.killEnemy(e); }); const p = S.boss.pos.clone(); [0, 260, 520, 800].forEach(ms => setTimeout(() => { if (S.active) ctx.boom(new THREE.Vector3(p.x + rnd(-2, 2), 1 + Math.random() * 3, p.z + rnd(-2, 2)), 4, 0xff7a1a); }, ms));
      const run = S.runId; setTimeout(() => { if (S.active && S.runId === run) ctx.win(); }, 1900); syncHud();
    }

    /* ------------------------------ 처치·시작·진행 ------------------------------ */
    function onKill(bot) {
      if (!S.active) return; if (bot.isBoss) { S.rooms[S.boss.roomId].state = 'clear'; bossDown(); return; }
      if (S.fight) S.fight.st.killed++; if (S.over) return;
      const base = bot.isHvt ? 70 : (FOES[bot.kind] ? FOES[bot.kind][1] : 12); gainXp(bot.wasSummoned ? Math.round(base / 2) : base);
    }
    let runs = 0;
    function start() {
      const A = arena(); Object.assign(S, { active: true, over: false, runId: ++runs, level: 1, xp: 0, bag: [], cur: 0, fight: null, seen: new Set(), trail: [], boss: null, panel: false, zone: null, gunsFound: 0, crits: 0, left: new Set(), rooms: A.getRooms().map(planRoom) }); clearHazards();
      applyLevel(); fps.hp = fps.maxHp; const g = { grade: 0, skills: [pick(['ricochet', 'explosive', 'fire', 'shock'])], parts: { muzzle: null, optic: null, underbarrel: null, stock: null, mag: null } }; S.bag = [{ wId: 0, gun: g, mag: null }]; select(0, true);
      document.body.classList.add('stage-mode'); label(true); see(A.getRooms()[0]); syncHud();
      setTimeout(() => { if (S.active && !S.fight) ctx.callout(`STAGE ${STAGE.no}`, STAGE.name, '방을 돌파해 보스를 찾아 처치하세요', ''); }, 1500);
    }
    function stop() { if (!S.active && !document.body.classList.contains('stage-mode')) return; S.active = false; clearHazards(); closePanel(); fps.critChance = 0; document.body.classList.remove('stage-mode'); label(false); }
    function label(on) { [['btn-open-armory', '가방 [B]', '상점 [B]'], ['btn-pause-armory', '가방 [B]', '무기고 상점 [B]'], ['mfps-shop', '가방', '상점'], ['pause-key-b', '가방 · 캐릭터 (지도는 M)', '전술 무기고 상점']].forEach(([id, a, b]) => { const e = $(id); if (e) e.textContent = on ? a : b; }); }
    const see = z => { if (z) { S.seen.add(z.id); if (!z.isHall && S.rooms[z.id].state === 'clear') arena().markRoom(z.id); } };
    function placeChests() { // 시작 방 상자 하나, 보물방마다 하나
      arena().getRooms().forEach(rm => {
        if (rm.kind !== 'start' && rm.kind !== 'treasure') { if (rm.kind === 'rest') spotsIn(rm, 3, 0).forEach(f => ctx.supply(f.x, f.z)); return; }
        const d = rm.doors[0], want = rm.kind === 'start' ? { x: rm.cx + (d.x - rm.cx) * .42 + (d.alongX ? 0 : 4.4), z: rm.cz + (d.z - rm.cz) * .42 + (d.alongX ? 4.4 : 0) } : { x: rm.cx, z: rm.cz }, near = (f, q) => Math.hypot(f.x - q.x, f.z - q.z);
        const f = rm.free.filter(q => !rm.props.some(p => q.x > p.x0 - 1.5 && q.x < p.x1 + 1.5 && q.z > p.z0 - 1.5 && q.z < p.z1 + 1.5) && !rm.loose.some(o => near(q, o) < 1.8)).sort((a, b) => near(a, want) - near(b, want))[0] || rm.free[0];
        loot.addChest(f.x, f.z, rm.kind === 'start' ? Math.atan2(rm.cx - f.x, rm.cz - f.z) : Math.atan2(d.x - f.x, d.z - f.z));
      });
    }
    function update(dt, rawDt) {
      if (!S.active || !isStage()) return; const A = arena(); A.focus(fps.pos, rawDt); if (S.over) return;
      const z = A.getZoneAt(fps.pos.x, fps.pos.z); if (z && !S.seen.has(z.id)) { see(z); if (!z.isHall && z.kind !== 'combat' && z.kind !== 'elite' && z.kind !== 'boss') ctx.callout('발견', z.name, z.kind === 'treasure' ? '총기 상자가 있습니다' : (z.kind === 'rest' ? '회복 보급품이 있습니다' : ''), 'clear'); }
      if (z !== S.zone) { // 방 이름을 늘 보여 주고, 지나온 방에 돌아오면 알려 준다
        const back = z && !z.isHall && S.zone && S.left && S.left.has(z.id); if (S.zone && !S.zone.isHall) (S.left = S.left || new Set()).add(S.zone.id); S.zone = z;
        if (back) ctx.callout('✔ 지나온 방', z.name, S.rooms[z.id].state === 'clear' ? '이미 확보했습니다' : '', 'clear'); placeLabel();
      }
      const last = S.trail[S.trail.length - 1]; if (!last || Math.hypot(last[0] - fps.pos.x, last[1] - fps.pos.z) > 1.4) { S.trail.push([fps.pos.x, fps.pos.z]); if (S.trail.length > 1500) S.trail.splice(0, 300); }
      // 문이 닫혀도 끼지 않을 만큼 안으로 들어왔을 때 전투를 시작한다
      if (z && !z.isHall && !S.fight && !S.boss && fps.pos.x > z.x0 + 2.4 && fps.pos.x < z.x1 - 2.4 && fps.pos.z > z.z0 + 2.4 && fps.pos.z < z.z1 - 2.4) enterRoom(z);
      stepFight(dt); stepHazards(dt); objective();
    }
    function placeLabel() { const e = $('stage-map-hint'), z = S.zone; if (e && z) { const done = !z.isHall && S.rooms[z.id].state === 'clear'; e.innerHTML = `<b class="${done ? 'done' : ''}">${done ? '✔ ' : ''}${z.name}</b> 지도 [M]`; } }
    function objective() {
      const t = $('fps-obj-title'), f = $('fps-obj-fill'); if (!t || !f) return; let txt, p;
      if (S.boss) { txt = `보스를 처치하세요 · ${B.phase}페이즈`; p = 100 * (1 - S.boss.hp / S.boss.maxHp); }
      else if (S.fight) { txt = `적 처치 ${S.fight.st.killed}/${S.fight.st.total} · 웨이브 ${Math.max(1, S.fight.wave + 1)}/${S.fight.st.waves.length}`; p = 100 * S.fight.st.killed / S.fight.st.total; }
      else { const all = arena().getRooms(), n = all.filter(r => S.seen.has(r.id)).length; txt = `붉은 문 너머의 보스를 찾으세요 · 탐색한 방 ${n}/${all.length}`; p = 100 * n / all.length; }
      if (t.textContent !== txt) t.textContent = txt; f.style.width = `${Math.max(0, Math.min(100, p)).toFixed(1)}%`;
      const bw = $('stage-boss'); if (bw && S.boss) { $('stage-boss-fill').style.width = `${Math.max(0, S.boss.hp / S.boss.maxHp * 100).toFixed(1)}%`; bw.classList.toggle('inv', B.inv > 0); }
    }
    function syncHud() {
      if (!S.active) return; const need = LEVEL.need(S.level), a = $('stage-lv'), b = $('stage-xp-fill'), c = $('stage-crit'), bw = $('stage-boss');
      if (a) a.textContent = `LV.${S.level}`; if (b) b.style.width = `${Math.min(100, S.xp / need * 100).toFixed(1)}%`; if (c) c.textContent = `EXP ${S.xp}/${need} · 치명타 ${pct(fps.critChance)}`;
      if (bw) { bw.classList.toggle('show', !!S.boss && !S.over); $('stage-boss-name').textContent = STAGE.boss.name; } if (S.panel) drawPanel();
    }

    /* ------------------------------ 지도 ------------------------------ */
    const HALL_FILL = '#3d3f44', fillOf = r => window.ApexDungeon.THEMES[r.theme].color; // 방 벽과 같은 색으로 칠해, 지도와 실제 방을 색으로 맞춰 볼 수 있게 한다
    // 가 본 방과 복도만 그린다. 나머지는 검은 바탕 그대로 남는다
    function drawMap(g, W, H, { cx, cz, scale, full }) {
      const X = x => W / 2 + (x - cx) * scale, Z = z => H / 2 + (z - cz) * scale, A = arena(), seen = z => S.seen.has(z.id), lw = full ? 4 : 3; g.save(); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); if (!A || !A.isStage) { g.restore(); return; }
      const rect = z => [X(z.x0), Z(z.z0), (z.x1 - z.x0) * scale, (z.z1 - z.z0) * scale];
      A.getHalls().filter(seen).forEach(h => { g.fillStyle = HALL_FILL; g.fillRect(...rect(h)); g.strokeStyle = '#b9b2a2'; g.lineWidth = lw * .7; g.beginPath(); if (h.alongX) { g.moveTo(X(h.x0), Z(h.z0)); g.lineTo(X(h.x1), Z(h.z0)); g.moveTo(X(h.x0), Z(h.z1)); g.lineTo(X(h.x1), Z(h.z1)); } else { g.moveTo(X(h.x0), Z(h.z0)); g.lineTo(X(h.x0), Z(h.z1)); g.moveTo(X(h.x1), Z(h.z0)); g.lineTo(X(h.x1), Z(h.z1)); } g.stroke(); });
      A.getRooms().filter(seen).forEach(r => { g.fillStyle = fillOf(r); g.fillRect(...rect(r)); g.fillStyle = 'rgba(0,0,0,.34)'; r.props.forEach(p => g.fillRect(X(p.x0), Z(p.z0), Math.max(1.5, p.w * scale), Math.max(1.5, p.d * scale))); g.strokeStyle = '#f3e6c8'; g.lineWidth = lw; g.strokeRect(...rect(r)); });
      A.getRooms().filter(r => seen(r) && S.rooms[r.id].state === 'clear').forEach(r => { const q = full ? 15 : 9, x = X(r.cx), y = Z(r.cz); g.lineCap = g.lineJoin = 'round'; [['#0d0b0a', q * .75], ['#4ade80', q * .4]].forEach(([c, w]) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x - q, y); g.lineTo(x - q * .25, y + q * .75); g.lineTo(x + q, y - q * .75); g.stroke(); }); g.lineCap = 'butt'; g.lineJoin = 'miter'; });
      if (S.trail.length > 1) { g.strokeStyle = 'rgba(255,200,21,.6)'; g.lineWidth = full ? 3 : 2; g.setLineDash(full ? [7, 6] : [4, 4]); g.beginPath(); S.trail.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)))); g.lineTo(X(fps.pos.x), Z(fps.pos.z)); g.stroke(); g.setLineDash([]); }
      A.getDoors().forEach(o => { const rm = A.getRooms()[o.roomId]; if (!seen(rm) && !S.seen.has(o.hallId)) return; g.strokeStyle = o.locked ? '#ff3b1f' : (o.boss ? '#ff3b1f' : (o.prize ? '#ffc815' : (o.elite ? '#c04dff' : '#38e8c0'))); g.lineWidth = lw * 1.5; g.beginPath(); if (o.alongX) { g.moveTo(X(o.x), Z(o.z - 2.1)); g.lineTo(X(o.x), Z(o.z + 2.1)); } else { g.moveTo(X(o.x - 2.1), Z(o.z)); g.lineTo(X(o.x + 2.1), Z(o.z)); } g.stroke(); });
      const zoneSeen = p => { const z = A.getZoneAt(p.x, p.z); return z && seen(z); }, k = full ? 1.5 : 1;
      ctx.supplies().forEach(s => { if (s.active && zoneSeen(s.pos)) { g.fillStyle = '#4ade80'; const x = X(s.pos.x), y = Z(s.pos.z); g.fillRect(x - 1.5 * k, y - 4 * k, 3 * k, 8 * k); g.fillRect(x - 4 * k, y - 1.5 * k, 8 * k, 3 * k); } });
      loot.chests.forEach(c => { if (!c.opened && zoneSeen(c.pos)) { g.fillStyle = '#ffc815'; g.strokeStyle = '#0d0b0a'; g.lineWidth = 1.5; g.fillRect(X(c.pos.x) - 5 * k, Z(c.pos.z) - 3.5 * k, 10 * k, 7 * k); g.strokeRect(X(c.pos.x) - 5 * k, Z(c.pos.z) - 3.5 * k, 10 * k, 7 * k); } });
      loot.drops.forEach(d => { if (!zoneSeen(d.pos)) return; g.fillStyle = GRADES[d.gun.grade].css; g.save(); g.translate(X(d.pos.x), Z(d.pos.z)); g.rotate(Math.PI / 4); g.fillRect(-3.2 * k, -3.2 * k, 6.4 * k, 6.4 * k); g.restore(); });
      enemies.forEach(e => { if (!e.alive || !zoneSeen(e.pos)) return; g.fillStyle = e.isBoss ? '#ff3b1f' : (e.isHvt ? '#ffc815' : '#ff5a4a'); g.strokeStyle = '#0d0b0a'; g.lineWidth = 1.5; g.beginPath(); g.arc(X(e.pos.x), Z(e.pos.z), (e.isBoss ? 7 : 3.4) * k, 0, 7); g.fill(); g.stroke(); });
      if (full) { g.font = "20px 'Black Han Sans','Bangers',sans-serif"; g.textAlign = 'center'; g.lineJoin = 'round'; A.getRooms().filter(seen).forEach(r => { g.lineWidth = 5; g.strokeStyle = '#0d0b0a'; g.fillStyle = S.rooms[r.id].state === 'clear' ? '#f3e6c8' : '#ff9a7a'; g.strokeText(r.name, X(r.cx), Z(r.z0) + 24); g.fillText(r.name, X(r.cx), Z(r.z0) + 24); }); }
      g.translate(X(fps.pos.x), Z(fps.pos.z)); g.rotate(-fps.yaw); g.fillStyle = 'rgba(76,201,255,.25)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 26 * k, -Math.PI / 2 - .55, -Math.PI / 2 + .55); g.fill(); g.fillStyle = '#4cc9ff'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -9 * k); g.lineTo(6.5 * k, 7 * k); g.lineTo(0, 3.6 * k); g.lineTo(-6.5 * k, 7 * k); g.closePath(); g.fill(); g.stroke(); g.restore();
    }
    const drawMini = (g, W, H) => drawMap(g, W, H, { cx: fps.pos.x, cz: fps.pos.z, scale: W / 74, full: false });

    /* ------------------------------ 지도·가방 창 ------------------------------ */
    function gunHtml(it, i) {
      if (!it) return `<div class="sp-gun empty"><i>${i + 1}</i><h4>빈 칸</h4><p>바닥에 떨어진 총을 <kbd>E</kbd> 로 주우세요</p></div>`;
      const G = GRADES[it.gun.grade], w = catalog[it.wId], parts = partNames(it.gun);
      return `<button type="button" class="sp-gun${i === S.cur && !fps.meleeOut ? ' on' : ''}" data-slot="${i}" style="--gc:${G.css}"><i>${i + 1}</i><h4>${gunName(it.gun, w.name)}</h4><p>${G.name} · ${w.catLabel} · 피해 ${Math.round(w.damage * G.dmg)}${w.pellets > 1 ? `×${w.pellets}` : ''}</p><ul>${it.gun.skills.map(s => `<li>${BY_ID[s].icon} <b>${BY_ID[s].name}</b> ${BY_ID[s].desc}</li>`).join('')}${parts.length ? `<li>🔧 ${parts.join(', ')}</li>` : ''}</ul></button>`;
    }
    function drawPanel() {
      if (!S.panel) return; if (S.view === 'bag') { drawBag(); return; } const cv = $('stage-map-canvas'), r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.max(200, Math.round(r.width * dpr)); cv.height = Math.max(200, Math.round(r.height * dpr));
      const A = arena(), zs = A.getRooms().concat(A.getHalls()).filter(z => S.seen.has(z.id)), x0 = Math.min(...zs.map(z => z.x0)), x1 = Math.max(...zs.map(z => z.x1)), z0 = Math.min(...zs.map(z => z.z0)), z1 = Math.max(...zs.map(z => z.z1)); // 가 본 범위에만 맞춰, 남은 크기를 짐작하지 못하게 한다
      drawMap(cv.getContext('2d'), cv.width, cv.height, { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, scale: Math.min(7 * dpr, cv.width / (x1 - x0 + 14), (cv.height - 90 * dpr) / (z1 - z0 + 6)), full: true });
    }
    function drawBag() {
      $('sp-stats').innerHTML = [['레벨', `LV.${S.level}`], ['경험치', `${S.xp} / ${LEVEL.need(S.level)}`], ['체력', `${Math.ceil(fps.hp)} / ${fps.maxHp}`], ['치명타 확률', pct(fps.critChance)], ['치명타 피해', `×${fps.critMult.toFixed(2)}`], ['처치', `${fps.kills}`]].map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('');
      stow(); $('sp-bag-title').textContent = `가방 ${S.bag.length}/${STAGE.bag}`; $('sp-bag').innerHTML = Array.from({ length: STAGE.bag }, (_, i) => gunHtml(S.bag[i], i)).join('') + `<button type="button" class="sp-gun${fps.meleeOut ? ' on' : ''}" data-slot="${STAGE.bag}" style="--gc:#fff"><i>${STAGE.bag + 1}</i><h4>전술 나이프</h4><p>근접 무기 · 피해 125</p><ul><li>🔪 가까운 적을 한꺼번에 벱니다. 가방 칸을 차지하지 않습니다</li></ul></button>`;
    }
    function openPanel(view = 'map') { if (!S.active || S.over || !fps.active || fps.deathCineTimer > 0) return; S.panel = true; S.view = view; const e = $('stage-panel'); e.classList.add('open'); e.dataset.view = view; e.querySelectorAll('[data-view-btn]').forEach(b => b.classList.toggle('on', b.dataset.viewBtn === view)); drawPanel(); }
    function closePanel() { S.panel = false; const e = $('stage-panel'); if (e) e.classList.remove('open'); }
    const bagEl = $('sp-bag'); if (bagEl) bagEl.addEventListener('click', ev => { const b = ev.target.closest('[data-slot]'); if (!b) return; const i = Number(b.dataset.slot); if (i === STAGE.bag) { ctx.drawKnife(); drawPanel(); } else select(i); });
    document.querySelectorAll('#stage-panel [data-view-btn]').forEach(b => b.addEventListener('click', () => openPanel(b.dataset.viewBtn)));
    window.addEventListener('resize', () => { if (S.panel) drawPanel(); });

    const metrics = () => ({ isStage: S.active, stageNo: STAGE.no, stageName: STAGE.name, bossName: STAGE.boss.name, level: S.level, guns: S.gunsFound, crits: S.crits, clearedRooms: S.active ? arena().getRooms().filter(r => S.seen.has(r.id)).length : 0, totalRooms: S.active ? arena().getRooms().length : 0, bossSeen: !!S.boss });
    return { S, STAGE, LEVEL, B, get active() { return S.active; }, start, stop, update, onKill, rollCrit, bossStep, bossGuard: () => S.over || B.inv > 0, decorate, partNames, take, select, compare, placeChests, drawMini, openPanel, closePanel, syncHud, metrics, foesLeft: alive };
  }
  window.ApexStageRun = { createStageRun, STAGE, LEVEL };
})();
