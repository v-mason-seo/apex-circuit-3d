/* =========================================================================
   RIDE JEEP — 화물칸에 거치 총을 올린 군용 지프
   좌표: 바닥 중심이 원점, 앞 = +Z, 왼쪽 = +X, 단위 m
   ========================================================================= */
(() => {
  'use strict';
  const { MeshBuilder, paint, glowMat } = window.ApexRideKit, H = Math.PI / 2;
  const POST = { x: 0, z: -1.15 }, DECK = 0.94; // 총 받침대 위치, 화물칸 바닥 높이
  const BODY = 0x7a7f45, BODY2 = 0x5d6236, DARK = 0x24262a, STEEL = 0x5d646c, RUST = 0x8a4a2a, YEL = 0xffc020, SEAT = 0x5a3c26;

  function createJeep() {
    const root = new THREE.Group(), body = new THREE.Group(), b = new MeshBuilder(); root.add(body);
    // 차대와 범퍼
    b.box([0, 0.55, 0], [1.25, 0.22, 4.5], DARK); b.box([0, 0.62, 2.62], [2.0, 0.26, 0.20], STEEL); b.box([0, 0.62, -2.62], [1.9, 0.2, 0.14], STEEL); [-0.62, 0.62].forEach(x => { b.box([x, 0.98, 2.66], [0.09, 0.75, 0.10], STEEL); b.tube([x, 0.62, 2.76], 0.06, 0.06, 0.1, YEL, 10); }); b.box([0, 1.31, 2.66], [1.33, 0.08, 0.09], STEEL); b.box([0, 1.08, 2.66], [1.33, 0.06, 0.07], STEEL);
    b.tube([0, 0.66, 2.78], 0.10, 0.10, 0.5, RUST, 12, [0, H, 0]); // 윈치
    // 엔진룸과 앞판
    b.box([0, 0.98, 1.72], [1.42, 0.52, 1.55], BODY); b.box([0, 1.255, 1.68], [1.26, 0.06, 1.48], BODY2, [0.03, 0, 0]); b.box([0, 0.98, 2.51], [1.36, 0.46, 0.05], BODY2); for (let i = -3; i <= 3; i++) b.box([i * 0.105, 0.99, 2.545], [0.045, 0.34, 0.02], DARK); b.box([0, 1.30, 1.6], [0.30, 0.02, 0.8], YEL, [0.03, 0, 0]);
    [-1, 1].forEach(s => {
      b.box([0.92 * s, 1.05, 1.72], [0.46, 0.09, 1.35], BODY); b.box([0.92 * s, 0.92, 2.40], [0.46, 0.2, 0.08], BODY); b.box([0.92 * s, 0.88, 1.02], [0.46, 0.09, 0.42], BODY, [0.7, 0, 0]); b.box([1.0 * s, 0.60, 0.25], [0.26, 0.07, 1.35], DARK);
      b.box([0.97 * s, 0.86, 0.20], [0.09, 0.56, 1.45], BODY); b.box([0.985 * s, 0.95, 0.2], [0.075, 0.12, 1.2], BODY2); b.box([0.995 * s, 0.90, 0.32], [0.075, 0.22, 0.22], 0xf0e8d0); b.box([1.0 * s, 0.90, 0.32], [0.075, 0.13, 0.13], 0xb02a1c, [H / 2, 0, 0]);
      b.box([0.97 * s, 1.10, -1.55], [0.08, 0.46, 2.05], BODY); b.box([0.99 * s, 1.345, -1.55], [0.11, 0.05, 2.08], STEEL); [-0.75, -1.4, -2.05, -2.5].forEach(z => b.box([1.02 * s, 1.10, z], [0.05, 0.46, 0.07], BODY2)); b.box([0.88 * s, 0.80, -1.55], [0.28, 0.08, 1.3], BODY2);
      b.box([1.09 * s, 1.17, -1.05], [0.10, 0.26, 0.42], RUST); b.box([1.09 * s, 1.17, -1.05], [0.115, 0.05, 0.43], DARK); // 기름통
      b.box([0.42 * s, 0.98, 0.18], [0.52, 0.16, 0.52], SEAT); b.box([0.42 * s, 1.33, -0.12], [0.50, 0.62, 0.13], SEAT, [-0.14, 0, 0]); b.box([0.66 * s, 1.62, 0.93], [0.06, 0.62, 0.06], STEEL, [-0.2, 0, 0]);
    });
    // 앞유리 틀, 운전대, 계기판, 앞쪽 보호대
    b.box([0, 1.92, 0.87], [1.40, 0.06, 0.06], STEEL); b.box([0, 1.33, 0.98], [1.40, 0.07, 0.08], BODY2); b.box([0, 1.20, 0.86], [1.36, 0.24, 0.12], DARK); b.geo(new THREE.TorusGeometry(0.19, 0.024, 7, 20), DARK, [0.42, 1.36, 0.66], [-0.5, 0, 0]); b.tube([0.42, 1.28, 0.76], 0.025, 0.025, 0.24, STEEL, 8, [0.5, 0, 0]);
    [-1, 1].forEach(s => b.geo(new THREE.CylinderGeometry(0.045, 0.045, 1.15, 8), DARK, [0.86 * s, 1.52, -0.42])); b.tube([0, 2.08, -0.42], 0.045, 0.045, 1.76, DARK, 8, [0, H, 0]);
    // 화물칸 바닥과 짐
    b.box([0, DECK - 0.03, -1.55], [1.9, 0.07, 2.1], 0x4a4d38); for (let i = -4; i <= 4; i++) b.box([i * 0.2, DECK + 0.01, -1.55], [0.025, 0.018, 2.0], BODY2); b.box([0, 1.03, -2.6], [1.86, 0.34, 0.07], BODY); b.box([0, 1.03, -2.645], [1.5, 0.10, 0.02], YEL);
    b.box([0.70, 1.10, -2.28], [0.40, 0.30, 0.50], 0x4f5a33); b.box([0.70, 1.265, -2.28], [0.42, 0.03, 0.52], YEL); b.box([-0.70, 1.06, -2.30], [0.42, 0.22, 0.46], 0x4f5a33); b.box([-0.70, 1.24, -2.32], [0.36, 0.14, 0.34], RUST); b.tube([-0.78, 1.04, -0.75], 0.10, 0.10, 0.5, 0x8a8f98, 12, [0, 0.4, 0]);
    // 총 받침대와 회전 고리
    b.geo(new THREE.CylinderGeometry(0.10, 0.17, 0.95, 14), STEEL, [POST.x, DECK + 0.45, POST.z]); b.geo(new THREE.CylinderGeometry(0.30, 0.34, 0.07, 18), DARK, [POST.x, DECK + 0.04, POST.z]); b.geo(new THREE.CylinderGeometry(0.15, 0.13, 0.12, 14), YEL, [POST.x, DECK + 0.90, POST.z]);
    b.geo(new THREE.CylinderGeometry(0.012, 0.018, 1.7, 5), DARK, [-0.9, 2.1, -2.45], [-0.12, 0, 0.05]); // 안테나
    const shell = b.mesh(paint()); body.add(shell);
    const lamps = new THREE.Mesh(new MeshBuilder().tube([-0.46, 1.06, 2.56], 0.12, 0.12, 0.05, 0xffffff, 14).tube([0.46, 1.06, 2.56], 0.12, 0.12, 0.05, 0xffffff, 14).build(), glowMat(0xffe6a0, 1.6)); body.add(lamps);
    const tail = new THREE.Mesh(new MeshBuilder().box([-0.82, 0.86, -2.62], [0.16, 0.10, 0.05], 0xffffff).box([0.82, 0.86, -2.62], [0.16, 0.10, 0.05], 0xffffff).build(), glowMat(0xff2a18, 1.6)); body.add(tail);
    // 바퀴
    const wb = new MeshBuilder(); wb.tube([0, 0, 0], 0.46, 0.46, 0.30, 0x1c1c1e, 18, [0, H, 0]); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; wb.box([0, Math.cos(a) * 0.46, Math.sin(a) * 0.46], [0.32, 0.055, 0.10], 0x2c2c30, [a, 0, 0]); } wb.tube([0, 0, 0], 0.23, 0.23, 0.32, 0x8a8f78, 12, [0, H, 0]); wb.tube([0, 0, 0], 0.08, 0.08, 0.35, YEL, 8, [0, H, 0]); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; wb.box([0, Math.cos(a) * 0.15, Math.sin(a) * 0.15], [0.335, 0.05, 0.05], DARK, [a, 0, 0]); }
    const wheels = [[0.93, 1.72], [-0.93, 1.72], [0.93, -1.6], [-0.93, -1.6]].map(([x, z]) => { const g = new THREE.Group(), m = wb.mesh(paint()); g.position.set(x, 0.48, z); g.add(m); root.add(g); return { g, m, front: z > 0 }; });
    const seat = new THREE.Group(); seat.position.set(0.42, 0.38, 0.14); body.add(seat); // 운전사 자리
    const post = new THREE.Group(); post.position.set(POST.x, DECK, POST.z); body.add(post); // 사수 자리

    let roll = 0, bob = 0, lean = 0;
    // 달린 거리만큼 바퀴를 굴리고, 속도에 따라 차체를 흔든다. turn: 핸들 각도
    function update(dt, speed, turn, t) {
      roll += speed * dt / 0.46; wheels.forEach(w => { w.m.rotation.x = roll; w.g.rotation.y = w.front ? turn : 0; });
      const k = Math.min(1, speed / 11); bob = (Math.sin(t * 11.3) * 0.012 + Math.sin(t * 17.7) * 0.008) * k + Math.sin(t * 31) * 0.0025; lean += (-turn * 0.10 * k - lean) * Math.min(1, dt * 4);
      body.position.y = bob; body.rotation.set(Math.sin(t * 7.1) * 0.006 * k, 0, lean + Math.sin(t * 9.4) * 0.006 * k);
    }
    return { root, body, seat, post, update, get bob() { return bob; }, get lean() { return body.rotation.z; } };
  }
  window.ApexRideJeep = { createJeep, POST, DECK };
})();
