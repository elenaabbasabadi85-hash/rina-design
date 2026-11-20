/**
 * Plays one scenario through the real 3D UI (canvas clicks, typing, form) and saves screenshots.
 * Usage: npm run walk -- [baseUrl] [scenarioIndex] [atrium|classic]
 *   baseUrl defaults to http://localhost:4173 (npm run preview); room defaults to the atrium
 *   Atrium: also saves one screenshot per stop (stop-s1 … stop-s6) and the look-up view.
 *   Ends with the class scenario: the done screen's link opens /admin in a new tab → login, the request, email, CSV, rates, clear.
 * Uses system Edge (Playwright's Chromium download is geo-blocked here) on the real GPU (D3D11; on the
 * Surface that is the target HD 620). WALK_GL=swiftshader falls back to CPU WebGL (~1 fps, slow but works anywhere).
 */
import { chromium, type Page } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

type Answers = Record<string, unknown>;
type CountersValue = { counts: Record<string, number>; toggles: Record<string, boolean> };
type LocationValue = { kind: 'tehran'; district: number } | { kind: 'province'; province: string; city: string };
type PointsValue = Record<string, number>;
type FlowState = { stage: string; answers: Answers; step: number; tier?: string };

const [base = 'http://localhost:4173', idx = '0', room = 'atrium'] = process.argv.slice(2);
const ATRIUM = room !== 'classic';
const scenarios = JSON.parse(readFileSync('tests/scenarios.json', 'utf8')) as { name: string; answers: Answers; expect: { persona: string } }[];
const sc = scenarios[Number(idx)]!;
const OUT = `screenshots/walk-s${Number(idx) + 1}${ATRIUM ? '' : '-classic'}`;
mkdirSync(OUT, { recursive: true });

/** Free text typed at D2 when the scenario has none, so the walk also covers the chips (phase 4) */
const DEMO_NOTE = 'کتابخانه‌ی چوبی پدربزرگ حتماً بماند. نور زیاد و گیاه می‌خواهم، فضای سرد و شلوغ نباشد.';

const fa = (n: number) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]!);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
type Pt = { x: number; y: number } | null;

const SWIFT = process.env.WALK_GL === 'swiftshader';
const browser = await chromium.launch({
  channel: 'msedge',
  args: SWIFT ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
});
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
const page = await context.newPage();
/** Without OPENROUTER_API_KEY the keyword analysis is what the page shows; api/analyze-text is asked at most once */
let analyzeCalls = 0;
page.on('request', (r) => void (r.url().includes('/api/analyze-text') && analyzeCalls++));
const errors: string[] = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

const state = () => page.evaluate(() => {
  const s = (globalThis as any).__rina.flow.getState();
  return { stage: s.stage, answers: s.answers, step: s.step, tier: s.tier };
}) as Promise<Pick<FlowState, 'stage' | 'answers' | 'step' | 'tier'>>;

async function screenOf(label: string, u = 0.5, v = 0.5): Promise<Pt> {
  return page.evaluate(([l, uu, vv]) => (globalThis as any).__rina.screenOf(l, uu, vv), [label, u, v] as const);
}

/** Atrium: wait until the walk between stops has finished (panels are hidden while walking). */
async function idle() {
  if (!ATRIUM) return;
  await page.waitForFunction(() => !(globalThis as any).__rina.atrium.getState().walking, null, { timeout: 20000 });
}

/** Screenshot of each atrium stop, the first time the client stands there. */
const stopsTaken = new Set<string>();
async function stopShot(note = '') {
  if (!ATRIUM) return;
  await idle();
  const id = (await page.evaluate(() => 's' + ((globalThis as any).__rina.atrium.getState().shown + 1))) as string;
  if (stopsTaken.has(id)) return;
  stopsTaken.add(id);
  await shot(`stop-${id}${note ? '-' + note : ''}`);
}

/** Click a point on a 3D panel (re-projects after moving the mouse, in case the camera moved). */
async function click(label: string, u = 0.5, v = 0.5) {
  let p: Pt = null;
  await idle();
  for (let wait = 0; !(p = await screenOf(label, u, v)) && wait < 40; wait++) await sleep(150); // station may still be arriving
  for (let i = 0; i < 3; i++) {
    p = await screenOf(label, u, v);
    if (!p) throw new Error(`panel not found: ${label}`);
    if (p.x < 0 || p.y < 0 || p.x > 1440 || p.y > 900) throw new Error(`panel off-screen: ${label}`);
    await page.mouse.move(p.x, p.y);
    await sleep(80);
  }
  await page.mouse.click(p!.x, p!.y);
  await sleep(120);
}

const shotTaken = new Set<string>();
async function shot(name: string) {
  await sleep(400);
  await page.screenshot({ path: `${OUT}/${name}.png`, timeout: SWIFT ? 180000 : 30000 });
  console.log(`  📸 ${name}`);
}

console.log(`▶ ${sc.name}`);
await page.goto(`${base}/?debug${ATRIUM ? '' : '&room=classic'}#space`, { waitUntil: 'networkidle' });
await page.evaluate(() => ['rina.leads', 'rina.rates'].forEach((k) => localStorage.removeItem(k)));
await page.waitForFunction(() => (globalThis as any).__rina?.screenOf && (globalThis as any).__rina.ui.getState().panoReady && (globalThis as any).__rina.ui.getState().fontsReady, null, { timeout: 30000 });
await page.evaluate(() => sessionStorage.clear());
await sleep(1500);
await shot('01-welcome');
await stopShot('welcome');
if (ATRIUM) {
  // look up: oculus and the tree crown
  await page.getByRole('button', { name: /نگاه به بالا|Look up/ }).click();
  await sleep(2500);
  await shot('stop-s1-lookup');
  await page.getByRole('button', { name: /نگاه به بالا|Look up/ }).click();
  await sleep(2000);
}

await click('start');
await sleep(1500);

for (let guard = 0; guard < 60; guard++) {
  const s = await state();
  if (s.stage !== 'questions') break;
  const q = (await page.evaluate(() => (globalThis as any).__rina.current())) as { id: string; type: string; optional?: boolean };
  const want = sc.answers[q.id] ?? (q.id === 'D2' ? DEMO_NOTE : undefined);
  await stopShot(q.id);
  // WALK_ALL_PAIRS=1: one screenshot per image pair (e.g. to check the class photos)
  if (!shotTaken.has(q.type) || (process.env.WALK_ALL_PAIRS === '1' && q.type === 'pair')) {
    shotTaken.add(q.type);
    await shot(`q-${q.type}-${q.id}`);
  }
  switch (q.type) {
    case 'single':
      await click(`option:${want as string}`);
      break;
    case 'pair':
      await click(`pair:${want as string}`);
      break;
    case 'palette':
      // the material board shows the palette's materials; choosing no longer advances on its own
      await click(`palette:${want as string}`);
      await sleep(400);
      if (!shotTaken.has('palette-chosen')) {
        shotTaken.add('palette-chosen');
        await shot(`q-palette-${q.id}-chosen`);
      }
      await click('continue');
      break;
    case 'multi':
      for (const o of want as string[]) await click(`option:${o}`);
      await click('continue');
      break;
    case 'number':
    case 'text':
      if (want === undefined) {
        await page.getByRole('button', { name: /رد کردن|Skip/ }).click();
      } else {
        const box = page.getByLabel(/پاسخ شما|Your answer/);
        await box.fill(typeof want === 'number' ? fa(want) : String(want));
        await box.press('Enter');
      }
      break;
    case 'location': {
      const loc = want as LocationValue;
      await click(`option:${loc.kind}`);
      await sleep(300);
      if (loc.kind === 'tehran') {
        await shot('q-location-districts');
        const W = 3.0 * 260, H = 1.25 * 260, cellW = (W - 80) / 11;
        const i = loc.district - 1, r = Math.floor(i / 11), c = i % 11;
        const x = W - 40 - (c + 1) * cellW + 4, y = H * 0.36 + r * H * 0.3;
        await click('districts', (x + (cellW - 8) / 2) / W, (y + H * 0.12) / H);
      } else {
        await page.getByLabel(/استان|Province/).fill(loc.province);
        await page.getByLabel(/شهر|City/).fill(loc.city);
        await page.getByLabel(/شهر|City/).press('Enter');
      }
      break;
    }
    case 'counters': {
      const v = want as CountersValue;
      const H = 1.42 * 260, W = 2.5 * 260;
      const counters = ['adults', 'teens', 'children', 'seniors'];
      for (const [i, c] of counters.entries()) {
        const target = v.counts[c] ?? 0;
        const start = c === 'adults' ? 1 : 0;
        const cy = H * 0.14 + i * H * 0.15;
        const [x, n] = target >= start ? [210, target - start] : [90, start - target];
        for (let k = 0; k < n; k++) await click('counters', x / W, cy / H);
      }
      for (const [i, tg] of ['pet', 'accessibility'].entries()) {
        if (v.toggles[tg]) await click('counters', (W * (0.72 - i * 0.44)) / W, 0.8);
      }
      await shot('q-counters-filled');
      await click('continue');
      break;
    }
    case 'points': {
      const v = want as PointsValue;
      const H = 1.42 * 260, W = 2.5 * 260;
      const items = Object.keys(v);
      for (const [i, it] of items.entries()) {
        const cy = H * 0.15 + i * H * 0.17;
        for (let k = 0; k < (v[it] ?? 0); k++) await click('points', 250 / W, cy / H);
      }
      await shot('q-points-filled');
      await click('continue');
      break;
    }
  }
  await sleep(700);
  const after = await state();
  if (after.stage === 'questions' && after.step === s.step && JSON.stringify(after.answers[q.id]) !== JSON.stringify(want) && want !== undefined) {
    throw new Error(`question ${q.id} (${q.type}) did not accept ${JSON.stringify(want)}; stored ${JSON.stringify(after.answers[q.id])}`);
  }
}

const s = await state();
console.log(`  stage: ${s.stage}`);
if (s.stage !== 'brief') throw new Error(`expected brief, got ${s.stage}`);
await sleep(1500);
await stopShot('brief');

// phase 4: «برداشت من از متن شما» — chips from the free text, each removable
{
  type Analysis = { source: string; removed: string[]; result: { adjustments: { axis: string; delta: number; quote: string }[] } };
  const analysis = () => page.evaluate(() => (globalThis as any).__rina.flow.getState().analysis) as Promise<Analysis | undefined>;
  const vector = () => page.evaluate(() => (globalThis as any).__rina.briefVector()) as Promise<Record<string, number>>;
  const chips = page.getByTestId('insights');
  await chips.getByRole('listitem').first().waitFor({ timeout: 25000 });
  const a = (await analysis())!;
  const total = await chips.getByRole('listitem').count();
  console.log(`  free-text analysis: source = ${a.source}, ${total} chip(s), api calls = ${analyzeCalls}`);
  if (a.source !== 'keywords' || analyzeCalls > 1) throw new Error('expected the keyword analysis and at most one call to api/analyze-text');
  if (!a.result.adjustments.length) throw new Error('the free text produced no axis chips');
  await shot('10-brief'); // the brief with its chips
  await chips.screenshot({ path: `${OUT}/10a-brief-chips.png` });
  console.log('  📸 10a-brief-chips');

  const first = a.result.adjustments[0]!;
  const before = await vector();
  await chips.getByRole('listitem').first().getByRole('button').click();
  await sleep(600);
  const after = await vector();
  if ((await chips.getByRole('listitem').count()) !== total - 1) throw new Error('chip was not removed');
  if (after[first.axis] !== before[first.axis]! - Math.sign(first.delta) * Math.min(2, Math.abs(first.delta))) throw new Error(`removing «${first.quote}» did not take its effect out of the brief (${first.axis}: ${before[first.axis]} → ${after[first.axis]})`);
  console.log(`  removed «${first.quote}»: ${first.axis} ${before[first.axis]} → ${after[first.axis]}`);
  await shot('10c-brief-chip-removed');
  // the removed chip stays removed: the office sees it struck through in the email and the admin panel
}

await click('see-portfolio');
await sleep(1600);
await shot('10b-portfolio');
await click('frame:0');
await sleep(1500);
await shot('11-zoom');
await page.keyboard.press('Escape');
await sleep(1200);

await click('back-to-brief');
await sleep(1600);
await click('to-estimate');
await sleep(1800);
await stopShot('estimate');
await shot('12-estimate');
await click('tier:luxury');
await sleep(300);
if ((await state()).tier !== 'luxury') throw new Error('tier click not applied');
await shot('13-estimate-luxury');

await click('register');
await sleep(500);
await shot('14-form');
await page.getByLabel(/نام و نام خانوادگی|Full name/).fill('الینا آزمایشی');
await page.getByLabel(/شماره موبایل|Mobile number/).fill('۰۹۱۲۱۲۳۴۵۶۷');
await page.getByRole('checkbox').check();
await page.getByRole('button', { name: /^ارسال$|^Send$/ }).click();
// phase 3: no database / email — the request is saved in localStorage and the manager email is previewed
await page.getByRole('dialog', { name: /پیش‌نمایش ایمیل مدیر|Manager email preview/ }).waitFor({ timeout: 10000 });
await page.getByText(/نسخه نمایشی: ایمیل ارسال نشد|Demo version: email not sent/).waitFor();
await sleep(600);
await shot('15-email-preview');
{
  // the whole email (the preview scrolls inside its frame): full-height image + the HTML itself
  const html = (await page.locator('iframe[srcdoc]').getAttribute('srcdoc'))!;
  writeFileSync(`${OUT}/15b-manager-email.html`, html);
  const mail = await context.newPage();
  await mail.setViewportSize({ width: 700, height: 900 });
  await mail.setContent(html);
  await mail.screenshot({ path: `${OUT}/15b-manager-email.png`, fullPage: true });
  await mail.close();
  console.log('  📸 15b-manager-email (full)');
}
const stored = (await page.evaluate("JSON.parse(localStorage.getItem('rina.leads') || '[]')")) as { contact: { name: string; mobile: string } }[];
console.log(`  stored leads: ${stored.length} (${stored[0]?.contact.name}, ${stored[0]?.contact.mobile})`);
if (stored.length !== 1 || stored[0]!.contact.mobile !== '09121234567') throw new Error('lead not stored in localStorage');
await page.getByRole('button', { name: /^ادامه$|^Continue$/ }).click();
await sleep(400);
await shot('16-done');
const end = await state();
if (ATRIUM && stopsTaken.size !== 6) {
  console.log(`  stops seen: ${[...stopsTaken].join(', ')}`);
  process.exitCode = 1;
}
console.log(`  final stage: ${end.stage}`);

// ---- phase 5: the class scenario — the office opens /admin (link on the done screen, new tab) and sees the request
{
  const [admin] = await Promise.all([context.waitForEvent('page'), page.getByRole('link', { name: /پنل مدیر|admin panel/i }).click()]);
  admin.on('pageerror', (e) => errors.push(`admin: ${e.message}`));
  admin.on('console', (m) => m.type() === 'error' && errors.push(`admin: ${m.text()}`));
  await admin.waitForLoadState('networkidle');
  const adminShot = async (name: string, fullPage = false) => {
    await sleep(300);
    await admin.screenshot({ path: `${OUT}/${name}.png`, fullPage });
    console.log(`  📸 ${name}`);
  };
  if (new URL(admin.url()).pathname !== '/admin') throw new Error(`admin link opened ${admin.url()}`);
  await admin.getByText('امنیت واقعی ندارد').waitFor();
  await adminShot('17-admin-login');
  await admin.getByLabel('رمز نمایشی').fill('wrong');
  await admin.getByRole('button', { name: 'ورود' }).click();
  await admin.getByRole('alert').getByText('رمز درست نیست').waitFor();
  await admin.getByLabel('رمز نمایشی').fill('rina۱۴۰۵');
  await admin.getByRole('button', { name: 'ورود' }).click();

  const item = admin.getByRole('button', { name: /الینا آزمایشی/ });
  await item.waitFor();
  if ((await item.count()) !== 1) throw new Error('admin list should show exactly the one request');
  await adminShot('18-admin-list');
  await item.click();
  await admin.getByRole('heading', { name: 'الینا آزمایشی', level: 2 }).waitFor();
  await admin.getByRole('heading', { name: /برنامه|Program/ }).first().waitFor();
  await admin.getByTestId('lead-insights').getByText('برداشت از متن آزاد').waitFor(); // phase 4: the office's trace
  if ((await admin.getByTestId('lead-insights').locator('li.line-through').count()) !== 1) throw new Error('the chip the client removed should be struck through in the admin panel');
  await adminShot('19-admin-request');
  await adminShot('19b-admin-request-full', true);
  await admin.getByRole('button', { name: 'باز کردن ایمیل مدیر' }).click();
  await admin.getByRole('dialog', { name: 'پیش‌نمایش ایمیل مدیر' }).waitFor();
  await adminShot('19c-admin-email');
  await admin.getByRole('button', { name: 'بستن' }).click();

  // CSV
  const [download] = await Promise.all([admin.waitForEvent('download'), admin.getByRole('button', { name: /خروجی CSV/ }).click()]);
  const csv = readFileSync((await download.path())!, 'utf8');
  console.log(`  csv: ${download.suggestedFilename()} — ${csv.trim().split('\r\n').length - 1} row(s)`);
  if (!csv.startsWith('\uFEFF') || !csv.includes('الینا آزمایشی') || !csv.includes('0912 123 4567')) throw new Error('CSV export is missing the request');
  writeFileSync(`${OUT}/18b-leads.csv`, csv);

  // rates: raise this request's rate → the request page shows the estimate on the new rates
  const lead = ((await admin.evaluate("JSON.parse(localStorage.getItem('rina.leads'))")) as { answers: { A1: string }; estimate: { status: string; tier: string } }[])[0]!;
  await admin.getByRole('tab', { name: 'نرخ‌ها و ضرایب' }).click();
  await admin.getByRole('heading', { name: 'نرخ‌ها و ضرایب منطقه' }).waitFor();
  await adminShot('20-admin-rates');
  await adminShot('20b-admin-rates-full', true);
  if (lead.estimate.status === 'ok') {
    // the example table under the editor is for the standard tier: it must follow a standard-rate edit live
    const ex = admin.getByTestId(`example-${lead.answers.A1}`);
    const before = await ex.textContent();
    await admin.locator(`[id="rate-${lead.answers.A1}/standard/max"]`).fill('۹۹۹۹'); // above every sample minimum, so only the edit below can fail validation
    const after = await ex.textContent();
    if (after === before) throw new Error('example estimate did not follow the edit');
    // the request's own tier (the walk picks luxury): validation, then a higher rate
    const k = `${lead.answers.A1}/${lead.estimate.tier}`;
    const min = admin.locator(`[id="rate-${k}/min"]`);
    const max = admin.locator(`[id="rate-${k}/max"]`);
    await max.fill('1');
    await admin.getByText('حداقل نباید از حداکثر بیشتر باشد').waitFor(); // validation
    await max.fill('۶');
    await min.fill('۴');
    await adminShot('20c-admin-rates-edited');
    await admin.getByRole('button', { name: 'ذخیره در این مرورگر' }).click();
    await admin.getByText(/ذخیره شد/).waitFor();
    console.log(`  rates: ${k} → 4–6 M; standard example ${before} → ${after}`);
    const savedRates = (await admin.evaluate("localStorage.getItem('rina.rates')")) as string | null;
    if (!savedRates?.includes('"min":4000000')) throw new Error('rates not saved in localStorage');
    await admin.getByRole('tab', { name: /درخواست‌ها/ }).click();
    await admin.getByRole('button', { name: /الینا آزمایشی/ }).click();
    await admin.getByTestId('estimate-now').getByText('با نرخ‌های فعلی این مرورگر').waitFor();
    await admin.getByTestId('estimate-now').scrollIntoViewIfNeeded();
    await adminShot('21-admin-estimate-now');
  }

  // phone width
  await admin.setViewportSize({ width: 390, height: 844 });
  await adminShot('22-admin-mobile');
  await admin.setViewportSize({ width: 1440, height: 900 });

  // clear demo data — with a confirmation step
  await admin.getByRole('button', { name: 'پاک کردن داده‌های نمایشی' }).click();
  const dialog = admin.getByRole('alertdialog', { name: 'داده‌های نمایشی پاک شوند؟' });
  await dialog.waitFor();
  await adminShot('23-admin-clear-confirm');
  await dialog.getByRole('button', { name: 'انصراف' }).click();
  if ((await admin.evaluate("JSON.parse(localStorage.getItem('rina.leads') || '[]').length")) !== 1) throw new Error('cancel must not clear');
  await admin.getByRole('button', { name: 'پاک کردن داده‌های نمایشی' }).click();
  await dialog.getByRole('checkbox').check();
  await dialog.getByRole('button', { name: 'بله، پاک کن' }).click();
  await admin.getByText('هنوز درخواستی در این مرورگر ثبت نشده است.').waitFor();
  const left = await admin.evaluate("[localStorage.getItem('rina.leads'), localStorage.getItem('rina.rates')]");
  if (JSON.stringify(left) !== '[null,null]') throw new Error(`clear left data behind: ${JSON.stringify(left)}`);
  await adminShot('24-admin-cleared');
  console.log('  admin: login ✓ list ✓ request ✓ email ✓ csv ✓ rates ✓ clear ✓');
  await admin.close();
}

await browser.close();
if (errors.length) {
  console.log('page errors:\n' + errors.join('\n'));
  process.exitCode = 1;
}
if (end.stage !== 'done') process.exitCode = 1;
