import * as THREE from 'three';
import { applyMode, probeDevice } from '../modes.js';
import { runFrameBenchmark } from './benchmark.js';

let renderer = null;
let camera = null;
let activeWorldObj = null;
let activeWorldName = null;
let rafId = null;
let lastTime = 0;
let elapsed = 0;
let benchmarked = false;
let destroyed = false;
let canvasBound = false;

const camPos = new THREE.Vector3(0, 1.85, 8);
const camLook = new THREE.Vector3(0, 1.85, -8);
let curRoll = 0;

const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
let downX = 0, downY = 0;

const state = {
  scrollNorm: 0,
  mouseNX: 0,
  mouseNY: 0,
  isDesktop: window.innerWidth > 860,
  exploreMode: false,
  orbitYaw: 0,
  orbitPitch: 0
};

// Worlds currently shipped (expanded in P4 and P5 so missing modules never trigger 404s)
const AVAILABLE_WORLDS = new Set(['hub', 'clinic', 'gym', 'product']);

function showLoader(show) {
  const el = document.getElementById('pc3dLoader');
  if (el) el.hidden = !show;
}

function showToast(msg) {
  const el = document.getElementById('pcToast');
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  setTimeout(() => { el.hidden = true; }, 3500);
}

function getPixelRatioCap(tier) {
  const dpr = window.devicePixelRatio || 1;
  if (tier === 'low') return Math.min(dpr, 1.25);
  if (tier === 'med') return Math.min(dpr, 1.5);
  return Math.min(dpr, 1.75);
}


async function loadWorldModule(worldName, tier) {
  if (!AVAILABLE_WORLDS.has(worldName)) return null;
  showLoader(true);
  try {
    if (worldName === 'hub') {
      const mod = await import('../worlds/hub.js');
      return mod.createHubWorld(tier);
    }
    if (worldName === 'clinic') {
      const mod = await import('../worlds/clinic.js');
      return mod.createClinicWorld(tier);
    }
    if (worldName === 'gym') {
      const mod = await import('../worlds/gym.js');
      return mod.createGymWorld(tier);
    }
    if (worldName === 'product') {
      const mod = await import('../worlds/product.js');
      const world = mod.createProductWorld(tier);
      window.dispatchEvent(new CustomEvent('pc:finish', { detail: { finish: document.body.dataset.finish || '' } }));
      return world;
    }
    return null;
  } catch {
    disposeEngine();
    applyMode('fast', false);
    return null;
  } finally {
    showLoader(false);
  }
}

export async function switch3DWorld(worldName) {
  if (!renderer || destroyed) return;
  if (worldName === activeWorldName && activeWorldObj) return;

  if (activeWorldObj && typeof activeWorldObj.dispose === 'function') {
    activeWorldObj.dispose();
    activeWorldObj = null;
  }
  activeWorldName = worldName;
  state.orbitYaw = 0;
  state.orbitPitch = 0;

  const { tier } = probeDevice();
  const world = await loadWorldModule(worldName, tier);
  // A newer navigation may have won while this one was loading
  if (worldName !== activeWorldName || !renderer || activeWorldObj) { world?.dispose?.(); return; }
  activeWorldObj = world;
}

function stopLoop() {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

function startLoop() {
  if (!renderer || destroyed || document.hidden || document.body.dataset.mode !== 'cinematic' || rafId !== null) return;
  lastTime = performance.now();
  rafId = requestAnimationFrame(tick);
}

function tick(now) {
  rafId = null;
  if (!renderer || destroyed || document.hidden || document.body.dataset.mode !== 'cinematic') return;

  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  elapsed += dt;

  if (activeWorldObj && typeof activeWorldObj.update === 'function') {
    const camGoal = activeWorldObj.update(dt, elapsed, state);
    if (camGoal && camGoal.targetPos && camGoal.targetLook) {
      const damp = 1 - Math.exp(-5.0 * dt);
      camPos.lerp(camGoal.targetPos, damp);
      camLook.lerp(camGoal.targetLook, damp);
      curRoll += ((camGoal.roll || 0) - curRoll) * damp;
      camera.position.copy(camPos);
      camera.lookAt(camLook);
      camera.rotation.z += curRoll;
    }
    renderer.render(activeWorldObj.scene, camera);
  }

  rafId = requestAnimationFrame(tick);
}

export function disposeEngine() {
  stopLoop();
  if (activeWorldObj && typeof activeWorldObj.dispose === 'function') {
    activeWorldObj.dispose();
    activeWorldObj = null;
  }
  if (renderer) {
    renderer.dispose();
    renderer = null;
  }
  const canvas = document.getElementById('webgl-canvas');
  if (canvas) canvas.classList.remove('ready');
}

export async function init3DEngine() {
  if (renderer || document.body.dataset.mode !== 'cinematic') return;
  const canvas = document.getElementById('webgl-canvas');
  if (!canvas) return;

  const { tier, force3D } = probeDevice();
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: tier !== 'low',
      powerPreference: 'high-performance'
    });
    window.__PC_WEBGL_CONTEXTS__ = (window.__PC_WEBGL_CONTEXTS__ || 0) + 1;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = false;
    renderer.setPixelRatio(getPixelRatioCap(tier));
    renderer.setSize(window.innerWidth, window.innerHeight, false);

    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    camera = new THREE.PerspectiveCamera(asp < 0.85 ? 62 : 52, asp, 0.1, 140);
    destroyed = false;

    if (!canvasBound) {
    canvasBound = true;
    canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      stopLoop();
      disposeEngine();
      applyMode('fast', false);
      showToast('Switched to Fast mode (graphics context lost).');
    });

    canvas.addEventListener('webglcontextrestored', () => {
      if (document.body.dataset.mode === 'cinematic') init3DEngine();
    });
    }

    await switch3DWorld(document.body.dataset.world || 'hub');
    canvas.classList.add('ready');
    startLoop();

    // 1.5s Runtime Frame-Time Benchmark (skipped when PC_FORCE_3D=1 in test builds)
    if (!benchmarked && !force3D) {
      benchmarked = true;
      const res = await runFrameBenchmark(1500, 40);
      if (!res.passed && document.body.dataset.mode === 'cinematic') {
        disposeEngine();
        applyMode('fast', false);
        showToast('Switched to Fast mode for smooth performance.');
      }
    }
  } catch {
    disposeEngine();
    applyMode('fast', false);
  }
}

// Fix #3: Raycaster hover (desktop only) & click on 3D doors -> triggers SPA navigation
function hitTestInteractive(clientX, clientY) {
  if (!camera || !activeWorldObj || !activeWorldObj.interactiveMeshes || activeWorldObj.interactiveMeshes.length === 0) {
    return null;
  }
  pointerNDC.x = (clientX / window.innerWidth) * 2 - 1;
  pointerNDC.y = -(clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointerNDC, camera);
  const hits = raycaster.intersectObjects(activeWorldObj.interactiveMeshes, false);
  return hits.length > 0 ? hits[0].object : null;
}

window.addEventListener('scroll', () => {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  state.scrollNorm = Math.min(1, Math.max(0, window.scrollY / max));
}, { passive: true });

window.addEventListener('mousemove', e => {
  if (!state.isDesktop) return;
  state.mouseNX = (e.clientX / window.innerWidth) * 2 - 1;
  state.mouseNY = (e.clientY / window.innerHeight) * 2 - 1;
  if (document.body.dataset.mode === 'cinematic') {
    const overInteractiveUI = e.target.closest('a, button, input, select, textarea, .panel');
    const hit = overInteractiveUI ? null : hitTestInteractive(e.clientX, e.clientY);
    document.body.style.cursor = hit ? 'pointer' : '';
  }
}, { passive: true });

window.addEventListener('pointerdown', e => {
  downX = e.clientX;
  downY = e.clientY;
}, { passive: true });

window.addEventListener('pointerup', e => {
  if (document.body.dataset.mode !== 'cinematic') return;
  if (Math.hypot(e.clientX - downX, e.clientY - downY) > 10) return;
  if (e.target.closest('a, button, input, select, textarea, .panel, header, nav, footer')) return;
  const hit = hitTestInteractive(e.clientX, e.clientY);
  if (hit && hit.userData && hit.userData.route) {
    window.dispatchEvent(new CustomEvent('pc:navigate', { detail: { url: hit.userData.route } }));
  }
}, { passive: true });

window.addEventListener('resize', () => {
  state.isDesktop = window.innerWidth > 860;
  if (!renderer || !camera) return;
  const { tier } = probeDevice();
  const asp = window.innerWidth / Math.max(1, window.innerHeight);
  camera.fov = asp < 0.85 ? 62 : 52;
  camera.aspect = asp;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(getPixelRatioCap(tier));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopLoop();
  else startLoop();
});

window.addEventListener('pc:routechange', e => {
  if (document.body.dataset.mode === 'cinematic') {
    switch3DWorld(e.detail.world);
  }
});

window.addEventListener('pc:modechange', e => {
  if (e.detail.mode === 'cinematic') init3DEngine();
  else disposeEngine();
});
