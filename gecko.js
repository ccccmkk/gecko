// 개코의 몸: 메시, 뼈대, 발 IK, 척추, 혀, 눈. 행동은 brain.js가 정한다
// 모든 포즈 계산은 frame(지금 붙어 있는 면) 안에서 한다. 로컬 y가 그 면의 법선이라 바닥이든 벽이든 같은 코드로 걷는다
import * as T from 'three';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), Q=()=>new T.Quaternion();
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)), lerp=(a,b,t)=>a+(b-a)*t, damp=(a,b,k,dt)=>lerp(a,b,1-Math.exp(-k*dt));
export const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const TAIL=8,CHEST=12,NECK=13,HEAD=14,JAW=15;
// 도마뱀 걸음: 뒷발이 딛고 0.45박 뒤에 같은 쪽 앞발이 딛는다(측면 순서, 대각선 짝). o는 박자의 어긋남
const LEGS=[{b:16,n:CHEST,o:.55,s:1},{b:19,n:CHEST,o:.05,s:-1},{b:22,n:TAIL,o:0,s:1},{b:25,n:TAIL,o:.5,s:-1}],TAU=Math.PI*2,frac=x=>x-Math.floor(x);
// 발가락 말기: 크레는 발을 떼기 전에 발끝부터 위로 말아 접착을 풀고, 펴면서 딛는다. 발가락 뼈가 없어서 손목에서 먼 만큼 원호로 말아 올린다
const CURL=`uniform vec4 uCurl; uniform vec3 uFeet[4];
void toes(inout vec3 p,inout vec3 n){ for(int k=0;k<4;k++){ float b=float(18+k*3),w=dot(vec4(equal(skinIndex,vec4(b))),skinWeight),c=uCurl[k]*w; if(c<.004) continue;
  vec3 d=p-uFeet[k]; float r=length(d.xz),s=r-.52; if(s<=0.) continue; vec2 u=d.xz/r; float K=c*3.7,a=K*s,h=d.y+.24,sa=sin(a),ca=cos(a);
  p.xz=uFeet[k].xz+u*(.52+sa/K-h*sa); p.y=uFeet[k].y-.24+(1.-ca)/K+h*ca; float nr=dot(n.xz,u),ny=n.y; n.xz+=u*(nr*ca-ny*sa-nr); n.y=nr*sa+ny*ca; } }`;
const Y=V(0,1,0),X=V(1,0,0),Z=V(0,0,1),t1=V(),t2=V(),t3=V(),t4=V(),q1=Q(),q2=Q(),q3=Q();

// 실물 사진에 맞춘 체형: 몸통은 짧고 배가 옆으로 불룩, 정수리는 넓적, 눈은 크게, 팔다리는 굵게. 읽을 때 한 번만 점과 뼈를 옮긴다
const bell=(x,c,w)=>Math.exp(-(((x-c)/w)**2)),short=x=>x-.34*(clamp(x,1.5,3.7)-1.5)-.24*Math.min(0,x+1.2),EYE=1.18,EZ=1+.23*bell(8.1,7.3,1.3)+.20*bell(8.1,8.6,1.1),EY=.17;
function chub(m,p,idx,wt){ const B=m.bones,E=m.eye,seg=[],jc=Math.cos(m.open),js=Math.sin(m.open),HX=short(m.hinge[0]),HY=m.hinge[1]+.10+(m.hinge[1]-1)*.27; for(const l of LEGS) seg.push([B[l.b],B[l.b+1],B[l.b+2]],[B[l.b+1],B[l.b+2],B[l.b+2]]);
  for(let i=0;i<p.length/3;i++){ let x=p[i*3],y=p[i*3+1],z=p[i*3+2],lw=0,fw=0;
    if(Math.abs(z)>1.75||LEGS.some(l=>{ const W=B[l.b+2]; return y<.5&&Math.hypot(x-W[0],z-W[2])<1.6; })){ const s=[0,0,0,0]; let o=0; for(let j=0;j<4;j++){ const n=idx[i*4+j]; if(n>=16) s[(n-16)/3|0]+=wt[i*4+j]; } const L=s.indexOf(Math.max(...s)); if(s[L]>0){ for(let j=0;j<4;j++){ const n=idx[i*4+j]; if(n<16||((n-16)/3|0)!==L) wt[i*4+j]=0; else o+=wt[i*4+j]; } let m=0,t=0; for(let j=0;j<4;j++){ t+=wt[i*4+j]=Math.round(wt[i*4+j]/o*255); if(wt[i*4+j]>wt[i*4+m]) m=j; } wt[i*4+m]+=255-t; } } // 손발가락이 몸통이나 다른 다리 뼈에 끌려가지 않게 한다
    // 발가락은 발목 뼈만 따른다(팔뚝이 기울 때 뒤쪽 발가락이 들리지 않게)
    if(y<.42) for(const l of LEGS){ const W=B[l.b+2],r=Math.hypot(x-W[0],z-W[2]); if(r>1.75||(z-W[2])*Math.sign(W[2])<-.12) continue; let f=-1,a=-1; for(let j=0;j<4;j++){ if(idx[i*4+j]===l.b+2) f=j; if(idx[i*4+j]===l.b+1) a=j; } if(a<0||!wt[i*4+a]) continue; if(f<0){ if(r<.5) continue; idx[i*4+a]=l.b+2; continue; } const q=Math.round(wt[i*4+a]*smooth((r-.3)/.35)); wt[i*4+a]-=q; wt[i*4+f]+=q; }
    for(let j=0;j<4;j++){ const n=idx[i*4+j],v=wt[i*4+j]/255; if(n>=16){ lw+=v; if((n-16)%3===2) fw+=v; } }
    // 턱은 입을 벌린 채 조형돼 있어서, 다문 자리로 돌려 살을 붙인 뒤 다시 벌린다
    let jw=0; for(let j=0;j<4;j++) if(idx[i*4+j]===JAW) jw+=wt[i*4+j]/255; const jaw=jw>.5; if(jaw){ const dx=x-m.hinge[0],dy=y-m.hinge[1]; x=m.hinge[0]+jc*dx-js*dy; y=m.hinge[1]+js*dx+jc*dy; }
    // 몸통, 목, 머리, 꼬리
    const zs=1+.48*bell(x,2.3,2.0)+.36*bell(x,5.4,.8)+.23*bell(x,7.3,1.3)+.20*bell(x,8.6,1.1)+.30*bell(x,-1.25,.5)+.05*bell(x,-3,2),up=1+.22*bell(x,2.2,2.2)+.09*bell(x,7.4,1.3); const hd=.27*smooth((x-5.7)/.9)*(1-.35*smooth((x-8.6)/1.1)); let bx=x,by=y>.75?.75+(y-.75)*up:y,bz=z*zs*(1-.10*bell(x,6.75,.45)*bell(y,.75,.35)); by+=(by-1.0)*hd+.10*smooth((x-5.7)/.9); if(y<.6) by-=.12*bell(x,-1.25,.42)*(1-y/.6);
    { const s=Math.sign(z)||1,dx=x-E[0],dy=y-E[1],dz=z-E[2]*s,d=Math.hypot(dx,dy,dz),f=(EYE-1)*smooth((.85-d)/.42),c=E[2]*s*EZ,cy=E[1]+EY; if(f>0){ const t=f/(EYE-1); bx=x+dx*f; by=by+(cy+dy*EYE-by)*t; bz=bz+(c+dz*EYE-bz)*t; } }
    if(lw>0){ let best=9,A=null,C=null,W=null,T=0; for(const [a,c,wr] of seg){ if(a[2]*z<0) continue; const ux=c[0]-a[0],uy=c[1]-a[1],uz=c[2]-a[2],t=clamp(((x-a[0])*ux+(y-a[1])*uy+(z-a[2])*uz)/(ux*ux+uy*uy+uz*uz),0,1),d=Math.hypot(x-a[0]-ux*t,y-a[1]-uy*t,z-a[2]-uz*t); if(d<best){ best=d; A=a; C=c; W=wr; T=t; } }
      let lx=x,ly=y,lz=z; if(A){ const f=.24*(1-fw),ax=A[0]+(C[0]-A[0])*T,ay=A[1]+(C[1]-A[1])*T,az=A[2]+(C[2]-A[2])*T; lx+=(x-ax)*f; ly+=(y-ay)*f; lz+=(z-az)*f; if(fw){ lx+=(x-W[0])*.10*fw; lz+=(z-W[2])*.10*fw; } }
      bx=short(bx); bx+=(lx+(A&&A[0]>3?short(A[0])-A[0]:0)-bx)*lw; by+=(ly-by)*lw; bz+=(lz+Math.sign(z)*.14-bz)*lw; } else bx=short(bx);
    if(jaw){ const dx=bx-HX,dy=by-HY; bx=HX+jc*dx+js*dy; by=HY-js*dx+jc*dy; }
    p[i*3]=bx; p[i*3+1]=by; p[i*3+2]=bz; } }
function chubBones(m){ m.eye[2]*=EZ; m.eye[1]+=EY; m.eye[3]*=EYE; m.eye[0]=short(m.eye[0]); m.bones.forEach((b,i)=>{ if(i===HEAD||i===JAW) b[1]+=.10+(b[1]-1)*.27; b[0]=short(b[0]); if(i>=16) b[2]+=Math.sign(b[2])*.14; }); }

export async function loadGecko(progress){
  const m=await (await fetch('gecko.json?v=3')).json();
  const res=await fetch('gecko.bin?v=3'); if(!res.ok) throw Error('gecko.bin '+res.status);
  const total=m.size,rd=res.body.getReader(),buf=new Uint8Array(total); let n=0;
  for(;;){ const {done,value}=await rd.read(); if(done) break; buf.set(value,n); n+=value.length; progress(n/total*.6); }
  const tl=new T.TextureLoader(); let k=0;
  const tex=await Promise.all(['skin.webp','skin_n.webp','iris.webp'].map(async(f,i)=>{ const t=await tl.loadAsync(f+'?v=3'); t.flipY=false; t.anisotropy=8; if(i!==1) t.colorSpace=T.SRGBColorSpace; progress(.6+.13*++k); return t; }));
  const A={uint16:Uint16Array,int8:Int8Array,uint8:Uint8Array},at=n=>{const[o,l,t]=m.a[n];return new A[t](buf.buffer,o,l)},pos={};
  for(const k of 'msl'){ const q=at(k+'p'),p=pos[k]=new Float32Array(q.length); for(let i=0;i<q.length;i++) p[i]=m.lo[i%3]+q[i]/65535*(m.hi[i%3]-m.lo[i%3]); chub(m,p,at(k+'i'),at(k+'w')); } chubBones(m);
  return {m,tex,at,pos};
}

// 모서리 넘기: 이어진 두세 면을 x축 방향으로 펼친 한 평면에서 걷고, 그릴 때만 접는다.
// folds: [{e: 모서리 x, a: 접는 각(+ 안쪽 모서리, - 바깥 모서리)}], back이면 지금 면이 모서리 뒤쪽(x가 큰 쪽)이다
export function bend(F,back,x,rho,out){
  let s=back?-x:x; const n=F.length; let P0=0,P1=0,ph=0,sp=null,bump=0;
  for(let k=0;k<n;k++){ const f=F[back?n-1-k:k],e=back?-f.e:f.e,r0=f.a>0?rho:rho*.55,a0=e-r0; if(sp===null){ if(s<=a0){ P0=s; sp=s; break; } P0=a0; sp=a0; } else { const m=Math.min(s,a0)-sp; P0+=Math.cos(ph)*m; P1+=Math.sin(ph)*m; sp=Math.min(s,a0); if(s<=a0) break; }
    const sg=Math.sign(f.a),r=r0/Math.tan(Math.abs(f.a)/2),t=Math.min(1,(s-a0)/(2*r0)),q=ph+f.a*t; P0+=sg*r*(-Math.sin(ph)+Math.sin(q)); P1+=sg*r*(Math.cos(ph)-Math.cos(q)); if(sg<0) bump=(F.low??.42)*r0*Math.sin(Math.PI*t)*(rho>.5?1:0); ph=q; sp=e+r0; if(s<=sp){ sp=s; break; } }
  if(sp===null) P0=s; else if(s>sp){ P0+=Math.cos(ph)*(s-sp); P1+=Math.sin(ph)*(s-sp); }
  out.x=back?-P0:P0; out.y=P1; out.a=back?-ph:ph; out.b=bump; return out; }
const BO={x:0,y:0,a:0,b:0};

export class Gecko{
  // tint: 색(모프). lod: 남의 개코는 가벼운 메시로 그린다
  constructor(d,{lod=false}={}){
    const {m,tex,at}=d; this.m=m;
    this.frame=new T.Group(); this.rest=m.bones.map(b=>V(...b));
    this.bones=m.bones.map(b=>{ const o=new T.Bone(); o.position.set(...b); this.frame.add(o); return o; });
    const geo=k=>{ if((d.geo??={})[k]) return d.geo[k]; const g=d.geo[k]=new T.BufferGeometry(),p=d.pos[k];
      g.setAttribute('position',new T.BufferAttribute(p,3)); g.setAttribute('normal',new T.BufferAttribute(at(k+'n'),3,true));
      g.setAttribute('skinIndex',new T.BufferAttribute(at(k+'i'),4)); g.setAttribute('skinWeight',new T.BufferAttribute(at(k+'w'),4,true)); g.setIndex(new T.BufferAttribute(at(k+'f'),1)); return g; };
    // 파이어업: 크레는 밤에 활발해지면 색이 진해진다. 사진의 낮/밤 색 차이를 셰이더로 재현
    this.uni={curl:{value:new T.Vector4()},feet:{value:LEGS.map(l=>this.rest[l.b+2])},fire:{value:0},wet:{value:0},tint:{value:new T.Vector4(1,1,1,1)}};
    const curl=s=>{ s.uniforms.uCurl=this.uni.curl; s.uniforms.uFeet=this.uni.feet; s.vertexShader=s.vertexShader.replace('#include <skinning_pars_vertex>','#include <skinning_pars_vertex>\n'+CURL)
      .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nvec3 toeP=position; toes(toeP,objectNormal);').replace('#include <begin_vertex>',s.vertexShader.includes('#include <packing>')||!s.vertexShader.includes('vViewPosition')?'vec3 transformed=position,toeN=vec3(0.,1.,0.); toes(transformed,toeN);':'vec3 transformed=toeP;'); };
    const fire=mat=>{ mat.onBeforeCompile=s=>{ curl(s); Object.assign(s.uniforms,{uFire:this.uni.fire,uWet:this.uni.wet,uTint:this.uni.tint});
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uFire,uWet; uniform vec4 uTint;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),diffuseColor.rgb,uTint.w)*uTint.rgb;
        float L=dot(diffuseColor.rgb,vec3(.3,.59,.11));
        vec3 up=mix(vec3(L),diffuseColor.rgb,1.35)*mix(.42,1.02,smoothstep(.02,.34,L));
        diffuseColor.rgb=mix(diffuseColor.rgb,max(up,0.),uFire);`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(roughness,.3,uWet);')
      // 피부 밑으로 번지는 빛: 어두운 쪽 경계를 살짝 붉게 데운다(가짜 서브서피스 스캐터링)
      .replace('#include <opaque_fragment>',`float rim=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);
        outgoingLight+=diffuseColor.rgb*vec3(1.,.62,.42)*(.05+.22*rim)*(.35+.65*dot(reflectedLight.indirectDiffuse,vec3(.6)));
        #include <opaque_fragment>`); }; return mat; };
    const srgb=(g,k)=>{ if(g.attributes.color) return; const q=at(k),f=new Float32Array(q.length); for(let i=0;i<q.length;i++) f[i]=Math.pow(q[i]/255,2.2); g.setAttribute('color',new T.BufferAttribute(f,3)); };
    const g=geo(lod?'l':'m'); if(lod) srgb(g,'lc'); else if(!g.attributes.uv) g.setAttribute('uv',new T.BufferAttribute(at('mu'),2,true));
    const skin=fire(lod?new T.MeshStandardMaterial({vertexColors:true,roughness:.62}):new T.MeshStandardMaterial({map:tex[0],normalMap:tex[1],normalScale:new T.Vector2(1,1),roughness:.62}));
    const h=geo('s'); srgb(h,'sc');
    const spk=fire(new T.MeshStandardMaterial({vertexColors:true,roughness:.55}));
    const deep=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}); deep.onBeforeCompile=curl; // 그림자도 같이 말린다
    this.skeleton=new T.Skeleton(this.bones,this.rest.map(p=>new T.Matrix4().makeTranslation(-p.x,-p.y,-p.z)));
    for(const [a,b] of [[g,skin],[h,spk]]){ const o=new T.SkinnedMesh(a,b); o.frustumCulled=false; o.castShadow=o.receiveShadow=true; o.customDepthMaterial=deep; o.bind(this.skeleton,new T.Matrix4()); this.frame.add(o); if(a===g) this.body=o; }
    // 눈
    this.eyes=[1,-1].map(s=>{
      const u={pupil:{value:.3},gaze:{value:new T.Vector2()}},e=new T.Mesh(new T.SphereGeometry(m.eye[3]*1.0,40,28),new T.MeshPhysicalMaterial({roughness:.32,clearcoat:1,clearcoatRoughness:.05,envMapIntensity:.55,color:0xffffff}));
      const ax=V(.16,.30,.94*s).normalize(),up=V(0,1,0).addScaledVector(ax,-ax.y).normalize(),fw=V().crossVectors(up,ax).multiplyScalar(s);
      e.material.onBeforeCompile=sh=>{ Object.assign(sh.uniforms,{uP:u.pupil,uG:u.gaze,uI:{value:tex[2]},uA:{value:ax},uU:{value:up},uF:{value:fw},uFire:this.uni.fire});
        sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>','#include <begin_vertex>\nvO=normalize(position);');
        sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vO;uniform float uP,uFire;uniform vec2 uG;uniform sampler2D uI;uniform vec3 uA,uU,uF;')
        .replace('#include <color_fragment>',`vec2 q=vec2(dot(vO,uF),dot(vO,uU))-uG; 
          vec3 iris=texture2D(uI,q*.52+.5).rgb; iris=mix(vec3(dot(iris,vec3(.3,.59,.11))),iris,.62)*1.55; float r=length(q);
          float v=clamp(q.y/mix(.80,.70,uP),-1.,1.);
          float w=(1.-v*v)*mix(.035,.52,uP)+.012*sin(q.y*34.)*(1.-abs(v))*(1.-uP)+.004; // 물결진 세로 동공
          float d=(abs(q.x+.02*sin(q.y*7.))-w), aa=fwidth(q.x)*1.2+.006;
          float p=(1.-smoothstep(-aa,aa,d))*step(abs(v),.999);
          iris*=1.-.45*smoothstep(.12,.0,d)*(1.-p); 
          diffuseColor.rgb=mix(iris*mix(1.,.8,uFire),vec3(.006,.004,.004),p)*(1.-.75*smoothstep(.80,1.02,r));`); };
      e.position.set(m.eye[0]-this.rest[HEAD].x,m.eye[1]-this.rest[HEAD].y,m.eye[2]*s); e.castShadow=false; e.receiveShadow=true; this.bones[HEAD].add(e); return {u,e}; });
    // 혀: 곡선을 따라 매 프레임 굵기를 다시 그린다
    this.tN=22; this.tR=14; const tg=new T.BufferGeometry(),n=(this.tN+1)*this.tR,ix=[]; tg.setAttribute('position',new T.BufferAttribute(new Float32Array(n*3),3)); tg.setAttribute('normal',new T.BufferAttribute(new Float32Array(n*3),3));
    for(let i=0;i<this.tN;i++) for(let j=0;j<this.tR;j++){ const a=i*this.tR+j,b=i*this.tR+(j+1)%this.tR; ix.push(a,a+this.tR,b,b,a+this.tR,b+this.tR); }
    tg.setIndex(ix); this.tongue=new T.Mesh(tg,new T.MeshPhysicalMaterial({color:0xf08a92,roughness:.34,clearcoat:.7,clearcoatRoughness:.25,envMapIntensity:.7,emissive:0xe2606c,emissiveIntensity:.14,side:T.DoubleSide})); this.tongue.frustumCulled=false; this.bones[HEAD].add(this.tongue);
    // 입가에 묻는 슈퍼푸드
    this.sm=0; this.blobs=[[3.42,-.05,.13,.13],[3.5,-.10,-.05,.10],[3.3,-.12,-.22,.11],[3.28,-.03,.27,.08]].map(q=>{ const o=new T.Mesh(new T.SphereGeometry(1,12,9),new T.MeshPhysicalMaterial({color:0x9a5a30,roughness:.25,clearcoat:.8})); o.position.set(q[0],q[1],q[2]); o.userData.r=q[3]; o.visible=false; this.bones[HEAD].add(o); return o; });
    // 상태
    this.h=0; this.v=0; this.turn=0; this.clock=0; this.still=1; this.walk=0; this.wc=0; this.ws=0; this.fc=0; this.time=Math.random()*50; this.air=0; this.crouch=0; this.lift=0;
    this.look={y:0,p:0,r:0}; this.lookT={y:0,p:0,r:0}; this.lookK=5; this.lookAt=null; this.mouth=0; this.mouthT=0; this.tong={e:0,to:V()}; this.wag=0; this.breath=1; this.lunge=0;
    this.pupil=.3; this.pupilT=.3; this.scale=1; this.plump=0; this.groundY=null;
    this.p=m.bones.slice(0,15).map(b=>V(b[0]-this.rest[CHEST].x,0,0));
    this.legs=LEGS.map(l=>{ const S=this.rest[l.b],E=this.rest[l.b+1],W=this.rest[l.b+2]; return {...l,S,E,W,a:S.distanceTo(E),c:E.distanceTo(W),d1:V().subVectors(E,S).normalize(),d2:V().subVectors(W,E).normalize(),
      f:V(W.x-this.rest[CHEST].x,0,W.z),yaw:0,t:1,from:V(),to:V(),y0:0,y1:0,fy:0,dur:.2,jx:0,jz:0,jy:0}; }); for(const l of this.legs) this.roll(l,1); this.fid=1;
  }
  // 지금 가슴 위치를 원점으로 frame을 다시 잡는다(점프 전, 면을 옮길 때)
  rebase(ang=this.h){
    this._lc=null;    this.folds=null; const h0=this.h; this.h=ang;
    const c=this.p[CHEST].clone(); c.y=0; const o=V(c.x,0,c.z),qy=Q().setFromAxisAngle(Y,this.h),inv=qy.clone().invert();
    this.frame.updateMatrixWorld(); this.frame.position.copy(this.frame.localToWorld(o)); this.frame.quaternion.multiply(qy);
    for(const k of this.p){ const y=k.y; k.y=0; k.sub(c).applyQuaternion(inv); k.y=y; }
    for(const l of this.legs){ for(const f of [l.f,l.from,l.to]) f.sub(c).applyQuaternion(inv); l.yaw-=this.h; l.y0-=this.h; l.y1-=this.h; }
    this.h=wrap(h0-ang); this.frame.updateMatrixWorld();
  }
  place(pos,quat){ this.folds=null; this._inT=false; this.pose=this.paw=null; this.poseK=0; this._lc=null; this.jd=[]; this.frame.position.copy(pos); this.frame.quaternion.copy(quat); this.frame.updateMatrixWorld(); this.h=0;
    this.p.forEach((k,i)=>k.set(this.m.bones[i][0]-this.rest[CHEST].x,0,0)); for(const l of this.legs){ l.t=1; this.roll(l,.5); l.jx=l.n===CHEST?Math.max(l.jx,.1):Math.min(l.jx,0); this.home(l,l.f); l.yaw=l.jy; } }
  // 펼친 좌표 v(x,y,z)를 접어서 제자리로. 돌려주는 값은 그 자리의 기울기
  fold(v,rho=2.3){ if(!this.folds) return 0; const o=bend(this.folds,this.fback,v.x,rho,BO),y=v.y+o.b; v.x=o.x-Math.sin(o.a)*y; v.y=o.y+Math.cos(o.a)*y; return o.a; }
  // 가슴이 모서리를 다 넘으면 기준 면을 새 면으로 바꾼다. 펼친 좌표는 그대로라 몸이 튀지 않는다
  flip(){ const o=bend(this.folds,false,1e3,.01,{}),c=Math.cos(o.a),s=Math.sin(o.a); const m=new T.Matrix4().makeRotationZ(o.a); m.setPosition(o.x-c*1e3,o.y-s*1e3,0); this.frame.updateMatrix(); m.premultiply(this.frame.matrix); m.decompose(this.frame.position,this.frame.quaternion,t1); this.fback=true; this.frame.updateMatrixWorld(true); }
  toLocal(w,o=V()){ return this.frame.worldToLocal(o.copy(w)); }
  chest(o=V()){ o.copy(this.p[CHEST]).setY(.8); this.fold(o); return this.frame.localToWorld(o); }
  headPos(o=V()){ return this.bones[HEAD].getWorldPosition(o); }
  mouthPos(o=V()){ return this.bones[HEAD].localToWorld(o.set(3.3,-.2,0)); }
  heading(){ return this.h; }
  angleTo(local){ const c=this.p[CHEST]; return wrap(Math.atan2(-(local.z-c.z),local.x-c.x)-this.h); }
  nodeYaw(i){ const a=this.p[Math.max(0,i-1)],b=this.p[Math.min(14,i+1)]; return Math.atan2(-(b.z-a.z),b.x-a.x); }
  // 발 놓을 자리를 새로 뽑는다. 걸을 때는 조금, 서서 자세를 고칠 때는 크게(앞으로 뻗기, 배 옆에 붙이기, 뒤로 늘어뜨리기)
  roll(l,k){ const R=(a,b)=>a+Math.random()*(b-a),f=l.n===CHEST; l.jx=k*(f?R(-.7,1.0):R(-1.35,.6)); l.jz=k*(f?R(-.2,.6):R(-.3,.7)); l.jy=k*(f?R(-.45,.6)*-l.s:R(-.55,.55)); }
  home(l,o){ const yaw=l.n===CHEST?this.h:this.nodeYaw(TAIL),n=this.p[l.n],r=this.rest[l.n]; const front=l.n===CHEST,sx=l.S.x-r.x,sz=l.S.z; let x=l.W.x-r.x+(front?.5+.55*(this.wall||0):-.55+.75*(this.wall||0))+l.jx-sx,z=l.W.z*((front?.76:.78)+.17*(this.wall||0)+.08*this.crouch)+l.jz*l.s-sz; // 바닥에서는 발을 몸 가까이 모으고, 벽에서는 넓게 붙는다
     const L=Math.hypot(x,z),mx=(l.a+l.c)*.93; if(L>mx){ x*=mx/L; z*=mx/L; } o.set(sx+x,0,sz+z); o.applyAxisAngle(Y,yaw).add(t1.set(n.x,0,n.z)); return o; }

  // 디딜 자리가 다른 발과 겹치면 비켜 놓는다. 같은 쪽 앞뒤 발은 앞발은 앞으로, 뒷발은 뒤로 벌린다
  apart(l,o){ const front=l.n===CHEST,yaw=front?this.h:this.nodeYaw(TAIL); for(let k=0;k<2;k++) for(const q of this.legs){ if(q===l) continue; const f=q.t<1?q.to:q.f,min=q.s===l.s?3.15:3.0; let dx=o.x-f.x,dz=o.z-f.z,d=Math.hypot(dx,dz); if(d>=min) continue;
      const w=front?1:-1; dx+=Math.cos(yaw)*w*.9; dz-=Math.sin(yaw)*w*.9; if(q.s===l.s){ dx+=Math.sin(yaw)*l.s*.35; dz+=Math.cos(yaw)*l.s*.35; } const L=Math.hypot(dx,dz)||1; dx/=L; dz/=L; const ax=o.x-f.x,az=o.z-f.z,b=ax*dx+az*dz,t=-b+Math.sqrt(Math.max(0,b*b-(ax*ax+az*az)+min*min)); o.x+=dx*t; o.z+=dz*t; } return o; }
  // 몸이 차지한 자리(위에서 본 원들). 앞발은 머리와 배를, 뒷발은 배와 꼬리를 피한다
  area(l){ const p=this.p,L=this._bd??=[],ha=this.h+this.look.y*.4+clamp(this.lookT.y,-.95,.95)*.6,H=p[HEAD],front=l.n===CHEST; L.length=0; const add=(x,z,r)=>L.push([x,z,r]);
    add(H.x+Math.cos(ha)*.7,H.z-Math.sin(ha)*.7,front?1.95:2.2); add(H.x+Math.cos(ha)*2.3,H.z-Math.sin(ha)*2.3,1.6); if(front) add(p[10].x,p[10].z,2.0); else { add(p[11].x,p[11].z,1.95); add(p[10].x,p[10].z,1.85); add(p[6].x,p[6].z,1.1); add(p[4].x,p[4].z,1.0); } return L; }
  side(l,o){ const S=this.p[l.n],yaw=l.n===CHEST?this.h:this.nodeYaw(TAIL); return ((o.x-S.x)*Math.sin(yaw)+(o.z-S.z)*Math.cos(yaw))*l.s; } // 자기 쪽 옆으로 얼마나 나와 있나
  deep(l,o){ let m=Math.max(0,1.5-this.side(l,o)); for(const [x,z,r] of this.area(l)) m=Math.max(m,r-Math.hypot(o.x-x,o.z-z)); return m; }
  clearBody(l,o){ const S=this.p[l.n]; for(const [x,z,r] of this.area(l)){ let dx=o.x-x,dz=o.z-z,d=Math.hypot(dx,dz); if(d>=r) continue; const yaw=l.n===CHEST?this.h:this.nodeYaw(TAIL); dx+=Math.sin(yaw)*l.s*.8; dz+=Math.cos(yaw)*l.s*.8; if(this.side(l,o)<.6){ dx=Math.sin(yaw)*l.s; dz=Math.cos(yaw)*l.s; } const m=Math.hypot(dx,dz)||1; dx/=m; dz/=m; const ax=o.x-x,az=o.z-z,b=ax*dx+az*dz,t=-b+Math.sqrt(Math.max(0,b*b-(ax*ax+az*az)+r*r)); o.x+=dx*t; o.z+=dz*t; }
    { const q=1.75-this.side(l,o); if(q>0){ const yaw=l.n===CHEST?this.h:this.nodeYaw(TAIL); o.x+=Math.sin(yaw)*l.s*q; o.z+=Math.cos(yaw)*l.s*q; } }
    const dx=o.x-S.x,dz=o.z-S.z,d=Math.hypot(dx,dz),M=(l.a+l.c)*.93+.75; if(d>M){ o.x=S.x+dx*M/d; o.z=S.z+dz*M/d; } return o; }
  // 발 피하기와 물건/모서리 피하기를 번갈아 맞춰 본다. 그래도 자리가 없으면 바깥쪽으로 조금씩 돌려 빈 곳을 찾는다
  spot(l,o){ for(let k=0;k<3;k++){ if(!this.perch) this.clearBody(l,o); this.apart(l,o); this.clampFoot?.(o); } const gap=p=>{ let m=9; for(const q of this.legs) if(q!==l){ const f=q.t<1?q.to:q.f; m=Math.min(m,Math.hypot(p.x-f.x,p.z-f.z)-(q.s===l.s?2.9:2.7)); } return this.perch?m:Math.min(m,.25-this.deep(l,p)); };
    if(gap(o)<0){ const S=this.p[l.n],bx=o.x-S.x,bz=o.z-S.z,c=this._c??=V(); let best=gap(o),X0=o.x,Z0=o.z; for(const a of [.35,-.35,.7,-.7,1.05,-1.05]) for(const r of [1,.85]){ c.set(S.x+(bx*Math.cos(a)-bz*Math.sin(a))*r,0,S.z+(bx*Math.sin(a)+bz*Math.cos(a))*r); this.clampFoot?.(c); const g=gap(c); if(g>best+.02){ best=g; X0=c.x; Z0=c.z; if(g>=0) break; } } o.x=X0; o.z=Z0; } return o; }
  update(dt){
    this.time+=dt; const T0=this.time,p=this.p,C=p[CHEST],air=this.air;
    // 1. 가슴이 앞장서고 등과 꼬리는 끌려온다
    // 벽이나 물건에 가슴이 뒤로 밀리면 몸 전체가 같이 물러난다(허리가 구겨지지 않게)
    if(this._lc&&air<.02&&this._lf===this.fback&&!this.perch){ const cx=Math.cos(this.h),cz=-Math.sin(this.h),b=(C.x-this._lc.x)*cx+(C.z-this._lc.z)*cz; if(b<0&&b>-2) for(let i=0;i<CHEST;i++){ p[i].x+=cx*b; p[i].z+=cz*b; } }
    this.h+=this.turn*dt; const sp=this.v+this.lunge;
    if(air<.5){ const sw=this.turn*(this.folds?.5:1.25)*dt; C.x+=Math.cos(this.h)*sp*dt-Math.sin(this.h)*sw; C.z-=Math.sin(this.h)*sp*dt+Math.cos(this.h)*sw; }
    // 걸음 박자: 나아간 거리로 간다. 빨라지면 보폭이 늘고, 땅을 딛는 비율은 준다
    const sp0=Math.abs(sp),go=air>.02?0:Math.max(sp0,Math.abs(this.turn)*2.2),moving=go>.3,SL=clamp(3.3+.38*go,3.4,6.3),DF=clamp(.745-.024*go,.52,.72),fq=Math.max(go/SL,Math.min(2,Math.abs(this.turn)*1.5));
    if(moving) this.fid=.1+Math.random()*.5; if(moving){ if(this.still>.12){ let m=-1,k=null; for(const l of this.legs){ this.home(l,t3); const e=(t3.x-l.f.x)*Math.cos(this.h)-(t3.z-l.f.z)*Math.sin(this.h); if(l.t>=1&&e>m){ m=e; k=l; } } if(k) this.clock=frac(DF-k.o); } this.still=0; this.clock+=fq*dt; } else this.still+=dt; // 가장 뒤처진 발부터 뗀다
    this.walk=damp(this.walk,air>.02?0:moving?clamp(.55+go*.11,0,1):.25,moving?5:.8,dt); { const a=this.clock*TAU,b=a-.45*TAU,k=moving?13:0; this.wc=damp(this.wc,Math.cos(a),k,dt); this.ws=damp(this.ws,Math.sin(a),k,dt); this.fc=damp(this.fc,Math.cos(b),k,dt); }
    const CH=this.m.bones;
    const link=(i,j,max,k=0)=>{ // i가 j를 따라간다. 관절마다 꺾임 한계
      const L=Math.abs(CH[j][0]-CH[i][0]),a=p[i],b=p[j]; let ang=Math.atan2(-(b.z-a.z),b.x-a.x); const ref=j===CHEST?this.h:Math.atan2(-(p[j+1].z-b.z),p[j+1].x-b.x);
      const D=this.jd??=[],pd=D[i]??0; let d=clamp(pd+wrap(ang-ref-pd),-max,max); if(k) d*=1-k; ang=ref+d; a.x=b.x-Math.cos(ang)*L; a.z=b.z+Math.sin(ang)*L;
      if(this.collide?.(a,i>=TAIL?(i<=TAIL+1?2.5:1.75):.62-.05*(TAIL-i))){ const dx=a.x-b.x,dz=a.z-b.z,q=Math.hypot(dx,dz)||1; a.x=b.x+dx/q*L; a.z=b.z+dz/q*L; d=clamp(pd+wrap(wrap(Math.atan2(-(b.z-a.z),b.x-a.x)-ref)-pd),-max*1.3,max*1.3); ang=ref+d; a.x=b.x-Math.cos(ang)*L; a.z=b.z+Math.sin(ang)*L; } // 밀려나도 꺾임 한계는 지킨다
      // 관절은 한 번에 휙 꺾이지 않는다: 지난 각도에서 이어서, 1초에 돌 수 있는 만큼만 돈다
      if(air<.02){ const w=(i>=TAIL?2.4:i>3?1.2:.6)*dt,e=pd+clamp(wrap(d-pd),-w,w); if(e!==d){ d=e; ang=ref+d; a.x=b.x-Math.cos(ang)*L; a.z=b.z+Math.sin(ang)*L; } } D[i]=d; };
    // 자세: 관절마다 목표 휨으로 천천히 간다(웅크리기, C자, S자, 꼬리 말기). 걷기 시작하면 풀린다
    const PO=this.pose,pk=this.poseK=damp(this.poseK||0,PO&&this.v<.4&&air<.02?1:0,PO?1.1:3,dt); if(PO) this.pc=PO;
    const relax=(this.v>.05?.55+this.v*.12:.10)*dt+air*dt*7; for(let i=CHEST-1;i>=0;i--){ link(i,i+1,i>=TAIL?.155:i===TAIL-1?.17:.21,i>=TAIL?relax:relax*.7);
      if(pk>.01&&this.pc){ const B0=p[i+1],L=Math.abs(CH[i+1][0]-CH[i][0]),ref=i+1===CHEST?this.h:Math.atan2(-(p[i+2].z-B0.z),p[i+2].x-B0.x),cur=wrap(Math.atan2(-(B0.z-p[i].z),B0.x-p[i].x)-ref),to=this.pc(i),d=cur+wrap(to-cur)*(1-Math.exp(-1.5*pk*dt)); const an=ref+d; p[i].x=B0.x-Math.cos(an)*L; p[i].z=B0.z+Math.sin(an)*L; } }
    (this._lc??=V()).copy(C); this._lf=this.fback;
    // 꼬리는 뒷발을 밟지 않고 비켜 간다
    if(air<.02&&(!this.folds||this.perch)) for(let i=TAIL-4;i>=0;i--) for(const l of this.legs){ if(l.t<1) continue; const fx=l.f.x,fz=l.f.z+l.s*0,dx=p[i].x-fx,dz=p[i].z-fz,d=Math.hypot(dx,dz),R=i>2?1.45:1.3; if(d<R){ const k=(R-d)/(d||1)*(1-Math.exp(-7*dt)); p[i].x+=dx*k; p[i].z+=dz*k; const q=p[i+1],L=Math.abs(CH[i+1][0]-CH[i][0]),ax=p[i].x-q.x,az=p[i].z-q.z,m=Math.hypot(ax,az)||1; p[i].x=q.x+ax/m*L; p[i].z=q.z+az/m*L; } }
    // 목과 머리는 시선이 이끈다
    const lk=this.look,lt=this.lookT;
    if(this.lookAt){ this.toLocal(this.lookAt,t2); const e=this.angleTo(t2),dx=Math.hypot(t2.x-C.x,t2.z-C.z); lt.y=clamp(e,-.92,.92); lt.p=clamp(Math.atan2(t2.y-1.2,Math.max(dx-1.5,1)),-.6,.7); }
    for(const k of 'ypr') lk[k]=damp(lk[k],k==='y'?clamp(lt.y+clamp(this.turn*.28,-.35,.35),-.95,.95):lt[k],this.lookK,dt); if(this.scan) lk.y+=Math.sin(T0*1.7+this.scan)*.10*this.walk*dt*4;
    // 앞발이 있는 쪽으로는 고개를 발 바로 앞까지만 돌린다. 발이 비켜 가면 마저 돌아간다
    if(!this.perch&&air<.02){ let lo=-2,hi=2; for(const l of this.legs) if(l.n===CHEST){ const dx=l.f.x-C.x-Math.cos(this.h)*.8,dz=l.f.z-C.z+Math.sin(this.h)*.8,d=Math.hypot(dx,dz); if(d>4.6||d<.4) continue; const a=wrap(Math.atan2(-dz,dx)-this.h),nd=Math.asin(Math.min(.98,1.75/d)); if(l.s<0) hi=Math.min(hi,Math.max(0,a-nd)); else lo=Math.max(lo,Math.min(0,a+nd)); } const y=clamp(lk.y,lo,hi); lk.y+=(y-lk.y)*(1-Math.exp(-16*dt)); }
    const na=this.h+lk.y*.42,ha=this.h+lk.y; p[NECK].x=C.x+Math.cos(na)*1.1; p[NECK].z=C.z-Math.sin(na)*1.1; const ma=this.h+lk.y*.72; p[HEAD].x=p[NECK].x+Math.cos(ma)*.75; p[HEAD].z=p[NECK].z-Math.sin(ma)*.75;
    // 2. 높이: 받침 높이에 맞추고, 바위 끝에서는 꼬리가 늘어진다
    const gy=k=>this.groundY&&air<.3?this.groundY(k):0, wide=(k,w)=>{ const c=Math.cos(this.h)*w,s=Math.sin(this.h)*w; let m=gy(k); for(const q of [1,-1]){ t4.set(k.x+s*q,0,k.z+c*q); const y=gy(t4); if(y>m&&y<m+1.2) m=y; } return m; }, br=Math.sin(T0*1.9)*.022*this.breath;
    const base=-.03+(this.perk||0)*.42+.10*this.walk+.022*this.walk*Math.cos(this.clock*TAU*2+.6)-.13*this.crouch+this.lift;
    for(let i=0;i<=CHEST;i++) p[i].ty=wide(p[i],i>=TAIL?.75:.1); { let tip=true; for(let i=0;i<TAIL;i++){ if(p[i].ty>-.8){ tip=false; continue; } if(!tip) p[i].ty=0; else { t4.lerpVectors(p[i],p[i+1],.75); const y=gy(t4); if(y>-.8) p[i].ty=Math.max(y,0); } } } // 끝에서부터 공중에 뜬 마디만 늘어뜨린다
    const rise=.20*this.walk*(1-(this.wall||0))*(this.folds||this.perch?0:1)*(1-this.crouch); { const y=damp(C.y,base+rise+Math.max(C.ty,-.3),14,dt); C.y=air<.02?clamp(y,C.y-9*dt,C.y+7*dt):y; } // 걸을 때 앞다리를 세워 가슴을 엉덩이보다 높게 든다
    for(let i=CHEST-1;i>=0;i--){ const L=Math.abs(CH[i+1][0]-CH[i][0]),slope=i>=TAIL?.25:.8; let y=i>=TAIL?base+rise*(i-TAIL)/(CHEST-TAIL)+Math.max(p[i].ty,-.12):p[i].ty+(i<4?.02:0)+air*(.9-.12*Math.abs(i-3)); y=clamp(y,p[i+1].y-L*slope,p[i+1].y+L*slope); p[i].y=damp(p[i].y,y,i>=TAIL?14:9,dt); }
    // 턱이 바닥을 파고들지 않게: 주둥이와 턱 밑의 받침 높이를 보고 고개를 든다
    if(air<.3){ let need=-9; for(const [r,j] of [[3.3,.58],[2.3,.74],[1.2,.84]]){ t4.set(p[HEAD].x+Math.cos(ha)*r,0,p[HEAD].z-Math.sin(ha)*r); const g=wide(t4,r>3?.25:.6); for(const l of this.legs) if(l.n===CHEST&&!this.folds){ const q=Math.hypot(l.f.x-t4.x,l.f.z-t4.z); if(q<2.0) need=Math.max(need,Math.asin(clamp((gy(l.f)+(.52+l.fy*.6)*smooth((2.0-q)/.5)+j+.05-(CH[HEAD][1]+C.y))/(r+1.0),-.9,.6))); } if(g>-1.5) need=Math.max(need,Math.asin(clamp((g+j+.05-(CH[HEAD][1]+C.y))/(r+1.0),-.9,.75))); } this.chin=damp(this.chin??need,need,need>(this.chin??-9)?22:7,dt); lk.p=Math.max(lk.p,this.chin); }
    const hy=Math.sin(lk.p); p[NECK].y=C.y+hy*.35+.03; p[HEAD].y=C.y+hy*.85+.06*this.lift;
    // 3. 뼈에 옮기기 + 걸을 때 몸통 S자, 꼬리 물결
    // 뒷발을 내디딜 때 그쪽 골반이 앞으로 돌고 어깨는 반대로 돈다. 등은 두 마디점 사이의 정상파, 꼬리는 골반의 흔들림이 뒤로 번진다
    const wk=this.walk*(1-air),TP=.38*wk*this.wc,TS=.31*wk*this.fc,B=this.bones,pos=[],LT=CH[CHEST][0]-CH[TAIL][0],lats=[]; { let q=0; for(let i=TAIL-1;i>=0;i--){ const n=TAIL-i,a=n*.52; q+=(CH[i+1][0]-CH[i][0])*(.37*wk*(this.wc*Math.cos(a)+this.ws*Math.sin(a))*(.92+.03*n)); lats[i]=q; } }
    for(let i=0;i<15;i++){ const yaw=i>NECK?0:this.nodeYaw(i); let lat=0;
      if(i<TAIL) lat=lats[i]+Math.sin(T0*1.05-(TAIL-i)*.45)*.035*(TAIL-i)*(.35+this.wag*1.9)*(1-Math.min(1,wk*1.2));
      else if(i<=CHEST){ const u=(i-TAIL)/(CHEST-TAIL); lat=-LT*(TP*(u*u*u-2*u*u+u)+TS*(u*u*u-u*u)); } else if(i===NECK) lat=-TS*.75;
      if(i<TAIL&&this.wag) lat+=Math.sin(T0*9-(TAIL-i)*.7)*.09*(TAIL-i)*this.wag;
      (pos[i]??=V()).set(p[i].x+Math.sin(yaw)*lat,p[i].y,p[i].z+Math.cos(yaw)*lat); }
    const roll=.055*wk*this.ws;
    for(let i=0;i<HEAD;i++){ const a=pos[Math.max(0,i-1)],b=pos[i+1],d=t1.subVectors(b,a),yw=Math.atan2(-d.z,d.x),ra=CH[Math.max(0,i-1)],rb=CH[i+1];
      const pit=Math.atan2(d.y,Math.hypot(d.x,d.z)); B[i].quaternion.setFromAxisAngle(Y,yw).multiply(q1.setFromAxisAngle(Z,pit)).multiply(q2.setFromAxisAngle(X,i>=TAIL&&i<=CHEST?roll*((i-10)/2):0));
      B[i].position.set(pos[i].x,CH[i][1]+pos[i].y,pos[i].z); if(this.folds){ const f=this.fold(B[i].position); if(f) B[i].quaternion.premultiply(q3.setFromAxisAngle(Z,f)); } if(i>=TAIL&&i<=CHEST){ const s=1+br*(i===10||i===11?1.6:1); const f=1+this.plump*(i===TAIL||i===CHEST?.5:1); B[i].scale.set(1,s*(1+(f-1)*.5),(1+br*1.3)*f); } }
    B[HEAD].quaternion.setFromAxisAngle(Y,ha).multiply(q1.setFromAxisAngle(Z,lk.p*.9)).multiply(q2.setFromAxisAngle(X,lk.r)); B[HEAD].position.set(pos[HEAD].x,CH[HEAD][1]+pos[HEAD].y,pos[HEAD].z);
    if(this.folds){ const x=B[HEAD].position.x,up=this.folds.some(f=>f.a>0&&Math.abs(f.e-x-1.5)<5),f=bend(this.folds,this.fback,x+(up?2.7:-.2)*Math.cos(ha),2.3,{}).a; this.fold(B[HEAD].position); if(f) B[HEAD].quaternion.premultiply(q3.setFromAxisAngle(Z,f)); } // 안쪽 모서리에서는 고개를 먼저 든다
    // 턱: 조형은 입을 벌린 상태라 닫는 쪽으로 돌린다. 목 밑은 숨 쉴 때 파르르 떨린다
    this.mouth=damp(this.mouth,this.mouthT,22,dt); const J=t2.copy(this.rest[JAW]).sub(this.rest[HEAD]).applyQuaternion(B[HEAD].quaternion).add(B[HEAD].position); B[JAW].position.copy(J);
    const gul=Math.max(0,Math.sin(T0*8.5))*Math.max(0,Math.sin(T0*.7))*.012*this.breath; B[JAW].quaternion.copy(B[HEAD].quaternion).multiply(q1.setFromAxisAngle(Z,this.m.open*(1.0-this.mouth*1.9)-gul));
    // 4. 발: 땅에 붙어 있다가 몸이 멀어지면 한 걸음 옮긴다
    let nb=0; for(const l of this.legs) if(l.t<1) nb++; const Tst=moving?DF/fq:0,dir=clamp(sp/Math.max(go,.01),-1,1),
      reach=l=>{ const S=t4.copy(l.S).sub(this.rest[l.n]).applyQuaternion(B[l.n].quaternion).add(pos[l.n]); return Math.hypot(S.x-l.f.x,S.z-l.f.z)/(l.a+l.c); };
    // 발이 디딜 자리: 다음에 땅을 딛고 있을 시간의 한가운데에 몸이 와 있을 곳. 그래서 앞으로 반 보폭 뻗어 딛는다
    const land=(l,left,o)=>{ this.home(l,o); if(!moving) return o; const t=left+Tst*.5,yaw=l.n===CHEST?this.h:this.nodeYaw(TAIL),a=clamp(this.turn*t,-.9,.9)*(l.n===CHEST?1:.4); o.sub(C).applyAxisAngle(Y,a).add(C); const k=clamp(sp*left,-2,3)+clamp(sp*Tst*.5,-1.9,1.9); o.x+=Math.cos(yaw+a*.5)*k; o.z-=Math.sin(yaw+a*.5)*k; o.x-=Math.sin(this.h)*this.turn*(l.n===CHEST?1.25:.2)*t; o.z-=Math.cos(this.h)*this.turn*(l.n===CHEST?1.25:.2)*t; o.y=0; return o; };
    let fix=null; if(!moving&&this.still>.25&&nb<1&&air<=.02){ let be=1; for(const l of this.legs) if(l.t>=1){ this.home(l,t3); this.spot(l,t3); const yw=l.n===CHEST?this.h:this.nodeYaw(TAIL),e=Math.max(l.f.distanceTo(t3)/1.75,Math.abs(wrap(l.yaw-yw-l.jy))/.75,reach(l)/.97,this.perch?0:.75+this.deep(l,l.f)*.7); if(e>be){ be=e; fix=l; } }
      this.cool=(this.cool||0)-dt; if(!fix&&!this.perch&&this.cool<0) for(const l of this.legs){ const q=this.legs.find(q=>q!==l&&q.s===l.s); if(l.n===CHEST&&l.f.distanceTo(q.f)<2.75){ fix=l; this.cool=1.5; this.roll(l,.2); l.jx=Math.max(l.jx,.3); } }
      if(!fix&&(this.fid-=dt)<0){ fix=this.legs[Math.random()*4|0]; this.fid=Math.random()<.25?.6:6+Math.random()*16; if(!this.perch) this.roll(fix,1); } } // 가만히 있을 때도 가끔 발 하나를 고쳐 짚는다
    for(const l of this.legs){
      const n=B[l.n],yaw=l.n===CHEST?this.h:this.nodeYaw(TAIL); this.home(l,t3);
      if(air>.02){ // 공중: 앞발은 앞으로 뻗고 뒷발은 뒤로 흘린다
        const r=this.rest[l.n],fr=l.n===CHEST; // 차고 나갈 때 뒷다리를 쭉 뻗고, 공중에서 네 다리를 접었다가, 내려앉기 전에 앞으로 뻗는다
        const at=this.airT||0,kick=1-smooth((at-.12)/.25),reachK=smooth((at-.55)/.33),tuck=(1-kick)*(1-reachK); t4.set(l.W.x-r.x+(fr?kick*.2-tuck*1.0+reachK*1.2:-kick*2.2+tuck*.5+reachK*.5),0,l.W.z*(fr?.62+.24*reachK:.60+.26*reachK)); l.airY=fr?tuck*.45+reachK*.1:tuck*.5; t4.applyAxisAngle(Y,yaw).add(t1.set(p[l.n].x,0,p[l.n].z)); t4.lerp(t3,1-air); l.f.lerp(t4,1-Math.exp(-22*dt)); l.fy=damp(l.fy,(.25+l.airY)*air,14,dt); l.t=1; l.yaw=damp(l.yaw,yaw,14,dt); l.pitch=0; l.curl=damp(l.curl||0,.5*tuck,12,dt); }
      else { const cl=frac(this.clock+l.o),pair=this.legs.find(q=>q!==l&&q.n===l.n);
        if(l.t>=1&&(l===fix||moving&&(cl>=DF&&cl<.96||nb<2&&pair.t>=1&&(cl>DF*.5&&reach(l)>.965||!this.perch&&(l.cd=(l.cd||0)-dt)<0&&this.deep(l,l.f)>.35)||nb<3&&!this.perch&&l.cd<0&&this.deep(l,l.f)>.9))){ l.t=0; nb++; l.cd=.35; if(l!==fix) this.roll(l,.3); l.from.copy(l.f); l.y0=l.yaw; l.dur=l===fix?.34:clamp((cl>=DF?1-cl:1-DF)/fq,.14,.5); }
        if(l.t<1){ l.t=Math.min(1,l.t+dt/l.dur); land(l,l.dur*(1-l.t),l.to); this.spot(l,l.to); const lt0=clamp((l.t-.15)/.85,0,1),e=smooth(lt0),a=Math.sin(lt0*Math.PI); l.curl=.92*smooth(l.t/.2)*(1-smooth((l.t-.55)/.36)); l.f.lerpVectors(l.from,l.to,e); l.f.addScaledVector(t1.set(Math.sin(yaw),0,Math.cos(yaw)),a*.05*l.s); l.yaw=l.y0+wrap(yaw+l.jy+clamp(this.turn*.2,-.3,.3)-l.y0)*e; l.fy=Math.sin(Math.pow(lt0,.85)*Math.PI)*(.60+.03*go); l.pitch=a*.26; l.peel=Math.sin(Math.min(1,l.t*1.25)*Math.PI)*.30; if(l.t>=1) this.onStep?.(l); }
        else { const up=l===this.paw?1:0; l.fy=damp(l.fy,up*.62,up?6:14,dt); l.pitch=0; l.peel=damp(l.peel||0,up*.55,7,dt); l.curl=damp(l.curl||0,up*(.55+.25*Math.sin(T0*1.3)),6,dt); }
        // 발바닥을 받침 기울기에 맞추고, 발가락 폭 안에서 가장 높은 곳에 얹는다
        const s=.55,at=(x,z)=>{ t4.set(l.f.x+x,0,l.f.z+z); return gy(t4); },c0=gy(l.f); let a=at(s,0),b=at(-s,0),c=at(0,s),d=at(0,-s); const ok=v=>v<c0-.8?c0:v; a=ok(a);b=ok(b);c=ok(c);d=ok(d); let G=Math.max(c0,(a+b)/2,(c+d)/2)+.02; if(G<-1.2&&c0<-1.2) G=-.35;
        l.gy=damp(l.gy??G,G,25,dt); (l.nm??=V(0,1,0)).lerp(t4.set(clamp((b-a)/(2*s),-.7,.7),1,clamp((d-c)/(2*s),-.7,.7)).normalize(),1-Math.exp(-18*dt)).normalize(); }
      // 두 마디 IK
      const S=t1.copy(l.S).sub(this.rest[l.n]); S.x+=.2*wk*Math.cos(TAU*(this.clock+l.o))*(l.n===CHEST?1:.4); S.applyQuaternion(n.quaternion).add(n.position); const W=t2.set(l.f.x,l.W.y+l.fy+(air>.02?0:(l.gy||0)),l.f.z); let wf=0,bf0=0; if(this.folds){ bf0=bend(this.folds,this.fback,p[l.n].x,2.3,{}).a; wf=this.fold(W,.25); }
      let D=t3.subVectors(W,S),dl=D.length(); const mx=(l.a+l.c)*.985; if(dl>mx){ D.multiplyScalar(mx/dl); W.addVectors(S,D); dl=mx; } dl=Math.max(dl,Math.abs(l.a-l.c)+.15); D.normalize();
      const x=(l.a*l.a-l.c*l.c+dl*dl)/(2*dl),h=Math.sqrt(Math.max(0,l.a*l.a-x*x)); const sh=clamp(.88-dl/mx,0,.6),pole=t4.set((l.n===CHEST?-.75:.85)*(1-sh),.62-sh*.75,(.42+sh*2.6)*l.s).applyAxisAngle(Y,yaw); if(this.perch&&l.n===CHEST&&wf<-.5) pole.set(.62,.78,.35*l.s).applyAxisAngle(Y,yaw); else if(bf0) pole.applyAxisAngle(Z,bf0); pole.addScaledVector(D,-pole.dot(D)).normalize();
      const Ex=S.x+D.x*x+pole.x*h,Ey=S.y+D.y*x+pole.y*h,Ez=S.z+D.z*x+pole.z*h; q1.setFromAxisAngle(Y,yaw); if(bf0) q1.premultiply(q3.setFromAxisAngle(Z,bf0));
      const bu=B[l.b],bf=B[l.b+1],bw=B[l.b+2]; bu.position.copy(S); bf.position.set(Ex,Ey,Ez); bw.position.copy(W);
      const r1=t3.copy(l.d1).applyQuaternion(q1); q2.setFromUnitVectors(r1,t4.set(Ex-S.x,Ey-S.y,Ez-S.z).normalize()); bu.quaternion.multiplyQuaternions(q2,q1);
      const r2=t3.copy(l.d2).applyQuaternion(q1); q2.setFromUnitVectors(r2,t4.set(W.x-Ex,W.y-Ey,W.z-Ez).normalize()); bf.quaternion.multiplyQuaternions(q2,q1);
      bw.quaternion.setFromAxisAngle(Y,l.yaw); if(l.nm&&air<.02) bw.quaternion.premultiply(q3.setFromUnitVectors(Y,l.nm)); bw.quaternion.multiply(q2.setFromAxisAngle(X,(l.pitch||0)*l.s)); if(l.peel) bw.quaternion.multiply(q2.setFromAxisAngle(Z,l.peel*(l.n===CHEST?.8:-.7))); if(wf) bw.quaternion.premultiply(q3.setFromAxisAngle(Z,wf)); if(air>.02) bw.quaternion.multiply(q2.setFromAxisAngle(Z,air*(l.n===CHEST?.5:-.5)));
    }
    // 관성 잇기: 면이 바뀌거나 접힘이 풀려 뼈가 한 프레임에 튀면, 튄 만큼을 오차로 안고 시작해 0.3초에 걸쳐 녹인다
    { const fq=this.frame.quaternion,I=this._in??=this.bones.map(()=>({p:V(),q:Q(),o:V(),r:Q(),on:false})); this.frame.updateMatrix(); const ok=this._inT&&air<.02&&!this.noCut; let hit=false;
      if(ok) for(let i=0;i<15;i++){ t1.copy(B[i].position).applyMatrix4(this.frame.matrix).add(I[i].on?t2.copy(I[i].o):t2.set(0,0,0)); if(t1.distanceTo(I[i].p)>(i<5?1.0:.55)){ hit=true; break; } }
      const k=Math.exp(-8.5*dt); for(let i=0;i<B.length;i++){ const b=B[i],s=I[i]; t1.copy(b.position).applyMatrix4(this.frame.matrix); q1.multiplyQuaternions(fq,b.quaternion); if(air>.02||!this._inT){ s.on=false; } else if(hit){ s.o.subVectors(s.p,t1); s.r.copy(q1).invert().premultiply(s.q); s.on=s.o.length()<14; } else if(s.on){ s.o.multiplyScalar(k); s.r.slerp(q2.set(0,0,0,1),1-k); if(s.o.lengthSq()<1e-5) s.on=false; }
        if(s.on){ t1.add(s.o); q1.premultiply(s.r); (this._im??=new T.Matrix4()).copy(this.frame.matrix).invert(); b.position.copy(t1).applyMatrix4(this._im); b.quaternion.copy(fq).invert().multiply(q1); } s.p.copy(t1); s.q.copy(q1); } this._inT=true; }
    this.uni.curl.value.set(...this.legs.map(l=>l.curl||0));
    // 5. 눈과 혀
    this.pupil=damp(this.pupil,this.pupilT,3,dt); this.eyes.forEach((e,i)=>{ e.u.pupil.value=this.pupil; const g=e.u.gaze.value; g.x=damp(g.x,clamp((lt.y-lk.y)*(i?-.2:.2),-.1,.1)+Math.sin(T0*.6+i)*.015,14,dt); g.y=damp(g.y,clamp((lt.p-lk.p)*.3,-.08,.08),14,dt); });
    this.drawTongue();
    this.frame.scale.setScalar(this.scale); this.frame.updateMatrixWorld(true);
  }
  // 분무 뒤 머리 위에 맺히는 물방울
  dew(k){ if(k===this._dew) return; this._dew=k; if(!this.drops){ if(!k) return; const P=this.body.geometry.attributes.position,N=this.body.geometry.attributes.normal,L=[],h=this.rest[HEAD]; for(let i=7;i<P.count&&L.length<46;i+=61){ const x=P.getX(i),y=P.getY(i),z=P.getZ(i); if(x>h.x+.1&&x<h.x+3.2&&N.getY(i)>.72&&Math.abs(z)<1.05&&y>1.2) L.push([x-h.x,y-h.y,z,.022+.05*Math.random()**2.2]); }
      this.dl=L; this.drops=new T.InstancedMesh(new T.SphereGeometry(1,12,9),new T.MeshPhysicalMaterial({color:0xffffff,transparent:true,opacity:.34,roughness:.02,clearcoat:1,envMapIntensity:2.6,depthWrite:false}),L.length); this.drops.frustumCulled=false; this.bones[HEAD].add(this.drops); }
    const M=new T.Matrix4(); this.dl.forEach((d,i)=>{ const s=d[3]*smooth(k*1.6-i/this.dl.length*.6); M.makeScale(s,s*.75,s); M.setPosition(d[0],d[1]+s*.4,d[2]); this.drops.setMatrixAt(i,M); }); this.drops.instanceMatrix.needsUpdate=true; this.drops.visible=k>.02; }
  // 눈 표면의 한 점(머리 기준). a는 앞에서 뒤로, u는 아래에서 위로
  eyeAt(s,a,u,o=V()){ const e=this.eyes[s>0?0:1].e.position,r=this.m.eye[3]+.05,n=t1.set(.16,.30,.94*s).normalize(),up=t2.copy(Y).addScaledVector(n,-n.y).normalize(),fw=t3.crossVectors(up,n).multiplyScalar(s); return o.copy(n).addScaledVector(fw,-a).addScaledVector(up,u).normalize().multiplyScalar(r).add(e); }
  smear(k){ this.sm=k; this.blobs.forEach((o,i)=>{ const r=o.userData.r*clamp(k*1.6-i*.2,0,1); o.visible=r>.01; o.scale.set(r*.55,r,r*1.2); }); }
  // to: 머리 기준 좌표. side가 있으면 입 옆으로 나와 눈까지 말아 올린다
  drawTongue(){
    const e=this.tong.e; this.tongue.visible=e>.03; if(e<=.03) return;
    const o=V(1.6,-.33,0),to=this.tong.to,sd=this.tong.side||0,L=[],E=this.eyes[0].e.position; if(sd) o.set(E.x+.15,-.36,sd*.25); const c1=this.tong.up?V(3.1,-.42,0):sd?V(E.x+1.0,-.62,sd*(E.z+.35)):V(2.6,-.34,0),c2=this.tong.up?V(4.2,-.35,to.z):sd?V(to.x+.55,to.y-.45,to.z+sd*.42):V(lerp(o.x,to.x,.75),lerp(o.y,to.y,.6)+.05,to.z*.6);
    const at=t=>{ const u=1-t; return V().addScaledVector(o,u*u*u).addScaledVector(c1,3*u*u*t).addScaledVector(c2,3*u*t*t).addScaledVector(to,t*t*t); };
    const P=this.tongue.geometry.attributes.position,N=this.tongue.geometry.attributes.normal; let k=0;
    for(let i=0;i<=this.tN;i++){ const f=i/this.tN,c=at(f*e),d=at(Math.min(1,f*e+.02)).sub(at(Math.max(0,f*e-.02))).normalize(); const sideV=V().crossVectors(d,sd?V(.16,.30,.94*sd).lerp(Y,1-smooth(f*1.6)):Y).normalize(),upV=V().crossVectors(sideV,d);
      const cap=Math.sqrt(Math.max(0,1-Math.pow(Math.max(0,(f-.80)/.20),2.4))),w=(.17+.13*smooth((f-.45)/.4))*cap+.001,h=(.085+.035*smooth((f-.5)/.4))*cap+.001,gr=.45*h*smooth((f-.35)/.3);
      for(let j=0;j<this.tR;j++){ const a=j/this.tR*Math.PI*2,x=Math.cos(a),y=Math.sin(a),H=y*h-gr*Math.exp(-x*x*9)*(y>0?1:0); P.setXYZ(k,c.x+sideV.x*x*w+upV.x*H,c.y+sideV.y*x*w+upV.y*H,c.z+sideV.z*x*w+upV.z*H); N.setXYZ(k,sideV.x*x*.4+upV.x*y,sideV.y*x*.4+upV.y*y,sideV.z*x*.4+upV.z*y); k++; } }
    P.needsUpdate=N.needsUpdate=true;
  }
}
