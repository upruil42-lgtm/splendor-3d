// tests/probe-touch.mjs —— 探查设备模拟下的触摸/屏幕信息，用于确定检测条件
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const EXE =
  'C:\\Users\\18531\\.workbuddy\\binaries\\node\\workspace\\node_modules\\agent-browser\\bin\\agent-browser-win32-x64.exe';
const ROOT = 'C:\\Users\\18531\\Desktop\\璀璨宝石';
const URL = 'http://127.0.0.1:5178/';
const out = [];
const run = (label, args) => {
  let text;
  try {
    text = execFileSync(EXE, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26, timeout: 60000 }) || '(none)';
  } catch (e) {
    text = `### FAILED ${e.status} ${e.stderr || ''}`;
  }
  out.push(`===== ${label} =====\n${text}\n`);
  fs.writeFileSync(ROOT + '\\tests\\touch-report.txt', out.join('\n'), 'utf8');
  return text;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const JS = `JSON.stringify({
  maxTouchPoints: navigator.maxTouchPoints,
  msMaxTouchPoints: navigator.msMaxTouchPoints || 0,
  ontouchstart: 'ontouchstart' in window,
  coarse: matchMedia('(pointer: coarse)').matches,
  fine: matchMedia('(pointer: fine)').matches,
  anyCoarse: matchMedia('(any-pointer: coarse)').matches,
  hoverNone: matchMedia('(hover: none)').matches,
  screen: [screen.width, screen.height],
  outer: [outerWidth, outerHeight],
  inner: [innerWidth, innerHeight],
  ua: (navigator.userAgent||'').slice(0, 90),
  htmlClass: document.documentElement.className,
})`;

run('close', ['close', '--all']);
run('open', ['open', URL]);
run('set device iPhone 12', ['set', 'device', 'iPhone 12']);
run('reload', ['reload']);
await sleep(2500);
run('portrait probe', ['eval', JS]);
run('to landscape viewport', ['set', 'viewport', '844', '390']);
await sleep(800);
run('landscape probe', ['eval', JS]);

// 干净桌面会话
run('close2', ['close', '--all']);
run('open desktop', ['open', URL]);
await sleep(2000);
run('desktop probe', ['eval', JS]);
console.log('done');
