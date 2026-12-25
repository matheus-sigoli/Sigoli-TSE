import pandas as pd, geopandas as gpd, pickle, collections, json, re
from shapely.geometry import Point
from shapely.affinity import translate
from shapely.ops import unary_union
def shift(g):
    # leva o leste da Tchukotka (long. < 0) para além de 180°
    from shapely.geometry import MultiPolygon, Polygon
    ps = list(g.geoms) if g.geom_type=='MultiPolygon' else [g]
    out=[translate(p,360,0) if p.bounds[2] < 0 else p for p in ps]
    return MultiPolygon(out) if len(out)>1 else out[0]
a1=gpd.read_file('/home/claude/rufonte/geoBoundaries-RUS-ADM1.geojson'); a2=gpd.read_file('/home/claude/rufonte/adm2.geojson')
a1['geometry']=a1.geometry.apply(shift); a2['geometry']=a2.geometry.apply(shift)
a1['n1']=a1.shapeISO.str.replace('RU-','',regex=False)
# n1 de cada distrito: onde cai o ponto representativo
rp=a2.copy(); rp['geometry']=a2.geometry.representative_point()
j=gpd.sjoin(rp,a1[['n1','geometry']],how='left',predicate='within')
a2['n1']=j['n1'].values
print('sem n1',a2.n1.isna().sum())
a2=a2[a2.n1.notna()].copy()
# Moscou e São Petersburgo não têm distritos na malha: a cidade inteira vira uma unidade
for _,r in a1[~a1.n1.isin(a2.n1)].iterrows():
    a2=pd.concat([a2,gpd.GeoDataFrame([{'shapeName':r.shapeName,'n1':r.n1,'geometry':r.geometry}],crs=a2.crs)],ignore_index=True)
    print('cidade inteira',r.n1)
a2=a2.sort_values(['n1','shapeName']).reset_index(drop=True)
a2['id']=a2.groupby('n1').cumcount().map(lambda k:f'{k+1:03d}'); a2['id']=a2.n1+a2.id
co=pickle.load(open('coords.pkl','rb'))
pts=sorted(set(v for v in co.values()))
def sh(lat,lon): return lon+360 if lon<-90 else lon
g=gpd.GeoDataFrame({'k':range(len(pts))},geometry=[Point(sh(la,lo),la) for la,lo in pts],crs=a2.crs)
jj=gpd.sjoin(g,a2[['id','n1','geometry']],how='left',predicate='within')
jj=jj[~jj.index.duplicated()]
p2=dict(zip(pts, zip(jj['id'].values, jj['n1'].values)))
print('pontos',len(pts),'fora',sum(1 for v in p2.values() if not isinstance(v[0],str)))
pickle.dump(p2,open('ponto_distrito.pkl','wb'))
a1.to_parquet('a1.parquet'); a2.to_parquet('a2.parquet')
