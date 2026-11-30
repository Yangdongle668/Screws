import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {execSync} from 'node:child_process';
import {sitemapXml,robotsText,textOf,sections,readableText} from '../lib/seo/templates.mjs';
// Sitemap lastmod for non-article pages: a page keeps its recorded date until the readable text of <main>
// changes, so regenerating the site does not move every date. New or changed pages get the current date.
const LASTMOD_FILE='lib/seo/lastmod.json';
const seedDate=()=>{try{return execSync('git log -1 --format=%cI',{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()||new Date().toISOString();}catch{return new Date().toISOString();}};
export function writeSeoResources(pages,origin){
 let stored={};try{stored=JSON.parse(fs.readFileSync(LASTMOD_FILE,'utf8'));}catch{}
 const firstRun=!Object.keys(stored).length,now=firstRun?seedDate():new Date().toISOString(),nextStored={};
 const records=Object.entries(pages).filter(([,html])=>html.includes('content="index,follow"')).map(([path,html])=>{
  const main=html.match(/<main[^>]*>([\s\S]*?)<\/main>/)?.[1]??'';
  let lastmod=null;for(const s of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)){try{const schema=JSON.parse(s[1]);if(['BlogPosting','TechArticle'].includes(schema['@type']))lastmod=schema.dateModified??schema.datePublished??null;}catch{}}
  const hash=createHash('sha1').update(readableText(main)).digest('hex').slice(0,16);
  const previous=stored[path];nextStored[path]={hash,lastmod:previous?.hash===hash?previous.lastmod:now};
  lastmod??=nextStored[path].lastmod;
  return {path,title:textOf(html.match(/<title>([\s\S]*?)<\/title>/)?.[1]??path).replace(/ \| ZUFEK$/,''),description:textOf(html.match(/name="description" content="([^"]*)"/)?.[1]??''),lastmod,images:[...new Set([...main.matchAll(/<img[^>]+src="([^"?]+)(?:\?[^\"]*)?"/g)].map(m=>m[1]).filter(s=>s.startsWith('/images/')))]};
 });
 fs.mkdirSync('lib/seo',{recursive:true});fs.writeFileSync('lib/seo/pages.json',JSON.stringify(records));
 fs.writeFileSync(LASTMOD_FILE,JSON.stringify(nextStored,null,1)+'\n');
 fs.writeFileSync('lib/seo/texts.json',JSON.stringify(Object.fromEntries(Object.entries(pages).filter(([,html])=>html.includes('content="index,follow"')).map(([path,html])=>[path,readableText(html.match(/<main[^>]*>([\s\S]*?)<\/main>/)?.[1]??'')]))));
 for(const root of ['static-site']){for(const s of sections)fs.writeFileSync(root+'/'+s.id+'-sitemap.xml',sitemapXml(records,origin,s.id));fs.writeFileSync(root+'/sitemap.xml',sitemapXml(records,origin));fs.writeFileSync(root+'/sitemap_index.xml',sitemapXml(records,origin));fs.writeFileSync(root+'/robots.txt',robotsText('',origin));}
}
