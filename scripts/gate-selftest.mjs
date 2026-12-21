import { execSync } from 'node:child_process';

// Test 1: Preview build with default config (optional TODO_ values omitted -> must PASS)
execSync('node scripts/build.mjs && node scripts/check-prod.mjs', {
  stdio: 'inherit',
  env: { ...process.env, VERCEL_ENV: 'preview' }
});

// Test 2: Production build with VERCEL_PROJECT_PRODUCTION_URL set -> must PASS
execSync('node scripts/build.mjs && node scripts/check-prod.mjs', {
  stdio: 'inherit',
  env: { ...process.env, VERCEL_ENV: 'production', VERCEL_PROJECT_PRODUCTION_URL: 'prodigys-creation.vercel.app' }
});

console.log('[gate-selftest] PASSED — Both preview and production gates succeeded with zero TODO_ leaks.');
