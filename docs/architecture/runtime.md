# 运行与界面

启动到挂载的链路，以及 Shadow DOM、样式注入和共享 UI 状态。

## 运行链路（启动 → 挂载）

```
src/main.js                 只做装配
└─ app/start.js             顶栏页面才运行；初始化存储 → 挂菜单/右键监听 → armStart
   ├─ 命中站点规则 → boot()（延迟站点见 app/delay.js）
   └─ 未命中 → 只开启懒启动（首次划词、右键/长按、菜单才 boot）
   └─ app/lifecycle.js      boot(): teardown → Shadow DOM → 全局样式 → 暗色 → 挂 App
      ├─ App(role=main)     JumpBar + SettingPanel(v-if) + Toast，挂在 sej-shadow-host
      └─ App(role=float)    ensureFloatBar() 单独挂载划词条，挂在 sej-shadow-host-float
         └─ JumpBar.vue     role 决定挂载位置：main 找输入框/插入点，float 固定浮层
```

- **SPA 路由**：`app/urlChange.js` 监听 `urlchange`，规则未变且 `barMounted` 时不重建，只刷新 `settings.activeRule`。
- **重启**：设置保存后 `SettingPanel.vue` → `lifecycle.restart()`（整棵 Vue 应用重建）。
- **多实例**：调试版与正式版共用 `@name` / `@namespace`，管理器视为同一脚本，安装调试版会顶掉正式版；
  同一页面重复执行（重复安装、调试加载器与安装快照）时，`core/shadowDom.js` 用宿主上的实例标记
  检测同 id 宿主来自另一次执行，后启动的实例直接跳过挂载；层叠偏移仍保留给多实例场景。
- **划词条独立**：`float` 宿主是独立 Vue 应用，划词/长按操作模式只影响它，站点内嵌条保持原位。

## Shadow DOM 与样式

- `core/shadowDom.js`：按角色（`main` / `float`）多宿主、`addStyle` 广播、层叠偏移、`reset`；
  子组件通过 `inject(HOST_ROLE_KEY)` 取所属宿主（`getDropRoot` / `getHost`）
- `core/csp.js`：`getCSPNonce()` 取页面 nonce（只缓存成功结果），`isInlineStyleBlocked()` 探测内联样式是否被 CSP 拦截；宿主与规则注入据此选择样式注入方式
- 划词条定位：`core/floatPlacement.js` 的 `placeOutsideRect`（默认锚点正上方，放不下翻到下方；
  打开「显示在文字下方」后优先放下方（移动端默认打开，`hover: none` + `pointer: coarse`），下方放不下再翻回上方；
  文字/链接与锚点水平居中、图片居中；折叠模式收起时只露图标，与展开后的整条共用落点），
  跟随选区时由 JumpBar 写入内联坐标；
  滚动时重新量锚点矩形继续跟随，锚点消失（选区清空/图片移除）才回到顶部居中
- 图标模式的展开宽度：`measureExpandedSize` 量到的是内容**自然宽度**（测量时解除
  `max-width`），实际渲染受 `max-width: min(100%, 100vw - 8px)` 收窄。
  定位用 `fitBarWidth` 把自然宽度收窄到视口可用宽度后再算中心；旋屏后由
  `onFloatResize` → `refreshIconSize` 重新测量，否则会按旧宽度定位而把整条推出屏幕
- `.dev/vueStyleToShadow.js`：把 SFC `<style>` 改写为 `addStyle()`（脚本在 Shadow Root 内，document 样式不生效）
- 面板样式：`components/settingPanelStyles.js` 按 shell → list → footer → controls → dialogs 顺序拼接
- `composables/useEventIsolation.js`：面板内的指针/键盘事件在 mask 处截断，避免触发页面自身监听器
- 需要监听 document 时注意：阴影事件会重定向，用 `e.composedPath()`；面板已截断冒泡，必要时用捕获阶段
- 判断事件是否属于 UI 内用 `isEventInsideUi(el, e)`：下拉面板 Teleport 到 `#sej-drop-lists`，不在 `el` 子树内，只能按 Shadow Root 归属判断
- 分类下拉面板定位：`EngineCategory.vue` 优先用 CSS Anchor Positioning（`anchor()` + `position-try-fallbacks`），
  但触发项到文档根之间只要有 `transform`/`translate` 等变换就退回 JS 坐标计算——Firefox 解析 `anchor()`
  会忽略祖先变换，面板整体偏移（划词条靠内联 `translateX(-50%)` 居中，必走 JS 分支）。
  垂直空间由 `core/dropListPlacement.js` 统一预算：屏幕装不下整列时把 `max-height`
  压到上下两侧更宽裕的一侧，多出的条目在面板内部滚动，两种定位模式都据此翻到上方或留在下方
- 面板锚在触发项上，收起浮层条时必须一并收起：`JumpBar.hideFloatBar()` 调
  `EngineCategory` 导出的 `closeCategoryDropLists(role)`。否则触发项随浮层隐藏后锚点消失，
  面板会悬在原处不消失（思维导图按 Esc 取消选中就是这样）。命中测试只覆盖指针，
  键盘/选区变化收起的路径都要经过这里；固定态走 `unpin` 清掉 pinned，否则下次悬停关不掉

## UI 状态与提示

- `stores/ui.js`：`ui` 响应式状态、`showToast(text, duration, action, { priority })`、`openSettingPanel`
- `components/Toast.vue` 挂在 `App.vue`，用 popover 进入 top layer：页面把 z-index 拉满（广告层）时提示仍可见可点
- 所有文案走 `src/assets/i18n.js` 的 `t(key, params)`（`{name}` 插值），中英文在 `src/assets/messages.js`
