/* =========================================================================
   RIDE PERKS — 지프 스테이지에서 구간을 넘길 때 고르는 강화 카드
   - 이번 판에만 쓰는 효과다. 실제 효과는 ride-run.js 가 perk('id') 로 고른 횟수를 읽어 적용한다.
   - 새 카드: 여기에 항목 하나를 더하고 ride-run.js 에서 perk('id') 를 쓴다. 카드를 주는 구간은 스테이지 파일의 card: true.
   ========================================================================= */
(() => {
  'use strict';
  // max: 겹쳐 고를 수 있는 횟수, gun: 이 총을 들고 있으면 더 자주 나온다, desc(n): n번째로 고를 때의 설명
  const PERKS = [
    { id: 'power', icon: '💪', name: '강화 탄두', css: '#ff7a1a', max: 3, desc: n => `모든 총의 피해 +${n * 15}%` },
    { id: 'rapid', icon: '⚡', name: '속사 장치', css: '#ffc815', max: 3, desc: n => `모든 총의 연사 +${n * 15}%` },
    { id: 'corpse', icon: '💥', name: '연쇄 폭발', css: '#ff4b3a', max: 3, desc: n => `쓰러진 적이 ${n * 20}% 확률로 폭발해 주변을 휩쓴다` },
    { id: 'drums', icon: '🛢️', name: '화약 전문가', css: '#ff5a1a', max: 2, desc: n => `폭발물의 피해 ${n + 1}배, 범위 +${n * 30}%` },
    { id: 'leech', icon: '❤️', name: '흡혈 장갑', css: '#4ade80', max: 2, desc: n => `적을 쓰러뜨릴 때마다 체력 +${n}` },
    { id: 'armor', icon: '🛡️', name: '강철 차체', css: '#8fa8c0', max: 3, desc: n => `받는 피해 -${n * 20}%` },
    { id: 'head', icon: '🎯', name: '급소 조준경', css: '#ff5ad0', max: 2, desc: n => `머리를 맞히면 피해 +${n * 50}%` },
    { id: 'counter', icon: '🚀', name: '반격 요격', css: '#4cc9ff', max: 2, desc: n => `공격을 쏴서 막으면 그 아래 적에게 폭발 피해 ${n * 160}` },
    { id: 'bomber', icon: '💣', name: '대형 폭탄', css: '#ff6a4a', max: 2, desc: n => `폭탄 2개를 바로 얻고, 폭탄 범위 +${n * 35}%` },
    { id: 'magnet', icon: '🧲', name: '자동 수거', css: '#c9a0ff', max: 1, desc: () => '떨어진 아이템을 쏘지 않아도 잠시 뒤 저절로 얻는다' },
    { id: 'hammer', icon: '🔥', name: '해머: 불타는 철갑', css: '#ffc815', max: 1, gun: 0, desc: () => '해머가 적을 불태우고 2명을 더 관통한다' },
    { id: 'twister', icon: '🌪️', name: '트위스터: 무한 가속', css: '#4cc9ff', max: 1, gun: 1, desc: () => '쏘자마자 최고 속도가 되고, 최고 속도가 더 빨라진다' },
    { id: 'thunder', icon: '🌩️', name: '썬더: 과전압', css: '#c08aff', max: 1, gun: 2, desc: () => '번개가 3번 더, 3m 더 멀리 옮겨붙는다' }
  ];
  // 서로 다른 카드 n 장을 뽑는다. have: { id: 고른 횟수 }, gun: 들고 있는 총
  function draw(have, gun, n = 3) {
    const pool = PERKS.filter(p => (have[p.id] || 0) < p.max), out = [], weight = p => (p.gun === undefined ? 1 : p.gun === gun ? 2.2 : 0.5);
    while (out.length < n && pool.length) { let k = Math.random() * pool.reduce((a, p) => a + weight(p), 0), i = 0; while (i < pool.length - 1 && (k -= weight(pool[i])) > 0) i++; out.push(pool.splice(i, 1)[0]); }
    return out;
  }
  window.ApexRidePerks = { PERKS, draw, get: id => PERKS.find(p => p.id === id) };
})();
