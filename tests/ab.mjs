import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const EXE =
  'C:\\Users\\18531\\.workbuddy\\binaries\\node\\workspace\\node_modules\\agent-browser\\bin\\agent-browser-win32-x64.exe';

const outPath = process.argv[2];
const cmd = process.argv[3];
const args = process.argv.slice(4);

let text;
try {
  const out = execFileSync(EXE, [cmd, ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 1 << 26,
    timeout: 90000,
  });
  text = `### OK\n${out}`;
} catch (e) {
  text = `### FAILED (exit ${e.status})\n--- stdout ---\n${e.stdout || ''}\n--- stderr ---\n${e.stderr || ''}\n--- message ---\n${e.message || ''}`;
}

if (outPath) fs.writeFileSync(outPath, text, 'utf8');
else console.log(text);
process.exit(0);
