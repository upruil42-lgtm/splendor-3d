import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const EXE =
  'C:\\Users\\18531\\.workbuddy\\binaries\\node\\workspace\\node_modules\\agent-browser\\bin\\agent-browser-win32-x64.exe';

const report = [];
const run = (label, args, timeout = 30000) => {
  let text;
  try {
    const out = execFileSync(EXE, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26, timeout });
    text = out || '(no output)';
  } catch (e) {
    const got = (e.stdout || '').trim();
    text = got ? got + `\n(timed out after ${timeout}ms but produced output)` : `### FAILED exit=${e.status} ${e.stderr || ''} ${e.message || ''}`;
  }
  report.push(`===== ${label} =====\n${text}\n`);
  fs.writeFileSync('C:\\Users\\18531\\Desktop\\璀璨宝石\\tests\\interact-report.txt', report.join('\n'), 'utf8');
  return text;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const EVAL = (label, js) => run(label, ['eval', js]);

const URL = 'http://127.0.0.1:5178/';

run('close', ['close', '--all'], 15000);
run('open', ['open', URL, '--init-script', 'C:\\Users\\18531\\Desktop\\璀璨宝石\\tests\\init.js'], 30000);
run('viewport', ['set', 'viewport', '1600', '900'], 15000);
run('reload', ['reload'], 30000);
await sleep(3000);

EVAL('初始状态', `JSON.stringify({
  errs: window.__errs,
  turn: document.getElementById('turnText').textContent,
  round: document.getElementById('roundNo').textContent,
  hint: document.getElementById('hintText').textContent,
})`);

// 1. 点白色筹码一次 -> 应出现"钻石 ×1"
EVAL('点白色筹码', `(function(){
  const A = window.__splendor;
  const n = A.ndcOf(-2.75, 0.3, 2.5);
  A.clickNdc(n.x, n.y);
  return JSON.stringify({ chips: document.getElementById('selectionChips').textContent, hint: document.getElementById('hintText').textContent });
})()`);

// 2. 再点一次 -> 同色 2 枚
EVAL('再点白色筹码', `(function(){
  const A = window.__splendor;
  const n = A.ndcOf(-2.75, 0.3, 2.5);
  A.clickNdc(n.x, n.y);
  return JSON.stringify({ chips: document.getElementById('selectionChips').textContent, buttons: [...document.querySelectorAll('#actionButtons .btn')].map(b=>b.textContent+(b.disabled?'(禁)':'')) });
})()`);

// 3. 确认拿取
EVAL('确认拿取', `(function(){
  const btn = [...document.querySelectorAll('#actionButtons .btn')].find(b=>b.textContent.includes('拿取') && !b.disabled);
  if (!btn) return 'NO-BUTTON';
  btn.click();
  return 'clicked';
})()`);
await sleep(900);

EVAL('拿取后状态', `JSON.stringify({
  errs: window.__errs,
  turn: document.getElementById('turnText').textContent,
  meTokens: window.__splendor.state().players[0].tokens,
  supply: window.__splendor.state().supply,
})`);

// 4. 等电脑走完一轮
for (let i = 0; i < 10; i++) {
  await sleep(1200);
  const t = run('轮询' + i, ['eval', `JSON.stringify({turn: document.getElementById('turnText').textContent, log: document.getElementById('log').children.length, over: window.__splendor.state().over})`]);
  if (t.includes('你 的行动') || t.includes('over\\":true')) break;
}

// 5. 点一张市场卡
EVAL('点一级市场卡', `(function(){
  const A = window.__splendor;
  const n = A.ndcOf(-1.65, 0.1, 0.8);
  A.clickNdc(n.x, n.y);
  return JSON.stringify({ buttons: [...document.querySelectorAll('#actionButtons .btn')].map(b=>b.textContent+(b.disabled?'(禁)':'')), hint: document.getElementById('hintText').textContent });
})()`);

// 6. 点三级市场卡
EVAL('点三级市场卡', `(function(){
  const A = window.__splendor;
  const n = A.ndcOf(-1.65, 0.1, -2.2);
  A.clickNdc(n.x, n.y);
  return JSON.stringify({ buttons: [...document.querySelectorAll('#actionButtons .btn')].map(b=>b.textContent+(b.disabled?'(禁)':'')), hint: document.getElementById('hintText').textContent });
})()`);

// 7. 预留一张卡（点牌堆盲抽）
EVAL('预留牌堆', `(function(){
  const A = window.__splendor;
  const n = A.ndcOf(-2.95, 0.2, 0.8);
  A.clickNdc(n.x, n.y);
  const ok = document.getElementById('mOk');
  if (!ok) return 'NO-MODAL';
  ok.click();
  return 'reserved';
})()`);
await sleep(900);

EVAL('预留后状态', `JSON.stringify({
  errs: window.__errs,
  turn: document.getElementById('turnText').textContent,
  reserved: window.__splendor.state().players[0].reserved.length,
  gold: window.__splendor.state().players[0].tokens.GOLD,
  log: [...document.getElementById('log').children].map(li=>li.textContent).slice(-4),
})`);

run('screenshot', ['screenshot', 'C:\\Users\\18531\\Desktop\\璀璨宝石\\tests\\shot3.png'], 30000);
console.log('done');
