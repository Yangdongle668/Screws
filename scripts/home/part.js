// 3D parts on product and process pages. Nothing loads here unless the page has one of these sections.
import {clamp,mix,smooth} from './screw.js';
import {$,still,seg,swatch,press,view} from './view.js';
import {maker} from './maker.js';
import {bench} from './bench.js';

function run(box){
 const v=view(box.querySelector('canvas'));if(!v){box.classList.add('flat');return null}
 const [from,to]=box.dataset.run.split(',').map(Number),range=box.querySelector('input'),play=box.querySelector('.play'),sw=box.querySelector('.sw'),TIME=(to-from)*2600,HOLD=1600;
 const flat=[0,.02,.6,-1.571,.2],check=[0,0,.54,-1.571,0],pose=t=>{const f=smooth(seg(t,4.5,4.9)),tall=v.w<v.h*1.5?1.3:1;return k=>mix(flat[k],check[k],f)*(k===2?tall:1)};
 const draw=maker(v,box.querySelector('#calls'),pose);let at=still?1:0,playing=!still,rest=0,last=0,finish='black';
 if(sw){sw.innerHTML=['zinc','black','nickel'].map(swatch).join('');sw.onclick=e=>{const b=e.target.closest('button');if(b){finish=b.dataset.v;press(sw,finish);if(at<.8)at=1;playing=false;label()}};press(sw,finish)}
 const label=()=>play.textContent=playing?'Pause':'Play';label();
 play.onclick=()=>{playing=!playing;if(playing&&at>=1)at=0;label()};range.oninput=()=>{at=range.value/1000;playing=false;label()};
 return now=>{const d=Math.min(now-last,100);last=now;if(!v.on)return;v.size();v.coast();
  if(playing){if(at<1)at=clamp(at+d/TIME);else if((rest+=d)>HOLD){at=0;rest=0}range.value=at*1000}
  range.style.setProperty('--p',at);draw(mix(from,to,at),now,finish)}}

function part(box){
 return bench({fixed:box.dataset.type,quote:(product,text)=>{try{sessionStorage.setItem('zufek_part',text)}catch{}location.href='/request-a-quote/?product='+product}})}

const frames=[];for(const [q,f] of [['[data-run]',run],['.part[data-type]',part]]){const e=$(q);if(e)try{const x=f(e);if(x)frames.push(x);if(q!=='[data-run]'&&!e.querySelector('#b3').getContext('webgl2'))e.classList.add('flat')}catch(e){console.error(e)}}
const loop=now=>{frames.forEach(f=>f(now));requestAnimationFrame(loop)};if(frames.length)requestAnimationFrame(loop);
