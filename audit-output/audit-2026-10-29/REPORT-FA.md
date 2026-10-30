# گزارش ممیزی مینادنت — ۲۹ اکتبر ۲۰۲۶

نسخه بررسی‌شده: 3.8.9، commit: eab21aa. محل بررسی: ریشه فعال C:/Users/mosta/Desktop/Minadent-Audit؛ پوشه تو‌در‌توی Minadent-Audit نسخه مرجع این اجرا نیست.

**نتیجه: نسخه فعلی برای تأیید انتشار از نظر امنیت و سلامت همگام‌سازی آماده نیست.** 25 یافته ثبت شده است. بررسی کد، اجرای تست و بازتولید محلی از وضعیت سرور زنده جدا شده‌اند. این گزارش ادعای کشف همه ایرادهای ممکن یا گواهی انطباق پزشکی/حقوقی نیست.

## نتایج اجرای تازه

| بررسی | نتیجه | شاهد |
|---|---|---|
| مجموعه تست ریشه، اجرای مستقیم بدون انتشار | 303/303 موفق | root-suite.log |
| Vitest کامل | 1764 موفق، 31 ناموفق از 1795؛ 14 فایل ناموفق از 141 | vitest.json، unit-failures.md |
| TypeScript برنامه و تست‌ها | هر دو exit 0 | typecheck.log، typecheck-tests.log |
| TypeScript کتابخانه‌ها و API | موفق | typecheck-libs.log، typecheck-api.log |
| ساخت frontend و API | هر دو موفق؛ frontend با URL و کلید ساختگی مخصوص ممیزی | build.log، build-api.log |
| ESLint | 10 خطا، 364 هشدار | eslint.json |
| Prettier | 346 فایل ناسازگار | format.log |
| وابستگی‌ها | 34 هشدار: 1 بحرانی، 12 بالا، 17 متوسط، 4 پایین | dependency-audit.json |
| مرورگر دسکتاپ و viewport آیفون | 46 موفق، 12 ناموفق، 4 ردشده، 0 ناپایدار | e2e.json، e2e-artifacts |
| بازتولیدهای امنیت و داده | 10 probe محلی + 3 probe مرورگر | reproductions.json، browser-reproductions.json |

تعداد suiteهای تو‌در‌توی Vitest با تعداد فایل‌ها فرق دارد؛ تعداد فایل واقعی از testResults محاسبه شده است. عبور ساخت و ۳۰۳ تست ریشه، شکست مجموعه کامل و ایرادهای امنیتی را رفع نمی‌کند.

## فهرست اولویت‌دار

| شناسه | اولویت | ایراد | محل |
|---|---|---|---|
| A01 | P0 | ورود مدیر بدون اعتبارسنجی رمز در حالت آفلاین | [artifacts/minadent/src/lib/auth.ts:533](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/lib/auth.ts:533) |
| A02 | P0 مشروط به پذیرش کانال عمومی در سرور | انتشار و پذیرش اطلاعات بالینی در کانال عمومی مشترک | [artifacts/minadent/src/lib/realtimeSync.ts:389](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/lib/realtimeSync.ts:389) |
| A03 | P1 | ساخت حساب مالک برای کلینیک دیگر از مسیر دعوت کارکنان | [artifacts/minadent/supabase/functions/invite-staff/index.ts:145](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/supabase/functions/invite-staff/index.ts:145) |
| A04 | P1 | نمایش اطلاعات بیمار پس از حذف احراز هویت و با وجود قفل برنامه | [artifacts/minadent/src/components/Layout.tsx:1207](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/components/Layout.tsx:1207) |
| A05 | P1 | ادغام تعارض با مبنای اشتباه، داده جدید سرور را از بین می‌برد | [artifacts/minadent/src/lib/sync.ts:365](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/lib/sync.ts:365) |
| A06 | P1 | حذف عملیات صف بدون اثبات به‌روزرسانی سرور | [artifacts/minadent/src/lib/sync.ts:385](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/lib/sync.ts:385) |
| A07 | P1 | مسیر Realtime و Mesh محافظت صف آفلاین را دور می‌زند | [artifacts/minadent/src/lib/realtimeSync.ts:226](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/lib/realtimeSync.ts:226) |
| A08 | P1 | جاافتادن دائمی رکوردها در دریافت بیش از ۵۰۰ ردیف | [artifacts/minadent/src/lib/sync.ts:187](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/lib/sync.ts:187) |
| A09 | P1 | بازیابی پشتیبان خودکار تراکنشی نیست و می‌تواند داده را نیمه‌کاره پاک کند | [artifacts/minadent/src/lib/autoBackup.ts:71](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/lib/autoBackup.ts:71) |
| A10 | P1 | نمایش نشان ضدجعل بدون تولید یا ذخیره مهر دیجیتال | [artifacts/minadent/src/components/SignatureCanvas.tsx:142](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/components/SignatureCanvas.tsx:142) |
| A11 | P1 | تابع SHA-256 متن فارسی را هش نمی‌کند | [artifacts/minadent/src/lib/signatureSecurity.ts:69](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/lib/signatureSecurity.ts:69) |
| A12 | P1 | توکن امضا به محتوای تصویر وابسته نیست و HMAC واقعی ندارد | [artifacts/minadent/src/lib/signatureSecurity.ts:128](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/lib/signatureSecurity.ts:128) |
| A13 | P1 | نبود پروفایل کاربر به دسترسی مالک تبدیل می‌شود | [artifacts/minadent/src/components/Layout.tsx:416](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/components/Layout.tsx:416) |
| A14 | P1 | دستور تست ریشه پس از موفقیت، commit و انتشار اجرا می‌کند | [package.json:6](C:/Users/mosta/Desktop/Minadent-Audit/package.json:6) |
| A15 | P1 | فرایند CI اسکریپت ناموجود test:unit را فراخوانی می‌کند | [.github/workflows/verify.yml:28](C:/Users/mosta/Desktop/Minadent-Audit/.github/workflows/verify.yml:28) |
| A16 | P2 | دکمه‌های چاپ، بازگشت و اشتراک با CSP انتشار اجرا نمی‌شوند | [artifacts/minadent/src/lib/printDocument.ts:131](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/lib/printDocument.ts:131) |
| A17 | P2 | هش اسکریپت آغازین در پیکربندی انتشار داخلی قدیمی است | [artifacts/minadent/vercel.json:10](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/vercel.json:10) |
| A18 | P2 | روز سالن انتظار UTC و در زمان بازشدن ثابت می‌شود | [artifacts/minadent/src/pages/WaitingRoomDisplay.tsx:75](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/pages/WaitingRoomDisplay.tsx:75) |
| A19 | P2 | چندکلینیکی بودن با شناسه ثابت کلینیک سازگار نیست | [artifacts/minadent/src/lib/supabase.ts:4](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/lib/supabase.ts:4) |
| A20 | P2 | کنترل دسترسی حسابدار با قرارداد تست‌ها ناسازگار است | [artifacts/minadent/src/lib/permissions.ts:68](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/lib/permissions.ts:68) |
| A21 | P2 | نقض دسترس‌پذیری در صفحه‌ها و مودال‌ها | [artifacts/minadent/src/pages/Inventory.tsx:432](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/pages/Inventory.tsx:432) |
| A22 | P2 | حالت نمایشی می‌تواند با فهرست بیماران خالی آغاز شود | [artifacts/minadent/src/lib/demoMode.ts:195](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/lib/demoMode.ts:195) |
| A23 | P2 | زیرساخت تست و قراردادهای آزمون نیاز به اصلاح دارند | [artifacts/minadent/src/test/setup.ts:2](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/test/setup.ts:2) |
| A24 | P2 | گیت تحلیل کد قرمز و قالب‌بندی ناسازگار است | [artifacts/minadent/src/lib/dentalTraumaIadtEngine.ts:88](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/lib/dentalTraumaIadtEngine.ts:88) |
| A25 | P2؛ اولویت هر وابستگی بر اساس مسیر مصرف | ۳۴ هشدار امنیتی در وابستگی‌های قفل‌شده | [pnpm-lock.yaml:1](C:/Users/mosta/Desktop/Minadent-Audit/pnpm-lock.yaml:1) |

## شرح و شواهد

### A01 — ورود مدیر بدون اعتبارسنجی رمز در حالت آفلاین

**اولویت:** P0 — [artifacts/minadent/src/lib/auth.ts:533](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/lib/auth.ts:533)

تشخیص مالک صرفاً با ایمیل ثابت انجام می‌شود. offlineFallbackSignIn بدون نیاز به سابقه ورود، signInOffline را با نقش owner اجرا می‌کند. signInOffline نیز در نبود کش هویت جدید می‌سازد. قطع شبکه یا خطای شبکه هنگام ورود، این مسیر را فعال می‌کند.

**شاهد:** مرورگر Chromium با پروفایل کاملاً خالی: navigator.onLine=false، ایمیل مالک و یک رمز عمداً غلط؛ فرم ورود بسته شد و نقش owner در کش ثبت شد. browser-reproductions.json و offline-owner.png. این آزمون دسترسی محلی را اثبات می‌کند؛ توکن واقعی سرور ایجاد نشده است.

**اصلاح پیشنهادی:** حذف استثنای ایمیل مالک؛ ورود آفلاین فقط برای هویت قبلاً احرازشده و با کنترل محلی معتبر، انقضا و محدودیت نقش.

### A02 — انتشار و پذیرش اطلاعات بالینی در کانال عمومی مشترک

**اولویت:** P0 مشروط به پذیرش کانال عمومی در سرور — [artifacts/minadent/src/lib/realtimeSync.ts:389](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/lib/realtimeSync.ts:389)

کانال private:true ندارد و نام آن برای همه یکسان است. درخواست mesh صرفاً clinicId ارسالی را بررسی می‌کند و رکوردهای کامل بیمار، درمان، پرداخت و اطلاعات دیگر را برای درخواست‌کننده پخش می‌کند. دریافت‌کننده نیز داده پیام را مستقیماً در IndexedDB می‌نویسد. بررسی نقش و عضویت سمت کد وجود ندارد. شناسه هدف در محتوای پیام مانع شنود دیگر مشترکان نیست.

**شاهد:** اجرای handler واقعی با وابستگی‌های ساختگی: درخواست peer ناشناس با sinceTimestamp=0 داده پزشکی ساختگی را برگرداند؛ پاسخ با envelope کلینیک A حتی رکورد clinic-B را وارد کرد. reproductions.json. طبق مستندات رسمی، کنترل دسترسی Broadcast به private:true و RLS روی realtime.messages نیاز دارد. وضعیت Allow public access سرور بررسی نشده؛ اگر بسته باشد این اتصال عمومی باید شکست بخورد.

**اصلاح پیشنهادی:** کانال خصوصی جدا برای هر کلینیک، مجوزهای عضویت و نقش در سرور، حذف ارسال داده حساس در Broadcast و دریافت داده از API مجاز؛ اعتبارسنجی ردیف‌ها و فرستنده.

### A03 — ساخت حساب مالک برای کلینیک دیگر از مسیر دعوت کارکنان

**اولویت:** P1 — [artifacts/minadent/supabase/functions/invite-staff/index.ts:145](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/supabase/functions/invite-staff/index.ts:145)

تابع فقط owner بودن درخواست‌کننده را چک می‌کند، سپس clinic_id دلخواه بدنه را با service role ثبت می‌کند. مالک کلینیک A می‌تواند برای کلینیک B حساب با نقش owner بسازد. staff_id و doctor_id هم به کلینیک درخواست‌کننده مقید نشده‌اند.

**شاهد:** تابع واقعی در محیط محلی با Auth و DB ساختگی اجرا شد: callerClinic=A، body.clinic_id=B، access_role=owner؛ پاسخ 200 و درج نقش owner در B. reproductions.json. نسخه مستقر تابع بررسی نشده است.

**اصلاح پیشنهادی:** clinic_id را از پروفایل احرازشده سرور بگیرید؛ هر شناسه کارکنان و پزشک را نیز به همان کلینیک مقید کنید؛ is_active مالک را بررسی کنید.

### A04 — نمایش اطلاعات بیمار پس از حذف احراز هویت و با وجود قفل برنامه

**اولویت:** P1 — [artifacts/minadent/src/components/Layout.tsx:1207](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/components/Layout.tsx:1207)

صفحه سالن انتظار پیش از کنترل نشست و قفل برنامه برگردانده می‌شود. signOut فقط داده‌های احراز هویت را پاک می‌کند و جداول بالینی مشترک IndexedDB باقی می‌مانند. WaitingRoomDisplay اطلاعات کامل بیماران و نوبت‌ها را می‌خواند و در حالت پیش‌فرض، نام کامل را نمایش می‌دهد.

**شاهد:** مرورگر: یک بیمار و نوبت ساختگی در IndexedDB ثبت شد؛ کلیدهای احراز هویت مطابق پاکسازی signOut حذف و قفل فعال شد؛ پس از reload مسیر waiting-room نام کامل بیمار دیده شد. browser-reproductions.json و waiting-room-unauthenticated.png. برای این آزمون پاکسازی ذخیره‌سازی خروج بازسازی شد؛ کلیک واقعی خروج در این probe انجام نشد.

**اصلاح پیشنهادی:** نمایشگر با توکن محدود مستقل و داده حداقلی؛ مرز داده کاربر و دستگاه؛ سیاست خروج و نگهداری صف آفلاین بدون حذف کور داده همگام‌نشده.

### A05 — ادغام تعارض با مبنای اشتباه، داده جدید سرور را از بین می‌برد

**اولویت:** P1 — [artifacts/minadent/src/lib/sync.ts:365](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/lib/sync.ts:365)

در تعارض نسخه، serverRow هم مبنا و هم نسخه دیگر فرض می‌شود؛ payload قدیمی روی آن ریخته و همیشه doctor نام‌گذاری می‌شود. بنابراین تغییر قدیمی فقط یک تغییر یک‌طرفه به نظر می‌رسد و hasConflict=false می‌شود. هیچ snapshot واقعی از مبنای مشترک نگهداری نشده است.

**شاهد:** بازاجرای دقیق آرگومان‌ها: allergies سرور=penicillin و payload قدیمی=none؛ خروجی none و hasConflict=false. reproductions.json.

**اصلاح پیشنهادی:** نگهداری snapshot مبنا و patch فیلدی واقعی؛ نقش ثبت‌شده معتبر؛ تعارض‌های واقعی را تا انتخاب صریح کاربر نگه دارید.

### A06 — حذف عملیات صف بدون اثبات به‌روزرسانی سرور

**اولویت:** P1 — [artifacts/minadent/src/lib/sync.ts:385](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/lib/sync.ts:385)

به‌روزرسانی دوم ادغام، شرط sync_version دارد ولی فقط error را بررسی می‌کند. PostgREST برای تطبیق صفر ردیف خطا نمی‌دهد. با ویرایش سوم همزمان، صف حذف و pushedCount زیاد می‌شود، در حالی که نوشتن انجام نشده است.

**شاهد:** اجرای pushQueue واقعی در شبیه‌ساز: هر دو update مقدار data=[] و error=null دادند؛ sync_queue.delete برای همان عملیات اجرا شد. reproductions.json / SYNC-FALSE-ACK.

**اصلاح پیشنهادی:** بررسی تعداد و شناسه ردیف‌های برگشتی؛ در صفر ردیف، retry یا تعارض حفظ شود؛ پاکسازی صف فقط بعد از تأیید نوشتن.

### A07 — مسیر Realtime و Mesh محافظت صف آفلاین را دور می‌زند

**اولویت:** P1 — [artifacts/minadent/src/lib/realtimeSync.ts:226](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/lib/realtimeSync.ts:226)

handleIncomingChange داده ورودی را روی ردیف موجود می‌نویسد و handleMeshSyncResponse بدون مقایسه نسخه یا صف bulkPut می‌کند. بنابراین حتی داده دارای ویرایش همگام‌نشده می‌تواند با نسخه کهنه peer جایگزین شود. محافظ pendingRecordIdsFor در pullTable این مسیر را پوشش نمی‌دهد.

**شاهد:** اجرای handler واقعی: local-unsynced به remote-stale تغییر کرد. هیچ خواندنی از sync_queue در این ماژول وجود ندارد. reproductions.json.

**اصلاح پیشنهادی:** همه مسیرهای دریافت باید از یک سیاست نسخه و حفاظت صف مشترک عبور کنند؛ پیام صرفاً اعلان تغییر باشد.

### A08 — جاافتادن دائمی رکوردها در دریافت بیش از ۵۰۰ ردیف

**اولویت:** P1 — [artifacts/minadent/src/lib/sync.ts:187](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/lib/sync.ts:187)

دریافت فقط limit(500) دارد؛ نه صفحه‌بندی، نه ترتیب قطعی. نشانگر به بزرگ‌ترین زمان همین مجموعه محدود می‌رود و درخواست بعدی فقط زمان بزرگ‌تر را می‌گیرد. ردیف‌های دریافت‌نشده با زمان کوچک‌تر یا مساوی دیگر دیده نمی‌شوند.

**شاهد:** pullTable واقعی با ۶۰۰ ردیف و ترتیب مجاز نزولی شبیه‌سازی شد: پس از دو دریافت فقط ۵۰۰ ردیف محلی و ۱۰۰ ردیف جاافتاده باقی ماند. reproductions.json.

**اصلاح پیشنهادی:** صفحه‌بندی کامل با ترتیب updated_at و id؛ نشانگر ترکیبی برای زمان‌های برابر؛ پایان همه صفحات پیش از ثبت نشانگر پایدار.

### A09 — بازیابی پشتیبان خودکار تراکنشی نیست و می‌تواند داده را نیمه‌کاره پاک کند

**اولویت:** P1 — [artifacts/minadent/src/lib/autoBackup.ts:71](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/lib/autoBackup.ts:71)

هر جدول جدا clear و bulkPut می‌شود. خطای میانه، جدول قبلی را به نسخه قدیمی برده و جدول جاری را خالی باقی می‌گذارد. هماهنگی با sync_queue و sync_meta نیز وجود ندارد؛ reload می‌تواند تغییرات قدیمی صف را روی بازیابی اعمال کند.

**شاهد:** تابع واقعی با دو جدول ساختگی: خطای نوشتن payments پس از clear باعث شد patients=old-patient و payments=[] شود. reproductions.json. مسیر AutoBackupCard در Settings همین تابع را فراخوانی می‌کند.

**اصلاح پیشنهادی:** اعتبارسنجی کامل و تراکنش واحد، توقف موتور همگام‌سازی، و سیاست روشن هماهنگی نسخه پشتیبان با صف و نشانگرها.

### A10 — نمایش نشان ضدجعل بدون تولید یا ذخیره مهر دیجیتال

**اولویت:** P1 — [artifacts/minadent/src/components/SignatureCanvas.tsx:142](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/components/SignatureCanvas.tsx:142)

onEnd فقط تصویر امضا را برمی‌گرداند؛ sealDocumentSignature و onEnvelopeChange وارد شده‌اند ولی فراخوانی نمی‌شوند. با وجود این، به محض وجود امضا و documentContent پیام SHA-256 و غیرقابل‌تغییر نمایش داده می‌شود. PatientDetail فقط signature_data را ثبت می‌کند.

**شاهد:** جست‌وجوی همه مصرف‌کنندگان و خواندن onEnd و فرم رضایت‌نامه؛ تولید/ذخیره/تأیید envelope به جریان واقعی وصل نیست.

**اصلاح پیشنهادی:** وصل‌کردن تولید و ذخیره مهر معتبر به سند، کنترل تغییرات بعد از امضا، و حذف ادعای ضدجعل تا زمانی که واقعاً بررسی شود.

### A11 — تابع SHA-256 متن فارسی را هش نمی‌کند

**اولویت:** P1 — [artifacts/minadent/src/lib/signatureSecurity.ts:69](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/lib/signatureSecurity.ts:69)

برای هر نویسه خارج از یک بایت، رشته خالی برمی‌گرداند. هر دو متن فارسی متفاوت هش خالی دارند و مقایسه آن‌ها موفق می‌شود. این ماژول در رابط فعلی به جریان ذخیره مهر وصل نیست، ولی API آن و تست موجود خراب‌اند.

**شاهد:** رضایت بیمار و عدم رضایت بیمار هر دو digest خالی دارند؛ verifyDocumentSignature متن تغییرکرده را معتبر دانست. ۲ تست signatureSecurity موجود نیز ناموفق‌اند.

**اصلاح پیشنهادی:** Web Crypto digest روی TextEncoder UTF-8؛ آزمون متن فارسی و Unicode و نمونه‌های مرجع.

### A12 — توکن امضا به محتوای تصویر وابسته نیست و HMAC واقعی ندارد

**اولویت:** P1 — [artifacts/minadent/src/lib/signatureSecurity.ts:128](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/lib/signatureSecurity.ts:128)

توکن از هش سند، کدملی، زمان و فقط طول تصویر ساخته می‌شود. جایگزینی تصویر با تصویر هم‌طول کشف نمی‌شود. هیچ کلید محرمانه‌ای در الگوریتمی با نام HMAC-VERIFIED وجود ندارد؛ داشتن همه فیلدها برای بازتولید آن کافی است.

**شاهد:** تغییر data:image/png;base64,AAAA به همان پیشوند با BBBB بدون تغییر توکن، isValid=true داد. reproductions.json.

**اصلاح پیشنهادی:** هش بایت‌های واقعی تصویر و سند؛ امضای کلیددار معتبر سمت سرور و نگهداری رویداد تأیید؛ نام‌گذاری مطابق قابلیت واقعی.

### A13 — نبود پروفایل کاربر به دسترسی مالک تبدیل می‌شود

**اولویت:** P1 — [artifacts/minadent/src/components/Layout.tsx:416](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/components/Layout.tsx:416)

در چند محل Layout، نشست بدون profile به owner تبدیل می‌شود. loadProfile در خطای شبکه یا نبود ردیف کاربر می‌تواند profile را خالی نگه دارد ولی نشست باقی می‌ماند. در دستگاه دارای کش بالینی، این تصمیم مجوزهای محلی گسترده می‌دهد؛ RLS سرور به‌تنهایی از خواندن کش محلی محافظت نمی‌کند.

**شاهد:** ردیابی loadProfile و سه محاسبه effectiveRole در Layout؛ این مورد تحلیل مسیر کد است و probe مستقل مرورگر برای آن اجرا نشده است.

**اصلاح پیشنهادی:** پیش‌فرض بدون دسترسی؛ بازنشدن داده تا داشتن profile معتبر و منطبق با user.id و clinic_id.

### A14 — دستور تست ریشه پس از موفقیت، commit و انتشار اجرا می‌کند

**اولویت:** P1 — [package.json:6](C:/Users/mosta/Desktop/Minadent-Audit/package.json:6)

npm test/pnpm test صرفاً تست نیست: بعد از verify-suite، git-deploy فایل‌ها را stage و commit می‌کند، به main push و انتشار Vercel را اجرا می‌کند. همچنین این دستور Vitest کامل را اجرا نمی‌کند.

**شاهد:** package.json و scripts/git-deploy.mjs خوانده شد. فقط verify-suite مستقیماً اجرا شد: 303/303 موفق، در مقابل ۳۱ شکست Vitest. دستور انتشار عمداً اجرا نشد.

**اصلاح پیشنهادی:** جداسازی صریح test از deploy؛ test به مجموعه کامل و بدون تغییر Git یا انتشار متصل شود.

### A15 — فرایند CI اسکریپت ناموجود test:unit را فراخوانی می‌کند

**اولویت:** P1 — [.github/workflows/verify.yml:28](C:/Users/mosta/Desktop/Minadent-Audit/.github/workflows/verify.yml:28)

package.json برنامه فقط test، test:watch و test:coverage دارد. گام Run Unit Tests با script ناموجود متوقف می‌شود و گام E2E بعدی اجرا نخواهد شد. این فرایند lint را نیز اجرا نمی‌کند.

**شاهد:** تطبیق مستقیم فایل workflow با package.json؛ فهرست اسکریپت‌ها و ساختار موجود بررسی شد. GitHub Actions واقعی از این نشست اجرا نشده است.

**اصلاح پیشنهادی:** اصلاح نام دستور؛ اضافه‌کردن گیت lint و کنترل گزارش شکست‌ها پیش از انتشار.

### A16 — دکمه‌های چاپ، بازگشت و اشتراک با CSP انتشار اجرا نمی‌شوند

**اولویت:** P2 — [artifacts/minadent/src/lib/printDocument.ts:131](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/lib/printDocument.ts:131)

اسناد چاپی پنجره جدید، اسکریپت inline و onclick دارند؛ سیاست script-src ریشه فقط self و یک hash مجاز دارد. hash اسکریپت چاپ و unsafe-hashes برای رویدادها وجود ندارد. پنجره about:blank سیاست را از صفحه سازنده به ارث می‌برد.

**شاهد:** Chromium با CSP دقیق vercel.json ریشه و window.open/document.write: هم اسکریپت و هم onclick اجرا نشدند. browser-reproductions.json / PRINT-CSP. این یک بازتولید محلی سیاست انتشار است، نه بررسی HTTP سایت زنده.

**اصلاح پیشنهادی:** صفحه چاپ با فایل JS مجاز و addEventListener؛ حذف نیاز به inline handlers بدون ضعیف‌کردن CSP.

### A17 — هش اسکریپت آغازین در پیکربندی انتشار داخلی قدیمی است

**اولویت:** P2 — [artifacts/minadent/vercel.json:10](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/vercel.json:10)

آزمون cspInlineScript نشان می‌دهد hash اسکریپت واقعی index.html در vercel.json داخل برنامه مجاز نیست. پیکربندی ریشه در همین آزمون پاس شده؛ اثر این ایراد وابسته به ریشه انتخابی استقرار است.

**شاهد:** cspInlineScript.test.ts: انتظار sha256-EduV6QCGCcI5ZwWaqY5z3dVDe+YadvnHdYbEtLW2jb0=؛ یک تست ناموفق. این را با مشکل جداگانه صفحه چاپ یکی نگیرید.

**اصلاح پیشنهادی:** یک منبع واحد CSP و تولید خودکار hash از نسخه واقعی index.html برای همه روش‌های استقرار.

### A18 — روز سالن انتظار UTC و در زمان بازشدن ثابت می‌شود

**اولویت:** P2 — [artifacts/minadent/src/pages/WaitingRoomDisplay.tsx:75](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/pages/WaitingRoomDisplay.tsx:75)

todayStr با toISOString و dependency خالی محاسبه می‌شود؛ قبل از نیمه‌شب UTC با روز محلی تهران تفاوت دارد و حتی بعد از عبور از نیمه‌شب تا reload عوض نمی‌شود. ساعت صفحه هر ثانیه به‌روز می‌شود ولی فیلتر نوبت‌ها نه.

**شاهد:** کد loadData و فیلتر date===todayStr بررسی شد. مثال: 2026-10-29T21:00:00Z در تهران ۳۰ اکتبر است ولی todayStr هنوز ۲۹ اکتبر می‌شود.

**اصلاح پیشنهادی:** تاریخ محلی منطقه زمانی کلینیک، بازحساب با تغییر روز و آزمون عبور از نیمه‌شب.

### A19 — چندکلینیکی بودن با شناسه ثابت کلینیک سازگار نیست

**اولویت:** P2 — [artifacts/minadent/src/lib/supabase.ts:4](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/lib/supabase.ts:4)

API و همگام‌سازی شناسه ثابت کلینیک را مصرف می‌کنند و از profile.clinic_id استفاده نمی‌کنند. کاربر کلینیک دیگر روی دستگاه با کش قدیمی به همان داده محلی کلینیک ثابت وصل می‌شود یا درخواست‌هایش با RLS رد می‌شوند. توابع tenantSecurity این مسیرها را کنترل نمی‌کنند.

**شاهد:** api.ts و sync.ts با CLINIC_ID ثابت فیلتر/ثبت می‌کنند؛ fetchPatient حتی فقط id را از IndexedDB می‌خواند. رفتار چندکلینیکی واقعی روی سرور آزمایش نشده است.

**اصلاح پیشنهادی:** tenant فعال معتبر از نشست؛ فضای ذخیره و صف جدا یا فیلتر اجباری tenant و پاکسازی کنترل‌شده هنگام تعویض حساب.

### A20 — کنترل دسترسی حسابدار با قرارداد تست‌ها ناسازگار است

**اولویت:** P2 — [artifacts/minadent/src/lib/permissions.ts:68](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/lib/permissions.ts:68)

نقش accountant شامل /patients است و canAccess همان مجوز را به /patients/:id هم می‌دهد. دو تست صریح که انتظار عدم دسترسی به پرونده درمانی دارند شکست خوردند. این یک ناسازگاری قطعی بین سیاست کد و تست است؛ سیاست کسب‌وکار باید مشخص کند کدام درست است.

**شاهد:** permissions.test.ts:58 و :84؛ expected false ولی true. داده پزشکی از همان صفحه PatientDetail در دسترس محلی است.

**اصلاح پیشنهادی:** نمای مالی محدود جدا از پرونده کامل؛ یکسان‌سازی سیاست رابط، RLS و تست پذیرش نقش‌ها.

### A21 — نقض دسترس‌پذیری در صفحه‌ها و مودال‌ها

**اولویت:** P2 — [artifacts/minadent/src/pages/Inventory.tsx:432](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/pages/Inventory.tsx:432)

آزمون واقعی axe روی مرورگر، تضاد رنگ ناکافی متن سفید روی #0d9488 را در بیمه، انبار، نسخه، انتظار، آرشیو و یادآوری گزارش کرد. در فهرست انتظار ترتیب heading نیز نامعتبر است. هر دو تم روشن/تاریک و مودال انبار متاثرند.

**شاهد:** گزارش‌های E2E: contrast=3.74 در برابر حداقل 4.5 مورد انتظار ابزار؛ error-context.md و traceهای پوشه e2e-artifacts. این نتایج ادعای قبولی کامل دسترس‌پذیری را پشتیبانی نمی‌کنند.

**اصلاح پیشنهادی:** اصلاح رنگ‌های نقش‌دار دکمه‌ها با نسبت کافی و سلسله‌مراتب عنوان‌ها؛ بازاجرای اسکن صفحه و مودال در هر دو تم.

### A22 — حالت نمایشی می‌تواند با فهرست بیماران خالی آغاز شود

**اولویت:** P2 — [artifacts/minadent/src/lib/demoMode.ts:195](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/lib/demoMode.ts:195)

seedDemoData با indexedDB.open مستقیم و پیش از تضمین آماده‌شدن schema اجرا می‌شود؛ اگر objectStoreها هنوز ساخته نشده باشند بی‌صدا موفق برمی‌گردد. main.tsx نیز seededKey را قبل از موفقیت ثبت می‌کند. در نتیجه شکست یا رقابت آغازین می‌تواند seed را برای همان تب غیرقابل تکرار کند.

**شاهد:** E2E حالت نمایشی در هر دو پروژه موبایل و دسکتاپ: banner و پوسته باز شد، اما بیمار محمدی پیدا نشد و صفحه بیماران عدد ۰ نشان داد. علت race با مسیر کد سازگار است؛ اثبات زمان‌بندی دقیق مسابقه نیاز به instrumentation بیشتر دارد.

**اصلاح پیشنهادی:** انتظار صریح db.open و آماده‌بودن جدول‌ها؛ ثبت seededKey بعد از موفقیت؛ retry قابل مشاهده در خطا.

### A23 — زیرساخت تست و قراردادهای آزمون نیاز به اصلاح دارند

**اولویت:** P2 — [artifacts/minadent/src/test/setup.ts:2](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/test/setup.ts:2)

۳۱ تست شکست دارند و همه شکست‌ها باگ محصول نیستند: نبود scrollIntoView در jsdom، نبود IndexedDB در purgeTestData، باقی‌ماندن renderهای قبلی در تست مودال‌ها، selectorهای دندان نامنطبق، انتظارهای رشته فارسی قدیمی و fixture زمانی ثابت دیده شد. worker مربوط به realtimeSync.test.ts هم هنگام خاتمه timeout گزارش کرد.

**شاهد:** vitest.json و vitest.log؛ فایل unit-failures.md فهرست کامل هر assertion شکست‌خورده را حفظ می‌کند. در E2E نیز روند کامل مطب در هر دو viewport از محدودیت ۲۴۰ ثانیه گذشت: دسکتاپ هنگام جست‌وجوی خلاصه مالی، موبایل در مسیر یادآوری. موفقیت کامل روند سرتاسری اثبات نشده؛ timeout را به‌تنهایی باگ محصول نمی‌نامیم.

**اصلاح پیشنهادی:** تفکیک خطای محصول از harness؛ cleanup صریح، شبیه‌ساز IndexedDB، mockهای API مرورگر، ساعت کنترل‌شده و selector پایدار؛ حفظ تست‌های واقعی داده و امنیت.

### A24 — گیت تحلیل کد قرمز و قالب‌بندی ناسازگار است

**اولویت:** P2 — [artifacts/minadent/src/lib/dentalTraumaIadtEngine.ts:88](C:/Users/mosta/Desktop/Minadent-Audit/artifacts/minadent/src/lib/dentalTraumaIadtEngine.ts:88)

ESLint ده خطا و ۳۶۴ هشدار در مجموعه ۴۵۰ فایل گزارش کرد. خطاها در موتورهای trauma، orthognathic، POS، pediatric، periodontal، phiProtection و zygomatic هستند. Prettier در ۳۴۶ فایل عدم تطابق گزارش کرد.

**شاهد:** eslint.json شامل محل دقیق تمام موارد؛ format.log فهرست همه فایل‌ها. هیچ lint --fix یا format --write اجرا نشد.

**اصلاح پیشنهادی:** اصلاح ده خطای مانع گیت؛ اولویت‌بندی هشدارهای Hook و سپس قالب‌بندی جدا از تغییرات رفتاری.

### A25 — ۳۴ هشدار امنیتی در وابستگی‌های قفل‌شده

**اولویت:** P2؛ اولویت هر وابستگی بر اساس مسیر مصرف — [pnpm-lock.yaml:1](C:/Users/mosta/Desktop/Minadent-Audit/pnpm-lock.yaml:1)

pnpm audit برای ۶۹۸ وابستگی، ۱ بحرانی، ۱۲ بالا، ۱۷ متوسط و ۴ پایین گزارش کرد. مورد بحرانی proxy-addr در API-server است؛ این backend در استقرار frontend فعلی ریشه قرار ندارد و exploit واقعی آن اثبات نشده است. موارد دیگر شامل Vite/Vitest، body-parser، Zod و ابزارهای تولید کد هستند.

**شاهد:** dependency-audit.json؛ هشدار بحرانی GHSA-jqcg-44mw-7w3h، وصله proxy-addr>=2.0.8. بررسی نسخه‌ها گزارش registry است و مساوی ۳۴ مسیر قابل سوءاستفاده در برنامه نیست.

**اصلاح پیشنهادی:** تفکیک runtime و ابزار توسعه؛ به‌روزرسانی کنترل‌شده بسته‌ها و lockfile، سپس تکرار تست و audit. از audit --fix خودکار استفاده نشد.

## شکست‌های مرورگر

- iphone / a11y-dialogs.spec.ts:33 — opened dialogs stay accessible

```text
Error: 1 نقض دسترس‌پذیری در مودال‌ها:
[inventory after /افزودن|ثبت|جدید/] color-contrast — Elements must meet minimum color contrast ratio thresholds
    .bg-primary-600.shadow-xs.min-h-\[42px\] > span:nth-child(1)
      Fix any of the following: Element has insufficient color contrast of 3.74 (foreground color: #ffffff, background color: #0d9488, font size: 8.5pt (11.3589px), font weight: bold). Expected contrast ratio of 4.5:1

expect(received).toEqual(expected) // deep equality

- Expected  - 1
+ Received  + 5

- Array []
+ Array [
+   "[inventory after /افزودن|ثبت|جدید/] color-contrast — Elements must meet minimum color contrast ratio thresholds
+     .bg-primary-600.shadow-xs.min-h-\\[42px\\] > span:nth-child(1)
+       Fix any of the following: Element has insufficient color contrast of 3.74 (foreground color: #ffffff, background color: #0d9488, font size: 8.5pt (11.3589px), font weight: bold). Expected contrast ratio of 4.5:1",
+ ]

  83 |       failures,
  84 |       `${failures.length} نقض دسترس‌پذیری در مودال‌ها:\n${failures.join('\n')}`,
> 85 |     ).toEqual([])
     |       ^
  86 |   })
  87 | })
    at C:\Users\mosta\Desktop\Minadent-Audit\artifacts\minadent\e2e\a11y-dialogs.spec.ts:85:7
```

- desktop / a11y-dialogs.spec.ts:33 — opened dialogs stay accessible

```text
Error: 1 نقض دسترس‌پذیری در مودال‌ها:
[inventory after /افزودن|ثبت|جدید/] color-contrast — Elements must meet minimum color contrast ratio thresholds
    .bg-primary-600.shadow-xs.min-h-\[42px\] > span:nth-child(1)
      Fix any of the following: Element has insufficient color contrast of 3.74 (foreground color: #ffffff, background color: #0d9488, font size: 9.6pt (12.7493px), font weight: bold). Expected contrast ratio of 4.5:1

expect(received).toEqual(expected) // deep equality

- Expected  - 1
+ Received  + 5

- Array []
+ Array [
+   "[inventory after /افزودن|ثبت|جدید/] color-contrast — Elements must meet minimum color contrast ratio thresholds
+     .bg-primary-600.shadow-xs.min-h-\\[42px\\] > span:nth-child(1)
+       Fix any of the following: Element has insufficient color contrast of 3.74 (foreground color: #ffffff, background color: #0d9488, font size: 9.6pt (12.7493px), font weight: bold). Expected contrast ratio of 4.5:1",
+ ]

  83 |       failures,
  84 |       `${failures.length} نقض دسترس‌پذیری در مودال‌ها:\n${failures.join('\n')}`,
> 85 |     ).toEqual([])
     |       ^
  86 |   })
  87 | })
    at C:\Users\mosta\Desktop\Minadent-Audit\artifacts\minadent\e2e\a11y-dialogs.spec.ts:85:7
```

- iphone / a11y-full-scan.spec.ts:77 — light theme

```text
Error: 8 دسترس‌پذیری در حالت light نقض شد:
[insurance] color-contrast — Elements must meet minimum color contrast ratio thresholds
    .bg-teal-600.shadow-xs.min-h-\[42px\] > span
      Fix any of the following: Element has insufficient color contrast of 3.74 (foreground color: #ffffff, background color: #0d9488, font size: 8.5pt (11.3589px), font weight: bold). Expected contrast ratio of 4.5:1
[inventory] color-contrast — Elements must meet minimum color contrast ratio thresholds
    .bg-primary-600 > span:nth-child(1)
      Fix any of the following: Element has insufficient color contrast of 3.74 (foreground color: #ffffff, background color: #0d9488, font size: 8.5pt (11.3589px), font weight: bold). Expected contrast ratio of 4.5:1
[prescriptions] color-contrast — Elements must meet minimum color contrast ratio thresholds
    .bg-teal-600 > span:nth-child(1)
      Fix any of the following: Element has insufficient color contrast of 3.74 (foreground color: #ffffff, background color: #0d9488, font size: 8.5pt (11.3589px), font weight: bold). Expected contrast ratio of 4.5:1
[waiting-list] color-contrast — Elements must meet minimum color contrast ratio thresholds
    .bg-teal-600 > span
      Fix any of the following: Element has insufficient color contrast of 3.74 (foreground color: #ffffff, background color: #0d9488, font size: 8.5pt (11.3589px), font weight: bold). Expected
```

- iphone / a11y-full-scan.spec.ts:82 — dark theme

```text
Error: 7 دسترس‌پذیری در حالت dark نقض شد:
[insurance] color-contrast — Elements must meet minimum color contrast ratio thresholds
    .bg-teal-600.shadow-xs.min-h-\[42px\] > span
      Fix any of the following: Element has insufficient color contrast of 3.74 (foreground color: #ffffff, background color: #0d9488, font size: 8.5pt (11.3589px), font weight: bold). Expected contrast ratio of 4.5:1
[inventory] color-contrast — Elements must meet minimum color contrast ratio thresholds
    .bg-primary-600 > span:nth-child(1)
      Fix any of the following: Element has insufficient color contrast of 3.74 (foreground color: #ffffff, background color: #0d9488, font size: 8.5pt (11.3589px), font weight: bold). Expected contrast ratio of 4.5:1
[prescriptions] color-contrast — Elements must meet minimum color contrast ratio thresholds
    .bg-teal-600 > span:nth-child(1)
      Fix any of the following: Element has insufficient color contrast of 3.74 (foreground color: #ffffff, background color: #0d9488, font size: 8.5pt (11.3589px), font weight: bold). Expected contrast ratio of 4.5:1
[waiting-list] color-contrast — Elements must meet minimum color contrast ratio thresholds
    .bg-teal-600 > span
      Fix any of the following: Element has insufficient color contrast of 3.74 (foreground color: #ffffff, background color: #0d9488, font size: 8.5pt (11.3589px), font weight: bold). Expected c
```

- desktop / a11y-full-scan.spec.ts:77 — light theme

```text
Error: 8 دسترس‌پذیری در حالت light نقض شد:
[insurance] color-contrast — Elements must meet minimum color contrast ratio thresholds
    .bg-teal-600.shadow-xs.min-h-\[42px\] > span
      Fix any of the following: Element has insufficient color contrast of 3.74 (foreground color: #ffffff, background color: #0d9488, font size: 9.6pt (12.7493px), font weight: bold). Expected contrast ratio of 4.5:1
[inventory] color-contrast — Elements must meet minimum color contrast ratio thresholds
    .bg-primary-600 > span:nth-child(1)
      Fix any of the following: Element has insufficient color contrast of 3.74 (foreground color: #ffffff, background color: #0d9488, font size: 9.6pt (12.7493px), font weight: bold). Expected contrast ratio of 4.5:1
[prescriptions] color-contrast — Elements must meet minimum color contrast ratio thresholds
    .bg-teal-600 > span:nth-child(1)
      Fix any of the following: Element has insufficient color contrast of 3.74 (foreground color: #ffffff, background color: #0d9488, font size: 9.6pt (12.7493px), font weight: bold). Expected contrast ratio of 4.5:1
[waiting-list] color-contrast — Elements must meet minimum color contrast ratio thresholds
    .bg-teal-600 > span
      Fix any of the following: Element has insufficient color contrast of 3.74 (foreground color: #ffffff, background color: #0d9488, font size: 9.6pt (12.7493px), font weight: bold). Expected
```

- desktop / a11y-full-scan.spec.ts:82 — dark theme

```text
Error: 7 دسترس‌پذیری در حالت dark نقض شد:
[insurance] color-contrast — Elements must meet minimum color contrast ratio thresholds
    .bg-teal-600.shadow-xs.min-h-\[42px\] > span
      Fix any of the following: Element has insufficient color contrast of 3.74 (foreground color: #ffffff, background color: #0d9488, font size: 9.6pt (12.7493px), font weight: bold). Expected contrast ratio of 4.5:1
[inventory] color-contrast — Elements must meet minimum color contrast ratio thresholds
    .bg-primary-600 > span:nth-child(1)
      Fix any of the following: Element has insufficient color contrast of 3.74 (foreground color: #ffffff, background color: #0d9488, font size: 9.6pt (12.7493px), font weight: bold). Expected contrast ratio of 4.5:1
[prescriptions] color-contrast — Elements must meet minimum color contrast ratio thresholds
    .bg-teal-600 > span:nth-child(1)
      Fix any of the following: Element has insufficient color contrast of 3.74 (foreground color: #ffffff, background color: #0d9488, font size: 9.6pt (12.7493px), font weight: bold). Expected contrast ratio of 4.5:1
[waiting-list] color-contrast — Elements must meet minimum color contrast ratio thresholds
    .bg-teal-600 > span
      Fix any of the following: Element has insufficient color contrast of 3.74 (foreground color: #ffffff, background color: #0d9488, font size: 9.6pt (12.7493px), font weight: bold). Expected c
```

- iphone / clinic-full-flow.spec.ts:40 — 🔴 بیمار → نوبت → درمان → پرداخت → مانده → لابراتوار → ایمپلنت → یادآوری

```text
Test timeout of 240000ms exceeded.
Error: page.goto: Target page, context or browser has been closed

  201 |
  202 |     // ۸. یادآوری دستی ─ ساده‌ترین فرم، تاریخ سررسید اجباری
> 203 |     await page.goto('/#/reminders')
      |                ^
  204 |     await page.waitForTimeout(900)
  205 |     await page.getByRole('button', { name: /یادآوری دستی/ }).first().click()
  206 |     await page.waitForTimeout(600)
    at C:\Users\mosta\Desktop\Minadent-Audit\artifacts\minadent\e2e\clinic-full-flow.spec.ts:203:16
```

- desktop / clinic-full-flow.spec.ts:40 — 🔴 بیمار → نوبت → درمان → پرداخت → مانده → لابراتوار → ایمپلنت → یادآوری

```text
Test timeout of 240000ms exceeded.
Error: locator.click: Test timeout of 240000ms exceeded.
Call log:
  - waiting for getByText('خلاصه مالی و پرداخت‌ها').first()


  160 |     // «خلاصه مالی و پرداخت‌ها» (PatientDetail.tsx:4824). The «پرداختی» line
  161 |     // lives behind that one.
> 162 |     await page.getByText('خلاصه مالی و پرداخت‌ها').first().click()
      |                                                            ^
  163 |     await page.waitForTimeout(900)
  164 |     const financeTab = await page.locator('body').innerText()
  165 |     expect(financeTab, 'هزینه و پرداختی هر دو دیده شوند').toContain('پرداختی')
    at C:\Users\mosta\Desktop\Minadent-Audit\artifacts\minadent\e2e\clinic-full-flow.spec.ts:162:60
```

- iphone / demo-mode.spec.ts:20 — shows the invented clinic without any credential prompt

```text
Error: expect(locator).toBeVisible() failed

Locator: getByText('محمدی').first()
Expected: visible
Timeout: 20000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByText('محمدی').first() with timeout 20000ms
  - waiting for getByText('محمدی').first()


  46 |     // patient list is where the seeded row is visible.
  47 |     await page.goto('/?demo=1#/patients')
> 48 |     await expect(page.getByText('محمدی').first()).toBeVisible({ timeout: 20_000 })
     |                                                   ^
  49 |   })
  50 |
  51 |   test('never contacts the real project while browsing several modules', async ({ page }) => {
    at C:\Users\mosta\Desktop\Minadent-Audit\artifacts\minadent\e2e\demo-mode.spec.ts:48:51
```

- iphone / demo-mode.spec.ts:69 — is off by default, so a normal visit is unaffected

```text
Error: expect(received).toBeGreaterThan(expected)

Expected: > 0
Received:   0

  78 |
  79 |     // Without ?demo=1 the app is a normal app and talks to the real backend.
> 80 |     expect(escaped.length).toBeGreaterThan(0)
     |                            ^
  81 |     await expect(page.getByRole('status').filter({ hasText: 'حالت نمایشی' })).toHaveCount(0)
  82 |   })
  83 | })
    at C:\Users\mosta\Desktop\Minadent-Audit\artifacts\minadent\e2e\demo-mode.spec.ts:80:28
```

- desktop / demo-mode.spec.ts:20 — shows the invented clinic without any credential prompt

```text
Error: expect(locator).toBeVisible() failed

Locator: getByText('محمدی').first()
Expected: visible
Timeout: 20000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByText('محمدی').first() with timeout 20000ms
  - waiting for getByText('محمدی').first()


  46 |     // patient list is where the seeded row is visible.
  47 |     await page.goto('/?demo=1#/patients')
> 48 |     await expect(page.getByText('محمدی').first()).toBeVisible({ timeout: 20_000 })
     |                                                   ^
  49 |   })
  50 |
  51 |   test('never contacts the real project while browsing several modules', async ({ page }) => {
    at C:\Users\mosta\Desktop\Minadent-Audit\artifacts\minadent\e2e\demo-mode.spec.ts:48:51
```

- desktop / demo-mode.spec.ts:69 — is off by default, so a normal visit is unaffected

```text
Error: expect(received).toBeGreaterThan(expected)

Expected: > 0
Received:   0

  78 |
  79 |     // Without ?demo=1 the app is a normal app and talks to the real backend.
> 80 |     expect(escaped.length).toBeGreaterThan(0)
     |                            ^
  81 |     await expect(page.getByRole('status').filter({ hasText: 'حالت نمایشی' })).toHaveCount(0)
  82 |   })
  83 | })
    at C:\Users\mosta\Desktop\Minadent-Audit\artifacts\minadent\e2e\demo-mode.spec.ts:80:28
```

## موارد نیازمند تأیید محیط واقعی

- هیچ migration، پیامک، دعوت حساب واقعی، push یا انتشار اجرا نشد. Auth، RLS، تنظیمات Realtime، Edge Functions مستقر، cron، storage، بازیابی سرور و کانفیگ HTTP زنده ممیزی عملیاتی نشده‌اند.
- send-sms و send-appointment-reminder در کد، احراز هویت و مجوز کاربردی درخواست‌کننده را پیش از استفاده از service role بررسی نمی‌کنند. تنظیمات JWT در gateway و نسخه مستقر در این بررسی موجود نبود؛ بررسی زنده لازم است. صرف اعتبار JWT، مجوز ارسال برای هر شماره یا کلینیک را ثابت نمی‌کند.
- مرورگر E2E از build با audit-local.supabase.co و کلید ساختگی استفاده کرد؛ این انتخاب برای تست محلی بود. دو آزمون demo-mode که یک project-ref واقعی ثابت را انتظار دارند، در این ساخت الزاماً شکست محیطی دارند و نباید نشت واقعی نامیده شوند.
- آیفون در تنظیم Playwright فقط viewport روی Chromium است؛ WebKit/Safari و سخت‌افزار واقعی iOS، Android و چاپگر/POS واقعی آزموده نشدند.
- ارزیابی load همزمان چند دستگاه، قطع‌و‌وصل طولانی، پرشدن فضای IndexedDB، stress و پوشش عددی coverage اجرا نشده‌اند. ساخت و تست منطق پزشکی جای اعتبارسنجی بالینی مستقل را نمی‌گیرد.
- ابزار ToolSearch/Ruflo در فهرست ابزارهای این نشست وجود نداشت؛ روتینگ و حافظه Ruflo اجرا نشد.

## ترتیب اقدام پیشنهادی

1. بستن ورود آفلاین مالک و عمومی‌بودن مسیر داده Realtime؛ محدودسازی دعوت کارکنان و نمایشگر انتظار.
2. اصلاح snapshot مبنا، تأیید نوشتن، صفحه‌بندی و حفاظت صف در همه مسیرهای همگام‌سازی؛ سپس تست چنددستگاهی مستقل.
3. بازیابی پشتیبان تراکنشی و امضای سند واقعی؛ حذف ادعاهای امنیتی نادرست از رابط.
4. جداسازی تست از انتشار، اصلاح CI، سبزکردن تست‌ها و lint؛ اصلاح CSP و دسترس‌پذیری.
5. تأیید مجزای staging برای RLS، توابع سرور و به‌روزرسانی وابستگی‌ها؛ سپس تصمیم انتشار.

## روش و فایل‌های شاهد

وابستگی‌های ناقص با pnpm install --frozen-lockfile --ignore-scripts آماده شدند؛ lockfile تغییر نکرد. تست‌ها مستقیماً از ورودی ابزارها اجرا شدند. منطق برنامه اصلاح نشد. فایل‌های تولیدی فقط گزارش‌ها، build محلی و خروجی تست‌ها هستند. probeهای VM فایل‌های TypeScript واقعی را با حذف import و تزریق وابستگی ساختگی اجرا می‌کنند؛ آن‌ها تست سرور واقعی نیستند.

برای بازاجرای نمونه‌های امن محلی، از ریشه پروژه:

```powershell
node audit-output/audit-2026-10-29/reproduce.mjs
```

probe مرورگر به سرور preview روی 127.0.0.1:4187 نیاز دارد و فقط پروفایل تازه با داده ساختگی می‌سازد.

منابع تفسیر امنیت Realtime: [مستندات رسمی Authorization](https://supabase.com/docs/guides/realtime/authorization)، [مستندات Broadcast](https://supabase.com/docs/guides/realtime/broadcast). هشدار بحرانی وابستگی: [GHSA-jqcg-44mw-7w3h](https://github.com/advisories/GHSA-jqcg-44mw-7w3h).
