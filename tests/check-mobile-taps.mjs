// tests/check-mobile-taps.mjs —— 手机横屏视口下点筹码/点卡牌/点金色 快速核对
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const EXE =
  'C:\\Users\\18531\\.workbuddy\\binaries\\node\\workspace\\node_modules\\agent-browser\\bin\\agent-browser-win32-x64.exe';
const ROOT = 'C:\\Users\\18531\\Desktop\\璀璨宝石';
const URL = process.argv[2] || 'http://127.0.0.1:5178/';
const TAG = process.argv[3] || 'local';
const REPORT = ROOT + '\\tests\\mobile-taps-report.txt';
const out = [];
const run = (label, args, timeout = 30000) => {
  let text;
  try {
    text = execFileSync(EXE, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26, timeout }) || '(none)';
  } catch (e) {
    text = `### FAILED ${e.status} ${e.stderr || ''} ${e.stdout || ''}`;
  }
  out.push(`===== ${label} =====\n${text}\n`);
  fs.writeFileSync(REPORT, out.join('\n'), 'utf8');
  return text;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

run('close', ['close', '--all']);
run('open', ['open', URL, '--init-script', ROOT + '\\tests\\init.js']);
run('viewport', ['set', 'viewport', '844', '390']);
await sleep(2800);

run('①手机横屏点筹码', ['eval', `(function(){
  const A = window.__splendor;
  A.settings.aiDelay = 100000;
  const tap = (x, y, z) => { const n = A.ndcOf(x, y, z); return A.clickNdc(n.x, n.y); };
  const chips = () => Array.from(document.getElementById('selectionChips').children).map(e => e.textContent);
  const o = {};
  tap(-2.75, 0.3, 3.1);  o.step1 = chips();                 // 钻石
  tap(-1.65, 0.3, 3.1);  o.step2 = chips();                 // +蓝宝石
  tap(-2.75, 0.3, 3.1);  o.step3 = chips();                 // 钻石取消(只剩蓝)
  tap(2.75, 0.2, 3.1);   o.gold = { chips: chips(), supply: A.state().supply.GOLD };  // 金色点不动
  return JSON.stringify(o);
})()`]);

run('②手机横屏点卡牌', ['eval', `(function(){
  const A = window.__splendor;
  const n = A.ndcOf(-0.8, 0.45, 1.8);
  A.clickNdc(n.x, n.y);
  const chips = Array.from(document.getElementById('selectionChips').children).map(e => e.textContent);
  const btns = Array.from(document.querySelectorAll('#actionButtons .btn')).map(b => b.textContent);
  return JSON.stringify({ chips, btns, hint: document.getElementById('hintText').textContent });
})()`]);

run('③手机横屏截图', ['screenshot', ROOT + '\\tests\\shot-mobile-taps.png']);
run('close all', ['close', '--all']);
console.log('done');
