// tests/check-desktop-fit.mjs —— 桌面端取景回归（桌面空间加大后）
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const EXE =
  'C:\\Users\\18531\\.workbuddy\\binaries\\node\\workspace\\node_modules\\agent-browser\\bin\\agent-browser-win32-x64.exe';
const ROOT = 'C:\\Users\\18531\\Desktop\\璀璨宝石';
const REPORT = ROOT + '\\tests\\desktop-fit-report.txt';
const report = [];
const run = (label, args, timeout = 30000) => {
  let text;
  try {
    text = execFileSync(EXE, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26, timeout }) || '(no output)';
  } catch (e) {
    text = `### FAILED ${e.status} ${(e.stdout || '').slice(0, 800)} ${(e.stderr || '').slice(0, 800)}`;
  }
  report.push(`===== ${label} =====\n${text}\n`);
  fs.writeFileSync(REPORT, report.join('\n'), 'utf8');
  return text;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

run('close', ['close', '--all'], 15000);
run('open', ['open', 'http://127.0.0.1:5178/', '--init-script', ROOT + '\\tests\\init.js'], 30000);
run('viewport', ['set', 'viewport', '1600', '900'], 15000);
await sleep(2600);

run('取景核对', `JSON.stringify((function(){
  const S = window.__splendor;
  if (!S) return { err: 'no splendor' };
  const cam = S.stage.camera;
  const V = new cam.position.constructor();
  let minX=1e9,maxX=-1e9,minY=1e9,maxY=-1e9;
  for (let i=0;i<72;i++){
    const a=i/72*Math.PI*2;
    V.set(Math.sin(a)*7.16, 0, Math.cos(a)*7.16).project(cam);
    const x=(V.x+1)/2, y=(1-V.y)/2;
    if(x<minX)minX=x; if(x>maxX)maxX=x; if(y<minY)minY=y; if(y>maxY)maxY=y;
  }
  const r = S.stage.renderer.domElement.getBoundingClientRect();
  const box = { x0:+(minX*r.width+r.left).toFixed(1), x1:+(maxX*r.width+r.left).toFixed(1),
                y0:+(minY*r.height+r.top).toFixed(1), y1:+(maxY*r.height+r.top).toFixed(1) };
  return { box, inside: box.x0 >= r.left-1 && box.x1 <= r.right+1 && box.y0 >= r.top-1 && box.y1 <= r.bottom+1,
           dist: +cam.position.distanceTo(S.stage.controls.target).toFixed(2), errs: window.__errs || [] };
})())`, 20000);
run('桌面截图', ['screenshot', ROOT + '\\tests\\shot-desktop-fit.png'], 30000);
run('close2', ['close', '--all'], 15000);
console.log('done');
