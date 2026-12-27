#!/usr/bin/env node
// 적 모델 최적화 + 등록.
//   node tools/optimize-enemy.mjs <모델.glb> <id> [--role assault|rusher|sniper|heavy|all] [--credit "제작자 · 라이선스 · URL"]
// 원본은 건드리지 않는다. models/enemies/<id>/ 에 고·중·저 3단계를 만들고 models.json 에 등록한다.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const run = promisify(execFile);
const CLI = '@gltf-transform/cli@4.5.1';
const LEVELS = [ // 이름, 목표 삼각형, 허용 오차, 텍스처 크기
  ['high', 25000, 0.002, 1024], ['mid', 8000, 0.01, 512], ['low', 2000, 0.05, 256]
];
const ROLES = ['assault', 'rusher', 'sniper', 'heavy'];

const args = process.argv.slice(2), opts = {}, pos = [];
for (let i = 0; i < args.length; i++) args[i].startsWith('--') ? (opts[args[i].slice(2)] = args[++i]) : pos.push(args[i]);
const [input, id] = pos;
const fail = m => { console.error(m); process.exit(1); };
if (!input || !id) fail('사용법: node tools/optimize-enemy.mjs <모델.glb> <id> [--role assault|all] [--credit "..."]');
if (!/^[a-z0-9][a-z0-9_-]*$/.test(id)) fail('id 는 영문 소문자, 숫자, -, _ 만 쓸 수 있습니다.');
if (!/\.glb$/i.test(input)) fail('GLB 파일만 받습니다.');
if (opts.role && opts.role !== 'all' && !ROLES.includes(opts.role)) fail(`--role 은 ${ROLES.join(', ')}, all 중 하나입니다.`);

async function readGlb(file) {
  const b = await readFile(file);
  if (b.toString('ascii', 0, 4) !== 'glTF') fail(`${file}: GLB 형식이 아닙니다.`);
  return JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
}
const triangles = g => (g.meshes || []).reduce((s, m) => s + m.primitives.reduce((t, p) =>
  t + ((p.mode ?? 4) === 4 ? g.accessors[p.indices ?? p.attributes.POSITION].count / 3 : 0), 0), 0);

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'models/enemies', id), cfgPath = path.join(root, 'models/enemies/models.json');
const src = await readGlb(input), total = triangles(src);
if (!src.skins?.length) console.warn('경고: 뼈대(skin)가 없는 모델입니다. 움직일 수 없습니다. Mixamo 등에서 리깅이 필요합니다.');
console.log(`원본: 삼각형 ${Math.round(total).toLocaleString()} · 재질 ${src.materials?.length ?? 0} · 텍스처 ${src.images?.length ?? 0} · 동작 ${src.animations?.length ?? 0}`);

await mkdir(outDir, { recursive: true });
await run('npx', ['--yes', CLI, '--version']); // 병렬 실행 전에 한 번만 내려받는다
await Promise.all(LEVELS.map(([name, target, error, tex]) => run('npx', ['--yes', CLI, 'optimize', path.resolve(input), path.join(outDir, `${name}.glb`),
  '--compress', 'false', '--palette', 'false', '--instance', 'false', '--texture-compress', 'webp', '--texture-size', String(tex),
  '--simplify', String(total > target), '--simplify-ratio', String(Math.min(1, target / total)), '--simplify-error', String(error)
], { maxBuffer: 1 << 26 })));

for (const [name] of LEVELS) {
  const f = path.join(outDir, `${name}.glb`), g = await readGlb(f);
  console.log(`${name.padEnd(4)}: 삼각형 ${Math.round(triangles(g)).toLocaleString().padStart(7)} · 재질 ${g.materials?.length ?? 0} · ${((await stat(f)).size / 1e6).toFixed(2)}MB`);
}

const cfg = JSON.parse(await readFile(cfgPath, 'utf8'));
cfg.models[id] = { height: 1.82, yaw: 0, animations: [], ...cfg.models[id], lods: LEVELS.map(([n]) => `models/enemies/${id}/${n}.glb`) };
if (opts.credit) cfg.models[id].credit = opts.credit;
if (opts.role) for (const r of opts.role === 'all' ? ROLES : [opts.role]) cfg.roles[r] = { ...cfg.roles[r], model: id };
await writeFile(cfgPath, JSON.stringify(cfg, null, 2) + '\n');
console.log(`models.json 에 "${id}" 등록 완료${opts.role ? ` (역할: ${opts.role})` : ''}`);
