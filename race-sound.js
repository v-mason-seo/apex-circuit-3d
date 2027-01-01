/* =========================================================================
   RACE SOUND — 레이싱의 소리: 엔진(내 차, 가장 가까운 상대), 눈 위 바퀴 끌림, 신호음, 건널목 종과 기적, 기차, 바람, 배경 음악
   audio/ 의 녹음을 쓰고, 녹음을 못 불러왔을 때만 아래에서 그 자리에서 합성한다
   deps: { sfx, fx(name, dist, pos), audio(), on() }. 소리 끄기와 음량은 게임의 믹서를 그대로 따른다.
   ========================================================================= */
(() => {
  'use strict';
  const { TUNE } = window.ApexRaceCars, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hz = n => 440 * Math.pow(2, (n - 69) / 12);
  /* 배경 음악: 여덟 마디를 되풀이하는 짧은 곡. 숫자는 MIDI 음, 0 은 쉼. 한 마디 = 여덟 칸 */
  const TUNES = { chords: [[48, 52, 55], [45, 48, 52], [41, 45, 48], [43, 47, 50], [48, 52, 55], [40, 43, 47], [41, 45, 48], [43, 47, 50]],
    lead: [[72, 0, 76, 79, 0, 76, 79, 0], [81, 0, 79, 76, 0, 72, 74, 76], [77, 0, 77, 81, 0, 79, 77, 0], [74, 0, 79, 0, 78, 79, 83, 0], [84, 0, 79, 76, 0, 79, 76, 0], [71, 0, 76, 79, 0, 78, 76, 0], [77, 76, 74, 0, 81, 79, 77, 0], [79, 0, 77, 74, 71, 0, 74, 0]] };

  function createRaceSound(deps) {
    const voices = {}; let ctx = null, noise = null, music = null, step = 0, nextAt = 0, tempo = 138, bellAt = 0;
    const out = () => { if (!deps.on()) return null; ctx = deps.audio(); const o = ctx && deps.sfx && deps.sfx.output(); return o || null; };
    const hiss = () => { if (noise && noise.sampleRate === ctx.sampleRate) return noise; noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return noise; };
    // 짧은 음 하나. to: 끝 음높이, at: 시작 시각
    function tone(type, f, len, vol, { to = f, at = 0, dest = null } = {}) { const o = dest || out(); if (!o) return; const t = at || ctx.currentTime, q = ctx.createOscillator(), g = ctx.createGain(); q.type = type; q.frequency.setValueAtTime(f, t); if (to !== f) q.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len); q.connect(g); g.connect(o); q.start(t); q.stop(t + len + 0.02); }
    function puff(freq, len, vol, { at = 0, dest = null, type = 'highpass' } = {}) { const o = dest || out(); if (!o) return; const t = at || ctx.currentTime, q = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); q.buffer = hiss(); f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); q.connect(f); f.connect(g); g.connect(o); q.start(t, Math.random() * 0.5, len + 0.02); }

    /* 엔진: 단을 바꾸는 것처럼 음이 오르다 떨어진다. 무거운 차는 낮게 운다 */
    const hit = (name, o) => !!(deps.on() && deps.sfx && deps.sfx.sample && deps.sfx.sample(name, o)), lay = (slot, name, o) => !!(deps.on() && deps.sfx && deps.sfx.bed && deps.sfx.bed(slot, name, o));
    function engine(id, car, vol = 1) {
      const o = out(); if (!o) { stopEngine(id); return; } let e = voices[id];
      if (!e && deps.sfx.engine) { const real = deps.sfx.engine([['kart_lo', 1900], ['kart_mid', 4200], ['kart_hi', 7200]]); if (real) e = voices[id] = { ctx, real }; }
      if (e && e.real) {
        const k = Math.abs(car.vf) / TUNE.top(car.spec.speed), gas = Math.max(0, car.input.gas), gear = Math.min(3, Math.floor(k * 4)), rev = 0.12 + (k * 4 - gear) * 0.5 + gear * 0.1 + (k < 0.05 ? gas * 0.5 : 0); e.gas = (e.gas || 0) * 0.85 + gas * 0.15;
        e.real.set((1500 + rev * 5600) * (1.12 - car.spec.weight * 0.035) * (car.boosting ? 1.16 : 1) * (car.grounded ? 1 : 1.18), (0.20 + 0.12 * Math.min(1, k) + e.gas * 0.14) * vol, 1000 + rev * 1800 + e.gas * 2600 + (car.boosting ? 2500 : 0));
        if (car.boosting && !e.boost && id === 'me') hit('boost', { gain: 0.75 }); e.boost = car.boosting;
        const slip = car.grounded ? Math.min(1, Math.max(0, Math.abs(car.vl) - 2) / 9) * 0.55 + (car.onRoad ? 0.05 : 0.28) * Math.min(1, Math.abs(car.vf) / 14) : 0; lay('skid-' + id, 'skid', { gain: slip * vol, rate: 0.85 + Math.min(1, Math.abs(car.vf) / 30) * 0.4, ease: 0.05 });
        if (id === 'me') lay('air', 'wind', { gain: 0.35 + k * 0.4, rate: 1 + k * 0.3 }); return;
      }
      if (!e) { const g = ctx.createGain(), f = ctx.createBiquadFilter(), a = ctx.createOscillator(), b = ctx.createOscillator(), n = ctx.createBufferSource(), nf = ctx.createBiquadFilter(), ng = ctx.createGain(); g.gain.value = ng.gain.value = 0; f.type = 'lowpass'; a.type = 'sawtooth'; b.type = 'square'; a.connect(f); b.connect(f); f.connect(g); g.connect(o); n.buffer = hiss(); n.loop = true; nf.type = 'bandpass'; nf.Q.value = 0.8; n.connect(nf); nf.connect(ng); ng.connect(o); [a, b, n].forEach(q => q.start()); e = voices[id] = { ctx, g, f, a, b, n, nf, ng }; }
      const t = ctx.currentTime, k = Math.abs(car.vf) / TUNE.top(car.spec.speed), gear = Math.min(3, Math.floor(k * 4)), rev = 0.45 + (k * 4 - gear) * 0.4 + gear * 0.1 + (k < 0.05 && car.input.gas ? 0.5 : 0), f = (92 - car.spec.weight * 5) * (0.6 + rev) * (car.boosting ? 1.2 : 1) * (car.grounded ? 1 : 1.15);
      e.a.frequency.setTargetAtTime(f, t, 0.05); e.b.frequency.setTargetAtTime(f * 0.5, t, 0.05); e.f.frequency.setTargetAtTime(300 + rev * 700 + (car.boosting ? 700 : 0), t, 0.06); e.g.gain.setTargetAtTime((0.045 + 0.03 * Math.min(1, k + car.input.gas * 0.5)) * vol, t, 0.08);
      e.nf.frequency.setTargetAtTime(car.onRoad ? 1700 : 600, t, 0.05); e.ng.gain.setTargetAtTime(car.grounded ? (clamp((Math.abs(car.vl) - 2.5) / 14, 0, 0.09) + (car.onRoad ? 0 : Math.min(0.06, Math.abs(car.vf) * 0.003))) * vol : 0, t, 0.05);
    }
    function stopEngine(id) { const e = voices[id]; if (!e) return; if (e.real) { e.real.stop(); delete voices[id]; return; } const t = e.ctx.currentTime; [e.g, e.ng].forEach(q => q.gain.setTargetAtTime(0, t, 0.04)); [e.a, e.b, e.n].forEach(q => q.stop(t + 0.3)); delete voices[id]; }

    /* 음악: 조금 앞까지의 음을 미리 걸어 둔다. 매 프레임 부른다 */
    function play() {
      if (lay('music', 'race', { gain: 0.32, rate: tempo / 138 > 1.05 ? 1.07 : 1, ease: 0.2 })) return;
      const o = out(); if (!o || ctx.state !== 'running') { hush(); return; } const now = ctx.currentTime; if (!music) { music = ctx.createGain(); music.gain.value = 0.0001; music.gain.setTargetAtTime(0.5, now, 0.2); music.connect(o); nextAt = now + 0.08; } if (nextAt < now) nextAt = now + 0.05;
      while (nextAt < now + 0.16) {
        const d = 30 / tempo, bar = Math.floor(step / 8) % 8, i = step % 8, C = TUNES.chords[bar], n = TUNES.lead[bar][i], w = { at: nextAt + (i % 2 ? d * 0.12 : 0), dest: music };
        if (i % 2 === 0) tone('triangle', hz(C[i % 4 === 0 ? 0 : 2] - (i % 4 === 0 ? 0 : 12)), d * 0.9, 0.26, w); else C.forEach(q => tone('square', hz(q + 12), d * 0.35, 0.014, w));
        if (n && Math.floor(step / 64) % 4 !== 3) { tone('triangle', hz(n), d * 1.5, 0.17, w); tone('sine', hz(n + 12), d * 0.8, 0.035, w); } if (i % 2 === 0) puff(7500, 0.07, 0.022, w); if (i === 0 || i === 4) tone('sine', 130, 0.13, 0.18, { ...w, to: 45 }); if (i === 2 || i === 6) puff(1800, 0.1, 0.05, w); // 둥 짝, 방울
        step++; nextAt += d;
      }
    }
    function hush() { if (!music) return; const m = music; music = null; try { m.gain.setTargetAtTime(0, ctx.currentTime, 0.05); setTimeout(() => m.disconnect(), 500); } catch (e) {} }

    return {
      engine, stopEngine, play, hush, fx: deps.fx, set tempo(v) { tempo = v; }, rewind() { step = 0; tempo = 138; if (deps.sfx && deps.sfx.rewind) deps.sfx.rewind('race'); },
      // 지나가는 기차: 증기 기관 소리
      train(vol) { lay('train', 'chug', { gain: Math.max(0, vol) * 0.9, rate: 1.25 }); },
      stop() { Object.keys(voices).forEach(stopEngine); hush(); },
      count: go => { if (hit(go ? 'go' : 'count', { gain: 1, spread: 0, pri: true })) return; tone('square', go ? 1046 : 523, go ? 0.6 : 0.18, 0.09); tone('triangle', go ? 1568 : 784, go ? 0.6 : 0.18, 0.09); },
      finish(win) { if (hit(win ? 'racewin' : 'racelose', { gain: 1, spread: 0, pri: true })) { if (win) hit('cheer', { gain: 0.6, spread: 0, delay: 0.3 }); } else if (deps.sfx) (win ? deps.sfx.playVictoryFanfare : deps.sfx.playDeathFlatline)(); },
      tick: () => hit('count', { gain: 0.55, rate: 1.5, spread: 0 }) || tone('square', 880, 0.07, 0.05), lap: () => { if (hit('lap', { gain: 0.85, spread: 0, pri: true })) return; const o = out(); if (o) [72, 76, 79, 84].forEach((n, i) => tone('triangle', hz(n), 0.22, 0.13, { at: ctx.currentTime + i * 0.08 })); }, pick: () => hit('tap', { gain: 1, spread: 0.02 }) || tone('triangle', 660, 0.09, 0.1, { to: 880 }),
      bell(vol) { const o = out(); if (!o || ctx.currentTime < bellAt) return; bellAt = ctx.currentTime + 0.32; if (hit('bell', { gain: 0.5 * vol, spread: 0 })) return; tone('sine', 1320, 0.3, 0.07 * vol); tone('sine', 1980, 0.2, 0.03 * vol); },
      horn(vol) { const o = out(); if (o && hit('whistle', { gain: 0.65 * vol, spread: 0.01 })) return; if (o) [0, 0.45].forEach((d, i) => [370, 466, 554].forEach(f => tone('sawtooth', f, i ? 0.8 : 0.3, 0.022 * vol, { at: ctx.currentTime + d }))); },
      thud(k) { if (!out() || hit('bump', { gain: 0.35 + 0.65 * k, spread: 0.08, rev: 0.06 })) return; tone('sine', 150, 0.16, 0.25 * k, { to: 48 }); puff(900, 0.12, 0.16 * k, { type: 'lowpass' }); }, crunch() { if (out() && !hit('snow', { gain: 1, spread: 0.08, rev: 0.05 })) puff(1500, 0.28, 0.2, { type: 'lowpass' }); }
    };
  }
  window.ApexRaceSound = { createRaceSound };
})();
