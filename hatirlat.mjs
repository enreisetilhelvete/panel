// Paneldeki kayıtları okur ve telefona bildirim gönderir. Depo herkese açık olduğu için günlüğe kişisel bilgi yazmaz.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const day=864e5,ms=s=>Date.parse(s+'T00:00Z'),diff=(a,b)=>Math.round((ms(a)-ms(b))/day),plus=(s,n)=>new Date(ms(s)+n*day).toISOString().slice(0,10),fmt=s=>new Date(ms(s)).toLocaleDateString('tr-TR',{timeZone:'UTC',day:'numeric',month:'long'});
export function mesaj(kv,today,X={tasks:[],fix:{}}){
  const P=kv['plan/main'],st=i=>kv['state/'+i]||{},ret=new Set((P.programs||[]).filter(p=>kv['prog/'+p.id]?.status==='Ret').map(p=>p.name));
  const T=P.tasks.map(t=>({...t,...X.fix[t.id]})).concat(X.tasks.filter(t=>!t.after||st(t.after).done)).map(t=>({...t,opt:st(t.id).date||t.opt})).concat(Object.keys(kv).filter(k=>k.startsWith('own/')).map(k=>({id:k.slice(4),title:kv[k].title,opt:kv[k].date,late:kv[k].date,prog:kv[k].prog,note:''}))).filter(t=>!st(t.id).done&&!st(t.id).gizli&&!ret.has(t.prog)).sort((a,b)=>a.opt<b.opt?-1:a.opt>b.opt?1:0);
  if(today<P.start)return null;
  const g=new Date(ms(today)).getUTCDay(),hard=T.filter(t=>t.hard&&diff(t.late,today)>=0&&diff(t.late,today)<=2).sort((a,b)=>a.late<b.late?-1:1)[0];
  const ad=t=>(['Bonn','Chemnitz','Leipzig','Vize'].includes(t.prog)?t.prog+': ':'')+t.title;
  if(hard){const n=diff(hard.late,today);return{title:n?`Resmî son güne ${n} gün`:'Resmî son gün bugün',body:ad(hard),url:'./#gorev',tag:'son'}}
  if(g===0){const n=[0,1,2,3,4,5,6].filter(i=>Object.keys(kv['days/'+plus(today,-i)]?.c||{}).length).length;
    return{title:'Haftalık özet zamanı',body:(n?`Bu hafta ${n} gün işaretledin.`:'Bu haftanın günlerini işaretlemeyi unutma.')+(T[0]?` Sıradaki iş: ${ad(T[0])}`:''),url:'./#gorev',tag:'hafta'}}
  if((g===1||g===4)&&T[0]){const t=T[0],n=diff(t.opt,today);return{title:'Bu akşamın işi',body:`${ad(t)} (${n<0?`${-n} gün gecikti`:n===0?'bugün':fmt(t.opt)})`,url:'./#bugun',tag:'is'}}
  return null}
async function main(){
  const C=(()=>{const w={};new Function('window',readFileSync('config.js','utf8'))(w);return w.PANEL})(),E=process.env;
  if(!C?.url)throw new Error('config.js doldurulmamış');for(const k of['PANEL_KULLANICI','PANEL_SIFRE','VAPID_GIZLI'])if(!E[k])throw new Error('Eksik GitHub ayarı: '+k);
  const u=E.PANEL_KULLANICI.trim().toLowerCase();
  let r=await fetch(C.url+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:C.key,'content-type':'application/json'},body:JSON.stringify({email:u.includes('@')?u:u+'@'+C.domain,password:E.PANEL_SIFRE})});
  if(!r.ok)throw new Error('Giriş yapılamadı: '+r.status);const tok=(await r.json()).access_token,H={apikey:C.key,authorization:'Bearer '+tok};
  r=await fetch(C.url+'/rest/v1/kv?select=path,data',{headers:H});if(!r.ok)throw new Error('Kayıtlar okunamadı: '+r.status);
  const kv=Object.fromEntries((await r.json()).map(x=>[x.path,x.data]));if(!kv['plan/main'])throw new Error('Plan yüklenmemiş');
  const today=new Date().toLocaleDateString('en-CA',{timeZone:'Europe/Istanbul'}),m=E.DENEME==='true'?{title:'Bildirimler çalışıyor',body:'Hatırlatmalar bu cihaza gelecek.',url:'./#bugun'}:mesaj(kv,today,JSON.parse(readFileSync('ek.json','utf8')));
  if(!m){console.log('Bugün bildirim yok');return}
  const wp=(await import('web-push')).default;wp.setVapidDetails('https://github.com/'+(E.GITHUB_REPOSITORY||'panel'),C.vapid,E.VAPID_GIZLI);
  const S=Object.entries(kv).filter(([k])=>k.startsWith('push/'));let ok=0,bad=0;
  for(const[k,s]of S)try{await wp.sendNotification(s,JSON.stringify(m),{TTL:14400});ok++}catch(x){if(x.statusCode===404||x.statusCode===410)await fetch(C.url+'/rest/v1/kv?path=eq.'+encodeURIComponent(k),{method:'DELETE',headers:H});else{bad++;console.log('Gönderilemedi:',x.statusCode||x.message)}}
  console.log(`${ok} cihaza gönderildi`);if(!S.length)console.log('Kayıtlı cihaz yok: panelde "Telefona bildirim al" düğmesine bas');if(bad)process.exitCode=1}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(x=>{console.error(x.message);process.exit(1)});
