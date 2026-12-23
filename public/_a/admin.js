import {h,toast,api,login} from './ui.js';
import {renderMenu,contrast} from './render.js';
const slug=document.body.dataset.slug,app=document.getElementById('app');
let d,rev,owner,dirty=false,saving=false,tab='items',ver=0;const open=new Set();
const btn={},frame=h('iframe',{title:'معاينة المنيو',sandbox:'allow-same-origin'});

async function start(){
  try{const r=await api(slug+'/data');d=r.data;rev=r.rev;owner=r.owner;dirty=false;ver++;shell()}
  catch(e){login('لوحة تحكم المنيو',slug+'/login',start,e.status===401?'':e.message)}
}
let pt;
function preview(){clearTimeout(pt);pt=setTimeout(()=>{
  const t=renderMenu(d).replace(/<script[^>]*><\/script>/,''),doc=frame.contentDocument;
  if(!frame.dataset.on||!doc?.body){frame.srcdoc=t;frame.dataset.on=1;return}
  const n=new DOMParser().parseFromString(t,'text/html');doc.querySelector('style').textContent=n.querySelector('style').textContent;doc.body.innerHTML=n.body.innerHTML},150)}
function status(){btn.save.disabled=!dirty||saving;btn.save.textContent=saving?'جارٍ الحفظ…':dirty?'حفظ ونشر':'محفوظ'}
const touch=()=>{dirty=true;ver++;status();preview()};
addEventListener('beforeunload',e=>{if(dirty)e.preventDefault()});
async function save(){
  if(saving||!dirty)return;saving=true;status();const v=ver;
  try{const r=await api(slug+'/data',{method:'PUT',body:{data:d,rev}});rev=r.rev;if(v===ver)dirty=false;toast('تم الحفظ، والمنيو محدّث عند العملاء')}
  catch(e){toast(e.status===401?'انتهت الجلسة. افتح اللوحة في تبويب جديد وسجّل الدخول ثم احفظ هنا':e.message,{bad:true})}
  saving=false;status()}

/* الصور: تصغير في المتصفح قبل الرفع */
async function shrink(file,max,alpha){
  const u=URL.createObjectURL(file),im=new Image();im.src=u;
  try{await im.decode()}catch{throw new Error('لم نتمكن من قراءة الصورة. استخدم JPG أو PNG أو WebP')}finally{URL.revokeObjectURL(u)}
  for(let k=1;k>.2;k*=.75){const s=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight))*k,c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.naturalWidth*s));c.height=Math.max(1,Math.round(im.naturalHeight*s));
    const x=c.getContext('2d');if(!alpha){x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height)}x.drawImage(im,0,0,c.width,c.height);
    const get=(t,q)=>new Promise(r=>c.toBlob(r,t,q));let b=await get('image/webp',.86);if(b?.type!=='image/webp')b=await get(alpha?'image/png':'image/jpeg',.86);if(b&&b.size<1.2e6)return b}
  throw new Error('الصورة كبيرة جدًا')}
function pick(max,alpha,set){const f=h('input',{type:'file',accept:'image/*'});document.body.append(f);
  f.addEventListener('change',async()=>{const x=f.files[0];f.remove();if(!x)return;toast('جارٍ رفع الصورة…');try{const r=await api(slug+'/image',{method:'POST',raw:await shrink(x,max,alpha)});set(r.url);touch();draw();toast('أضيفت الصورة. اضغط «حفظ ونشر» لتظهر للعملاء')}catch(e){toast(e.message,{bad:true})}});
  f.addEventListener('cancel',()=>f.remove());f.click()}

const field=(o,k,label,p={})=>h('label',{class:'f'},label,h('input',{value:o[k]??'',...p,oninput:e=>{o[k]=e.target.value;touch()}}));
const move=(a,i,n)=>{const j=i+n;if(j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];touch();draw()};
const drop=(a,i,msg)=>{const[x]=a.splice(i,1);touch();draw();toast(msg,{undo:()=>{a.splice(Math.min(i,a.length),0,x);touch();draw()}})};
const ic=(t,label,on,p={})=>h('button',{type:'button',class:'ic '+(p.c||''),'aria-label':label,title:label,onclick:on,disabled:p.off},t);
let uid=0;const ids=new WeakMap(),idOf=o=>ids.get(o)||(ids.set(o,++uid),uid);

function item(s,x,i){
  const box=h('div',{class:'it'+(x.off?' off':''),'data-k':idOf(x)},
    h('button',{type:'button',class:'pic','aria-label':'صورة '+(x.n||'الصنف'),onclick:()=>pick(500,false,u=>x.img=u)},x.img?h('img',{src:x.img,alt:''}):'أضف صورة'),
    h('input',{class:'n',value:x.n,placeholder:'اسم الصنف','aria-label':'اسم الصنف',maxlength:90,oninput:e=>{x.n=e.target.value;touch()}}),
    h('input',{value:x.p??'',inputmode:'decimal',placeholder:'السعر','aria-label':'السعر',oninput:e=>{const v=e.target.value.replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[٫,]/g,'.').replace(/[^\d.]/g,'').replace(/(\..*)\./g,'$1');if(v!==e.target.value)e.target.value=v;x.p=v;touch()}}),
    h('div',{class:'more'},h('input',{class:'t',value:x.t||'',placeholder:'وصف قصير (اختياري)','aria-label':'وصف الصنف',maxlength:200,oninput:e=>{x.t=e.target.value;touch()}}),
      h('button',{type:'button','aria-pressed':String(!!x.off),onclick:()=>{x.off=!x.off;touch();draw()}},x.off?'مخفي، أظهره':'إخفاء'),
      x.img&&h('button',{type:'button',onclick:()=>{x.img='';touch();draw()}},'إزالة الصورة'),
      ic('↑','رفع الصنف',()=>move(s.items,i,-1),{off:!i}),ic('↓','تنزيل الصنف',()=>move(s.items,i,1),{off:i===s.items.length-1}),ic('✕','حذف الصنف',()=>drop(s.items,i,'حُذف الصنف'),{c:'del'})));
  return box}
const count=n=>n===0?'لا أصناف':n===1?'صنف واحد':n===2?'صنفان':n<=10?n+' أصناف':n+' صنفًا';
function section(s,i){const id=idOf(s);
  return h('details',{class:'sec',open:open.has(id),ontoggle:e=>{e.target.open?open.add(id):open.delete(id)}},
    h('summary',{},s.img&&h('img',{src:s.img,alt:''}),h('span',{},s.name||'قسم بلا اسم',' ',h('small',{},count(s.items.length)+(s.off?'، مخفي':'')))),
    h('div',{class:'in'},
      field(s,'name','اسم القسم',{maxlength:50}),
      h('div',{class:'row'},h('button',{type:'button',onclick:()=>pick(500,false,u=>s.img=u)},s.img?'تغيير صورة القسم':'إضافة صورة للقسم'),
        s.img&&h('button',{type:'button',onclick:()=>{s.img='';touch();draw()}},'إزالة الصورة'),
        h('button',{type:'button',onclick:()=>{s.off=!s.off;touch();draw()}},s.off?'إظهار القسم':'إخفاء القسم'),
        ic('↑','رفع القسم',()=>move(d.sections,i,-1),{off:!i}),ic('↓','تنزيل القسم',()=>move(d.sections,i,1),{off:i===d.sections.length-1}),
        h('button',{type:'button',class:'del',onclick:()=>drop(d.sections,i,'حُذف القسم وأصنافه')},'حذف القسم')),
      h('div',{class:'items'},s.items.map((x,j)=>item(s,x,j))),
      h('button',{type:'button',class:'go',onclick:()=>{const x={n:'',p:'',t:'',img:''};s.items.push(x);ver++;draw();app.querySelector(`[data-k="${idOf(x)}"] .n`)?.focus()}},'إضافة صنف')))}

const PRE=[['#0aa9bb','#125f64','#ffcd27'],['#fff4e2','#7a1f1f','#f2a33a'],['#1c1c1c','#2f2a25','#e0b25a'],['#f3f7ee','#23513a','#c9dd6b'],['#ffffff','#1d3557','#e63946'],['#5a2a1b','#3a1a10','#f3d9b1'],['#ffd8e2','#8c1d4b','#fff2f5'],['#f26a21','#3b1f14','#ffe3b8']];
const big=(k,title,hint,max)=>h('div',{class:'card'},h('h2',{},title),h('p',{class:'hint'},hint),h('div',{class:'big'},h('div',{class:'show',style:`background:${d.colors.bg}`},d[k]?h('img',{src:d[k],alt:title}):h('span',{style:'background:#fff;padding:4px 12px;border-radius:8px'},'لا توجد صورة')),
  h('div',{class:'row'},h('button',{type:'button',class:'go',onclick:()=>pick(max,true,u=>d[k]=u)},d[k]?'تغيير':'رفع صورة'),d[k]&&h('button',{type:'button',onclick:()=>{d[k]='';touch();draw()}},'إزالة'))));
const tabs={
  items:['الأقسام والأصناف',()=>[...d.sections.map(section),h('button',{type:'button',onclick:()=>{const s={name:'',img:'',items:[]};d.sections.push(s);open.add(idOf(s));touch();draw();const a=app.querySelectorAll('details.sec');a[a.length-1].querySelector('input').focus()}},'إضافة قسم')]],
  look:['الشعار والألوان',()=>[big('logo','الشعار','الأفضل PNG بخلفية شفافة.',700),big('hero','صورة الغلاف','تظهر أعلى المنيو بجانب الشعار.',1200),
    h('div',{class:'card'},h('h2',{},'الألوان'),h('p',{class:'hint'},'لون الكتابة يتغير تلقائيًا ليبقى مقروءًا فوق أي لون تختاره.'),
      h('div',{class:'cl'},[['bg','خلفية الصفحة'],['panel','البطاقات الداكنة'],['accent','اللون المميز']].map(([k,t])=>h('label',{},h('input',{type:'color',id:'c-'+k,value:d.colors[k],oninput:e=>{d.colors[k]=e.target.value;touch();warn()}}),t))),h('p',{class:'err',id:'warn'}),
      h('h3',{},'تشكيلات جاهزة'),h('div',{class:'sw'},PRE.map(([bg,panel,accent],i)=>h('button',{type:'button','aria-label':'تشكيلة '+(i+1),onclick:()=>{d.colors={bg,panel,accent};touch();draw()}},[bg,panel,accent].map(c=>h('i',{style:'background:'+c}))))))]],
  info:['المطعم والفروع',()=>[h('div',{class:'card'},h('h2',{},'بيانات المطعم'),h('div',{class:'grid2'},field(d,'name','اسم المطعم',{maxlength:60}),field(d,'currency','العملة',{maxlength:12}),field(d,'snap','حساب سناب شات (اختياري)',{dir:'ltr',maxlength:40}))),
    ...d.branches.map((b,i)=>h('div',{class:'card'},h('h2',{},b.name||'فرع جديد'),h('div',{class:'grid2'},field(b,'name','اسم الفرع',{maxlength:60}),field(b,'wa','رقم واتساب',{dir:'ltr',inputmode:'tel',placeholder:'05xxxxxxxx'}),field(b,'map','رابط الموقع من خرائط Google',{dir:'ltr',inputmode:'url',placeholder:'https://'})),h('div',{},h('button',{type:'button',class:'del',onclick:()=>drop(d.branches,i,'حُذف الفرع')},'حذف الفرع')))),
    h('button',{type:'button',onclick:()=>{d.branches.push({name:'',wa:'',map:''});touch();draw()}},'إضافة فرع')]],
  pass:['كلمة المرور',()=>{const a=h('input',{type:'password',autocomplete:'current-password'}),b=h('input',{type:'password',autocomplete:'new-password',minlength:8,required:true});
    return[h('form',{class:'card',onsubmit:async e=>{e.preventDefault();try{await api(slug+'/password',{method:'POST',body:{old:a.value,password:b.value}});a.value=b.value='';toast('تغيّرت كلمة المرور، وخرجت الأجهزة الأخرى')}catch(x){toast(x.message,{bad:true})}}},h('h2',{},'تغيير كلمة مرور لوحة المطعم'),!owner&&h('label',{class:'f'},'كلمة المرور الحالية',a),h('label',{class:'f'},'كلمة المرور الجديدة',b,h('small',{},'8 أحرف على الأقل')),h('div',{},h('button',{class:'go'},'تغيير')))]}]
};
function warn(){const w=document.getElementById('warn');if(w)w.textContent=contrast(d.colors.panel,d.colors.accent)<1.8?'لون البطاقات واللون المميز متقاربان. اختر لونين أوضح في الفرق.':''}
let ed,tb;
function draw(){ed.replaceChildren(...tabs[tab][1]());[...tb.children].forEach(b=>b.setAttribute('aria-selected',b.dataset.t===tab));warn()}
function shell(){
  btn.save=h('button',{type:'button',class:'go',onclick:save});ed=h('div',{class:'ed'});delete frame.dataset.on;
  const pv=h('div',{class:'pv'},h('button',{type:'button',class:'x',onclick:()=>pv.classList.remove('open')},'رجوع إلى التعديل'),frame);
  tb=h('div',{class:'tabs',role:'tablist'},Object.entries(tabs).map(([k,[t]])=>h('button',{type:'button',role:'tab','data-t':k,onclick:()=>{tab=k;draw();scrollTo(0,0)}},t)));
  app.replaceChildren(h('header',{class:'bar'},h('h1',{},d.name,h('small',{},'لوحة تحكم المنيو')),h('button',{type:'button',class:'only-s',onclick:()=>pv.classList.add('open')},'معاينة'),h('a',{class:'btn',href:'/'+slug,target:'_blank',rel:'noopener'},'فتح المنيو'),owner&&h('a',{class:'btn',href:'/owner'},'كل المطاعم'),h('button',{type:'button',onclick:async()=>{if(dirty){toast('لديك تعديلات غير محفوظة. احفظها أولًا',{bad:true});return}await api('logout',{method:'POST'}).catch(()=>{});location.reload()}},'خروج'),btn.save),
    h('div',{class:'cols'},h('div',{},tb,ed),pv));
  status();draw();preview()}
start();
