import numpy as np, pandas as pd, json
rng=np.random.default_rng(11)
DEPOTS={f'D{i:02d}':('Urban' if i<=5 else 'Suburban' if i<=10 else 'Rural') for i in range(1,16)}
FLEET={d:['Diesel','Hybrid','EV'][i%3] for i,d in enumerate(DEPOTS)}
AREA={'Urban':4000,'Suburban':1500,'Rural':0}; FL={'Diesel':0,'Hybrid':-1500,'EV':-3500}
SEAS={11:4000,12:9000}            # peak-season surcharge (month effect on cost)
RAIN={11:260,12:300,1:240,2:110,3:150,4:160,5:170,6:140,7:150,8:160,9:170,10:190}  # monsoon: NO effect on cost
COEF=dict(Deliveries=3.1,Km_Driven=0.45,Drivers=2600,Fuel_Price_per_L=6000,Overtime_Hours=38,Avg_Package_Kg=120)
def gen(start,months,m0):
    rows=[]
    for k in range(months):
        d=pd.Timestamp(start)+pd.DateOffset(months=k); mi=m0+k
        fuel=round(1.55+0.012*mi+rng.normal(0,0.04),3)
        for dep,area in DEPOTS.items():
            size={'Urban':1.4,'Suburban':1.0,'Rural':0.6}[area]
            deliv=int(size*rng.uniform(2500,4200)*(1.35 if d.month in (11,12) else 1)*(1+0.006*mi))
            km=int(deliv*{'Urban':2.2,'Suburban':4.0,'Rural':7.5}[area]*rng.uniform(.85,1.15))
            drivers=max(3,int(round(deliv/420+rng.normal(0,1.5))))
            ot=round(max(0,rng.normal(120,45)+ (60 if d.month in (11,12) else 0)),1)
            kg=round(rng.uniform(1.5,6.5),2)
            rain=round(max(0,RAIN[d.month]*rng.uniform(.6,1.4)),1)
            cost=(8000+COEF['Deliveries']*deliv+COEF['Km_Driven']*km+COEF['Drivers']*drivers+COEF['Fuel_Price_per_L']*fuel
                  +COEF['Overtime_Hours']*ot+COEF['Avg_Package_Kg']*kg+AREA[area]+FL[FLEET[dep]]+SEAS.get(d.month,0)+rng.normal(0,2500))
            complaints=int(max(0,rng.normal(8+0.08*ot,3)))   # caused by overtime, NOT a cost driver
            rows.append(dict(Month=d,Depot=dep,Area_Type=area,Fleet_Type=FLEET[dep],Deliveries=deliv,Km_Driven=km,Drivers=drivers,
                Fuel_Price_per_L=fuel,Overtime_Hours=ot,Avg_Package_Kg=kg,Rainfall_mm=rain,Customer_Complaints=complaints,
                Operating_Cost=round(cost,2),Cost_Per_Delivery=round(cost/deliv,2)))
    return pd.DataFrame(rows)
df=gen('2022-01-01',48,0); fut=gen('2026-01-01',6,48)
t={}
# planted problems: 6 costs typed in thousands, N/A text, inconsistent capitals
bad=rng.choice(len(df),6,replace=False); t['unit_errors']=sorted(map(int,bad))
out=df.copy().astype(object)
for i in bad: out.loc[i,'Operating_Cost']=round(df.loc[i,'Operating_Cost']/1000,2)
for col in ['Overtime_Hours','Avg_Package_Kg']:
    for i in rng.choice(len(df),15,replace=False): out.loc[i,col]='N/A'
caps=rng.choice(len(df),20,replace=False); t['case_rows']=sorted(map(int,caps))
for i in caps: out.loc[i,'Area_Type']=str(out.loc[i,'Area_Type']).lower()+' '
sd=df[list(COEF)].std(); t['effect_per_sd']={k:round(COEF[k]*sd[k]) for k in COEF}|{'Rainfall_mm':0,'Customer_Complaints':0}
t['area']=AREA; t['fleet']=FL; t['season']=SEAS
t['future_monthly']=fut.groupby('Month')['Operating_Cost'].sum().round(0).astype(int).to_dict()
t['future_monthly']={str(k.date()):v for k,v in t['future_monthly'].items()}
csv=out.copy(); csv['Month']=df['Month'].dt.strftime('%d/%m/%Y')     # Singapore-style day-first dates
csv.to_csv('Delivery_Ops_2022-2025.csv',index=False)
xl=out.copy(); xl['Month']=df['Month']; xl.to_excel('Delivery_Ops_2022-2025.xlsx',index=False,sheet_name='Ops')
json.dump(t,open('truth2.json','w'),indent=1,default=str)
print(len(out),'rows'); print(json.dumps({k:t[k] for k in ['effect_per_sd','future_monthly']},indent=1))
