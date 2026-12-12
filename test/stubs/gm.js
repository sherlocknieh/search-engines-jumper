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
// 默认没有页面上下文；需要测 Canvas 适配的用例用 setter 临时注入
export let unsafeWindow = undefined;

export function __setUnsafeWindow(value) {
  unsafeWindow = value;
}

export function __resetGmStore() {
  store.clear();
}
