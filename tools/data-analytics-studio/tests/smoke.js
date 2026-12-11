const {chromium}=require('playwright');const path=require('path');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:900}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
await p.route('**/xlsx.full.min.js',r=>r.fulfill({path:path.resolve(__dirname,'node_modules/xlsx/dist/xlsx.full.min.js'),contentType:'text/javascript'}));
await p.route(/fonts\./,r=>r.abort());
await p.goto('file://'+require('path').resolve(__dirname,'../../../resources/data-analytics-studio.html'));
for (const f of ['retail/Q3_2026_retail_sales.csv','retail/Q3_2026_retail_sales.xlsx']){ await p.setInputFiles('#file',path.join(__dirname,f)); await p.click('#startBtn'); await p.waitForSelector('#results.show');
  console.log(f, await p.textContent('#fmeta'), await p.$$eval('.chip',e=>e.map(x=>x.textContent).join(' | ')));
  for(const t of ['desc','diag','pred','pres']){await p.click(`[data-tab=${t}]`);}
  console.log(' pres recs:', await p.$$eval('.rec .t',e=>e.map(x=>x.textContent)));}
await p.click('#sample'); await p.click('#startBtn'); await p.waitForTimeout(300);
for(const t of ['desc','diag','pred','pres']){await p.click(`[data-tab=${t}]`);await p.waitForTimeout(100);
  await p.screenshot({path:path.join(__dirname,`out-smoke-${t}.png`),fullPage:true});
  console.log(t, (await p.textContent('#p-'+t)).slice(0,300).replace(/\s+/g,' '));}
await p.click('#simBest'); console.log('sim', await p.textContent('#simDelta'));
await p.click('[data-tab=pred]'); await p.$eval('#fcChart',e=>e.scrollIntoView({block:'center'})); const box=await p.$('#fcChart .overlay').then(e=>e.boundingBox()); await p.mouse.move(box.x+box.width*0.9,box.y+50); console.log('tip',await p.textContent('#tip'));
console.log('errors',errs);await b.close();})();
