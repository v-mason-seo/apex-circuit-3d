/* =========================================================
   터치 조작 (휴대폰·태블릿에서 걸어 다니는 전투)
   - 왼쪽 화면: 누른 자리에 이동 스틱이 생긴다. 끝까지 밀면 달린다
   - 오른쪽 화면: 끌면 시점이 돈다. 발사·조준 버튼 위에서 끌어도 돈다
   - 버튼은 HUD 밖(#touch-pad)에 있다. HUD 안의 요소에는 배경을 없애는 규칙이 걸리기 때문이다
   지프 스테이지의 터치 조작은 ride-run.js 에 있다
   ========================================================= */
(() => {
  'use strict';
  const RUN = 0.96, DEAD = 0.14;
  const on = () => !document.body.classList.contains('is-desktop');
  const $ = id => document.getElementById(id);

  function wire(getSystem) {
    const pad = $('touch-pad'); if (!pad || !on()) return;
    const sys = () => { const s = getSystem(); return s && s.fps.active ? s : null; };
    const grab = (el, e) => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (err) {} };
    const release = (el, fn) => ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => el.addEventListener(n, fn));

    document.querySelectorAll('button').forEach(b => b.childNodes.forEach(n => { if (n.nodeType === 3 && /\[.+\]/.test(n.data)) n.data = n.data.replace(/\s*\[(클릭 \/ )?[A-Z]+\]/, ''); })); // 버튼 글자의 키 안내를 뺀다

    /* ---- 이동 스틱 ---- */
    const zone = $('tp-move'), base = $('tp-stick'), knob = $('tp-knob'); let mid = null, ox = 0, oy = 0;
    const drop = () => { mid = null; base.classList.remove('on', 'run'); base.style.left = base.style.top = base.style.bottom = knob.style.transform = ''; const s = getSystem(); if (s) s.setTouchMove(0, 0, false); };
    const steer = e => {
      const R = base.offsetWidth / 2, dx = e.clientX - ox, dy = e.clientY - oy, L = Math.hypot(dx, dy), k = L > R ? R / L : 1, m = L / R, run = m > RUN;
      knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`; base.classList.toggle('run', run);
      const s = sys(); if (s) s.setTouchMove(m < DEAD ? 0 : dx * k / R, m < DEAD ? 0 : -dy * k / R, run);
    };
    zone.addEventListener('pointerdown', e => {
      if (mid !== null) return; grab(zone, e); mid = e.pointerId; const r = base.offsetWidth / 2; // 화면 끝을 눌러도 스틱이 잘리지 않게 한다
      ox = Math.max(r + 6, e.clientX); oy = Math.min(innerHeight - r - 6, e.clientY); base.style.left = `${ox - r}px`; base.style.top = `${oy - r}px`; base.style.bottom = 'auto'; base.classList.add('on'); steer(e);
    });
    zone.addEventListener('pointermove', e => { if (e.pointerId === mid) steer(e); });
    release(zone, e => { if (e.pointerId === mid) drop(); });

    /* ---- 시점: 빈 곳, 발사, 조준 버튼에서 모두 끌 수 있다 ---- */
    const drag = (el, down, up) => {
      let id = null, x = 0, y = 0;
      el.addEventListener('pointerdown', e => { if (id !== null) return; grab(el, e); id = e.pointerId; x = e.clientX; y = e.clientY; el.classList.add('press'); if (down && sys()) down(sys()); });
      el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const s = sys(); if (s) s.addTouchLook(e.clientX - x, e.clientY - y); x = e.clientX; y = e.clientY; });
      release(el, e => { if (e.pointerId !== id) return; id = null; el.classList.remove('press'); const s = getSystem(); if (up && s) up(s); });
    };
    drag($('tp-look')); drag($('mfps-fire'), s => s.setTouchFire(true), s => s.setTouchFire(false)); drag($('mfps-ads'), s => s.toggleAds());

    /* ---- 누르는 순간 반응하는 버튼 ---- */
    const tap = (id, fn) => { const el = $(id); if (!el) return; el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); const s = sys(); if (!s) return; el.classList.add('press'); setTimeout(() => el.classList.remove('press'), 110); fn(s); }); };
    tap('mfps-jump', s => s.triggerJump());
    tap('mfps-dash', s => { const { touchMoveX: x, touchMoveZ: z } = s.fps; s.triggerDash({ up: z > 0.38, down: z < -0.38, right: x > 0.38, left: x < -0.38 }); });
    tap('mfps-reload', s => s.startReload());
    tap('mfps-frag', s => s.throwUtility('frag'));
    tap('mfps-ult', s => s.activateUlt());
    tap('mfps-recon', s => s.triggerReconPulse());
    tap('mfps-heal', s => s.useMedkit());
    tap('mfps-bt', s => s.toggleBulletTime());
    // 창을 여는 버튼은 손을 뗄 때 반응하고, 뒤따르는 click 은 막는다. 같은 손길이 새 창의 버튼까지 누르지 않고, 다른 손가락이 화면에 있어도 눌린다
    const lift = (id, fn) => { const el = $(id); if (el) el.addEventListener('touchend', e => { e.preventDefault(); const s = sys(); if (s) fn(s); }, { passive: false }); };
    lift('mfps-shop', s => s.toggleArmory('bag')); lift('mfps-pause', s => s.openPauseMenu()); lift('hud-minimap', s => { if (s.stage.active) s.toggleArmory('map'); });
    const strip = $('fps-weapon-strip'); // 총 이름을 누르면 바로 바꿔 든다
    if (strip) strip.addEventListener('pointerdown', e => { const b = e.target.closest('[data-slot]'), s = sys(); if (!b || !s) return; e.preventDefault(); e.stopPropagation(); if (b.dataset.slot === 'knife') s.toggleKnife(); else s.equipWeapon(+b.dataset.slot, false); });
  }

  /* 버튼에 남은 개수와 상태를 적는다 (fps-system.js 의 updateFPSHud 가 부른다) */
  const put = (id, n, off, live) => { const el = $(id); if (!el) return; const i = el.querySelector('i'), t = String(n); if (i && i.textContent !== t) i.textContent = t; el.classList.toggle('off', !!off); el.classList.toggle('live', !!live); };
  function sync(fps, mag) {
    if (!on()) return;
    put('mfps-frag', fps.utilities.frag || 0, !fps.utilities.frag); put('mfps-recon', fps.utilities.recon || 0, !fps.utilities.recon); put('mfps-heal', fps.medkits, !fps.medkits);
    put('mfps-dash', '◆'.repeat(Math.max(0, fps.dashCharges)) || '◇', fps.dashCharges <= 0); put('mfps-ads', '', false, fps.ads);
    put('mfps-reload', '', mag.off); $('mfps-reload').classList.toggle('low', mag.low);
    const bt = $('mfps-bt'); if (bt) { bt.style.setProperty('--p', Math.round(fps.btEnergy / fps.maxBtEnergy * 100)); bt.classList.toggle('off', fps.btEnergy < 12); bt.classList.toggle('live', fps.bulletTimeActive); }
  }
  window.ApexTouch = { on, wire, sync, key: k => (on() ? '' : k) };
})();
