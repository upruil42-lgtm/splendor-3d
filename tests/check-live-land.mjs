// tests/check-live-land.mjs —— 线上链接的横屏改造核对（手机视口）
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const EXE =
  'C:\\Users\\18531\\.workbuddy\\binaries\\node\\workspace\\node_modules\\agent-browser\\bin\\agent-browser-win32-x64.exe';
const ROOT = 'C:\\Users\\18531\\Desktop\\璀璨宝石';
const URL = 'https://splendor-3d.app.workbuddy.host/';
const out = [];
const run = (label, args) => {
  let text;
  try {
    text = execFileSync(EXE, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26, timeout: 90000 }) || '(none)';
  } catch (e) {
    text = `### FAILED ${e.status} ${e.stderr || ''} ${e.stdout || ''}`;
  }
  out.push(`===== ${label} =====\n${text}\n`);
  fs.writeFileSync(ROOT + '\\tests\\live-land-report.txt', out.join('\n'), 'utf8');
  return text;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

run('close', ['close', '--all']);
run('open live', ['open', URL, '--init-script', ROOT + '\\tests\\init.js']);
run('set device iPhone 12', ['set', 'device', 'iPhone 12']);
run('reload', ['reload']);
await sleep(4500);
run('竖屏核对', ['eval', `JSON.stringify({
  errs: window.__errs,
  isPhone: document.documentElement.classList.contains('is-phone'),
  rotate: getComputedStyle(document.getElementById('rotate')).display,
  stage: getComputedStyle(document.getElementById('stage')).visibility,
  fullBtn: !document.getElementById('btnFull').classList.contains('hidden'),
  seats: window.__splendor ? window.__splendor.state().players.length : 0,
})`]);
run('竖屏截图', ['screenshot', ROOT + '\\tests\\shot-live-rot.png']);
run('横屏视口', ['set', 'viewport', '844', '390']);
await sleep(1200);
run('横屏核对', ['eval', `(function(){
  const S = window.__splendor; if (!S) return JSON.stringify({err:'no splendor', errs: window.__errs});
  const cam = S.stage.camera;
  const V = new cam.position.constructor();
  let minX=1e9,maxX=-1e9,minY=1e9,maxY=-1e9;
  for (let i=0;i<72;i++){
    const a=i/72*Math.PI*2;
    V.set(Math.sin(a)*6.98, 0, Math.cos(a)*6.98).project(cam);
    const x=(V.x+1)/2, y=(1-V.y)/2;
    if(x<minX)minX=x; if(x>maxX)maxX=x; if(y<minY)minY=y; if(y>maxY)maxY=y;
  }
  const r = S.stage.renderer.domElement.getBoundingClientRect();
  const box = { x0:+(minX*r.width+r.left).toFixed(1), x1:+(maxX*r.width+r.left).toFixed(1),
                y0:+(minY*r.height+r.top).toFixed(1), y1:+(maxY*r.height+r.top).toFixed(1) };
  return JSON.stringify({
    rotate: getComputedStyle(document.getElementById('rotate')).display,
    stage: getComputedStyle(document.getElementById('stage')).visibility,
    box, inside: box.x0>=r.left-1 && box.x1<=r.right+1 && box.y0>=r.top-1 && box.y1<=r.bottom+1,
    barH: +document.getElementById('actionbar').getBoundingClientRect().height.toFixed(0),
    errs: window.__errs,
  });
})()`]);
run('横屏截图', ['screenshot', ROOT + '\\tests\\shot-live-land.png']);
run('close all', ['close', '--all']);
console.log('done');
