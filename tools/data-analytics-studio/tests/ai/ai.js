// Claude insights + PDF export, against a mocked Anthropic API (no key, no cost).
const {chromium}=require('playwright');const path=require('path');const fs=require('fs');
const S=path.resolve(__dirname,'..');  // tests/ folder
const PAGE='file://'+path.resolve(__dirname,'../../../../resources/data-analytics-studio.html');
const sse=(text,{stop='end_turn',model='claude-opus-5-5',inTok=5200,outTok=900}={})=>{
  const ev=(t,d)=>`event: ${t}\ndata: ${JSON.stringify({type:t,...d})}\n\n`;
  let s=ev('message_start',{message:{id:'msg_1',type:'message',role:'assistant',model,content:[],stop_reason:null,stop_sequence:null,usage:{input_tokens:inTok,output_tokens:1}}});
  s+=ev('content_block_start',{index:0,content_block:{type:'thinking',thinking:'',signature:''}});
  s+=ev('content_block_delta',{index:0,delta:{type:'signature_delta',signature:'abc'}});
  s+=ev('content_block_stop',{index:0});
  if(text){s+=ev('content_block_start',{index:1,content_block:{type:'text',text:''}});
  for(let i=0;i<text.length;i+=40) s+=ev('content_block_delta',{index:1,delta:{type:'text_delta',text:text.slice(i,i+40)}});
  s+=ev('content_block_stop',{index:1});}
  s+=ev('message_delta',{delta:{stop_reason:stop,stop_sequence:null,...(stop==='refusal'?{stop_details:{type:'refusal',category:'cyber',explanation:'Test refusal.'}}:{})},usage:{output_tokens:outTok}});
  s+=ev('message_stop',{}); return s;};
const TXT={
  desc:`### The headline\nReels drive **3.1×** the engagement of images.\n\n### What stands out\n- Reels average **6.2%** engagement\n- Weekend posts beat weekdays by **18%**\n<img src=x onerror="window.__xss=1">\n\n### Worth a closer look\n1. Six breakout posts\n2. Duration is blank for images`,
  diag:`### The main reasons\n- Post type explains most of the gap: Reels **+2.1** points\n- Time of day matters: 16:00–20:00 is best\n\n### Rows to check\n- Six breakout posts`,
  pred:`### The outlook\nEngagement rate holds near **4.8%** (likely 3.9–5.7%).\n\n### How far to trust it\n- The model is moderate`,
  pres:`### Top 3 actions\n1. **Post more Reels** – test 2 extra a week for 4 weeks.\n2. Post 16:00–20:00\n3. Shift to weekends\n\n### What not to do\n- Don't chase long captions\n\n### What to track next\n- Add follower counts`};
const TASK={desc:'Write the descriptive insight',diag:'Write the diagnostic insight',pred:'Write the predictive insight',pres:'Write the prescriptive plan'};
const kindOf=body=>Object.keys(TASK).find(k=>body.messages[0].content.includes(TASK[k]));
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1280,height:900}});
await ctx.route('**/xlsx.full.min.js',r=>r.fulfill({path:path.join(S,'node_modules/xlsx/dist/xlsx.full.min.js'),contentType:'text/javascript'}));
await ctx.route(/fonts\./,r=>r.abort());
let sdkLoads=0; await ctx.route('https://cdn.jsdelivr.net/npm/@anthropic-ai/sdk@1.20.0/+esm',r=>{sdkLoads++;r.fulfill({path:path.join(S,'sdk.mjs'),contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}})});
const reqs=[]; let mode='ok', inflight=0, maxInflight=0;
await ctx.route('https://api.anthropic.com/**',async r=>{
  const req=r.request(); if(req.method()==='OPTIONS') return r.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'POST'}});
  const body=JSON.parse(req.postData()); reqs.push({url:req.url(),headers:req.headers(),body,kind:kindOf(body)});
  const H={'access-control-allow-origin':'*','content-type':'text/event-stream'};
  inflight++; maxInflight=Math.max(maxInflight,inflight);
  try{
    if(mode==='401') return await r.fulfill({status:401,headers:{...H,'content-type':'application/json'},body:JSON.stringify({type:'error',error:{type:'authentication_error',message:'invalid x-api-key'}})});
    if(mode==='slow'){ await new Promise(z=>setTimeout(z,4000)); return await r.fulfill({status:200,headers:H,body:sse('LATE TEXT')}); }
    if(mode==='refusal') return await r.fulfill({status:200,headers:H,body:sse('',{stop:'refusal'})});
    await new Promise(z=>setTimeout(z,300));
    await r.fulfill({status:200,headers:H,body:sse(TXT[kindOf(body)],mode==='fallback'?{model:'claude-opus-5'}:{})});
  }catch(e){} finally{inflight--;}});
const errs=[];
const open=async()=>{const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text())});
  await p.goto(PAGE); await p.selectOption('#dtype','social'); await p.selectOption('#platform','fbig');
  await p.setInputFiles('#file',path.join(S,'marketing/IG_posts_MetaBusinessSuite.csv')); await p.waitForFunction(()=>!document.querySelector('#startBtn').disabled);
  await p.click('#startBtn'); await p.waitForSelector('#results.show'); return p;};
const allDone=p=>p.waitForFunction(()=>['desc','diag','pred','pres'].every(k=>/Generated/.test($('#ai-'+k+' .aistatus').textContent)),null,{timeout:20000});
const out={};const chk=(k,v)=>{out[k]=v;console.log((v===true?'PASS':v===false?'FAIL':'info'),k,v===true||v===false?'':JSON.stringify(v).slice(0,300));};

const p=await open();
chk('cards on all four tabs', await p.evaluate(()=>['desc','diag','pred','pres'].every(k=>!!$('#p-'+k+' #ai-'+k))));
chk('no key: no SDK loaded, no request', sdkLoads===0 && reqs.length===0);
chk('button disabled without key', await p.$eval('#ai-diag .aigo',b=>b.disabled));
await p.fill('#ai-desc input[type=password]','hello'); await p.click('#ai-desc .aisave');
chk('bad key rejected', /sk-ant-/.test(await p.$eval('#ai-desc .aierr',e=>e.textContent)) && reqs.length===0);
// saving a key after the analysis writes all four insights straight away
await p.fill('#ai-desc input[type=password]','sk-ant-test-123'); await p.click('#ai-desc .aisave');
chk('queued status shown', await p.evaluate(()=>[...document.querySelectorAll('.ai .aistatus')].some(s=>/Queued/.test(s.textContent))));
await allDone(p);
chk('key saved + all cards unlocked', await p.evaluate(()=>localStorage.getItem('das.anthropicKey')==='sk-ant-test-123'&&['desc','diag','pred','pres'].every(k=>!$('#ai-'+k+' .aigo').disabled&&$('#ai-'+k+' .aikey').style.display==='none')));
chk('saving key generated all four, one each', reqs.length===4 && ['desc','diag','pred','pres'].every(k=>reqs.filter(r=>r.kind===k).length===1));
chk('at most two at a time', maxInflight<=2 && maxInflight>0);
const R=reqs[0];
chk('request', {model:R.body.model,thinking:R.body.thinking,oc:R.body.output_config,fb:R.body.fallbacks,beta:R.headers['anthropic-beta'],browser:R.headers['anthropic-dangerous-direct-browser-access'],stream:R.body.stream,max:R.body.max_tokens});
chk('request settings ok', reqs.every(R=>R.body.model==='claude-opus-5-5'&&R.body.thinking.type==='adaptive'&&R.body.output_config.effort==='high'&&R.body.fallbacks==='default'&&/server-side-fallback-2026-07-01/.test(R.headers['anthropic-beta'])&&R.headers['anthropic-dangerous-direct-browser-access']==='true'&&R.body.stream===true));
const msg=k=>reqs.find(r=>r.kind===k).body.messages[0].content;
['desc','diag','pred','pres'].forEach(k=>fs.writeFileSync(path.join(__dirname,`out-prompt-${k}.txt`),msg(k)));
const raw=fs.readFileSync(path.join(S,'marketing/IG_posts_MetaBusinessSuite.csv'),'utf8').split('\n');
const hdr=raw[0].split(','); const idCol=hdr.findIndex(h=>/post id/i.test(h)); const ids=raw.slice(1,40).map(l=>l.split(',')[idCol]).filter(Boolean);
chk('no raw post IDs sent', ids.length>0 && reqs.every(r=>ids.every(id=>!r.body.messages[0].content.includes(id))));
chk('prompt sizes chars', Object.fromEntries(['desc','diag','pred','pres'].map(k=>[k,msg(k).length])));
chk('diag + pred get correlations and forecast', ['diag','pred'].every(k=>msg(k).includes('simple_correlation_with_metric')&&msg(k).includes('"forecast"')&&msg(k).includes('"period"')));
chk('only pres gets rule recs', msg('pres').includes('rule_based_recommendations') && !msg('desc').includes('rule_based_recommendations'));
chk('rendered markdown', await p.evaluate(()=>({h4:$('#ai-desc .aiout').querySelectorAll('h4').length,li:$('#ai-desc .aiout').querySelectorAll('li').length,b:$('#ai-desc .aiout').querySelectorAll('b').length,img:$('#ai-desc .aiout').querySelectorAll('img').length})));
chk('each card shows its own text', await p.evaluate(()=>/3\.1/.test($('#ai-desc .aiout').textContent)&&/main reasons/.test($('#ai-diag .aiout').textContent)&&/outlook/.test($('#ai-pred .aiout').textContent)&&/Top 3 actions/.test($('#ai-pres .aiout').textContent)));
chk('html escaped (no XSS)', await p.evaluate(()=>!window.__xss && !$('#ai-desc .aiout img') && $('#ai-desc .aiout').textContent.includes('<img')));
chk('status', await p.$eval('#ai-desc .aistatus',e=>e.textContent));
// numbered actions with Test/Success bullets under each must keep counting 1, 2, 3 (a real export showed 1, 1, 1)
chk('markdown: numbering survives bullets', await p.evaluate(()=>{
  const nums=md=>{const d=document.createElement('div');d.innerHTML=aiMd(md);return [...d.querySelectorAll(':scope > ol > li')].map(li=>(+li.parentElement.getAttribute('start')||1)+[...li.parentElement.children].indexOf(li));};
  const subs=md=>{const d=document.createElement('div');d.innerHTML=aiMd(md);return d.querySelectorAll('ol > li > ul > li').length;};
  const nested='1. **First** action\n   - Test: a\n   - Success: b\n2. Second\n   - Test: c\n\n3. Third\n   - Test: d\n     wrapped line';
  const flat='1. First\n- Test: a\n- Success: b\n\n2. Second\n- Test: c\n3. Third';
  const loose='1. First\n\n2. Second\nmore of second\n\nA paragraph.\n\n1. New list';
  return JSON.stringify([nums(nested),subs(nested),nums(flat),nums(loose)])===JSON.stringify([[1,2,3],4,[1,2,3],[1,2,1]])
    && /Test: d wrapped line/.test(aiMd(nested)) && /Second more of second/.test(aiMd(loose)) && /<p>A paragraph\.<\/p>/.test(aiMd(loose));}));
// running the same analysis again reuses the cached insights
await p.click('#startBtn'); await p.waitForTimeout(800);
chk('restart same analysis: cached, no new calls', reqs.length===4 && await p.evaluate(()=>['desc','diag','pred','pres'].every(k=>$('#ai-'+k+' .aiout').textContent.length>0)));
// business context, then regenerate one card by hand
await p.click('[data-tab=pres]'); await p.fill('#ai-pres textarea','We ran a promo in week 3'); await p.click('#ai-pres .aigo');
await p.waitForFunction(n=>/Generated/.test($('#ai-pres .aistatus').textContent)&&!AI.busy.pres,null,{timeout:15000});
const P=reqs[reqs.length-1].body.messages[0].content;
chk('pres has context + rule recs', reqs.length===5 && P.includes('We ran a promo in week 3')&&P.includes('rule_based_recommendations')&&P.includes('Top 3 actions'));
chk('context mirrored to the other boxes', await p.evaluate(()=>['desc','diag','pred'].every(k=>$('#ai-'+k+' textarea').value==='We ran a promo in week 3')));
// changing the goal writes a new action plan automatically; changing it back restores the cached one
await p.selectOption('#goalSel','min'); await p.waitForFunction(()=>/Generated/.test($('#ai-pres .aistatus').textContent),null,{timeout:15000});
chk('goal change auto-generates pres only', reqs.length===6 && reqs[5].kind==='pres' && reqs[5].body.messages[0].content.includes('"goal":"decrease"'));
await p.selectOption('#goalSel','max');
chk('original goal restores output, no call', reqs.length===6 && await p.$eval('#ai-pres .aiout',e=>e.querySelectorAll('li').length>0));
chk('regenerate label', await p.$eval('#ai-pres .aigo',e=>e.textContent));
// metric change while slow calls run, then back: stale calls are aborted and never write into the restored cards
mode='slow'; const metric0=await p.$eval('#target',s=>s.value);
const metric1=await p.$eval('#target',(s,m)=>[...s.options].map(o=>o.value).find(v=>v!==m),metric0);
await p.selectOption('#target',metric1); await p.waitForTimeout(700);
chk('metric change auto-starts two', await p.evaluate(()=>Object.keys(AI.busy).length)===2);
await p.selectOption('#target',metric0); await p.waitForTimeout(5000);
chk('stale calls leave cards alone', await p.evaluate(()=>!document.body.textContent.includes('LATE TEXT')&&Object.keys(AI.busy).length===0&&['desc','diag','pred','pres'].every(k=>/Generated/.test($('#ai-'+k+' .aistatus').textContent))));
chk('metric1 insights not cached after abort', await p.evaluate(m=>!Object.keys(AI.out).some(k=>k.includes('|'+m+'|')),metric1));
// fallback model shown
mode='fallback'; await p.click('#ai-pres .aigo'); await p.waitForFunction(()=>/answered by/.test($('#ai-pres .aistatus').textContent),null,{timeout:15000});
chk('fallback noted', /answered by claude-opus-5/.test(await p.$eval('#ai-pres .aistatus',e=>e.textContent)));
// refusal
mode='refusal'; await p.click('[data-tab=desc]'); await p.click('#ai-desc .aigo'); await p.waitForFunction(()=>/Declined/.test($('#ai-desc .aistatus').textContent),null,{timeout:15000});
chk('refusal message', await p.$eval('#ai-desc .aierr',e=>e.textContent));
chk('previous desc output kept after refusal', await p.evaluate(()=>!!AI.out[aiKey('desc')]));
// PDF export: print layout shows all four tabs and their insights, without controls
await p.evaluate(()=>{window.__printed=0;window.print=()=>{window.__printed++;};});
await p.click('#pdfBtn');
chk('export calls print, sets title + report line', await p.evaluate(()=>window.__printed===1&&/^Data Analytics Report - IG_posts_MetaBusinessSuite - /.test(document.title)&&/Social media.*Metric: .*goal: increase/.test($('#printMeta').textContent)));
await p.emulateMedia({media:'print'});
chk('print: all four panels + insights, no controls', await p.evaluate(()=>{const vis=e=>!!e&&getComputedStyle(e).display!=='none'&&e.getClientRects().length>0;
  return ['desc','diag','pred','pres'].every(k=>vis($('#p-'+k))&&vis($('#ai-'+k))&&!vis($('#ai-'+k+' .aibtns'))&&!vis($('#ai-'+k+' .aictx')))&&!vis($('.tabs'))&&!vis($('#pdfBtn'))&&!vis($('.steps'))&&!vis($('.rules'))&&vis($('#printMeta'));}));
await p.pdf({path:path.join(__dirname,'out-report.pdf'),format:'A4',printBackground:true,preferCSSPageSize:true});
chk('pdf pages', (fs.readFileSync(path.join(__dirname,'out-report.pdf'),'latin1').match(/\/Type\s*\/Page[^s]/g)||[]).length);
await p.emulateMedia({media:'screen'});
// export while an insight is still being written asks first; Cancel does not print
mode='slow'; await p.click('#ai-desc .aigo'); await p.waitForTimeout(500);
let dlg=null; p.once('dialog',d=>{dlg=d.message();d.dismiss();}); await p.click('#pdfBtn'); await p.waitForTimeout(300);
chk('export during writing asks first, cancel = no print', /still writing 1 of the insights/.test(dlg||'') && await p.evaluate(()=>window.__printed===1));
chk('stop visible', await p.$eval('#ai-desc .aistop',e=>e.style.display===''));
await p.click('#ai-desc .aistop'); await p.waitForFunction(()=>/Stopped/.test($('#ai-desc .aistatus').textContent),null,{timeout:8000});
chk('stopped cleanly', await p.evaluate(()=>!$('#ai-desc .aigo').disabled && $('#ai-desc .aierr').textContent===''));
// 401 clears key everywhere
mode='401'; await p.click('#ai-desc .aigo'); await p.waitForFunction(()=>/rejected/.test($('#ai-desc .aierr').textContent),null,{timeout:15000});
chk('401 clears key + shows key box', await p.evaluate(()=>localStorage.getItem('das.anthropicKey')===null && ['desc','diag','pred','pres'].every(k=>$('#ai-'+k+' .aikey').style.display===''&&$('#ai-'+k+' .aigo').disabled)));
await p.screenshot({path:path.join(__dirname,'out-after.png'),fullPage:false});
// a saved key from an earlier visit: Start Analysis alone writes all four
mode='ok'; await p.evaluate(()=>localStorage.setItem('das.anthropicKey','sk-ant-test-456')); const n0=reqs.length;
const p2=await open(); await allDone(p2);
chk('saved key: Start Analysis writes all four', reqs.length-n0===4 && reqs.slice(n0).every(r=>/sk-ant-test-456/.test(r.headers['x-api-key']||r.headers['authorization']||'')));
chk('requests made', reqs.length);
chk('errors', errs.filter(e=>!/ERR_FAILED|401/.test(e)));
await b.close();})();
