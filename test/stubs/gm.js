/** 测试用的内存版油猴 API */
const store = new Map();
let listenerId = 0;

export const GM_getValue = (key, defaultValue) => (store.has(key) ? store.get(key) : defaultValue);
export const GM_setValue = (key, value) => {
  store.set(key, value);
};
export const GM_deleteValue = (key) => {
  store.delete(key);
};
export const GM_addValueChangeListener = () => ++listenerId;
export const GM_removeValueChangeListener = () => {};
export const GM_addStyle = () => document.createElement('style');
export const GM_openInTab = () => ({ close() {} });
export const GM_xmlhttpRequest = () => {};
export const GM_registerMenuCommand = () => {};
// 测试里由用例直接给 readCanvasSelection 传 win，不需要真实的页面上下文
export const unsafeWindow = undefined;

export function __resetGmStore() {
  store.clear();
}
