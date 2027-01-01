// 핸들링: 내 손이 들어와 기다리면 개코가 스스로 올라타고, 사육장 앞으로 나와 손에서 손으로 건너다닌다
import * as T from 'three';
import {clamp,smooth,damp} from './gecko.js';
import {PATCH,EXTRA,toPatch} from './world.js';
import {loadHand} from './hand.js';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),rnd=(a,b)=>a+Math.random()*(b-a),Y=V(0,1,0),ss=x=>{ x=clamp(x,0,1); return x*x*x*(x*(x*6-15)+10); };
const SX=3.8; // 두 손을 모았을 때 가운데에서 손까지
const HP=PATCH.hand={id:'hand',ko:'손',o:V(),u:V(1,0,0),v:V(0,0,1),n:V(0,1,0),b:[3,6,-5,3],flat:true};
export class Handle{
  constructor(G,B,scene,fx){ Object.assign(this,{G,B,scene,fx}); this.state='off'; this.root=new T.Group(); this.root.visible=false; scene.add(this.root); this.t=0; this.drag=V(); this.dv=V(); this.tilt=V(); this.sway=0; this.side=1; this.off={1:1,[-1]:1}; this.want={1:0,[-1]:0}; this.age=0; this.cam=0; this.M0=new T.Matrix4(); this._l=V(); }
  get on(){ return this.state!=='off'; }
  get held(){ return this.state==='lift'||this.state==='hold'||this.state==='back'; }
  async load(){ if(this.h) return; this.h=await loadHand(); this.hands={1:this.h.right,[-1]:this.h.left}; for(const s of [1,-1]) this.root.add(this.hands[s]); }
  // 월드 좌표 아래에 손이 있으면 손 윗면 높이(뿌리 평면 기준), 없으면 -9
  top(x,y,z){ const l=this.root.worldToLocal(this._l.set(x,y,z)); let m=-9; for(const s of [1,-1]){ if(this.off[s]>.02) continue; const h=this.h.height((l.x-s*SX)*s,l.z); if(h>m) m=h; } if(m<-8&&this.off[1]<.02&&this.off[-1]<.02&&Math.abs(l.x)<1.3&&l.z>-9&&l.z<6){ const a=this.h.height(1.5-SX,l.z),b=this.h.height(1.5-SX,l.z+.5); m=Math.max(a,b)>-8?Math.max(a,b)-.25:-9; } return m; } // 맞댄 두 손 사이는 살이 맞닿아 있다
  tip(s){ return V(s*SX+s*.8,0,-11.2); } // 손끝(뿌리 좌표)
  // 손끝을 K에 대고 방향 d로 팔이 뻗게 뿌리 자세를 정한다
  pose(K,ps,s){ const q=new T.Quaternion().setFromAxisAngle(Y,ps); return {p:K.clone().sub(this.tip(s).applyQuaternion(q)),q}; }
  // 개코가 있는 면에서 손을 댈 자리
  spot(id,x,c0){ const P=PATCH[id],y=P.o.y,c=c0||(x<(P.b[0]+P.b[1])/2?1:-1),ps=c*(id==='swing'?.95:.61),d=V(Math.sin(ps),0,Math.cos(ps)),s=id==='rock'?V(clamp(x,1.2,5),y,-3.7):id==='shelf'?V(clamp(x,-9,0),y,-6.3):id==='swing'?V(-4,y,4.5):V(clamp(x,-3,9),y,5.3); return {id,ps,d,s,K:s.clone().addScaledVector(d,5.5)}; }
  async start(){ if(this.on) return; this.state='wait'; await this.load(); const B=this.B,me=this; this.side=1; this.want={1:1,[-1]:0}; this.off={1:0,[-1]:1}; this.age=0; this.drag.set(0,0,0); this.dv.set(0,0,0); this.tilt.set(0,0,0);
    this.hold={p:V(0,15.5,25),q:new T.Quaternion()}; this.state='call'; B.run('board',me.board()); }
  *board(){ const B=this.B,g=this.G; if(!['rock','shelf','floor','swing'].includes(B.patch.id)){ this.fx.say('손 쪽으로 내려오는 중'); yield* B.hurry(B.patch.id==='glass'?'floor':'shelf',-4,-6); } if(g.folds) yield* B.clear(3.4);
    const S=this.S=this.spot(B.patch.id,B.where[0],Math.sign(V(Math.cos(g.h),0,-Math.sin(g.h)).transformDirection(g.frame.matrixWorld).x)||1),a=this.pose(S.K,S.ps,1); this.rest=a; this.park=a.p.clone().addScaledVector(S.d,5); this.from={p:a.p.clone().addScaledVector(S.d,34).add(V(0,7,0)),q:a.q.clone()}; this.t=0; this.state='in'; this.root.position.copy(this.from.p); this.root.quaternion.copy(a.q); this.root.visible=true; EXTRA.f=(x,y,z)=>this.top(x,y,z);
    // 낯선 손을 먼저 본다. 친할수록 빨리 온다
    g.lookK=7; while(this.state==='in'){ g.lookAt=this.root.localToWorld(this.tip(1)); yield; } const shy=this.fx.shy(); yield* B.wait(rnd(.5,1.1)+shy*3);
    if(Math.random()<shy){ this.fx.say('낯선지 망설이네. 손을 가만히 두면 올라와'); B.crouchT=.9; yield* B.wait(rnd(1.6,2.8)); B.crouchT=0; }
    B.free=true; const s=S.s; if(g.chest().distanceTo(V(s.x,g.chest().y,s.z))>1.4) yield* B.stride(s,{speed:3,stop:1,max:9}); g.lookAt=null; yield* B.face(s.clone().addScaledVector(S.d,16),.2,6); this.t=0; this.state='slide'; while(this.state==='slide') yield; g.lookT.y=0; g.lookT.p=-.16; yield* B.wait(.3); yield* B.lick(2); yield* B.wait(rnd(.3,.7)); // 냄새를 핥아 보고
    const at=(x,z)=>this.root.localToWorld(V(x,0,z)); yield* B.stride(at(SX+.5,-6.5),{speed:3.1,stop:1,max:8,look:false,stalk:true}); yield* B.stride(at(SX+.2,.9),{speed:3.2,stop:1,max:9,look:false});
    yield* B.halt(); B.patch=HP; this.sync(); this.side=1; this.bounds(); g.lookT.p=.1; B.crouchT=.45; yield* B.wait(.5); this.fx.up(); this.state='lift'; this.t=0; this.base={p:this.root.position.clone(),q:this.root.quaternion.clone()}; this.mid=this.base.p.clone().addScaledVector(S.d,15).add(V(0,6,0));
    while(this.state==='lift'){ g.lookT.y=Math.sin(g.time*.8)*.3; yield; } B.crouchT=0; yield* B.gaze(); }
  bounds(){ const a=this.off[1]<.02,b=this.off[-1]<.02; HP.b=[b?-5.6:2.9,a?5.6:-2.9,-5.5,3.2]; }
  // 다른 손을 옆에 대준다 / 비어 있는 손은 거둔다
  swap(){ if(this.state!=='hold') return; const o=-this.side; if(this.B.kind==='cross') return; this.want[o]=1; this.clear=0; const B=this.B,g=this.G,me=this;
    B.run('cross',(function*(){ while(me.off[o]>.02){ g.lookAt=me.root.localToWorld(V(o*SX,2,0)); yield; } yield* B.wait(rnd(.5,1.6)); const at=(x,z)=>me.root.localToWorld(V(x,0,z)),z=Math.random()<.6?2.2:-3.5; B.free=true; yield* B.stride(at(o*2.6,clamp(z*.3,-1,1)),{speed:2.7,stop:1.1,max:8,look:false,stalk:true}); yield* B.stride(at(o*(SX+.3),z),{speed:2.7,stop:1,max:8,look:false,stalk:true}); g.lookAt=null; B.free=false; me.side=o; me.clear=1; yield* B.sniff(); yield* B.still(); })()); }
  near(s){ const g=this.G,l=V(); return [6,7,8,9,10,11,12].some(i=>{ g.bones[i].getWorldPosition(l); this.root.worldToLocal(l); return l.x*s>.3; })||g.legs.some(q=>{ g.bones[q.b+2].getWorldPosition(l); this.root.worldToLocal(l); return l.x*s>-.2; }); }
  home(){ if(this.state!=='hold'||this.B.busy) return false; const s=this.side; this.want[-s]=0; const me=this,B=this.B,g=this.G;
    B.run('unboard',(function*(){ g.lookT.p=.1; B.crouchT=.45; for(let t=0;me.near(-s)&&t<6;){ B.free=true; const t0=g.time; yield* B.stride(me.root.localToWorld(V(s*(SX+1),0,1)),{speed:2.6,stop:.8,max:3,look:false}); t+=g.time-t0+.1; yield* B.wait(.1); } while(me.off[-s]<.98) yield;
      const S=me.S={...me.spot('rock',s>0?3.6:2.4,s)}; const a=me.rest=me.pose(S.K,S.ps,s); me.base={p:me.root.position.clone(),q:me.root.quaternion.clone()}; me.mid=a.p.clone().addScaledVector(S.d,15).add(V(0,6,0)); me.t=0; me.state='back'; while(me.state==='back') yield; B.crouchT=0; yield* B.wait(rnd(.5,1.1));
      B.free=true; const F=S.d.clone().negate(),at=(x,z)=>me.root.localToWorld(V(x,0,z)); yield* B.stride(at(s*(SX+.5),-5),{speed:2.6,stop:1,max:9,look:false}); yield* B.stride(S.K.clone().addScaledVector(F,.8),{speed:2.6,stop:.9,max:8,look:false}); g.frame.updateMatrixWorld(); B.patch=PATCH.rock;
const to=V(S.ps>0?-1.2:7.2,PATCH.rock.o.y,-2.7); yield* B.stride(to,{speed:2.6,stop:1,max:8,look:false}); for(let t=0;me.touch()&&t<4;){ const t0=g.time; yield* B.stride(V(to.x+(S.ps>0?-4:4),to.y,-1.5),{speed:2.2,stop:2.6,max:1.4,look:false}); t+=g.time-t0+.1; yield; } me.t=0; me.state='out'; B.free=false; me.fx.down(); yield* B.sniff(); yield* B.still(); })()); return true; }
  // 손이 움직이면 그 위의 개코도 그대로 실려 간다
  sync(){ this.root.updateMatrixWorld(true); const e=this.root.matrixWorld.elements; HP.o.setFromMatrixPosition(this.root.matrixWorld); HP.u.set(e[0],e[1],e[2]); HP.n.set(e[4],e[5],e[6]); HP.v.set(e[8],e[9],e[10]); this.M0.copy(this.root.matrixWorld); }
  ride(){ this.root.updateMatrixWorld(true); this.G.noCut=this.B.patch===HP; if(!this.G.noCut) return; const d=new T.Matrix4().copy(this.M0).invert().premultiply(this.root.matrixWorld),f=this.G.frame,s=f.scale.x; f.scale.setScalar(1); f.updateMatrix(); f.matrix.premultiply(d); f.matrix.decompose(f.position,f.quaternion,V()); f.scale.setScalar(s); f.quaternion.normalize(); f.updateMatrixWorld(true); this.sync(); }
  step(dt){ if(!this.on||!this.h) return; this.sway+=dt; const r=this.root,g=this.G; this.t+=dt;
    for(const s of [1,-1]){ const o=this.off[s]=clamp(this.off[s]+(this.want[s]?-1:1)*dt/1.15,0,1),e=ss(o),H=this.hands[s]; H.visible=o<.999; H.position.set(s*(SX+e*7),-e*15,e*9); H.rotation.set(e*.5,0,-s*e*.35); }
    if(this.state==='in'){ const k=ss(this.t/1.9); r.position.lerpVectors(this.from.p,this.park,k); r.position.y=this.rest.p.y+7*Math.pow(Math.max(0,1-ss(this.t/2.0)),1.6); if(this.t>2){ r.position.copy(this.park); this.state='near'; } }
    else if(this.state==='slide'){ r.position.lerpVectors(this.park,this.rest.p,ss(this.t/1.1)); if(this.t>1.1){ r.position.copy(this.rest.p); this.state='board'; } }
    else if(this.state==='lift'||this.state==='back'){ const L=3.4,k=ss(this.t/L),B=this.base,E=this.state==='lift'?this.hold:this.rest,m=this.mid; r.position.set(0,0,0).addScaledVector(B.p,(1-k)*(1-k)).addScaledVector(m,2*k*(1-k)).addScaledVector(E.p,k*k); r.quaternion.copy(B.q).slerp(E.q,ss((this.t/L-.1)/.85)); if(this.t>=L){ if(this.state==='lift'){ this.state='hold'; this.drag.set(0,0,0); this.pos=this.hold.p.clone(); } else { r.position.copy(E.p); r.quaternion.copy(E.q); this.state='board'; } } }
    else if(this.state==='hold'){ // 손은 완전히 멈춰 있지 않다: 숨결만큼 흔들리고, 끌면 묵직하게 따라온다
      const w=this.sway,to=V(Math.sin(w*.9)*.10+Math.sin(w*2.3)*.03,Math.sin(w*1.3)*.13,Math.sin(w*.7)*.08).add(this.hold.p).add(this.drag),a=to.sub(this.pos).multiplyScalar(26).addScaledVector(this.dv,-9.5); this.dv.addScaledVector(a,dt); this.pos.addScaledVector(this.dv,dt); r.position.copy(this.pos);
      this.tilt.x=damp(this.tilt.x,clamp(this.dv.y*.006+Math.sin(w*.8)*.008,-.1,.1),4,dt); this.tilt.z=damp(this.tilt.z,clamp(-this.dv.x*.007+Math.sin(w*.6)*.010,-.14,.14),4,dt); r.rotation.set(this.tilt.x,0,this.tilt.z); const v=this.dv.length(); this.fast=damp(this.fast||0,v,3,dt); if(this.fast>16&&this.B.kind!=='grip'&&!this.B.busy){ const B=this.B; B.run('grip',(function*(){ B.crouchT=1; g.lookT.p=.2; yield* B.wait(1.4); B.crouchT=0; yield* B.gaze(); })()); this.fx.fast(); }
      this.age+=dt; if(this.clear&&!this.near(-this.side)){ this.clear=0; this.want[-this.side]=0; } this.bounds(); }
    else if(this.state==='out'){ if(this.t>1.2||!this.touch()){ this.go=(this.go||0)+dt; const k=ss(this.go/1.7); r.position.copy(this.rest.p).addScaledVector(this.S.d,34*k); r.position.y+=7*k; if(k>=1){ this.go=0; r.visible=false; EXTRA.f=null; this.state='off'; } } }
    this.ride(); this.cam=damp(this.cam,this.state==='hold'||this.state==='lift'&&this.t>.9||this.state==='back'&&this.t<1.6?1:0,2.6,dt); }
  touch(){ const g=this.G,w=V(); return [6,7,8,9,10].some(i=>{ g.bones[i].getWorldPosition(w); return this.top(w.x,w.y,w.z)>0; }); }
}
