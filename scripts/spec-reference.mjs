import fs from 'node:fs';
import {capabilityFacts} from './capability-facts.mjs';
// Product-page specification reference table and buying block.
// Values are INDUSTRY REFERENCE values taken from published standards and common drawing practice.
// They are not ZUFEK test results or a guaranteed capability; achievable values are confirmed in drawing review.
// Only company facts already published elsewhere on the site are used in the buying block.

export const specCopy={
 heading:'Specification reference values',
 intro:'Typical and demanding requirements that drawings for this type of part commonly specify, with the governing standard. These are industry reference values, not a guaranteed ZUFEK capability: the achievable values for your part are confirmed in drawing review and stated in the quotation.',
 columns:['Parameter','Typical requirement','Demanding requirement (example)','Reference'],
 buyHeading:'Buying from ZUFEK',
 buyIntro:'Practical terms for a custom screw quotation. Items marked in the quotation take precedence over this summary.',
 facts:['Since 2005','Dalang, Dongguan, China','Cold heading, CNC and Swiss-type turning','CCD vision inspection','Component supply-chain projects for vehicle applications'],
 terms:[
  ['Samples','Tooling and samples take approximately 10–15 days after drawing review and quotation confirmation.'],
  ['Repeat production','Delivery for repeat orders is quoted for each part and quantity. Monthly capacity is approximately several million parts across the product mix.'],
  ['Minimum order quantity',capabilityFacts.orderTerm],
  ['Size and tolerance range',capabilityFacts.sizeTerm],
  ['What to send','2D drawing (PDF) and 3D model (STEP), material and finish, sample and annual quantity, and the critical features you will inspect.'],
  ['Documents','State the documents you need, such as a dimensional report or an EN 10204 3.1 material certificate, so they are included in the quotation.'],
  ['Shipping terms','State your preferred Incoterms and destination; the quotation states the agreed terms.']
 ]
};

// [parameter, typical, demanding, reference]
const rows={
 thread:['External thread tolerance','6g','4h or 5h4h where the fit or locking is critical, checked with GO/NO-GO ring gauges','ISO 965-1, ISO 1502'],
 steel:['Property class, carbon and alloy steel','8.8','10.9 or 12.9, with surface and core hardness checks','ISO 898-1'],
 stainless:['Property class, stainless steel','A2-70','A4-80','ISO 3506-1'],
 coating:['Corrosion protection','Electroplated zinc with passivation','Zinc flake, e.g. 720 h neutral salt spray without red rust','ISO 4042, 10683, 9227'],
 hydrogen:['Hydrogen embrittlement control','Risk review for electroplated parts','Baking after plating for parts of 320 HV and above (class 10.9 and higher)','ISO 4042'],
 inspection:['Dimensional inspection','Sampling plan on critical features','100% CCD vision sorting of the agreed critical features, with measurement records','ISO 2859-1'],
 cleanliness:['Technical cleanliness','No visible oil residue or chips','Particle limits by size class, extraction and analysis to ISO 16232 / VDA 19.1','ISO 16232, VDA 19.1'],
 documents:['Approval documents','Dimensional report and material certificate','PPAP submission level 3 with an EN 10204 3.1 certificate','AIAG PPAP, EN 10204'],
 shoulderDia:['Shoulder diameter tolerance','f9','h8, h7 or g6 on a ground shoulder','ISO 7379, ISO 286-2'],
 shoulderRa:['Shoulder surface roughness','Ra 1.6–3.2 µm (turned)','Ra 0.4–0.8 µm (ground)','ISO 21920-2'],
 coaxiality:['Coaxiality of shoulder to thread','Ø0.1 mm','Ø0.02–0.05 mm','ISO 1101'],
 setClass:['Property class, set screws','33H','45H, with point hardness checked','ISO 898-5'],
 tapping:['Case hardening and torque tests','Case hardened to ISO 2702','Case depth, surface and core hardness recorded per lot, with drive and failure torque tests','ISO 2702'],
 drive:['Drive feature','Hexalobular drive to ISO 10664','Pin-in or proprietary security drive gauged to a controlled tool reference','ISO 10664'],
 threadForm:['Thread profile','ISO metric fine pitch, 6g','Special pitch or profile, with thread gauges made to the drawing','ISO 261, ISO 965-1'],
 sealing:['Sealing face','Ra 3.2 µm','Ra 0.8 µm or finer, flatness 0.02 mm, leak or pressure tested','ISO 21920-2, ISO 1101'],
 lifting:['Load marking and verification','Working load limit marked to DIN 580','Proof load test and traceable marking for every lot','DIN 580'],
 retention:['Captive retention','Screw retained by an undercut or reduced shank','Specified retention force verified for every lot','—']
};
const common=['thread','steel','stainless','coating','hydrogen','inspection','cleanliness','documents'];
const families={
 'shoulder-screws':['shoulderDia','shoulderRa','coaxiality'],
 'double-ended-shoulder-screws':['shoulderDia','shoulderRa','coaxiality'],
 'multi-step-screws':['shoulderDia','shoulderRa','coaxiality'],
 'locating-pin-screws':['shoulderDia','shoulderRa','coaxiality'],
 'eccentric-screws':['shoulderRa','coaxiality'],
 'reduced-shank-screws':['coaxiality'],
 'set-screws':['setClass'],
 'modified-tip-self-tapping-screws':['tapping'],
 'security-screws':['drive'],
 'fine-thread-screws':['threadForm'],
 'special-thread-screws':['threadForm'],
 'special-thread-profiles':['threadForm'],
 'hollow-screws':['sealing'],
 'lifting-eye-bolts':['lifting'],
 'captive-screws':['retention']
};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;');
export function specSection(slug){
 const keys=[...(families[slug]??[]),...common].map(k=>rows[k]);
 return `<section class="section compact spec-reference"><h2>${specCopy.heading}</h2><p>${specCopy.intro}</p><table><thead><tr>${specCopy.columns.map(c=>`<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${keys.map(([p,t,d,r])=>`<tr><th scope="row">${esc(p)}</th><td>${esc(t)}</td><td>${esc(d)}</td><td>${esc(r)}</td></tr>`).join('')}</tbody></table></section>`;
}
export function buyingSection(){
 return `<section class="section compact buying-terms"><h2>${specCopy.buyHeading}</h2><p>${specCopy.buyIntro}</p><ul class="trust-facts">${specCopy.facts.map(f=>`<li>${f==='Dalang, Dongguan, China'?`<a href="/about/">${f}</a>`:f}</li>`).join('')}</ul><dl>${specCopy.terms.map(([k,v])=>`<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></section>`;
}

// Translations: de, es, it, fr, zh. Numbers, grades and standard numbers stay identical to the English source.
const review={};
const put=(source,de,es,it,fr,zh)=>{review[source]={de,es,it,fr,zh};};
const same=source=>put(source,source,source,source,source,source);
put(specCopy.heading,'Referenzwerte für Spezifikationen','Valores de referencia de especificación','Valori di riferimento delle specifiche','Valeurs de référence des spécifications','规格参考值');
put(specCopy.intro,
 'Typische und anspruchsvolle Anforderungen, die Zeichnungen für diese Teileart häufig festlegen, mit der maßgeblichen Norm. Es handelt sich um Branchenreferenzwerte, nicht um eine zugesicherte Fähigkeit von ZUFEK: Die für Ihr Teil erreichbaren Werte werden in der Zeichnungsprüfung bestätigt und im Angebot angegeben.',
 'Requisitos habituales y exigentes que los planos de este tipo de pieza suelen especificar, con la norma de referencia. Son valores de referencia del sector, no una capacidad garantizada de ZUFEK: los valores alcanzables para su pieza se confirman en la revisión del plano y se indican en la oferta.',
 'Requisiti tipici ed esigenti che i disegni di questo tipo di pezzo specificano spesso, con la norma di riferimento. Sono valori di riferimento del settore, non una capacità garantita di ZUFEK: i valori ottenibili per il vostro pezzo vengono confermati nella revisione del disegno e indicati nel preventivo.',
 'Exigences courantes et exigeantes que les plans de ce type de pièce spécifient souvent, avec la norme de référence. Ce sont des valeurs de référence du secteur, pas une capacité garantie de ZUFEK : les valeurs atteignables pour votre pièce sont confirmées lors de la revue du plan et indiquées dans le devis.',
 '此类零件图纸中常见的一般要求与高要求，并列出对应标准。以下为行业参考值，并非 ZUFEK 承诺的加工能力：贵司零件可实现的数值将在图纸评审中确认，并写入报价。');
put(specCopy.columns[0],'Parameter','Parámetro','Parametro','Paramètre','参数');
put(specCopy.columns[1],'Typische Anforderung','Requisito habitual','Requisito tipico','Exigence courante','一般要求');
put(specCopy.columns[2],'Anspruchsvolle Anforderung (Beispiel)','Requisito exigente (ejemplo)','Requisito esigente (esempio)','Exigence élevée (exemple)','高要求（示例）');
put(specCopy.columns[3],'Referenz','Referencia','Riferimento','Référence','参考标准');
put(specCopy.buyHeading,'Einkauf bei ZUFEK','Comprar a ZUFEK','Acquistare da ZUFEK','Acheter chez ZUFEK','与 ZUFEK 合作须知');
put(specCopy.buyIntro,'Praktische Bedingungen für ein Angebot über Sonderschrauben. Im Angebot genannte Punkte haben Vorrang vor dieser Übersicht.','Condiciones prácticas para una oferta de tornillos especiales. Lo indicado en la oferta prevalece sobre este resumen.','Condizioni pratiche per un preventivo di viti speciali. Quanto indicato nel preventivo prevale su questo riepilogo.','Conditions pratiques pour un devis de vis spéciales. Les éléments indiqués dans le devis priment sur ce résumé.','非标螺丝报价的实际合作条件。如与报价单不一致，以报价单为准。');
put('Since 2005','Seit 2005','Desde 2005','Dal 2005','Depuis 2005','2005 年成立');
put('Dalang, Dongguan, China','Dalang, Dongguan, China','Dalang, Dongguan, China','Dalang, Dongguan, Cina','Dalang, Dongguan, Chine','中国东莞大朗');
put('Cold heading, CNC and Swiss-type turning','Kaltumformung, CNC- und Langdrehen','Estampación en frío, torneado CNC y tipo suizo','Stampaggio a freddo, tornitura CNC e a fantina mobile','Frappe à froid, décolletage CNC et de type suisse','冷镦、CNC 车削与走心机加工');
put('CCD vision inspection','CCD-Bildverarbeitungsprüfung','Inspección por visión CCD','Controllo con visione CCD','Contrôle par vision CCD','CCD 视觉检测');
put('Component supply-chain projects for vehicle applications','Projekte in der Bauteil-Lieferkette für Fahrzeuganwendungen','Proyectos de cadena de suministro de componentes para aplicaciones de vehículos','Progetti di filiera di componenti per applicazioni veicolari','Projets de chaîne d’approvisionnement de composants pour applications automobiles','车辆应用相关零部件供应链项目');
put('Samples','Muster','Muestras','Campioni','Échantillons','打样');
put(specCopy.terms[0][1],'Werkzeug und Muster dauern nach Zeichnungsprüfung und Angebotsbestätigung etwa 10–15 Tage.','El utillaje y las muestras requieren aproximadamente 10–15 días tras la revisión del plano y la confirmación de la oferta.','Stampi e campioni richiedono circa 10–15 giorni dopo la revisione del disegno e la conferma del preventivo.','L’outillage et les échantillons prennent environ 10–15 jours après la revue du plan et la confirmation du devis.','图纸评审及报价确认后，含模具打样约 10–15 天。');
put('Repeat production','Wiederholaufträge','Producción repetitiva','Produzione ripetitiva','Production récurrente','后续量产');
put(specCopy.terms[1][1],'Die Lieferzeit für Folgeaufträge wird je Teil und Menge angeboten. Die Monatskapazität beträgt über das gesamte Produktspektrum etwa mehrere Millionen Teile.','El plazo de los pedidos repetitivos se cotiza por pieza y cantidad. La capacidad mensual es de aproximadamente varios millones de piezas en el conjunto de productos.','I tempi di consegna degli ordini ripetitivi sono quotati per pezzo e quantità. La capacità mensile è di circa diversi milioni di pezzi sull’intera gamma.','Le délai des commandes récurrentes est chiffré par pièce et par quantité. La capacité mensuelle est d’environ plusieurs millions de pièces sur l’ensemble de la gamme.','批量订单交期按零件和数量单独报价。综合各类产品，月产能约数百万件。');
put('Minimum order quantity','Mindestbestellmenge','Cantidad mínima de pedido','Quantità minima d’ordine','Quantité minimale de commande','起订量');
put(specCopy.terms[2][1],'Hängt vom Fertigungsweg ab: Kaltgeformte Teile erfordern meist größere Lose als gedrehte Teile. Die Menge wird im Angebot bestätigt.','Depende de la ruta de fabricación: las piezas estampadas en frío suelen requerir lotes mayores que las torneadas. La cantidad se confirma en la oferta.','Dipende dal ciclo produttivo: i pezzi stampati a freddo richiedono di solito lotti maggiori rispetto a quelli torniti. La quantità viene confermata nel preventivo.','Dépend de la gamme de fabrication : les pièces frappées à froid nécessitent généralement des lots plus importants que les pièces décolletées. La quantité est confirmée dans le devis.','取决于工艺路线：冷镦件通常比车削件需要更大的批量。具体数量在报价中确认。');
put('What to send','Benötigte Unterlagen','Qué enviar','Cosa inviare','Éléments à envoyer','需提供的资料');
put(specCopy.terms[3][1],'2D-Zeichnung (PDF) und 3D-Modell (STEP), Werkstoff und Oberfläche, Muster- und Jahresmenge sowie die kritischen Merkmale, die Sie prüfen werden.','Plano 2D (PDF) y modelo 3D (STEP), material y acabado, cantidad de muestras y anual, y las características críticas que va a inspeccionar.','Disegno 2D (PDF) e modello 3D (STEP), materiale e finitura, quantità di campioni e annuale, e le caratteristiche critiche che verranno controllate.','Plan 2D (PDF) et modèle 3D (STEP), matière et finition, quantités d’échantillons et annuelle, et les caractéristiques critiques que vous contrôlerez.','2D 图纸（PDF）和 3D 模型（STEP）、材料与表面处理、样品数量和年用量，以及贵司将检验的关键特性。');
put('Documents','Dokumente','Documentos','Documenti','Documents','文件资料');
put(specCopy.terms[4][1],'Nennen Sie die benötigten Dokumente, etwa einen Maßbericht oder ein Werkstoffzeugnis EN 10204 3.1, damit sie im Angebot berücksichtigt werden.','Indique los documentos que necesita, como un informe dimensional o un certificado de material EN 10204 3.1, para incluirlos en la oferta.','Indicate i documenti necessari, ad esempio un rapporto dimensionale o un certificato del materiale EN 10204 3.1, così da includerli nel preventivo.','Indiquez les documents nécessaires, par exemple un rapport dimensionnel ou un certificat matière EN 10204 3.1, afin qu’ils soient inclus dans le devis.','请注明所需文件，例如尺寸报告或 EN 10204 3.1 材质证明，以便计入报价。');
put('Shipping terms','Lieferbedingungen','Condiciones de envío','Condizioni di spedizione','Conditions de livraison','贸易条款');
put(specCopy.terms[5][1],'Nennen Sie Ihre bevorzugten Incoterms und den Bestimmungsort; das Angebot nennt die vereinbarten Bedingungen.','Indique sus Incoterms preferidos y el destino; la oferta indica las condiciones acordadas.','Indicate gli Incoterms preferiti e la destinazione; il preventivo riporta le condizioni concordate.','Indiquez vos Incoterms préférés et la destination ; le devis précise les conditions convenues.','请注明希望采用的贸易术语（Incoterms）和目的地，报价单将写明双方约定的条款。');

// Table rows: parameter, typical, demanding (reference codes are language-neutral).
const tr=(key,[p,t,d])=>{const [sp,st,sd]=rows[key];put(sp,...p);put(st,...t);put(sd,...d);};
tr('thread',[
 ['Toleranz Außengewinde','Tolerancia de rosca exterior','Tolleranza filettatura esterna','Tolérance du filetage extérieur','外螺纹公差'],
 ['6g','6g','6g','6g','6g'],
 ['4h oder 5h4h, wenn Passung oder Sicherung kritisch ist, geprüft mit Gut-/Ausschuss-Gewinderinglehren','4h o 5h4h cuando el ajuste o el bloqueo son críticos, verificado con anillos calibre pasa/no pasa','4h o 5h4h quando accoppiamento o bloccaggio sono critici, verificato con anelli calibro passa/non passa','4h ou 5h4h lorsque l’ajustement ou le freinage est critique, contrôlé avec des bagues entre/n’entre pas','配合或防松要求关键时采用 4h 或 5h4h，并用通止环规检验']]);
tr('steel',[
 ['Festigkeitsklasse, C- und legierter Stahl','Clase de resistencia, acero al carbono y aleado','Classe di resistenza, acciaio al carbonio e legato','Classe de qualité, acier au carbone et allié','性能等级（碳钢及合金钢）'],
 ['8.8','8.8','8.8','8.8','8.8'],
 ['10.9 oder 12.9, mit Prüfung der Oberflächen- und Kernhärte','10.9 o 12.9, con control de dureza superficial y de núcleo','10.9 o 12.9, con controllo della durezza superficiale e a cuore','10.9 ou 12.9, avec contrôle de la dureté en surface et à cœur','10.9 或 12.9，并检测表面及心部硬度']]);
tr('stainless',[
 ['Festigkeitsklasse, nichtrostender Stahl','Clase de resistencia, acero inoxidable','Classe di resistenza, acciaio inossidabile','Classe de qualité, acier inoxydable','性能等级（不锈钢）'],
 ['A2-70','A2-70','A2-70','A2-70','A2-70'],
 ['A4-80','A4-80','A4-80','A4-80','A4-80']]);
tr('coating',[
 ['Korrosionsschutz','Protección contra la corrosión','Protezione dalla corrosione','Protection contre la corrosion','防腐处理'],
 ['Galvanisch verzinkt mit Passivierung','Zincado electrolítico con pasivado','Zincatura elettrolitica con passivazione','Zingage électrolytique avec passivation','电镀锌加钝化'],
 ['Zinklamelle, z. B. 720 h neutraler Salzsprühnebel ohne Rotrost','Laminillas de zinc, p. ej. 720 h de niebla salina neutra sin óxido rojo','Lamellare di zinco, ad es. 720 h di nebbia salina neutra senza ruggine rossa','Zinc lamellaire, p. ex. 720 h de brouillard salin neutre sans rouille rouge','锌铝涂层，例如中性盐雾 720 h 不出红锈']]);
tr('hydrogen',[
 ['Beherrschung der Wasserstoffversprödung','Control de la fragilización por hidrógeno','Controllo dell’infragilimento da idrogeno','Maîtrise de la fragilisation par l’hydrogène','氢脆控制'],
 ['Risikobewertung für galvanisch beschichtete Teile','Evaluación de riesgo para piezas electrolíticas','Valutazione del rischio per pezzi con rivestimento elettrolitico','Évaluation du risque pour les pièces à revêtement électrolytique','电镀件进行风险评估'],
 ['Tempern nach dem Beschichten bei Teilen ab 320 HV (Klasse 10.9 und höher)','Deshidrogenado tras el recubrimiento en piezas de 320 HV o más (clase 10.9 y superiores)','Deidrogenazione dopo il rivestimento per pezzi da 320 HV in su (classe 10.9 e superiori)','Dégazage après revêtement pour les pièces de 320 HV et plus (classe 10.9 et supérieures)','硬度 320 HV 及以上（10.9 级及更高）电镀后进行除氢烘烤']]);
tr('inspection',[
 ['Maßprüfung','Inspección dimensional','Controllo dimensionale','Contrôle dimensionnel','尺寸检验'],
 ['Stichprobenplan für kritische Merkmale','Plan de muestreo de las características críticas','Piano di campionamento sulle caratteristiche critiche','Plan d’échantillonnage sur les caractéristiques critiques','关键特性按抽样方案检验'],
 ['100% CCD-Sortierung der vereinbarten kritischen Merkmale mit Messaufzeichnungen','Clasificación 100% por visión CCD de las características críticas acordadas, con registros de medición','Selezione 100% con visione CCD delle caratteristiche critiche concordate, con registrazioni delle misure','Tri 100% par vision CCD des caractéristiques critiques convenues, avec enregistrements de mesure','对约定关键特性进行 100% CCD 视觉筛选，并保留测量记录']]);
tr('cleanliness',[
 ['Technische Sauberkeit','Limpieza técnica','Pulizia tecnica','Propreté technique','技术清洁度'],
 ['Keine sichtbaren Ölrückstände oder Späne','Sin residuos de aceite ni virutas visibles','Nessun residuo d’olio o truciolo visibile','Aucun résidu d’huile ni copeau visible','无可见油污与切屑'],
 ['Partikelgrenzwerte nach Größenklassen, Extraktion und Analyse nach ISO 16232 / VDA 19.1','Límites de partículas por clase de tamaño, extracción y análisis según ISO 16232 / VDA 19.1','Limiti di particelle per classe dimensionale, estrazione e analisi secondo ISO 16232 / VDA 19.1','Limites de particules par classe de taille, extraction et analyse selon ISO 16232 / VDA 19.1','按尺寸等级限定颗粒，按 ISO 16232 / VDA 19.1 进行萃取与分析']]);
tr('documents',[
 ['Freigabedokumente','Documentos de aprobación','Documenti di approvazione','Documents d’approbation','批准文件'],
 ['Maßbericht und Werkstoffzeugnis','Informe dimensional y certificado de material','Rapporto dimensionale e certificato del materiale','Rapport dimensionnel et certificat matière','尺寸报告与材质证明'],
 ['PPAP-Vorlage Stufe 3 mit Zeugnis EN 10204 3.1','Presentación PPAP nivel 3 con certificado EN 10204 3.1','Sottomissione PPAP livello 3 con certificato EN 10204 3.1','Soumission PPAP niveau 3 avec certificat EN 10204 3.1','PPAP 第 3 级提交，附 EN 10204 3.1 证书']]);
tr('shoulderDia',[
 ['Toleranz Schulterdurchmesser','Tolerancia del diámetro del hombro','Tolleranza diametro dello spallamento','Tolérance du diamètre d’épaulement','台阶直径公差'],
 ['f9','f9','f9','f9','f9'],
 ['h8, h7 oder g6 bei geschliffener Schulter','h8, h7 o g6 con hombro rectificado','h8, h7 o g6 con spallamento rettificato','h8, h7 ou g6 avec épaulement rectifié','磨削台阶可达 h8、h7 或 g6']]);
tr('shoulderRa',[
 ['Oberflächenrauheit der Schulter','Rugosidad superficial del hombro','Rugosità superficiale dello spallamento','Rugosité de l’épaulement','台阶表面粗糙度'],
 ['Ra 1.6–3.2 µm (gedreht)','Ra 1.6–3.2 µm (torneado)','Ra 1.6–3.2 µm (tornito)','Ra 1.6–3.2 µm (tourné)','Ra 1.6–3.2 µm（车削）'],
 ['Ra 0.4–0.8 µm (geschliffen)','Ra 0.4–0.8 µm (rectificado)','Ra 0.4–0.8 µm (rettificato)','Ra 0.4–0.8 µm (rectifié)','Ra 0.4–0.8 µm（磨削）']]);
tr('coaxiality',[
 ['Koaxialität Schulter zu Gewinde','Coaxialidad del hombro respecto a la rosca','Coassialità dello spallamento rispetto alla filettatura','Coaxialité de l’épaulement par rapport au filetage','台阶对螺纹的同轴度'],
 ['Ø0.1 mm','Ø0.1 mm','Ø0.1 mm','Ø0.1 mm','Ø0.1 mm'],
 ['Ø0.02–0.05 mm','Ø0.02–0.05 mm','Ø0.02–0.05 mm','Ø0.02–0.05 mm','Ø0.02–0.05 mm']]);
tr('setClass',[
 ['Festigkeitsklasse, Gewindestifte','Clase de resistencia, prisioneros','Classe di resistenza, grani','Classe de qualité, vis sans tête','性能等级（紧定螺丝）'],
 ['33H','33H','33H','33H','33H'],
 ['45H, mit Prüfung der Kuppenhärte','45H, con control de dureza de la punta','45H, con controllo della durezza della punta','45H, avec contrôle de la dureté du bout','45H，并检测端部硬度']]);
tr('tapping',[
 ['Einsatzhärtung und Drehmomentprüfungen','Cementación y ensayos de par','Cementazione e prove di coppia','Cémentation et essais de couple','渗碳淬火与扭矩试验'],
 ['Einsatzgehärtet nach ISO 2702','Cementado según ISO 2702','Cementato secondo ISO 2702','Cémenté selon ISO 2702','按 ISO 2702 渗碳淬火'],
 ['Einsatzhärtetiefe, Oberflächen- und Kernhärte je Los aufgezeichnet, mit Eindreh- und Bruchdrehmomentprüfung','Profundidad de capa y durezas superficial y de núcleo registradas por lote, con ensayos de par de atornillado y de rotura','Profondità di cementazione e durezze superficiale e a cuore registrate per lotto, con prove di coppia di avvitamento e di rottura','Profondeur de cémentation et duretés de surface et à cœur enregistrées par lot, avec essais de couple de vissage et de rupture','每批记录渗层深度、表面及心部硬度，并进行旋入扭矩与破坏扭矩试验']]);
tr('drive',[
 ['Antriebsform','Accionamiento','Impronta','Empreinte','驱动槽型'],
 ['Innensechsrund nach ISO 10664','Hexalobular según ISO 10664','Esalobata secondo ISO 10664','Six-lobes selon ISO 10664','按 ISO 10664 内梅花槽'],
 ['Sicherheitsantrieb mit Zapfen oder herstellerspezifisch, geprüft gegen eine gelenkte Werkzeugreferenz','Accionamiento de seguridad con pivote o propio, verificado con una referencia de herramienta controlada','Impronta di sicurezza con perno o proprietaria, verificata con un riferimento utensile controllato','Empreinte de sécurité à téton ou propriétaire, contrôlée avec une référence d’outil maîtrisée','带中心柱或专用防盗槽型，按受控工具基准检验']]);
tr('threadForm',[
 ['Gewindeprofil','Perfil de rosca','Profilo del filetto','Profil du filetage','螺纹牙型'],
 ['Metrisches ISO-Feingewinde, 6g','Rosca métrica ISO de paso fino, 6g','Filettatura metrica ISO a passo fine, 6g','Filetage métrique ISO à pas fin, 6g','ISO 公制细牙，6g'],
 ['Sondersteigung oder Sonderprofil mit zeichnungsgerecht gefertigten Gewindelehren','Paso o perfil especial, con calibres de rosca fabricados según plano','Passo o profilo speciale, con calibri di filettatura realizzati a disegno','Pas ou profil spécial, avec calibres de filetage fabriqués selon le plan','特殊螺距或牙型，按图纸制作螺纹量规']]);
tr('sealing',[
 ['Dichtfläche','Superficie de estanqueidad','Superficie di tenuta','Face d’étanchéité','密封面'],
 ['Ra 3.2 µm','Ra 3.2 µm','Ra 3.2 µm','Ra 3.2 µm','Ra 3.2 µm'],
 ['Ra 0.8 µm oder feiner, Ebenheit 0.02 mm, dichtheits- oder druckgeprüft','Ra 0.8 µm o más fino, planitud 0.02 mm, ensayo de fugas o de presión','Ra 0.8 µm o inferiore, planarità 0.02 mm, prova di tenuta o di pressione','Ra 0.8 µm ou plus fin, planéité 0.02 mm, essai d’étanchéité ou de pression','Ra 0.8 µm 或更细，平面度 0.02 mm，并做泄漏或压力试验']]);
tr('lifting',[
 ['Tragfähigkeitskennzeichnung und Nachweis','Marcado de carga y verificación','Marcatura del carico e verifica','Marquage de charge et vérification','载荷标识与验证'],
 ['Tragfähigkeit nach DIN 580 gekennzeichnet','Carga de trabajo marcada según DIN 580','Carico di lavoro marcato secondo DIN 580','Charge maximale d’utilisation marquée selon DIN 580','按 DIN 580 标示额定载荷'],
 ['Prüflastversuch und rückverfolgbare Kennzeichnung für jedes Los','Ensayo de carga de prueba y marcado trazable en cada lote','Prova di carico e marcatura tracciabile per ogni lotto','Essai de charge d’épreuve et marquage traçable pour chaque lot','每批进行验证载荷试验并做可追溯标识']]);
tr('retention',[
 ['Verliersicherung','Retención imperdible','Ritenzione imperdibile','Retenue imperdable','防脱保持'],
 ['Schraube durch Freistich oder Taillenschaft gehalten','Tornillo retenido por una garganta o un vástago reducido','Vite trattenuta da una gola o da un gambo ridotto','Vis retenue par une gorge ou une tige réduite','通过退刀槽或细杆实现防脱'],
 ['Festgelegte Haltekraft, für jedes Los nachgewiesen','Fuerza de retención especificada, verificada en cada lote','Forza di ritenzione specificata, verificata per ogni lotto','Force de retenue spécifiée, vérifiée pour chaque lot','规定保持力，并每批验证']]);
for(const [,,,ref] of Object.values(rows))same(ref);

export function applySpecReferenceTranslations(){
 const sources=[specCopy.heading,specCopy.intro,...specCopy.columns,specCopy.buyHeading,specCopy.buyIntro,...specCopy.facts,...specCopy.terms.flat(),...Object.values(rows).flat()];
 // The public site is English only; text added after that change has no translation.
 const untranslated=sources.filter(source=>!review[source]);if(untranslated.length)console.warn('Spec reference texts without translations (retired locales): '+untranslated.length);
 fs.writeFileSync('translations/spec-reference-review.json',JSON.stringify(review,null,2)+'\n');
 for(const locale of ['de','es','it','fr','zh']){const file='translations/'+locale+'.json',dictionary=JSON.parse(fs.readFileSync(file,'utf8'));for(const [source,values]of Object.entries(review))dictionary[source]=values[locale];fs.writeFileSync(file,JSON.stringify(dictionary,null,2)+'\n');}
 return Object.keys(review).length;
}
if(process.argv[1]?.replaceAll('\\','/').endsWith('/spec-reference.mjs'))console.log('Applied spec reference translations: '+applySpecReferenceTranslations());
