# وضعیت پیشرفت — رینا دیزاین

> **از ۱۶ آبان مرجع اصلی `RINA-PLAN-v3.md` است** و در صورت تناقض بر اسناد قبلی مقدم است.
> منسوخ: `rina-design-visual-upgrade-prompt.md` (کامل)؛ بخش‌های ۴.۱، ۵، ۷.۳–۷.۵ و ۱۷ پرامپت اصلی؛ جدول «مراحل بعد» قبلی.
> همچنان معتبر: بقیه‌ی **PRD ۲.۲** و پرامپت اصلی (امنیت، پنل مدیر، ایمیل، Claude API، تست‌ها) و `rina-design-rates-worksheet.md`.

## تغییرات نسخه ۲.۲ اسناد که روی کار اثر دارند
- **پرسشنامه:** بخش اول «زندگی و نیاز» (داخلی: کاربران + کلید دسترسی ویژه، کاربرد اصلی، مهم‌ترین مشکل؛ نما: هدف، ضوابط شهرداری)، بخش دوم «سلیقه». سؤال‌های تراکم، دید/حریم و نور حذف شدند. متن جایگزین برای کاربری تجاری و برای «نوساز و خام».
- **مشخصات ملک:** قدم ششم «زمان شروع» اضافه شد.
- **تحلیل متن آزاد قابل‌مشاهده:** `api/analyze-text`، خروجی JSON strict، نقل‌قول باید زیررشته متن باشد، چیپ‌های قابل حذف، `analysis_trace` در پنل.
- **چت:** فقط از پایگاه دانش؛ در ندانستن ارجاع به انسان و ثبت در `chat_unanswered`.
- **برآورد:** فیلد `is_sample` روی نرخ‌ها + برچسب «نسخه نمایشی: نرخ‌ها نمونه‌اند».
- **جدول‌های جدید:** `flow_events` (بدون اطلاعات شخصی)، `chat_unanswered`.
- **پنل مدیر:** + سؤال‌های بی‌پاسخ، آمار ناشناس با خروجی CSV، فیلتر زمان شروع.
- **ارزیابی:** Vitest (`npm test`)، `tests/scenarios.json` (۱۲ سناریو)، ≥۶ تست تزریق پرامپت، `EVAL.md` (قالب).
- **ساختار کد:** پوشه‌های `src/analysis/` و `tests/` اضافه شدند.
- **ASSETS:** تصاویر پرسشنامه فقط سبک (۴) و متریال (۴) برای هر شاخه.
- **قاعده برش عمودی:** تا پایان **مرحله ۴ (۵ آبان)** مسیر کامل خوشامد → تأیید باید کار کند (حتی با صحنه ساده و ایمیل در لاگ).
- **نسخه سبک ۲بعدی:** سوییچ خودکار اگر میانگین فریم زیر ۲۴ بماند، با دکمه دستی؛ نتیجه یکسان.

## برگه نرخ
`rina-design-rates-worksheet.md` **هنوز خالی است** → seed با اعداد فرضی و `is_sample=true`. وقتی پر شد، seed از همان فایل ساخته می‌شود با `is_sample=false`.

## تصمیم‌های گرفته‌شده
- **Supabase:** پروژه موجود **elena ai** (`sxbpkicnrhnbeczgjvkv`، us-west-2)، موقت و فقط برای ارائه.
  - همه جدول‌ها در schema `public` با پیشوند **`rina_`**، RLS فعال و بدون policy (فقط service role سمت سرور).
  - دلیل: schema جدا نیاز به تغییر «Exposed schemas» دارد که روی سایت فعلی اثر می‌گذارد.
  - باکت Storage: `rina-portfolio`. پاک‌سازی بعد از ارائه با `supabase/teardown.sql`.
- **نصب روی سایت:** پروژه Vercel جدا (`rina-design`) + دکمه شناور روی سایت elena ai با `embed.js` (مرحله ۹).
  - ⚠️ **تناقض باز:** هر دو سند به‌روز هنوز می‌گویند «فعلاً روی هیچ سایت دیگری نصب نمی‌شود» و PRD نصب ویجت روی سایت الینا را «بیرون از MVP» می‌داند. تا تأیید کاربر، تصمیم قبلی کاربر (دکمه روی سایت elena ai) حفظ می‌شود ولی فقط در مرحله ۹ و بعد از پاس شدن مسیر اصلی.
- **GitHub:** ریپوی **private** به نام `rina-design`.
- **تصاویر مرجع:** `references/` هنوز خالی است؛ قبل از مرحله ۱ دوباره بررسی شود.
- **توابع Vercel (سقف ۱۲ در Hobby):** `health`، `public-data`، `leads`، `chat`، `analyze-text`، `events`، `estimate`، `admin/[...path]` = ۸ تابع.

## اسکیل‌ها (۵ اسکیل کیفی + find-skills)
| اسکیل | محل | دلیل |
|---|---|---|
| `frontend-design` | سراسری | جهت زیبایی‌شناسی و پرهیز از ظاهر قالبی |
| `ui-ux-pro-max` | سراسری | دسترس‌پذیری، تایپوگرافی، چیدمان موبایل |
| `react-three-fiber` (freshtechbro، ۳.۷K نصب) | `.claude/skills/` | مستقیماً استک صحنه سه‌بعدی |
| `gsap-core` (رسمی GreenSock) | `.claude/skills/` | انتقال دوربین، easing، reduced-motion |
| `supabase` (رسمی Supabase) | `.claude/skills/` | RLS، امنیت کلیدها، migration |

## ✅ انجام‌شده در مرحله ۰
1. بررسی محیط: Node 24.19، npm 11.17، git، gh 2.97، Vercel CLI 59 (وارد شده). Supabase CLI و Blender نصب نیستند.
2. نصب و مرور اسکیل‌ها.
3. ساختار پوشه‌ها.
4. `package.json` و نصب وابستگی‌ها. esbuild (`@esbuild/win32-x64`) سالم است و Vite 6.4.5 اجرا می‌شود.

## یادداشت‌های فنی مرحله ۰
- **Playwright:** دانلود Chromium از ایران مسدود است (۴۰۳). اسکرین‌شات‌ها با **Edge سیستم** گرفته می‌شوند (`channel: 'msedge'` در `scripts/screenshot.ts`). دستور: `npm run shot -- <url> <name> [--mobile]`.
- **Zod 4:** نسخه ۳ آسیب‌پذیری high داشت (مصرف حافظه در اعتبارسنجی ورودی). به `zod@4.6.7` ارتقا یافت. وابستگی‌های production صفر آسیب‌پذیری دارند؛ موارد باقی‌مانده فقط در ابزار dev هستند.
- **Vitest 3** (سازگار با Vite 6)؛ تنظیمات در `vitest.config.ts`.
- **دو tsconfig:** `tsconfig.json` (ریشه، NodeNext، برای `api/`، `server-lib/`، `scripts/`؛ Vercel از همین استفاده می‌کند) و `tsconfig.app.json` (فرانت، bundler). در کد سمت سرور، importهای نسبی باید پسوند `.js` داشته باشند.
- **CSS:** متغیرهای زمان اجرا `--rd-*` هستند (از `themes.ts`)؛ Tailwind با `@theme inline` آن‌ها را به کلاس‌هایی مثل `bg-accent` و `text-ink` وصل می‌کند.
- **Vercel link** خط `.env*` را به انتهای `.gitignore` اضافه کرد که `.env.example` را هم نادیده می‌گرفت؛ برگردانده شد.
- **صفحه میزبان فعلی موقت است:** خطوط نوری کمی از پشت متن رد می‌شوند؛ طراحی نهایی در مرحله ۹.
- **GitHub:** https://github.com/elenaabbasabadi85-hash/rina-design (private)
- **Vercel:** پروژه `elenaabbasabadi85-3611s-projects/rina-design`، متصل به GitHub. `SUPABASE_URL` در هر سه محیط تنظیم شد.

### ⚠️ سؤال باز برای مرحله ۶ (Supabase)
پروژه elena ai از **Prisma** استفاده می‌کند (`_prisma_migrations`) و از قبل جدول `public.leads` دارد. اگر جدول‌های `rina_*` در schema `public` باشند و روی سایت شما `prisma migrate dev` اجرا شود، Prisma آن‌ها را drift می‌بیند و پیشنهاد **reset کل دیتابیس** را می‌دهد. دو راه:
1. schema جدا `rina` (Prisma آن را نمی‌بیند). لازمه‌اش اضافه کردن `rina` به Exposed schemas در تنظیمات API سوپابیس است که روی schema `public` سایت اثری ندارد. **(پیشنهاد من)**
2. پیشوند `rina_` در `public` و پرهیز از `prisma migrate dev` تا بعد از ارائه.

## ⏭️ باقی‌مانده مرحله ۰
- [x] پوشه‌های `src/analysis/` و `tests/` + نصب `vitest` و اسکریپت `npm test`
- [x] `tsconfig.json`، `vite.config.ts`، `index.html`
- [x] `src/theme/themes.ts`، اسکلت i18n، صفحه میزبان ساده
- [x] `api/health.ts`
- [x] `.env.example`، `.gitignore`، `vercel.json`
- [x] `ASSETS.md` (فهرست جدید ۲.۲)
- [x] build و typecheck بدون خطا + Playwright chromium
- [x] `git init` و commit اول
- [x] **کار کاربر:** `gh auth login` → ساخت ریپوی private و push
- [x] `vercel link` + اتصال GitHub + انتشار production
- [ ] **کار کاربر:** `SUPABASE_URL` و `SUPABASE_SERVICE_ROLE_KEY` در `.env` و Vercel
- [x] Supabase: `list_tables` برای اطمینان از نبود `rina_*`
- [x] نقطه بررسی: https://rina-design.vercel.app و `/api/health` هر دو ۲۰۰؛ اسکرین‌شات دسکتاپ و موبایل گرفته شد

> ✅ مرحله ۰ قدیم (اسکلت و انتشار) در ۲ آبان تمام شد.

---

## فازهای نسخه ۳ (طبق `RINA-PLAN-v3.md` بخش ۵)
روند هر فاز: شاخه `phase/N-name` ← کار ← `npm run build` و `npm test` سبز ← PR به `main` با `Closes #…` ← بعد از merge به‌روزرسانی همین فایل.
پیگیری در GitHub: label `phase-N`، milestone هر فاز، و issueها (کارهای الینا با `blocked:user`).

| فاز | عنوان | تاریخ هدف | وضعیت |
|---|---|---|---|
| ۰ | مرتب‌سازی ریپو و GitHub | ۱۷ آبان | ✅ merge شد (#15، ۱۶ آبان) |
| ۱ | منطق پرسشنامه و بریف (بدون UI) | ۱۹ آبان | 🟡 PR باز، منتظر بررسی الینا |
| ۲ | تجربه‌ی سه‌بعدی در React | ۲۳ آبان | ⬜ |
| ۳ | Backend و ایمیل | ۲۵ آبان | ⬜ |
| ۴ | هوش ایجنت (Claude) | ۲۷ آبان | ⬜ |
| ۵ | پنل مدیر | ۲۹ آبان | ⬜ |
| ۶ | ارتقای فضا (اختیاری) | ۳۰ آبان | ⬜ |
| ۷ | پرداخت نهایی و انتشار | ۲ آذر | ⬜ |

**مسیر بحرانی:** ۰ ← ۱ ← ۲ ← ۳. در کمبود وقت فاز ۶ و بخشی از ۵ حذف می‌شوند؛ `public/demo` نسخه‌ی پشتیبان ارائه است.

### فاز ۰ — انجام‌شده (۱۶ آبان)
- [x] commit فایل‌های لپ‌تاپ: `public/demo/`، `public/scene/rina-interior-pano.jpg`، `src/scene/environment/PanoramaRoom.tsx`، `scripts/blender/`، `INTEGRATION-3D.md`، `RINA-PLAN-v3.md`
- [x] `picture/` ← `references/inspiration/` و افزودن به `.gitignore` (عکس‌های اینترنتی؛ هرگز منتشر نمی‌شوند)
- [x] `themes.ts`: یک تم «گرم» (برنجی `#C8A46A`، پنل `rgba(38,30,24,0.62)`، پس‌زمینه `#2a221c`)؛ لیمویی و bloom حذف شد
- [x] تست `tests/themes.test.ts` (نبود رنگ لیمویی در `src/` و دمو)
- [x] قالب PR در `.github/pull_request_template.md`
- [x] labelها، milestoneها و issueهای GitHub
- [x] build و test سبز

### یادداشت‌های فاز ۰
- `references/inspiration/` علاوه بر عکس‌ها شامل یک ویدیو و پوشه‌ی `skills/` (فایل‌های zip اسکیل) است که هم‌راه `picture/` منتقل شد؛ همه gitignore هستند.
- وابستگی `@react-three/postprocessing` هنوز در `package.json` هست ولی طبق تصمیم نسخه ۳ استفاده نمی‌شود؛ در فاز ۲ حذف می‌شود.

### فاز ۱ — انجام‌شده (۱۶ آبان، شاخه `phase/1-questionnaire-logic`)
- [x] `src/config/axes.ts` (۷ محور، قرارداد علامت)، `palettes.ts`، `personas.ts` (پروفایل‌ها تأییدشده توسط الینا؛ جپندی روشن↔دراماتیک = −۳)
- [x] `src/config/questions.ts`: بخش‌های A تا D، سه شاخه‌ی داخلی/تجاری/نما، شرط نمایش، اعتبارسنجی پاسخ
- [x] `src/config/scoring.ts` + `src/brief/score.ts`: جفت ±۳، سقف بخش B ±۱، سقف متن آزاد ±۲، ردپای محاسبه
- [x] `src/config/briefRules.ts` + `src/brief/buildBrief.ts`: ۳ تا ۵ خط «نیاز ← پیشنهاد»، برچسب‌های دفتر
- [x] `src/estimate/engine.ts` + `src/config/sampleRates.ts` (نرخ‌های نمونه‌ی دمو، `is_sample`)
- [x] `src/flow/store.ts`: state machine با zustand، sessionStorage امن، رویدادهای ناشناس
- [x] `src/lib/digits.ts`: اعداد فارسی و عربی
- [x] متن‌های فارسی و انگلیسی همه‌ی سؤال‌ها، گزینه‌ها، قوانین بریف و برآورد در i18n
- [x] تست‌ها: ۱۲ سناریوی ثابت، قطعی بودن، ۱۱+ حالت برآورد، اعتبارسنجی، store، کامل بودن i18n
- [x] PRD به نسخه ۳.۰

### یادداشت‌ها و تصمیم‌های فاز ۱ (برای بررسی الینا)
- **«طراحی کامل ساختمان» در شاخه‌ی نما** قرار گرفت (ضوابط، جهت نما، کاربری همکف) و مقدارش متراژ زمین است. اگر باید سؤال‌های داخلی هم بپرسد، یک خط در `branchOf` عوض می‌شود.
- **گزینه‌های «مخاطب اصلی» تجاری** در طرح مشخص نبود؛ پیشنهاد: مشتریان عمومی / مشتریان خاص / کارکنان / مراجعان.
- **«ساخته‌شده» و «قدیمی» هر دو سن بنا را می‌پرسند**؛ زمین خالی وضعیت بنا را نمی‌پرسد.
- **نمای «چشمگیر ↔ هماهنگ با محله»** روی محور نور روشن↔دراماتیک نگاشت شد (چشمگیر = دراماتیک).
- **باندهای زمان** طبق برگه‌ی نرخ (زیر ۸۰، ۸۰–۱۵۰، …) ولی عددهای هفته از دمو؛ «طراحی کامل ساختمان» در دمو یک بازه داشت (۴۰–۷۰ هفته) و برای هر سه باند تکرار شد.
- **ضوابط «می‌دانم»** یک خط بریف می‌سازد ولی برچسب «نیاز به بررسی ضوابط» فقط برای «باید بررسی شود» است.
