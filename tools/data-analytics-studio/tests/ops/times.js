const {chromium}=require('playwright');
(async()=>{for (const tz of ['Asia/Singapore','America/New_York']){const b=await chromium.launch();const p=await b.newPage({timezoneId:tz});await p.route(/xlsx|fonts/,r=>r.abort());
await p.goto('file://'+require('path').resolve(__dirname,'../../../../resources/data-analytics-studio.html'));
console.log(tz, await p.evaluate(()=>[['07/01/2026 6:30 PM','07/13/2026 12:05 AM','07/02/2026 12:45 PM'],['Jul 01, 2026 10:00 AM','Jul 02, 2026 04:15 PM','Jul 03, 2026 11:59 PM'],['2026-07-01T18:30:00','2026-07-02 07:05','2026-07-03T23:10:00Z'],['13/07/2026 18:30','01/07/2026 00:30','02/07/2026 09:00']]
 .map(c=>{const pr=profile('t',c);return pr.values.map(d=>d.toISOString().slice(0,16)).join(' | ')+' hasTime='+pr.hasTime;}).join('\n')));await b.close();}})();
