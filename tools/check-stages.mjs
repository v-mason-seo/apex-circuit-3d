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
for (const f of ['dungeon-map.js', 'stages/registry.js', ...files.map(f => `stages/${f}`), 'boss-fight.js', 'stage-run.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), box, { filename: f });

const errors = [], { generateLayout, THEMES } = box.ApexDungeon, FOES = box.ApexStageRun.FOES, PATTERNS = box.ApexBossFight.PATTERN_NAMES;
const demons = [...fs.readFileSync(path.join(root, 'demon-rig.js'), 'utf8').matchAll(/^    (\w+): (?:\{|\(\(\) =>)/gm)].map(m => m[1]);
files.forEach(f => { if (!html.includes(`stages/${f}`)) errors.push(`${f}: index.html 에 <script> 가 없습니다`); });
for (const s of box.ApexStages.list()) {
  const bad = m => errors.push(`스테이지 ${s.no}: ${m}`), known = (names, all, what) => names.filter(n => !all.includes(n)).forEach(n => bad(`모르는 ${what} "${n}"`));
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
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`스테이지 ${files.length}개 이상 없음 (맵 300개씩 생성 확인)`);
