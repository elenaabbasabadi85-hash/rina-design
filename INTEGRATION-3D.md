# فضای سه‌بعدی رندر واقعی — راهنمای اتصال

> ساخته‌شده در گفتگوی Claude، ۱۱ آبان ۱۴۰۵. این فایل برای الینا و برای Claude Code است.

## چه چیزی به پروژه اضافه شد

| مسیر | چیست |
|---|---|
| `public/scene/rina-interior-pano.jpg` | رندر ۳۶۰ درجه فضای داخلی (Blender Cycles، ۵۱۲۰×۲۵۶۰، گزینه «گرم و طبیعی»، نور عصر) |
| `src/scene/environment/PanoramaRoom.tsx` | کامپوننت React Three Fiber که همین رندر را پس‌زمینه صحنه می‌کند |
| `public/demo/` | نسخه نمایشی مستقل و کامل (بدون نیاز به build). مسیر کامل PRD ۲.۲: خوشامد ← مشخصات ملک ← ۸ سؤال ← شخصیت فضا و نمونه‌کارها ← برآورد ← فرم |
| `scripts/blender/` | اسکریپت‌های ساخت و رندر فضا در Blender (برای رندر دوباره) |

## اجرای نسخه نمایشی روی لپ‌تاپ

```bash
npm run dev:web
```
بعد در مرورگر: `http://localhost:5173/demo/`

این نسخه به اینترنت نیاز ندارد (three.js و فونت وزیرمتن داخل پوشه‌اند). اگر روز ارائه پروژه اصلی کامل نشده بود، همین صفحه قابل ارائه است. فقط ایمیل واقعی و پایگاه داده ندارد.

## تصمیم‌های طراحی که با PRD فرق دارند

- **رنگ سبز لیمویی (#C4E326) کنار گذاشته شد.** رنگ تأکیدی جدید: برنجی شامپاینی `#C8A46A`. پنل‌ها: `rgba(38,30,24,0.62)` با لبه برنجی.
- **فضا دیگر با کد ساخته نمی‌شود.** پوسته، ستون‌ها، سقف و نور یک رندر ۳۶۰ درجه آماده‌اند. مشتری وسط فضا می‌نشیند و فقط می‌چرخد، پس کیفیت رندر واقعی بدون فشار روی گرافیک ضعیف (Surface Pro 2017، Intel HD 620) به دست می‌آید.
- متریال‌ها: سقف تیغه‌های چوب گردو روی همان منحنی‌های سیال، دیوار تراورتن کرم، کف ترازوی روشن براق، ستون‌های سفید سیال، نور گرم مخفی ۲۷۰۰ کلوین، نورگیر دایره‌ای سقف.

---

## پرامپت آماده برای Claude Code

متن زیر را در VS Code (پوشه `riinaa`) به Claude Code بدهید:

```
Read INTEGRATION-3D.md, PROGRESS.md and rina-design-prd.md first.

The 3D room is now a pre-rendered 360° panorama (public/scene/rina-interior-pano.jpg)
shown by src/scene/environment/PanoramaRoom.tsx. This replaces stages 1–2 of the plan
(procedural shell, light lines, blades, columns, lights): do NOT model the room in code.

public/demo/index.html is a complete working reference of the client flow (PRD 2.2):
welcome → property details → 8 questions (interior/facade branches) → space persona +
2x2 portfolio → estimate with quality tiers → form. Port its behaviour and visual style
into the React app, wiring it to the real backend from the plan (Supabase, /api/estimate,
/api/leads, Resend email, admin panel). Keep the demo folder untouched as a fallback.

Constraints:
- Camera fixed at (0, 1.2, 0), rotation order YXZ; stations at yaw 0°, 90°, 180°, 270°
  (camera rotation.y = -angle); glass panels about 4.3 m from the centre.
- Accent colour is now #C8A46A (brass). Remove the old lime #C4E326 everywhere,
  including src/theme/themes.ts.
- Target device: Surface Pro 2017 (Intel HD 620, 8 GB RAM). Keep pixel ratio ≤ 1.25,
  no bloom/postprocessing, no transmission/glass physical materials — panels are
  canvas textures on planes, as in the demo.
- Prices only from the manager's rates table (is_sample label while rates are samples).
- Update PROGRESS.md when done, then run npm run build and npm test.
```
