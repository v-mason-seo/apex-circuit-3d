/* =========================================================================
   STORY — 이야기 재생기: 컷신, 이름 카드, 플레이 중 무전
   - 대본은 stages/story.js, 3D 장면은 story-scenes.js, 모양은 story-ui.css
   - 컷신이 도는 동안(playing) game.js 는 게임을 멈추고 frame() 만 부른다. 키와 마우스 입력도 여기서 먼저 가로챈다.
   - 클릭·SPACE·ENTER: 다음 대사, ESC·건너뛰기 버튼: 컷신 끝내기
   ========================================================================= */
(() => {
  'use strict';
  const DATA = window.ApexStoryData, $ = id => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const TYPE = 30, HOLD = 1.3, READ = 0.055, CARD_AT = 0.55, CARD_T = 2.3, GUARD = 0.45; // 글자 속도(초당), 다 나온 뒤 머무는 시간, 글자당 더하는 시간, 이름 카드가 뜨는 때와 길이, 시작 직후 클릭을 무시하는 시간

  // 무전과 대사 옆에 뜨는 얼굴. 굵은 잉크선 그림
  const face = (bg, inner) => `<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="${bg}"/><g stroke="#0d0b0a" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round">${inner}</g></svg>`;
  const eyes = (y, l, r, c = '#0d0b0a') => `<g class="eyes" fill="${c}" stroke="none"><ellipse cx="${l}" cy="${y}" rx="3.4" ry="4.6"/><ellipse cx="${r}" cy="${y}" rx="3.4" ry="4.6"/></g>`;
  const mouth = (y, w = 7, x = 50) => `<ellipse class="mouth" cx="${x}" cy="${y}" rx="${w}" ry="4" fill="#7a1d1d"/>`;
  const FACES = {
    doha: face('#2f5b3a', '<path d="M14 104q4-22 24-24h24q20 2 24 24z" fill="#f4f1e6"/><path d="M42 74h16v12l-8 7-8-7z" fill="#c98d62"/><path d="M27 44q0-26 23-26t23 26q0 34-23 36-23-2-23-36z" fill="#e8b286"/><path d="M22 46q-6-34 28-36 36 0 28 36l-6-12-8 4-4-10-10 9-9-9-6 11-8-5z" fill="#6b3a22"/><path d="M26 27q24-12 48 0l-1 10q-23-9-46 0z" fill="#3a3d44"/><circle cx="39" cy="28" r="9" fill="#ffc815"/><circle cx="61" cy="28" r="9" fill="#ffc815"/><path d="M34 27l6-5M56 27l6-5" stroke="#fff"/><path d="M34 45l9 2M66 45l-9 2" fill="none"/><path d="M22 48v10M22 58q2 14 18 14" fill="none"/><rect x="17" y="44" width="10" height="17" rx="4" fill="#ff7a1a"/>' + eyes(53, 40, 60) + mouth(69)),
    east: face('#1f5573', '<path d="M8 104q4-24 28-26h28q24 2 28 26z" fill="#ece8dc"/><path d="M36 78l14 18 14-18-6-4H42z" fill="#1d3f63"/><path d="M29 44q0-24 21-24t21 24q-1 26-21 36-20-10-21-36z" fill="#d9a67c"/><circle cx="50" cy="10" r="9" fill="#17191f"/><path d="M26 52q-6-38 24-38t24 38q-4-18-12-22-12 6-22 0-10 6-14 22z" fill="#17191f"/><path d="M25 32q25 8 50 0v7q-25 8-50 0z" fill="#59c3e8"/><path d="M33 46l11 4M67 46l-11 4" fill="none"/><path d="M74 34l16 12-14-3z" fill="#59c3e8"/>' + eyes(54, 40, 60) + mouth(68, 5)),
    west: face('#8a3f16', '<path d="M2 104q4-28 30-28h36q26 0 30 28z" fill="#8f98a6"/><circle cx="14" cy="88" r="13" fill="#b6bfcc"/><circle cx="86" cy="88" r="13" fill="#b6bfcc"/><path d="M27 42q0-24 23-24t23 24v18q-4 20-23 20T27 60z" fill="#e6ac84"/><path d="M27 56q5 6 12 5 11-5 22 0 7 1 12-5 3 34-23 38-26-4-23-38z" fill="#c4622a"/><path d="M24 34q0-24 26-26 26 2 26 26-26-9-52 0z" fill="#b6bfcc"/><path d="M47 8h6v22h-6z" fill="#ffc815"/><path d="M32 40l12 3M68 40l-12 3" stroke="#8a3f16" stroke-width="5" fill="none"/>' + eyes(49, 39, 61) + mouth(70, 8)),
    jaw: face('#7a2c1c', '<path d="M6 104q4-28 28-28h32q24 0 28 28z" fill="#3a302c"/><path d="M10 96l-6-16 14 6zM90 96l6-16-14 6z" fill="#b8b0a4"/><path d="M26 46q-2-32 24-32t24 32q2 30-24 34-26-4-24-34z" fill="#c98a62"/><path d="M44 14l3-12 3 10 3-12 3 12 4-8 1 12z" fill="#c02a1e"/><path d="M24 40h52v7H24z" fill="#2a2422"/><circle cx="38" cy="44" r="9" fill="#ffb04a"/><circle cx="62" cy="44" r="9" fill="#ffb04a"/><circle cx="38" cy="44" r="3"/><circle cx="62" cy="44" r="3"/><path d="M24 58h52l-5 20q-21 12-42 0z" fill="#8d8f94"/><path d="M28 64l5 7 5-7 6 7 6-7 6 7 6-7 5 7 5-7" fill="none" stroke="#1a1614" stroke-width="3"/><circle cx="28" cy="61" r="2"/><circle cx="72" cy="61" r="2"/>')
  };

  let env = null, stage3d = null, el = null, P = null, last = 0;
  const heroId = () => env.heroId(), palId = () => Object.keys(window.ApexHeroes.HEROES).find(k => k !== heroId());
  const who = w => (w === 'me' ? heroId() : w === 'pal' ? palId() : w), words = (w, t) => (typeof t === 'string' ? t : t[who(w)]);
  const allowed = () => env && env.enabled();

  function build() {
    if (el) return; el = document.createElement('div'); el.id = 'story';
    el.innerHTML = `<i class="st-bar top"></i><i class="st-bar bot"></i><div id="st-title"><small></small><b></b></div>
      <div id="st-card"><i class="splat"></i><div><b></b><em></em><span></span></div></div>
      <div id="st-narr"></div><div id="st-say"><div class="st-face"></div><div class="st-box"><strong></strong><p></p></div></div>
      <button type="button" id="st-skip">건너뛰기 <kbd>ESC</kbd></button><button type="button" id="st-next"></button><p id="st-hint">클릭하면 다음 대사</p><i id="st-cover"></i><p id="st-live" aria-live="polite"></p>`;
    document.body.appendChild(el);
  }

  /* ------------------------------ 컷신 ------------------------------ */
  function play(shots, { chapter = null, button = '계속', done, card = false }) {
    build(); if (P) finish(); radioReset();
    stage3d = stage3d || window.ApexStoryScenes.createStage(env);
    P = { shots, done, button, card, i: -1, line: -1, t: 0, all: 0, typed: 0, text: '', cardOn: null, ready: false, chapterT: chapter ? 1.9 : 0, fx: env.save() };
    document.body.classList.add('story-on'); el.className = card ? 'on cut' : 'on'; $('st-next').classList.remove('on'); $('st-cover').classList.toggle('on', !card);
    if (chapter) { $('st-title').children[0].textContent = chapter.chapter; $('st-title').children[1].textContent = chapter.title; $('st-title').className = 'on'; } else $('st-title').className = '';
    if (!card && document.pointerLockElement) document.exitPointerLock();
    last = performance.now(); nextShot(); P.ready = true;
  }
  function nextShot() {
    P.i++; P.line = -1; P.t = 0; clearText(); const s = P.shots[P.i]; if (!s) { finish(); return; }
    stage3d.show(s.scene, s.view, { me: heroId(), pal: palId() }); P.cardOn = s.card ? 'wait' : null; $('st-card').className = '';
  }
  function clearText() { $('st-narr').className = ''; $('st-say').className = ''; P.text = ''; P.typed = 0; P.hold = 0; }
  function nextLine() {
    const s = P.shots[P.i], lines = s.lines || []; P.line++; if (P.line >= lines.length) { nextShot(); return; }
    clearText(); const [w, t] = lines[P.line]; P.text = words(w, t); P.who = who(w); P.talk = 0; $('st-live').textContent = P.text;
    if (w === 'narr') { P.out = $('st-narr'); P.out.textContent = ''; P.out.className = 'on'; return; }
    const c = DATA.cast[P.who], box = $('st-say'); box.style.setProperty('--sc', c.css); box.querySelector('.st-face').innerHTML = FACES[P.who]; box.querySelector('strong').textContent = c.name; P.out = box.querySelector('p'); P.out.textContent = ''; void box.offsetWidth; box.className = 'on talk';
  }
  const lastLine = () => P.i === P.shots.length - 1 && P.line === (P.shots[P.i].lines || []).length - 1;
  function advance() {
    if (!P || P.all < GUARD) return; if (P.card) { finish(); return; } if (P.chapterT > 0) { P.chapterT = Math.min(P.chapterT, 0.01); return; }
    if (P.cardOn === 'wait') { P.t = Math.max(P.t, CARD_AT); return; } if (P.cardOn === 'on') { P.t = Math.max(P.t, CARD_AT + CARD_T); return; }
    if (P.text && P.typed < P.text.length) { P.typed = P.text.length; return; } if (lastLine()) finish(); else nextLine();
  }
  function finish() {
    if (!P) return; const p = P; P = null; stage3d.hide(); p.fx();
    try { if (p.done) p.done(); } finally { document.body.classList.remove('story-on'); el.className = p.card ? '' : 'bye'; setTimeout(() => { if (!P) el.className = ''; }, 420); env.resume(); }
  }
  // 이름 카드: 화면이 느려지며 멈추고 이름이 박힌다
  function showCard(id) {
    const key = who(id), c = DATA.cards[key], n = $('st-card'); n.style.setProperty('--cc', c.css); const [b, em, sp] = n.querySelectorAll('b, em, span'); b.textContent = c.name; em.textContent = c.sub; sp.textContent = c.note; void n.offsetWidth; n.className = 'on'; env.sound('slash'); env.sound('boom', 20);
  }
  function frame(now) {
    if (!P) return; const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now; P.all += dt; let slow = 1; if (env.music) env.music();
    if (P.chapterT > 0) { P.chapterT -= dt; if (P.chapterT <= 0) { $('st-title').className = ''; $('st-cover').classList.remove('on'); env.sound('nova'); } stage3d.render(0); return; }
    P.t += dt; if (!P.card && P.all > 0.05) $('st-cover').classList.remove('on');
    if (P.cardOn === 'wait' && P.t >= CARD_AT) { P.cardOn = 'on'; showCard(P.shots[P.i].card); }
    if (P.cardOn === 'on') { slow = 0.04; if (P.t >= CARD_AT + CARD_T) { P.cardOn = null; $('st-card').className = ''; if (P.card) { finish(); return; } } }
    else if (!P.cardOn) {
      if (P.line < 0) { if (P.t > 0.45) nextLine(); }
      else if (P.typed < P.text.length) {
        const a = Math.floor(P.typed); P.typed = Math.min(P.text.length, P.typed + dt * TYPE); const b = Math.floor(P.typed); if (b !== a && b % 2 === 0 && P.who !== 'narr') env.blip(DATA.cast[P.who].voice);
      } else { P.hold += dt; $('st-say').classList.remove('talk'); if (lastLine()) { if (!$('st-next').classList.contains('on')) { $('st-next').textContent = P.button; $('st-next').classList.add('on'); } } else if (P.hold > HOLD + P.text.length * READ) nextLine(); }
      if (!P) return; if (P.out && P.text) { const s = P.text.slice(0, Math.floor(P.typed)); if (P.out.textContent !== s) P.out.textContent = s; }
    }
    stage3d.render(dt * slow, P.who && P.text && P.typed < P.text.length ? P.who : null);
  }

  /* 게임보다 먼저 입력을 받는다. 떼는 동작(keyup, mouseup)은 막지 않아야 누른 채로 남지 않는다 */
  const stop = e => { if (!P) return false; e.stopImmediatePropagation(); return true; };
  window.addEventListener('keydown', e => { if (!stop(e)) return; if (e.ctrlKey || e.metaKey || e.altKey || /^F\d/.test(e.code)) return; if (e.code === 'Tab') return; e.preventDefault(); if (e.repeat) return; if (e.code === 'Escape') { if (P.all > GUARD) finish(); } else if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') { if (document.activeElement === $('st-skip')) finish(); else advance(); } }, true);
  ['mousedown', 'pointerdown', 'touchstart', 'mousemove', 'contextmenu'].forEach(n => window.addEventListener(n, e => { if (stop(e) && n === 'contextmenu') e.preventDefault(); if (P && P.card && n === 'mousedown') advance(); }, { capture: true, passive: false }));
  window.addEventListener('wheel', stop, { capture: true, passive: true });
  window.addEventListener('click', e => { if (!stop(e) || P.card) return; if (e.target.closest && e.target.closest('#st-skip')) finish(); else advance(); }, true);

  /* ------------------------------ 무전 ------------------------------ */
  let radio = null, said = new Set(), queue = [], busy = 0;
  function radioReset() { queue = []; clearTimeout(busy); busy = 0; if (radio) radio.className = ''; }
  function hush() { said = new Set(); radioReset(); }
  function cue(name) {
    const st = window.ApexStages.current(), S = DATA.stages[st.no], line = S && S.radio && S.radio[name]; if (!line || !allowed() || said.has(name)) return; said.add(name); queue.push(line); if (!busy) speak();
  }
  function speak() {
    const q = queue.shift(); busy = 0; if (!q) return; const id = who(q[0]), c = DATA.cast[id], t = words(q[0], q[1]);
    if (!radio) { radio = document.createElement('div'); radio.id = 'story-radio'; radio.innerHTML = '<div class="st-face"></div><div class="st-box"><strong></strong><p></p></div>'; document.body.appendChild(radio); }
    radio.style.setProperty('--sc', c.css); radio.querySelector('.st-face').innerHTML = FACES[id]; radio.querySelector('strong').textContent = c.name; radio.querySelector('p').textContent = t; void radio.offsetWidth; radio.className = 'on talk'; [0, 90, 180, 270].forEach((ms, i) => setTimeout(() => env.blip(c.voice * (1 + (i % 2) * 0.12)), ms));
    busy = setTimeout(() => { radio.className = ''; busy = setTimeout(speak, 400); }, 2200 + t.length * 75);
  }

  /* ------------------------------ 게임에서 부르는 것 ------------------------------ */
  const story = no => DATA.stages[no];
  window.ApexStory = {
    setup(e) { env = e; }, FACES,
    get playing() { return !!P; }, get state() { return P; }, frame, cue, hush, advance, skip: finish,
    // 출격 전 이야기. 이야기가 없으면 바로 done
    intro(no, done) { const s = story(no); if (!s || !allowed()) { done(); return; } play(s.intro, { chapter: s, button: '출격!', done }); },
    outro(no, done) { const s = story(no); if (!s || !allowed()) { done(); return; } play(s.outro, { button: '계속', done }); },
    boss(no) { const s = story(no); if (s && s.boss && allowed()) play([{ ...s.boss }], { card: true }); }
  };
})();
