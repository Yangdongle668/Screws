// Small behaviours shared by every page except the home page.
(()=>{
 // The link for the section being read stays marked, and the line under it shows progress.
 const nav=document.querySelector('.onpage:not(.process-side),.article-toc');
 if(nav){
  const items=[...nav.querySelectorAll('a[href^="#"]')].map(a=>[a,document.getElementById(a.hash.slice(1))]).filter(x=>x[1]);let cur=-1,queued=false;
  const update=()=>{queued=false;const line=innerHeight*.35;let n=0;items.forEach(([,e],i)=>{if(e.getBoundingClientRect().top<line)n=i});
   const area=nav.classList.contains('article-toc')?document.querySelector('.article-prose'):document.querySelector('main');const r=area.getBoundingClientRect();nav.style.setProperty('--read',Math.min(1,Math.max(0,(line-r.top)/(r.height-innerHeight*.4))));
   if(n===cur||!items.length)return;cur=n;items.forEach(([a],i)=>i===n?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current'));
   const row=nav.querySelector('.row')||nav;if(row.scrollWidth>row.clientWidth+4&&getComputedStyle(row).overflowX==='auto')row.scrollTo({left:items[n][0].offsetLeft-row.offsetLeft-parseFloat(getComputedStyle(row).paddingLeft),behavior:'smooth'})};
  const ask=()=>{if(!queued){queued=true;requestAnimationFrame(update)}};addEventListener('scroll',ask,{passive:true});addEventListener('resize',ask);update();
 }
 const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
 // Tables and terms become tabs; links from elsewhere on the page still reach the right one.
 for(const box of document.querySelectorAll('.sheets')){
  const tabs=[...box.querySelectorAll('.sheets-nav a')],panels=tabs.map(a=>document.getElementById(a.hash.slice(1)));if(tabs.length<2||panels.some(x=>!x))continue;
  box.classList.add('tabbed');box.querySelector('.sheets-nav').setAttribute('role','tablist');
  const show=n=>tabs.forEach((a,i)=>{a.setAttribute('aria-selected',i===n);a.tabIndex=i===n?0:-1;panels[i].hidden=i!==n});
  tabs.forEach((a,i)=>{a.id='tab-'+panels[i].id;a.setAttribute('role','tab');a.setAttribute('aria-controls',panels[i].id);panels[i].setAttribute('role','tabpanel');panels[i].setAttribute('aria-labelledby',a.id);
   a.addEventListener('click',e=>{e.preventDefault();show(i)});a.addEventListener('keydown',e=>{const d={ArrowRight:1,ArrowLeft:-1}[e.key];if(d){e.preventDefault();const n=(i+d+tabs.length)%tabs.length;show(n);tabs[n].focus()}})});
  const from=hash=>{const e=hash.length>1&&document.getElementById(decodeURIComponent(hash.slice(1))),n=e?panels.findIndex(p=>p.contains(e)):-1;if(n>=0)show(n);return n>=0};
  if(from(location.hash))document.getElementById(location.hash.slice(1)).scrollIntoView();else show(0);
  addEventListener('hashchange',()=>from(location.hash)&&box.scrollIntoView());
  document.addEventListener('click',e=>{const a=e.target.closest?.('a[href^="#"]');if(a&&!box.contains(a))from(a.hash)},true);
 }
 addEventListener('beforeprint',()=>{document.querySelectorAll('.sheets-body>[hidden]').forEach(e=>e.hidden=false);document.querySelectorAll('main details').forEach(e=>e.open=true)});
 // Pointing at a feature moves the photograph in a little; numbered callouts follow the text.
 const spots=[[1.18,-4,2],[1.18,4,-2],[1.1,0,0],[1.18,-4,-2]],groups=[];
 if(!still)for(const t of document.querySelectorAll('.tour-photo')){const img=t.querySelector('.tour-view img');if(img)t.querySelectorAll('.step').forEach((e,n)=>{const at=([z,x,y])=>{img.style.setProperty('--zoom',z);img.style.setProperty('--px',x+'%');img.style.setProperty('--py',y+'%')};e.addEventListener('pointerenter',()=>at(spots[n%spots.length]));e.addEventListener('pointerleave',()=>at([1,0,0]))})}
 for(const t of document.querySelectorAll('.tour .practical-legend')){const marks=[...t.closest('.tour').querySelectorAll('.tour-view svg text')];groups.push([[...t.children],n=>marks.forEach(m=>{const on=m.textContent.trim()===String(n+1),c=m.previousElementSibling;if(/^\d$/.test(m.textContent.trim())){m.classList.toggle('on',on&&c?.tagName==='circle');if(c?.tagName==='circle')c.classList.toggle('on',on)}})])}
 if(groups.length){let queued=false;const now=groups.map(()=>-1);
  const update=()=>{queued=false;groups.forEach(([els,act],g)=>{let n=0,best=1e9;els.forEach((e,i)=>{const r=e.getBoundingClientRect(),d=Math.abs((r.top+r.bottom)/2-innerHeight*.52);if(d<best){best=d;n=i}});if(n!==now[g]){now[g]=n;els.forEach((e,i)=>e.classList.toggle('on',i===n));act(n)}})};
  addEventListener('scroll',()=>{if(!queued){queued=true;requestAnimationFrame(update)}},{passive:true});update()}
 // Picture row: buttons, and dragging with a mouse.
 for(const rail of document.querySelectorAll('.rail')){const row=rail.querySelector('ul'),go=document.createElement('div');go.className='rail-go';go.innerHTML='<button type="button" aria-label="Back">←</button><button type="button" aria-label="Forward">→</button>';rail.querySelector('.rail-head').append(go);
  const [back,on]=go.children,step=d=>row.scrollBy({left:d*row.clientWidth*.7,behavior:still?'auto':'smooth'}),mark=()=>{back.disabled=row.scrollLeft<8;on.disabled=row.scrollLeft>row.scrollWidth-row.clientWidth-8;go.hidden=row.scrollWidth<=row.clientWidth+8};back.onclick=()=>step(-1);on.onclick=()=>step(1);row.addEventListener('scroll',mark,{passive:true});addEventListener('resize',mark);mark();
  let x=0,moved=0,held=false;row.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button===0){held=true;x=e.clientX;moved=0}});addEventListener('pointermove',e=>{if(!held)return;const d=e.clientX-x;x=e.clientX;moved+=Math.abs(d);if(moved>4){row.style.scrollSnapType='none';row.scrollLeft-=d}});addEventListener('pointerup',()=>{held=false;row.style.scrollSnapType=''});
  row.addEventListener('dragstart',e=>e.preventDefault());row.addEventListener('click',e=>{if(moved>6){e.preventDefault();moved=0}},true)}
 // The picture of a clicked card grows into the picture at the top of the next page.
 document.addEventListener('click',e=>{const a=e.target.closest?.('.catalog-card a,a.catalog-card'),img=a&&(a.closest('.catalog-card')).querySelector('img');if(img)img.style.viewTransitionName='part'});
 addEventListener('pageshow',e=>{if(e.persisted)document.querySelectorAll('.catalog-card img').forEach(i=>i.style.viewTransitionName='')});
 // A part shaped on a product page arrives with the inquiry.
 const box=document.querySelector('#quote-form textarea[name=message]');
 if(box&&!box.value)try{const text=sessionStorage.getItem('zufek_part');if(text){box.value=text;sessionStorage.removeItem('zufek_part')}}catch{}
})();
