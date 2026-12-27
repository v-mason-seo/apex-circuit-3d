/* =========================================================================
   ENEMY AI — 둠·보더랜드풍 적 종류와 행동
   - KINDS: 종류별 이름·체력·속도·공격. 외형과의 연결은 models/enemies/models.json 의 kind 에서 한다.
   - 총을 쓰는 종류(gun)는 fps-system.js 의 기존 사격 AI 를 쓰고, 나머지는 여기서 움직인다.
   ========================================================================= */
(() => {
  'use strict';
  // reach/hit/rest: 근접 거리·피해·쉬는 시간, orb: 원거리 탄, charge: 돌진, hover: 떠 있는 높이
  const KINDS = {
    marauder: { label: '약탈자', hp: 1, gun: true },
    sniper:   { label: '저격광', hp: 1, gun: true },
    brute:    { label: '배드애스 오우거', hp: 1.25, gun: true },
    psycho:   { label: '사이코', hp: 0.9, spd: 8.0, reach: 2.1, hit: 10, dur: 0.62, rest: 0.8, range: 34, orb: { color: 0xc8d0d8, core: 0xffffff, speed: 24, r: 0.15, dmg: 7, spin: true }, throwOnly: true },
    bomber:   { label: '자폭병', hp: 0.95, spd: 6.8, reach: 2.6, fuse: 0.42, blast: 5.2, hit: 34 },
    pinky:    { label: '핑키', hp: 2.4, spd: 5.6, reach: 2.5, hit: 13, dur: 0.6, rest: 1.0, charge: { min: 6, max: 24, speed: 17, time: 1.15, wind: 0.5, dmg: 17, cd: 3.4 }, range: 26, orb: { color: 0xb6e33a, core: 0xf0ffb0, speed: 19, r: 0.2, dmg: 7 }, throwOnly: true },
    skull:    { label: '불타는 해골', hp: 0.45, spd: 5.0, hover: 0.15, reach: 1.4, hit: 6, dur: 0.4, rest: 1.0, charge: { min: 3, max: 26, speed: 21, time: 0.9, wind: 0.38, dmg: 9, cd: 2.2 } },
    imp:      { label: '임프', hp: 0.9, spd: 5.0, reach: 2.1, hit: 9, dur: 0.75, range: 48, keep: [8, 24], cd: [1.9, 3.0], orb: { color: 0xff6a14, core: 0xffe08a, speed: 23, r: 0.24, dmg: 9 } },
    gazer:    { label: '게이저', hp: 1.7, spd: 3.2, hover: 0.9, reach: 2.2, hit: 12, dur: 0.95, range: 58, keep: [9, 26], cd: [2.2, 3.4], orb: { color: 0x3a8cff, core: 0xdff2ff, speed: 17, r: 0.36, dmg: 12, splash: 2.2 } },
    baron:    { label: '지옥 남작', hp: 2.1, spd: 4.4, reach: 2.9, hit: 20, dur: 0.85, range: 52, keep: [5, 20], cd: [1.9, 2.8], shots: 2, gap: 0.16, orb: { color: 0x58f03a, core: 0xeaffc8, speed: 26, r: 0.3, dmg: 9 } },
    mancubus: { label: '만큐버스', hp: 2.6, spd: 2.2, range: 55, keep: [10, 30], cd: [2.3, 3.3], dur: 1.0, spread: 3, both: true, orb: { color: 0xff8a1e, core: 0xfff0a0, speed: 21, r: 0.32, dmg: 9, splash: 2.4 } }
  };

  function glowTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }

  /* ctx: { scene, fps, enemies, arena(), blocked(from, to), damagePlayer(dmg, pos), onBomb(bot), puff(pos, color), sound(name, dist) } */
  function createEnemyAI(ctx) {
    const { scene, fps, enemies } = ctx, orbs = [], spare = [], tex = glowTexture(), coreGeo = new THREE.IcosahedronGeometry(1, 1);
    const _a = new THREE.Vector3(), _b = new THREE.Vector3(), rnd = (a, b) => a + Math.random() * (b - a);

    function spawnOrb(from, dir, o, shooter) {
      const m = spare.pop() || (() => {
        const g = new THREE.Group(); g.add(new THREE.Mesh(coreGeo, new THREE.MeshBasicMaterial()));
        for (let i = 0; i < 4; i++) g.add(new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
        return g;
      })();
      m.children[0].material.color.setHex(o.core); m.children[0].scale.set(o.r * (o.spin ? 2.2 : 0.7), o.r * 0.7, o.r * (o.spin ? 2.2 : 0.7));
      m.children.slice(1).forEach((s, i) => { s.material.color.setHex(o.color); s.material.opacity = 0.95 - i * 0.2; s.scale.setScalar(o.r * (5.2 - i * 0.9)); s.position.copy(dir).multiplyScalar(-i * o.r * 1.5); });
      m.position.copy(from); scene.add(m);
      orbs.push({ m, o, pos: from.clone(), vel: dir.clone().multiplyScalar(o.speed), life: 4, shooter });
    }
    function dropOrb(i) { const o = orbs[i]; scene.remove(o.m); spare.push(o.m); orbs.splice(i, 1); }

    function updateOrbs(dt) {
      clock += dt;
      for (let i = orbs.length - 1; i >= 0; i--) {
        const b = orbs[i]; b.life -= dt; _a.copy(b.vel).multiplyScalar(dt); _b.copy(b.pos).add(_a);
        const wall = ctx.blocked(b.pos, _b), pd = fps.active ? Math.hypot(_b.x - fps.pos.x, _b.z - fps.pos.z) : 99, inY = _b.y > fps.pos.y - fps.eyeHeight - 0.2 && _b.y < fps.pos.y + 0.45;
        const hit = !wall && pd < 0.55 + b.o.r && inY;
        if (hit) ctx.damagePlayer(b.o.dmg, b.shooter);
        else if (wall && b.o.splash && fps.active && _b.distanceTo(fps.pos) < b.o.splash) ctx.damagePlayer(Math.round(b.o.dmg * 0.5), b.shooter);
        if (hit || wall || b.life <= 0) { ctx.puff(b.pos, b.o.color, b.o.r); dropOrb(i); continue; }
        b.pos.copy(_b); b.m.position.copy(_b); if (b.o.spin) b.m.children[0].rotation.y += dt * 26;
      }
    }

    function assign(bot, kind) {
      const k = KINDS[kind] ? kind : null; bot.kind = k; bot.K = KINDS[k] || null;
      bot.ai = { cd: rnd(0.4, 1.6), atk: 0, shot: 0, chargeT: 0, windT: 0, dx: 0, dz: 0, stuck: 0, detour: 0, side: 1, vy: 0, fuse: 0, throwCd: rnd(1, 3) };
    }

    // 벽을 따라 미끄러지며 이동. 막히면 잠깐 옆으로 돌아간다
    function move(e, dx, dz, spd, dt) {
      const A = e.ai, arena = ctx.arena(), ox = e.pos.x, oz = e.pos.z;
      if (A.detour > 0) { A.detour -= dt; const c = 0.25, s = 0.97 * A.side, x = dx * c - dz * s; dz = dx * s + dz * c; dx = x; }
      e.pos.x += dx * spd * dt; e.pos.z += dz * spd * dt;
      let hit = false;
      if (arena) { _a.set(e.pos.x, e.pos.y + 1.72, e.pos.z); hit = arena.resolveCircleCollision(_a, 0.6, false).hitWall; e.pos.x = _a.x; e.pos.z = _a.z; }
      const went = Math.hypot(e.pos.x - ox, e.pos.z - oz);
      A.stuck = went < spd * dt * 0.35 ? A.stuck + dt : 0;
      if (A.stuck > 0.3 && A.detour <= 0) { A.stuck = 0; A.detour = rnd(0.5, 1.1); A.side = Math.random() < 0.5 ? -1 : 1; }
      return hit;
    }
    function fire(e, sideOff = 0, yawOff = 0) {
      const o = e.K.orb, st = e.rig.stature || 1, yaw = e.root.rotation.y;
      const from = new THREE.Vector3(e.pos.x + Math.sin(yaw) * 0.8 + Math.cos(yaw) * sideOff, e.pos.y + 1.25 * st, e.pos.z + Math.cos(yaw) * 0.8 - Math.sin(yaw) * sideOff);
      const d = fps.pos.clone().sub(from); d.y -= 0.25; d.normalize();
      const c = Math.cos(yawOff), s = Math.sin(yawOff), j = 0.05; d.set(d.x * c + d.z * s + rnd(-j, j), d.y + rnd(-j, j) * 0.5, d.z * c - d.x * s + rnd(-j, j)).normalize();
      spawnOrb(from, d, o, e.pos.clone()); ctx.sound('orb', from.distanceTo(fps.pos), from);
    }
    // 차례 나누기: 여럿이 한꺼번에 때리면 피할 수 없으므로 공격 시작 사이에 최소 간격을 둔다
    const GAP = { shoot: 0.6, melee: 0.75, charge: 1.1 }, nextAt = {}; let clock = 0;
    const turn = kind => { if (clock < (nextAt[kind] || 0)) return false; nextAt[kind] = clock + GAP[kind]; return true; };
    const near = (e, reach) => fps.active && Math.hypot(fps.pos.x - e.pos.x, fps.pos.z - e.pos.z) < reach && Math.abs(fps.pos.y - fps.eyeHeight - e.pos.y) < 1.9;

    // 한 프레임 진행. 반환값은 자세 정보
    function step(e, dt, { los, target, awake }) {
      const K = e.K, A = e.ai, arena = ctx.arena(), slow = e.fx && e.fx.chill > 0 ? 0.55 : 1; dt *= slow;
      const dx = target.x - e.pos.x, dz = target.z - e.pos.z, dist = Math.hypot(dx, dz) || 1, ux = dx / dist, uz = dz / dist, footP = fps.pos.y - fps.eyeHeight, dy = footP - e.pos.y;
      const out = { speed: 0, aiming: los, attack: 0, charge: false };
      const want = Math.atan2(dx, dz); let dYaw = want - e.root.rotation.y; dYaw = Math.atan2(Math.sin(dYaw), Math.cos(dYaw));
      if (A.chargeT <= 0) e.root.rotation.y += dYaw * Math.min(1, dt * 9);
      if (A.cd > 0) A.cd -= dt; if (A.throwCd > 0) A.throwCd -= dt;

      if (K.hover !== undefined) { // 비행: 플레이어 높이를 따라간다
        const floor = arena ? arena.getFloorHeightAt(e.pos.x, e.pos.z, e.pos.y).y : 0, y = Math.max(floor + (dist > 6 ? K.hover : 0), los ? footP + (dist > 6 ? K.hover : 0) : floor + K.hover);
        const ceil = arena && arena.getCeilingHeightAt ? arena.getCeilingHeightAt(e.pos.x, e.pos.z, e.pos.y) : Infinity;
        e.pos.y += (Math.min(y, ceil - 2.3 * (e.rig.stature || 1)) - e.pos.y) * Math.min(1, dt * 1.8); if (e.pos.y < 0) e.pos.y = 0;
      } else if (arena) { // 걷는 종류: 계단을 오르고 난간에서 뛰어내린다
        const fy = arena.getFloorHeightAt(e.pos.x, e.pos.z, e.pos.y).y;
        if (e.pos.y > fy + 0.02) { A.vy -= 22 * dt; e.pos.y = Math.max(fy, e.pos.y + A.vy * dt); } else { e.pos.y = fy; A.vy = 0; }
      }
      if (!awake) return out;

      // 몰려서 한 덩어리가 되지 않게 서로 밀어낸다
      for (let i = 0; i < enemies.length; i++) {
        const o = enemies[i]; if (o === e || !o.alive) continue;
        const x = e.pos.x - o.pos.x, z = e.pos.z - o.pos.z, q = x * x + z * z;
        if (q < 1.7 && q > 1e-4 && Math.abs(o.pos.y - e.pos.y) < 1.5) { const f = (1.3 - Math.sqrt(q)) * 2.4 * dt / Math.sqrt(q); e.pos.x += x * f; e.pos.z += z * f; }
      }

      // 돌진 (핑키·해골)
      if (A.windT > 0) {
        A.windT -= dt; out.attack = 0.42; if (A.windT <= 0) { A.chargeT = K.charge.time; A.dx = ux; A.dz = uz; A.hitOnce = false; ctx.sound('charge', dist, e.pos); }
        return out;
      }
      if (A.chargeT > 0) {
        A.chargeT -= dt; out.charge = true; out.speed = K.charge.speed; A.detour = 0;
        const hit = move(e, A.dx, A.dz, K.charge.speed, dt);
        if (!A.hitOnce && near(e, 1.7)) { A.hitOnce = true; ctx.damagePlayer(K.charge.dmg, e.pos); fps.camShake = Math.min(0.3, fps.camShake + 0.16); A.chargeT = Math.min(A.chargeT, 0.12); }
        if (hit && A.chargeT < K.charge.time - 0.15) { A.chargeT = 0; A.cd = K.charge.cd * 1.3; A.daze = 0.7; } else if (A.chargeT <= 0) A.cd = K.charge.cd * rnd(0.8, 1.3);
        return out;
      }
      if (A.daze > 0) { A.daze -= dt; return out; }

      // 진행 중인 공격
      if (A.atk > 0) {
        A.atk += dt / K.dur; out.attack = Math.min(1, A.atk); if (A.mode === 'melee' && dist > 1.5) { move(e, ux, uz, (K.spd || 4) * 0.6, dt); out.speed = 2; }
        if (A.mode === 'melee' && !A.done && A.atk > 0.5) { A.done = true; if (near(e, K.reach + 0.5)) { ctx.damagePlayer(K.hit, e.pos); fps.camShake = Math.min(0.28, fps.camShake + 0.1); } ctx.sound('slash', dist, e.pos); }
        if (A.mode === 'shoot') {
          const n = K.shots || 1;
          while (A.shot < n && A.atk > 0.5 + A.shot * (K.gap || 0)) {
            if (K.spread) { for (let i = 0; i < K.spread; i++) fire(e, (i % 2 ? -1 : 1) * 0.75, (i - (K.spread - 1) / 2) * 0.16); e.recoilAnim = 0.4; } else fire(e, K.both ? 0.6 : -0.35);
            A.shot++;
          }
        }
        if (A.atk >= 1) { A.atk = 0; A.cd = A.mode === 'melee' ? (K.rest || 0.7) * rnd(0.8, 1.3) : K.cd ? rnd(...K.cd) : 0.35; }
        return out;
      }
      const begin = m => { A.atk = 0.001; A.mode = m; A.done = false; A.shot = 0; };

      if (K.fuse) { // 자폭병
        if (A.fuse > 0) { A.fuse -= dt; e.torsoMat.emissive.setHex(0xff3010); e.torsoMat.emissiveIntensity = 2 + Math.sin(A.fuse * 60) * 2; if (A.fuse <= 0) ctx.onBomb(e); return out; }
        if (near(e, K.reach) && los) { A.fuse = K.fuse; ctx.sound('fuse', dist, e.pos); return out; }
      } else if (K.reach && near(e, K.reach)) { if (A.cd <= 0 && turn('melee')) { begin('melee'); return out; } }
      if (K.charge && los && A.cd <= 0 && dist > K.charge.min && dist < K.charge.max && Math.abs(dy) < 1.6 + (K.hover !== undefined ? 1 : 0) && turn('charge')) { A.windT = K.charge.wind; ctx.sound('growl', dist, e.pos); return out; }
      if (K.orb && los && dist < K.range) {
        if (K.throwOnly) { if (Math.abs(dy) > 1.7 && A.throwCd <= 0 && turn('shoot')) { A.throwCd = rnd(2, 3.4); begin('shoot'); return out; } }
        else if (A.cd <= 0 && turn('shoot')) { begin('shoot'); return out; }
      }
      // 이동
      if (K.keep && los) {
        const f = dist > K.keep[1] ? 1 : (dist < K.keep[0] ? -0.6 : 0.12), s = e.strafeDir * 0.75, L = Math.hypot(f, s), sp = K.spd * (f === 1 ? 1 : 0.75);
        if (move(e, (ux * f + uz * s) / L, (uz * f - ux * s) / L, sp, dt)) e.strafeDir *= -1; else if (Math.random() < dt * 0.3) e.strafeDir *= -1;
        out.speed = sp;
      } else if (dist > (K.reach || 3) * 0.7) {
        const wob = K.spd > 6 ? Math.sin(e.stridePhase * 0.35 + e.pos.x) * 0.35 : 0, L = Math.hypot(1, wob); // 사이코는 갈지자로 뛴다
        move(e, (ux + uz * wob) / L, (uz - ux * wob) / L, K.spd, dt); out.speed = K.spd;
      }
      out.speed *= slow;
      return out;
    }

    function clear() { while (orbs.length) dropOrb(0); Object.keys(nextAt).forEach(k => delete nextAt[k]); }
    return { KINDS, assign, step, updateOrbs, spawnOrb, clear, orbs };
  }

  window.ApexEnemyAI = { KINDS, createEnemyAI };
})();
