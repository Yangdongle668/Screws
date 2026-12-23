import * as T from './vendor/three.module.js';
import {clamp,FINISH,studio} from './screw.js';
// Styles are set through the CSSOM only: the public CSP blocks style attributes and inline style blocks.
export const $=s=>document.querySelector(s),still=matchMedia('(prefers-reduced-motion:reduce)').matches,small=()=>innerWidth<=640;
export const seg=(t,a,b)=>clamp((t-a)/(b-a)),swatch=(k)=>`<button type="button" class="f-${k}" data-v="${k}"><i></i>${FINISH[k].name}</button>`;
export const press=(box,v)=>box.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===v));

export const head$=$('.site-header');
export function view(canvas){
 // Software rendering would block the page for seconds, so those devices get the readable flat layout instead.
 let r;try{r=new T.WebGLRenderer({canvas,antialias:true,alpha:true,failIfMajorPerformanceCaveat:true})}catch(e){return null}
 // Browsers do not always report software rendering as a caveat, so check the renderer name too.
 const gl=r.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info');if(/swiftshader|llvmpipe|softpipe|software|basic render/i.test(gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER))){r.dispose();r.forceContextLoss();return null}
 r.setPixelRatio(Math.min(devicePixelRatio,small()?1.75:2));r.toneMapping=T.ACESFilmicToneMapping;
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(22,1,1,1000);scene.environment=studio(r);cam.position.z=150;cam.updateMatrixWorld();
 const v={r,scene,cam,w:0,h:0,on:true,spin:0,vel:0,drag:false};
 v.size=()=>{const w=canvas.clientWidth,h=canvas.clientHeight;if(w===v.w&&h===v.h)return false;v.w=w;v.h=h;r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();return true};
 v.world=()=>{const h=2*150*Math.tan(11*Math.PI/180);return[h*cam.aspect,h]};
 let lx=0,ly=0;canvas.addEventListener('pointerdown',e=>{v.drag=true;lx=e.clientX;ly=e.clientY;canvas.setPointerCapture(e.pointerId)});
 canvas.addEventListener('pointermove',e=>{if(!v.drag)return;const d=(e.clientX-lx)+(e.clientY-ly);lx=e.clientX;ly=e.clientY;v.vel=d*.011;v.spin+=v.vel});
 for(const n of ['pointerup','pointercancel'])canvas.addEventListener(n,()=>v.drag=false);
 // True once nothing in `key` has changed for long enough that every eased value has settled.
 let last='',since=0;v.settled=(now,...key)=>{const k=[v.w,v.h,v.spin.toFixed(4),...key].join();if(k!==last||v.drag){last=k;since=now}return now-since>1500};
 v.coast=()=>{if(!v.drag){v.vel*=.95;v.spin+=v.vel}};
 new IntersectionObserver(e=>v.on=e[0].isIntersecting).observe(canvas);return v}
