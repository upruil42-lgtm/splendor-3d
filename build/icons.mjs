// build/icons.mjs
// 生成「添加到主屏幕」用的应用图标（PNG），零依赖：自己画像素 + 自己编码 PNG。
// 用法：node build/icons.mjs "C:\Users\18531\Desktop\璀璨宝石"
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = path.resolve(process.argv[2] || '.');
const OUTDIR = path.join(ROOT, 'icons');

/* ---------------- PNG 编码 ---------------- */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePNG(w, h, rgba) {
  const stride = w * 4;
  const raw = Buffer.alloc((stride + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (stride + 1)] = 0; // filter: none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, y * stride + stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/* ---------------- 绘制 ---------------- */
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const mix = (a, b, t) => a + (b - a) * t;
function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

const BG_C = [0x1d, 0x4a, 0x39]; // 中心墨绿
const BG_E = [0x04, 0x0a, 0x08]; // 四角近黑
const GEM_HI = [0xf8, 0xfd, 0xff];
const GEM_LO = [0x8f, 0xcf, 0xef];
const GOLD = [0xe8, 0xb4, 0x4e];

const R = 0.545; // 宝石半径（归一化到 [-1,1]）

// 返回该点的 [r,g,b]
function shade(u, v) {
  const r = Math.hypot(u, v);

  // 背景：中心墨绿 -> 四角近黑
  const t = smoothstep(0, 1, clamp(r / 1.45, 0, 1));
  let cr = mix(BG_C[0], BG_E[0], t);
  let cg = mix(BG_C[1], BG_E[1], t);
  let cb = mix(BG_C[2], BG_E[2], t);

  // 宝石周边的柔和暗影，让主体浮起来
  const band = smoothstep(0.92, 0.62, r) - smoothstep(0.60, 0.545, r);
  const k = 1 - 0.42 * Math.max(0, band);
  cr *= k;
  cg *= k;
  cb *= k;

  if (r < R + 0.006) {
    // 12 个切面，明暗交替 + 整体受左上方向光（右下自然偏暗）
    const ang = Math.atan2(v, u);
    const seg = Math.floor(((ang + Math.PI) / (Math.PI * 2)) * 12 + 12) % 12;
    const fromLight = 0.84 + 0.16 * Math.cos(ang + Math.PI * 0.75);
    const facet = (seg % 2 === 0 ? 1.0 : 0.74) * fromLight;

    let gr;
    let gg;
    let gb;
    if (r < 0.185) {
      gr = gg = gb = 255; // 台面
    } else {
      const kk = clamp(1 - (r - 0.185) / 0.33, 0, 1);
      gr = mix(GEM_LO[0], GEM_HI[0], kk) * facet;
      gg = mix(GEM_LO[1], GEM_HI[1], kk) * facet;
      gb = mix(GEM_LO[2], GEM_HI[2], kk) * facet;
    }

    // 金色边圈
    const rim = smoothstep(R - 0.048, R - 0.016, r) * 0.9;
    gr = mix(gr, GOLD[0], rim);
    gg = mix(gg, GOLD[1], rim);
    gb = mix(gb, GOLD[2], rim);

    // 左上高光
    const hr = Math.hypot(u + 0.19, (v + 0.22) * 1.35);
    const hi = (1 - smoothstep(0.03, 0.16, hr)) * 0.9;
    gr = mix(gr, 255, hi);
    gg = mix(gg, 255, hi);
    gb = mix(gb, 255, hi);

    // 外缘抗锯齿
    const cov = 1 - smoothstep(R - 0.004, R + 0.004, r);
    cr = mix(cr, gr, cov);
    cg = mix(cg, gg, cov);
    cb = mix(cb, gb, cov);
  }

  return [cr, cg, cb];
}

function renderIcon(S) {
  const SS = 3; // 3×3 超采样做抗锯齿
  const N = S * SS;
  const sum = new Float64Array(S * S * 3);
  for (let y = 0; y < N; y++) {
    const sy = (y / SS) | 0;
    const v = ((y + 0.5) / N) * 2 - 1;
    for (let x = 0; x < N; x++) {
      const sx = (x / SS) | 0;
      const u = ((x + 0.5) / N) * 2 - 1;
      const c = shade(u, v);
      const i = (sy * S + sx) * 3;
      sum[i] += c[0];
      sum[i + 1] += c[1];
      sum[i + 2] += c[2];
    }
  }
  const inv = 1 / (SS * SS);
  const px = Buffer.alloc(S * S * 4);
  for (let i = 0; i < S * S; i++) {
    px[i * 4] = clamp(Math.round(sum[i * 3] * inv), 0, 255);
    px[i * 4 + 1] = clamp(Math.round(sum[i * 3 + 1] * inv), 0, 255);
    px[i * 4 + 2] = clamp(Math.round(sum[i * 3 + 2] * inv), 0, 255);
    px[i * 4 + 3] = 255;
  }
  return px;
}

fs.mkdirSync(OUTDIR, { recursive: true });
const sizes = [180, 192, 512];
for (const s of sizes) {
  const buf = encodePNG(s, s, renderIcon(s));
  const file = path.join(OUTDIR, `icon-${s}.png`);
  fs.writeFileSync(file, buf);
  console.log(`生成 ${path.relative(ROOT, file)}  ${s}x${s}  ${(buf.length / 1024).toFixed(1)} KB`);
}
