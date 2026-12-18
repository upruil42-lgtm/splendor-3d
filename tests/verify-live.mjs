// tests/verify-live.mjs —— 线上链接手机视口回归
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const EXE =
  'C:\\Users\\18531\\.workbuddy\\binaries\\node\\workspace\\node_modules\\agent-browser\\bin\\agent-browser-win32-x64.exe';
const ROOT = 'C:\\Users\\18531\\Desktop\\璀璨宝石';
const REPORT = ROOT + '\\tests\\live-report.txt';
const LIVE = 'https://splendor-3d.app.workbuddy.host/';
const report = [];
const run = (label, args, timeout = 45000) => {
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

const GEO_JS = `(function(){
  const S = window.__splendor; if (!S) return JSON.stringify({err:'no splendor'});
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
  const inside = (minX*r.width+r.left) >= r.left-1 && (maxX*r.width+r.left) <= r.right+1 &&
                 (minY*r.height+r.top) >= r.top-1 && (maxY*r.height+r.top) <= r.bottom+1;
  return JSON.stringify({ inside, renders: window.__renderCount || 0,
    vw: innerWidth, vh: innerHeight, coarse: matchMedia('(pointer: coarse)').matches,
    overflowX: document.documentElement.scrollWidth > innerWidth,
    errs: window.__errs || [] });
})()`;

run('close', ['close', '--all'], 15000);
run('open live', ['open', LIVE, '--init-script', ROOT + '\\tests\\init.js'], 60000);
run('set device iPhone', ['set', 'device', 'iPhone 12'], 20000);
run('reload', ['reload'], 60000);
await sleep(3500);

EVAL('线上竖屏自检', `JSON.stringify({
  hasApp: !!window.__splendor,
  loading: getComputedStyle(document.getElementById('loading')).display,
  renders: window.__renderCount || 0,
  errs: window.__errs,
})`);
EVAL('线上竖屏取景', GEO_JS);
run('线上竖屏截图', ['screenshot', ROOT + '\\tests\\shot-live-portrait.png'], 30000);

run('提速', ['eval', `window.__splendor.settings.aiDelay = 25; 'ok'`], 20000);
let over = false;
for (let i = 0; i < 400 && !over; i++) {
  const res = run('步' + i, ['eval', `(function(){
    const A = window.__splendor; const s = A.state();
    if (!s) return JSON.stringify({err:'no state'});
    if (s.over) return JSON.stringify({over:true, reason:s.endReason, errs:window.__errs});
    const p = s.players[s.current];
    if (!p.human) return 'AI';
    if (s.phase === 'discard') { const need = A.discardNeed(); const t = {}; let l = need;
      for (const c of ['GOLD','W','U','G','R','K']) { while (l>0 && (p.tokens[c]||0)-(t[c]||0)>0){t[c]=(t[c]||0)+1;l--;} }
      A.doAction({type:'discard', tokens:t}); return 'D'; }
    if (s.phase === 'noble') { A.doAction({type:'chooseNoble', nobleId:s.nobles[0].id}); return 'N'; }
    const a = A.aiChoose(s); if (a) A.doAction(a); return 'H';
  })()`], 20000);
  if (res.includes('"over":true')) { over = true; break; }
  await sleep(30);
}
await sleep(1200);
EVAL('线上终局核对', `JSON.stringify({
  over: window.__splendor.state().over,
  scores: window.__splendor.state().players.map(p=>p.points),
  modal: !document.getElementById('overlay').classList.contains('hidden'),
  errs: window.__errs,
})`);
console.log('over=' + over);
