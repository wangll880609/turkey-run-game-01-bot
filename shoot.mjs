// Capture the four screenshots of Gobble Dash: real renders of the game's
// own code in a headless browser, no edits afterwards.
//
//   node shoot.mjs
//
// Serves game/ on a local port, opens each ?shot= scene from shots.json in
// headless Chromium, waits for window.__shotReady, and saves a JPEG. Prints
// every page error and console error it saw, so a bad frame fails loudly.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';

const BOT = '/home/hatch/workspace/makefun/turkey-run-game-01-bot';
const server = spawn('node', ['serve.ts', '--port', '8084'], { cwd: BOT, stdio: 'pipe' });
await new Promise((r) => setTimeout(r, 1200));
const shots = JSON.parse(readFileSync(`${BOT}/shots.json`, 'utf8'));
const errors = [];
const requests = [];
const browser = await chromium.launch({
  executablePath: '/home/hatch/.cache/ms-playwright/chromium-1187/chrome-linux/chrome',
  args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  for (const { name, query } of shots) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    page.on('pageerror', (e) => errors.push(`${name}: ${e.message.slice(0, 300)}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`${name} console: ${m.text().slice(0, 300)}`); });
    page.on('request', (req) => { if (!req.url().startsWith('http://localhost:8084/')) requests.push(`${name}: ${req.url()}`); });
    await page.goto(`http://localhost:8084/${query}`, { waitUntil: 'networkidle' });
    try {
      await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 15000 });
    } catch {
      errors.push(`${name}: __shotReady never set`);
    }
    await page.screenshot({ path: `${BOT}/screenshots/${name}`, type: 'jpeg', quality: 82 });
    const st = statSync(`${BOT}/screenshots/${name}`);
    console.log(name, (st.size / 1024).toFixed(1) + ' KiB');
    await page.close();
  }
  console.log('errors:', JSON.stringify(errors));
  console.log('external requests:', JSON.stringify(requests));
} finally {
  await browser.close();
  server.kill();
}
