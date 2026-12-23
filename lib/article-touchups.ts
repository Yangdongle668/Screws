import {env} from 'cloudflare:workers';
import {validate,renderArticle,type Article} from './editorial-api';
import packages from './article-touchups.json';

// Small edits to articles that exist only in the database: search title, heading, description and related links.
// `from` is the text that was reviewed on the live site. A field someone has changed since then is left alone.
type Field='title'|'metaTitle'|'description';
type Touchup={id:string;slug:string;fields:Partial<Record<Field,{from:string;to:string}>>;links?:{path:string;label:string}[]};
type Publication={slug:string;html:string;metadata:string;state:string;published_at:string};
type Translation={locale:string;payload:string;state:string;html:string;published_at:string};
const plain=(text='')=>text.replace(/\s+/g,' ').replace(/\s*\|\s*ZUFEK$/i,'').trim();
export async function applyArticleTouchups(touchups:Touchup[]=packages as Touchup[]){
 const db=env.DB!,results:{id:string;status:string;detail?:string}[]=[];
 await db.prepare('CREATE TABLE IF NOT EXISTS editorial_corrections(id TEXT PRIMARY KEY,slug TEXT NOT NULL,status TEXT NOT NULL,detail TEXT NOT NULL,updated_at TEXT NOT NULL)').run();
 await db.prepare('CREATE TABLE IF NOT EXISTS article_release_history(id TEXT PRIMARY KEY,slug TEXT NOT NULL,snapshot TEXT NOT NULL,created_at TEXT NOT NULL,created_by TEXT)').run();
 for(const item of touchups){
  try{
   const logged=await db.prepare('SELECT status FROM editorial_corrections WHERE id=?').bind(item.id).first<{status:string}>();if(logged?.status==='applied'){results.push({id:item.id,status:'already_applied'});continue;}
   const pub=await db.prepare("SELECT * FROM article_publications WHERE slug=? AND state='published'").bind(item.slug).first<Publication>();if(!pub){results.push({id:item.id,status:'not_present'});continue;}
   const now=new Date().toISOString(),log=(status:string,detail:string)=>db.prepare('INSERT INTO editorial_corrections VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET status=excluded.status,detail=excluded.detail,updated_at=excluded.updated_at').bind(item.id,item.slug,status,detail,now);
   const draft=await db.prepare('SELECT payload,revision,published_revision FROM article_drafts WHERE slug=?').bind(item.slug).first<{payload:string;revision:number;published_revision:number}>();
   const before=validate(JSON.parse(pub.metadata));
   if(!draft||draft.revision!==draft.published_revision||JSON.stringify(validate(JSON.parse(draft.payload)))!==JSON.stringify(before)){const detail='存在未发布的人工修改，标题和描述的小修订未应用。发布或放弃草稿后，下次更新会重试。';await log('needs_review',detail).run();results.push({id:item.id,status:'needs_review',detail});continue;}
   const next:Article={...before,...(before.social?{social:{...before.social}}:{})},changed:string[]=[],kept:string[]=[];
   for(const [field,{from,to}]of Object.entries(item.fields) as [Field,{from:string;to:string}][]){
    const now=plain(before[field]);if(now===plain(to))continue;if(now!==plain(from)){kept.push(field);continue;}
    next[field]=to;changed.push(field);const shared=field==='metaTitle'?'title':field==='description'?'description':null;
    if(shared&&next.social&&plain(next.social[shared])===plain(from))next.social[shared]=to;
   }
   const links=[...(before.relatedLinks||[])];
   for(const link of item.links||[]){if(links.length>=12||links.some(l=>l.path===link.path))continue;const target=await db.prepare("SELECT 1 FROM article_publications WHERE slug=? AND state='published'").bind(link.path.split('/')[2]).first();if(target){links.push(link);changed.push('link '+link.path);}}
   next.relatedLinks=links;
   if(!changed.length){await log('applied',JSON.stringify({changed,kept})).run();results.push({id:item.id,status:'applied',detail:'unchanged'});continue;}
   const article=validate(next),payload=JSON.stringify(article),revision=draft.revision+1,releaseId=crypto.randomUUID();
   const translations=(await db.prepare('SELECT * FROM article_translations WHERE slug=?').bind(item.slug).all<Translation>()).results;
   const snapshot={article:JSON.parse(pub.metadata),html:pub.html,state:pub.state,publishedAt:pub.published_at,translations:translations.map(t=>({locale:t.locale,article:JSON.parse(t.payload),html:t.html,state:t.state,publishedAt:t.published_at}))};
   const first=pub.html.match(/"datePublished":"([^"]+)"/)?.[1];
   // The body is unchanged, so the visible "Updated" date stays as it was. The guards abort the whole batch on a concurrent edit.
   await db.batch([
    db.prepare("INSERT INTO article_versions(id,slug,payload,created_at,created_by) SELECT 'guard/'||?,NULL,'{}',?,'touchup-conflict' WHERE NOT EXISTS(SELECT 1 FROM article_drafts WHERE slug=? AND revision=? AND payload=?)").bind(item.slug,now,item.slug,draft.revision,draft.payload),
    db.prepare("INSERT INTO article_versions(id,slug,payload,created_at,created_by) SELECT 'guard/'||?,NULL,'{}',?,'touchup-conflict' WHERE NOT EXISTS(SELECT 1 FROM article_publications WHERE slug=? AND html=? AND state='published')").bind(item.slug,now,item.slug,pub.html),
    db.prepare('INSERT INTO article_release_history VALUES(?,?,?,?,?)').bind(releaseId,item.slug,JSON.stringify(snapshot),now,'article-touchup'),
    db.prepare('UPDATE article_drafts SET payload=?,revision=?,published_revision=?,updated_at=?,updated_by=? WHERE slug=?').bind(payload,revision,revision,now,'article-touchup',item.slug),
    db.prepare('UPDATE article_publications SET html=?,metadata=? WHERE slug=?').bind(renderArticle(article,pub.published_at,false,'en',['en'],first),payload,item.slug),
    db.prepare('INSERT INTO article_versions VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),item.slug,payload,now,'article-touchup'),
    log('applied',JSON.stringify({releaseId,revision,changed,kept}))
   ]);
   results.push({id:item.id,status:'applied',detail:changed.join(', ')+(kept.length?'; kept '+kept.join(', '):'')});
  }catch(error){results.push({id:item.id,status:'failed',detail:String((error as Error).message).slice(0,300)});}
 }
 return results;
}
