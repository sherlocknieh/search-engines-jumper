/**
 * 脚本管理器注入的 GM_* 全局。
 *
 * 源码统一通过 `$` 导入：测试时别名指向 test/stubs/gm.js，构建时别名指向本文件。
 * 逐个用 typeof 取值，管理器缺少某个旧版 API 时保持 undefined，由调用方走降级分支；
 * 产物里保留这些标识符，构建插件据此自动补 @grant。
 */
const gmInfo = typeof GM_info === 'undefined' ? undefined : GM_info;
const gmAddStyle = typeof GM_addStyle === 'undefined' ? undefined : GM_addStyle;
const gmXmlhttpRequest = typeof GM_xmlhttpRequest === 'undefined' ? undefined : GM_xmlhttpRequest;
const gmOpenInTab = typeof GM_openInTab === 'undefined' ? undefined : GM_openInTab;
const gmRegisterMenuCommand =
  typeof GM_registerMenuCommand === 'undefined' ? undefined : GM_registerMenuCommand;
const gmGetValue = typeof GM_getValue === 'undefined' ? undefined : GM_getValue;
const gmSetValue = typeof GM_setValue === 'undefined' ? undefined : GM_setValue;
const gmDeleteValue = typeof GM_deleteValue === 'undefined' ? undefined : GM_deleteValue;
// 页面真实 window：Canvas 文档的选区对象只存在于站点自己的上下文里
const gmUnsafeWindow = typeof unsafeWindow === 'undefined' ? undefined : unsafeWindow;

export {
  gmAddStyle as GM_addStyle,
  gmDeleteValue as GM_deleteValue,
  gmGetValue as GM_getValue,
  gmInfo as GM_info,
  gmOpenInTab as GM_openInTab,
  gmRegisterMenuCommand as GM_registerMenuCommand,
  gmSetValue as GM_setValue,
  gmXmlhttpRequest as GM_xmlhttpRequest,
  gmUnsafeWindow as unsafeWindow,
};
