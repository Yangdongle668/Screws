import assert from 'node:assert/strict';import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';
import {openDatabase} from './storage.mjs';import * as api from '../dist/docker/api.mjs';
const directory=await fs.mkdtemp(path.join(os.tmpdir(),'zufek-touchup-qa-')),db=openDatabase(path.join(directory,'test.sqlite'),'drizzle'),items=JSON.parse(await fs.readFile('lib/article-touchups.json','utf8')),base=JSON.parse(await fs.readFile('lib/editorial-corrections.json','utf8'))[0].article;
Object.assign(api.env,{DB:db,ADMIN_EMAILS:'qa@example.invalid'});
const action=async(name,body)=>{const r=await api.adminAPI(new Request('https://qa.example.invalid/api/admin/'+name,{method:body?'POST':'GET',headers:{Origin:'https://qa.example.invalid','Content-Type':'application/json','oai-authenticated-user-id':'qa','oai-authenticated-user-email':'qa@example.invalid'},...(body?{body:JSON.stringify(body)}:{})}),name.split('?')[0]),j=await r.json();assert.equal(r.status,200,JSON.stringify(j));return j;};
const read=slug=>action('articles?slug='+slug),row=slug=>db.prepare('SELECT * FROM article_publications WHERE slug=?').bind(slug).first();
const from=(x,f,d)=>x.fields[f]?.from??d;
const seed=async x=>{const a={...base,slug:x.slug,path:'/blog/'+x.slug+'/',title:from(x,'title','Heading '+x.slug),metaTitle:from(x,'metaTitle','Search title '+x.slug.slice(0,20)),description:from(x,'description','A description that is not part of this edit.'),relatedLinks:[{path:'/guides/rfq-checklist/',label:'RFQ checklist'}],social:{title:from(x,'metaTitle','Own share title'),description:from(x,'description','Own share text')}};const revision=(await read(x.slug).catch(()=>({revision:0}))).revision||0;await action('article-save',{article:a,revision});await action('article-publish',{slug:x.slug,revision:revision+1});};
try{
 assert((await api.applyArticleTouchups()).every(r=>r.status==='not_present'));
 for(const x of items)await seed(x);const before=Object.fromEntries(await Promise.all(items.map(async x=>[x.slug,await row(x.slug)])));
 // Someone changes one description and leaves another article with an unpublished draft.
 const [edited,,,,drafted]=items;let current=await read(edited.slug);await action('article-save',{article:{...current.article,description:'Written by hand and kept.'},revision:current.revision});current=await read(edited.slug);await action('article-publish',{slug:edited.slug,revision:current.revision});
 current=await read(drafted.slug);await action('article-save',{article:{...current.article,intro:'Draft in progress.'},revision:current.revision});
 const results=await api.applyArticleTouchups();assert.deepEqual(results.map(r=>r.status),['applied','applied','applied','applied','needs_review'],JSON.stringify(results));
 assert.equal((await row(drafted.slug)).html,before[drafted.slug].html);assert.equal((await read(drafted.slug)).article.intro,'Draft in progress.');
 for(const x of items.slice(0,4)){const now=await row(x.slug),a=JSON.parse(now.metadata),old=JSON.parse(before[x.slug].metadata);
  assert.deepEqual(a.sections,old.sections);assert.equal(a.intro,old.intro);assert.equal(now.html.match(/· Updated [\d-]+/)[0],before[x.slug].html.match(/· Updated [\d-]+/)[0]);
  assert.equal(now.html.match(/"datePublished":"([^"]+)"/)?.[1],before[x.slug].html.match(/"datePublished":"([^"]+)"/)?.[1]);
  for(const [f,{to}]of Object.entries(x.fields))assert.equal(a[f],x===edited&&f==='description'?'Written by hand and kept.':to,x.slug+' '+f);
  if(x.fields.metaTitle)assert(now.html.includes('<title>'+x.fields.metaTitle.to+' | ZUFEK</title>'));
  for(const l of x.links)assert(now.html.includes('<a href="'+l.path+'">'+l.label+'</a>'));assert(a.relatedLinks.some(l=>l.path==='/guides/rfq-checklist/'));}
 assert((await api.applyArticleTouchups()).slice(0,4).every(r=>r.status==='already_applied'));
 // Publishing the draft lets the next start finish the remaining article; every change can be rolled back.
 current=await read(drafted.slug);await action('article-publish',{slug:drafted.slug,revision:current.revision});assert.equal((await api.applyArticleTouchups()).at(-1).status,'applied');
 const x=items[2],release=await db.prepare('SELECT id FROM article_release_history WHERE slug=? AND created_by=?').bind(x.slug,'article-touchup').first();await action('article-rollback-release',{slug:x.slug,revision:(await read(x.slug)).revision,releaseId:release.id});assert.equal((await row(x.slug)).html,before[x.slug].html);
 assert.equal((await api.applyArticleTouchups())[2].status,'already_applied','A rollback is respected');
 console.log(JSON.stringify({articles:items.length,bodyUnchanged:true,manualTextKept:true,draftProtected:true,datesKept:true,rollback:true,idempotent:true}));
}finally{db.close?.();await fs.rm(directory,{recursive:true,force:true});}
