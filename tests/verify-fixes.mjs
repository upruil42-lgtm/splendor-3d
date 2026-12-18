// tests/verify-fixes.mjs —— 针对本轮三个反馈的专项验证
// ① 卡牌清晰度（贴图分辨率 / 卡面尺寸 / 各向异性过滤）
// ② 选宝石可逐颗撤销、不再一次性清空；缩放视角不被打断
// ③ 金色筹码不可点击
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const EXE =
  'C:\\Users\\18531\\.workbuddy\\binaries\\node\\workspace\\node_modules\\agent-browser\\bin\\agent-browser-win32-x64.exe';
const ROOT = 'C:\\Users\\18531\\Desktop\\璀璨宝石';
const REPORT = ROOT + '\\tests\\fixes-report.txt';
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

/* 卡面在屏幕上的实际像素尺寸 + 贴图分辨率 + 各向异性 */
const CARD_JS = `(function(){
  const S = window.__splendor;
  if (!S) return JSON.stringify({err:'no splendor'});
  const rect = S.stage.renderer.domElement.getBoundingClientRect();
  const toPx = (n) => ({ x: (n.x + 1) / 2 * rect.width, y: (1 - n.y) / 2 * rect.height });
  const w = (x0, x1, z) => {
    const a = toPx(S.ndcOf(x0, 0.03, z));
    const b = toPx(S.ndcOf(x1, 0.03, z));
    return +Math.abs(b.x - a.x).toFixed(1);
  };
  const card = S.board.cardMaterials(S.state().market[1][0]).face.map;
  return JSON.stringify({
    vw: innerWidth, vh: innerHeight,
    dpr: window.devicePixelRatio,
    cardWorld: S.board.cardGeo.parameters.width + ' x ' + S.board.cardGeo.parameters.height,
    texSize: card.image.width + ' x ' + card.image.height,
    aniso: card.anisotropy,
    pxNearRow1: w(0.15, 1.45, 1.8),
    pxFarRow3: w(0.15, 1.45, -2.4),
    barH: +document.getElementById('actionbar').getBoundingClientRect().height.toFixed(0),
    errs: window.__errs || [],
  });
})()`;

/* 选牌模型：逐颗可撤销、互不影响 */
const SELECT_JS = (ops) => `(function(){
  const A = window.__splendor;
  const at = { W:[-2.75,3.1], U:[-1.65,3.1], G:[-0.55,3.1], R:[0.55,3.1], K:[1.65,3.1], GOLD:[2.75,3.1] };
  const click = (name) => { const p = at[name]; const n = A.ndcOf(p[0], 0.3, p[1]); A.clickNdc(n.x, n.y); };
  const chips = () => Array.from(document.getElementById('selectionChips').children).map(e => e.textContent);
  const clear = () => { let g = 0; while (document.getElementById('selectionChips').children.length && g++ < 10) document.getElementById('selectionChips').children[0].click(); };
  const btnText = () => { const b = document.querySelector('#actionButtons .btn.primary'); return b ? b.textContent : null; };
  const out = [];
  ${ops}
  return JSON.stringify(out, null, 1);
})()`;

run('close', ['close', '--all'], 15000);
run('open', ['open', URL, '--init-script', ROOT + '\\tests\\init.js'], 30000);
run('viewport', ['set', 'viewport', '1600', '900'], 15000);
await sleep(3000);

/* ---------- ① 卡牌清晰度 ---------- */
EVAL('①卡面像素/贴图', CARD_JS);
run('①桌面截图', ['screenshot', ROOT + '\\tests\\shot-fix-cards.png'], 30000);

/* ---------- ② 缩放视角不被打断 ---------- */
EVAL('②改前机位', `(function(){
  const A = window.__splendor; const cam = A.stage.camera; const t = A.stage.controls.target;
  window.__d0 = cam.position.distanceTo(t);
  // 模拟用户双指/滚轮放大到 0.62 倍
  cam.position.sub(t).multiplyScalar(0.62).add(t);
  A.stage.controls.update();
  window.__d1 = cam.position.distanceTo(t);
  return JSON.stringify({ distFit: +window.__d0.toFixed(2), distZoomed: +window.__d1.toFixed(2) });
})()`);
EVAL('②触发 resize 后机位', `(function(){
  const A = window.__splendor; const cam = A.stage.camera; const t = A.stage.controls.target;
  window.dispatchEvent(new Event('resize'));
  const d2 = cam.position.distanceTo(t);
  const canvas = A.stage.renderer.domElement;
  return JSON.stringify({
    distAfterResize: +d2.toFixed(2),
    zoomKept: Math.abs(d2 - window.__d1) / window.__d1 < 0.03,
    canvasMatchesStage: Math.abs(canvas.clientHeight - document.getElementById('stage').clientHeight) <= 1,
    errs: window.__errs,
  });
})()`);
/* 真实场景：选牌让底栏长高，机位不应跳回默认 */
EVAL('②底栏变化后机位', `(function(){
  const A = window.__splendor; const cam = A.stage.camera; const t = A.stage.controls.target;
  const before = cam.position.distanceTo(t);
  const n = A.ndcOf(-2.75, 0.3, 3.1); A.clickNdc(n.x, n.y);          // 选一颗 → 底栏出现按钮
  const after = cam.position.distanceTo(t);
  return JSON.stringify({
    distBefore: +before.toFixed(2), distAfterSelect: +after.toFixed(2),
    barGrew: document.getElementById('actionbar').getBoundingClientRect().height,
    stable: Math.abs(after - before) / before < 0.03,
    errs: window.__errs,
  });
})()`);

/* ---------- ③ 选牌模型 + 金色不可点 ---------- */
EVAL('③重置本局', `(function(){ window.__splendor.newGame(); window.__splendor.settings.aiDelay = 100000; return 'ok'; })()`);
await sleep(1200);
EVAL('③选牌流程', SELECT_JS(`
  click('W'); out.push({ step:'点钻石', chips: chips() });
  click('U'); out.push({ step:'再点蓝宝石', chips: chips() });
  click('W'); out.push({ step:'再点钻石(应只取消钻石，蓝宝石保留)', chips: chips() });
  click('U'); out.push({ step:'只剩蓝宝石再点一次(应=2枚同色)', chips: chips(), btn: btnText() });
  click('U'); out.push({ step:'再点一次(应清空该色)', chips: chips() });
`));
EVAL('③选满3种与第4色', SELECT_JS(`
  clear();
  click('W'); click('U'); click('G');
  out.push({ step:'选满3种', chips: chips() });
  click('R');
  out.push({ step:'再点第4种(应被拦下)', chips: chips(),
    toastShown: !!(document.querySelector('.toast') && document.querySelector('.toast').classList.contains('show')),
    toast: document.querySelector('.toast') ? document.querySelector('.toast').textContent : null });
`));
EVAL('③点掉底部标签', `(function(){
  const chips = document.getElementById('selectionChips');
  const first = chips.children[0];
  const label = first.textContent;
  first.click();
  return JSON.stringify({ removed: label, left: Array.from(chips.children).map(e=>e.textContent), toast: document.getElementById('hintText').textContent });
})()`);
EVAL('③金色筹码不可点', SELECT_JS(`
  click('GOLD'); out.push({ step:'点金色', chips: chips() });
  click('GOLD'); out.push({ step:'再点金色', chips: chips() });
  out.push({ step:'状态', gold: A.state().supply.GOLD, humanGold: A.state().players[0].tokens.GOLD, errs: window.__errs });
`));

/* ---------- ③ 三色拿取真的生效 ---------- */
EVAL('③三色拿取', SELECT_JS(`
  clear();
  click('W'); click('U'); click('G');
  const btn = document.querySelector('#actionButtons .btn.primary');
  out.push({ step:'按钮文案', btn: btn ? btn.textContent : null });
  btn.click();
  const s = A.state();
  out.push({ step:'拿取后', supply: {W:s.supply.W,U:s.supply.U,G:s.supply.G}, me: {W:s.players[0].tokens.W,U:s.players[0].tokens.U,G:s.players[0].tokens.G}, chips: chips(), errs: window.__errs });
`));
run('③操作后截图', ['screenshot', ROOT + '\\tests\\shot-fix-select.png'], 30000);

/* ---------- 整局回归：规则没被改坏 ---------- */
run('提速', ['eval', `window.__splendor.settings.aiDelay = 25; window.__splendor.newGame(); 'ok'`], 20000);
await sleep(900);
let over = false;
for (let i = 0; i < 400 && !over; i++) {
  const res = run('步' + i, ['eval', `(function(){
    const A = window.__splendor; const s = A.state();
    if (!s) return JSON.stringify({err:'no state'});
    if (s.over) return JSON.stringify({over:true, reason:s.endReason, scores:s.players.map(p=>p.points), turns:s.players.map(p=>p.turnsTaken), errs:window.__errs});
    const p = s.players[s.current];
    if (!p.human) return 'AI';
    if (s.phase === 'discard') { const need = A.discardNeed(); const t = {}; let l = need;
      for (const c of ['GOLD','W','U','G','R','K']) { while (l>0 && (p.tokens[c]||0)-(t[c]||0)>0){t[c]=(t[c]||0)+1;l--;} }
      A.doAction({type:'discard', tokens:t}); return 'D'; }
    if (s.phase === 'noble') { A.doAction({type:'chooseNoble', nobleId:s.nobles[0].id}); return 'N'; }
    const a = A.aiChoose(s); if (a) A.doAction(a); return 'H';
  })()`], 20000);
  if (res.includes('"over":true')) { over = true; break; }
  await sleep(25);
}
await sleep(1300);
EVAL('④整局终局核对', `JSON.stringify({
  over: window.__splendor.state().over,
  reason: window.__splendor.state().endReason,
  scores: window.__splendor.state().players.map(p=>p.points),
  turns: window.__splendor.state().players.map(p=>p.turnsTaken),
  cards: window.__splendor.state().players.map(p=>p.cards.length),
  modal: !document.getElementById('overlay').classList.contains('hidden'),
  errs: window.__errs,
  renders: window.__renderCount,
})`);
run('④结算截图', ['screenshot', ROOT + '\\tests\\shot-fix-result.png'], 30000);

console.log('over=' + over);
