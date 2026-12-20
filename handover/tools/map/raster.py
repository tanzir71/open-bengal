import os as _o; ROOT=_o.path.abspath(_o.path.join(_o.path.dirname(__file__),'../../..'))
import gzip,json,numpy as np,os
W=ROOT+'/public/world'
m=json.load(open(W+'/manifest.json')); cm=m['chunkMap']; cx,cz=m['chunksX'],m['chunksZ']
R=np.full((cz*256,cx*256),128+127,np.uint8); G=np.zeros_like(R); B=np.full_like(R,8)
for z in range(cz):
    for x in range(cx):
        f=f'{W}/chunks/{x}_{z}.rvc'
        if cm[z][x]=='s': continue
        if not os.path.exists(f): print('missing',x,z,cm[z][x]); continue
        a=np.frombuffer(gzip.open(f).read(),np.uint8).reshape(3,258,258)[:,1:257,1:257]
        s=(slice(z*256,z*256+256),slice(x*256,x*256+256)); R[s],G[s],B[s]=a
np.savez('raster.npz',R=R,G=G,B=B); print(R.shape,(R>128).mean(), np.bincount(B[R<=128]))
g=gzip.open(W+'/region.rvr').read(); p=m['regionFile']; print(p['planes'],p['width'],p['height'])
