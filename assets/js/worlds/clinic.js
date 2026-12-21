import * as THREE from 'three';

export function createClinicWorld(tier = 'med') {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xEEF1F4);
  scene.fog = new THREE.FogExp2(0xEEF1F4, 0.032);

  const disposables = { geos: [], mats: [], instanced: [] };
  const trackGeo = g => { disposables.geos.push(g); return g; };
  const trackMat = m => { disposables.mats.push(m); return m; };

  // r164 lighting tuned to match v18 sunlit travertine sanctuary
  const hemi = new THREE.HemisphereLight(0xFFFDF7, 0x99A6B5, 1.45);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xFFF3DE, 1.8);
  sun.position.set(5, 9, 6);
  scene.add(sun);

  const matStone = trackMat(new THREE.MeshStandardMaterial({ color: 0xE6E9EE, roughness: 0.72, metalness: 0.05 }));
  const matGold = trackMat(new THREE.MeshStandardMaterial({ color: 0xB89B67, metalness: 0.72, roughness: 0.24 }));
  const matBasin = trackMat(new THREE.MeshStandardMaterial({ color: 0xDCE5ED, metalness: 0.55, roughness: 0.15 }));
  const matCore = trackMat(new THREE.MeshStandardMaterial({
    color: 0xF5EFE2, metalness: 0.18, roughness: 0.12, transparent: true, opacity: 0.82
  }));

  // Travertine Floor
  const floorGeo = trackGeo(new THREE.PlaneGeometry(40, 40));
  const floor = new THREE.Mesh(floorGeo, matStone);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.2;
  scene.add(floor);

  // Reflective Tranquil Water Basin + 3 Concentric Gold Ripple Rings
  const basinGeo = trackGeo(new THREE.CylinderGeometry(3.4, 3.6, 0.16, tier === 'low' ? 28 : 48));
  const basin = new THREE.Mesh(basinGeo, matBasin);
  basin.position.set(0, -2.12, -1.5);
  scene.add(basin);

  const ripples = [];
  for (let i = 0; i < 3; i++) {
    const ripGeo = trackGeo(new THREE.TorusGeometry(1.1 + i * 0.85, 0.015, 8, tier === 'low' ? 40 : 64));
    const rip = new THREE.Mesh(ripGeo, matGold);
    rip.rotation.x = Math.PI / 2;
    rip.position.set(0, -2.02, -1.5);
    scene.add(rip);
    ripples.push(rip);
  }

  // 6 Architectural Sanctuary Colonnade Pillars (InstancedMesh)
  const pilGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.26, 7.5, tier === 'low' ? 12 : 18));
  const pilInst = new THREE.InstancedMesh(pilGeo, matStone, 6);
  disposables.instanced.push(pilInst);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + 0.3;
    dummy.position.set(Math.cos(ang) * 5.6, 1.55, -1.5 + Math.sin(ang) * 4.8);
    dummy.updateMatrix();
    pilInst.setMatrixAt(i, dummy.matrix);
  }
  scene.add(pilInst);

  // Central Astrolabe & Calm Breathing Core
  const astrolabe = new THREE.Group();
  astrolabe.position.set(0, 0.35, -1.5);
  scene.add(astrolabe);

  const coreGeo = trackGeo(new THREE.SphereGeometry(0.88, tier === 'low' ? 20 : 36, tier === 'low' ? 20 : 36));
  const core = new THREE.Mesh(coreGeo, matCore);
  astrolabe.add(core);

  const rings = [];
  [1.45, 1.88, 2.32, 2.75].forEach((rad, i) => {
    const rgGeo = trackGeo(new THREE.TorusGeometry(rad, 0.016 - i * 0.002, 12, tier === 'low' ? 44 : 72));
    const rg = new THREE.Mesh(rgGeo, matGold);
    rg.rotation.x = i * 0.55;
    rg.rotation.y = i * 0.4;
    astrolabe.add(rg);
    rings.push(rg);
  });

  const tPos = new THREE.Vector3();
  const tLook = new THREE.Vector3();

  return {
    scene,
    interactiveMeshes: [],
    update(dt, elapsed, state) {
      // Gentle 10-second visual breathing rhythm
      core.scale.setScalar(1 + Math.sin(elapsed * 0.6283) * 0.075);

      rings.forEach((rg, i) => {
        rg.rotation.z += dt * (0.14 + i * 0.03) * (i % 2 === 0 ? 1 : -1);
      });

      ripples.forEach((rip, i) => {
        const s = 0.85 + ((elapsed * 0.22 + i * 0.33) % 1) * 1.1;
        rip.scale.set(s, s, 1);
      });

      const mob = !state.isDesktop;
      const ang = state.scrollNorm * 1.15;
      const px = state.isDesktop ? state.mouseNX * 0.4 : 0;
      tPos.set(
        Math.sin(ang) * 3.6 + px,
        (mob ? 1.1 : 0.65) - state.scrollNorm * 0.4,
        Math.cos(ang) * (mob ? 7.8 : 6.8) - 1.5
      );
      tLook.set(mob ? 0 : -0.8, mob ? -0.15 : 0.2, -1.5);
      return { targetPos: tPos, targetLook: tLook, roll: 0 };
    },
    dispose() {
      disposables.instanced.forEach(im => { if (typeof im.dispose === 'function') im.dispose(); });
      disposables.geos.forEach(g => g.dispose());
      disposables.mats.forEach(m => m.dispose());
    }
  };
}
