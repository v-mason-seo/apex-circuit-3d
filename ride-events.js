/* =========================================================================
   RIDE EVENTS — 지프 스테이지의 구간마다 한 번씩 벌어지는 사건
   - truck: 앞질러 달리는 무장 트럭. 뒷바퀴 두 개를 터뜨리면 바로 뒤집힌다
   - heli:  앞을 막아서는 공격 헬기. 조종석이 약점이고, 떨어지면서 아래의 적을 덮친다
   - tower: 금이 간 건물. 기둥 두 개를 쏘면 길 위로 무너져 적을 깔아뭉갠다
   - 어느 구간에 나오는지는 스테이지 파일의 event: { kind, at } 로 정한다. at: 구간의 어디쯤에서 나올지(0~1, 달리는 구간만)
   - 적은 뒤에서 나오지 않는다는 규칙에 맞춰, 트럭과 헬기도 늘 지프 앞쪽에 머문다.
   ========================================================================= */
(() => {
  'use strict';
  const { MeshBuilder, paint, glowMat, rng } = window.ApexRideKit;
  // hp: 체력, wheel·pillar: 부위 체력, score: 부쉈을 때 점수
  const KINDS = {
    truck: { name: '무장 트럭', hp: 4200, wheel: 650, score: 3000, call: ['무장 트럭 출현!', '뒷바퀴를 쏘면 뒤집힙니다'] },
    heli: { name: '공격 헬기', hp: 5600, score: 5000, call: ['공격 헬기 접근!', '조종석을 노리고, 미사일은 쏴서 막으세요'] },
    tower: { name: '무너지는 건물', pillar: 600, score: 1500, call: ['건물이 무너지려 합니다', '빛나는 기둥을 쏴서 적 위로 무너뜨리세요'] }
  };
  const DARK = 0x23272e, STEEL = 0x59626e, RUST = 0x7a3f22, YEL = 0xffc020, RED = 0xb8301c, CONC = 0xa8a294, H = Math.PI / 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

  function truckModel() {
    const g = new THREE.Group(), body = new THREE.Group(), b = new MeshBuilder();
    b.box([0, 0.95, 0], [2.0, 0.35, 5.4], DARK); b.box([0, 1.55, 0.9], [2.1, 1.0, 1.7], RED); b.box([0, 2.2, 0.8], [1.8, 0.6, 1.3], DARK); b.box([0, 2.54, 0.8], [1.95, 0.1, 1.5], RED); b.box([0, 1.4, 2.2], [2.0, 0.7, 1.2], RED); b.box([0, 1.1, 2.9], [2.3, 0.5, 0.25], STEEL);
    [-1, 1].forEach(s => { b.box([1.0 * s, 1.55, -1.3], [0.12, 0.9, 2.7], RUST); b.box([1.08 * s, 1.55, -1.3], [0.05, 0.25, 2.5], YEL); for (let i = 0; i < 4; i++) b.geo(new THREE.ConeGeometry(0.12, 0.5, 6), STEEL, [1.25 * s, 1.75, -2.3 + i * 0.65], [0, 0, -s * H]); });
    b.box([0, 1.4, -2.68], [2.0, 0.6, 0.12], RUST); [-0.7, 0.7].forEach(x => b.box([x, 1.4, -2.75], [0.3, 0.18, 0.04], 0xff3a1a)); b.box([0, 1.25, -1.2], [1.8, 0.12, 2.6], STEEL);
    b.geo(new THREE.CylinderGeometry(0.3, 0.45, 0.8, 12), STEEL, [0, 1.7, -1.2]); b.box([0, 2.45, -1.2], [1.5, 0.75, 1.2], 0x4b545e); for (let i = 0; i < 6; i++) b.tube([-0.45 + (i % 3) * 0.45, i < 3 ? 2.62 : 2.27, -1.82], 0.14, 0.14, 0.06, 0x14110f, 10); b.box([0, 2.87, -1.2], [1.56, 0.1, 1.25], RED);
    body.add(b.mesh(paint())); g.add(body); const wheels = [];
    [[-1, 1.75], [1, 1.75], [-1, -1.75], [1, -1.75]].forEach(([s, z]) => { const w = new MeshBuilder(); w.tube([0, 0, 0], 0.58, 0.58, 0.46, 0x1c1c1e, 16, [0, H, 0]); w.tube([0, 0, 0], 0.26, 0.26, 0.5, YEL, 10, [0, H, 0]); const m = w.mesh(paint()); m.position.set(1.02 * s, 0.58, z); g.add(m); wheels.push(m); });
    // 쏴야 할 뒷바퀴를 감싸는 빛 고리
    const hot = glowMat(0xffa020, 1.7), rings = [2, 3].map(i => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.07, 6, 26), hot); r.position.copy(wheels[i].position); r.position.z -= 0.35; g.add(r); return r; });
    return { g, body, wheels, rings };
  }
  function heliModel() {
    const g = new THREE.Group(), b = new MeshBuilder(), C = 0x4f5a3c;
    b.geo(new THREE.SphereGeometry(1.25, 18, 12), C, [0, 0, 0.3]); b.box([0, 0.1, -0.7], [2.0, 1.9, 2.2], C); b.tube([0, 0.35, -3.3], 0.5, 0.2, 3.6, C, 12); b.box([0, 1.1, -5.1], [0.14, 1.7, 0.8], RED); b.box([0, 0.35, -4.9], [1.9, 0.1, 0.5], C); b.box([0, 1.25, -0.4], [0.9, 0.5, 1.5], DARK); b.tube([0, 1.6, -0.3], 0.12, 0.12, 0.12, STEEL, 8);
    [-1, 1].forEach(s => { b.box([1.5 * s, -0.15, -0.3], [1.5, 0.12, 0.8], C); b.tube([1.9 * s, -0.4, -0.1], 0.3, 0.3, 1.2, STEEL, 12); b.tube([1.9 * s, -0.4, 0.52], 0.22, 0.22, 0.04, 0x14110f, 10); b.box([0.8 * s, -1.45, 0], [0.1, 0.1, 3.2], DARK); [-0.7, 0.8].forEach(z => b.box([0.75 * s, -1.15, z], [0.08, 0.6, 0.08], DARK)); b.box([1.05 * s, 0.1, -0.7], [0.03, 0.5, 1.4], YEL); });
    b.tube([0, -0.95, 1.1], 0.1, 0.1, 1.0, DARK, 8); g.add(b.mesh(paint()));
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.82, 16, 10), glowMat(0xff7a20, 1.5)); eye.position.set(0, 0.35, 0.95); g.add(eye);
    const rb = new MeshBuilder(); rb.box([0, 0, 0], [9.4, 0.05, 0.36], DARK); rb.box([0, 0, 0], [0.36, 0.05, 9.4], DARK); [-1, 1].forEach(s => { rb.box([4.4 * s, 0.005, 0], [0.6, 0.06, 0.37], YEL); rb.box([0, 0.005, 4.4 * s], [0.37, 0.06, 0.6], YEL); }); const rotor = rb.mesh(paint(), false); rotor.position.set(0, 1.72, -0.3); g.add(rotor);
    const tb = new MeshBuilder(); tb.box([0, 0, 0], [0.05, 1.9, 0.2], YEL); const tail = tb.mesh(paint(), false); tail.position.set(0.16, 1.2, -5.1); g.add(tail);
    return { g, eye, rotor, tail };
  }
  // side: 길의 어느 쪽에 서 있는지. 원점은 길 쪽 아래 모서리여서, 그대로 돌리면 길 위로 쓰러진다
  function towerModel(side) {
    const root = new THREE.Group(), fall = new THREE.Group(), b = new MeshBuilder(), r = rng(31), X = -side * 2.6, F = 3.4, n = 5; root.add(fall);
    for (let f = 1; f <= n; f++) {
      const y = f * F; b.box([X, y, 0], [5.4, 0.35, 5.4], CONC); if (f === n) break;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, z]) => b.box([X + x * 2.45, y + F / 2, z * 2.45], [0.5, F, 0.5], 0xb27a5c)); [[0, -2.5, 4.4, 0.25], [0, 2.5, 4.4, 0.25], [2.5, 0, 0.25, 4.4], [-2.5, 0, 0.25, 4.4]].forEach(([x, z, w, d]) => { b.box([X + x, y + 0.65, z], [w, 1.1, d], 0xb27a5c); b.box([X + x * 0.97, y + 2.2, z * 0.97], [w, 2.1, d * 0.6], 0x1a1c22); });
    }
    b.box([X, n * F + 1.9, 0], [4.6, 2.4, 0.3], RED, [0, 0, 0.08]); b.box([X, n * F + 1.9, -0.18], [3.6, 0.4, 0.05], 0xf0ead8, [0, 0, 0.08]); [-1, 1].forEach(s => b.box([X - side * 2.1, F / 2, 2.2 * s], [0.6, F, 0.6], 0x6a5a50)); for (let i = 0; i < 8; i++) b.box([X + (r() - 0.5) * 4, n * F + 0.6, (r() - 0.5) * 4], [0.06, 1.4, 0.06], RUST, [(r() - 0.5), 0, (r() - 0.5)]);
    fall.add(b.mesh(paint())); const hot = glowMat(0xffa020, 1.6);
    const pillars = [-1, 1].map(s => { const g = new THREE.Group(), p = new MeshBuilder(); p.box([0, F / 2, 0], [0.75, F, 0.75], 0x8a6a58); p.box([0, 1.5, 0], [0.9, 0.2, 0.9], DARK); g.add(p.mesh(paint())); [0.9, 2.1].forEach(y => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.3, 0.84), hot); m.position.y = y; g.add(m); }); g.position.set(X + side * 2.2, 0, 2.2 * s); fall.add(g); return g; });
    // 무너진 뒤 길 양쪽에 남는 더미. 지프가 지나갈 가운데는 비운다
    const q = new MeshBuilder(); for (let i = 0; i < 34; i++) { const x = side * (i % 2 ? r() * 5.2 : 12.8 + r() * 5); r() < 0.6 ? q.rock([x, 0.3, (r() - 0.5) * 7], 0.5 + r() * 0.9, r() < 0.5 ? CONC : 0xb27a5c, r) : q.box([x, 0.5, (r() - 0.5) * 6], [1.8, 0.3, 1.3], CONC, [r() - 0.5, r() * 3, r() - 0.5]); }
    const heap = q.mesh(paint()); heap.visible = false; root.add(heap); return { root, fall, pillars, heap };
  }

  /* ctx: { root, fx, map, launch(o), core, sound(name,pos), callout, shake(n), drop(pos,kind), score(n), float(p,t,c,size), blast(p,r,dmg), crush(s,half,dmg), audio(), at(ds,d,y,out), rig() } */
  function createEvents(ctx) {
    const { root, fx, map } = ctx, models = {}, towers = [], E = { cur: null }; let made = null, rotorSfx = null;
    const _a = V(), _b = V(), _c = V();
    const model = k => { if (!models[k]) { models[k] = k === 'truck' ? truckModel() : heliModel(); models[k].g.visible = false; root.add(models[k].g); } return models[k]; };
    // 건물은 멀리서부터 보여야 하므로 판을 시작할 때 세워 둔다
    function start(stage) {
      clear(); if (made !== stage) {
        towers.splice(0).forEach(t => root.remove(t.m.root)); made = stage; let hold = 0;
        stage.legs.forEach((g, i) => { const gate = g.type === 'hold' ? map.gates[hold++] : null; if (!g.event) return; if (g.event.kind !== 'tower') { model(g.event.kind); return; } if (!gate) return; const side = g.event.side || 1, s = gate.s + 13, p = map.path(s, side * 9, {}), m = towerModel(side); m.root.position.set(p.x, 0, p.z); m.root.rotation.y = p.h; root.add(m.root); towers.push({ leg: i, s, side, m }); });
      }
      towers.forEach(t => { t.done = false; t.m.fall.visible = true; t.m.heap.visible = false; t.m.fall.rotation.z = 0; t.m.pillars.forEach(p => { p.visible = true; }); });
    }
    function begin(kind, leg, more = 1) {
      if (E.cur) { if (E.cur.m) end(E.cur); E.cur = null; } const K = KINDS[kind], c = E.cur = { kind, K, t: 0, state: 'on', hp: (K.hp || 0) * more, max: (K.hp || 1) * more, cd: 2.4, n: 0, flash: 0, ds: 62, d: 0, y: 0, pos: V(), roll: 0 };
      if (kind === 'tower') { const t = towers.find(o => o.leg === leg); if (!t || t.done) { E.cur = null; return; } c.tower = t; c.parts = [K.pillar, K.pillar]; c.max = K.pillar * 2; }
      else { c.m = model(kind); c.m.g.visible = true; c.m.g.rotation.set(0, 0, 0); c.side = Math.random() < 0.5 ? -1 : 1; if (kind === 'truck') { c.parts = [K.wheel * more, K.wheel * more]; c.d = 9 * c.side; c.m.rings.forEach(r => { r.visible = true; }); c.m.wheels.forEach(w => { w.visible = true; w.scale.setScalar(1); }); c.m.body.rotation.set(0, 0, 0); } else { c.y = 22; c.ds = 70; c.m.eye.visible = true; } }
      ctx.callout(K.call[0], K.call[1], 'warn'); ctx.sound(kind === 'tower' ? 'lock' : 'roar');
    }
    // 구간이 끝날 때까지 못 부수면 물러간다
    function leave() { const c = E.cur; if (c && c.state === 'on') { if (c.kind === 'tower') { E.cur = null; } else { c.state = 'leave'; c.t2 = 0; } } }
    function clear() { E.cur = null; quiet(); Object.values(models).forEach(m => { m.g.visible = false; }); }

    /* 맞는 부위: fn(중심, 반지름, 부위) */
    const wp = (o, x = 0, y = 0, z = 0) => o.localToWorld(_a.set(x, y, z));
    function zones(fn) {
      const c = E.cur; if (!c || c.state !== 'on') return;
      if (c.kind === 'tower') c.tower.m.pillars.forEach((p, i) => { if (c.parts[i] > 0) fn(wp(p, 0, 1.5, 0), 1.0, `part${i}`); });
      else if (c.kind === 'truck') { [2, 3].forEach((w, i) => { if (c.parts[i] > 0) fn(wp(c.m.wheels[w]), 0.72, `part${i}`); }); fn(wp(c.m.g, 0, 1.7, -1.4), 1.15, 'body'); fn(wp(c.m.g, 0, 1.7, 0.9), 1.1, 'body'); }
      else { fn(wp(c.m.eye), 0.95, 'weak'); fn(wp(c.m.g, 0, 0.1, -0.7), 1.45, 'body'); fn(wp(c.m.g, 0, 0.4, -3.4), 0.8, 'body'); }
    }
    // 실제로 들어간 피해와 약점 여부를 돌려준다
    function damage(zone, dmg, p) {
      const c = E.cur; if (!c || c.state !== 'on' || c.t < 0.6) return { dealt: 0 }; c.flash = 1; let k = zone === 'weak' ? 1.9 : 1, weak = zone !== 'body';
      if (zone.startsWith('part')) {
        const i = +zone[4]; if (c.parts[i] <= 0) return { dealt: 0 }; c.parts[i] -= dmg;
        if (c.parts[i] <= 0) partGone(c, i); if (c.kind === 'tower') return { dealt: dmg, weak };
      }
      if (c.state === 'on') { c.hp -= dmg * k; if (c.hp <= 0) finish(c); } return { dealt: dmg * k, weak };
    }
    function partGone(c, i) {
      ctx.shake(0.35); if (c.kind === 'tower') { const o = c.tower.m.pillars[i], p = o.getWorldPosition(V()).setY(1.5); o.visible = false; fx.boom(p, 3, 0xffa040); ctx.sound('boom', p); if (c.parts.every(v => v <= 0)) { c.state = 'fall'; c.t2 = 0; c.tower.done = true; ctx.callout('무너진다!', '', 'good'); ctx.sound('blast', p); } return; }
      const w = c.m.wheels[2 + i], p = w.getWorldPosition(V()); w.scale.setScalar(0.55); c.m.rings[i].visible = false; fx.boom(p, 2.6); ctx.sound('boom', p); c.roll = i ? -0.13 : 0.13; if (c.parts.every(v => v <= 0)) finish(c); else ctx.callout('바퀴 파괴!', '하나만 더 터뜨리면 뒤집힙니다', 'good');
    }
    function finish(c) {
      if (c.state !== 'on') return; c.state = 'die'; c.t2 = 0; c.vy = 5; quiet(); const p = c.pos.clone(); p.y += 1.5; fx.boom(p, 5); ctx.sound('blast', p); ctx.shake(0.6); const n = ctx.score(c.K.score); ctx.float(p, `${c.K.name} 격파! +${n}`, '#ffc815', 34); ctx.callout(`${c.K.name} 격파!`, '', 'good'); ['part', 'bomb', 'repair'].forEach((k, i) => ctx.drop(_b.copy(p).add(_c.set(rnd(-2, 2), i * 0.4, rnd(-2, 2))).clone(), k));
    }
    // 폭탄이나 폭발물에 휘말렸을 때
    function blast(p, r, dmg) {
      const c = E.cur; if (!c || c.state !== 'on') return; if (c.kind === 'tower') { c.tower.m.pillars.forEach((o, i) => { if (c.parts[i] > 0 && o.getWorldPosition(_b).setY(1.5).distanceTo(p) < r + 0.8) damage(`part${i}`, dmg * 0.7, p); }); return; }
      if (c.pos.distanceTo(p) < r + 2.2) { const q = damage('body', dmg * 0.8, p); if (q.dealt) ctx.float(p, `${Math.round(q.dealt)}`, '#ffffff', 24); }
    }

    const flashAt = p => { fx.light(p, _c.set(0, 0, 0), { size0: 1.6, size1: 2.8, life: 0.14, color: 0xffd080 }); fx.puff(p, _c.set(0, 1.4, 0), { size0: 0.4, size1: 1.5, life: 0.5, color: 0xcfc4b0, a: 0.8 }); };
    const missile = (p, side) => { flashAt(p); ctx.sound('launch', p); ctx.launch({ kind: 'missile', from: p.clone(), T: 3.1, hp: 40, dmg: 9, side, up: rnd(2, 5), score: 150 }); };
    const orb = (p, side) => { flashAt(p); ctx.sound('orb', p); ctx.launch({ kind: 'orb', from: p.clone(), T: 2.7, hp: 1, dmg: 6, side, up: 1, score: 60 }); };
    // 번갈아 쏜다: 미사일 두세 발, 화염탄 연사
    function attack(c, dt, muzzle) {
      c.cd -= dt; if (c.cd > 0 || c.t < 2.5) return; const heli = c.kind === 'heli', mode = c.n % 2, total = mode ? (heli ? 5 : 3) : (heli ? 3 : 2); c.k = (c.k || 0) + 1; const side = (c.k - (total + 1) / 2) * (mode ? 2.4 : 6);
      muzzle(c.k, _b); mode ? orb(_b, side) : missile(_b, side); if (c.k >= total) { c.k = 0; c.n++; c.cd = heli ? 2.7 : 2.9; } else c.cd = mode ? 0.28 : 0.42;
    }
    function rotorSound(c) { // 날개 소리: 잡음을 1초에 12번 끊는다
      if (ctx.bed && ctx.bed('rotor', 'heli', { gain: 0.75 / (1 + Math.max(0, c.pos.distanceTo(ctx.core) - 15) * 0.03) })) return; const A = ctx.audio(); if (!A || rotorSfx) return; const a = A.ctx, len = a.sampleRate, buf = a.createBuffer(1, len, len), D = buf.getChannelData(0); for (let i = 0; i < len; i++) D[i] = (Math.random() * 2 - 1) * Math.pow(1 - (i * 12 % len) / len, 3); const n = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); n.buffer = buf; n.loop = true; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0; g.gain.setTargetAtTime(0.5, a.currentTime, 0.5); n.connect(f); f.connect(g); g.connect(A.out); n.start(); rotorSfx = { a, n, g };
    }
    function quiet() { if (!rotorSfx) return; const { a, n, g } = rotorSfx; g.gain.setTargetAtTime(0, a.currentTime, 0.08); n.stop(a.currentTime + 0.4); rotorSfx = null; }

    function step(dt, S) {
      const c = E.cur; towers.forEach(t => { t.m.root.visible = t.s > S.s - 40 && t.s < S.s + 190; }); if (!c) return; c.t += dt; c.flash = Math.max(0, c.flash - dt * 7); if (c.state !== 'on') c.t2 += dt;
      if (c.kind === 'tower') return stepTower(c, dt, S); const g = c.m.g, ease = (v, to, k) => v + (to - v) * Math.min(1, dt * k);
      if (c.kind === 'truck') {
        if (c.state === 'on') { const bad = c.parts.filter(v => v <= 0).length; c.ds = ease(c.ds, 14 + Math.sin(c.t * 0.7) * 2.5 - bad * 2, 1.3); c.d = ease(c.d, c.side * (2.9 + Math.sin(c.t * 0.5) * 0.7) + (bad ? Math.sin(c.t * 7) * 0.5 : 0), 1.4); attack(c, dt, (k, o) => g.localToWorld(o.set((k % 3 - 1) * 0.45, 2.5, -1.95))); if (bad && Math.random() < dt * 30) fx.spark(c.m.wheels[c.parts[0] <= 0 ? 2 : 3].getWorldPosition(_b), 0xffc040, 2); }
        else if (c.state === 'leave') { c.ds += (10 + c.t2 * 14) * dt; if (c.ds > 110) return end(c); }
        // 닫힌 바리케이드에 닿으면 들이받고 터진다. 직접 부순 것이 아니므로 보상은 없다
        const shut = c.state !== 'die' && map.gates.find(q => q.group.visible && q.s > S.s && S.s + c.ds > q.s - 3.5); if (shut) { const p = c.pos.clone().setY(1.4); fx.boom(p, 6); ctx.sound('blast', p); ctx.shake(0.5); return end(c); }
        if (c.state === 'die') { // 옆으로 구르며 길 밖으로 밀려난다
          c.d += c.side * 7 * dt; c.ds -= S.speed * 0.75 * dt; c.vy -= 14 * dt; c.y = Math.max(0, c.y + c.vy * dt); c.roll += c.side * dt * 5.5; if (c.y <= 0 && c.vy < 0) { c.vy = c.t2 < 1.4 ? 3 : 0; ctx.at(c.ds, c.d, 0.8, _b); fx.boom(_b, 2.6); } if (Math.random() < dt * 26) fx.puff(c.pos, _c.set(0, 2.5, 0), { size0: 0.9, size1: 2.6, life: 0.9, color: 0xff9a30, color1: 0x3a3532, a: 0.85 });
          if (c.t2 > 1.7) { fx.boom(c.pos.clone().setY(1.2), 7); ctx.sound('blast', c.pos); ctx.blast(c.pos.clone().setY(1), 7, 500); return end(c); }
        }
        ctx.at(c.ds, c.d, c.y, c.pos); const p = map.path(S.s + c.ds, 0, {}); g.position.copy(c.pos); g.rotation.set(0, p.h, c.state === 'die' ? c.roll : 0); c.m.body.rotation.z = c.state === 'die' ? 0 : c.roll + Math.sin(c.t * 9) * 0.012; c.m.wheels.forEach(w => { w.rotation.x += S.speed * dt * 1.7; });
        c.m.rings.forEach(r => r.scale.setScalar(1 + Math.sin(c.t * 9) * 0.1)); if (S.speed > 3 && Math.random() < dt * 14) fx.puff(g.localToWorld(_b.set(rnd(-1, 1), 0.2, -2.6)), _c.set(0, 0.9, 0), { size0: 0.3, size1: 1.4, life: 0.6, color: 0xa89a86, a: 0.45 });
      } else {
        rotorSpin(c, dt); if (c.state === 'on') { rotorSound(c); c.ds = ease(c.ds, 27 + Math.sin(c.t * 0.6) * 4, 1.1); c.y = ease(c.y, 7.2 + Math.sin(c.t * 1.1) * 1.3, 1.1); const was = c.d; c.d = ease(c.d, Math.sin(c.t * 0.75) * 8 * c.side, 1.6); c.lean = ease(c.lean || 0, clamp((c.d - was) / Math.max(dt, 1e-3) * 0.05, -0.4, 0.4), 4); attack(c, dt, (k, o) => g.localToWorld(o.set(k % 2 ? 1.9 : -1.9, -0.4, 0.8))); if (c.hp < c.max * 0.45 && Math.random() < dt * 22) fx.puff(g.localToWorld(_b.set(0, 1.2, -1.2)), _c.set(0, 2, 0), { size0: 0.5, size1: 2, life: 0.9, color: 0x4a4440, color1: 0x2c2826, a: 0.8 }); }
        else if (c.state === 'leave') { quiet(); c.y += (4 + c.t2 * 8) * dt; c.ds += 16 * dt; if (c.t2 > 3.5) return end(c); }
        else { // 빙글빙글 돌며 길 위로 떨어져, 아래에 있던 적을 덮친다
          c.vy -= 9 * dt; c.y += c.vy * dt; c.spin = (c.spin || 0) + dt * (4 + c.t2 * 5); c.d = ease(c.d, c.side * 5, 0.8); if (Math.random() < dt * 40) fx.puff(c.pos, _c.set(0, 2, 0), { size0: 0.9, size1: 2.8, life: 0.8, color: 0xff9a30, color1: 0x3a3532, a: 0.9 });
          if (c.y < 0.8) { const p = c.pos.clone().setY(1); fx.boom(p, 10); fx.boom(p.clone().setY(4), 6, 0xffc020); fx.ring(p.clone().setY(0.3), 0xffd070, 22, 0.8); ctx.sound('blast', p); ctx.sound('barrett', p); ctx.shake(0.9); ctx.blast(p, 11, 1200); return end(c); }
        }
        ctx.at(c.ds, c.d, c.y, c.pos); g.position.copy(c.pos); _b.copy(ctx.core).sub(c.pos); g.rotation.set(clamp(-_b.y / 60, 0, 0.25), Math.atan2(_b.x, _b.z) + (c.spin || 0), c.lean || 0, 'YXZ');
      }
      g.updateMatrixWorld(true); // 맞는 부위가 그리기 전에도 제자리에 있게 한다
    }
    function rotorSpin(c, dt) { c.m.rotor.rotation.y += dt * 24; c.m.tail.rotation.x += dt * 30; c.m.eye.scale.setScalar(1 + Math.sin(c.t * 8) * 0.06 + c.flash * 0.12); }
    function stepTower(c, dt, S) {
      const t = c.tower, m = t.m; if (c.state === 'on') { m.fall.rotation.z = -t.side * Math.sin(c.t * 13) * 0.004 * (1 + c.parts.filter(v => v <= 0).length * 5); m.root.updateMatrixWorld(true); map.path(t.s, t.side * 9, _a); c.pos.set(_a.x, 1.5, _a.z); return; }
      const k = Math.min(1, c.t2 / 1.25); m.fall.rotation.z = -t.side * H * k * k * k; if (Math.random() < dt * 40) { map.path(t.s + rnd(-3, 3), t.side * rnd(7, 13), _a); fx.puff(_b.set(_a.x, rnd(0.5, 4), _a.z), _c.set(0, 1, 0), { size0: 0.6, size1: 2.6, life: 0.9, color: 0xc8bca6, a: 0.8 }); }
      if (k < 1) return; m.fall.visible = false; m.heap.visible = true;
      for (let i = 0; i < 9; i++) { map.path(t.s + rnd(-2.5, 2.5), t.side * (9 - i * 2.1), _a); _b.set(_a.x, 1.2, _a.z); for (let q = 0; q < 5; q++) fx.puff(_b, _c.set(rnd(-6, 6), rnd(2, 9), rnd(-6, 6)), { size0: 0.9, size1: 4.2, life: rnd(0.9, 1.7), color: 0xd0c4ae, color1: 0x9a8f7e, a: 0.9, drag: 2.4 }); for (let q = 0; q < 3; q++) fx.puff(_b, _c.set(rnd(-7, 7), rnd(6, 13), rnd(-7, 7)), { size0: 0.45, size1: 0.3, life: 1.2, color: q ? 0xb27a5c : 0x9a978e, grav: 20 }); }
      map.path(t.s, 0, _a); const p = V(_a.x, 0.4, _a.z); fx.ring(p, 0xffe9c0, 26, 0.9); ctx.sound('blast', p); ctx.sound('barrett', p); ctx.shake(1); const n = ctx.crush(t.s, 9, 1700), sc = ctx.score(c.K.score + n * 200); ctx.float(p.setY(5), n ? `${n}명 압사! +${sc}` : `붕괴 +${sc}`, '#ff7a1a', 38); E.cur = null;
    }
    function end(c) { c.m.g.visible = false; quiet(); if (E.cur === c) E.cur = null; }

    // HUD 표시: fn(위치, 글자, 남은 비율, 다급한 정도)
    function marks(fn) {
      const c = E.cur; if (!c || c.state !== 'on' || c.t < 0.6) return; if (c.kind === 'heli') { fn(wp(c.m.eye), '약점!'); return; }
      (c.kind === 'tower' ? c.tower.m.pillars : [c.m.wheels[2], c.m.wheels[3]]).forEach((o, i) => { if (c.parts[i] > 0) fn(wp(o, 0, c.kind === 'tower' ? 1.5 : 0, 0), c.kind === 'tower' ? '기둥' : '바퀴'); });
    }
    // 체력 막대: 이름과 남은 비율
    const bar = () => { const c = E.cur; return !c || c.state !== 'on' ? null : { name: c.kind === 'tower' ? '기둥을 쏘세요' : c.K.name, k: clamp(c.kind === 'tower' ? c.parts.reduce((a, v) => a + Math.max(0, v), 0) / c.max : c.hp / c.max, 0, 1) }; };

    return { E, marks, bar, start, begin, leave, clear, quiet, zones, damage, blast, step, get busy() { return !!E.cur && E.cur.state === 'on'; } };
  }
  window.ApexRideEvents = { KINDS, createEvents };
})();
