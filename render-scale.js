/* =========================================================================
   RENDER SCALE — 화면 갱신 주기와 해상도 자동 조절
   - 품질 단계(ULTRA/HIGH/FAST)는 해상도의 상한만 정하고, 실제 해상도는 프레임이 밀리지 않는 선까지 스스로 내려간다.
   - 고주사율 화면은 60fps 이상을 고르게 유지하도록 갱신을 정수 배로 건너뛴다 (120Hz → 60, 144Hz → 72).
   - three 를 쓰지 않는 순수 계산이라 node 에서도 검사할 수 있다.
   ========================================================================= */
(() => {
  'use strict';
  const LIMITS = { // ratio: 화면 배율 상한, pixels: 한 프레임에 그릴 픽셀 상한
    pc:     { ultra: { ratio: 1.85, pixels: 6.6e6 }, high: { ratio: 1.35, pixels: 3.6e6 }, fast: { ratio: 1.0, pixels: 1.7e6 } },
    mobile: { ultra: { ratio: 1.15, pixels: 2.0e6 }, high: { ratio: 1.0, pixels: 1.4e6 }, fast: { ratio: 0.85, pixels: 1.0e6 } }
  };
  const LOW_SCALE = 0.55, MIN_RATIO = 0.6; // LOW: 여기까지 내려오면 품질 단계 자체를 낮출 때, MIN_RATIO: 더는 흐려지지 않는 바닥

  function createRenderScale({ mobile = false, apply }) {
    const limits = mobile ? LIMITS.mobile : LIMITS.pc;
    let scale = 1, quality = 'high', view = { w: 1, h: 1, dpr: 1 }, applied = 0;
    // 화면 주사율: 가장 짧게 유지된 간격을 주기로 본다. 부하로 늘어난 간격은 주기로 치지 않는다
    let period = 1000 / 60, lastTick = 0; const ticks = [];
    // 조절 상태
    let acc = 0, frames = 0, last = 0, hold = 2000, good = 0, wait = 6000, raisedAt = -1, sampled = false;

    const baseRatio = () => { const l = limits[quality] || limits.high; return Math.min(view.dpr, l.ratio, Math.sqrt(l.pixels / Math.max(1, view.w * view.h))); };
    const ratio = () => Math.max(Math.min(MIN_RATIO, baseRatio()), Math.round(baseRatio() * scale * 100) / 100);
    function push() { const r = ratio(); if (Math.abs(r - applied) > 0.004) { applied = r; apply(r); } }
    const settle = ms => { acc = 0; frames = 0; hold = ms; };

    function configure(q, w, h, dpr) {
      const before = applied, changed = q !== quality; quality = q; view = { w, h, dpr: dpr || 1 };
      // 품질을 낮출 때 해상도가 도로 올라가 다시 끊기지 않게, 지금 배율에서 이어 간다
      if (changed) { scale = before && sampled ? Math.min(1, before / baseRatio()) : 1; wait = 6000; good = 0; raisedAt = -1; } settle(1500); applied = 0; push();
    }
    // 매 갱신마다 부른다. 이번 갱신을 건너뛰어야 하면 false
    let lastDraw = 0;
    const divider = () => Math.max(1, Math.floor(1000 / period / 60 + 0.08));
    function tick(now) {
      const d = now - lastTick; lastTick = now;
      if (d > 3 && d < 40) {
        ticks.push(d);
        if (ticks.length >= 60) { ticks.sort((a, b) => a - b); const p = ticks[15]; period = p < period * 0.9 || p > period * 1.1 ? p : period + (p - period) * 0.2; period = Math.min(period, 1000 / 58); ticks.length = 0; }
      }
      const n = divider(); if (n > 1 && now - lastDraw < period * (n - 0.5)) return false;
      lastDraw = now; return true;
    }
    // 전투 화면을 그린 프레임마다 부른다
    function sample(now) {
      const gap = now - last; last = now;
      if (gap > 250 || gap <= 0) return; // 탭 전환·로딩은 세지 않는다
      if (hold > 0) { hold -= gap; return; }
      sampled = true;
      acc += gap; frames++; if (acc < 1000) return;
      const avg = acc / frames, target = period * divider(); acc = 0; frames = 0;
      if (avg > target * 1.12) {
        good = 0;
        if (raisedAt >= 0 && now - raisedAt < 6000) wait = Math.min(60000, wait * 2); // 올리자마자 밀리면 다음 시도를 늦춘다
        raisedAt = -1;
        const next = Math.max(MIN_RATIO / baseRatio(), scale * Math.max(0.78, Math.min(0.93, Math.sqrt(target / avg))));
        if (next < scale) { scale = next; push(); settle(500); }
      } else if (avg < target * 1.03) {
        good += 1000;
        if (good >= wait && scale < 1) { good = 0; raisedAt = now; scale = Math.min(1, scale * 1.08); push(); settle(300); }
      } else good = 0;
    }
    return { configure, tick, sample, ratio, get scale() { return scale; }, get atFloor() { return scale <= LOW_SCALE || ratio() <= MIN_RATIO + 0.01; }, get hz() { return 1000 / period; }, divider };
  }
  const api = { createRenderScale, LIMITS };
  if (typeof window !== 'undefined') window.ApexRenderScale = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
