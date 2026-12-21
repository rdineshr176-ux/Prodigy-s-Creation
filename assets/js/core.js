import { startAudio, stopAudio, isAudioPlaying } from './audio.js';
import { resolveInitialMode, applyMode } from './modes.js';

const cfg = window.__PC_CONFIG__ || {
  whatsappNumber: '919361905070',
  email: '',
  analyticsProvider: 'none',
  enable3D: false,
  enableAudio: false
};

let lastViewedDemo = 'Agency Hub';

export function trackEvent(name, props = {}) {
  if (cfg.analyticsProvider === 'none') return;
  if (typeof window.plausible === 'function') window.plausible(name, { props });
  else if (window.umami && typeof window.umami.track === 'function') window.umami.track(name, props);
}

export function buildWaUrl(text) {
  return 'https://wa.me/' + cfg.whatsappNumber + '?text=' + encodeURIComponent(text);
}

export function updatePersistentWa(world) {
  const names = {
    hub: 'Agency Hub',
    clinic: 'Clinic Demo (Nila Care)',
    gym: 'Gym Demo (Vajra Iron)',
    product: 'Product Launch Demo (Aether X1)',
    portfolio: 'Founder Portfolio'
  };
  lastViewedDemo = names[world] || 'Agency Hub';
  const waBtn = document.getElementById('persistentWaBtn');
  if (waBtn) {
    waBtn.href = buildWaUrl("Hi Prodigy's Creation, I just viewed your " + lastViewedDemo + " and would like a quote.");
  }
}

/* ------------------------------------------------------------------ *
 * Small shared helpers
 * ------------------------------------------------------------------ */

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Keep Tab / Shift+Tab inside a dialog or sheet. */
function trapFocus(container, e) {
  const nodes = Array.from(container.querySelectorAll(FOCUSABLE))
    .filter(el => el.offsetParent !== null || el === document.activeElement);
  if (nodes.length === 0) return;
  const first = nodes[0];
  const last = nodes[nodes.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}

let lockCount = 0;
function lockScroll() {
  lockCount += 1;
  document.body.classList.add('is-locked');
}
function unlockScroll() {
  lockCount = Math.max(0, lockCount - 1);
  if (lockCount === 0) document.body.classList.remove('is-locked');
}

/* ------------------------------------------------------------------ *
 * Scroll reveal (progressive enhancement — content stays visible without JS)
 * ------------------------------------------------------------------ */

// Only top-level blocks: a card and the kicker inside it must not both animate,
// or the inner text would fade in a second time.
const REVEAL_SELECTOR = [
  '.hero .hero-h1', '.hero .lead', '.hero .btn-row', '.hero-stats', '.hero-aside > *',
  '.avail-pill', '.demo-notice',
  '.section > .container > .kicker', '.section > .container > .sec-h2',
  '.section > .container > .lead',
  '.grid-3 > *', '.grid-2 > *', '.process-step', '.faq-item'
].join(',');

function initReveal(root) {
  if (!('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!document.documentElement.classList.contains('js-anim')) return;

  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        io.unobserve(entry.target);
      }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });

  const seen = new WeakSet();
  root.querySelectorAll(REVEAL_SELECTOR).forEach(el => {
    if (seen.has(el)) return;
    seen.add(el);
    if (el.classList.contains('reveal')) return;
    if (el.parentElement && el.parentElement.closest('.reveal')) return;
    el.classList.add('reveal');
    // Stagger siblings so cards arrive one after another.
    const parent = el.parentElement;
    if (parent) {
      const idx = Array.from(parent.children).indexOf(el);
      if (idx > 0 && idx < 8) el.style.transitionDelay = (idx * 60) + 'ms';
    }
    io.observe(el);
  });

  // Anything already in the viewport on load should never sit invisible.
  requestAnimationFrame(() => {
    root.querySelectorAll('.reveal:not(.in)').forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight && r.bottom > 0) el.classList.add('in');
    });
  });
}

/* ------------------------------------------------------------------ *
 * Page-level interactions (re-bound after every SPA swap)
 * ------------------------------------------------------------------ */

export function bindPageInteractions(root = document) {
  // 1. Founder photo auto-swap (only runs when the build rendered the <img>)
  const fImg = root.querySelector('#founderPhoto');
  if (fImg) {
    const showPhoto = () => {
      fImg.classList.add('loaded');
      const mono = root.querySelector('#founderMonogram');
      if (mono) mono.style.display = 'none';
    };
    fImg.addEventListener('load', showPhoto);
    if (fImg.complete && fImg.naturalWidth > 0) showPhoto();
  }

  // 2. FAQ accordions
  root.querySelectorAll('.faq-q').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.faq-item');
      if (!item) return;
      const open = item.classList.toggle('open');
      btn.setAttribute('aria-expanded', String(open));
    });
  });

  // 3. Real agency enquiry form -> WhatsApp deep link
  const form = root.querySelector('#agencyEnquiryForm');
  if (form) {
    const nameInput = form.querySelector('#eName');
    const setBusy = (on) => {
      const submit = form.querySelector('button[type="submit"]');
      if (!submit) return;
      submit.setAttribute('aria-busy', String(on));
      submit.disabled = on;
    };

    const collect = () => ({
      name: (nameInput?.value || '').trim(),
      biz: form.querySelector('#eBiz')?.value || 'Business',
      pkg: form.querySelector('#ePkg')?.value || 'Get a quote',
      msg: (form.querySelector('#eMsg')?.value || '').trim()
    });

    const showNameError = () => {
      if (!nameInput) return;
      nameInput.setAttribute('aria-invalid', 'true');
      let err = form.querySelector('#eNameError');
      if (!err) {
        err = document.createElement('p');
        err.id = 'eNameError';
        err.className = 'field-error';
        err.textContent = 'Please add your name so we know who to reply to.';
        nameInput.insertAdjacentElement('afterend', err);
      }
      nameInput.focus();
    };

    if (nameInput) {
      nameInput.addEventListener('input', () => {
        nameInput.removeAttribute('aria-invalid');
        const err = form.querySelector('#eNameError');
        if (err) err.remove();
      });
    }

    form.addEventListener('submit', e => {
      e.preventDefault();
      const { name, biz, pkg, msg } = collect();
      if (!name) { showNameError(); return; }

      const text = "Hi Prodigy's Creation, I'm " + name + " (" + biz + "). Package: " + pkg +
        " (viewed: " + lastViewedDemo + ")." + (msg ? " Details: " + msg : "");
      trackEvent('form_submitted', { channel: 'whatsapp', biz, pkg });
      setBusy(true);
      const opened = window.open(buildWaUrl(text), '_blank', 'noopener');
      setTimeout(() => setBusy(false), 1200);
      // Popup blocked: fall back to navigating in the same tab.
      if (!opened) window.location.href = buildWaUrl(text);
    });

    const emailBtn = form.querySelector('#eEmailBtn');
    if (emailBtn) {
      emailBtn.addEventListener('click', () => {
        if (!cfg.email) return;
        const { name, biz, pkg, msg } = collect();
        if (!name) { showNameError(); return; }
        const sub = encodeURIComponent('Website Enquiry — ' + biz);
        const body = encodeURIComponent('Name: ' + name + '\nBusiness: ' + biz + '\nPackage: ' + pkg + '\nViewed: ' + lastViewedDemo + '\nDetails: ' + (msg || 'N/A'));
        trackEvent('form_submitted', { channel: 'email', biz, pkg });
        window.location.href = 'mailto:' + cfg.email + '?subject=' + sub + '&body=' + body;
      });
    }
  }

  // 4. Clinic preview-only form (never messages a real WhatsApp number)
  const clinicForm = root.querySelector('#clinicPreviewForm');
  if (clinicForm) {
    clinicForm.addEventListener('submit', e => {
      e.preventDefault();
      const n = (clinicForm.querySelector('#cName')?.value || '').trim() || 'Sample Patient';
      const d = clinicForm.querySelector('#cDept')?.value || 'General Checkup';
      const s = clinicForm.querySelector('#cSlot')?.value || 'Tomorrow 10:00 AM';
      const out = root.querySelector('#clinicPreviewOut');
      if (out) {
        out.textContent = 'Demo preview confirmed for ' + n + ' (' + d + ' — ' + s + '). No real message was sent.';
        out.classList.add('show');
      }
    });
  }

  // 5. Gym preview-only form
  const gymForm = root.querySelector('#gymPreviewForm');
  if (gymForm) {
    gymForm.addEventListener('submit', e => {
      e.preventDefault();
      const n = (gymForm.querySelector('#gName')?.value || '').trim() || 'Sample Member';
      const g = gymForm.querySelector('#gGoal')?.value || 'Strength';
      const out = root.querySelector('#gymPreviewOut');
      if (out) {
        out.textContent = 'Demo trial pass generated for ' + n + ' (' + g + '). No real message was sent.';
        out.classList.add('show');
      }
    });
  }

  // 6. Product colorway switcher.
  //    Updates the CSS tokens AND tells the 3D world to recolour (pc:finish).
  const finishBtns = root.querySelectorAll('[data-set-finish]');
  if (finishBtns.length) {
    const label = root.querySelector('#productFinishLabel');
    const applyFinish = (btn) => {
      const fin = btn.getAttribute('data-set-finish') || '';
      document.body.dataset.finish = fin;
      finishBtns.forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      if (label) label.textContent = btn.textContent.trim();
      window.dispatchEvent(new CustomEvent('pc:finish', { detail: { finish: fin } }));
      trackEvent('colorway_changed', { finish: fin || 'cyan' });
    };
    finishBtns.forEach(btn => btn.addEventListener('click', () => applyFinish(btn)));
  }

  // 7. Gym 3D controls -> pc:gym (consumed by assets/js/worlds/gym.js)
  const gymRail = root.querySelector('[data-gym-plate], #gymPullBtn, #gymStripBtn, [data-gym-cam]');
  if (gymRail) {
    const send = detail => window.dispatchEvent(new CustomEvent('pc:gym', { detail }));

    root.querySelectorAll('[data-gym-plate]').forEach(btn => {
      btn.addEventListener('click', () => {
        const kg = Number(btn.getAttribute('data-gym-plate')) || 0;
        const hex = Number(btn.getAttribute('data-gym-hex')) || 0x888888;
        send({ type: 'plate', kg, hex });
      });
    });

    const pullBtn = root.querySelector('#gymPullBtn');
    if (pullBtn) pullBtn.addEventListener('click', () => send({ type: 'pull' }));

    const stripBtn = root.querySelector('#gymStripBtn');
    if (stripBtn) stripBtn.addEventListener('click', () => send({ type: 'strip' }));

    root.querySelectorAll('[data-gym-cam]').forEach(btn => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-gym-cam');
        root.querySelectorAll('[data-gym-cam]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
        send({ type: 'cam', mode });
      });
    });
  }

  // 8. Portfolio XSS-safe DOM terminal
  const termForm = root.querySelector('#portfolioTermForm');
  if (termForm) {
    const DB = {
      help: 'Commands: whoami | projects | ctf | hardware | clear',
      whoami: 'R. Dinesh ("Prodigy") — B.E. Cyber Security, Salem, Tamil Nadu.',
      projects: 'luna-companion-3b/  grassy-room-os/  stego-hunter-v3/  gemma4-sec-eval/',
      ctf: 'TryHackMe Gold League · INCURSION 2026 CTF · AURA CTF Author',
      hardware: 'MSI Thin A15 (RTX 3050 4GB) + Lenovo E41-25 (Ubuntu) + ESP8266'
    };
    const runCmd = raw => {
      const cmd = raw.trim().toLowerCase();
      const out = root.querySelector('#portfolioTermOut');
      if (!cmd || !out) return;
      if (cmd === 'clear') { out.textContent = ''; return; }
      const row = document.createElement('div');
      row.className = 'term-line';
      row.textContent = 'prodigy@lab:~$ ' + raw.trim();
      const res = document.createElement('div');
      res.className = 'term-line' + (DB[cmd] ? '' : ' term-err');
      res.textContent = DB[cmd] || ('bash: ' + cmd + ': command not found. Try "help".');
      out.append(row, res);
      out.scrollTop = out.scrollHeight;
    };
    termForm.addEventListener('submit', e => {
      e.preventDefault();
      const inp = termForm.querySelector('#portfolioTermIn');
      if (inp) { runCmd(inp.value); inp.value = ''; }
    });
    root.querySelectorAll('[data-term-cmd]').forEach(b => {
      b.addEventListener('click', () => runCmd(b.getAttribute('data-term-cmd')));
    });
  }

  // 9. Clinic "breathe" pause: dialog semantics, Escape, backdrop, focus trap,
  //    and a guaranteed timer teardown (previously the interval leaked on Escape).
  const breatheOpen = root.querySelector('#clinicBreatheBtn');
  const breatheModal = root.querySelector('#clinicBreatheModal');
  if (breatheOpen && breatheModal) {
    const card = breatheModal.querySelector('.breathe-card');
    const closeBtn = breatheModal.querySelector('#clinicBreatheClose');
    const xBtn = breatheModal.querySelector('#clinicBreatheX');
    const cue = breatheModal.querySelector('#clinicBreatheCue');
    let timer = null;
    let lastFocus = null;

    const stop = () => {
      if (timer) { clearInterval(timer); timer = null; }
      breatheModal.hidden = true;
      unlockScroll();
      document.removeEventListener('keydown', onKey);
      if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
    };

    const onKey = e => {
      if (e.key === 'Escape') { e.preventDefault(); stop(); return; }
      if (e.key === 'Tab' && card) trapFocus(card, e);
    };

    const start = () => {
      lastFocus = document.activeElement;
      breatheModal.hidden = false;
      lockScroll();
      let sec = 0;
      if (cue) cue.textContent = 'Breathe in... 4s';
      if (timer) clearInterval(timer);
      timer = setInterval(() => {
        sec = (sec + 1) % 10;
        if (cue) cue.textContent = sec < 4
          ? 'Breathe in... ' + (4 - sec) + 's'
          : 'Breathe out... ' + (10 - sec) + 's';
      }, 1000);
      document.addEventListener('keydown', onKey);
      if (closeBtn) closeBtn.focus();
    };

    breatheOpen.addEventListener('click', start);
    if (closeBtn) closeBtn.addEventListener('click', stop);
    if (xBtn) xBtn.addEventListener('click', stop);
    // Clicking the dimmed backdrop (not the card) also dismisses.
    breatheModal.addEventListener('click', e => { if (e.target === breatheModal) stop(); });
  }

  // 10. Package CTA prefill -> selects the matching package on the contact form
  root.querySelectorAll('[data-prefill-pkg]').forEach(link => {
    link.addEventListener('click', () => {
      const sel = document.getElementById('ePkg');
      if (sel) sel.value = link.getAttribute('data-prefill-pkg');
    });
  });

  initReveal(root);
}

/* ------------------------------------------------------------------ *
 * Global boot (runs once; survives SPA route swaps)
 * ------------------------------------------------------------------ */

export function bootCore() {
  document.documentElement.classList.add('js-anim');
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  if (cfg.enable3D) {
    const { mode } = resolveInitialMode();
    applyMode(mode, false);
  } else {
    document.body.dataset.mode = 'fast';
  }

  // Always load the 3D engine when entering Cinematic mode (at boot or via toggle)
  if (cfg.enable3D && document.body.dataset.world !== 'portfolio') {
    const ensure3DBooted = () => {
      if (document.body.dataset.mode === 'cinematic') {
        import('./engine/renderer.js').then(m => m.init3DEngine()).catch(() => applyMode('fast', false));
      }
    };
    window.addEventListener('pc:modechange', e => {
      if (e.detail && e.detail.mode === 'cinematic') ensure3DBooted();
    });
    if ('requestIdleCallback' in window) requestIdleCallback(ensure3DBooted, { timeout: 1200 });
    else setTimeout(ensure3DBooted, 250);
  }

  updatePersistentWa(document.body.dataset.world || 'hub');
  bindPageInteractions(document);

  // Mode toggle buttons
  if (cfg.enable3D) {
    document.querySelectorAll('[data-mode-toggle]').forEach(btn => {
      btn.addEventListener('click', () => {
        const next = document.body.dataset.mode === 'cinematic' ? 'fast' : 'cinematic';
        applyMode(next, true);
        trackEvent('mode_switched', { mode: next });
      });
    });
  }

  // Sound toggle buttons
  if (cfg.enableAudio) {
    document.querySelectorAll('[data-sound-toggle]').forEach(btn => {
      btn.addEventListener('click', () => {
        const next = !isAudioPlaying();
        if (next) startAudio(document.body.dataset.world || 'hub');
        else stopAudio();
        document.querySelectorAll('[data-sound-toggle]').forEach(b => {
          b.setAttribute('aria-pressed', String(next));
          b.textContent = next ? 'Sound: On' : 'Sound: Off';
        });
      });
    });
  }

  initMobileMenu();
  initWaFloatVisibility();
  initTopbarState();
}

/* ------------------------------------------------------------------ *
 * Mobile navigation sheet
 * ------------------------------------------------------------------ */

function initMobileMenu() {
  const menuBtn = document.getElementById('menuToggleBtn');
  const menuPop = document.getElementById('mobileMenu');
  const backdrop = document.getElementById('menuBackdrop');
  if (!menuBtn || !menuPop || menuBtn.dataset.bound === '1') return;
  menuBtn.dataset.bound = '1';

  let lastFocus = null;
  let isOpen = false;

  const open = () => {
    if (isOpen) return;
    isOpen = true;
    lastFocus = document.activeElement;
    if (backdrop) { backdrop.hidden = false; }
    // Double rAF so the transition actually runs after `hidden` is removed.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        menuPop.classList.add('open');
        if (backdrop) backdrop.classList.add('open');
      });
    });
    menuBtn.setAttribute('aria-expanded', 'true');
    menuBtn.setAttribute('aria-label', 'Close menu');
    lockScroll();
    const first = menuPop.querySelector('a, button');
    if (first) first.focus();
  };

  const close = (restoreFocus = true) => {
    if (!isOpen) return;
    isOpen = false;
    menuPop.classList.remove('open');
    if (backdrop) backdrop.classList.remove('open');
    menuBtn.setAttribute('aria-expanded', 'false');
    menuBtn.setAttribute('aria-label', 'Open menu');
    unlockScroll();
    if (backdrop) {
      const done = () => { if (!isOpen) backdrop.hidden = true; };
      backdrop.addEventListener('transitionend', done, { once: true });
      setTimeout(done, 320);
    }
    if (restoreFocus && lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  };

  menuBtn.addEventListener('click', () => (isOpen ? close() : open()));

  if (backdrop) backdrop.addEventListener('click', () => close());

  // Links close the sheet; mode/sound toggles stay open so the change is visible.
  menuPop.querySelectorAll('a').forEach(el => {
    el.addEventListener('click', () => close(false));
  });

  document.addEventListener('keydown', e => {
    if (!isOpen) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key === 'Tab') trapFocus(menuPop, e);
  });

  // Leaving mobile widths with the sheet open would trap the page behind it.
  window.addEventListener('resize', () => {
    if (isOpen && window.innerWidth > 860) close(false);
  });
}

/* ------------------------------------------------------------------ *
 * Floating WhatsApp button: hide while the contact panel is on screen
 * ------------------------------------------------------------------ */

function initWaFloatVisibility() {
  const btn = document.getElementById('persistentWaBtn');
  const contact = document.getElementById('contact');
  if (!btn || !contact || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      btn.classList.toggle('is-hidden', entry.isIntersecting);
    });
  }, { threshold: 0.25 });
  io.observe(contact);
}

/* ------------------------------------------------------------------ *
 * Topbar shadow once the page is scrolled
 * ------------------------------------------------------------------ */

function initTopbarState() {
  const bar = document.getElementById('siteTopbar');
  if (!bar) return;
  let ticking = false;
  const update = () => {
    bar.classList.toggle('is-stuck', window.scrollY > 8);
    ticking = false;
  };
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  }, { passive: true });
  update();
}
