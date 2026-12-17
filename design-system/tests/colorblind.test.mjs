import test from 'node:test'; import assert from 'node:assert/strict';
import { sem, dEcb } from '../lib.mjs';
// معنا هرگز فقط با رنگ منتقل نمی‌شود (آیکن + متن). این آزمون خط دوم دفاعی است: پر کردن چیپ‌ها حتی در کوررنگی باید قابل‌تمایز بماند.
const kinds=['protan','deutan','tritan'];
const pairs=[['danger','success'],['danger','warning'],['warning','success'],['danger','info'],['success','info']];
for (const th of ['light','dark']) for (const k of kinds) for (const [a,b] of pairs) {
  test(`[${th}] ${k}: ${a} در برابر ${b} ΔE ≥ 12`, () => {
    const d = dEcb(sem(th,a), sem(th,b), k);
    assert.ok(d >= 12, `ΔE=${d.toFixed(1)}`);
  });
}
