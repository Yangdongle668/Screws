// Small behaviours shared by every page except the home page.
(()=>{
 // The link for the section being read stays marked, and the line under it shows progress.
 const nav=document.querySelector('.onpage,.article-toc');
 if(nav){
  const items=[...nav.querySelectorAll('a[href^="#"]')].map(a=>[a,document.getElementById(a.hash.slice(1))]).filter(x=>x[1]);let cur=-1,queued=false;
  const update=()=>{queued=false;const line=innerHeight*.35;let n=0;items.forEach(([,e],i)=>{if(e.getBoundingClientRect().top<line)n=i});
   const area=nav.classList.contains('article-toc')?document.querySelector('.article-prose'):document.querySelector('main');const r=area.getBoundingClientRect();nav.style.setProperty('--read',Math.min(1,Math.max(0,(line-r.top)/(r.height-innerHeight*.4))));
   if(n===cur||!items.length)return;cur=n;items.forEach(([a],i)=>i===n?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current'));
   const row=nav.querySelector('.row')||nav;if(row.scrollWidth>row.clientWidth+4&&getComputedStyle(row).overflowX==='auto')row.scrollTo({left:items[n][0].offsetLeft-row.offsetLeft-24,behavior:'smooth'})};
  const ask=()=>{if(!queued){queued=true;requestAnimationFrame(update)}};addEventListener('scroll',ask,{passive:true});addEventListener('resize',ask);update();
 }
 // The picture of a clicked card grows into the picture at the top of the next page.
 document.addEventListener('click',e=>{const a=e.target.closest?.('.catalog-card a,a.catalog-card'),img=a&&(a.closest('.catalog-card')).querySelector('img');if(img)img.style.viewTransitionName='part'});
 addEventListener('pageshow',e=>{if(e.persisted)document.querySelectorAll('.catalog-card img').forEach(i=>i.style.viewTransitionName='')});
 // A part shaped on a product page arrives with the inquiry.
 const box=document.querySelector('#quote-form textarea[name=message]');
 if(box&&!box.value)try{const text=sessionStorage.getItem('zufek_part');if(text){box.value=text;sessionStorage.removeItem('zufek_part')}}catch{}
})();
