/* =========================================================================
   RACE AI — 상대 차의 운전. 사람과 같은 입력(gas, brake, steer, turbo)만 만들어 같은 물리로 달린다
   - LEVEL: 난이도. 스테이지 파일의 race.level 로 고른다.
   - 커브 앞에서 줄이고, 앞차를 비켜 가고, 낙석과 기차, 길 위의 고철을 피하고, 끼이면 후진한다.
   - prey 가 있으면 추격한다: want 만큼 떨어진 자리에 머물고, 옆자리(ram)면 옆구리를 들이받는다. 자리는 race-combat.js 가 정한다. 다리와 낭떠러지에서는 가장자리에서 떨어져 달린다.
   - three 를 쓰지 않아 node 에서도 돌려 볼 수 있다.
   ========================================================================= */
(() => {
  'use strict';
  const { TUNE: T } = window.ApexRaceCars, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turn = a => Math.atan2(Math.sin(a), Math.cos(a));
  // pace: 최고속도 배수, corner: 커브를 도는 솜씨, turbo: 터보를 쓰는 빈도(0~1), trail: 지름길을 고를 확률의 배수
  const LEVEL = {
    easy:   { pace: 0.84, corner: 0.84, turbo: 0.25, trail: 0.4 },
    normal: { pace: 0.89, corner: 0.89, turbo: 0.45, trail: 1 },
    hard:   { pace: 0.99, corner: 0.97, turbo: 0.80, trail: 1.5 }
  };

  /* o: { level, lane 좋아하는 자리(-1~1), nerve 배짱(0~1. 지름길·추월), pace 이 상대만의 속도 배수, hunt 들이받으려는 정도(0~1), random } */
  function createDriver(car, track, o = {}) {
    const K = LEVEL[o.level] || LEVEL.normal, rnd = o.random || Math.random, nerve = o.nerve === undefined ? 0.5 : o.nerve, p = {}, D = { lane: car.q.d, stuck: 0, back: 0, trail: false, chose: false, wait: rnd() * 0.3, turboT: 3 + rnd() * 5, push: 0, ram: 0, ramT: 4 + rnd() * 4 }, near = s => s;
    // W: { cars, events, prey: 쫓을 차, want: 그 차에서 떨어져 있을 거리(m. 앞이 +), ram: 들이받을지 }. 돌려주는 값이 true 면 트랙으로 되돌려 달라는 뜻
    function think(dt, W) {
      const I = car.input, s = car.s, w = car.q.w, v = Math.max(0, car.vf); I.drift = I.turbo = false; if ((D.wait -= dt) > 0) { I.gas = I.brake = I.steer = 0; return false; }
      const prey = W.prey, late = prey ? W.want - (s - prey.s) : 0; car.pace = K.pace * (o.pace || 1) * (prey ? 1.12 + clamp((late - 3) / 22, 0, 0.75) : 1); // 자리에서 뒤처질수록 빨라진다

      /* 커브에 맞춘 속도: 앞쪽의 굽은 정도와, 거기까지 줄일 수 있는 거리로 정한다 */
      const grip = T.grip(car.spec.grip) * K.corner * K.corner * (late > 6 ? 1.25 : 1); let lim = 99, straight = 0, inside = 0;
      for (let q = 2; q <= 66; q += 4) { const b = track.bend(s + q), a = Math.abs(b); lim = Math.min(lim, Math.sqrt(grip / Math.max(a, 0.0005) + 2 * 15 * Math.max(0, q - 4))); if (a < 0.012 && straight === q - 2) straight = q + 2; if (q > 5 && q < 30) inside += b / 6; }
      let lane = clamp(inside * 55, -1, 1) * (w - 1.8); lane += (o.lane || 0) * (w - 1.6) * (1 - Math.min(1, Math.abs(inside) * 40));

      /* 앞차 비켜 가기. 옆에 붙은 차와는 조금 벌린다 */
      for (const c of W.cars) {
        if (c === car || c.ghost > 0) continue; const ds = near(c.s - s), dd = c.q.d - car.q.d; if (Math.abs(ds) > 16) continue;
        if (ds > 1 && Math.abs(c.q.d - lane) < 2.5 && v > c.vf - 1.5) { const side = c.q.d > 0.4 ? -1 : c.q.d < -0.4 ? 1 : dd > 0 ? -1 : 1; lane = c.q.d + side * 2.8; if (Math.abs(lane) > w - 0.9) lane = c.q.d - side * 2.8; if (ds < 6 && Math.abs(dd) < 1.8 && nerve < 0.6) lim = Math.min(lim, Math.max(8, c.vf + 0.5)); }
        else if (Math.abs(ds) < 4 && Math.abs(dd) < 2.5) lane -= Math.sign(dd || 1) * 0.8 * (1 - nerve * 0.6);
      }
      /* 들이받기: 옆에 붙으면 잠깐 그쪽으로 핸들을 꺾는다 */
      if (prey) lim = Math.min(lim, Math.max(0, prey.vf + late * 0.9)); // 자리를 지나치면 늦춘다. 나보다 멀리 앞서 가지 않는다
      if (prey && W.ram && !(prey.ghost > 0) && Math.abs(prey.s - s) < 14) { const e = D.side = D.side || (car.q.d > prey.q.d ? 1 : -1); lane = prey.q.d + e * 3.1; if (Math.abs(lane) > w - 1) { D.side = -e; lane = prey.q.d - e * 3.1; } } else D.side = 0;
      D.ram -= dt; D.ramT -= dt;
      if (o.hunt && prey && W.ram && !(prey.ghost > 0) && !prey.falling && Math.abs(prey.s - s) < 5) { if (D.ramT <= 0) { D.ram = 0.7 + 0.6 * o.hunt; D.ramT = 1.8 + (1 - o.hunt) * 2.5 + rnd() * 1.5; } if (D.ram > 0) lane = prey.q.d + Math.sign(prey.q.d - car.q.d) * 0.6; }
      /* 움직이는 장애물 */
      if (W.events) {
        for (const b of W.events.wrecks) { const ds = b.s - s; if (b.gone || ds < 1 || ds > 34 || Math.abs(b.d) > w + 1) continue; if (car.spec.mass > 5 || b.m < 0.3) continue; const r = b.r + car.spec.size[0] / 2 + 0.5; if (Math.abs(b.d - lane) < r) lane = b.d + (b.d > 0 ? -r : r); } // 무거운 차는 그냥 밀고 지나간다
        for (const b of W.events.balls) { const ds = near(b.s - s); if (ds < 0 || ds > 45 || b.gone) continue; const at = b.d + b.dir * b.speed * (ds / Math.max(8, v)); if (Math.abs(at) < w + 2 && Math.abs(at - lane) < 3.2) { const behind = at - b.dir * 3.8; if (Math.abs(behind) < w - 1) lane = behind; else lim = Math.min(lim, Math.max(6, ds * 0.8)); } }
        const tr = W.events.train; if (tr) { const ds = near(tr.s - s); if (ds > 3 && ds < 70) { const t = ds / Math.max(6, v); if (W.events.trainAt(t - 1.0, t + 1.3)) lim = Math.min(lim, Math.sqrt(2 * 17 * Math.max(0, ds - 7.5))); } }
      }
      const risk = track.drop(s + 4 + v * 0.3), half = car.spec.size[0] / 2, room = e => w - half - (risk === 2 || risk === e ? 0.9 : 0.3), turnBy = (D.ram > 0 ? 9 : 5) * dt; lane = clamp(lane, -room(-1), room(1)); D.lane += clamp(lane - D.lane, -turnBy, turnBy);

      /* 지름길: 들어가기 전에 한 번 정한다 */
      const tr = track.trail, la = 6 + v * 0.36; let tx, tz;
      if (tr) {
        const to = near(tr.from - s); if (to > 40 && to < 60) D.chose = false; if (!D.chose && to > 0 && to <= 40) { D.chose = true; D.trail = !prey && rnd() < nerve * 0.55 * K.trail; }
        if (D.trail) { const n = tr.near(car.x, car.z); if (to > 0) lim = Math.min(lim, Math.sqrt(11 * 11 + 2 * 15 * to)); if (n.u > tr.len - 5 || near(s - tr.to) > 0 && near(s - tr.to) < 60 || to > 60 || to < -200) D.trail = false; else if (to < 9) { const q = tr.at(Math.max(0, n.d > 6 ? 5 : n.u) + 7); tx = q.x; tz = q.z; lim = Math.min(lim, n.u > tr.len - 18 ? 12 : 17); } }
      }
      if (tx === undefined) { track.path(s + la, D.lane, p); tx = p.x; tz = p.z; }
      const a = turn(Math.atan2(tx - car.x, tz - car.z) - car.h);

      /* 끼였을 때: 잠깐 후진하고, 그래도 안 되면 트랙으로 되돌린다 */
      const held = lim < 4; if (Math.abs(car.vf) < 2 && !held && car.grounded) D.stuck += dt; else if (v > 6) D.stuck = 0;
      if (D.stuck > 1.1 && D.back <= 0) { D.back = 0.9; D.tries = (D.tries || 0) + 1; } if (v > 12) D.tries = 0;
      if (D.back > 0) { D.back -= dt; I.gas = 0; I.brake = 1; I.steer = clamp(a * 2, -1, 1); if (D.back <= 0) D.stuck = 0; if (D.tries > 3) { reset(); return true; } return false; }

      I.steer = clamp(-a * 2.8, -1, 1); if (Math.abs(a) > 1.2) lim = Math.min(lim, 9); I.gas = v < lim ? 1 : 0; I.brake = v > lim + 2.5 ? 1 : 0;
      D.turboT -= dt; if (D.push > 0) { D.push -= dt; I.turbo = straight > 24 && lim > v + 1; } else if (D.turboT <= 0 && straight > 58 && car.turbo > 0.8 && lim > 40) { D.turboT = 3 + rnd() * 5; if (rnd() < K.turbo + nerve * 0.2) D.push = 1.1; }
      return car.lostT > T.wait;
    }
    function reset() { D.stuck = D.back = D.push = D.ram = 0; D.tries = 0; D.trail = false; D.lane = car.q.d; }
    return { think, reset, D };
  }
  window.ApexRaceAI = { LEVEL, createDriver };
})();
