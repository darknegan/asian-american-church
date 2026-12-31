import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const outDir = '/cursor/stores/bot/gcc-events-redesign/build';
const baseUrl = process.env.EVENTS_BASE_URL ?? 'http://127.0.0.1:4200';

async function capture(page, name, width) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`${baseUrl}/events`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width, height: Math.min(height, 16000) });
  await page.screenshot({
    path: path.join(outDir, name),
    fullPage: true,
  });
}

const browser = await chromium.launch();
const context = await browser.newContext();
const page = await context.newPage();

await mkdir(outDir, { recursive: true });

await capture(page, 'build-1440.png', 1440);
await capture(page, 'build-390.png', 390);

await page.setViewportSize({ width: 390, height: 900 });
await page.goto(`${baseUrl}/events`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1000);
const prevBtn = page.getByRole('button', { name: /Previous month/i });
if (await prevBtn.isVisible()) {
  await prevBtn.click();
  await page.waitForTimeout(2000);
}
await page.setViewportSize({
  width: 390,
  height: Math.min(
    await page.evaluate(() => document.documentElement.scrollHeight),
    8000,
  ),
});
await page.screenshot({
  path: path.join(outDir, 'build-empty-dec-390.png'),
  fullPage: true,
});

await context.close();
const pastContext = await browser.newContext();
await pastContext.clock.install({ time: new Date('2027-01-15T18:00:00-06:00') });
const pastPage = await pastContext.newPage();
await pastPage.setViewportSize({ width: 1440, height: 900 });
await pastPage.goto(`${baseUrl}/events`, { waitUntil: 'networkidle' });
await pastPage.waitForTimeout(1500);
const pastSummary = pastPage.locator('details.past summary');
if (await pastSummary.count()) {
  await pastSummary.click();
  await pastPage.waitForTimeout(500);
}
const pastHeight = await pastPage.evaluate(() => document.documentElement.scrollHeight);
await pastPage.setViewportSize({ width: 1440, height: Math.min(pastHeight, 16000) });
await pastPage.screenshot({
  path: path.join(outDir, 'build-past-expanded-1440.png'),
  fullPage: true,
});

await browser.close();
console.log('Screenshots saved to', outDir);