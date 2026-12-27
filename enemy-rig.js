/* =========================================================================
   APEX STRIKE 3D — 교체 가능한 GLB/FBX 적 모델 로더
   - 어떤 모델을 쓸지는 models/enemies/models.json 에서만 정한다.
   - 뼈대 이름과 애니메이션 이름은 자동으로 찾고, 안 맞으면 JSON에서 덮어쓴다.
   - 반환 객체의 필드 이름은 human-rig.js 의 rig 와 맞춰 두었다.
   필요: three r128 + GLTFLoader, SkeletonUtils, BufferGeometryUtils (FBXLoader 는 필요할 때 자동으로 받음)
   ========================================================================= */
(() => {
  'use strict';

  const ACTIONS = ['idle', 'walk', 'run', 'aim', 'fire', 'crouch', 'hit', 'death'];
  const ONE_SHOT = new Set(['hit', 'death']);
  const CLIP_PATTERNS = {
    idle: /idle|stand|breath/i, walk: /walk/i, run: /run|sprint|jog/i, aim: /aim/i,
    fire: /fir(e|ing)|shoot/i, crouch: /crouch|kneel/i, hit: /hit|react|damage|flinch/i, death: /death|dying|die/i
  };
  const FALLBACK = {
    idle: ['aim'], walk: ['run', 'idle'], run: ['walk', 'idle'], aim: ['idle'],
    fire: ['aim', 'idle'], crouch: ['aim', 'idle'], hit: [], death: []
  };

  // 정규화한 뼈 이름 -> 역할. Mixamo, Blender(.L/.R), Unreal(_l/_r) 이름을 지원한다.
  const BONES = {
    hips: ['hips', 'pelvis', 'hip'],
    chest: ['spine2', 'upperchest', 'chest', 'spine03', 'spine3', 'spine1', 'spine02', 'spine'],
    head: ['head'],
    armL: ['leftarm', 'upperarml', 'leftupperarm', 'arml'], armR: ['rightarm', 'upperarmr', 'rightupperarm', 'armr'],
    foreL: ['leftforearm', 'lowerarml', 'leftlowerarm', 'forearml'], foreR: ['rightforearm', 'lowerarmr', 'rightlowerarm', 'forearmr'],
    handL: ['lefthand', 'handl', 'wristl'], handR: ['righthand', 'handr', 'wristr'],
    thighL: ['leftupleg', 'thighl', 'leftupperleg', 'upperlegl'], thighR: ['rightupleg', 'thighr', 'rightupperleg', 'upperlegr'],
    shinL: ['leftleg', 'calfl', 'leftlowerleg', 'shinl', 'lowerlegl'], shinR: ['rightleg', 'calfr', 'rightlowerleg', 'shinr', 'lowerlegr'],
    footL: ['leftfoot', 'footl'], footR: ['rightfoot', 'footr']
  };
  const normBone = n => n.toLowerCase().replace(/^.*[:|]/, '').replace(/^mixamorig\d*/, '').replace(/^(def|bip\d*|cc_base)[-_ ]?/, '').replace(/[^a-z0-9]/g, '');

  function mapBones(root, overrides = {}) {
    const byNorm = new Map(), byName = new Map();
    root.traverse(o => {
      if (!o.isBone) return;
      byName.set(o.name, o);
      if (!byNorm.has(normBone(o.name))) byNorm.set(normBone(o.name), o);
    });
    const out = {};
    for (const key of Object.keys(BONES)) {
      if (overrides[key]) { out[key] = byName.get(overrides[key]) || null; continue; }
      out[key] = null;
      for (const alias of BONES[key]) if (byNorm.has(alias)) { out[key] = byNorm.get(alias); break; }
    }
    return { bones: out, byName, byNorm };
  }

  /* ---------------------------- 파일 로딩 ---------------------------- */
  const fileCache = new Map();
  // FBX 로더는 무거워서 FBX 를 실제로 쓸 때만 받는다
  let fbxReady = null;
  const addScript = src => new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = src; s.onload = ok;
    s.onerror = () => no(new Error(`스크립트를 받지 못했습니다: ${src}`)); document.head.appendChild(s);
  });
  const needFBX = () => {
    if (THREE.FBXLoader) return Promise.resolve();
    const base = 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/';
    fbxReady = fbxReady || addScript(base + 'libs/fflate.min.js').then(() => addScript(base + 'loaders/FBXLoader.js')).catch(e => { fbxReady = null; throw e; });
    return fbxReady;
  };
  function loadFile(url, ext = url.split(/[?#]/)[0].split('.').pop().toLowerCase()) {
    if (!fileCache.has(url)) {
      const p = new Promise((resolve, reject) => {
        if (ext === 'fbx') {
          needFBX().then(() => new THREE.FBXLoader().load(url, o => resolve({ scene: o, animations: o.animations || [] }), undefined, reject), reject);
        } else if (ext === 'glb' || ext === 'gltf') {
          new THREE.GLTFLoader().load(url, g => resolve({ scene: g.scene, animations: g.animations || [] }), undefined, reject);
        } else reject(new Error(`지원하지 않는 형식입니다: .${ext}`));
      });
      p.catch(() => fileCache.delete(url));
      fileCache.set(url, p);
    }
    return fileCache.get(url);
  }

  // 스킨이 적용된 실제 높이. (Box3.setFromObject 는 r128에서 스킨을 무시한다)
  const GET = ['getX', 'getY', 'getZ', 'getW'];
  function measure(root) {
    root.updateMatrixWorld(true);
    const box = new THREE.Box3(), v = new THREE.Vector3(), t = new THREE.Vector3(), acc = new THREE.Vector3(), m = new THREE.Matrix4();
    root.traverse(o => {
      if (!o.isMesh) return;
      const pos = o.geometry.attributes.position, step = Math.max(1, Math.floor(pos.count / 1500));
      const si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight;
      for (let i = 0; i < pos.count; i += step) {
        v.fromBufferAttribute(pos, i);
        if (o.isSkinnedMesh && si && sw) {
          v.applyMatrix4(o.bindMatrix); acc.set(0, 0, 0);
          let sum = 0;
          for (let k = 0; k < 4; k++) {
            const w = sw[GET[k]](i), b = si[GET[k]](i); // 인터리브 배열도 있으므로 getter 로 읽는다
            if (!w || !o.skeleton.bones[b]) continue;
            m.multiplyMatrices(o.skeleton.bones[b].matrixWorld, o.skeleton.boneInverses[b]);
            acc.addScaledVector(t.copy(v).applyMatrix4(m), w); sum += w;
          }
          if (sum) box.expandByPoint(acc.multiplyScalar(1 / sum));
        } else box.expandByPoint(v.applyMatrix4(o.matrixWorld));
      }
    });
    return box;
  }

  // 왼쪽·오른쪽 허벅지(없으면 어깨) 위치로 정면을 구해 +Z 로 돌리는 각도(라디안)
  function facingFix(b) {
    const [l, r] = b.thighL && b.thighR ? [b.thighL, b.thighR] : [b.armL, b.armR];
    if (!l || !r) return 0;
    const d = l.getWorldPosition(new THREE.Vector3()).sub(r.getWorldPosition(new THREE.Vector3()));
    return -Math.atan2(-d.z, d.x); // 정면 = 왼쪽 × 위
  }

  /* --------------------------- 애니메이션 --------------------------- */
  // 제자리 재생용: 골반 이동 트랙에서 시작->끝 직선 이동분만 뺀다.
  function removeDrift(track) {
    const n = track.times.length;
    if (n < 2) return;
    const v = track.values, T = track.times[n - 1] - track.times[0] || 1;
    for (let a = 0; a < 3; a++) {
      const d = v[(n - 1) * 3 + a] - v[a];
      for (let i = 0; i < n; i++) v[i * 3 + a] -= d * (track.times[i] - track.times[0]) / T;
    }
  }

  function adaptClip(clip, name, bm, external) {
    const c = clip.clone(); c.name = name;
    const isDeath = CLIP_PATTERNS.death.test(name), hips = bm.bones.hips;
    c.tracks = c.tracks.filter(t => {
      const dot = t.name.lastIndexOf('.'), node = t.name.slice(0, dot), prop = t.name.slice(dot + 1);
      const target = bm.byName.get(node) || bm.byNorm.get(normBone(node));
      if (!target) return !external;
      t.name = `${target.name}.${prop}`;
      if (prop === 'scale' && external) return false;
      if (prop === 'position') {
        if (target !== hips) return !external;
        if (external) { // 원본과 키가 다르므로 골반 높이 비율로 맞춘다
          const src = Math.hypot(t.values[0], t.values[1], t.values[2]), dst = hips.position.length();
          if (src > 1e-6) for (let i = 0; i < t.values.length; i++) t.values[i] *= dst / src;
        }
        if (!isDeath) removeDrift(t);
      }
      return true;
    });
    return c;
  }

  function mapClips(clips, overrides = {}) {
    const direct = {}, resolved = {};
    for (const a of ACTIONS) {
      direct[a] = overrides[a] ? clips.find(c => c.name === overrides[a]) : clips.find(c => CLIP_PATTERNS[a].test(c.name));
    }
    // 이름을 못 알아봐도 동작이 하나뿐이면 idle 로 쓴다
    if (!direct.idle && clips.length === 1 && !ACTIONS.some(a => direct[a])) direct.idle = clips[0];
    for (const a of ACTIONS) resolved[a] = direct[a] || FALLBACK[a].map(f => direct[f]).find(Boolean) || null;
    return { resolved, missing: ACTIONS.filter(a => !direct[a]) };
  }

  /* ------------------------------ 템플릿 ------------------------------ */
  // def: { lods:[고,중,저], animations:[추가파일], height, yaw, bones:{}, clips:{}, weapon:{position,rotation,scale} }
  async function loadTemplate(def, quality) {
    const urls = def.lods && def.lods.length ? def.lods : [def.url];
    const want = [...new Set(quality.lods.map(i => Math.min(i, urls.length - 1)))];
    const [levels, extra] = await Promise.all([
      Promise.all(want.map(i => loadFile(urls[i], def.ext))),
      Promise.all((def.animations || []).map(u => loadFile(u)))
    ]);
    const base = levels[0], bm = mapBones(base.scene, def.bones);
    const box = measure(base.scene), rawH = Math.max(1e-6, box.max.y - box.min.y);
    const clips = base.animations.map((c, i) => adaptClip(c, c.name || `clip${i}`, bm, false));
    extra.forEach((f, i) => f.animations.forEach(c => {
      const file = decodeURIComponent(def.animations[i].split(/[?#]/)[0].split('/').pop().replace(/\.\w+$/, ''));
      clips.push(adaptClip(c, f.animations.length > 1 ? `${file}:${c.name}` : file, bm, true));
    }));
    const lookup = mapClips(clips, def.clips);

    // 낮은 단계는 같은 이름의 재질을 공유해 텍스처를 두 번 올리지 않는다
    const matByName = new Map();
    base.scene.traverse(o => { if (o.isMesh) [].concat(o.material).forEach(m => m.name && matByName.set(m.name, m)); });
    const lower = levels.slice(1).map(l => {
      const list = [];
      l.scene.traverse(o => { if (o.isSkinnedMesh) list.push({ src: o, mat: [].concat(o.material).map(m => matByName.get(m.name) || m) }); });
      return list;
    });

    const warnings = [];
    if (!bm.byName.size) warnings.push('뼈대가 없는 모델입니다. 움직일 수 없습니다.');
    else {
      const lost = Object.keys(bm.bones).filter(k => !bm.bones[k]);
      if (lost.length) warnings.push(`찾지 못한 뼈: ${lost.join(', ')} (models.json 의 bones 로 지정)`);
    }
    if (lookup.missing.length) warnings.push(`없는 동작: ${lookup.missing.join(', ')}`);
    return { def, quality, lodIndex: want, base: base.scene, lower, clips, lookup, facing: facingFix(bm.bones), scale: (def.height || 1.82) / rawH, minY: box.min.y, warnings };
  }

  /* ------------------------------- 무기 ------------------------------- */
  // 기존 human-rig 의 총을 가져와 그리기 명령 1회짜리 메시로 합친다.
  const weaponCache = new Map();
  function getWeapon(role) {
    if (!window.ApexHumanRig) return null;
    if (!weaponCache.has(role)) {
      const rig = window.ApexHumanRig.createHumanRig({ isPlayer: false, role });
      const group = rig.weaponSocket.children[0], geos = [];
      group.position.set(0, 0, 0); group.rotation.set(0, 0, 0);
      group.children.forEach(m => {
        if (m === rig.flashMesh || m === rig.laserBeam) return;
        m.updateMatrix();
        const g = m.geometry.clone().applyMatrix4(m.matrix), n = g.attributes.position.count, col = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) m.material.color.toArray(col, i * 3);
        g.setAttribute('color', new THREE.BufferAttribute(col, 3)); geos.push(g);
      });
      weaponCache.set(role, {
        geo: THREE.BufferGeometryUtils.mergeBufferGeometries(geos),
        mat: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.45 }),
        flash: rig.flashMesh, laser: rig.laserBeam
      });
    }
    const w = weaponCache.get(role), g = new THREE.Group(), body = new THREE.Mesh(w.geo, w.mat);
    g.add(body);
    const flashMesh = w.flash.clone(); g.add(flashMesh);
    const laserBeam = w.laser ? w.laser.clone() : null; if (laserBeam) g.add(laserBeam);
    return { group: g, body, flashMesh, laserBeam };
  }

  /* ------------------------ 사이코 장비 (가면·톱날 도끼·폭발통) ------------------------ */
  // 단순 도형을 색만 다른 메시 하나로 합친다. list: [geometry, 색, 위치, 회전]
  const gearCache = new Map();
  function gear(key, make) {
    if (!gearCache.has(key)) {
      const { solid, glow = [] } = make(), col = new THREE.Color();
      const merge = list => {
        const geos = list.map(([g0, hex, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]]) => {
          const g = g0.index ? g0.toNonIndexed() : g0, n = g.attributes.position.count, a = new Float32Array(n * 3);
          g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)));
          col.setHex(hex).convertSRGBToLinear(); for (let i = 0; i < n; i++) col.toArray(a, i * 3);
          g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
        });
        return THREE.BufferGeometryUtils.mergeBufferGeometries(geos);
      };
      gearCache.set(key, { solid: merge(solid), glow: glow.length ? merge(glow) : null });
    }
    const c = gearCache.get(key), g = new THREE.Group();
    g.add(new THREE.Mesh(c.solid, gear.mat)); if (c.glow) g.add(new THREE.Mesh(c.glow, gear.glow));
    return g;
  }
  gear.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1 });
  gear.glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  const Cyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n), Sph = r => new THREE.SphereGeometry(r, 14, 10), Bx = (x, y, z) => new THREE.BoxGeometry(x, y, z), Cone = (r, h) => new THREE.ConeGeometry(r, h, 6), HP = Math.PI / 2;
  const GEAR = {
    // 원점 = 머리 중심, +Z = 얼굴
    mask: () => ({
      solid: [
        [Sph(0.135), 0xe9e2d0, [0, -0.005, 0.045], [0, 0, 0], [0.92, 1.12, 0.92]], [Bx(0.028, 0.15, 0.03), 0x8c1a16, [0, 0.075, 0.158], [-0.25, 0, 0]],
        ...[-1, 1].flatMap(s => [[Cyl(0.050, 0.056, 0.05), 0x2a2622, [0.056 * s, 0.028, 0.160], [HP, 0, 0]], [Cyl(0.012, 0.012, 0.03), 0xb8903a, [0.112 * s, 0.028, 0.13], [HP, 0, 0]]]),
        [Bx(0.29, 0.032, 0.25), 0x3a2a20, [0, 0.028, 0.005]], [Cyl(0.036, 0.045, 0.065), 0x4a4640, [0, -0.082, 0.172], [HP, 0, 0]], ...[-0.018, 0, 0.018].map(x => [Bx(0.007, 0.05, 0.01), 0x14110f, [x, -0.082, 0.207]])
      ], glow: [[Cyl(0.038, 0.038, 0.02), 0xffa21a, [0.056, 0.028, 0.180], [HP, 0, 0]], [Cyl(0.038, 0.038, 0.02), 0xffa21a, [-0.056, 0.028, 0.180], [HP, 0, 0]]]
    }),
    skullmask: () => ({
      solid: [
        [Sph(0.14), 0xd8c8a4, [0, 0.01, 0.035], [0, 0, 0], [0.95, 1.1, 0.95]], [Bx(0.13, 0.07, 0.08), 0xc4b38c, [0, -0.105, 0.115]], ...[-0.045, -0.015, 0.015, 0.045].map(x => [Bx(0.006, 0.05, 0.01), 0x1a1512, [x, -0.10, 0.157]]),
        ...[-1, 1].flatMap(s => [[Sph(0.040), 0x14100e, [0.055 * s, 0.025, 0.140]], [Cone(0.035, 0.22), 0xe0d3b4, [0.12 * s, 0.17, 0], [0, 0, -0.5 * s]]]), [Cone(0.018, 0.04), 0x14100e, [0, -0.035, 0.165]]
      ], glow: [[Sph(0.017), 0xff3018, [0.055, 0.025, 0.172]], [Sph(0.017), 0xff3018, [-0.055, 0.025, 0.172]]]
    }),
    // +Z 로 뻗은 자루 끝에 둥근 톱날
    axe: () => ({
      solid: [[Cyl(0.020, 0.024, 0.82, 8), 0x6b4a2c, [0, -0.06, 0.12], [HP, 0, 0]], [Bx(0.06, 0.10, 0.12), 0x3c4248, [0, -0.04, 0.50]], [Cyl(0.17, 0.17, 0.022, 18), 0xaeb4ba, [0, 0.06, 0.58], [0, 0, HP]], [Cyl(0.05, 0.05, 0.05, 10), 0xd9a01c, [0, 0.06, 0.58], [0, 0, HP]],
        ...Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2; return [Cone(0.034, 0.075), 0xd6dade, [0, 0.06 + Math.sin(a) * 0.19, 0.58 + Math.cos(a) * 0.19], [HP - a + 0.7, 0, 0]]; }), [Cyl(0.012, 0.012, 0.03, 6), 0xb02018, [0, -0.06, 0.02], [HP, 0, 0]]]
    }),
    // 가슴 앞에 안고 뛰는 폭발통
    barrel: () => ({
      solid: [[Cyl(0.17, 0.17, 0.46, 14), 0xb81f1a, [0, 0.02, 0.10]], ...[-0.16, 0.0, 0.2].map(y => [Cyl(0.18, 0.18, 0.03, 14), 0x4a4a4a, [0, y, 0.10]]), [Bx(0.16, 0.10, 0.02), 0xf2c21a, [0, 0.09, 0.27]], [Cyl(0.015, 0.015, 0.12, 6), 0x2a2622, [0.05, 0.30, 0.10]]],
      glow: [[Sph(0.035), 0xffb020, [0.05, 0.37, 0.10]]]
    })
  };

  /* ---------------------------- 피격 판정 ---------------------------- */
  const hitMat = new THREE.MeshBasicMaterial({ color: 0x22ff88, wireframe: true });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xff3355, wireframe: true });
  // size: 체형별 굵기 배율 { body, limb, head }
  function buildHitProxies(b, size) {
    const parts = [], ws = new THREE.Vector3(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    const reg = (mesh, bone, zone) => {
      mesh.userData.hitZone = zone; mesh.userData.isHead = zone === 'head';
      mesh.visible = false; bone.add(mesh); parts.push(mesh); return mesh;
    };
    const seg = (from, to, r, zone, extend = 0) => {
      if (!from || !to) return null;
      const s = from.getWorldScale(ws).x, a = new THREE.Vector3(), e = from.worldToLocal(to.getWorldPosition(new THREE.Vector3()));
      const len = e.length(); if (len < 1e-6) return null;
      const L = len + extend / s, geo = new THREE.CylinderGeometry(r / s, r / s, L, 8, 1);
      const m = new THREE.Mesh(geo, hitMat);
      m.quaternion.copy(q.setFromUnitVectors(up, e.clone().normalize()));
      m.position.copy(a.copy(e).normalize().multiplyScalar(L / 2));
      return reg(m, from, zone);
    };
    let headMesh = null;
    if (b.head) {
      const s = b.head.getWorldScale(ws).x, m = new THREE.Mesh(new THREE.SphereGeometry(0.15 * size.head / s, 10, 8), headMat);
      const p = b.head.getWorldPosition(new THREE.Vector3()); p.y += 0.09 * size.head;
      m.position.copy(b.head.worldToLocal(p)); headMesh = reg(m, b.head, 'head');
    }
    const bodyMesh = seg(b.hips, b.head, 0.21 * size.body, 'chest', -0.08 * size.head);
    seg(b.armL, b.foreL, 0.075 * size.limb, 'arm'); seg(b.armR, b.foreR, 0.075 * size.limb, 'arm');
    seg(b.foreL, b.handL, 0.06 * size.limb, 'arm', 0.1); seg(b.foreR, b.handR, 0.06 * size.limb, 'arm', 0.1);
    seg(b.thighL, b.shinL, 0.1 * size.limb, 'leg'); seg(b.thighR, b.shinR, 0.1 * size.limb, 'leg');
    seg(b.shinL, b.footL, 0.08 * size.limb, 'leg', 0.08); seg(b.shinR, b.footR, 0.08 * size.limb, 'leg', 0.08);
    return { parts, headMesh, bodyMesh };
  }

  /* ------------------------- 자세 보정 (IK) ------------------------- */
  // 모두 월드 좌표에서 계산하므로 모델마다 다른 뼈 축 방향에 영향을 받지 않는다.
  const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
  function rotateWorld(bone, q) {
    bone.parent.getWorldQuaternion(_q1); bone.getWorldQuaternion(_q2);
    bone.quaternion.copy(_q1.invert().multiply(_q2.premultiply(q)));
    bone.updateMatrixWorld(true);
  }
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3(), _pl = new THREE.Vector3(), _iq = new THREE.Quaternion();
  function twoBoneIK(A, B, C, target, pole) {
    _a.setFromMatrixPosition(A.matrixWorld); _b.setFromMatrixPosition(B.matrixWorld); _c.setFromMatrixPosition(C.matrixWorld);
    const la = _a.distanceTo(_b), lb = _b.distanceTo(_c);
    _d.copy(target).sub(_a);
    const d = Math.min(_d.length(), (la + lb) * 0.995); if (d < 1e-4) return;
    _d.normalize();
    const cos = THREE.MathUtils.clamp((la * la + d * d - lb * lb) / (2 * la * d), -1, 1);
    _pl.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize();
    const elbow = _e.copy(_a).addScaledVector(_d, la * cos).addScaledVector(_pl, la * Math.sqrt(1 - cos * cos));
    const goal = _pl.copy(_a).addScaledVector(_d, d);
    rotateWorld(A, _iq.setFromUnitVectors(_b.sub(_a).normalize(), _d.copy(elbow).sub(_a).normalize()));
    _b.setFromMatrixPosition(B.matrixWorld); _c.setFromMatrixPosition(C.matrixWorld);
    rotateWorld(B, _iq.setFromUnitVectors(_c.sub(_b).normalize(), goal.sub(_b).normalize()));
  }

  /* ------------------------------ 인스턴스 ------------------------------ */
  const _p = new THREE.Vector3(), _sph = new THREE.Sphere();
  function createEnemy(tpl, { role = 'assault', tint = null, scale = 1, mask = null, melee = null } = {}) {
    const { def } = tpl;
    const root = new THREE.Group(), body = THREE.SkeletonUtils.clone(tpl.base);
    const holder = new THREE.Group(); // 크기·방향 보정 전용
    holder.scale.setScalar(tpl.scale * scale);
    holder.rotation.y = tpl.facing + THREE.MathUtils.degToRad(def.yaw || 0); // yaw 는 자동 보정이 틀릴 때만
    holder.position.y = -tpl.minY * tpl.scale * scale;
    holder.add(body); root.add(holder);
    const { bones, byName } = mapBones(body, def.bones);
    // 발 뼈가 정강이와 분리된 뼈대(Quaternius 등)는 정강이 끝에 발목 기준점을 만들어 다리 IK 에 쓴다
    root.updateMatrixWorld(true);
    const ankle = (shin, foot) => {
      if (!shin || !foot) return foot;
      for (let p = foot.parent; p; p = p.parent) if (p === shin) return foot;
      const end = new THREE.Object3D();
      end.position.copy(shin.worldToLocal(foot.getWorldPosition(new THREE.Vector3())));
      shin.add(end); return end;
    };
    const ankleL = ankle(bones.shinL, bones.footL), ankleR = ankle(bones.shinR, bones.footR);

    const mats = new Map(), color = tint ? new THREE.Color(tint) : null;
    const glow = new THREE.Color(0), glowMats = []; let glowI = 0; // 피격·VIP 발광은 모든 재질이 공유
    const own = m => {
      if (!mats.has(m)) {
        const c = m.clone(); if (color && c.color) c.color.multiply(color);
        c.defines = Object.assign({}, c.defines, { TOON_CHARACTER: '' }); // toon-style.js 의 캐릭터 전용 음영
        if (c.emissive && !c.emissiveMap) { c.emissive = glow; c.emissiveIntensity = 0; glowMats.push(c); }
        mats.set(m, c);
      }
      return mats.get(m);
    };
    const ownAll = m => Array.isArray(m) ? m.map(own) : own(m);
    const levels = [[]];
    body.traverse(o => {
      if (!o.isMesh) return;
      o.material = ownAll(o.material); o.frustumCulled = false;
      if (o.isSkinnedMesh) levels[0].push(o);
    });
    tpl.lower.forEach(list => levels.push(list.map(({ src, mat }) => {
      const m = new THREE.SkinnedMesh(src.geometry, mat.length > 1 ? mat.map(own) : own(mat[0]));
      const bs = src.skeleton.bones.map(b => byName.get(b.name));
      if (bs.some(b => !b)) throw new Error('LOD 파일들의 뼈대가 서로 다릅니다. optimize-enemy 로 다시 만들어 주세요.');
      body.add(m); m.bind(new THREE.Skeleton(bs, src.skeleton.boneInverses), src.bindMatrix);
      m.frustumCulled = false; m.visible = false;
      return m;
    })));

    const mixer = new THREE.AnimationMixer(body), actions = new Map();
    const actionFor = name => {
      const clip = tpl.lookup.resolved[name];
      if (!clip) return null;
      if (!actions.has(clip)) actions.set(clip, mixer.clipAction(clip));
      return actions.get(clip);
    };
    let current = null, currentName = '';
    function setAction(name, fade = 0.18) {
      const next = actionFor(name);
      if (!next || (next === current && !ONE_SHOT.has(name))) { if (next) currentName = name; return !!next; }
      next.reset(); next.enabled = true;
      next.setLoop(ONE_SHOT.has(name) ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
      next.clampWhenFinished = true;
      if (current && current !== next) next.crossFadeFrom(current, fade, false);
      next.play(); current = next; currentName = name;
      return true;
    }

    // 대기 중(숨김)이거나 화면 밖이면 뼈 60여 개의 행렬 계산을 건너뛴다
    const baseUMW = root.updateMatrixWorld;
    root.updateMatrixWorld = function (force) { if (this.visible) baseUMW.call(this, force); };
    root.updateMatrixWorld(true);
    const hit = buildHitProxies(bones, Object.assign({ body: def.hitboxScale || 1, limb: def.hitboxScale || 1, head: 1 }, def.hitbox));
    // 보통 사람 대비 키 비율. 눈높이·총구 높이·이름표 위치에 쓴다
    const stature = bones.head ? THREE.MathUtils.clamp((bones.head.getWorldPosition(new THREE.Vector3()).y - root.getWorldPosition(new THREE.Vector3()).y) / 1.52, 0.5, 1.6) : 1;

    // 총은 조준 자세를 기준으로 붙인다: 두 손이 총을 쥔 자세면 손 방향, 아니면 정면.
    let weapon = bones.handR ? getWeapon(def.weaponRole || role) : null;
    if (weapon && GEAR[melee]) { // 총 대신 근접 무기. 두 손 위치는 총과 같은 기준점을 쓴다
      const g = gear(melee, GEAR[melee]);
      weapon = { group: new THREE.Group(), body: g.children[0], flashMesh: new THREE.Object3D(), laserBeam: null }; weapon.group.add(g);
    }
    if (mask && GEAR[mask] && bones.head) {
      const m = gear(mask, GEAR[mask]), size = (def.hitbox && def.hitbox.head) || 1, hp = bones.head.getWorldPosition(new THREE.Vector3());
      hp.y += 0.09 * size * scale; m.position.copy(hp); m.scale.setScalar(size * scale * 1.08); m.updateMatrixWorld(true);
      bones.head.attach(m); holder.userData.mask = m;
    }
    function placeWeapon(cfg = def.weapon || {}) {
      if (!weapon) return;
      const keep = current; let probe = null;
      const clip = tpl.lookup.resolved.aim;
      if (!keep && clip) { probe = mixer.clipAction(clip); probe.play(); mixer.update(0); }
      root.updateMatrixWorld(true);
      const hr = bones.handR.getWorldPosition(new THREE.Vector3());
      const rootQ = root.getWorldQuaternion(new THREE.Quaternion());
      const dir = new THREE.Vector3(0, 0, 1).applyQuaternion(rootQ);
      if (bones.handL) {
        const d = bones.handL.getWorldPosition(new THREE.Vector3()).sub(hr), len = d.length();
        if (len > 0.12 && len < 0.75 && d.clone().normalize().dot(dir) > 0.35) dir.copy(d.normalize());
      }
      const look = new THREE.Matrix4().lookAt(dir, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)); // +Z = 총구
      const r = (cfg.rotation || [0, 0, 0]).map(THREE.MathUtils.degToRad), p = cfg.position || [0, 0, 0];
      const wq = new THREE.Quaternion().setFromRotationMatrix(look).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2])));
      const pos = new THREE.Vector3(p[0], p[1] + 0.07, p[2] + 0.08).applyQuaternion(wq).add(hr);
      const s = (cfg.scale || 1);
      const world = new THREE.Matrix4().compose(pos, wq, new THREE.Vector3(s, s, s));
      const local = bones.handR.matrixWorld.clone().invert().multiply(world);
      local.decompose(weapon.group.position, weapon.group.quaternion, weapon.group.scale);
      bones.handR.add(weapon.group);
      if (probe) { probe.stop(); }
    }
    // 조준 동작이 없는 모델은 총을 몸 앞에 띄우고 두 손을 총에 맞춘다. 있으면 손에 붙인다.
    const armIK = !!weapon && !!(bones.armL && bones.foreL && bones.handL && bones.armR && bones.foreR)
      && (def.armIK !== undefined ? def.armIK : tpl.lookup.missing.includes('aim'));
    const legIK = !!(bones.hips && bones.thighL && bones.shinL && bones.footL && bones.thighR && bones.shinR && bones.footR) && tpl.lookup.missing.includes('crouch');
    if (armIK) root.add(weapon.group); else placeWeapon();
    const touched = [bones.chest, bones.armL, bones.foreL, bones.armR, bones.foreR, bones.thighL, bones.shinL, bones.thighR, bones.shinR].filter(Boolean);
    const raw = touched.map(() => new THREE.Quaternion()), rawHips = new THREE.Vector3(); let saved = false;
    const want = { aim: 0, crouch: 0, flinch: 0, side: 1, recoil: 0, pitch: 0, attack: 0 }, now = { aim: 0, crouch: 0 };
    const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), pole = new THREE.Vector3(), rq = new THREE.Quaternion(), fq = new THREE.Quaternion();

    // 플레이어 쌍검: 두 검을 몸 앞에 두고 양손을 손잡이에 맞춘다. meshes = [오른손, 왼손]
    let dual = null; const swing = { a: 0, side: 1 };
    function setDual(meshes) {
      if (dual) dual.forEach(g => root.remove(g));
      dual = meshes && bones.armL && bones.handL && bones.armR && bones.handR ? meshes.map(m => { const g = new THREE.Group(); m.rotation.y = Math.PI; g.add(m); root.add(g); return g; }) : null;
      if (weapon) weapon.group.visible = !dual;
      swing.a = 0;
    }
    function solveDual() {
      v1.setFromMatrixPosition(bones.armL.matrixWorld).add(v2.setFromMatrixPosition(bones.armR.matrixWorld)).multiplyScalar(0.5); root.worldToLocal(v1);
      const cx = v1.x, cy = v1.y, cz = v1.z;
      dual.forEach((g, i) => {
        const s = i ? 1 : -1, on = swing.a > 0 && swing.side === -s, k = on ? Math.sin(swing.a * Math.PI) : 0, x = on ? Math.cos(swing.a * Math.PI) * k : 0; // 왼쪽 = +X
        g.position.set(cx + s * (0.30 - 0.26 * k + 0.20 * x), cy - 0.34 + 0.20 * k, cz + 0.26 + 0.20 * k);
        g.rotation.set(-0.55 + 0.45 * k, s * (0.42 + 1.1 * x - 0.3 * k), 0); g.updateMatrixWorld(true);
        pole.set(s * 0.8, -1, -0.3).applyQuaternion(rq);
        const [A, B, C] = i ? [bones.armL, bones.foreL, bones.handL] : [bones.armR, bones.foreR, bones.handR];
        twoBoneIK(A, B, C, v2.set(0, 0, -0.06).applyMatrix4(g.matrixWorld), pole);
      });
    }
    function solvePose(dt) {
      const k = 1 - Math.exp(-dt * 11);
      now.aim += (want.aim - now.aim) * k; now.crouch += (want.crouch - now.crouch) * k;
      const crouching = legIK && now.crouch > 0.02, flinching = bones.chest && want.flinch > 0.01;
      if (!armIK && !dual && !crouching && !flinching) return;
      touched.forEach((b, i) => raw[i].copy(b.quaternion)); if (bones.hips) rawHips.copy(bones.hips.position); saved = true;
      root.updateMatrixWorld(true); root.getWorldQuaternion(rq);
      if (crouching) {
        const fl = v1.setFromMatrixPosition(bones.footL.matrixWorld).clone(), fr = v2.setFromMatrixPosition(bones.footR.matrixWorld).clone();
        const h = v1.setFromMatrixPosition(bones.hips.matrixWorld); h.y -= 0.36 * now.crouch * stature;
        bones.hips.position.copy(bones.hips.parent.worldToLocal(h)); bones.hips.updateMatrixWorld(true);
        pole.set(0, 0, 1).applyQuaternion(rq);
        twoBoneIK(bones.thighL, bones.shinL, ankleL, fl, pole); twoBoneIK(bones.thighR, bones.shinR, ankleR, fr, pole);
      }
      if (flinching) {
        v1.set(-0.5 * want.flinch, 0.3 * want.flinch * want.side, 0.2 * want.flinch * want.side).applyQuaternion(rq);
        const ang = v1.length(); rotateWorld(bones.chest, fq.setFromAxisAngle(v1.normalize(), ang));
      }
      if (dual) solveDual();
      else if (armIK) {
        const g = weapon.group, w = def.weapon || {}, p = w.position || [0, 0, 0], r = w.rotation || [0, 0, 0], D = THREE.MathUtils.DEG2RAD;
        v1.setFromMatrixPosition(bones.armL.matrixWorld).add(v2.setFromMatrixPosition(bones.armR.matrixWorld)).multiplyScalar(0.5);
        root.worldToLocal(v1); // 어깨 중앙. 왼쪽 = +X, 정면 = +Z
        g.position.set(v1.x + (-0.07 + p[0]) * scale, v1.y + (-0.17 + 0.13 * now.aim + p[1]) * scale, v1.z + (0.31 - want.recoil * 0.12 + p[2]) * scale);
        g.rotation.set((1 - now.aim) * 0.5 - want.pitch * now.aim - want.recoil * 0.14 + r[0] * D, (1 - now.aim) * 0.35 + r[1] * D, r[2] * D);
        if (melee) { // 45% 까지 치켜들고 그 뒤 내려찍는다
          const a = want.attack, up = a > 0 ? Math.min(1, a / 0.45) * (1 - Math.min(1, Math.max(0, a - 0.45) / 0.15)) : 0, down = a > 0.45 ? Math.min(1, (a - 0.45) / 0.15) * (1 - Math.max(0, a - 0.75) / 0.25) : 0;
          if (melee === 'axe') { g.rotation.set(-0.85 - up * 0.9 + down * 1.5, 0.25 - down * 0.3, -0.25); g.position.y += (0.05 + up * 0.32 - down * 0.10) * scale; g.position.z += down * 0.15 * scale; }
          else g.rotation.set(Math.sin(performance.now() * 0.02) * 0.06, 0, 0);
        }
        g.scale.setScalar(w.scale || 1); g.updateMatrixWorld(true);
        pole.set(-0.7, -1, 0).applyQuaternion(rq);
        twoBoneIK(bones.armR, bones.foreR, bones.handR, v1.set(0, -0.08, -0.15).applyMatrix4(g.matrixWorld), pole);
        pole.set(0.5, -1, 0).applyQuaternion(rq);
        twoBoneIK(bones.armL, bones.foreL, bones.handL, v2.set(0.02, -0.05, 0.13).applyMatrix4(g.matrixWorld), pole);
      }
    }
    function stepAnim(dt) {
      if (saved) { touched.forEach((b, i) => b.quaternion.copy(raw[i])); if (bones.hips) bones.hips.position.copy(rawHips); saved = false; }
      mixer.update(dt); solvePose(dt);
    }
    // 게임 상태 -> 동작. pose: idle|walk|run|aim|crouch
    function setPose(pose, o = {}) {
      const speed = o.speed || 0, move = speed > 3.2 ? 'run' : (speed > 0.35 ? 'walk' : null);
      const act = pose === 'crouch' && !legIK ? 'crouch' : (move || (o.aim && !armIK ? 'aim' : 'idle'));
      if (act !== currentName) setAction(act);
      if (current) current.timeScale = move ? THREE.MathUtils.clamp(speed / ((def.clipSpeed || {})[move] || (move === 'run' ? 4.4 : 1.8)), 0.7, 1.7) : 1;
      want.aim = o.aim ? 1 : 0; want.crouch = pose === 'crouch' ? 1 : 0;
      want.flinch = Math.min(1, (o.flinch || 0) + (o.headFlinch || 0) * 0.5); want.side = o.flinchSide || 1;
      want.recoil = o.recoil || 0; want.pitch = o.aimPitch || 0; want.attack = o.attack || 0;
    }
    function reset() { now.aim = now.crouch = 0; Object.assign(want, { aim: 0, crouch: 0, flinch: 0, recoil: 0, pitch: 0 }); pending = 0.05; tick = 0; fresh = true; }
    let fresh = true;
    setAction('idle', 0);
    if (current) current.time = Math.random() * current.getClip().duration;

    let level = 0, pending = 0, tick = Math.floor(Math.random() * 3);
    // 매 프레임 호출: 거리로 LOD를 고르고, 먼 적은 애니메이션 갱신을 건너뛴다.
    // frozen: 사망 연출처럼 자세를 그대로 둘 때
    function update(dt, camera, frustum, frozen = false) {
      const quality = tpl.quality;
      tick++; pending += dt;
      root.getWorldPosition(_p);
      const dist = camera.position.distanceTo(_p);
      let band = 0;
      while (band < quality.distances.length && dist > quality.distances[band]) band++;
      // 품질을 나중에 올려도 이미 받아 둔 단계 안에서만 고른다
      const lod = quality.lods[Math.min(band, quality.lods.length - 1)];
      level = 0; while (level < levels.length - 1 && tpl.lodIndex[level] < lod) level++;
      _p.y += 0.95; _sph.set(_p, 1.7);
      const seen = !frustum || frustum.intersectsSphere(_sph);
      const shadow = dist < quality.shadowDistance;
      holder.visible = seen || shadow;
      levels.forEach((ms, i) => ms.forEach(m => { m.visible = i === level; m.castShadow = shadow; }));
      if (weapon) weapon.body.castShadow = shadow;
      if (weapon) weapon.body.visible = holder.visible;
      if (frozen) pending = 0;
      else if (holder.visible && (fresh || tick % (quality.animEvery[band] || 1) === 0)) { stepAnim(Math.min(pending, 0.1)); pending = 0; fresh = false; }
      return dist;
    }
    const torsoMat = { // human-rig 의 torsoMat 과 같은 방식으로 쓰되, 몸 전체가 빛나므로 세기를 줄인다
      emissive: glow, get emissiveIntensity() { return glowI; },
      set emissiveIntensity(v) { glowI = v; glowMats.forEach(m => { m.emissiveIntensity = v * 0.3; }); }
    };
    function flash(hex, intensity) { glow.setHex(hex); torsoMat.emissiveIntensity = intensity; }
    // 반투명 (은신). 1 이면 원래대로
    function setGhost(a) { mats.forEach(m => { m.transparent = a < 1; m.opacity = a; m.needsUpdate = true; }); levels.forEach(ms => ms.forEach(m => { m.castShadow = a >= 1; })); }
    function dispose() {
      if (root.parent) root.parent.remove(root);
      mixer.stopAllAction(); mixer.uncacheRoot(body);
      mats.forEach(m => m.dispose()); hit.parts.forEach(p => p.geometry.dispose());
      levels.forEach(ms => ms.forEach(m => m.skeleton.dispose()));
    }
    return {
      isGlb: true, melee, stature, root, role, bones, update, setAction, setPose, reset, flash, dispose, armIK, setDual, setGhost, setSlash: (a, side) => { swing.a = a; swing.side = side; },
      hitParts: hit.parts, headMesh: hit.headMesh, bodyMesh: hit.bodyMesh,
      torsoMat,
      weaponSocket: weapon && weapon.group, flashMesh: weapon ? weapon.flashMesh : new THREE.Object3D(), laserBeam: weapon && weapon.laserBeam,
      get level() { return level; }, get action() { return currentName; }
    };
  }

  async function loadConfig(url = 'models/enemies/models.json') {
    const r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) throw new Error(`${url} 을 읽지 못했습니다 (${r.status})`);
    return r.json();
  }

  window.ApexEnemyRig = { ACTIONS, LEGACY: 'legacy', loadConfig, loadTemplate, createEnemy };
})();
