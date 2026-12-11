const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({timezoneId:'Asia/Singapore'});await p.route(/xlsx|fonts/,r=>r.abort());
await p.goto('file://'+require('path').resolve(__dirname,'../../../../resources/data-analytics-studio.html'));
console.log(await p.evaluate(()=>{const cases=[['13/02/2024','01/03/2024'],['02/13/2024','03/01/2024'],['2024-02-13'],['13 Feb 2024'],['Feb 13, 2024'],['13/02/24'],['13.02.2024'],['2024-02-13 14:30']];
 return cases.map(c=>{const pr=profile('d',c);return c.join(' , ')+'  ->  '+pr.type+' '+pr.values.map(fdate).join(' , ')+' ('+pr.order+')';}).join('\n');}));await b.close();})();
