// tests/lab-shot.mjs —— 实验台批量截图与数值采集
// 用法：node tests/lab-shot.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const EXE =
  'C:\\Users\\18531\\.workbuddy\\binaries\\node\\workspace\\node_modules\\agent-browser\\bin\\agent-browser-win32-x64.exe';
const ROOT = 'C:\\Users\\18531\\Desktop\\璀璨宝石';
const OUT = ROOT + '\\lab\\shots';
const REPORT = OUT + '\\lab-report.txt';
if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });

const report = [];
const run = (label, args, timeout = 40000) => {
  let text;
  try {
    text = execFileSync(EXE, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26, timeout }) || '(no output)';
  } catch (e) {
    text = `### FAILED ${e.status} ${(e.stdout || '').slice(0, 800)} ${(e.stderr || '').slice(0, 800)}`;
  }
  report.push(`===== ${label} =====\n${text}\n`);
  fs.writeFileSync(REPORT, report.join('\n'), 'utf8');
  return text;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (name) => run('shot ' + name, ['screenshot', `${OUT}\\${name}.png`], 40000);

run('close', ['close', '--all'], 15000);
run('open', ['open', 'http://127.0.0.1:5178/lab/lab.html?m=1', '--init-script', ROOT + '\\tests\\init.js'], 40000);
run('viewport', ['set', 'viewport', '1600', '900'], 15000);
await sleep(3000);

// ---------- 实验一 ----------
run('m1-default', ['eval', `__lab.setAll({t:[0.9,0.35,0], r:[0,55,0], s:[1,1,1], arm:35, fore:28}) && 'ok'`]);
await sleep(700);
run('m1-hud', ['eval', `__lab.hud()`]);
await shot('exp1-trs');

run('m1-rts', ['eval', `__lab.setAll({t:[1.05,0.75,0.25], r:[0,55,0], s:[1.25,0.8,1]}) && 'ok'`]);
await sleep(700);
run('m1-hud2', ['eval', `__lab.hud()`]);
await shot('exp1-rts');

run('m1-hier', ['eval', `__lab.setAll({arm:68, fore:52}); __lab.camMove([0.4,3.0,1.4],[0,1.1,-2.2])`]);
await sleep(900);
run('m1-hud3', ['eval', `__lab.hud()`]);
await shot('exp1-hierarchy');

// ---------- 实验二 ----------
run('m2', ['eval', `__lab.setMode(2)`]);
await sleep(1200);
run('m2-hud', ['eval', `__lab.hud()`]);
await shot('exp2-triangles');

run('m2-lines', ['eval', `__lab.setAll({mode:'LINES', depth:true, cull:false, blend:false}) && 'ok'`]);
await sleep(500);
await shot('exp2-lines');

run('m2-nodepth', ['eval', `__lab.setAll({mode:'TRIANGLES', depth:false, blend:true, alpha:0.6}) && 'ok'`]);
await sleep(500);
run('m2-hud2', ['eval', `__lab.hud()`]);
await shot('exp2-nodepth');

run('m2-fault', ['eval', `__lab.setAll({fault:'type', depth:true, blend:false}) && 'ok'`]);
await sleep(600);
run('m2-hud3', ['eval', `__lab.hud()`]);
await shot('exp2-fault');

run('m2-reset', ['eval', `__lab.setAll({fault:'', mode:'TRIANGLES', depth:true, cull:false, blend:false}) && 'ok'`]);

// ---------- 实验三 ----------
run('m3', ['eval', `__lab.setMode(3)`]);
await sleep(1500);
run('m3-pick', ['eval', `__lab.setAll({type:'persp', fov:45, near:0.1, far:100}); JSON.stringify(__lab.pickPoint(2.35,0.09,0))`]);
await sleep(700);
run('m3-hud', ['eval', `__lab.hud()`]);
await shot('exp3-persp-pick');

run('m3-ortho', ['eval', `__lab.setAll({type:'ortho'}) && 'ok'`]);
await sleep(700);
run('m3-hud2', ['eval', `__lab.hud()`]);
await shot('exp3-ortho');

run('m3-near', ['eval', `__lab.setAll({type:'persp', near:0.01, far:1000}); __lab.camMove([3.0,4.2,5.8],[0,0.4,0])`]);
await sleep(700);
run('m3-hud3', ['eval', `__lab.hud()`]);
await shot('exp3-near-small');

// ---------- 实验四 ----------
run('m4', ['eval', `__lab.setMode(4)`]);
await sleep(1200);
run('m4-mesh', ['eval', `__lab.setAll({tab:'mesh', flat:false, showNormals:true}) && 'ok'`]);
await sleep(700);
run('m4-hud', ['eval', `__lab.hud()`]);
await shot('exp4-mesh');

run('m4-curve', ['eval', `__lab.setAll({tab:'curve', t:0.42}) && 'ok'`]);
await sleep(700);
run('m4-hud2', ['eval', `__lab.hud()`]);
await shot('exp4-bezier');

run('m4-surf', ['eval', `__lab.setAll({tab:'surface'}) && 'ok'`]);
await sleep(700);
run('m4-hud3', ['eval', `__lab.hud()`]);
await shot('exp4-surface');

run('m4-sub', ['eval', `__lab.setAll({tab:'sub', level:3}) && 'ok'`]);
await sleep(700);
run('m4-hud4', ['eval', `__lab.hud()`]);
await shot('exp4-subdiv');

// ---------- 实验五 ----------
run('m5', ['eval', `__lab.setMode(5)`]);
await sleep(1500);
run('m5-hud', ['eval', `__lab.hud()`]);
await shot('exp5-matrix');

run('m5-vec', ['eval', `__lab.setAll({showVectors:true, tonemap:'ACES', exposure:1.0}) && 'ok'`]);
await sleep(500);
await shot('exp5-vectors');

run('m5-measure', ['eval', `JSON.stringify(__lab.measureTone())`]);
run('m5-lowexp', ['eval', `__lab.setAll({showVectors:false, tonemap:'Linear', exposure:2.4, light:12}) && 'ok'`]);
await sleep(600);
run('m5-hud2', ['eval', `__lab.hud()`]);
await shot('exp5-linear');

run('m5-aces', ['eval', `__lab.setAll({tonemap:'ACES', exposure:2.4, light:12}) && 'ok'`]);
run('m5-measure2', ['eval', `JSON.stringify(__lab.measureTone())`]);
await sleep(500);
await shot('exp5-aces');

// ---------- 实验六 ----------
run('m6', ['eval', `__lab.setMode(6)`]);
await sleep(1500);
run('m6-hud', ['eval', `__lab.hud() + '\\n' + JSON.stringify(__lab.info())`]);
await shot('exp6-filter');

run('m6-wrap', ['eval', `__lab.setAll({wrap:'Clamp', uvScale:2.0, mip:false}) && 'ok'`]);
await sleep(600);
await shot('exp6-clamp-nomip');

run('m6-sdf', ['eval', `__lab.setAll({wrap:'Repeat', uvScale:6.0, mip:true, pattern:'sdf'}) && 'ok'`]);
await sleep(600);
run('m6-hud2', ['eval', `__lab.hud()`]);
await shot('exp6-sdf');

run('m6-noise', ['eval', `__lab.setAll({pattern:'noise'}) && 'ok'`]);
await sleep(800);
await shot('exp6-noise');

run('errs', ['eval', `JSON.stringify(window.__errs || [])`]);
run('close2', ['close', '--all'], 15000);
console.log('done');
