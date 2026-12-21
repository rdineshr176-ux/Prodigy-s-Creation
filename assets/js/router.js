import { bootCore, bindPageInteractions, updatePersistentWa, trackEvent } from './core.js';

const APP_ROUTES = ['/', '/demos/clinic/', '/demos/gym/', '/demos/product/'];
const scrollPositions = new Map();
let activeController = null;

function normalizePath(pathname) {
  if (!pathname || pathname === '/index.html') return '/';
  return pathname.endsWith('/') ? pathname : pathname + '/';
}

function announceRoute(title) {
  const live = document.getElementById('routeAnnouncer');
  if (live) live.textContent = 'Navigated to ' + title;
}

/**
 * Scroll restoration has to survive the content swap: the document height
 * changes, and Chrome's scroll anchoring can move the viewport afterwards.
 * Waiting two frames and disabling anchoring for the swap keeps it stable.
 */
function restoreScroll(top, hash) {
  const apply = () => {
    if (hash) {
      const el = document.querySelector(hash);
      if (el) { el.scrollIntoView({ behavior: 'auto', block: 'start' }); return; }
    }
    if (typeof top === 'number' && top > 0) {
      window.scrollTo({ top, left: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
    } else {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
  };
  requestAnimationFrame(() => requestAnimationFrame(apply));
}

async function navigateTo(urlStr, push = true) {
  const url = new URL(urlStr, window.location.origin);
  if (url.origin !== window.location.origin) {
    window.location.href = urlStr;
    return;
  }
  const targetPath = normalizePath(url.pathname);
  const currentPath = normalizePath(window.location.pathname);

  // Same page, just a hash: smooth-scroll, no document swap.
  if (targetPath === currentPath && url.hash) {
    const el = document.querySelector(url.hash);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }

  if (!APP_ROUTES.includes(targetPath)) {
    window.location.href = urlStr;
    return;
  }

  // Remember where we were before leaving.
  const leaveKey = currentPath + window.location.search;
  scrollPositions.set(leaveKey, window.scrollY);

  if (activeController) activeController.abort();
  activeController = new AbortController();

  try {
    const res = await fetch(targetPath + url.search, {
      signal: activeController.signal,
      headers: { 'X-Requested-With': 'pc-router' }
    });
    if (!res.ok) throw new Error('Route fetch failed');
    const html = await res.text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const newMain = doc.querySelector('main');
    const curMain = document.querySelector('main');
    if (!newMain || !curMain) throw new Error('Missing <main>');

    // Swap ONLY <main> — the 3D canvas and the topbar persist.
    curMain.replaceWith(newMain);
    document.title = doc.title;

    const canonical = doc.querySelector('link[rel="canonical"]');
    const liveCanonical = document.querySelector('link[rel="canonical"]');
    if (canonical && liveCanonical) liveCanonical.href = canonical.href;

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
      restoreScroll(0, url.hash);
    } else if (!push) {
      const saved = scrollPositions.get(targetPath + url.search);
      restoreScroll(typeof saved === 'number' ? saved : 0, null);
    } else {
      restoreScroll(0, null);
      const h1 = newMain.querySelector('h1');
      if (h1) {
        h1.setAttribute('tabindex', '-1');
        h1.focus({ preventScroll: true });
      }
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    window.location.href = urlStr;
  } finally {
    activeController = null;
  }
}

document.addEventListener('click', e => {
  const a = e.target.closest('a[data-spa]');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank') return;
  if (a.hasAttribute('download')) return;
  e.preventDefault();
  navigateTo(a.getAttribute('href'), true);
});

window.addEventListener('popstate', () => {
  navigateTo(window.location.pathname + window.location.search + window.location.hash, false);
});

window.addEventListener('pc:navigate', e => { if (e.detail && e.detail.url) navigateTo(e.detail.url, true); });

window.__PC_ROUTER_BOOTED__ = true;
bootCore();
