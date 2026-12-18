// tests/shot-landscape.mjs —— 横屏实景截图
import { execFileSync } from 'node:child_process';

const EXE =
  'C:\\Users\\18531\\.workbuddy\\binaries\\node\\workspace\\node_modules\\agent-browser\\bin\\agent-browser-win32-x64.exe';
const ROOT = 'C:\\Users\\18531\\Desktop\\璀璨宝石';
const run = (args, timeout = 30000) => {
  try {
    return execFileSync(EXE, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26, timeout });
  } catch (e) {
    return `### FAILED ${e.status} ${e.stdout || ''} ${e.stderr || ''}`;
  }
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

run(['close', '--all'], 15000);
run(['open', 'http://127.0.0.1:5178/'], 30000);
run(['set', 'viewport', '844', '390'], 15000);
await sleep(2200);
run(['eval', `window.__splendor.hud ? 'n/a' : 'ok'`], 15000);
run(['eval', `document.querySelector('#overlay').classList.add('hidden'); 'closed'`], 15000);
await sleep(400);
console.log(run(['screenshot', ROOT + '\\tests\\shot-landscape2.png'], 30000));
