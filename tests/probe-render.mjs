// tests/probe-render.mjs —— 排查桌面端 canvas 空白
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const EXE =
  'C:\\Users\\18531\\.workbuddy\\binaries\\node\\workspace\\node_modules\\agent-browser\\bin\\agent-browser-win32-x64.exe';
const ROOT = 'C:\\Users\\18531\\Desktop\\璀璨宝石';
const REPORT = ROOT + '\\tests\\render-report.txt';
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
const EVAL = (l, js) => run(l, ['eval', js]);

run('close', ['close', '--all'], 15000);
run('open', ['open', 'http://127.0.0.1:5178/'], 30000);
await sleep(2000);
EVAL('默认视口', `JSON.stringify({renders: window.__renderCount, hidden: document.hidden, hasApp: !!window.__splendor})`);
run('set viewport', ['set', 'viewport', '1600', '900'], 15000);
await sleep(1200);
EVAL('改视口后', `JSON.stringify({
  renders: window.__renderCount,
  hidden: document.hidden,
  canvasW: document.querySelector('#stage canvas') ? document.querySelector('#stage canvas').width : -1,
  canvasH: document.querySelector('#stage canvas') ? document.querySelector('#stage canvas').height : -1,
  objs: window.__splendor.board.objects.size,
  needsRender: window.__splendor.stage.needsRender,
  errs: window.__errs,
})`);
await sleep(1500);
EVAL('再等一会', `JSON.stringify({renders: window.__renderCount, needsRender: window.__splendor.stage.needsRender})`);
