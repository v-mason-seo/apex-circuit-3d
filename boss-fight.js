/* =========================================================================
   BOSS FIGHT — 보스전 진행과 공격 패턴
   - 어떤 보스가 어느 단계에서 무슨 공격을 쓰는지는 stages/stage-NN.js 의 boss 에서 정하고, 여기에는 공격 부품만 둔다.
   - 새 공격은 PATTERNS 에 항목 하나를 더하면 모든 스테이지에서 이름으로 쓸 수 있다.
     step 은 매 프레임 불린다. t: 시작 후 흐른 시간(단계가 오르면 빨라짐), B.n: 진행 단계, 끝나면 begin(null).
     near/far: 플레이어와의 거리가 이보다 가깝거나 멀 때만 고른다.
   ========================================================================= */
(() => {
  'use strict';
  const PATTERN_NAMES = ['fan', 'slam', 'charge', 'rain', 'spiral', 'spikes', 'acid', 'spray', 'brood', 'burrow'];
  const ORB = { fan: { color: 0xff5a14, core: 0xffe9a0, speed: 23, r: 0.44, dmg: 13 }, spiral: { color: 0xd040ff, core: 0xffe0ff, speed: 11, r: 0.36, dmg: 9 }, spray: { color: 0x8cf01a, core: 0xf0ffc0, speed: 20, r: 0.34, dmg: 9, pool: 0.25 } };

  // ctx: stage-run 이 받은 것과 같다. run: { isOver(), spawnFoes(rm, list, summoned) }
  function createBossFight(ctx, run) {
    const { fps, enemyAI, scene } = ctx, rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
    const B = { waves: [], marks: [] }, flat = (g, c, o) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); m.rotation.x = -Math.PI / 2; scene.add(m); return m; };
    const discGeo = new THREE.CircleGeometry(1, 28), rimGeo = new THREE.RingGeometry(0.9, 1, 36), waveGeo = new THREE.RingGeometry(0.955, 1, 64), laneGeo = new THREE.PlaneGeometry(1, 1);
    const wipe = m => { scene.remove(m); m.material.dispose(); };
    function clearHazards() { B.waves.splice(0).forEach(w => wipe(w.m)); B.marks.splice(0).forEach(k => { wipe(k.disc); wipe(k.rim); }); if (B.lane) { wipe(B.lane); B.lane = null; } }
    const phaseOf = () => B.def.phases[B.phase - 1];
    function start(rm, def) {
      const e = ctx.spawnBoss({ name: def.name, hp: def.hp, scale: def.scale, model: def.model, tint: def.tint, x: rm.cx, z: rm.cz, roomId: rm.id }); clearHazards();
      Object.assign(B, { e, rm, def, phase: 1, cd: 0.6, act: 'intro', t: 0, n: 0, last: '', inv: 2.4, stop: false }); e.root.rotation.y = Math.atan2(fps.pos.x - rm.cx, fps.pos.z - rm.cz);
      ctx.sound('roar'); fps.camShake = 0.3; return e;
    }
    const begin = a => { B.act = a; B.t = 0; B.n = 0; B.hit = false; if (a !== 'intro') B.last = a; };
    function aimYaw(e, dt, k = 5) { const w = Math.atan2(fps.pos.x - e.pos.x, fps.pos.z - e.pos.z); let d = w - e.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); e.root.rotation.y += d * Math.min(1, dt * k); return w; }
    function shoot(e, yaw, o, y = 2.9) { // 플레이어 높이로 내려오는 탄
      const from = new THREE.Vector3(e.pos.x + Math.sin(yaw) * 1.5, y, e.pos.z + Math.cos(yaw) * 1.5), d = Math.max(4, Math.hypot(fps.pos.x - from.x, fps.pos.z - from.z)); enemyAI.spawnOrb(from, new THREE.Vector3(Math.sin(yaw), (fps.pos.y - 0.3 - y) / d, Math.cos(yaw)).normalize(), o, e.pos.clone());
    }
    function mark(x, z, r, delay, dmg, acid = 0) { const disc = flat(discGeo, acid ? 0x6ad010 : 0xff3010, 0.3), rim = flat(rimGeo, acid ? 0xc8ff4a : 0xffb030, 0.9); [disc, rim].forEach((m, i) => { m.position.set(x, 0.06 + i * 0.01, z); m.scale.setScalar(i ? r : 0.01); }); B.marks.push({ disc, rim, x, z, r, t: 0, delay, dmg, acid }); }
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
        ctx.boom(new THREE.Vector3(k.x, 0.8, k.z), k.r, k.acid ? 0x8cf01a : 0xff5a1a); if (k.acid) enemyAI.pool(k.x, k.z, k.r * 0.85, k.acid, 5); if (distTo(k.x, k.z) < k.r && fps.pos.y - fps.eyeHeight < 2) hurt(k.dmg, new THREE.Vector3(k.x, 1, k.z)); wipe(k.disc); wipe(k.rim); B.marks.splice(i, 1);
      }
    }
    const PATTERNS = {
      // 부채꼴 화염탄
      fan: { step({ e, dt, t, dist, out }) {
        const yaw = aimYaw(e, dt, 6), n = B.phase, k = t - 0.55; out.attack = k < 0 ? t / 0.55 * 0.44 : 0.5 + (k % 0.45) * 0.9;
        if (k > B.n * 0.45 && B.n < n) { const m = 4 + B.phase; for (let i = 0; i < m; i++) shoot(e, yaw + (i - (m - 1) / 2) * 0.17 + (B.n % 2 ? 0.085 : 0), ORB.fan); B.n++; ctx.sound('orb', dist); } if (k > n * 0.45 + 0.3) begin(null);
      } },
      // 충격파: 점프로 피한다
      slam: { near: 18, step({ e, dt, t, fast, out }) {
        aimYaw(e, dt, 3); out.attack = t < 0.95 ? t / 0.95 * 0.44 : Math.min(1, 0.5 + (t - 0.95));
        if (B.n === 0) { B.n = 1; mark(e.pos.x, e.pos.z, 4.6, 0.95 / fast, 22); } if (t > 0.95 && B.n === 1) { B.n = 2; wave(e.pos.x, e.pos.z, 16); fps.camShake = Math.min(0.3, fps.camShake + 0.2); } if (B.phase >= 2 && t > 1.45 && B.n === 2) { B.n = 3; wave(e.pos.x, e.pos.z, 16); } if (t > 1.8) begin(null);
      } },
      // 돌진: 바닥에 길을 먼저 보여 준다
      charge: { far: 7, step({ e, dt, t, fast, dist, out, go }) {
        if (t < 0.8) { const y = aimYaw(e, dt, t < 0.55 ? 8 : 0); if (!B.lane) B.lane = flat(laneGeo, 0xff3010, 0.35); const yaw = t < 0.55 ? y : e.root.rotation.y; B.lane.scale.set(3, 20, 1); B.lane.rotation.set(-Math.PI / 2, 0, yaw); B.lane.position.set(e.pos.x + Math.sin(e.root.rotation.y) * 10, 0.07, e.pos.z + Math.cos(e.root.rotation.y) * 10); B.lane.rotation.z = e.root.rotation.y; out.attack = 0.4; B.dx = Math.sin(e.root.rotation.y); B.dz = Math.cos(e.root.rotation.y); return; }
        if (B.lane) { wipe(B.lane); B.lane = null; ctx.sound('charge', dist); }
        if (t < 1.85 && !B.stop) { out.charge = true; out.speed = 20; const hit = go(B.dx, B.dz, 20 * fast); if (!B.hit && dist < 2.7 && fps.pos.y - fps.eyeHeight < 3) { B.hit = true; hurt(24, e.pos); } if (hit && t > 0.95) { B.stop = true; B.t = 1.85 / fast; fps.camShake = Math.min(0.3, fps.camShake + 0.2); } return; }
        if (t > 2.75) { B.stop = false; begin(null); } // 멈춘 뒤 잠깐이 반격 기회
      } },
      // 플레이어 발밑과 곳곳에 폭격
      rain: { step({ e, dt, t, out }) {
        aimYaw(e, dt); out.attack = 0.42; if (B.n === 0 || (B.n < B.phase && t > B.n * 0.9)) { B.n++; mark(fps.pos.x, fps.pos.z, 3, 1.15, 18); for (let i = 0; i < 3 + B.phase; i++) { const f = pick(B.rm.free); mark(f.x, f.z, 3, 1.15 + i * 0.08, 18); } } if (t > B.phase * 0.9 + 0.5) begin(null);
      } },
      // 돌면서 뿌리는 나선 탄
      spiral: { step({ e, dt, t, dist, out }) {
        e.root.rotation.y += dt * 2.6; out.attack = 0.5; if (t > 0.5 && t - 0.5 > B.n * 0.13 && B.n < 20) { B.n++; for (let i = 0; i < 3; i++) shoot(e, e.root.rotation.y + i * 2.094, ORB.spiral, 1.5); if (B.n % 3 === 0) ctx.sound('orb', dist); } if (t > 3.4) begin(null);
      } },
      // 땅속으로 가시를 밀어 보낸다. 줄과 줄 사이로 비킨다
      spikes: { step({ e, dt, t, out }) {
        const yaw = aimYaw(e, dt, 6), n = 1 + B.phase, k = t - 0.7; out.attack = k < 0 ? t / 0.7 * 0.44 : 0.5 + (k % 0.75) * 0.6;
        if (k > B.n * 0.75 && B.n < n) { const m = B.phase >= 2 ? 5 : 3; for (let i = 0; i < m; i++) enemyAI.spikeLine(e.pos, yaw + (i - (m - 1) / 2) * 0.38 + (B.n % 2 ? 0.19 : 0), { n: 11, gap: 2.1, r: 1.35, dmg: 17 }, 0.45); B.n++; fps.camShake = Math.min(0.3, fps.camShake + 0.12); } if (k > n * 0.75 + 0.3) begin(null);
      } },
      // 산성 덩이를 뿌린다. 떨어진 자리에 웅덩이가 남는다
      acid: { step({ e, dt, t, dist, out }) {
        aimYaw(e, dt); out.attack = t < 0.5 ? 0.42 : 0.5 + (t * 1.4) % 0.4; if (B.n < 2 + B.phase && t > 0.4 + B.n * 0.5) { const g = 1.0; mark(fps.pos.x, fps.pos.z, 2.8, g, 14, 7); const f = pick(B.rm.free); mark(f.x, f.z, 2.8, g + 0.1, 14, 7); B.n++; ctx.sound('squelch', dist); } if (t > 1.4 + B.phase * 0.5) begin(null);
      } },
      // 산성 물줄기를 부채처럼 훑는다. 웅크리거나 뛰어서 넘기 어려우니 반대쪽으로 돌거나 기둥 뒤로 숨는다
      spray: { far: 5, step({ e, dt, t, dist, out }) {
        if (t < 0.7) { aimYaw(e, dt, 7); out.attack = t / 0.7 * 0.44; B.side = B.side || 1; return; } out.attack = 0.55; const k = (t - 0.7) / 1.7; if (B.n === 0) B.base = Math.atan2(fps.pos.x - e.pos.x, fps.pos.z - e.pos.z);
        while (B.n < 30 && k > B.n / 30) { const a = B.base + B.side * (B.n / 29 - 0.5) * 2.0; e.root.rotation.y = a; shoot(e, a, ORB.spray, 2.6); if (B.n % 4 === 0) ctx.sound('orb', dist); B.n++; } if (k > 1.25) { B.side *= -1; begin(null); }
      } },
      // 알을 깨워 새끼를 부른다. 이미 많으면 쓰지 않는다
      brood: { ok: () => run.foes() < 5, step({ e, dt, t, dist, out }) {
        aimYaw(e, dt, 2); out.attack = t < 0.9 ? t / 0.9 * 0.44 : 0.7; if (t > 0.9 && !B.hit) { B.hit = true; ctx.sound('screech', dist); run.spawnFoes(B.rm, Array.from({ length: 2 + B.phase }, () => ({ kind: B.def.young || 'ripper' })), true); } if (t > 1.6) begin(null);
      } },
      // 땅속으로 파고들어 플레이어 밑에서 솟는다. 모래 둔덕이 다가오다 멈추면 그 자리를 벗어난다
      burrow: { step({ e, dt, t, fast, dist, out }) {
        const r = B.rm, hop = 1 + (B.phase >= 2 ? 1 : 0), dust = (n = 1) => { for (let i = 0; i < n; i++) ctx.boom(new THREE.Vector3(e.pos.x + rnd(-1.2, 1.2), 0.3, e.pos.z + rnd(-1.2, 1.2)), 1.3, 0xd9a05a); };
        B.inv = Math.max(B.inv, B.n < 99 ? 0.25 : 0); if (B.n === 0) { B.n = 1; B.dig = 0; B.puff = 0; B.at = 0; B.hops = 0; ctx.sound('quake', dist); dust(3); }
        if (B.n === 1) { B.dig = Math.min(1, B.dig + dt * 1.5); e.pos.y = -6.5 * B.dig * B.dig; out.attack = 0.42; if (B.dig >= 1) { B.n = 2; B.at = t; } return; }
        if (B.n === 2) { // 둔덕이 쫓아온다
          const dx = fps.pos.x - e.pos.x, dz = fps.pos.z - e.pos.z, d = Math.hypot(dx, dz) || 1, v = Math.min(d, 13 * fast * dt); e.pos.x = Math.max(r.x0 + 2, Math.min(r.x1 - 2, e.pos.x + dx / d * v)); e.pos.z = Math.max(r.z0 + 2, Math.min(r.z1 - 2, e.pos.z + dz / d * v)); e.pos.y = -6.5;
          if ((B.puff -= dt) <= 0) { B.puff = 0.11; dust(); } if ((t - B.at > 0.9 && d < 2.5) || t - B.at > 2.6) { B.n = 3; B.at = t; mark(e.pos.x, e.pos.z, 4.4, 0.75 / fast, 26); ctx.sound('quake', dist); } return; }
        if (B.n === 3) { e.pos.y = -6.5; if (t - B.at > 0.75) { B.n = 4; B.at = t; wave(e.pos.x, e.pos.z, 15); dust(4); ctx.sound('roar'); fps.camShake = Math.min(0.3, fps.camShake + 0.22); } return; }
        if (B.n === 4) { const k = Math.min(1, (t - B.at) / 0.28); e.pos.y = -6.5 * (1 - k) * (1 - k); aimYaw(e, dt, 6); out.attack = 0.55; if (k >= 1) { e.pos.y = 0; if (++B.hops < hop) { if (t - B.at > 0.7) { B.n = 1; B.dig = 0; } else B.hops--; } else { B.n = 99; B.at = t; } } return; }
        aimYaw(e, dt, 2); if (t - B.at > 1.1) begin(null); // 솟은 뒤 잠깐이 반격 기회
      } },
      // 가까이 붙었을 때 할퀴기 (다가가다 저절로 나온다)
      melee: { step({ e, dt, t, dist, out }) {
        aimYaw(e, dt, 7); out.attack = Math.min(1, t / 0.9); if (t > 0.45 && !B.hit) { B.hit = true; ctx.sound('slash', dist); if (dist < 4.6 && fps.pos.y - fps.eyeHeight < 2.6) hurt(18, e.pos); } if (t > 0.95) begin(null);
      } }
    };
    function nextAct(dist) { // 비중만큼 이름을 넣은 통에서, 방금 쓴 공격을 빼고 하나 고른다
      const pool = Object.entries(phaseOf().patterns).flatMap(([n, w]) => { const p = PATTERNS[n]; return (p.ok && !p.ok()) || (p.near && dist >= p.near) || (p.far && dist <= p.far) ? [] : Array(w).fill(n); });
      const list = pool.filter(a => a !== B.last); return pick(list.length ? list : pool.length ? pool : Object.keys(phaseOf().patterns));
    }
    function enterPhase(e, want) {
      B.phase = want; B.inv = 1.6; e.pos.y = 0; begin('intro'); if (B.lane) { wipe(B.lane); B.lane = null; } ctx.sound('roar'); fps.camShake = 0.3; wave(e.pos.x, e.pos.z, 14, 13);
      const p = phaseOf(); if (p.call && p.call.length) run.spawnFoes(B.rm, p.call.map(kind => ({ kind })), true);
      ctx.callout(`${want}페이즈`, p.line || '', p.hint || '', 'warn'); const f = pick(B.rm.free); ctx.supply(f.x, f.z);
    }
    // enemy-ai 의 step 과 같은 모양의 자세 정보를 돌려준다
    function step(e, dt) {
      const out = { speed: 0, aiming: true, attack: 0, charge: false }, dist = distTo(e.pos.x, e.pos.z); if (run.isOver() || !fps.active) return out;
      if (e.fx) { e.fx.frozen = 0; e.fx.stun = 0; } e.stunTimer = 0; e.knockVel.set(0, 0, 0); if (B.inv > 0) B.inv -= dt;
      const hpP = e.hp / e.maxHp; let want = 1; B.def.phases.forEach((p, i) => { if (i && hpP < p.below) want = i + 1; });
      if (want > B.phase) enterPhase(e, want);
      B.t += dt; const fast = 1 + (B.phase - 1) * 0.12, t = B.t * fast, A = ctx.arena();
      const go = (dx, dz, sp) => { e.pos.x += dx * sp * dt; e.pos.z += dz * sp * dt; const p = new THREE.Vector3(e.pos.x, 1.72, e.pos.z), hit = A.resolveCircleCollision(p, 1.5, false).hitWall; const r = B.rm; e.pos.x = Math.max(r.x0 + 1.6, Math.min(r.x1 - 1.6, p.x)); e.pos.z = Math.max(r.z0 + 1.6, Math.min(r.z1 - 1.6, p.z)); return hit; };
      if (B.act === 'intro') { aimYaw(e, dt); out.attack = 0.42; if (B.t > (B.phase === 1 ? 2 : 1.3)) { begin(null); B.cd = 0.5; } return out; }
      if (B.act) { PATTERNS[B.act].step({ e, dt, t, fast, dist, out, go }); return out; }
      // 다음 공격까지 다가온다
      const yaw = aimYaw(e, dt); B.cd -= dt; if (dist > 5) { go(Math.sin(yaw), Math.cos(yaw), 4.6 * fast); out.speed = 4.6 * fast; }
      if (dist < 3.8 && B.cd < 0.6) { begin('melee'); B.cd = 0.8; } else if (B.cd <= 0) { B.stop = false; begin(nextAct(dist)); B.cd = rnd(0.7, 1.2) / fast; }
      return out;
    }
    // 보스전에서 처음 나올 이펙트를 미리 한 번 만들어 둔다 (셰이더 준비용)
    function warm(p) { const m = flat(discGeo, 0xffffff, 0.01); m.position.copy(p); setTimeout(() => { wipe(m); enemyAI.clear(); }, 0); enemyAI.spawnOrb(p, new THREE.Vector3(0, -1, 0), ORB.fan, p); }
    return { B, start, step, stepHazards, clearHazards, warm };
  }
  window.ApexBossFight = { createBossFight, PATTERN_NAMES };
})();
