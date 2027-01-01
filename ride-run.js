/* =========================================================================
   RIDE RUN — 지프 화물칸 스테이지의 진행 (조작, 적, 총, 아이템, HUD)
   - 어떤 구간과 적이 나오는지는 stages/stage-NN.js, 총 능력치는 ride-guns.js 에서 바꾼다.
   - 적의 위치는 지프 기준의 길 좌표 (ds: 앞쪽 m, d: 오른쪽 m) 로 다룬다. 그래서 길이 굽거나 광장을 돌아도 같은 계산을 쓴다.
   - 조준은 차 기준 각도다. 조준점은 화면 가운데 상자 안에서 자유롭게 움직이고, 상자 끝에 닿으면 시야가 따라 돈다.
   ========================================================================= */
(() => {
  'use strict';
  // mode: rush 붙어서 때림 / stand 자리를 잡고 쏨 / fly 날아다니며 쏨 / dive 날아와 부딪힘 / bomb 붙어서 자폭 / gun 조준 후 사격 / elite 바위를 던짐
  // run: 땅에서 뛰는 속도, chase: 달리는 지프를 따라잡는 속도(지프보다 얼마나 빠른지)
  const FOES = {
    psycho:   { mode: 'rush', hp: 40, run: 6, chase: 4.6, dmg: 7, rest: 1.5, score: 100, stand: 'imp' },
    pinky:    { mode: 'rush', hp: 90, run: 9, chase: 6.6, dmg: 12, rest: 1.9, score: 200, wide: true },
    bomber:   { mode: 'bomb', hp: 45, run: 5.6, chase: 4, dmg: 20, score: 180, stand: 'imp' },
    imp:      { mode: 'stand', hp: 45, run: 5, keep: 17, dmg: 7, cd: [2.2, 3.6], shot: 'orb', score: 130 },
    marauder: { mode: 'gun', hp: 48, run: 4.6, keep: 20, dmg: 9, lock: 2.3, cd: [1.6, 2.8], score: 160, stand: 'imp' },
    gazer:    { mode: 'fly', hp: 130, run: 6, chase: 5, keep: 18, y: 2.4, dmg: 10, cd: [2.8, 4], shot: 'plasma', score: 260 },
    skull:    { mode: 'dive', hp: 20, run: 9.5, chase: 7.5, y: 1.5, dmg: 6, score: 90 },
    // 잘 안 죽는 적. tough: 체력 막대가 보이고, 맞아도 움찔하지 않는다. rig: 빌려 쓰는 모델
    heavy:    { mode: 'stand', hp: 620, run: 3.6, keep: 19, dmg: 10, cd: [2.6, 3.8], shot: 'plasma', score: 700, stand: 'baron', rig: 'brute', scale: 1.12, tough: true },
    brute:    { mode: 'elite', hp: 2600, run: 3.2, keep: 16, dmg: 18, cd: [2.4, 3.2], score: 2500, stand: 'baron', scale: 1.5, tough: true }
  };
  const EYE = { back: 1.02, up: 0.52 }, PIVOT_Y = 1.36, BOX = { x: 0.36, y: 0.17 }, PITCH = [-0.42, 0.75];
  const BOMB = { dmg: 950, r: 11, T: 0.55 }, COMBO_T = 2.6, REPAIR = 30, ITEM_T = 10;
  // 날아오는 공격이 화면에서 차지하는 크기(라디안, 가운데에서 코끝까지): [쏜 직후, 닿기 직전]. 거리와 상관없이 이 값을 따라 커진다
  const SHOT_SIZE = { orb: [0.042, 0.21], plasma: [0.048, 0.23], missile: [0.052, 0.27], bomb: [0.055, 0.27] }, SHOT_GROW = 1.6, SHOT_HIT = 0.62;
  // 자석 조준: near 안에 들어오면 조준 표시가 조여들고(라디안), snap 안이면 고정된다. drag: 고정 중 마우스 감도, pull: 따라가는 힘
  const LOCK = { near: 0.24, snap: 0.028, drag: 0.55, pull: 5 };
  // 손가락 조준 보정(휴대폰만). near: 표적 가장자리에서 이만큼(라디안) 안이면 끌어당긴다, pull: 끌어당기는 힘, lead: 움직이는 표적을 따라가는 비율, drag: 표적 위에서의 감도
  const HELP = { near: 0.10, pull: 3.2, lead: 0.75, drag: 0.65, far: 60, on: true };
  // 옆에서 나오는 적이 처음 서는 곳(지프보다 앞쪽 m, 옆으로는 side m)과 경고를 보여 주는 시간(초). 값을 줄이면 더 가까이에서 나온다
  const FLANK = { drive: [34, 48], hold: [24, 33], side: 13, warn: 1.6 };
  // 적은 정면에서 CONE(라디안) 안에만 선다. 화면이 좁으면 화면 폭의 VIEW 만큼으로 더 줄여, 시야를 크게 돌리지 않아도 모두 보인다. FOLLOW: 달릴 때 시야가 조준을 따라 도는 비율
  const CONE = 0.40, VIEW = 0.78, FOLLOW = 0.45;
  // 한꺼번에 달려드는 적(rush·bomb·dive)의 수와, 공중에 떠 있는 적 공격의 수를 막는다
  const MELEE = 2, AIRBORNE = 5, melee = K => K.mode === 'rush' || K.mode === 'bomb' || K.mode === 'dive';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)], $ = id => document.getElementById(id);
  const weighted = o => { let n = Math.random() * Object.values(o).reduce((a, b) => a + b, 0); for (const k in o) { n -= o[k]; if (n < 0) return k; } return Object.keys(o)[0]; };

  const HUD = `
    <canvas id="ride-canvas"></canvas><div id="ride-hurt"></div><div id="ride-bars"></div>
    <div id="ride-score"><span>SCORE</span><b id="rs-val">0</b><em id="rs-combo"></em></div>
    <div id="ride-top"><div id="rt-label"></div><div class="rt-track"><i id="rt-fill"></i><div id="rt-marks"></div></div></div>
    <div id="ride-call" aria-live="polite"><b></b><span></span></div>
    <div id="ride-hp"><b id="rh-val">100</b><div class="rh-track"><i id="rh-fill"></i></div><span id="rh-credit"></span></div>
    <div id="ride-perks"></div><div id="ride-guns"></div>
    <button type="button" id="ride-bomb" aria-label="폭탄 던지기"><i></i><b id="rb-val">2</b><span>우클릭</span></button>
    <button type="button" id="ride-pause" aria-label="일시정지">Ⅱ</button>
    <div id="ride-cards" role="dialog" aria-label="강화 카드 고르기"><h2>강화 선택</h2><div class="rk-row"></div><p class="rk-keys">마우스를 좌우로 움직여 고르고 클릭 · 또는 <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd></p><p class="rk-tap">카드를 누르세요</p></div>
    <div id="ride-continue" role="dialog" aria-label="이어 하기"><h2>CONTINUE?</h2><b id="rc-num">9</b><p>클릭하거나 ENTER 를 누르면 이어서 싸웁니다</p><span id="rc-credit"></span></div>`;

  /* deps: { scene, camera, container, map, fps, director, makeRig(kind), heroId(), sound:{sfx, fx(name,dist,pos), at(pos), audio(), on()}, award(points), onEnd } */
  function createRideRun(deps) {
    const { scene, camera, map } = deps, { GUNS, NEED, MAX_LV, ITEMS, createGun, createItem, createShot } = window.ApexRideGuns;
    const V = () => new THREE.Vector3(), root = new THREE.Group(); root.visible = false; scene.add(root);
    const fx = window.ApexRideKit.createFX(root), jeep = window.ApexRideJeep.createJeep(), props = window.ApexRideProps.createProps({ root, map }), fuses = []; root.add(jeep.root);
    const S = { active: false, paused: false }, foes = [], shots = [], items = [], floats = [], pool = {}, shotPool = {}, itemPool = {}, frustum = new THREE.Frustum(), vp = new THREE.Matrix4();
    let guns = [], gunHero = '', crew = {}, stage = null, el = null, cv = null, g2 = null, W = 1, H = 1, DPR = 1, engine = null, warmed = false, crossX = 0, crossY = 0, aimQ = null;
    const eye = V(), dir = V(), pivot = V(), core = V(), muzzle = V(), _a = V(), _b = V(), _c = V(), _pp = {}, _q = new THREE.Quaternion();

    const boss = window.ApexRideBoss.createRideBoss({
      scene: root, fx, launch, jeep: o => o.copy(core), sound, callout, shake: n => { S.shake = Math.max(S.shake, n); }, hurt: n => hurt(n, null, true),
      call: list => list.forEach(k => spawn(k)), drop: (p, kind) => dropItem(p, kind), down: () => { S.phase = 'won'; S.t = 0; addScore(20000); clearShots(true); foes.forEach(f => f.alive && kill(f, true)); callout(stage.boss.defeat, '', 'good'); }
    });

    const events = window.ApexRideEvents.createEvents({
      root, fx, map, launch, core, sound, callout, at: (...a) => at(...a), shake: n => { S.shake = Math.max(S.shake, n); }, drop: (p, k) => dropItem(p, k), score: n => addScore(n), float: (...a) => float(...a), blast: (p, r, n) => blast(p, r, n, true),
      audio: () => { const ctx = deps.sound.on() && deps.sound.audio(), out = deps.sound.sfx && deps.sound.sfx.output(); return ctx && out ? { ctx, out } : null; }, bed: (slot, name, o) => !!(deps.sound.on() && deps.sound.sfx && deps.sound.sfx.bed && deps.sound.sfx.bed(slot, name, o)),
      crush: (s, half, n) => { const was = S.kills; foes.slice().forEach(f => { if (f.alive && Math.abs(S.s + f.ds - s) < half) hitFoe(f, n, false, f.head.clone(), true); }); return S.kills - was; }
    });

    /* ------------------------------ 소리 ------------------------------ */
    function sound(name, pos) {
      const { sfx, fx: play, at } = deps.sound, dist = pos ? pos.distanceTo(eye) : 0;
      if (name === 'launch') { if (sfx) sfx.playGunshot('launcher', 0.5, false, pos ? at(pos) : null); } else if (name === 'barrett') { if (sfx) sfx.playGunshot('barrett', 0.9, false, pos ? at(pos) : null); }
      else if (name === 'blast') { if (sfx) sfx.playExplosion(true, pos ? at(pos) : null); } else play(name, dist, pos);
    }
    function engineOn() {
      if (engine || !deps.sound.on()) return; const ctx = deps.sound.audio(), out = deps.sound.sfx && deps.sound.sfx.output(); if (!ctx || !out) return;
      const real = deps.sound.sfx.engine && deps.sound.sfx.engine([['jeep_lo', 1150], ['jeep_hi', 2700]]); if (real) { engine = { ctx, real }; return; }
      const g = ctx.createGain(), f = ctx.createBiquadFilter(), a = ctx.createOscillator(), b = ctx.createOscillator(); g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 260; a.type = 'sawtooth'; b.type = 'square'; a.connect(f); b.connect(f); f.connect(g); g.connect(out); a.start(); b.start(); engine = { ctx, g, f, a, b };
    }
    function engineOff() { events.quiet(); if (!engine) return; if (engine.real) { engine.real.stop(); engine = null; return; } const { ctx, g, a, b } = engine, t = ctx.currentTime; g.gain.setTargetAtTime(0, t, 0.05); a.stop(t + 0.3); b.stop(t + 0.3); engine = null; }
    function engineStep() { if (!deps.sound.on()) { engineOff(); return; } engineOn(); if (!engine) return; if (engine.real) { // 속도에 따라 회전수가 오르고, 가속할 때 소리가 밝아진다. 바람 소리도 속도를 따른다
        const k = S.speed / 12, up = clamp((S.speed - (engine.was || 0)) * 6, 0, 1); engine.was = S.speed; engine.up = (engine.up || 0) * 0.94 + up * 0.06;
        engine.real.set(950 + k * 1500 + engine.up * 500 + Math.sin(S.time * 5) * 25 + Math.sin(S.time * 1.7) * 60, 0.20 + k * 0.16 + engine.up * 0.1, 1100 + k * 2200 + engine.up * 2500, 0.12); deps.sound.sfx.bed('air', 'wind', { gain: 0.15 + k * 0.45, rate: 1.1 + k * 0.4 }); return;
      }
      const t = engine.ctx.currentTime, k = S.speed / 12, hz = 34 + k * 30 + Math.sin(S.time * 5) * 1.5; engine.a.frequency.setTargetAtTime(hz, t, 0.08); engine.b.frequency.setTargetAtTime(hz * 0.5, t, 0.08); engine.f.frequency.setTargetAtTime(200 + k * 260, t, 0.1); engine.g.gain.setTargetAtTime(0.05 + k * 0.045, t, 0.1); }

    /* ------------------------------ 시작과 끝 ------------------------------ */
    function buildHud() {
      if (el) return; el = document.createElement('div'); el.id = 'ride-hud'; el.innerHTML = HUD; document.body.appendChild(el); cv = $('ride-canvas'); g2 = cv.getContext('2d');
      $('ride-guns').innerHTML = GUNS.map((g, i) => `<button type="button" class="rg" data-i="${i}" style="--gc:${g.css}"><kbd>${i + 1}</kbd><b>${g.name}</b><small>${g.tag}</small><em></em><span class="rg-lv">${'<i></i>'.repeat(MAX_LV)}</span><span class="rg-part"><i></i></span></button>`).join('');
      $('ride-guns').addEventListener('click', e => { const b = e.target.closest('.rg'); if (b) select(+b.dataset.i); }); $('ride-bomb').addEventListener('click', throwBomb); $('ride-pause').addEventListener('click', pause); $('ride-continue').addEventListener('click', useCredit); $('ride-cards').addEventListener('click', e => { const b = e.target.closest('.rk'); if (b) take(+b.dataset.i); }); $('ride-cards').addEventListener('mouseover', e => { const b = e.target.closest('.rk'); if (b) focusCard(+b.dataset.i); });
      el.querySelectorAll('button').forEach(b => { b.tabIndex = -1; b.addEventListener('pointerdown', e => e.stopPropagation()); b.addEventListener('mousedown', e => e.stopPropagation()); });
    }
    // 받지 못한 모델은 코드로 만든 악마로 대신한다. 다음 출격 때 다시 시도한다
    function rigOf(kind) {
      const list = pool[kind] = pool[kind] || []; let r = list.find(q => !q.used && !(q.fallback && deps.hasRig(FOES[kind].rig || kind)));
      if (!r) { const K = FOES[kind], real = deps.makeRig(K.rig || kind); r = { rig: real || window.ApexDemonRig.createDemon(K.stand || kind, { scale: 1 }), fallback: !real && !!K.stand }; r.rig.root.visible = false; if (K.scale) r.rig.root.scale.setScalar(K.scale); root.add(r.rig.root); list.push(r); }
      r.used = true; return r;
    }
    const POOL = { psycho: 6, imp: 7, skull: 5, marauder: 5, bomber: 3, pinky: 3, gazer: 2, heavy: 2, brute: 1 };
    function crewUp() { // 고른 캐릭터가 총을 잡고, 다른 캐릭터가 운전한다
      const id = deps.heroId(), heroes = window.ApexHeroes, other = Object.keys(heroes.HEROES).find(k => k !== id);
      if (gunHero !== id) { guns.forEach(g => root.remove(g.root)); guns = GUNS.map(d => { const g = createGun(d, heroes.HEROES[id].hands); g.root.visible = false; root.add(g.root); return g; }); gunHero = id; }
      [['gunner', id, jeep.post], ['driver', other, jeep.seat]].forEach(([k, h, at]) => {
        if (crew[k] && crew[k].id === h) return; if (crew[k]) crew[k].rig.dispose(); const rig = heroes.createRig(h); if (!rig) { crew[k] = null; return; } at.add(rig.root); rig.root.position.set(0, 0, k === 'gunner' ? -0.62 : 0); crew[k] = { id: h, rig };
      });
    }
    function start(st) {
      buildHud(); stop(); stage = st; crewUp(); jeep.root.visible = true;
      Object.assign(S, {
        active: true, paused: false, phase: 'intro', t: 0, time: 0, s: window.ApexRideMap.START, speed: 0, leg: 0, legStart: 0, spawnT: 1, kills: 0, legKills: 0, eliteOut: false, elite: null, hp: st.start.hp, bombs: st.start.bombs, credits: st.start.credits,
        score: 0, combo: 0, comboT: 0, maxCombo: 0, fired: 0, hit: 0, heads: 0, blocked: 0, lv: GUNS.map(() => 1), parts: GUNS.map(() => 0), gun: 0, cd: 0, spin: 0, ramp: 0, kick: 0, recUp: 0, recSide: 0, zaps: 0, swap: 0, fire: false, flankT: 0,
        yaw: 0, pitch: 0, camYaw: 0, camPitch: 0, turnTo: null, shake: 0, hurtT: 0, dropN: 0, perks: {}, cards: null, cardT: 0, cardI: 1, cardX: 0, cardAt: 0, propHint: 3, lastHit: 0, slow: 0, warned: false, touch: null, hitMark: 0, result: null, impact: 0
      });
      root.visible = true; fuses.length = 0; S.evDone = false; S.legT = 0; events.start(st); props.start(st); showPerks(); $('ride-cards').classList.remove('open'); map.gates.forEach(g => { g.group.visible = true; }); boss.build(st.boss, map.center); guns.forEach(g => g.setLevel(1)); Object.keys(POOL).forEach(k => { const got = []; while (got.length < POOL[k]) got.push(rigOf(k)); got.forEach(r => { r.used = false; r.rig.root.visible = false; }); });
      camera.near = 0.06; camera.rotation.order = 'YXZ'; camera.updateProjectionMatrix(); document.body.classList.add('ride-mode'); $('ride-continue').classList.remove('open'); $('rt-marks').innerHTML = map.gates.map(g => `<i style="left:${g.s / map.L * 100}%"></i>`).join('');
      resize(); place(0); view(0.016, true); map.focus(S.s); syncHud(true); lock(); engineOn();
    }
    // 로딩 화면 뒤에서 처음 쓰는 셰이더를 모두 그려 둔다
    function warmList() {
      if (!warmed) { warmed = true; ['orb', 'plasma', 'missile', 'bomb', 'orb', 'orb'].map(k => takeShot(k)).forEach(giveShot); ['part', 'bomb', 'repair'].map(k => takeItem(k)).forEach(giveItem); }
      _a.copy(camera.position); _a.y -= 30; fx.warm(_a); return [root];
    }
    function stop() {
      if (!S.active) return; S.active = false; S.paused = false; foes.splice(0).forEach(release); clearShots(false); items.splice(0).forEach(giveItem); floats.length = 0; fuses.length = 0; S.cards = null; $('ride-cards').classList.remove('open'); fx.clear(); events.clear(); boss.hide(); root.visible = false; engineOff();
      document.body.classList.remove('ride-mode'); $('ride-continue').classList.remove('open'); $('fps-pause-overlay').classList.remove('open'); camera.near = 0.5; camera.rotation.order = 'XYZ'; camera.updateProjectionMatrix(); if (document.pointerLockElement) document.exitPointerLock();
    }
    function finish(win) {
      if (S.result) return; S.result = win ? 'victory' : 'wasted'; S.fire = false; S.phase = 'over'; engineOff(); if (document.pointerLockElement) document.exitPointerLock();
      const acc = S.fired ? Math.min(100, Math.round(S.hit / S.fired * 100)) : 0, pt = (acc >= 45 ? 1 : 0) + (S.credits >= stage.start.credits ? 2 : S.credits > 0 ? 1 : 0) + (S.maxCombo >= 30 ? 1 : 0), far = Math.round(clamp(S.s / map.L, 0, 1) * 100), points = Math.round(S.score / 100); deps.award(points);
      deps.onEnd({ win, grade: win ? ['B', 'A', 'S', 'S', 'S+'][pt] : (boss.B.active ? 'B' : 'C'), stage, sub: win ? `${stage.boss.name} 격파 — ${stage.boss.defeat}` : boss.B.active ? `${stage.boss.name}에게 쓰러졌습니다 — 포탄을 먼저 쏴서 막으세요` : `탈출로의 ${far}% 지점에서 쓰러졌습니다`, line: `SCORE ${S.score.toLocaleString()} · ${GUNS.map((g, i) => `${g.name} LV.${S.lv[i]}`).join(' · ')}`,
        stats: [['처치', `${S.kills}`], ['명중률', `${acc}%`], ['요격한 공격', `${S.blocked}`], ['최대 콤보', `${S.maxCombo}`], ['시간', `${String(Math.floor(S.time / 60)).padStart(2, '0')}:${String(Math.floor(S.time % 60)).padStart(2, '0')}`], ['획득', `+${points.toLocaleString()}P`]] });
      if (deps.sound.sfx) (win ? deps.sound.sfx.playVictoryFanfare : deps.sound.sfx.playDeathFlatline)();
    }

    /* ------------------------------ 조작 ------------------------------ */
    const coarse = () => matchMedia('(pointer: coarse)').matches;
    function lock() { if (coarse() || !deps.container.requestPointerLock) return; try { const p = deps.container.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
    const live = () => S.active && !S.paused && !S.result;
    function pause() { if (!live() || S.phase === 'dead') return; S.paused = true; S.fire = false; engineOff(); $('fps-pause-overlay').classList.add('open'); if (document.pointerLockElement) document.exitPointerLock(); if (deps.sound.sfx) deps.sound.sfx.playPauseClick(true); }
    function resume() { if (!S.active || !S.paused) return; S.paused = false; $('fps-pause-overlay').classList.remove('open'); lock(); if (deps.sound.sfx) deps.sound.sfx.playPauseClick(false); }
    function aim(dx, dy, k = 0.0021) { const n = k * (deps.fps.mouseSens || 1) * (aimQ && aimQ.locked ? LOCK.drag : S.help && S.help.off < 0.01 ? HELP.drag : 1); S.turnTo = null; S.yaw -= dx * n; S.pitch = clamp(S.pitch - dy * n, PITCH[0], PITCH[1]); }
    function select(i) { if (!live() || S.cards || i === S.gun || !GUNS[i]) return; S.gun = i; S.swap = 0.28; S.spin = S.ramp = 0; S.cd = Math.max(S.cd, 0.2); if (deps.sound.sfx) deps.sound.sfx.playEquipSfx(); }
    document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && live() && S.phase !== 'dead') pause(); });
    window.addEventListener('mousemove', e => { if (!live() || coarse() || S.phase === 'intro') return; if (S.cards) { if (document.pointerLockElement) slideCard(e.movementX); } else aim(e.movementX, e.movementY); });
    window.addEventListener('mousedown', e => {
      if (!live() || coarse() || (e.target.closest && e.target.closest('button'))) return; if (!document.pointerLockElement) lock(); if (S.cards) { if (e.button === 0) take(S.cardI); return; }
      if (S.phase === 'dead') { useCredit(); return; } if (S.phase === 'intro') { S.t = Math.max(S.t, 2.6); return; } if (e.button === 0) S.fire = true; if (e.button === 2) throwBomb();
    });
    window.addEventListener('mouseup', e => { if (e.button === 0) S.fire = false; }); window.addEventListener('blur', () => { S.fire = false; S.touch = null; });
    window.addEventListener('wheel', e => { if (live() && S.cards) focusCard(S.cardI + (e.deltaY > 0 ? 1 : -1)); else if (live() && S.phase !== 'intro') select((S.gun + (e.deltaY > 0 ? 1 : GUNS.length - 1)) % GUNS.length); }, { passive: true });
    window.addEventListener('contextmenu', e => { if (S.active) e.preventDefault(); });
    // 휴대폰: 화면을 끌면 조준하면서 쏜다
    window.addEventListener('pointerdown', e => { if (!live() || S.cards || e.pointerType === 'mouse' || S.touch || e.target.closest('button, #ride-continue')) return; if (S.phase === 'dead') { useCredit(); return; } S.touch = { id: e.pointerId, x: e.clientX, y: e.clientY }; S.fire = true; });
    window.addEventListener('pointermove', e => { const t = S.touch; if (!t || e.pointerId !== t.id || !live()) return; aim(e.clientX - t.x, e.clientY - t.y, 0.0055); t.x = e.clientX; t.y = e.clientY; });
    ['pointerup', 'pointercancel'].forEach(n => window.addEventListener(n, e => { if (S.touch && e.pointerId === S.touch.id) { S.touch = null; S.fire = false; } }));
    function key(e) {
      const c = e.code; if (e.repeat) return true;
      if (c === 'Escape') { S.paused ? resume() : pause(); return true; } if (S.paused) return false;
      if (S.phase === 'dead') { if (c === 'Enter' || c === 'Space') useCredit(); return true; } if (S.phase === 'intro' && (c === 'Enter' || c === 'Space')) { S.t = Math.max(S.t, 2.6); return true; }
      if (S.cards) { if (/^Digit[123]$/.test(c)) take(+c[5] - 1); else if (c === 'ArrowLeft' || c === 'KeyA') focusCard(S.cardI - 1); else if (c === 'ArrowRight' || c === 'KeyD') focusCard(S.cardI + 1); else if (c === 'Enter' || c === 'Space') take(S.cardI); return true; }
      if (/^Digit[123]$/.test(c)) select(+c[5] - 1); else if (c === 'Space' || c === 'KeyG') throwBomb(); else if (c === 'KeyP') pause(); else return false; return true;
    }

    /* ------------------------------ 위치와 시야 ------------------------------ */
    const at = (ds, d, y, out) => { map.path(S.s + ds, d, _pp); return out.set(_pp.x, y, _pp.z); };
    function place(dt) {
      const p = map.path(S.s, 0, {}); S.h = p.h; jeep.root.position.set(p.x, 0, p.z); jeep.root.rotation.y = p.h; jeep.update(dt, S.speed, clamp(map.curve(S.s) * 3, -0.4, 0.4), S.time); jeep.root.updateMatrixWorld(true);
      jeep.post.getWorldPosition(pivot); pivot.y += PIVOT_Y; core.copy(pivot); core.y -= 0.25;
    }
    function dirOf(yaw, pitch, out) { const w = S.h + yaw; return out.set(Math.sin(w) * Math.cos(pitch), Math.sin(pitch), Math.cos(w) * Math.cos(pitch)); }
    function view(dt, snap) {
      if (S.turnTo !== null) { const d = wrap(S.turnTo - S.yaw); S.yaw += d * Math.min(1, dt * 3.2); S.pitch += (0.10 - S.pitch) * Math.min(1, dt * 3); if (Math.abs(d) < 0.04) S.turnTo = null; }
      // 조준점이 상자를 벗어난 만큼 시야를 돌리고, 그 안에서는 천천히 따라간다
      const asp = Math.min(1, W / H / 1.6), bx = BOX.x * asp, road = S.phase === 'run' ? FOLLOW : 1; let ox = S.yaw * road - S.camYaw, oy = S.pitch - S.camPitch; S.camYaw += ox * Math.min(1, dt * 1.5); S.camPitch += oy * Math.min(1, dt * 1.5); ox = S.yaw - S.camYaw; oy = S.pitch - S.camPitch;
      if (Math.abs(ox) > bx) S.camYaw = S.yaw - Math.sign(ox) * bx; if (Math.abs(oy) > BOX.y) S.camPitch = S.pitch - Math.sign(oy) * BOX.y; if (snap) { S.camYaw = S.yaw; S.camPitch = S.pitch; }
      const w = S.h + S.camYaw; eye.set(pivot.x - Math.sin(w) * EYE.back, pivot.y + EYE.up, pivot.z - Math.cos(w) * EYE.back);
      const k = S.shake * S.shake * 0.09, t = S.time * 60; camera.position.copy(eye); camera.position.x += Math.sin(t * 1.7) * k; camera.position.y += Math.sin(t * 2.3) * k; fx.eye.copy(eye); camera.rotation.set(S.camPitch + S.kick * 0.10 + S.recUp * 0.35 + Math.sin(t * 1.9) * k * 0.4, w + Math.PI + Math.sin(t * 1.3) * k * 0.4, jeep.lean * 0.5 * Math.cos(S.camYaw) + Math.sin(t) * k * 0.4);
      dirOf(S.yaw + S.recSide, S.pitch + S.recUp, dir); const fov = deps.fps.baseFov || 68; if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
      if (S.phase === 'intro') introView();
      camera.updateMatrixWorld(true); frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      _a.copy(eye).addScaledVector(dir, 60).project(camera); crossX = (_a.x * 0.5 + 0.5) * W; crossY = (0.5 - _a.y * 0.5) * H;
      // 총은 조준한 곳을 향한다
      guns.forEach((q, i) => { q.root.visible = i === S.gun; }); const G = guns[S.gun], low = S.swap > 0 ? Math.sin(S.swap / 0.28 * Math.PI) * 0.5 : 0;
      _a.copy(eye).addScaledVector(dir, 40); G.root.position.copy(pivot); G.root.lookAt(_a); G.root.rotateY(Math.PI); G.root.rotateX(-low * 0.7 + S.kick * 0.28); G.root.translateZ(S.kick * 1.15); G.hands.visible = S.phase !== 'intro'; G.root.updateMatrixWorld(true); G.root.localToWorld(muzzle.copy(G.muzzle)); G.flash.visible = S.flashT > 0;
      if (crew.gunner) crew.gunner.rig.root.visible = S.phase === 'intro' && S.t < 2.9; if (crew.driver) crew.driver.rig.root.visible = true;
    }
    // 연구동을 뛰쳐나오는 지프를 앞에서 비추다가 화물칸으로 파고든다
    function introView() {
      const k = clamp((S.t - 2.1) / 0.9, 0, 1), e = k * k * (3 - 2 * k), p = map.path(17, 4.6, {}); _b.set(p.x, 1.5 + S.t * 0.35, p.z); _a.copy(_b).lerp(eye, e); const q0 = _q.copy(camera.quaternion).clone();
      camera.position.copy(_a); _c.copy(jeep.root.position); _c.y += 1.7; camera.lookAt(_c); const q1 = camera.quaternion.clone(); camera.quaternion.copy(q1).slerp(q0, e);
    }

    /* ------------------------------ 적 ------------------------------ */
    // 적은 앞이나 앞쪽 옆에서만 나온다. 뒤에서는 나오지 않는다
    const edgeAt = ds => 0.9 + (ds + 1) * Math.tan(Math.min(CONE, Math.atan(Math.tan(camera.fov * Math.PI / 360) * W / H) * VIEW)); // 앞쪽 ds 에서 옆으로 설 수 있는 한계(m)
    function spawn(kind, from) {
      const K = FOES[kind], drive = S.speed > 3 && !boss.B.active, waits = (K.mode === 'stand' || K.mode === 'gun') && drive, flank = boss.B.active || (!waits && from !== 'front'); let ds, d; const side = from === 'left' ? -1 : from === 'right' ? 1 : (Math.random() < 0.5 ? -1 : 1);
      if (waits) { ds = rnd(48, 66); d = (from === 'front' ? rnd(2, 4) : rnd(4, 7)) * side; } // 길가에서 기다린다
      else if (from === 'front') { ds = drive ? rnd(54, 70) : rnd(27, 36); d = rnd(1, 7) * side; } else { ds = drive ? rnd(...FLANK.drive) : rnd(...FLANK.hold); d = FLANK.side * side; }
      if (boss.B.active) { ds = rnd(8, 13) * side; d = rnd(17, 22); } else d = clamp(d, -edgeAt(ds), edgeAt(ds)); // 보스는 늘 오른쪽에 있으므로, 보스를 볼 때 그 양옆이 되는 곳에서 나온다
      const slot = rigOf(kind), rig = slot.rig, f = { kind, K, slot, rig, ds, d, y: K.y ? K.y + rnd(-0.3, 1) : 0, hp: K.hp, maxHp: K.hp, alive: true, t: 0, cd: K.cd ? rnd(0.8, 2) : 0, atk: 0, lock: 0, flinch: 0, flash: 0, yaw: 0, spd: 0, seed: Math.random() * 9, keepD: rnd(2.5, 6.5) * side, keepS: rnd(0.75, 1) * (boss.B.active ? side : 1), flank, passed: false, pos: V(), head: V(), st: (rig.stature || 1) * (K.scale || 1), hitN: 0 };
      rig.reset(); rig.root.visible = true; rig.root.rotation.set(0, 0, 0); at(ds, d, f.y, f.pos); rig.root.position.copy(f.pos); f.yaw = Math.atan2(core.x - f.pos.x, core.z - f.pos.z); rig.root.rotation.y = f.yaw; rig.setPose('run', { speed: 5 }); rig.update(0.016, camera, frustum); rig.root.updateMatrixWorld(true); rig.headMesh.getWorldPosition(f.head); foes.push(f);
      if (flank) { _a.copy(f.pos).setY(1); fx.dust(_a, 0xb0a490); if (S.time > S.flankT) { S.flankT = S.time + 1.2; sound('aim', f.pos); } } return f;
    }
    function release(f) { f.rig.root.visible = false; f.rig.root.rotation.set(0, 0, 0); f.rig.torsoMat.emissiveIntensity = 0; f.slot.used = false; }
    function stepFoe(f, dt) {
      const { K, rig } = f; f.t += dt; f.flash = Math.max(0, f.flash - dt * 7); f.flinch = Math.max(0, f.flinch - dt * 4); rig.torsoMat.emissive.setHex(f.fuse ? 0xff3010 : 0xffd8b0); rig.torsoMat.emissiveIntensity = f.fuse ? 1.5 + Math.sin(f.t * 50) : f.flash;
      if (!f.alive) { // 튕겨 나가며 쓰러진다
        f.dead += dt; f.vel.y -= 17 * dt; f.pos.addScaledVector(f.vel, dt); const floor = 0.15; if (f.pos.y < floor) { f.pos.y = floor; f.vel.multiplyScalar(0.4); f.vel.y = 0; } rig.root.position.copy(f.pos); rig.root.rotation.x += (-1.5 - rig.root.rotation.x) * Math.min(1, dt * 6); rig.setPose('idle', { speed: 0, flinch: 0.9 }); rig.update(dt, camera, frustum); if (f.dead > 1.25) { _a.copy(f.pos).setY(0.4); fx.dust(_a, 0x7a3a30); return false; } return true;
      }
      if (!boss.B.active && f.ds < 8 && (K.mode === 'stand' || K.mode === 'gun') && !f.passed) { f.passed = true; f.lock = f.atk = 0; } // 지나친 적은 더 싸우지 않고 멀어진다
      const v = S.speed, moving = v > 2, dist = Math.hypot(f.ds, f.d), pose = { speed: 0, aim: false, attack: 0, flinch: f.flinch, flinchSide: f.seed > 4.5 ? 1 : -1 }; let face = true, vs = 0, vd = 0;
      const toward = (ts, td, sp) => { const x = ts - f.ds, z = td - f.d, L = Math.hypot(x, z); if (L > 0.1) { const m = Math.min(sp, L / dt); vs = x / L * m; vd = z / L * m; } return L; };
      const chase = f.ds > 6 ? Math.max(K.run + (moving ? v * 0.75 : 0), K.run) : (moving ? K.chase : K.run);
      if (K.mode === 'rush' || K.mode === 'bomb') {
        const sd = f.d < 0 ? -1 : 1, L = toward(clamp(f.ds, 1.8, 2.8), sd * (Math.abs(f.ds) > 3 ? 0.6 : 1.1), chase), near = Math.abs(f.ds) < 4 && Math.abs(f.d) < 3 && L < 0.9; if (!near && Math.abs(f.ds) > 7) vd += Math.sin(f.t * 3 + f.seed) * 1.6;
        if (f.atk > 0) { const was = f.atk; f.atk += dt / 0.8; pose.attack = Math.min(1, f.atk); if (was < 0.5 && f.atk >= 0.5 && near) hurt(K.dmg, f.pos); if (f.atk >= 1) { f.atk = 0; f.cd = K.rest; } } else if (f.cd > 0) f.cd -= dt;
        else if (near) { if (K.mode === 'bomb') { f.fuse = (f.fuse || 0) + dt; if (f.fuse > 0.65) { hurt(K.dmg, f.pos); kill(f); return true; } if (f.fuse - dt <= 0) sound('fuse', f.pos); } else { f.atk = 0.001; sound('growl', f.pos); } }
      } else if (K.mode === 'dive') {
        const L = toward(0, 0, chase); f.y += ((dist < 9 ? 1.7 : 2.2 + Math.sin(f.t * 3 + f.seed) * 0.8) - f.y) * Math.min(1, dt * 3); vd += Math.sin(f.t * 4 + f.seed) * Math.min(4, L * 0.3); pose.charge = true; if (L < 1.7) { hurt(K.dmg, f.pos); kill(f, true); return true; }
      } else if (f.passed) { vs = -Math.max(v, 5);
      } else if (K.mode === 'fly' || K.mode === 'elite' || !moving || boss.B.active) { // 거리를 지키며 쏜다
        const L = toward(f.keepS * K.keep * (boss.B.active ? 0.45 : 1), boss.B.active ? 13 + Math.abs(f.keepD) * 0.5 : Math.abs(f.keepD) * Math.sign(f.d || 1), K.mode === 'fly' && moving ? K.chase + 2 : K.run); if (K.y) f.y = K.y + 0.6 + Math.sin(f.t * 1.7 + f.seed) * 0.6; if (L < 1.5 || dist < K.keep) { f.near = true; if (K.mode !== 'fly') { vs = vd = 0; } }
      } else { vs = -v; f.near = f.ds < 52; if (f.ds > 12) vd = Math.sin(f.t * 1.1 + f.seed) * 0.8; } // 길가에 선 적은 지프가 지나치면 뒤로 멀어진다
      if (K.mode !== 'rush' && K.mode !== 'bomb' && K.mode !== 'dive' && f.near && !f.passed) shoot(f, dt, pose, dist);
      if (f.flinch > 0.3 && K.mode !== 'elite') { vs = vs * 0.35 - (moving && f.ds < 6 ? 1.5 : 0); vd *= 0.35; } f.ds += vs * dt; f.d += vd * dt; if (K.mode !== 'dive') { for (const o of foes) if (o !== f && o.alive) { const x = f.ds - o.ds, z = f.d - o.d, q = x * x + z * z; if (q < 2 && q > 1e-3) { const n = (1.42 - Math.sqrt(q)) * 2.5 * dt / Math.sqrt(q); f.ds += x * n; f.d += z * n; } } }
      if (!boss.B.active && !f.passed) { f.ds = Math.max(f.ds, 1.4); const e = edgeAt(f.ds); if (Math.abs(f.d) > e) f.d += (Math.sign(f.d) * e - f.d) * Math.min(1, dt * 5); } // 밀려나도 지프 옆이나 뒤로는 넘어가지 않는다
      const old = _a.copy(f.pos); at(f.ds, f.d, f.y, f.pos); const wx = (f.pos.x - old.x) / dt, wz = (f.pos.z - old.z) / dt, sp = Math.hypot(wx, wz); f.spd += (Math.min(13, sp) - f.spd) * Math.min(1, dt * 8);
      let want = Math.atan2(core.x - f.pos.x, core.z - f.pos.z); if ((K.mode === 'rush' || K.mode === 'bomb') && sp > 4 && !f.atk && dist > 3.5) want = Math.atan2(wx, wz); f.yaw += wrap(want - f.yaw) * Math.min(1, dt * 9);
      pose.speed = f.spd; pose.aimPitch = 0.05; rig.root.position.copy(f.pos); rig.root.rotation.y = f.yaw; rig.setPose(f.spd > 0.8 ? 'run' : 'idle', pose); rig.update(dt, camera, frustum); rig.root.updateMatrixWorld(); rig.headMesh.getWorldPosition(f.head);
      if (f.ds < -46 || (f.passed && f.ds < -24)) { release(f); return null; } return true;
    }
    function shoot(f, dt, pose) {
      const K = f.K; pose.aim = true; if (K.mode === 'gun') { // 조준 고리가 다 줄어들기 전에 쏴서 막는다
        if (f.cd > 0) { f.cd -= dt; return; } if (!f.lock && foes.filter(o => o.lock > 0 && o.alive).length >= 2) return; if (!f.lock) sound('aim', f.pos); f.lock += dt / K.lock; if (f.lock >= 1) { f.lock = 0; f.cd = rnd(...K.cd); for (let i = 0; i < 3; i++) { _b.copy(core).add(_c.set(rnd(-0.7, 0.7), rnd(-0.3, 0.6), rnd(-0.7, 0.7))); fx.tracer(f.head, _b, 0xff5030, 0.08); } sound('launch', f.pos); hurt(K.dmg, f.pos); } return;
      }
      if (f.atk > 0) {
        const was = f.atk; f.atk += dt / 0.9; pose.attack = Math.min(1, f.atk); if (was < 0.5 && f.atk >= 0.5) { _b.copy(f.head); _b.y += 0.3; const elite = K.mode === 'elite'; launch({ kind: elite ? 'bomb' : K.shot, from: _b.clone(), T: elite ? 3 : K.shot === 'plasma' ? 3 : 2.7, hp: elite ? 190 : K.shot === 'plasma' ? 30 : 1, dmg: K.dmg, side: rnd(-1.5, 1.5), up: elite ? 4 : 0.8, r: elite ? 1.1 : K.shot === 'plasma' ? 0.72 : 0.6, score: elite ? 200 : 60 }); sound(elite ? 'launch' : 'orb', f.pos); } if (f.atk >= 1) { f.atk = 0; f.cd = rnd(...K.cd); } return;
      }
      f.cd -= dt; if (f.cd <= 0 && f.ds > -20 && (shots.length < AIRBORNE || K.tough || boss.B.active)) f.atk = 0.001;
    }
    function hitFoe(f, dmg, head, p, blast) {
      if (!f.alive) return; const n = dmg * (head ? 1.8 + perk('head') * 0.9 : 1); f.hp -= n; f.flash = 1; if (!f.K.tough) f.flinch = Math.min(0.8, f.flinch + 0.4); if (f.lock > 0) f.lock = Math.max(0.01, f.lock - 0.16); f.wasHead = head; number(p, n, head ? 'crit' : ''); if (!blast) fx.blood(p, 3);
      if (f.hp <= 0) kill(f); else if (deps.sound.sfx && S.time - S.lastHit > 0.06) { S.lastHit = S.time; deps.sound.sfx.playHit(head ? 'headshot' : 'body'); }
    }
    function kill(f, quiet) {
      if (!f.alive) return; f.alive = false; f.dead = 0; f.lock = 0; const wasFuse = f.kind === 'bomber'; f.fuse = 0; _a.copy(f.pos); _a.y += 0.9; fx.blood(_a, 9); _b.copy(f.pos).sub(core).setY(0).normalize(); const p = map.path(S.s, 0, {}), keep = S.speed * 0.45; f.vel = V().set(_b.x * 5 + Math.sin(p.h) * keep, 4.5, _b.z * 5 + Math.cos(p.h) * keep);
      if (f.kind === 'skull' || wasFuse) { f.dead = 9; f.rig.root.visible = false; fx.boom(_a, wasFuse ? 5.5 : 1.8); sound(wasFuse ? 'blast' : 'boom', _a); } else if (f.K.mode === 'elite') { fx.boom(_a.setY(2), 7); sound('blast', _a); S.shake = 0.6; }
      if (deps.sound.sfx) deps.sound.sfx.playEnemyDie(f.kind, deps.sound.at(f.pos));
      if (quiet) return; { const c = GUNS[S.gun].glow[S.lv[S.gun] - 1], k = f.K.tough ? 3.4 : 2.1; fx.impact(_c.copy(f.head), c, k); fx.ring(_c, c, k * fx.farK(_c), 0.26, camera.quaternion); fx.spark(_c, 0xfff0b0, f.K.tough ? 16 : 7); } S.kills++; S.legKills++; S.combo++; S.comboT = COMBO_T; S.maxCombo = Math.max(S.maxCombo, S.combo); if (f.wasHead) S.heads++; heal(perk('leech')); if (Math.random() < perk('corpse') * 0.2) fuses.push({ t: 0.12, p: f.pos.clone().setY(0.9), r: 3.6, dmg: 140 }); const sc = addScore(f.K.score); float(f.head, `+${sc}`, '#ffc815', 20);
      if (wasFuse) blast(_a.copy(f.pos).setY(0.9), 5.5, 260, true);
      if (f.K.mode === 'elite') { dropItem(f.pos, 'part'); dropItem(f.pos, 'bomb'); dropItem(f.pos, 'repair'); } else if ((S.dropN += f.K.tough ? 3 : 1) >= stage.drops.every) { S.dropN = 0; const w = { ...stage.drops.weight }; if (S.hp < 45) w.repair *= 2.5; if (S.hp > 90) w.repair *= 0.3; if (S.bombs >= stage.maxBombs) w.bomb = 0; if (S.lv.every(l => l >= MAX_LV)) w.part = 0.01; dropItem(f.pos, weighted(w)); }
    }
    const addScore = n => { const v = Math.round(n * (1 + Math.min(30, S.combo) / 10)); S.score += v; return v; };

    /* ------------------------------ 날아오는 공격 ------------------------------ */
    function takeShot(kind) { const l = shotPool[kind] = shotPool[kind] || []; const m = l.pop() || createShot(kind); m.visible = true; m.userData.kind = kind; root.add(m); return { mesh: m }; }
    function giveShot(q) { root.remove(q.mesh); (shotPool[q.mesh.userData.kind] = shotPool[q.mesh.userData.kind] || []).push(q.mesh); }
    function launch(o) { const q = Object.assign(takeShot(o.kind), o, { t: 0, maxHp: o.hp, pos: o.from.clone(), vel: V(), acc: 0, side: o.side || 0, up: o.up || 0, tilt: (o.side || rnd(-1, 1)) < 0 ? -1 : 1, near: 0, locked: false, nose: null }); q.mesh.position.copy(q.pos); q.mesh.rotation.set(0, 0, 0); q.mesh.userData.hot.visible = false; sizeShot(q, 0);
      // 쏜 자리를 지프 기준(앞, 위, 옆)으로 기억한다. 땅에 묶어 두면 달리는 지프가 지나쳐 버려, 앞에서 쏜 공격이 옆이나 뒤에서 날아온다
      if (S.phase === 'run') { _a.copy(q.from).sub(core); const f = Math.sin(S.h), g = Math.cos(S.h); q.rel = [Math.max(8, _a.x * f + _a.z * g), _a.y, _a.x * g - _a.z * f]; q.from = q.from.clone(); }
      shots.push(q); return q; }
    function sizeShot(q, k) { const [a, b] = SHOT_SIZE[q.kind]; q.ang = a + (b - a) * Math.pow(k, SHOT_GROW); q.size = q.ang * Math.max(0.8, q.pos.distanceTo(eye)); q.r = q.size * SHOT_HIT; q.mesh.scale.setScalar(q.size); }
    // 정면으로 오면 동그란 점으로 보이므로, 몸통이 늘 비스듬히 보이도록 코끝을 살짝 튼다. 너무 돌아가면 얼굴이 안 보이므로 양쪽을 다 막는다
    function faceShot(q) {
      _a.copy(eye).sub(q.pos).normalize(); _c.copy(q.vel).normalize(); const c = Math.acos(clamp(_c.dot(_a), -1, 1)), t = clamp(c, 0.62, 0.95);
      if (t !== c) { if (c < t) _b.set(-_a.z * q.tilt, -0.55, _a.x * q.tilt); else _b.copy(_c); _b.addScaledVector(_a, -_b.dot(_a)).normalize(); _c.copy(_a).multiplyScalar(Math.cos(t)).addScaledVector(_b, Math.sin(t)); }
      if (q.nose) _c.lerp(q.nose, 0.85).normalize(); // 방향이 갑자기 꺾이지 않게 한다
      q.nose = (q.nose || V()).copy(_c); q.mesh.lookAt(_b.copy(q.pos).add(_c)); q.mesh.rotateZ(Math.sin(q.t * 5 + q.tilt) * 0.22);
    }
    function stepShot(q, dt) {
      if (q.rel) { const f = Math.sin(S.h), g = Math.cos(S.h), [a, y, b] = q.rel; q.from.set(core.x + f * a + g * b, core.y + y, core.z + g * a - f * b); }
      q.t += dt; const k = q.t / q.T, e = k * (0.62 + 0.38 * k), arc = Math.sin(Math.min(1, e) * Math.PI), M = q.mesh.userData; _a.copy(core).sub(q.from).setY(0).normalize(); _b.copy(q.from).lerp(core, Math.min(1, e)); _b.x += -_a.z * q.side * arc; _b.z += _a.x * q.side * arc; _b.y += q.up * arc; _c.copy(_b).sub(q.pos); if (_c.lengthSq() > 1e-6) q.vel.copy(_c); q.pos.copy(_b); q.mesh.position.copy(_b); sizeShot(q, Math.min(1, k)); q.acc -= dt;
      if (M.flame) {
        faceShot(q); const f = 0.8 + Math.sin(q.t * 47) * 0.18 + rnd(0, 0.25); M.flame[0].scale.set(1, 1, f); M.flame[1].scale.z = f * 0.55;
        if (q.acc <= 0) { q.acc = 0.05; _b.copy(q.pos).addScaledVector(q.nose, -q.size * 1.15); _c.set(rnd(-0.4, 0.4), 0.4, rnd(-0.4, 0.4)); const blue = q.kind === 'plasma'; fx.puff(_b, _c, { size0: q.size * 0.5, size1: q.size * 1.05, life: 0.5, color: blue ? 0x9fd4ff : 0xffb040, color1: blue ? 0x4a5a86 : 0x8a8078, a: 0.8 }); }
      } else { q.mesh.rotation.x += dt * 3; q.mesh.rotation.y += dt * 2; M.band.visible = Math.sin(q.t * (6 + k * 26)) > -0.3; }
      if (k < 1) return true; hurt(q.dmg, q.from); fx.boom(_a.copy(core).addScaledVector(_b.copy(q.from).sub(core).setY(0).normalize(), 2.2), q.kind === 'bomb' ? 4 : 1.6); sound(q.kind === 'bomb' ? 'blast' : 'boom', q.pos); giveShot(q); return false;
    }
    // 조준점에 가장 가까운 공격을 찾아 표시를 조이고, 겹치면 고정한다
    function stepLock(dt) {
      let best = null, gap = 9; if (S.phase !== 'intro' && S.phase !== 'dead') shots.forEach(q => { q.off = _a.copy(q.pos).sub(eye).angleTo(dir) - q.ang * SHOT_HIT; const g = q.off - (q.locked ? 0.02 : 0); if (g < gap) { gap = g; best = q; } });
      shots.forEach(q => { const was = q.locked; q.locked = q === best && q.off < LOCK.snap + (was ? 0.012 : 0); const want = q !== best ? 0 : q.locked ? 1 : clamp(1 - (q.off - LOCK.snap) / LOCK.near, 0, 1) * 0.85; q.near += (want - q.near) * Math.min(1, dt * 16); q.mesh.userData.hot.visible = q.locked; if (q.locked && !was) { q.lockT = 0; blip(); } if (q.locked) q.lockT += dt; });
      aimQ = best && best.near > 0.02 ? best : null; if (!aimQ || !aimQ.locked || S.turnTo !== null) { help(dt); return; } S.help = null;
      _a.copy(aimQ.pos).sub(eye).normalize(); const m = Math.min(1, dt * LOCK.pull); S.yaw += wrap(Math.atan2(_a.x, _a.z) - S.h - S.yaw - S.recSide) * m; S.pitch = clamp(S.pitch + (Math.asin(_a.y) - S.pitch - S.recUp) * m, PITCH[0], PITCH[1]);
    }
    // 휴대폰: 손가락을 대고 있는 동안 조준점 가까운 표적으로 살짝 끌어당긴다. 떼거나 다른 쪽으로 밀면 풀린다
    function help(dt) {
      const was = S.help; S.help = null; if (!HELP.on || !coarse() || !S.touch || S.turnTo !== null || S.phase === 'intro' || S.phase === 'dead') return;
      let best = null, gap = HELP.near; const look = (ref, p, r) => { _c.copy(p).sub(eye); const L = _c.length(); if (L > HELP.far || L < 0.5) return; const off = _c.angleTo(dir) - r / L, g = off - (was && was.ref === ref ? 0.03 : 0); if (g < gap) { gap = g; best = { ref, off, yaw: Math.atan2(_c.x, _c.z) - S.h, pitch: Math.asin(_c.y / L) }; } };
      shots.forEach(q => look(q, q.pos, q.r)); if (!best) { // 날아오는 공격을 먼저 잡는다
        foes.forEach(f => { if (f.alive && !f.passed) look(f, _b.copy(f.pos).lerp(f.head, 0.72), 0.4 * f.st); }); items.forEach(q => { if (q.t > 0.25) look(q, q.pos, 0.85); });
        let n = 0; events.marks(p => look(`mark${n++}`, p, 0.5)); if (boss.B.active && boss.B.alive) look(boss, boss.corePos(_b), 0.4);
      }
      if (!best) return; best.off = Math.max(0, best.off); const w = 1 - best.off / HELP.near, m = Math.min(1, dt * HELP.pull * w); S.help = best;
      if (was && was.ref === best.ref) { S.yaw += wrap(best.yaw - was.yaw) * HELP.lead * w; S.pitch += (best.pitch - was.pitch) * HELP.lead * w; }
      S.yaw += wrap(best.yaw - S.yaw - S.recSide) * m; S.pitch = clamp(S.pitch + (best.pitch - S.pitch - S.recUp) * m, PITCH[0], PITCH[1]);
    }
    function blip() { // 조준이 맞았다는 짧은 신호음
      if (S.time - (S.blipT || 0) < 0.12 || !deps.sound.on()) return; const ctx = deps.sound.audio(), out = deps.sound.sfx && deps.sound.sfx.output(); if (!ctx || !out) return; S.blipT = S.time; if (deps.sound.sfx.sample && deps.sound.sfx.sample('tick', { gain: 0.8, rate: 1.25, spread: 0.02 })) return; const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
      o.type = 'square'; o.frequency.setValueAtTime(1150, t); o.frequency.setValueAtTime(1720, t + 0.035); g.gain.setValueAtTime(0.045, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.09); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.1);
    }
    function hitShot(q, dmg, p) {
      if (q.hp <= 0) return; q.hp -= dmg; if (q.hp > 0) { fx.spark(p, 0xffe080, 4); if (S.time - S.lastHit > 0.07) { S.lastHit = S.time; sound('ping', p); } return; }
      if (perk('counter')) fuses.push({ t: 0.05, p: q.pos.clone(), r: 5, dmg: 160 * perk('counter') }); const i = shots.indexOf(q); if (i >= 0) shots.splice(i, 1); giveShot(q); S.blocked++; S.comboT = Math.max(S.comboT, 1.6); const sc = addScore(q.score || 50); float(q.pos, `요격 +${sc}`, '#8fdcff', 20); const big = q.kind === 'bomb'; fx.boom(q.pos, Math.min(big ? 5 : q.kind === 'missile' ? 3.2 : 2.4, 1 + 0.3 * q.pos.distanceTo(eye)), q.kind === 'plasma' ? 0x4a9cff : 0xff8a1a); sound(big ? 'blast' : 'boom', q.pos); if (big) blast(q.pos.clone(), 5, 200, true);
    }
    function clearShots(show) { shots.splice(0).forEach(q => { if (show) { fx.boom(q.pos, 1.8); S.blocked++; addScore(50); } giveShot(q); }); }

    /* ------------------------------ 아이템 ------------------------------ */
    function takeItem(kind) { const l = itemPool[kind] = itemPool[kind] || [], m = l.pop() || createItem(kind); root.add(m.root); m.root.visible = true; return { kind, m }; }
    function giveItem(q) { root.remove(q.m.root); (itemPool[q.kind] = itemPool[q.kind] || []).push(q.m); }
    // 떨어진 아이템은 풍선처럼 떠서 지프 곁을 따라온다. 쏘지 않으면 사라진다
    function dropItem(p, kind) {
      const dx = p.x - core.x, dz = p.z - core.z, ds = dx * Math.sin(S.h) + dz * Math.cos(S.h), d = -dx * Math.cos(S.h) + dz * Math.sin(S.h), q = takeItem(kind), n = items.length; Object.assign(q, { ds, d, y: Math.max(0.8, p.y), t: 0, pos: p.clone(), ts: boss.B.active || boss.B.alive === false && S.phase === 'boss' ? rnd(-7, 7) : clamp(ds, -9, 13) + rnd(-1.5, 1.5), td: boss.B.active ? rnd(8, 12) : clamp(d, -8, 8), ty: 2.1 + (n % 3) * 0.75 });
      if (Math.hypot(q.ts, q.td) < 5.5) { const L = Math.hypot(q.ts, q.td) || 1; if (L < 0.5) q.td = 5.5; else { q.ts *= 5.5 / L; q.td *= 5.5 / L; } } items.push(q); if (deps.sound.sfx) sound('chest', p);
    }
    function stepItem(q, dt) {
      q.t += dt; const k = Math.min(1, dt * 2.6); q.ds += (q.ts - q.ds) * k; q.d += (q.td - q.d) * k; q.y += (q.ty + Math.sin(q.t * 2.4) * 0.18 - q.y) * k; at(q.ds, q.d, q.y, q.pos); q.m.root.position.copy(q.pos); q.m.root.quaternion.copy(camera.quaternion); q.m.body.rotation.y = Math.sin(q.t * 2) * 0.6; q.m.halo.scale.setScalar(1 + Math.sin(q.t * 6) * 0.08); q.m.root.visible = q.t < ITEM_T - 3 || Math.sin(q.t * 18) > -0.2;
      if (perk('magnet') && q.t > 1.1) { takeDrop(q); return true; } if (q.t < ITEM_T) return true; giveItem(q); return false;
    }
    function takeDrop(q) {
      const i = items.indexOf(q); if (i < 0) return; items.splice(i, 1); giveItem(q); const I = ITEMS[q.kind]; fx.ring(q.pos, I.hex, 1.8, 0.4, camera.quaternion); fx.spark(q.pos, I.hex, 10); addScore(100);
      if (q.kind === 'bomb') { if (S.bombs < stage.maxBombs) S.bombs++; float(q.pos, '폭탄 +1', I.css, 26); sound('chest'); } else if (q.kind === 'repair') { S.hp = Math.min(stage.start.hp, S.hp + REPAIR); float(q.pos, `수리 +${REPAIR}`, I.css, 26); if (deps.sound.sfx) deps.sound.sfx.playHeal(); } else upgrade(q.pos);
    }
    // 부품은 지금 잡고 있는 총에 들어간다. 다 올렸으면 가장 낮은 총으로 넘어간다
    function upgrade(p) {
      let i = S.gun; if (S.lv[i] >= MAX_LV) i = S.lv.indexOf(Math.min(...S.lv)); if (S.lv[i] >= MAX_LV) { addScore(1000); float(p, '최대 강화 +1000', '#ffc815', 24); return; }
      if (++S.parts[i] < NEED[S.lv[i] - 1]) { float(p, `부품 ${S.parts[i]}/${NEED[S.lv[i] - 1]}`, '#ffc815', 26); if (deps.sound.sfx) deps.sound.sfx.playPurchase(); return; }
      S.parts[i] = 0; S.lv[i]++; guns[i].setLevel(S.lv[i]); callout(`${GUNS[i].name} LV.${S.lv[i]}`, GUNS[i].up[S.lv[i] - 2], 'good'); sound('level'); S.shake = Math.max(S.shake, 0.45); S.kick = 0.24; const col = GUNS[i].glow[S.lv[i] - 1]; fx.ring(pivot, col, 5, 0.6); fx.ring(_b.copy(pivot).setY(0.3), col, 16, 0.8); for (let n = 0; n < 16; n++) { const a = n / 16 * Math.PI * 2; fx.puff(muzzle, _c.set(Math.cos(a) * 5, Math.sin(a) * 5, 0).applyQuaternion(camera.quaternion), { size0: 0.16, size1: 0.03, life: 0.5, color: col, drag: 2 }); }
    }

    /* ------------------------------ 사격 ------------------------------ */
    // 시선과 구가 만나는 거리. 없으면 -1
    function sphere(o, d, c, r) { const x = c.x - o.x, y = c.y - o.y, z = c.z - o.z, b = x * d.x + y * d.y + z * d.z; if (b < 0) return -1; const q = x * x + y * y + z * z - b * b; return q > r * r ? -1 : Math.max(0, b - Math.sqrt(r * r - q)); }
    function trace(o, d, far, reach = 0) {
      const out = [], add = (t, type, ref, more) => { if (t >= 0 && t <= far) out.push({ t, type, ref, ...more }); };
      foes.forEach(f => { if (!f.alive) return; const n = f.st, pad = Math.min(0.45, 0.012 * f.pos.distanceTo(o)), big = f.kind === 'gazer' ? 0.8 : f.kind === 'skull' ? 0.55 : 0; if (big) { add(sphere(o, d, f.head, big + pad), 'foe', f, { head: false }); return; } const h = sphere(o, d, f.head, 0.25 * n + pad); if (h >= 0) { add(h, 'foe', f, { head: true }); return; }
        let best = -1; if (f.K.wide) { _c.copy(f.pos); _c.y += 0.8; best = sphere(o, d, _c, 0.85 + pad); } else for (const k of [0.25, 0.55, 0.82]) { _c.copy(f.pos); _c.y += (f.head.y - f.pos.y) * k; const t = sphere(o, d, _c, 0.40 * n + pad); if (t >= 0 && (best < 0 || t < best)) best = t; } add(best, 'foe', f, { head: false }); });
      shots.forEach(q => add(sphere(o, d, q.pos, q.r + reach + Math.min(0.5, 0.012 * q.pos.distanceTo(o))), 'shot', q)); items.forEach(q => { if (q.t > 0.25) add(sphere(o, d, q.pos, 0.85), 'item', q); });
      props.list.forEach(q => { if (!q.m.visible) return; let t = -1; props.spheres(q, (c, r) => { const k = sphere(o, d, c, r); if (k >= 0 && (t < 0 || k < t)) t = k; }); add(t, 'prop', q); });
      { let b = null; events.zones((c, r, zone) => { const t = sphere(o, d, c, r); if (t >= 0 && (!b || t < b.t - (zone === 'body' ? 0 : 1.6) || (b.zone === 'body' && zone !== 'body' && t < b.t + 1.6))) b = { t, zone }; }); if (b) add(b.t, 'event', events, { zone: b.zone }); }
      if (boss.B.active && boss.B.alive) { let b = null; for (const [obj, r, zone] of boss.zones()) { obj.getWorldPosition(_c); const t = sphere(o, d, _c, r); if (t >= 0 && (!b || t < b.t - (zone === 'body' || zone === 'arm' ? 0 : 1.6) || (b.zone !== 'core' && zone === 'core' && t < b.t + 1.6))) b = { t, zone }; } if (b) add(b.t, 'boss', boss, { zone: b.zone }); }
      return out.sort((a, b) => a.t - b.t);
    }
    // 땅이나 건물에 닿는 거리
    function wall(o, d) { let t = 95; if (d.y < -0.001) t = Math.min(t, -o.y / d.y); if (S.s < map.L - 50) { const r = Math.abs(-d.x * Math.cos(S.h) + d.z * Math.sin(S.h)); if (r > 0.02) t = Math.min(t, 14.6 / r); } return t; }
    const bossHit = (zone, dmg, p) => solidHit('boss', zone, dmg, p);
    function solidHit(type, zone, dmg, p) { const r = (type === 'event' ? events : boss).damage(zone, dmg, p); if (r.block) { fx.spark(p, 0x8fb0ff, 3); return; } if (!r.dealt) return; number(p, r.dealt, r.weak ? 'crit' : ''); fx.spark(p, r.weak ? 0xffe060 : 0xff9a50, r.weak ? 6 : 3); S.score += Math.round(r.dealt / 10); if (deps.sound.sfx && S.time - S.lastHit > 0.07) { S.lastHit = S.time; deps.sound.sfx.playHit(r.weak ? 'headshot' : 'body'); } }
    function shot(def, lv) {
      const i = lv - 1, grow = 1 + i * 0.13, F = guns[S.gun].flash; S.fired++; S.kick = Math.min(0.24, S.kick + def.kick); S.flashT = 0.045; S.shake = Math.max(S.shake, def.shake * (0.9 + i * 0.06)); F.rotation.z = Math.random() * 6; F.scale.setScalar(rnd(0.75, 1.15) * grow * (def.id === 'hammer' ? 1.5 : 1.15)); if (def.id === 'hammer' || S.fired % 2) fx.light(muzzle, _c.set(0, 0, 0), { size0: (def.id === 'hammer' ? 1.1 : 0.6) * grow, size1: 0.2, life: 0.07, color: def.glow[i], a: 0.75 });
      const Q = aimQ && aimQ.locked && aimQ.hp > 0 ? aimQ : null, T = Q ? V().copy(Q.pos).sub(eye).normalize() : null; // 고정됐으면 그 공격으로 곧장 쏜다
      const soft = Q ? 0.35 : 1; S.recUp = Math.min(0.075, S.recUp + def.climb * soft); S.recSide = clamp(S.recSide + rnd(-1, 1) * def.sway * soft, -0.03, 0.03);
      if (def.chain) { zap(def, i, Q, T || dir.clone()); return; }
      if (deps.sound.sfx) deps.sound.sfx.playGunshot(def.sfx, def.vol + i * 0.03, false, null);
      const d = T || dir.clone(), w = S.h + S.yaw; d.x += rnd(-1, 1) * def.spread; d.y += rnd(-1, 1) * def.spread; d.z += rnd(-1, 1) * def.spread; d.normalize();
      const end = wall(eye, d), hits = trace(eye, d, end, def.reach ? def.reach[i] : 0), power = def.dmg[i] * (1 + perk('power') * 0.15), boomer = def.burst && def.burst[i] && S.fired % def.burst[i] === 0, col = boomer ? 0xff2a10 : def.glow[i]; let left = def.pierce[i] + (def.id === 'hammer' ? perk('hammer') * 2 : 0), stopAt = end, any = false, solid = null;
      for (const h of hits) {
        const p = V().copy(eye).addScaledVector(d, h.t); any = true; if (h.type === 'item') { takeDrop(h.ref); continue; } fx.impact(p, col, (def.id === 'hammer' ? 1.45 : 0.8) * grow); if (def.id === 'hammer') fx.ring(p, col, 1.2 * grow * fx.farK(p), 0.18, camera.quaternion);
        if (h.type === 'foe') { hitFoe(h.ref, power, h.head, p); shove(h.ref, def.push[i]); if (def.id === 'twister' ? lv >= 5 : perk('hammer')) h.ref.burn = 1.5; } else if (h.type === 'shot') hitShot(h.ref, power, p); else if (h.type === 'prop') hitProp(h.ref, power, p); else solidHit(h.type, h.zone, power, p);
        solid = h; if (h.type === 'boss' || h.type === 'event' || --left <= 0) { stopAt = h.t; break; }
      }
      if (any) { S.hit++; S.hitMark = 0.12; } const to = V().copy(eye).addScaledVector(d, stopAt); if (stopAt === end && end < 94) { fx.dust(to); if (def.id === 'hammer') fx.impact(to, col, 0.8 * grow); }
      if (boomer && (solid || end < 94)) { fx.boom(to, 2.6 + i * 0.2, 0xff6a10); sound('boom', to); blast(to, 2.8 + i * 0.2, power * 1.1, false, true); if (solid && solid.zone) solidHit(solid.type, solid.zone, power * 0.8, to); }
      const n = def.lines ? def.lines[i] : 1; for (let k = 0; k < n; k++) { const a = S.fired * 1.9 + k / n * Math.PI * 2, r = n > 1 ? 0.075 : 0, x = Math.cos(a) * r, y = Math.sin(a) * r; _b.copy(muzzle).add(_c.set(-Math.cos(w) * x, y, Math.sin(w) * x)); _c.multiplyScalar(4).add(to); fx.tracer(_b, _c, col, def.width[i] * (boomer ? 1.5 : 1), def.id === 'hammer' ? 0.15 + i * 0.01 : 0.075); }
      if (def.id === 'hammer') for (let k = 0; k < 3; k++) { _b.copy(eye).addScaledVector(d, 3 + k * 2.6); _b.y -= 0.32 - k * 0.07; if (3 + k * 2.6 < stopAt) fx.puff(_b, _c.set(rnd(-0.3, 0.3), 0.5, rnd(-0.3, 0.3)), { size0: 0.05, size1: 0.2 + i * 0.03, life: 0.28, color: 0xfff0d0, color1: 0xb8a898, a: 0.5 }); } // 탄이 지나간 연기
      _b.copy(pivot).y += 0.05; const big = def.id === 'hammer'; fx.puff(_b, _c.set(-Math.cos(w) * rnd(2, 3), rnd(1.8, 2.6), Math.sin(w) * rnd(2, 3)), { size0: big ? 0.075 : 0.045, size1: big ? 0.065 : 0.04, life: 0.5, color: 0xf0b830, grav: 12 }); // 튀는 탄피
    }
    function shove(f, n) { if (!n || !f.alive || f.K.mode === 'elite' || f.passed) return; const L = Math.hypot(f.ds, f.d) || 1; if (L > 45) return; f.ds += f.ds / L * n; f.d = clamp(f.d + f.d / L * n, -15, 15); }

    // 번개: 조준점 가까이의 표적 하나를 잡아 맞히고, 거기서 가까운 적과 날아오는 공격으로 옮겨붙는다
    function zap(def, i, Q, d) {
      crackle(i); const seen = new Set(), col = def.glow[i], w = def.width[i], far = Math.min(def.range, wall(eye, d)), off = (p, r) => { _a.copy(p).sub(eye); const L = _a.length(); return L > def.range ? 9 : _a.angleTo(d) - r / Math.max(1, L); };
      const mid = f => V().copy(f.pos).lerp(f.head, 0.65), where = o => (o.prop ? o.ref.pos.clone() : o.ref.K ? mid(o.ref) : o.ref.pos.clone()), power = def.dmg[i] * (1 + perk('power') * 0.15), alive = o => (o.prop ? o.ref.alive : o.ref.K ? o.ref.alive : o.ref.hp > 0);
      const all = foes.filter(f => f.alive).map(ref => ({ ref, r: 0.5 * ref.st })).concat(shots.map(ref => ({ ref, r: ref.r }))); let any = false;
      // 폭발물은 곁에 적이 있을 때만 번개가 옮겨붙는다. 직접 겨누면 언제든 맞는다
      const kegs = props.list.filter(q => q.m.visible).map(ref => ({ ref, r: 1, prop: true })), ripe = kegs.filter(o => foes.some(f => f.alive && Math.hypot(f.pos.x - o.ref.pos.x, f.pos.z - o.ref.pos.z) < o.ref.K.r * 0.8));
      items.slice().forEach(q => { if (q.t > 0.25 && off(q.pos, 0.85) < 0.03) { fx.bolt(muzzle, q.pos, col, w * 0.7); takeDrop(q); any = true; } });
      let first = Q ? { ref: Q } : null, best = def.cone[i]; if (!first) all.forEach(o => { const a = off(where(o), o.r); if (a < best) { best = a; first = o; } }); if (!first) { const h = trace(eye, d, far).find(q => q.type === 'prop'); first = (h && { ref: h.ref, prop: true }) || null; }
      let bz = null; { const direct = trace(eye, d, far).find(h => h.zone); if (direct && (!first || first.prop || best > 0.02) && !Q) { bz = direct; first = null; } }
      const hit = (ref, dmg, p) => { if (ref.m) hitProp(ref, dmg * 1.5, p); else if (ref.K) { hitFoe(ref, dmg, false, p); ref.flinch = Math.max(ref.flinch, 0.62); } else hitShot(ref, dmg, p); };
      let from = null; if (bz) { from = V().copy(eye).addScaledVector(d, bz.t); solidHit(bz.type, bz.zone, power, from); } else if (first) { from = where(first); seen.add(first.ref); hit(first.ref, power, from.clone()); }
      if (!from) { _b.copy(eye).addScaledVector(d, Math.min(far, 16)).add(_c.set(rnd(-0.6, 0.6), rnd(-0.4, 0.6), rnd(-0.6, 0.6))); fx.bolt(muzzle, _b, col, w * 0.6, 0.08); if (any) { S.hit++; S.hitMark = 0.12; } return; }
      S.hit++; S.hitMark = 0.12; S.zaps++; fx.bolt(muzzle, from, col, w * 1.5, 0.17); fx.bolt(muzzle, _b.copy(from).add(_c.set(rnd(-0.5, 0.5), rnd(-0.4, 0.5), rnd(-0.5, 0.5))), 0xffffff, w * 0.45, 0.1); fx.light(from, _c.set(0, 0, 0), { size0: (2.4 + i * 0.4) * fx.farK(from), size1: 0.6, life: 0.14, color: col, a: 0.7 }); fx.impact(from, col, 1.4 + i * 0.2); const root = from.clone(); let dmg = power; const over = perk('thunder') * 3;
      for (let n = 0; n < def.chain[i] + over; n++) { let next = null, near = def.jump[i] + over; all.concat(ripe).forEach(o => { if (seen.has(o.ref) || !alive(o)) return; const L = where(o).distanceTo(from); if (L < near) { near = L; next = o; } }); if (!next) break; const p = where(next); seen.add(next.ref); dmg *= 0.86; fx.bolt(from, p, col, w, 0.15); fx.impact(p, col, 0.8 + i * 0.12); hit(next.ref, dmg, p.clone()); from = p; }
      if (def.storm[i] && S.zaps % def.storm[i] === 0) { const top = root.clone(); top.x += rnd(-3, 3); top.y += 24; for (let k = 0; k < 3; k++) fx.bolt(top, root, col, w * 2.6, 0.26); fx.boom(root, 4, 0xffb400); fx.ring(_b.copy(root).setY(0.3), 0xfff0a0, 8, 0.4); sound('blast', root); S.shake = Math.max(S.shake, 0.5); blast(root, 4.8, power * 2.4, false, true); if (bz) solidHit(bz.type, bz.zone, power * 2.4, root); }
    }
    // 전기가 튀는 소리. 단계가 오를수록 낮고 굵어진다
    let hiss = null; function crackle(i) {
      if (!deps.sound.on()) return; if (deps.sound.sfx && deps.sound.sfx.sample && deps.sound.sfx.sample('zap', { gain: 0.62, rate: 1.1 - i * 0.05, spread: 0.1, rev: 0.06, dur: 0.34, fade: 0.2 })) return; const ctx = deps.sound.audio(), out = deps.sound.sfx && deps.sound.sfx.output(); if (!ctx || !out) return; const t = ctx.currentTime; if (!hiss) { hiss = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate); const D = hiss.getChannelData(0); for (let k = 0; k < D.length; k++) D[k] = Math.random() < 0.12 ? Math.random() * 2 - 1 : (Math.random() * 2 - 1) * 0.15; }
      const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), o = ctx.createOscillator(), og = ctx.createGain(); n.buffer = hiss; n.playbackRate.value = rnd(0.8, 1.3); f.type = 'highpass'; f.frequency.value = 1500; g.gain.setValueAtTime(0.42, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.13); n.connect(f); f.connect(g); g.connect(out); n.start(t, Math.random() * 0.2, 0.14);
      o.type = 'sawtooth'; o.frequency.setValueAtTime(rnd(260, 340) - i * 25, t); o.frequency.exponentialRampToValueAtTime(58, t + 0.12); og.gain.setValueAtTime(0.15 + i * 0.02, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.13); o.connect(og); og.connect(out); o.start(t); o.stop(t + 0.14);
    }
    // 폭발. fall: 가장자리로 갈수록 약해진다
    function blast(p, r, dmg, chain, skipBoss = true) {
      foes.slice().forEach(f => { if (!f.alive) return; const d = Math.hypot(f.pos.x - p.x, f.pos.z - p.z) - 0.4; if (d < r) hitFoe(f, dmg * (1 - 0.45 * clamp(d / r, 0, 1)), false, _a.copy(f.head).clone(), true); }); shots.slice().forEach(q => { if (q.pos.distanceTo(p) < r + q.r) hitShot(q, dmg, q.pos.clone()); });
      props.list.forEach(q => { if (q.alive && !q.fused && q.m.visible && Math.hypot(q.pos.x - p.x, q.pos.z - p.z) < r + 0.8) { q.hp -= dmg; if (q.hp <= 0) { q.fused = true; fuses.push({ t: 0.14, prop: q }); } } }); // 옆의 폭발물로 불이 옮겨붙는다
      if (!skipBoss || chain) events.blast(p, r, dmg);
      if (!skipBoss && boss.B.active && boss.B.alive && Math.hypot(p.x - boss.root.position.x, p.z - boss.root.position.z) < r + 3) bossHit('body', dmg * (chain ? 1 : 0.5), p.clone().setY(Math.max(p.y, 3)));
    }
    /* ------------------------------ 폭발물 ------------------------------ */
    function hitProp(q, dmg, p) { if (!q.alive || q.fused) return; q.hp -= dmg; fx.spark(p, 0xffd060, 4); if (q.hp <= 0) burstProp(q); else if (S.time - S.lastHit > 0.07) { S.lastHit = S.time; sound('ping', p); } }
    function burstProp(q) {
      if (!q.alive) return; q.alive = false; q.m.visible = false; const n = perk('drums'), r = q.K.r * (1 + n * 0.3), p = q.pos.clone(), kills = S.kills, far = p.distanceTo(eye);
      fx.boom(p, r * 0.85, 0xff6a10); fx.boom(_a.copy(p).setY(1.5 + r * 0.25).clone(), r * 0.5, 0xffc020); fx.ring(_b.copy(p).setY(0.3), 0xffd070, r * 1.5, 0.6); for (let i = 0; i < 10; i++) { const a = rnd(0, 6.28), v = rnd(4, 11); fx.puff(p, _c.set(Math.cos(a) * v, rnd(6, 13), Math.sin(a) * v), { size0: 0.34, size1: 0.22, life: 1.1, color: i % 2 ? 0xd8321c : 0x3a3532, grav: 20 }); }
      sound('blast', p); S.shake = Math.max(S.shake, clamp(1.1 - far / 60, 0.3, 0.9)); S.impact = Math.max(S.impact, 0.25); addScore(100); if (S.propHint > 0) S.propHint--;
      blast(p, r, q.K.dmg * (1 + n), true, false); const got = S.kills - kills; if (got >= 2) { const sc = addScore(150 * got); float(p.setY(3), `${got}명 폭파! +${sc}`, '#ff7a1a', 34); }
    }
    function stepFuses(dt) { for (let i = fuses.length - 1; i >= 0; i--) { const f = fuses[i]; f.t -= dt; if (f.t > 0) continue; fuses.splice(i, 1); if (f.prop) burstProp(f.prop); else { fx.boom(f.p, f.r * 0.75); sound('boom', f.p); blast(f.p, f.r, f.dmg, true); } } }

    /* ------------------------------ 강화 카드 ------------------------------ */
    const perk = id => S.perks[id] || 0, heal = n => { if (n && S.hp > 0) S.hp = Math.min(stage.start.hp, S.hp + n); };
    function showPerks() { $('ride-perks').innerHTML = Object.keys(S.perks).map(id => { const p = window.ApexRidePerks.get(id); return `<span style="--gc:${p.css}" title="${p.name}">${p.icon}${S.perks[id] > 1 ? `<b>${S.perks[id]}</b>` : ''}</span>`; }).join(''); }
    // 고르는 동안에는 전투가 멈춘다
    function openCards() {
      S.cards = window.ApexRidePerks.draw(S.perks, S.gun); if (!S.cards.length) { S.cards = null; sayLeg(); return; } events.quiet(); S.fire = false; S.touch = null; S.cardAt = performance.now(); S.cardX = 0; $('ride-call').className = '';
      $('ride-cards').querySelector('.rk-row').innerHTML = S.cards.map((p, i) => { const n = perk(p.id) + 1; return `<button type="button" class="rk" tabindex="-1" data-i="${i}" style="--gc:${p.css}"><kbd>${i + 1}</kbd><i>${p.icon}</i><b>${p.name}</b><span>${p.desc(n)}</span><em>${p.max > 1 ? Array.from({ length: p.max }, (_, k) => `<u class="${k < n ? 'on' : ''}"></u>`).join('') : '한 번만'}</em></button>`; }).join('');
      $('ride-cards').querySelectorAll('.rk').forEach(b => ['pointerdown', 'mousedown'].forEach(n => b.addEventListener(n, e => e.stopPropagation()))); focusCard(Math.floor(S.cards.length / 2)); $('ride-cards').classList.add('open'); sound('chest');
    }
    function focusCard(i) { if (!S.cards) return; i = clamp(i, 0, S.cards.length - 1); S.cardI = i; S.cardX = 0; [...$('ride-cards').querySelectorAll('.rk')].forEach((b, k) => b.classList.toggle('on', k === i)); }
    function slideCard(dx) { S.cardX += dx; if (Math.abs(S.cardX) > 85) focusCard(S.cardI + Math.sign(S.cardX)); }
    function take(i) {
      const p = S.cards && S.cards[i]; if (!p || S.paused || performance.now() - S.cardAt < 350) return; // 쏘던 손이 그대로 카드를 고르지 않게 잠깐 막는다
      S.perks[p.id] = perk(p.id) + 1; S.cards = null; S.safe = Math.max(S.safe || 0, 1); $('ride-cards').classList.remove('open'); showPerks(); if (p.id === 'bomber') S.bombs = Math.min(stage.maxBombs, S.bombs + 2); sound('level'); fx.ring(pivot, 0xffc815, 7, 0.6); sayLeg();
    }
    function sayLeg() { const g = stage.legs[S.leg]; if (g && g.title) callout(g.title, g.sub, g.type === 'hold' ? 'warn' : ''); window.ApexStory.cue(`leg${S.leg}`); }

    function throwBomb() {
      if (!live() || S.cards || S.phase === 'intro' || S.phase === 'dead' || S.phase === 'won' || S.bomb) return; if (S.bombs <= 0) { sound('deny'); $('ride-bomb').classList.remove('deny'); void $('ride-bomb').offsetWidth; $('ride-bomb').classList.add('deny'); return; } S.bombs--;
      const end = Math.min(45, wall(eye, dir)), h = trace(eye, dir, end).find(q => q.type !== 'item'); const to = V().copy(eye).addScaledVector(dir, h ? h.t : end), q = takeItem('bomb'); q.m.halo.visible = false; S.bomb = { q, t: 0, from: eye.clone().addScaledVector(dir, 1).setY(eye.y - 0.3), to, boss: !!h && h.type === 'boss' }; sound('slash');
    }
    function stepBomb(dt) {
      const b = S.bomb; if (!b) return; b.t += dt / BOMB.T; const k = Math.min(1, b.t); _a.copy(b.from).lerp(b.to, k); _a.y += Math.sin(k * Math.PI) * 2.2; b.q.m.root.position.copy(_a); b.q.m.body.rotation.x += dt * 14; if (k < 1) return; b.q.m.halo.visible = true; b.q.m.body.rotation.x = 0; giveItem(b.q); S.bomb = null;
      const R = BOMB.r * (1 + perk('bomber') * 0.35); fx.boom(b.to, R, 0xffb020); fx.boom(_a.copy(b.to).setY(b.to.y + 2.5), 6, 0xff5a1a); fx.ring(_a.copy(b.to).setY(0.3), 0xffe080, 26, 0.8); sound('blast', b.to); sound('barrett', b.to); S.shake = 1; S.impact = 0.6; clearShots(true); blast(b.to, R, BOMB.dmg, true, false);
    }
    function stepGun(dt) {
      const def = GUNS[S.gun], lv = S.lv[S.gun]; S.cd -= dt; S.swap = Math.max(0, S.swap - dt); S.flashT = Math.max(0, (S.flashT || 0) - dt); S.kick += -S.kick * Math.min(1, dt * 13); const back = Math.min(1, dt * 7); S.recUp -= S.recUp * back; S.recSide -= S.recSide * back;
      const want = S.fire && S.phase !== 'intro' && S.phase !== 'dead' && S.swap <= 0, spin = guns[S.gun].spin.rotation; const fast = def.id === 'twister' && perk('twister'); S.ramp = fast && want ? 1 : clamp(S.ramp + (want ? dt / 2.2 : -dt * 1.2), 0, 1); if (fast && want) S.spin = 1;
      if (def.spin) { S.spin = clamp(S.spin + (want ? dt / def.spin : -dt * 1.6), 0, 1); spin.z += S.spin * dt * (26 + S.ramp * 16); } else if (def.chain) spin.z += dt * (want ? 16 : 1.5);
      if (!want || (def.spin && S.spin < 0.7)) { S.cd = Math.max(S.cd, 0); return; } let guard = 0; while (S.cd <= 0 && guard++ < 4) { shot(def, lv); S.cd += 60 / (def.rpm[lv - 1] * (1 + (def.ramp || 0) * S.ramp * (fast ? 1.6 : 1)) * (1 + perk('rapid') * 0.15)); }
      if (guard >= 4) S.cd = Math.max(S.cd, 0);
    }

    /* ------------------------------ 피해와 이어 하기 ------------------------------ */
    function hurt(n, from, big) {
      if (!live() || S.phase === 'dead' || S.phase === 'won' || S.phase === 'intro' || S.safe > 0) return; n *= 1 - perk('armor') * 0.2; S.hp -= n; S.hurtT = 1; S.impact = Math.max(S.impact, big ? 0.9 : 0.4); S.shake = Math.max(S.shake, big ? 0.9 : 0.45); S.combo = 0; if (from) S.hurtDir = Math.atan2(from.x - core.x, from.z - core.z); if (deps.sound.sfx) deps.sound.sfx.playHit('hurt');
      if (S.hp > 0) return; S.hp = 0; S.fire = false; if (S.credits <= 0) { S.phase = 'dead'; S.t = -1; setTimeout(() => { if (S.active && S.phase === 'dead' && S.hp <= 0) finish(false); }, 900); return; } S.phase0 = S.phase; S.phase = 'dead'; S.t = 9.99; $('rc-credit').textContent = `남은 기회 ${S.credits}`; $('ride-continue').classList.add('open');
    }
    function useCredit() { if (!live() || S.phase !== 'dead' || S.t < 0 || S.t > 9.4) return; S.credits--; S.hp = stage.start.hp; S.bombs = Math.max(S.bombs, Math.min(stage.maxBombs, S.bombs + 1)); S.phase = S.phase0; S.safe = 2.5; $('ride-continue').classList.remove('open'); clearShots(true); fx.ring(core, 0xffe080, 20, 0.7); foes.forEach(f => { if (f.alive && Math.hypot(f.ds, f.d) < 12) hitFoe(f, 400, false, f.head.clone(), true); }); sound('nova'); if (!document.pointerLockElement) lock(); }

    /* ------------------------------ 진행 ------------------------------ */
    function flow(dt) {
      if (S.phase === 'intro') { S.speed += (9 - S.speed) * Math.min(1, dt * (S.t < 0.35 ? 0.6 : 2.2)); if (S.t > 0.5 && S.t - dt <= 0.5) sound('boom'); if (S.t >= 3.05) { S.phase = 'run'; enterLeg(0); } return; }
      if (S.phase === 'boss' || S.phase === 'won') { S.speed += (stage.boss.speed * (S.phase === 'won' ? 0.5 : 1) - S.speed) * Math.min(1, dt); if (S.phase === 'won' && S.t > 5.2) finish(true); return; } if (S.phase !== 'run') return;
      const g = stage.legs[S.leg]; if (!g) { if (S.speed < 10) S.speed += dt * 3; if (S.s > map.L - 24) { S.phase = 'boss'; S.t = 0; foes.forEach(f => f.alive && kill(f, true)); events.clear(); boss.start(); callout(stage.boss.name, stage.boss.hint, 'warn'); window.ApexStory.boss(stage.no); S.turnTo = -Math.PI / 2 + 0.25; if (deps.sound.sfx) deps.sound.sfx.playBossArrival(); } return; }
      S.legT += dt; if (g.event && !S.evDone && (g.type === 'hold' ? S.legT > 4.5 : S.s - S.legStart > g.len * g.event.at && S.legT > 2.8)) { S.evDone = true; events.begin(g.event.kind, S.leg, g.event.hp); }
      if (g.type === 'drive') { const nx = stage.legs[S.leg + 1], rest = S.legStart + g.len - S.s, max = nx && nx.type === 'hold' ? Math.sqrt(2 * 5 * Math.max(0, rest)) + 0.25 : 99, to = Math.min(g.speed, max); S.speed += clamp(to - S.speed, -9 * dt, 4 * dt); if (rest <= 0.15) { enterLeg(S.leg + 1); return; } }
      else { S.speed = Math.max(0, S.speed - 8 * dt); if (g.elite && !S.eliteOut && S.legKills >= g.kills * 0.4) { S.eliteOut = true; S.elite = spawn(g.elite, 'front'); sound('roar', S.elite.pos); callout('거대 오우거', '던지는 바위도 쏴서 부술 수 있습니다', 'warn'); }
        if (S.legKills >= g.kills && (!S.elite || !S.elite.alive)) { const q = map.gates.find(o => o.group.visible && o.s > S.s); if (q) { q.group.visible = false; _a.copy(q.group.position).setY(1); [-4, 0, 4].forEach(n => { at(q.s - S.s, n, 1.2, _b); fx.boom(_b, 6); }); sound('blast', _a); S.shake = 0.8; foes.slice().forEach(f => { if (f.alive && f.ds > 2 && f.ds < 18) kill(f); }); } callout('돌파!', '', 'good'); enterLeg(S.leg + 1); return; } }
      S.spawnT -= dt; const alive = foes.filter(f => f.alive && !f.passed).length; if (S.spawnT <= 0 && alive < (events.busy && g.type === 'drive' ? Math.ceil(g.max * 0.6) : g.max) && !(g.type === 'drive' && S.legStart + g.len - S.s < 14)) { S.spawnT = g.every * rnd(0.75, 1.25); const w = { ...g.foes }, rush = foes.filter(f => f.alive && melee(f.K)).length; Object.keys(w).forEach(k => { if ((melee(FOES[k]) && rush >= (g.melee || MELEE)) || foes.filter(f => f.alive && f.kind === k).length >= POOL[k]) delete w[k]; }); if (Object.keys(w).length) spawn(weighted(w), pick(g.from)); }
    }
    function enterLeg(i) { events.leave(); S.evDone = false; S.legT = 0; S.leg = i; S.legStart = S.s; S.legKills = 0; S.eliteOut = false; S.elite = null; S.spawnT = Math.min(S.spawnT, 0.6); if (i && stage.legs[i - 1].card) S.cardT = 0.8; else sayLeg(); }
    function update(raw) {
      if (!S.active || S.paused) return; if (S.cards) { if (!S.result) engineStep(); return; } const dead = S.phase === 'dead', dt = raw * (dead ? 0.12 : S.phase === 'won' && S.t < 1.2 ? 0.35 : 1); S.time += dt; S.t += dead ? 0 : dt; S.safe = Math.max(0, (S.safe || 0) - dt);
      if (dead && S.t >= 0) { S.t = Math.max(0, S.t - raw); $('rc-num').textContent = Math.max(0, Math.ceil(S.t) - 1); if (S.t <= 0) { $('ride-continue').classList.remove('open'); S.credits = 0; finish(false); } }
      S.shake = Math.max(0, S.shake - raw * 2.4); S.hurtT = Math.max(0, S.hurtT - raw * 1.9); S.impact = Math.max(0, S.impact - raw * 3); S.hitMark = Math.max(0, S.hitMark - raw); S.comboT -= dt; if (S.comboT <= 0) S.combo = 0;
      if (S.cardT > 0 && S.phase === 'run') { S.cardT -= dt; if (S.cardT <= 0) { openCards(); if (S.cards) return; } }
      flow(dt); if (S.result && !root.visible) return; S.s += S.speed * dt; place(dt); view(dt, false); if (S.result) S.fire = false; stepGun(dt); stepBomb(dt); stepFuses(dt); props.update(S.s, S.time); events.step(dt, S);
      for (let i = foes.length - 1; i >= 0; i--) { const f = foes[i]; if (!f) continue; if (f.burn > 0 && f.alive) { f.burn -= dt; f.hp -= 60 * dt; if (Math.random() < 0.3) fx.light(f.head, _c.set(0, 1.5, 0), { size0: 0.6, size1: 0.1, life: 0.3, color: 0xff7020 }); if (f.hp <= 0) kill(f); } const r = stepFoe(f, dt), k = foes.indexOf(f); if (!r && k >= 0) { if (r === false) release(f); foes.splice(k, 1); } }
      for (let i = shots.length - 1; i >= 0; i--) if (shots[i] && !stepShot(shots[i], dt)) shots.splice(i, 1); for (let i = items.length - 1; i >= 0; i--) if (!stepItem(items[i], dt)) items.splice(i, 1);
      stepLock(dt);
      if (boss.root) { boss.root.visible = S.s > map.L - 170; if (boss.root.visible) boss.update(dt, camera, frustum); }
      ['gunner', 'driver'].forEach(k => { const c = crew[k]; if (c && c.rig.root.visible) { c.rig.setPose(k === 'driver' ? 'crouch' : 'idle', { aim: k === 'gunner', speed: 0 }); c.rig.update(dt, camera, null); } });
      if (S.speed > 3) { S.dustT = (S.dustT || 0) - dt; if (S.dustT <= 0) { S.dustT = 0.07; [-0.95, 0.95].forEach(x => { at(-2.4, x, 0.25, _a); fx.puff(_a, _c.set(rnd(-0.5, 0.5), 0.9, rnd(-0.5, 0.5)), { size0: 0.3, size1: 1.7, life: 0.75, color: 0xa89a86, a: 0.45, drag: 1 }); }); } }
      map.focus(S.s, fx, dt); fx.update(dt, H * (deps.pixelRatio ? deps.pixelRatio() : 1)); if (!S.result) engineStep(); syncHud(); draw(raw);
    }

    /* ------------------------------ HUD ------------------------------ */
    function resize() { W = innerWidth; H = innerHeight; DPR = Math.min(2, devicePixelRatio || 1); if (cv) { cv.width = W * DPR; cv.height = H * DPR; } } window.addEventListener('resize', resize);
    const last = {}; function put(id, v, fn) { if (last[id] === v) return; last[id] = v; fn($(id) || el, v); }
    const text = (n, v) => { n.textContent = v; }, wide = (n, v) => { n.style.width = `${v}%`; };
    let callT = 0; function callout(t, s, tone = '') { if (!t || !el) return; const c = $('ride-call'); c.firstElementChild.textContent = t; c.lastElementChild.textContent = s || ''; c.className = ''; void c.offsetWidth; c.className = `on ${tone}`; clearTimeout(callT); callT = setTimeout(() => { c.className = ''; }, 2600); }
    function syncHud(all) {
      if (all) Object.keys(last).forEach(k => delete last[k]); put('rs-val', S.score, (n, v) => text(n, v.toLocaleString())); put('rs-combo', S.combo > 1 ? `${S.combo} COMBO ×${(1 + Math.min(30, S.combo) / 10).toFixed(1)}` : '', text); put('rh-val', Math.ceil(S.hp), text); put('rh-fill', Math.round(S.hp / stage.start.hp * 100), wide); put('ride-hp', S.hp <= 30, (n, v) => n.classList.toggle('low', v)); put('rh-credit', '♥'.repeat(S.credits), (n, v) => text(n, v ? `이어 하기 ${v}` : '마지막 기회')); put('rb-val', S.bombs, text); put('ride-bomb', S.bombs > 0, (n, v) => n.classList.toggle('empty', !v)); put('ride-hurt', Math.round(S.hurtT * 20), (n, v) => { n.style.opacity = v / 20; });
      const g = stage.legs[S.leg], B = boss.B, fight = B.active || S.phase === 'won'; put('ride-top', fight ? 'boss' : g && g.type === 'hold' && S.phase === 'run' ? 'hold' : '', (n, v) => { n.className = v; }); put('rt-label', fight ? stage.boss.name : g && g.type === 'hold' ? `남은 적 ${Math.max(0, g.kills - S.legKills)}${S.elite && S.elite.alive ? ' + 오우거' : ''}` : `광장까지 ${Math.max(0, Math.round(map.L - S.s))}m`, text); put('rt-fill', Math.round((fight ? B.hp / B.maxHp : clamp(S.s / map.L, 0, 1)) * 1000) / 10, wide);
      const list = $('ride-guns').children; GUNS.forEach((d, i) => { const n = list[i]; put(`g${i}`, `${S.lv[i]}|${S.parts[i]}|${i === S.gun}`, () => { n.classList.toggle('on', i === S.gun); n.querySelector('em').textContent = S.lv[i] >= MAX_LV ? 'MAX' : `부품 ${S.parts[i]}/${NEED[S.lv[i] - 1]}`; [...n.querySelector('.rg-lv').children].forEach((q, k) => q.classList.toggle('on', k < S.lv[i])); n.querySelector('.rg-part i').style.width = `${S.lv[i] >= MAX_LV ? 100 : S.parts[i] / NEED[S.lv[i] - 1] * 100}%`; }); });
    }
    const float = (p, t, c, size) => { floats.push({ p: p.clone(), t, c, size, life: 0 }); if (floats.length > 40) floats.shift(); };
    const number = (p, n, crit) => { const l = floats[floats.length - 1]; if (l && l.num !== undefined && l.life < 0.1 && l.p.distanceTo(p) < 1.2) { l.num += n; l.t = `${Math.round(l.num)}`; if (crit) { l.c = '#ffc815'; l.size = 30; } return; } float(p, `${Math.round(n)}`, crit ? '#ffc815' : '#ffffff', crit ? 30 : 21); floats[floats.length - 1].num = n; };
    const _s = V(); function screen(p) { _s.copy(p).project(camera); return { x: (_s.x * 0.5 + 0.5) * W, y: (0.5 - _s.y * 0.5) * H, on: _s.z < 1 && Math.abs(_s.x) < 1 && Math.abs(_s.y) < 1, behind: _s.z >= 1 }; }
    // 옆에서 나온 적: 머리 위에 표시를 달고, 그쪽 화면 끝에 경고를 띄운다. 화면 밖에 있으면 가까이 올 때까지 계속 알린다
    function flankMark(f, p, sides, label, u) {
      const show = p.on ? clamp((FLANK.warn - f.t) * 3, 0, 1) : 1; if (show <= 0) return; const rel = wrap(Math.atan2(f.pos.x - eye.x, f.pos.z - eye.z) - S.h - S.camYaw), k = rel > 0 ? 'left' : 'right'; if (!p.on) sides[k] = Math.max(sides[k], show); // 화면 안에 보이는 적은 머리 위 느낌표로만 알린다
      if (p.on) label('!', p.x, p.y - 34 * u, 34 * u, '#ff7a1a', show);
    }
    function drawFlanks(c, sides, label, u, ink) {
      ['left', 'right'].forEach(k => {
        const a = sides[k]; if (a <= 0) return; const s = k === 'left' ? -1 : 1, x0 = s < 0 ? 0 : W, y = H * 0.27, beat = 0.5 + Math.sin(S.time * 11) * 0.5, g = c.createLinearGradient(x0, 0, x0 - s * W * 0.13, 0);
        g.addColorStop(0, `rgba(255, 90, 20, ${a * (0.3 + beat * 0.3)})`); g.addColorStop(1, 'rgba(255, 90, 20, 0)'); c.fillStyle = g; c.fillRect(s < 0 ? 0 : W * 0.87, 0, W * 0.13, H);
        for (let i = 0; i < 3; i++) { const x = x0 - s * (34 + i * 26) * u, z = 17 * u; c.beginPath(); c.moveTo(x - s * z * 0.5, y - z); c.lineTo(x + s * z * 0.5, y); c.lineTo(x - s * z * 0.5, y + z); c.globalAlpha = a * (0.45 + 0.55 * Math.max(0, Math.sin(S.time * 11 - (2 - i) * 1.1))); c.lineWidth = 14 * u; c.strokeStyle = ink; c.stroke(); c.lineWidth = 8 * u; c.strokeStyle = '#ff7a1a'; c.stroke(); } c.globalAlpha = 1;
        label(s < 0 ? '왼쪽 접근!' : '오른쪽 접근!', x0 - s * 78 * u, y + 46 * u, 27 * u, '#ffc815', a);
      });
    }
    function draw(dt) {
      const c = g2; c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, W, H); if (S.phase === 'intro' || S.result) return; const u = Math.min(W, H * 1.7) / 1280 * 0.5 + 0.5, font = 'Bangers, "Black Han Sans", sans-serif', ink = '#0d0b0a'; c.lineJoin = 'round'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const label = (t, x, y, size, col, a = 1) => { c.globalAlpha = a; c.font = `${size}px ${font}`; c.lineWidth = size * 0.26; c.strokeStyle = ink; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); c.globalAlpha = 1; }, ringAt = (x, y, r, col, w = 3) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.lineWidth = w + 3; c.strokeStyle = ink; c.stroke(); c.lineWidth = w; c.strokeStyle = col; c.stroke(); }, focal = H * 0.5 * camera.projectionMatrix.elements[5], edges = [];
      const edge = (p, col, size) => { const rel = wrap(Math.atan2(p.x - eye.x, p.z - eye.z) - S.h - S.camYaw); edges.push({ rel, col, size }); };
      shots.forEach(q => {
        const p = screen(q.pos), k = q.t / q.T; if (!p.on) { edge(q.pos, '#ff4b3a', 20); return; } const r = Math.max(16, q.ang * focal * 0.95), n = q.near, danger = k > 0.62;
        // 남은 시간: 고리가 닫히면 맞는다
        c.beginPath(); c.arc(p.x, p.y, r + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, k)); c.lineWidth = 6; c.strokeStyle = ink; c.stroke(); c.lineWidth = 3; c.strokeStyle = danger ? '#ff3b2a' : '#ffb020'; c.stroke();
        // 조준점이 다가갈수록 네 모서리가 돌면서 조여든다
        if (n > 0.03) {
          const snap = q.locked ? Math.max(0, 1 - q.lockT / 0.16) : 0, R = r + 14 + (1 - n) * 80 + snap * 16, L = 11 + r * 0.22, rot = (1 - n) * 1.3; c.save(); c.translate(p.x, p.y); c.rotate(rot); c.globalAlpha = Math.min(1, 0.2 + n); c.lineCap = 'round';
          [[ink, 9], [q.locked ? '#ff3b2a' : '#ffe27a', q.locked ? 5 : 4]].forEach(([col, w]) => { c.beginPath(); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => { c.moveTo(sx * R, sy * (R - L)); c.lineTo(sx * R, sy * R); c.lineTo(sx * (R - L), sy * R); }); c.lineWidth = w; c.strokeStyle = col; c.stroke(); }); c.restore(); c.lineCap = 'butt'; c.globalAlpha = 1;
          if (q.locked) label('조준!', p.x, p.y + R + 20 * u, 24 * u * (1 + snap * 0.5), '#ff5a3a');
        }
        if (q.maxHp > 50) { const w = 64, y = p.y - r - 34; c.fillStyle = ink; c.fillRect(p.x - w / 2 - 2, y - 2, w + 4, 10); c.fillStyle = '#ff7a1a'; c.fillRect(p.x - w / 2, y, w * Math.max(0, q.hp / q.maxHp), 6); }
      });
      const flanks = { left: 0, right: 0 };
      foes.forEach(f => { if (!f.alive || f.passed) return; const p = screen(f.head); if (f.flank && (!p.on || f.t < FLANK.warn)) flankMark(f, p, flanks, label, u); if (!p.on) { if (Math.hypot(f.ds, f.d) < 30 && (!f.flank || f.lock > 0)) edge(f.pos, f.lock > 0 ? '#ff4b3a' : '#ffc815', f.lock > 0 ? 19 : 13); return; } if (f.lock > 0) { ringAt(p.x, p.y, 13 + (1 - f.lock) * 44, f.lock > 0.6 ? '#ff3b2a' : '#ffc815', 3.5); label('!', p.x, p.y - 34 * u, 26 * u, '#ff4b3a'); } if (f.K.tough) { const w = f.K.mode === 'elite' ? 110 : 64; c.fillStyle = ink; c.fillRect(p.x - w / 2 - 3, p.y - 58, w + 6, 14); c.fillStyle = '#ff4b3a'; c.fillRect(p.x - w / 2, p.y - 55, w * f.hp / f.maxHp, 8); } });
      // 터뜨릴 만한 폭발물: 곁에 적이 있으면 알려 준다. 처음 몇 개는 늘 알려 준다
      props.list.forEach(q => { if (!q.m.visible) return; const far = q.pos.distanceTo(eye); if (far > 60 || far < 5) return; const n = foes.filter(f => f.alive && Math.hypot(f.pos.x - q.pos.x, f.pos.z - q.pos.z) < q.K.r * 0.8).length; if (!n && S.propHint <= 0) return; const p = screen(_b.copy(q.pos).setY(q.kind === 'truck' ? 3.8 : 2.7)); if (p.on) label(n ? '쏴서 터뜨리세요!' : q.K.name, p.x, p.y - 8, (n ? 23 + Math.sin(S.time * 12) * 2 : 18) * u, n ? '#ff7a1a' : '#ffe0a0'); });
      items.forEach(q => { const p = screen(q.pos), I = ITEMS[q.kind]; if (!p.on) { edge(q.pos, I.css, 17); return; } if (q.t > 0.25) label(I.name, p.x, p.y - 0.95 * focal / q.pos.distanceTo(eye) - 10, 20 * u, I.css); });
      if (boss.B.active && boss.B.alive) { const p = screen(boss.corePos(_b)); if (!p.on) edge(_b, '#ff7a1a', 24); else if (boss.B.charge) { const C = boss.B.charge, k = 1 - boss.B.t / C.T, R = 64 * u; ringAt(p.x, p.y, R + k * 60, '#ff3b2a', 5); c.beginPath(); c.arc(p.x, p.y, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, C.got / C.need)); c.lineWidth = 10; c.strokeStyle = '#4ade80'; c.stroke(); label('핵을 쏘세요', p.x, p.y - R - 26, 26 * u, '#ffc815'); } else if (boss.B.open > 0 || boss.B.stagger > 0) label('약점!', p.x, p.y - 46 * u, 26 * u, '#ffc815', 0.7 + Math.sin(S.time * 14) * 0.3); }
      // 구간 사건: 쏴야 할 부위와 체력
      events.marks((q, t) => { const p = screen(q); if (!p.on) { edge(q, '#ffc815', 20); return; } const r = (0.95 * focal / q.distanceTo(eye)) * (1 + Math.sin(S.time * 9) * 0.08); ringAt(p.x, p.y, Math.max(14, r), '#ffc815', 4); label(t, p.x, p.y - Math.max(14, r) - 16 * u, 24 * u, '#ffc815'); });
      const eb = events.bar(); if (eb) { const w = 300 * u, x = W / 2 - w / 2, y = Math.max(92, H * 0.125); label(eb.name, W / 2, y - 2, 22 * u, '#ffc815'); c.fillStyle = ink; c.fillRect(x - 3, y + 14 * u, w + 6, 14); c.fillStyle = '#ff7a1a'; c.fillRect(x, y + 14 * u + 3, w * eb.k, 8); }
      drawFlanks(c, flanks, label, u, ink);
      // 화면 밖의 적과 아이템은 가장자리 화살표로 알린다
      edges.sort((a, b) => a.size - b.size).forEach(({ rel, col, size }) => { const a = Math.PI / 2 + rel, rx = W * 0.44, ry = H * 0.36, x = W / 2 + Math.cos(a) * rx, y = H / 2 - Math.sin(a) * ry * 0.95; c.save(); c.translate(x, y); c.rotate(-a); c.beginPath(); c.moveTo(size, 0); c.lineTo(-size * 0.6, size * 0.75); c.lineTo(-size * 0.2, 0); c.lineTo(-size * 0.6, -size * 0.75); c.closePath(); c.lineWidth = 6; c.strokeStyle = ink; c.stroke(); c.fillStyle = col; c.fill(); c.restore(); });
      if (S.hurtT > 0.05 && S.hurtDir !== undefined) { const rel = wrap(S.hurtDir - S.h - S.camYaw), a = -Math.PI / 2 - rel; c.globalAlpha = S.hurtT; c.beginPath(); c.arc(W / 2, H / 2, H * 0.3, a - 0.28, a + 0.28); c.lineWidth = 16; c.strokeStyle = '#ff2a1a'; c.stroke(); c.globalAlpha = 1; }
      for (let i = floats.length - 1; i >= 0; i--) { const f = floats[i]; f.life += dt; const T = f.num !== undefined ? 0.55 : 0.95; if (f.life > T) { floats.splice(i, 1); continue; } const p = screen(f.p), k = f.life / T; if (p.on) label(f.t, p.x, p.y - 18 - k * 46, f.size * u * (1 + Math.max(0, 0.35 - k * 3)), f.c, k > 0.6 ? (1 - k) / 0.4 : 1); }
      // 조준점
      const x = crossX, y = crossY, on = aimQ && aimQ.locked, def = GUNS[S.gun], R = def.chain ? def.cone[S.lv[S.gun] - 1] * focal : (def.spin ? 17 + S.ramp * 9 : 22) * u + S.kick * 90; if (def.chain) c.setLineDash([14, 9]); ringAt(x, y, R, on ? '#ff3b2a' : def.css, on ? 4 : 3); c.setLineDash([]); /* 번개포의 고리는 알아서 잡는 범위다 */ c.fillStyle = ink; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill();
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; c.beginPath(); c.moveTo(x + Math.cos(a) * (R - 6), y + Math.sin(a) * (R - 6)); c.lineTo(x + Math.cos(a) * (R + 7), y + Math.sin(a) * (R + 7)); c.lineWidth = 6; c.strokeStyle = ink; c.stroke(); c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke(); } if (S.hitMark > 0) for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; c.beginPath(); c.moveTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); c.lineTo(x + Math.cos(a) * 18, y + Math.sin(a) * 18); c.lineWidth = 3; c.strokeStyle = '#ff4b3a'; c.stroke(); }
    }

    return { S, start, stop, update, launch, key, pause, resume, warmList, boss, foes, shots, items, props, events, take, HELP, get active() { return S.active; }, get paused() { return S.paused; }, get core() { return core; }, get eye() { return eye; }, aimAt(p) { _a.copy(p).sub(eye).normalize(); S.yaw = S.camYaw + wrap(Math.atan2(_a.x, _a.z) - S.h - S.camYaw); S.pitch = clamp(Math.asin(_a.y), PITCH[0], PITCH[1]); }, select, throwBomb, useCredit };
  }
  window.ApexRideRun = { createRideRun, FOES };
})();
