{
const $=s=>[...document.querySelectorAll(s)],q=document.getElementById('q'),none=document.getElementById('none');
const norm=s=>s.replace(/[\u064B-\u0652\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').toLowerCase().trim();
const secs=$('main section'),links=$('nav a');
q.addEventListener('input',()=>{const words=norm(q.value).split(/\s+/).filter(Boolean);let any=false;
  for(const s of secs){let hit=!words.length;for(const li of s.querySelectorAll('li')){const t=norm(li.querySelector('span').textContent),ok=words.every(w=>t.includes(w));li.hidden=!ok;hit=hit||ok}s.hidden=!hit;any=any||hit}
  none.hidden=any});
for(const a of links)a.addEventListener('click',()=>{if(q.value){q.value='';q.dispatchEvent(new Event('input'))}});
const mark=id=>{for(const a of links){const on=a.hash==='#'+id;if(on&&!a.classList.contains('on'))a.parentElement.scrollBy({left:a.getBoundingClientRect().left+a.offsetWidth/2-innerWidth/2,behavior:'smooth'});a.classList.toggle('on',on)}};
const seen=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting)mark(e.target.id)},{rootMargin:'-90px 0px -75% 0px'});
for(const s of secs)seen.observe(s);
}
