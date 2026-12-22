ZufekBuilder.register('basic', ({ addBlock }) => {
  const column = '<div class="zb-column"><p>Text</p></div>';
  const columns = (kind, n) => `<section class="zb-section"><div class="zb-grid ${kind}">${column.repeat(n)}</div></section>`;
  const image = '<img class="zb-image" src="/images/cnc-turning.webp" width="1100" height="734" alt="">';
  const layout = '布局', content = '基础内容', section = '成套区块';
  addBlock('section', { label: '区块', category: layout, icon: '<rect x="3" y="5" width="18" height="14"/>', content: '<section class="zb-section"><h2>Section heading</h2><p class="zb-text">Section text</p></section>' });
  addBlock('columns-2', { label: '两栏', category: layout, icon: '<path d="M3 5h18v14H3zM12 5v14"/>', content: columns('zb-2', 2) });
  addBlock('columns-wide', { label: '左宽右窄', category: layout, icon: '<path d="M3 5h18v14H3zM15 5v14"/>', content: columns('zb-wide-left', 2) });
  addBlock('columns-3', { label: '三栏', category: layout, icon: '<path d="M3 5h18v14H3zM9 5v14M15 5v14"/>', content: columns('zb-3', 3) });
  addBlock('columns-4', { label: '四栏', category: layout, icon: '<path d="M3 5h18v14H3zM7.5 5v14M12 5v14M16.5 5v14"/>', content: columns('zb-4', 4) });
  addBlock('spacer', { label: '间距', category: layout, icon: '<path d="M4 5h16M4 19h16M12 8v8M10 10l2-2 2 2M10 14l2 2 2-2"/>', content: '<div class="zb-spacer"></div>' });

  addBlock('heading', { label: '标题', category: content, icon: '<path d="M6 5v14M18 5v14M6 12h12"/>', content: '<h2>Heading</h2>' });
  addBlock('text', { label: '正文', category: content, icon: '<path d="M4 6h16M4 10h16M4 14h16M4 18h9"/>', content: '<p class="zb-text">Write your text here.</p>' });
  addBlock('image', { label: '图片', category: content, icon: '<path d="M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 5"/><circle cx="16" cy="9" r="1.5"/>', content: image });
  addBlock('button', { label: '按钮', category: content, icon: '<rect x="3" y="8" width="18" height="8" rx="1"/><path d="M8 12h8"/>', content: '<a class="btn primary" href="/request-a-quote/">Request a quote</a>' });
  addBlock('list', { label: '列表', category: content, icon: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>', content: '<ul class="zb-list"><li>First point</li><li>Second point</li><li>Third point</li></ul>' });
  addBlock('table', { label: '规格表', category: content, icon: '<path d="M3 5h18v14H3zM3 10h18M3 14.5h18M10 5v14"/>', content: '<div class="zb-table-wrap"><table class="zb-table"><thead><tr><th>Item</th><th>Specification</th></tr></thead><tbody><tr><td>Material</td><td>Value</td></tr><tr><td>Size range</td><td>Value</td></tr><tr><td>Finish</td><td>Value</td></tr></tbody></table></div>' });

  addBlock('image-text', { label: '图文', category: section, icon: '<path d="M3 6h8v12H3zM14 7h7M14 11h7M14 15h5"/>', content: `<section class="zb-section"><div class="zb-grid zb-2"><div class="zb-column">${image}</div><div class="zb-column"><h2>Heading</h2><p class="zb-text">Describe the image and what the buyer should know.</p><a class="text-link" href="/request-a-quote/">Send your drawing</a></div></div></section>` });
  addBlock('faq', { label: '常见问题', category: section, icon: '<path d="M4 5h16v11H10l-4 4v-4H4zM9 9a3 3 0 1 1 3 3"/>', content: '<section class="zb-section"><h2>Frequently asked questions</h2><div class="zb-faq"><details><summary>Question</summary><p>Answer</p></details><details><summary>Question</summary><p>Answer</p></details></div></section>' });
  addBlock('steps', { label: '流程', category: section, icon: '<circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/><path d="M7 12h3M14 12h3"/>', content: '<section class="zb-section"><h2>How it works</h2><ol class="zb-steps">' + ['Send drawing', 'Technical review', 'Sample', 'Production'].map((t) => `<li><h3>${t}</h3><p>Short explanation.</p></li>`).join('') + '</ol></section>' });
  addBlock('cta', { label: '询盘横幅', category: section, icon: '<rect x="3" y="7" width="18" height="10"/><path d="M6 12h5M15 10h4v4h-4z"/>', content: '<section class="cta-band"><div><h2>Have a drawing? Let’s review it.</h2><p>Share your drawing, quantity and application requirements with our team.</p></div><a class="btn primary" href="/request-a-quote/">Request a quote</a></section>' });
});
