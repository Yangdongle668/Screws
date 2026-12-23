import {createContentService} from './content-service.mjs';
import {createMediaService} from './media-service.mjs';
import {createBuilderService} from './builder/service.mjs';
import {createAdminService} from './admin/service.mjs';
import {createAIWorkerPool} from './ai-worker-pool.mjs';
import {createPAAService} from './paa-service.mjs';
import {createGSCService} from './gsc-service.mjs';
import {createArticleStudio} from './article-studio.mjs';
import {publicAddress} from './ai-network.mjs';
import {createInsights,parseAgent} from './insights.mjs';
import {createInquiryRecovery} from './inquiry-recovery.mjs';
import {gunzipSync} from 'node:zlib';
import {createAIService} from './ai-content.mjs';
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import {Readable} from 'node:stream';
import {createHash} from 'node:crypto';
import {openDatabase,fileBucket} from './storage.mjs';
import {sessions,passwordValid,loginPage} from './auth.mjs';
import * as api from '../dist/docker/api.mjs';
import {parseOrigin,requestOrigin,sessionCookieName,sessionCookie} from './origin.mjs';

const root=process.cwd(),publicRoot=path.join(root,'public'),data=path.resolve(process.env.DATA_DIRECTORY||'/data');
const buildOrigin=fs.readFileSync('dist/docker/site-origin.txt','utf8').trim();
const configuredOrigin=process.env.PUBLIC_URL?parseOrigin(process.env.PUBLIC_URL):null;
if(configuredOrigin&&buildOrigin!==configuredOrigin.origin)throw Error('Build origin differs from PUBLIC_URL; rebuild the Docker image');
const email=(process.env.ADMIN_EMAIL||'').toLowerCase();
if(!/^\S+@\S+\.\S+$/.test(email)||!/^([a-f0-9]{32}):([a-f0-9]{128})$/.test(process.env.ADMIN_PASSWORD_HASH||''))throw Error('Configure ADMIN_EMAIL and ADMIN_PASSWORD_HASH');
const session=sessions(process.env.SESSION_SECRET||'');
if(Buffer.from(process.env.MAIL_CONFIG_KEY||'','base64').length!==32)throw Error('Configure persistent MAIL_CONFIG_KEY');
const db=openDatabase(path.join(data,'website.sqlite'),path.join(root,'drizzle'));
const bridgeToken=process.env.LOCAL_SMTP_TOKEN;
if(!/^[a-f0-9]{64}$/.test(bridgeToken||''))throw Error('Configure LOCAL_SMTP_TOKEN');
const smtp=api.createBridge({token:bridgeToken,authorizeTarget:async()=>{const {config}=await api.loadMailConfig();const from=config.from||config.smtpUser;const sender=String(from).match(/<([^<>]+)>$/)?.[1]||from;return {hosts:[config.smtpHost],senders:[String(sender).split('@').at(-1).toLowerCase()]};},stateDirectory:path.join(data,'smtp-receipts')});
await new Promise(resolve=>smtp.listen(0,'127.0.0.1',resolve));
Object.assign(api.env,{DB:db,BUCKET:fileBucket(path.join(data,'drawings')),ADMIN_EMAILS:email,INQUIRY_TO:process.env.INQUIRY_TO||'info@zufek.net',MAIL_CONFIG_KEY:process.env.MAIL_CONFIG_KEY,LOCAL_SMTP_ENDPOINT:'https://docker-mail.zufek.invalid',LOCAL_SMTP_TOKEN:bridgeToken,LOCAL_SMTP_FETCH:(input,options)=>{const url=new URL(String(input));if(url.origin!=='https://docker-mail.zufek.invalid'||!['/send','/diagnose'].includes(url.pathname))throw Error('Invalid local mail route');return fetch('http://127.0.0.1:'+smtp.address().port+url.pathname,options);}});
const aiEditorial=(action,body)=>api.adminAPI(new Request('https://docker-admin.zufek.invalid/api/admin/'+action,{method:body?'POST':'GET',headers:{'oai-authenticated-user-id':'docker-admin','oai-authenticated-user-email':email,Origin:'https://docker-admin.zufek.invalid','Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}),action.split('?')[0]);
const editorialCorrections=await api.applyEditorialCorrections().catch(error=>{console.error('Editorial correction not applied:',String(error.message).slice(0,500));return [];});for(const correction of editorialCorrections)if(correction.status!=='not_present')console.log('Editorial correction:',correction.id,correction.status);
for(const touchup of await api.applyArticleTouchups().catch(error=>{console.error('Article touch-ups not applied:',String(error.message).slice(0,300));return [];}))if(touchup.status!=='not_present'&&touchup.status!=='already_applied')console.log('Article touch-up:',touchup.id,touchup.status,touchup.detail||'');
const aiPool=createAIWorkerPool({db,data,editorialAction:aiEditorial});
const ai=await createAIService({db,data,executor:aiPool,normalizeArticle:api.validateArticle,editorialAction:aiEditorial,saveArticle:(request,body)=>api.adminAPI(new Request(new URL('/api/admin/article-save',request.url),{method:'POST',headers:request.headers,body:JSON.stringify(body)}),'article-save')});
aiPool.setWake(()=>ai.tick());
const paa=await createPAAService({db,data});const gsc=await createGSCService({db});const studio=await createArticleStudio({db,ai});
const geoReader=new api.CountryReader(gunzipSync(fs.readFileSync(path.join(root,'docker/geoip/country.mmdb.gz'))));
const countryForIP=ip=>{try{if(!publicAddress(ip))return 'Unknown';const country=geoReader.get(ip)?.country?.iso_code;return /^[A-Z]{2}$/.test(country||'')?country:'Unknown';}catch{return 'Unknown';}};
const insights=await createInsights({db,secret:process.env.SESSION_SECRET,captureFullIP:true,countryForIP,mailConfig:api.loadMailConfig,retryMail:api.retryNotifications});
await insights.cleanup();
const recovery=await createInquiryRecovery({directory:path.join(data,'inquiry-emergency'),secret:Buffer.from(process.env.MAIL_CONFIG_KEY,'base64'),allowedProducts:new Set([...api.inquiryProducts.map(p=>p.slug),'other']),submit:api.submitInquiry,recordSaved:insights.attach});
const media=await createMediaService({db,data,publicRoot,index:JSON.parse(await fsp.readFile('dist/docker/media-index.json','utf8'))});
const contentAI=await createAIService({db,data,workerMode:true});
const content=await createContentService({db,render:pathname=>api.staticResponse(new Request(new URL(pathname,buildOrigin))),translateFields:contentAI.translateFields});
const contentTimer=setInterval(()=>void content.tick().catch(()=>{}),2000);contentTimer.unref();
const builder=await createBuilderService({db,data,origin:buildOrigin,publicRoot,staticResponse:api.staticResponse,withTextEdits:content.transform});
const seoOverrides=async()=>new Map((await db.prepare("SELECT key,value FROM site_settings WHERE key LIKE 'seo:page:%'").all()).results.map(r=>[r.key.slice(9),JSON.parse(r.value)]));
const desk=await createAdminService({db,email,ai,content,editorial:aiEditorial,pages:()=>api.contentPages,seoOverrides,mail:{config:api.loadMailConfig,ready:api.mailConfigured,deliver:api.deliverMail}});
const attempts=new Map();
const cookie=request=>{const name=sessionCookieName(new URL(request.url));return (request.headers.get('cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))?.slice(name.length+1);};
const types={'.woff2':'font/woff2','.jpg':'image/jpeg','.jpeg':'image/jpeg','.csv':'text/csv; charset=utf-8','.xsl':'application/xslt+xml; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.txt':'text/plain; charset=utf-8','.ico':'image/x-icon','.json':'application/json; charset=utf-8'};
const redirect=(url,extra={})=>new Response(null,{status:303,headers:{Location:url,'Cache-Control':'no-store',...extra}});
const authenticatedRequest=request=>session.valid(cookie(request));
const denied=()=>Response.json({error:'Authentication required'},{status:401,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
async function adminRequest(request,action){
 const url=new URL(request.url);
 if(action.startsWith('desk-'))return desk.handle(request,action);
 if(action.startsWith('builder-'))return builder.handle(request,action);
 if(action.startsWith('content-'))return content.handle(request,action);
 if(action.startsWith('media-'))return media.handle(request,action);
 if(action.startsWith('paa-'))return paa.handle(request,action);  if(action.startsWith('gsc-'))return gsc.handle(request,action);  if(action.startsWith('studio-'))return studio.handle(request,action);
 if(action==='inquiries'&&request.method==='GET')return insights.handle(request,'crm-inquiries');
 if(action.startsWith('traffic-')||action.startsWith('crm-'))return insights.handle(request,action);
 if(action==='backup'&&request.method==='GET')return api.backupResponse(['traffic_hits','crm_profiles','desk_state','desk_messages','desk_quotes','desk_templates','desk_customers','desk_schedule','desk_log']);
 if(action==='export'&&request.method==='GET')return insights.handle(request,'crm-export');
 if(action==='recovery-status'&&request.method==='GET')return Response.json(await recovery.status(),{headers:{'Cache-Control':'no-store'}});
 if(action==='recovery-retry'&&request.method==='POST'){if(request.headers.get('origin')!==new URL(request.url).origin)return new Response('Forbidden',{status:403});await recovery.replay();return Response.json(await recovery.status(),{headers:{'Cache-Control':'no-store'}});}
 if(action==='inquiries'&&request.method==='PATCH'){const body=await request.clone().json();const response=await api.adminAPI(request,action);if(response.ok)await insights.followResponse(body.id,body.status);return response;}
if(url.pathname.split('/').at(-1).startsWith('ai-'))return ai.handle(request,url.pathname.split('/').at(-1));return api.adminAPI(request,url.pathname.split('/').filter(Boolean).at(-1));
}
async function handle(request,clientIp){
 const url=new URL(request.url),origin=new URL(request.url),authenticated=session.valid(cookie(request));
 if(url.pathname==='/healthz')return Response.json({healthy:db.check(),version:process.env.APP_VERSION||'local'});
 if(url.pathname==='/signin-with-chatgpt'||url.pathname==='/auth/login'){
  if(request.method==='GET')return authenticated?redirect('/admin/'):loginPage();
  if(request.method!=='POST'||request.headers.get('origin')!==origin.origin||!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded'))return new Response('Forbidden',{status:403});
  const now=Date.now(),key=createHash('sha256').update(clientIp).digest('hex');for(const [k,v]of attempts)if(v.until<now)attempts.delete(k);
  if(attempts.size>10000||attempts.get(key)?.count>=5)return new Response('登录尝试过多，请15分钟后重试。',{status:429,headers:{'Retry-After':'900','Cache-Control':'no-store'}});
  const form=new URLSearchParams(await request.text());const valid=passwordValid(form.get('password'),process.env.ADMIN_PASSWORD_HASH)&&form.get('email')?.toLowerCase()===email;
  if(!valid){const old=attempts.get(key);attempts.set(key,{count:(old?.count||0)+1,until:old?.until||now+900000});void desk.audit('login-failed').catch(()=>{});const page=loginPage('failed');return new Response(page.body,{status:401,headers:page.headers});}
  attempts.delete(key);void desk.audit('login').catch(()=>{});return redirect('/admin/',{'Set-Cookie':sessionCookie(origin,session.issue())});
 }
 if(url.pathname==='/signout-with-chatgpt'||url.pathname==='/auth/logout'){
  if(request.method==='GET')return new Response('<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>退出后台</title><link rel="stylesheet" href="/docker-login.css"></head><body><main><h1>退出后台</h1><form method="post" action="/auth/logout"><button>确认退出</button></form></main></body></html>',{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
  if(request.method!=='POST'||request.headers.get('origin')!==origin.origin)return new Response('Use POST from this website',{status:405});
  return redirect('/',{'Set-Cookie':sessionCookie(origin,'',0)});
 }
 if(authenticated){request.headers.set('oai-authenticated-user-id','docker-admin');request.headers.set('oai-authenticated-user-email',email);}
 if(url.pathname.startsWith('/api/admin/')){if(!authenticated)return denied();const action=url.pathname.split('/').at(-1);
  // Keep a readable copy of small JSON requests for the activity record; uploads are not copied.
  const copy=request.method!=='GET'&&Number(request.headers.get('content-length')||0)<2e6?request.clone():null;
  const response=await adminRequest(request,action);if(copy)await desk.auditRequest(copy,action,response).catch(()=>{});return response;}
 if(url.pathname==='/api/inquiries'&&request.method==='POST'){const result=await recovery.receive(request,clientIp);if(result.ok)void retryMail();return result;}
 if(url.pathname==='/api/analytics'&&request.method==='POST')return api.analyticsEvent(request);
 if(url.pathname.startsWith('/api/'))return new Response('Not found',{status:404});
 if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405});
 if(url.pathname==='/admin'||url.pathname.startsWith('/admin/')){if(!authenticated)return redirect('/auth/login');const screen=await desk.serve(request)||await builder.admin(request);if(screen)return screen;}
 const mediaFile=await media.serve(request);if(mediaFile)return mediaFile;
 const crawl=await api.crawlResponse(request);if(crawl)return crawl;
 let relative;try{relative=decodeURIComponent(url.pathname);}catch{return new Response('Bad path',{status:400});}
 if(relative.includes('\\')||relative.includes('\0')||relative.split('/').some(x=>x.startsWith('.')))return new Response('Not found',{status:404});
 const filename=path.resolve(publicRoot,'.'+relative);
 if(filename.startsWith(publicRoot+path.sep)){try{const stat=await fsp.stat(filename);if(stat.isFile()){const ext=path.extname(filename).toLowerCase();return new Response(Readable.toWeb(fs.createReadStream(filename)),{headers:{'Content-Type':types[ext]||'application/octet-stream','Cache-Control':ext==='.woff2'||(url.searchParams.has('v')&&(ext==='.css'||ext==='.js'))?'public, max-age=31536000, immutable':ext==='.webp'?'public, max-age=86400':'public, max-age=300','X-Content-Type-Options':'nosniff'}});}}catch(error){if(error.code!=='ENOENT'&&error.code!=='ENOTDIR')throw error;}}
 const built=await builder.serve(request);if(built)return built;
 // The earlier admin screens stay available and are shown inside the new one until each has a new version.
 const classic=url.pathname==='/admin/classic/';const page=await api.staticResponse(classic?new Request(new URL('/admin/',url),{headers:request.headers}):request);
 if(api.splitLocale(url.pathname).path==='/privacy/'||classic){
  let html=await page.text();
  if(api.splitLocale(url.pathname).path==='/privacy/'){const locale=api.splitLocale(url.pathname).locale;const disclosures={en:'This website runs on the configured ZUFEK server. Inquiry records and drawings use its persistent database and file storage.',de:'Diese Website läuft auf dem konfigurierten ZUFEK-Server. Anfragen und Zeichnungen werden in dessen dauerhafter Datenbank und Dateispeicher gespeichert.',es:'Este sitio funciona en el servidor configurado de ZUFEK. Las consultas y los planos se guardan en su base de datos y almacenamiento persistentes.',it:'Questo sito utilizza il server configurato di ZUFEK. Le richieste e i disegni sono conservati nel database e nello spazio di archiviazione persistenti.',zh:'本网站运行于ZUFEK配置的服务器，询盘记录和图纸保存于该服务器的持久化数据库及文件存储。',fr:'Ce site fonctionne sur le serveur configuré de ZUFEK. Les demandes et les plans sont conservés dans sa base de données et son stockage persistants.'};html=html.replace(api.translate('Website hosting, database and drawing storage use the Sites hosting infrastructure and Cloudflare services. Inquiry information is accessible to ZUFEK staff in China. If email notifications are enabled, the configured mail provider also processes delivery information and inquiry content. We do not sell inquiry information.',locale),disclosures[locale]+({en:" Inquiry information is accessible to ZUFEK staff in China. If email notifications are enabled, the configured mail provider also processes delivery information and inquiry content. We do not sell inquiry information.",de:" ZUFEK-Mitarbeiter in China können auf Anfragen zugreifen. Bei aktivierten E-Mail-Benachrichtigungen verarbeitet der konfigurierte Mailanbieter auch Zustellinformationen und Anfrageinhalte. Wir verkaufen keine Anfrageinformationen.",es:" El personal de ZUFEK en China puede acceder a las consultas. Si se activan las notificaciones por correo, el proveedor configurado también procesa los datos de entrega y el contenido. No vendemos la información de las consultas.",it:" Il personale ZUFEK in Cina può accedere alle richieste. Se le notifiche e-mail sono attive, il fornitore configurato tratta anche i dati di consegna e il contenuto. Non vendiamo le informazioni delle richieste.",zh:" ZUFEK在中国的工作人员可以访问询盘信息。启用邮件通知后，配置的邮件服务商也会处理投递信息及询盘内容。我们不出售询盘信息。",fr:" Le personnel de ZUFEK en Chine peut accéder aux demandes. Si les notifications par e-mail sont activées, le prestataire configuré traite également les données de livraison et le contenu. Nous ne vendons pas les informations des demandes."}[locale]));}
  if(classic)html=html.replace('未配置独立调度前，重试由询盘提交或后台读取询盘触发，也可手动重试。','Docker服务每分钟重试待通知询盘，也可在后台手动重试。');
  return new Response(html,{status:page.status,headers:page.headers});
 }
 return page;
}
let mailRunning=false;
async function retryMail(){if(mailRunning)return;mailRunning=true;try{await api.retryNotifications(5);}catch{console.error('Mail retry deferred; inquiry records remain saved.');}finally{mailRunning=false;}}
const timer=setInterval(()=>{void retryMail();void recovery.replay();void insights.cleanup().catch(()=>{});void desk.tick().catch(()=>console.error('Admin follow-up work deferred.'));},60000);timer.unref();
void recovery.replay();
const paaTimer=setInterval(()=>{void paa.tick().catch(()=>console.error('PAA scheduler deferred; inspect the authenticated task log.'));void gsc.tick().catch(()=>{});void studio.tick().catch(()=>console.error('Article Studio deferred; inspect the task list.'));},60000);paaTimer.unref();
void paa.tick().catch(()=>console.error('PAA scheduler start deferred.'));
const aiTimer=setInterval(()=>void ai.tick().catch(()=>console.error('AI scheduler deferred; inspect the authenticated task log.')),60000);aiTimer.unref();
void ai.tick().catch(()=>console.error('AI scheduler start deferred.'));
const server=http.createServer(async(incoming,outgoing)=>{
 try{
  if(!incoming.url?.startsWith('/')||incoming.url.startsWith('//')){outgoing.writeHead(400);outgoing.end();return;}
  const origin=requestOrigin(incoming,configuredOrigin,process.env.TRUST_PROXY==='1');
  const target=new URL(incoming.url,origin);if(target.origin!==origin.origin)throw Error('Bad request origin');
  const headers=new Headers();for(const [name,value]of Object.entries(incoming.headers)){if(value&&!/^(oai-|cf-|x-forwarded-|x-real-ip|host|connection|transfer-encoding)/i.test(name))headers.set(name,Array.isArray(value)?value.join(','):value);}
  const ip=process.env.TRUST_PROXY==='1'?String(incoming.headers['x-forwarded-for']||incoming.socket.remoteAddress).split(',').at(-1).trim():incoming.socket.remoteAddress||'unknown';headers.set('CF-Connecting-IP',ip);headers.set('CF-IPCountry',countryForIP(ip));
  const limit=target.pathname==='/api/inquiries'?11*1024*1024:target.pathname.includes('login')?4096:target.pathname==='/api/analytics'?4096:target.pathname.startsWith('/api/admin/')?64*1024*1024:200000;
  let length=0;const chunks=[];for await(const chunk of incoming){length+=chunk.length;if(length>limit){outgoing.writeHead(413);outgoing.end('Request too large');return;}chunks.push(chunk);}
  const request=new Request(target,{method:incoming.method,headers,...(!['GET','HEAD'].includes(incoming.method)?{body:Buffer.concat(chunks)}:{})});
  let response=await handle(request,ip);
  if(target.pathname==='/admin/classic/'&&response.status===200){const headers=new Headers(response.headers);headers.delete('Content-Length');response=new Response((await response.text()).replace('<a href="/">查看网站 ↗</a>','<a href="/admin/builder/">页面编辑器 ↗</a><a href="/">查看网站 ↗</a>').replace('</body>','<script src="/media-admin.js" defer></script><script src="/content-admin.js" defer></script></body>').replace('</head>','<link rel="stylesheet" href="/admin/assets/classic.css"><script src="/admin/assets/classic.js" defer></script></head>').replace('<body class="admin-page">',target.searchParams.has('embed')?'<body class="admin-page embedded">':'<body class="admin-page">'),{status:200,headers});}
  response=await content.transform(response,target.pathname,{sharedOnly:await builder.isBuilt(target.pathname)});
  response=await builder.transform(response,target.pathname);
  response=await media.transform(response,target.pathname);
  if(request.method==='GET'&&response.status===200&&(response.headers.get('Content-Type')||'').includes('text/html')&&!target.pathname.startsWith('/admin')&&!target.pathname.startsWith('/auth')&&!target.pathname.startsWith('/api')&&!target.pathname.startsWith('/sign')&&!authenticatedRequest(request)){outgoing.once('finish',()=>void insights.record(request,ip).catch(()=>console.error('Traffic recording deferred.')));}
  if(response.status===404&&request.method==='GET'&&!parseAgent(headers.get('user-agent')||'').bot)void desk.missed(target.pathname).catch(()=>{});
  // Rewrite only public documents, never inquiry/API data, for domain-free HTTP
  // access and for canonical links in saved article HTML on the same build.
  const contentType=response.headers.get('Content-Type')||'';
  if(!target.pathname.startsWith('/api/')&&((contentType.includes('text/html')||contentType.includes('xml'))||contentType.includes('text/plain')&&/\/(?:robots|llms(?:-full)?)\.txt$/.test(target.pathname))&&buildOrigin!==origin.origin){const headers=new Headers(response.headers);headers.delete('Content-Length');response=new Response((await response.text()).replaceAll(buildOrigin,origin.origin),{status:response.status,headers});}
  outgoing.writeHead(response.status,Object.fromEntries(response.headers));if(incoming.method==='HEAD'||!response.body){outgoing.end();return;}const stream=Readable.fromWeb(response.body);stream.on('error',()=>outgoing.destroy());outgoing.on('close',()=>stream.destroy());stream.pipe(outgoing);
 }catch{if(!outgoing.headersSent)outgoing.writeHead(503,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'});outgoing.end('服务暂时不可用，请稍后重试。');console.error('Request failed; sensitive request data was not logged.');}
});
server.requestTimeout=35000;server.headersTimeout=10000;server.keepAliveTimeout=5000;
server.listen(Number(process.env.PORT||3000),process.env.HOST||'0.0.0.0',()=>console.log('ZUFEK production server ready.'));
let shuttingDown=false;
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,async()=>{if(shuttingDown)return;shuttingDown=true;setTimeout(()=>process.exit(1),20000).unref();clearInterval(contentTimer);const contentShutdown=content.close();await contentAI.close();await contentShutdown;clearInterval(timer);clearInterval(aiTimer);clearInterval(paaTimer);paa.close();gsc.close();studio.close();await ai.close();server.close(()=>{smtp.close(()=>{db.close();process.exit(0);});});});
