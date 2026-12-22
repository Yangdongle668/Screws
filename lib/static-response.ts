import {articlePath,isArticlePath,publishedArticle} from './article-path.mjs';
import {pageOverride} from './seo/page-settings';
import {env} from 'cloudflare:workers';
import {articleCard,type Article} from './editorial-api';
import pages from './runtime-pages.json';
import {splitLocale,localePath,locales,localizedArticleHtml,updateLanguageLinks,baselineExists} from './i18n/runtime';
import {sourceArticle} from './translation-api';
import {crawlResponse} from './seo/response';
import {requestCrawlHints} from './seo/request-hints.mjs';
// Articles published before the author update store a JSON-LD author of type Organization ("#editorial", described as a
// pen name). Theo Wan is the real Engineering Lead, so serve the same Person node that new articles use.
// Parse the JSON-LD instead of pattern-matching it: stored HTML may use any key order or whitespace.
const legacyAuthorId='/authors/theo-wan/#editorial';
const replaceLegacyAuthor=(value:unknown):unknown=>{
 if(Array.isArray(value))return value.map(replaceLegacyAuthor);
 if(!value||typeof value!=='object')return value;
 const node=value as Record<string,unknown>;
 if(typeof node['@id']==='string'&&node['@id'].endsWith(legacyAuthorId)){const id=node['@id'];return {'@type':'Person','@id':id.slice(0,-'#editorial'.length)+'#person',name:'Theo Wan',jobTitle:'Engineering Lead',url:typeof node.url==='string'?node.url:id.slice(0,-'#editorial'.length)};}
 return Object.fromEntries(Object.entries(node).map(([k,v])=>[k,replaceLegacyAuthor(v)]));
};
export const normalizeLegacyAuthor=(html:string)=>!(html.includes('theo-wan')&&html.includes('#editorial'))?html:html.replace(/(<script[^>]*type="application\/ld\+json"[^>]*>)([\s\S]*?)(<\/script>)/g,(whole,open,json,close)=>{
 if(!json.includes('#editorial'))return whole;
 try{return open+JSON.stringify(replaceLegacyAuthor(JSON.parse(json))).replaceAll('<','\\u003c')+close;}catch{return whole;}
});
/** Old language addresses go to the same English page in one hop; pages without an English version are 404, never the home page. */
async function retiredLanguage(request:Request,pathname:string){
 const {locale,path:rest}=splitLocale(pathname);if(locale==='en'||(locales as string[]).includes(locale))return null;
 const u=new URL(request.url),target=rest==='/'?rest:rest.replace(/\/+$/,'')+'/';
 if(target==='/resources/visual-library/')return languageRedirect(u,'/products/');
 if(/^\/(?:admin|404)\//.test(target))return notFound();
 const english=await staticResponse(new Request(u.origin+target));
 return english.status===200?languageRedirect(u,target):english;
}
const languageRedirect=(u:URL,target:string)=>new Response(null,{status:301,headers:{Location:u.origin+target+u.search,'Cache-Control':'public, max-age=3600'}});
const notFound=()=>staticResponse(new Request('https://site.invalid/404/'));
export async function staticResponse(request:Request,path?:string):Promise<Response>{
 const crawl=await crawlResponse(request);if(crawl)return crawl;
 const retired=await retiredLanguage(request,path??new URL(request.url).pathname);if(retired)return retired;
 const u=new URL(request.url),pathname=path??u.pathname;
 const normalized=pathname==='/'?'/':pathname.replace(/\/$/,'')+'/';
 // English lives at the root; send /en and /en/... links to the canonical root URL in one hop.
 if(normalized==='/en/'||normalized.startsWith('/en/'))return Response.redirect(u.origin+normalized.slice(3)+u.search,301);
 const {locale,path:base}=splitLocale(normalized);
 if(base==='/resources/visual-library/')return Response.redirect(u.origin+localePath('/products/',locale),308);
 let html=(pages as Record<string,string>)[base];if(locale!=='en'&&html)html=localizedArticleHtml(html,base,locale,locales);
 if(locale!=='en'&&!baselineExists(base,locale))html=undefined as unknown as string;
 if(isArticlePath(base)||['/blog/','/industry-insights/','/guides/'].includes(base)){
  if(!env.DB)return new Response('Content temporarily unavailable',{status:503});
  try{
   if(['/blog/','/industry-insights/','/guides/'].includes(base)){
    const changes=locale==='en'?await env.DB.prepare('SELECT slug,metadata,state FROM article_publications ORDER BY published_at DESC').all<{slug:string;metadata?:string;payload?:string;state:string;html?:string}>():await env.DB.prepare("SELECT slug,payload,state,html FROM article_translations WHERE locale=? AND state IN ('published','withdrawn') ORDER BY published_at DESC").bind(locale).all<{slug:string;metadata?:string;payload?:string;state:string;html?:string}>();
    for(const change of changes.results){const article=publishedArticle(JSON.parse(change.metadata??change.payload??'{}'),change.html) as Article;if(articlePath(article).split('/')[1]!==base.split('/')[1])continue;const target=localePath(articlePath(article),locale);const english=locale==='en'?article:await sourceArticle(change.slug);const card=change.state==='published'?localizedArticleHtml(articleCard(article,english?.category??article.category),articlePath(article),locale,locales):'';let found=false;html=html.replace(/<a class="(?:article-card|catalog-card)"[^>]*>[\s\S]*?<\/a>/g,old=>{if(!old.includes('href="'+target+'"'))return old;found=true;return card;});if(!found&&card)html=html.replace(/(<div class="[^"]*(?:filter-grid|catalog-grid)[^"]*">)/,open=>open+card);}
   }else{
    const slug=base.split('/')[2];
    const english=await env.DB.prepare('SELECT html,state,metadata FROM article_publications WHERE slug=?').bind(slug).first<{html:string;state:string;metadata:string}>();
    const translations=await env.DB.prepare('SELECT locale,html,state,payload FROM article_translations WHERE slug=?').bind(slug).all<{locale:string;html:string;state:string;payload:string}>();
    const selected=locale==='en'?english:translations.results.find(row=>row.locale===locale&&row.state!=='draft');
    if(selected&&articlePath(JSON.parse(locale==='en'?english!.metadata:(selected as {payload:string}).payload))===base)html=selected.state==='published'?selected.html:undefined as unknown as string;
    if(html){const available=locales.filter((l:string)=>{const row=l==='en'?english:translations.results.find(r=>r.locale===l&&r.state!=='draft');return row?row.state==='published':baselineExists(base,l);});html=updateLanguageLinks(html,base,locale,available);}
   }
  }catch{return new Response('Content temporarily unavailable',{status:503,headers:{'Cache-Control':'no-store'}});}
 }
 if(html&&pathname!==normalized)return Response.redirect(u.origin+normalized+u.search,308);
 if(html&&normalized!=='/admin/')html=await pageOverride(normalized,html);
 if(html)html=requestCrawlHints(html,request.url);
 if(html)html=normalizeLegacyAuthor(html);
 const missing=!html||base==='/404/';
 return new Response(html??localizedArticleHtml(pages['/404/'],'/404/',locale,locales),{status:missing?404:200,headers:{'Content-Type':'text/html; charset=utf-8','Content-Language':locale==='zh'?'zh-Hans':locale,'Cache-Control':'public, max-age=60','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'self' https://chatgpt.com https://*.chatgpt.com https://*.openai.com",...(normalized==='/admin/'?{'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}:{})}});
}
