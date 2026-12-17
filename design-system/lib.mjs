import fs from 'node:fs';
export const T = JSON.parse(fs.readFileSync(new URL('./tokens.json', import.meta.url)));
export const hex = (path) => { const [g,k]=path.split('.'); return T.primitive[g][k]; };
export const sem = (theme,name) => hex(T.semantic[theme][name]);
const lin = c => { c/=255; return c<=0.04045 ? c/12.92 : Math.pow((c+0.055)/1.055,2.4); };
export const rgb = h => [1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
export const lum = h => { const [r,g,b]=rgb(h).map(lin); return 0.2126*r+0.7152*g+0.0722*b; };
export const contrast = (a,b) => { const [x,y]=[lum(a),lum(b)].sort((p,q)=>q-p); return (x+0.05)/(y+0.05); };
// کوررنگی: ماتریس‌های Machado 2009 (شدت ۱٫۰) در فضای خطی
const M = {
 protan:[[0.152286,1.052583,-0.204868],[0.114503,0.786281,0.099216],[-0.003882,-0.048116,1.051998]],
 deutan:[[0.367322,0.860646,-0.227968],[0.280085,0.672501,0.047413],[-0.011820,0.042940,0.968881]],
 tritan:[[1.255528,-0.076749,-0.178779],[-0.078411,0.930809,0.147602],[0.004733,0.691367,0.303900]] };
const clamp=v=>Math.min(1,Math.max(0,v));
export const simulate=(h,kind)=>{ const c=rgb(h).map(lin); const m=M[kind]; return m.map(r=>clamp(r[0]*c[0]+r[1]*c[1]+r[2]*c[2])); };
const f=t=>t>216/24389?Math.cbrt(t):(24389/27*t+16)/116;
export const lab=([r,g,b])=>{ const X=(0.4124564*r+0.3575761*g+0.1804375*b)/0.95047, Y=0.2126729*r+0.7151522*g+0.0721750*b, Z=(0.0193339*r+0.1191920*g+0.9503041*b)/1.08883; return [116*f(Y)-16,500*(f(X)-f(Y)),200*(f(Y)-f(Z))]; };
export const dE=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
export const dEcb=(h1,h2,kind)=>dE(lab(simulate(h1,kind)),lab(simulate(h2,kind)));
