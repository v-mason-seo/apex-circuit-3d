/* =========================================================================
   RACE RULES — 진행 거리와 도착 판정
   - 출발지에서 철문까지 한 번 달린다. 체크포인트를 순서대로 지나야 진행으로 치고, 떨어지거나 길을 벗어나면 마지막으로 지난 체크포인트로 돌아간다.
   - three 를 쓰지 않아 node 에서도 돌려 볼 수 있다.
   ========================================================================= */
(() => {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), WINDOW = 60, WIDE = 7; // 체크포인트를 지난 뒤 인정하는 거리, 길 밖으로 인정하는 폭 (m)

  function createRace({ track }) {
    const cps = [...track.checkpoints.slice().sort((a, b) => a - b), track.finish], entries = []; let time = 0;
    const R = {
      entries, cps, jump: track.jumps.length ? track.jumps[0].s : 0, length: track.finish - track.start, get time() { return time; },
      // n: 지난 체크포인트 수, prog: 출발선에서 나아간 거리, falls: 떨어진 횟수
      add(car, info) { const e = { car, ...info, n: 0, prog: car.s - track.start, done: false, time: 0, missed: false, wrongT: 0, falls: 0 }; entries.push(e); return e; },
      backTo: e => (e.n ? cps[e.n - 1] + 1 : track.start),
      step(dt) {
        time += dt;
        entries.forEach(e => {
          if (e.done) return; const c = e.car; e.wrongT = c.vf > 4 && Math.cos(c.h - track.path(c.s, 0, {}).h) < -0.35 ? e.wrongT + dt : 0;
          const next = cps[e.n], over = c.s - next; e.prog = clamp(c.s, (e.n ? cps[e.n - 1] : track.start - 200), next) - track.start; e.missed = over > WINDOW;
          if (over >= 0 && over < WINDOW && Math.abs(c.q.d) < c.q.w + WIDE && !c.falling) { e.n++; if (e.n === cps.length) { e.n--; e.done = true; e.time = time; } }
        });
      }
    };
    return R;
  }
  // 출발 자리. i = -1 은 나(맨 앞), 0 부터는 lead 만큼 뒤에서 두 줄로 쫓아오는 추격자
  const grid = (track, i, lead = 16) => (i < 0 ? { s: track.start, d: 0 } : { s: track.start - lead - i * 6, d: i % 2 ? 2.3 : -2.3 });
  const clock = t => { const v = Math.max(0, t), m = Math.floor(v / 60); return `${m}:${(v - m * 60).toFixed(2).padStart(5, '0')}`; };
  window.ApexRaceRules = { createRace, grid, clock };
})();
