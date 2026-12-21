import * as THREE from 'three';

function makeTex(w, h, fn) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  fn(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const GYM_CAMS = {
  auto: null,
  dumbbells: { pos: [0.6, 1.55, 1.4],   look: [-3.6, 0.9, -2.5],  roll: -0.05 },
  rack:      { pos: [0.0, 1.65, -9.2],  look: [0.0, 1.55, -14.2], roll: 0.0 },
  cables:    { pos: [0.8, 1.85, -21.2], look: [-3.2, 1.35, -27.0],roll: 0.06 },
  heavy:     { pos: [-0.4, 1.4, -28.8], look: [-2.6, 1.9, -34.5], roll: -0.06 },
  flyover:   { flyover: true }
};

export function createGymWorld(tier = 'med') {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x090A0D);
  scene.fog = new THREE.FogExp2(0x090A0D, 0.02);

  const disposables = { geos: [], mats: [], texs: [], instanced: [] };
  const trackGeo = g => { disposables.geos.push(g); return g; };
  const trackMat = m => { disposables.mats.push(m); return m; };
  const trackTex = t => { disposables.texs.push(t); return t; };
  const trackInst = im => { disposables.instanced.push(im); return im; };

  // r164 physically based lighting tuned to match v18 ember obsidian hall
  scene.add(new THREE.HemisphereLight(0x9BB0C9, 0x2B1E18, 1.35));
  const dirLight = new THREE.DirectionalLight(0xFFE7D6, 1.65);
  dirLight.position.set(6, 12, 8);
  scene.add(dirLight);

  const rubberTex = trackTex(makeTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#141519'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(224,99,56,0.03)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.strokeRect(1, 1, w - 2, h - 2);
  }));
  rubberTex.wrapS = rubberTex.wrapT = THREE.RepeatWrapping;
  rubberTex.repeat.set(8, 28);

  const oakTex = trackTex(makeTex(256, 256, (ctx, w, h) => {
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#7D4E24' : '#966232';
      ctx.fillRect(i * 32, 0, 31, h);
    }
  }));

  const neonTex = trackTex(makeTex(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#0B0B0D'; ctx.fillRect(0, 0, w, h);
    ctx.shadowColor = '#FF6A33'; ctx.shadowBlur = 20;
    ctx.strokeStyle = '#FF7B47'; ctx.lineWidth = 4; ctx.strokeRect(12, 12, w - 24, h - 24);
    ctx.fillStyle = '#FFD7C4'; ctx.font = 'bold 68px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('VAJRA IRON', w / 2, 88);
  }));

  const mSteel = trackMat(new THREE.MeshStandardMaterial({ color: 0x2E323B, metalness: 0.48, roughness: 0.4 }));
  const mIron  = trackMat(new THREE.MeshStandardMaterial({ color: 0x1D1F24, metalness: 0.42, roughness: 0.5 }));
  const mChrom = trackMat(new THREE.MeshStandardMaterial({ color: 0xDAE0EA, metalness: 0.72, roughness: 0.18 }));
  const mCop   = trackMat(new THREE.MeshStandardMaterial({ color: 0xE06338, metalness: 0.55, roughness: 0.3, emissive: 0x3D1408, emissiveIntensity: 0.45 }));
  const mLeath = trackMat(new THREE.MeshStandardMaterial({ color: 0x1A191D, metalness: 0.08, roughness: 0.65 }));
  const mRub   = trackMat(new THREE.MeshStandardMaterial({ color: 0x15161A, roughness: 0.85 }));
  const mWall  = trackMat(new THREE.MeshStandardMaterial({ color: 0x121318, roughness: 0.85 }));
  const mMir   = trackMat(new THREE.MeshStandardMaterial({ color: 0x263240, metalness: 0.78, roughness: 0.12, emissive: 0x0D1520, emissiveIntensity: 0.55 }));

  // Hall Floor, Ember Lane Lines & Walls
  const gFloor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(14, 76)), trackMat(new THREE.MeshStandardMaterial({ map: rubberTex, roughness: 0.82 })));
  gFloor.rotation.x = -Math.PI / 2; gFloor.position.set(0, 0, -23); scene.add(gFloor);

  const laneMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xE06338, transparent: true, opacity: 0.35 }));
  const laneGeo = trackGeo(new THREE.PlaneGeometry(0.05, 68));
  [-1.8, 1.8].forEach(x => {
    const s = new THREE.Mesh(laneGeo, laneMat);
    s.rotation.x = -Math.PI / 2; s.position.set(x, 0.005, -22); scene.add(s);
  });

  const wallGeo = trackGeo(new THREE.BoxGeometry(0.3, 5.4, 74));
  [-6.2, 6.2].forEach(x => { const w = new THREE.Mesh(wallGeo, mWall); w.position.set(x, 2.7, -23); scene.add(w); });
  const backWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12.8, 5.4, 0.4)), mWall);
  backWall.position.set(0, 2.7, -54); scene.add(backWall);

  // Instanced Overhead Rafters, Lamp Shades & Volumetric Cones
  const zRafters = [];
  for (let z = 4; z >= -48; z -= 8.5) zRafters.push(z);
  const rafterInst = trackInst(new THREE.InstancedMesh(trackGeo(new THREE.BoxGeometry(12.6, 0.24, 0.26)), mSteel, zRafters.length));
  const shadeInst = trackInst(new THREE.InstancedMesh(trackGeo(new THREE.ConeGeometry(0.32, 0.22, 10)), mSteel, zRafters.length));
  const coneMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xFFE3C2, transparent: true, opacity: 0.045, side: THREE.DoubleSide, depthWrite: false }));
  const coneInst = trackInst(new THREE.InstancedMesh(trackGeo(new THREE.ConeGeometry(2.4, 4.0, 12, 1, true)), coneMat, zRafters.length));

  const dummy = new THREE.Object3D();
  zRafters.forEach((z, i) => {
    dummy.position.set(0, 5.0, z); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); rafterInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(0, 4.2, z); dummy.updateMatrix(); shadeInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(0, 2.1, z); dummy.updateMatrix(); coneInst.setMatrixAt(i, dummy.matrix);
    if (tier !== 'low' || i % 2 === 0) {
      const pl = new THREE.PointLight(0xFFD6B5, 16, 20, 1.5);
      pl.position.set(0, 3.85, z);
      scene.add(pl);
    }
  });
  scene.add(rafterInst, shadeInst, coneInst);

  // Backlit Mirrors (4)
  const mirBoxGeo = trackGeo(new THREE.BoxGeometry(3.4, 2.5, 0.08));
  const mirPlaneGeo = trackGeo(new THREE.PlaneGeometry(3.2, 2.3));
  const ledGeo = trackGeo(new THREE.BoxGeometry(3.3, 0.05, 0.05));
  const ledMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xFF7B47 }));
  [[-6, -3, Math.PI / 2], [6, -3, -Math.PI / 2], [-6, -27, Math.PI / 2], [6, -27, -Math.PI / 2]].forEach(([x, z, ry]) => {
    const g = new THREE.Group(); g.position.set(x, 1.85, z); g.rotation.y = ry;
    g.add(new THREE.Mesh(mirBoxGeo, mIron));
    const gl = new THREE.Mesh(mirPlaneGeo, mMir); gl.position.z = 0.045; g.add(gl);
    const led = new THREE.Mesh(ledGeo, ledMat); led.position.set(0, 1.28, 0.04); g.add(led);
    scene.add(g);
  });

  // Station 1: Instanced 12-Hex Dumbbell Rack (-3.8, 0, -2.5)
  const dbRack = new THREE.Group(); dbRack.position.set(-3.8, 0, -2.5); dbRack.rotation.y = Math.PI / 2;
  const dbTrayGeo = trackGeo(new THREE.BoxGeometry(3.0, 0.05, 0.36));
  [0.52, 0.98].forEach((y, ti) => {
    const tr = new THREE.Mesh(dbTrayGeo, mSteel); tr.position.set(0, y, ti === 0 ? 0.08 : -0.06); tr.rotation.x = 0.16; dbRack.add(tr);
  });
  const dbHeadInst = trackInst(new THREE.InstancedMesh(trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.085, 6)), mIron, 24));
  let dbIdx = 0;
  [0.52, 0.98].forEach((y, ti) => {
    for (let i = 0; i < 6; i++) {
      const zOff = ti === 0 ? 0.08 : -0.06;
      const xPos = -1.15 + i * 0.46;
      [-0.1, 0.1].forEach(s => {
        dummy.position.set(xPos, y + 0.1, zOff + s); dummy.rotation.set(Math.PI / 2, 0, 0); dummy.updateMatrix();
        dbHeadInst.setMatrixAt(dbIdx++, dummy.matrix);
      });
    }
  });
  dbRack.add(dbHeadInst);
  scene.add(dbRack);

  // Station 2: Kettlebell Rack + Chalk Bowl (+3.8, 0, -2.2)
  const kbRack = new THREE.Group(); kbRack.position.set(3.8, 0, -2.2); kbRack.rotation.y = -Math.PI / 2;
  const kbInst = trackInst(new THREE.InstancedMesh(trackGeo(new THREE.SphereGeometry(0.105, 10, 10)), mIron, 8));
  let kIdx = 0;
  [0.42, 0.92].forEach(y => {
    const sh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.05, 0.05, 0.52)), mSteel); sh.position.set(0, y, 0); kbRack.add(sh);
    for (let i = 0; i < 4; i++) {
      dummy.position.set(-0.68 + i * 0.45, y + 0.13, 0); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
      kbInst.setMatrixAt(kIdx++, dummy.matrix);
    }
  });
  kbRack.add(kbInst);
  scene.add(kbRack);

  // Station 3: Olympic Power Rack + Oak Platform + Live Loadable Barbell (0, 0, -15)
  const platform = new THREE.Group(); platform.position.set(0, 0, -15);
  const rb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.0, 0.07, 3.4)), mRub); rb.position.y = 0.035; platform.add(rb);
  const ok = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.082, 3.32)), trackMat(new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.55 }))); ok.position.y = 0.041; platform.add(ok);
  const tr = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.06, 0.05, 3.46)), mCop); tr.position.y = 0.025; platform.add(tr);
  const postGeo = trackGeo(new THREE.BoxGeometry(0.11, 2.55, 0.11));
  [[-1.18, -0.82], [1.18, -0.82], [-1.18, 0.82], [1.18, 0.82]].forEach(([px, pz]) => {
    const m = new THREE.Mesh(postGeo, mSteel); m.position.set(px, 1.345, pz); platform.add(m);
  });
  const topBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.47, 0.1, 0.1)), mSteel); topBar.position.set(0, 2.57, -0.82); platform.add(topBar);
  const pullBar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 2.36, 10)), mChrom); pullBar.rotation.z = Math.PI / 2; pullBar.position.set(0, 2.5, 0.82); platform.add(pullBar);
  scene.add(platform);

  const gymBarbell = new THREE.Group();
  gymBarbell.position.set(0, 1.6, -14.08);
  const shaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.017, 0.017, 1.38, 12)), mChrom); shaft.rotation.z = Math.PI / 2; gymBarbell.add(shaft);
  [-1, 1].forEach(s => {
    const co = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.044, 0.044, 0.045, 12)), mCop); co.rotation.z = Math.PI / 2; co.position.x = s * 0.69; gymBarbell.add(co);
    const sl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 0.56, 12)), mChrom); sl.rotation.z = Math.PI / 2; sl.position.x = s * 0.99; gymBarbell.add(sl);
  });
  scene.add(gymBarbell);

  // Stations 4-10+: Cable Crossover (instanced weight bricks), Bench Press, 45° Leg Press, Heavy Bag, Treadmill, AirBike, Rower, Neon Sign
  const cableRig = new THREE.Group(); cableRig.position.set(-3.9, 0, -27); cableRig.rotation.y = Math.PI / 2;
  const brickInst = trackInst(new THREE.InstancedMesh(trackGeo(new THREE.BoxGeometry(0.32, 0.085, 0.24)), mIron, 20));
  let bIdx = 0;
  [-1.25, 1.25].forEach(tx => {
    const col = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 2.5, 0.14)), mSteel); col.position.set(tx, 1.25, -0.2); cableRig.add(col);
    for (let b = 0; b < 10; b++) {
      dummy.position.set(tx, 0.22 + b * 0.11, 0); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
      brickInst.setMatrixAt(bIdx++, dummy.matrix);
    }
  });
  const cBridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.65, 0.12, 0.14)), mSteel); cBridge.position.set(0, 2.48, 0); cableRig.add(cBridge);
  cableRig.add(brickInst);
  scene.add(cableRig);

  // Bench Press (+3.6, 0, -26)
  const bp = new THREE.Group(); bp.position.set(3.6, 0, -26); bp.rotation.y = -Math.PI / 2;
  const pad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.09, 1.28)), mLeath); pad.position.set(0, 0.48, 0.12); bp.add(pad);
  const bpBar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 2.0, 10)), mChrom); bpBar.rotation.z = Math.PI / 2; bpBar.position.set(0, 1.17, -0.58); bp.add(bpBar);
  scene.add(bp);

  // Swaying Heavy Bag (-3.7, 4.9, -34.5)
  const bagPivot = new THREE.Group(); bagPivot.position.set(-3.7, 4.9, -34.5);
  const bagChain = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 1.9, 8)), mChrom); bagChain.position.y = -0.95; bagPivot.add(bagChain);
  const bagBody = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 1.48, 16)), mLeath); bagBody.position.y = -2.65; bagPivot.add(bagBody);
  const bagBand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.246, 0.246, 0.24, 16)), mCop); bagBand.position.y = -2.45; bagPivot.add(bagBand);
  scene.add(bagPivot);

  // 45° Leg Press (+3.7, 0, -34.5)
  const lp = new THREE.Group(); lp.position.set(3.7, 0, -34.5); lp.rotation.y = -Math.PI * 0.65;
  const lpBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.1, 2.2)), mSteel); lpBase.position.y = 0.05; lp.add(lpBase);
  const lpSled = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.86, 0.62, 0.08)), mSteel); lpSled.position.set(0, 1.48, 0.62); lpSled.rotation.x = Math.PI / 4; lp.add(lpSled);
  scene.add(lp);

  // Assault AirBike (+3.8, 0, -19.5) + Treadmill (-3.8, 0, -19.5) + Rower (-3.7, 0, -9.0)
  const airbikeWheel = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.38, 0.04, 8, 16)), mCop);
  airbikeWheel.position.set(3.8, 0.56, -19.5); scene.add(airbikeWheel);
  const tmDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.16, 0.95)), mSteel); tmDeck.position.set(-3.8, 0.14, -19.5); scene.add(tmDeck);
  const rowRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 0.08, 0.14)), mChrom); rowRail.position.set(-3.7, 0.34, -9.0); scene.add(rowRail);
  const rowSeat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.08, 0.32)), mLeath); rowSeat.position.set(-3.7, 0.42, -9.0); scene.add(rowSeat);

  // VAJRA IRON Neon Back Sign
  const neonSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.6, 1.4)), trackMat(new THREE.MeshBasicMaterial({ map: neonTex })));
  neonSign.position.set(0, 3.1, -51.5); scene.add(neonSign);

  // Barbell Interactive State
  let plates = [];
  let totalKg = 20;
  let deadliftPhase = 0;
  let camMode = 'auto';

  function updateBarbellHud(msg) {
    const kgEl = document.getElementById('gymKgVal');
    const logEl = document.getElementById('gymBarbellLog');
    if (kgEl) kgEl.textContent = String(totalKg);
    if (logEl && msg) logEl.textContent = msg;
  }

  function loadPlate(kg, hex) {
    if (plates.length >= 6) { updateBarbellHud('Sleeve full (6 plates/side). Click Strip to reset.'); return; }
    const idx = plates.length;
    const rad = kg === 20 ? 0.34 : kg === 15 ? 0.31 : kg === 10 ? 0.27 : 0.23;
    const pGeo = trackGeo(new THREE.CylinderGeometry(rad, rad, 0.052, 20));
    const pMat = trackMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.45 }));
    const tx = 0.75 + idx * 0.066;
    const lm = new THREE.Mesh(pGeo, pMat); lm.rotation.z = Math.PI / 2; lm.position.x = -1.55;
    const rm = new THREE.Mesh(pGeo, pMat); rm.rotation.z = Math.PI / 2; rm.position.x = 1.55;
    gymBarbell.add(lm, rm);
    plates.push({ lm, rm, tx });
    totalKg += kg * 2;
    updateBarbellHud(totalKg + ' kg loaded (' + plates.length + ' plates/side).');
  }

  function stripBar() {
    plates.forEach(p => { gymBarbell.remove(p.lm); gymBarbell.remove(p.rm); });
    plates = [];
    totalKg = 20;
    updateBarbellHud('20 kg bare shaft — select plates to load.');
  }

  function pullDeadlift() {
    if (deadliftPhase === 0) deadliftPhase = 0.01;
  }

  // Listen for HTML Gym Controls
  const onGymAction = e => {
    const d = e.detail || {};
    if (d.type === 'plate') loadPlate(d.kg, d.hex);
    else if (d.type === 'strip') stripBar();
    else if (d.type === 'pull') pullDeadlift();
    else if (d.type === 'cam' && GYM_CAMS[d.mode] !== undefined) camMode = d.mode;
  };
  window.addEventListener('pc:gym', onGymAction);

  const tPos = new THREE.Vector3();
  const tLook = new THREE.Vector3();

  return {
    scene,
    interactiveMeshes: [],
    update(dt, elapsed, state) {
      bagPivot.rotation.z = Math.sin(elapsed * 1.65) * 0.07;
      bagPivot.rotation.x = Math.cos(elapsed * 1.15) * 0.03;
      airbikeWheel.rotation.x += dt * 5.0;
      rowSeat.position.x = -3.7 + Math.sin(elapsed * 2.1) * 0.45;

      const pDamp = 1 - Math.exp(-10 * dt);
      for (const p of plates) {
        p.lm.position.x += (-p.tx - p.lm.position.x) * pDamp;
        p.rm.position.x += (p.tx - p.rm.position.x) * pDamp;
      }

      if (deadliftPhase > 0) {
        deadliftPhase += dt * 1.5;
        if (deadliftPhase < 1.0) gymBarbell.position.y = 1.6 + Math.sin(deadliftPhase * Math.PI * 0.5) * 0.45;
        else if (deadliftPhase < 1.5) gymBarbell.position.y = 2.05;
        else if (deadliftPhase < 1.85) {
          const dropT = (deadliftPhase - 1.5) / 0.35;
          gymBarbell.position.y = 2.05 - dropT * dropT * 0.45;
        } else {
          gymBarbell.position.y = 1.6;
          deadliftPhase = 0;
        }
      }

      if (camMode === 'flyover') {
        const a = elapsed * 0.28;
        tPos.set(Math.sin(a) * 3.8, 3.6 + Math.sin(elapsed * 0.6) * 0.35, -24 + Math.cos(a) * 20);
        tLook.set(0, 1.3, -24);
        return { targetPos: tPos, targetLook: tLook, roll: Math.cos(a) * 0.05 };
      }
      if (camMode !== 'auto' && GYM_CAMS[camMode]) {
        const c = GYM_CAMS[camMode];
        tPos.set(c.pos[0], c.pos[1], c.pos[2]);
        tLook.set(c.look[0], c.look[1], c.look[2]);
        return { targetPos: tPos, targetLook: tLook, roll: c.roll || 0 };
      }

      // Clamped scroll dolly through the hall
      const s = Math.min(1, Math.max(0, state.scrollNorm));
      const zPos = 6.8 - s * 46.0;
      const weaveX = Math.sin(s * Math.PI * 3) * 1.05;
      const px = state.isDesktop ? state.mouseNX * 0.35 : 0;
      tPos.set(weaveX + px, 1.85, zPos);
      tLook.set(weaveX * 0.35 + px * 1.8, 1.48, zPos - 10.5);
      return { targetPos: tPos, targetLook: tLook, roll: -weaveX * 0.03 };
    },
    dispose() {
      window.removeEventListener('pc:gym', onGymAction);
      disposables.instanced.forEach(im => { if (typeof im.dispose === 'function') im.dispose(); });
      disposables.geos.forEach(g => g.dispose());
      disposables.mats.forEach(m => m.dispose());
      disposables.texs.forEach(t => t.dispose());
    }
  };
}
