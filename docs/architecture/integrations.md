# 站点适配、链接解析与图标

站点规则的接入方式、引擎链接里 `%s` 的自动补全，以及 favicon 处理。

## 站点适配（新增站点只改这里）

- `src/data/sites/*.js` 被 `import.meta.glob` 自动收录，文件名参与排序，无需注册
- 规则字段：`enabled` / `url`(RegExp) / `hosts` / `hostSuffixes` / `hostPattern` /
  `insertIntoDoc{keyword,target,where}` / `style` / `stylish` / `patches` / `wrapperClass` /
  `selectSearchPriority`
- 选择器与样式解析：`core/applyRule.js`
- 命中失败或站点改版 → 内嵌条不渲染，划词交给独立的划词条（`float` 宿主）

## 引擎链接解析（自动补 `%s`）

- `core/engineUrl.js`
  - URL 推断：`withProtocol` / `titleFromUrl` / `faviconFromUrl` / `hostFromUrl` / `registrableDomain` / `normalizeKeywordUrl`
  - 模板解析：`analyzeSearchUrl(raw)` → `{ url, status }`，`status`：
    `ready`（已是 `%s`/`$post$`）、`replaced`（本次替换成功）、`manual`（未能自动替换，提示手动）、`plain`（空输入）
  - `searchTemplateFromUrl()` = `analyzeSearchUrl().url`
  - 识别顺序：站点规则（`SITE_RULES`）→ 路径像搜索页时查通用参数名、否则只查高置信参数名
    （`search`/`keyword`/`kw` 等，兼容 `/en/gifs?search=` 这类非标准路径）→ 路径规则（`PATH_RULES`）
- `components/EngineEditDialog.vue`：仅在链接输入框失焦时套用，Toast 提示（`stores/ui.js showToast`）
- 回归用例在 `test/engineUrl.test.js`，含「默认引擎模板往返解析」批量检查；新增默认引擎若解析不出会失败

## 图标

- `core/favicon.js`：`resolveFavicon` / `embedFavicon` / `toWebpIcon`（超 64KB 先压缩）
- `composables/useEngineIcons.js`：设置面板批量内嵌、保存后后台补图标
- `composables/useEngineIconPreview.js`：编辑弹窗多来源并行预览/取消/上传/粘贴图片
- `core/configSchema.js` 的 `configToText`：导出/预览时剔除 `faviconData`，只保留图标地址
- `core/configMerge.js` 的 `restoreFaviconCache`：应用导入配置前按引擎身份补回本地已有缓存，避免清空图标
