# 架构文档索引

代码地图与常见任务的阅读顺序：改动前先在这里定位承载文件，再按链接打开子文档或源码。

## 文档地图

| 文档                                                   | 内容                                              |
| ------------------------------------------------------ | ------------------------------------------------- |
| [运行与界面](runtime.md)                               | 启动/挂载链路、Shadow DOM、样式注入、UI 状态      |
| [设置与配置](settings.md)                              | 配置形状、存储、设置面板 composable、跨标签页同步 |
| [跳转与取词](jump.md)                                  | 选区取词、关键词来源、跳转执行、复制/剪切动作     |
| [上下文操作](context-actions.md)                        | 长按/右键的图片搜图与链接操作、命中判定与浮层     |
| [站点适配、链接解析与图标](integrations.md)            | 站点规则、`%s` 自动补全、favicon                  |
| [测试](../guides/testing.md)                           | 测试索引与 Vitest 限制                            |
| [约定与坑](../guides/pitfalls.md)                      | 浏览器行为、站点兼容性与项目约定里容易踩错的地方  |
| [开发文档](../README-dev.md)                           | 调试、构建、发布命令与环境要求                    |

## 常见任务 → 先读哪些文件

| 任务                          | 阅读顺序                                                                                                                     |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| 改启动/挂载、多实例、SPA 路由 | `docs/architecture/runtime.md` → `app/start.js` / `app/lifecycle.js`                                                         |
| 改 Shadow DOM、样式、浮层定位 | `docs/architecture/runtime.md` → `core/shadowDom.js` / `core/csp.js` / `core/floatPlacement.js`                              |
| 改跳转条外观/交互             | `JumpBar.vue` → `composables/useBarViewport` / `useScrollDrag` / `useStackSync` → `EngineCategory.vue`                       |
| 改设置面板                    | `docs/architecture/settings.md` → `SettingPanel.vue` → `useSettings*` / `components/styles/*.css`                            |
| 改配置格式/导入导出           | `docs/architecture/settings.md` → `core/configSchema.js` → `configData.js` → `useConfigIO.js` → `configMerge.js`             |
| 改存储/同步                   | `docs/architecture/settings.md` → `core/storage.js` → `storageBackend.js` → `app/settingsSync.js`                            |
| 改跳转/取词/复制              | `docs/architecture/jump.md` → `core/jump.js` → `core/selection.js` / `core/canvasSelection.js` / `core/clipboard.js` → `JumpBar.getCurrentKeyword` |
| 改长按/右键操作               | `docs/architecture/context-actions.md` → `app/contextMenu.js` → `core/contextAction.js` → `imageSearch.js` / `linkAction.js` |
| 加站点适配                    | `docs/architecture/integrations.md` → `data/sites/<站名>.js`（照抄 `bing.js`/`zhihu.js`）→ `core/applyRule.js`               |
| 改引擎链接解析                | `docs/architecture/integrations.md` → `core/engineUrl.js` → `EngineEditDialog.vue` → `test/engineUrl.test.js`                |
| 改图标获取                    | `docs/architecture/integrations.md` → `core/favicon.js` → `useEngineIcons` / `useEngineIconPreview`                          |
| 改弹窗行为                    | `composables/useModalA11y.js` + 对应 `*Dialog.vue`                                                                           |
| 发布                          | `.dev/release.mjs`；构建入口 `.dev/build.mjs`（元数据在 `project.config.js`，版本在 `.dev/version.txt`）                      |
