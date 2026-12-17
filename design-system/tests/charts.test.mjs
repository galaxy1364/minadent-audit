import test from 'node:test'; import assert from 'node:assert/strict';
import { T, sem, contrast, dEcb } from '../lib.mjs';
for (const th of ['light','dark']) {
  const bg = sem(th,'surface'), C = T.chart[th];
  C.forEach((c,i)=>test(`[${th}] سری نمودار ${i+1} روی کارت ≥ 3:1 (WCAG 1.4.11)`, ()=>assert.ok(contrast(c,bg)>=3, contrast(c,bg).toFixed(2))));
  for (const k of ['protan','deutan','tritan']) for (let a=0;a<C.length;a++) for (let b=a+1;b<C.length;b++)
    test(`[${th}] ${k}: سری ${a+1} و ${b+1} ΔE ≥ 15`, ()=>assert.ok(dEcb(C[a],C[b],k)>=15, dEcb(C[a],C[b],k).toFixed(1)));
}
