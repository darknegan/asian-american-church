import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const DIST = '/agent/repos/asian-american-church/dist/asian-american-church/browser';
const ROUTES = ['/', '/about', '/leadership', '/events'];

async function startServer(port) {
  const baseUrl = `http://127.0.0.1:${port}`;
  const child = spawn(
    'npx',
    ['http-server', DIST, '-p', String(port), '-c-1', '-P', `${baseUrl}/?`],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );
  await new Promise((resolve, reject) => {
    child.stdout.on('data', (chunk) => {
      if (chunk.toString().includes('Available on')) {
        resolve();
      }
    });
    child.on('error', reject);
    setTimeout(() => reject(new Error('server timeout')), 20000);
  });
  return { child, baseUrl };
}

const viewports = [
  { w: 1440, h: 900 },
  { w: 768, h: 900 },
  { w: 390, h: 844 },
];

const browser = await chromium.launch();
const { child, baseUrl } = await startServer(4180);

let failures = 0;

try {
  for (const vp of viewports) {
    const context = await browser.newContext({ viewport: { width: vp.w, height: vp.h } });
    const page = await context.newPage();

    for (const route of ROUTES) {
      await page.goto(`${baseUrl}${route}`, { waitUntil: 'domcontentloaded' });
      const issues = await page.evaluate(() => {
        const bad = [];
        for (const heading of document.querySelectorAll('.gcc-section-title')) {
          const hRect = heading.getBoundingClientRect();
          const afterBottom = hRect.bottom;
          let next = heading.nextElementSibling;
          if (!next) {
            const parent = heading.parentElement;
            next = parent?.nextElementSibling ?? null;
          }
          if (!next) {
            continue;
          }
          const nRect = next.getBoundingClientRect();
          const gap = nRect.top - afterBottom;
          if (gap < 4) {
            bad.push({
              id: heading.id,
              gapPx: Math.round(gap * 100) / 100,
              text: heading.textContent?.trim(),
            });
          }
        }
        return bad;
      });
      if (issues.length) {
        failures += issues.length;
        console.error(`${vp.w} ${route}:`, issues);
      }
    }
    await context.close();
  }
} finally {
  await browser.close();
  child.kill('SIGTERM');
}

if (failures) {
  console.error(`FAIL: ${failures} title/body clearance issue(s)`);
  process.exit(1);
}
console.log('OK: gcc-section-title clearance at 1440, 768, 390 on all routes');