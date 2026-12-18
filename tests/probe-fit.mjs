// tests/probe-fit.mjs —— 隔离：是 fitCamera 没触发 change，还是渲染循环停了
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const EXE =
  'C:\\Users\\18531\\.workbuddy\\binaries\\node\\workspace\\node_modules\\agent-browser\\bin\\agent-browser-win32-x64.exe';
const ROOT = 'C:\\Users\\18531\\Desktop\\璀璨宝石';
const REPORT = ROOT + '\\tests\\fit-report.txt';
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
run('open', ['open', 'http://127.0.0.1:5178/', '--init-script', ROOT + '\\tests\\init.js'], 30000);
await sleep(2000);

EVAL('注入探针', `(() => {
  const S = window.__splendor;
  window.__fitCount = 0;
  window.__changeCount = 0;
  S.stage.controls.addEventListener('change', () => { window.__changeCount++; });
  const origSetSize = S.stage.renderer.setSize.bind(S.stage.renderer);
  S.stage.renderer.setSize = (w, h) => { window.__fitCount++; return origSetSize(w, h); };
  // 手动统计 fitCamera 调用：包装 stage.resize
  const origResize = S.stage.resize;
  S.stage.resize = () => { window.__fitCall = (window.__fitCall || 0) + 1; return origResize(); };
  return 'ok';
})()`);

run('set viewport', ['set', 'viewport', '1600', '900'], 15000);
await sleep(1200);
EVAL('resize 后探针', `JSON.stringify({
  renders: window.__renderCount,
  fitCalls: window.__fitCall || 0,
  setSizeCalls: window.__fitCount,
  changeEvents: window.__changeCount,
  needsRender: window.__splendor.stage.needsRender,
  camDist: +window.__splendor.stage.camera.position.distanceTo(window.__splendor.stage.controls.target).toFixed(2),
})`);

EVAL('手动置 needsRender', `window.__splendor.stage.needsRender = true; 'set'`);
await sleep(600);
EVAL('观察是否恢复渲染', `JSON.stringify({renders: window.__renderCount, needsRender: window.__splendor.stage.needsRender})`);

EVAL('手动调用 resize', `window.__splendor.stage.resize(); 'called'`);
await sleep(600);
EVAL('resize 后状态', `JSON.stringify({
  renders: window.__renderCount,
  changeEvents: window.__changeCount,
  needsRender: window.__splendor.stage.needsRender,
  camDist: +window.__splendor.stage.camera.position.distanceTo(window.__splendor.stage.controls.target).toFixed(2),
})`);
