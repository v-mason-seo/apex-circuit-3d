/* =========================================================================
   RACE COMBAT — 추격전의 싸움: 내구도(HP), 추격자의 총격과 들이받기, 내 차의 꼬챙이, 추격자의 자리 잡기와 재합류
   - 나는 총알이 없다. 꼬챙이(옆·뒤)와 들이받기로만 피해를 준다. 추격자는 총과 들이받기를 쓴다.
   - 추격자의 자리(role): back 뒤에서 사격, side 옆에 붙어 들이받기, front 앞질러 가서 뒤로 사격. 어느 자리든 내 둘레를 벗어나지 않는다.
   - 총알은 내 차를 기준으로 곧게 날아오므로, 조준선이 보일 때 핸들을 꺾으면 피할 수 있다.
   - createCombat() 은 three 를 쓰지 않아 node 에서도 돌려 볼 수 있다. 화면에 그리는 일은 createView() 가 맡는다.
   ========================================================================= */
(() => {
  'use strict';
  const P = window.ApexRacePhysics, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // dmg: 추격자가 주는 피해의 배수, wait: 한 대가 총을 다시 쏘기까지의 시간(초), rest: 한 대가 쏜 뒤 다음 차가 겨누기까지의 틈(초)
  const LEVEL = { easy: { dmg: 0.7, wait: [6, 9], rest: 3.4 }, normal: { dmg: 1, wait: [4, 7], rest: 2.5 }, hard: { dmg: 1.35, wait: [3, 5], rest: 1.4 } };
  const GUN = { aim: 0.6, shots: 4, gap: 0.11, speed: 34, spread: 0.06, dmg: 1, near: 5, far: 27, life: 1.1 }; // aim: 조준선이 보이는 시간, speed: 내 차에서 본 총알의 빠르기 (m/s)
  const SPIKE = { time: 0.3, wait: 0.85, side: 2.1, back: 2.9, dmg: 34, push: 7 };                                  // side, back: 꼬챙이가 닿는 거리 (m)
  const RAM = { min: 1.3, hurt: 0.38, give: 2.6, cap: 14, wait: 0.45 };                                              // hurt: 부딪혀 바뀐 속도(m/s)당 내가 받는 피해, give: 추격자가 받는 피해
  const ROLE = { back: [-11, -14], side: [0, -1], front: [15, 19] }, JOIN = 42, LOST = 75, AHEAD = 55;              // 내 차에서 떨어진 자리 (m), 다시 나타나는 거리, 뒤처지거나 앞서 나갔다고 보는 거리
  const HURT = { fall: 10, train: 20, rock: 6 }, HEAL = 10;                                                         // 추락·열차·낙석으로 깎이는 내구도, 추격자를 부쉈을 때 되찾는 내구도

  function createCombat(track, cfg, random = Math.random) {
    const K = LEVEL[cfg.level] || LEVEL.normal, bullets = [], out = [], rnd = (a, b) => a + random() * (b - a); let all = [], foes = [], me = null, pause = 0;
    const C = { bullets, out, kills: 0, spike: { t: 0, wait: 0, hit: new Set() }, reset, step, stab, inReach, LOST, AHEAD };
    const say = (type, o) => out.push({ type, ...o }), alive = a => !a.dead && !a.car.falling;

    function reset(actors) {
      all = actors; me = actors.find(a => a.me); foes = actors.filter(a => !a.me); bullets.length = out.length = 0; C.kills = 0; pause = 3; Object.assign(C.spike, { t: 0, wait: 0 }); C.spike.hit.clear();
      all.forEach((a, i) => Object.assign(a, { hp: a.car.spec.hp, max: a.car.spec.hp, dead: false, gone: false, back: 0, ramAt: 0, byMe: 0, role: 'back', slot: 0, roleT: rnd(2, 5) + i, aim: 0, shots: 0, shotT: 0, wait: rnd(2, 4) + i * 0.8, flash: 0 }));
    }
    // 내 차 기준의 자리: along 앞뒤(앞이 +), side 좌우(오른쪽이 +), 두 차 사이의 빈틈
    function rel(a) {
      const c = me.car, q = a.car, f = Math.sin(c.h), z = Math.cos(c.h), dx = q.x - c.x, dz = q.z - c.z, along = dx * f + dz * z, side = -dx * z + dz * f; return { along, side, gapL: Math.abs(along) - (c.spec.size[1] + q.spec.size[1]) / 2, gapW: Math.abs(side) - (c.spec.size[0] + q.spec.size[0]) / 2 };
    }
    // 꼬챙이가 닿는 쪽: 'left' | 'right' | 'back' | ''
    function inReach(a) { if (!alive(a) || a.car.ghost > 0 || Math.abs(a.car.y - me.car.y) > 2) return ''; const r = rel(a); return r.gapL < -0.3 && r.gapW < SPIKE.side ? (r.side > 0 ? 'right' : 'left') : r.along < 0 && r.gapL < SPIKE.back && r.gapW < 0.3 ? 'back' : ''; }
    function stab() { const s = C.spike; if (!me || !alive(me) || s.wait > 0) return false; s.t = SPIKE.time; s.wait = SPIKE.wait; s.hit.clear(); say('stab', {}); return true; }

    function hurtMe(dmg, why, at) { if (me.dead || me.car.ghost > 0 && why !== 'fall') return; me.hp = Math.max(0, me.hp - dmg); me.flash = 1; say('hurt', { dmg, why, ...at }); if (me.hp <= 0) wreck(me); }
    function hurt(a, dmg, why) { if (!alive(a)) return; a.hp = Math.max(0, a.hp - dmg); a.flash = 1; a.byMe = 4; say('foe', { a, dmg, why }); if (a.hp <= 0) { wreck(a); score(a, 'wreck'); } }
    function score(a, how) { C.kills++; if (!me.dead) me.hp = Math.min(me.max, me.hp + HEAL); say('kill', { a, how }); }
    // 부서진 차는 튀어 올라 구르다가 터진다
    function wreck(a) { const c = a.car; a.dead = true; a.aim = a.shots = 0; a.boomT = 0.65; a.back = rnd(...cfg.rejoin); c.ghost = 99; c.grounded = false; c.vy = 7; c.yaw = 3; say('down', { a }); }
    // 화면 밖 뒤쪽에서 다시 따라붙는다. 다리와 점프대 위에는 놓지 않는다
    function rejoin(a) {
      const s = Math.max(4, me.car.s - JOIN - foes.indexOf(a) * 5); if (me.car.falling || track.onBridge(s) || track.jumps.some(j => Math.abs(j.s - s) < 16)) return false; const fresh = a.dead || a.gone || a.car.falling, c = a.car, v = Math.max(14, me.car.vf);
      P.place(c, track, s, foes.indexOf(a) % 2 ? 1.8 : -1.8); c.ev = {}; c.ghost = 0.6; c.vx = Math.sin(c.h) * v; c.vz = Math.cos(c.h) * v; c.vf = v; Object.assign(a, { dead: false, gone: false, back: 0, role: 'back', roleT: rnd(1, 3), aim: 0, shots: 0, wait: rnd(1.5, 3), byMe: 0 }); if (fresh) a.hp = a.max; if (a.driver) a.driver.reset(); say('join', { a }); return true;
    }
    // 자리 나누기: 앞에는 최대 두 대, 옆에도 최대 두 대
    function roles(dt) {
      const last = track.finish - me.car.s < 200, count = { back: 0, side: 0, front: 0 }; foes.forEach(a => { if (alive(a)) count[a.role]++; });
      foes.forEach((a, i) => {
        if (!alive(a)) return; if (last && a.role === 'front') { a.role = 'back'; a.roleT = 4; }
        const there = a.role !== 'front' || a.car.s - me.car.s > 8; if (there || (a.tryT = (a.tryT || 0) + dt) > 12) a.roleT -= dt; // 앞자리는 앞지른 뒤부터 시간을 잰다
        if (a.roleT <= 0) { a.tryT = 0; const hunt = a.hunt || 0.5, pick = random() < 0.2 + hunt * 0.3 ? 'side' : random() < 0.75 && !last ? 'front' : 'back'; count[a.role]--; a.role = pick !== 'back' && count[pick] >= 2 ? 'back' : pick; count[a.role]++; a.roleT = a.role === 'side' ? rnd(5, 8) : rnd(6, 10); }
        const [p, q] = ROLE[a.role]; a.want = p + (q - p) * (i % 3) / 2;
      });
    }
    function guns(dt) {
      const c = me.car; if (foes.some(a => a.aim > 0 || a.shots > 0)) pause = K.rest; else pause -= dt; // 한 번에 한 대씩 쏜다
      foes.forEach(a => {
        a.wait -= dt; const r = rel(a), far = Math.hypot(r.along, r.side), ok = alive(a) && !(a.car.ghost > 0) && alive(me) && !(c.ghost > 0) && Math.abs(r.along) > 4 && far > GUN.near && far < GUN.far; if (!ok) { a.aim = a.shots = 0; return; }
        if (a.shots > 0) { if ((a.shotT -= dt) <= 0) { a.shotT = GUN.gap; shoot(a); if (--a.shots === 0) a.wait = rnd(...K.wait); } }
        else if (a.aim > 0) { if ((a.aim -= dt) <= 0) { a.aim = 0; a.shots = GUN.shots; a.shotT = 0; } }
        else if (a.wait <= 0 && pause <= 0) { a.aim = GUN.aim; pause = K.rest; }
      });
    }
    const muzzle = a => a.car.y + (a.car.spec.gun || 1.9);
    function shoot(a) {
      const c = me.car, q = a.car, y = muzzle(a), dx = c.x - q.x, dz = c.z - q.z, n = Math.hypot(dx, dz) || 1, turn = Math.atan2(dx, dz) + (random() - 0.5) * 2 * GUN.spread, x = Math.sin(turn), z = Math.cos(turn);
      const b = { x: q.x + x * 1.6, y, z: q.z + z * 1.6, vx: c.vx + x * GUN.speed, vy: (c.y + 0.9 - y) / (n / GUN.speed), vz: c.vz + z * GUN.speed, h: turn, t: 0 }; bullets.push(b); say('shot', { a, x: b.x, y: b.y, z: b.z });
    }
    function fly(dt) {
      const c = me.car, f = Math.sin(c.h), z = Math.cos(c.h), w = c.spec.size[0] / 2 + 0.25, l = c.spec.size[1] / 2 + 0.25;
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i]; b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const dx = b.x - c.x, dz = b.z - c.z;
        if (alive(me) && !(c.ghost > 0) && Math.abs(dx * f + dz * z) < l && Math.abs(-dx * z + dz * f) < w && Math.abs(b.y - c.y - 0.9) < 1.8) { hurtMe(GUN.dmg * K.dmg, 'shot', { x: b.x, y: c.y + 0.9, z: b.z }); bullets.splice(i, 1); } else if (b.t > GUN.life) bullets.splice(i, 1);
      }
    }
    function spikes(dt) {
      const s = C.spike, c = me.car; s.wait = Math.max(0, s.wait - dt); if (s.t <= 0) return; s.t -= dt;
      foes.forEach(a => {
        const way = !s.hit.has(a) && inReach(a); if (!way) return; s.hit.add(a); const q = a.car, k = SPIKE.push * Math.min(1.5, 2.4 / q.spec.mass), e = way === 'right' ? 1 : way === 'left' ? -1 : 0, f = Math.sin(c.h), z = Math.cos(c.h);
        if (e) { q.vx -= z * e * k; q.vz += f * e * k; } else { q.vx -= f * k; q.vz -= z * k; } q.shove = Math.max(q.shove, Math.min(0.8, 1.6 / q.spec.mass)); hurt(a, SPIKE.dmg, 'spike');
      });
    }
    // 들이받기. 바뀐 속도만큼 다치므로 무거운 차는 덜 다친다
    function rams() {
      const E = me.car.ev, by = E.by && foes.find(a => a.car === E.by);
      if (by && E.bump > RAM.min && !(me.ramAt > 0)) { me.ramAt = RAM.wait; hurtMe(Math.min(RAM.cap, E.bump * RAM.hurt * K.dmg), 'ram', { x: (me.car.x + by.car.x) / 2, y: me.car.y + 1, z: (me.car.z + by.car.z) / 2 }); }
      foes.forEach(a => { const V = a.car.ev; if (V.by === me.car && V.bump > RAM.min && !(a.ramAt > 0)) { a.ramAt = RAM.wait; hurt(a, Math.min(60, V.bump * RAM.give), 'ram'); } });
      if (E.train) hurtMe(HURT.train, 'train'); else if (E.rock && !(me.rockAt > 0)) { me.rockAt = 0.6; hurtMe(HURT.rock, 'rock'); } if (E.fall) hurtMe(HURT.fall, 'fall');
      foes.forEach(a => { if (!a.car.ev.fall || a.dead) return; a.aim = a.shots = 0; a.back = rnd(...cfg.rejoin); if (a.byMe > 0) score(a, 'fall'); });
    }
    // P.bump 과 장애물 계산이 끝난 뒤, car.ev 를 지우기 전에 부른다. fight: false 면 총격과 자리 바꾸기를 멈춘다(도착한 뒤)
    function step(dt, fight = true) {
      out.length = 0; all.forEach(a => { a.ramAt -= dt; a.rockAt = (a.rockAt || 0) - dt; a.byMe -= dt; a.flash = Math.max(0, a.flash - dt * 5); if (a.dead && a.boomT > 0 && (a.boomT -= dt) <= 0) { a.gone = true; say('boom', { a }); } });
      if (!fight) { bullets.length = 0; foes.forEach(a => { a.aim = a.shots = 0; }); return; }
      rams(); roles(dt); guns(dt); fly(dt); spikes(dt);
      foes.forEach(a => { const ds = a.car.s - me.car.s; if (a.dead || a.car.falling) { if (a.car.falling && a.car.lostT > 1.2) a.gone = true; if ((a.back -= dt) <= 0) rejoin(a); } else if (ds < -LOST || ds > AHEAD || a.stuck) { if (rejoin(a)) a.stuck = false; } });
    }
    return C;
  }

  /* ------------------------------ 모양: 총알과 조준선 ------------------------------ */
  function createView(parent) {
    const { glowMat } = window.ApexRideKit, MAX = 40, inst = (geo, mat, order) => { const m = new THREE.InstancedMesh(geo, mat, MAX); m.frustumCulled = false; m.renderOrder = order; m.count = 0; parent.add(m); return m; }, shape = (r, l) => new THREE.SphereGeometry(r, 8, 6).scale(1, 1, l / r / 2);
    const core = inst(shape(0.17, 1.7), glowMat(0xffe27a, 1.7), 3), ink = inst(shape(0.29, 2.1), new THREE.MeshBasicMaterial({ color: 0xb3200c }), 2), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), A = new THREE.Vector3(), B = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);
    const lines = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.05, 1).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: 0xff2a14, transparent: true, depthWrite: false })); m.visible = false; m.frustumCulled = false; parent.add(m); return m; });
    return {
      update(C, actors, me, time) {
        const n = Math.min(MAX, C.bullets.length); core.count = ink.count = n; for (let i = 0; i < n; i++) { const b = C.bullets[i]; M.compose(A.set(b.x, b.y, b.z), Q.setFromAxisAngle(UP, b.h), S); core.setMatrixAt(i, M); M.setPosition(b.x, b.y - 0.12, b.z); ink.setMatrixAt(i, M); } core.instanceMatrix.needsUpdate = ink.instanceMatrix.needsUpdate = true;
        let k = 0; actors.forEach(a => { if (a.me || !(a.aim > 0) || k >= lines.length) return; const m = lines[k++]; A.set(a.car.x, a.car.y + (a.car.spec.gun || 1.9), a.car.z); B.set(me.car.x, me.car.y + 1, me.car.z); m.visible = true; m.position.copy(A); m.lookAt(B); m.scale.z = A.distanceTo(B); m.material.opacity = (Math.floor(time * 16) % 2 ? 0.85 : 0.45); }); for (; k < lines.length; k++) lines[k].visible = false;
      },
      clear() { core.count = ink.count = 0; lines.forEach(m => { m.visible = false; }); }
    };
  }
  window.ApexRaceCombat = { createCombat, createView, LEVEL, SPIKE };
})();
