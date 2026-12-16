import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const ARTIFACTS = '/opt/cursor/artifacts/gcc-restyle';
const FAITH_SELECTORS = [
  '.beliefs-section',
  '.beliefs-section .gc-container',
  '#beliefs-heading',
  '.beliefs-section__intro',
  '.accordion',
  '.accordion__item:first-child',
  '.accordion__trigger',
  '.accordion__item--open .accordion__panel-inner',
  '.scripture',
];

const PROPS = [
  'display',
  'position',
  'width',
  'maxWidth',
  'padding',
  'margin',
  'fontFamily',
  'fontSize',
  'fontWeight',
  'lineHeight',
  'letterSpacing',
  'color',
  'backgroundColor',
  'border',
  'gridTemplateColumns',
  'gap',
  'outline',
  'opacity',
  'visibility',
  'transform',
];

async function startServer(distDir, port) {
  return new Promise((resolve, reject) => {
    const baseUrl = `http://127.0.0.1:${port}`;
    const child = spawn(
      'npx',
      ['http-server', distDir, '-p', String(port), '-c-1', '-P', `${baseUrl}/?`],
      { stdio: ['ignore', 'pipe', 'pipe'], cwd: process.cwd() },
    );
    child.stdout.on('data', (chunk) => {
      const text = chunk.toString();
      if (text.includes('Hit CTRL-C') || text.includes('Available on')) {
        resolve({ child, baseUrl });
      }
    });
    child.stderr.on('data', (chunk) => {
      process.stderr.write(chunk);
    });
    child.on('error', reject);
    setTimeout(() => reject(new Error('Server start timeout')), 15000);
  });
}

async function captureFaith(page, label, outDir) {
  await page.goto(`${page._baseUrl}/about`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  const section = page.locator('.about-faith-preserve, .beliefs-section').first();
  await section.waitFor({ state: 'visible' });

  const closedShot = path.join(outDir, `faith-section-${label}-closed.png`);
  await section.screenshot({ path: closedShot });

  const firstTrigger = page.locator('.accordion__trigger').first();
  await firstTrigger.click();
  await firstTrigger.blur();
  await page.locator('.accordion__item--open').first().waitFor({ state: 'visible' });
  const openShot = path.join(outDir, `faith-section-${label}-open.png`);
  await section.screenshot({ path: openShot });

  const payload = await page.evaluate(
    ({ selectors, props }) => {
      const result = {};
      for (const sel of selectors) {
        const el = document.querySelector(sel);
        if (!el) {
          result[sel] = null;
          continue;
        }
        const cs = getComputedStyle(el);
        const styles = {};
        for (const p of props) {
          styles[p] = cs[p];
        }
        result[sel] = { outerHTML: el.outerHTML.slice(0, 500), styles };
      }
      const root = document.querySelector('.beliefs-section');
      return {
        sectionOuterHTML: root?.outerHTML ?? null,
        elements: result,
      };
    },
    { selectors: FAITH_SELECTORS, props: PROPS },
  );

  await writeFile(
    path.join(outDir, `faith-computed-${label}.json`),
    JSON.stringify(payload, null, 2),
  );
}

async function capturePages(browser, baseUrl, label, outDir) {
  const viewports = [
    { name: '1440x900', width: 1440, height: 900 },
    { name: '390x844', width: 390, height: 844 },
  ];
  const routes = ['/', '/about', '/leadership', '/events'];

  for (const vp of viewports) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const page = await context.newPage();
    page._baseUrl = baseUrl;

    for (const route of routes) {
      const failed = [];
      page.on('response', (res) => {
        const url = res.url();
        if (res.status() >= 400 && url.startsWith(baseUrl)) {
          failed.push(`${res.status()} ${url}`);
        }
      });

      await page.goto(`${baseUrl}${route}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
      if (route === '/leadership') {
        await page.locator('h1').first().waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
      }
      const safeRoute = route === '/' ? 'home' : route.slice(1);
      await page.screenshot({
        path: path.join(outDir, `${label}-${safeRoute}-${vp.name}.png`),
        fullPage: true,
      });

      await writeFile(
        path.join(outDir, `network-${label}-${safeRoute}-${vp.name}.json`),
        JSON.stringify({ failed }, null, 2),
      );
    }
    await context.close();
  }
}

async function runCapture(distDir, label) {
  const outDir = ARTIFACTS;
  await mkdir(outDir, { recursive: true });
  const port = label === 'master' ? 4173 : 4175;
  const { child, baseUrl } = await startServer(distDir, port);
  const browser = await chromium.launch();

  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    page._baseUrl = baseUrl;
    await captureFaith(page, label, outDir);
    await context.close();

    if (!process.argv.includes('--faith-only')) {
      await capturePages(browser, baseUrl, label, outDir);
    }
  } finally {
    await browser.close();
    child.kill('SIGTERM');
  }
}

const mode = process.argv[2];
const dist =
  mode === 'master'
    ? '/tmp/aac-master-faith/dist/asian-american-church/browser'
    : '/agent/repos/asian-american-church/dist/asian-american-church/browser';

await runCapture(dist, mode === 'master' ? 'master' : 'branch');
console.log('Captured', mode, 'to', ARTIFACTS);