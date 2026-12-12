# 约定与坑

浏览器行为、站点兼容性以及项目约定中容易踩错的地方。

- 复制页面文字不要用 `Selection.toString()` 当剪贴板内容：它只有纯文本，KaTeX 公式的
  MathML 字母还会被转成数学斜体（`a` → `𝑎`），与 Ctrl+C 结果不同。划词时克隆 Range
  （`cloneSelectionRange`），点条目时用 `copySelection` 还原选区再 `execCommand('copy')`，
  浏览器才会像 Ctrl+C 一样写入原始字符、`text/html` 与 MathML；点击跳转条会让页面选区
  折叠，所以快照必须在划词时就存下来。原生复制不可用时才退回 `copyText`
- `%s` 是关键词占位符（可多次出现），不要做 URL 编码，否则替换逻辑失效
- 判断跳转条是否横向溢出不要用 `scrollWidth - clientWidth`：两者分别是上/下取整的整数，
  高 DPI 手机上内容放得下也会差出 1~2px，误露出箭头。用 `useScrollDrag` 的
  `hasScrollOverflow` / `maxScrollLeft`（按子项小数宽度实测）；
  提示还要在宽度/条目变化后重判，见 `JumpBar.startHintTracking`
- 所有配置读写必须经过 `configSchema` / `configData`，避免多处解释不一致
- 新增默认引擎：`src/data/engines.json`；新增站点适配：`src/data/sites/`
- 内置分类（`common` / `actions` / `image`）不可删除，`isBuiltinCategory` 统一判断；
  `common`（常用）缺失时由 `normalizeConfig` 补回并排在「操作」之后，默认留空由用户填链接，
  其引擎在普通跳转条上直接平铺（`JumpBar.categories` 的 `flat` 标记），不套分类下拉；
  `image` 分类缺失时补回并插在「操作」之后，已有分类则保留用户拖拽出的排序；
  它始终视为显示、只出现在图片模式（`isBarCategoryVisible`）
- 普通跳转条会隐藏当前站点对应的搜索引擎图标（`engineUrl.isSameSiteUrl` 按可注册域名比较），
  可用选项 `hideCurrentSiteEngines`（设置里的「隐藏本站搜索」）关闭；上下文操作条始终不隐藏，
  避免图片站连带藏掉自己的搜图引擎
- 删除操作默认走 `useUndoDelete`（可撤销）
- 触屏长按划词由浏览器接管手势：事件顺序是 `pointerdown → selectstart → contextmenu → selectionchange → pointercancel`，
  没有 `pointerup`/`mouseup`，唯一那次 `selectionchange` 发生在指针仍按下期间。划词条与懒启动都必须额外在
  `pointercancel`/`touchend` 时按当前选区补判一次，只靠「松手后的 selectionchange」在手机上永远等不到
- 站点用 `user-select: none` 禁止选字时（如 sex.com 的 `select-none md:select-auto`，窄视口整体不可选），
  浏览器压根不产生选区，脚本只能读到空文本；这类「划词没反应」先查目标元素的 `user-select` 计算值
- Canvas 渲染的文档站（腾讯文档 Doc）正文不在 DOM 里：`window.getSelection()` 始终为空，
  隐藏 contenteditable 也不含正文；只能读站点内部选区对象（`pad.editor.selection` 的 GCP 范围），
  见 `core/canvasSelection.js`。不要给这类站点加 DOM 选区兜底，读不到就是读不到
- 评论类组件把正文放进多层 open Shadow DOM 时（B站新版评论区 `bili-comments`），浏览器会把文档级
  Selection 钳制到宿主外层：`isCollapsed` 为 `true`、`getRangeAt(0)` 矩形归零，但 `toString()` 仍有文字。
  取词与定位统一走 `selection.js` 的 `getSelectionInfo`：折叠但有文字时回退到 `ShadowRoot.getSelection()`
  （Chrome 专有）拿真实选区；只看 `isCollapsed` 会把这类选区误判成「没选中」，跟随选区也会退回顶部
- 双击/三击本身是在选词、选段：短句里三击选中的整行可能与双击选中的词完全相同，
  浮层收起判定不能只看「文本是否变化」。`selectionGesture.currentClickDetail()` ≥ 2 时
  松手一律不按「点空白」收起，否则短子评论（如「确实」）三击会被误判成上次点击的残留选区
- 「点空白收起」只认用户手势：拖动/双击/三击/触屏长按都会发 `selectstart`，站点用脚本设置选区
  （思维导图点击空白后恢复编辑态、定位光标）不会。`selectionGesture.isSelectionGesture()` 据此判定
  是否算「重新划词」，否则站点补设的残留选区会把刚收起的浮层又拉回来；同一次操作里收起的浮层
  由 `suppressedGesture` 挡住后续补发的 `selectionchange`。外部点击也从 `window` 捕获阶段判定，
  避免画布类站点在 document/元素上拦截指针事件
- 调试只有 `nub run dev`：watch 构建自包含产物到 `.dev/build/`，由脚本管理器直连本地服务拉取，
  页面不加载外部脚本，严格 CSP 的站点也能用；只在页面加载时取一次产物、不轮询，改完手动刷新。
  Chrome 142+ 会把这次本地请求算在当前站点上，每个站点首次弹一次「本地网络访问」授权，允许后不再提示
- 调试版与正式版共用 `@name`，安装调试版会顶掉正式版，属预期取舍；不要再用 `server:` 之类前缀区分
- 调试服务要等首次构建成功后才监听并开安装页：脚本管理器（Violentmonkey MV3 等）在产物就绪前拉取会失败，
  并把该地址临时标记为跳过，表现为首次打开只看到 `.user.js` 源码、刷新后才弹安装框。重建期间 Vite 会短暂清空
  `.dev/build/`，服务用上一份成功产物兜底，避免恰好刷新时拿到 503
- 版本号、`dist/` 产物由 `nub run release` 统一生成，手动构建后不要把 dist 混进无关提交
- 每次提交都必须发布新版：直接用 `nub run release "..." --push` 产生提交（升版本 → lint → test →
  build → 单提交 + tag → 推送），不要先 `git commit` 再补发布
- 发布前会跑 lint/test，改完先本地 `nub run test`
- 包管理已切到 nub（`nub.lock` 仍是 pnpm v9 格式）：安装/新增依赖用 `nub install` / `nub add`，
  执行本地 CLI 用 `nubx`；`packageManager` 已指向 nub，`pnpm` 会被拦下（`ERR_PNPM_OTHER_PM_EXPECTED`）
