# 손 모델(@webxr-input-profiles/assets generic-hand, MIT)을 손바닥 편 자세로 만들고 피부를 굽는다
# python3 hand_bake.py <right.glb> <out>
import sys,json,numpy as np
from rd import load
from scipy.spatial.transform import Rotation as R
from PIL import Image
from scipy import ndimage as ND
src,out=sys.argv[1],sys.argv[2]
J,acc,_=load(src); a=J['meshes'][0]['primitives'][0]; A=a['attributes']
P0=acc(A['POSITION']).astype(float); UV=acc(A['TEXCOORD_0']).astype(float); JI=acc(A['JOINTS_0']).astype(int); JW=acc(A['WEIGHTS_0']).astype(float); F0=acc(a['indices']).reshape(-1,3).astype(int)
M=np.array([[0,0,-1],[-1,0,0],[0,1,0]])*100. # 위=손바닥, -z=손끝, +x=엄지, 단위 cm
P=P0@M.T; T=np.array([J['nodes'][i]['translation'] for i in range(25)])@M.T
# ---- 자세: 손가락 체인을 차례로 돌린다
D=[(np.eye(3),np.zeros(3)) for _ in range(25)]
def app(k,ang,ax,piv):
    r=R.from_rotvec(np.array(ax,float)*np.radians(ang)).as_matrix()
    def f(j): q,t=D[j]; D[j]=(r@q,r@(t-piv)+piv)
    for j in k: f(j)
cur=lambda j:D[j][0]@T[j]+D[j][1]
CH={'i':[6,7,8,9],'m':[11,12,13,14],'r':[16,17,18,19],'p':[21,22,23,24],'t':[2,3,4]}
SP={'i':-3.2,'m':0.2,'r':5.2,'p':13}; CU={'i':(-1,1,0),'m':(0,2,0),'r':(1,1,0),'p':(1,0,-1)}
for f in 'imrp':
    ch=CH[f]; app(ch,-SP[f],(0,1,0),cur(ch[0]))
    for n in range(3):
        d=cur(ch[n+1])-cur(ch[n]); ax=np.cross(d,(0,1,0)); ax/=np.linalg.norm(ax); app(ch[n:],CU[f][n],ax,cur(ch[n]))
app([1,2,3,4],9,(0,1,0),cur(1)); app([1,2,3,4],-16,(0,0,1),cur(1)) # 엄지는 옆으로 눕힌다
V=sum(JW[:,k,None]*np.stack([D[j][0]@p+D[j][1] for j,p in zip(JI[:,k],P)]) for k in range(4))/JW.sum(1)[:,None]
JP=np.array([cur(j) for j in range(25)])
# ---- 이음매를 붙인 위상에서 Loop 세분
key={}; idx=np.array([key.setdefault(tuple(np.round(q*1e6).astype(int)),len(key)) for q in P0]); VM=np.zeros((len(key),3)); VM[idx]=V; FM=idx[F0]; cap=(UV[F0][:,:,1].mean(1)<.25)&(UV[F0][:,:,0].mean(1)<.35)
FM,FT=FM[~cap],F0[~cap]
def sub(V,F,loop):
    E=np.sort(np.stack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]],1).reshape(-1,2),1); u,inv=np.unique(E,axis=0,return_inverse=True); inv=inv.reshape(-1,3); mid=V[u].mean(1); n=len(V)
    if loop:
        opp=F[:,[2,0,1]].reshape(-1); s=np.zeros((len(u),V.shape[1])); c=np.zeros(len(u)); np.add.at(s,inv.reshape(-1),V[opp]); np.add.at(c,inv.reshape(-1),1); b=c==2; mid[b]=.75*mid[b]+.125*s[b]
        nb=np.zeros_like(V); k=np.zeros(n); np.add.at(nb,u[:,0],V[u[:,1]]); np.add.at(nb,u[:,1],V[u[:,0]]); np.add.at(k,u.reshape(-1),1); bd=np.zeros(n,bool); bd[u[~b].reshape(-1)]=True; be=(.625-(.375+.25*np.cos(2*np.pi/np.maximum(k,3)))**2)/np.maximum(k,1); W=V*(1-k*be)[:,None]+nb*be[:,None]; W[bd]=V[bd]; V=W
    m=inv+n; return np.vstack([V,mid]),np.vstack([np.stack([F[:,0],m[:,0],m[:,2]],1),np.stack([m[:,0],F[:,1],m[:,1]],1),np.stack([m[:,2],m[:,1],F[:,2]],1),np.stack([m[:,0],m[:,1],m[:,2]],1)])
for _ in range(2): VM,FM=sub(VM,FM,True); UV,FT=sub(UV,FT,False)
def normals(V,F): n=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); N=np.zeros_like(V); [np.add.at(N,F[:,k],n) for k in range(3)]; return N/np.linalg.norm(N,axis=1,keepdims=True)
N=normals(VM,FM)
if (N[VM[:,1]>np.percentile(VM[:,1],95)][:,1].mean()<0): N=-N; FM=FM[:,::-1]; FT=FT[:,::-1]
org=np.array([JP[11][0]*.5+JP[16][0]*.5,0,(JP[11][2]+JP[0][2])/2-.6]); fing=VM[:,2]<JP[11][2]; org[1]=VM[fing][:,1].min()+.25; VM-=org; JP-=org
print('손 크기',VM.min(0).round(1),VM.max(0).round(1)); print('관절',JP.round(1).tolist())
# ---- 텍스처: UV마다 3차원 위치를 그려 두고, 그 위치로 주름과 색을 계산한다
S=1024; pos=np.zeros((S,S,3)); nor=np.zeros((S,S,3)); msk=np.zeros((S,S),bool)
for f,t in zip(FM,FT):
    q=UV[t]*S; x0,y0=np.floor(q.min(0)-1).astype(int).clip(0,S-1); x1,y1=np.ceil(q.max(0)+1).astype(int).clip(0,S-1); X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5); d=(q[1,1]-q[2,1])*(q[0,0]-q[2,0])+(q[2,0]-q[1,0])*(q[0,1]-q[2,1])
    if abs(d)<1e-9: continue
    a_=((q[1,1]-q[2,1])*(X-q[2,0])+(q[2,0]-q[1,0])*(Y-q[2,1]))/d; b_=((q[2,1]-q[0,1])*(X-q[2,0])+(q[0,0]-q[2,0])*(Y-q[2,1]))/d; c_=1-a_-b_; ok=(a_>-.02)&(b_>-.02)&(c_>-.02); w=np.stack([a_,b_,c_],-1); yy,xx=Y[ok].astype(int),X[ok].astype(int); pos[yy,xx]=w[ok]@VM[f]; nor[yy,xx]=w[ok]@N[f]; msk[yy,xx]=True
near=ND.distance_transform_edt(~msk,return_distances=False,return_indices=True); pos=pos[near[0],near[1]]; nor=nor[near[0],near[1]]; nor/=np.linalg.norm(nor,axis=-1,keepdims=True)
rng=np.random.default_rng(3); G=rng.random((64,64,64))
def noise(p,fr): return ND.map_coordinates(G,(p*fr).reshape(-1,3).T,order=1,mode='grid-wrap').reshape(p.shape[:-1])
def poly(p,L,prog=False): # 위에서 본 꺾은선까지의 거리와 진행률
    best=np.full(p.shape[:-1],9.); L=np.array(L,float); u=np.zeros_like(best); n=len(L)-1
    for i,(a_,b_) in enumerate(zip(L[:-1],L[1:])): ab=b_-a_; q=p[...,[0,2]]; t=(((q-a_)@ab)/(ab@ab)).clip(0,1); d=np.linalg.norm(q-a_-t[...,None]*ab,axis=-1); k=d<best; best=np.where(k,d,best); u=np.where(k,(i+t)/n,u)
    return (best,np.clip(np.minimum(u/.22,(1-u)/.35),0,1)**.7) if prog else best
def curve(pts,n=14):
    from scipy.interpolate import CubicSpline
    pts=np.array(pts,float); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))]; return CubicSpline(s,pts)(np.linspace(0,s[-1],n))
j=lambda k:JP[k][[0,2]]
def height(p,n,creases=True):
    up=np.clip((n[...,1]-.05)/.5,0,1); wob=p+np.stack([noise(p,1.1),noise(p+7,1.1),noise(p+3,1.1)],-1)*.22-.11; h=np.zeros(p.shape[:-1]); cr=np.zeros_like(h)
    I,M_,Ri,Pi=j(6),j(11),j(16),j(21); W=j(0)
    heart=curve([Pi+[-1.2,2.0],Pi+[.2,1.7],Ri+[.3,1.9],M_+[.3,1.3],I+[-.6,.2]]); head=curve([I+[1.3,2.0],I+[.0,2.5],M_+[-.2,3.3],Ri+[-.5,4.2],Pi+[.0,4.6]]); life=curve([I+[1.3,2.2],I+[.2,3.1],M_+[.9,4.8],M_+[.7,6.6],W+[.8,-.9]])
    for L,w,k in ((heart,.05,.9),(head,.045,.8),(life,.055,1.)): d,tp=poly(wob,L,True); k=k*tp*(.55+.75*noise(p+9,.9)); g=np.exp(-(d/w)**2)*k; cr=np.maximum(cr,g); h-=.055*np.exp(-(d/.28)**2)*k
    for ch in ([6,7,8],[11,12,13],[16,17,18],[21,22,23],[2,3]):
        for m,b in enumerate(ch):
            nx=JP[min(b+1,24)] if b not in (4,) else JP[b]; d3=nx-JP[b]; d3/=np.linalg.norm(d3); off=(-2.1 if m==0 and ch[0]>5 else 0); c=JP[b]-d3*off*1.0
            for dd,k in ((0,1.),(.19,.55)) if m<2 else ((0,.9),):
                s=(wob-c)@d3-dd; rr=np.linalg.norm((p-c)-((p-c)@d3)[...,None]*d3,axis=-1); rk=np.clip((1.12-rr)/.25,0,1)*(.5+.8*noise(p+4,1.3)); g=np.exp(-(s/.038)**2)*rk*k; cr=np.maximum(cr,g); h-=.05*np.exp(-(s/.2)**2)*rk*k
    for k,o in ((1.,0),(.7,.35),(.5,-.55)): s=wob[...,2]-(W[1]+.6+o+.05*(p[...,0]**2)*.3); cr=np.maximum(cr,np.exp(-(s/.04)**2)*k*(.3+.8*noise(p+2,.8)))
    fine=noise(p,6)*.5+noise(p,13)*.35+noise(p,27)*.3; lines=np.abs(noise(p*[1,1,.45],9)-.5)+np.abs(noise(p*[.45,1,1]+5,9)-.5)
    return h-.05*cr*up+.006*fine-.010*np.exp(-(lines/.10)**2)*.9, cr*up
h,cr=height(pos,nor); e=.018; g=np.stack([height(pos+np.eye(3)[k]*e,nor)[0]-h for k in range(3)],-1)/e; g-=nor*(g*nor).sum(-1,keepdims=True); n2=nor-g*.85; n2/=np.linalg.norm(n2,axis=-1,keepdims=True)
Image.fromarray((n2*127.5+127.5).clip(0,255).astype(np.uint8)).save(out+'/hand_n.webp',quality=88,method=6)
up=np.clip((nor[...,1]+.15)/.5,0,1)[...,None]; B=lambda c,s:np.exp(-((pos-c)**2).sum(-1)/s**2)[...,None]
palm=np.array([226,170,142.]); back=np.array([200,146,112.]); red=np.array([222,128,112.]); col=back*(1-up)+palm*up
r=sum(B(JP[t]+[0,.5,0],1.25) for t in (4,9,14,19,24))*.75+sum(B(JP[t]+[0,.8,1.0],1.1) for t in (6,11,16,21))*.42+B(JP[2]+[-.4,.8,.5],2.0)*.35+B((JP[21]+JP[0])/2+[-1.,.8,1],2.4)*.40; col=col*(1-(r*.62*up).clip(0,.7))+red*(r*.62*up).clip(0,.7)
mo=(noise(pos,.9)*.6+noise(pos,2.3)*.4)[...,None]-.5; col=col*(1+mo*.13)+np.array([10,-8,-6])*mo*2.2*up; col+=(noise(pos,8)[...,None]-.5)*9
vein=np.exp(-(poly(pos+np.stack([noise(pos,.7)]*3,-1)*.8,curve([j(0)+[-.4,3],j(0)+[.2,.5],j(0)+[.6,-1.4]]))/.16)**2)[...,None]*up; col=col*(1-.10*vein)+np.array([120,140,165])*.10*vein
col*=1-.20*(cr[...,None]**1.3)*[.75,1,1.05]; ao=ND.gaussian_filter(h,6)-h; col*=(1-np.clip(ao*3,0,.25))[...,None]
Image.fromarray(col.clip(0,255).astype(np.uint8)).save(out+'/hand.webp',quality=86,method=6)
# ---- 윗면 높이 격자(발 디딜 곳)
X0,Z0,C,nx,nz=-9.,-13.,.25,72,100; H=np.full((nz,nx),-9.); tri=VM[FM]; 
for w in rng.dirichlet((1,1,1),40): c=(tri*w[None,:,None]).sum(1); i=((c[:,0]-X0)/C).astype(int); k=((c[:,2]-Z0)/C).astype(int); ok=(i>=0)&(i<nx)&(k>=0)&(k<nz); np.maximum.at(H,(k[ok],i[ok]),c[ok,1])
# ---- 저장: uv 이음매대로 꼭짓점을 다시 나눈다
pair={}; ix=np.array([pair.setdefault((f,t),len(pair)) for f,t in zip(FM.reshape(-1),FT.reshape(-1))]); fi=np.array([k[0] for k in pair]); ti=np.array([k[1] for k in pair]); lo,hi=VM.min(0),VM.max(0)
b=[np.round((VM[fi]-lo)/(hi-lo)*65535).astype('<u2').tobytes(),np.round(UV[ti].clip(0,1)*65535).astype('<u2').tobytes(),np.round(N[fi]*32767).astype('<i2').tobytes(),ix.astype('<u2').tobytes(),np.round(np.where(H<-8,-127,H*25)).clip(-127,127).astype('i1').tobytes()]
open(out+'/hand.bin','wb').write(b''.join(x+b'\0'*(-len(x)%4) for x in b)); json.dump({'n':len(fi),'f':len(FM),'lo':lo.round(4).tolist(),'hi':hi.round(4).tolist(),'g':[X0,Z0,C,nx,nz]},open(out+'/hand.json','w'))
print(len(fi),len(FM)); np.save('/tmp/H.npy',H)
for z in range(0,nz,5): print(round(Z0+z*C,1),' '.join('  . ' if v<-8 else f'{v:4.1f}' for v in H[z,::4]))
