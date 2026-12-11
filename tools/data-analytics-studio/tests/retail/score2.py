import json, numpy as np, pandas as pd
r=json.load(open('res-Q3_2026_retail_sales.csv-UTC.json', encoding='utf-8')); t=json.load(open('truth.json', encoding='utf-8')); m=r['model']
print('target',r['target'],'| dupCount',r['dupCount'],'| timing',r['timing'],'| big',(json.load(open('res-big_110k.csv-UTC.json', encoding='utf-8'))['timing'] if __import__('os').path.exists('res-big_110k.csv-UTC.json') else 'not run'))
print('\nLEAKS',m['leaks']); print('FORM',m['form'],'tried',m['tried']); print('testR2',round(m['testR2'],3),'fitR2',round(m['fitR2'],3),'MAE',round(m['mae'],1),'p0',round(m['p0']))
tr=t['effect_per_sd']; tr['Discount']=tr.pop('Discount_Pct')
print('\nEFFECT per +1 SD   app  vs  truth')
for n,e in m['effects']: print(f'  {n:16s} {e:+6d}  {tr.get(n,float("nan")):+7.0f}  sign {"OK" if (np.sign(e)==np.sign(tr[n]) or abs(tr[n])<1) else "WRONG"}')
print('CATEGORY effects:',[(c,l[:5]) for c,l in m['cat']])
an=set(m['anom']); planted=set(t['outlier_rows'])
print(f'\nANOMALIES flagged {len(an)}; planted caught {len(an&planted)}/15; false alarms {len(an-planted)}')
print('extreme-value flags on Revenue:',len(r['flagged']),'caught',len(set(r['flagged'])&planted))
oc=list(t['oct_daily_revenue'].items())[:18]; act=np.array([v for _,v in oc]); fc=np.array([f[1] for f in r['fc']]); lo=np.array([f[2] for f in r['fc']]); hi=np.array([f[3] for f in r['fc']])
print(f"\nFORECAST MAPE {np.mean(abs(fc-act)/act)*100:.1f}% | total {fc.sum():,.0f} vs actual {act.sum():,.0f} ({(fc.sum()/act.sum()-1)*100:+.1f}%) | in band {((act>=lo)&(act<=hi)).sum()}/18 | season {r['season']}")
q=pd.read_csv('Q3_2026_retail_sales.csv').drop_duplicates().groupby('Date')['Revenue'].sum(); print(f"naive MAPE {np.mean(abs(q.tail(28).mean()-act)/act)*100:.1f}%")
for d,a,f in zip([x for x,_ in oc][:7],act[:7],fc[:7]): print('  ',d,pd.Timestamp(d).day_name()[:3],round(a),f)
print('\nRECS'); [print(' -',a,'::',b[:260]) for a,b in zip(r['recs'],r['recText'])]
print('\nTAKEAWAYS'); [print(' *',x[:240]) for x in r['takeaways']]
