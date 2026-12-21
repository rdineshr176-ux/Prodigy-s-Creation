import fs from 'node:fs';
import path from 'node:path';
import { SITE_CONFIG } from '../config.js';

const DIST = path.join(process.cwd(), 'dist');
if (!fs.existsSync(DIST)) {
  console.error('[check-prod] dist/ does not exist. Run `npm run build` first.');
  process.exit(1);
}

const errors = [];
const isProd = process.env.VERCEL_ENV === 'production';

if (isProd && process.env.PC_FORCE_3D === '1') {
  errors.push('PC_FORCE_3D=1 is for test builds only and is forbidden in production');
}
if (!SITE_CONFIG.required?.whatsappNumber || SITE_CONFIG.required.whatsappNumber.includes('TODO_')) {
  errors.push('config.js: required.whatsappNumber is missing');
}
if (isProd && !SITE_CONFIG.required?.domain && !process.env.VERCEL_PROJECT_PRODUCTION_URL) {
  errors.push('config.js: required.domain or VERCEL_PROJECT_PRODUCTION_URL is required in production');
}

const TEXT_EXTS = new Set(['.html', '.js', '.mjs', '.css', '.xml', '.txt', '.json']);
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (TEXT_EXTS.has(path.extname(entry.name))) {
      const content = fs.readFileSync(full, 'utf8');
      const matches = content.match(/TODO_[A-Z0-9_]+/g);
      if (matches) {
        errors.push(`${path.relative(DIST, full)}: leaked ${[...new Set(matches)].join(', ')}`);
      }
    }
  }
}
walk(DIST);

if (errors.length > 0) {
  console.error('[check-prod] FAILED:');
  for (const e of errors) console.error('  -', e);
  process.exit(1);
}

console.log('[check-prod] PASSED — Zero TODO_ leaks in dist/ and all required fields present.');
