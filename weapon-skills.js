/* =========================================================================
   WEAPON SKILLS — 보더랜드풍 총기 등급과 스킬
   - 등급마다 스킬 칸 수가 다르다: 일반 1칸, 희귀 2칸, 전설 3칸
   - 총 한 자루의 상태는 fps.guns[무기번호] = { grade, skills: [id, ...] }
   - late: true 인 스킬은 스테이지 파일의 loot.newSkills 가 true 인 곳에서만 나온다.
   - TEST_MODE 가 true 면 무기고에서 모든 스킬과 등급을 바로 바꿀 수 있다.
     false 면 획득한 총에 붙어 있던 스킬만 골라 낄 수 있다.
   ========================================================================= */
(() => {
  'use strict';
  const TEST_MODE = false;

  // hex 는 화면 보정 뒤에 css 색과 비슷해 보이도록 더 진하게 잡은 값
  const GRADES = [
    { name: '일반', css: '#f1ead8', hex: 0xe8dfc8, slots: 1, dmg: 1.0, weight: 52 },
    { name: '희귀', css: '#3fa9ff', hex: 0x0a48ff, slots: 2, dmg: 1.15, weight: 34 },
    { name: '전설', css: '#ff9a1a', hex: 0xff5200, slots: 3, dmg: 1.35, weight: 14 }
  ];

  const SKILLS = [
    { id: 'fire',      icon: '🔥', name: '소각',        prefix: '불타는',   hex: 0xff6a14, desc: '적을 불태워 3초간 지속 피해' },
    { id: 'shock',     icon: '⚡', name: '연쇄 감전',   prefix: '감전된',   hex: 0x5ac8ff, desc: '전기가 주변 적 3명에게 튐' },
    { id: 'corrosive', icon: '☣️', name: '부식',        prefix: '녹아내린', hex: 0x8bea2a, desc: '지속 피해 + 받는 피해 25% 증가' },
    { id: 'cryo',      icon: '❄️', name: '냉동',        prefix: '얼어붙은', hex: 0xa8ecff, desc: '맞힐수록 느려지다 얼고, 처치하면 산산조각' },
    { id: 'explosive', icon: '💥', name: '폭발탄',      prefix: '터지는',   hex: 0xffc21a, desc: '착탄 지점에서 작은 폭발' },
    { id: 'ricochet',  icon: '🎱', name: '도탄',        prefix: '튀는',     hex: 0xffe08a, desc: '명중한 탄이 가까운 적에게 튕김' },
    { id: 'homing',    icon: '🎯', name: '유도탄',      prefix: '집요한',   hex: 0xff5ad0, desc: '조준점 근처의 적에게 탄이 휘어 들어감' },
    { id: 'multishot', icon: '🔱', name: '멀티샷',      prefix: '욕심 많은', hex: 0xffa04a, desc: '한 번에 여러 발을 추가로 발사' },
    { id: 'vampire',   icon: '🩸', name: '흡혈',        prefix: '굶주린',   hex: 0xff3048, desc: '준 피해의 6%만큼 체력 회복' },
    { id: 'infinite',  icon: '♾️', name: '무한 탄창',   prefix: '끝없는',   hex: 0xb8a0ff, desc: '45% 확률로 탄약을 쓰지 않음' },
    { id: 'frenzy',    icon: '😈', name: '광란',        prefix: '미쳐버린', hex: 0xff4a2a, desc: '처치할 때마다 연사 +25% (3중첩, 6초)' },
    { id: 'headhunter',icon: '💀', name: '헤드헌터',    prefix: '냉혹한',   hex: 0xffe23a, desc: '헤드샷 피해 +60%, 탄약 2발 환급' },
    { id: 'throwaway', icon: '💣', name: '투척 재장전', prefix: '일회용',   hex: 0xff7a3a, desc: '재장전하면 총을 던져 폭파. 남은 탄이 많을수록 강함' },
    { id: 'nova',      icon: '🌀', name: '노바',        prefix: '파동의',   hex: 0x7ad8ff, desc: '재장전을 시작하면 주변에 충격파' },
    { id: 'blackhole', icon: '🕳️', name: '블랙홀',      prefix: '심연의',   hex: 0xa050ff, desc: '명중 시 가끔 적을 빨아들이는 구멍 생성' },
    { id: 'rocket',    icon: '🚀', name: '보너스 로켓', prefix: '과격한',   hex: 0xff9a3a, desc: '5발마다 유도 미니 로켓 발사' },
    { id: 'quad',      icon: '4️⃣', name: '쿼드 각성',   prefix: '각성한',   hex: 0x3a6aff, desc: '처치하면 가끔 5초 동안 피해가 4배', late: true },
    { id: 'pierce',    icon: '📌', name: '관통탄',      prefix: '꿰뚫는',   hex: 0xd8e4f0, desc: '탄이 적 2명을 더 꿰뚫음', late: true },
    { id: 'shrapnel',  icon: '🦴', name: '뼈 폭풍',     prefix: '흩뿌리는', hex: 0xf0e2b8, desc: '처치한 적의 뼛조각이 사방으로 튐', late: true },
    { id: 'berserk',   icon: '👹', name: '광전사',      prefix: '피투성이', hex: 0xff2020, desc: '체력이 낮을수록 강해짐 (최대 피해 +120%)', late: true },
    { id: 'swarm',     icon: '🐛', name: '기생충',      prefix: '꿈틀대는', hex: 0xb4ff3a, desc: '처치하면 유도 벌레 3마리가 튀어나와 적을 묾', late: true },
    { id: 'soul',      icon: '👻', name: '영혼 수확',   prefix: '거두는',   hex: 0x7affd8, desc: '처치할 때마다 체력 8, 방탄 5 회복', late: true },
    { id: 'leech',     icon: '🛡️', name: '방탄 흡수',   prefix: '두꺼운',   hex: 0x5aa0ff, desc: '준 피해의 6%만큼 방탄 회복', late: true },
    { id: 'execute',   icon: '🪓', name: '처형',        prefix: '단두대의', hex: 0xff5040, desc: '체력이 20% 밑으로 내려간 적은 즉사 (보스 제외)', late: true },
    { id: 'momentum',  icon: '🏃', name: '질주',        prefix: '내달리는', hex: 0xffe04a, desc: '빠르게 움직이거나 공중에 떠 있으면 피해 증가 (최대 +60%)', late: true },
    { id: 'overheat',  icon: '♨️', name: '과열',        prefix: '달아오른', hex: 0xff7a20, desc: '계속 쏠수록 연사가 빨라짐 (최대 +60%)', late: true },
    { id: 'radiation', icon: '☢️', name: '방사능',      prefix: '피폭된',   hex: 0x9aff2a, desc: '처치한 적이 터지며 주변을 부식시킴', late: true }
  ];
  const BY_ID = Object.fromEntries(SKILLS.map(s => [s.id, s]));
  const DEFAULT_GUNS = [
    { grade: 0, skills: ['ricochet'] },
    { grade: 1, skills: ['fire', 'frenzy'] },
    { grade: 1, skills: ['cryo', 'throwaway'] },
    { grade: 2, skills: ['headhunter', 'shock', 'explosive'] },
    { grade: 2, skills: ['homing', 'multishot', 'blackhole'] },
    ...(window.ApexArsenal ? window.ApexArsenal.CATALOG.map(() => ({ grade: 0, skills: [] })) : [])
  ];
  const lateOk = () => { const s = window.ApexStages && window.ApexStages.current(); return !!(s && s.loot && s.loot.newSkills); };
  const copyGun = g => Object.assign({ grade: g.grade, skills: g.skills.slice() }, g.parts ? { parts: { ...g.parts } } : null);

  function rollGun(minGrade = 0) {
    const pool = GRADES.map((g, i) => (i >= minGrade ? g.weight : 0)); let r = Math.random() * pool.reduce((a, b) => a + b, 0), grade = minGrade;
    for (let i = 0; i < pool.length; i++) { r -= pool[i]; if (r <= 0 && pool[i]) { grade = i; break; } }
    const late = lateOk(), bag = SKILLS.filter(s => late || !s.late).map(s => s.id), skills = [];
    while (skills.length < GRADES[grade].slots) skills.push(bag.splice(Math.floor(Math.random() * bag.length), 1)[0]);
    return { grade, skills };
  }
  const gunName = (gun, base) => (gun.skills[0] ? `${BY_ID[gun.skills[0]].prefix} ${base}` : base);

  /* ctx: { scene, fps, enemies, catalog, hurt(bot, dmg, opts), los(a, b), tracer, ring, puff, boom(pos, r, color), sound(name),
            pickupMesh(wId), rocket(pos, dir), pull(bot, dx, dz), feed(text), refresh() } */
  function createSkillSystem(ctx) {
    const { fps, enemies, scene } = ctx, unlocked = new Set(TEST_MODE ? SKILLS.map(s => s.id) : []);
    const holes = [], thrown = [], timers = [], bits = [], spareBits = [], mites = [];
    const fresh = { frenzy: 0, frenzyT: 0, shots: 0, holeCd: 0, quadT: 0, heat: 0, heatT: 0, speed: 0, drain: 0, soak: 0 }, state = { ...fresh }, last = { x: 0, z: 0 };
    const chest = b => new THREE.Vector3(b.pos.x, b.pos.y + 1.15 * ((b.rig && b.rig.stature) || 1), b.pos.z);
    const noSkills = [], active = wId => (fps.pvpDuelMode || !fps.guns[wId] ? noSkills : fps.guns[wId].skills); // 1:1 결투는 공정하게 스킬 없이
    const has = (wId, id) => active(wId).includes(id);
    const grade = wId => GRADES[fps.guns[wId] ? fps.guns[wId].grade : 0];

    function reset() {
      fps.guns = DEFAULT_GUNS.map(copyGun); Object.assign(state, fresh); mites.splice(0).forEach(m => scene.remove(m.m));
      holes.splice(0).forEach(h => scene.remove(h.g)); thrown.splice(0).forEach(t => scene.remove(t.m)); timers.length = 0;
      bits.splice(0).forEach(b => { scene.remove(b.m); spareBits.push(b.m); });
      if (!TEST_MODE) { unlocked.clear(); fps.guns.forEach(g => g.skills.forEach(s => unlocked.add(s))); }
    }
    function learn(gun) { gun.skills.forEach(s => unlocked.add(s)); }

    // 무기고에서 스킬 켜고 끄기. 칸이 꽉 차면 가장 오래된 것을 밀어낸다
    function toggle(wId, id) {
      const g = fps.guns[wId]; if (!g || !BY_ID[id] || !unlocked.has(id)) return false;
      const i = g.skills.indexOf(id);
      if (i >= 0) g.skills.splice(i, 1); else { while (g.skills.length >= GRADES[g.grade].slots) g.skills.shift(); g.skills.push(id); }
      return true;
    }
    function setGrade(wId, n) {
      const g = fps.guns[wId]; if (!TEST_MODE || !g || !GRADES[n]) return false;
      g.grade = n; g.skills.length = Math.min(g.skills.length, GRADES[n].slots); return true;
    }

    /* ---------------------------- 발사 보정 ---------------------------- */
    function shotMods(wId, meta) {
      const m = { dmg: fps.pvpDuelMode ? 1 : grade(wId).dmg, extra: 0, extraDmg: 0.5, spread: 0, free: false, rate: 1, homing: has(wId, 'homing'), color: null };
      if (has(wId, 'multishot')) { m.extra = meta.pellets > 1 ? 4 : 2; m.extraDmg = meta.pellets > 1 ? 1 : 0.5; m.spread = meta.fireMode === 'projectile' || meta.shot ? 0.14 : 0.045; }
      m.free = has(wId, 'infinite') && Math.random() < 0.45;
      if (state.frenzyT > 0) m.rate = 1 + 0.25 * state.frenzy;
      if (state.quadT > 0) m.dmg *= 4;
      if (has(wId, 'pierce')) m.pierce = 2;
      if (has(wId, 'berserk')) m.dmg *= 1 + 1.2 * (1 - Math.max(0, Math.min(1, fps.hp / fps.maxHp)));
      if (has(wId, 'momentum')) m.dmg *= 1 + Math.min(0.6, state.speed * 0.025 + (fps.onGround ? 0 : 0.3));
      if (has(wId, 'overheat')) { m.rate *= 1 + 0.6 * state.heat; state.heat = Math.min(1, state.heat + Math.min(0.34, 7 / meta.rpm * 6)); state.heatT = 0.7; }
      const el = active(wId).find(s => ['fire', 'shock', 'corrosive', 'cryo', 'explosive', 'blackhole'].includes(s)); if (el) m.color = BY_ID[el].hex;
      return m;
    }
    // 조준점에서 maxDeg 안쪽의 가장 가까운(각도) 적
    function homingTarget(origin, dir, maxDeg = 9, range = 90) {
      let best = null, bestDot = Math.cos(maxDeg * Math.PI / 180);
      enemies.forEach(b => {
        if (!b.alive) return; const c = chest(b), v = c.clone().sub(origin), d = v.length(); if (d > range) return;
        const dot = v.multiplyScalar(1 / d).dot(dir); if (dot > bestDot && ctx.los(origin, c)) { bestDot = dot; best = { bot: b, point: c, dir: v }; }
      });
      return best;
    }
    // 한 번 방아쇠를 당길 때마다
    function onShot(wId, muzzle, dir) {
      if (!has(wId, 'rocket')) return;
      const need = ctx.catalog[wId].rpm < 200 && wId >= 2 ? 2 : wId >= 5 && ctx.catalog[wId].rpm > 600 ? 9 : 5; // 느린 총은 2발마다
      if (++state.shots % need === 0) ctx.rocket(muzzle, dir);
    }

    /* ----------------------------- 명중 효과 ----------------------------- */
    const headMult = wId => (has(wId, 'headhunter') ? 1.6 : 1);
    const fx = b => b.fx || (b.fx = { burn: 0, acid: 0, chill: 0, ice: 0, frozen: 0, stun: 0, tick: 0, dps: 0 });
    const amp = b => (b.fx ? (b.fx.acid > 0 ? 1.25 : 1) * (b.fx.frozen > 0 ? 1.4 : 1) : 1);
    const nearest = (from, not, range, n) => enemies.filter(b => b.alive && !not.includes(b)).map(b => ({ b, d: chest(b).distanceTo(from) })).filter(q => q.d < range).sort((a, b) => a.d - b.d).slice(0, n).map(q => q.b);

    function bolt(a, b, color, w = 0.03) { // 지그재그 번개
      const n = Math.max(3, Math.round(a.distanceTo(b) / 1.1)); let p = a.clone();
      for (let i = 1; i <= n; i++) { const q = a.clone().lerp(b, i / n); if (i < n) q.add(new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(0.55)); ctx.tracer(p, q, color, w); p = q; }
    }
    function area(pos, r, dmg, opts, not = []) {
      enemies.forEach(b => { if (!b.alive || not.includes(b)) return; const d = chest(b).distanceTo(pos); if (d <= r) ctx.hurt(b, dmg * (1 - 0.5 * d / r), opts); });
    }
    function heal(n) { if (fps.hp > 0 && fps.hp < fps.maxHp) { fps.hp = Math.min(fps.maxHp, fps.hp + n); } }

    // 스테이지가 1초 회복량을 정했으면 그만큼만 꺼내 쓴다. 쓴 양은 update 에서 시간이 지나며 다시 찬다
    function draw(k, n) { const cap = ctx.drainCap(); if (!cap) return n; const got = Math.max(0, Math.min(n, cap - state[k])); state[k] += got; return got; }

    // shot: 같은 방아쇠에서 나온 산탄이 확률 효과를 여러 번 터뜨리지 않도록 공유하는 묶음
    function onHit(wId, bot, dmg, isHead, point, shot) {
      const list = active(wId); if (!list.length) return;
      const seen = shot.procs || (shot.procs = new Set()), first = !seen.has(bot); seen.add(bot);
      const meta = ctx.catalog[wId], full = meta.damage * (meta.pellets || 1), f = fx(bot);
      if (list.includes('vampire')) heal(draw('drain', dmg * 0.06));
      if (list.includes('leech') && fps.hp > 0) fps.armor = Math.min(fps.maxArmor, fps.armor + draw('soak', dmg * 0.06));
      if (list.includes('execute') && bot.alive && !bot.isBoss && bot.hp < bot.maxHp * (bot.isHvt ? 0.1 : 0.2)) { ctx.ring(chest(bot), BY_ID.execute.hex, 5); ctx.sound('slash'); ctx.hurt(bot, bot.hp + 1, { color: '#ff5a4a', name: '처형' }); }
      if (list.includes('headhunter') && isHead && first && !shot.refund) { shot.refund = true; fps.mags[wId] = Math.min(ctx.magSize(wId), fps.mags[wId] + 2); fps.ammo = fps.mags[wId]; }
      if (list.includes('cryo') && bot.alive) { f.ice += dmg * (bot.K && bot.K.hp > 1.6 ? 0.5 : 1); f.chill = 3; if (f.ice > Math.min(130, bot.maxHp * 0.42) && f.frozen <= 0) { f.frozen = 2.6; f.ice = 0; ctx.sound('freeze'); ctx.ring(chest(bot), BY_ID.cryo.hex, 4); } }
      if (!first) return;
      if (list.includes('fire') && bot.alive) { f.burn = 3; f.dps = Math.max(f.dps, 14 + full * 0.16); }
      if (list.includes('corrosive') && bot.alive) { f.acid = 4; f.dps = Math.max(f.dps, 12 + full * 0.12); }
      if (list.includes('shock')) {
        if (bot.alive) f.stun = Math.max(f.stun, 0.28);
        let from = point.clone(); const hit = [bot];
        nearest(from, hit, 9, 3).forEach(b => { const c = chest(b); bolt(from, c, BY_ID.shock.hex); hit.push(b); fx(b).stun = 0.35; ctx.hurt(b, 10 + dmg * 0.35, { color: '#6ad4ff', name: '연쇄 감전' }); from = c; });
        if (hit.length > 1) ctx.sound('zap');
      }
      if (list.includes('explosive') && !shot.boom) { shot.boom = true; ctx.boom(point, 3.2, BY_ID.explosive.hex); area(point, 3.4, 14 + dmg * 0.45, { color: '#ffd23a', name: '폭발탄' }, [bot]); if (bot.alive) ctx.hurt(bot, 8 + dmg * 0.25, { color: '#ffd23a', name: '폭발탄' }); }
      if (list.includes('ricochet') && !shot.bounce) {
        shot.bounce = true; let from = point.clone(), d = dmg * 0.7; const hit = [bot];
        for (let i = 0; i < 2; i++) { const b = nearest(from, hit, 16, 6).find(q => ctx.los(from, chest(q))); if (!b) break; const c = chest(b); ctx.tracer(from, c, BY_ID.ricochet.hex, 0.028); hit.push(b); ctx.hurt(b, d, { color: '#ffe9a8', name: '도탄' }); from = c; d *= 0.7; }
        if (hit.length > 1) ctx.sound('ping');
      }
      if (list.includes('blackhole') && state.holeCd <= 0 && Math.random() < (meta.rpm < 120 ? 0.6 : 0.14)) { state.holeCd = 4; openHole(point, 10 + Math.min(40, full * 0.12)); }
    }
    function onKill(bot) {
      const f = bot.fx, p = chest(bot);
      if (f && f.frozen > 0) { ctx.boom(p, 3, BY_ID.cryo.hex); ctx.sound('shatter'); for (let i = 0; i < 12; i++) bit(p, BY_ID.cryo.hex, 7, 0.7, 0.12); f.frozen = 0; area(p, 4.5, 55, { color: '#c8f4ff', name: '빙결 파쇄' }, [bot]); }
      const w = fps.weaponIdx;
      if (has(w, 'soul')) { heal(8); fps.armor = Math.min(fps.maxArmor, fps.armor + 5); for (let i = 0; i < 8; i++) bit(p, BY_ID.soul.hex, 3, 0.9, 0.11); }
      if (has(w, 'quad') && state.quadT <= 0 && Math.random() < 0.14) quad(5);
      if (has(w, 'shrapnel')) { nearest(p, [bot], 11, 5).filter(b => ctx.los(p, chest(b))).forEach(b => { ctx.tracer(p, chest(b), BY_ID.shrapnel.hex, 0.05); timers.push({ t: 0.05, f: () => b.alive && ctx.hurt(b, 48, { color: '#f0e2b8', name: '뼈 폭풍' }) }); }); for (let i = 0; i < 12; i++) bit(p, BY_ID.shrapnel.hex, 9, 0.5, 0.1); }
      if (has(w, 'radiation')) { ctx.boom(p, 4, BY_ID.radiation.hex); nearest(p, [bot], 5.5, 8).forEach(b => { const q = fx(b); q.acid = 4; q.dps = Math.max(q.dps, 26); timers.push({ t: 0.06, f: () => b.alive && ctx.hurt(b, 40, { color: '#b8ff5a', name: '방사능' }) }); }); }
      if (has(w, 'swarm') && mites.length < 15) for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(miteGeo, miteMat); m.position.copy(p); scene.add(m); mites.push({ m, v: new THREE.Vector3(Math.random() - .5, .7, Math.random() - .5).multiplyScalar(9), t: 4, goal: null, not: bot }); }
      if (has(fps.weaponIdx, 'frenzy')) { state.frenzy = Math.min(3, state.frenzy + 1); state.frenzyT = 6; }
    }

    function quad(sec) { state.quadT = Math.max(state.quadT, sec); ctx.sound('power'); ctx.ring(new THREE.Vector3(fps.pos.x, fps.pos.y - 1, fps.pos.z), BY_ID.quad.hex, 18); ctx.refresh(); }
    const miteGeo = new THREE.ConeGeometry(0.08, 0.3, 5), miteMat = new THREE.MeshBasicMaterial({ color: BY_ID.swarm.hex }); miteGeo.rotateX(Math.PI / 2);
    const ignite = (b, dps, t) => { const f = fx(b); f.burn = Math.max(f.burn, t); f.dps = Math.max(f.dps, dps); };
    // 화면에 보여 줄 강화 효과: [아이콘, 이름, 남은 시간]
    const buffs = () => [state.quadT > 0 && ['4️⃣', '피해 4배', state.quadT], state.frenzyT > 0 && ['😈', `광란 ×${state.frenzy}`, state.frenzyT], has(fps.weaponIdx, 'overheat') && state.heat > 0.25 && ['♨️', `과열 ${Math.round(state.heat * 100)}%`, 0], has(fps.weaponIdx, 'berserk') && fps.hp < fps.maxHp * 0.6 && ['👹', `광전사 +${Math.round(120 * (1 - fps.hp / fps.maxHp))}%`, 0]].filter(Boolean);

    /* ------------------------ 블랙홀·투척 재장전·노바 ------------------------ */
    const holeMat = new THREE.MeshBasicMaterial({ color: 0x07020f }), haloGeo = new THREE.TorusGeometry(1, 0.10, 8, 32), holeGeo = new THREE.SphereGeometry(0.55, 16, 12);
    const haloMat = [0xa050ff, 0xff5ad0, 0x6a7aff].map(c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    function openHole(pos, dmg) {
      const g = new THREE.Group(); g.add(new THREE.Mesh(holeGeo, holeMat)); haloMat.forEach((m, i) => { const t = new THREE.Mesh(haloGeo, m); t.rotation.set(1.2 + i * 0.5, i, 0); g.add(t); });
      g.position.copy(pos); g.position.y = Math.max(pos.y, 1.0); scene.add(g); holes.push({ g, t: 2.4, tick: 0, dmg }); ctx.sound('hole');
    }
    function onReload(wId, left, from, dir) {
      if (has(wId, 'nova')) {
        const p = fps.pos.clone(); p.y -= 0.7; ctx.ring(p, BY_ID.nova.hex, 22); ctx.ring(p, 0xffffff, 14); ctx.sound('nova'); fps.camShake = Math.min(0.3, fps.camShake + 0.1);
        const el = active(wId); enemies.forEach(b => {
          const c = chest(b), d = c.distanceTo(p); if (!b.alive || d > 9) return; const f = fx(b), v = c.sub(p).setY(0).normalize(); b.knockVel.addScaledVector(v, 9); f.stun = 0.5;
          if (el.includes('fire')) { f.burn = 3; f.dps = Math.max(f.dps, 20); } if (el.includes('cryo')) f.frozen = Math.max(f.frozen, 1.6); ctx.hurt(b, 45, { color: '#9ae4ff', name: '노바' });
        });
      }
      if (has(wId, 'throwaway')) {
        const m = ctx.pickupMesh(wId); m.position.copy(from); scene.add(m); const meta = ctx.catalog[wId];
        thrown.push({ m, pos: from.clone(), vel: dir.clone().multiplyScalar(24).add(new THREE.Vector3(0, 3, 0)), t: 1.5, dmg: Math.min(420, 95 + left * meta.damage * (meta.pellets || 1) * 0.35) });
        return true;
      }
      return false;
    }

    /* ----------------------------- 상태 이상 ----------------------------- */
    const bitGeo = new THREE.OctahedronGeometry(1, 0), bitMats = {};
    function bit(p, color, speed, life, size) {
      if (bits.length > 150) return;
      const mat = bitMats[color] || (bitMats[color] = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
      const m = spareBits.pop() || new THREE.Mesh(bitGeo, mat); m.material = mat; m.position.copy(p); scene.add(m);
      bits.push({ m, v: new THREE.Vector3(Math.random() - .5, Math.random() * 0.8 + 0.1, Math.random() - .5).multiplyScalar(speed), t: life, life, size });
    }
    const TINT = { frozen: [0x5ac8ff, 2.6], burn: [0xff4a08, 1.3], acid: [0x5ad010, 1.2], chill: [0x3a90d0, 0.8] };
    const tintOf = b => { const f = b.fx; return !f ? null : f.frozen > 0 ? TINT.frozen : f.burn > 0 ? TINT.burn : f.acid > 0 ? TINT.acid : f.chill > 0 ? TINT.chill : null; };
    const icons = b => { const f = b.fx; return !f ? '' : (f.frozen > 0 || f.chill > 0 ? '❄️' : '') + (f.burn > 0 ? '🔥' : '') + (f.acid > 0 ? '☣️' : '') + (f.stun > 0 ? '⚡' : ''); };

    function update(dt) {
      if (state.holeCd > 0) state.holeCd -= dt;
      const refill = (ctx.drainCap() || 0) * dt; state.drain = Math.max(0, state.drain - refill); state.soak = Math.max(0, state.soak - refill);
      if (state.quadT > 0) { state.quadT -= dt; if (state.quadT <= 0) ctx.refresh(); }
      if (state.heatT > 0) state.heatT -= dt; else if (state.heat > 0) state.heat = Math.max(0, state.heat - dt * 1.4);
      if (dt > 0) { const v = Math.hypot(fps.pos.x - last.x, fps.pos.z - last.z) / dt; last.x = fps.pos.x; last.z = fps.pos.z; state.speed += (Math.min(24, v) - state.speed) * Math.min(1, dt * 6); }
      for (let i = timers.length - 1; i >= 0; i--) if ((timers[i].t -= dt) <= 0) timers.splice(i, 1)[0].f();
      for (let i = mites.length - 1; i >= 0; i--) {
        const q = mites[i]; q.t -= dt; if (!q.goal || !q.goal.alive) q.goal = nearest(q.m.position, [q.not], 30, 1)[0] || null; const to = q.goal ? chest(q.goal).sub(q.m.position) : new THREE.Vector3(0, -1, 0), d = to.length();
        q.v.addScaledVector(to.multiplyScalar(1 / (d || 1)), dt * 60).clampLength(0, 15); q.m.position.addScaledVector(q.v, dt); q.m.position.y = Math.max(0.2, q.m.position.y); q.m.lookAt(q.m.position.clone().add(q.v)); if (Math.random() < dt * 12) bit(q.m.position, BY_ID.swarm.hex, 0.6, 0.35, 0.07);
        if (q.goal && d < 0.9) { ctx.hurt(q.goal, 46, { color: '#c8ff6a', name: '기생충' }); q.t = 0; } if (q.t <= 0) { scene.remove(q.m); mites.splice(i, 1); }
      }
      if (state.frenzyT > 0) { state.frenzyT -= dt; if (state.frenzyT <= 0) { state.frenzy = 0; ctx.refresh(); } }
      enemies.forEach(b => {
        const f = b.fx; if (!f || !b.alive) return;
        ['burn', 'acid', 'chill', 'frozen', 'stun'].forEach(k => { if (f[k] > 0) f[k] = Math.max(0, f[k] - dt); }); if (f.chill <= 0) f.ice = 0;
        if (f.burn > 0 || f.acid > 0) {
          f.tick += dt; const c = chest(b); c.x += (Math.random() - .5) * 0.6; c.y += (Math.random() - .6) * 1.1; c.z += (Math.random() - .5) * 0.6;
          if (Math.random() < dt * 16) bit(c, f.burn > 0 ? 0xff7a1a : 0x8bea2a, 1.4, 0.5, 0.13);
          if (f.tick >= 0.5) { f.tick -= 0.5; ctx.hurt(b, f.dps * 0.5 * (f.burn > 0 && f.acid > 0 ? 1.6 : 1), { color: f.burn > 0 ? '#ff8a3a' : '#a4f04a', name: f.burn > 0 ? '소각' : '부식' }); }
        } else { f.dps = 0; f.tick = 0; }
      });
      for (let i = holes.length - 1; i >= 0; i--) {
        const h = holes[i]; h.t -= dt; h.tick -= dt; const s = Math.min(1, (2.4 - h.t) * 4) * Math.min(1, h.t * 5); h.g.scale.setScalar(Math.max(0.01, s * (1 + Math.sin(h.t * 20) * 0.06))); h.g.children.forEach((c, k) => { if (k) { c.rotation.z += dt * (5 + k * 2); c.rotation.x += dt * k; } });
        const hurt = h.tick <= 0; if (hurt) h.tick = 0.3;
        enemies.forEach(b => { if (!b.alive) return; const v = h.g.position.clone().sub(chest(b)), d = v.length(); if (d > 10) return; if (d > 0.8) ctx.pull(b, v.x / d * Math.min(9, 26 / d) * dt, v.z / d * Math.min(9, 26 / d) * dt); if (hurt && d < 4) ctx.hurt(b, h.dmg, { color: '#c08aff', name: '블랙홀' }); });
        if (h.t <= 0) { ctx.boom(h.g.position, 5, BY_ID.blackhole.hex); area(h.g.position.clone(), 5.5, h.dmg * 4, { color: '#c08aff', name: '블랙홀' }); scene.remove(h.g); holes.splice(i, 1); }
      }
      for (let i = thrown.length - 1; i >= 0; i--) {
        const t = thrown[i], prev = t.pos.clone(); t.t -= dt; t.vel.y -= 14 * dt; t.pos.addScaledVector(t.vel, dt); t.m.position.copy(t.pos); t.m.rotation.x += dt * 14; t.m.rotation.z += dt * 6;
        if (t.t <= 0 || t.pos.y < 0.15 || !ctx.los(prev, t.pos) || enemies.some(b => b.alive && chest(b).distanceTo(t.pos) < 1.3)) { ctx.boom(prev, 5, BY_ID.throwaway.hex); area(prev, 6, t.dmg, { color: '#ffb03a', name: '투척 재장전' }); scene.remove(t.m); thrown.splice(i, 1); }
      }
      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i]; b.t -= dt; b.m.position.addScaledVector(b.v, dt); b.m.scale.setScalar(Math.max(0.001, b.size * b.t / b.life)); if (b.t <= 0) { scene.remove(b.m); spareBits.push(b.m); bits.splice(i, 1); }
      }
    }

    fps.guns = DEFAULT_GUNS.map(copyGun);
    return { state, unlocked, reset, learn, toggle, setGrade, active, has, grade, shotMods, homingTarget, onShot, headMult, amp, onHit, onKill, onReload, quad, ignite, buffs, tintOf, icons, update, bit, isStunned: b => !!(b.fx && (b.fx.frozen > 0 || b.fx.stun > 0)), clear: b => { b.fx = null; } };
  }

  window.ApexWeaponSkills = { TEST_MODE, GRADES, SKILLS, BY_ID, rollGun, gunName, copyGun, createSkillSystem };
})();
