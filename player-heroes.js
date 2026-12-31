/* =========================================================================
   PLAYER HEROES — 플레이어 캐릭터, 캐릭터 선택 화면, 궁극기
   - 능력치와 문구는 HEROES 에서만 바꾼다. 모델은 models/players/<id>.glb (tools/ink-enemy.py 로 만듦)
   - 궁극기 게이지는 처치·피해·시간으로 차고 [X] 로 쓴다. 1:1 결투에서는 공정하게 쓰지 않는다.
   - 3인칭 모델은 enemy-rig.js 의 GLB 리그를 그대로 쓴다. 모델을 못 받으면 기존 human-rig 로 돌아간다.
   ========================================================================= */
(() => {
  'use strict';
  const HEROES = {
    east: {
      id: 'east', region: '동양', name: '류운', go: '류운으로', title: '구름을 베는 검객', css: '#59c3e8', hex: 0x4cc9ff,
      desc: '강호를 떠도는 무림의 쌍검 고수. 바람처럼 사라졌다가 칼끝으로 나타난다.',
      ult: { name: '무영쌍검', icon: '⚔️', time: 3, desc: '3초간 투명해지고 무적이 되어, 양손의 검으로 주변 적을 벤다', dmg: 170, range: 5, cone: 0.2, cd: 0.2, speed: 1.35 },
      hands: { sleeve: 0xe9e6dc, glove: 0xd9a67c, trim: 0x1d3f63 }, weapon: { position: [0, 0, 0.03] }
    },
    west: {
      id: 'west', region: '서양', name: '브란트', go: '브란트로', title: '강철의 정복자', css: '#ff7a1a', hex: 0xff5a14,
      desc: '판금 갑옷을 두른 북방의 거인. 맞을수록 웃고, 웃을수록 세진다.',
      ult: { name: '거인의 분노', icon: '🔥', time: 5, desc: '5초간 체력과 공격력이 2배가 된다', hp: 2, dmgMul: 2 },
      hands: { sleeve: 0x8f98a6, glove: 0x6b4a30, trim: 0x565e6c }, weapon: { position: [0, 0.02, 0.12], scale: 1.1 }
    }
  };
  const IDS = Object.keys(HEROES);
  // 게이지 0~100. 피해로 얻는 양은 한 번에 cap 까지만 센다
  const GAUGE = { kill: 9, head: 4, perDamage: 0.02, cap: 6, perSec: 0.8 };
  const KEY = 'apex_hero';

  /* ------------------------------ 모델 ------------------------------ */
  const QUALITY = { lods: [0], distances: [], animEvery: [1], shadowDistance: 40 };
  const templates = {}; let loading = null;
  function load() {
    loading = loading || Promise.all(IDS.map(async id => {
      const def = { url: `models/players/${id}.glb`, height: id === 'west' ? 1.92 : 1.9, armIK: true, bones: { hips: 'Body' }, clips: { idle: 'Idle_Gun', hit: 'HitRecieve' }, weapon: HEROES[id].weapon };
      templates[id] = await window.ApexEnemyRig.loadTemplate(def, QUALITY);
    })).catch(e => { loading = null; throw e; });
    return loading;
  }
  function createRig(id) {
    if (!templates[id]) return null;
    const rig = window.ApexEnemyRig.createEnemy(templates[id], { role: 'assault' });
    rig.weaponSocket.children.slice().forEach(c => rig.weaponSocket.remove(c)); // 기본 총은 빼고, 들고 있는 총으로 바꿔 끼운다
    rig.root.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return rig;
  }

  /* ------------------------------- 검 ------------------------------- */
  // 원점 = 손잡이, 칼끝 = -Z. 1인칭과 3인칭이 같이 쓴다
  function createSword(ghost = false) {
    const g = new THREE.Group(), std = (color, metalness, roughness) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...(ghost ? { transparent: true, opacity: 0.62, emissive: 0x2a9ad8, emissiveIntensity: 0.55 } : null) });
    const add = (geo, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; g.add(m); return m; };
    const steel = std(0xdfe8f0, 0.5, 0.25), gold = std(0xd9a52b, 0.5, 0.4), red = std(0x8c1f24, 0, 0.8), H = Math.PI / 2;
    const s = new THREE.Shape(); [[-0.020, 0], [-0.017, 0.70], [0, 0.80], [0.017, 0.70], [0.020, 0]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    const blade = new THREE.ExtrudeGeometry(s, { depth: 0.003, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 }); blade.rotateX(-H); blade.rotateZ(H);
    add(blade, steel, 0, 0, -0.075);
    add(new THREE.BoxGeometry(0.03, 0.10, 0.025), gold, 0, 0, -0.07);
    add(new THREE.CylinderGeometry(0.014, 0.016, 0.17, 10), red, 0, 0, 0.02, H);
    add(new THREE.SphereGeometry(0.015, 10, 8), gold, 0, 0, 0.115);
    add(new THREE.CylinderGeometry(0.004, 0.012, 0.13, 6), red, 0, -0.07, 0.12);
    return g;
  }

  /* ----------------------------- 궁극기 ----------------------------- */
  /* ctx: { scene, camera, fps, vmSway, addHand(parent, side), rig(), slash(opts), sound(name), boom, ring, feed, callout, refresh, showWeapon(on) } */
  function createHeroSystem(ctx) {
    const { fps, scene, camera } = ctx, $ = id => document.getElementById(id);
    let hero = HEROES[IDS[0]]; try { hero = HEROES[localStorage.getItem(KEY)] || hero; } catch (e) {}
    Object.assign(fps, { ult: 0, ultT: 0, stealth: false, dual: false, dmgMul: 1, hpMul: 1, speedMul: 1 });
    let shown = '', slashT = 0, slashSide = 1, cd = 0;
    const SLASH = 0.24;

    // 1인칭 쌍검
    const vm = new THREE.Group(), swords = [1, -1].map(side => {
      const g = new THREE.Group(); g.add(createSword(true)); const hand = ctx.addHand(g, side);
      hand.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); Object.assign(o.material, { transparent: true, opacity: 0.4 }); if (o.material.emissive) { o.material.emissive.setHex(0x2a9ad8); o.material.emissiveIntensity = 0.35; } } });
      vm.add(g); return { g, side };
    });
    vm.visible = false; ctx.vmSway.add(vm);
    // 베는 자국
    const arcs = [], arcGeo = new THREE.RingGeometry(1.15, 1.75, 40, 1, 0.25, Math.PI - 0.5);
    { // 양 끝이 가늘어지는 초승달
      const p = arcGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), r = Math.hypot(x, y), a = Math.atan2(y, x), k = Math.sin(a), nr = 1.75 - (1.75 - r) * k * k; p.setXY(i, x / r * nr, y / r * nr); }
    }
    function arc(side) {
      const m = new THREE.Mesh(arcGeo, new THREE.MeshBasicMaterial({ color: 0x9fe6ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
      const f = camera.getWorldDirection(new THREE.Vector3()), o = fps.pos.clone(); o.y -= 0.3;
      m.position.copy(o).addScaledVector(f, 0.55); m.quaternion.copy(camera.quaternion); m.rotateX(-1.25); m.rotateY(side * 0.45);
      scene.add(m); arcs.push({ m, t: 0.17 });
    }
    const clearArcs = () => arcs.splice(0).forEach(a => { scene.remove(a.m); a.m.material.dispose(); });

    const canUse = () => fps.active && !fps.armoryOpen && !fps.paused && fps.hp > 0 && fps.deathCineTimer <= 0 && fps.victoryCineTimer <= 0;
    function gain(n) { if (fps.pvpDuelMode || fps.ultT > 0 || fps.hp <= 0) return; const was = fps.ult; fps.ult = Math.min(100, fps.ult + n); if (was < 100 && fps.ult >= 100) { ctx.sound('level'); ctx.feed(`★ ${hero.ult.name} 준비 완료! [X]`, 'head'); } }
    const onDamage = dmg => gain(Math.min(GAUGE.cap, dmg * GAUGE.perDamage));
    const onKill = head => gain(GAUGE.kill + (head ? GAUGE.head : 0));

    function activate() {
      if (!canUse() || fps.ultT > 0 || fps.pvpDuelMode) return false;
      if (fps.ult < 100) { ctx.sound('ping'); shown = ''; const el = $('hero-ult'); if (el) { el.classList.remove('deny'); void el.offsetWidth; el.classList.add('deny'); } return false; }
      const u = hero.ult, foot = fps.pos.clone(); foot.y -= fps.eyeHeight - 0.15;
      fps.ult = 0; fps.ultT = u.time; fps.fovKick = 12; fps.camShake = Math.min(0.3, fps.camShake + 0.12);
      if (hero.id === 'east') {
        fps.stealth = fps.dual = true; fps.speedMul = u.speed; cd = 0; slashT = 0;
        ctx.showWeapon(false); vm.visible = true; ctx.sound('nova'); ctx.sound('slash');
      } else {
        fps.dmgMul = u.dmgMul; fps.hpMul = u.hp; fps.maxHp *= u.hp; fps.hp *= u.hp; // 남은 비율은 그대로 두 배
        ctx.sound('roar'); ctx.boom(foot, 3, hero.hex);
      }
      ctx.ring(foot, hero.hex, 18); ctx.ring(foot, 0xffffff, 11);
      ghost(true); document.body.dataset.ult = hero.id; ctx.callout('ULTIMATE', u.name, u.desc, ''); ctx.refresh(); return true;
    }
    function end(silent = false) {
      if (fps.ultT <= 0 && !fps.dual && fps.hpMul === 1) return;
      fps.ultT = 0; ghost(false); delete document.body.dataset.ult;
      if (fps.dual) { fps.stealth = fps.dual = false; fps.speedMul = 1; vm.visible = false; ctx.showWeapon(true); }
      if (fps.hpMul !== 1) { const k = fps.hpMul; fps.hpMul = 1; fps.dmgMul = 1; fps.maxHp = Math.round(fps.maxHp / k); if (fps.hp > 0) fps.hp = Math.max(1, Math.min(fps.maxHp, fps.hp / k)); }
      if (!silent) { ctx.sound('unlock'); ctx.refresh(); }
    }
    function ghost(on) {
      const r = ctx.rig(); if (!r || !r.setGhost) return;
      if (hero.id === 'east') { r.setGhost(on ? 0.3 : 1); r.setDual(on ? [createSword(true), createSword(true)] : null); }
      r.flash(on ? hero.hex : 0, on ? (hero.id === 'east' ? 1.4 : 1.1) : 0); r.root.scale.setScalar(on && hero.id === 'west' ? 1.12 : 1);
    }
    // 방아쇠를 누르고 있으면 좌우 검이 번갈아 나간다
    function slash() {
      if (!fps.dual || cd > 0 || !canUse()) return;
      const u = hero.ult; cd = u.cd; slashT = SLASH; slashSide = -slashSide; arc(slashSide);
      ctx.slash({ dmg: u.dmg, range: u.range, cone: u.cone, name: u.name });
    }

    function update(rawDt) {
      for (let i = arcs.length - 1; i >= 0; i--) { const a = arcs[i]; a.t -= rawDt; a.m.material.opacity = Math.max(0, a.t / 0.17) * 0.85; a.m.scale.setScalar(1.75 - a.t * 3); if (a.t <= 0) { scene.remove(a.m); a.m.material.dispose(); arcs.splice(i, 1); } }
      if (fps.ultT > 0) {
        fps.ultT -= rawDt; if (cd > 0) cd -= rawDt; if (slashT > 0) slashT = Math.max(0, slashT - rawDt);
        if (fps.ultT <= 0 || fps.hp <= 0) end(fps.hp <= 0);
      } else if (fps.active) gain(GAUGE.perSec * rawDt);
      if (fps.dual) {
        fps.ads = false; ctx.showWeapon(false);
        const a = slashT > 0 ? 1 - slashT / SLASH : 0, sw = Math.sin(a * Math.PI);
        swords.forEach(({ g, side }) => { // vmSway 는 화면 오른쪽에 있으므로 왼손은 -0.44 만큼 옮긴다
          const on = side === slashSide && slashT > 0, k = on ? sw : 0, x = on ? Math.cos(a * Math.PI) * sw : 0;
          g.position.set((side > 0 ? 0.06 : -0.50) - side * k * 0.30 + side * x * 0.22, -0.03 + k * 0.10, -0.10 - k * 0.24);
          g.rotation.set(0.62 - k * 0.55, side * (0.34 + x * 1.15), side * (-0.25 + k * 1.05));
        });
        const r = ctx.rig(); if (r && r.setSlash) r.setSlash(a, slashSide);
      }
      hud();
    }
    function hud() {
      const el = $('hero-ult'); if (!el) return;
      const live = fps.ultT > 0, pct = live ? fps.ultT / hero.ult.time * 100 : fps.ult, key = `${hero.id}|${Math.round(pct * 2)}|${live}|${fps.pvpDuelMode}`;
      if (key === shown) return; shown = key;
      el.style.setProperty('--p', pct.toFixed(1)); el.style.setProperty('--hc', hero.css); el.style.display = fps.pvpDuelMode ? 'none' : '';
      el.classList.toggle('ready', !live && fps.ult >= 100); el.classList.toggle('live', live);
      $('hero-ult-icon').textContent = hero.ult.icon; $('hero-ult-name').textContent = hero.ult.name;
      $('hero-ult-val').textContent = live ? `${Math.max(0, fps.ultT).toFixed(1)}초` : fps.ult >= 100 ? '[X] 발동' : `${Math.floor(fps.ult)}%`;
      const mb = $('mfps-ult'); if (mb) { mb.classList.toggle('gold', !live && fps.ult >= 100); mb.style.setProperty('--p', pct.toFixed(1)); mb.style.setProperty('--hc', hero.css); mb.style.display = fps.pvpDuelMode ? 'none' : ''; }
    }
    function reset() { end(true); clearArcs(); fps.ult = 0; cd = slashT = 0; shown = ''; hud(); }
    function select(id) { if (!HEROES[id]) return false; end(true); hero = HEROES[id]; shown = ''; try { localStorage.setItem(KEY, id); } catch (e) {} return true; }
    return { get hero() { return hero; }, select, activate, end, reset, update, slash, onDamage, onKill, gain };
  }

  /* --------------------------- 캐릭터 선택 화면 --------------------------- */
  function backdrop() { // 대각선으로 나뉜 만화 배경: 왼쪽은 달밤의 산, 오른쪽은 노을 진 성
    const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d');
    const half = (clip, base, dot, body) => { g.save(); g.beginPath(); clip.forEach(([x, y]) => g.lineTo(x, y)); g.clip(); g.fillStyle = base; g.fillRect(0, 0, 2048, 1024); body(); g.fillStyle = dot; for (let y = 0; y < 34; y++) for (let x = 0; x < 88; x++) { const r = Math.max(0, y - 14) * 0.42; if (r) { g.beginPath(); g.arc(x * 24 + (y % 2) * 12, y * 31, r, 0, 7); g.fill(); } } g.restore(); };
    const ridge = (pts, fill) => { g.beginPath(); g.moveTo(pts[0][0], 1024); pts.forEach(([x, y]) => g.lineTo(x, y)); g.lineTo(pts[pts.length - 1][0], 1024); g.closePath(); g.fillStyle = fill; g.fill(); g.lineWidth = 8; g.strokeStyle = '#0d0b0a'; g.stroke(); };
    half([[0, 0], [1120, 0], [928, 1024], [0, 1024]], '#1f5f7c', 'rgba(9,24,38,.5)', () => {
      g.fillStyle = '#f3e6c8'; g.beginPath(); g.arc(560, 270, 170, 0, 7); g.fill(); g.lineWidth = 8; g.strokeStyle = '#0d0b0a'; g.stroke();
      ridge([[0, 560], [120, 380], [210, 470], [330, 250], [450, 520], [600, 400], [720, 560], [880, 330], [1010, 540], [1130, 430]], '#2f86a3');
      ridge([[0, 760], [160, 600], [300, 720], [470, 560], [640, 740], [820, 610], [1000, 760], [1130, 650]], '#174a63');
    });
    half([[1120, 0], [2048, 0], [2048, 1024], [928, 1024]], '#e0702a', 'rgba(70,16,6,.42)', () => {
      g.fillStyle = 'rgba(255,214,110,.42)'; for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; g.beginPath(); g.moveTo(1500, 420); g.arc(1500, 420, 1300, a, a + 0.17); g.fill(); }
      const wall = [[928, 700]]; let x = 940; [[90, 470], [60, 590], [110, 380], [70, 560], [130, 300], [70, 540], [120, 420], [60, 580], [100, 350], [70, 560], [120, 450], [150, 620]].forEach(([w, y]) => { for (let k = 0; k < 4; k++) { const cw = w / 4, up = k % 2 ? 26 : 0; wall.push([x, y + up], [x + cw, y + up]); x += cw; } }); wall.push([2060, 620]); ridge(wall, '#8f2f1a');
    });
    g.strokeStyle = '#0d0b0a'; g.lineWidth = 34; g.beginPath(); g.moveTo(1120, -20); g.lineTo(928, 1044); g.stroke(); g.strokeStyle = '#ffc815'; g.lineWidth = 12; g.stroke();
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
  }

  /* opts: { onConfirm(id), onBack(), gunMesh() } */
  function createSelectScreen(opts) {
    const $ = id => document.getElementById(id), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60), models = {}; let current = IDS[0], built = false;
    scene.background = new THREE.Color(0x0d0b0a);
    function build() {
      if (built) return; built = true;
      scene.add(new THREE.HemisphereLight(0xfff4e2, 0x4a4038, 0.75)); const key = new THREE.DirectionalLight(0xfff0d8, 1.25); key.position.set(1.5, 4, 5); scene.add(key);
      const back = new THREE.Mesh(new THREE.PlaneGeometry(15.4, 7.7), new THREE.MeshBasicMaterial({ map: backdrop() })); back.position.set(0, 1.5, -4); scene.add(back);
    }
    function addModels() {
      IDS.forEach((id, i) => {
        if (models[id] || !templates[id]) return;
        const rig = createRig(id), root = new THREE.Group(), base = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.82, 0.18, 9), new THREE.MeshStandardMaterial({ color: id === 'east' ? 0x5b7480 : 0x8a5a3c, roughness: 0.95 }));
        base.position.y = -0.09; root.add(rig.root, base); scene.add(root);
        if (id === 'east') rig.setDual([createSword(), createSword()]); else { const g = opts.gunMesh(); g.rotation.y = Math.PI; rig.weaponSocket.add(g); }
        models[id] = { rig, root, side: i ? 1 : -1, k: 0, mats: [] };
        rig.root.traverse(o => { if (o.isMesh && o.material.color) models[id].mats.push([o.material, o.material.color.clone()]); });
      });
      $('char-loading').style.display = IDS.every(id => models[id]) ? 'none' : '';
    }
    function pick(id) {
      if (!HEROES[id]) return; current = id;
      IDS.forEach(k => { const el = $(`char-card-${k}`); el.classList.toggle('active', k === id); el.setAttribute('aria-checked', String(k === id)); });
      $('btn-char-go').textContent = `${HEROES[id].go} 출전 [ENTER]`;
    }
    function open(id) {
      build(); addModels(); pick(id || current);
      if (!IDS.every(k => models[k])) { $('char-loading').textContent = '캐릭터를 불러오는 중...'; load().then(addModels).catch(e => { console.warn('[heroes]', e); $('char-loading').textContent = '캐릭터 모델을 받지 못했습니다. 기본 모델로 출전할 수 있습니다.'; }); }
    }
    let t = 0;
    function render(dt, postFX) {
      t += dt; const W = window.innerWidth, H = window.innerHeight, asp = W / H, narrow = asp < 1;
      if (camera.aspect !== asp) { camera.aspect = asp; camera.updateProjectionMatrix(); }
      camera.position.set(0, 1.35, narrow ? 9.4 : 6.4); camera.lookAt(0, narrow ? 0.45 : 0.82, 0);
      const spread = narrow ? 0.62 : Math.min(1.15, 0.62 * asp);
      IDS.forEach(id => {
        const m = models[id]; if (!m) return; const on = id === current; m.k += ((on ? 1 : 0) - m.k) * Math.min(1, dt * 8);
        m.root.position.set(m.side * spread, 0, -0.55 + m.k * 0.75); m.root.rotation.y = -m.side * 0.28 + Math.sin(t * 0.6) * 0.16 * m.k;
        m.mats.forEach(([mat, c]) => mat.color.copy(c).multiplyScalar(0.42 + 0.58 * m.k));
        m.rig.setPose('idle', { aim: false, speed: 0 });
        if (id === 'east') { const p = (t % 3.2) / 0.5; m.rig.setSlash(on && p < 2 ? p % 1 : 0, p < 1 ? 1 : -1); } // 고르면 가끔 검을 휘두른다
        m.rig.update(dt, camera, null);
      });
      postFX.render(scene, camera);
    }
    function key(code) {
      if (code === 'ArrowLeft' || code === 'KeyA' || code === 'Digit1') pick(IDS[0]);
      else if (code === 'ArrowRight' || code === 'KeyD' || code === 'Digit2') pick(IDS[1]);
      else if (code === 'Enter' || code === 'Space') { // Tab 으로 옮긴 포커스를 먼저 따른다
        const at = document.activeElement, card = IDS.find(id => at === $(`char-card-${id}`));
        if (at === $('btn-char-back')) opts.onBack(); else if (card && card !== current) pick(card); else opts.onConfirm(current);
      }
      else if (code === 'Escape') opts.onBack(); else return false;
      return true;
    }
    IDS.forEach((id, i) => {
      const h = HEROES[id], el = $(`char-card-${id}`); el.style.setProperty('--hc', h.css);
      el.innerHTML = `<span class="cc-region">${h.region} · [${i + 1}]</span><strong>${h.name}</strong><em>${h.title}</em><p>${h.desc}</p><div class="cc-ult"><b>${h.ult.icon} ${h.ult.name}</b><span>${h.ult.desc}</span></div>`;
      el.addEventListener('click', () => pick(id)); el.addEventListener('dblclick', () => opts.onConfirm(id));
    });
    $('btn-char-go').addEventListener('click', () => opts.onConfirm(current)); $('btn-char-back').addEventListener('click', () => opts.onBack());
    return { open, pick, render, key, get current() { return current; } };
  }

  window.ApexHeroes = { HEROES, load, createRig, createSword, createHeroSystem, createSelectScreen };
})();
