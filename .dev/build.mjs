#!/usr/bin/env node
/**
 * 构建入口（`nub run build`）：用 .dev/version.txt 的当前版本构建到 dist/。
 *
 * 版本号只在发布时（.dev/release.mjs）递增；本命令不改版本，供调试或本地验证使用。
 */
import path from 'node:path';
import { build } from 'vite';
import { buildOptions } from './userscript.mjs';
import { readVersion } from './version.mjs';

const root = path.resolve(import.meta.dirname, '..');
const version = readVersion(path.join(root, '.dev', 'version.txt'));

if (!version) {
  console.error('✗ 缺少 .dev/version.txt，请先从仓库恢复或用 .dev/release.mjs 发布');
  process.exit(1);
}

console.log(`版本: ${version}\n`);
await build(buildOptions({ root, outDir: 'dist', version }));
console.log(`\n✓ 版本 ${version} 构建完成`);
