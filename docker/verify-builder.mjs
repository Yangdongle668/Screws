// Visual page builder integration test. Uses a temporary data directory, local addresses and generated credentials only.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import {passwordHash} from './auth.mjs';
const directory=await fs.mkdtemp(path.join(os.tmpdir(),'zufek-builder-qa-'));
const origin=(await fs.readFile('dist/docker/site-origin.txt','utf8')).trim(),port=Number(process.env.BUILDER_TEST_PORT||5194),address='http://127.0.0.1:'+port;
const password='test-only-generated-'+randomBytes(24).toString('hex');
const env={...process.env,PUBLIC_URL:origin,HOST:'127.0.0.1',PORT:String(port),DATA_DIRECTORY:directory,ADMIN_EMAIL:'qa@example.invalid',ADMIN_PASSWORD_HASH:passwordHash(password),SESSION_SECRET:randomBytes(32).toString('hex'),MAIL_CONFIG_KEY:randomBytes(32).toString('base64'),LOCAL_SMTP_TOKEN:randomBytes(32).toString('hex'),SMTP_ALLOWED_HOSTS:'mail.example.invalid',SMTP_FROM_DOMAINS:'example.invalid',TRUST_PROXY:'0'};
let child,output='',cookie='';
const request=(url,options={})=>fetch(address+url,{...options,redirect:'manual',headers:{Cookie:cookie,...options.headers}});
const text=async url=>(await request(url)).text();
async function start(){child=spawn(process.execPath,['docker/server.mjs'],{env,stdio:['ignore','pipe','pipe']});for(const s of [child.stdout,child.stderr])s.on('data',b=>output+=b);for(let i=0;i<80;i++){if(child.exitCode!==null)throw Error(output);try{if((await fetch(address+'/healthz')).ok)return;}catch{}await new Promise(r=>setTimeout(r,100));}throw Error('Health timeout '+output);}
async function stop(){if(!child||child.exitCode!==null)return;const done=new Promise(r=>child.once('exit',r));child.kill('SIGTERM');await done;}
const post=(action,body,headers={})=>request('/api/admin/builder-'+action,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
const get=async(action,query='')=>(await request('/api/admin/builder-'+action+query)).json();
const ok=async(action,body)=>{const response=await post(action,body),result=await response.json();assert.equal(response.status,200,action+': '+JSON.stringify(result));return result;};
const page=pathname=>get('page','?path='+encodeURIComponent(pathname));
const failed=async(action,body,status,pattern)=>{const response=await post(action,body),result=await response.json();assert.equal(response.status,status,JSON.stringify(result));if(pattern)assert.match(JSON.stringify(result),pattern);return result;};
try{
 // A plugin dropped into the data directory: browser code is allowed, server code is refused, a broken one is reported.
 const own=path.join(directory,'builder-plugins');
 for(const [id,manifest]of Object.entries({'own-blocks':{builderApi:1,name:'Own',editor:'editor.js',styles:['style.css']},'own-server':{builderApi:1,name:'S',server:'server.mjs'},'old-api':{builderApi:9,name:'O'}})){await fs.mkdir(path.join(own,id),{recursive:true});await fs.writeFile(path.join(own,id,'plugin.json'),JSON.stringify(manifest));}
 await fs.writeFile(path.join(own,'own-blocks/editor.js'),"ZufekBuilder.register('own-blocks',()=>{});");await fs.writeFile(path.join(own,'own-blocks/style.css'),'.own-qa{color:#123456}');await fs.writeFile(path.join(own,'own-server/server.mjs'),'throw Error("must not run")');
 await start();
 const originalHome=await text('/'),originalAbout=await text('/about/');
 // Access control
 for(const url of ['/admin/builder/','/admin/builder/editor.js','/admin/builder/preview/?path=/about/'])assert.equal((await request(url)).status,303,url);
 assert.equal((await request('/api/admin/builder-state')).status,401);
 const login=await request('/auth/login',{method:'POST',headers:{Origin:origin,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({email:env.ADMIN_EMAIL,password})});
 cookie=login.headers.get('set-cookie')?.split(';')[0];assert(cookie);
 assert.equal((await post('save',{}, {Origin:'https://other.invalid'})).status,403);
 const editor=await request('/admin/builder/'),shell=await editor.text();
 assert(shell.includes('plugins/basic/editor.js')&&shell.includes('plugins/own-blocks/editor.js')&&!shell.includes('plugins/example/'));
 assert(editor.headers.get('content-security-policy').includes("script-src 'self';"));
 for(const file of ['grapes.min.js','grapes.min.css','core.js','editor.js','editor.css','canvas.css','plugins/basic/editor.js'])assert.equal((await request('/admin/builder/'+file)).status,200,file);
 for(const file of ['service.mjs','plugins/basic/..%2f..%2fservice.mjs','plugins/site/server.mjs'])assert.equal((await request('/admin/builder/'+file)).status,404,file);
 let state=await get('state');
 const plugin=id=>state.plugins.find(p=>p.id===id);
 assert(plugin('own-blocks').enabled&&/源码/.test(plugin('own-server').error)&&/版本/.test(plugin('old-api').error)&&!plugin('example').enabled);
 assert((await text('/admin/')).includes('href="/admin/builder/"'));
 // A new page starts as a draft and cannot be published while facts are marked as unconfirmed.
 await ok('create',{path:'/qa/draft/',title:'QA draft',from:''});let marked=await page('/qa/draft/');assert.equal(marked.state,'draft');assert.equal((await request('/qa/draft/')).status,404);
 await ok('save',{...marked,path:'/qa/draft/',html:'<main id="main"><h1>QA draft</h1><p>【待确认】</p><div data-zb-dynamic="quote-form"></div></main>'});marked=await page('/qa/draft/');await failed('publish',{path:'/qa/draft/',revision:marked.revision},422,/待确认/);
 assert((await text('/admin/builder/preview/?path=/qa/draft/')).includes('name="drawing"'));
 // Saving never changes the public page; output is sanitized; stale revisions are refused.
 const about=await page('/about/');assert.equal(about.revision,0);
 const hostile=about.html.replace('</main>','<p class="qa-mark" onclick="x()" style="color:red">Builder QA</p><script>alert(1)</script><a href="java\nscript:alert(1)">bad</a><svg><a xlink:href="javascript:alert(1)"><animate attributeName="href"/></a></svg></main>');
 await ok('save',{...about,path:'/about/',revision:0,html:hostile,css:'.qa-mark{color:#0a0b0c}'});
 assert.equal(await text('/about/'),originalAbout);
 await failed('save',{...about,path:'/about/',revision:0},409);
 await failed('save',{...about,path:'/about/',revision:1,css:'@import url(https://x.invalid/a.css)'},400);
 await failed('save',{...about,path:'/about/',revision:1,css:'a{background:url(https://x.invalid/a.png)}'},400);
 await failed('save',{path:'/not-a-page/',revision:0,html:'',css:''},404);
 const draft=await page('/about/');assert(draft.html.includes('qa-mark')&&!/onclick|<script|javascript:|java\s*script:|style=|<animate/.test(draft.html));
 await ok('publish',{path:'/about/',revision:draft.revision});
 const live=await text('/about/'),sheet=live.match(/\/builder-assets\/page-[a-f0-9]{16}\.css/)[0];
 assert(live.includes('Builder QA')&&live.includes('<header class="site-header">')&&live.includes('rel="canonical" href="'+origin+'/about/"')&&!live.includes('/admin/builder'));
 assert((await text(sheet)).includes('#0a0b0c'));
 assert(!(await request('/about/')).headers.get('content-security-policy')?.includes('unsafe-inline'));
 const german=await request('/de/about/');assert.equal(german.status,301);assert.equal(new URL(german.headers.get('location')).pathname,'/about/');assert.equal((await request('/about')).status,308);
 // Publish checks, then restore and return to the original page.
 await ok('save',{...draft,path:'/about/',revision:draft.revision,html:draft.html.replace('</main>','<h1>Second</h1><a href="/no-such-page/">x</a></main>')});
 const bad=await page('/about/');await failed('publish',{path:'/about/',revision:bad.revision},422,/H1.*no-such-page/s);
 assert((await text('/about/')).includes('Builder QA')&&!(await text('/about/')).includes('Second'));
 const publishedVersion=bad.versions.find(v=>v.reason==='发布');await ok('restore',{path:'/about/',version:publishedVersion.id,revision:bad.revision});
 assert(!(await page('/about/')).html.includes('Second'));
 await ok('unpublish',{path:'/about/'});assert.equal(await text('/about/'),originalAbout);
 // New pages: full SEO data, sitemap, address change with redirects and no chains.
 await failed('create',{path:'about',title:'x'},400);await failed('create',{path:'de/x',title:'x'},400);await failed('create',{path:'admin/x',title:'x'},400);
 await ok('create',{path:'/qa/first/',title:'QA & page',from:''});
 let fresh=await page('/qa/first/');await ok('save',{...fresh,path:'/qa/first/',description:'QA description',html:'<main id="main"><h1>QA</h1><img src="/images/cnc-turning.webp"><div data-zb-dynamic="latest-articles" data-count="2"></div><div data-zb-dynamic="product-cards" data-items="set-screws, shoulder-screws"></div><div data-zb-dynamic="quote-form"></div></main>'});
 fresh=await page('/qa/first/');const warnings=(await ok('publish',{path:'/qa/first/',revision:fresh.revision})).warnings;assert(warnings.some(w=>w.includes('替代文字')));
 const built=await text('/qa/first/');
 const main=built.match(/<main[\s\S]*<\/main>/)[0];
 assert(built.includes('<title>QA &amp; page</title>'));
 assert(built.includes('rel="canonical" href="'+origin+'/qa/first/"'));
 assert(!built.includes('hreflang='));
 assert.equal(main.match(/class="article-card"/g)?.length,2);
 assert(main.includes('href="/products/set-screws/"'));
 assert.equal(built.match(/id="quote-form"/g)?.length,1);
 // The homepage has its own inquiry form; its script needs those fields, so saving must not swap in another form.
 const formOf=h=>h.match(/<form\b[^>]*id="quote-form"[\s\S]*?<\/form>/)[0].replace(/\s+/g,' '),names=h=>[...formOf(h).matchAll(/\sname="([^"]+)/g)].map(m=>m[1]);
 {const opened=await page('/'),saved=await ok('save',{...opened,path:'/'});await ok('publish',{path:'/',revision:saved.revision});const now=await text('/');assert.deepEqual(names(now),names(originalHome));assert(now.includes('class="drop"')&&now.includes('id="c3"')&&now.includes('id="b3"')&&now.includes('/home.js?'));await ok('unpublish',{path:'/'});await ok('discard',{path:'/'});}
 for(const m of built.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g))JSON.parse(m[1]);
 const sitemap=async()=>{const index=await text('/sitemap_index.xml');return (await Promise.all([...index.matchAll(/<loc>([^<]+)/g)].map(m=>text(new URL(m[1]).pathname)))).join('');};
 assert((await sitemap()).includes(origin+'/qa/first/')&&!(await sitemap()).includes('/qa/draft/'));
 await ok('move',{path:'/qa/first/',newPath:'/qa/second/'});await ok('move',{path:'/qa/second/',newPath:'/qa/third/'});
 for(const old of ['/qa/first/','/qa/second/']){const r=await request(old+'?a=1');assert.equal(r.status,301);assert.equal(new URL(r.headers.get('location')).pathname,'/qa/third/');assert(r.headers.get('location').endsWith('?a=1'));}
 await failed('move',{path:'/about/',newPath:'/company/'},400);
 // Images
 const sharp=(await import('sharp')).default,form=new FormData();form.set('file',new Blob([await sharp({create:{width:900,height:600,channels:3,background:'#456'}}).png().toBuffer()]),'qa.png');
 const uploaded=await (await request('/api/admin/builder-upload',{method:'POST',headers:{Origin:origin},body:form})).json();assert.equal(uploaded.width,900);assert.equal((await request(uploaded.src)).headers.get('content-type'),'image/webp');
 const wrong=new FormData();wrong.set('file',new Blob(['<svg onload=1>']),'x.png');assert.equal((await request('/api/admin/builder-upload',{method:'POST',headers:{Origin:origin},body:wrong})).status,400);
 assert((await get('media')).items.length>50);
 // Site-wide styles reach untouched pages; plugins can be switched.
 await failed('globals',{values:{accent:'red;}body{display:none'},revision:0},400);
 await ok('globals',{values:{accent:'#aa5500'},revision:0});assert((await text('/')).includes('/builder-assets/globals.css'));assert((await text('/builder-assets/globals.css')).includes('--orange:#aa5500'));
 await ok('globals',{values:{},revision:1});assert.equal(await text('/'),originalHome);
 await ok('plugin',{id:'example',enabled:true,revision:0});assert((await text('/builder-assets/plugins.css')).includes('.ex-note'));assert((await get('dynamic','?name=example-years&suffix=%3Cb%3E')).html.includes('&lt;b&gt;'));
 await ok('plugin',{id:'own-blocks',enabled:false,revision:1});
 await ok('template-save',{name:'QA block',html:'<section class="zb-section"><p>x</p></section>',css:''});assert.equal((await get('state')).templates.length,1);
 // Everything survives a restart; a removed draft stays removed.
 await ok('discard',{path:'/qa/draft/'});await stop();await start();
 assert((await text('/qa/third/')).includes('<h1>QA</h1>'));state=await get('state');assert(!state.pages.some(p=>p.path==='/qa/draft/')&&plugin('example').enabled);
 // Every editable page opens with exactly one main element and no lost content.
 let checked=0;for(const p of state.pages.filter(p=>!p.isNew&&p.state==='original')){const opened=await page(p.path);assert(opened.html.startsWith('<main id="main"')&&opened.html.length>300,p.path);checked++;}
 console.log('Builder verified: access, sanitizing, drafts, publishing, restore, redirects, images, styles, plugins; '+checked+' pages open.');
}finally{await stop();await fs.rm(directory,{recursive:true,force:true});}
