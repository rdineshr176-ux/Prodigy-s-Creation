import * as THREE from 'three';

const FINISH_COLORS = {
  '':         { accent: 0x38BDF8, emissive: 0x0C4A6E, body: 0x1E293B },
  copper:     { accent: 0xE06338, emissive: 0x431407, body: 0x1F1A18 },
  titanium:   { accent: 0xE2E8F0, emissive: 0x334155, body: 0x262B33 }
};

export function createProductWorld(tier = 'med') {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x06080F);
  scene.fog = new THREE.FogExp2(0x06080F, 0.04);

  const disposables = { geos: [], mats: [] };
  const trackGeo = g => { disposables.geos.push(g); return g; };
  const trackMat = m => { disposables.mats.push(m); return m; };

  scene.add(new THREE.HemisphereLight(0x9FB4D6, 0x0A1020, 1.4));
  const keyLight = new THREE.PointLight(0x38BDF8, 22, 24, 1.4);
  keyLight.position.set(2.5, 4.2, 3.5);
  scene.add(keyLight);

  const grid = new THREE.GridHelper(24, 20, 0x1E3A5F, 0x0E1729);
  grid.position.y = -1.6;
  scene.add(grid);

  const initFin = FINISH_COLORS[document.body.dataset.finish || ''] || FINISH_COLORS[''];

  const bodyMat = trackMat(new THREE.MeshStandardMaterial({ color: initFin.body, metalness: 0.72, roughness: 0.25 }));
  const accentMat = trackMat(new THREE.MeshStandardMaterial({
    color: initFin.accent, metalness: 0.55, roughness: 0.2, emissive: initFin.emissive, emissiveIntensity: 0.65
  }));
  const cellMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x10B981, metalness: 0.45, roughness: 0.35, emissive: 0x064E3B, emissiveIntensity: 0.4
  }));

  const stack = new THREE.Group();
  stack.position.set(0, 1.35, -1.6);
  scene.add(stack);

  // Layer 1: Grade-5 Titanium Dome
  const dome = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.15, 1.25, 0.28, tier === 'low' ? 24 : 44)), bodyMat);
  stack.add(dome);

  // Layer 2: 4nm Neural Audio Core + Orbital Ring
  const core = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.92, 0.92, 0.24, tier === 'low' ? 24 : 44)), accentMat);
  const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.55, 0.025, 10, tier === 'low' ? 40 : 64)), accentMat);
  ring.rotation.x = Math.PI / 2.2;
  stack.add(core, ring);

  // Layer 3: Solid-State 72h Cell
  const cell = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.1, 1.18, 0.26, tier === 'low' ? 24 : 44)), cellMat);
  stack.add(cell);

  function applyFinish(finKey) {
    const f = FINISH_COLORS[finKey] || FINISH_COLORS[''];
    bodyMat.color.setHex(f.body);
    accentMat.color.setHex(f.accent);
    accentMat.emissive.setHex(f.emissive);
    keyLight.color.setHex(f.accent);
  }

  const onFinish = e => applyFinish((e.detail && e.detail.finish) || '');
  window.addEventListener('pc:finish', onFinish);

  const tPos = new THREE.Vector3();
  const tLook = new THREE.Vector3();

  return {
    scene,
    interactiveMeshes: [],
    update(dt, elapsed, state) {
      stack.rotation.y += dt * 0.35;
      ring.rotation.z -= dt * 0.55;

      // Explode the 3 layers smoothly on scroll (clamped 0..1)
      const spread = Math.min(1, Math.max(0, state.scrollNorm * 1.35));
      const gap = 0.32 + spread * 0.95;
      dome.position.y = gap;
      core.position.y = 0;
      cell.position.y = -gap;

      const px = state.isDesktop ? state.mouseNX * 0.45 : 0;
      tPos.set(px, 1.75 - spread * 0.25, 4.8 + spread * 0.8);
      tLook.set(0, 1.35, -1.6);
      return { targetPos: tPos, targetLook: tLook, roll: 0 };
    },
    dispose() {
      window.removeEventListener('pc:finish', onFinish);
      disposables.geos.forEach(g => g.dispose());
      disposables.mats.forEach(m => m.dispose());
    }
  };
}
