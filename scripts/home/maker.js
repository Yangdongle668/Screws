// The process scene. Time runs 0 finished part, 1 blank, 2 heading, 3 threading, 4 finish, 5 inspection.
import * as T from './vendor/three.module.js';
import {Screw,spec,lerp,blank,headed,metal,FINISH,clamp,mix,smooth,TAU} from './screw.js';
import {seg,small,still} from './view.js';
const DEMO={m:8,t:22,s:16,drive:'hex'},DONE=spec('shoulder',DEMO),BLANK=blank(DONE),HEADED=headed(DONE),st=x=>Math.sin(clamp(x)*Math.PI);
// pose(t) returns k => x, y (share of the view), length share, axis turn, tilt toward the viewer.
export function maker(v,calls,pose){
 const mat=metal(),screw=new Screw(mat,small()?96:144),part=new T.Group(),rig=new T.Group();screw.rotation.order='YXZ';part.add(screw);rig.add(part);v.scene.add(rig);
 const tool=new T.MeshStandardMaterial({metalness:1,roughness:.45,color:'#6d7886',side:T.DoubleSide});
 const wire=new T.Mesh(new T.CylinderGeometry(BLANK.R,BLANK.R,120,64),mat);part.add(wire);
 const R=DONE.R,punch=new T.Mesh(new T.LatheGeometry([[0,0],[R*.97,0],[R,-.6],[R,-DONE.H*.55],[R+.6,-DONE.H*.62],[12,-DONE.H*.62],[12.6,-DONE.H*.55],[12.6,26],[9,27],[9,70],[0,60]].map(p=>new T.Vector2(...p)),80),tool);part.add(punch);
 // Flat dies: teeth face the part, the block runs across it.
 const sh=new T.Shape(),n=16,P=DONE.P,A=.62*P;sh.moveTo(6,0);sh.lineTo(0,0);for(let i=0;i<n;i++)for(const [q,x]of [[.1,0],[.42,-A],[.58,-A],[.9,0]])sh.lineTo(x,-(i+q)*P);sh.lineTo(0,-n*P);sh.lineTo(6,-n*P);
 const dg=new T.ExtrudeGeometry(sh,{depth:30,bevelEnabled:false});dg.translate(0,0,-15);const dies=[0,1].map(k=>{const m=new T.Mesh(dg,tool);m.rotation.y=k*Math.PI;part.add(m);return m});
 let last=-1;const cur=new T.Color(FINISH.black.c);
 const svg=calls.querySelector('svg');
 const labels=[['Ø'+(DONE.R*2).toFixed(1),'head'],['Ø'+DONE.rs*2,'sh'],['M8×1.25','th'],[(DONE.H+DONE.Ls+DONE.Ln+DONE.Lt).toFixed(1),'len']].map(([x])=>{const b=document.createElement('b');b.textContent=x;calls.append(b);return b});
 const V=new T.Vector3(),pt=(x,y)=>{V.set(x,y,0);part.localToWorld(V);V.project(v.cam);return[(V.x+1)/2*v.w,(1-V.y)/2*v.h]};
 return (t,now,finish)=>{
  // 0 finished, 0.35–1 back to a blank, 1.4–2.3 two strikes, 2.6–3.5 thread, 3.7–4.4 finish, 4.6–5 inspect
  const un=smooth(seg(t,.3,.95)),h1=smooth(seg(t,1.5,1.66)),h2=smooth(seg(t,1.95,2.1)),head=h1*.5+h2*.5,th=smooth(seg(t,2.72,3.4));
  let p;if(t<1.2)p=lerp(DONE,BLANK,un);else if(t<2.5)p=lerp(BLANK,HEADED,head);else p=lerp(HEADED,DONE,th);
  const key=t<1.2?'a'+un.toFixed(4):t<2.5?'b'+head.toFixed(4):'c'+th.toFixed(4);if(key!==last){screw.build(p);last=key}
  const [W,H]=v.world(),g=pose(t);
  const len=mix(BLANK.H+BLANK.Ls+BLANK.Lt,DONE.H+DONE.Ls+DONE.Ln+DONE.Lt,t<1?1-un:1),s=Math.min(W,H*2.1)*g(2)/len;
  rig.position.set(g(0)*W,g(1)*H,0);rig.rotation.set(0,0,0);rig.scale.setScalar(s);part.rotation.set(g(4)*Math.cos(g(3)),g(4)*Math.sin(g(3)),g(3),'YXZ');part.position.set(0,0,0);
  const mid=(screw.top+screw.end)/2;part.position.set(-Math.sin(-part.rotation.z)*mid*1,-Math.cos(part.rotation.z)*mid,0);
  screw.rotation.y=v.spin+t*TAU*.55*(t<2.5?1:1)+th*TAU*3+(still?0:(1-seg(t,0,.4))*now*.00025);
  // stock wire leaves as the blank is cut
  const w=smooth(seg(t,.55,.95)),cut=smooth(seg(t,1,1.4));wire.visible=t>.5&&t<1.5;wire.position.y=screw.end-60-mix(130,.35,w)-cut*75;
  const down=Math.max(st(seg(t,1.36,1.9)),st(seg(t,1.82,2.36)));punch.visible=t>1.2&&t<2.5;punch.position.y=screw.top+(1-Math.pow(down,.8))*46;
  const near=smooth(seg(t,2.5,2.75))*(1-smooth(seg(t,3.42,3.62)));dies.forEach((d,k)=>{const q=k?-1:1;d.visible=near>0;d.position.set(q*(p.rp-p.amp/2+A+(1-near)*34+(1-th)*A*.5),screw.z0-k*P/2,q*(th-.5)*26)});
  // finish sweep, tip to head
  const fin=seg(t,3.72,4.2)*(1-seg(t,4.62,4.86));mat.sweep.value=t>3.6&&t<4.95?mix(screw.end-2,screw.top+2,fin):-1000;cur.lerp(new T.Color(FINISH[finish].c),still?1:.12);mat.to.value.copy(cur);mat.toR.value=FINISH[finish].r;
  const m=smooth(seg(t,4.95,5.3));calls.style.opacity=m;if(m>0){part.updateWorldMatrix(true,true);
   const k=s=>s,q=screw.p,top=q.H,e=screw.end,L=[[pt(q.R,q.H*.5),pt(-q.R,q.H*.5)],[pt(q.rs,-q.Ls/2),pt(-q.rs,-q.Ls/2)],[pt(q.rp+q.amp/2,screw.z0-q.Lt/2),pt(-q.rp-q.amp/2,screw.z0-q.Lt/2)]],gap=clamp(v.h*.07,34,70),[x1,yh]=pt(-q.R,top),[x2]=pt(-q.R,e),up=Math.min(...L.flat().map(z=>z[1])),lo=Math.max(...L.flat().map(z=>z[1]));let d='';
   L.forEach(([a,b],j)=>{const y1=Math.min(a[1],b[1]),y=up-gap*m;d+=`M${a[0]} ${y1}V${y}`;labels[j].style.left=a[0]+'px';labels[j].style.top=y-8+'px'});
   const y=lo+gap*.62;d+=`M${x1} ${lo+6}V${y+8}M${x2} ${lo+6}V${y+8}M${x1} ${y}H${mix(x1,x2,m)}`;labels[3].style.left=(x1+x2)/2+'px';labels[3].style.top=y+'px';svg.innerHTML=`<path d="${d}"/>`}
  v.r.render(v.scene,v.cam);return {head,strike:Math.max(st(seg(t,1.55,1.75)),st(seg(t,2,2.2)))}}}
