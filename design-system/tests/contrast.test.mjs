import test from 'node:test'; import assert from 'node:assert/strict';
import { T, sem, contrast } from '../lib.mjs';
// [متن، پس‌زمینه، حداقل، شرح]  — WCAG 2.2: متن عادی ≥4.5، متن بزرگ و اجزای رابط ≥3
const pairs = th => [
 ['text','bg',4.5,'متن اصلی روی پس‌زمینه'],['text','surface',4.5,'متن اصلی روی کارت'],['text','surface-sunken',4.5,'متن روی ناحیه فرورفته'],
 ['text-muted','bg',4.5,'متن ثانویه روی پس‌زمینه'],['text-muted','surface',4.5,'متن ثانویه روی کارت'],
 ['text-link','surface',4.5,'لینک روی کارت'],['text-link','bg',4.5,'لینک روی پس‌زمینه'],
 ['text-on-primary','primary',4.5,'متن روی دکمه اصلی'],['text-on-primary','primary-hover',4.5,'متن روی دکمه اصلی (hover)'],
 ['text-on-primary-subtle','primary-subtle',4.5,'متن روی چیپ اصلی'],
 ['text-on-danger','danger',4.5,'متن روی دکمه خطرناک'],['text-on-danger-subtle','danger-subtle',4.5,'متن بدهی/خطا'],
 ['text-on-warning-subtle','warning-subtle',4.5,'متن هشدار'],['text-on-success-subtle','success-subtle',4.5,'متن موفق'],['text-on-info-subtle','info-subtle',4.5,'متن اطلاع'],
 ['danger','surface',4.5,'متن/آیکن خطا روی کارت'],['success','surface',4.5,'متن موفق روی کارت'],['warning','surface',4.5,'متن هشدار روی کارت'],['info','surface',4.5,'متن اطلاع روی کارت'],
 ['border-input','surface',3,'کادر فیلد ورودی (WCAG 1.4.11)'],['border-input','bg',3,'کادر فیلد روی پس‌زمینه'],
 ['focus-ring','surface',3,'حلقه فوکوس روی کارت (WCAG 2.4.11/1.4.11)'],['focus-ring','bg',3,'حلقه فوکوس روی پس‌زمینه'],
 ['primary','surface',3,'دکمه/آیکن اصلی روی کارت (جزء رابط)'],['danger','surface',3,'آیکن خطا'] ];
for (const th of ['light','dark']) for (const [fg,bg,min,label] of pairs(th)) {
  test(`[${th}] ${label}: ${fg} روی ${bg} ≥ ${min}`, () => {
    const r = contrast(sem(th,fg), sem(th,bg));
    assert.ok(r >= min, `${r.toFixed(2)} < ${min}  (${sem(th,fg)} روی ${sem(th,bg)})`);
  });
}
