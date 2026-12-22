ZufekBuilder.register('site', ({ addDynamic }) => {
  addDynamic('quote-form', { label: '询盘表单', icon: '<path d="M5 3h14v18H5zM8 7h8M8 11h8M8 15h4"/>' });
  addDynamic('latest-articles', { label: '最新文章', defaults: { 'data-count': '3' }, options: [{ type: 'number', name: 'data-count', label: '数量', min: 1, max: 12 }] });
  addDynamic('product-cards', {
    label: '产品卡片', icon: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>', defaults: { 'data-items': '', 'data-count': '6' },
    options: [{ type: 'text', name: 'data-items', label: '指定产品', placeholder: 'shoulder-screws, set-screws' }, { type: 'number', name: 'data-count', label: '数量', min: 1, max: 27 }],
  });
});
