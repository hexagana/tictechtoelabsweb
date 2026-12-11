import numpy as np, pandas as pd, json
rng = np.random.default_rng(7)
STORES = {'S01':'North','S02':'North','S03':'North','S04':'South','S05':'South','S06':'East','S07':'East','S08':'West','S09':'West','S10':'West'}
REG = {'North':1.20,'South':0.95,'East':1.05,'West':0.80}
CAT = {'Electronics':(120,6),'Home':(45,14),'Apparel':(35,20),'Grocery':(8,90),'Beauty':(25,25),'Sports':(60,10)}
CH = {'Online':1.15,'In-Store':1.0}
def expected_units(r, d):
    base = CAT[r['Category']][1]
    return (base*REG[r['Region']]*CH[r['Channel']]*(1.12 if r['Promo']=='Yes' else 1.0)
            *np.exp(0.0009*r['Marketing_Spend'])*(1+0.025*r['Discount_Pct'])
            *(r['Foot_Traffic']/1000)**0.5*(1+0.03*(r['Staff_On_Shift']-9))
            *(r['Unit_Price']/CAT[r['Category']][0])**-1.5
            *(1+0.004*r['day'])*(1.2 if r['weekend'] else 1.0))
def gen(start, days, day0):
    rows=[]
    for k in range(days):
        d = pd.Timestamp(start)+pd.Timedelta(days=k); day=day0+k; wk=d.dayofweek>=5
        temp = 31 - 8*(day/92) + rng.normal(0,2)       # seasonal, NO causal effect (red herring)
        for s,reg in STORES.items():
            traffic = rng.uniform(400,1800)*(1.3 if wk else 1)
            staff = int(rng.integers(4,15))
            for c,(lp,_) in CAT.items():
                for ch in CH:
                    r = dict(Date=d.strftime('%Y-%m-%d'),Store=s,Region=reg,Category=c,Channel=ch,
                        Marketing_Spend=round(float(rng.uniform(50,800)),2),Discount_Pct=int(rng.integers(0,31)),
                        Unit_Price=round(lp*rng.uniform(0.9,1.1),2),Foot_Traffic=int(traffic),Staff_On_Shift=staff,
                        Temperature_C=round(temp,1),Promo='Yes' if rng.random()<0.3 else 'No',day=day,weekend=wk)
                    eu = expected_units(r,d)
                    units = max(0,int(round(eu*rng.lognormal(0,0.15))))
                    r['Units_Sold']=units
                    r['Revenue']=round(units*r['Unit_Price']*(1-r['Discount_Pct']/100),2)
                    r['Exp_Revenue']=eu*r['Unit_Price']*(1-r['Discount_Pct']/100)
                    r['Customer_Rating']=round(float(np.clip(3.2+0.12*(staff-4)+rng.normal(0,0.3),1,5)),1)  # driven by staff only
                    rows.append(r)
    return pd.DataFrame(rows)
q = gen('2026-07-01',92,0)
octo = gen('2026-10-01',28,92)
truth = {}
# ---- planted problems ----
out_idx = rng.choice(len(q),15,replace=False); q.loc[out_idx,'Revenue'] *= 10
truth['outlier_rows']=sorted(int(i) for i in out_idx)
for col in ['Marketing_Spend','Customer_Rating']:
    m = rng.choice(len(q), int(0.02*len(q)), replace=False); q.loc[m,col]=np.nan
dups = q.sample(25, random_state=1)
q = pd.concat([q,dups]).reset_index(drop=True)
# ---- causal ground truth: effect of +1 SD of each driver on expected revenue (others held fixed) ----
base = q.drop_duplicates().copy(); base['Marketing_Spend']=base['Marketing_Spend'].fillna(base['Marketing_Spend'].mean())
def exp_rev(df): return np.array([expected_units(r,None)*r['Unit_Price']*(1-r['Discount_Pct']/100) for r in df.to_dict('records')])
b0 = exp_rev(base).mean(); eff={}
for col in ['Marketing_Spend','Discount_Pct','Unit_Price','Foot_Traffic','Staff_On_Shift','Temperature_C','Customer_Rating']:
    sd = q[col].std(); t = base.copy()
    if col in ('Temperature_C','Customer_Rating'): eff[col]=0.0; continue
    t[col]=t[col]+sd; eff[col]=float(exp_rev(t).mean()-b0)
truth['effect_per_sd']=eff
truth['noise_ceiling_r2_row']=float(1-np.var(q['Revenue'].drop(q.index[q['Revenue']>q['Exp_Revenue']*5])-q['Exp_Revenue'].drop(q.index[q['Revenue']>q['Exp_Revenue']*5]))/np.var(q['Revenue']))
truth['region_mean_rev']=q.drop_duplicates().groupby('Region')['Revenue'].mean().round(1).to_dict()
truth['oct_daily_revenue']=octo.groupby('Date')['Revenue'].sum().round(2).to_dict()
truth['q_daily_revenue_last7']=q.drop_duplicates().groupby('Date')['Revenue'].sum().tail(7).round(0).to_dict()
out = q.drop(columns=['day','weekend','Exp_Revenue'])
# messy formats like real exports
csv = out.copy()
csv['Unit_Price']=csv['Unit_Price'].map(lambda v:f"${v:,.2f}")
csv['Discount_Pct']=csv['Discount_Pct'].map(lambda v:f"{v}%")
csv.rename(columns={'Discount_Pct':'Discount'},inplace=True)
csv.to_csv('Q3_2026_retail_sales.csv',index=False)
out.to_excel('Q3_2026_retail_sales.xlsx',index=False,sheet_name='Q3 Sales')
big = pd.concat([out]*10).reset_index(drop=True); big.to_csv('big_110k.csv',index=False)
json.dump(truth,open('truth.json','w'),indent=1,default=str)
print(len(out),'rows;', len(big),'big rows'); print(json.dumps({k:truth[k] for k in ['effect_per_sd','noise_ceiling_r2_row','region_mean_rev']},indent=1))
