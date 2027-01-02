/* =========================================================================
   TRAIL RUN — 야외 스테이지의 진행 (맵은 trail-map.js, 공통 부분은 stage-run.js)
   - 문이 잠기지 않는다. 다음 구역에 가까워지면 적이 이미 그곳에 있고, 절반쯤 나아가거나 적이 줄면 앞쪽에서 증원이 온다.
   - 싸우지 않고 지나가도 된다. 대신 보급과 경험치가 없고, 남은 적이 쫓아온다. 멀리 뒤처진 적은 사라진다.
   - 가시덤불과 모래 폭풍이 막은 구역만은 모두 처치해야 길이 열린다.
   ========================================================================= */
(() => {
  'use strict';
  const AHEAD = 26, LOST = 62; // 구역을 깨우는 거리, 뒤처진 적이 사라지는 거리
  const WALL = { thorn: { name: '가시덤불', open: '가시덤불이 시들었다', say: '사막으로 가는 길이 열렸습니다' }, storm: { name: '모래 폭풍', open: '모래 폭풍이 걷혔다', say: '저 너머에 여제의 왕좌가 있습니다' } };

  function createTrailRun({ ctx, S, arena, stage, spawnFoes, spotsIn, reward, beginBoss }) {
    const { fps, worldBots } = ctx, at = () => -fps.pos.z, aliveIn = id => worldBots.reduce((n, b) => n + (b.alive && b.roomId === id ? 1 : 0), 0), fighting = r => r.kind === 'combat' || r.kind === 'elite';
    const gateOf = id => arena().getBarriers().find(b => b.roomId === id && !b.behind), blocked = s => arena().getBarriers().some(b => b.shut && !b.behind && b.s > at() && b.s < s);
    let dryTold = false;
    function reset() { dryTold = false; }
    function drop(vb) { // 화면에서 치운다
      vb.alive = false; vb.hp = 0; const sl = vb.boundSlot; vb.boundSlot = null; if (sl) { sl.vBot = null; sl.alive = false; sl.dying = false; sl.root.visible = false; }
    }
    // 플레이어보다 앞쪽 자리를 고른다
    function spotsAhead(rm, n, from, gap) { const min = Math.max(rm.s0 + 5, from), pool = rm.free.filter(f => -f.z > min && Math.hypot(f.x - fps.pos.x, f.z - fps.pos.z) > gap); return pool.length > n * 3 ? spotsIn({ ...rm, free: pool }, n, 0) : spotsIn(rm, n, gap); }
    function wake(rm, st) {
      st.state = 'fight'; S.fight = { rm, st, wave: 0, t: 1.2, met: false }; spawnFoes(rm, st.waves[0], false, spotsAhead(rm, st.waves[0].length, rm.s0 + (rm.s1 - rm.s0) * .25, 14), true);
    }
    function pass(F) { F.st.state = 'passed'; S.fight = null; ctx.feed(`${F.rm.name} 을(를) 그대로 지나쳤습니다. 남은 적이 쫓아옵니다`, ''); }
    function clear(F) {
      const { rm, st } = F, g = gateOf(rm.id); st.state = 'clear'; S.fight = null; for (let i = worldBots.length - 1; i >= 0; i--) if (!worldBots[i].alive) worldBots.splice(i, 1);
      if (g && g.shut) { const W = WALL[g.kind]; arena().lockRoom(rm.id, false); ctx.sound('unlock'); reward(rm, W.open, W.say); window.ApexStory.cue(g.kind === 'thorn' ? 'thorn' : 'storm'); } else { reward(rm, '구역 돌파', '계속 앞으로 나아가세요'); window.ApexStory.cue('clear'); }
    }
    function step(dt) {
      const s = at(), rooms = arena().getRooms(); if (S.boss) return;
      const next = rooms.find(r => fighting(r) && S.rooms[r.id].state === 'idle' && s > r.s0 - AHEAD && s < r.s1); if (next && !blocked(next.s0)) { if (S.fight) pass(S.fight); wake(next, S.rooms[next.id]); }
      const F = S.fight; if (F) {
        const left = aliveIn(F.rm.id), more = F.wave + 1 < F.st.waves.length, len = F.rm.s1 - F.rm.s0; F.t -= dt;
        F.st.killed = Math.max(0, F.st.waves.slice(0, F.wave + 1).reduce((n, w) => n + w.length, 0) - worldBots.reduce((n, b) => n + (b.alive && b.roomId === F.rm.id && !b.summoned ? 1 : 0), 0));
        if (!F.met && s > F.rm.s0 + 2) { F.met = true; const g = gateOf(F.rm.id); if (F.rm.kind === 'elite') { ctx.callout('⚠ 정예 출현', F.rm.name, `모두 처치해야 ${WALL[g.kind].name}이 걷힙니다`, 'warn'); window.ApexStory.cue('elite'); } else if (g) ctx.callout(`⚠ ${WALL[g.kind].name}`, F.rm.name, `적 ${F.st.total}명을 모두 처치하면 길이 열립니다`, 'warn'); }
        if (F.t <= 0) {
          if (more && (left <= 2 || s > F.rm.s0 + len * .55)) { F.wave++; F.t = 1.2; const w = F.st.waves[F.wave]; spawnFoes(F.rm, w, false, spotsAhead(F.rm, w.length, s + 6, 9)); ctx.feed('⚠ 앞쪽에 적 증원 출현!', 'head'); }
          else if (!more && left === 0) clear(F); else if (s > F.rm.s1 + 16 && !gateOf(F.rm.id)) pass(F);
        }
      }
      worldBots.forEach(b => { if (b.alive && -b.z < s - LOST && !(S.fight && S.fight.rm.id === b.roomId)) drop(b); }); // 지금 싸우는 구역의 적은 남겨 둔다. 지우면 싸우지 않고도 돌파한 것이 된다
      const boss = rooms[rooms.length - 1], p = fps.pos; if (p.x > boss.x0 + 2.4 && p.x < boss.x1 - 2.4 && p.z > boss.z0 + 2.4 && p.z < boss.z1 - 2.4) { S.fight = null; worldBots.forEach(b => { if (b.alive) drop(b); }); worldBots.length = 0; arena().lockRoom(boss.id, true); ctx.sound('lock'); beginBoss(boss); }
    }
    // 새 구역에 들어선 순간
    function enter(z) {
      if (!z || z.isHall || S.seen.has(z.id)) return; const K = S.rooms[z.id], rooms = arena().getRooms(); if (z.kind === 'boss' || gateOf(z.id) || !z.id) return;
      const say = z.kind === 'rest' ? '총기 상자와 회복 보급품이 있습니다' : K.total ? `적 ${K.total}명 · 앞으로 돌파하세요` : ''; ctx.callout(`구역 ${z.id + 1}/${rooms.length}`, z.name, say, z.kind === 'rest' ? 'clear' : '');
      if (!dryTold && z.id >= stage().map.dry[1]) { dryTold = true; window.ApexStory.cue('desert'); }
    }
    function objective() {
      const L = arena().getPlan(), boss = L.rooms[L.rooms.length - 1], s = at(), p = 100 * Math.min(1, Math.max(0, s / boss.s0)), F = S.fight, g = F && gateOf(F.rm.id);
      if (F && F.met) return [`${g ? `${WALL[g.kind].name}을 걷으려면 모두 처치` : '돌파하며 적 처치'} ${F.st.killed}/${F.st.total}`, g ? 100 * F.st.killed / F.st.total : p];
      return [`앞으로 나아가세요 · 왕좌까지 ${Math.max(0, Math.round(boss.s0 - s))}m`, p];
    }

    /* ---- 지도: 길의 실제 모양을 그린다 ---- */
    const JUNGLE = [58, 104, 52], DESERT = [190, 122, 62];
    function drawLand(g, X, Z, scale, full, lw) {
      const L = arena().getPlan(), rooms = L.rooms, far = Math.max(...rooms.concat(L.halls).filter(z => S.seen.has(z.id)).map(z => z.s1), 40), top = Math.min(L.end, far + (full ? 0 : 60)), step = 2, line = (f, a, b) => { for (let s = a; s <= b; s += step) g.lineTo(X(f(s)), Z(-s)); };
      for (let s = 0; s < top; s += 12) { const e = Math.min(top, s + 12.5), k = Math.max(0, Math.min(1, (s - L.dry[0]) / (L.dry[1] - L.dry[0]))); g.fillStyle = `rgb(${JUNGLE.map((c, i) => Math.round(c + (DESERT[i] - c) * k)).join(',')})`; g.beginPath(); line(L.leftAt, s, e); for (let q = e; q >= s; q -= step) g.lineTo(X(L.rightAt(q)), Z(-q)); g.closePath(); g.fill(); }
      rooms.forEach(r => { if (r.s0 < top) r.props.forEach(p => { if (p.pad) return; g.fillStyle = p.kind === 'acid' ? '#8cff24' : 'rgba(0,0,0,.34)'; g.fillRect(X(p.x0), Z(p.z0), Math.max(1.5, (p.x1 - p.x0) * scale), Math.max(1.5, (p.z1 - p.z0) * scale)); }); });
      g.strokeStyle = '#f3e6c8'; g.lineWidth = lw; [L.leftAt, L.rightAt].forEach(f => { g.beginPath(); line(f, 0, top); g.stroke(); });
      L.barriers.forEach(b => { if (!b.shut || b.s > top) return; g.strokeStyle = b.kind === 'storm' ? '#ffb04a' : '#ff3b1f'; g.lineWidth = lw * 1.8; g.beginPath(); g.moveTo(X(L.leftAt(b.s)), Z(-b.s)); g.lineTo(X(L.rightAt(b.s)), Z(-b.s)); g.stroke(); });
    }
    return { reset, step, enter, objective, drawLand };
  }
  window.ApexTrailRun = { createTrailRun };
})();
