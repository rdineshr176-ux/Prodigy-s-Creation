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

function waUrl(text) {
  return `https://wa.me/${SITE_CONFIG.required.whatsappNumber}?text=${encodeURIComponent(text)}`;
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

function renderPackagesHtml() {
  return SITE_CONFIG.packages.map(pkg => {
    const priceBlock = hasRealValue(pkg.price)
      ? `<div class="price-val">${esc(pkg.price)}</div>`
      : `<div class="price-val">Get a quote</div>`;
    const timeBlock = hasRealValue(pkg.timeline)
      ? `<div class="price-time">Delivery: ${esc(pkg.timeline)}</div>`
      : '';
    const feats = pkg.features.map(f => `<li>${esc(f)}</li>`).join('');
    return `
      <article class="price-card${pkg.featured ? ' featured' : ''}">
        <div>
          <div class="kicker" style="margin-bottom:4px;">${esc(pkg.tier)}</div>
          <h3>${esc(pkg.name)}</h3>
          ${priceBlock}
          ${timeBlock}
          <ul class="check-list">${feats}</ul>
        </div>
        <a class="btn ${pkg.featured ? 'btn-primary' : 'btn-outline'}" href="/#contact" data-spa data-prefill-pkg="${esc(pkg.name)}">Get a quote</a>
      </article>`;
  }).join('\n');
}

function renderProofSection() {
  const list = SITE_CONFIG.optional.proof?.testimonials || [];
  if (list.length === 0) return '';
  const items = list.map(t => `
    <blockquote class="panel">
      <p>"${esc(t.quote)}"</p>
      <footer style="margin-top:12px;color:var(--muted);font-size:0.86rem;">— ${esc(t.author)}, ${esc(t.business)}</footer>
    </blockquote>`).join('\n');
  return `
    <section class="section" id="proof">
      <div class="container">
        <div class="kicker">CLIENT PROOF</div>
        <h2 class="sec-h2">What local owners say.</h2>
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
    ? `<img id="founderPhoto" src="/assets/img/founder.webp" alt="R. Dinesh, Founder of Prodigy's Creation" width="72" height="72" loading="lazy" />`
    : '';

  const pilotCardHtml = showPilot ? `
        <div class="panel" style="border-color:var(--accent);">
          <div class="kicker">PILOT OFFER</div>
          <h3 style="font-size:1.5rem;">${esc(opt.pilotOffer.headline)}</h3>
          <p class="lead" style="font-size:0.94rem;">${esc(opt.pilotOffer.details)}</p>
          <div class="btn-row"><a class="btn btn-primary" href="#contact" data-prefill-pkg="Pilot Offer">Ask about the pilot</a></div>
        </div>` : '';

  const paymentLineHtml = hasPayment ? `<p class="lead">${esc(opt.paymentTerms)}</p>` : '';
  const emailRowHtml = hasEmail
    ? `<div><strong style="display:block;font-size:0.78rem;color:var(--muted);">EMAIL</strong><a href="mailto:${esc(opt.email)}" style="color:var(--ink);font-weight:600;text-decoration:none;">${esc(opt.email)}</a></div>`
    : '';
  const hoursRowHtml = hasHours
    ? `<div><strong style="display:block;font-size:0.78rem;color:var(--muted);">HOURS</strong><span>${esc(opt.hours)}</span></div>`
    : '';
  const emailBtnHtml = hasEmail
    ? `<button class="btn btn-outline" type="button" id="eEmailBtn">Send via Email</button>`
    : '';

  return `
  <section class="section hero" id="top">
    <div class="container">
      <div class="kicker">WEB DESIGN STUDIO · SALEM, TAMIL NADU</div>
      <h1 class="hero-h1">Websites people remember. <em>Enquiries you can count.</em></h1>
      <p class="lead">Fast, mobile-first websites for clinics, gyms and local brands in Salem, with optional interactive 3D worlds that make you impossible to forget.</p>
      <div class="btn-row">
        <a class="btn btn-primary" href="#demos">Walk through the demos</a>
        <a class="btn btn-outline" href="${waUrl("Hi Prodigy's Creation, I'd like a quote for a website.")}" target="_blank" rel="noopener">Get a quote on WhatsApp</a>
      </div>
      <div class="why-strip" aria-label="Why work with us">
        <div class="why-item"><strong>Fast on 4G Android</strong><span>Core content loads first; 3D is optional and never blocks reading.</span></div>
        <div class="why-item"><strong>Built for local enquiries</strong><span>Clear WhatsApp, phone and form paths on every screen.</span></div>
        <div class="why-item"><strong>Direct with the builder</strong><span>No middlemen. Hand-coded sites you own outright.</span></div>
      </div>
    </div>
  </section>

  <section class="section" id="demos">
    <div class="container">
      <div class="kicker">CONCEPT DEMOS BY PRODIGY'S CREATION</div>
      <h2 class="sec-h2">Three doors. <em>Walk into the demos.</em></h2>
      <p class="lead">Every demo below is a fictional concept built to show what we can craft for your business. Demo forms run in preview mode only.</p>
      <div class="grid-3">
        <a class="door-card" href="/demos/clinic/" data-spa style="border-top:3px solid #6E5326;">
          <div>
            <div class="kicker" style="color:#C9B082;margin-bottom:4px;">DOOR 01 · CLINICS</div>
            <h3>Nila Care</h3>
            <p>Clinics: calm, trusted, bookable.</p>
          </div>
          <span class="door-cta" style="color:#C9B082;">Open Clinic Demo -&gt;</span>
        </a>
        <a class="door-card" href="/demos/gym/" data-spa style="border-top:3px solid #E06338;">
          <div>
            <div class="kicker" style="color:#E06338;margin-bottom:4px;">DOOR 02 · GYMS</div>
            <h3>Vajra Iron</h3>
            <p>Gyms: loud, proud, trial-ready.</p>
          </div>
          <span class="door-cta" style="color:#E06338;">Open Gym Demo -&gt;</span>
        </a>
        <a class="door-card" href="/demos/product/" data-spa style="border-top:3px solid #38BDF8;">
          <div>
            <div class="kicker" style="color:#38BDF8;margin-bottom:4px;">DOOR 03 · BRANDS</div>
            <h3>Aether X1</h3>
            <p>Brands: launch like a category leader.</p>
          </div>
          <span class="door-cta" style="color:#38BDF8;">Open Product Demo -&gt;</span>
        </a>
      </div>
    </div>
  </section>

  <section class="section" id="outcomes">
    <div class="container">
      <div class="kicker">WHAT WE DO</div>
      <h2 class="sec-h2">Focused on outcomes, <em>not filler.</em></h2>
      <div class="grid-3">
        <div class="panel"><h3>More Enquiries &amp; Bookings</h3><p class="lead" style="font-size:0.92rem;">Clear service pages and one-tap WhatsApp or phone actions placed where mobile visitors decide.</p></div>
        <div class="panel"><h3>Easier to Find Locally</h3><p class="lead" style="font-size:0.92rem;">Pre-rendered HTML, clean headings, and local SEO best practices so search engines read your site properly.</p></div>
        <div class="panel"><h3>Memorable Presentation</h3><p class="lead" style="font-size:0.92rem;">Distinct typography and optional interactive 3D showcases that set you apart from generic templates.</p></div>
      </div>
    </div>
  </section>

  <section class="section" id="process">
    <div class="container">
      <div class="kicker">HOW IT WORKS</div>
      <h2 class="sec-h2">Three clear steps from brief to launch.</h2>
      <div class="grid-3">
        <div class="panel"><div class="kicker">STEP 01</div><h3>Short Brief</h3><p class="lead" style="font-size:0.9rem;">We agree on your goals, services, photos and the exact action you want visitors to take.</p></div>
        <div class="panel"><div class="kicker">STEP 02</div><h3>Live Phone Preview</h3><p class="lead" style="font-size:0.9rem;">You test a working preview link on your own phone and request any copy or layout changes.</p></div>
        <div class="panel"><div class="kicker">STEP 03</div><h3>Launch &amp; Handover</h3><p class="lead" style="font-size:0.9rem;">We connect your domain, test every form and link, and hand over full ownership of your site.</p></div>
      </div>
    </div>
  </section>

  <section class="section" id="pricing">
    <div class="container">
      <div class="kicker">PACKAGES</div>
      <h2 class="sec-h2">Pick the scope that fits your stage.</h2>
      ${paymentLineHtml}
      <div class="grid-3">${renderPackagesHtml()}</div>
    </div>
  </section>

  <section class="section" id="about">
    <div class="container">
      <div class="${showPilot ? 'grid-2' : ''}">
        <div class="panel">
          <div class="kicker">ABOUT THE FOUNDER</div>
          <div class="founder-wrap">
            <div class="founder-avatar" aria-hidden="true">
              <span id="founderMonogram">RD</span>
              ${founderImgHtml}
            </div>
            <div>
              <h2 style="font-size:1.45rem;">${esc(SITE_CONFIG.founderName)}</h2>
              <p style="font-size:0.88rem;color:var(--muted);">Founder, ${esc(SITE_CONFIG.brandName)} · ${esc(SITE_CONFIG.location.city)}, ${esc(SITE_CONFIG.location.region)}</p>
            </div>
          </div>
          <p class="lead" style="font-size:0.94rem;margin-top:0;">One-person web design studio in Salem. You speak directly with the person designing and coding your website—no agency layers and clean hand-coded sites you own outright.</p>
          <p style="margin-top:14px;font-size:0.88rem;color:var(--muted);">Technical background: <a href="/portfolio/" style="color:var(--accent);">View R. Dinesh's Engineering Portfolio -&gt;</a></p>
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
          <button class="faq-q" type="button" aria-expanded="true"><span>Will my website work smoothly on budget Android phones?</span><span>+</span></button>
          <div class="faq-a">Yes. Every site ships with Fast mode by default on low-memory or slow connections, so your text, photos and booking buttons load immediately without waiting for 3D.</div>
        </div>
        <div class="faq-item">
          <button class="faq-q" type="button" aria-expanded="false"><span>Are the clinic, gym and product pages real clients?</span><span>+</span></button>
          <div class="faq-a">No—they are fictional concept demos by Prodigy's Creation so you can experience our design and interaction quality firsthand.</div>
        </div>
        <div class="faq-item">
          <button class="faq-q" type="button" aria-expanded="false"><span>How do customer enquiries reach me?</span><span>+</span></button>
          <div class="faq-a">Forms and buttons route straight to your business WhatsApp number, email inbox, or phone—whatever your team responds to fastest.</div>
        </div>
      </div>
    </div>
  </section>

  <section class="section" id="contact">
    <div class="container">
      <div class="grid-2">
        <div class="panel">
          <div class="kicker">ENQUIRE</div>
          <h2 class="sec-h2" style="font-size:2rem;">Get a quote.</h2>
          <p class="lead" style="font-size:0.92rem;margin-bottom:18px;">Share a few details and we will reply with a clear plan and timeline.</p>
          <form id="agencyEnquiryForm">
            <div class="field"><label for="eName">Your Name</label><input id="eName" type="text" required placeholder="e.g. Karthik S." /></div>
            <div class="field"><label for="eBiz">Business Type</label>
              <select id="eBiz">
                <option>Clinic / Healthcare</option>
                <option>Gym / Fitness Studio</option>
                <option>Local Shop / Service</option>
                <option>D2C / Product Brand</option>
                <option>Other</option>
              </select>
            </div>
            <div class="field"><label for="ePkg">Package</label>
              <select id="ePkg">
                <option>Fast Landing Page</option>
                <option>Business &amp; Booking Site</option>
                <option>Interactive 3D Experience</option>
                ${showPilot ? '<option>Pilot Offer</option>' : ''}
                <option>Not sure yet</option>
              </select>
            </div>
            <div class="field"><label for="eMsg">Message (optional)</label><textarea id="eMsg" rows="3" placeholder="Tell us what you want your website to achieve."></textarea></div>
            <div class="btn-row">
              <button class="btn btn-primary" type="submit">Send on WhatsApp</button>
              ${emailBtnHtml}
            </div>
          </form>
        </div>

        <div class="panel" style="display:flex;flex-direction:column;justify-content:space-between;gap:20px;">
          <div>
            <div class="kicker">DIRECT CONTACT</div>
            <h3 style="font-size:1.45rem;margin-bottom:16px;">Reach us directly</h3>
            <div style="display:flex;flex-direction:column;gap:14px;">
              <div><strong style="display:block;font-size:0.78rem;color:var(--muted);">PHONE / WHATSAPP</strong><a href="tel:${esc(SITE_CONFIG.required.phoneTel)}" style="color:var(--ink);font-weight:600;text-decoration:none;">${esc(SITE_CONFIG.required.phoneDisplay)}</a></div>
              ${emailRowHtml}
              <div><strong style="display:block;font-size:0.78rem;color:var(--muted);">SERVICE AREA</strong><span>${esc(SITE_CONFIG.location.city)}, ${esc(SITE_CONFIG.location.region)} &amp; remote across India</span></div>
              ${hoursRowHtml}
            </div>
          </div>
          <a class="btn btn-outline" href="${waUrl("Hi Prodigy's Creation, I'd like to discuss a website.")}" target="_blank" rel="noopener">Open WhatsApp Chat -&gt;</a>
        </div>
      </div>
    </div>
  </section>`;
}

function renderClinicMain() {
  return `
  <section class="section hero">
    <div class="container">
      <div class="demo-notice">Concept demo by Prodigy's Creation · Fictional clinic placeholder</div>
      <div class="kicker">CLINIC DEMO · NILA CARE</div>
      <h1 class="hero-h1">Clear appointments. <em>Calm, trusted care.</em></h1>
      <p class="lead">Clinics: calm, trusted, bookable. Designed in plain language so patients can check consultation services, see what to bring, and request an appointment without confusion.</p>
      <div class="btn-row">
        <a class="btn btn-primary" href="#clinic-preview">Try Booking Preview</a>
        <button class="btn btn-outline" type="button" id="clinicBreatheBtn">Take a 10s Breath</button>
        <a class="btn btn-outline" href="/" data-spa>&lt;- Back to Studio</a>
      </div>
      <div id="clinicBreatheModal" class="breathe-modal" role="dialog" aria-modal="true" aria-label="Calm breathing pause" hidden>
        <div class="breathe-card">
          <div class="breathe-ring" id="clinicBreatheCue">Breathe in... 4s</div>
          <p style="color:var(--muted);font-size:0.92rem;max-width:300px;">A short, quiet pause while you browse.</p>
          <button class="btn btn-primary" type="button" id="clinicBreatheClose" style="margin-top:16px;">Return to Clinic Demo</button>
        </div>
      </div>
    </div>
  </section>

  <section class="section" id="clinic-preview">
    <div class="container">
      <div class="grid-2">
        <div class="panel">
          <div class="kicker">PREVIEW-ONLY FORM (NO REAL MESSAGE SENT)</div>
          <h2 class="sec-h2" style="font-size:1.8rem;">Request an appointment</h2>
          <p class="lead" style="font-size:0.9rem;margin-bottom:16px;">Test the patient booking flow below. On a real clinic site, this routes directly to your clinic reception.</p>
          <form id="clinicPreviewForm">
            <div class="field"><label for="cName">Patient Name (Sample)</label><input id="cName" type="text" placeholder="e.g. Sample Patient" /></div>
            <div class="field"><label for="cDept">Department</label><select id="cDept"><option>General Medicine Checkup</option><option>Preventive Heart Checkup</option><option>Diabetes &amp; Metabolic Care</option></select></div>
            <div class="field"><label for="cSlot">Preferred Slot</label><select id="cSlot"><option>Tomorrow · 10:00 AM</option><option>Tomorrow · 04:30 PM</option><option>Saturday · 11:00 AM</option></select></div>
            <button class="btn btn-primary" type="submit" style="width:100%;">Preview Confirmation</button>
          </form>
          <div class="preview-result" id="clinicPreviewOut" role="status"></div>
        </div>
        <div class="panel" style="display:flex;flex-direction:column;justify-content:space-between;">
          <div>
            <div class="kicker">THIS COULD BE YOUR BUSINESS</div>
            <h3 style="font-size:1.5rem;">Built for real clinics in Salem</h3>
            <p class="lead" style="font-size:0.92rem;">We replace placeholder copy with your verified doctor credentials, real clinic hours, Google Maps directions, and compliant patient information.</p>
          </div>
          <div class="btn-row">
            <a class="btn btn-primary" href="${waUrl("Hi Prodigy's Creation, I saw your Nila Care clinic demo and want a website for my clinic.")}" target="_blank" rel="noopener">Enquire for Your Clinic</a>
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
      <div class="demo-notice">Concept demo by Prodigy's Creation · Fictional gym placeholder</div>
      <div class="kicker">GYM DEMO · VAJRA IRON</div>
      <h1 class="hero-h1">Loud, proud, <em>trial-ready.</em></h1>
      <p class="lead">Gyms: loud, proud, trial-ready. Built to showcase your strength floor, highlight training tracks, and turn local searches into booked trial visits.</p>
      <div class="btn-row">
        <a class="btn btn-primary" href="#gym-preview">Try Trial Pass Preview</a>
        <a class="btn btn-outline" href="/" data-spa>&lt;- Back to Studio</a>
      </div>
    </div>
  </section>

  <section class="section" id="gym-interactive">
    <div class="container">
      <div class="grid-2">
        <div class="panel">
          <div class="kicker">OLYMPIC BARBELL LOADER</div>
          <div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;">
            <h2 class="sec-h2" style="font-size:1.6rem;">Live Platform</h2>
            <strong style="font-size:1.8rem;color:var(--accent);"><span id="gymKgVal">20</span> KG</strong>
          </div>
          <div class="only-cinematic">
            <div class="btn-row" style="margin-top:14px;">
              <button class="chip-btn" type="button" data-gym-plate="20" data-gym-hex="0xD12E2E">+20 KG</button>
              <button class="chip-btn" type="button" data-gym-plate="15" data-gym-hex="0xE5B82A">+15 KG</button>
              <button class="chip-btn" type="button" data-gym-plate="10" data-gym-hex="0x2E9E5B">+10 KG</button>
              <button class="chip-btn" type="button" data-gym-plate="5" data-gym-hex="0xE06338">+5 KG</button>
              <button class="chip-btn primary" type="button" id="gymPullBtn">Deadlift Pull</button>
              <button class="chip-btn" type="button" id="gymStripBtn">Strip</button>
            </div>
            <p id="gymBarbellLog" style="margin-top:10px;font-size:0.86rem;color:var(--muted);">20 kg bare shaft — select plates to load.</p>
          </div>
          <p class="only-fast-note lead" style="font-size:0.9rem;">You are viewing Fast mode. Switch to Cinematic mode in the top bar on a capable device to load 3D plates and trigger the deadlift pull.</p>
        </div>

        <div class="panel">
          <div class="kicker">CAMERA DIRECTOR · 18 STATIONS</div>
          <h2 class="sec-h2" style="font-size:1.6rem;">Floor Angles</h2>
          <div class="only-cinematic">
            <div class="btn-row" style="margin-top:14px;">
              <button class="chip-btn" type="button" data-gym-cam="auto" aria-pressed="true">Auto Dolly</button>
              <button class="chip-btn" type="button" data-gym-cam="dumbbells" aria-pressed="false">Dumbbell Bay</button>
              <button class="chip-btn" type="button" data-gym-cam="rack" aria-pressed="false">Power Rack</button>
              <button class="chip-btn" type="button" data-gym-cam="cables" aria-pressed="false">Cable Alley</button>
              <button class="chip-btn" type="button" data-gym-cam="heavy" aria-pressed="false">Heavy Bag</button>
              <button class="chip-btn" type="button" data-gym-cam="flyover" aria-pressed="false">Drone Flyover</button>
            </div>
          </div>
          <p class="only-fast-note lead" style="font-size:0.9rem;">In Cinematic mode, jump directly to any of the 18 instanced strength stations or run the overhead drone flyover.</p>
        </div>
      </div>
    </div>
  </section>

  <section class="section" id="gym-preview">
    <div class="container">
      <div class="grid-2">
        <div class="panel">
          <div class="kicker">PREVIEW-ONLY FORM (NO REAL MESSAGE SENT)</div>
          <h2 class="sec-h2" style="font-size:1.8rem;">Book a Free Floor Trial</h2>
          <form id="gymPreviewForm" style="margin-top:14px;">
            <div class="field"><label for="gName">Member Name (Sample)</label><input id="gName" type="text" placeholder="e.g. Sample Athlete" /></div>
            <div class="field"><label for="gGoal">Training Track</label><select id="gGoal"><option>Strength &amp; Powerlifting</option><option>Fat Loss &amp; Conditioning</option><option>General Fitness</option></select></div>
            <button class="btn btn-primary" type="submit" style="width:100%;">Preview Trial Pass</button>
          </form>
          <div class="preview-result" id="gymPreviewOut" role="status"></div>
        </div>
        <div class="panel" style="display:flex;flex-direction:column;justify-content:space-between;">
          <div>
            <div class="kicker">THIS COULD BE YOUR BUSINESS</div>
            <h3 style="font-size:1.5rem;">Turn gym searches into walk-ins</h3>
            <p class="lead" style="font-size:0.92rem;">Showcase your real equipment, trainers, membership plans, and location map with a fast mobile trial-pass funnel.</p>
          </div>
          <div class="btn-row">
            <a class="btn btn-primary" href="${waUrl("Hi Prodigy's Creation, I saw your Vajra Iron gym demo and want a website for my gym.")}" target="_blank" rel="noopener">Enquire for Your Gym</a>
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
      <div class="demo-notice">Concept demo by Prodigy's Creation · Fictional product launch</div>
      <div class="kicker">PRODUCT LAUNCH DEMO · AETHER X1</div>
      <h1 class="hero-h1">Launch like a <em>category leader.</em></h1>
      <p class="lead">Brands: launch like a category leader. Test the live colorway switcher below to recolor the entire page in real time.</p>
      <div class="swatch-row" role="group" aria-label="Choose product colorway">
        <button class="swatch-btn" type="button" data-set-finish="" aria-pressed="true">Cyber Cyan</button>
        <button class="swatch-btn" type="button" data-set-finish="copper" aria-pressed="false">Solar Copper</button>
        <button class="swatch-btn" type="button" data-set-finish="titanium" aria-pressed="false">Raw Titanium</button>
        <span style="font-family:var(--font-mono);font-size:0.78rem;color:var(--muted);">Active: <strong id="productFinishLabel" style="color:var(--ink);">Cyber Cyan</strong></span>
      </div>
      <div class="btn-row">
        <a class="btn btn-primary" href="${waUrl("Hi Prodigy's Creation, I saw your Aether X1 product launch demo and want a launch page for my brand.")}" target="_blank" rel="noopener">This could be your product -&gt;</a>
        <a class="btn btn-outline" href="/" data-spa>&lt;- Back to Studio</a>
      </div>
    </div>
  </section>

  <section class="section" id="product-layers">
    <div class="container">
      <div class="kicker">EXPLODED ARCHITECTURE · SCROLL TO SEPARATE</div>
      <h2 class="sec-h2">Three precision layers.</h2>
      <div class="grid-3">
        <div class="panel"><div class="kicker">LAYER 01</div><h3>Titanium Dome</h3><p class="lead" style="font-size:0.9rem;">Anodized shell that recolors live with the colorway switcher above.</p></div>
        <div class="panel"><div class="kicker">LAYER 02</div><h3>Neural Audio Core</h3><p class="lead" style="font-size:0.9rem;">Central processing ring with live emissive accent lighting.</p></div>
        <div class="panel"><div class="kicker">LAYER 03</div><h3>Solid-State Cell</h3><p class="lead" style="font-size:0.9rem;">Separates cleanly as you scroll down the page.</p></div>
      </div>
    </div>
  </section>`;
}

function renderPortfolioMain() {
  const emailLink = hasRealValue(SITE_CONFIG.optional.email)
    ? `<a class="btn btn-outline" href="mailto:${esc(SITE_CONFIG.optional.email)}">Email R. Dinesh</a>`
    : '';
  return `
  <section class="section hero">
    <div class="container">
      <div class="kicker">FOUNDER ENGINEERING PORTFOLIO</div>
      <h1 class="hero-h1">R. Dinesh (<em>Prodigy</em>) — Security, Local AI &amp; IoT.</h1>
      <p class="lead">B.E. Cyber Security student in Salem, Tamil Nadu. Building local-first LLMs on 4GB VRAM, offline ESP8266 hardware systems, and CTF forensic tools.</p>
      <div class="btn-row">
        <a class="btn btn-primary" href="${esc(SITE_CONFIG.optional.social.github)}" target="_blank" rel="noopener">GitHub Profile -&gt;</a>
        ${emailLink}
        <a class="btn btn-outline" href="/">&lt;- Back to Studio</a>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="container">
      <div class="kicker">SHIPPED BUILDS &amp; XSS-SAFE TELEMETRY SHELL</div>
      <div class="grid-2">
        <div class="panel"><h3>Luna Companion 3B</h3><p class="lead" style="font-size:0.9rem;">Fine-tuned Qwen 2.5 3B local AI companion engineered for 4GB VRAM GPUs with Kokoro-82M TTS.</p></div>
        <div class="panel"><h3>Grassy Offline Room OS</h3><p class="lead" style="font-size:0.9rem;">Zero-cloud ESP8266 4-channel relay controller paired with a headless Ubuntu edge server.</p></div>
        <div class="panel"><h3>Prodigy Stego Hunter v3</h3><p class="lead" style="font-size:0.9rem;">Automated Python CTF image steganography analysis framework published on GitHub.</p></div>
        <div class="panel"><h3>Gemma 4 Security Eval</h3><p class="lead" style="font-size:0.9rem;">50-question local LLM security benchmark run on RTX 3050 4GB VRAM.</p></div>
      </div>

      <div class="term-box">
        <div class="term-out" id="portfolioTermOut" aria-live="polite">
          <div class="term-line">PRODIGY LAB SHELL — Type "help" or click a command below.</div>
        </div>
        <form class="term-form" id="portfolioTermForm">
          <label for="portfolioTermIn" style="font-family:var(--font-mono);font-size:0.8rem;color:var(--ok);">prodigy@lab:~$</label>
          <input class="term-input" id="portfolioTermIn" type="text" autocomplete="off" placeholder="help, whoami, projects, ctf, hardware" />
        </form>
      </div>
      <div class="btn-row" style="margin-top:12px;">
        <button class="chip-btn" type="button" data-term-cmd="whoami">whoami</button>
        <button class="chip-btn" type="button" data-term-cmd="projects">projects</button>
        <button class="chip-btn" type="button" data-term-cmd="ctf">ctf</button>
        <button class="chip-btn" type="button" data-term-cmd="hardware">hardware</button>
        <button class="chip-btn" type="button" data-term-cmd="clear">clear</button>
      </div>
    </div>
  </section>`;
}

function renderHeader(world) {
  if (world === 'portfolio') {
    return `
<header class="topbar">
  <a class="brand" href="/portfolio/"><span class="brand-mark" aria-hidden="true"></span><span>${esc(SITE_CONFIG.founderName)} // Portfolio</span></a>
  <div class="top-actions">
    <a class="chip-btn" href="/">&lt;- Back to Studio</a>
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
<header class="topbar">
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
    <button class="chip-btn menu-toggle" id="menuToggleBtn" type="button" aria-expanded="false" aria-controls="mobileMenu" aria-label="Open menu">Menu</button>
  </div>
</header>

<nav class="mobile-menu" id="mobileMenu" aria-label="Mobile navigation">
  <a class="chip-btn" href="/#demos" data-spa>Demos</a>
  <a class="chip-btn" href="/#pricing" data-spa>Pricing</a>
  <a class="chip-btn" href="/#process" data-spa>Process</a>
  <a class="chip-btn" href="/#faq" data-spa>FAQ</a>
  <a class="chip-btn" href="/#contact" data-spa>Contact</a>
  ${modeBtnMobile}
  ${soundBtnMobile}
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

const FORCE_3D = process.env.PC_FORCE_3D === '1';

// Execute Build
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

// Hash CSS files into /assets/hashed/ (D6)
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
    : `<a class="wa-float" id="persistentWaBtn" href="${waUrl("Hi Prodigy's Creation, I'd like a quote for a website.")}" target="_blank" rel="noopener">Enquire on WhatsApp</a>`;

  const footerLinks = isPortfolio
    ? `<a href="/">Back to Studio</a><a href="${esc(SITE_CONFIG.optional.social.github)}" target="_blank" rel="noopener">GitHub</a>`
    : `<a href="/#demos" data-spa>Demos</a><a href="/#pricing" data-spa>Pricing</a><a href="/#contact" data-spa>Contact</a><a href="/portfolio/">Founder Portfolio</a>`;

  const cssTags = cssLinks.map(href => `<link rel="stylesheet" href="${href}" />`).join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
<meta name="theme-color" content="#07080B" />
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
    <span>&copy; 2026 ${esc(SITE_CONFIG.brandName)} · ${esc(SITE_CONFIG.location.city)}, ${esc(SITE_CONFIG.location.region)}</span>
    <div style="display:flex;gap:16px;flex-wrap:wrap;">${footerLinks}</div>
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
    description: 'Concept demo by Prodigy\'s Creation for clinics and healthcare practices in Salem.',
    mainHtml: renderClinicMain()
  },
  {
    out: 'demos/gym/index.html', routePath: '/demos/gym/', world: 'gym',
    title: "Vajra Iron — Gym Website Concept Demo | Prodigy's Creation",
    description: 'Concept demo by Prodigy\'s Creation for gyms and fitness studios in Salem.',
    mainHtml: renderGymMain()
  },
  {
    out: 'demos/product/index.html', routePath: '/demos/product/', world: 'product',
    title: "Aether X1 — Product Launch Concept Demo | Prodigy's Creation",
    description: 'Concept demo by Prodigy\'s Creation for flagship D2C and hardware product launches.',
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
