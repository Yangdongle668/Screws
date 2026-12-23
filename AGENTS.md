# ZUFEK 项目维护约定

- 正式源码仓库：`https://github.com/Yangdongle668/Screws`，默认分支 `main`。
- 先查看 Git 状态，保留用户修改。不要强制推送或更改仓库可见性。
- 内容源在 `scripts/`。不要只改 `lib/generated-pages.json` 或 `static-site/`；修改源后运行 `node scripts/generate-site.mjs` 并提交生成结果。
- 前台只发布英文，后台中文。旧的de/es/it/zh/fr地址必须301到对应英文页，不得删除这些重定向；语言开关与说明见 `docs/MULTILINGUAL.md`，改动后运行 `node docker/verify-redirects.mjs`。保持无 `.html` 后缀的网址、规范链接、内链和询盘入口。
- 企业成立于 2005 年，位于东莞大朗，月产能约数百万件，受产品组合影响；含模具打样约 10–15 天，具体经技术评审和报价确认。
- 汽车背景仅为相关车型零部件供应链项目，不扩写为直接 OEM 认可。应用示例不是客户交付案例，不虚构测试结果、认证、设备能力或工程师资历。
- 不提交真实环境配置、凭据、询盘、附件、数据库、备份及 `node_modules`。生产数据独立备份。
- 基础检查：`verify-content.mjs`、`verify-images.mjs`、`verify-priorities.mjs`、`audit-topology.mjs`、TypeScript 和构建。运行时测试仅使用本机地址和测试数据，不对生产运行修改性测试。
- 发布使用已有 Sites 项目并遵循当前环境的 Sites 技能。保留 `.openai/hosting.json` 中的项目 ID、存储声明及原访问范围。推送 GitHub 不代表已经部署。
- 独立部署需正确配置身份边界、D1、R2、密钥与 SMTP 网关。开发测试身份不能用于生产，不信任互联网直接传入的身份请求头。
- 独立Docker入口为 `docker/server.mjs`，使用 `docker/storage.mjs` 将现有D1/R2接口适配到持久化SQLite和文件存储；仅Docker打包时替换 `cloudflare:workers`。不要把Docker会话认证或本机SMTP回调加入Sites的默认运行配置。
- 修改部署脚本需运行 `bash docker/verify-update.sh`；修改独立后台需构建 `node docker/build.mjs` 后运行 `node docker/verify-runtime.mjs`。这些测试只使用临时目录和虚构地址，不得指向生产数据。
- Docker默认不绑定域名，以HTTP1573端口运行，可另配Nginx。SMTP仅在后台配置；内置桥按已保存配置校验目标。首次目录初始化需显式CHOWN/FOWNER/DAC_OVERRIDE能力，应用运行时仍非root且cap_drop ALL。部署改动还需运行 `bash docker/verify-deploy.sh`。

- AI文章的外部来源全部可选（包括行业洞察），允许完整JSON使用 `sources: []`。技术博客、指南和普通更新不强制联网；行业洞察联网参考为默认关闭的可选项，失败不阻止写作。不得因没有外部引用降低SEO基础分，也不得恢复每篇必须来源的硬门槛。仍不虚构新闻、具体性能数据或客户业绩。
- 可视化页面编辑器位于 `docker/builder/`，仅用于独立Docker后台，入口 `/admin/builder/`。插件约定见 `docs/BUILDER-PLUGINS.md`。编辑器发布的页面存于数据库并优先于 `scripts/` 生成的同网址页面；修改生成源前先确认该页是否已由编辑器接管。改动后运行 `node docker/build.mjs` 和 `node docker/verify-builder.mjs`。不放宽公开页面的内容安全策略，不允许数据目录中的插件执行服务端代码。
- 首页正文在 `scripts/home-sections.mjs`，交互源码在 `scripts/home/`，生成时打包为 `public/home.js`（不要直接改该文件）；样式为 `public/home.css`。公开页面禁止 `style=` 属性，动态样式用 `element.style.setProperty`。没有WebGL、关闭动画或禁用脚本时内容仍须可读。
- 其他公开页面的版式由 `scripts/page-layout.mjs`（区块顺序、页内导航、3D区块）和 `scripts/pages.css`、`scripts/pages.js` 控制，生成时输出到 `public/`（不要直接改输出文件）；3D尺寸与工序演示源码为 `scripts/home/part.js`，与首页共用 `bench.js`、`maker.js`。产品与工艺页在生成时会重排原有区块（参数表并入标签页，关联链接并入横向图片条），新增内容仍写在原内容源里，不要在版式文件里写正文。字号只用 `pages.css` 顶部的一套变量（`--t1`、`--t2`、`--t3`、`--lead`），照片保持3:2完整显示，不整屏裁切放大。
- 独立Docker后台在 `docker/admin/`，说明见 `docs/ADMIN.md`；原后台保留在 `/admin/classic/`，新后台里尚未重做的栏目由它嵌入。操作记录不得写入客户资料，工作群通知默认不含客户姓名和公司。改动后运行 `node docker/verify-admin.mjs`。
- 槽型（内六角、梅花、防拆等）的形状、名称、说明和各螺丝可选范围都在 `scripts/home/drives.js`，3D、头部端视图、图标和询价文字共用这一份。
- 没有显卡加速（软件渲染）的设备不运行3D，由 `view.js` 判断并改用 `public/stills/` 的静态图（`.flat` 版式）。改动3D零件后运行 `node scripts/home/stills.mjs` 重新出图。3D画面静止后停止重绘，新增动画需把影响画面的数值传给 `v.settled`。
