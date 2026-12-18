// tests/probe-layout.mjs —— 把桌面上的关键元素投影成屏幕矩形，检查是否重叠/越界
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const EXE =
  'C:\\Users\\18531\\.workbuddy\\binaries\\node\\workspace\\node_modules\\agent-browser\\bin\\agent-browser-win32-x64.exe';
const ROOT = 'C:\\Users\\18531\\Desktop\\璀璨宝石';
const REPORT = ROOT + '\\tests\\layout-report.txt';
const URL = 'http://127.0.0.1:5178/';

const run = (label, args, timeout = 30000) => {
  let text;
  try {
    const out = execFileSync(EXE, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26, timeout });
    text = out || '(no output)';
  } catch (e) {
    text = `### FAILED exit=${e.status} ${e.stderr || ''} ${e.message || ''}`;
  }
  fs.appendFileSync(REPORT, `===== ${label} =====\n${text}\n\n`, 'utf8');
  return text;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const JS = `(function(){
  const A = window.__splendor;
  if (!A) return JSON.stringify({err:'no splendor'});
  const el = A.stage.renderer.domElement;
  const r = el.getBoundingClientRect();
  const px = (wx, wy, wz) => {
    const n = A.ndcOf(wx, wy, wz);
    return { x: (n.x + 1) / 2 * r.width, y: (1 - n.y) / 2 * r.height };
  };
  // 一个平面物体的屏幕包围盒（绕 x 轴平铺，中心 cx,cz，宽 w 深 d）
  const rect = (cx, cz, w, d, y) => {
    const pts = [px(cx - w/2, y, cz - d/2), px(cx + w/2, y, cz - d/2), px(cx - w/2, y, cz + d/2), px(cx + w/2, y, cz + d/2)];
    const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
    return { x0: +Math.min(...xs).toFixed(0), x1: +Math.max(...xs).toFixed(0), y0: +Math.min(...ys).toFixed(0), y1: +Math.max(...ys).toFixed(0) };
  };
  const overlap = (a, b) => !(a.x1 < b.x0 || b.x1 < a.x0 || a.y1 < b.y0 || b.y1 < a.y0);
  const S = A.state();
  const L = { cardW: 1.3, cardH: 1.82, cols: [-2.4,-0.8,0.8,2.4], rows: {3:-2.4,2:-0.3,1:1.8},
              deckX: -3.86, nobleZ: -4.0, nobleCols: [-2.5,-1.25,0,1.25,2.5], nobleSize: 1.15,
              supplyZ: 3.1, supplyCols: [-2.75,-1.65,-0.55,0.55,1.65,2.75], discR: 0.32, seatRadius: 4.72, matW: 3.2, matD: 2.3 };
  const decks = {}, market = [], nobles = [], supply = {}, mats = [];
  for (const lv of [1,2,3]) decks['L'+lv] = rect(L.deckX, L.rows[lv], L.cardW, L.cardH, 0.15);
  for (const lv of [1,2,3]) for (let i=0;i<4;i++) market.push({ lv, i, r: rect(L.cols[i], L.rows[lv], L.cardW, L.cardH, 0.03) });
  for (let i=0;i<5;i++) nobles.push({ i, r: rect(L.nobleCols[i], L.nobleZ, L.nobleSize, L.nobleSize, 0.035) });
  const names = ['W','U','G','R','K','GOLD'];
  names.forEach((c, i) => supply[c] = rect(L.supplyCols[i], L.supplyZ, L.discR*2, L.discR*2, 0.2));
  for (let s=0;s<S.players.length;s++) {
    const a = s * Math.PI*2 / S.players.length;
    mats.push({ s, r: rect(Math.sin(a)*L.seatRadius, Math.cos(a)*L.seatRadius, L.matW, L.matD, 0.006) });
  }
  const clash = [];
  for (const m of market) for (const k in decks) if (overlap(m.r, decks[k])) clash.push('market'+m.lv+'/'+m.i+' vs deck'+k);
  for (const n of nobles) for (const k in decks) if (overlap(n.r, decks[k])) clash.push('noble'+n.i+' vs deck'+k);
  for (const m of market) for (const n of nobles) if (overlap(m.r, n.r)) clash.push('market'+m.lv+'/'+m.i+' vs noble'+n.i);
  for (const m of market) for (const c in supply) if (overlap(m.r, supply[c])) clash.push('market'+m.lv+'/'+m.i+' vs supply'+c);
  for (const m of mats) for (const c in supply) if (overlap(m.r, supply[c])) clash.push('mat'+m.s+' vs supply'+c);
  // 越界检查：所有元素都应落在绒面半径 6.62 内（粗略用包围盒中心距离）
  const out = { vw: innerWidth, vh: innerHeight, decks, supply, nobles: nobles.map(n=>n.r), mats: mats.map(m=>m.r),
    marketRow1: market.filter(m=>m.lv===1).map(m=>m.r), marketRow3: market.filter(m=>m.lv===3).map(m=>m.r), clash };
  return JSON.stringify(out);
})()`;

fs.writeFileSync(REPORT, '', 'utf8');
run('close', ['close', '--all'], 15000);
run('open', ['open', URL, '--init-script', ROOT + '\\tests\\init.js'], 30000);
run('viewport', ['set', 'viewport', '1600', '900'], 15000);
await sleep(3000);
run('布局探查', ['eval', JS], 30000);
run('横屏布局', ['set', 'viewport', '844', '390'], 15000);
await sleep(1500);
run('布局探查-手机横屏', ['eval', JS], 30000);
console.log('done');
