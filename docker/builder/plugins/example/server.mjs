// 返回的 HTML 会原样输出，编辑器传来的参数必须先 escape。
export const dynamic = {
  'example-years': async (options, { escape }) => `<p><strong>${new Date().getFullYear() - 2005}</strong> ${escape(options.suffix)}</p>`,
};
