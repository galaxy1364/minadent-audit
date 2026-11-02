import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire(path.resolve('artifacts/minadent/package.json'))
const { webkit, devices } = require('@playwright/test')
const browser = await webkit.launch()
const context = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' })
const page = await context.newPage()
page.on('console', (m) => console.log(m.text()))
try {
  await page.goto('http://127.0.0.1:4193/__indexeddb_probe')
  const result = await page.evaluate(`(async()=>{
   const d=await new Promise((resolve,reject)=>{const r=indexedDB.open('minadent-engine-probe',1);r.onupgradeneeded=()=>{const s=r.result.createObjectStore('rows',{keyPath:'id'});for(let i=0;i<8;i++)s.createIndex('i'+i,'v'+i)};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})
   const result=[];
   try{
    for(const mode of ['default','strict','relaxed'])for(const explicit of [false,true]){
     const start=performance.now();let lastRequest=0;
     const sample=await new Promise((resolve,reject)=>{
      let tx;
      try{tx=d.transaction('rows','readwrite',{durability:mode})}catch(e){resolve({mode,explicit,unsupported:String(e)});return}
      const s=tx.objectStore('rows');
      for(let i=0;i<500;i++){
       const row={id:i};for(let j=0;j<8;j++)row['v'+j]='SYNTHETIC '+i;
       const r=s.put(row);if(i===499)r.onsuccess=()=>{lastRequest=performance.now()-start;if(explicit&&tx.commit)tx.commit()}
      }
      tx.oncomplete=()=>resolve({mode,explicit,actualDurability:tx.durability||'not exposed',lastRequestMs:Math.round(lastRequest),completeMs:Math.round(performance.now()-start)});
      tx.onabort=()=>reject(tx.error);
     });result.push(sample);console.log(JSON.stringify(sample));
    }
   }finally{d.close()}
   return result;
 })()`)
  fs.writeFileSync(
    'audit-output/local-volume-2026-11-01/webkit-isolated-storage.json',
    JSON.stringify(
      {
        executedAt: new Date().toISOString(),
        environment:
          'Isolated native IndexedDB, WebKit iPhone emulation, no app code/API interception/clinic records; durability variants are diagnostics only and do not change application storage',
        results: result,
      },
      null,
      2
    )
  )
} finally {
  await context.close()
  await browser.close()
}
