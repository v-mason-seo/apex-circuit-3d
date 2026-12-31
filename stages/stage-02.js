/* STAGE 2 — 탈출로. 지프 화물칸에서 싸우는 라이드 스테이지(type: 'ride'). 진행은 ride-run.js, 보스는 ride-boss.js 가 맡는다. */
window.ApexStages.add({
  no: 2,
  type: 'ride',
  name: '무너진 도심 탈출로',
  blurb: '지프 화물칸의 거치 총으로 앞과 옆에서 몰려오는 적을 막아 내세요 · 운전은 자동',
  goal: '떨어진 아이템은 총으로 쏘면 얻습니다 · 빨간 폭발물을 쏘면 주변 적이 함께 터집니다 · 오른쪽 클릭 폭탄',

  map: { seed: 2027 }, // 숫자를 바꾸면 건물과 잔해 배치가 바뀐다

  start: { hp: 100, bombs: 2, credits: 3 }, // credits: 쓰러졌을 때 이어 할 수 있는 횟수
  maxBombs: 5,

  // 구간. drive: len(m) 만큼 speed(m/s) 로 달린다. hold: 멈춰 서서 kills 만큼 막는다
  // every: 적이 나오는 간격(초), max: 동시에 나올 수 있는 수, foes: 종류와 비중(ride-run.js 의 FOES), from: 나오는 방향, elite: 구간 중간에 나오는 강한 적
  // event: 구간의 사건 (종류는 ride-events.js 의 KINDS). at: 달리는 구간의 어디쯤에서 나올지(0~1), hp: 체력 배수, side: 건물이 서 있는 쪽(1 오른쪽, -1 왼쪽)
  // melee: 한꺼번에 달려들 수 있는 적의 수(안 적으면 2). heavy 는 잘 안 죽는 적이다
  // card: 구간을 넘기면 강화 카드를 고른다 (카드 목록은 ride-perks.js)
  legs: [
    { type: 'drive', len: 200, speed: 9.5, every: 0.75, max: 8, foes: { psycho: 2, imp: 3, marauder: 1 }, from: ['front', 'left', 'right'], card: true, title: '탈출 시작', sub: '몰려오는 적을 쏘세요' },
    { type: 'drive', len: 230, speed: 10.5, every: 0.6, max: 9, foes: { psycho: 2, imp: 4, skull: 1, marauder: 3, heavy: 0.6 }, from: ['front', 'left', 'right'], event: { kind: 'truck', at: 0.12 }, card: true, title: '추격대 접근', sub: '날아오는 화염구도 쏘면 터집니다' },
    { type: 'hold', kills: 28, every: 0.45, max: 10, foes: { psycho: 2, imp: 4, marauder: 2, bomber: 1, skull: 1, heavy: 0.7 }, from: ['front', 'left', 'right'], event: { kind: 'tower', side: 1 }, card: true, title: '바리케이드', sub: '길이 막혔습니다. 앞과 옆의 적을 막아 내세요' },
    { type: 'drive', len: 270, speed: 12.5, every: 0.5, max: 10, foes: { skull: 2, pinky: 1, marauder: 4, imp: 3, bomber: 1, heavy: 0.8 }, from: ['front', 'left', 'right'], event: { kind: 'heli', at: 0.1 }, card: true, title: '전속력 돌파', sub: '자폭병은 멀리서 터뜨리세요' },
    { type: 'hold', kills: 32, every: 0.45, max: 10, foes: { psycho: 1.5, pinky: 1, gazer: 2, imp: 4, marauder: 2, bomber: 1, heavy: 1 }, elite: 'brute', from: ['front', 'left', 'right'], card: true, title: '포위망', sub: '거대한 오우거가 바위를 던집니다' },
    { type: 'drive', len: 280, speed: 12, every: 0.5, max: 10, foes: { skull: 1.5, pinky: 1, gazer: 2, imp: 4, marauder: 3, bomber: 1, heavy: 1.2 }, from: ['front', 'left', 'right'], event: { kind: 'truck', at: 0.12, hp: 2.2 }, card: true, title: '마지막 질주', sub: '광장까지 버티세요' },
    { type: 'drive', len: 70, speed: 11, every: 99, max: 0, foes: { psycho: 1 }, from: ['front'], title: '', sub: '' }
  ],

  // 쏘면 터지는 폭발물. every: 놓이는 간격(m), weight: 종류와 비중(ride-props.js 의 KINDS), arena: 보스 둘레에 놓는 가스탱크 수
  props: { every: 26, weight: { drum: 8, tank: 4, truck: 1 }, arena: 4 },

  // 처치 every 번마다 아이템 하나. weight: 나올 비중
  drops: { every: 4, weight: { part: 7, bomb: 2, repair: 2 } },

  boss: {
    name: '공성 거수 몰록', model: 'mancubus', tint: '#ffb0a0', hp: 36000, scale: 4.3, speed: 8.5,
    hint: '날아오는 포탄을 쏴서 막고, 가슴의 핵이 열리면 집중 사격하세요',
    defeat: '탈출로를 열었습니다',
    phases: [ // patterns: 공격과 비중 (이름은 ride-boss.js 의 PATTERNS)
      { patterns: { volley: 3, missiles: 3, bombs: 2 } },
      { below: 0.66, patterns: { volley: 2, missiles: 3, bombs: 3, cannon: 2 }, call: ['skull', 'skull', 'skull'], line: '몰록이 분노합니다', hint: '주포를 충전하면 핵을 쏴서 끊으세요' },
      { below: 0.33, patterns: { volley: 2, missiles: 3, bombs: 3, cannon: 3, storm: 3 }, call: ['skull', 'skull', 'imp', 'imp'], line: '몰록이 폭주합니다', hint: '마지막 공세입니다' }
    ]
  }
});
