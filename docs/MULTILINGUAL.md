# 语言设置（目前只发布英文）

2026-12起公开网站只有英文。开关在 `lib/i18n/public-locales.mjs` 的 `translationLocales`，空数组表示只发布英文。

- `/de/`、`/es/`、`/it/`、`/zh/`、`/fr/` 旧地址由 `lib/static-response.ts` 一次301到同一页的英文地址，查询参数保留；没有对应英文页的返回404，不跳首页。对照表：`docs/redirects/locale-redirects.csv`。
- 不再生成语言目录、语言菜单、hreflang，也不再按浏览器语言自动切换。站点地图与 `llms.txt` 只列英文。
- 文章审核通过后直接发布英文，不调用翻译模型；后台翻译按钮已移除，旧的排队翻译任务不再执行。
- `translations/`、数据库里的已有译文和询盘的语言记录都保留，没有删除。
- 检查：`node scripts/verify-english-only.mjs`；构建后 `node docker/verify-redirects.mjs` 逐条验证重定向。

若以后恢复某种语言：在 `translationLocales` 加入语言代码，补齐该语言字典（缺译会报错）后重新生成，并恢复 `public/i18n.js` 的语言菜单脚本、后台翻译入口和对应测试（见Git历史）。恢复后旧地址的301可能仍留在搜索引擎和浏览器缓存中。

以下为六语言时期的维护说明，仅供恢复语言时参考。

英文保留根路径；德语 `/de/`、西班牙语 `/es/`、意大利语 `/it/`、简体中文 `/zh/`、法语 `/fr/`。公开页面共135个基础路径，每种语言各一份；后台仍为中文。没有 `.html` 后缀。

## 内容与翻译

英文内容源位于 `scripts/`。`translations/source.json` 是提取的源文，五份语言字典保存翻译。翻译只在编辑阶段处理，生成、请求及Docker启动不依赖在线翻译服务。技术长段做过工程语境复核，中文核心产品及说明另有人工改写；这不代表专业母语审校认证。修改后仍应结合实际图纸与业务口径检查。

产品和工艺术语由 `terminology.json` 统一，公共界面由 `interface.json` 统一。人工修订保存在 `editorial-review.json` 与 `zh-editorial.json`；应用顺序：

```
node scripts/review-terminology.mjs
node scripts/apply-editorial-review.mjs
node scripts/generate-site.mjs
node scripts/verify-multilingual.mjs
node scripts/verify-language-preference.mjs
```

不要直接改生成页面。新增英文内容须补全五份字典；生成器缺少翻译时会报错。检查包括页面覆盖、对应语言链接、规范网址、内链、占位符和技术数值。自动检查不能判定所有语句是否地道。

本轮语境校订在 `translations/quality-review.json`；`scripts/quality-context-review.mjs`维护对应人工审校映射。`node scripts/apply-editorial-review.mjs`在旧字典之后应用此映射，再应用采购决策校订，避免旧审校文件覆盖新版专业术语。修改后运行完整生成、内容台账及六语言验证。`generate-site.mjs --collect-only`仅用于采集新增英文翻译键，不能作为发布构建；随后必须完整生成。技术校订流程见 `docs/CONTENT-QUALITY-IMPROVEMENTS.md`。

2026-11-03新增采购决策算例与公共界面语境校订，来源为`scripts/buyer-localization.mjs`，生成记录在`translations/buyer-review.json`。该映射在旧审校层之后应用；更新内容时运行`node scripts/buyer-localization.mjs`，再执行完整生成。见`docs/SEO-IMPROVEMENTS-2026-11-03.md`。询盘产品参数响应保留canonical及表单状态，由不带参数的规范页声明语言对应关系。

企业合作阶段、十类产品接口图与质量放行说明的英文源位于 `scripts/practical-content.mjs`；五种语境译文由 `scripts/practical-localization.mjs` 维护，写入 `translations/practical-review.json` 和语言字典。运行 `node scripts/practical-localization.mjs` 后完整生成即可；`apply-editorial-review.mjs` 也会在旧审校层之后应用此映射。图中使用编号，以及螺柱／偏心图必需的 A/B 技术标识；图例、替代文本与说明随语言翻译。手拧、T型、双头螺柱和偏心页的简介元数据由同一内容源维护。图示用于设计讨论，不能替代真实设备、项目或检测记录。英文品牌组合稿保持固定字标，不随页面语言翻译；资产维护见 `docs/BRAND-ASSETS.md`。

材料用途选择表与七类材料要求示例的英文源为 `scripts/material-request-content.mjs`，译文在 `scripts/material-request-localization.mjs` 维护。运行 `node scripts/material-request-localization.mjs` 写入五份字典及 `translations/material-request-review.json`；常规审校脚本会在旧映射后应用这些译文。示例区分牌号／状态、成品要求、表面与配合、验收及替代料，不改动已有带条件的强度参考表；英文确认后再同步更新各语言。

六篇核心技术旧文的英文增量在 `scripts/core-article-review.mjs`，五种译文由 `scripts/core-article-localization.mjs` 维护，生成 `translations/core-article-review.json`。执行常规审校命令后完整生成；关键词、简介、算例和评审记录一起同步。保留原发布日期，仅更新实际修订日期。已在数据库发布的旧版使用既有校订包：匹配已核对正文且没有未发布修改时，保存六语言回滚快照后统一更新；有差异则在文章管理提示人工比对，不覆盖人工稿。

七个行业页（自动化、电子光学、能源设备、流体控制、模具治具、安防设备、通用机械）的用途／接口／验收比较由 `scripts/industry-interface-content.mjs` 维护，五种译文在 `scripts/industry-interface-localization.mjs`。运行 `node scripts/industry-interface-localization.mjs` 后完整生成，或使用常规审校命令；映射写入 `translations/industry-interface-review.json`。行业决策表替换原有通用追加段落，位于相关产品列表之前；保留现有行业总览图片及页面网址。产品、工艺和后续阅读按各行功能关联，前台表格在手机上复用材料选择表的分项展示样式。汽车行业继续使用 `buyer-content.mjs` 中已有的接口矩阵，八个详情页均按各自装配用途组织内容。

七类材料页的选材、加工、验收与常见问题维护在 `scripts/material-selection-content.mjs`，五种译文维护在 `scripts/material-selection-localization.mjs`。新增的牌号比较由同一数据源接入原牌号表，不另做平行表。运行该翻译脚本或常规审校命令，随后完整生成页面和内容清单。`translations/material-selection-review.json` 是审校映射；标题、Meta、强度注释及参考链接名称一并维护。强度数据仍需保留材料状态、产品形态与适用范围，不给新增牌号套用其他材料的数值。

十个工艺详情和完整路线页的审图示例维护在 `scripts/process-review-content.mjs`，五种译文在 `scripts/process-review-localization.mjs`。按工艺分别说明路线决策、报价因素和样品验收；关联的产品、工艺、材料链接随语言切换。运行译文脚本或常规审校命令后完整生成。两项几何算例的条件、单位及结果需与英文同步，不能作为实际设备能力、载荷或检测结果引用。

## 语言入口与默认选择

顶部邮箱旁提供国旗、语言原名和当前项勾选。首次进入英文地址时，优先采用已保存的手动选择，否则按照浏览器语言列表匹配六种支持语言；未匹配保持英文。手动切换保存本机偏好，并保留对应页面、查询参数及锚点。明确访问带语言前缀的链接时保留该语言；站内浏览不反复跳转。搜索爬虫不做客户端自动跳转，全部语言保留可访问网址与 `hreflang`。

语言偏好使用 `zufek_language` 本地存储；本次访问标记使用会话存储，不用于追踪或跨站识别。用户禁用存储时仍可切换，偏好可能无法跨次保留。

## 后台文章与询盘

文章编辑器可分别保存、预览、发布和撤回每种语言。英文源更新后提示译文需要同步；过期译文不能直接重新发布，需核对并保存。撤回只影响对应语言，对应链接和站点地图随发布状态调整。新语言稿必须编辑，不能把英文标题和简介原样发布为译文。

询盘保存提交时语言，后台中文显示。客户原始留言不自动翻译；启用收件确认时按提交语言生成确认内容。翻译记录纳入备份。迁移文件 `drizzle/0006_curvy_squirrel_girl.sql` 创建翻译表并添加询盘语言字段，由既有部署流程应用。

## SEO 与部署

每份译文使用自身 canonical，并提供可用语言的双向 `hreflang`、`x-default`、本地化标题、描述、结构化数据和同语言内链。当前仓库基线的780个可索引语言页面进入站点地图；生产数据库发布文章会动态加入，不能把仓库数量当成生产总数。公共法律说明页保持`noindex,follow`，404和后台为`noindex,nofollow`。各语言提供 `llms.txt` 与 `llms-full.txt`。这些措施帮助发现与理解页面，不保证收录、排名或被模型引用。Sites若仍是私有访问，搜索引擎无法公开抓取。

Docker使用同一套内容与API；运行时从英文模板及本地字典生成语言页面，避免把所有完整页面同时打入服务。更新仍使用仓库现有 `update.sh`，保留数据库及邮件配置。当前没有自动从Sites导入生产数据的步骤。
