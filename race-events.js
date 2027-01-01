/* =========================================================================
   RACE EVENTS — 길 위의 장애물: 건널목을 지나는 무장 열차, 절벽에서 굴러떨어지는 바위, 밀어낼 수 있는 고철(폐차·드럼통·타이어)
   - createEvents(): 위치와 충돌 계산. three 를 쓰지 않아 node 에서도 돌려 볼 수 있다. 자리는 스테이지 파일의 train, boulders, wrecks 에 적는다.
   - 무게가 결과를 정한다. 버스는 폐차를 밀고 지나가지만, 경주차는 튕겨 나온다.
   - createView(): 그 모양을 그린다.
   ========================================================================= */
(() => {
  'use strict';
  const TRAIN = { speed: 13, len: 25, half: 1.3, gap: [9, 15] }, BALL = { r: 1.35 }; // 기차 속도(m/s)·길이·반폭·다음 기차까지(초), 바위 반지름
  const SCRAP = { car: { m: 1.6, r: 1.5 }, drum: { m: 0.12, r: 0.55 }, tires: { m: 0.5, r: 0.9 }, box: { m: 4.5, r: 1.6 } }, DRAG = 11; // 고철의 무게(t)와 반지름, 바닥에 끌려 멈추는 빠르기 (m/s²)

  function createEvents(track, random = Math.random) {
    const line = track.train, wrecks = [], balls = [], spots = (track.def.boulders || []).map((q, i) => ({ ...q, t: 1.5 + i * 2.4 })), fresh = [], p = {}; let u = 0; // u: 기차 머리의 위치. 길 가운데가 0
    const wait = first => { u = -line.a - TRAIN.speed * (first ? 6 + random() * 4 : TRAIN.gap[0] + random() * (TRAIN.gap[1] - TRAIN.gap[0])); };
    const E = {
      balls, wrecks, broke: fresh, train: line ? { s: line.s, get u() { return u; }, get on() { return u > -line.a && u - TRAIN.len < line.b; }, get warn() { return u > -TRAIN.speed * 3.6 && u - TRAIN.len < 3; }, TRAIN } : null,
      // 지금부터 t0~t1 초 사이에 기차가 건널목을 막는지
      trainAt(t0, t1) { if (!line) return false; const m = 7, a = (-m - u) / TRAIN.speed, b = (m + TRAIN.len - u) / TRAIN.speed; return t1 > a && t0 < b; },
      reset() { balls.length = fresh.length = 0; spots.forEach((q, i) => { q.t = 1.5 + i * 2.4; }); if (line) wait(true); E.shut = false; wrecks.length = 0; (track.def.wrecks || []).forEach(([s, d, kind, turn = 0]) => { const a = track.path(s, d, {}), q = {}; track.locate(a.x, a.z, -1, q); wrecks.push({ kind, ...SCRAP[kind], x: a.x, z: a.z, y: a.y, q, s, d, h: a.h + turn, vx: 0, vy: 0, vz: 0, spin: 0, tip: 0, gone: false }); }); },
      step(dt, cars) {
        fresh.length = 0;
        if (line) {
          u += TRAIN.speed * dt; if (u - TRAIN.len > line.b + 4) wait();
          if (E.train.on) cars.forEach(c => {
            const dx = c.x - line.x, dz = c.z - line.z, a = dx * line.dx + dz * line.dz, b = -dx * line.dz + dz * line.dx, r = c.spec.r; if (c.ghost > 0 || c.y > line.y + 3 || a < u - TRAIN.len - r || a > u + r || Math.abs(b) > TRAIN.half + r) return;
            const e = Math.sign(b) || 1, out = TRAIN.half + r - Math.abs(b), front = a > u - 1.2 && Math.abs(b) < TRAIN.half + r * 0.5; c.x += -line.dz * e * out; c.z += line.dx * e * out; const vb = (-c.vx * line.dz + c.vz * line.dx) * e;
            if (front) { c.vx = line.dx * 9 - line.dz * e * 8; c.vz = line.dz * 9 + line.dx * e * 8; c.vy = 6; c.grounded = false; c.yaw += e * 3; c.ev.train = 1; c.ev.hit = Math.max(c.ev.hit || 0, 20); } // 앞에서 받히면 옆으로 튕겨 난다
            else if (vb < 0) { c.vx += line.dz * e * vb * 1.5; c.vz -= line.dx * e * vb * 1.5; c.ev.hit = Math.max(c.ev.hit || 0, -vb); }
          });
        }
        wrecks.forEach(b => push(b, dt, cars));
        spots.forEach(q => { if ((q.t -= dt) > 0) return; q.t = q.every * (0.8 + random() * 0.5); track.path(q.s, 0, p); balls.push({ s: q.s, d: q.side * 25, dir: -q.side, speed: q.speed || 8, r: BALL.r * (0.85 + random() * 0.35), x: 0, y: null, z: 0, vy: 0, roll: 0, end: p.w + 24 }); });
        for (let i = balls.length - 1; i >= 0; i--) {
          const b = balls[i]; b.d += b.dir * b.speed * dt; b.roll += b.speed * dt / b.r; track.path(b.s, b.d, p); b.x = p.x; b.z = p.z; b.h = p.h; b.q = b.q || { i: track.locate(b.x, b.z, -1, {}).i }; const g = (Math.abs(b.d) < p.w ? p.y : track.ground(b.x, b.z, b.q)) + b.r * 0.9;
          if (b.y === null || b.y <= g + 0.05) { b.y = g; b.vy = 0; } else { b.vy -= 24 * dt; b.y += b.vy * dt; if (b.y < g) { if (b.vy < -9 && b.d * b.dir > p.w) b.gone = true; b.y = g; } }
          cars.forEach(c => {
            if (b.gone || c.ghost > 0) return; const dx = c.x - b.x, dz = c.z - b.z, n = Math.hypot(dx, dz); if (n > b.r + c.spec.r * 0.8 || Math.abs(c.y + 0.7 - b.y) > 2.2) return;
            const k = Math.min(1.7, 2 / Math.sqrt(c.spec.mass)), rx = -Math.cos(p.h) * b.dir, rz = Math.sin(p.h) * b.dir; const keep = 1 - 0.36 * Math.min(1, k); c.vx = c.vx * keep + rx * 6 * k; c.vz = c.vz * keep + rz * 6 * k; c.shove = Math.max(c.shove, k * 0.45); c.yaw += (random() - 0.5) * 3 * k; c.ev.rock = 1; c.ev.hit = Math.max(c.ev.hit || 0, 9); b.gone = true; // 무거운 차는 덜 밀린다
          });
          if (b.gone || Math.abs(b.d) > b.end && b.d * b.dir > 0) { fresh.push({ x: b.x, y: b.y, z: b.z, r: b.r }); balls.splice(i, 1); }
        }
      }
    };
    // 고철 하나를 움직인다. 차와 부딪히면 서로의 무게만큼 속도를 나눠 갖고, 길 밖으로 밀리면 떨어진다
    function push(b, dt, cars) {
      if (b.gone) return; const v = Math.hypot(b.vx, b.vz);
      if (v > 0.01 || b.air) {
        b.x += b.vx * dt; b.z += b.vz * dt; b.h += b.spin * dt; track.locate(b.x, b.z, b.q.i, b.q); b.s = b.q.s; b.d = b.q.d; const g = track.ground(b.x, b.z, b.q, b.y); b.air = b.y > g + 0.15;
        if (b.air) { b.vy -= 24 * dt; b.y = Math.max(g, b.y + b.vy * dt); b.tip += b.spin * 0.6 * dt; if (b.q.y - b.y > 14) { b.gone = true; fresh.push({ x: b.x, y: b.y, z: b.z, r: b.r, scrap: true }); } } else { b.y = g; b.vy = 0; const k = Math.max(0, 1 - DRAG * dt / Math.max(0.01, v)); b.vx *= k; b.vz *= k; b.spin *= Math.max(0, 1 - 3 * dt); }
        const hit = track.collide(b.x, b.z, b.r, null, b.y); if (hit) { const vn = b.vx * hit.nx + b.vz * hit.nz; b.x += hit.nx * hit.depth; b.z += hit.nz * hit.depth; if (vn < 0) { b.vx -= hit.nx * vn * 1.3; b.vz -= hit.nz * vn * 1.3; } }
      }
      cars.forEach(c => {
        if (c.ghost > 0 || Math.abs(c.y - b.y) > 1.8) return; const l = c.spec.size[1] / 2 - c.spec.size[0] / 2, fx = Math.sin(c.h), fz = Math.cos(c.h); let best = null;
        for (const e of [-1, 1]) { const dx = b.x - c.x - fx * l * e, dz = b.z - c.z - fz * l * e, n = Math.hypot(dx, dz) || 0.01, deep = b.r + c.spec.size[0] / 2 - n; if (deep > 0 && (!best || deep > best.deep)) best = { deep, nx: dx / n, nz: dz / n }; }
        if (!best) return; const { deep, nx, nz } = best, M = c.spec.mass, all = M + b.m; b.x += nx * deep * M / all; b.z += nz * deep * M / all; c.x -= nx * deep * b.m / all; c.z -= nz * deep * b.m / all;
        const vn = (b.vx - c.vx) * nx + (b.vz - c.vz) * nz; if (vn >= 0) return; const J = -1.3 * vn / (1 / M + 1 / b.m); b.vx += nx * J / b.m; b.vz += nz * J / b.m; c.vx -= nx * J / M; c.vz -= nz * J / M; b.spin += (random() - 0.5) * Math.min(9, J / b.m); c.ev.hit = Math.max(c.ev.hit || 0, J / M); c.ev.scrap = Math.max(c.ev.scrap || 0, -vn); if (J / b.m > 9) { b.vy = Math.min(6, J / b.m * 0.25); b.y += 0.2; b.air = true; }
      });
    }
    E.reset(); return E;
  }

  /* ------------------------------ 모양 ------------------------------ */
  function createView(track, parent) {
    const { cyl, ball, tire } = window.ApexRaceShapes, { MeshBuilder, glowMat } = window.ApexRideKit, W = window.ApexRaceWasteland, M = window.ApexRaceLook.materials(), H = Math.PI / 2, both = f => [-1, 1].forEach(f), g = new THREE.Group(), cars = [], lamps = [], line = track.train, IRON = 0x45403d, RUST = 0x7f3d20, DARK = 0x231f1d, STEEL = 0x77736c, YEL = 0xe8b020, RED = 0x9a2c1c; parent.add(g);
    const solid = f => { const s = new MeshBuilder(), m = new MeshBuilder(), l = new MeshBuilder(), o = new THREE.Group(); f(s, m, l); [[s, M.metal], [m, M.matte], [l, M.glow]].forEach(([b, mat]) => { if (b.pos.length) o.add(b.mesh(mat, mat !== M.glow)); }); return o; };
    if (line) { // 철판과 가시를 두른 무장 열차
      const wheels = (b, list) => list.forEach(z => both(e => { b.geo(cyl(0.42, 0.42, 0.18, 14), DARK, [0.85 * e, 0.62, z], [0, 0, H]); b.geo(cyl(0.16, 0.16, 0.26, 8), STEEL, [0.85 * e, 0.62, z], [0, 0, H]); }));
      const make = (z, f) => { const o = solid(f); g.add(o); cars.push({ o, z }); };
      make(3.6, (b, m, l) => { // 기관차. 머리가 앞(+Z)
        wheels(b, [-2, -0.6, 0.9, 2.3]); b.box([0, 1.0, 0], [2.3, 0.4, 7.0], IRON); b.geo(cyl(0.95, 0.95, 4.2, 16), 0x3a3634, [0, 2.1, 1.2], [H, 0, 0]); [0, 1.4, 2.8].forEach(z => b.geo(cyl(1.0, 1.0, 0.16, 16), RUST, [0, 2.1, z], [H, 0, 0])); W.skull(m, 0, 2.25, 3.55, 3.4);
        b.box([0, 2.3, -2.1], [2.4, 2.4, 2.3], RUST); both(e => { l.box([1.22 * e, 2.8, -2.1], [0.05, 0.6, 1.1], 0xffb04a); [-0.4, 0, 0.4].forEach(z => b.box([1.25 * e, 2.8, -2.1 + z], [0.06, 0.8, 0.07], IRON)); b.box([1.1 * e, 1.7, 1.2], [0.1, 0.9, 3.6], IRON, [0, 0, 0.2 * e]); for (let i = 0; i < 5; i++) b.geo(new THREE.ConeGeometry(0.1, 0.8, 5), STEEL, [1.35 * e, 1.5, -0.4 + i * 0.8], [0, 0, -H * e]); }); b.box([0, 3.6, -2.1], [2.7, 0.2, 2.7], IRON);
        b.geo(cyl(0.44, 0.28, 1.1, 10), DARK, [0, 3.4, 2.4]); l.geo(cyl(0.3, 0.3, 0.1, 12), 0xffdf9a, [0, 3.35, 3.2], [H, 0, 0]); both(e => b.box([0.7 * e, 0.75, 3.9], [1.7, 1.2, 0.14], STEEL, [-0.2, 0.6 * e, 0])); b.box([0, 0.75, 4.35], [0.2, 1.3, 0.2], YEL); W.rag(m, 0, 4.6, -3, RED, 1.6);
      });
      [0, 1, 2].forEach(i => make(10.4 + i * 6.1, (b, m, l) => {
        wheels(b, [-1.8, 1.8]); b.box([0, 1.0, 0], [2.1, 0.3, 5.6], IRON); b.box([0, 0.95, 3.0], [0.2, 0.2, 1.0], DARK);
        if (i === 1) { b.geo(cyl(1.15, 1.15, 5.0, 16), 0x8a5a34, [0, 2.3, 0], [H, 0, 0]); [-1.8, 0, 1.8].forEach(z => b.geo(cyl(1.2, 1.2, 0.16, 16), IRON, [0, 2.3, z], [H, 0, 0])); }
        else { both(e => { [-1.8, -0.6, 0.6, 1.8].forEach((z, k) => b.box([1.15 * e, 1.9 + (k % 2) * 0.12, z], [0.1, 1.7, 1.24], [RUST, 0x5f5a54, 0x6f6a3c, IRON][(k + i) % 4])); for (let k = 0; k < 6; k++) b.geo(new THREE.ConeGeometry(0.09, 0.7, 5), STEEL, [1.15 * e, 2.95, -2.4 + k * 0.96], [0, 0, -0.5 * e]); }); b.box([0, 1.6, 0], [2.1, 0.8, 5.2], DARK); [[-0.4, -1.6], [0.45, -0.3], [-0.3, 1.2]].forEach(([x, z], k) => b.geo(cyl(0.4, 0.4, 1.0, 10), [RED, 0x3f5a4a, YEL][k], [x, 2.4, z])); W.rag(m, 1.1, 3.9, -2.4, i ? DARK : RED, 1.5); W.beam(b, [1.1, 2, -2.4], [1.1, 4.4, -2.4], 0.06, IRON); }
      }));
      // 건널목 경고등. 기둥은 race-landmarks.js 가 세운다
      const red = glowMat(0xff2a20, 1.8), off = new THREE.MeshBasicMaterial({ color: 0x4a1512 }); track.signals.forEach(q => both(e => { const o = new THREE.Mesh(ball(0.2, 12), off); o.position.set(q.x - Math.cos(q.h) * 0.42 * e - Math.sin(q.h) * 0.16, q.y + 2.15, q.z + Math.sin(q.h) * 0.42 * e - Math.cos(q.h) * 0.16); g.add(o); lamps.push({ o, e, red, off }); }));
    }
    // 길 위의 고철
    const KIND = { car: (b, m, l, i) => W.wreck(b, [0x7a4a30, 0x5a6a6a, 0x8a7a50, 0x6a2f24][i % 4], track.random(i + 3)), drum: (b, m, l, i) => { b.geo(cyl(0.42, 0.42, 1.15, 12), [RED, YEL, 0x3f5a4a][i % 3], [0, 0.58, 0]); [0.3, 0.85].forEach(y => b.geo(cyl(0.45, 0.45, 0.07, 12), IRON, [0, y, 0])); }, tires: (b, m) => { [[0, 0, 4], [0.75, 0.2, 2], [-0.3, 0.75, 3]].forEach(([x, z, n]) => { for (let k = 0; k < n; k++) m.geo(tire(0.45, 0.28).rotateZ(H), DARK, [x + (k % 2) * 0.06 - 0.15, 0.14 + k * 0.28, z - 0.3]); }); }, box: b => { b.box([0, 1.1, 0], [2.3, 2.0, 3.0], RUST); [-1.2, -0.7, -0.2, 0.3, 0.8, 1.3].forEach(z => both(e => b.box([1.18 * e, 1.1, z], [0.07, 1.9, 0.18], IRON))); b.box([0, 2.14, 0], [2.4, 0.12, 3.1], IRON); b.box([0, 1.1, 1.53], [0.9, 1.5, 0.06], YEL); } };
    const scrap = (track.def.wrecks || []).map((q, i) => { const o = solid((b, m, l) => KIND[q[2]](b, m, l, i)); g.add(o); return o; });
    // 철문의 문짝. 내가 지나가면 내려온다
    const GT = window.ApexRaceLandmarks.GATE, door = solid((b, m) => { const C = [RUST, 0x5f5a54, 0x6a4a30]; for (let i = -3; i <= 3; i++) b.box([i * GT.half * 2 / 7, GT.height / 2, 0], [GT.half * 2 / 7 - 0.05, GT.height, 0.5], C[(i + 3) % 3]); [1.4, 4.4, 7.4].forEach(y => { b.box([0, y, -0.35], [GT.half * 2, 0.5, 0.25], IRON); for (let i = -4; i <= 4; i++) b.geo(new THREE.ConeGeometry(0.16, 0.9, 6), STEEL, [i * 1.35, y, -0.7], [-H, 0, 0]); }); for (let i = -5; i <= 5; i++) b.geo(new THREE.ConeGeometry(0.26, 1.2, 6), STEEL, [i * 1.15, -0.5, 0], [Math.PI, 0, 0]); W.skull(m, 0, 5.4, -0.7, 5); }), at = track.path(track.finish, 0, {}); door.position.set(at.x, at.y + GT.height, at.z); door.rotation.y = at.h; g.add(door); let shut = 0;
    const max = 10, rocks = new THREE.InstancedMesh(new MeshBuilder().rock([0, 0, 0], 1.15, 0xffffff, track.random(9)).build(), M.land, max), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _ax = new THREE.Vector3(); rocks.castShadow = rocks.receiveShadow = true; rocks.frustumCulled = false; g.add(rocks);
    function update(E, time, dt = 0) {
      if (line) { const T = E.train; cars.forEach(({ o, z }) => { const a = T.u - z; o.visible = a > -line.a - 5 && a < line.b + 5; o.position.set(line.x + line.dx * a, line.y + 0.12 + Math.abs(Math.sin(time * 9 + z)) * 0.03, line.z + line.dz * a); o.rotation.y = Math.atan2(line.dx, line.dz); }); lamps.forEach(l => { l.o.material = T.warn && (Math.floor(time * 3.2) % 2 === 0) === (l.e > 0) ? l.red : l.off; }); }
      scrap.forEach((o, i) => { const b = E.wrecks[i]; o.visible = !b.gone; o.position.set(b.x, b.y, b.z); o.rotation.set(b.tip, b.h, b.tip * 0.6); });
      shut = E.shut ? Math.min(1, shut + dt * 1.6) : 0; door.position.y = at.y + 0.6 + GT.height * (1 - shut * shut);
      rocks.count = Math.min(max, E.balls.length); E.balls.slice(0, max).forEach((b, i) => { _ax.set(Math.sin(b.h), 0, Math.cos(b.h)); _m.compose(_p.set(b.x, b.y, b.z), _q.setFromAxisAngle(_ax, b.roll * b.dir), _s.setScalar(b.r)); rocks.setMatrixAt(i, _m); }); rocks.instanceMatrix.needsUpdate = true;
    }
    // 굴뚝 연기가 나올 자리
    return { update, funnel: (E, o) => { const a = E.train.u - 1.2; return o.set(line.x + line.dx * a, line.y + 4.2, line.z + line.dz * a); }, dispose() { parent.remove(g); g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } };
  }
  window.ApexRaceEvents = { createEvents, createView };
})();
