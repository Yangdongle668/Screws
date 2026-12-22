// 复制整个 example 文件夹并改名即可开始。register 的编号必须与文件夹名一致。
ZufekBuilder.register('example', ({ addBlock, addDynamic, addStyleSection }) => {
  // 1. 普通组件：一段 HTML，放进页面后可以随意修改。
  addBlock('note', { label: '提示框', category: '示例', icon: '<path d="M4 5h16v14H4zM8 9h8M8 13h5"/>', content: '<div class="ex-note"><p>Note for the buyer.</p></div>' });
  // 2. 自动内容：编辑器只保存标记，访客访问时由 server.mjs 生成。
  addDynamic('example-years', { label: '成立年数', category: '示例', defaults: { 'data-suffix': 'years' }, options: [{ type: 'text', name: 'data-suffix', label: '后缀文字' }] });
  // 3. 右侧“样式”里新增一组设置，对应任意 CSS 属性。
  addStyleSection({ id: 'text-columns', name: '示例：文字分栏', open: false, properties: [{ name: '栏数', property: 'column-count', type: 'number', units: [''], min: 1, max: 4 }] });
});
