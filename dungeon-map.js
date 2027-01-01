/* =========================================================================
   DUNGEON MAP — 스테이지용 랜덤 실내 맵
   - generateLayout(seed): 방·복도·문·소품 배치만 만드는 순수 함수. THREE 가 필요 없어 node 에서도 검사할 수 있다.
   - createDungeonSystem(): 다른 맵(arena-map, sector8-map)과 같은 인터페이스로 배치를 3D 로 세운다.
   - 테마에 hive 가 있으면 생김새(바닥·벽 무늬, 소품, 장식, 하늘)를 hive-map.js 에 맡긴다. 열쇠 문(gates)·용암·발판·아이템 자리도 그런 테마에서만 생긴다.
   - 좌표는 미터, 북쪽이 -Z. 방은 칸(CELL) 하나에 하나씩, 이웃한 방은 곧은 복도로 잇는다.
   ========================================================================= */
(() => {
  'use strict';
  const CELL = 48, DOOR_W = 5, DOOR_H = 3.6, WALL_T = 0.6, ROOM_H = 5.4, BOSS_H = 9.5, HALL_H = 4.2;
  const SIDES = { N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0] }, OPP = { N: 'S', S: 'N', W: 'E', E: 'W' };

  // main: 방 안쪽 소품, wall: 벽에 붙는 소품. [종류, 가로, 세로, 높이, 비중]
  const THEMES = {
    lobby:   { name: '1층 로비',     floor: 'marble',   color: '#5784a8', tint: '#cfe6ff', accent: 0x38bdf8, pitch: 9,   main: [['planter', 3, 3, 1.0, 3], ['sofa', 4.2, 1.5, 1.0, 3], ['pillar', 1.6, 1.6, 9, 2]], wall: [['vending', 1.7, 1.1, 2.4, 2], ['counter', 6, 1.4, 1.2, 2]] },
    office:  { name: '사무실',       floor: 'carpet',   color: '#b48c3c', tint: '#ffe3a6', accent: 0xfacc15, pitch: 7.5, main: [['desk', 5.2, 2.6, 1.45, 7], ['glass', 4.4, 0.16, 2.5, 2], ['planter', 1.6, 1.6, 1.0, 1]], wall: [['cabinet', 3.2, 0.9, 2.1, 4], ['vending', 1.7, 1.1, 2.4, 1]] },
    server:  { name: '서버실',       floor: 'metal',    color: '#435681', tint: '#8fb4ff', accent: 0x00f5d4, pitch: 6.2, main: [['rack', 5.6, 1.3, 2.7, 8], ['ac', 2.6, 2.6, 2.0, 1]], wall: [['rack', 5.6, 1.1, 2.7, 4]] },
    storage: { name: '물품 창고',    floor: 'concrete', color: '#ac653a', tint: '#ffc79a', accent: 0xfb923c, pitch: 7.6, main: [['shelf', 6.4, 1.7, 3.2, 5], ['boxes', 2.6, 2.6, 2.2, 4], ['boxes', 2.2, 2.2, 1.2, 3]], wall: [['shelf', 6, 1.4, 3.2, 4]] },
    meeting: { name: '대회의실',     floor: 'carpet',   color: '#785699', tint: '#d9b8ff', accent: 0xc084fc, pitch: 9.5, main: [['table', 6.8, 2.6, 0.95, 5], ['glass', 5, 0.16, 2.5, 3], ['pillar', 1.6, 1.6, 9, 2]], wall: [['cabinet', 3.2, 0.9, 2.1, 2], ['screen', 5, 0.5, 2.8, 3]] },
    lab:     { name: '생체 실험실',  floor: 'tile',     color: '#439267', tint: '#b4ffd2', accent: 0x4ade80, pitch: 7.8, main: [['bench', 5.6, 1.7, 1.15, 5], ['tank', 2.2, 2.2, 3.6, 4], ['glass', 4.4, 0.16, 2.5, 2]], wall: [['cabinet', 3.2, 0.9, 2.1, 3], ['tank', 2, 2, 3.6, 2]] },
    lounge:  { name: '직원 휴게실',  floor: 'wood',     color: '#b6597e', tint: '#ffc0da', accent: 0xf472b6, pitch: 8.4, main: [['sofa', 4.2, 1.5, 1.0, 4], ['table', 3.4, 2.2, 0.95, 3], ['planter', 2, 2, 1.0, 2]], wall: [['vending', 1.7, 1.1, 2.4, 4], ['counter', 6, 1.4, 1.2, 3]] },
    machine: { name: '기계실',       floor: 'metal',    color: '#8d4741', tint: '#ff9f96', accent: 0xef4444, pitch: 8.8, main: [['machine', 4.2, 3.4, 3.0, 5], ['pipes', 6, 1.8, 1.7, 4], ['pillar', 1.6, 1.6, 9, 1]], wall: [['pipes', 6, 1.5, 2.2, 4]] },
    archive: { name: '기록 보관실',  floor: 'wood',     color: '#795e41', tint: '#e8c79a', accent: 0xa3e635, pitch: 6.6, main: [['books', 6, 1.3, 2.8, 8], ['table', 3.4, 2, 0.95, 2]], wall: [['books', 6, 1.0, 2.8, 5]] },
    vault:   { name: '무기 보관실',  floor: 'metal',    color: '#918033', tint: '#fff0a0', accent: 0xffc815, pitch: 9,   main: [['boxes', 2.2, 2.2, 1.2, 4], ['shelf', 5, 1.6, 3.2, 2]], wall: [['cabinet', 3.2, 0.9, 2.1, 4]] },
    clinic:  { name: '의무실',       floor: 'tile',     color: '#409795', tint: '#c0fff8', accent: 0x4ade80, pitch: 8,   main: [['bed', 3, 1.5, 0.95, 5], ['glass', 4, 0.16, 2.5, 2]], wall: [['cabinet', 3.2, 0.9, 2.1, 4]] },
    boss:    { name: '중앙 제어실',  floor: 'boss',     color: '#6e443f', tint: '#ff9c90', accent: 0xff3b1f, pitch: 0,   main: [], wall: [['machine', 5, 1.6, 3.4, 3], ['screen', 6, 0.5, 3.4, 2]] }
  };
  // 열쇠 색. 문·열쇠·지도 표시가 같은 색을 쓴다
  const KEYS = { red: { name: '붉은 열쇠', css: '#ff3a24', mid: '#a8281a', dark: '#5e1610', hex: 0xff3a24 }, blue: { name: '푸른 열쇠', css: '#2f9dff', mid: '#1f5fa8', dark: '#123459', hex: 0x2f9dff }, gold: { name: '황금 열쇠', css: '#ffc21a', mid: '#a87c14', dark: '#5a410a', hex: 0xffc21a } };
  const COMBAT_THEMES = ['office', 'server', 'storage', 'meeting', 'lab', 'lounge', 'machine', 'archive'];

  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ------------------------------ 1. 배치 만들기 ------------------------------ */
  // special: 시작·보물·휴식·보스·열쇠·복도에 쓸 테마, gates: [{ key: 색 이름, at: 몇 번째 방 앞을 막을지 }]. 열쇠방은 그 문보다 앞쪽에서만 생긴다
  function generateLayout(seed, opts = {}) { for (let s = seed >>> 0; ; s = (Math.imul(s, 16807) + 1) >>> 0) { const L = layoutOnce(s, opts); if (L) return L; } }
  function layoutOnce(seed, { mainRooms = 7, sideRooms = ['treasure', 'elite', 'rest', 'treasure'], themes: themeList = COMBAT_THEMES, special = {}, gates = [] } = {}) {
    const R = rng(seed), pick = a => a[Math.floor(R() * a.length)], range = (a, b) => a + R() * (b - a);
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const key = (x, y) => `${x},${y}`;

    // 1) 시작 → 보스 본길: 스스로와 만나지 않는 길을 칸 위에 그린다
    let path = null, used;
    while (!path) {
      used = new Map(); let x = 0, y = 0, prev = null; const p = [[0, 0]]; used.set('0,0', 0);
      while (p.length < mainRooms) {
        const last = p.length === mainRooms - 1;
        const opts = Object.entries(SIDES).map(([s, [dx, dy]]) => ({ s, x: x + dx, y: y + dy })).filter(o => !used.has(key(o.x, o.y))
          // 보스방은 바로 앞방 말고는 아무 방과도 붙지 않게 한다
          && (!last || Object.values(SIDES).filter(([dx, dy]) => used.has(key(o.x + dx, o.y + dy))).length === 1));
        if (!opts.length) break;
        const turn = opts.filter(o => o.s !== prev), o = turn.length && R() < 0.6 ? pick(turn) : pick(opts);
        x = o.x; y = o.y; prev = o.s; used.set(key(x, y), p.length); p.push([x, y]);
      }
      if (p.length === mainRooms) path = p;
    }
    const cells = path.map(([x, y], i) => ({ x, y, kind: i === 0 ? 'start' : (i === mainRooms - 1 ? 'boss' : 'combat'), depth: i, main: true, seg: gates.filter(g => i >= g.at).length }));
    const links = []; for (let i = 1; i < cells.length; i++) links.push([i - 1, i]);

    // 2) 곁길: 보물방 둘, 정예방 하나, 의무실 하나. 보스방에는 붙이지 않는다
    const bossKeys = new Set(Object.values(SIDES).map(([dx, dy]) => key(path[mainRooms - 1][0] + dx, path[mainRooms - 1][1] + dy)));
    for (let n = 0; n < gates.length; n++) { // 열쇠방: n번째 문 앞 구간의 방에 붙인다. 자리가 없으면 다른 씨앗으로 다시 만든다
      const spots = []; cells.forEach((c, i) => { if (!c.main || c.seg !== n || c.kind !== 'combat') return; Object.values(SIDES).forEach(([dx, dy]) => { const k = key(c.x + dx, c.y + dy); if (!used.has(k) && !bossKeys.has(k)) spots.push({ x: c.x + dx, y: c.y + dy, from: i, depth: c.depth }); }); });
      if (!spots.length) return null; const s = pick(spots); used.set(key(s.x, s.y), cells.length); links.push([s.from, cells.length]); cells.push({ x: s.x, y: s.y, kind: 'key', depth: s.depth, main: false, seg: n, key: gates[n].key });
    }
    sideRooms.forEach((kind, n) => {
      const spots = [];
      cells.forEach((c, i) => {
        if (c.kind === 'boss' || c.kind === 'start' || !c.main || (n === 0 && i > 3) || (n > 0 && i < 2)) return;
        Object.values(SIDES).forEach(([dx, dy]) => { const k = key(c.x + dx, c.y + dy); if (!used.has(k) && !bossKeys.has(k)) spots.push({ x: c.x + dx, y: c.y + dy, from: i, depth: c.depth }); });
      });
      if (!spots.length) return;
      const s = pick(spots); used.set(key(s.x, s.y), cells.length); links.push([s.from, cells.length]); cells.push({ x: s.x, y: s.y, kind, depth: s.depth, main: false, seg: cells[s.from].seg });
    });
    // 3) 가끔 지름길을 하나 더 뚫어 돌아다니는 고리를 만든다
    const linked = new Set(links.map(l => l.join('-'))), extra = [];
    cells.forEach((a, i) => cells.forEach((b, j) => {
      if (j <= i || a.kind === 'boss' || b.kind === 'boss' || Math.abs(a.x - b.x) + Math.abs(a.y - b.y) !== 1 || linked.has(`${i}-${j}`)) return;
      if (Math.abs(a.depth - b.depth) <= 2 && a.seg === b.seg) extra.push([i, j]);
    }));
    shuffle(extra).slice(0, 2).forEach(l => { if (R() < 0.6) links.push(l); });

    // 4) 방 크기와 테마
    const themes = shuffle(themeList.slice()); let ti = 0;
    const rooms = cells.map((c, id) => {
      const small = c.kind === 'treasure' || c.kind === 'rest';
      const w = c.kind === 'boss' ? 40 : (small ? range(17, 21) : (c.kind === 'start' ? 24 : range(25, 35))), d = c.kind === 'boss' ? 40 : (small ? range(17, 21) : (c.kind === 'start' ? 24 : range(25, 35)));
      const jx = Math.min(4, CELL / 2 - 3.5 - w / 2), jz = Math.min(4, CELL / 2 - 3.5 - d / 2);
      const cx = c.x * CELL + (jx > 0 ? range(-jx, jx) : 0), cz = c.y * CELL + (jz > 0 ? range(-jz, jz) : 0);
      const theme = special[c.key || c.kind] ? special[c.key || c.kind] : c.kind === 'boss' ? 'boss' : (c.kind === 'start' ? 'lobby' : (c.kind === 'treasure' ? 'vault' : (c.kind === 'rest' ? 'clinic' : themes[ti++ % themes.length])));
      return { id, kind: c.kind, main: c.main, depth: c.depth, gx: c.x, gy: c.y, theme, name: THEMES[theme].name, code: String(id + 1).padStart(2, '0'), cx, cz, w, d, x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2, h: THEMES[theme].h || (c.kind === 'boss' ? BOSS_H : ROOM_H), seg: c.seg, key: c.key || null, doors: [], props: [], free: [], botCount: 0 };
    });

    // 5) 복도와 문
    const halls = [], doors = [];
    links.forEach(([i, j]) => {
      const a = rooms[i], b = rooms[j], side = Object.keys(SIDES).find(s => SIDES[s][0] === b.gx - a.gx && SIDES[s][1] === b.gy - a.gy), alongX = side === 'E' || side === 'W', m = DOOR_W / 2 + 1.6;
      const lo = alongX ? Math.max(a.z0, b.z0) + m : Math.max(a.x0, b.x0) + m, hi = alongX ? Math.min(a.z1, b.z1) - m : Math.min(a.x1, b.x1) - m, c = lo < hi ? range(lo, hi) : (lo + hi) / 2, h = DOOR_W / 2;
      const hall = { id: `h${halls.length}`, isHall: true, rooms: [i, j], alongX, name: special.hall ? THEMES[special.hall].name : '복도', h: HALL_H, theme: special.hall }, gate = (gates.find(g => a.main && b.main && Math.max(i, j) === g.at && Math.abs(i - j) === 1) || {}).key || null;
      if (alongX) { const [l, r] = side === 'E' ? [a, b] : [b, a]; Object.assign(hall, { x0: l.x1, x1: r.x0, z0: c - h, z1: c + h }); } else { const [t, u] = side === 'S' ? [a, b] : [b, a]; Object.assign(hall, { z0: t.z1, z1: u.z0, x0: c - h, x1: c + h }); }
      hall.cx = (hall.x0 + hall.x1) / 2; hall.cz = (hall.z0 + hall.z1) / 2; halls.push(hall);
      [[a, side, b], [b, OPP[side], a]].forEach(([rm, s, other]) => {
        const [dx, dz] = SIDES[s], out = WALL_T / 2;
        const door = { id: doors.length, roomId: rm.id, toId: other.id, hallId: hall.id, side: s, alongX, x: alongX ? (s === 'E' ? rm.x1 + out : rm.x0 - out) : c, z: alongX ? c : (s === 'S' ? rm.z1 + out : rm.z0 - out), nx: dx, nz: dz, boss: rm.kind === 'boss' || other.kind === 'boss', prize: other.kind === 'treasure' || rm.kind === 'treasure', elite: other.kind === 'elite' || rm.kind === 'elite', gate };
        doors.push(door); rm.doors.push(door);
      });
    });

    // 6) 소품 놓기. 문 앞 통로는 비우고, 모든 문이 서로 이어지는지 확인한다
    rooms.forEach(rm => { furnish(rm, R, range); });
    const spawnDoor = rooms[0].doors[0], start = rooms[0], spawn = { x: start.cx, y: 0, z: start.cz, heading: Math.atan2(spawnDoor.x - start.cx, spawnDoor.z - start.cz) };
    return { seed, rooms, halls, doors, spawn };
  }

  const lane = (dr, deep = 5) => { const hw = DOOR_W / 2 + 0.5, ax = dr.x - dr.nx * deep, az = dr.z - dr.nz * deep; return dr.alongX ? { x0: Math.min(dr.x, ax), x1: Math.max(dr.x, ax), z0: dr.z - hw, z1: dr.z + hw } : { x0: dr.x - hw, x1: dr.x + hw, z0: Math.min(dr.z, az), z1: Math.max(dr.z, az) }; };
  const clash = (p, q, gap) => p.x0 - gap < q.x1 && p.x1 + gap > q.x0 && p.z0 - gap < q.z1 && p.z1 + gap > q.z0;

  function furnish(rm, R, range) {
    const T = THEMES[rm.theme], lanes = rm.doors.map(d => lane(d));
    if (rm.kind === 'start') lanes.push({ x0: rm.cx - 3.5, x1: rm.cx + 3.5, z0: rm.cz - 3.5, z1: rm.cz + 3.5 });
    const choose = list => { let r = R() * list.reduce((a, b) => a + b[4], 0); for (const o of list) { r -= o[4]; if (r <= 0) return o; } return list[0]; };
    const put = (def, x, z, swap, gap, wall = null) => {
      const [kind, a, b, h] = def, w = swap ? b : a, d = swap ? a : b, p = { kind, x, z, w, d, h: Math.min(h, rm.h), swap, wall, x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 }, inset = wall ? -0.01 : 1.9;
      if (p.x0 < rm.x0 + inset || p.x1 > rm.x1 - inset || p.z0 < rm.z0 + inset || p.z1 > rm.z1 - inset) return false;
      if (lanes.some(l => clash(p, l, 0.2)) || rm.props.some(q => clash(p, q, wall && q.wall ? 0.15 : gap))) return false;
      rm.props.push(p); return true;
    };
    if (rm.kind === 'boss') { // 보스방: 숨을 기둥만 대칭으로 세우고 가운데는 비운다
      const o = range(9.5, 11.5), n = R() < 0.5;
      (n ? [[-o, -o], [o, -o], [-o, o], [o, o]] : [[-o, 0], [o, 0], [0, -o], [0, o]]).forEach(([x, z]) => put(['pillar', 2.8, 2.8, 20, 1], rm.cx + x, rm.cz + z, false, 1));
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, z]) => put(['pipes', 3.6, 1.6, 1.5, 1], rm.cx + x * (n ? 5.5 : 11), rm.cz + z * (n ? 14.5 : 11), !n && x * z > 0, 1));
    }
    if (T.shape) T.shape(rm, R, range, { put, lanes, clash });
    if (T.pitch) {
      const swapAll = R() < 0.5, nx = Math.max(1, Math.floor((rm.w - 5) / T.pitch)), nz = Math.max(1, Math.floor((rm.d - 5) / T.pitch)), sparse = rm.kind === 'elite' ? 0.45 : 0.2;
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        if (R() < sparse) continue;
        const x = rm.x0 + (i + 0.5) * rm.w / nx + range(-0.8, 0.8), z = rm.z0 + (j + 0.5) * rm.d / nz + range(-0.8, 0.8), def = choose(T.main);
        put(def, x, z, R() < 0.22 ? !swapAll : swapAll, 1.8);
      }
    }
    if (T.pitch && rm.kind !== 'elite') for (let i = 0, n = rm.w * rm.d / 55; i < n; i++) put(choose(T.main), range(rm.x0 + 3, rm.x1 - 3), range(rm.z0 + 3, rm.z1 - 3), R() < 0.5, 2.1); // 빈 구석을 채워 숨을 곳을 늘린다
    for (let i = 0; i < 9; i++) {
      const def = choose(T.wall), s = ['N', 'S', 'W', 'E'][Math.floor(R() * 4)], ns = s === 'N' || s === 'S', off = def[2] / 2 + 0.02;
      if (ns) put(def, range(rm.x0 + def[1] / 2, rm.x1 - def[1] / 2), s === 'N' ? rm.z0 + off : rm.z1 - off, false, 1.8, s); else put(def, s === 'W' ? rm.x0 + off : rm.x1 - off, range(rm.z0 + def[1] / 2, rm.z1 - def[1] / 2), true, 1.8, s);
    }
    while (!scanFree(rm)) { // 막힌 곳이 있으면 안쪽 소품부터 하나씩 뺀다
      const k = rm.props.findIndex(p => !p.wall), gone = rm.props.splice(k >= 0 ? k : 0, 1)[0]; if (gone.set) rm.props = rm.props.filter(p => p.set !== gone.set); // 묶음 소품은 통째로 뺀다
    }
    // 폭발통·나무상자 (물리 소품). 문과 멀고 서로 떨어진 빈 자리에 둔다
    rm.loose = []; const n = rm.kind === 'combat' || rm.kind === 'elite' || rm.kind === 'key' ? 3 + Math.floor(R() * 3) : (rm.kind === 'boss' ? 0 : 1);
    for (let t = 0; t < 40 && rm.loose.length < n; t++) {
      const f = rm.free[Math.floor(R() * rm.free.length)]; if (!f || f.door < 6 || rm.loose.some(q => Math.hypot(q.x - f.x, q.z - f.z) < 4)) continue;
      if (rm.kind === 'start' && Math.hypot(f.x - rm.cx, f.z - rm.cz) < 6) continue;
      rm.loose.push({ x: f.x, z: f.z, kind: R() < 0.5 ? 'barrel' : 'crate' });
    }
    if (T.place) T.place(rm, R);
  }

  // 1m 격자로 걸을 수 있는 칸을 채운다. 모든 문에 닿으면 rm.free 를 채우고 true
  function scanFree(rm) {
    const r = 0.8, nx = Math.floor(rm.w - 1.6), nz = Math.floor(rm.d - 1.6), at = (i, j) => ({ x: rm.x0 + 0.8 + (i + 0.5) * (rm.w - 1.6) / nx, z: rm.z0 + 0.8 + (j + 0.5) * (rm.d - 1.6) / nz });
    const open = [], seen = new Uint8Array(nx * nz);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const p = at(i, j); open[i * nz + j] = !rm.props.some(q => p.x > q.x0 - r && p.x < q.x1 + r && p.z > q.z0 - r && p.z < q.z1 + r); }
    const cellOf = (x, z) => [Math.max(0, Math.min(nx - 1, Math.floor((x - rm.x0 - 0.8) / (rm.w - 1.6) * nx))), Math.max(0, Math.min(nz - 1, Math.floor((z - rm.z0 - 0.8) / (rm.d - 1.6) * nz)))];
    const starts = rm.doors.map(d => cellOf(d.x - d.nx * 2, d.z - d.nz * 2)), q = [starts[0]]; if (!open[starts[0][0] * nz + starts[0][1]]) return false;
    seen[starts[0][0] * nz + starts[0][1]] = 1;
    while (q.length) { const [i, j] = q.pop(); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= nx || v >= nz) return; const k = u * nz + v; if (seen[k] || !open[k]) return; seen[k] = 1; q.push([u, v]); }); }
    if (!starts.every(([i, j]) => seen[i * nz + j])) return false;
    rm.free = [];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if (seen[i * nz + j]) { const p = at(i, j); p.door = Math.min(...rm.doors.map(d => Math.hypot(d.x - p.x, d.z - p.z))); rm.free.push(p); }
    return rm.free.length > 40;
  }

  /* ------------------------------ 2. 3D 로 세우기 ------------------------------ */
  function createDungeonSystem() {
    let L = null, root = null, physics = null, bounds = { minX: -100, maxX: 100, minZ: -100, maxZ: 100, width: 200, length: 200 };
    const boxes = [], rayMeshes = [], debris = [], trash = [], zoneGroups = new Map(), texCache = {}, matCache = {};
    let lights = [], zoneNow = null, dome = null;

    // 같은 재질의 상자들을 한 덩어리로 모아 그리기 횟수를 줄인다
    class Bucket {
      constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; this.col = new THREE.Color(); }
      quad(a, b, c, d, n, col, uw, uh) {
        const s = this.p.length / 3; [a, b, c, d].forEach(v => { this.p.push(v[0], v[1], v[2]); this.n.push(n[0], n[1], n[2]); this.c.push(col.r, col.g, col.b); });
        this.u.push(0, 0, uw, 0, uw, uh, 0, uh); this.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
      }
      box(x, y, z, w, h, d, color, uv = 0) { // uv: 텍스처 한 장이 덮는 길이(m)
        const c = this.col.set(color).convertSRGBToLinear().clone(), X0 = x - w / 2, X1 = x + w / 2, Y0 = y - h / 2, Y1 = y + h / 2, Z0 = z - d / 2, Z1 = z + d / 2, k = uv ? 1 / uv : 0;
        this.quad([X0, Y0, Z1], [X1, Y0, Z1], [X1, Y1, Z1], [X0, Y1, Z1], [0, 0, 1], c, w * k, h * k); this.quad([X1, Y0, Z0], [X0, Y0, Z0], [X0, Y1, Z0], [X1, Y1, Z0], [0, 0, -1], c, w * k, h * k);
        this.quad([X1, Y0, Z1], [X1, Y0, Z0], [X1, Y1, Z0], [X1, Y1, Z1], [1, 0, 0], c, d * k, h * k); this.quad([X0, Y0, Z0], [X0, Y0, Z1], [X0, Y1, Z1], [X0, Y1, Z0], [-1, 0, 0], c, d * k, h * k);
        this.quad([X0, Y1, Z1], [X1, Y1, Z1], [X1, Y1, Z0], [X0, Y1, Z0], [0, 1, 0], c, w * k, d * k); this.quad([X0, Y0, Z0], [X1, Y0, Z0], [X1, Y0, Z1], [X0, Y0, Z1], [0, -1, 0], c, w * k, d * k);
      }
      cyl(x, y, z, r, h, color, seg = 14) {
        const c = this.col.set(color).convertSRGBToLinear().clone();
        for (let i = 0; i < seg; i++) {
          const a = i / seg * Math.PI * 2, b = (i + 1) / seg * Math.PI * 2, m = (a + b) / 2, P = (q, e) => [x + Math.cos(q) * r, y + e * h / 2, z + Math.sin(q) * r];
          this.quad(P(b, -1), P(a, -1), P(a, 1), P(b, 1), [Math.cos(m), 0, Math.sin(m)], c, 0, 0); this.quad([x, y + h / 2, z], P(b, 1), P(a, 1), [x, y + h / 2, z], [0, 1, 0], c, 0, 0);
        }
      }
      // 아무 도형이나 더한다. r: 회전, s: 크기(숫자 하나 또는 [x, y, z])
      add(geo, x, y, z, s, color, rx = 0, ry = 0, rz = 0) {
        const c = this.col.set(color).convertSRGBToLinear().clone(), S = Array.isArray(s) ? s : [s, s, s], m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(...S)), nm = new THREE.Matrix3().getNormalMatrix(m), v = new THREE.Vector3(), P = geo.attributes.position, N = geo.attributes.normal, b = this.p.length / 3;
        for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); this.c.push(c.r, c.g, c.b); this.u.push(0, 0); }
        if (geo.index) for (let i = 0; i < geo.index.count; i++) this.i.push(b + geo.index.getX(i)); else for (let i = 0; i < P.count; i++) this.i.push(b + i);
      }
      mesh(mat, cast, recv) {
        if (!this.p.length) return null; const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
        g.setIndex(this.i); trash.push(g); const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = recv; return m;
      }
    }

    function canvasTex(id, size, draw) {
      if (texCache[id]) return texCache[id]; const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return (texCache[id] = t);
    }
    const speckle = (g, S, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * a})`; g.fillRect(Math.random() * S, Math.random() * S, 2 + Math.random() * 5, 1 + Math.random() * 3); } };
    const FLOORS = {
      marble: (g, S) => { g.fillStyle = '#a9b4bd'; g.fillRect(0, 0, S, S); g.fillStyle = '#8d9aa6'; g.fillRect(0, 0, S / 2, S / 2); g.fillRect(S / 2, S / 2, S / 2, S / 2); speckle(g, S, 260, 0.08); g.strokeStyle = '#4d5a66'; g.lineWidth = 3; g.strokeRect(0, 0, S / 2, S / 2); g.strokeRect(S / 2, S / 2, S / 2, S / 2); },
      carpet: (g, S) => { g.fillStyle = '#596377'; g.fillRect(0, 0, S, S); speckle(g, S, 1500, 0.10); g.strokeStyle = 'rgba(20,24,34,.55)'; g.lineWidth = 3; g.strokeRect(0, 0, S, S); g.strokeStyle = 'rgba(240,220,160,.18)'; g.lineWidth = 6; g.strokeRect(S * .08, S * .08, S * .84, S * .84); },
      metal: (g, S) => { g.fillStyle = '#66717d'; g.fillRect(0, 0, S, S); g.fillStyle = '#77838f'; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.save(); g.translate((i + .5) * S / 8, (j + .5) * S / 8); g.rotate((i + j) % 2 ? .78 : -.78); g.fillRect(-S / 28, -2, S / 14, 4); g.restore(); } g.strokeStyle = '#2c343d'; g.lineWidth = 4; g.strokeRect(0, 0, S, S); },
      concrete: (g, S) => { g.fillStyle = '#8b8577'; g.fillRect(0, 0, S, S); speckle(g, S, 900, 0.10); g.strokeStyle = 'rgba(40,36,30,.6)'; g.lineWidth = 3; g.strokeRect(0, 0, S, S); g.beginPath(); g.moveTo(S * .2, 0); g.lineTo(S * .33, S * .3); g.lineTo(S * .28, S * .55); g.stroke(); },
      tile: (g, S) => { g.fillStyle = '#b9c9c6'; g.fillRect(0, 0, S, S); g.strokeStyle = '#6f8481'; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * S / 4, 0); g.lineTo(i * S / 4, S); g.moveTo(0, i * S / 4); g.lineTo(S, i * S / 4); g.stroke(); } speckle(g, S, 220, 0.08); },
      wood: (g, S) => { for (let i = 0; i < 6; i++) { g.fillStyle = ['#8f6a45', '#84603d', '#99734c'][i % 3]; g.fillRect(0, i * S / 6, S, S / 6); g.fillStyle = '#4c3620'; g.fillRect(0, i * S / 6, S, 3); g.fillRect((i * 97) % S, i * S / 6, 3, S / 6); } speckle(g, S, 260, 0.07); },
      boss: (g, S) => { g.fillStyle = '#4b4142'; g.fillRect(0, 0, S, S); speckle(g, S, 800, 0.10); g.strokeStyle = '#231b1b'; g.lineWidth = 6; g.strokeRect(0, 0, S, S); g.strokeStyle = 'rgba(255,80,40,.28)'; g.lineWidth = 3; g.strokeRect(S * .1, S * .1, S * .8, S * .8); },
      hall: (g, S) => { g.fillStyle = '#77756f'; g.fillRect(0, 0, S, S); speckle(g, S, 700, 0.09); g.strokeStyle = 'rgba(30,30,30,.5)'; g.lineWidth = 3; g.strokeRect(0, 0, S, S); }
    };
    // 벽: 아래쪽 징두리판 + 이음매. 흰색 바탕이라 정점 색으로 방마다 다르게 물들인다
    const wallDraw = (g, S) => { g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, S, S); speckle(g, S, 420, 0.05); g.fillStyle = '#8f8a80'; g.fillRect(0, S * .76, S, S * .24); g.fillStyle = '#2a2826'; g.fillRect(0, S * .755, S, 5); g.fillRect(0, S * .97, S, S * .03); g.fillRect(0, 0, 3, S); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(S * .5, 0, 2, S * .75); };
    const cityDraw = (g, S) => { const s = g.createLinearGradient(0, 0, 0, S); s.addColorStop(0, '#1b2450'); s.addColorStop(.6, '#6a3b78'); s.addColorStop(1, '#ff8a4a'); g.fillStyle = s; g.fillRect(0, 0, S, S); for (let i = 0; i < 9; i++) { const h = S * (.25 + Math.random() * .5), w = S / 9; g.fillStyle = i % 2 ? '#141a33' : '#1d2442'; g.fillRect(i * w, S - h, w + 1, h); g.fillStyle = '#ffd873'; for (let y = S - h + 8; y < S - 6; y += 13) for (let x = i * w + 5; x < (i + 1) * w - 6; x += 10) if (Math.random() < .45) g.fillRect(x, y, 5, 6); } g.fillStyle = '#0d0b0a'; [0, S / 2 - 4, S - 8].forEach(x => g.fillRect(x, 0, 8, S)); g.fillRect(0, 0, S, 8); g.fillRect(0, S - 8, S, 8); };

    const M = (id, make) => matCache[id] || (matCache[id] = make());
    const floorMat = k => M(`f_${k}`, () => new THREE.MeshStandardMaterial({ map: canvasTex(`f_${k}`, 256, FLOORS[k] || window.ApexHive.FLOORS[k]), vertexColors: true, roughness: 0.86, metalness: 0.02 }));
    const wallMat = (k = 'wall') => M(k === 'wall' ? k : `w_${k}`, () => new THREE.MeshStandardMaterial({ map: canvasTex(k === 'wall' ? k : `w_${k}`, 256, k === 'wall' ? wallDraw : window.ApexHive.WALLS[k]), vertexColors: true, roughness: 0.9, metalness: 0 }));
    const propMat = () => M('prop', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.08 }));
    const glowMat = () => M('glow', () => new THREE.MeshBasicMaterial({ vertexColors: true }));
    const cityMat = () => M('city', () => new THREE.MeshBasicMaterial({ map: canvasTex('city', 256, cityDraw) }));
    const glassMat = () => M('glass', () => new THREE.MeshStandardMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.32, roughness: 0.1, metalness: 0.1, depthWrite: false }));
    const rayMat = () => M('ray', () => new THREE.MeshBasicMaterial({ color: 0xff00ff }));

    // 판정용 상자. 화면에는 그리지 않고 탄·시야·이동 판정에만 쓴다
    function solid(x, z, w, d, y0, y1, { surf = 'concrete', top = y1, collide = true, extra = {}, visible = null } = {}) {
      const g = new THREE.BoxGeometry(w, y1 - y0, d); trash.push(g); const m = visible ? new THREE.Mesh(g, visible) : new THREE.Mesh(g, rayMat());
      m.visible = !!visible; m.position.set(x, (y0 + y1) / 2, z); m.userData.surfaceMat = surf; root.add(m); m.updateMatrixWorld(true); rayMeshes.push(m); if (!collide) return m;
      const b = { cx: x, cz: z, hx: w / 2, hz: d / 2, rad: Math.hypot(w, d) / 2, cos: 1, sin: 0, yaw: 0, baseY: y0, topY: top, matType: surf, destructible: false, isGlass: false, isBreachWall: false, broken: false, hp: 1, maxHp: 1, mesh: m, ...extra };
      m.userData.coverBox = b; boxes.push(b); return b;
    }

    const cuts = (lo, hi, list) => { const out = []; let a = lo; list.slice().sort((p, q) => p[0] - q[0]).forEach(([s, e]) => { if (s - a > 0.05) out.push([a, s]); a = e; }); if (hi - a > 0.05) out.push([a, hi]); return out; };

    /* ---- 소품 그리기: P(지역 x, y, z, 가로, 높이, 세로, 색) 는 90도 돌린 소품도 같은 좌표로 그린다 ---- */
    function drawProp(p, B, G, accent, R) {
      const len = p.swap ? p.d : p.w, dep = p.swap ? p.w : p.d, H = p.h, flip = p.wall === 'S' || p.wall === 'E' ? -1 : 1;
      const on = b => (x, y, z, w, h, d, c) => { z *= flip; p.swap ? b.box(p.x + z, y, p.z + x, d, h, w, c) : b.box(p.x + x, y, p.z + z, w, h, d, c); };
      const P = on(B), E = on(G), pick = a => a[Math.floor(R() * a.length)];
      if (window.ApexHive && window.ApexHive.PROPS[p.kind]) { window.ApexHive.PROPS[p.kind]({ p, P, E, B, G, len, dep, H, R, pick, accent }); return; }
      switch (p.kind) {
        case 'desk': // 마주 보는 책상 + 칸막이 + 모니터
          P(0, 0.72, 0, len, 0.1, dep, '#c59a5f'); P(0, 0.72, 0, 0.12, 1.45, dep, '#5a6b86'); P(0, H / 2 + 0.05, 0, len, H - 0.1, 0.12, '#6c7f9c');
          [-1, 1].forEach(s => { P(s * (len / 2 - 0.06), 0.35, 0, 0.1, 0.7, dep, '#7a5a34'); [-1, 1].forEach(t => { P(s * len / 4, 1.12, t * 0.5, 0.95, 0.56, 0.08, '#20242c'); E(s * len / 4, 1.12, t * 0.56, 0.82, 0.44, 0.02, R() < 0.7 ? '#69d2ff' : '#1a2733'); P(s * len / 4, 0.8, t * 0.95, 0.7, 0.05, 0.25, '#2f3540'); }); }); break;
        case 'glass': P(0, 0.06, 0, len, 0.12, 0.22, '#30343c'); P(0, H - 0.05, 0, len, 0.1, 0.22, '#30343c'); [-1, 1].forEach(s => P(s * len / 2, H / 2, 0, 0.12, H, 0.22, '#30343c')); break;
        case 'planter': B.box(p.x, 0.35, p.z, p.w, 0.7, p.d, '#d8d2c2'); B.box(p.x, 0.72, p.z, p.w - 0.3, 0.06, p.d - 0.3, '#4a3423'); for (let i = 0; i < 7; i++) { const s = 0.5 + R() * 0.6; B.box(p.x + (R() - .5) * (p.w - .9), 0.9 + R() * 0.8, p.z + (R() - .5) * (p.d - .9), s, s, s, pick(['#3f8f3a', '#2f7436', '#58a545'])); } break;
        case 'sofa': { const c = pick(['#c2453a', '#3a6fc2', '#c98a2a']); P(0, 0.3, 0.1, len, 0.6, dep - 0.2, c); P(0, 0.55, -dep / 2 + 0.2, len, H + 0.1, 0.4, c); [-1, 1].forEach(s => P(s * (len / 2 - 0.18), 0.45, 0.05, 0.36, 0.9, dep - 0.1, '#2f2a2a')); break; }
        case 'pillar': B.box(p.x, p.h / 2, p.z, p.w, p.h, p.d, '#a9a294'); B.box(p.x, 0.4, p.z, p.w + 0.2, 0.8, p.d + 0.2, '#4c4a46'); G.box(p.x, 2.6, p.z, p.w + 0.06, 0.14, p.d + 0.06, accent); break;
        case 'vending': P(0, H / 2, 0, len, H, dep, pick(['#d23b30', '#2f6fd0', '#2c9e58'])); E(-0.2, H * .6, dep / 2 + 0.02, len * .58, H * .5, 0.04, '#eaf6ff'); P(-0.2, H * .16, dep / 2 + 0.02, len * .6, .28, 0.05, '#15171b'); for (let i = 0; i < 6; i++) P(-0.52 + (i % 3) * .32, H * .5 + Math.floor(i / 3) * .52, dep / 2 + 0.05, .16, .34, .04, pick(['#ffc815', '#ef4a35', '#2fae5a'])); break;
        case 'counter': P(0, H / 2 - 0.05, 0, len, H - 0.1, dep - 0.15, '#7d5b3c'); P(0, H - 0.05, 0, len + 0.1, 0.1, dep, '#ece4d2'); E(0, 0.12, dep / 2 - 0.05, len, 0.08, 0.04, accent); break;
        case 'cabinet': for (let i = -1; i <= 1; i++) { P(i * len / 3, H / 2, 0, len / 3 - .05, H, dep, '#7f8b99'); for (let j = 0; j < 4; j++) { P(i * len / 3, H * (.14 + j * .24), dep / 2 + .02, len / 3 - .2, H * .2, .03, '#98a5b4'); P(i * len / 3, H * (.14 + j * .24), dep / 2 + .05, .25, .05, .04, '#2a2f36'); } } break;
        case 'rack': P(0, H / 2, 0, len, H, dep, '#232a36'); [-1, 1].forEach(s => { for (let i = 0; i < Math.floor(len / 0.9); i++) for (let j = 0; j < 5; j++) if (R() < 0.75) E(-len / 2 + .5 + i * .9, .35 + j * .5, s * (dep / 2 + .015), .55, .07, .02, pick(['#00f5d4', '#38bdf8', '#4ade80', '#ffb02e'])); }); P(0, H + .04, 0, len + .08, .08, dep + .08, '#3c4656'); break;
        case 'ac': P(0, H / 2, 0, len, H, dep, '#c3ccd4'); P(0, H + .05, 0, len * .8, .1, dep * .8, '#39414b'); [-1, 1].forEach(s => P(0, H * .5, s * dep / 2, len * .7, H * .6, .05, '#4d5863')); break;
        case 'shelf': [-1, 1].forEach(s => [-1, 1].forEach(t => P(s * (len / 2 - .06), H / 2, t * (dep / 2 - .06), .12, H, .12, '#d9772b'))); [.12, 1.12, 2.12].forEach(y => { P(0, y, 0, len, .1, dep, '#4a5566'); let x = -len / 2 + .55; while (x < len / 2 - .4) { const w = .55 + R() * .6, h = .45 + R() * .38; if (R() < .86) P(x + w / 2 - .25, y + .05 + h / 2, (R() - .5) * .25, w, h, dep * .72, pick(['#b98b56', '#a97a45', '#c9a06b', '#5f7ea3'])); x += w + .12; } }); P(0, H - .04, 0, len, .08, dep, '#4a5566'); break;
        case 'boxes': { const n = H > 1.6 ? 2 : 1, h = H / n; for (let k = 0; k < n; k++) { const s = 1 - k * .16; B.box(p.x + (R() - .5) * .2 * k, h * (k + .5), p.z + (R() - .5) * .2 * k, p.w * s, h - .04, p.d * s, k % 2 ? '#a97a45' : '#8d6236'); B.box(p.x, h * (k + .5), p.z, p.w * s + .05, .14, p.d * s + .05, '#4e3519'); } break; }
        case 'table': P(0, H - .06, 0, len, .12, dep, '#8b5a34'); P(0, (H - .1) / 2, 0, len * .72, H - .12, dep * .4, '#4b3120'); for (let i = 0; i < Math.floor(len / 1.7); i++) [-1, 1].forEach(s => { P(-len / 2 + 1 + i * 1.7, H + .02, s * dep * .3, .5, .03, .36, '#f0ead8'); }); break;
        case 'screen': P(0, H / 2, -dep / 2 + .1, len, H, .16, '#1b1f27'); E(0, H * .58, -dep / 2 + .2, len - .3, H * .62, .03, accent); E(0, H * .58, -dep / 2 + .22, len - .6, H * .5, .03, '#0f1b2e'); for (let i = 0; i < 6; i++) E(-len / 2 + .7 + i * (len - 1.4) / 5, H * .4 + R() * .3, -dep / 2 + .24, .3, .25 + R() * .7, .03, accent); P(0, .35, 0, len * .8, .7, dep, '#343b47'); break;
        case 'bench': P(0, H - .05, 0, len, .1, dep, '#e6ecec'); P(0, (H - .1) / 2, 0, len - .2, H - .12, dep - .3, '#6f8790'); for (let i = 0; i < 6; i++) E((R() - .5) * (len - .8), H + .14, (R() - .5) * (dep - .7), .12, .28, .12, pick(['#4ade80', '#ff6ad5', '#ffd23f', '#5ac8ff'])); P(len * .3, H + .22, 0, .5, .44, .5, '#39424c'); break;
        case 'tank': B.cyl(p.x, .3, p.z, p.w * .5, .6, '#39424c'); G.cyl(p.x, H * .5, p.z, p.w * .38, H - 1, pick(['#49e08a', '#3fd0c0', '#7be04a'])); B.cyl(p.x, H * .5, p.z, p.w * .16, 1.3, '#2b4c3a'); B.cyl(p.x, H - .25, p.z, p.w * .5, .5, '#39424c'); [0, 1.57, 3.14, 4.71].forEach(a => B.box(p.x + Math.cos(a) * p.w * .43, H / 2, p.z + Math.sin(a) * p.w * .43, .1, H, .1, '#5d6975')); break;
        case 'machine': P(0, H * .42, 0, len, H * .84, dep, '#5a6a5c'); P(len * .2, H * .88, 0, len * .42, H * .24, dep * .7, '#3f4a42'); P(-len * .28, H * .92, 0, .5, H * .2, .5, '#8a4a2e'); [-1, 1].forEach(s => { P(0, H * .4, s * (dep / 2 + .03), len * .5, H * .4, .06, '#2b322d'); E(-len * .36, H * .6, s * (dep / 2 + .05), .3, .3, .05, '#ffb02e'); E(-len * .36, H * .42, s * (dep / 2 + .05), .3, .12, .05, '#ef4444'); }); P(0, .1, 0, len + .2, .2, dep + .2, '#e2b21c'); break;
        case 'pipes': [0, 1, 2].forEach(i => { const y = .3 + (i % 2) * .62, z = (i - 1) * dep * .3; P(0, y, z, len, .5, .5, ['#a8492f', '#8a939c', '#c59a2c'][i]); [-1, 0, 1].forEach(s => P(s * len * .33, y, z, .18, .62, .62, '#3b3f45')); }); if (H > 1.8) P(0, H - .3, -dep * .2, len, .45, .45, '#8a939c'); P(0, H * .4, 0, .3, H * .8, dep, '#3b3f45'); break;
        case 'books': P(0, H / 2, 0, len, H, dep * .25, '#4b3322'); [-1, 1].forEach(s => { P(s * (len / 2 - .05), H / 2, 0, .1, H, dep, '#5e4029'); [.08, .75, 1.42, 2.09, 2.75].forEach(y => P(0, y, s * dep * .3, len, .08, dep * .42, '#5e4029')); [.12, .79, 1.46, 2.13].forEach(y => { let x = -len / 2 + .15; while (x < len / 2 - .3) { const w = .25 + R() * .4, h = .36 + R() * .18; P(x + w / 2, y + h / 2, s * dep * .3, w - .03, h, dep * .3, pick(['#a63d2f', '#2f5d8a', '#c89b3c', '#3f7a4d', '#6b4a7d', '#d6cbb0'])); x += w; } }); }); break;
        case 'bed': P(0, .35, 0, len, .16, dep, '#8894a0'); P(0, .55, 0, len - .1, .26, dep - .1, '#f2f4f2'); P(-len * .36, .74, 0, .6, .16, dep * .7, '#ffffff'); P(len * .12, .7, 0, len * .55, .06, dep, '#4fa3a0'); P(-len / 2, .55, 0, .08, 1.0, dep, '#8894a0'); break;
      }
    }

    function buildZone(z) {
      const g = new THREE.Group(); root.add(g); zoneGroups.set(z.id, g);
      const W = new Bucket(), F = new Bucket(), P = new Bucket(), G = new Bucket(), C = new Bucket(), T = THEMES[z.theme] || {}, H = z.h, t = WALL_T, cx = z.cx, cz = z.cz, w = z.x1 - z.x0, d = z.z1 - z.z0;
      const Lq = new Bucket(), hive = T.hive ? window.ApexHive : null, accent = z.isHall && !hive ? '#7fd8ff' : `#${T.accent.toString(16).padStart(6, '0')}`, wallC = z.isHall && !hive ? '#8c9099' : T.color, R = rng(L.seed + (z.isHall ? 7919 + L.halls.indexOf(z) : z.id * 131));
      const ext = z.isHall ? 0 : t;
      F.box(cx, -0.1, cz, w + (z.isHall && z.alongX ? 0.02 : ext * 2), 0.2, d + (z.isHall && !z.alongX ? 0.02 : ext * 2), T.tint || '#ffffff', z.isHall ? 5 : 4);
      if (!T.sky) C.box(cx, H + 0.1, cz, w + ext * 2, 0.2, d + ext * 2, hive ? T.ceil : z.kind === 'boss' ? '#4a3a38' : '#aeb2b6');
      solid(cx, cz, w + 1, d + 1, -0.6, 0, { surf: T.floor === 'metal' ? 'metal' : (T.floor === 'wood' ? 'wood' : 'concrete'), collide: false }); const roof = T.sky ? H + 14 : H; solid(cx, cz, w + 1, d + 1, roof, roof + 0.6, { collide: false });
      const wall = (x, zz, ww, dd, y0 = 0) => { W.box(x, (y0 + H) / 2, zz, ww, H - y0, dd, wallC, 5.4); solid(x, zz, ww, dd, y0, H, { top: 60, extra: { isWall: true } }); };

      if (z.isHall) {
        if (z.alongX) [z.z0 - t / 2, z.z1 + t / 2].forEach(q => wall(cx, q, w, t)); else [z.x0 - t / 2, z.x1 + t / 2].forEach(q => wall(q, cz, t, d));
        const n = Math.max(1, Math.round(Math.max(w, d) / 6)); for (let i = 0; i < n; i++) { const k = (i + .5) / n; z.alongX ? G.box(z.x0 + w * k, H - .05, cz, 2, .1, .5, '#fff6dc') : G.box(cx, H - .05, z.z0 + d * k, .5, .1, 2, '#fff6dc'); if (hive && i % 2) break; }
        [-1, 1].forEach(s => (z.alongX ? G.box(cx, .1, cz + s * (DOOR_W / 2 - .03), w, .06, .04, accent) : G.box(cx + s * (DOOR_W / 2 - .03), .1, cz, .04, .06, d, accent)));
      } else {
        const gap = s => z.doors.filter(o => o.side === s).map(o => { const c = o.alongX ? o.z : o.x; return [c - DOOR_W / 2, c + DOOR_W / 2]; });
        [['N', z.z0 - t / 2], ['S', z.z1 + t / 2]].forEach(([s, q]) => cuts(z.x0 - t, z.x1 + t, gap(s)).forEach(([a, b]) => wall((a + b) / 2, q, b - a, t)));
        [['W', z.x0 - t / 2], ['E', z.x1 + t / 2]].forEach(([s, q]) => cuts(z.z0, z.z1, gap(s)).forEach(([a, b]) => wall(q, (a + b) / 2, t, b - a)));
        z.doors.forEach(o => { // 문 위 벽과 문틀 (색으로 문 종류를 알린다)
          o.alongX ? wall(o.x, o.z, t, DOOR_W, DOOR_H) : wall(o.x, o.z, DOOR_W, t, DOOR_H);
          const c = o.gate ? KEYS[o.gate].css : o.boss ? '#ff2a12' : (o.prize ? '#ffc815' : (o.elite ? '#c04dff' : '#38bdf8')), fr = t + .14;
          [-1, 1].forEach(s => (o.alongX ? P.box(o.x, DOOR_H / 2, o.z + s * (DOOR_W / 2 + .12), fr, DOOR_H, .3, '#2d3138') : P.box(o.x + s * (DOOR_W / 2 + .12), DOOR_H / 2, o.z, .3, DOOR_H, fr, '#2d3138')));
          o.alongX ? (P.box(o.x, DOOR_H + .15, o.z, fr, .34, DOOR_W + .5, '#2d3138'), G.box(o.x, DOOR_H + .15, o.z, fr + .06, .16, DOOR_W * .7, c)) : (P.box(o.x, DOOR_H + .15, o.z, DOOR_W + .5, .34, fr, '#2d3138'), G.box(o.x, DOOR_H + .15, o.z, DOOR_W * .7, .16, fr + .06, c));
        });
        // 천장등
        if (!hive) { const nx = Math.max(2, Math.round(w / 9)), nz = Math.max(2, Math.round(d / 9)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) G.box(z.x0 + (i + .5) * w / nx, H - .05, z.z0 + (j + .5) * d / nz, 2.6, .1, .8, z.kind === 'boss' ? '#ff8a5c' : (R() < .12 ? '#5b5a52' : '#fff6dc')); }
        // 이웃 방이 없는 바깥벽에는 도시 야경 창문
        const taken = (gx, gy) => L.rooms.some(r => r.gx === gx && r.gy === gy), wins = [];
        Object.entries(SIDES).forEach(([s, [dx, dz]]) => {
          if (hive || taken(z.gx + dx, z.gy + dz) || z.kind === 'boss' || z.kind === 'treasure') return; const horiz = dx === 0, len = horiz ? w : d, n = Math.floor(len / 6.5);
          for (let i = 0; i < n; i++) { const c = (i + .5) / n * len - len / 2, x = horiz ? cx + c : (dx < 0 ? z.x0 : z.x1) - dx * .03, zz = horiz ? (dz < 0 ? z.z0 : z.z1) - dz * .03 : cz + c; if (!z.props.some(p => p.wall === s && p.h > 1.9 && Math.abs((horiz ? p.x - x : p.z - zz)) < 3.6)) wins.push([x, zz, horiz ? (dz < 0 ? 0 : Math.PI) : (dx < 0 ? Math.PI / 2 : -Math.PI / 2)]); }
        });
        if (wins.length) { const geo = new THREE.PlaneGeometry(4.2, 2); trash.push(geo); wins.forEach(([x, zz, yaw]) => { const m = new THREE.Mesh(geo, cityMat()); m.position.set(x, 2.9, zz); m.rotation.y = yaw; g.add(m); }); }
        if (z.kind === 'boss' && !hive) for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; G.box(cx + Math.cos(a) * 7, .02, cz + Math.sin(a) * 7, .5, .03, .5, i % 2 ? '#ff3b1f' : '#7a1c10'); }

        z.props.forEach(p => {
          if (p.flat) { hive.drawPool(p, Lq, P, R); return; }
          drawProp(p, P, G, accent, R);
          if (p.ramp) { rampBox(p); return; }
          if (p.kind === 'glass') solid(p.x, p.z, p.w, p.d, 0, p.h, { surf: 'glass', visible: glassMat(), extra: { isGlass: true, destructible: true, hp: 18, maxHp: 18, zone: g } });
          else solid(p.x, p.z, p.w, p.d, 0, p.h, { surf: ['desk', 'table', 'books', 'boxes', 'counter', 'shelf'].includes(p.kind) ? 'wood' : (['pillar', 'planter'].includes(p.kind) ? 'concrete' : 'metal'), top: p.kind === 'pillar' ? 60 : p.h, extra: { isProp: true, step: !!p.step } });
        });
        if (physics) z.loose.forEach(o => {
          const barrel = o.kind === 'barrel', b = new Bucket();
          if (barrel) { b.cyl(0, 0, 0, .46, 1.26, '#d6322a'); [-.38, .38].forEach(y => b.cyl(0, y, 0, .49, .12, '#7a1712')); b.cyl(0, .02, 0, .475, .3, '#ffc815'); } else { b.box(0, 0, 0, 1.02, 1.02, 1.02, '#b07b42'); [[0, .46], [0, -.46]].forEach(([, y]) => b.box(0, y, 0, 1.08, .14, 1.08, '#6b4623')); }
          const m = b.mesh(propMat(), true, true); m.position.set(o.x, barrel ? .64 : .53, o.z); root.add(m);
          physics.registerRigidBody(barrel ? { mesh: m, pos: m.position, halfExtents: new THREE.Vector3(.46, .64, .46), radius: .48, mass: 22, restitution: .3, matType: 'metal', destructible: true, explosive: true, hp: 34, kind: 'barrel' } : { mesh: m, pos: m.position, halfExtents: new THREE.Vector3(.52, .52, .52), mass: 14, restitution: .3, matType: 'wood', destructible: true, hp: 46, kind: 'crate' });
        });
      }
      if (hive) { hive.decorate(z, { T, W, F, P, G, R, w, d, H, cx, cz, accent, DOOR_W, DOOR_H, solid, taken: s => z.doors && z.doors.some(o => o.side === s) }); const m = Lq.mesh(M('pool', () => hive.poolMaterial(canvasTex)), false, false); if (m) { m.userData.rank = 1; g.add(m); } }
      [W.mesh(wallMat(T.wallTex), false, true), F.mesh(floorMat(z.isHall && !hive ? 'hall' : T.floor), false, true), C.mesh(propMat(), false, false), P.mesh(propMat(), true, true), G.mesh(glowMat(), false, false)].forEach((m, i) => { if (m) { m.userData.rank = i === 3 ? 0 : 1; g.add(m); } });
    }

    function buildDoor(o) {
      const g = new THREE.Group(); g.position.set(o.x, 0, o.z); if (o.alongX) g.rotation.y = Math.PI / 2; root.add(g);
      const led = new THREE.MeshBasicMaterial({ color: 0x38e8c0 }), body = o.gate ? KEYS[o.gate].dark : o.boss ? '#5e1d17' : '#59636f'; trash.push(led);
      o.leaves = [-1, 1].map(s => {
        const b = new Bucket(); b.box(0, DOOR_H / 2, 0, DOOR_W / 2, DOOR_H, .22, body); b.box(0, DOOR_H * .5, 0, DOOR_W / 2 - .5, DOOR_H * .72, .27, o.gate ? KEYS[o.gate].mid : o.boss ? '#7d281f' : '#6f7b88'); b.box(0, .22, 0, DOOR_W / 2, .3, .28, '#e2b21c'); b.box(-s * (DOOR_W / 4 - .08), DOOR_H / 2, 0, .14, DOOR_H, .3, '#20242a');
        const m = b.mesh(propMat(), true, true), lg = new THREE.BoxGeometry(.12, 1.5, .32); trash.push(lg); const l = new THREE.Mesh(lg, led); l.position.set(-s * (DOOR_W / 4 - .32), DOOR_H * .55, 0); m.add(l); m.position.x = s * DOOR_W / 4; g.add(m); return m;
      });
      if (o.gate) { const m = plate(2.3, 2.3, 256, 256, drawLock), m2 = m.clone(); m.userData.redraw(KEYS[o.gate]); m.position.set(0, 1.9, .2); m2.position.set(0, 1.9, -.2); m2.rotation.y = Math.PI; o.lock = [m, m2]; g.add(m, m2); }
      o.shut = !!o.gate; o.led = led; o.group = g; o.open = 0; o.locked = false; o.near = false;
      o.box = solid(o.x, o.z, o.alongX ? .3 : DOOR_W, o.alongX ? DOOR_W : .3, 0, DOOR_H, { surf: 'metal', top: 60, extra: { isDoor: true, isWall: true } });
    }
    function stepDoor(o, dt) {
      const want = o.near && !o.locked && !o.shut ? 1 : 0; if (o.open !== want) o.open = want ? Math.min(1, o.open + dt * 4.5) : Math.max(0, o.open - dt * 6);
      o.leaves.forEach((m, i) => { m.position.x = (i ? 1 : -1) * (DOOR_W / 4 + o.open * (DOOR_W / 2 - .12)); m.visible = o.open < 1; });
      const pass = want === 1 && o.open > 0.45; if (o.box.broken !== pass) { o.box.broken = pass; o.box.mesh.position.y = pass ? -60 : DOOR_H / 2; o.box.mesh.updateMatrixWorld(true); }
      o.led.color.setHex(o.locked ? 0xff2a12 : o.shut ? KEYS[o.gate].hex : 0x38e8c0);
    }

    /* ---- 길 찾기 표시: 문마다 그 너머가 어디인지, 지나온 방인지 알리는 간판과 바닥 도장 ---- */
    function plate(w, h, W, H, draw, { flat = false } = {}) {
      const c = document.createElement('canvas'); c.width = W; c.height = H; const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 4;
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: flat, depthWrite: !flat, polygonOffset: flat, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), geo = new THREE.PlaneGeometry(w, h), m = new THREE.Mesh(geo, mat);
      trash.push(tex, mat, geo); m.userData.redraw = (...a) => { draw(c.getContext('2d'), W, H, ...a); tex.needsUpdate = true; }; return m;
    }
    function drawLock(g, W, H, K) { // 열쇠 문 가운데 붙는 자물쇠 판
      const ink = '#0d0b0a'; g.fillStyle = ink; g.beginPath(); g.arc(W / 2, H / 2, W * .48, 0, 7); g.fill(); g.fillStyle = K.css; g.beginPath(); g.arc(W / 2, H / 2, W * .41, 0, 7); g.fill(); g.fillStyle = ink; g.beginPath(); g.arc(W / 2, H * .4, W * .13, 0, 7); g.fill(); g.beginPath(); g.moveTo(W * .44, H * .42); g.lineTo(W * .56, H * .42); g.lineTo(W * .62, H * .74); g.lineTo(W * .38, H * .74); g.fill();
    }
    const FONT = "'Black Han Sans','Bangers',sans-serif";
    function fitText(g, text, x, y, size, max) { g.font = `${size}px ${FONT}`; const w = g.measureText(text).width; if (w > max) g.font = `${Math.floor(size * max / w)}px ${FONT}`; g.fillText(text, x, y); }
    // known: 지나온 방이면 초록 바탕에 이름, 아니면 어두운 바탕에 '미탐색'
    function drawSign(g, W, H, rm, known) {
      g.fillStyle = '#0d0b0a'; g.fillRect(0, 0, W, H); g.fillStyle = known ? '#1f9d55' : '#2b2f38'; g.fillRect(8, 8, W - 16, H - 16); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = known ? '#ffffff' : '#ffc815'; fitText(g, known ? `✔ ${rm.name}` : '? 미탐색', W / 2, H / 2 + 3, 74, W - 50);
    }
    function drawStamp(g, W, H, rm) { g.clearRect(0, 0, W, H); g.lineJoin = 'round'; g.lineCap = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle'; [['#0d0b0a', 40], ['#35e07f', 24]].forEach(([c, w]) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(W * .36, H * .3); g.lineTo(W * .46, H * .47); g.lineTo(W * .66, H * .12); g.stroke(); }); g.font = `76px ${FONT}`; g.lineWidth = 14; g.strokeStyle = '#0d0b0a'; g.strokeText('지나온 방', W / 2, H * .76); g.fillStyle = '#35e07f'; g.fillText('지나온 방', W / 2, H * .76); }
    function drawTitle(g, W, H, rm) { g.clearRect(0, 0, W, H); g.globalAlpha = .62; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = THEMES[rm.theme].color; fitText(g, rm.name, W / 2, H / 2, 200, W - 30); g.globalAlpha = 1; }
    let signs = [], stamps = [];
    function buildSigns() {
      signs = []; stamps = [];
      L.doors.forEach(o => {
        const yaw = Math.atan2(o.nx, o.nz), add = (target, m, out, y, ry) => { m.position.set(o.x + o.nx * out, y, o.z + o.nz * out); m.rotation.y = ry; zoneGroups.get(target).add(m); };
        const put = (rm, target, out, y, w, h, ry) => { const m = plate(w, h, 512, 128, drawSign); m.userData.redraw(rm, false); add(target, m, out, y, ry); signs.push({ id: rm.id, m, rm }); };
        put(L.rooms[o.roomId], o.hallId, .5, 3.45, 3.2, .8, yaw); // 복도 쪽: 이 문 안쪽 방
        put(L.rooms[o.toId], o.roomId, -.45, 4.58, 3.8, .95, yaw + Math.PI); // 방 쪽: 이 문으로 나가면 닿는 방
        const s = plate(3.6, 1.8, 512, 256, drawStamp, { flat: true }); s.userData.redraw(L.rooms[o.roomId]); s.rotation.order = 'YXZ'; s.rotation.x = -Math.PI / 2; add(o.roomId, s, -3.1, .035, yaw); s.visible = false; stamps.push({ id: o.roomId, m: s });
      });
      L.rooms.forEach(rm => { if (rm.kind === 'boss') return; const m = plate(13, 3.25, 1024, 256, drawTitle, { flat: true }), d = rm.doors[0]; m.userData.redraw(rm); m.rotation.order = 'YXZ'; m.rotation.set(-Math.PI / 2, Math.atan2(d.nx, d.nz), 0); m.position.set(rm.cx, .03, rm.cz); zoneGroups.get(rm.id).add(m); });
    }
    function markRoom(id) { signs.forEach(s => { if (s.id === id) s.m.userData.redraw(s.rm, true); }); stamps.forEach(s => { if (s.id === id) s.m.visible = true; }); }

    function buildArena({ arenaGroup, physicsWorld = null, seed = null, layout = undefined } = {}) {
      while (arenaGroup.children.length) arenaGroup.remove(arenaGroup.children[0]);
      if (physicsWorld && physicsWorld.clearWorld) physicsWorld.clearWorld();
      trash.splice(0).forEach(o => o.dispose()); boxes.length = 0; rayMeshes.length = 0; debris.length = 0; zoneGroups.clear();
      root = arenaGroup; physics = physicsWorld; L = generateLayout(seed === null ? (Math.random() * 0xffffffff) >>> 0 : seed, layout);
      const all = L.rooms.concat(L.halls); bounds = { minX: Math.min(...all.map(r => r.x0)) - 2, maxX: Math.max(...all.map(r => r.x1)) + 2, minZ: Math.min(...all.map(r => r.z0)) - 2, maxZ: Math.max(...all.map(r => r.z1)) + 2 }; bounds.width = bounds.maxX - bounds.minX; bounds.length = bounds.maxZ - bounds.minZ;
      all.forEach(buildZone); L.doors.forEach(buildDoor); buildSigns();
      // 조명 수가 바뀌면 셰이더를 다시 만들어야 하므로 두 개만 두고 플레이어가 있는 방으로 옮긴다
      dome = L.rooms.some(r => THEMES[r.theme].sky) ? window.ApexHive.skyDome(canvasTex, trash) : null; if (dome) root.add(dome);
      lights = [0, 1].map(() => { const l = new THREE.PointLight(0xffffff, 0.9, 34, 1.6); root.add(l); return l; }); zoneNow = null; focus(L.spawn, 1);
    }

    const inside = (z, x, zz, m = 0) => x >= z.x0 - m && x <= z.x1 + m && zz >= z.z0 - m && zz <= z.z1 + m;
    const getZoneAt = (x, z) => (L ? L.rooms.find(r => inside(r, x, z)) || L.halls.find(h => inside(h, x, z, WALL_T)) || null : null);
    function getRoomAt(x, z) { let b = null, bd = Infinity; L.rooms.forEach(r => { const d = Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1)); if (d < bd) { bd = d; b = r; } }); return b; }

    // 플레이어 위치에 맞춰 문을 열고, 문 너머 이웃까지만 그린다
    function focus(p, dt) {
      if (!L) return; const z = getZoneAt(p.x, p.z) || zoneNow || L.rooms[0]; if (dome) { dome.position.set(p.x, 0, p.z); dome.visible = true; }
      L.doors.forEach(o => { o.near = Math.abs(o.x - p.x) < 7 && Math.abs(o.z - p.z) < 7 && Math.hypot(o.x - p.x, o.z - p.z) < 5.6; stepDoor(o, dt); });
      if (z === zoneNow) return; zoneNow = z; const show = new Set([z.id]);
      for (let k = 0; k < 2; k++) L.halls.forEach(h => { if (show.has(h.id) || h.rooms.some(r => show.has(r))) { show.add(h.id); if (k === 0 || z.isHall) h.rooms.forEach(r => show.add(r)); } });
      // 가까운 것부터 그려야 가려진 픽셀의 무거운 음영 계산을 건너뛴다: 적·총(10 이하) → 이 방 소품 → 이 방 벽 → 이웃 방
      zoneGroups.forEach((g, id) => { g.visible = show.has(id); const near = id === z.id ? 11 : 13; g.children.forEach(m => { if (m.userData.rank !== undefined) m.renderOrder = near + m.userData.rank; }); }); L.doors.forEach(o => { o.group.visible = show.has(o.hallId); });
      const T = THEMES[z.theme] || {}, c = z.isHall && !T.hive ? 0x9fdcff : (T.light || T.accent), sx = z.isHall ? 0 : (z.x1 - z.x0) * .25, sz = z.isHall ? 0 : (z.z1 - z.z0) * .25;
      lights.forEach((l, i) => { l.color.setHex(c); l.position.set(z.cx + (i ? sx : -sx), z.h - 1.4, z.cz + (i ? sz : -sz)); l.intensity = T.glow || (z.kind === 'boss' ? 1.5 : 0.8); if (T.hive) l.position.y = Math.min(l.position.y, 6); l.distance = z.kind === 'boss' ? 46 : 32; });
    }

    /* ------------------------------ 이동·판정 ------------------------------ */
    function resolveCircleCollision(pos, radius, isCar = false, speed = 0, impulse = null, eyeHeight = 1.72) {
      let hitWall = false; const footY = Math.max(0, (pos.y || eyeHeight) - eyeHeight), headY = footY + Math.max(0.92, eyeHeight + 0.08);
      for (let iter = 0; iter < 3; iter++) {
        let moved = false;
        for (let i = 0; i < boxes.length; i++) {
          const b = boxes[i], dx = pos.x - b.cx, dz = pos.z - b.cz; if (b.broken || Math.abs(dx) > b.hx + radius || Math.abs(dz) > b.hz + radius || footY >= b.topY - 0.12 || headY <= b.baseY + 0.08 || (b.step && footY >= b.topY - 0.6) || (b.ramp && footY >= rampY(b, pos.x, pos.z) - 0.6)) continue;
          const nx = Math.max(-b.hx, Math.min(dx, b.hx)), nz = Math.max(-b.hz, Math.min(dz, b.hz)), ox = dx - nx, oz = dz - nz, q = ox * ox + oz * oz; if (q >= radius * radius) continue;
          hitWall = moved = true;
          if (q > 1e-6) { const d = Math.sqrt(q), k = (radius - d) / d; pos.x += ox * k; pos.z += oz * k; }
          else { const px = b.hx + radius - Math.abs(dx), pz = b.hz + radius - Math.abs(dz); if (px < pz) pos.x += Math.min(px, radius * 1.35) * (dx < 0 ? -1 : 1); else pos.z += Math.min(pz, radius * 1.35) * (dz < 0 ? -1 : 1); }
        }
        if (!moved) break;
      }
      if (L && !getZoneAt(pos.x, pos.z)) { // 어떤 이유로든 건물 밖으로 나가면 가장 가까운 방 안으로 되돌린다
        const all = L.rooms.concat(L.halls); let best = all[0], bd = Infinity; all.forEach(r => { const d = Math.hypot(Math.max(r.x0 - pos.x, 0, pos.x - r.x1), Math.max(r.z0 - pos.z, 0, pos.z - r.z1)); if (d < bd) { bd = d; best = r; } });
        pos.x = Math.max(best.x0 + 0.6, Math.min(best.x1 - 0.6, pos.x)); pos.z = Math.max(best.z0 + 0.6, Math.min(best.z1 - 0.6, pos.z)); hitWall = true;
      }
      return { hitWall, smashedCrate: false };
    }
    function moveCircleWithCollision(pos, dx, dz, radius = 0.48, eyeHeight = 1.72) {
      const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.18)); let hitWall = false;
      for (let s = 0; s < n; s++) { pos.x += dx / n; pos.z += dz / n; if (resolveCircleCollision(pos, radius, false, 0, null, eyeHeight).hitWall) hitWall = true; }
      return { hitWall };
    }
    // 경사로: 낮은 끝에서 높은 끝까지 높이가 고르게 오른다. 눈에는 계단으로 그린다
    const rampY = (b, x, z) => { const k = b.ramp, t = k[0] ? ((x - b.cx) * k[0] + b.hx) / (2 * b.hx) : ((z - b.cz) * k[1] + b.hz) / (2 * b.hz); return b.topY * Math.max(0, Math.min(1, t)); };
    function rampBox(p) {
      const [dx, dz] = p.ramp, n = 5; for (let i = 0; i < n; i++) { const t = (i + .5) / n - .5, h = p.h * (i + 1) / n; solid(p.x + dx * t * p.w, p.z + dz * t * p.d, dx ? p.w / n : p.w, dz ? p.d / n : p.d, 0, h, { surf: 'concrete', collide: false }); }
      boxes.push({ cx: p.x, cz: p.z, hx: p.w / 2, hz: p.d / 2, rad: Math.hypot(p.w, p.d) / 2, cos: 1, sin: 0, yaw: 0, baseY: 0, topY: p.h, matType: 'concrete', destructible: false, isGlass: false, isBreachWall: false, broken: false, hp: 1, maxHp: 1, mesh: null, isProp: true, ramp: p.ramp });
    }
    function getFloorHeightAt(x, z, footY = 0) {
      let y = 0; for (let i = 0; i < boxes.length; i++) { const b = boxes[i]; if (b.ramp) { if (Math.abs(x - b.cx) <= b.hx + 0.1 && Math.abs(z - b.cz) <= b.hz + 0.1) { const r = rampY(b, x, z); if (r > y && r <= footY + 0.75) y = r; } continue; } if (!b.isProp || b.topY > 4 || b.topY <= y || b.topY > footY + 0.58) continue; if (Math.abs(x - b.cx) <= b.hx + 0.1 && Math.abs(z - b.cz) <= b.hz + 0.1) y = b.topY; }
      return { y, onJumpLip: false };
    }
    function getCeilingHeightAt(x, z) { const r = getZoneAt(x, z); return r ? r.h + ((THEMES[r.theme] || {}).sky ? 12 : 0) : ROOM_H; }

    const shardGeo = new THREE.TetrahedronGeometry(0.16);
    function damageCoverMesh(mesh, dmg, hitPoint, hitDir = null) {
      const b = mesh && mesh.userData ? mesh.userData.coverBox : null; if (!b || b.broken || !b.destructible) return { destroyed: false, isGlass: false, isBreachWall: false };
      b.hp -= dmg; if (b.hp > 0) return { destroyed: false, isGlass: true, isBreachWall: false };
      b.broken = true; mesh.visible = false; const i = rayMeshes.indexOf(mesh); if (i >= 0) rayMeshes.splice(i, 1);
      for (let k = 0; k < 14; k++) { const m = new THREE.Mesh(shardGeo, glassMat()); m.position.set(b.cx + (Math.random() - .5) * b.hx * 2, 0.4 + Math.random() * (b.topY - .5), b.cz + (Math.random() - .5) * b.hz * 2); const v = new THREE.Vector3((Math.random() - .5) * 5, 1 + Math.random() * 3, (Math.random() - .5) * 5); if (hitDir) v.addScaledVector(hitDir, 4); root.add(m); debris.push({ m, v, life: 1.3 }); }
      return { destroyed: true, isGlass: true, isBreachWall: false };
    }
    function updateArena(dt) {
      if (matCache.pool) matCache.pool.userData.step(dt);
      for (let i = debris.length - 1; i >= 0; i--) { const d = debris[i]; d.life -= dt; d.v.y -= 14 * dt; d.m.position.addScaledVector(d.v, dt); d.m.rotation.x += dt * 9; if (d.m.position.y < 0.05) { d.m.position.y = 0.05; d.v.set(0, 0, 0); } if (d.life <= 0) { root.remove(d.m); debris.splice(i, 1); } }
    }

    const ZONE = { outside: false, radius: 9999, targetRadius: 9999, shrinking: false, timer: 0, phase: 1, maxShrunk: false, disabled: true, dps: 0 };
    return {
      isStage: true, ARENA_RADIUS: 200, MAP_WIDTH: 200, MAP_LENGTH: 200,
      buildArena, updateArena, focus, getBounds: () => bounds, setLength() {}, getEnemyTargetCount: () => 0, getSeed: () => (L ? L.seed : 0),
      getRooms: () => (L ? L.rooms : []), getHalls: () => (L ? L.halls : []), getDoors: () => (L ? L.doors : []), getRoomAt, getZoneAt, getSpawnSpots: () => [], getPlayerSpawn: () => L.spawn,
      markRoom, KEYS, openGate(key) { L.doors.forEach(o => { if (o.gate === key) { o.shut = false; if (o.lock) o.lock.forEach(m => { m.visible = false; }); } }); },
      hazardAt(x, z) { const r = getZoneAt(x, z); return (r && r.props && r.props.find(p => p.flat && x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1)) || null; },
      lockRoom(id, on) { L.doors.forEach(o => { if (o.roomId === id) o.locked = on; }); },
      resetBlueZone() {}, updateBlueZone: () => ZONE, getBlueZone: () => ZONE, getFloorHeightAt, getCeilingHeightAt, getJumpPads: () => [],
      checkJumpPadAt(x, z, footY = 0) { const r = getZoneAt(x, z), p = r && r.pads && r.pads.find(q => Math.hypot(q.x - x, q.z - z) < 1.15); return p && footY < 0.4 ? { launchVy: p.vy } : null; },
      resolveCircleCollision, moveCircleWithCollision, damageCoverMesh, getCoverBoxes: () => boxes, getRaycastMeshes: () => rayMeshes, getBreachWalls: () => [], breachWallsInRadius: () => []
    };
  }

  const api = { generateLayout, createDungeonSystem, THEMES, KEYS, DOOR_W };
  if (typeof window !== 'undefined') window.ApexDungeon = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
