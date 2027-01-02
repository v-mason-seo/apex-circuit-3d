/* =========================================================================
   STAGE RUN — 스테이지 한 판의 진행
   - 방 전투(문 잠금 → 웨이브 → 개방), 레벨·경험치·치명타, 총기 가방, 보스, 미니맵·전체 지도
   - 맵은 dungeon-map.js 가 만들고, 여기서는 arena() 로 받아 쓴다. 다른 모드에서는 active 가 false 라 아무 일도 하지 않는다.
   - 열쇠·잠긴 문·강화 아이템은 stage-items.js 가 맡는다. 열쇠방은 들어갈 때가 아니라 열쇠를 집을 때 전투가 시작된다.
   - 방과 문이 없는 야외 스테이지(map.kind: 'trail')에서는 방 전투 대신 trail-run.js 가 진행을 맡는다.
   - 스테이지마다 다른 값(맵·적·보스)은 stages/stage-NN.js 에, 모든 스테이지에 공통인 성장 수치는 아래 LEVEL 에 있다.
   ========================================================================= */
(() => {
  'use strict';
  const LEVEL = { hp: 12, heal: 40, critBase: 0.05, crit: 0.03, critMax: 0.6, multBase: 1.8, mult: 0.06, need: lv => 45 + (lv - 1) * 32 };
  // 적 종류: [역할, 경험치]. 역할은 fps-system 의 ROLE_STATS 와 맞춘다. 언제 얼마나 나올지는 스테이지 파일이 정한다
  const FOES = { imp: ['assault', 12], marauder: ['assault', 12], skull: ['rusher', 8], psycho: ['rusher', 13], bomber: ['rusher', 12], sniper: ['sniper', 16], pinky: ['rusher', 22], gazer: ['assault', 20], brute: ['heavy', 26], mancubus: ['heavy', 28],
    ripper: ['rusher', 7], ghoul: ['assault', 12], mite: ['rusher', 9], spitter: ['assault', 14], wasp: ['assault', 13], burrower: ['assault', 20], brood: ['heavy', 28], storm: ['heavy', 34], hulk: ['heavy', 40],
    raptor: ['rusher', 10], bloom: ['assault', 15], scorp: ['assault', 18], golem: ['heavy', 40] };
  const HEAVY = new Set(['brute', 'mancubus', 'pinky', 'gazer', 'burrower', 'brood', 'storm']);

  function createStageRun(ctx) {
    const { fps, enemies, enemyAI, loot, catalog, worldBots, scene } = ctx, { GRADES, BY_ID, rollGun, gunName, copyGun } = window.ApexWeaponSkills;
    let STAGE = window.ApexStages.current();
    const S = { active: false, over: false, level: 1, xp: 0, bag: [], cur: 0, rooms: [], fight: null, seen: new Set(), trail: [], boss: null, time: 0, panel: false, view: 'map', zone: null, gunsFound: 0, crits: 0 };
    const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)], $ = id => document.getElementById(id), arena = () => ctx.arena();
    const isStage = () => !!(arena() && arena().isStage);

    /* ------------------------------ 레벨 ------------------------------ */
    function applyLevel() { fps.maxHp = (100 + LEVEL.hp * (S.level - 1)) * (fps.hpMul || 1); fps.critChance = Math.min(LEVEL.critMax, LEVEL.critBase + LEVEL.crit * (S.level - 1)); fps.critMult = LEVEL.multBase + LEVEL.mult * (S.level - 1); }
    // 스테이지가 정한 버티는 힘 (stages/stage-NN.js 의 guard). 정하지 않았으면 기본값
    const guard = () => (S.active && STAGE.guard) || {}, levelHeal = () => guard().levelHeal || LEVEL.heal;
    const hurtMul = () => { const g = guard(), rm = S.boss ? arena().getRooms()[S.boss.roomId] : S.fight ? S.fight.rm : S.zone; return (g.hurt || 1) + (g.hurtPerDepth || 0) * Math.max(0, ((rm && rm.depth) || 1) - 1); };
    const regenMul = () => { const k = guard().fightRegen; return k !== undefined && (S.fight || (S.boss && !S.over)) ? k : 1; };
    function gainXp(n) {
      S.xp += n; let ups = 0; while (S.xp >= LEVEL.need(S.level)) { S.xp -= LEVEL.need(S.level); S.level++; ups++; }
      if (ups) {
        applyLevel(); if (fps.hp > 0) fps.hp = Math.max(fps.hp, Math.min(fps.maxHp, fps.hp + levelHeal() * ups));
        const el = $('stage-levelup'); if (el) { el.innerHTML = `<b>LEVEL UP!</b><span>LV.${S.level} · 최대 체력 ${fps.maxHp} · 치명타 ${pct(fps.critChance)}</span>`; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }
        ctx.sound('level'); ctx.feed(`★ 레벨 ${S.level} 달성! 체력 ${levelHeal() * ups} 회복 · 최대 체력 +${LEVEL.hp * ups} · 치명타 +${Math.round(LEVEL.crit * 100 * ups)}%`, 'head'); ctx.ring(new THREE.Vector3(fps.pos.x, 0.2, fps.pos.z), 0xffc815, 14);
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
      const own = PARTS[wId] || (catalog[wId].build ? catalog[wId].parts || [] : null), pool = ctx.parts.filter(p => (own ? own.includes(p.id) : !NOT_AR.has(p.id)));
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
    // 가방 순서 바꾸기. 손에 든 총은 그대로 두고 칸 번호만 바뀌며, 숫자 키·휠·화면 아래 총 목록이 모두 이 순서를 따른다
    function move(from, to) {
      to = Math.max(0, Math.min(S.bag.length - 1, to)); if (!S.bag[from] || from === to) return false;
      const held = item(); S.bag.splice(to, 0, S.bag.splice(from, 1)[0]); S.cur = S.bag.indexOf(held); ctx.refresh(); return true;
    }
    const compare = () => (S.bag.length < STAGE.bag ? { free: `${S.bag.length}/${STAGE.bag}` } : { wId: item().wId, gun: item().gun });

    /* ------------------------------ 방 전투 ------------------------------ */
    function planRoom(rm) {
      const st = { state: 'idle', waves: [], total: 0, killed: 0 }; if (rm.kind !== 'combat' && rm.kind !== 'elite' && rm.kind !== 'key') { st.state = 'clear'; return st; }
      const F = STAGE.foes, names = Object.keys(F.pool).filter(k => F.pool[k].from <= rm.depth && !(F.pool[k].to < rm.depth)), sum = names.reduce((a, k) => a + F.pool[k].weight, 0), list = []; let heavy = 0; const cap = rm.depth >= 5 ? 3 : 2;
      const n = F.base + Math.round(rm.depth * F.perDepth) - (rm.kind === 'elite' ? 2 : 0);
      while (list.length < n) { let r = Math.random() * sum, k = names[0]; for (const q of names) { r -= F.pool[q].weight; if (r <= 0) { k = q; break; } } if (HEAVY.has(k)) { if (heavy >= cap && names.some(q => !HEAVY.has(q))) continue; heavy++; } list.push({ kind: k }); }
      list.sort((a, b) => HEAVY.has(a.kind) - HEAVY.has(b.kind)); // 강한 적은 뒤 웨이브로
      const half = Math.min(F.waveSize, Math.ceil(n / 2)); st.waves = [list.slice(0, half), list.slice(half)].filter(w => w.length);
      if (rm.kind === 'elite') st.waves[st.waves.length - 1].push({ kind: F.elite.kind, elite: true });
      st.total = st.waves.reduce((a, w) => a + w.length, 0); return st;
    }
    function spotsIn(rm, n, minPlayer = 9) {
      const pool = rm.free.filter(f => f.door > 3.5 && Math.hypot(f.x - fps.pos.x, f.z - fps.pos.z) > minPlayer), out = [], src = pool.length >= n ? pool : rm.free;
      for (let t = 0; t < 200 && out.length < n; t++) { const f = pick(src); if (t > 120 || out.every(o => Math.hypot(o.x - f.x, o.z - f.z) > 3)) out.push(f); } return out;
    }
    const gunPower = id => (STAGE.loot.gunDamage || {})[id] || 1; // 스테이지가 정한 총의 세기
    function spawnFoes(rm, list, summoned = false, at = null, quiet = false) { // quiet: 처음부터 그 자리에 있던 것처럼 소리 없이 둔다
      const spots = at || spotsIn(rm, list.length); list.forEach((f, i) => {
        const p = spots[i] || rm.free[0], role = f.elite ? 'heavy' : FOES[f.kind][0], base = ctx.roles[role].hp, hp = f.elite ? STAGE.foes.elite.hp : Math.round(base * ((STAGE.foes.hpMul || {})[role] || 1) * (1 + STAGE.foes.hpPerDepth * (rm.depth - 1)));
        worldBots.push({ id: worldBots.length, x: p.x, y: 0, z: p.z, role, kind: f.kind, roomId: rm.id, hp, maxHp: hp, alive: true, stunTimer: 0, garrisonIdx: -1, boundSlot: null, isHvt: !!f.elite, label: f.elite ? STAGE.foes.elite.label : null, summoned, owner: f.owner });
        if (!quiet) ctx.ring(new THREE.Vector3(p.x, 0.15, p.z), f.elite ? 0xffc815 : 0xff3b1f, 7); if (!quiet) ctx.boom(new THREE.Vector3(p.x, 1, p.z), 1.6, 0xff4a1a);
      }); if (!quiet) ctx.sound('spawn');
    }
    // 산란낭처럼 적이 적을 낳을 때. n 이 0 이면 지금 살아 있는 새끼 수만 알려 준다
    function summon(e, kind, n) {
      if (!S.active || S.over) return 99; const owner = e.vBot || e, mine = worldBots.filter(b => b.alive && b.owner === owner).length, rm = arena().getRoomAt(e.pos.x, e.pos.z); if (!n || alive() > 13) return n ? mine : alive() > 13 ? 99 : mine;
      const near = rm.free.slice().sort((a, b) => Math.hypot(a.x - e.pos.x, a.z - e.pos.z) - Math.hypot(b.x - e.pos.x, b.z - e.pos.z)).slice(2, 2 + n * 4).filter((_, i) => i % 4 === 0); spawnFoes(rm, near.map(() => ({ kind, owner })), true, near); return mine + n;
    }
    const alive = () => worldBots.reduce((n, b) => n + (b.alive ? 1 : 0), 0);

    function enterRoom(rm) {
      const st = S.rooms[rm.id];
      if (rm.kind === 'boss' && !S.boss) { arena().lockRoom(rm.id, true); ctx.sound('lock'); beginBoss(rm); return; }
      if (st.state !== 'idle' || rm.kind === 'key') return; startFight(rm, st);
    }
    // 열쇠를 집는 순간 함정이 발동한다
    function onKey(rm, key) { ctx.callout('함정이다!', `${items.KEYS[key].name} 획득`, '문이 잠겼습니다. 몰려오는 적을 모두 처치하세요', 'warn'); window.ApexStory.cue('key'); startFight(rm, S.rooms[rm.id], true); }
    function startFight(rm, st, trap = false) {
      st.state = 'fight'; S.fight = { rm, st, wave: -1, t: 0.7 }; arena().lockRoom(rm.id, true); ctx.sound('lock'); if (trap) return;
      ctx.callout(rm.kind === 'elite' ? '⚠ 정예 출현' : '⚠ 문이 잠겼다', rm.name, `적 ${st.total}명을 모두 처치하면 문이 열립니다`, 'warn'); if (rm.kind === 'elite') window.ApexStory.cue('elite');
    }
    function stepFight(dt) {
      const F = S.fight; if (!F) return; F.t -= dt; if (F.t > 0) return;
      const left = alive(), more = F.wave + 1 < F.st.waves.length;
      if (more && (F.wave < 0 || left <= 2)) { F.wave++; F.t = 1.0; spawnFoes(F.rm, F.st.waves[F.wave]); if (F.wave > 0) ctx.feed('⚠ 적 증원 출현!', 'head'); return; }
      if (!more && left === 0) clearRoom(F);
    }
    function clearRoom({ rm, st }) {
      st.state = 'clear'; S.fight = null; arena().lockRoom(rm.id, false); arena().markRoom(rm.id); ctx.sound('unlock'); worldBots.length = 0;
      reward(rm, '구역 확보', S.rooms.some(r => r.state !== 'clear') ? STAGE.boss.find : '모든 구역을 확보했습니다'); window.ApexStory.cue('clear');
    }
    // 구역을 정리한 보상: 보급품, 총, 경험치
    function reward(rm, head, say) {
      placeLabel(); const near = spotsIn(rm, 2, 2.5).sort((a, b) => Math.hypot(a.x - fps.pos.x, a.z - fps.pos.z) - Math.hypot(b.x - fps.pos.x, b.z - fps.pos.z));
      if (near[0]) ctx.supply(near[0].x, near[0].z);
      if (near[1] && rm.kind !== 'elite' && (rm.kind === 'key' || Math.random() < STAGE.loot.clearGun)) loot.spawn(new THREE.Vector3(near[1].x, 1, near[1].z), { gun: rollGun(rm.depth >= 4 && Math.random() < 0.5 ? 1 : 0) });
      gainXp(10 + rm.depth * 3); ctx.callout(head, rm.name, say, 'clear');
    }

    /* ------------------------------ 보스 (공격과 진행은 boss-fight.js) ------------------------------ */
    const fight = window.ApexBossFight.createBossFight(ctx, { isOver: () => S.over, spawnFoes, foes: () => alive() }), { B, clearHazards, stepHazards } = fight, bossStep = fight.step;
    const items = window.ApexStageItems.createStageItems({ ...ctx, onKey, onLocked: () => window.ApexStory.cue('locked') });
    const trail = window.ApexTrailRun.createTrailRun({ ctx, S, arena, stage: () => STAGE, spawnFoes, spotsIn, reward, beginBoss }), isTrail = () => !!arena().isTrail;
    function beginBoss(rm) {
      S.boss = fight.start(rm, STAGE.boss); ctx.callout(`STAGE ${STAGE.no} BOSS`, STAGE.boss.name, STAGE.boss.hint, 'warn'); syncHud(); window.ApexStory.boss(STAGE.no);
    }
    function warm() { fight.warm(new THREE.Vector3(fps.pos.x, -40, fps.pos.z)); if (window.ApexDemonRig) { window.ApexDemonRig.warm(STAGE.boss.model); window.ApexDemonRig.warm(STAGE.foes.elite.kind); } if (STAGE.foes.rigs) enemyAI.warm(new THREE.Vector3(fps.pos.x, -40, fps.pos.z)); }
    function bossDown() {
      S.over = true; clearHazards(); enemyAI.clear(); fps.dashInvuln = 9; gainXp(150); ctx.sound('roar'); ctx.callout('보스 처치', `${STAGE.boss.name} 격파!`, STAGE.boss.defeat, 'clear');
      enemies.forEach(e => { if (e.alive && !e.isBoss) ctx.killEnemy(e); }); const p = S.boss.pos.clone(); [0, 260, 520, 800].forEach(ms => setTimeout(() => { if (S.active) ctx.boom(new THREE.Vector3(p.x + rnd(-2, 2), 1 + Math.random() * 3, p.z + rnd(-2, 2)), 4, 0xff7a1a); }, ms));
      const run = S.runId; setTimeout(() => { if (S.active && S.runId === run) ctx.win(); }, 1900); syncHud();
    }

    /* ------------------------------ 처치·시작·진행 ------------------------------ */
    function onKill(bot) {
      if (!S.active) return; if (bot.isBoss) { S.rooms[S.boss.roomId].state = 'clear'; bossDown(); return; }
      if (S.fight && !bot.wasSummoned && !isTrail()) S.fight.st.killed++; if (S.over) return;
      const base = bot.isHvt ? 70 : (FOES[bot.kind] ? FOES[bot.kind][1] : 12); gainXp(bot.wasSummoned ? Math.round(base / 2) : base);
    }
    let runs = 0;
    function start() {
      STAGE = window.ApexStages.current(); const A = arena(); Object.assign(S, { active: true, over: false, runId: ++runs, level: 1, xp: 0, bag: [], cur: 0, fight: null, seen: new Set(), trail: [], boss: null, panel: false, zone: null, gunsFound: 0, crits: 0, left: new Set(), rooms: A.getRooms().map(planRoom) }); clearHazards(); items.reset(A.getRooms()); trail.reset();
      applyLevel(); fps.hp = fps.maxHp; const g = { grade: 0, skills: [pick(['ricochet', 'explosive', 'fire', 'shock'])], parts: { muzzle: null, optic: null, underbarrel: null, stock: null, mag: null } }; S.bag = [{ wId: 0, gun: g, mag: null }]; select(0, true);
      document.body.classList.add('stage-mode'); document.body.classList.toggle('trail-mode', isTrail()); label(true); see(A.getRooms()[0]); syncHud();
      setTimeout(() => { if (S.active && !S.fight) ctx.callout(`STAGE ${STAGE.no}`, STAGE.name, STAGE.goal, ''); }, 1500); const run = runs; setTimeout(() => { if (S.active && S.runId === run) window.ApexStory.cue('start'); }, 4500);
    }
    function stop() { if (!S.active && !document.body.classList.contains('stage-mode')) return; S.active = false; clearHazards(); items.clear(); closePanel(); fps.critChance = 0; document.body.classList.remove('stage-mode', 'trail-mode'); label(false); }
    function label(on) { [['btn-open-armory', '가방 [B]', '상점 [B]'], ['btn-pause-armory', '가방 [B]', '무기고 상점 [B]'], ['mfps-shop', '가방', '상점'], ['pause-key-b', '가방 · 캐릭터 (지도는 M)', '전술 무기고 상점']].forEach(([id, a, b]) => { const e = $(id); if (e) e.textContent = window.ApexTouch.on() ? (on ? a : b).replace(/ \[B\]/, '') : on ? a : b; }); }
    const see = z => { if (z) { S.seen.add(z.id); if (!z.isHall && S.rooms[z.id].state === 'clear') arena().markRoom(z.id); } };
    function placeChests() { // 시작 방 상자 하나, 보물방마다 하나
      arena().getRooms().forEach(rm => {
        if (rm.kind !== 'start' && rm.kind !== 'treasure') { if (rm.kind === 'rest') spotsIn(rm, 3, 0).forEach(f => ctx.supply(f.x, f.z)); if (rm.kind !== 'rest' || !isTrail()) return; }
        const d = rm.doors[0], want = rm.kind === 'start' ? { x: rm.cx + (d.x - rm.cx) * .42 + (d.alongX ? 0 : 4.4), z: rm.cz + (d.z - rm.cz) * .42 + (d.alongX ? 4.4 : 0) } : { x: rm.cx, z: rm.cz }, near = (f, q) => Math.hypot(f.x - q.x, f.z - q.z);
        const f = rm.free.filter(q => !rm.props.some(p => q.x > p.x0 - 1.5 && q.x < p.x1 + 1.5 && q.z > p.z0 - 1.5 && q.z < p.z1 + 1.5) && !rm.loose.some(o => near(q, o) < 1.8)).sort((a, b) => near(a, want) - near(b, want))[0] || rm.free[0];
        loot.addChest(f.x, f.z, rm.kind === 'start' ? Math.atan2(rm.cx - f.x, rm.cz - f.z) : Math.atan2(d.x - f.x, d.z - f.z));
      });
    }
    function update(dt, rawDt) {
      if (!S.active || !isStage()) return; const A = arena(); A.focus(fps.pos, rawDt); if (S.over) return;
      const z = A.getZoneAt(fps.pos.x, fps.pos.z); if (isTrail()) { trail.enter(z); see(z); } else if (z && !S.seen.has(z.id)) { see(z); if (!z.isHall && z.kind !== 'combat' && z.kind !== 'elite' && z.kind !== 'boss') ctx.callout('발견', z.name, z.kind === 'key' ? '받침대 위에 열쇠가 있습니다. 너무 조용합니다' : z.kind === 'treasure' ? '총기 상자가 있습니다' : (z.kind === 'rest' ? '회복 보급품이 있습니다' : ''), 'clear'); }
      if (z !== S.zone) { // 방 이름을 늘 보여 주고, 지나온 방에 돌아오면 알려 준다
        const back = z && !z.isHall && S.zone && S.left && S.left.has(z.id); if (S.zone && !S.zone.isHall) (S.left = S.left || new Set()).add(S.zone.id); S.zone = z;
        if (back && !isTrail()) ctx.callout('✔ 지나온 방', z.name, S.rooms[z.id].state === 'clear' ? '이미 확보했습니다' : '', 'clear'); placeLabel();
      }
      const last = S.trail[S.trail.length - 1]; if (!last || Math.hypot(last[0] - fps.pos.x, last[1] - fps.pos.z) > 1.4) { S.trail.push([fps.pos.x, fps.pos.z]); if (S.trail.length > 1500) S.trail.splice(0, 300); }
      // 문이 닫혀도 끼지 않을 만큼 안으로 들어왔을 때 전투를 시작한다
      if (isTrail()) trail.step(dt); else if (z && !z.isHall && !S.fight && !S.boss && fps.pos.x > z.x0 + 2.4 && fps.pos.x < z.x1 - 2.4 && fps.pos.z > z.z0 + 2.4 && fps.pos.z < z.z1 - 2.4) enterRoom(z);
      items.update(dt); if (!isTrail()) stepFight(dt); stepHazards(dt); objective(); buffBar();
    }
    function placeLabel() { const e = $('stage-map-hint'), z = S.zone; if (e && z) { const done = !z.isHall && S.rooms[z.id].state === 'clear'; e.innerHTML = `<b class="${done ? 'done' : ''}">${done ? '✔ ' : ''}${z.name}</b>${window.ApexTouch.key(' 지도 [M]')}`; } }
    function objective() {
      const t = $('fps-obj-title'), f = $('fps-obj-fill'); if (!t || !f) return; let txt, p;
      if (S.boss) { txt = `보스를 처치하세요 · ${B.phase}페이즈`; p = 100 * (1 - S.boss.hp / S.boss.maxHp); }
      else if (isTrail()) [txt, p] = trail.objective();
      else if (S.fight) { txt = `적 처치 ${S.fight.st.killed}/${S.fight.st.total} · 웨이브 ${Math.max(1, S.fight.wave + 1)}/${S.fight.st.waves.length}`; p = 100 * S.fight.st.killed / S.fight.st.total; }
      else if (nextGate()) { const k = nextGate(), K = items.KEYS[k], G = STAGE.map.gates, got = items.S.keys.has(k); txt = got ? `${K.name}로 ${K.name.split(' ')[0]} 문을 여세요` : items.S.hint.has(k) ? `${K.name}를 찾으세요 · 지도에 표시됨` : `${K.name}가 있는 방을 찾으세요`; p = 100 * (G.findIndex(g => g.key === k) + (got ? .5 : 0)) / G.length; }
      else { const all = arena().getRooms(), n = all.filter(r => S.seen.has(r.id)).length; txt = `붉은 문 너머의 보스를 찾으세요 · 탐색한 방 ${n}/${all.length}`; p = 100 * n / all.length; }
      if (t.textContent !== txt) t.textContent = txt; f.style.width = `${Math.max(0, Math.min(100, p)).toFixed(1)}%`;
      const bw = $('stage-boss'); if (bw && S.boss) { $('stage-boss-fill').style.width = `${Math.max(0, S.boss.hp / S.boss.maxHp * 100).toFixed(1)}%`; bw.classList.toggle('inv', B.inv > 0); }
    }
    // 아직 잠긴 문 가운데 맨 앞의 것
    const nextGate = () => { const g = (STAGE.map.gates || []).find(q => arena().getDoors().some(o => o.gate === q.key && o.shut)); return g && g.key; };
    let buffHtml = '';
    function buffBar() {
      const e = $('stage-buffs'); if (!e) return; const keys = (nextGate() ? STAGE.map.gates : []).map(g => `<i class="bk${items.S.keys.has(g.key) ? ' on' : ''}" style="--c:${items.KEYS[g.key].css}" title="${items.KEYS[g.key].name}"></i>`).join('');
      const html = (keys ? `<div class="bks">${keys}</div>` : '') + (STAGE.loot.newSkills ? items.buffs().concat(ctx.buffs()) : []).map(([i, n, t]) => `<span>${i} ${n}${t ? ` <b>${Math.ceil(t)}</b>` : ''}</span>`).join(''); if (html !== buffHtml) e.innerHTML = buffHtml = html;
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
      if (A.isTrail) trail.drawLand(g, X, Z, scale, full, lw); else {
      A.getHalls().filter(seen).forEach(h => { g.fillStyle = HALL_FILL; g.fillRect(...rect(h)); g.strokeStyle = '#b9b2a2'; g.lineWidth = lw * .7; g.beginPath(); if (h.alongX) { g.moveTo(X(h.x0), Z(h.z0)); g.lineTo(X(h.x1), Z(h.z0)); g.moveTo(X(h.x0), Z(h.z1)); g.lineTo(X(h.x1), Z(h.z1)); } else { g.moveTo(X(h.x0), Z(h.z0)); g.lineTo(X(h.x0), Z(h.z1)); g.moveTo(X(h.x1), Z(h.z0)); g.lineTo(X(h.x1), Z(h.z1)); } g.stroke(); });
      A.getRooms().filter(seen).forEach(r => { g.fillStyle = fillOf(r); g.fillRect(...rect(r)); r.props.forEach(p => { g.fillStyle = p.flat ? (p.kind === 'lava' ? '#ff7a1c' : p.kind === 'acid' ? '#8cff24' : '#a01022') : 'rgba(0,0,0,.34)'; g.fillRect(X(p.x0), Z(p.z0), Math.max(1.5, p.w * scale), Math.max(1.5, p.d * scale)); }); g.strokeStyle = '#f3e6c8'; g.lineWidth = lw; g.strokeRect(...rect(r)); }); }
      A.getRooms().filter(r => seen(r) && S.rooms[r.id].state === 'clear').forEach(r => { const q = full ? 10 : 6, x = X(r.x1) - q * 1.7, y = Z(r.z1) - q * 1.6; g.lineCap = g.lineJoin = 'round'; [['#0d0b0a', q * .75], ['#4ade80', q * .4]].forEach(([c, w]) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x - q, y); g.lineTo(x - q * .25, y + q * .75); g.lineTo(x + q, y - q * .75); g.stroke(); }); g.lineCap = 'butt'; g.lineJoin = 'miter'; });
      if (S.trail.length > 1) { g.strokeStyle = 'rgba(255,200,21,.6)'; g.lineWidth = full ? 3 : 2; g.setLineDash(full ? [7, 6] : [4, 4]); g.beginPath(); S.trail.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)))); g.lineTo(X(fps.pos.x), Z(fps.pos.z)); g.stroke(); g.setLineDash([]); }
      A.getDoors().forEach(o => { const rm = A.getRooms()[o.roomId]; if (!seen(rm) && !S.seen.has(o.hallId)) return; g.strokeStyle = o.gate && o.shut ? items.KEYS[o.gate].css : o.locked ? '#ff3b1f' : (o.boss ? '#ff3b1f' : (o.prize ? '#ffc815' : (o.elite ? '#c04dff' : '#38e8c0'))); g.lineWidth = lw * 1.5; g.beginPath(); if (o.alongX) { g.moveTo(X(o.x), Z(o.z - 2.1)); g.lineTo(X(o.x), Z(o.z + 2.1)); } else { g.moveTo(X(o.x - 2.1), Z(o.z)); g.lineTo(X(o.x + 2.1), Z(o.z)); } g.stroke(); });
      const zoneSeen = p => { const z = A.getZoneAt(p.x, p.z); return z && seen(z); }, k = full ? 1.5 : 1;
      ctx.supplies().forEach(s => { if (s.active && zoneSeen(s.pos)) { g.fillStyle = '#4ade80'; const x = X(s.pos.x), y = Z(s.pos.z); g.fillRect(x - 1.5 * k, y - 4 * k, 3 * k, 8 * k); g.fillRect(x - 4 * k, y - 1.5 * k, 8 * k, 3 * k); } });
      loot.chests.forEach(c => { if (!c.opened && zoneSeen(c.pos)) { g.fillStyle = '#ffc815'; g.strokeStyle = '#0d0b0a'; g.lineWidth = 1.5; g.fillRect(X(c.pos.x) - 5 * k, Z(c.pos.z) - 3.5 * k, 10 * k, 7 * k); g.strokeRect(X(c.pos.x) - 5 * k, Z(c.pos.z) - 3.5 * k, 10 * k, 7 * k); } });
      loot.drops.forEach(d => { if (!zoneSeen(d.pos)) return; g.fillStyle = GRADES[d.gun.grade].css; g.save(); g.translate(X(d.pos.x), Z(d.pos.z)); g.rotate(Math.PI / 4); g.fillRect(-3.2 * k, -3.2 * k, 6.4 * k, 6.4 * k); g.restore(); });
      enemies.forEach(e => { if (!e.alive || !zoneSeen(e.pos)) return; g.fillStyle = e.isBoss ? '#ff3b1f' : (e.isHvt ? '#ffc815' : '#ff5a4a'); g.strokeStyle = '#0d0b0a'; g.lineWidth = 1.5; g.beginPath(); g.arc(X(e.pos.x), Z(e.pos.z), (e.isBoss ? 7 : 3.4) * k, 0, 7); g.fill(); g.stroke(); });
      // 열쇠: 본 방에 있거나, 잠긴 문을 만나 위치를 알게 된 것. 작은 지도에서는 가장자리에 붙여 방향을 알린다
      items.list.forEach(it => { const known = it.key ? items.S.hint.has(it.kind) || zoneSeen(it) : zoneSeen(it); if (!known) return; let x = X(it.x), y = Z(it.z), q = full ? 15 : 10; x = Math.max(q + 4, Math.min(W - q - 4, x)); y = Math.max(q + 4, Math.min(H - q - 4, y)); const c = it.key ? items.KEYS[it.kind].css : window.ApexStageItems.KINDS[it.kind].css;
        g.strokeStyle = '#0d0b0a'; g.fillStyle = c; g.lineWidth = 3; if (!it.key) { g.beginPath(); g.arc(x, y, q * .42, 0, 7); g.fill(); g.stroke(); return; }
        g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#0d0b0a'; g.beginPath(); g.arc(x, y - q * .3, q * .32, 0, 7); g.fill(); g.fillRect(x - q * .12, y - q * .2, q * .24, q * .85); g.fillRect(x, y + q * .3, q * .36, q * .2); });
      if (full) { g.font = "20px 'Black Han Sans','Bangers',sans-serif"; g.textAlign = 'center'; g.lineJoin = 'round'; A.getRooms().filter(seen).forEach(r => { g.lineWidth = 5; g.strokeStyle = '#0d0b0a'; g.fillStyle = S.rooms[r.id].state === 'clear' ? '#f3e6c8' : '#ff9a7a'; g.strokeText(r.name, X(r.cx), Z(r.z0) + 24); g.fillText(r.name, X(r.cx), Z(r.z0) + 24); }); }
      drawMe(g, X(fps.pos.x), Z(fps.pos.z), full); g.restore();
    }
    // 현재 위치. 글자는 시야를 가리지 않게 바라보는 반대쪽에 적는다. 방 색이 무엇이든 보이도록 검은 테두리와 퍼지는 흰 고리를 두르고, 다른 표시보다 나중에 그린다
    function drawMe(g, x, y, full) {
      const k = full ? 1.7 : 1.35, t = full ? 0.3 : (performance.now() % 1400) / 1400; g.save(); g.translate(x, y); g.lineJoin = 'round';
      g.beginPath(); g.arc(0, 0, (11 + t * 13) * k, 0, 7); g.globalAlpha = 1 - t; g.lineWidth = 5; g.strokeStyle = '#0d0b0a'; g.stroke(); g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.stroke(); g.globalAlpha = 1;
      g.save(); g.rotate(-fps.yaw); g.fillStyle = 'rgba(255,255,255,.34)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 30 * k, -Math.PI / 2 - .55, -Math.PI / 2 + .55); g.fill();
      g.beginPath(); g.moveTo(0, -14 * k); g.lineTo(7.5 * k, 8 * k); g.lineTo(0, 3 * k); g.lineTo(-7.5 * k, 8 * k); g.closePath(); g.lineWidth = 8; g.strokeStyle = '#0d0b0a'; g.stroke(); g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#1fb4ff'; g.fill(); g.restore();
      if (full) { const y = Math.cos(fps.yaw) > 0 ? 38 : -30; g.font = "17px 'Black Han Sans','Bangers',sans-serif"; g.textAlign = 'center'; g.lineWidth = 5; g.strokeStyle = '#0d0b0a'; g.strokeText('현재 위치', 0, y); g.fillStyle = '#7fd8ff'; g.fillText('현재 위치', 0, y); }
      g.restore();
    }
    const drawMini = (g, W, H) => drawMap(g, W, H, { cx: fps.pos.x, cz: fps.pos.z, scale: W / 74, full: false });

    /* ------------------------------ 지도·가방 창 ------------------------------ */
    function gunHtml(it, i) {
      if (!it) return `<div class="sp-gun empty"><i>${i + 1}</i><h4>빈 칸</h4><p>${window.ApexTouch.on() ? '바닥에 떨어진 총에 다가가 카드를 누르세요' : '바닥에 떨어진 총을 <kbd>E</kbd> 로 주우세요'}</p></div>`;
      const G = GRADES[it.gun.grade], w = catalog[it.wId], parts = partNames(it.gun);
      const arrow = (d, mark, say) => `<button type="button" data-move="${d}" aria-label="${w.name} ${say}"${S.bag[i + d] ? '' : ' disabled'}>${mark}</button>`;
      return `<div class="sp-slot" data-drag="${i}"><button type="button" class="sp-gun${i === S.cur && !fps.meleeOut ? ' on' : ''}" data-slot="${i}" style="--gc:${G.css}"><i>${i + 1}</i><h4>${gunName(it.gun, w.name)}</h4>${w.trait ? `<p class="gc-trait">${w.trait}</p>` : ''}<p>${G.name} · ${w.catLabel} · 피해 ${Math.round(w.damage * gunPower(it.wId) * G.dmg)}${w.pellets > 1 ? `×${w.pellets}` : ''}</p><ul>${it.gun.skills.map(s => `<li>${BY_ID[s].icon} <b>${BY_ID[s].name}</b> ${BY_ID[s].desc}</li>`).join('')}${parts.length ? `<li>🔧 ${parts.join(', ')}</li>` : ''}</ul></button>${S.bag.length > 1 ? `<div class="sp-move">${arrow(-1, '◀', '앞 칸으로')}<span>순서</span>${arrow(1, '▶', '뒤 칸으로')}</div>` : ''}</div>`;
    }
    function drawPanel() {
      if (!S.panel) return; if (S.view === 'bag') { drawBag(); return; } const cv = $('stage-map-canvas'), r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.max(200, Math.round(r.width * dpr)); cv.height = Math.max(200, Math.round(r.height * dpr));
      const A = arena(), zs = A.getRooms().concat(A.getHalls()).filter(z => S.seen.has(z.id)), x0 = Math.min(...zs.map(z => z.x0)), x1 = Math.max(...zs.map(z => z.x1)), z0 = Math.min(...zs.map(z => z.z0)), z1 = Math.max(...zs.map(z => z.z1)); // 가 본 범위에만 맞춰, 남은 크기를 짐작하지 못하게 한다
      const g = cv.getContext('2d'), w = cv.width / dpr, h = cv.height / dpr; g.scale(dpr, dpr); // 고해상도 화면에서도 글자와 표시가 같은 크기로 보인다
      if (isTrail()) { const k = Math.min(7, Math.max(1.7, (h - 90) / (z1 - z0 + 6))), half = (h - 90) / 2 / k, mid = (z0 + z1) / 2; drawMap(g, w, h, { cx: (x0 + x1) / 2, cz: half * 2 > z1 - z0 ? mid : Math.max(z0 - 10 + half, Math.min(z1 + 10 - half, fps.pos.z)), scale: k, full: true }); return; } // 길이 길어서, 다 들어가지 않으면 지금 있는 곳을 가운데에 둔다
      drawMap(g, w, h, { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, scale: Math.min(7, w / (x1 - x0 + 14), (h - 90) / (z1 - z0 + 6)), full: true });
    }
    function drawBag() {
      if (drag && drag.on) return; // 끄는 동안 다시 그리면 잡은 카드가 사라진다
      $('sp-stats').innerHTML = [['레벨', `LV.${S.level}`], ['경험치', `${S.xp} / ${LEVEL.need(S.level)}`], ['체력', `${Math.ceil(fps.hp)} / ${fps.maxHp}`], ['치명타 확률', pct(fps.critChance)], ['치명타 피해', `×${fps.critMult.toFixed(2)}`], ['처치', `${fps.kills}`]].map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('');
      stow(); $('sp-bag-title').textContent = `가방 ${S.bag.length}/${STAGE.bag}`; $('sp-bag-hint').textContent = S.bag.length < 2 ? '' : window.ApexTouch.on() ? '◀ ▶ 로 순서를 바꿉니다' : '카드를 끌거나 ◀ ▶ 로 순서를 바꿉니다 · 숫자 키와 휠도 이 순서를 따릅니다'; $('sp-bag').innerHTML = Array.from({ length: STAGE.bag }, (_, i) => gunHtml(S.bag[i], i)).join('') + `<button type="button" class="sp-gun${fps.meleeOut ? ' on' : ''}" data-slot="${STAGE.bag}" style="--gc:#fff"><i>${STAGE.bag + 1}</i><h4>전술 나이프</h4><p>근접 무기 · 피해 125</p><ul><li>🔪 가까운 적을 한꺼번에 벱니다. 가방 칸을 차지하지 않습니다</li></ul></button>`;
    }
    function openPanel(view = 'map') { if (!S.active || S.over || !fps.active || fps.deathCineTimer > 0) return; S.panel = true; S.view = view; const e = $('stage-panel'); e.classList.add('open'); e.dataset.view = view; e.querySelectorAll('[data-view-btn]').forEach(b => b.classList.toggle('on', b.dataset.viewBtn === view)); drawPanel(); }
    function closePanel() { S.panel = false; endDrag(); const e = $('stage-panel'); if (e) e.classList.remove('open'); }
    // 마우스로 총 카드를 끌어 순서를 바꾼다. 터치는 목록 스크롤과 겹치므로 ◀ ▶ 버튼만 쓴다
    let drag = null;
    const dropAt = ev => { const e = document.elementFromPoint(ev.clientX, ev.clientY), c = e && e.closest('#sp-bag > *'); if (!c) return -1; const i = [...c.parentNode.children].indexOf(c); return i < STAGE.bag ? Math.min(i, S.bag.length - 1) : -1; };
    const markDrop = i => document.querySelectorAll('#sp-bag > *').forEach((c, k) => c.classList.toggle('drop', k === i && k !== drag.from));
    function endDrag(ev) {
      if (!drag) return; const d = drag, to = d.on && ev && S.panel ? dropAt(ev) : -1; drag = null; if (!d.on) return;
      if (to < 0 || !move(d.from, to)) drawPanel();
    }
    window.addEventListener('pointermove', ev => {
      if (!drag || ev.pointerId !== drag.id) return; const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
      if (!S.panel || !(ev.buttons & 1)) { endDrag(); return; } if (!drag.on && Math.hypot(dx, dy) < 8) return;
      if (!drag.on) { drag.el = document.querySelector(`#sp-bag [data-drag="${drag.from}"]`); if (!drag.el) { drag = null; return; } drag.on = true; drag.el.classList.add('dragging'); }
      drag.el.style.transform = `translate(${dx}px, ${dy}px)`; markDrop(dropAt(ev));
    });
    window.addEventListener('pointerup', ev => { if (drag && ev.pointerId === drag.id) endDrag(ev); });
    window.addEventListener('pointercancel', () => endDrag());
    const bagEl = $('sp-bag'); if (bagEl) bagEl.addEventListener('pointerdown', ev => {
      const c = ev.target.closest('.sp-slot'); if (!c || ev.button !== 0 || ev.pointerType === 'touch' || S.bag.length < 2 || ev.target.closest('[data-move]')) return;
      drag = { id: ev.pointerId, from: Number(c.dataset.drag), x: ev.clientX, y: ev.clientY, on: false, el: null };
    });
    if (bagEl) bagEl.addEventListener('click', ev => {
      const m = ev.target.closest('[data-move]'); if (!m) return; const d = Number(m.dataset.move), to = Number(m.closest('.sp-slot').dataset.drag) + d; if (!move(to - d, to)) return;
      const same = bagEl.querySelector(`[data-drag="${to}"] [data-move="${d}"]`), other = bagEl.querySelector(`[data-drag="${to}"] [data-move="${-d}"]`); (same && !same.disabled ? same : other).focus(); // 키보드로 이어서 누를 수 있게
    });
    if (bagEl) bagEl.addEventListener('click', ev => { const b = ev.target.closest('[data-slot]'); if (!b) return; const i = Number(b.dataset.slot); if (i === STAGE.bag) { ctx.drawKnife(); drawPanel(); } else select(i); });
    document.querySelectorAll('#stage-panel [data-view-btn]').forEach(b => b.addEventListener('click', () => openPanel(b.dataset.viewBtn)));
    window.addEventListener('resize', () => { if (S.panel) drawPanel(); });

    const metrics = () => ({ isStage: S.active, stageNo: STAGE.no, stageName: STAGE.name, bossName: STAGE.boss.name, level: S.level, guns: S.gunsFound, crits: S.crits, clearedRooms: S.active ? arena().getRooms().filter(r => S.seen.has(r.id)).length : 0, totalRooms: S.active ? arena().getRooms().length : 0, bossSeen: !!S.boss, isTrail: S.active && isTrail() });
    return { S, items, summon, gunPower, guard, hurtMul, regenMul, get STAGE() { return STAGE; }, LEVEL, B, warm, get active() { return S.active; }, start, stop, update, onKill, rollCrit, bossStep, bossGuard: () => S.over || B.inv > 0, bossAlive: () => !!S.boss && !S.over, decorate, partNames, take, select, move, compare, placeChests, drawMini, openPanel, closePanel, syncHud, metrics, foesLeft: alive };
  }
  window.ApexStageRun = { createStageRun, FOES, LEVEL };
})();
