/* =========================================================================
   STAGE ITEMS — 방에 놓인 열쇠·강화 아이템, 잠긴 색 문, 용암·산성 못의 피해 (스테이지 4)
   - 자리는 dungeon-map.js 의 배치(rooms[].items, rooms[].key)에 있다. 그런 자리가 없는 스테이지에서는 아무 일도 하지 않는다.
   - 열쇠를 집으면 onKey 를 불러 stage-run.js 가 매복 전투를 연다. 열쇠를 가진 채 같은 색 문에 다가가면 문이 열린다.
   ========================================================================= */
(() => {
  'use strict';
  // 강화 아이템: 겉모양이 서로 달라 멀리서도 무엇인지 알 수 있다
  const KINDS = {
    quad:  { name: '쿼드 피해', text: '12초 동안 피해 4배', css: '#3a8aff', hex: 0x3a8aff },
    haste: { name: '질주', text: '12초 동안 이동 속도 +40%', css: '#ffd21a', hex: 0xffd21a },
    mega:  { name: '메가 체력', text: '최대 체력을 넘겨 +100', css: '#ff3a4a', hex: 0xff3a4a },
    armor: { name: '붉은 방탄복', text: '방어구 100', css: '#3adf7a', hex: 0x3adf7a }
  };
  const HURT = { lava: [9, '용암'], acid: [6, '산성 못'] };

  function createStageItems(ctx) {
    const { scene, fps } = ctx, KEYS = window.ApexDungeon.KEYS, list = [], S = { keys: new Set(), hint: new Set(), haste: 0, burn: 0, tell: 0 };
    let G = null, now = 0;
    function kit() {
      if (G) return G; const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), mats = {}, glow = hex => mats[hex] || (mats[hex] = new THREE.MeshBasicMaterial({ color: hex })), ink = new THREE.MeshStandardMaterial({ color: 0x1c1a20, roughness: 0.6 });
      const halo = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      return (G = { glow, ink, halo, bar: box(0.16, 0.62, 0.12), tooth: box(0.24, 0.12, 0.12), ring: new THREE.TorusGeometry(0.24, 0.075, 8, 20), gem: new THREE.OctahedronGeometry(0.15), ball: new THREE.IcosahedronGeometry(0.34, 1), cross1: box(0.22, 0.72, 0.22), cross2: box(0.72, 0.22, 0.22), shell: new THREE.SphereGeometry(0.58, 14, 10), chest: box(0.7, 0.62, 0.34), pad: box(0.22, 0.26, 0.44), bolt: new THREE.ConeGeometry(0.2, 0.62, 4), orbit: new THREE.TorusGeometry(0.52, 0.045, 6, 26), beam: new THREE.CylinderGeometry(0.5, 0.62, 5, 14, 1, true), base: new THREE.CylinderGeometry(0.85, 1.05, 0.5, 8), disc: new THREE.CylinderGeometry(0.7, 0.7, 0.06, 20) });
    }
    function model(kind) { // key:색 또는 강화 아이템
      const g = new THREE.Group(), K = kit(), put = (geo, mat, x = 0, y = 0, z = 0, rx = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); g.add(m); return m; };
      if (KEYS[kind]) { const m = K.glow(KEYS[kind].hex); put(K.ring, m, 0, 0.34); put(K.gem, K.glow(0xffffff), 0, 0.34); put(K.bar, m, 0, -0.18); put(K.tooth, m, 0.16, -0.26); put(K.tooth, m, 0.16, -0.44); g.scale.setScalar(1.25); return g; }
      const m = K.glow(KINDS[kind].hex);
      if (kind === 'quad') { put(K.ball, m); [0, 1, 2, 3].forEach(i => put(K.bolt, K.glow(0xcfe6ff), Math.sin(i * 1.571) * 0.42, Math.cos(i * 1.571) * 0.42, 0, 0, -i * 1.571)); put(K.orbit, K.ink, 0, 0, 0, Math.PI / 2); }
      else if (kind === 'haste') { [-0.24, 0.06, 0.36].forEach((y, i) => { put(K.bolt, i % 2 ? K.ink : m, 0, y, 0); }); put(K.orbit, m, 0, -0.1, 0, Math.PI / 2); put(K.orbit, K.ink, 0, 0.15, 0, Math.PI / 2).scale.setScalar(0.8); }
      else if (kind === 'mega') { put(K.cross1, m); put(K.cross2, m); put(K.shell, K.halo); }
      else { put(K.chest, m); put(K.pad, K.ink, -0.42, 0.24); put(K.pad, K.ink, 0.42, 0.24); put(K.gem, K.glow(0xffffff), 0, 0.05, 0.2); put(K.tooth, K.ink, 0, -0.2, 0.18); }
      return g;
    }
    function place(kind, x, y, z, room, key = false) {
      const K = kit(), g = new THREE.Group(), m = model(kind), hex = key ? KEYS[kind].hex : KINDS[kind].hex, h = key ? 1.55 : 1.05; m.position.y = h; g.add(m); g.position.set(x, y, z);
      if (key) { const b = new THREE.Mesh(K.base, K.ink); b.position.y = 0.25; g.add(b); const d = new THREE.Mesh(K.disc, K.glow(hex)); d.position.y = 0.52; g.add(d); }
      if (y < 3) { const mat = K.halo.clone(); mat.color.setHex(hex); const b = new THREE.Mesh(K.beam, mat); b.position.y = 2.6; g.add(b); g.userData.mat = mat; }
      scene.add(g); list.push({ kind, key, g, m, h, x, y, z, room });
    }
    const wipe = it => { scene.remove(it.g); if (it.g.userData.mat) it.g.userData.mat.dispose(); };
    function clear() { list.splice(0).forEach(wipe); S.keys.clear(); S.hint.clear(); S.haste = S.burn = S.tell = 0; fps.haste = 0; }
    function reset(rooms) { clear(); rooms.forEach(rm => { (rm.items || []).forEach(q => place(q.kind, q.x, q.y, q.z, rm)); if (rm.key) place(rm.key, rm.cx, 0, rm.cz, rm, true); }); }

    function take(it) {
      if (it.key) { const K = KEYS[it.kind]; S.keys.add(it.kind); S.hint.delete(it.kind); ctx.sound('key'); ctx.ring(new THREE.Vector3(it.x, 0.3, it.z), K.hex, 20); ctx.feed(`🗝 ${K.name} 획득`, 'obj'); ctx.onKey(it.room, it.kind); return; }
      const K = KINDS[it.kind]; ctx.sound('power'); ctx.ring(new THREE.Vector3(it.x, it.y + 0.3, it.z), K.hex, 16); ctx.callout(K.name, K.text, '', 'clear'); ctx.feed(`★ ${K.name} · ${K.text}`, 'head');
      if (it.kind === 'quad') ctx.quad(12); else if (it.kind === 'haste') fps.haste = S.haste = 12; else if (it.kind === 'mega') fps.hp = Math.max(fps.hp, Math.min(fps.maxHp + 100, fps.hp + 100)); else fps.armor = 100; ctx.refresh();
    }
    function update(dt) {
      now += dt; const foot = fps.pos.y - fps.eyeHeight, A = ctx.arena();
      for (let i = list.length - 1; i >= 0; i--) {
        const it = list[i], d = Math.hypot(it.x - fps.pos.x, it.z - fps.pos.z); it.g.visible = d < 46; if (!it.g.visible) continue;
        it.m.rotation.y += dt * 1.8; it.m.position.y = it.h + Math.sin(now * 2.4 + it.x) * 0.1;
        if (d < 1.5 && foot < it.y + it.h + 0.9 && foot > it.y - 1.9) { list.splice(i, 1); wipe(it); take(it); }
      }
      if (S.haste > 0) { S.haste -= dt; fps.haste = S.haste; if (S.haste <= 0) { fps.haste = 0; ctx.feed('질주 효과가 끝났습니다', ''); } }
      // 용암과 산성 못: 밟고 있는 동안만 아프다
      if (S.burn > 0) S.burn -= dt; const pool = foot < 0.3 && A.hazardAt ? A.hazardAt(fps.pos.x, fps.pos.z) : null;
      if (pool && HURT[pool.kind] && S.burn <= 0) { S.burn = 0.5; ctx.hurtPlayer(HURT[pool.kind][0]); ctx.sound('sizzle'); }
      // 색 문
      if (S.tell > 0) S.tell -= dt;
      A.getDoors().forEach(o => {
        if (!o.gate || !o.shut || Math.hypot(o.x - fps.pos.x, o.z - fps.pos.z) > 4.4) return; const K = KEYS[o.gate];
        if (S.keys.has(o.gate)) { A.openGate(o.gate); ctx.sound('unlock'); ctx.ring(new THREE.Vector3(o.x, 0.3, o.z), K.hex, 18); ctx.callout('문이 열렸다', K.name, '더 깊은 곳으로 가는 길입니다', 'clear'); return; }
        if (S.tell > 0) return; S.tell = 6; ctx.sound('deny'); const first = !S.hint.has(o.gate); S.hint.add(o.gate); ctx.callout('잠긴 문', `${K.name}가 필요합니다`, first ? '지도에 열쇠가 있는 방을 표시했습니다' : '지도의 열쇠 표시를 확인하세요', 'warn'); ctx.onLocked(o.gate);
      });
    }
    // 화면 위쪽에 띄울 강화 효과 [아이콘, 이름, 남은 시간]
    const buffs = () => (S.haste > 0 ? [['⚡', '질주', S.haste]] : []);
    return { S, KEYS, reset, clear, update, buffs, get list() { return list; } };
  }
  window.ApexStageItems = { createStageItems, KINDS };
})();
