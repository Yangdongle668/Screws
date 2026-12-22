import * as T from './vendor/three.module.js';
import {Screw,spec,lerp,blank,headed,metal,studio,FINISH,clamp,mix,smooth,TAU,pitchOf} from './screw.js';
import {drawing,outline} from './drawing.js';
const $=s=>document.querySelector(s),still=matchMedia('(prefers-reduced-motion:reduce)').matches,small=()=>innerWidth<=640;
const seg=(t,a,b)=>clamp((t-a)/(b-a)),swatch=(k)=>`<button type="button" data-v="${k}" style="--c:${FINISH[k].c}"><i></i>${FINISH[k].name}</button>`;
const press=(box,v)=>box.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===v));

function view(canvas){
 let r;try{r=new T.WebGLRenderer({canvas,antialias:true,alpha:true})}catch(e){return null}r.setPixelRatio(Math.min(devicePixelRatio,small()?1.75:2));r.toneMapping=T.ACESFilmicToneMapping;
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(22,1,1,1000);scene.environment=studio(r);cam.position.z=150;
 const v={r,scene,cam,w:0,h:0,on:true,spin:0,vel:0,drag:false};
 v.size=()=>{const w=canvas.clientWidth,h=canvas.clientHeight;if(w===v.w&&h===v.h)return false;v.w=w;v.h=h;r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();return true};
 v.world=()=>{const h=2*150*Math.tan(11*Math.PI/180);return[h*cam.aspect,h]};
 let lx=0,ly=0;canvas.addEventListener('pointerdown',e=>{v.drag=true;lx=e.clientX;ly=e.clientY;canvas.setPointerCapture(e.pointerId)});
 canvas.addEventListener('pointermove',e=>{if(!v.drag)return;const d=(e.clientX-lx)+(e.clientY-ly);lx=e.clientX;ly=e.clientY;v.vel=d*.011;v.spin+=v.vel});
 for(const n of ['pointerup','pointercancel'])canvas.addEventListener(n,()=>v.drag=false);
 v.coast=()=>{if(!v.drag){v.vel*=.95;v.spin+=v.vel}};
 new IntersectionObserver(e=>v.on=e[0].isIntersecting).observe(canvas);return v}

// ---- Making a screw, driven by scroll ----
const DEMO={m:8,t:22,s:16,drive:'hex'},DONE=spec('shoulder',DEMO),BLANK=blank(DONE),HEADED=headed(DONE);
let pick='black';
function story(){
 const v=view($('#c3'));if(!v){document.body.classList.add('flat');return null}
 const mat=metal(),screw=new Screw(mat,small()?96:144),part=new T.Group(),rig=new T.Group();screw.rotation.order='YXZ';part.add(screw);rig.add(part);v.scene.add(rig);
 const tool=new T.MeshStandardMaterial({metalness:1,roughness:.45,color:'#6d7886',side:T.DoubleSide});
 const wire=new T.Mesh(new T.CylinderGeometry(BLANK.R,BLANK.R,120,64),mat);part.add(wire);
 const R=DONE.R,punch=new T.Mesh(new T.LatheGeometry([[0,0],[R*.97,0],[R,-.6],[R,-DONE.H*.55],[R+.6,-DONE.H*.62],[12,-DONE.H*.62],[12.6,-DONE.H*.55],[12.6,26],[9,27],[9,70],[0,60]].map(p=>new T.Vector2(...p)),80),tool);part.add(punch);
 // Flat dies: teeth face the part, the block runs across it.
 const sh=new T.Shape(),n=16,P=DONE.P,A=.62*P;sh.moveTo(6,0);sh.lineTo(0,0);for(let i=0;i<n;i++)for(const [q,x]of [[.1,0],[.42,-A],[.58,-A],[.9,0]])sh.lineTo(x,-(i+q)*P);sh.lineTo(0,-n*P);sh.lineTo(6,-n*P);
 const dg=new T.ExtrudeGeometry(sh,{depth:30,bevelEnabled:false});dg.translate(0,0,-15);const dies=[0,1].map(k=>{const m=new T.Mesh(dg,tool);m.rotation.y=k*Math.PI;part.add(m);return m});
 const steps=[...document.querySelectorAll('#steps li')],hero=$('.hero'),hint=$('.hint'),stage=$('.stage'),calls=$('#calls'),strike=$('#steps li:nth-child(2) h2'),svg=calls.querySelector('svg'),C=['#10233f','#10233f','#0a182d','#0a182d','#10233f','#ffffff'].map(c=>new T.Color(c)),bg=new T.Color();
 $('#rail').innerHTML=['Cut','Head','Thread','Finish','Inspect'].map((n,k)=>`<a href="#process" data-k="${k+1}"><i></i>${n}</a>`).join('');const rail=document.querySelectorAll('#rail i');$('#rail').onclick=e=>{const a=e.target.closest('a');if(a){e.preventDefault();go(+a.dataset.k)}};
 const box=$('#finish');box.innerHTML=['zinc','black','nickel'].map(swatch).join('');box.onclick=e=>{const b=e.target.closest('button');if(b){pick=b.dataset.v;press(box,pick)}};press(box,pick);
 // Poses: x, y (share of the view), length share of the view, axis turn, tilt toward the viewer.
 const wide=[[.16,-.07,.51,-1.33,.5],[.02,.02,.5,-1.571,.14],[-.04,.03,.43,-1.571,-.3],[.12,.03,.44,-1.571,.24],[.13,.03,.46,-.98,.5],[.18,.035,.45,-1.571,0]],
 tall=[[.02,-.02,1.02,-.8,.55],[0,.03,.8,-1.571,.14],[-.07,.03,.68,-1.571,-.3],[0,.03,.76,-1.571,.24],[.02,.05,.94,-.9,.5],[0,.03,.76,-1.571,0]];
 let t=0,last=-1,mix4=0;const cur=new T.Color(FINISH[pick].c);
 const labels=[['Ø'+(DONE.R*2).toFixed(1),'head'],['Ø'+DONE.rs*2,'sh'],['M8×1.25','th'],[(DONE.H+DONE.Ls+DONE.Ln+DONE.Lt).toFixed(1),'len']].map(([x])=>{const b=document.createElement('b');b.textContent=x;calls.append(b);return b});
 const V=new T.Vector3(),pt=(x,y)=>{V.set(x,y,0);part.localToWorld(V);V.project(v.cam);return[(V.x+1)/2*v.w,(1-V.y)/2*v.h]};
 return now=>{
  const el=$('#story'),raw=clamp((scrollY-el.offsetTop+head$.offsetHeight)/(el.offsetHeight-stage.offsetHeight))*5.7,goal=raw;if(!v.on)return;v.size();
  t=still||Math.abs(goal-t)<.0005?goal:mix(t,goal,.11);v.coast();
  // 0 finished, 0.35–1 back to a blank, 1.4–2.3 two strikes, 2.6–3.5 thread, 3.7–4.4 finish, 4.6–5 inspect
  const un=smooth(seg(t,.3,.95)),h1=smooth(seg(t,1.5,1.66)),h2=smooth(seg(t,1.95,2.1)),head=h1*.5+h2*.5,th=smooth(seg(t,2.72,3.4));
  let p;if(t<1.2)p=lerp(DONE,BLANK,un);else if(t<2.5)p=lerp(BLANK,HEADED,head);else p=lerp(HEADED,DONE,th);
  const key=t<1.2?'a'+un.toFixed(4):t<2.5?'b'+head.toFixed(4):'c'+th.toFixed(4);if(key!==last){screw.build(p);last=key}
  const fitTall=Math.min(1,v.h/v.w*.58),poses=v.w<v.h*1.05?tall.map(p=>p[3]===-1.571?p:[p[0]+(1-fitTall)*.3,p[1]-(1-fitTall)*.1,p[2]*fitTall,p[3],p[4]]):wide,i=Math.min(4,Math.floor(t)),f=smooth(seg(t-i,.3,.95)),a=poses[i],b=poses[Math.min(5,i+1)],g=k=>mix(a[k],b[k],f),[W,H]=v.world();
  const len=mix(BLANK.H+BLANK.Ls+BLANK.Lt,DONE.H+DONE.Ls+DONE.Ln+DONE.Lt,t<1?1-un:1),s=Math.min(W,H*2.1)*g(2)/len;
  rig.position.set(g(0)*W,g(1)*H,0);rig.rotation.set(0,0,0);rig.scale.setScalar(s);part.rotation.set(g(4)*Math.cos(g(3)),g(4)*Math.sin(g(3)),g(3),'YXZ');part.position.set(0,0,0);
  const mid=(screw.top+screw.end)/2;part.position.set(-Math.sin(-part.rotation.z)*mid*1,-Math.cos(part.rotation.z)*mid,0);
  screw.rotation.y=v.spin+t*TAU*.55*(t<2.5?1:1)+th*TAU*3+(still?0:(1-seg(t,0,.4))*now*.00025);
  // stock wire leaves as the blank is cut
  const w=smooth(seg(t,.55,.95)),cut=smooth(seg(t,1,1.4));wire.visible=t>.5&&t<1.5;wire.position.y=screw.end-60-mix(130,.35,w)-cut*75;
  const st=x=>Math.sin(clamp(x)*Math.PI),down=Math.max(st(seg(t,1.36,1.9)),st(seg(t,1.82,2.36)));punch.visible=t>1.2&&t<2.5;punch.position.y=screw.top+(1-Math.pow(down,.8))*46;
  const near=smooth(seg(t,2.5,2.75))*(1-smooth(seg(t,3.42,3.62)));dies.forEach((d,k)=>{const q=k?-1:1;d.visible=near>0;d.position.set(q*(p.rp-p.amp/2+A+(1-near)*34+(1-th)*A*.5),screw.z0-k*P/2,q*(th-.5)*26)});
  // finish sweep, tip to head
  const fin=seg(t,3.72,4.2)*(1-seg(t,4.62,4.86));mat.sweep.value=t>3.6&&t<4.95?mix(screw.end-2,screw.top+2,fin):-1000;cur.lerp(new T.Color(FINISH[pick].c),still?1:.12);mat.to.value.copy(cur);mat.toR.value=FINISH[pick].r;
  bg.copy(C[i]).lerp(C[Math.min(5,i+1)],smooth(seg(t-i,.45,.75)));stage.style.backgroundColor='#'+bg.getHexString();const light=t>4.6;stage.style.color=light?'#14243c':'#fff';
  const show=(e,o)=>{e.style.opacity=o;e.style.visibility=o>.01?'visible':'hidden'};show(hero,1-seg(t,.08,.35));show(hint,1-seg(t,.05,.2));hero.style.transform=`translateY(${-seg(t,0,.4)*60}px)`;
  steps.forEach((e,k)=>{const c=k+1,o=seg(t,c-.55,c-.38)*(k===4?1:1-seg(t,c+.3,c+.43));show(e,o);e.style.transform=`translateY(${(1-seg(t,c-.55,c-.3))*36}px)`});
  // the title is upset by the same strikes as the head
  strike.style.fontWeight=Math.round(mix(200,600,head));strike.style.transform=`scaleY(${1-.12*Math.max(st(seg(t,1.55,1.75)),st(seg(t,2,2.2)))})`;strike.style.transformOrigin='0 100%';strike.style.width='max-content';
  rail.forEach((e,k)=>e.style.transform=`scaleX(${seg(t,k+.45,k+1.45)})`);
  const m=smooth(seg(t,4.95,5.3));calls.style.opacity=m;if(m>0){part.updateWorldMatrix(true,true);
   const k=s=>s,q=screw.p,top=q.H,e=screw.end,L=[[pt(q.R,q.H*.5),pt(-q.R,q.H*.5)],[pt(q.rs,-q.Ls/2),pt(-q.rs,-q.Ls/2)],[pt(q.rp+q.amp/2,screw.z0-q.Lt/2),pt(-q.rp-q.amp/2,screw.z0-q.Lt/2)]],gap=clamp(v.h*.07,34,70),[x1,yh]=pt(-q.R,top),[x2]=pt(-q.R,e),up=Math.min(...L.flat().map(z=>z[1])),lo=Math.max(...L.flat().map(z=>z[1]));let d='';
   L.forEach(([a,b],j)=>{const y1=Math.min(a[1],b[1]),y=up-gap*m;d+=`M${a[0]} ${y1}V${y}`;labels[j].style.left=a[0]+'px';labels[j].style.top=y-8+'px'});
   const y=lo+gap*.62;d+=`M${x1} ${lo+6}V${y+8}M${x2} ${lo+6}V${y+8}M${x1} ${y}H${mix(x1,x2,m)}`;labels[3].style.left=(x1+x2)/2+'px';labels[3].style.top=y+'px';svg.innerHTML=`<path d="${d}"/>`}
  v.r.render(v.scene,v.cam)}}

// ---- Bench ----
const TYPES=[['shoulder','Shoulder'],['captive','Captive'],['set','Set screw'],['flange','Flange'],['thumb','Knurled thumb'],['security','Security'],['hollow','Hollow'],['special','Countersunk']];
const st={type:'shoulder',m:8,t:18,s:14,drive:'hex',mat:'steel'};
function bench(){
 const v=view($('#b3')),mat=metal(),screw=new Screw(mat,120),rig=new T.Group();rig.add(screw);v?.scene.add(rig);let from=spec(st.type,st),to=from,t0=0,p=from,done=true;screw.build(p);const col=new T.Color(FINISH.steel.c);
 const types=$('#types');types.innerHTML=TYPES.map(([k,n])=>`<button type="button" data-v="${k}">${outline(spec(k,{m:8,t:16,s:10,drive:'hex'}))}${n}</button>`).join('');const mats=$('#mat');mats.innerHTML=Object.keys(FINISH).map(swatch).join('');
 function change(){from=p;to=spec(st.type,st);t0=performance.now();done=false;press(types,st.type);press($('#drive'),st.type==='security'?'lobe':st.drive);press(mats,st.mat);
  const sh=['shoulder','captive'].includes(st.type),fixed=['security','flange','hollow'].includes(st.type);$('#s').disabled=!sh;$('#drive').querySelectorAll('button').forEach(b=>b.disabled=fixed);
  $('#mo').textContent='M'+st.m+'×'+pitchOf(st.m);$('#to').textContent=st.t+' mm';$('#so').textContent=sh?st.s+' mm':'none';$('#dwg').innerHTML=drawing(to,st);fit()}
 const fit=()=>{const g=$('#dwg svg'),k=Math.min(g.clientWidth/g.dataset.w,g.clientHeight/g.dataset.h);g.style.setProperty('--fs',(small()?14:16)/k+'px')};new ResizeObserver(fit).observe($('#dwg'));
 types.onclick=e=>{const b=e.target.closest('button');if(b){st.type=b.dataset.v;change()}};$('#drive').onclick=e=>{const b=e.target.closest('button');if(b){st.drive=b.dataset.v;change()}};mats.onclick=e=>{const b=e.target.closest('button');if(b){st.mat=b.dataset.v;change()}};
 for(const k of ['m','t','s'])$('#'+k).oninput=e=>{st[k]=+e.target.value;change()};change();
 $('#use').onclick=()=>{const n=TYPES.find(x=>x[0]===st.type)[1];$('#msg').value=`${(n).replace(/ screw$/,'')} screw, M${st.m}×${pitchOf(st.m)}, thread length ${st.t} mm${$('#s').disabled?'':', shoulder length '+st.s+' mm'}, ${FINISH[st.mat].name.toLowerCase()}. Quantity: `;$('#quote').scrollIntoView();$('#msg').focus({preventScroll:true})};
 return now=>{if(!v?.on)return;v.size();v.coast();if(!done){let k=still?1:clamp((now-t0)/520);done=k>=1;k=done?1:1-Math.pow(1-k,3)*Math.cos(k*5);p=lerp(from,to,k);if(done)p=to;screw.build(p)}
  col.lerp(new T.Color(FINISH[st.mat].c),still?1:.12);mat.color.copy(col);mat.roughness=mix(mat.roughness,FINISH[st.mat].r,.12);
  const [W,H]=v.world(),len=p.H+p.Ls+p.Ln+p.Lt,s=Math.min(W*.86/(len*.72+p.R*1.3),H*.88/(len*.5+p.R*1.9));rig.scale.setScalar(mix(rig.scale.x,s,still?1:.14));const a=.98;rig.rotation.set(.3,.62,a,'YXZ');screw.position.y=mix(screw.position.y,-(screw.top+screw.end)/2,still?1:.2);screw.rotation.y=v.spin+(still?0:now*.0003);v.r.render(v.scene,v.cam)}}

// ---- Industries and quote ----
const IND=[
 ['automotive-components','Automotive components','Threaded components for brackets, equipment modules and other drawing-defined automotive assemblies.','Functional shoulders, bearing faces, threads and drive, together with the mating component.'],
 ['industrial-automation','Industrial automation','Shoulder, step and adjustment fasteners for guided mechanisms, positioning stations and automation equipment.','The smooth shoulder that locates the assembly and its relationship to the mating bore.'],
 ['electronics-optics','Electronics and optics','Fasteners for compact housings, optical adjustment mechanisms and precision module assemblies.','Head envelope, recess, thread fit and access around adjacent parts.'],
 ['energy-equipment','Energy equipment','Fastening and connection parts for equipment housings, brackets, routing features and electrical interfaces.','Service access, tamper-resistant drives and how the screw is retained.'],
 ['security-equipment','Security equipment','Special-drive and custom-head fasteners for access panels, protective housings and serviceable equipment.','The exact recess and matching tool, including center-pin details where used.'],
 ['fluid-control','Fluid control','Hollow, cross-drilled and taper-related components for passages, fixtures and connections.','All axial bores, side intersections, wall sections and sealing interfaces.']];
{const tabs=$('.tabs'),pics=$('.pics'),say=$('.say');let cur=-1;tabs.innerHTML=IND.map((d,i)=>`<button type="button" role="tab" id="tab${i}" aria-controls="where">${d[1]}</button>`).join('');pics.innerHTML=IND.map(d=>`<img src="img/${d[0]}.webp" alt="${d[1]}" width="1100" height="734">`).join('');
 const show=n=>{if(n===cur)return;[...pics.children].forEach((e,i)=>e.className=i===n?'on':i===cur?'was':'');[...tabs.children].forEach((e,i)=>{e.setAttribute('aria-selected',i===n);e.tabIndex=i===n?0:-1});cur=n;const d=IND[n];$('#where').setAttribute('aria-labelledby','tab'+n);say.innerHTML=`<div><h3>${d[1]}</h3><p>${d[2]}</p></div><div><p class="spec"><b>On your drawing</b> ${d[3]}</p><a href="https://zufek.net/industries/${d[0]}/">Screws for this industry</a></div>`};
 tabs.onclick=e=>{const b=e.target.closest('button');if(b)show([...tabs.children].indexOf(b))};tabs.onkeydown=e=>{const k={ArrowRight:1,ArrowLeft:-1}[e.key];if(k){show((cur+k+IND.length)%IND.length);tabs.children[cur].focus()}};show(0)}
const METALS=[['carbon-alloy-steel','Carbon and alloy steel','#7f8894'],['10b21-boron-steel','10B21 boron steel','#99a1aa'],['stainless-steel-304-316','Stainless 304 and 316','#c3cad1'],['aluminum-alloys','Aluminum alloys','#dde1e5'],['titanium-alloys','Titanium alloys','#a5a3a2'],['brass','Brass','#dcae4c'],['copper','Copper','#d08560']];
$('#bars').innerHTML=METALS.map(([k,n,c])=>`<li style="--c:${c}"><a href="https://zufek.net/materials/${k}/"><b>${n}</b></a></li>`).join('');
const drop=$('.drop'),file=$('#file');file.onchange=()=>$('#fn').textContent=file.files[0]?.name||'Drop a drawing here, or choose a file';for(const [n,o]of [['dragover',1],['dragleave',0],['drop',0]])drop.addEventListener(n,()=>drop.classList.toggle('over',!!o));
$('form').onsubmit=e=>{e.preventDefault();$('#note').textContent='This is a design prototype, so nothing was sent.'};
const head$=$('.site-header'),nav=$('.main-nav'),burger=$('.menu-toggle');
burger.onclick=()=>burger.setAttribute('aria-expanded',nav.classList.toggle('open'));nav.addEventListener('click',e=>{if(e.target.closest('a')){nav.classList.remove('open');burger.setAttribute('aria-expanded',false)}});
new ResizeObserver(()=>document.documentElement.style.setProperty('--hh',head$.offsetHeight+'px')).observe(head$);
document.querySelectorAll('.nav-resources').forEach(p=>{const b=p.querySelector('button'),m=p.querySelector('.resource-menu'),set=o=>{m.hidden=!o;b.setAttribute('aria-expanded',o);requestAnimationFrame(()=>p.classList.toggle('is-open',o))},wide=()=>matchMedia('(min-width:1241px) and (hover:hover)').matches;b.onclick=()=>set(m.hidden);p.onpointerenter=()=>wide()&&set(true);p.onpointerleave=()=>wide()&&set(false);p.addEventListener('focusout',e=>{if(!p.contains(e.relatedTarget))set(false)});p.addEventListener('keydown',e=>{if(e.key==='Escape'){set(false);b.focus()}})});
const go=k=>{const s=$('#story');scrollTo({top:s.offsetTop-head$.offsetHeight+(s.offsetHeight-$('.stage').offsetHeight)*(k===5?5.5:k+.05)/5.7,behavior:still?'auto':'smooth'})};
let frames=[];for(const f of [story,bench])try{{const x=f();if(x)frames.push(x)}}catch(e){console.error(e)}
const loop=now=>{frames.forEach(f=>f(now));requestAnimationFrame(loop)};requestAnimationFrame(loop);
