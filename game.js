    (() => {
      'use strict';

      // Prevent iOS Safari double-tap & pinch zoom
      let lastTouchEnd = 0;
      ['gesturestart', 'gesturechange', 'gestureend', 'dblclick'].forEach(ev => {
        document.addEventListener(ev, e => e.preventDefault(), { passive: false });
      });
      document.addEventListener('touchend', (e) => {
        const now = Date.now();
        if (now - lastTouchEnd <= 300 && !e.target.closest('button')) {
          e.preventDefault();
        }
        lastTouchEnd = now;
      }, { passive: false });

      /* =========================================================
         0. STRICT DESKTOP VS MOBILE DETECTION
         ========================================================= */
      const isMobileDevice = window.matchMedia('(pointer: coarse)').matches ||
        (('ontouchstart' in window) && navigator.maxTouchPoints > 0 && window.innerWidth <= 1024);

      if (!isMobileDevice) {
        document.body.classList.add('is-desktop');
      }

      /* =========================================================
         1. VICE METROPOLIS — 2X ORGANIC 6-DISTRICT GRAND CIRCUIT
         ========================================================= */
      const PRESETS = {
        city: {
          name: '도시 나이트 — VICE METROPOLIS',
          themeType: 'city',
          width: 32,
          startU: 0.0,
          points: [
            // 1. Downtown Financial Expressway (600m flat-out straight -> fast sweep)
            { x:    0, y:  0.8, z:  610 },
            { x:  280, y:  0.8, z:  615 },
            { x:  560, y:  3.0, z:  590 },
            { x:  765, y:  6.0, z:  495 },
            // 2. Ocean Drive Coastal Boulevard (flowing oceanfront crescent bends)
            { x:  885, y:  8.0, z:  325 },
            { x:  890, y:  6.0, z:  110 },
            { x:  805, y:  8.0, z: -105 },
            { x:  845, y: 12.0, z: -335 },
            { x:  750, y: 18.0, z: -535 },
            // 3. Bayside Cable-Stayed Suspension Bridge & Skyway Plunge (38m peak!)
            { x:  545, y: 30.0, z: -640 },
            { x:  285, y: 38.0, z: -670 },
            { x:   20, y: 34.0, z: -635 },
            { x: -215, y: 20.0, z: -545 },
            { x: -355, y:  8.0, z: -645 },
            // 4. Cyber Shibuya / Neon Downtown Street District
            { x: -595, y:  4.0, z: -630 },
            { x: -775, y:  4.0, z: -500 },
            { x: -735, y:  6.0, z: -295 },
            { x: -510, y: 10.0, z: -210 },
            { x: -565, y:  8.0, z:  -30 },
            { x: -815, y:  4.0, z:  -15 },
            // 5. Port Vice Industrial Docks & Waterfront Drift Boulevard
            { x: -905, y:  2.0, z:  185 },
            { x: -830, y:  2.0, z:  405 },
            { x: -670, y:  4.0, z:  545 },
            { x: -480, y: 12.0, z:  435 },
            // 6. Sunset Hills Overlook & Apex Arena Final S-Run
            { x: -405, y: 22.0, z:  255 },
            { x: -230, y: 18.0, z:  205 },
            { x: -195, y:  8.0, z:  415 },
            { x: -240, y:  2.0, z:  585 }
          ],
          pads: [
            { type: 'boost', u: 0.04 },
            { type: 'boost', u: 0.21 },
            { type: 'jump',  u: 0.365 },
            { type: 'boost', u: 0.50 },
            { type: 'jump',  u: 0.72 },
            { type: 'boost', u: 0.91 }
          ]
        }
      };

      const state = {
        mode: 'editor', // 'editor' | 'drive'
        timeMode: 'sunset', // 'sunset' (GTA 6 Golden Hour default) | 'day' | 'night'
        dark: false,
        soundOn: true,
        touchUI: isMobileDevice,

        presetKey: 'city',
        track: {
          name: 'VICE METROPOLIS — 6.4KM CITY LOOP',
          themeType: 'city',
          width: 32,
          startU: 0.0,
          points: [],
          pads: [],
          decos: []
        },
        samples: [],
        curve: null,
        totalLength: 6400
      };

      const SAMPLE_COUNT = isMobileDevice ? 420 : 640;

      /* =========================================================
         2. THREE.JS SCENE, RENDERER, NIGHT SKY DOME & LIGHTING
         ========================================================= */
      const container = document.getElementById('canvas-container');
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x0D1322);
      scene.fog = new THREE.FogExp2(0x111726, 0.00010);

      const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.5, isMobileDevice ? 5600 : 9000);
      scene.add(camera);
      // 화면에는 후처리 결과만 그리므로 캔버스 자체의 계단 제거는 메모리만 쓴다 (경계 정리는 후처리가 한다)
      const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.outputEncoding = THREE.sRGBEncoding;
      let gfxQuality = localStorage.getItem('apex_gfx_quality') || (isMobileDevice ? 'high' : 'ultra');
      if (!['ultra', 'high', 'fast'].includes(gfxQuality)) gfxQuality = isMobileDevice ? 'high' : 'ultra';
      renderer.setPixelRatio(1); // 실제 배율은 renderScale 이 정한다
      renderer.shadowMap.enabled = !isMobileDevice && gfxQuality !== 'fast';
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = renderer.shadowMap.enabled;
      container.appendChild(renderer.domElement);

      const postFX = new window.ApexFX.ApexPostFX(renderer, window.innerWidth, window.innerHeight);
      const renderScale = window.ApexRenderScale.createRenderScale({
        mobile: isMobileDevice,
        apply: ratio => { renderer.setPixelRatio(ratio); postFX.setSize(window.innerWidth, window.innerHeight); }
      });
      const fitRenderScale = () => renderScale.configure(gfxQuality, window.innerWidth, window.innerHeight, window.devicePixelRatio);
      fitRenderScale();

      const hemiLight = new THREE.HemisphereLight(0x8BB4F8, 0x161D2A, isMobileDevice ? 0.66 : 0.58);
      scene.add(hemiLight);

      const dirLight = new THREE.DirectionalLight(0xC2D8FF, isMobileDevice ? 0.85 : 0.92);
      dirLight.position.set(140, 220, 120);
      dirLight.castShadow = !isMobileDevice && gfxQuality !== 'fast';
      const shadowRes = isMobileDevice ? 1024 : 2048;
      dirLight.shadow.mapSize.set(shadowRes, shadowRes);
      dirLight.shadow.camera.near = 20;
      dirLight.shadow.camera.far = 680;
      let dCam = 98; // 그림자를 그리는 범위(반폭 m)
      function setShadowSpan(v) { if (dCam === v) return; dCam = v; const c = dirLight.shadow.camera; c.left = c.bottom = -v; c.right = c.top = v; c.updateProjectionMatrix(); }
      dirLight.shadow.camera.left = -dCam;
      dirLight.shadow.camera.right = dCam;
      dirLight.shadow.camera.top = dCam;
      dirLight.shadow.camera.bottom = -dCam;
      dirLight.shadow.bias = -0.00035;
      dirLight.shadow.normalBias = 0.04;
      scene.add(dirLight);
      scene.add(dirLight.target);

      const _sunOffsetNight = new THREE.Vector3(145, 225, -185);
      const _sunOffsetDusk = new THREE.Vector3(210, 96, -245);
      const _sunOffsetDay = new THREE.Vector3(155, 270, -185);
      const _sunOffsetWaste = new THREE.Vector3(215, 190, -190); // 황무지 레이싱
      function updateShadowFollow(tx, ty, tz) {
        if (!dirLight.castShadow) return;
        // Snap target to shadow texel grid so shadows stay razor-sharp with zero swimming!
        const texel = (dCam * 2) / shadowRes;
        const sx = Math.round(tx / texel) * texel;
        const sz = Math.round(tz / texel) * texel;
        const off = activeArenaImpl === raceArena ? _sunOffsetWaste : arenaSystem && arenaSystem.sunOffset ? arenaSystem.sunOffset : state.timeMode === 'day'
          ? _sunOffsetDay
          : (state.timeMode === 'sunset' ? _sunOffsetDusk : _sunOffsetNight);
        dirLight.target.position.set(sx, ty, sz);
        dirLight.position.set(sx + off.x, ty + off.y, sz + off.z);
        dirLight.target.updateMatrixWorld();
      }

      // GLSL Atmospheric Scattering + Volumetric Drifting Clouds + Milky Way Sky Dome
      const skyObj = window.ApexFX.createPhotorealSkyDome();
      const skyDome = skyObj.mesh;
      scene.add(skyDome);

      // Anti-Tiling Multi-Biome Photorealistic City Ground (Urban Concrete + Miami Beach Sand + Central Park Grass + Port)
      const initGroundSuite = window.ApexFX.createPhotorealGroundSuite(false, 'city', isMobileDevice ? 2 : 8);
      const groundMat = new THREE.MeshStandardMaterial({
        map: initGroundSuite.map,
        normalMap: initGroundSuite.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.90,
        metalness: 0.04,
        envMapIntensity: 0.58
      });
      const groundUniforms = window.ApexFX.enhanceCityGroundMaterial(groundMat);
      const groundMesh = new THREE.Mesh(new THREE.PlaneGeometry(6400, 6400), groundMat);
      groundMesh.rotation.x = -Math.PI / 2;
      groundMesh.position.y = -0.14;
      groundMesh.receiveShadow = true;
      groundMesh.matrixAutoUpdate = false;
      groundMesh.updateMatrix();
      scene.add(groundMesh);

      function applyGraphicsQuality(q, silent = false, auto = false) {
        gfxQuality = q;
        // 자동 조절은 이번 실행에만 적용하고, 직접 고른 값만 저장한다
        if (!auto) { try { localStorage.setItem('apex_gfx_quality', q); } catch (e) {} }
        if (fpsSystem && fpsSystem.setEnemyQuality) fpsSystem.setEnemyQuality();
        const useShadows = q !== 'fast' && (!isMobileDevice || q === 'ultra');
        renderer.shadowMap.enabled = useShadows;
        dirLight.castShadow = useShadows;
        renderer.shadowMap.needsUpdate = useShadows;
        // 카툰 외곽선은 모든 품질에서 켜고, 저사양에서는 블룸만 뺀다
        postFX.enabled = postFX.supported;
        postFX.lite = q === 'fast' || (isMobileDevice && q !== 'ultra');
        const baseBloom = state.timeMode === 'day' ? 0.28 : (state.timeMode === 'sunset' ? 0.44 : 0.62);
        postFX.bloomStrength = q === 'ultra' ? baseBloom : baseBloom * 0.72;
        renderer.toneMapping = postFX.enabled ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
        renderer.outputEncoding = postFX.enabled ? THREE.LinearEncoding : THREE.sRGBEncoding;
        fitRenderScale();
        const btn = document.getElementById('btn-gfx-toggle');
        if (btn) btn.textContent = `GFX ${q.toUpperCase()}`;
        if (!silent) showToast(`그래픽 품질: ${q.toUpperCase()}`);
      }

      // Groups
      const sceneryGroup = new THREE.Group();
      const trackGroup = new THREE.Group();
      const padGroup = new THREE.Group();
      const decoGroup = new THREE.Group();
      const skidGroup = new THREE.Group();
      const arenaGroup = new THREE.Group();
      scene.add(sceneryGroup, trackGroup, padGroup, decoGroup, skidGroup, arenaGroup);
      // 숨겨 둔 레이싱용 그룹은 위치 계산도 건너뛴다 (다시 보이면 자동으로 재개)
      [sceneryGroup, trackGroup, padGroup, decoGroup].forEach(grp => {
        const base = grp.updateMatrixWorld;
        grp.updateMatrixWorld = function (force) { if (this.visible) base.call(this, force); };
      });

      /* =========================================================
         3. PROCEDURAL CANVAS TEXTURES (CHECKER + BOOST/JUMP PADS)
         ========================================================= */
      function createCheckerTexture() {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 64;
        const ctx = c.getContext('2d');
        const sz = 16;
        for (let y = 0; y < 64; y += sz) {
          for (let x = 0; x < 256; x += sz) {
            ctx.fillStyle = ((x / sz + y / sz) % 2 === 0) ? '#FFFFFF' : '#181A1F';
            ctx.fillRect(x, y, sz, sz);
          }
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      }

      function createPadTexture(type) {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 512;
        const ctx = c.getContext('2d');
        ctx.fillStyle = type === 'jump' ? '#2A180D' : '#08262C';
        ctx.fillRect(0, 0, 256, 512);
        ctx.strokeStyle = type === 'jump' ? '#FF8800' : '#00F5D4';
        ctx.lineWidth = 22;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 0; i < 4; i++) {
          const y = 90 + i * 115;
          ctx.beginPath();
          ctx.moveTo(40, y + 48);
          ctx.lineTo(128, y - 24);
          ctx.lineTo(216, y + 48);
          ctx.stroke();
        }
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 8;
        ctx.strokeRect(8, 8, 240, 496);
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      }

      const checkerTex = createCheckerTexture();
      const jumpPadTex = createPadTexture('jump');
      const boostPadTex = createPadTexture('boost');

      /* =========================================================
         4. APEX STUDIO 3D — ALL 10 PROCEDURAL CARS (r128 COMPAT)
         ========================================================= */
      const APEX_CAR_SCALE = 1.46;

      // Multi-Mode HDR PMREM Environment Maps (Golden-Hour Sunset, Bright Tropical Day, Metro Night, Studio Garage)
      const envMaps = {
        day: window.ApexFX.buildPhotorealEnvMap(renderer, 'day'),
        dusk: window.ApexFX.buildPhotorealEnvMap(renderer, 'dusk'),
        nightCity: window.ApexFX.buildPhotorealEnvMap(renderer, 'nightCity'),
        garage: window.ApexFX.buildPhotorealEnvMap(renderer, 'garage')
      };
      function syncEnvMap() {
        let chosen;
        if (gameScreen === 'car') chosen = envMaps.garage;
        else if (state.timeMode === 'day') chosen = envMaps.day;
        else if (state.timeMode === 'sunset') chosen = envMaps.dusk;
        else chosen = envMaps.nightCity;
        if (chosen && chosen.texture) scene.environment = chosen.texture;
      }
      if (envMaps.dusk && envMaps.dusk.texture) scene.environment = envMaps.dusk.texture;

      const TIER_INFO = {
        1: { key: 'common', label: 'COMMON', color: '#CBD5E1', weight: 50 },
        2: { key: 'rare',   label: 'RARE',   color: '#38BDF8', weight: 30 },
        3: { key: 'epic',   label: 'EPIC',   color: '#E879F9', weight: 15 },
        4: { key: 'mythic', label: 'MYTHIC', color: '#FACC15', weight: 5  }
      };

      // 4-Tier Distribution: COMMON(4), RARE(3), EPIC(2), MYTHIC(1) with tight competitive balance
      const APEX_CAR_META = [
        {
          id: 0, num: '01', tier: 1, name: 'VALKYRIE APEX', short: '01 VALKYRIE', classTag: 'STEALTH V12 HYPERCAR',
          powertrain: '6.5L Twin-Turbo V12 Hybrid', color: '#D4AF37', boostColor: 0x38bdf8,
          stats: { spd: 76, hdl: 78, bst: 75 },
          phys: { maxSpeed: 76, accel: 42, turnRate: 1.24, driftTurn: 2.15, boostPower: 33, boostCharge: 1.00, roughResist: 0.80 },
          audio: { base: 102, type: 'sawtooth', harm: 2.0, boostMult: 2.15 }
        },
        {
          id: 1, num: '02', tier: 2, name: 'KUROGANE X9', short: '02 KUROGANE', classTag: 'CYBERPUNK INTERCEPTOR',
          powertrain: 'Dual Rail-Flux Plasma Drive', color: '#E879F9', boostColor: 0x22d3ee,
          stats: { spd: 82, hdl: 81, bst: 88 },
          phys: { maxSpeed: 79, accel: 45, turnRate: 1.31, driftTurn: 2.26, boostPower: 38, boostCharge: 1.14, roughResist: 0.83 },
          audio: { base: 64, type: 'sawtooth', harm: 1.5, boostMult: 2.45 }
        },
        {
          id: 2, num: '03', tier: 4, name: 'STRATO-V MACH', short: '03 STRATO-V', classTag: 'SUPERSONIC LAND-JET',
          powertrain: 'Afterburning Axial Turbojet', color: '#3B82F6', boostColor: 0x60a5fa,
          stats: { spd: 96, hdl: 92, bst: 98 },
          phys: { maxSpeed: 86, accel: 51, turnRate: 1.44, driftTurn: 2.48, boostPower: 44, boostCharge: 1.22, roughResist: 0.89 },
          audio: { base: 148, type: 'triangle', harm: 2.5, boostMult: 2.35 }
        },
        {
          id: 3, num: '04', tier: 2, name: 'KAZE SPEC-Z', short: '04 KAZE Z', classTag: 'JDM WIDEBODY TOUGE',
          powertrain: '3.2L Twin-Turbo Inline-6 + NOS', color: '#8B5CF6', boostColor: 0x818cf8,
          stats: { spd: 80, hdl: 88, bst: 80 },
          phys: { maxSpeed: 78, accel: 44, turnRate: 1.40, driftTurn: 2.40, boostPower: 35, boostCharge: 1.08, roughResist: 0.84 },
          audio: { base: 84, type: 'sawtooth', harm: 1.75, boostMult: 2.05 }
        },
        {
          id: 4, num: '05', tier: 3, name: 'FORMULA VOLT GP', short: '05 VOLT GP', classTag: 'HYBRID OPEN-WHEEL F1',
          powertrain: '1.6L V6 Turbo + 600kW ERS', color: '#DC2626', boostColor: 0x38bdf8,
          stats: { spd: 89, hdl: 94, bst: 86 },
          phys: { maxSpeed: 83, accel: 49, turnRate: 1.46, driftTurn: 2.50, boostPower: 39, boostCharge: 1.14, roughResist: 0.78 },
          audio: { base: 176, type: 'sawtooth', harm: 2.25, boostMult: 2.15 }
        },
        {
          id: 5, num: '06', tier: 1, name: 'IRONCLAD BRAWLER', short: '06 IRONCLAD', classTag: 'ARMORED MUSCLE BEAST',
          powertrain: '7.4L Supercharged V8 + Nitro', color: '#F97316', boostColor: 0xff5500,
          stats: { spd: 78, hdl: 72, bst: 80 },
          phys: { maxSpeed: 76, accel: 43, turnRate: 1.16, driftTurn: 2.02, boostPower: 35, boostCharge: 0.96, roughResist: 0.90 },
          audio: { base: 48, type: 'sawtooth', harm: 1.25, boostMult: 1.85 }
        },
        {
          id: 6, num: '07', tier: 3, name: 'ZEPHYR H7', short: '07 ZEPHYR H7', classTag: 'ANTI-GRAVITY HOVER',
          powertrain: 'Quad-Core Repulsor Gyro', color: '#06B6D4', boostColor: 0x22d3ee,
          stats: { spd: 88, hdl: 90, bst: 90 },
          phys: { maxSpeed: 82, accel: 48, turnRate: 1.40, driftTurn: 2.40, boostPower: 41, boostCharge: 1.18, roughResist: 1.00 },
          audio: { base: 120, type: 'sine', harm: 2.0, boostMult: 2.3 }
        },
        {
          id: 7, num: '08', tier: 1, name: 'GRAVEL FANG B', short: '08 GRAVEL B', classTag: 'GROUP-B RALLY MONSTER',
          powertrain: '2.2L Turbo Boxer + Anti-Lag', color: '#EF4444', boostColor: 0xf97316,
          stats: { spd: 74, hdl: 82, bst: 74 },
          phys: { maxSpeed: 74, accel: 41, turnRate: 1.30, driftTurn: 2.24, boostPower: 31, boostCharge: 1.04, roughResist: 0.95 },
          audio: { base: 72, type: 'sawtooth', harm: 1.6, boostMult: 1.98 }
        },
        {
          id: 8, num: '09', tier: 2, name: 'SOLARIS LUMIÈRE', short: '09 SOLARIS', classTag: 'PHOTONIC DIAMOND GT',
          powertrain: 'Photonic Solar Fusion Drive', color: '#E5A98A', boostColor: 0xfde047,
          stats: { spd: 83, hdl: 83, bst: 83 },
          phys: { maxSpeed: 80, accel: 46, turnRate: 1.34, driftTurn: 2.30, boostPower: 37, boostCharge: 1.09, roughResist: 0.84 },
          audio: { base: 136, type: 'sine', harm: 1.5, boostMult: 2.2 }
        },
        {
          id: 9, num: '10', tier: 1, name: 'TITAN MANTIS 6X', short: '10 MANTIS 6X', classTag: '6x6 CYBER HYPER-TRUCK',
          powertrain: '6x6 Twin-Rocket Hybrid', color: '#EA580C', boostColor: 0xf59e0b,
          stats: { spd: 74, hdl: 74, bst: 81 },
          phys: { maxSpeed: 74, accel: 39, turnRate: 1.18, driftTurn: 2.05, boostPower: 35, boostCharge: 1.00, roughResist: 0.96 },
          audio: { base: 56, type: 'sawtooth', harm: 2.1, boostMult: 2.0 }
        }
      ];

      // Procedural textures from APEX STUDIO 3D
      function createCarbonTexture() {
        const c = document.createElement('canvas'); c.width = 128; c.height = 128;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#121418'; ctx.fillRect(0, 0, 128, 128);
        for (let y = 0; y < 128; y += 8) {
          for (let x = 0; x < 128; x += 8) {
            const off = ((y / 8) % 2) * 4;
            const g = ctx.createLinearGradient(x, y, x + 8, y + 8);
            g.addColorStop(0, '#323742'); g.addColorStop(0.5, '#101216'); g.addColorStop(1, '#282d36');
            ctx.fillStyle = g;
            ctx.fillRect((x + off) % 128, y, 4, 8);
          }
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(8, 8);
        return tex;
      }

      function createBrushedMetalTexture() {
        const c = document.createElement('canvas'); c.width = 256; c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#9ea5ae'; ctx.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 700; i++) {
          const y = Math.random() * 256;
          const a = Math.random() * 0.16;
          ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
          ctx.fillRect(0, y, 256, 1 + Math.random() * 1.4);
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 2);
        return tex;
      }

      function createHexGrilleTexture() {
        const c = document.createElement('canvas'); c.width = 128; c.height = 128;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#090b0e'; ctx.fillRect(0, 0, 128, 128);
        ctx.strokeStyle = '#3b4250'; ctx.lineWidth = 2.4;
        const r = 10, h = r * Math.sqrt(3);
        for (let row = -1; row < 12; row++) {
          for (let col = -1; col < 10; col++) {
            const cx = col * r * 1.5, cy = row * h + (col % 2 ? h / 2 : 0);
            ctx.beginPath();
            for (let i = 0; i < 6; i++) {
              const a = (Math.PI / 3) * i;
              const px = cx + r * Math.cos(a), py = cy + r * Math.sin(a);
              i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
            }
            ctx.closePath(); ctx.stroke();
          }
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(4, 2);
        return tex;
      }

      function createBrakeRotorTexture() {
        const c = document.createElement('canvas'); c.width = 256; c.height = 256;
        const ctx = c.getContext('2d');
        const cx = 128, cy = 128;
        const grad = ctx.createRadialGradient(cx, cy, 32, cx, cy, 124);
        grad.addColorStop(0, '#32363e'); grad.addColorStop(0.30, '#464b56');
        grad.addColorStop(0.34, '#adb4c0'); grad.addColorStop(0.88, '#c8ceda'); grad.addColorStop(1, '#646a76');
        ctx.fillStyle = grad; ctx.fillRect(0, 0, 256, 256);
        ctx.strokeStyle = '#20242c'; ctx.lineWidth = 3.2;
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * 48, cy + Math.sin(a) * 48);
          ctx.lineTo(cx + Math.cos(a + 0.30) * 118, cy + Math.sin(a + 0.30) * 118);
          ctx.stroke();
          ctx.fillStyle = '#14161c';
          for (let d = 60; d <= 108; d += 15) {
            ctx.beginPath();
            ctx.arc(cx + Math.cos(a + 0.15) * d, cy + Math.sin(a + 0.15) * d, 2.6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        return new THREE.CanvasTexture(c);
      }

      function createTireTreadTexture() {
        const c = document.createElement('canvas'); c.width = 128; c.height = 128;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#191b20'; ctx.fillRect(0, 0, 128, 128);
        ctx.strokeStyle = '#090a0c'; ctx.lineWidth = 5;
        for (let y = 0; y < 128; y += 16) {
          ctx.beginPath();
          ctx.moveTo(0, y); ctx.lineTo(54, y + 10);
          ctx.moveTo(128, y); ctx.lineTo(74, y + 10);
          ctx.stroke();
        }
        ctx.fillStyle = '#07080a'; ctx.fillRect(58, 0, 12, 128);
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 7);
        return tex;
      }

      function createHudTexture() {
        const c = document.createElement('canvas'); c.width = 256; c.height = 96;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#070b14'; ctx.fillRect(0, 0, 256, 96);
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(54, 54, 28, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
        ctx.beginPath(); ctx.arc(202, 54, 28, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
        for (let i = 0; i < 10; i++) {
          ctx.fillStyle = i < 6 ? '#10b981' : (i < 8 ? '#f59e0b' : '#ef4444');
          ctx.fillRect(92 + i * 7.2, 18, 5, 10);
        }
        ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('348', 128, 56);
        ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 9px sans-serif';
        ctx.fillText('KM/H · APEX TELEMETRY', 128, 74);
        return new THREE.CanvasTexture(c);
      }

      function createAlcantaraTexture() {
        const c = document.createElement('canvas'); c.width = 128; c.height = 128;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#1b1d24'; ctx.fillRect(0, 0, 128, 128);
        ctx.strokeStyle = '#353945'; ctx.lineWidth = 1.5;
        for (let i = -128; i < 256; i += 24) {
          ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 128, 128); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(i + 128, 0); ctx.lineTo(i, 128); ctx.stroke();
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 3);
        return tex;
      }

      function createTechDecalTexture() {
        const c = document.createElement('canvas'); c.width = 256; c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#262a32'; ctx.fillRect(0, 0, 256, 256);
        ctx.strokeStyle = '#14171c'; ctx.lineWidth = 3;
        ctx.strokeRect(8, 8, 240, 240);
        ctx.strokeRect(20, 140, 216, 96);
        ctx.fillStyle = '#6c7382';
        for (let x = 22; x <= 234; x += 26) {
          ctx.beginPath(); ctx.arc(x, 18, 2.5, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(x, 238, 2.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#f59e0b';
        for (let x = 24; x < 120; x += 16) {
          ctx.beginPath(); ctx.moveTo(x, 126); ctx.lineTo(x + 8, 126); ctx.lineTo(x + 2, 134); ctx.lineTo(x - 6, 134); ctx.closePath(); ctx.fill();
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        return tex;
      }

      function createSoftSpriteTexture() {
        const c = document.createElement('canvas'); c.width = 128; c.height = 128;
        const ctx = c.getContext('2d');
        const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(0.35, 'rgba(255,255,255,0.65)');
        g.addColorStop(0.7, 'rgba(255,255,255,0.15)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
        return new THREE.CanvasTexture(c);
      }

      const APEX_TEX = {
        carbon: createCarbonTexture(),
        brushed: createBrushedMetalTexture(),
        grille: createHexGrilleTexture(),
        rotor: createBrakeRotorTexture(),
        tread: createTireTreadTexture(),
        hud: createHudTexture(),
        alcantara: createAlcantaraTexture(),
        techDecal: createTechDecalTexture(),
        sprite: createSoftSpriteTexture()
      };

      // Volumetric Smoke & Spark Pools (scaled on mobile to eliminate transparent overdraw drops)
      const MAX_APEX_SMOKE = isMobileDevice ? 36 : 96;
      const apexSmokePool = [];
      for (let i = 0; i < MAX_APEX_SMOKE; i++) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: APEX_TEX.sprite, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
        sp.visible = false;
        scene.add(sp);
        apexSmokePool.push({ mesh: sp, life: 0, maxLife: 1, vel: new THREE.Vector3(), grow: 1, rise: 0.6 });
      }

      const MAX_APEX_SPARKS = isMobileDevice ? 28 : 72;
      const apexSparkPool = [];
      const apexSparkGeo = new THREE.BoxGeometry(0.032, 0.032, 0.28);
      for (let i = 0; i < MAX_APEX_SPARKS; i++) {
        const m = new THREE.Mesh(apexSparkGeo, new THREE.MeshBasicMaterial({ color: 0xffcc44, transparent: true, opacity: 0, blending: THREE.AdditiveBlending }));
        m.visible = false;
        scene.add(m);
        apexSparkPool.push({ mesh: m, life: 0, maxLife: 0.35, vel: new THREE.Vector3(), grav: 6.5 });
      }

      let apexSmokeIdx = 0, apexSparkIdx = 0;
      function spawnSmoke(pos, vel, colorHex, size = 1.0, opacity = 0.52, rise = 0.65) {
        const p = apexSmokePool[apexSmokeIdx];
        apexSmokeIdx = (apexSmokeIdx + 1) % MAX_APEX_SMOKE;
        p.mesh.position.copy(pos);
        p.mesh.material.color.setHex(colorHex);
        p.mesh.material.opacity = opacity;
        p.mesh.scale.set(size * 0.42, size * 0.42, 1);
        p.mesh.visible = true;
        p.life = 0; p.maxLife = 0.5 + Math.random() * 0.4;
        p.vel.copy(vel); p.grow = size; p.rise = rise;
      }

      function spawnSpark(pos, vel, colorHex, grav = 6.5) {
        const p = apexSparkPool[apexSparkIdx];
        apexSparkIdx = (apexSparkIdx + 1) % MAX_APEX_SPARKS;
        p.mesh.position.copy(pos);
        p.mesh.material.color.setHex(colorHex);
        p.mesh.material.opacity = 1.0;
        p.mesh.visible = true;
        p.life = 0; p.maxLife = 0.18 + Math.random() * 0.22;
        p.vel.copy(vel); p.grav = grav;
      }

      const _sparkLookTmp = new THREE.Vector3();
      function updateApexParticles(dt) {
        for (let i = 0; i < MAX_APEX_SMOKE; i++) {
          const p = apexSmokePool[i];
          if (!p.mesh.visible) continue;
          p.life += dt;
          if (p.life >= p.maxLife) { p.mesh.visible = false; continue; }
          const r = p.life / p.maxLife;
          p.mesh.position.addScaledVector(p.vel, dt);
          p.vel.y += dt * p.rise;
          const s = p.grow * (0.45 + r * 1.65);
          p.mesh.scale.set(s, s, 1);
          p.mesh.material.opacity = (1 - r) * 0.46;
        }
        for (let i = 0; i < MAX_APEX_SPARKS; i++) {
          const p = apexSparkPool[i];
          if (!p.mesh.visible) continue;
          p.life += dt;
          if (p.life >= p.maxLife) { p.mesh.visible = false; continue; }
          const r = p.life / p.maxLife;
          p.mesh.position.addScaledVector(p.vel, dt);
          p.vel.y -= dt * p.grav;
          _sparkLookTmp.copy(p.mesh.position).add(p.vel);
          p.mesh.lookAt(_sparkLookTmp);
          p.mesh.material.opacity = 1 - r;
        }
      }

      // Photorealistic Procedural Normal/Roughness PBR Suites for Cars & World
      const APEX_PBR = {
        flakeNormal: window.ApexFX.createMetallicFlakeNormalMap(),
        carbon: window.ApexFX.createCarbonPBR(),
        alcantara: window.ApexFX.createAlcantaraPBR(),
        tire: window.ApexFX.createTirePBR(),
        rotor: window.ApexFX.createRotorPBR(),
        contactShadow: window.ApexFX.createContactShadowTexture(),
        lightHalo: window.ApexFX.createLightHaloTexture()
      };

      // Shared PBR Materials (Enhanced with Tangent-Space Normal Maps + Metallic Clearcoat Flake!)
      function makePaint(color, metalness = 0.72, roughness = 0.14, clearcoat = 1.0) {
        return new THREE.MeshPhysicalMaterial({
          color,
          metalness,
          roughness,
          clearcoat,
          clearcoatRoughness: 0.05,
          normalMap: APEX_PBR.flakeNormal,
          normalScale: new THREE.Vector2(0.055, 0.055),
          envMapIntensity: 1.7
        });
      }

      const MAT = {
        carbon: new THREE.MeshPhysicalMaterial({ map: APEX_PBR.carbon.map, normalMap: APEX_PBR.carbon.normalMap, normalScale: new THREE.Vector2(0.75, 0.75), roughness: 0.24, metalness: 0.34, clearcoat: 0.94, clearcoatRoughness: 0.09, envMapIntensity: 1.55 }),
        matteBlack: new THREE.MeshStandardMaterial({ color: 0x12141a, roughness: 0.78, metalness: 0.24 }),
        gunmetal: new THREE.MeshStandardMaterial({ color: 0x3b4250, map: APEX_TEX.brushed, roughness: 0.26, metalness: 0.90, envMapIntensity: 1.5 }),
        techArmor: new THREE.MeshStandardMaterial({ color: 0x454c58, map: APEX_TEX.techDecal, bumpMap: APEX_TEX.techDecal, bumpScale: 0.018, roughness: 0.38, metalness: 0.76, envMapIntensity: 1.35 }),
        chrome: new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.05, metalness: 1.0, envMapIntensity: 1.9 }),
        gold: new THREE.MeshStandardMaterial({ color: 0xd9a848, roughness: 0.16, metalness: 0.95, envMapIntensity: 1.75 }),
        roseGold: new THREE.MeshStandardMaterial({ color: 0xe6ab8c, roughness: 0.15, metalness: 0.95, envMapIntensity: 1.75 }),
        titanium: new THREE.MeshStandardMaterial({ color: 0xabb6c6, map: APEX_TEX.brushed, roughness: 0.20, metalness: 0.94, envMapIntensity: 1.65 }),
        grille: new THREE.MeshStandardMaterial({ map: APEX_TEX.grille, roughness: 0.56, metalness: 0.54 }),
        tire: new THREE.MeshStandardMaterial({ color: 0x16181e, map: APEX_PBR.tire.map, normalMap: APEX_PBR.tire.normalMap, normalScale: new THREE.Vector2(0.95, 0.95), roughness: 0.84, metalness: 0.06 }),
        alcantara: new THREE.MeshStandardMaterial({ map: APEX_PBR.alcantara.map, normalMap: APEX_PBR.alcantara.normalMap, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.88, metalness: 0.04 }),
        glass: new THREE.MeshPhysicalMaterial({ color: 0x0b1522, roughness: 0.04, metalness: 0.28, transparent: true, opacity: 0.66, clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 2.1 }),
        glassCyan: new THREE.MeshPhysicalMaterial({ color: 0x104a64, roughness: 0.04, metalness: 0.26, transparent: true, opacity: 0.64, clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 2.1 }),
        headlight: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf2f9ff, emissiveIntensity: 4.5, roughness: 0.08 }),
        taillight: new THREE.MeshStandardMaterial({ color: 0xff2233, emissive: 0xff1122, emissiveIntensity: 3.4, roughness: 0.08 }),
        cyanGlow: new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 3.8, roughness: 0.1 }),
        magentaGlow: new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xe879f9, emissiveIntensity: 3.6, roughness: 0.1 }),
        orangeGlow: new THREE.MeshStandardMaterial({ color: 0xff8833, emissive: 0xff5500, emissiveIntensity: 3.8, roughness: 0.1 }),
        goldGlow: new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 3.8, roughness: 0.1 }),
        emeraldGlow: new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 3.6, roughness: 0.1 }),
        redGlow: new THREE.MeshStandardMaterial({ color: 0xff3333, emissive: 0xff1100, emissiveIntensity: 3.8, roughness: 0.1 }),
        hud: new THREE.MeshBasicMaterial({ map: APEX_TEX.hud })
      };

      function addMesh(parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], cast = true) {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(pos[0], pos[1], pos[2]);
        m.rotation.set(rot[0], rot[1], rot[2]);
        m.scale.set(scale[0], scale[1], scale[2]);
        m.castShadow = cast;
        m.receiveShadow = true;
        parent.add(m);
        return m;
      }

      function createAngularExtrude(pts2D, width = 1.6, bevelSize = 0.035, bevelThickness = 0.035) {
        const shape = new THREE.Shape();
        pts2D.forEach((p, i) => (i === 0 ? shape.moveTo(p[0], p[1]) : shape.lineTo(p[0], p[1])));
        shape.closePath();
        const geo = new THREE.ExtrudeGeometry(shape, {
          depth: width,
          bevelEnabled: true,
          bevelSegments: 1,
          steps: 1,
          bevelSize,
          bevelThickness
        });
        geo.translate(0, 0, -width / 2);
        geo.rotateY(-Math.PI / 2);
        geo.computeVertexNormals();
        return geo;
      }

      function addTurnSignal(apexCar, parent, side, pos, size = [0.16, 0.035, 0.05], rot = [0, 0, 0]) {
        const mat = new THREE.MeshStandardMaterial({
          color: 0x4a2c00, emissive: new THREE.Color(0xff9900), emissiveIntensity: 0.0, roughness: 0.14
        });
        const m = addMesh(parent, new THREE.BoxGeometry(size[0], size[1], size[2]), mat, pos, rot, [1, 1, 1], false);
        if (side === 'left') apexCar.leftSignals.push(mat);
        else apexCar.rightSignals.push(mat);
        return m;
      }

      function addAngularMirrors(apexCar, parent, paintMat, x = 0.96, y = 0.74, z = 0.56) {
        [-1, 1].forEach(s => {
          addMesh(parent, new THREE.BoxGeometry(0.14, 0.026, 0.05), MAT.carbon, [s * (x - 0.06), y - 0.02, z], [0, 0, s * 0.25]);
          addMesh(parent, new THREE.BoxGeometry(0.16, 0.065, 0.09), paintMat, [s * (x + 0.04), y + 0.01, z - 0.02], [0, s * 0.18, 0]);
          addTurnSignal(apexCar, parent, s > 0 ? 'left' : 'right', [s * (x + 0.05), y + 0.01, z + 0.03], [0.10, 0.016, 0.02]);
        });
      }

      function createDetailedWheelAssembly({
        radius = 0.36, width = 0.29, spokeCount = 8, style = 'yspoke',
        rimMat = MAT.gunmetal, caliperColor = 0xdc2626, accentRingColor = null,
        isLeft = true, springColor = 0xd9a848, showSuspension = true
      }) {
        const assembly = new THREE.Group();
        const pivot = new THREE.Group();
        const spinGroup = new THREE.Group();
        assembly.add(pivot);
        pivot.add(spinGroup);

        const s = isLeft ? 1 : -1;
        const w2 = width * 0.5;
        const rIn = radius * 0.67;

        const tirePts = [
          [rIn, -w2 * 0.94], [radius * 0.95, -w2], [radius, -w2 * 0.82],
          [radius, w2 * 0.82], [radius * 0.95, w2], [rIn, w2 * 0.94]
        ];
        const tireGeo = new THREE.LatheGeometry(tirePts.map(p => new THREE.Vector2(p[0], p[1])), 24);
        tireGeo.rotateZ(Math.PI / 2);
        addMesh(spinGroup, tireGeo, MAT.tire);

        if (accentRingColor !== null) {
          const ringGeo = new THREE.TorusGeometry(radius * 0.84, 0.010, 8, 24);
          ringGeo.rotateY(Math.PI / 2);
          addMesh(spinGroup, ringGeo, new THREE.MeshStandardMaterial({ color: accentRingColor, emissive: accentRingColor, emissiveIntensity: 0.6 }), [s * (w2 * 0.96), 0, 0], [0, 0, 0], [1, 1, 1], false);
        }

        const lipGeo = new THREE.TorusGeometry(rIn + 0.008, 0.028, 8, 24);
        lipGeo.rotateY(Math.PI / 2);
        addMesh(spinGroup, lipGeo, rimMat, [s * (w2 * 0.84), 0, 0]);
        const barrelGeo = new THREE.CylinderGeometry(rIn, rIn, width * 0.88, 20, 1, true);
        barrelGeo.rotateZ(Math.PI / 2);
        addMesh(spinGroup, barrelGeo, MAT.matteBlack);

        const spokeX = s * (w2 * 0.52);
        if (style === 'turbofan') {
          const discGeo = new THREE.CylinderGeometry(rIn * 0.96, rIn * 0.96, 0.025, 20);
          discGeo.rotateZ(Math.PI / 2);
          addMesh(spinGroup, discGeo, rimMat, [spokeX, 0, 0]);
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            addMesh(spinGroup, new THREE.BoxGeometry(0.032, rIn * 0.78, 0.032), MAT.matteBlack, [spokeX + s * 0.012, Math.sin(a) * rIn * 0.5, Math.cos(a) * rIn * 0.5], [a + 0.25, 0, 0]);
          }
        } else {
          for (let i = 0; i < spokeCount; i++) {
            const a = (i / spokeCount) * Math.PI * 2;
            if (style === 'yspoke') {
              [-0.14, 0.14].forEach(da => {
                addMesh(spinGroup, new THREE.BoxGeometry(0.024, rIn * 0.92, 0.026), rimMat, [spokeX, Math.sin(a + da) * rIn * 0.48, Math.cos(a + da) * rIn * 0.48], [a + da * 1.4, 0, -s * 0.14]);
              });
            } else {
              addMesh(spinGroup, new THREE.BoxGeometry(0.028, rIn * 0.94, 0.034), rimMat, [spokeX, Math.sin(a) * rIn * 0.48, Math.cos(a) * rIn * 0.48], [a, 0, -s * 0.12]);
            }
          }
        }

        const hubGeo = new THREE.CylinderGeometry(radius * 0.13, radius * 0.16, 0.07, 6);
        hubGeo.rotateZ(Math.PI / 2);
        addMesh(spinGroup, hubGeo, MAT.gold, [s * (w2 * 0.64), 0, 0]);

        const rotorMat = new THREE.MeshStandardMaterial({
          map: APEX_TEX.rotor, roughness: 0.34, metalness: 0.88,
          emissive: new THREE.Color(0xff2200), emissiveIntensity: 0
        });
        const rotorGeo = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, 0.036, 20);
        rotorGeo.rotateZ(Math.PI / 2);
        addMesh(spinGroup, rotorGeo, rotorMat, [s * (w2 * 0.14), 0, 0], [0, 0, 0], [1, 1, 1], false);

        const calMat = new THREE.MeshStandardMaterial({ color: caliperColor, roughness: 0.26, metalness: 0.58 });
        addMesh(pivot, new THREE.BoxGeometry(0.085, radius * 0.36, radius * 0.22), calMat, [s * (w2 * 0.18), radius * 0.16, -radius * 0.36]);
        addMesh(pivot, new THREE.BoxGeometry(0.095, radius * 0.24, 0.06), MAT.gunmetal, [s * (w2 * 0.20), radius * 0.16, -radius * 0.36]);

        if (showSuspension) {
          const susp = new THREE.Group();
          assembly.add(susp);
          [-0.12, 0.12].forEach(dy => {
            [-0.11, 0.11].forEach(dz => {
              addMesh(susp, new THREE.BoxGeometry(0.36, 0.024, 0.028), MAT.gunmetal, [-s * 0.22, dy, dz * 0.5], [0, s * dz * 2.2, 0], [1, 1, 1], false);
            });
          });
          const shock = new THREE.Group();
          shock.position.set(-s * 0.24, 0.14, 0);
          shock.rotation.z = s * 0.32;
          susp.add(shock);
          addMesh(shock, new THREE.CylinderGeometry(0.022, 0.022, 0.32, 8), MAT.chrome, [0, 0, 0], [0, 0, 0], [1, 1, 1], false);
          const sprMat = new THREE.MeshStandardMaterial({ color: springColor, roughness: 0.3, metalness: 0.6 });
          for (let k = -2; k <= 2; k++) {
            addMesh(shock, new THREE.TorusGeometry(0.042, 0.011, 6, 12), sprMat, [0, k * 0.042, 0], [Math.PI / 2 + 0.14, 0, 0], [1, 1, 1], false);
          }
        }

        return { assembly, pivot, spinGroup, rotorMat, radius };
      }

      function createDetailedCockpit(apexCar, parent, { y = 0.56, z = 0.0, width = 1.12, singleSeat = false, cageColor = 0x3b414d, harnessColor = 0xdc2626 }) {
        const g = new THREE.Group();
        g.position.set(0, y, z);
        parent.add(g);

        addMesh(g, new THREE.BoxGeometry(width, 0.05, 1.32), MAT.matteBlack, [0, -0.15, 0], [0, 0, 0], [1, 1, 1], false);
        const seatX = singleSeat ? [0] : [-width * 0.25, width * 0.25];
        const hMat = new THREE.MeshStandardMaterial({ color: harnessColor, roughness: 0.65 });
        seatX.forEach(sx => {
          addMesh(g, new THREE.BoxGeometry(0.36, 0.08, 0.44), MAT.alcantara, [sx, -0.07, 0.06], [0, 0, 0], [1, 1, 1], false);
          [-0.17, 0.17].forEach(bx => addMesh(g, new THREE.BoxGeometry(0.05, 0.18, 0.42), MAT.carbon, [sx + bx, 0.02, 0.04], [0, 0, 0], [1, 1, 1], false));
          addMesh(g, new THREE.BoxGeometry(0.34, 0.52, 0.08), MAT.alcantara, [sx, 0.20, -0.16], [-0.22, 0, 0], [1, 1, 1], false);
          [-0.08, 0.08].forEach(hx => addMesh(g, new THREE.BoxGeometry(0.036, 0.42, 0.02), hMat, [sx + hx, 0.22, -0.11], [-0.22, 0, 0], [1, 1, 1], false));
        });

        addMesh(g, new THREE.BoxGeometry(width * 0.92, 0.16, 0.34), MAT.carbon, [0, 0.12, 0.52], [0, 0, 0], [1, 1, 1], false);
        addMesh(g, new THREE.BoxGeometry(0.16, 0.12, 0.72), MAT.carbon, [0, -0.02, 0.14], [0, 0, 0], [1, 1, 1], false);
        const swX = singleSeat ? 0 : -width * 0.25;
        addMesh(g, new THREE.PlaneGeometry(0.30, 0.11), MAT.hud, [swX, 0.18, 0.345], [0, Math.PI, 0], [1, 1, 1], false);

        const swGroup = new THREE.Group();
        swGroup.position.set(swX, 0.16, 0.30);
        swGroup.rotation.x = 0.24;
        g.add(swGroup);
        addMesh(swGroup, new THREE.BoxGeometry(0.24, 0.032, 0.026), MAT.carbon, [0, 0.075, 0], [0, 0, 0], [1, 1, 1], false);
        addMesh(swGroup, new THREE.BoxGeometry(0.20, 0.032, 0.026), MAT.carbon, [0, -0.075, 0], [0, 0, 0], [1, 1, 1], false);
        [-0.11, 0.11].forEach(x => addMesh(swGroup, new THREE.BoxGeometry(0.032, 0.16, 0.028), MAT.alcantara, [x, 0, 0], [0, 0, 0], [1, 1, 1], false));
        addMesh(swGroup, new THREE.BoxGeometry(0.18, 0.038, 0.03), MAT.gunmetal, [0, 0, 0], [0, 0, 0], [1, 1, 1], false);
        addMesh(swGroup, new THREE.BoxGeometry(0.04, 0.018, 0.032), MAT.redGlow, [0, 0.085, 0], [0, 0, 0], [1, 1, 1], false);
        apexCar.steeringWheel = swGroup;

        const cageMat = new THREE.MeshStandardMaterial({ color: cageColor, roughness: 0.3, metalness: 0.8 });
        const w2 = width * 0.43;
        [-w2, w2].forEach(x => {
          addMesh(g, new THREE.CylinderGeometry(0.020, 0.020, 0.56, 8), cageMat, [x, 0.22, -0.34], [0, 0, 0], [1, 1, 1], false);
          addMesh(g, new THREE.CylinderGeometry(0.018, 0.018, 0.72, 8), cageMat, [x, 0.48, 0.02], [Math.PI / 2, 0, 0], [1, 1, 1], false);
        });
        addMesh(g, new THREE.CylinderGeometry(0.020, 0.020, w2 * 2, 8), cageMat, [0, 0.50, -0.34], [0, 0, Math.PI / 2], [1, 1, 1], false);
        addMesh(g, new THREE.CylinderGeometry(0.018, 0.018, Math.hypot(w2 * 1.9, 0.52), 8), cageMat, [0, 0.22, -0.34], [0, 0, Math.atan2(w2 * 1.9, 0.52)], [1, 1, 1], false);
      }

      function createShockDiamondFlame(color = 0x38bdf8, length = 1.45, radius = 0.14, diamonds = 4) {
        const g = new THREE.Group();
        const outerMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false });
        const innerMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
        const outer = new THREE.Mesh(new THREE.ConeGeometry(radius, length, 12, 1, true), outerMat);
        outer.rotation.x = -Math.PI / 2; outer.position.z = -length / 2;
        g.add(outer);
        for (let i = 0; i < diamonds; i++) {
          const frac = (i + 0.5) / diamonds;
          const dScale = (1 - frac * 0.62) * radius * 0.76;
          const d = new THREE.Mesh(new THREE.OctahedronGeometry(dScale, 0), innerMat);
          d.scale.set(0.85, 0.85, 1.85);
          d.position.z = -frac * length * 0.85;
          g.add(d);
        }
        g.scale.set(0.001, 0.001, 0.001);
        return g;
      }

      function createCarBase() {
        const group = new THREE.Group();
        const body = new THREE.Group();
        group.add(body);
        return {
          group, body,
          wheels: [], frontSteerPivots: [], rearSteerPivots: [],
          brakeDiscs: [], leftSignals: [], rightSignals: [],
          flames: [], steeringWheel: null,
          update: () => { }
        };
      }

      // --- 01. VALKYRIE APEX ---
      function buildCar01() {
        const apex = createCarBase();
        const ivory = makePaint(0xF4EFE6, 0.36, 0.12, 1.0);
        const coreGeo = createAngularExtrude([
          [-2.20, 0.22], [2.16, 0.19], [2.26, 0.34], [1.84, 0.54], [0.92, 0.68],
          [0.44, 1.04], [-0.42, 1.06], [-1.05, 0.84], [-2.12, 0.72], [-2.26, 0.46]
        ], 1.48, 0.035, 0.035);
        addMesh(apex.body, coreGeo, ivory);
        const fenderGeo = createAngularExtrude([
          [-2.04, 0.24], [2.00, 0.22], [2.12, 0.44], [1.56, 0.72], [0.76, 0.58],
          [-0.72, 0.58], [-1.32, 0.82], [-2.08, 0.72]
        ], 0.30, 0.025, 0.025);
        [-0.82, 0.82].forEach(x => addMesh(apex.body, fenderGeo, ivory, [x, 0, 0]));
        [-0.98, 0.98].forEach(x => {
          const s = x > 0 ? 1 : -1;
          addMesh(apex.body, new THREE.BoxGeometry(0.18, 0.024, 0.36), MAT.carbon, [x, 0.34, 1.98], [0.18, s * 0.22, s * -0.15]);
          addMesh(apex.body, new THREE.BoxGeometry(0.16, 0.024, 0.30), MAT.carbon, [x, 0.44, 1.84], [0.18, s * 0.22, s * -0.15]);
        });
        addMesh(apex.body, new THREE.BoxGeometry(0.84, 0.06, 0.68), MAT.carbon, [0, 0.56, 1.42], [0.16, 0, 0]);
        addMesh(apex.body, new THREE.BoxGeometry(0.76, 0.04, 0.54), MAT.grille, [0, 0.58, 1.42], [0.16, 0, 0]);
        [-0.64, 0.64].forEach(x => {
          addMesh(apex.body, new THREE.BoxGeometry(0.08, 0.14, 1.45), MAT.carbon, [x, 0.90, -1.08], [-0.14, 0, 0]);
          addMesh(apex.body, new THREE.BoxGeometry(0.03, 0.32, 0.62), MAT.gold, [x * 1.54, 0.48, -0.35], [0, x > 0 ? 0.18 : -0.18, 0]);
        });
        createDetailedCockpit(apex, apex.body, { y: 0.54, z: 0.16, width: 1.06, cageColor: 0xd9a848, harnessColor: 0x1e2025 });
        const canopyGeo = createAngularExtrude([[-0.76, 0.78], [0.84, 0.68], [0.42, 1.06], [-0.40, 1.06]], 1.08, 0.02, 0.02);
        addMesh(apex.body, canopyGeo, MAT.glass, [0, 0.01, 0.14]);
        addAngularMirrors(apex, apex.body, ivory, 0.98, 0.74, 0.66);
        const v12Turbines = [];
        [-0.22, 0.22].forEach(x => {
          addMesh(apex.body, new THREE.BoxGeometry(0.18, 0.12, 0.86), MAT.gold, [x, 0.66, -1.16]);
          for (let k = 0; k < 6; k++) addMesh(apex.body, new THREE.CylinderGeometry(0.026, 0.032, 0.09, 8), MAT.titanium, [x, 0.74, -0.86 - k * 0.12]);
          v12Turbines.push(addMesh(apex.body, new THREE.TorusGeometry(0.11, 0.032, 8, 12), MAT.goldGlow, [x, 0.76, -1.52], [0, Math.PI / 2, 0]));
        });
        for (let i = -2.5; i <= 2.5; i++) addMesh(apex.body, new THREE.BoxGeometry(0.03, 0.24, 0.52), MAT.carbon, [i * 0.30, 0.26, -2.08]);
        addMesh(apex.body, new THREE.BoxGeometry(0.08, 0.12, 0.05), MAT.redGlow, [0, 0.32, -2.28]);
        [-0.74, 0.74].forEach(x => {
          const s = x > 0 ? 1 : -1;
          addMesh(apex.body, new THREE.BoxGeometry(0.32, 0.03, 0.12), MAT.headlight, [x, 0.52, 2.04], [0, -s * 0.28, 0]);
          addMesh(apex.body, new THREE.BoxGeometry(0.18, 0.03, 0.12), MAT.headlight, [x - s * 0.12, 0.56, 1.98], [0, s * 0.35, 0]);
          addTurnSignal(apex, apex.body, s > 0 ? 'left' : 'right', [x, 0.45, 2.12], [0.24, 0.03, 0.04]);
          addTurnSignal(apex, apex.body, s > 0 ? 'left' : 'right', [x, 0.58, -2.26], [0.26, 0.035, 0.04]);
        });
        addMesh(apex.body, new THREE.BoxGeometry(1.76, 0.035, 0.06), MAT.taillight, [0, 0.66, -2.24]);
        const clamL = new THREE.Group(); clamL.position.set(0.44, 0.80, -1.16); apex.body.add(clamL);
        const clamR = new THREE.Group(); clamR.position.set(-0.44, 0.80, -1.16); apex.body.add(clamR);
        [clamL, clamR].forEach((cl, i) => {
          const s = i === 0 ? -1 : 1;
          addMesh(cl, new THREE.BoxGeometry(0.42, 0.05, 0.98), MAT.glass, [s * 0.18, 0.04, 0]);
          for (let k = 0; k < 4; k++) addMesh(cl, new THREE.BoxGeometry(0.34, 0.025, 0.08), MAT.carbon, [s * 0.18, 0.07, -0.32 + k * 0.22], [0.28, 0, 0]);
        });
        const sideL = addMesh(apex.body, new THREE.BoxGeometry(0.14, 0.24, 1.56), MAT.carbon, [0.96, 0.36, -0.05]);
        const sideR = addMesh(apex.body, new THREE.BoxGeometry(0.14, 0.24, 1.56), MAT.carbon, [-0.96, 0.36, -0.05]);
        const splitter = addMesh(apex.body, new THREE.BoxGeometry(2.04, 0.045, 0.54), MAT.carbon, [0, 0.18, 2.02]);
        const wingGroup = new THREE.Group(); wingGroup.position.set(0, 0.88, -2.02); apex.body.add(wingGroup);
        [-0.46, 0.46].forEach(x => addMesh(wingGroup, new THREE.BoxGeometry(0.04, 0.32, 0.16), MAT.carbon, [x, -0.08, 0.06], [0.22, 0, 0]));
        addMesh(wingGroup, new THREE.BoxGeometry(2.04, 0.04, 0.32), MAT.carbon, [0, 0.10, -0.04]);
        const drsFlap = addMesh(wingGroup, new THREE.BoxGeometry(2.04, 0.035, 0.16), MAT.gold, [0, 0.15, -0.22]);
        const heatRings = [];
        [-0.36, -0.14, 0.14, 0.36].forEach(x => {
          const hex = new THREE.CylinderGeometry(0.068, 0.075, 0.28, 6); hex.rotateX(Math.PI / 2);
          addMesh(apex.body, hex, MAT.titanium, [x, 0.50, -2.22]);
          const fl = createShockDiamondFlame(0x38bdf8, 1.65, 0.10, 4);
          fl.position.set(x, 0.50, -2.36);
          apex.body.add(fl); apex.flames.push(fl);
        });
        for (let i = 0; i < 3; i++) heatRings.push(addMesh(apex.body, new THREE.TorusGeometry(0.28 + i * 0.14, 0.015, 8, 24), MAT.goldGlow, [0, 0.50, -2.6 - i * 0.45], [0, 0, 0], [0.001, 0.001, 0.001], false));
        [
          { pos: [0.94, 0.35, 1.32], front: true, left: true },
          { pos: [-0.94, 0.35, 1.32], front: true, left: false },
          { pos: [0.98, 0.38, -1.26], front: false, left: true },
          { pos: [-0.98, 0.38, -1.26], front: false, left: false }
        ].forEach(ws => {
          const w = createDetailedWheelAssembly({ radius: ws.front ? 0.35 : 0.38, width: ws.front ? 0.28 : 0.34, spokeCount: 5, style: 'yspoke', rimMat: MAT.gold, caliperColor: 0x1e2025, isLeft: ws.left, springColor: 0xd9a848 });
          w.assembly.position.set(...ws.pos);
          apex.group.add(w.assembly);
          apex.wheels.push(w); apex.brakeDiscs.push(w.rotorMat);
          if (ws.front) apex.frontSteerPivots.push(w.pivot);
          else apex.rearSteerPivots.push(w.pivot);
        });
        apex.update = (dt, t, st, m) => {
          clamL.rotation.z = -m * 0.66;
          clamR.rotation.z = m * 0.66;
          sideL.position.x = 0.96 + m * 0.22;
          sideR.position.x = -0.96 - m * 0.22;
          splitter.position.z = 2.02 + m * 0.26;
          wingGroup.position.y = 0.88 + m * 0.34;
          drsFlap.rotation.x = m * 0.46;
          v12Turbines.forEach((tb, i) => {
            tb.position.y = 0.76 + m * 0.16;
            tb.rotation.x += (0.08 + m * 0.55) * (i === 0 ? 1 : -1);
          });
          heatRings.forEach((hr, i) => {
            const s = m > 0.2 ? m * (0.85 + Math.sin(t * 22 - i * 1.4) * 0.22) : 0.001;
            hr.scale.setScalar(s);
          });
          apex.body.position.y = -m * 0.08;
        };
        return apex;
      }

      // --- 02. KUROGANE X9 ---
      function buildCar02() {
        const apex = createCarBase();
        const obsidian = makePaint(0x161820, 0.52, 0.34, 0.35);
        const coreGeo = createAngularExtrude([
          [-2.22, 0.22], [2.18, 0.18], [2.28, 0.36], [1.72, 0.54], [0.84, 0.66],
          [0.32, 1.04], [-0.62, 1.04], [-1.45, 0.86], [-2.22, 0.74]
        ], 1.52, 0.025, 0.025);
        addMesh(apex.body, coreGeo, obsidian);
        addMesh(apex.body, new THREE.CylinderGeometry(0.11, 0.14, 0.10, 8), MAT.gunmetal, [0.28, 1.08, -0.15]);
        addMesh(apex.body, new THREE.CylinderGeometry(0.09, 0.09, 0.04, 8), MAT.cyanGlow, [0.28, 1.12, -0.15]);
        [-0.58, -0.48].forEach((x, idx) => addMesh(apex.body, new THREE.CylinderGeometry(0.008, 0.012, 0.52 + idx * 0.16, 6), MAT.gunmetal, [x, 1.15, -0.95], [-0.25, 0, 0]));
        [-0.96, 0.96].forEach(x => addMesh(apex.body, new THREE.BoxGeometry(0.12, 0.04, 2.35), MAT.cyanGlow, [x, 0.22, 0]));
        [-0.36, 0.36].forEach(x => {
          const cap = new THREE.CylinderGeometry(0.08, 0.08, 0.62, 10); cap.rotateX(Math.PI / 2);
          addMesh(apex.body, cap, MAT.cyanGlow, [x, 0.68, -1.68]);
          addMesh(apex.body, new THREE.BoxGeometry(0.05, 0.05, 0.52), MAT.gunmetal, [x * 1.45, 0.58, -1.72]);
        });
        createDetailedCockpit(apex, apex.body, { y: 0.54, z: 0.12, width: 1.12, cageColor: 0x06B6D4, harnessColor: 0xe879f9 });
        addMesh(apex.body, createAngularExtrude([[-0.68, 0.76], [0.84, 0.66], [0.30, 1.04], [-0.58, 1.04]], 1.14, 0.02, 0.02), MAT.glassCyan, [0, 0.01, 0.12]);
        addAngularMirrors(apex, apex.body, obsidian, 0.98, 0.74, 0.58);
        addMesh(apex.body, new THREE.BoxGeometry(1.78, 0.04, 0.08), MAT.cyanGlow, [0, 0.44, 2.24]);
        addMesh(apex.body, new THREE.BoxGeometry(1.86, 0.045, 0.08), MAT.magentaGlow, [0, 0.72, -2.24]);
        [-0.78, 0.78].forEach(x => {
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x, 0.36, 2.26], [0.24, 0.03, 0.04]);
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x, 0.64, -2.26], [0.24, 0.035, 0.04]);
        });
        const flankL = new THREE.Group(); flankL.position.set(0.92, 0.54, -0.05); apex.body.add(flankL);
        const flankR = new THREE.Group(); flankR.position.set(-0.92, 0.54, -0.05); apex.body.add(flankR);
        [flankL, flankR].forEach((fl, i) => {
          const s = i === 0 ? 1 : -1;
          addMesh(fl, new THREE.BoxGeometry(0.28, 0.38, 2.55), MAT.techArmor, [s * 0.08, 0, 0]);
          addMesh(fl, new THREE.BoxGeometry(0.54, 0.06, 0.18), MAT.magentaGlow, [-s * 0.16, 0.06, 0.65]);
          addMesh(fl, new THREE.BoxGeometry(0.54, 0.06, 0.18), MAT.magentaGlow, [-s * 0.16, 0.06, -0.65]);
          for (let k = 0; k < 5; k++) addMesh(fl, new THREE.BoxGeometry(0.16, 0.22, 0.14), MAT.cyanGlow, [-s * 0.10, 0, -0.8 + k * 0.4]);
        });
        const cyberWing = new THREE.Group(); cyberWing.position.set(0, 0.82, -1.96); apex.body.add(cyberWing);
        addMesh(cyberWing, new THREE.BoxGeometry(1.94, 0.04, 0.22), MAT.cyanGlow, [0, 0.24, 0]);
        addMesh(cyberWing, new THREE.BoxGeometry(1.72, 0.04, 0.18), MAT.magentaGlow, [0, 0.40, -0.14]);
        const diffL = addMesh(apex.body, new THREE.BoxGeometry(0.68, 0.22, 0.32), MAT.carbon, [0.42, 0.26, -2.18]);
        const diffR = addMesh(apex.body, new THREE.BoxGeometry(0.68, 0.22, 0.32), MAT.carbon, [-0.42, 0.26, -2.18]);
        const hexRings = [];
        for (let i = 0; i < 3; i++) hexRings.push(addMesh(apex.body, new THREE.TorusGeometry(0.35 + i * 0.18, 0.018, 6, 6), i % 2 === 0 ? MAT.cyanGlow : MAT.magentaGlow, [0, 0.46, -2.55 - i * 0.48], [0, 0, 0], [0.001, 0.001, 0.001], false));
        [-0.48, 0.48].forEach(x => {
          const fl = createShockDiamondFlame(0x22d3ee, 1.85, 0.15, 4);
          fl.position.set(x, 0.46, -2.28);
          apex.body.add(fl); apex.flames.push(fl);
        });
        [
          { pos: [0.96, 0.36, 1.30], front: true, left: true },
          { pos: [-0.96, 0.36, 1.30], front: true, left: false },
          { pos: [0.98, 0.39, -1.26], front: false, left: true },
          { pos: [-0.98, 0.39, -1.26], front: false, left: false }
        ].forEach(ws => {
          const w = createDetailedWheelAssembly({ radius: ws.front ? 0.36 : 0.39, width: 0.30, spokeCount: 6, style: 'split', rimMat: MAT.matteBlack, caliperColor: 0xe879f9, accentRingColor: 0x06B6D4, isLeft: ws.left, springColor: 0x06B6D4 });
          w.assembly.position.set(...ws.pos);
          apex.group.add(w.assembly);
          apex.wheels.push(w); apex.brakeDiscs.push(w.rotorMat);
          if (ws.front) apex.frontSteerPivots.push(w.pivot);
        });
        apex.update = (dt, t, st, m) => {
          flankL.position.x = 0.92 + m * 0.36;
          flankR.position.x = -0.92 - m * 0.36;
          cyberWing.position.y = 0.82 + m * 0.42;
          cyberWing.scale.set(1, 0.1 + m * 0.9, 1);
          diffL.position.x = 0.42 + m * 0.24;
          diffR.position.x = -0.42 - m * 0.24;
          hexRings.forEach((hr, i) => {
            const s = m > 0.25 ? m * (0.85 + Math.sin(t * 25 - i * 1.5) * 0.25) : 0.001;
            hr.scale.setScalar(s);
            hr.rotation.z = t * (i % 2 === 0 ? 3 : -3);
          });
        };
        return apex;
      }

      // --- 03. STRATO-V MACH ---
      function buildCar03() {
        const apex = createCarBase();
        const silver = makePaint(0xD4DCE6, 0.90, 0.16, 0.9);
        const cobalt = makePaint(0x1D4ED8, 0.72, 0.16, 1.0);
        const orange = makePaint(0xF97316, 0.45, 0.22, 0.9);
        const fuseGeo = createAngularExtrude([
          [-2.25, 0.28], [2.15, 0.24], [2.42, 0.42], [1.45, 0.64], [0.55, 1.04],
          [-0.35, 1.04], [-1.35, 0.84], [-2.25, 0.76]
        ], 0.94, 0.03, 0.03);
        addMesh(apex.body, fuseGeo, silver);
        addMesh(apex.body, new THREE.BoxGeometry(0.06, 0.34, 1.75), orange, [0, 1.04, -1.25], [-0.14, 0, 0]);
        [-0.48, 0.48].forEach(x => addMesh(apex.body, new THREE.BoxGeometry(0.06, 0.06, 2.8), orange, [x, 0.66, -0.3]));
        [-0.84, 0.84].forEach(x => {
          addMesh(apex.body, new THREE.BoxGeometry(0.46, 0.42, 2.35), silver, [x, 0.48, -0.25]);
          addMesh(apex.body, new THREE.BoxGeometry(0.42, 0.36, 0.08), MAT.grille, [x, 0.48, 0.94]);
          addMesh(apex.body, new THREE.BoxGeometry(0.05, 0.36, 0.34), MAT.carbon, [x - (x > 0 ? 0.18 : -0.18), 0.48, 1.05]);
        });
        createDetailedCockpit(apex, apex.body, { y: 0.56, z: 0.28, width: 0.78, singleSeat: true, cageColor: 0x1D4ED8, harnessColor: 0xF97316 });
        addMesh(apex.body, createAngularExtrude([[-0.45, 0.76], [0.92, 0.68], [0.46, 1.06], [-0.32, 1.06]], 0.78, 0.02, 0.02), MAT.glass, [0, 0.01, 0.26]);
        addAngularMirrors(apex, apex.body, cobalt, 0.92, 0.72, 0.56);
        [-0.84, 0.84].forEach(x => {
          addMesh(apex.body, new THREE.BoxGeometry(0.32, 0.04, 0.08), MAT.headlight, [x, 0.64, 0.95]);
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x, 0.58, 0.98], [0.20, 0.03, 0.04]);
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x, 0.58, -1.46], [0.20, 0.03, 0.04]);
        });
        const noseGroup = new THREE.Group(); noseGroup.position.set(0, 0.44, 2.05); apex.body.add(noseGroup);
        const cone = new THREE.ConeGeometry(0.34, 0.96, 6); cone.rotateX(Math.PI / 2);
        addMesh(noseGroup, cone, cobalt, [0, 0, 0.42]);
        addMesh(noseGroup, new THREE.CylinderGeometry(0.01, 0.018, 0.42, 6), MAT.chrome, [0, 0, 1.05], [Math.PI / 2, 0, 0]);
        const compFan = new THREE.Group(); compFan.position.set(0, 0.44, 1.98); apex.body.add(compFan);
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          addMesh(compFan, new THREE.BoxGeometry(0.03, 0.24, 0.04), MAT.cyanGlow, [Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0], [0, 0, a]);
        }
        const wingL = new THREE.Group(); wingL.position.set(0.68, 0.52, -0.25); apex.body.add(wingL);
        const wingR = new THREE.Group(); wingR.position.set(-0.68, 0.52, -0.25); apex.body.add(wingR);
        addMesh(wingL, new THREE.BoxGeometry(1.18, 0.045, 0.58), cobalt, [0.54, 0, -0.15]);
        addMesh(wingR, new THREE.BoxGeometry(1.18, 0.045, 0.58), cobalt, [-0.54, 0, -0.15]);
        const tailL = new THREE.Group(); tailL.position.set(0.52, 0.72, -1.72); apex.body.add(tailL);
        const tailR = new THREE.Group(); tailR.position.set(-0.52, 0.72, -1.72); apex.body.add(tailR);
        addMesh(tailL, new THREE.BoxGeometry(0.05, 0.72, 0.88), cobalt, [0, 0.34, 0], [-0.30, 0, 0]);
        addMesh(tailR, new THREE.BoxGeometry(0.05, 0.72, 0.88), cobalt, [0, 0.34, 0], [-0.30, 0, 0]);
        const petals = [];
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          const p = new THREE.Group();
          p.position.set(Math.cos(a) * 0.36, 0.52 + Math.sin(a) * 0.28, -2.18);
          p.rotation.z = a;
          addMesh(p, new THREE.BoxGeometry(0.14, 0.055, 0.42), MAT.gunmetal, [0, 0, -0.18]);
          apex.body.add(p); petals.push(p);
        }
        const jetFlame = createShockDiamondFlame(0x60a5fa, 2.4, 0.25, 6);
        jetFlame.position.set(0, 0.52, -2.35);
        apex.body.add(jetFlame); apex.flames.push(jetFlame);
        const machCone = addMesh(apex.body, new THREE.ConeGeometry(1.48, 1.58, 24, 1, true), new THREE.MeshBasicMaterial({
          color: 0xeef8ff, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
        }), [0, 0.56, -0.45], [-Math.PI / 2, 0, 0], [0.001, 0.001, 0.001], false);
        [
          { pos: [0.98, 0.35, 1.38], front: true, left: true },
          { pos: [-0.98, 0.35, 1.38], front: true, left: false },
          { pos: [1.02, 0.38, -1.26], front: false, left: true },
          { pos: [-1.02, 0.38, -1.26], front: false, left: false }
        ].forEach(ws => {
          const w = createDetailedWheelAssembly({ radius: ws.front ? 0.35 : 0.38, width: 0.28, spokeCount: 8, style: 'turbofan', rimMat: MAT.titanium, caliperColor: 0x1D4ED8, isLeft: ws.left, springColor: 0xF97316 });
          w.assembly.position.set(...ws.pos);
          apex.group.add(w.assembly);
          apex.wheels.push(w); apex.brakeDiscs.push(w.rotorMat);
          if (ws.front) apex.frontSteerPivots.push(w.pivot);
        });
        apex.update = (dt, t, st, m, turnAmt, driftDir) => {
          noseGroup.position.z = 2.05 + m * 0.48;
          compFan.rotation.z += 0.1 + m * 0.6;
          wingL.rotation.y = -0.95 + m * 0.72;
          wingR.rotation.y = 0.95 - m * 0.72;
          tailL.rotation.z = -0.78 + m * 0.52 + driftDir * 0.22;
          tailR.rotation.z = 0.78 - m * 0.52 + driftDir * 0.22;
          petals.forEach(p => { p.rotation.y = m * (0.34 + Math.sin(t * 24) * 0.05); });
          const mc = m > 0.38 ? (m - 0.38) / 0.62 : 0.001;
          machCone.scale.set(mc, mc, mc);
        };
        return apex;
      }

      // --- 04. KAZE SPEC-Z ---
      function buildCar04() {
        const apex = createCarBase();
        const purple = makePaint(0x3B1D6E, 0.78, 0.14, 1.0);
        const coreGeo = createAngularExtrude([
          [-2.10, 0.24], [2.06, 0.22], [2.16, 0.52], [1.84, 0.68], [0.84, 0.78],
          [0.44, 1.18], [-0.55, 1.20], [-1.32, 0.86], [-2.12, 0.74]
        ], 1.56, 0.03, 0.03);
        addMesh(apex.body, coreGeo, purple);
        [-0.92, 0.92].forEach(x => {
          const s = x > 0 ? 1 : -1;
          addMesh(apex.body, new THREE.BoxGeometry(0.24, 0.38, 0.94), purple, [x, 0.44, 1.26]);
          addMesh(apex.body, new THREE.BoxGeometry(0.26, 0.42, 1.02), purple, [x, 0.46, -1.24]);
          for (let k = -2; k <= 2; k++) {
            addMesh(apex.body, new THREE.BoxGeometry(0.02, 0.025, 0.025), MAT.chrome, [x + s * 0.125, 0.60, 1.26 + k * 0.16], [0, 0, 0], [1, 1, 1], false);
            addMesh(apex.body, new THREE.BoxGeometry(0.02, 0.025, 0.025), MAT.chrome, [x + s * 0.135, 0.63, -1.24 + k * 0.18], [0, 0, 0], [1, 1, 1], false);
          }
        });
        addMesh(apex.body, new THREE.BoxGeometry(1.18, 0.28, 0.14), MAT.titanium, [0, 0.36, 2.08]);
        addMesh(apex.body, new THREE.BoxGeometry(1.10, 0.22, 0.16), MAT.grille, [0, 0.36, 2.09]);
        addMesh(apex.body, new THREE.BoxGeometry(0.28, 0.12, 0.08), MAT.gold, [0.46, 0.26, 2.16], [0.22, -0.18, 0]);
        addMesh(apex.body, new THREE.BoxGeometry(2.04, 0.04, 0.32), MAT.carbon, [0, 0.19, 2.10]);
        [-0.48, 0.48].forEach(x => addMesh(apex.body, new THREE.CylinderGeometry(0.012, 0.012, 0.26, 6), MAT.chrome, [x, 0.30, 2.16], [0.25, 0, 0]));
        for (let k = 0; k < 5; k++) addMesh(apex.body, new THREE.BoxGeometry(1.16, 0.03, 0.10), MAT.carbon, [0, 1.14 - k * 0.06, -0.68 - k * 0.14], [0.35, 0, 0]);
        createDetailedCockpit(apex, apex.body, { y: 0.62, z: -0.08, width: 1.22, cageColor: 0x84cc16, harnessColor: 0x84cc16 });
        addMesh(apex.body, createAngularExtrude([[-1.04, 0.84], [0.64, 0.78], [0.38, 1.18], [-0.52, 1.18]], 1.24, 0.02, 0.02), MAT.glass, [0, 0.01, -0.05]);
        addAngularMirrors(apex, apex.body, MAT.carbon, 0.96, 0.84, 0.48);
        [-0.68, 0.68].forEach(x => {
          addMesh(apex.body, new THREE.BoxGeometry(0.36, 0.08, 0.08), MAT.headlight, [x, 0.58, 2.12]);
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x * 1.15, 0.50, 2.14], [0.16, 0.04, 0.05]);
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x * 1.12, 0.60, -2.14], [0.16, 0.04, 0.05]);
        });
        [-0.64, -0.42, 0.42, 0.64].forEach(x => {
          const tl = new THREE.CylinderGeometry(0.072, 0.072, 0.06, 14); tl.rotateX(Math.PI / 2);
          addMesh(apex.body, tl, MAT.taillight, [x, 0.64, -2.12]);
        });
        [-0.58, -0.40].forEach(x => {
          const p = new THREE.CylinderGeometry(0.056, 0.056, 0.48, 12); p.rotateX(Math.PI / 2);
          addMesh(apex.body, p, MAT.titanium, [x, 0.28, -2.22], [0.18, -0.24, 0]);
          const fl = createShockDiamondFlame(0x818cf8, 1.45, 0.11, 3);
          fl.position.set(x - 0.06, 0.30, -2.44);
          apex.body.add(fl); apex.flames.push(fl);
        });
        const hoodPivot = new THREE.Group(); hoodPivot.position.set(0, 0.78, 0.74); apex.body.add(hoodPivot);
        addMesh(hoodPivot, new THREE.BoxGeometry(1.18, 0.06, 1.16), MAT.carbon, [0, 0.02, 0.58]);
        const turboL = addMesh(apex.body, new THREE.TorusGeometry(0.13, 0.045, 8, 14), MAT.orangeGlow, [0.24, 0.72, 1.32], [0, Math.PI / 2, 0]);
        const turboR = addMesh(apex.body, new THREE.TorusGeometry(0.13, 0.045, 8, 14), MAT.orangeGlow, [-0.24, 0.72, 1.32], [0, Math.PI / 2, 0]);
        const gtWing = new THREE.Group(); gtWing.position.set(0, 1.18, -1.96); apex.body.add(gtWing);
        [-0.64, 0.64].forEach(x => addMesh(gtWing, new THREE.BoxGeometry(0.04, 0.54, 0.16), MAT.matteBlack, [x, -0.22, 0]));
        const gtBlade = addMesh(gtWing, new THREE.BoxGeometry(2.16, 0.045, 0.34), MAT.carbon, [0, 0.04, 0]);
        [-1.08, 1.08].forEach(x => addMesh(gtBlade, new THREE.BoxGeometry(0.04, 0.26, 0.44), purple, [x, 0, 0]));
        [
          { pos: [0.96, 0.35, 1.26], front: true, left: true },
          { pos: [-0.96, 0.35, 1.26], front: true, left: false },
          { pos: [0.98, 0.36, -1.24], front: false, left: true },
          { pos: [-0.98, 0.36, -1.24], front: false, left: false }
        ].forEach(ws => {
          const w = createDetailedWheelAssembly({ radius: ws.front ? 0.35 : 0.36, width: 0.30, spokeCount: 6, style: 'yspoke', rimMat: MAT.gold, caliperColor: 0x84cc16, isLeft: ws.left, springColor: 0x84cc16 });
          w.assembly.position.set(...ws.pos);
          apex.group.add(w.assembly);
          apex.wheels.push(w); apex.brakeDiscs.push(w.rotorMat);
          if (ws.front) apex.frontSteerPivots.push(w.pivot);
        });
        apex.update = (dt, t, st, m) => {
          hoodPivot.rotation.x = -m * 0.48;
          turboL.rotation.x += 0.1 + m * 0.6;
          turboR.rotation.x -= 0.1 + m * 0.6;
          gtBlade.rotation.x = m * 0.30;
        };
        return apex;
      }

      // --- 05. FORMULA VOLT GP ---
      function buildCar05() {
        const apex = createCarBase();
        const crimson = makePaint(0xDC2626, 0.56, 0.14, 1.0);
        const monoGeo = createAngularExtrude([
          [-2.08, 0.18], [2.46, 0.16], [2.56, 0.28], [1.45, 0.52], [0.42, 0.64],
          [-0.25, 0.96], [-1.15, 0.92], [-2.08, 0.54]
        ], 0.54, 0.025, 0.025);
        addMesh(apex.body, monoGeo, crimson);
        addMesh(apex.body, new THREE.BoxGeometry(1.76, 0.04, 3.38), MAT.carbon, [0, 0.15, -0.25]);
        createDetailedCockpit(apex, apex.body, { y: 0.42, z: 0.18, width: 0.48, singleSeat: true, cageColor: 0x15171c, harnessColor: 0x38bdf8 });
        addMesh(apex.body, new THREE.BoxGeometry(0.05, 0.05, 0.54), MAT.titanium, [0, 0.72, 0.34], [0.22, 0, 0]);
        [-0.24, 0.24].forEach(x => addMesh(apex.body, new THREE.BoxGeometry(0.045, 0.045, 0.62), MAT.titanium, [x, 0.68, 0.08], [0, x > 0 ? -0.35 : 0.35, 0]));
        addMesh(apex.body, new THREE.BoxGeometry(0.28, 0.04, 0.06), MAT.gold, [0, 1.06, -0.26]);
        addMesh(apex.body, new THREE.BoxGeometry(0.03, 0.36, 1.45), MAT.carbon, [0, 0.92, -1.22]);
        const fwGroup = new THREE.Group(); fwGroup.position.set(0, 0.17, 2.50); apex.body.add(fwGroup);
        addMesh(fwGroup, new THREE.BoxGeometry(2.06, 0.035, 0.44), MAT.carbon);
        const fwFlap = addMesh(fwGroup, new THREE.BoxGeometry(2.04, 0.03, 0.18), crimson, [0, 0.065, -0.14], [0.24, 0, 0]);
        [-1.03, 1.03].forEach(x => {
          addMesh(fwGroup, new THREE.BoxGeometry(0.04, 0.24, 0.48), crimson, [x, 0.10, 0]);
          addTurnSignal(apex, fwGroup, x > 0 ? 'left' : 'right', [x, 0.22, 0.16], [0.06, 0.04, 0.12]);
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x * 0.56, 0.88, -2.06], [0.06, 0.10, 0.05]);
        });
        addMesh(apex.body, new THREE.BoxGeometry(0.08, 0.14, 0.05), MAT.redGlow, [0, 0.34, -2.12]);
        [-0.14, 0.14].forEach(x => {
          const fl = createShockDiamondFlame(0x38bdf8, 1.65, 0.09, 4);
          fl.position.set(x, 0.44, -2.18);
          apex.body.add(fl); apex.flames.push(fl);
        });
        const gillL = new THREE.Group(); gillL.position.set(0.62, 0.40, -0.35); apex.body.add(gillL);
        const gillR = new THREE.Group(); gillR.position.set(-0.62, 0.40, -0.35); apex.body.add(gillR);
        [gillL, gillR].forEach((sp, i) => {
          const s = i === 0 ? 1 : -1;
          addMesh(sp, new THREE.BoxGeometry(0.50, 0.30, 1.70), crimson);
          addMesh(sp, new THREE.BoxGeometry(0.16, 0.20, 1.25), MAT.cyanGlow, [-s * 0.18, 0.02, 0]);
          addMesh(sp, new THREE.BoxGeometry(0.14, 0.12, 0.85), MAT.goldGlow, [-s * 0.20, 0.02, 0]);
        });
        const rwGroup = new THREE.Group(); rwGroup.position.set(0, 0.94, -2.02); apex.body.add(rwGroup);
        [-0.58, 0.58].forEach(x => addMesh(rwGroup, new THREE.BoxGeometry(0.04, 0.62, 0.48), MAT.carbon, [x, -0.18, 0]));
        addMesh(rwGroup, new THREE.BoxGeometry(1.16, 0.04, 0.34), MAT.carbon, [0, -0.06, 0]);
        const drsFlap = addMesh(rwGroup, new THREE.BoxGeometry(1.16, 0.04, 0.22), crimson, [0, 0.08, -0.06], [0.45, 0, 0]);
        [
          { pos: [1.02, 0.36, 1.62], front: true, left: true },
          { pos: [-1.02, 0.36, 1.62], front: true, left: false },
          { pos: [1.05, 0.38, -1.45], front: false, left: true },
          { pos: [-1.05, 0.38, -1.45], front: false, left: false }
        ].forEach(ws => {
          const w = createDetailedWheelAssembly({ radius: ws.front ? 0.36 : 0.38, width: ws.front ? 0.34 : 0.42, style: 'turbofan', rimMat: MAT.matteBlack, caliperColor: 0xd9a848, accentRingColor: 0x38bdf8, isLeft: ws.left, springColor: 0xd9a848 });
          w.assembly.position.set(...ws.pos);
          apex.group.add(w.assembly);
          apex.wheels.push(w); apex.brakeDiscs.push(w.rotorMat);
          if (ws.front) apex.frontSteerPivots.push(w.pivot);
        });
        apex.update = (dt, t, st, m) => {
          fwFlap.rotation.x = 0.24 - m * 0.22;
          drsFlap.rotation.x = 0.45 - m * 0.78;
          gillL.position.x = 0.62 + m * 0.24;
          gillR.position.x = -0.62 - m * 0.24;
        };
        return apex;
      }

      // --- 06. IRONCLAD BRAWLER ---
      function buildCar06() {
        const apex = createCarBase();
        const steel = makePaint(0x3B404A, 0.76, 0.28, 0.45);
        const hazard = makePaint(0xF59E0B, 0.42, 0.28, 0.75);
        const coreGeo = createAngularExtrude([
          [-2.20, 0.26], [2.18, 0.26], [2.26, 0.62], [2.04, 0.80], [0.76, 0.84],
          [0.44, 1.24], [-0.58, 1.24], [-1.58, 0.88], [-2.20, 0.82]
        ], 1.72, 0.025, 0.025);
        addMesh(apex.body, coreGeo, steel);
        addMesh(apex.body, new THREE.BoxGeometry(2.12, 0.16, 0.30), MAT.techArmor, [0, 0.28, 2.28]);
        [-0.78, 0.78].forEach(x => {
          addMesh(apex.body, new THREE.BoxGeometry(0.12, 0.42, 0.14), MAT.gunmetal, [x, 0.48, 2.34], [-0.18, 0, 0]);
          addMesh(apex.body, new THREE.TorusGeometry(0.055, 0.018, 6, 12), hazard, [x * 0.75, 0.26, 2.44]);
        });
        addMesh(apex.body, new THREE.BoxGeometry(1.12, 0.08, 0.12), MAT.orangeGlow, [0, 1.30, 0.18]);
        createDetailedCockpit(apex, apex.body, { y: 0.68, z: -0.18, width: 1.28, cageColor: 0xF59E0B, harnessColor: 0xF97316 });
        addMesh(apex.body, createAngularExtrude([[-1.12, 0.88], [0.48, 0.82], [0.36, 1.22], [-0.54, 1.22]], 1.32, 0.02, 0.02), MAT.glass, [0, 0.01, -0.06]);
        addAngularMirrors(apex, apex.body, steel, 1.02, 0.86, 0.36);
        [-0.76, 0.76].forEach(x => {
          addMesh(apex.body, new THREE.BoxGeometry(0.36, 0.10, 0.08), MAT.headlight, [x, 0.62, 2.26]);
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x, 0.48, 2.28], [0.22, 0.04, 0.05]);
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x, 0.56, -2.24], [0.24, 0.05, 0.05]);
        });
        addMesh(apex.body, new THREE.BoxGeometry(1.84, 0.10, 0.08), MAT.taillight, [0, 0.66, -2.22]);
        [-1.04, 1.04].forEach(x => {
          [-0.22, -0.50].forEach(z => {
            const p = new THREE.CylinderGeometry(0.055, 0.055, 0.24, 10); p.rotateZ(Math.PI / 2);
            addMesh(apex.body, p, MAT.chrome, [x, 0.28, z]);
            const fl = createShockDiamondFlame(0xff5500, 0.90, 0.08, 2);
            fl.position.set(x + (x > 0 ? 0.12 : -0.12), 0.28, z);
            fl.rotation.y = x > 0 ? -Math.PI / 2 : Math.PI / 2;
            apex.body.add(fl); apex.flames.push(fl);
          });
        });
        const blower = new THREE.Group(); blower.position.set(0, 0.96, 1.24); apex.body.add(blower);
        addMesh(blower, new THREE.BoxGeometry(0.58, 0.36, 0.74), MAT.chrome);
        const pulley = addMesh(blower, new THREE.CylinderGeometry(0.11, 0.11, 0.06, 12), MAT.gunmetal, [0, -0.02, 0.40], [Math.PI / 2, 0, 0]);
        const valves = [];
        [-0.18, 0, 0.18].forEach(x => valves.push(addMesh(blower, new THREE.CylinderGeometry(0.075, 0.075, 0.02, 12), MAT.redGlow, [x, 0.12, 0.38], [Math.PI / 2, 0, 0])));
        const podL = new THREE.Group(); podL.position.set(0.92, 0.56, -1.55); apex.body.add(podL);
        const podR = new THREE.Group(); podR.position.set(-0.92, 0.56, -1.55); apex.body.add(podR);
        [podL, podR].forEach(pd => {
          const c = new THREE.CylinderGeometry(0.14, 0.16, 0.72, 10); c.rotateX(Math.PI / 2);
          addMesh(pd, c, MAT.techArmor);
          const fl = createShockDiamondFlame(0xff4500, 1.95, 0.17, 4);
          fl.position.set(0, 0, -0.40);
          pd.add(fl); apex.flames.push(fl);
        });
        const wheelieBar = new THREE.Group(); wheelieBar.position.set(0, 0.28, -2.18); apex.body.add(wheelieBar);
        [-0.38, 0.38].forEach(x => addMesh(wheelieBar, new THREE.BoxGeometry(0.05, 0.05, 0.92), MAT.gunmetal, [x, -0.08, -0.46]));
        addMesh(wheelieBar, new THREE.CylinderGeometry(0.08, 0.08, 0.10, 12), MAT.tire, [0, -0.14, -0.88], [0, 0, Math.PI / 2]);
        [
          { pos: [0.98, 0.36, 1.36], front: true, left: true },
          { pos: [-0.98, 0.36, 1.36], front: true, left: false },
          { pos: [1.02, 0.43, -1.28], front: false, left: true },
          { pos: [-1.02, 0.43, -1.28], front: false, left: false }
        ].forEach(ws => {
          const w = createDetailedWheelAssembly({ radius: ws.front ? 0.36 : 0.43, width: ws.front ? 0.28 : 0.42, spokeCount: 5, style: 'split', rimMat: MAT.chrome, caliperColor: 0xF97316, isLeft: ws.left, springColor: 0xF59E0B });
          w.assembly.position.set(...ws.pos);
          apex.group.add(w.assembly);
          apex.wheels.push(w); apex.brakeDiscs.push(w.rotorMat);
          if (ws.front) apex.frontSteerPivots.push(w.pivot);
        });
        apex.update = (dt, t, st, m) => {
          pulley.rotation.z += 0.15 + m * 0.7;
          valves.forEach(v => { v.rotation.x = Math.PI / 2 + m * 1.35; });
          podL.position.x = 0.92 + m * 0.32;
          podR.position.x = -0.92 - m * 0.32;
          wheelieBar.rotation.x = -0.68 + m * 0.68;
        };
        return apex;
      }

      // --- 07. ZEPHYR H7 ---
      function buildCar07() {
        const apex = createCarBase();
        const ceramic = makePaint(0xF8FAFC, 0.26, 0.10, 1.0);
        const coreGeo = createAngularExtrude([
          [-2.14, 0.30], [2.18, 0.26], [2.34, 0.42], [1.55, 0.62], [0.42, 1.04],
          [-0.45, 1.04], [-1.42, 0.80], [-2.14, 0.58]
        ], 1.44, 0.03, 0.03);
        addMesh(apex.body, coreGeo, ceramic);
        createDetailedCockpit(apex, apex.body, { y: 0.56, z: 0.14, width: 1.02, cageColor: 0x06B6D4, harnessColor: 0x22d3ee });
        addMesh(apex.body, createAngularExtrude([[-0.76, 0.76], [0.94, 0.66], [0.40, 1.05], [-0.42, 1.05]], 1.08, 0.02, 0.02), MAT.glassCyan, [0, 0.01, 0.14]);
        [-0.78, 0.78].forEach(x => {
          addMesh(apex.body, new THREE.BoxGeometry(0.05, 0.05, 2.45), MAT.cyanGlow, [x, 0.46, 0]);
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x * 0.85, 0.40, 2.28], [0.22, 0.03, 0.05]);
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x * 0.85, 0.52, -2.16], [0.22, 0.03, 0.05]);
        });
        const crystalL = new THREE.Group(); crystalL.position.set(0.36, 0.92, -1.15); apex.body.add(crystalL);
        const crystalR = new THREE.Group(); crystalR.position.set(-0.36, 0.92, -1.15); apex.body.add(crystalR);
        addMesh(crystalL, new THREE.BoxGeometry(0.38, 0.06, 0.98), ceramic, [-0.16, 0, 0]);
        addMesh(crystalR, new THREE.BoxGeometry(0.38, 0.06, 0.98), ceramic, [0.16, 0, 0]);
        const gyro1 = addMesh(apex.body, new THREE.TorusGeometry(0.24, 0.024, 8, 20), MAT.cyanGlow, [0, 0.84, -1.15]);
        const gyro2 = addMesh(apex.body, new THREE.TorusGeometry(0.16, 0.024, 8, 20), MAT.headlight, [0, 0.84, -1.15]);
        [-0.44, 0.44].forEach(x => {
          const fl = createShockDiamondFlame(0x22d3ee, 1.85, 0.16, 5);
          fl.position.set(x, 0.48, -2.18);
          apex.body.add(fl); apex.flames.push(fl);
        });
        const floorRing = addMesh(apex.group, new THREE.RingGeometry(1.18, 1.42, 36), new THREE.MeshBasicMaterial({
          color: 0x22d3ee, transparent: true, opacity: 0.0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending
        }), [0, 0.18, 0], [-Math.PI / 2, 0, 0], [1, 1, 1], false);
        const wheelArms = [];
        [
          { pos: [1.02, 0.36, 1.36], front: true, left: true },
          { pos: [-1.02, 0.36, 1.36], front: true, left: false },
          { pos: [1.04, 0.36, -1.30], front: false, left: true },
          { pos: [-1.04, 0.36, -1.30], front: false, left: false }
        ].forEach(ws => {
          const arm = new THREE.Group(); arm.position.set(...ws.pos); apex.body.add(arm);
          const w = createDetailedWheelAssembly({ radius: 0.36, width: 0.26, style: 'turbofan', rimMat: MAT.titanium, caliperColor: 0x06B6D4, accentRingColor: 0x22d3ee, isLeft: ws.left, showSuspension: false });
          arm.add(w.assembly);
          wheelArms.push({ arm, w, baseX: ws.pos[0], left: ws.left });
          apex.wheels.push(w); apex.brakeDiscs.push(w.rotorMat);
          if (ws.front) apex.frontSteerPivots.push(w.pivot);
        });
        apex.update = (dt, t, st, m, turnAmt, driftDir) => {
          apex.body.position.y = m * (0.64 + Math.sin(t * 4.5) * 0.06) + (driftDir !== 0 ? 0.28 : 0);
          wheelArms.forEach(wa => {
            const s = wa.left ? 1 : -1;
            wa.arm.position.x = wa.baseX + s * m * 0.26;
            wa.w.pivot.rotation.z = m * (s * Math.PI / 2);
          });
          crystalL.rotation.z = -m * 0.78;
          crystalR.rotation.z = m * 0.78;
          gyro1.position.y = 0.84 + m * 0.32; gyro1.rotation.x += 0.08 + m * 0.35; gyro1.rotation.y += 0.06 + m * 0.28;
          gyro2.position.y = 0.84 + m * 0.32; gyro2.rotation.y -= 0.1 + m * 0.45;
          floorRing.material.opacity = m * (0.55 + Math.sin(t * 14) * 0.2);
          floorRing.scale.setScalar(0.85 + m * (0.35 + Math.sin(t * 8) * 0.08));
        };
        return apex;
      }

      // --- 08. GRAVEL FANG B ---
      function buildCar08() {
        const apex = createCarBase();
        const white = makePaint(0xF8FAFC, 0.22, 0.16, 0.95);
        const red = makePaint(0xDC2626, 0.45, 0.18, 0.9);
        const blue = makePaint(0x1D4ED8, 0.45, 0.18, 0.9);
        const coreGeo = createAngularExtrude([
          [-2.00, 0.28], [2.00, 0.28], [2.08, 0.56], [1.86, 0.80], [0.84, 0.84],
          [0.46, 1.34], [-1.26, 1.34], [-1.92, 0.88], [-2.06, 0.62]
        ], 1.58, 0.025, 0.025);
        addMesh(apex.body, coreGeo, white);
        addMesh(apex.body, new THREE.BoxGeometry(1.82, 0.08, 3.92), red, [0, 0.48, 0]);
        addMesh(apex.body, new THREE.BoxGeometry(1.84, 0.05, 3.92), blue, [0, 0.41, 0]);
        [-0.96, 0.96].forEach(x => {
          addMesh(apex.body, new THREE.BoxGeometry(0.28, 0.44, 0.96), white, [x, 0.48, 1.18]);
          addMesh(apex.body, new THREE.BoxGeometry(0.28, 0.44, 0.98), white, [x, 0.48, -1.16]);
          addMesh(apex.body, new THREE.BoxGeometry(0.28, 0.24, 0.03), red, [x, 0.22, 0.72]);
          addMesh(apex.body, new THREE.BoxGeometry(0.28, 0.24, 0.03), red, [x, 0.22, -1.66]);
        });
        addMesh(apex.body, new THREE.BoxGeometry(1.36, 0.06, 0.56), MAT.titanium, [0, 0.24, 1.98], [-0.32, 0, 0]);
        [-0.42, 0.42].forEach(x => addMesh(apex.body, new THREE.TorusGeometry(0.05, 0.016, 6, 12), red, [x, 0.34, 2.12]));
        const spotBeams = [];
        [-0.42, -0.14, 0.14, 0.42].forEach(x => {
          addMesh(apex.body, new THREE.BoxGeometry(0.22, 0.20, 0.16), MAT.carbon, [x, 0.84, 1.92]);
          const lens = new THREE.CylinderGeometry(0.085, 0.085, 0.06, 14); lens.rotateX(Math.PI / 2);
          addMesh(apex.body, lens, MAT.headlight, [x, 0.84, 1.99]);
          const beam = addMesh(apex.body, new THREE.ConeGeometry(0.45, 2.8, 12, 1, true), new THREE.MeshBasicMaterial({
            color: 0xfff8dc, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
          }), [x, 0.80, 3.38], [-Math.PI / 2, 0, 0], [1, 1, 1], false);
          spotBeams.push(beam);
        });
        const wing = new THREE.Group(); wing.position.set(0, 1.38, -1.86); apex.body.add(wing);
        [-0.84, 0, 0.84].forEach(x => addMesh(wing, new THREE.BoxGeometry(0.05, 0.46, 0.48), white, [x, 0, 0]));
        addMesh(wing, new THREE.BoxGeometry(1.74, 0.045, 0.42), MAT.carbon, [0, 0.18, 0]);
        addMesh(wing, new THREE.BoxGeometry(1.74, 0.04, 0.32), red, [0, -0.06, 0.04]);
        createDetailedCockpit(apex, apex.body, { y: 0.72, z: -0.14, width: 1.26, cageColor: 0xDC2626, harnessColor: 0x1D4ED8 });
        addMesh(apex.body, createAngularExtrude([[-1.18, 0.88], [0.76, 0.84], [0.42, 1.30], [-1.18, 1.30]], 1.28, 0.02, 0.02), MAT.glass, [0, 0.01, 0]);
        addAngularMirrors(apex, apex.body, red, 0.96, 0.92, 0.52);
        [-0.76, 0.76].forEach(x => {
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x, 0.62, 2.08], [0.18, 0.05, 0.05]);
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x, 0.66, -2.06], [0.18, 0.05, 0.05]);
        });
        addMesh(apex.body, new THREE.BoxGeometry(1.66, 0.10, 0.08), MAT.taillight, [0, 0.74, -2.04]);
        const scoopL = addMesh(apex.body, new THREE.BoxGeometry(0.28, 0.10, 0.42), MAT.carbon, [0.30, 1.36, -0.15]);
        const scoopR = addMesh(apex.body, new THREE.BoxGeometry(0.28, 0.10, 0.42), MAT.carbon, [-0.30, 1.36, -0.15]);
        const rallyFlame = createShockDiamondFlame(0xf97316, 1.55, 0.14, 4);
        rallyFlame.position.set(-0.54, 0.34, -2.14);
        apex.body.add(rallyFlame); apex.flames.push(rallyFlame);
        [
          { pos: [0.98, 0.38, 1.18], front: true, left: true },
          { pos: [-0.98, 0.38, 1.18], front: true, left: false },
          { pos: [0.98, 0.38, -1.16], front: false, left: true },
          { pos: [-0.98, 0.38, -1.16], front: false, left: false }
        ].forEach(ws => {
          const w = createDetailedWheelAssembly({ radius: 0.38, width: 0.30, style: 'turbofan', rimMat: white, caliperColor: 0xDC2626, isLeft: ws.left, springColor: 0xDC2626 });
          w.assembly.position.set(...ws.pos);
          apex.group.add(w.assembly);
          apex.wheels.push(w); apex.brakeDiscs.push(w.rotorMat);
          if (ws.front) apex.frontSteerPivots.push(w.pivot);
        });
        apex.update = (dt, t, st, m, turnAmt, driftDir) => {
          scoopL.rotation.x = -m * 0.42;
          scoopR.rotation.x = -m * 0.42;
          spotBeams.forEach(b => { b.material.opacity = 0.08 + m * 0.22; });
          apex.body.position.y = -m * 0.10 + (driftDir !== 0 ? Math.abs(Math.sin(t * 14)) * 0.09 : 0);
        };
        return apex;
      }

      // --- 09. SOLARIS LUMIÈRE ---
      function buildCar09() {
        const apex = createCarBase();
        const obsidian = makePaint(0x14161D, 0.72, 0.12, 1.0);
        const coreGeo = createAngularExtrude([
          [-2.34, 0.28], [2.34, 0.24], [2.46, 0.44], [1.65, 0.68], [0.42, 1.10],
          [-0.52, 1.12], [-1.52, 0.86], [-2.34, 0.62]
        ], 1.62, 0.03, 0.03);
        addMesh(apex.body, coreGeo, obsidian);
        [-0.86, 0.86].forEach(x => addMesh(apex.body, new THREE.BoxGeometry(0.04, 0.04, 3.85), MAT.roseGold, [x, 0.56, 0]));
        for (let i = -3; i <= 3; i++) addMesh(apex.body, new THREE.BoxGeometry(0.025, 0.24, 0.04), MAT.goldGlow, [i * 0.18, 0.38, 2.40], [0, 0, i % 2 === 0 ? 0.35 : -0.35]);
        createDetailedCockpit(apex, apex.body, { y: 0.60, z: -0.14, width: 1.24, cageColor: 0xe5a98a, harnessColor: 0xd9a848 });
        addMesh(apex.body, createAngularExtrude([[-1.12, 0.82], [0.68, 0.78], [0.36, 1.12], [-0.48, 1.12]], 1.26, 0.02, 0.02), MAT.glass, [0, 0.01, -0.12]);
        addAngularMirrors(apex, apex.body, MAT.roseGold, 0.98, 0.78, 0.42);
        addMesh(apex.body, new THREE.BoxGeometry(1.88, 0.035, 0.06), MAT.headlight, [0, 0.52, 2.42]);
        addMesh(apex.body, new THREE.BoxGeometry(1.82, 0.035, 0.06), MAT.goldGlow, [0, 0.60, -2.36]);
        [-0.78, 0.78].forEach(x => {
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x, 0.44, 2.44], [0.22, 0.03, 0.04]);
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x, 0.52, -2.38], [0.22, 0.03, 0.04]);
        });
        const lotusGroup = new THREE.Group(); lotusGroup.position.set(0, 0.74, -1.78); apex.body.add(lotusGroup);
        const petals = [];
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const pPivot = new THREE.Group(); pPivot.rotation.y = a;
          addMesh(pPivot, new THREE.BoxGeometry(0.24, 0.04, 0.82), MAT.roseGold, [0, 0, 0.38]);
          lotusGroup.add(pPivot); petals.push(pPivot);
        }
        const sunCore = addMesh(lotusGroup, new THREE.OctahedronGeometry(0.24, 1), MAT.goldGlow, [0, 0.05, 0]);
        const ring1 = addMesh(lotusGroup, new THREE.TorusGeometry(0.44, 0.02, 8, 24), MAT.goldGlow, [0, 0.25, 0], [Math.PI / 2, 0, 0]);
        const ring2 = addMesh(lotusGroup, new THREE.TorusGeometry(0.34, 0.018, 8, 24), MAT.roseGold, [0, 0.25, 0], [0, Math.PI / 2, 0]);
        const gtFlame = createShockDiamondFlame(0xfde047, 1.65, 0.16, 4);
        gtFlame.position.set(0, 0.44, -2.42);
        apex.body.add(gtFlame); apex.flames.push(gtFlame);
        [
          { pos: [0.96, 0.37, 1.56], front: true, left: true },
          { pos: [-0.96, 0.37, 1.56], front: true, left: false },
          { pos: [0.96, 0.37, -1.48], front: false, left: true },
          { pos: [-0.96, 0.37, -1.48], front: false, left: false }
        ].forEach(ws => {
          const w = createDetailedWheelAssembly({ radius: 0.37, width: 0.28, spokeCount: 6, style: 'yspoke', rimMat: MAT.roseGold, caliperColor: 0xd9a848, isLeft: ws.left, springColor: 0xe5a98a });
          w.assembly.position.set(...ws.pos);
          apex.group.add(w.assembly);
          apex.wheels.push(w); apex.brakeDiscs.push(w.rotorMat);
          if (ws.front) apex.frontSteerPivots.push(w.pivot);
          else apex.rearSteerPivots.push(w.pivot);
        });
        apex.update = (dt, t, st, m) => {
          petals.forEach(p => { p.rotation.x = -0.15 - m * 0.78; });
          sunCore.position.y = 0.05 + m * 0.60; sunCore.rotation.y += 0.08 + m * 0.28; sunCore.scale.setScalar(0.2 + m * 1.05);
          ring1.position.y = 0.05 + m * 0.60; ring1.rotation.x = Math.PI / 2 + Math.sin(t * 3) * 0.4; ring1.scale.setScalar(0.01 + m * 1.15);
          ring2.position.y = 0.05 + m * 0.60; ring2.rotation.y += 0.12 + m * 0.3; ring2.scale.setScalar(0.01 + m * 1.15);
        };
        return apex;
      }

      // --- 10. TITAN MANTIS 6X ---
      function buildCar10() {
        const apex = createCarBase();
        const titanium = makePaint(0x4E5560, 0.68, 0.32, 0.45);
        const orange = makePaint(0xEA580C, 0.55, 0.22, 0.85);
        const coreGeo = createAngularExtrude([
          [-2.36, 0.34], [2.30, 0.34], [2.42, 0.64], [1.98, 0.84], [0.76, 0.94],
          [0.24, 1.32], [-1.18, 1.24], [-2.36, 0.88]
        ], 1.36, 0.025, 0.025);
        addMesh(apex.body, coreGeo, titanium);
        [-0.72, 0.72].forEach(x => {
          addMesh(apex.body, new THREE.BoxGeometry(0.06, 0.06, 3.85), MAT.gunmetal, [x, 1.22, -0.35]);
          addMesh(apex.body, new THREE.BoxGeometry(0.06, 0.52, 0.06), MAT.gunmetal, [x, 0.98, 0.72], [-0.35, 0, 0]);
          addMesh(apex.body, new THREE.BoxGeometry(0.06, 0.48, 0.06), MAT.gunmetal, [x, 0.98, -2.18], [0.22, 0, 0]);
        });
        addMesh(apex.body, new THREE.BoxGeometry(1.68, 0.18, 0.28), MAT.techArmor, [0, 0.42, 2.42]);
        addMesh(apex.body, new THREE.BoxGeometry(0.96, 0.08, 0.12), MAT.headlight, [0, 1.36, 0.32]);
        createDetailedCockpit(apex, apex.body, { y: 0.68, z: 0.16, width: 0.98, singleSeat: true, cageColor: 0xEA580C, harnessColor: 0xF59E0B });
        addMesh(apex.body, new THREE.BoxGeometry(1.06, 0.42, 1.38), MAT.glass, [0, 1.00, 0.18], [0.10, 0, 0]);
        addAngularMirrors(apex, apex.body, orange, 0.88, 0.98, 0.62);
        [-0.58, 0.58].forEach(x => {
          addMesh(apex.body, new THREE.BoxGeometry(0.28, 0.08, 0.08), MAT.headlight, [x, 0.68, 2.38]);
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x, 0.56, 2.40], [0.20, 0.05, 0.05]);
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x, 0.62, -2.40], [0.20, 0.05, 0.05]);
        });
        const hatchL = new THREE.Group(); hatchL.position.set(0.56, 1.08, -1.28); apex.body.add(hatchL);
        const hatchR = new THREE.Group(); hatchR.position.set(-0.56, 1.08, -1.28); apex.body.add(hatchR);
        addMesh(hatchL, new THREE.BoxGeometry(0.56, 0.10, 1.56), MAT.techArmor, [-0.22, 0, 0]);
        addMesh(hatchR, new THREE.BoxGeometry(0.56, 0.10, 1.56), MAT.techArmor, [0.22, 0, 0]);
        const rocketGroup = new THREE.Group(); rocketGroup.position.set(0, 0.98, -1.96); apex.body.add(rocketGroup);
        [-0.44, 0.44].forEach(x => {
          const pod = new THREE.CylinderGeometry(0.18, 0.22, 0.88, 12); pod.rotateX(Math.PI / 2);
          addMesh(rocketGroup, pod, MAT.gunmetal, [x, 0, 0]);
          const fl = createShockDiamondFlame(0xf59e0b, 2.15, 0.20, 5);
          fl.position.set(x, 0, -0.48);
          rocketGroup.add(fl); apex.flames.push(fl);
        });
        [
          { pos: [0.98, 0.38, 1.66], r: 0.38, w: 0.32, left: true, role: 'front' },
          { pos: [-0.98, 0.38, 1.66], r: 0.38, w: 0.32, left: false, role: 'front' },
          { pos: [1.02, 0.42, -0.18], r: 0.42, w: 0.36, left: true, role: 'mid' },
          { pos: [-1.02, 0.42, -0.18], r: 0.42, w: 0.36, left: false, role: 'mid' },
          { pos: [1.06, 0.46, -1.64], r: 0.46, w: 0.42, left: true, role: 'rear' },
          { pos: [-1.06, 0.46, -1.64], r: 0.46, w: 0.42, left: false, role: 'rear' }
        ].forEach(ws => {
          const w = createDetailedWheelAssembly({ radius: ws.r, width: ws.w, spokeCount: 6, style: 'split', rimMat: MAT.gunmetal, caliperColor: 0xEA580C, isLeft: ws.left, springColor: 0xEA580C });
          w.assembly.position.set(...ws.pos);
          apex.group.add(w.assembly);
          apex.wheels.push(w); apex.brakeDiscs.push(w.rotorMat);
          if (ws.role === 'front') apex.frontSteerPivots.push(w.pivot);
          if (ws.role === 'rear') apex.rearSteerPivots.push(w.pivot);
        });
        apex.update = (dt, t, st, m) => {
          hatchL.rotation.z = -m * 0.92;
          hatchR.rotation.z = m * 0.92;
          rocketGroup.position.z = -1.96 - m * 0.46;
          rocketGroup.position.y = 0.98 + m * 0.16;
          apex.body.position.y = -m * 0.09;
        };
        return apex;
      }

      const carSystemHD = window.ApexCarsHD.createCarSystem({
        MAT, APEX_TEX, APEX_PBR, createCarBase, makePaint, addTurnSignal, createShockDiamondFlame
      });
      const APEX_CAR_BUILDERS = carSystemHD.builders;

      // Container attached to physics transform
      const carGroup = new THREE.Group();
      const carBodyPivot = new THREE.Group();
      carGroup.add(carBodyPivot);

      const carModelRoot = new THREE.Group();
      carModelRoot.scale.setScalar(APEX_CAR_SCALE);
      carBodyPivot.add(carModelRoot);

      // Active Night Headlights SpotLight + Dynamic Rear Brake/Nitro Underglow PointLight
      const headSpot = new THREE.SpotLight(0xF6F9FF, 4.4, 155, Math.PI / 3.8, 0.58, 1.02);
      headSpot.position.set(0, 1.25, 2.9);
      const headTarget = new THREE.Object3D();
      headTarget.position.set(0, 0.0, 34);
      const rearGlowLight = new THREE.PointLight(0xff1828, 1.4, 18, 1.6);
      rearGlowLight.position.set(0, 0.82, -3.65);
      carBodyPivot.add(headSpot, headTarget, rearGlowLight);
      headSpot.target = headTarget;

      let selectedCarIdx = 0;
      let currentApexCar = null;
      let apexRawMorph = 0;
      const apexCarCache = [];

      function applyCarAudioProfile() {
        if (!audio.ready) return;
        const meta = APEX_CAR_META[selectedCarIdx];
        audio.engOsc1.type = meta.audio.type;
        audio.engOsc2.type = meta.audio.type === 'sine' ? 'triangle' : 'sawtooth';
      }

      function selectCar(idx, announce = true) {
        selectedCarIdx = ((idx % APEX_CAR_BUILDERS.length) + APEX_CAR_BUILDERS.length) % APEX_CAR_BUILDERS.length;
        if (currentApexCar) {
          carModelRoot.remove(currentApexCar.group);
        }
        if (!apexCarCache[selectedCarIdx]) {
          apexCarCache[selectedCarIdx] = APEX_CAR_BUILDERS[selectedCarIdx]();
        }
        currentApexCar = apexCarCache[selectedCarIdx];
        carModelRoot.add(currentApexCar.group);
        apexRawMorph = 0;
        currentApexCar.body.position.set(0, 0, 0);
        currentApexCar.body.rotation.set(0, 0, 0);
        currentApexCar.flames.forEach(fl => fl.scale.set(0.001, 0.001, 0.001));

        applyCarAudioProfile();

        if (announce) {
          const m = APEX_CAR_META[selectedCarIdx];
          showToast(`${m.num} ${m.name} 선택!`);
          if (state.mode === 'drive') showBanner(`${m.num} · ${m.name}`);
        }
      }

      carGroup.visible = false;
      scene.add(carGroup);

      /* =========================================================
         5. WORLD SCENERY (MOUNTAINS, LAKE, FIREFLIES, PIT GARAGE)
         ========================================================= */
      let worldHD = null;
      let landmarksHD = null;
      let arenaSystem = null;
      let weaponsHD = null;
      let combatDirector = null;
      let fpsSystem = null;
      let fireflyPoints = null;

      function buildWorldScenery() {
        clearGroup(sceneryGroup);
        fireflyPoints = null;
        if (worldHD) {
          fireflyPoints = worldHD.buildScenery({
            sceneryGroup,
            samples: state.samples,
            trackWidth: state.track.width,
            startU: state.track.startU,
            themeType: 'city',
            isDark: state.dark,
            isPointNearAnyRoad,
            getSampleAtU,
            groundMesh
          });
        }
        if (landmarksHD) {
          landmarksHD.buildLandmarks({
            sceneryGroup,
            trackWidth: state.track.width,
            getSampleAtU,
            isPointNearAnyRoad
          });
        }
      }

      /* =========================================================
         6. TRACK GEOMETRY (SEALED GUARDRAILS)
         ========================================================= */
      let trackSurfaceMesh = null;

      const SHARED_MAT_SET = new Set();
      function registerSharedMats(obj) {
        Object.values(obj).forEach(v => {
          if (!v) return;
          if (Array.isArray(v)) v.forEach(m => { if (m && m.isMaterial) SHARED_MAT_SET.add(m); });
          else if (v.isMaterial) SHARED_MAT_SET.add(v);
        });
      }
      worldHD = window.ApexWorldHD.createWorldSystem({
        isMobileDevice,
        registerSharedMats,
        APEX_PBR
      });
      landmarksHD = window.ApexLandmarksHD.createLandmarkSystem({
        isMobileDevice,
        registerSharedMats,
        buildingMats: worldHD.MATS.buildings
      });
      const urbanArena = window.ApexArena.createArenaSystem();
      const sector8Arena = window.ApexSector8 ? window.ApexSector8.createSector8System() : null;
      // 걸어서 싸우는 스테이지: 맵을 세울 때 건물(dungeon-map.js)과 야외 길(trail-map.js) 가운데 하나를 고른다
      const dungeonArena = window.ApexDungeon ? window.ApexDungeon.createDungeonSystem() : null, trailArena = window.ApexTrail.createTrailSystem(); let footArena = dungeonArena;
      const stageArena = dungeonArena && new Proxy({}, { get(_, prop) { if (prop === 'buildArena') return o => { footArena = o.layout && o.layout.kind === 'trail' ? trailArena : dungeonArena; return footArena.buildArena(o); }; return footArena[prop]; } });
      const tintTrail = zoom => { if (activeArenaImpl === stageArena && stageArena.isTrail) stageArena.tint({ fog: scene.fog, back: scene.background, hemi: hemiLight, sun: dirLight, post: postFX, zoom }, window.ApexStages.current().look); };
      const rideArena = window.ApexRideMap.createRideMap(); // 지프 스테이지(type: 'ride')
      const raceArena = window.ApexRaceTrack.createRaceTrack(); // 레이싱 스테이지(type: 'race')
      const vehicleArenas = { ride: rideArena, race: raceArena }, isVehicleArena = a => a === rideArena || a === raceArena;
      const arenaOf = kind => (kind === 'stage' && vehicleArenas[window.ApexStages.current().type]) || (kind === 'stage' && stageArena) || (kind === 'sector8' && sector8Arena) || urbanArena;
      let activeArenaImpl = arenaOf('stage'); // 기본 모드는 스테이지
      arenaSystem = new Proxy({}, {
        get(_, prop) {
          const val = activeArenaImpl[prop];
          return typeof val === 'function' ? val.bind(activeArenaImpl) : val;
        }
      });
      const physicsWorld = window.ApexPhysics ? window.ApexPhysics.createPhysicsWorld({
        scene,
        arenaSystem,
        onImpactSound: (mat, intensity) => {
          if (fpsSystem && fpsSystem.playPropImpact) fpsSystem.playPropImpact(mat, intensity);
        },
        onPropBreak: (body, hitPos, hitDir) => {
          if (fpsSystem && fpsSystem.handlePropBreak) fpsSystem.handlePropBreak(body, hitPos, hitDir);
        }
      }) : null;
      weaponsHD = window.ApexWeaponsHD.createWeaponSystem();
      fpsSystem = window.ApexFPS.createFPSSystem({
        scene,
        camera,
        weaponsHD,
        arenaSystem,
        physicsWorld,
        getEnemyQuality: () => (isMobileDevice ? 'mobile' : gfxQuality),
        getCarObject: () => carGroup,
        getWorldRaycastTargets: () => arenaSystem.getRaycastMeshes(),
        getAudioCtx: () => { initAudio(); return audio.ctx; },
        isSoundOn: () => state.soundOn,
        getPoints: () => player.points,
        onSpendPoints: (cost) => {
          if (player.points < cost) return false;
          player.points -= cost;
          syncEconomyUI();
          saveProfile();
          return true;
        },
        onAwardPoints: (pts) => {
          player.points += pts;
          syncEconomyUI();
        },
        onPlayerFired: (origin, dir, sfxType) => {
          const now = performance.now();
          if (mp.inRace && mp.roomCode && (now - (mp.lastShotSent || 0)) >= 95) {
            mp.lastShotSent = now;
            broadcastRoom('mp_fps_shot', {
              nick: player.nickname,
              origin: { x: origin.x, y: origin.y, z: origin.z },
              dir: { x: dir.x, y: dir.y, z: dir.z },
              sfxType
            });
          }
        },
        onHitRival: (dmg, isHead) => {
          if (mp.inRace && mp.roomCode && mp.fpsMode !== 'pve') {
            mp.myDmgDealt = (mp.myDmgDealt || 0) + dmg;
            const hitId = `${mp.clientId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
            broadcastRoom('mp_fps_hit', { cid: mp.clientId, nick: player.nickname, hitId, dmg, isHead, dmgDealt: mp.myDmgDealt, round: mp.round || 1 });
          }
        },
        onPlayerDeath: () => {
          if (mp.inRace && mp.roomCode) {
            if (mp.fpsMode === 'duel') {
              broadcastRoom('mp_fps_dead', { nick: player.nickname });
              advanceMpRound(false);
            } else {
              // In PvE Kill Competition, respawn smoothly with brief penalty!
              fpsSystem.fps.hp = fpsSystem.fps.maxHp;
              fpsSystem.fps.armor = fpsSystem.fps.maxArmor;
              fpsSystem.fps.pos.set(mp.isHost ? -18 : 18, 1.72, 18);
              fpsSystem.updateFPSHud();
            }
          }
        },
        showToast
      });
      combatDirector = window.ApexDirector.createCombatDirector({
        scene,
        arenaSystem,
        getArenaSystem: () => arenaSystem,
        getAudioCtx: () => { initAudio(); return audio.ctx; },
        isSoundOn: () => state.soundOn,
        music: (lvl, fever) => { // 스테이지 1은 요새, 2는 추격, 보스가 있으면 보스전 음악
          const sfx = fpsSystem && fpsSystem.sfx; if (!sfx || !sfx.bed) return false; const run = fpsSystem.stage, boss = ride && ride.active ? lvl >= 5 : run.active ? run.bossAlive() : lvl >= 5;
          if (!(ride && ride.active)) sfx.bed('air', arenaSystem && arenaSystem.isTrail ? 'wind' : 'room', { gain: 0.5 }); return sfx.bed('music', boss ? 'boss' : ride && ride.active ? 'ride' : 'fort', { gain: boss ? 0.30 : 0.24, rate: (fever ? 1.04 : 1) * ((arenaSystem && arenaSystem.isStage && (window.ApexStages.current().look || {}).music) || 1), ease: 0.4 });
        },
        onExplosion: (pos, radius, chain) => fpsSystem.spawnVolumetricExplosion(pos, radius, chain),
        onDamagePlayer: (dmg, tSec) => fpsSystem.damagePlayer(dmg, tSec),
        onAwardPoints: (pts) => { player.points += pts; syncEconomyUI(); },
        onBossReinforce: (cnt) => { if (fpsSystem && fpsSystem.spawnBossReinforcements) fpsSystem.spawnBossReinforcements(cnt); },
        onBossArrival: () => { if (fpsSystem && fpsSystem.triggerBossArrivalFX) fpsSystem.triggerBossArrivalFX(); },
        onMatchEndCinematic: (outcome) => { if (fpsSystem && fpsSystem.triggerEndCinematic) fpsSystem.triggerEndCinematic(outcome); },
        getMatchMetrics: () => ({
          ...(fpsSystem && fpsSystem.getMatchMetrics ? fpsSystem.getMatchMetrics() : {}),
          isMp: !!mp.inRace || !!mp.wasMpMatch,
          mpMode: mp.fpsMode || 'duel',
          mpMyWins: mp.myWins || 0,
          mpRivalWins: mp.rivalWins || 0
        }),
        showToast
      });
      fpsSystem.setDirector(combatDirector);
      const rideRun = window.ApexRideRun.createRideRun({
        scene, camera, container: document.getElementById('canvas-container'), map: rideArena, fps: fpsSystem.fps,
        makeRig: fpsSystem.makeRigOf, hasRig: fpsSystem.hasRigOf, heroId: () => fpsSystem.heroes.hero.id, pixelRatio: () => renderer.getPixelRatio(),
        sound: { sfx: fpsSystem.sfx, fx: fpsSystem.playFxSound, at: fpsSystem.heardAt, audio: () => { initAudio(); return audio.ctx; }, on: () => state.soundOn },
        award: pts => { player.points += pts; syncEconomyUI(); saveProfile(); },
        onEnd: r => { combatDirector.director.matchState = r.win ? 'victory' : 'wasted'; setTimeout(() => { if (rideRun.active && rideRun.S.result) combatDirector.showReport(r); }, 500); }
      });
      const raceRun = window.ApexRaceRun.createRaceRun({ scene, camera, map: raceArena, award: pts => { player.points += pts; syncEconomyUI(); saveProfile(); }, onEnd: r => { combatDirector.director.matchState = r.win ? 'victory' : 'wasted'; combatDirector.showReport(r); }, sound: { sfx: fpsSystem.sfx, fx: fpsSystem.playFxSound, audio: () => { initAudio(); return audio.ctx; }, on: () => state.soundOn } });
      let ride = rideRun; // 지금 맡은 차량 스테이지. 지프와 레이싱이 같은 규격이라 아래에서는 구분하지 않는다
      window.ApexRideRun.current = rideRun; window.ApexRaceRun.current = raceRun; // 콘솔과 자동 점검에서 상태를 볼 때 쓴다
      registerSharedMats({ extra: carSystemHD.sharedExtraMats });
      // 이야기(story.js): 컷신은 같은 렌더러로 그리고, 끝나면 화면 효과 값을 되돌린다
      window.ApexStory.setup({
        heroId: () => fpsSystem.heroes.hero.id, enabled: () => state.mapKind === 'stage' && !mp.inRace, gunMesh: () => weaponsHD.createPickupMesh(2),
        sound: (name, dist = 0) => { initAudio(); fpsSystem.playFxSound(name, dist); },
        music: () => { initAudio(); fpsSystem.sfx.bed('music', 'story', { gain: 0.5, ease: 0.5 }); },
        blip: (hz, len = 0.055, vol = 0.035) => { if (!state.soundOn || !audio.ctx || fpsSystem.sfx.sample('blip', { gain: vol * 12, rate: hz / 300, spread: 0.09 })) return; const c = audio.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(hz * (0.93 + Math.random() * 0.14), t); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + len + 0.02); },
        draw: (sc, cam) => { renderer.shadowMap.needsUpdate = true; postFX.render(sc, cam); },
        save: () => { const keys = ['garageMode', 'duskFactor', 'exposure', 'adsZoom', 'speedFactor', 'boostFactor', 'impact', 'killPulse'], old = keys.map(k => postFX[k]); keys.forEach(k => { postFX[k] = k === 'exposure' ? 1 : 0; }); return () => { keys.forEach((k, i) => { postFX[k] = old[i]; }); renderer.shadowMap.needsUpdate = true; }; },
        resume: () => { prevTime = performance.now(); }
      });

      function disposeObjectTree(root) {
        root.traverse(obj => {
          if (obj.geometry && !(obj.userData && obj.userData.sharedGeo)) {
            obj.geometry.dispose();
          }
          if (obj.material) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach(mat => {
              if (mat && !SHARED_MAT_SET.has(mat)) {
                mat.dispose();
              }
            });
          }
        });
      }

      function clearGroup(grp) {
        while (grp.children.length > 0) {
          const ch = grp.children[0];
          grp.remove(ch);
          disposeObjectTree(ch);
        }
      }

      function freezeStaticGroup(grp, skipObj = null) {
        grp.traverse(obj => {
          if (obj === grp || obj === skipObj || (obj.userData && obj.userData.dynamic)) return;
          obj.updateMatrix();
          obj.matrixAutoUpdate = false;
        });
      }

      function uDistCircular(u1, u2) {
        let d = Math.abs(u1 - u2);
        return d > 0.5 ? 1 - d : d;
      }

      function rebuildTrack() {
        clearGroup(trackGroup);
        clearGroup(padGroup);

        const pts = state.track.points.map(p => new THREE.Vector3(p.x, p.y, p.z));
        if (pts.length < 3) return;

        const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
        state.curve = curve;
        state.totalLength = curve.getLength();

        const samples = [];
        const upWorld = new THREE.Vector3(0, 1, 0);
        for (let i = 0; i < SAMPLE_COUNT; i++) {
          const u = i / SAMPLE_COUNT;
          const pos = curve.getPointAt(u);
          const tan = curve.getTangentAt(u).normalize();
          const right = new THREE.Vector3().crossVectors(tan, upWorld);
          if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
          right.normalize();
          const normal = new THREE.Vector3().crossVectors(right, tan).normalize();
          samples.push({ u, pos, tan, right, normal });
        }
        state.samples = samples;

        const halfW = state.track.width * 0.5;

        // 1) Photorealistic Wet Asphalt Surface, 3D Curbs, W-Beam Guardrails, Viaduct Piers, F1 Gantry & Pads
        trackSurfaceMesh = worldHD.buildTrackVisuals({
          samples,
          halfW,
          trackWidth: state.track.width,
          startU: state.track.startU,
          trackGroup,
          padGroup,
          checkerTex,
          jumpPadTex,
          boostPadTex,
          pads: state.track.pads,
          getSampleAtU,
          themeType: state.track.themeType
        });

        // 1B) Diverse 3D Track Obstacles (Shared Geometries & Materials, Zero Fall-Off!)
        rebuildObstacles(samples, halfW);
      }

      function getSampleAtU(u) {
        const f = (((u % 1) + 1) % 1) * SAMPLE_COUNT;
        const i0 = Math.floor(f) % SAMPLE_COUNT;
        const i1 = (i0 + 1) % SAMPLE_COUNT;
        const t = f - Math.floor(f);
        const a = state.samples[i0];
        const b = state.samples[i1];
        const pos = new THREE.Vector3().lerpVectors(a.pos, b.pos, t);
        const tan = new THREE.Vector3().lerpVectors(a.tan, b.tan, t).normalize();
        const right = new THREE.Vector3().lerpVectors(a.right, b.right, t).normalize();
        return { pos, tan, right, u };
      }

      /* =========================================================
         7. THEME-APPROPRIATE PHOTOREALISTIC DECORATIONS (WORLD-HD)
         ========================================================= */
      function rebuildDecos() {
        clearGroup(decoGroup);
        worldHD.buildDecos({
          decoGroup,
          decos: state.track.decos,
          themeType: state.track.themeType
        });
      }

      function isPointNearAnyRoad(x, z, margin) {
        const minDist = state.track.width * 0.5 + margin;
        const minDistSq = minDist * minDist;
        for (let i = 0; i < state.samples.length; i += 2) {
          const p = state.samples[i].pos;
          const dx = p.x - x, dz = p.z - z;
          if (dx * dx + dz * dz < minDistSq) return true;
        }
        return false;
      }

      function generateAutoDecos() {
        const decos = [];
        const halfW = state.track.width * 0.5;
        const rng = window.ApexFX.mulberry32(9042026);

        for (let i = 0; i < state.samples.length; i += 4) {
          const s = state.samples[i];
          const yaw = Math.atan2(s.tan.x, s.tan.z);
          const isGroundLevel = s.pos.y < 10.2;

          // 1) Warm Modern Streetlamps along ground-level urban avenues
          if (i % 20 === 0 && s.pos.y < 14.0) {
            const side = (i % 40 === 0) ? 1 : -1;
            const lp = s.pos.clone().addScaledVector(s.right, (halfW + 4.8) * side);
            if (!isPointNearAnyRoad(lp.x, lp.z, 2.8)) {
              decos.push({ type: 'lamp', x: lp.x, y: s.pos.y, z: lp.z, rot: yaw + (side > 0 ? -Math.PI / 2 : Math.PI / 2), scale: 1 });
            }
          }

          // 2) Parked Roadside Sedan Cars lining the outer sidewalk/curb (real GTA street feel!)
          if (isGroundLevel && i % 16 === 4 && rng() < 0.72) {
            const side = (i % 32 === 4) ? 1 : -1;
            const cp = s.pos.clone().addScaledVector(s.right, (halfW + 3.8) * side);
            if (!isPointNearAnyRoad(cp.x, cp.z, 2.2)) {
              decos.push({
                type: 'parkedCar',
                x: Math.round(cp.x * 10) / 10,
                y: s.pos.y + 0.24,
                z: Math.round(cp.z * 10) / 10,
                rot: yaw + (side < 0 ? Math.PI : 0) + (rng() - 0.5) * 0.05,
                scale: 1.18 + rng() * 0.14
              });
            }
          }

          // 3) Sidewalk Street Furniture (Red Fire Hydrants & Wooden Benches)
          if (isGroundLevel && i % 24 === 8) {
            const side = (i % 48 === 8) ? -1 : 1;
            const sp = s.pos.clone().addScaledVector(s.right, (halfW + 5.8) * side);
            if (!isPointNearAnyRoad(sp.x, sp.z, 3.0)) {
              decos.push({
                type: 'streetProp',
                x: Math.round(sp.x * 10) / 10,
                y: s.pos.y + 0.24,
                z: Math.round(sp.z * 10) / 10,
                rot: yaw + (side > 0 ? -Math.PI / 2 : Math.PI / 2),
                scale: 1
              });
            }
          }

          // 4) Mix of Miami Palm Trees (east/coast) and Broadleaf Urban Shade Trees along avenues
          if (isGroundLevel && i % 12 === 0) {
            const pSide = (i % 24 === 0) ? -1 : 1;
            const treePos = s.pos.clone().addScaledVector(s.right, (halfW + 9.4) * pSide);
            if (!isPointNearAnyRoad(treePos.x, treePos.z, 6.2)) {
              const coastalBias = treePos.x > 120 ? 0.78 : 0.48;
              decos.push({
                type: rng() < coastalBias ? 'palm' : 'tree',
                x: Math.round(treePos.x * 10) / 10,
                y: Math.max(0, s.pos.y - 0.1),
                z: Math.round(treePos.z * 10) / 10,
                rot: yaw + (pSide > 0 ? Math.PI * 0.65 : -Math.PI * 0.65) + (rng() - 0.5) * 0.6,
                scale: 0.90 + rng() * 0.42
              });
            }
          }

          // 5) Tasteful Grandstands & Commercial Billboards spaced sparingly
          if (i % 68 === 0 && s.pos.y < 14.0) {
            const side = (i % 136 === 0) ? 1 : -1;
            const gp = s.pos.clone().addScaledVector(s.right, (halfW + 22) * side);
            if (!isPointNearAnyRoad(gp.x, gp.z, 14.5)) {
              decos.push({
                type: i % 136 === 0 ? 'stand' : 'billboard',
                x: gp.x, z: gp.z,
                rot: yaw + (side > 0 ? -Math.PI / 2 : Math.PI / 2),
                scale: 1
              });
            }
          }

          // 6) Layered 10-Archetype City Architecture (Near-Block Mid-Rise + Deep Downtown Skyline)
          if (i % 12 === 0) {
            [-1, 1].forEach(side => {
              // Mid-distance street-block buildings framing the 50 unique landmarks
              const distMid = halfW + 56 + rng() * 44;
              const pMid = s.pos.clone().addScaledVector(s.right, distMid * side);
              if (!isPointNearAnyRoad(pMid.x, pMid.z, 26)) {
                decos.push({
                  type: rng() < 0.84 ? 'building' : (rng() < 0.5 ? 'palm' : 'tree'),
                  x: Math.round(pMid.x * 10) / 10,
                  z: Math.round(pMid.z * 10) / 10,
                  rot: yaw + (side > 0 ? -Math.PI / 2 : Math.PI / 2) + (rng() < 0.25 ? Math.PI : 0),
                  scale: 0.88 + rng() * 0.44
                });
              }

              // Deep urban skyline layer behind city blocks
              if (i % 24 === 0) {
                const distFar = halfW + 106 + rng() * 88;
                const pFar = s.pos.clone().addScaledVector(s.right, distFar * side);
                if (!isPointNearAnyRoad(pFar.x, pFar.z, 28)) {
                  decos.push({
                    type: 'building',
                    x: Math.round(pFar.x * 10) / 10,
                    z: Math.round(pFar.z * 10) / 10,
                    rot: yaw + (rng() > 0.5 ? 0 : Math.PI / 2),
                    scale: 1.02 + rng() * 0.56
                  });
                }
              }
            });
          }
        }

        state.track.decos = decos;
        rebuildDecos();
      }

      /* =========================================================
         8. CONTINUOUS TRACK SURFACE PROJECTION
         ========================================================= */
      const _trackInfoPool = [
        { idx: 0, u: 0, roadX: 0, roadY: 0, roadZ: 0, tan: new THREE.Vector3(), right: new THREE.Vector3(), lateral: 0, absLat: 0, distSq: 0 },
        { idx: 0, u: 0, roadX: 0, roadY: 0, roadZ: 0, tan: new THREE.Vector3(), right: new THREE.Vector3(), lateral: 0, absLat: 0, distSq: 0 }
      ];
      let _trackInfoToggle = 0;

      function getContinuousTrackInfo(x, z, hintIdx = -1) {
        const N = state.samples.length;
        if (N < 3) return null;

        let bestDistSq = Infinity;
        let bestI = 0;
        let bestT = 0;

        function testSegment(i) {
          const a = state.samples[i].pos;
          const b = state.samples[(i + 1) % N].pos;
          const abx = b.x - a.x;
          const abz = b.z - a.z;
          const lenSq = abx * abx + abz * abz;
          let t = 0;
          if (lenSq > 1e-6) {
            t = ((x - a.x) * abx + (z - a.z) * abz) / lenSq;
            if (t < 0) t = 0;
            else if (t > 1) t = 1;
          }
          const px = a.x + abx * t;
          const pz = a.z + abz * t;
          const dx = x - px;
          const dz = z - pz;
          const dSq = dx * dx + dz * dz;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestI = i;
            bestT = t;
          }
        }

        if (hintIdx >= 0 && hintIdx < N) {
          for (let off = -16; off <= 16; off++) testSegment((hintIdx + off + N) % N);
        }
        if (bestDistSq > 1600 || hintIdx < 0) {
          for (let i = 0; i < N; i++) testSegment(i);
        }

        const sA = state.samples[bestI];
        const sB = state.samples[(bestI + 1) % N];
        const roadX = sA.pos.x + (sB.pos.x - sA.pos.x) * bestT;
        const roadY = sA.pos.y + (sB.pos.y - sA.pos.y) * bestT;
        const roadZ = sA.pos.z + (sB.pos.z - sA.pos.z) * bestT;
        const out = _trackInfoPool[_trackInfoToggle];
        _trackInfoToggle ^= 1;
        out.tan.lerpVectors(sA.tan, sB.tan, bestT).normalize();
        out.right.lerpVectors(sA.right, sB.right, bestT).normalize();
        const lateral = (x - roadX) * out.right.x + (z - roadZ) * out.right.z;
        out.idx = bestI;
        out.u = ((bestI + bestT) / N) % 1;
        out.roadX = roadX;
        out.roadY = roadY;
        out.roadZ = roadZ;
        out.lateral = lateral;
        out.absLat = Math.abs(lateral);
        out.distSq = bestDistSq;
        return out;
      }

      /* =========================================================
         9. WEB AUDIO API PROCEDURAL SOUND ENGINE
         ========================================================= */
      const audio = {
        ctx: null, master: null, engOsc1: null, engOsc2: null,
        engGain: null, skidGain: null, boostGain: null, ready: false
      };

      function initAudio() {
        if (audio.ready) {
          if (audio.ctx.state === 'suspended') audio.ctx.resume();
          return;
        }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        audio.ctx = new AC();
        audio.master = audio.ctx.createGain();
        audio.master.gain.value = state.soundOn ? 0.35 : 0;
        audio.master.connect(audio.ctx.destination);

        const engFilter = audio.ctx.createBiquadFilter();
        engFilter.type = 'lowpass';
        engFilter.frequency.value = 340;
        audio.engGain = audio.ctx.createGain();
        audio.engGain.gain.value = 0;

        audio.engOsc1 = audio.ctx.createOscillator();
        audio.engOsc1.type = 'sawtooth';
        audio.engOsc1.frequency.value = 55;
        audio.engOsc2 = audio.ctx.createOscillator();
        audio.engOsc2.type = 'triangle';
        audio.engOsc2.frequency.value = 110;

        audio.engOsc1.connect(engFilter);
        audio.engOsc2.connect(engFilter);
        engFilter.connect(audio.engGain);
        audio.engGain.connect(audio.master);
        audio.engOsc1.start();
        audio.engOsc2.start();

        const buf = audio.ctx.createBuffer(1, audio.ctx.sampleRate * 2, audio.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

        const skidSrc = audio.ctx.createBufferSource();
        skidSrc.buffer = buf; skidSrc.loop = true;
        const skidFilter = audio.ctx.createBiquadFilter();
        skidFilter.type = 'bandpass'; skidFilter.frequency.value = 1350; skidFilter.Q.value = 5.5;
        audio.skidGain = audio.ctx.createGain(); audio.skidGain.gain.value = 0;
        skidSrc.connect(skidFilter); skidFilter.connect(audio.skidGain); audio.skidGain.connect(audio.master);
        skidSrc.start();

        const boostSrc = audio.ctx.createBufferSource();
        boostSrc.buffer = buf; boostSrc.loop = true;
        const boostFilter = audio.ctx.createBiquadFilter();
        boostFilter.type = 'bandpass'; boostFilter.frequency.value = 420; boostFilter.Q.value = 1.2;
        audio.boostGain = audio.ctx.createGain(); audio.boostGain.gain.value = 0;
        boostSrc.connect(boostFilter); boostFilter.connect(audio.boostGain); audio.boostGain.connect(audio.master);
        boostSrc.start();

        audio.ready = true;
      }

      function playSFX(type) {
        if (!state.soundOn) return;
        initAudio();
        if (!audio.ready) return;
        const now = audio.ctx.currentTime;
        const osc = audio.ctx.createOscillator();
        const g = audio.ctx.createGain();
        osc.connect(g);
        g.connect(audio.master);

        if (type === 'boostPad' || type === 'nitro') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(340, now);
          osc.frequency.exponentialRampToValueAtTime(1020, now + 0.25);
          g.gain.setValueAtTime(0.36, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.29);
          osc.start(now); osc.stop(now + 0.3);
        } else if (type === 'boostReady') {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(660, now);
          osc.frequency.setValueAtTime(990, now + 0.08);
          g.gain.setValueAtTime(0.28, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
          osc.start(now); osc.stop(now + 0.28);
        } else if (type === 'jump') {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(160, now);
          osc.frequency.exponentialRampToValueAtTime(520, now + 0.22);
          g.gain.setValueAtTime(0.3, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
          osc.start(now); osc.stop(now + 0.26);
        } else if (type === 'land') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(115, now);
          osc.frequency.exponentialRampToValueAtTime(38, now + 0.16);
          g.gain.setValueAtTime(0.42, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
          osc.start(now); osc.stop(now + 0.19);
        } else if (type === 'lap') {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(523.25, now);
          osc.frequency.setValueAtTime(659.25, now + 0.09);
          osc.frequency.setValueAtTime(783.99, now + 0.18);
          osc.frequency.setValueAtTime(1046.5, now + 0.27);
          g.gain.setValueAtTime(0.32, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
          osc.start(now); osc.stop(now + 0.56);
        } else if (type === 'count') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(520, now);
          g.gain.setValueAtTime(0.30, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
          osc.start(now); osc.stop(now + 0.2);
        } else if (type === 'go') {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(880, now);
          osc.frequency.setValueAtTime(1174.66, now + 0.08);
          g.gain.setValueAtTime(0.36, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
          osc.start(now); osc.stop(now + 0.38);
        }
      }

      /* =========================================================
         10. DRIVING PHYSICS (REDUCED NORMAL TURN + 2-STOCK BOOSTER)
         ========================================================= */
      const keys = { up: false, down: false, left: false, right: false, drift: false, jump: false };
      const touchInput = { up: false, down: false, left: false, right: false, drift: false };

      const car = {
        x: 0, y: 0, z: 0,
        vy: 0,
        speed: 0,
        heading: 0,
        pitch: 0,
        roll: 0,
        steerVisual: 0,
        wheelSpin: 0,
        isDrifting: false,
        driftDir: 0,
        driftAngle: 0,
        driftTimer: 0,
        driftSwitchTimer: 0,
        miniTurboTimer: 0,
        padBoostTimer: 0,
        boostGauge: 0,        // 0 ~ 100 charging gauge
        boostStocks: 0,       // 0 ~ 2 accumulated booster stocks
        activeBoostTimer: 0,  // 2.4s nitro duration when triggered
        isAirborne: false,
        airTime: 0,
        lastTrackIdx: -1,
        lastU: 0,
        lap: 1,
        lapTime: 0,
        bestLap: null,
        checkpoints: [false, false, false, false],
        padCooldown: 0,
        wallBounceVel: 0
      };

      function addBoostGauge(amount) {
        if (car.boostStocks >= 2) {
          car.boostGauge = 100;
          return;
        }
        car.boostGauge += amount;
        while (car.boostGauge >= 100 && car.boostStocks < 2) {
          car.boostStocks += 1;
          car.boostGauge -= 100;
          playSFX('boostReady');
          showBanner(`BOOST READY (${car.boostStocks}/2)`);
        }
        if (car.boostStocks >= 2) car.boostGauge = 100;
      }

      let raceCountdown = 0;
      let lastCountdownStep = 0;
      let cdHideTimer = null;

      const cdOverlay = document.getElementById('countdown-overlay');
      const cdFillText = document.getElementById('cd-text-fill');
      const cdStrokeText = document.getElementById('cd-text-stroke');
      const cdGhostText = document.getElementById('cd-text-ghost');
      const cdSubText = document.getElementById('cd-sub-text');

      function triggerCountdownVisual(step) {
        clearTimeout(cdHideTimer);
        const isGo = step === 'GO';
        const label = isGo ? 'GO!' : String(step);
        const subMap = { 3: 'READY', 2: 'SET', 1: 'IGNITE', GO: 'FULL THROTTLE' };
        const gradId = isGo ? 'url(#cd-grad-go)' : `url(#cd-grad-${step})`;
        const fontSize = isGo ? '122' : '156';
        const textY = isGo ? '248' : '258';

        [cdFillText, cdStrokeText, cdGhostText].forEach(el => {
          el.textContent = label;
          el.setAttribute('font-size', fontSize);
          el.setAttribute('y', textY);
        });
        cdFillText.setAttribute('fill', gradId);
        cdSubText.textContent = subMap[step] || '';

        cdOverlay.classList.remove('step-3', 'step-2', 'step-1', 'step-go', 'cd-beat', 'fade-out');
        cdOverlay.classList.add('active', isGo ? 'step-go' : `step-${step}`);
        void cdOverlay.offsetWidth; // Force reflow so SVG/CSS animations restart cleanly
        cdOverlay.classList.add('cd-beat');
        if (worldHD) worldHD.setGantryCountdownState(step);

        if (isGo) {
          cdHideTimer = setTimeout(() => {
            cdOverlay.classList.add('fade-out');
            cdHideTimer = setTimeout(() => hideCountdownVisual(), 380);
          }, 680);
        }
      }

      function hideCountdownVisual() {
        clearTimeout(cdHideTimer);
        cdOverlay.classList.remove('active', 'cd-beat', 'fade-out', 'step-3', 'step-2', 'step-1', 'step-go');
        if (worldHD) worldHD.setGantryCountdownState(0);
      }

      function startRaceCountdown() {
        raceCountdown = 3.0;
        lastCountdownStep = 3;
        triggerCountdownVisual(3);
        playSFX('count');
      }

      function triggerNitroBoost() {
        if (state.mode !== 'drive' || raceCountdown > 0) return;
        if (car.boostStocks > 0 && car.activeBoostTimer <= 0.15) {
          car.boostStocks -= 1;
          if (car.boostStocks < 2 && car.boostGauge >= 100) car.boostGauge = 0;
          car.activeBoostTimer = 2.4;
          car.speed = Math.max(car.speed + 18, 60);
          playSFX('nitro');
          showBanner('NITRO BOOST');
        }
      }

      const camState = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 62 };
      const MAX_SKIDS = isMobileDevice ? 100 : 240;
      const skidGeo = new THREE.PlaneGeometry(0.55, 1.35);
      skidGeo.rotateX(-Math.PI / 2);
      const skidMat = new THREE.MeshBasicMaterial({ color: 0x101216, transparent: true, opacity: 0.48, depthWrite: false, side: THREE.DoubleSide });
      const skidInst = new THREE.InstancedMesh(skidGeo, skidMat, MAX_SKIDS);
      skidInst.frustumCulled = false;
      skidInst.count = 0;
      skidGroup.add(skidInst);
      let skidWriteIdx = 0;
      let skidActiveCount = 0;
      const _skidDummy = new THREE.Object3D();
      _skidDummy.rotation.order = 'YXZ';

      function spawnSkid(x, y, z, yaw, pitch) {
        _skidDummy.position.set(x, y + 0.13, z);
        _skidDummy.rotation.set(pitch, yaw, 0);
        _skidDummy.updateMatrix();
        skidInst.setMatrixAt(skidWriteIdx, _skidDummy.matrix);
        skidWriteIdx = (skidWriteIdx + 1) % MAX_SKIDS;
        if (skidActiveCount < MAX_SKIDS) {
          skidActiveCount++;
          skidInst.count = skidActiveCount;
        }
        skidInst.instanceMatrix.needsUpdate = true;
      }

      function resetCarToStart(keepLaps = false, latOffset = 0) {
        // Spawn cleanly inside the Circular Tactical Arena facing North toward cover & targets!
        car.x = latOffset;
        car.y = 0;
        car.z = 12;
        car.vy = 0;
        car.speed = 0;
        car.heading = Math.PI;
        car.pitch = 0;
        car.roll = 0;
        car.isDrifting = false;
        car.driftAngle = 0;
        car.driftTimer = 0;
        car.driftSwitchTimer = 0;
        car.miniTurboTimer = 0;
        car.padBoostTimer = 0;
        car.boostGauge = 0;
        car.boostStocks = 0;
        car.activeBoostTimer = 0;
        car.isAirborne = false;
        car.airTime = 0;
        car.lastTrackIdx = 0;
        car.lastU = 0;
        car.padCooldown = 0;
        car.wallBounceVel = 0;
        resetAllCones();

        if (!keepLaps) {
          car.lap = 1;
          car.lapTime = 0;
          car.checkpoints = [false, false, false, false];
        }

        syncCarTransform();
        const back = new THREE.Vector3(-Math.sin(car.heading), 0, -Math.cos(car.heading));
        camState.pos.set(car.x + back.x * 13, car.y + 5.8, car.z + back.z * 13);
        camState.look.set(car.x, car.y + 1.5, car.z);
      }

      function recoverCarToNearestTrack() {
        resetCarToStart(true, 0);
        showToast('아레나 중앙으로 차량을 복귀시켰습니다.');
      }

      function syncCarTransform() {
        if (!Number.isFinite(car.x) || !Number.isFinite(car.y) || !Number.isFinite(car.z)) {
          recoverCarToNearestTrack();
          return;
        }
        carGroup.position.set(car.x, car.y, car.z);
        carGroup.rotation.order = 'YXZ';
        carGroup.rotation.y = car.heading + car.driftAngle;
        carGroup.rotation.x = car.pitch;
        carGroup.rotation.z = car.roll;
      }

      let bannerTimeout = null;
      function showBanner(text) {
        const el = document.getElementById('center-banner');
        el.textContent = text;
        el.classList.add('show');
        clearTimeout(bannerTimeout);
        bannerTimeout = setTimeout(() => el.classList.remove('show'), 1150);
      }

      const _desiredCamPos = new THREE.Vector3();
      const _desiredLook = new THREE.Vector3();
      const _driftPos = new THREE.Vector3();
      const _driftVel = new THREE.Vector3();
      // =========================================================
      // 6B. HIGH-CRAFT 3D TRACK OBSTACLES (5 TYPES, SHARED GEO/TEX/MAT)
      // =========================================================
      const obstacleGroup = new THREE.Group();
      scene.add(obstacleGroup);
      const trackObstacles = [];
      const dynamicCones = [];
      let obstacleCooldown = 0;
      let coneSfxCooldown = 0;
      let coneBannerCooldown = 0;

      // Procedural Hazard Stripe Texture (Yellow/Black Diagonal)
      function createHazardStripeTex() {
        const c = document.createElement('canvas'); c.width = 256; c.height = 64;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#181A1F'; ctx.fillRect(0, 0, 256, 64);
        ctx.fillStyle = '#FFB703';
        for (let x = -64; x < 320; x += 48) {
          ctx.beginPath();
          ctx.moveTo(x, 64); ctx.lineTo(x + 24, 64);
          ctx.lineTo(x + 56, 0); ctx.lineTo(x + 32, 0);
          ctx.closePath(); ctx.fill();
        }
        const t = new THREE.CanvasTexture(c);
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1);
        return t;
      }

      // Procedural Scrolling EMP Slow-Zone Chevron Texture
      function createSlowZoneTex() {
        const c = document.createElement('canvas'); c.width = 256; c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#160B29'; ctx.fillRect(0, 0, 256, 256);
        ctx.strokeStyle = '#A855F7'; ctx.lineWidth = 18;
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (let y = 32; y < 256; y += 64) {
          ctx.beginPath();
          ctx.moveTo(32, y - 16); ctx.lineTo(128, y + 20); ctx.lineTo(224, y - 16);
          ctx.stroke();
        }
        ctx.strokeStyle = '#E879F9'; ctx.lineWidth = 8;
        ctx.strokeRect(4, 4, 248, 248);
        const t = new THREE.CanvasTexture(c);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        return t;
      }

      const obsHazardTex = createHazardStripeTex();
      const obsSlowTex = createSlowZoneTex();

      // Trapezoidal Jersey Barrier Extrude Geometry
      function createJerseyBarrierGeo(len = 6.8) {
        const s = new THREE.Shape();
        s.moveTo(-0.68, 0);
        s.lineTo(0.68, 0);
        s.lineTo(0.62, 0.34);
        s.lineTo(0.32, 0.92);
        s.lineTo(0.24, 1.48);
        s.lineTo(-0.24, 1.48);
        s.lineTo(-0.32, 0.92);
        s.lineTo(-0.62, 0.34);
        s.closePath();
        const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 });
        g.translate(0, 0, -len * 0.5);
        g.rotateY(Math.PI / 2);
        g.computeVertexNormals();
        return g;
      }

      const OBS_GEO = {
        coneBase: new THREE.CylinderGeometry(0.62, 0.70, 0.16, 8),
        coneBody: new THREE.ConeGeometry(0.46, 1.55, 12),
        coneCollar1: new THREE.CylinderGeometry(0.25, 0.31, 0.18, 12, 1, true),
        coneCollar2: new THREE.CylinderGeometry(0.14, 0.20, 0.16, 12, 1, true),
        beaconBulb: new THREE.SphereGeometry(0.18, 10, 8),
        jersey: createJerseyBarrierGeo(6.8),
        hazardPanel: new THREE.BoxGeometry(6.4, 0.42, 0.08),
        railBar: new THREE.BoxGeometry(6.6, 0.10, 0.12),
        bracket: new THREE.BoxGeometry(0.18, 0.26, 0.26),
        bumperBase: new THREE.CylinderGeometry(1.78, 1.95, 0.28, 8),
        bumperCore: new THREE.CylinderGeometry(1.22, 1.38, 2.05, 16),
        bumperRing: new THREE.TorusGeometry(1.42, 0.19, 10, 24),
        bumperHalo: new THREE.TorusGeometry(1.95, 0.09, 8, 28),
        bumperFin: new THREE.BoxGeometry(0.16, 1.75, 0.58),
        bumperCap: new THREE.SphereGeometry(0.95, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        slowMat: new THREE.BoxGeometry(7.2, 0.14, 10.6),
        slowBorder: new THREE.BoxGeometry(7.6, 0.20, 11.0),
        slowPylon: new THREE.CylinderGeometry(0.26, 0.34, 0.85, 8),
        slowBar: new THREE.BoxGeometry(7.0, 0.08, 0.16),
        sweeperCarriage: new THREE.BoxGeometry(6.0, 1.55, 1.18),
        sweeperFace: new THREE.BoxGeometry(5.6, 0.56, 0.08),
        sweeperBlade: new THREE.BoxGeometry(0.24, 1.25, 1.34),
        sweeperTrack: new THREE.BoxGeometry(1, 0.16, 0.42),
        sweeperPost: new THREE.CylinderGeometry(0.32, 0.42, 2.35, 8)
      };

      const OBS_MAT = {
        rubber: new THREE.MeshStandardMaterial({ color: 0x16181D, roughness: 0.92, metalness: 0.1 }),
        orange: new THREE.MeshStandardMaterial({ color: 0xFF5A1F, emissive: 0x7C2200, emissiveIntensity: 0.35, roughness: 0.48 }),
        reflector: new THREE.MeshStandardMaterial({ color: 0xF8FAFC, emissive: 0xE2E8F0, emissiveIntensity: 0.72, roughness: 0.22 }),
        concrete: new THREE.MeshStandardMaterial({ color: 0x4A5160, roughness: 0.84, metalness: 0.12 }),
        steel: new THREE.MeshStandardMaterial({ color: 0x2F3542, roughness: 0.36, metalness: 0.84 }),
        hazard: new THREE.MeshStandardMaterial({ map: obsHazardTex, emissive: 0x442200, emissiveIntensity: 0.35, roughness: 0.42 }),
        redStrobe: new THREE.MeshStandardMaterial({ color: 0xFF3B3B, emissive: 0xFF1A1A, emissiveIntensity: 2.8, roughness: 0.15 }),
        amberStrobe: new THREE.MeshStandardMaterial({ color: 0xFFCC33, emissive: 0xFFB703, emissiveIntensity: 2.6, roughness: 0.15 }),
        cyanCore: new THREE.MeshStandardMaterial({ color: 0x102A38, roughness: 0.30, metalness: 0.82 }),
        cyanGlow: new THREE.MeshStandardMaterial({ color: 0x00F5D4, emissive: 0x00E5FF, emissiveIntensity: 2.2, roughness: 0.16 }),
        slowSurf: new THREE.MeshStandardMaterial({ map: obsSlowTex, emissive: 0x7C3AED, emissiveMap: obsSlowTex, emissiveIntensity: 1.05, roughness: 0.6 }),
        slowFrame: new THREE.MeshStandardMaterial({ color: 0x1E1B2E, roughness: 0.65, metalness: 0.5 }),
        violetGlow: new THREE.MeshStandardMaterial({ color: 0xE879F9, emissive: 0xA855F7, emissiveIntensity: 2.4, roughness: 0.18 })
      };
      registerSharedMats(OBS_MAT);

      function addObsPart(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
        const m = new THREE.Mesh(geo, mat);
        m.userData.sharedGeo = true;
        m.position.set(x, y, z);
        m.rotation.set(rx, ry, rz);
        parent.add(m);
        return m;
      }

      function buildSingleCone(parent, x, z, withBeacon) {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        addObsPart(g, OBS_GEO.coneBase, OBS_MAT.rubber, 0, 0.08, 0);
        addObsPart(g, OBS_GEO.coneBody, OBS_MAT.orange, 0, 0.90, 0);
        addObsPart(g, OBS_GEO.coneCollar1, OBS_MAT.reflector, 0, 0.72, 0);
        addObsPart(g, OBS_GEO.coneCollar2, OBS_MAT.reflector, 0, 1.18, 0);
        if (withBeacon) addObsPart(g, OBS_GEO.beaconBulb, OBS_MAT.amberStrobe, 0, 1.76, 0);
        parent.add(g);
        return g;
      }

      function spawnInteractiveCone(x, y, z, yaw, withBeacon) {
        const g = buildSingleCone(obstacleGroup, x, z, withBeacon);
        g.position.set(x, y, z);
        g.rotation.set(0, yaw, 0);
        dynamicCones.push({
          mesh: g,
          homeX: x, homeY: y, homeZ: z, homeYaw: yaw,
          x, y, z,
          vx: 0, vy: 0, vz: 0,
          rx: 0, ry: yaw, rz: 0,
          avx: 0, avy: 0, avz: 0,
          hit: false,
          hitCooldown: 0,
          respawnTimer: 0
        });
      }

      function resetAllCones() {
        for (let i = 0; i < dynamicCones.length; i++) {
          const c = dynamicCones[i];
          c.x = c.homeX; c.y = c.homeY; c.z = c.homeZ;
          c.vx = 0; c.vy = 0; c.vz = 0;
          c.rx = 0; c.ry = c.homeYaw; c.rz = 0;
          c.avx = 0; c.avy = 0; c.avz = 0;
          c.hit = false;
          c.hitCooldown = 0;
          c.respawnTimer = 0;
          c.mesh.position.set(c.homeX, c.homeY, c.homeZ);
          c.mesh.rotation.set(0, c.homeYaw, 0);
        }
      }

      function spawnConePack(samples, u, halfW, pattern, latFrac) {
        const si = Math.floor(u * SAMPLE_COUNT) % SAMPLE_COUNT;
        const s = samples[si];
        const yaw = Math.atan2(s.tan.x, s.tan.z);
        const centerLat = latFrac * halfW;
        const maxSafeLat = halfW - 2.2;
        const place = (latOff, fwdOff, beacon) => {
          const clampedLat = Math.max(-maxSafeLat, Math.min(maxSafeLat, centerLat + latOff));
          const x = s.pos.x + s.right.x * clampedLat + s.tan.x * fwdOff;
          const z = s.pos.z + s.right.z * clampedLat + s.tan.z * fwdOff;
          spawnInteractiveCone(x, s.pos.y, z, yaw, beacon);
        };
        if (pattern === 'wall') {
          for (let i = -3; i <= 3; i++) {
            place(i * 2.05, Math.abs(i) * 0.35, i === -3 || i === 0 || i === 3);
          }
        } else if (pattern === 'wedge') {
          place(0, -3.2, true);
          place(-1.8, -1.0, false); place(1.8, -1.0, false);
          place(-3.6, 1.4, true); place(0, 1.4, false); place(3.6, 1.4, true);
        } else if (pattern === 'double') {
          for (let i = 0; i < 4; i++) {
            const off = (i - 1.5) * 2.55;
            place(off, -2.0, i === 0 || i === 3);
            place(off + 1.15, 2.2, i === 1);
          }
        } else if (pattern === 'slalom') {
          for (let k = -2; k <= 2; k++) {
            const sIdx = (si + k * 2 + SAMPLE_COUNT) % SAMPLE_COUNT;
            const sk = samples[sIdx];
            const slYaw = Math.atan2(sk.tan.x, sk.tan.z);
            const sLat = Math.max(-maxSafeLat, Math.min(maxSafeLat, centerLat + k * 2.35));
            spawnInteractiveCone(
              sk.pos.x + sk.right.x * sLat,
              sk.pos.y,
              sk.pos.z + sk.right.z * sLat,
              slYaw,
              k === -2 || k === 2
            );
          }
        } else {
          // cluster (6 staggered cones)
          place(0, -2.1, true);
          place(-2.1, -0.5, false); place(2.1, -0.5, false);
          place(-1.1, 1.7, false); place(1.1, 1.7, false);
          place(0, 3.6, true);
        }
      }

      function buildObstacleVisual(type, halfW) {
        const root = new THREE.Group();
        const anim = {};
        if (type === 'cone') {
          // 3-Cone Professional Racing Chicane Cluster
          buildSingleCone(root, 0, 0.45, true);
          buildSingleCone(root, -1.05, -0.45, false);
          buildSingleCone(root, 1.05, -0.45, false);
        } else if (type === 'barrier') {
          // Concrete Jersey Barrier + Hazard Stripe Plate + Steel Rail + Twin Red Strobes
          addObsPart(root, OBS_GEO.jersey, OBS_MAT.concrete, 0, 0.06, 0);
          addObsPart(root, OBS_GEO.hazardPanel, OBS_MAT.hazard, 0, 0.76, 0.40);
          addObsPart(root, OBS_GEO.hazardPanel, OBS_MAT.hazard, 0, 0.76, -0.40);
          addObsPart(root, OBS_GEO.railBar, OBS_MAT.steel, 0, 1.66, 0);
          [-2.8, 0, 2.8].forEach(bx => addObsPart(root, OBS_GEO.bracket, OBS_MAT.steel, bx, 1.54, 0));
          addObsPart(root, OBS_GEO.beaconBulb, OBS_MAT.redStrobe, -3.05, 1.86, 0);
          addObsPart(root, OBS_GEO.beaconBulb, OBS_MAT.redStrobe, 3.05, 1.86, 0);
        } else if (type === 'bumper') {
          // Energy Kinetic Pinball Bumper Pillar
          addObsPart(root, OBS_GEO.bumperBase, OBS_MAT.steel, 0, 0.14, 0);
          addObsPart(root, OBS_GEO.bumperCore, OBS_MAT.cyanCore, 0, 1.18, 0);
          addObsPart(root, OBS_GEO.bumperRing, OBS_MAT.cyanGlow, 0, 0.78, 0, Math.PI / 2, 0, 0);
          addObsPart(root, OBS_GEO.bumperRing, OBS_MAT.cyanGlow, 0, 1.54, 0, Math.PI / 2, 0, 0);
          for (let k = 0; k < 4; k++) {
            const a = (k / 4) * Math.PI * 2;
            addObsPart(root, OBS_GEO.bumperFin, OBS_MAT.steel, Math.cos(a) * 1.18, 1.18, Math.sin(a) * 1.18, 0, -a, 0);
          }
          addObsPart(root, OBS_GEO.bumperCap, OBS_MAT.cyanGlow, 0, 2.18, 0);
          anim.halo = addObsPart(root, OBS_GEO.bumperHalo, OBS_MAT.cyanGlow, 0, 1.18, 0, Math.PI / 2 + 0.25, 0, 0);
        } else if (type === 'slow') {
          // EMP Slow-Zone Rumble Mat + Corner Pylons + Scanning Laser Bar
          addObsPart(root, OBS_GEO.slowBorder, OBS_MAT.slowFrame, 0, 0.08, 0);
          addObsPart(root, OBS_GEO.slowMat, OBS_MAT.slowSurf, 0, 0.14, 0);
          [[-3.65, -5.2], [3.65, -5.2], [-3.65, 5.2], [3.65, 5.2]].forEach(([px, pz]) => {
            addObsPart(root, OBS_GEO.slowPylon, OBS_MAT.steel, px, 0.44, pz);
            addObsPart(root, OBS_GEO.beaconBulb, OBS_MAT.violetGlow, px, 0.94, pz);
          });
          anim.scanBar = addObsPart(root, OBS_GEO.slowBar, OBS_MAT.violetGlow, 0, 0.38, 0);
        } else if (type === 'sweeper') {
          // Monorail Armored Sweeper Gate (anchor rail stays fixed while carriage slides!)
          const carriage = new THREE.Group();
          addObsPart(carriage, OBS_GEO.sweeperCarriage, OBS_MAT.steel, 0, 0.98, 0);
          addObsPart(carriage, OBS_GEO.sweeperFace, OBS_MAT.hazard, 0, 1.02, 0.61);
          addObsPart(carriage, OBS_GEO.sweeperFace, OBS_MAT.hazard, 0, 1.02, -0.61);
          [-2.0, 0, 2.0].forEach(bx => addObsPart(carriage, OBS_GEO.sweeperBlade, OBS_MAT.amberStrobe, bx, 0.98, 0));
          addObsPart(carriage, OBS_GEO.beaconBulb, OBS_MAT.amberStrobe, -2.5, 1.92, 0);
          addObsPart(carriage, OBS_GEO.beaconBulb, OBS_MAT.amberStrobe, 2.5, 1.92, 0);
          anim.carriage = carriage;
          // Static track rail + anchor posts across full road width
          const rail = addObsPart(root, OBS_GEO.sweeperTrack, OBS_MAT.steel, 0, 0.16, 0);
          rail.scale.x = halfW * 2 - 1.2;
          addObsPart(root, OBS_GEO.sweeperPost, OBS_MAT.steel, -halfW + 0.85, 1.18, 0);
          addObsPart(root, OBS_GEO.sweeperPost, OBS_MAT.steel, halfW - 0.85, 1.18, 0);
          addObsPart(root, OBS_GEO.beaconBulb, OBS_MAT.amberStrobe, -halfW + 0.85, 2.48, 0);
          addObsPart(root, OBS_GEO.beaconBulb, OBS_MAT.amberStrobe, halfW - 0.85, 2.48, 0);
          root.add(carriage);
        }
        return { root, anim };
      }

      function clearObstacles() {
        while (obstacleGroup.children.length > 0) {
          obstacleGroup.remove(obstacleGroup.children[0]);
        }
        trackObstacles.length = 0;
        dynamicCones.length = 0;
      }

      function rebuildObstacles(samples, halfW) {
        clearObstacles();
        // Organically paced across the 6.4km 6-district Vice Metropolis street circuit
        const conePacks = [
          { u: 0.085, pattern: 'wall',    lat:  0.18 },
          { u: 0.185, pattern: 'double',  lat: -0.14 },
          { u: 0.295, pattern: 'wedge',   lat:  0.12 },
          { u: 0.445, pattern: 'slalom',  lat: -0.10 },
          { u: 0.575, pattern: 'cluster', lat:  0.22 },
          { u: 0.675, pattern: 'wall',    lat: -0.18 },
          { u: 0.785, pattern: 'double',  lat:  0.15 },
          { u: 0.885, pattern: 'wedge',   lat: -0.16 },
          { u: 0.955, pattern: 'cluster', lat:  0.18 }
        ];
        conePacks.forEach(p => spawnConePack(samples, p.u, halfW, p.pattern, p.lat));

        const layout = [
          { u: 0.155, type: 'barrier', lat: -0.34 },
          { u: 0.255, type: 'bumper',  lat:  0.16 },
          { u: 0.320, type: 'sweeper', lat:  0.0, amp: 0.48, spd: 1.40 },
          { u: 0.425, type: 'slow',    lat: -0.22 },
          { u: 0.485, type: 'barrier', lat:  0.34 },
          { u: 0.555, type: 'bumper',  lat: -0.18 },
          { u: 0.625, type: 'sweeper', lat:  0.0, amp: 0.50, spd: 1.65 },
          { u: 0.700, type: 'slow',    lat:  0.24 },
          { u: 0.815, type: 'barrier', lat: -0.34 },
          { u: 0.865, type: 'bumper',  lat:  0.18 },
          { u: 0.935, type: 'sweeper', lat:  0.0, amp: 0.52, spd: 1.75 }
        ];

        layout.forEach((def, idx) => {
          const si = Math.floor(def.u * SAMPLE_COUNT) % SAMPLE_COUNT;
          const s = samples[si];
          const yaw = Math.atan2(s.tan.x, s.tan.z);
          const baseLat = def.type === 'sweeper' ? 0 : def.lat * halfW;

          const { root, anim } = buildObstacleVisual(def.type, halfW);
          root.position.set(
            s.pos.x + s.right.x * baseLat,
            s.pos.y,
            s.pos.z + s.right.z * baseLat
          );
          root.rotation.y = yaw;
          obstacleGroup.add(root);

          trackObstacles.push({
            type: def.type,
            root,
            anim,
            baseX: s.pos.x,
            baseZ: s.pos.z,
            rightX: s.right.x,
            rightZ: s.right.z,
            amp: (def.amp || 0) * halfW,
            spd: def.spd || 0,
            phase: idx * 1.15,
            hitHalfW: def.type === 'cone' ? 2.1 : (def.type === 'bumper' ? 2.4 : (def.type === 'slow' ? 4.4 : 3.9)),
            hitHalfZ: def.type === 'slow' ? 6.0 : 2.1,
            x: root.position.x,
            y: s.pos.y,
            z: root.position.z
          });
        });
      }

      function updateObstacles(tSec, dt) {
        if (obstacleCooldown > 0) obstacleCooldown -= dt;
        if (coneSfxCooldown > 0) coneSfxCooldown -= dt;
        if (coneBannerCooldown > 0) coneBannerCooldown -= dt;
        // Scroll EMP slow-zone chevron texture & pulse strobes
        obsSlowTex.offset.y += dt * 1.45;
        const pulse = Math.sin(tSec * 8.5) > 0;
        OBS_MAT.redStrobe.emissiveIntensity = pulse ? 3.2 : 0.45;
        OBS_MAT.amberStrobe.emissiveIntensity = pulse ? 0.55 : 2.9;

        const isRace = gameScreen === 'race';
        const carPhys = APEX_CAR_META[selectedCarIdx].phys;
        const carFwdX = Math.sin(car.heading);
        const carFwdZ = Math.cos(car.heading);

        // Interactive flying cone physics (per-cone tumble, bounce, respawn)
        for (let i = 0; i < dynamicCones.length; i++) {
          const c = dynamicCones[i];
          if (c.hitCooldown > 0) c.hitCooldown -= dt;
          if (c.hit) {
            c.x += c.vx * dt;
            c.y += c.vy * dt;
            c.z += c.vz * dt;
            c.vy -= 38 * dt;
            c.rx += c.avx * dt;
            c.ry += c.avy * dt;
            c.rz += c.avz * dt;
            const floorY = c.homeY + 0.08;
            if (c.y < floorY) {
              c.y = floorY;
              if (Math.abs(c.vy) > 2.2) {
                c.vy = Math.abs(c.vy) * 0.42;
              } else {
                c.vy = 0;
              }
              const gDamp = Math.exp(-3.6 * dt);
              c.vx *= gDamp; c.vz *= gDamp;
              const rDamp = Math.exp(-3.0 * dt);
              c.avx *= rDamp; c.avy *= rDamp; c.avz *= rDamp;
            } else {
              const aDamp = Math.exp(-0.35 * dt);
              c.vx *= aDamp; c.vz *= aDamp;
            }
            c.mesh.position.set(c.x, c.y, c.z);
            c.mesh.rotation.set(c.rx, c.ry, c.rz);
            c.respawnTimer -= dt;
            if (c.respawnTimer <= 0) {
              c.x = c.homeX; c.y = c.homeY; c.z = c.homeZ;
              c.vx = 0; c.vy = 0; c.vz = 0;
              c.rx = 0; c.ry = c.homeYaw; c.rz = 0;
              c.avx = 0; c.avy = 0; c.avz = 0;
              c.hit = false; c.hitCooldown = 0;
              c.mesh.position.set(c.homeX, c.homeY, c.homeZ);
              c.mesh.rotation.set(0, c.homeYaw, 0);
            }
          }
          if (!isRace || c.hitCooldown > 0) continue;
          const dx = c.x - car.x, dz = c.z - car.z;
          const distSq = dx * dx + dz * dz;
          if (distSq < 4.6 && Math.abs(car.y - c.y) < 2.6) {
            const dist = Math.sqrt(distSq) || 0.001;
            const ox = dx / dist, oz = dz / dist;
            const spd = Math.max(20, Math.abs(car.speed));
            const moveSign = car.speed >= -2 ? 1 : -1;
            c.vx = carFwdX * moveSign * spd * (0.95 + Math.random() * 0.45) + ox * (10 + Math.random() * 14);
            c.vz = carFwdZ * moveSign * spd * (0.95 + Math.random() * 0.45) + oz * (10 + Math.random() * 14);
            c.vy = 10 + Math.min(18, spd * 0.24) + Math.random() * 6;
            c.avx = (Math.random() - 0.5) * 20;
            c.avy = (Math.random() - 0.5) * 16;
            c.avz = (Math.random() - 0.5) * 20;
            c.hit = true;
            c.hitCooldown = 0.45;
            c.respawnTimer = 7.5;
            car.speed *= 0.985;
            car.roll += (Math.random() > 0.5 ? 1 : -1) * 0.03;
            if (coneSfxCooldown <= 0) {
              coneSfxCooldown = 0.09;
              playSFX('land');
            }
            if (coneBannerCooldown <= 0) {
              coneBannerCooldown = 1.1;
              showBanner('CONE SMASH');
            }
          }
        }

        for (let i = 0; i < trackObstacles.length; i++) {
          const o = trackObstacles[i];
          if (o.type === 'sweeper' && o.anim.carriage) {
            const lat = Math.sin(tSec * o.spd + o.phase) * o.amp;
            o.anim.carriage.position.x = -lat; // local X is aligned with -right
            o.x = o.baseX + o.rightX * lat;
            o.z = o.baseZ + o.rightZ * lat;
          } else if (o.type === 'bumper' && o.anim.halo) {
            o.anim.halo.rotation.z = tSec * 2.2 + o.phase;
            o.anim.halo.position.y = 1.2 + Math.sin(tSec * 3.5 + o.phase) * 0.22;
          } else if (o.type === 'slow' && o.anim.scanBar) {
            o.anim.scanBar.position.z = Math.sin(tSec * 3.2 + o.phase) * 4.4;
          }
          if (!isRace) continue;
          const dx = car.x - o.x, dz = car.z - o.z;
          const distSq = dx * dx + dz * dz;
          const maxR = Math.max(o.hitHalfW, o.hitHalfZ) + 1.0;
          if (distSq > maxR * maxR || Math.abs(car.y - o.y) > 3.2) continue;

          if (o.type === 'slow') {
            const damp = carPhys.roughResist >= 0.99 ? 1.0 : (0.72 + (carPhys.roughResist - 0.70) * 0.65);
            car.speed *= Math.pow(damp, dt * 6);
            if (car.speed > 12 && carPhys.roughResist < 0.99) {
              car.y += Math.sin(tSec * 42) * 0.08;
            }
          } else if (obstacleCooldown <= 0) {
            obstacleCooldown = 0.45;
            if (o.type === 'cone') {
              car.speed *= 0.80;
              car.roll += (Math.random() > 0.5 ? 1 : -1) * 0.14;
              showBanner('CONE HIT');
            } else if (o.type === 'barrier' || o.type === 'sweeper') {
              const pushSign = ((car.x - o.x) * o.rightX + (car.z - o.z) * o.rightZ) >= 0 ? 1 : -1;
              car.wallBounceVel = pushSign * (14 + Math.min(12, Math.abs(car.speed) * 0.2));
              car.speed *= 0.56;
              car.roll += -pushSign * 0.18;
              playSFX('land');
              showBanner('BARRIER HIT');
            } else if (o.type === 'bumper') {
              const pushSign = ((car.x - o.x) * o.rightX + (car.z - o.z) * o.rightZ) >= 0 ? 1 : -1;
              car.wallBounceVel = pushSign * 24;
              car.speed *= 0.76;
              playSFX('land');
              showBanner('BUMPER BOUNCE');
            }
          }
        }
      }

      const hudEl = {
        speed: document.getElementById('val-speed'),
        boostBar: document.getElementById('boost-bar'),
        boostLabel: document.getElementById('boost-label'),
        slot1: document.getElementById('boost-slot-1'),
        slot2: document.getElementById('boost-slot-2'),
        lap: document.getElementById('val-lap'),
        time: document.getElementById('val-time'),
        best: document.getElementById('val-best'),
        cp: document.getElementById('val-cp')
      };
      const hudPrev = { spd: -1, bar: -1, stk: -1, lap: -1, best: null, cp: -1, time: '' };

      function updateHUD() {
        const spd = Math.round(Math.abs(car.speed) * 3.1);
        if (spd !== hudPrev.spd) { hudPrev.spd = spd; hudEl.speed.textContent = spd; }
        const bar = Math.round(Math.min(100, car.boostGauge) * 2) * 0.5;
        if (bar !== hudPrev.bar) { hudPrev.bar = bar; hudEl.boostBar.style.width = `${bar}%`; }
        if (car.boostStocks !== hudPrev.stk) {
          hudPrev.stk = car.boostStocks;
          hudEl.boostLabel.textContent = `BOOST ${car.boostStocks}/2`;
          hudEl.slot1.classList.toggle('filled', car.boostStocks >= 1);
          hudEl.slot2.classList.toggle('filled', car.boostStocks >= 2);
        }
        const curKills = fpsSystem ? fpsSystem.fps.kills : 0;
        if (curKills !== hudPrev.lap) { hudPrev.lap = curKills; hudEl.lap.textContent = curKills; }
        const timeStr = formatTime(car.lapTime);
        if (timeStr !== hudPrev.time) { hudPrev.time = timeStr; hudEl.time.textContent = timeStr; }
        if (car.bestLap !== hudPrev.best) {
          hudPrev.best = car.bestLap;
          hudEl.best.textContent = car.bestLap ? formatTime(car.bestLap) : '--:--.--';
        }
        const cpCount = (car.checkpoints[0] ? 1 : 0) + (car.checkpoints[1] ? 1 : 0) + (car.checkpoints[2] ? 1 : 0) + (car.checkpoints[3] ? 1 : 0);
        if (cpCount !== hudPrev.cp) { hudPrev.cp = cpCount; hudEl.cp.textContent = `${cpCount} / 4`; }
      }

      function updateDriving(dt) {
        if (raceCountdown > 0) {
          raceCountdown -= dt;
          if (raceCountdown <= 0) {
            raceCountdown = 0;
            lastCountdownStep = 0;
            triggerCountdownVisual('GO');
            playSFX('go');
          } else {
            const step = Math.ceil(raceCountdown); // 3 -> 2 -> 1
            if (step !== lastCountdownStep) {
              lastCountdownStep = step;
              triggerCountdownVisual(step);
              playSFX('count');
            }
          }
          car.speed = 0;
          syncCarTransform();
          const camYaw0 = car.heading;
          _desiredCamPos.set(car.x - Math.sin(camYaw0) * 10.2, car.y + 4.0, car.z - Math.cos(camYaw0) * 10.2);
          _desiredLook.set(car.x + Math.sin(car.heading) * 6.5, car.y + 1.5, car.z + Math.cos(car.heading) * 6.5);
          camState.pos.lerp(_desiredCamPos, Math.min(1, 7.5 * dt));
          camState.look.lerp(_desiredLook, Math.min(1, 10 * dt));
          camera.position.copy(camState.pos);
          camera.lookAt(camState.look);
          if (camera.fov !== 60) { camera.fov = 60; camera.updateProjectionMatrix(); }
          updateHUD();
          drawMinimap();
          return;
        }

        const brake = keys.down || touchInput.down;
        const gas = keys.up || (isMobileDevice && !brake);
        const steerIn = (keys.left || touchInput.left ? 1 : 0) - (keys.right || touchInput.right ? 1 : 0);
        const driftKey = keys.drift || touchInput.drift;

        car.lapTime += dt;
        if (car.padCooldown > 0) car.padCooldown -= dt;
        if (car.miniTurboTimer > 0) car.miniTurboTimer -= dt;
        if (car.padBoostTimer > 0) car.padBoostTimer -= dt;
        if (car.activeBoostTimer > 0) car.activeBoostTimer -= dt;

        const info = getContinuousTrackInfo(car.x, car.z, car.lastTrackIdx);
        const carPhys = APEX_CAR_META[selectedCarIdx].phys;
        const isBoosting = car.activeBoostTimer > 0 || car.padBoostTimer > 0 || car.miniTurboTimer > 0;
        const baseMaxSpeed = carPhys.maxSpeed;
        const maxSpeed = isBoosting ? (carPhys.maxSpeed + carPhys.boostPower) : baseMaxSpeed;

        // Chargeable 2-Stock Booster Gauge (scaled per car!)
        if (car.speed > 22 && !car.isAirborne) {
          addBoostGauge(2.4 * carPhys.boostCharge * dt);
        }

        if (gas) {
          const acc = isBoosting ? carPhys.accel * 1.65 : carPhys.accel;
          car.speed += acc * dt;
        } else if (brake) {
          if (car.speed > 2) car.speed -= 70 * dt;
          else car.speed -= 28 * dt;
        } else {
          const drag = 15;
          if (Math.abs(car.speed) < 0.8) car.speed = 0;
          else car.speed -= Math.sign(car.speed) * drag * dt;
        }

        if (car.speed > maxSpeed) car.speed += (maxSpeed - car.speed) * Math.min(1, 5 * dt);
        if (car.speed < -24) car.speed = -24;

        // Smooth Arcade Drift Physics with Instant S-Corner Switching & Analog Steering
        const steerMag = Math.abs(steerIn);
        const steerSign = steerMag > 0.15 ? Math.sign(steerIn) : 0;
        const canDrift = !car.isAirborne && driftKey && car.speed > 18;
        if (canDrift) {
          if (!car.isDrifting) {
            car.isDrifting = true;
            car.driftDir = steerSign;
            car.driftSwitchTimer = 0;
          } else if (car.driftDir === 0 && steerSign !== 0) {
            car.driftDir = steerSign;
            car.driftSwitchTimer = 0;
          }
          if (car.driftDir !== 0) {
            car.driftTimer += dt;
            addBoostGauge(24 * carPhys.boostCharge * dt);
            // S-Corner Instant Switch: holding opposite direction flips drift side smoothly
            if (steerSign === -car.driftDir && steerMag > 0.35) {
              car.driftSwitchTimer += dt;
              if (car.driftSwitchTimer >= 0.18) {
                car.driftDir = -car.driftDir;
                car.driftSwitchTimer = 0;
              }
            } else {
              car.driftSwitchTimer = 0;
            }
            const alignSteer = steerIn * car.driftDir;
            const targetSlip = car.driftDir * (0.30 + alignSteer * 0.12);
            car.driftAngle += (targetSlip - car.driftAngle) * Math.min(1, 8.5 * dt);
          } else {
            car.driftAngle *= Math.exp(-6 * dt);
          }
        } else {
          if (car.isDrifting) {
            car.isDrifting = false;
            car.driftDir = 0;
            car.driftTimer = 0;
            car.driftSwitchTimer = 0;
          }
          car.driftAngle *= Math.exp(-9 * dt);
          if (Math.abs(car.driftAngle) < 0.002) car.driftAngle = 0;
        }

        // Steering: analog-scaled arc during drift & normal driving
        const speedFactor = Math.min(1, Math.abs(car.speed) / 14);
        const revSign = car.speed >= -0.1 ? 1 : -1;
        const airSteerMult = car.isAirborne ? 0.35 : 1.0;
        if (car.isDrifting && car.driftDir !== 0) {
          const alignSteer = steerIn * car.driftDir;
          const baseDrift = carPhys.driftTurn * 0.50;
          const driftTurnRate = alignSteer >= 0
            ? (baseDrift + alignSteer * baseDrift * 1.10)
            : (baseDrift + alignSteer * baseDrift * 0.55);
          car.heading += car.driftDir * driftTurnRate * speedFactor * revSign * dt;
        } else {
          car.heading += steerIn * carPhys.turnRate * speedFactor * revSign * airSteerMult * dt;
        }

        // Smooth lateral slide direction + decaying wall bounce velocity (no teleport!)
        const moveAngle = car.heading - car.driftAngle * 0.28;
        car.x += Math.sin(moveAngle) * car.speed * dt;
        car.z += Math.cos(moveAngle) * car.speed * dt;
        if (Math.abs(car.wallBounceVel) > 0.05 && info) {
          car.x += info.right.x * car.wallBounceVel * dt;
          car.z += info.right.z * car.wallBounceVel * dt;
          car.wallBounceVel *= Math.exp(-7.5 * dt);
        } else {
          car.wallBounceVel = 0;
        }

        // Free Circular Arena Driving with Angled OBB Cover, Destructible Crates, Jump Ramps, Crashes & Roadkills!
        const _carColPos = new THREE.Vector3(car.x, car.y, car.z);
        const _carVelVec = new THREE.Vector3(Math.sin(moveAngle) * car.speed, 0, Math.cos(moveAngle) * car.speed);
        if (arenaSystem) {
          const colRes = arenaSystem.resolveCircleCollision(_carColPos, 2.45, true, car.speed, _carVelVec);
          if (colRes.smashedCrate && fpsSystem) {
            fpsSystem.playCarCrashSfx(0.45);
          }
          if (colRes.hitWall) {
            const impactMag = Math.min(1, Math.abs(car.speed) / 48);
            car.x = _carColPos.x;
            car.z = _carColPos.z;
            if (impactMag > 0.28 && fpsSystem && (car.padCooldown <= 0)) {
              car.padCooldown = 0.28;
              fpsSystem.playCarCrashSfx(impactMag);
              for (let s = 0; s < 5; s++) {
                _driftPos.set(car.x, car.y + 0.7, car.z);
                _driftVel.set((Math.random() - 0.5) * 10, 3 + Math.random() * 5, (Math.random() - 0.5) * 10);
                spawnSpark(_driftPos, _driftVel, 0xffcc44);
              }
            }
            car.speed *= 0.65;
            car.driftAngle *= -0.25;
          }
        }
        if (fpsSystem) fpsSystem.checkCarRoadkill(carGroup.position, car.speed);

        const floorInfo = arenaSystem ? arenaSystem.getFloorHeightAt(car.x, car.z, car.y) : { y: 0, onJumpLip: false };
        const targetGroundY = floorInfo.y;
        if (!car.isAirborne && floorInfo.onJumpLip && Math.abs(car.speed) > 16) {
          car.isAirborne = true;
          car.vy = Math.max(14, Math.abs(car.speed) * 0.40);
          car.airTime = 0;
          playSFX('jump');
          showBanner('ARENA STUNT JUMP!');
        }

        if (!car.isAirborne) {
          car.y = targetGroundY;
          car.vy = 0;
        } else {
          car.airTime += dt;
          car.vy -= 42 * dt;
          car.y += car.vy * dt;
          if (car.y <= targetGroundY) {
            car.y = targetGroundY;
            car.vy = 0;
            car.isAirborne = false;
            if (car.airTime > 0.35) playSFX('land');
            car.airTime = 0;
          }
        }

        // Pitch & Roll
        car.pitch += (0 - car.pitch) * Math.min(1, 10 * dt);
        const targetRoll = -steerIn * (car.isDrifting ? 0.14 : 0.06) * speedFactor;
        car.roll += (targetRoll - car.roll) * Math.min(1, 10 * dt);

        car.steerVisual += (steerIn * 0.44 - car.steerVisual) * Math.min(1, 12 * dt);
        car.wheelSpin += car.speed * dt * 1.45;
        if (currentApexCar) {
          const meta = APEX_CAR_META[selectedCarIdx];
          const targetMorph = isBoosting ? 1 : 0;
          apexRawMorph += (targetMorph - apexRawMorph) * Math.min(1, dt * 4.2);
          if (Math.abs(targetMorph - apexRawMorph) < 0.002) apexRawMorph = targetMorph;
          const m = apexRawMorph < 0.5
            ? 4 * apexRawMorph * apexRawMorph * apexRawMorph
            : 1 - Math.pow(-2 * apexRawMorph + 2, 3) / 2;

          const tSec = performance.now() * 0.001;
          const driftDir = car.isDrifting ? (car.driftAngle >= 0 ? 1 : -1) : 0;
          const animState = isBoosting ? 'boost' : (car.isDrifting ? (driftDir >= 0 ? 'driftLeft' : 'driftRight') : (steerIn > 0 ? 'turnLeft' : (steerIn < 0 ? 'turnRight' : (Math.abs(car.speed) > 1 ? 'drive' : 'idle'))));

          syncCarTransform();
          currentApexCar.update(dt, tSec, animState, m, steerIn, driftDir);

          // Wheel spin, front steer, 4WS/6x6 rear steer & cockpit steering wheel
          currentApexCar.wheels.forEach(w => { w.spinGroup.rotation.x = car.wheelSpin; });
          const frontSteer = car.isDrifting ? (steerIn * 0.56 - driftDir * 0.22) : car.steerVisual;
          currentApexCar.frontSteerPivots.forEach(p => { p.rotation.y = frontSteer; });
          const rearSteer = car.isDrifting ? (driftDir * 0.26) : (-car.steerVisual * 0.16);
          currentApexCar.rearSteerPivots.forEach(p => { p.rotation.y = rearSteer; });
          if (currentApexCar.steeringWheel) {
            currentApexCar.steeringWheel.rotation.z = frontSteer * 1.9;
          }

          // Brake lights, turn signals, cherry-red brake rotors & dynamic wet-road rear underglow
          MAT.taillight.emissiveIntensity = brake ? 6.2 : 3.2;
          if (isBoosting) {
            rearGlowLight.color.setHex(meta.boostColor);
            rearGlowLight.intensity = 3.2 * (0.8 + Math.sin(tSec * 28) * 0.2);
          } else {
            rearGlowLight.color.setHex(0xff1826);
            rearGlowLight.intensity = brake ? 2.8 : (state.dark ? 1.15 : 0.45);
          }
          const blinkOn = Math.sin(tSec * Math.PI * 3.4) > 0;
          currentApexCar.leftSignals.forEach(mat => { mat.emissiveIntensity = (steerIn > 0 && blinkOn && !car.isDrifting) ? 4.2 : 0; });
          currentApexCar.rightSignals.forEach(mat => { mat.emissiveIntensity = (steerIn < 0 && blinkOn && !car.isDrifting) ? 4.2 : 0; });
          const heatTarget = (car.isDrifting || brake) ? (selectedCarIdx === 6 ? 0.0 : 1.35) : 0;
          currentApexCar.brakeDiscs.forEach(rm => { rm.emissiveIntensity += (heatTarget - rm.emissiveIntensity) * Math.min(1, dt * 4); });

          // Shock-diamond afterburner flames & dynamic underglow
          currentApexCar.flames.forEach((fl, idx) => {
            if (m > 0.10) {
              const flick = 0.85 + Math.sin(tSec * 48 + idx * 1.9) * 0.22;
              fl.scale.set(m * flick, m * flick, m * (0.90 + flick * 0.35));
            } else {
              fl.scale.set(0.001, 0.001, 0.001);
            }
          });

          // Zephyr H7 hover roll inversion
          if (selectedCarIdx === 6 && car.isDrifting) {
            car.roll += (car.driftDir * 0.22 - car.roll) * Math.min(1, 8 * dt);
          }
        }

        // Road Skidmarks + Bespoke APEX Drift Smoke / Dirt / Gravel Dust & Sparks
        const visualYaw = car.heading + car.driftAngle;
        const sinY = Math.sin(visualYaw), cosY = Math.cos(visualYaw);
        if (car.isDrifting && car.driftDir !== 0 && !car.isAirborne && car.speed > 18) {
          const smokeColors = [0xf8fafc, 0xc084fc, 0xdbeafe, 0xede9fe, 0x64748b, 0x4b5563, 0x22d3ee, 0xc29b61, 0xfef08a, 0x9ca3af];
          const smokeSizes = [1.0, 1.2, 0.9, 1.65, 0.7, 1.55, 0.8, 1.6, 1.15, 1.5];
          const sparkColors = [0xfde047, 0x22d3ee, 0x93c5fd, 0xffaa33, 0xfacc15, 0xff5500, 0x22d3ee, 0xf97316, 0xfde047, 0xf59e0b];
          const isCountry = state.track.themeType === 'countryside';
          const pMult = isMobileDevice ? 0.52 : 1.0;
          [-1.08, 1.08].forEach(sx => {
            const rx = car.x + cosY * sx - sinY * 1.45;
            const rz = car.z - sinY * sx - cosY * 1.45;
            if (selectedCarIdx !== 6 && (!isMobileDevice || Math.random() < 0.6)) spawnSkid(rx, car.y, rz, visualYaw, car.pitch);
            _driftPos.set(rx, car.y + 0.25, rz);
            if (selectedCarIdx === 6) {
              if (Math.random() < 0.65 * pMult) {
                _driftVel.set(-car.driftDir * 2.2, 0.25, -sinY * 1.2);
                spawnSmoke(_driftPos, _driftVel, 0x22d3ee, 0.85, 0.52, 0.2);
              }
            } else {
              if (Math.random() < 0.72 * pMult) {
                const dustColor = isCountry ? 0xc29b61 : smokeColors[selectedCarIdx];
                _driftVel.set(-cosY * car.driftDir * (1.8 + Math.random() * 1.6), 0.55 + Math.random() * 0.65, sinY * car.driftDir * (1.8 + Math.random() * 1.6));
                spawnSmoke(_driftPos, _driftVel, dustColor, smokeSizes[selectedCarIdx] * 1.05, 0.52, 0.68);
              }
              const sparkChance = (selectedCarIdx === 4 ? 0.85 : 0.42) * pMult;
              if (Math.random() < sparkChance) {
                _driftVel.set(-cosY * car.driftDir * (2.6 + Math.random() * 2.4) - sinY * 1.5, 1.5 + Math.random() * 1.8, sinY * car.driftDir * (2.6 + Math.random() * 2.4) - cosY * 1.5);
                spawnSpark(_driftPos, _driftVel, sparkColors[selectedCarIdx]);
              }
            }
          });
        }

        syncCarTransform();

        // Dynamic Speed-Responsive Chase Camera (zero-allocation)
        const camYaw = car.heading + car.driftAngle * 0.25;
        const speedRatio = Math.min(1, Math.abs(car.speed) / Math.max(1, baseMaxSpeed));
        const boostPull = isBoosting ? 0.95 : 0;
        const camDist = 10.0 + speedRatio * 0.9 + boostPull;
        _desiredCamPos.set(car.x - Math.sin(camYaw) * camDist, car.y + 3.85 + speedRatio * 0.25, car.z - Math.cos(camYaw) * camDist);
        _desiredLook.set(car.x + Math.sin(car.heading) * 6.8, car.y + 1.48, car.z + Math.cos(car.heading) * 6.8);
        camState.pos.lerp(_desiredCamPos, Math.min(1, 7.8 * dt));
        camState.look.lerp(_desiredLook, Math.min(1, 10.5 * dt));
        camera.rotation.order = 'XYZ';
        camera.position.copy(camState.pos);
        camera.lookAt(camState.look);

        const targetFov = 58 + speedRatio * 7.2 + (isBoosting ? 8.2 : 0);
        if (Math.abs(camera.fov - targetFov) > 0.04) {
          camera.fov += (targetFov - camera.fov) * Math.min(1, 6.2 * dt);
          camera.updateProjectionMatrix();
        }
        postFX.speedFactor = speedRatio;
        postFX.boostFactor += ((isBoosting ? 1.0 : 0.0) - postFX.boostFactor) * Math.min(1, 7.0 * dt);
        updateShadowFollow(car.x, car.y, car.z);

        if (audio.ready && state.soundOn) {
          const aMeta = APEX_CAR_META[selectedCarIdx].audio;
          const spd = Math.abs(car.speed);
          const rpm = aMeta.base + spd * (1.85 + aMeta.base * 0.008) * (isBoosting ? (aMeta.boostMult * 0.58) : 1.0);
          audio.engOsc1.frequency.setTargetAtTime(rpm, audio.ctx.currentTime, 0.05);
          audio.engOsc2.frequency.setTargetAtTime(rpm * aMeta.harm, audio.ctx.currentTime, 0.05);
          // Reduced comfortable car engine/rolling volume!
          audio.engGain.gain.setTargetAtTime(0.065 + Math.min(0.085, spd / 340), audio.ctx.currentTime, 0.05);
          audio.skidGain.gain.setTargetAtTime(car.isDrifting && !car.isAirborne ? 0.10 : 0, audio.ctx.currentTime, 0.04);
          audio.boostGain.gain.setTargetAtTime(isBoosting ? 0.14 : 0, audio.ctx.currentTime, 0.05);
        }

        // Dirty-checked HUD updates (zero unnecessary DOM writes)
        updateHUD();
        drawMinimap();
      }

      function formatTime(sec) {
        const m = Math.floor(sec / 60);
        const s = Math.floor(sec % 60);
        const cs = Math.floor((sec * 100) % 100);
        return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
      }

      /* =========================================================
         11. MINIMAP HUD RENDERER
         ========================================================= */
      const mmCanvas = document.getElementById('minimap-canvas');
      const mmCtx = mmCanvas.getContext('2d');
      const mmBgCanvas = document.createElement('canvas');
      mmBgCanvas.width = mmCanvas.width;
      mmBgCanvas.height = mmCanvas.height;
      const mmBgCtx = mmBgCanvas.getContext('2d');
      const mmMetrics = { minX: 0, minZ: 0, scale: 1, ox: 0, oz: 0, dirty: true };

      function rebuildMinimapCache() {
        const W = mmBgCanvas.width, H = mmBgCanvas.height;
        mmBgCtx.clearRect(0, 0, W, H);
        const pad = 14;
        mmMetrics.dirty = false;
        if (arenaSystem && arenaSystem.isStage) return; // 스테이지 지도는 매번 stage-run.js 가 그린다

        const mmWrapEl = document.getElementById('hud-minimap');
        if (mmWrapEl) mmWrapEl.classList.toggle('rect-mode', !!(arenaSystem && arenaSystem.isSector8));

        if (arenaSystem && arenaSystem.isSector8 && arenaSystem.getBounds) {
          // Winding Valorant 8-Room Labyrinth Tactical Floorplan Minimap!
          const bnd = arenaSystem.getBounds();
          const scale = Math.min((W - pad * 2) / bnd.width, (H - pad * 2) / bnd.length);
          const drawW = bnd.width * scale, drawH = bnd.length * scale;
          const ox = (W - drawW) * 0.5, oz = (H - drawH) * 0.5;
          mmMetrics.minX = bnd.minX; mmMetrics.minZ = bnd.minZ;
          mmMetrics.scale = scale; mmMetrics.ox = ox; mmMetrics.oz = oz;

          // Draw each uniquely shaped room in the winding S/L/U labyrinth!
          if (arenaSystem.getRooms) {
            mmBgCtx.font = 'bold 10px Orbitron, sans-serif';
            mmBgCtx.textAlign = 'center';
            mmBgCtx.textBaseline = 'middle';
            arenaSystem.getRooms().forEach(rm => {
              const rx = ox + (rm.x0 - bnd.minX) * scale;
              const rz = oz + (rm.z0 - bnd.minZ) * scale;
              const rw = (rm.x1 - rm.x0) * scale;
              const rh = (rm.z1 - rm.z0) * scale;
              mmBgCtx.strokeStyle = 'rgba(0, 245, 212, 0.85)';
              mmBgCtx.lineWidth = 1.6;
              mmBgCtx.strokeRect(rx, rz, rw, rh);
              mmBgCtx.fillStyle = 'rgba(226, 232, 240, 0.52)';
              mmBgCtx.fillText(rm.code, rx + rw * 0.5, rz + rh * 0.5);
            });
          }

          arenaSystem.getCoverBoxes().forEach(b => {
            if (b.broken || b.isBlastDoor) return;
            const bx = ox + (b.cx - bnd.minX) * scale;
            const bz = oz + (b.cz - bnd.minZ) * scale;
            mmBgCtx.save();
            mmBgCtx.translate(bx, bz);
            mmBgCtx.rotate(-b.yaw);
            mmBgCtx.fillStyle = b.isBreachWall ? 'rgba(245, 158, 11, 0.85)'
              : (b.isGlass ? 'rgba(56, 189, 248, 0.55)'
              : (b.destructible ? 'rgba(250, 204, 21, 0.50)' : 'rgba(226, 232, 240, 0.36)'));
            mmBgCtx.fillRect(-b.hx * scale, -b.hz * scale, Math.max(1.4, b.hx * 2 * scale), Math.max(1.4, b.hz * 2 * scale));
            mmBgCtx.restore();
          });

          if (arenaSystem.getTeleporters) {
            mmBgCtx.strokeStyle = '#00f5d4';
            mmBgCtx.lineWidth = 1.6;
            arenaSystem.getTeleporters().forEach(tp => {
              mmBgCtx.beginPath(); mmBgCtx.arc(ox + (tp.x1 - bnd.minX) * scale, oz + (tp.z1 - bnd.minZ) * scale, 3.2, 0, Math.PI * 2); mmBgCtx.stroke();
            });
          }
          return;
        }

        const R = arenaSystem ? arenaSystem.ARENA_RADIUS : 220;
        const scale = (W - pad * 2) / (R * 2);
        mmMetrics.minX = -R; mmMetrics.minZ = -R;
        mmMetrics.scale = scale; mmMetrics.ox = pad; mmMetrics.oz = pad;

        // Zero-Background Transparent Circular Perimeter Ring (NO dark opaque fill!)
        mmBgCtx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
        mmBgCtx.lineWidth = 2.5;
        mmBgCtx.beginPath(); mmBgCtx.arc(W * 0.5, H * 0.5, R * scale, 0, Math.PI * 2); mmBgCtx.stroke();

        // Tactical Angled OBB Cover Outlines on Transparent Radar!
        if (arenaSystem) {
          arenaSystem.getCoverBoxes().forEach(b => {
            if (b.broken) return;
            const bx = pad + (b.cx + R) * scale;
            const bz = pad + (b.cz + R) * scale;
            mmBgCtx.save();
            mmBgCtx.translate(bx, bz);
            mmBgCtx.rotate(-b.yaw);
            mmBgCtx.fillStyle = b.destructible ? 'rgba(250, 204, 21, 0.45)' : 'rgba(226, 232, 240, 0.48)';
            mmBgCtx.fillRect(-b.hx * scale, -b.hz * scale, Math.max(2, b.hx * 2 * scale), Math.max(2, b.hz * 2 * scale));
            mmBgCtx.restore();
          });
        }
      }

      let lastMinimapTs = 0;
      function drawMinimap() {
        const now = performance.now();
        const minGap = isMobileDevice ? 58 : 32;
        if (!mmMetrics.dirty && (now - lastMinimapTs) < minGap) return;
        lastMinimapTs = now;
        if (mmMetrics.dirty) rebuildMinimapCache();
        mmCtx.clearRect(0, 0, mmCanvas.width, mmCanvas.height);
        if (fpsSystem && fpsSystem.stage.active) { fpsSystem.stage.drawMini(mmCtx, mmCanvas.width, mmCanvas.height); return; }
        mmCtx.drawImage(mmBgCanvas, 0, 0);

        const toX = x => mmMetrics.ox + (x - mmMetrics.minX) * mmMetrics.scale;
        const toZ = z => mmMetrics.oz + (z - mmMetrics.minZ) * mmMetrics.scale;

        // Draw Battle Royale Blue Zone Safe Circle on Tactical Radar (Urban Warzone only!)
        if (arenaSystem && arenaSystem.getBlueZone && !arenaSystem.isSector8) {
          const bz = arenaSystem.getBlueZone();
          mmCtx.strokeStyle = '#38bdf8';
          mmCtx.lineWidth = 2.2;
          mmCtx.beginPath();
          mmCtx.arc(toX(0), toZ(0), bz.radius * mmMetrics.scale, 0, Math.PI * 2);
          mmCtx.stroke();
        }
        // Sector-8 Live Hydraulic Blast Doors (Red = Locked, Bright Cyan/Green = Unlocked Exit!) & Extraction Pod!
        if (arenaSystem && arenaSystem.isSector8 && arenaSystem.getBlastDoors) {
          arenaSystem.getBlastDoors().forEach(bd => {
            const bx = toX(bd.x), bz = toZ(bd.z);
            const horiz = bd.exitSide === 'N' || bd.exitSide === 'S';
            mmCtx.strokeStyle = bd.unlocked ? '#22c55e' : '#ef4444';
            mmCtx.lineWidth = bd.unlocked ? 3.2 : 2.8;
            mmCtx.beginPath();
            if (horiz) { mmCtx.moveTo(bx - 5.5, bz); mmCtx.lineTo(bx + 5.5, bz); }
            else { mmCtx.moveTo(bx, bz - 5.5); mmCtx.lineTo(bx, bz + 5.5); }
            mmCtx.stroke();
          });
          const ep = arenaSystem.getExtractionPod ? arenaSystem.getExtractionPod() : null;
          if (ep && ep.active) {
            mmCtx.strokeStyle = '#facc15';
            mmCtx.lineWidth = 2.6;
            mmCtx.beginPath(); mmCtx.arc(toX(ep.x), toZ(ep.z), 6.5, 0, Math.PI * 2); mmCtx.stroke();
          }
        }
        // Live Tactical Radar: Jump Pads, Ammo Supplies, Red Enemy Bots & Player View Cone!
        if (arenaSystem && arenaSystem.getJumpPads) {
          mmCtx.strokeStyle = '#00f5d4';
          mmCtx.lineWidth = 1.6;
          arenaSystem.getJumpPads().forEach(jp => {
            mmCtx.beginPath(); mmCtx.arc(toX(jp.x), toZ(jp.z), 4.0, 0, Math.PI * 2); mmCtx.stroke();
          });
        }
        if (fpsSystem && fpsSystem.getRadarData) {
          const rd = fpsSystem.getRadarData();
          // Green ammo/medkit crates
          mmCtx.fillStyle = '#4ade80';
          rd.supplies.forEach(s => { if (s.active) mmCtx.fillRect(toX(s.pos.x) - 2, toZ(s.pos.z) - 2, 4, 4); });
          // Gold rare weapon drops (diamonds)
          mmCtx.fillStyle = '#facc15';
          rd.drops.forEach(d => {
            if (!d.active) return;
            const dx = toX(d.pos.x), dz = toZ(d.pos.z);
            mmCtx.beginPath(); mmCtx.moveTo(dx, dz - 4.5); mmCtx.lineTo(dx + 4.5, dz); mmCtx.lineTo(dx, dz + 4.5); mmCtx.lineTo(dx - 4.5, dz); mmCtx.closePath(); mmCtx.fill();
          });
          // Active Building Breach Objective Pulsing Gold Circle on Minimap!
          const objSite = fpsSystem.getObjectiveSite ? fpsSystem.getObjectiveSite() : null;
          if (objSite) {
            const ox = toX(objSite.x), oz = toZ(objSite.z);
            mmCtx.strokeStyle = '#facc15';
            mmCtx.lineWidth = 2.4;
            mmCtx.beginPath();
            mmCtx.arc(ox, oz, Math.max(7, objSite.r * mmMetrics.scale), 0, Math.PI * 2);
            mmCtx.stroke();
          }
          // All Alive Enemy Combatants on Tactical Radar (Sector-8 highlights active/unlocked room brightest!)
          const radarBots = (rd.worldBots && rd.worldBots.length) ? rd.worldBots : rd.enemies;
          const s8High = (arenaSystem && arenaSystem.isSector8 && fpsSystem.getSector8State) ? fpsSystem.getSector8State().highestUnlockedRoom : 99;
          radarBots.forEach(e => {
            if (!e.alive) return;
            const ex = e.pos ? e.pos.x : e.x;
            const ez = e.pos ? e.pos.z : e.z;
            const lockedRm = arenaSystem && arenaSystem.isSector8 && (e.roomId ?? 0) > s8High;
            mmCtx.fillStyle = e.isHvt ? '#facc15' : (lockedRm ? 'rgba(239, 68, 68, 0.38)' : '#ef4444');
            mmCtx.beginPath(); mmCtx.arc(toX(ex), toZ(ez), e.isHvt ? 3.8 : 2.2, 0, Math.PI * 2); mmCtx.fill();
          });
          // ★3+ Pursuit Cars (Flashing Magenta Squares) & ★5 Boss Gunship (Giant Pulsing Skull/Star Ring!)
          if (combatDirector) {
            const de = combatDirector.getRadarEntities();
            mmCtx.fillStyle = '#f43f5e';
            de.pursuitCars.forEach(pc => {
              if (!pc.alive) return;
              mmCtx.fillRect(toX(pc.pos.x) - 4, toZ(pc.pos.z) - 4, 8, 8);
            });
            if (de.boss && de.boss.alive) {
              const bx = toX(de.boss.pos.x), bz = toZ(de.boss.pos.z);
              mmCtx.strokeStyle = '#facc15'; mmCtx.lineWidth = 2.5;
              mmCtx.beginPath(); mmCtx.arc(bx, bz, 8.5, 0, Math.PI * 2); mmCtx.stroke();
              mmCtx.fillStyle = '#ef4444';
              mmCtx.beginPath(); mmCtx.arc(bx, bz, 4.5, 0, Math.PI * 2); mmCtx.fill();
            }
          }
          // Live Multiplayer Rival Marker (Bright Magenta Diamond on Radar!)
          const rPos = fpsSystem.getRivalRadarPos ? fpsSystem.getRivalRadarPos() : null;
          if (rPos) {
            const rx = toX(rPos.x), rz = toZ(rPos.z);
            mmCtx.fillStyle = '#e879f9';
            mmCtx.beginPath(); mmCtx.moveTo(rx, rz - 6); mmCtx.lineTo(rx + 6, rz); mmCtx.lineTo(rx, rz + 6); mmCtx.lineTo(rx - 6, rz); mmCtx.closePath(); mmCtx.fill();
          }

          // On-foot Player Cyan Marker + View Cone (Pure FPS — NO orange car icon!)
          if (rd.active) {
            const px = toX(rd.pos.x), pz = toZ(rd.pos.z);
            const lookAng = Math.atan2(-Math.cos(rd.yaw), -Math.sin(rd.yaw));
            mmCtx.fillStyle = 'rgba(56, 189, 248, 0.25)';
            mmCtx.beginPath(); mmCtx.moveTo(px, pz); mmCtx.arc(px, pz, 24, lookAng - 0.5, lookAng + 0.5); mmCtx.closePath(); mmCtx.fill();
            mmCtx.fillStyle = '#38bdf8';
            mmCtx.beginPath(); mmCtx.arc(px, pz, 5.2, 0, Math.PI * 2); mmCtx.fill();
            mmCtx.strokeStyle = '#FFFFFF'; mmCtx.lineWidth = 1.8; mmCtx.stroke();
          }
          return;
        }
      }

      renderer.domElement.addEventListener('contextmenu', e => e.preventDefault());

      /* =========================================================
         13. KEYBOARD & MOBILE MULTI-TOUCH CONTROLS (PURE FPS — ZERO DEAD RACING SCREENS!)
         ========================================================= */
      window.addEventListener('keydown', (e) => {
        const code = e.code;
        const activeTag = document.activeElement && document.activeElement.tagName;
        if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;

        // Match Result Overlay Quick Shortcuts: [R] Retry / [ESC] Title!
        const mrOv = document.getElementById('match-result-overlay');
        if (mrOv && mrOv.classList.contains('open')) {
          if (code === 'KeyN' && !e.repeat && !document.getElementById('btn-mr-next').hidden) { e.preventDefault(); nextStage(); return; }
          if (code === 'KeyR' && !e.repeat) {
            e.preventDefault();
            if (fpsSystem && fpsSystem.fps.active) fpsSystem.exitFPS();
            setGameScreen('race');
            return;
          }
          if (code === 'Escape' && !e.repeat) {
            e.preventDefault();
            if (fpsSystem && fpsSystem.fps.active) fpsSystem.exitFPS();
            setGameScreen('title');
            return;
          }
          return;
        }

        if (gameScreen === 'char') { if (!e.repeat && charSelect.key(code)) e.preventDefault(); return; }
        if (ride.active) {
          if (ride.paused && code === 'KeyR' && !e.repeat) { e.preventDefault(); setGameScreen('race'); return; }
          if (ride.key(e)) e.preventDefault(); return;
        }

        if (code === 'Escape') {
          if (gameScreen === 'race' && fpsSystem && fpsSystem.fps.active) {
            if (fpsSystem.fps.armoryOpen) {
              fpsSystem.closeArmory();
              fpsSystem.requestLock();
              return;
            }
            if (fpsSystem.fps.paused) {
              fpsSystem.closePauseMenu();
              fpsSystem.requestLock();
              return;
            }
            if (!fpsSystem.fps.pointerLocked) {
              fpsSystem.openPauseMenu();
              return;
            }
            return;
          }
          if (gameScreen === 'howto' || gameScreen === 'multi') {
            setGameScreen('title');
          } else if (gameScreen === 'race') {
            if (mp.inRace) {
              mp.inRace = false;
              setGameScreen('multi');
            } else {
              setGameScreen('title');
            }
          }
          return;
        }

        if (gameScreen === 'multi') return;

        if (gameScreen === 'howto') {
          if (code === 'Enter' || code === 'Space') { e.preventDefault(); setGameScreen('title'); }
          return;
        }

        if (gameScreen === 'title') {
          if (code === 'Enter' || code === 'Space') {
            e.preventDefault();
            initAudio();
            setGameScreen('char');
          }
          return;
        }

        // 스테이지: [M] 지도·가방. 창이 열려 있을 때 가방 칸 번호는 총, 그다음 번호는 나이프
        if (gameScreen === 'race' && fpsSystem && fpsSystem.stage.active && fpsSystem.fps.active) {
          if (code === 'KeyM' && !e.repeat) { e.preventDefault(); fpsSystem.toggleArmory('map'); return; }
          if (fpsSystem.fps.armoryOpen && /^Digit[1-9]$/.test(code) && Number(code.slice(5)) <= fpsSystem.stage.STAGE.bag + 1 && !e.repeat) { fpsSystem.equipWeapon(Number(code.slice(5)) - 1, false); return; }
        }

        // Pause Menu Shortcuts: [B] Armory / [R] Restart!
        if (gameScreen === 'race' && fpsSystem && fpsSystem.fps.paused) {
          if ((code === 'KeyB' || code === 'Tab') && !e.repeat) { e.preventDefault(); fpsSystem.openArmory(); return; }
          if (code === 'KeyR' && !e.repeat) { e.preventDefault(); fpsSystem.exitFPS(); setGameScreen('race'); return; }
          return;
        }

        // Armory Tab Quick Shortcuts: [1] Weapons / [2] Parts / [3] Gear / [B/Tab] Close!
        if (gameScreen === 'race' && fpsSystem && fpsSystem.fps.armoryOpen) {
          if ((code === 'KeyB' || code === 'Tab') && !e.repeat) { e.preventDefault(); fpsSystem.toggleArmory('bag'); return; }
          if (code === 'Digit1' && !e.repeat) { fpsSystem.setArmoryTab('weapons'); return; }
          if (code === 'Digit2' && !e.repeat) { fpsSystem.setArmoryTab('parts'); return; }
          if (code === 'Digit3' && !e.repeat) { fpsSystem.setArmoryTab('gear'); return; }
          if (code === 'Digit4' && !e.repeat) { fpsSystem.setArmoryTab('skills'); return; }
          return;
        }

        if (code === 'KeyW' || code === 'ArrowUp') keys.up = true;
        if (code === 'KeyS' || code === 'ArrowDown') keys.down = true;
        if (code === 'KeyA' || code === 'ArrowLeft') keys.left = true;
        if (code === 'KeyD' || code === 'ArrowRight') keys.right = true;
        if (code === 'ShiftLeft' || code === 'ShiftRight') keys.drift = true;
        if (code === 'Space') {
          if (gameScreen === 'race' && fpsSystem && fpsSystem.fps.active) {
            e.preventDefault();
            if (!e.repeat) fpsSystem.triggerJump();
          }
          keys.jump = true;
        }

        // Pure FPS Controls: P (3rd-Person), H (Heal), Q (Bullet-Time), V (Dash), C (Slide/Crouch), B (Shop), R (Reload), 1-5 (Weapons), G (Frag), Z (Recon), F (Knife)
        if (gameScreen === 'race' && fpsSystem && fpsSystem.fps.active) {
          if (code === 'KeyG' && !e.repeat) { fpsSystem.throwUtility('frag'); return; }
          if (code === 'KeyZ' && !e.repeat) { fpsSystem.triggerReconPulse(); return; }
          if (code === 'KeyX' && !e.repeat) { fpsSystem.activateUlt(); return; }
          if (code === 'KeyF' && !e.repeat) { fpsSystem.toggleKnife(); return; }
          if (code === 'KeyE' && !e.repeat) { fpsSystem.interact(); return; }
          if (code === 'KeyP' && !e.repeat) {
            fpsSystem.toggleThirdPerson();
            return;
          }
          if (code === 'KeyH' && !e.repeat) {
            fpsSystem.useMedkit();
            return;
          }
          if (code === 'KeyQ' && !e.repeat) {
            fpsSystem.toggleBulletTime();
            return;
          }
          if (code === 'KeyV' && !e.repeat) {
            fpsSystem.triggerDash(keys);
            return;
          }
          if ((code === 'KeyC' || code === 'ControlLeft' || code === 'ControlRight') && !e.repeat) {
            e.preventDefault();
            fpsSystem.toggleCrouch(keys);
            return;
          }
          if ((code === 'KeyB' || code === 'Tab') && !e.repeat) {
            e.preventDefault();
            fpsSystem.toggleArmory('bag');
            return;
          }
          if (code === 'KeyR' && !e.repeat) {
            fpsSystem.startReload();
            return;
          }
          if (code.startsWith('Digit') && !e.repeat) {
            const d = Number(code.replace('Digit', ''));
            if (d >= 1 && d <= 5) {
              fpsSystem.equipWeapon(d - 1, false);
              return;
            }
          }
          return;
        }

        if (code === 'ControlLeft' || code === 'ControlRight') {
          e.preventDefault();
          if (!e.repeat) triggerNitroBoost();
        }
        if (code === 'KeyR') recoverCarToNearestTrack();
      });

      window.addEventListener('keyup', (e) => {
        const code = e.code;
        if (code === 'KeyW' || code === 'ArrowUp') keys.up = false;
        if (code === 'KeyS' || code === 'ArrowDown') keys.down = false;
        if (code === 'KeyA' || code === 'ArrowLeft') keys.left = false;
        if (code === 'KeyD' || code === 'ArrowRight') keys.right = false;
        if (code === 'ShiftLeft' || code === 'ShiftRight') keys.drift = false;
        if (code === 'Space') keys.jump = false;
      });

      // Mobile Touch Controls (bound cleanly, hidden on Desktop)
      const steerPad = document.getElementById('touch-steer-pad');
      const steerL = document.getElementById('steer-left');
      const steerR = document.getElementById('steer-right');
      let steerPointerId = null;

      function updateSteerFromX(clientX) {
        const rect = steerPad.getBoundingClientRect();
        const rel = (clientX - rect.left) / rect.width;
        touchInput.left = rel < 0.48;
        touchInput.right = rel > 0.52;
        steerL.classList.toggle('pressed', touchInput.left);
        steerR.classList.toggle('pressed', touchInput.right);
      }
      function clearSteer() {
        steerPointerId = null;
        touchInput.left = false;
        touchInput.right = false;
        steerL.classList.remove('pressed');
        steerR.classList.remove('pressed');
      }
      steerPad.addEventListener('pointerdown', (e) => {
        e.preventDefault(); initAudio();
        steerPointerId = e.pointerId;
        steerPad.setPointerCapture(e.pointerId);
        updateSteerFromX(e.clientX);
      });
      steerPad.addEventListener('pointermove', (e) => { if (e.pointerId === steerPointerId) updateSteerFromX(e.clientX); });
      steerPad.addEventListener('pointerup', (e) => { if (e.pointerId === steerPointerId) clearSteer(); });
      steerPad.addEventListener('pointercancel', (e) => { if (e.pointerId === steerPointerId) clearSteer(); });
      steerPad.addEventListener('lostpointercapture', clearSteer);

      function bindTouchBtn(id, prop, isTrigger = false) {
        const el = document.getElementById(id);
        const activeIds = new Set();
        const clearBtn = () => {
          activeIds.clear();
          if (!isTrigger) touchInput[prop] = false;
          el.classList.remove('pressed');
        };
        el.addEventListener('pointerdown', (e) => {
          e.preventDefault(); initAudio();
          activeIds.add(e.pointerId);
          el.setPointerCapture(e.pointerId);
          el.classList.add('pressed');
          if (isTrigger) triggerNitroBoost();
          else touchInput[prop] = true;
        });
        const rel = (e) => {
          activeIds.delete(e.pointerId);
          if (activeIds.size === 0) clearBtn();
        };
        el.addEventListener('pointerup', rel);
        el.addEventListener('pointercancel', rel);
        el.addEventListener('lostpointercapture', clearBtn);
      }
      bindTouchBtn('tbtn-brake', 'down');
      bindTouchBtn('tbtn-drift', 'drift');
      bindTouchBtn('tbtn-boost', 'boost', true);

      /* =========================================================
         14. GAME FLOW, 3D GARAGE SHOWCASE & 3D CAR THUMBNAILS
         ========================================================= */
      let gameScreen = 'title'; // 'title' | 'map' | 'car' | 'race'
      let garageCarIdx = 0;
      let garagePreviewBoost = false;
      let garageMorph = 0;
      let garageAngle = 0.55;
      let garagePitch = 0.30;
      let garageDist = 6.8;
      let garageDistTarget = 6.8;
      let garageDragging = false;
      let garageIdleTimer = 0;
      let carThumbUrls = [];

      // Dedicated Photorealistic Underground Penthouse Garage Showroom (GT7 / GTA 6 style)
      const GARAGE_POS = new THREE.Vector3(0, 600, 0);
      const garageStage = new THREE.Group();
      garageStage.position.copy(GARAGE_POS);
      scene.add(garageStage);

      const garageHD = window.ApexCarsHD.buildPhotorealGarage(garageStage, APEX_PBR);
      const gRingMat = garageHD.gRingMat;

      const garageCarSlot = new THREE.Group();
      garageCarSlot.scale.setScalar(1.42);
      garageStage.add(garageCarSlot);

      let garageShownCar = null;
      function showGarageCar(idx) {
        garageCarIdx = ((idx % APEX_CAR_BUILDERS.length) + APEX_CAR_BUILDERS.length) % APEX_CAR_BUILDERS.length;
        if (garageShownCar) garageCarSlot.remove(garageShownCar.group);
        if (!apexCarCache[garageCarIdx]) apexCarCache[garageCarIdx] = APEX_CAR_BUILDERS[garageCarIdx]();
        garageShownCar = apexCarCache[garageCarIdx];
        garageShownCar.body.position.set(0, 0, 0);
        garageShownCar.body.rotation.set(0, 0, 0);
        garageCarSlot.add(garageShownCar.group);
        syncStageInfoUI(garageCarIdx);
      }

      function syncStageInfoUI(idx) {
        const meta = APEX_CAR_META[idx];
        const numEl = document.getElementById('stage-car-num');
        const tierEl = document.getElementById('stage-car-tier');
        const nameEl = document.getElementById('stage-car-name');
        const clsEl = document.getElementById('stage-car-class');
        const tier = TIER_INFO[meta.tier || 1];
        if (numEl) numEl.textContent = `${meta.num} / 10`;
        if (tierEl) {
          tierEl.textContent = tier.label;
          tierEl.className = `tier-badge tier-${tier.key}`;
        }
        if (nameEl) nameEl.textContent = meta.name;
        if (clsEl) clsEl.textContent = `${meta.classTag} · ${meta.powertrain}`;
        const spd = document.getElementById('stat-spd');
        const hdl = document.getElementById('stat-hdl');
        const bst = document.getElementById('stat-bst');
        if (spd) spd.style.width = `${meta.stats.spd}%`;
        if (hdl) hdl.style.width = `${meta.stats.hdl}%`;
        if (bst) bst.style.width = `${meta.stats.bst}%`;
        const spdv = document.getElementById('stat-spd-val');
        const hdlv = document.getElementById('stat-hdl-val');
        const bstv = document.getElementById('stat-bst-val');
        if (spdv) spdv.textContent = meta.stats.spd;
        if (hdlv) hdlv.textContent = meta.stats.hdl;
        if (bstv) bstv.textContent = meta.stats.bst;
        gRingMat.color.setHex(meta.boostColor);
        if (gRingMat.emissive) gRingMat.emissive.setHex(meta.boostColor);
        if (garageHD && garageHD.stripMat) {
          garageHD.stripMat.color.setHex(meta.boostColor);
          garageHD.stripMat.emissive.setHex(meta.boostColor);
        }
        if (garageHD && garageHD.gFillLight) garageHD.gFillLight.color.setHex(meta.boostColor);
      }

      // Register shared car materials so car disposal never frees shared textures/materials
      registerSharedMats(MAT);

      function releaseUnusedCars(keepIdx) {
        for (let i = 0; i < apexCarCache.length; i++) {
          if (i === keepIdx || !apexCarCache[i]) continue;
          const unused = apexCarCache[i];
          if (unused.group.parent) unused.group.parent.remove(unused.group);
          disposeObjectTree(unused.group);
          apexCarCache[i] = null;
        }
      }

      function dataUrlToBlobUrl(dataUrl) {
        try {
          const [head, body] = dataUrl.split(',');
          const mime = (head.match(/:(.*?);/) || [])[1] || 'image/webp';
          const bin = atob(body);
          const buf = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
          return URL.createObjectURL(new Blob([buf], { type: mime }));
        } catch (e) {
          return dataUrl;
        }
      }

      function generateCarThumbnails() {
        const thumbW = 640, thumbH = 360;
        const prevSize = new THREE.Vector2();
        renderer.getSize(prevSize);
        const prevRatio = renderer.getPixelRatio();
        const prevTone = renderer.toneMapping;
        const prevExp = renderer.toneMappingExposure;
        const prevEnc = renderer.outputEncoding;
        const prevShadowAuto = renderer.shadowMap.autoUpdate;
        const prevEnv = scene.environment;

        // Revoke previous blob URLs if re-generated
        carThumbUrls.forEach(u => {
          if (u && u.startsWith('blob:')) URL.revokeObjectURL(u);
        });

        const thumbScene = new THREE.Scene();
        thumbScene.background = new THREE.Color(0x0b1220);
        thumbScene.environment = (envMaps.garage && envMaps.garage.texture) ? envMaps.garage.texture : prevEnv;
        // Balanced studio lighting so metallic clearcoat paint gleams cleanly in thumbnails
        const thHemi = new THREE.HemisphereLight(0xe0ecff, 0x1e293b, 0.72);
        const thKey = new THREE.DirectionalLight(0xfffaf0, 1.05);
        const thRim = new THREE.DirectionalLight(0x38bdf8, 0.65);
        thumbScene.add(thHemi, thKey, thRim);
        const prevConeOp = carSystemHD.headlightConeMat.opacity;
        carSystemHD.headlightConeMat.opacity = 0.0;

        const thCam = new THREE.PerspectiveCamera(32, thumbW / thumbH, 0.1, 60);
        const camDir = new THREE.Vector3(0.72, 0.30, 0.78).normalize();
        const box = new THREE.Box3();
        const meshBox = new THREE.Box3();
        const center = new THREE.Vector3();
        const size = new THREE.Vector3();

        const scratch = document.createElement('canvas');
        scratch.width = thumbW;
        scratch.height = thumbH;
        const sctx = scratch.getContext('2d');

        renderer.setPixelRatio(1);
        renderer.setSize(thumbW, thumbH, false);
        renderer.setViewport(0, 0, thumbW, thumbH);
        renderer.shadowMap.autoUpdate = false;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 0.92;
        renderer.outputEncoding = THREE.sRGBEncoding;

        carThumbUrls = [];
        for (let i = 0; i < APEX_CAR_BUILDERS.length; i++) {
          const meta = APEX_CAR_META[i];
          const tempCar = apexCarCache[i] || APEX_CAR_BUILDERS[i]();
          const prevPos = tempCar.group.position.clone();
          const prevRot = tempCar.group.rotation.clone();
          const prevScale = tempCar.group.scale.clone();

          tempCar.group.position.set(0, 0, 0);
          tempCar.group.rotation.set(0, 0, 0);
          tempCar.group.scale.set(1, 1, 1);
          tempCar.body.position.set(0, 0, 0);
          tempCar.body.rotation.set(0, 0, 0);
          tempCar.flames.forEach(fl => fl.scale.set(0.001, 0.001, 0.001));
          tempCar.update(0.016, 0, 'idle', 0, 0, 0);
          tempCar.group.updateMatrixWorld(true);

          // Exact bounding box across visible non-flame meshes for dead-center framing
          const flameSet = new Set(tempCar.flames);
          box.makeEmpty();
          tempCar.group.traverse(obj => {
            if (!obj.isMesh || !obj.visible || flameSet.has(obj)) return;
            if (obj.parent && flameSet.has(obj.parent)) return;
            meshBox.setFromObject(obj);
            if (isFinite(meshBox.min.x) && isFinite(meshBox.max.x)) box.union(meshBox);
          });
          if (box.isEmpty()) {
            center.set(0, 0.55, 0);
            size.set(2.2, 1.2, 4.6);
          } else {
            box.getCenter(center);
            box.getSize(size);
          }

          // Project car size onto camera axes so every vehicle fills the 16:9 card evenly
          const maxSpan = Math.max(size.x * 1.15, size.z * 0.92, size.y * 1.95);
          const vFov = THREE.MathUtils.degToRad(thCam.fov);
          const hFov = 2 * Math.atan(Math.tan(vFov * 0.5) * thCam.aspect);
          const fitDist = Math.max(
            (maxSpan * 0.56) / Math.tan(Math.min(vFov, hFov) * 0.5),
            size.y * 1.8
          ) * 0.86;

          thCam.position.copy(center).addScaledVector(camDir, fitDist);
          thCam.lookAt(center.x, center.y - size.y * 0.04, center.z);
          thKey.position.set(center.x + 5, center.y + 7, center.z + 6);
          thRim.position.set(center.x - 6, center.y + 3.5, center.z - 5);

          thumbScene.add(tempCar.group);
          renderer.render(thumbScene, thCam);
          thumbScene.remove(tempCar.group);

          sctx.clearRect(0, 0, thumbW, thumbH);
          sctx.drawImage(renderer.domElement, 0, 0, thumbW, thumbH);
          // Subtle color accent strip along bottom edge
          sctx.fillStyle = meta.color;
          sctx.fillRect(0, thumbH - 5, thumbW, 5);
          carThumbUrls.push(dataUrlToBlobUrl(scratch.toDataURL('image/webp', 0.86)));

          if (apexCarCache[i]) {
            tempCar.group.position.copy(prevPos);
            tempCar.group.rotation.copy(prevRot);
            tempCar.group.scale.copy(prevScale);
          } else {
            // Immediately free GPU memory for cars not currently selected
            disposeObjectTree(tempCar.group);
          }
        }

        // Release scratch canvas backing store
        scratch.width = 1;
        scratch.height = 1;
        carSystemHD.headlightConeMat.opacity = prevConeOp;

        renderer.toneMapping = prevTone;
        renderer.toneMappingExposure = prevExp;
        renderer.outputEncoding = prevEnc;
        renderer.shadowMap.autoUpdate = prevShadowAuto;
        renderer.setPixelRatio(prevRatio);
        renderer.setSize(prevSize.x, prevSize.y, false);
        renderer.setViewport(0, 0, prevSize.x, prevSize.y);
      }

      function buildCarThumbStrip() {
        const strip = document.getElementById('car-thumb-strip');
        if (!strip) return;
        strip.innerHTML = '';
        let unownedCount = 0;
        APEX_CAR_META.forEach((meta, i) => {
          const qty = getCarCount(i);
          if (qty <= 0) {
            unownedCount++;
            return;
          }
          const btn = document.createElement('button');
          btn.dataset.carIdx = String(i);
          btn.className = 'car-thumb-card' + (i === selectedCarIdx ? ' active' : '');
          const imgHtml = carThumbUrls[i]
            ? `<img src="${carThumbUrls[i]}" alt="${meta.name}">`
            : `<span style="font-size:12px; color:#94a3b8;">${meta.num}</span>`;
          const tier = TIER_INFO[meta.tier || 1];
          const qtyHtml = qty >= 2 ? `<span class="car-thumb-qty">x${qty}</span>` : '';
          btn.innerHTML = `
        <div class="car-thumb-img-wrap">
          ${imgHtml}
          ${qtyHtml}
          <span class="car-thumb-num">${meta.num}</span>
          <span class="car-thumb-tier" style="color:${tier.color}">${tier.label}</span>
          <span class="car-thumb-boost-tag">BOOST</span>
        </div>
        <div class="car-thumb-name">
          <span class="car-dot" style="background:${meta.color}"></span>
          <span>${meta.short}</span>
        </div>`;

          // Hover / focus -> switch 3D garage car & trigger FULL 3D BOOST MORPH
          const onEnter = () => {
            if (gameScreen !== 'car') return;
            showGarageCar(i);
            garagePreviewBoost = true;
            const bp = document.getElementById('stage-boost-pill');
            if (bp) { bp.classList.add('boosting'); bp.textContent = '부스터 변신 미리보기'; }
          };
          const onLeave = () => {
            garagePreviewBoost = false;
            showGarageCar(selectedCarIdx);
            const bp = document.getElementById('stage-boost-pill');
            if (bp) { bp.classList.remove('boosting'); bp.textContent = '차량에 손을 올려 부스터 미리보기'; }
          };

          btn.addEventListener('mouseenter', onEnter);
          btn.addEventListener('focus', onEnter);
          btn.addEventListener('mouseleave', onLeave);
          btn.addEventListener('blur', onLeave);
          btn.addEventListener('click', () => {
            selectCar(i, false);
            showGarageCar(i);
            saveProfile();
            document.querySelectorAll('.car-thumb-card').forEach(el => {
              el.classList.toggle('active', Number(el.dataset.carIdx) === i);
            });
          });
          strip.appendChild(btn);
        });

        if (unownedCount > 0) {
          const sum = document.createElement('div');
          sum.className = 'car-unowned-summary';
          sum.innerHTML = `<span>미보유 차량</span><strong>${unownedCount}대</strong>`;
          strip.appendChild(sum);
        }
      }

      // Draw crisp track previews on Map Select cards
      function drawMapPreview(key, canvasId) {
        const cv = document.getElementById(canvasId);
        if (!cv) return;
        const ctx = cv.getContext('2d');
        const W = cv.width, H = cv.height;
        ctx.clearRect(0, 0, W, H);
        const p = PRESETS[key];
        if (!p) return;

        const pts = p.points.map(pt => new THREE.Vector3(pt.x, pt.y, pt.z));
        const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
        const samples = [];
        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (let i = 0; i < 120; i++) {
          const pt = curve.getPointAt(i / 120);
          samples.push(pt);
          if (pt.x < minX) minX = pt.x;
          if (pt.x > maxX) maxX = pt.x;
          if (pt.z < minZ) minZ = pt.z;
          if (pt.z > maxZ) maxZ = pt.z;
        }
        const pad = 34;
        const span = Math.max(maxX - minX, maxZ - minZ, 1);
        const scale = Math.min((W - pad * 2) / (maxX - minX || 1), (H - pad * 2) / (maxZ - minZ || 1));
        const ox = (W - (maxX - minX) * scale) * 0.5;
        const oz = (H - (maxZ - minZ) * scale) * 0.5;
        const mx = x => ox + (x - minX) * scale;
        const mz = z => oz + (z - minZ) * scale;

        // Glow backdrop road
        const accent = key === 'city' ? '#00F5D4' : '#FFB703';
        ctx.save();
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        // Main loop
        ctx.setLineDash([]);
        ctx.beginPath();
        samples.forEach((pt, i) => (i === 0 ? ctx.moveTo(mx(pt.x), mz(pt.z)) : ctx.lineTo(mx(pt.x), mz(pt.z))));
        ctx.closePath();
        ctx.strokeStyle = key === 'city' ? 'rgba(0, 245, 212, 0.25)' : 'rgba(255, 183, 3, 0.25)';
        ctx.lineWidth = 14;
        ctx.stroke();
        ctx.strokeStyle = '#F8FAFC';
        ctx.lineWidth = 5;
        ctx.stroke();

        // Start marker
        const st = curve.getPointAt(p.startU || 0);
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(mx(st.x), mz(st.z), 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }

      let toastTimer = null;
      function showToast() {
        // Popups disabled completely for pure immersion!
      }

      function updateAtmosphere() {
        const mode = state.timeMode || 'sunset';
        const isNight = mode === 'night';
        const isSunset = mode === 'sunset';
        const isDay = mode === 'day';
        const isDrive = gameScreen === 'race';

        const fogHex = isDay ? 0x9ec5e6 : (isSunset ? 0xc97f62 : 0x0e1526);
        const bgHex  = isDay ? 0x6ea8df : (isSunset ? 0x663e52 : 0x090f1d);
        scene.fog.color.setHex(fogHex);
        scene.fog.density = gameScreen === 'car'
          ? 0.00001
          : (isDay ? (isDrive ? 0.00019 : 0.00011) : (isSunset ? (isDrive ? 0.00024 : 0.00013) : (isDrive ? 0.00031 : 0.00016)));
        scene.background.setHex(bgHex);

        skyObj.uniforms.uDusk.value = isSunset ? 1.0 : 0.0;
        skyObj.uniforms.uDay.value = isDay ? 1.0 : 0.0;
        skyObj.uniforms.uIsCity.value = 1.0;

        if (groundUniforms && groundUniforms.uTimeOfDay) {
          groundUniforms.uTimeOfDay.value = isDay ? 2.0 : (isSunset ? 1.0 : 0.0);
        }

        postFX.duskFactor = isSunset ? 1.0 : 0.0;
        postFX.exposure = isDay ? 1.0 : (isSunset ? 1.28 : 1.25);
        const baseBloom = isDay ? 0.28 : (isSunset ? 0.44 : 0.62);
        postFX.bloomStrength = gfxQuality === 'ultra' ? baseBloom : baseBloom * 0.72;
        postFX.garageMode = gameScreen === 'car' ? 1.0 : 0.0;

        if (activeArenaImpl === stageArena && gameScreen !== 'car') { // 실내는 시간대와 상관없이 형광등 아래
          scene.fog.color.setHex(0x1b2230); scene.background.setHex(0x0b0e14);
          postFX.duskFactor = 0.15; postFX.exposure = 1.0;
          postFX.bloomStrength = gfxQuality === 'ultra' ? 0.3 : 0.2; const k = window.ApexStages.current().look;
          if (k) { scene.fog.color.setHex(k.fog); scene.background.setHex(k.back); postFX.exposure = k.exposure; postFX.bloomStrength = gfxQuality === 'ultra' ? k.bloom : k.bloom * 0.7; }
        }
        if (activeArenaImpl === rideArena && gameScreen !== 'car') { // 먼지 낀 도심: 안개가 먼 건물을 가린다
          scene.fog.color.setHex(isDay ? 0xc9c3b2 : (isSunset ? 0xd9946a : 0x1a2338)); scene.fog.density = 0.0068;
          postFX.exposure = isDay ? 0.95 : 1.12;
        }
        carSystemHD.headlightConeMat.opacity = (gameScreen === 'car' || isDay) ? 0.0 : (isSunset ? 0.04 : 0.11);
        syncEnvMap();
        const waste = activeArenaImpl === raceArena && gameScreen !== 'car' && gameScreen !== 'char'; setShadowSpan(waste ? 64 : 98);
        if (waste) { // 황무지는 시간대와 상관없이 모래 먼지 낀 해 질 녘
          scene.fog.color.setHex(0xc98a62); scene.background.setHex(0xc98a62); scene.fog.density = raceRun.fog;
          skyObj.uniforms.uDusk.value = 1; skyObj.uniforms.uDay.value = 0; postFX.duskFactor = 0.3; postFX.exposure = 1.0; postFX.bloomStrength = 0.2;
          if (envMaps.dusk && envMaps.dusk.texture) scene.environment = envMaps.dusk.texture;
        }
      }

      function applyTimeOfDay(mode, saveLocal = false) {
        const valid = (mode === 'day' || mode === 'sunset' || mode === 'night') ? mode : 'sunset';
        state.timeMode = valid;
        state.dark = (valid === 'night');
        if (saveLocal) {
          try { localStorage.setItem('apex_time_mode', valid); } catch (e) {}
        }

        document.body.classList.toggle('dark', valid !== 'day');
        const btn = document.getElementById('btn-theme-toggle');
        if (btn) btn.textContent = valid.toUpperCase();

        updateAtmosphere();

        if (valid === 'day') {
          hemiLight.color.setHex(0xCFE8FF);
          hemiLight.groundColor.setHex(0x5B5852);
          hemiLight.intensity = 1.15;
          dirLight.color.setHex(0xFFF6E3);
          dirLight.intensity = 1.75;
          headSpot.intensity = 0.0;
        } else if (valid === 'sunset') {
          hemiLight.color.setHex(0xFFCAA0);
          hemiLight.groundColor.setHex(0x3B2E36);
          hemiLight.intensity = 0.96;
          dirLight.color.setHex(0xFFA962);
          dirLight.intensity = 1.52;
          headSpot.intensity = 1.35;
        } else {
          hemiLight.color.setHex(0x8BB4F8);
          hemiLight.groundColor.setHex(0x161D2A);
          hemiLight.intensity = 0.62;
          dirLight.color.setHex(0xC2D8FF);
          dirLight.intensity = 0.92;
          headSpot.intensity = 4.4;
        }
        if (activeArenaImpl === stageArena) {
          hemiLight.color.setHex(0xE8EEF6); hemiLight.groundColor.setHex(0x5A5148); hemiLight.intensity = 0.5;
          dirLight.color.setHex(0xFFF0D8); dirLight.intensity = 0.55; const k = window.ApexStages.current().look;
          if (k) { hemiLight.color.setHex(k.hemi[0]); hemiLight.groundColor.setHex(k.hemi[1]); hemiLight.intensity = k.hemi[2]; dirLight.color.setHex(k.sun[0]); dirLight.intensity = k.sun[1]; }
        }
        if (activeArenaImpl === raceArena) {
          hemiLight.color.setHex(0xFFD8B0); hemiLight.groundColor.setHex(0x5A3A34); hemiLight.intensity = 0.7;
          dirLight.color.setHex(0xFFCF9A); dirLight.intensity = 1.45; headSpot.intensity = 0;
        }

        if (groundMat.map) groundMat.map.dispose();
        if (groundMat.normalMap) groundMat.normalMap.dispose();
        const gSuite = window.ApexFX.createPhotorealGroundSuite(state.dark, state.track.themeType, isMobileDevice ? 2 : 8);
        groundMat.map = gSuite.map;
        groundMat.normalMap = gSuite.normalMap;
        groundMat.needsUpdate = true;

        if (worldHD && worldHD.setTimeOfDayVisuals) worldHD.setTimeOfDayVisuals(valid);
        if (landmarksHD && landmarksHD.setTimeOfDayVisuals) landmarksHD.setTimeOfDayVisuals(valid);
        mmMetrics.dirty = true;
        renderer.shadowMap.needsUpdate = true;
      }

      function applyTheme(dark) {
        applyTimeOfDay(dark ? 'night' : 'sunset', false);
      }

      const charSelect = window.ApexHeroes.createSelectScreen({
        gunMesh: () => weaponsHD.createPickupMesh(2),
        onBack: () => setGameScreen('title'),
        onConfirm: id => { initAudio(); fpsSystem.heroes.select(id); setGameScreen('race'); }
      });

      // 지금 고른 맵을 만든다
      function buildActiveArena() {
        if (activeArenaImpl === rideArena) { if (physicsWorld) physicsWorld.clearWorld(); rideArena.buildArena({ arenaGroup, stage: window.ApexStages.current() }); }
        else if (activeArenaImpl === raceArena) { if (physicsWorld) physicsWorld.clearWorld(); raceArena.buildArena({ arenaGroup, stage: window.ApexStages.current() }); }
        else if (activeArenaImpl === stageArena) stageArena.buildArena({ arenaGroup, physicsWorld, layout: window.ApexStages.current().map }); // 부를 때마다 새 지도
        else if (activeArenaImpl === sector8Arena) sector8Arena.buildArena({ arenaGroup, physicsWorld });
        else urbanArena.buildArena({ arenaGroup, scale: state.mapScale || 2, physicsWorld });
        mmMetrics.dirty = true; renderer.shadowMap.needsUpdate = true;
      }
      // 차량 스테이지 출격. 걸어 다니는 전투(fpsSystem)는 꺼 두고 ride-run.js 나 race-run.js 가 조작과 화면을 맡는다
      function startRide() {
        const st = window.ApexStages.current(), dep = document.getElementById('fps-deploy-overlay');
        applyTimeOfDay(state.timeMode); buildActiveArena(); fpsSystem.stage.stop(); fpsSystem.buildShootingTargets(); combatDirector.startMatch(); combatDirector.director.wantedLevel = 3;
        document.getElementById('dep-eyebrow').textContent = 'TACTICAL DEPLOYMENT'; document.getElementById('dep-title').textContent = `STAGE ${st.no}`; document.getElementById('dep-sub').textContent = `${st.name} · ${st.goal}`;
        dep.classList.add('active'); fpsSystem.playDeployCue(); setTimeout(() => dep.classList.remove('active'), 1250);
        ride = activeArenaImpl === raceArena ? raceRun : rideRun; ride.start(st); postFX.adsZoom = 0; postFX.prewarm(scene, camera, [...ride.warmList(), arenaGroup]); prevTime = performance.now();
      }
      // 스테이지를 골라 바로 출격한다 (결과 화면의 다음 스테이지)
      function nextStage() {
        const list = window.ApexStages.list(), n = list[list.indexOf(window.ApexStages.current()) + 1]; if (!n || state.mapKind !== 'stage') return;
        if (fpsSystem.fps.active) fpsSystem.exitFPS(); chooseMap('stage', n.no, false); setGameScreen('race');
      }

      let toldStage = 0; // 마지막으로 이야기를 보여 준 스테이지
      function setGameScreen(name, opts = {}) {
        ride.stop(); window.ApexStory.hush();
        if (name === 'char' && activeArenaImpl === raceArena && state.mapKind === 'stage') name = 'race'; // 레이싱에는 총을 든 캐릭터를 고르지 않는다
        if (name === 'race' && !opts.told && state.mapKind === 'stage' && !mp.inRace) { // 처음 들어갈 때만 이야기를 보여 준다. 다시 하기는 바로 출격
          const no = window.ApexStages.current().no, again = gameScreen === 'race' && toldStage === no; toldStage = no;
          if (!again) { window.ApexStory.intro(no, () => setGameScreen('race', { told: true })); return; }
        }
        gameScreen = name;
        state.mode = name === 'race' ? 'drive' : 'editor';
        if (name !== 'race') {
          window._carFireDown = false;
          document.body.classList.remove('in-game');
          if (fpsSystem && fpsSystem.fps.active) fpsSystem.exitFPS();
          if (combatDirector) combatDirector.stopMatch();
          raceCountdown = 0;
          lastCountdownStep = 0;
          hideCountdownVisual();
          if (mp.inRace) {
            mp.inRace = false;
            disposeRivalCar();
          }
          if (fpsSystem && fpsSystem.setMultiplayerMode) fpsSystem.setMultiplayerMode({ active: false });
          const mpHudEl = document.getElementById('hud-mp-score');
          if (mpHudEl) mpHudEl.classList.remove('active');
        }

        document.getElementById('screen-title').classList.toggle('active', name === 'title');
        document.getElementById('screen-map').classList.toggle('active', name === 'map');
        document.getElementById('screen-char').classList.toggle('active', name === 'char');
        if (name === 'char') charSelect.open(fpsSystem.heroes.hero.id);
        document.getElementById('screen-car').classList.toggle('active', name === 'car');
        document.getElementById('screen-howto').classList.toggle('active', name === 'howto');
        const giftEl = document.getElementById('screen-gift');
        if (giftEl) giftEl.classList.toggle('active', name === 'gift');
        const multiEl = document.getElementById('screen-multi');
        if (multiEl) multiEl.classList.toggle('active', name === 'multi');
        document.getElementById('drive-hud').classList.toggle('visible', name === 'race');
        const mmWrap = document.getElementById('hud-minimap');
        if (mmWrap) mmWrap.classList.toggle('visible', name === 'race');
        document.getElementById('touch-controls').classList.toggle('visible', name === 'race' && state.touchUI && isMobileDevice);
        const mpHudRow = document.getElementById('hud-mp-row');
        if (mpHudRow) mpHudRow.style.display = (name === 'race' && mp.inRace) ? '' : 'none';

        if (name === 'gift') {
          renderGiftScreen();
          refreshGiftInbox(true);
        } else if (name === 'multi') {
          renderMultiScreen();
        }

        carGroup.visible = false; // PURE FPS MODE — Cars completely removed!
        garageStage.visible = false;
        updateAtmosphere();
        renderer.shadowMap.needsUpdate = true;

        if (name === 'race') {
          initAudio();
          document.body.classList.add('in-game');
          if (!mp.inRace) mp.wasMpMatch = false;
          if (audio.ready) {
            audio.engGain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.05);
            audio.skidGain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.05);
            audio.boostGain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.05);
          }
          if (fpsSystem) {
            // Slower, rewarding tactical economy: start with 60P (earn M4A1/parts through combat!)
            if ((player.points || 0) < 60) { player.points = 60; saveProfile(); }
            const chosenKind = (mp.inRace && mp.mpMapKind) ? mp.mpMapKind : state.mapKind;
            activeArenaImpl = arenaOf(chosenKind);
            if (isVehicleArena(activeArenaImpl)) { startRide(); updateLobbyPresenceState(); return; }
            applyTimeOfDay(state.timeMode); // 실내(스테이지)와 야외의 조명을 맞춘다
            buildActiveArena();
            fpsSystem.selectHero(fpsSystem.heroes.hero.id); // 멀티플레이처럼 선택 화면을 거치지 않아도 마지막 캐릭터로
            fpsSystem.resetRunState();
            if (activeArenaImpl === stageArena) {
              const sp = stageArena.getPlayerSpawn(); // enterFPS 가 오른쪽으로 3.6m 옮기므로 미리 되돌린다
              fpsSystem.enterFPS(new THREE.Vector3(sp.x - Math.cos(sp.heading) * 3.6, 0, sp.z + Math.sin(sp.heading) * 3.6), sp.heading, 0);
            } else if (activeArenaImpl === sector8Arena && sector8Arena.getPlayerSpawn) {
              const sp = sector8Arena.getPlayerSpawn();
              fpsSystem.enterFPS(new THREE.Vector3(sp.x, sp.y, sp.z), sp.heading, 0);
            } else {
              // Spawn on the outer perimeter edge (comfortably inside initial Blue Zone) facing INWARD toward the city!
              const outerR = arenaSystem ? (arenaSystem.ARENA_RADIUS - 56) : 664;
              fpsSystem.enterFPS(new THREE.Vector3(0, 0, outerR), Math.PI, 0);
            }
            // 투입 화면이 덮고 있는 동안 전투에서 처음 나올 셰이더와 모델을 GPU 에 올려 둔다
            postFX.prewarm(scene, camera, [...fpsSystem.warmTargets(), ...(activeArenaImpl === stageArena ? arenaGroup.children.filter(o => o.isGroup) : [])]);
            // Tactical 1.25s Deploy Briefing Curtain!
            const depOv = document.getElementById('fps-deploy-overlay');
            if (depOv) {
              const isS8Now = activeArenaImpl === sector8Arena;
              const eb = document.getElementById('dep-eyebrow');
              const tt = document.getElementById('dep-title');
              const sb = document.getElementById('dep-sub');
              if (eb) eb.textContent = mp.inRace ? 'ONLINE 2P DEPLOYMENT' : 'TACTICAL DEPLOYMENT';
              if (tt) tt.textContent = isS8Now ? 'SECTOR-8 LABYRINTH' : `URBAN WARZONE ${state.mapScale === 4 ? '4×' : '2×'}`;
              if (sb) sb.textContent = mp.inRace
                ? (mp.fpsMode === 'pve' ? 'PVE 처치 경쟁 — 제한 시간 내 더 많은 적을 사살하라' : '1:1 실제 결투 — 상대를 제압하고 라운드를 선점하라')
                : (isS8Now ? '8개 구역 랜덤 미션 돌파 · 7대 기믹 활용 · 최종 30초 탈출' : `${state.mapScale === 4 ? 400 : 200}명 전장 투입 · 자기장 생존 · 최종 건십 보스 제압`);
              if (activeArenaImpl === stageArena) {
                const st = fpsSystem.stage.STAGE;
                if (tt) tt.textContent = `STAGE ${st.no}`;
                if (sb) sb.textContent = stageArena.isTrail ? st.goal : `${st.name} · 방을 돌파하고 ${st.boss.name}을 처치하라`;
              }
              depOv.classList.add('active');
              if (fpsSystem.playDeployCue) fpsSystem.playDeployCue();
              setTimeout(() => { depOv.classList.remove('active'); }, 1250);
            }
          }
          if (combatDirector) combatDirector.startMatch();
          raceCountdown = 0;
          lastCountdownStep = 0;
          hideCountdownVisual();
        } else {
          if (audio.ready) {
            audio.engGain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.05);
            audio.skidGain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.05);
            audio.boostGain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.05);
          }
        }
        updateLobbyPresenceState();
      }

      function loadPreset(key, silent = false) {
        const safeKey = PRESETS[key] ? key : 'city';
        const p = PRESETS[safeKey];
        if (!p) return;
        state.presetKey = safeKey;
        state.track.name = p.name;
        state.track.themeType = p.themeType;
        state.track.width = p.width;
        state.track.startU = p.startU;
        state.track.points = p.points.map(pt => ({ x: pt.x, y: pt.y, z: pt.z }));
        state.track.pads = p.pads.map(pd => ({ type: pd.type, u: pd.u }));

        if (groundMat.map) groundMat.map.dispose();
        if (groundMat.normalMap) groundMat.normalMap.dispose();
        const gSuite = window.ApexFX.createPhotorealGroundSuite(state.dark, p.themeType, isMobileDevice ? 2 : 8);
        groundMat.map = gSuite.map;
        groundMat.normalMap = gSuite.normalMap;
        groundMat.needsUpdate = true;

        rebuildTrack();
        // Switch playable world cleanly to the Circular Tactical Arena (R=220m with Cover & Fence!)
        trackGroup.visible = false;
        padGroup.visible = false;
        sceneryGroup.visible = false;
        decoGroup.visible = false;
        groundMesh.visible = false;
        buildActiveArena();
        if (fpsSystem) fpsSystem.buildShootingTargets();
        updateAtmosphere();
        mmMetrics.dirty = true;
        renderer.shadowMap.needsUpdate = true;

        if (!silent) showToast(`${p.name} 선택!`);
      }

      // Global Utility Buttons
      const gfxBtnEl = document.getElementById('btn-gfx-toggle');
      if (gfxBtnEl) {
        gfxBtnEl.addEventListener('click', () => {
          const order = ['ultra', 'high', 'fast'];
          const next = order[(order.indexOf(gfxQuality) + 1) % order.length];
          setGfxManual();
          applyGraphicsQuality(next, false);
        });
      }
      document.getElementById('btn-theme-toggle').addEventListener('click', () => {
        const order = ['sunset', 'day', 'night'];
        const next = order[(order.indexOf(state.timeMode) + 1) % order.length];
        applyTimeOfDay(next, true);
        const labelMap = { sunset: '골든아워 노을 (SUNSET)', day: '한낮 마이애미 (DAY)', night: '도시 야경 (NIGHT)' };
        showToast(`시간대: ${labelMap[next]}`);
        saveProfile();
      });
        const armoryOpenBtn = document.getElementById('btn-open-armory');
        if (armoryOpenBtn) armoryOpenBtn.addEventListener('click', () => { if (fpsSystem) fpsSystem.toggleArmory(); });
        const armoryCloseBtn = document.getElementById('btn-close-armory');
        if (armoryCloseBtn) armoryCloseBtn.addEventListener('click', () => { if (fpsSystem) fpsSystem.toggleArmory(); });
        window._carFireDown = false;
        window.addEventListener('mousedown', e => {
          if (e.button === 0 && gameScreen === 'race' && !ride.active && (!fpsSystem || !fpsSystem.fps.active)) {
            if (e.target && e.target.closest && e.target.closest('button, #global-utils, #match-result-overlay')) return;
            window._carFireDown = true;
          }
        });
        window.addEventListener('mouseup', e => { if (e.button === 0) window._carFireDown = false; });

        const retryBtn = document.getElementById('btn-mr-retry');
        if (retryBtn) retryBtn.addEventListener('click', () => {
          if (fpsSystem && fpsSystem.fps.active) fpsSystem.exitFPS();
          setGameScreen('race');
        });
        document.getElementById('btn-mr-next').addEventListener('click', nextStage);
        const mrMenuBtn = document.getElementById('btn-mr-menu');
        if (mrMenuBtn) mrMenuBtn.addEventListener('click', () => {
          if (fpsSystem && fpsSystem.fps.active) fpsSystem.exitFPS();
          if (weaponsHD && weaponsHD.renderWeaponPreviews) weaponsHD.renderWeaponPreviews(renderer);
        setGameScreen('title');
        });
        const driveExitCarBtn = document.getElementById('btn-drive-exit-car');
        if (driveExitCarBtn) driveExitCarBtn.addEventListener('click', () => {
          if (gameScreen === 'race' && fpsSystem && !fpsSystem.fps.active) {
            car.speed *= 0.25;
            document.getElementById('drive-hud').classList.remove('visible');
            document.getElementById('touch-controls').classList.remove('visible');
            fpsSystem.enterFPS(carGroup.position, car.heading);
          }
        });
        const exitFpsBtn = document.getElementById('btn-exit-fps');
        if (exitFpsBtn) exitFpsBtn.addEventListener('click', () => {
          if (fpsSystem && fpsSystem.openPauseMenu) {
            if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
            fpsSystem.openPauseMenu();
          } else {
            setGameScreen('title');
          }
        });

        // Full-Screen Tactical Pause & Settings Wiring!
        function syncPauseSettingsUI() {
          const sensSl = document.getElementById('opt-sens-slider');
          const sensV = document.getElementById('opt-sens-val');
          const fovSl = document.getElementById('opt-fov-slider');
          const fovV = document.getElementById('opt-fov-val');
          if (fpsSystem && sensSl && sensV) {
            sensSl.value = String(fpsSystem.fps.mouseSens || 1.0);
            sensV.textContent = `${Number(fpsSystem.fps.mouseSens || 1.0).toFixed(2)}×`;
          }
          if (fpsSystem && fovSl && fovV) {
            fovSl.value = String(fpsSystem.fps.baseFov || 68);
            fovV.textContent = `${fpsSystem.fps.baseFov || 68}°`;
          }
          const pg = document.getElementById('btn-pause-gfx');
          const ps = document.getElementById('btn-pause-sfx');
          const pt = document.getElementById('btn-pause-time');
          if (pg) pg.textContent = `그래픽: ${gfxQuality.toUpperCase()}`;
          if (ps) ps.textContent = `사운드: ${state.soundOn ? 'ON' : 'OFF'}`;
          if (pt) pt.textContent = `시간대: ${(state.timeMode || 'sunset').toUpperCase()}`;
        }
        syncPauseSettingsUI();

        const pResume = document.getElementById('btn-pause-resume');
        if (pResume) pResume.addEventListener('click', () => { if (ride.active) { ride.resume(); return; } if (fpsSystem) { fpsSystem.closePauseMenu(); fpsSystem.requestLock(); } });
        const pArmory = document.getElementById('btn-pause-armory');
        if (pArmory) pArmory.addEventListener('click', () => { if (fpsSystem) fpsSystem.openArmory(); });
        const pRetry = document.getElementById('btn-pause-retry');
        if (pRetry) pRetry.addEventListener('click', () => { if (fpsSystem && fpsSystem.fps.active) fpsSystem.exitFPS(); setGameScreen('race'); });
        const pMenu = document.getElementById('btn-pause-menu');
        if (pMenu) pMenu.addEventListener('click', () => { if (fpsSystem && fpsSystem.fps.active) fpsSystem.exitFPS(); setGameScreen('title'); });

        const sensSlider = document.getElementById('opt-sens-slider');
        if (sensSlider) sensSlider.addEventListener('input', () => {
          if (fpsSystem) fpsSystem.setMouseSensitivity(sensSlider.value);
          syncPauseSettingsUI();
        });
        const fovSlider = document.getElementById('opt-fov-slider');
        if (fovSlider) fovSlider.addEventListener('input', () => {
          if (fpsSystem) fpsSystem.setBaseFov(fovSlider.value);
          syncPauseSettingsUI();
        });
        const pGfx = document.getElementById('btn-pause-gfx');
        if (pGfx) pGfx.addEventListener('click', () => {
          const order = ['ultra', 'high', 'fast'];
          setGfxManual();
          applyGraphicsQuality(order[(order.indexOf(gfxQuality) + 1) % order.length], false);
          syncPauseSettingsUI();
        });
        const pSfx = document.getElementById('btn-pause-sfx');
        if (pSfx) pSfx.addEventListener('click', () => {
          state.soundOn = !state.soundOn;
          const b = document.getElementById('btn-sound-toggle');
          if (b) b.textContent = state.soundOn ? 'SFX ON' : 'SFX OFF';
          if (audio.ready) audio.master.gain.value = state.soundOn ? 0.35 : 0;
          saveProfile();
          syncPauseSettingsUI();
        });
        const pTime = document.getElementById('btn-pause-time');
        if (pTime) pTime.addEventListener('click', () => {
          const order = ['sunset', 'day', 'night'];
          applyTimeOfDay(order[(order.indexOf(state.timeMode) + 1) % order.length], true);
          saveProfile();
          syncPauseSettingsUI();
        });

        // 메뉴 단추 소리. 자기 소리가 따로 있는 단추(일시정지·무기고 등)와 겹쳐도 거슬리지 않게 작게 낸다
        document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('button, .btn, [role="button"]'); if (b && !b.disabled && state.soundOn && audio.ready && fpsSystem) fpsSystem.sfx.sample('tap', { gain: 0.4, spread: 0.02 }); }, true);
        window.ApexTouch.wire(() => fpsSystem); // 휴대폰 조작 (touch-controls.js)
        const miniEl = document.getElementById('hud-minimap'); // 미니맵을 누르면 전체 지도
        if (miniEl) miniEl.addEventListener('click', () => { if (fpsSystem && fpsSystem.stage.active && fpsSystem.fps.active) fpsSystem.toggleArmory('map'); });
        const panelClose = document.getElementById('btn-stage-close');
        if (panelClose) panelClose.addEventListener('click', () => { if (fpsSystem && fpsSystem.fps.armoryOpen) fpsSystem.toggleArmory(); });
        document.getElementById('btn-sound-toggle').addEventListener('click', () => {
        state.soundOn = !state.soundOn;
        document.getElementById('btn-sound-toggle').textContent = state.soundOn ? 'SFX ON' : 'SFX OFF';
        if (audio.ready) audio.master.gain.value = state.soundOn ? 0.35 : 0;
        saveProfile();
      });

      // =========================================================
      // SUPABASE NICKNAME LOGIN & AUTO-SAVE
      // =========================================================
      const SUPABASE_URL = 'https://hwettiyjbvcssxhbiwnj.supabase.co';
      const SUPABASE_KEY = 'sb_publishable_Wrnz9RqJnP1MuBseV_gKMw_reMC3wj-';
      const STORAGE_NICK_KEY = 'apex_circuit_nickname';
      const LOCAL_GIFTS_KEY = 'apex_local_gifts';
      const GIFT_POINTS_MAX = 10000;
      const MULTI_DRAW_UNLOCK_COST = 500;
      const MULTI_DRAW_COST = 950;
      const MULTI_DRAW_50_COST = 4500;
      const MULTI_DRAW_100_COST = 8500;
      const MASON_SECRET_GIFT_AMT = 68;
      const MASON_SECRET_VC_REWARD = 5000000000;
      const VC_POINT_PACKS = [
        { pts: 1000, cost: 100, label: 'STARTER' },
        { pts: 10000, cost: 900, label: 'RALLY' },
        { pts: 100000, cost: 8000, label: 'TURBO' },
        { pts: 1000000, cost: 75000, label: 'HYPER' }
      ];
      const VC_CAR_PRICES = { 1: 50000, 2: 250000, 3: 1000000, 4: 5000000 };

      const sbClient = (window.supabase && window.supabase.createClient)
        ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
        : null;

      const player = {
        nickname: null,
        totalLaps: 0,
        points: 0,
        vCurrency: 0,
        multiDrawUnlocked: false,
        carCounts: { 0: 1 },
        ownedCars: [0], // Derived from carCounts (count > 0)
        friends: [],
        bestCity: null,
        bestCountry: null
      };

      // =========================================================
      // 2P REAL-TIME MULTIPLAYER & FRIENDS (SUPABASE REALTIME + LOCAL BC)
      // =========================================================
      const localRt = (typeof BroadcastChannel !== 'undefined') ? new BroadcastChannel('apex_local_rt') : null;
      const mpRivalGroup = new THREE.Group();
      scene.add(mpRivalGroup);
      const mp = {
        clientId: `c_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
        seenHits: new Set(),
        fpsMode: 'duel',
        maxRounds: 3,
        round: 1,
        myWins: 0,
        rivalWins: 0,
        rivalKills: 0,
        rivalHp: 100,
        tab: 'room',
        lobbyChan: null,
        roomChan: null,
        onlineUsers: new Set(),
        roomCode: null,
        isHost: false,
        hostNick: '',
        guestNick: '',
        mapKey: 'city',
        tierFilter: 1, // 1=COMMON, 2=RARE, 3=EPIC, 4=MYTHIC
        hostCarIdx: 0,
        guestCarIdx: 0,
        myCarIdx: 0,
        inRace: false,
        finished: false,
        rivalFinished: false,
        lastPosSend: 0,
        pendingInvite: null,
        inviteTimer: null,
        rival: {
          active: false,
          nick: '',
          carIdx: 0,
          meshObj: null,
          labelSprite: null,
          x: 0, y: 0, z: 0,
          tx: 0, ty: 0, tz: 0,
          h: 0, th: 0,
          da: 0, tda: 0,
          p: 0, tp: 0,
          r: 0, tr: 0,
          spd: 0, bst: false,
          morph: 0,
          lap: 1, u: 0
        }
      };

      function getTierCars(tierNum) {
        const list = [];
        APEX_CAR_META.forEach((m, i) => {
          if ((m.tier || 1) === Number(tierNum)) list.push(i);
        });
        return list.length ? list : [0];
      }

      function pickDefaultCarForTier(tierNum) {
        const list = getTierCars(tierNum);
        const ownedInTier = list.find(idx => isCarOwned(idx));
        return ownedInTier != null ? ownedInTier : list[0];
      }

      function normalizeFriends(arr) {
        const seen = new Set();
        const out = [];
        if (Array.isArray(arr)) {
          arr.forEach(n => {
            const s = String(n || '').trim().slice(0, 20);
            const low = s.toLowerCase();
            if (s.length >= 2 && !seen.has(low) && (!player.nickname || low !== player.nickname.toLowerCase())) {
              seen.add(low);
              out.push(s);
            }
          });
        }
        return out;
      }

      function disposeRivalCar() {
        mp.rival.active = false;
        while (mpRivalGroup.children.length > 0) {
          const ch = mpRivalGroup.children[0];
          mpRivalGroup.remove(ch);
          if (ch.material && ch.material.map) ch.material.map.dispose();
          disposeObjectTree(ch);
        }
        mp.rival.meshObj = null;
        mp.rival.labelSprite = null;
      }

      function createRivalNameSprite(nick) {
        const cv = document.createElement('canvas');
        cv.width = 256; cv.height = 64;
        const ctx = cv.getContext('2d');
        ctx.fillStyle = 'rgba(10, 16, 32, 0.82)';
        ctx.strokeStyle = '#E879F9';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(8, 10, 240, 44, 22) : ctx.rect(8, 10, 240, 44);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 24px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(nick || 'RIVAL').slice(0, 14), 128, 33);
        const tex = new THREE.CanvasTexture(cv);
        const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
        const sp = new THREE.Sprite(mat);
        sp.scale.set(4.8, 1.2, 1);
        sp.position.set(0, 3.6, 0);
        return sp;
      }

      function spawnRivalCar(carIdx, nick, latOffset) {
        disposeRivalCar();
        const idx = Math.max(0, Math.min(APEX_CAR_BUILDERS.length - 1, Number(carIdx) || 0));
        const built = APEX_CAR_BUILDERS[idx]();
        built.group.scale.set(APEX_CAR_SCALE, APEX_CAR_SCALE, APEX_CAR_SCALE);
        built.flames.forEach(fl => fl.scale.set(0.001, 0.001, 0.001));
        mpRivalGroup.add(built.group);
        const label = createRivalNameSprite(nick);
        mpRivalGroup.add(label);

        const info = getSampleAtU(state.track.startU);
        const yaw = Math.atan2(info.tan.x, info.tan.z);
        const sx = info.pos.x + info.right.x * latOffset;
        const sy = info.pos.y;
        const sz = info.pos.z + info.right.z * latOffset;

        Object.assign(mp.rival, {
          active: true, nick: nick || 'RIVAL', carIdx: idx,
          meshObj: built, labelSprite: label,
          x: sx, y: sy, z: sz, tx: sx, ty: sy, tz: sz,
          h: yaw, th: yaw, da: 0, tda: 0, p: 0, tp: 0, r: 0, tr: 0,
          spd: 0, bst: false, morph: 0, lap: 1, u: state.track.startU
        });
        mpRivalGroup.position.set(sx, sy, sz);
        mpRivalGroup.rotation.set(0, yaw, 0, 'YXZ');
      }

      function angleLerp(a, b, t) {
        let d = b - a;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        return a + d * t;
      }

      function updateMultiplayerRace(dt, tSec) {
        if (!mp.inRace) return;
        const now = performance.now();
        if (now - mp.lastPosSend >= 40) {
          mp.lastPosSend = now;
          broadcastRoom('mp_pos', {
            nick: player.nickname,
            x: Number(car.x.toFixed(2)),
            y: Number(car.y.toFixed(2)),
            z: Number(car.z.toFixed(2)),
            h: Number(car.heading.toFixed(3)),
            da: Number(car.driftAngle.toFixed(3)),
            p: Number(car.pitch.toFixed(3)),
            r: Number(car.roll.toFixed(3)),
            spd: Number(car.speed.toFixed(1)),
            bst: car.activeBoostTimer > 0,
            lap: car.lap,
            u: Number(car.lastU.toFixed(4)),
            carIdx: mp.myCarIdx
          });
        }
        if (mp.rival.active && mp.rival.meshObj) {
          const k = 1 - Math.exp(-16 * dt);
          mp.rival.x += (mp.rival.tx - mp.rival.x) * k;
          mp.rival.y += (mp.rival.ty - mp.rival.y) * k;
          mp.rival.z += (mp.rival.tz - mp.rival.z) * k;
          mp.rival.h = angleLerp(mp.rival.h, mp.rival.th, k);
          mp.rival.da += (mp.rival.tda - mp.rival.da) * k;
          mp.rival.p += (mp.rival.tp - mp.rival.p) * k;
          mp.rival.r += (mp.rival.tr - mp.rival.r) * k;

          mpRivalGroup.position.set(mp.rival.x, mp.rival.y, mp.rival.z);
          mpRivalGroup.rotation.order = 'YXZ';
          mpRivalGroup.rotation.set(mp.rival.p, mp.rival.h + mp.rival.da, mp.rival.r);

          const tm = mp.rival.bst ? 1 : 0;
          mp.rival.morph += (tm - mp.rival.morph) * Math.min(1, dt * 6);
          mp.rival.meshObj.update(dt, tSec, mp.rival.bst ? 'boost' : 'idle', mp.rival.morph, 0, Math.abs(mp.rival.spd) * 0.42);
          mp.rival.meshObj.flames.forEach((fl, i) => {
            if (mp.rival.morph > 0.12) {
              const flick = 0.85 + Math.sin(tSec * 46 + i * 1.7) * 0.2;
              fl.scale.set(mp.rival.morph * flick, mp.rival.morph * flick, mp.rival.morph * (0.9 + flick * 0.35));
            } else {
              fl.scale.set(0.001, 0.001, 0.001);
            }
          });

          // Soft side-by-side bump when two cars touch on the same road
          const dx = car.x - mp.rival.x, dz = car.z - mp.rival.z;
          const distSq = dx * dx + dz * dz;
          if (distSq > 0.01 && distSq < 9.2 && Math.abs(car.y - mp.rival.y) < 2.2) {
            const info = getContinuousTrackInfo(car.x, car.z, car.lastTrackIdx);
            if (info) {
              const pushSign = (dx * info.right.x + dz * info.right.z) >= 0 ? 1 : -1;
              car.wallBounceVel = pushSign * 11;
            }
          }

          // Live 1ST / 2ND HUD readout
          const myRelU = (((car.lastU - state.track.startU) % 1) + 1) % 1;
          const rvRelU = (((mp.rival.u - state.track.startU) % 1) + 1) % 1;
          const myProg = car.lap + myRelU;
          const rvProg = mp.rival.lap + rvRelU;
          const posEl = document.getElementById('val-mp-pos');
          const rvEl = document.getElementById('val-mp-rival');
          if (posEl) posEl.textContent = myProg >= rvProg ? '1ST' : '2ND';
          if (rvEl) rvEl.textContent = `VS ${mp.rival.nick}`;
        }
      }

      function updateLobbyPresenceState() {
        if (!mp.lobbyChan || !player.nickname) return;
        try {
          mp.lobbyChan.track({
            nick: player.nickname,
            screen: gameScreen,
            room: mp.roomCode || ''
          });
        } catch (e) {}
      }

      function syncPresencePill() {
        const pill = document.getElementById('mp-presence-pill');
        if (pill) {
          const on = !!player.nickname && (!!mp.lobbyChan || !!localRt);
          pill.classList.toggle('online', on);
          pill.textContent = on ? `ONLINE (${mp.onlineUsers.size})` : 'OFFLINE';
        }
        const badge = document.getElementById('mp-online-count');
        if (badge) {
          const onlineFriends = player.friends.filter(f => mp.onlineUsers.has(f.toLowerCase())).length;
          badge.textContent = String(onlineFriends);
        }
      }

      function showGlobalInviteBanner(inv) {
        if (!inv || !inv.roomCode || !player.nickname) return;
        if (String(inv.to || '').toLowerCase() !== player.nickname.toLowerCase()) return;
        mp.pendingInvite = inv;
        const mapName = '도시 나이트';
        const tierLabel = (TIER_INFO[inv.tierFilter || 1] || TIER_INFO[1]).label;
        const msgEl = document.getElementById('mp-inv-msg');
        if (msgEl) msgEl.textContent = `${inv.from}님이 멀티 방(${inv.roomCode})에 초대했습니다 (${mapName} / ${tierLabel} 전용)`;
        const banner = document.getElementById('mp-invite-banner');
        if (banner) banner.classList.add('show');
        playGachaRevealFanfare(2);
        clearTimeout(mp.inviteTimer);
        mp.inviteTimer = setTimeout(() => {
          if (banner) banner.classList.remove('show');
        }, 25000);
      }

      function connectGlobalLobby() {
        disconnectGlobalLobby();
        if (!player.nickname) { syncPresencePill(); return; }
        mp.onlineUsers.add(player.nickname.toLowerCase());
        if (sbClient) {
          const chan = sbClient.channel('apex-lobby', {
            config: { presence: { key: player.nickname.toLowerCase() }, broadcast: { self: false } }
          });
          chan.on('presence', { event: 'sync' }, () => {
            const st = chan.presenceState();
            const set = new Set();
            Object.keys(st).forEach(k => set.add(k.toLowerCase()));
            mp.onlineUsers = set;
            syncPresencePill();
            if (gameScreen === 'multi') renderMultiScreen();
          });
          chan.on('broadcast', { event: 'mp_invite' }, ({ payload }) => {
            showGlobalInviteBanner(payload);
          });
          chan.subscribe(status => {
            if (status === 'SUBSCRIBED') {
              updateLobbyPresenceState();
              syncPresencePill();
            }
          });
          mp.lobbyChan = chan;
        }
        syncPresencePill();
      }

      function disconnectGlobalLobby() {
        if (mp.lobbyChan && sbClient) {
          try { sbClient.removeChannel(mp.lobbyChan); } catch (e) {}
        }
        mp.lobbyChan = null;
        mp.onlineUsers.clear();
        syncPresencePill();
      }

      function broadcastLobbyInvite(payload) {
        if (mp.lobbyChan) {
          mp.lobbyChan.send({ type: 'broadcast', event: 'mp_invite', payload });
        }
        if (localRt) {
          localRt.postMessage({ scope: 'lobby', event: 'mp_invite', payload });
        }
      }

      function broadcastRoom(event, payload) {
        if (!mp.roomCode) return;
        const msg = { ...payload, cid: mp.clientId, roomCode: mp.roomCode };
        if (mp.roomChan) {
          mp.roomChan.send({ type: 'broadcast', event, payload: msg });
        }
        if (localRt) {
          localRt.postMessage({ scope: 'room', roomCode: mp.roomCode, event, payload: msg });
        }
      }

      function handleRoomEvent(event, p) {
        if (!p || !mp.roomCode || p.roomCode !== mp.roomCode) return;
        // Filter ONLY by unique per-tab clientId so even 2 tabs with same nickname or guest still register PvP hits!
        if (p.cid && p.cid === mp.clientId) return;
        if (!p.cid && p.nick && player.nickname && p.nick.toLowerCase() === player.nickname.toLowerCase()) return;

        if (event === 'room_hello') {
          if (mp.isHost) {
            mp.guestNick = p.nick;
            broadcastRoom('room_sync', {
              nick: player.nickname,
              hostNick: mp.hostNick,
              guestNick: mp.guestNick,
              fpsMode: mp.fpsMode || 'duel',
              mpMapKind: mp.mpMapKind || 'urban',
              maxRounds: mp.maxRounds || 3
            });
            renderMultiScreen();
          }
        } else if (event === 'room_sync') {
          mp.hostNick = p.hostNick || mp.hostNick;
          mp.guestNick = p.guestNick || mp.guestNick;
          if (p.fpsMode) mp.fpsMode = p.fpsMode;
          if (p.mpMapKind) mp.mpMapKind = p.mpMapKind;
          if (p.maxRounds) mp.maxRounds = Number(p.maxRounds) || 3;
          renderMultiScreen();
        } else if (event === 'room_start') {
          mp.fpsMode = p.fpsMode || mp.fpsMode || 'duel';
          mp.mpMapKind = p.mpMapKind || mp.mpMapKind || 'urban';
          mp.maxRounds = Number(p.maxRounds) || mp.maxRounds || 3;
          startMultiplayerRaceNow();
        } else if (event === 'mp_fps_state') {
          if (mp.inRace && fpsSystem) {
            fpsSystem.updateRivalNetState(p);
            mp.rivalKills = Number(p.kills) || 0;
            mp.rivalHp = Number(p.hp) ?? 100;
            // Guaranteed-Delivery PvP Damage Reconciliation: if any mp_fps_hit packet was dropped by network, apply exact missing damage immediately!
            if (mp.fpsMode !== 'pve' && Number(p.round) === (mp.round || 1) && typeof p.dmgDealt === 'number') {
              const missing = p.dmgDealt - (mp.appliedRivalDmg || 0);
              if (missing > 0) {
                mp.appliedRivalDmg = p.dmgDealt;
                const prevInv = fpsSystem.fps.dashInvuln;
                fpsSystem.fps.dashInvuln = 0;
                fpsSystem.damagePlayer(missing, performance.now() * 0.001);
                fpsSystem.fps.dashInvuln = prevInv;
              }
            }
            syncMpScoreHud();
          }
        } else if (event === 'mp_fps_shot') {
          if (mp.inRace && fpsSystem && p.origin && p.dir) {
            fpsSystem.spawnRivalShot(p.origin, p.dir, p.sfxType || 'ar');
          }
        } else if (event === 'mp_fps_hit') {
          if (mp.inRace && mp.fpsMode !== 'pve' && fpsSystem) {
            if (p.hitId) {
              if (mp.seenHits.has(p.hitId)) return;
              mp.seenHits.add(p.hitId);
              if (mp.seenHits.size > 200) mp.seenHits.clear();
            }
            const dmgVal = Number(p.dmg) || 25;
            if (typeof p.dmgDealt === 'number' && Number(p.round) === (mp.round || 1)) {
              const delta = p.dmgDealt - (mp.appliedRivalDmg || 0);
              if (delta <= 0) return;
              mp.appliedRivalDmg = p.dmgDealt;
              const prevInv = fpsSystem.fps.dashInvuln;
              fpsSystem.fps.dashInvuln = 0;
              fpsSystem.damagePlayer(delta, performance.now() * 0.001);
              fpsSystem.fps.dashInvuln = prevInv;
            } else {
              mp.appliedRivalDmg = (mp.appliedRivalDmg || 0) + dmgVal;
              const prevInv = fpsSystem.fps.dashInvuln;
              fpsSystem.fps.dashInvuln = 0;
              fpsSystem.damagePlayer(dmgVal, performance.now() * 0.001);
              fpsSystem.fps.dashInvuln = prevInv;
            }
            broadcastRoom('mp_fps_state', { nick: player.nickname, ...fpsSystem.getPlayerNetState(), dmgDealt: mp.myDmgDealt || 0, round: mp.round || 1 });
          }
        } else if (event === 'mp_fps_dead') {
          if (mp.inRace && mp.fpsMode !== 'pve') {
            advanceMpRound(true);
          }
        } else if (event === 'room_leave') {
          if (mp.isHost) {
            mp.guestNick = '';
            showToast(`${p.nick}님이 방을 나갔습니다.`);
            if (mp.inRace) {
              mp.inRace = false;
              disposeRivalCar();
              setGameScreen('multi');
            } else {
              renderMultiScreen();
            }
          } else {
            showToast('호스트가 방을 종료했습니다.');
            leaveMultiRoom(true);
            setGameScreen('multi');
          }
        }
      }

      if (localRt) {
        localRt.onmessage = (ev) => {
          const d = ev.data;
          if (!d) return;
          if (d.scope === 'lobby' && d.event === 'mp_invite') {
            showGlobalInviteBanner(d.payload);
          } else if (d.scope === 'room') {
            handleRoomEvent(d.event, d.payload);
          }
        };
      }

      function subscribeRoomChannel(code) {
        if (mp.roomChan && sbClient) {
          try { sbClient.removeChannel(mp.roomChan); } catch (e) {}
        }
        mp.roomChan = null;
        if (!sbClient) return;
        const chan = sbClient.channel(`apex-room-${code}`, {
          config: { broadcast: { self: false } }
        });
        ['room_hello', 'room_sync', 'room_start', 'mp_fps_state', 'mp_fps_shot', 'mp_fps_hit', 'mp_fps_dead', 'room_leave'].forEach(evt => {
          chan.on('broadcast', { event: evt }, ({ payload }) => handleRoomEvent(evt, payload));
        });
        chan.subscribe(status => {
          if (status === 'SUBSCRIBED' && !mp.isHost) {
            broadcastRoom('room_hello', { nick: player.nickname, carIdx: mp.myCarIdx });
          }
        });
        mp.roomChan = chan;
      }

      function createMultiRoom() {
        if (!player.nickname) { showToast('먼저 타이틀에서 닉네임으로 로그인하세요.'); return; }
        leaveMultiRoom(true);
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let code = '';
        for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
        mp.roomCode = code;
        mp.isHost = true;
        mp.hostNick = player.nickname;
        mp.guestNick = '';
        mp.mapKey = state.presetKey || 'city';
        mp.tierFilter = 1;
        mp.myCarIdx = pickDefaultCarForTier(1);
        mp.hostCarIdx = mp.myCarIdx;
        mp.guestCarIdx = mp.myCarIdx;
        // Pre-load track now so race launch has 0ms delay
        if (state.presetKey !== mp.mapKey) loadPreset(mp.mapKey, true);
        subscribeRoomChannel(code);
        updateLobbyPresenceState();
        renderMultiScreen();
        showToast(`방(${code})을 만들었습니다.`);
      }

      function joinMultiRoom(rawCode, preMeta = null) {
        if (!player.nickname) { showToast('먼저 타이틀에서 닉네임으로 로그인하세요.'); return; }
        const code = String(rawCode || '').trim().toUpperCase().slice(0, 8);
        if (code.length < 4) { showToast('올바른 방 코드를 입력하세요.'); return; }
        leaveMultiRoom(true);
        mp.roomCode = code;
        mp.isHost = false;
        mp.hostNick = (preMeta && preMeta.from) ? preMeta.from : 'HOST';
        mp.guestNick = player.nickname;
        mp.mapKey = 'city';
        mp.tierFilter = (preMeta && Number(preMeta.tierFilter)) || 1;
        mp.myCarIdx = pickDefaultCarForTier(mp.tierFilter);
        mp.guestCarIdx = mp.myCarIdx;
        if (state.presetKey !== mp.mapKey) loadPreset(mp.mapKey, true);
        subscribeRoomChannel(code);
        // Immediate local fallback hello too
        setTimeout(() => {
          if (mp.roomCode === code && !mp.isHost) {
            broadcastRoom('room_hello', { nick: player.nickname, carIdx: mp.myCarIdx });
          }
        }, 120);
        updateLobbyPresenceState();
        mp.tab = 'room';
        setGameScreen('multi');
        showToast(`방(${code})에 참가했습니다.`);
      }

      function leaveMultiRoom(silent = false) {
        if (mp.roomCode) {
          broadcastRoom('room_leave', { nick: player.nickname });
        }
        if (mp.roomChan && sbClient) {
          try { sbClient.removeChannel(mp.roomChan); } catch (e) {}
        }
        mp.roomChan = null;
        mp.roomCode = null;
        mp.isHost = false;
        mp.hostNick = '';
        mp.guestNick = '';
        mp.inRace = false;
        disposeRivalCar();
        updateLobbyPresenceState();
        if (!silent) {
          renderMultiScreen();
          showToast('방을 나갔습니다.');
        }
      }

      function sendRoomInviteTo(targetNick) {
        if (!player.nickname) { showToast('먼저 로그인하세요.'); return; }
        const target = String(targetNick || '').trim().slice(0, 20);
        if (target.length < 2) { showToast('초대할 닉네임을 2글자 이상 입력하세요.'); return; }
        if (target.toLowerCase() === player.nickname.toLowerCase()) { showToast('자기 자신은 초대할 수 없습니다.'); return; }
        if (!mp.roomCode) createMultiRoom();
        broadcastLobbyInvite({
          to: target,
          from: player.nickname,
          roomCode: mp.roomCode,
          mapKey: mp.mapKey,
          tierFilter: mp.tierFilter,
          ts: Date.now()
        });
        playGachaTick(740);
        showToast(`${target}님에게 초대를 보냈습니다.`);
      }

      function syncMpScoreHud() {
        const el = document.getElementById('hud-mp-score');
        if (!el) return;
        const active = mp.inRace && gameScreen === 'race';
        el.classList.toggle('active', active);
        if (!active) return;
        const rEl = document.getElementById('mp-hud-round');
        const vsEl = document.getElementById('mp-hud-vs');
        const mEl = document.getElementById('mp-hud-mode');
        const rivalNick = mp.isHost ? (mp.guestNick || '상대') : (mp.hostNick || '상대');
        if (rEl) rEl.textContent = `라운드 ${mp.round || 1} / ${mp.maxRounds || 3}`;
        if (vsEl) {
          if (mp.fpsMode === 'pve') {
            const myK = fpsSystem ? fpsSystem.fps.kills : 0;
            vsEl.textContent = `나 ${mp.myWins || 0}승(${myK}킬) : ${mp.rivalWins || 0}승(${mp.rivalKills || 0}킬) ${rivalNick}`;
          } else {
            vsEl.textContent = `나 ${mp.myWins || 0} : ${mp.rivalWins || 0} ${rivalNick} (HP ${Math.max(0, Math.ceil(mp.rivalHp ?? 100))})`;
          }
        }
        if (mEl) {
          mEl.textContent = mp.fpsMode === 'pve'
            ? `처치 경쟁 · ${Math.ceil(mp.pveRoundTimer || 0)}s`
            : '1:1 결투';
        }
      }

      let mpRoundTransitioning = false;
      function advanceMpRound(iWonRound) {
        if (!mp.inRace || mpRoundTransitioning) return;
        if (iWonRound) {
          mp.myWins = (mp.myWins || 0) + 1;
          player.points += 80;
          syncEconomyUI();
        } else {
          mp.rivalWins = (mp.rivalWins || 0) + 1;
        }
        const curRound = mp.round || 1;
        const needWins = Math.ceil((mp.maxRounds || 3) / 2);
        const matchOver = (mp.myWins >= needWins) || (mp.rivalWins >= needWins) || (curRound >= (mp.maxRounds || 3));
        if (matchOver) {
          mp.wasMpMatch = true;
          mp.inRace = false;
          if (fpsSystem) fpsSystem.setMultiplayerMode({ active: false });
          syncMpScoreHud();
          if (combatDirector) combatDirector.endMatch(mp.myWins >= mp.rivalWins ? 'victory' : 'wasted');
          return;
        }

        // Dramatic 1.7s Multiplayer Round Victory / Defeat Transition Curtain!
        mpRoundTransitioning = true;
        if (fpsSystem && fpsSystem.playRoundBanner) fpsSystem.playRoundBanner(iWonRound);
        const rOv = document.getElementById('fps-round-overlay');
        if (rOv) {
          const eb = document.getElementById('rnd-eyebrow');
          const tt = document.getElementById('rnd-title');
          const sc = document.getElementById('rnd-score');
          const sb = document.getElementById('rnd-sub');
          if (eb) eb.textContent = `ROUND ${curRound} COMPLETE`;
          if (tt) tt.textContent = iWonRound ? 'ROUND VICTORY' : 'ROUND DEFEAT';
          if (sc) sc.textContent = `${mp.myWins} : ${mp.rivalWins}`;
          if (sb) sb.textContent = `ROUND ${curRound + 1} 투입 준비 중...`;
          rOv.classList.remove('won', 'lost');
          rOv.classList.add('active', iWonRound ? 'won' : 'lost');
        }
        syncMpScoreHud();

        setTimeout(() => {
          mpRoundTransitioning = false;
          if (rOv) rOv.classList.remove('active', 'won', 'lost');
          if (!mp.inRace) return;
          mp.round = curRound + 1;
          mp.myDmgDealt = 0;
          mp.appliedRivalDmg = 0;
          mp.pveRoundTimer = 60;
          if (fpsSystem) {
            fpsSystem.fps.hp = fpsSystem.fps.maxHp;
            fpsSystem.fps.armor = fpsSystem.fps.maxArmor;
            fpsSystem.fps.kills = 0;
            mp.rivalKills = 0;
            if (arenaSystem && arenaSystem.isSector8 && arenaSystem.getPlayerSpawn) {
              const sp = arenaSystem.getPlayerSpawn();
              fpsSystem.fps.pos.set(mp.isHost ? sp.x : sp.x + 14, sp.y + 1.72, mp.isHost ? sp.z : sp.z - 12);
              fpsSystem.fps.yaw = mp.isHost ? sp.heading : (sp.heading + Math.PI);
            } else {
              const sz = mp.isHost ? 28 : -28;
              fpsSystem.fps.pos.set(0, 1.72, sz);
              fpsSystem.fps.yaw = sz > 0 ? 0 : Math.PI;
            }
            if (arenaSystem && arenaSystem.resetBlueZone) arenaSystem.resetBlueZone();
            fpsSystem.updateFPSHud();
          }
          syncMpScoreHud();
        }, 1700);
      }

      function startMultiplayerRaceNow() {
        if (!mp.roomCode) return;
        mp.inRace = true;
        mp.wasMpMatch = true;
        mp.fpsMode = mp.fpsMode || 'duel';
        mp.mpMapKind = mp.mpMapKind || 'urban';
        mp.maxRounds = mp.maxRounds || 3;
        mp.round = 1;
        mp.myWins = 0;
        mp.rivalWins = 0;
        mp.rivalKills = 0;
        mp.rivalHp = 100;
        mp.myDmgDealt = 0;
        mp.appliedRivalDmg = 0;
        mp.seenHits.clear();
        mp.pveRoundTimer = 60;
        mp.netSyncAcc = 0;
        setGameScreen('race', { instant: true });
        if (fpsSystem) {
          fpsSystem.setMultiplayerMode({
            active: true,
            mode: mp.fpsMode,
            spawnX: 0,
            spawnZ: mp.isHost ? 28 : -28
          });
        }
        syncMpScoreHud();
      }

      function renderMultiScreen() {
        syncPresencePill();
        const warn = document.getElementById('mp-login-warn');
        if (warn) warn.style.display = player.nickname ? 'none' : '';
        document.querySelectorAll('.mp-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === mp.tab));
        ['room', 'friends'].forEach(t => {
          const p = document.getElementById(`mp-panel-${t}`);
          if (p) p.classList.toggle('active', t === mp.tab);
        });

        const entryView = document.getElementById('mp-entry-view');
        const roomView = document.getElementById('mp-room-view');
        if (entryView) entryView.style.display = mp.roomCode ? 'none' : '';
        if (roomView) roomView.style.display = mp.roomCode ? 'flex' : 'none';

        if (mp.roomCode) {
          const codeEl = document.getElementById('mp-room-code');
          if (codeEl) codeEl.textContent = mp.roomCode;
          const hostNickEl = document.getElementById('mp-host-nick');
          const hostCarEl = document.getElementById('mp-host-car');
          const guestNickEl = document.getElementById('mp-guest-nick');
          const guestCarEl = document.getElementById('mp-guest-car');
          const slotHost = document.getElementById('mp-slot-host');
          const slotGuest = document.getElementById('mp-slot-guest');

          if (hostNickEl) hostNickEl.textContent = mp.hostNick || '-';
          if (hostCarEl) hostCarEl.textContent = '준비 완료';
          if (slotHost) slotHost.classList.add('filled');

          const hasGuest = !!mp.guestNick;
          if (guestNickEl) guestNickEl.textContent = hasGuest ? mp.guestNick : '대기 중...';
          if (guestCarEl) guestCarEl.textContent = hasGuest ? '준비 완료' : '초대 대기';
          if (slotGuest) slotGuest.classList.toggle('filled', hasGuest);

          document.querySelectorAll('.mp-map-btn').forEach(b => {
            b.classList.toggle('active', b.dataset.mpmap === (mp.mpMapKind || 'urban'));
            b.disabled = !mp.isHost;
          });
          document.querySelectorAll('.mp-mode-btn').forEach(b => {
            b.classList.toggle('active', b.dataset.mode === (mp.fpsMode || 'duel'));
            b.disabled = !mp.isHost;
          });
          document.querySelectorAll('.mp-round-btn').forEach(b => {
            b.classList.toggle('active', Number(b.dataset.rounds) === (mp.maxRounds || 3));
            b.disabled = !mp.isHost;
          });

          // Online friends quick invite inside room
          const rf = document.getElementById('mp-room-friends');
          if (rf) {
            rf.innerHTML = '';
            const onlineFriends = player.friends.filter(f => mp.onlineUsers.has(f.toLowerCase()));
            if (onlineFriends.length === 0) {
              rf.innerHTML = '<div class="inbox-empty" style="padding:14px;">현재 온라인인 친구가 없습니다. 위에서 닉네임으로 바로 초대할 수 있습니다.</div>';
            } else {
              onlineFriends.forEach(f => {
                const row = document.createElement('div');
                row.className = 'mp-friend-row';
                row.innerHTML = `
                  <div class="mp-friend-left"><span class="mp-status-dot online"></span><span>${f}</span></div>
                  <button type="button" class="mp-mini-btn">초대</button>
                `;
                row.querySelector('button').addEventListener('click', () => sendRoomInviteTo(f));
                rf.appendChild(row);
              });
            }
          }

          const startBtn = document.getElementById('btn-mp-start');
          const startHint = document.getElementById('mp-start-hint');
          if (startBtn) {
            startBtn.style.display = mp.isHost ? '' : 'none';
            startBtn.disabled = !hasGuest;
            startBtn.style.opacity = hasGuest ? '1' : '0.45';
          }
          if (startHint) {
            startHint.textContent = mp.isHost
              ? (hasGuest ? '전원 준비 완료! 전투 시작 버튼을 누르면 즉시 투입됩니다.' : '친구나 닉네임을 초대해 2명이 모이면 전투를 시작할 수 있습니다.')
              : '호스트가 전투 시작을 누르면 즉시 전장에 투입됩니다.';
          }
        }

        // Render Friends tab list
        const fl = document.getElementById('mp-friends-list');
        if (fl && mp.tab === 'friends') {
          fl.innerHTML = '';
          if (player.friends.length === 0) {
            fl.innerHTML = '<div class="inbox-empty">등록된 친구가 없습니다. 위에서 닉네임으로 친구를 추가하세요.</div>';
          } else {
            player.friends.forEach(f => {
              const isOn = mp.onlineUsers.has(f.toLowerCase());
              const row = document.createElement('div');
              row.className = 'mp-friend-row';
              row.innerHTML = `
                <div class="mp-friend-left">
                  <span class="mp-status-dot ${isOn ? 'online' : ''}"></span>
                  <span>${f}</span>
                  <span style="font-size:10px; color:${isOn ? '#00F5D4' : '#64748B'};">${isOn ? 'ONLINE' : 'OFFLINE'}</span>
                </div>
                <div class="mp-friend-actions">
                  ${isOn ? '<button type="button" class="mp-mini-btn inv">방 초대</button>' : ''}
                  <button type="button" class="mp-mini-btn del">삭제</button>
                </div>
              `;
              const invBtn = row.querySelector('.inv');
              if (invBtn) invBtn.addEventListener('click', () => {
                mp.tab = 'room';
                sendRoomInviteTo(f);
                renderMultiScreen();
              });
              row.querySelector('.del').addEventListener('click', async () => {
                player.friends = player.friends.filter(x => x.toLowerCase() !== f.toLowerCase());
                renderMultiScreen();
                await saveProfile();
                showToast(`${f}님을 친구 목록에서 삭제했습니다.`);
              });
              fl.appendChild(row);
            });
          }
        }
      }

      let carReturnScreen = 'map';
      let giftReturnScreen = 'title';
      let giftActiveTab = 'send';
      let giftSelectedType = 'points';
      let giftSelectedCarIdx = 0;
      let giftInboxItems = [];

      function isMasonUser() {
        return !!player.nickname && player.nickname.trim().toLowerCase() === 'mason';
      }

      function normalizeCarCounts(rawCounts, fallbackOwned) {
        const counts = {};
        if (rawCounts && typeof rawCounts === 'object' && !Array.isArray(rawCounts)) {
          Object.keys(rawCounts).forEach(k => {
            const idx = Math.floor(Number(k));
            const val = Math.floor(Number(rawCounts[k]));
            if (idx >= 0 && idx < APEX_CAR_BUILDERS.length && val > 0) {
              counts[idx] = val;
            }
          });
        }
        if (Array.isArray(fallbackOwned)) {
          fallbackOwned.forEach(v => {
            const idx = Math.floor(Number(v));
            if (idx >= 0 && idx < APEX_CAR_BUILDERS.length && !counts[idx]) {
              counts[idx] = 1;
            }
          });
        }
        if (Object.keys(counts).length === 0) counts[0] = 1;
        return counts;
      }

      function syncOwnedFromCounts() {
        const arr = [];
        for (let i = 0; i < APEX_CAR_BUILDERS.length; i++) {
          if ((player.carCounts[i] || 0) > 0) arr.push(i);
        }
        if (arr.length === 0) {
          player.carCounts[0] = 1;
          arr.push(0);
        }
        player.ownedCars = arr;
      }

      function getCarCount(idx) {
        return Math.max(0, Math.floor(Number(player.carCounts[idx]) || 0));
      }

      function getTotalCarUnits() {
        let sum = 0;
        for (let i = 0; i < APEX_CAR_BUILDERS.length; i++) sum += getCarCount(i);
        return sum;
      }

      function isCarOwned(idx) {
        return getCarCount(idx) > 0;
      }

      function normalizeOwnedCars(arr) {
        const set = new Set([0]);
        if (Array.isArray(arr)) {
          arr.forEach(v => {
            const n = Math.floor(Number(v));
            if (n >= 0 && n < APEX_CAR_BUILDERS.length) set.add(n);
          });
        }
        return Array.from(set).sort((a, b) => a - b);
      }

      function getBestForMap(mapKey) {
        return mapKey === 'countryside' ? player.bestCountry : player.bestCity;
      }

      let displayPoints = 0;
      let ptsAnimTimer = null;
      function animatePointsCounter(target) {
        if (ptsAnimTimer) clearInterval(ptsAnimTimer);
        const start = displayPoints;
        const diff = target - start;
        if (diff === 0) {
          updatePointsText(target);
          return;
        }
        const steps = 16;
        let cur = 0;
        ptsAnimTimer = setInterval(() => {
          cur++;
          const val = Math.round(start + diff * (cur / steps));
          displayPoints = val;
          updatePointsText(val);
          if (cur >= steps) {
            clearInterval(ptsAnimTimer);
            ptsAnimTimer = null;
            displayPoints = target;
            updatePointsText(target);
          }
        }, 22);
      }

      function updatePointsText(val) {
        const comma = Math.max(0, Math.round(val)).toLocaleString('ko-KR');
        const ptsEl = document.getElementById('car-points-val');
        const hudPts = document.getElementById('val-pts');
        if (ptsEl) ptsEl.textContent = `POINTS ${comma}P`;
        if (hudPts) hudPts.textContent = comma;
      }

      function showPointsFloat(txt) {
        const el = document.getElementById('pts-pop-float');
        if (!el) return;
        el.textContent = txt;
        el.classList.remove('show');
        void el.offsetWidth;
        el.classList.add('show');
      }

      function syncEconomyUI() {
        syncOwnedFromCounts();
        animatePointsCounter(player.points);
        const ownEl = document.getElementById('car-owned-val');
        const vcEl = document.getElementById('car-vc-val');
        const gachaBtn = document.getElementById('btn-car-gacha');
        const gacha10Btn = document.getElementById('btn-car-gacha10');
        const gacha50Btn = document.getElementById('btn-car-gacha50');
        const gacha100Btn = document.getElementById('btn-car-gacha100');
        const barEl = document.getElementById('car-pts-bar');
        const subEl = document.getElementById('car-pts-sub');
        const cityBestEl = document.getElementById('map-best-city');
        const countryBestEl = document.getElementById('map-best-countryside');
        const totalUnits = getTotalCarUnits();
        if (ownEl) ownEl.textContent = `OWNED ${player.ownedCars.length}/10 (${totalUnits}대)`;
        if (vcEl) {
          const showVc = player.vCurrency > 0 || isMasonUser();
          vcEl.style.display = showVc ? '' : 'none';
          vcEl.textContent = `VC ${player.vCurrency.toLocaleString('ko-KR')}`;
        }
        const draws = Math.floor(player.points / 300);
        if (barEl) barEl.style.width = `${Math.min(100, draws > 0 ? 100 : (player.points / 300) * 100)}%`;
        if (subEl) {
          if (draws > 0) subEl.textContent = `뽑기 가능 (${draws}회)`;
          else subEl.textContent = `${Math.max(0, 300 - player.points)}P 부족`;
        }
        if (gachaBtn) {
          gachaBtn.textContent = draws > 0 ? `뽑기 (300P / ${draws}회)` : '뽑기 (300P)';
          gachaBtn.classList.toggle('ready', draws > 0);
        }
        if (gacha10Btn) {
          if (!player.multiDrawUnlocked) {
            gacha10Btn.textContent = `10연 해금 (${MULTI_DRAW_UNLOCK_COST}P)`;
            gacha10Btn.classList.toggle('ready', player.points >= MULTI_DRAW_UNLOCK_COST);
          } else {
            const draws10 = Math.floor(player.points / MULTI_DRAW_COST);
            gacha10Btn.textContent = draws10 > 0 ? `10연 뽑기 (${MULTI_DRAW_COST}P / ${draws10}회)` : `10연 뽑기 (${MULTI_DRAW_COST}P)`;
            gacha10Btn.classList.toggle('ready', draws10 > 0);
          }
        }
        const multiExtraBtns = [
          { el: gacha50Btn, count: 50, cost: MULTI_DRAW_50_COST },
          { el: gacha100Btn, count: 100, cost: MULTI_DRAW_100_COST }
        ];
        multiExtraBtns.forEach(({ el, count, cost }) => {
          if (!el) return;
          if (!player.multiDrawUnlocked) {
            el.textContent = `${count}연 잠김`;
            el.classList.add('locked');
            el.classList.remove('ready');
          } else {
            const n = Math.floor(player.points / cost);
            const costStr = cost.toLocaleString('ko-KR');
            el.textContent = n > 0 ? `${count}연 (${costStr}P / ${n}회)` : `${count}연 (${costStr}P)`;
            el.classList.remove('locked');
            el.classList.toggle('ready', n > 0);
          }
        });
        const gbPts = document.getElementById('gift-bal-pts');
        const gbVc = document.getElementById('gift-bal-vc');
        if (gbPts) gbPts.textContent = `${player.points.toLocaleString('ko-KR')}P`;
        if (gbVc) gbVc.textContent = `${player.vCurrency.toLocaleString('ko-KR')} VC`;
        if (cityBestEl) cityBestEl.textContent = `BEST ${player.bestCity ? formatTime(player.bestCity) : '--:--.--'}`;
        if (countryBestEl) countryBestEl.textContent = `BEST ${player.bestCountry ? formatTime(player.bestCountry) : '--:--.--'}`;
      }

      function syncLoginUI() {
        const input = document.getElementById('nickname-input');
        const loginBtn = document.getElementById('btn-login');
        const status = document.getElementById('login-status');
        const logoutBtn = document.getElementById('btn-logout');
        if (!input || !loginBtn || !status || !logoutBtn) return;
        const loggedIn = !!player.nickname;
        input.style.display = loggedIn ? 'none' : '';
        loginBtn.style.display = loggedIn ? 'none' : '';
        status.style.display = loggedIn ? '' : 'none';
        logoutBtn.style.display = loggedIn ? '' : 'none';
        if (loggedIn) {
          const best = getBestForMap(state.presetKey);
          const bestTxt = best ? ` / BEST ${formatTime(best)}` : '';
          const vcTxt = player.vCurrency > 0 ? ` / ${player.vCurrency.toLocaleString('ko-KR')} VC` : '';
          status.textContent = `PLAYER: ${player.nickname} / ${player.points.toLocaleString('ko-KR')}P${vcTxt} / LAPS ${player.totalLaps}${bestTxt}`;
        }
        syncEconomyUI();
      }

      function getProfileStorageKey(nickOpt) {
        const n = nickOpt !== undefined ? nickOpt : player.nickname;
        return n ? `apex_profile_${String(n).trim().toLowerCase()}` : 'apex_guest_profile';
      }

      function extractVcFromData(data) {
        if (!data) return 0;
        const colVc = Number(data.v_currency);
        const metaVc = data.car_counts && typeof data.car_counts === 'object' ? Number(data.car_counts._vc) : NaN;
        const a = Number.isFinite(colVc) && colVc > 0 ? Math.floor(colVc) : 0;
        const b = Number.isFinite(metaVc) && metaVc > 0 ? Math.floor(metaVc) : 0;
        return Math.max(a, b);
      }

      function extractMultiUnlock(data) {
        if (!data) return false;
        if (data.multi_draw_unlocked) return true;
        return !!(data.car_counts && typeof data.car_counts === 'object' && data.car_counts._md);
      }

      function extractFriendsFromData(data) {
        if (!data) return [];
        const colF = Array.isArray(data.friends) ? data.friends : [];
        const metaF = data.car_counts && Array.isArray(data.car_counts._fr) ? data.car_counts._fr : [];
        return normalizeFriends([...colF, ...metaF]);
      }

      function saveLocalBackup() {
        syncOwnedFromCounts();
        try {
          if (player.nickname) localStorage.setItem(STORAGE_NICK_KEY, player.nickname);
          localStorage.setItem(getProfileStorageKey(), JSON.stringify({
            nickname: player.nickname || 'GUEST',
            selected_car: selectedCarIdx,
            selected_map: state.presetKey,
            dark_mode: state.dark,
            sound_on: state.soundOn,
            total_laps: player.totalLaps,
            points: player.points,
            v_currency: player.vCurrency,
            multi_draw_unlocked: player.multiDrawUnlocked,
            car_counts: player.carCounts,
            owned_cars: player.ownedCars,
            friends: player.friends,
            best_city_sec: player.bestCity,
            best_country_sec: player.bestCountry,
            updated_at: new Date().toISOString()
          }));
        } catch (e) {}
      }

      const missingSbCols = new Set();
      let vcInt32Clamped = false;

      async function saveProfile() {
        // Always persist locally first (even for guest players!)
        saveLocalBackup();
        if (!player.nickname || !sbClient) return;

        const countsWithMeta = {
          ...player.carCounts,
          _vc: player.vCurrency,
          _md: player.multiDrawUnlocked ? 1 : 0,
          _fr: player.friends
        };
        const payload = {
          nickname: player.nickname,
          selected_car: selectedCarIdx,
          selected_map: state.presetKey,
          dark_mode: state.dark,
          sound_on: state.soundOn,
          total_laps: player.totalLaps,
          points: player.points,
          owned_cars: player.ownedCars,
          v_currency: vcInt32Clamped ? Math.min(2147483647, player.vCurrency) : player.vCurrency,
          multi_draw_unlocked: player.multiDrawUnlocked,
          car_counts: countsWithMeta,
          friends: player.friends,
          best_city_sec: player.bestCity,
          best_country_sec: player.bestCountry,
          updated_at: new Date().toISOString()
        };
        missingSbCols.forEach(c => delete payload[c]);

        const optionalCols = ['friends', 'v_currency', 'multi_draw_unlocked', 'car_counts', 'points', 'owned_cars'];
        try {
          for (let attempt = 0; attempt < optionalCols.length + 2; attempt++) {
            const { error } = await sbClient
              .from('racing_profiles')
              .upsert(payload, { onConflict: 'nickname' });
            if (!error) return;

            const msg = String(error.message || '') + ' ' + String(error.details || '');
            console.warn('[Supabase saveProfile retry]', msg);

            // Handle 32-bit integer overflow on v_currency (exact 64-bit value still saved in car_counts._vc!)
            if (/out of range for type integer/i.test(msg) && 'v_currency' in payload && payload.v_currency > 2147483647) {
              vcInt32Clamped = true;
              payload.v_currency = 2147483647;
              continue;
            }

            // Strip ONLY the specific missing column reported by Postgres/PostgREST
            let stripped = false;
            for (const col of optionalCols) {
              if (col in payload && new RegExp(`['"\\b]${col}['"\\b]`, 'i').test(msg)) {
                missingSbCols.add(col);
                delete payload[col];
                stripped = true;
                break;
              }
            }
            if (stripped) continue;

            // If generic column error without naming a column, strip optional columns one by one
            if (/column|schema cache/i.test(msg)) {
              const nextCol = optionalCols.find(c => c in payload);
              if (nextCol) {
                missingSbCols.add(nextCol);
                delete payload[nextCol];
                continue;
              }
            }
            break;
          }
        } catch (e) {
          console.error('[Supabase saveProfile exception]', e);
        }
      }

      function calcLapReward(lapTimeSec) {
        const safeTime = Math.max(12, Number(lapTimeSec) || 105);
        const parTime = Math.max(35, state.totalLength / 64);
        const ratio = parTime / safeTime;
        const rawPts = 165 * Math.pow(ratio, 1.35);
        const pts = Math.round(Math.max(85, Math.min(380, rawPts)) / 5) * 5;
        let rank = 'D';
        if (pts >= 280) rank = 'S';
        else if (pts >= 215) rank = 'A';
        else if (pts >= 165) rank = 'B';
        else if (pts >= 120) rank = 'C';
        return { pts, rank, parTime };
      }

      async function recordLapCompletion(lapTimeSec, rewardOpt) {
        const reward = rewardOpt || calcLapReward(lapTimeSec);
        player.totalLaps += 1;
        player.points += reward.pts;
        if (state.presetKey === 'countryside') {
          if (player.bestCountry === null || lapTimeSec < player.bestCountry) player.bestCountry = lapTimeSec;
        } else {
          if (player.bestCity === null || lapTimeSec < player.bestCity) player.bestCity = lapTimeSec;
        }
        showPointsFloat(`+${reward.pts}P ${reward.rank}`);
        showToast(`[${reward.rank}] 완주 보상 +${reward.pts}P (보유: ${player.points.toLocaleString('ko-KR')}P)`);
        syncLoginUI();
        await saveProfile();
        if (sbClient && player.nickname) {
          try {
            await sbClient.from('racing_laps').insert({
              nickname: player.nickname,
              map_key: state.presetKey,
              car_idx: selectedCarIdx,
              lap_time_sec: Number(lapTimeSec.toFixed(3))
            });
          } catch (e) {}
        }
      }

      // ULTRA-FLASHY FULL-SCREEN GACHA ANIMATION + HAND-CRAFTED SVG STAGE
      const SVG_NS = 'http://www.w3.org/2000/svg';
      function initGachaSvgStage() {
        const ticksG = document.getElementById('gacha-svg-ticks');
        const shardsG = document.getElementById('gacha-svg-shards');
        if (ticksG && ticksG.childNodes.length === 0) {
          for (let i = 0; i < 36; i++) {
            const a = (i / 36) * Math.PI * 2;
            const r1 = i % 3 === 0 ? 286 : 296;
            const r2 = 309;
            const line = document.createElementNS(SVG_NS, 'line');
            line.setAttribute('x1', (Math.cos(a) * r1).toFixed(1));
            line.setAttribute('y1', (Math.sin(a) * r1).toFixed(1));
            line.setAttribute('x2', (Math.cos(a) * r2).toFixed(1));
            line.setAttribute('y2', (Math.sin(a) * r2).toFixed(1));
            line.setAttribute('stroke', i % 3 === 0 ? '#FFFFFF' : 'currentColor');
            line.setAttribute('stroke-width', i % 3 === 0 ? '3' : '1.5');
            line.setAttribute('opacity', i % 3 === 0 ? '0.9' : '0.55');
            ticksG.appendChild(line);
          }
        }
        if (shardsG && shardsG.childNodes.length === 0) {
          for (let i = 0; i < 24; i++) {
            const a = (i / 24) * Math.PI * 2;
            const r1 = 80;
            const r2 = i % 2 === 0 ? 340 : 250;
            const line = document.createElementNS(SVG_NS, 'line');
            line.setAttribute('x1', (Math.cos(a) * r1).toFixed(1));
            line.setAttribute('y1', (Math.sin(a) * r1).toFixed(1));
            line.setAttribute('x2', (Math.cos(a) * r2).toFixed(1));
            line.setAttribute('y2', (Math.sin(a) * r2).toFixed(1));
            line.setAttribute('stroke', i % 3 === 0 ? '#FFFFFF' : 'currentColor');
            line.setAttribute('stroke-linecap', 'round');
            line.style.animationDelay = `${(i % 4) * 0.04}s`;
            shardsG.appendChild(line);
          }
        }
      }

      function renderGachaCrestSvg(tier) {
        const el = document.getElementById('gacha-crest-svg');
        if (!el) return;
        if (tier >= 4) {
          // MYTHIC: 12-point blazing supernova sun + double orbiting rings
          el.innerHTML = `
            <circle r="46" fill="none" stroke="currentColor" stroke-width="2.5" stroke-dasharray="10 6" opacity="0.85"/>
            <ellipse rx="52" ry="18" fill="none" stroke="#FFFFFF" stroke-width="2" transform="rotate(-24)" opacity="0.9"/>
            <ellipse rx="52" ry="18" fill="none" stroke="currentColor" stroke-width="2" transform="rotate(24)" opacity="0.9"/>
            <polygon points="0,-48 9,-16 39,-24 18,-4 46,16 14,15 18,46 0,20 -18,46 -14,15 -46,16 -18,-4 -39,-24 -9,-16"
              fill="currentColor" stroke="#FFFFFF" stroke-width="2" stroke-linejoin="round"/>
            <circle r="11" fill="#FFFFFF"/>`;
        } else if (tier === 3) {
          // EPIC: Twin-wing royal cyber star
          el.innerHTML = `
            <circle r="42" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="18 8" opacity="0.7"/>
            <polygon points="0,-44 13,-13 44,-8 18,12 28,44 0,24 -28,44 -18,12 -44,-8 -13,-13"
              fill="currentColor" stroke="#FFFFFF" stroke-width="2.2" stroke-linejoin="round"/>
            <polygon points="0,-24 7,-6 24,0 7,6 0,24 -7,6 -24,0 -7,-6" fill="#FFFFFF"/>`;
        } else if (tier === 2) {
          // RARE: Faceted sapphire diamond prism
          el.innerHTML = `
            <polygon points="0,-44 36,0 0,44 -36,0" fill="currentColor" opacity="0.35" stroke="#FFFFFF" stroke-width="2.5"/>
            <polygon points="0,-44 18,0 0,44 -18,0" fill="currentColor" stroke="#FFFFFF" stroke-width="2"/>
            <line x1="-36" y1="0" x2="36" y2="0" stroke="#FFFFFF" stroke-width="2"/>
            <circle r="6" fill="#FFFFFF"/>`;
        } else {
          // COMMON: Precision twin chevron shield
          el.innerHTML = `
            <polygon points="0,-38 34,-18 28,22 0,40 -28,22 -34,-18" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round"/>
            <polyline points="-18,-2 0,-18 18,-2" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
            <polyline points="-18,14 0,-2 18,14" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
        }
      }

      let gachaFxAnimId = null;
      function launchGachaFireworks(colorHex, count = 150) {
        const cv = document.getElementById('gacha-fx-canvas');
        if (!cv) return;
        cv.width = window.innerWidth;
        cv.height = window.innerHeight;
        const ctx = cv.getContext('2d');
        const palette = [colorHex, '#FFFFFF', '#FFE66D', '#00F5D4'];
        const cx = cv.width * 0.5, cy = cv.height * 0.46;
        const parts = [];
        for (let i = 0; i < count; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 4 + Math.random() * 14;
          parts.push({
            x: cx, y: cy,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 2,
            size: 2.5 + Math.random() * 5,
            color: palette[i % palette.length],
            alpha: 1,
            decay: 0.008 + Math.random() * 0.012
          });
        }
        if (gachaFxAnimId) cancelAnimationFrame(gachaFxAnimId);
        function step() {
          ctx.clearRect(0, 0, cv.width, cv.height);
          let alive = 0;
          for (let i = 0; i < parts.length; i++) {
            const p = parts[i];
            if (p.alpha <= 0) continue;
            alive++;
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.22;
            p.vx *= 0.985;
            p.alpha -= p.decay;
            ctx.globalAlpha = Math.max(0, p.alpha);
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x, p.y, p.size, p.size * 0.65);
          }
          ctx.globalAlpha = 1;
          if (alive > 0) {
            gachaFxAnimId = requestAnimationFrame(step);
          } else {
            gachaFxAnimId = null;
            cv.width = 1;
            cv.height = 1;
          }
        }
        step();
      }

      function playGachaTick(freq) {
        if (!state.soundOn) return;
        initAudio();
        if (!audio.ready || fpsSystem.sfx.sample('tick', { gain: 0.9, rate: freq / 700, spread: 0.01 })) return;
        const now = audio.ctx.currentTime;
        const o = audio.ctx.createOscillator(), g = audio.ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.18, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        o.connect(g); g.connect(audio.master);
        o.start(now); o.stop(now + 0.08);
      }

      function playGachaRevealFanfare(tier) {
        if (!state.soundOn) return;
        initAudio();
        if (!audio.ready || fpsSystem.sfx.sample(tier >= 4 ? 'win' : tier === 3 ? 'level' : 'chest', { gain: 0.9, spread: 0 })) return;
        const notes = tier >= 4 ? [523, 659, 784, 1046, 1318] : (tier === 3 ? [440, 554, 659, 880] : [392, 494, 587]);
        const base = audio.ctx.currentTime;
        notes.forEach((f, idx) => {
          const o = audio.ctx.createOscillator(), g = audio.ctx.createGain();
          o.type = tier >= 3 ? 'sawtooth' : 'triangle';
          o.frequency.setValueAtTime(f, base + idx * 0.07);
          g.gain.setValueAtTime(0.001, base + idx * 0.07);
          g.gain.linearRampToValueAtTime(0.20, base + idx * 0.07 + 0.02);
          g.gain.exponentialRampToValueAtTime(0.001, base + idx * 0.07 + 0.45);
          o.connect(g); g.connect(audio.master);
          o.start(base + idx * 0.07); o.stop(base + idx * 0.07 + 0.48);
        });
      }

      function rollOneCarIndex() {
        const totalW = APEX_CAR_META.reduce((acc, m) => acc + TIER_INFO[m.tier || 1].weight, 0);
        let r = Math.random() * totalW;
        for (let i = 0; i < APEX_CAR_META.length; i++) {
          r -= TIER_INFO[APEX_CAR_META[i].tier || 1].weight;
          if (r <= 0) return i;
        }
        return 0;
      }

      let gachaRunning = false;
      async function drawRandomCar() {
        if (gachaRunning) return;
        if (player.points < 300) {
          showToast(`포인트가 부족합니다. (${player.points.toLocaleString('ko-KR')}P / 300P)`);
          return;
        }
        gachaRunning = true;
        player.points -= 300;

        const winIdx = rollOneCarIndex();
        const prevQty = getCarCount(winIdx);
        const isNew = prevQty === 0;
        player.carCounts[winIdx] = prevQty + 1;
        const newQty = player.carCounts[winIdx];
        syncOwnedFromCounts();

        const winMeta = APEX_CAR_META[winIdx];
        const winTier = TIER_INFO[winMeta.tier || 1];

        selectCar(winIdx, false);
        buildCarThumbStrip();
        syncLoginUI();
        saveProfile();

        // Trigger Full-Screen Flashy Hand-Crafted SVG Gacha Roulette -> Single Explosion Reveal
        initGachaSvgStage();
        const stage = document.getElementById('screen-gacha');
        const label = document.getElementById('gacha-tier-label');
        const singleFrame = document.getElementById('gacha-single-frame');
        const multiGrid = document.getElementById('gacha-multi-grid');
        const dupBadge = document.getElementById('gacha-dup-badge');
        const img = document.getElementById('gacha-reveal-img');
        const title = document.getElementById('gacha-car-title');
        const sub = document.getElementById('gacha-car-sub');
        const r1 = document.getElementById('gacha-ring-1');
        const r2 = document.getElementById('gacha-ring-2');
        const flash = document.getElementById('gacha-flash');

        if (singleFrame) singleFrame.style.display = '';
        if (multiGrid) { multiGrid.style.display = 'none'; multiGrid.innerHTML = ''; }
        if (dupBadge) dupBadge.style.display = 'none';

        stage.style.setProperty('--gacha-color', '#00F5D4');
        stage.classList.remove('revealing');
        stage.classList.add('active');
        label.textContent = 'SUMMONING MACHINE';
        title.textContent = 'APEX DRAW';
        sub.textContent = '300P SUMMON SEQUENCE';
        r1.classList.remove('pulse');
        r2.classList.remove('pulse');
        flash.classList.remove('boom');

        let tick = 0;
        const maxTicks = 18;
        function spinStep() {
          const previewIdx = tick < maxTicks - 1 ? Math.floor(Math.random() * APEX_CAR_META.length) : winIdx;
          const pm = APEX_CAR_META[previewIdx];
          const pt = TIER_INFO[pm.tier || 1];
          if (carThumbUrls[previewIdx]) img.src = carThumbUrls[previewIdx];
          stage.style.setProperty('--gacha-color', pt.color);
          renderGachaCrestSvg(pm.tier || 1);
          title.textContent = pm.name;
          label.textContent = pt.label;
          playGachaTick(240 + tick * 28);
          tick++;
          if (tick < maxTicks) {
            const delay = 45 + Math.pow(tick / maxTicks, 2.2) * 190;
            setTimeout(spinStep, delay);
          } else {
            stage.style.setProperty('--gacha-color', winTier.color);
            stage.classList.add('revealing');
            renderGachaCrestSvg(winMeta.tier || 1);
            label.textContent = isNew ? `${winTier.label} GRADE NEW` : `${winTier.label} DUPLICATE`;
            if (dupBadge) {
              dupBadge.style.display = '';
              dupBadge.textContent = isNew ? 'NEW!' : `x${newQty}`;
            }
            title.textContent = `${winMeta.num} ${winMeta.name}`;
            sub.textContent = isNew
              ? `SPD ${winMeta.stats.spd} / DRIFT ${winMeta.stats.hdl} / BOOST ${winMeta.stats.bst}`
              : `중복 획득! 현재 보유 수량: x${newQty}`;
            void flash.offsetWidth;
            flash.classList.add('boom');
            r1.classList.add('pulse');
            setTimeout(() => r2.classList.add('pulse'), 140);
            playGachaRevealFanfare(winMeta.tier || 1);
            launchGachaFireworks(winTier.color, winMeta.tier >= 3 ? 220 : 140);
            gachaRunning = false;
          }
        }
        spinStep();
      }

      async function handleMultiDraw(count = 10, cost = MULTI_DRAW_COST) {
        if (gachaRunning) return;
        if (!player.multiDrawUnlocked) {
          if (count !== 10) {
            showToast(`먼저 10연 해금(${MULTI_DRAW_UNLOCK_COST}P)을 완료해주세요.`);
            return;
          }
          if (player.points < MULTI_DRAW_UNLOCK_COST) {
            showToast(`10연 뽑기 해금에 ${MULTI_DRAW_UNLOCK_COST}P가 필요합니다. (보유: ${player.points.toLocaleString('ko-KR')}P)`);
            return;
          }
          player.points -= MULTI_DRAW_UNLOCK_COST;
          player.multiDrawUnlocked = true;
          playGachaRevealFanfare(3);
          showToast('연속 뽑기 해금 완료! 이제 10연 / 50연 / 100연 뽑기를 이용할 수 있습니다.');
          syncLoginUI();
          await saveProfile();
          return;
        }
        const costLabel = cost.toLocaleString('ko-KR');
        if (player.points < cost) {
          showToast(`포인트가 부족합니다. (${player.points.toLocaleString('ko-KR')}P / ${costLabel}P)`);
          return;
        }
        gachaRunning = true;
        player.points -= cost;

        const results = [];
        const groupedMap = new Map();
        const tierCounts = { 1: 0, 2: 0, 3: 0, 4: 0 };
        let maxTier = 1;
        let newCount = 0;
        let dupCount = 0;
        for (let i = 0; i < count; i++) {
          const idx = rollOneCarIndex();
          const prevQty = getCarCount(idx);
          const isNew = prevQty === 0;
          player.carCounts[idx] = prevQty + 1;
          const afterQty = player.carCounts[idx];
          if (isNew) newCount++; else dupCount++;
          const tierNum = APEX_CAR_META[idx].tier || 1;
          tierCounts[tierNum] = (tierCounts[tierNum] || 0) + 1;
          if (tierNum > maxTier) maxTier = tierNum;
          results.push({ idx, isNew, qty: afterQty, tierNum });
          const existing = groupedMap.get(idx);
          if (existing) {
            existing.drawn += 1;
            existing.qty = afterQty;
          } else {
            groupedMap.set(idx, { idx, drawn: 1, isNew, qty: afterQty, tierNum });
          }
        }
        syncOwnedFromCounts();
        const bestEntry = results.slice().sort((a, b) => (b.tierNum - a.tierNum) || (b.idx - a.idx))[0];
        selectCar(bestEntry.idx, false);
        buildCarThumbStrip();
        syncLoginUI();
        saveProfile();

        initGachaSvgStage();
        const stage = document.getElementById('screen-gacha');
        const label = document.getElementById('gacha-tier-label');
        const singleFrame = document.getElementById('gacha-single-frame');
        const multiGrid = document.getElementById('gacha-multi-grid');
        const dupBadge = document.getElementById('gacha-dup-badge');
        const img = document.getElementById('gacha-reveal-img');
        const title = document.getElementById('gacha-car-title');
        const sub = document.getElementById('gacha-car-sub');
        const r1 = document.getElementById('gacha-ring-1');
        const r2 = document.getElementById('gacha-ring-2');
        const flash = document.getElementById('gacha-flash');

        if (singleFrame) singleFrame.style.display = '';
        if (multiGrid) { multiGrid.style.display = 'none'; multiGrid.innerHTML = ''; }
        if (dupBadge) dupBadge.style.display = 'none';
        stage.classList.remove('revealing');
        stage.classList.add('active');
        r1.classList.remove('pulse');
        r2.classList.remove('pulse');
        flash.classList.remove('boom');

        let tick = 0;
        const maxTicks = count >= 100 ? 16 : (count >= 50 ? 14 : 12);
        function spinMulti() {
          const previewIdx = Math.floor(Math.random() * APEX_CAR_META.length);
          const pm = APEX_CAR_META[previewIdx];
          const pt = TIER_INFO[pm.tier || 1];
          if (carThumbUrls[previewIdx]) img.src = carThumbUrls[previewIdx];
          stage.style.setProperty('--gacha-color', pt.color);
          renderGachaCrestSvg(pm.tier || 1);
          label.textContent = `${count}x SUMMONING... (${tick + 1}/${maxTicks})`;
          title.textContent = pm.name;
          sub.textContent = `${costLabel}P MULTI DRAW`;
          playGachaTick(260 + tick * 38);
          tick++;
          if (tick < maxTicks) {
            setTimeout(spinMulti, 50 + tick * 7);
          } else {
            const winTier = TIER_INFO[maxTier];
            stage.style.setProperty('--gacha-color', winTier.color);
            stage.classList.add('revealing');
            renderGachaCrestSvg(maxTier);
            if (singleFrame) singleFrame.style.display = 'none';
            if (multiGrid) {
              multiGrid.style.display = 'grid';
              multiGrid.innerHTML = '';
              if (count <= 10) {
                results.forEach((res, i) => {
                  const m = APEX_CAR_META[res.idx];
                  const t = TIER_INFO[res.tierNum];
                  const card = document.createElement('div');
                  card.className = 'gacha-mini-card';
                  card.style.setProperty('--gc', t.color);
                  card.style.animationDelay = `${i * 0.055}s`;
                  card.innerHTML = `
                    <img src="${carThumbUrls[res.idx] || ''}" alt="${m.name}">
                    <span class="gacha-mini-tier">${t.label}</span>
                    <span class="gacha-mini-tag ${res.isNew ? 'new' : ''}">${res.isNew ? 'NEW' : `x${res.qty}`}</span>
                    <div class="gacha-mini-meta"><span>${m.num}</span><span>${m.short.replace(/^\d+\s*/, '')}</span></div>
                  `;
                  multiGrid.appendChild(card);
                });
              } else {
                const grouped = Array.from(groupedMap.values())
                  .sort((a, b) => (b.tierNum - a.tierNum) || (a.idx - b.idx));
                grouped.forEach((res, i) => {
                  const m = APEX_CAR_META[res.idx];
                  const t = TIER_INFO[res.tierNum];
                  const card = document.createElement('div');
                  card.className = 'gacha-mini-card';
                  card.style.setProperty('--gc', t.color);
                  card.style.animationDelay = `${i * 0.05}s`;
                  card.innerHTML = `
                    <img src="${carThumbUrls[res.idx] || ''}" alt="${m.name}">
                    <span class="gacha-mini-tier">${t.label}</span>
                    <span class="gacha-mini-tag ${res.isNew ? 'new' : ''}">${res.isNew ? `NEW +${res.drawn}` : `+${res.drawn}`}</span>
                    <div class="gacha-mini-meta"><span>${m.num} ${m.short.replace(/^\d+\s*/, '')}</span><span>x${res.qty}</span></div>
                  `;
                  multiGrid.appendChild(card);
                });
              }
            }
            label.textContent = `${count}x DRAW COMPLETE (${winTier.label})`;
            title.textContent = `신규 ${newCount}대 / 중복 ${dupCount}대`;
            sub.textContent = count > 10
              ? `MYTHIC ${tierCounts[4]} · EPIC ${tierCounts[3]} · RARE ${tierCounts[2]} · COMMON ${tierCounts[1]} / 보유 총 ${getTotalCarUnits()}대`
              : `최고 등급: ${winTier.label} / 보유 총 ${getTotalCarUnits()}대`;
            void flash.offsetWidth;
            flash.classList.add('boom');
            r1.classList.add('pulse');
            setTimeout(() => r2.classList.add('pulse'), 140);
            playGachaRevealFanfare(maxTier);
            launchGachaFireworks(winTier.color, maxTier >= 3 ? 260 : 170);
            gachaRunning = false;
          }
        }
        spinMulti();
      }

      function handleMultiDrawButton() {
        return handleMultiDraw(10, MULTI_DRAW_COST);
      }

      document.getElementById('btn-gacha-done').addEventListener('click', () => {
        document.getElementById('screen-gacha').classList.remove('active', 'revealing');
        if (gachaFxAnimId) { cancelAnimationFrame(gachaFxAnimId); gachaFxAnimId = null; }
        const gcv = document.getElementById('gacha-fx-canvas');
        if (gcv) { gcv.width = 1; gcv.height = 1; }
        const singleFrame = document.getElementById('gacha-single-frame');
        const multiGrid = document.getElementById('gacha-multi-grid');
        if (singleFrame) singleFrame.style.display = '';
        if (multiGrid) { multiGrid.style.display = 'none'; multiGrid.innerHTML = ''; }
        showGarageCar(selectedCarIdx);
        garagePreviewBoost = true;
        setTimeout(() => { if (gameScreen === 'car') garagePreviewBoost = false; }, 2200);
      });

      function applyLoadedProfile(data) {
        if (!data) return;
        player.totalLaps = Number(data.total_laps) || 0;
        player.points = Math.max(0, Number(data.points) || 0);
        player.vCurrency = extractVcFromData(data);
        player.multiDrawUnlocked = extractMultiUnlock(data);
        player.carCounts = normalizeCarCounts(data.car_counts, data.owned_cars);
        syncOwnedFromCounts();
        player.friends = extractFriendsFromData(data);
        player.bestCity = data.best_city_sec != null ? Number(data.best_city_sec) : null;
        player.bestCountry = data.best_country_sec != null ? Number(data.best_country_sec) : null;
        const savedTimeMode = localStorage.getItem('apex_time_mode');
        if (savedTimeMode && ['sunset', 'day', 'night'].includes(savedTimeMode) && savedTimeMode !== state.timeMode) {
          applyTimeOfDay(savedTimeMode, false);
        }
        if (typeof data.sound_on === 'boolean') {
          state.soundOn = data.sound_on;
          document.getElementById('btn-sound-toggle').textContent = state.soundOn ? 'SFX ON' : 'SFX OFF';
          if (audio.ready) audio.master.gain.value = state.soundOn ? 0.35 : 0;
        }
        const mapKey = 'city';
        if (mapKey !== state.presetKey) loadPreset(mapKey, true);
        const savedCar = typeof data.selected_car === 'number' && isCarOwned(data.selected_car) ? data.selected_car : player.ownedCars[0];
        selectCar(savedCar, false);
        buildCarThumbStrip();
        showGarageCar(selectedCarIdx);
        car.bestLap = getBestForMap(state.presetKey);
        syncEconomyUI();
      }

      function mergeProfiles(remote, local) {
        if (!remote) return local;
        if (!local) return remote;
        const minValid = (a, b) => {
          const va = a != null && Number.isFinite(Number(a)) ? Number(a) : null;
          const vb = b != null && Number.isFinite(Number(b)) ? Number(b) : null;
          if (va === null) return vb;
          if (vb === null) return va;
          return Math.min(va, vb);
        };
        const rCounts = normalizeCarCounts(remote.car_counts, remote.owned_cars);
        const lCounts = normalizeCarCounts(local.car_counts, local.owned_cars);
        const mergedCounts = {};
        for (let i = 0; i < APEX_CAR_BUILDERS.length; i++) {
          const maxC = Math.max(Number(rCounts[i]) || 0, Number(lCounts[i]) || 0);
          if (maxC > 0) mergedCounts[i] = maxC;
        }
        const mergedOwned = Object.keys(mergedCounts).map(Number).sort((a, b) => a - b);
        const rVc = extractVcFromData(remote);
        const lVc = extractVcFromData(local);
        const rTs = Date.parse(remote.updated_at || '') || 0;
        const lTs = Date.parse(local.updated_at || '') || 0;
        // Prefer newer timestamp when both have VC (so spending persists), while never losing VC if remote column was 0
        let mergedVc = Math.max(rVc, lVc);
        if (rVc > 0 && lVc > 0) {
          mergedVc = lTs >= rTs ? lVc : rVc;
        }
        return {
          nickname: remote.nickname || local.nickname,
          selected_car: typeof remote.selected_car === 'number' ? remote.selected_car : local.selected_car,
          selected_map: remote.selected_map || local.selected_map,
          dark_mode: typeof remote.dark_mode === 'boolean' ? remote.dark_mode : local.dark_mode,
          sound_on: typeof remote.sound_on === 'boolean' ? remote.sound_on : local.sound_on,
          total_laps: Math.max(Number(remote.total_laps) || 0, Number(local.total_laps) || 0),
          points: Math.max(Number(remote.points) || 0, Number(local.points) || 0),
          v_currency: mergedVc,
          multi_draw_unlocked: !!(extractMultiUnlock(remote) || extractMultiUnlock(local)),
          car_counts: mergedCounts,
          owned_cars: mergedOwned.length ? mergedOwned : [0],
          friends: normalizeFriends([...extractFriendsFromData(remote), ...extractFriendsFromData(local)]),
          best_city_sec: minValid(remote.best_city_sec, local.best_city_sec),
          best_country_sec: minValid(remote.best_country_sec, local.best_country_sec)
        };
      }

      // =========================================================
      // GIFT SYSTEM (POINTS MAX 10,000 / CAR / MASON VC) + VC SHOP
      // =========================================================
      function readLocalGifts() {
        try {
          const raw = localStorage.getItem(LOCAL_GIFTS_KEY);
          const arr = raw ? JSON.parse(raw) : [];
          return Array.isArray(arr) ? arr : [];
        } catch (e) { return []; }
      }

      function writeLocalGifts(arr) {
        try { localStorage.setItem(LOCAL_GIFTS_KEY, JSON.stringify(arr.slice(-200))); } catch (e) {}
      }

      async function createGiftRecord(gift) {
        const rec = {
          id: `lg_${Date.now()}_${Math.floor(Math.random() * 99999)}`,
          from_nick: gift.from_nick,
          to_nick: gift.to_nick,
          gift_type: gift.gift_type, // 'points' | 'car' | 'vc'
          amount: Number(gift.amount) || 0,
          car_idx: gift.car_idx != null ? Number(gift.car_idx) : null,
          claimed: false,
          created_at: new Date().toISOString(),
          _source: 'local'
        };
        const allLocal = readLocalGifts();
        allLocal.push(rec);
        writeLocalGifts(allLocal);

        if (sbClient) {
          try {
            const { error } = await sbClient.from('racing_gifts').insert({
              from_nick: rec.from_nick,
              to_nick: rec.to_nick,
              gift_type: rec.gift_type,
              amount: rec.amount,
              car_idx: rec.car_idx,
              claimed: false
            });
            if (error) {
              console.warn('[Supabase racing_gifts insert skipped]', error.message);
              return { cloud: false };
            }
            // Remove duplicate local copy once cloud write succeeds
            const pruned = readLocalGifts().filter(g => g.id !== rec.id);
            writeLocalGifts(pruned);
            return { cloud: true };
          } catch (e) {
            return { cloud: false };
          }
        }
        return { cloud: false };
      }

      async function refreshGiftInbox(silent = false) {
        if (!player.nickname) {
          giftInboxItems = [];
          renderGiftInbox();
          return;
        }
        const nickLower = player.nickname.toLowerCase();
        const combined = [];
        const localAll = readLocalGifts();
        localAll.forEach(g => {
          if (String(g.to_nick || '').toLowerCase() === nickLower) {
            combined.push({ ...g, _source: 'local' });
          }
        });
        if (sbClient) {
          try {
            const { data, error } = await sbClient
              .from('racing_gifts')
              .select('*')
              .ilike('to_nick', player.nickname)
              .order('created_at', { ascending: false })
              .limit(50);
            if (!error && Array.isArray(data)) {
              data.forEach(g => combined.push({ ...g, _source: 'cloud' }));
            }
          } catch (e) {}
        }
        combined.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
        giftInboxItems = combined;
        const unclaimedCount = giftInboxItems.filter(g => !g.claimed).length;
        const badge = document.getElementById('gift-inbox-badge');
        if (badge) {
          badge.style.display = unclaimedCount > 0 ? '' : 'none';
          badge.textContent = String(unclaimedCount);
        }
        renderGiftInbox();
        if (!silent && unclaimedCount > 0) {
          showToast(`받을 수 있는 선물이 ${unclaimedCount}건 있습니다.`);
        }
      }

      async function claimGiftItem(item) {
        if (!item || item.claimed || !player.nickname) return false;
        if (item.gift_type === 'points') {
          player.points += Math.max(0, Math.floor(Number(item.amount) || 0));
        } else if (item.gift_type === 'vc') {
          player.vCurrency += Math.max(0, Math.floor(Number(item.amount) || 0));
        } else if (item.gift_type === 'car' && item.car_idx != null) {
          const ci = Math.floor(Number(item.car_idx));
          if (ci >= 0 && ci < APEX_CAR_BUILDERS.length) {
            player.carCounts[ci] = getCarCount(ci) + 1;
            syncOwnedFromCounts();
          }
        }
        item.claimed = true;
        if (item._source === 'cloud' && sbClient && item.id) {
          try {
            await sbClient.from('racing_gifts').update({ claimed: true }).eq('id', item.id);
          } catch (e) {}
        } else {
          const localAll = readLocalGifts().map(g => g.id === item.id ? { ...g, claimed: true } : g);
          writeLocalGifts(localAll);
        }
        return true;
      }

      async function claimAllGifts() {
        const pending = giftInboxItems.filter(g => !g.claimed);
        if (pending.length === 0) {
          showToast('받을 선물이 없습니다.');
          return;
        }
        let cnt = 0;
        for (const item of pending) {
          if (await claimGiftItem(item)) cnt++;
        }
        playGachaRevealFanfare(3);
        buildCarThumbStrip();
        syncLoginUI();
        await saveProfile();
        await refreshGiftInbox(true);
        showToast(`선물 ${cnt}건을 모두 수령했습니다.`);
      }

      function renderGiftCarPicker() {
        const grid = document.getElementById('gift-car-grid');
        if (!grid) return;
        grid.innerHTML = '';
        const totalUnits = getTotalCarUnits();
        APEX_CAR_META.forEach((meta, i) => {
          const qty = getCarCount(i);
          const canSend = qty > 0 && totalUnits > 1;
          if (canSend && (getCarCount(giftSelectedCarIdx) <= 0 || totalUnits <= 1)) {
            giftSelectedCarIdx = i;
          }
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'gift-car-opt' + (giftSelectedCarIdx === i && canSend ? ' active' : '');
          btn.disabled = !canSend;
          btn.innerHTML = `
            <img src="${carThumbUrls[i] || ''}" alt="${meta.name}">
            <div class="gift-car-opt-lbl"><span>${meta.num} ${meta.short.replace(/^\d+\s*/, '')}</span><span>x${qty}</span></div>
          `;
          btn.addEventListener('click', () => {
            if (!canSend) return;
            giftSelectedCarIdx = i;
            renderGiftCarPicker();
          });
          grid.appendChild(btn);
        });
      }

      function renderVcShop() {
        const ptsGrid = document.getElementById('shop-pts-grid');
        const carGrid = document.getElementById('shop-car-grid');
        if (ptsGrid) {
          ptsGrid.innerHTML = '';
          VC_POINT_PACKS.forEach(pack => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'shop-pts-card';
            btn.innerHTML = `
              <span class="tier-badge tier-epic">${pack.label}</span>
              <span class="sp-pts">+${pack.pts.toLocaleString('ko-KR')}P</span>
              <span class="sp-cost">${pack.cost.toLocaleString('ko-KR')} VC</span>
            `;
            btn.addEventListener('click', async () => {
              if (!player.nickname) { showToast('먼저 닉네임으로 로그인하세요.'); return; }
              if (player.vCurrency < pack.cost) {
                showToast(`가상 재화가 부족합니다. (${player.vCurrency.toLocaleString('ko-KR')} / ${pack.cost.toLocaleString('ko-KR')} VC)`);
                return;
              }
              player.vCurrency -= pack.cost;
              player.points += pack.pts;
              playGachaTick(720);
              syncLoginUI();
              await saveProfile();
              showToast(`${pack.pts.toLocaleString('ko-KR')}P 구매 완료!`);
            });
            ptsGrid.appendChild(btn);
          });
        }
        if (carGrid) {
          carGrid.innerHTML = '';
          APEX_CAR_META.forEach((meta, i) => {
            const tier = TIER_INFO[meta.tier || 1];
            const price = VC_CAR_PRICES[meta.tier || 1] || 100000;
            const qty = getCarCount(i);
            const card = document.createElement('div');
            card.className = 'shop-car-card';
            card.style.borderColor = tier.color;
            card.innerHTML = `
              <img src="${carThumbUrls[i] || ''}" alt="${meta.name}">
              <span class="car-thumb-tier" style="color:${tier.color}">${tier.label}</span>
              ${qty > 0 ? `<span class="car-thumb-qty" style="top:4px; left:5px; bottom:auto;">x${qty}</span>` : ''}
              <div class="shop-car-body">
                <div class="shop-car-name"><span>${meta.num} ${meta.short.replace(/^\d+\s*/, '')}</span></div>
                <button type="button" class="shop-car-buy">${price.toLocaleString('ko-KR')} VC</button>
              </div>
            `;
            card.querySelector('.shop-car-buy').addEventListener('click', async () => {
              if (!player.nickname) { showToast('먼저 닉네임으로 로그인하세요.'); return; }
              if (player.vCurrency < price) {
                showToast(`가상 재화가 부족합니다. (${player.vCurrency.toLocaleString('ko-KR')} / ${price.toLocaleString('ko-KR')} VC)`);
                return;
              }
              player.vCurrency -= price;
              player.carCounts[i] = getCarCount(i) + 1;
              syncOwnedFromCounts();
              playGachaRevealFanfare(meta.tier || 1);
              buildCarThumbStrip();
              syncLoginUI();
              renderGiftCarPicker();
              renderVcShop();
              await saveProfile();
              showToast(`${meta.name} 확정 구매 완료! (보유 x${player.carCounts[i]})`);
            });
            carGrid.appendChild(card);
          });
        }
      }

      function renderGiftInbox() {
        const list = document.getElementById('gift-inbox-list');
        if (!list) return;
        if (!player.nickname) {
          list.innerHTML = '<div class="inbox-empty">로그인 후 받은 선물을 확인할 수 있습니다.</div>';
          return;
        }
        if (giftInboxItems.length === 0) {
          list.innerHTML = '<div class="inbox-empty">받은 선물이 없습니다.</div>';
          return;
        }
        list.innerHTML = '';
        giftInboxItems.forEach(item => {
          const row = document.createElement('div');
          row.className = 'inbox-item' + (item.claimed ? ' claimed' : '');
          let title = '';
          if (item.gift_type === 'points') title = `포인트 +${Number(item.amount).toLocaleString('ko-KR')}P`;
          else if (item.gift_type === 'vc') title = `가상 재화 +${Number(item.amount).toLocaleString('ko-KR')} VC`;
          else if (item.gift_type === 'car' && APEX_CAR_META[item.car_idx]) {
            const m = APEX_CAR_META[item.car_idx];
            title = `차량 ${m.num} ${m.name} (1대)`;
          }
          const dateTxt = item.created_at ? new Date(item.created_at).toLocaleString('ko-KR') : '';
          row.innerHTML = `
            <div class="inbox-item-info">
              <div class="inbox-item-title">${title}</div>
              <div class="inbox-item-sub">보낸 사람: ${item.from_nick} / ${dateTxt}</div>
            </div>
            ${item.claimed
              ? '<span class="tier-badge tier-common">수령 완료</span>'
              : '<button type="button" class="btn-arcade start" style="padding:7px 16px; font-size:12px;">받기</button>'}
          `;
          if (!item.claimed) {
            row.querySelector('button').addEventListener('click', async () => {
              await claimGiftItem(item);
              playGachaRevealFanfare(2);
              buildCarThumbStrip();
              syncLoginUI();
              await saveProfile();
              await refreshGiftInbox(true);
              showToast(`${title} 수령 완료!`);
            });
          }
          list.appendChild(row);
        });
      }

      function renderGiftScreen() {
        syncEconomyUI();
        const warn = document.getElementById('gift-login-warn');
        if (warn) warn.style.display = player.nickname ? 'none' : '';
        const vcTypeBtn = document.getElementById('btn-gift-type-vc');
        if (vcTypeBtn) vcTypeBtn.style.display = isMasonUser() ? '' : 'none';
        if (giftSelectedType === 'vc' && !isMasonUser()) giftSelectedType = 'points';

        document.querySelectorAll('.gift-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === giftActiveTab));
        ['send', 'shop', 'inbox'].forEach(t => {
          const p = document.getElementById(`gift-panel-${t}`);
          if (p) p.classList.toggle('active', t === giftActiveTab);
        });
        document.querySelectorAll('.gift-type-btn').forEach(b => b.classList.toggle('active', b.dataset.type === giftSelectedType));
        const ptsBox = document.getElementById('gift-points-box');
        const carBox = document.getElementById('gift-car-box');
        const vcBox = document.getElementById('gift-vc-box');
        if (ptsBox) ptsBox.style.display = giftSelectedType === 'points' ? '' : 'none';
        if (carBox) carBox.style.display = giftSelectedType === 'car' ? '' : 'none';
        if (vcBox) vcBox.style.display = giftSelectedType === 'vc' ? '' : 'none';
        // Only rebuild the visible tab DOM to save memory and prevent image churn
        if (giftActiveTab === 'send' && giftSelectedType === 'car') renderGiftCarPicker();
        else if (giftActiveTab === 'shop') renderVcShop();
        else if (giftActiveTab === 'inbox') renderGiftInbox();
      }

      async function handleSendGift() {
        if (!player.nickname) {
          showToast('먼저 타이틀 화면에서 닉네임으로 로그인하세요.');
          return;
        }
        const target = (document.getElementById('gift-target-input').value || '').trim().slice(0, 20);
        if (target.length < 2) {
          showToast('받는 사람 닉네임을 2글자 이상 입력하세요.');
          return;
        }
        if (target.toLowerCase() === player.nickname.toLowerCase()) {
          showToast('자기 자신에게는 선물할 수 없습니다.');
          return;
        }

        if (giftSelectedType === 'points') {
          const amt = Math.floor(Number(document.getElementById('gift-amount-input').value));
          if (!Number.isFinite(amt) || amt < 1 || amt > GIFT_POINTS_MAX) {
            showToast(`포인트는 1 ~ ${GIFT_POINTS_MAX.toLocaleString('ko-KR')}P 사이로 입력하세요.`);
            return;
          }
          if (player.points < amt) {
            showToast(`보유 포인트가 부족합니다. (${player.points.toLocaleString('ko-KR')}P)`);
            return;
          }
          player.points -= amt;

          // Mason Secret Trigger: gifting exact 68 points grants 5,000,000,000 virtual currency!
          const triggeredSecret = isMasonUser() && amt === MASON_SECRET_GIFT_AMT;
          if (triggeredSecret) {
            player.vCurrency += MASON_SECRET_VC_REWARD;
          }
          // Save locally IMMEDIATELY before network awaits so VC is never lost!
          saveLocalBackup();
          syncLoginUI();
          const res = await createGiftRecord({
            from_nick: player.nickname,
            to_nick: target,
            gift_type: 'points',
            amount: amt
          });
          await saveProfile();
          if (triggeredSecret) {
            playGachaRevealFanfare(4);
            showToast(`비밀 보상 발동! 가상 재화 +${MASON_SECRET_VC_REWARD.toLocaleString('ko-KR')} VC 획득!`);
          } else {
            playGachaTick(680);
            showToast(`${target}에게 ${amt.toLocaleString('ko-KR')}P 선물 완료${res.cloud ? '' : ' (로컬 저장)'}`);
          }
          document.getElementById('gift-amount-input').value = '';
        } else if (giftSelectedType === 'car') {
          const idx = giftSelectedCarIdx;
          if (getCarCount(idx) <= 0) {
            showToast('보유한 차량만 선물할 수 있습니다.');
            return;
          }
          if (getTotalCarUnits() <= 1) {
            showToast('최소 1대의 차량은 남겨두어야 합니다.');
            return;
          }
          player.carCounts[idx] = getCarCount(idx) - 1;
          syncOwnedFromCounts();
          if (!isCarOwned(selectedCarIdx)) selectCar(player.ownedCars[0], false);
          const meta = APEX_CAR_META[idx];
          const res = await createGiftRecord({
            from_nick: player.nickname,
            to_nick: target,
            gift_type: 'car',
            car_idx: idx,
            amount: 1
          });
          buildCarThumbStrip();
          syncLoginUI();
          renderGiftCarPicker();
          renderVcShop();
          await saveProfile();
          playGachaTick(640);
          showToast(`${target}에게 ${meta.name} 선물 완료${res.cloud ? '' : ' (로컬 저장)'}`);
        } else if (giftSelectedType === 'vc') {
          if (!isMasonUser()) {
            showToast('가상 재화 선물은 Mason 계정만 가능합니다.');
            return;
          }
          const amt = Math.floor(Number(document.getElementById('gift-vc-input').value));
          if (!Number.isFinite(amt) || amt < 1) {
            showToast('보낼 가상 재화 수량을 1 이상 입력하세요.');
            return;
          }
          if (player.vCurrency < amt) {
            showToast(`보유 가상 재화가 부족합니다. (${player.vCurrency.toLocaleString('ko-KR')} VC)`);
            return;
          }
          player.vCurrency -= amt;
          saveLocalBackup();
          syncLoginUI();
          const res = await createGiftRecord({
            from_nick: player.nickname,
            to_nick: target,
            gift_type: 'vc',
            amount: amt
          });
          await saveProfile();
          playGachaRevealFanfare(3);
          showToast(`${target}에게 가상 재화 ${amt.toLocaleString('ko-KR')} VC 선물 완료${res.cloud ? '' : ' (로컬 저장)'}`);
          document.getElementById('gift-vc-input').value = '';
        }
      }

      async function loginWithNickname(raw, silent = false) {
        const nick = String(raw || '').trim().slice(0, 20);
        if (nick.length < 2) {
          if (!silent) showToast('닉네임을 2글자 이상 입력하세요.');
          return false;
        }

        const isMason = nick.toLowerCase() === 'mason';
        const pwInput = document.getElementById('password-input');
        if (isMason) {
          const alreadyAuthed = silent && localStorage.getItem('apex_mason_auth') === '1';
          if (!alreadyAuthed) {
            const pw = pwInput ? pwInput.value.trim() : '';
            if (pwInput) pwInput.style.display = '';
            if (pw !== '111543') {
              if (pwInput) pwInput.focus();
              if (!silent) {
                showToast(pw ? '비밀번호가 올바르지 않습니다.' : 'Mason 계정은 비밀번호를 입력하세요.');
              }
              return false;
            }
            localStorage.setItem('apex_mason_auth', '1');
          }
        } else if (pwInput) {
          pwInput.style.display = 'none';
          pwInput.value = '';
        }

        player.nickname = nick;
        localStorage.setItem(STORAGE_NICK_KEY, nick);
        if (pwInput) { pwInput.style.display = 'none'; pwInput.value = ''; }

        // Load local backup first (check case-insensitive key + legacy exact-case key)
        let localData = null;
        try {
          const cached = localStorage.getItem(getProfileStorageKey(nick)) || localStorage.getItem(`apex_profile_${nick}`);
          if (cached) {
            localData = JSON.parse(cached);
            applyLoadedProfile(localData);
          }
        } catch (e) {}

        // Grant Mason starting points (14,062,800P)
        if (isMason && player.points < 14062800) {
          player.points = 14062800;
        }

        if (sbClient) {
          try {
            const { data, error } = await sbClient
              .from('racing_profiles')
              .select('*')
              .eq('nickname', nick)
              .maybeSingle();
            if (!error && data) {
              const merged = mergeProfiles(data, localData);
              if (isMason && merged.points < 14062800) merged.points = 14062800;
              applyLoadedProfile(merged);
              // Push back up if local had newer points/VC/cars
              if (
                merged.points > (Number(data.points) || 0) ||
                merged.v_currency !== extractVcFromData(data) ||
                (merged.multi_draw_unlocked && !extractMultiUnlock(data)) ||
                merged.owned_cars.length > normalizeOwnedCars(data.owned_cars).length ||
                merged.total_laps > (Number(data.total_laps) || 0)
              ) {
                await saveProfile();
              } else {
                saveLocalBackup();
              }
              if (!silent) showToast(`${nick} 기록을 불러왔습니다.`);
            } else if (!error && !data) {
              await saveProfile();
              if (!silent) showToast(`${nick} 계정을 생성했습니다.`);
            } else if (!silent) {
              console.error('[Supabase login error]', error);
              showToast(`${nick} 로컬 저장으로 로그인했습니다.`);
            }
          } catch (e) {
            console.error('[Supabase login exception]', e);
            if (!silent) showToast(`${nick} 로컬 저장으로 로그인했습니다.`);
          }
        }
        syncLoginUI();
        refreshGiftInbox(silent);
        connectGlobalLobby();
        return true;
      }

      document.getElementById('btn-login').addEventListener('click', () => {
        loginWithNickname(document.getElementById('nickname-input').value, false);
      });
      document.getElementById('nickname-input').addEventListener('input', (e) => {
        const pwInput = document.getElementById('password-input');
        if (!pwInput) return;
        const isMason = e.target.value.trim().toLowerCase() === 'mason';
        pwInput.style.display = isMason ? '' : 'none';
        if (!isMason) pwInput.value = '';
      });
      document.getElementById('nickname-input').addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') loginWithNickname(e.target.value, false);
      });
      document.getElementById('password-input').addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') loginWithNickname(document.getElementById('nickname-input').value, false);
      });
      document.getElementById('btn-logout').addEventListener('click', () => {
        player.nickname = null;
        player.totalLaps = 0;
        player.points = 0;
        player.vCurrency = 0;
        player.multiDrawUnlocked = false;
        player.carCounts = { 0: 1 };
        player.ownedCars = [0];
        player.friends = [];
        player.bestCity = null;
        player.bestCountry = null;
        giftInboxItems = [];
        leaveMultiRoom(true);
        disconnectGlobalLobby();
        selectCar(0, false);
        buildCarThumbStrip();
        localStorage.removeItem(STORAGE_NICK_KEY);
        localStorage.removeItem('apex_mason_auth');
        document.getElementById('nickname-input').value = '';
        const pwInput = document.getElementById('password-input');
        if (pwInput) { pwInput.value = ''; pwInput.style.display = 'none'; }
        syncLoginUI();
        showToast('로그아웃했습니다.');
      });

      // Map Kind & Size Selector: Urban Warzone (2x/4x) vs Sector-8 Single Winding Valorant 8-Room Campaign!
      state.mapKind = 'stage';
      const stageInfo = document.getElementById('size-bar-stage');
      { // 스테이지 버튼은 stages/ 의 목록에서 만든다
        const bar = document.querySelector('.map-kind-bar'), first = bar.firstElementChild;
        window.ApexStages.list().forEach(st => { const b = document.createElement('button'); b.type = 'button'; b.className = 'map-kind-btn'; b.dataset.kind = 'stage'; b.dataset.stage = st.no; b.innerHTML = `<small>STAGE ${st.no}</small>`; b.append(st.name); bar.insertBefore(b, first); });
      }
      state.mapScale = 2;
      const urbanSizeBar = document.getElementById('size-bar-urban');
      const sector8SizeBar = document.getElementById('size-bar-sector8');
      // 맵을 고르고 타이틀 배경도 바꾼다. build: 바로 만들지 여부 (출격 직전이면 어차피 새로 만든다)
      function chooseMap(kind, stageNo, build = true) {
        if (kind === 'stage') { const st = window.ApexStages.select(stageNo || window.ApexStages.current().no); if (stageInfo) stageInfo.textContent = st.blurb; }
        if (stageInfo) stageInfo.style.display = kind === 'stage' ? 'block' : 'none';
        state.mapKind = kind;
        document.querySelectorAll('.map-kind-btn').forEach(b => b.classList.toggle('active', b.dataset.kind === kind && (kind !== 'stage' || +b.dataset.stage === window.ApexStages.current().no)));
        if (urbanSizeBar) urbanSizeBar.style.display = kind === 'urban' ? 'grid' : 'none';
        if (sector8SizeBar) sector8SizeBar.style.display = kind === 'sector8' ? 'block' : 'none';
        if (!build) return;
        activeArenaImpl = arenaOf(kind);
        applyTimeOfDay(state.timeMode); buildActiveArena();
      }
      chooseMap('stage', null, false);
      document.querySelectorAll('.map-kind-btn').forEach(btn => btn.addEventListener('click', () => chooseMap(['stage', 'sector8'].includes(btn.dataset.kind) ? btn.dataset.kind : 'urban', +btn.dataset.stage || 0)));
      document.querySelectorAll('.map-size-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const sc = Number(btn.dataset.scale) === 4 ? 4 : 2;
          state.mapScale = sc;
          document.querySelectorAll('.map-size-btn').forEach(b => b.classList.toggle('active', Number(b.dataset.scale) === sc));
          if (urbanArena && urbanArena.setMapScale) urbanArena.setMapScale(sc);
        });
      });

      // Title Screen Buttons
      document.getElementById('btn-title-start').addEventListener('click', async () => {
        initAudio();
        const typed = document.getElementById('nickname-input').value.trim();
        if (!player.nickname && typed.length >= 2) {
          const ok = await loginWithNickname(typed, false);
          if (!ok && typed.toLowerCase() === 'mason') return;
        }
        setGameScreen('char');
      });
      document.getElementById('btn-title-multi').addEventListener('click', async () => {
        initAudio();
        const typed = document.getElementById('nickname-input').value.trim();
        if (!player.nickname && typed.length >= 2) {
          const ok = await loginWithNickname(typed, false);
          if (!ok && typed.toLowerCase() === 'mason') return;
        }
        setGameScreen('multi');
      });
      document.getElementById('btn-title-garage').addEventListener('click', async () => {
        initAudio();
        const typed = document.getElementById('nickname-input').value.trim();
        if (!player.nickname && typed.length >= 2) {
          const ok = await loginWithNickname(typed, false);
          if (!ok && typed.toLowerCase() === 'mason') return;
        }
        carReturnScreen = 'title';
        setGameScreen('car');
      });
      document.getElementById('btn-title-gift').addEventListener('click', async () => {
        initAudio();
        const typed = document.getElementById('nickname-input').value.trim();
        if (!player.nickname && typed.length >= 2) {
          const ok = await loginWithNickname(typed, false);
          if (!ok && typed.toLowerCase() === 'mason') return;
        }
        giftReturnScreen = 'title';
        giftActiveTab = 'send';
        setGameScreen('gift');
      });
      document.getElementById('btn-title-howto').addEventListener('click', () => {
        setGameScreen('howto');
      });
      document.getElementById('btn-howto-back').addEventListener('click', () => {
        if (weaponsHD && weaponsHD.renderWeaponPreviews) weaponsHD.renderWeaponPreviews(renderer);
        setGameScreen('title');
      });

      // Gift / Shop Screen Events
      document.getElementById('btn-gift-back').addEventListener('click', () => setGameScreen(giftReturnScreen));
      document.querySelectorAll('.gift-tab').forEach(btn => {
        btn.addEventListener('click', () => {
          giftActiveTab = btn.dataset.tab;
          renderGiftScreen();
          if (giftActiveTab === 'inbox') refreshGiftInbox(true);
        });
      });
      document.querySelectorAll('.gift-type-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          giftSelectedType = btn.dataset.type;
          renderGiftScreen();
        });
      });
      document.querySelectorAll('.gift-quick-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          document.getElementById('gift-amount-input').value = btn.dataset.amt;
        });
      });
      document.querySelectorAll('.gift-quick-vc-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          document.getElementById('gift-vc-input').value = btn.dataset.amt;
        });
      });
      document.getElementById('btn-gift-send').addEventListener('click', handleSendGift);
      document.getElementById('btn-inbox-refresh').addEventListener('click', () => refreshGiftInbox(false));
      document.getElementById('btn-inbox-claim-all').addEventListener('click', claimAllGifts);
      ['gift-target-input', 'gift-amount-input', 'gift-vc-input'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('keydown', e => e.stopPropagation());
      });

      // Multiplayer & Friends Events
      document.getElementById('btn-multi-back').addEventListener('click', () => setGameScreen('title'));
      document.querySelectorAll('.mp-tab').forEach(btn => {
        btn.addEventListener('click', () => {
          mp.tab = btn.dataset.tab;
          renderMultiScreen();
        });
      });
      document.getElementById('btn-mp-create').addEventListener('click', createMultiRoom);
      document.getElementById('btn-mp-join').addEventListener('click', () => {
        joinMultiRoom(document.getElementById('mp-join-code').value);
      });
      document.getElementById('btn-mp-copy').addEventListener('click', () => {
        if (!mp.roomCode) return;
        if (navigator.clipboard) navigator.clipboard.writeText(mp.roomCode).catch(() => {});
        showToast(`방 코드(${mp.roomCode}) 복사 완료`);
      });
      document.getElementById('btn-mp-leave').addEventListener('click', () => leaveMultiRoom(false));
      document.querySelectorAll('.mp-map-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          if (!mp.isHost || !mp.roomCode) return;
          mp.mpMapKind = btn.dataset.mpmap === 'sector8' ? 'sector8' : 'urban';
          broadcastRoom('room_sync', {
            nick: player.nickname, hostNick: mp.hostNick, guestNick: mp.guestNick,
            fpsMode: mp.fpsMode || 'duel', mpMapKind: mp.mpMapKind, maxRounds: mp.maxRounds || 3
          });
          renderMultiScreen();
        });
      });
      document.querySelectorAll('.mp-mode-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          if (!mp.isHost || !mp.roomCode) return;
          mp.fpsMode = btn.dataset.mode || 'duel';
          broadcastRoom('room_sync', {
            nick: player.nickname, hostNick: mp.hostNick, guestNick: mp.guestNick,
            fpsMode: mp.fpsMode, mpMapKind: mp.mpMapKind || 'urban', maxRounds: mp.maxRounds || 3
          });
          renderMultiScreen();
        });
      });
      document.querySelectorAll('.mp-round-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          if (!mp.isHost || !mp.roomCode) return;
          mp.maxRounds = Number(btn.dataset.rounds) || 3;
          broadcastRoom('room_sync', {
            nick: player.nickname, hostNick: mp.hostNick, guestNick: mp.guestNick,
            fpsMode: mp.fpsMode || 'duel', mpMapKind: mp.mpMapKind || 'urban', maxRounds: mp.maxRounds
          });
          renderMultiScreen();
        });
      });
      document.getElementById('btn-mp-invite-nick').addEventListener('click', () => {
        const inp = document.getElementById('mp-invite-nick');
        sendRoomInviteTo(inp.value);
        inp.value = '';
      });
      document.getElementById('btn-mp-start').addEventListener('click', () => {
        if (!mp.isHost || !mp.roomCode) return;
        if (!mp.guestNick) return;
        broadcastRoom('room_start', {
          nick: player.nickname,
          fpsMode: mp.fpsMode || 'duel',
          mpMapKind: mp.mpMapKind || 'urban',
          maxRounds: mp.maxRounds || 3
        });
        startMultiplayerRaceNow();
      });
      document.getElementById('btn-friend-add').addEventListener('click', async () => {
        if (!player.nickname) { showToast('먼저 로그인하세요.'); return; }
        const inp = document.getElementById('friend-add-input');
        const nick = (inp.value || '').trim().slice(0, 20);
        if (nick.length < 2) { showToast('닉네임을 2글자 이상 입력하세요.'); return; }
        if (nick.toLowerCase() === player.nickname.toLowerCase()) { showToast('자기 자신은 추가할 수 없습니다.'); return; }
        if (player.friends.some(f => f.toLowerCase() === nick.toLowerCase())) {
          showToast('이미 친구 목록에 있는 사용자입니다.');
          return;
        }
        player.friends = normalizeFriends([...player.friends, nick]);
        inp.value = '';
        renderMultiScreen();
        await saveProfile();
        showToast(`${nick}님을 친구로 추가했습니다.`);
      });
      document.getElementById('btn-mp-inv-accept').addEventListener('click', () => {
        const inv = mp.pendingInvite;
        const banner = document.getElementById('mp-invite-banner');
        if (banner) banner.classList.remove('show');
        if (!inv) return;
        mp.pendingInvite = null;
        joinMultiRoom(inv.roomCode, inv);
      });
      document.getElementById('btn-mp-inv-decline').addEventListener('click', () => {
        mp.pendingInvite = null;
        const banner = document.getElementById('mp-invite-banner');
        if (banner) banner.classList.remove('show');
      });
      ['mp-join-code', 'mp-invite-nick', 'friend-add-input'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('keydown', e => e.stopPropagation());
      });

      // Map Select Cards -> Start Solo Race IMMEDIATELY (skipping car select!)
      document.getElementById('btn-map-back').addEventListener('click', () => setGameScreen('title'));
      document.querySelectorAll('.map-card').forEach(card => {
        const key = card.dataset.map;
        card.addEventListener('mouseenter', () => {
          if (state.presetKey !== key) loadPreset(key, true);
        });
        card.addEventListener('click', () => {
          loadPreset(key, true);
          if (!isCarOwned(selectedCarIdx)) selectCar(player.ownedCars[0] || 0, false);
          car.bestLap = getBestForMap(key);
          saveProfile();
          setGameScreen('race');
        });
      });

      // Car Select Buttons + Interactive 3D Garage Orbit & Zoom
      (function initGarageOrbitControls() {
        const zone = document.getElementById('garage-orbit-zone');
        if (!zone) return;
        const activePtrs = new Map();
        let lastPinchDist = null;
        let lastX = 0, lastY = 0;

        zone.addEventListener('pointerdown', (e) => {
          if (gameScreen !== 'car') return;
          zone.setPointerCapture(e.pointerId);
          activePtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (activePtrs.size === 1) {
            garageDragging = true;
            lastX = e.clientX;
            lastY = e.clientY;
            zone.classList.add('dragging');
          } else if (activePtrs.size === 2) {
            const pts = Array.from(activePtrs.values());
            lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          }
          garageIdleTimer = 2.6;
        });

        zone.addEventListener('pointermove', (e) => {
          if (!activePtrs.has(e.pointerId)) return;
          activePtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (activePtrs.size === 1 && garageDragging) {
            const dx = e.clientX - lastX;
            const dy = e.clientY - lastY;
            lastX = e.clientX;
            lastY = e.clientY;
            garageAngle -= dx * 0.0085;
            garagePitch = Math.max(0.08, Math.min(1.05, garagePitch + dy * 0.0065));
            garageIdleTimer = 2.6;
          } else if (activePtrs.size === 2) {
            const pts = Array.from(activePtrs.values());
            const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
            if (lastPinchDist !== null) {
              garageDistTarget = Math.max(3.6, Math.min(11.2, garageDistTarget - (d - lastPinchDist) * 0.022));
            }
            lastPinchDist = d;
            garageIdleTimer = 2.6;
          }
        });

        const endPtr = (e) => {
          activePtrs.delete(e.pointerId);
          if (activePtrs.size < 2) lastPinchDist = null;
          if (activePtrs.size === 0) {
            garageDragging = false;
            zone.classList.remove('dragging');
          }
        };
        zone.addEventListener('pointerup', endPtr);
        zone.addEventListener('pointercancel', endPtr);
        zone.addEventListener('lostpointercapture', endPtr);

        zone.addEventListener('wheel', (e) => {
          if (gameScreen !== 'car') return;
          e.preventDefault();
          garageDistTarget = Math.max(3.6, Math.min(11.2, garageDistTarget + e.deltaY * 0.0045));
          garageIdleTimer = 2.6;
        }, { passive: false });
      })();

      document.getElementById('btn-car-back').addEventListener('click', () => setGameScreen(carReturnScreen));
      document.getElementById('btn-car-shop').addEventListener('click', () => {
        giftReturnScreen = 'car';
        giftActiveTab = 'shop';
        setGameScreen('gift');
      });
      document.getElementById('btn-car-gacha').addEventListener('click', drawRandomCar);
      document.getElementById('btn-car-gacha10').addEventListener('click', handleMultiDrawButton);
      document.getElementById('btn-car-gacha50').addEventListener('click', () => handleMultiDraw(50, MULTI_DRAW_50_COST));
      document.getElementById('btn-car-gacha100').addEventListener('click', () => handleMultiDraw(100, MULTI_DRAW_100_COST));
      document.getElementById('btn-car-launch').addEventListener('click', () => {
        if (!isCarOwned(selectedCarIdx)) {
          selectCar(0, false);
        }
        car.bestLap = getBestForMap(state.presetKey);
        saveProfile();
        setGameScreen('race');
      });

      // Race HUD Buttons
      document.getElementById('btn-reset-car').addEventListener('click', recoverCarToNearestTrack);
      document.getElementById('btn-race-menu').addEventListener('click', () => {
        if (mp.inRace) {
          mp.inRace = false;
          disposeRivalCar();
          setGameScreen('multi');
        } else {
          setGameScreen('map');
        }
      });

      /* =========================================================
         15. MAIN LOOP & RESIZE (LOW-HEAT SMART FRAME PACING)
         ========================================================= */
      window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
        fitRenderScale();
      });

      const gachaStageEl = document.getElementById('screen-gacha');
      let prevTime = performance.now();
      let lastRenderTs = 0;
      let shadowTick = 0;
      // PC 자동 품질: 전투 중 45fps 미만이 이어지면 한 단계씩 낮춘다 (직접 품질을 고르면 끔)
      let gfxManual = localStorage.getItem('apex_gfx_manual') === '1';
      let pcFpsAcc = -3, pcFpsFrames = 0, pcFpsLast = 0;
      function autoTunePcQuality() {
        if (isMobileDevice || gfxManual || gfxQuality === 'fast' || !renderScale.atFloor) return; // 해상도를 먼저 낮추고, 그래도 모자랄 때만
        // 게임용 dt 는 0.05초로 잘리므로 실제 시간으로 잰다. 1초 넘는 공백(일시정지, 탭 전환)은 세지 않는다
        const t = performance.now(), gap = (t - pcFpsLast) / 1000;
        pcFpsLast = t;
        if (gap > 1) return;
        pcFpsAcc += gap;
        if (pcFpsAcc < 0) return; // 시작 직후와 품질 변경 직후의 끊김은 무시
        pcFpsFrames++;
        if (pcFpsAcc < 3) return;
        const fpsNow = pcFpsFrames / pcFpsAcc;
        pcFpsAcc = 0; pcFpsFrames = 0;
        if (fpsNow < 45) {
          applyGraphicsQuality(gfxQuality === 'ultra' ? 'high' : 'fast', true, true);
          showToast(`프레임 유지를 위해 그래픽 품질을 ${gfxQuality.toUpperCase()}로 낮췄습니다`);
          pcFpsAcc = -3;
        }
      }
      function setGfxManual() { gfxManual = true; try { localStorage.setItem('apex_gfx_manual', '1'); } catch (e) {} }
      // 저사양용: 화면에서 몇 픽셀밖에 안 되는 맵 소품은 그리지 않는다.
      // visible 은 파괴·문 로직이 쓰므로 건드리지 않고 레이어로만 숨긴다. 총알·시야 판정은 그대로다 (fps-system 의 레이가 두 레이어를 모두 검사).
      const TINY_LAYER = 1;
      let tinyList = [], tinyRoot = null, tinyCursor = 0, tinyActive = false;
      const _tinyC = new THREE.Vector3();
      function cullTinyMeshes() {
        const root = arenaGroup;
        const limit = isMobileDevice || gfxQuality === 'fast' ? 0.014 : (gfxQuality === 'high' ? 0.005 : 0);
        if (root !== tinyRoot || (tinyCursor === 0 && root)) {
          tinyRoot = root; tinyList = [];
          if (root) root.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh) tinyList.push(o); });
        }
        if (!limit && !tinyActive) return;
        tinyActive = limit > 0;
        const k = 1 / Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
        const end = limit ? Math.min(tinyList.length, tinyCursor + Math.ceil(tinyList.length / 12)) : tinyList.length;
        for (let i = limit ? tinyCursor : 0; i < end; i++) {
          const m = tinyList[i], g = m.geometry;
          if (!g.boundingSphere) g.computeBoundingSphere();
          const rad = g.boundingSphere.radius * m.matrixWorld.getMaxScaleOnAxis();
          const d = _tinyC.copy(g.boundingSphere.center).applyMatrix4(m.matrixWorld).distanceTo(camera.position);
          m.layers.set(rad * k < limit * d ? TINY_LAYER : 0);
        }
        tinyCursor = end >= tinyList.length ? 0 : end;
      }

      function animate(now) {
        requestAnimationFrame(animate);
        if (document.hidden) { prevTime = now; return; }
        if (!renderScale.tick(now)) return;
        if (window.ApexStory.playing) { prevTime = now; window.ApexStory.frame(now); return; } // 컷신 동안 게임은 멈춘다

        // Skip 3D WebGL rendering completely when covered by opaque UI
        if (
          gameScreen === 'gift' ||
          gameScreen === 'howto' ||
          gameScreen === 'multi' ||
          (gachaStageEl && gachaStageEl.classList.contains('active'))
        ) {
          prevTime = now;
          return;
        }

        // Gentle 30fps cap on calm menu screens to keep laptop/mobile cool (always full 60fps in race & garage drag!)
        const isCalmMenu = gameScreen === 'title' || gameScreen === 'map' ||
          (gameScreen === 'car' && !garageDragging && !garagePreviewBoost && Math.abs(garageDistTarget - garageDist) < 0.03);
        if (isCalmMenu && (now - lastRenderTs) < 32) return;
        lastRenderTs = now;

        const dt = Math.min(0.05, (now - prevTime) / 1000);
        prevTime = now;
        const tSec = now * 0.001;
        skyObj.uniforms.uTime.value = tSec;

        if (ride.active) {
          if (!ride.paused) {
            ride.update(dt); if (!ride.S.result) { if (ride !== raceRun) combatDirector.updateBgm(dt); combatDirector.director.wantedLevel = ride.boss && ride.boss.B.active ? 5 : 3; }
            scene.fog.density = ride.fog || 0.0068; postFX.impact = ride.S.impact; postFX.killPulse = 0; postFX.speedFactor = 0; postFX.boostFactor = 0;
            updateShadowFollow(ride.core.x, ride === raceRun ? ride.core.y : 0, ride.core.z); skyDome.position.copy(camera.position);
            if (dirLight.castShadow && (shadowTick++ & 1) === 0) renderer.shadowMap.needsUpdate = true;
          }
          postFX.render(scene, camera); if (!ride.paused) { autoTunePcQuality(); renderScale.sample(now); }
          return;
        }
        if (gameScreen === 'race') {
          // Pause world simulation cleanly while in [ESC] Tactical Pause OR [B] Armory Workbench!
          const uiPaused = (fpsSystem && (fpsSystem.fps.armoryOpen || fpsSystem.fps.paused));
          if (uiPaused) {
            postFX.render(scene, camera);
            return;
          }

          const rawDt = dt;
          const timeScale = fpsSystem ? fpsSystem.getTimeScale() : 1.0;
          const simDt = rawDt * timeScale;

          if (fpsSystem) {
            updateShadowFollow(fpsSystem.fps.pos.x, fpsSystem.fps.pos.y, fpsSystem.fps.pos.z);
            // RAZOR-SHARP ZOOM CLARITY: Suppress Fog & Bloom while Aiming/Scoped so zoomed sights are 100% crystal clear!
            const adsZ = fpsSystem.getAdsBlend ? fpsSystem.getAdsBlend() : 0;
            postFX.adsZoom = adsZ;
            const look = activeArenaImpl === stageArena && window.ApexStages.current().look, baseFog = look ? look.density : state.timeMode === 'day' ? 0.00018 : (state.timeMode === 'sunset' ? 0.00022 : 0.00028);
            scene.fog.density = baseFog * (1.0 - adsZ * 0.88); tintTrail(adsZ);
          }
          if (combatDirector && fpsSystem) {
            combatDirector.updateDirector(simDt, tSec, fpsSystem.fps.pos, false, true);
          }
          if (arenaSystem) {
            arenaSystem.updateArena(simDt, tSec, state.timeMode, null, 0, {
              fogColor: scene.fog.color,
              fogDensity: scene.fog.density
            });
          }
          if (fpsSystem) {
            fpsSystem.updateFPS(simDt, tSec, keys, null, rawDt);
            if (fpsSystem.getImpactFX) {
              const ifx = fpsSystem.getImpactFX();
              postFX.impact = ifx.impact;
              postFX.killPulse = ifx.killPulse;
            }
          }
          if (physicsWorld && fpsSystem) {
            const spd = keys.drift ? 14.5 : 9.4;
            const pvx = ((keys.right ? 1 : 0) - (keys.left ? 1 : 0)) * spd;
            const pvz = ((keys.down ? 1 : 0) - (keys.up ? 1 : 0)) * spd;
            physicsWorld.step(simDt, fpsSystem.fps.pos, pvx, pvz, 0.52);
          }
          // 10Hz Clean Real-Time FPS Multiplayer State Broadcast (with Guaranteed Cumulative Damage Reconciliation!)
          if (mp.inRace && mp.roomCode && fpsSystem) {
            mp.netSyncAcc = (mp.netSyncAcc || 0) + rawDt;
            if (mp.netSyncAcc >= 0.10) {
              mp.netSyncAcc = 0;
              broadcastRoom('mp_fps_state', {
                nick: player.nickname,
                ...fpsSystem.getPlayerNetState(),
                dmgDealt: mp.myDmgDealt || 0,
                round: mp.round || 1
              });
            }
            if (mp.fpsMode === 'pve') {
              mp.pveRoundTimer = Math.max(0, (mp.pveRoundTimer || 60) - rawDt);
              syncMpScoreHud();
              if (mp.pveRoundTimer <= 0) {
                advanceMpRound(fpsSystem.fps.kills >= (mp.rivalKills || 0));
              }
            }
          }
          cullTinyMeshes();
          drawMinimap();
          skyDome.position.copy(camera.position);
          if (dirLight.castShadow && (shadowTick++ & 1) === 0) renderer.shadowMap.needsUpdate = true;
          postFX.render(scene, camera);

          autoTunePcQuality();
          renderScale.sample(now);
          return;
        }

        if (fireflyPoints) {
          fireflyPoints.position.y = Math.sin(now * 0.0018) * 1.4;
        }
        postFX.speedFactor = 0.0;
        postFX.boostFactor = 0.0;

        if (gameScreen === 'char') { postFX.duskFactor = 0; postFX.exposure = 1.0; postFX.adsZoom = 0; charSelect.render(dt, postFX); return; }
        if (gameScreen === 'title') {
          const ang = tSec * 0.22;
          if (activeArenaImpl === rideArena) { // 무너진 거리를 낮게 훑으며 지나간다
            const s0 = 40 + (Math.sin(tSec * 0.05) * 0.5 + 0.5) * 260, a = rideArena.path(s0, Math.sin(tSec * 0.11) * 2.5, {}), b = rideArena.path(s0 + 24, 0, {});
            camera.position.set(a.x, 3.4 + Math.sin(tSec * 0.3) * 0.7, a.z); camera.lookAt(b.x, 3.2, b.z); updateShadowFollow(b.x, 0, b.z); rideArena.focus(s0); scene.fog.density = 0.0068;
          } else if (activeArenaImpl === raceArena) { // 트랙 위를 따라 천천히 내려다본다
            const T = raceArena.track, s0 = T.start + 20 + (tSec * 9) % (T.finish - T.start - 80), a = T.path(s0, -9, {}), b = T.path(s0 + 40, 0, {});
            camera.position.set(a.x, Math.max(a.y, T.terrain(a.x, a.z)) + 9, a.z); camera.lookAt(b.x, b.y, b.z); updateShadowFollow(b.x, b.y, b.z); scene.fog.density = raceRun.fog;
          } else if (activeArenaImpl === stageArena) {
            const sp = stageArena.getPlayerSpawn(); // 시작 로비 안을 천천히 돈다
            camera.position.set(sp.x + Math.sin(ang) * 7.5, 2.9 + Math.sin(tSec * 0.4) * 0.5, sp.z + Math.cos(ang) * 7.5);
            camera.lookAt(sp.x - Math.sin(ang) * 4, 1.6, sp.z - Math.cos(ang) * 4);
            updateShadowFollow(sp.x, 0, sp.z); tintTrail(0);
          } else if (activeArenaImpl === sector8Arena) {
            // Live cinematic orbit inside Sector-8 Ascent Atrium & Cyber Server Hall!
            camera.position.set(-24 + Math.sin(ang) * 26, 8.2 + Math.sin(tSec * 0.4) * 1.1, 20 + Math.cos(ang) * 26);
            camera.lookAt(-24, 2.2, 20);
            updateShadowFollow(-24, 0, 20);
          } else {
            camera.position.set(Math.sin(ang) * 24, 6.8 + Math.sin(tSec * 0.45) * 1.4, 12 + Math.cos(ang) * 24);
            camera.lookAt(0, 1.8, 12);
            updateShadowFollow(0, 0, 12);
          }
          if (camera.fov !== 46) { camera.fov = 46; camera.updateProjectionMatrix(); }
          if (arenaSystem) arenaSystem.updateArena(dt, tSec, state.timeMode, null, 0, { fogColor: scene.fog.color, fogDensity: scene.fog.density });
        } else if (gameScreen === 'map') {
          const ang = tSec * 0.16;
          const rad = 185;
          camera.position.set(Math.sin(ang) * rad, 95, Math.cos(ang) * rad);
          camera.lookAt(0, 0, 0);
          if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix(); }
          if (arenaSystem) arenaSystem.updateArena(dt, tSec, state.timeMode, carGroup.position, car.heading, { fogColor: scene.fog.color, fogDensity: scene.fog.density });
        } else if (gameScreen === 'car') {
          // Live Interactive 3D Luxury Penthouse Garage Showcase
          if (!garageDragging) {
            if (garageIdleTimer > 0) garageIdleTimer -= dt;
            else garageAngle += dt * (garagePreviewBoost ? 0.55 : 0.26);
          }
          garageDist += (garageDistTarget - garageDist) * Math.min(1, dt * 8.5);
          const targetM = garagePreviewBoost ? 1 : 0;
          garageMorph += (targetM - garageMorph) * Math.min(1, dt * 4.5);
          const m = garageMorph < 0.5
            ? 4 * garageMorph * garageMorph * garageMorph
            : 1 - Math.pow(-2 * garageMorph + 2, 3) / 2;

          if (garageShownCar) {
            garageShownCar.update(dt, tSec, garagePreviewBoost ? 'boost' : 'idle', m, 0, 0);
            garageShownCar.flames.forEach((fl, idx) => {
              if (m > 0.10) {
                const flick = 0.85 + Math.sin(tSec * 48 + idx * 1.9) * 0.22;
                fl.scale.set(m * flick, m * flick, m * (0.90 + flick * 0.35));
              } else {
                fl.scale.set(0.001, 0.001, 0.001);
              }
            });
          }
          const cosP = Math.cos(garagePitch);
          const sinP = Math.sin(garagePitch);
          const offX = Math.sin(garageAngle) * cosP * garageDist;
          const offY = Math.max(0.45, sinP * garageDist + 0.35);
          const offZ = Math.cos(garageAngle) * cosP * garageDist;

          const tgtX = GARAGE_POS.x;
          const tgtY = GARAGE_POS.y + 0.82;
          const tgtZ = GARAGE_POS.z;

          camera.position.set(tgtX + offX, GARAGE_POS.y + offY, tgtZ + offZ);
          camera.lookAt(tgtX, tgtY, tgtZ);
          if (camera.fov !== 42) { camera.fov = 42; camera.updateProjectionMatrix(); }
        }

        skyDome.position.copy(camera.position);
        postFX.render(scene, camera);
      }

      window.onload = function () {
        const bootBar = document.getElementById('boot-bar-fill');
        const bootStatus = document.getElementById('boot-status');
        const bootEl = document.getElementById('boot-loader');
        const setBoot = (pct, msg) => {
          if (bootBar) bootBar.style.width = `${pct}%`;
          if (bootStatus && msg) bootStatus.textContent = msg;
        };

        setBoot(42, '전술 아레나 & 조명 환경 구성 중...');
        applyGraphicsQuality(gfxQuality, true);
        loadPreset('city', true);
        const initMode = localStorage.getItem('apex_time_mode');
        applyTimeOfDay(['sunset', 'day', 'night'].includes(initMode) ? initMode : 'sunset', false);

        setBoot(74, '3D 무기고 & 18종 파츠 스튜디오 렌더링 중...');
        const savedNick = localStorage.getItem(STORAGE_NICK_KEY);
        if (savedNick) {
          loginWithNickname(savedNick, true);
        } else {
          try {
            const guestData = localStorage.getItem('apex_guest_profile');
            if (guestData) applyLoadedProfile(JSON.parse(guestData));
          } catch (e) {}
          syncLoginUI();
        }
        if (weaponsHD && weaponsHD.renderWeaponPreviews) weaponsHD.renderWeaponPreviews(renderer);
        window.ApexHeroes.load().catch(e => console.warn('[heroes] 캐릭터 모델을 받지 못했습니다', e));
        if (fpsSystem.loadEnemyModels) fpsSystem.loadEnemyModels(); // 받는 동안은 기존 모델로 시작 가능
        setGameScreen('title');
        setBoot(100, '전투 준비 완료!');
        requestAnimationFrame(animate);

        // Smoothly fade out Tactical Boot Loader, then animate Version Splash -> Dock to Bottom-Left!
        setTimeout(() => {
          if (bootEl) bootEl.classList.add('hidden');
          const vSplash = document.getElementById('version-splash');
          if (vSplash) {
            setTimeout(() => { vSplash.classList.add('docked'); }, 1250);
          }
        }, 240);
      };
    })();
