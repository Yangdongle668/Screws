# 页面编辑器：使用与插件开发

入口：`/admin/builder/`（需登录后台），后台左侧也有“页面编辑器”链接。底层是 GrapesJS 0.23.9（BSD-3），随镜像一起提供，不加载外部资源，已关闭遥测。

## 日常使用

- 点左上角页面名称：切换页面、新建页面、复制当前页面。
- 左侧组件可拖入，也可点击，点击会加在选中区块的后面。双击文字直接修改。
- 切换到平板或手机后改的样式只影响该宽度及以下。
- 有修改时每 30 秒自动保存草稿。只有点“发布”才会改变线上页面。
- “历史”里可以恢复任一版本，恢复后仍是草稿。
- “页面”里可以撤回发布：原有页面回到改动前的样子，新页面返回 404。
- 新页面改网址后，发布过的旧网址自动 301 到新网址。原有页面的网址不能改。

发布会拦截：H1 不是恰好一个、标题为空、站内链接打不开、多于一个询盘表单、仍有【待确认】内容。描述为空、图片缺少替代文字、手机宽度横向超出等只提醒。

暂不能编辑：页头和页脚（继续用原来的文字编辑）、文章正文、文章列表页和隐私页。

编辑器数据在 `data/` 的数据库、`data/builder-media/` 和 `data/builder-plugins/`，`backup.sh` 的整目录备份包含它们；后台下载的业务备份不包含。

## 写一个插件

一个文件夹就是一个插件，文件夹名是编号，只能用小写字母、数字和连字符。放在两个位置之一：

| 位置 | 适合 | 限制 |
|---|---|---|
| `data/builder-plugins/<编号>/` | 不改源码，直接放到服务器 | 不能包含服务端代码 |
| `docker/builder/plugins/<编号>/` | 随源码提交和发布 | 无 |

放好后重启容器，在编辑器“插件”里开关。最快的方法是复制 `docker/builder/plugins/example/`，改文件夹名、`plugin.json` 和 `register` 的编号。

### plugin.json

```json
{
  "builderApi": 1,
  "name": "我的组件",
  "version": "1.0.0",
  "description": "一句话说明",
  "editor": "editor.js",
  "styles": ["style.css"],
  "server": "server.mjs",
  "templates": [{ "id": "landing", "name": "落地页", "html": "landing.html" }],
  "enabledByDefault": true
}
```

只有 `builderApi` 和 `name` 必填。文件都直接放在插件文件夹里，不支持子文件夹。写错或缺文件的插件会被跳过，原因显示在“插件”面板，不影响编辑器和网站。

### editor.js

```js
ZufekBuilder.register('my-blocks', (api) => {
  api.addBlock('note', {
    label: '提示框',
    category: '我的组件',
    icon: '<path d="M4 5h16v14H4z"/>',
    content: '<div class="my-note"><p>Text</p></div>',
  });
});
```

| 接口 | 用途 |
|---|---|
| `addBlock(name, options)` | 增加可拖入的组件，`icon` 是 24×24 的 SVG 路径 |
| `addDynamic(name, options)` | 增加自动内容，名称对应 `server.mjs` 中的函数 |
| `addStyleSection(section)` | 在“样式”里增加一组 CSS 设置 |
| `onLoad(callback)` | 编辑器载入后执行 |
| `toast(message, isError)` | 显示提示 |
| `editor` | 完整的 GrapesJS 实例，可用全部官方接口 |

现成的 GrapesJS 插件：把它的浏览器版 `.js` 内容放进自己的 `editor.js`，再在 `register` 里调用 `pluginFunction(api.editor, options)`。插件不能从外部网站加载脚本。

### style.css

启用后对全站公开页面和画布生效。类名请加自己的前缀。颜色用 `var(--orange)`、`var(--ink)`、`var(--navy)`、`var(--soft)`、`var(--line)`，这样会跟随“全站”设置。

### server.mjs

```js
export const dynamic = {
  'my-years': async (options, { escape }) => `<p>${escape(options.suffix)}</p>`,
};
```

第二个参数提供 `escape`、`page(path)`（取本站页面 HTML）、`db`、`origin`。`options.page` 是正在显示的页面网址，不可信，只能用来查找。返回的 HTML 不再过滤，`options` 必须先 `escape`。这类代码拥有整个后台的权限，所以只能随源码发布。

## 公开页面的限制

保存时服务器会移除脚本、事件属性、内联样式、`iframe` 和危险链接；图片和背景图必须在本站。需要交互时写进 `public/site.js`。停用插件后，已放进页面的普通内容会保留但失去插件样式，自动内容显示为空，停用前请检查用到它的页面。

## 测试

```bash
node docker/build.mjs && node docker/verify-builder.mjs && node docker/verify-runtime.mjs
```
