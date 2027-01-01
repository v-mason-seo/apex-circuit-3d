/* =========================================================================
   GUN LOOT — 전투 중 총기 획득 (적 드롭, 보물상자, 바꿔 들기)
   - 드롭 = { wId, gun: { grade, skills }, ... }. 가까이 가면 정보 카드가 뜨고 [E] 로 줍는다.
   - 바꿔 들면 들고 있던 총을 바닥에 놓는다. 무엇과 바꿀지는 ctx.take 와 ctx.compare 가 정한다.
   ========================================================================= */
(() => {
  'use strict';
  const MAX_DROPS = 16;
  const WEAPON_WEIGHT = [20, 30, 24, 15, 11];

  /* ctx: { scene, fps, catalog, pickupMesh(wId), floorAt(x, z, y), settle(pos), take(wId, gun) -> 내려놓을 { wId, gun }|null, compare(wId) -> 바뀔 { wId, gun } | { free: '1/2' } | null, decorate(wId, gun), partNames(gun), dropRate(), sound(name), feed(text, kind) } */
  function createLootSystem(ctx) {
    const { fps, catalog } = ctx, { GRADES, BY_ID, rollGun, gunName } = window.ApexWeaponSkills;
    const group = new THREE.Group(); ctx.scene.add(group);
    const drops = [], chests = []; let focus = null, cardKey = '';
    const beamGeo = new THREE.CylinderGeometry(0.05, 0.13, 1, 8, 1, true), ringGeo = new THREE.RingGeometry(0.5, 0.68, 20); beamGeo.translate(0, 0.5, 0); ringGeo.rotateX(-Math.PI / 2);
    const mats = GRADES.map(g => ({
      beam: new THREE.MeshBasicMaterial({ color: g.hex, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }),
      ring: new THREE.MeshBasicMaterial({ color: g.hex, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false })
    }));

    // 나오는 총의 종류와 비중. 스테이지가 loot.guns 로 정했으면 그것을 따른다
    let lastRolls = [];
    function rollWeapon() {
      const own = ctx.guns && ctx.guns(), W = own ? Object.entries(own).map(([k, w]) => [Number(k), lastRolls.includes(Number(k)) ? w * 0.15 : w]) : WEAPON_WEIGHT.map((w, i) => [i, w]); // 종류가 많은 스테이지에서는 방금 나온 총이 잇달아 나오지 않게 한다
      let r = Math.random() * W.reduce((a, [, w]) => a + w, 0), id = 1; for (const [k, w] of W) { r -= w; if (r <= 0) { id = k; break; } }
      lastRolls = own ? [id, ...lastRolls].slice(0, 4) : []; return id;
    }
    function spawn(pos, { wId = rollWeapon(), gun = rollGun(), vel = null } = {}) {
      while (drops.length >= MAX_DROPS) remove(drops.reduce((a, b) => (b.gun.grade < a.gun.grade ? b : a))); // 가장 낮은 등급 중 오래된 것부터 치운다
      ctx.decorate(wId, gun);
      const root = new THREE.Group(), model = ctx.pickupMesh(wId), M = mats[gun.grade]; model.scale.setScalar(1.7);
      const beam = new THREE.Mesh(beamGeo, M.beam), ring = new THREE.Mesh(ringGeo, M.ring); beam.scale.set(1, [1.6, 3.2, 7][gun.grade], 1); ring.position.y = 0.05; root.add(model, beam, ring);
      const a = Math.random() * Math.PI * 2; root.position.copy(pos); group.add(root);
      const d = { active: true, wId, gun, root, model, beam, ring, pos: root.position, vel: vel || new THREE.Vector3(Math.cos(a) * 1.6, 5.2, Math.sin(a) * 1.6), landed: false, phase: a };
      drops.push(d); return d;
    }
    function remove(d) { const i = drops.indexOf(d); if (i >= 0) drops.splice(i, 1); d.active = false; group.remove(d.root); if (focus === d) focus = null; }

    // 처치 드롭. 강한 적일수록 잘 나온다
    function onKill(bot) {
      const tough = bot.isHvt || bot.role === 'heavy', p = new THREE.Vector3(bot.pos.x, bot.pos.y + 0.8, bot.pos.z);
      if (bot.isHvt) spawn(p, { gun: rollGun(2) }); else if (Math.random() < (tough ? 2.5 : 1) * ctx.dropRate()) spawn(p, { gun: rollGun(tough && Math.random() < 0.5 ? 1 : 0) });
    }

    const box = (w, h, d, col, x, y, z, glow) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glow ? new THREE.MeshBasicMaterial({ color: col }) : new THREE.MeshStandardMaterial({ color: col, roughness: 0.55, metalness: 0.25 })); m.position.set(x, y, z); return m; };
    function addChest(x, z, yaw = 0) {
      const p = ctx.settle(new THREE.Vector3(x, 0, z)), root = new THREE.Group(), lid = new THREE.Group();
      root.add(box(1.5, 0.55, 0.85, 0xb3261c, 0, 0.32, 0), box(1.56, 0.12, 0.91, 0x33363a, 0, 0.06, 0), box(0.16, 0.6, 0.9, 0xe8b01c, -0.5, 0.33, 0), box(0.16, 0.6, 0.9, 0xe8b01c, 0.5, 0.33, 0), box(0.22, 0.12, 0.04, 0x58ff6a, 0, 0.42, 0.45, true));
      lid.position.set(0, 0.6, -0.42); lid.add(box(1.52, 0.24, 0.87, 0x8e1c15, 0, 0.12, 0.42), box(0.16, 0.28, 0.9, 0xe8b01c, -0.5, 0.12, 0.42), box(0.16, 0.28, 0.9, 0xe8b01c, 0.5, 0.12, 0.42)); root.add(lid);
      root.position.copy(p); root.rotation.y = yaw; group.add(root); chests.push({ chest: true, active: true, opened: false, t: 0, root, lid, pos: root.position });
    }
    function open(c) {
      c.opened = true; ctx.sound('chest'); ctx.feed('🎁 총기 상자 개봉!', 'obj');
      const yaw = c.root.rotation.y; // 정면(+Z)으로 세 자루를 부채꼴로 뱉는다
      [-0.6, 0, 0.6].forEach((o, i) => { const a = yaw + o; spawn(new THREE.Vector3(c.pos.x, c.pos.y + 0.9, c.pos.z), { gun: rollGun(i === 1 ? 1 : 0), vel: new THREE.Vector3(Math.sin(a) * 2.6, 5.6, Math.cos(a) * 2.6) }); });
    }

    function interact() {
      const f = focus; if (!fps.active || !f || !f.active || fps.armoryOpen || fps.paused) return false;
      if (f.chest) { open(f); focus = null; return true; }
      const at = f.pos.clone(), { wId, gun } = f; remove(f);
      const old = ctx.take(wId, gun); ctx.sound('equip');
      if (old) { at.y += 0.6; spawn(at, { wId: old.wId, gun: old.gun, vel: new THREE.Vector3(0, 3.4, 0) }); }
      ctx.feed(`${GRADES[gun.grade].name} · ${gunName(gun, catalog[wId].name)} 획득!`, gun.grade === 2 ? 'head' : 'obj');
      return true;
    }

    function clear() { drops.splice(0).forEach(d => group.remove(d.root)); chests.splice(0).forEach(c => { c.root.traverse(o => { if (o.geometry) { o.geometry.dispose(); o.material.dispose(); } }); group.remove(c.root); }); focus = null; }

    const chips = g => g.skills.map(s => `<li><span>${BY_ID[s].icon}</span><b>${BY_ID[s].name}</b><i>${BY_ID[s].desc}</i></li>`).join('');
    const E = window.ApexTouch.on() ? '👆 눌러서' : '<kbd>E</kbd>';
    function drawCard() {
      const el = document.getElementById('gun-card'); if (!el) return;
      const f = focus && fps.active && !fps.armoryOpen && !fps.paused ? focus : null;
      const cmp = f && !f.chest ? ctx.compare(f.wId) : null, have = cmp && cmp.gun, key = !f ? '' : f.chest ? 'chest' : [f.wId, f.gun.grade, f.gun.skills, have && cmp.wId, have && have.grade, have && have.skills, cmp && cmp.free].join('|');
      if (key === cardKey) return; cardKey = key; el.classList.toggle('show', !!f); if (!f) return;
      if (f.chest) { el.style.setProperty('--gc', '#58ff6a'); el.innerHTML = `<h4>총기 상자</h4><p class="gc-key">${E} 열기</p>`; return; }
      const g = GRADES[f.gun.grade], w = catalog[f.wId], parts = ctx.partNames(f.gun); el.style.setProperty('--gc', g.css);
      el.innerHTML = `<h4>${gunName(f.gun, w.name)}</h4><div class="gc-grade">${g.name} · ${w.catLabel} · 스킬 ${g.slots}칸${g.dmg > 1 ? ` · 피해 +${Math.round((g.dmg - 1) * 100)}%` : ''}</div>${w.trait ? `<p class="gc-trait">${w.trait}</p>` : ''}<ul>${chips(f.gun)}${parts.length ? `<li><span>🔧</span><b>부착물</b><i>${parts.join(' · ')}</i></li>` : ''}</ul>`
        + (have ? `<div class="gc-have">${cmp.wId === f.wId ? '보유 중' : '내려놓을 총'}: <b style="color:${GRADES[have.grade].css}">${GRADES[have.grade].name}${cmp.wId === f.wId ? '' : ` ${catalog[cmp.wId].name}`}</b> ${have.skills.map(s => BY_ID[s].icon + BY_ID[s].name).join(' ') || '스킬 없음'}</div>` : '') + `<p class="gc-key">${E} ${have ? '바꿔 들기' : (cmp && cmp.free ? `가방에 넣기 (${cmp.free})` : '줍기')}</p>`;
    }

    function update(dt, tSec, camera) {
      focus = null; let best = 2.9; const duel = fps.pvpDuelMode; group.visible = !duel;
      const look = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      const consider = o => { // 가까우면서 바라보는 쪽을 우선한다
        const x = o.pos.x - fps.pos.x, z = o.pos.z - fps.pos.z, d = Math.hypot(x, z); if (duel || d > (o.chest ? 3.2 : 2.9) || Math.abs(o.pos.y - (fps.pos.y - fps.eyeHeight)) > 1.6) return;
        const s = d - (d > 0.3 ? (x * look.x + z * look.z) / d : 1) * 1.1; if (s < best) { best = s; focus = o; }
      };
      drops.forEach(d => {
        if (!d.landed) {
          d.vel.y -= 17 * dt; const prevY = d.pos.y; d.pos.x += d.vel.x * dt; d.pos.z += d.vel.z * dt; d.pos.y += d.vel.y * dt; const fy = ctx.floorAt(d.pos.x, d.pos.z, prevY);
          if (d.vel.y < 0 && d.pos.y <= fy) { const p = ctx.settle(new THREE.Vector3(d.pos.x, fy, d.pos.z)); d.pos.copy(p); d.landed = true; } d.model.position.y = 0.3; d.model.rotation.x += dt * 9;
        } else { d.model.rotation.set(0, tSec * 1.5 + d.phase, 0); d.model.position.y = 0.72 + Math.sin(tSec * 2.4 + d.phase) * 0.08; }
        d.beam.visible = d.ring.visible = d.landed; if (d.landed) consider(d);
      });
      chests.forEach(c => { if (c.opened) { c.t = Math.min(1, c.t + dt * 3.5); c.lid.rotation.x = -1.9 * (1 - Math.pow(1 - c.t, 3)); c.active = false; } else consider(c); });
      drawCard();
    }
    return { drops, chests, spawn, onKill, addChest, interact, clear, update, hideCard: () => { focus = null; drawCard(); }, get focus() { return focus; } };
  }

  window.ApexGunLoot = { createLootSystem };
})();
