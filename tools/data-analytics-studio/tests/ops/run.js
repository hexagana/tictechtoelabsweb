const {chromium}=require('playwright');const path=require('path');const fs=require('fs');
const dir=__dirname, file=process.argv[2], shots=process.argv[3]==='shots', tz=process.argv[4]||'UTC';
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:900},timezoneId:tz});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('**/xlsx.full.min.js',r=>r.fulfill({path:path.resolve(dir,'../node_modules/xlsx/dist/xlsx.full.min.js'),contentType:'text/javascript'}));
await p.route(/fonts\./,r=>r.abort());
await p.goto('file://'+require('path').resolve(__dirname,'../../../../resources/data-analytics-studio.html'));
let t0=Date.now(); await p.setInputFiles('#file',path.join(dir,file)); await p.waitForFunction(()=>!document.querySelector('#startBtn').disabled,null,{timeout:120000});
const tLoad=Date.now()-t0; t0=Date.now(); await p.click('#startBtn'); await p.waitForSelector('#results.show',{timeout:120000}); const tAnalyse=Date.now()-t0;
const r = await p.evaluate(()=>{
  const T=$('#target').value, ts=timeSeries(T,'sum'), F=forecast(ts,clamp(Math.round(ts.series.length*.2),3,24));
  return {target:T, types:Object.fromEntries(DATA.cols.map(c=>[c.name,c.type])), n:DATA.n,
   stats:Object.fromEntries(numCols().map(c=>{const s=describe(c.values);return [c.name,{n:s.n,mean:s.mean,median:s.median,sd:s.sd,min:s.min,max:s.max,outliers:s.outliers}]})),
   drivers:numCols().filter(c=>c.name!==T).map(c=>[c.name,+corr(c.values,colBy(T).values).toFixed(3)]),
   seg:catCols().map(c=>[c.name,groupMean(c,colBy(T)).map(g=>[g.label,Math.round(g.mean)])]),
   model: MODEL.error?MODEL.error:{form:MODEL.form,tried:MODEL.tried,effects:MODEL.effects.map(e=>[e.name,Math.round(e.effect)]),cat:MODEL.catEffects.map(c=>[c.col,c.levels.map(l=>[l.level,Math.round(l.effect)])]),fitR2:MODEL.fitR2,testR2:MODEL.testR2,mae:MODEL.testMAE,n:MODEL.n,p0:MODEL.p0,leaks:MODEL.leaks,anom:MODEL.anomalies.map(a=>a.i)},
   dupCount:DATA.dupCount, season:F.season&&{label:F.season.label,best:F.season.bestNames,worst:F.season.worstNames,rel:F.season.rel.map(Math.round)},
   firstDate:fdate(dateCol().values[0]), dates:dateCol().values.slice(0,40).filter((_,i)=>i%15==0).map(fdate), goal:document.querySelector('#goalSel')?.value, catLevels:catCols().map(c=>[c.name,c.unique]), fc:F.fc.map(d=>[d.x,Math.round(d.y),Math.round(d.lo),Math.round(d.hi)]), trend:F.fit.b, trendR2:F.r2, lastActual:ts.series.slice(-3).map(d=>[d.x,Math.round(d.y)]),
   takeaways:[...document.querySelectorAll('.takeaways li')].map(l=>l.textContent),
   recs:[...document.querySelectorAll('.rec .t')].map(l=>l.textContent), recText:[...document.querySelectorAll('.rec .small')].map(l=>l.textContent)};});
// outlier rows flagged for target
r.flagged = await p.evaluate(()=>{const v=colBy($('#target').value).values,s=describe(v);return v.map((x,i)=>ok(x)&&(x<s.fenceLo||x>s.fenceHi)?i:-1).filter(i=>i>=0);});
if(shots){for(const t of ['desc','diag','pred','pres']){await p.click(`[data-tab=${t}]`);await p.waitForTimeout(150);
  const el=await p.$('#results'); await el.screenshot({path:path.join(dir,`shot-${t}.png`)});}}
r.timing={loadMs:tLoad,analyseMs:tAnalyse}; r.errors=errs;
fs.writeFileSync(path.join(dir,`res-${file}-${tz.replace('/','_')}.json`),JSON.stringify(r,null,1)); console.log(file,'load',tLoad,'ms analyse',tAnalyse,'ms errors',errs.length);
await b.close();})();
