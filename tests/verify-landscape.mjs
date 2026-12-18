// tests/verify-landscape.mjs —— 手机横屏改造端到端验证
// 覆盖：竖屏提示层、跳过竖屏、横屏取景/布局、横屏整局对战、桌面端不受影响
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const EXE =
  'C:\\Users\\18531\\.workbuddy\\binaries\\node\\workspace\\node_modules\\agent-browser\\bin\\agent-browser-win32-x64.exe';
const ROOT = 'C:\\Users\\18531\\Desktop\\璀璨宝石';
const REPORT = ROOT + '\\tests\\landscape-report.txt';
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

// 布局 + 取景 + 提示层状态
const GEO_JS = `(function(){
  const S = window.__splendor;
  const rot = document.getElementById('rotate');
  const rotStyle = getComputedStyle(rot);
  const stageEl = document.getElementById('stage');
  const out = {
    vw: innerWidth, vh: innerHeight,
    portraitMQ: matchMedia('(orientation: portrait)').matches,
    coarse: matchMedia('(pointer: coarse)').matches,
    isPhone: document.documentElement.classList.contains('is-phone'),
    maxTouchPoints: navigator.maxTouchPoints,
    rotateDisplay: rotStyle.display,
    rotateVisible: rotStyle.display !== 'none' && rotStyle.visibility !== 'hidden',
    stageVisibility: getComputedStyle(stageEl).visibility,
    allowPortrait: document.body.classList.contains('allow-portrait'),
    fullBtn: (function(){const b=document.getElementById('btnFull'); if(!b) return null;
      return {hidden: b.classList.contains('hidden'), text: b.textContent};})(),
    rotFullHidden: document.getElementById('rotFull').classList.contains('hidden'),
    errs: window.__errs || [],
  };
  if (!S) { out.err = 'no splendor'; return JSON.stringify(out); }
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
                y0:+(minY*r.height+r.top).toFixed(1),  y1:+(maxY*r.height+r.top).toFixed(1) };
  const g = (id)=>{const e=document.getElementById(id); if(!e) return null; const b=e.getBoundingClientRect();
    return {t:+b.top.toFixed(0), b:+b.bottom.toFixed(0), h:+b.height.toFixed(0), w:+b.width.toFixed(0)};};
  out.box = box;
  out.inside = box.x0 >= r.left-1 && box.x1 <= r.right+1 && box.y0 >= r.top-1 && box.y1 <= r.bottom+1;
  out.canvas = {l:+r.left.toFixed(1), t:+r.top.toFixed(1), w:+r.width.toFixed(0), h:+r.height.toFixed(0)};
  out.bar = g('actionbar');
  out.overflowX = document.documentElement.scrollWidth > innerWidth;
  out.dist = +cam.position.distanceTo(S.stage.controls.target).toFixed(2);
  out.aspect = +cam.aspect.toFixed(3);
  return JSON.stringify(out);
})()`;

run('close', ['close', '--all'], 15000);
run('open', ['open', URL, '--init-script', ROOT + '\\tests\\init.js'], 30000);
run('set device iPhone 12', ['set', 'device', 'iPhone 12'], 20000);
run('reload', ['reload'], 30000);
await sleep(2800);

/* ---------- 1. 竖屏：应显示「请横屏游戏」提示层 ---------- */
EVAL('①竖屏-提示层状态', GEO_JS);
run('①竖屏截图', ['screenshot', ROOT + '\\tests\\shot-rot-prompt.png'], 30000);

/* ---------- 2. 点「我就要竖着玩」：提示层消失、画面可见 ---------- */
EVAL('②点跳过竖屏', `(function(){
  document.getElementById('rotSkip').click();
  const rot = getComputedStyle(document.getElementById('rotate')).display;
  return JSON.stringify({ rotateDisplay: rot, allowPortrait: document.body.classList.contains('allow-portrait'),
                          stageVisibility: getComputedStyle(document.getElementById('stage')).visibility });
})()`);
await sleep(700);
EVAL('②竖屏可用性', `JSON.stringify({
  rotateHidden: getComputedStyle(document.getElementById('rotate')).display === 'none',
  stageVisible: getComputedStyle(document.getElementById('stage')).visibility === 'visible',
  barH: +document.getElementById('actionbar').getBoundingClientRect().height.toFixed(0),
  errs: window.__errs,
})`);
run('②竖屏截图', ['screenshot', ROOT + '\\tests\\shot-rot-skip.png'], 30000);

/* ---------- 3. 重新加载：提示层应再次出现（不记忆） ---------- */
run('reload2', ['reload'], 30000);
await sleep(2600);
EVAL('③重载后提示层', `JSON.stringify({
  rotateDisplay: getComputedStyle(document.getElementById('rotate')).display,
  allowPortrait: document.body.classList.contains('allow-portrait'),
  errs: window.__errs,
})`);

/* ---------- 4. 转横屏：提示层消失、牌桌完整入镜 ---------- */
run('横屏视口', ['set', 'viewport', '844', '390'], 20000);
await sleep(1000);
EVAL('④横屏-取景/布局', GEO_JS);
run('④横屏截图', ['screenshot', ROOT + '\\tests\\shot-land-scene.png'], 30000);

/* ---------- 5. 横屏下点筹码 / 点卡牌 ---------- */
EVAL('⑤横屏点白色筹码', `(function(){
  const A = window.__splendor;
  const ndc = A.ndcOf(-2.75, 0.3, 3.1);
  const c = A.clickNdc(ndc.x, ndc.y);
  return JSON.stringify({ ndc, clicked: c, chips: document.getElementById('selectionChips').children.length,
                          hint: document.getElementById('hintText').textContent });
})()`);
EVAL('⑤横屏点一级市场卡', `(function(){
  const A = window.__splendor;
  const ndc = A.ndcOf(-0.8, 0.45, 1.8);
  A.clickNdc(ndc.x, ndc.y);
  return JSON.stringify({ buttons: document.getElementById('actionButtons').textContent });
})()`);
EVAL('⑤取消选择', `window.__splendor.refresh(); 'ok'`);

/* ---------- 6. 横屏自动代打整局 ---------- */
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
EVAL('⑥横屏终局核对', `JSON.stringify({
  over: window.__splendor.state().over,
  reason: window.__splendor.state().endReason,
  scores: window.__splendor.state().players.map(p=>p.points),
  turns: window.__splendor.state().players.map(p=>p.turnsTaken),
  modal: !document.getElementById('overlay').classList.contains('hidden'),
  rotateHidden: getComputedStyle(document.getElementById('rotate')).display === 'none',
  errs: window.__errs,
  renders: window.__renderCount,
})`);
run('⑥横屏结算截图', ['screenshot', ROOT + '\\tests\\shot-land-result.png'], 30000);

/* ---------- 7. 桌面端回归：不受横屏改造影响 ---------- */
run('close2', ['close', '--all'], 15000);
run('open desktop', ['open', URL, '--init-script', ROOT + '\\tests\\init.js'], 30000);
run('desktop viewport', ['set', 'viewport', '1600', '900'], 15000);
await sleep(2800);
EVAL('⑦桌面端-取景/布局', GEO_JS);
run('⑦桌面截图', ['screenshot', ROOT + '\\tests\\shot-desk-check.png'], 30000);

console.log('over=' + over);
