// Search health and near-duplicate checks over the pages as built, with saved title and description changes.
const decode=s=>String(s||'').replace(/&#39;|&#x27;/g,"'").replaceAll('&quot;','"').replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&nbsp;',' ').replaceAll('&amp;','&');
const strip=html=>decode(html.replace(/<(script|style|svg)[\s\S]*?<\/\1>/g,' ').replace(/<[^>]+>/g,' ')).replace(/\s+/g,' ').trim();
const mainOf=html=>html.match(/<main\b[\s\S]*<\/main>/)?.[0]??html;
const listed=([path,html])=>!['/admin/','/404/'].includes(path)&&!/<meta name="robots" content="[^"]*noindex/.test(html);
export function auditPages(pages,overrides){
 const entries=Object.entries(pages).filter(listed),inbound=new Map();
 const items=entries.map(([path,html])=>{
  const main=mainOf(html),custom=overrides.get(path)||{},links=new Set([...main.matchAll(/href="(\/[^"#?]*)/g)].map(m=>m[1]));links.delete(path);for(const l of links)inbound.set(l,(inbound.get(l)||0)+1);
  return {path,title:custom.title||decode(html.match(/<title>([\s\S]*?)<\/title>/)?.[1]),description:custom.description||decode(html.match(/<meta name="description" content="([^"]*)/)?.[1]),h1:(main.match(/<h1\b/g)||[]).length,words:strip(main).split(' ').length,noAlt:[...main.matchAll(/<img\b[^>]*>/g)].filter(m=>!/\salt=/.test(m[0])).length,changed:!!overrides.get(path)};});
 const seen=key=>{const m=new Map();for(const p of items)m.set(p[key],(m.get(p[key])||0)+1);return m;},titles=seen('title'),texts=seen('description');
 for(const p of items){
  p.inbound=inbound.get(p.path)||0;p.problems=[];const add=(text,weight)=>p.problems.push({text,weight});
  if(!p.title)add('没有标题',30);else if(p.title.length>65)add('标题 '+p.title.length+' 个字符，搜索结果里会被截断',8);else if(p.title.length<20)add('标题太短',8);
  if(!p.description)add('没有描述',25);else if(p.description.length>165)add('描述 '+p.description.length+' 个字符，会被截断',6);else if(p.description.length<70)add('描述太短',6);
  if(titles.get(p.title)>1)add('标题和别的页面重复',20);if(p.description&&texts.get(p.description)>1)add('描述和别的页面重复',12);
  if(p.h1!==1)add(p.h1?'有 '+p.h1+' 个大标题':'没有大标题',15);if(p.words<180&&p.path!=='/')add('正文只有 '+p.words+' 个词',10);if(p.noAlt)add(p.noAlt+' 张图片没有说明',8);if(!p.inbound&&p.path!=='/')add('正文里没有别的页面链接到它',10);
  p.score=Math.max(0,100-p.problems.reduce((n,x)=>n+x.weight,0));
 }
 return {pages:items.sort((a,b)=>a.score-b.score||a.path.localeCompare(b.path))};
}
export async function similarPages(pages){
 const list=Object.entries(pages).filter(listed).map(([path,html])=>{const words=strip(mainOf(html).replace(/<(nav|form|footer|a)\b[\s\S]*?<\/\1>/g,' ')).toLowerCase().match(/[a-z0-9]+/g)||[],set=new Set();for(let i=0;i+5<=words.length;i++)set.add(words.slice(i,i+5).join(' '));return {path,set};}).filter(p=>p.set.size>60),pairs=[];
 for(let i=0;i<list.length;i++){for(let j=i+1;j<list.length;j++){const [a,b]=list[i].set.size<list[j].set.size?[list[i],list[j]]:[list[j],list[i]];let same=0;const shared=[];for(const s of a.set)if(b.set.has(s)){same++;if(shared.length<4&&(!shared.length||same%7===0))shared.push(s);}const share=same/a.set.size;if(share>=.12)pairs.push({a:list[i].path,b:list[j].path,share:Math.round(share*100),shared});}
  await new Promise(r=>setImmediate(r));}
 return pairs.sort((x,y)=>y.share-x.share).slice(0,60);
}
