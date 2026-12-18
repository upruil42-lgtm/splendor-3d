// 联机冒烟：加载主页（含联机 SDK），检查 JS 零报错 + 联机模块可用 + 面板可开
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
    text = got ? got + `\n(timed out but produced output)` : `### FAILED exit=${e.status} ${e.stderr || ''} ${e.message || ''}`;
  }
  report.push(`===== ${label} =====\n${text}\n`);
  fs.writeFileSync('C:\\Users\\18531\\Desktop\\璀璨宝石\\tests\\online-smoke-report.txt', report.join('\n'), 'utf8');
  return text;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const URL = process.argv[2] || 'http://127.0.0.1:5178/';
run('close', ['close', '--all'], 15000);
run('open', ['open', URL, '--init-script', 'C:\\Users\\18531\\Desktop\\璀璨宝石\\tests\\init.js'], 30000);
run('viewport', ['set', 'viewport', '1600', '900'], 15000);
run('reload', ['reload'], 30000);
await sleep(3500);

run('健康检查', [
  'eval',
  `JSON.stringify({
    errs: window.__errs || [],
    cloud: !!window.WorkBuddyCloud,
    btnOnline: !!document.getElementById('btnOnline'),
    game: !!window.__splendor && !!window.__splendor.state(),
    onlineApi: !!window.__splendor && typeof window.__splendor.online === 'function'
  })`,
]);

run('打开联机面板', [
  'eval',
  `(function(){
    document.getElementById('btnOnline').click();
    return JSON.stringify({ modal: !document.getElementById('overlay').classList.contains('hidden'),
      nameInput: !!document.querySelector('.online-input') });
  })()`,
]);

run('输入昵称进入主面板', [
  'eval',
  `(function(){
    const inp = document.querySelector('.online-input');
    if (!inp) return 'no input';
    inp.value = '测试员';
    const ok = document.getElementById('mOk');
    ok.click();
    return JSON.stringify({ menu: !!document.getElementById('onCreate') });
  })()`,
]);

run('关闭面板', [
  'eval',
  `(function(){ const c = document.getElementById('mClose'); if (c) c.click();
    return JSON.stringify({ closed: document.getElementById('overlay').classList.contains('hidden') }); })()`,
]);
