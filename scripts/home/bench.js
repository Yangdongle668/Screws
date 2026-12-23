import * as T from './vendor/three.module.js';
import {Screw,spec,lerp,metal,FINISH,clamp,mix,pitchOf} from './screw.js';
import {drawing,outline} from './drawing.js';
import {DRIVES,drivesFor,icon} from './drives.js';
import {$,still,small,swatch,press,view} from './view.js';
// ---- Bench ----
const TYPES=[['shoulder','Shoulder'],['captive','Captive'],['set','Set screw'],['flange','Flange'],['thumb','Knurled thumb'],['security','Security'],['hollow','Hollow'],['special','Countersunk']];
const PRODUCT={shoulder:'shoulder-screws',captive:'captive-screws',set:'set-screws',flange:'flange-screws',thumb:'knurled-thumb-screws',security:'security-screws',hollow:'hollow-screws',special:'special-head-screws'};
export const st={type:'shoulder',m:8,t:18,s:14,drive:'hex',mat:'steel'};
// Keeps the chosen drive while it suits the screw type, otherwise takes that type's usual one.
const part=()=>{const all=drivesFor(st.type).flat();return{...st,drive:all.includes(st.drive)?st.drive:all[0]}};
// `fixed` keeps the bench on one screw type, for product pages. `use` receives the chosen part as text.
export function bench({fixed,quote}={}){
 if(fixed)st.type=fixed;
 const v=view($('#b3')),mat=metal(),screw=new Screw(mat),rig=new T.Group();rig.add(screw);v?.scene.add(rig);let from=spec(st.type,part()),to=from,t0=0,p=from,done=true;screw.build(p);const col=new T.Color(FINISH.steel.c);
 const types=$('#types');if(types)types.innerHTML=TYPES.map(([k,n])=>`<button type="button" data-v="${k}">${outline(spec(k,{m:8,t:16,s:10,drive:'hex'}))}${n}</button>`).join('');const mats=$('#mat');mats.innerHTML=Object.keys(FINISH).map(swatch).join('');
 const drives=$('#drive'),groups=['Everyday','Restricted or special'];let shown='';
 function options(k){if(shown!==st.type){shown=st.type;drives.innerHTML=drivesFor(st.type).map((g,i)=>g.length?`<div role="group" aria-label="${groups[i]}"><small>${groups[i]}</small><div>${g.map(d=>`<button type="button" data-v="${d}">${icon(d)}${DRIVES[d].name}</button>`).join('')}</div></div>`:'').join('')}press(drives,k);$('#drive-tip').textContent=DRIVES[k].tip}
 function change(){if(!v)$('.view').style.setProperty('--still',`url(/stills/${st.type}.webp)`);from=p;const c=part();to=spec(st.type,c);t0=performance.now();done=false;if(types)press(types,st.type);options(c.drive);press(mats,st.mat);
  const sh=['shoulder','captive'].includes(st.type);$('#s').disabled=!sh;if(fixed)$('#s').parentElement.hidden=!sh;
  $('#m-out').textContent='M'+st.m+'×'+pitchOf(st.m);$('#t-out').textContent=st.t+' mm';$('#s-out').textContent=sh?st.s+' mm':'none';$('#dwg').innerHTML=drawing(to,st);fit()}
 const fit=()=>{const g=$('#dwg svg'),k=Math.min(g.clientWidth/g.dataset.w,g.clientHeight/g.dataset.h);g.style.setProperty('--fs',(small()?14:16)/k+'px')};new ResizeObserver(fit).observe($('#dwg'));
 if(types)types.onclick=e=>{const b=e.target.closest('button');if(b){st.type=b.dataset.v;change()}};drives.onclick=e=>{const b=e.target.closest('button');if(b){st.drive=b.dataset.v;change()}};mats.onclick=e=>{const b=e.target.closest('button');if(b){st.mat=b.dataset.v;change()}};
 for(const k of ['m','t','s'])$('#'+k).oninput=e=>{st[k]=+e.target.value;change()};change();
 $('#use').onclick=()=>{const n=TYPES.find(x=>x[0]===st.type)[1];quote(PRODUCT[st.type],`${(n).replace(/ screw$/,'')} screw, M${st.m}×${pitchOf(st.m)}, thread length ${st.t} mm${$('#s').disabled?'':', shoulder length '+st.s+' mm'}, drive: ${DRIVES[part().drive].say}, ${FINISH[st.mat].name.toLowerCase()}. Quantity: `)};
 return Object.assign(now=>{if(!v?.on)return;v.size();v.coast();if(!done){let k=still?1:clamp((now-t0)/520);done=k>=1;k=done?1:1-Math.pow(1-k,3)*Math.cos(k*5);p=lerp(from,to,k);if(done)p=to;screw.build(p)}
  col.lerp(new T.Color(FINISH[st.mat].c),still?1:.12);mat.color.copy(col);mat.roughness=mix(mat.roughness,FINISH[st.mat].r,.12);
  const [W,H]=v.world(),len=p.H+p.Ls+p.Ln+p.Lt,s=Math.min(W*.86/(len*.72+p.R*1.3),H*.88/(len*.5+p.R*1.9));rig.scale.setScalar(mix(rig.scale.x,s,still?1:.14));const a=.98;rig.rotation.set(.3,.62,a,'YXZ');screw.position.y=mix(screw.position.y,-(screw.top+screw.end)/2,still?1:.2);screw.rotation.y=v.spin+(still?0:now*.0003);v.r.render(v.scene,v.cam)},{drawn:!!v})}
