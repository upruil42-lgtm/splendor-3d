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
  fs.writeFileSync('C:\\Users\\18531\\Desktop\\璀璨宝石\\tests\\auto-report.txt', report.join('\n'), 'utf8');
  return text;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const EVAL = (label, js) => run(label, ['eval', js]);

const URL = 'http://127.0.0.1:5178/';

run('close', ['close', '--all'], 15000);
run('open', ['open', URL, '--init-script', 'C:\\Users\\18531\\Desktop\\璀璨宝石\\tests\\init.js'], 30000);
run('viewport', ['set', 'viewport', '1600', '900'], 15000);
run('reload', ['reload'], 30000);
await sleep(2500);

// 提速并自动代打玩家座位
run('提速', ['eval', `window.__splendor.settings.aiDelay = 60; 'ok'`]);

let over = false;
let steps = 0;
for (let i = 0; i < 400 && !over; i++) {
  const res = run('步' + i, ['eval', `(function(){
    const A = window.__splendor;
    const s = A.state();
    if (!s) return JSON.stringify({err:'no state'});
    if (s.over) return JSON.stringify({over:true, winner:s.winner, ranking:s.ranking, scores:s.players.map(p=>p.points), cards:s.players.map(p=>p.cards.length), reason:s.endReason, errs:window.__errs});
    const p = s.players[s.current];
    if (!p.human) return JSON.stringify({ai:true, cur:s.current});
    if (s.phase === 'discard') {
      const need = A.discardNeed();
      const tokens = {};
      let left = need;
      for (const c of ['GOLD','W','U','G','R','K']) {
        while (left > 0 && (p.tokens[c]||0) - (tokens[c]||0) > 0) { tokens[c] = (tokens[c]||0)+1; left--; }
      }
      A.doAction({type:'discard', tokens});
      return JSON.stringify({discarded:need});
    }
    if (s.phase === 'noble') {
      A.doAction({type:'chooseNoble', nobleId: s.nobles[0].id});
      return JSON.stringify({noble:true});
    }
    const a = A.aiChoose(s);
    if (!a) return JSON.stringify({noAction:true, phase:s.phase});
    A.doAction(a);
    return JSON.stringify({did:a.type, cur:s.current, pts:s.players.map(x=>x.points)});
  })()`], 20000);
  steps = i;
  if (res.includes('"over":true') || res.includes('over\\":true')) { over = true; break; }
  await sleep(45);
}

EVAL('终局状态', `JSON.stringify({
  over: window.__splendor.state().over,
  reason: window.__splendor.state().endReason,
  ranking: window.__splendor.state().ranking,
  scores: window.__splendor.state().players.map(p=>p.points),
  cards: window.__splendor.state().players.map(p=>p.cards.length),
  nobles: window.__splendor.state().players.map(p=>p.nobles.length),
  tokens: window.__splendor.state().players.map(p=>Object.values(p.tokens).reduce((a,b)=>a+b,0)),
  reserved: window.__splendor.state().players.map(p=>p.reserved.length),
  logLen: window.__splendor.state().log.length,
  logTail: window.__splendor.state().log.slice(-6),
  modalShown: !document.getElementById('overlay').classList.contains('hidden'),
  errs: window.__errs,
  steps: ${steps},
})`);

run('screenshot', ['screenshot', 'C:\\Users\\18531\\Desktop\\璀璨宝石\\tests\\shot4.png'], 30000);
console.log('done, over=' + over);
