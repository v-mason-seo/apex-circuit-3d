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
for (const f of ['dungeon-map.js', 'stages/registry.js', ...files.map(f => `stages/${f}`), 'boss-fight.js', 'stage-run.js', 'race-cars.js', 'race-physics.js', 'race-track.js', 'race-rules.js', 'race-ai.js', 'race-events.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), box, { filename: f });

const errors = [], { generateLayout, THEMES } = box.ApexDungeon, FOES = box.ApexStageRun.FOES, PATTERNS = box.ApexBossFight.PATTERN_NAMES;
const demons = [...fs.readFileSync(path.join(root, 'demon-rig.js'), 'utf8').matchAll(/^    (\w+): (?:\{|\(\(\) =>)/gm)].map(m => m[1]);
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
// 레이싱 스테이지(type: 'race')는 다섯 차를 실제로 한 바퀴 돌려 본다
function checkRace(s, bad) {
  ['name', 'blurb', 'goal', 'track', 'race'].forEach(k => { if (s[k] === undefined) bad(`${k} 값이 없습니다`); });
  const T = box.ApexRaceTrack.plan(s.track), { CARS, TUNE } = box.ApexRaceCars, P = box.ApexRacePhysics, p = {};
  T.jumps.forEach((j, i) => { if (!(j.s >= 0 && j.s + j.len < T.L)) bad(`${i + 1}번째 점프대가 트랙 길이(${Math.round(T.L)}m) 밖에 있습니다`); });
  for (let q = 0; q < T.L; q += 2) if (Math.abs(T.bend(q)) > 1 / 9) { bad(`${q}m 지점의 커브가 너무 급합니다`); break; }
  // 경주 설정과 체크포인트
  const R = s.race, LEVEL = Object.keys(box.ApexRaceAI.LEVEL); ['laps', 'limit', 'clear', 'level', 'grid', 'points', 'rivals'].forEach(k => { if (R[k] === undefined) bad(`race.${k} 값이 없습니다`); }); if (!LEVEL.includes(R.level)) bad(`모르는 난이도 "${R.level}"`); R.rivals.forEach(r => { if (!box.ApexRaceCars.get(r.car)) bad(`${r.name}: 모르는 차 "${r.car}"`); }); if (!(R.grid >= 0 && R.grid <= R.rivals.length)) bad('race.grid 는 0 에서 상대 수 사이여야 합니다');
  T.checkpoints.forEach(c => { if (!(c > 0 && c < T.L)) bad(`체크포인트 ${c}m 가 트랙 밖에 있습니다`); if (T.trail && c > T.trail.from && c < T.trail.to) bad(`체크포인트 ${c}m 를 지름길이 건너뜁니다`); }); if (errors.length) return;
  { // 상대끼리 실제로 경주시킨다. 모두 제한 시간 안에 들어와야 한다
    let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, race = box.ApexRaceRules.createRace({ track: T, laps: R.laps }), ev = box.ApexRaceEvents.createEvents(T, rnd), A = R.rivals.map((r, i) => { const c = P.createCar(box.ApexRaceCars.get(r.car), T), g = box.ApexRaceRules.grid(T, i); P.place(c, T, g.s, g.d); return { c, e: race.add(c, { name: r.name }), d: box.ApexRaceAI.createDriver(c, T, { ...r, level: R.level, random: rnd }) }; }), cars = A.map(a => a.c);
    while (race.time < R.limit && A.some(a => !a.e.done)) { A.forEach(a => { a.c.ghost = Math.max(0, (a.c.ghost || 0) - 1 / 60); if (a.d.think(1 / 60, { cars, events: ev, gap: 0 })) { P.place(a.c, T, race.backTo(a.e), 0); a.c.ghost = 1.8; a.d.reset(); } P.advance(a.c, T, 1 / 60); a.c.ev = {}; }); P.bump(cars); ev.step(1 / 60, cars); race.step(1 / 60); }
    A.forEach(a => { if (!a.e.done) bad(`${a.e.name} 이(가) 제한 시간 ${R.limit}초 안에 완주하지 못했습니다`); });
  }
  CARS.forEach(spec => {
    const c = P.createCar(spec, T); let t = 0, gone = 0, last = c.s;
    for (; t < 90 && gone < T.L; t += 1 / 60) {
      T.path(c.s + 8 + c.vf * 0.45, 0, p); const a = Math.atan2(p.x - c.x, p.z - c.z) - c.h; let k = 0.001; for (let q = 4; q < 50; q += 4) k = Math.max(k, Math.abs(T.bend(c.s + q)));
      const lim = Math.sqrt(TUNE.grip(spec.grip) / k) * 0.95; c.input.steer = Math.max(-1, Math.min(1, -Math.atan2(Math.sin(a), Math.cos(a)) * 3)); c.input.gas = c.vf < lim ? 1 : 0; c.input.brake = c.vf > lim + 4 ? 1 : 0;
      P.advance(c, T, 1 / 60); let d = c.s - last; if (d < -T.L / 2) d += T.L; else if (d > T.L / 2) d -= T.L; gone += d; last = c.s;
    }
    if (!(gone >= T.L)) bad(`${spec.name}이(가) 90초 안에 한 바퀴를 돌지 못했습니다 (${Math.round(gone)}/${Math.round(T.L)}m)`);
  });
}
for (const s of box.ApexStages.list()) {
  const bad = m => errors.push(`스테이지 ${s.no}: ${m}`), known = (names, all, what) => names.filter(n => !all.includes(n)).forEach(n => bad(`모르는 ${what} "${n}"`));
  if (s.type === 'ride') { checkRide(s, bad, known); continue; }
  if (s.type === 'race') { checkRace(s, bad); continue; }
  ['name', 'blurb', 'goal', 'bag', 'map', 'foes', 'loot', 'boss'].forEach(k => { if (s[k] === undefined) bad(`${k} 값이 없습니다`); });
  ['name', 'model', 'hp', 'scale', 'hint', 'find', 'defeat', 'phases'].forEach(k => { if (s.boss[k] === undefined) bad(`boss.${k} 값이 없습니다`); });
  known(s.map.themes, Object.keys(THEMES), '방 테마'); known(Object.keys(s.foes.pool), Object.keys(FOES), '적');
  known([s.boss.model, s.foes.elite.kind], demons, '악마 모델');
  if (!Object.values(s.foes.pool).some(p => p.from <= 1)) bad('첫 방(깊이 1)에 나올 적이 없습니다');
  s.boss.phases.forEach((p, i) => {
    known(Object.keys(p.patterns), PATTERNS, '보스 공격'); known(p.call || [], Object.keys(FOES), '적');
    if (i && !(p.below < (s.boss.phases[i - 1].below ?? 1))) bad(`${i + 1}단계의 below 는 앞 단계보다 작아야 합니다`);
  });
  if (errors.length) continue;
  for (let seed = 1; seed <= 300; seed++) {
    const L = generateLayout(seed, s.map), boss = L.rooms.filter(r => r.kind === 'boss');
    if (boss.length !== 1 || boss[0].doors.length !== 1) bad(`시드 ${seed}: 보스방이 잘못 놓였습니다`);
    if (L.rooms.some(r => r.free.length < 40 || !r.doors.length)) bad(`시드 ${seed}: 들어갈 수 없는 방이 있습니다`);
  }
}
// 이야기 대본(stages/story.js): 인물, 이름 카드, 장면과 카메라, 무전 이름
vm.runInContext(read('stages/story.js'), box, { filename: 'stages/story.js' });
{
  const D = box.ApexStoryData, src = read('story-scenes.js'), body = src.slice(src.indexOf('const SCENES = {'), src.indexOf('진행 ---')), marks = [...body.matchAll(/^      (\w+)(?:\(\) \{|: Object)/gm)], VIEWS = {};
  marks.forEach((m, i) => { VIEWS[m[1]] = [...body.slice(m.index, marks[i + 1] ? marks[i + 1].index : undefined).matchAll(/(\w+): \{ from:/g)].map(v => v[1]); });
  const cues = ['stage-run.js', 'race-run.js'].flatMap(f => [...read(f).matchAll(/ApexStory\.cue\(([^)]*)\)/g)].flatMap(m => [...m[1].matchAll(/'(\w+)'/g)].map(v => v[1])));
  Object.entries(D.stages).forEach(([no, s]) => {
    const bad = m => errors.push(`이야기 ${no}장: ${m}`), st = box.ApexStages.get(+no); if (!st) { bad('같은 번호의 스테이지가 없습니다'); return; }
    const say = ([w, t]) => { if (!['narr', 'me', 'pal'].includes(w) && !D.cast[w]) bad(`모르는 인물 "${w}"`); if (typeof t !== 'string' && !(t && t.east && t.west)) bad(`${w} 의 대사에 east 나 west 가 없습니다`); };
    [...s.intro, ...s.outro, ...(s.boss ? [s.boss] : [])].forEach(q => { if (!VIEWS[q.scene]) bad(`모르는 장면 "${q.scene}"`); else if (!VIEWS[q.scene].includes(q.view)) bad(`장면 ${q.scene} 에 카메라 "${q.view}" 가 없습니다`); if (q.card && !['me', 'pal'].includes(q.card) && !D.cards[q.card]) bad(`모르는 이름 카드 "${q.card}"`); if (q !== s.boss && !(q.lines || []).length) bad(`장면 ${q.scene} 에 대사가 없습니다`); (q.lines || []).forEach(say); });
    Object.entries(s.radio || {}).forEach(([k, line]) => { say(line); if (st.type === 'ride' ? !(/^leg\d+$/.test(k) && st.legs[+k.slice(3)]) : !cues.includes(k)) bad(`부르는 곳이 없는 무전 "${k}"`); });
  });
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`스테이지 ${files.length}개 이상 없음 (건물 스테이지는 맵 300개씩 생성, 레이싱은 차 5종 한 바퀴 주행과 상대끼리의 경주 확인)`);
