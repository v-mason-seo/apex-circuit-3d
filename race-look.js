/* =========================================================================
   RACE LOOK — 레이싱 스테이지 전용의 깨끗한 화면 (만화풍 빗금·외곽선을 쓰지 않는다)
   - clean(재질): toon-style.js 가 바꿔 둔 셰이더 조각을 이 재질에서만 원래 것으로 되돌린다.
   - createLook(): 후처리. 계단 제거(MSAA), 물체가 맞닿는 곳의 부드러운 그늘(AO), 화면 위아래를 살짝 흐리는 미니어처 초점, 맑은 색 보정.
     game.js 가 레이싱 맵일 때만 postFX.look 에 넣는다.
   ========================================================================= */
(() => {
  'use strict';
  const LOOK = { ao: 0.85, aoRadius: 1.5, blur: 2.6, saturation: 1.12, vignette: 0.12 }; // ao: 맞닿은 곳의 그늘 세기, aoRadius: 그늘이 번지는 거리(m), blur: 미니어처 초점의 흐림(px, 세로 1080 기준)

  function clean(mat) {
    const raw = window.ApexToonRaw;
    mat.onBeforeCompile = sh => { for (const k in raw) { const tag = `#include <${k}>`; sh.fragmentShader = sh.fragmentShader.split(tag).join(raw[k]); } };
    mat.customProgramCacheKey = () => 'race-clean'; return mat;
  }
  let M = null;
  function materials() {
    if (M) return M;
    M = {
      paint: clean(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.38, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.6 })), // 차체: 장난감 자동차의 도장
      matte: clean(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, envMapIntensity: 0.38 })),
      snow: clean(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.38 })),
      ice: clean(new THREE.MeshPhysicalMaterial({ color: 0x9fd4ee, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.1 })),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true })
    };
    return M;
  }

  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const DEPTH = 'uniform sampler2D tDepth; uniform float uNear, uFar; float zAt(vec2 p){ return 1.0 / (1.0 / uNear - texture2D(tDepth, p).x * (1.0 / uNear - 1.0 / uFar)); }';
  function createLook() {
    let rt = null, ao = null, samples = -1, w = 0, h = 0;
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null), stage = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; stage.add(quad);
    const U = { tDepth: { value: null }, uNear: { value: 1 }, uFar: { value: 1000 }, uTan: { value: new THREE.Vector2() }, uPx: { value: new THREE.Vector2() } };
    const aoMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...U, uR: { value: LOOK.aoRadius } }, vertexShader: VS, fragmentShader: `varying vec2 vUv; uniform vec2 uTan, uPx; uniform float uR; ${DEPTH}
      vec3 P(vec2 p){ p = (floor(p / uPx * 2.0) + 0.5) * uPx * 0.5; float z = zAt(p); return vec3((p * 2.0 - 1.0) * uTan * z, -z); }
      void main(){
        vec3 c = P(vUv); if (-c.z > 220.0) { gl_FragColor = vec4(1.0); return; }
        vec3 l = c - P(vUv - vec2(uPx.x, 0.0)), r = P(vUv + vec2(uPx.x, 0.0)) - c, d = c - P(vUv - vec2(0.0, uPx.y)), u = P(vUv + vec2(0.0, uPx.y)) - c;
        vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(u.z) ? d : u));
        vec2 cell = mod(floor(gl_FragCoord.xy), 4.0); float turn = fract((cell.x * 4.0 + cell.y) * 0.6180 + cell.y * 0.27) * 6.2832, sum = 0.0;
        vec2 rad = uR / (uTan * -c.z * 2.0);
        for (int i = 0; i < 12; i++) { float k = (float(i) + 0.5) / 12.0, a = turn + float(i) * 2.399963; vec3 v = P(vUv + vec2(cos(a), sin(a)) * k * rad) - c; float q = dot(v, v), f = max(0.0, uR * uR - q); sum += f * f * f * max(0.0, dot(v, n) - 0.0012 * -c.z) / (q + 0.02); }
        float R2 = uR * uR; gl_FragColor = vec4(vec3(max(0.0, 1.0 - sum * 4.2 / (12.0 * R2 * R2 * R2) * uR)), 1.0);
      }` });
    const outMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...U, tScene: { value: null }, tAo: { value: null }, tTight: { value: null }, tWide: { value: null }, uFull: { value: new THREE.Vector2() }, uAo: { value: 0 }, uBloom: { value: 0 }, uExp: { value: 1 }, uBlur: { value: 0 }, uSoft: { value: 0 }, uSpeed: { value: 0 } }, vertexShader: VS, fragmentShader: `varying vec2 vUv; uniform sampler2D tScene, tAo, tTight, tWide; uniform vec2 uFull, uPx; uniform float uAo, uBloom, uExp, uBlur, uSoft, uSpeed; ${DEPTH}
      vec3 S(vec2 p){ return min(texture2D(tScene, p).rgb, vec3(6.0)); }
      vec3 neutral(vec3 c){ float x = min(c.r, min(c.g, c.b)), o = x < 0.08 ? x - 6.25 * x * x : 0.04; c -= o; float p = max(c.r, max(c.g, c.b)); if (p < 0.76) return c; float d = 0.24, q = 1.0 - d * d / (p + d - 0.76); c *= q / p; float g = 1.0 - 1.0 / (0.15 * (p - q) + 1.0); return mix(c, vec3(q), g); }
      void main(){
        // 화면 위아래와 아주 먼 곳만 흐려서, 작은 모형을 가까이서 찍은 것처럼 보이게 한다. 달리는 길은 또렷하게 남긴다
        float soft = uBlur * max(smoothstep(0.24, 0.52, vUv.y - 0.5), smoothstep(0.30, 0.52, 0.5 - vUv.y) * 0.8) + uSoft; vec3 c = S(vUv);
        if (soft > 0.15) { float n = 1.0; for (int i = 0; i < 10; i++) { float a = float(i) * 2.399963, k = sqrt((float(i) + 0.7) / 10.0); c += S(vUv + vec2(cos(a), sin(a)) * k * soft * uFull); n += 1.0; } c /= n; }
        if (uAo > 0.0) { float o = 0.0; for (int i = 0; i < 16; i++) o += texture2D(tAo, vUv + uPx * (vec2(mod(float(i), 4.0), floor(float(i) * 0.25)) - 1.5)).r; o *= 0.0625; c *= mix(vec3(1.0), mix(vec3(0.24, 0.30, 0.46), vec3(1.0), o), uAo); }
        c += (texture2D(tTight, vUv).rgb * 0.55 + texture2D(tWide, vUv).rgb * 0.65) * uBloom;
        c = neutral(c * uExp); float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = max(mix(vec3(l), c, ${LOOK.saturation.toFixed(2)}), 0.0);
        c *= 1.0 - smoothstep(0.42, 0.95, length(vUv - 0.5)) * ${LOOK.vignette.toFixed(2)}; c = clamp(c, 0.0, 1.0); c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
        gl_FragColor = vec4(c + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0, 1.0);
      }` });

    // 장면을 그릴 대상. 화면 크기는 기존 후처리(sceneRT)를 따른다
    function target(fx) {
      const base = fx.sceneRT, gl2 = fx.renderer.capabilities.isWebGL2, want = gl2 && fx.isHDR && !fx.lite ? 4 : 0; if (!want) { drop(); samples = 0; if (!ao) makeAo(base.width, base.height); else if (w !== base.width || h !== base.height) { ao.dispose(); makeAo(base.width, base.height); } return base; }
      if (rt && samples === want && w === base.width && h === base.height) return rt; if (rt) drop(); if (ao) ao.dispose(); samples = want;
      rt = new THREE.WebGLMultisampleRenderTarget(base.width, base.height, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, type: base.texture.type }); rt.samples = want; rt.texture.name = 'RaceScene';
      if (fx.hasDepth) { rt.depthTexture = new THREE.DepthTexture(base.width, base.height, THREE.UnsignedIntType); rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.NearestFilter; }
      makeAo(base.width, base.height); return rt;
    }
    function makeAo(a, b) { w = a; h = b; ao = new THREE.WebGLRenderTarget(Math.max(2, a >> 1), Math.max(2, b >> 1), { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }); }
    function drop() { if (!rt) return; if (rt.depthTexture) rt.depthTexture.dispose(); rt.dispose(); rt = null; }
    function pass(r, mat, to) { quad.material = mat; r.setRenderTarget(to); r.render(stage, cam); }
    function compose(fx, camera, src) {
      const r = fx.renderer, o = outMat.uniforms, useAo = !fx.lite && !!src.depthTexture, t = Math.tan(camera.fov * Math.PI / 360); U.tDepth.value = src.depthTexture; U.uNear.value = camera.near; U.uFar.value = camera.far; U.uTan.value.set(t * camera.aspect, t); U.uPx.value.set(1 / ao.width, 1 / ao.height);
      if (useAo) pass(r, aoMat, ao);
      o.tScene.value = src.texture; o.tAo.value = ao.texture; o.tTight.value = fx.bloomA.texture; o.tWide.value = fx.bloomWideB.texture; o.uFull.value.set(1 / w, 1 / h); o.uAo.value = useAo ? LOOK.ao : 0; o.uBloom.value = fx.lite ? 0 : fx.bloomStrength; o.uExp.value = fx.exposure; o.uBlur.value = fx.lite ? 0 : LOOK.blur * h / 1080; o.uSoft.value = samples ? 0 : 0.5;
      pass(r, outMat, null);
    }
    // 다른 스테이지로 가면 화면 크기의 메모리를 돌려준다
    function release() { drop(); if (ao) { ao.dispose(); ao = null; } samples = -1; w = h = 0; }
    return { target, compose, release };
  }
  window.ApexRaceLook = { LOOK, clean, materials, createLook };
})();
