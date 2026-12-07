// 脚本元数据：构建与调试共用这一份，改完不需要碰 .dev/。
// version 由 .dev/version.txt 维护，不要写在这里。
export default {
  name: 'Search Engines Jumper',
  // 调试构建用 server: 前缀，与正式版各占一个安装位、可共存
  devName: 'server:Search Engines Jumper',
  namespace: 'https://github.com/sherlocknieh/',
  description: '多引擎快捷跳转 + 划词搜索 + 右键搜图 + 链接标题复制',
  descriptionEn:
    'Quick multi-engines jump, selection search, right-click image search, and link title copy.',
  author: 'sherlocknieh & MUTED64 & iqxin & 锐经 & NLF(初始作者)',
  license: 'MIT',
  output: 'search-engines-jumper.user.js',
  // @match 的唯一来源，写法与 @match 一致；新增站点直接加一行
  sites: ['*://*/*'],
  connect: ['*'],
  // 按实际使用的 API 列出；构建时还会扫描产物补齐漏项
  grant: [
    'GM.addValueChangeListener',
    'GM.deleteValue',
    'GM.getValue',
    'GM.removeValueChangeListener',
    'GM.setValue',
    'GM_addStyle',
    'GM_addValueChangeListener',
    'GM_deleteValue',
    'GM_getValue',
    'GM_info',
    'GM_openInTab',
    'GM_registerMenuCommand',
    'GM_removeValueChangeListener',
    'GM_setValue',
    'GM_xmlhttpRequest',
    'window.onurlchange',
  ],
  // 不写 runAt：沿用脚本管理器默认注入时机，避免改变现有启动行为
  noframes: true,
};
