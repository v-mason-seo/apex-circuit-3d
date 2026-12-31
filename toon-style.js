/* ============================================================================
   TOON STYLE — 보더랜드풍 카툰 렌더링 (셀 셰이딩 + 펜 해칭)

   three r128 의 ShaderChunk 를 바꿔서 MeshStandard/Physical 재질 전부에 한 번에 적용한다.
   모델·텍스처·재질 정의는 그대로 둔다. three.js 바로 다음, 재질을 만드는 스크립트보다 먼저 불러야 한다.
   검은 외곽선과 색 보정은 화면 후처리라서 shaders-fx.js 의 ApexPostFX 에 있다.
   ============================================================================ */
(function () {
  'use strict';
  const C = THREE.ShaderChunk;
  // 바꾸기 전의 원본. 만화풍을 쓰지 않는 재질(race-look.js)이 이것으로 되돌린다
  window.ApexToonRaw = {}; ['map_fragment', 'normal_fragment_maps', 'shadowmap_pars_fragment', 'lights_physical_pars_fragment', 'lights_physical_fragment', 'lights_fragment_maps', 'lights_fragment_end', 'tonemapping_fragment'].forEach(k => { window.ApexToonRaw[k] = C[k]; });

  // three 버전이 바뀌어 원본 문자열이 달라지면 조용히 깨지지 않도록 경고를 남긴다
  function patch(chunk, find, replacement) {
    if (!C[chunk] || !C[chunk].includes(find)) {
      console.warn(`[toon-style] ShaderChunk.${chunk} 패치 위치를 찾지 못했습니다`);
      return;
    }
    C[chunk] = C[chunk].replace(find, () => replacement);
  }

  /* 1. 해칭용 좌표: 물체 기준 위치(실제 크기 단위)라서 움직이는 물체에서도 선이 미끄러지지 않는다 */
  C.common += /* glsl */`
    #ifdef STANDARD
      varying vec3 vToonPos;
    #endif
  `;
  C.begin_vertex += /* glsl */`
    #ifdef STANDARD
    {
      vec3 toonScale = vec3( length( modelMatrix[0].xyz ), length( modelMatrix[1].xyz ), length( modelMatrix[2].xyz ) );
      #ifdef USE_INSTANCING
        toonScale *= vec3( length( instanceMatrix[0].xyz ), length( instanceMatrix[1].xyz ), length( instanceMatrix[2].xyz ) );
      #endif
      vToonPos = position * toonScale;
    }
    #endif
  `;

  /* 2. 그림자 경계를 또렷하게 */
  patch('shadowmap_pars_fragment', 'return shadow;', 'return smoothstep( 0.36, 0.64, shadow );');

  /* 3. 사진 같은 잔요철은 약하게 */
  patch('normal_fragment_maps', 'mapN.xy *= normalScale;', 'mapN.xy *= normalScale * 0.35;');
  patch('normal_fragment_maps', 'dHdxy_fwd()', 'dHdxy_fwd() * 0.35');

  // 자글자글한 사진 노이즈를 뭉갠다. 철망처럼 구멍 뚫린 텍스처는 모양이 망가지므로 제외
  patch('map_fragment', 'vec4 texelColor = texture2D( map, vUv );', `
    #if defined( STANDARD ) && ! defined( ALPHATEST )
      vec4 texelColor = texture2D( map, vUv, 0.9 );
    #else
      vec4 texelColor = texture2D( map, vUv );
    #endif`);

  /* 4. 빛을 3단계로 끊는 셀 셰이딩 */
  const src = C.lights_physical_pars_fragment;
  const from = src.indexOf('void RE_Direct_Physical(');
  const to = src.indexOf('void RE_IndirectDiffuse_Physical(');
  if (from < 0 || to < 0) {
    console.warn('[toon-style] 조명 함수를 찾지 못했습니다');
    return;
  }
  C.lights_physical_pars_fragment = src.slice(0, from) + /* glsl */`
    float toonLit = 0.0;

    float toonLum( const in vec3 c ) { return dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); }

    // 물감처럼 면이 나뉘도록 텍스처 명암을 단계로 묶고 채도를 올린다
    vec3 toonAlbedo( const in vec3 c ) {
      #ifdef TOON_CHARACTER
        return c; // 이미 손그림 텍스처라 다시 뭉개지 않는다
      #endif
      vec3 g = sqrt( max( c, vec3( 0.0 ) ) );
      float l = max( g.r, max( g.g, g.b ) );
      float s = l * 7.0;
      float q = ( floor( s ) + smoothstep( 0.30, 0.70, fract( s ) ) ) / 7.0;
      g *= mix( 1.0, q / max( l, 0.001 ), 0.75 * smoothstep( 0.08, 0.2, l ) );
      g = max( mix( vec3( toonLum( g ) ), g, 1.28 ), vec3( 0.0 ) );
      return g * g;
    }

    float toonBand( const in float nl ) {
      return 0.42 * smoothstep( 0.02, 0.07, nl ) + 0.50 * smoothstep( 0.36, 0.42, nl );
    }

    float toonHash( const in vec2 p ) {
      vec3 p3 = fract( vec3( p.xyx ) * 0.1031 );
      p3 += dot( p3, p3.yzx + 33.33 );
      return fract( ( p3.x + p3.y ) * p3.z );
    }

    float toonNoise( const in vec2 p ) {
      vec2 i = floor( p ), f = fract( p );
      f = f * f * ( 3.0 - 2.0 * f );
      return mix( mix( toonHash( i ), toonHash( i + vec2( 1.0, 0.0 ) ), f.x ),
                  mix( toonHash( i + vec2( 0.0, 1.0 ) ), toonHash( i + vec2( 1.0 ) ), f.x ), f.y );
    }

    // 굵기가 변하고 중간중간 끊기는 펜 선
    float toonStroke( const in vec2 p, const in float width ) {
      float bend = ( toonNoise( p * vec2( 0.35, 0.12 ) ) - 0.5 ) * 0.9;
      float x = p.x + bend;
      float cell = floor( x );
      float d = abs( fract( x ) - 0.5 );
      if ( d >= width + 0.13 ) return 0.0; // 선과 선 사이는 더 계산할 것이 없다
      float n = toonNoise( vec2( cell * 7.31, p.y * 0.22 + toonHash( vec2( cell, 3.7 ) ) * 40.0 ) );
      float w = width * smoothstep( 0.28, 0.75, n );
      return 1.0 - smoothstep( w, w + 0.13, d );
    }

    // 화면에서 선 간격이 거의 일정하도록 거리에 맞춰 두 배율을 섞는다
    float toonHatch( const in vec3 pos, const in float lit ) {
      vec3 dx = dFdx( pos ), dy = dFdy( pos );
      // 밝은 면에는 선이 없다. 화면의 상당 부분이 여기서 끝난다 (미분은 분기 밖에서 먼저 구해야 한다)
      float shade = 1.0 - smoothstep( 0.10, 0.32, lit );
      if ( shade <= 0.0 ) return 0.0;
      vec3 n = abs( cross( dx, dy ) );
      vec2 p = n.y > max( n.x, n.z ) ? pos.xz : ( n.x > n.z ? pos.zy : pos.xy );
      vec2 pa = vec2( p.x * 0.8 + p.y * 0.6, p.y * 0.8 - p.x * 0.6 );
      vec2 pb = vec2( p.x * 0.7 - p.y * 0.714, p.y * 0.7 + p.x * 0.714 );
      vec2 qx = n.y > max( n.x, n.z ) ? dx.xz : ( n.x > n.z ? dx.zy : dx.xy );
      vec2 qy = n.y > max( n.x, n.z ) ? dy.xz : ( n.x > n.z ? dy.zy : dy.xy );
      float px = max( max( length( qx ), length( qy ) ), 1e-6 ); // pa 는 p 를 돌린 것이라 변화량의 길이가 같다
      float lod = log2( 1.0 / ( px * 13.0 ) );
      float f0 = exp2( floor( lod ) );
      float t = smoothstep( 0.2, 0.8, fract( lod ) );
      float a = 0.0, b = 0.0;
      if ( t < 1.0 ) a += toonStroke( pa * f0, 0.17 ) * ( 1.0 - t );
      if ( t > 0.0 ) a += toonStroke( pa * f0 * 2.0, 0.17 ) * t;
      a *= shade;
      float deep = 1.0 - smoothstep( 0.01, 0.12, lit );
      // 넓은 바닥은 선이 많으면 어지러우므로 연하게
      // 교차선은 군데군데 뭉치게 해서 철망처럼 보이지 않게 한다
      float patches = deep > 0.0 ? smoothstep( 0.45, 0.7, toonNoise( p * f0 * 0.09 + 11.0 ) ) : 0.0;
      if ( patches > 0.0 ) {
        if ( t < 1.0 ) b += toonStroke( pb * f0, 0.12 ) * ( 1.0 - t );
        if ( t > 0.0 ) b += toonStroke( pb * f0 * 2.0, 0.12 ) * t;
        b *= deep;
      }
      a *= 0.45 + 0.55 * smoothstep( 0.25, 0.6, toonNoise( p * f0 * 0.07 ) );
      return max( a, b * 0.75 * patches ) * ( n.y > max( n.x, n.z ) ? 0.5 : 1.0 );
    }

    void RE_Direct_Physical( const in IncidentLight directLight, const in GeometricContext geometry, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
      float band = toonBand( dot( geometry.normal, directLight.direction ) );
      vec3 irradiance = band * directLight.color;
      toonLit = max( toonLit, band * min( toonLum( directLight.color ) * 1.3, 1.0 ) );
      #ifndef PHYSICALLY_CORRECT_LIGHTS
        irradiance *= PI;
      #endif

      // 매끈한 재질에만 생기는, 경계가 딱 떨어지는 하이라이트
      float ndh = saturate( dot( geometry.normal, normalize( directLight.direction + geometry.viewDir ) ) );
      float gloss = 1.0 - material.specularRoughness;
      #ifdef CLEARCOAT
        gloss = max( gloss, material.clearcoat * ( 1.0 - material.clearcoatRoughness ) );
      #endif
      float edge = mix( 0.90, 0.985, gloss );
      float spec = smoothstep( edge, edge + 0.006, ndh ) * smoothstep( 0.30, 0.75, gloss );
      reflectedLight.directSpecular += irradiance * RECIPROCAL_PI * spec * ( material.specularColor * 0.6 + 0.22 );
      reflectedLight.directDiffuse += irradiance * BRDF_Diffuse_Lambert( material.diffuseColor );
    }
  ` + src.slice(to);

  // 캐릭터 전용: 그늘에서도 묻히지 않게 바탕을 띄우고, 윤곽 안쪽에 딱 떨어지는 테두리 빛을 넣는다
  C.lights_fragment_end += /* glsl */`
    #ifdef TOON_CHARACTER
    {
      float rim = 1.0 - saturate( dot( geometry.normal, geometry.viewDir ) );
      float up = 0.5 + 0.5 * inverseTransformDirection( geometry.normal, viewMatrix ).y;
      reflectedLight.indirectDiffuse += material.diffuseColor * ( 0.30 + 0.25 * smoothstep( 8.0, 30.0, length( vViewPosition ) ) );
      reflectedLight.directDiffuse += ( material.diffuseColor * 0.75 + 0.10 ) * smoothstep( 0.60, 0.66, rim ) * smoothstep( 0.35, 0.6, up );
    }
    #endif
  `;

  // 금속도 단색 면이 보이도록 확산광을 남기고, 환경 반사는 줄여 단계로 끊는다
  patch('lights_physical_fragment',
    'material.diffuseColor = diffuseColor.rgb * ( 1.0 - metalnessFactor );',
    `diffuseColor.rgb = toonAlbedo( diffuseColor.rgb );
     material.diffuseColor = diffuseColor.rgb * ( 1.0 - metalnessFactor * 0.45 );`);
  // 거친 비금속(벽·바닥·소품)은 환경 반사가 거의 보이지 않는데 텍스처를 16번 읽는다. 반사가 보이는 재질만 계산한다
  patch('lights_fragment_maps',
    'radiance += getLightProbeIndirectRadiance( geometry.viewDir, geometry.normal, material.specularRoughness, maxMipLevel );',
    `if ( material.specularRoughness < 0.6 || max( material.specularColor.r, max( material.specularColor.g, material.specularColor.b ) ) > 0.12 )
      radiance += getLightProbeIndirectRadiance( geometry.viewDir, geometry.normal, material.specularRoughness, maxMipLevel );`);
  C.lights_fragment_maps += /* glsl */`
    #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
    {
      float envL = toonLum( radiance );
      float envS = sqrt( envL ) * 4.0;
      float envQ = ( floor( envS ) + smoothstep( 0.35, 0.65, fract( envS ) ) ) / 4.0;
      radiance *= 0.5 * envQ * envQ / max( envL, 0.001 );
      #ifdef CLEARCOAT
        clearcoatRadiance *= 0.35;
      #endif
    }
    #endif
  `;

  /* 5. 그늘진 면에 펜 해칭. 안개보다 먼저 칠해서 먼 곳은 자연스럽게 흐려진다 */
  C.tonemapping_fragment = /* glsl */`
    #if defined( STANDARD ) && ! defined( TOON_CHARACTER )
      if ( diffuseColor.a > 0.9 ) {
        float toonFar = 1.0 - smoothstep( 35.0, 130.0, length( vViewPosition ) );
        float toonGlow = saturate( toonLum( totalEmissiveRadiance ) * 3.0 );
        gl_FragColor.rgb *= 1.0 - 0.46 * toonHatch( vToonPos, toonLit ) * toonFar * ( 1.0 - toonGlow );
      }
    #endif
  ` + C.tonemapping_fragment;
})();
