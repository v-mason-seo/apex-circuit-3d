/* =========================================================================
   HIVE RIG — 스테이지 4 의 괴물 모델 10종 (군락의 벌레와 감염된 것들)
   - 도안의 형식은 demon-rig.js 의 DEMONS 와 같다. 여기서 만든 것을 demon-rig 에 등록하므로 다른 곳에서도 이름으로 쓸 수 있다.
   - 움직임은 도안마다 pose 함수로 적는다. p: { B 뼈, rest 처음 위치, rot(뼈, x, y, z), t 시간, s·co 걸음, run 0..1, a 공격 진행도, wind 준비, raise 치켜들기, hit 내려치기, fl 움찔, side, o 자세 정보 }
   좌표: 정면 +Z, 왼쪽 +X, 단위 m. 이름이 L 로 끝나는 뼈와 side 가 1 인 조각은 오른쪽을 자동으로 만든다.
   ========================================================================= */
(() => {
  'use strict';
  const { e, c, spike, ball, HUMAN } = window.ApexDemonRig.parts, BONE = 0xeadfc2, DARK = 0x1a1216;
  // 벌레 떼의 공통 색: 자줏빛 등딱지, 붉은 살, 밝은 배
  const SHELL = 0x5c2f52, SHELL2 = 0x3d2040, MEAT = 0xa5483c, PALE = 0xd39a78;
  const row = (n, f) => Array.from({ length: n }, (_, i) => f(i, n > 1 ? i / (n - 1) : 0));

  // 네다리 벌레의 걸음. 앞다리 arm/fore, 뒷다리 leg/shin/foot
  const gallop = (p, w = 0.9) => { const { rot, s, co, run } = p; rot('armL', s * w * run); rot('armR', -s * w * run + 0.1); rot('foreL', Math.max(0, -co) * -0.7 * run); rot('foreR', Math.max(0, co) * -0.7 * run); rot('legL', -s * w * run); rot('legR', s * w * run); rot('shinL', Math.max(0, co) * 0.8 * run); rot('shinR', Math.max(0, -co) * 0.8 * run); };

  const DEFS = {
    /* 리퍼: 떼로 달려드는 작은 벌레. 등 위로 접은 낫 두 개 */
    ripper: {
      height: 1.15, cell: 0.030, mass: 0.7,
      bones: { hips: [null, 0, .60, -.26], torso: ['hips', 0, .66, .02], head: ['torso', 0, .74, .36], jaw: ['head', 0, .66, .42], armL: ['torso', .20, .60, .18], foreL: ['armL', .34, .36, .24], legL: ['hips', .18, .60, -.30], shinL: ['legL', .32, .42, -.18], footL: ['shinL', .30, .12, -.42], scyL: ['torso', .14, .84, -.02], tipL: ['scyL', .34, 1.20, .08], tail: ['hips', 0, .62, -.50] },
      hit: { head: [0, .76, .54, .19], body: [.25, .4, .9], bodyZ: [-.5, .3] },
      flesh: [
        e('torso', [0, .70, .08], [.22, .19, .28], SHELL), e('torso', [0, .58, .10], [.17, .12, .24], MEAT), e('hips', [0, .62, -.28], [.19, .17, .25], SHELL), e('torso', [0, .84, .02], [.13, .08, .22], SHELL2),
        e('head', [0, .80, .50], [.14, .11, .20], SHELL), e('head', [0, .86, .42], [.10, .07, .20], SHELL2), e('jaw', [0, .67, .53], [.10, .05, .17], MEAT),
        c('armL', [.18, .62, .18], [.34, .38, .24], .075, .05, MEAT, 1), c('foreL', [.34, .38, .24], [.33, .06, .34], .05, .03, SHELL2, 1),
        c('legL', [.16, .60, -.30], [.32, .42, -.18], .095, .06, SHELL, 1), c('shinL', [.32, .42, -.18], [.30, .14, -.42], .055, .035, MEAT, 1), c('footL', [.30, .12, -.42], [.31, .05, -.24], .035, .028, SHELL2, 1),
        c('scyL', [.12, .82, -.02], [.34, 1.20, .08], .065, .045, MEAT, 1), c('tail', [0, .62, -.46], [0, .74, -.92], .09, .025, SHELL)
      ],
      hard: [
        spike('tipL', [.34, 1.22, .06], [.27, .80, .78], .062, BONE, 1), spike('tipL', [.35, 1.20, .04], [.38, 1.34, -.16], .04, BONE, 1), spike('foreL', [.33, .08, .34], [.33, .01, .50], .03, DARK, 1), spike('footL', [.31, .05, -.24], [.31, .01, -.10], .028, DARK, 1),
        ...row(4, (i, k) => spike('torso', [0, .88 - k * .06, .14 - i * .14], [0, 1.02 - k * .06, .02 - i * .14], .032, BONE)), ...row(3, i => spike('head', [.03 + i * .035, .71, .66 - i * .05], [.03 + i * .04, .62, .68 - i * .05], .014, BONE, 1)), spike('head', [.10, .86, .38], [.20, .98, .18], .03, BONE, 1), spike('tail', [0, .74, -.90], [0, .84, -1.10], .03, BONE)
      ],
      glow: [ball('head', [.075, .815, .655], .024, 0xffa81e, 1), ball('head', [.105, .80, .60], .016, 0xffa81e, 1)],
      pose(p) {
        const { B, rest, rot, s, run, raise, hit, t, fl, side, o } = p; gallop(p, 1.0); B.hips.position.y = rest.hips.y + Math.abs(s) * .09 * run - raise * .10; rot('hips', s * .12 * run + raise * .2, 0, fl * .2 * side); rot('torso', -s * .10 * run - hit * .2, 0, 0); rot('head', Math.sin(t * 3) * .08 - raise * .3, Math.sin(t * 2.1) * .2 * (1 - run), 0); rot('jaw', .2 + Math.abs(Math.sin(t * 6)) * .25);
        const k = o.charge ? .9 : raise; rot('scyL', -k * 1.0 + hit * .9 + Math.sin(t * 3) * .06, 0, -.15 * k); rot('scyR', -k * 1.0 + hit * .9 - Math.sin(t * 3) * .06, 0, .15 * k); rot('tail', .2 + run * .2, Math.sin(t * 4) * .35, 0);
      }
    },

    /* 가시뱀: 똬리 튼 꼬리로 서서 산성 가시를 뱉는다 */
    spitter: {
      height: 2.05, cell: 0.040, mass: 1.1,
      bones: { hips: [null, 0, .50, 0], torso: ['hips', 0, .95, -.04], head: ['torso', 0, 1.66, .12], jaw: ['head', 0, 1.62, .28], armL: ['torso', .26, 1.44, .04], foreL: ['armL', .52, 1.26, .16], tailA: ['hips', 0, .26, -.30], tailB: ['tailA', 0, .15, -.80], tailC: ['tailB', .10, .10, -1.25] },
      hit: { head: [0, 1.78, .28, .22], body: [.28, .35, 1.6] },
      flesh: [
        c('hips', [0, .18, .10], [0, .62, -.04], .21, .20, SHELL), c('torso', [0, .62, -.04], [0, 1.10, -.04], .20, .23, SHELL), e('torso', [0, 1.34, .02], [.27, .24, .20], SHELL), e('torso', [0, 1.22, .15], [.18, .28, .10], PALE), e('hips', [0, .58, .14], [.15, .30, .10], PALE),
        c('tailA', [0, .18, .05], [0, .17, -.80], .20, .15, SHELL), c('tailB', [0, .16, -.78], [.12, .11, -1.25], .15, .09, SHELL2), c('tailC', [.12, .11, -1.25], [.02, .10, -1.70], .09, .03, SHELL2),
        c('torso', [0, 1.46, .02], [0, 1.70, .12], .14, .11, MEAT), e('head', [0, 1.80, .22], [.14, .12, .24], SHELL), c('head', [0, 1.86, .10], [0, 2.06, -.34], .15, .06, SHELL2), c('head', [.10, 1.84, .08], [.30, 1.94, -.26], .08, .03, SHELL2, 1), e('jaw', [0, 1.66, .34], [.10, .05, .20], MEAT),
        c('armL', [.24, 1.44, .04], [.52, 1.28, .14], .085, .06, MEAT, 1), c('foreL', [.52, 1.28, .14], [.50, 1.02, .36], .06, .04, SHELL2, 1)
      ],
      hard: [
        spike('foreL', [.50, 1.06, .32], [.36, .66, .86], .065, BONE, 1), spike('foreL', [.54, 1.28, .10], [.68, 1.46, -.10], .04, BONE, 1), ...row(5, (i, k) => spike('head', [0, 1.94 + k * .10, .06 - i * .09], [0, 2.14 + k * .10, -.06 - i * .11], .034, BONE)), ...row(3, i => spike('head', [.16 + i * .06, 1.88 + i * .03, -.02 - i * .10], [.28 + i * .07, 2.00 + i * .04, -.16 - i * .11], .03, BONE, 1)),
        ...row(4, i => spike('torso', [0, 1.46 - i * .2, -.19], [0, 1.52 - i * .2, -.40], .04, BONE)), ...row(3, i => spike('head', [.03 + i * .03, 1.715, .44 - i * .05], [.035 + i * .035, 1.60, .46 - i * .05], .014, BONE, 1)), ...row(4, i => spike('tailB', [0, .28 - i * .02, -.50 - i * .2], [0, .42 - i * .03, -.62 - i * .2], .03, BONE))
      ],
      glow: [ball('head', [.08, 1.83, .40], .030, 0xb8ff2a, 1), ball('torso', [0, 1.24, .235], .055, 0x9aff3a, 0, .5), ball('torso', [0, 1.08, .215], .042, 0x9aff3a, 0, .5)],
      pose(p) {
        const { B, rest, rot, run, raise, hit, t, fl, side, o } = p, w = Math.sin(t * (2 + run * 5)); B.hips.position.y = rest.hips.y + Math.sin(t * 2) * .03 - raise * .10; rot('hips', run * .25 - raise * .2, w * .16 * (.4 + run), 0); rot('torso', -.05 - raise * .45 + hit * .55 + run * .1 - fl * .4, -w * .16, fl * .25 * side); rot('head', .05 - raise * .2 + hit * .1 - (o.aimPitch || 0) * .6 - run * .25, w * .05, 0); rot('jaw', .10 + Math.abs(Math.sin(t * 2.4)) * .12 + raise * .6 + hit * .5);
        rot('armL', -raise * .9 + hit * .5 + Math.sin(t * 2) * .06, 0, .1); rot('armR', -raise * .9 + hit * .5 - Math.sin(t * 2) * .06, 0, -.1); rot('foreL', -.2); rot('foreR', -.2); rot('tailA', 0, -w * .25, 0); rot('tailB', 0, Math.sin(t * (2 + run * 5) - 1) * .4, 0); rot('tailC', 0, Math.sin(t * (2 + run * 5) - 2) * .5, 0);
      }
    },

    /* 산성 진드기: 부푼 주머니를 지고 달려와 터진다 */
    mite: {
      height: 1.0, cell: 0.034, mass: 0.6,
      bones: { hips: [null, 0, .42, -.06], torso: ['hips', 0, .48, -.06], head: ['torso', 0, .40, .34], armL: ['hips', .22, .34, .18], foreL: ['armL', .44, .36, .30], legL: ['hips', .24, .34, -.18], shinL: ['legL', .46, .36, -.32] },
      hit: { head: [0, .42, .46, .17], body: [.36, .25, .95] },
      flesh: [
        e('torso', [0, .60, -.10], [.34, .32, .36], 0x6f8a2c), e('torso', [.20, .72, -.06], [.17, .17, .17], 0x93b53a, 1), e('torso', [0, .86, -.16], [.18, .15, .18], 0x93b53a), e('torso', [0, .62, -.40], [.20, .18, .15], 0x93b53a), e('hips', [0, .34, .02], [.26, .13, .32], SHELL2),
        e('head', [0, .40, .40], [.15, .12, .17], SHELL), c('armL', [.20, .34, .18], [.44, .40, .30], .06, .05, SHELL, 1), c('foreL', [.44, .40, .30], [.52, .04, .42], .05, .038, SHELL2, 1), c('legL', [.20, .34, -.18], [.46, .40, -.32], .06, .05, SHELL, 1), c('shinL', [.46, .40, -.32], [.54, .04, -.46], .05, .038, SHELL2, 1)
      ],
      hard: [spike('head', [.07, .36, .52], [.03, .30, .68], .03, BONE, 1), spike('head', [.10, .50, .38], [.18, .66, .44], .025, BONE, 1), ...row(3, i => spike('torso', [0, .98 - i * .10, -.20 - i * .12], [0, 1.10 - i * .10, -.30 - i * .14], .03, BONE))],
      glow: [ball('torso', [.24, .70, .09], .085, 0xb4ff2a, 1, .7), ball('torso', [0, .90, -.02], .075, 0xb4ff2a, 0, .7), ball('torso', [0, .64, .215], .07, 0x8cf01a, 0, .6), ball('head', [.07, .44, .535], .024, 0xff5a1a, 1)],
      pose(p) { const { B, rest, rot, t, s, run, fl, side, a } = p, puff = 1 + Math.sin(t * 5) * .05 + (a > 0 ? a * .3 : 0), q = Math.sin(t * 22) * .5 * run; B.hips.position.y = rest.hips.y + Math.abs(s) * .05 * run; B.torso.scale.setScalar(puff); rot('hips', 0, Math.sin(t * 9) * .08 * run, fl * .3 * side); rot('head', Math.sin(t * 4) * .12); rot('armL', q, q * .4); rot('armR', -q, q * .4); rot('legL', -q, -q * .4); rot('legR', q, -q * .4); }
    },

    /* 땅거미: 납작한 게 모양. 땅속으로 가시를 밀어 올린다 */
    burrower: {
      height: 1.35, cell: 0.042, mass: 2,
      bones: { hips: [null, 0, .62, -.05], torso: ['hips', 0, .70, 0], head: ['torso', 0, .66, .46], jaw: ['head', 0, .58, .5], armL: ['torso', .38, .66, .30], foreL: ['armL', .74, .96, .46], legL: ['hips', .42, .62, -.06], shinL: ['legL', .86, .92, -.10], legBL: ['hips', .36, .62, -.34], shinBL: ['legBL', .72, .90, -.66] },
      hit: { head: [0, .70, .62, .22], body: [.50, .4, 1.1], bodyZ: [-.65, .4] },
      flesh: [
        e('torso', [0, .78, -.06], [.50, .26, .56], SHELL), e('torso', [0, .94, -.12], [.34, .15, .42], SHELL2), e('hips', [0, .56, -.04], [.40, .18, .48], MEAT), e('hips', [0, .74, -.62], [.30, .22, .28], SHELL), e('head', [0, .72, .56], [.20, .14, .20], SHELL), e('jaw', [0, .59, .60], [.15, .06, .16], MEAT),
        c('armL', [.34, .66, .30], [.74, .98, .46], .11, .08, SHELL, 1), c('foreL', [.74, .98, .46], [.70, .60, .78], .08, .06, MEAT, 1), c('legL', [.38, .62, -.06], [.86, .94, -.10], .09, .065, SHELL, 1), c('shinL', [.86, .94, -.10], [1.06, .10, -.12], .07, .045, SHELL2, 1), c('legBL', [.32, .62, -.34], [.72, .92, -.66], .09, .065, SHELL, 1), c('shinBL', [.72, .92, -.66], [.90, .10, -.92], .07, .045, SHELL2, 1)
      ],
      hard: [
        spike('foreL', [.70, .66, .72], [.44, .12, 1.18], .085, BONE, 1), spike('foreL', [.76, .98, .42], [.96, 1.26, .30], .05, BONE, 1), ...row(5, i => spike('torso', [0, 1.04 - Math.abs(i - 1.5) * .05, .24 - i * .18], [0, 1.34 - Math.abs(i - 1.5) * .08, .10 - i * .2], .055, BONE)), ...row(4, i => spike('torso', [.26, .98 - Math.abs(i - 1.5) * .05, .20 - i * .18], [.42, 1.22 - Math.abs(i - 1.5) * .06, .08 - i * .2], .045, BONE, 1)),
        spike('jaw', [.11, .58, .70], [.05, .54, .90], .035, BONE, 1), spike('shinL', [1.05, .14, -.12], [1.10, -.01, -.12], .035, DARK, 1), spike('shinBL', [.89, .14, -.90], [.93, -.01, -.96], .035, DARK, 1)
      ],
      glow: [...row(3, i => ball('head', [.05 + i * .055, .77 - i * .012, .74 - i * .04], .024, 0xff3a1e, 1)), ball('hips', [.17, .80, -.86], .06, 0xff6a1e, 1, .6)],
      pose(p) { const { B, rest, rot, t, run, raise, hit, fl, side, a } = p, w = t * 9, k = .35 * run, dig = a > 0 ? p.wind * .16 : 0; B.hips.position.y = rest.hips.y + Math.sin(t * 2) * .02 - dig; rot('hips', -raise * .12, 0, fl * .1 * side); rot('torso', raise * .1 - hit * .1, Math.sin(w) * .05 * run, 0); rot('head', Math.sin(t * 1.7) * .08, Math.sin(t * 1.1) * .15, 0); rot('jaw', .1 + Math.abs(Math.sin(t * 3)) * .2); rot('armL', -raise * 1.0 + hit * .55, 0, -raise * .2); rot('armR', -raise * 1.0 + hit * .55, 0, raise * .2);
        rot('legL', 0, Math.sin(w) * k, Math.max(0, Math.cos(w)) * .25 * run); rot('legR', 0, Math.sin(w) * k, -Math.max(0, -Math.cos(w)) * .25 * run); rot('legBL', 0, -Math.sin(w) * k, Math.max(0, -Math.cos(w)) * .25 * run); rot('legBR', 0, -Math.sin(w) * k, -Math.max(0, Math.cos(w)) * .25 * run); }
    },

    /* 날개 벌레: 날아다니며 회전하는 칼날을 던진다 */
    wasp: {
      height: 1.5, cell: 0.036, mass: 0.7, flying: true,
      bones: { hips: [null, 0, 1.15, -.05], torso: ['hips', 0, 1.20, 0], head: ['torso', 0, 1.26, .36], jaw: ['head', 0, 1.18, .42], tailA: ['hips', 0, 1.08, -.30], tailB: ['tailA', 0, .86, -.62], wingL: ['torso', .16, 1.32, -.04], webL: ['wingL', .72, 1.52, -.10] },
      hit: { head: [0, 1.30, .52, .18], body: [.27, .85, 1.5], bodyZ: [-.5, .35] },
      flesh: [
        e('torso', [0, 1.22, .06], [.22, .20, .30], SHELL), e('torso', [0, 1.12, .10], [.15, .12, .24], PALE), e('head', [0, 1.32, .48], [.13, .11, .20], SHELL), c('head', [0, 1.36, .36], [0, 1.46, .06], .10, .04, SHELL2), e('jaw', [0, 1.19, .50], [.085, .045, .15], MEAT),
        c('tailA', [0, 1.14, -.18], [0, .88, -.60], .17, .11, SHELL), c('tailB', [0, .88, -.60], [0, .52, -.56], .11, .04, MEAT),
        c('wingL', [.14, 1.32, -.02], [.74, 1.56, .02], .06, .04, MEAT, 1), e('wingL', [.46, 1.40, -.22], [.34, .050, .26], 0x8a3f6a, 1), c('webL', [.74, 1.56, .02], [1.38, 1.34, -.10], .05, .04, MEAT, 1), e('webL', [1.00, 1.42, -.26], [.36, .050, .28], 0xa8527c, 1)
      ],
      hard: [spike('webL', [.74, 1.56, .04], [.78, 1.76, .22], .035, BONE, 1), spike('webL', [1.36, 1.35, -.10], [1.56, 1.22, -.24], .025, BONE, 1), spike('tailB', [0, .56, -.56], [0, .28, -.28], .05, BONE), spike('jaw', [.06, 1.19, .60], [.03, 1.13, .78], .024, BONE, 1), spike('head', [.08, 1.42, .28], [.16, 1.60, .06], .03, BONE, 1), ...row(3, i => spike('torso', [0, 1.40, .10 - i * .16], [0, 1.56, -.02 - i * .17], .03, BONE))],
      glow: [ball('head', [.085, 1.345, .60], .026, 0xffd02a, 1), ball('tailA', [0, 1.02, -.28], .07, 0xff7a2a), ball('tailA', [0, .90, -.48], .05, 0xff7a2a)],
      pose(p) { const { B, rest, rot, t, run, raise, hit, fl, side, o } = p, f = Math.sin(t * 15); B.hips.position.y = rest.hips.y - f * .05 + Math.sin(t * 1.8) * .12; rot('hips', .1 + run * .3 - raise * .5 + hit * .5 - fl * .4, 0, fl * .4 * side + Math.sin(t * 1.3) * .1); rot('head', -run * .2 - (o.aimPitch || 0) * .4, Math.sin(t * 1.5) * .15, 0); rot('jaw', .15 + raise * .5); rot('wingL', 0, 0, f * .55 + .12); rot('wingR', 0, 0, -f * .55 - .12); rot('webL', 0, 0, Math.sin(t * 15 - .9) * .5); rot('webR', 0, 0, -Math.sin(t * 15 - .9) * .5); rot('tailA', -.1 + hit * 1.0, 0, 0); rot('tailB', -.15 + hit * 1.0 + Math.sin(t * 3) * .15, 0, 0); }
    },

    /* 감염병: 경비병의 몸을 벌레가 차지했다. 한 팔이 포로 바뀌었다 */
    ghoul: (() => {
      const S = 0x7f8a6a, A = 0x3f5a78, A2 = 0x2a3c52, R = 0x93403c;
      return {
        height: 1.9, cell: 0.036, mass: 1, lean: .26,
        bones: HUMAN({ hip: .92, neck: 1.50, neckZ: .10, shX: .27, shY: 1.40, elX: .46, elY: 1.14, legX: .14, knX: .18, knY: .50, knZ: .07, anY: .12, anZ: -.03 }),
        hit: { head: [0, 1.64, .17, .19], body: [.29, .85, 1.5] },
        flesh: [
          e('hips', [0, .94, 0], [.19, .14, .15], A2), e('torso', [0, 1.10, .02], [.16, .16, .13], S), e('torso', [0, 1.30, .02], [.26, .19, .18], A), e('torso', [-.14, 1.34, .10], [.13, .13, .10], A), e('torso', [.18, 1.42, -.04], [.18, .17, .17], R), e('torso', [.30, 1.52, .02], [.11, .11, .11], R), e('torso', [.10, 1.20, .14], [.09, .10, .06], R),
          c('torso', [0, 1.46, .03], [0, 1.58, .10], .08, .075, S), e('head', [0, 1.66, .15], [.12, .14, .15], S), e('head', [-.03, 1.74, .11], [.14, .09, .16], A2), e('head', [0, 1.55, .22], [.08, .06, .08], R),
          e('armR', [-.29, 1.42, 0], [.13, .12, .13], A), c('armR', [-.30, 1.38, 0], [-.46, 1.16, 0], .08, .06, S), c('foreR', [-.46, 1.16, 0], [-.56, .92, .03], .065, .05, A2), e('foreR', [-.58, .86, .04], [.06, .07, .05], S),
          c('armL', [.30, 1.40, 0], [.48, 1.16, .02], .12, .11, R), c('foreL', [.48, 1.16, .02], [.56, .92, .10], .13, .15, R), c('foreL', [.56, .92, .10], [.60, .70, .18], .15, .12, SHELL), e('foreL', [.50, 1.04, -.06], [.10, .10, .10], PALE),
          c('legL', [.14, .88, 0], [.18, .54, .07], .12, .085, A2, 1), c('shinL', [.18, .52, .07], [.18, .16, -.03], .09, .065, A, 1), c('footL', [.18, .09, -.04], [.19, .07, .14], .07, .06, DARK, 1)
        ],
        hard: [spike('torso', [.24, 1.56, -.06], [.36, 1.84, -.16], .05), spike('torso', [.12, 1.52, -.14], [.16, 1.78, -.32], .05), spike('torso', [.36, 1.48, -.02], [.56, 1.64, -.06], .045), spike('foreL', [.62, .94, .02], [.78, 1.06, -.10], .04), ...row(4, i => spike('foreL', [.60 + Math.cos(i * 1.57) * .10, .70 + Math.sin(i * 1.57) * .03, .20 + Math.sin(i * 1.57) * .08], [.64 + Math.cos(i * 1.57) * .13, .54, .26 + Math.sin(i * 1.57) * .12], .03)), ...row(3, i => spike('foreR', [-.60 + i * .035, .82, .06], [-.63 + i * .045, .70, .12], .014, DARK))],
        glow: [ball('head', [.05, 1.675, .275], .024, 0xff7a2a, 1), ball('foreL', [.61, .655, .20], .07, 0xff6a1a), ball('torso', [.28, 1.46, .13], .045, 0xffa02a), ball('torso', [.16, 1.52, .09], .032, 0xffa02a), ball('torso', [.10, 1.22, .195], .035, 0xffa02a)],
        pose(p) { const { B, rest, rot, s, co, run, raise, hit, t, fl, side, o } = p, sw = run * .9; B.hips.position.y = rest.hips.y - .03 + Math.abs(co) * .06 * run; rot('hips', 0, s * .1 * run, Math.sin(t * 1.4) * .05); rot('torso', .26 + run * .12 - hit * .3 - fl * .4, .12 - s * .1 * run, .10 + fl * .2 * side); rot('head', -.2 - (o.aimPitch || 0) * .5, Math.sin(t * 2.7) * .12, -.18 + Math.sin(t * 9) * .03); const k = Math.max(raise, hit, (p.a > 0 ? 1 : 0)); rot('armL', -.45 - k * .95 + hit * .25 - (o.aimPitch || 0) * k, 0, -.12 * k); rot('foreL', -.35 - k * .25, 0, 0); rot('armR', .1 + s * .5 * run + Math.sin(t * 2) * .05, 0, .05); rot('foreR', -.5, 0, 0);
          rot('legL', -.2 - s * sw); rot('legR', -.2 + s * sw); rot('shinL', .25 + Math.max(0, co) * run); rot('shinR', .25 + Math.max(0, -co) * run); rot('footL', -.05 + s * .3 * run); rot('footR', -.05 - s * .3 * run); }
      };
    })(),

    /* 산란낭: 둥둥 떠다니며 리퍼를 낳는다 */
    brood: {
      height: 2.3, cell: 0.055, mass: 2, flying: true,
      bones: { hips: [null, 0, 1.45, 0], torso: ['hips', 0, 1.60, 0], head: ['hips', 0, 1.42, .46], jaw: ['head', 0, 1.30, .5], sac: ['hips', 0, 1.15, -.10], tenAL: ['hips', .28, 1.10, .22], tipAL: ['tenAL', .36, .66, .30], tenBL: ['hips', .26, 1.08, -.30], tipBL: ['tenBL', .34, .62, -.40] },
      hit: { head: [0, 1.46, .64, .24], body: [.56, 1.05, 2.1] },
      flesh: [
        e('torso', [0, 1.72, -.06], [.60, .42, .66], SHELL), e('torso', [0, 2.00, -.10], [.38, .18, .46], SHELL2), e('hips', [0, 1.38, -.02], [.44, .24, .50], MEAT), e('torso', [.36, 1.78, -.02], [.26, .24, .34], SHELL, 1), e('sac', [0, 1.10, -.12], [.30, .26, .30], PALE), e('sac', [.16, .98, -.10], [.13, .14, .13], PALE, 1),
        e('head', [0, 1.48, .54], [.25, .20, .22], SHELL), e('head', [0, 1.60, .48], [.20, .10, .20], SHELL2), e('jaw', [0, 1.31, .58], [.17, .07, .17], MEAT), c('tenAL', [.26, 1.16, .22], [.36, .68, .30], .07, .045, MEAT, 1), c('tipAL', [.36, .68, .30], [.30, .22, .40], .045, .018, SHELL2, 1), c('tenBL', [.24, 1.14, -.30], [.34, .64, -.40], .07, .045, MEAT, 1), c('tipBL', [.34, .64, -.40], [.28, .18, -.48], .045, .018, SHELL2, 1)
      ],
      hard: [...row(5, i => spike('torso', [0, 2.14 - Math.abs(i - 1.5) * .04, .28 - i * .18], [0, 2.38 - Math.abs(i - 1.5) * .08, .16 - i * .2], .05, BONE)), ...row(3, i => spike('torso', [.50, 1.96 - i * .02, .20 - i * .22], [.74, 2.14 - i * .04, .14 - i * .26], .05, BONE, 1)), ...row(4, i => spike('jaw', [-.09 + i * .06, 1.35, .72], [-.09 + i * .06, 1.46, .74], .018, BONE)), spike('head', [.15, 1.40, .70], [.12, 1.24, .82], .035, BONE, 1)],
      glow: [ball('head', [0, 1.52, .70], .075, 0xff4a8a, 0, .7), ball('head', [.13, 1.55, .67], .032, 0xff4a8a, 1), ball('sac', [0, 1.04, .13], .11, 0xffa84a, 0, .6), ball('sac', [.20, .98, .00], .075, 0xffa84a, 1, .8)],
      pupil: [ball('head', [0, 1.52, .742], .032, DARK, 0, .6)],
      pose(p) { const { B, rest, rot, t, run, raise, hit, fl, side, a } = p; B.hips.position.y = rest.hips.y + Math.sin(t * 1.5) * .12; rot('hips', run * .12 - raise * .25, 0, Math.sin(t * .9) * .06 + fl * .2 * side); B.torso.scale.set(1 + Math.sin(t * 2.2) * .03, 1 - Math.sin(t * 2.2) * .03, 1 + Math.sin(t * 2.2) * .03); B.sac.scale.setScalar(1 + Math.sin(t * 3.1) * .07 + raise * .55 - hit * .2); rot('jaw', .1 + Math.abs(Math.sin(t * 1.6)) * .15 + (a > 0 ? .4 : 0)); rot('head', Math.sin(t * .9) * .08, Math.sin(t * .7) * .14); ['tenAL', 'tenAR', 'tenBL', 'tenBR'].forEach((n, i) => { rot(n, Math.sin(t * 1.7 + i) * .22 + run * .4, 0, Math.cos(t * 1.4 + i * 2) * .18); rot(n.replace('ten', 'tip'), Math.sin(t * 1.7 + i - 1) * .4 + run * .3, 0, Math.cos(t * 1.4 + i * 2 - 1) * .3); }); }
    },

    /* 번개 거인: 눈 없는 흰 털 거인. 두 팔로 번개를 모아 쏜다 */
    storm: (() => {
      const W = 0xd6d0c2, W2 = 0xa9a294, G = 0x8a2f2a;
      return {
        height: 2.75, cell: 0.056, mass: 2.4, lean: .2,
        bones: Object.assign(HUMAN({ hip: 1.16, neck: 2.06, neckZ: .18, shX: .50, shY: 2.00, shZ: .05, elX: .82, elY: 1.50, elZ: .06, legX: .24, knX: .30, knY: .62, knZ: .08, anY: .14, anZ: -.05 }), { jaw: ['head', 0, 2.06, .28] }),
        hit: { head: [0, 2.24, .34, .29], body: [.50, 1.0, 2.1] },
        flesh: [
          e('hips', [0, 1.16, 0], [.34, .24, .27], W2), e('torso', [0, 1.46, .04], [.36, .30, .28], W), e('torso', [0, 1.84, .02], [.52, .34, .34], W), e('torso', [.24, 1.86, .22], [.22, .17, .13], W2, 1), e('torso', [0, 2.06, -.16], [.44, .26, .26], W2), e('head', [0, 2.34, .24], [.25, .20, .27], W), e('head', [0, 2.24, .36], [.23, .09, .18], G), e('jaw', [0, 2.10, .36], [.22, .09, .20], W2),
          e('armL', [.54, 2.00, .04], [.23, .22, .22], W, 1), c('armL', [.56, 1.94, .04], [.82, 1.52, .06], .18, .14, W, 1), c('foreL', [.82, 1.52, .06], [.92, 1.02, .20], .16, .17, W2, 1), e('foreL', [.94, .90, .24], [.14, .17, .12], W, 1),
          c('legL', [.24, 1.10, 0], [.30, .64, .08], .23, .17, W, 1), c('shinL', [.30, .62, .08], [.30, .20, -.05], .17, .13, W2, 1), c('footL', [.30, .11, -.06], [.32, .09, .24], .13, .11, W, 1)
        ],
        hard: [...row(6, i => spike('head', [-.15 + i * .06, 2.27, .50 - Math.abs(i - 2.5) * .02], [-.15 + i * .06, 2.12, .54 - Math.abs(i - 2.5) * .02], .026, BONE)), ...row(5, i => spike('jaw', [-.12 + i * .06, 2.13, .53 - Math.abs(i - 2) * .02], [-.12 + i * .06, 2.25, .55 - Math.abs(i - 2) * .02], .024, BONE)), ...row(4, i => spike('foreL', [.84 + i * .065, .80, .28], [.84 + i * .085, .46, .46], .038, DARK, 1)), ...row(3, i => spike('footL', [.24 + i * .08, .07, .32], [.24 + i * .09, .03, .46], .04, DARK, 1)), ...row(4, i => spike('torso', [.14 + i * .12, 2.18 - i * .05, -.26], [.20 + i * .16, 2.40 - i * .06, -.50], .06, W, 1)), ...row(3, i => spike('foreL', [.94, 1.36 - i * .16, .06], [1.14, 1.30 - i * .16, -.10], .05, W, 1))],
        glow: [ball('foreL', [.90, .84, .38], .05, 0x8ad8ff, 1), ball('torso', [0, 1.72, .345], .06, 0x6ac8ff, 0, .5)],
        pose(p) { const { B, rest, rot, s, co, run, raise, hit, wind, t, fl, side, o } = p, sw = run * .8, k = o.cast ? Math.min(1, wind) * (1 - hit) : 0; B.hips.position.y = rest.hips.y - .04 + Math.abs(co) * .09 * run; rot('hips', 0, s * .12 * run, 0); rot('torso', .2 + run * .12 - (raise + k) * .3 + hit * .45 - fl * .2, -s * .18 * run, fl * .1 * side); rot('head', -.15 - k * .25, Math.sin(t * 1.2) * .1, 0); rot('jaw', .1 + Math.abs(Math.sin(t * 1.5)) * .1 + (raise + hit + k) * .5);
          const up = o.cast ? k * 2.5 + hit * 1.3 : raise * 2.2 - hit * .2; rot('armL', -.25 - s * .55 * run - up, 0, -.05 + (o.cast ? -k * .5 : 0)); rot('armR', -.25 + s * .55 * run - up, 0, .05 + (o.cast ? k * .5 : 0)); rot('foreL', -.45 - k * .5); rot('foreR', -.45 - k * .5); rot('legL', -.2 - s * sw); rot('legR', -.2 + s * sw); rot('shinL', .22 + Math.max(0, co) * run); rot('shinR', .22 + Math.max(0, -co) * run); rot('footL', s * .25 * run); rot('footR', -s * .25 * run); }
      };
    })(),

    /* 공성충: 쌍칼을 단 거대한 네발 벌레 (정예) */
    hulk: {
      height: 2.5, cell: 0.064, mass: 4,
      bones: { hips: [null, 0, 1.45, -.55], torso: ['hips', 0, 1.58, 0], head: ['torso', 0, 1.52, .66], jaw: ['head', 0, 1.34, .74], armL: ['torso', .48, 1.35, .38], foreL: ['armL', .60, .74, .46], legL: ['hips', .44, 1.35, -.66], shinL: ['legL', .58, .80, -.48], footL: ['shinL', .56, .22, -.74], scyL: ['torso', .36, 1.96, .30], tipL: ['scyL', .80, 2.42, .66] },
      hit: { head: [0, 1.56, .98, .36], body: [.66, 1.0, 2.2], bodyZ: [-1.1, .6] },
      flesh: [
        e('torso', [0, 1.64, .08], [.66, .52, .66], SHELL), e('hips', [0, 1.50, -.64], [.52, .44, .54], SHELL), e('torso', [0, 2.02, -.04], [.44, .22, .62], SHELL2), e('hips', [0, 1.84, -.62], [.34, .18, .44], SHELL2), e('torso', [0, 1.28, .06], [.44, .24, .60], MEAT), e('head', [0, 1.66, .88], [.33, .26, .38], SHELL), e('head', [0, 1.84, .78], [.26, .12, .34], SHELL2), e('jaw', [0, 1.34, .94], [.25, .11, .30], MEAT),
        c('armL', [.46, 1.40, .36], [.60, .78, .46], .24, .17, SHELL, 1), c('foreL', [.60, .76, .46], [.60, .16, .52], .18, .17, MEAT, 1), c('legL', [.40, 1.40, -.64], [.58, .82, -.46], .28, .18, SHELL, 1), c('shinL', [.58, .80, -.46], [.56, .24, -.74], .17, .13, MEAT, 1), c('footL', [.56, .16, -.74], [.56, .12, -.46], .14, .12, SHELL2, 1),
        c('scyL', [.32, 1.94, .28], [.82, 2.44, .66], .19, .13, MEAT, 1), c('hips', [0, 1.52, -1.05], [0, 1.72, -1.66], .18, .05, SHELL)
      ],
      hard: [spike('tipL', [.84, 2.46, .62], [.48, 1.34, 2.20], .20, BONE, 1), spike('tipL', [.86, 2.44, .56], [1.06, 2.84, .24], .11, BONE, 1), ...row(6, i => spike('torso', [0, 2.20 - i * .05, .42 - i * .30], [0, 2.58 - i * .07, .22 - i * .33], .09, BONE)), ...row(3, i => spike('torso', [.44, 2.02, .22 - i * .28], [.72, 2.26, .10 - i * .32], .08, BONE, 1)), spike('head', [.24, 1.60, 1.10], [.34, 1.36, 1.50], .07, BONE, 1), spike('head', [.14, 1.88, .92], [.24, 2.20, 1.04], .07, BONE, 1), ...row(5, i => spike('jaw', [-.16 + i * .08, 1.38, 1.18], [-.16 + i * .08, 1.54, 1.22], .03, BONE)), ...row(3, i => spike('foreL', [.50 + i * .10, .10, .62], [.50 + i * .11, .02, .82], .06, DARK, 1)), spike('hips', [0, 1.70, -1.62], [0, 1.96, -1.96], .08, BONE)],
      glow: [ball('head', [.17, 1.70, 1.19], .045, 0xff8a1e, 1), ball('head', [.24, 1.66, 1.10], .03, 0xff8a1e, 1), ball('torso', [.58, 1.56, .22], .08, 0xff5a1e, 1, .8), ball('torso', [.60, 1.52, -.06], .06, 0xff5a1e, 1, .8)],
      pose(p) { const { B, rest, rot, s, run, raise, hit, t, fl, side, o } = p; gallop(p, .7); B.hips.position.y = rest.hips.y + Math.abs(s) * .10 * run - raise * .1; rot('hips', s * .05 * run + raise * .10, 0, fl * .05 * side); rot('torso', -s * .05 * run - hit * .1, 0, 0); rot('head', -raise * .25 + (o.charge ? .25 : 0) + Math.sin(t * 1.2) * .04, Math.sin(t * .9) * .1 * (1 - run), 0); rot('jaw', .1 + Math.abs(Math.sin(t * 1.5)) * .12 + raise * .5); const k = o.charge ? -.25 : raise; rot('scyL', -k * .9 + hit * .55, -hit * .5 + k * .3, 0); rot('scyR', -k * .9 + hit * .55, hit * .5 - k * .3, 0); }
    },

    /* 군락의 어미: 보스. 왕관 같은 볏, 네 개의 낫, 알을 품은 거대한 배 */
    matriarch: (() => {
      const Q = 0x6a2a5e, Q2 = 0x3a1a3c, F = 0xb0503e, L = 0xdca47e;
      return {
        height: 3.2, cell: 0.066, mass: 6,
        bones: { hips: [null, 0, 1.10, 0], torso: ['hips', 0, 1.50, .06], head: ['torso', 0, 2.34, .30], jaw: ['head', 0, 2.24, .46], sac: ['hips', 0, 1.10, -.60], sacB: ['sac', 0, .95, -1.35], armL: ['torso', .36, 2.08, .14], foreL: ['armL', .92, 2.32, .46], lowL: ['torso', .32, 1.72, .22], clawL: ['lowL', .66, 1.50, .52], legL: ['hips', .36, 1.08, .16], shinL: ['legL', .98, 1.36, .34], legBL: ['hips', .38, 1.06, -.26], shinBL: ['legBL', 1.02, 1.34, -.56] },
        hit: { head: [0, 2.42, .44, .28], body: [.42, .8, 2.2] },
        flesh: [
          e('hips', [0, 1.08, 0], [.42, .34, .42], Q), c('torso', [0, 1.24, .04], [0, 1.74, .10], .28, .26, Q), e('torso', [0, 1.94, .10], [.38, .30, .28], Q), e('torso', [0, 1.72, .26], [.22, .40, .14], L), e('torso', [.18, 1.98, .28], [.15, .13, .10], F, 1), c('torso', [0, 2.08, .12], [0, 2.34, .28], .15, .12, F),
          e('head', [0, 2.44, .42], [.18, .17, .26], Q), c('head', [0, 2.52, .26], [0, 2.94, -.50], .20, .07, Q2), c('head', [.14, 2.50, .24], [.58, 2.80, -.36], .12, .04, Q2, 1), c('head', [.16, 2.44, .24], [.66, 2.46, -.24], .09, .03, Q2, 1), e('jaw', [0, 2.26, .52], [.12, .06, .20], F),
          e('sac', [0, 1.12, -.66], [.50, .46, .50], L), e('sacB', [0, 1.02, -1.30], [.62, .56, .62], L), e('sacB', [0, .94, -1.92], [.42, .38, .42], F), e('sac', [0, 1.46, -.70], [.34, .18, .46], Q), e('sacB', [0, 1.46, -1.34], [.40, .18, .44], Q),
          c('armL', [.30, 2.08, .14], [.92, 2.34, .46], .13, .09, F, 1), c('foreL', [.92, 2.34, .46], [.88, 2.06, .78], .10, .07, Q, 1), c('lowL', [.26, 1.72, .22], [.66, 1.52, .52], .09, .07, F, 1), c('clawL', [.66, 1.52, .52], [.56, 1.44, .82], .07, .055, Q, 1),
          c('legL', [.32, 1.06, .16], [.98, 1.40, .34], .15, .10, Q, 1), c('shinL', [.98, 1.40, .34], [1.26, .10, .62], .12, .075, Q2, 1), c('legBL', [.34, 1.04, -.26], [1.02, 1.38, -.56], .15, .10, Q, 1), c('shinBL', [1.02, 1.38, -.56], [1.34, .10, -.92], .12, .075, Q2, 1)
        ],
        hard: [
          spike('foreL', [.90, 2.12, .70], [.56, 1.10, 1.56], .14, BONE, 1), spike('foreL', [.94, 2.36, .42], [1.18, 2.72, .20], .08, BONE, 1), ...row(3, i => spike('clawL', [.50 + i * .06, 1.45, .84], [.44 + i * .09, 1.30, 1.10], .035, DARK, 1)), ...row(6, i => spike('head', [0, 2.68 + i * .055, .12 - i * .12], [0, 3.02 + i * .05, -.06 - i * .16], .05, BONE)), ...row(4, i => spike('head', [.24 + i * .09, 2.62 + i * .05, .10 - i * .12], [.42 + i * .13, 2.94 + i * .05, -.04 - i * .16], .045, BONE, 1)),
          ...row(4, i => spike('head', [-.06 + i * .04, 2.32, .64], [-.06 + i * .04, 2.18, .67], .018, BONE)), spike('jaw', [.09, 2.26, .62], [.05, 2.16, .84], .035, BONE, 1), ...row(5, i => spike(i < 2 ? 'sac' : 'sacB', [0, 1.60 - i * .03, -.44 - i * .3], [0, 1.94 - i * .05, -.60 - i * .34], .07, BONE)), ...row(4, i => spike('torso', [.10, 2.14 - i * .18, -.16], [.16, 2.28 - i * .18, -.46], .05, BONE, 1)), spike('shinL', [1.24, .16, .60], [1.32, -.01, .70], .05, DARK, 1), spike('shinBL', [1.32, .16, -.90], [1.40, -.01, -1.0], .05, DARK, 1)
        ],
        glow: [ball('head', [.10, 2.47, .61], .036, 0xff3a6a, 1), ball('head', [.15, 2.53, .53], .026, 0xff3a6a, 1), ball('torso', [0, 1.92, .37], .09, 0xff4a7a, 0, .5), ...row(3, i => ball('sacB', [.44 - i * .05, 1.10 - i * .12, -1.00 - i * .28], .13, 0xffa04a, 1, .9)), ball('sac', [.40, 1.00, -.62], .12, 0xffa04a, 1, .9), ball('sacB', [0, .90, -2.28], .12, 0xffa04a)],
        pose(p) {
          const { B, rest, rot, t, run, raise, hit, a, o } = p, w = t * 6.5, k = .28 * run, br = Math.sin(t * 1.8); B.hips.position.y = rest.hips.y + br * .03 + Math.abs(Math.sin(w)) * .05 * run - raise * .1; rot('hips', 0, Math.sin(w * .5) * .04 * run, 0); rot('torso', .05 + br * .03 - raise * .32 + hit * .45 + (o.charge ? .35 : 0), Math.sin(t * .8) * .06, 0); rot('head', -.05 + raise * .1 - hit * .2, Math.sin(t * 1.1) * .1, Math.sin(t * .7) * .05); rot('jaw', .1 + Math.abs(Math.sin(t * 1.6)) * .1 + (a > 0 ? .5 : 0));
          const swell = 1 + br * .03 + raise * .12; B.sac.scale.setScalar(swell); rot('sac', -.03 * br, Math.sin(t * 1.2) * .05, 0); rot('sacB', .04 * br, Math.sin(t * 1.2 - .8) * .09, 0);
          rot('armL', -raise * .9 + hit * .9 + br * .05, 0, -raise * .3); rot('armR', -raise * .9 + hit * .9 - br * .05, 0, raise * .3); rot('foreL', -raise * .2 + hit * .3); rot('foreR', -raise * .2 + hit * .3); rot('lowL', Math.sin(t * 2.4) * .15 - raise * .4); rot('lowR', Math.sin(t * 2.4 + 1.5) * .15 - raise * .4);
          ['legL', 'legBR'].forEach(n => rot(n, 0, Math.sin(w) * k, (n.endsWith('L') ? 1 : -1) * Math.max(0, Math.cos(w)) * .2 * run)); ['legR', 'legBL'].forEach(n => rot(n, 0, -Math.sin(w) * k, (n.endsWith('L') ? 1 : -1) * Math.max(0, -Math.cos(w)) * .2 * run));
        }
      };
    })()
  };
  window.ApexDemonRig.register(DEFS);
})();
