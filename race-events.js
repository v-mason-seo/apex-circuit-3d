/* =========================================================================
   RACE EVENTS — 트랙의 움직이는 장애물: 건널목을 지나는 기차, 산비탈에서 굴러오는 눈덩이
   - createEvents(): 위치와 충돌 계산. three 를 쓰지 않아 node 에서도 돌려 볼 수 있다. 자리는 스테이지 파일의 train, snowballs 에 적는다.
   - createView(): 그 모양을 그린다.
   ========================================================================= */
(() => {
  'use strict';
  const TRAIN = { speed: 13, len: 25, half: 1.3, gap: [9, 15] }, BALL = { r: 1.3 }; // 기차 속도(m/s)·길이·반폭·다음 기차까지(초), 눈덩이 반지름

  function createEvents(track, random = Math.random) {
    const line = track.train, balls = [], spots = (track.def.snowballs || []).map((q, i) => ({ ...q, t: 1.5 + i * 2.4 })), fresh = [], p = {}; let u = 0; // u: 기차 머리의 위치. 길 가운데가 0
    const wait = first => { u = -line.a - TRAIN.speed * (first ? 6 + random() * 4 : TRAIN.gap[0] + random() * (TRAIN.gap[1] - TRAIN.gap[0])); };
    const E = {
      balls, broke: fresh, train: line ? { s: line.s, get u() { return u; }, get on() { return u > -line.a && u - TRAIN.len < line.b; }, get warn() { return u > -TRAIN.speed * 3.6 && u - TRAIN.len < 3; }, TRAIN } : null,
      // 지금부터 t0~t1 초 사이에 기차가 건널목을 막는지
      trainAt(t0, t1) { if (!line) return false; const m = 7, a = (-m - u) / TRAIN.speed, b = (m + TRAIN.len - u) / TRAIN.speed; return t1 > a && t0 < b; },
      reset() { balls.length = fresh.length = 0; spots.forEach((q, i) => { q.t = 1.5 + i * 2.4; }); if (line) wait(true); },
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
        spots.forEach(q => { if ((q.t -= dt) > 0) return; q.t = q.every * (0.8 + random() * 0.5); track.path(q.s, 0, p); balls.push({ s: q.s, d: q.side * 25, dir: -q.side, speed: q.speed || 8, r: BALL.r * (0.85 + random() * 0.35), x: 0, y: null, z: 0, vy: 0, roll: 0, end: p.w + 24 }); });
        for (let i = balls.length - 1; i >= 0; i--) {
          const b = balls[i]; b.d += b.dir * b.speed * dt; b.roll += b.speed * dt / b.r; track.path(b.s, b.d, p); b.x = p.x; b.z = p.z; b.h = p.h; const g = (Math.abs(b.d) < p.w ? p.y : track.ground(b.x, b.z, { i: -1 })) + b.r * 0.9;
          if (b.y === null || b.y <= g + 0.05) { b.y = g; b.vy = 0; } else { b.vy -= 24 * dt; b.y += b.vy * dt; if (b.y < g) { if (b.vy < -9 && b.d * b.dir > p.w) b.gone = true; b.y = g; } }
          cars.forEach(c => {
            if (b.gone || c.ghost > 0) return; const dx = c.x - b.x, dz = c.z - b.z, n = Math.hypot(dx, dz); if (n > b.r + c.spec.r * 0.8 || Math.abs(c.y + 0.7 - b.y) > 2.2) return;
            const k = 1.5 / (0.7 + c.spec.weight * 0.13), rx = -Math.cos(p.h) * b.dir, rz = Math.sin(p.h) * b.dir; c.vx = c.vx * 0.62 + rx * 5 * k; c.vz = c.vz * 0.62 + rz * 5 * k; c.yaw += (random() - 0.5) * 3 * k; c.ev.snow = 1; c.ev.hit = Math.max(c.ev.hit || 0, 9); b.gone = true; // 무거운 차는 덜 밀린다
          });
          if (b.gone || Math.abs(b.d) > b.end && b.d * b.dir > 0) { fresh.push({ x: b.x, y: b.y, z: b.z, r: b.r }); balls.splice(i, 1); }
        }
      }
    };
    E.reset(); return E;
  }

  /* ------------------------------ 모양 ------------------------------ */
  function createView(track, parent) {
    const { round, cyl, ball } = window.ApexRaceShapes, { MeshBuilder } = window.ApexRideKit, M = window.ApexRaceLook.materials(), H = Math.PI / 2, both = f => [-1, 1].forEach(f), g = new THREE.Group(), cars = [], lamps = [], line = track.train; parent.add(g);
    if (line) {
      const wheels = (b, list) => list.forEach(z => both(e => { b.geo(cyl(0.42, 0.42, 0.18, 18), 0x2b2f3a, [0.85 * e, 0.62, z], [0, 0, H]); b.geo(cyl(0.2, 0.2, 0.24, 12), 0xd8a94a, [0.85 * e, 0.62, z], [0, 0, H]); }));
      const make = (z, f) => { const b = new MeshBuilder(), m = new MeshBuilder(), l = new MeshBuilder(), o = new THREE.Group(); f(b, m, l); o.add(b.mesh(M.paint), m.mesh(M.matte)); if (l.pos.length) o.add(new THREE.Mesh(l.build(), M.glow)); o.traverse(q => { q.castShadow = q.receiveShadow = true; }); g.add(o); cars.push({ o, z }); };
      make(3.6, (b, m, l) => { // 기관차. 머리가 앞(+Z)
        const C = 0xe23b30; wheels(m, [-2, -0.6, 0.9, 2.3]); m.geo(round(2.2, 0.4, 7.0, 0.12), 0x2b2f3a, [0, 1.0, 0]); b.geo(cyl(0.95, 0.95, 4.2, 26), C, [0, 2.1, 1.2], [H, 0, 0]); [0, 1.4, 2.8].forEach(z => b.geo(cyl(0.99, 0.99, 0.14, 26), 0xf0c04a, [0, 2.1, z], [H, 0, 0])); b.geo(cyl(0.8, 0.95, 0.2, 26), 0x2b2f3a, [0, 2.1, 3.38], [H, 0, 0]);
        b.geo(round(2.3, 2.3, 2.2, 0.14), C, [0, 2.2, -2.1]); both(e => l.geo(round(0.06, 0.8, 1.1, 0.02), 0xffd27a, [1.15 * e, 2.7, -2.1])); b.geo(round(2.6, 0.22, 2.6, 0.1), 0xfaf7f0, [0, 3.45, -2.1]); m.geo(cyl(0.42, 0.26, 1.0, 16), 0x2b2f3a, [0, 3.4, 2.4]); b.geo(cyl(0.46, 0.46, 0.14, 16), 0xf0c04a, [0, 3.9, 2.4]); b.geo(ball(0.34, 14), 0xf0c04a, [0, 3.05, 0.7]); l.geo(cyl(0.26, 0.26, 0.1, 18), 0xfff3c4, [0, 2.4, 3.5], [H, 0, 0]); m.geo(new THREE.ConeGeometry(1.3, 0.9, 4).rotateY(Math.PI / 4), 0xf0c04a, [0, 0.7, 3.5]);
      });
      [[0x2f8fd8, 0], [0x35b57a, 1], [0xffb81c, 2]].forEach(([C, i]) => make(10.4 + i * 6.1, (b, m) => {
        wheels(m, [-1.8, 1.8]); m.geo(round(2.0, 0.3, 5.6, 0.1), 0x2b2f3a, [0, 1.0, 0]); b.geo(round(2.3, 1.2, 5.3, 0.14), C, [0, 1.7, 0]); b.geo(round(2.4, 0.16, 5.4, 0.07), 0xfaf7f0, [0, 2.25, 0]); m.geo(cyl(0.1, 0.1, 1.0, 8), 0x2b2f3a, [0, 0.95, 3.0], [H, 0, 0]);
        if (i === 0) [[-0.5, -1.6, 0xff6b6b], [0.5, -0.5, 0xffc94a], [-0.45, 0.5, 0xb48ae8], [0.4, 1.6, 0x55c98a]].forEach(([x, z, c]) => { b.geo(round(0.95, 0.95, 0.95, 0.09), c, [x, 2.65, z]); b.geo(round(0.98, 0.98, 0.18, 0.02), 0xffffff, [x, 2.65, z]); });
        else if (i === 1) for (let k = 0; k < 5; k++) m.geo(cyl(0.34, 0.34, 4.6, 12), 0xa86d3c, [(k % 3 - 1) * 0.68 + (k > 2 ? 0.34 : 0), 2.5 + (k > 2 ? 0.56 : 0), 0], [H, 0, 0]);
        else m.geo(ball(1.15, 18).scale(0.95, 0.75, 2.1), 0xf6faff, [0, 2.2, 0]);
      }));
      // 건널목 경고등. 기둥은 race-landmarks.js 가 세운다
      const red = window.ApexRideKit.glowMat(0xff2a20, 1.8), off = new THREE.MeshBasicMaterial({ color: 0x4a1512 }); track.signals.forEach(q => both(e => { const o = new THREE.Mesh(ball(0.2, 12), off); o.position.set(q.x - Math.cos(q.h) * 0.42 * e, q.y + 2.15, q.z + Math.sin(q.h) * 0.42 * e); o.position.x -= Math.sin(q.h) * 0.16; o.position.z -= Math.cos(q.h) * 0.16; g.add(o); lamps.push({ o, e, red, off }); }));
    }
    const max = 10, snow = new THREE.InstancedMesh(ballMesh(), M.snow, max), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _ax = new THREE.Vector3(); snow.castShadow = snow.receiveShadow = true; snow.frustumCulled = false; g.add(snow);
    function ballMesh() { const b = new MeshBuilder(); b.geo(ball(1, 20), 0xf2f7ff); [[0.6, 0.5, 0.4], [-0.5, 0.6, -0.4], [0.2, -0.7, 0.5], [-0.6, -0.3, 0.5], [0.4, 0.1, -0.8]].forEach(([x, y, z]) => b.geo(ball(0.34, 10), 0xdbe7f6, [x * 0.86, y * 0.86, z * 0.86])); return b.build(); }
    function update(E, time) {
      if (line) { const T = E.train; cars.forEach(({ o, z }) => { const a = T.u - z; o.visible = a > -line.a - 5 && a < line.b + 5; o.position.set(line.x + line.dx * a, line.y + 0.12 + Math.abs(Math.sin(time * 9 + z)) * 0.03, line.z + line.dz * a); o.rotation.y = Math.atan2(line.dx, line.dz); }); lamps.forEach(l => { l.o.material = T.warn && (Math.floor(time * 3.2) % 2 === 0) === (l.e > 0) ? l.red : l.off; }); }
      snow.count = Math.min(max, E.balls.length); E.balls.slice(0, max).forEach((b, i) => { _ax.set(Math.sin(b.h), 0, Math.cos(b.h)); _m.compose(_p.set(b.x, b.y, b.z), _q.setFromAxisAngle(_ax, b.roll * b.dir), _s.setScalar(b.r)); snow.setMatrixAt(i, _m); }); snow.instanceMatrix.needsUpdate = true;
    }
    // 굴뚝 연기가 나올 자리
    return { update, funnel: (E, o) => { const a = E.train.u - 1.2; return o.set(line.x + line.dx * a, line.y + 4.2, line.z + line.dz * a); }, dispose() { parent.remove(g); g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } };
  }
  window.ApexRaceEvents = { createEvents, createView };
})();
