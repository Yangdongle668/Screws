(async () => {
  const $ = (s, root = document) => root.querySelector(s), $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const { request } = window.ZufekBuilder;
  const el = (tag, props = {}, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; };
  let toastTimer;
  const toast = (message, bad = false) => { const t = $('#toast'); t.textContent = message; t.className = bad ? 'bad' : ''; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), bad ? 7000 : 3000); };
  const guard = (task) => async (event) => { try { await task(event); } catch (error) { toast(error.message, true); } };
  const dialog = (title, ...content) => { $('#dialog-title').textContent = title; $('#dialog-body').replaceChildren(...content); $('#dialog').showModal(); return () => $('#dialog').close(); };

  const showTab = (name) => { const panel = $(`[data-panel="${name}"]`), side = panel.closest('.side'); $$('[data-panel]', side).forEach((n) => (n.hidden = n !== panel)); $$('[data-tab]', side).forEach((n) => n.setAttribute('aria-selected', String(n.dataset.tab === name))); };
  $$('[data-tab]').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
  showTab('blocks'); showTab('content');

  let state, page;
  try {
    state = await request('state');
    page = await request('page', undefined, '?path=' + encodeURIComponent(new URLSearchParams(location.search).get('path') || '/'));
  } catch (error) { toast(error.message, true); $('#page-title').textContent = '无法打开页面'; if (state) openPages(); return; }

  const property = (name, property, extra = {}) => ({ name, property, ...extra });
  const units = ['px', '%', 'rem', 'vw'], choose = (...pairs) => pairs.map(([id, label]) => ({ id, label }));
  const editor = grapesjs.init({
    container: '#canvas', height: '100%', width: 'auto', storageManager: false, telemetry: false, cssIcons: '', fromElement: false,
    panels: { defaults: [] }, undoManager: { maximumStackLength: 300 },
    canvas: { styles: [...state.canvasStyles, '/admin/builder/canvas.css'] },
    // Widths follow the breakpoints already used by site.css.
    deviceManager: { default: 'desktop', devices: [{ id: 'desktop', name: '电脑', width: '' }, { id: 'tablet', name: '平板', width: '820px', widthMedia: '1100px' }, { id: 'mobile', name: '手机', width: '390px', widthMedia: '760px' }] },
    blockManager: { appendTo: '#blocks' }, layerManager: { appendTo: '#layers' }, traitManager: { appendTo: '#traits' },
    selectorManager: { componentFirst: true },
    parser: { optionsHtml: { allowScripts: false, allowUnsafeAttr: false } },
    i18n: { locale: 'zh', detectLocale: false, messages: { zh: {
      assetManager: { modalTitle: '选择图片' }, blockManager: { labels: {}, categories: {} }, layerManager: { title: '图层' },
      deviceManager: { device: '设备' }, domComponents: { names: { '': '容器', wrapper: '页面', text: '文字', image: '图片', link: '链接', table: '表格', row: '行', cell: '单元格', tbody: '表格内容', thead: '表头', svg: '图形', section: '区块', 'svg-in': '图形元素', label: '标签' } },
      selectorManager: { label: '样式类', selected: '已选', emptyState: '- 状态 -', states: { hover: '鼠标悬停', active: '点击', 'nth-of-type(2n)': '偶数项' } },
      styleManager: { empty: '先在页面上选中一个元素', layer: '层', fileButton: '图片' },
      traitManager: { empty: '先在页面上选中一个元素', label: '元素设置', traits: { labels: { id: '编号', title: '提示文字', alt: '替代文字', href: '链接地址', target: '打开方式' }, options: { target: { false: '当前窗口', _blank: '新窗口' } } } },
    } } },
    styleManager: { appendTo: '#styles', sectors: [
      { id: 'text', name: '文字', open: true, properties: [
        property('字体', 'font-family', { type: 'select', options: choose(['', '跟随全站'], ["'Manrope',Arial,sans-serif", 'Manrope'], ["'DM Sans',Arial,sans-serif", 'DM Sans'], ['Arial,sans-serif', 'Arial'], ['Georgia,serif', 'Georgia']) }),
        property('字号', 'font-size', { type: 'number', units: ['px', 'rem', 'vw'], min: 0 }), property('粗细', 'font-weight', { type: 'select', options: choose(['', '默认'], ['400', '常规'], ['500', '中等'], ['600', '半粗'], ['700', '粗'], ['800', '特粗']) }),
        property('行高', 'line-height', { type: 'number', units: ['', 'px'], min: 0, step: 0.05 }), property('字间距', 'letter-spacing', { type: 'number', units: ['px', 'em'], step: 0.1 }), property('颜色', 'color', { type: 'color' }),
        property('对齐', 'text-align', { type: 'radio', options: choose(['left', '左'], ['center', '中'], ['right', '右'], ['justify', '两端']) }),
        property('大小写', 'text-transform', { type: 'select', options: choose(['', '默认'], ['none', '原样'], ['uppercase', '全大写'], ['capitalize', '首字母大写']) }) ] },
      { id: 'size', name: '尺寸与间距', open: true, properties: [
        property('宽度', 'width', { type: 'number', units, default: 'auto' }), property('最大宽度', 'max-width', { type: 'number', units, default: 'none' }), property('最小高度', 'min-height', { type: 'number', units: ['px', 'vh', 'rem'] }), property('高度', 'height', { type: 'number', units: ['px', 'vh', '%'], default: 'auto' }),
        { extend: 'padding', name: '内边距', properties: [['上', 'top'], ['右', 'right'], ['下', 'bottom'], ['左', 'left']].map(([n, d]) => property(n, 'padding-' + d, { type: 'number', units, min: 0, default: '0' })) },
        { extend: 'margin', name: '外边距', properties: [['上', 'top'], ['右', 'right'], ['下', 'bottom'], ['左', 'left']].map(([n, d]) => property(n, 'margin-' + d, { type: 'number', units, default: '0' })) } ] },
      { id: 'layout', name: '排列', open: false, properties: [
        property('方式', 'display', { type: 'select', options: choose(['', '默认'], ['block', '独占一行'], ['flex', '弹性排列'], ['grid', '网格'], ['inline-block', '行内块'], ['none', '隐藏']) }),
        property('方向', 'flex-direction', { type: 'select', options: choose(['', '默认'], ['row', '横向'], ['column', '纵向'], ['row-reverse', '横向反转'], ['column-reverse', '纵向反转']) }),
        property('主轴对齐', 'justify-content', { type: 'select', options: choose(['', '默认'], ['flex-start', '靠前'], ['center', '居中'], ['flex-end', '靠后'], ['space-between', '两端分布']) }),
        property('交叉对齐', 'align-items', { type: 'select', options: choose(['', '默认'], ['flex-start', '靠前'], ['center', '居中'], ['flex-end', '靠后'], ['stretch', '拉伸']) }),
        property('间隔', 'gap', { type: 'number', units: ['px', 'rem'], min: 0 }),
        property('网格列', 'grid-template-columns', { type: 'select', options: choose(['', '默认'], ['minmax(0,1fr)', '1 列'], ['repeat(2,minmax(0,1fr))', '2 列'], ['repeat(3,minmax(0,1fr))', '3 列'], ['repeat(4,minmax(0,1fr))', '4 列'], ['repeat(5,minmax(0,1fr))', '5 列'], ['repeat(6,minmax(0,1fr))', '6 列']) }),
        property('顺序', 'order', { type: 'number', units: [''] }) ] },
      { id: 'surface', name: '背景与边框', open: false, properties: [
        property('背景色', 'background-color', { type: 'color' }),
        property('边框粗细', 'border-width', { type: 'number', units: ['px'], min: 0 }), property('边框样式', 'border-style', { type: 'select', options: choose(['', '默认'], ['none', '无'], ['solid', '实线'], ['dashed', '虚线'], ['dotted', '点线']) }), property('边框颜色', 'border-color', { type: 'color' }),
        property('圆角', 'border-radius', { type: 'number', units: ['px', '%'], min: 0 }),
        property('阴影', 'box-shadow', { type: 'select', options: choose(['', '默认'], ['none', '无'], ['0 1px 3px rgba(16,44,55,.14)', '轻'], ['0 8px 24px rgba(16,44,55,.14)', '中'], ['0 18px 48px rgba(16,44,55,.2)', '重']) }),
        property('不透明度', 'opacity', { type: 'slider', min: 0, max: 1, step: 0.05, default: '1' }),
        property('图片裁切', 'object-fit', { type: 'select', options: choose(['', '默认'], ['cover', '填满并裁切'], ['contain', '完整显示']) }) ] },
      { id: 'position', name: '定位', open: false, properties: [
        property('定位方式', 'position', { type: 'select', options: choose(['', '默认'], ['static', '普通'], ['relative', '相对'], ['absolute', '绝对'], ['sticky', '滚动吸附']) }),
        ...[['上', 'top'], ['右', 'right'], ['下', 'bottom'], ['左', 'left']].map(([n, p]) => property(n, p, { type: 'number', units, default: 'auto' })), property('层级', 'z-index', { type: 'number', units: [''], default: 'auto' }) ] },
    ] },
  });
  window.zufekEditor = editor;

  // ---- Component rules -----------------------------------------------------------------------
  const dynamics = new Map();
  editor.Components.addType('zb-main', { isComponent: (n) => n.tagName === 'MAIN', model: { defaults: { name: '页面内容', draggable: false, removable: false, copyable: false, highlightable: false, toolbar: [] } } });
  editor.Components.addType('zb-dynamic', {
    isComponent: (n) => n.hasAttribute?.('data-zb-dynamic') && { type: 'zb-dynamic', components: [] },
    model: {
      defaults: { name: '自动内容', droppable: false, editable: false, traits: [] },
      init() { const known = dynamics.get(this.getAttributes()['data-zb-dynamic']); if (known) { this.set('name', known.label); this.set('traits', known.options ?? []); } },
    },
    view: {
      init() { this.listenTo(this.model, 'change:attributes', this.load); },
      onRender() { this.load(); },
      async load() {
        const attributes = this.model.getAttributes(), query = new URLSearchParams({ name: attributes['data-zb-dynamic'] || '' });
        for (const [key, value] of Object.entries(attributes)) if (key.startsWith('data-') && key !== 'data-zb-dynamic') query.set(key.slice(5), value);
        query.set('page', page.path);
        try { const { html } = await request('dynamic', undefined, '?' + query); this.el.innerHTML = html || '<p>此内容由插件生成。插件未启用或没有数据。</p>'; } catch { this.el.innerHTML = '<p>自动内容暂时无法预览</p>'; }
        this.el.inert = false; $$('a,button,input,select,textarea,label', this.el).forEach((n) => { n.style.pointerEvents = 'none'; n.tabIndex = -1; });
      },
    },
  });
  const failed = window.ZufekBuilder.start(editor, { toast, addDynamic: (name, options) => {
    dynamics.set(name, options);
    editor.Blocks.add('dynamic/' + name, { label: options.label, category: options.category || '自动内容', media: window.ZufekBuilder.icon(options.icon || '<path d="M4 7h16M4 12h16M4 17h10"/>'), select: true, content: { type: 'zb-dynamic', attributes: { 'data-zb-dynamic': name, ...options.defaults } } });
  } });
  if (failed.length) toast('插件启动失败：' + failed.join('、'), true);
  for (const template of state.templates) editor.Blocks.add('saved/' + template.id, { label: template.name, category: '我的模板', media: window.ZufekBuilder.icon('<path d="M6 4h12v16l-6-4-6 4z"/>'), content: template.html + (template.css ? '<style>' + template.css + '</style>' : ''), select: true });

  // ---- Load ------------------------------------------------------------------------------------
  await new Promise((resolve) => editor.onReady(resolve));
  if (page.project) editor.loadProjectData(page.project);
  else { if (page.css) editor.setStyle(page.css); editor.setComponents(page.html); }
  const main = () => editor.getWrapper().findType('zb-main')[0];
  editor.Layers.setRoot(main());
  $('#selectors').append(editor.SelectorManager.render([]));
  editor.getWrapper().set({ droppable: false, selectable: false, hoverable: false, highlightable: false, stylable: false });
  if (page.bodyClass) editor.Canvas.getBody().classList.add(...page.bodyClass.split(/\s+/).filter(Boolean));
  editor.UndoManager.clear();
  let revision = page.revision, dirty = false, saving = null, autosave;
  const setDirty = (value) => { dirty = value; $('#save-state').textContent = value ? '有未保存的修改' : revision ? '已保存' : ''; clearTimeout(autosave); if (value) autosave = setTimeout(() => save('auto').catch(() => ($('#save-state').textContent = '自动保存失败')), 30000); };
  const badge = () => { const names = { original: '原始页面', draft: '草稿', changed: '有未发布修改', published: '已发布' }; $('#page-state').textContent = names[page.state]; $('#page-state').dataset.state = page.state; };
  $('#page-title').textContent = page.title || page.path; $('#page-path').textContent = page.path; badge();
  // Images and dynamic blocks also report updates while loading; only undoable changes are user edits.
  editor.on('update', () => { if (editor.UndoManager.hasUndo()) setDirty(true); });
  editor.on('undo redo', () => setDirty(true));
  setDirty(false);
  addEventListener('beforeunload', (event) => { if (dirty) event.preventDefault(); });

  const form = $('#page-form');
  form.title.value = page.title; form.description.value = page.description; form.noindex.checked = page.noindex;
  const count = () => { $('#title-count').value = form.title.value.length + ' 字符'; $('#description-count').value = form.description.value.length + ' 字符'; };
  count(); form.addEventListener('input', () => { count(); setDirty(true); }); form.addEventListener('submit', (e) => e.preventDefault());

  // ---- Saving and publishing --------------------------------------------------------------------
  const output = () => ({ html: editor.getHtml().replace(/^<body[^>]*>|<\/body>$/g, ''), css: editor.getCss({ avoidProtected: true }) || '' });
  async function save(reason = 'manual') {
    while (saving) await saving;
    if (reason === 'auto' && !dirty) return;
    // Autosave rewrites the draft only; the live page changes when "发布" is pressed.
    const work = (async () => {
      const wasEditing = dirty; dirty = false; $('#save-state').textContent = '正在保存…';
      try {
        const result = await request('save', { path: page.path, revision, reason, title: form.title.value, description: form.description.value, noindex: form.noindex.checked, project: editor.getProjectData(), ...output() });
        revision = result.revision; if (page.state === 'original') page.state = 'draft'; else if (page.state === 'published' && wasEditing) page.state = 'changed';
        badge(); if (!dirty) setDirty(false);
      } catch (error) { setDirty(true); clearTimeout(autosave); throw error; }
    })();
    saving = work.catch(() => {}); try { await work; } finally { saving = null; }
    if (reason !== 'auto') { history(); actions(); }
  }
  const issues = ({ errors = [], warnings = [] }) => { $('#issues').replaceChildren(...[...errors.map((t) => el('p', { className: 'issue error', textContent: t })), ...warnings.map((t) => el('p', { className: 'issue', textContent: t }))]); if (errors.length || warnings.length) showTab('page'); };
  async function overflowing() {
    const before = editor.getDevice(), wait = () => new Promise((r) => setTimeout(r, 500));
    editor.setDevice('mobile'); await wait();
    const root = editor.Canvas.getDocument().documentElement, extra = root.scrollWidth - root.clientWidth;
    editor.setDevice(before); await wait(); return extra > 1 ? [`手机宽度下页面横向超出 ${extra} 像素`] : [];
  }
  $('#save').addEventListener('click', guard(async () => { await save(); toast('草稿已保存'); }));
  $('#preview').addEventListener('click', guard(async () => { const tab = window.open('about:blank', '_blank'); try { if (dirty || !revision) await save('auto-preview'); tab.location = '/admin/builder/preview/?path=' + encodeURIComponent(page.path); } catch (error) { tab?.close(); throw error; } }));
  $('#publish').addEventListener('click', guard(async () => {
    const button = $('#publish'); button.disabled = true;
    try {
      const layout = await overflowing(); if (dirty || !revision) await save();
      const result = await request('publish', { path: page.path, revision }); page.state = 'published'; badge(); history(); actions();
      issues({ warnings: [...layout, ...result.warnings] }); toast('已发布');
    } catch (error) { if (error.status === 422) issues(error.details); throw error; } finally { button.disabled = false; }
  }));
  $('#undo').addEventListener('click', () => editor.UndoManager.undo()); $('#redo').addEventListener('click', () => editor.UndoManager.redo());
  const outline = $('#outline'), showOutline = (on) => { outline.setAttribute('aria-pressed', String(on)); if (on) editor.runCommand('core:component-outline'); else editor.stopCommand('core:component-outline'); };
  outline.addEventListener('click', () => showOutline(outline.getAttribute('aria-pressed') !== 'true')); showOutline(false);
  addEventListener('keydown', (event) => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') { event.preventDefault(); $('#save').click(); } });
  editor.Canvas.getDocument().addEventListener('keydown', (event) => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') { event.preventDefault(); $('#save').click(); } });

  // ---- Devices, selection, blocks ----------------------------------------------------------------
  const deviceNote = () => { const id = editor.getDevice(); $$('[data-device]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.device === id))); $('#style-device').textContent = { desktop: '当前修改对所有设备生效', tablet: '当前修改只影响平板和手机', mobile: '当前修改只影响手机' }[id]; };
  $$('[data-device]').forEach((b) => b.addEventListener('click', () => editor.setDevice(b.dataset.device))); editor.on('change:device', deviceNote); deviceNote();
  const isImage = (c) => c?.is('image');
  editor.on('component:toggled', () => { const c = editor.getSelected(); $('#selected').textContent = c ? c.getName() : '未选中元素'; $('#element-actions').hidden = !c || c.is('zb-main'); $('#replace-image').hidden = !isImage(c); });
  // Blocks can be dragged, or clicked to add them after the selected section.
  // Loose elements at page level get a section, so they keep the site's side margins.
  const contain = (component) => {
    const root = main(), tag = component?.get('tagName');
    if (!component || component.parent() !== root || ['section', 'header', 'nav'].includes(tag) || component.getClasses().includes('zb-spacer')) return component;
    const [wrap] = root.append({ tagName: 'section', attributes: { class: 'zb-section' } }, { at: component.index() });
    return component.move(wrap, { at: 0 });
  };
  editor.on('block:drag:stop', (component) => { const added = [component].flat()[0]; if (added?.parent?.()) editor.select(contain(added)); });
  editor.Blocks.getAll().forEach((b) => b.set('onClick', (block) => {
    const root = main(); let target = editor.getSelected(); while (target && target.parent() && target.parent() !== root) target = target.parent();
    const [added] = root.append(block.get('content'), { at: target?.parent() === root ? target.index() + 1 : root.components().length });
    const placed = contain(added);
    editor.select(placed); placed.getEl()?.scrollIntoView({ block: 'center' });
  }));
  $('#block-search').addEventListener('input', (event) => { const q = event.target.value.trim().toLowerCase(); editor.Blocks.render(editor.Blocks.getAll().filter((b) => !q || (b.getLabel() + b.getCategoryLabel()).toLowerCase().includes(q))); });

  // ---- Images --------------------------------------------------------------------------------------
  async function chooseImage(component) {
    const list = el('div', { className: 'images' }), search = el('input', { type: 'search', placeholder: '按文件名搜索' }), file = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/avif' });
    const close = dialog('选择图片', el('div', { className: 'image-tools' }, search, el('label', { className: 'upload' }, '上传新图片', file)), list);
    const use = (item) => {
      component.set('src', item.src);
      component.removeAttributes(['srcset', 'sizes']);
      component.addAttributes({ src: item.src, width: String(item.width), height: String(item.height), ...(item.small ? { srcset: `${item.small} 640w, ${item.src} ${item.width}w`, sizes: '(max-width:760px) 90vw, 50vw' } : {}) });
      close(); if (!component.getAttributes().alt) toast('请在右侧“内容”里填写图片替代文字');
    };
    let items = [];
    const draw = () => list.replaceChildren(...items.filter((i) => i.name.toLowerCase().includes(search.value.toLowerCase())).map((item) => { const b = el('button', { type: 'button', title: item.name }, el('img', { src: item.small || item.src, alt: '', loading: 'lazy' }), el('span', { textContent: item.name })); b.addEventListener('click', () => use(item)); return b; }));
    search.addEventListener('input', draw);
    file.addEventListener('change', guard(async () => { const data = new FormData(); data.set('file', file.files[0]); use(await request('upload', data)); }));
    items = (await request('media')).items; draw();
  }
  const openAssets = guard(() => chooseImage(editor.getSelected()));
  editor.Commands.add('open-assets', { run: openAssets }); editor.Commands.add('core:open-assets', { run: openAssets });
  $('#replace-image').addEventListener('click', openAssets);

  $('#save-template').addEventListener('click', () => {
    let component = editor.getSelected();
    // A single row or cell is not usable on its own; save the whole table.
    if (/^(?:td|th|tr|tbody|thead|tfoot)$/.test(component.get('tagName'))) component = component.closestType('table');
    const name = el('input', { name: 'name', maxLength: 80, required: true }), f = el('form', { className: 'stack' }, el('label', {}, '模板名称', name), el('button', { className: 'primary', textContent: '保存' }));
    const close = dialog('存为模板', f);
    f.addEventListener('submit', (event) => { event.preventDefault(); guard(async () => { await request('template-save', { name: name.value, html: component.toHTML(), css: editor.CodeManager.getCode(component, 'css', { cssc: editor.CssComposer }) || '' }); close(); toast('模板已保存，重新打开编辑器后出现在“我的模板”'); })(); });
  });

  // ---- History and page actions ---------------------------------------------------------------------
  async function history() {
    const { versions } = await request('page', undefined, '?path=' + encodeURIComponent(page.path));
    $('#history').replaceChildren(...versions.map((v) => { const b = el('button', { type: 'button', textContent: '恢复' }); b.addEventListener('click', guard(async () => { if (dirty) await save(); await request('restore', { path: page.path, version: v.id, revision }); dirty = false; location.reload(); })); return el('li', {}, el('span', {}, el('b', { textContent: v.reason }), new Date(v.created_at).toLocaleString('zh-CN')), b); }));
  }
  const action = (label, run) => { const b = el('button', { type: 'button', textContent: label }); b.addEventListener('click', guard(run)); return b; };
  function actions() {
    const list = [];
    if (page.state === 'published' || page.state === 'changed') list.push(action('打开线上页面', () => window.open(page.path, '_blank')), action(page.isNew ? '撤回发布' : '恢复为改动前的原始页面', () => confirmStep(page.isNew ? '撤回后访客将看到 404，草稿保留。' : '线上将恢复为原始页面，编辑器草稿保留。', async () => { await request('unpublish', { path: page.path }); page.state = 'draft'; badge(); actions(); toast('已撤回'); })));
    if (page.isNew) list.push(action('修改网址', () => { const input = el('input', { value: page.path, required: true }), f = el('form', { className: 'stack' }, el('label', {}, '新网址', input), el('p', { className: 'hint', textContent: '已发布过的旧网址会自动 301 跳转到新网址。' }), el('button', { className: 'primary', textContent: '修改' })); dialog('修改网址', f); f.addEventListener('submit', (e) => { e.preventDefault(); guard(async () => { if (dirty) await save(); const r = await request('move', { path: page.path, newPath: input.value }); dirty = false; location.search = '?path=' + encodeURIComponent(r.path); })(); }); }));
    if (page.state === 'draft') list.push(action(page.isNew ? '删除页面' : '放弃草稿', () => confirmStep('草稿将被移除，历史版本仍保留在数据库中。', async () => { await request('discard', { path: page.path }); dirty = false; location.search = page.isNew ? '' : '?path=' + encodeURIComponent(page.path); })));
    $('#page-actions').replaceChildren(...list);
  }
  function confirmStep(message, run) { const b = el('button', { type: 'button', className: 'primary', textContent: '确认' }); const close = dialog('请确认', el('div', { className: 'stack' }, el('p', { textContent: message }), b)); b.addEventListener('click', guard(async () => { await run(); close(); })); }
  history().catch(() => {}); actions();

  // ---- Pages ------------------------------------------------------------------------------------------
  function openPages() {
    const search = el('input', { type: 'search', placeholder: '搜索标题或网址' }), list = el('div', { className: 'pages' });
    const names = { original: '', draft: '草稿', changed: '有未发布修改', published: '已发布' };
    const draw = () => { const q = search.value.toLowerCase(); list.replaceChildren(...state.pages.filter((p) => (p.title + p.path).toLowerCase().includes(q)).sort((a, b) => (a.state === 'original') - (b.state === 'original') || a.path.localeCompare(b.path)).map((p) => el('a', { href: '?path=' + encodeURIComponent(p.path) }, el('b', { textContent: p.title }), el('span', { textContent: p.path }), el('i', { textContent: names[p.state] }))), ...state.automatic.filter((p) => (p.title + p.path).toLowerCase().includes(q)).map((p) => el('div', { className: 'off' }, el('b', { textContent: p.title }), el('span', { textContent: p.path }), el('i', { textContent: p.reason })))); };
    search.addEventListener('input', draw); draw();
    const title = el('input', { name: 'title', required: true, maxLength: 200 }), path = el('input', { name: 'path', required: true, placeholder: 'products/custom-pins' }), from = el('select', { name: 'from' }, el('option', { value: '', textContent: '空白页面' }), ...state.pageTemplates.map((t) => el('option', { value: 'template:' + t.id, textContent: '模板：' + t.name })), ...(page ? [el('option', { value: 'page:' + page.path, textContent: '复制当前页面（已保存的内容）' })] : []));
    const create = el('form', { className: 'stack new-page' }, el('h3', { textContent: '新建页面' }), el('label', {}, '标题', title), el('label', {}, '网址', path), el('label', {}, '从哪里开始', from), el('button', { className: 'primary', textContent: '创建草稿' }));
    create.addEventListener('submit', (event) => { event.preventDefault(); guard(async () => { const r = await request('create', { title: title.value, path: path.value, from: from.value }); location.search = '?path=' + encodeURIComponent(r.path); })(); });
    dialog('页面', el('div', { className: 'page-dialog' }, el('div', {}, search, list), create));
  }
  $('#page-button').addEventListener('click', guard(async () => { state = await request('state'); openPages(); }));

  // ---- Site-wide style -----------------------------------------------------------------------------------
  const globals = $('#globals');
  globals.append(...state.globalOptions.map((o) => { const value = state.globals[o.key] ?? o.default; const input = o.type === 'select' ? el('select', { name: o.key }, ...o.options.map((v) => el('option', { value: v, textContent: v, selected: v === value }))) : el('input', { name: o.key, type: o.type, value, ...(o.type === 'number' ? { min: o.min, max: o.max } : {}) }); return el('label', { className: 'inline' }, o.label, input); }));
  globals.addEventListener('submit', (e) => e.preventDefault());
  globals.addEventListener('input', () => {
    const v = Object.fromEntries(new FormData(globals)), doc = editor.Canvas.getDocument(); let style = doc.getElementById('zb-global-preview'); if (!style) { style = doc.createElement('style'); style.id = 'zb-global-preview'; doc.head.append(style); }
    style.textContent = `:root{--orange:${v.accent};--accent:${v.accent};--ink:${v.ink};--navy:${v.navy};--muted:${v.muted};--paper:${v.paper};--soft:${v.soft};--line:${v.line}}body h1,body h2,body h3{font-family:'${v.headingFont}',Arial,sans-serif}body{font-family:'${v.bodyFont}',Arial,sans-serif}body .btn{border-radius:${Number(v.buttonRadius) || 0}px}`;
  });
  $('#save-globals').addEventListener('click', () => confirmStep('颜色、字体和按钮会立即在整个网站生效。', async () => { await request('globals', { values: Object.fromEntries(new FormData(globals)), revision: state.globalsRevision }); state.globalsRevision++; toast('已应用到全站'); }));

  // ---- Plugins ---------------------------------------------------------------------------------------------
  $('#plugins').append(...state.plugins.map((p) => { const box = el('input', { type: 'checkbox', checked: p.enabled, disabled: !!p.error }); box.addEventListener('change', guard(async () => { try { await request('plugin', { id: p.id, enabled: box.checked, revision: state.pluginsRevision }); state.pluginsRevision++; toast('重新打开编辑器后生效'); } catch (error) { box.checked = !box.checked; throw error; } })); return el('label', { className: 'plugin' }, box, el('span', {}, el('b', { textContent: p.name + ' ' + p.version }), el('span', { className: p.error ? 'error' : '', textContent: p.error || p.description }), el('small', { textContent: p.id + ' · ' + p.source }))); }));
  document.body.dataset.ready = 'true';
})();
