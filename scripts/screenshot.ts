/**
 * Usage: npm run shot -- <url> [name] [--mobile]
 * Saves screenshots/<name>.png. Used after each visual stage to review the scene.
 */
import { chromium, devices } from 'playwright';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2);
const mobile = args.includes('--mobile');
const [url = 'http://localhost:5173', name = 'shot'] = args.filter((a) => !a.startsWith('--'));

mkdirSync('screenshots', { recursive: true });
// Playwright's bundled Chromium download is geo-blocked here, so use the system Edge.
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const context = await browser.newContext(
  mobile ? { ...devices['Pixel 7'] } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
);
const page = await context.newPage();
const errors: string[] = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(3000);
const file = `screenshots/${name}${mobile ? '-mobile' : ''}.png`;
await page.screenshot({ path: file });
await browser.close();
console.log(`saved ${file}`);
if (errors.length) {
  console.log('page errors:\n' + errors.join('\n'));
  process.exitCode = 1;
}
