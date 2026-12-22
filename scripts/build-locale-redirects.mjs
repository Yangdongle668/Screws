// Builds docs/redirects/locale-redirects.csv: every known localized URL -> its English URL (one hop, 301).
// Usage: node scripts/build-locale-redirects.mjs [extra-urls.txt]
// extra-urls.txt: optional, one URL or path per line (live sitemap / Search Console export) to cover articles stored only in production.
import fs from 'node:fs';
const read=file=>JSON.parse(fs.readFileSync(new URL('../'+file,import.meta.url),'utf8'));
const routes=read('lib/i18n/routes.json'),{origin}=read('lib/site-config.json'),indexable=new Set(read('lib/i18n/indexable.json'));
const english=new Set(Object.values(routes).map(row=>row.en).filter(Boolean));
const locales=['de','es','it','zh','fr'],rows=new Map();
const type=path=>path==='/'?'home':path.split('/')[1];
const add=(source,target,kind,status,note='')=>{if(!rows.has(source))rows.set(source,{source,target,kind,status,note});};
for(const [base,row] of Object.entries(routes)){
 if(base==='/404/'||base==='/admin/')continue;
 for(const locale of locales){if(!row[locale])continue;
  if(!english.has(base))throw Error('No English page for '+row[locale]);
  add(row[locale],base,type(base),'verified',indexable.has(row[locale])?'':'noindex page');}
}
for(const locale of locales){
 for(const file of ['llms.txt','llms-full.txt'])add('/'+locale+'/'+file,'/'+file,'llms','verified','crawler resource');
 add('/'+locale+'/resources/visual-library/','/products/','legacy','verified','already redirected; collapse to one hop');
}
let unknown=0;const extra=process.argv[2];
if(extra)for(const line of fs.readFileSync(extra,'utf8').split(/\s+/).filter(Boolean)){const path=new URL(line,origin).pathname;if(!/^\/(de|es|it|zh|fr)\//.test(path))english.add(path);}
if(extra)for(const line of fs.readFileSync(extra,'utf8').split(/\s+/).filter(Boolean)){
 const source=new URL(line,origin).pathname,match=source.match(/^\/(de|es|it|zh|fr)(\/.*)$/);
 if(!match||rows.has(source))continue;
 unknown++;add(source,match[2],type(match[2]),english.has(match[2])?'verified':'unverified',english.has(match[2])?'article stored in production database':'English target not found: map manually');
}
const csv='source,target,http_status,page_type,verification,note\n'+[...rows.values()].map(r=>[origin+r.source,origin+r.target,301,r.kind,r.status,r.note].join(',')).join('\n')+'\n';
fs.writeFileSync(new URL('../docs/redirects/locale-redirects.csv',import.meta.url),csv);
const kept='url,page_type,action\n'+[...english].filter(p=>p!=='/404/').map(p=>[origin+p,type(p),'keep unchanged'].join(',')).join('\n')+'\n';
fs.writeFileSync(new URL('../docs/redirects/english-urls-kept.csv',import.meta.url),kept);
const count={};for(const r of rows.values())count[r.kind]=(count[r.kind]||0)+1;
console.log({redirects:rows.size,productionOnly:unknown,englishKept:kept.trim().split('\n').length-1,byType:count});
