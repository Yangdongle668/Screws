// 3D parts on product and process pages. Nothing loads here unless the page has one of these sections.
import {clamp,mix,smooth} from './screw.js';
import {$,still,seg,swatch,press,view} from './view.js';
import {maker} from './maker.js';
import {bench} from './bench.js';

// Scrolling through the opening scene runs the operation; the slider moves the page to the same moment.
function run(box){
 const v=view(box.querySelector('canvas'));if(!v){box.style.setProperty('--still',`url(/stills/${location.pathname.split('/')[2]}.webp)`);box.classList.add('flat');return null}
 const [from,to]=box.dataset.run.split(',').map(Number),stage=box.querySelector('.stage'),range=box.querySelector('input'),sw=box.querySelector('.sw');
 const flat=[.02,-.03,.52,-1.571,.2],check=[.02,-.045,.46,-1.571,0],pose=t=>{const f=smooth(seg(t,4.5,4.9)),tall=v.w<v.h*1.1?1.42:1;return k=>mix(flat[k],check[k],f)*(k===2?tall:1)};
 const draw=maker(v,box.querySelector('#calls'),pose);let at=0,finish='black';
 if(sw){sw.innerHTML=['zinc','black','nickel'].map(swatch).join('');sw.onclick=e=>{const b=e.target.closest('button');if(b){finish=b.dataset.v;press(sw,finish)}};press(sw,finish)}
 const top=()=>box.getBoundingClientRect().top+scrollY-(parseFloat(getComputedStyle(stage).top)||0),track=()=>box.offsetHeight-stage.offsetHeight,A=.1,B=.94;
 range.oninput=()=>scrollTo({top:top()+track()*mix(A,B,range.value/1000),behavior:'instant'});
 return now=>{if(!v.on)return;v.size();v.coast();const goal=seg(clamp((scrollY-top())/track()),A,B);at=still||Math.abs(goal-at)<.0004?goal:mix(at,goal,.12);
  if(document.activeElement!==range||!range.matches(':active'))range.value=at*1000;range.style.setProperty('--p',at);box.classList.toggle('moving',at>.04);const t=mix(from,to,at);if(!v.settled(now,t,finish,still||t>=.4||now))draw(t,now,finish)}}

function part(box){
 return bench({fixed:box.dataset.type,quote:(product,text)=>{try{sessionStorage.setItem('zufek_part',text)}catch{}location.href='/request-a-quote/?product='+product}})}

const frames=[];for(const [q,f] of [['[data-run]',run],['.part[data-type]',part]]){const e=$(q);if(e)try{const x=f(e);if(x)frames.push(x);if(q!=='[data-run]'&&!x.drawn)e.classList.add('flat')}catch(e){console.error(e)}}
const loop=now=>{frames.forEach(f=>f(now));requestAnimationFrame(loop)};if(frames.length)requestAnimationFrame(loop);
