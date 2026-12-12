import { afterEach, describe, expect, it } from 'vitest';
import { readCanvasSelection } from '../src/core/canvasSelection.js';
import { getSelectedText } from '../src/core/selection.js';
import { __setUnsafeWindow } from './stubs/gm.js';

function point(x, y, docWidth = 800) {
  return {
    getDocumentOffset: () => ({ x, y, docWidth, docHeight: 8000 }),
    caretHeight: () => 30,
  };
}

function editor({
  text = '课程报告',
  begin = 2,
  len = 4,
  collapsed = false,
  start = point(10, 20),
  end = point(110, 20),
  surfaceRect = { left: 100, top: 200, right: 900, bottom: 1200, width: 800, height: 1000 },
} = {}) {
  return {
    isMeloEditor: true,
    selection: {
      isCollapse: () => collapsed,
      gcpRange: { gcpBegin: begin, len },
      getCoreRange: () => ({
        dataStream: { getTextStream: () => ({ readText: () => text }) },
      }),
    },
    _view: {
      getViewSelection: () => ({ archor: start, focus: end }),
      surfaceDom: { getBoundingClientRect: () => surfaceRect },
      getPadding: () => ({ top: 0, left: 0, right: 0, bottom: 0 }),
    },
  };
}

function page(canvasEditor, { activeElement } = {}) {
  const hidden = { id: 'melo-hidden-editor', tagName: 'DIV', isContentEditable: true };
  return {
    activeElement: activeElement === undefined ? hidden : activeElement,
    getElementById: () => hidden,
    win: { location: { hostname: 'docs.qq.com' }, pad: { editor: canvasEditor } },
  };
}

describe('readCanvasSelection', () => {
  it('从 GCP 范围取文字，并把 \r/\f 归一成换行', () => {
    const fakeDoc = page(editor({ text: '\r课程报告\r\f\r' }));
    const info = readCanvasSelection({ doc: fakeDoc, win: fakeDoc.win });
    expect(info.text).toBe('课程报告');
    expect(info.selection.toString()).toBe('课程报告');
  });

  it('同一行选区用首尾坐标围出定位矩形', () => {
    const fakeDoc = page(editor());
    const info = readCanvasSelection({ doc: fakeDoc, win: fakeDoc.win });
    const rect = info.selection.getRangeAt(0).getBoundingClientRect();
    expect(rect).toMatchObject({ left: 110, top: 220, right: 210, bottom: 250, height: 30 });
  });

  it('跨行选区从首行起点延到行尾，浮层仍贴在文字旁', () => {
    const fakeDoc = page(editor({ end: point(110, 60) }));
    const info = readCanvasSelection({ doc: fakeDoc, win: fakeDoc.win });
    expect(info.selection.getRangeAt(0).getBoundingClientRect()).toMatchObject({
      left: 110,
      top: 220,
      right: 900,
      height: 30,
    });
  });

  it('折叠、空范围与读取失败都不接管', () => {
    for (const fakeDoc of [
      page(editor({ collapsed: true })),
      page(editor({ len: 0 })),
      page({
        ...editor(),
        selection: {
          isCollapse: () => false,
          gcpRange: { gcpBegin: 0, len: 1 },
          getCoreRange: () => {
            throw new Error('站点改版');
          },
        },
      }),
    ]) {
      expect(readCanvasSelection({ doc: fakeDoc, win: fakeDoc.win })).toBeNull();
    }
  });

  it('非腾讯文档或非 Melo 引擎不接管', () => {
    const fakeDoc = page(editor());
    expect(
      readCanvasSelection({
        doc: fakeDoc,
        win: { location: { hostname: 'example.com' }, pad: fakeDoc.win.pad },
      }),
    ).toBeNull();
    expect(
      readCanvasSelection({
        doc: fakeDoc,
        win: { location: { hostname: 'docs.qq.com' }, pad: { editor: { selection: {} } } },
      }),
    ).toBeNull();
  });

  it('焦点在标题等输入框时不拿旧正文选区', () => {
    const input = { tagName: 'INPUT', isContentEditable: false };
    const fakeDoc = page(editor(), { activeElement: input });
    expect(readCanvasSelection({ doc: fakeDoc, win: fakeDoc.win })).toBeNull();
  });

  it('定位渲染面缺失时仍返回文字，矩形退回零点', () => {
    const canvasEditor = editor();
    delete canvasEditor._view.surfaceDom;
    const fakeDoc = page(canvasEditor);
    fakeDoc.getElementById = () => null;
    const info = readCanvasSelection({ doc: fakeDoc, win: fakeDoc.win });
    expect(info.text).toBe('课程报告');
    expect(info.selection.getRangeAt(0).getBoundingClientRect()).toEqual({
      left: 0,
      top: 0,
      right: 0,
      bottom: 0,
      width: 0,
      height: 0,
    });
  });
});

describe('Canvas 正文选区按输入框内划词处理', () => {
  afterEach(() => __setUnsafeWindow(undefined));

  it('关闭时忽略，开启时读取腾讯文档正文选区', () => {
    const fakeDoc = page(editor());
    __setUnsafeWindow(fakeDoc.win);
    expect(getSelectedText({ doc: fakeDoc })).toBe('');
    expect(getSelectedText({ includeInput: true, doc: fakeDoc })).toBe('课程报告');
  });
});
