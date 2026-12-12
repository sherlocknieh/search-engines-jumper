/**
 * Canvas 渲染型文档的选区适配。
 *
 * 腾讯文档 Doc 把正文画在分页 canvas 上，隐藏的 contenteditable 是空的，
 * document 选区永远读不到正文。页面内部仍维护 GCP 选区，这里把它翻译成
 * 与原生 Selection 相同形状的结果：文字给搜索引擎，getRangeAt 的矩形给浮层定位。
 *
 * 这些字段属于腾讯文档内部实现：入口缺失、范围为空或读取抛错时返回 null，
 * 调用方继续走原生选区，不影响其它站点。
 */
import { unsafeWindow } from '$';

/** 使用同一套 Melo Canvas 引擎的文档站 */
const CANVAS_DOC_HOSTS = new Set(['docs.qq.com', 'doc.weixin.qq.com']);

/** 无选区时的空矩形，供浮层退回顶部居中 */
const EMPTY_RECT = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };

/** 页面的真实 window：油猴沙箱里要经 unsafeWindow 才能读到站点内部对象 */
function pageWindow() {
  if (typeof unsafeWindow !== 'undefined' && unsafeWindow) {
    // Firefox 的 Xray 包装要把页面对象剥出来才能读站点自定义字段
    try {
      return unsafeWindow.wrappedJSObject || unsafeWindow;
    } catch (e) {
      return unsafeWindow;
    }
  }
  return typeof window !== 'undefined' ? window : null;
}

/**
 * 腾讯文档 Doc 的编辑器实例；不是该站或不是 Melo 引擎时返回 null。
 * @param {Window | null} win
 */
function meloEditor(win) {
  try {
    const host = win?.location?.hostname;
    if (!host || !CANVAS_DOC_HOSTS.has(host)) return null;
    const editor = win?.pad?.editor;
    return editor?.isMeloEditor && editor.selection ? editor : null;
  } catch (e) {
    return null;
  }
}

/**
 * 当前焦点是否仍归正文编辑器。标题、评论等普通输入框里的选区不能被旧正文选区盖住。
 * @param {Document} doc
 */
function isCanvasEditorFocused(doc) {
  const active = doc?.activeElement;
  if (!active) return true;
  if (active.id === 'melo-hidden-editor' || active.closest?.('.hidden-editor')) return true;
  if (active.isContentEditable) return false;
  const tag = active.tagName;
  return tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT';
}

/** 站点选区核心对象：优先公开方法，旧版直接暴露 _coreRange */
function selectionCore(editor) {
  return editor.selection.getCoreRange?.() ?? editor.selection._coreRange ?? null;
}

/**
 * 按 GCP 范围从文字流取选中文字。\r 是段落分隔、\f 是分页符，统一成换行；
 * 首尾换行来自范围边界上的段落标记，不属于用户选中的内容。
 */
function selectedText(editor, gcp) {
  try {
    const core = selectionCore(editor);
    const stream = core?.dataStream?.getTextStream?.();
    const raw = stream?.readText?.(gcp.gcpBegin, gcp.len);
    if (typeof raw !== 'string') return '';
    return raw
      .replace(/\r\n?/g, '\n')
      .replace(/\f/g, '\n')
      .replace(/\u200b/g, '')
      .replace(/^\n+|\n+$/g, '');
  } catch (e) {
    return '';
  }
}

/**
 * 整篇文档的渲染面矩形。GCP 的文档坐标是跨页连续的，不能拿选区所在分页当原点；
 * surfaceDom 覆盖所有分页，滚动时矩形同步移动。
 */
function documentSurfaceRect(editor, doc) {
  try {
    const rect = editor._view?.surfaceDom?.getBoundingClientRect?.();
    if (rect && rect.width > 1 && rect.height > 1) return rect;
  } catch (e) {
    // 旧版页面没有 surfaceDom，继续找外层容器
  }
  try {
    const wrapper = doc?.getElementById?.('zoomable-content-canvas');
    const rect = wrapper?.getBoundingClientRect?.();
    if (rect && rect.width > 1 && rect.height > 1) return rect;
  } catch (e) {
    // ignore
  }
  return null;
}

/** 页面内边距：文档坐标只覆盖内容区，surfaceDom 还包含留白 */
function documentPadding(editor) {
  try {
    return editor._view?.getPadding?.() ?? { top: 0, left: 0, right: 0, bottom: 0 };
  } catch (e) {
    return { top: 0, left: 0, right: 0, bottom: 0 };
  }
}

/**
 * 把 viewSelection 的文档坐标换成视口矩形。
 * 内容区宽度与文档宽度同源，按两者比例适配页面缩放。
 * @param {object | null} point getViewSelection() 的 archor/focus
 * @param {DOMRect} surface 整篇文档的渲染面
 * @param {{top:number,left:number,right:number,bottom:number}} padding 渲染面内边距
 */
function pointRect(point, surface, padding) {
  const offset = point?.getDocumentOffset?.();
  if (!offset) return null;
  const contentWidth = surface.width - padding.left - padding.right;
  const docWidth = Number(offset.docWidth);
  const scale = docWidth > 0 && contentWidth > 0 ? contentWidth / docWidth : 1;
  const height = Math.max(1, Number(point.caretHeight?.()) || 1) * scale;
  const left = surface.left + padding.left * scale + (Number(offset.x) || 0) * scale;
  const top = surface.top + padding.top * scale + (Number(offset.y) || 0) * scale;
  return { left, top, right: left, bottom: top + height, width: 0, height };
}

/**
 * 选区在视口里的包围盒：同一行覆盖整段，跨行时从首行起点延到行尾；
 * 拿不到位置时返回 null，浮层会退回顶部居中。
 */
function selectionRect(editor, doc) {
  try {
    const surface = documentSurfaceRect(editor, doc);
    if (!surface) return null;
    const padding = documentPadding(editor);
    const viewInfo = editor._view?.getViewSelection?.();
    const start = pointRect(viewInfo?.archor ?? viewInfo?.anchor, surface, padding);
    const end = pointRect(viewInfo?.focus, surface, padding);
    if (start && end && Math.abs(start.top - end.top) < 1) {
      const left = Math.min(start.left, end.left);
      const right = Math.max(start.left, end.left);
      return {
        left,
        top: start.top,
        right,
        bottom: start.bottom,
        width: right - left,
        height: start.height,
      };
    }
    if (start) {
      const right = Math.max(start.left, surface.right - padding.right);
      return { ...start, right, width: right - start.left };
    }
    return end;
  } catch (e) {
    return null;
  }
}

/**
 * 让调用方可以按原生 Selection 使用：toString 给关键词，getRangeAt 给定位矩形。
 * cloneRange 返回 null，复制动作据此退回纯文本写入（Canvas 选区没有 DOM Range）。
 */
function selectionProxy(editor, doc, text) {
  const range = {
    cloneRange: () => null,
    getBoundingClientRect: () => selectionRect(editor, doc) || EMPTY_RECT,
  };
  return {
    isCollapsed: false,
    rangeCount: 1,
    toString: () => text,
    getRangeAt: (index = 0) => (index === 0 ? range : null),
  };
}

/**
 * 读取 Canvas 文档的选文与定位矩形。
 * @param {{doc?: Document, win?: Window | null}} [options]
 * @returns {{text: string, selection: Selection} | null}
 */
export function readCanvasSelection({ doc = document, win = pageWindow() } = {}) {
  const editor = meloEditor(win);
  if (!editor || !isCanvasEditorFocused(doc)) return null;
  let gcp;
  try {
    if (editor.selection.isCollapse?.()) return null;
    gcp = editor.selection.gcpRange ?? selectionCore(editor)?.gcpRange?.();
  } catch (e) {
    return null;
  }
  if (!gcp || !(Number(gcp.len) > 0)) return null;
  const text = selectedText(editor, gcp);
  if (!text) return null;
  return { text, selection: selectionProxy(editor, doc, text) };
}
