// tests/check-midgame.mjs —— 中盘截图：确认对手发展卡摊开后不再叠死
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const EXE =
  'C:\\Users\\18531\\.workbuddy\\binaries\\node\\workspace\\node_modules\\agent-browser\\bin\\agent-browser-win32-x64.exe';
const ROOT = 'C:\\Users\\18531\\Desktop\\璀璨宝石';
const REPORT = ROOT + '\\tests\\midgame-report.txt';
const report = [];
const run = (label, args, timeout = 30000) => {
  let text;
  try {
    text = execFileSync(EXE, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26, timeout }) || '(no output)';
  } catch (e) {
    text = `### FAILED ${e.status} ${(e.stdout || '').slice(0, 600)} ${(e.stderr || '').slice(0, 600)}`;
  }
  report.push(`===== ${label} =====\n${text}\n`);
  fs.writeFileSync(REPORT, report.join('\n'), 'utf8');
  return text;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

run('close', ['close', '--all'], 15000);
run('open', ['open', 'http://127.0.0.1:5178/', '--init-script', ROOT + '\\tests\\init.js'], 30000);
run('viewport', ['set', 'viewport', '1600', '900'], 15000);
await sleep(2500);
run('提速', ['eval', `window.__splendor.settings.aiDelay = 120; 'ok'`], 15000);

// AI 慢速自动走，人工玩家代打；20 回合截一张、45 回合再截一张
let shot20 = false;
for (let i = 0; i < 400; i++) {
  const res = run('步' + i, ['eval', `(function(){
    const A = window.__splendor; const s = A.state();
    if (!s || s.over) return 'END';
    const tsum = s.players.reduce((a,p)=>a+p.turnsTaken,0);
    if (tsum >= 20 && !${'window.__shot20'}) return 'STOP20';
    if (tsum >= 45) return 'STOP45';
    const p = s.players[s.current];
    if (s.phase === 'discard') { const need = A.discardNeed(); const t = {}; let l = need;
      for (const c of ['GOLD','W','U','G','R','K']) { while (l>0 && (p.tokens[c]||0)-(t[c]||0)>0){t[c]=(t[c]||0)+1;l--;} }
      A.doAction({type:'discard', tokens:t}); return 'D'; }
    if (s.phase === 'noble') { A.doAction({type:'chooseNoble', nobleId:s.nobles[0].id}); return 'N'; }
    if (!p.human) return 'AI';
    const a = A.aiChoose(s); if (a) A.doAction(a); return 'H';
  })()`], 15000);
  if (res.includes('STOP20')) {
    await sleep(600);
    run('回合数核对1', ['eval', `JSON.stringify({turns: window.__splendor.state().players.map(p=>p.turnsTaken), cards: window.__splendor.state().players.map(p=>p.cards.length), errs: window.__errs})`], 15000);
    run('中盘截图', ['screenshot', ROOT + '\\tests\\shot-mid1.png'], 30000);
    run('标记', ['eval', `window.__shot20 = true; 'ok'`], 15000);
    continue;
  }
  if (res.includes('END') || res.includes('STOP45')) break;
  await sleep(30);
}
await sleep(1200);
run('回合数核对', ['eval', `JSON.stringify({turns: window.__splendor.state().players.map(p=>p.turnsTaken), cards: window.__splendor.state().players.map(p=>p.cards), errs: window.__errs})`], 15000);
run('中盘截图', ['screenshot', ROOT + '\\tests\\shot-midgame.png'], 30000);
run('close2', ['close', '--all'], 15000);
console.log('done');
