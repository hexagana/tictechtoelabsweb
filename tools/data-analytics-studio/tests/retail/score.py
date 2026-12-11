import json, pandas as pd, numpy as np
r=json.load(open('res-Q3_2026_retail_sales.csv.json', encoding='utf-8')); x=json.load(open('res-Q3_2026_retail_sales.xlsx.json', encoding='utf-8')); t=json.load(open('truth.json', encoding='utf-8'))
df=pd.read_excel('Q3_2026_retail_sales.xlsx')
print('TARGET',r['target'],'| rows',r['n'],'| types',r['types'])
print('\n== DESCRIPTIVE: app vs pandas (max relative error) ==')
csvmap={'Discount':('Discount_Pct',0.01),'Unit_Price':('Unit_Price',1)}
worst=0
for col,s in r['stats'].items():
    src,f=csvmap.get(col,(col,1)); p=df[src].dropna()*f
    for k,pv in [('n',len(p)),('mean',p.mean()),('median',p.median()),('sd',p.std()),('min',p.min()),('max',p.max())]:
        e=abs(s[k]-pv)/max(abs(pv),1e-9); worst=max(worst,e)
print(f'worst relative error across {len(r["stats"])} columns x 6 stats: {worst:.2e}')
print('csv vs xlsx identical stats:', all(abs(r['stats'][c]['mean']-x['stats'][{'Discount':'Discount_Pct'}.get(c,c)]['mean']*(0.01 if c=='Discount' else 1)*(100 if c=='Discount' else 1))<1e-6 for c in r['stats'] if c!='Discount'))
print('\n== DIAGNOSTIC ==')
print('drivers (r with Revenue):',r['drivers'])
print('segments:',[(s[0],s[1][:4]) for s in r['seg']])
print('truth region means:',t['region_mean_rev'])
fl=set(r['flagged']); planted=set(t['outlier_rows'])
print(f"outliers flagged on Revenue: {len(fl)}; planted caught {len(planted&fl)}/15")
print('\n== PREDICTIVE ==')
print('model:',r['model'])
print('true row-level R2 ceiling (needs category info):',round(t['noise_ceiling_r2_row'],3))
oc=list(t['oct_daily_revenue'].items())[:18]
act=np.array([v for _,v in oc]); fc=np.array([f[1] for f in r['fc']]); lo=np.array([f[2] for f in r['fc']]); hi=np.array([f[3] for f in r['fc']])
print('fc dates',r['fc'][0][0],'->',r['fc'][-1][0],'| oct dates',oc[0][0],'->',oc[-1][0])
print(f"forecast MAPE vs real October: {np.mean(abs(fc-act)/act)*100:.1f}% | total forecast {fc.sum():,.0f} vs actual {act.sum():,.0f} ({(fc.sum()/act.sum()-1)*100:+.1f}%) | inside 95% band: {((act>=lo)&(act<=hi)).sum()}/18")
print('trend per day',round(r['trend']),'trend R2',round(r['trendR2'],3))
# naive baseline: last 4 weeks mean
q=df.drop_duplicates().groupby('Date')['Revenue'].sum(); naive=q.tail(28).mean()
print(f"naive (last-28-day avg) MAPE: {np.mean(abs(naive-act)/act)*100:.1f}%")
print('\n== PRESCRIPTIVE ==')
for a,b in zip(r['recs'],r['recText']): print('-',a,'::',b[:230])
print('truth effect per +1SD:',{k:round(v) for k,v in t['effect_per_sd'].items()})
print('\nTAKEAWAYS'); [print(' *',s[:220]) for s in r['takeaways']]
print('timing',r['timing'],'big:',json.load(open('res-big_110k.csv.json', encoding='utf-8'))['timing'])
