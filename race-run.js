/* =========================================================================
   RACE RUN — 레이싱 스테이지의 진행: 차 선택 → 카운트다운 → 경주 → 결과
   - ride-run.js 와 같은 규격(active, paused, S, core, start, stop, update, key, pause, resume, warmList)이라 game.js 가 똑같이 다룬다.
   - 규칙은 race-rules.js, 상대 운전은 race-ai.js, 장애물은 race-events.js, 물리는 race-physics.js, 소리는 race-sound.js, 화면 표시는 race-hud.js 가 맡고 여기서 이어 붙인다.
   - 바퀴 수·제한 시간·상대는 스테이지 파일의 race 에서 읽는다.
   ========================================================================= */
(() => {
  'use strict';
  // 카메라. 멀리서 좁은 화각으로 내려다봐서 모형처럼 보이게 한다. back·up: 정지했을 때의 거리와 높이, ahead: 차보다 얼마나 앞을 보는지. far 는 최고속도에서 더해지는 비율
  const CAM = { fov: 30, back: 22.5, up: 23, ahead: 7.5, far: 0.3, turn: 3.4, slip: 0.35 }, COUNT = 3.5, GHOST = 1.8, SAVE = 'apex-race-best'; // COUNT: 출발까지의 시간, GHOST: 복귀한 뒤 부딪히지 않는 시간 (초)
  const KEYS = { ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'drift', ShiftLeft: 'turbo', ShiftRight: 'turbo' };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k, $ = id => document.getElementById(id);

  /* deps: { scene, camera, map, award(points), onEnd(report), sound:{ sfx, fx(name, dist, pos), audio(), on() } } */
  function createRaceRun(deps) {
    const { scene, camera, map } = deps, { CARS, get: carOf } = window.ApexRaceCars, P = window.ApexRacePhysics, Rules = window.ApexRaceRules, AI = window.ApexRaceAI, V = () => new THREE.Vector3();
    const S = { active: false, paused: false, result: null, impact: 0, phase: 'select' }, core = V(), look = V(), mine = {}, theirs = new Map(), held = new Set(), _a = V(), _b = V();
    let root = null, fx = null, snow = null, smokeT = 0, skid = null, hud = null, arrow = null, track = null, stage = null, cfg = null, race = null, events = null, view3 = null, viewOf = null, me = null, actors = [], carId = 'police';
    const sound = window.ApexRaceSound.createRaceSound(deps.sound), touch = () => window.ApexTouch.on(), live = () => S.active && !S.paused && !S.result;
    const ro = w => { const k = (w.charCodeAt(w.length - 1) - 0xac00) % 28; return w + (k && k !== 8 ? '으로' : '로'); }; // 받침에 맞는 조사
    const best = v => { try { if (v !== undefined) localStorage.setItem(SAVE, String(v)); return +localStorage.getItem(SAVE) || 0; } catch (e) { return 0; } };

    function build() {
      if (root) return; root = new THREE.Group(); root.visible = false; scene.add(root); fx = window.ApexRideKit.createFX(root, { soft: true }); snow = window.ApexRaceVillage.createSnowfall(); root.add(snow.mesh); skid = createSkids(root);
      CARS.forEach(c => { mine[c.id] = model(c); }); arrow = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.75, 4).rotateX(Math.PI), window.ApexRideKit.glowMat(0xffd23f, 1.2)); arrow.visible = false; root.add(arrow);
      hud = window.ApexRaceHud.createHud({ cars: CARS, held, onPick: select, onGo: begin, onBack: () => S.phase === 'race' && live() && respawn(me), onPause: pause });
    }
    function model(spec, tint) { const m = window.ApexRaceModels.createModel(spec, tint); m.root.visible = false; m.root.rotation.order = 'YXZ'; root.add(m.root); return m; }
    // 바퀴 자국: 정해진 수의 띠를 모든 차가 돌려 쓴다
    function createSkids(parent) {
      const MAX = 1600, g = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array(MAX * 12), 3), idx = []; pos.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < MAX; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); g.setAttribute('position', pos); g.setIndex(idx);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x0a101c, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.frustumCulled = false; m.renderOrder = 1; parent.add(m); let n = 0;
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
      camera.fov = CAM.fov; camera.near = 2; camera.updateProjectionMatrix(); document.body.classList.add('race-mode'); choose();
    }
    function stop() {
      if (!S.active) return; S.active = false; S.paused = false; held.clear(); fx.clear(); skid.clear(); hideCars(); root.visible = false; sound.stop(); hud.phase('off'); camera.near = 0.5; camera.updateProjectionMatrix(); document.body.classList.remove('race-mode'); $('fps-pause-overlay').classList.remove('open');
    }
    function hideCars() { actors.forEach(a => { a.model.root.visible = false; }); actors = []; me = null; arrow.visible = false; }

    /* 차 선택: 출발선에 세워 둔 차를 가까이서 본다 */
    function choose() { S.phase = 'select'; hud.phase('select'); hud.info(stage, cfg, best()); select(carId, true); }
    function select(id, quiet) {
      const spec = carOf(id); if (!spec || S.phase !== 'select' || !S.active) return; carId = id; hideCars(); const car = P.createCar(spec, track); P.place(car, track, track.start - 9, 0); me = actor(car, mine[id], { me: true, name: '나', css: '#ffd23f' }); me.model.root.visible = true; actors = [me]; hud.pick(spec); if (!quiet) sound.pick(); S.t = 0;
    }
    function begin() {
      if (S.phase !== 'select' || !live()) return; hideCars(); skid.clear(); race = Rules.createRace({ track, laps: cfg.laps }); events.reset(); const match = AI.match(carOf(carId)), list = cfg.rivals.map((r, i) => ({ ...r, i })); list.splice(cfg.grid, 0, null);
      actors = list.map((r, i) => {
        const g = Rules.grid(track, i), spec = carOf(r ? r.car : carId), car = P.createCar(spec, track); P.place(car, track, g.s, g.d); let m = mine[carId]; if (r) { const k = `${r.car}${r.tint}`; if (!theirs.has(k)) theirs.set(k, model(spec, r.tint)); m = theirs.get(k); } m.root.visible = true;
        const css = r ? `#${r.tint.toString(16).padStart(6, '0')}` : '#ffd23f', a = actor(car, m, { me: !r, name: r ? r.name : '나', css }); a.e = race.add(car, { name: a.name, me: a.me, css }); a.driver = AI.createDriver(car, track, r ? { ...r, level: cfg.level, pace: r.pace * match } : { level: 'normal', nerve: 0 }); if (!r) me = a; return a;
      });
      held.clear(); S.phase = 'count'; S.t = 0; S.n = 4; S.warned = false; S.camH = me.car.h; S.zoom = 0; view(0, true); hud.phase('race'); hud.race(race, cfg); sound.rewind(); actors.forEach(a => place(a, 0)); document.activeElement && document.activeElement.blur();
    }
    // 마지막으로 지난 체크포인트로 돌아간다. 잠깐 동안은 다른 차와 부딪히지 않는다
    function respawn(a) {
      const c = a.car; P.place(c, track, race.backTo(a.e), a.me ? 0 : (actors.indexOf(a) % 3 - 1) * 2); c.ev = {}; c.ghost = GHOST; c.vx = Math.sin(c.h) * 9; c.vz = Math.cos(c.h) * 9; a.marks[0] = a.marks[1] = null; a.vf0 = 9; a.driver.reset(); if (a.me) { S.camH = c.h; view(0, true); }
    }
    // 완주했거나 시간이 다 됐을 때. 잠시 달리는 모습을 보여 준 뒤 결과를 낸다
    function finish(win, why) {
      if (S.phase !== 'race') return; S.phase = 'over'; S.t = 0; S.win = win; const e = me.e; hud.call(e.done ? `${e.place}위 골인!` : why, win ? '스테이지 클리어' : e.done ? `${cfg.clear}위 안에 들어야 합니다` : '', win ? 'good' : 'bad'); hud.phase('over'); held.clear();
      sound.finish(win); sound.hush(); if (win) confetti();
    }
    function report() {
      const e = me.e, old = best(), fast = e.laps.length ? Math.min(...e.laps) : 0, record = e.done && (!old || e.time < old); if (record) best(e.time); const pts = e.done ? cfg.points[Math.min(e.place, cfg.points.length) - 1] : 0; if (pts) deps.award(pts); S.result = S.win ? 'victory' : 'wasted';
      deps.onEnd({ win: S.win, stage, title: S.win ? undefined : '아쉬워요!', eyebrow: S.win ? undefined : `STAGE ${stage.no} · ${stage.name}`, grade: e.done ? ['S', 'A', 'B'][e.place - 1] || 'C' : 'C', sub: e.done ? `${ro(me.car.spec.name)} ${e.place}위 골인${S.win ? '' : ` — ${cfg.clear}위 안에 들면 클리어입니다`}` : `제한 시간 안에 들어오지 못했습니다 — ${e.lap}바퀴째 ${e.rank}위`, line: race.order().map((q, i) => `${i + 1}. ${q.name}`).join('  '),
        stats: [['순위', e.done ? `${e.place} / ${actors.length}` : '미완주'], ['기록', e.done ? Rules.clock(e.time) : '—'], ['가장 빠른 랩', fast ? Rules.clock(fast) : '—'], [record ? '최고 기록 (새 기록!)' : '최고 기록', best() ? Rules.clock(best()) : '—'], ['획득 포인트', `+${pts}`]] });
    }
    // 로딩 화면 뒤에서 처음 쓰는 셰이더를 모두 그려 둔다
    function warmList() { fx.warm(_a.copy(core).setY(core.y - 30)); return [root]; }

    /* ------------------------------ 조작 ------------------------------ */
    function pause() { if (!live() || S.phase === 'over') return; S.paused = true; held.clear(); sound.stop(); $('fps-pause-overlay').classList.add('open'); if (deps.sound.sfx) deps.sound.sfx.playPauseClick(true); }
    function resume() { if (!S.active || !S.paused) return; S.paused = false; $('fps-pause-overlay').classList.remove('open'); if (deps.sound.sfx) deps.sound.sfx.playPauseClick(false); }
    function key(e) {
      const c = e.code; if (c === 'Escape') { if (!e.repeat) S.paused ? resume() : pause(); return true; } if (S.paused) return false;
      if (S.phase === 'select') { if (e.repeat) return false; const i = CARS.findIndex(q => q.id === carId), d = c === 'ArrowLeft' || c === 'KeyA' ? -1 : c === 'ArrowRight' || c === 'KeyD' ? 1 : 0; if (d) select(CARS[(i + d + CARS.length) % CARS.length].id); else if (/^Digit[1-5]$/.test(c)) select(CARS[+c[5] - 1].id); else if (c === 'Enter' || c === 'Space' || c === 'NumpadEnter') begin(); else return false; return true; }
      if (KEYS[c]) { held.add(KEYS[c]); return true; } if (e.repeat) return false; if (c === 'KeyR') { if (S.phase === 'race') respawn(me); } else if (c === 'KeyP') pause(); else return false; return true;
    }
    window.addEventListener('keyup', e => { if (KEYS[e.code]) held.delete(KEYS[e.code]); });
    window.addEventListener('blur', () => { held.clear(); pause(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

    /* ------------------------------ 매 프레임 ------------------------------ */
    function update(dt) {
      if (!S.active || S.paused) return; S.time += dt; S.t += dt;
      if (S.phase === 'select') { place(me, dt); showroom(); }
      else {
        if (S.phase === 'count') count(); else drive(dt);
        actors.forEach(a => { place(a, dt); if (S.phase !== 'count') trail(a, dt); }); view(dt); marker(); noise(); hud.update(race, me, S, cfg, actors, events);
      }
      view3.update(events, S.time); fx.eye.copy(camera.position); scenery(dt); fx.update(dt, innerHeight);
      if (S.phase === 'over' && S.t > 2.8 && !S.result) report();
    }
    function input(car) { const I = car.input; I.steer = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0); I.brake = held.has('brake') ? 1 : 0; I.gas = !I.brake && (held.has('gas') || touch()) ? 1 : 0; I.drift = held.has('drift'); I.turbo = held.has('turbo'); } // 터치에서는 가속이 자동이다
    function count() { // 3 · 2 · 1 · 출발
      input(me.car); const n = Math.ceil(COUNT - S.t); if (n < S.n && n <= 3) { S.n = n; if (n > 0) { hud.call(String(n), '', 'count'); sound.count(false); } } if (S.t < COUNT) return; S.phase = 'race'; S.t = 0; hud.call('출발!', '', 'good'); sound.count(true); window.ApexStory.cue('start');
    }
    function drive(dt) {
      const cars = actors.map(a => a.car), over = S.phase === 'over';
      actors.forEach(a => {
        const c = a.car; c.ghost = Math.max(0, (c.ghost || 0) - dt); const auto = !a.me || over; if (!auto) input(c); else if (a.driver.think(dt, { cars, events, gap: a.me ? 0 : a.e.prog - me.e.prog })) respawn(a);
        if (a.e.done) { c.input.turbo = false; if (c.vf > 17) { c.input.gas = 0; c.input.brake = c.vf > 24 ? 1 : 0; } } const boost0 = c.boosting; P.advance(c, track, dt); if (c.boosting && !boost0 && a.me && !deps.sound.sfx.sample) sound.fx('slash', 0, null);
      });
      P.bump(cars); events.step(dt, cars); events.broke.forEach(b => { for (let i = 0; i < 14; i++) { _a.set(b.x, b.y, b.z); _b.set((Math.random() - 0.5) * 9, 2 + Math.random() * 5, (Math.random() - 0.5) * 9); fx.puff(_a, _b, { size0: 0.9, size1: 0.3, life: 0.7, color: 0xffffff, color1: 0xdce8f6, a: 0.95, grav: 14 }); } if (near(b) < 45) sound.crunch(); });
      actors.forEach(feel); race.step(dt); if (over) return; const e = me.e;
      if (e.laps.length > (S.lapSeen || 0)) { sound.lap(); if (!e.done) { const last = e.laps.length === cfg.laps - 1; hud.call(last ? '마지막 바퀴!' : `${e.laps.length + 1}바퀴째`, Rules.clock(e.laps[e.laps.length - 1]), 'good'); window.ApexStory.cue(last ? 'last' : 'lap'); if (last) sound.tempo = 156; } } S.lapSeen = e.laps.length;
      if (me.car.lostT > 1) respawn(me); const left = cfg.limit - race.time; if (left < 10 && Math.ceil(left) !== S.tick) { S.tick = Math.ceil(left); sound.tick(); }
      if (e.done) finish(e.place <= cfg.clear); else if (left <= 0) finish(false, '시간 종료!');
      const T = events.train; if (T) { const far = near(track.train); if (T.warn && far < 110) { sound.bell(1 - far / 120); if (!S.warned) { S.warned = true; sound.horn(1 - far / 140); } } if (far < 90 && (T.warn || T.on)) sound.train(1 - far / 90); if (!T.warn) S.warned = false; }
    }
    const near = q => Math.hypot(q.x - me.car.x, q.z - me.car.z);
    // 부딪히고 떨어진 느낌: 흔들림, 불꽃, 눈
    function feel(a) {
      const c = a.car, E = c.ev, far = a.me ? 0 : near(c); if (far < 60) {
        if (E.land > 5) { if (a.me) { S.shake = Math.min(0.5, E.land * 0.03); sound.thud(0.6); } for (let i = 0; i < 8; i++) spray(a, 1.6, 5); }
        const hit = Math.max(E.hit || 0, (E.bump || 0) * 0.8); if (hit > 3) { if (a.me) { S.shake = Math.max(S.shake, Math.min(0.6, hit * 0.03)); if (E.train) S.impact = 0.6; } if (hit > 4 && !E.snow) fx.spark(_a.set(c.x, c.y + 1, c.z), 0xffc060, 6); sound.thud(clamp(hit / 14, 0.2, 1) * (1 - far / 60)); }
      } c.ev = {}; if (a.me) S.impact *= 0.92;
    }
    function noise() {
      if (S.phase === 'over' && S.t > 2.6) { sound.stopEngine('me'); sound.stopEngine('other'); return; } sound.engine('me', me.car); let c = null, d = 40; actors.forEach(a => { if (!a.me && near(a.car) < d) { d = near(a.car); c = a.car; } }); if (c) sound.engine('other', c, 0.55 * (1 - d / 40)); else sound.stopEngine('other'); if (S.phase === 'race') sound.play();
    }
    // 차체를 땅의 기울기에 맞추고, 쏠림을 더한다
    function place(a, dt) {
      const car = a.car, v = a.v, m = a.model.root, [w, l] = car.spec.size, fxx = Math.sin(car.h), fz = Math.cos(car.h), gy = (p, q) => track.ground(car.x + fxx * p - fz * q, car.z + fz * p + fxx * q, car.q), k = dt ? 1 - Math.exp(-dt * 14) : 1, acc = dt ? (car.vf - a.vf0) / dt : 0; a.vf0 = car.vf; car.speed = Math.hypot(car.vx, car.vz);
      const pitch = car.grounded ? -Math.atan2(clamp(gy(l * 0.32, 0) - gy(-l * 0.32, 0), -2, 2), l * 0.64) : clamp(-car.vy * 0.018, -0.3, 0.3), bank = car.grounded ? Math.atan2(clamp(gy(0, -w * 0.4) - gy(0, w * 0.4), -1, 1), w * 0.8) : 0;
      v.pitch += (pitch - v.pitch) * (car.grounded ? k : k * 0.3); v.bank += (bank - v.bank) * k; v.roll += (clamp(car.steer * car.vf * 0.0045, -0.14, 0.14) - v.roll) * Math.min(1, dt * 7); v.squat += (clamp(-acc * 0.0028, -0.06, 0.07) - v.squat) * Math.min(1, dt * 8);
      m.position.set(car.x, car.y, car.z); m.rotation.set(v.pitch, car.h, v.bank); m.visible = !(car.ghost > 0 && Math.floor(S.time * 14) % 2); a.model.update(dt, { speed: car.vf, steer: car.steer, roll: v.roll, squat: v.squat, boost: car.boosting }); if (a.me) core.set(car.x, car.y, car.z);
    }
    // 뒷바퀴 자리에서 뒤로 튀는 눈
    function spray(a, size, up) { const car = a.car, l = car.spec.size[1] * 0.36, w = car.spec.size[0] * 0.4 * (Math.random() < 0.5 ? -1 : 1), f = Math.sin(car.h), z = Math.cos(car.h); _a.set(car.x - f * l - z * w, car.y + 0.25, car.z - z * l + f * w); _b.set(car.vx * 0.25 + (Math.random() - 0.5) * 5, up * (0.4 + Math.random() * 0.6), car.vz * 0.25 + (Math.random() - 0.5) * 5); fx.puff(_a, _b, { size0: 0.4 * size, size1: 1.5 * size, life: 0.55, color: 0xffffff, color1: 0xe2ecf8, a: 0.7, drag: 2 }); }
    function trail(a, dt) {
      const car = a.car; if (!a.me && near(car) > 55) { a.marks[0] = a.marks[1] = null; return; } const l = car.spec.size[1] * 0.33, w = car.spec.size[0] * 0.38, f = Math.sin(car.h), z = Math.cos(car.h), mark = car.grounded && car.speed > 4 && (car.sliding || (car.input.brake && car.vf > 6) || !car.onRoad);
      if (mark) [-1, 1].forEach((e, i) => { const x = car.x - f * l - z * w * e, q = car.z - z * l + f * w * e; skid.add(a.marks, i, x, track.ground(x, q, car.q), q, -z, f); }); else a.marks[0] = a.marks[1] = null;
      if (!car.grounded || car.speed < 5) return; const rate = ((car.sliding ? 34 : 0) + (car.onRoad ? 6 : 40) * Math.min(1, car.speed / 20)) * (a.me ? 1 : 0.5); a.v.dust += rate * dt; while (a.v.dust > 1) { a.v.dust--; spray(a, car.onRoad && !car.sliding ? 0.7 : 1.25, car.onRoad ? 1.8 : 3.4); }
      if (car.boosting) { _a.set(car.x - f * l * 1.7, car.y + 0.5, car.z - z * l * 1.7); _b.set(car.vx * 0.5, 0.6, car.vz * 0.5); fx.light(_a, _b, { size0: 1.1, size1: 0.2, life: 0.22, color: 0x58c8ff, a: 0.8 }); }
    }
    function showroom() { // 차 앞쪽을 천천히 돈다
      const c = me.car, a = c.h + 0.12 + Math.sin(S.time * 0.45) * 0.34, d = camera.aspect < 1 ? 24 : 15, up = camera.aspect < 1 ? 8 : 5.6; // 길 위에만 머물러 가로등에 가리지 않는다
      camera.position.set(c.x + Math.sin(a) * d, c.y + up, c.z + Math.cos(a) * d); look.set(c.x, c.y + (camera.aspect < 1 ? -1.6 : -0.9), c.z); camera.lookAt(look);
    }
    function view(dt, snap) {
      const car = me.car, k = clamp((car.speed || 0) / 42, 0, 1.3), over = S.phase === 'over', want = car.h - (car.vf > 5 ? car.slip * CAM.slip : 0) + (over ? Math.min(1.1, S.t * 0.4) : 0); // 미끄러지는 쪽을 조금 보여 준다
      S.camH = snap ? want : turnTo(S.camH, want, 1 - Math.exp(-dt * CAM.turn)); S.zoom = snap ? k : S.zoom + (k - S.zoom) * (1 - Math.exp(-dt * 2.2)); const y = Math.max(car.y, car.q.y - 3); S.camY = snap ? y : S.camY + (y - S.camY) * (1 - Math.exp(-dt * 5)); S.shake *= Math.exp(-dt * 7);
      const z = (1 + CAM.far * S.zoom) * (camera.aspect < 1 ? 1.35 : 1), f = Math.sin(S.camH), c = Math.cos(S.camH), n = S.shake * Math.sin(S.time * 70);
      camera.position.set(car.x - f * CAM.back * z, S.camY + CAM.up * z + n, car.z - c * CAM.back * z); const floor = track.terrain(camera.position.x, camera.position.z) + 4; if (camera.position.y < floor) camera.position.y = floor;
      look.set(car.x + f * CAM.ahead * z, S.camY + n * 0.5, car.z + c * CAM.ahead * z); camera.lookAt(look);
    }
    // 내 차 위에 떠 있는 노란 화살표
    function marker() { const c = me.car; arrow.visible = S.phase !== 'over'; arrow.position.set(c.x, c.y + 2.9 + Math.sin(S.time * 5) * 0.16, c.z); arrow.rotation.y = S.time * 2.4; }
    function confetti() { const c = me.car, C = [0xff5a4a, 0xffc83a, 0x4fd17a, 0x4aa8ff, 0xff7ac8]; for (let i = 0; i < 90; i++) { _a.set(c.x + (Math.random() - 0.5) * 9, c.y + 2 + Math.random() * 3, c.z + (Math.random() - 0.5) * 9); _b.set(c.vx * 0.8 + (Math.random() - 0.5) * 12, 6 + Math.random() * 9, c.vz * 0.8 + (Math.random() - 0.5) * 12); fx.puff(_a, _b, { size0: 0.45, size1: 0.35, life: 2.2, color: C[i % 5], a: 1, grav: 9, drag: 0.8 }); } }
    // 마을의 움직임: 구경꾼, 내리는 눈, 가까운 집의 굴뚝 연기, 기차 연기
    function scenery(dt) {
      map.updateArena(dt); snow.update(S.time, look, innerHeight); if ((smokeT -= dt) > 0) return; smokeT = 0.16; const c0 = me.car;
      track.props.forEach(o => { if (o.kind !== 'house' || Math.hypot(o.x - c0.x, o.z - c0.z) > 48) return; const c = Math.cos(o.turn), n = Math.sin(o.turn), h = o.size > 1.12 ? 7.0 : 5.7; _a.set(o.x - 1.2 * c - 0.8 * n, o.y + h, o.z + 1.2 * n - 0.8 * c); _b.set(0.5 + Math.random() * 0.3, 1.1, 0.2); fx.puff(_a, _b, { size0: 0.35, size1: 1.5, life: 1.9, color: 0xffffff, color1: 0xdde6f2, a: 0.5 }); });
      if (events.train && events.train.on && near(track.train) < 90) { view3.funnel(events, _a); _b.set(0.3, 2.4, 0.3); fx.puff(_a, _b, { size0: 0.7, size1: 2.6, life: 1.5, color: 0xffffff, color1: 0xc9d3e2, a: 0.75 }); }
    }

    return { S, core, CAM, fog: 0.0011, start, stop, update, key, pause, resume, warmList, select, begin, respawn: () => respawn(me), held, get car() { return me && me.car; }, get me() { return me; }, get actors() { return actors; }, get race() { return race; }, get events() { return events; }, get track() { return track; }, get active() { return S.active; }, get paused() { return S.paused; } };
  }
  window.ApexRaceRun = { createRaceRun };
})();
