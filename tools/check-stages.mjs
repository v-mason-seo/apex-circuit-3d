// 스테이지 파일 검사: node tools/check-stages.mjs
// 이름을 잘못 적은 적·테마·공격, 빠진 값, 만들어지지 않는 맵을 게임을 켜기 전에 찾는다.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = fs.readdirSync(path.join(root, 'stages')).filter(f => /^stage-\d+\.js$/.test(f)).sort();
const box = { console }; box.window = box; vm.createContext(box);
for (const f of ['dungeon-map.js', 'hive-map.js', 'trail-map.js', 'arsenal.js', 'stages/registry.js', ...files.map(f => `stages/${f}`), 'boss-fight.js', 'stage-run.js', 'race-cars.js', 'race-physics.js', 'race-track.js', 'race-rules.js', 'race-ai.js', 'race-events.js', 'race-combat.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), box, { filename: f });

const errors = [], { generateLayout, THEMES } = box.ApexDungeon, FOES = box.ApexStageRun.FOES, PATTERNS = box.ApexBossFight.PATTERN_NAMES;
const demons = [...['demon-rig.js', 'hive-rig.js', 'trail-rig.js'].map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n').matchAll(/^    (\w+): (?:\{|\(\(\) =>)/gm)].map(m => m[1]);
files.forEach(f => { if (!html.includes(`stages/${f}`)) errors.push(`${f}: index.html 에 <script> 가 없습니다`); });
// 지프 스테이지(type: 'ride')는 3D 라이브러리 없이 볼 수 있게 소스에서 이름만 읽는다
const read = f => fs.readFileSync(path.join(root, f), 'utf8'), keysIn = (src, from, to) => [...src.slice(src.indexOf(from), src.indexOf(to, src.indexOf(from))).matchAll(/^    (\w+): +\{ mode/gm)].map(m => m[1]);
const RIDE_FOES = keysIn(read('ride-run.js'), 'const FOES = {', '\n  };'), RIDE_PATTERNS = [...read('ride-boss.js').match(/PATTERN_NAMES = \[(.*?)\]/)[1].matchAll(/'(\w+)'/g)].map(m => m[1]), RIDE_ITEMS = [...read('ride-guns.js').match(/const ITEMS = (.*)/)[1].matchAll(/(\w+): \{ name/g)].map(m => m[1]);
const RIDE_PROPS = [...read('ride-props.js').matchAll(/^    (\w+): +\{ name/gm)].map(m => m[1]);
const RIDE_EVENTS = [...read('ride-events.js').matchAll(/^    (\w+): +\{ name/gm)].map(m => m[1]);
function checkRide(s, bad, known) {
  ['name', 'blurb', 'goal', 'map', 'start', 'maxBombs', 'legs', 'drops', 'boss'].forEach(k => { if (s[k] === undefined) bad(`${k} 값이 없습니다`); });
  ['name', 'model', 'hp', 'scale', 'speed', 'hint', 'defeat', 'phases'].forEach(k => { if (s.boss[k] === undefined) bad(`boss.${k} 값이 없습니다`); });
  if (s.props) known(Object.keys(s.props.weight), RIDE_PROPS, '폭발물'); known([s.boss.model], demons, '악마 모델'); known(Object.keys(s.drops.weight), RIDE_ITEMS, '아이템');
  s.legs.forEach((g, i) => {
    known(Object.keys(g.foes), RIDE_FOES, '적'); if (g.elite) known([g.elite], RIDE_FOES, '적'); known(g.from, ['front', 'left', 'right'], '방향'); if (g.event) { known([g.event.kind], RIDE_EVENTS, '사건'); if ((g.event.kind === 'tower') !== (g.type === 'hold')) bad(`${i + 1}번째 구간: 무너지는 건물은 정차 구간에, 다른 사건은 달리는 구간에 넣어야 합니다`); }
    if (g.type === 'drive' ? !(g.len > 0 && g.speed > 0) : !(g.type === 'hold' && g.kills > 0)) bad(`${i + 1}번째 구간의 type·len·speed·kills 를 확인하세요`);
    if (g.type === 'hold' && (s.legs[i + 1] || {}).type !== 'drive') bad(`${i + 1}번째 정차 구간 뒤에는 달리는 구간이 있어야 합니다`);
  });
  s.boss.phases.forEach((p, i) => { known(Object.keys(p.patterns), RIDE_PATTERNS, '보스 공격'); known(p.call || [], RIDE_FOES, '적'); if (Object.keys(p.patterns).length < 2) bad(`${i + 1}단계 공격은 두 가지 이상이어야 합니다`); if (i && !(p.below < (s.boss.phases[i - 1].below ?? 1))) bad(`${i + 1}단계의 below 는 앞 단계보다 작아야 합니다`); });
}
// 레이싱 스테이지(type: 'race')는 다섯 차를 출발지에서 목적지까지 실제로 달리게 해 본다
function checkRace(s, bad) {
  ['name', 'blurb', 'goal', 'track', 'race'].forEach(k => { if (s[k] === undefined) bad(`${k} 값이 없습니다`); });
  const T = box.ApexRaceTrack.plan(s.track), { CARS } = box.ApexRaceCars, P = box.ApexRacePhysics;
  const inside = (v, what) => { if (!(v >= 0 && v <= T.L)) bad(`${what} ${v}m 가 코스(${Math.round(T.L)}m) 밖에 있습니다`); };
  T.jumps.forEach(j => inside(j.s + j.len, '점프대')); [...T.bridges, ...T.passes].forEach(b => { inside(b.s0, '다리·낭떠러지'); inside(b.s1, '다리·낭떠러지'); if (!(b.s1 > b.s0)) bad(`다리·낭떠러지 ${b.s0}m 의 끝이 시작보다 앞입니다`); });
  T.bridges.filter(b => b.hole).forEach(b => { if (!T.jumps.some(j => b.hole[0] - j.s - j.len >= 0 && b.hole[0] - j.s - j.len < 2)) bad(`끊긴 다리 ${b.hole[0]}m 바로 앞에 점프대가 없습니다`); });
  for (let q = 0; q < T.L; q += 2) if (Math.abs(T.bend(q)) > 1 / 9) { bad(`${q}m 지점의 커브가 너무 급합니다`); break; }
  // 경주 설정과 체크포인트
  const R = s.race, LEVEL = Object.keys(box.ApexRaceAI.LEVEL); ['limit', 'rejoin', 'level', 'lead', 'points', 'rivals'].forEach(k => { if (R[k] === undefined) bad(`race.${k} 값이 없습니다`); }); if (!LEVEL.includes(R.level)) bad(`모르는 난이도 "${R.level}"`); R.rivals.forEach(r => { if (!box.ApexRaceCars.get(r.car)) bad(`${r.name}: 모르는 차 "${r.car}"`); });
  T.checkpoints.forEach(c => { if (!(c > T.start && c < T.finish)) bad(`체크포인트 ${c}m 가 출발지와 목적지 사이에 있지 않습니다`); if (T.trail && c > T.trail.from && c < T.trail.to) bad(`체크포인트 ${c}m 를 지름길이 건너뜁니다`); if (T.onBridge(c)) bad(`체크포인트 ${c}m 가 다리 위에 있습니다`); }); if (errors.length) return;
  // 한 무리를 끝까지 달리게 한다. 떨어지거나 끼이면 게임처럼 마지막 체크포인트로 돌려보낸다
  const run = (list, rnd, limit) => {
    const race = box.ApexRaceRules.createRace({ track: T }), ev = box.ApexRaceEvents.createEvents(T, rnd), A = list.map((r, i) => { const c = P.createCar(box.ApexRaceCars.get(r.car), T), g = box.ApexRaceRules.grid(T, i, 0); P.place(c, T, g.s, g.d); return { c, e: race.add(c, { name: r.name }), d: box.ApexRaceAI.createDriver(c, T, { ...r, level: R.level, random: rnd }) }; }), cars = A.map(a => a.c);
    while (race.time < limit && A.some(a => !a.e.done)) { A.forEach(a => { a.c.ghost = Math.max(0, (a.c.ghost || 0) - 1 / 60); if (a.d.think(1 / 60, { cars, events: ev, gap: 0 })) { P.place(a.c, T, race.backTo(a.e), 0); a.c.ghost = 1.8; a.d.reset(); } P.advance(a.c, T, 1 / 60); a.c.ev = {}; }); P.bump(cars); ev.step(1 / 60, cars); race.step(1 / 60); }
    return A.filter(a => !a.e.done).map(a => a.e.name);
  };
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  run(R.rivals, rnd, R.limit).forEach(n => bad(`${n} 이(가) 제한 시간 ${R.limit}초 안에 목적지에 닿지 못했습니다`));
  CARS.forEach(c => run([{ car: c.id, name: c.name, nerve: 0 }], rnd, R.limit).forEach(n => bad(`${n} 이(가) 혼자 달려도 ${R.limit}초 안에 목적지에 닿지 못했습니다`)));
  { // 무게: 버스가 경주차를 옆에서 받으면 경주차만 멀리 밀려나야 한다
    const A = P.createCar(box.ApexRaceCars.get('bus'), T), B = P.createCar(box.ApexRaceCars.get('sport'), T), q = T.path(200, 0, {}); [A, B].forEach(c => P.place(c, T, 200)); A.x = q.x - 2 * Math.cos(q.h) * -1; A.z = q.z + 2 * Math.sin(q.h) * -1; A.vx = -Math.cos(q.h) * 8; A.vz = Math.sin(q.h) * 8; P.bump([A, B]);
    if (!(B.ev.bump > A.ev.bump * 5 && B.shove > 0 && !A.shove)) bad('버스에 받힌 경주차가 밀려나지 않습니다');
  }
  { // 전투: 꼬챙이가 옆에 붙은 추격자를 다치게 하고, 추격자는 앞지르더라도 내 둘레에 머물며, 가만히 있으면 내 차가 부서져야 한다
    const A = [null, ...R.rivals].map((r, i) => { const c = P.createCar(box.ApexRaceCars.get(r ? r.car : 'police'), T), g = box.ApexRaceRules.grid(T, i - 1, R.lead); P.place(c, T, g.s, g.d); return { car: c, me: !r, hunt: r && r.hunt, driver: box.ApexRaceAI.createDriver(c, T, { ...(r || { nerve: 0 }), level: R.level, random: rnd }) }; }), cars = A.map(a => a.car), [me, foe] = A, C = box.ApexRaceCombat.createCombat(T, R, rnd), ev = box.ApexRaceEvents.createEvents(T, rnd); C.reset(A);
    P.place(foe.car, T, me.car.s, 3); C.stab(); C.step(1 / 60); if (!(foe.hp < foe.max)) bad('꼬챙이가 옆에 붙은 추격자에게 닿지 않습니다'); P.place(foe.car, T, me.car.s + 9, 0); const hp = foe.hp; C.spike.wait = 0; C.stab(); C.step(1 / 60); if (foe.hp < hp) bad('꼬챙이가 앞에 있는 추격자에게 닿습니다');
    let far = 0, front = 0, n = 0; C.reset(A); for (; n < 60 * 90 && !me.dead && me.car.s < T.finish - 220; n++) { A.forEach(a => { const c = a.car; c.ghost = Math.max(0, (c.ghost || 0) - 1 / 60); if (a.gone) return; if (!a.dead && a.driver.think(1 / 60, { cars, events: ev, prey: a.me ? null : me.car, want: a.want || -12, ram: a.role === 'side' })) { if (a.me) { P.place(c, T, c.s, 0); c.ghost = 1; } else a.stuck = true; } P.advance(c, T, 1 / 60); }); P.bump(cars); ev.step(1 / 60, cars); C.step(1 / 60); cars.forEach(c => { c.ev = {}; }); A.forEach(a => { if (a.me || a.dead || a.gone) return; const d = a.car.s - me.car.s; if (d > 8) front++; if (d > C.AHEAD + 5) far++; }); }
    if (!front) bad('추격자가 한 번도 앞지르지 않습니다'); if (far > 30) bad('추격자가 내 차보다 너무 멀리 앞서 갑니다'); if (!(me.hp < me.max)) bad('추격자가 내 차에 피해를 주지 못합니다');
  }
  { // 추락: 다리 옆으로 나간 차는 떨어져야 한다
    const b = T.bridges[0]; if (b) { const c = P.createCar(box.ApexRaceCars.get('police'), T), q = T.path((b.s0 + b.s1) / 2, 0, {}); P.place(c, T, (b.s0 + b.s1) / 2); c.vx = -Math.cos(q.h) * 24; c.vz = Math.sin(q.h) * 24; let fell = false; for (let i = 0; i < 300; i++) { P.advance(c, T, 1 / 60); fell = fell || c.falling; } if (!fell) bad('다리 옆으로 나간 차가 떨어지지 않습니다'); }
  }
}
// 야외 길(map.kind: 'trail'): 구역 이름표를 확인하고, 입구에서 보스까지 걸어갈 수 있는지 300번 만들어 본다
function checkTrail(s, bad, known) {
  const T = box.ApexTrail, A = s.map.areas, n = A.length, ITEMS = [...read('stage-items.js').matchAll(/^    (\w+): +\{ name/gm)].map(m => m[1]);
  known(A.map(a => a.set), Object.keys(T.SETS), '구역 소품'); known(A.map(a => a.kind), ['start', 'combat', 'elite', 'rest', 'boss'], '구역 종류'); known(A.map(a => a.gate).filter(Boolean), ['thorn', 'storm'], '장애물'); known(A.map(a => a.item).filter(Boolean), ITEMS, '강화 아이템');
  if (A[0].kind !== 'start' || A[n - 1].kind !== 'boss' || A.filter(a => a.kind === 'boss').length !== 1) bad('첫 구역은 start, 마지막 구역은 boss 여야 합니다'); if (A.some(a => a.gate && a.kind !== 'combat' && a.kind !== 'elite')) bad('장애물은 전투 구역에만 둘 수 있습니다'); if (A.some(a => a.kind === 'elite' && !a.gate)) bad('정예 구역에는 gate 가 있어야 합니다');
  if (!s.look || !s.look.to) bad('look.to 값이 없습니다'); if (!(s.map.dry && s.map.dry[0] < s.map.dry[1] && s.map.dry[1] < n)) bad('map.dry 를 확인하세요'); const fights = A.filter(a => a.kind === 'combat' || a.kind === 'elite').length;
  for (let d = 1; d <= fights; d++) if (!Object.values(s.foes.pool).some(p => p.from <= d && !(p.to < d))) bad(`깊이 ${d} 에 나올 적이 없습니다`); if (errors.length) return;
  for (let seed = 1; seed <= 300; seed++) { const L = T.plan(seed, s.map); L.rooms.forEach(r => { if (r.free.length < 40) bad(`시드 ${seed}: ${r.name} 에 빈 자리가 모자랍니다`); if (!T.walkable(L, r)) bad(`시드 ${seed}: ${r.name} 을(를) 지나갈 수 없습니다`); r.items.forEach(i => { if (i.x < L.leftAt(-i.z) || i.x > L.rightAt(-i.z)) bad(`시드 ${seed}: 길 밖에 아이템이 있습니다`); }); }); L.halls.forEach(h => { for (let v = h.s0; v <= h.s1; v++) if (L.rightAt(v) - L.leftAt(v) < 8) bad(`시드 ${seed}: 고갯길이 너무 좁습니다`); }); }
}
for (const s of box.ApexStages.list()) {
  const bad = m => errors.push(`스테이지 ${s.no}: ${m}`), known = (names, all, what) => names.filter(n => !all.includes(n)).forEach(n => bad(`모르는 ${what} "${n}"`));
  if (s.type === 'ride') { checkRide(s, bad, known); continue; }
  if (s.type === 'race') { checkRace(s, bad); continue; }
  ['name', 'blurb', 'goal', 'bag', 'map', 'foes', 'loot', 'boss'].forEach(k => { if (s[k] === undefined) bad(`${k} 값이 없습니다`); });
  ['name', 'model', 'hp', 'scale', 'hint', 'find', 'defeat', 'phases'].forEach(k => { if (s.boss[k] === undefined) bad(`boss.${k} 값이 없습니다`); });
  const trail = s.map.kind === 'trail'; if (!trail) known(s.map.themes, Object.keys(THEMES), '방 테마'); known(Object.keys(s.foes.pool), Object.keys(FOES), '적');
  known([s.boss.model, s.foes.elite.kind], demons, '악마 모델');
  if (!Object.values(s.foes.pool).some(p => p.from <= 1)) bad('첫 방(깊이 1)에 나올 적이 없습니다');
  const KINDS = [...read('enemy-ai.js').matchAll(/^    (\w+): +\{ label/gm)].map(m => m[1]), GATES = s.map.gates || []; known(Object.keys(s.foes.pool).concat(s.foes.elite.kind), KINDS, '적 행동(enemy-ai.js)');
  if (s.foes.rigs) { known(Object.keys(s.foes.rigs), demons, '악마 모델'); Object.keys(s.foes.pool).forEach(k => { if (!demons.includes(k)) bad(`foes.rigs 를 쓰는 스테이지의 적 "${k}" 은(는) 코드로 만든 모델이어야 합니다`); }); }
  known(Object.values(s.map.special || {}), Object.keys(THEMES), '방 테마'); known(GATES.map(g => g.key), Object.keys(box.ApexDungeon.KEYS), '열쇠 색');
  if (s.loot.guns) known(Object.keys(s.loot.guns), ['0', '1', '2', '3', '4', ...box.ApexArsenal.CATALOG.map(w => String(w.id))], '총 번호');
  s.boss.phases.forEach((p, i) => {
    known(Object.keys(p.patterns), PATTERNS, '보스 공격'); known(p.call || [], Object.keys(FOES), '적');
    if (i && !(p.below < (s.boss.phases[i - 1].below ?? 1))) bad(`${i + 1}단계의 below 는 앞 단계보다 작아야 합니다`);
  });
  if (errors.length) continue;
  if (trail) { checkTrail(s, bad, known); continue; }
  for (let seed = 1; seed <= 300; seed++) {
    const L = generateLayout(seed, s.map), boss = L.rooms.filter(r => r.kind === 'boss');
    if (boss.length !== 1 || boss[0].doors.length !== 1) bad(`시드 ${seed}: 보스방이 잘못 놓였습니다`);
    // 열쇠 문: 문을 잠근 채로 걸어갈 수 있는 곳에 그 문의 열쇠가 있어야 하고, 열쇠를 모두 모으기 전에는 보스방에 닿지 않아야 한다
    if (GATES.length) {
      const keys = new Set(), reach = () => { const seen = new Set([0]), q = [0]; while (q.length) { const r = q.pop(); L.doors.filter(d => d.roomId === r && (!d.gate || keys.has(d.gate))).forEach(d => { if (!seen.has(d.toId)) { seen.add(d.toId); q.push(d.toId); } }); } return seen; };
      GATES.forEach(g => { const R = reach(); if (R.has(boss[0].id)) bad(`시드 ${seed}: ${g.key} 문을 열지 않아도 보스방에 갈 수 있습니다`); if (!L.rooms.some(r => r.key === g.key && R.has(r.id))) bad(`시드 ${seed}: ${g.key} 열쇠에 닿을 수 없습니다`); keys.add(g.key); }); if (reach().size !== L.rooms.length) bad(`시드 ${seed}: 열쇠를 다 모아도 갈 수 없는 방이 있습니다`);
      L.rooms.forEach(r => (r.items || []).forEach(i => { if (i.x < r.x0 || i.x > r.x1 || i.z < r.z0 || i.z > r.z1) bad(`시드 ${seed}: 방 밖에 아이템이 있습니다`); }));
    }
    if (L.rooms.some(r => r.free.length < 40 || !r.doors.length)) bad(`시드 ${seed}: 들어갈 수 없는 방이 있습니다`);
  }
}
// 이야기 대본(stages/story.js): 인물, 이름 카드, 장면과 카메라, 무전 이름
vm.runInContext(read('stages/story.js'), box, { filename: 'stages/story.js' });
{
  const D = box.ApexStoryData, src = read('story-scenes.js'), body = src.slice(src.indexOf('const SCENES = {'), src.indexOf('진행 ---')), marks = [...body.matchAll(/^      (\w+)(?:\(\) \{|: Object)/gm)], VIEWS = {};
  marks.forEach((m, i) => { VIEWS[m[1]] = [...body.slice(m.index, marks[i + 1] ? marks[i + 1].index : undefined).matchAll(/(\w+): \{ from:/g)].map(v => v[1]); });
  const cues = ['stage-run.js', 'trail-run.js', 'stage-items.js', 'race-run.js'].flatMap(f => [...read(f).matchAll(/ApexStory\.cue\(([^)]*)\)/g)].flatMap(m => [...m[1].matchAll(/'(\w+)'/g)].map(v => v[1])));
  Object.entries(D.stages).forEach(([no, s]) => {
    const bad = m => errors.push(`이야기 ${no}장: ${m}`), st = box.ApexStages.get(+no); if (!st) { bad('같은 번호의 스테이지가 없습니다'); return; }
    const say = ([w, t]) => { if (!['narr', 'me', 'pal'].includes(w) && !D.cast[w]) bad(`모르는 인물 "${w}"`); if (typeof t !== 'string' && !(t && t.east && t.west)) bad(`${w} 의 대사에 east 나 west 가 없습니다`); };
    [...s.intro, ...s.outro, ...(s.boss ? [s.boss] : [])].forEach(q => { if (!VIEWS[q.scene]) bad(`모르는 장면 "${q.scene}"`); else if (!VIEWS[q.scene].includes(q.view)) bad(`장면 ${q.scene} 에 카메라 "${q.view}" 가 없습니다`); if (q.card && !['me', 'pal'].includes(q.card) && !D.cards[q.card]) bad(`모르는 이름 카드 "${q.card}"`); if (q !== s.boss && !(q.lines || []).length) bad(`장면 ${q.scene} 에 대사가 없습니다`); (q.lines || []).forEach(say); });
    Object.entries(s.radio || {}).forEach(([k, line]) => { say(line); if (st.type === 'ride' ? !(/^leg\d+$/.test(k) && st.legs[+k.slice(3)]) : !cues.includes(k)) bad(`부르는 곳이 없는 무전 "${k}"`); });
  });
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`스테이지 ${files.length}개 이상 없음 (건물과 야외 스테이지는 맵 300개씩 생성, 레이싱은 차 5종의 완주, 추격자끼리의 경주, 무게에 따른 충돌, 추락, 추격전의 총격·꼬챙이 확인)`);
