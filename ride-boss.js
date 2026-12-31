/* =========================================================================
   RIDE BOSS — 광장 한가운데의 거대 보스. 지프가 주위를 도는 동안 싸운다
   - 모든 공격은 총으로 쏴서 막을 수 있는 투사체이거나, 핵을 쏴서 끊는 충전 공격이다.
   - 새 공격은 PATTERNS 에 항목 하나를 더하고 stages 파일의 patterns 에 이름을 적는다.
     step(t, dt) 는 매 프레임 불린다. B.n: 진행 단계, 끝나면 done(약점이 열려 있을 시간).
   ========================================================================= */
(() => {
  'use strict';
  const { MeshBuilder, paint, glowMat } = window.ApexRideKit;
  const PATTERN_NAMES = ['volley', 'missiles', 'bombs', 'cannon', 'storm'];
  const POD_HP = 1500, CANCEL = [0, 2200, 2600, 3000]; // 어깨 발사기 체력, 단계별 주포를 끊는 데 필요한 피해

  /* ctx: { scene, fx, launch(o), jeep(out), sound(name, pos), callout(...), call(list), shake(n), hurt(n), drop(pos, kind), down() } */
  function createRideBoss(ctx) {
    const { fx } = ctx, V = () => new THREE.Vector3(), rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
    const B = { active: false, alive: false, hp: 1, maxHp: 1, phase: 1, open: 0, act: null, t: 0, n: 0, charge: null, stagger: 0, inv: 0 };
    let rig = null, def = null, core = null, coreMat = null, doors = [], pods = [], beam = null, muzzles = [], hitFlash = 0, dieT = 0, last = '';
    const _j = V(), _p = V(), _q = V(), zones = [];

    function build(d, center) {
      if (rig) { rig.dispose(); if (beam) ctx.scene.remove(beam); }
      def = d; rig = window.ApexDemonRig.createDemon(d.model, { scale: d.scale, tint: d.tint }); ctx.scene.add(rig.root); rig.root.position.set(center.x, 0, center.z); const T = rig.bones.torso;
      // 가슴의 핵과 여닫는 장갑판
      const cage = new MeshBuilder(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; cage.box([Math.cos(a) * 0.20, Math.sin(a) * 0.20, 0], [0.09, 0.075, 0.12], 0x3b4048, [0, 0, a]); } const cg = cage.mesh(paint()); cg.position.set(0, 0.24, 0.55); T.add(cg);
      coreMat = glowMat(0xff5a14, 1.5); core = new THREE.Mesh(new THREE.SphereGeometry(0.155, 18, 14), coreMat); core.position.set(0, 0.24, 0.55); T.add(core);
      doors = [-1, 1].map(s => { const g = new THREE.Group(), b = new MeshBuilder(); b.box([-0.10 * s, 0, 0.03], [0.20, 0.40, 0.05], 0x59626e); b.box([-0.10 * s, 0.10, 0.06], [0.16, 0.05, 0.03], 0xffc020); b.box([-0.10 * s, -0.10, 0.06], [0.16, 0.05, 0.03], 0xffc020); g.add(b.mesh(paint())); g.position.set(0.20 * s, 0.24, 0.66); T.add(g); return { g, s }; });
      // 어깨 미사일 발사기. 부수면 미사일이 줄어든다
      pods = [-1, 1].map(s => {
        const g = new THREE.Group(), b = new MeshBuilder(); b.box([0, 0, 0], [0.34, 0.27, 0.46], 0x4b545e); b.box([0, 0.145, 0], [0.36, 0.03, 0.48], 0xb8401c); b.box([0, -0.17, 0], [0.12, 0.12, 0.2], 0x2a2e34); for (let i = 0; i < 6; i++) b.tube([-0.105 + (i % 3) * 0.105, i < 3 ? 0.06 : -0.06, 0.235], 0.04, 0.04, 0.03, 0x14110f, 10);
        g.add(b.mesh(paint())); const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.02, 0.02), glowMat(0xff3a1a, 2)); lamp.position.set(0, 0, 0.24); g.add(lamp); g.position.set(0.60 * s, 0.86, -0.06); g.rotation.x = -0.25; T.add(g); return { g, s, hp: POD_HP, dead: false };
      });
      // 주포 광선
      beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 12, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: 0xffa050, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); beam.visible = false; beam.frustumCulled = false; ctx.scene.add(beam);
      muzzles = ['foreL', 'foreR'].map((n, i) => { const o = new THREE.Object3D(); o.position.set(i ? -0.205 : 0.205, -0.66, 0.05); rig.bones[n].add(o); return o; });
      // 판정: [위치를 읽을 물체, 반지름(m), 부위]
      const S = d.scale, at = (bone, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); rig.bones[bone].add(o); return o; };
      zones.length = 0; zones.push([core, 0.23 * S, 'core'], [rig.headMesh, 0.25 * S, 'head'], [pods[0].g, 0.25 * S, 'pod0'], [pods[1].g, 0.25 * S, 'pod1'], [at('torso', 0, 0.20, 0.06), 0.50 * S, 'body'], [at('torso', 0, 0.55, 0), 0.42 * S, 'body'], [at('hips', 0, 0, 0), 0.40 * S, 'body'], [at('legL', 0, -0.35, 0), 0.24 * S, 'body'], [at('legR', 0, -0.35, 0), 0.24 * S, 'body'], [muzzles[0], 0.26 * S, 'arm'], [muzzles[1], 0.26 * S, 'arm']);
      Object.assign(B, { active: false, alive: true, hp: d.hp, maxHp: d.hp, phase: 1, open: 0, act: null, t: 0, n: 0, charge: null, stagger: 0, inv: 0, cd: 0 }); dieT = 0; hitFlash = 0; last = ''; rig.root.visible = true; rig.root.rotation.set(0, Math.atan2(-center.x, -center.z), 0); rig.root.updateMatrixWorld(true);
    }
    function start() { B.active = true; B.inv = 2.6; B.cd = 2.8; ctx.sound('roar'); ctx.shake(0.5); }

    const muzzle = i => muzzles[i % 2].getWorldPosition(V());
    const done = (open = 2.2) => { B.act = null; B.cd = open; B.open = open; };
    const flashAt = (p, r = 1.6) => { fx.light(p, _q.set(0, 0, 0), { size0: r, size1: r * 1.8, life: 0.14, color: 0xffd080 }); fx.puff(p, _q.set(rnd(-1, 1), 1.4, rnd(-1, 1)), { size0: 0.6, size1: 2.1, life: 0.55, color: 0xcfc4b0, a: 0.8, drag: 2 }); };
    const orb = (i, side, up, T = 2.7) => { const p = muzzle(i); flashAt(p); ctx.launch({ kind: 'orb', from: p, T, hp: 1, dmg: 6, side, up, r: 0.62, score: 50 }); };

    const PATTERNS = {
      // 화염탄 연사: 옆으로 벌어졌다가 모여든다
      volley: { step(t) { const total = 6 + B.phase * 3; if (t > 0.6 + B.n * 0.26 && B.n < total) { const k = B.n % 5 - 2; orb(B.n, k * 3.2, 1 + Math.abs(k), 2.4); if (B.n % 2 === 0) ctx.sound('orb', _p); B.n++; } if (t > 0.6 + total * 0.26 + 0.5) done(2.2); } },
      // 어깨 미사일: 크게 휘어 들어온다
      missiles: { step(t) {
        const live = pods.filter(p => !p.dead), total = live.length ? 2 + B.phase * 2 - (live.length < 2 ? 2 : 0) : 0; if (!total) { B.act = 'volley'; B.t = 0; B.n = 0; return; }
        if (t > 0.7 + B.n * 0.30 && B.n < total) { const p = live[B.n % live.length].g.getWorldPosition(V()); flashAt(p, 2.4); ctx.sound('launch', p); ctx.launch({ kind: 'missile', from: p, T: 3.3, hp: 40, dmg: 11, side: (B.n % 2 ? 1 : -1) * rnd(5, 11), up: rnd(4, 9), r: 0.75, score: 150 }); B.n++; } if (t > 0.7 + total * 0.30 + 0.9) done(2.4);
      } },
      // 가시 폭탄: 느리지만 단단하고 아프다
      bombs: { step(t) { const total = B.phase >= 2 ? 2 : 1; if (t > 0.9 + B.n * 1.1 && B.n < total) { const p = muzzle(B.n); flashAt(p, 3); ctx.sound('launch', p); ctx.shake(0.12); ctx.launch({ kind: 'bomb', from: p, T: 4.3, hp: 420 + B.phase * 80, dmg: 24, side: (B.n ? 1 : -1) * 3, up: 9, r: 1.15, score: 400 }); B.n++; } if (t > 0.9 + total * 1.1 + 0.6) done(2.6); } },
      // 주포 충전: 핵에 정해진 피해를 주면 끊기고 비틀거린다
      cannon: { step(t, dt) {
        if (!B.charge) { B.charge = { need: CANCEL[B.phase], got: 0, T: 5.2 }; ctx.callout('주포 충전!', '핵을 쏴서 끊으세요', 'warn'); ctx.sound('charge', _p); } B.open = 1; const c = B.charge;
        core.getWorldPosition(_p); if (Math.random() < dt * 40) { _q.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(6); fx.light(_j.copy(_p).add(_q), _q.multiplyScalar(-1.7), { size0: 0.5, size1: 0.1, life: 0.55, color: 0xffb050 }); }
        if (c.got >= c.need) { B.charge = null; B.stagger = 3.4; fx.boom(_p, 6); ctx.sound('boom', _p); ctx.shake(0.4); ctx.callout('공격 차단!', '비틀거리는 동안 피해 2배', 'good'); ctx.drop(_p, 'part'); done(3.4); return; }
        if (t > c.T) { B.charge = null; B.beam = 0.55; ctx.hurt(30); ctx.shake(0.8); ctx.sound('barrett', _p); done(1.6); }
      } },
      // 총공세: 화염탄과 미사일을 한꺼번에
      storm: { step(t) { if (t > 0.6 + B.n * 0.24 && B.n < 18) { if (B.n % 5 === 4) { const p = muzzle(B.n); flashAt(p, 2); ctx.launch({ kind: 'missile', from: p, T: 3.4, hp: 40, dmg: 10, side: rnd(-10, 10), up: rnd(4, 8), r: 0.75, score: 150 }); ctx.sound('launch', p); } else { orb(B.n, rnd(-7, 7), rnd(1, 5), 2.7); if (B.n % 2) ctx.sound('orb', _p); } B.n++; } if (t > 5.6) done(3); } }
    };
    function nextAct() { const pool = Object.entries(def.phases[B.phase - 1].patterns).flatMap(([n, w]) => (n === last ? [] : Array(w).fill(n))); B.act = last = pick(pool); B.t = 0; B.n = 0; B.open = 0; }

    // 맞은 부위에 따라 실제로 들어간 피해를 돌려준다
    function damage(zone, dmg, at) {
      if (!B.alive || !B.active) return { dealt: 0 }; if (B.inv > 0) return { dealt: 0, block: true };
      let k = 1, weak = false; const pod = zone.startsWith('pod') ? pods[+zone[3]] : null;
      if (zone === 'core') { if (B.open > 0 || B.stagger > 0) { k = 2.2; weak = true; } else k = 0.6; } else if (zone === 'head') { k = 1.3; } else if (zone === 'arm') k = 0.7;
      if (B.stagger > 0) k *= zone === 'core' ? 1.5 : 2;
      const n = dmg * k; if (B.charge && weak) B.charge.got += n; else if (B.charge && zone === 'head') B.charge.got += n * 0.3;
      if (pod && !pod.dead) { pod.hp -= dmg; weak = true; if (pod.hp <= 0) { pod.dead = true; pod.g.visible = false; const p = pod.g.getWorldPosition(V()); fx.boom(p, 6.5); ctx.sound('boom', p); ctx.shake(0.35); ctx.callout('발사기 파괴!', '미사일이 줄어듭니다', 'good'); ctx.drop(p, 'bomb'); } }
      B.hp -= n; hitFlash = Math.min(1, hitFlash + 0.35);
      const next = def.phases[B.phase]; if (next && B.hp < B.maxHp * next.below) { B.hp = B.maxHp * next.below; enter(next); }
      if (B.hp <= 0) { B.hp = 0; B.alive = false; B.charge = null; B.beam = 0; dieT = 0.001; ctx.sound('roar'); ctx.down(); } return { dealt: n, weak };
    }
    function enter(p) {
      B.phase++; B.inv = 1.8; B.act = null; B.charge = null; B.cd = 2.2; B.stagger = 0; B.open = 0; ctx.sound('roar'); ctx.shake(0.5); core.getWorldPosition(_p); fx.ring(_p.setY(0.3), 0xff5a1a, 24, 0.9);
      pods.forEach(q => { if (q.dead) { q.dead = false; q.hp = POD_HP; q.g.visible = true; } }); ctx.callout(p.line, p.hint, 'warn'); ctx.call(p.call || []);
    }
    function update(dt, camera, frustum) {
      if (!rig) return; ctx.jeep(_j); const R = rig.root; let attack = 0;
      if (B.alive) {
        const want = Math.atan2(_j.x - R.position.x, _j.z - R.position.z); let d = want - R.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); R.rotation.y += d * Math.min(1, dt * (B.stagger > 0 ? 0.6 : 2.4));
        if (B.active) {
          B.inv = Math.max(0, B.inv - dt); B.stagger = Math.max(0, B.stagger - dt); if (B.beam > 0) B.beam -= dt;
          if (B.act) { B.t += dt; core.getWorldPosition(_p); PATTERNS[B.act].step(B.t, dt); attack = B.act ? 0.42 : 0; } else { B.cd -= dt; if (B.cd <= 0.4) B.open = 0; else if (B.cd > 0) B.open = B.cd; if (B.cd <= 0 && B.stagger <= 0) nextAct(); }
        }
      } else if (dieT) { // 무릎을 꿇고 연쇄 폭발한 뒤 쓰러진다
        const was = dieT; dieT += dt; if (dieT < 3.4 && Math.floor(dieT / 0.22) !== Math.floor(was / 0.22)) { pick(zones)[0].getWorldPosition(_p); _p.x += rnd(-2, 2); _p.y += rnd(-1, 1); _p.z += rnd(-2, 2); fx.boom(_p, rnd(3, 6)); ctx.sound('boom', _p); ctx.shake(0.18); }
        if (was < 3.4 && dieT >= 3.4) { _p.copy(R.position).setY(4); fx.boom(_p, 16); fx.boom(_p.setY(7), 11, 0xffd040); fx.ring(_p.setY(0.4), 0xffb040, 40, 1.3); ctx.shake(1); ctx.sound('barrett', _p); ctx.sound('boom', _p); }
        const k = Math.min(1, Math.max(0, (dieT - 2.4) / 1.6)); R.rotation.x = -k * k * 1.45; R.position.y = -Math.min(1, dieT / 3) * 0.5 - k * 0.6;
      }
      const op = B.alive && (B.open > 0 || B.stagger > 0 || B.charge) ? 1 : 0; doors.forEach(o => { o.k = (o.k || 0) + (op - (o.k || 0)) * Math.min(1, dt * 7); o.g.rotation.y = o.s * o.k * 1.9; });
      const pulse = 1 + Math.sin(performance.now() * (B.charge ? 0.03 : 0.012)) * 0.12, grow = B.charge ? 1 + B.t / B.charge.T * 0.9 : 1; core.scale.setScalar((op ? pulse : 0.85) * grow); coreMat.color.setRGB(op ? 2.2 : 0.5, op ? (B.charge ? 1.3 : 0.55) : 0.06, op ? 0.12 : 0.02);
      hitFlash = Math.max(0, hitFlash - dt * 7); rig.torsoMat.emissive.setHex(B.stagger > 0 ? 0x4a90ff : 0xff6040); rig.torsoMat.emissiveIntensity = Math.max(hitFlash * 0.9, B.stagger > 0 ? 0.6 + Math.sin(performance.now() * 0.02) * 0.3 : 0, B.inv > 0 && B.active ? 0.5 : 0);
      rig.setPose('idle', { speed: 0, aim: B.stagger <= 0, attack, recoil: B.act && B.act !== 'cannon' ? Math.max(0, Math.sin(B.t * 22)) * 0.3 : 0, aimPitch: -0.12, flinch: B.stagger > 0 ? 0.7 : hitFlash * 0.12, flinchSide: Math.sin(performance.now() * 0.004) > 0 ? 1 : -1, crouch: !B.alive });
      rig.update(dt, camera, frustum, false);
      beam.visible = B.beam > 0 && B.alive; if (beam.visible) { core.getWorldPosition(_p); beam.position.copy(_p); _q.copy(_j).setY(1.4); beam.scale.set(0.9 * B.beam / 0.55 + 0.2, 0.9 * B.beam / 0.55 + 0.2, _p.distanceTo(_q)); beam.lookAt(_q); }
    }
    const hide = () => { if (rig) rig.root.visible = false; if (beam) beam.visible = false; B.active = false; B.alive = false; };
    return { B, build, start, update, damage, hide, zones: () => zones.filter(z => !(z[2].startsWith('pod') && pods[+z[2][3]].dead)), corePos: out => core.getWorldPosition(out), get root() { return rig && rig.root; }, get def() { return def; } };
  }
  window.ApexRideBoss = { createRideBoss, PATTERN_NAMES };
})();
