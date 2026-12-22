// Site-wide style settings. Only listed values are accepted, so this can never inject arbitrary CSS.
export const globalOptions=[
 {key:'accent',label:'主按钮与强调色',type:'color',default:'#0a4aa3'},
 {key:'ink',label:'标题与正文深色',type:'color',default:'#14243c'},
 {key:'navy',label:'深色区块',type:'color',default:'#10233f'},
 {key:'muted',label:'次要文字',type:'color',default:'#5d6a7e'},
 {key:'paper',label:'页面底色',type:'color',default:'#ffffff'},
 {key:'soft',label:'浅色区块',type:'color',default:'#eef2f7'},
 {key:'line',label:'分隔线',type:'color',default:'#d8dfe8'},
 {key:'headingFont',label:'标题字体',type:'select',default:'Manrope',options:['Manrope','DM Sans','Arial','Georgia']},
 {key:'bodyFont',label:'正文字体',type:'select',default:'DM Sans',options:['DM Sans','Manrope','Arial','Georgia']},
 {key:'buttonRadius',label:'按钮圆角（像素）',type:'number',default:2,min:0,max:40},
];
export function validateGlobals(values){
 const result={};
 for(const option of globalOptions){
  let value=values[option.key];if(value===undefined||value===''||value===null)continue;
  if(option.type==='color'){value=String(value).toLowerCase();if(!/^#[0-9a-f]{6}$/.test(value))throw Error(option.label+'：颜色无效');}
  if(option.type==='select'&&!option.options.includes(value))throw Error(option.label+'：选项无效');
  if(option.type==='number'){value=Number(value);if(!Number.isFinite(value)||value<option.min||value>option.max)throw Error(option.label+'：数值无效');}
  if(value!==option.default)result[option.key]=value;
 }
 return result;
}
export function globalCss(v){
 const variables=[['accent','--orange'],['accent','--accent'],['ink','--ink'],['navy','--navy'],['muted','--muted'],['paper','--paper'],['soft','--soft'],['line','--line']].filter(([k])=>v[k]).map(([k,name])=>name+':'+v[k]).join(';');
 return [variables&&`:root{${variables}}`,v.headingFont&&`body h1,body h2,body h3{font-family:'${v.headingFont}',Arial,sans-serif}`,v.bodyFont&&`body{font-family:'${v.bodyFont}',Arial,sans-serif}`,v.buttonRadius!==undefined&&`body .btn{border-radius:${v.buttonRadius}px}`].filter(Boolean).join('\n');
}
