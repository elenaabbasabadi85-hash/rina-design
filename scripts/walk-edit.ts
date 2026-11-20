/**
 * Changing answers and several projects, through the real UI (Elena, Aban 1405).
 * Usage: npm run walk:edit -- [baseUrl]   (default http://localhost:4173, i.e. npm run preview)
 * FA and EN, desktop and phone. Saves screenshots in screenshots/walk-edit/ and fails on any check.
 *   1. Back from a question keeps the previous answer selected; «بعدی» moves on again
 *   2. At the estimate: «ویرایش پاسخ‌ها» → edit the area → back at the estimate, summary open, new total
 *   3. From the stage menu: change the work type → the «questions changed» note; answers that no longer apply are gone
 *   4. Send the request → «ثبت پروژه‌ی جدید» → a second project; «پروژه‌های من» lists both;
 *      a half-finished one stays a draft and can be continued; contact details are pre-filled
 */
import { chromium, devices, type Page } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';

const base = process.argv[2] ?? 'http://localhost:4173';
const OUT = 'screenshots/walk-edit';
mkdirSync(OUT, { recursive: true });
type Answers = Record<string, unknown>;
const scenarios = JSON.parse(readFileSync('tests/scenarios.json', 'utf8')) as { answers: Answers }[];
const S01 = scenarios[0]!.answers; // interior design, 120 m²
const S02 = scenarios[1]!.answers; // interior renovation, 80 m²
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const errors: string[] = [];
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });

function check(ok: unknown, what: string) {
  if (!ok) throw new Error(`✗ ${what}`);
  console.log(`  ✓ ${what}`);
}

for (const lang of ['fa', 'en'] as const) {
  for (const device of ['desktop', 'mobile'] as const) {
    const tag = `${lang}-${device}`;
    console.log(`▶ ${tag}`);
    const context = await browser.newContext({
      ...(device === 'mobile' ? devices['Pixel 7'] : { viewport: { width: 1440, height: 900 } }),
      reducedMotion: 'reduce',
    });
    // try/catch: the script also runs in the sandboxed email-preview frame, which has no storage
    await context.addInitScript((l) => {
      try {
        localStorage.setItem('rina.lang', l);
      } catch {
        /* sandboxed frame */
      }
    }, lang);
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(`${tag}: ${e.message}`));
    page.on('console', (m) => m.type() === 'error' && errors.push(`${tag}: ${m.text()}`));
    const L = (fa: string | RegExp, en: string | RegExp) => (lang === 'fa' ? fa : en);
    const state = () => page.evaluate(() => (globalThis as any).__rina.flow.getState()) as Promise<{ stage: string; step: number; answers: Answers }>;
    const ui = () => page.evaluate(() => (globalThis as any).__rina.ui.getState()) as Promise<{ summaryOpen: boolean; notice: string | null }>;
    const current = () => page.evaluate(() => (globalThis as any).__rina.current()) as Promise<{ id: string } | null>;
    const idle = async () => {
      await page.waitForFunction(() => !(globalThis as any).__rina.atrium.getState().walking, null, { timeout: 20000 });
      await sleep(700);
    };
    const shot = async (name: string) => {
      await idle();
      await page.screenshot({ path: `${OUT}/${name}-${tag}.png` });
      console.log(`  📸 ${name}-${tag}`);
    };
    /** Click a 3D panel by its label */
    const click3d = async (label: string) => {
      await idle();
      let p: { x: number; y: number } | null = null;
      for (let i = 0; i < 40 && !(p = await page.evaluate((l) => (globalThis as any).__rina.screenOf(l), label)); i++) await sleep(150);
      if (!p) throw new Error(`panel not found: ${label}`);
      await page.mouse.move(p.x, p.y);
      await sleep(100);
      await page.mouse.click(p.x, p.y);
      await sleep(500);
    };
    /** Answer the rest from a scenario through the store (the long questionnaire is not what this walk checks) */
    const fillRest = async (answers: Answers) => {
      await page.evaluate((a) => {
        const r = (globalThis as any).__rina;
        for (let i = 0; i < 60 && r.flow.getState().stage === 'questions'; i++) {
          const q = r.current();
          const f = r.flow.getState();
          if (a[q.id] === undefined) f.skip();
          else {
            f.answer(q.id, a[q.id]);
            r.flow.getState().next();
          }
        }
      }, answers);
      await sleep(800);
    };

    await page.goto(`${base}/?debug#space`, { waitUntil: 'networkidle' });
    await page.evaluate(() => {
      sessionStorage.clear();
      localStorage.removeItem('rina.leads');
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => (globalThis as any).__rina?.screenOf && (globalThis as any).__rina.ui.getState().panoReady && (globalThis as any).__rina.ui.getState().fontsReady, null, { timeout: 40000 });
    await click3d('start');

    // ---- 1. Back keeps the answer
    check((await page.getByTestId('question-back').count()) === 0, 'no Back on the first question');
    await click3d('option:interior_design');
    await sleep(500);
    await click3d('option:apartment');
    await sleep(500);
    check((await current())?.id === 'A3', 'moved on to A3');
    await page.getByTestId('question-back').click();
    await sleep(600);
    const s1 = await state();
    check((await current())?.id === 'A2' && s1.answers.A2 === 'apartment', 'Back → A2, «apartment» still selected');
    await shot('01-back-keeps-answer');
    await page.getByTestId('question-next').click();
    await sleep(500);
    check((await current())?.id === 'A3', '«Next» moves on with the same answer');

    // ---- 2. edit from the summary at the estimate
    await fillRest(S01);
    await page.evaluate(() => (globalThis as any).__rina.flow.getState().goTo('estimate'));
    await idle();
    await page.getByTestId('edit-answers').click();
    await page.getByTestId('answers').waitFor();
    await shot('02-answers-summary');
    await page.getByTestId('answers').locator('[data-edit="A4"]').click();
    await sleep(800);
    check((await current())?.id === 'A4', 'edit → straight to the area question');
    const box = page.getByLabel(L('پاسخ شما', 'Your answer'));
    check((await box.inputValue()).length > 0, 'the old area is already in the field');
    await shot('03-editing-area');
    await box.fill(lang === 'fa' ? '۲۰۰' : '200');
    await box.press('Enter');
    await sleep(1200);
    const s2 = await state();
    check(s2.stage === 'estimate' && s2.answers.A4 === 200 && (await ui()).summaryOpen, 'back at the estimate with the summary open, area = 200');
    await page.keyboard.press('Escape');
    await sleep(400);
    await shot('04-estimate-updated');

    // ---- 3. change the work type from the stage menu
    await page.getByRole('button', { name: L(/مشخصات پروژه/, /Project details/) }).click();
    await sleep(1200);
    check((await current())?.id === 'A1', 'stage menu → first question of the stage');
    await click3d('option:facade_design');
    await sleep(500);
    check((await ui()).notice === 'flow.branchChanged', 'the «questions changed» note shows');
    await shot('05-branch-note');
    const s3 = await state();
    check(s3.answers.A4 === undefined && s3.answers.C1 === undefined && s3.answers.A5 !== undefined, 'interior-only answers cleared, the location kept');

    // ---- 4. send this project, then another one
    await fillRest({ ...scenarios[7]!.answers, A1: 'facade_design' });
    await page.evaluate(() => (globalThis as any).__rina.flow.getState().goTo('estimate'));
    await click3d('register');
    await page.getByLabel(L(/نام و نام خانوادگی/, /Full name/)).fill(lang === 'fa' ? 'الینا آزمایشی' : 'Elena Test');
    await page.getByLabel(L(/شماره موبایل/, /Mobile number/)).fill('09121234567');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: L(/^ارسال$/, /^Send$/) }).click();
    await page.getByRole('button', { name: L(/^ادامه$/, /^Continue$/) }).click();
    await page.getByTestId('done-start-another').waitFor();
    await shot('06-done-start-another');
    // feedback 1: «دیدن ایمیل مدیر» on the done screen opens the whole email; «ادامه» comes back
    await page.getByRole('button', { name: L(/دیدن ایمیل مدیر/, /manager email/i) }).click();
    await page.getByTestId('email-preview').waitFor();
    const fh = await page.getByTestId('email-preview').locator('iframe').evaluate((f) => f.getBoundingClientRect().height);
    check(fh > 900, `the email preview shows the whole email (${Math.round(fh)} px tall)`);
    await page.screenshot({ path: `${OUT}/06b-email-preview-${tag}.png` });
    await page.getByTestId('email-preview-continue').click();
    await page.getByTestId('done-start-another').waitFor();
    check((await page.getByTestId('email-preview').count()) === 0, '«ادامه» returns to the done screen');
    await page.getByTestId('done-start-another').click();
    await sleep(800);
    check((await state()).stage === 'questions' && (await current())?.id === 'A1', 'a fresh questionnaire, no reload');
    await click3d('option:interior_renovation');
    await sleep(500);
    // a half-finished project stays a draft when another one is started
    await page.getByTestId('my-projects').click();
    await page.getByTestId('projects').waitFor();
    await page.getByTestId('start-another').click();
    await sleep(600);
    await fillRest(S02);
    await page.evaluate(() => (globalThis as any).__rina.flow.getState().goTo('estimate'));
    await page.getByTestId('my-projects').click();
    const list = page.getByTestId('projects').locator('[data-project]');
    check((await list.count()) === 3, '«My projects»: the sent one, the draft and the current one');
    await shot('07-my-projects');
    // contact details are offered again
    await page.keyboard.press('Escape');
    await click3d('register');
    check((await page.getByLabel(L(/شماره موبایل/, /Mobile number/)).inputValue()) === '09121234567', 'the mobile number is pre-filled for the next project');
    await shot('08-form-prefilled');
    await page.getByRole('button', { name: L(/^بستن$/, /^Close$/) }).click();
    await sleep(400);
    // continue the draft
    await page.getByTestId('my-projects').click();
    await page.getByTestId('projects').getByRole('button', { name: new RegExp(`^${lang === 'fa' ? 'ادامه' : 'Continue'}:`) }).first().click();
    await sleep(900);
    const s4 = await state();
    check(s4.stage === 'questions' && s4.answers.A1 === 'interior_renovation', 'the draft continues where it was left');

    await context.close();
  }
}

// ---- the office sees one contact's requests together
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(`${base}/?debug#space`, { waitUntil: 'networkidle' });
  const now = new Date().toISOString();
  const leads = (['interior_renovation', 'facade_design'] as const).map((A1, i) => ({
    id: `walk-${i}`,
    createdAt: now,
    lang: 'fa',
    contact: { name: 'الینا آزمایشی', mobile: '09121234567', bestTime: 'any', notes: '', consent: true },
    answers: { A1 },
    estimate: null,
    demo: true,
  }));
  await page.evaluate((raw) => localStorage.setItem('rina.leads', raw), JSON.stringify(leads));
  await page.goto(`${base}/admin`, { waitUntil: 'networkidle' });
  await page.getByLabel('رمز نمایشی').fill('rina1405');
  await page.getByRole('button', { name: 'ورود' }).click();
  await page.getByTestId('lead-group').waitFor();
  check((await page.getByTestId('lead-group').getByRole('button').count()) === 2, 'admin: two requests from one contact shown together');
  await page.screenshot({ path: `${OUT}/09-admin-grouped.png` });
  await page.evaluate(() => localStorage.removeItem('rina.leads'));
  await context.close();
}

await browser.close();
if (errors.length) {
  console.log('page errors:\n' + [...new Set(errors)].join('\n'));
  process.exitCode = 1;
}
