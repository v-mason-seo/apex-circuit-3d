/* STAGE 5 — 정글과 사막. 방과 문 없이 길 하나를 앞으로 나아가는 야외 스테이지. 값의 뜻은 stage-01.js, stage-04.js 와 같고 여기에만 있는 값은 주석으로 적는다. */
window.ApexStages.add({
  no: 5,
  name: '정글과 사막',
  blurb: '정글을 뚫고 사막 끝의 왕좌까지, 멈추지 말고 앞으로 나아가세요',
  goal: '정글을 지나 사막 끝의 왕좌까지 나아가세요',
  bag: 4,
  blastJump: true,
  knifeHeal: 20,

  guard: { hurt: 1.1, hurtPerDepth: 0.07, absorb: 0.5, fightRegen: 0, drain: 3, levelHeal: 20 },

  // 야외 길 (trail-map.js). 구역은 적은 순서대로 이어지고, 사이는 고갯길이 잇는다
  map: {
    kind: 'trail',
    dry: [4, 6], // 땅이 마르기 시작하는 구역과 다 마르는 구역 (0부터 센 번호)
    areas: [
      { name: '추락 지점',        kind: 'start',  set: 'grove',  len: 34, half: 15 },
      { name: '덩굴 숲',          kind: 'combat', set: 'grove',  len: 54, half: 20 },
      { name: '안개 늪',          kind: 'combat', set: 'marsh',  len: 58, half: 23, bog: 4, item: 'mega' },
      { name: '버려진 야영지',    kind: 'rest',   set: 'grove',  len: 30, half: 14 },
      { name: '이끼 신전',        kind: 'elite',  set: 'ruins',  len: 58, half: 23, gate: 'thorn', item: 'quad' }, // gate: 모두 처치해야 걷히는 장애물
      { name: '마른 숲',          kind: 'combat', set: 'scrub',  len: 54, half: 21, item: 'haste' },
      { name: '오아시스',         kind: 'rest',   set: 'oasis',  len: 32, half: 16 },
      { name: '거인의 뼈 무덤',   kind: 'combat', set: 'bones',  len: 58, half: 24, item: 'mega' },
      { name: '고철 사구',        kind: 'combat', set: 'wrecks', len: 58, half: 23, item: 'armor' },
      { name: '붉은 첨탑',        kind: 'combat', set: 'spires', len: 58, half: 23, gate: 'storm', item: 'quad' },
      { name: '전갈의 왕좌',      kind: 'boss',   set: 'arena',  len: 62, half: 29 }
    ]
  },

  // to: 사막에 닿았을 때의 빛. 나아가는 동안 서서히 바뀐다
  look: {
    fog: 0x8fb890, back: 0x8fb890, density: 0.0105, exposure: 1.02, bloom: 0.26, hemi: [0xdcf0d0, 0x4a5a34, 0.62], sun: [0xfff0c4, 1.05], music: 0.94,
    to: { fog: 0xe0a870, density: 0.0072, exposure: 1.04, hemi: [0xffe6c8, 0x8a5a3a, 0.58], sun: [0xffe0b0, 0.98] }
  },

  foes: {
    base: 7, perDepth: 1.2, waveSize: 8, hpPerDepth: 0.2,
    hpMul: { rusher: 1.6, assault: 1.7, heavy: 1.25 },
    rigs: { raptor: 6, bloom: 3, mite: 3, wasp: 3, scorp: 4, burrower: 2, spitter: 2, storm: 1, golem: 1 },
    pool: { // to: 마지막으로 나오는 깊이
      raptor:   { from: 1, to: 4, weight: 5 },
      bloom:    { from: 1, to: 3, weight: 2.4 },
      mite:     { from: 2, weight: 1.3 },
      wasp:     { from: 2, weight: 1.8 },
      scorp:    { from: 4, weight: 3.6 },
      spitter:  { from: 5, weight: 1.2 },
      burrower: { from: 4, weight: 1.6 },
      storm:    { from: 6, weight: 0.7 }
    },
    elite: { kind: 'golem', hp: 2600, label: '★ 정예 이끼 거상' }
  },

  loot: {
    dropRate: 0.16, clearGun: 0.85, newSkills: true,
    guns: { 1: 0.6, 2: 0.8, 3: 0.7, 4: 0.6, 5: 1.3, 6: 1.1, 7: 1.1, 8: 1.1, 9: 1, 10: 0.9, 11: 1, 12: 0.4, 13: 1, 14: 0.9, 15: 1 },
    gunDamage: { 1: 0.75 }
  },

  boss: {
    name: '모래 여제 세르켓', model: 'empress', tint: null, hp: 40000, scale: 1.5, young: 'scorp', // young: brood 공격으로 부르는 새끼
    hint: '땅속으로 파고들면 모래 둔덕에서 멀어지세요. 솟아오른 직후가 기회입니다',
    find: '계속 앞으로 나아가세요',
    defeat: '사막에 바람 소리만 남았습니다',
    phases: [
      { patterns: { burrow: 3, charge: 2, spray: 2, slam: 1 } },
      { below: 0.68, patterns: { burrow: 3, spikes: 2, spray: 2, brood: 1, charge: 1 }, call: ['scorp', 'scorp', 'mite', 'mite'], line: '세르켓이 새끼들을 깨웁니다', hint: '작은 전갈부터 정리하세요' },
      { below: 0.34, patterns: { burrow: 4, spikes: 2, charge: 2, spiral: 2, brood: 1 }, call: ['scorp', 'scorp', 'wasp', 'wasp', 'mite'], line: '세르켓이 모래를 뒤집습니다', hint: '땅속 공격이 두 번 이어집니다. 계속 움직이세요' }
    ]
  }
});
