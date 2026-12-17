import fs from 'node:fs'; import { T, sem } from './lib.mjs';
const kv=(o,p)=>Object.entries(o).map(([k,v])=>`  --${p}-${k}: ${v};`).join('\n');
const th=(t)=>Object.keys(T.semantic[t]).map(k=>`  --color-${k}: ${sem(t,k)};`).join('\n')+'\n'+T.chart[t].map((c,i)=>`  --chart-${i+1}: ${c};`).join('\n');
const css=`/* تولید خودکار از tokens.json — ویرایش دستی ممنوع */
:root {
  color-scheme: light dark;
  --font-family: ${T.type.family};
${Object.entries(T.type.size).map(([k,v])=>`  --font-size-${k}: ${v/16}rem;`).join('\n')}
${Object.entries(T.type.lineHeight).map(([k,v])=>`  --line-height-${k}: ${v};`).join('\n')}
${kv(T.type.weight,'font-weight')}
${Object.entries(T.space).map(([k,v])=>`  --space-${k}: ${v/16}rem;`).join('\n')}
${Object.entries(T.radius).map(([k,v])=>`  --radius-${k}: ${v}px;`).join('\n')}
${kv(T.border,'border-width').replace(/: (\d+);/g,': $1px;')}
${Object.entries(T.size).map(([k,v])=>`  --size-${k}: ${v}px;`).join('\n')}
${Object.entries(T.motion).filter(([k])=>k!=='easing').map(([k,v])=>`  --motion-${k}: ${v}ms;`).join('\n')}
  --motion-easing: ${T.motion.easing};
${kv(T.elevation,'elevation')}
${kv(T.z,'z')}
${th('light')}
}
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) {
${th('dark')}
} }
:root[data-theme="dark"] {
${th('dark')}
}
@media (prefers-reduced-motion: reduce) { :root { --motion-fast: 0ms; --motion-base: 0ms; --motion-slow: 0ms; } }
@media (prefers-contrast: more) { :root { --color-border: var(--color-border-input); } }
`;
fs.writeFileSync(new URL('./tokens.css', import.meta.url), css); console.log('tokens.css', css.length, 'bytes');
