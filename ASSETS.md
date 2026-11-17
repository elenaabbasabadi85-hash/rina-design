# فهرست تصاویر — رینا دیزاین

هر تصویری که نباشد، به‌جایش یک **جایگزین تولیدشده** (گرادیان و فرم ساده با رنگ‌های همان گزینه) نمایش داده می‌شود و هیچ‌وقت آیکون شکسته دیده نمی‌شود. یعنی می‌توانید تصاویر را کم‌کم اضافه کنید.

بعد از اضافه کردن یا عوض کردن تصویرها، این دستور را اجرا کنید:

```bash
npm run assets
```

این اسکریپت از هر تصویر دو نسخه WebP در پوشه `_processed/` کنار همان فایل می‌سازد:
- **preview**: عرض ۱۰۲۴px، برای کارت‌ها و گالری
- **full**: عرض حداکثر ۲۴۰۰px، فقط برای زوم نمونه‌کارها

## قوانین کلی
- **فرمت ورودی:** JPG یا PNG یا WebP. نام فایل دقیقاً مطابق جدول‌ها، با حروف کوچک انگلیسی (مثلاً `style-japandi.jpg`).
- **حجم:** هر فایل ورودی زیر ۸ مگابایت.
- **حقوق:** فقط تصاویری که حق استفاده از آن‌ها را دارید (کار خود دفتر، یا مجوز CC0 / Unsplash License). **منبع و مجوز هر تصویر را در جدول آخر همین فایل بنویسید.**
- **سبک عکس:** نور طبیعی، بدون واترمارک و بدون متن روی تصویر.

---

## ۱. صفحه میزبان: `public/assets/hero/`

| فایل | ابعاد پیشنهادی | توضیح |
|---|---|---|
| `hero.jpg` | ۲۴۰۰ × ۱۳۵۰ (۱۶:۹) | تصویر اصلی سایت دفتر. فضای داخلی سیال یا نمای معماری، با فضای خالی کافی برای متن |
| `hero.mp4` (اختیاری) | ۱۹۲۰ × ۱۰۸۰، حداکثر ۸ ثانیه، زیر ۴ مگابایت، بدون صدا | اگر باشد، به‌جای عکس پخش می‌شود (loop). در موبایل و حالت reduced-motion همان عکس نمایش داده می‌شود |

---

## ۲. پرسشنامه، فضای داخلی: `public/assets/questionnaire/interior/`

نسبت تصویر **۴:۳ افقی**، حداقل **۱۶۰۰ × ۱۲۰۰**. سؤال‌های بخش اول (کاربران، کاربرد، مشکل اصلی) و سؤال‌های حس، پالت و اولویت **تصویر ندارند** و با آیکون یا رنگ ساخته می‌شوند.

| فایل | سؤال | گزینه | چه چیزی در تصویر باشد |
|---|---|---|---|
| `style-minimal.jpg` | ۴: سبک | مینیمال معاصر | فضای روشن و خلوت، سطوح صاف، رنگ‌های خنثی |
| `style-neoclassic.jpg` | ۴: سبک | نئوکلاسیک | قاب‌بندی دیوار، مولدینگ، مبلمان کلاسیک ساده‌شده |
| `style-japandi.jpg` | ۴: سبک | جپندی | چوب روشن، خطوط افقی، فضای آرام و گیاه |
| `style-industrial.jpg` | ۴: سبک | صنعتی مدرن | بتن، آجر، فلز مشکی، نور موضعی |
| `material-walnut-travertine.jpg` | ۶: متریال | چوب گردو و تراورتن | بُرد متریال یا نمای نزدیک از ترکیب این دو |
| `material-concrete-metal.jpg` | ۶: متریال | بتن اکسپوز و فلز مشکی | همان |
| `material-marble-brass.jpg` | ۶: متریال | مرمر سفید و برنج | همان |
| `material-linen-natural.jpg` | ۶: متریال | کتان و بافت‌های طبیعی | همان |

---

## ۳. پرسشنامه، نما: `public/assets/questionnaire/facade/`

نسبت تصویر **۴:۳ افقی**، حداقل **۱۶۰۰ × ۱۲۰۰**. سؤال‌های هدف، ضوابط، حضور نما، حس، پالت و اولویت **تصویر ندارند**.

| فایل | سؤال | گزینه | چه چیزی در تصویر باشد |
|---|---|---|---|
| `style-modern.jpg` | ۳: سبک نما | مدرن | خطوط افقی، شیشه، حجم‌های ساده |
| `style-neoclassic.jpg` | ۳: سبک نما | نئوکلاسیک | سنگ، ستون و قرنیز ساده‌شده |
| `style-minimal.jpg` | ۳: سبک نما | مینیمال | سطوح یکدست، بازشوهای کم و دقیق |
| `style-parametric.jpg` | ۳: سبک نما | پارامتریک | فرم‌های منحنی یا الگوی تکرارشونده |
| `material-travertine.jpg` | ۶: متریال | سنگ تراورتن | نمای نزدیک سنگ تراورتن در نما |
| `material-brick.jpg` | ۶: متریال | آجر | همان برای آجر |
| `material-composite.jpg` | ۶: متریال | کامپوزیت و سیمان‌برد | همان |
| `material-glass-metal.jpg` | ۶: متریال | شیشه و فلز | همان |

---

## ۴. نمونه‌کارها: `public/assets/portfolio/`

> این پوشه فقط برای **بارگذاری اولیه** است. `npm run seed` تصاویر این پوشه را در Supabase Storage (باکت `rina-portfolio`) آپلود می‌کند و رکوردشان را می‌سازد. بعد از آن، نمونه‌کارها فقط از **پنل مدیر** اضافه و ویرایش می‌شوند.

- **ابعاد:** حداقل **۲۴۰۰px عرض** (برای زوم واضح تا ۳×)، نسبت **۷:۵ افقی** (برابر نسبت قاب ۱.۷۵ × ۱.۲۵ متر در گالری). تصویرهای با نسبت دیگر وسط‌چین برش می‌خورند.
- **تعداد:** حداقل **۲ نمونه برای هر شخصیت فضا**، یعنی دست‌کم ۱۲ تصویر. هر نمونه‌کار می‌تواند چند شخصیت را پوشش دهد.
- **نام‌گذاری:** `{شخصیت}-{نوع}-{شماره}.jpg`، با این شناسه‌ها:

| شناسه شخصیت | نام |
|---|---|
| `minimal` | مینیمال معاصر |
| `japandi` | جپندی |
| `neoclassic` | نئوکلاسیک لوکس |
| `warm` | معاصر گرم |
| `industrial` | صنعتی مدرن |
| `organic` | ارگانیک و طبیعت‌گرا |

| شناسه نوع | معنی |
|---|---|
| `interior` | فضای داخلی |
| `facade` | نما |

مثال: `japandi-interior-01.jpg`، `neoclassic-facade-01.jpg`

- **عنوان فارسی و انگلیسی و کاربری** (مسکونی، کافه، دفتر کار…) هر نمونه را بعد از seed در پنل مدیر وارد کنید. اگر بخواهید از همان اول ثبت شوند، یک فایل `portfolio.json` در همین پوشه بگذارید:

```json
[
  {
    "file": "japandi-interior-01.jpg",
    "title_fa": "آپارتمان زعفرانیه",
    "title_en": "Zafaranieh Apartment",
    "kind": "interior",
    "usage": "residential",
    "personas": ["japandi", "warm"]
  }
]
```

---

## ۵. تصاویر مرجع (الهام): `references/`

این تصاویر منتشر نمی‌شوند و فقط برای ساخت صحنه سه‌بعدی دیده می‌شوند. **قبل از مرحله ۱ لازم‌اند.**

| موضوع | مثال نام فایل |
|---|---|
| فضای داخلی سیال با الهام از زها حدید | `interior-fluid-01.jpg` |
| اسکیس‌های خطی و نمودار «ادغام و انشعاب» | `sketch-lines-01.jpg` |
| دیوار با قفسه‌های منحنی | `wall-shelves-01.jpg` |
| نمای هوایی حجم لایه‌لایه | `exterior-layered-01.jpg` |
| نیمکت مجسمه‌وار سفید | `bench-sculptural-01.jpg` |
| پالت‌های رنگ | `palette-01.jpg` |
| (اختیاری) `motionsites-prompts.md` | پرامپت‌های صفحه میزبان و انتقال ورودی |

---

## ۶. منبع و مجوز تصاویر

| فایل | منبع (لینک یا «کار دفتر») | مجوز |
|---|---|---|
| `public/assets/hero/hero-*.{webp,jpg}` (از `references/home/hero-clean.png`، با `npm run hero`) | تصویر خود الینا (۲۳ آبان ۱۴۰۵) | مالک: الینا؛ اجازه‌ی استفاده در سایت عمومی |
| `references/home/hero-reference.png` (فقط مرجع طراحی، منتشر نمی‌شود) | تصویر خود الینا | مالک: الینا |
| `public/assets/hero/guide-mask{,-mobile}.png` (شکل خانم برای عبور نوار از پشتش؛ از `references/home/hero-mask.png`) | ساخته‌شده محلی از تصویر خود الینا با `scripts/hero-mask.py` و مدل U²-Net human seg (rembg، Apache-2.0)؛ خود مدل در پروژه نیست | مالک تصویر: الینا |
| `public/fonts/vazirmatn-500.woff2` | Vazirmatn از Fontsource (`@fontsource/vazirmatn` 5.3.0، زیرمجموعه‌ی عربی، همان منبع ۴۰۰ و ۷۰۰) | SIL OFL 1.1 |
| `public/assets/materials/plaster.webp` (بافت خاکستری جزئیات، با `npm run materials`) | ambientCG، Plaster001: https://ambientcg.com/view?id=Plaster001 | CC0 1.0 |
| `public/assets/materials/microcement.webp` (بافت خاکستری جزئیات، با `npm run materials`) | ambientCG، Concrete034: https://ambientcg.com/view?id=Concrete034 | CC0 1.0 |
| `public/assets/materials/travertine.webp` (بافت خاکستری جزئیات، با `npm run materials`) | ambientCG، Travertine009: https://ambientcg.com/view?id=Travertine009 | CC0 1.0 |
| `public/assets/materials/limestone.webp` (بافت خاکستری جزئیات، با `npm run materials`) | ambientCG، Travertine004: https://ambientcg.com/view?id=Travertine004 | CC0 1.0 |
| `public/assets/materials/marble.webp` (بافت خاکستری جزئیات، با `npm run materials`) | ambientCG، Marble012: https://ambientcg.com/view?id=Marble012 | CC0 1.0 |
| `public/assets/materials/wood.webp` (بافت خاکستری جزئیات، با `npm run materials`) | ambientCG، Wood049: https://ambientcg.com/view?id=Wood049 | CC0 1.0 |
| `public/assets/materials/metal.webp` (بافت خاکستری جزئیات، با `npm run materials`) | ambientCG، Metal009: https://ambientcg.com/view?id=Metal009 | CC0 1.0 |
| `public/assets/materials/terracotta.webp` (بافت خاکستری جزئیات، با `npm run materials`) | ambientCG، GlazedTerracotta001: https://ambientcg.com/view?id=GlazedTerracotta001 | CC0 1.0 |
| `public/assets/materials/glazed_tile.webp` (بافت خاکستری جزئیات، با `npm run materials`) | ambientCG، GlazedTerracotta002: https://ambientcg.com/view?id=GlazedTerracotta002 | CC0 1.0 |
| `public/assets/photos/*.webp` (۲۸ نسخه‌ی وب برای جفت‌تصویرهای C1–C7 و CF1 و ۱۲ نمونه‌کار؛ با `npm run photos` از `references/inspiration/`، نگاشت در `src/config/photos.ts`) | عکس‌های الهام از اینترنت (جمع‌آوری الینا) | **مجوز نامشخص.** تصمیم الینا (آبان ۱۴۰۵): در سایت عمومی هم نمایش داده می‌شوند، با برچسب «تصویر نمونه» / «نمونه‌کار نمایشی» |
