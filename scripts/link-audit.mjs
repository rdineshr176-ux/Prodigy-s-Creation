import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const ROUTER_PATH = path.join(ROOT, 'assets', 'js', 'router.js');

if (!fs.existsSync(DIST)) {
  console.error('[link-audit] dist/ does not exist. Run `npm run build` first.');
  process.exit(1);
}

const errors = [];

function walkHtml(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkHtml(full, out);
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

const ANCHOR_RE = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;

// 1. Check all HTML files in dist/: no link to /portfolio/ may have data-spa
const htmlFiles = walkHtml(DIST);
for (const file of htmlFiles) {
  const rel = path.relative(DIST, file);
  const html = fs.readFileSync(file, 'utf8');
  let m;
  while ((m = ANCHOR_RE.exec(html)) !== null) {
    const attrs = m[1];
    const hasSpa = /\bdata-spa\b/i.test(attrs);
    const hrefMatch = attrs.match(/\bhref="([^"]*)"/i);
    const href = hrefMatch ? hrefMatch[1] : '';
    if (href.includes('/portfolio/') && hasSpa) {
      errors.push(`${rel}: link to ${href} must NOT have data-spa`);
    }
  }
}

// 2. Check /portfolio/index.html: NO link on the portfolio page may have data-spa
const portfolioHtmlPath = path.join(DIST, 'portfolio', 'index.html');
if (!fs.existsSync(portfolioHtmlPath)) {
  errors.push('dist/portfolio/index.html is missing');
} else {
  const html = fs.readFileSync(portfolioHtmlPath, 'utf8');
  let m;
  while ((m = ANCHOR_RE.exec(html)) !== null) {
    const attrs = m[1];
    if (/\bdata-spa\b/i.test(attrs)) {
      errors.push(`portfolio/index.html: anchor <a${attrs}> must NOT have data-spa`);
    }
  }
}

// 3. Check demo pages: every "Back to Studio" link MUST have data-spa
const demoPages = [
  'demos/clinic/index.html',
  'demos/gym/index.html',
  'demos/product/index.html'
];
for (const rel of demoPages) {
  const full = path.join(DIST, rel);
  if (!fs.existsSync(full)) {
    errors.push(`dist/${rel} is missing`);
    continue;
  }
  const html = fs.readFileSync(full, 'utf8');
  let foundBack = false;
  let m;
  while ((m = ANCHOR_RE.exec(html)) !== null) {
    const attrs = m[1];
    const text = m[2];
    if (/Back to Studio/i.test(text)) {
      foundBack = true;
      if (!/\bdata-spa\b/i.test(attrs)) {
        errors.push(`${rel}: "Back to Studio" link is missing data-spa`);
      }
    }
  }
  if (!foundBack) {
    errors.push(`${rel}: no "Back to Studio" link found`);
  }
}

// 4. Check router.js: /portfolio/ must NOT be in APP_ROUTES
if (!fs.existsSync(ROUTER_PATH)) {
  errors.push('assets/js/router.js is missing');
} else {
  const routerSrc = fs.readFileSync(ROUTER_PATH, 'utf8');
  const routesMatch = routerSrc.match(/const\s+APP_ROUTES\s*=\s*\[([\s\S]*?)\]/);
  if (!routesMatch) {
    errors.push('assets/js/router.js: APP_ROUTES declaration not found');
  } else if (routesMatch[1].includes('/portfolio/')) {
    errors.push('assets/js/router.js: APP_ROUTES must NOT include /portfolio/');
  }
}

if (errors.length > 0) {
  console.error('[link-audit] FAILED:');
  for (const err of errors) console.error('  -', err);
  process.exit(1);
}

console.log('[link-audit] PASSED — Portfolio isolation and demo SPA links verified.');
