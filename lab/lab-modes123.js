// ============================================================
// 计算机图形学实验台 —— 六个实验的真实运行场景
// 每个实验都输出可直接截图、可抄进报告的真实数值
// ============================================================
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';

const cv3d = document.getElementById('cv3d');
const cvgl = document.getElementById('cvgl');
const hudTitle = document.getElementById('hud-title');
const hudBody = document.getElementById('hud-body');
const tabsEl = document.getElementById('tabs');

const W = () => window.innerWidth;
const H = () => window.innerHeight;

const S = { mode: 1, lastHud: 0, fps: 0, fpsAcc: 0, fpsN: 0 };
let renderer = null;
let scene = null;
let camera = null;
let controls = null;
const clock = new THREE.Clock();
let modeObj = null;
let rafId = 0;
let lastT = performance.now();

// ---------- 通用工具 ----------
const DEG = Math.PI / 180;

function hudRows(title, rows) {
  hudTitle.textContent = title;
  let html = '';
  for (const r of rows) {
    if (r.sec) { html += `<div class="sec">${r.sec}</div>`; continue; }
    if (r.html) { html += r.html; continue; }
    html += `<div class="row${r.hi ? ' hi' : ''}"><span class="k">${r.k}</span><span class="v">${r.v}</span></div>`;
  }
  hudBody.innerHTML = html;
}

function matTable(m, label) {
  const e = m.elements; // 列主序
  let h = `<div class="sec">${label}</div><table class="m">`;
  for (let r = 0; r < 4; r++) {
    h += '<tr>';
    for (let c = 0; c < 4; c++) {
      const v = e[c * 4 + r];
      h += `<td>${v.toFixed(3)}</td>`;
    }
    h += '</tr>';
  }
  return h + '</table>';
}

const f3 = (v) => `(${v.x.toFixed(3)}, ${v.y.toFixed(3)}, ${v.z.toFixed(3)})`;

function makeRenderer() {
  if (renderer) { renderer.dispose(); }
  renderer = new THREE.WebGLRenderer({ canvas: cv3d, antialias: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W(), H(), false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  return renderer;
}

function stdCamera(pos, target, fov = 45) {
  const cam = new THREE.PerspectiveCamera(fov, W() / H(), 0.1, 200);
  cam.position.copy(pos);
  cam.lookAt(target);
  return cam;
}

// ============================================================
// 实验一：TRS 变换顺序 + 三级层级场景图
// ============================================================
const P1 = { t: [0.9, 0.35, 0.0], r: [0, 55, 0], s: [1.0, 1.0, 1.0], order: 'TRS', arm: 35, fore: 28 };
const M1 = {};

function buildMode1() {
  makeRenderer();
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1018);
  scene.fog = new THREE.Fog(0x0b1018, 11, 22);

  camera = stdCamera(new THREE.Vector3(0, 4.6, 7.4), new THREE.Vector3(0, 0.7, 0), 46);
  controls = new OrbitControls(camera, cv3d);
  controls.target.set(0, 0.7, 0);
  controls.enableDamping = true;
  controls.update();

  scene.add(new THREE.HemisphereLight(0x9fc4ff, 0x101820, 0.9));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(4, 8, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -6; key.shadow.camera.right = 6;
  key.shadow.camera.top = 6; key.shadow.camera.bottom = -6;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x66aaff, 1.1);
  rim.position.set(-5, 3, -4);
  scene.add(rim);

  const grid = new THREE.GridHelper(12, 24, 0x2b3f5c, 0x1a2434);
  grid.position.y = -0.001;
  scene.add(grid);
  scene.add(new THREE.AxesHelper(1.5));

  // ---- 左右两台同构装置：左用 T·R·S，右用 R·T·S ----
  const mkStation = (x, color) => {
    const g = new THREE.Group();
    g.position.set(x, 0, 0);
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.56, 0.08, 32),
      new THREE.MeshStandardMaterial({ color: 0x2a3a52, roughness: 0.8, metalness: 0.2 })
    );
    base.position.y = 0.04;
    base.receiveShadow = true;
    g.add(base);

    const body = new THREE.Object3D();
    body.matrixAutoUpdate = false;      // 手工写入矩阵，验证 matrix 与 matrixWorld
    g.add(body);

    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.62, 0.62),
      new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.25 })
    );
    box.castShadow = true;
    body.add(box);

    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xffe08a })
    );
    tip.position.set(0.42, 0.0, 0.0);   // 局部点 p
    body.add(tip);

    const ax = new THREE.AxesHelper(0.85);
    body.add(ax);
    body.position.y = 0.31;

    g.userData = { body, box, tip, ax };
    scene.add(g);
    return g;
  };

  M1.stA = mkStation(-1.85, 0x4f9dff);
  M1.stB = mkStation(1.85, 0xff7a59);

  // ---- 中间：三级层级（底座 → 大臂 → 小臂）----
  const robot = new THREE.Group();
  robot.position.set(0, 0, -2.2);

  const baseG = new THREE.Group();
  const baseMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.46, 0.14, 28),
    new THREE.MeshStandardMaterial({ color: 0x33435e, roughness: 0.7, metalness: 0.3 })
  );
  baseMesh.position.y = 0.07;
  baseMesh.castShadow = true;
  baseG.add(baseMesh);
  baseG.add(new THREE.AxesHelper(0.7));
  robot.add(baseG);

  const armG = new THREE.Group();      // 二级：相对 base 平移 + 绕 Z 旋转
  armG.position.y = 0.14;
  const armMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.86, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x6fc3ff, roughness: 0.4, metalness: 0.4 })
  );
  armMesh.position.y = 0.43;
  armMesh.castShadow = true;
  armG.add(armMesh);
  armG.add(new THREE.AxesHelper(0.6));
  baseG.add(armG);

  const foreG = new THREE.Group();     // 三级：挂在 arm 顶端
  foreG.position.y = 0.86;
  const foreMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.62, 0.11),
    new THREE.MeshStandardMaterial({ color: 0xffc95c, roughness: 0.35, metalness: 0.5 })
  );
  foreMesh.position.y = 0.31;
  foreMesh.castShadow = true;
  foreG.add(foreMesh);
  foreG.add(new THREE.AxesHelper(0.45));
  armG.add(foreG);

  const hand = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 20, 16),
    new THREE.MeshBasicMaterial({ color: 0xff5f8d })
  );
  hand.position.y = 0.62;
  foreG.add(hand);
  scene.add(robot);

  M1.robot = { robot, baseG, armG, foreG, hand };
  applyMode1();
  modeObj = {
    title: '实验一 · TRS 变换顺序与层级场景图',
    frame() {
      controls.update();
      renderer.render(scene, camera);
    },
    hud() {
      const e = [];
      const A = M1.stA.userData.body, B = M1.stB.userData.body;
      const pLocal = new THREE.Vector3(0.42, 0, 0);
      const pA = pLocal.clone().applyMatrix4(A.matrixWorld);
      const pB = pLocal.clone().applyMatrix4(B.matrixWorld);
      const world = new THREE.Vector3();
      M1.robot.hand.getWorldPosition(world);
      return [
        { sec: 'TRS 参数（拖动滑块或调用 __lab.set）' },
        { k: 'T 平移', v: `(${P1.t.map((x) => x.toFixed(2)).join(', ')})` },
        { k: 'R 旋转(°)', v: `(${P1.r.map((x) => x.toFixed(0)).join(', ')})` },
        { k: 'S 缩放', v: `(${P1.s.map((x) => x.toFixed(2)).join(', ')})` },
        { sec: '同一局部点 p=(0.42, 0, 0) 的世界坐标' },
        { k: '左：M = T·R·S', v: f3(pA), hi: true },
        { k: '右：M = R·T·S', v: f3(pB), hi: true },
        { k: '两序位差 |Δp|', v: pA.distanceTo(pB).toFixed(3) },
        { html: matTable(A.matrix, '左：T·R·S 的 4×4 矩阵') },
        { html: matTable(B.matrix, '右：R·T·S 的 4×4 矩阵') },
        { sec: '三级层级：底座 → 大臂 → 小臂' },
        { k: '大臂局部转角', v: `${P1.arm}°` },
        { k: '小臂局部转角', v: `${P1.fore}°` },
        { k: '末端 hand 世界坐标', v: f3(world), hi: true },
        { k: '渲染统计', v: `${renderer.info.render.calls} calls / ${renderer.info.render.triangles} tris` }
      ];
    }
  };
}

function applyMode1() {
  const T = new THREE.Matrix4().makeTranslation(P1.t[0], P1.t[1], P1.t[2]);
  const R = new THREE.Matrix4().makeRotationFromEuler(
    new THREE.Euler(P1.r[0] * DEG, P1.r[1] * DEG, P1.r[2] * DEG, 'XYZ')
  );
  const Sm = new THREE.Matrix4().makeScale(P1.s[0], P1.s[1], P1.s[2]);

  const trs = new THREE.Matrix4().copy(T).multiply(R).multiply(Sm);
  const rts = new THREE.Matrix4().copy(R).multiply(T).multiply(Sm);

  const setBody = (st, m) => {
    const b = st.userData.body;
    b.matrix.copy(m);
    b.matrixWorldNeedsUpdate = true;
  };
  setBody(M1.stA, trs);
  setBody(M1.stB, rts);

  if (M1.robot) {
    M1.robot.baseG.rotation.y = P1.arm * DEG * 0.5;
    M1.robot.armG.rotation.z = P1.arm * DEG;
    M1.robot.foreG.rotation.z = P1.fore * DEG;
  }
}

// ============================================================
// 实验二：原生 WebGL2 渲染管线
// ============================================================
const P2 = { mode: 'TRIANGLES', depth: true, cull: false, blend: false, alpha: 0.55, stride: 24, fault: '', count: 9 };
const M2 = {};

function buildMode2() {
  if (renderer) { renderer.dispose(); renderer = null; }
  cv3d.style.display = 'none';
  cvgl.style.display = 'block';

  const gl = cvgl.getContext('webgl2', { antialias: true, alpha: false });
  M2.gl = gl;
  if (!gl) { hudRows('实验二', [{ k: 'WebGL2', v: '不可用' }]); return; }

  const src = document.getElementById('vs2').textContent;
  const srcF = document.getElementById('fs2').textContent;
  M2.vsSrc = src; M2.fsSrc = srcF;

  // 交错顶点：position.xyz + color.rgb，stride = 24 字节
  const verts = new Float32Array([
    // 背板四边形（z = -0.2）
    -0.95, -0.62, -0.2, 1.0, 0.15, 0.15,
    0.35, -0.62, -0.2, 0.18, 1.0, 0.35,
    -0.95, 0.55, -0.2, 0.30, 0.45, 1.0,
    0.35, -0.62, -0.2, 0.18, 1.0, 0.35,
    0.35, 0.55, -0.2, 1.0, 1.0, 0.85,
    -0.95, 0.55, -0.2, 0.30, 0.45, 1.0,
    // 前三角形（z = 0.55，屏幕空间与背板重叠，用于深度/剔除实验）
    -0.15, -0.95, 0.55, 1.0, 0.85, 0.2,
    0.9, 0.2, 0.55, 1.0, 0.3, 0.75,
    -0.55, 0.85, 0.55, 0.2, 0.95, 0.95
  ]);
  M2.verts = verts;
  M2.vertexCount = 9;

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const vbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);

  M2.vbo = vbo;
  M2.prog = compileProgram(gl, src, srcF);
  gl.useProgram(M2.prog.program);
  const locPos = gl.getAttribLocation(M2.prog.program, 'aPosition');
  const locCol = gl.getAttribLocation(M2.prog.program, 'aColor');
  gl.enableVertexAttribArray(locPos);
  gl.enableVertexAttribArray(locCol);
  gl.uniform1f(gl.getUniformLocation(M2.prog.program, 'uAlpha'), P2.alpha);
  M2.locPos = locPos; M2.locCol = locCol;
  M2.vao = vao;

  M2.start = performance.now();
  modeObj = {
    title: '实验二 · WebGL2 渲染管线交互分析',
    frame() {
      drawMode2();
    },
    hud() {
      const gl = M2.gl;
      const stats = M2.prog;
      const rows = [
        { sec: 'WebGL 能力（gl.getParameter 实测）' },
        { k: 'GL_VERSION', v: gl.getParameter(gl.VERSION) },
        { k: 'GLSL', v: gl.getParameter(gl.SHADING_LANGUAGE_VERSION) },
        { k: 'MAX_VERTEX_ATTRIBS', v: gl.getParameter(gl.MAX_VERTEX_ATTRIBS) },
        { k: 'MAX_TEXTURE_SIZE', v: gl.getParameter(gl.MAX_TEXTURE_SIZE) },
        { sec: '当前管线状态' },
        { k: '图元模式', v: P2.mode, hi: true },
        { k: 'DEPTH_TEST', v: P2.depth ? '启用 (LESS)' : '关闭', hi: true },
        { k: 'CULL_FACE', v: P2.cull ? '启用 (BACK)' : '关闭', hi: true },
        { k: 'BLEND', v: P2.blend ? `启用 (SRC_ALPHA, 1-SRC_ALPHA) α=${P2.alpha}` : '关闭' },
        { sec: '顶点数据流' },
        { k: '顶点数 / 缓冲字节', v: `${M2.vertexCount} / ${M2.verts.byteLength} B` },
        { k: 'stride / offset', v: `${P2.stride} B / pos:0, color:12` },
        { k: '绘制调用', v: `drawArrays(${P2.mode}, 0, ${P2.count})` },
        { k: '三角形数', v: P2.mode === 'TRIANGLES' ? `${Math.floor(P2.count / 3)}` : '0（非三角形图元）' },
        { k: 'gl.getError()', v: M2.lastError || 'NO_ERROR' },
        { sec: '着色器编译 / 链接日志' },
        { html: `<pre class="log${stats.err ? ' err' : ''}">${escapeHtml(stats.log || '编译通过，无警告')}</pre>` }
      ];
      return rows;
    }
  };
  drawMode2();
}

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function compileProgram(gl, vsSrc, fsSrc) {
  const mk = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    const ok = gl.getShaderParameter(sh, gl.COMPILE_STATUS);
    const log = gl.getShaderInfoLog(sh) || '';
    return { sh, ok, log };
  };
  const v = mk(gl.VERTEX_SHADER, vsSrc);
  const f = mk(gl.FRAGMENT_SHADER, fsSrc);
  let log = '';
  if (!v.ok) log += 'VERTEX: ' + v.log + '\n';
  if (!f.ok) log += 'FRAGMENT: ' + f.log + '\n';
  const program = gl.createProgram();
  gl.attachShader(program, v.sh);
  gl.attachShader(program, f.sh);
  gl.linkProgram(program);
  const linked = gl.getProgramParameter(program, gl.LINK_STATUS);
  const plog = gl.getProgramInfoLog(program) || '';
  if (!linked) log += 'LINK: ' + plog + '\n';
  return { program, log: log.trim(), err: !v.ok || !f.ok || !linked };
}

function drawMode2() {
  const gl = M2.gl;
  if (!gl || !M2.prog) return;
  gl.viewport(0, 0, cvgl.width, cvgl.height);
  gl.clearColor(0.043, 0.063, 0.09, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

  gl.useProgram(M2.prog.program);
  gl.bindVertexArray(M2.vao);

  const stride = P2.fault === 'stride' ? 12 : 24;
  gl.bindBuffer(gl.ARRAY_BUFFER, M2.vbo);
  gl.vertexAttribPointer(M2.locPos, 3, gl.FLOAT, false, stride, 0);
  gl.vertexAttribPointer(M2.locCol, 3, gl.FLOAT, false, stride, stride === 12 ? 0 : 12);

  gl.uniform1f(gl.getUniformLocation(M2.prog.program, 'uAlpha'), P2.blend ? P2.alpha : 1.0);

  if (P2.depth) { gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true); }
  else { gl.disable(gl.DEPTH_TEST); }

  if (P2.cull) { gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.frontFace(gl.CCW); }
  else { gl.disable(gl.CULL_FACE); }

  if (P2.blend) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); }
  else { gl.disable(gl.BLEND); }

  const modeMap = { POINTS: gl.POINTS, LINES: gl.LINES, TRIANGLES: gl.TRIANGLES, STRIP: gl.TRIANGLE_STRIP };
  gl.drawArrays(modeMap[P2.mode] || gl.TRIANGLES, 0, P2.count);
  const e = gl.getError();
  M2.lastError = e === gl.NO_ERROR ? 'NO_ERROR' : '0x' + e.toString(16).toUpperCase();
}

// ============================================================
// 实验三：相机 / 投影 / 拾取
// ============================================================
const P3 = { type: 'persp', fov: 45, near: 0.1, far: 100, ndc: [0.05, -0.02], showRay: true, showAux: true };
const M3 = {};

function buildMode3() {
  cvgl.style.display = 'none';
  cv3d.style.display = 'block';
  makeRenderer();
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1018);
  scene.fog = new THREE.Fog(0x0b1018, 14, 30);

  camera = new THREE.PerspectiveCamera(P3.fov, W() / H(), P3.near, P3.far);
  camera.position.set(3.2, 4.6, 6.4);
  camera.lookAt(0, 0.4, 0);

  controls = new OrbitControls(camera, cv3d);
  controls.target.set(0, 0.4, 0);
  controls.enableDamping = true;
  controls.update();

  scene.add(new THREE.HemisphereLight(0xa8c8ff, 0x0d1420, 1.0));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(5, 9, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -8; key.shadow.camera.right = 8;
  key.shadow.camera.top = 8; key.shadow.camera.bottom = -8;
  scene.add(key);

  // 桌面（三级对象的根）
  const table = new THREE.Group();
  table.name = 'table-root';
  const top = new THREE.Mesh(
    new THREE.CylinderGeometry(3.4, 3.4, 0.16, 64),
    new THREE.MeshStandardMaterial({ color: 0x2c4a3c, roughness: 0.95 })
  );
  top.receiveShadow = true;
  top.name = 'table-top';
  table.add(top);

  // 12 个可拾取物体：环绕的“卡牌”
  M3.pickables = [];
  const colors = [0x4f9dff, 0x5fd6a0, 0xffc95c, 0xff7a59];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const card = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.06, 0.98),
      new THREE.MeshStandardMaterial({ color: colors[i % 4], roughness: 0.35, metalness: 0.15 })
    );
    card.position.set(Math.cos(a) * 2.35, 0.09, Math.sin(a) * 2.35);
    card.rotation.y = -a;
    card.name = `card-${String(i + 1).padStart(2, '0')}`;
    card.castShadow = true;
    table.add(card);
    M3.pickables.push(card);
  }

  // 三级机器人：底 → 臂 → 手（验证层级 + 拾取层级对象）
  const base = new THREE.Group(); base.name = 'robot-base';
  base.position.y = 0.09;
  const bm = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.12, 24),
    new THREE.MeshStandardMaterial({ color: 0x4b5d7d, roughness: 0.6 }));
  base.add(bm);
  const arm = new THREE.Group(); arm.name = 'robot-arm';
  arm.position.y = 0.06;
  const am = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.66, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x8fb8e8, roughness: 0.4, metalness: 0.4 }));
  am.position.y = 0.33; am.castShadow = true;
  arm.add(am);
  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.1, 18, 14),
    new THREE.MeshStandardMaterial({ color: 0xffc95c, roughness: 0.25, metalness: 0.7 }));
  hand.position.y = 0.7; hand.name = 'robot-hand'; hand.castShadow = true;
  arm.add(hand);
  base.add(arm);
  arm.rotation.z = 0.35;
  table.add(base);
  M3.pickables.push(hand, am);
  M3.robot = { base, arm, hand };

  scene.add(table);
  M3.table = table;

  // 两个用于投影对比的等尺寸球（沿视线方向排布）
  const sMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
  M3.s1 = new THREE.Mesh(new THREE.SphereGeometry(0.25, 20, 16), sMat);
  M3.s1.position.set(-2.2, 0.25, 1.0);
  M3.s2 = new THREE.Mesh(new THREE.SphereGeometry(0.25, 20, 16), sMat);
  M3.s2.position.set(-2.2, 0.25, 3.4);
  scene.add(M3.s1, M3.s2);

  // 正交相机：与透视相机同机位、同朝向
  M3.ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  M3.ortho.position.copy(camera.position);
  M3.ortho.lookAt(0, 0.4, 0);
  updateOrthoFrustum();

  // 辅助相机：从斜上方观察主相机的视锥
  M3.aux = new THREE.PerspectiveCamera(42, 1.4, 0.1, 100);
  M3.aux.position.set(8.5, 7.5, 9.5);
  M3.aux.lookAt(0, 0.2, 0);
  M3.helper = new THREE.CameraHelper(camera);
  M3.helper.layers.set(1);          // 只在辅助视口可见
  M3.aux.layers.enable(1);
  scene.add(M3.helper);

  // 拾取射线可视化
  M3.rayLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]),
    new THREE.LineBasicMaterial({ color: 0xff5f8d })
  );
  M3.rayLine.visible = false;
  scene.add(M3.rayLine);
  M3.hitMark = new THREE.Mesh(
    new THREE.SphereGeometry(0.07, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xff3b6b })
  );
  M3.hitMark.visible = false;
  scene.add(M3.hitMark);

  M3.raycaster = new THREE.Raycaster();
  M3.hit = null;
  doPick3();

  modeObj = {
    title: '实验三 · 相机、投影与屏幕拾取',
    frame() {
      controls.update();
      if (P3.type === 'ortho') {
        M3.ortho.position.copy(camera.position);
        M3.ortho.quaternion.copy(camera.quaternion);
        updateOrthoFrustum();
        M3.ortho.updateProjectionMatrix();
        M3.ortho.updateMatrixWorld();
      }
      const mainCam = P3.type === 'ortho' ? M3.ortho : camera;
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, W(), H());
      renderer.render(scene, mainCam);

      if (M3.helper) M3.helper.update();
      if (P3.showAux) {
        const aw = Math.round(W() * 0.26);
        const ah = Math.round(aw * 0.68);
        const x = W() - aw - 16;
        const y = H() - ah - 16;
        renderer.setScissorTest(true);
        renderer.setViewport(x, y, aw, ah);
        renderer.setScissor(x, y, aw, ah);
        renderer.clear(false, true, false);
        renderer.render(scene, M3.aux);
        renderer.setScissorTest(false);
        renderer.setViewport(0, 0, W(), H());
      }
    },
    hud() {
      const mainCam = P3.type === 'ortho' ? M3.ortho : camera;
      const rows = [
        { sec: '相机参数' },
        { k: '投影类型', v: P3.type === 'persp' ? 'PerspectiveCamera' : 'OrthographicCamera', hi: true },
        { k: 'fov / near / far', v: P3.type === 'persp' ? `${P3.fov}° / ${P3.near} / ${P3.far}` : `size ${M3.ortho.top.toFixed(2)} / ${P3.near} / ${P3.far}` },
        { k: 'aspect', v: (W() / H()).toFixed(4) },
        { sec: '投影矩阵 P（列主序转行）' },
        { html: matTable(mainCam.projectionMatrix, P3.type === 'persp' ? 'P_perspective' : 'P_orthographic') },
        { sec: '屏幕像素高度（同尺寸球体，深度不同）' },
        { k: '球 1 z≈4.4', v: `${pixelHeight(mainCam, M3.s1).toFixed(1)} px` },
        { k: '球 2 z≈6.8', v: `${pixelHeight(mainCam, M3.s2).toFixed(1)} px` },
        { sec: '深度缓冲精度（24 位）' },
        { k: 'z=5 处最小可分辨', v: `${depthRes(5).toExponential(2)} m` },
        { k: 'z=50 处最小可分辨', v: `${depthRes(50).toExponential(2)} m` },
        { sec: '屏幕拾取（Raycaster）' },
        { k: 'NDC', v: `(${P3.ndc[0].toFixed(2)}, ${P3.ndc[1].toFixed(2)})` },
        { k: '命中对象', v: M3.hit ? M3.hit.object.name : '未命中', hi: true },
        { k: '距离', v: M3.hit ? M3.hit.distance.toFixed(3) : '—' },
        { k: '交点(世界)', v: M3.hit ? f3(M3.hit.point) : '—' },
        { k: '面索引 / UV', v: M3.hit ? `${M3.hit.faceIndex} / (${M3.hit.uv ? M3.hit.uv.x.toFixed(3) + ', ' + M3.hit.uv.y.toFixed(3) : '—'})` : '—' },
        { k: '可拾取对象数', v: `${M3.pickables.length}` }
      ];
      return rows;
    }
  };
}

function updateOrthoFrustum() {
  const dist = camera.position.distanceTo(controls.target);
  const h = Math.tan((P3.fov * DEG) / 2) * dist;
  const w = h * (W() / H());
  M3.ortho.left = -w; M3.ortho.right = w;
  M3.ortho.top = h; M3.ortho.bottom = -h;
  M3.ortho.near = P3.near; M3.ortho.far = P3.far;
}

function pixelHeight(cam, obj) {
  const v = obj.position.clone().project(cam);
  const a = new THREE.Vector3(v.x, v.y + 0, v.z);
  const r = 0.25;
  const top = obj.position.clone().add(new THREE.Vector3(0, r, 0)).project(cam);
  const bot = obj.position.clone().add(new THREE.Vector3(0, -r, 0)).project(cam);
  return Math.abs((top.y - bot.y) * 0.5 * H());
}

function depthRes(z) {
  const bits = 24;
  return (z * z * (P3.far - P3.near)) / (P3.near * P3.far * (Math.pow(2, bits) - 1));
}

function doPick3() {
  const mainCam = P3.type === 'ortho' ? M3.ortho : camera;
  mainCam.updateMatrixWorld();
  M3.raycaster.setFromCamera(new THREE.Vector2(P3.ndc[0], P3.ndc[1]), mainCam);
  const hits = M3.raycaster.intersectObjects(M3.pickables, true);
  M3.hit = hits.length ? hits[0] : null;
  const origin = M3.raycaster.ray.origin;
  const dir = M3.raycaster.ray.direction;
  const end = M3.hit ? M3.hit.point : origin.clone().addScaledVector(dir, 14);
  M3.rayLine.geometry.setFromPoints([origin, end]);
  M3.rayLine.visible = P3.showRay;
  if (M3.hit) { M3.hitMark.position.copy(M3.hit.point); M3.hitMark.visible = true; }
  else M3.hitMark.visible = false;
}
