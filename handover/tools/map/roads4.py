import os as _o; ROOT=_o.path.abspath(_o.path.join(_o.path.dirname(__file__),'../../..'))
# Writes public/world/roads.json and stops.json from roads3.pkl
import pickle,numpy as np,json
from stops_in import *
from roads2 import L,shore
roads,stopn=pickle.load(open('roads3.pkl','rb')); out_,at,P=pickle.load(open('roads1.pkl','rb'))
Z=np.load('raster.npz'); G=Z['G']; B=Z['B']; R=Z['R']
# a short spur that only exists because a stop sits beside the road: fold it in
ids=sorted({r['a'] for r in roads}|{r['b'] for r in roads}); moved={}
for r in roads:
    if L(r['p'])<60 and ((r['a'] in stopn)!=(r['b'] in stopn)):
        s,o=(r['a'],r['b']) if r['a'] in stopn else (r['b'],r['a'])
        if sum(1 for q in roads if s in(q['a'],q['b']))==1 and o not in stopn: moved[s]=o; r['drop']=1
roads=[r for r in roads if not r.get('drop')]
for s,o in moved.items(): stopn[o]=stopn.pop(s)
# join chains through nodes that are now plain
def merge(roads):
    while True:
        deg={}
        for i,r in enumerate(roads): deg.setdefault(r['a'],[]).append(i);deg.setdefault(r['b'],[]).append(i)
        for n,l in deg.items():
            if len(l)==2 and l[0]!=l[1] and n not in stopn and roads[l[0]]['lanes']==roads[l[1]]['lanes'] and roads[l[0]]['ref']==roads[l[1]]['ref']:
                a,b=roads[l[0]],roads[l[1]]; pa=a['p'] if a['b']==n else a['p'][::-1]; pb=b['p'] if b['a']==n else b['p'][::-1]
                m=dict(ref=a['ref'],lanes=a['lanes'],a=a['a'] if a['b']==n else a['b'],b=b['b'] if b['a']==n else b['a'],p=np.vstack([pa,pb[1:]]))
                roads=[r for i,r in enumerate(roads) if i not in l]+[m]; break
        else: return roads
roads=merge(roads)
nodes=sorted({r['a'] for r in roads}|{r['b'] for r in roads}); ni={n:i for i,n in enumerate(nodes)}
def simp(p,eps=.5):
    import cv2; q=cv2.approxPolyDP(p.astype(np.float32).reshape(-1,1,2),eps,False).reshape(-1,2); return q
npos={}
for r in roads: npos[r['a']]=r['p'][0]; npos[r['b']]=r['p'][-1]
RO=[]
for r in roads:
    p=r['p']; s=shore(p); d=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]
    wet=[]; m=s>-2; e=np.diff(np.r_[0,m.astype(int),0])
    for a,b in zip(np.where(e==1)[0],np.where(e==-1)[0]): 
        w=[max(0,d[a]-10),min(d[-1],d[b-1]+10)]
        if wet and w[0]-wet[-1][1]<40: wet[-1][1]=w[1]
        else: wet.append(w)
    q=simp(p); RO.append(dict(a=ni[r['a']],b=ni[r['b']],ref=r['ref'],lanes=r['lanes'],m=round(float(d[-1])),bridges=[[round(float(x)) for x in w] for w in wet],p=[round(float(v),1) for v in q.ravel()]))
ST=[]
inv={v:k for k,v in stopn.items()}
for s in STOPS:
    n=inv[s[0]]; x,z=npos[n]; ST.append(dict(id=s[0],en=s[1].replace('’',"'"),bn=s[2],kind=s[3],node=ni[n],x=round(float(x),1),z=round(float(z),1),country='IN' if s[0] in('petrapole','bongaon','barasat','kolkata') else 'BD'))
# distances along the road, stop to stop, with no stop between
import heapq
adj={}
for i,r in enumerate(RO): adj.setdefault(r['a'],[]).append((r['b'],r['m'],i));adj.setdefault(r['b'],[]).append((r['a'],r['m'],i))
sn={s['node']:s['id'] for s in ST}
for s in ST:
    D={s['node']:0};Q=[(0,s['node'])];links=[]
    while Q:
        f,u=heapq.heappop(Q)
        if f>D[u]: continue
        if u in sn and u!=s['node']: links.append([sn[u],f]); continue
        for v,w,i in adj[u]:
            if f+w<D.get(v,1e9): D[v]=f+w;heapq.heappush(Q,(f+w,v))
    s['links']=links
W=ROOT+'/public/world/'
json.dump(dict(source='Road lines from OpenStreetMap contributors, ODbL, simplified and moved off widened rivers',unit='game metres, 1 = 10 real metres',nodes=[[round(float(v),1) for v in npos[n]] for n in nodes],roads=RO),open(W+'roads.json','w'),separators=(',',':'))
json.dump(ST,open(W+'stops.json','w'),ensure_ascii=False,separators=(',',':'))
import os; print(len(nodes),'nodes',len(RO),'roads',round(sum(r['m'] for r in RO)/1000,1),'km; bridges',sum(len(r['bridges']) for r in RO),'longest',max(w[1]-w[0] for r in RO for w in r['bridges']),'| stops',len(ST),'|',os.path.getsize(W+'roads.json')//1024,'KB')
print('no links:',[s['id'] for s in ST if not s['links']])
seen={ST[0]['id']};q=[ST[0]['id']];by={s['id']:s for s in ST}
while q:
    for k,_ in by[q.pop()]['links']:
        if k not in seen: seen.add(k);q.append(k)
print('reachable from Gabtoli',len(seen),'missing',set(by)-seen)
