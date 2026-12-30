# 스캔 소재의 사진을 webp로 줄인다. 잎은 알파를 넣고, 테두리 밖으로 잎 색을 번지게 해서 검은 테가 생기지 않게 한다
import sys,cv2,numpy as np
from PIL import Image
S=sys.argv[1]; O='nature/'
def rd(p,n,g=0): return cv2.resize(cv2.imread(p,0 if g else 1),(n,n),interpolation=cv2.INTER_AREA)
def bleed(c,m):
    c=c.astype(np.float32); w=(m>200).astype(np.float32); acc=c*w[...,None]; out=acc.copy(); W=w.copy()
    for k in (2,4,8,16,32,64):
        b=cv2.blur(acc,(k*2+1,)*2); bw=cv2.blur(w,(k*2+1,)*2); f=(W<=0)&(bw>1e-3); out[f]=b[f]/bw[f][:,None]; W[f]=1
    k=W<=0; out[k]=(c*w[...,None]).sum((0,1))/w.sum(); return np.clip(out,0,255).astype(np.uint8)
def sv(n,c,m=None,q=80): Image.fromarray(cv2.cvtColor(c,cv2.COLOR_BGR2RGB) if m is None else np.dstack([cv2.cvtColor(c,cv2.COLOR_BGR2RGB),m])).save(O+n+'.webp',quality=q,method=6,alpha_quality=70,exact=True)
def grade(c,sat=1,val=1,hue=0):
    h=cv2.cvtColor(c,cv2.COLOR_BGR2HSV).astype(np.float32); h[...,0]=(h[...,0]+hue)%180; h[...,1]*=sat; h[...,2]*=val; return cv2.cvtColor(np.clip(h,0,255).astype(np.uint8),cv2.COLOR_HSV2BGR)
for a,n,nn in [('fern_02',1024,512),('calathea_orbifolia_01',768,512),('weed_plant_02',768,512),('nettle_plant',768,512),('periwinkle_plant',768,0),('grass_medium_02',512,0),('shrub_sorrel_01',512,0),('moss_01',512,0)]:
    c=rd(f'{S}/{a}/textures/{a}_diff_1k.jpg',n); m=rd(f'{S}/{a}/alpha.png',n,1); sv(a,bleed(c,m),m)
    if nn: sv(a+'_n',rd(f'{S}/{a}/textures/{a}_nor_gl_1k.jpg',nn),q=82)
for a in ['rock_moss_set_02','bark_debris_01','dry_branches_medium_01']: sv(a,rd(f'{S}/{a}/textures/{a}_diff_1k.jpg',1024),q=78); sv(a+'_n',rd(f'{S}/{a}/textures/{a}_nor_gl_1k.jpg',1024),q=80)
# 땅: 이끼와 낙엽 두 겹. 높이는 색의 알파에 넣어 두 겹이 자연스럽게 섞이게 한다
for a,o,s,v in [('forest_leaves_02','moss_g',.72,.86),('forest_leaves_03','leaf_g',.92,1.15)]:
    d=rd(f'{S}/{a}/Displacement.jpg',1024,1); d=cv2.normalize(d,None,0,255,cv2.NORM_MINMAX); sv(o,grade(rd(f'{S}/{a}/Diffuse.jpg',1536),s,v,6 if 'moss' in o else 0),cv2.resize(d,(1536,1536)),q=76); sv(o+'_n',rd(f'{S}/{a}/nor_gl.jpg',1024),q=78)
# 떨어진 잎 한 판(2x2): 스캔한 잎에서 오려 마른 색을 입힌다
A=np.zeros((512,512,3),np.uint8); M=np.zeros((512,512),np.uint8)
def comp(a,x,y):
    c=cv2.imread(f'{S}/{a}/textures/{a}_diff_1k.jpg'); m=(cv2.resize(cv2.imread(f'{S}/{a}/alpha.png',0),(1024,1024))>128).astype(np.uint8); n,l,st,_=cv2.connectedComponentsWithStats(m); i=l[int(y*1024),int(x*1024)]; assert i>0,(a,x,y); X,Y,w,h=st[i][:4]; return c[Y:Y+h,X:X+w],((l[Y:Y+h,X:X+w]==i)*255).astype(np.uint8)
for i,(a,x,y,g) in enumerate([('periwinkle_plant',.22,.555,(1.0,.62,-6)),('periwinkle_plant',.47,.88,(.75,.62,-24)),('weed_plant_02',.13,.33,(.95,.62,-4)),('weed_plant_02',.45,.13,(.8,.62,-26))]):
    c,m=comp(a,x,y); c=bleed(grade(c,*g),m)
    if c.shape[1]>c.shape[0]: c=cv2.rotate(c,0); m=cv2.rotate(m,0)
    k=min(244/c.shape[0],244/c.shape[1]); w,h=int(c.shape[1]*k),int(c.shape[0]*k); X=i%2*256+(256-w)//2; Y=i//2*256+(256-h)//2; A[Y:Y+h,X:X+w]=cv2.resize(c,(w,h),interpolation=cv2.INTER_AREA); M[Y:Y+h,X:X+w]=cv2.resize(m,(w,h),interpolation=cv2.INTER_AREA)
sv('litter',bleed(A,M),M); cv2.imwrite('/tmp/lit.png',np.dstack([A,M]))
# 숲 배경: 접사 렌즈처럼 살짝 흐린 사진 + 빛을 만드는 작은 HDR(반정밀도 128x64)
t=cv2.resize(cv2.imread(f'{S}/mossy_forest/tm.jpg'),(2048,1024),interpolation=cv2.INTER_AREA); p=cv2.copyMakeBorder(t,0,0,64,64,cv2.BORDER_WRAP); sv('forest',cv2.GaussianBlur(p,(0,0),2.2)[:,64:-64],q=72)
h=cv2.cvtColor(cv2.resize(cv2.imread(f'{S}/mossy_forest/1k.hdr',-1),(128,64),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2RGB); print('hdr',h.min(),h.max(),h.mean((0,1))); y,x=np.unravel_index(h.sum(2).argmax(),(64,128)); print('sun uv',x/128,y/64)
np.dstack([h,np.ones((64,128),np.float32)]).astype(np.float16)[::-1].copy().tofile(O+'forest.f16')
