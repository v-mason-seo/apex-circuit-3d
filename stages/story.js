/* =========================================================================
   STORY — 스테이지별 이야기 대본. 문구와 장면 순서는 이 파일에서만 바꾼다.
   - intro: 출격 전, outro: 클리어 뒤, boss: 보스 등장 이름 카드, radio: 플레이 중 무전
   - 장면 하나 = { scene, view, card, lines }. scene·view 는 story-scenes.js 의 SCENES, card 는 아래 cards 의 이름
   - 대사 = [말하는 이, 문구]. 말하는 이는 cast 의 이름, 또는
       narr 해설 상자 / me 고른 캐릭터 / pal 다른 캐릭터
     문구를 { east, west } 로 적으면 말하는 캐릭터(류운 / 브란트)에 맞는 쪽을 쓴다
   - radio 의 이름: 1 스테이지 start clear elite / 2 스테이지 leg0~leg5 (구간 번호) / 3 스테이지 start lap last
   - 고친 뒤에는 node tools/check-stages.mjs 로 이름을 검사한다
   ========================================================================= */
window.ApexStoryData = {
  cast: {
    east:   { name: '류운',        css: '#59c3e8', voice: 210 },
    west:   { name: '브란트',      css: '#ff7a1a', voice: 105 },
    doha:   { name: '도하',        css: '#7ddc5a', voice: 330 },
    granny: { name: '붕붕 할머니', css: '#ff7fb0', voice: 270 }
  },

  // 인물이 처음 나올 때 화면을 멈추고 띄우는 이름 카드
  cards: {
    east:   { name: '류운',        sub: '구름을 베는 검객',     note: '길 찾기는 못 벤다',             css: '#59c3e8' },
    west:   { name: '브란트',      sub: '강철의 정복자',        note: '갑옷 무게 40kg, 걱정 무게 0kg', css: '#ff7a1a' },
    granny: { name: '붕붕 할머니', sub: '겨울 축제 39회 우승',  note: '면허는 묻지 마세요',            css: '#ff7fb0' },
    baal:   { name: '바알',        sub: '연구동의 폭군',        note: '무단 점거 중인 자칭 건물주',    css: '#ff4b3a' },
    moloch: { name: '몰록',        sub: '걸어 다니는 공성 병기', note: '통행료: 전 재산과 목숨',        css: '#ff4b3a' }
  },

  stages: {
    1: {
      chapter: '1장', title: '건물주가 악마입니다',
      intro: [
        { scene: 'rift', view: 'wide', lines: [
          ['narr', '연구소는 새 에너지를 찾다가 지옥으로 가는 문을 열었다.'],
          ['narr', '하필이면 노크도 없이.'] ] },
        { scene: 'wake', view: 'me', card: 'me', lines: [
          ['me', { east: '구름을 베던 중이었는데… 여긴 천장이 낮군.', west: '술잔을 들던 중이었는데! 내 술 어디 갔나!' }] ] },
        { scene: 'wake', view: 'pal', card: 'pal', lines: [
          ['pal', { east: '진정해라. 술은 네 발밑에 쏟아져 있다.', west: '하하! 낯선 곳, 낯선 적! 완벽한 아침이군!' }] ] },
        { scene: 'wake', view: 'both', lines: [
          ['doha', '들려요? 저는 도하, 마지막 연구원이에요. 다들 도망갔고 저는 달리기가 느렸거든요.'],
          ['doha', '보스가 ‘여명의 열쇠’를 갖고 있어요. 지옥문을 닫을 유일한 물건이죠.'],
          ['me', { east: '열쇠를 베어 오면 되는가?', west: '때려서 뺏으면 되나?' }],
          ['doha', '…들고만 오세요. 참, 열쇠 때문에 건물이 자꾸 바뀌어요. 약도는 버리시고요!'] ] }
      ],
      outro: [
        { scene: 'key', view: 'near', lines: [
          ['narr', '바알이 쓰러지고, 여명의 열쇠가 깨어났다.'],
          ['me', { east: '작은 물건이 꽤 시끄럽게 빛나는구나.', west: '반짝이는군! 마음에 든다!' }] ] },
        { scene: 'horde', view: 'run', lines: [
          ['doha', '축하해요! 이제 도시의 모든 악마가 그 빛을 볼 수 있어요.'],
          ['doha', '뒷문에 지프를 세워 뒀어요. 뛰세요. 아주 많이요!'] ] }
      ],
      boss: { card: 'baal', scene: 'throne', view: 'rise' },
      radio: {
        start: ['doha', '제어실에 보스가 있어요. 방을 하나씩 뚫고 가세요. 건물은 저도 처음 보는 모양이네요.'],
        clear: ['doha', '첫 방 정리 완료! 청소비는 연구소로 청구하세요. 아무도 없지만요.'],
        elite: ['doha', '큰 신호가 잡혀요. 나쁜 소식은, 센서가 고장 난 게 아니라는 거예요.']
      }
    },

    2: {
      chapter: '2장', title: '안전벨트는 없습니다',
      intro: [
        { scene: 'drive', view: 'side', lines: [
          ['narr', '목적지는 북쪽 산꼭대기의 천문대. 문을 닫을 장치가 그곳에 있다.'],
          ['pal', { east: '이 쇠말은 고삐가 둥글구나.', west: '운전은 처음이다! 걱정 마라, 배우는 건 빠르다!' }] ] },
        { scene: 'drive', view: 'gun', lines: [
          ['me', { east: '너는 앞을 보아라. 뒤와 옆은 내가 벤다.', west: '너는 밟아라! 나는 쏜다! 완벽한 계획이다!' }],
          ['doha', '브레이크는 왼쪽이에요. 뭐, 쓸 일은 없겠네요. 뒤를 보시면요.'] ] },
        { scene: 'drive', view: 'chase', lines: [
          ['narr', '그리고 도시 전체가 따라오기 시작했다.'] ] }
      ],
      outro: [
        { scene: 'gate', view: 'jeep', lines: [
          ['narr', '몰록이 무너지고 북쪽 관문이 열렸다. 지프는 거기까지였다.'],
          ['pal', { east: '쇠말이 숨을 거두었다. 좋은 말이었다.', west: '내가 부순 게 아니다! …조금은 내가 부쉈다.' }] ] },
        { scene: 'gate', view: 'mountain', lines: [
          ['doha', '좋은 소식은 도시를 빠져나왔다는 거예요. 나쁜 소식은 이제 차가 없다는 거고요.'],
          ['me', { east: '산 아래에 불빛이 있다. 노랫소리도 들리는군.', west: '저 아래 마을이다! 음식 냄새가 난다!' }] ] }
      ],
      boss: { card: 'moloch', scene: 'plaza', view: 'rise' },
      radio: {
        leg0: ['doha', '북쪽 관문까지 쭉 가세요. 길에 떨어진 상자는 쏘면 열려요. 원래 그런 설계예요.'],
        leg1: ['pal', { east: '앞에 큰 수레가 온다. 비켜 줄 얼굴이 아니군.', west: '트럭이다! 들이받아도 되나? 안 되나?' }],
        leg2: ['doha', '바리케이드예요! 옆 건물 기둥이 약해요. 살짝만 도와주면 무너질 거예요.'],
        leg3: ['pal', { east: '하늘을 나는 쇠잠자리다. 고도가 거슬린다.', west: '헬기다! 저건 반칙 아닌가?' }],
        leg4: ['doha', '포위됐어요. 긍정적으로 보면, 어디로 쏴도 맞아요!'],
        leg5: ['doha', '광장만 지나면 관문이에요. 거기 뭔가 아주 큰 게 앉아 있긴 한데요.']
      }
    },

    3: {
      chapter: '3장', title: '면허 없는 자들의 축제',
      intro: [
        { scene: 'village', view: 'wide', lines: [
          ['narr', '산 아래 눈 마을. 지옥의 재가 아직 닿지 않은 마지막 동네.'],
          ['narr', '그리고 오늘은 하필, 겨울 축제 레이스 날이다.'] ] },
        { scene: 'village', view: 'granny', card: 'granny', lines: [
          ['granny', '천문대로 가는 막차를 타려고? 화물칸에는 차가 세 대만 실려.'],
          ['granny', '그러니 3등 안에 들어와. 울어도 안 봐준다.'] ] },
        { scene: 'hill', view: 'watch', lines: [
          ['doha', '추격대가 산을 넘었어요! 혼자 달아나는 차를 찾고 있어요.'],
          ['me', { east: '그렇다면 무리에 섞여 달리면 되겠군.', west: '그럼 다 같이 달리면 되겠군! 나는 천재다!' }] ] },
        { scene: 'village', view: 'grid', lines: [
          ['doha', '참가자인 척하세요. 놈들이 마을에 닿기 전에 결승선을 지나야 해요!'],
          ['pal', { east: '잠깐. 이 수레, 우리 둘이 타기엔 너무 작지 않은가.', west: '차가 작다! 내 갑옷은 트렁크에 넣겠다!' }] ] }
      ],
      outro: [
        { scene: 'train', view: 'ride', lines: [
          ['narr', '막차는 상위 세 대를 싣고 산으로 떠났다.'],
          ['granny', '쫓기는 젊은이치고는 운전이 얌전하구먼.'] ] },
        { scene: 'empty', view: 'line', lines: [
          ['narr', '추격대는 제시간에 도착했다. 아무도 없는 결승선에.'] ] },
        { scene: 'summit', view: 'door', lines: [
          ['doha', '천문대가 보여요! 이제 열쇠만 꽂으면… 어, 잠깐만요.'] ] },
        { scene: 'summit', view: 'shade', lines: [
          ['me', { east: '문 너머에 누가 있다.', west: '문 반대쪽에 누가 있다!' }],
          ['doha', '저쪽에서도… 똑같은 열쇠를 돌리고 있어요.'],
          ['narr', '다음 장에서 계속.'] ] }
      ],
      radio: {
        start: ['granny', '눈길에선 겁먹은 쪽이 먼저 미끄러지는 법이야!'],
        lap: ['doha', '추격대가 산 중턱까지 왔어요. 아직은 축제 구경꾼인 줄 아네요.'],
        last: ['doha', '마지막 바퀴예요! 기차가 시동을 걸었어요. 세 자리뿐이에요!']
      }
    }
  }
};
