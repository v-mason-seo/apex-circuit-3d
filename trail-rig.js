/* =========================================================================
   TRAIL RIG — 스테이지 5 의 괴물 모델 5종 (정글의 사냥꾼과 사막의 전갈)
   - 도안의 형식과 pose 함수의 인자는 hive-rig.js 와 같다. 이름은 들여쓰기 네 칸 줄에서 시작해야 tools/check-stages.mjs 가 찾는다.
   좌표: 정면 +Z, 왼쪽 +X, 단위 m. 이름이 L 로 끝나는 뼈와 side 가 1 인 조각은 오른쪽을 자동으로 만든다.
   ========================================================================= */
(() => {
  'use strict';
  const { e, c, spike, ball } = window.ApexDemonRig.parts, BONE = 0xeadfc2, DARK = 0x1a1410;
  const row = (n, f) => Array.from({ length: n }, (_, i) => f(i, n > 1 ? i / (n - 1) : 0)), sin = Math.sin, max = Math.max, abs = Math.abs;
  // 여섯 다리 걸음. n: 앞·가운데·뒤 다리 이름
  const scuttle = (p, n, k) => { const w = p.t * 11; n.forEach((q, i) => [['L', 1], ['R', -1]].forEach(([s, d], j) => { const f = (i + j) % 2 ? Math.PI : 0; p.rot(q + s, 0, sin(w + f) * k * p.run, d * max(0, Math.cos(w + f)) * .3 * p.run); })); };

  const DEFS = {
    /* 랩터: 수풀에서 튀어나와 무리로 덮친다 */
    raptor: (() => {
      const S = 0x3f8a4a, B = 0xd8b46a, D = 0x22523a, R = 0xe0662a;
      return {
        height: 1.55, cell: 0.034, mass: .8,
        bones: { hips: [null, 0, .95, -.12], torso: ['hips', 0, 1.02, .10], neck: ['torso', 0, 1.18, .36], head: ['neck', 0, 1.50, .52], jaw: ['head', 0, 1.44, .58], armL: ['torso', .16, 1.02, .34], foreL: ['armL', .22, .84, .48], legL: ['hips', .17, .92, -.12], shinL: ['legL', .22, .52, .06], footL: ['shinL', .22, .26, -.20], tailA: ['hips', 0, .98, -.42], tailB: ['tailA', 0, 1.02, -.90] },
        hit: { head: [0, 1.54, .70, .19], body: [.24, .6, 1.3], bodyZ: [-.5, .45] },
        flesh: [
          e('torso', [0, 1.04, .14], [.21, .23, .32], S), e('torso', [0, .92, .18], [.15, .13, .27], B), e('hips', [0, .98, -.18], [.20, .22, .26], S), e('torso', [0, 1.20, .06], [.11, .08, .32], D), c('neck', [0, 1.14, .34], [0, 1.50, .52], .14, .10, S), c('neck', [0, 1.06, .42], [0, 1.40, .58], .07, .06, B),
          e('head', [0, 1.56, .62], [.11, .10, .16], S), e('head', [0, 1.54, .82], [.075, .06, .17], S), e('head', [0, 1.63, .62], [.07, .05, .15], R), e('jaw', [0, 1.44, .76], [.065, .035, .19], B),
          c('armL', [.15, 1.02, .34], [.22, .84, .48], .06, .04, S, 1), c('foreL', [.22, .84, .48], [.18, .76, .66], .04, .028, D, 1),
          c('legL', [.16, .94, -.12], [.23, .54, .06], .16, .085, S, 1), c('shinL', [.23, .52, .06], [.22, .26, -.20], .075, .04, S, 1), c('footL', [.22, .26, -.20], [.22, .06, .02], .042, .045, D, 1),
          c('tailA', [0, .98, -.36], [0, 1.02, -.90], .15, .085, S), c('tailB', [0, 1.02, -.88], [0, 1.12, -1.56], .085, .02, D)
        ],
        hard: [
          ...row(5, i => spike('neck', [0, 1.60 - i * .10, .44 - i * .07], [0, 1.80 - i * .10, .24 - i * .08], .035, R)), ...row(4, i => spike('hips', [0, 1.24 - i * .02, .12 - i * .15], [0, 1.38 - i * .03, .0 - i * .16], .03, R)), ...row(4, i => spike('head', [.05, 1.51, .94 - i * .06], [.05, 1.45, .95 - i * .06], .013, BONE, 1)), ...row(3, i => spike('jaw', [.045, 1.455, .90 - i * .07], [.045, 1.505, .91 - i * .07], .011, BONE, 1)),
          ...[-.05, 0, .05].map(d => spike('footL', [.22 + d, .05, .05], [.22 + d * 1.4, .01, .17], .024, DARK, 1)), spike('footL', [.17, .10, .03], [.15, .20, .17], .03, BONE, 1), ...[-.02, .02].map(d => spike('foreL', [.18 + d, .76, .66], [.17 + d, .67, .74], .016, DARK, 1))
        ],
        glow: [ball('head', [.088, 1.59, .70], .026, 0xffe03a, 1)],
        pose(p) {
          const { B, rest, rot, s, co, run, raise, hit, t, fl, side, o } = p, w = run * .95, air = o.charge ? 1 : 0; B.hips.position.y = rest.hips.y - .03 + abs(co) * .10 * run - raise * .16; rot('hips', run * .08 + raise * .15 - air * .2, 0, fl * .25 * side); rot('torso', -raise * .15 + hit * .2 + sin(t * 2) * .03, -s * .06 * run, 0); rot('neck', .1 + run * .35 + raise * .25 + hit * .35 - sin(t * 2.2) * .05, sin(t * 1.3) * .25 * (1 - run), 0); rot('head', -.1 - run * .35 - raise * .3 - hit * .2, sin(t * 1.9) * .2 * (1 - run), sin(t * 1.1) * .12); rot('jaw', .1 + abs(sin(t * 5)) * .14 + (raise + air) * .55);
          rot('armL', -.2 + s * .2 * run - air * .9); rot('armR', -.2 - s * .2 * run - air * .9); rot('foreL', -.3 - air * .4); rot('foreR', -.3 - air * .4); rot('legL', -s * w - air * .9); rot('legR', s * w - air * .9); rot('shinL', max(0, co) * .9 * run + air * .5); rot('shinR', max(0, -co) * .9 * run + air * .5); rot('footL', -max(0, co) * .5 * run); rot('footR', -max(0, -co) * .5 * run); rot('tailA', -.05 - run * .1, sin(t * 3 + run * s) * .2, 0); rot('tailB', -.05, sin(t * 3 - .9) * .3, 0);
        }
      };
    })(),

    /* 덫꽃: 뿌리로 기어 다니는 식충 식물. 씨앗 폭탄을 뱉는다 */
    bloom: (() => {
      const S = 0x4a7a2c, D = 0x2c5226, P = 0xd03a6a, P2 = 0x8a1f52, Y = 0xf0c04a;
      return {
        height: 2.1, cell: 0.042, mass: 1.3,
        bones: { hips: [null, 0, .34, 0], stem: ['hips', 0, .50, 0], torso: ['stem', 0, 1.02, -.08], head: ['torso', 0, 1.50, .02], jaw: ['head', 0, 1.46, .12], armL: ['stem', .12, .78, 0], foreL: ['armL', .62, 1.06, .16], legL: ['hips', .20, .30, .20], shinL: ['legL', .58, .34, .46], legBL: ['hips', .20, .30, -.20], shinBL: ['legBL', .58, .34, -.46] },
        hit: { head: [0, 1.64, .22, .30], body: [.26, .2, 1.35] },
        flesh: [
          e('hips', [0, .34, 0], [.30, .24, .30], D), e('hips', [0, .50, 0], [.20, .16, .20], S), c('stem', [0, .48, 0], [0, 1.02, -.08], .15, .12, S), c('torso', [0, 1.02, -.08], [0, 1.50, .02], .12, .15, S),
          e('head', [0, 1.70, .10], [.30, .20, .30], P), e('head', [0, 1.72, .36], [.20, .12, .18], P), e('head', [0, 1.84, .06], [.19, .09, .22], P2), e('jaw', [0, 1.46, .26], [.25, .09, .28], P2), e('jaw', [0, 1.52, .26], [.17, .05, .20], Y), e('head', [0, 1.52, -.06], [.20, .14, .18], D),
          c('armL', [.10, .80, 0], [.62, 1.06, .16], .07, .05, S, 1), e('foreL', [.80, 1.06, .28], [.24, .045, .15], S, 1), e('foreL', [1.00, 1.00, .40], [.16, .04, .10], D, 1),
          c('legL', [.16, .32, .16], [.58, .38, .46], .11, .075, D, 1), c('shinL', [.58, .38, .46], [.86, .05, .66], .075, .03, S, 1), c('legBL', [.16, .32, -.16], [.58, .38, -.46], .11, .075, D, 1), c('shinBL', [.58, .38, -.46], [.86, .05, -.66], .075, .03, S, 1)
        ],
        hard: [
          ...row(8, i => { const a = .5 + i * .755, x = Math.sin(a), z = -Math.cos(a); return spike('head', [x * .24, 1.68, .04 + z * .20], [x * .66, 1.86 + (i % 2) * .12, -.02 + z * .46], .12, i % 2 ? 0xff7a9a : P); }), ...row(5, i => spike('head', [-.14 + i * .07, 1.64, .46 - abs(i - 2) * .03], [-.14 + i * .07, 1.50, .50 - abs(i - 2) * .03], .024, BONE)), ...row(5, i => spike('jaw', [-.15 + i * .075, 1.48, .46 - abs(i - 2) * .03], [-.15 + i * .075, 1.61, .49 - abs(i - 2) * .03], .022, BONE)), ...row(4, i => spike('stem', [.10 * (i % 2 ? 1 : -1), .60 + i * .13, .02], [.28 * (i % 2 ? 1 : -1), .68 + i * .13, .04], .03, BONE))
        ],
        glow: [ball('jaw', [0, 1.56, .22], .10, 0xffd84a, 0, .5), ball('head', [.17, 1.79, .33], .03, 0xfff08a, 1), ball('hips', [.18, .42, .20], .05, 0xb0ff4a, 1)],
        pose(p) { const { B, rest, rot, t, run, raise, hit, fl, side, o } = p, w = sin(t * 1.6); B.hips.position.y = rest.hips.y + abs(sin(t * 8)) * .04 * run; rot('hips', 0, sin(t * 5) * .08 * run, 0); rot('stem', w * .05 - raise * .25 + hit * .3, 0, w * .09 + fl * .3 * side); rot('torso', -raise * .35 + hit * .45, 0, -w * .07); rot('head', raise * .15 - hit * .25 - (o.aimPitch || 0) * .6, sin(t * 1.1) * .15, w * .05); rot('jaw', .12 + abs(sin(t * 2.1)) * .12 + raise * .2 + hit * .75); B.head.scale.setScalar(1 + raise * .18 - hit * .08); rot('armL', sin(t * 2) * .1, 0, .1 + sin(t * 1.7) * .15 + raise * .4); rot('armR', sin(t * 2 + 1) * .1, 0, -.1 - sin(t * 1.7 + 1) * .15 - raise * .4); scuttle(p, ['leg', 'legB'], .35); }
      };
    })(),

    /* 전갈: 집게로 몸을 가리고 꼬리에서 독침을 쏜다 */
    scorp: (() => {
      const S = 0xc07a34, D = 0x7a4322, L = 0xe8b468;
      return {
        height: 1.7, cell: 0.042, mass: 1.6,
        bones: { hips: [null, 0, .50, -.10], torso: ['hips', 0, .54, .10], head: ['torso', 0, .56, .50], armL: ['torso', .28, .52, .40], foreL: ['armL', .70, .60, .62], pinL: ['foreL', .74, .62, 1.0], legAL: ['hips', .30, .50, .16], legBL: ['hips', .32, .50, -.10], legCL: ['hips', .30, .50, -.36], tailA: ['hips', 0, .62, -.58], tailB: ['tailA', 0, 1.02, -.86], tailC: ['tailB', 0, 1.50, -.72], sting: ['tailC', 0, 1.70, -.28] },
        hit: { head: [0, .62, .60, .20], body: [.36, .3, .95], bodyZ: [-.6, .5] },
        flesh: [
          e('torso', [0, .58, .18], [.34, .18, .38], S), e('hips', [0, .58, -.26], [.33, .19, .40], S), ...row(4, i => e(i < 2 ? 'torso' : 'hips', [0, .72, .26 - i * .22], [.24, .07, .10], D)), e('hips', [0, .44, -.06], [.26, .10, .46], L), e('head', [0, .60, .54], [.17, .11, .15], S),
          c('armL', [.26, .52, .40], [.70, .60, .62], .10, .08, D, 1), e('foreL', [.74, .62, .84], [.17, .13, .24], S, 1), c('foreL', [.84, .62, .96], [.76, .62, 1.34], .085, .03, S, 1), c('pinL', [.64, .62, .98], [.66, .62, 1.30], .06, .025, D, 1),
          ...[['A', .16, .44], ['B', -.10, -.06], ['C', -.36, -.62]].flatMap(([n, z, q]) => [c(`leg${n}L`, [.28, .50, z], [.72, .74, (z + q) / 2], .07, .05, D, 1), c(`leg${n}L`, [.72, .74, (z + q) / 2], [1.00, .05, q], .05, .028, S, 1)]),
          c('tailA', [0, .60, -.56], [0, 1.02, -.86], .17, .14, S), c('tailB', [0, 1.02, -.86], [0, 1.50, -.72], .14, .115, S), c('tailC', [0, 1.50, -.72], [0, 1.70, -.30], .11, .09, D), e('sting', [0, 1.68, -.16], [.12, .13, .16], L)
        ],
        hard: [spike('sting', [0, 1.66, -.04], [0, 1.42, .22], .06, DARK), spike('head', [.06, .55, .66], [.03, .50, .78], .03, BONE, 1), ...row(3, i => spike('foreL', [.88, .68, .80 + i * .12], [1.00, .76, .84 + i * .12], .03, BONE, 1)), ...row(3, i => spike(['tailA', 'tailB', 'tailC'][i], [0, .96 + i * .34, -.92 + i * .12], [0, 1.08 + i * .36, -1.10 + i * .14], .04, BONE)), ...row(3, i => spike('hips', [.28, .68, .0 - i * .2], [.42, .80, -.06 - i * .2], .035, BONE, 1))],
        glow: [ball('head', [.07, .67, .65], .026, 0x6affd8, 1), ball('head', [.13, .645, .61], .018, 0x6affd8, 1), ball('sting', [0, 1.72, -.06], .065, 0x58ffc8)],
        pose(p) { const { B, rest, rot, t, run, raise, hit, a, fl, side } = p, b = sin(t * 2); B.hips.position.y = rest.hips.y + b * .015 + abs(sin(t * 11)) * .025 * run; rot('hips', 0, 0, fl * .12 * side); rot('torso', -raise * .1, sin(t * 1.2) * .05, 0); rot('head', b * .05); rot('armL', -raise * .3, .1 + sin(t * 1.5) * .08 + raise * .35 - hit * .5, .05); rot('armR', -raise * .3, -.1 - sin(t * 1.5) * .08 - raise * .35 + hit * .5, -.05); rot('pinL', 0, -.1 - abs(sin(t * 3)) * .2 - raise * .2, 0); rot('pinR', 0, .1 + abs(sin(t * 3)) * .2 + raise * .2, 0); scuttle(p, ['legA', 'legB', 'legC'], .4); const k = a > 0 ? 1 : 0; rot('tailA', -raise * .35 + hit * .5 + b * .05, sin(t * 1.4) * .1, 0); rot('tailB', -raise * .3 + hit * .45 + b * .05, sin(t * 1.4 - .6) * .12, 0); rot('tailC', -raise * .2 + hit * .45 * k, 0, 0); rot('sting', .1 - raise * .4 + hit * .6); }
      };
    })(),

    /* 이끼 거상: 신전을 지키는 돌덩이 (정예) */
    golem: (() => {
      const S = 0x8b8f7c, D = 0x5f6456, M = 0x5a8a2c;
      return {
        height: 3.1, cell: 0.064, mass: 4,
        bones: { hips: [null, 0, 1.15, 0], torso: ['hips', 0, 1.45, 0], head: ['torso', 0, 2.34, .26], armL: ['torso', .74, 2.16, .04], foreL: ['armL', 1.06, 1.48, .08], legL: ['hips', .34, 1.05, 0], shinL: ['legL', .42, .56, .06] },
        hit: { head: [0, 2.50, .36, .30], body: [.68, .9, 2.3] },
        flesh: [
          e('hips', [0, 1.14, 0], [.44, .28, .34], D), e('torso', [0, 1.54, .02], [.48, .30, .36], S), e('torso', [0, 2.00, .0], [.74, .42, .46], S), e('torso', [.44, 2.28, -.04], [.36, .24, .36], D, 1), e('torso', [0, 2.38, -.14], [.50, .18, .34], M), e('torso', [.58, 2.48, -.06], [.30, .10, .28], M, 1), e('head', [0, 2.50, .30], [.27, .28, .24], S), e('head', [0, 2.66, .28], [.24, .10, .22], M), e('head', [0, 2.56, .46], [.25, .05, .08], D),
          e('armL', [.82, 2.10, .04], [.30, .32, .30], S, 1), c('armL', [.86, 2.0, .04], [1.06, 1.50, .08], .22, .19, D, 1), c('foreL', [1.06, 1.48, .08], [1.14, .92, .20], .25, .33, S, 1), e('foreL', [1.16, .74, .24], [.34, .30, .34], D, 1), c('legL', [.32, 1.02, 0], [.42, .60, .06], .25, .22, S, 1), c('shinL', [.42, .56, .06], [.42, .20, .02], .24, .29, D, 1), e('shinL', [.42, .14, .12], [.32, .15, .38], S, 1)
        ],
        hard: [spike('head', [.20, 2.66, .22], [.48, 3.06, .08], .09, S, 1), ...row(3, i => spike('torso', [.30 + i * .2, 2.48 - i * .05, -.22], [.40 + i * .26, 2.90 - i * .12, -.46], .10, D, 1)), ...row(3, i => spike('foreL', [1.34, 1.36 - i * .22, .10], [1.60, 1.44 - i * .22, .02], .08, S, 1)), ...row(4, i => spike('head', [-.12 + i * .08, 2.34, .48], [-.12 + i * .08, 2.24, .50], .04, BONE))],
        glow: [ball('head', [.11, 2.52, .52], .045, 0x6affb0, 1), ball('torso', [0, 2.00, .44], .15, 0x6affb0, 0, .5), ...row(3, i => ball('torso', [.20 + i * .15, 2.10 - i * .06, .43 - i * .06], .035, 0x6affb0, 1, .6)), ball('foreL', [1.16, 1.14, .46], .07, 0x6affb0, 1, .6)],
        pose(p) { const { B, rest, rot, s, co, run, raise, hit, t, fl, side, o } = p, w = run * .6, k = o.charge ? 1 : 0; B.hips.position.y = rest.hips.y + abs(co) * .07 * run - hit * .12; rot('hips', 0, s * .12 * run, s * .05 * run); rot('torso', .06 + sin(t * 1.3) * .02 - raise * .35 + hit * .6 + k * .5, -s * .15 * run, fl * .06 * side); rot('head', -.05 - raise * .1 + hit * .1 - k * .3, sin(t * .9) * .15 * (1 - run), 0); rot('armL', -s * .45 * run - raise * 2.5 + hit * .1 - k * .9, 0, .08 - raise * .2); rot('armR', s * .45 * run - raise * 2.5 + hit * .1 - k * .9, 0, -.08 + raise * .2); rot('foreL', -.2 - raise * .3 - k * .6); rot('foreR', -.2 - raise * .3 - k * .6); rot('legL', -s * w); rot('legR', s * w); rot('shinL', max(0, co) * .6 * run); rot('shinR', max(0, -co) * .6 * run); }
      };
    })(),

    /* 모래 여제: 보스. 등에 사원 조각을 얹은 거대한 전갈 */
    empress: (() => {
      const S = 0xb8622c, D = 0x5e2a20, L = 0xf0b85a, G = 0x3a2230;
      return {
        height: 3.4, cell: 0.066, mass: 7,
        bones: { hips: [null, 0, 1.10, -.20], torso: ['hips', 0, 1.20, .25], head: ['torso', 0, 1.34, 1.00], jaw: ['head', 0, 1.16, 1.10], armL: ['torso', .60, 1.20, .78], foreL: ['armL', 1.36, 1.56, 1.06], pinL: ['foreL', 1.30, 1.56, 1.70], legAL: ['hips', .58, 1.06, .36], legBL: ['hips', .64, 1.06, -.16], legCL: ['hips', .58, 1.06, -.70], tailA: ['hips', 0, 1.30, -1.10], tailB: ['tailA', 0, 2.08, -1.66], tailC: ['tailB', 0, 2.98, -1.44], sting: ['tailC', 0, 3.40, -.66] },
        hit: { head: [0, 1.48, 1.20, .34], body: [.72, .7, 2.0], bodyZ: [-1.1, .9] },
        flesh: [
          e('torso', [0, 1.28, .40], [.70, .40, .72], S), e('hips', [0, 1.26, -.52], [.68, .42, .78], S), e('hips', [0, .98, -.10], [.52, .22, .92], L), ...row(5, i => e(i < 2 ? 'torso' : 'hips', [0, 1.62 - abs(i - 2) * .03, .62 - i * .42], [.50, .13, .20], D)), e('head', [0, 1.44, 1.10], [.36, .24, .32], S), e('head', [0, 1.62, 1.02], [.28, .12, .26], D), e('jaw', [0, 1.20, 1.24], [.24, .10, .22], G),
          c('armL', [.54, 1.20, .78], [1.36, 1.56, 1.06], .22, .17, D, 1), e('foreL', [1.44, 1.58, 1.42], [.36, .28, .48], S, 1), c('foreL', [1.66, 1.58, 1.66], [1.48, 1.56, 2.44], .19, .06, S, 1), c('pinL', [1.22, 1.56, 1.68], [1.28, 1.56, 2.36], .14, .05, D, 1),
          ...[['A', .36, .92], ['B', -.16, -.12], ['C', -.70, -1.22]].flatMap(([n, z, q]) => [c(`leg${n}L`, [.54, 1.06, z], [1.44, 1.62, (z + q) / 2], .17, .12, D, 1), c(`leg${n}L`, [1.44, 1.62, (z + q) / 2], [2.00, .08, q], .12, .055, S, 1)]),
          c('tailA', [0, 1.26, -1.06], [0, 2.08, -1.66], .36, .29, S), c('tailB', [0, 2.08, -1.66], [0, 2.98, -1.44], .28, .23, S), c('tailC', [0, 2.98, -1.44], [0, 3.40, -.70], .22, .18, D), e('sting', [0, 3.38, -.44], [.24, .26, .32], L)
        ],
        hard: [
          spike('sting', [0, 3.34, -.22], [0, 2.82, .34], .13, DARK), spike('head', [.13, 1.14, 1.38], [.05, 1.02, 1.66], .065, BONE, 1), ...row(4, i => spike('head', [-.24 + i * .16, 1.70, .98], [-.34 + i * .227, 2.16 + (i % 3 ? .14 : 0), .84], .07, L)), ...row(4, i => spike('foreL', [1.72, 1.72, 1.16 + i * .24], [1.98, 1.94, 1.20 + i * .26], .07, BONE, 1)), ...row(4, i => spike('hips', [.52, 1.54, .10 - i * .36], [.86, 1.90, -.02 - i * .40], .085, BONE, 1)), ...row(4, i => spike('hips', [0, 1.70, .24 - i * .36], [0, 2.14, .06 - i * .40], .09, L)),
          ...row(4, i => spike(['tailA', 'tailB', 'tailB', 'tailC'][i], [0, 1.86 + i * .44, -1.84 + [0, .0, .12, .42][i]], [0, 2.12 + i * .47, -2.24 + [0, .04, .2, .62][i]], .08, BONE)), ...row(3, i => spike('pinL', [1.24 + i * .02, 1.56, 1.84 + i * .2], [1.40 + i * .02, 1.56, 1.90 + i * .2], .04, BONE, 1)), ...['A', 'B', 'C'].map((n, i) => spike(`leg${n}L`, [1.44, 1.66, [.64, -.14, -.96][i]], [1.60, 2.00, [.68, -.16, -1.04][i]], .07, BONE, 1))
        ],
        glow: [ball('head', [.14, 1.55, 1.36], .05, 0xff4a2a, 1), ball('head', [.25, 1.50, 1.28], .036, 0xff4a2a, 1), ball('sting', [0, 3.46, -.26], .13, 0xff6a2a), ball('torso', [.50, 1.44, .56], .10, 0xffa03a, 1, .6), ball('hips', [.54, 1.42, -.40], .11, 0xffa03a, 1, .6), ball('hips', [.48, 1.40, -.84], .09, 0xffa03a, 1, .6)],
        pose(p) { const { B, rest, rot, t, run, raise, hit, a, o } = p, b = sin(t * 1.7), k = o.charge ? 1 : 0; B.hips.position.y = rest.hips.y + b * .03 + abs(sin(t * 9)) * .06 * run - raise * .12; rot('hips', -raise * .06 + k * .08, 0, 0); rot('torso', -raise * .12 + hit * .1, sin(t * .9) * .04, 0); rot('head', b * .04 - raise * .2, sin(t * 1.1) * .12, 0); rot('jaw', .1 + abs(sin(t * 2)) * .15 + (a > 0 ? .35 : 0)); rot('armL', -raise * .55 + hit * .25, .05 + b * .04 + raise * .4 - hit * .55 + k * .2, raise * .15); rot('armR', -raise * .55 + hit * .25, -.05 - b * .04 - raise * .4 + hit * .55 - k * .2, -raise * .15); rot('pinL', 0, -.12 - abs(sin(t * 2.2)) * .18 - raise * .25, 0); rot('pinR', 0, .12 + abs(sin(t * 2.2)) * .18 + raise * .25, 0); scuttle(p, ['legA', 'legB', 'legC'], .32); rot('tailA', -raise * .35 + hit * .55 + b * .04, sin(t * 1.2) * .08, 0); rot('tailB', -raise * .3 + hit * .5 + b * .04, sin(t * 1.2 - .6) * .1, 0); rot('tailC', -raise * .2 + hit * .5, sin(t * 1.2 - 1.2) * .1, 0); rot('sting', .1 - raise * .4 + hit * .5); }
      };
    })()
  };
  window.ApexDemonRig.register(DEFS);
})();
