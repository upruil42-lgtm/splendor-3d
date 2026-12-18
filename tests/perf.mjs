import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const EXE =
  'C:\\Users\\18531\\.workbuddy\\binaries\\node\\workspace\\node_modules\\agent-browser\\bin\\agent-browser-win32-x64.exe';

const report = [];
const run = (label, args, timeout = 30000) => {
  let text;
  try {
    const out = execFileSync(EXE, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26, timeout });
    text = out || '(no output)';
  } catch (e) {
    const got = (e.stdout || '').trim();
    text = got ? got + `\n(timed out but produced output)` : `### FAILED exit=${e.status} ${e.stderr || ''} ${e.message || ''}`;
  }
  report.push(`===== ${label} =====\n${text}\n`);
  fs.writeFileSync('C:\\Users\\18531\\Desktop\\璀璨宝石\\tests\\perf-report.txt', report.join('\n'), 'utf8');
  return text;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const URL = 'http://127.0.0.1:5178/';
run('close', ['close', '--all'], 15000);
run('open', ['open', URL, '--init-script', 'C:\\Users\\18531\\Desktop\\璀璨宝石\\tests\\init.js'], 30000);
run('viewport', ['set', 'viewport', '1600', '900'], 15000);
run('reload', ['reload'], 30000);
await sleep(3000);

run('提速开局', ['eval', `window.__splendor.settings.aiDelay = 40; 'ok'`]);

// 让对局跑 30 秒进入中期，再测帧率
for (let i = 0; i < 30; i++) {
  run('p' + i, ['eval', `(function(){
    const A = window.__splendor; const s = A.state();
    if (!s || s.over) return 'OVER';
    const p = s.players[s.current];
    if (!p.human) return 'AI';
    if (s.phase === 'discard') { const need = A.discardNeed(); const t = {}; let l = need;
      for (const c of ['GOLD','W','U','G','R','K']) { while (l>0 && (p.tokens[c]||0)-(t[c]||0)>0){t[c]=(t[c]||0)+1;l--;} }
      A.doAction({type:'discard', tokens:t}); return 'D'; }
    if (s.phase === 'noble') { A.doAction({type:'chooseNoble', nobleId:s.nobles[0].id}); return 'N'; }
    const a = A.aiChoose(s); if (a) A.doAction(a); return 'H';
  })()`], 15000);
  await sleep(40);
}

run('帧率', ['eval', `(function(){
  return new Promise((resolve) => {
    const before = window.__renderCount || 0;
    let n = 0; const t0 = performance.now();
    function f(){ n++; const el = performance.now()-t0;
      if (el < 2500) requestAnimationFrame(f); else {
        const renders = (window.__renderCount||0) - before;
        resolve(JSON.stringify({raf: Math.round(n/(el/1000)), rendersPerSec: Math.round(renders/(el/1000)), objs: window.__splendor.board.objects.size, picks: window.__splendor.board.pickables.length, mem: performance.memory ? Math.round(performance.memory.usedJSHeapSize/1048576) : 'n/a'})); } }
    requestAnimationFrame(f);
  });
})()`], 30000);

run('截图', ['screenshot', 'C:\\Users\\18531\\Desktop\\璀璨宝石\\tests\\shot5.png'], 30000);
console.log('done');
