// 酒馆场景：牌桌之外的完整环境层。
// 程序化生成：地板 / 拱廊 / 彩窗 / 吧台 / 书架 / 壁炉 / 地毯 / 器物 / 光柱 / 浮尘。
// 设计约束：一切实体都在牌桌（半径 7.5）之外或后墙一侧，不遮挡卡牌与筹码；
// 动画只在渲染帧里推进，移动端不做逐帧额外渲染。
import * as THREE from 'three';

const PI2 = Math.PI * 2;
// 固定伪随机：同一位置每次刷新都一致，截图与回归测试稳定
function rnd(i, salt = 0) {
  const s = Math.sin(i * 127.1 + salt * 311.7 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function tex(c, repeatX = 1, repeatY = 1) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = 8;
  return t;
}

/* ============================== 程序化贴图 ============================== */

// 深橡木地板：长条木板 + 错缝 + 木纹 + 铆钉
function floorTexture() {
  const W = 512;
  const H = 512;
  const c = canvas(W, H);
  const x = c.getContext('2d');
  x.fillStyle = '#24170f';
  x.fillRect(0, 0, W, H);
  const rows = 12;
  const rh = H / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 3) * 70;
    for (let b = -1; b < 8; b++) {
      const bx = b * 112 + offset;
      const tone = 0.78 + rnd(r * 17 + b * 31, 1) * 0.42;
      const base = [63, 40, 25].map((v) => Math.round(v * tone));
      x.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`;
      x.fillRect(bx + 2, r * rh + 2, 108, rh - 4);
      const sg = x.createLinearGradient(bx, r * rh, bx, (r + 1) * rh);
      sg.addColorStop(0, 'rgba(255,224,180,0.10)');
      sg.addColorStop(0.45, 'rgba(0,0,0,0)');
      sg.addColorStop(1, 'rgba(0,0,0,0.22)');
      x.fillStyle = sg;
      x.fillRect(bx + 2, r * rh + 2, 108, rh - 4);
      x.strokeStyle = 'rgba(18,10,6,0.26)';
      x.lineWidth = 1;
      for (let k = 0; k < 4; k++) {
        const yy = r * rh + 7 + k * (rh - 12) / 4 + rnd(r * 5 + b * 9 + k, 2) * 3;
        x.beginPath();
        x.moveTo(bx + 6, yy);
        x.bezierCurveTo(bx + 36, yy + 2, bx + 74, yy - 2, bx + 104, yy + 1);
        x.stroke();
      }
      x.fillStyle = 'rgba(255,222,170,0.06)';
      x.fillRect(bx + 2, r * rh + 2, 108, 2);
      // 木板接缝处的铁钉
      x.fillStyle = 'rgba(16,12,9,0.55)';
      for (const nx of [bx + 10, bx + 101]) {
        x.beginPath();
        x.arc(nx, r * rh + 8, 1.6, 0, PI2);
        x.fill();
      }
    }
  }
  return tex(c, 3, 3);
}

// 石墙：不规则砖块 + 灰缝 + 斑驳
function stoneTexture() {
  const W = 512;
  const H = 256;
  const c = canvas(W, H);
  const x = c.getContext('2d');
  x.fillStyle = '#22201c';
  x.fillRect(0, 0, W, H);
  const rows = 7;
  const rh = H / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * 46;
    for (let b = -1; b < 9; b++) {
      const bx = b * 92 + off;
      const tone = 0.68 + rnd(r * 37 + b * 53 + r * b, 3) * 0.52;
      const col = [92, 88, 78].map((v) => Math.round(v * tone));
      x.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`;
      x.fillRect(bx + 2, r * rh + 2, 88, rh - 4);
      const sg = x.createLinearGradient(bx, r * rh, bx + 88, (r + 1) * rh);
      sg.addColorStop(0, 'rgba(255,240,210,0.12)');
      sg.addColorStop(0.5, 'rgba(0,0,0,0)');
      sg.addColorStop(1, 'rgba(0,0,0,0.24)');
      x.fillStyle = sg;
      x.fillRect(bx + 2, r * rh + 2, 88, rh - 4);
      x.fillStyle = 'rgba(0,0,0,0.10)';
      for (let k = 0; k < 7; k++) {
        const px = bx + 5 + ((k * 29 + r * 17) % 76);
        const py = r * rh + 4 + ((k * 13 + b * 7) % (rh - 8));
        x.fillRect(px, py, 3 + (k % 3), 2);
      }
      x.fillStyle = 'rgba(255,240,210,0.06)';
      x.fillRect(bx + 2, r * rh + 2, 88, 2);
    }
  }
  return tex(c, 3, 1.4);
}

// 地毯：深红底 + 金色藤纹 + 两层回纹边 + 中央纹章
function rugTexture() {
  const S = 1024;
  const c = canvas(S, S);
  const x = c.getContext('2d');
  const cx = S / 2;
  const cy = S / 2;
  const bg = x.createRadialGradient(cx, cy, 80, cx, cy, S / 2);
  bg.addColorStop(0, '#7b3029');
  bg.addColorStop(0.65, '#5a221e');
  bg.addColorStop(1, '#341310');
  x.fillStyle = bg;
  x.fillRect(0, 0, S, S);
  // 外圈金边
  x.strokeStyle = '#b99652';
  x.lineWidth = 14;
  x.beginPath();
  x.arc(cx, cy, S / 2 - 24, 0, PI2);
  x.stroke();
  x.strokeStyle = 'rgba(238,208,140,0.65)';
  x.lineWidth = 3;
  x.beginPath();
  x.arc(cx, cy, S / 2 - 44, 0, PI2);
  x.stroke();
  // 回纹边饰
  x.strokeStyle = 'rgba(214,170,96,0.55)';
  x.lineWidth = 6;
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * PI2;
    const r1 = S / 2 - 72;
    const r2 = S / 2 - 108;
    x.beginPath();
    x.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    x.lineTo(cx + Math.cos(a + 0.045) * r2, cy + Math.sin(a + 0.045) * r2);
    x.stroke();
  }
  // 八瓣花与藤蔓
  x.strokeStyle = 'rgba(220,184,112,0.45)';
  x.lineWidth = 4;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI2;
    x.beginPath();
    x.ellipse(cx + Math.cos(a) * 210, cy + Math.sin(a) * 210, 88, 34, a, 0, PI2);
    x.stroke();
  }
  x.beginPath();
  x.arc(cx, cy, 176, 0, PI2);
  x.stroke();
  x.beginPath();
  x.arc(cx, cy, 142, 0, PI2);
  x.stroke();
  // 中央菱形纹章
  x.beginPath();
  x.moveTo(cx, cy - 112);
  x.lineTo(cx + 86, cy);
  x.lineTo(cx, cy + 112);
  x.lineTo(cx - 86, cy);
  x.closePath();
  x.fillStyle = 'rgba(24,14,10,0.42)';
  x.fill();
  x.strokeStyle = '#d8b56e';
  x.lineWidth = 7;
  x.stroke();
  x.fillStyle = '#e8cd90';
  x.font = 'bold 116px serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText('✦', cx, cy + 6);
  // 细微织纹
  x.globalAlpha = 0.05;
  x.fillStyle = '#fff';
  for (let i = 0; i < 2600; i++) {
    x.fillRect(rnd(i, 7) * S, rnd(i, 8) * S, 2, 1);
  }
  x.globalAlpha = 1;
  return tex(c);
}

// 挂毯：暗红底 + 金色双线边框 + 家族纹章
function bannerTexture() {
  const W = 192;
  const H = 384;
  const c = canvas(W, H);
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#722d28');
  g.addColorStop(0.5, '#52201d');
  g.addColorStop(1, '#32110f');
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  x.strokeStyle = '#c9a15e';
  x.lineWidth = 6;
  x.strokeRect(9, 9, W - 18, H - 18);
  x.lineWidth = 2;
  x.strokeRect(18, 18, W - 36, H - 36);
  // 织纹
  x.strokeStyle = 'rgba(255,220,170,0.07)';
  x.lineWidth = 1;
  for (let y = 6; y < H; y += 7) {
    x.beginPath();
    x.moveTo(4, y);
    x.lineTo(W - 4, y);
    x.stroke();
  }
  x.beginPath();
  x.moveTo(W / 2, H * 0.26);
  x.lineTo(W * 0.78, H * 0.5);
  x.lineTo(W / 2, H * 0.74);
  x.lineTo(W * 0.22, H * 0.5);
  x.closePath();
  x.strokeStyle = '#d8b878';
  x.lineWidth = 5;
  x.stroke();
  x.fillStyle = 'rgba(216,184,120,0.30)';
  x.fill();
  x.fillStyle = '#e8cd90';
  x.font = 'bold 52px serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText('✦', W / 2, H * 0.51);
  // 下摆流苏
  x.fillStyle = '#b99652';
  for (let i = 0; i < 10; i++) x.fillRect(10 + i * 18, H - 12, 7, 12);
  return tex(c);
}

// 玫瑰窗：彩色玻璃 + 铅条
function roseTexture() {
  const S = 512;
  const c = canvas(S, S);
  const x = c.getContext('2d');
  const cx = S / 2;
  const cy = S / 2;
  x.clearRect(0, 0, S, S);
  x.save();
  x.beginPath();
  x.arc(cx, cy, S / 2 - 8, 0, PI2);
  x.clip();
  x.fillStyle = '#101b30';
  x.fillRect(0, 0, S, S);
  const palette = ['#3d6ea8', '#8c3b52', '#b8863a', '#3f7d6d', '#5a4b9c', '#a75e34'];
  for (let ring = 0; ring < 3; ring++) {
    const r0 = [58, 124, 186][ring];
    const r1 = [118, 180, 248][ring];
    const n = [8, 12, 16][ring];
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * PI2 + ring * 0.1;
      const a1 = ((i + 1) / n) * PI2 + ring * 0.1;
      x.beginPath();
      x.moveTo(cx + Math.cos(a0) * r0, cy + Math.sin(a0) * r0);
      x.arc(cx, cy, r1, a0, a1);
      x.lineTo(cx + Math.cos(a1) * r0, cy + Math.sin(a1) * r0);
      x.arc(cx, cy, r0, a1, a0, true);
      x.closePath();
      const col = palette[(i + ring * 2) % palette.length];
      x.fillStyle = col;
      x.fill();
      x.strokeStyle = 'rgba(12,10,12,0.85)';
      x.lineWidth = 7;
      x.stroke();
    }
  }
  x.beginPath();
  x.arc(cx, cy, 52, 0, PI2);
  x.fillStyle = '#d8a94f';
  x.fill();
  x.strokeStyle = '#33240f';
  x.lineWidth = 8;
  x.stroke();
  x.fillStyle = '#4b2a20';
  x.font = 'bold 58px serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText('✦', cx, cy + 2);
  x.restore();
  return tex(c);
}

// 尖拱彩窗
function windowTexture() {
  const W = 256;
  const H = 512;
  const c = canvas(W, H);
  const x = c.getContext('2d');
  x.clearRect(0, 0, W, H);
  x.save();
  x.beginPath();
  x.moveTo(14, H - 10);
  x.lineTo(14, 170);
  x.quadraticCurveTo(W / 2, -20, W - 14, 170);
  x.lineTo(W - 14, H - 10);
  x.closePath();
  x.clip();
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#7fa8d8');
  g.addColorStop(0.5, '#3f6b9e');
  g.addColorStop(1, '#243b62');
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  const palette = ['#b95054', '#d8a94f', '#4c8f79', '#7d6bb0', '#c9784a', '#5c8fc0'];
  for (let r = 0; r < 6; r++) {
    for (let col = 0; col < 3; col++) {
      const px = 12 + col * 78;
      const py = 60 + r * 74;
      x.fillStyle = palette[(r * 3 + col) % palette.length];
      x.fillRect(px + 3, py + 3, 72, 68);
      x.strokeStyle = 'rgba(14,12,16,0.82)';
      x.lineWidth = 5;
      x.strokeRect(px + 3, py + 3, 72, 68);
      x.strokeStyle = 'rgba(255,255,255,0.12)';
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(px + 8, py + 10);
      x.lineTo(px + 66, py + 60);
      x.stroke();
    }
  }
  x.restore();
  return tex(c);
}

// 壁炉火焰：径向暖光贴图
function flameTexture() {
  const S = 128;
  const c = canvas(S, S);
  const x = c.getContext('2d');
  const g = x.createRadialGradient(S / 2, S * 0.68, 3, S / 2, S * 0.55, S * 0.5);
  g.addColorStop(0, 'rgba(255,250,226,1)');
  g.addColorStop(0.22, 'rgba(255,205,105,0.96)');
  g.addColorStop(0.58, 'rgba(232,110,36,0.58)');
  g.addColorStop(1, 'rgba(120,40,10,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, S, S);
  return tex(c);
}

// 柔和光斑：光柱 / 火星 / 地面光晕共用
function glowTexture() {
  const S = 128;
  const c = canvas(S, S);
  const x = c.getContext('2d');
  const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, S, S);
  return tex(c);
}

// 单只酒瓶的独立贴图：玻璃高光 + 专属酒标 + 封蜡 + 编号。
// 每瓶调用一次，所以 27 瓶酒的颜色、符号、年份都不一样。
function bottleTexture(i, cssColor) {
  const W = 128;
  const H = 256;
  const c = canvas(W, H);
  const x = c.getContext('2d');
  const symbols = ['✦', '◆', '♜', '✧', '✚', '♛', '◈', '⚜', '✶', '❖', '⌘', '⚔'];
  const years = ['TWO', 'XII', 'XX', 'VII', 'IX', 'XXX', 'IV', 'XV', 'I', 'XXI', 'VI', 'XI'];
  const col = new THREE.Color(cssColor);
  const dark = `#${col.clone().multiplyScalar(0.45).getHexString()}`;
  const light = `#${col.clone().lerp(new THREE.Color(0xffffff), 0.42).getHexString()}`;
  // 玻璃瓶身：左右暗、中间透亮的竖向渐变
  const glass = x.createLinearGradient(0, 0, W, 0);
  glass.addColorStop(0, dark);
  glass.addColorStop(0.18, light);
  glass.addColorStop(0.48, cssColor);
  glass.addColorStop(0.78, light);
  glass.addColorStop(1, dark);
  x.fillStyle = glass;
  x.fillRect(0, 30, W, 210);
  // 肩部与瓶颈的暗影
  x.fillStyle = 'rgba(0,0,0,0.22)';
  x.fillRect(0, 30, W, 12);
  x.fillRect(0, 236, W, 12);
  // 玻璃竖向高光
  x.fillStyle = 'rgba(255,255,255,0.28)';
  x.fillRect(22, 42, 7, 192);
  x.fillStyle = 'rgba(255,255,255,0.14)';
  x.fillRect(96, 42, 4, 192);
  // 瓶颈封蜡
  x.fillStyle = ['#7d2d2a', '#2f4b70', '#5d4a24', '#3b563f'][i % 4];
  x.fillRect(0, 30, W, 26);
  x.fillStyle = 'rgba(255,255,255,0.16)';
  x.fillRect(0, 30, W, 3);
  // 酒标
  x.fillStyle = '#e9d9b4';
  x.fillRect(16, 108, W - 32, 72);
  x.strokeStyle = '#6d4b2b';
  x.lineWidth = 3;
  x.strokeRect(16, 108, W - 32, 72);
  x.strokeStyle = 'rgba(109,75,43,0.55)';
  x.lineWidth = 1;
  x.strokeRect(22, 114, W - 44, 60);
  x.fillStyle = '#4a2e1b';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = 'bold 34px serif';
  x.fillText(symbols[i % symbols.length], W / 2, 136);
  x.font = 'bold 15px serif';
  x.fillText(`${years[i % years.length]} · ${String(i + 1).padStart(2, '0')}`, W / 2, 164);
  return tex(c);
}

// 地面符文环：外圈的仪式纹样，淡金发光，不干扰牌桌
function runeTexture() {
  const S = 1024;
  const c = canvas(S, S);
  const x = c.getContext('2d');
  const cx = S / 2;
  const cy = S / 2;
  x.clearRect(0, 0, S, S);
  x.strokeStyle = 'rgba(238,200,120,0.85)';
  for (const r of [S * 0.34, S * 0.35, S * 0.46, S * 0.47]) {
    x.lineWidth = r > S * 0.4 ? 3 : 2;
    x.beginPath();
    x.arc(cx, cy, r, 0, PI2);
    x.stroke();
  }
  // 24 组符文：竖线 + 斜折 + 点，风格统一但每组不同
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * PI2;
    const r = S * 0.405;
    x.save();
    x.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    x.rotate(a + Math.PI / 2);
    x.lineWidth = 4;
    x.beginPath();
    x.moveTo(0, -20);
    x.lineTo(0, 20);
    if (i % 3 === 0) {
      x.moveTo(-11, -8);
      x.lineTo(11, 8);
    } else if (i % 3 === 1) {
      x.moveTo(-10, 8);
      x.lineTo(10, -8);
      x.moveTo(-10, -8);
      x.lineTo(10, 8);
    } else {
      x.moveTo(-10, -12);
      x.lineTo(0, 0);
      x.lineTo(-10, 12);
    }
    x.stroke();
    x.fillStyle = 'rgba(238,200,120,0.9)';
    x.beginPath();
    x.arc(0, -28, 3, 0, PI2);
    x.fill();
    x.restore();
  }
  return tex(c);
}

/* ============================== 场景搭建 ============================== */

export function createTavern(scene) {
  const group = new THREE.Group();
  group.name = 'tavern';
  scene.add(group);

  const floorMap = floorTexture();
  const stoneMap = stoneTexture();
  const woodMat = new THREE.MeshStandardMaterial({ map: floorMap, roughness: 0.88, metalness: 0.02 });
  const stoneMat = new THREE.MeshStandardMaterial({ map: stoneMap, roughness: 0.96, metalness: 0 });
  const stoneDarkMat = new THREE.MeshStandardMaterial({ color: 0x34312b, roughness: 0.96, metalness: 0 });
  const beamMat = new THREE.MeshStandardMaterial({ color: 0x4a301c, roughness: 0.8, metalness: 0.03 });
  const beamLightMat = new THREE.MeshStandardMaterial({ color: 0x6b4728, roughness: 0.76, metalness: 0.04 });
  const barrelMat = new THREE.MeshStandardMaterial({ color: 0x6a4326, roughness: 0.78, metalness: 0.04 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x3b3a36, roughness: 0.5, metalness: 0.72 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xc6a25a, roughness: 0.32, metalness: 0.82 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x27282a, roughness: 0.42, metalness: 0.78 });
  const candleWax = new THREE.MeshStandardMaterial({ color: 0xf0e0bb, roughness: 0.75 });
  const sootMat = new THREE.MeshStandardMaterial({ color: 0x16100d, roughness: 1 });
  const glowMap = glowTexture();
  const flameMat = new THREE.MeshBasicMaterial({
    map: flameTexture(),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const add = (mesh, cast = false, receive = false) => {
    if (cast) mesh.castShadow = true;
    if (receive) mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  /* ---------- 地面与地毯 ---------- */
  const floor = add(new THREE.Mesh(new THREE.CircleGeometry(26, 80), woodMat), false, true);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.16;

  // 黄铜镶嵌线：把地板从"一整片"切成有设计感的仪式空间
  for (const r of [10.6, 18.4]) {
    const inlay = add(new THREE.Mesh(new THREE.RingGeometry(r, r + 0.075, 96), goldMat));
    inlay.rotation.x = -Math.PI / 2;
    inlay.position.y = -2.145;
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * PI2;
    const tick = add(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.02, 1.4), goldMat));
    tick.position.set(Math.sin(a) * 14.5, -2.14, Math.cos(a) * 14.5);
    tick.rotation.y = a;
  }

  const rugMat = new THREE.MeshStandardMaterial({ map: rugTexture(), roughness: 1, metalness: 0, side: THREE.DoubleSide });
  const rug = add(new THREE.Mesh(new THREE.RingGeometry(7.55, 9.6, 96), rugMat), false, true);
  rug.rotation.x = -Math.PI / 2;
  rug.position.y = -2.12;
  const rugEdge = add(
    new THREE.Mesh(
      new THREE.RingGeometry(9.5, 9.64, 96),
      new THREE.MeshStandardMaterial({ color: 0xb08c4c, roughness: 0.8, metalness: 0.18, side: THREE.DoubleSide })
    )
  );
  rugEdge.rotation.x = -Math.PI / 2;
  rugEdge.position.y = -2.105;
  // 地毯流苏
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * PI2;
    const t = add(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 0.42), beamLightMat));
    t.position.set(Math.sin(a) * 9.86, -2.13, Math.cos(a) * 9.86);
    t.rotation.y = a;
  }

  /* ---------- 墙体、拱廊、柱式 ---------- */
  const back = add(new THREE.Mesh(new THREE.BoxGeometry(36, 13, 0.9), stoneMat), false, true);
  back.position.set(0, 3.3, -13.2);

  // 墙裙 + 腰线
  const wainscot = add(new THREE.Mesh(new THREE.BoxGeometry(36, 2.6, 0.34), beamMat), false, true);
  wainscot.position.set(0, -0.95, -12.68);
  const chairRail = add(new THREE.Mesh(new THREE.BoxGeometry(36, 0.24, 0.62), beamLightMat), false, true);
  chairRail.position.set(0, 0.4, -12.6);
  for (const y of [3.1, 7.25]) {
    const beam = add(new THREE.Mesh(new THREE.BoxGeometry(36, 0.5, 0.62), beamMat), true, true);
    beam.position.set(0, y, -12.6);
  }

  // 哥特尖拱：三跨，石柱 + 半圆拱 + 拱心石
  function arch(cx, width, height, z) {
    const r = width / 2;
    const colGeo = new THREE.CylinderGeometry(0.32, 0.38, height, 12);
    for (const sx of [-1, 1]) {
      const col = add(new THREE.Mesh(colGeo, stoneMat), true, true);
      col.position.set(cx + sx * r, -2.16 + height / 2, z);
      const cap = add(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.33, 0.85), stoneDarkMat), true, true);
      cap.position.set(cx + sx * r, -2.16 + height, z);
    }
    const arc = add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.3, 8, 32, Math.PI), stoneMat), true, true);
    arc.position.set(cx, -2.16 + height, z);
    const key = add(new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.72, 0.48), goldMat));
    key.position.set(cx, -2.16 + height + r - 0.1, z);
  }
  arch(-9.6, 6.4, 6.0, -12.25);
  arch(0, 6.4, 6.0, -12.25);
  arch(9.6, 6.4, 6.0, -12.25);

  // 独立石柱：撑起天花梁，给两侧增加纵深
  for (const sx of [-1, 1]) {
    for (const z of [-10.2, -5.4]) {
      const x = sx * 14.5;
      const col = add(new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.54, 11.2, 14), stoneMat), true, true);
      col.position.set(x, 3.4, z);
      const base = add(new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.86, 0.6, 14), stoneDarkMat), true, true);
      base.position.set(x, -1.86, z);
      const cap = add(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, 1.5), stoneDarkMat), true, true);
      cap.position.set(x, 8.95, z);
    }
  }

  // 天花横梁：从后墙向玩家方向延伸，形成"室内"而不是"露天桌面"
  for (const x of [-12, -6, 0, 6, 12]) {
    const beam = add(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 17), beamMat), true, true);
    beam.position.set(x, 8.5, -5.8);
  }
  for (const z of [-12.2, -7.2, -2.2]) {
    const beam = add(new THREE.Mesh(new THREE.BoxGeometry(31, 0.5, 0.62), beamMat), true, true);
    beam.position.set(0, 8.8, z);
  }

  // 侧墙矮裙（俯视下立墙会露成突兀竖纹）
  for (const sx of [-1, 1]) {
    const skirt = add(new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.2, 22), beamMat), false, true);
    skirt.position.set(sx * 15.4, -1.1, -4.2);
  }

  /* ---------- 彩窗与光柱 ---------- */
  const glassMat = new THREE.MeshStandardMaterial({
    map: windowTexture(),
    emissiveMap: windowTexture(),
    emissive: 0x6d87c8,
    emissiveIntensity: 0.95,
    transparent: true,
    opacity: 0.95,
    roughness: 0.25,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const roseMat = new THREE.MeshStandardMaterial({
    map: roseTexture(),
    emissiveMap: roseTexture(),
    emissive: 0x7a86c8,
    emissiveIntensity: 1.15,
    transparent: true,
    opacity: 0.96,
    roughness: 0.28,
    side: THREE.DoubleSide,
  });
  for (const wx of [-9.6, 9.6]) {
    const win = add(new THREE.Mesh(new THREE.PlaneGeometry(2.7, 5.3), glassMat));
    win.position.set(wx, 2.5, -12.72);
    const frame = add(new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.16, 8, 24, Math.PI), stoneDarkMat), true);
    frame.position.set(wx, 4.9, -12.62);
    for (const sx of [-1, 1]) {
      const mullion = add(new THREE.Mesh(new THREE.BoxGeometry(0.13, 4.2, 0.16), stoneDarkMat));
      mullion.position.set(wx + sx * 0.85, 1.2, -12.6);
    }
    const wl = new THREE.PointLight(0x7ea6ff, 10, 12, 2);
    wl.userData.keep = true; // 后墙主彩窗保留冷色补光
    wl.position.set(wx, 2.5, -11.6);
    group.add(wl);
  }
  const rose = add(new THREE.Mesh(new THREE.CircleGeometry(2.0, 48), roseMat));
  rose.position.set(0, 5.55, -12.66);
  const roseRing = add(new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.22, 10, 48), stoneDarkMat), true);
  roseRing.position.set(0, 5.55, -12.55);

  const shaftMat = new THREE.MeshBasicMaterial({
    map: glowMap,
    color: 0x9dbcf0,
    transparent: true,
    opacity: 0.13,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const shafts = [];
  for (const wx of [-9.6, 9.6]) {
    for (let k = 0; k < 2; k++) {
      const beam = add(new THREE.Mesh(new THREE.PlaneGeometry(2.2 + k * 0.9, 10), shaftMat));
      beam.position.set(wx + (k ? 1.5 : -0.8), 1.6 - k * 0.5, -9.8 + k * 1.6);
      beam.rotation.y = (k ? -1 : 1) * 0.24;
      beam.rotation.z = (k ? -1 : 1) * 0.16;
      beam.renderOrder = 2;
      shafts.push(beam);
    }
  }

  /* ---------- 左右侧墙：完整石墙 + 彩窗 + 壁灯（四面环境的两侧） ---------- */
  for (const sx of [-1, 1]) {
    const wall = add(new THREE.Mesh(new THREE.BoxGeometry(1.0, 12.5, 23.4), stoneMat), false, true);
    wall.position.set(sx * 16.0, 3.5, -1.4);
    const panel = add(new THREE.Mesh(new THREE.BoxGeometry(0.36, 2.7, 23.4), beamMat), false, true);
    panel.position.set(sx * 15.35, -0.85, -1.4);
    const rail = add(new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.26, 23.4), beamLightMat), false, true);
    rail.position.set(sx * 15.15, 0.52, -1.4);
    for (const wy of [3.2, 7.4]) {
      const trim = add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 23.4), beamMat), true, true);
      trim.position.set(sx * 15.15, wy, -1.4);
    }
    // 侧墙上的三扇尖拱彩窗，沿纵深排开
    for (const wz of [-8.6, -1.6, 5.4]) {
      const win = add(new THREE.Mesh(new THREE.PlaneGeometry(3.0, 5.1), glassMat));
      win.position.set(sx * 15.42, 2.9, wz);
      win.rotation.y = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
      // 彩窗贴图自带尖拱轮廓；侧视角下额外石框会露成深色圆环，这里只留竖向窗棂
      for (const dz of [-0.95, 0.95]) {
        const mullion = add(new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.6, 0.16), stoneDarkMat));
        mullion.position.set(sx * 15.28, 1.7, wz + dz);
      }
      const wl = new THREE.PointLight(0x7ea6ff, 7, 9, 2);
      wl.position.set(sx * 14.1, 2.9, wz);
      group.add(wl);
    }
    // 彩窗之间的铁壁灯
    for (const tz of [-11.4, -5.1, 1.9, 8.6]) {
      const s = new THREE.Group();
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 12), goldMat);
      plate.rotation.x = Math.PI / 2;
      s.add(plate);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.5), ironMat);
      arm.position.z = 0.24;
      s.add(arm);
      const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.5, 10), candleWax);
      candle.position.set(0, 0.28, 0.5);
      s.add(candle);
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.55), flameMat);
      fl.position.set(0, 0.72, 0.5);
      s.add(fl);
      const light = new THREE.PointLight(0xffc27a, 9, 9, 2);
      light.position.set(0, 0.65, 0.85);
      s.add(light);
      s.position.set(sx * 15.0, 3.6, tz);
      s.rotation.y = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
      group.add(s);
    }
  }

  /* ---------- 壁炉 ---------- */
  const hearthX = -5.9;
  const fireplace = new THREE.Group();
  fireplace.position.set(hearthX, -2.4, -11.5);
  fireplace.scale.set(1.18, 1.15, 1.05);
  group.add(fireplace);
  const fpFrame = new THREE.Mesh(new THREE.BoxGeometry(5.8, 6.0, 1.1), stoneMat);
  fpFrame.castShadow = true;
  fpFrame.receiveShadow = true;
  fpFrame.position.set(0, 2.9, 0);
  fireplace.add(fpFrame);
  const fpArch = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.34, 10, 28, Math.PI), stoneDarkMat);
  fpArch.position.set(0, 3.9, 0.6);
  fpArch.castShadow = true;
  fireplace.add(fpArch);
  const fpMouth = new THREE.Mesh(new THREE.BoxGeometry(3.8, 4.0, 0.34), sootMat);
  fpMouth.position.set(0, 2.0, 0.62);
  fireplace.add(fpMouth);
  const mantel = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.55, 1.45), beamLightMat);
  mantel.position.set(0, 6.0, 0.15);
  mantel.castShadow = true;
  fireplace.add(mantel);
  const mantelLip = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.16, 1.2), goldMat);
  mantelLip.position.set(0, 6.28, 0.18);
  fireplace.add(mantelLip);
  // 炉膛：炭床 + 交叉木柴 + 火舌
  const emberBed = new THREE.Mesh(
    new THREE.SphereGeometry(1.45, 18, 10, 0, PI2, 0, Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xd65a1e, transparent: true, opacity: 0.42 })
  );
  emberBed.scale.set(1, 0.28, 0.6);
  emberBed.position.set(0, 0.42, 0.72);
  fireplace.add(emberBed);
  for (let i = 0; i < 3; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, 2.9, 8), beamMat);
    log.rotation.z = PI2 / 3 * i + 0.2;
    log.rotation.x = Math.PI / 2;
    log.position.set(0, 0.5 + i * 0.1, 0.78);
    fireplace.add(log);
  }
  const flames = [];
  for (let i = 0; i < 7; i++) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.8 + (i % 2) * 0.34, 1.8 + (i % 3) * 0.4), flameMat);
    f.position.set(-1.45 + i * 0.48, 1.25 + (i % 2) * 0.2, 0.9 + i * 0.008);
    fireplace.add(f);
    flames.push(f);
  }
  const fireLight = new THREE.PointLight(0xff8a3c, 34, 22, 2);
  fireLight.userData.keep = true;
  fireLight.position.set(0, 2.0, 1.7);
  fireplace.add(fireLight);
  // 壁炉台上的烛台与水壶
  for (const mx of [-2.3, 2.3]) {
    const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.16, 12), goldMat);
    holder.position.set(mx, 6.38, 0.25);
    fireplace.add(holder);
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.62, 10), candleWax);
    candle.position.set(mx, 6.76, 0.25);
    fireplace.add(candle);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.55), flameMat);
    fl.position.set(mx, 7.18, 0.25);
    fireplace.add(fl);
  }

  /* ---------- 旗帜、盾牌与兵器 ---------- */
  const bannerMat = new THREE.MeshStandardMaterial({ map: bannerTexture(), roughness: 0.95, side: THREE.DoubleSide });
  for (const bx of [-4.8, 4.8]) {
    const b = add(new THREE.Mesh(new THREE.PlaneGeometry(2.1, 4.2), bannerMat));
    b.position.set(bx, 2.5, -12.58);
    b.rotation.y = Math.PI;
    const rod = add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.5, 10), goldMat));
    rod.rotation.z = Math.PI / 2;
    rod.position.set(bx, 4.7, -12.4);
  }
  function shield(x, y, color) {
    const s = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.68, 0.14, 6),
      new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.28 })
    );
    body.rotation.x = Math.PI / 2;
    body.rotation.y = Math.PI / 6;
    s.add(body);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.07, 8, 6), goldMat);
    rim.rotation.y = Math.PI / 6;
    rim.position.z = 0.09;
    s.add(rim);
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), goldMat);
    boss.position.z = 0.18;
    s.add(boss);
    s.position.set(x, y, -12.5);
    group.add(s);
  }
  shield(-13.2, 3.4, 0x5c3030);
  shield(13.2, 3.4, 0x2f4a63);
  function sword(x, y, rot) {
    const s = new THREE.Group();
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.13, 2.5, 0.05), new THREE.MeshStandardMaterial({ color: 0xa9b0b6, roughness: 0.28, metalness: 0.9 }));
    blade.position.y = 0.75;
    s.add(blade);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.12, 0.13), goldMat);
    guard.position.y = -0.52;
    s.add(guard);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.62, 8), beamMat);
    grip.position.y = -0.87;
    s.add(grip);
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), goldMat);
    pommel.position.y = -1.2;
    s.add(pommel);
    s.position.set(x, y, -12.42);
    s.rotation.z = rot;
    group.add(s);
  }
  sword(-13.2, 3.4, -0.62);
  sword(-13.2, 3.4, 0.62);
  sword(13.2, 3.4, -0.62);
  sword(13.2, 3.4, 0.62);

  /* ---------- 右侧吧台与酒架：每瓶酒单独建模、单独绘制酒标 ---------- */
  const bar = new THREE.Group();
  bar.position.set(12.0, -2.16, -7.6);
  group.add(bar);
  const counter = new THREE.Mesh(new THREE.BoxGeometry(8.0, 1.55, 2.3), beamLightMat);
  counter.position.set(0, 0.78, 1.05);
  counter.castShadow = true;
  counter.receiveShadow = true;
  bar.add(counter);
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(8.35, 0.22, 2.6), new THREE.MeshStandardMaterial({ color: 0x2c241e, roughness: 0.38, metalness: 0.15 }));
  counterTop.position.set(0, 1.68, 1.05);
  bar.add(counterTop);
  const counterEdge = new THREE.Mesh(new THREE.BoxGeometry(8.42, 0.1, 2.66), goldMat);
  counterEdge.position.set(0, 1.82, 1.05);
  bar.add(counterEdge);
  const backboard = new THREE.Mesh(new THREE.BoxGeometry(8.2, 6.2, 0.32), beamMat);
  backboard.position.set(0, 4.05, -0.85);
  backboard.castShadow = true;
  bar.add(backboard);
  // 背板雕花立柱
  for (const px of [-4.15, 0, 4.15]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 6.5, 0.5), beamLightMat);
    post.position.set(px, 4.05, -0.55);
    bar.add(post);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.3, 0.65), goldMat);
    cap.position.set(px, 7.15, -0.55);
    bar.add(cap);
  }
  const bottleColors = ['#3f6b4d', '#7a3e32', '#4a5d86', '#8a6b2f', '#583b63', '#2f6b72', '#8c4b2f'];
  let bottleNo = 0;
  for (let shelf = 0; shelf < 3; shelf++) {
    const sy = 2.55 + shelf * 1.72;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.18, 0.86), beamLightMat);
    plank.position.set(0, sy, -0.32);
    bar.add(plank);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(8.05, 0.08, 0.9), goldMat);
    lip.position.set(0, sy + 0.13, -0.32);
    bar.add(lip);
    for (let i = 0; i < 8; i++) {
      const n = bottleNo++;
      const bx = -3.55 + i * 1.0 + (shelf % 2) * 0.18;
      const color = bottleColors[n % bottleColors.length];
      const h = 0.95 + rnd(n, 12) * 0.34;
      const shape = n % 3;
      const b = new THREE.Group();
      const glassMat = new THREE.MeshStandardMaterial({
        map: bottleTexture(n, color),
        color: 0xffffff,
        roughness: 0.26,
        metalness: 0.16,
        emissive: new THREE.Color(color).multiplyScalar(0.08),
      });
      let body;
      if (shape === 0) {
        body = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.25, h, 16), glassMat);
        body.position.y = h / 2;
      } else if (shape === 1) {
        body = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), glassMat);
        body.scale.set(1, h / 0.68, 1);
        body.position.y = h / 2;
      } else {
        body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.29, h * 0.82, 16), glassMat);
        body.position.y = h * 0.41;
      }
      body.castShadow = true;
      b.add(body);
      const neckY = shape === 2 ? h * 0.82 : h;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.34, 10), glassMat);
      neck.position.y = neckY + 0.15;
      b.add(neck);
      const foil = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.12, 10), goldMat);
      foil.position.y = neckY + 0.27;
      b.add(foil);
      const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.14, 8), beamLightMat);
      cork.position.y = neckY + 0.39;
      b.add(cork);
      b.position.set(bx, sy + 0.22, -0.25);
      b.rotation.y = Math.PI + (rnd(n, 13) - 0.5) * 0.22;
      bar.add(b);
    }
  }
  // 吧台上的大号酒杯、酒壶与账本
  for (const gx of [-2.8, -1.1, 1.9, 3.1]) {
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.2, 0.48, 14), metalMat);
    mug.position.set(gx, 2.03, 1.05);
    bar.add(mug);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.035, 6, 14, Math.PI), metalMat);
    handle.position.set(gx + 0.26, 2.03, 1.05);
    handle.rotation.y = Math.PI / 2;
    bar.add(handle);
  }
  const jug = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 10), new THREE.MeshStandardMaterial({ color: 0x5a4630, roughness: 0.62, metalness: 0.18 }));
  jug.scale.set(1, 1.2, 1);
  jug.position.set(0.4, 2.15, 0.95);
  bar.add(jug);
  const ledger = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.78), new THREE.MeshStandardMaterial({ color: 0x7d3b32, roughness: 0.9 }));
  ledger.position.set(-1.9, 1.92, 0.9);
  ledger.rotation.y = -0.22;
  bar.add(ledger);

  /* ---------- 左侧书架、卷轴与木箱 ---------- */
  const shelf = new THREE.Group();
  shelf.position.set(-12.8, -2.16, -8.0);
  group.add(shelf);
  const caseBody = new THREE.Mesh(new THREE.BoxGeometry(5.8, 6.3, 1.2), beamMat);
  caseBody.position.set(0, 3.15, 0);
  caseBody.castShadow = true;
  caseBody.receiveShadow = true;
  shelf.add(caseBody);
  const caseCrown = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.34, 1.4), beamLightMat);
  caseCrown.position.set(0, 6.42, 0);
  caseCrown.castShadow = true;
  shelf.add(caseCrown);
  for (const sx of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.3, 6.2, 1.4), beamLightMat);
    pillar.position.set(sx * 2.9, 3.1, 0.1);
    shelf.add(pillar);
  }
  for (let row = 0; row < 5; row++) {
    const sy = 0.5 + row * 1.2;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.2, 1.36), beamLightMat);
    plank.position.set(0, sy, 0.08);
    shelf.add(plank);
    for (let i = 0; i < 14; i++) {
      const bw = 0.23 + rnd(i * 3 + row * 17, 14) * 0.14;
      const bh = 0.72 + rnd(i * 5 + row * 7, 15) * 0.26;
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh, 0.78),
        new THREE.MeshStandardMaterial({ color: [0x6d3530, 0x374f63, 0x5a5133, 0x3f5d4a, 0x4b3551][(i + row) % 5], roughness: 0.86 })
      );
      book.position.set(-2.55 + i * 0.39, sy + bh / 2 + 0.11, 0.22);
      shelf.add(book);
    }
  }
  const scrollMat = new THREE.MeshStandardMaterial({ color: 0xd8c39a, roughness: 0.9 });
  for (let i = 0; i < 4; i++) {
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.95, 10), scrollMat);
    roll.rotation.z = Math.PI / 2;
    roll.position.set(-1.8 + i * 0.26, 5.95, 0.5 + i * 0.08);
    shelf.add(roll);
  }

  /* ---------- 酒桶、木箱、金币 ---------- */
  const barrelGeo = new THREE.CylinderGeometry(0.66, 0.66, 1.55, 20, 1);
  const hoopGeo = new THREE.TorusGeometry(0.675, 0.05, 6, 22);
  function barrel(x, z, rot = 0, scale = 1) {
    const b = new THREE.Group();
    const body = new THREE.Mesh(barrelGeo, barrelMat);
    body.castShadow = true;
    body.receiveShadow = true;
    b.add(body);
    for (const hy of [-0.53, 0.53]) {
      const h = new THREE.Mesh(hoopGeo, metalMat);
      h.rotation.x = Math.PI / 2;
      h.position.y = hy;
      b.add(h);
    }
    // 桶盖木纹环
    const lid = new THREE.Mesh(new THREE.CircleGeometry(0.62, 18), beamLightMat);
    lid.rotation.x = -Math.PI / 2;
    lid.position.y = 0.78;
    b.add(lid);
    b.position.set(x, -2.16 + 0.78 * scale, z);
    b.scale.setScalar(scale);
    b.rotation.z = rot;
    group.add(b);
  }
  barrel(-14.4, -10.4);
  barrel(-13.1, -11.0, 0, 0.88);
  barrel(14.8, -10.6);
  barrel(15.8, -9.8, Math.PI / 2, 0.9);
  barrel(-16.2, -6.4, 0, 0.92);

  const crateMat = new THREE.MeshStandardMaterial({ color: 0x5c4028, roughness: 0.9 });
  function crate(x, z, s = 1, ry = 0) {
    const c = add(new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.35, 1.55), crateMat), true, true);
    c.position.set(x, -2.16 + 0.68 * s, z);
    c.scale.setScalar(s);
    c.rotation.y = ry;
    const lid = add(new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.1, 1.62), beamMat));
    lid.position.set(x, -2.16 + 1.36 * s, z);
    lid.scale.setScalar(s);
    lid.rotation.y = ry;
    // 对角加固条
    for (const sx of [-1, 1]) {
      const strap = add(new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.4, 1.6), beamLightMat));
      strap.position.set(x + sx * 0.5, -2.16 + 0.68 * s, z);
      strap.scale.setScalar(s);
      strap.rotation.y = ry;
    }
  }
  crate(11.0, -4.7, 1.05, 0.3);
  crate(-15.2, -4.6, 0.92, -0.2);
  crate(16.0, -3.6, 0.86, 0.5);

  // 散落的金币：给桌外地面一点"富丽"的细节点
  for (let i = 0; i < 26; i++) {
    const a = rnd(i, 21) * PI2;
    const r = 10.2 + rnd(i, 22) * 6.5;
    const coin = add(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.035, 12), goldMat));
    coin.position.set(Math.sin(a) * r, -2.12 + rnd(i, 23) * 0.04, Math.cos(a) * r);
    coin.rotation.z = rnd(i, 24) * PI2;
    coin.rotation.x = rnd(i, 25) * 0.25;
  }

  /* ---------- 桌边陈设：火盆 / 宝箱 / 盔甲 / 烛架 ---------- */
  const runeRing = add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(32, 32),
      new THREE.MeshBasicMaterial({
        map: runeTexture(),
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      })
    )
  );
  runeRing.rotation.x = -Math.PI / 2;
  runeRing.position.y = -2.085;
  runeRing.renderOrder = 1;

  const brazierFlames = [];
  function brazier(x, z) {
    const b = new THREE.Group();
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.52, 0.35, 12), ironMat);
    foot.position.y = 0.18;
    b.add(foot);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.5, 10), ironMat);
    stem.position.y = 1.05;
    b.add(stem);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.44, 0.44, 16, 1, true), ironMat);
    bowl.position.y = 1.95;
    bowl.castShadow = true;
    b.add(bowl);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.07, 8, 20), goldMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 2.16;
    b.add(rim);
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 1.05), flameMat);
      f.position.set(-0.32 + i * 0.21, 2.45 + (i % 2) * 0.12, 0);
      b.add(f);
      brazierFlames.push(f);
    }
    const light = new THREE.PointLight(0xff9a4a, 14, 12, 2);
    light.userData.keep = true; // 桌边两座主火盆保留暖光
    light.position.y = 2.5;
    b.add(light);
    b.position.set(x, -2.16, z);
    b.scale.setScalar(1.35);
    group.add(b);
  }
  brazier(-10.6, 4.2);
  brazier(10.6, 4.2);

  function chest(x, z, ry) {
    const c = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 1.4), beamMat);
    body.position.y = 0.55;
    body.castShadow = true;
    body.receiveShadow = true;
    c.add(body);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 2.2, 12, 1, false, 0, Math.PI), beamLightMat);
    lid.rotation.z = Math.PI / 2;
    lid.position.set(0, 1.1, 0);
    lid.castShadow = true;
    c.add(lid);
    for (const bx of [-0.65, 0.65]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.16, 1.46), goldMat);
      band.position.set(bx, 0.6, 0);
      c.add(band);
    }
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.12), goldMat);
    lock.position.set(0, 0.86, 0.75);
    c.add(lock);
    // 溢出的金币
    for (let i = 0; i < 16; i++) {
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 12), goldMat);
      coin.position.set((rnd(i, 61) - 0.5) * 2.6, 0.03 + rnd(i, 62) * 0.18, (rnd(i, 63) - 0.5) * 1.9);
      coin.rotation.z = rnd(i, 64) * PI2;
      c.add(coin);
    }
    c.position.set(x, -2.16, z);
    c.rotation.y = ry;
    c.scale.setScalar(1.3);
    group.add(c);
  }
  chest(10.4, 6.4, -0.35);

  function armor(x, z, ry) {
    const a = new THREE.Group();
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 2.6, 8), ironMat);
    stand.position.y = 1.3;
    a.add(stand);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.62, 0.16, 14), ironMat);
    base.position.y = 0.08;
    a.add(base);
    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.52, 0.42, 1.25, 10),
      new THREE.MeshStandardMaterial({ color: 0x69737c, roughness: 0.34, metalness: 0.88 })
    );
    torso.position.y = 2.15;
    torso.castShadow = true;
    a.add(torso);
    for (const sx of [-1, 1]) {
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 8), metalMat);
      pauldron.position.set(sx * 0.58, 2.6, 0);
      pauldron.scale.set(1, 0.7, 1);
      a.add(pauldron);
    }
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), metalMat);
    helm.position.y = 3.08;
    helm.castShadow = true;
    a.add(helm);
    const plume = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.1), new THREE.MeshStandardMaterial({ color: 0x8e3b32, roughness: 0.9 }));
    plume.position.set(0, 3.5, 0);
    a.add(plume);
    // 倚靠的长戟
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 3.7, 8), beamMat);
    pole.position.set(0.72, 1.85, -0.18);
    pole.rotation.z = -0.16;
    a.add(pole);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.55, 8), metalMat);
    tip.position.set(0.98, 3.9, -0.18);
    tip.rotation.z = -0.16;
    a.add(tip);
    a.position.set(x, -2.16, z);
    a.rotation.y = ry;
    a.scale.setScalar(1.3);
    group.add(a);
  }
  armor(-10.8, 5.6, 0.4);

  function candelabra(x, z) {
    const s = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.46, 0.2, 12), goldMat);
    base.position.y = 0.1;
    s.add(base);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 2.2, 10), goldMat);
    stem.position.y = 1.25;
    s.add(stem);
    const arm = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.05, 6, 20, Math.PI), goldMat);
    arm.position.y = 2.35;
    s.add(arm);
    for (const cx of [-0.48, 0, 0.48]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.09, 0.12, 10), goldMat);
      cup.position.set(cx, cx === 0 ? 2.55 : 2.35, 0);
      s.add(cup);
      const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.42, 8), candleWax);
      candle.position.set(cx, (cx === 0 ? 2.55 : 2.35) + 0.26, 0);
      s.add(candle);
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.36), flameMat);
      fl.position.set(cx, (cx === 0 ? 2.55 : 2.35) + 0.63, 0);
      s.add(fl);
    }
    s.position.set(x, -2.16, z);
    s.scale.setScalar(1.25);
    group.add(s);
  }
  candelabra(-8.9, 1.2);
  candelabra(8.9, 1.2);

  /* ---------- 近端回廊：给俯视画面补上"前方"框架 ---------- */
  const gallery = new THREE.Group();
  group.add(gallery);
  const gz = 8.9;
  const platform = new THREE.Mesh(new THREE.BoxGeometry(29, 0.5, 2.4), beamMat);
  platform.position.set(0, -1.95, gz + 0.35);
  platform.receiveShadow = true;
  gallery.add(platform);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(29, 1.3, 0.9), stoneMat);
  plinth.position.set(0, -1.3, gz + 0.75);
  plinth.receiveShadow = true;
  gallery.add(plinth);
  for (let i = 0; i <= 12; i++) {
    const px = -13.2 + i * 2.2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 2.5, 10), beamLightMat);
    post.position.set(px, -0.7, gz);
    post.castShadow = true;
    gallery.add(post);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), goldMat);
    cap.position.set(px, 0.62, gz);
    gallery.add(cap);
  }
  for (const [ry, thick] of [[0.38, 0.28], [-1.25, 0.2]]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(27.2, thick, 0.4), beamLightMat);
    bar.position.set(0, ry, gz);
    gallery.add(bar);
  }
  // 中央门洞：半圆拱 + 拱心石，只作前景框景，高度低于视线不挡牌桌
  for (const px of [-4.8, 4.8]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.58, 2.8, 0.58), beamMat);
    jamb.position.set(px, -0.15, gz);
    jamb.castShadow = true;
    gallery.add(jamb);
  }
  const gateArch = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.22, 8, 32, Math.PI), beamLightMat);
  gateArch.position.set(0, 1.25, gz);
  gateArch.castShadow = true;
  gallery.add(gateArch);
  const gateKey = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.5), goldMat);
  gateKey.position.set(0, 6.05, gz);
  gallery.add(gateKey);
  // 门柱上的提灯
  for (const px of [-7.6, 7.6]) {
    const lantern = new THREE.Group();
    const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.6, 8, 1, true), goldMat);
    lantern.add(cage);
    for (const py of [-0.32, 0.32]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.045, 6, 12), goldMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = py;
      lantern.add(rim);
    }
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.52), flameMat);
    lantern.add(fl);
    const light = new THREE.PointLight(0xffc27a, 10, 9, 2);
    lantern.add(light);
    lantern.position.set(px, 1.15, gz);
    gallery.add(lantern);
  }
  barrel(-13.8, 7.2, 0, 1.2);
  barrel(13.8, 7.2, 0, 1.2);

  /* ---------- 墙烛与吊灯 ---------- */
  function sconce(x, y, z) {
    const s = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.1, 12), goldMat);
    plate.rotation.x = Math.PI / 2;
    s.add(plate);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.45), metalMat);
    arm.position.z = 0.22;
    s.add(arm);
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.55, 10), candleWax);
    candle.position.set(0, 0.3, 0.44);
    s.add(candle);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.58), flameMat);
    fl.position.set(0, 0.78, 0.44);
    s.add(fl);
    const light = new THREE.PointLight(0xffc27a, 12, 10, 2);
    light.position.set(0, 0.7, 0.8);
    s.add(light);
    s.position.set(x, y, z);
    group.add(s);
  }
  sconce(-15.0, 1.8, -12.2);
  sconce(15.0, 1.8, -12.2);
  sconce(-7.9, 5.1, -12.35);
  sconce(7.9, 5.1, -12.35);

  const chandelier = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.09, 8, 32), metalMat);
  ring.rotation.x = Math.PI / 2;
  chandelier.add(ring);
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.055, 8, 24), goldMat);
  innerRing.rotation.x = Math.PI / 2;
  innerRing.position.y = 0.32;
  chandelier.add(innerRing);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.5, 6), metalMat);
      chain.position.set(sx * 0.9, 0.75, sz * 0.9);
      chandelier.add(chain);
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI2;
    const cx = Math.cos(a) * 1.06;
    const cz = Math.sin(a) * 1.06;
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.46, 8), candleWax);
    c.position.set(cx, 0.24, cz);
    chandelier.add(c);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.44), flameMat);
    fl.position.set(cx, 0.66, cz);
    chandelier.add(fl);
  }
  const chLight = new THREE.PointLight(0xffd39a, 22, 18, 2);
  chLight.userData.keep = true;
  chLight.position.y = 0.3;
  chandelier.add(chLight);
  chandelier.position.set(0, 6.4, -9.6);
  group.add(chandelier);

  // 地面光晕：壁炉/吊灯在地板上投下的暖池，不用真实阴影也有氛围
  const poolMat = new THREE.MeshBasicMaterial({
    map: glowMap,
    color: 0xffa45e,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  for (const [px, pz, s] of [[-6.2, -8.2, 9], [0, -6.6, 11], [10.5, -7.4, 8]]) {
    const pool = add(new THREE.Mesh(new THREE.PlaneGeometry(s, s), poolMat));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(px, -2.1, pz);
    pool.renderOrder = 1;
  }

  /* ---------- 浮尘 / 火星 ---------- */
  const DUST_N = 220;
  const dustPos = new Float32Array(DUST_N * 3);
  const dustBase = new Float32Array(DUST_N * 3);
  for (let i = 0; i < DUST_N; i++) {
    const px = (rnd(i, 31) - 0.5) * 30;
    const py = -1.5 + rnd(i, 32) * 10;
    const pz = -13 + rnd(i, 33) * 10;
    dustPos[i * 3] = dustBase[i * 3] = px;
    dustPos[i * 3 + 1] = dustBase[i * 3 + 1] = py;
    dustPos[i * 3 + 2] = dustBase[i * 3 + 2] = pz;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    map: glowMap,
    color: 0xffd6a0,
    size: 0.13,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  group.add(dust);

  // 壁炉口上升的火星
  const EMBER_N = 46;
  const emberPos = new Float32Array(EMBER_N * 3);
  const emberBase = new Float32Array(EMBER_N * 3);
  for (let i = 0; i < EMBER_N; i++) {
    const px = hearthX + (rnd(i, 41) - 0.5) * 2.6;
    const py = -1.2 + rnd(i, 42) * 6;
    const pz = -10.2 + (rnd(i, 43) - 0.5) * 0.8;
    emberPos[i * 3] = emberBase[i * 3] = px;
    emberPos[i * 3 + 1] = emberBase[i * 3 + 1] = py;
    emberPos[i * 3 + 2] = emberBase[i * 3 + 2] = pz;
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const emberMat = new THREE.PointsMaterial({
    map: glowMap,
    color: 0xff8a3c,
    size: 0.19,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const embers = new THREE.Points(emberGeo, emberMat);
  group.add(embers);

  // 性能：只保留 6 盏真实点光源（后墙主彩窗×2 / 壁炉 / 吊灯 / 火盆×2）。
  // 其余装饰灯的视觉效果由自发光彩窗、火焰面与地面光晕承担，去掉逐像素光照循环。
  group.traverse((o) => {
    if (o.isPointLight && !o.userData.keep) o.visible = false;
  });
  // 小道具（酒瓶、书、金币、蜡烛、火焰面）不投影：阴影图只保留墙、柱、吧台等大件，
  // 视觉上几乎看不出差别，但每帧阴影 pass 的 draw call 大幅下降。
  group.traverse((o) => {
    if (!o.isMesh || !o.castShadow) return;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    if (o.geometry.boundingSphere.radius < 1.15) o.castShadow = false;
  });

  return {
    group,
    // 火焰呼吸 / 浮尘漂移：只在渲染帧调用，没有独立定时器
    update(t) {
      fireLight.intensity = 27 + Math.sin(t * 7.3) * 3.2 + Math.sin(t * 11.7) * 1.7;
      chLight.intensity = 21 + Math.sin(t * 4.1) * 1.8;
      emberBed.material.opacity = 0.38 + Math.sin(t * 5.4) * 0.07;
      for (let i = 0; i < flames.length; i++) {
        flames[i].scale.y = 0.88 + Math.sin(t * (5 + i * 0.4) + i) * 0.14;
      }
      for (let i = 0; i < brazierFlames.length; i++) {
        brazierFlames[i].scale.y = 0.9 + Math.sin(t * 6.2 + i * 1.7) * 0.16;
      }
      runeRing.rotation.z = t * 0.018;
      for (let i = 0; i < DUST_N; i++) {
        dustPos[i * 3] = dustBase[i * 3] + Math.sin(t * 0.35 + i) * 0.22;
        dustPos[i * 3 + 1] = dustBase[i * 3 + 1] + Math.sin(t * 0.5 + i * 0.7) * 0.3;
      }
      dustGeo.attributes.position.needsUpdate = true;
      for (let i = 0; i < EMBER_N; i++) {
        const rise = ((t * (0.35 + rnd(i, 44) * 0.4) + rnd(i, 45) * 6) % 6);
        emberPos[i * 3] = emberBase[i * 3] + Math.sin(t * 1.4 + i) * 0.24;
        emberPos[i * 3 + 1] = -1.2 + rise;
      }
      emberGeo.attributes.position.needsUpdate = true;
      shaftMat.opacity = 0.11 + Math.sin(t * 0.7) * 0.025;
    },
  };
}
