const {chromium}=require('playwright');const path=require('path');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:900}});
await p.route('**/xlsx.full.min.js',r=>r.fulfill({path:path.resolve(__dirname,'../node_modules/xlsx/dist/xlsx.full.min.js'),contentType:'text/javascript'}));
await p.route(/fonts\./,r=>r.abort());
await p.goto('file://'+require('path').resolve(__dirname,'../../../../resources/data-analytics-studio.html'));
await p.click('#howto summary'); await p.selectOption('#dtype','paid'); await p.selectOption('#platform','metaads');
await p.setInputFiles('#file',path.join(__dirname,'Meta_Ads_adsets_daily.csv')); await p.waitForTimeout(400);
await p.screenshot({path:path.join(__dirname,'top-full.png'),fullPage:true});
await p.setViewportSize({width:420,height:900}); await p.screenshot({path:path.join(__dirname,'top-mobile.png'),fullPage:true}); await b.close();})();
