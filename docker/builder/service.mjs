// Visual page builder: drafts, versions, publishing, site-wide styles, templates, images and plugins.
// Everything is stored in SQLite and DATA_DIRECTORY, so source updates never overwrite work done in the editor.
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import * as api from '../../dist/docker/api.mjs';
import {loadPlugins,pluginFile} from './plugins.mjs';
import {globalCss,validateGlobals,globalOptions} from './globals.mjs';
const require=createRequire(import.meta.url),here=path.dirname(fileURLToPath(import.meta.url));
let sharp;try{sharp=require('/opt/zufek-media/node_modules/sharp');}catch{sharp=require('sharp');}
const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
const digest=value=>createHash('sha256').update(value).digest('hex').slice(0,16);
const normal=pathname=>pathname==='/'?'/':pathname.replace(/\/+$/,'')+'/';
const localized=/^\/(?:de|es|it|zh|fr|en)(?:\/|$)/;
const reserved=/^\/(?:admin|api|auth|media|media-source|builder-assets|builder-media|signin-with-chatgpt|signout-with-chatgpt|images|photos|fonts|brand|downloads|404|healthz)(?:\/|$)/;
const article=/^\/(?:blog|guides|industry-insights)\/[^/]+\/$/;
// These pages are assembled from the database or completed by the server on each request.
const automatic=new Map([['/blog/','文章列表自动更新'],['/guides/','文章列表自动更新'],['/industry-insights/','文章列表自动更新'],['/privacy/','含服务器存储说明，暂不支持']]);
const pathPattern=/^\/(?:[a-z0-9]+(?:-[a-z0-9]+)*\/){1,4}$/;
class Problem extends Error{constructor(message,status=400,extra={}){super(message);this.status=status;this.extra=extra;}}

export async function createBuilderService({db,data,origin,publicRoot,staticResponse,withTextEdits}){
 for(const sql of [
  "CREATE TABLE IF NOT EXISTS builder_pages (path TEXT PRIMARY KEY, is_new INTEGER NOT NULL, title TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '', noindex INTEGER NOT NULL DEFAULT 0, body_class TEXT NOT NULL DEFAULT '', project TEXT, html TEXT NOT NULL, css TEXT NOT NULL DEFAULT '', revision INTEGER NOT NULL DEFAULT 1, published TEXT, published_at TEXT, updated_at TEXT NOT NULL)",
  'CREATE TABLE IF NOT EXISTS builder_versions (id TEXT PRIMARY KEY, path TEXT NOT NULL, payload TEXT NOT NULL, reason TEXT NOT NULL, created_at TEXT NOT NULL)',
  'CREATE INDEX IF NOT EXISTS builder_versions_path ON builder_versions(path,created_at)',
  'CREATE TABLE IF NOT EXISTS builder_css (hash TEXT PRIMARY KEY, css TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS builder_templates (id TEXT PRIMARY KEY, name TEXT NOT NULL, html TEXT NOT NULL, css TEXT NOT NULL, created_at TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS builder_redirects (source TEXT PRIMARY KEY, target TEXT NOT NULL, created_at TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS builder_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1)',
  'CREATE TABLE IF NOT EXISTS builder_media (id TEXT PRIMARY KEY, name TEXT NOT NULL, width INTEGER NOT NULL, height INTEGER NOT NULL, created_at TEXT NOT NULL)',
 ])await db.prepare(sql).run();
 const mediaRoot=path.join(data,'builder-media');await fs.mkdir(mediaRoot,{recursive:true});
 const plugins=await loadPlugins([{root:path.join(here,'plugins'),trusted:true},{root:path.join(data,'builder-plugins'),trusted:false}]);
 const setting=async(key,fallback)=>{const row=await db.prepare('SELECT value,revision FROM builder_settings WHERE key=?').bind(key).first();return {value:row?JSON.parse(row.value):fallback,revision:row?.revision??0};};
 const writeSetting=async(key,value,revision)=>{const result=await db.prepare('INSERT INTO builder_settings(key,value,revision) VALUES(?,?,1) ON CONFLICT(key) DO UPDATE SET value=excluded.value,revision=builder_settings.revision+1 WHERE builder_settings.revision=?').bind(key,JSON.stringify(value),revision).run();if(!result.meta.changes)throw new Problem('设置已在别处修改，请刷新后重试',409);};
 const row=pathname=>db.prepare('SELECT * FROM builder_pages WHERE path=?').bind(pathname).first();
 const existing=pathname=>Object.hasOwn(api.contentPages,pathname);
 const editable=pathname=>existing(pathname)&&!localized.test(pathname)&&!reserved.test(pathname)&&!article.test(pathname)&&!automatic.has(pathname);
 const activePlugins=async()=>{const {value}=await setting('plugins',{});return plugins.filter(p=>!p.error&&(value[p.id]??p.default));};

 // ---- Public output -------------------------------------------------------------------------
 let styleCache;
 async function styles(){
  if(styleCache)return styleCache;
  const parts=[];for(const plugin of await activePlugins())for(const file of plugin.styles)parts.push(await fs.readFile(path.join(plugin.directory,file),'utf8'));
  const pluginCss=parts.join('\n'),global=globalCss((await setting('globals',{})).value);
  return styleCache={plugins:pluginCss,pluginHash:digest(pluginCss),globals:global,globalHash:digest(global)};
 }
 const dynamicContext=async()=>({db,origin,escape:api.escapeHtml,page:async pathname=>(await withTextEdits(await staticResponse(new Request(origin+pathname)),pathname)).text()});
 async function renderDynamicPart(name,options){
  for(const plugin of await activePlugins()){const render=plugin.dynamic?.[name];if(render)try{return await render(options,await dynamicContext());}catch(error){console.error('Builder plugin failed:',plugin.id,name,String(error.message).slice(0,200));return '';}}
  return null;
 }
 async function assemble(request,page,isNew,css){
  const pathname=new URL(request.url).pathname;
  const target=isNew?new Request(new URL('/about/',request.url),{headers:request.headers}):pathname===page.path?request:new Request(new URL(page.path,request.url),{headers:request.headers});
  const shell=await staticResponse(target);if(!shell.ok)return shell;
  const style=await styles();
  const body=api.assembleBuilderPage(await shell.text(),{path:page.path,title:page.title,description:page.description,noindex:!!page.noindex,html:await api.renderDynamic(page.html,renderDynamicPart),isNew,bodyClass:page.body_class,styles:[...(style.plugins?['/builder-assets/plugins.css?v='+style.pluginHash]:[]),...css]},origin);
  const headers=new Headers(shell.headers);headers.delete('Content-Length');headers.set('Cache-Control','no-cache');
  return new Response(body,{status:200,headers});
 }
 async function serve(request){
  const url=new URL(request.url);let match;
  if(url.pathname==='/builder-assets/plugins.css'||url.pathname==='/builder-assets/globals.css'){const s=await styles();return css(url.pathname.endsWith('plugins.css')?s.plugins:s.globals,url.searchParams.has('v'));}
  if(match=url.pathname.match(/^\/builder-assets\/page-([a-f0-9]{16})\.css$/)){const found=await db.prepare('SELECT css FROM builder_css WHERE hash=?').bind(match[1]).first();return found?css(found.css,true):new Response('Not found',{status:404});}
  if(match=url.pathname.match(/^\/builder-media\/([a-f0-9-]{36})(-small)?\.webp$/)){try{return new Response(await fs.readFile(path.join(mediaRoot,match[1]+(match[2]??'')+'.webp')),{headers:{'Content-Type':'image/webp','Cache-Control':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff'}});}catch{return new Response('Not found',{status:404});}}
  if(localized.test(url.pathname)||reserved.test(url.pathname))return null;
  const pathname=normal(url.pathname),page=await row(pathname);
  if(page?.published){
   if(pathname!==url.pathname)return Response.redirect(url.origin+pathname+url.search,308);
   const published=JSON.parse(page.published);
   return assemble(request,{...published,path:pathname,body_class:page.body_class},!!page.is_new,published.cssHash?['/builder-assets/page-'+published.cssHash+'.css']:[]);
  }
  const moved=await db.prepare('SELECT target FROM builder_redirects WHERE source=?').bind(pathname).first();
  return moved?new Response(null,{status:301,headers:{Location:url.origin+moved.target+url.search,'Cache-Control':'public, max-age=3600'}}):null;
 }
 const css=(value,immutable)=>new Response(value,{headers:{'Content-Type':'text/css; charset=utf-8','Cache-Control':immutable?'public, max-age=31536000, immutable':'no-cache','X-Content-Type-Options':'nosniff'}});
 const isBuilt=async pathname=>!localized.test(pathname)&&!!(await db.prepare('SELECT path FROM builder_pages WHERE path=? AND published IS NOT NULL').bind(normal(pathname)).first());
 /** Site-wide colours and type also apply to pages that have not been moved into the builder. */
 async function transform(response,pathname){
  if(response.status!==200||!response.headers.get('Content-Type')?.includes('text/html')||/^\/(?:admin(?!\/builder\/preview)|auth|api|sign)/.test(pathname))return response;
  const style=await styles();if(!style.globals)return response;
  const headers=new Headers(response.headers);headers.delete('Content-Length');
  const link='<link rel="stylesheet" href="/builder-assets/globals.css?v='+style.globalHash+'">';
  return new Response((await response.text()).replace(/(<link rel="stylesheet" href="\/builder-assets\/page-|<\/head>)/,found=>link+found),{status:200,headers});
 }

 // ---- Editor screen -------------------------------------------------------------------------
 const editorPolicy="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; frame-src 'self' blob:; base-uri 'self'; form-action 'self'; frame-ancestors 'self'";
 const types={'.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.html':'text/html; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
 async function admin(request){
  const url=new URL(request.url),base='/admin/builder/';
  if(url.pathname==='/admin/builder')return Response.redirect(url.origin+base+url.search,308);
  if(!url.pathname.startsWith(base))return null;
  const name=url.pathname.slice(base.length),headers={'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'};
  if(name==='preview/'){
   const page=await row(url.searchParams.get('path')||'/');if(!page)return new Response('Not found',{status:404});
   await db.prepare('INSERT OR IGNORE INTO builder_css VALUES(?,?)').bind(digest(page.css),page.css).run();
   const response=await withTextEdits(await assemble(request,page,!!page.is_new,['/builder-assets/page-'+digest(page.css)+'.css']),page.path,{sharedOnly:true});
   response.headers.set('Cache-Control','no-store');response.headers.set('X-Robots-Tag','noindex, nofollow');return response;
  }
  let file;
  if(name==='')file=path.join(here,'ui/index.html');
  else if(['editor.js','core.js','editor.css','canvas.css'].includes(name))file=path.join(here,'ui',name);
  else if(['grapes.min.js','grapes.min.css'].includes(name))file=path.join(process.cwd(),'dist/docker/builder',name);
  else if(name.startsWith('plugins/'))file=pluginFile(plugins,name.slice(8));
  if(!file)return new Response('Not found',{status:404});
  try{let body=await fs.readFile(file);if(name===''){const scripts=(await activePlugins()).filter(p=>p.editor).map(p=>`<script src="plugins/${p.id}/${p.editor}"></script>`).join('');body=body.toString().replace('<!--plugins-->',scripts);}return new Response(body,{headers:{...headers,'Content-Type':types[path.extname(file)]??'application/octet-stream',...(name===''?{'Content-Security-Policy':editorPolicy}:{})}});}catch{return new Response('Not found',{status:404});}
 }

 // ---- Editor API ----------------------------------------------------------------------------
 const summary=p=>({path:p.path,title:p.title,isNew:!!p.is_new,revision:p.revision,updatedAt:p.updated_at,publishedAt:p.published_at,state:!p.published?'draft':changed(p)?'changed':'published'});
 const payload=p=>({title:p.title,description:p.description,noindex:!!p.noindex,project:p.project,html:p.html,css:p.css});
 const changed=p=>{const live=JSON.parse(p.published);return live.html!==p.html||live.cssHash!==(p.css?digest(p.css):'')||live.title!==p.title||live.description!==p.description||!!live.noindex!==!!p.noindex;};
 async function pages(){
  const stored=new Map((await db.prepare('SELECT * FROM builder_pages').all()).results.map(p=>[p.path,summary(p)]));
  const list=Object.entries(api.contentPages).filter(([p])=>editable(p)).map(([p,html])=>stored.get(p)??{path:p,title:titleOf(html),isNew:false,state:'original'});
  for(const p of stored.values())if(p.isNew)list.push(p);else{const item=list.find(x=>x.path===p.path);if(item&&!item.title)item.title=titleOf(api.contentPages[p.path]);}
  return {pages:list,automatic:[...automatic].map(([p,reason])=>({path:p,title:titleOf(api.contentPages[p]),reason}))};
 }
 const titleOf=html=>(html?.match(/<title>([\s\S]*?)<\/title>/)?.[1]??'').replaceAll('&amp;','&').replaceAll('&#39;',"'").replaceAll('&quot;','"');
 const bodyClassOf=html=>html?.match(/<body[^>]*\sclass="([^"]*)/)?.[1]??'';
 async function open(pathname){
  const saved=await row(pathname);
  if(saved)return {...summary(saved),...payload(saved),bodyClass:saved.is_new?saved.body_class:bodyClassOf(api.contentPages[pathname]),project:saved.project?JSON.parse(saved.project):null,versions:(await db.prepare('SELECT id,reason,created_at FROM builder_versions WHERE path=? ORDER BY created_at DESC,rowid DESC LIMIT 40').bind(pathname).all()).results};
  if(!editable(pathname))throw new Problem('这个页面不能在编辑器中打开',404);
  // Start from what visitors see today, including wording already changed in the old text editor.
  const html=await (await withTextEdits(await staticResponse(new Request(origin+pathname)),pathname)).text();
  return {path:pathname,title:titleOf(html),description:(html.match(/<meta name="description" content="([^"]*)/)?.[1]??'').replaceAll('&quot;','"').replaceAll('&amp;','&'),noindex:/<meta name="robots" content="noindex/.test(html),isNew:false,revision:0,state:'original',project:null,bodyClass:bodyClassOf(html),html:api.importBuilderHtml(html),css:'',versions:[]};
 }
 const text=(value,limit,label)=>{if(typeof value!=='string'||value.length>limit)throw new Problem(label+'过长或无效');return value.trim();};
 const at=()=>new Date().toISOString();
 const version=(pathname,content,reason)=>db.prepare('INSERT INTO builder_versions VALUES(?,?,?,?,?)').bind(randomUUID(),pathname,JSON.stringify(content),reason,at());
 async function save(input){
  const pathname=String(input.path),current=await row(pathname);
  if(!current&&!editable(pathname))throw new Problem('页面不存在',404);
  if((current?.revision??0)!==Number(input.revision))throw new Problem('页面已在别处修改，请刷新后重试',409);
  if(typeof input.html!=='string'||input.html.length>3e6||typeof input.css!=='string'||input.css.length>1e6)throw new Problem('页面内容过大');
  const content={title:text(input.title??'',200,'标题'),description:text(input.description??'',500,'描述'),noindex:!!input.noindex,project:input.project?JSON.stringify(input.project):null,html:api.sanitizeBuilderHtml(input.html),css:api.sanitizeBuilderCss(input.css)};
  const statement=current
   ?db.prepare('UPDATE builder_pages SET title=?,description=?,noindex=?,project=?,html=?,css=?,revision=revision+1,updated_at=? WHERE path=? AND revision=?').bind(content.title,content.description,Number(content.noindex),content.project,content.html,content.css,at(),pathname,current.revision)
   :db.prepare('INSERT INTO builder_pages(path,is_new,title,description,noindex,project,html,css,updated_at) VALUES(?,0,?,?,?,?,?,?,?)').bind(pathname,content.title,content.description,Number(content.noindex),content.project,content.html,content.css,at());
  const result=await statement.run();if(!result.meta.changes)throw new Problem('页面已在别处修改，请刷新后重试',409);
  if(input.reason!=='auto')await version(pathname,content,'保存').run();
  return {revision:(current?.revision??0)+1};
 }
 async function linkWorks(href){
  const target=new URL(href,origin);if(target.origin!==origin)return true;
  const pathname=target.pathname;
  if(/\.[a-z0-9]{2,5}$/i.test(pathname)){if(pathname.startsWith('/builder-media/')||pathname.startsWith('/media/'))return true;const file=path.resolve(publicRoot,'.'+decodeURIComponent(pathname));return file.startsWith(publicRoot+path.sep)&&fs.stat(file).then(s=>s.isFile(),()=>false);}
  if(await isBuilt(pathname)||await db.prepare('SELECT source FROM builder_redirects WHERE source=?').bind(normal(pathname)).first())return true;
  return (await staticResponse(new Request(target))).status<400;
 }
 async function check(page){
  const report=api.inspectBuilderHtml(page.html),errors=[],warnings=[];
  if(report.h1!==1)errors.push(report.h1?`页面有 ${report.h1} 个一级标题（H1），只能保留 1 个`:'页面缺少一级标题（H1）');
  if(page.html.split('data-zb-dynamic="quote-form"').length>2)errors.push('一个页面只能放一个询盘表单');
  if(!page.title)errors.push('请填写页面标题');
  if(/【待确认[^】]*】|\[待确认\]/.test(report.text))errors.push('页面仍有【待确认】内容，请补充真实信息或删除');
  const links=[...new Set(report.links)].filter(h=>/^\/(?!\/)/.test(h)&&normal(h.split(/[?#]/)[0])!==page.path);
  const dead=(await Promise.all(links.map(async href=>await linkWorks(href).catch(()=>false)?null:href))).filter(Boolean);
  if(dead.length)errors.push('站内链接无法打开：'+dead.slice(0,8).join('、'));
  for(const href of new Set(report.links.filter(h=>/^#./.test(h))))if(!report.ids.includes(decodeURIComponent(href.slice(1))))warnings.push('锚点没有对应位置：'+href);
  if(page.title.length>65)warnings.push(`标题 ${page.title.length} 个字符，搜索结果中可能被截断`);
  if(!page.description)warnings.push('没有填写描述');else if(page.description.length>165)warnings.push(`描述 ${page.description.length} 个字符，搜索结果中可能被截断`);
  if(report.missingAlt.length)warnings.push(`${report.missingAlt.length} 张图片没有替代文字`);
  return {errors,warnings};
 }
 async function publish(pathname,revision){
  const page=await row(pathname);if(!page)throw new Problem('请先保存',404);
  if(page.revision!==Number(revision))throw new Problem('页面已在别处修改，请刷新后重试',409);
  const report=await check(page);if(report.errors.length)throw new Problem('发布前需要处理以下问题',422,report);
  const cssHash=page.css?digest(page.css):'',live=JSON.stringify({title:page.title,description:page.description,noindex:!!page.noindex,html:page.html,cssHash});
  const results=await db.batch([db.prepare('INSERT OR IGNORE INTO builder_css VALUES(?,?)').bind(cssHash,page.css),db.prepare('UPDATE builder_pages SET published=?,published_at=? WHERE path=? AND revision=?').bind(live,at(),pathname,page.revision),db.prepare('DELETE FROM builder_redirects WHERE source=?').bind(pathname),version(pathname,payload(page),'发布')]);
  if(!results[1].meta.changes)throw new Problem('页面已在别处修改，请刷新后重试',409);
  return {ok:true,warnings:report.warnings};
 }
 const freePath=async value=>{const pathname=normal('/'+String(value).trim().toLowerCase().replace(/^\/+/,''));if(!pathPattern.test(pathname)||localized.test(pathname)||reserved.test(pathname)||article.test(pathname))throw new Problem('网址只能用小写英文、数字和连字符，例如 cnc-machining/shafts');if(existing(pathname)||await row(pathname))throw new Problem('这个网址已被使用');return pathname;};
 async function create(input){
  const pathname=await freePath(input.path),title=text(input.title??'',200,'标题');if(!title)throw new Problem('请填写页面标题');
  let source={html:'<main id="main"></main>',css:'',project:null,description:''};
  if(input.from?.startsWith('page:'))source=await open(input.from.slice(5));
  else if(input.from?.startsWith('template:')){const template=(await pageTemplates()).find(t=>t.id===input.from.slice(9));if(!template)throw new Problem('模板不存在');source={...template,project:null};}
  await db.prepare('INSERT INTO builder_pages(path,is_new,title,description,body_class,project,html,css,updated_at) VALUES(?,1,?,?,?,?,?,?,?)').bind(pathname,title,source.description??'',source.bodyClass??'',source.project?JSON.stringify(source.project):null,api.sanitizeBuilderHtml(source.html),api.sanitizeBuilderCss(source.css??''),at()).run();
  return {path:pathname};
 }
 async function pageTemplates(){const list=[];for(const plugin of await activePlugins())for(const t of plugin.templates)list.push({id:plugin.id+'/'+t.id,name:t.name,description:t.description??'',html:await fs.readFile(path.join(plugin.directory,t.html),'utf8'),css:t.css?await fs.readFile(path.join(plugin.directory,t.css),'utf8'):''});return list;}
 async function move(input){
  const page=await row(String(input.path));if(!page?.is_new)throw new Problem('原有页面的网址不能修改，以免丢失已有链接');
  const target=await freePath(input.newPath);
  await db.batch([
   db.prepare('UPDATE builder_pages SET path=?,updated_at=? WHERE path=?').bind(target,at(),page.path),
   db.prepare('UPDATE builder_versions SET path=? WHERE path=?').bind(target,page.path),
   db.prepare('DELETE FROM builder_redirects WHERE source=?').bind(target),
   // Repoint older redirects as well, so visitors never pass through a chain.
   db.prepare('UPDATE builder_redirects SET target=? WHERE target=?').bind(target,page.path),
   ...(page.published?[db.prepare('INSERT OR REPLACE INTO builder_redirects VALUES(?,?,?)').bind(page.path,target,at())]:[]),
  ]);
  return {path:target};
 }
 async function upload(request){
  const file=(await request.formData()).get('file');
  if(!file||typeof file.arrayBuffer!=='function'||file.size>20*1024*1024)throw new Problem('请上传不超过 20MB 的图片');
  let image;try{image=sharp(Buffer.from(await file.arrayBuffer()),{limitInputPixels:40000000,animated:false});const {format}=await image.metadata();if(!['jpeg','png','webp','avif','heif','tiff','gif'].includes(format))throw Error();}catch{throw new Problem('无法识别图片，请使用 JPG、PNG、WebP 或 AVIF');}
  const large=await image.rotate().resize({width:2000,height:2000,fit:'inside',withoutEnlargement:true}).webp({quality:84}).toBuffer({resolveWithObject:true}),small=await sharp(large.data).resize({width:640,withoutEnlargement:true}).webp({quality:82}).toBuffer(),id=randomUUID();
  await fs.writeFile(path.join(mediaRoot,id+'.webp'),large.data,{flag:'wx'});await fs.writeFile(path.join(mediaRoot,id+'-small.webp'),small,{flag:'wx'});
  await db.prepare('INSERT INTO builder_media VALUES(?,?,?,?,?)').bind(id,String(file.name||'image').slice(0,120),large.info.width,large.info.height,at()).run();
  return {src:'/builder-media/'+id+'.webp',small:'/builder-media/'+id+'-small.webp',width:large.info.width,height:large.info.height};
 }
 let library;
 async function media(){
  library??=(async()=>{const list=[];for(const folder of ['images','photos','brand'])for(const name of (await fs.readdir(path.join(publicRoot,folder)).catch(()=>[])).sort()){if(!/\.(webp|jpe?g|png)$/i.test(name)||/-small\./.test(name))continue;const file=path.join(publicRoot,folder,name),meta=await sharp(file).metadata(),small=name.replace(/(\.\w+)$/,'-small$1');list.push({src:`/${folder}/${name}`,small:await fs.stat(path.join(publicRoot,folder,small)).then(()=>`/${folder}/${small}`,()=>''),name,width:meta.width,height:meta.height});}return list;})();
  const uploads=(await db.prepare('SELECT * FROM builder_media ORDER BY created_at DESC').all()).results.map(m=>({src:'/builder-media/'+m.id+'.webp',small:'/builder-media/'+m.id+'-small.webp',name:m.name,width:m.width,height:m.height,uploaded:true}));
  return [...uploads,...await library];
 }
 async function state(){
  const {value:enabled,revision}=await setting('plugins',{}),globals=await setting('globals',{}),style=await styles();
  return {...await pages(),pageTemplates:(await pageTemplates()).map(({id,name,description})=>({id,name,description})),templates:(await db.prepare('SELECT * FROM builder_templates ORDER BY created_at DESC').all()).results,globals:globals.value,globalsRevision:globals.revision,globalOptions,plugins:plugins.map(p=>({id:p.id,name:p.name,version:p.version,description:p.description,error:p.error??'',source:p.trusted?'内置':'data/builder-plugins',enabled:!p.error&&(enabled[p.id]??p.default)})),pluginsRevision:revision,canvasStyles:['/site.css','/responsive.css',...(style.plugins?['/builder-assets/plugins.css?v='+style.pluginHash]:[]),...(style.globals?['/builder-assets/globals.css?v='+style.globalHash]:[])]};
 }
 async function handle(request,action){
  const url=new URL(request.url);
  try{
   if(request.method==='GET'){
    if(action==='builder-state')return json(await state());
    if(action==='builder-page')return json(await open(url.searchParams.get('path')||'/'));
    if(action==='builder-media')return json({items:await media()});
    if(action==='builder-dynamic')return json({html:await renderDynamicPart(url.searchParams.get('name')||'',Object.fromEntries(url.searchParams))??''});
    return json({error:'未知操作'},404);
   }
   if(request.method!=='POST'||request.headers.get('origin')!==url.origin)return json({error:'请从本站后台操作'},403);
   if(action==='builder-upload')return json(await upload(request));
   const input=await request.json();
   if(action==='builder-save')return json(await save(input));
   if(action==='builder-check'){const page=await row(String(input.path));if(!page)throw new Problem('请先保存',404);return json(await check(page));}
   if(action==='builder-publish')return json(await publish(String(input.path),input.revision));
   if(action==='builder-create')return json(await create(input));
   if(action==='builder-move')return json(await move(input));
   if(action==='builder-restore'){
    const found=await db.prepare('SELECT payload FROM builder_versions WHERE id=? AND path=?').bind(String(input.version),String(input.path)).first();if(!found)throw new Problem('历史版本不存在',404);
    const content=JSON.parse(found.payload);return json(await save({...content,project:content.project?JSON.parse(content.project):null,path:input.path,revision:input.revision}));
   }
   if(action==='builder-unpublish'){const result=await db.prepare('UPDATE builder_pages SET published=NULL,published_at=NULL WHERE path=?').bind(String(input.path)).run();if(!result.meta.changes)throw new Problem('页面不存在',404);return json({ok:true});}
   if(action==='builder-discard'){
    const page=await row(String(input.path));if(!page)throw new Problem('页面不存在',404);if(page.published)throw new Problem('请先撤回已发布的页面');
    // Versions stay in the database, so an accidental removal can still be recovered.
    await db.batch([version(page.path,payload(page),'删除前'),db.prepare('DELETE FROM builder_pages WHERE path=?').bind(page.path)]);return json({ok:true});
   }
   if(action==='builder-template-save'){const name=text(input.name??'',80,'名称');if(!name)throw new Problem('请填写模板名称');const inner=api.sanitizeBuilderHtml(String(input.html)).replace(/^<main[^>]*>|<\/main>$/g,'');if(!inner)throw new Problem('没有可保存的内容');await db.prepare('INSERT INTO builder_templates VALUES(?,?,?,?,?)').bind(randomUUID(),name,inner,api.sanitizeBuilderCss(String(input.css??'')),at()).run();return json({ok:true});}
   if(action==='builder-template-delete'){await db.prepare('DELETE FROM builder_templates WHERE id=?').bind(String(input.id)).run();return json({ok:true});}
   if(action==='builder-globals'){await writeSetting('globals',validateGlobals(input.values??{}),Number(input.revision));styleCache=null;return json({ok:true});}
   if(action==='builder-plugin'){const plugin=plugins.find(p=>p.id===input.id);if(!plugin||plugin.error)throw new Problem('插件不可用');const {value}=await setting('plugins',{});await writeSetting('plugins',{...value,[plugin.id]:!!input.enabled},Number(input.revision));styleCache=null;return json({ok:true});}
   return json({error:'未知操作'},404);
  }catch(error){if(error instanceof Problem)return json({error:error.message,...error.extra},error.status);const message=/[\u4e00-\u9fff]/.test(error.message)?error.message:'操作失败，请重试';if(message!==error.message)console.error('Builder request failed:',action,String(error.message).slice(0,300));return json({error:message},400);}
 }
 // First start: leave an unpublished CNC draft to work on. It is never recreated after being removed.
 if(!(await setting('seeded',null)).value){
  if((await pageTemplates()).some(t=>t.id==='cnc/cnc-home')&&!await row('/cnc-machining/'))await create({path:'cnc-machining',title:'CNC Machined Parts to Drawing | ZUFEK',from:'template:cnc/cnc-home'});
  await writeSetting('seeded',true,0);
 }
 return {serve,admin,handle,transform,isBuilt};
}
