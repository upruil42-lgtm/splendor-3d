// tests/verify-mobile.mjs —— 手机视口（竖屏/横屏）端到端验证 + 桌面视觉回归
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const EXE =
  'C:\\Users\\18531\\.workbuddy\\binaries\\node\\workspace\\node_modules\\agent-browser\\bin\\agent-browser-win32-x64.exe';
const ROOT = 'C:\\Users\\18531\\Desktop\\璀璨宝石';
const REPORT = ROOT + '\\tests\\mobile-report.txt';
const URL = 'http://127.0.0.1:5178/';

const report = [];
const run = (label, args, timeout = 30000) => {
  let text;
  try {
    const out = execFileSync(EXE, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26, timeout });
    text = out || '(no output)';
  } catch (e) {
    const got = (e.stdout || '').trim();
    text = got ? got + '\n(timed out but produced output)' : `### FAILED exit=${e.status} ${e.stderr || ''} ${e.message || ''}`;
  }
  report.push(`===== ${label} =====\n${text}\n`);
  fs.writeFileSync(REPORT, report.join('\n'), 'utf8');
  return text;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const EVAL = (l, js) => run(l, ['eval', js]);

// 牌桌外沿（半径 6.98 的圆）投影后的屏幕包围盒，以及页面布局信息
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
  const box = { x0:+(minX*r.width+r.left).toFixed(1), x1:+(maxX*r.width+r.left).toFixed(1),
                y0:+(minY*r.height+r.top).toFixed(1),  y1:+(maxY*r.height+r.top).toFixed(1) };
  const inside = box.x0 >= r.left-1 && box.x1 <= r.right+1 && box.y0 >= r.top-1 && box.y1 <= r.bottom+1;
  const g = (id)=>{const e=document.getElementById(id); if(!e) return null; const b=e.getBoundingClientRect();
    return {t:+b.top.toFixed(0), b:+b.bottom.toFixed(0), h:+b.height.toFixed(0), w:+b.width.toFixed(0)};};
  return JSON.stringify({
    box, inside, canvas:{l:+r.left.toFixed(1), t:+r.top.toFixed(1), w:+r.width.toFixed(0), h:+r.height.toFixed(0)},
    vw: innerWidth, vh: innerHeight, dpr: devicePixelRatio,
    coarse: matchMedia('(pointer: coarse)').matches,
    touch: !!window.__splendorIsTouch,
    overflowX: document.documentElement.scrollWidth > innerWidth,
    topbar: g('topbar'), players: g('players'), bar: g('actionbar'),
    playersDisplay: getComputedStyle(document.getElementById('players')).display,
    tooltipHidden: getComputedStyle(document.getElementById('tooltip')).display === 'none',
    dist: +cam.position.distanceTo(S.stage.controls.target).toFixed(2),
    fov: cam.fov, aspect: +cam.aspect.toFixed(3),
    errs: window.__errs || [],
  });
})()`;

run('close', ['close', '--all'], 15000);
run('open', ['open', URL, '--init-script', ROOT + '\\tests\\init.js'], 30000);
run('set device iPhone', ['set', 'device', 'iPhone 12'], 20000);
run('reload', ['reload'], 30000);
await sleep(2800);

EVAL('竖屏自检', `JSON.stringify({
  hasApp: !!window.__splendor,
  loading: getComputedStyle(document.getElementById('loading')).display,
  renders: window.__renderCount || 0,
  errs: window.__errs,
  seats: window.__splendor ? window.__splendor.state().players.length : 0,
})`);

EVAL('竖屏取景/布局', GEO_JS);
run('竖屏截图', ['screenshot', ROOT + '\\tests\\shot-mobile-portrait.png'], 30000);

/* ---- 触摸交互：点筹码 → 选 1 → 点卡牌 → 出现购买/预留 ---- */
EVAL('点白色筹码', `(function(){
  const A = window.__splendor;
  const ndc = A.ndcOf(-2.75, 0.35, 2.5);
  const c = A.clickNdc(ndc.x, ndc.y);
  return JSON.stringify({ ndc, clicked: c, chips: document.getElementById('selectionChips').children.length,
                          hint: document.getElementById('hintText').textContent });
})()`);
EVAL('点一级市场卡', `(function(){
  const A = window.__splendor;
  const ndc = A.ndcOf(-1.65, 0.45, 0.8);
  A.clickNdc(ndc.x, ndc.y);
  return JSON.stringify({ buttons: document.getElementById('actionButtons').textContent,
                          chips: document.getElementById('selectionChips').textContent });
})()`);
EVAL('取消选择', `window.__splendor.refresh(); 'ok'`);

/* ---- 自动代打整局 ---- */
run('提速', ['eval', `window.__splendor.settings.aiDelay = 30; 'ok'`], 20000);
let over = false;
for (let i = 0; i < 400 && !over; i++) {
  const res = run('步' + i, ['eval', `(function(){
    const A = window.__splendor; const s = A.state();
    if (!s) return JSON.stringify({err:'no state'});
    if (s.over) return JSON.stringify({over:true, reason:s.endReason, scores:s.players.map(p=>p.points), errs:window.__errs});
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

await sleep(1300);
EVAL('竖屏终局核对', `JSON.stringify({
  over: window.__splendor.state().over,
  reason: window.__splendor.state().endReason,
  scores: window.__splendor.state().players.map(p=>p.points),
  turns: window.__splendor.state().players.map(p=>p.turnsTaken),
  modal: !document.getElementById('overlay').classList.contains('hidden'),
  errs: window.__errs,
  renders: window.__renderCount,
})`);

/* ---- 横屏 ---- */
run('横屏视口', ['set', 'viewport', '844', '390'], 20000);
await sleep(900);
EVAL('横屏取景/布局', GEO_JS);
run('横屏截图', ['screenshot', ROOT + '\\tests\\shot-mobile-landscape.png'], 30000);

/* ---- 桌面视觉回归（canvas 改透明后的对比）---- */
run('close2', ['close', '--all'], 15000);
run('open desktop', ['open', URL, '--init-script', ROOT + '\\tests\\init.js'], 30000);
run('desktop viewport', ['set', 'viewport', '1600', '900'], 15000);
await sleep(2800);
EVAL('桌面取景', GEO_JS);
run('桌面截图', ['screenshot', ROOT + '\\tests\\shot-desktop.png'], 30000);

console.log('over=' + over);
