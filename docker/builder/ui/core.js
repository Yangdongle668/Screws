// Plugin registry and shared helpers. Plugins call ZufekBuilder.register(id, setup) and receive the API below.
(() => {
  const setups = new Map();
  const request = async (action, body, query = '') => {
    const upload = body instanceof FormData;
    const response = await fetch('/api/admin/builder-' + action + query, body === undefined ? {} : { method: 'POST', headers: upload ? {} : { 'Content-Type': 'application/json' }, body: upload ? body : JSON.stringify(body) });
    if (response.status === 401) { location.href = '/auth/login'; throw Error('登录已过期'); }
    const result = await response.json().catch(() => ({ error: '服务暂时不可用' }));
    if (!response.ok) throw Object.assign(Error(result.error || '操作失败'), { status: response.status, details: result });
    return result;
  };
  const icon = (paths) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">${paths}</svg>`;
  window.ZufekBuilder = {
    apiVersion: 1,
    request,
    icon,
    register(id, setup) { setups.set(id, setup); },
    /** One broken plugin must never prevent the editor from opening. */
    start(editor, hooks) {
      const failed = [];
      for (const [id, setup] of setups) {
        const api = {
          editor, icon, request,
          addBlock(name, { label, category = '其他', icon: paths = '<rect x="4" y="4" width="16" height="16"/>', content, ...rest }) {
            editor.Blocks.add(id + '/' + name, { label, category, media: icon(paths), content, select: true, ...rest });
          },
          addDynamic: hooks.addDynamic,
          addStyleSection: (section) => editor.StyleManager.addSector(id + '-' + section.id, section),
          onLoad: (callback) => editor.on('load', callback),
          toast: hooks.toast,
        };
        try { setup(api); } catch (error) { console.error('插件启动失败', id, error); failed.push(id); }
      }
      return failed;
    },
  };
})();
