// Every published non-English address must reach its English page in exactly one permanent redirect.
// Uses a temporary data directory and local requests only.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import {passwordHash} from './auth.mjs';
import {openDatabase} from './storage.mjs';
const directory=await fs.mkdtemp(path.join(os.tmpdir(),'zufek-redirect-qa-')),origin=(await fs.readFile('dist/docker/site-origin.txt','utf8')).trim(),port=Number(process.env.REDIRECT_TEST_PORT||5195),address='http://127.0.0.1:'+port;
const env={...process.env,PUBLIC_URL:origin,HOST:'127.0.0.1',PORT:String(port),DATA_DIRECTORY:directory,ADMIN_EMAIL:'qa@example.invalid',ADMIN_PASSWORD_HASH:passwordHash(randomBytes(24).toString('hex')),SESSION_SECRET:randomBytes(32).toString('hex'),MAIL_CONFIG_KEY:randomBytes(32).toString('base64'),LOCAL_SMTP_TOKEN:randomBytes(32).toString('hex'),SMTP_ALLOWED_HOSTS:'mail.example.invalid',SMTP_FROM_DOMAINS:'example.invalid',TRUST_PROXY:'0'};
let output='';const child=spawn(process.execPath,['docker/server.mjs'],{env,stdio:['ignore','pipe','pipe']});for(const s of [child.stdout,child.stderr])s.on('data',b=>output+=b);
const get=url=>fetch(address+url,{redirect:'manual'});
const target=async(url,expected)=>{const r=await get(url);await r.arrayBuffer();assert.equal(r.status,301,url);const location=new URL(r.headers.get('location'));assert.equal(location.origin,origin);assert.equal(location.pathname+location.search,expected,url);};
try{
 for(let i=0;;i++){if(child.exitCode!==null||i>80)throw Error(output);try{if((await fetch(address+'/healthz')).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
 const rows=(await fs.readFile('docs/redirects/locale-redirects.csv','utf8')).trim().split(/\r?\n/).slice(1).map(line=>line.split(','));
 // Articles that exist only in the live database are represented by fixtures.
 const slugs=[...new Set(rows.filter(r=>/production database/.test(r[5]||'')).map(r=>new URL(r[1]).pathname.split('/')[2]))];assert.equal(slugs.length,4);
 const db=openDatabase(path.join(directory,'website.sqlite'),'drizzle');
 for(const slug of slugs)await db.prepare("INSERT INTO article_publications(slug,html,metadata,state,published_at) VALUES(?,?,?,'published',?)").bind(slug,'<!doctype html><html lang="en"><head><title>'+slug+'</title></head><body><main><h1>Fixture</h1></main></body></html>',JSON.stringify({slug,title:slug}),'2026-11-01').run();
 db.close();
 let checked=0;const targets=new Set();
 for(const [source,destination]of rows){
  const from=new URL(source).pathname,to=new URL(destination).pathname;
  await target(from,to);targets.add(to);checked++;
 }
 for(const url of targets)assert.equal((await get(url)).status,200,url);
 const kept=(await fs.readFile('docs/redirects/english-urls-kept.csv','utf8')).trim().split(/\r?\n/).slice(1).map(l=>l.split(','));let english=0;
 for(const row of kept){const url=new URL(row[0]).pathname,r=await get(url);assert.equal(r.status,200,url);const html=await r.text();if(html.startsWith('<!doctype'))assert(!/hreflang=|class="language-switcher"/.test(html),url);english++;}
 await target('/de/request-a-quote/?product=set-screws','/request-a-quote/?product=set-screws');
 await target('/fr/products/u-bolts','/products/u-bolts/');await target('/zh','/');await target('/en/about/','/about/');
 for(const url of ['/de/no-such-page/','/de/admin/','/zh/404/','/de/blog/no-such-article/'])assert.equal((await get(url)).status,404,url);
 for(const url of ['/sitemap_index.xml','/post-sitemap.xml','/llms.txt','/llms-full.txt'])assert(!/\/(?:de|es|it|zh|fr)\/|xhtml:link/.test(await(await get(url)).text()),url);
 console.log(`Redirects verified: ${checked} addresses in one hop, ${targets.size} targets and ${english} English pages answer 200.`);
}finally{child.kill();await fs.rm(directory,{recursive:true,force:true});}
