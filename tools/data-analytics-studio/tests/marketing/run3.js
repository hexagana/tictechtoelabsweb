const {chromium}=require('playwright');const path=require('path');const fs=require('fs');
const dir=__dirname,[file,dtype,plat,tz='UTC',shots]=process.argv.slice(2);
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:900},timezoneId:tz});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('**/xlsx.full.min.js',r=>r.fulfill({path:path.resolve(dir,'../node_modules/xlsx/dist/xlsx.full.min.js'),contentType:'text/javascript'}));
await p.route(/fonts\./,r=>r.abort());
await p.goto('file://'+require('path').resolve(__dirname,'../../../../resources/data-analytics-studio.html'));
await p.selectOption('#dtype',dtype); if(plat) await p.selectOption('#platform',plat);
await p.setInputFiles('#file',path.join(dir,file)); await p.waitForFunction(()=>!document.querySelector('#startBtn').disabled,null,{timeout:60000});
await p.click('#startBtn'); await p.waitForSelector('#results.show',{timeout:60000});
const r=await p.evaluate(()=>{const T=$('#target').value, M=MODEL;
 const agg=$('#aggSel')?.value, ts=timeSeries(T,agg), h=Math.max(3,Math.min(24,Math.round(ts.series.length*.2))), F=forecast(ts,h);
 return {n:DATA.n,target:T,goal:$('#goalSel').value,map:DATA.map,calc:DATA.cols.filter(c=>c.calc).map(c=>c.name),types:Object.fromEntries(DATA.cols.map(c=>[c.name,c.type])),
  clean:$('#cleanNote').textContent,skipped:DATA.skipped,totals:DATA.totals,dateName:DATA.dateName,agg,
  model:M.error?M.error:{form:M.form,testR2:M.testR2,nested:M.nested,leaks:M.leaks,others:M.others,effects:M.effects.map(e=>[e.name,+e.effect.toPrecision(3),+e.t.toFixed(1)]),
   cat:M.catEffects.map(c=>[c.col,c.levels.map(l=>[l.level,+l.effect.toPrecision(3),l.t==null?null:+l.t.toFixed(1),l.n])]),
   anomalies:M.anomalies.map(a=>({row:srow(a.i),actual:+a.actual.toPrecision(3),exp:+a.expected.toPrecision(3),breakout:!!a.breakout})),p0:M.p0},
  fc:F.fc.map(d=>[d.x,+d.y.toFixed(2),+d.lo.toFixed(2),+d.hi.toFixed(2)]),season:F.season&&{best:F.season.bestNames,worst:F.season.worstNames},
  takeaways:[...document.querySelectorAll('.takeaways li')].map(l=>l.textContent),
  recs:[...document.querySelectorAll('.rec')].map(l=>l.querySelector('.t').textContent+' :: '+l.querySelector('.small').textContent),
  funnel:document.querySelector('#p-desc').textContent.includes('Funnel steps')};});
if(shots){await p.screenshot({path:path.join(dir,`top-${file}.png`),fullPage:false});for(const t of ['desc','diag','pred','pres']){await p.click(`[data-tab=${t}]`);await p.waitForTimeout(150);
  const el=await p.$('#results'); await el.screenshot({path:path.join(dir,`shot-${file}-${t}.png`)});}}
r.errors=errs; fs.writeFileSync(path.join(dir,`res-${file}-${tz.replace('/','_')}.json`),JSON.stringify(r,null,1));
console.log(file,'errors',errs.length, errs.slice(0,2)); await b.close();})();
