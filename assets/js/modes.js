const STORAGE_KEY = 'pc_experience_mode';

export function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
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
  const isMobile = window.innerWidth <= 768;

  // When force3D is true (test builds only), bypass cpu/memory/network gates,
  // but STILL respect reduced-motion and WebGL availability!
  const mustBeFast = reducedMotion || !webgl || (!force3D && (saveData || slowNet || lowMem || lowCpu));
  let tier = 'low';
  if (!isMobile && (force3D || (navigator.hardwareConcurrency >= 8 && (navigator.deviceMemory || 4) >= 8))) {
    tier = 'high';
  } else if (!isMobile) {
    tier = 'med';
  }
  return { mustBeFast, webgl, tier, force3D, reducedMotion, saveData, slowNet, lowMem, lowCpu };
}

export function resolveInitialMode() {
  const probe = probeDevice();
  if (!probe.webgl) return { mode: 'fast', probe };
  let saved = null;
  try { saved = localStorage.getItem(STORAGE_KEY); } catch {}
  if (saved === 'fast' || saved === 'cinematic') {
    return { mode: saved, probe };
  }
  return { mode: probe.mustBeFast ? 'fast' : 'cinematic', probe };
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
