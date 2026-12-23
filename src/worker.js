import {renderMenu,esc} from '../public/_a/render.js';
import seed from './seed.js';

const SLUG=/^[a-z][a-z0-9-]{1,30}$/, RESERVED=new Set(['owner','api','i','a','admin','www']);
const IMG=/^(\/i\/[a-f0-9]{32}|\/_a\/seed\/[a-z]+\.webp)$/;
const HOUR=3600e3, ITER=15000;
const enc=new TextEncoder();
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const rand=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
const sha=async s=>hex(await crypto.subtle.digest('SHA-256',enc.encode(s)));
const same=(a,b)=>{if(a.length!==b.length)return false;let r=0;for(let i=0;i<a.length;i++)r|=a.charCodeAt(i)^b.charCodeAt(i);return r===0};
async function hashPw(pw,salt=rand(16)){
  const k=await crypto.subtle.importKey('raw',enc.encode(pw),'PBKDF2',false,['deriveBits']);
  return salt+':'+hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode(salt),iterations:ITER},k,256));
}
class Bad extends Error{constructor(status,msg){super(msg);this.status=status}}
const CSP="default-src 'none';script-src 'self';style-src 'self' 'unsafe-inline';img-src 'self' data: blob:;font-src 'self';connect-src 'self';frame-src 'self';base-uri 'none';form-action 'self';frame-ancestors 'self'";
const SEC={'Content-Security-Policy':CSP,'X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin'};
const html=(b,s=200)=>new Response(b,{status:s,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache',...SEC}});
const json=(o,s=200,h={})=>new Response(JSON.stringify(o),{status:s,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...SEC,...h}});

let ready;
function init(db){
  return ready??=(async()=>{
    await db.batch([
      'CREATE TABLE IF NOT EXISTS menus(slug TEXT PRIMARY KEY,name TEXT NOT NULL,data TEXT NOT NULL,pw TEXT,rev INTEGER NOT NULL DEFAULT 1,updated INTEGER NOT NULL)',
      'CREATE TABLE IF NOT EXISTS images(id TEXT PRIMARY KEY,slug TEXT NOT NULL,type TEXT NOT NULL,body BLOB NOT NULL,created INTEGER NOT NULL)',
      'CREATE INDEX IF NOT EXISTS images_slug ON images(slug)',
      'CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,slug TEXT NOT NULL,exp INTEGER NOT NULL)',
      'CREATE TABLE IF NOT EXISTS fails(k TEXT NOT NULL,t INTEGER NOT NULL)',
      'CREATE INDEX IF NOT EXISTS fails_k ON fails(k,t)',
      'CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY)'
    ].map(s=>db.prepare(s)));
    // يضاف أبو زيد مرة واحدة فقط
    const r=await db.prepare("INSERT OR IGNORE INTO meta(k) VALUES('seeded')").run();
    if(r.meta.changes)await db.prepare('INSERT OR IGNORE INTO menus(slug,name,data,updated) VALUES(?,?,?,?)').bind('abuzaid',seed.name,JSON.stringify(seed),Date.now()).run();
  })().catch(e=>{ready=undefined;throw e});
}

/* ---------- التحقق من البيانات قبل الحفظ ---------- */
const str=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u001f]/g,' ').trim().slice(0,n):'';
const img=v=>typeof v==='string'&&IMG.test(v)?v:'';
const col=(v,d)=>/^#[0-9a-f]{6}$/i.test(v)?v.toLowerCase():d;
const price=v=>{if(v===''||v==null)return '';const n=Number(v);if(!Number.isFinite(n)||n<0||n>99999)throw new Bad(400,'يوجد سعر غير صحيح');return Math.round(n*100)/100};
const arr=(v,n)=>{if(!Array.isArray(v))return [];if(v.length>n)throw new Bad(400,'عدد العناصر أكبر من المسموح');return v};
function clean(d){
  if(!d||typeof d!=='object')throw new Bad(400,'بيانات غير صحيحة');
  const name=str(d.name,60);if(!name)throw new Bad(400,'اكتب اسم المطعم');
  const c=d.colors||{};
  return{name,currency:str(d.currency,12)||'ريال',logo:img(d.logo),hero:img(d.hero),
    colors:{bg:col(c.bg,'#0aa9bb'),panel:col(c.panel,'#125f64'),accent:col(c.accent,'#ffcd27')},
    sections:arr(d.sections,40).map(s=>({name:str(s?.name,50)||'قسم',img:img(s?.img),off:!!s?.off,
      items:arr(s?.items,200).map(x=>({n:str(x?.n,90),t:str(x?.t,200),p:price(x?.p),img:img(x?.img),off:!!x?.off})).filter(x=>x.n)})),
    branches:arr(d.branches,20).map(b=>{const map=str(b?.map,400);if(map&&!/^https:\/\/[^\s"<>]+$/.test(map))throw new Bad(400,'رابط الموقع يجب أن يبدأ بـ https://');
      let wa=str(b?.wa,20).replace(/[٠-٩]/g,x=>'٠١٢٣٤٥٦٧٨٩'.indexOf(x)).replace(/\D/g,'').replace(/^00/,'');if(/^05\d{8}$/.test(wa))wa='966'+wa.slice(1);return{name:str(b?.name,60),wa,map}}),
    snap:str(d.snap,40).replace(/[^\w.-]/g,'')};
}

/* ---------- الدخول ---------- */
async function session(req,db){
  const t=/(?:^|;\s*)__Host-s=([a-f0-9]{64})/.exec(req.headers.get('Cookie')||'')?.[1];if(!t)return null;
  return db.prepare('SELECT id,slug FROM sessions WHERE id=? AND exp>?').bind(await sha(t),Date.now()).first();
}
const cookie=(v,age)=>({'Set-Cookie':`__Host-s=${v}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`});
async function login(req,env,slug,pw){
  const db=env.DB,now=Date.now(),ip=req.headers.get('CF-Connecting-IP')||'local',k1=slug+'|'+ip,k2=slug+'|*';
  if(typeof pw!=='string'||!pw||pw.length>200)throw new Bad(401,'كلمة المرور غير صحيحة');
  const f=await db.prepare('SELECT SUM(k=?1) a,SUM(k=?2) b FROM fails WHERE k IN(?1,?2) AND t>?3').bind(k1,k2,now-HOUR/4).first();
  if((f.a||0)>=8||(f.b||0)>=100)throw new Bad(429,'محاولات كثيرة. انتظر 15 دقيقة ثم حاول مجددًا');
  let ok=false;
  if(slug==='*')ok=same(await sha('o:'+pw),await sha('o:'+env.OWNER_PASSWORD));
  else{const m=await db.prepare('SELECT pw FROM menus WHERE slug=?').bind(slug).first();
    const h=m?.pw||'0'.repeat(32)+':'+'0'.repeat(64);ok=same(await hashPw(pw,h.split(':')[0]),h)&&!!m?.pw}
  if(!ok){await db.batch([k1,k2].map(k=>db.prepare('INSERT INTO fails VALUES(?,?)').bind(k,now)));throw new Bad(401,'كلمة المرور غير صحيحة')}
  const t=rand(32),days=slug==='*'?1:14;
  await db.batch([db.prepare('INSERT INTO sessions VALUES(?,?,?)').bind(await sha(t),slug,now+days*24*HOUR),db.prepare('DELETE FROM fails WHERE k=? OR t<?').bind(k1,now-HOUR),db.prepare('DELETE FROM sessions WHERE exp<?').bind(now)]);
  return json({ok:true},200,cookie(t,days*86400));
}
const pwOk=p=>{if(typeof p!=='string'||p.length<8||p.length>200)throw new Bad(400,'كلمة المرور يجب ألا تقل عن 8 أحرف')};
const kind=b=>b[0]===0x89&&b[1]===0x50&&b[2]===0x4e&&b[3]===0x47?'image/png':b[0]===0xff&&b[1]===0xd8&&b[2]===0xff?'image/jpeg':b[0]===0x52&&b[1]===0x49&&b[2]===0x46&&b[3]===0x46&&b[8]===0x57&&b[9]===0x45&&b[10]===0x42&&b[11]===0x50?'image/webp':'';

const shell=(title,js,slug='')=>html(`<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${esc(title)}</title><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><link rel="stylesheet" href="/_a/admin.css"></head><body data-slug="${esc(slug)}"><div id="app"></div><div id="toast" role="status" aria-live="polite"></div>${js==='owner'?'<script src="/_a/qr.js"></script>':''}<script type="module" src="/_a/${js}.js"></script></body></html>`);

async function api(req,env,path){
  const db=env.DB,url=new URL(req.url);
  // كل تعديل يجب أن يأتي من الموقع نفسه
  if(req.method!=='GET'&&req.headers.get('Origin')!==url.origin)throw new Bad(403,'طلب مرفوض');
  const body=async(max=6e5)=>{const t=await req.text();if(t.length>max)throw new Bad(413,'البيانات أكبر من المسموح');try{return JSON.parse(t)||{}}catch{throw new Bad(400,'بيانات غير صحيحة')}};
  const [who,act]=path,M=req.method;
  if(who==='logout'&&M==='POST'){const s=await session(req,db);if(s)await db.prepare('DELETE FROM sessions WHERE id=?').bind(s.id).run();return json({ok:true},200,cookie('',0))}

  if(who==='owner'){
    if(!env.OWNER_PASSWORD||env.OWNER_PASSWORD.length<8)throw new Bad(503,'أضف OWNER_PASSWORD (8 أحرف أو أكثر) من إعدادات Cloudflare ثم حدّث الصفحة');
    if(act==='login'&&M==='POST')return login(req,env,'*',(await body()).password);
    const s=await session(req,db);if(s?.slug!=='*')throw new Bad(401,'سجّل الدخول');
    if(act==='list'&&M==='GET')return json({menus:(await db.prepare('SELECT slug,name,updated,pw IS NOT NULL AS haspw FROM menus ORDER BY updated DESC').all()).results});
    if(act==='create'&&M==='POST'){
      const b=await body(),slug=str(b.slug,31).toLowerCase(),name=str(b.name,60);pwOk(b.password);
      if(!name)throw new Bad(400,'اكتب اسم المطعم');if(!SLUG.test(slug)||RESERVED.has(slug))throw new Bad(400,'اسم الرابط: حروف إنجليزية وأرقام وشرطات فقط، ويبدأ بحرف');
      const d=clean({name,sections:[{name:'القسم الأول',items:[{n:'صنف تجريبي',p:10}]}]});
      const r=await db.prepare('INSERT OR IGNORE INTO menus(slug,name,data,pw,updated) VALUES(?,?,?,?,?)').bind(slug,name,JSON.stringify(d),await hashPw(b.password),Date.now()).run();
      if(!r.meta.changes)throw new Bad(409,'هذا الرابط مستخدم لمطعم آخر');return json({ok:true});
    }
    if(act==='password'&&M==='POST'){const b=await body();pwOk(b.password);const slug=str(b.slug,31);
      const [r]=await db.batch([db.prepare('UPDATE menus SET pw=? WHERE slug=?').bind(await hashPw(b.password),slug),db.prepare('DELETE FROM sessions WHERE slug=?').bind(slug)]);
      if(!r.meta.changes)throw new Bad(404,'المطعم غير موجود');return json({ok:true})}
    throw new Bad(404,'غير موجود');
  }

  if(!SLUG.test(who||'')||RESERVED.has(who))throw new Bad(404,'غير موجود');
  if(act==='login'&&M==='POST')return login(req,env,who,(await body()).password);
  const s=await session(req,db);if(!s||(s.slug!==who&&s.slug!=='*'))throw new Bad(401,'سجّل الدخول');
  if(act==='data'&&M==='GET'){const m=await db.prepare('SELECT data,rev FROM menus WHERE slug=?').bind(who).first();if(!m)throw new Bad(404,'المطعم غير موجود');return json({data:JSON.parse(m.data),rev:m.rev,owner:s.slug==='*'})}
  if(act==='data'&&M==='PUT'){
    const b=await body(),d=clean(b.data),now=Date.now(),t=JSON.stringify(d);
    const r=await db.prepare('UPDATE menus SET data=?,name=?,rev=rev+1,updated=? WHERE slug=? AND rev=?').bind(t,d.name,now,who,Number(b.rev)||0).run();
    if(!r.meta.changes)throw new Bad(409,'عُدّل المنيو من جهاز آخر. حدّث الصفحة ثم أعد تعديلك');
    // حذف الصور التي لم تعد مستخدمة منذ يوم
    const old=(await db.prepare('SELECT id FROM images WHERE slug=? AND created<?').bind(who,now-24*HOUR).all()).results.filter(x=>!t.includes('/i/'+x.id)).slice(0,30);
    if(old.length)await db.batch(old.map(x=>db.prepare('DELETE FROM images WHERE id=?').bind(x.id)));
    return json({data:d,rev:b.rev+1});
  }
  if(act==='image'&&M==='POST'){
    if(Number(req.headers.get('Content-Length'))>1.5e6)throw new Bad(413,'الصورة كبيرة جدًا');
    const buf=await req.arrayBuffer(),type=kind(new Uint8Array(buf));if(buf.byteLength>1.5e6)throw new Bad(413,'الصورة كبيرة جدًا');if(!type)throw new Bad(400,'نوع الصورة غير مدعوم');
    const n=await db.prepare('SELECT COUNT(*) c FROM images WHERE slug=?').bind(who).first();if(n.c>=400)throw new Bad(400,'وصلت إلى الحد الأقصى للصور (400)');
    const id=rand(16);await db.prepare('INSERT INTO images VALUES(?,?,?,?,?)').bind(id,who,type,buf,Date.now()).run();return json({url:'/i/'+id});
  }
  if(act==='password'&&M==='POST'){
    const b=await body();pwOk(b.password);
    if(s.slug!=='*'){const m=await db.prepare('SELECT pw FROM menus WHERE slug=?').bind(who).first();if(typeof b.old!=='string'||!m?.pw||!same(await hashPw(b.old.slice(0,200),m.pw.split(':')[0]),m.pw))throw new Bad(400,'كلمة المرور الحالية غير صحيحة')}
    await db.batch([db.prepare('UPDATE menus SET pw=? WHERE slug=?').bind(await hashPw(b.password),who),db.prepare('DELETE FROM sessions WHERE slug=? AND id<>?').bind(who,s.id)]);return json({ok:true});
  }
  throw new Bad(404,'غير موجود');
}
const note=(t,s)=>html(`<!DOCTYPE html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${t}</title><link rel="stylesheet" href="/_a/admin.css"><body><main class="login"><h1>${t}</h1><p>امسح باركود المطعم لفتح المنيو الخاص به.</p></main></body></html>`,s);

export default{async fetch(req,env){
  const p=new URL(req.url).pathname.split('/').filter(Boolean);
  try{
    if(p[0]==='_a')return env.ASSETS.fetch(req);
    await init(env.DB);
    if(p[0]==='api')return await api(req,env,p.slice(1));
    if(req.method!=='GET'&&req.method!=='HEAD')return note('غير مسموح',405);
    if(!p.length)return note('المنيو الإلكتروني',200);
    if(p[0]==='i'&&/^[a-f0-9]{32}$/.test(p[1]||'')){
      const m=await env.DB.prepare('SELECT type,body FROM images WHERE id=?').bind(p[1]).first();if(!m)return note('الصورة غير موجودة',404);
      return new Response(new Uint8Array(m.body),{headers:{'Content-Type':m.type,'Cache-Control':'public,max-age=31536000,immutable',...SEC}});
    }
    if(p[0]==='owner'&&p.length===1)return shell('لوحة المصمم','owner');
    if(SLUG.test(p[0])&&!RESERVED.has(p[0])&&(p.length===1||(p.length===2&&p[1]==='admin'))){
      const m=await env.DB.prepare('SELECT data,name FROM menus WHERE slug=?').bind(p[0]).first();
      if(m)return p[1]?shell('لوحة تحكم '+m.name,'admin',p[0]):html(renderMenu(JSON.parse(m.data)));
    }
    return note('الصفحة غير موجودة',404);
  }catch(e){
    if(e instanceof Bad)return json({error:e.message},e.status);
    console.error(e);return p[0]==='api'?json({error:'حدث خطأ في الخادم. حاول مجددًا'},500):note('حدث خطأ، حاول مجددًا',500);
  }
}};
