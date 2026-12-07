#!/usr/bin/env node
/**
 * 发布脚本: 按系统日期时间生成版本号, 校验、构建、提交并打标签。
 *
 * 用法:
 *   nub run release "feat: 支持 xxx"        # 正常发布
 *   nub run release "fix: 修复 xxx" --push  # 发布并推送分支与标签
 *   nub run release --dry-run               # 只打印将要使用的版本号
 *
 * 版本号格式为 YYYY.MM.DD.HHmm (本地时间), 若同一分钟内重复发布或系统时间回拨,
 * 会顺延到比当前版本更大的分钟, 保证版本号始终递增。
 */
import { spawnSync } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import project from '../project.config.js';
import { nextVersion, readVersion, writeVersion } from './version.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VERSION_FILE = path.join(root, '.dev', 'version.txt');
const DIST_PATH = path.join(root, 'dist', project.output);

const argv = process.argv.slice(2);
const flags = new Set(argv.filter((arg) => arg.startsWith('--')));
const push = flags.has('--push');
const dryRun = flags.has('--dry-run');
const message = argv
  .filter((arg) => !arg.startsWith('--'))
  .join(' ')
  .trim();

function run(command, args, description) {
  console.log(`\n▶ ${description}`);
  // Windows 下 spawn 不能直接执行 .cmd，需要交给 shell 解析
  const shell = process.platform === 'win32' && command.endsWith('.cmd');
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit', shell });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${description} 失败 (退出码 ${result.status})`);
}

const previousVersion = readVersion(VERSION_FILE);
let version;
try {
  version = nextVersion(previousVersion);
} catch (error) {
  console.error(`\n✗ ${error.message}`);
  process.exit(1);
}

const subject = message || `chore: 发布版本 ${version}`;
const commitMessage = subject.includes(version) ? subject : `${subject}\n\n发布版本: ${version}`;

console.log(`当前版本: ${previousVersion}`);
console.log(`发布版本: ${version}`);
if (dryRun) {
  console.log('\n(dry-run) 未做任何修改');
  process.exit(0);
}

try {
  writeVersion(VERSION_FILE, version);

  const nub = process.platform === 'win32' ? 'nub.exe' : 'nub';
  run(nub, ['run', 'lint'], '代码检查 (nub run lint)');
  run(nub, ['run', 'test'], '单元测试 (nub run test)');
  run(nub, ['run', 'build'], '构建产物 (nub run build)');

  const distSource = readFileSync(DIST_PATH, 'utf8');
  const distVersion = distSource.match(/\/\/ @version\s+(\S+)/)?.[1];
  if (distVersion !== version) {
    throw new Error(`构建产物版本号不一致: 期望 ${version}, 实际 ${distVersion}`);
  }

  run('git', ['add', '-A'], '暂存改动 (git add -A)');
  run('git', ['commit', '-m', commitMessage], `提交 (${subject})`);
  run('git', ['tag', `v${version}`], `创建标签 v${version}`);

  if (push) {
    run('git', ['push', 'origin', 'HEAD', '--tags'], '推送分支与标签 (git push)');
  }
} catch (error) {
  // 构建失败时不留下未发布的版本号
  if (previousVersion) writeVersion(VERSION_FILE, previousVersion);
  else rmSync(VERSION_FILE, { force: true });
  console.error(`\n✗ 发布失败: ${error.message}`);
  console.error('已还原 .dev/version.txt, 请修复后重试。');
  process.exit(1);
}

console.log(`\n✓ 发布完成: ${version}`);
if (!push) console.log('提示: 使用 --push 可自动推送分支与标签。');
