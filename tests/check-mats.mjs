// tests/check-mats.mjs —— 代打到 48 回合后，凑近每家牌垫特写检查卡牌摊开效果
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const EXE =
  'C:\\Users\\18531\\.workbuddy\\binaries\\node\\workspace\\node_modules\\agent-browser\\bin\\agent-browser-win32-x64.exe';
const ROOT = 'C:\\Users\\18531\\Desktop\\璀璨宝石';
const REPORT = ROOT + '\\tests\\mats-report.txt';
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
run('提速', ['eval', `window.__splendor.settings.aiDelay = 60; 'ok'`], 15000);

for (let i = 0; i < 600; i++) {
  const res = run('步' + i, ['eval', `(function(){
    const A = window.__splendor; const s = A.state();
    if (!s || s.over) return 'END';
    const tsum = s.players.reduce((a,p)=>a+p.turnsTaken,0);
    if (tsum >= 48) return 'STOP';
    const p = s.players[s.current];
    if (s.phase === 'discard') { const need = A.discardNeed(); const t = {}; let l = need;
      for (const c of ['GOLD','W','U','G','R','K']) { while (l>0 && (p.tokens[c]||0)-(t[c]||0)>0){t[c]=(t[c]||0)+1;l--;} }
      A.doAction({type:'discard', tokens:t}); return 'D'; }
    if (s.phase === 'noble') { A.doAction({type:'chooseNoble', nobleId:s.nobles[0].id}); return 'N'; }
    if (!p.human) return 'AI';
    const a = A.aiChoose(s); if (a) A.doAction(a); return 'H';
  })()`], 15000);
  if (res.includes('END') || res.includes('STOP')) break;
  await sleep(20);
}
run('状态核对', ['eval', `JSON.stringify({turns: window.__splendor.state().players.map(p=>p.turnsTaken), cards: window.__splendor.state().players.map(p=>p.cards.length), reserved: window.__splendor.state().players.map(p=>p.reserved.length), errs: window.__errs})`], 15000);

// 凑近拍每家牌垫：seat i 的世界坐标 (sin(a)*5, 0, cos(a)*5)
const seats = [[1, '电脑1-左'], [2, '电脑2-右'], [3, '电脑3-上'], [0, '玩家-下']];
for (const [i, name] of seats) {
  run(name + '-机位', ['eval', `(function(){
    const A = window.__splendor; const st = A.stage;
    const n = st.controls.target.constructor;
    const a = Math.PI * 2 * ${i} / window.__splendor.state().players.length;
    const cx = Math.sin(a) * 5.0, cz = Math.cos(a) * 5.0;
    st.controls.target.set(cx, 0, cz);
    st.camera.position.set(cx + Math.sin(a) * 3.2, 5.2, cz + Math.cos(a) * 3.2);
    st.controls.update();
    st.needsRender = true;
    return 'ok';
  })()`], 15000);
  await sleep(900);
  run(name + '-特写', ['screenshot', ROOT + `\\tests\\shot-mat-${i}.png`], 30000);
}
run('close2', ['close', '--all'], 15000);
console.log('done');
