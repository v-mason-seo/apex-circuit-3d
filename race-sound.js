/* =========================================================================
   RACE SOUND — 레이싱의 소리: 엔진(내 차, 가장 가까운 상대), 바퀴 끌림, 신호음, 충돌과 폭발, 건널목 종과 기적, 열차, 바람, 배경 음악
   audio/ 의 녹음을 쓰고, 녹음을 못 불러왔을 때만 아래에서 그 자리에서 합성한다
   deps: { sfx, fx(name, dist, pos), audio(), on() }. 소리 끄기와 음량은 게임의 믹서를 그대로 따른다.
   ========================================================================= */
(() => {
  'use strict';
  const { TUNE } = window.ApexRaceCars, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function createRaceSound(deps) {
    const voices = {}; let ctx = null, noise = null, bellAt = 0;
    const out = () => { if (!deps.on()) return null; ctx = deps.audio(); const o = ctx && deps.sfx && deps.sfx.output(); return o || null; };
    const hiss = () => { if (noise && noise.sampleRate === ctx.sampleRate) return noise; noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return noise; };
    // 짧은 음 하나. to: 끝 음높이, at: 시작 시각
    function tone(type, f, len, vol, { to = f, at = 0, dest = null } = {}) { const o = dest || out(); if (!o) return; const t = at || ctx.currentTime, q = ctx.createOscillator(), g = ctx.createGain(); q.type = type; q.frequency.setValueAtTime(f, t); if (to !== f) q.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len); q.connect(g); g.connect(o); q.start(t); q.stop(t + len + 0.02); }
    function puff(freq, len, vol, { at = 0, dest = null, type = 'highpass' } = {}) { const o = dest || out(); if (!o) return; const t = at || ctx.currentTime, q = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); q.buffer = hiss(); f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); q.connect(f); f.connect(g); g.connect(o); q.start(t, Math.random() * 0.5, len + 0.02); }

    /* 엔진: 단을 바꾸는 것처럼 음이 오르다 떨어진다. 무거운 차는 낮게 운다 */
    const hit = (name, o) => !!(deps.on() && deps.sfx && deps.sfx.sample && deps.sfx.sample(name, o)), lay = (slot, name, o) => !!(deps.on() && deps.sfx && deps.sfx.bed && deps.sfx.bed(slot, name, o));
    function engine(id, car, vol = 1) {
      const o = out(); if (!o) { stopEngine(id); return; } const heavy = car.spec.mass > 5; let e = voices[id]; if (e && e.heavy !== heavy) { stopEngine(id); e = null; }
      if (!e && deps.sfx.engine) { const real = deps.sfx.engine(heavy ? [['jeep_lo', 1150], ['jeep_hi', 2700]] : [['kart_lo', 1900], ['kart_mid', 4200], ['kart_hi', 7200]]); if (real) e = voices[id] = { ctx, real, heavy }; }
      if (e && e.real) {
        const k = Math.abs(car.vf) / TUNE.top(car.spec.speed), gas = Math.max(0, car.input.gas), gear = Math.min(3, Math.floor(k * 4)), rev = 0.12 + (k * 4 - gear) * 0.5 + gear * 0.1 + (k < 0.05 ? gas * 0.5 : 0); e.gas = (e.gas || 0) * 0.85 + gas * 0.15;
        e.real.set((heavy ? 800 + rev * 1900 : (1500 + rev * 5600) * (1.12 - car.spec.weight * 0.035)) * (car.boosting ? 1.16 : 1) * (car.grounded ? 1 : 1.18), (0.20 + 0.12 * Math.min(1, k) + e.gas * 0.14) * (heavy ? 1.5 : 1) * vol, 1000 + rev * 1800 + e.gas * 2600 + (car.boosting ? 2500 : 0));
        if (car.boosting && !e.boost && id === 'me') hit('boost', { gain: 0.75 }); e.boost = car.boosting;
        const slip = car.grounded ? Math.min(1, Math.max(0, Math.abs(car.vl) - 2) / 9) * 0.55 + (car.onRoad ? 0.05 : 0.28) * Math.min(1, Math.abs(car.vf) / 14) : 0; lay('skid-' + id, 'skid', { gain: slip * vol, rate: 0.85 + Math.min(1, Math.abs(car.vf) / 30) * 0.4, ease: 0.05 });
        if (id === 'me') lay('air', 'wind', { gain: 0.35 + k * 0.4, rate: 1 + k * 0.3 }); return;
      }
      if (!e) { const g = ctx.createGain(), f = ctx.createBiquadFilter(), a = ctx.createOscillator(), b = ctx.createOscillator(), n = ctx.createBufferSource(), nf = ctx.createBiquadFilter(), ng = ctx.createGain(); g.gain.value = ng.gain.value = 0; f.type = 'lowpass'; a.type = 'sawtooth'; b.type = 'square'; a.connect(f); b.connect(f); f.connect(g); g.connect(o); n.buffer = hiss(); n.loop = true; nf.type = 'bandpass'; nf.Q.value = 0.8; n.connect(nf); nf.connect(ng); ng.connect(o); [a, b, n].forEach(q => q.start()); e = voices[id] = { ctx, g, f, a, b, n, nf, ng, heavy }; }
      const t = ctx.currentTime, k = Math.abs(car.vf) / TUNE.top(car.spec.speed), gear = Math.min(3, Math.floor(k * 4)), rev = 0.45 + (k * 4 - gear) * 0.4 + gear * 0.1 + (k < 0.05 && car.input.gas ? 0.5 : 0), f = (92 - car.spec.weight * 5) * (0.6 + rev) * (car.boosting ? 1.2 : 1) * (car.grounded ? 1 : 1.15);
      e.a.frequency.setTargetAtTime(f, t, 0.05); e.b.frequency.setTargetAtTime(f * 0.5, t, 0.05); e.f.frequency.setTargetAtTime(300 + rev * 700 + (car.boosting ? 700 : 0), t, 0.06); e.g.gain.setTargetAtTime((0.045 + 0.03 * Math.min(1, k + car.input.gas * 0.5)) * vol, t, 0.08);
      e.nf.frequency.setTargetAtTime(car.onRoad ? 1700 : 600, t, 0.05); e.ng.gain.setTargetAtTime(car.grounded ? (clamp((Math.abs(car.vl) - 2.5) / 14, 0, 0.09) + (car.onRoad ? 0 : Math.min(0.06, Math.abs(car.vf) * 0.003))) * vol : 0, t, 0.05);
    }
    function stopEngine(id) { const e = voices[id]; if (!e) return; if (e.real) { e.real.stop(); delete voices[id]; return; } const t = e.ctx.currentTime; [e.g, e.ng].forEach(q => q.gain.setTargetAtTime(0, t, 0.04)); [e.a, e.b, e.n].forEach(q => q.stop(t + 0.3)); delete voices[id]; }

    const play = () => lay('music', 'ride', { gain: 0.5, ease: 0.3 }); // 매 프레임 부르는 동안만 들린다
    return {
      engine, stopEngine, play, fx: deps.fx, rewind() { if (deps.sfx && deps.sfx.rewind) deps.sfx.rewind('ride'); },
      // 지나가는 기차: 증기 기관 소리
      train(vol) { lay('train', 'chug', { gain: Math.max(0, vol) * 0.9, rate: 1.25 }); },
      stop() { Object.keys(voices).forEach(stopEngine); },
      count: go => { if (hit(go ? 'go' : 'count', { gain: 1, spread: 0, pri: true })) return; tone('square', go ? 1046 : 523, go ? 0.6 : 0.18, 0.09); tone('triangle', go ? 1568 : 784, go ? 0.6 : 0.18, 0.09); },
      finish(win) { if (hit(win ? 'racewin' : 'racelose', { gain: 1, spread: 0, pri: true })) { hit('slam', { gain: 0.9, rate: 0.7, delay: 0.5 }); } else if (deps.sfx) (win ? deps.sfx.playVictoryFanfare : deps.sfx.playDeathFlatline)(); },
      tick: () => hit('count', { gain: 0.55, rate: 1.5, spread: 0 }) || tone('square', 880, 0.07, 0.05), lap: () => hit('lap', { gain: 0.4, spread: 0 }), pick: () => hit('tap', { gain: 1, spread: 0.02 }) || tone('triangle', 660, 0.09, 0.1, { to: 880 }),
      bell(vol) { const o = out(); if (!o || ctx.currentTime < bellAt) return; bellAt = ctx.currentTime + 0.32; if (hit('bell', { gain: 0.5 * vol, spread: 0 })) return; tone('sine', 1320, 0.3, 0.07 * vol); tone('sine', 1980, 0.2, 0.03 * vol); },
      horn(vol) { const o = out(); if (o && hit('whistle', { gain: 0.65 * vol, spread: 0.01 })) return; if (o) [0, 0.45].forEach((d, i) => [370, 466, 554].forEach(f => tone('sawtooth', f, i ? 0.8 : 0.3, 0.022 * vol, { at: ctx.currentTime + d }))); },
      thud(k) { if (!out() || hit('bump', { gain: 0.35 + 0.65 * k, spread: 0.08, rev: 0.06 })) return; tone('sine', 150, 0.16, 0.25 * k, { to: 48 }); puff(900, 0.12, 0.16 * k, { type: 'lowpass' }); },
      // 추격자의 총, 내 차에 박히는 총알, 꼬챙이가 나오는 소리와 꽂히는 소리
      gun(k) { if (!hit('ar', { gain: 0.5 * k, spread: 0.1, rate: 0.9 })) puff(1800, 0.07, 0.12 * k); }, ping: () => hit('metal', { gain: 0.5, rate: 1.5, spread: 0.15 }) || tone('square', 1500, 0.05, 0.05),
      stab: () => hit('dash', { gain: 0.8, rate: 1.15, spread: 0.05 }) || tone('sawtooth', 300, 0.14, 0.08, { to: 1200 }), pierce(k) { if (!hit('slam', { gain: 0.9 * k, rate: 1.3, spread: 0.08 })) this.metal(k); hit('crack', { gain: 0.6 * k, spread: 0.1 }); },
      // 무거운 쇠끼리 부딪히는 소리, 바위가 깨지는 소리, 폭발, 추락, 출발할 때의 괴성
      metal(k) { if (!hit('slam', { gain: 0.25 + 0.6 * k, spread: 0.12, rate: 1.25 - k * 0.45 })) this.thud(k); hit('metal', { gain: 0.3 + 0.5 * k, spread: 0.15, rate: 0.75 }); if (k > 0.6) hit('debris', { gain: 0.5 * k, spread: 0.1 }); },
      stone(k) { if (!hit('stone', { gain: 0.9 * k, spread: 0.12, rate: 0.7 })) puff(1500, 0.28, 0.2 * k, { type: 'lowpass' }); hit('debris', { gain: 0.5 * k, spread: 0.1 }); }, boom: k => hit('boom', { gain: 0.9 * k, spread: 0.08 }) || puff(300, 0.6, 0.35 * k, { type: 'lowpass' }), fall: () => hit('whoosh', { gain: 1, rate: 0.6, spread: 0 }), roar: () => hit('roar', { gain: 0.45, rate: 0.9 })
    };
  }
  window.ApexRaceSound = { createRaceSound };
})();
