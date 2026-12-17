import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const ARTIFACTS = '/opt/cursor/artifacts';
const BASE_URL = process.env.EVENTS_CAPTURE_BASE_URL ?? 'http://127.0.0.1:8787';

async function waitForEventsLoaded(page) {
  await page.locator('.hero-tools__count').filter({ hasNotText: 'Loading' }).first().waitFor({
    state: 'visible',
    timeout: 30000,
  });
}

async function main() {
  await mkdir(ARTIFACTS, { recursive: true });
  const errors = [];
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const page = await context.newPage();

  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('requestfailed', (req) => {
    const url = req.url();
    if (url.includes('planningcenteronline.com')) {
      return;
    }
    errors.push(`requestfailed: ${url} — ${req.failure()?.errorText ?? ''}`);
  });

  for (const { name, width, height } of [
    { name: 'events-1440x900', width: 1440, height: 900 },
    { name: 'events-390x844', width: 390, height: 844 },
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto(`${BASE_URL}/events`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await waitForEventsLoaded(page);
    await page.locator('.featured__title').first().waitFor({ state: 'visible', timeout: 30000 });
    const footerLogo = page.locator('.footer__logo');
    await footerLogo.scrollIntoViewIfNeeded();
    await footerLogo.waitFor({ state: 'visible', timeout: 10000 });
    const logoOk = await footerLogo.evaluate((img) => {
      const el = img;
      return el instanceof HTMLImageElement && el.complete && el.naturalWidth > 0;
    });
    if (!logoOk) {
      errors.push('footer logo did not load');
    }
    await page.screenshot({
      path: path.join(ARTIFACTS, `${name}.png`),
      fullPage: true,
    });
  }

  await browser.close();

  if (errors.length) {
    console.error('Capture completed with errors:');
    for (const e of errors) console.error(e);
    process.exit(1);
  }
  console.log('Capture OK — no console or network failures detected.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});