// tests/shot-cards.mjs —— 卡面可读性截图：整桌 + 贴近看三级/一级市场
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const EXE =
  'C:\\Users\\18531\\.workbuddy\\binaries\\node\\workspace\\node_modules\\agent-browser\\bin\\agent-browser-win32-x64.exe';
const ROOT = 'C:\\Users\\18531\\Desktop\\璀璨宝石';
const REPORT = ROOT + '\\tests\\cards-report.txt';
const URL = 'http://127.0.0.1:5178/';

const run = (label, args, timeout = 30000) => {
  let text;
  try {
    const out = execFileSync(EXE, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26, timeout });
    text = out || '(no output)';
  } catch (e) {
    text = `### FAILED exit=${e.status} ${e.stderr || ''} ${e.message || ''}`;
  }
  fs.appendFileSync(REPORT, `===== ${label} =====\n${text}\n\n`, 'utf8');
  return text;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const look = (cz, camY, camZ) => `(function(){
  const A = window.__splendor; if(!A) return 'no splendor';
  const s = A.stage;
  s.controls.target.set(0, 0, ${cz});
  s.camera.position.set(0, ${camY}, ${camZ});
  s.controls.update();
  s.needsRender = true;
  return 'ok';
})()`;

fs.writeFileSync(REPORT, '', 'utf8');
run('close', ['close', '--all'], 15000);
run('open', ['open', URL, '--init-script', ROOT + '\\tests\\init.js'], 30000);
run('viewport', ['set', 'viewport', '1600', '900'], 15000);
await sleep(3500);

run('整桌截图', ['screenshot', ROOT + '\\tests\\shot-cards-all.png']);
run('贴近三级行', ['eval', look(-2.4, 4.2, 0.6)], 20000);
await sleep(900);
run('三级行截图', ['screenshot', ROOT + '\\tests\\shot-cards-l3.png']);

run('贴近一级行', ['eval', look(1.8, 4.2, 4.8)], 20000);
await sleep(900);
run('一级行截图', ['screenshot', ROOT + '\\tests\\shot-cards-l1.png']);

run('贴近贵族', ['eval', look(-4.0, 4.0, -1.2)], 20000);
await sleep(900);
run('贵族截图', ['screenshot', ROOT + '\\tests\\shot-cards-noble.png']);

run('报错', ['eval', 'JSON.stringify(window.__errs||[])'], 20000);
console.log('done');
