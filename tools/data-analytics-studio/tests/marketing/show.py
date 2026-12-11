import json,sys
r=json.load(open(sys.argv[1], encoding='utf-8'))
for k in ['n','target','goal','map','calc','clean','dateName','agg','season']: print(k,':',r[k])
m=r['model']
if isinstance(m,str): print(m)
else:
  print(json.dumps({k:m[k] for k in m if k not in('anomalies',)},ensure_ascii=False)[:2500]); print('anom',m['anomalies'][:10])
print('FC',r['fc'][:3],'...')
print('\n'.join('* '+t for t in r['takeaways'])); print(); print('\n'.join('# '+t for t in r['recs']))
