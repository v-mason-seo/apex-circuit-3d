/* STAGE 4 — 군락. 걸어서 돌파하는 스테이지이며 값의 뜻은 stage-01.js 와 같다. 여기에만 있는 값은 주석으로 적는다. */
window.ApexStages.add({
  no: 4,
  name: '군락',
  blurb: '열쇠를 찾아 잠긴 문을 열고 벌레 떼의 어미에게 가세요 · 총은 4자루까지',
  goal: '열쇠 두 개를 찾아 둥지 깊은 곳으로 들어가세요',
  bag: 4,
  blastJump: true, // 발밑에서 폭발을 일으키면 몸이 떠오른다
  knifeHeal: 20,   // 나이프로 마무리하면 회복하는 체력

  // 플레이어가 버티는 힘. 적지 않은 스테이지는 예전 그대로다
  guard: {
    hurt: 1.1, hurtPerDepth: 0.07, // 받는 피해에 곱하는 값. 방이 깊어질 때마다 hurtPerDepth 만큼 커진다
    absorb: 0.5,     // 방탄이 대신 받는 비율 (기본 0.65)
    fightRegen: 0,   // 문이 잠긴 전투와 보스전에서 저절로 회복하는 속도의 배율
    drain: 3,        // 흡혈·방탄 흡수로 1초에 회복할 수 있는 최대량
    levelHeal: 20    // 레벨이 오를 때 회복하는 체력 (기본 40)
  },

  map: {
    mainRooms: 8,
    sideRooms: ['treasure', 'elite', 'rest', 'treasure'],
    gates: [{ key: 'red', at: 3 }, { key: 'blue', at: 6 }], // at 번째 방으로 들어가는 문을 잠근다. 열쇠방은 그 앞 구간에 생긴다
    special: { start: 'wreck', treasure: 'armory', rest: 'shrine', boss: 'throne', red: 'redseal', blue: 'blueseal', hall: 'tunnel' }, // 정해진 자리에 쓸 테마
    themes: ['foundry', 'crypt', 'nest', 'techbase', 'canyon', 'altar', 'reactor']
  },

  // 방 안의 빛과 안개. 적지 않으면 1 스테이지의 형광등 빛을 쓴다
  look: { fog: 0x5a2c48, back: 0x1c0d1a, density: 0.0075, exposure: 1.02, bloom: 0.34, hemi: [0xffe2d0, 0x6a4458, 0.52], sun: [0xffd0a0, 0.62], music: 0.84 },

  foes: {
    base: 6, perDepth: 1.1, waveSize: 7, hpPerDepth: 0.2,
    hpMul: { rusher: 1.6, assault: 1.7, heavy: 1.25 }, // 역할마다 체력에 곱하는 값 (fps-system.js 의 ROLE_STATS)
    rigs: { ripper: 6, ghoul: 3, spitter: 3, mite: 3, wasp: 3, burrower: 2, brood: 2, storm: 1, hulk: 1 }, // 미리 만들어 둘 마릿수
    pool: {
      ripper:   { from: 1, weight: 5 },
      ghoul:    { from: 1, weight: 3 },
      mite:     { from: 1, weight: 1.6 },
      spitter:  { from: 2, weight: 2.6 },
      wasp:     { from: 2, weight: 2 },
      burrower: { from: 3, weight: 1.5 },
      brood:    { from: 4, weight: 0.8 },
      storm:    { from: 5, weight: 0.8 }
    },
    elite: { kind: 'hulk', hp: 2400, label: '★ 정예 공성충' }
  },

  loot: {
    dropRate: 0.16, clearGun: 0.8, newSkills: true, // newSkills: 새 스킬까지 총에 붙는다
    guns: { 1: 0.6, 2: 0.8, 3: 0.5, 4: 0.6, 5: 1.3, 6: 1.1, 7: 1.1, 8: 1.1, 9: 1, 10: 0.9, 11: 1, 12: 0.35, 13: 1, 14: 0.9, 15: 1 }, // 총 번호: 나올 비중 (arsenal.js)
    gunDamage: { 1: 0.75 } // 이 스테이지에서만 세기를 바꿀 총. 돌격소총은 연사가 빨라 그대로 두면 다른 총을 쓸 까닭이 없다
  },

  boss: {
    name: '군락의 어미 네스라', model: 'matriarch', tint: null, hp: 36000, scale: 1.5,
    hint: '땅이 갈라지면 옆으로 비키고, 발판으로 뛰어 충격파를 넘으세요',
    find: '지도에 아직 안 가 본 문이 있습니다. 길을 찾으세요',
    defeat: '군락이 조용해졌습니다',
    phases: [
      { patterns: { spikes: 3, acid: 2, slam: 1, charge: 1 } },
      { below: 0.68, patterns: { spikes: 2, acid: 2, spray: 3, brood: 2, slam: 1 }, call: ['ripper', 'ripper', 'ripper', 'mite'], line: '네스라가 새끼를 부릅니다', hint: '알에서 나온 것부터 정리하세요' },
      { below: 0.34, patterns: { spikes: 3, acid: 2, spray: 3, brood: 1, charge: 2, spiral: 1 }, call: ['ripper', 'ripper', 'wasp', 'wasp', 'mite'], line: '네스라가 날뜁니다', hint: '멈추면 죽습니다. 계속 움직이세요' }
    ]
  }
});
