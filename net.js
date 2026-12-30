// 같이 산책하기: Supabase 실시간 채널 하나가 풀숲 하나. 표에는 아무것도 남지 않는다.
// 1초에 네 번 자리만 보내고, 발과 꼬리는 받는 쪽에서 스스로 움직인다
const URL_='wss://jolaonlxlmnrqdusxjla.supabase.co/realtime/v1/websocket',KEY='sb_publishable_PpfXfhApmleTWvJ20Fwd0A_5c2Uz2Ky';
export const MAX=8,cid=Math.random().toString(36).slice(2,10).padEnd(8,'0');
export const net={on:false,ready:false,room:1,peers:new Map(),hook:{}};
let ws=null,ref=0,beat=0,me=null,tries=0,acc=0,idle=0,sent='';
const topic=()=>'realtime:gecko-walk-'+net.room, n=(v,l)=>Number.isFinite(v)&&Math.abs(v)<=l;
const push=(event,payload,t=topic())=>{ if(ws?.readyState===1) ws.send(JSON.stringify({topic:t,event,payload,ref:String(++ref),join_ref:'1'})); };
const say=(event,p)=>push('broadcast',{type:'broadcast',event,payload:{...p,i:cid}});
const track=()=>push('presence',{type:'presence',event:'track',payload:me});
export function join(meta){ me={...meta,t:Date.now()}; net.on=true; net.room=1; tries=0; open(); }
export function leave(){ net.on=false; clearInterval(beat); const s=ws; ws=null; s?.close(); clear(); net.ready=false; }
// 접속 정보(presence)는 나중에 바꿔도 이미 와 있는 사람에게 안 닿을 때가 있어서 옷은 방송으로도 알린다
const wear=()=>say('w',{hat:me.hat,neck:me.neck,morph:me.morph});
export function update(meta){ if(!me) return; me={...me,...meta}; if(net.ready){ track(); wear(); } }
export const emote=k=>{ if(net.ready) say('e',{k}); };
const clear=()=>{ for(const k of [...net.peers.keys()]) drop(k); };
function open(){ let s; net.ready=false; try{ s=ws=new WebSocket(URL_+'?apikey='+KEY+'&vsn=1.0.0'); }catch(e){ return fail(); } const tp=topic();
  s.onopen=()=>{ push('phx_join',{config:{broadcast:{ack:false,self:false},presence:{key:cid,enabled:true},private:false}}); clearInterval(beat); beat=setInterval(()=>push('heartbeat',{},'phoenix'),25000); };
  s.onmessage=e=>{ if(s!==ws) return; let m; try{ m=JSON.parse(e.data); }catch(x){ return; } if(m.topic!==tp) return; const p=m.payload||{};
    if(m.event==='phx_reply'){ if(!net.ready&&p.status==='ok'){ net.ready=true; tries=0; sent=''; track(); net.hook.ready?.(); } else if(!net.ready&&p.status==='error') s.close(); }
    else if(m.event==='presence_state'){ for(const k in p) put(k,p[k]?.metas); full(); }
    else if(m.event==='presence_diff'){ for(const k in p.leaves||{}) if(!(k in (p.joins||{}))) drop(k); for(const k in p.joins||{}) put(k,p.joins[k]?.metas); full(); }
    else if(m.event==='broadcast'){ const d=p.payload,q=d&&net.peers.get(d.i); if(!q) return; if(p.event==='u'){ if(!n(d.x,60)||!n(d.z,60)||!n(d.h,1e4)||!n(d.v,20)) return; q.now={x:d.x,z:d.z,h:d.h,v:d.v,y:n(d.y,2)?d.y:0,p:n(d.p,2)?d.p:0,at:performance.now()}; } else if(p.event==='w'){ q.wear={hat:String(d.hat||''),neck:String(d.neck||''),morph:String(d.morph||'')}; q.said=true; net.hook.change?.(q); } else if(p.event==='e'&&Number.isInteger(d.k)&&d.k>=0&&d.k<4) net.hook.emote?.(q,d.k); } };
  s.onclose=()=>{ if(s===ws) fail(); }; }
function fail(){ clearInterval(beat); clear(); net.ready=false; ws=null; if(!net.on) return; if(++tries>6){ net.on=false; net.hook.lost?.(); return; } if(tries===1) net.hook.retry?.(); setTimeout(()=>{ if(net.on&&!ws) open(); },Math.min(12000,900*2**tries)); }
// 먼저 온 여덟 마리까지. 넘치면 다음 풀숲으로 간다
function full(){ const before=[...net.peers.values()].filter(p=>p.t<me.t||(p.t===me.t&&p.id<cid)).length; if(before<MAX) return; net.room++; const s=ws; ws=null; clearInterval(beat); s.close(); clear(); open(); }
function put(k,metas){ const x=metas?.[metas.length-1]; if(!x||k===cid||k.length>12) return; const w={hat:String(x.hat||''),neck:String(x.neck||''),morph:String(x.morph||'')},name=String(x.name||'개코').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g,'').slice(0,10)||'개코'; let p=net.peers.get(k); if(p){ p.name=name; if(!p.said) p.wear=w; net.hook.change?.(p); return; } if(net.peers.size>=24) return; p={id:k,name,wear:w,g:n(+x.g,100)?+x.g:38,t:+x.t||0,now:null}; net.peers.set(k,p); sent=''; net.hook.join?.(p); if(net.ready) setTimeout(()=>net.ready&&wear(),400+Math.random()*600); }
function drop(k){ const p=net.peers.get(k); if(p){ net.peers.delete(k); net.hook.leave?.(p); } }
export function tick(dt,s){ if(!net.ready||!net.peers.size) return; acc+=dt; idle+=dt; if(acc<.25) return; acc=0; const r=v=>Math.round(v*100)/100,m={x:r(s.x),z:r(s.z),h:r(s.h),v:r(s.v),y:r(s.y),p:r(s.p)},k=JSON.stringify(m); if(k===sent&&idle<6) return; if(s.v<.1&&idle<1&&sent) return; sent=k; idle=0; say('u',m); }
