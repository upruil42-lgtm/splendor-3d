// 快速语法自检：把 src 下的 ES 模块复制成 .mjs 后逐个 node --check
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const NODE = process.execPath;
const ROOT = 'C:\\Users\\18531\\Desktop\\璀璨宝石';
const TMP = path.join(ROOT, 'tests', '.syntax');
fs.rmSync(TMP, { recursive: true, force: true });
fs.mkdirSync(TMP, { recursive: true });

const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.js')) files.push(p);
  }
})(path.join(ROOT, 'src'));

const lines = [];
let bad = 0;
for (const f of files) {
  const rel = path.relative(ROOT, f).replace(/[\\/]/g, '_');
  const tmp = path.join(TMP, rel + '.mjs');
  fs.copyFileSync(f, tmp);
  try {
    execFileSync(NODE, ['--check', tmp], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    lines.push('OK   ' + rel);
  } catch (e) {
    bad++;
    lines.push('FAIL ' + rel + '\n' + (e.stderr || e.message));
  }
}
lines.push(bad === 0 ? '\n全部通过（' + files.length + ' 个文件）' : '\n有 ' + bad + ' 个文件语法有问题');
fs.writeFileSync(path.join(ROOT, 'tests', 'syntax-report.txt'), lines.join('\n'), 'utf8');
fs.rmSync(TMP, { recursive: true, force: true });
console.log('bad=' + bad);
