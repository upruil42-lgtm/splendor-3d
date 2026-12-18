// tests/verify-standalone.mjs —— 用 file:// 打开单文件版，确认无需服务器即可运行
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const EXE =
  'C:\\Users\\18531\\.workbuddy\\binaries\\node\\workspace\\node_modules\\agent-browser\\bin\\agent-browser-win32-x64.exe';
const ROOT = 'C:\\Users\\18531\\Desktop\\璀璨宝石';
const REPORT = ROOT + '\\tests\\standalone-report.txt';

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

const URL = encodeURI('file:///C:/Users/18531/Desktop/璀璨宝石/璀璨宝石.html');

run('close', ['close', '--all'], 15000);
run('open', ['open', URL, '--init-script', ROOT + '\\tests\\init.js'], 30000);
run('viewport', ['set', 'viewport', '1600', '900'], 15000);
run('reload', ['reload'], 30000);
await sleep(2600);

EVAL('启动自检', `JSON.stringify({
  url: location.protocol,
  hasApp: !!window.__splendor,
  objs: window.__splendor ? window.__splendor.board.objects ? window.__splendor.board.objects.length : -1 : -1,
  loading: getComputedStyle(document.getElementById('loading')).display,
  renderCount: window.__renderCount || 0,
  seats: window.__splendor ? window.__splendor.state().players.map(p=>({n:p.name,h:p.human})) : null,
  errs: window.__errs,
})`);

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
EVAL('终局核对', `JSON.stringify({
  over: window.__splendor.state().over,
  reason: window.__splendor.state().endReason,
  scores: window.__splendor.state().players.map(p=>p.points),
  cards: window.__splendor.state().players.map(p=>p.cards.length),
  turns: window.__splendor.state().players.map(p=>p.turnsTaken),
  logLen: window.__splendor.state().log.length,
  modal: !document.getElementById('overlay').classList.contains('hidden'),
  modalText: (document.querySelector('#overlay .modal h2')||{}).textContent,
  errs: window.__errs,
  renders: window.__renderCount,
})`);
run('screenshot', ['screenshot', ROOT + '\\tests\\shot-standalone.png'], 30000);
console.log('over=' + over);
