/* =========================================================================
   RIDE PROPS — 길가에 놓인, 쏘면 터지는 폭발물 (드럼통·가스탱크·유조차)
   - 능력치는 KINDS 에서, 놓이는 간격과 비중은 스테이지 파일의 props 에서 바꾼다.
   - 터졌을 때의 피해와 연쇄 폭발은 ride-run.js 가 맡는다. 지프는 피해를 입지 않는다.
   ========================================================================= */
(() => {
  'use strict';
  const { MeshBuilder, paint, glowMat, rng } = window.ApexRideKit;
  // hp: 체력, r: 폭발 반지름(m), dmg: 가운데 피해, hit: 총알 판정 [높이, 반지름]들, d: 길 가운데에서 떨어진 거리
  const KINDS = {
    drum:  { name: '드럼통', hp: 60, r: 6, dmg: 330, hit: [[0.6, 0.95]], d: 4.9 },
    tank:  { name: '가스탱크', hp: 150, r: 9, dmg: 800, hit: [[1.1, 1.25]], d: 5.2 },
    truck: { name: '유조차', hp: 360, r: 12, dmg: 1500, hit: [[1.6, 1.7]], d: 6.2, len: [-1.9, 0, 1.9] }
  };
  const RED = 0xd8321c, YEL = 0xffc020, DARK = 0x23272e, WHITE = 0xf0e8d8, H = Math.PI / 2;
  const flame = (b, x, y, z, k = 1) => { b.box([x, y, z], [0.34 * k, 0.34 * k, 0.03], YEL, [0, 0, Math.PI / 4]); b.box([x, y, z + 0.02], [0.07 * k, 0.2 * k, 0.02], DARK); };
  const BUILD = {
    drum(b) { [[-0.42, 0, 0], [0.42, 0, 0.1], [0.02, 0, -0.62]].forEach(([x, , z]) => { b.geo(new THREE.CylinderGeometry(0.36, 0.36, 1.05, 14), RED, [x, 0.53, z]); [0.2, 0.86].forEach(y => b.geo(new THREE.CylinderGeometry(0.385, 0.385, 0.07, 14), YEL, [x, y, z])); b.geo(new THREE.CylinderGeometry(0.30, 0.30, 0.04, 14), DARK, [x, 1.07, z]); }); b.geo(new THREE.CylinderGeometry(0.36, 0.36, 1.05, 14), RED, [0, 1.42, -0.15], [H, 0, H]); flame(b, 0.42, 0.53, 0.47); flame(b, -0.42, 0.53, 0.37); },
    tank(b) { b.tube([0, 1.2, 0], 0.85, 0.85, 2.3, WHITE, 18); [-1, 1].forEach(s => { b.geo(new THREE.SphereGeometry(0.85, 16, 10), RED, [0, 1.2, 1.15 * s]); b.box([0, 0.3, 0.8 * s], [1.3, 0.6, 0.22], DARK); b.box([0.86 * s, 1.2, 0], [0.04, 0.5, 1.9], RED); }); b.tube([0, 1.2, 0], 0.88, 0.88, 0.24, YEL, 18); b.geo(new THREE.CylinderGeometry(0.16, 0.16, 0.35, 10), YEL, [0, 2.15, 0]); flame(b, 0, 1.25, 2.0, 1.7); flame(b, 0, 1.25, -2.02, 1.7); },
    truck(b) { b.tube([0, 1.9, -0.7], 1.15, 1.15, 5.2, RED, 20); [-3.2, -1.6, 0.2, 1.8].forEach(z => b.tube([0, 1.9, z], 1.19, 1.19, 0.16, YEL, 20)); b.box([0, 0.75, 0], [1.7, 0.25, 7.2], DARK); b.box([0, 1.55, 2.95], [2.2, 1.9, 1.5], WHITE); b.box([0, 1.95, 3.68], [1.9, 0.75, 0.08], DARK); [-1, 1].forEach(s => { b.box([1.11 * s, 1.95, 3.0], [0.06, 0.7, 0.9], DARK); [2.9, -1.4, -2.5].forEach(z => b.tube([0.98 * s, 0.5, z], 0.5, 0.5, 0.34, 0x1c1c1e, 14, [0, H, 0])); }); b.box([0, 0.75, 3.75], [2.2, 0.3, 0.12], YEL); flame(b, 0, 1.95, -3.32, 2.6); }
  };
  function createProps({ root, map }) {
    const list = [], geo = {}, hotMat = glowMat(0xff7a1a, 1.6); hotMat.side = THREE.BackSide; let made = null;
    function mesh(kind) {
      if (!geo[kind]) { const b = new MeshBuilder(); BUILD[kind](b); const g = b.build(), h = g.clone(), P = h.attributes.position, N = h.attributes.normal; for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) + N.getX(i) * 0.07, P.getY(i) + N.getY(i) * 0.07, P.getZ(i) + N.getZ(i) * 0.07); geo[kind] = [g, h]; }
      const m = new THREE.Mesh(geo[kind][0], paint()); m.castShadow = true; m.add(new THREE.Mesh(geo[kind][1], hotMat)); return m;
    }
    function add(kind, x, z, yaw, s) { const m = mesh(kind); m.position.set(x, 0, z); m.rotation.y = yaw; m.visible = false; root.add(m); const K = KINDS[kind]; list.push({ kind, K, m, s, hp: K.hp, alive: true, yaw, pos: new THREE.Vector3(x, 1, z) }); }
    // 배치는 seed 로 정해져 매번 같다. 길가 잔해와 겹치면 앞으로 조금 옮긴다
    function place(stage) {
      const cfg = stage.props; if (!cfg) return; const r = rng(stage.map.seed + 77), p = {}, names = Object.entries(cfg.weight).flatMap(([k, w]) => Array(w).fill(k)); let s0 = 0, side = 1;
      const put = (kind, s, d) => { const wide = kind === 'truck' ? 6.5 : 3; for (let i = 0; i < 12 && map.spots.some(o => Math.abs(o.s - s) < wide + (o.kind === 'bus' ? 4 : 1) && Math.abs(o.d - d) < 3.4); i++) s += 1.5; map.path(s, d, p); add(kind, p.x, p.z, p.h + (r() - 0.5) * 0.5, s); };
      stage.legs.forEach(g => { let big = 0; /* 유조차는 구간마다 한 대까지 */ if (g.type === 'drive' && g.max > 0) for (let s = s0 + 38; s < s0 + g.len - 12; s += cfg.every * (0.75 + r() * 0.5)) { let kind = names[Math.floor(r() * names.length)]; if (kind === 'truck' && big++) kind = 'drum'; side = -side; put(kind, s, side * KINDS[kind].d); } s0 += g.len || 0; });
      map.gates.forEach(q => { [['drum', 9, -5], ['tank', 14, 5.4], ['drum', 19, 3.4], ['tank', 24, -5.6]].forEach(([k, ds, d]) => put(k, q.s + ds, d)); }); // 정차 구간: 바리케이드 너머, 적이 몰려오는 길목
      const c = map.center; for (let i = 0; i < (cfg.arena || 0); i++) { const a = (i + 0.5) / cfg.arena * Math.PI * 2; add('tank', c.x + Math.cos(a) * 11.5, c.z + Math.sin(a) * 11.5, -a, map.L + 40); }
    }
    function start(stage) { if (made !== stage) { list.splice(0).forEach(q => root.remove(q.m)); place(stage); made = stage; } list.forEach(q => { q.alive = true; q.hp = q.K.hp; q.fused = false; }); }
    function update(s, time) { hotMat.color.setRGB(1.3 + Math.sin(time * 6) * 0.9, 0.28 + Math.sin(time * 6) * 0.2, 0.02); const at = Math.min(s, map.L + 40); list.forEach(q => { q.m.visible = q.alive && q.s > at - 25 && q.s < at + 125; }); }
    // 판정 구의 중심들. 유조차는 길어서 세 개다
    const _v = new THREE.Vector3(); function spheres(q, fn) { const [[y, r]] = q.K.hit; (q.K.len || [0]).forEach(z => fn(_v.set(q.pos.x + Math.sin(q.yaw) * z, y, q.pos.z + Math.cos(q.yaw) * z), r)); }
    return { list, start, update, spheres };
  }
  window.ApexRideProps = { KINDS, createProps };
})();
