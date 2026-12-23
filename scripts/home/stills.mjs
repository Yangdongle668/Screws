// Renders the still pictures shown instead of the 3D scenes on devices without graphics acceleration.
// Run after changing the 3D parts: node scripts/home/stills.mjs (needs Playwright's Chromium and a generated site).
import http from 'node:http';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import sharp from 'sharp';
const {chromium}=createRequire(import.meta.url)('playwright'),types={css:'text/css',js:'text/javascript',html:'text/html',webp:'image/webp',svg:'image/svg+xml',woff2:'font/woff2'};
const server=http.createServer((q,r)=>{let u=decodeURI(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';for(const d of ['public','static-site'])if(!u.includes('..')&&fs.existsSync(d+u)){r.setHeader('content-type',types[u.split('.').pop()]||'application/octet-stream');return r.end(fs.readFileSync(d+u))}r.statusCode=404;r.end()});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const origin='http://127.0.0.1:'+server.address().port;
const jobs=[['home','/',1440,900,0],['home-tall','/',390,844,0],...['shoulder-screws:shoulder','captive-screws:captive','set-screws:set','flange-screws:flange','knurled-thumb-screws:thumb','security-screws:security','hollow-screws:hollow','special-head-screws:special'].map(x=>{const [slug,type]=x.split(':');return [type,'/products/'+slug+'/',1440,900,0]}),
 ['cold-heading','/capabilities/cold-heading/',1440,900,1],['threading','/capabilities/threading/',1440,900,.55],['surface-treatment','/capabilities/surface-treatment/',1440,900,.5],['inspection','/capabilities/inspection/',1440,900,0],['process-routes','/capabilities/process-routes/',1440,900,.5]];
fs.mkdirSync('public/stills',{recursive:true});const browser=await chromium.launch();
const shot=async([name,url,width,height,at])=>{const page=await browser.newPage({viewport:{width,height}});
 // This machine may render in software too; let the page use it for the picture.
 await page.addInitScript(()=>{const P=WebGL2RenderingContext.prototype,get=P.getParameter;P.getParameter=function(k){return k===37446||k===7937?'still':get.call(this,k)};const make=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,a){return make.call(this,t,a&&{...a,failIfMajorPerformanceCaveat:false})}});
 await page.goto(origin+url);await page.addStyleTag({content:'*,*::before,*::after{background:transparent!important;visibility:hidden!important;transition:none!important}canvas{visibility:visible!important}'});
 if(at)await page.evaluate(at=>{const e=document.querySelector('[data-run]'),s=e.querySelector('.stage');scrollTo(0,e.offsetTop+(e.offsetHeight-s.offsetHeight)*at)},at);
 await page.waitForTimeout(6000);const png=await page.screenshot({omitBackground:true});
 await sharp(png).trim({background:{r:0,g:0,b:0,alpha:0},threshold:8}).webp({quality:84}).toFile('public/stills/'+name+'.webp');await page.close()};
for(let i=0;i<jobs.length;i+=4)await Promise.all(jobs.slice(i,i+4).map(shot));
await browser.close();server.close();for(const f of fs.readdirSync('public/stills'))console.log(f,(await sharp('public/stills/'+f).metadata()).width,fs.statSync('public/stills/'+f).size);
