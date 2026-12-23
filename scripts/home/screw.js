// Parametric screw. Every type is the same mesh with different numbers, so any screw can morph into any other.
import * as T from './vendor/three.module.js';
import {DRIVES,profile,SEG} from './drives.js';
const TAU=Math.PI*2,PH=[.08,.115,.335,.37,.63,.665,.885,.92],MAXT=44;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t,smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
export {clamp,mix,smooth,TAU};
export const pitchOf=m=>[[3,.5],[4,.7],[5,.8],[6,1],[8,1.25],[10,1.5],[12,1.75]].reduce((a,b)=>Math.abs(b[0]-m)<Math.abs(a[0]-m)?b:a)[1];
// Head outline, top to bearing face: height share, radius share, hex amount.
const HEAD={
 cap:[1,.93,0, .93,1,0, .6,1,0, .3,1,0, .04,1,0, 0,.97,0],
 button:[1,.42,0, .9,.68,0, .68,.88,0, .4,.98,0, .06,1,0, 0,.97,0],
 flat:[1,.98,0, .93,1,0, .7,.86,0, .45,.71,0, .2,.57,0, 0,.46,0],
 flange:[1,.52,.6, .94,.6,1, .6,.6,1, .26,.62,1, .2,.96,0, 0,1,0],
 plain:[1,1,0, .8,1,0, .6,1,0, .4,1,0, .2,1,0, 0,1,0]};
export function spec(type,c){
 const m=c.m,P=pitchOf(m),rp=m/2-.32*P,o={P,rp,amp:.66*P,H:m*.8,R:m*.82,head:HEAD.cap,kn:0,q:m*.4,q0:0,d:m*.45,pf:profile(c.drive),tp:1,pin:0,ph:0,open:0,ho:m*.42,hr:0,hd:m*.4,rs:rp,Ls:0,rn:rp-.33*P,Ln:P*.9,Lt:c.t,rE:0};
 if(type==='shoulder'){o.rs=m/2+1;o.Ls=c.s;o.R=m*.95+.6}
 if(type==='captive'){o.head=HEAD.cap;o.H=m*.62;o.R=m*.95;o.rs=rp*.74;o.rn=rp*.74;o.Ls=c.s}
 if(type==='set'){o.head=HEAD.plain;o.H=.4;o.R=rp-.33*P;o.q=m*.27;o.d=m*.55;o.Ln=.2}
 if(type==='flange'){o.head=HEAD.flange;o.H=m*.8;o.R=m*1.15;o.q=m*.34;o.d=m*.38}
 if(type==='thumb'){o.H=m*1.15;o.R=m*1.35;o.kn=1;o.Ls=m*.3;o.rs=m*.8}
 if(type==='security'){o.head=HEAD.button;o.H=m*.56;o.R=m*.95;o.q=m*.33;o.d=m*.34;o.ho=m*.27}
 if(type==='hollow'){const L=o.H+o.Ln+c.t;o.q=o.q0=o.rE=m*.24;o.pf=profile('own');o.d=L-.05;o.ho=m*.53}
 if(type==='special'){o.head=HEAD.flat;o.H=m*.52;o.R=m*1.02;o.d=m*.32;o.q=m*.36}
 const D=DRIVES[c.drive];
 if(D.holes){o.hr=m*(type==='security'?.095:.115);o.hd=Math.min(o.hd,o.H*.7)}
 if(type==='hollow')return o;
 if(D.none||D.holes){o.q=o.d=.01}else if(D.cut){o.q=o.head[1]*o.R;o.d*=D.d}else{o.q=Math.min(o.q*(D.q??1),o.head[1]*o.R*.92);o.d*=D.d??1;o.tp=D.taper??1;if(D.pin){o.pin=o.q*D.pin;o.ph=o.d*.86}}
 o.open=D.cut?1:0;return o}
export const lerp=(a,b,t)=>{const o={};for(const k in a)o[k]=Array.isArray(a[k])?a[k].map((v,i)=>mix(v,b[k][i],t)):mix(a[k],b[k],t);return o};
export const blank=(o)=>{const r=o.rs*.94;return{...o,head:HEAD.plain,H:o.H*2.5,R:r,q:.01,q0:0,d:.01,pin:0,ph:0,hr:0,kn:0,rs:r,rn:r,rp:r,amp:0,Lt:o.Lt*.8,rE:0}};
export const headed=o=>({...o,amp:0,rn:o.rp-.02});
const hexF=a=>{a=((a%(TAU/6))+TAU/6)%(TAU/6);return Math.cos(Math.PI/6)/Math.cos(a-Math.PI/6)};
export class Screw extends T.Mesh{
 constructor(mat){
  const seg=SEG;
  const rows=70+(MAXT+2)*PH.length,g=new T.BufferGeometry(),n=rows*(seg+1);
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage));
  g.setAttribute('normal',new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage));
  const ix=[];for(let k=0;k<rows-1;k++)for(let j=0;j<seg;j++){const a=k*(seg+1)+j,b=a+seg+1;ix.push(a,b,a+1,a+1,b,b+1)}
  g.setIndex(ix);g.boundingSphere=new T.Sphere(new T.Vector3(),200);super(g,mat);
  this.seg=seg;this.rows=rows;this.tmp=new Float32Array(rows*(seg+3)*3);
  this.tr=[];for(let j=-1;j<=seg+1;j++){const a=j/seg*TAU;this.tr.push([Math.cos(a),Math.sin(a),hexF(a),(j+SEG)%SEG,Math.abs(((j%4)+4)%4-2)/2,j/seg])}
 }
 build(p){
  const S=this.seg,W=S+3,t=this.tmp,L=[],add=(z,r,hx=0,kn=0,rc=0)=>L.push([z,r,hx,kn,rc]),e=Math.min(.12,p.d*.2+.01);
  const H=p.H,f=H-p.d;
  // Center pin, recess floor and walls. `rc` pulls a row from a circle to the drive profile.
  const lip=mix(1.05,1,p.open),wall=z=>p.q*mix(p.tp,1,clamp((z-f)/p.d));
  add(f+p.ph,p.q0);add(f+p.ph,Math.max(p.q0,p.pin*.82));add(f+p.ph*.93,Math.max(p.q0,p.pin));add(f+.002,Math.max(p.q0,p.pin));
  add(f,Math.max(p.q0,p.pin));add(f,mix(Math.max(p.q0,p.pin),wall(f),.9),0,0,1);for(const z of [f+e*.3,f+e,H-e*2,H-e])add(z,wall(z),0,0,1);add(H,p.q*lip,0,0,1);add(H,p.q*lip*1.025,0,0,1);
  let pr=[1,p.q/p.R*lip,0];
  for(let i=0;i<18;i+=3){const c=p.head.slice(i,i+3);for(const s of [.06,.3,.7,.94,1]){const z=mix(pr[0],c[0],s),k=i===0?0:i===15?0:p.kn;add(z*H,mix(pr[1],c[1],s)*p.R,mix(pr[2],c[2],s),s===1&&(i===3||i===12)?k*.4:k,0)}pr=c}
  const lo=p.rs;add(0,mix(p.R*pr[1],lo,.2));add(0,mix(p.R*pr[1],lo,.9));add(-.03,lo);add(-.12,lo);
  const Ls=p.Ls,c1=Math.min(.35,Ls*.2);add(-Ls*.5-.12,lo);add(-Ls-.12+c1,lo);add(-Ls-.13+c1*.8,lo);add(-Ls-.13,mix(lo,p.rn,.35));add(-Ls-.14,mix(lo,p.rn,.6));add(-Ls-.15,p.rn);add(-Ls-.2,p.rn);
  const z0=-Ls-.15-p.Ln;add(z0+.02,p.rn);
  const head=L.length;let k=0;const T1=p.tr;
  // Where a slot runs through the rim, everything above its floor drops to the floor.
  const pf=p.pf,cs=this.tr.map(a=>{const t=(a[5]+pf[a[3]*3]/TAU)*TAU;return[Math.cos(t),Math.sin(t),hexF(t)]});
  const put=(z,r,j,c=this.tr[j])=>{const q=(k*W+j)*3,o=pf[this.tr[j][3]*3+2];t[q]=r*c[0];t[q+1]=o&&z>f?mix(z,f,o):z;t[q+2]=r*c[1]};
  for(const [z,r,hx,kn,rc]of L){for(let j=0;j<W;j++){const a=this.tr[j];let R=r;if(hx)R*=mix(1,cs[j][2],hx);if(kn)R*=1+kn*.045*(a[4]-.5);if(rc)R*=mix(1,pf[a[3]*3+1],rc);put(z,R,j,cs[j])}k++}
  const turns=Math.min(MAXT,Math.ceil(p.Lt/p.P)+1),root=p.rp-p.amp*.5;
  for(let u=-1;u<turns;u++)for(const ph of PH){for(let j=0;j<W;j++){const s=clamp((u+ph+this.tr[j][5])*p.P,0,p.Lt),fade=smooth(s/(p.P*.9))*smooth((p.Lt-s)/(p.P*.7));const d=Math.min(ph,1-ph),h=d<=.0801?1:d>=.3699?0:1-(d-.08)/.29;put(z0-s,mix(root,root+p.amp*h,fade),j)}k++}
  const zE=z0-p.Lt,ch=p.P*.55;for(const [z,r]of [[zE-.02,root],[zE-ch*.2,root*.97],[zE-ch,root*.84],[zE-ch-.01,root*.8],[zE-ch-.01,Math.max(p.rE,.0)]]){for(let j=0;j<W;j++)put(z,r,j);k++}
  const used=k,pos=this.geometry.attributes.position.array,nor=this.geometry.attributes.normal.array;
  for(let a=0;a<this.rows;a++)for(let j=0;j<=S;j++){
   const b=Math.min(a,used-1),q=(b*W+j+1)*3,o=(a*(S+1)+j)*3;pos[o]=t[q];pos[o+1]=t[q+1];pos[o+2]=t[q+2];
   const u=b?q-W*3:q,d=b<used-1?q+W*3:q,l=q-3,r=q+3,x1=t[d]-t[u],y1=t[d+1]-t[u+1],z1=t[d+2]-t[u+2],x2=t[r]-t[l],y2=t[r+1]-t[l+1],z2=t[r+2]-t[l+2];
   let nx=y2*z1-z2*y1,ny=z2*x1-x2*z1,nz=x2*y1-y2*x1,m=Math.hypot(nx,ny,nz);
   if(m<1e-9){nx=0;ny=b<used/2?1:-1;nz=0;m=1}nor[o]=nx/m;nor[o+1]=ny/m;nor[o+2]=nz/m}
  this.geometry.attributes.position.needsUpdate=this.geometry.attributes.normal.needsUpdate=true;this.p=p;this.top=H;this.end=zE-ch;this.z0=z0;this.drill(p);
 }
}
// Two-hole drives: the shader opens the head face and two small cups sit behind it.
Screw.prototype.drill=function(p){const on=p.hr>.02,h=this.material.holes;if(h)h.value.set(p.ho,p.hr,p.H-p.hd);if(!on&&!this.cups)return;
 if(!this.cups){const g=new T.LatheGeometry([[0,0],[1,0],[1,1]].map(a=>new T.Vector2(...a)),40),m=new T.MeshStandardMaterial({metalness:1,roughness:.4,side:T.DoubleSide});this.cups=[-1,1].map(()=>{const c=new T.Mesh(g,m);this.add(c);return c})}
 this.cups.forEach((c,i)=>{c.visible=on;c.position.set(p.ho*(i?1:-1),p.H-p.hd,0);c.scale.set(p.hr,p.hd,p.hr);c.material.color.copy(this.material.color).multiplyScalar(.6)})};
export const FINISH={
 steel:{name:'Stainless, passivated',c:'#c3c9cf',r:.27},zinc:{name:'Bright zinc',c:'#c4d3e4',r:.18},black:{name:'Black zinc',c:'#23272d',r:.34},
 nickel:{name:'Nickel',c:'#d8ccb6',r:.13},brass:{name:'Brass',c:'#e3a02c',r:.22},copper:{name:'Copper',c:'#d96f45',r:.24},titanium:{name:'Titanium',c:'#8f9196',r:.38}};
export function metal(){ // two finishes and a boundary that travels along the part
 const m=new T.MeshStandardMaterial({metalness:1,roughness:.27,color:'#c3c9cf',side:T.DoubleSide});
 m.sweep={value:-1000};m.to={value:new T.Color('#23272d')};m.toR={value:.34};m.holes={value:new T.Vector3()};
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,{sweep:m.sweep,toC:m.to,toR:m.toR,holes:m.holes});
  s.vertexShader='varying float vA;varying vec2 vH;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvA=position.y;vH=position.xz;');
  s.fragmentShader='varying float vA;varying vec2 vH;uniform float sweep,toR;uniform vec3 toC,holes;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nif(holes.y>.02&&vA>holes.z&&distance(vec2(abs(vH.x),vH.y),vec2(holes.x,0.))<holes.y)discard;float k=smoothstep(-.5,.5,sweep-vA);diffuseColor.rgb=mix(diffuseColor.rgb,toC,k);').replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,toR,k);')};
 return m}
export function studio(renderer){ // light boxes only; metal shows nothing but its reflections
 const s=new T.Scene(),box=(w,h,x,y,z,i,c='#ffffff')=>{const b=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(i),side:T.DoubleSide}));b.position.set(x,y,z);b.lookAt(0,0,0);s.add(b)};
 s.background=new T.Color('#1a2436');
 box(9,3,0,9,3,9);box(3,11,-9,2,4,4);box(1.2,12,8,1,6,8);box(6,6,-8,8,-1,2.4);box(14,5,0,-9,2,.8,'#afc4e4');box(10,1,3,4,10,5);box(12,8,0,0,-10,1.1,'#8aa9d6');box(1,8,-3,-1,10,2.2);
 const g=new T.PMREMGenerator(renderer),e=g.fromScene(s,.025).texture;g.dispose();return e}
