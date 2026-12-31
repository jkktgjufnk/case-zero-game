# CASE ZERO | القضية صفر
لعبة تحقيق عربية (RTL): تسع قضايا مترابطة وقضية سرية ختامية.

**التطوير: محمد يحيى أبو جريدة** — Telegram: [@ITV_K](https://t.me/ITV_K)

## التشغيل محليًا
```bash
npm install
npm run dev        # للتطوير
npm run build      # الناتج في dist/
npx vite preview   # معاينة الناتج
```
ويمكن أيضًا فتح `dist/index.html` مباشرة: الشيفرة والخطوط مدمجة فيه، والصورة في `dist/images/`.

## النشر على GitHub Pages
1. ارفع المشروع إلى مستودع.
2. نفّذ `npm run build`.
3. ارفع **محتويات** مجلد `dist/` إلى فرع `gh-pages` (أو إلى مجلد `docs` في فرع آخر بعد إعادة تسميته).
4. من Settings ← Pages اختر الفرع والمجلد. كل المسارات نسبية، فيعمل داخل مستودع فرعي.

العمل دون اتصال: يُسجَّل `sw.js` عند فتح الموقع عبر https أو localhost، ويعمل بعد أول تحميل كامل.
عند تغيير الأصول غيّر اسم `CACHE` في `public/sw.js`.

## البنية
| المسار | المحتوى |
|---|---|
| `src/engine/` | الأنواع، المنطق والتقييم، الحفظ والترحيل، أفعال اللاعب |
| `src/data/` | قضية في كل ملف (`c01`–`c09` و`c00`) |
| `src/screens/` | البداية والمكتب والأرشيف والملف والإعدادات، و`case/` لشاشات التحقيق |
| `src/ui/` | المكونات المشتركة ورسوم المشاهد SVG |
| `tests/` | فاحص الحل، الاختبار الشامل، تدقيق الوصول |
| `docs/` | الموجز الفني، تقرير الجودة، لقطات الشاشة |
| `skills-zips/` | حزم المهارات الثلاث من مصادرها الرسمية |

تقنية: React + Vite + Tailwind (فرضتها بيئة البناء بدل Vanilla JS). الناتج ثابت بلا خادم ولا API.

## إضافة قضية
أنشئ ملفًا يصدّر `CaseDef` (انظر `engine/types.ts`)، وأضفه في `data/index.ts`، ثم شغّل الفاحص.
أول خيار في `who/motive/seq` و`options` هو الصحيح، ويُخلط عند العرض.
⚠️ الحلول موجودة في ملفات البيانات: لا تقرأها إن أردت اللعب.

## الاختبارات
```bash
# 1) قابلية الحل والاتساق
npx esbuild tests/solvability.ts --bundle --platform=node --outfile=/tmp/s.cjs && node /tmp/s.cjs
# 2) المتصفح (مرة واحدة: pip install playwright && playwright install chromium)
npm run build && npx vite preview --port 4178 &
python3 tests/e2e.py
python3 tests/a11y.py
```
