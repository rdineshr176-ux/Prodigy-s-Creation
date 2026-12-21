import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { SITE_CONFIG } from '../config.js';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');

function isTodo(val) {
  return typeof val === 'string' && val.includes('TODO_');
}

function hasRealValue(val) {
  return typeof val === 'string' && val.trim().length > 0 && !isTodo(val);
}

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function resolveDomain() {
  if (hasRealValue(SITE_CONFIG.required.domain)) {
    return SITE_CONFIG.required.domain.replace(/\/$/, '');
  }
  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercelProd && vercelProd.trim()) {
    return vercelProd.startsWith('http') ? vercelProd.replace(/\/$/, '') : `https://${vercelProd.replace(/\/$/, '')}`;
  }
  return '';
}

const IS_PROD = process.env.VERCEL_ENV === 'production';
const RESOLVED_DOMAIN = resolveDomain();
const FORCE_3D = process.env.PC_FORCE_3D === '1';

function waUrl(text) {
  return `https://wa.me/${SITE_CONFIG.required.whatsappNumber}?text=${encodeURIComponent(text)}`;
}

/* ------------------------------------------------------------------ *
 * Inline icon set — no icon font, no extra request.
 * ------------------------------------------------------------------ */
const ICONS = {
  arrow: '<path d="M5 12h13"/><path d="M13 6l6 6-6 6"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.8 2.3z"/>',
  whatsapp: '<path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.5L3 21l2-5.3A8.5 8.5 0 1 1 21 11.5z"/><path d="M8.6 8.4c.2-.5.5-.5.8-.5h.6c.2 0 .4 0 .6.5l.8 1.9c.1.2.1.4 0 .6l-.6.8c-.1.2-.2.4 0 .6.5.9 1.3 1.7 2.3 2.2.2.1.4.1.6-.1l.8-.9c.2-.2.4-.2.6-.1l1.9.9c.2.1.4.2.4.4 0 .6-.2 1.4-.7 1.8-.6.5-1.4.8-2.2.6-1.1-.2-2.4-.8-3.7-2.1-1.3-1.3-2-2.6-2.2-3.7-.2-.8.1-1.6.6-2.2.3-.4.9-.6 1.4-.7z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  layers: '<path d="m12 2 9 5-9 5-9-5 9-5z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 11h18"/>',
  sparkle: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/>',
  shield: '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z"/>',
  cpu: '<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5.5 5.5 3 3M18.5 5.5 21 3M5.5 18.5 3 21M18.5 18.5 21 21"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  close: '<path d="M18 6 6 18M6 6l12 12"/>'
};

function icon(name, cls = '') {
  const body = ICONS[name] || '';
  return `<svg class="icon${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${body}</svg>`;
}

function copyDir(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

function hashFileToHashedDir(relSrcPath) {
  const full = path.join(ROOT, relSrcPath);
  const buf = fs.readFileSync(full);
  const hash = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 8);
  const ext = path.extname(relSrcPath);
  const base = path.basename(relSrcPath, ext);
  const outName = `${base}.${hash}${ext}`;
  const outDir = path.join(DIST, 'assets', 'hashed');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, outName), buf);
  return `/assets/hashed/${outName}`;
}

function buildAnalyticsTag() {
  const a = SITE_CONFIG.optional.analytics || {};
  if (!a.provider || a.provider === 'none' || !hasRealValue(a.host) || !hasRealValue(a.siteId)) return '';
  const host = a.host.replace(/\/$/, '');
  if (a.provider === 'plausible') {
    return `<script defer data-domain="${esc(a.siteId)}" src="${esc(host)}/js/script.js"></script>
`;
  }
  if (a.provider === 'umami') {
    return `<script defer data-website-id="${esc(a.siteId)}" src="${esc(host)}/script.js"></script>
`;
  }
  return '';
}

function buildJsonLd() {
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'ProfessionalService',
    name: SITE_CONFIG.brandName,
    description: 'Fast, mobile-first websites for clinics, gyms and local brands in Salem, with optional interactive 3D worlds.',
    telephone: SITE_CONFIG.required.phoneTel,
    address: {
      '@type': 'PostalAddress',
      addressLocality: SITE_CONFIG.location.city,
      addressRegion: SITE_CONFIG.location.region,
      addressCountry: SITE_CONFIG.location.country
    },
    areaServed: SITE_CONFIG.location.areaServed
  };
  if (RESOLVED_DOMAIN) ld.url = RESOLVED_DOMAIN;
  if (hasRealValue(SITE_CONFIG.optional.email)) ld.email = SITE_CONFIG.optional.email;
  return JSON.stringify(ld, null, 2);
}

/* ------------------------------------------------------------------ *
 * Hub (home) sections
 * ------------------------------------------------------------------ */

function renderPackagesHtml() {
  return SITE_CONFIG.packages.map(pkg => {
    const priceBlock = hasRealValue(pkg.price)
      ? `<div class="price-val">${esc(pkg.price)}</div>`
      : `<div class="price-val">Get a quote</div>`;
    const timeBlock = hasRealValue(pkg.timeline)
      ? `<div class="price-time">Delivery: ${esc(pkg.timeline)}</div>`
      : '';
    const feats = pkg.features.map(f => `<li>${esc(f)}</li>`).join('');
    const badge = pkg.featured
      ? `<span class="price-badge">${esc(pkg.tier)}</span>`
      : '';
    const tierLabel = pkg.featured
      ? `<span class="sr-only">${esc(pkg.tier)}</span>`
      : `<div class="price-tier">${esc(pkg.tier)}</div>`;
    return `
      <article class="price-card${pkg.featured ? ' featured' : ''}">
        ${badge}
        ${tierLabel}
        <h3>${esc(pkg.name)}</h3>
        ${priceBlock}
        ${timeBlock}
        <ul class="check-list">${feats}</ul>
        <a class="btn ${pkg.featured ? 'btn-primary' : 'btn-outline'}" href="/#contact" data-spa data-prefill-pkg="${esc(pkg.name)}">Get a quote ${icon('arrow')}</a>
      </article>`;
  }).join('\n');
}

function renderProofSection() {
  const list = SITE_CONFIG.optional.proof?.testimonials || [];
  if (list.length === 0) return '';
  const items = list.map(t => `
    <blockquote class="panel">
      <p>"${esc(t.quote)}"</p>
      <footer style="margin-top:14px;color:var(--muted);font-size:0.86rem;">— ${esc(t.author)}, ${esc(t.business)}</footer>
    </blockquote>`).join('\n');
  return `
    <section class="section" id="proof">
      <div class="container">
        <div class="kicker">Client proof</div>
        <h2 class="sec-h2">What local owners <em>say.</em></h2>
        <div class="grid-3">${items}</div>
      </div>
    </section>`;
}

function renderHubMain() {
  const opt = SITE_CONFIG.optional;
  const hasEmail = hasRealValue(opt.email);
  const hasHours = hasRealValue(opt.hours);
  const hasPayment = hasRealValue(opt.paymentTerms);
  const showPilot = Boolean(
    opt.pilotOffer?.enabled &&
    hasRealValue(opt.pilotOffer.headline) &&
    hasRealValue(opt.pilotOffer.details)
  );
  const hasFounderPhoto = fs.existsSync(path.join(ROOT, 'assets/img/founder.webp'));

  const founderImgHtml = hasFounderPhoto
    ? `<img id="founderPhoto" src="/assets/img/founder.webp" alt="R. Dinesh, Founder of Prodigy's Creation" width="76" height="76" loading="lazy" />`
    : '';

  const pilotCardHtml = showPilot ? `
        <div class="panel pilot-card">
          <div class="kicker">Pilot offer</div>
          <h3 style="font-size:1.4rem;">${esc(opt.pilotOffer.headline)}</h3>
          <p class="lead" style="font-size:0.94rem;">${esc(opt.pilotOffer.details)}</p>
          <div class="btn-row"><a class="btn btn-primary" href="#contact" data-prefill-pkg="Pilot Offer">Ask about the pilot ${icon('arrow')}</a></div>
        </div>` : '';

  const paymentLineHtml = hasPayment ? `<p class="lead">${esc(opt.paymentTerms)}</p>` : '';
  const emailRowHtml = hasEmail
    ? `<div class="contact-row"><strong>Email</strong><a href="mailto:${esc(opt.email)}">${esc(opt.email)}</a></div>`
    : '';
  const hoursRowHtml = hasHours
    ? `<div class="contact-row"><strong>Hours</strong><span>${esc(opt.hours)}</span></div>`
    : '';
  const emailBtnHtml = hasEmail
    ? `<button class="btn btn-outline" type="button" id="eEmailBtn">Send via Email</button>`
    : '';

  return `
  <section class="section hero" id="top">
    <div class="container">
      <div class="hero-grid">
        <div class="hero-main">
          <div class="avail-pill"><span class="dot" aria-hidden="true"></span>Accepting new projects<span class="avail-loc"> · Salem, Tamil Nadu</span></div>
          <h1 class="hero-h1">
            <span class="line">Websites people</span>
            <span class="line accent-line"><em>remember.</em></span>
            <span class="line">Enquiries you can count.</span>
          </h1>
          <p class="lead">Fast, mobile-first websites for clinics, gyms and local brands in Salem, with optional interactive 3D worlds that make you impossible to forget.</p>
          <div class="btn-row">
            <a class="btn btn-primary" href="#demos">Walk through the demos ${icon('arrow')}</a>
            <a class="btn btn-outline" href="${waUrl("Hi Prodigy's Creation, I'd like a quote for a website.")}" target="_blank" rel="noopener">${icon('whatsapp')} Get a quote</a>
          </div>
          <div class="hero-stats">
            <div class="hero-stat"><strong>3</strong><span>Concept demos</span></div>
            <div class="hero-stat"><strong>4G</strong><span>Fast on 4G</span></div>
            <div class="hero-stat"><strong>1:1</strong><span>Direct with me</span></div>
          </div>
        </div>

        <aside class="hero-aside" aria-label="Why work with us">
          <div class="panel">
            <div class="kicker">Why it works</div>
            <ul class="check-list" style="margin-top:6px;">
              <li>Core content loads first. 3D is optional and never blocks reading.</li>
              <li>Clear WhatsApp, phone and form paths on every screen.</li>
              <li>No middlemen — hand-coded sites you own outright.</li>
            </ul>
          </div>
          <div class="panel" style="display:flex;flex-direction:column;gap:10px;">
            <div class="kicker" style="margin-bottom:2px;">Direct line</div>
            <a href="tel:${esc(SITE_CONFIG.required.phoneTel)}" style="display:inline-flex;align-items:center;gap:10px;color:var(--ink);text-decoration:none;font-weight:600;min-height:44px;">
              ${icon('phone')} ${esc(SITE_CONFIG.required.phoneDisplay)}
            </a>
            <a href="${waUrl("Hi Prodigy's Creation, I'd like a quote for a website.")}" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:10px;color:var(--ink);text-decoration:none;font-weight:600;min-height:44px;">
              ${icon('whatsapp')} WhatsApp the studio
            </a>
          </div>
        </aside>
      </div>
    </div>
  </section>

  <section class="section" id="demos">
    <div class="container">
      <div class="kicker">Concept demos</div>
      <h2 class="sec-h2">Three doors. <em>Walk into the demos.</em></h2>
      <p class="lead">Every demo below is a fictional concept built to show what we can craft for your business. Demo forms run in preview mode only.</p>
      <div class="grid-3">
        <a class="door-card" href="/demos/clinic/" data-spa style="--door-color:#C9B082;--door-glow:rgba(201,176,130,0.12);">
          <div>
            <div class="door-idx">DOOR 01 · CLINICS</div>
            <h3>Nila Care</h3>
            <p>Calm, trusted and bookable. A clinic experience patients understand on the first visit.</p>
          </div>
          <span class="door-cta">Open Clinic Demo ${icon('arrow', 'icon-sm')}</span>
        </a>
        <a class="door-card" href="/demos/gym/" data-spa style="--door-color:#E06338;--door-glow:rgba(224,99,56,0.12);">
          <div>
            <div class="door-idx">DOOR 02 · GYMS</div>
            <h3>Vajra Iron</h3>
            <p>Loud, proud and trial-ready. Built to turn local searches into booked floor trials.</p>
          </div>
          <span class="door-cta">Open Gym Demo ${icon('arrow', 'icon-sm')}</span>
        </a>
        <a class="door-card" href="/demos/product/" data-spa style="--door-color:#38BDF8;--door-glow:rgba(56,189,248,0.12);">
          <div>
            <div class="door-idx">DOOR 03 · BRANDS</div>
            <h3>Aether X1</h3>
            <p>Launch like a category leader, with a live colorway switcher and 3D exploded view.</p>
          </div>
          <span class="door-cta">Open Product Demo ${icon('arrow', 'icon-sm')}</span>
        </a>
      </div>
    </div>
  </section>

  <section class="section" id="outcomes">
    <div class="container">
      <div class="kicker">What we do</div>
      <h2 class="sec-h2">Focused on outcomes, <em>not filler.</em></h2>
      <div class="grid-3">
        <div class="panel outcome-card">
          <span class="outcome-icon">${icon('target')}</span>
          <h3>More enquiries &amp; bookings</h3>
          <p>Clear service pages and one-tap WhatsApp or phone actions placed exactly where mobile visitors decide.</p>
        </div>
        <div class="panel outcome-card">
          <span class="outcome-icon">${icon('bolt')}</span>
          <h3>Easier to find locally</h3>
          <p>Pre-rendered HTML, clean headings and local SEO best practices, so search engines read your site properly.</p>
        </div>
        <div class="panel outcome-card">
          <span class="outcome-icon">${icon('layers')}</span>
          <h3>Memorable presentation</h3>
          <p>Distinct typography and optional interactive 3D showcases that set you apart from generic templates.</p>
        </div>
      </div>
    </div>
  </section>

  <section class="section" id="process">
    <div class="container">
      <div class="kicker">How it works</div>
      <h2 class="sec-h2">Three clear steps <em>from brief to launch.</em></h2>
      <div class="process-grid">
        <div class="process-step">
          <span class="step-num">STEP 01</span>
          <h3>Short brief</h3>
          <p>We agree on your goals, services, photos and the exact action you want visitors to take.</p>
        </div>
        <div class="process-step">
          <span class="step-num">STEP 02</span>
          <h3>Live phone preview</h3>
          <p>You test a working preview link on your own phone and request any copy or layout changes.</p>
        </div>
        <div class="process-step">
          <span class="step-num">STEP 03</span>
          <h3>Launch &amp; handover</h3>
          <p>We connect your domain, test every form and link, and hand over full ownership of your site.</p>
        </div>
      </div>
    </div>
  </section>

  <section class="section" id="pricing">
    <div class="container">
      <div class="kicker">Packages</div>
      <h2 class="sec-h2">Pick the scope that <em>fits your stage.</em></h2>
      ${paymentLineHtml}
      <div class="grid-3" style="margin-top:clamp(28px,4vw,44px);">${renderPackagesHtml()}</div>
    </div>
  </section>

  <section class="section" id="about">
    <div class="container">
      <div class="${showPilot ? 'grid-2' : ''}">
        <div class="panel">
          <div class="kicker">About the founder</div>
          <div class="founder-wrap">
            <div class="founder-avatar" aria-hidden="true">
              <span id="founderMonogram">RD</span>
              ${founderImgHtml}
            </div>
            <div>
              <h2 style="font-size:1.4rem;letter-spacing:-0.02em;">${esc(SITE_CONFIG.founderName)}</h2>
              <p style="font-size:0.86rem;color:var(--muted);">Founder, ${esc(SITE_CONFIG.brandName)} · ${esc(SITE_CONFIG.location.city)}, ${esc(SITE_CONFIG.location.region)}</p>
            </div>
          </div>
          <p class="lead" style="font-size:0.94rem;margin-top:0;">One-person web design studio in Salem. You speak directly with the person designing and coding your website — no agency layers, and clean hand-coded sites you own outright.</p>
          <p style="margin-top:16px;font-size:0.88rem;color:var(--muted);">Technical background: <a href="/portfolio/" style="color:var(--accent);text-decoration:none;border-bottom:1px solid var(--accent-line);">View R. Dinesh's engineering portfolio ${icon('arrow', 'icon-sm')}</a></p>
        </div>
        ${pilotCardHtml}
      </div>
    </div>
  </section>

  ${renderProofSection()}

  <section class="section" id="faq">
    <div class="container">
      <div class="kicker">FAQ</div>
      <h2 class="sec-h2">Common questions.</h2>
      <div class="faq-list">
        <div class="faq-item open">
          <button class="faq-q" type="button" aria-expanded="true"><span>Will my website work smoothly on budget Android phones?</span><span class="faq-sign" aria-hidden="true"></span></button>
          <div class="faq-a"><div><p>Yes. Every site ships with Fast mode by default on low-memory or slow connections, so your text, photos and booking buttons load immediately without waiting for 3D.</p></div></div>
        </div>
        <div class="faq-item">
          <button class="faq-q" type="button" aria-expanded="false"><span>Are the clinic, gym and product pages real clients?</span><span class="faq-sign" aria-hidden="true"></span></button>
          <div class="faq-a"><div><p>No — they are fictional concept demos by Prodigy's Creation so you can experience our design and interaction quality firsthand.</p></div></div>
        </div>
        <div class="faq-item">
          <button class="faq-q" type="button" aria-expanded="false"><span>How do customer enquiries reach me?</span><span class="faq-sign" aria-hidden="true"></span></button>
          <div class="faq-a"><div><p>Forms and buttons route straight to your business WhatsApp number, email inbox or phone — whatever your team responds to fastest.</p></div></div>
        </div>
        <div class="faq-item">
          <button class="faq-q" type="button" aria-expanded="false"><span>Can I see the site on my phone before paying?</span><span class="faq-sign" aria-hidden="true"></span></button>
          <div class="faq-a"><div><p>Yes. Step two of our process is a live preview link you open on your own phone, so you approve the real mobile experience before launch.</p></div></div>
        </div>
      </div>
    </div>
  </section>

  <section class="section" id="contact">
    <div class="container">
      <div class="grid-2">
        <div class="panel">
          <div class="kicker">Enquire</div>
          <h2 class="sec-h2" style="font-size:clamp(1.6rem,3.4vw,2.1rem);">Get a quote.</h2>
          <p class="lead" style="font-size:0.92rem;margin-bottom:20px;">Share a few details and we will reply with a clear plan and timeline.</p>
          <form id="agencyEnquiryForm" novalidate>
            <div class="field-row">
              <div class="field"><label for="eName">Your name</label><input id="eName" name="name" type="text" required autocomplete="name" placeholder="e.g. Karthik S." /></div>
              <div class="field"><label for="eBiz">Business type</label>
                <select id="eBiz" name="business">
                  <option>Clinic / Healthcare</option>
                  <option>Gym / Fitness Studio</option>
                  <option>Local Shop / Service</option>
                  <option>D2C / Product Brand</option>
                  <option>Other</option>
                </select>
              </div>
            </div>
            <div class="field"><label for="ePkg">Package</label>
              <select id="ePkg" name="package">
                <option>Fast Landing Page</option>
                <option>Business &amp; Booking Site</option>
                <option>Interactive 3D Experience</option>
                ${showPilot ? '<option>Pilot Offer</option>' : ''}
                <option>Not sure yet</option>
              </select>
            </div>
            <div class="field"><label for="eMsg">Message <span style="font-weight:400;">(optional)</span></label><textarea id="eMsg" name="message" rows="3" placeholder="Tell us what you want your website to achieve."></textarea></div>
            <div class="btn-row" style="margin-top:18px;">
              <button class="btn btn-primary" type="submit">${icon('whatsapp')} Send on WhatsApp</button>
              ${emailBtnHtml}
            </div>
            <p class="form-note">${icon('info')} Opens WhatsApp with your message pre-filled. Nothing is sent until you press send there.</p>
          </form>
        </div>

        <div class="panel" style="display:flex;flex-direction:column;justify-content:space-between;gap:22px;">
          <div>
            <div class="kicker">Direct contact</div>
            <h3 style="font-size:1.4rem;margin-bottom:14px;">Reach us directly</h3>
            <div style="display:flex;flex-direction:column;gap:14px;">
              <div class="contact-row"><strong>Phone / WhatsApp</strong><a href="tel:${esc(SITE_CONFIG.required.phoneTel)}">${esc(SITE_CONFIG.required.phoneDisplay)}</a></div>
              ${emailRowHtml}
              <div class="contact-row"><strong>Service area</strong><span>${esc(SITE_CONFIG.location.city)}, ${esc(SITE_CONFIG.location.region)} &amp; remote across India</span></div>
              ${hoursRowHtml}
            </div>
            <div class="panel-meta">
              <div><strong>Replies within</strong><span>One working day</span></div>
              <div><strong>Preview link</strong><span>On your phone first</span></div>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:12px;">
            <a class="btn btn-outline" href="${waUrl("Hi Prodigy's Creation, I'd like to discuss a website.")}" target="_blank" rel="noopener">${icon('whatsapp')} Open WhatsApp chat</a>
            <a class="btn btn-ghost" href="tel:${esc(SITE_CONFIG.required.phoneTel)}">${icon('phone')} Call the studio</a>
          </div>
        </div>
      </div>
    </div>
  </section>`;
}

/* ------------------------------------------------------------------ *
 * Demo worlds
 * ------------------------------------------------------------------ */

function renderClinicMain() {
  return `
  <section class="section hero">
    <div class="container">
      <div class="demo-notice">${icon('info')} Concept demo by Prodigy's Creation · fictional clinic placeholder</div>
      <div class="kicker">Clinic demo · Nila Care</div>
      <h1 class="hero-h1">Clear appointments. <em>Calm, trusted care.</em></h1>
      <p class="lead">Designed in plain language so patients can check consultation services, see what to bring and request an appointment without confusion.</p>
      <div class="btn-row">
        <a class="btn btn-primary" href="#clinic-preview">Try booking preview ${icon('arrow')}</a>
        <button class="btn btn-outline" type="button" id="clinicBreatheBtn">Take a 10s breath</button>
        <a class="btn btn-ghost" href="/" data-spa>Back to Studio</a>
      </div>
      <div id="clinicBreatheModal" class="breathe-modal" role="dialog" aria-modal="true" aria-labelledby="clinicBreatheTitle" hidden>
        <div class="breathe-card">
          <button class="breathe-x" type="button" id="clinicBreatheX" aria-label="Close breathing exercise">${icon('close')}</button>
          <div class="breathe-ring" id="clinicBreatheCue" aria-live="polite">Breathe in... 4s</div>
          <h2 id="clinicBreatheTitle" style="font-size:1.15rem;letter-spacing:-0.01em;">A quiet pause</h2>
          <p style="color:var(--muted);font-size:0.9rem;max-width:290px;line-height:1.55;">A short, calm moment while you browse. Breathe with the ring.</p>
          <button class="btn btn-primary" type="button" id="clinicBreatheClose" style="margin-top:6px;">Return to Clinic Demo</button>
        </div>
      </div>
    </div>
  </section>

  <section class="section" id="clinic-preview">
    <div class="container">
      <div class="grid-2">
        <div class="panel">
          <div class="kicker">Preview-only form · no real message sent</div>
          <h2 class="sec-h2" style="font-size:clamp(1.5rem,3.2vw,1.85rem);">Request an appointment</h2>
          <p class="lead" style="font-size:0.9rem;margin-bottom:18px;">Test the patient booking flow below. On a real clinic site, this routes directly to your clinic reception.</p>
          <form id="clinicPreviewForm" novalidate>
            <div class="field"><label for="cName">Patient name (sample)</label><input id="cName" type="text" autocomplete="off" placeholder="e.g. Sample Patient" /></div>
            <div class="field"><label for="cDept">Department</label><select id="cDept"><option>General Medicine Checkup</option><option>Preventive Heart Checkup</option><option>Diabetes &amp; Metabolic Care</option></select></div>
            <div class="field"><label for="cSlot">Preferred slot</label><select id="cSlot"><option>Tomorrow · 10:00 AM</option><option>Tomorrow · 04:30 PM</option><option>Saturday · 11:00 AM</option></select></div>
            <button class="btn btn-primary btn-block" type="submit">Preview confirmation ${icon('arrow')}</button>
          </form>
          <div class="preview-result" id="clinicPreviewOut" role="status" aria-live="polite"></div>
        </div>
        <div class="panel" style="display:flex;flex-direction:column;justify-content:space-between;gap:20px;">
          <div>
            <div class="kicker">This could be your business</div>
            <h3 style="font-size:1.4rem;">Built for real clinics in Salem</h3>
            <p class="lead" style="font-size:0.92rem;">We replace placeholder copy with your verified doctor credentials, real clinic hours, Google Maps directions and compliant patient information.</p>
          </div>
          <div class="btn-row" style="margin-top:0;">
            <a class="btn btn-primary" href="${waUrl("Hi Prodigy's Creation, I saw your Nila Care clinic demo and want a website for my clinic.")}" target="_blank" rel="noopener">Enquire for your clinic ${icon('arrow')}</a>
          </div>
        </div>
      </div>
    </div>
  </section>`;
}

function renderGymMain() {
  return `
  <section class="section hero">
    <div class="container">
      <div class="demo-notice">${icon('info')} Concept demo by Prodigy's Creation · fictional gym placeholder</div>
      <div class="kicker">Gym demo · Vajra Iron</div>
      <h1 class="hero-h1">Loud, proud, <em>trial-ready.</em></h1>
      <p class="lead">Built to showcase your strength floor, highlight training tracks and turn local searches into booked trial visits.</p>
      <div class="btn-row">
        <a class="btn btn-primary" href="#gym-preview">Try trial pass preview ${icon('arrow')}</a>
        <a class="btn btn-ghost" href="/" data-spa>Back to Studio</a>
      </div>
    </div>
  </section>

  <section class="section" id="gym-interactive">
    <div class="container">
      <div class="grid-2">
        <div class="panel">
          <div class="kicker">Olympic barbell loader</div>
          <div class="kg-readout">
            <h2 class="sec-h2" style="font-size:clamp(1.4rem,3vw,1.6rem);">Live platform</h2>
            <strong><span id="gymKgVal">20</span> KG</strong>
          </div>
          <div class="only-cinematic">
            <div class="control-rail" role="group" aria-label="Load plates on the barbell">
              <button class="chip-btn" type="button" data-gym-plate="20" data-gym-hex="0xD12E2E" aria-label="Add 20 kilogram plates">+20 KG</button>
              <button class="chip-btn" type="button" data-gym-plate="15" data-gym-hex="0xE5B82A" aria-label="Add 15 kilogram plates">+15 KG</button>
              <button class="chip-btn" type="button" data-gym-plate="10" data-gym-hex="0x2E9E5B" aria-label="Add 10 kilogram plates">+10 KG</button>
              <button class="chip-btn" type="button" data-gym-plate="5" data-gym-hex="0xE06338" aria-label="Add 5 kilogram plates">+5 KG</button>
              <button class="chip-btn primary" type="button" id="gymPullBtn">Deadlift pull</button>
              <button class="chip-btn" type="button" id="gymStripBtn">Strip</button>
            </div>
            <p id="gymBarbellLog" style="margin-top:12px;font-size:0.86rem;color:var(--muted);">20 kg bare shaft — select plates to load.</p>
          </div>
          <div class="fast-note only-fast-note">${icon('info')} <span>You are viewing Fast mode. Switch to Cinematic mode from the menu on a capable device to load 3D plates and trigger the deadlift pull.</span></div>
        </div>

        <div class="panel">
          <div class="kicker">Camera director · 18 stations</div>
          <h2 class="sec-h2" style="font-size:clamp(1.4rem,3vw,1.6rem);">Floor angles</h2>
          <div class="only-cinematic">
            <div class="control-rail" role="group" aria-label="Choose a camera angle">
              <button class="chip-btn" type="button" data-gym-cam="auto" aria-pressed="true">Auto dolly</button>
              <button class="chip-btn" type="button" data-gym-cam="dumbbells" aria-pressed="false">Dumbbell bay</button>
              <button class="chip-btn" type="button" data-gym-cam="rack" aria-pressed="false">Power rack</button>
              <button class="chip-btn" type="button" data-gym-cam="cables" aria-pressed="false">Cable alley</button>
              <button class="chip-btn" type="button" data-gym-cam="heavy" aria-pressed="false">Heavy bag</button>
              <button class="chip-btn" type="button" data-gym-cam="flyover" aria-pressed="false">Drone flyover</button>
            </div>
          </div>
          <div class="fast-note only-fast-note">${icon('info')} <span>In Cinematic mode, jump to any of the 18 instanced strength stations or run the overhead drone flyover.</span></div>
        </div>
      </div>
    </div>
  </section>

  <section class="section" id="gym-preview">
    <div class="container">
      <div class="grid-2">
        <div class="panel">
          <div class="kicker">Preview-only form · no real message sent</div>
          <h2 class="sec-h2" style="font-size:clamp(1.5rem,3.2vw,1.85rem);">Book a free floor trial</h2>
          <form id="gymPreviewForm" style="margin-top:16px;" novalidate>
            <div class="field"><label for="gName">Member name (sample)</label><input id="gName" type="text" autocomplete="off" placeholder="e.g. Sample Athlete" /></div>
            <div class="field"><label for="gGoal">Training track</label><select id="gGoal"><option>Strength &amp; Powerlifting</option><option>Fat Loss &amp; Conditioning</option><option>General Fitness</option></select></div>
            <button class="btn btn-primary btn-block" type="submit">Preview trial pass ${icon('arrow')}</button>
          </form>
          <div class="preview-result" id="gymPreviewOut" role="status" aria-live="polite"></div>
        </div>
        <div class="panel" style="display:flex;flex-direction:column;justify-content:space-between;gap:20px;">
          <div>
            <div class="kicker">This could be your business</div>
            <h3 style="font-size:1.4rem;">Turn gym searches into walk-ins</h3>
            <p class="lead" style="font-size:0.92rem;">Showcase your real equipment, trainers, membership plans and location map with a fast mobile trial-pass funnel.</p>
          </div>
          <div class="btn-row" style="margin-top:0;">
            <a class="btn btn-primary" href="${waUrl("Hi Prodigy's Creation, I saw your Vajra Iron gym demo and want a website for my gym.")}" target="_blank" rel="noopener">Enquire for your gym ${icon('arrow')}</a>
          </div>
        </div>
      </div>
    </div>
  </section>`;
}

function renderProductMain() {
  return `
  <section class="section hero">
    <div class="container">
      <div class="demo-notice">${icon('info')} Concept demo by Prodigy's Creation · fictional product launch</div>
      <div class="kicker">Product launch demo · Aether X1</div>
      <h1 class="hero-h1">Launch like a <em>category leader.</em></h1>
      <p class="lead">Test the live colorway switcher below — it recolours the entire page, and the 3D model in Cinematic mode, in real time.</p>
      <div class="swatch-row" role="group" aria-label="Choose product colorway">
        <button class="swatch-btn" type="button" data-set-finish="" aria-pressed="true">Cyber Cyan</button>
        <button class="swatch-btn" type="button" data-set-finish="copper" aria-pressed="false">Solar Copper</button>
        <button class="swatch-btn" type="button" data-set-finish="titanium" aria-pressed="false">Raw Titanium</button>
        <span class="swatch-active">Active: <strong id="productFinishLabel" style="color:var(--ink);">Cyber Cyan</strong></span>
      </div>
      <div class="btn-row">
        <a class="btn btn-primary" href="${waUrl("Hi Prodigy's Creation, I saw your Aether X1 product launch demo and want a launch page for my brand.")}" target="_blank" rel="noopener">This could be your product ${icon('arrow')}</a>
        <a class="btn btn-ghost" href="/" data-spa>Back to Studio</a>
      </div>
    </div>
  </section>

  <section class="section" id="product-layers">
    <div class="container">
      <div class="kicker">Exploded architecture · scroll to separate</div>
      <h2 class="sec-h2">Three precision layers.</h2>
      <div class="grid-3">
        <div class="panel"><div class="kicker">Layer 01</div><h3>Titanium dome</h3><p class="lead" style="font-size:0.9rem;">Anodized shell that recolours live with the colorway switcher above.</p></div>
        <div class="panel"><div class="kicker">Layer 02</div><h3>Neural audio core</h3><p class="lead" style="font-size:0.9rem;">Central processing ring with live emissive accent lighting.</p></div>
        <div class="panel"><div class="kicker">Layer 03</div><h3>Solid-state cell</h3><p class="lead" style="font-size:0.9rem;">Separates cleanly as you scroll down the page.</p></div>
      </div>
    </div>
  </section>`;
}

function renderPortfolioMain() {
  const emailLink = hasRealValue(SITE_CONFIG.optional.email)
    ? `<a class="btn btn-outline" href="mailto:${esc(SITE_CONFIG.optional.email)}">${icon('mail')} Email R. Dinesh</a>`
    : '';
  return `
  <section class="section hero">
    <div class="container">
      <div class="avail-pill"><span class="dot" aria-hidden="true"></span>Founder · Engineering portfolio</div>
      <div class="kicker">Security, local AI &amp; IoT</div>
      <h1 class="hero-h1">R. Dinesh <em>(Prodigy)</em></h1>
      <p class="lead">B.E. Cyber Security student in Salem, Tamil Nadu. Building local-first LLMs on 4GB VRAM, offline ESP8266 hardware systems and CTF forensic tools.</p>
      <div class="btn-row">
        <a class="btn btn-primary" href="${esc(SITE_CONFIG.optional.social.github)}" target="_blank" rel="noopener">GitHub profile ${icon('arrow')}</a>
        ${emailLink}
        <a class="btn btn-ghost" href="/">Back to Studio</a>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="container">
      <div class="kicker">Shipped builds &amp; XSS-safe telemetry shell</div>
      <div class="grid-2">
        <div class="panel"><h3>Luna Companion 3B</h3><p class="lead" style="font-size:0.9rem;">Fine-tuned Qwen 2.5 3B local AI companion engineered for 4GB VRAM GPUs with Kokoro-82M TTS.</p></div>
        <div class="panel"><h3>Grassy Offline Room OS</h3><p class="lead" style="font-size:0.9rem;">Zero-cloud ESP8266 4-channel relay controller paired with a headless Ubuntu edge server.</p></div>
        <div class="panel"><h3>Prodigy Stego Hunter v3</h3><p class="lead" style="font-size:0.9rem;">Automated Python CTF image steganography analysis framework published on GitHub.</p></div>
        <div class="panel"><h3>Gemma 4 Security Eval</h3><p class="lead" style="font-size:0.9rem;">50-question local LLM security benchmark run on RTX 3050 4GB VRAM.</p></div>
      </div>

      <div class="term-box">
        <div class="term-out" id="portfolioTermOut" aria-live="polite">
          <div class="term-line">PRODIGY LAB SHELL — type "help" or click a command below.</div>
        </div>
        <form class="term-form" id="portfolioTermForm">
          <label for="portfolioTermIn">prodigy@lab:~$</label>
          <input class="term-input" id="portfolioTermIn" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="help, whoami, projects, ctf, hardware" />
        </form>
      </div>
      <div class="btn-row" style="margin-top:14px;">
        <button class="chip-btn" type="button" data-term-cmd="whoami">whoami</button>
        <button class="chip-btn" type="button" data-term-cmd="projects">projects</button>
        <button class="chip-btn" type="button" data-term-cmd="ctf">ctf</button>
        <button class="chip-btn" type="button" data-term-cmd="hardware">hardware</button>
        <button class="chip-btn" type="button" data-term-cmd="clear">clear</button>
      </div>
    </div>
  </section>`;
}

/* ------------------------------------------------------------------ *
 * Shell
 * ------------------------------------------------------------------ */

function renderHeader(world) {
  if (world === 'portfolio') {
    return `
<header class="topbar">
  <a class="brand" href="/portfolio/"><span class="brand-mark" aria-hidden="true"></span><span>${esc(SITE_CONFIG.founderName)} // Portfolio</span></a>
  <div class="top-actions">
    <a class="chip-btn" href="/">Back to Studio</a>
    <a class="chip-btn primary" href="${esc(SITE_CONFIG.optional.social.github)}" target="_blank" rel="noopener">GitHub</a>
  </div>
</header>`;
  }

  const enable3D = FORCE_3D || Boolean(SITE_CONFIG.features?.enable3D);
  const enableAudio = Boolean(SITE_CONFIG.features?.enableAudio);
  const modeBtnDesktop = enable3D ? '<button class="chip-btn desktop-only" type="button" data-mode-toggle aria-pressed="false">Mode: Fast</button>' : '';
  const soundBtnDesktop = enableAudio ? '<button class="chip-btn desktop-only" type="button" data-sound-toggle aria-pressed="false">Sound: Off</button>' : '';
  const modeBtnMobile = enable3D ? '<button class="chip-btn" type="button" data-mode-toggle aria-pressed="false">Mode: Fast</button>' : '';
  const soundBtnMobile = enableAudio ? '<button class="chip-btn" type="button" data-sound-toggle aria-pressed="false">Sound: Off</button>' : '';

  return `
<header class="topbar" id="siteTopbar">
  <a class="brand" href="/" data-spa><span class="brand-mark" aria-hidden="true"></span><span>${esc(SITE_CONFIG.brandName)}</span></a>
  <nav class="nav-links" aria-label="Primary navigation">
    <a href="/#demos" data-spa>Demos</a>
    <a href="/#pricing" data-spa>Pricing</a>
    <a href="/#process" data-spa>Process</a>
    <a href="/#faq" data-spa>FAQ</a>
    <a href="/#contact" data-spa>Contact</a>
  </nav>
  <div class="top-actions">
    ${modeBtnDesktop}
    ${soundBtnDesktop}
    <a class="chip-btn primary" href="/#contact" data-spa>Get a quote</a>
    <button class="chip-btn menu-toggle" id="menuToggleBtn" type="button" aria-expanded="false" aria-controls="mobileMenu" aria-label="Open menu"><span class="bars" aria-hidden="true"></span></button>
  </div>
</header>

<div class="menu-backdrop" id="menuBackdrop" hidden></div>
<nav class="mobile-menu" id="mobileMenu" aria-label="Mobile navigation">
  <a class="chip-btn" href="/#demos" data-spa>Demos</a>
  <a class="chip-btn" href="/#pricing" data-spa>Pricing</a>
  <a class="chip-btn" href="/#process" data-spa>Process</a>
  <a class="chip-btn" href="/#faq" data-spa>FAQ</a>
  <a class="chip-btn" href="/#contact" data-spa>Contact</a>
  <div class="mm-sep" aria-hidden="true"></div>
  ${modeBtnMobile}
  ${soundBtnMobile}
  <a class="chip-btn primary" href="/#contact" data-spa>Get a quote</a>
</nav>`;
}

// Amendment A: Fail loudly if self-hosted Three.js or fonts are missing
const REQUIRED_VENDOR_FILES = [
  'vendor/three/three.module.js',
  'assets/fonts/space-grotesk-latin-400-normal.woff2',
  'assets/fonts/space-grotesk-latin-600-normal.woff2',
  'assets/fonts/space-grotesk-latin-700-normal.woff2',
  'assets/fonts/instrument-serif-latin-400-italic.woff2',
  'assets/fonts/jetbrains-mono-latin-500-normal.woff2',
  'assets/fonts/jetbrains-mono-latin-700-normal.woff2'
];
const missingVendor = REQUIRED_VENDOR_FILES.filter(rel => !fs.existsSync(path.join(ROOT, rel)));
if (missingVendor.length > 0 && process.env.PC_SKIP_VENDOR_CHECK !== '1') {
  console.error('[build] FAILED — Missing self-hosted vendor/font files (run `bash scripts/fetch-vendor.sh` first):');
  for (const m of missingVendor) console.error('  -', m);
  process.exit(1);
}

// Amendment A: Fail production build if domain cannot be resolved
if (IS_PROD && !RESOLVED_DOMAIN) {
  console.error('[build] FAILED — Production domain could not be resolved. Enable "Automatically expose System Environment Variables" in Vercel or set required.domain in config.js.');
  process.exit(1);
}

// Execute Build
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

// Hash CSS files into /assets/hashed/ (immutable caching)
const cssLinks = [
  hashFileToHashedDir('assets/css/tokens.css'),
  hashFileToHashedDir('assets/css/base.css'),
  hashFileToHashedDir('assets/css/components.css')
];

function renderDocument({ routePath, world, title, description, mainHtml }) {
  const isPortfolio = world === 'portfolio';
  const canonical = RESOLVED_DOMAIN ? RESOLVED_DOMAIN + routePath : routePath;
  const ogImg = RESOLVED_DOMAIN ? RESOLVED_DOMAIN + '/assets/img/og-default.png' : '/assets/img/og-default.png';
  const robotsMeta = IS_PROD ? '' : '<meta name="robots" content="noindex" />\n';

  const runtimeCfg = JSON.stringify({
    whatsappNumber: SITE_CONFIG.required.whatsappNumber,
    email: hasRealValue(SITE_CONFIG.optional.email) ? SITE_CONFIG.optional.email : '',
    analyticsProvider: SITE_CONFIG.optional.analytics?.provider || 'none',
    enable3D: FORCE_3D || Boolean(SITE_CONFIG.features?.enable3D),
    force3D: FORCE_3D,
    enableAudio: Boolean(SITE_CONFIG.features?.enableAudio)
  });

  const waFloatHtml = isPortfolio
    ? ''
    : `<a class="wa-float" id="persistentWaBtn" href="${waUrl("Hi Prodigy's Creation, I'd like a quote for a website.")}" target="_blank" rel="noopener">${icon('whatsapp')}<span>Enquire on WhatsApp</span></a>`;

  const footerLinks = isPortfolio
    ? `<a href="/">Back to Studio</a><a href="${esc(SITE_CONFIG.optional.social.github)}" target="_blank" rel="noopener">GitHub</a>`
    : `<a href="/#demos" data-spa>Demos</a><a href="/#pricing" data-spa>Pricing</a><a href="/#contact" data-spa>Contact</a><a href="/portfolio/">Founder portfolio</a>`;

  const cssTags = cssLinks.map(href => `<link rel="stylesheet" href="${href}" />`).join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
<meta name="theme-color" content="#07080B" />
<meta name="format-detection" content="telephone=no" />
${robotsMeta}<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}" />
<link rel="canonical" href="${esc(canonical)}" />
<link rel="icon" type="image/svg+xml" href="/assets/img/favicon.svg" />
<link rel="preload" as="font" type="font/woff2" href="/assets/fonts/space-grotesk-latin-400-normal.woff2" crossorigin />
<link rel="preload" as="font" type="font/woff2" href="/assets/fonts/space-grotesk-latin-700-normal.woff2" crossorigin />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(description)}" />
<meta property="og:type" content="website" />
<meta property="og:url" content="${esc(canonical)}" />
<meta property="og:image" content="${esc(ogImg)}" />
<meta name="twitter:card" content="summary_large_image" />
<script type="importmap">{"imports":{"three":"/vendor/three/three.module.js"}}</script>
<script type="application/ld+json">${buildJsonLd()}</script>
${cssTags}
${buildAnalyticsTag()}</head>
<body data-world="${esc(world)}" data-mode="fast">
<a class="skip-link" href="#main-content">Skip to main content</a>
<div id="routeAnnouncer" class="sr-only" aria-live="polite" aria-atomic="true"></div>
<div class="static-backdrop" aria-hidden="true"></div>
<canvas id="webgl-canvas" aria-hidden="true"></canvas>
<div id="pc3dLoader" class="pc-3d-loader" aria-live="polite" hidden>Loading 3D...</div>
<div id="pcToast" class="pc-toast" role="status" aria-live="polite" hidden></div>
${renderHeader(world)}
<main id="main-content">${mainHtml}</main>
${waFloatHtml}
<footer class="site-footer">
  <div class="footer-inner">
    <div class="footer-col">
      <a class="footer-brand" href="/"><span class="brand-mark" aria-hidden="true"></span>${esc(SITE_CONFIG.brandName)}</a>
      <p class="lead" style="font-size:0.86rem;margin-top:12px;max-width:34ch;">Hand-coded, mobile-first websites for local businesses in Salem and across India.</p>
    </div>
    <div class="footer-col">
      <h4>Explore</h4>
      <ul>
        ${isPortfolio
          ? `<li><a href="/">Back to Studio</a></li><li><a href="${esc(SITE_CONFIG.optional.social.github)}" target="_blank" rel="noopener">GitHub</a></li>`
          : `<li><a href="/#demos" data-spa>Demos</a></li>
        <li><a href="/#pricing" data-spa>Pricing</a></li>
        <li><a href="/#process" data-spa>Process</a></li>
        <li><a href="/#faq" data-spa>FAQ</a></li>
        <li><a href="/portfolio/">Founder portfolio</a></li>`}
      </ul>
    </div>
    <div class="footer-col">
      <h4>Contact</h4>
      <ul>
        <li><a href="tel:${esc(SITE_CONFIG.required.phoneTel)}">${esc(SITE_CONFIG.required.phoneDisplay)}</a></li>
        <li><a href="${waUrl("Hi Prodigy's Creation, I'd like to discuss a website.")}" target="_blank" rel="noopener">WhatsApp</a></li>
        ${isPortfolio ? '' : '<li><a href="/#contact" data-spa>Get a quote</a></li>'}
      </ul>
    </div>
  </div>
  <div class="footer-bottom">
    <span>&copy; 2026 ${esc(SITE_CONFIG.brandName)} · ${esc(SITE_CONFIG.location.city)}, ${esc(SITE_CONFIG.location.region)}</span>
    <span>${footerLinks}</span>
  </div>
</footer>
<script>window.__PC_CONFIG__ = ${runtimeCfg};</script>
<script type="module" src="/assets/js/router.js"></script>
</body>
</html>`;
}

const ROUTES = [
  {
    out: 'index.html', routePath: '/', world: 'hub',
    title: "Prodigy's Creation — Custom Websites & Interactive 3D Demos in Salem",
    description: 'Fast, mobile-first websites for clinics, gyms and local brands in Salem, with optional interactive 3D worlds.',
    mainHtml: renderHubMain()
  },
  {
    out: 'demos/clinic/index.html', routePath: '/demos/clinic/', world: 'clinic',
    title: "Nila Care — Clinic Website Concept Demo | Prodigy's Creation",
    description: "Concept demo by Prodigy's Creation for clinics and healthcare practices in Salem.",
    mainHtml: renderClinicMain()
  },
  {
    out: 'demos/gym/index.html', routePath: '/demos/gym/', world: 'gym',
    title: "Vajra Iron — Gym Website Concept Demo | Prodigy's Creation",
    description: "Concept demo by Prodigy's Creation for gyms and fitness studios in Salem.",
    mainHtml: renderGymMain()
  },
  {
    out: 'demos/product/index.html', routePath: '/demos/product/', world: 'product',
    title: "Aether X1 — Product Launch Concept Demo | Prodigy's Creation",
    description: "Concept demo by Prodigy's Creation for flagship D2C and hardware product launches.",
    mainHtml: renderProductMain()
  },
  {
    out: 'portfolio/index.html', routePath: '/portfolio/', world: 'portfolio',
    title: 'R. Dinesh ("Prodigy") — Cybersecurity, Local AI & IoT Portfolio',
    description: 'Engineering portfolio of R. Dinesh — B.E. Cyber Security student in Salem, Tamil Nadu.',
    mainHtml: renderPortfolioMain()
  }
];

for (const r of ROUTES) {
  const target = path.join(DIST, r.out);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, renderDocument(r), 'utf8');
}

// Copy static assets (JS, fonts, img) & vendor
copyDir(path.join(ROOT, 'assets', 'js'), path.join(DIST, 'assets', 'js'));
copyDir(path.join(ROOT, 'assets', 'fonts'), path.join(DIST, 'assets', 'fonts'));
copyDir(path.join(ROOT, 'assets', 'img'), path.join(DIST, 'assets', 'img'));
copyDir(path.join(ROOT, 'vendor'), path.join(DIST, 'vendor'));

// Preview vs Production robots.txt & sitemap.xml
if (!IS_PROD) {
  fs.writeFileSync(path.join(DIST, 'robots.txt'), 'User-agent: *\nDisallow: /\n', 'utf8');
} else {
  const base = RESOLVED_DOMAIN || 'https://example.invalid';
  fs.writeFileSync(path.join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${base}/sitemap.xml\n`, 'utf8');
  const urlsXml = ROUTES.map(r => `  <url><loc>${base}${r.routePath}</loc></url>`).join('\n');
  fs.writeFileSync(path.join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>\n`, 'utf8');
}

console.log(`[build] Pre-rendered ${ROUTES.length} routes into dist/ (env=${IS_PROD ? 'production' : 'preview'})`);
