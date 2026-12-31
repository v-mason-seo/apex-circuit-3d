/* =========================================================================
   RACE RULES — 체크포인트, 바퀴 수, 순위, 완주 판정
   - 첫 체크포인트가 결승선이다. 정해진 순서대로 지나야 진행으로 치므로, 거꾸로 달리거나 길을 건너뛰면 순위가 오르지 않는다.
   - three 를 쓰지 않아 node 에서도 돌려 볼 수 있다.
   ========================================================================= */
(() => {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), WINDOW = 40, WIDE = 6; // 체크포인트를 지난 뒤 인정하는 거리, 길 밖으로 인정하는 폭 (m)

  function createRace({ track, laps }) {
    const L = track.L, line = track.line, wrap = s => ((s % L) + L) % L, near = s => { const v = wrap(s); return v > L / 2 ? v - L : v; };
    const cps = [0, ...track.checkpoints.map(s => wrap(s - line)).filter(v => v > 1).sort((a, b) => a - b)], K = cps.length, entries = []; let time = 0, finished = 0;
    const R = {
      entries, cps, K, laps, get time() { return time; },
      add(car, info) { const e = { car, ...info, n: 0, prog: 0, lap: 1, laps: [], lapAt: 0, done: false, time: 0, place: 0, rank: entries.length + 1, missed: false, wrongT: 0 }; entries.push(e); e.prog = near(car.s - line); return e; },
      // 마지막으로 지난 체크포인트의 위치. 복귀할 때 쓴다
      backTo: e => (e.n ? line + cps[(e.n - 1) % K] + 1 : track.start - 4),
      step(dt) {
        time += dt;
        entries.forEach(e => {
          if (e.done) return; const c = e.car; e.wrongT = c.vf > 4 && Math.cos(c.h - track.path(c.s, 0, {}).h) < -0.35 ? e.wrongT + dt : 0;
          if (!e.n) { const r = near(c.s - line); e.prog = Math.min(0, r); if (r >= 0 && r < WINDOW) { e.n = 1; e.lapAt = time; } return; }
          const i = (e.n - 1) % K, gap = (i + 1 < K ? cps[i + 1] : L) - cps[i], r = near(c.s - line - cps[i]);
          e.prog = Math.floor((e.n - 1) / K) * L + cps[i] + clamp(r, 0, gap); e.missed = r > gap + WINDOW || r < -50;
          if (r >= gap && r < gap + WINDOW && Math.abs(c.q.d) < c.q.w + WIDE) {
            e.n++; if ((e.n - 1) % K === 0) { e.laps.push(time - e.lapAt); e.lapAt = time; if (e.laps.length >= laps) { e.done = true; e.time = time; e.place = ++finished; e.prog = laps * L; } }
          }
          e.lap = Math.min(laps, Math.floor((e.n - 1) / K) + 1);
        });
        R.order().forEach((e, i) => { e.rank = i + 1; });
      },
      order: () => entries.slice().sort((a, b) => (a.done && b.done ? a.place - b.place : a.done ? -1 : b.done ? 1 : b.prog - a.prog))
    };
    return R;
  }
  // 출발 자리: 두 줄로 엇갈려 선다. i = 0 이 맨 앞
  const grid = (track, i) => ({ s: track.start - 1 - i * 4, d: i % 2 ? 1.9 : -1.9 });
  const clock = t => { const v = Math.max(0, t), m = Math.floor(v / 60); return `${m}:${(v - m * 60).toFixed(2).padStart(5, '0')}`; };
  window.ApexRaceRules = { createRace, grid, clock };
})();
