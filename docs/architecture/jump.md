# 跳转与取词

选区取词、关键词来源、跳转执行，以及复制/剪切等动作引擎。

## 跳转链路

- 取词：`core/selection.js`（文档选区 + 输入框 `selectionStart/End`；
  Canvas 文档先走 `core/canvasSelection.js`）
- Canvas 文档：`core/canvasSelection.js` 适配腾讯文档 Doc——正文画在分页 canvas 上，
  `window.getSelection()` 始终为空；经 `unsafeWindow.pad.editor.selection` 的 GCP 范围读文字，
  用 `getViewSelection()` + 整篇文档渲染面矩形生成 Selection 替身：`getRangeAt` 供浮层跟随、
  `cloneRange` 返回 null 让复制退回纯文本；正文选区按「输入框内划词」处理，
  只在 `selectSearchInInput` 开启时接管，内部字段缺失或站点改版时回退原生选区
- 关键词来源：`core/jump.js` 的 `resolveBarKeyword` 按「上下文命中 → 选区 → 站点搜索框」取；
  长按常发生在划词条已挂载之后，不能沿用挂载时定下的来源，否则搜图链接里没有图片地址
- 划词时机：`core/selectionGesture.js` 记录左键是否按住，拖动过程中不弹条，松手后才显示
- 执行：`core/jump.js`
  - `prepareJump`：`%s` 全量替换为 `encodeURIComponent(关键词)`；`$post$` 走表单提交
  - `performJump` / `openAllEngines`
  - 打开方式：引擎未配置 `target` 时跟随设置项 `defaultOpenTarget`（默认新标签页），
    取值为 `_blank` 新标签页 / `_background` 后台标签页 / `_self` 当前页；
    由 `resolveOpenMode` 统一判定（后台用 `GM_openInTab` 的 `active: false`），
    批量打开只把「当前页」提升为新标签页，后台选择保持后台；
    `$post$` 表单无法后台提交，后台打开时降级为新标签页
  - 动作引擎：`action: 'copy' | 'cut' | 'copyImage' | 'copyImageUrl' | 'copyLinkText' | 'copyLinkUrl' | 'selectLinkText' | 'open' | 'openImage'`
  - 「剪切」只对可编辑选区生效：`core/selection.js` 的 `getEditableSelection` 记录输入框的
    `selectionStart/End`（contenteditable 记 Range），`removeEditableSelection` 先复制到剪贴板再删除，
    输入框用原生 setter 写回并补发 `input`/`change`（React 等受控组件才会同步）；
    页面普通文字删不掉，划词条只在输入框/contenteditable 里出现「剪切」，
    站点内嵌条只剪自己搜索框里的选区。指针按在跳转条上时先记下选区
    （`JumpBar.pinCutSource`），否则按下导致输入框失焦后就读不到了
  - 「复制」优先走浏览器原生复制：划词时 `JumpBar` 用 `cloneSelectionRange` 克隆 Range，
    点条目时 `core/clipboard.js` 的 `copySelection` 还原选区再 `execCommand('copy')`，
    结果与 Ctrl+C 完全一致——KaTeX/MathML 公式保留富文本与原始字符；
    直接用 `Selection.toString()` 会把公式里的 `a` 转成数学斜体 `𝑎`，也没有 HTML。
    快照失效（站点重渲染）或原生复制失败时退回 `copyText`
- 当前站点适配：`data/matchRule.js` 按 host 建索引 → `JumpBar` 决定输入框与插入点
- 点击分类直接搜索（`clickCategoryJumpFirst`）：`EngineCategory.onTriggerClick` 展开面板时把分类
  第一个引擎交给 `jump`，「操作」分类同样直接执行（`JumpBar.onJump` → `performEngineAction`）；
  操作类面板固定后再点触发项仍会再执行一次（只收起会像「点了没反应」），收起改点面板外部，
  普通搜索引擎仍按「再次点击收起」
