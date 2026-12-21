import * as THREE from 'three';

function makeDoorNeonTex(title, sub, hexStr) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#07080D';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.shadowColor = hexStr;
  ctx.shadowBlur = 24;
  ctx.strokeStyle = hexStr;
  ctx.lineWidth = 5;
  ctx.strokeRect(10, 10, c.width - 20, c.height - 20);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 52px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, c.width / 2, 84);
  ctx.shadowBlur = 10;
  ctx.fillStyle = hexStr;
  ctx.font = 'bold 20px monospace';
  ctx.fillText(sub, c.width / 2, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createHubWorld(tier = 'med') {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x06070A);
  scene.fog = new THREE.FogExp2(0x06070A, 0.032);

  const disposables = { geos: [], mats: [], texs: [], instanced: [] };
  const trackGeo = g => { disposables.geos.push(g); return g; };
  const trackMat = m => { disposables.mats.push(m); return m; };
  const trackTex = t => { disposables.texs.push(t); return t; };

  // Lights tuned for Three.js r164 physically based lighting units.
  // Note: Studio core & key light use Studio Cyan (#38BDF8) to match the Phase 1 Studio token
  // (v18 defaulted to gold #C9B082).
  const hemi = new THREE.HemisphereLight(0x9FB4D6, 0x101218, 1.35);
  scene.add(hemi);

  const hubLight = new THREE.PointLight(0x38BDF8, 18, 32, 1.4);
  hubLight.position.set(0, 3.2, -16);
  scene.add(hubLight);

  // Obsidian Reflective Corridor Floor
  const floorGeo = trackGeo(new THREE.PlaneGeometry(40, 90));
  const floorMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0A0C12, metalness: 0.6, roughness: 0.25 }));
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, -25);
  scene.add(floor);

  // Corridor Architectural Ribs (Instanced)
  const ribMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x181C26, metalness: 0.4, roughness: 0.5 }));
  const colGeo = trackGeo(new THREE.BoxGeometry(0.26, 5.2, 0.26));
  const topGeo = trackGeo(new THREE.BoxGeometry(8.3, 0.22, 0.26));
  const zStops = [];
  for (let z = 2; z >= -26; z -= 4.5) zStops.push(z);

  const colInst = new THREE.InstancedMesh(colGeo, ribMat, zStops.length * 2);
  const topInst = new THREE.InstancedMesh(topGeo, ribMat, zStops.length);
  disposables.instanced.push(colInst, topInst);
  const dummy = new THREE.Object3D();
  zStops.forEach((z, i) => {
    dummy.position.set(-4.0, 2.6, z); dummy.updateMatrix(); colInst.setMatrixAt(i * 2, dummy.matrix);
    dummy.position.set(4.0, 2.6, z); dummy.updateMatrix(); colInst.setMatrixAt(i * 2 + 1, dummy.matrix);
    dummy.position.set(0, 5.2, z); dummy.updateMatrix(); topInst.setMatrixAt(i, dummy.matrix);
  });
  scene.add(colInst, topInst);

  // Rotating Wireframe Studio Core
  const coreDetail = tier === 'low' ? 1 : 2;
  const coreGeo = trackGeo(new THREE.IcosahedronGeometry(1.1, coreDetail));
  const coreMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x38BDF8, wireframe: true, emissive: 0x1D4ED8, emissiveIntensity: 0.75
  }));
  const hubCore = new THREE.Mesh(coreGeo, coreMat);
  hubCore.position.set(0, 2.1, -16);
  scene.add(hubCore);

  // Three Real Architectural Double Doors + Overhead Neon Signboards
  const doorWallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x10131C, metalness: 0.35, roughness: 0.65 }));
  const doorLeafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x181D2A, metalness: 0.6, roughness: 0.32 }));
  const handleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xE2E8F0, metalness: 0.85, roughness: 0.18 }));

  const wallSideGeo = trackGeo(new THREE.BoxGeometry(1.1, 5.6, 0.45));
  const wallTopGeo = trackGeo(new THREE.BoxGeometry(4.9, 1.8, 0.45));
  const frameSideGeo = trackGeo(new THREE.BoxGeometry(0.1, 3.85, 0.5));
  const frameTopGeo = trackGeo(new THREE.BoxGeometry(2.74, 0.1, 0.5));
  const stepGeo = trackGeo(new THREE.BoxGeometry(3.0, 0.12, 0.9));
  const leafGeo = trackGeo(new THREE.BoxGeometry(1.22, 3.74, 0.14));
  const handleGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.48, 0.12));
  const glowPlaneGeo = trackGeo(new THREE.PlaneGeometry(2.5, 3.7));
  const signGeo = trackGeo(new THREE.PlaneGeometry(3.4, 1.05));
  const hitGeo = trackGeo(new THREE.PlaneGeometry(2.8, 4.2));
  const hitMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));

  const doorLeaves = [];
  const interactiveMeshes = [];
  const DOORS = [
    { x: -5.6, z: -33, ry: 0.46, c: 0xC9B082, hex: '#C9B082', title: 'NILA CARE', sub: 'DOOR 01 · CLINICS', route: '/demos/clinic/' },
    { x:  0.0, z: -35, ry: 0.0,  c: 0xE06338, hex: '#FF7B47', title: 'VAJRA IRON', sub: 'DOOR 02 · GYMS', route: '/demos/gym/' },
    { x:  5.6, z: -33, ry: -0.46, c: 0x38BDF8, hex: '#38BDF8', title: 'AETHER X1', sub: 'DOOR 03 · BRANDS', route: '/demos/product/' }
  ];

  DOORS.forEach(d => {
    const g = new THREE.Group();
    g.position.set(d.x, 0, d.z);
    g.rotation.y = d.ry;

    const wL = new THREE.Mesh(wallSideGeo, doorWallMat); wL.position.set(-1.9, 2.8, 0); g.add(wL);
    const wR = new THREE.Mesh(wallSideGeo, doorWallMat); wR.position.set(1.9, 2.8, 0); g.add(wR);
    const wT = new THREE.Mesh(wallTopGeo, doorWallMat); wT.position.set(0.0, 4.7, 0); g.add(wT);

    const trimMat = trackMat(new THREE.MeshBasicMaterial({ color: d.c }));
    const fL = new THREE.Mesh(frameSideGeo, trimMat); fL.position.set(-1.32, 1.92, 0); g.add(fL);
    const fR = new THREE.Mesh(frameSideGeo, trimMat); fR.position.set(1.32, 1.92, 0); g.add(fR);
    const fT = new THREE.Mesh(frameTopGeo, trimMat); fT.position.set(0.0, 3.82, 0); g.add(fT);

    const step = new THREE.Mesh(stepGeo, doorWallMat); step.position.set(0, 0.06, 0.3); g.add(step);

    const leftPivot = new THREE.Group(); leftPivot.position.set(-1.26, 0, 0);
    const dL = new THREE.Mesh(leafGeo, doorLeafMat); dL.position.set(0.61, 1.87, 0); leftPivot.add(dL);
    const hL = new THREE.Mesh(handleGeo, handleMat); hL.position.set(1.06, 1.6, 0.12); leftPivot.add(hL);

    const rightPivot = new THREE.Group(); rightPivot.position.set(1.26, 0, 0);
    const dR = new THREE.Mesh(leafGeo, doorLeafMat); dR.position.set(-0.61, 1.87, 0); rightPivot.add(dR);
    const hR = new THREE.Mesh(handleGeo, handleMat); hR.position.set(-1.06, 1.6, 0.12); rightPivot.add(hR);

    g.add(leftPivot, rightPivot);
    doorLeaves.push({ leftPivot, rightPivot });

    const backGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: d.c, transparent: true, opacity: 0.28 }));
    const backGlow = new THREE.Mesh(glowPlaneGeo, backGlowMat);
    backGlow.position.set(0, 1.87, -0.2);
    g.add(backGlow);

    const signTex = trackTex(makeDoorNeonTex(d.title, d.sub, d.hex));
    const signMat = trackMat(new THREE.MeshBasicMaterial({ map: signTex }));
    const neonSign = new THREE.Mesh(signGeo, signMat);
    neonSign.position.set(0, 4.72, 0.25);
    g.add(neonSign);

    // Invisible raycast target for clicking the 3D door
    const hitPlane = new THREE.Mesh(hitGeo, hitMat);
    hitPlane.position.set(0, 2.1, 0.35);
    hitPlane.userData = { route: d.route };
    g.add(hitPlane);
    interactiveMeshes.push(hitPlane);

    if (tier !== 'low') {
      const signLight = new THREE.PointLight(d.c, 10, 12, 1.5);
      signLight.position.set(0, 4.5, 1.2);
      g.add(signLight);
    }
    scene.add(g);
  });

  const tPos = new THREE.Vector3();
  const tLook = new THREE.Vector3();

  return {
    scene,
    interactiveMeshes,
    update(dt, elapsed, state) {
      hubCore.rotation.y += dt * 0.42;
      hubCore.rotation.x += dt * 0.24;

      // Fix #3: Map dolly from top of hero (0) to top of #demos (clamped 0..1)
      const demosEl = document.getElementById('demos');
      let dolly = state.scrollNorm;
      if (demosEl) {
        const targetY = Math.max(1, demosEl.offsetTop);
        dolly = Math.min(1, Math.max(0, window.scrollY / targetY));
      }

      const doorTarget = dolly > 0.72 ? 0.55 : 0.08;
      const damp = 1 - Math.exp(-3.5 * dt);
      for (const d of doorLeaves) {
        d.leftPivot.rotation.y += (-doorTarget - d.leftPivot.rotation.y) * damp;
        d.rightPivot.rotation.y += (doorTarget - d.rightPivot.rotation.y) * damp;
      }

      const z = 8 - dolly * 34;
      const px = state.isDesktop ? state.mouseNX * 0.5 : 0;
      tPos.set(px, 1.85, z);
      tLook.set(px * 2.2, 1.85, z - 14);
      return { targetPos: tPos, targetLook: tLook, roll: -px * 0.03 };
    },
    dispose() {
      disposables.instanced.forEach(im => { if (typeof im.dispose === 'function') im.dispose(); });
      disposables.geos.forEach(g => g.dispose());
      disposables.mats.forEach(m => m.dispose());
      disposables.texs.forEach(t => t.dispose());
    }
  };
}
