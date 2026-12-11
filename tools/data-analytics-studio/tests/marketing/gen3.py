import numpy as np, csv, json, datetime as dt, openpyxl
rng = np.random.default_rng(7)
truth = {}
D = lambda y,m,d,h=0,mi=0: dt.datetime(y,m,d,h,mi)

# ---------- 1. Instagram via Meta Business Suite (CSV, US dates with time) ----------
rows=[]; viral=[]
types={'IG reel':1.35,'IG carousel':1.25,'IG image':1.0}
hour_mult={0:1.0,4:1.0,8:1.0,12:1.05,16:1.30,20:1.15}
start=D(2026,5,1)
for k in range(320):
    day = start + dt.timedelta(days=int(rng.integers(0,183)))
    h = int(rng.choice([8,9,10,11,12,13,14,15,16,17,18,19,20,21,22], p=np.array([4,5,6,6,7,7,6,6,8,8,8,8,7,5,3])/94))
    t = day.replace(hour=h, minute=int(rng.integers(0,60)))
    ty = rng.choice(list(types), p=[.4,.3,.3])
    reach = int(np.exp(rng.normal(np.log(5000),.5)))
    wk = 1.15 if t.weekday()>=5 else 1.0
    rate = .04*types[ty]*hour_mult[(h//4)*4]*wk*(reach/5000)**-0.1*np.exp(rng.normal(0,.15))
    if k in (17,60,111,190,240,300): rate*=4; viral.append(k)
    E = rate*reach
    likes=int(E*.70*np.exp(rng.normal(0,.05))); com=int(E*.08*np.exp(rng.normal(0,.1))); sh=int(E*.10*np.exp(rng.normal(0,.1))); sv=int(E*.12*np.exp(rng.normal(0,.1)))
    dur = int(rng.integers(15,90)) if ty=='IG reel' else ''
    rows.append([str(17900000000000000+k),'demo_brand',f'Post {k} caption text',dur,t.strftime('%m/%d/%Y %H:%M'),f'https://example.com/p/{k}',ty,int(reach*1.6*np.exp(rng.normal(0,.1))),reach,likes,sh,int(rng.poisson(E*.01)),com,sv])
order=np.argsort([r[4][6:10]+r[4][0:2]+r[4][3:5]+r[4][11:] for r in rows])
rows=[rows[i] for i in order]
vrows=[int(np.where(order==k)[0][0])+2 for k in viral]
with open('IG_posts_MetaBusinessSuite.csv','w',newline='') as f:
    w=csv.writer(f); w.writerow(['Post ID','Account username','Description','Duration (sec)','Publish time','Permalink','Post type','Views','Reach','Likes','Shares','Follows','Comments','Saves']); w.writerows(rows)
truth['ig']={'target_like':'Engagement rate','type_order':['IG reel','IG carousel','IG image'],'best_time':'16:00–20:00','best_days':['Sat','Sun'],'red_herring':'Duration (sec)','breakout_rows':sorted(vrows)}

# ---------- 2. LinkedIn page export (xlsx with a description row) ----------
wb=openpyxl.Workbook(); ws=wb.active; ws.title='All posts'
ws.append(['Post-level metrics for your Page posts, published between 2026-03-01 and 2026-11-30. Metrics are updated daily.'])
ws.append(['Post title','Post link','Post type','Posted by','Created date','Impressions','Clicks','Click through rate (CTR)','Likes','Comments','Reposts','Follows','Engagement rate','Content Type'])
ct={'Document':1.5,'Video':1.3,'Image':1.1,'Text':1.0}; dm={0:1.0,1:1.25,2:1.25,3:1.25,4:1.0,5:.8,6:.8}
recs=[]
for k in range(170):
    d=dt.date(2026,3,1)+dt.timedelta(days=int(rng.integers(0,274)))
    c=rng.choice(list(ct),p=[.2,.2,.35,.25]); imp=int(np.exp(rng.normal(np.log(3000),.6)))
    er=.03*ct[c]*dm[d.weekday()]*np.exp(rng.normal(0,.12))
    E=er*imp; clicks=int(E*.45); likes=int(E*.40); com=int(E*.06); rep=int(E*.05); fol=int(E*.04)
    recs.append([f'Post {k}',f'https://example.com/li/{k}','Organic','Demo Page',dt.datetime(d.year,d.month,d.day),imp,clicks,clicks/imp,likes,com,rep,fol,(clicks+likes+com+rep+fol)/imp,c])
recs.sort(key=lambda r:r[4])
for r in recs: ws.append(r)
for row in ws.iter_rows(min_row=3,min_col=5,max_col=5):
    for cell in row: cell.number_format='mm/dd/yyyy'
wb.save('LinkedIn_page_posts.xlsx')
truth['li']={'type_order':['Document','Video','Image','Text'],'best_days':['Tue','Wed','Thu']}

# ---------- 3. Meta Ads Manager (CSV with summary row) ----------
aud={'Retargeting - Q3':2.0,'Lookalike - Q3':1.2,'Prospecting - Q3':1.0}; fmtm={'Video':1.3,'Carousel':1.1,'Static image':1.0}
rows=[]
for d in range(60):
    day=dt.date(2026,7,1)+dt.timedelta(days=d)
    for a in aud:
        for fm in fmtm:
            spend=float(np.exp(rng.normal(np.log(80),.55)))
            rev=4.0*spend**0.8*aud[a]*fmtm[fm]*np.exp(rng.normal(0,.2))*(80**0.2)/ (80**0.2) 
            imp=int(spend/ (12/1000)*np.exp(rng.normal(0,.15))); reach=int(imp*.75); clicks=int(imp*.012*np.exp(rng.normal(0,.2)))
            purch=max(0,int(round(rev/45)))
            rows.append([day.isoformat(),day.isoformat(),a,fm,'active',purch,'actions:offsite_conversion.fb_pixel_purchase',reach,imp,round(spend/purch,2) if purch else '',round(spend,2),round(rev,2),round(rev/spend,2),clicks,round(clicks/imp*100,2),round(spend/clicks,2) if clicks else '',round(spend/imp*1000,2)])
tot=[ '2026-07-01','2026-08-29','','','',sum(r[5] for r in rows),'',int(sum(r[7] for r in rows)*.6),sum(r[8] for r in rows),'',round(sum(r[10] for r in rows),2),round(sum(r[11] for r in rows),2),'',sum(r[13] for r in rows),'','','']
with open('Meta_Ads_adsets_daily.csv','w',newline='') as f:
    w=csv.writer(f); w.writerow(['Reporting starts','Reporting ends','Campaign name','Ad name','Delivery','Results','Result indicator','Reach','Impressions','Cost per result','Amount spent (SGD)','Purchases conversion value','Purchase ROAS (return on ad spend)','Link clicks','CTR (link click-through rate)','CPC (cost per link click) (SGD)','CPM (cost per 1,000 impressions) (SGD)'])
    w.writerow(tot); w.writerows(rows)
truth['meta']={'aud_order':list(aud),'fmt_order':list(fmtm),'spend_on_roas':'negative','summary_rows':[2]}

# ---------- 4. Google Ads (CSV with title rows, totals, "--", 1,234 values) ----------
camps=[('Brand Search','Search',2.0),('Generic Search','Search',2.0),('PMax - All products','Performance Max',1.5),('PMax - Bestsellers','Performance Max',1.5),('Display Remarketing','Display',.6),('YouTube Awareness','Video',.5)]
rows=[]
for d in range(92):
    day=dt.date(2026,7,1)+dt.timedelta(days=d)
    for name,ty,m in camps:
        cost=float(np.exp(rng.normal(np.log(150),.5))); impr=int(cost/(8/1000 if ty in('Display','Video') else 40/1000)*np.exp(rng.normal(0,.2)))
        clicks=max(1,int(impr*(.05 if ty=='Search' else .008)*np.exp(rng.normal(0,.2))))
        val=3.0*cost**0.85*m*np.exp(rng.normal(0,.25))*(150**0.15)/(150**0.15)
        conv=round(val/60,2)
        if ty=='Video' and rng.random()<.3: conv=0; val=0
        f2=lambda x: f'{x:,.2f}'
        rows.append([day.isoformat(),name,ty,'SGD',f2(cost),f'{impr:,}',f'{clicks:,}',f'{clicks/impr*100:.2f}%',f2(cost/clicks),f2(conv),f2(val),f2(cost/conv) if conv else '--',f2(val/cost) if val else '0.00'])
def tline(label, rs): 
    c=sum(float(r[4].replace(',','')) for r in rs); v=sum(float(r[10].replace(',','')) for r in rs)
    return [label,'','','SGD',f'{c:,.2f}',f"{sum(int(r[5].replace(',','')) for r in rs):,}",f"{sum(int(r[6].replace(',','')) for r in rs):,}",'','',f"{sum(float(r[9].replace(',','')) for r in rs):,.2f}",f'{v:,.2f}','',f'{v/c:.2f}']
with open('GoogleAds_campaign_report.csv','w',newline='') as f:
    w=csv.writer(f); w.writerow(['Campaign report']); w.writerow(['July 1, 2026 - September 30, 2026'])
    w.writerow(['Day','Campaign','Campaign type','Currency code','Cost','Impr.','Clicks','CTR','Avg. CPC','Conversions','Conv. value','Cost / conv.','Conv. value / cost'])
    w.writerows(rows)
    for ty in ['Search','Performance Max','Display','Video']: w.writerow(tline(f'Total: {ty}',[r for r in rows if r[2]==ty]))
    w.writerow(tline('Total: Account',rows))
truth['gads']={'type_order':['Search','Performance Max','Display','Video'],'total_rows':5}

# ---------- 5. Mailchimp (CSV, "Jul 01, 2026 10:00 AM") ----------
lists={'Customers':1.6,'Newsletter':1.0,'Leads':.8}; slot={8:1.3,12:1.0,16:.85}; wd={1:1.25,3:1.25}
rows=[]; bo=[]
day=dt.date(2026,1,5); k=0
while day < dt.date(2026,10,1):
    for off in sorted(rng.choice(7,size=3,replace=False)):
        d=day+dt.timedelta(days=int(off)); L=rng.choice(list(lists),p=[.35,.4,.25]); h=int(rng.choice([8,9,10,11,12,13,14,15,16,17,18,19]))
        t=dt.datetime(d.year,d.month,d.day,h,int(rng.choice([0,15,30,45])))
        rec=int({'Customers':8000,'Newsletter':20000,'Leads':5000}[L]*np.exp(rng.normal(0,.1))); dl=int(rec*(.985-.01*rng.random()))
        orate=.38*({'Customers':1.2,'Newsletter':1,'Leads':.85}[L])*np.exp(rng.normal(0,.08))
        cr=.025*lists[L]*slot[(h//4)*4]*wd.get(d.weekday(),1.0)*np.exp(rng.normal(0,.12))
        if k in (20,55,95): cr*=3; bo.append(t)
        uo=int(dl*orate); uc=int(dl*cr); uns=int(rng.poisson(dl*.002))
        rows.append([f'Campaign {k}',f'Subject {k}',L,t.strftime('%b %d, %Y %I:%M %p'),t.strftime('%A'),rec,dl,rec-dl-2,2,rec-dl,int(rng.poisson(5)),int(rng.poisson(8)),uo,f'{uo/dl*100:.2f}%',int(uo*1.6),uc,f'{uc/dl*100:.2f}%',int(uc*1.3),uns,0])
        k+=1
    day+=dt.timedelta(days=7)
rows.sort(key=lambda r: dt.datetime.strptime(r[3],'%b %d, %Y %I:%M %p'))
borows=sorted(i+2 for i,r in enumerate(rows) if dt.datetime.strptime(r[3],'%b %d, %Y %I:%M %p') in bo)
with open('Mailchimp_campaigns.csv','w',newline='') as f:
    w=csv.writer(f); w.writerow(['Title','Subject','List','Send Date','Send Weekday','Total Recipients','Successful Deliveries','Soft Bounces','Hard Bounces','Total Bounces','Times Forwarded','Forwarded Opens','Unique Opens','Open Rate','Total Opens','Unique Clicks','Click Rate','Total Clicks','Unsubscribes','Abuse Complaints'])
    w.writerows(rows)
truth['mc']={'list_order':list(lists),'best_time':'08:00–12:00','best_days':['Tue','Thu'],'breakout_rows':borows}

# ---------- 6. GA4 (CSV with # comment lines, yyyymmdd, Grand total) ----------
ch={'Organic Search':(900,.025),'Direct':(600,.020),'Paid Search':(400,.035),'Email':(150,.045),'Organic Social':(350,.008),'Referral':(120,.018)}
wkm={0:1.15,1:1.15,2:1.15,3:1.15,4:1.05,5:.80,6:.75}
allrows=[]
for d in range(304):   # Jan 1 - Oct 31 2026; export stops at Sep 30, the rest is the hidden future
    day=dt.date(2026,1,1)+dt.timedelta(days=d)
    for c,(base,cr) in ch.items():
        s=int(base*(1+.001*d)*wkm[day.weekday()]*np.exp(rng.normal(0,.08))); es=int(s*.62*np.exp(rng.normal(0,.03)))
        kev=int(rng.poisson(s*cr)); rev=round(kev*80*np.exp(rng.normal(0,.1)),2)
        allrows.append([day.strftime('%Y%m%d'),c,s,es,round(es/s,4),round(rng.normal(55,8),2),kev,round(kev/s,4),rev])
vis=[r for r in allrows if r[0]<='20260930']; fut=[r for r in allrows if r[0]>'20260930']
futd={}
for r in fut: futd[r[0]]=futd.get(r[0],0)+r[6]
with open('GA4_traffic_acquisition.csv','w',newline='') as f:
    f.write('# ----------------------------------------\n# Traffic acquisition: Session default channel group\n# Account: Demo account\n# Property: Demo store\n# ----------------------------------------\n#\n# Start date: 20260101\n# End date: 20260930\n')
    w=csv.writer(f); w.writerow(['Date','Session default channel group','Sessions','Engaged sessions','Engagement rate','Average engagement time per session','Key events','Session key event rate','Total revenue'])
    w.writerow(['Grand total','',sum(r[2] for r in vis),sum(r[3] for r in vis),'','',sum(r[6] for r in vis),'',round(sum(r[8] for r in vis),2)])
    w.writerows(vis)
truth['ga4']={'channel_rate_order':sorted(ch,key=lambda c:-ch[c][1]),'future_daily_conversions':[futd[k] for k in sorted(futd)],'worst_days':['Sat','Sun']}
json.dump(truth,open('truth3.json','w'),indent=1)
print('ok', {k:len(v) if isinstance(v,list) else '' for k,v in truth.items()})
