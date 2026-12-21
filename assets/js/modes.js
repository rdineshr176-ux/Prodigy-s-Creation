const STORAGE_KEY = 'pc_experience_mode';
const MOBILE_MAX = 860;

let cachedWebGL = null;

export function hasWebGL() {
  if (cachedWebGL !== null) return cachedWebGL;
  try {
    const c = document.createElement('canvas');
    cachedWebGL = Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    cachedWebGL = false;
  }
  return cachedWebGL;
}

export function isMobileViewport() {
  return window.innerWidth <= MOBILE_MAX;
}

export function probeDevice() {
  const force3D = Boolean(window.__PC_CONFIG__ && window.__PC_CONFIG__.force3D);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  const saveData = Boolean(conn && conn.saveData);
  const slowNet = Boolean(conn && ['slow-2g', '2g', '3g'].includes(conn.effectiveType));
  const lowMem = typeof navigator.deviceMemory === 'number' && navigator.deviceMemory < 4;
  const lowCpu = typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency < 4;
  const webgl = hasWebGL();
  const isMobile = isMobileViewport();

  // When force3D is true (test builds only), bypass cpu/memory/network gates,
  // but STILL respect reduced-motion and WebGL availability.
  const mustBeFast = reducedMotion || !webgl || (!force3D && (saveData || slowNet || lowMem || lowCpu));

  const cores = typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : 4;
  const mem = typeof navigator.deviceMemory === 'number' ? navigator.deviceMemory : 4;
  let tier = 'low';
  if (cores >= 8 && mem >= 8) tier = 'high';
  else if (cores >= 4) tier = 'med';

  return {
    mustBeFast, webgl, tier, force3D, reducedMotion, saveData, slowNet, lowMem, lowCpu,
    isMobile, cores, mem
  };
}

/**
 * Cinematic mode is heavy: it pulls three.js (~1.3 MB) and runs a realtime
 * renderer. On phones we therefore default to Fast and let the visitor opt in
 * from the menu, instead of spending their data and battery before they have
 * read a single line of copy.
 *
 * An explicit "cinematic" choice in storage is always honoured.
 */
export function resolveInitialMode() {
  const probe = probeDevice();
  if (!probe.webgl) return { mode: 'fast', probe };

  let saved = null;
  try { saved = localStorage.getItem(STORAGE_KEY); } catch {}
  if (saved === 'fast' || saved === 'cinematic') {
    return { mode: saved, probe };
  }

  if (probe.mustBeFast) return { mode: 'fast', probe };
  if (probe.isMobile) return { mode: 'fast', probe, mobileDefault: true };
  return { mode: 'cinematic', probe };
}

export function applyMode(mode, persist = false) {
  const safeMode = mode === 'cinematic' && hasWebGL() ? 'cinematic' : 'fast';
  document.body.dataset.mode = safeMode;
  if (persist) {
    try { localStorage.setItem(STORAGE_KEY, safeMode); } catch {}
  }
  document.querySelectorAll('[data-mode-toggle]').forEach(btn => {
    btn.textContent = safeMode === 'cinematic' ? 'Mode: Cinematic' : 'Mode: Fast';
    btn.setAttribute('aria-pressed', String(safeMode === 'cinematic'));
  });
  window.dispatchEvent(new CustomEvent('pc:modechange', { detail: { mode: safeMode } }));
  return safeMode;
}
