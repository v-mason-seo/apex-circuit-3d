/* =========================================================================
   녹음 음원 재생기 — audio/ 의 실제 녹음(CC0)을 겹쳐 쓴다.
   · 같은 소리가 연달아 똑같이 들리지 않게 여러 녹음을 돌려 쓰고 높낮이를 조금씩 바꾼다
   · 소리 위치(좌우·거리)와 실내 잔향을 붙인다
   · 반복음(엔진·바람·배경 음악)은 끊김 없이 돌리고, 큰 소리가 나는 동안 음악은 잠깐 물러난다
   · 음원을 못 불러오면 play()가 false를 돌려주고, 부르는 쪽이 기존 합성음을 쓴다
   ========================================================================= */
(() => {
  'use strict';
  const BASE = 'audio/';
  // 이름: 녹음 개수
  const BANK = /*BANK*/{ alarm: 1, ar: 4, barrett: 4, beam: 1, bell: 2, blip: 3, boom: 4, boomfar: 2, boost: 2, boss: 1, bump: 2, buy: 1, cannon: 1, casing: 4, cheer: 1, chest: 2, clear: 1, click: 2, close: 1, count: 1, crack: 4, dash: 2, debris: 2, deny: 1, deploy: 1, die: 4, diebig: 4, dieman: 4, door: 1, flesh: 4, freeze: 1, fuse: 1, glass: 4, go: 1, gore: 4, growl: 3, heal: 1, heart: 1, hiss: 1, hole: 1, land: 2, lap: 1, launcher: 2, level: 1, lock: 1, lockon: 1, lose: 1, magin: 1, magout: 2, metal: 4, nova: 1, open: 1, orb: 3, pad: 1, page: 1, pausein: 1, pauseout: 1, pistol: 4, pump: 2, racelose: 1, racewin: 1, rack: 2, ring: 1, roar: 3, rocket: 2, round: 1, shell: 2, shotgun: 4, slam: 3, slowin: 1, slowout: 1, snow: 4, spark: 3, spawn: 2, step: 6, stone: 3, tap: 2, tick: 1, toot: 1, unlock: 1, whistle: 1, whoosh: 3, win: 1, wood: 3, zap: 4 }/*END*/;

  // 반복음: 되풀이하는 길이(초). 파일 앞뒤에는 PAD 초만큼 이어지는 소리가 더 붙어 있어, 디코더가 앞을 조금 밀어도 이음매가 맞는다
  const PAD = 0.12;
  const LOOPS = /*LOOPS*/{ arc: 4.1, chug: 5.6, heli: 5.1, jeep_hi: 2.4, jeep_lo: 2.4, kart_hi: 2.4, kart_lo: 2.4, kart_mid: 2.4, room: 4.723946, skid: 2.95, wind: 8 }/*END*/;
  // 배경 음악은 커서 처음 쓸 때 하나씩 받는다
  const MUSIC = /*MUSIC*/{ boss: 42.477868, fort: 76.799524, race: 84, ride: 113.668934, story: 53.5 }/*END*/;

  const buffers = {}, last = {}, tracks = {};
  let loading = null, decoder = null;

  // 앞쪽 무음(mp3 인코더 지연 포함)을 잘라 방아쇠와 소리가 어긋나지 않게 한다
  function trim(ctx, buf) {
    const ch = []; for (let c = 0; c < buf.numberOfChannels; c++) ch.push(buf.getChannelData(c));
    const n = buf.length, at = i => { let a = 0; for (const d of ch) a = Math.max(a, Math.abs(d[i])); return a; }; let pk = 0;
    for (let i = 0; i < n; i++) { const a = at(i); if (a > pk) pk = a; }
    let s = 0; while (s < n && at(s) < pk * 0.03) s++;
    s = Math.max(0, s - Math.floor(buf.sampleRate * 0.001));
    const out = ctx.createBuffer(ch.length, Math.max(1, n - s), buf.sampleRate);
    ch.forEach((d, c) => out.getChannelData(c).set(d.subarray(s)));
    return out;
  }

  // 가장 큰 60ms의 세기. 같은 이름의 변형끼리 이 값을 맞춰, 어떤 것은 크고 어떤 것은 안 들리는 일이 없게 한다
  function strength(buf) {
    const d = buf.getChannelData(0), n = Math.floor(buf.sampleRate * 0.03); let a = 0, best = 0;
    for (let s = 0; s < d.length; s += n) { let e = 0; for (let i = s; i < Math.min(d.length, s + n); i++) e += d[i] * d[i]; best = Math.max(best, a + e); a = e; }
    return Math.sqrt(best / n / 2) || 1;
  }
  function even(list) { const v = list.map(strength), mid = Math.exp(v.reduce((a, x) => a + Math.log(x), 0) / v.length); list.forEach((b, i) => { b.level = Math.max(0.4, Math.min(2.5, mid / v[i])); }); }

  function fetchBuffer(file) {
    return fetch(`${BASE}${file}.mp3`).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(ab => new Promise((ok, no) => { const p = decoder.decodeAudioData(ab, ok, no); if (p && p.catch) p.catch(no); }));
  }

  function load() {
    if (loading) return loading;
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OC || !window.fetch) return (loading = Promise.resolve());
    decoder = new OC(1, 1, 44100); const jobs = [];
    Object.keys(BANK).forEach(name => {
      for (let i = 1; i <= BANK[name]; i++) jobs.push(fetchBuffer(`${name}_${i}`).then(b => { (buffers[name] = buffers[name] || []).push(trim(decoder, b)); }).catch(() => {}));
    });
    Object.keys(LOOPS).forEach(name => jobs.push(fetchBuffer(name).then(b => { tracks[name] = b; }).catch(() => {})));
    return (loading = Promise.all(jobs).then(() => Object.values(buffers).forEach(even)));
  }
  // 음악 하나를 받아 둔다. 풀어 놓은 음악은 메모리를 많이 쓰므로 최근 두 곡만 남긴다
  const wanted = [];
  function want(name) {
    if (tracks[name] || LOOPS[name]) return tracks[name] || null;
    if (!MUSIC[name] || !decoder || tracks[name] === false) return null;
    if (wanted.includes(name)) return null; wanted.push(name);
    fetchBuffer(`m_${name}`).then(b => { tracks[name] = b; const old = wanted.filter(n => n !== name && tracks[n]); while (old.length > 1) { const n = old.shift(); delete tracks[n]; wanted.splice(wanted.indexOf(n), 1); } }).catch(() => { tracks[name] = false; });
    return null;
  }

  function createMixer(ctx) {
    /* 효과음(master)과 음악(music)을 따로 모은다. 효과음은 타격의 첫머리가 살도록 살짝만 누르고, 마지막에 넘치는 봉우리만 막는다.
       브라우저의 압축기는 누른 만큼 소리를 저절로 키우므로(makeup) 그만큼 되돌린다 */
    const master = ctx.createGain(); master.gain.value = 1;
    const glue = ctx.createDynamicsCompressor(), glueOut = ctx.createGain();
    glue.threshold.value = -13; glue.knee.value = 10; glue.ratio.value = 2.2; glue.attack.value = 0.012; glue.release.value = 0.16; glueOut.gain.value = 0.72;
    const limit = ctx.createDynamicsCompressor(), end = ctx.createGain(), clip = ctx.createWaveShaper();
    limit.threshold.value = -4; limit.knee.value = 3; limit.ratio.value = 14; limit.attack.value = 0.0015; limit.release.value = 0.09; end.gain.value = 0.95;
    { const n = 2049, c = new Float32Array(n), k = 0.8; for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1, a = Math.abs(x); c[i] = a < k ? x : Math.sign(x) * (k + 0.17 * Math.tanh((a - k) / 0.17)); } clip.curve = c; clip.oversample = '2x'; }
    master.connect(glue); glue.connect(glueOut); glueOut.connect(limit); limit.connect(end); end.connect(clip); clip.connect(ctx.destination);
    const music = ctx.createGain(), dip = ctx.createGain(); music.connect(dip); dip.connect(limit);
    // 큰 소리가 나는 동안 음악을 잠깐 줄인다. to: 남길 크기, hold: 유지 시간
    let dipTo = 1, dipEnd = 0;
    function duck(to, hold) {
      const t = ctx.currentTime; if (t < dipEnd && to > dipTo) return; dipTo = to; dipEnd = t + hold;
      const g = dip.gain; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, 0.03); g.setTargetAtTime(1, t + hold, 0.4);
    }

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
      const g = ctx.createGain(), vol = (o.gain === undefined ? 1 : o.gain) * (list[i].level || 1) / (1 + dist * 0.055); g.gain.setValueAtTime(vol, t);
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

    /* ---- 반복음 ---- */
    function spin(name, dest, offset = 0) {
      const b = want(name); if (!b) return null; const len = LOOPS[name] || MUSIC[name], src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = b; src.loop = true; src.loopStart = PAD; src.loopEnd = PAD + len; g.gain.value = 0; src.connect(g); g.connect(dest); src.start(ctx.currentTime, PAD + offset % len); return { src, g, len, t0: ctx.currentTime, offset };
    }
    // 이어지는 소리(음악·바람·헬기). 매 프레임 부르는 동안만 들리고, 부르지 않으면(멈춤·끝) 저절로 잦아든다. 다시 부르면 이어서 나온다
    const beds = {}, seat = {}, now = () => performance.now(); let guard = 0;
    function drop(slot, fade = 0.35) { const b = beds[slot]; if (!b) return; delete beds[slot]; seat[b.name] = (b.offset + (ctx.currentTime - b.t0) * b.rate) % b.len; b.g.gain.cancelScheduledValues(ctx.currentTime); b.g.gain.setTargetAtTime(0, ctx.currentTime, fade / 3); b.src.stop(ctx.currentTime + fade * 2); b.src.onended = () => { try { b.g.disconnect(); } catch (e) {} }; }
    function bed(slot, name, o = {}) {
      let b = beds[slot]; if (b && b.name !== name) { drop(slot, 0.8); b = null; }
      if (!b) {
        b = spin(name, slot === 'music' ? music : master, slot === 'music' ? seat[name] || 0 : Math.random() * 3); if (!b) return !!(LOOPS[name] || MUSIC[name]) && tracks[name] !== false;
        b.name = name; b.rate = 1; b.to = -1; beds[slot] = b;
        if (!guard) guard = setInterval(() => { const t = now(); Object.keys(beds).forEach(k => { const q = beds[k]; if (t - q.seen > 5000) drop(k, 0.1); else if (t - q.seen > 450 && q.to !== 0) { q.to = 0; q.g.gain.setTargetAtTime(0, ctx.currentTime, 0.12); } }); if (!Object.keys(beds).length) { clearInterval(guard); guard = 0; } }, 150);
      }
      b.seen = now(); const g = o.gain === undefined ? 1 : o.gain, r = o.rate || 1;
      if (Math.abs(g - b.to) > 0.004) { b.to = g; b.g.gain.setTargetAtTime(g, ctx.currentTime, o.ease || 0.15); }
      if (Math.abs(r - b.rate) > 0.004) { b.offset += (ctx.currentTime - b.t0) * b.rate; b.t0 = ctx.currentTime; b.rate = r; b.src.playbackRate.setTargetAtTime(r, ctx.currentTime, 0.08); }
      return true;
    }
    function rewind(name) { delete seat[name]; Object.keys(beds).forEach(k => { if (beds[k].name === name) { drop(k, 0.1); delete seat[name]; } }); }

    /* 엔진: 회전수별 녹음을 겹쳐 두고 지금 회전수에 가까운 것만 들리게 섞는다. layers: [[이름, 그 소리의 회전수], ...] 낮은 순 */
    function engine(layers) {
      const f = ctx.createBiquadFilter(), out = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 2500; f.Q.value = 0.4; out.gain.value = 0; f.connect(out); out.connect(master);
      const L = layers.map(([name, base]) => { const v = spin(name, f, Math.random() * 2); return v && Object.assign(v, { base }); }); if (L.some(v => !v)) { L.forEach(v => v && v.src.stop()); return null; }
      return {
        set(rpm, gain, tone, ease = 0.05) {
          const t = ctx.currentTime, x = Math.log(rpm); L.forEach((v, i) => {
            const lo = i ? Math.log(L[i - 1].base) : -99, me = Math.log(v.base), hi = i < L.length - 1 ? Math.log(L[i + 1].base) : 99, k = x < me ? (i ? Math.max(0, (x - lo) / (me - lo)) : 1) : (i < L.length - 1 ? Math.max(0, (hi - x) / (hi - me)) : 1);
            v.src.playbackRate.setTargetAtTime(Math.max(0.4, Math.min(2.4, rpm / v.base)), t, ease); v.g.gain.setTargetAtTime(Math.sin(k * Math.PI / 2), t, ease);
          }); out.gain.setTargetAtTime(gain, t, 0.08); f.frequency.setTargetAtTime(tone, t, 0.08);
        },
        stop() { const t = ctx.currentTime; out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(0, t, 0.06); L.forEach(v => v.src.stop(t + 0.5)); setTimeout(() => { try { out.disconnect(); } catch (e) {} }, 700); }
      };
    }
    return { play, thump, out: clip, master, revIn, voices, duck, bed, rewind, engine };
  }

  window.ApexSamples = { load, LOOPS, MUSIC, tracks, createMixer, has: n => !!(buffers[n] && buffers[n].length), BANK, buffers };
  load();
})();
