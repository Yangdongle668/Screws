// Shared helpers, menu, data loading and event wiring. Each other file holds the screens of one part of the menu.
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)],app=$('#app'),dlg=$('#dlg');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const ms=t=>typeof t==='number'?t:Date.parse(t);
const rel=t=>{const h=(Date.now()-ms(t))/36e5,a=Math.abs(h),s=a<1?Math.max(1,Math.round(a*60))+' 分钟':a<48?Math.round(a)+' 小时':Math.round(a/24)+' 天';return s+(h<0?'后':'前')};
const day=t=>{const d=new Date(t);return d.getMonth()+1+' 月 '+d.getDate()+' 日'},when=t=>new Date(t).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}),wk='日一二三四五六',num=n=>Math.round(n||0).toLocaleString('en-US');
const localDay=(n=0)=>{const d=new Date(Date.now()+n*864e5);return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
const money=(n,c)=>({USD:'$',EUR:'€',CNY:'¥',GBP:'£'}[c]||'')+Number(n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:n&&n<1?4:2});
const regions=new Intl.DisplayNames(['zh-CN'],{type:'region'}),land=c=>{if(!c||c==='Unknown')return '';try{return /^[A-Z]{2}$/.test(c)?regions.of(c):c}catch{return c}};
const label=s=>String(s||'').replace(/-/g,' ').replace(/^./,c=>c.toUpperCase());
const S={view:'',data:{},sel:[],flt:{},badges:{},box:'active',stage:'',pages:{}};
const V={},L={},D={},C={},I={},after=[];
const FRAMES={'site-text':'content','setup-mailmore':'mail'};
const MENU=[
['today','今天'],
['inquiries','询盘',[['','收件箱'],['board','看板'],['customers','客户'],['quotes','报价单'],['templates','回复模板'],['queue','发信记录']]],
['site','网站',[['','页面'],['text','文字修改'],['replace','全站替换'],['redirects','跳转']]],
['articles','文章',[['','全部文章'],['workshop','文章工坊'],['jobs','AI 任务'],['topics','选题']]],
['images','图片'],
['seo','搜索优化',[['','页面体检'],['queries','搜索表现'],['similar','内容重复'],['files','robots 和 AI 说明']]],
['numbers','数据',[['','概况'],['live','实时'],['visits','访问记录'],['funnel','询盘转化']]],
['setup','设置',[['','发信'],['alerts','通知和自动化'],['log','操作记录'],['privacy','隐私请求'],['backup','备份']]]];
const base=v=>v.split('-')[0];
class ApiError extends Error{constructor(m,status,data={}){super(m);this.status=status;this.data=data}}
// article checks answer in English; say it in Chinese here
const SAY={'Use sections with a heading and body.':'每一节都要有标题和正文','Include an article introduction.':'还没有写引言','Related links need an existing page and descriptive anchor.':'站内链接要写显示文字，并选一个已有的页面','Check article keywords.':'检查一下搜索词，最多 20 个','Existing article route cannot change':'文章保存后网址不能再改','Check social metadata.':'分享标题和简介不完整','Check schema content.':'结构化数据主题不完整'};
const inZh=m=>!m?'':/[\u3400-\u9fff]/.test(m)?m:/ENOTFOUND|ECONNREFUSED|ECONNRESET|ETIMEDOUT|fetch failed/.test(m)?'连不上对方的服务器，请稍后再试':SAY[m]||window.ZufekAdmin?.error(m)||m;
async function api(action,body,method){
 let r;try{r=await fetch('/api/admin/'+action,body||method?{method:method||'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body||{})}:{cache:'no-store'})}catch{throw new ApiError('连不上服务器，请检查网络后重试',0)}
 if(r.status===401){location.href='/auth/login';throw new ApiError('登录已过期',401)}
 let v={};try{v=await r.json()}catch{}
 if(!r.ok||v.error&&!v.id)throw new ApiError(inZh(v.error||'操作没有完成（'+r.status+'）'),r.status,v);return v;
}
let tt;
const toast=(m,undo)=>{const t=$('#toast');t.innerHTML='<span>'+esc(m)+'</span>'+(undo?'<button>撤回</button>':'');const b=$('button',t);if(b)b.onclick=async()=>{t.classList.remove('on');await attempt(undo);await reload()};t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),undo?7000:3600)};
// run a change; on failure say why and leave what was typed in place
const attempt=async(f,btn)=>{btn?.classList.add('busy');try{return await f()}catch(e){toast(e.message);return undefined}finally{btn?.classList.remove('busy')}};
const top1=(t,x='',s='')=>`<div class="top"><h1>${t}</h1>${x}${s?`<p class="sub">${s}</p>`:''}</div>`;
const pad=h=>`<div class="pad">${h}</div>`;
const btn=(t,d,c='')=>`<button class="btn ${c}" data-do="${esc(d)}">${t}</button>`;
const tabs=(l,on,d)=>`<div class="tabs">${l.map(([k,t,n])=>`<button data-do="${d}:${esc(k)}" aria-pressed="${String(on)===String(k)}">${t}${n!=null?` <span class="cnt">${n}</span>`:''}</button>`).join('')}</div>`;
const seg=(l,on,d)=>`<span class="seg">${l.map(([k,t])=>`<button data-do="${d}:${k}" aria-pressed="${String(on)===String(k)}">${t}</button>`).join('')}</span>`;
const sel=(id,l,v,ch,name='')=>`<select id="${id}" data-ch="${ch}" ${name?`aria-label="${name}"`:''}>${l.map(o=>{const [k,t]=Array.isArray(o)?o:[o,o];return `<option value="${esc(k)}" ${String(k)===String(v??'')?'selected':''}>${esc(t)}</option>`}).join('')}</select>`;
const field=(t,x,s='')=>`<label class="f">${t}${x}${s?`<small>${s}</small>`:''}</label>`;
const table=(h,r,none='还没有记录')=>r.length?`<div class="scroll"><table><thead><tr>${h.map(x=>`<th class="${/^#/.test(x)?'n':''}">${x.replace(/^#/,'')}</th>`).join('')}</tr></thead><tbody>${r.join('')}</tbody></table></div>`:`<p class="empty">${none}</p>`;
const sw=(id,on,t,s='')=>`<label class="sw"><span>${t}<small>${s}</small></span><input type="checkbox" id="${id}" ${on?'checked':''}></label>`;
const bar=(v,m)=>`<i class="hb" style="width:${Math.max(1,v/(m||1)*100)}%"></i>`;
const brs=(l,none='还没有数据')=>{const m=Math.max(...l.map(r=>r[1]),1);return l.length?`<div class="brs">${l.map(([n,v,d])=>`<div>${d?`<button class="link" data-do="${esc(d)}">${esc(n)}</button>`:`<span>${esc(n)}</span>`}${bar(v,m)}<span>${num(v)}</span></div>`).join('')}</div>`:`<p class="q">${none}</p>`};
const x='<button class="btn" data-do="close">关闭</button>';
const show=(h,c='')=>{dlg.className=c;dlg.innerHTML=h;if(!dlg.open)dlg.showModal()};D.close=()=>dlg.close();
const sure=(title,text,yes)=>new Promise(done=>{show(`<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="btns" style="margin-top:20px"><button class="btn go" id="yes">${esc(yes)}</button><button class="btn" data-do="close">取消</button></div>`);let ok=false;$('#yes').onclick=()=>{ok=true;dlg.close()};dlg.addEventListener('close',()=>done(ok),{once:true})});
const copyText=async(t,m='已复制')=>{try{await navigator.clipboard.writeText(t);toast(m)}catch{show(`<h2>复制下面的内容</h2><textarea rows="12" readonly>${esc(t)}</textarea><div class="btns" style="margin-top:14px">${x}</div>`)}};
const csv=r=>r.map(l=>l.map(c=>'"'+String(c??'').replace(/"/g,'""').replace(/^\s*[=+\-@]/,"'$&")+'"').join(',')).join('\n');
const menu=()=>{const b=base(S.view);$('#menu').innerHTML=MENU.map(([k,t,sub])=>{const n=S.badges[k],on=b===k;return `<a href="#${k}" ${on&&!sub?'aria-current="page"':''} class="${on?'in':''}"><svg><use href="#i-${k}"/></svg>${t}${n?`<b>${n}</b>`:''}</a>${on&&sub?`<div class="subs">${sub.map(([s,n])=>{const v=s?k+'-'+s:k,c=s&&S.badges[v];return `<a href="#${v}" ${S.view===v?'aria-current="page"':''}>${n}${c?`<b>${c}</b>`:''}</a>`}).join('')}</div>`:''}`}).join('')+`<button data-do="more"><svg><use href="#i-more"/></svg>更多</button>`;
 const m=MENU.find(x=>x[0]===b);$('#subm').innerHTML=m?.[2]?m[2].map(([s,n])=>{const v=s?b+'-'+s:b;return `<a href="#${v}" ${S.view===v?'aria-current="page"':''}>${n}</a>`}).join(''):'';$('#subm [aria-current]')?.scrollIntoView({inline:'center',block:'nearest'})};
const badges=async()=>{try{S.badges=await api('desk-badges');menu()}catch{}};
D.more=()=>show(`<h2>全部功能</h2><div class="all">${MENU.map(([k,t,s])=>`<div><a href="#${k}" data-do="go:${k}">${t}</a>${(s||[]).filter(x=>x[0]).map(([a,n])=>`<a href="#${k}-${a}" data-do="go:${k}-${a}">${n}</a>`).join('')}</div>`).join('')}</div><div class="btns" style="margin-top:20px"><a class="btn" href="/admin/builder/">可视化编辑器</a><a class="btn" href="/admin/classic/">旧版后台</a><form method="post" action="/auth/logout"><button class="btn">退出</button></form></div>`);
// earlier screens stay loaded once opened, so unsaved work in them survives switching screens
const frame=v=>{const box=$('#frames'),name=FRAMES[v];let f=$(`iframe[data-name="${name}"]`,box);if(!f){f=document.createElement('iframe');f.dataset.name=name;f.title=MENU.flatMap(([k,t,s])=>(s||[['',t]]).map(([a,n])=>[a?k+'-'+a:k,n])).find(r=>r[0]===v)?.[1]||'旧版功能';f.src='/admin/classic/?embed='+name;box.append(f)}$$('iframe',box).forEach(i=>i.hidden=i!==f)};
const draw=()=>{const ys=$$('[data-keep]',app).map(e=>[e.dataset.keep,e.scrollTop]),y=app.scrollTop,op=$$('details[data-k][open]',app).map(e=>e.dataset.k);app.innerHTML=V[S.view](S.data[S.view]);app.classList.toggle('full',!!$('.inq,.duo,.wrt',app));app.scrollTop=y;op.forEach(k=>{const e=$(`details[data-k="${k}"]`,app);if(e)e.open=true});ys.forEach(([k,t])=>{const e=$(`[data-keep="${k}"]`);if(e)e.scrollTop=t});after.forEach(f=>f())};
let turn=0;
const reload=async()=>{const v=S.view,n=++turn;if(FRAMES[v]||!V[v])return;try{const d=L[v]?await L[v]():{};if(n!==turn||v!==S.view)return;S.data[v]=d;draw()}catch(e){if(n===turn&&v===S.view)app.innerHTML=pad(`<p class="empty">${esc(e.message)}</p><div class="btns" style="justify-content:center">${btn('重试','reload')}</div>`)}};
D.reload=()=>reload();
const go=async v=>{if(!V[v]&&!FRAMES[v])v='today';if(leaving&&!await sure('还没有保存','离开后刚才的改动会丢失。','不保存，离开')){history.replaceState(null,'','#'+S.view);return}leaving=false;S.view=v;S.sel=[];if(dlg.open)dlg.close();if(location.hash.slice(1)!==v)history.pushState(null,'','#'+v);menu();const f=!!FRAMES[v];app.hidden=f;$('#frames').hidden=!f;if(f){frame(v);return}
 if(S.data[v])draw();else app.innerHTML='<p class="wait">正在读取</p>';app.scrollTop=0;await reload()};
let leaving=false;const dirty=on=>{leaving=on};
addEventListener('beforeunload',e=>{if(leaving)e.preventDefault()});
D.go=v=>go(v);addEventListener('hashchange',()=>{const v=location.hash.slice(1);if(v!==S.view)go(v)});
// tick rows for bulk actions
C.tick=(v,t)=>{S.sel=t.checked?[...S.sel,v]:S.sel.filter(i=>i!==v);bulk()};
const tick=(k,l)=>`<input type="checkbox" data-ch="tick:${esc(k)}" ${S.sel.includes(k)?'checked':''} aria-label="选择 ${esc(l)}">`;
const bulk=()=>{const b=$('#bulk');if(b){b.hidden=!S.sel.length;$('b',b).textContent=S.sel.length}};
const bulkbar=h=>`<div id="bulk" ${S.sel.length?'':'hidden'}><span>选了 <b>${S.sel.length}</b> 项</span>${h}<button class="link" data-do="unpick">取消选择</button></div>`;D.unpick=()=>{S.sel=[];draw()};
D.find=async()=>{show('<input id="kq" type="search" placeholder="找功能、客户、页面" aria-label="全站搜索" autocomplete="off"><div class="hits" id="hits" style="margin-top:12px"></div>','seek');
 let all=MENU.flatMap(([k,t,s])=>s?s.map(([a,n])=>[a?t+'：'+n:t,'去',a?'go:'+k+'-'+a:'go:'+k,n]):[[t,'去','go:'+k,'']]);
 const f=()=>{const k=$('#kq')?.value.trim().toLowerCase(),l=all.filter(r=>(r[0]+' '+r[3]).toLowerCase().includes(k)).slice(0,10);if($('#hits'))$('#hits').innerHTML=l.map((r,i)=>`<button class="${i?'':'at'}" data-do="${esc(r[2])}"><span>${esc(r[0])}</span><small>${r[1]}</small></button>`).join('')||'<p class="empty">没有找到</p>'};
 $('#kq').oninput=f;f();$('#kq').onkeydown=e=>{const l=$$('#hits button'),i=l.findIndex(b=>b.classList.contains('at'));if(e.key==='Enter')l[i]?.click();if(/Arrow(Up|Down)/.test(e.key)){e.preventDefault();l[i]?.classList.remove('at');const n=l[(i+(e.key==='ArrowDown'?1:-1)+l.length)%l.length];n?.classList.add('at');n?.scrollIntoView({block:'nearest'})}};
 const [q,p]=await Promise.all([api('desk-inquiries').catch(()=>({items:[]})),api('builder-state').catch(()=>({pages:[]}))]);all=[...all,...q.items.map(i=>[i.name+'，'+label(i.product),'询盘','inq:'+i.id,i.company+i.email+i.id]),...(p.pages||[]).map(i=>[i.title||i.path,'页面','page:'+i.path,i.path])];f()};
const run=(set,key,...a)=>{const i=key.indexOf(':'),k=i<0?key:key.slice(0,i);return set[k]?.(i<0?undefined:key.slice(i+1),...a)};
addEventListener('click',e=>{const b=e.target.closest('[data-do]');if(!b||b.disabled||b.classList.contains('busy')||e.target.closest('input'))return;e.preventDefault();run(D,b.dataset.do,b)});
dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
addEventListener('change',e=>{const t=e.target;if(t.dataset.ch)run(C,t.dataset.ch,t)});
addEventListener('input',e=>{const t=e.target;if(t.dataset.in)run(I,t.dataset.in,t);if(t.dataset.filter){const s=t.value.trim().toLowerCase();$$(t.dataset.filter).forEach(r=>r.hidden=!r.dataset.s.includes(s))}});
addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();D.find();return}if(e.metaKey||e.ctrlKey||e.altKey||dlg.open||e.target.closest?.('input,textarea,select'))return;if(S.view==='inquiries'){if(/^[jk]$/i.test(e.key)){const r=$$('#rows .row:not([hidden])'),i=r.findIndex(b=>b.hasAttribute('aria-current'));$('[data-do]',r[i+(e.key.toLowerCase()==='j'?1:-1)]||document.createElement('i'))?.click()}if(e.key.toLowerCase()==='r'){e.preventDefault();$('#den')?.focus()}}});
const tip=$('#tip');addEventListener('pointermove',e=>{const t=e.target.closest?.('[data-tip]');tip.hidden=!t;if(t){tip.textContent=t.dataset.tip;const w=tip.offsetWidth;tip.style.left=Math.min(innerWidth-w-8,Math.max(8,e.clientX-w/2))+'px';tip.style.top=(e.clientY>70?e.clientY-tip.offsetHeight-14:e.clientY+18)+'px'}});
