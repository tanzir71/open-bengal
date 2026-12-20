from roads2 import *
from skimage.graph import route_through_array
from scipy.ndimage import distance_transform_edt
def fix(p):
    """Walk round water where the real road runs beside it. Rivers are wider in the game than in life."""
    for _ in range(3):
        s=shore(p); m=s>-6
        # join wet runs closer than 60 m
        rr=[]
        for a,b in runs(m):
            if rr and a-rr[-1][1]<10: rr[-1][1]=b
            else: rr.append([a,b])
        todo=[(a,b) for a,b in rr if (b-a)*6>1.6*max(2*min(s[a:b].max(),400),20)+40 or (s[a:b].max()>=60 and (b-a)*6>300)]
        if not todo: break
        a,b=None,None; q=[];last=0;changed=False
        for a,b in todo:
            a0=max(last,a-45);b0=min(len(p)-1,b+45)
            if b0-a0<8: continue
            seg=p[a0:b0+1]; c0=(seg.min(0)/8).astype(int)-40; c1=(seg.max(0)/8).astype(int)+41
            c0=np.maximum(c0,0)
            win=R[c0[1]:c1[1],c0[0]:c1[0]].astype(np.float32); d=(win-128)/2
            line=np.ones(win.shape,np.uint8); cv2.polylines(line,[(seg/8-c0).round().astype(np.int32).reshape(-1,1,2)],False,0,1)
            off=distance_transform_edt(line)*8
            cost=1+off/55+np.where(d>0,6.,0)+np.where((d<=0)&(d>-12),1.2,0)
            st=tuple(np.clip((seg[0]/8-c0).astype(int)[::-1],0,np.array(win.shape)-1)); en=tuple(np.clip((seg[-1]/8-c0).astype(int)[::-1],0,np.array(win.shape)-1))
            path,_c=route_through_array(cost,st,en,fully_connected=True,geometric=True)
            n=(np.array(path)[:,::-1]+c0+.5)*8; n[0],n[-1]=seg[0],seg[-1]
            q.append(p[last:a0]); q.append(smooth(resample(n),5)); last=b0+1; changed=True
        q.append(p[last:]); p=smooth(resample(np.vstack([x for x in q if len(x)])),3)
        if not changed: break
    return p
roads=[];w0=w1=0
for c in chains:
    k=(min(c[0],c[1]),max(c[0],c[1])); p=smooth(resample(P[c]),4); w0+=(shore(p)>0).sum()*6; n=len(p)
    p=fix(p); p=smooth(p,2); w1+=(shore(p)>0).sum()*6
    s=shore(p); wet=[[int(a),int(b)] for a,b in runs(s>-2)]
    roads.append(dict(ref=info[k]['ref'],lanes=info[k]['lanes'],a=c[0],b=c[-1],p=p,wet=wet))
print('water metres',w0,'->',w1,'total',sum(L(r['p']) for r in roads)/1000)
lw=sorted([(round((b-a)*6),r['ref'],stopn.get(r['a']),stopn.get(r['b']),[int(v) for v in r['p'][a]]) for r in roads for a,b in r['wet']],key=lambda x:-x[0]); print(len(lw)); print(lw[:34])
pickle.dump((roads,stopn),open('roads3.pkl','wb'))
# picture
G=np.load('raster.npz')['B']; im=np.where(R[...,None]>128,np.uint8([150,120,40]),np.uint8([70,110,90])).astype(np.uint8)[::4,::4].copy()
for r in roads:
    cv2.polylines(im,[(r['p']/32*4).astype(np.int32).reshape(-1,1,2)],False,(60,200,255) if r['lanes']>1 else (230,235,240),2,cv2.LINE_AA,2)
for s in STOPS:
    q=P[at[s[0]]]/32; cv2.circle(im,(int(q[0]),int(q[1])),6,(40,60,240),-1); cv2.putText(im,s[1].replace('’',"'"),(int(q[0])+8,int(q[1])+4),0,.45,(255,255,255),1,cv2.LINE_AA)
cv2.imwrite('roads.png',im)
