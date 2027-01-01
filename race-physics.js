/* =========================================================================
   RACE PHYSICS — 미니카 한 대의 아케이드 주행 계산
   - 앞 = (sin h, cos h), 오른쪽 = (-cos h, sin h). 속도를 앞(vf)과 옆(vl)으로 나누고, 옆 속도를 접지력 한도 안에서만 줄인다.
     한도를 넘으면 남은 옆 속도가 그대로 미끄러짐이 된다.
   - 사람과 AI 가 같은 입력 { gas, brake, steer(-1 왼쪽 ~ 1 오른쪽), drift, turbo } 을 쓴다.
   - three 를 쓰지 않아 node 에서도 돌려 볼 수 있다.
   ========================================================================= */
(() => {
  'use strict';
  const { TUNE: T } = window.ApexRaceCars, STEP = 1 / 120, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function createCar(spec, track) {
    const c = { spec, q: {}, input: { gas: 0, brake: 0, steer: 0, drift: false, turbo: false }, ev: {} }; place(c, track, track.start, 0); return c;
  }
  // 길 위의 s 지점에 멈춘 채로 놓는다. d: 가운데에서 오른쪽으로 떨어진 거리
  function place(c, track, s, d = 0) {
    const p = track.path(s, d, {}), turbo = c.turbo === undefined ? 1 : c.turbo;
    Object.assign(c, { x: p.x, z: p.z, h: p.h, vx: 0, vy: 0, vz: 0, yaw: 0, steer: 0, vf: 0, vl: 0, slip: 0, grounded: true, air: 0, boosting: false, turbo, turboWait: 0, sliding: false, lostT: 0, onTrail: false, shove: 0, falling: false });
    track.locate(c.x, c.z, -1, c.q); c.y = track.ground(c.x, c.z, c.q); c.s = c.q.s; c.onRoad = true;
  }

  function step(c, track, dt) {
    const S = c.spec, I = c.input, x0 = c.x, z0 = c.z, sand = c.grounded && !c.onRoad ? (c.onTrail ? T.trail : T.sand) : null; if (c.falling) { I.gas = I.brake = I.steer = 0; I.turbo = false; }
    c.steer += clamp(I.steer - c.steer, -T.steerEase * dt, T.steerEase * dt);
    // 터보: 누르는 동안 쓰고, 떼면 잠시 뒤부터 차오른다
    c.boosting = !!I.turbo && c.turbo > (c.boosting ? 0 : T.turbo.min);
    if (c.boosting) { c.turbo = Math.max(0, c.turbo - dt / T.turbo.time); c.turboWait = T.turbo.wait; } else if ((c.turboWait -= dt) <= 0) c.turbo = Math.min(1, c.turbo + dt / T.turbo.charge);

    let fx = Math.sin(c.h), fz = Math.cos(c.h), vf = c.vx * fx + c.vz * fz, vl = -c.vx * fz + c.vz * fx; const speed = Math.hypot(vf, vl);
    if (c.grounded) {
      const drift = I.drift && speed > 8, lat = T.grip(S.grip) * (sand ? sand.grip : 1), slip = speed > 3 ? Math.atan2(vl, Math.abs(vf)) : 0;
      let want = c.steer * Math.min(T.maxYaw, lat * 1.06 / Math.max(1, speed)) * Math.min(1, speed / 6) * (vf < -0.5 ? -1 : 1);
      if (drift) want *= T.drift.yaw * clamp(1 - Math.max(0, slip * Math.sign(c.steer) * -1) / T.drift.maxSlip, 0, 1); // 너무 옆으로 돌면 더 돌지 않아 스핀하지 않는다
      c.yaw += (want - c.yaw) * Math.min(1, T.turnIn(S.weight) * dt); c.h -= c.yaw * dt;
      fx = Math.sin(c.h); fz = Math.cos(c.h); vf = c.vx * fx + c.vz * fz; vl = -c.vx * fz + c.vz * fx;
      const top = T.top(S.speed) * (c.pace || 1) * (sand ? sand.top : 1) * (c.boosting ? T.turbo.top : 1), push = T.accel(S.accel) + (c.boosting ? T.turbo.push : 0);
      if (I.brake) vf = vf > 0.5 ? Math.max(0, vf - T.brake * dt) : Math.max(-T.reverse, vf - 12 * dt);
      else if ((I.gas || c.boosting) && vf < top) vf = Math.min(top, vf + push * Math.max(0.06, 1 - Math.pow(Math.max(0, vf) / top, 3)) * dt);
      else vf -= Math.sign(vf) * Math.min(Math.abs(vf), T.coast * dt);
      if (vf > top) vf -= Math.min(vf - top, (sand ? 26 : 9) * dt); // 터보가 끝나거나 모래밭에 들어가면 서서히 느려진다
      c.shove = Math.max(0, c.shove - T.shove.back * dt); const hold = lat * (drift ? T.drift.grip : 1) * (1 - T.shove.loss * c.shove), fix = clamp(-vl * 10, -hold, hold) * dt; vl += fix; c.sliding = Math.abs(vl) > 3.2;
      const e = 1.2; vf -= clamp((track.ground(c.x + fx * e, c.z + fz * e, c.q, c.y) - track.ground(c.x - fx * e, c.z - fz * e, c.q, c.y)) / (2 * e), -0.5, 0.5) * T.slope * dt;
      c.vx = fx * vf - fz * vl; c.vz = fz * vf + fx * vl;
    } else { c.yaw += (c.steer * 0.9 - c.yaw) * Math.min(1, 2 * dt); c.h -= c.yaw * dt; c.sliding = false; }

    c.x += c.vx * dt; c.z += c.vz * dt; track.locate(c.x, c.z, c.q.i, c.q);
    // 나무와 바위: 부딪힌 쪽으로 튕긴다
    const hit = track.collide(c.x, c.z, S.r, c.q, c.y);
    if (hit) { const vn = c.vx * hit.nx + c.vz * hit.nz; c.x += hit.nx * hit.depth; c.z += hit.nz * hit.depth; if (vn < 0) { const k = hit.rail ? 1.12 : 1.35; c.vx -= hit.nx * vn * k; c.vz -= hit.nz * vn * k; c.ev.hit = Math.max(c.ev.hit || 0, -vn); } track.locate(c.x, c.z, c.q.i, c.q); }

    let gy = track.ground(c.x, c.z, c.q, c.y);
    if (gy - c.y > 0.8) { c.x = x0; c.z = z0; c.ev.hit = Math.max(c.ev.hit || 0, Math.hypot(c.vx, c.vz)); c.vx *= -0.3; c.vz *= -0.3; track.locate(x0, z0, c.q.i, c.q); gy = track.ground(x0, z0, c.q, c.y); } // 점프대 뒷면 같은 벽
    if (c.grounded) {
      if (c.y - gy > 0.25) { c.grounded = false; c.air = 0; c.y += c.vy * dt; } // 바닥이 갑자기 꺼지면 뜬다
      else { c.vy += ((gy - c.y) / dt - c.vy) * Math.min(1, 25 * dt); c.y = gy; }
    } else {
      c.air += dt; c.vy -= T.gravity * dt; c.y += c.vy * dt;
      if (c.y <= gy) { c.ev.land = Math.max(c.ev.land || 0, -c.vy); c.y = gy; c.vy = 0; c.grounded = true; }
    }
    // 다리나 낭떠러지에서 떨어진 차는 바닥에 닿아도 더 달리지 못한다
    const deep = c.q.y - c.y; if (deep > 2.5 && !c.falling) { c.falling = true; c.ev.fall = 1; } if (c.falling && deep > T.fall && (c.grounded || c.ev.hit > 4) && !c.broken) { c.broken = true; c.ev.crash = 1; } if (!c.falling) c.broken = false; if (c.broken) { c.vx *= Math.max(0, 1 - 3 * dt); c.vz *= Math.max(0, 1 - 3 * dt); }
    c.s = c.q.s; c.onRoad = Math.abs(c.q.d) <= c.q.w + 0.6; c.onTrail = !c.onRoad && !!track.trail && track.trail.near(c.x, c.z).d < track.trail.w; c.vf = c.vx * Math.sin(c.h) + c.vz * Math.cos(c.h); c.vl = -c.vx * Math.cos(c.h) + c.vz * Math.sin(c.h); c.slip = speed > 3 ? Math.atan2(c.vl, Math.abs(c.vf)) : 0;
    c.lostT = Math.abs(c.q.d) > c.q.w + T.lost || c.q.y - c.y > T.fall ? c.lostT + dt : 0;
  }
  // 화면 주사율이 달라도 같은 느낌이 나도록 1/120초 안팎으로 잘게 나눠 계산한다
  function advance(c, track, dt) { const n = Math.max(1, Math.round(dt / STEP)); for (let i = 0; i < n; i++) step(c, track, dt / n); }
  /* 차끼리 부딪히기. 차 한 대를 앞뒤 원 두 개로 보고, 실제 무게(mass)로 계산한다. 버스나 화물차는 거의 그대로 가고 가벼운 차가 날아간다.
     받힌 쪽이 가벼울수록 접지력(shove)까지 잃어, 밀리는 동안 핸들이 말을 듣지 않는다 */
  const mass = c => c.spec.mass, loose = (c, by, k) => { const v = clamp((by / mass(c) - 0.9) * 0.3, 0, 1) * clamp(k, 0, 1); if (v > c.shove) c.shove = v; };
  function bump(cars) {
    for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i], b = cars[j]; if (a.ghost > 0 || b.ghost > 0 || Math.abs(a.y - b.y) > 1.7 || Math.hypot(a.x - b.x, a.z - b.z) > 8) continue;
      const ra = a.spec.size[0] / 2, rb = b.spec.size[0] / 2, la = a.spec.size[1] / 2 - ra, lb = b.spec.size[1] / 2 - rb, afx = Math.sin(a.h), afz = Math.cos(a.h), bfx = Math.sin(b.h), bfz = Math.cos(b.h); let deep = 0, nx = 0, nz = 0, ua = 0, ub = 0;
      for (const p of [-1, 1]) for (const q of [-1, 1]) { const dx = a.x + afx * la * p - b.x - bfx * lb * q, dz = a.z + afz * la * p - b.z - bfz * lb * q, n = Math.hypot(dx, dz) || 0.01, d = ra + rb - n; if (d > deep) { deep = d; nx = dx / n; nz = dz / n; ua = la * p; ub = lb * q; } }
      if (!deep) continue; const ma = mass(a), mb = mass(b), k = deep / (ma + mb); a.x += nx * k * mb; a.z += nz * k * mb; b.x -= nx * k * ma; b.z -= nz * k * ma;
      const vn = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; loose(a, mb, 0.3 - vn / 7); loose(b, ma, 0.3 - vn / 7); if (vn >= 0) continue; const J = -1.45 * vn / (1 / ma + 1 / mb);
      a.vx += nx * J / ma; a.vz += nz * J / ma; b.vx -= nx * J / mb; b.vz -= nz * J / mb; a.yaw -= clamp((afz * nx - afx * nz) * ua * J / ma * 0.12, -1.6, 1.6); b.yaw += clamp((bfz * nx - bfx * nz) * ub * J / mb * 0.12, -1.6, 1.6); // 모서리를 받히면 차머리가 돌아간다
      [[a, ma], [b, mb]].forEach(([c, m]) => { const dv = J / m; c.ev.bump = Math.max(c.ev.bump || 0, dv); if (dv > 8 && c.grounded) { c.grounded = false; c.air = 0; c.vy = Math.min(5, dv * 0.35); } }); a.ev.by = b; b.ev.by = a; // 세게 받힌 가벼운 차는 떠오른다
    }
  }
  window.ApexRacePhysics = { createCar, place, step, advance, bump };
})();
