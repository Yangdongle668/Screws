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
const partSection=type=>`<div class="home part" data-type="${type}"><section id="bench"><div class="head"><h2>Set the dimensions</h2><p>Move the sliders. The ${partNames[type]} and its drawing follow.</p></div>
<div class="board"><div class="view"><canvas id="b3" role="img" aria-label="3D preview of a ${partNames[type]}. Drag to turn it."></canvas></div><figure><div id="dwg"></div><figcaption>For discussion only. The part is made to your approved drawing.</figcaption></figure></div>
<div class="ctl">${slider('m','Thread size',3,12,8)}${slider('t','Thread length',6,40,18)}${slider('s','Shoulder length',4,40,14)}<fieldset><legend>Drive</legend><div class="seg" id="drive"><button type="button" data-v="hex">Hex</button><button type="button" data-v="lobe">Six-lobe</button></div></fieldset></div>
<div class="last"><div class="sw" id="mat" role="group" aria-label="Material or finish"></div><button type="button" class="btn primary" id="use">Quote this screw <span aria-hidden="true">↗</span></button></div></section></div>`;
const runSection=(slug,[span,title,copy])=>`<div class="home run" data-run="${span}"><section id="operation"><div class="head"><h2>${title}</h2><p>${copy}</p></div>
<div class="view"><canvas role="img" aria-label="3D animation of the operation. Drag to turn the part."></canvas><div id="calls" aria-hidden="true"><svg></svg></div></div>
<div class="bar"><button type="button" class="play">Play</button><input type="range" min="0" max="1000" value="0" aria-label="Move through the operation">${slug==='surface-treatment'?'<div class="sw" role="group" aria-label="Finish"></div>':''}</div></section></div>`;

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
// Product pages read from the part itself to its requirements, then to buying, then to related topics.
const productOrder=[
 [h=>h.includes('specification-panel'),'features','Features'],
 [h=>/practical-section/.test(first(h)),'practical-interface','Interfaces'],
 [h=>/buyer-decision/.test(first(h)),'buyer-decision','Worked check'],
 [h=>/engineering-depth/.test(first(h)),'design-notes','Design notes'],
 [h=>/priority-matrix/.test(first(h)),'drawing-matrix','Drawing matrix'],
 [h=>/two-columns/.test(first(h))&&/(Where this design fits|Material and acceptance)/.test(h),'fit-material','Use and material'],
 [h=>/spec-reference/.test(first(h)),'reference-values','Reference values'],
 [h=>/standard-references/.test(first(h)),'standards','Standards'],
 [h=>/buying-terms/.test(first(h)),'buying','Buying'],
 [h=>/intent-answers/.test(first(h)),'questions','Questions']];
const withId=(html,id)=>{const open=first(html),own=open.match(/\sid="([^"]+)"/)?.[1];return own?[html,own]:[html.replace(open,open.slice(0,-1)+` id="${id}">`),id];};

function layoutProduct(parts,slug){
 const hero=parts.findIndex(h=>/detail-hero/.test(first(h)));if(hero<0)return parts;
 const lead=parts.slice(0,hero+1),cta=[],rest=[],ranked=productOrder.map(()=>[]);
 for(const h of parts.slice(hero+1)){if(/buyer-jump/.test(first(h)))continue;if(/cta-band/.test(first(h)))cta.push(h);else{const n=productOrder.findIndex(([test])=>test(h));(n<0?rest:ranked[n]).push(h);}}
 const links=[],body=[];
 if(partTypes[slug]){links.push(['bench','Dimensions']);body.push(partSection(partTypes[slug]));}
 ranked.forEach((list,n)=>list.forEach((h,i)=>{if(i){body.push(h);return;}const [html,id]=withId(h,productOrder[n][1]);links.push([id,productOrder[n][2]]);body.push(html);}));
 return [...lead,`<nav class="onpage" aria-label="On this page"><div class="row">${links.map(([id,name])=>`<a href="#${id}">${name}</a>`).join('')}</div></nav>`,...body,...rest,...cta];
}
// A heading followed by a picture becomes one opening panel, as on product pages.
function pairHeading(parts){
 const h=parts.findIndex(x=>/^<header class="page-heading/.test(x)),p=parts.findIndex(x=>/^<div class="process-visual/.test(x));
 if(h<0||p<0)return parts;
 const joined=`<div class="detail-hero process-hero">${parts[h]}${parts[p]}</div>`;
 return parts.flatMap((x,i)=>i===h?[joined]:i===p?[]:[x]);
}

export function layoutPages(pages){
 buildSync({entryPoints:['scripts/home/part.js'],bundle:true,minify:true,format:'iife',target:'es2022',legalComments:'none',banner:{js:'/*! Includes three.js, MIT licence: /home-licenses.txt */'},outfile:'public/part.js'});
 buildSync({entryPoints:['scripts/pages.js'],minify:true,target:'es2020',outfile:'public/pages.js'});
 buildSync({entryPoints:['scripts/pages.css'],target:['chrome100','safari15','firefox100'],outfile:'public/pages.css'});
 const version=name=>createHash('sha256').update(fs.readFileSync('public/'+name)).digest('hex').slice(0,10);
 const runtime=JSON.parse(fs.readFileSync('lib/runtime-pages.json'));
 for(const url of Object.keys(pages)){
  if(url==='/'||url==='/admin/')continue;
  let html=pages[url];const main=html.match(/<main id="main">([\s\S]*)<\/main>/)?.[1];if(!main)throw new Error('No main content: '+url);
  let parts=topLevel(main);if(!parts)throw new Error('Unbalanced markup: '+url);
  const product=url.match(/^\/products\/([^/]+)\/$/)?.[1],process=url.match(/^\/capabilities\/([^/]+)\/$/)?.[1];
  parts=product?layoutProduct(parts,product):pairHeading(parts);
  // Material pages already list their sections; the list moves into the same bar.
  parts=parts.map(h=>/material-page-nav/.test(first(h))?`<nav class="onpage material-page-nav" aria-label="On this material page"><div class="row">${h.match(/<a href="#[\s\S]*?<\/a>/g).join('')}</div></nav>`:h);
  if(/^\/materials\/./.test(url))parts=parts.filter(h=>!/buyer-jump/.test(first(h)));
  if(runs[process]){const at=parts.findIndex(h=>/page-heading/.test(h));parts.splice(at+1,0,runSection(process,runs[process]));}
  const three=partTypes[product]||runs[process];
  html=html.replace(/<main id="main">[\s\S]*<\/main>/,()=>'<main id="main">'+parts.join('')+'</main>')
   .replace(/(<link rel="stylesheet" href="\/responsive\.css[^>]*>)/,`$1${three?`<link rel="stylesheet" href="/home.css?v=${version('home.css')}">`:''}<link rel="stylesheet" href="/pages.css?v=${version('pages.css')}"><script src="/pages.js?v=${version('pages.js')}" defer></script>${three?`<script src="/part.js?v=${version('part.js')}" defer></script>`:''}`);
  pages[url]=html;fs.writeFileSync(path.join('static-site',url,'index.html'),html);if(url in runtime)runtime[url]=html;
 }
 fs.writeFileSync('lib/runtime-pages.json',JSON.stringify(runtime));
}
