export const h=(tag,props={},...kids)=>{const e=document.createElement(tag);
  for(const[k,v]of Object.entries(props)){if(v==null||v===false)continue;if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(k==='value'||k==='checked')e[k]=v;else e.setAttribute(k,v===true?'':v)}
  e.append(...kids.flat().filter(x=>x!=null&&x!==false));return e};
let timer;
export function toast(msg,{bad,undo}={}){const t=document.getElementById('toast');clearTimeout(timer);t.className='on'+(bad?' bad':'');
  t.replaceChildren(h('span',{},msg),...(undo?[h('button',{type:'button',onclick:()=>{t.className='';undo()}},'تراجع')]:[]));timer=setTimeout(()=>t.className='',undo?7000:bad?6000:3000)}
export async function api(path,{method='GET',body,raw}={}){
  let r;try{r=await fetch('/api/'+path,{method,body:raw??(body?JSON.stringify(body):undefined),headers:raw?{'Content-Type':'application/octet-stream'}:{}})}catch{throw Object.assign(new Error('تعذر الاتصال. تأكد من الإنترنت'),{status:0})}
  const j=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(j.error||'حدث خطأ، حاول مجددًا'),{status:r.status});return j}
export function login(title,path,done,note){
  const pw=h('input',{type:'password',id:'pw',autocomplete:'current-password',required:true}),err=h('p',{class:'err',role:'alert'},note||''),b=h('button',{class:'go'},'دخول');
  document.getElementById('app').replaceChildren(h('main',{class:'login'},h('h1',{},title),h('form',{onsubmit:async e=>{e.preventDefault();b.disabled=true;err.textContent='';try{await api(path,{method:'POST',body:{password:pw.value}});done()}catch(x){err.textContent=x.message;b.disabled=false}}},h('label',{class:'f'},'كلمة المرور',pw),err,b)));pw.focus()}
