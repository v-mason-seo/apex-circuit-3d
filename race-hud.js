/* =========================================================================
   RACE HUD — 레이싱의 화면 표시: 차 선택 카드, 내구도·남은 거리·시간, 추격자의 내구도 막대, 작은 지도, 속도와 터보, 안내 문구, 터치 버튼
   모양은 race-ui.css 에 있다.
   ========================================================================= */
(() => {
  'use strict';
  const $ = id => document.getElementById(id), { TUNE } = window.ApexRaceCars, STATS = [['speed', '최고속도'], ['accel', '가속'], ['grip', '접지력'], ['weight', '무게'], ['hp', '내구도']];
  const TIPS = { bus: '느리지만 가장 튼튼하다. 추격자를 다리 밖으로 밀어 버리세요', truck: '묵직한 쇳덩이. 폐차도 그대로 밀고 지나갑니다', mini: '가볍고 잘 꺾인다. 총알은 피하고 꼬챙이로 반격하세요', police: '속도와 무게가 고르다. 처음 타기 좋습니다', sport: '가장 빠르지만 종잇장처럼 약하다. 잡히기 전에 달아나세요' };
  const HTML = `
    <section id="race-select"><h2>버려진 차를 고르세요</h2><p id="rs-rule"></p><div id="rs-cards"></div><div id="rs-foot"><p id="rs-tip"></p><button type="button" id="rs-go">출발 <kbd>ENTER</kbd></button></div></section>
    <div id="race-main">
      <div id="race-hurt"></div><div id="race-hp"><p><span>내구도</span><b id="rh-no">0</b></p><div class="rt"><u id="rh-lag"></u><i id="rh-bar"></i></div></div><ol id="race-list"></ol>
      <div id="race-clock"><em>남은 시간</em><b id="rc-left">0:00</b><p><span id="rc-lap"></span><span id="rc-now"></span></p></div>
      <canvas id="race-map" width="220" height="560"></canvas>
      <div id="race-speed"><b id="rs-kmh">0</b><span>km/h</span><div class="rt"><i id="race-turbo"></i></div><em>터보</em></div>
      <p id="race-warn"></p><div id="race-foes"></div><div id="race-behind"></div><div id="race-stab"><kbd>F</kbd><b>꼬챙이</b><i><u id="rb-wait"></u></i></div>
      <p id="race-help"><kbd>↑</kbd> 가속 <kbd>↓</kbd> 브레이크·후진 <kbd>←</kbd> <kbd>→</kbd> 조향 <kbd>SPACE</kbd> 드리프트 <kbd>SHIFT</kbd> 터보 <kbd>F</kbd> 꼬챙이 <kbd>R</kbd> 복귀 <kbd>C</kbd> 시점 <kbd>ESC</kbd> 일시정지</p>
      <div id="race-touch"><button type="button" data-in="left" aria-label="왼쪽">◀</button><button type="button" data-in="right" aria-label="오른쪽">▶</button><button type="button" data-in="brake">브레이크</button><button type="button" data-in="drift">드리프트</button><button type="button" data-in="turbo">터보</button><button type="button" id="race-back">복귀</button><button type="button" id="race-poke">꼬챙이</button></div>
    </div>
    <button type="button" id="race-pause" aria-label="일시정지">Ⅱ</button><div id="race-call"><b></b><span></span></div>`;

  function createHud({ cars, held, onPick, onGo, onBack, onPause, onStab }) {
    const el = document.createElement('div'); el.id = 'race-hud'; el.innerHTML = HTML; document.body.appendChild(el); const text = (id, v) => { const n = $(id); if (n.textContent !== v) n.textContent = v; }, { clock } = window.ApexRaceRules; let base = null, toMap = null, listKey = '', callT = 0, lag = 1;
    $('rs-cards').innerHTML = cars.map((c, i) => `<button type="button" data-id="${c.id}" style="--gc:${c.css}"><strong><kbd>${i + 1}</kbd>${c.name}</strong>${STATS.map(([k, n]) => `<span class="st"><em>${n}</em><i><u style="width:${k === 'hp' ? c.hp / 1.3 : c[k] * 10}%"></u></i></span>`).join('')}</button>`).join('');
    $('rs-cards').addEventListener('click', e => { const b = e.target.closest('button'); if (b) onPick(b.dataset.id); }); $('rs-go').addEventListener('click', onGo); $('race-back').addEventListener('click', onBack); $('race-poke').addEventListener('pointerdown', e => { e.preventDefault(); onStab(); }); $('race-pause').addEventListener('click', onPause); el.querySelectorAll('button').forEach(b => { b.tabIndex = -1; });
    el.querySelectorAll('[data-in]').forEach(b => { const k = b.dataset.in; b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (err) {} held.add(k); b.classList.add('press'); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => b.addEventListener(n, () => { held.delete(k); b.classList.remove('press'); })); });

    // 작은 지도의 바탕. 출발지가 아래, 철문이 위로 간다
    const MW = 220, MH = 560;
    function map(T) {
      const c = base = document.createElement('canvas'); c.width = MW; c.height = MH; const g = c.getContext('2d'), n = Math.round(T.finish / T.ds) + 1, X = T.X.slice(0, n), Z = T.Z.slice(0, n), x0 = Math.min(...X), x1 = Math.max(...X), z0 = Math.min(...Z), z1 = Math.max(...Z), k = Math.min((MW - 44) / (x1 - x0), (MH - 60) / (z1 - z0)); toMap = (x, z) => [MW / 2 - (x - (x0 + x1) / 2) * k, MH / 2 - (z - (z0 + z1) / 2) * k];
      const line = (a, b, w, css, step = T.ds) => { g.lineWidth = w; g.strokeStyle = css; g.beginPath(); for (let s = a; s <= b; s += step) { const p = T.path(s, 0, {}); g.lineTo(...toMap(p.x, p.z)); } g.stroke(); }; g.lineJoin = g.lineCap = 'round';
      if (T.trail) { g.setLineDash([3, 9]); g.lineWidth = 5; g.strokeStyle = '#ffd23f'; g.beginPath(); T.trail.pts.forEach(p => g.lineTo(...toMap(p.x, p.z))); g.stroke(); g.setLineDash([]); } line(0, T.finish, 16, '#0d0b0a'); line(0, T.finish, 9, '#f3e6c8'); T.passes.forEach(q => line(q.s0, q.s1, 9, '#e8912a')); T.bridges.forEach(q => line(q.s0, q.s1, 9, '#e0402c')); // 떨어질 수 있는 곳은 색이 다르다
      const [a, b] = toMap(T.path(T.finish, 0, {}).x, T.path(T.finish, 0, {}).z); g.lineWidth = 4; g.strokeStyle = '#0d0b0a'; g.fillStyle = '#ffc815'; g.beginPath(); g.rect(a - 15, b - 9, 30, 18); g.fill(); g.stroke();
    }
    function drawMap(actors) {
      const g = $('race-map').getContext('2d'); g.clearRect(0, 0, MW, MH); g.drawImage(base, 0, 0); const dot = (x, z, r, css) => { const [a, b] = toMap(x, z); g.beginPath(); g.arc(a, b, r, 0, 7); g.fillStyle = css; g.fill(); g.lineWidth = 3; g.strokeStyle = '#0d0b0a'; g.stroke(); };
      actors.forEach(a => !a.me && !a.gone && dot(a.car.x, a.car.z, 8, a.css)); const m = actors.find(a => a.me); if (m) dot(m.car.x, m.car.z, 11, m.css);
    }
    // 화면 밖 뒤에서 쫓아오는 차: 오는 쪽 아래 가장자리에 이름과 거리를 띄운다
    const tags = new Map();
    function behind(actors, me, show) {
      const c = me.car, f = Math.sin(c.h), q = Math.cos(c.h); show = show && !c.falling; let first = null, d0 = 45; const list = actors.filter(a => !a.me).map(a => { const dx = a.car.x - c.x, dz = a.car.z - c.z, back = -(dx * f + dz * q), on = show && !a.dead && !a.gone && !a.car.falling && back > 4 && back < 45 && a.sy < -0.92; if (on && back < d0) { d0 = back; first = a; } return { a, back, side: -dx * q + dz * f, on }; });
      list.forEach(({ a, back, side, on }) => { let t = tags.get(a.name); if (!t) { t = document.createElement('p'); $('race-behind').appendChild(t); tags.set(a.name, t); } t.hidden = !on; if (!on) return; t.style.left = `${50 + Math.max(-26, Math.min(26, side * 3.4))}%`; t.style.setProperty('--c', a.css); t.style.opacity = String(Math.min(1, 1.3 - back / 50)); t.className = a === first ? (back < 10 ? 'first near' : 'first') : ''; t.textContent = a === first ? `${a.name} ${Math.round(back)}m` : ''; }); // 이름은 가장 가까운 차만 보여 준다
    }
    // 화면 안의 추격자: 머리 위에 내구도 막대. 꼬챙이가 닿으면 막대가 노랗게 바뀐다
    const bars = new Map();
    function foeBars(actors, show) {
      actors.forEach(a => { if (a.me) return; let t = bars.get(a.name); if (!t) { t = document.createElement('p'); t.innerHTML = '<i></i>'; $('race-foes').appendChild(t); bars.set(a.name, t); } const on = show && !a.dead && !a.gone && !a.car.falling && Math.abs(a.sx) < 1 && Math.abs(a.sy) < 0.92; t.hidden = !on; if (!on) return; t.style.left = `${((a.sx + 1) * 50).toFixed(2)}%`; t.style.top = `${((1 - a.sy) * 50).toFixed(2)}%`; t.firstChild.style.width = `${a.hp / a.max * 100}%`; t.className = a.reach ? 'reach' : a.aim > 0 ? 'aim' : ''; });
    }
    function call(t, s = '', tone = '') { const c = $('race-call'); c.firstElementChild.textContent = t; c.lastElementChild.textContent = s; c.className = ''; void c.offsetWidth; c.className = `on ${tone}`; clearTimeout(callT); callT = setTimeout(() => { c.className = ''; }, tone === 'count' ? 900 : 2400); }
    function update(race, me, S, cfg, actors, events, fight) {
      const e = me.e, car = me.car, left = Math.max(0, cfg.limit - race.time), t = $('race-turbo'); const hp = me.hp / me.max; lag = hp > lag ? hp : lag + (hp - lag) * 0.06; text('rh-no', String(Math.ceil(me.hp))); $('rh-bar').style.width = `${hp * 100}%`; $('rh-lag').style.width = `${lag * 100}%`; $('race-hp').classList.toggle('low', hp < 0.35); $('race-hurt').style.opacity = (S.hurt || 0).toFixed(2); text('rc-left', left < 20 ? left.toFixed(1) : clock(left).slice(0, -3)); $('race-clock').classList.toggle('low', left < 20); const back = actors.reduce((v, a) => (!a.me && !a.dead && !a.gone && a.car.s < car.s ? Math.min(v, car.s - a.car.s) : v), 1e9); text('rc-lap', `철문까지 ${Math.max(0, Math.round(race.length - e.prog)).toLocaleString()}m`); text('rc-now', back < 120 ? `추격자 ${Math.round(back)}m 뒤` : ''); $('rc-now').classList.toggle('near', back < 15); text('rs-kmh', String(Math.round(Math.abs(car.vf) * 3.6)));
      t.style.width = `${(car.turbo * 100).toFixed(1)}%`; t.classList.toggle('on', car.boosting); t.classList.toggle('low', !car.boosting && car.turbo < TUNE.turbo.min);
      const list = actors.filter(a => !a.me), k = list.map(q => `${q.name}${Math.ceil(q.hp)}${q.dead || q.gone}`).join(); if (k !== listKey) { listKey = k; $('race-list').innerHTML = list.map(q => { const out = q.dead || q.gone; return `<li class="${out ? 'done' : ''}"><i style="background:${q.css}"></i>${q.name}<s><u style="width:${out ? 0 : q.hp / q.max * 100}%"></u></s></li>`; }).join(''); }
      const reach = actors.some(a => a.reach), ready = fight.spike.wait <= 0; $('race-stab').className = `${reach ? 'reach' : ''}${ready ? ' ready' : ''}`; $('race-poke').classList.toggle('reach', reach && ready); $('rb-wait').style.width = `${100 - fight.spike.wait / window.ApexRaceCombat.SPIKE.wait * 100}%`; foeBars(actors, S.phase === 'race');
      const T = events.train, ahead = T ? T.s - car.s : 0, J = race.jump, far = J ? J - car.s : 0, touch = window.ApexTouch.on(); text('race-warn', S.phase !== 'race' || car.falling ? '' : e.wrongT > 0.7 ? '반대 방향입니다' : e.missed ? (touch ? '길을 건너뛰었습니다 · 복귀 버튼을 누르세요' : '길을 건너뛰었습니다 · R 키로 돌아가세요') : T && T.warn && ahead > 0 && ahead < 70 ? '열차가 지나갑니다!' : far > 0 && far < 110 ? '다리가 끊겼습니다! 속도를 늦추지 마세요' : ''); drawMap(actors); behind(actors, me, S.phase === 'race');
    }
    return {
      map, call, update, phase(v) { el.dataset.phase = v; if (v !== 'over') $('race-call').className = ''; },
      race() { listKey = ''; lag = 1; }, info(stage, cfg, best) { $('rs-rule').textContent = `철문까지 한 번에 · 제한 시간 ${clock(cfg.limit).slice(0, -3)} · 무장 추격자 ${cfg.rivals.length}대 · 내구도가 바닥나면 끝입니다${best ? ` · 최고 기록 ${clock(best)}` : ''}`; },
      pick(spec) { $('rs-tip').textContent = TIPS[spec.id] || ''; $('rs-cards').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.id === spec.id)); }
    };
  }
  window.ApexRaceHud = { createHud };
})();
