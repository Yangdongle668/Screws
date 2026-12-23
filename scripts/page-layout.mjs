// Layout for every public page except the home page: section order, on-page links and the 3D sections.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {buildSync} from 'esbuild';

const partTypes={'shoulder-screws':'shoulder','captive-screws':'captive','set-screws':'set','flange-screws':'flange','knurled-thumb-screws':'thumb','security-screws':'security','hollow-screws':'hollow','special-head-screws':'special'};
const partNames={shoulder:'shoulder screw',captive:'captive screw',set:'set screw',flange:'flange screw',thumb:'thumb screw',security:'security screw',hollow:'hollow screw',special:'countersunk screw'};
const runs={
 'cold-heading':['1.25,2.5','Two strikes, one head','The blank is struck twice. Metal flows outward into the die, so the head grows without cutting the grain.'],
 threading:['2.5,3.7','Rolled, not cut','Flat dies press the thread in while the part turns between them. The blank grows from pitch diameter to full size.'],
 'surface-treatment':['3.62,4.45','See the finish on the part','A coating changes the look, the friction and the final size. Pick one to compare.'],
 inspection:['4.5,5.5','What gets measured','Length, head, shoulder and thread are each checked against the limits on your drawing.'],
 'process-routes':['0.45,5.5','From wire to finished screw','Cutting, heading, thread rolling, finishing and inspection, in the order a formed screw goes through them.']};

const slider=(id,label,min,max,value)=>`<div><label for="${id}">${label} <output id="${id}-out" for="${id}"></output></label><input id="${id}" type="range" min="${min}" max="${max}" value="${value}"></div>`;
const arrow='<span aria-hidden="true">↗</span>';
// Opening scene of eight product pages: the screw itself, its drawing and its dimensions.
const partHero=(lead,type)=>`<section class="detail-hero specification-hero home part" id="bench" data-type="${type}">${lead.replace(/<\/div>$/,'')}<figure><div id="dwg"></div><figcaption>For discussion only. The part is made to your approved drawing.</figcaption></figure></div>
<div class="view"><canvas id="b3" role="img" aria-label="3D preview of a ${partNames[type]}. Drag to turn it."></canvas></div>
<div class="dock"><div class="ctl">${slider('m','Thread size',3,12,8)}${slider('t','Thread length',6,40,18)}${slider('s','Shoulder length',4,40,14)}<fieldset class="drv"><legend>Drive</legend><div id="drive"></div><p><span id="drive-tip" aria-live="polite"></span> <a href="/guides/drive-types/">Compare drive types</a></p></fieldset></div>
<div class="last"><div class="sw" id="mat" role="group" aria-label="Material or finish"></div><button type="button" class="btn primary" id="use">Quote this screw ${arrow}</button></div></div></section>`;
// Opening scene of five process pages: scrolling runs the operation.
const runHero=(slug,heading,[span,title,copy])=>`<section class="detail-hero process-hero home run" id="operation" data-run="${span}"><div class="stage"><canvas role="img" aria-label="3D animation of the operation. Drag to turn the part."></canvas><div id="calls" aria-hidden="true"><svg></svg></div>${heading}
<div class="tell"><h2>${title}</h2><p>${copy}</p></div>
<div class="bar"><input type="range" min="0" max="1000" value="0" aria-label="Move through the operation">${slug==='surface-treatment'?'<div class="sw" role="group" aria-label="Finish"></div>':''}</div></div></section>`;

/** Splits the direct children of <main>. Returns null when the markup is not balanced. */
export function topLevel(html){
 const out=[];let depth=0,start=0;
 for(const m of html.matchAll(/<(\/?)([a-z][\w-]*)\b[^>]*?(\/?)>/gi)){
  if(m[3]||/^(br|img|input|hr|source|col|link|meta|wbr)$/i.test(m[2]))continue;
  if(m[1]){if(--depth===0){out.push(html.slice(start,m.index+m[0].length).trim());start=m.index+m[0].length;}}else depth++;
 }
 return depth===0&&!html.slice(start).trim()?out:null;
}
const first=html=>html.slice(0,html.indexOf('>')+1);
const kids=html=>topLevel(html.slice(first(html).length,html.lastIndexOf('</')))??[];
const plain=html=>html.replace(/<[^>]*>/g,'').replace(/[↗→↓]/g,'').replace(/\s+/g,' ').trim();
const withId=(html,id)=>{const open=first(html),own=open.match(/\sid="([^"]+)"/)?.[1];return own?[html,own]:[html.replace(open,open.slice(0,-1)+` id="${id}">`),id];};
const addClass=(html,name)=>html.replace(/class="/,`class="${name} `);

// ---- Pieces shared by product, process, material and industry pages ----
/** Text on one side, a picture that stays in view on the other. */
const tour=(id,copy,picture,extra='')=>`<section class="tour ${extra}" id="${id}"><div class="tour-text">${copy}</div><div class="tour-view">${picture}</div></section>`;
/** Long tables and terms share one place on the page. Without scripts they follow one another. */
const sheets=(list,name='')=>list.length?`<section class="sheets" id="specification"><nav class="sheets-nav ${name}" aria-label="Specification">${list.map(([id,label])=>`<a href="#${id}">${label}</a>`).join('')}</nav><div class="sheets-body">${list.map(x=>x[2]).join('')}</div></section>`:'';
const folds=list=>list.length?`<section class="folds" id="design-notes"><h2>Design notes</h2><div>${list.map(([title,html],i)=>`<details${i?'':' open'}><summary>${title}</summary><div>${html}</div></details>`).join('')}</div></section>`:'';

const kinds={products:['Product',''],capabilities:['Process',''],materials:['Material','material-'],industries:['Industry','industry-']};
function picture(href,alt,sizes){
 const m=href.match(/^\/(products|capabilities|materials|industries)\/([^/#?]+)\/$/);if(!m)return null;
 const [kind,prefix]=kinds[m[1]],file=`/images/${prefix}${m[2]}`;if(!fs.existsSync(`public${file}.webp`))return null;
 return [kind,`<img src="${file}.webp" srcset="${file}-small.webp 560w, ${file}.webp 1100w" sizes="${sizes}" width="1100" height="734" alt="${alt}" loading="lazy" decoding="async">`,Object.keys(kinds).indexOf(m[1])];
}
// A section that only points somewhere else becomes part of the picture row or the reading list.
const pointsOn=html=>/topic-context/.test(first(html))||(/related-links|<a href="\/applications\//.test(html)&&!/<(table|dl|figure|details|ul|ol|form|article|input)\b/.test(html));
function related(parts,url,intro){
 const cards=new Map(),reads=new Map(),notes=[],keep=[];let title='Connect the part to its requirements.',copy=intro;
 for(const h of parts){
  if(!pointsOn(h)){keep.push(h);continue;}
  const topic=/topic-context/.test(first(h));if(topic)copy=h.match(/<div class="section-top">[\s\S]*?<p[^>]*>([\s\S]*?)<\/p>/)?.[1]??copy;
  const paragraphs=topic?[]:[...h.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map(m=>m[1]);
  for(const [,href,attrs,body] of h.matchAll(/<a\s[^>]*?href="([^"]+)"([^>]*)>([\s\S]*?)<\/a>/g)){
   if(href===url)continue;
   const name=(body.match(/<h3>([\s\S]*?)<\/h3>/)?.[1]??body).replace(/<[^>]*>/g,'').replaceAll('↗','').trim(),text=body.match(/<p>([\s\S]*?)<\/p>/)?.[1]??'',pic=picture(href,name,'(max-width:640px) 70vw, 380px');
   if(pic){const old=cards.get(href);cards.set(href,{name,text:text||old?.text||'',pic});}
   else{const own=!text&&/^\/applications\//.test(href)?paragraphs.shift()??'':'';if(!reads.get(href)?.text)reads.set(href,{name,text:text||own,attrs});}
  }
  notes.push(...paragraphs);
 }
 const row=[...cards].sort((a,b)=>a[1].pic[2]-b[1].pic[2]);
 return [...keep,
  row.length?`<section class="rail topic-context" id="related"><div class="rail-head"><h2>${title}</h2>${copy?`<p>${copy}</p>`:''}</div><ul>${row.map(([href,{name,text,pic}])=>`<li><a href="${href}">${pic[1]}<span>${pic[0]}</span><h3>${name}</h3>${text?`<p>${text}</p>`:''}</a></li>`).join('')}</ul>${notes.length?`<div class="rail-notes">${notes.map(n=>`<p>${n}</p>`).join('')}</div>`:''}</section>`:'',
  reads.size?`<section class="reading" id="reading"><h2>Useful technical reading</h2><ul>${[...reads].map(([href,{name,text,attrs}])=>`<li><a href="${href}"${attrs}><h3>${name}</h3>${text?`<p>${text}</p>`:''}</a></li>`).join('')}</ul></section>`:''].filter(Boolean);
}
const take=(parts,test)=>{const hit=parts.filter(test);for(const h of hit)parts.splice(parts.indexOf(h),1);return hit;};
const bar=links=>`<nav class="onpage" aria-label="On this page"><div class="row">${links.map(([id,name])=>`<a href="#${id}">${name}</a>`).join('')}</div></nav>`;

// ---- Product pages: the part, what defines it, its data, then what goes with it ----
function layoutProduct(parts,slug,url){
 parts=[...parts];const at=parts.findIndex(h=>/detail-hero/.test(first(h)));if(at<0)return null;
 const crumbs=parts.slice(0,at),hero=parts[at],[lead,photo]=kids(hero);parts=parts.slice(at+1);
 const image=photo.match(/<figure[\s\S]*<\/figure>/)[0],type=partTypes[slug],links=[],out=[];
 const cta=take(parts,h=>/cta-band/.test(first(h)));take(parts,h=>/buyer-jump/.test(first(h)));
 if(type)links.push(['bench','Dimensions']);
 out.push(...crumbs,type?partHero(lead,type):addClass(hero,'studio'));
 const spec=take(parts,h=>h.includes('specification-panel'))[0];
 if(spec){links.push(['features','Features']);const steps=kids(kids(spec)[0]).filter(h=>h.startsWith('<div')).map(h=>`<div class="step">${h.replace(/<span>\d+<\/span>/,'').replace(/^<div>|<\/div>$/g,'')}</div>`).join('');
  // Without a 3D part the photograph has just been shown at the top, so it is not repeated.
  out.push(type?tour('features',steps,image.replace(' fetchpriority="high"',' loading="lazy"').replace(/ loading="lazy"(?=[^>]* loading=)/,''),'tour-photo'):`<section class="facts" id="features">${steps}</section>`);}
 for(const [test,id,name] of [[h=>/practical-section/.test(first(h)),'practical-interface','Interfaces'],[h=>/buyer-decision/.test(first(h)),'buyer-decision','Worked check']])
  for(const h of take(parts,test)){const [html,own]=withId(h,id),list=kids(html),figure=list.filter(x=>/^<figure/.test(x));links.push([own,name]);
   const wide=list.filter(x=>/responsive-table|table-scroll/.test(first(x))),copy=list.filter(x=>!figure.includes(x)&&!wide.includes(x));
   out.push(figure.length+wide.length?tour(own,copy.join(''),figure.join('')+wide.join(''),(name==='Interfaces'?'flip ':'')+(first(html).match(/class="([^"]*)"/)?.[1]??'').split(' ').filter(c=>c!=='section'&&c!=='compact').join(' ')):html);}
 // Data
 const data=[],faq=[];
 for(let h of take(parts,h=>/priority-matrix/.test(first(h)))){const cut=h.indexOf('<h2>Common specification questions</h2>');if(cut>0){faq.push(h.slice(cut,h.lastIndexOf('</section>')));h=h.slice(0,cut)+'</section>';}const [html,id]=withId(h,'drawing-matrix');data.push([id,'Drawing matrix',html]);}
 for(const [test,id,name] of [[/spec-reference/,'reference-values','Reference values'],[/standard-references/,'standards','Standards'],[/buying-terms/,'buying','Buying from ZUFEK']])for(const h of take(parts,h=>test.test(first(h)))){const [html,own]=withId(h,id);data.push([own,name,html]);}
 if(data.length){links.push(['specification','Specification']);out.push(sheets(data));}
 // Notes
 const notes=[],split=html=>html.split(/(?=<h2[ >])/).filter(x=>x.startsWith('<h2')).map(x=>[x.match(/^<h2[^>]*>[\s\S]*?<\/h2>/)[0],x.replace(/^<h2[^>]*>[\s\S]*?<\/h2>/,'')]);
 for(const h of take(parts,h=>/engineering-depth/.test(first(h))&&/<article/.test(h)))for(const a of kids(h))for(const s of kids(a))notes.push(...split(s.startsWith('<section')?s.slice(first(s).length,-10):s));
 for(const h of take(parts,h=>/two-columns/.test(first(h))&&/(Where this design fits|Material and acceptance)/.test(h)))for(const c of kids(h))notes.push(...split(c.slice(first(c).length,-6)));
 if(notes.length){links.push(['design-notes','Design notes']);out.push(folds(notes));}
 for(const h of take(parts,h=>/intent-answers/.test(first(h))))faq.push(split(h).map(([q,a])=>`<details><summary>${plain(q)}</summary>${a.replace(/<\/section>\s*$/,'')}</details>`).join(''));
 if(faq.length){links.push(['questions','Questions']);out.push(`<section class="ask intent-answers" id="questions">${faq[0].startsWith('<h2')?'':'<h2>Common specification questions</h2>'}${faq.join('')}</section>`);}
 const tail=related(parts,url,'');if(tail.some(h=>h.includes('id="related"')))links.push(['related','Related']);
 const photo2=take(tail,h=>h.includes('quality-company-photo'));
 return [...out.slice(0,crumbs.length+1),bar(links),...out.slice(crumbs.length+1),...tail,...photo2,...cta];
}

// ---- Process pages: the operation, when to use it, its data, then the next step ----
const chain=['cold-heading','cnc-turning','hot-forging','hybrid-manufacturing','threading','secondary-machining','heat-treatment','surface-treatment','post-processing','inspection'];
function layoutProcess(parts,slug,url,pages){
 parts=[...parts];const h=parts.findIndex(x=>/^<header class="page-heading/.test(x)),p=parts.findIndex(x=>/^<div class="process-visual/.test(x)),body=parts.findIndex(x=>/^<div class="process-page/.test(x));
 if(h<0||(p<0&&!runs[slug]))return null;
 const crumbs=parts.slice(0,h),heading=parts[h],visual=p<0?'':parts[p],page=body<0?'':parts[body];parts=parts.filter((x,i)=>i>h&&i!==p&&i!==body);
 const cta=take(parts,x=>/cta-band/.test(first(x))),out=[...crumbs,runs[slug]?runHero(slug,heading,runs[slug]):`<div class="detail-hero process-hero scene">${heading}${visual}</div>`];
 let resultNote='';
 if(page){
  const [side,article]=kids(page);out.push(side.replace('class="process-side"','class="onpage process-side"').replace(/(<nav[^>]*>)([\s\S]*)<\/nav>/,(m,o,x)=>`${o}<div class="row">${x.replace(/<small>[\s\S]*?<\/small>/,'').replace(/<a href="#[\s\S]*?<\/a>/,'')}</div></nav>`));
  const result=take(parts,x=>/process-result-section/.test(first(x)))[0],list=kids(article),steps=list.filter(x=>x.startsWith('<section')),more=list.filter(x=>!x.startsWith('<section'));
  const figure=result?.match(/<figure[\s\S]*<\/figure>/)?.[0]??visual.match(/<figure[\s\S]*<\/figure>/)?.[0]??'';
  out.push(tour('process-topics',steps.map(x=>`<div class="step">${x.slice(9,-10)}</div>`).join(''),figure,result?'tour-photo process-result-section':'tour-photo'),...more);
  if(result)resultNote=result.match(/<p>[\s\S]*?<\/p>/)?.[0]??'';
 }
 for(const x of take(parts,x=>/process-review/.test(first(x)))){const links=[...x.matchAll(/<div class="related-links">[\s\S]*?<\/div>/g)].map(m=>m[0]).join('');out.push(addClass(x.replaceAll(/<div class="related-links">[\s\S]*?<\/div>/g,''),'review'));parts.push(`<section class="section">${links}</section>`);}
 const data=[];
 for(const x of take(parts,x=>/<h2>Process decision and release matrix/.test(x)))data.push([withId(x,'decision-matrix')[1],'Decision matrix',withId(x,'decision-matrix')[0]]);
 for(const x of take(parts,x=>/engineering-depth/.test(first(x))&&/<article/.test(x)))for(const s of kids(kids(x)[0])){const n=data.length,id=['decision-matrix','inputs-outputs','next-operation'][n]??'note-'+n;data.push([id,n===1?'Inputs and outputs':n===2?'Next operation':plain(s.match(/<h2>[\s\S]*?<\/h2>/)[0]),`<section class="section" id="${id}">${s.slice(9).replace(/<\/section>$/,n===1?resultNote+'</section>':'</section>')}`]);}
 out.push(sheets(data),...(slug==='process-routes'?parts:related(parts,url,'')));
 const next=chain[(chain.indexOf(slug)+1)%chain.length],name=chain.includes(slug)&&plain(pages[`/capabilities/${next}/`].match(/<h1[^>]*>[\s\S]*?<\/h1>/)[0]);
 if(name)out.push(`<a class="next" href="/capabilities/${next}/">${picture(`/capabilities/${next}/`,name,'100vw')[1]}<span>Next process</span><b>${name}</b></a>`);
 return [...out.filter(Boolean),...cta];
}

// ---- Material and industry pages ----
function layoutTopic(parts,url,kind){
 parts=[...parts];const at=parts.findIndex(h=>/detail-hero/.test(first(h)));if(at<0)return null;
 const out=[...parts.slice(0,at),addClass(parts[at],'scene')];parts=parts.slice(at+1);
 const cta=take(parts,h=>/cta-band/.test(first(h)));take(parts,h=>/buyer-jump/.test(first(h)));
 if(kind==='material'){
  const nav=take(parts,h=>/material-page-nav/.test(first(h)))[0]??'',data=[];
  for(const [,id,label] of nav.matchAll(/<a href="#([^"]+)"[^>]*>([\s\S]*?)<\/a>/g))for(const h of take(parts,h=>first(h).includes(`id="${id}"`)))data.push([id,plain(label),h]);
  out.push(sheets(data,'material-page-nav'));
 }
 return [...out,...related(parts,url,''),...cta];
}

// Everything else: a heading and its picture share the opening scene, and picture walls come before the text about them.
function layoutIndex(parts){
 parts=[...parts];const h=parts.findIndex(x=>/^<header class="page-heading/.test(x)),visual=take(parts,x=>/^<div class="process-visual/.test(x))[0];if(h<0)return visual?null:parts;
 if(visual)parts[h]=`<div class="detail-hero process-hero scene">${parts[h]}${visual}</div>`;
 const walls=take(parts,x=>/catalog-card/.test(x)&&/<figure/.test(x)),jump=take(parts,x=>/buyer-jump/.test(first(x)));
 let at=h+1;while(/^<nav|^<section class="[^"]*\blimits\b/.test(parts[at]??''))at++;parts.splice(at,0,...walls);
 return jump.length&&visual?parts:[...parts.slice(0,h+1),...jump,...parts.slice(h+1)];
}

export function layoutPages(pages){
 buildSync({entryPoints:['scripts/home/part.js'],bundle:true,minify:true,format:'iife',target:'es2022',legalComments:'none',banner:{js:'/*! Includes three.js, MIT licence: /home-licenses.txt */'},outfile:'public/part.js'});
 buildSync({entryPoints:['scripts/pages.js'],minify:true,target:'es2020',outfile:'public/pages.js'});
 buildSync({entryPoints:['scripts/pages.css'],target:['chrome100','safari15','firefox100'],outfile:'public/pages.css'});
 const version=name=>createHash('sha256').update(fs.readFileSync('public/'+name)).digest('hex').slice(0,10);
 const runtime=JSON.parse(fs.readFileSync('lib/runtime-pages.json'));
 const covers=Object.fromEntries(Object.entries(pages).map(([url,html])=>[url,html.match(/<div class="article-visual">[\s\S]*?<img src="([^"]+)\.webp"[^>]*?alt="([^"]+)"/)]));
 for(const url of Object.keys(pages)){
  if(url==='/'||url==='/admin/')continue;
  let html=pages[url];const main=html.match(/<main id="main">([\s\S]*)<\/main>/)?.[1];if(!main)throw new Error('No main content: '+url);
  let parts=topLevel(main);if(!parts)throw new Error('Unbalanced markup: '+url);
  const [,area,slug]=url.match(/^\/([^/]+)\/([^/]+)\/$/)??[];
  const next=area==='products'?layoutProduct(parts,slug,url):area==='capabilities'?layoutProcess(parts,slug,url,pages):area==='materials'?layoutTopic(parts,url,'material'):area==='industries'?layoutTopic(parts,url,'industry'):null;
  parts=next??layoutIndex(parts);
  const three=(area==='products'&&partTypes[slug])||(area==='capabilities'&&runs[slug]);
  const fit=(html,width)=>html.replace(/ sizes="[^"]*"/g,` sizes="(max-width:1000px) 100vw, ${width}"`);
  const body=parts.map(x=>/^<(?:div|section) class="[^"]*\b(?:scene|studio)\b/.test(x)?fit(x,'min(54vw, 900px)'):/^<section class="tour|class="article-visual/.test(x)?fit(x,'46vw'):/catalog-card/.test(x)?fit(x,'31vw').replaceAll('(max-width:1000px) 100vw','(max-width:1000px) 46vw'):x).join('').replace(/ ↗(?=<\/h[23]>)/g,'').replace(/<h1>([\s\S]*?)T-Slot/,'<h1>$1<span class="nb">T-Slot</span>').replace(/<h1>([\s\S]*?)<\/h1>/,(m,t)=>plain(t).length>38?m.replace('<h1>','<h1 class="long">'):m).replace(/(<a class="article-card"[^>]*href="([^"]+)"[^>]*>)(?!<img)/g,(m,open,href)=>{const c=covers[href];return c?`${open}<img src="${c[1]}-small.webp" width="560" height="374" alt="${c[2]}" loading="lazy" decoding="async">`:m;});
  html=html.replace(/<main id="main">[\s\S]*<\/main>/,()=>'<main id="main">'+body+'</main>')
   .replace(/(<link rel="stylesheet" href="\/responsive\.css[^>]*>)/,`$1${three?`<link rel="stylesheet" href="/home.css?v=${version('home.css')}">`:''}<link rel="stylesheet" href="/pages.css?v=${version('pages.css')}"><script src="/pages.js?v=${version('pages.js')}" defer></script>`)
   // Last in the page: the 3D bundle must not hold up the menu, the forms or the cookie choices.
   .replace(/<\/body>/,three?`<script src="/part.js?v=${version('part.js')}" defer></script></body>`:'</body>');
  pages[url]=html;fs.writeFileSync(path.join('static-site',url,'index.html'),html);if(url in runtime)runtime[url]=html;
 }
 fs.writeFileSync('lib/runtime-pages.json',JSON.stringify(runtime));
}
