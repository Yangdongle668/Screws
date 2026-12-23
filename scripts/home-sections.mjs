// Home page body. The interactive parts are drawn by public/home.js, built from scripts/home/.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {buildSync} from 'esbuild';
import {catalogImage} from './image-library.mjs';

const steps=[
 ['Cut to length','/capabilities/process-routes/','Manufacturing routes','Wire is straightened and cut into blanks. The volume of the blank decides how much metal the head can have.','Material and grade.'],
 ['Cold heading','/capabilities/cold-heading/','About cold heading','The head is struck, not cut away. Metal moves into the die over several stations, so a flange or shoulder can come from the same route.','Head height and diameter, and the radius under the head.'],
 ['Thread rolling','/capabilities/threading/','About threading','Two dies press the thread in. The blank starts near the pitch diameter and grows to the full size as metal is displaced.','Thread size, pitch, class and usable length.'],
 ['Finish','/capabilities/surface-treatment/','About surface treatment','Pick a finish to see it on the part.','Coating, thickness and any corrosion test.'],
 ['Inspection','/capabilities/inspection/','About inspection','CCD vision checks length, head diameter and stepped profiles. Gauges and tests follow your drawing.','Critical dimensions and the records you need.']];
const families=['shoulder-screws','security-screws','hollow-screws','flange-screws','knurled-thumb-screws','set-screws'];
const metals=[['carbon-alloy-steel','Carbon and alloy steel'],['10b21-boron-steel','10B21 boron steel'],['stainless-steel-304-316','Stainless 304 and 316'],['aluminum-alloys','Aluminum alloys'],['titanium-alloys','Titanium alloys'],['brass','Brass'],['copper','Copper']];
const industries=[
 ['automotive-components','Automotive components','Threaded components for brackets, equipment modules and other drawing-defined automotive assemblies.','Functional shoulders, bearing faces, threads and drive, together with the mating component.'],
 ['industrial-automation','Industrial automation','Shoulder, step and adjustment fasteners for guided mechanisms, positioning stations and automation equipment.','The smooth shoulder that locates the assembly and its relationship to the mating bore.'],
 ['electronics-optics','Electronics and optics','Fasteners for compact housings, optical adjustment mechanisms and precision module assemblies.','Head envelope, recess, thread fit and access around adjacent parts.'],
 ['energy-equipment','Energy equipment','Fastening and connection parts for equipment housings, brackets, routing features and electrical interfaces.','Service access, tamper-resistant drives and how the screw is retained.'],
 ['security-equipment','Security equipment','Special-drive and custom-head fasteners for access panels, protective housings and serviceable equipment.','The exact recess and matching tool, including center-pin details where used.'],
 ['fluid-control','Fluid control','Hollow, cross-drilled and taper-related components for passages, fixtures and connections.','All axial bores, side intersections, wall sections and sealing interfaces.']];
const guides=['custom-screw-quotation-checklist','shoulder-screw-drawing-guide','captive-screw-design-questions'];
const arrow=' <span aria-hidden="true">↗</span>';
const text=(html='')=>html.replace(/<[^>]*>/g,'').replaceAll('↗','').trim();
const h1=html=>text(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1]);
const slider=(id,label,min,max,value)=>`<div><label for="${id}">${label} <output id="${id}-out" for="${id}"></output></label><input id="${id}" type="range" min="${min}" max="${max}" value="${value}"></div>`;

export function homeMain(pages,old){
 const card=slug=>old.match(new RegExp(`<a class="catalog-card" href="/products/${slug}/">[\\s\\S]*?</a>`))?.[0]??'';
 const intro=path=>text(pages[path].match(/<h1[^>]*>[\s\S]*?<\/h1>\s*<p>([\s\S]*?)<\/p>/)?.[1]);
 const options=pages['/request-a-quote/'].match(/<select name="product">([\s\S]*?)<\/select>/)[1];
 return `<main id="main" class="home">
<section id="story"><div class="stage"><canvas id="c3" role="img" aria-label="3D screw. Drag to turn it."></canvas>
<div class="intro"><h1>Custom metal screws <br><em>manufacturer.</em></h1><div class="foot"><div><p>Formed to your drawing. Cold heading, thread rolling and finishing in Dalang, Dongguan since 2005.</p><p class="row"><a class="btn primary" href="#quote">Send a drawing${arrow}</a><a class="btn outline" href="#bench">Shape a screw</a></p></div><p class="hint">Scroll to make this screw. Drag to turn it.</p></div></div>
<ol id="steps">${steps.map(([name,href,link,copy,spec],i)=>`<li${i?'':' id="process"'}><h2>${name}</h2><div class="foot"><p>${copy} <a href="${href}">${link}</a></p><p class="spec"><b>On your drawing</b> ${spec}</p>${name==='Finish'?'<div class="sw" id="finish" role="group" aria-label="Finish"></div>':''}</div></li>`).join('')}</ol>
<div id="calls" aria-hidden="true"><svg></svg></div><nav id="rail" aria-label="Process steps"></nav></div></section>
<section id="bench"><div class="head"><h2>Shape your screw</h2><p>Choose a type and change the numbers. The part and its drawing follow.</p></div>
<div id="types" role="group" aria-label="Screw type"></div>
<div class="board"><div class="view"><canvas id="b3" role="img" aria-label="3D preview of your screw. Drag to turn it."></canvas></div><figure><div id="dwg"></div><figcaption>For discussion only. The part is made to your approved drawing.</figcaption></figure></div>
<div class="ctl">${slider('m','Thread size',3,12,8)}${slider('t','Thread length',6,40,18)}${slider('s','Shoulder length',4,40,14)}<fieldset class="drv"><legend>Drive</legend><div id="drive"></div><p><span id="drive-tip" aria-live="polite"></span> <a href="/guides/drive-types/">Compare drive types</a></p></fieldset></div>
<div class="last"><div class="sw" id="mat" role="group" aria-label="Material or finish"></div><button type="button" class="btn primary" id="use">Quote this screw${arrow}</button></div></section>
<section id="families"><div class="head"><h2>Screw families</h2><p>Start from a known structure, then change what your assembly needs. <a href="/products/">See all products</a></p></div>
<ul class="fam">${families.map(slug=>{const c=card(slug);return `<li><a href="/products/${slug}/">${catalogImage(slug).replace(/<figcaption>[\s\S]*?<\/figcaption>/,'')}<h3>${c.match(/<h3>([\s\S]*?)<\/h3>/)[1].replace('↗','').trim()}</h3><p>${c.match(/<p>([\s\S]*?)<\/p>/)[1]}</p></a></li>`;}).join('')}</ul></section>
<section id="metals"><div class="head"><h2>Seven metals to start from</h2><p>Grade, strength and finish are chosen together. <a href="/materials/">See all materials</a></p></div><ul id="bars">${metals.map(([slug,name])=>`<li class="m-${slug}"><a href="/materials/${slug}/"><b>${name}</b></a></li>`).join('')}</ul></section>
<section id="industries"><div class="head"><h2>Where the parts go</h2><p>Each assembly asks something different of a screw. <a href="/industries/">See all industries</a></p></div>
<div class="tabs" role="tablist" aria-label="Industries">${industries.map(([slug,name],i)=>`<a role="tab" id="tab-${slug}" href="/industries/${slug}/" aria-controls="panel-${slug}" aria-selected="${!i}"${i?' tabindex="-1"':''}>${name}</a>`).join('')}</div>
<div class="where"><div class="pics">${industries.map(([slug,name],i)=>`<img${i?'':' class="on"'} src="/images/industry-${slug}.webp" srcset="/images/industry-${slug}-small.webp 560w, /images/industry-${slug}.webp 1100w" sizes="(max-width:640px) 100vw, 58vw" width="1100" height="734" alt="${name}" loading="lazy" decoding="async">`).join('')}</div>
<div class="say">${industries.map(([slug,name,copy,spec],i)=>`<div class="panel" role="tabpanel" id="panel-${slug}" aria-labelledby="tab-${slug}"${i?' hidden':''}><div><h3>${name}</h3><p>${copy}</p></div><div><p class="spec"><b>On your drawing</b> ${spec}</p><a href="/industries/${slug}/">Screws for this industry</a></div></div>`).join('')}<button type="button" id="autoplay" hidden>Pause</button></div></div></section>
<section id="company"><div class="side"><h2>Making screws in Dalang since 2005</h2>
<dl><div><dt>10–15 days</dt><dd>Typical tooling and samples, once the drawing is reviewed</dd></div><div><dt>Millions</dt><dd>Several million parts a month, depending on the product mix</dd></div><div><dt>M1–M24</dt><dd>Lengths from 2 to 200 mm. <a href="/capabilities/#limits">Sizes and tolerances</a></dd></div><div><dt>From 10 pcs</dt><dd>For prototypes, with <a href="/capabilities/#engineering">engineering support</a></dd></div></dl>
<p>Parts that do not suit cold heading alone can take another route: <a href="/capabilities/hybrid-manufacturing/">heading with secondary machining</a>, <a href="/capabilities/cnc-turning/">CNC turning</a> or <a href="/capabilities/hot-forging/">hot forging</a>. Read <a href="/about/#sample-planning">about the company and samples</a> or <a href="/quality/">how checks are agreed</a>.</p>
</div><div class="shots"><img src="/photos/sample-screws.webp" width="1100" height="825" alt="Sample screws sorted in white cups" loading="lazy" decoding="async"><img src="/photos/stepped-parts.webp" width="1100" height="825" alt="Stepped and long threaded parts from the sample cabinet" loading="lazy" decoding="async"></div></section>
<section id="reading"><div class="head"><h2>Before you send a drawing</h2><p>Short guides from the <a href="/blog/">technical blog</a>, and two <a href="/applications/">application studies</a>.</p></div>
<ul class="reads">${guides.map(slug=>`<li><a href="/blog/${slug}/"><h3>${h1(pages['/blog/'+slug+'/'])}</h3><p>${intro('/blog/'+slug+'/')}</p></a></li>`).join('')}${[['automotive-module-enclosure','Automotive module enclosure'],['automation-pivot-fixture','Automation pivot and adjustment fixture']].map(([slug,name])=>`<li><a href="/applications/${slug}/"><h3>${name}</h3><p>Illustrative study: structure, material, process and approval plan.</p></a></li>`).join('')}<li><a href="/guides/rfq-checklist/"><h3>RFQ checklist</h3><p>What to have ready so the first quotation is one you can use.</p></a></li></ul></section>
<section id="quote"><h2>Send the drawing</h2>
<form data-locale="en" id="quote-form" enctype="multipart/form-data"><label class="drop"><b id="fn">Drop a drawing here, or choose a file</b><span>Optional. PDF, PNG, JPG, STEP or STP, up to 10 MB</span><input type="file" name="drawing" accept=".pdf,.png,.jpg,.jpeg,.step,.stp"></label>
<div class="fields"><label>Your name *<input name="name" autocomplete="name" maxlength="100" required></label><label>Business email *<input name="email" type="email" autocomplete="email" maxlength="254" required></label><label>Company *<input name="company" autocomplete="organization" maxlength="160" required></label><label>Quantity<input name="quantity" maxlength="100" placeholder="e.g. 50 samples, then 5,000"></label><label class="full">Product<select name="product">${options}</select></label><label class="full">What do you need? *<textarea name="message" rows="4" minlength="20" maxlength="12000" placeholder="Dimensions, material, finish and where it is used" required></textarea></label><label class="honey" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
<p class="full">We use your details and drawing to answer this inquiry. See the <a href="/privacy/">privacy notice</a>.</p><button class="btn primary full" type="submit">Submit drawing for review ↗</button><div class="full" id="form-result" role="status" aria-live="polite"></div><noscript><p class="full">This form needs JavaScript. You can also email <a href="mailto:info@zufek.net">info@zufek.net</a>.</p></noscript></div></form></section>
</main>`;
}

export function buildHomeScript(){
 buildSync({entryPoints:['scripts/home/app.js'],bundle:true,minify:true,format:'iife',target:'es2022',legalComments:'none',banner:{js:'/*! Includes three.js, MIT licence: /home-licenses.txt */'},outfile:'public/home.js'});
}

export function enrichHome(pages){
 const version=name=>createHash('sha256').update(fs.readFileSync('public/'+name)).digest('hex').slice(0,10);
 const old=pages['/'];
 const html=old.replace(/<main id="main">[\s\S]*<\/main>/,()=>homeMain(pages,old)).replace(/(<link rel="stylesheet" href="\/responsive\.css[^>]*>)/,`$1<link rel="stylesheet" href="/home.css?v=${version('home.css')}">`).replace(/<\/body>/,`<script src="/home.js?v=${version('home.js')}" defer></script></body>`);
 pages['/']=html;fs.writeFileSync('static-site/index.html.generating',html);fs.renameSync('static-site/index.html.generating','static-site/index.html');
 const runtime=JSON.parse(fs.readFileSync('lib/runtime-pages.json'));runtime['/']=html;fs.writeFileSync('lib/runtime-pages.json',JSON.stringify(runtime));
}
