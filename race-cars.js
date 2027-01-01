/* =========================================================================
   RACE CARS — 레이싱 차량의 능력치와 주행 수치
   - CARS: 1~10 점짜리 능력치. 차의 성격은 여기서만 바꾼다.
   - TUNE: 점수를 실제 물리 값(m, 초)으로 바꾸는 식과, 모든 차에 공통인 조작감.
   - three 를 쓰지 않는 순수 데이터라 node 에서도 검사할 수 있다. 차 모양은 race-models.js 에 있다.
   ========================================================================= */
(() => {
  'use strict';
  const CARS = [ // speed 최고속도, accel 가속, grip 접지력, weight 무게. mass: 부딪힐 때 쓰는 실제 무게(t), hp: 내구도, gun: 추격자가 탈 때 지붕 총의 높이(m), size: [폭, 길이] (m), r: 나무·바위에 부딪히는 반지름
    { id: 'bus',    name: '고철 버스',     css: '#e0912a', speed: 4,  accel: 3, grip: 7, weight: 10, mass: 10, hp: 130, gun: 3.6,  r: 1.6, size: [2.5, 6.4] },
    { id: 'truck',  name: '전투 화물차',   css: '#8a9a4a', speed: 5,  accel: 4, grip: 8, weight: 9,  mass: 8.5, hp: 125, gun: 3.1, r: 1.6, size: [2.5, 6.2] },
    { id: 'mini',   name: '딱정벌레 버기', css: '#e0602f', speed: 6,  accel: 8, grip: 7, weight: 3,  mass: 1.2, hp: 105, gun: 2.4, r: 1.1, size: [1.9, 3.2] },
    { id: 'police', name: '개조 순찰차',   css: '#5f86b8', speed: 9,  accel: 8, grip: 7, weight: 5,  mass: 2.4, hp: 115, gun: 2.2, r: 1.4, size: [2.0, 4.1] },
    { id: 'sport',  name: '로켓 경주차',   css: '#d8352a', speed: 10, accel: 9, grip: 4, weight: 2,  mass: 1.0, hp: 100, gun: 1.9, r: 1.4, size: [2.0, 4.2] }
  ];
  const TUNE = {
    top: v => 21 + v * 1.45,         // 최고속도 m/s (4점 27, 10점 36)
    accel: v => 7 + v * 1.3,         // 출발 가속 m/s²
    grip: v => 15 + v * 2.5,         // 옆으로 버티는 힘 m/s². 넘으면 미끄러진다
    turnIn: w => 11 - w * 0.6,       // 핸들을 꺾었을 때 차머리가 따라오는 빠르기. 무거우면 굼뜨다
    brake: 32, reverse: 9, coast: 4.5, gravity: 24, slope: 7,
    maxYaw: 2.7,                     // 느릴 때의 최대 회전 (rad/s)
    steerEase: 9,                    // 키보드 조향이 부드럽게 들어가는 빠르기
    drift: { grip: 1.1, yaw: 2.3, maxSlip: 0.8 }, // 드리프트 중 접지력·회전 배수, 옆으로 도는 한계 각도(rad). 속도를 조금 잃는 대신 더 급하게 돈다
    sand: { top: 0.6, grip: 0.65 },  // 길 밖 모래밭에서의 배수
    trail: { top: 0.86, grip: 0.78 }, // 흙을 다져 놓은 지름길에서의 배수
    shove: { loss: 0.85, back: 1.1 }, // 무거운 차에 받힌 가벼운 차가 잃는 접지력, 1초에 되찾는 양
    turbo: { time: 1.8, charge: 6, wait: 0.8, top: 1.35, push: 20, min: 0.25 }, // time: 다 쓰는 시간, charge: 다 차는 시간, wait: 쓴 뒤 충전이 시작될 때까지, min: 다시 켤 수 있는 최소 양
    fall: 5, wait: 1.4,              // 길보다 이만큼(m) 아래로 떨어지면 wait 초 뒤에 복귀한다
    lost: 42                         // 길에서 이만큼(m) 벗어나면 자동으로 복귀한다
  };
  window.ApexRaceCars = { CARS, TUNE, get: id => CARS.find(c => c.id === id) };
})();
