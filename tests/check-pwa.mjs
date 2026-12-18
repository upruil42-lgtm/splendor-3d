// tests/check-pwa.mjs —— 验证「添加到主屏幕」能力：manifest 可解析、图标可达、页面无报错
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const EXE =
  'C:\\Users\\18531\\.workbuddy\\binaries\\node\\workspace\\node_modules\\agent-browser\\bin\\agent-browser-win32-x64.exe';
const ROOT = 'C:\\Users\\18531\\Desktop\\璀璨宝石';
const URL = process.argv[2] || 'http://127.0.0.1:5178/';
const TAG = process.argv[3] || 'local';
const REPORT = ROOT + `\\tests\\pwa-report-${TAG}.txt`;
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
await sleep(3500);

run('①PWA 自检', ['eval', `(async function(){
  const errs = window.__errs || [];
  const link = document.querySelector('link[rel="manifest"]');
  let mf = null;
  if (link) {
    try {
      const r = await fetch(link.href);
      mf = { ok: r.ok, type: r.headers.get('content-type') };
      if (mf.ok) {
        const j = await r.json();
        mf.name = j.name; mf.display = j.display; mf.orientation = j.orientation;
        mf.icons = (j.icons || []).map(i => i.sizes);
      }
    } catch (e) { mf = { err: String(e) }; }
  }
  const icons = ['icon-192.png','icon-512.png','icon-180.png'].map(n => {
    const el = document.querySelector('link[href$="' + n + '"]');
    return n + ':' + (el ? 'declared' : 'MISSING');
  });
  return JSON.stringify({
    title: document.title,
    manifestLink: link ? link.getAttribute('href') : null,
    manifest: mf,
    icons,
    errs,
    splendor: !!window.__splendor,
  });
})()`]);

run('②截图', ['screenshot', ROOT + `\\tests\\shot-pwa-${TAG}.png`]);
run('close all', ['close', '--all']);
console.log('done');
