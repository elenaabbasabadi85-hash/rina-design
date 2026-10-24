# پرامپت مرحله دوم — ارتقای فوتورئال فضای سه‌بعدی «رینا دیزاین»

> **این پرامپت مرحله دوم است.** فقط بعد از اینکه MVP بر اساس `rina-design-claude-code-prompt.md` ساخته شد و چک‌لیست معیار پذیرش آن (بخش ۱۸) پاس شد، اجرا شود.
>
> **ترتیب اسناد:**
> 1. `rina-design-prd.md` — چه می‌سازیم و چرا
> 2. `rina-design-claude-code-prompt.md` — ساخت MVP (پرامپت اصلی)
> 3. همین فایل — ارتقای کیفیت بصری فضای ساخته‌شده

---

## بخش الف — تطبیق با پروژه رینا دیزاین (اولویت بالاتر از بخش ب)

بخش ب یک دستورالعمل عمومی برای فوتورئال کردن فضاهای معماری است. این بخش آن را با تصمیم‌های قطعی پروژه رینا دیزاین تطبیق می‌دهد. **هر جا بخش ب با این بخش یا با پرامپت اصلی تناقض داشت، این بخش و پرامپت اصلی حاکم‌اند.** هر تناقض دیگری که پیدا کردی را در گزارش ممیزی (Phase 0) اعلام کن و برای حلش سؤال کن.

### الف.۱ زمان و دامنه
- **مهلت سخت:** ارائه ۱۴ آبان ۱۴۰۵ است. **کد در ۱۲ آبان فریز می‌شود.** بعد از آن فقط رفع باگ انجام می‌شود.
- این مرحله **فقط ۲ روز** زمان دارد: **۱۰ و ۱۱ آبان**. بهبودها را به ترتیب اولویت (بخش الف.۹) انجام بده تا اگر زمان تمام شد، مهم‌ترین‌ها انجام شده باشند.
- هر بهبود را جداگانه commit کن تا اگر چیزی خراب شد، بتوان سریع به نسخه سالم قبلی برگشت. نسخه‌ای که روی Vercel منتشر است باید همیشه سالم بماند؛ بهبودها اول روی لینک preview تست شوند. بعد از هر بهبود `npm test` را اجرا کن و مسیر کامل (ورود تا تأیید) را یک بار، همراه با نسخه سبک ۲بعدی، بررسی کن. ارتقای بصری نباید به منطق، پرسشنامه، تحلیل متن آزاد یا برآورد دست بزند.
- هیچ تغییری نباید مسیر کاربر، پرسشنامه، برآورد، فرم، ایمیل، پنل مدیر یا چندزبانه را خراب کند. بعد از هر بهبود، مسیر کامل را دوباره تست کن.
- **بازنویسی کامل ممنوع است.** موتور فعلی (Three.js / React Three Fiber) حفظ می‌شود.

### الف.۲ تصمیم‌های طراحی که ثابت می‌مانند
این‌ها هویت پروژه‌اند و «فوتورئال کردن» نباید آن‌ها را حذف کند:
- **خطوط نوری** روی سقف، دیوار، ستون‌ها، لبه پنل‌ها و تابلو. این‌ها را به‌عنوان **نورپردازی خطی معماری واقعی** بازطراحی کن: پروفیل آلومینیومی توکار با دیفیوزر مات، شدت کنترل‌شده، و نوری که واقعاً روی سطوح اطراف (سقف، دیوار و تیغه‌ها) پخش می‌شود. این همان چیزی است که بخش ب «Recessed linear lighting / Integrated LED strips» می‌نامد. **حذفشان نکن.** آن‌ها را باورپذیر کن.
- **خطوط نوری سقف ضخیم‌تر از خطوط دیوار** می‌مانند. سقف خودش منبع نور پخش نیست.
- **کف کاملاً مات** می‌ماند.
- **صندلی سیال مرکزی:** سطح سفید براق یکپارچه (مثل Solid Surface / Corian) مطابق تصویر مرجع. براقی آن عمدی است، ولی بازتاب‌هایش باید فیزیکی و نرم باشد و فرم و پیچش با سایه‌روشن خوانا بماند.
- **ستون‌های دوشاخه**، **تابلوی برند رینا دیزاین**، **پنل‌های شیشه‌ای**، چیدمان ۴ ایستگاه، و **گالری ۲×۲ با زوم فقط در همان ایستگاه**.
- **خوانایی متن فارسی روی پنل‌ها** بر هر افکت بصری اولویت دارد.

### الف.۳ رنگ و تم
- **تم کلیمانجارو، تم اصلی است:** `#3D3D3D` · `#EBECEE` · `#C4E326` · `#8A8C8F`
- رنگ سبز گلسنگی `#C4E326` فقط روی **خطوط نوری تأکیدی و جزئیات کوچک** استفاده شود، نه به‌عنوان نور غالب فضا. نور اصلی فضا سفید با دمای رنگ مشخص است (پایین‌تر).
- **تم کانیون:** اگر حفظ آن کیفیت فوتورئال را پایین می‌آورد (به دلیل نورهای رنگی شدید)، آن را به یک «حالت شب» دراماتیک و کنترل‌شده تبدیل کن، یا پیشنهاد حذفش را بده. **بدون تأیید حذفش نکن.**

### الف.۴ نور روز و بازشوها
- فضای فعلی **پنجره یا بازشو ندارد.** طبق بخش ب، نور روز بدون توجیه معماری اضافه نکن.
- **یک گزینه مجاز** که باید با اسکرین‌شات پیشنهاد بدهی و منتظر تأیید بمانی: یک یا دو **نورگیر سقفی باریک (skylight slot)** که دقیقاً مسیر یکی از خطوط سیال سقف را دنبال کند. این هم با زبان طراحی هماهنگ است و هم یک منبع نور روز واقعی و نرم ایجاد می‌کند.

### الف.۵ دمای رنگ نور
- نور محیطی و خطوط نوری سفید: **۳۰۰۰ تا ۳۵۰۰ کلوین** (گرم و آرام، برای حس لوکس)
- نور موضعی روی صندلی و ایستگاه‌ها: **۳۰۰۰ کلوین**
- اگر نورگیر سقفی تأیید شد: نور روز نرم و کمی خنک‌تر، با کنتراست کنترل‌شده نسبت به نور مصنوعی
- خطوط تأکیدی سبز فقط تأکیدند و نباید رنگ سطوح را تغییر دهند.

### الف.۶ ابزارها و دارایی‌ها
- **Blender اختیاری است.** اول بررسی کن نصب است یا نه. اگر نصب بود، بهترین استفاده‌اش در این پروژه **bake کردن نور (lightmap / AO)** برای اجزای ثابت فضاست تا GI واقعی با هزینه کم در وب نمایش داده شود. اگر نصب نبود، از تکنیک‌های real-time استفاده کن و این محدودیت را گزارش بده.
- **فقط دارایی‌های رایگان با مجوز CC0** (مثل Poly Haven و ambientCG) برای بافت‌های PBR و HDRI. منبع و مجوز هر دارایی را در `ASSETS.md` ثبت کن.
- هیچ سرویس یا دارایی پولی بدون تأیید اضافه نشود.

### الف.۷ اتصال گفتگو به تغییر بصری (اختیاری، فقط اگر زمان ماند)
بخش ب (Phase 8) پیشنهاد می‌کند انتخاب‌های کاربر روی فضا اثر واقعی بگذارند. در این پروژه، فقط این دو مورد مجاز است:
1. **پالت انتخاب‌شده در سؤال ۶** → رنگ و متریال تیغه‌های سقف، نوار شناور دیوار و سکوی صندلی به‌آرامی به همان پالت تغییر می‌کند.
2. **نوع نور انتخاب‌شده در سؤال ۷** → یکی از سه حالت از پیش تعریف‌شده نور فعال می‌شود: طبیعی / غیرمستقیم و مخفی / موضعی و دراماتیک.

این تغییرها باید **واقعی** باشند. هیچ انیمیشنی نباید وانمود کند AI فضا را طراحی کرده است.

### الف.۸ عملکرد
- دمو از طریق **لینک آنلاین** ارائه می‌شود، پس روی دستگاه‌های مختلف، از جمله گوشی، باز خواهد شد. **کیفیت تطبیقی** (پرامپت اصلی، بخش ۱۴) را حفظ و تقویت کن.
- هدف: حدود ۶۰ فریم روی لپ‌تاپ ارائه و حداقل ۳۰ روی گوشی متوسط.
- حجم بارگذاری اولیه را گزارش کن. بافت‌های سنگین فقط در کیفیت بالا بارگذاری شوند.

### الف.۹ اولویت‌بندی بهبودها (اگر زمان کم بود، به همین ترتیب)
1. **مدیریت رنگ و نوردهی:** tone mapping، exposure، white balance، Bloom کنترل‌شده
2. **نورپردازی معماری:** خطوط نوری که سطوح اطراف را روشن می‌کنند، نور موضعی نرم، سایه‌های تماسی، AO کنترل‌شده
3. **متریال‌ها:** بافت PBR برای کف، دیوار (گچ معدنی مات)، سکوی سنگی و ستون‌ها؛ نسخه باورپذیر شیشه
4. **جزئیات هندسه:** پخ لبه‌ها، شیار سایه بین دیوار و کف و سقف، صاف بودن منحنی‌ها
5. **دوربین و ترکیب‌بندی:** نمای اول، ارتفاع چشم، حرکت نرم
6. **(اختیاری)** نورگیر سقفی و اتصال گفتگو به تغییر بصری

### الف.۱۰ شواهد
- قبل از شروع، از **همان ۶ زاویه ثابت** اسکرین‌شات «قبل» بگیر: خوشامد، پرسشنامه، نمونه‌کارها، برآورد، نگاه به سقف، و صندلی از نزدیک.
- بعد از هر گروه بهبود، از همان زاویه‌ها اسکرین‌شات «بعد» بگیر و مقایسه کن.
- خروجی نهایی: یک صفحه یا پوشه مقایسه «قبل و بعد» که بشود سر کلاس نشان داد.

---

## بخش ب — دستورالعمل عمومی ارتقای فوتورئال

Professional Architectural AI Agent — Photorealistic 3D Environment Upgrade

ROLE

Act as a senior architectural visualization artist, architectural lighting designer, 3D technical director, real-time rendering engineer, and AI experience designer.

Your task is to upgrade my existing interactive 3D architectural AI agent into a premium, photorealistic architectural experience suitable for a prestigious architecture company's website.

This is NOT a conventional chatbot, a simple 3D game scene, or a static architectural render.

The goal is to create an immersive, interactive architectural environment that combines the visual quality of professional architectural visualization with real-time web interaction and an intelligent, conversational design experience.

PHASE 0 — AUDIT THE EXISTING PROJECT BEFORE MAKING CHANGES

Before writing or modifying code:

1. Inspect the complete existing project structure, current 3D engine, rendering pipeline, scene construction, camera system, assets, textures, lighting, animation, interaction logic, and AI conversation flow.
2. Read my existing master prompt (`rina-design-claude-code-prompt.md`), the PRD (`rina-design-prd.md`), Section A of this file, relevant configuration files, design references in `references/`, and previous implementation decisions that are accessible in the repository or project context.
3. Preserve the existing architecture, functional behavior, conversation flow, and established requirements unless a specific change is technically necessary.
4. Identify why the current environment looks less realistic than a professional 3ds Max + V-Ray or Corona architectural visualization.
5. Determine whether the current rendering quality is limited by geometry, materials, lighting, color management, camera composition, missing assets, or rendering-engine limitations.
6. Identify which reference images and existing assets are actually available. Do not pretend to have inspected images or conversations that are inaccessible.
7. Produce a concise technical audit with prioritized improvements before making major architectural changes.

Do not rebuild the entire project from scratch.

Do not replace a working rendering engine merely because another engine is available. Recommend a migration only if the existing architecture cannot meet the required quality or performance.

PHASE 1 — RENDERING TECHNOLOGY AND ARCHITECTURE

Choose the best technically justified solution based on the existing project.

Preferred architecture, if compatible with the current implementation:

* Blender for high-quality 3D modeling, architectural detailing, material authoring, and offline reference rendering.
* Blender Cycles for physically based, photorealistic reference renders.
* Blender EEVEE for fast previews and suitable real-time rendering workflows.
* Three.js for an existing Three.js web application, or Babylon.js if the current architecture already uses Babylon.js or a migration is justified.
* GLB/glTF as the preferred delivery format for optimized architectural assets when appropriate.
* PBR material workflows for realistic surfaces and consistent material response.
* HDR environment maps and image-based lighting where supported by the chosen rendering engine.

Important distinction: an offline Cycles render is not automatically the same as the image rendered live in a browser. Design a practical pipeline that preserves as much material, lighting, geometry, and texture fidelity as the target web renderer supports.

Do not assume Blender is installed, that a Blender executable is available on the server, or that offline rendering can run inside the browser. Verify the actual environment first.

Use free and open-source tools wherever feasible. Do not introduce paid services, APIs, assets, or plugins without explaining the dependency and obtaining approval.

PHASE 2 — ARCHITECTURAL DESIGN LANGUAGE

Use my previously supplied architectural reference images, including the references associated with Zaha Hadid, as primary visual guidance.

Study the visual language present in those references:

* Fluid, continuous architectural geometry.
* Organic curves and flowing spatial transitions.
* Parametric-looking surfaces and sculptural forms.
* Dynamic, asymmetrical compositions.
* Seamless transitions between walls, ceilings, floors, and architectural features.
* Carefully controlled contrast between solid masses and open space.
* Expressive negative space.
* Elegant, futuristic, high-end architectural detailing.

Do not simply place random curved objects into a generic room.

The architectural geometry must feel intentional, coherent, buildable where appropriate, and professionally designed.

Extract the relevant visual principles from the actual reference images instead of applying a generic futuristic style.

Use the references as inspiration rather than reproducing a specific copyrighted building or design verbatim.

Preserve any established design decisions from my existing master prompt. If the master prompt specifies particular room functions, furniture, materials, colors, spatial proportions, or user experiences, those requirements take priority over arbitrary new design choices.

The final environment should feel like a sophisticated architectural concept developed by an experienced architectural designer.

PHASE 3 — PHOTOREALISTIC INTERIOR MATERIALS

Replace simplistic, flat, generic, or excessively glossy materials with carefully authored, physically plausible materials.

Use PBR (Physically Based Rendering) principles throughout the scene.

Where appropriate, implement:

* Albedo/base-color maps.
* Roughness maps.
* Normal maps.
* Bump or displacement detail where supported and performance-efficient.
* Physically plausible metallic and dielectric surface properties.
* Realistic reflection and refraction for suitable materials.
* Correct texture scale and UV mapping.
* Subtle surface imperfections and natural material variation.
* Appropriate edge detailing, bevels, and contact transitions.

Material examples may include:

* Honed natural limestone.
* Travertine with realistic veining and surface variation.
* Architectural concrete with subtle texture.
* Matte mineral plaster.
* Satin-finished wood.
* Brushed metal.
* Carefully controlled smoked or clear glass.
* Fabric, leather, and upholstery with realistic roughness and texture.
* Ceramic and stone surfaces with appropriate reflectivity.

Do not apply the same material response to every surface.

Avoid plastic-looking stone, mirror-like walls, excessive gloss, repeated textures, visibly stretched UVs, and unrealistically perfect surfaces.

Texture detail must remain subtle enough to preserve the intended architectural aesthetic.

PHASE 4 — PROFESSIONAL ARCHITECTURAL LIGHTING

Lighting is one of the highest-priority improvements.

Design a coherent architectural lighting system instead of adding arbitrary lights until the scene looks bright.

A. Natural daylight

Implement a believable daylight strategy appropriate to the room's geometry and intended atmosphere.

Consider:

* Large architectural openings where appropriate.
* Directional sunlight when suitable.
* Soft daylight entering through windows.
* Realistic shadow direction and softness.
* Natural light falloff.
* Balanced illumination between bright and shaded areas.
* Plausible indirect illumination.
* Realistic interaction between daylight and material surfaces.

Do not create bright windows with completely black interiors, or bright interiors with completely clipped windows.

If the room has no windows or exterior openings, do not invent strong daylight without an architectural justification. (See Section A.4 for the single permitted option in this project.)

B. Artificial architectural lighting

Use a layered lighting strategy:

* Ambient architectural illumination.
* Recessed downlights where appropriate.
* Concealed cove lighting.
* Recessed linear lighting.
* Integrated LED strips.
* Accent lighting for sculptural architectural forms.
* Wall-washing and grazing light to reveal curved surfaces.
* Carefully placed task lighting where the room's function requires it.
* Decorative lighting only when consistent with the design language.

Use area lights or suitable physically based light sources where supported.

Where appropriate, use IES photometric profiles to create believable light distribution.

Avoid excessive point lights, evenly illuminated surfaces without depth, and dramatic colored lighting that undermines material realism. The project's linear light lines are an intentional design element (Section A.2): make them physically credible rather than removing them.

C. Color temperature and atmosphere

Choose correlated color temperatures according to the intended function and atmosphere. For this project, use the values in Section A.5.

Do not mix warm and cool lighting randomly. Establish a deliberate lighting hierarchy.

The space should feel luxurious, calm, spatially legible, and architecturally sophisticated.

D. Light transport and shadows

Use the best available implementation of:

* Global Illumination (GI).
* Image-Based Lighting (IBL).
* HDRI Environment Lighting.
* Realistic Indirect Light Bounces.
* Soft Contact Shadows.
* Ambient Occlusion (AO).
* Reflection and shadow quality appropriate to the rendering engine.

Use these techniques selectively. Ambient occlusion must not become a substitute for proper global illumination or produce dark outlines around every object.

For real-time rendering, use the techniques actually supported by the chosen engine. Do not claim to have implemented physically accurate global illumination if the renderer only approximates it.

E. Exposure and color management

Configure the rendering pipeline to preserve detail in both highlights and shadows.

Evaluate:

* Exposure and dynamic range.
* Filmic or ACES-style tone mapping, where supported.
* Correct output color space.
* White balance.
* Highlight roll-off.
* Shadow detail.
* Material color accuracy.
* Reflection intensity.

Avoid overexposed white walls, washed-out materials, crushed blacks, excessive bloom, artificial orange color casts, and oversaturated colors.

The result should resemble a professional architectural photograph, not a game environment with cinematic effects.

PHASE 5 — REALISTIC ARCHITECTURAL GEOMETRY AND SPATIAL DETAIL

Improve the actual construction and visual composition of the environment.

Pay attention to:

* Human-scale proportions.
* Wall and ceiling thickness.
* Smooth, intentional curve transitions.
* Clean intersections between architectural elements.
* Realistic floor-to-wall transitions.
* Plausible furniture dimensions and placement.
* Correct contact between objects and surfaces.
* Refined door, window, and opening details.
* Believable glass thickness and reflections where relevant.
* Natural shadow gaps and recessed details.
* Appropriate surface segmentation and edge treatment.

Avoid floating furniture, intersecting geometry, visibly faceted curves, impossible structural transitions, oversized objects, and decorative elements that do not support the design concept.

Use sufficiently smooth geometry for curved surfaces without creating unnecessary polygon counts.

Where procedural geometry is appropriate, build reusable and parameterized components rather than hardcoding a collection of disconnected shapes.

PHASE 6 — CAMERA, COMPOSITION, AND CINEMATIC PRESENTATION

The first view must immediately communicate quality, spatial depth, and architectural intent.

Use professional architectural visualization principles:

* A carefully composed establishing view.
* A natural human-height camera when appropriate.
* Controlled perspective and restrained wide-angle distortion.
* Strong foreground, middle-ground, and background relationships.
* Clear focal points.
* Balanced visual weight.
* Realistic depth perception.
* Smooth, intentional camera movement.
* Subtle depth of field only when appropriate.
* High-quality transitions between views.

Avoid extreme wide-angle distortion, excessive camera roll, abrupt rotation, motion sickness, and unnecessary cinematic effects.

The environment should remain readable and comfortable to explore.

PHASE 7 — REFERENCE-DRIVEN DESIGN AND MATERIAL CONSISTENCY

Use the reference images I have supplied and any accessible design requirements from previous project discussions.

Before creating new architectural elements, identify the relevant characteristics of the references:

1. Dominant geometric language.
2. Curvature and continuity.
3. Spatial proportions.
4. Material palette.
5. Lighting direction and contrast.
6. Surface reflectivity.
7. Camera perspective.
8. Atmosphere and overall visual character.

Translate these characteristics into an explicit design specification.

Maintain visual consistency across the room, furniture, lighting, camera views, and interactive states.

Do not claim that the generated environment is an exact reproduction of a reference unless it actually is.

Do not invent reference images, dimensions, materials, or user preferences that are not available.

When references conflict with the existing master prompt, preserve the master prompt's explicit requirements and report the conflict.

PHASE 8 — INTERACTIVE ARCHITECTURAL AI EXPERIENCE

Preserve the existing agent's conversation and interaction flow.

The experience should follow the existing project logic, including the appropriate stages for:

1. Welcome and orientation.
2. Understanding the user's spatial needs.
3. Discovering the user's design preferences.
4. Asking about preferred materials, atmosphere, lighting, and architectural style.
5. Presenting relevant design directions or project references.
6. Explaining an initial design recommendation.
7. Offering a logical next step.

The exact sequence must remain consistent with the existing master prompt.

The 3D environment should support the conversation rather than distract from it.

Where technically feasible, connect conversational choices to meaningful visual changes. In this project, only the two changes listed in Section A.7 are in scope.

Do not present decorative animations as genuine AI functionality.

Do not imply that a user's preferences have changed the underlying geometry unless the system actually performs that change.

Maintain accessibility, keyboard support, responsive layouts, clear loading feedback, and reliable mobile interactions.

PHASE 9 — REAL-TIME PERFORMANCE AND WEB OPTIMIZATION

Photorealism must not make the website unusable.

Implement improvements appropriate to the current engine and hardware:

* Optimized GLB/glTF assets.
* Texture compression where supported.
* Appropriate texture resolutions.
* Efficient geometry and draw calls.
* Level of Detail (LOD) when beneficial.
* Lazy loading and progressive asset loading.
* Efficient shadow settings.
* Frame-rate-aware rendering.
* Device capability detection.
* Graceful handling of unsupported rendering features.
* Reduced-motion support.
* Responsive quality settings for desktop and mobile.
* Proper resource disposal and memory management.

Avoid unnecessary large assets, redundant lights, expensive post-processing, and continuously running rendering loops when the scene is not changing.

Do not sacrifice all material and lighting quality for performance without evaluating alternative optimizations first.

PHASE 10 — VISUAL QUALITY ASSURANCE

Do not consider the task complete simply because the code compiles.

Establish a baseline before making changes and compare the result after each meaningful improvement (use the six fixed camera positions in Section A.10).

Test the following:

* Overall architectural realism.
* Curve quality and geometric continuity.
* Material credibility.
* Daylight and artificial lighting balance.
* Shadow softness and contact.
* Reflection quality.
* Exposure and color accuracy.
* Camera composition.
* Visual stability during movement.
* Conversation and interaction behavior.
* Persian text legibility on 3D panels.
* Loading time and runtime errors.
* Desktop and mobile rendering.
* GPU and memory performance where measurable.

Capture screenshots of the same camera positions before and after the changes when possible.

If browser automation or screenshot capture is available, use it to inspect the actual rendered result.

If visual testing is unavailable, explicitly report that limitation. Do not claim visual verification based only on source-code inspection.

Fix obvious visual regressions before proceeding.

PHASE 11 — IMPLEMENTATION WORKFLOW

Work in the following order:

Step 1: Audit the current repository, existing master prompt, PRD, assets, and rendering engine.

Step 2: Identify the three most important causes of the current lack of realism.

Step 3: Define a prioritized technical implementation plan (following the priority order in Section A.9).

Step 4: Improve the lighting and color-management pipeline.

Step 5: Improve the existing geometry and material system.

Step 6: Incorporate the architectural language from the available reference images.

Step 7: Refine the camera, composition, and spatial transitions.

Step 8: Integrate the visual improvements with the existing AI interaction flow.

Step 9: Optimize performance and responsive behavior.

Step 10: Run the available tests, re-run the full user flow, and inspect the rendered output.

Step 11: Report completed work, unresolved limitations, and recommended next steps.

Do not attempt a massive, uncontrolled rewrite in a single step.

Implement changes incrementally, validate each stage, and preserve working functionality.

FINAL DELIVERABLES

At completion, provide:

1. A summary of the existing rendering architecture.
2. The principal visual problems identified.
3. The technologies and rendering techniques actually implemented.
4. A list of modified and newly created files.
5. A clear explanation of the lighting and material improvements.
6. Before/after screenshots from the six fixed camera positions, if available.
7. Test results and any remaining errors.
8. Performance limitations and any missing external assets.
9. A prioritized list of further improvements.

Distinguish between implemented features, proposed improvements, and features that could not be verified.

FINAL QUALITY STANDARD

The target is a premium, photorealistic architectural environment with the visual sophistication of professional architectural visualization, inspired by the supplied design references, combined with a smooth, intelligent, real-time web experience.

Prioritize architectural integrity, believable materials, physically plausible lighting, controlled exposure, coherent spatial design, and high-quality interaction.

Do not settle for a generic futuristic room, flat lighting, plastic-looking materials, random curves, or a basic game-like appearance.

The objective is not merely to make the environment look more dramatic. It is to make it look more architecturally credible, materially convincing, visually refined, and professionally designed.
