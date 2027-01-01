/* =========================================================================
   APEX FPS — STUDIO MULTI-LAYER PROCEDURAL SOUND ENGINE (26 REALISTIC SFX)
   Combines multi-band filtered noise, waveshaper saturation, sub-bass punch,
   mechanical action clacks, and urban acoustic reverb tails!
   ========================================================================= */
(() => {
  'use strict';

  function createSoundEngine(getAudioCtx, isSoundOn) {
    let cachedNoise = null;
    const curveCache = new Map();

    // 모든 소리가 지나는 믹서(잔향·압축·리미터). 녹음 재생기가 없으면 스피커로 바로 보낸다
    const mixers = new WeakMap();
    function getMixer(ctx) {
      if (!window.ApexSamples) return null;
      if (!mixers.has(ctx)) { let m = null; try { m = window.ApexSamples.createMixer(ctx); } catch (e) {} mixers.set(ctx, m); }
      return mixers.get(ctx);
    }
    function getMasterBus(ctx) { const m = getMixer(ctx); return m ? m.master : ctx.destination; }

    function ctxReady() {
      if (isSoundOn && !isSoundOn()) return null;
      const ctx = getAudioCtx ? getAudioCtx() : null;
      if (!ctx) return null;
      if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
      return ctx;
    }

    function noiseBuf(ctx) {
      if (cachedNoise && cachedNoise.sampleRate === ctx.sampleRate) return cachedNoise;
      const len = Math.floor(ctx.sampleRate * 1.6);
      const b = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      cachedNoise = b;
      return b;
    }

    function distCurve(amount) {
      if (curveCache.has(amount)) return curveCache.get(amount);
      const n = 256, c = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const x = (i * 2) / n - 1;
        c[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
      }
      curveCache.set(amount, c);
      return c;
    }

    // 1..5) MULTI-LAYER REALISTIC GUNSHOTS (Supports Authentic Tactical Suppressor Mode!)
    function playGunshot(type, gainScale = 1.0, suppressed = false) {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const nBuf = noiseBuf(ctx);
        if (suppressed && type !== 'launcher') {
          // Authentic Tactical Suppressor Sound: High-pressure gas puff + crisp mechanical bolt cycle + tight sub thump!
          const master = ctx.createGain(); master.gain.setValueAtTime(0.36 * gainScale, t); master.connect(getMasterBus(ctx));
          const puff = ctx.createBufferSource(); puff.buffer = nBuf;
          const pf = ctx.createBiquadFilter(); pf.type = 'bandpass';
          pf.frequency.setValueAtTime(type === 'barrett' ? 1900 : 2800, t);
          pf.frequency.exponentialRampToValueAtTime(620, t + 0.095); pf.Q.value = 1.8;
          const pg = ctx.createGain(); pg.gain.setValueAtTime(0.95, t); pg.gain.exponentialRampToValueAtTime(0.001, t + 0.10);
          puff.connect(pf); pf.connect(pg); pg.connect(master); puff.start(t, Math.random() * 0.4, 0.12);

          const thump = ctx.createOscillator(); thump.type = 'sine';
          thump.frequency.setValueAtTime(type === 'barrett' ? 140 : 185, t);
          thump.frequency.exponentialRampToValueAtTime(48, t + 0.065);
          const tg = ctx.createGain(); tg.gain.setValueAtTime(0.55, t); tg.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
          thump.connect(tg); tg.connect(master); thump.start(t); thump.stop(t + 0.08);

          const bolt = ctx.createOscillator(); bolt.type = 'square';
          bolt.frequency.setValueAtTime(2900, t + 0.015); bolt.frequency.exponentialRampToValueAtTime(1100, t + 0.042);
          const bg = ctx.createGain(); bg.gain.setValueAtTime(0.001, t); bg.gain.setValueAtTime(0.22, t + 0.015);
          bg.gain.exponentialRampToValueAtTime(0.001, t + 0.048);
          bolt.connect(bg); bg.connect(master); bolt.start(t + 0.014); bolt.stop(t + 0.05);
          return;
        }
        const master = ctx.createGain();
        master.gain.setValueAtTime(0.68 * gainScale, t);
        master.connect(getMasterBus(ctx));

        const P = {
          pistol:   { crackHz: 4600, crackDur: 0.028, blastHz: 2400, dur: 0.15, subStart: 205, subEnd: 42, mechHz: 3200, tail: 0.34, drive: 44 },
          ar:       { crackHz: 4200, crackDur: 0.034, blastHz: 2100, dur: 0.17, subStart: 180, subEnd: 34, mechHz: 2700, tail: 0.44, drive: 66 },
          shotgun:  { crackHz: 2800, crackDur: 0.052, blastHz: 1200, dur: 0.40, subStart: 148, subEnd: 22, mechHz: 1600, tail: 0.70, drive: 88 },
          barrett:  { crackHz: 3500, crackDur: 0.068, blastHz: 1050, dur: 0.58, subStart: 120, subEnd: 18, mechHz: 1950, tail: 1.25, drive: 110 },
          launcher: { crackHz: 1700, crackDur: 0.070, blastHz: 760,  dur: 0.70, subStart: 128, subEnd: 26, mechHz: 1050, tail: 0.85, drive: 58 }
        }[type] || { crackHz: 3800, crackDur: 0.030, blastHz: 1900, dur: 0.16, subStart: 160, subEnd: 35, mechHz: 2500, tail: 0.38, drive: 52 };

        // Layer 1: Supersonic Muzzle Transient Crack
        const crack = ctx.createBufferSource(); crack.buffer = nBuf;
        const cf = ctx.createBiquadFilter(); cf.type = 'bandpass'; cf.frequency.setValueAtTime(P.crackHz, t); cf.Q.value = 1.3;
        const cg = ctx.createGain(); cg.gain.setValueAtTime(1.25, t); cg.gain.exponentialRampToValueAtTime(0.001, t + P.crackDur);
        crack.connect(cf); cf.connect(cg); cg.connect(master);
        crack.start(t, Math.random() * 0.4, P.crackDur + 0.02);

        // Layer 2: Saturated Chamber Gas Blast
        const blast = ctx.createBufferSource(); blast.buffer = nBuf;
        const bf = ctx.createBiquadFilter(); bf.type = 'lowpass';
        bf.frequency.setValueAtTime(P.blastHz * 2.0, t); bf.frequency.exponentialRampToValueAtTime(190, t + P.dur);
        const ws = ctx.createWaveShaper(); ws.curve = distCurve(P.drive);
        const bg = ctx.createGain(); bg.gain.setValueAtTime(1.0, t); bg.gain.exponentialRampToValueAtTime(0.001, t + P.dur);
        blast.connect(bf); bf.connect(ws); ws.connect(bg); bg.connect(master);
        blast.start(t, Math.random() * 0.4, P.dur + 0.04);

        // Layer 3: Chest-Thumping Sub-Bass Punch
        const sub = ctx.createOscillator(); sub.type = type === 'barrett' ? 'sawtooth' : 'triangle';
        sub.frequency.setValueAtTime(P.subStart, t); sub.frequency.exponentialRampToValueAtTime(P.subEnd, t + Math.min(0.26, P.dur));
        const subFlt = ctx.createBiquadFilter(); subFlt.type = 'lowpass'; subFlt.frequency.value = 180;
        const sg = ctx.createGain(); sg.gain.setValueAtTime(type === 'barrett' ? 1.15 : 0.88, t);
        sg.gain.exponentialRampToValueAtTime(0.001, t + Math.min(0.32, P.dur + 0.06));
        sub.connect(subFlt); subFlt.connect(sg); sg.connect(master);
        sub.start(t); sub.stop(t + Math.min(0.34, P.dur + 0.08));

        // Layer 4: Mechanical Slide / Bolt Carrier Metallic Clack (14ms post-ignition!)
        const mech = ctx.createOscillator(); mech.type = 'square';
        mech.frequency.setValueAtTime(P.mechHz, t + 0.014);
        mech.frequency.exponentialRampToValueAtTime(P.mechHz * 0.42, t + 0.042);
        const mf = ctx.createBiquadFilter(); mf.type = 'bandpass'; mf.frequency.value = P.mechHz; mf.Q.value = 3.2;
        const mg = ctx.createGain(); mg.gain.setValueAtTime(0.001, t); mg.gain.setValueAtTime(0.24, t + 0.014);
        mg.gain.exponentialRampToValueAtTime(0.001, t + 0.048);
        mech.connect(mf); mf.connect(mg); mg.connect(master);
        mech.start(t + 0.012); mech.stop(t + 0.052);

        // RPG-7 Rocket Motor Whoosh Ignition Tail
        if (type === 'launcher') {
          const rkt = ctx.createBufferSource(); rkt.buffer = nBuf;
          const rf = ctx.createBiquadFilter(); rf.type = 'bandpass';
          rf.frequency.setValueAtTime(1400, t + 0.04); rf.frequency.exponentialRampToValueAtTime(420, t + 0.65); rf.Q.value = 1.6;
          const rg = ctx.createGain(); rg.gain.setValueAtTime(0.01, t); rg.gain.linearRampToValueAtTime(0.75, t + 0.09);
          rg.gain.exponentialRampToValueAtTime(0.001, t + 0.68);
          rkt.connect(rf); rf.connect(rg); rg.connect(master);
          rkt.start(t + 0.02, 0.1, 0.72);
        }

        // Layer 5: Multi-Tap Urban Concrete Acoustic Reflections (Slapback + Far Valley Tail)
        if (gainScale > 0.45) {
          [[0.075, 920, 0.28], [0.185, 520, 0.15], [0.34, 340, 0.08]].forEach(([dly, hz, amp]) => {
            const es = ctx.createBufferSource(); es.buffer = nBuf;
            const ef = ctx.createBiquadFilter(); ef.type = 'bandpass'; ef.frequency.setValueAtTime(hz, t + dly); ef.Q.value = 0.85;
            const eg = ctx.createGain(); eg.gain.setValueAtTime(amp, t + dly); eg.gain.exponentialRampToValueAtTime(0.001, t + dly + P.tail);
            es.connect(ef); ef.connect(eg); eg.connect(master);
            es.start(t + dly, Math.random() * 0.3, P.tail + 0.04);
          });
        }
      } catch (e) {}
    }

    // 6) Dry Fire Empty Chamber Click
    function playDryFire() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const o = ctx.createOscillator(); o.type = 'square';
        o.frequency.setValueAtTime(2200, t); o.frequency.exponentialRampToValueAtTime(680, t + 0.025);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
        o.connect(g); g.connect(getMasterBus(ctx)); o.start(t); o.stop(t + 0.035);
      } catch (e) {}
    }

    // 7..10) Multi-Stage Authentic Reload Sounds (Mag Out / Mag In / Slide-Bolt-Pump Rack / Warhead Lock)
    function playReloadStage(stage, style = 'rifle_mag') {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const nBuf = noiseBuf(ctx);
        const click = (delay, f0, f1, dur, vol) => {
          const o = ctx.createOscillator(); o.type = 'triangle';
          o.frequency.setValueAtTime(f0, t + delay); o.frequency.exponentialRampToValueAtTime(f1, t + delay + dur);
          const g = ctx.createGain(); g.gain.setValueAtTime(vol, t + delay); g.gain.exponentialRampToValueAtTime(0.001, t + delay + dur);
          o.connect(g); g.connect(getMasterBus(ctx)); o.start(t + delay); o.stop(t + delay + dur + 0.01);
        };
        const scrape = (delay, hz, dur, vol) => {
          const s = ctx.createBufferSource(); s.buffer = nBuf;
          const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(hz, t + delay); f.Q.value = 3.0;
          const g = ctx.createGain(); g.gain.setValueAtTime(vol, t + delay); g.gain.exponentialRampToValueAtTime(0.001, t + delay + dur);
          s.connect(f); f.connect(g); g.connect(getMasterBus(ctx)); s.start(t + delay, 0.2, dur + 0.02);
        };

        if (stage === 1) { // Mag Release & Pull Out
          click(0, 1450, 520, 0.04, 0.16);
          scrape(0.03, 1800, 0.11, 0.14);
        } else if (stage === 2) { // Mag Insert / Warhead Seat
          scrape(0, 1200, 0.08, 0.15);
          click(0.05, 420, 140, 0.07, 0.28);
          click(0.08, 1950, 920, 0.04, 0.22);
        } else { // Stage 3: Two-Part Metallic Bolt / Slide / Pump Rack!
          const heavy = (style === 'sniper_bolt' || style === 'shotgun_pump' || style === 'rpg_warhead');
          scrape(0, heavy ? 1350 : 2400, 0.09, 0.24);
          click(0.01, heavy ? 880 : 1750, heavy ? 420 : 880, 0.055, 0.24);
          scrape(0.11, heavy ? 1650 : 2800, 0.08, 0.26);
          click(0.13, heavy ? 1120 : 2300, heavy ? 320 : 760, 0.06, 0.28);
        }
      } catch (e) {}
    }

    // 11..12) Aim Down Sights & Weapon Equip Foley
    function playAimSfx(entering) {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const s = ctx.createBufferSource(); s.buffer = noiseBuf(ctx);
        const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(entering ? 1900 : 1200, t); f.Q.value = 2.0;
        const g = ctx.createGain(); g.gain.setValueAtTime(0.07, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
        s.connect(f); f.connect(g); g.connect(getMasterBus(ctx)); s.start(t, 0.1, 0.08);
      } catch (e) {}
    }

    function playEquipSfx() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const o = ctx.createOscillator(); o.type = 'triangle';
        o.frequency.setValueAtTime(620, t); o.frequency.exponentialRampToValueAtTime(240, t + 0.08);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.14, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
        o.connect(g); g.connect(getMasterBus(ctx)); o.start(t); o.stop(t + 0.10);
      } catch (e) {}
    }

    // 13) Brass Shell Casing Clink / Plastic Shotgun Hull Clatter
    function playShellClink(isRedHull) {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        if (isRedHull) {
          const o = ctx.createOscillator(); o.type = 'triangle';
          o.frequency.setValueAtTime(340 + Math.random() * 80, t);
          o.frequency.exponentialRampToValueAtTime(140, t + 0.045);
          const g = ctx.createGain(); g.gain.setValueAtTime(0.11, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
          o.connect(g); g.connect(getMasterBus(ctx)); o.start(t); o.stop(t + 0.055);
        } else {
          [0, 0.065].forEach((dly, i) => {
            const o = ctx.createOscillator(); o.type = 'sine';
            const f = (5400 + Math.random() * 1400) * (i === 0 ? 1 : 1.08);
            o.frequency.setValueAtTime(f, t + dly);
            const g = ctx.createGain(); g.gain.setValueAtTime(i === 0 ? 0.085 : 0.038, t + dly);
            g.gain.exponentialRampToValueAtTime(0.0005, t + dly + 0.06);
            o.connect(g); g.connect(getMasterBus(ctx)); o.start(t + dly); o.stop(t + dly + 0.065);
          });
        }
      } catch (e) {}
    }

    // 14..18) Footsteps (Dry Asphalt / Wet Puddle), Jump/Land, Dash, Slide, Jump Pad
    function playFootstep(isWet, isLand = false) {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const s = ctx.createBufferSource(); s.buffer = noiseBuf(ctx);
        const f = ctx.createBiquadFilter(); f.type = isWet ? 'bandpass' : 'lowpass';
        f.frequency.setValueAtTime(isWet ? (isLand ? 1650 : 2200) : (isLand ? 520 : 380), t);
        f.Q.value = isWet ? 1.4 : 0.9;
        const g = ctx.createGain();
        g.gain.setValueAtTime(isLand ? 0.24 : (isWet ? 0.13 : 0.10), t);
        g.gain.exponentialRampToValueAtTime(0.001, t + (isWet ? 0.14 : (isLand ? 0.13 : 0.075)));
        s.connect(f); f.connect(g); g.connect(getMasterBus(ctx));
        s.start(t, Math.random() * 0.5, 0.18);
      } catch (e) {}
    }

    function playDash(isJumpPad = false) {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const s = ctx.createBufferSource(); s.buffer = noiseBuf(ctx);
        const f = ctx.createBiquadFilter(); f.type = 'bandpass';
        f.frequency.setValueAtTime(isJumpPad ? 380 : 1400, t);
        f.frequency.exponentialRampToValueAtTime(isJumpPad ? 2400 : 280, t + 0.22);
        const g = ctx.createGain(); g.gain.setValueAtTime(isJumpPad ? 0.30 : 0.22, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        s.connect(f); f.connect(g); g.connect(getMasterBus(ctx)); s.start(t, 0, 0.26);
        if (isJumpPad) {
          const o = ctx.createOscillator(); o.type = 'triangle';
          o.frequency.setValueAtTime(210, t); o.frequency.exponentialRampToValueAtTime(920, t + 0.26);
          const og = ctx.createGain(); og.gain.setValueAtTime(0.22, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
          o.connect(og); og.connect(getMasterBus(ctx)); o.start(t); o.stop(t + 0.30);
        }
      } catch (e) {}
    }

    // 19) Bullet-Time Bass Drop / Time Resume
    function playBulletTime(entering) {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const o = ctx.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(entering ? 210 : 44, t);
        o.frequency.exponentialRampToValueAtTime(entering ? 36 : 240, t + 0.34);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.30, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
        o.connect(g); g.connect(getMasterBus(ctx)); o.start(t); o.stop(t + 0.38);
      } catch (e) {}
    }

    // 20) Surface Bullet Impacts (Concrete / Metal / Wood / Water)
    function playImpact(surfaceMat) {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        if (surfaceMat === 'metal') {
          const o = ctx.createOscillator(); o.type = 'sine';
          o.frequency.setValueAtTime(2200 + Math.random() * 900, t);
          o.frequency.exponentialRampToValueAtTime(840, t + 0.14);
          const g = ctx.createGain(); g.gain.setValueAtTime(0.14, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
          o.connect(g); g.connect(getMasterBus(ctx)); o.start(t); o.stop(t + 0.17);
        } else if (surfaceMat === 'water') {
          const s = ctx.createBufferSource(); s.buffer = noiseBuf(ctx);
          const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(1950, t);
          f.frequency.exponentialRampToValueAtTime(620, t + 0.24);
          const g = ctx.createGain(); g.gain.setValueAtTime(0.24, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
          s.connect(f); f.connect(g); g.connect(getMasterBus(ctx)); s.start(t, 0.2, 0.28);
        } else if (surfaceMat === 'glass') {
          playGlassShatter();
        } else {
          const s = ctx.createBufferSource(); s.buffer = noiseBuf(ctx);
          const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = surfaceMat === 'wood' ? 680 : 1450;
          const g = ctx.createGain(); g.gain.setValueAtTime(0.15, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
          s.connect(f); f.connect(g); g.connect(getMasterBus(ctx)); s.start(t, 0.3, 0.10);
        }
      } catch (e) {}
    }

    let lastBodyHitTime = -1;
    // 21 & 23) STUDIO AAA TACTICAL HIT AUDIO (COD/VALORANT KEVLAR SNAP + CS2 TITANIUM HEADSHOT DINK!)
    function playHit(kind) {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        if (kind !== 'headshot' && kind !== 'kill' && kind !== 'hurt') {
          if (t - lastBodyHitTime < 0.032) return;
          lastBodyHitTime = t;
        }
        const out = getMasterBus(ctx);
        if (kind === 'headshot') {
          // 1) Heavy chest-punching impact sub thud
          const sub = ctx.createOscillator(); sub.type = 'sine';
          sub.frequency.setValueAtTime(220, t); sub.frequency.exponentialRampToValueAtTime(44, t + 0.13);
          const subG = ctx.createGain(); subG.gain.setValueAtTime(0.85, t); subG.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
          sub.connect(subG); subG.connect(out); sub.start(t); sub.stop(t + 0.16);

          // 2) Violent ceramic/helmet fracture noise crunch (high-energy transient!)
          const cr = ctx.createBufferSource(); cr.buffer = noiseBuf(ctx);
          const cf = ctx.createBiquadFilter(); cf.type = 'bandpass'; cf.frequency.value = 3600; cf.Q.value = 1.2;
          const ws = ctx.createWaveShaper(); ws.curve = distCurve(36);
          const cg = ctx.createGain(); cg.gain.setValueAtTime(0.95, t); cg.gain.exponentialRampToValueAtTime(0.001, t + 0.072);
          cr.connect(cf); cf.connect(ws); ws.connect(cg); cg.connect(out); cr.start(t, Math.random() * 0.2, 0.08);

          // 3) Unmistakable CS2 / Valorant metallic titanium helmet DINK!
          [[2217, 0.0, 0.62, 0.16], [3322, 0.012, 0.52, 0.21], [4435, 0.022, 0.34, 0.18]].forEach(([hz, dly, vol, dur]) => {
            const o = ctx.createOscillator(); o.type = 'sine';
            o.frequency.setValueAtTime(hz, t + dly); o.frequency.exponentialRampToValueAtTime(hz * 0.94, t + dly + dur);
            const g = ctx.createGain(); g.gain.setValueAtTime(vol, t + dly); g.gain.exponentialRampToValueAtTime(0.001, t + dly + dur);
            o.connect(g); g.connect(out); o.start(t + dly); o.stop(t + dly + dur + 0.02);
          });
        } else if (kind === 'kill') {
          const sub = ctx.createOscillator(); sub.type = 'sine';
          sub.frequency.setValueAtTime(175, t); sub.frequency.exponentialRampToValueAtTime(32, t + 0.25);
          const sg = ctx.createGain(); sg.gain.setValueAtTime(0.85, t); sg.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
          sub.connect(sg); sg.connect(out); sub.start(t); sub.stop(t + 0.30);
          [784.0, 1174.6, 1568.0].forEach((hz, i) => {
            const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(hz, t + i * 0.022);
            const g = ctx.createGain(); g.gain.setValueAtTime(0.48, t + i * 0.022); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.022 + 0.26);
            o.connect(g); g.connect(out); o.start(t + i * 0.022); o.stop(t + i * 0.022 + 0.28);
          });
        } else if (kind === 'hurt') {
          const o = ctx.createOscillator(); o.type = 'sawtooth';
          o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.18);
          const g = ctx.createGain(); g.gain.setValueAtTime(0.40, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.20);
          o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.22);
        } else {
          // CALL OF DUTY / WARZONE / APEX CRISP BODY HIT: 8ms Razor Tick + Wet Kevlar Flesh Thud (ZERO toy beep!)
          const thud = ctx.createOscillator(); thud.type = 'sine';
          thud.frequency.setValueAtTime(165, t); thud.frequency.exponentialRampToValueAtTime(48, t + 0.068);
          const tg = ctx.createGain(); tg.gain.setValueAtTime(0.72, t); tg.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
          thud.connect(tg); tg.connect(out); thud.start(t); thud.stop(t + 0.085);

          // Meaty mid-frequency Kevlar punch
          const body = ctx.createBufferSource(); body.buffer = noiseBuf(ctx);
          const bf = ctx.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = 1150; bf.Q.value = 1.1;
          const bg = ctx.createGain(); bg.gain.setValueAtTime(0.76, t); bg.gain.exponentialRampToValueAtTime(0.001, t + 0.052);
          body.connect(bf); bf.connect(bg); bg.connect(out); body.start(t, Math.random() * 0.2, 0.06);

          // Ultra-crisp 10ms COD hitmarker transient tick (4.2kHz)!
          const tick = ctx.createBufferSource(); tick.buffer = noiseBuf(ctx);
          const tf = ctx.createBiquadFilter(); tf.type = 'highpass'; tf.frequency.value = 3900;
          const tkg = ctx.createGain(); tkg.gain.setValueAtTime(0.68, t); tkg.gain.exponentialRampToValueAtTime(0.001, t + 0.016);
          tick.connect(tf); tf.connect(tkg); tkg.connect(out); tick.start(t, Math.random() * 0.3, 0.022);
        }
      } catch (e) {}
    }

    function playHelmetPop() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const out = getMasterBus(ctx);
        const o = ctx.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(1480, t); o.frequency.exponentialRampToValueAtTime(520, t + 0.14);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.46, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.18);
      } catch (e) {}
    }

    // 22) Volumetric Multi-Layer Explosion (Shockwave + Roar + Debris)
    function playExplosion(big = true) {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const dur = big ? 1.15 : 0.65;
        const sub = ctx.createOscillator(); sub.type = 'sine';
        sub.frequency.setValueAtTime(big ? 92 : 115, t); sub.frequency.exponentialRampToValueAtTime(22, t + dur * 0.7);
        const sg = ctx.createGain(); sg.gain.setValueAtTime(big ? 0.65 : 0.42, t); sg.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.75);
        sub.connect(sg); sg.connect(getMasterBus(ctx)); sub.start(t); sub.stop(t + dur * 0.8);

        const s = ctx.createBufferSource(); s.buffer = noiseBuf(ctx);
        const f = ctx.createBiquadFilter(); f.type = 'lowpass';
        f.frequency.setValueAtTime(big ? 1600 : 1200, t); f.frequency.exponentialRampToValueAtTime(110, t + dur);
        const ws = ctx.createWaveShaper(); ws.curve = distCurve(55);
        const g = ctx.createGain(); g.gain.setValueAtTime(big ? 0.58 : 0.36, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        s.connect(f); f.connect(ws); ws.connect(g); g.connect(getMasterBus(ctx)); s.start(t, 0, dur + 0.05);
      } catch (e) {}
    }

    // 24..26) Medkit Heal, Shop Purchase, Blue Zone Horn / Electric Zap / Low-HP Heartbeat
    function playHeal() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const s = ctx.createBufferSource(); s.buffer = noiseBuf(ctx);
        const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 3200;
        const sg = ctx.createGain(); sg.gain.setValueAtTime(0.14, t); sg.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
        s.connect(f); f.connect(sg); sg.connect(getMasterBus(ctx)); s.start(t, 0, 0.28);
        [523.2, 659.2, 783.9].forEach((hz, i) => {
          const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(hz, t + 0.08 + i * 0.07);
          const g = ctx.createGain(); g.gain.setValueAtTime(0.14, t + 0.08 + i * 0.07); g.gain.exponentialRampToValueAtTime(0.001, t + 0.36 + i * 0.07);
          o.connect(g); g.connect(getMasterBus(ctx)); o.start(t + 0.08 + i * 0.07); o.stop(t + 0.40 + i * 0.07);
        });
      } catch (e) {}
    }

    function playPurchase() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        [587.3, 880].forEach((hz, i) => {
          const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(hz, t + i * 0.055);
          const g = ctx.createGain(); g.gain.setValueAtTime(0.18, t + i * 0.055); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.055 + 0.16);
          o.connect(g); g.connect(getMasterBus(ctx)); o.start(t + i * 0.055); o.stop(t + i * 0.055 + 0.18);
        });
      } catch (e) {}
    }

    function playZoneHorn() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const o = ctx.createOscillator(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(98, t); o.frequency.linearRampToValueAtTime(73.4, t + 0.9);
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380;
        const g = ctx.createGain(); g.gain.setValueAtTime(0.01, t); g.gain.linearRampToValueAtTime(0.24, t + 0.12);
        g.gain.exponentialRampToValueAtTime(0.001, t + 1.05);
        o.connect(f); f.connect(g); g.connect(getMasterBus(ctx)); o.start(t); o.stop(t + 1.1);
      } catch (e) {}
    }

    function playZoneZap() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const o = ctx.createOscillator(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(340, t); o.frequency.exponentialRampToValueAtTime(85, t + 0.12);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        o.connect(g); g.connect(getMasterBus(ctx)); o.start(t); o.stop(t + 0.15);
      } catch (e) {}
    }

    function playHeartbeat() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        [0, 0.22].forEach((dly, i) => {
          const o = ctx.createOscillator(); o.type = 'sine';
          o.frequency.setValueAtTime(68, t + dly); o.frequency.exponentialRampToValueAtTime(32, t + dly + 0.11);
          const g = ctx.createGain(); g.gain.setValueAtTime(i === 0 ? 0.24 : 0.16, t + dly);
          g.gain.exponentialRampToValueAtTime(0.001, t + dly + 0.13);
          o.connect(g); g.connect(getMasterBus(ctx)); o.start(t + dly); o.stop(t + dly + 0.14);
        });
      } catch (e) {}
    }

    // 27) Realistic Multi-Layer Crystal Glass Shatter + Falling Shards Tinkle!
    function playGlassShatter() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const nBuf = noiseBuf(ctx);
        // Layer 1: Sharp High-Frequency Glass Fracture Burst
        const brst = ctx.createBufferSource(); brst.buffer = nBuf;
        const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3400;
        const bg = ctx.createGain();
        bg.gain.setValueAtTime(0.36, t); bg.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        brst.connect(hp); hp.connect(bg); bg.connect(getMasterBus(ctx));
        brst.start(t, Math.random() * 0.3, 0.16);
        // Layer 2: 9 Cascading Crystalline Shard Tingles!
        for (let i = 0; i < 9; i++) {
          const dly = 0.01 + i * 0.028 + Math.random() * 0.025;
          const o = ctx.createOscillator(); o.type = 'sine';
          const f = 3800 + Math.random() * 4400;
          o.frequency.setValueAtTime(f, t + dly);
          o.frequency.exponentialRampToValueAtTime(f * 0.72, t + dly + 0.09);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.065 * (1 - i * 0.07), t + dly);
          g.gain.exponentialRampToValueAtTime(0.0005, t + dly + 0.11);
          o.connect(g); g.connect(getMasterBus(ctx));
          o.start(t + dly); o.stop(t + dly + 0.12);
        }
      } catch (e) {}
    }

    // 28) Battlefield 1 / Valorant Iconic Kill-Confirm Bass Slam + Metallic Ka-Ching + Multi-Kill Climb (1..5+ ACE!)
    function playKillStreak(streak = 1, isHead = false) {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const out = getMasterBus(ctx);
        const s = Math.max(1, Math.min(5, streak));
        const baseNotes = [587.33, 659.25, 783.99, 880.00, 1174.66];
        const root = baseNotes[s - 1];
        // Massive chest-rattling kill bass slam!
        const sub = ctx.createOscillator(); sub.type = 'sine';
        sub.frequency.setValueAtTime(165 + s * 14, t); sub.frequency.exponentialRampToValueAtTime(28, t + 0.28);
        const sg = ctx.createGain(); sg.gain.setValueAtTime(0.88, t); sg.gain.exponentialRampToValueAtTime(0.001, t + 0.30);
        sub.connect(sg); sg.connect(out); sub.start(t); sub.stop(t + 0.32);

        // Battlefield-style crisp metallic ka-CHING kill transient!
        const ching = ctx.createOscillator(); ching.type = 'sine';
        ching.frequency.setValueAtTime(isHead ? 2793 : 2093, t);
        const chg = ctx.createGain(); chg.gain.setValueAtTime(0.46, t); chg.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        ching.connect(chg); chg.connect(out); ching.start(t); ching.stop(t + 0.24);

        if (isHead) {
          const cr = ctx.createBufferSource(); cr.buffer = noiseBuf(ctx);
          const cf = ctx.createBiquadFilter(); cf.type = 'bandpass'; cf.frequency.value = 3600; cf.Q.value = 1.2;
          const cg = ctx.createGain(); cg.gain.setValueAtTime(0.88, t); cg.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
          cr.connect(cf); cf.connect(cg); cg.connect(out); cr.start(t, 0.05, 0.08);
        }

        // Loud crystalline Valorant escalating kill chord!
        const chord = isHead ? [root, root * 1.25, root * 1.5, root * 2.0] : [root, root * 1.25, root * 1.5];
        chord.forEach((hz, idx) => {
          const o = ctx.createOscillator(); o.type = idx === 0 ? 'triangle' : 'sine';
          o.frequency.setValueAtTime(hz, t + idx * 0.018);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.48 / (1 + idx * 0.22), t + idx * 0.018);
          g.gain.exponentialRampToValueAtTime(0.0008, t + 0.38 + s * 0.06 + idx * 0.03);
          o.connect(g); g.connect(out);
          o.start(t + idx * 0.018); o.stop(t + 0.45 + s * 0.06);
        });
      } catch (e) {}
    }

    // 29) Tactical Utility SFX: Grenade Bounce, Flashbang, Smoke Hiss, Recon Sonar, C4 Beep, Knife Slash & Mission Clear!
    function playGrenadeBounce() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const o = ctx.createOscillator(); o.type = 'triangle';
        o.frequency.setValueAtTime(1450 + Math.random() * 350, t); o.frequency.exponentialRampToValueAtTime(520, t + 0.055);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
        o.connect(g); g.connect(getMasterBus(ctx)); o.start(t); o.stop(t + 0.065);
      } catch (e) {}
    }

    function playFlashbang(nearPlayer = false) {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const s = ctx.createBufferSource(); s.buffer = noiseBuf(ctx);
        const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800;
        const g = ctx.createGain(); g.gain.setValueAtTime(0.55, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        s.connect(hp); hp.connect(g); g.connect(getMasterBus(ctx)); s.start(t, 0, 0.30);
        const ring = ctx.createOscillator(); ring.type = 'sine';
        ring.frequency.setValueAtTime(nearPlayer ? 5600 : 3800, t);
        const rg = ctx.createGain();
        rg.gain.setValueAtTime(nearPlayer ? 0.14 : 0.06, t);
        rg.gain.exponentialRampToValueAtTime(0.0005, t + (nearPlayer ? 1.4 : 0.45));
        ring.connect(rg); rg.connect(getMasterBus(ctx)); ring.start(t); ring.stop(t + (nearPlayer ? 1.45 : 0.5));
      } catch (e) {}
    }

    function playSmokeHiss() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const s = ctx.createBufferSource(); s.buffer = noiseBuf(ctx);
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2600, t); bp.frequency.exponentialRampToValueAtTime(820, t + 1.1);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.24, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.15);
        s.connect(bp); bp.connect(g); g.connect(getMasterBus(ctx)); s.start(t, 0, 1.2);
      } catch (e) {}
    }

    function playReconPulse() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        [0, 0.14].forEach((dly, i) => {
          const o = ctx.createOscillator(); o.type = 'sine';
          o.frequency.setValueAtTime(i === 0 ? 640 : 1280, t + dly);
          o.frequency.exponentialRampToValueAtTime(i === 0 ? 1520 : 2100, t + dly + 0.32);
          const g = ctx.createGain(); g.gain.setValueAtTime(0.18, t + dly); g.gain.exponentialRampToValueAtTime(0.001, t + dly + 0.42);
          o.connect(g); g.connect(getMasterBus(ctx)); o.start(t + dly); o.stop(t + dly + 0.45);
        });
      } catch (e) {}
    }

    function playC4Beep() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const o = ctx.createOscillator(); o.type = 'square'; o.frequency.setValueAtTime(2400, t);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.11, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
        o.connect(g); g.connect(getMasterBus(ctx)); o.start(t); o.stop(t + 0.09);
      } catch (e) {}
    }

    function playKnifeSlash() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const s = ctx.createBufferSource(); s.buffer = noiseBuf(ctx);
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2800, t); bp.frequency.exponentialRampToValueAtTime(650, t + 0.14);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.32, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        s.connect(bp); bp.connect(g); g.connect(getMasterBus(ctx)); s.start(t, 0.1, 0.17);
      } catch (e) {}
    }

    function playObjectiveClear() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const out = getMasterBus(ctx);
        [523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => {
          const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(hz, t + i * 0.075);
          const g = ctx.createGain(); g.gain.setValueAtTime(0.24, t + i * 0.075); g.gain.exponentialRampToValueAtTime(0.001, t + 0.45 + i * 0.075);
          o.connect(g); g.connect(out); o.start(t + i * 0.075); o.stop(t + 0.48 + i * 0.075);
        });
      } catch (e) {}
    }

    // 30) Cinematic KIA Death Drop + Tinnitus + Flatline Monitor Tone!
    function playDeathFlatline() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const out = getMasterBus(ctx);
        // Heavy bass collapse drop
        const sub = ctx.createOscillator(); sub.type = 'sine';
        sub.frequency.setValueAtTime(115, t); sub.frequency.exponentialRampToValueAtTime(24, t + 0.85);
        const sg = ctx.createGain(); sg.gain.setValueAtTime(0.65, t); sg.gain.exponentialRampToValueAtTime(0.001, t + 0.92);
        sub.connect(sg); sg.connect(out); sub.start(t); sub.stop(t + 0.95);
        // Muffled blast wind
        const n = ctx.createBufferSource(); n.buffer = noiseBuf(ctx);
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(620, t); lp.frequency.exponentialRampToValueAtTime(90, t + 0.85);
        const ng = ctx.createGain(); ng.gain.setValueAtTime(0.32, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
        n.connect(lp); lp.connect(ng); ng.connect(out); n.start(t, 0, 0.95);
        // Flatline heart monitor tone after brief heartbeat drop
        const flat = ctx.createOscillator(); flat.type = 'sine';
        flat.frequency.setValueAtTime(985, t + 0.35);
        const fg = ctx.createGain();
        fg.gain.setValueAtTime(0.0001, t);
        fg.gain.setValueAtTime(0.0001, t + 0.34);
        fg.gain.linearRampToValueAtTime(0.11, t + 0.42);
        fg.gain.setValueAtTime(0.11, t + 1.35);
        fg.gain.exponentialRampToValueAtTime(0.0005, t + 2.15);
        flat.connect(fg); fg.connect(out); flat.start(t + 0.34); flat.stop(t + 2.2);
      } catch (e) {}
    }

    // 31) AAA Mission Victory Triumph Synth-Brass Fanfare!
    function playVictoryFanfare() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const out = getMasterBus(ctx);
        // Deep celebratory impact sub
        const sub = ctx.createOscillator(); sub.type = 'sine';
        sub.frequency.setValueAtTime(98, t); sub.frequency.exponentialRampToValueAtTime(36, t + 0.65);
        const sg = ctx.createGain(); sg.gain.setValueAtTime(0.52, t); sg.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
        sub.connect(sg); sg.connect(out); sub.start(t); sub.stop(t + 0.75);
        // Heroic rising major 9th brass-synth chord
        const seq = [
          { hz: 261.63, d: 0.00, dur: 1.45, g: 0.22 },
          { hz: 329.63, d: 0.08, dur: 1.40, g: 0.20 },
          { hz: 392.00, d: 0.16, dur: 1.35, g: 0.22 },
          { hz: 523.25, d: 0.26, dur: 1.35, g: 0.26 },
          { hz: 659.25, d: 0.38, dur: 1.25, g: 0.20 },
          { hz: 783.99, d: 0.50, dur: 1.20, g: 0.18 }
        ];
        seq.forEach(n => {
          const o = ctx.createOscillator(); o.type = 'sawtooth';
          o.frequency.setValueAtTime(n.hz, t + n.d);
          const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
          lp.frequency.setValueAtTime(1800, t + n.d); lp.frequency.exponentialRampToValueAtTime(680, t + n.d + n.dur);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.001, t + n.d);
          g.gain.linearRampToValueAtTime(n.g, t + n.d + 0.05);
          g.gain.exponentialRampToValueAtTime(0.001, t + n.d + n.dur);
          o.connect(lp); lp.connect(g); g.connect(out);
          o.start(t + n.d); o.stop(t + n.d + n.dur + 0.04);
        });
      } catch (e) {}
    }

    // 32) Armory Hydraulic Workbench Latch + Pause Click + Deploy Cue + Blast Door + Boss Horn + Mission Alert!
    function playArmoryToggle(open = true) {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const out = getMasterBus(ctx);
        const o = ctx.createOscillator(); o.type = 'triangle';
        o.frequency.setValueAtTime(open ? 320 : 620, t);
        o.frequency.exponentialRampToValueAtTime(open ? 740 : 260, t + 0.09);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.12);
        const s = ctx.createBufferSource(); s.buffer = noiseBuf(ctx);
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = open ? 2400 : 1500;
        const ng = ctx.createGain(); ng.gain.setValueAtTime(0.14, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
        s.connect(bp); bp.connect(ng); ng.connect(out); s.start(t, 0.02, 0.08);
      } catch (e) {}
    }

    function playPauseClick(paused = true) {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const out = getMasterBus(ctx);
        const o = ctx.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(paused ? 520 : 780, t);
        o.frequency.exponentialRampToValueAtTime(paused ? 310 : 1040, t + 0.06);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.15, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.08);
      } catch (e) {}
    }

    function playDeployCue() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const out = getMasterBus(ctx);
        [660, 880, 1320].forEach((hz, i) => {
          const o = ctx.createOscillator(); o.type = 'triangle';
          o.frequency.setValueAtTime(hz, t + i * 0.055);
          const g = ctx.createGain(); g.gain.setValueAtTime(0.14, t + i * 0.055); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.055 + 0.14);
          o.connect(g); g.connect(out); o.start(t + i * 0.055); o.stop(t + i * 0.055 + 0.16);
        });
      } catch (e) {}
    }

    function playBlastDoorOpen() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const out = getMasterBus(ctx);
        // Pneumatic hiss
        const n = ctx.createBufferSource(); n.buffer = noiseBuf(ctx);
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(2200, t); bp.frequency.exponentialRampToValueAtTime(520, t + 0.65);
        const ng = ctx.createGain(); ng.gain.setValueAtTime(0.28, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
        n.connect(bp); bp.connect(ng); ng.connect(out); n.start(t, 0, 0.76);
        // Heavy hydraulic bass slide
        const sub = ctx.createOscillator(); sub.type = 'sawtooth';
        sub.frequency.setValueAtTime(68, t); sub.frequency.linearRampToValueAtTime(42, t + 0.75);
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 180;
        const sg = ctx.createGain(); sg.gain.setValueAtTime(0.32, t); sg.gain.exponentialRampToValueAtTime(0.001, t + 0.82);
        sub.connect(lp); lp.connect(sg); sg.connect(out); sub.start(t); sub.stop(t + 0.86);
        // Green-clear 2-tone lock release chime
        [784, 1174.6].forEach((hz, i) => {
          const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(hz, t + 0.14 + i * 0.09);
          const g = ctx.createGain(); g.gain.setValueAtTime(0.22, t + 0.14 + i * 0.09); g.gain.exponentialRampToValueAtTime(0.001, t + 0.45 + i * 0.09);
          o.connect(g); g.connect(out); o.start(t + 0.14 + i * 0.09); o.stop(t + 0.48 + i * 0.09);
        });
      } catch (e) {}
    }

    function playBossArrival() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const out = getMasterBus(ctx);
        // Deep ominous war-horn + warning double klaxon
        const horn = ctx.createOscillator(); horn.type = 'sawtooth';
        horn.frequency.setValueAtTime(82, t); horn.frequency.linearRampToValueAtTime(55, t + 1.35);
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 340;
        const hg = ctx.createGain(); hg.gain.setValueAtTime(0.01, t); hg.gain.linearRampToValueAtTime(0.38, t + 0.18); hg.gain.exponentialRampToValueAtTime(0.001, t + 1.45);
        horn.connect(lp); lp.connect(hg); hg.connect(out); horn.start(t); horn.stop(t + 1.5);
        [0.05, 0.45].forEach(d => {
          const k = ctx.createOscillator(); k.type = 'square';
          k.frequency.setValueAtTime(520, t + d); k.frequency.linearRampToValueAtTime(380, t + d + 0.25);
          const kf = ctx.createBiquadFilter(); kf.type = 'lowpass'; kf.frequency.value = 1100;
          const kg = ctx.createGain(); kg.gain.setValueAtTime(0.16, t + d); kg.gain.exponentialRampToValueAtTime(0.001, t + d + 0.28);
          k.connect(kf); kf.connect(kg); kg.connect(out); k.start(t + d); k.stop(t + d + 0.30);
        });
      } catch (e) {}
    }

    function playMissionReset() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const out = getMasterBus(ctx);
        [340, 220].forEach((hz, i) => {
          const o = ctx.createOscillator(); o.type = 'sawtooth';
          o.frequency.setValueAtTime(hz, t + i * 0.08);
          const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
          const g = ctx.createGain(); g.gain.setValueAtTime(0.22, t + i * 0.08); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.08 + 0.14);
          o.connect(lp); lp.connect(g); g.connect(out); o.start(t + i * 0.08); o.stop(t + i * 0.08 + 0.16);
        });
      } catch (e) {}
    }

    function playRoundBanner(won = true) {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const out = getMasterBus(ctx);
        const notes = won ? [440, 554.37, 659.25] : [330, 277.18, 220];
        notes.forEach((hz, i) => {
          const o = ctx.createOscillator(); o.type = 'triangle';
          o.frequency.setValueAtTime(hz, t + i * 0.08);
          const g = ctx.createGain(); g.gain.setValueAtTime(0.24, t + i * 0.08); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.08 + 0.35);
          o.connect(g); g.connect(out); o.start(t + i * 0.08); o.stop(t + i * 0.08 + 0.38);
        });
      } catch (e) {}
    }

    /* =====================================================================
       녹음 층 — 위의 합성음을 실제 녹음으로 바꾼다. 녹음이 없으면 합성음을 그대로 쓴다.
       at: { pan: -1~1, dist: m } 소리가 난 곳 (내 총·타격음은 생략)
       ===================================================================== */
    const mixNow = () => { const ctx = ctxReady(); return ctx ? getMixer(ctx) : null; };
    const has = n => !!(window.ApexSamples && window.ApexSamples.has(n));

    /* 총성: 녹음(가까운 파열음 + 기계음)에 저음을 받치고, 바로 뒤에 방·거리의 울림을 단다. room: 울림, duck: 음악이 물러나는 정도 */
    const GUNS = {
      pistol:   { gain: 1.0,  rev: 0.16, thump: [150, 48, 0.10, 0.30], duck: 0.85 },
      ar:       { gain: 1.0,  rev: 0.10, thump: [135, 46, 0.08, 0.28], duck: 0.8 },
      shotgun:  { gain: 1.0,  rev: 0.22, thump: [118, 34, 0.20, 0.50], duck: 0.65 },
      barrett:  { gain: 1.0,  rev: 0.30, thump: [100, 27, 0.32, 0.60], duck: 0.5 },
      launcher: { gain: 0.9,  rev: 0.22, thump: [92, 28, 0.30, 0.45], duck: 0.6 }
    };
    // arsenal.js 의 총: 녹음 몇 개를 겹쳐 총마다 전혀 다른 소리를 만든다. [이름, 크기, 빠르기, 그 밖의 값]
    const MIXES = {
      twin:    { duck: 0.45, thump: [105, 27, 0.34, 0.75], play: [['shotgun', 1.1, 0.78, { rev: 0.34 }], ['barrett', 0.5, 0.8, { delay: 0.012 }], ['boom', 0.22, 1.7, { dur: 0.5, fade: 0.4 }]] },
      gatling: { duck: 0.85, thump: [150, 60, 0.05, 0.22], play: [['ar', 0.72, 1.16, { dur: 0.14, fade: 0.1 }], ['metal', 0.10, 1.8, { hp: 1500, dur: 0.07 }]] },
      plasma:  { duck: 0.85, thump: [260, 70, 0.10, 0.30], play: [['orb', 0.75, 1.7, { dur: 0.24, fade: 0.16 }], ['zap', 0.28, 0.75, { dur: 0.16, lp: 5200 }]] },
      nail:    { duck: 0.85, thump: [190, 90, 0.05, 0.24], play: [['rack', 0.5, 1.7, { dur: 0.09 }], ['metal', 0.32, 1.5, { dur: 0.13, hp: 700 }], ['pistol', 0.30, 1.3, { dur: 0.10, hp: 500 }]] },
      arc:     { duck: 0.9, play: [['zap', 0.20, 1.15, { dur: 0.10, fade: 0.06 }]] },
      rail:    { duck: 0.4, thump: [180, 30, 0.42, 0.6], play: [['beam', 0.7, 1.9, { dur: 0.9, fade: 0.6, rev: 0.4 }], ['barrett', 0.55, 1.35, { hp: 300 }], ['zap', 0.5, 0.6, { delay: 0.05, rev: 0.3 }]] },
      lobber:  { duck: 0.7, thump: [140, 40, 0.18, 0.6], play: [['launcher', 0.55, 1.5, { dur: 0.3, fade: 0.2 }], ['whoosh', 0.3, 1.2], ['shell', 0.3, 0.9, { delay: 0.16 }]] },
      doom:    { duck: 0.3, play: [['cannon', 0.8, 2.2, { dur: 1.0, fade: 0.3 }], ['hole', 0.5, 1.5]] },
      magnum:  { duck: 0.55, thump: [140, 36, 0.20, 0.6], play: [['barrett', 0.75, 1.32, { rev: 0.4 }], ['pistol', 0.6, 0.78], ['click', 0.3, 0.9, { delay: 0.18 }]] },
      saw:     { duck: 0.75, thump: [120, 50, 0.12, 0.4], play: [['metal', 0.55, 0.9, { rev: 0.25 }], ['whoosh', 0.55, 1.4], ['launcher', 0.25, 1.6, { dur: 0.2 }]] },
      flame:   { duck: 0.95, play: [['rocket', 0.13, 0.8, { dur: 0.2, fade: 0.14, lp: 2600 }]] }
    };
    const shotAt = {}; // 연사: 앞 총성의 긴 꼬리가 쌓여 뭉개지지 않게 쏘는 간격에 맞춰 줄인다
    function gunshot(type, gainScale = 1, suppressed = false, at = null) {
      const X = MIXES[type], mx = X && has('zap') && mixNow();
      if (mx) { X.play.forEach(([n, g, rate, o]) => mx.play(n, { gain: g * gainScale * (at ? 0.42 : 1), rate, spread: 0.04, rev: 0.12, pri: !at, ...(at ? { pan: at.pan, dist: at.dist } : null), ...o })); if (!at) { if (X.thump) mx.thump(X.thump[0], X.thump[1], X.thump[2], X.thump[3] * gainScale); mx.duck(X.duck, 0.14); } return; }
      const G = GUNS[type] || GUNS.ar, name = GUNS[type] ? type : 'ar', m = has(name) && mixNow();
      if (!m) return playGunshot(type, gainScale, suppressed);
      if (at) { // 적의 총소리: 방향이 들리고, 내 총과 타격음을 덮지 않게 작고 먹먹하게
        m.play(name, { gain: G.gain * 0.42, pan: at.pan, dist: at.dist, rev: G.rev * 1.8, lp: 7000, rate: 0.95, spread: 0.06 });
        return;
      }
      if (suppressed && type !== 'launcher') {
        m.play(name, { gain: G.gain * 0.42 * gainScale, lp: 2100, rev: 0.05, dur: 0.20, rate: 1.12 });
        m.play('rack', { gain: 0.16 * gainScale, rate: 1.5, dur: 0.10, delay: 0.012, hp: 900 });
        m.thump(170, 52, 0.08, 0.30 * gainScale); return;
      }
      const t = m.master.context.currentTime, gap = t - (shotAt[type] === undefined ? -9 : shotAt[type]); shotAt[type] = t;
      const quick = gap < 0.3 ? { dur: 0.22 + gap * 1.6, fade: 0.14 + gap * 1.2, rev: G.rev * 0.6 } : null;
      m.play(name, { gain: G.gain * gainScale, rev: G.rev, spread: 0.03, pri: true, ...quick });
      if (gainScale > 0.6) { const T = G.thump; m.thump(T[0], T[1], T[2], T[3] * gainScale); m.duck(G.duck, 0.12); }
      if (type === 'launcher') m.play('rocket', { gain: 0.7 * gainScale, delay: 0.02, rev: 0.15 });
    }

    function reloadStage(stage, style = 'rifle_mag') {
      const shell = style === 'shotgun_pump', heavy = shell || style === 'sniper_bolt' || style === 'rpg_warhead';
      const name = shell ? (stage === 3 ? 'pump' : 'shell') : (stage === 1 ? 'magout' : (stage === 2 ? 'magin' : 'rack'));
      const m = has(name) && mixNow(); if (!m) return playReloadStage(stage, style);
      m.play(name, { gain: stage === 3 ? 0.55 : 0.48, rate: heavy && !shell ? 0.84 : 1, rev: 0.07, spread: 0.03 });
    }
    function dryFire() { const m = has('click') && mixNow(); if (!m) return playDryFire(); m.play('click', { gain: 0.42, rate: 1.25, rev: 0.04 }); }
    function equipSfx() { const m = has('rack') && mixNow(); if (!m) return playEquipSfx(); m.play('magout', { gain: 0.30, rate: 1.1, rev: 0.05 }); m.play('click', { gain: 0.24, delay: 0.09, rev: 0.05 }); }

    let bodyAt = -1;
    function hit(kind, at = null) {
      const m = has('flesh') && mixNow(); if (!m) return playHit(kind);
      const t = m.master.context.currentTime, pan = at ? at.pan * 0.5 : 0; // 타격 확인음은 거리와 상관없이 또렷하게
      if (kind === 'hurt') {
        m.play('flesh', { gain: 0.55, rate: 0.8, lp: 2600, dur: 0.25, pan }); m.play('land', { gain: 0.4, rate: 0.85, pan }); m.thump(120, 40, 0.16, 0.4); return;
      }
      if (kind === 'steel') { m.play('metal', { gain: 0.5, rev: 0.16, pan, rate: 1.1 }); return; }
      if (kind === 'headshot') {
        m.play('crack', { gain: 1.25, rev: 0.12, pan, pri: true }); m.play('flesh', { gain: 0.7, rate: 1.15, pan });
        m.play('metal', { gain: 0.42, rate: 1.9, hp: 1400, dur: 0.16, pan }); m.thump(190, 60, 0.09, 0.45); return;
      }
      if (kind === 'kill') { killStreak(1, false); return; }
      if (t - bodyAt < 0.035) return; bodyAt = t; // 산탄은 한 번만
      m.play('flesh', { gain: 0.6, spread: 0.10, pan, dur: 0.2 }); m.play('tick', { gain: 0.9, rate: 1.1, spread: 0.06, pan });
    }

    // 처치: 음계 대신 살점·뼈가 터지는 소리와 묵직한 저음. 연속 처치는 음이 올라가는 대신 점점 무거워진다
    function killStreak(streak = 1, isHead = false, at = null) {
      const m = has('gore') && mixNow(); if (!m) return playKillStreak(streak, isHead);
      const s = Math.max(1, Math.min(5, streak)), pan = at ? at.pan * 0.6 : 0, w = 1 + (s - 1) * 0.07;
      m.play('gore', { gain: 0.46 * w, rate: 1.04 - s * 0.03, dur: 0.36, fade: 0.26, rev: 0.10, pan, spread: 0.08, pri: true });
      m.play('crack', { gain: isHead ? 0.85 : 0.38, rate: isHead ? 1 : 0.85, rev: 0.12, pan, pri: isHead });
      m.play('flesh', { gain: 0.45, rate: 0.75, delay: 0.02, pan });
      if (isHead) m.play('metal', { gain: 0.30, rate: 1.7, hp: 1200, dur: 0.22, rev: 0.2, pan });
      m.thump(isHead ? 150 : 125, 34, 0.20 + s * 0.02, Math.min(0.9, 0.58 * w));
    }
    function helmetPop(at = null) { const m = has('metal') && mixNow(); if (!m) return playHelmetPop(); m.play('metal', { gain: 0.30, rate: 1.35, delay: 0.05, rev: 0.25, pan: at ? at.pan : 0 }); }

    // 적의 목소리: 덩치가 클수록 낮고 굵게
    const VOICE = {
      imp: ['die', 1.12], psycho: ['dieman', 1.08], sniper: ['dieman', 0.95], marauder: ['dieman', 0.82], bomber: ['dieman', 1.18], baron: ['diebig', 0.88], pinky: ['diebig', 1.12],
      ripper: ['die', 1.3], mite: ['die', 1.6], spitter: ['die', 0.92], wasp: ['die', 1.5], burrower: ['diebig', 1.2], ghoul: ['dieman', 0.7], brood: ['diebig', 0.8], storm: ['diebig', 0.66], hulk: ['roar', 0.9],
      mancubus: ['diebig', 0.72], gazer: ['diebig', 0.95], skull: ['die', 1.4], brute: ['diebig', 0.8], BOSS: ['roar', 0.6]
    };
    let voiceAt = -1;
    function enemyDie(kind, at = null) {
      const V = VOICE[kind] || ['dieman', 1], m = has(V[0]) && mixNow(); if (!m) return;
      const t = m.master.context.currentTime; if (kind !== 'BOSS' && t - voiceAt < 0.07) return; voiceAt = t;
      const o = { pan: at ? at.pan : 0, dist: at ? at.dist * 0.6 : 0, rev: 0.24 };
      m.play(V[0], Object.assign({ gain: kind === 'BOSS' ? 1.1 : 0.62, rate: V[1], delay: 0.03, spread: 0.07 }, o));
      if (kind === 'BOSS') { m.play('boom', { gain: 0.9, rate: 0.75, delay: 0.25, rev: 0.4, pri: true }); m.play('beam', { gain: 0.6, rate: 0.8, delay: 0.3 }); m.duck(0.25, 1.6); }
    }

    function explosion(big = true, at = null) {
      const m = has('boom') && mixNow(); if (!m) return playExplosion(big);
      const d = at ? at.dist : 0, pan = at ? at.pan * 0.7 : 0;
      const far = Math.max(0, Math.min(1, (d - 22) / 40)); // 멀면 파열음 대신 뒤늦게 울리는 저음
      if (far < 1) m.play('boom', { gain: (big ? 1.0 : 0.62) * (1 - far * 0.7), rate: big ? 0.96 : 1.22, dist: d * 0.45, pan, rev: 0.2, pri: true });
      if (far > 0) m.play('boomfar', { gain: (big ? 0.9 : 0.5) * (0.4 + far * 0.6), delay: 0.04 + d * 0.0015, dist: d * 0.15, pan });
      if (d < 26) m.play('debris', { gain: 0.22, delay: 0.2, dist: d, pan, rev: 0.25 });
      m.duck(big ? 0.4 : 0.65, big ? 0.7 : 0.35);
    }
    function impact(mat, at = null) {
      const name = mat === 'metal' ? 'metal' : (mat === 'wood' ? 'wood' : (mat === 'glass' ? 'glass' : (mat === 'water' ? '' : 'stone')));
      const m = name && has(name) && mixNow(); if (!m) return playImpact(mat);
      m.play(name, { gain: name === 'glass' ? 0.5 : 0.34, spread: 0.12, rate: name === 'metal' ? 1.25 : 1.1, rev: 0.14, pan: at ? at.pan : 0, dist: at ? at.dist : 0 });
    }
    function glassShatter() { const m = has('glass') && mixNow(); if (!m) return playGlassShatter(); m.play('glass', { gain: 0.62, rev: 0.16 }); m.play('glass', { gain: 0.36, delay: 0.06, rate: 1.3, rev: 0.2 }); }
    function knifeSlash() { const m = has('whoosh') && mixNow(); if (!m) return playKnifeSlash(); m.play('whoosh', { gain: 0.55, rate: 1.25, spread: 0.08, rev: 0.06 }); }

    // 녹음 몇 개를 한 번에 겹쳐 내는 소리. 녹음이 없으면 old(합성음)를 쓴다
    const cue = (need, f, old) => (...a) => { const m = has(need) && mixNow(); if (!m) return old(...a); f(m, ...a); };
    const footstep = cue('step', (m, wet, land) => {
      if (land) m.play('land', { gain: 0.75, rev: 0.08 }); else m.play('step', { gain: 0.36, spread: 0.09, rev: 0.07 });
      if (wet) playFootstep(true, land);
    }, playFootstep);
    const shellClink = cue('casing', (m, red) => red ? m.play('wood', { gain: 0.14, rate: 2, spread: 0.1, rev: 0.1 }) : m.play('casing', { gain: 0.34, spread: 0.08, pan: 0.25, rev: 0.12 }), playShellClink);
    const dash = cue('dash', (m, pad) => m.play(pad ? 'pad' : 'dash', { gain: pad ? 0.9 : 0.75, spread: 0.05, rev: 0.08 }), playDash);
    const aimSfx = cue('whoosh', (m, on) => { m.play('whoosh', { gain: 0.10, rate: on ? 1.5 : 1.2, lp: 5000 }); m.play('click', { gain: 0.12, rate: on ? 1.5 : 1.2, delay: 0.05 }); }, playAimSfx);
    const bulletTime = cue('slowin', (m, on) => { m.play(on ? 'slowin' : 'slowout', { gain: 1, pri: true }); if (on) m.duck(0.3, 1.2); }, playBulletTime);
    const one = (name, gain, old, o) => cue(name, m => m.play(name, { gain, spread: 0.01, ...o }), old);
    const sting = (name, gain, old, hold) => cue(name, m => { m.play(name, { gain, spread: 0, pri: true }); m.duck(0.15, hold); }, old);
    const heal = one('heal', 0.8, playHeal), purchase = one('buy', 0.8, playPurchase), heartbeat = one('heart', 0.9, playHeartbeat);
    const victory = sting('win', 1, playVictoryFanfare, 2.6), flatline = sting('lose', 1, playDeathFlatline, 2.8), bossArrival = sting('boss', 1, playBossArrival, 2.6);
    const deployCue = one('deploy', 0.9, playDeployCue), objectiveClear = one('clear', 0.9, playObjectiveClear), blastDoor = one('door', 0.9, playBlastDoorOpen), missionReset = one('close', 0.9, playMissionReset);
    const roundBanner = cue('round', (m, won = true) => m.play(won ? 'round' : 'lose', { gain: 0.8, spread: 0 }), playRoundBanner);
    const armoryToggle = cue('open', (m, open) => m.play(open ? 'open' : 'close', { gain: 0.8, spread: 0 }), playArmoryToggle);
    const pauseClick = cue('pausein', (m, on = true) => m.play(on ? 'pausein' : 'pauseout', { gain: 0.9, spread: 0 }), playPauseClick);
    const zoneHorn = cue('whistle', m => { m.play('whistle', { gain: 0.7, rate: 0.42, spread: 0 }); m.play('alarm', { gain: 0.5, delay: 0.1 }); }, playZoneHorn);
    const zoneZap = one('zap', 0.6, playZoneZap), grenadeBounce = one('metal', 0.3, playGrenadeBounce, { rate: 1.3, spread: 0.1 }), flashbang = one('ring', 1, playFlashbang, { pri: true }), smokeHiss = one('hiss', 0.7, playSmokeHiss);
    const c4Beep = one('lockon', 0.5, playC4Beep), reconPulse = cue('lockon', m => { m.play('hole', { gain: 0.4, rate: 1.6 }); m.play('lockon', { gain: 0.4, rate: 0.7, rev: 0.4 }); }, playReconPulse);

    // 게임 진행·기술 소리. 여기 없으면 false를 돌려줘 합성음을 쓴다
    const FX = {
      boom:    m => o => { m.play('boom', { ...o, gain: 0.55, rate: 1.35, dur: 1.3, fade: 0.9, rev: 0.15 }); m.duck(0.7, 0.25); },
      shatter: m => o => { m.play('glass', { ...o, gain: 0.55, rev: 0.2 }); m.play('crack', { ...o, gain: 0.35 }); },
      growl:   m => o => m.play('growl', { ...o, gain: 0.55, rev: 0.2 }),
      charge:  m => o => { m.play('growl', { ...o, gain: 0.75, rate: 0.8, rev: 0.22 }); m.play('land', { ...o, gain: 0.7, rate: 0.7, delay: 0.1 }); },
      roar:    m => o => { m.play('roar', { ...o, gain: 1.0, rate: 0.62, rev: 0.45, pri: true }); m.play('roar', { ...o, gain: 0.6, rate: 0.48, delay: 0.05, rev: 0.45 }); m.thump(70, 26, 0.9, 0.45); m.duck(0.4, 0.8); },
      slash:   m => o => { m.play('whoosh', { ...o, gain: 0.6, rev: 0.1 }); m.play('metal', { ...o, gain: 0.10, rate: 2, hp: 2500, dur: 0.12 }); },
      lock:    m => o => m.play('lock', { ...o, gain: 0.95, rev: 0.15 }), unlock: m => o => m.play('unlock', { ...o, gain: 0.8, rev: 0.12 }), chest: m => o => m.play('chest', { ...o, gain: 0.75 }),
      level:   m => o => { m.play('level', { ...o, gain: 0.95, spread: 0, pri: true }); m.duck(0.45, 1); },
      zap:     m => o => m.play('zap', { ...o, gain: 0.7, spread: 0.08, rev: 0.08 }), freeze: m => o => m.play('freeze', { ...o, gain: 0.8 }),
      ping:    m => o => m.play('spark', { ...o, gain: 0.55, spread: 0.08, rev: 0.08 }), deny: m => o => m.play('deny', { ...o, gain: 0.6, spread: 0 }), aim: m => o => m.play('lockon', { ...o, gain: 0.55, spread: 0.02 }),
      hole:    m => o => m.play('hole', { ...o, gain: 0.9 }), nova: m => o => { m.play('nova', { ...o, gain: 0.95, pri: true }); m.duck(0.5, 0.5); },
      orb:     m => o => m.play('orb', { ...o, gain: 0.6, spread: 0.07, rev: 0.12 }), fuse: m => o => m.play('fuse', { ...o, gain: 0.65 }), spawn: m => o => m.play('spawn', { ...o, gain: 0.7 }),
      cannon:  m => o => { m.play('cannon', { ...o, gain: 1, spread: 0, pri: true }); m.duck(0.5, 3); }, beam: m => o => { m.play('beam', { ...o, gain: 1, spread: 0.02, pri: true }); m.duck(0.25, 1.4); },
      page:    m => o => m.play('page', { ...o, gain: 0.6 }),
      clink:   m => o => m.play('metal', { ...o, gain: 0.3, rate: 1.3, dur: 0.3, spread: 0.08 }), pad: m => o => { m.play('pad', { ...o, gain: 0.8 }); m.play('whoosh', { ...o, gain: 0.5, rate: 0.8 }); }, sizzle: m => o => m.play('hiss', { ...o, gain: 0.4, rate: 1.3, dur: 0.6, fade: 0.4 }),
      key:     m => o => { m.play('unlock', { ...o, gain: 0.7, spread: 0 }); m.play('level', { ...o, gain: 0.5, rate: 1.3, spread: 0, delay: 0.1 }); }, power: m => o => { m.play('nova', { ...o, gain: 0.9, rate: 0.8, pri: true }); m.play('roar', { ...o, gain: 0.35, rate: 1.1 }); m.duck(0.4, 0.8); },
      screech: m => o => { m.play('growl', { ...o, gain: 0.6, rate: 1.7, spread: 0.1, rev: 0.25 }); m.play('hiss', { ...o, gain: 0.2, rate: 1.6, dur: 0.4, fade: 0.3 }); }, squelch: m => o => { m.play('gore', { ...o, gain: 0.5, rate: 0.9, spread: 0.1 }); }, quake: m => o => { m.play('slam', { ...o, gain: 0.8, rate: 0.7, rev: 0.3 }); m.play('stone', { ...o, gain: 0.5, rate: 0.7, delay: 0.05 }); m.thump(80, 30, 0.4, 0.4); }
    };
    function fx(name, at = null) {
      const f = FX[name], m = f && has('spark') && mixNow(); if (!m) return false;
      f(m)({ pan: at ? at.pan : 0, dist: at ? at.dist * 0.6 : 0 }); return true;
    }
    // 이름으로 바로 내기 · 이어지는 소리(bed) · 엔진. 재생기가 없거나 소리가 꺼져 있으면 false/null
    const sample = (name, o) => { const m = has(name) && mixNow(); return m ? m.play(name, o) : false; };
    const bed = (slot, name, o) => { const m = mixNow(); return m && m.bed ? m.bed(slot, name, o) : false; };
    const rewind = name => { const m = mixNow(); if (m && m.rewind) m.rewind(name); };
    const engine = layers => { const m = mixNow(); return m && m.engine ? m.engine(layers) : null; };
    function output() { const ctx = ctxReady(); return ctx ? getMasterBus(ctx) : null; }

    return {
      playGunshot: gunshot, playDryFire: dryFire, playReloadStage: reloadStage, playAimSfx: aimSfx, playEquipSfx: equipSfx, playShellClink: shellClink,
      playFootstep: footstep, playDash: dash, playBulletTime: bulletTime, playImpact: impact, playGlassShatter: glassShatter, playHit: hit, playHelmetPop: helmetPop, playKillStreak: killStreak,
      playExplosion: explosion, playEnemyDie: enemyDie, playFx: fx, output, sample, bed, rewind, engine, playHeal: heal, playPurchase: purchase, playZoneHorn: zoneHorn, playZoneZap: zoneZap, playHeartbeat: heartbeat,
      playGrenadeBounce: grenadeBounce, playFlashbang: flashbang, playSmokeHiss: smokeHiss, playReconPulse: reconPulse, playC4Beep: c4Beep, playKnifeSlash: knifeSlash, playObjectiveClear: objectiveClear,
      playDeathFlatline: flatline, playVictoryFanfare: victory, playArmoryToggle: armoryToggle, playPauseClick: pauseClick, playDeployCue: deployCue,
      playBlastDoorOpen: blastDoor, playBossArrival: bossArrival, playMissionReset: missionReset, playRoundBanner: roundBanner
    };
  }

  window.ApexSoundFX = { createSoundEngine };
})();
