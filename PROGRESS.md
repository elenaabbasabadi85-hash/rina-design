# وضعیت پیشرفت — رینا دیزاین

> هماهنگ با **PRD ۲.۲**، پرامپت اصلی (نسخه به‌روز ۲ آبان) و `rina-design-rates-worksheet.md`.
> برنامه اولیه: `C:\Users\DGJ\.claude\plans\bubbly-orbiting-pond.md`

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

## مراحل بعد
| مرحله | تاریخ | خروجی |
|---|---|---|
| ۱ | ۲ آبان | پوسته، خطوط نوری، تیغه‌ها، ستون‌ها، نور، دو تم |
| ۲ | ۳ آبان | صندلی، تابلو، ذرات، parallax |
| ۳ | ۴ آبان | شیشه، متن فارسی روی پنل، state machine، چرخش دوربین |
| ۴ | ۵ آبان | خوشامد، مشخصات ملک، پرسشنامه دو بخشی، **مسیر کامل تا تأیید** |
| ۵ | ۶ آبان | امتیازدهی، کارت شخصیت، گالری ۲×۲ با زوم |
| ۶ | ۷ آبان | migration و seed، api، برآورد، فرم، ایمیل واقعی |
| ۷ | ۸ آبان | پنل مدیر + Storage |
| ۸ | ۸ آبان | Claude: تحلیل متن آزاد، چت مبتنی بر دانش، ارجاع به انسان |
| ۹ | ۹ آبان | i18n، انتقال ورودی، کیفیت تطبیقی، a11y، نسخه سبک، تست‌ها، (embed.js) |

> ✅ مرحله ۰ در ۲ آبان تمام شد (یک روز عقب‌تر از برنامه). تنها مورد باز: کلید service role سوپابیس (کار کاربر). قدم بعدی: **مرحله ۱**؛ اول بررسی `references/`.
