// The public site is English only. Old language addresses are covered by docker/verify-redirects.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {translationLocales} from '../lib/i18n/public-locales.mjs';
assert.deepEqual(translationLocales,[]);
const pages=JSON.parse(fs.readFileSync('lib/generated-pages.json','utf8')),origin=JSON.parse(fs.readFileSync('lib/site-config.json','utf8')).origin;
const old=/^\/(?:de|es|it|zh|fr|en)(?:\/|$)/;let count=0;
for(const [url,html]of Object.entries(pages)){
 assert(!old.test(url),url);if(url==='/admin/')continue;
 assert(html.includes('<html lang="en">'),url+' lang');assert(html.includes('<link rel="canonical" href="'+origin+url+'">'),url+' canonical');
 assert(!/hreflang=|class="language-switcher"|zufek_language/.test(html),url+' language leftovers');
 for(const [,href]of html.matchAll(/href="(?:https:\/\/zufek\.net)?(\/[^"]*)"/g))assert(!old.test(href),url+' links to '+href);count++;
}
for(const dir of ['de','es','it','zh','fr'])assert(!fs.existsSync('static-site/'+dir),'static-site/'+dir);
for(const file of ['sitemap_index.xml','page-sitemap.xml','llms.txt','llms-full.txt'].map(f=>'static-site/'+f).filter(f=>fs.existsSync(f))){const text=fs.readFileSync(file,'utf8');assert(!new RegExp(origin.replaceAll('.','\\.')+'/(?:de|es|it|zh|fr)/').test(text)&&!text.includes('<xhtml:link'),file);}
// A German browser stays on the English page.
const script=fs.readFileSync('public/i18n.js','utf8');assert(!/location|navigator|localStorage/.test(script));const window={};
vm.runInNewContext(script,{window,document:{getElementById:()=>null,querySelectorAll:()=>[]}});assert.equal(window.ZufekI18n.path('/products/'),'/products/');
console.log('English only: '+count+' pages, no language links, menus or automatic switching.');
