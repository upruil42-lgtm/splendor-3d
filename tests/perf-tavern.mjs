// tests/perf-tavern.mjs —— 定位卡顿：统计灯光/网格并对比「全量 / 隐藏酒馆 / 关掉点光」的单帧渲染耗时
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const EXE =
  'C:\\Users\\18531\\.workbuddy\\binaries\\node\\workspace\\node_modules\\agent-browser\\bin\\agent-browser-win32-x64.exe';
const ROOT = 'C:\\Users\\18531\\Desktop\\璀璨宝石';
const REPORT = ROOT + '\\tests\\perf-tavern-report.txt';

const run = (label, args, timeout = 60000) => {
  let text;
  try {
    text = execFileSync(EXE, args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 1 << 26,
      timeout,
    }) || '(no output)';
  } catch (e) {
    text = `### FAILED ${e.status} ${e.stderr || ''} ${e.message || ''}`;
  }
  fs.appendFileSync(REPORT, `===== ${label} =====\n${text}\n\n`, 'utf8');
  return text;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const MEASURE = `(function(){
  const S = window.__splendor.stage;
  const scene = S.scene, r = S.renderer, gl = r.getContext();
  let lights = 0, pointLights = 0, meshes = 0, casters = 0, transparent = 0, textures = 0;
  const mats = new Set();
  scene.traverse(function(o){
    if (o.isLight) { lights++; if (o.isPointLight) pointLights++; }
    if (o.isMesh) {
      meshes++;
      if (o.castShadow) casters++;
      const m = o.material;
      if (m) { if (m.transparent) transparent++; if (!mats.has(m)) mats.add(m); }
    }
  });
  const bench = function(n){
    for (let i = 0; i < 3; i++) r.render(scene, S.camera);
    gl.finish();
    const t0 = performance.now();
    for (let i = 0; i < n; i++) r.render(scene, S.camera);
    gl.finish();
    return +((performance.now() - t0) / n).toFixed(2);
  };
  const full = bench(20);
  const info = r.info;
  const stats = {
    lights: lights, pointLights: pointLights, meshes: meshes, casters: casters,
    transparent: transparent, materials: mats.size,
    calls: info.render.calls, triangles: info.render.triangles,
    programs: info.programs ? info.programs.length : -1,
    geometries: info.memory.geometries, textures: info.memory.textures,
    fullMs: full,
  };
  const tavern = scene.getObjectByName('tavern');
  if (tavern) { tavern.visible = false; stats.noTavernMs = bench(20); tavern.visible = true; }
  const points = [];
  scene.traverse(function(o){ if (o.isPointLight) { points.push(o); o.visible = false; } });
  stats.noPointLightsMs = bench(20);
  points.forEach(function(o){ o.visible = true; });
  const shadow = r.shadowMap.enabled;
  r.shadowMap.enabled = false;
  stats.noShadowMs = bench(20);
  r.shadowMap.enabled = shadow;
  return JSON.stringify(stats);
})()`;

const FPS = `(function(){
  return new Promise(function(resolve){
    const before = window.__renderCount || 0;
    let n = 0; const t0 = performance.now();
    function f(){
      n++;
      const el = performance.now() - t0;
      if (el < 2500) requestAnimationFrame(f);
      else {
        const renders = (window.__renderCount || 0) - before;
        resolve(JSON.stringify({
          rafFps: Math.round(n / (el / 1000)),
          rendersPerSec: Math.round(renders / (el / 1000)),
          errs: window.__errs || [],
        }));
      }
    }
    requestAnimationFrame(f);
  });
})()`;

fs.writeFileSync(REPORT, '', 'utf8');
run('close', ['close', '--all'], 15000);
run('open', ['open', 'http://127.0.0.1:5178/', '--init-script', ROOT + '\\tests\\init.js'], 30000);
run('viewport', ['set', 'viewport', '1600', '900'], 15000);
await sleep(3500);
run('场景统计与渲染耗时', ['eval', MEASURE], 90000);
run('实际帧率', ['eval', FPS], 30000);
console.log('done');
