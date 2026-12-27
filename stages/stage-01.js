/* STAGE 1 — 점령당한 연구동. 각 값의 뜻은 주석을 참고한다. */
window.ApexStages.add({
  no: 1,
  name: '점령당한 연구동',
  blurb: '들어갈 때마다 바뀌는 건물을 돌파해 보스를 처치하세요 · 총은 2자루까지',
  goal: '방을 돌파해 보스를 찾아 처치하세요',
  bag: 2, // 들고 다닐 수 있는 총 수

  map: {
    mainRooms: 7, // 시작 방과 보스방을 포함한 본길의 방 수
    sideRooms: ['treasure', 'elite', 'rest', 'treasure'], // 곁길 방
    themes: ['office', 'server', 'storage', 'meeting', 'lab', 'lounge', 'machine', 'archive'] // 전투방에 섞어 쓸 테마
  },

  foes: {
    base: 6, perDepth: 1.4, // 방마다 나오는 적 수 = base + 깊이 × perDepth
    waveSize: 8,
    hpPerDepth: 0.14, // 깊이마다 늘어나는 체력 비율
    pool: { // from: 처음 나오는 깊이, weight: 나올 비중
      imp:      { from: 1, weight: 4 },
      marauder: { from: 1, weight: 3 },
      skull:    { from: 1, weight: 3 },
      psycho:   { from: 1, weight: 2 },
      bomber:   { from: 2, weight: 1 },
      sniper:   { from: 3, weight: 1.2 },
      pinky:    { from: 3, weight: 1.2 },
      gazer:    { from: 3, weight: 1.2 },
      brute:    { from: 4, weight: 0.9 },
      mancubus: { from: 4, weight: 0.8 }
    },
    elite: { kind: 'baron', hp: 900, label: '★ 정예 지옥 남작' }
  },

  loot: { dropRate: 0.1, clearGun: 0.45 }, // 적이 총을 떨어뜨릴 확률, 방을 비웠을 때 총이 나올 확률

  boss: {
    name: '연구동의 폭군 바알', model: 'baron', tint: '#ffb09a', hp: 23000, scale: 2.05,
    hint: '기둥 뒤로 숨고, 바닥의 충격파는 점프로 넘으세요',
    find: '문이 열렸습니다. 보스가 있는 제어실을 찾으세요',
    defeat: '연구동을 되찾았습니다',
    phases: [ // below: 남은 체력 비율이 이보다 낮아지면 시작. patterns: 공격과 비중. call: 함께 부르는 적
      { patterns: { fan: 2, slam: 2, charge: 2 } },
      { below: 0.67, patterns: { fan: 2, slam: 2, charge: 2, rain: 2 }, call: ['imp', 'skull', 'skull'], line: '바알이 분노합니다', hint: '붉은 원에서 벗어나세요' },
      { below: 0.34, patterns: { fan: 2, slam: 2, charge: 2, rain: 2, spiral: 2 }, call: ['imp', 'imp', 'skull', 'psycho'], line: '바알이 폭주합니다', hint: '마지막 공세입니다' }
    ]
  }
});
