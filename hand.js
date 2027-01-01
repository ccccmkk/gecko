// 핸들링용 손: 공개 손 모델(MIT)을 손바닥 편 자세로 구운 것 + 니트 소매. 위에서 본 높이 격자로 발 디딜 곳을 안다
import * as T from 'three';
import {clamp,smooth} from './gecko.js';
import {canvas} from './world.js';
let hold; const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export const loadHand=()=>hold??=(async()=>{
  const [J,B,a,n]=await Promise.all([fetch('hand.json?v=1').then(r=>r.json()),fetch('hand.bin?v=1').then(r=>r.arrayBuffer()),...['hand.webp','hand_n.webp'].map(f=>new T.TextureLoader().loadAsync(f+'?v=1'))]);
  a.colorSpace=T.SRGBColorSpace; for(const t of [a,n]){ t.flipY=false; t.anisotropy=8; } let o=0; const at=(C,k)=>{ const r=new C(B,o,k); o+=Math.ceil(r.byteLength/4)*4; return r; },q=at(Uint16Array,J.n*3),uv=at(Uint16Array,J.n*2),no=at(Int16Array,J.n*3),ix=at(Uint16Array,J.f*3),[x0,z0,C,nx,nz]=J.g,H=at(Int8Array,nx*nz);
  const p=new Float32Array(q.length); for(let i=0;i<q.length;i++) p[i]=J.lo[i%3]+(J.hi[i%3]-J.lo[i%3])*q[i]/65535;
  const geo=new T.BufferGeometry(); geo.setAttribute('position',new T.BufferAttribute(p,3)); geo.setAttribute('uv',new T.BufferAttribute(uv,2,true)); geo.setAttribute('normal',new T.BufferAttribute(no,3,true)); geo.setIndex(new T.BufferAttribute(ix,1));
  const skin=new T.MeshPhysicalMaterial({map:a,normalMap:n,normalMapType:T.ObjectSpaceNormalMap,roughness:.56,sheen:.35,sheenRoughness:.5,sheenColor:new T.Color(0xff9a80),clearcoat:.06,clearcoatRoughness:.5});
  // 살빛: 그늘 경계가 붉게 번지고, 손가락 가장자리로 빛이 비친다
  skin.onBeforeCompile=s=>{ s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`float rim=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.5); float lit=dot(outgoingLight,vec3(.33)); outgoingLight+=diffuseColor.rgb*vec3(.55,.13,.07)*(rim*.35+.10*smoothstep(.45,.05,lit))*min(1.,lit*2.+.12);\n#include <opaque_fragment>`); };
  // 소매: 골지 니트
  const rib=canvas(256,(g,N)=>{ const d=g.createImageData(N,N); for(let y=0;y<N;y++) for(let x=0;x<N;x++){ const u=x/N*16%1,w=Math.abs(u-.5)*2,v=(y/N*26+(.5-Math.abs(u-.5))*1.1)%1,k=(1-w*w)*.72+.28*Math.sin(v*Math.PI)*(1-w*.5)+(Math.random()-.5)*.07; d.data.set([k*255,k*255,k*255,255],(y*N+x)*4); } g.putImageData(d,0,0); }); rib.repeat.set(3,5);
  const col=rib.clone(); col.needsUpdate=true; const cloth=new T.MeshStandardMaterial({color:0x59627a,map:col,bumpMap:rib,bumpScale:2.2,roughness:.95}),sl=(()=>{ const P=[],U=[],I=[],R=72,L=46,zs=[]; for(let j=0;j<=L;j++) zs.push(j);
    for(const j of zs){ const t=j/L,z=j<3?6.6-.12*j*(j<1?0:-1):6.3+Math.pow((j-3)/(L-3),1.15)*40, fold=Math.sin(z*1.9+Math.sin(z*.7)*1.4)*.11*smooth((z-9)/5),r=(j===0?2.5:j===1?2.86:j===2?3.02:3.05+.045*(z-6))+fold; for(let i=0;i<=R;i++){ const a=i/R*Math.PI*2,w=1+.03*Math.sin(a*3+z*.5); P.push(.8+Math.cos(a)*r*1.10*w,.55+Math.sin(a)*r*.82*w-(z-6)*.02,z); U.push(i/R,(z-6)/12); } }
    for(let j=0;j<L;j++) for(let i=0;i<R;i++){ const k=j*(R+1)+i; I.push(k,k+1,k+R+1,k+1,k+R+2,k+R+1); } const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(P,3)); g.setAttribute('uv',new T.Float32BufferAttribute(U,2)); g.setIndex(I); g.computeVertexNormals(); return g; })(); cloth.side=T.DoubleSide;
  const make=m=>{ const g=new T.Group(),k=new T.Group(); for(const [q,w] of [[geo,skin],[sl,cloth]]){ const o=new T.Mesh(q,w); o.castShadow=o.receiveShadow=true; k.add(o); } k.scale.x=m; g.add(k); g.userData.m=m; return g; };
  // 손 좌표 (x,z)의 윗면 높이. 없으면 -9
  const raw=(x,z)=>{ const i=Math.round((x-x0)/C-.5),j=Math.round((z-z0)/C-.5); if(i<0||j<0||i>=nx||j>=nz) return -9; const h=H[j*nx+i]; return h<-120?-9:h/25; };
  const height=(x,z)=>{ if(z>6.4){ const u=(x-.8)/((3.05+.045*(z-6))*1.1); return Math.abs(u)<.96?.55+Math.sqrt(1-u*u)*(3.05+.045*(z-6))*.82-(z-6)*.02:-9; } const u=(x-x0)/C-.5,v=(z-z0)/C-.5,i=Math.floor(u),j=Math.floor(v),f=u-i,g=v-j; let s=0,w=0; for(const [a,b,k] of [[0,0,(1-f)*(1-g)],[1,0,f*(1-g)],[0,1,(1-f)*g],[1,1,f*g]]){ const a_=i+a,b_=j+b; if(a_<0||b_<0||a_>=nx||b_>=nz) continue; const h=H[b_*nx+a_]; if(h>-120){ s+=h/25*k; w+=k; } } return w>.35?s/w:-9; };
  return {right:make(1),left:make(-1),height,raw,skin,cloth}; })();
