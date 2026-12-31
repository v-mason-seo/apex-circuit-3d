/* =========================================================================
   RACE HUD — 레이싱의 화면 표시: 차 선택 카드, 순위·바퀴·시간, 작은 지도, 속도와 터보, 안내 문구, 터치 버튼
   모양은 race-ui.css 에 있다.
   ========================================================================= */
(() => {
  'use strict';
  const $ = id => document.getElementById(id), { TUNE } = window.ApexRaceCars, STATS = [['speed', '최고속도'], ['accel', '가속'], ['grip', '접지력'], ['weight', '무게']];
  const TIPS = { bus: '느리지만 가장 무겁다. 길을 막고 밀어붙이세요', truck: '묵직하고 커브에 강하다. 부딪혀도 밀리지 않습니다', mini: '가볍고 빠릿하다. 좁은 틈과 지름길에 어울립니다', police: '두루 뛰어나 처음 타기 좋습니다', sport: '가장 빠르지만 잘 미끄러진다. 커브 앞에서 줄이세요' };
  const HTML = `
    <section id="race-select"><h2>차를 고르세요</h2><p id="rs-rule"></p><div id="rs-cards"></div><div id="rs-foot"><p id="rs-tip"></p><button type="button" id="rs-go">출발 <kbd>ENTER</kbd></button></div></section>
    <div id="race-main">
      <div id="race-rank"><b id="rr-no">1</b><span>위</span><em id="rr-all"></em></div><ol id="race-list"></ol>
      <div id="race-clock"><em>남은 시간</em><b id="rc-left">0:00</b><p><span id="rc-lap"></span><span id="rc-now"></span></p></div>
      <canvas id="race-map" width="360" height="360"></canvas>
      <div id="race-speed"><b id="rs-kmh">0</b><span>km/h</span><div class="rt"><i id="race-turbo"></i></div><em>터보</em></div>
      <p id="race-warn"></p>
      <p id="race-help"><kbd>↑</kbd> 가속 <kbd>↓</kbd> 브레이크·후진 <kbd>←</kbd> <kbd>→</kbd> 조향 <kbd>SPACE</kbd> 드리프트 <kbd>SHIFT</kbd> 터보 <kbd>R</kbd> 복귀 <kbd>ESC</kbd> 일시정지</p>
      <div id="race-touch"><button type="button" data-in="left" aria-label="왼쪽">◀</button><button type="button" data-in="right" aria-label="오른쪽">▶</button><button type="button" data-in="brake">브레이크</button><button type="button" data-in="drift">드리프트</button><button type="button" data-in="turbo">터보</button><button type="button" id="race-back">복귀</button></div>
    </div>
    <button type="button" id="race-pause" aria-label="일시정지">Ⅱ</button><div id="race-call"><b></b><span></span></div>`;

  function createHud({ cars, held, onPick, onGo, onBack, onPause }) {
    const el = document.createElement('div'); el.id = 'race-hud'; el.innerHTML = HTML; document.body.appendChild(el); const text = (id, v) => { const n = $(id); if (n.textContent !== v) n.textContent = v; }, { clock } = window.ApexRaceRules; let base = null, toMap = null, listKey = '', callT = 0;
    $('rs-cards').innerHTML = cars.map((c, i) => `<button type="button" data-id="${c.id}" style="--gc:${c.css}"><strong><kbd>${i + 1}</kbd>${c.name}</strong>${STATS.map(([k, n]) => `<span class="st"><em>${n}</em><i><u style="width:${c[k] * 10}%"></u></i></span>`).join('')}</button>`).join('');
    $('rs-cards').addEventListener('click', e => { const b = e.target.closest('button'); if (b) onPick(b.dataset.id); }); $('rs-go').addEventListener('click', onGo); $('race-back').addEventListener('click', onBack); $('race-pause').addEventListener('click', onPause); el.querySelectorAll('button').forEach(b => { b.tabIndex = -1; });
    el.querySelectorAll('[data-in]').forEach(b => { const k = b.dataset.in; b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (err) {} held.add(k); b.classList.add('press'); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => b.addEventListener(n, () => { held.delete(k); b.classList.remove('press'); })); });

    // 작은 지도의 바탕. 출발할 때의 앞쪽이 위로 간다
    function map(T) {
      const c = base = document.createElement('canvas'); c.width = c.height = 360; const g = c.getContext('2d'), x0 = Math.min(...T.X), x1 = Math.max(...T.X), z0 = Math.min(...T.Z), z1 = Math.max(...T.Z), k = 312 / Math.max(x1 - x0, z1 - z0); toMap = (x, z) => [180 - (x - (x0 + x1) / 2) * k, 180 - (z - (z0 + z1) / 2) * k];
      const road = (w, css) => { g.lineWidth = w; g.strokeStyle = css; g.beginPath(); for (let i = 0; i < T.N; i++) g.lineTo(...toMap(T.X[i], T.Z[i])); g.closePath(); g.stroke(); }; g.lineJoin = g.lineCap = 'round';
      if (T.trail) { g.setLineDash([3, 11]); g.lineWidth = 7; g.strokeStyle = '#8fd8ff'; g.beginPath(); T.trail.pts.forEach(p => g.lineTo(...toMap(p.x, p.z))); g.stroke(); g.setLineDash([]); } road(22, '#0d0b0a'); road(13, '#fff');
      if (T.train) { const t = T.train, a = toMap(t.x - t.dx * 26, t.z - t.dz * 26), b = toMap(t.x + t.dx * 26, t.z + t.dz * 26); g.lineWidth = 6; g.strokeStyle = '#0d0b0a'; g.setLineDash([5, 6]); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); g.setLineDash([]); }
      const l = T.path(T.line, -9, {}), r = T.path(T.line, 9, {}); g.lineWidth = 8; g.strokeStyle = '#ff4b3a'; g.beginPath(); g.moveTo(...toMap(l.x, l.z)); g.lineTo(...toMap(r.x, r.z)); g.stroke();
    }
    function drawMap(actors, events) {
      const g = $('race-map').getContext('2d'); g.clearRect(0, 0, 360, 360); g.drawImage(base, 0, 0); const dot = (x, z, r, css) => { const [a, b] = toMap(x, z); g.beginPath(); g.arc(a, b, r, 0, 7); g.fillStyle = css; g.fill(); g.lineWidth = 4; g.strokeStyle = '#0d0b0a'; g.stroke(); };
      events.balls.forEach(b => b.y !== null && dot(b.x, b.z, 5, '#cfe4ff')); actors.forEach(a => !a.me && dot(a.car.x, a.car.z, 10, a.css)); const m = actors.find(a => a.me); if (m) dot(m.car.x, m.car.z, 14, m.css);
    }
    function call(t, s = '', tone = '') { const c = $('race-call'); c.firstElementChild.textContent = t; c.lastElementChild.textContent = s; c.className = ''; void c.offsetWidth; c.className = `on ${tone}`; clearTimeout(callT); callT = setTimeout(() => { c.className = ''; }, tone === 'count' ? 900 : 2400); }
    function update(race, me, S, cfg, actors, events) {
      const e = me.e, car = me.car, left = Math.max(0, cfg.limit - race.time), t = $('race-turbo'); text('rr-no', String(e.rank)); text('rr-all', `/ ${actors.length}`); $('race-rank').classList.toggle('ok', e.rank <= cfg.clear); text('rc-left', left < 20 ? left.toFixed(1) : clock(left).slice(0, -3)); $('race-clock').classList.toggle('low', left < 20); text('rc-lap', `${e.lap} / ${cfg.laps} 바퀴`); text('rc-now', e.n ? `이번 바퀴 ${clock(race.time - e.lapAt)}` : ''); text('rs-kmh', String(Math.round(Math.abs(car.vf) * 3.6)));
      t.style.width = `${(car.turbo * 100).toFixed(1)}%`; t.classList.toggle('on', car.boosting); t.classList.toggle('low', !car.boosting && car.turbo < TUNE.turbo.min);
      const list = race.order(), k = list.map(q => q.name + (q.done ? '!' : '')).join(); if (k !== listKey) { listKey = k; $('race-list').innerHTML = list.map(q => `<li class="${q.me ? 'me' : ''}${q.done ? ' done' : ''}"><i style="background:${q.css}"></i>${q.name}</li>`).join(''); }
      const T = events.train, ahead = T ? ((T.s - car.s) % 1e6) : 0; text('race-warn', S.phase !== 'race' ? '' : e.wrongT > 0.7 ? '반대 방향입니다' : e.missed ? (window.ApexTouch.on() ? '길을 건너뛰었습니다 · 복귀 버튼을 누르세요' : '길을 건너뛰었습니다 · R 키로 돌아가세요') : T && T.warn && ahead > 0 && ahead < 70 ? '기차가 지나갑니다!' : ''); drawMap(actors, events);
    }
    return {
      map, call, update, phase(v) { el.dataset.phase = v; if (v !== 'over') $('race-call').className = ''; },
      race() { listKey = ''; }, info(stage, cfg, best) { $('rs-rule').textContent = `${cfg.laps}바퀴 · 제한 시간 ${clock(cfg.limit).slice(0, -3)} · 상대 ${cfg.rivals.length}대 · ${cfg.clear}위 안에 들면 클리어${best ? ` · 최고 기록 ${clock(best)}` : ''}`; },
      pick(spec) { $('rs-tip').textContent = TIPS[spec.id] || ''; $('rs-cards').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.id === spec.id)); }
    };
  }
  window.ApexRaceHud = { createHud };
})();
