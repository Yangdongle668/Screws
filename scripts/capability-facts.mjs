// Company-supplied capability figures and engineering services (confirmed December 2026). Change the numbers only here.
export const capabilityFacts={
 thread:'M1–M24',length:'2–200 mm',standard:'±0.05 mm',precision:'±0.01 mm',prototype:'10',batch:'100',mass:'5,000',
 description:'Custom screws from M1 to M24 and 2 to 200 mm long, with prototypes from 10 pcs. Compare cold heading, CNC turning, hot forging and finishing routes.',
 orderTerm:'From 10 pcs for engineering prototypes, 100 pcs for small batches and 5,000 pcs for mass production. The quantity for your part follows the manufacturing route and is confirmed in the quotation.',
 sizeTerm:'Threads from M1 to M24 and lengths from 2 to 200 mm. Standard dimensional tolerance is ±0.05 mm; precision machining reaches ±0.01 mm after engineering review of the feature.'
};
const f=capabilityFacts;
const checks=[
 ['Dimensional inspection','Lengths, diameters, shoulders and head geometry against the limits on your drawing.'],
 ['Automated optical sorting','Camera-based sorting of visible external dimensions across the lot.'],
 ['Torque and tensile testing','Drive, failure torque or breaking load, to the test condition you specify.'],
 ['Hardness testing','Hardness after heat treatment, on the scale and location named on the drawing.'],
 ['Corrosion resistance testing','For coated or passivated parts, to an agreed method, duration and pass criterion.']
];
const engineering=[
 ['3D CAD modeling','We turn a drawing, a sketch or a sample into a 3D model, so head clearance, shoulder position and thread engagement can be checked in your assembly before tooling is cut.'],
 ['Finite element analysis (FEA)','We compare stress in the areas that usually decide the design: under the head, around the drive recess and at the thread runout. The model uses the loads and material condition you supply, and physical tests confirm the result.'],
 ['Torque and stress analysis','We estimate preload, torsion and bearing pressure from thread size, material, friction and mating part, then propose a tightening torque to verify on the real joint.'],
 ['Design for manufacturing (DFM)','We mark the radii, transitions, recess depths and tolerances that make a part hard to form or machine, and suggest changes that keep the function.'],
 ['Custom drive profile development','We develop non-standard recesses together with the matching driver bit, for tamper resistance, limited access or a tool your service team already uses.'],
 ['Proprietary fastening solutions','When a standard screw cannot do the job, we develop a fastener for one application, combining locating, sealing, locking or retention features in a single part.']
];
export const capabilityLimits=()=>`<section class="section compact limits" id="limits"><h2>What we can make</h2><div class="company-facts"><div><small>Thread diameter</small><strong>${f.thread}</strong><p>Other sizes on request</p></div><div><small>Length</small><strong>${f.length}</strong><p>Other lengths on request</p></div><div><small>Dimensional tolerance</small><strong>${f.standard}</strong><p>Precision machining down to ${f.precision}, after engineering review</p></div><div><small>Order quantity</small><strong>From ${f.prototype} pcs</strong><p>Small batches from ${f.batch} pcs, mass production from ${f.mass} pcs</p></div></div></section>`;
export const engineeringSection=()=>`<section class="section muted" id="engineering"><h2>Engineering and R&amp;D</h2><p>Bring a requirement, a sample or a finished drawing. We work on the design first, then on the tooling and the production route.</p><div class="catalog-grid">${engineering.map(([h,t])=>`<article class="catalog-card"><h3>${h}</h3><p>${t}</p></article>`).join('')}</div></section><section class="section compact" id="testing"><h2>How we check the parts</h2><p>Name the checks you need in the RFQ. Method, sample size and report are agreed in the quotation. <a href="/quality/">Read how an inspection plan is agreed</a>.</p><table><thead><tr><th scope="col">Check</th><th scope="col">What it covers</th></tr></thead><tbody>${checks.map(([h,t])=>`<tr><th scope="row">${h}</th><td>${t}</td></tr>`).join('')}</tbody></table></section>`;
export const authorProfile={
 description:'Theo Wan (万天恩) leads engineering at ZUFEK and has worked in fasteners since 2005. Read about his background and his technical articles.',
 intro:'Theo Wan leads engineering at ZUFEK. He has worked in the fastener industry since 2005 and writes the company’s technical guides.',
 topics:['Custom and precision fastener development','Non-standard screw design and manufacturing','Anti-theft and security fasteners','Material selection and mechanical performance','Tooling and manufacturing process development','Engineering support and mass production management'],
 background:['Theo began his career in 2005 in Dalang, Dongguan, on the manufacturing floor. There he learned how fasteners are made: material selection, cold heading, thread rolling, tooling, heat treatment and quality control.','His work later grew from conventional fastener production to precision engineering, custom fastener development and more complex fastening solutions.','With more than 20 years in the industry, he now works between the engineering concept and the production line, helping customers turn an idea into a part that is reliable, cost-effective and ready for volume production.'],
 view:'Theo sees a fastener as more than a mechanical component: the right one improves product reliability, assembly efficiency and security.'
};
