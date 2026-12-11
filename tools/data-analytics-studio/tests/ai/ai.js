const {chromium}=require('playwright');const path=require('path');const fs=require('fs');
const S=path.resolve(__dirname,'..');  // tests/ folder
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
const DESC=`### The headline\nReels drive **3.1×** the engagement of images.\n\n### What stands out\n- Reels average **6.2%** engagement\n- Weekend posts beat weekdays by **18%**\n<img src=x onerror="window.__xss=1">\n\n### Worth a closer look\n1. Six breakout posts\n2. Duration is blank for images`;
const PRES=`### Top 3 actions\n1. **Post more Reels** – test 2 extra a week for 4 weeks.\n2. Post 16:00–20:00\n3. Shift to weekends\n\n### What not to do\n- Don't chase long captions\n\n### What to track next\n- Add follower counts`;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:900}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text())});
await p.route('**/xlsx.full.min.js',r=>r.fulfill({path:path.join(S,'node_modules/xlsx/dist/xlsx.full.min.js'),contentType:'text/javascript'}));
await p.route(/fonts\./,r=>r.abort());
let sdkLoads=0; await p.route('https://cdn.jsdelivr.net/npm/@anthropic-ai/sdk@1.20.0/+esm',r=>{sdkLoads++;r.fulfill({path:path.join(S,'sdk.mjs'),contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}})});
const reqs=[]; let mode='desc';
await p.route('https://api.anthropic.com/**',async r=>{
  const req=r.request(); if(req.method()==='OPTIONS') return r.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'POST'}});
  reqs.push({url:req.url(),headers:req.headers(),body:JSON.parse(req.postData())});
  const H={'access-control-allow-origin':'*','content-type':'text/event-stream'};
  if(mode==='401') return r.fulfill({status:401,headers:{...H,'content-type':'application/json'},body:JSON.stringify({type:'error',error:{type:'authentication_error',message:'invalid x-api-key'}})});
  if(mode==='slow'){ await new Promise(z=>setTimeout(z,4000)); try{ await r.fulfill({status:200,headers:H,body:sse('late')}); }catch(e){} return; }
  if(mode==='refusal') return r.fulfill({status:200,headers:H,body:sse('',{stop:'refusal'})});
  if(mode==='fallback') return r.fulfill({status:200,headers:H,body:sse(PRES,{model:'claude-opus-5'})});
  r.fulfill({status:200,headers:H,body:sse(mode==='pres'?PRES:DESC)});});
await p.goto('file://'+require('path').resolve(__dirname,'../../../../resources/data-analytics-studio.html'));
await p.selectOption('#dtype','social'); await p.selectOption('#platform','fbig');
await p.setInputFiles('#file',path.join(S,'marketing/IG_posts_MetaBusinessSuite.csv')); await p.waitForFunction(()=>!document.querySelector('#startBtn').disabled);
await p.click('#startBtn'); await p.waitForSelector('#results.show');
const out={};const chk=(k,v)=>{out[k]=v;console.log((v===true?'PASS':v===false?'FAIL':'info'),k,v===true||v===false?'':JSON.stringify(v).slice(0,300));};
chk('cards on desc+pres', await p.evaluate(()=>!!$('#ai-desc')&&!!$('#ai-pres')&&!$('#p-diag .ai')&&!$('#p-pred .ai')));
chk('no SDK loaded before click', sdkLoads===0);
chk('button disabled without key', await p.$eval('#ai-desc .aigo',b=>b.disabled));
await p.fill('#ai-desc input[type=password]','hello'); await p.click('#ai-desc .aisave');
chk('bad key rejected', /sk-ant-/.test(await p.$eval('#ai-desc .aierr',e=>e.textContent)));
await p.fill('#ai-desc input[type=password]','sk-ant-test-123'); await p.click('#ai-desc .aisave');
chk('key saved + both cards unlocked', await p.evaluate(()=>localStorage.getItem('das.anthropicKey')==='sk-ant-test-123'&&!$('#ai-pres .aigo').disabled&&$('#ai-pres .aikey').style.display==='none'));
await p.click('[data-tab=desc]'); await p.click('#ai-desc .aigo');
await p.waitForFunction(()=>/Generated/.test($('#ai-desc .aistatus').textContent),null,{timeout:15000});
const R=reqs[0]; const raw=fs.readFileSync(path.join(S,'marketing/IG_posts_MetaBusinessSuite.csv'),'utf8').split('\n');
chk('request', {model:R.body.model,thinking:R.body.thinking,oc:R.body.output_config,fb:R.body.fallbacks,beta:R.headers['anthropic-beta'],browser:R.headers['anthropic-dangerous-direct-browser-access'],hk:Object.keys(R.headers).join(','),stream:R.body.stream,max:R.body.max_tokens});
chk('request settings ok', R.body.model==='claude-opus-5-5'&&R.body.thinking.type==='adaptive'&&R.body.output_config.effort==='high'&&R.body.fallbacks==='default'&&/server-side-fallback-2026-07-01/.test(R.headers['anthropic-beta'])&&R.headers['anthropic-dangerous-direct-browser-access']==='true'&&R.body.stream===true);
const msg=R.body.messages[0].content; fs.writeFileSync(path.join(__dirname,'out-prompt-desc.txt'),msg);
// raw-row check: no post ID / permalink / caption from the file appears in the prompt
const hdr=raw[0].split(','); const idCol=hdr.findIndex(h=>/post id/i.test(h)); const ids=raw.slice(1,40).map(l=>l.split(',')[idCol]).filter(Boolean);
chk('no raw post IDs sent', ids.length>0 && ids.every(id=>!msg.includes(id)));
chk('prompt size chars', msg.length);
chk('rendered markdown', await p.evaluate(()=>({h4:$('#ai-desc .aiout').querySelectorAll('h4').length,li:$('#ai-desc .aiout').querySelectorAll('li').length,b:$('#ai-desc .aiout').querySelectorAll('b').length,img:$('#ai-desc .aiout').querySelectorAll('img').length})));
chk('html escaped (no XSS)', await p.evaluate(()=>!window.__xss && !$('#ai-desc .aiout img') && $('#ai-desc .aiout').textContent.includes('<img')));
chk('status', await p.$eval('#ai-desc .aistatus',e=>e.textContent));
// prescriptive with business context
mode='pres'; await p.click('[data-tab=pres]'); await p.fill('#ai-pres textarea','We ran a promo in week 3'); await p.click('#ai-pres .aigo');
await p.waitForFunction(()=>/Generated/.test($('#ai-pres .aistatus').textContent),null,{timeout:15000});
const P=reqs[1].body.messages[0].content;
chk('pres has context + rule recs', P.includes('We ran a promo in week 3')&&P.includes('rule_based_recommendations')&&P.includes('Top 3 actions'));
chk('context mirrored to desc box', await p.$eval('#ai-desc textarea',t=>t.value==='We ran a promo in week 3'));
// goal change re-renders prescriptive: output should survive? (keyed by goal, so flipping goal clears, flipping back restores)
await p.selectOption('#goalSel','min'); chk('other goal starts empty', await p.$eval('#ai-pres .aiout',e=>e.innerHTML==='' ));
await p.selectOption('#goalSel','max'); chk('original goal restores output', await p.$eval('#ai-pres .aiout',e=>e.querySelectorAll('li').length>0));
chk('regenerate label', await p.$eval('#ai-pres .aigo',e=>e.textContent));
// fallback model shown
mode='fallback'; await p.click('#ai-pres .aigo'); await p.waitForFunction(()=>/Generated/.test($('#ai-pres .aistatus').textContent),null,{timeout:15000});
chk('fallback noted', /answered by claude-opus-5/.test(await p.$eval('#ai-pres .aistatus',e=>e.textContent)));
// refusal
mode='refusal'; await p.click('[data-tab=desc]'); await p.click('#ai-desc .aigo'); await p.waitForFunction(()=>/Declined/.test($('#ai-desc .aistatus').textContent),null,{timeout:15000});
chk('refusal message', await p.$eval('#ai-desc .aierr',e=>e.textContent));
chk('previous desc output kept after refusal', await p.evaluate(()=>!!AI.out[aiKey('desc')]));
// abort
mode='slow'; await p.click('#ai-desc .aigo'); await p.waitForTimeout(800); chk('stop visible', await p.$eval('#ai-desc .aistop',e=>e.style.display===''));
await p.click('#ai-desc .aistop'); await p.waitForFunction(()=>/Stopped/.test($('#ai-desc .aistatus').textContent),null,{timeout:8000});
chk('stopped cleanly', await p.evaluate(()=>!$('#ai-desc .aigo').disabled && $('#ai-desc .aierr').textContent===''));
// 401 clears key
mode='401'; await p.click('#ai-desc .aigo'); await p.waitForFunction(()=>/rejected/.test($('#ai-desc .aierr').textContent),null,{timeout:15000});
chk('401 clears key + shows key box', await p.evaluate(()=>localStorage.getItem('das.anthropicKey')===null && $('#ai-desc .aikey').style.display===''&&$('#ai-desc .aigo').disabled));
await p.screenshot({path:path.join(__dirname,'out-after.png'),fullPage:false});
chk('requests made', reqs.length); chk('errors', errs);
await b.close();})();
