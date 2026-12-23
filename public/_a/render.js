// يرسم صفحة المنيو. يستخدمه الخادم للعملاء، ولوحة التحكم للمعاينة المباشرة.
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lum=h=>{const v=[1,3,5].map(i=>{const c=parseInt(h.slice(i,i+2),16)/255;return c<=.03928?c/12.92:((c+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]};
export const contrast=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
const DARK='#06262b';
const ink=h=>contrast('#ffffff',h)>=4.5||contrast('#ffffff',h)>contrast(DARK,h)?'#ffffff':DARK;
export function renderMenu(d){
  const c=d.colors,onP=ink(c.panel),onA=ink(c.accent),onB=ink(c.bg);
  const priceP=contrast(c.accent,c.panel)>=3?c.accent:onP;
  const secs=d.sections.filter(s=>!s.off).map((s,i)=>({...s,id:'s'+(i+1),items:s.items.filter(x=>!x.off)}));
  const nav=secs.map(s=>`<a href="#${s.id}">${esc(s.name)}</a>`).join('');
  const body=secs.map((s,i)=>`<section id="${s.id}" class="${i%2?'y':'d'}"><header>${s.img?`<img src="${esc(s.img)}" alt="">`:''}<h2${s.img?'':' class="solo"'}>${esc(s.name)}</h2></header><ul>${s.items.map(x=>`<li>${x.img?`<img src="${esc(x.img)}" alt="" loading="lazy">`:''}<span>${esc(x.n)}${x.t?`<em>${esc(x.t)}</em>`:''}</span>${x.p===''||x.p==null?'':`<b>${esc(x.p)} <small>${esc(d.currency)}</small></b>`}</li>`).join('')}</ul></section>`).join('\n');
  const tel=w=>w.startsWith('966')&&w.length===12?`0${w.slice(3,5)} ${w.slice(5,8)} ${w.slice(8)}`:'+'+w;
  const br=d.branches.filter(b=>b.name||b.wa||b.map).map(b=>`<div><h3>${esc(b.name)}</h3><p>${b.wa?`<a href="https://wa.me/${esc(b.wa)}">واتساب <bdi dir="ltr">${esc(tel(b.wa))}</bdi></a>`:''}${b.map?`<a class="o" href="${esc(b.map)}">الموقع على الخريطة</a>`:''}</p></div>`).join('');
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>منيو ${esc(d.name)}</title>
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="${c.bg}">
<style>
@font-face{font-family:Baloo;font-weight:400 800;font-display:swap;src:url(/_a/ar.woff2) format("woff2");unicode-range:U+0600-06FF,U+0750-077F,U+FB50-FDFF,U+FE70-FEFC}
@font-face{font-family:Baloo;font-weight:400 800;font-display:swap;src:url(/_a/la.woff2) format("woff2");unicode-range:U+0000-00FF,U+2000-206F}
:root{color-scheme:light;--bg:${c.bg};--panel:${c.panel};--acc:${c.accent};--onb:${onB};--onp:${onP};--ona:${onA}}
*{box-sizing:border-box;min-width:0}html{scroll-behavior:smooth;scroll-padding-top:84px}
body{margin:0;background:var(--bg);color:var(--onb);font:600 17px/1.5 Baloo,Tahoma,sans-serif;overflow-x:clip}
h1,h2,h3,p,ul{margin:0;padding:0}ul{list-style:none}img{max-width:100%;display:block}[hidden]{display:none!important}
.w{max-width:1160px;margin:auto;padding-inline:16px}:focus-visible{outline:3px solid var(--onb);outline-offset:2px}
.top{display:grid;grid-template-columns:minmax(0,1fr);justify-items:center;gap:6px;padding-block:22px 0}
.top h1{font-size:44px;font-weight:800;line-height:1.1;text-align:center;padding-bottom:18px}.top h1 img{max-width:min(290px,70vw);max-height:200px;margin:auto}
.top>img{width:min(560px,100%);max-height:460px;object-fit:contain}
nav{position:sticky;top:0;z-index:2;background:var(--acc)}nav div{display:flex;gap:4px;overflow-x:auto;padding-block:10px;scrollbar-width:none}nav div::-webkit-scrollbar{display:none}
nav a{flex:none;padding:9px 16px;border-radius:99px;color:var(--ona);text-decoration:none;line-height:26px}nav a.on{background:var(--panel);color:var(--onp)}
.find{padding-block:22px 6px}.find input{width:100%;height:52px;border:0;border-radius:99px;padding:0 22px;font:inherit;background:#fff;color:#06262b}.find input::placeholder{color:#52696c;opacity:1}#none{padding:26px 4px;font-size:19px}
main{padding-block:18px 48px}section{break-inside:avoid;padding-top:44px;margin-bottom:26px}
section header{position:relative;display:flex;align-items:center;justify-content:center;height:0;z-index:1}
section h2{font-size:30px;font-weight:800;line-height:1.1;padding:12px 46px 8px 34px;border-radius:99px;border:3px solid #fff;text-align:center}section h2.solo{padding-inline:34px}
section header img{flex:none;width:84px;height:84px;object-fit:cover;border-radius:22px;border:3px solid #fff;margin-inline-end:-30px;z-index:1;background:#fff}
section ul{border-radius:26px;padding:50px 20px 14px}
.d ul,.y h2{background:var(--panel);color:var(--onp)}.y ul,.d h2{background:var(--acc);color:var(--ona)}
li{display:flex;align-items:center;gap:14px;padding:9px 0;border-bottom:1px solid color-mix(in srgb,currentColor 17%,transparent)}li:last-child{border:0}
li span{flex:1;overflow-wrap:anywhere}li em{display:block;font-style:normal;font-weight:500;font-size:14.5px;line-height:1.4;opacity:.86}li img{flex:none;width:64px;height:64px;border-radius:14px;object-fit:cover}
li b{flex:none;font-size:21px;font-weight:800;line-height:1.2}li small{font-size:14px;font-weight:600}.d li b{color:${priceP}}
footer{background:var(--panel);color:var(--onp);padding-block:36px 40px}footer h2{font-size:30px;font-weight:800;line-height:1.2;margin-bottom:16px}
.br{display:grid;gap:26px}.br h3{font-size:20px;margin-bottom:10px}.br p{display:flex;flex-wrap:wrap;gap:10px}
footer a{display:inline-block;padding:10px 20px;border-radius:99px;background:var(--acc);color:var(--ona);text-decoration:none}footer a.o{background:#fff;color:#06262b}footer .s{margin-top:28px;background:none;color:inherit;padding:10px 0;text-decoration:underline}
@media(min-width:640px){.br{grid-template-columns:1fr 1fr}}
@media(min-width:760px){main{columns:2;column-gap:28px}.top.two{grid-template-columns:1fr 1.25fr;align-items:center}.top h1 img{max-width:min(380px,36vw);max-height:260px}.top>img{width:100%}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
</style></head><body>
<div class="top w${d.hero?' two':''}"><h1>${d.logo?`<img src="${esc(d.logo)}" alt="منيو ${esc(d.name)}">`:esc(d.name)}</h1>${d.hero?`<img src="${esc(d.hero)}" alt="">`:''}</div>
<nav aria-label="أقسام المنيو"><div class="w">${nav}</div></nav>
<div class="find w"><input id="q" type="search" placeholder="ابحث عن صنف" aria-label="ابحث عن صنف" autocomplete="off"><p id="none" role="status" hidden>لا يوجد صنف بهذا الاسم. جرّب كلمة أقصر.</p></div>
<main class="w">${body}</main>
${br||d.snap?`<footer><div class="w">${br?`<h2>فروعنا</h2><div class="br">${br}</div>`:''}${d.snap?`<a class="s" href="https://www.snapchat.com/add/${esc(d.snap)}">سناب شات <bdi dir="ltr">${esc(d.snap)}</bdi></a>`:''}</div></footer>`:''}
<script src="/_a/menu.js" defer></script></body></html>`;
}
