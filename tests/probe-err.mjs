// tests/probe-err.mjs —— 抓桌面 resize 时的 JS 报错
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const EXE =
  'C:\\Users\\18531\\.workbuddy\\binaries\\node\\workspace\\node_modules\\agent-browser\\bin\\agent-browser-win32-x64.exe';
const ROOT = 'C:\\Users\\18531\\Desktop\\璀璨宝石';
const REPORT = ROOT + '\\tests\\err-report.txt';
const report = [];
const run = (label, args, timeout = 30000) => {
  let text;
  try {
    text = execFileSync(EXE, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26, timeout }) || '(no output)';
  } catch (e) {
    text = `### FAILED ${e.status} ${e.stdout || ''} ${e.stderr || ''}`;
  }
  report.push(`===== ${label} =====\n${text}\n`);
  fs.writeFileSync(REPORT, report.join('\n'), 'utf8');
  return text;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

run('close', ['close', '--all'], 15000);
run('open', ['open', 'http://127.0.0.1:5178/', '--init-script', ROOT + '\\tests\\init.js'], 30000);
await sleep(2000);
run('console before', ['console']);
run('errors before', ['errors']);
run('set viewport', ['set', 'viewport', '1600', '900'], 15000);
await sleep(1500);
run('console after', ['console']);
run('errors after', ['errors']);
run('eval state', ['eval', `JSON.stringify({renders: window.__renderCount, errs: window.__errs, objs: window.__splendor ? window.__splendor.board.objects.size : -1})`]);
