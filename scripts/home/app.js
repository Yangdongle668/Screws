import * as T from './vendor/three.module.js';
import {clamp,mix,smooth} from './screw.js';
import {$,still,small,seg,swatch,press,head$,view} from './view.js';
import {maker} from './maker.js';
import {bench} from './bench.js';
const home=$('main.home');

// ---- Making a screw, driven by scroll ----
let pick='black';
function story(){
 const v=view($('#c3'));if(!v){home.classList.add('flat');return null}
 const steps=[...document.querySelectorAll('#steps li')],hero=$('.intro'),hint=$('.hint'),stage=$('.stage'),calls=$('#calls'),strike=$('#steps li:nth-child(2) h2'),C=['#10233f','#10233f','#0a182d','#0a182d','#10233f','#ffffff'].map(c=>new T.Color(c)),bg=new T.Color();
 $('#rail').innerHTML=['Cut','Head','Thread','Finish','Inspect'].map((n,k)=>`<a href="#process" data-k="${k+1}"><i></i>${n}</a>`).join('');const rail=document.querySelectorAll('#rail i');$('#rail').onclick=e=>{const a=e.target.closest('a');if(a){e.preventDefault();go(+a.dataset.k)}};
 const box=$('#finish');box.innerHTML=['zinc','black','nickel'].map(swatch).join('');box.onclick=e=>{const b=e.target.closest('button');if(b){pick=b.dataset.v;press(box,pick)}};press(box,pick);
 // Poses: x, y (share of the view), length share of the view, axis turn, tilt toward the viewer.
 const wide=[[.16,-.07,.51,-1.33,.5],[.02,.02,.5,-1.571,.14],[-.04,.03,.43,-1.571,-.3],[.12,.03,.44,-1.571,.24],[.13,.03,.46,-.98,.5],[.18,.035,.45,-1.571,0]],
 tall=[[0.05,0.035,0.877,-.8,.55],[0,.03,.8,-1.571,.14],[-.07,.03,.68,-1.571,-.3],[0,.03,.76,-1.571,.24],[.02,.05,.94,-.9,.5],[0,.03,.76,-1.571,0]];
 const pose=t=>{const fitTall=Math.min(1,v.h/v.w*.58),shortPhone=v.w<641?Math.max(.55,Math.min(1,(v.h/v.w-.75)/1.04)):1,poses=v.w<v.h*1.05?tall.map((p,n)=>shortPhone<1?[p[0]+(n?0:(1-shortPhone)*.25),p[1]+(1-shortPhone)*(n?.33:.12),p[2]*(p[3]===-1.571?1:shortPhone),p[3],p[4]]:p[3]===-1.571?p:[p[0]+(1-fitTall)*.3,p[1]-(1-fitTall)*.1,p[2]*fitTall,p[3],p[4]]):wide,i=Math.min(4,Math.floor(t)),f=smooth(seg(t-i,.3,.95)),a=poses[i],b=poses[Math.min(5,i+1)];return k=>mix(a[k],b[k],f)};
 const draw=maker(v,calls,pose);let t=0;
 return now=>{
  const el=$('#story'),raw=clamp((scrollY-el.offsetTop+head$.offsetHeight)/(el.offsetHeight-stage.offsetHeight))*5.7,goal=raw;if(!v.on)return;v.size();
  t=still||Math.abs(goal-t)<.0005?goal:mix(t,goal,.11);v.coast();if(v.settled(now,t,pick,still||t>=.4||now))return;
  const i=Math.min(4,Math.floor(t)),{head,strike:hit}=draw(t,now,pick);
  bg.copy(C[i]).lerp(C[Math.min(5,i+1)],smooth(seg(t-i,.45,.75)));stage.style.backgroundColor='#'+bg.getHexString();const light=t>4.6;stage.style.color=light?'#14243c':'#fff';
  const show=(e,o)=>{e.style.opacity=o;e.style.visibility=o>.01?'visible':'hidden'};show(hero,1-seg(t,.08,.35));show(hint,1-seg(t,.05,.2));hero.style.transform=`translateY(${-seg(t,0,.4)*60}px)`;
  steps.forEach((e,k)=>{const c=k+1,o=seg(t,c-.55,c-.38)*(k===4?1:1-seg(t,c+.3,c+.43));show(e,o);e.style.transform=`translateY(${(1-seg(t,c-.55,c-.3))*36}px)`});
  // the title is upset by the same strikes as the head
  strike.style.fontWeight=Math.round(mix(200,600,head));strike.style.transform=`scaleY(${1-.12*hit})`;strike.style.transformOrigin='0 100%';strike.style.width='max-content';
  rail.forEach((e,k)=>e.style.transform=`scaleX(${seg(t,k+.45,k+1.45)})`);
  }}

// ---- Industries: tabs that move on by themselves ----
function industries(){
 const box=$('#industries'),tabs=[...box.querySelectorAll('[role=tab]')],panels=[...box.querySelectorAll('.panel')],pics=[...box.querySelectorAll('.pics img')],auto=$('#autoplay'),HOLD=5500;
 let cur=0,spent=0,last=0,seen=false,hover=false,playing=!still;
 const show=n=>{spent=0;if(n===cur)return;tabs.forEach((e,i)=>{e.setAttribute('aria-selected',i===n);e.tabIndex=i===n?0:-1;e.style.setProperty('--p',0)});panels.forEach((e,i)=>e.hidden=i!==n);pics.forEach((e,i)=>e.className=i===n?'on':i===cur?'was':'');cur=n;
  const row=tabs[0].parentElement,t=tabs[n];if(row.scrollWidth>row.clientWidth)row.scrollTo({left:t.offsetLeft-row.offsetLeft-20,behavior:still?'auto':'smooth'})};
 tabs.forEach((e,i)=>{e.onclick=v=>{if(v.ctrlKey||v.metaKey||v.shiftKey)return;v.preventDefault();show(i)};e.onkeydown=v=>{const k={ArrowRight:1,ArrowLeft:-1}[v.key];if(k){v.preventDefault();show((cur+k+tabs.length)%tabs.length);tabs[cur].focus()}}});
 const label=()=>auto.textContent=playing?'Pause':'Play';auto.hidden=still;label();auto.onclick=()=>{playing=!playing;label()};
 box.addEventListener('pointerover',e=>hover=e.pointerType==='mouse'&&!!e.target.closest('.tabs,.where')&&e.target!==auto);box.addEventListener('pointerleave',()=>hover=false);
 new IntersectionObserver(e=>{seen=e[0].isIntersecting;if(seen)pics.forEach(p=>p.loading='eager')},{threshold:.35}).observe(box.querySelector('.where'));
 return now=>{const d=Math.min(now-last,100);last=now;if(seen&&playing&&!hover&&!box.querySelector('.tabs :focus-visible,.panel :focus-visible'))spent+=d;
  if(spent>=HOLD&&pics[(cur+1)%pics.length].complete)show((cur+1)%tabs.length);if(seen)tabs[cur].style.setProperty('--p',playing?Math.min(1,spent/HOLD):1)}}

// ---- Quote ----
// Sections can be removed in the visual editor, so every part of this script works without the others.
const drop=$('.drop');
if(drop){const file=drop.querySelector('input'),named=()=>$('#fn').textContent=file.files[0]?.name||'Drop a drawing here, or choose a file';file.onchange=named;file.form?.addEventListener('reset',()=>setTimeout(named));
for(const [n,o]of [['dragover',1],['dragleave',0],['drop',0]])drop.addEventListener(n,()=>drop.classList.toggle('over',!!o))}
// The mobile contact bar would cover the process steps, so it waits until the story has passed.
const dock=new IntersectionObserver(e=>{for(const x of e)seen[x.target.id]=x.isIntersecting;document.documentElement.classList.toggle('home-dock',!seen.story&&!seen.quote)}),seen={story:!!$('#story')};for(const id of ['story','quote'])if($('#'+id))dock.observe($('#'+id));
const go=k=>{const s=$('#story');scrollTo({top:s.offsetTop-head$.offsetHeight+(s.offsetHeight-$('.stage').offsetHeight)*(k===5?5.5:k+.05)/5.7,behavior:still?'auto':'smooth'})};
let frames=[];const quote=(product,text)=>{const f=$('#quote-form')?.elements;if(!f?.product||!f.message){try{sessionStorage.setItem('zufek_part',text)}catch{}location.href='/request-a-quote/?product='+product;return}f.product.value=product;f.message.value=text;$('#quote-form').scrollIntoView({behavior:still?'auto':'smooth'});f.message.focus({preventScroll:true})};
for(const f of [story,()=>bench({quote}),industries])try{{const x=f();if(x)frames.push(x)}}catch(e){console.error(e)}
const loop=now=>{frames=frames.filter(f=>{try{f(now);return true}catch(e){console.error(e)}});requestAnimationFrame(loop)};requestAnimationFrame(loop);
