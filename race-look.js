/* =========================================================================
   RACE LOOK — 황무지 레이싱의 재질. 만화풍 셰이더(toon-style.js)를 그대로 쓰고, 그 위에 녹과 지층 무늬를 얹는다
   - metal: 도장이 벗겨져 녹슨 차체, matte: 고무·나무·천, land: 모래와 지층이 드러난 절벽, glow: 빛나는 부분
   - 무늬는 물체 기준 위치(vToonPos)로 계산해서 텍스처가 필요 없고, 움직여도 미끄러지지 않는다.
   ========================================================================= */
(() => {
  'use strict';
  function weather(mat, key, code) {
    mat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n{ ${code} }`); };
    mat.customProgramCacheKey = () => `waste-${key}`; return mat;
  }
  const RUST = `vec3 p = vToonPos; float n = toonNoise(p.xy * 2.1 + p.z * 1.7) * 0.6 + toonNoise(p.zy * 5.3 + p.x * 3.1) * 0.4, low = 1.0 - smoothstep(0.3, 1.5, p.y);
    float rust = smoothstep(0.66 - low * 0.12, 0.71 - low * 0.12, n); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.048, 0.024) * (0.7 + n * 0.7), rust * 0.85);
    float edge = smoothstep(0.615 - low * 0.12, 0.66 - low * 0.12, n) * (1.0 - rust); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.30, 0.25), edge * 0.55);
    float streak = toonNoise(vec2((p.x + p.z) * 9.0, p.y * 0.9)); diffuseColor.rgb *= 1.0 - 0.28 * smoothstep(0.62, 0.72, streak);`;
  const LAND = `vec3 p = vToonPos, dn = cross(dFdx(p), dFdy(p)); float up = abs(dn.y) / max(length(dn), 1e-9), big = toonNoise(p.xz * 0.045), mid = toonNoise(p.xz * 0.21 + 7.0);
    vec3 sand = mix(vec3(0.285, 0.150, 0.082), vec3(0.385, 0.225, 0.125), smoothstep(0.35, 0.65, big)); sand *= 0.90 + 0.16 * smoothstep(0.45, 0.60, mid); sand *= 1.0 - 0.14 * smoothstep(0.62, 0.68, toonNoise(p.xz * 1.1));
    float h = p.y * 0.42 + toonNoise(p.xz * 0.06) * 2.6, band = toonNoise(vec2(floor(h * 1.6), 3.7)), crack = smoothstep(0.66, 0.74, toonNoise(vec2((p.x + p.z) * 0.55, p.y * 0.10)));
    vec3 rock = mix(vec3(0.150, 0.050, 0.030), vec3(0.330, 0.130, 0.066), band); rock *= 1.0 - 0.35 * smoothstep(0.80, 0.95, fract(h * 1.6)); rock *= 1.0 - 0.45 * crack;
    diffuseColor.rgb = mix(rock, sand, smoothstep(0.66, 0.78, up)) * diffuseColor.rgb;`;
  let M = null;
  function materials() {
    return M || (M = {
      metal: weather(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.3 }), 'metal', RUST),
      matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }),
      land: weather(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }), 'land', LAND),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true })
    });
  }
  window.ApexRaceLook = { materials };
})();
