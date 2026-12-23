import fs from 'node:fs';
import {authorProfile} from './capability-facts.mjs';
// Direct contact details and the engineering author profile. Translations below use the de, es, it, fr, zh order.
export const phone={display:'+86 190 6634 8320',tel:'+8619066348320',whatsapp:'https://wa.me/8619066348320',schema:'+86-190-6634-8320'};
export const contactCopy={
 label:'Phone / WhatsApp',
 whatsapp:'WhatsApp',
 hours:'Working hours: Monday–Saturday, 08:00–17:30 China time (UTC+8)'
};
export const authorCopy={
 title:'Theo Wan — Engineering Lead',
 description:authorProfile.description,
 kicker:'ZUFEK ENGINEERING',
 intro:authorProfile.intro,
 approach:'Each guide focuses on information engineers and buyers can use to prepare drawings, compare manufacturing options and agree acceptance requirements.',
 jobTitle:'Engineering Lead'
};
const review={};
const put=(source,de,es,it,fr,zh)=>{review[source]={de,es,it,fr,zh};};
put(contactCopy.label,'Telefon / WhatsApp','Teléfono / WhatsApp','Telefono / WhatsApp','Téléphone / WhatsApp','电话 / WhatsApp');
put(contactCopy.whatsapp,'WhatsApp','WhatsApp','WhatsApp','WhatsApp','WhatsApp');
put(contactCopy.hours,'Arbeitszeit: Montag–Samstag, 08:00–17:30 chinesische Zeit (UTC+8)','Horario: lunes a sábado, 08:00–17:30 hora de China (UTC+8)','Orario: lunedì–sabato, 08:00–17:30 ora cinese (UTC+8)','Horaires : du lundi au samedi, 08:00–17:30 heure de Chine (UTC+8)','工作时间：周一至周六 08:00–17:30（北京时间，UTC+8）');
put(authorCopy.title,'Theo Wan — Leiter Technik','Theo Wan — Responsable de ingeniería','Theo Wan — Responsabile tecnico','Theo Wan — Responsable ingénierie','万天恩 — 工程负责人');
put(authorCopy.kicker,'ZUFEK TECHNIK','INGENIERÍA ZUFEK','INGEGNERIA ZUFEK','INGÉNIERIE ZUFEK','ZUFEK 工程部');
put(authorCopy.approach,'Jeder Leitfaden konzentriert sich auf Informationen, mit denen Ingenieure und Einkäufer Zeichnungen vorbereiten, Fertigungsoptionen vergleichen und Abnahmeanforderungen vereinbaren.','Cada guía se centra en información que ingenieros y compradores pueden usar para preparar planos, comparar opciones de fabricación y acordar requisitos de aceptación.','Ogni guida si concentra su informazioni utili a ingegneri e buyer per preparare disegni, confrontare opzioni produttive e concordare i requisiti di accettazione.','Chaque guide se concentre sur des informations utiles aux ingénieurs et acheteurs pour préparer les plans, comparer les options de fabrication et convenir des exigences d’acceptation.','每篇指南都聚焦工程师和采购人员可直接使用的信息：准备图纸、比较加工方案、约定验收要求。');
export function applyContactAuthorTranslations(){
 for(const source of [...Object.values(contactCopy),...Object.entries(authorCopy).filter(([k])=>k!=='jobTitle').map(([,v])=>v)])if(!review[source])console.warn('No translation for retired locales: '+source.slice(0,60));
 review[authorCopy.title+' | ZUFEK']=Object.fromEntries(Object.entries(review[authorCopy.title]).map(([l,v])=>[l,v+' | ZUFEK']));
 fs.writeFileSync('translations/contact-author-review.json',JSON.stringify(review,null,2)+'\n');
 for(const locale of ['de','es','it','fr','zh']){const file='translations/'+locale+'.json',dictionary=JSON.parse(fs.readFileSync(file,'utf8'));for(const [source,values]of Object.entries(review))dictionary[source]=values[locale];fs.writeFileSync(file,JSON.stringify(dictionary,null,2)+'\n');}
 return Object.keys(review).length;
}
if(process.argv[1]?.replaceAll('\\','/').endsWith('/contact-author-content.mjs'))console.log('Applied contact/author translations: '+applyContactAuthorTranslations());
