// tests/probe-bar.mjs —— 排查横屏下 #actionbar 高度异常
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const EXE =
  'C:\\Users\\18531\\.workbuddy\\binaries\\node\\workspace\\node_modules\\agent-browser\\bin\\agent-browser-win32-x64.exe';
const ROOT = 'C:\\Users\\18531\\Desktop\\璀璨宝石';
const REPORT = ROOT + '\\tests\\bar-report.txt';
const report = [];
const run = (label, args, timeout = 30000) => {
  let text;
  try {
    text = execFileSync(EXE, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26, timeout }) || '(no output)';
  } catch (e) {
    text = `### FAILED ${e.status} ${e.stdout || ''} ${e.stderr || ''}`;
  }
  report.push(`===== ${label} =====\n${text}\n`);
  fs.writeFileSync(REPORT, report.join('\n'), 'utf8');
  return text;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

run('close', ['close', '--all'], 15000);
run('open', ['open', 'http://127.0.0.1:5178/'], 30000);
run('viewport landscape', ['set', 'viewport', '844', '390'], 15000);
await sleep(2200);

run('横屏操作栏探查', ['eval', `(function(){
  const bar = document.getElementById('actionbar');
  const cs = getComputedStyle(bar);
  const kids = [...bar.children].map(k => {
    const b = k.getBoundingClientRect(); const s = getComputedStyle(k);
    return {id: k.id, cls: k.className, h: +b.height.toFixed(0), w: +b.width.toFixed(0),
            flex: s.flex, display: s.display, minH: s.minHeight};
  });
  const btns = [...bar.querySelectorAll('.btn')].map(b => ({t: b.textContent, h: +b.getBoundingClientRect().height.toFixed(0)}));
  const hint = document.getElementById('hintText');
  return JSON.stringify({
    bar: {h: +bar.getBoundingClientRect().height.toFixed(0), flexWrap: cs.flexWrap, padding: cs.padding,
          align: cs.alignItems, display: cs.display},
    kids, btns,
    hintH: +hint.getBoundingClientRect().height.toFixed(0),
    hintScrollH: hint.scrollHeight,
    mainHtml: document.getElementById('actionMain').innerHTML.slice(0, 300),
  });
})()`]);
