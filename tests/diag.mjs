import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const EXE =
  'C:\\Users\\18531\\.workbuddy\\binaries\\node\\workspace\\node_modules\\agent-browser\\bin\\agent-browser-win32-x64.exe';
const run = (label, args, timeout = 40000) => {
  let text;
  try {
    const out = execFileSync(EXE, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26, timeout });
    text = out || '(no output)';
  } catch (e) {
    const got = (e.stdout || '').trim();
    text = got ? got + `\n(timed out but produced output)` : `### FAILED exit=${e.status} ${e.stderr || ''}`;
  }
  fs.appendFileSync('C:\\Users\\18531\\Desktop\\璀璨宝石\\tests\\diag.txt', `===== ${label} =====\n${text.slice(0, 3000)}\n`, 'utf8');
  return text;
};

fs.writeFileSync('C:\\Users\\18531\\Desktop\\璀璨宝石\\tests\\diag.txt', '', 'utf8');
run('网络层取 index.html', ['eval', `(async () => {
  const r = await fetch('/?t=' + Date.now(), { cache: 'no-store' });
  const t = await r.text();
  return JSON.stringify({ hasBtnOnline: t.includes('btnOnline'), hasCdn: t.includes('workbuddy-cloud-sdk'), len: t.length });
})()`, '--session', 'oa']);
run('main.js 内容', ['eval', `(async () => {
  const r = await fetch('/src/main.js?t=' + Date.now(), { cache: 'no-store' });
  const t = await r.text();
  return JSON.stringify({ hasOnlineImport: t.includes('net/online'), hasDoOnline: t.includes('doOnlineAction'), len: t.length });
})()`, '--session', 'oa']);
