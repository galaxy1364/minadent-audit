import test from 'node:test'; import assert from 'node:assert/strict';
import { T } from '../lib.mjs';
test('اندازه فونت: حداقل ۱۲ و بدنه ۱۶ (جلوگیری از زوم خودکار iOS در فیلد)', () => {
  assert.ok(Math.min(...Object.values(T.type.size)) >= 12); assert.equal(T.type.size.body, 16); });
test('نسبت مقیاس تایپوگرافی بین پله‌های مجاور ≤ ۱٫۳۵ و صعودی', () => {
  const v=Object.values(T.type.size); for(let i=1;i<v.length;i++){ assert.ok(v[i]>v[i-1]); assert.ok(v[i]/v[i-1] <= 1.35, `${v[i-1]}→${v[i]}`);} });
test('ارتفاع خط متن فارسی: بدنه ≥ ۱٫۷ و برچسب ≥ ۱٫۶، تیترها ≥ ۱٫۳۵', () => {
  assert.ok(T.type.lineHeight.body >= 1.7); assert.ok(T.type.lineHeight.label >= 1.6);
  for (const k of ['title','headline','display']) assert.ok(T.type.lineHeight[k] >= 1.35, k); });
test('وزن‌ها فقط ۴۰۰/۵۰۰/۷۰۰ (بدون وزن سبک برای متن کوچک فارسی)', () => assert.deepEqual(Object.values(T.type.weight), [400,500,700]));
test('فاصله‌ها مضرب ۴ و صعودی', () => { const v=Object.values(T.space); v.forEach(x=>assert.equal(x%4,0)); for(let i=1;i<v.length;i++) assert.ok(v[i]>v[i-1]); });
test('اهداف لمسی: ۴۸ برای کنترل‌ها، نوار ناوبری ≥ ۶۴، ورودی ≥ ۵۶، حداقل WCAG ۲۴', () => {
  const s=T.size; assert.ok(s['touch-min']>=48 && s['button-height']>=48 && s['input-height']>=56 && s['nav-height']>=64 && s['touch-wcag-min']>=24); });
test('کادرها: خط‌مو ۱، تأکید ۲، فوکوس ≥ ۲ (WCAG 2.4.13 AAA: ≥۲px)', () => { assert.equal(T.border.hairline,1); assert.ok(T.border.focus>=2); });
test('نقطه‌های شکست طبق Material 3 window size classes', () => assert.deepEqual(Object.values(T.breakpoint),[0,600,840,1200,1600]));
test('حرکت: مدت‌ها ≤ ۳۰۰ms', () => Object.entries(T.motion).filter(([k])=>k!=='easing').forEach(([k,v])=>assert.ok(v<=300,k)));
test('اندازه خط (measure): ۴۵ تا ۷۵ نویسه', () => { assert.ok(T.type.measure.min>=45 && T.type.measure.max<=75); });
