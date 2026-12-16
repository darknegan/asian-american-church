import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const ARTIFACTS = '/opt/cursor/artifacts/gcc-restyle';

const TYPOGRAPHY_SELECTORS = {
  heading: '#beliefs-heading',
  intro: '.beliefs-section__intro',
  itemTitle: '.accordion__item:first-child .accordion__title',
  bodyText: '.accordion__item--open .accordion__body',
  chip: '.accordion__item--open .scripture',
};

const TYPO_PROPS = ['fontFamily', 'fontSize', 'lineHeight', 'fontWeight', 'color'];

async function startServer(distDir, port) {
  return new Promise((resolve, reject) => {
    const baseUrl = `http://127.0.0.1:${port}`;
    const child = spawn(
      'npx',
      ['http-server', distDir, '-p', String(port), '-c-1', '-P', `${baseUrl}/?`],
      { stdio: ['ignore', 'pipe', 'pipe'] },
    );
    child.stdout.on('data', (chunk) => {
      const text = chunk.toString();
      if (text.includes('Available on')) {
        resolve({ child, baseUrl });
      }
    });
    child.stderr.on('data', (c) => process.stderr.write(c));
    child.on('error', reject);
    setTimeout(() => reject(new Error('http-server timeout')), 20000);
  });
}

async function readTypography(page) {
  return page.evaluate(
    ({ selectors, props }) => {
      const out = {};
      for (const [key, sel] of Object.entries(selectors)) {
        const el = document.querySelector(sel);
        if (!el) {
          out[key] = null;
          continue;
        }
        const cs = getComputedStyle(el);
        out[key] = Object.fromEntries(props.map((p) => [p, cs[p]]));
      }
      return out;
    },
    { selectors: TYPOGRAPHY_SELECTORS, props: TYPO_PROPS },
  );
}

async function captureState(page, label, state, viewport, outDir) {
  const section = page.locator('.beliefs-section');
  await section.waitFor({ state: 'visible' });

  if (state === 'all-collapsed') {
    const openTrigger = page.locator('.accordion__item--open .accordion__trigger');
    if ((await openTrigger.count()) > 0) {
      await openTrigger.first().click();
      await page.mouse.click(8, 8);
    }
  } else if (state === 'item02-expanded') {
    await page.locator('#belief-trigger-02').click();
    await page.mouse.click(8, 8);
    await page.locator('.accordion__item--open').first().waitFor({ state: 'visible' });
  }

  const vp = viewport === 390 ? '390' : '1440';
  const shot = path.join(outDir, `faith-${label}-${state}-${vp}.png`);
  await section.screenshot({ path: shot });

  return readTypography(page);
}

async function runLabel(distDir, label, port) {
  const outDir = ARTIFACTS;
  await mkdir(outDir, { recursive: true });
  const { child, baseUrl } = await startServer(distDir, port);
  const browser = await chromium.launch();
  const results = { label, typography: {} };

  try {
    for (const viewport of [1440, 390]) {
      const context = await browser.newContext({
        viewport: { width: viewport, height: viewport === 390 ? 844 : 900 },
      });
      const page = await context.newPage();
      await page.goto(`${baseUrl}/about`, { waitUntil: 'domcontentloaded' });
      await page.locator('.beliefs-section').waitFor({ state: 'visible' });

      for (const state of ['default', 'all-collapsed', 'item02-expanded']) {
        if (state !== 'default') {
          await page.reload({ waitUntil: 'domcontentloaded' });
          await page.locator('.beliefs-section').waitFor({ state: 'visible' });
        }
        const key = `${viewport}-${state}`;
        results.typography[key] = await captureState(page, label, state, viewport, outDir);
      }
      await context.close();
    }
  } finally {
    await browser.close();
    child.kill('SIGTERM');
  }

  await writeFile(path.join(outDir, `faith-typography-${label}.json`), JSON.stringify(results, null, 2));
  return results;
}

function diffTypography(master, branch) {
  const diffs = [];
  for (const key of Object.keys(master.typography)) {
    const m = master.typography[key];
    const b = branch.typography[key];
    for (const el of Object.keys(TYPOGRAPHY_SELECTORS)) {
      for (const prop of TYPO_PROPS) {
        const mv = m?.[el]?.[prop] ?? null;
        const bv = b?.[el]?.[prop] ?? null;
        if (mv !== bv) {
          diffs.push({ viewportState: key, element: el, property: prop, master: mv, branch: bv });
        }
      }
    }
  }
  return diffs;
}

const mode = process.argv[2] ?? 'both';
const masterDist = '/tmp/aac-master-faith/dist/asian-american-church/browser';
const branchDist = '/agent/repos/asian-american-church/dist/asian-american-church/browser';

if (mode === 'master' || mode === 'both') {
  await runLabel(masterDist, 'master', 4173);
}
if (mode === 'branch' || mode === 'both') {
  await runLabel(branchDist, 'branch', 4175);
}
if (mode === 'both') {
  const fs = await import('node:fs/promises');
  const master = JSON.parse(await fs.readFile(`${ARTIFACTS}/faith-typography-master.json`, 'utf8'));
  const branch = JSON.parse(await fs.readFile(`${ARTIFACTS}/faith-typography-branch.json`, 'utf8'));
  const diffs = diffTypography(master, branch);
  const report = {
    typographyDifferences: diffs,
    summary:
      diffs.length === 0
        ? 'Typography matches on all sampled elements at 1440 and 390 (default, all-collapsed, item02-expanded).'
        : `${diffs.length} typography difference(s).`,
  };
  await writeFile(`${ARTIFACTS}/faith-typography-diff.json`, JSON.stringify(report, null, 2));
  console.log(report.summary);
}