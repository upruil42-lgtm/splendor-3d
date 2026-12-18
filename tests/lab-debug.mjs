import { execFileSync } from 'node:child_process';
const EXE = 'C:/Users/18531/.workbuddy/binaries/node/workspace/node_modules/agent-browser/bin/agent-browser-win32-x64.exe';
const ROOT = 'C:/Users/18531/Desktop/璀璨宝石';
const run = (args) => { try { return execFileSync(EXE, args, {encoding:'utf8', timeout:40000, maxBuffer:1<<24}); } catch(e){ return 'FAIL ' + (e.stdout||'') + (e.stderr||''); } };
console.log(run(['close','--all']));
console.log(run(['open','http://127.0.0.1:5178/lab/lab.html?m=5','--init-script',ROOT+'/tests/init.js']));
console.log(run(['set','viewport','1600','900']));
await new Promise(r=>setTimeout(r,2500));
console.log(run(['eval','__lab.setAll({light:12, exposure:2.4}); JSON.stringify(__lab.measureTone())']));


console.log(run(['close','--all']));
