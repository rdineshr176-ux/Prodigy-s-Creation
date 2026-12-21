import { bootCore, bindPageInteractions, updatePersistentWa, trackEvent } from './core.js';

const APP_ROUTES = ['/', '/demos/clinic/', '/demos/gym/', '/demos/product/'];
const scrollPositions = new Map();
let activeController = null;
let shownPath = normalizePath(window.location.pathname);

function normalizePath(pathname) {
  if (!pathname || pathname === '/index.html') return '/';
  return pathname.endsWith('/') ? pathname : pathname + '/';
}

function announceRoute(title) {
  const live = document.getElementById('routeAnnouncer');
  if (live) live.textContent = 'Navigated to ' + title;
}

async function navigateTo(urlStr, push = true) {
  const url = new URL(urlStr, window.location.origin);
  if (url.origin !== window.location.origin) {
    window.location.href = urlStr;
    return;
  }
  const targetPath = normalizePath(url.pathname);
  const currentPath = shownPath;

  if (targetPath === currentPath && (url.hash || !push)) {
    if (activeController) activeController.abort();
    if (push) history.pushState({}, '', targetPath + url.search + url.hash);
    const el = document.querySelector(url.hash);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
    else window.scrollTo({ top: 0 });
    return;
  }

  if (!APP_ROUTES.includes(targetPath)) {
    window.location.href = urlStr;
    return;
  }

  // Save current scroll position before leaving
  scrollPositions.set(currentPath + window.location.search, window.scrollY);

  // Abort any in-flight navigation
  if (activeController) activeController.abort();
  const controller = activeController = new AbortController();

  try {
    const res = await fetch(targetPath + url.search, {
      signal: controller.signal,
      headers: { 'X-Requested-With': 'pc-router' }
    });
    if (!res.ok) throw new Error('Route fetch failed');
    const html = await res.text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const newMain = doc.querySelector('main');
    const curMain = document.querySelector('main');
    if (!newMain || !curMain) throw new Error('Missing <main>');

    // Swap ONLY <main> — <canvas id="webgl-canvas"> and topbar persist!
    curMain.replaceWith(newMain);
    shownPath = targetPath;
    document.title = doc.title;
    const nextWorld = doc.body.dataset.world || 'hub';
    document.body.dataset.world = nextWorld;
    delete document.body.dataset.finish;

    const finalUrl = targetPath + url.search + url.hash;
    if (push) history.pushState({ path: finalUrl }, '', finalUrl);

    updatePersistentWa(nextWorld);
    bindPageInteractions(newMain);
    announceRoute(doc.title);
    trackEvent('demo_entered', { world: nextWorld, path: targetPath });

    window.dispatchEvent(new CustomEvent('pc:routechange', { detail: { world: nextWorld, path: targetPath } }));

    if (url.hash) {
      const targetEl = document.querySelector(url.hash);
      if (targetEl) targetEl.scrollIntoView({ behavior: 'smooth' });
    } else if (!push && scrollPositions.has(targetPath + url.search)) {
      window.scrollTo({ top: scrollPositions.get(targetPath + url.search), behavior: 'instant' });
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' });
      const h1 = newMain.querySelector('h1');
      if (h1) { h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); }
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    window.location.href = urlStr;
  } finally {
    if (activeController === controller) activeController = null;
  }
}

document.addEventListener('click', e => {
  const a = e.target.closest('a[data-spa]');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank') return;
  e.preventDefault();
  navigateTo(a.getAttribute('href'), true);
});

window.addEventListener('popstate', () => {
  navigateTo(window.location.pathname + window.location.search + window.location.hash, false);
});

window.addEventListener('pc:navigate', e => { if (e.detail && e.detail.url) navigateTo(e.detail.url, true); });

window.__PC_ROUTER_BOOTED__ = true;
bootCore();
