// 내 개코 데려오기. 로그인 대신 개코마다 번호 12자리가 하나 있고, 그 번호를 아는 사람만 불러올 수 있다.
// 서버에는 번호의 해시와 저장 내용만 남는다. rev로 두 기기가 서로 덮어쓰지 않게 한다: 늦은 쪽이 서버 것을 받아 온다
const URL_='https://jolaonlxlmnrqdusxjla.supabase.co/rest/v1/rpc/',KEY='sb_publishable_PpfXfhApmleTWvJ20Fwd0A_5c2Uz2Ky',AB='23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const newCode=()=>[...crypto.getRandomValues(new Uint8Array(12))].map(b=>AB[b&31]).join('');
export const clean=s=>String(s||'').toUpperCase().replace(/O/g,'0').replace(/[^0-9A-Z]/g,'');
export const pretty=c=>c.replace(/(.{4})(?=.)/g,'$1-');
export const valid=c=>/^[2-9A-HJ-NP-Z]{12}$/.test(c);
async function rpc(f,a){ const r=await fetch(URL_+f,{method:'POST',keepalive:true,headers:{apikey:KEY,Authorization:'Bearer '+KEY,'Content-Type':'application/json'},body:JSON.stringify(a)}); if(!r.ok) throw Error(f+' '+r.status); return r.json(); }
export const load=code=>rpc('gecko_load',{p_code:code});
export const save=(code,data,rev)=>rpc('gecko_save',{p_code:code,p_data:data,p_rev:rev});
