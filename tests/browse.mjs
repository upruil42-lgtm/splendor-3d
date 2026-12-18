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
  fs.writeFileSync('C:\\Users\\18531\\Desktop\\璀璨宝石\\tests\\browse-report.txt', report.join('\n'), 'utf8');
  return text;
};

const INIT = 'C:\\Users\\18531\\Desktop\\璀璨宝石\\tests\\init.js';
const URL = 'http://127.0.0.1:5178/';

run('close', ['close', '--all'], 15000);
run('open', ['open', URL, '--init-script', INIT], 30000);
run('viewport', ['set', 'viewport', '1600', '900'], 15000);
run('reload', ['reload'], 30000);
await new Promise((r) => setTimeout(r, 3500));
run('probe', ['eval', `JSON.stringify({
  title: document.title,
  loadingClass: (document.getElementById('loading')||{}).className,
  players: (document.getElementById('players')||{children:[]}).children.length,
  log: (document.getElementById('log')||{children:[]}).children.length,
  turn: (document.getElementById('turnText')||{}).textContent,
  errs: window.__errs || 'no-collector',
})`]);
run('errors', ['errors'], 15000);
run('console', ['console'], 15000);
run('screenshot', ['screenshot', 'C:\\Users\\18531\\Desktop\\璀璨宝石\\tests\\shot2.png'], 30000);
console.log('done');
