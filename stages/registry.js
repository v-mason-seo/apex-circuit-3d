/* =========================================================================
   STAGES — 스테이지 목록
   - 스테이지 하나 = stages/stage-NN.js 파일 하나. 파일 안에서 ApexStages.add({...}) 로 등록한다.
   - 새 스테이지: stage-01.js 를 복사해 값을 바꾸고, index.html 에 <script> 한 줄을 더한 뒤 node tools/check-stages.mjs 로 검사한다.
   - 종류는 네 가지: 건물을 걸어서 돌파하는 스테이지(stage-01.js, 열쇠로 문을 여는 stage-04.js), 야외 길을 앞으로 나아가는 스테이지(map.kind: 'trail', stage-05.js), 지프 화물칸에서 쏘는 스테이지(type: 'ride', stage-02.js), 추격자를 따돌리고 목적지까지 달리는 레이싱(type: 'race', stage-03.js).
   - 쓸 수 있는 값: 방 테마는 dungeon-map.js 와 hive-map.js 의 THEMES, 총은 weapons-hd.js(0~4)와 arsenal.js(5~15), 적은 stage-run.js 의 FOES, 보스 공격은 boss-fight.js 의 PATTERNS.
     야외 스테이지는 구역 소품이 trail-map.js 의 SETS, 진행이 trail-run.js.
     지프 스테이지는 적이 ride-run.js 의 FOES, 보스 공격이 ride-boss.js 의 PATTERNS, 아이템이 ride-guns.js 의 ITEMS.
     레이싱 스테이지는 트랙을 track 에 적고, 차량 능력치는 race-cars.js 에서 바꾼다.
   ========================================================================= */
(() => {
  'use strict';
  const list = []; let current = null;
  window.ApexStages = {
    add(def) {
      if (list.some(s => s.no === def.no)) throw new Error(`스테이지 번호 ${def.no} 이(가) 겹칩니다`);
      list.push(def); list.sort((a, b) => a.no - b.no); current = list[0]; return def;
    },
    list: () => list.slice(),
    get: no => list.find(s => s.no === no) || null,
    current: () => current,
    select(no) { const s = list.find(q => q.no === no); if (s) current = s; return current; }
  };
})();
