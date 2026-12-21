import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const DIST = path.join(process.cwd(), 'dist');
const SHOTS = path.join(process.cwd(), 'shots');
const PORT = 4181;
const ROUTES = [
  { name: 'hub', path: '/' },
  { name: 'clinic', path: '/demos/clinic/' },
  { name: 'gym', path: '/demos/gym/' },
  { name: 'product', path: '/demos/product/' },
  { name: 'portfolio', path: '/portfolio/' }
];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.svg': 'image/svg+xml'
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
  fs.mkdirSync(SHOTS, { recursive: true });
  const server = await startServer();
  try {
    const { chromium } = await import('playwright');
    const browser = await chromium.launch();
    for (const vp of [{ tag: 'desktop', width: 1280, height: 800 }, { tag: 'mobile360', width: 360, height: 800 }]) {
      const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
      for (const r of ROUTES) {
        await page.goto(`http://127.0.0.1:${PORT}${r.path}`, { waitUntil: 'networkidle' });
        const out = path.join(SHOTS, `${r.name}_${vp.tag}.png`);
        await page.screenshot({ path: out, fullPage: true });
        console.log('[shots] saved', path.relative(process.cwd(), out));
      }
      await page.close();
    }
    await browser.close();
  } finally {
    server.close();
  }
}

run();
