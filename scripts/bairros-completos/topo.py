"""TopoJSON → shapely (id, properties, geometria), para os scripts de bairros completos (ADR 0153)."""
import json,sys
from shapely.geometry import shape
from shapely.ops import unary_union
def topo2geo(t):
    tr=t.get('transform'); sx,sy=tr['scale'] if tr else (1,1); tx,ty=tr['translate'] if tr else (0,0)
    arcs=[]
    for a in t['arcs']:
        x=y=0; pts=[]
        for q in a:
            if tr: x+=q[0];y+=q[1]
            else: x,y=q[0],q[1]
            pts.append((x*sx+tx,y*sy+ty))
        arcs.append(pts)
    def ring(ix):
        out=[]
        for i in ix:
            p=arcs[i] if i>=0 else arcs[~i][::-1]
            out+= p if not out else p[1:]
        return out
    obj=list(t['objects'].values())[0]; fs=[]
    for g in obj['geometries']:
        ok=lambda rs:[x for x in rs if len(x)>=4]
        if g['type']=='Polygon': geo={'type':'Polygon','coordinates':ok([ring(r) for r in g['arcs']])}
        elif g['type']=='MultiPolygon': geo={'type':'MultiPolygon','coordinates':[q for q in (ok([ring(r) for r in p]) for p in g['arcs']) if q]}
        else: continue
        if not geo['coordinates']: continue
        fs.append((g.get('id'),g.get('properties',{}),shape(geo).buffer(0)))
    return fs
