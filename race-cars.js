/* =========================================================================
   RACE CARS — 레이싱 차량의 능력치와 주행 수치
   - CARS: 1~10 점짜리 능력치. 차의 성격은 여기서만 바꾼다.
   - TUNE: 점수를 실제 물리 값(m, 초)으로 바꾸는 식과, 모든 차에 공통인 조작감.
   - three 를 쓰지 않는 순수 데이터라 node 에서도 검사할 수 있다. 차 모양은 race-models.js 에 있다.
   ========================================================================= */
(() => {
  'use strict';
  const CARS = [ // speed 최고속도, accel 가속, grip 접지력, weight 무게
    { id: 'bus',    name: '스쿨버스', css: '#ffb81c', speed: 4,  accel: 3, grip: 7, weight: 10, r: 1.5, size: [2.1, 4.9] },
    { id: 'truck',  name: '화물트럭', css: '#3f8fd8', speed: 5,  accel: 4, grip: 8, weight: 9,  r: 1.5, size: [2.1, 5.0] },
    { id: 'mini',   name: '소형차',   css: '#4ecf8a', speed: 6,  accel: 8, grip: 7, weight: 3,  r: 1.1, size: [1.8, 3.0] },
    { id: 'police', name: '경찰차',   css: '#6f8cff', speed: 9,  accel: 8, grip: 7, weight: 5,  r: 1.4, size: [1.9, 3.9] },
    { id: 'sport',  name: '스포츠카', css: '#ff4b3a', speed: 10, accel: 9, grip: 4, weight: 4,  r: 1.4, size: [2.0, 3.9] }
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
    snow: { top: 0.6, grip: 0.65 },  // 길 밖 눈밭에서의 배수
    trail: { top: 0.8, grip: 0.75 }, // 눈을 다져 놓은 지름길에서의 배수
    turbo: { time: 1.8, charge: 6, wait: 0.8, top: 1.35, push: 20, min: 0.25 }, // time: 다 쓰는 시간, charge: 다 차는 시간, wait: 쓴 뒤 충전이 시작될 때까지, min: 다시 켤 수 있는 최소 양
    fall: 5,                         // 길보다 이만큼(m) 아래로 떨어지면 복귀한다
    lost: 42                         // 길에서 이만큼(m) 벗어나면 자동으로 복귀한다
  };
  window.ApexRaceCars = { CARS, TUNE, get: id => CARS.find(c => c.id === id) };
})();
