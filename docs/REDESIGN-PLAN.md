# 英文站重构计划（待确认）

> 2026-12-22更新：不做CNC类目，网站专注紧固件。下文CNC部分作废。视觉方向改为交互动画为主，见 `docs/prototypes/home/`。

编写日期：2026-12-22。状态：**仅完成 mapping 与计划，前台、运行时代码和生产站点均未改动。**

> 后台改为可视化编辑器的方案与合并后的执行顺序见 `docs/VISUAL-BUILDER-PLAN.md`；两者顺序不一致时以后者为准。

## 1. 目标与不变项

- 前台只保留英文；增加 CNC 加工类目；按 garden-skills 的 `web-design-engineer` 流程重做视觉。
- 138 个现有英文网址全部保留，不改路径（`docs/redirects/english-urls-kept.csv`）。
- 705 个德/西/意/中/法网址逐条 301 到对应英文页（`docs/redirects/locale-redirects.csv`）。
- 不变：询盘表单字段与提交逻辑、后台、Logo、法律文案、统计事件、已入库的询盘和文章。

## 2. 重定向

| 来源 | 数量 | 目标 |
| --- | --- | --- |
| 仓库内多语言页面 | 670 | 去掉语言前缀后的英文页 |
| 仅存在生产库的 4 篇文章 × 5 语言 | 20 | 同 slug 英文文章 |
| 各语言 llms.txt / llms-full.txt | 10 | 根目录同名文件 |
| 旧 visual-library 地址 | 5 | /products/ |

规则：

1. 在 `lib/static-response.ts` 最前面（爬虫文件判断之前）处理语言前缀：英文目标存在则 301，不存在则 404，不统一跳首页。后台以后新增的文章自动适用。
2. 一跳到位：无尾斜杠的旧地址直接到最终英文地址；查询参数保留，例如 `?product=`。
3. 301 响应设较短缓存，出错时可以撤回。
4. 同一版本必须移除 `public/i18n.js` 的浏览器语言自动跳转，否则德语浏览器会在英文页与 /de/ 之间来回跳。
5. 移除语言菜单与 hreflang；sitemap、llms.txt 只输出英文。
6. CSV 作为回归测试：逐条请求，断言 301、目标 200、无跳转链。
7. 重定向长期保留。数据库译文表与询盘语言字段不删除，只停用后台翻译入口与自动翻译任务。

影响：小语种关键词的排名不会随 301 转到英文页。上线前应导出 Search Console 按语言目录的点击数据做确认。

## 3. CNC 类目（拟定）

| 网址 | 内容 |
| --- | --- |
| /cnc-machining/ | 类目主页：能做什么、材料、流程、询价 |
| /cnc-machining/cnc-turned-parts/ | 车削件 |
| /cnc-machining/cnc-milled-parts/ | 铣削件 |
| /cnc-machining/swiss-machined-parts/ | 走心机小型精密件 |
| /cnc-machining/shafts-and-pins/ | 轴、销 |
| /cnc-machining/bushings-and-spacers/ | 衬套、隔套、支柱 |
| /cnc-machining/brackets-and-housings/ | 支架、壳体、块类件 |
| /guides/cnc-part-drawing-checklist/ | CNC 图纸与询价清单 |

- 现有 /capabilities/cnc-turning/ 不动，定位为"螺丝的车削工艺说明"；新类目负责"采购 CNC 零件"的搜索意图，两边互链，避免抢词。
- 导航：Fasteners · CNC Machining · Capabilities · Materials · Industries · Resources · About · Get a quote。Quality 归入 Capabilities 菜单，网址不变。
- 联动：询盘产品选项及接口校验、后台筛选、sitemap 分组、内链、结构化数据、llms.txt、公司事实文件。
- 每页都要有该类零件独有的内容。设备、轴数、尺寸、公差、材料、起订量只写公司确认过的事实；缺少事实的页面暂不发布。

## 4. 设计（web-design-engineer，版本 bd5d426）

- 模式：Redesign · Overhaul。沿用品牌 Logo、深蓝与橙色。
- 设计判断：面向工程师和采购的 B2B 工厂网站；视觉变化 6、动效 3、信息密度 7、图片依赖 8、品牌延续 7（10 分制）。
- 建议方向：`dieter-rams-braun` 工业说明书风格。浅色底、单一橙色只用于操作和关键标记、规格表作为主角、小圆角、无阴影。
- 现状问题：正文辅助字小至 10–11px；台阶螺丝页高约 10,600px，手机首页约 14,000px；说明与免责语重复；Cookie 弹窗遮挡首屏；页面多为同款卡片。
- 保留：真实 HTML 输出、键盘焦点样式、自托管字体、图片尺寸声明。
- 其他 skill：`figure-studio` 可用于工艺路线图；`gpt-image-2` 需要图像接口密钥，默认不用。工厂与零件图优先用实拍，不用生成图冒充。

## 5. 技术风险

- **后台发布的文章把整页 HTML（含旧页头、导航、语言菜单）存进数据库。** 只改模板，这些文章仍显示旧版。方案：输出时取出正文和 SEO 数据，套入新页头页尾；数据库原文不改写，可回滚。
- 后台"页面内容"的人工修改按字段匹配旧模板，例如线上 Cookie 文案与仓库不同。上线前需导出现有修改，逐条确认能对上或并入源码。
- 生成脚本遇到缺译会报错，CI 也含多语言检查。改为英文检查加重定向检查，不是删掉了事。
- 更新后 AGENTS.md 与 docs/MULTILINGUAL.md 的多语言约定需同步修改。

## 6. 阶段与确认点

| 阶段 | 交付 | 通过条件 |
| --- | --- | --- |
| 0 | mapping、计划 | 你确认本文件 |
| 1 | 设计规范，首页与 CNC 主页 v0（桌面、手机） | 你确认视觉方向 |
| 2 | 英文化与重定向 | 705 条全部一跳到 200；询盘与后台测试通过 |
| 3 | 全站新模板：首页、产品、工艺、材料、行业、文章、询盘、法律页 | 138 个英文网址全部 200，标题、描述、canonical、结构化数据无丢失；生产库文章样本显示正常 |
| 4 | CNC 类目与询盘联动 | 事实经你确认；内链与 sitemap 检查通过 |
| 5 | 全量检查、预览、上线说明 | 仓库检查、类型检查、构建、Docker 运行时与更新脚本测试通过 |

阶段 2–4 在分支上完成并一起上线，避免用户先遇到"旧设计 + 新跳转"再改一次。上线由你在服务器执行 `bash update.sh`（会先备份）；上线后重新提交 sitemap，并在第 7、28、56 天查看 404、索引和询盘。

## 7. 需要你提供

1. CNC 事实：自有还是外协；设备类型与轴数；最大加工尺寸；常规公差；材料（是否含塑料）；起订量与交期。
2. 可公开的 CNC 零件、车间、检测实拍图。
3. Logo 下方的 "CUSTOM METAL FASTENERS" 是否随业务扩展调整。
4. Search Console 按语言目录的点击导出（有则提供）。

## 更新 mapping

```bash
node scripts/build-locale-redirects.mjs live-urls.txt
```

`live-urls.txt` 为线上 sitemap 或 Search Console 导出的网址，每行一条。不带参数运行会缺少仅存在生产库的文章。上线前需重跑一次。
