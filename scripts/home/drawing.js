// Dimensioned side view made from the same numbers as the 3D part.
import {pitchOf,mix} from './screw.js';
import {points,profile} from './drives.js';
const f=n=>(Math.round(n*10)/10).toString();
// Solid silhouette for the type picker, drawn head up at one common scale.
export function outline(p){const z1=-p.Ls-p.Ln,z2=z1-p.Lt,o=p.rp+p.amp/2,r=p.rp-p.amp/2,q=[];for(let i=0;i<18;i+=3)q.push([p.head[i]*p.H,p.head[i+1]*p.R]);q.push([0,p.rs],[-p.Ls,p.rs],[-p.Ls,p.rn],[z1,p.rn]);
 for(let z=z1;z>z2+p.P*2;z-=p.P*2)q.push([z,r],[z-p.P*.7,o],[z-p.P*1.3,o]);q.push([z2,r*.86]);const a=q.map(([z,x])=>x.toFixed(1)+','+(-z).toFixed(1)),b=q.reverse().map(([z,x])=>(-x).toFixed(1)+','+(-z).toFixed(1));
 return `<svg viewBox="-13 ${-p.H-.5} 26 ${p.H-z2+1}" aria-hidden="true"><polygon points="${a.join(' ')} ${b.join(' ')}"/></svg>`}
export function drawing(p,c){
 const L=p.H+p.Ls+p.Ln+p.Lt+.15,D=p.R*2,ex=D/2+1,W=L+D+27,Hh=D+30,cy=D/2+13,x0=D+16,X=z=>x0+(p.H-z),pts=[];
 for(let i=0;i<18;i+=3)pts.push([X(p.head[i]*p.H),p.head[i+1]*p.R]);
 const s=X(-p.Ls),n=X(-p.Ls-p.Ln),e=X(-p.Ls-p.Ln-p.Lt),root=p.rp-p.amp/2,out=root+p.amp,ch=p.P*.6;
 pts.push([X(0),p.rs],[s,p.rs],[s,p.rn],[n,p.rn],[n+ch,out],[e-ch,out],[e,root]);
 const top=pts.map(([x,r])=>x.toFixed(2)+','+(cy-r).toFixed(2)),bot=[...pts].reverse().map(([x,r])=>x.toFixed(2)+','+(cy+r).toFixed(2));
 const v=(x,a,b)=>`<path class="t" d="M${x} ${a}V${b}"/>`,dimH=(a,b,y,t)=>`${v(a,cy,y+1)}${v(b,cy,y+1)}<path class="t" marker-start="url(#a)" marker-end="url(#a)" d="M${a} ${y}H${b}"/><text x="${(a+b)/2}" y="${y-.9}" text-anchor="middle">${t}</text>`,
 dimV=(x,r,t)=>`<path class="t" d="M${x0} ${cy-r}H${x-1}M${x0} ${cy+r}H${x-1}"/><path class="t" marker-start="url(#a)" marker-end="url(#a)" d="M${x} ${cy-r}V${cy+r}"/><text transform="translate(${x-.9} ${cy})rotate(-90)" text-anchor="middle">${t}</text>`;
 const yb=cy+p.R+5;
 return `<svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="End view of the drive and side view with dimensions" data-w="${W}" data-h="${Hh}"><defs><marker id="a" viewBox="0 0 10 6" refX="10" refY="3" markerWidth="9" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 3L0 6z"/></marker></defs>
 <path class="c" d="M${x0-3} ${cy}H${e+4}"/><polygon class="o" points="${top.join(' ')} ${bot.join(' ')}"/><path class="t" d="M${n+ch} ${cy-root}H${e}M${n+ch} ${cy+root}H${e}"/>${pts.slice(1,-1).map(([x,r])=>`<path class="t" d="M${x} ${cy-r}V${cy+r}"/>`).join('')}
 ${p.q>.1?`<path class="h" d="M${x0} ${cy-p.q}L${X(p.H-p.d)} ${cy-p.q*p.tp}V${cy+p.q*p.tp}L${x0} ${cy+p.q}"/>`:''}${p.hr?[-1,1].map(k=>`<path class="h" d="M${x0} ${cy+k*(p.ho-p.hr)}H${x0+p.hd}V${cy+k*(p.ho+p.hr)}H${x0}"/>`).join(''):''}
 <g transform="translate(${ex} ${cy})"><circle class="o" r="${p.R}"/>${p.head[2]?`<polygon class="t" points="${points(profile('hex'),p.R*.62)}"/>`:''}${p.q>.1?`<polygon class="d" points="${points(p.pf,mix(p.q,p.R,p.open))}"/>`:''}${p.pin?`<circle class="o" r="${p.pin}"/>`:''}${p.hr?[-1,1].map(k=>`<circle class="d" cy="${k*p.ho}" r="${p.hr}"/>`).join(''):''}<path class="c" d="M${-p.R-1.5} 0H${p.R+1.5}M0 ${-p.R-1.5}V${p.R+1.5}"/></g>${dimV(x0-3.5,p.R,'Ø'+f(D))}
 ${p.Ls>2?dimH(X(0),s,yb,f(p.Ls)):''}${dimH(s,e,yb,f(p.Lt+p.Ln))}${dimH(x0,e,yb+5.5,f(L-.15))}
 <path class="t" d="M${(n+e)/2} ${cy-out}L${(n+e)/2+3} ${cy-p.R-3}H${(n+e)/2+4}"/><text x="${(n+e)/2+4.6}" y="${cy-p.R-2.3}">M${c.m}×${pitchOf(c.m)}</text>
 ${p.Ls>2?`<path class="t" d="M${(X(0)+s)/2} ${cy-p.rs}V${cy-p.R-3}"/><text x="${(X(0)+s)/2}" y="${cy-p.R-4}" text-anchor="middle">Ø${f(p.rs*2)}</text>`:''}</svg>`}
