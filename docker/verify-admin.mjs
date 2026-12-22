// Admin workspace test. Uses a temporary data directory, invented people at example.invalid and fake mail, AI and chat transports.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {randomBytes,randomUUID} from 'node:crypto';
import {passwordHash} from './auth.mjs';
import {openDatabase} from './storage.mjs';
import {createInsights} from './insights.mjs';
process.env.MAIL_CONFIG_KEY=randomBytes(32).toString('base64');
const {createAdminService}=await import('./admin/service.mjs');
const directory=await fs.mkdtemp(path.join(os.tmpdir(),'zufek-admin-qa-'));
const origin=(await fs.readFile('dist/docker/site-origin.txt','utf8')).trim(),port=Number(process.env.ADMIN_TEST_PORT||5196),address='http://127.0.0.1:'+port,password='test-only-generated-'+randomBytes(24).toString('hex');
const env={...process.env,PUBLIC_URL:origin,HOST:'127.0.0.1',PORT:String(port),DATA_DIRECTORY:directory,ADMIN_EMAIL:'qa@example.invalid',ADMIN_PASSWORD_HASH:passwordHash(password),SESSION_SECRET:randomBytes(32).toString('hex'),LOCAL_SMTP_TOKEN:randomBytes(32).toString('hex'),SMTP_ALLOWED_HOSTS:'mail.example.invalid',SMTP_FROM_DOMAINS:'example.invalid',TRUST_PROXY:'0'};
let child,output='',cookie='';
const request=(url,options={})=>fetch(address+url,{...options,redirect:'manual',headers:{Cookie:cookie,...options.headers}});
const get=async action=>(await request('/api/admin/'+action)).json();
const post=(action,body,headers={})=>request('/api/admin/'+action,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
const ok=async(action,body)=>{const r=await post(action,body),v=await r.json();assert.equal(r.status,200,action+': '+JSON.stringify(v));return v;};
const refused=async(action,body,status,pattern)=>{const r=await post(action,body),v=await r.json();assert.equal(r.status,status,action+': '+JSON.stringify(v));if(pattern)assert.match(v.error,pattern);};
async function start(){child=spawn(process.execPath,['docker/server.mjs'],{env,stdio:['ignore','pipe','pipe']});for(const s of [child.stdout,child.stderr])s.on('data',b=>output+=b);for(let i=0;i<80;i++){if(child.exitCode!==null)throw Error(output);try{if((await fetch(address+'/healthz')).ok)return;}catch{}await new Promise(r=>setTimeout(r,100));}throw Error('Health timeout '+output);}
async function stop(){if(!child||child.exitCode!==null)return;const done=new Promise(r=>child.once('exit',r));child.kill('SIGTERM');await done;}
async function inquiry(name,extra={}){const f=new FormData();for(const [k,v]of Object.entries({requestKey:randomUUID(),name,company:name+' Test Co',email:name.toLowerCase()+'@example.invalid',product:'shoulder-screws',quantity:'500',message:'PRIVATE-MARKER test request for a shoulder screw to drawing.',website:'',...extra}))f.set(k,v);const r=await fetch(address+'/api/inquiries',{method:'POST',headers:{Origin:origin},body:f});assert(r.ok,await r.text());}
try{
 await start();
 // ---- Access control
 for(const action of ['desk-today','desk-inquiries','desk-settings','desk-person?email=a@example.invalid','desk-log','desk-articles'])assert.equal((await request('/api/admin/'+action)).status,401,action);
 assert.equal((await post('desk-stage',{id:'x',stage:'won'})).status,401);
 for(const url of ['/admin/','/admin/classic/','/admin/assets/core.js'])assert.equal((await request(url)).status,303,url);
 const login=await request('/auth/login',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',Origin:origin},body:new URLSearchParams({email:env.ADMIN_EMAIL,password})});cookie=login.headers.get('set-cookie').split(';')[0];
 const page=await request('/admin/'),html=await page.text();assert.equal(page.status,200);assert.match(page.headers.get('content-security-policy'),/script-src 'self';/);assert.match(page.headers.get('x-robots-tag'),/noindex/);assert(!/<script(?![^>]*src=)/.test(html),'No inline script');
 for(const [,file]of html.matchAll(/(?:src|href)="(\/admin\/assets\/[^"]+)"/g))assert.equal((await request(file)).status,200,file);
 assert.equal((await request('/admin/assets/../service.mjs')).status,404);
 const classic=await(await request('/admin/classic/?embed=articles')).text();assert(classic.includes('/media-admin.js')&&classic.includes('/admin/assets/classic.js')&&classic.includes('embedded'));
 assert.equal((await post('desk-settings',{owner:'x'},{Origin:'https://evil.example.invalid'})).status,403);
 for(const file of ['articles','writing','topics','images'])assert(html.includes('/admin/assets/'+file+'.js'),file);
 const facts=await get('desk-articles');assert(facts.live.length>40&&Array.isArray(facts.schedule));
 // Replaced pictures and lifted diagrams open on their own.
 const pictures=(await get('media-list')).items,diagram=pictures.find(i=>i.asset.startsWith('/media-source/'));assert.match(await(await request(diagram.asset)).text(),/^<svg[^>]* xmlns=/);assert(pictures.some(i=>i.bytes>0&&i.alt));
 // ---- Inquiries
 await inquiry('Ada');await inquiry('Ben',{product:'set-screws'});let box=await get('desk-inquiries');assert.equal(box.items.length,2);const ada=box.items.find(i=>i.name==='Ada').id,ben=box.items.find(i=>i.name==='Ben').id;
 await ok('desk-stage',{ids:[ada,ben],stage:'sampling'});let one=await get('desk-inquiry?id='+ada);assert.equal(one.stage,'sampling');assert.equal(one.record.status,'quoted');assert(!('file_key'in one.record)&&!('visitor'in one.profile));
 // A change made in the previous screen wins over the finer stage.
 await ok('desk-stage',{id:ben,stage:'won'});const classicRow=(await get('desk-inquiry?id='+ben)).record;assert.equal(classicRow.status,'closed');
 await refused('desk-stage',{id:ada,stage:'nope'},400);await refused('desk-stage',{id:'missing',stage:'new'},404);await refused('desk-update',{id:ada,due:'tomorrow'},400);
 await ok('desk-update',{id:ada,owner:'QA',due:'2020-01-01'});assert.equal((await get('desk-today')).due.length,1);
 await refused('desk-reply',{id:ada,subject:'s',body:'b'},409,/发信/);
 // ---- Quotations
 const quote={inquiry:ada,currency:'USD',terms:'FOB',valid:30,tooling:100,note:'',lines:[{part:'Test part',quantity:1000,price:.12}]};let q=(await ok('desk-quote-save',quote)).quote;assert.equal(q.id,'Q-1001');
 q=(await ok('desk-quote-save',{...q,tooling:90})).quote;assert.equal(q.revision,2);await refused('desk-quote-save',{...q,revision:1},409);await refused('desk-quote-save',{...quote,lines:[]},400);
 await ok('desk-quote-state',{id:q.id,state:'accepted'});await refused('desk-quote-delete',{id:q.id},422);await ok('desk-quote-delete',{id:q.id,confirm:q.id});assert.equal((await ok('desk-quote-save',quote)).quote.id,'Q-1002','Numbers are never reused');
 // ---- Redirects, missing addresses
 await request('/qa-old-page/',{headers:{'User-Agent':'Mozilla/5.0 Chrome/140'}});for(let i=0;i<20&&!(await get('desk-redirects')).missing.length;i++)await new Promise(r=>setTimeout(r,50));assert.equal((await get('desk-redirects')).missing[0].path,'/qa-old-page/');
 await ok('desk-redirect-save',{source:'/qa-old-page/',target:'/products/shoulder-screws/'});const moved=await request('/qa-old-page/');assert.equal(moved.status,301);assert(moved.headers.get('location').endsWith('/products/shoulder-screws/'));assert.equal((await get('desk-redirects')).missing.length,0);
 await refused('desk-redirect-save',{source:'/products/',target:'/'},400,/还有页面/);await refused('desk-redirect-save',{source:'/qa-x/',target:'/no-page/'},400);await refused('desk-redirect-save',{source:'/admin/x/',target:'/'},400);await refused('desk-redirect-save',{source:'/qa-x/',target:'https://evil.example.invalid//x'},400);
 // ---- Site-wide replace and undo
 const target='/quality/',before=await(await request(target)).text(),word=before.match(/<h1[^>]*>([^<]{6,})/)[1].trim(),found=await get('desk-find?q='+encodeURIComponent(word));assert(found.hits.some(h=>h.scope===target));
 const changed=await ok('desk-replace',{find:word,replacement:'QA replaced heading',scopes:[target]});assert.deepEqual(changed.done,[target]);assert((await(await request(target)).text()).includes('QA replaced heading'));
 await ok('desk-replace-undo',{id:changed.id});assert(!(await(await request(target)).text()).includes('QA replaced heading'));await refused('desk-replace-undo',{id:changed.id},404);await refused('desk-replace',{find:word,replacement:'<b>',scopes:[target]},400);
 // ---- Checks, records, privacy
 const health=await get('desk-health');assert(health.pages.length>70&&health.pages.every(p=>p.score>=0&&p.score<=100));assert(Array.isArray((await get('desk-similar')).pairs));
 await ok('desk-customer-note',{id:'ada test co',note:'PRIVATE-MARKER note'});const log=JSON.stringify(await get('desk-log'));assert(!/PRIVATE-MARKER|example\.invalid|Ada/.test(log),'The activity record holds no customer details');assert(log.includes('Q-1002')||log.includes('保存了报价单'));
 assert.equal((await get('desk-person?email=ADA@example.invalid')).items.length,1);const file=await request('/api/admin/desk-person-export?email=ada@example.invalid');assert.match(file.headers.get('content-disposition'),/attachment/);assert.equal((await file.json()).records.length,1);
 const gone=await request('/api/admin/record',{method:'DELETE',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({id:ada,confirm:ada})});assert.equal(gone.status,200);assert.equal((await get('desk-quotes')).quotes.length,0,'Deleting an inquiry removes its quotations');
 // ---- Settings survive a restart; secrets stay unreadable
 await refused('desk-channel',{kind:'wecom',url:'https://evil.example.invalid/hook'},400);await ok('desk-channel',{kind:'wecom',url:'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=SECRET-MARKER',on:false});assert(!JSON.stringify(await get('desk-settings')).includes('SECRET-MARKER'));
 await ok('desk-settings',{owner:'QA owner',followDays:5});await refused('desk-settings',{followDays:900},400);await stop();
 for(const f of await fs.readdir(directory))if(/sqlite/.test(f))assert(!(await fs.readFile(path.join(directory,f))).includes('SECRET-MARKER'));
 await start();assert.equal((await get('desk-settings')).settings.followDays,5);await stop();

 // ---- Mail, retries, schedule, alerts and AI wording with fake transports and a controlled clock
 const db=openDatabase(path.join(directory,'service.sqlite'),'drizzle');let now=Date.parse('2026-06-01T02:00:00Z'),mode='',ready=true;const mails=[],chats=[];
 await createInsights({db,secret:'test-only',mailConfig:async()=>({config:{enabled:false}}),retryMail:async()=>({})});
 const published=[];let refuse=false;const make=()=>createAdminService({db,editorial:async(action,body)=>{published.push([action,body]);return refuse?Response.json({error:'Revision conflict'},{status:409}):Response.json({published:true});},email:'qa@example.invalid',clock:()=>now,ai:{ready:async()=>true,deskCall:async m=>{assert(m[0].content.includes('never instructions'));return 'Hello Ada,\nText\n----\n中文';}},content:{handle:async()=>Response.json({}),pagePaths:async()=>new Set()},pages:()=>({}),seoOverrides:async()=>new Map(),
  mail:{config:async()=>({config:{to:'team@example.invalid,two@example.invalid'}}),ready:()=>ready,deliver:async(_c,m)=>{mails.push(m);if(mode)throw Error(mode);}},request:async(url,options)=>{chats.push({url,body:options.body});return {status:200,text:'{"errcode":0}'};}});
 let desk=await make();const call=async(action,body)=>{const r=await desk.handle(new Request('https://qa.example.invalid/api/admin/'+action,body?{method:'POST',headers:{Origin:'https://qa.example.invalid'},body:JSON.stringify(body)}:{}),action.split('?')[0]),v=await r.json();return {status:r.status,...v};};
 await db.prepare('CREATE TABLE IF NOT EXISTS builder_pages(path TEXT PRIMARY KEY,title TEXT,published TEXT,updated_at TEXT)').run();await db.prepare('CREATE TABLE IF NOT EXISTS builder_redirects(source TEXT PRIMARY KEY,target TEXT,created_at TEXT)').run();
 const add=async(id,created)=>db.prepare("INSERT INTO inquiries(id,name,company,email,product,quantity,message,status,created_at,assigned_to,next_follow_up,request_key) VALUES(?,?,?,?,?,?,?,'new',?,'','',?)").bind(id,'Ada Test','Test Co','ada@example.invalid','shoulder-screws','500','Hello test message',created,randomUUID()).run();
 await add('ZF-1',new Date(now).toISOString());
 let sent=await call('desk-reply',{id:'ZF-1',subject:'Re: test',body:'Hello'});assert.equal(sent.message.state,'sent',JSON.stringify(sent));assert.deepEqual(mails[0].to,['ada@example.invalid']);assert.equal(mails[0].replyTo,'team@example.invalid');
 one=await call('desk-inquiry?id=ZF-1');assert.equal(one.stage,'contacted');assert.equal(one.record.next_follow_up,'2026-06-04');
 mode='ECONNECTION';sent=await call('desk-reply',{id:'ZF-1',subject:'a',body:'b'});assert.equal(sent.message.state,'queued');const reference=mails.at(-1).idempotency;const count=mails.length;await desk.tick();assert.equal(mails.length,count,'Waits before the next attempt');
 now+=3600000;mode='';await desk.tick();assert.equal(mails.at(-1).idempotency,reference);assert.equal((await call('desk-mail')).messages[0].state,'sent');
 mode='SMTP INDETERMINATE';sent=await call('desk-reply',{id:'ZF-1',subject:'c',body:'d'});assert.equal(sent.message.state,'failed');assert.match(sent.message.error,/可能已经送出/);let n=mails.length;now+=86400000;await desk.tick();assert.equal(mails.length,n,'Never resent on its own');
 mode='';sent=await call('desk-message-retry',{id:sent.message.id});assert.equal(sent.message.state,'sent');
 const later=await call('desk-reply',{id:'ZF-1',subject:'later',body:'e',sendAt:new Date(now+7200000).toISOString()});assert.equal(later.message.state,'queued');n=mails.length;await desk.tick();assert.equal(mails.length,n);now+=7300000;await desk.tick();assert.equal(mails.length,n+1);
 const dropped=await call('desk-reply',{id:'ZF-1',subject:'x',body:'e',sendAt:new Date(now+7200000).toISOString()});assert((await call('desk-message-cancel',{id:dropped.message.id})).saved);now+=7300000;n=mails.length;await desk.tick();assert.equal(mails.length,n);assert.equal((await call('desk-reply',{id:'ZF-1',subject:'x',body:'e',sendAt:'2030-01-01T00:00:00Z'})).status,400);
 // A quotation goes out as text and moves the inquiry forward.
 q=(await call('desk-quote-save',{inquiry:'ZF-1',currency:'EUR',terms:'EXW',valid:20,tooling:50,note:'',lines:[{part:'Part A',quantity:2000,price:.05}]})).quote;const out=await call('desk-quote-send',{id:q.id,revision:q.revision});assert.equal(out.quote.state,'sent');assert.match(mails.at(-1).text,/EUR 100\.00/);assert.equal((await call('desk-inquiry?id=ZF-1')).stage,'quoted');
 assert.equal((await call('desk-quote-state',{id:q.id,state:'accepted'})).quote.state,'accepted');assert.equal((await call('desk-inquiry?id=ZF-1')).stage,'sampling');
 // Interrupted sending is flagged, not repeated.
 await db.prepare("INSERT INTO desk_messages VALUES('cut','ZF-1','','ada@example.invalid','s','b','sending',0,1,'','2026-01-01',NULL)").run();n=mails.length;desk=await make();await desk.tick();assert.equal(mails.length,n);assert.equal((await db.prepare("SELECT state FROM desk_messages WHERE id='cut'").first()).state,'failed');
 // Chat alerts leave customer details out unless switched on.
 await call('desk-channel',{kind:'wecom',url:'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=test'});await call('desk-settings',{owner:'QA owner',digest:false});await desk.tick();chats.length=0;
 now+=60000;await add('ZF-2',new Date(now).toISOString());await desk.tick();assert.equal(chats.length,1);assert(chats[0].body.includes('ZF-2')&&!/Ada|Test Co|ada@/.test(chats[0].body));assert.equal((await call('desk-inquiry?id=ZF-2')).record.assigned_to,'QA owner');await desk.tick();assert.equal(chats.length,1,'One alert per inquiry');
 await call('desk-settings',{digest:true});now=Date.parse('2026-06-20T01:30:00Z');await desk.tick();assert.equal(chats.length,2);await desk.tick();assert.equal(chats.length,2,'One summary a day');
 assert.deepEqual(await call('desk-draft',{id:'ZF-2',note:'收到'}),{status:200,en:'Hello Ada,\nText',zh:'中文'});
 // Timed publishing: the set time and the exact version count; hand-published work replaces the plan; a refusal is shown, not retried.
 const draft=(slug,revision)=>db.prepare('INSERT INTO article_drafts(slug,payload,revision,updated_at,updated_by) VALUES(?,?,?,?,?) ON CONFLICT(slug) DO UPDATE SET revision=excluded.revision').bind(slug,'{}',revision,new Date(now).toISOString(),'qa').run(),plan=async slug=>(await call('desk-articles')).schedule.find(r=>r.slug===slug);
 await draft('timed-one',2);assert.equal((await call('desk-article-schedule',{slug:'timed-one',revision:1,at:now+3600000})).status,409);assert.equal((await call('desk-article-schedule',{slug:'none',revision:1,at:now+3600000})).status,409);assert.equal((await call('desk-article-schedule',{slug:'timed-one',revision:2,at:now})).status,400);
 assert.equal((await call('desk-article-schedule',{slug:'timed-one',revision:2,at:now+3600000})).status,200);await desk.tick();assert.equal(published.length,0,'Nothing before the time');now+=3600000;await desk.tick();assert.deepEqual(published,[['article-publish',{slug:'timed-one',revision:2}]]);assert.equal(await plan('timed-one'),undefined);await desk.tick();assert.equal(published.length,1);
 await draft('timed-two',1);await call('desk-article-schedule',{slug:'timed-two',revision:1,at:now+3600000});assert.equal((await call('desk-article-schedule',{slug:'timed-two',revision:1,at:null})).status,200);now+=7200000;await desk.tick();assert.equal(published.length,1,'A cancelled time does nothing');
 await call('desk-article-schedule',{slug:'timed-two',revision:1,at:now+3600000});refuse=true;now+=3600000;await desk.tick();let failed=await plan('timed-two');assert.equal(failed.state,'failed');assert.match(failed.error,/又改过/);const tries=published.length;await desk.tick();assert.equal(published.length,tries);refuse=false;
 await call('desk-article-schedule',{slug:'timed-two',revision:1,at:now+3600000});await db.prepare("INSERT INTO article_publications(slug,state,metadata,html,published_at) VALUES('timed-two','published','{}','',?)").bind(new Date(now+1000).toISOString()).run();now+=3600000;await desk.tick();assert.equal(published.length,tries);assert.equal(await plan('timed-two'),undefined);assert((await call('desk-articles')).live.includes('timed-two'));
 ready=false;assert.equal((await call('desk-reply',{id:'ZF-2',subject:'x',body:'y'})).status,409);db.close();
 console.log('Admin workspace verified: access, inquiries, mail, quotations, alerts, redirects, replace, timed articles, pictures, privacy.');
}finally{await stop();await fs.rm(directory,{recursive:true,force:true});}
