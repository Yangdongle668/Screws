// Drive recesses. Each one is a radius per direction (1 = the widest point), sampled at SEG angles.
// Samples next to a corner move onto it, so slots and polygons keep sharp corners with few points.
export const SEG=120;
const TAU=Math.PI*2,step=TAU/SEG,poly=n=>a=>{const w=TAU/n;a=((a%w)+w)%w;return Math.cos(w/2)/Math.cos(a-w/2)},every=(n,...at)=>Array.from({length:n},(_,k)=>at.map(a=>a+k*TAU/n)).flat();
const lobes=n=>a=>.86+.14*Math.cos(n*a),arm=(a,at,h,len=1)=>{const d=a-at;return Math.cos(d)<=0?0:Math.min(len,h/Math.max(1e-6,Math.abs(Math.sin(d))))},arms=(n,h,core,len=1)=>a=>Math.max(core,...every(n,0).map(at=>arm(a,at,h,len)));
const edges=(n,h,core,len=1)=>{const o=Math.asin(h/len),i=Math.asin(Math.min(1,h/core));return every(n,o,-o,i,-i)};
const CROSS=[4,.2,.42],Y=[3,.17,.34],S=.13,cross=arms(4,.13,.27,.62);
// q: width relative to the hex socket; d: depth; taper: width at the floor; cut: the slot runs through the rim.
const D={
 hex:{name:'Hex socket',say:'hex socket',r:poly(6),at:every(6,0),tip:'Fits a standard hex key and keeps the outside of the head clear.'},
 lobe:{name:'Six-lobe',say:'six-lobe',r:lobes(6),q:1.1,tip:'Carries torque well and is less likely to slip, which suits power tools.'},
 cross:{name:'Phillips',say:'Phillips',r:arms(...CROSS),at:edges(...CROSS),q:1.15,d:.85,taper:.62,tip:'Quick to start by hand or by machine. The bit can slip at higher torque.'},
 slot:{name:'Slotted',say:'slotted',r:a=>Math.max(arm(a,0,S),arm(a,Math.PI,S)),at:every(2,Math.asin(S),-Math.asin(S)),d:.6,cut:1,tip:'Turns with a plain screwdriver. Useful for manual adjustment.'},
 square:{name:'Square',say:'square',r:poly(4),at:every(4,0),tip:'Holds the screw on the bit during assembly.'},
 combo:{name:'Phillips + slot',say:'combined Phillips and slotted',r:a=>Math.max(cross(a),arm(a,0,.1),arm(a,Math.PI,.1)),at:[...every(2,Math.asin(.1),-Math.asin(.1)),Math.PI/2-.211,Math.PI/2+.211,-Math.PI/2-.211,-Math.PI/2+.211],d:.6,cut:1,tip:'Takes either screwdriver, for parts serviced with whatever is at hand.'},
 lobepin:{name:'Six-lobe + pin',say:'six-lobe with center pin',r:lobes(6),q:1.1,pin:.3,tip:'The center pin blocks an ordinary six-lobe bit.'},
 hexpin:{name:'Hex + pin',say:'hex socket with center pin',r:poly(6),at:every(6,0),q:1.05,pin:.3,tip:'The center pin blocks an ordinary hex key.'},
 five:{name:'Five-lobe',say:'five-lobe',r:lobes(5),q:1.05,tip:'Needs a five-lobe bit. A six-lobe bit does not fit.'},
 y:{name:'Y-type',say:'Y-type',r:arms(...Y),at:edges(...Y),q:1.15,d:.8,tip:'Blade profiles differ between tools, so name the exact bit you use.'},
 tri:{name:'Triangle',say:'triangular',r:poly(3),at:every(3,0),q:1.15,tip:'Needs a triangular key, common on service panels.'},
 two:{name:'Two-hole',say:'two-hole spanner',r:()=>1,holes:1,tip:'Turned with a two-pin bit. Give hole size, spacing and depth.'},
 own:{name:'Your own',say:'our own drive profile (drawing to follow)',r:()=>1,none:1,tip:'Send the recess drawing or the tool reference. Shown here without a recess.'},
 ext:{name:'External hex',say:'external hex',r:()=>1,none:1,tip:'Turned from the outside with a wrench or socket.'},
 grip:{name:'Hand grip only',say:'hand grip, no recess',r:()=>1,none:1,tip:'Tightened by hand, without a tool.'}};
export const DRIVES=D;
const every_=['hex','lobe','cross','slot','square','combo'],locked=['lobepin','hexpin','five','y','tri','two'];
// What makes sense on each screw. The first entry is the default.
const FOR={set:[['hex','lobe','slot','square'],['hexpin','lobepin','own']],flange:[['ext','lobe','cross'],['own']],thumb:[['grip','hex','lobe','cross','slot'],['own']],security:[[],[...locked,'own']],hollow:[[],['own','two']]};
export const drivesFor=type=>FOR[type]??[every_,[...locked,'own']];
const cache={};
// Three numbers per sample: how far its angle moved, the radius, and whether the rim is open there.
export function profile(k){if(cache[k])return cache[k];const d=D[k],move=new Float64Array(SEG),used=new Set();
 for(const c of d.at??[]){let j=Math.round(c/step),n=((j%SEG)+SEG)%SEG;if(used.has(n)){j+=c/step>j?1:-1;n=((j%SEG)+SEG)%SEG}used.add(n);move[n]=c-j*step}
 const o=[];for(let j=0;j<SEG;j++){const a=j*step+move[j],r=d.r(a);o.push(move[j],r,d.cut&&r>.9999&&!used.has(j)?1:0)}return cache[k]=o}
export const points=(pf,q)=>{const p=[];for(let j=0;j<SEG;j++){const a=j*step+pf[j*3],r=pf[j*3+1]*q;p.push((r*Math.cos(a)).toFixed(2)+','+(r*Math.sin(a)).toFixed(2))}return p.join(' ')};
const top=k=>{const d=D[k];if(d.holes)return '<circle class="r" cx="-3.6" r="1.4"/><circle class="r" cx="3.6" r="1.4"/>';if(k==='own')return '<path class="n" d="M-3 0H3M0-3V3"/>';if(d.none)return '';return `<polygon class="r" points="${points(profile(k),d.cut?8.6:k==='tri'?6.4:5.4)}"/>${d.pin?'<circle class="p" r="1.6"/>':''}`};
export const icon=k=>`<svg viewBox="-10 -10 20 20" aria-hidden="true">${k==='ext'?`<polygon class="o" points="${points(profile('hex'),9)}"/>`:`<circle class="o" r="9"${k==='own'?' stroke-dasharray="2.6 2"':k==='grip'?' stroke-dasharray="1 1"':''}/>`}${top(k)}</svg>`;
