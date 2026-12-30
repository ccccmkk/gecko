// Poly Haven(CC0) 스캔 모델을 폰에서 돌 크기로 줄여 nature/nature.bin 하나에 담는다
// 사용: node tools/nature_bake.mjs <받아 둔 폴더> <meshoptimizer 경로>
import fs from 'fs'; import path from 'path'; import {pathToFileURL} from 'url';
const [,,SRC,MO]=process.argv,{MeshoptSimplifier:S,MeshoptEncoder:E}=await import(pathToFileURL(path.resolve(MO,'index.js')).href); await S.ready; await E.ready;
const WANT={ // 이름: [모델, 노드 조각, 목표 삼각형]
  fernA:['fern_02','fern_02_b',2400],fernB:['fern_02','fern_02_c',2300],fernC:['fern_02','fern_02_a',800],fernD:['fern_02','fern_02_d',820],
  calA:['calathea_orbifolia_01','_d',1800],calB:['calathea_orbifolia_01','_e',2000],calC:['calathea_orbifolia_01','_b',3450],
  weedA:['weed_plant_02','_c_',1300],weedB:['weed_plant_02','_d_',1200],weedC:['weed_plant_02','_e_',1200],
  netA:['nettle_plant','small_a',1500],netB:['nettle_plant','small_b',900],netC:['nettle_plant','medium_b',2200],
  perA:['periwinkle_plant','_06_',1100],perB:['periwinkle_plant','_05_',1700],
  graA:['grass_medium_02','_a',714],graB:['grass_medium_02','_b',1100],graC:['grass_medium_02','_c',1215],
  sorA:['shrub_sorrel_01','_a',353],sorB:['shrub_sorrel_01','_b',414],sorC:['shrub_sorrel_01','_d',700],sorD:['shrub_sorrel_01','_h',71],sorE:['shrub_sorrel_01','_j',67],
  mosA:['moss_01','_a_LOD0',24],mosB:['moss_01','_c_',24],mosC:['moss_01','_e_',20],mosD:['moss_01','_h_',6],mosE:['moss_01','_j_',8],
  rokA:['rock_moss_set_02','rock08',2600],rokB:['rock_moss_set_02','rock09',2600],rokC:['rock_moss_set_02','rock12',3200],
  barA:['bark_debris_01','_a',4200],barB:['bark_debris_01','_b',4200],braA:['dry_branches_medium_01','_a',2600],braB:['dry_branches_medium_01','_b',1800]};
const out=[],meta={}; let off=0; const put=b=>{ const p=(4-b.length%4)%4,o=off; out.push(b,Buffer.alloc(p)); off+=b.length+p; return [o,b.length]; };
let tot=0; for(const k in WANT){ const [a,part,T]=WANT[k],g=JSON.parse(fs.readFileSync(`${SRC}/${a}/${a}.gltf`)),bins=g.buffers.map(b=>fs.readFileSync(`${SRC}/${a}/${b.uri}`));
  const cand=g.nodes.filter(n=>n.mesh!==undefined&&(n.name.endsWith(part)||n.name.includes(part))).sort((x,y)=>x.name.length-y.name.length),n=cand[0]; if(!n) throw Error(k);
  const pr=g.meshes[n.mesh].primitives[0],rd=i=>{ const c=g.accessors[i],v=g.bufferViews[c.bufferView],N={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[c.type],A={5126:Float32Array,5125:Uint32Array,5123:Uint16Array}[c.componentType],o=(v.byteOffset||0)+(c.byteOffset||0),st=v.byteStride||N*A.BYTES_PER_ELEMENT,b=bins[v.buffer],r=new A(c.count*N); for(let j=0;j<c.count;j++) for(let q=0;q<N;q++) r[j*N+q]=A===Float32Array?b.readFloatLE(o+j*st+q*4):A===Uint32Array?b.readUInt32LE(o+j*st+q*4):b.readUInt16LE(o+j*st+q*2); return r; };
  const P=rd(pr.attributes.POSITION),N=rd(pr.attributes.NORMAL),U=rd(pr.attributes.TEXCOORD_0); let I=Uint32Array.from(rd(pr.indices)); const sc=(n.scale?.[0]||1)*100; for(let i=0;i<P.length;i++) P[i]*=sc; // 1 = 1cm
  if(I.length/3>T*1.05){ let [q,e]=S.simplify(I,P,3,T*3,.2,[]); if(q.length>T*3.6) [q,e]=S.simplifySloppy(I,P,3,null,T*3,.5); I=q; }
  const [rm,cnt]=S.compactMesh(I); const p2=new Float32Array(cnt*3),n2=new Int8Array(cnt*4),u2=new Float32Array(cnt*2); rm.forEach((d,s)=>{ if(d===0xffffffff) return; for(let q=0;q<3;q++){ p2[d*3+q]=P[s*3+q]; n2[d*4+q]=Math.round(N[s*3+q]*127); } u2[d*2]=U[s*2]; u2[d*2+1]=U[s*2+1]; });
  const box=(A,s)=>{ const lo=Array(s).fill(1e9),hi=Array(s).fill(-1e9); for(let i=0;i<A.length;i++){ lo[i%s]=Math.min(lo[i%s],A[i]); hi[i%s]=Math.max(hi[i%s],A[i]); } return [lo,hi]; },qz=(A,s,[lo,hi])=>Uint16Array.from(A,(v,i)=>Math.round((v-lo[i%s])/((hi[i%s]-lo[i%s])||1)*65535));
  const pb=box(p2,3),ub=box(u2,2),B=x=>Buffer.from(x.buffer,x.byteOffset,x.byteLength); if(cnt>65535) throw Error('big '+k); tot+=I.length/3;
  meta[k]={t:a,n:cnt,p:put(B(qz(p2,3,pb))),b:pb.map(v=>v.map(x=>+x.toFixed(4))),v:put(B(n2)),u:put(B(qz(u2,2,ub))),ub:ub.map(v=>v.map(x=>+x.toFixed(5))),i:put(B(Uint16Array.from(I)))}; console.log(k,n.name,I.length/3,cnt,pb.map(v=>v.map(x=>x.toFixed(0)).join())); }
fs.writeFileSync('nature/nature.bin',Buffer.concat(out)); fs.writeFileSync('nature/nature.json',JSON.stringify(meta)); console.log(off,tot);
