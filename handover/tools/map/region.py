import os as _o; ROOT=_o.path.abspath(_o.path.join(_o.path.dirname(__file__),'../../..'))
# The regional map in pixels: Tetulia to Teknaf, Kolkata to the Myanmar border. Drawn from the same baked bytes as the world.
import numpy as np,json,gzip,cv2
W=ROOT+'/public/world/'; Z=np.load('raster.npz'); R,G,B=Z['R'],Z['G'],Z['B']
m=json.load(open(W+'manifest.json')); g=np.frombuffer(gzip.open(W+'region.rvr').read(),np.uint8).reshape(-1,m['regionFile']['height'],m['regionFile']['width']); C=g[m['regionFile']['planes'].index('country')]
print(m['countries'],np.unique(C))
hx=lambda h:np.array([int(h[i:i+2],16) for i in(5,3,1)],np.float32)
LAND={1:'#B9C08A',2:'#A3B47A',3:'#7FA077',4:'#6E9672',5:'#B4BE93',6:'#E2D8B8',7:'#B9C49A',8:'#CDBFA0',9:'#E8DFC2',10:'#BCC694'}
def draw(cell,name,road=1):   # cell = 8 m cells per map pixel
    h,w=R.shape[0]//cell,R.shape[1]//cell; cut=lambda a:a[:h*cell,:w*cell].reshape(h,cell,w,cell)
    wet=cut((R>128).astype(np.float32)).mean((1,3)); b=cut(B)[:,cell//2,:,cell//2]; c=cv2.resize(C,(w,h),interpolation=cv2.INTER_NEAREST); im=np.zeros((h,w,3),np.float32)
    for k,v in LAND.items(): im[b==k]=hx(v)
    home=c==list(m['countries'].values()).index('Bangladesh')+1 if False else None
    bd=[int(k) for k,v in m['countries'].items() if 'angla' in str(v) or v=='BD'][0]; out=(c!=bd)&(c!=0); im[out]=im[out]*.62+hx('#5E7A72')*.38
    sea=wet>(.34 if cell<20 else .30); im[sea]=hx('#1E7A78'); deep=cv2.erode(sea.astype(np.uint8),np.ones((5,5)))>0; im[deep]=hx('#17686A')
    edge=sea&(cv2.erode(sea.astype(np.uint8),np.ones((3,3)))==0); im[edge]=hx('#3F9690')
    # border: dotted
    e=((c!=np.roll(c,1,0))|(c!=np.roll(c,1,1)))&~sea&(c!=0); yy,xx=np.nonzero(e); k=(xx+yy)%3!=0; im[yy[k],xx[k]]=hx('#4F6966')
    im=im.astype(np.uint8)
    if road:
        net=json.load(open(W+'roads.json'))
        for col,wd in(('#4A3B2A',3),('#F1EDDD',1)):
            for r in net['roads']:
                p=(np.array(r['p']).reshape(-1,2)/(8*cell)).round().astype(np.int32).reshape(-1,1,2)
                cv2.polylines(im,[p],False,tuple(int(v) for v in hx('#F0B32E' if wd==1 and r['lanes']>1 else col)),wd,cv2.LINE_4)
    cv2.imwrite(ROOT+'/reference/ui/img/'+name,im); print(name,im.shape)
import os; os.makedirs(ROOT+'/reference/ui/img',exist_ok=True)
draw(26,'region.png'); draw(8,'region_64.png'); draw(4,'region_32.png')
