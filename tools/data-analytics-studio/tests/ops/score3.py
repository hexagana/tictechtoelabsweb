import json, numpy as np, pandas as pd
r=json.load(open('res-Delivery_Ops_2022-2025.csv-Asia_Singapore.json', encoding='utf-8')); x=json.load(open('res-Delivery_Ops_2022-2025.xlsx-Asia_Singapore.json', encoding='utf-8')); t=json.load(open('truth2.json', encoding='utf-8')); m=r['model']
print('target',r['target'],'goal',r['goal'],'| cats',r['catLevels'],'| timing',r['timing'])
print('CSV == Excel:', [e[1] for e in m['effects']]==[e[1] for e in x['model']['effects']], r['fc']==x['fc'])
# descriptive check vs pandas (clean read of the csv)
df=pd.read_csv('Delivery_Ops_2022-2025.csv',na_values=['N/A']); worst=0
for c,s in r['stats'].items():
    p=df[c].dropna()
    for k,pv in [('n',len(p)),('mean',p.mean()),('median',p.median()),('sd',p.std()),('min',p.min()),('max',p.max())]: worst=max(worst,abs(s[k]-pv)/max(abs(pv),1e-9))
print(f'descriptive worst rel error: {worst:.1e}')
print('LEAKS',m['leaks']); print('FORM',m['form'],m['tried']); print('testR2',round(m['testR2'],3),'MAE',round(m['mae']),'p0',round(m['p0']))
tr=t['effect_per_sd']; print('\nEFFECT per +1 SD     app   truth')
for n,e in m['effects']: print(f'  {n:20s} {e:+7d} {tr.get(n,0):+7d}  {"OK" if (np.sign(e)==np.sign(tr.get(n,0)) or tr.get(n,0)==0) else "WRONG SIGN"}')
print('CATEGORY',m['cat']); print('truth area',t['area'],'fleet',t['fleet'])
an=set(m['anom']); planted=set(t['unit_errors']); print(f'\nANOMALIES {len(an)}; planted {len(an&planted)}/6; false alarms {len(an-planted)}')
fut=list(t['future_monthly'].items()); act=np.array([v for _,v in fut]); fc=np.array([f[1] for f in r['fc'][:6]]); lo=np.array([f[2] for f in r['fc'][:6]]); hi=np.array([f[3] for f in r['fc'][:6]])
print('fc dates',[f[0] for f in r['fc'][:6]])
print(f"FORECAST Jan-Jun 2026 MAPE {np.mean(abs(fc-act)/act)*100:.1f}% | total {fc.sum():,.0f} vs {act.sum():,.0f} ({(fc.sum()/act.sum()-1)*100:+.1f}%) | in band {((act>=lo)&(act<=hi)).sum()}/6")
q=df.groupby('Month',sort=False)['Operating_Cost'].sum(); print(f"naive (last 6 months avg) MAPE {np.mean(abs(q.tail(6).mean()-act)/act)*100:.1f}% | same-month-last-year MAPE {np.mean(abs(q.iloc[-12:-6].values*1.07-act)/act)*100:.1f}%")
print('season',r['season'])
print('\nRECS'); [print(' -',a,'::',b[:300]) for a,b in zip(r['recs'],r['recText'])]
print('\nTAKEAWAYS'); [print(' *',s[:260]) for s in r['takeaways']]
