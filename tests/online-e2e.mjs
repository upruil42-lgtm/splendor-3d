// 联机端到端 v2：每个窗口的完整流程压缩进单次 eval（内部 await 串联），
// 规避 agent-browser 多次 eval 落点不稳定的问题。
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const EXE =
  'C:\\Users\\18531\\.workbuddy\\binaries\\node\\workspace\\node_modules\\agent-browser\\bin\\agent-browser-win32-x64.exe';

const report = [];
const run = (label, args, timeout = 40000) => {
  let text;
  try {
    const out = execFileSync(EXE, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26, timeout });
    text = out || '(no output)';
  } catch (e) {
    const got = (e.stdout || '').trim();
    text = got ? got + `\n(timed out but produced output)` : `### FAILED exit=${e.status} ${e.stderr || ''}`;
  }
  report.push(`===== ${label} =====\n${text.slice(0, 2500)}\n`);
  fs.writeFileSync('C:\\Users\\18531\\Desktop\\璀璨宝石\\tests\\online-e2e-report.txt', report.join('\n'), 'utf8');
  return text;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const EVAL = (tag, js, timeout) => run(tag, ['eval', js, '--session', tag], timeout);

const URL = process.argv[2] || 'https://splendor-3d.app.workbuddy.host/?sharecode=42GHO5PON7';
const INIT = 'C:\\Users\\18531\\Desktop\\璀璨宝石\\tests\\init.js';

// 单次 eval：等待就绪 → 建房 → 返回房号
const HOST_FLOW = `(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 30; i++) {
    if (window.__splendor && document.getElementById('btnOnline')) break;
    await sleep(1000);
  }
  if (!document.getElementById('btnOnline')) return JSON.stringify({ error: 'not ready' });
  window.__splendor.settings.aiDelay = 35;
  document.getElementById('btnOnline').click();
  await sleep(400);
  const name = document.querySelector('.online-input');
  if (!name) return JSON.stringify({ error: 'no name input' });
  name.value = '甲';
  document.getElementById('mOk').click();
  await sleep(400);
  const create = document.getElementById('onCreate');
  if (!create) return JSON.stringify({ error: 'no create btn' });
  create.click();
  await sleep(2500);
  const h2 = document.querySelector('#overlay .modal h2');
  return JSON.stringify({
    code: h2 ? h2.textContent.replace('房间', '').trim() : null,
    seats: document.querySelectorAll('.seat-row').length,
    errs: window.__errs,
  });
})()`;

// 单次 eval：房号加入 → 返回等待室状态
const GUEST_FLOW = (code) => `(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 30; i++) {
    if (window.__splendor && document.getElementById('btnOnline')) break;
    await sleep(1000);
  }
  if (!document.getElementById('btnOnline')) return JSON.stringify({ error: 'not ready' });
  window.__splendor.settings.aiDelay = 35;
  document.getElementById('btnOnline').click();
  await sleep(400);
  const name = document.querySelector('.online-input');
  if (!name) return JSON.stringify({ error: 'no name input' });
  name.value = '乙';
  document.getElementById('mOk').click();
  await sleep(400);
  document.getElementById('onJoin').click();
  await sleep(400);
  const codeInput = document.getElementById('onCode');
  if (!codeInput) return JSON.stringify({ error: 'no code input' });
  codeInput.value = '${code}';
  document.getElementById('mOk').click();
  await sleep(2500);
  const h2 = document.querySelector('#overlay .modal h2');
  return JSON.stringify({
    modal: h2 ? h2.textContent : null,
    seats: document.querySelectorAll('.seat-row').length,
    errs: window.__errs,
  });
})()`;

run('close', ['close', '--all'], 15000);

/* ---------- 甲：建房 ---------- */
run('A open', ['open', URL, '--init-script', INIT, '--session', 'oa']);
await sleep(1000);
const hostRes = run('A 建房全流程', ['eval', HOST_FLOW, '--session', 'oa'], 90000);
let roomCode = '';
try {
  // agent-browser eval 输出带 JSON 转义引号（\"code\":\"3F29\"），先还原再匹配
  const plain = hostRes.replace(/\\"/g, '"');
  const m = /"code"\s*:\s*"([A-Z0-9]{4})"/.exec(plain);
  if (m) roomCode = m[1];
} catch (e) {}
report.push(`>>> 房号: ${roomCode}\n`);
if (!roomCode) {
  console.log('FAILED: no room code');
  process.exit(1);
}

/* ---------- 乙：房号加入 ---------- */
run('B open', ['open', URL, '--init-script', INIT, '--session', 'ob']);
await sleep(1000);
run('B 加入全流程', ['eval', GUEST_FLOW(roomCode), '--session', 'ob'], 90000);

/* ---------- 甲开局 ---------- */
run('A 开局', [
  'eval',
  `(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const b = document.getElementById('wStart');
    if (!b) return JSON.stringify({ error: 'no start btn', modal: (document.querySelector('#overlay .modal h2')||{}).textContent });
    b.click();
    for (let i = 0; i < 15; i++) {
      await sleep(1000);
      const onl = window.__splendor.online();
      if (onl && onl.phase === 'playing' && window.__splendor.state()) {
        const s = window.__splendor.state();
        return JSON.stringify({ names: s.players.map((p) => p.name), current: s.current, errs: window.__errs });
      }
    }
    return JSON.stringify({ error: 'game not started' });
  })()`,
  '--session', 'oa'], 40000);

/* ---------- 乙确认对局同步 ---------- */
await sleep(2000);
run('B 对局核对', [
  'eval',
  `(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < 10; i++) {
      const onl = window.__splendor.online();
      if (onl && onl.phase === 'playing' && window.__splendor.state()) {
        const s = window.__splendor.state();
        return JSON.stringify({ names: s.players.map((p) => p.name), current: s.current, errs: window.__errs });
      }
      await sleep(1000);
    }
    return JSON.stringify({ error: 'B not in game' });
  })()`,
  '--session', 'ob'], 40000);

/* ---------- 交替走子：甲动 seat0 / 乙动 seat1 / AI 自动，跑到 turn>=6 ---------- */
const STEP = `(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 10; i++) {
    const A = window.__splendor;
    const s = A && A.state();
    if (!s) { await sleep(500); continue; }
    if (s.over) return JSON.stringify({ over: true, turn: s.turnNo });
    const onl = A.online();
    if (!onl || onl.phase !== 'playing') return JSON.stringify({ error: 'not playing' });
    if (s.current === 0 && onl.mySeat === 0) {
      A.doAction(A.aiChoose(s));
      return JSON.stringify({ moved: true, turn: s.turnNo });
    }
    await sleep(600);
  }
  const s = window.__splendor.state();
  return JSON.stringify({ idle: true, turn: s ? s.turnNo : null, cur: s ? s.current : null });
})()`;
const STEP_B = STEP.replace(/current === 0 && onl\.mySeat === 0/g, 'current === 1 && onl.mySeat === 1');

let lastTurn = 0;
for (let round = 0; round < 25; round++) {
  const ra = run('甲步' + round, ['eval', STEP, '--session', 'oa'], 40000);
  const rb = run('乙步' + round, ['eval', STEP_B, '--session', 'ob'], 40000);
  if (ra.includes('"over":true') || rb.includes('"over":true')) break;
  const mt = /"turn":(\d+)/.exec(ra);
  if (mt) lastTurn = Math.max(lastTurn, Number(mt[1]));
  if (lastTurn >= 6) break;
  await sleep(800);
}

await sleep(2000);
run('终局核对A', [
  'eval',
  `JSON.stringify((function(){ const s = window.__splendor.state(); return {
    turn: s.turnNo, scores: s.players.map((p) => p.points), v: s.version,
    phase: window.__splendor.online().phase, applied: window.__splendor.online().applied, errs: window.__errs }; })())`,
  '--session', 'oa'], 40000);
run('终局核对B', [
  'eval',
  `JSON.stringify((function(){ const s = window.__splendor.state(); return {
    turn: s.turnNo, scores: s.players.map((p) => p.points), v: s.version, errs: window.__errs }; })())`,
  '--session', 'ob'], 40000);
