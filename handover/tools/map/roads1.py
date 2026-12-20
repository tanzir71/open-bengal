import os as _o; ROOT=_o.path.abspath(_o.path.join(_o.path.dirname(__file__),'../../..'))
import duckdb,json,gzip,numpy as np,heapq,struct,pickle,re
from collections import defaultdict
from stops_in import *
K=8/0.0007827533772802145; KZ=8/0.0007194562909796304
gx=lambda lon:(lon-87.6)*K; gz=lambda lat:(26.6-lat)*KZ
c=duckdb.connect(); c.execute('set threads=1'); c.execute('load spatial')
rows=c.execute("select highway,bridge,coalesce(name_en,name_latin,name,''),geom::BLOB from 'roads.parquet' where highway in ('motorway','trunk','primary','secondary','trunk_link','primary_link','motorway_link','tertiary')").fetchall()
PEN={'motorway':.86,'trunk':.9,'primary':1.,'secondary':1.35,'tertiary':2.2,'trunk_link':1.2,'primary_link':1.3,'motorway_link':1.2}
nid={};pts=[];adj=defaultdict(list)
def node(p):
    k=(round(p[0],7),round(p[1],7))
    if k not in nid: nid[k]=len(pts);pts.append((gx(p[0]),gz(p[1])))
    return nid[k]
def add(h,br,co):
    prev=None
    for p in co:
        n=node(p)
        if prev is not None and n!=prev:
            d=np.hypot(pts[n][0]-pts[prev][0],pts[n][1]-pts[prev][1])
            adj[prev].append((n,d,PEN[h],br));adj[n].append((prev,d,PEN[h],br))
        prev=n
for h,br,nm,w in rows:
    bo='<' if w[0]==1 else '>'
    t,n=struct.unpack(bo+'II',w[1:9])
    if t!=2: continue
    a=np.frombuffer(w,dtype=bo+'f8',offset=9,count=2*n).reshape(-1,2)
    add(h,bool(br),a.tolist())
wb=json.load(gzip.open(ROOT+'/handover/data/source/osm_roads_west_bengal.json.gz'))
for e in wb['elements']:
    h=e['tags'].get('highway')
    if h in PEN: add(h,'bridge' in e['tags'],[(q['lon'],q['lat']) for q in e['geometry']])
P=np.array(pts);print('nodes',len(P))
# join gaps: link dead ends within 25 m real (2.5 game m)
from scipy.spatial import cKDTree
tr=cKDTree(P); n0=0
for i in range(len(P)):
    if len(adj[i])==1:
        for j in tr.query_ball_point(P[i],3.):
            if j!=i and all(j!=q[0] for q in adj[i]):
                d=float(np.hypot(*(P[i]-P[j]))); adj[i].append((j,d+.5,1.5,False));adj[j].append((i,d+.5,1.5,False));n0+=1
print('gaps joined',n0)
main=[i for i in range(len(P)) if any(a[2]<=1.0 for a in adj[i])]; mt=cKDTree(P[main])
S={s[0]:s for s in STOPS}; at={}
for s in STOPS:
    x,z=gx(s[4]),gz(s[5]); d,i=mt.query([x,z]); d2,i2=tr.query([x,z])
    at[s[0]]=main[i] if d<60 or d<d2*3 else i2
    dd=min(d,d2)
    if dd>25: print('  far from road',s[0],round(float(d)),round(float(d2)))
used=defaultdict(float)
def route(a,b):
    D={a:0};Q=[(0,a)];prev={}
    tx,tz=P[b]
    while Q:
        f,u=heapq.heappop(Q)
        if u==b: break
        if f>D[u]+.8*np.hypot(P[u][0]-tx,P[u][1]-tz)*0.3+1e-6 and f>1e18: continue
        for v,d,pen,br in adj[u]:
            w=d*pen*(.45 if (min(u,v),max(u,v)) in used else 1)
            nd=D[u]+w
            if nd<D.get(v,1e18): D[v]=nd;prev[v]=(u,br);heapq.heappush(Q,(nd+.38*float(np.hypot(P[v][0]-tx,P[v][1]-tz)),v))
    if b not in prev: return None
    o=[b];brs=[]
    while o[-1]!=a: u,br=prev[o[-1]];o.append(u);brs.append(br)
    return o[::-1],brs[::-1]
out=[]
for ref,ln,st in ROADS:
    for a,b in zip(st,st[1:]):
        r=route(at[a],at[b])
        if not r: print('NO ROUTE',ref,a,b);continue
        o,br=r
        for u,v in zip(o,o[1:]): used[(min(u,v),max(u,v))]=1
        L=sum(np.hypot(*(P[u]-P[v])) for u,v in zip(o,o[1:])); cr=np.hypot(*(P[at[a]]-P[at[b]]))
        out.append(dict(ref=ref,lanes=ln,a=a,b=b,o=o,p=P[o],br=br,L=L)); print(f'{ref:6} {a:12}-{b:12} {L/100:6.1f} km  x{L/cr:4.2f}')
pickle.dump((out,at,P),open('roads1.pkl','wb'))
