/* =========================================================================
   녹음 음원 재생기 — audio/ 의 실제 녹음(CC0)을 겹쳐 쓴다.
   · 같은 소리가 연달아 똑같이 들리지 않게 여러 녹음을 돌려 쓰고 높낮이를 조금씩 바꾼다
   · 소리 위치(좌우·거리)와 실내 잔향을 붙인다
   · 음원을 못 불러오면 play()가 false를 돌려주고, 부르는 쪽이 기존 합성음을 쓴다
   ========================================================================= */
(() => {
  'use strict';
  const BASE = 'audio/';
  // 이름: 녹음 개수
  const BANK = /*BANK*/{ ar: 4, barrett: 3, boom: 3, click: 2, crack: 4, debris: 2, die: 4, diebig: 4, dieman: 4, flesh: 4, glass: 4, gore: 4, growl: 3, launcher: 2, magin: 1, magout: 2, metal: 4, pistol: 4, pump: 2, rack: 2, roar: 3, shell: 2, shotgun: 3, slam: 3, stone: 3, whoosh: 3, wood: 3 }/*END*/;

  const buffers = {}, last = {};
  let loading = null;

  // 앞쪽 무음(mp3 인코더 지연 포함)을 잘라 방아쇠와 소리가 어긋나지 않게 한다
  function trim(ctx, buf) {
    const d = buf.getChannelData(0); let pk = 0;
    for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > pk) pk = a; }
    let s = 0; while (s < d.length && Math.abs(d[s]) < pk * 0.03) s++;
    s = Math.max(0, s - Math.floor(buf.sampleRate * 0.001));
    const out = ctx.createBuffer(1, Math.max(1, d.length - s), buf.sampleRate);
    out.getChannelData(0).set(d.subarray(s));
    return out;
  }

  function load() {
    if (loading) return loading;
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OC || !window.fetch) return (loading = Promise.resolve());
    const oc = new OC(1, 1, 44100), jobs = [];
    Object.keys(BANK).forEach(name => {
      for (let i = 1; i <= BANK[name]; i++) {
        jobs.push(fetch(`${BASE}${name}_${i}.mp3`).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
          .then(ab => new Promise((ok, no) => { const p = oc.decodeAudioData(ab, ok, no); if (p && p.catch) p.catch(no); }))
          .then(b => { (buffers[name] = buffers[name] || []).push(trim(oc, b)); }).catch(() => {}));
      }
    });
    return (loading = Promise.all(jobs));
  }

  function createMixer(ctx) {
    // 마무리 단계: 전체를 살짝 눌러 붙인 뒤, 리미터로 총소리가 겹쳐도 찢어지지 않게 한다
    const master = ctx.createGain(); master.gain.value = 0.85;
    const glue = ctx.createDynamicsCompressor();
    glue.threshold.value = -16; glue.knee.value = 12; glue.ratio.value = 3; glue.attack.value = 0.004; glue.release.value = 0.14;
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -3; limit.knee.value = 0; limit.ratio.value = 20; limit.attack.value = 0.001; limit.release.value = 0.06;
    master.connect(glue); glue.connect(limit); limit.connect(ctx.destination);

    // 실내 잔향: 가까운 벽 반사 몇 번 + 고음부터 사라지는 꼬리
    const sr = ctx.sampleRate, len = Math.floor(sr * 1.3), ir = ctx.createBuffer(2, len, sr);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c); let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr, k = 0.55 * Math.exp(-t * 3) + 0.06;
        lp += ((Math.random() * 2 - 1) - lp) * k; d[i] = t < 0.012 ? 0 : lp * Math.exp(-t * 5.2);
      }
      [0.013, 0.021, 0.034, 0.047, 0.068].forEach((t, i) => { const p = Math.floor((t + c * 0.0037 * (i % 2 ? 1 : -0.6)) * sr); for (let j = 0; j < 40; j++) d[p + j] += (Math.random() * 2 - 1) * 0.8 * Math.pow(0.75, i) * (1 - j / 40); });
    }
    const rev = ctx.createConvolver(); rev.buffer = ir;
    const revIn = ctx.createGain(), revHp = ctx.createBiquadFilter(), revOut = ctx.createGain();
    revHp.type = 'highpass'; revHp.frequency.value = 160; revOut.gain.value = 1.4;
    revIn.connect(revHp); revHp.connect(rev); rev.connect(revOut); revOut.connect(master);

    const voices = [];
    /* o: gain, rate, spread(높낮이 흔들림), pan(-1~1), dist(m), rev(잔향량), delay, hp, lp, dur, fade, pri(동시 발음 정리에서 보호) */
    function play(name, o = {}) {
      const list = buffers[name]; if (!list || !list.length) return false;
      let i = Math.floor(Math.random() * list.length);
      if (list.length > 1 && i === last[name]) i = (i + 1) % list.length;
      last[name] = i;
      const t = ctx.currentTime + (o.delay || 0), dist = o.dist || 0;
      const src = ctx.createBufferSource(); src.buffer = list[i];
      const rate = (o.rate || 1) * (1 + (Math.random() * 2 - 1) * (o.spread === undefined ? 0.04 : o.spread)); src.playbackRate.value = rate;
      let n = src; const link = x => { n.connect(x); n = x; };
      if (o.hp) { const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = o.hp; link(f); }
      const cut = Math.min(o.lp || 20000, dist > 4 ? 20000 / (1 + (dist - 4) * 0.12) : 20000); // 멀수록 먹먹하게
      if (cut < 18000) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(500, cut); f.Q.value = 0.3; link(f); }
      const g = ctx.createGain(), vol = (o.gain === undefined ? 1 : o.gain) / (1 + dist * 0.055); g.gain.setValueAtTime(vol, t);
      const life = Math.min(src.buffer.duration / rate, o.dur || 99);
      if (o.dur) { g.gain.setValueAtTime(vol, t + Math.max(0, life - (o.fade || life * 0.5))); g.gain.linearRampToValueAtTime(0.0001, t + life); }
      link(g);
      if (o.pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-0.85, Math.min(0.85, o.pan)); link(p); }
      n.connect(master);
      const wet = (o.rev || 0) * (1 + Math.min(1.5, dist * 0.05)); let send = null;
      if (wet > 0.01) { send = ctx.createGain(); send.gain.value = wet; n.connect(send); send.connect(revIn); }
      src.start(t); src.stop(t + life + 0.03);
      const v = { src, g, pri: !!o.pri }; voices.push(v);
      src.onended = () => { const k = voices.indexOf(v); if (k >= 0) voices.splice(k, 1); try { n.disconnect(); if (send) send.disconnect(); } catch (e) {} };
      if (voices.length > 44) { // 너무 많이 겹치면 오래된 작은 소리부터 정리한다
        const old = voices.find(x => !x.pri) || voices[0];
        try { old.g.gain.cancelScheduledValues(ctx.currentTime); old.g.gain.setTargetAtTime(0, ctx.currentTime, 0.015); old.src.stop(ctx.currentTime + 0.07); } catch (e) {}
        voices.splice(voices.indexOf(old), 1);
      }
      return true;
    }
    // 가슴에 닿는 저음: 녹음에는 약한 부분이라 합성으로 받쳐 준다
    function thump(f0, f1, dur, gain, delay = 0, pan = 0) {
      const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.7);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      o.connect(g); let n = g; if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); n = p; }
      n.connect(master); o.start(t); o.stop(t + dur + 0.02); o.onended = () => { try { n.disconnect(); } catch (e) {} };
    }
    return { play, thump, master, revIn, voices };
  }

  window.ApexSamples = { load, createMixer, has: n => !!(buffers[n] && buffers[n].length), BANK, buffers };
  load();
})();
