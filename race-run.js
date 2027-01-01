/* =========================================================================
   RACE RUN — 레이싱 스테이지의 진행: 차 선택 → 카운트다운 → 철문까지 탈출 → 결과
   - ride-run.js 와 같은 규격(active, paused, S, core, start, stop, update, key, pause, resume, warmList)이라 game.js 가 똑같이 다룬다.
   - 내구도가 바닥나기 전에 철문에 닿으면 이긴다. 내구도·총격·꼬챙이는 race-combat.js 가 계산하고, 여기서는 그 결과(C.out)를 소리와 효과로 바꾼다.
   - 규칙은 race-rules.js, 상대 운전은 race-ai.js, 장애물은 race-events.js, 물리는 race-physics.js, 소리는 race-sound.js, 화면 표시는 race-hud.js 가 맡고 여기서 이어 붙인다.
   - 제한 시간·추격자는 스테이지 파일의 race 에서, 다리와 장애물 자리는 track 에서 읽는다.
   ========================================================================= */
(() => {
  'use strict';
  // 카메라. C 키로 바꾼다. back·up: 정지했을 때의 거리와 높이, ahead: 차보다 얼마나 앞을 보는지, far: 최고속도에서 더해지는 비율
  const CAMS = [{ name: '위에서 보기', fov: 36, back: 16, up: 36, ahead: 2.5, far: 0.2 }, { name: '더 높은 시점', fov: 36, back: 14, up: 48, ahead: 2.5, far: 0.2 }, { name: '비스듬한 시점', fov: 42, back: 20, up: 15, ahead: 8, far: 0.25 }], TURN = 3.4, SLIP = 0.35;
  const COUNT = 3.5, GHOST = 1.8, SAVE = 'apex-escape-best', VIEW = 'apex-race-camera'; // COUNT: 출발까지의 시간, GHOST: 복귀한 뒤 부딪히지 않는 시간 (초)
  const KEYS = { ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'drift', ShiftLeft: 'turbo', ShiftRight: 'turbo' }, STAB = ['KeyF', 'KeyJ'];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k, $ = id => document.getElementById(id);

  /* deps: { scene, camera, map, award(points), onEnd(report), sound:{ sfx, fx(name, dist, pos), audio(), on() } } */
  function createRaceRun(deps) {
    const { scene, camera, map } = deps, { CARS, TUNE, get: carOf } = window.ApexRaceCars, P = window.ApexRacePhysics, { SPIKE } = window.ApexRaceCombat, Rules = window.ApexRaceRules, AI = window.ApexRaceAI, V = () => new THREE.Vector3();
    const S = { active: false, paused: false, result: null, impact: 0, phase: 'select' }, core = V(), look = V(), mine = {}, theirs = new Map(), held = new Set(), _a = V(), _b = V();
    let root = null, fx = null, dust = null, smokeT = 0, skid = null, hud = null, arrow = null, track = null, stage = null, cfg = null, race = null, events = null, view3 = null, viewOf = null, fight = null, shots = null, me = null, actors = [], carId = 'police', cam = 0;
    const sound = window.ApexRaceSound.createRaceSound(deps.sound), touch = () => window.ApexTouch.on(), live = () => S.active && !S.paused && !S.result;
    const ro = w => { const k = (w.charCodeAt(w.length - 1) - 0xac00) % 28; return w + (k && k !== 8 ? '으로' : '로'); }; // 받침에 맞는 조사
    const best = v => { try { if (v !== undefined) localStorage.setItem(SAVE, String(v)); return +localStorage.getItem(SAVE) || 0; } catch (e) { return 0; } };

    function build() {
      if (root) return; root = new THREE.Group(); root.visible = false; scene.add(root); fx = window.ApexRideKit.createFX(root); shots = window.ApexRaceCombat.createView(root); dust = window.ApexRaceWasteland.createDust(); root.add(dust.mesh); try { cam = (+localStorage.getItem(VIEW) || 0) % CAMS.length; } catch (e) {} skid = createSkids(root);
      CARS.forEach(c => { mine[c.id] = model(c); }); arrow = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.75, 4).rotateX(Math.PI), window.ApexRideKit.glowMat(0xffd23f, 1.2)); arrow.visible = false; root.add(arrow);
      hud = window.ApexRaceHud.createHud({ cars: CARS, held, onPick: select, onGo: begin, onBack: () => S.phase === 'race' && live() && respawn(me), onPause: pause, onStab: stab });
    }
    function model(spec, tint) { const m = window.ApexRaceModels.createModel(spec, tint); m.root.visible = false; m.root.rotation.order = 'YXZ'; root.add(m.root); return m; }
    // 바퀴 자국: 정해진 수의 띠를 모든 차가 돌려 쓴다
    function createSkids(parent) {
      const MAX = 1600, g = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array(MAX * 12), 3), idx = []; pos.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < MAX; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); g.setAttribute('position', pos); g.setIndex(idx);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x140d09, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.frustumCulled = false; m.renderOrder = 1; parent.add(m); let n = 0;
      return {
        add(last, k, x, y, z, rx, rz) { const w = 0.19, now = [x - rx * w, y + 0.05, z - rz * w, x + rx * w, y + 0.05, z + rz * w], p = last[k]; if (p && Math.hypot(now[0] - p[0], now[2] - p[2]) < 0.35) return; if (p) { pos.array.set(p, n * 12); pos.array.set(now, n * 12 + 6); n = (n + 1) % MAX; pos.needsUpdate = true; } last[k] = now; },
        clear() { pos.array.fill(0); pos.needsUpdate = true; n = 0; }
      };
    }
    const actor = (car, m, info) => ({ car, model: m, marks: [null, null], v: { pitch: 0, bank: 0, roll: 0, squat: 0, dust: 0 }, vf0: 0, ...info });

    /* ------------------------------ 시작과 끝 ------------------------------ */
    function start(st) {
      build(); stop(); stage = st; cfg = st.race; track = map.track; if (viewOf !== track) { if (view3) view3.dispose(); view3 = window.ApexRaceEvents.createView(track, root); viewOf = track; hud.map(track); }
      Object.assign(S, { active: true, paused: false, result: null, impact: 0, time: 0, shake: 0, t: 0, warned: false, tick: 0 }); held.clear(); root.visible = true; events = window.ApexRaceEvents.createEvents(track);
      camera.fov = CAMS[0].fov; camera.near = 1; camera.updateProjectionMatrix(); document.body.classList.add('race-mode'); choose();
    }
    function stop() {
      if (!S.active) return; S.active = false; S.paused = false; held.clear(); fx.clear(); shots.clear(); skid.clear(); hideCars(); root.visible = false; sound.stop(); hud.phase('off'); camera.near = 0.5; camera.updateProjectionMatrix(); document.body.classList.remove('race-mode'); $('fps-pause-overlay').classList.remove('open');
    }
    function hideCars() { actors.forEach(a => { a.model.root.visible = false; }); actors = []; me = null; fight = null; arrow.visible = false; }

    /* 차 선택: 출발선에 세워 둔 차를 가까이서 본다 */
    function choose() { S.phase = 'select'; hud.phase('select'); hud.info(stage, cfg, best()); select(carId, true); }
    function select(id, quiet) {
      const spec = carOf(id); if (!spec || S.phase !== 'select' || !S.active) return; carId = id; hideCars(); const car = P.createCar(spec, track); P.place(car, track, track.start + 4, 0); me = actor(car, mine[id], { me: true, name: '나', css: '#ffd23f' }); me.model.root.visible = true; actors = [me]; hud.pick(spec); if (!quiet) sound.pick(); S.t = 0;
    }
    function begin() {
      if (S.phase !== 'select' || !live()) return; hideCars(); skid.clear(); race = Rules.createRace({ track }); events.reset(); const list = [null, ...cfg.rivals]; // 내가 맨 앞에서 출발하고, 추격자가 뒤에서 쫓아온다
      actors = list.map((r, i) => {
        const g = Rules.grid(track, i - 1, cfg.lead), spec = carOf(r ? r.car : carId), car = P.createCar(spec, track); P.place(car, track, g.s, g.d); let m = mine[carId]; if (r) { const k = `${r.car}${r.tint}`; if (!theirs.has(k)) theirs.set(k, model(spec, r.tint)); m = theirs.get(k); } m.root.visible = true;
        const css = r ? `#${r.tint.toString(16).padStart(6, '0')}` : '#ffd23f', a = actor(car, m, { me: !r, name: r ? r.name : '나', css }); if (r) a.hunt = r.hunt; else { me = a; a.e = race.add(car, { me: true }); } a.driver = AI.createDriver(car, track, r ? { ...r, level: cfg.level } : { level: 'normal', nerve: 0 }); return a;
      });
      fight = window.ApexRaceCombat.createCombat(track, cfg); fight.reset(actors); shots.clear();
      held.clear(); S.phase = 'count'; S.t = 0; S.n = 4; S.warned = false; S.cued = {}; S.passed = 0; S.reach = ''; S.camH = me.car.h; S.zoom = 0; view(0, true); hud.phase('race'); hud.race(race, cfg); sound.rewind(); actors.forEach(a => place(a, 0)); document.activeElement && document.activeElement.blur();
    }
    // 마지막으로 지난 체크포인트로 돌아간다. 잠깐 동안은 다른 차와 부딪히지 않는다
    function respawn(a) {
      const c = a.car; if (a.dead) return; P.place(c, track, race.backTo(a.e), 0); c.ev = {}; c.ghost = GHOST; c.vx = Math.sin(c.h) * 9; c.vz = Math.cos(c.h) * 9; a.marks[0] = a.marks[1] = null; a.vf0 = 9; a.driver.reset(); S.camH = c.h; view(0, true);
    }
    // 완주했거나 시간이 다 됐을 때. 잠시 달리는 모습을 보여 준 뒤 결과를 낸다
    function finish(win, why) {
      if (S.phase !== 'race') return; S.phase = 'over'; S.t = 0; S.win = win; const e = me.e; hud.call(e.done ? '탈출 성공!' : why, win ? '철문을 닫습니다' : '', win ? 'good' : 'bad'); hud.phase('over'); held.clear(); sound.finish(win); if (win) flares();
    }
    function report() {
      const e = me.e, old = best(), record = e.done && (!old || e.time < old); if (record) best(e.time); const hp = me.hp / me.max, B = cfg.points, pts = e.done ? Math.round(B.clear + B.hp * hp) + fight.kills * B.kill : 0; if (pts) deps.award(pts); S.result = S.win ? 'victory' : 'wasted'; const left = Math.round(track.finish - track.start - e.prog);
      deps.onEnd({ win: S.win, stage, title: S.win ? undefined : '탈출 실패', eyebrow: S.win ? undefined : `STAGE ${stage.no} · ${stage.name}`, grade: e.done ? hp >= 0.6 ? 'S' : hp >= 0.3 ? 'A' : 'B' : 'C', sub: e.done ? `${ro(me.car.spec.name)} 추격을 따돌리고 철문을 지났습니다` : `철문을 ${left.toLocaleString()}m 앞두고 ${me.dead ? '차가 부서졌습니다 — 조준선이 보이면 핸들을 꺾고, 붙는 차는 꼬챙이로 찌르세요' : '시간이 다 됐습니다'}`, line: '',
        stats: [['남은 내구도', `${Math.round(hp * 100)}%`], ['기록', e.done ? Rules.clock(e.time) : '—'], [record ? '최고 기록 (새 기록!)' : '최고 기록', best() ? Rules.clock(best()) : '—'], ['물리친 추격자', `${fight.kills}대`], ['떨어진 횟수', `${e.falls}번`], ['획득 포인트', `+${pts}`]] });
    }
    // 로딩 화면 뒤에서 처음 쓰는 셰이더를 모두 그려 둔다
    function warmList() { fx.warm(_a.copy(core).setY(core.y - 30)); return [root]; }

    /* ------------------------------ 조작 ------------------------------ */
    function pause() { if (!live() || S.phase === 'over') return; S.paused = true; held.clear(); sound.stop(); $('fps-pause-overlay').classList.add('open'); if (deps.sound.sfx) deps.sound.sfx.playPauseClick(true); }
    function resume() { if (!S.active || !S.paused) return; S.paused = false; $('fps-pause-overlay').classList.remove('open'); if (deps.sound.sfx) deps.sound.sfx.playPauseClick(false); }
    function key(e) {
      const c = e.code; if (c === 'Escape') { if (!e.repeat) S.paused ? resume() : pause(); return true; } if (S.paused) return false;
      if (S.phase === 'select') { if (e.repeat) return false; const i = CARS.findIndex(q => q.id === carId), d = c === 'ArrowLeft' || c === 'KeyA' ? -1 : c === 'ArrowRight' || c === 'KeyD' ? 1 : 0; if (d) select(CARS[(i + d + CARS.length) % CARS.length].id); else if (/^Digit[1-5]$/.test(c)) select(CARS[+c[5] - 1].id); else if (c === 'Enter' || c === 'Space' || c === 'NumpadEnter') begin(); else return false; return true; }
      if (KEYS[c]) { held.add(KEYS[c]); return true; } if (e.repeat) return false; if (STAB.includes(c)) stab(); else if (c === 'KeyC') nextView(); else if (c === 'KeyR') { if (S.phase === 'race') respawn(me); } else if (c === 'KeyP') pause(); else return false; return true;
    }
    // 꼬챙이: 옆과 뒤로 튀어나와 붙어 있는 추격자를 찌른다
    function stab() { if (live() && S.phase === 'race' && fight.stab()) sound.stab(); }
    function nextView() { cam = (cam + 1) % CAMS.length; try { localStorage.setItem(VIEW, String(cam)); } catch (e) {} if (me && S.phase !== 'select') { view(0, true); hud.call('', CAMS[cam].name); } }
    window.addEventListener('keyup', e => { if (KEYS[e.code]) held.delete(KEYS[e.code]); });
    window.addEventListener('blur', () => { held.clear(); pause(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

    /* ------------------------------ 매 프레임 ------------------------------ */
    function update(dt) {
      if (!S.active || S.paused) return; S.time += dt; S.t += dt;
      if (S.phase === 'select') { place(me, dt); showroom(); }
      else {
        if (S.phase === 'count') count(); else drive(dt);
        actors.forEach(a => { place(a, dt); if (S.phase !== 'count') trail(a, dt); }); view(dt); marker(); shots.update(fight, actors, me, S.time); noise(); project(); hud.update(race, me, S, cfg, actors, events, fight);
      }
      view3.update(events, S.time, dt); fx.eye.copy(camera.position); scenery(dt); fx.update(dt, innerHeight);
      if (S.phase === 'over' && S.t > 2.8 && !S.result) report();
    }
    function input(car) { const I = car.input; I.steer = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0); I.brake = held.has('brake') ? 1 : 0; I.gas = !I.brake && (held.has('gas') || touch()) ? 1 : 0; I.drift = held.has('drift'); I.turbo = held.has('turbo'); } // 터치에서는 가속이 자동이다
    function count() { // 3 · 2 · 1 · 출발
      input(me.car); const n = Math.ceil(COUNT - S.t); if (n < S.n && n <= 3) { S.n = n; if (n > 0) { hud.call(String(n), '', 'count'); sound.count(false); } } if (S.t < COUNT) return; S.phase = 'race'; S.t = 0; hud.call('출발!', '', 'good'); sound.count(true); sound.roar(); window.ApexStory.cue('start');
    }
    function drive(dt) {
      const cars = actors.map(a => a.car), over = S.phase === 'over'; events.shut = me.e.done && me.car.s > track.finish + 7;
      actors.forEach(a => {
        const c = a.car; c.ghost = Math.max(0, (c.ghost || 0) - dt); if (a.gone) return; if (!a.dead) c.ghost = Math.min(c.ghost, 3);
        if (a.dead) Object.assign(c.input, { gas: 0, brake: 0, steer: 0, turbo: false }); else if (a.me && !over) input(c); else { const lost = a.driver.think(dt, { cars, events, prey: a.me ? null : me.car, want: over ? -14 : a.want, ram: !over && a.role === 'side' }); if (lost) { if (a.me) respawn(a); else a.stuck = true; } }
        if (a.me && a.e.done) { const top = Math.min(17, Math.sqrt(12 * Math.max(0, track.L - 24 - c.s))); c.input.turbo = false; if (c.vf > top) { c.input.gas = 0; c.input.brake = c.vf > top + 2 ? 1 : 0; } } const boost0 = c.boosting; P.advance(c, track, dt); if (c.boosting && !boost0 && a.me && !deps.sound.sfx.sample) sound.fx('slash', 0, null);
        if (events.shut && !a.me && Math.abs(c.s - track.finish) < 4) { const v = Math.hypot(c.vx, c.vz); P.place(c, track, track.finish - 4.1, c.q.d); c.vx = -Math.sin(c.h) * v * 0.25; c.vz = -Math.cos(c.h) * v * 0.25; c.ev.hit = Math.max(c.ev.hit || 0, v); } // 닫힌 철문
      });
      P.bump(cars); events.step(dt, cars); events.broke.forEach(b => { const d = near(b); if (d > 70) return; const C = b.scrap ? [0x8a4a2a, 0x4a3a30] : [0x9a5a34, 0xc08a58]; for (let i = 0; i < 12; i++) { _a.set(b.x, b.y, b.z); _b.set((Math.random() - 0.5) * 9, 2 + Math.random() * 5, (Math.random() - 0.5) * 9); fx.puff(_a, _b, { size0: 0.9, size1: 0.3, life: 0.7, color: C[0], color1: C[1], grav: 14 }); } sound.stone(1 - d / 75); });
      fight.step(dt, !over); fight.out.forEach(show); actors.forEach(feel); if (over) return; race.step(dt); const e = me.e, s = me.car.s;
      if (e.n > S.passed) { S.passed = e.n; sound.lap(); }
      if (me.dead) { finish(false, '차가 부서졌습니다!'); return; } if (me.car.lostT > TUNE.wait) respawn(me); const left = cfg.limit - race.time; if (left < 10 && Math.ceil(left) !== S.tick) { S.tick = Math.ceil(left); sound.tick(); }
      // 무전: 첫 다리, 끊긴 다리, 철문이 가까워질 때 한 번씩
      if (!S.cued.spike && race.time > 7 && actors.some(a => !a.me && fight.inReach(a))) { S.cued.spike = true; window.ApexStory.cue('spike'); } if (!S.cued.bridge && track.bridges[0] && s > track.bridges[0].s0 - 110) { S.cued.bridge = true; window.ApexStory.cue('bridge'); } if (!S.cued.gap && track.jumps[0] && s > track.jumps[0].s - 200) { S.cued.gap = true; window.ApexStory.cue('gap'); } if (!S.cued.last && s > track.finish - 480) { S.cued.last = true; window.ApexStory.cue('last'); }
      if (e.done) finish(true); else if (left <= 0) finish(false, '시간 종료!');
      const T = events.train; if (T) { const far = near(track.train); if (T.warn && far < 110) { sound.bell(1 - far / 120); if (!S.warned) { S.warned = true; sound.horn(1 - far / 140); } } if (far < 90 && (T.warn || T.on)) sound.train(1 - far / 90); if (!T.warn) S.warned = false; }
    }
    // 전투에서 일어난 일을 화면과 소리로 옮긴다
    const SPOT = { spike: 0xfff0c0, ram: 0xffc060 };
    function show(o) {
      const a = o.a, k = a ? clamp(1 - near(a.car) / 90, 0, 1) : 1; if (a) _a.set(a.car.x, a.car.y + 1.1, a.car.z);
      if (o.type === 'shot') { _a.set(o.x, o.y, o.z); _b.set(a.car.vx, 1, a.car.vz); fx.light(_a, _b, { size0: 1.5, size1: 0.3, life: 0.09, color: 0xffc040, a: 1 }); sound.gun(k); }
      else if (o.type === 'hurt') { S.hurt = Math.max(S.hurt || 0, Math.min(1, 0.35 + o.dmg / 18)); S.shake = Math.max(S.shake, Math.min(0.6, 0.08 + o.dmg * 0.03)); if (o.x !== undefined) fx.spark(_a.set(o.x, o.y, o.z), 0xffe08a, 6); if (o.why === 'shot') sound.ping(); }
      else if (o.type === 'foe') { for (let i = 0; i < 3; i++) fx.spark(_a, SPOT[o.why], 8); fx.impact(_a, 0xffb020, 1.2); if (o.why === 'spike') { S.shake = Math.max(S.shake, 0.2); sound.pierce(k); } }
      else if (o.type === 'down') { fx.boom(_a, 3.2); sound.boom(0.8 * k); if (a.me) sound.fall(); }
      else if (o.type === 'boom') { fx.boom(_a, 6); sound.boom(k); for (let i = 0; i < 14; i++) { _b.set((Math.random() - 0.5) * 14, 4 + Math.random() * 8, (Math.random() - 0.5) * 14); fx.puff(_a, _b, { size0: 0.8, size1: 0.25, life: 0.9, color: 0x3a3029, color1: 0x1c1714, grav: 16 }); } if (near(a.car) < 30) S.shake = 0.5; }
      else if (o.type === 'kill') hud.call(`${a.name} ${o.how === 'fall' ? '추락!' : '격파!'}`, `+${cfg.points.kill}점 · 내구도 회복`, 'kill');
      else if (o.type === 'join') { a.marks[0] = a.marks[1] = null; a.v.tumble = 0; }
    }
    // 추격자 머리 위의 내구도 막대가 놓일 화면 자리
    function project() { actors.forEach(a => { if (a.me) return; _a.set(a.car.x, a.car.y + 1.4, a.car.z).project(camera); a.sx = _a.x; a.sy = _a.y; a.reach = S.phase === 'race' ? fight.inReach(a) : ''; }); S.hurt = Math.max(0, (S.hurt || 0) * 0.93 - 0.002); }
    const near = q => Math.hypot(q.x - me.car.x, q.z - me.car.z);
    // 부딪히고 떨어진 느낌: 흔들림, 불꽃, 먼지, 추락과 폭발
    function feel(a) {
      const c = a.car, E = c.ev, far = a.me ? 0 : near(c); if (a.gone) { c.ev = {}; return; }
      if (far < 70) {
        const k = 1 - far / 75; if (E.land > 5) { if (a.me) { S.shake = Math.min(0.5, E.land * 0.03); sound.thud(0.6); } for (let i = 0; i < 8; i++) spray(a, 1.6, 5); }
        const hit = Math.max(E.hit || 0, (E.bump || 0) * 1.1, (E.scrap || 0) * 0.5); if (hit > 3) { if (a.me) { S.shake = Math.max(S.shake, Math.min(0.7, hit * 0.035)); if (E.train) S.impact = 0.6; } if (hit > 4) for (let i = 0; i < 3; i++) fx.spark(_a.set(c.x + (Math.random() - 0.5) * 2, c.y + 0.8, c.z + (Math.random() - 0.5) * 2), 0xffc060, 7); if (E.bump || E.scrap || E.train) sound.metal(clamp(hit / 11, 0.25, 1) * k); else sound.thud(clamp(hit / 14, 0.2, 1) * k); }
        if (E.crash) { fx.boom(_a.set(c.x, c.y + 1, c.z), 4.5); sound.boom(k); }
      }
      if (E.fall && a.me) { a.e.falls++; hud.call('추락!', '', 'bad'); sound.fall(); }
      c.ev = {}; if (a.me) S.impact *= 0.92;
    }
    function noise() {
      if (S.phase === 'over' && S.t > 2.6) { sound.stopEngine('me'); sound.stopEngine('other'); return; } sound.engine('me', me.car); let c = null, d = 40; actors.forEach(a => { if (!a.me && !a.gone && near(a.car) < d) { d = near(a.car); c = a.car; } }); if (c) sound.engine('other', c, 0.55 * (1 - d / 40)); else sound.stopEngine('other'); if (S.phase === 'race') sound.play();
    }
    // 차체를 땅의 기울기에 맞추고, 쏠림을 더한다
    function place(a, dt) {
      const car = a.car, v = a.v, m = a.model.root, [w, l] = car.spec.size, fxx = Math.sin(car.h), fz = Math.cos(car.h), gy = (p, q) => track.ground(car.x + fxx * p - fz * q, car.z + fz * p + fxx * q, car.q, car.y), k = dt ? 1 - Math.exp(-dt * 14) : 1, acc = dt ? (car.vf - a.vf0) / dt : 0; a.vf0 = car.vf; car.speed = Math.hypot(car.vx, car.vz);
      const pitch = car.grounded ? -Math.atan2(clamp(gy(l * 0.32, 0) - gy(-l * 0.32, 0), -2, 2), l * 0.64) : clamp(-car.vy * 0.018, -0.3, 0.3), bank = car.grounded ? Math.atan2(clamp(gy(0, -w * 0.4) - gy(0, w * 0.4), -1, 1), w * 0.8) : 0;
      v.pitch += (pitch - v.pitch) * (car.grounded ? k : k * 0.3); v.bank += (bank - v.bank) * k; v.roll += (clamp(car.steer * car.vf * 0.0045, -0.14, 0.14) - v.roll) * Math.min(1, dt * 7); v.squat += (clamp(-acc * 0.0028, -0.06, 0.07) - v.squat) * Math.min(1, dt * 8);
      v.tumble = a.dead ? (v.tumble || 0) + dt * 7 : car.falling && !car.grounded ? (v.tumble || 0) + dt * 1.5 : car.falling ? v.tumble || 0 : 0; m.position.set(car.x, car.y, car.z); m.rotation.set(v.pitch + v.tumble, car.h, v.bank + v.tumble * 0.45); m.visible = !a.gone && !(!a.dead && car.ghost > 0 && Math.floor(S.time * 14) % 2); a.model.update(dt, { speed: car.vf, steer: car.steer, roll: v.roll, squat: v.squat, boost: car.boosting, aim: a.me || !me ? 0 : Math.atan2(me.car.x - car.x, me.car.z - car.z) - car.h, stab: a.me && fight && S.phase !== 'select' ? Math.sin(Math.PI * clamp(fight.spike.t / SPIKE.time, 0, 1)) ** 0.5 : 0 }); if (a.me) core.set(car.x, car.y, car.z);
    }
    // 뒷바퀴 자리에서 뒤로 튀는 모래먼지
    function spray(a, size, up) { const car = a.car, l = car.spec.size[1] * 0.36, w = car.spec.size[0] * 0.4 * (Math.random() < 0.5 ? -1 : 1), f = Math.sin(car.h), z = Math.cos(car.h); _a.set(car.x - f * l - z * w, car.y + 0.25, car.z - z * l + f * w); _b.set(car.vx * 0.25 + (Math.random() - 0.5) * 5, up * (0.4 + Math.random() * 0.6), car.vz * 0.25 + (Math.random() - 0.5) * 5); fx.puff(_a, _b, { size0: 0.4 * size, size1: 1.5 * size, life: 0.55, color: 0xc98f56, color1: 0xa87444, a: 0.62, drag: 2 }); }
    function trail(a, dt) {
      const car = a.car; if (a.gone || a.dead) return; if (!a.me && near(car) > 55) { a.marks[0] = a.marks[1] = null; return; } const l = car.spec.size[1] * 0.33, w = car.spec.size[0] * 0.38, f = Math.sin(car.h), z = Math.cos(car.h), mark = car.grounded && car.speed > 4 && (car.sliding || (car.input.brake && car.vf > 6) || !car.onRoad);
      if (mark) [-1, 1].forEach((e, i) => { const x = car.x - f * l - z * w * e, q = car.z - z * l + f * w * e; skid.add(a.marks, i, x, track.ground(x, q, car.q, car.y), q, -z, f); }); else a.marks[0] = a.marks[1] = null;
      if (!car.grounded || car.speed < 5) return; const rate = ((car.sliding ? 34 : 0) + (car.onRoad ? 4 : 34) * Math.min(1, car.speed / 20)) * (a.me ? 1 : 0.5); a.v.dust += rate * dt; while (a.v.dust > 1) { a.v.dust--; spray(a, car.onRoad && !car.sliding ? 0.7 : 1.25, car.onRoad ? 1.8 : 3.4); }
      if (a.me && a.hp < a.max * 0.4 && Math.random() < dt * 22) { _a.set(car.x + f * l, car.y + 1.2, car.z + z * l); _b.set(car.vx * 0.6, 2.4, car.vz * 0.6); fx.puff(_a, _b, { size0: 0.5, size1: 1.8, life: 0.8, color: a.hp < a.max * 0.2 ? 0xff7a1a : 0x2a211c, color1: 0x1c1714, a: 0.75 }); }
      if (car.boosting) { _a.set(car.x - f * l * 1.7, car.y + 0.5, car.z - z * l * 1.7); _b.set(car.vx * 0.5, 0.6, car.vz * 0.5); fx.light(_a, _b, { size0: 1.1, size1: 0.2, life: 0.22, color: 0xff8a2a, a: 0.8 }); }
    }
    function showroom() { // 차 앞쪽을 천천히 돈다
      const c = me.car, a = c.h + 0.12 + Math.sin(S.time * 0.45) * 0.34, d = camera.aspect < 1 ? 23 : 13.5, up = camera.aspect < 1 ? 6.5 : 3.8;
      camera.position.set(c.x + Math.sin(a) * d, c.y + up, c.z + Math.cos(a) * d); look.set(c.x, c.y + (camera.aspect < 1 ? -1.4 : -0.2), c.z); camera.lookAt(look);
    }
    function view(dt, snap) {
      const C = CAMS[cam], car = me.car, k = clamp((car.speed || 0) / 42, 0, 1.3), over = S.phase === 'over', fall = car.falling, want = car.h - (car.vf > 5 ? car.slip * SLIP : 0) + (over ? Math.min(1.1, S.t * 0.4) : 0); // 미끄러지는 쪽을 조금 보여 준다
      if (!fall || snap) S.camH = snap ? want : turnTo(S.camH, want, 1 - Math.exp(-dt * TURN)); S.zoom = snap ? k : S.zoom + (k - S.zoom) * (1 - Math.exp(-dt * 2.2)); const y = fall ? car.q.y : car.y; S.camY = snap ? y : S.camY + (y - S.camY) * (1 - Math.exp(-dt * 6)); S.shake *= Math.exp(-dt * 7); S.lookY = snap || S.lookY === undefined ? car.y : S.lookY + (car.y - S.lookY) * (1 - Math.exp(-dt * 7));
      const tall = camera.aspect < 1, z = (1 + C.far * S.zoom) * (tall ? 1.3 : 1), f = Math.sin(S.camH), c = Math.cos(S.camH), n = S.shake * Math.sin(S.time * 70), fov = C.fov * (tall ? 1.25 : 1); if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
      if (!fall || snap) S.at = [car.x, car.z]; const [ax, az] = S.at; // 떨어질 때는 카메라가 가장자리에 남아 내려다본다
      camera.position.set(ax - f * C.back * z, S.camY + C.up * z + n, az - c * C.back * z); let top = -1e9; for (let i = 0; i < 4; i++) { const q = i / 4; top = Math.max(top, track.terrain(camera.position.x + (ax - camera.position.x) * q, camera.position.z + (az - camera.position.z) * q) + 2.2 - q * 0.5); } const need = Math.max(0, top - camera.position.y); S.lift = snap || S.lift === undefined ? need : S.lift + (need - S.lift) * (1 - Math.exp(-dt * (need > S.lift ? 9 : 3))); camera.position.y += S.lift;
      const ahead = fall ? 0 : C.ahead * z; look.set(car.x + f * ahead, S.lookY + 0.8 + n * 0.5, car.z + c * ahead); camera.lookAt(look);
    }
    // 내 차 위에 떠 있는 노란 화살표
    function marker() { const c = me.car; arrow.visible = S.phase !== 'over'; arrow.position.set(c.x, c.y + 2.9 + Math.sin(S.time * 5) * 0.16, c.z); arrow.rotation.y = S.time * 2.4; }
    // 철문을 지났을 때 솟는 불꽃
    function flares() { const c = me.car; for (let i = 0; i < 80; i++) { _a.set(c.x + (Math.random() - 0.5) * 9, c.y + 1 + Math.random() * 2, c.z + (Math.random() - 0.5) * 9); _b.set(c.vx * 0.8 + (Math.random() - 0.5) * 12, 7 + Math.random() * 10, c.vz * 0.8 + (Math.random() - 0.5) * 12); fx.light(_a, _b, { size0: 0.6, size1: 0.15, life: 1.6, color: i % 3 ? 0xff8a24 : 0xffe08a, a: 1, grav: 9, drag: 0.8 }); } }
    // 황무지의 움직임: 모래바람, 드럼통의 불, 무거운 차의 매연, 열차 연기
    function scenery(dt) {
      map.updateArena(dt); dust.update(S.time, look, innerHeight); if ((smokeT -= dt) > 0) return; smokeT = 0.13; const c0 = me.car;
      track.props.forEach(o => { if (o.kind !== 'drums' || o.tone <= 0.5 || Math.hypot(o.x - c0.x, o.z - c0.z) > 55) return; _a.set(o.x, o.y + 1.3, o.z); _b.set(0.5, 2.0, 0.2); fx.light(_a, _b, { size0: 0.7, size1: 0.2, life: 0.5, color: 0xff7a1a, a: 0.8 }); fx.puff(_a.setY(o.y + 1.9), _b, { size0: 0.35, size1: 1.3, life: 1.3, color: 0x2a211c, color1: 0x4a3d34, a: 0.6 }); });
      actors.forEach(({ car: c, model: m }) => { if (c.spec.mass < 5 || near(c) > 50 || !m.root.visible || !c.input.gas) return; _a.set(0.9, 3.7, c.spec.id === 'bus' ? -2.9 : 0.7).applyMatrix4(m.root.matrixWorld); _b.set(c.vx * 0.55, 1.6, c.vz * 0.55); fx.puff(_a, _b, { size0: 0.3, size1: 1.2, life: 0.8, color: 0x1c1714, color1: 0x4a3f38, a: 0.55 }); });
      if (events.train && events.train.on && near(track.train) < 100) { view3.funnel(events, _a); _b.set(0.3, 2.4, 0.3); fx.puff(_a, _b, { size0: 0.8, size1: 3, life: 1.5, color: 0x1c1714, color1: 0x4a3f38, a: 0.8 }); }
    }

    return { S, core, CAMS, nextView, fog: 0.0034, start, stop, update, key, pause, resume, warmList, select, begin, respawn: () => respawn(me), held, get car() { return me && me.car; }, get me() { return me; }, get actors() { return actors; }, get race() { return race; }, get events() { return events; }, get fight() { return fight; }, stab, get track() { return track; }, get active() { return S.active; }, get paused() { return S.paused; } };
  }
  window.ApexRaceRun = { createRaceRun };
})();
