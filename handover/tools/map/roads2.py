import pickle,numpy as np,json
from collections import defaultdict
from stops_in import *
import cv2
out,at,P=pickle.load(open('roads1.pkl','rb'))
R=np.load('raster.npz')['R']
adj=defaultdict(set); info={}
for r in out:
    for u,v,br in zip(r['o'],r['o'][1:],r['br']):
        k=(min(u,v),max(u,v)); adj[u].add(v);adj[v].add(u)
        i=info.setdefault(k,dict(ref=r['ref'],lanes=r['lanes'],br=br)); i['lanes']=max(i['lanes'],r['lanes'])
stopn={v:k for k,v in at.items()}
hub={n for n in adj if len(adj[n])!=2 or n in stopn}
chains=[];seen=set()
for h in hub:
    for v in adj[h]:
        if (h,v) in seen: continue
        c=[h,v];seen.add((h,v))
        while c[-1] not in hub:
            n=[w for w in adj[c[-1]] if w!=c[-2]][0]; c.append(n)
        seen.add((c[-1],c[-2])); chains.append(c)
print('hubs',len(hub),'chains',len(chains))
L=lambda p:float(np.hypot(*np.diff(p,axis=0).T).sum())
for c in sorted(chains,key=lambda c:L(P[c]))[:60]:
    k=(min(c[0],c[1]),max(c[0],c[1])); print(round(L(P[c])),info[k]['ref'],stopn.get(c[0]),stopn.get(c[-1]),end=' | ')
from scipy.ndimage import gaussian_filter1d, map_coordinates
Rf=(R.astype(np.float32)-128)/2
def shore(p): # metres into water; >0 water
    return map_coordinates(Rf,[p[:,1]/8-.5,p[:,0]/8-.5],order=1,mode='nearest')
def resample(p,d=6.):
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; n=max(2,int(round(s[-1]/d))+1); t=np.linspace(0,s[-1],n)
    return np.c_[np.interp(t,s,p[:,0]),np.interp(t,s,p[:,1])]
def smooth(p,sig=3.):
    if len(p)<5: return p
    sig=min(sig,len(p)/6)
    a=2*p[0]-p[1:30][::-1]; b=2*p[-1]-p[-30:-1][::-1]
    q=gaussian_filter1d(np.vstack([a,p,b]),sig,axis=0)[len(a):len(a)+len(p)]
    q[0],q[-1]=p[0],p[-1]
    return q
def runs(m):
    d=np.diff(np.r_[0,m.astype(int),0]); return list(zip(np.where(d==1)[0],np.where(d==-1)[0]))
if __name__=='__main__':
    tot=0;bad=[];wet=0
    for ci,c in enumerate(chains):
        p=smooth(resample(P[c]),4); s=shore(p); tot+=L(p)
        for a,b in runs(s>0):
            ln=(b-a)*6; wd=2*s[a:b].max(); wet+=ln; ch=float(np.hypot(*(p[min(b,len(p)-1)]-p[max(a-1,0)])))
            if ln>1.6*max(wd,20)+40: bad.append((ci,a,b,ln,round(wd),round(ch),info[(min(c[0],c[1]),max(c[0],c[1]))]['ref']))
    print('\ntotal km game',tot/1000,'in water',wet,'bad runs',len(bad),sum(x[3] for x in bad)); print(sorted(bad,key=lambda x:-x[3])[:50])
