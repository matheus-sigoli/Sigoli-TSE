# coordenadas das seções (SAGE 2012–2024) e votos dos governadores
import zipfile,csv,io,re,json,collections,pickle
norm_t=lambda t: re.sub(r'^\d+\s+','',t.strip())
num=lambda u: (re.search(r'\d+',u) or [None])[0] if u else None
co={}  # (ano,reg,tik,uik)->(lat,lon)
for a in [2012,2016,2018,2019,2020,2021,2022,2023,2024]:
    z=zipfile.ZipFile(f'/home/claude/rufonte/csv_{a}.zip'); n=[x for x in z.namelist() if x.endswith('.csv')][0]
    k=0
    for x in csv.DictReader(io.TextIOWrapper(z.open(n),encoding='utf-8-sig')):
        if not x['latitude'] or x['geometry_type_b'] in ('','Missing'): continue
        key=(a,x['NAME1'],norm_t(x['NAME2']),num(x['NAME3']))
        if key not in co: co[key]=(float(x['latitude']),float(x['longitude'])); k+=1
    print(a,k)
pickle.dump(co,open('coords.pkl','wb'))
