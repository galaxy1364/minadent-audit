import test from 'node:test'; import assert from 'node:assert/strict';
const j = iso => new Intl.DateTimeFormat('en-u-ca-persian-nu-latn',{year:'numeric',month:'numeric',day:'numeric',timeZone:'Asia/Tehran'}).format(new Date(iso)).replace(/ ?AP/,'');
// مبنا: تقویم رسمی؛ نوروز ۱۴۰۳ = ۲۰ مارس ۲۰۲۴، ۱۴۰۴ = ۲۱ مارس ۲۰۲۵، ۱۴۰۵ = ۲۱ مارس ۲۰۲۶؛ ۱۴۰۳ کبیسه (۳۰ اسفند)
test('نوروز و مرز سال شمسی', () => {
  assert.equal(j('2024-03-19T12:00:00+03:30'),'12/29/1402'); assert.equal(j('2024-03-20T12:00:00+03:30'),'1/1/1403');
  assert.equal(j('2025-03-20T12:00:00+03:30'),'12/30/1403'); assert.equal(j('2025-03-21T12:00:00+03:30'),'1/1/1404');
  assert.equal(j('2026-03-20T12:00:00+03:30'),'12/29/1404'); assert.equal(j('2026-03-21T12:00:00+03:30'),'1/1/1405'); });
test('تاریخ مرجع: ۲۳ آذر ۱۴۰۵ = ۱۴ دسامبر ۲۰۲۶', () => assert.equal(j('2026-12-14T12:00:00+03:30'),'9/23/1405'));
test('ارقام فارسی و جداکننده هزارگان', () => assert.equal(new Intl.NumberFormat('fa-IR').format(1234567890),'۱٬۲۳۴٬۵۶۷٬۸۹۰'));
test('هشدار دوجهته: قالب ارز Intl نویسه‌های نامرئی جهت (LRM/RLM) می‌افزاید؛ واحد باید جدا از عدد رندر شود', () => {
  const s = new Intl.NumberFormat('fa-IR',{style:'currency',currency:'IRR',maximumFractionDigits:0}).format(2500000);
  assert.ok(/[\u200E\u200F]/.test(s), 'اگر این شکست خورد، رفتار ICU تغییر کرده؛ قرارداد را بازبینی کنید'); });
test('dateStyle:full خروجی با ویرگول لاتین و ترتیب نامطلوب دارد؛ باید با formatToParts ساخته شود', () => {
  const s = new Intl.DateTimeFormat('fa-IR-u-ca-persian',{dateStyle:'full',timeZone:'Asia/Tehran'}).format(new Date('2026-12-14T12:00:00+03:30'));
  assert.ok(s.includes(','), 'ویرگول لاتین'); });
test('ساخت تاریخ با formatToParts ← «دوشنبه ۲۳ آذر ۱۴۰۵»', () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('fa-IR-u-ca-persian',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Tehran'}).formatToParts(new Date('2026-12-14T12:00:00+03:30')).map(x=>[x.type,x.value]));
  assert.equal(`${p.weekday} ${p.day} ${p.month} ${p.year}`,'دوشنبه ۲۳ آذر ۱۴۰۵'); });
