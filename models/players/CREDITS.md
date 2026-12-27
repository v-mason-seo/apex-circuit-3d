# 플레이어 캐릭터 출처

| 파일 | 원본 | 제작자 · 라이선스 |
|---|---|---|
| `east.glb` (류운) | [Adventurer](https://poly.pizza/m/5EGWBMpuXq) | Quaternius · CC0 1.0 |
| `west.glb` (브란트) | [King](https://poly.pizza/m/I1gTjmuK2m) | Quaternius · CC0 1.0 |

CC0 1.0 은 상업적 이용·수정·재배포가 가능하고 출처 표기 의무가 없다.

도포·긴 머리·상투·칼집·망토·털 장식과 체형, 손그림 텍스처는 `tools/ink-enemy.py` 의 `--body wuxia` / `--body titan` 이 만든다. 다시 만드는 명령:

```sh
CLIPS=Idle,Idle_Gun,Walk,Run,Idle_Gun_Pointing,Idle_Sword,Sword_Slash,HitRecieve,Death
python tools/ink-enemy.py Adventurer.glb east_raw.glb --body wuxia --pose Idle --drop Backpack --seed 5 --clips $CLIPS \
  --recolor "Green=#e9e6dc,LightGreen=#d9d4c4,Brown=#2b3140,Brown2=#1f2430,Hair=#17151a,Eyebrows=#17151a,Black=#15161c,Grey=#262a36"
python tools/ink-enemy.py King.glb west_raw.glb --body titan --pose Idle --drop Gold --seed 8 --clips $CLIPS \
  --recolor "Hair_White=#6a3216,Blue=#5a4030,Beige=#8a6a42,Metal=#8f98a6,Metal_Dark=#565e6c,DarkBrown=#4a3324,Skin=#c98f68"
npx @gltf-transform/cli@4.5.1 optimize east_raw.glb models/players/east.glb --compress false --palette false --instance false --texture-compress webp --texture-size 1024 --simplify false
```
