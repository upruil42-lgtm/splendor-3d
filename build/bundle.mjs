// build/bundle.mjs
// 把整个 three.js 版璀璨宝石打成「一个 HTML 文件」，双击即可离线打开。
// 原理：把每个 ES Module 包进一个函数作用域，用一个极简 __req 加载器串联，
// 最后整体内联成普通 <script>（不用 type="module"，因此 file:// 下不会被 CORS 拦截）。
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.argv[2] || '.');
const OUT = path.join(ROOT, process.argv[3] || '璀璨宝石.html');

// 逻辑模块 id -> 磁盘文件
const ENTRIES = {
  three: 'vendor/three.module.js',
  'three/addons/OrbitControls.js': 'vendor/OrbitControls.js',
  'src/main.js': 'src/main.js',
  'src/render/scene.js': 'src/render/scene.js',
  'src/render/board.js': 'src/render/board.js',
  'src/render/textures.js': 'src/render/textures.js',
  'src/render/tavern.js': 'src/render/tavern.js',
  'src/ui/hud.js': 'src/ui/hud.js',
  'src/net/online.js': 'src/net/online.js',
  'src/engine/rules.js': 'src/engine/rules.js',
  'src/engine/ai.js': 'src/engine/ai.js',
  'src/engine/cards.js': 'src/engine/cards.js',
};

function resolveId(spec, fromId) {
  if (ENTRIES[spec]) return spec;
  const base = spec.startsWith('.') ? path.posix.normalize(path.posix.join(path.posix.dirname(fromId), spec)) : spec;
  if (ENTRIES[base]) return base;
  throw new Error(`无法解析模块 "${spec}"（来自 ${fromId}）`);
}

const RE_IMPORT = /^[ \t]*import\s+([\s\S]*?)\s+from\s+['"]([^'"]+)['"]\s*;?[ \t]*$/gm;
const RE_EXPORT_LIST = /^[ \t]*export\s*\{([\s\S]*?)\}\s*;?[ \t]*$/gm;
const RE_EXPORT_DECL = /^([ \t]*)export\s+(const|let|var|async\s+function\*?|function\*?|class)\s+([A-Za-z_$][\w$]*)/gm;
const RE_EXPORT_DEFAULT = /^([ \t]*)export\s+default\s+/gm;

function transform(src, selfId) {
  const exported = new Map(); // exportedName -> localExpression

  // 1) import -> 解构自 __req
  src = src.replace(RE_IMPORT, (m, clause, spec) => {
    const id = resolveId(spec, selfId);
    const c = clause.trim();
    if (/^\*\s+as\s+/.test(c)) {
      return `const ${c.replace(/^\*\s+as\s+/, '').trim()} = __req(${JSON.stringify(id)});`;
    }
    if (c.startsWith('{')) {
      const inner = c.slice(1, c.lastIndexOf('}'));
      const names = inner
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => s.replace(/\s+as\s+/, ': '))
        .join(', ');
      return `const { ${names} } = __req(${JSON.stringify(id)});`;
    }
    // 默认导入（本项目未用到，兜底处理）
    return `const ${c} = __req(${JSON.stringify(id)}).default;`;
  });

  // 2) export { a, b as c }
  src = src.replace(RE_EXPORT_LIST, (m, inner) => {
    for (const part of inner.split(',')) {
      const t = part.trim();
      if (!t) continue;
      const as = t.split(/\s+as\s+/);
      exported.set((as[1] || as[0]).trim(), as[0].trim());
    }
    return '';
  });

  // 3) export default
  src = src.replace(RE_EXPORT_DEFAULT, (m, indent) => `${indent}__exports.default = `);

  // 4) export const/let/var/function/class
  src = src.replace(RE_EXPORT_DECL, (m, indent, kw, name) => {
    exported.set(name, name);
    return `${indent}${kw} ${name}`;
  });

  const leftover = src.match(/^[ \t]*export\s/m);
  if (leftover) throw new Error(`${selfId} 中仍有未处理的 export 语句`);

  const assign = [...exported.entries()]
    .map(([out, local]) => (out === local ? out : `${out}: ${local}`))
    .join(', ');
  const tail = assign ? `\nObject.assign(__exports, { ${assign} });\n` : '\n';
  return src + tail;
}

let out = [];
out.push('/* 璀璨宝石 · 3D 人机对战 —— 单文件离线版（three.js 已内联） */');
out.push('(function () {');
out.push("'use strict';");
out.push('var __mods = {}, __cache = {};');
out.push('function __def(id, fn) { __mods[id] = fn; }');
out.push('function __req(id) {');
out.push('  if (Object.prototype.hasOwnProperty.call(__cache, id)) return __cache[id];');
out.push('  var fn = __mods[id];');
out.push('  if (!fn) throw new Error("模块未找到: " + id);');
out.push('  var m = (__cache[id] = {});');
out.push('  fn(m, __req);');
out.push('  return m;');
out.push('}');

let totalIn = 0;
for (const [id, rel] of Object.entries(ENTRIES)) {
  const file = path.join(ROOT, rel);
  const src = fs.readFileSync(file, 'utf8');
  totalIn += src.length;
  out.push(`\n/* ===== ${id} (${rel}) ===== */`);
  out.push(`__def(${JSON.stringify(id)}, function (__exports, __req) {`);
  out.push(transform(src, id));
  out.push('});');
}
out.push("\n__req('src/main.js');");
out.push('})();');
const bundle = out.join('\n');

// ---------- 组装 HTML ----------
const htmlSrc = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');

// 内联进 <script> 的代码不能出现 </script 或 <!--（会被 HTML 解析器截断）
for (const bad of ['</script', '<!--']) {
  const n = bundle.split(bad.toLowerCase()).length - 1;
  if (n) throw new Error(`打包结果中出现 ${n} 处 "${bad}"，需要转义后再内联`);
}

let html = htmlSrc;
const linkTag = '<link rel="stylesheet" href="./styles.css" />';
if (!html.includes(linkTag)) throw new Error('未找到 styles.css 的 link 标签');
// 注意：必须用「函数式替换」，否则内容里的 $' / $& / $1 会被当成替换占位符
html = html.replace(linkTag, () => `<style>\n${css}\n</style>`);

html = html.replace(/<script type="importmap">[\s\S]*?<\/script>\s*/, '');

// 单文件离线版（file://）没有 PWA 安装能力：manifest 引用去掉，图标内联成 data URI
html = html.replace('<link rel="manifest" href="./manifest.webmanifest" />', () => '');
const iconBuf = fs.existsSync(path.join(ROOT, 'icons/icon-192.png'))
  ? fs.readFileSync(path.join(ROOT, 'icons/icon-192.png'))
  : null;
if (iconBuf) {
  const b64 = iconBuf.toString('base64');
  html = html.replace(/<link rel="icon"[^>]*\/>\s*<link rel="icon"[^>]*\/>\s*<link rel="apple-touch-icon"[^>]*\/>\s*/, () =>
    `<link rel="icon" type="image/png" href="data:image/png;base64,${b64}" />\n<link rel="apple-touch-icon" sizes="180x180" href="data:image/png;base64,${b64}" />\n`
  );
}

const modTag = '<script type="module" src="./src/main.js"></script>';
if (!html.includes(modTag)) throw new Error('未找到 main.js 的 script 标签');
html = html.replace(modTag, () => `<script>\n${bundle}\n</script>`);

// 单文件版无需联网，补一个说明性注释
html = html.replace('<title>', () => '<!-- 单文件离线版：双击即可打开，不需要服务器、不需要联网 -->\n<title>');

fs.writeFileSync(OUT, html, 'utf8');
console.log(`源文件合计 ${(totalIn / 1024).toFixed(0)} KB`);
console.log(`打包完成 -> ${OUT}  (${(html.length / 1024).toFixed(0)} KB)`);
