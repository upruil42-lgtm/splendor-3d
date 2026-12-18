// tests/check-standalone-land.mjs —— 单文件离线版的横屏提示层快速核对
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const EXE =
  'C:\\Users\\18531\\.workbuddy\\binaries\\node\\workspace\\node_modules\\agent-browser\\bin\\agent-browser-win32-x64.exe';
const ROOT = 'C:\\Users\\18531\\Desktop\\璀璨宝石';
const FILE = 'file:///C:/Users/18531/Desktop/%E7%92%80%E7%92%A8%E5%AE%9D%E7%9F%B3/%E7%92%80%E7%92%A8%E5%AE%9D%E7%9F%B3.html';
const out = [];
const run = (label, args) => {
  let text;
  try {
    text = execFileSync(EXE, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26, timeout: 60000 }) || '(none)';
  } catch (e) {
    text = `### FAILED ${e.status} ${e.stderr || ''} ${e.stdout || ''}`;
  }
  out.push(`===== ${label} =====\n${text}\n`);
  fs.writeFileSync(ROOT + '\\tests\\standalone-land-report.txt', out.join('\n'), 'utf8');
  return text;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

run('close', ['close', '--all']);
run('open file', ['open', FILE, '--init-script', ROOT + '\\tests\\init.js']);
run('set device iPhone 12', ['set', 'device', 'iPhone 12']);
run('reload', ['reload']);
await sleep(2800);
run('竖屏提示层', ['eval', `JSON.stringify({
  errs: window.__errs,
  isPhone: document.documentElement.classList.contains('is-phone'),
  rotate: getComputedStyle(document.getElementById('rotate')).display,
  stage: getComputedStyle(document.getElementById('stage')).visibility,
  fullBtn: !document.getElementById('btnFull').classList.contains('hidden'),
  seats: window.__splendor ? window.__splendor.state().players.length : 0,
})`]);
run('竖屏截图', ['screenshot', ROOT + '\\tests\\shot-sa-rot.png']);
run('横屏视口', ['set', 'viewport', '844', '390']);
await sleep(900);
run('横屏状态', ['eval', `JSON.stringify({
  rotate: getComputedStyle(document.getElementById('rotate')).display,
  stage: getComputedStyle(document.getElementById('stage')).visibility,
  errs: window.__errs,
})`]);
run('横屏截图', ['screenshot', ROOT + '\\tests\\shot-sa-land.png']);
run('close all', ['close', '--all']);
console.log('done');
