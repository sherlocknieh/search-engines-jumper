/**
 * 自建 userscript 构建插件，同时是元数据与构建选项的组装点。
 *
 * 构建脚本与调试服务都用 Vite 编程式 API 加载本插件，不依赖 vite.config.js。只做两件事：
 * 1. 把入口按 Vite lib 模式打成单文件 IIFE（`import.meta.glob` 与资源内联仍由 Vite 处理）；
 * 2. 在产物顶部生成 `==UserScript==` 元数据块，并按代码里实际用到的全局补 `@grant`。
 *
 * 产物不压缩：dist 的 diff 看得清，便于 review 与热更新对比。
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';
import project from '../project.config.js';
import vueStyleToShadow from './vueStyleToShadow.js';

// 入口固定，换入口只改这里
const ENTRY = 'src/main.js';

// 源码统一从 `$` 导入 GM API：构建时指向读取全局的垫片，测试时指向 test/stubs/gm.js
const GM_MODULE = fileURLToPath(new URL('../src/core/gm.js', import.meta.url));

const ICON = `data:image/svg+xml;base64,${readFileSync(
  new URL('../src/assets/icon.svg', import.meta.url),
).toString('base64')}`;

// 扫描产物里实际引用的脚本管理器全局，自动补 @grant
const GRANT_PATTERN = /\b(?:GM_[A-Za-z0-9_]+|unsafeWindow)\b/g;

function toList(value) {
  return Array.isArray(value) ? value.filter(Boolean) : value ? [value] : [];
}

// 空串表示只有键、没有值的元数据（如 @noframes）
function toRows([key, value]) {
  if (value === '') return [[key, '']];
  return toList(value).map((item) => [key, item]);
}

// 按 metadata 对象的键顺序输出；要加元数据字段，直接往 metadata() 里写即可
function renderHeader(meta) {
  const rows = Object.entries(meta).flatMap(toRows);
  const width = Math.max(...rows.map(([key]) => key.length)) + 2;

  return [
    '// ==UserScript==',
    ...rows.map(([key, value]) => `// @${key.padEnd(width)}${value}`.trimEnd()),
    '// ==/UserScript==',
  ].join('\n');
}

function metadata(version, dev) {
  return {
    name: dev ? project.devName : project.name,
    namespace: project.namespace,
    version,
    author: project.author,
    description: project.description,
    'description:en': project.descriptionEn,
    license: project.license,
    icon: ICON,
    // @match 由 project.config.js 的 sites 表统一生成
    match: project.sites,
    connect: project.connect,
    // 默认 @grant none：不建沙箱，脚本直接跑在页面上下文，无 GM_* 与 unsafeWindow。
    // 需要 GM_* 时在 project.config.js 把 grant 改成数组，下面的扫描会自动补齐。
    grant: project.grant ?? 'none',
    // 不写 run-at：沿用脚本管理器默认注入时机，迁移前后启动行为不变
    ...(project.noframes ? { noframes: '' } : {}),
  };
}

// version 必须由调用方传入（正式版来自 .dev/version.txt）；
// 传函数时每次构建都取一次，dev 的 watch 重建才能让版本号递增
export default function userscript({ version, dev = false } = {}) {
  if (!version) throw new Error('userscript: 缺少 version');

  return {
    name: 'userscript',
    apply: 'build',
    config() {
      return {
        // lib 模式不会自动替换 process.env.NODE_ENV，不显式定义会把 Vue 的 dev 分支打进产物
        define: { 'process.env.NODE_ENV': JSON.stringify('production') },
        // 源码里的 `$` 在测试中由 vitest.config.js 指向内存 stub，构建时指向真实全局
        resolve: { alias: [{ find: /^\$$/, replacement: GM_MODULE }] },
        build: {
          target: 'esnext',
          modulePreload: false,
          minify: false,
          rolldownOptions: {
            // 不把模块边界注释写进产物
            experimental: { attachDebugInfo: 'none' },
            output: {
              intro: "'use strict'",
              comments: false,
            },
          },
          lib: {
            entry: ENTRY,
            formats: ['iife'],
            name: '__expose__',
            fileName: () => project.output,
          },
        },
      };
    },
    generateBundle(_outputOptions, bundle) {
      const meta = metadata(typeof version === 'function' ? version() : version, dev);
      const preset = toList(meta.grant);
      // @grant none 必须单独出现，混入其它 grant 会退回沙箱，所以此时不做扫描
      const scan = !preset.includes('none');
      for (const item of Object.values(bundle)) {
        if (item.type !== 'chunk' || !item.isEntry) continue;
        const detected = scan ? (item.code.match(GRANT_PATTERN) ?? []) : [];
        const grant = [...new Set([...preset, ...detected])].sort();
        item.code = `${renderHeader({ ...meta, grant })}\n\n${item.code}`;
      }
    },
  };
}

// 构建入口与调试服务共用这里的配置，只传差异，避免两处各写一遍
export function buildOptions({ root, outDir, dev = false, version }) {
  return {
    root,
    configFile: false,
    plugins: [vueStyleToShadow(), vue(), userscript({ version, dev })],
    build: { outDir, ...(dev ? { watch: {} } : {}) },
  };
}
