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
let pageCleanups = [];

export function cleanupPageInteractions() {
  while (pageCleanups.length) { const fn = pageCleanups.pop(); try { fn(); } catch {} }
}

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

export function bindPageInteractions(root = document) {
  // 1. Founder photo auto-swap (only runs if <img> was rendered at build time)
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
      const item = btn.parentElement;
      const open = item.classList.toggle('open');
      btn.setAttribute('aria-expanded', String(open));
    });
  });

  // 3. Real Agency Enquiry Form
  const form = root.querySelector('#agencyEnquiryForm');
  if (form) {
    form.addEventListener('submit', e => {
      e.preventDefault();
      const name = (form.querySelector('#eName')?.value || '').trim() || 'Business Owner';
      const biz = form.querySelector('#eBiz')?.value || 'Business';
      const pkg = form.querySelector('#ePkg')?.value || 'Get a quote';
      const msg = (form.querySelector('#eMsg')?.value || '').trim();
      const text = "Hi Prodigy's Creation, I'm " + name + " (" + biz + "). Package: " + pkg +
        " (viewed: " + lastViewedDemo + ")." + (msg ? " Details: " + msg : "");
      trackEvent('form_submitted', { channel: 'whatsapp', biz, pkg });
      window.open(buildWaUrl(text), '_blank', 'noopener');
    });
    const emailBtn = form.querySelector('#eEmailBtn');
    if (emailBtn) {
      emailBtn.addEventListener('click', () => {
        if (!cfg.email) return;
        const name = (form.querySelector('#eName')?.value || '').trim() || 'Business Owner';
        const biz = form.querySelector('#eBiz')?.value || 'Business';
        const pkg = form.querySelector('#ePkg')?.value || 'Get a quote';
        const msg = (form.querySelector('#eMsg')?.value || '').trim();
        const sub = encodeURIComponent('Website Enquiry — ' + biz);
        const body = encodeURIComponent('Name: ' + name + '\nBusiness: ' + biz + '\nPackage: ' + pkg + '\nViewed: ' + lastViewedDemo + '\nDetails: ' + (msg || 'N/A'));
        trackEvent('form_submitted', { channel: 'email', biz, pkg });
        window.location.href = 'mailto:' + cfg.email + '?subject=' + sub + '&body=' + body;
      });
    }
  }

  // 4. Clinic Preview-Only Form (Never messages real WhatsApp)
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

  // 5. Gym Preview-Only Form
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

  // 6. Product Colorway Switcher (recolors whole page live)
  root.querySelectorAll('[data-set-finish]').forEach(btn => {
    btn.addEventListener('click', () => {
      const fin = btn.getAttribute('data-set-finish');
      document.body.dataset.finish = fin;
      window.dispatchEvent(new CustomEvent('pc:finish', { detail: { finish: fin } }));
      root.querySelectorAll('[data-set-finish]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      const lbl = root.querySelector('#productFinishLabel');
      if (lbl) lbl.textContent = btn.textContent;
    });
  });

  // 7. Portfolio XSS-Safe DOM Terminal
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

  // 9. Clinic calm "Breathe" modal (focus trap, Escape close, timer cleared on close & route change)
  const breatheOpen = root.querySelector('#clinicBreatheBtn');
  const breatheModal = root.querySelector('#clinicBreatheModal');
  const breatheClose = root.querySelector('#clinicBreatheClose');
  const breatheCue = root.querySelector('#clinicBreatheCue');
  if (breatheOpen && breatheModal && breatheClose && breatheCue) {
    let bTimer = null;
    const onModalKey = e => {
      if (breatheModal.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); stopBreathe(); }
      else if (e.key === 'Tab') { e.preventDefault(); breatheClose.focus(); }
    };
    const stopBreathe = () => {
      clearInterval(bTimer); bTimer = null;
      breatheModal.hidden = true;
      window.removeEventListener('keydown', onModalKey);
      breatheOpen.focus();
    };
    breatheOpen.addEventListener('click', () => {
      breatheModal.hidden = false;
      breatheClose.focus();
      window.addEventListener('keydown', onModalKey);
      let sec = 0;
      breatheCue.textContent = 'Breathe in... 4s';
      clearInterval(bTimer);
      bTimer = setInterval(() => {
        sec = (sec + 1) % 10;
        breatheCue.textContent = sec < 4 ? 'Breathe in... ' + (4 - sec) + 's' : 'Breathe out... ' + (10 - sec) + 's';
      }, 1000);
    });
    breatheClose.addEventListener('click', stopBreathe);
    pageCleanups.push(() => { clearInterval(bTimer); window.removeEventListener('keydown', onModalKey); });
  }

  // 10. Gym 3D Barbell & Camera-Director Controls (degrade cleanly in Fast mode)
  root.querySelectorAll('[data-gym-plate]').forEach(btn => {
    btn.addEventListener('click', () => {
      const kg = Number(btn.getAttribute('data-gym-plate'));
      const hex = Number(btn.getAttribute('data-gym-hex'));
      window.dispatchEvent(new CustomEvent('pc:gym', { detail: { type: 'plate', kg, hex } }));
    });
  });
  const gymStripBtn = root.querySelector('#gymStripBtn');
  if (gymStripBtn) gymStripBtn.addEventListener('click', () => window.dispatchEvent(new CustomEvent('pc:gym', { detail: { type: 'strip' } })));
  const gymPullBtn = root.querySelector('#gymPullBtn');
  if (gymPullBtn) gymPullBtn.addEventListener('click', () => window.dispatchEvent(new CustomEvent('pc:gym', { detail: { type: 'pull' } })));
  root.querySelectorAll('[data-gym-cam]').forEach(btn => {
    btn.addEventListener('click', () => {
      root.querySelectorAll('[data-gym-cam]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      window.dispatchEvent(new CustomEvent('pc:gym', { detail: { type: 'cam', mode: btn.getAttribute('data-gym-cam') } }));
    });
  });

  // 8. Package CTA prefill
  root.querySelectorAll('[data-prefill-pkg]').forEach(link => {
    link.addEventListener('click', () => {
      const sel = document.getElementById('ePkg');
      if (sel) sel.value = link.getAttribute('data-prefill-pkg');
    });
  });
}

// Global boot (runs once; persists across SPA route swaps)
export function bootCore() {
  if (cfg.enable3D) {
    const { mode } = resolveInitialMode();
    applyMode(mode, false);
  } else {
    document.body.dataset.mode = 'fast';
  }

  // Fix #1: Always load 3D engine when entering Cinematic mode (at boot OR via toggle from Fast)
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

  // Mode toggle buttons (only active when enable3D is true in Phase 2+)
  if (cfg.enable3D) {
    document.querySelectorAll('[data-mode-toggle]').forEach(btn => {
      btn.addEventListener('click', () => {
        const next = document.body.dataset.mode === 'cinematic' ? 'fast' : 'cinematic';
        applyMode(next, true);
        trackEvent('mode_switched', { mode: next });
      });
    });
  }

  // Sound toggle buttons (only active when enableAudio is true in Phase 6+)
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

  // Mobile Menu
  const menuBtn = document.getElementById('menuToggleBtn');
  const menuPop = document.getElementById('mobileMenu');
  if (menuBtn && menuPop) {
    menuBtn.addEventListener('click', () => {
      const open = menuPop.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', String(open));
    });
    menuPop.querySelectorAll('a, button').forEach(el => {
      el.addEventListener('click', () => {
        menuPop.classList.remove('open');
        menuBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  window.addEventListener('pc:routechange', e => {
    if (cfg.enableAudio && isAudioPlaying()) startAudio(e.detail.world || 'hub');
  });

  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menuPop && menuPop.classList.contains('open')) {
      menuPop.classList.remove('open');
      if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
    }
  });
}
