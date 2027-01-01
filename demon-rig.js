/* =========================================================================
   DEMON RIG — 둠풍 악마 모델. 외부 파일 없이 코드로 조형한다.
   - 근육 덩어리(타원체·원뿔 캡슐)를 부드럽게 이어 붙인 거리장(SDF)을 메시로 뽑고, 가까운 뼈에 맞춰 스킨을 입힌다.
   - 악마 하나가 그리기 명령 2회(몸, 발광부)로 끝나고 같은 종류는 형상을 공유한다.
   - 반환 객체는 enemy-rig.js 의 rig 와 같은 규약(isGlb, setPose, update, reset, dispose ...)이다.
   좌표: 정면 +Z, 왼쪽 +X, 단위 m. 이름이 L 로 끝나는 뼈와 side 가 있는 조각은 오른쪽을 자동으로 만든다.
   ========================================================================= */
(() => {
  'use strict';
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const BONE = 0xe8dcc0, DARK = 0x1c1512;

  // e: 타원체, c: 끝 굵기가 다른 캡슐. 마지막 인자 side=1 이면 좌우 대칭
  const e = (bone, c, r, col, side = 0) => ({ t: 'e', bone, c, r, col, side });
  const c = (bone, a, b, ra, rb, col, side = 0) => ({ t: 'c', bone, a, b, ra, rb, col, side });
  // 뿔·발톱·이빨: 밑점 a 에서 끝점 b 로 가는 뿔
  const spike = (bone, a, b, r, col = BONE, side = 0) => ({ bone, a, b, r, col, side });
  const ball = (bone, a, r, col, side = 0, sq = 1) => ({ bone, a, ball: r, col, side, sq });

  /* ------------------------------- 도안 ------------------------------- */
  const HUMAN = (o) => ({
    hips: [null, 0, o.hip, 0], torso: ['hips', 0, o.hip + 0.12, 0], head: ['torso', 0, o.neck, o.neckZ],
    armL: ['torso', o.shX, o.shY, o.shZ || 0], foreL: ['armL', o.elX, o.elY, o.elZ || 0],
    legL: ['hips', o.legX, o.hip - 0.03, 0], shinL: ['legL', o.knX, o.knY, o.knZ], footL: ['shinL', o.anX || o.knX, o.anY, o.anZ]
  });

  const DEMONS = {
    /* 가시 돋은 갈색 악마. 화염구를 던진다 */
    imp: (() => {
      const S = 0x7d4630, B = 0xa8704a, D = 0x4e2a1e;
      return {
        height: 1.85, cell: 0.034, anim: 'human', lean: 0.30, arms: [-0.55, -1.05],
        bones: HUMAN({ hip: 0.92, neck: 1.52, neckZ: 0.10, shX: 0.25, shY: 1.42, elX: 0.47, elY: 1.16, legX: 0.13, knX: 0.18, knY: 0.50, knZ: 0.10, anY: 0.12, anZ: -0.05 }),
        hit: { head: [0, 1.66, 0.17, 0.19], body: [0.27, 0.85, 1.5] },
        flesh: [
          e('hips', [0, .94, 0], [.17, .13, .13], S), e('torso', [0, 1.12, .02], [.15, .17, .12], B),
          e('torso', [0, 1.34, .01], [.23, .17, .16], S), e('torso', [.10, 1.36, .11], [.11, .09, .07], B, 1),
          e('torso', [0, 1.45, -.07], [.20, .11, .12], D), c('torso', [0, 1.47, .02], [0, 1.57, .10], .09, .08, S),
          e('head', [0, 1.68, .15], [.125, .145, .15], S), e('head', [0, 1.585, .24], [.085, .055, .09], B), e('head', [0, 1.735, .25], [.11, .03, .05], D),
          e('armL', [.27, 1.42, 0], [.10, .10, .10], S, 1), c('armL', [.29, 1.38, 0], [.46, 1.18, 0], .075, .055, S, 1), e('foreL', [.52, 1.08, .01], [.065, .11, .065], S, 1),
          c('foreL', [.48, 1.15, 0], [.60, .90, .02], .062, .045, S, 1), e('foreL', [.62, .84, .03], [.06, .075, .045], D, 1),
          c('legL', [.13, .88, 0], [.18, .54, .09], .115, .075, S, 1), c('shinL', [.18, .52, .10], [.18, .16, -.05], .078, .045, S, 1),
          c('footL', [.18, .10, -.05], [.20, .055, .15], .055, .05, D, 1)
        ],
        hard: [
          spike('head', [.08, 1.79, .13], [.15, 1.97, .02], .035, BONE, 1), spike('head', [0, 1.81, .08], [0, 1.95, -.08], .035),
          spike('torso', [.17, 1.52, -.05], [.30, 1.72, -.14], .04, BONE, 1), spike('torso', [.25, 1.49, -.02], [.42, 1.60, -.10], .035, BONE, 1),
          spike('torso', [0, 1.46, -.16], [0, 1.58, -.36], .04), spike('torso', [0, 1.28, -.13], [0, 1.36, -.30], .035),
          spike('foreL', [.51, 1.10, -.05], [.60, 1.20, -.20], .03, BONE, 1),
          ...[-.035, 0, .035].map(d => spike('foreL', [.63 + d, .79, .045], [.66 + d * 1.3, .67, .10], .016, DARK, 1)),
          ...[-.03, .03].map(d => spike('footL', [.20 + d, .05, .18], [.21 + d, .02, .27], .02, DARK, 1)),
          ...[-.05, -.017, .017, .05].map(x => spike('head', [x, 1.60, .315], [x, 1.55, .325], .012))
        ],
        glow: [ball('head', [.052, 1.70, .272], .026, 0xffd23a, 1), ball('head', [0, 1.592, .318], .034, 0xff5a10, 0, .45)]
      };
    })(),

    /* 거대한 턱의 네발 괴수. 직선으로 돌진한다 */
    pinky: (() => {
      const S = 0xb9525c, B = 0xd58c80, D = 0x74283a;
      return {
        height: 1.65, cell: 0.042, anim: 'beast', mass: 1.5,
        bones: {
          hips: [null, 0, .95, -.35], torso: ['hips', 0, 1.02, 0], head: ['torso', 0, 1.12, .38], jaw: ['head', 0, .98, .42],
          armL: ['torso', .36, .85, .28], foreL: ['armL', .42, .45, .34], legL: ['hips', .30, .85, -.45], shinL: ['legL', .38, .48, -.32], footL: ['shinL', .38, .14, -.50]
        },
        hit: { head: [0, 1.08, .72, .34], body: [.46, .75, 1.35], bodyZ: [-.6, .35] },
        flesh: [
          e('torso', [0, 1.08, .06], [.42, .38, .42], S), e('hips', [0, .98, -.42], [.33, .30, .34], S), e('torso', [0, 1.34, .02], [.27, .16, .36], D),
          e('torso', [0, .84, .05], [.28, .18, .36], B), e('head', [0, 1.24, .60], [.31, .19, .32], S), e('head', [0, 1.36, .55], [.22, .10, .22], D),
          e('head', [.13, 1.24, .84], [.09, .08, .09], B, 1), e('jaw', [0, .90, .66], [.32, .13, .34], B), e('jaw', [.20, .96, .50], [.12, .15, .16], S, 1),
          c('armL', [.36, .90, .26], [.43, .48, .34], .17, .11, S, 1), c('foreL', [.43, .46, .34], [.43, .11, .38], .115, .10, D, 1),
          c('legL', [.28, .88, -.42], [.38, .50, -.30], .20, .12, S, 1), c('shinL', [.38, .48, -.30], [.38, .16, -.50], .115, .075, S, 1), c('footL', [.38, .10, -.50], [.38, .07, -.32], .09, .08, D, 1),
          c('hips', [0, 1.02, -.70], [0, 1.10, -1.05], .09, .025, D)
        ],
        hard: [
          spike('head', [.22, 1.38, .56], [.42, 1.62, .80], .075, BONE, 1),
          ...[.05, .13, .20, .26].map((x, i) => spike('head', [x, 1.12, .90 - i * .045], [x, .97, .93 - i * .045], .032, BONE, 1)),
          ...[.09, .17, .24].map((x, i) => spike('jaw', [x, .98, .93 - i * .05], [x * 1.03, 1.16, .97 - i * .05], .036, BONE, 1)),
          spike('torso', [0, 1.46, .15], [0, 1.66, .0], .07), spike('torso', [0, 1.45, -.12], [0, 1.62, -.28], .06), spike('hips', [0, 1.25, -.42], [0, 1.40, -.58], .05),
          ...[-.07, 0, .07].map(d => spike('foreL', [.43 + d, .06, .46], [.44 + d, .02, .58], .032, DARK, 1)), ...[-.06, .06].map(d => spike('footL', [.38 + d, .06, -.26], [.39 + d, .02, -.15], .03, DARK, 1))
        ],
        glow: [ball('head', [.16, 1.33, .80], .042, 0xffe04a, 1), ball('head', [0, 1.05, .62], .16, 0xa0150c, 0, .5)]
      };
    })(),

    /* 외눈 부유체. 천천히 떠다니며 플라스마를 뱉는다 */
    gazer: (() => {
      const S = 0x9c2a34, B = 0xc25c48, D = 0x5c1626;
      return {
        height: 1.6, cell: 0.046, anim: 'float', mass: 1.4, flying: true,
        bones: { hips: [null, 0, 1.25, 0], head: ['hips', 0, 1.42, .40], jaw: ['hips', 0, 1.05, .22], torso: ['hips', 0, .85, -.05] },
        hit: { head: [0, 1.46, .44, .25], body: [.58, .95, 1.55] },
        flesh: [
          e('hips', [0, 1.28, 0], [.60, .56, .56], S), e('hips', [0, 1.62, .18], [.34, .16, .30], D), e('hips', [.36, 1.36, .30], [.19, .20, .18], S, 1),
          e('hips', [0, 1.22, .40], [.36, .09, .18], B), e('jaw', [0, .92, .26], [.40, .14, .30], B), e('hips', [.40, 1.1, -.22], [.22, .22, .24], D, 1),
          c('torso', [.18, .82, .05], [.24, .52, .0], .075, .02, D, 1), c('torso', [0, .80, -.15], [0, .42, -.22], .08, .02, D)
        ],
        hard: [
          spike('hips', [.38, 1.66, .10], [.62, 2.02, .22], .085, BONE, 1), spike('hips', [0, 1.80, .0], [0, 2.02, -.16], .07), spike('hips', [.52, 1.42, -.14], [.84, 1.52, -.28], .07, BONE, 1),
          spike('hips', [.28, 1.68, -.28], [.40, 1.95, -.50], .06, BONE, 1), spike('hips', [0, 1.45, -.52], [0, 1.60, -.84], .07),
          ...[.05, .15, .25].map((x, i) => spike('hips', [x, 1.18, .60 - i * .05], [x, 1.02, .60 - i * .05], .042, BONE, 1)),
          ...[.10, .20, .29].map((x, i) => spike('jaw', [x, .97, .53 - i * .05], [x, 1.13, .54 - i * .05], .036, BONE, 1)),
          ball('head', [0, 1.46, .42], .215, 0xf3ecd2)
        ],
        glow: [ball('head', [0, 1.46, .565], .10, 0x58ff3a, 0, .8), ball('hips', [0, 1.08, .40], .20, 0x3a78ff, 0, .5)],
        pupil: ball('head', [0, 1.46, .635], .042, 0x08110a, 0, .6)
      };
    })(),

    /* 불타는 해골. 날아와 들이받는다 */
    skull: (() => {
      const S = 0xe3d3b0, D = 0x8a6a48;
      return {
        height: .8, cell: 0.026, anim: 'skull', mass: .6, flying: true,
        bones: { hips: [null, 0, 1.35, 0], head: ['hips', 0, 1.35, 0], jaw: ['hips', 0, 1.26, .02], torso: ['hips', 0, 1.42, -.16] },
        hit: { head: [0, 1.38, .02, .27], body: [.18, 1.15, 1.6] },
        flesh: [
          e('hips', [0, 1.45, -.02], [.22, .20, .24], S), e('hips', [0, 1.33, .14], [.13, .10, .10], S), e('hips', [.12, 1.35, .13], [.07, .055, .07], S, 1), e('hips', [0, 1.50, .19], [.17, .035, .05], D),
          e('jaw', [0, 1.17, .12], [.12, .045, .11], S), c('jaw', [.11, 1.20, .06], [.13, 1.30, 0], .035, .03, D, 1)
        ],
        hard: [
          spike('hips', [.16, 1.58, 0], [.36, 1.78, .06], .055, BONE, 1),
          ...[.02, .06, .10].map(x => spike('hips', [x, 1.265, .215 - x * .3], [x, 1.215, .22 - x * .3], .018, BONE, 1)), ...[.03, .075].map(x => spike('jaw', [x, 1.19, .215 - x * .3], [x, 1.24, .22 - x * .3], .018, BONE, 1)),
          ball('hips', [.075, 1.425, .175], .062, DARK, 1, .7)
        ],
        glow: [
          ball('hips', [.075, 1.425, .212], .032, 0xffe24a, 1),
          spike('torso', [0, 1.46, -.10], [0, 1.78, -.62], .20, 0xff6a10), spike('torso', [.12, 1.42, -.10], [.24, 1.62, -.50], .13, 0xff9a20, 1), spike('torso', [0, 1.56, -.02], [0, 1.98, -.26], .13, 0xffc832), spike('torso', [0, 1.30, -.12], [0, 1.36, -.48], .12, 0xff4a08)
        ]
      };
    })(),

    /* 염소 다리의 거대 악마. 연속 지옥불과 근접 강타 */
    baron: (() => {
      const S = 0x98342a, B = 0xbd5c44, D = 0x5e1c1a, F = 0x4a2c1e;
      return {
        height: 2.5, cell: 0.046, anim: 'human', lean: .14, arms: [-.35, -.75], mass: 1.8,
        bones: HUMAN({ hip: 1.22, neck: 2.04, neckZ: .08, shX: .42, shY: 1.88, elX: .64, elY: 1.50, legX: .19, knX: .25, knY: .74, knZ: .18, anY: .26, anZ: -.12 }),
        hit: { head: [0, 2.24, .13, .24], body: [.42, 1.15, 2.0] },
        flesh: [
          e('hips', [0, 1.22, 0], [.27, .19, .20], F), e('torso', [0, 1.46, .02], [.23, .23, .17], B), e('torso', [0, 1.76, 0], [.38, .25, .24], S), e('torso', [.16, 1.79, .15], [.17, .13, .10], B, 1),
          ...[.0, .13].map(d => e('torso', [.075, 1.44 + d, .15], [.075, .055, .05], B, 1)), e('torso', [0, 1.94, -.08], [.33, .15, .18], D), c('torso', [0, 1.94, .02], [0, 2.10, .08], .14, .13, S),
          e('head', [0, 2.26, .10], [.165, .19, .19], S), e('head', [0, 2.15, .24], [.12, .085, .11], B), e('head', [0, 2.33, .24], [.15, .04, .06], D),
          e('armL', [.46, 1.88, 0], [.19, .18, .18], S, 1), c('armL', [.48, 1.82, 0], [.64, 1.52, 0], .145, .10, S, 1), e('foreL', [.70, 1.38, .02], [.125, .19, .12], S, 1),
          c('foreL', [.65, 1.48, 0], [.79, 1.13, .04], .115, .08, D, 1), e('foreL', [.81, 1.04, .05], [.10, .12, .08], D, 1),
          c('legL', [.19, 1.18, 0], [.25, .78, .16], .20, .125, F, 1), c('shinL', [.25, .74, .17], [.25, .30, -.12], .125, .075, F, 1), c('footL', [.25, .26, -.12], [.26, .10, .04], .08, .09, DARK, 1)
        ],
        hard: [
          spike('head', [.13, 2.40, .08], [.44, 2.58, .10], .07, BONE, 1), spike('head', [.36, 2.53, .095], [.46, 2.86, .18], .045, BONE, 1),
          spike('head', [.075, 2.09, .30], [.09, 2.21, .35], .022, BONE, 1), spike('torso', [.42, 2.04, -.04], [.58, 2.28, -.14], .055, BONE, 1), spike('torso', [0, 1.98, -.22], [0, 2.14, -.46], .06),
          ...[-.06, 0, .06].map(d => spike('foreL', [.82 + d, .96, .08], [.85 + d * 1.2, .79, .15], .027, DARK, 1)), spike('footL', [.21, .07, .05], [.21, .02, .20], .05, DARK, 1), spike('footL', [.31, .07, .05], [.32, .02, .20], .05, DARK, 1)
        ],
        glow: [ball('head', [.068, 2.285, .278], .032, 0x7dff3a, 1), ball('head', [0, 2.135, .335], .05, 0xff6a18, 0, .4)]
      };
    })(),

    /* 팔이 화염포인 비만 악마. 세 갈래 포격 */
    mancubus: (() => {
      const S = 0xa88158, B = 0xc79f70, D = 0x74492f, M = 0x4b545e, R = 0xc2521c;
      return {
        height: 2.15, cell: 0.048, anim: 'human', lean: .02, arms: [-.95, -.55], mass: 2, gunArms: true,
        bones: HUMAN({ hip: .80, neck: 1.66, neckZ: .16, shX: .50, shY: 1.50, elX: .72, elY: 1.20, legX: .26, knX: .30, knY: .42, knZ: .05, anY: .12, anZ: -.02 }),
        hit: { head: [0, 1.84, .22, .24], body: [.58, .65, 1.7] },
        flesh: [
          e('hips', [0, .82, 0], [.44, .26, .36], S), e('torso', [0, 1.12, .12], [.55, .43, .47], B), e('torso', [0, 1.46, 0], [.47, .26, .33], S), e('torso', [.22, 1.42, .28], [.19, .13, .12], S, 1),
          e('torso', [0, .92, .36], [.38, .16, .22], S), c('torso', [0, 1.58, .06], [0, 1.72, .16], .22, .19, S), e('head', [0, 1.85, .18], [.19, .18, .19], S), e('head', [0, 1.73, .27], [.19, .10, .14], B), e('head', [0, 1.92, .33], [.15, .04, .05], D),
          e('armL', [.54, 1.50, 0], [.22, .20, .20], S, 1), c('armL', [.56, 1.44, 0], [.72, 1.22, 0], .17, .13, D, 1), c('foreL', [.72, 1.22, 0], [.80, 1.02, .02], .15, .17, M, 1), c('foreL', [.80, 1.02, .02], [.90, .72, .04], .175, .165, M, 1), c('foreL', [.88, .76, .04], [.89, .72, .04], .195, .195, R, 1),
          c('legL', [.26, .74, 0], [.30, .44, .04], .23, .16, S, 1), c('shinL', [.30, .42, .04], [.30, .16, -.02], .16, .13, D, 1), c('footL', [.30, .09, -.04], [.31, .08, .20], .12, .10, M, 1)
        ],
        hard: [
          spike('head', [.15, 1.98, .14], [.30, 2.16, .16], .05, BONE, 1), spike('head', [.07, 1.70, .385], [.08, 1.83, .41], .024, BONE, 1), spike('head', [.13, 1.71, .36], [.145, 1.81, .38], .02, BONE, 1),
          spike('torso', [.36, 1.66, -.08], [.46, 1.90, -.16], .06, M, 1), spike('torso', [.14, 1.70, -.16], [.18, 1.95, -.30], .06, M, 1)
        ],
        glow: [ball('head', [.075, 1.875, .345], .03, 0xffb52a, 1), ball('foreL', [.925, .575, .05], .105, 0xff7a18, 1), ball('torso', [0, 1.14, .575], .085, 0xff5a10, 0, .5)]
      };
    })()
  };

  /* --------------------------- 거리장 → 메시 --------------------------- */
  const mirrorBone = b => b.endsWith('L') ? b.slice(0, -1) + 'R' : b;
  function expand(list) {
    const out = [], mx = p => p && [-p[0], p[1], p[2]];
    list.forEach(p => { out.push(p); if (p.side) out.push(Object.assign({}, p, { bone: mirrorBone(p.bone), a: mx(p.a), b: mx(p.b), c: mx(p.c) })); });
    return out;
  }
  function dist(p, x, y, z) {
    if (p.t === 'e') {
      const dx = (x - p.c[0]) / p.r[0], dy = (y - p.c[1]) / p.r[1], dz = (z - p.c[2]) / p.r[2];
      const k0 = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const gx = dx / p.r[0], gy = dy / p.r[1], gz = dz / p.r[2], k1 = Math.sqrt(gx * gx + gy * gy + gz * gz);
      return k1 < 1e-6 ? -Math.min(p.r[0], p.r[1], p.r[2]) : k0 * (k0 - 1) / k1;
    }
    const bx = p.b[0] - p.a[0], by = p.b[1] - p.a[1], bz = p.b[2] - p.a[2], px = x - p.a[0], py = y - p.a[1], pz = z - p.a[2];
    const t = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
    return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (p.ra + (p.rb - p.ra) * t);
  }
  const K = 0.055; // 근육 사이를 잇는 부드러움(m)
  function field(prims, x, y, z) {
    let d = 1e9;
    for (let i = 0; i < prims.length; i++) {
      const di = dist(prims[i], x, y, z), h = Math.max(K - Math.abs(d - di), 0) / K;
      d = Math.min(d, di) - h * h * K * 0.25;
    }
    return d;
  }
  const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };

  // surface nets: 표면이 지나는 칸마다 점 하나를 두고 이웃 칸끼리 사각형으로 잇는다
  function sculpt(prims, cell, boneIdx) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    prims.forEach(p => [0, 1, 2].forEach(i => {
      const a = p.t === 'e' ? p.c[i] - p.r[i] : Math.min(p.a[i] - p.ra, p.b[i] - p.rb), b = p.t === 'e' ? p.c[i] + p.r[i] : Math.max(p.a[i] + p.ra, p.b[i] + p.rb);
      lo[i] = Math.min(lo[i], a - cell * 2.5); hi[i] = Math.max(hi[i], b + cell * 2.5);
    }));
    const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / cell) + 1), at = (i, j, k) => i + n[0] * (j + n[1] * k);
    const val = new Float32Array(n[0] * n[1] * n[2]), id = new Int32Array(val.length).fill(-1);
    for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) val[at(i, j, k)] = field(prims, lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
    const pos = [], nor = [], col = [], si = [], sw = [], idx = [], corner = [0, 1, 2, 3, 4, 5, 6, 7].map(q => [q & 1, (q >> 1) & 1, q >> 2]);
    const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], tmp = new THREE.Color();
    for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
      const v = corner.map(q => val[at(i + q[0], j + q[1], k + q[2])]);
      let cnt = 0, x = 0, y = 0, z = 0;
      for (const [a, b] of edges) {
        if ((v[a] < 0) === (v[b] < 0)) continue;
        const t = v[a] / (v[a] - v[b]), A = corner[a], B = corner[b];
        x += A[0] + (B[0] - A[0]) * t; y += A[1] + (B[1] - A[1]) * t; z += A[2] + (B[2] - A[2]) * t; cnt++;
      }
      if (!cnt) continue;
      id[at(i, j, k)] = pos.length / 3;
      x = lo[0] + (i + x / cnt) * cell; y = lo[1] + (j + y / cnt) * cell; z = lo[2] + (k + z / cnt) * cell;
      pos.push(x, y, z);
      const h = cell * 0.5, g = V(field(prims, x + h, y, z) - field(prims, x - h, y, z), field(prims, x, y + h, z) - field(prims, x, y - h, z), field(prims, x, y, z + h) - field(prims, x, y, z - h)).normalize();
      nor.push(g.x, g.y, g.z);
      // 색과 뼈 가중치는 가까운 덩어리일수록 크게, 두 덩어리가 맞닿은 골에는 잉크 선을 넣는다
      let r = 0, gr = 0, bl = 0, tot = 0, d1 = 1e9, d2 = 1e9; const bw = {};
      prims.forEach(p => {
        const d = dist(p, x, y, z); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
        const wc = Math.exp(-Math.max(0, d) * 70), wb = Math.exp(-Math.max(0, d) * 26); tmp.setHex(p.col).convertSRGBToLinear();
        r += tmp.r * wc; gr += tmp.g * wc; bl += tmp.b * wc; tot += wc; bw[p.bone] = Math.max(bw[p.bone] || 0, wb);
      });
      const crease = 1 - 0.62 * Math.max(0, 1 - Math.abs(d2 - d1) / (cell * 0.55)) * (d1 > -K ? 1 : 0);
      const blot = hash(Math.floor(x * 9), Math.floor(y * 9), Math.floor(z * 9)) > 0.8 ? 0.74 : 1, under = 0.72 + 0.28 * Math.min(1, Math.max(0, g.y + 1));
      const sh = crease * blot * under / tot; col.push(r * sh, gr * sh, bl * sh);
      const top = Object.entries(bw).sort((a, b) => b[1] - a[1]).slice(0, 4), s = top.reduce((q, t) => q + t[1], 0);
      for (let q = 0; q < 4; q++) { si.push(top[q] ? boneIdx[top[q][0]] : 0); sw.push(top[q] ? top[q][1] / s : 0); }
    }
    const quad = (a, b, cc, d, flip) => { if (a < 0 || b < 0 || cc < 0 || d < 0) return; flip ? idx.push(a, cc, b, a, d, cc) : idx.push(a, b, cc, a, cc, d); };
    for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
      const s = val[at(i, j, k)] < 0;
      if (s !== (val[at(i + 1, j, k)] < 0)) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
      if (s !== (val[at(i, j + 1, k)] < 0)) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
      if (s !== (val[at(i, j, k + 1)] < 0)) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
    }
    return { pos, nor, col, si, sw, idx };
  }

  // 뿔·이빨·눈은 단순 도형으로 덧붙인다
  function addHard(out, list, boneIdx) {
    const col = new THREE.Color(), up = V(0, 1, 0);
    list.forEach(p => {
      let g;
      if (p.ball) { g = new THREE.SphereGeometry(p.ball, 14, 10); g.scale(1, 1, p.sq || 1); g.translate(...p.a); }
      else {
        const a = V(...p.a), d = V(...p.b).sub(a), len = d.length();
        g = new THREE.ConeGeometry(p.r, len, 7, 3); g.translate(0, len / 2 - p.r * 0.4, 0);
        g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize()))); g.translate(a.x, a.y, a.z);
      }
      const base = out.pos.length / 3, P = g.attributes.position, N = g.attributes.normal; col.setHex(p.col).convertSRGBToLinear();
      for (let i = 0; i < P.count; i++) {
        const tip = p.ball ? 1 : 0.55 + 0.45 * Math.min(1, V(P.getX(i), P.getY(i), P.getZ(i)).distanceTo(V(...p.a)) / 0.12); // 뿌리는 어둡게
        out.pos.push(P.getX(i), P.getY(i), P.getZ(i)); out.nor.push(N.getX(i), N.getY(i), N.getZ(i));
        out.col.push(col.r * tip, col.g * tip, col.b * tip); out.si.push(boneIdx[p.bone], 0, 0, 0); out.sw.push(1, 0, 0, 0);
      }
      for (let i = 0; i < g.index.count; i++) out.idx.push(base + g.index.getX(i));
    });
    return out;
  }
  function toGeometry(o) {
    const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
    f('position', o.pos, 3); f('normal', o.nor, 3); f('color', o.col, 3); f('skinWeight', o.sw, 4);
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(o.si, 4)); g.setIndex(o.idx);
    return g;
  }

  /* ------------------------------ 템플릿 ------------------------------ */
  const templates = {};
  function getTemplate(kind) {
    if (templates[kind]) return templates[kind];
    const d = DEMONS[kind], bones = [];
    Object.entries(d.bones).forEach(([n, [p, x, y, z]]) => { bones.push([n, p, x, y, z]); });
    Object.entries(d.bones).forEach(([n, [p, x, y, z]]) => { if (n.endsWith('L')) bones.push([mirrorBone(n), mirrorBone(p), -x, y, z]); });
    const boneIdx = {}; bones.forEach((b, i) => { boneIdx[b[0]] = i; });
    const empty = () => ({ pos: [], nor: [], col: [], si: [], sw: [], idx: [] }), flesh = expand(d.flesh), hard = expand(d.hard);
    const body = [1, 1.9].map(s => toGeometry(addHard(sculpt(flesh, d.cell * s, boneIdx), hard, boneIdx))); // 가까이용, 멀리용
    const glow = toGeometry(addHard(empty(), expand(d.glow).concat(d.pupil || []), boneIdx));
    return (templates[kind] = { d, bones, body, glow });
  }

  const hitMat = new THREE.MeshBasicMaterial({ color: 0x22ff88, wireframe: true });
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, skinning: true });

  /* ------------------------------ 인스턴스 ------------------------------ */
  const _p = new THREE.Vector3(), _s = new THREE.Sphere();
  function createDemon(kind, { scale = 1, tint = null } = {}) {
    const tpl = getTemplate(kind), d = tpl.d, root = new THREE.Group(), holder = new THREE.Group();
    holder.scale.setScalar(scale); root.add(holder);
    const B = {}, rest = {}, list = tpl.bones.map(([n]) => { const b = new THREE.Bone(); b.name = n; B[n] = b; return b; }), abs = {};
    tpl.bones.forEach(([n, p, x, y, z]) => {
      abs[n] = V(x, y, z); const b = B[n];
      if (p) { b.position.copy(abs[n]).sub(abs[p]); B[p].add(b); } else { b.position.copy(abs[n]); holder.add(b); }
      rest[n] = b.position.clone();
    });
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, skinning: true, roughness: 0.82, metalness: 0.02, emissive: 0x000000, emissiveIntensity: 0 });
    mat.defines = Object.assign({}, mat.defines, { TOON_CHARACTER: '' });
    if (tint) mat.color.set(tint);
    root.updateMatrixWorld(true);
    // 배율은 holder 에만 있으므로 뼈 기준 자세는 배율이 없는 좌표로 만든다
    const inv = tpl.bones.map(([, , x, y, z]) => new THREE.Matrix4().makeTranslation(-x, -y, -z)), skel = new THREE.Skeleton(list, inv);
    const mesh = new THREE.SkinnedMesh(tpl.body[0], mat), glow = new THREE.SkinnedMesh(tpl.glow, glowMat);
    [mesh, glow].forEach(m => { m.frustumCulled = false; holder.add(m); m.bind(skel, new THREE.Matrix4()); m.bindMode = 'detached'; m.bindMatrixInverse.identity(); });
    // detached: 뼈 행렬에 이미 월드 변환이 들어 있으므로 메시 자신의 변환을 상쇄한다
    [mesh, glow].forEach(m => { m.updateMatrixWorld = function (f) { THREE.Object3D.prototype.updateMatrixWorld.call(this, f); this.bindMatrixInverse.copy(this.matrixWorld).invert(); }; });

    const hitParts = [], reg = (m, bone, zone) => { m.userData.hitZone = zone; m.userData.isHead = zone === 'head'; m.visible = false; B[bone].add(m); hitParts.push(m); return m; };
    const [hx, hy, hz, hr] = d.hit.head, headMesh = reg(new THREE.Mesh(new THREE.SphereGeometry(hr, 10, 8), hitMat), 'head', 'head');
    headMesh.position.set(hx, hy, hz).sub(abs.head);
    const [br, y0, y1] = d.hit.body, bz = d.hit.bodyZ, bodyMesh = reg(new THREE.Mesh(new THREE.CylinderGeometry(br, br, bz ? bz[1] - bz[0] : y1 - y0, 10), hitMat), 'hips', 'chest');
    bodyMesh.position.set(0, (y0 + y1) / 2, bz ? (bz[0] + bz[1]) / 2 : 0).sub(abs.hips); if (bz) bodyMesh.rotation.x = Math.PI / 2;
    [['armL', 'foreL', 'arm'], ['armR', 'foreR', 'arm'], ['legL', 'shinL', 'leg'], ['legR', 'shinR', 'leg'], ['shinL', 'footL', 'leg'], ['shinR', 'footR', 'leg']].forEach(([a, b, z]) => {
      if (!B[a] || !B[b]) return;
      const v = abs[b].clone().sub(abs[a]), r = 0.055 * d.height, m = reg(new THREE.Mesh(new THREE.CylinderGeometry(r, r, v.length() * (z === 'arm' ? 1.5 : 1.15), 7), hitMat), a, z);
      m.quaternion.setFromUnitVectors(V(0, 1, 0), v.clone().normalize()); m.position.copy(v).multiplyScalar(z === 'arm' ? 0.75 : 0.5);
    });
    ['foreL', 'foreR'].forEach(n => { // 팔뚝
      if (!B[n]) return; const r = 0.05 * d.height * (d.gunArms ? 1.5 : 1), m = reg(new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.2 * d.height, 7), hitMat), n, 'arm'); m.position.set(n === 'foreL' ? .08 : -.08, -.09 * d.height, .02);
    });

    const base = root.updateMatrixWorld;
    root.updateMatrixWorld = function (f) { if (this.visible) base.call(this, f); };

    const st = { phase: Math.random() * 6, speed: 0, want: {}, t: Math.random() * 10 };
    const rot = (n, x, y = 0, z = 0) => { if (B[n]) B[n].rotation.set(x, y, z); };
    // a: 공격 진행도 0..1 (앞 45% 는 준비, 그 뒤 휘두름)
    function animate(dt) {
      const o = st.want, sp = st.speed += ((o.speed || 0) - st.speed) * Math.min(1, dt * 10), run = Math.min(1, sp / 5.5); st.t += dt;
      st.phase += dt * (3.2 + sp * 1.75 / Math.max(0.8, d.height * 0.5));
      const s = Math.sin(st.phase), co = Math.cos(st.phase), a = o.attack || 0, wind = a > 0 ? Math.min(1, a / 0.45) : 0, hit = a > 0.45 ? Math.min(1, (a - 0.45) / 0.2) * (a > 0.8 ? (1 - a) / 0.2 : 1) : 0;
      const fl = o.flinch || 0, side = o.flinchSide || 1, br = Math.sin(st.t * 2.1) * 0.03, raise = a > 0 ? wind * (1 - (a > 0.45 ? Math.min(1, (a - 0.45) / 0.15) : 0)) : 0;
      if (d.pose) d.pose({ B, rest, rot, t: st.t, s, co, run, a, wind, hit, raise, fl, side, o });
      else if (d.anim === 'human') {
        const L = d.lean, sw = run * 0.95;
        rot('hips', 0, s * 0.10 * run, 0); B.hips.position.y = rest.hips.y - 0.03 + Math.abs(co) * 0.07 * run - (o.crouch ? .22 : 0);
        rot('torso', L + run * 0.16 + br - raise * 0.35 + hit * 0.45 - fl * 0.45, -s * 0.16 * run + fl * 0.3 * side, fl * 0.2 * side);
        rot('head', -L * 0.75 - run * 0.1 - (o.aimPitch || 0) * 0.6 - fl * 0.5 - raise * 0.15, 0, Math.sin(st.t * 1.3) * 0.06);
        const both = d.gunArms || o.twoHand, A = d.arms;
        if (d.gunArms) { const r = (o.recoil || 0) * 0.6; ['L', 'R'].forEach((q, i) => { const f = o.aim ? 1 : 0.45; rot('arm' + q, A[0] * f - r - (o.aimPitch || 0) * f, 0, (i ? 1 : -1) * 0.34 * f); rot('fore' + q, A[1] * f, 0, (i ? 1 : -1) * 0.12); }); }
        else {
          rot('armL', A[0] - s * 0.5 * run + br * 2 - (both ? raise * 1.9 - hit * 0.5 : -raise * 0.4), 0, -0.05); rot('foreL', A[1] + s * 0.18 * run, 0, 0);
          rot('armR', A[0] + s * 0.5 * run - br * 2 - raise * 2.1 - hit * 0.7, 0, 0.05 + raise * 0.5 - hit * 0.5); rot('foreR', A[1] - s * 0.18 * run - raise * 0.4 + hit * 0.8, 0, 0);
        }
        rot('legL', -0.22 - s * sw - (o.crouch ? .6 : 0), 0, 0); rot('legR', -0.22 + s * sw - (o.crouch ? .6 : 0), 0, 0);
        rot('shinL', 0.24 + Math.max(0, co) * 1.1 * run + (o.crouch ? 1 : 0)); rot('shinR', 0.24 + Math.max(0, -co) * 1.1 * run + (o.crouch ? 1 : 0)); rot('footL', -0.05 + s * 0.3 * run); rot('footR', -0.05 - s * 0.3 * run);
      } else if (d.anim === 'beast') {
        B.hips.position.y = rest.hips.y + Math.abs(s) * 0.10 * run - raise * 0.12;
        rot('hips', s * 0.10 * run + raise * 0.12, 0, fl * 0.15 * side); rot('torso', -s * 0.08 * run + br, Math.sin(st.t * 1.1) * 0.05, 0); rot('head', -raise * 0.35 + hit * 0.3 - fl * 0.4 + br, Math.sin(st.t * 1.7) * 0.10 * (1 - run), 0);
        rot('jaw', 0.12 + Math.abs(Math.sin(st.t * 2.4)) * 0.12 + raise * 0.5 + (o.charge ? 0.45 : 0) - hit * 0.3);
        const w = 0.85 * run; rot('armL', s * w); rot('armR', -s * w * 0.8 + 0.1); rot('foreL', Math.max(0, -co) * -0.7 * run); rot('foreR', Math.max(0, co) * -0.7 * run); rot('legL', -s * w); rot('legR', s * w); rot('shinL', Math.max(0, co) * 0.8 * run); rot('shinR', Math.max(0, -co) * 0.8 * run);
      } else {
        const small = d.anim === 'skull', bob = Math.sin(st.t * (small ? 5 : 1.9)) * (small ? 0.05 : 0.10);
        B.hips.position.y = rest.hips.y + bob; rot('hips', (o.charge ? 0.28 : run * 0.14) - raise * 0.35 - fl * 0.5 - (o.aimPitch || 0) * 0.7, 0, Math.sin(st.t * 1.3) * 0.07 + fl * 0.3 * side);
        rot('jaw', 0.10 + Math.abs(Math.sin(st.t * (small ? 9 : 1.6))) * 0.14 + wind * 0.5 * (a > 0.75 ? 0.2 : 1) + (o.charge ? 0.4 : 0)); rot('torso', small ? 0 : Math.sin(st.t * 2) * 0.15);
        if (small) B.torso.scale.set(0.85 + 0.25 * Math.random(), 0.8 + 0.5 * Math.random(), 0.8 + 0.6 * Math.random() + (o.charge ? 0.8 : 0));
        else rot('head', Math.sin(st.t * 0.9) * 0.05, Math.sin(st.t * 0.7) * 0.10);
      }
    }
    animate(0.001);

    let pending = 0, tick = Math.floor(Math.random() * 3), far = false;
    return {
      isGlb: true, isDemon: true, kind, root, role: kind, flying: !!d.flying, mass: d.mass || 1, stature: THREE.MathUtils.clamp(d.hit.head[1] * scale / 1.61, 0.5, 1.6), bones: B,
      setPose(pose, o = {}) { st.want = o; }, setAction() { return true; },
      reset() { st.want = {}; st.speed = 0; pending = 0.05; },
      update(dt, camera, frustum, frozen = false) {
        root.getWorldPosition(_p); const dd = camera.position.distanceTo(_p); _p.y += 1; _s.set(_p, 2);
        const seen = !frustum || frustum.intersectsSphere(_s); holder.visible = seen;
        far = far ? dd > 15 : dd > 17; mesh.geometry = tpl.body[far ? 1 : 0]; mesh.castShadow = dd < 16;
        pending += dt; tick++;
        if (!frozen && seen && (dd < 25 || tick % 2 === 0)) { animate(Math.min(0.1, pending)); pending = 0; }
        return dd;
      },
      dispose() { if (root.parent) root.parent.remove(root); mat.dispose(); skel.dispose(); hitParts.forEach(p => p.geometry.dispose()); },
      hitParts, headMesh, bodyMesh, torsoMat: { emissive: mat.emissive, get emissiveIntensity() { return mat.emissiveIntensity / 0.3; }, set emissiveIntensity(v) { mat.emissiveIntensity = v * 0.3; } },
      weaponSocket: null, flashMesh: new THREE.Object3D(), laserBeam: null
    };
  }

  // 다른 파일(hive-rig.js)이 같은 도구로 만든 도안을 더할 수 있다. pose 함수가 있으면 anim 대신 그것으로 움직인다
  window.ApexDemonRig = { get KINDS() { return Object.keys(DEMONS); }, createDemon, warm: getTemplate, register: defs => Object.assign(DEMONS, defs), parts: { e, c, spike, ball, HUMAN } };
})();
