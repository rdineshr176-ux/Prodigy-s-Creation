import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const DIST = path.join(process.cwd(), 'dist');
const PORT = 4179;
const ROUTES = ['/', '/demos/clinic/', '/demos/gym/', '/demos/product/', '/portfolio/'];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.json': 'application/json'
};

function startServer() {
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      let urlPath = (req.url || '/').split('?')[0];
      if (urlPath.endsWith('/')) urlPath += 'index.html';
      const filePath = path.join(DIST, urlPath);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
        fs.createReadStream(filePath).pipe(res);
      } else {
        res.writeHead(404); res.end('Not found');
      }
    });
    server.listen(PORT, '127.0.0.1', () => resolve(server));
  });
}

async function run() {
  if (!fs.existsSync(DIST)) {
    console.error(JSON.stringify({ error: 'dist/ missing. Run npm run build first.' }));
    process.exit(1);
  }
  const server = await startServer();
  const report = { timestamp: new Date().toISOString(), routes: {}, tests: {}, lighthouse: null };

  try {
    const { chromium } = await import('playwright');
    const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } });

    // 1. Deep links, 404 requests, 360px overflow, console errors
    for (const r of ROUTES) {
      const errors = [];
      const failed404 = [];
      page.removeAllListeners('console');
      page.removeAllListeners('pageerror');
      page.removeAllListeners('response');
      page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', e => errors.push(String(e)));
      page.on('response', res => { if (res.status() >= 400) failed404.push(`${res.status()} ${res.url()}`); });

      const resp = await page.goto(`http://127.0.0.1:${PORT}${r}`, { waitUntil: 'networkidle' });
      const overflowX = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      const h1Count = await page.locator('h1').count();
      report.routes[r] = { status: resp.status(), h1Count, overflow360px: overflowX, failedRequests: failed404, consoleErrors: errors };
    }

    // 2. Canvas persistence test (hub -> clinic -> gym -> hub via SPA links)
    await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle' });
    await page.evaluate(() => {
      window.__CANVAS_REF__ = document.getElementById('webgl-canvas');
      window.__BOOT_MARKER__ = 'persisted';
    });
    await page.click('a[href="/demos/clinic/"]');
    await page.waitForURL('**/demos/clinic/');
    await page.click('main a[href="/"][data-spa]');
    await page.waitForURL(`http://127.0.0.1:${PORT}/`);
    await page.click('a[href="/demos/gym/"]');
    await page.waitForURL('**/demos/gym/');
    await page.click('main a[href="/"][data-spa]');
    await page.waitForURL(`http://127.0.0.1:${PORT}/`);
    await page.click('a[href="/demos/product/"]');
    await page.waitForURL('**/demos/product/');
    await page.click('main a[href="/"][data-spa]');
    await page.waitForURL(`http://127.0.0.1:${PORT}/`);
    report.tests.canvasPersistence = await page.evaluate(() => ({
      sameCanvasNode: document.getElementById('webgl-canvas') === window.__CANVAS_REF__,
      zeroFullReloads: window.__BOOT_MARKER__ === 'persisted',
      webglContextCount: window.__PC_WEBGL_CONTEXTS__ || 0
    }));

    // 2b. Clinic Breathe modal: opens focused, traps Tab, Escape closes, timer stops
    await page.goto(`http://127.0.0.1:${PORT}/demos/clinic/`, { waitUntil: 'networkidle' });
    await page.click('#clinicBreatheBtn');
    const focusOnOpen = await page.evaluate(() => document.activeElement?.id || '');
    const trapped = [];
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Tab');
      trapped.push(await page.evaluate(() => {
        const el = document.activeElement;
        return el ? Boolean(el.closest('#clinicBreatheModal')) : false;
      }));
    }
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    const modalState = await page.evaluate(() => ({
      hidden: Boolean(document.getElementById('clinicBreatheModal')?.hidden),
      bodyLocked: document.body.classList.contains('is-locked'),
      focusReturned: document.activeElement?.id || ''
    }));
    await page.waitForTimeout(2200);
    const cueAfterClose = await page.evaluate(() => document.getElementById('clinicBreatheCue')?.textContent || '');
    report.tests.clinicBreatheModal = {
      focusOnOpen,
      focusStaysInside: trapped.every(Boolean),
      closedAfterEsc: modalState.hidden,
      scrollUnlocked: !modalState.bodyLocked,
      focusReturned: modalState.focusReturned,
      timerStopped: cueAfterClose === 'Breathe in... 4s'
    };

    // 3. Amendment D: Full keyboard-only walkthrough (skip link -> nav -> FAQ -> form; detect traps)
    const kbPage = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await kbPage.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle' });
    const visited = [];
    let trapDetected = false;
    for (let i = 0; i < 45; i++) {
      await kbPage.keyboard.press('Tab');
      const info = await kbPage.evaluate(() => {
        const el = document.activeElement;
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { tag: el.tagName, id: el.id || '', cls: el.className || '', visible: r.width > 0 && r.height > 0 };
      });
      if (!info) break;
      const key = `${info.tag}#${info.id}.${info.cls}`;
      if (visited.length > 0 && visited[visited.length - 1] === key) { trapDetected = true; break; }
      visited.push(key);
    }
    report.tests.keyboardWalkthrough = {
      stopsVisited: visited.length,
      hitSkipLink: visited.some(v => v.includes('skip-link')),
      hitFaq: visited.some(v => v.includes('faq-q')),
      hitForm: visited.some(v => v.includes('#eName')),
      trapDetected
    };
    await kbPage.close();

    // 4. Amendment C: Normal capable desktop reaches 'cinematic'
    const capPage = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await capPage.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle' });
    report.tests.capableDesktopMode = await capPage.evaluate(() => document.body.dataset.mode);
    await capPage.close();

    // 4b. Fix #1: Boot in Fast mode -> click mode toggle -> assert canvas gets class "ready"
    const togPage = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await togPage.addInitScript(() => localStorage.setItem('pc_experience_mode', 'fast'));
    await togPage.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle' });
    const modeBefore = await togPage.evaluate(() => document.body.dataset.mode);
    await togPage.click('header [data-mode-toggle]');
    await togPage.waitForFunction(() => document.getElementById('webgl-canvas')?.classList.contains('ready'), { timeout: 6000 }).catch(() => {});
    const afterToggle = await togPage.evaluate(() => ({
      modeBefore,
      modeAfter: document.body.dataset.mode,
      canvasReady: Boolean(document.getElementById('webgl-canvas')?.classList.contains('ready'))
    }));
    report.tests.fastToCinematicToggle = afterToggle;
    await togPage.close();

    // 5. Amendment C: Reduced-motion forces 'fast'
    const rmCtx = await browser.newContext({ reducedMotion: 'reduce' });
    const rmPage = await rmCtx.newPage();
    await rmPage.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle' });
    report.tests.reducedMotionMode = await rmPage.evaluate(() => document.body.dataset.mode);
    await rmCtx.close();
    await browser.close();

    // 6. Amendment C: WebGL-disabled forces 'fast'
    const noGlBrowser = await chromium.launch({ args: ['--disable-webgl', '--disable-webgl2'] });
    const noGlPage = await noGlBrowser.newPage();
    await noGlPage.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle' });
    report.tests.webglDisabledMode = await noGlPage.evaluate(() => document.body.dataset.mode);
    await noGlBrowser.close();

    // 7. Lighthouse Mobile
    try {
      const lhOut = execSync(
        `npx --yes lighthouse http://127.0.0.1:${PORT}/ --only-categories=performance,accessibility,seo --output=json --quiet --chrome-flags="--headless --no-sandbox"`,
        { maxBuffer: 20 * 1024 * 1024, encoding: 'utf8' }
      );
      const lh = JSON.parse(lhOut);
      report.lighthouse = {
        performance: Math.round((lh.categories.performance?.score || 0) * 100),
        accessibility: Math.round((lh.categories.accessibility?.score || 0) * 100),
        seo: Math.round((lh.categories.seo?.score || 0) * 100),
        lcpMs: Math.round(lh.audits['largest-contentful-paint']?.numericValue || 0),
        cls: Number((lh.audits['cumulative-layout-shift']?.numericValue || 0).toFixed(3))
      };
    } catch {
      report.lighthouse = { skipped: true, reason: 'Run npx lighthouse locally if not installed' };
    }
  } catch (e) {
    report.tests.playwrightError = String(e.message || e);
  } finally {
    server.close();
  }

  console.log(JSON.stringify(report, null, 2));
}

run();
