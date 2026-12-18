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
  // 背板四边形在 z=0.3（远），前景三角形在 z=-0.4（近，NDC 中 z 越小越靠近相机）
  const verts = new Float32Array([
    // 背板四边形（z = 0.3）
    -0.68, -0.44, 0.3, 1.0, 0.15, 0.15,
    0.25, -0.44, 0.3, 0.18, 1.0, 0.35,
    -0.68, 0.40, 0.3, 0.30, 0.45, 1.0,
    0.25, -0.44, 0.3, 0.18, 1.0, 0.35,
    0.25, 0.40, 0.3, 1.0, 1.0, 0.85,
    -0.68, 0.40, 0.3, 0.30, 0.45, 1.0,
    // 前景三角形（z = -0.4；绕序为 CW，开启背面剔除时会消失）
    -0.08, -0.70, -0.4, 1.0, 0.85, 0.2,
    -0.45, 0.45, -0.4, 0.2, 0.95, 0.95,
    0.45, 0.10, -0.4, 1.0, 0.3, 0.75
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


// ============================================================
// 实验四：三维模型表示（网格 / Bezier / 曲面 / 细分）
// ============================================================
const P4 = { tab: 'mesh', flat: false, t: 0.42, level: 2, showNormals: true };
const M4 = {};

function buildMode4() {
  cvgl.style.display = 'none';
  cv3d.style.display = 'block';
  makeRenderer();
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1018);

  camera = stdCamera(new THREE.Vector3(0, 2.6, 5.6), new THREE.Vector3(0, 0.5, 0), 45);
  controls = new OrbitControls(camera, cv3d);
  controls.target.set(0, 0.5, 0);
  controls.enableDamping = true;
  controls.update();

  scene.add(new THREE.HemisphereLight(0xb8d4ff, 0x0d1420, 1.2));
  const dir = new THREE.DirectionalLight(0xffffff, 2.0);
  dir.position.set(3, 6, 4);
  scene.add(dir);
  const grid = new THREE.GridHelper(10, 20, 0x2b3f5c, 0x1a2434);
  scene.add(grid);

  M4.groups = {};

  // ---------- 网格页 ----------
  const gMesh = new THREE.Group();
  const geo = new THREE.BoxGeometry(1.3, 1.82, 0.02, 4, 4, 1);
  const mat = new THREE.MeshStandardMaterial({
    color: 0x4f9dff, roughness: 0.35, metalness: 0.15,
    flatShading: P4.flat, side: THREE.DoubleSide
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(-1.0, 1.0, 0);
  mesh.rotation.y = -0.5;
  gMesh.add(mesh);

  const wire = new THREE.LineSegments(
    new THREE.WireframeGeometry(geo),
    new THREE.LineBasicMaterial({ color: 0x9ee7ff, transparent: true, opacity: 0.85 })
  );
  wire.position.copy(mesh.position);
  wire.rotation.copy(mesh.rotation);
  gMesh.add(wire);

  // 顶点法线可视化
  const nPos = geo.attributes.position;
  const nNor = geo.attributes.normal;
  const nPts = [];
  for (let i = 0; i < nPos.count; i++) {
    const p = new THREE.Vector3().fromBufferAttribute(nPos, i);
    const n = new THREE.Vector3().fromBufferAttribute(nNor, i);
    nPts.push(p.clone(), p.clone().addScaledVector(n, 0.16));
  }
  const nGeo = new THREE.BufferGeometry().setFromPoints(nPts);
  const normals = new THREE.LineSegments(nGeo, new THREE.LineBasicMaterial({ color: 0xffd479 }));
  normals.position.copy(mesh.position);
  normals.rotation.copy(mesh.rotation);
  gMesh.add(normals);
  M4.normals = normals;
  M4.meshGeo = geo;
  M4.meshMesh = mesh;

  // ---------- Bezier 曲线页 ----------
  const gCurve = new THREE.Group();
  M4.cp = [
    new THREE.Vector3(-1.6, 0.2, 0),
    new THREE.Vector3(-0.7, 2.3, 0.6),
    new THREE.Vector3(0.8, 0.1, -0.7),
    new THREE.Vector3(1.7, 1.9, 0)
  ];
  const ctrlGeo = new THREE.BufferGeometry().setFromPoints(M4.cp);
  const ctrlLine = new THREE.Line(ctrlGeo, new THREE.LineDashedMaterial({ color: 0x6f88a8, dashSize: 0.12, gapSize: 0.08 }));
  ctrlLine.computeLineDistances();
  gCurve.add(ctrlLine);

  const cpDots = M4.cp.map((p) => {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffc95c }));
    d.position.copy(p);
    gCurve.add(d);
    return d;
  });
  M4.cpDots = cpDots;

  M4.curveLine = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x5fd6a0, linewidth: 2 }));
  gCurve.add(M4.curveLine);
  M4.layerLines = [];
  M4.layerDots = [];
  for (let i = 0; i < 3; i++) {
    const ln = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xff7a59, transparent: true, opacity: 0.9 }));
    gCurve.add(ln);
    M4.layerLines.push(ln);
  }
  M4.tMarker = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff3b6b }));
  gCurve.add(M4.tMarker);

  // ---------- Bezier 曲面页 ----------
  const gSurf = new THREE.Group();
  M4.patch = [];
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      M4.patch.push(new THREE.Vector3(
        (j - 1.5) * 0.75,
        0.55 + Math.sin(i * 1.2) * Math.cos(j * 1.1) * 0.55,
        (i - 1.5) * 0.75
      ));
    }
  }
  const patchMesh = buildBezierPatch(M4.patch, 26);
  gSurf.add(patchMesh);
  const cpPts = M4.patch.map((p) => {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffc95c }));
    d.position.copy(p);
    return d;
  });
  cpPts.forEach((d) => gSurf.add(d));

  // ---------- 细分页 ----------
  const gSub = new THREE.Group();
  M4.chaikin = [];
  let poly = [];
  const N = 7;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const r = i % 2 === 0 ? 0.55 : 0.32;
    poly.push(new THREE.Vector2(Math.cos(a) * r * 1.6, Math.sin(a) * r * 1.6));
  }
  for (let lv = 0; lv <= 4; lv++) {
    const g = new THREE.Group();
    const pts = poly.map((p) => new THREE.Vector3(p.x, p.y + 0.9, 0));
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([...pts, pts[0]]),
      new THREE.LineBasicMaterial({ color: lv === P4.level ? 0xffc95c : 0x5f7ea3 })
    );
    g.add(line);
    const dots = pts.map((p) => {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6),
        new THREE.MeshBasicMaterial({ color: lv === P4.level ? 0xff7a59 : 0x4f9dff }));
      d.position.copy(p);
      g.add(d);
      return d;
    });
    g.position.x = -2.4 + lv * 1.2;
    gSub.add(g);
    M4.chaikin.push({ line, dots, pts });
    poly = chaikinStep(poly);
  }

  scene.add(gMesh, gCurve, gSurf, gSub);
  M4.groups = { mesh: gMesh, curve: gCurve, surface: gSurf, sub: gSub };
  applyMode4();

  modeObj = {
    title: '实验四 · 三维模型表示综合可视化',
    frame() {
      controls.update();
      renderer.render(scene, camera);
    },
    hud() {
      const rows = [{ sec: '当前视图' }, { k: '标签页', v: P4.tab, hi: true }];
      if (P4.tab === 'mesh') {
        const d = diagnose(M4.meshGeo);
        rows.push(
          { sec: 'BufferGeometry 属性' },
          { k: 'position 顶点数', v: `${M4.meshGeo.attributes.position.count}` },
          { k: 'index 索引数', v: `${M4.meshGeo.index ? M4.meshGeo.index.count : 0}` },
          { k: 'normal / uv', v: `${M4.meshGeo.attributes.normal ? '有' : '无'} / ${M4.meshGeo.attributes.uv ? '有' : '无'}` },
          { k: '三角形数', v: `${M4.meshGeo.index ? M4.meshGeo.index.count / 3 : 0}` },
          { sec: '网格诊断' },
          { k: '退化三角形', v: `${d.degenerate}`, hi: d.degenerate > 0 },
          { k: '重复顶点', v: `${d.duplicate}` },
          { k: '边界边（只属于一个面）', v: `${d.boundary}` },
          { k: '包围盒尺寸', v: d.bbox },
          { k: '着色方式', v: P4.flat ? 'flatShading（面法线）' : 'smooth（顶点法线）' }
        );
      } else if (P4.tab === 'curve') {
        const b = bezierAt(M4.cp, P4.t);
        const len = polylineLength(sampleBezier(M4.cp, 200));
        rows.push(
          { sec: '控制点 P0..P3' },
          ...M4.cp.map((p, i) => ({ k: `P${i}`, v: f3(p) })),
          { sec: 'de Casteljau 求值' },
          { k: 't', v: P4.t.toFixed(3), hi: true },
          { k: 'B(t)', v: f3(b), hi: true },
          { k: '弧长（200 段折线）', v: len.toFixed(4) },
          { k: '采样段数', v: '200' }
        );
      } else if (P4.tab === 'surface') {
        rows.push(
          { sec: '4×4 张量积 Bezier 曲面' },
          { k: '控制点数', v: '16' },
          { k: 'u×v 采样', v: '26 × 26' },
          { k: '等参线条数', v: '6 + 6' },
          { k: '曲面顶点数', v: `${26 * 26}` },
          { k: '三角形数', v: `${25 * 25 * 2}` }
        );
      } else {
        rows.push(
          { sec: 'Chaikin 切角细分（闭合折线）' },
          { k: '当前高亮层级', v: `level ${P4.level}`, hi: true },
          ...M4.chaikin.map((c, i) => ({ k: `level ${i}`, v: `${c.pts.length} 点` }))
        );
      }
      rows.push({ k: '渲染统计', v: `${renderer.info.render.calls} calls / ${renderer.info.render.triangles} tris` });
      return rows;
    }
  };
}

function applyMode4() {
  for (const k of Object.keys(M4.groups)) M4.groups[k].visible = (k === P4.tab);
  if (P4.tab === 'curve') {
    const pts = sampleBezier(M4.cp, 200);
    M4.curveLine.geometry.setFromPoints(pts);
    // de Casteljau 中间层
    const layers = deCasteljauLayers(M4.cp, P4.t);
    for (let i = 0; i < 3; i++) {
      M4.layerLines[i].geometry.setFromPoints(layers[i]);
      M4.layerLines[i].visible = true;
    }
    M4.tMarker.position.copy(bezierAt(M4.cp, P4.t));
  }
  if (M4.normals) M4.normals.visible = P4.showNormals;
  if (M4.chaikin) {
    M4.chaikin.forEach((c, i) => {
      c.line.material.color.set(i === P4.level ? 0xffc95c : 0x5f7ea3);
      c.dots.forEach((d) => d.material.color.set(i === P4.level ? 0xff7a59 : 0x4f9dff));
    });
  }
}

function sampleBezier(cp, n) {
  const out = [];
  for (let i = 0; i <= n; i++) out.push(bezierAt(cp, i / n));
  return out;
}

function bezierAt(cp, t) {
  const u = 1 - t;
  const p = new THREE.Vector3();
  for (let i = 0; i < 4; i++) {
    const w = Math.pow(u, 3 - i) * Math.pow(t, i) * [1, 3, 3, 1][i];
    p.addScaledVector(cp[i], w);
  }
  return p;
}

function deCasteljauLayers(cp, t) {
  const L0 = cp;
  const lerp = (a, b) => a.clone().lerp(b, t);
  const L1 = [lerp(L0[0], L0[1]), lerp(L0[1], L0[2]), lerp(L0[2], L0[3])];
  const L2 = [lerp(L1[0], L1[1]), lerp(L1[1], L1[2])];
  const L3 = [lerp(L2[0], L2[1])];
  return [L1, L2, L3];
}

function polylineLength(pts) {
  let s = 0;
  for (let i = 1; i < pts.length; i++) s += pts[i].distanceTo(pts[i - 1]);
  return s;
}

function buildBezierPatch(cp, n) {
  const surfAt = (u, v) => {
    const p = new THREE.Vector3();
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        const bu = Math.pow(1 - u, 3 - j) * Math.pow(u, j) * [1, 3, 3, 1][j];
        const bv = Math.pow(1 - v, 3 - i) * Math.pow(v, i) * [1, 3, 3, 1][i];
        p.addScaledVector(cp[i * 4 + j], bu * bv);
      }
    }
    return p;
  };
  const pos = [];
  const idx = [];
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= n; j++) {
      const p = surfAt(j / n, i / n);
      pos.push(p.x, p.y, p.z);
    }
  }
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const a = i * (n + 1) + j;
      idx.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    color: 0x5fd6a0, roughness: 0.4, metalness: 0.2, side: THREE.DoubleSide,
    wireframe: false, flatShading: false
  }));
  const g = new THREE.Group();
  g.add(mesh);
  g.add(new THREE.LineSegments(
    new THREE.WireframeGeometry(geo),
    new THREE.LineBasicMaterial({ color: 0x9ee7ff, transparent: true, opacity: 0.35 })
  ));
  return g;
}

function chaikinStep(poly) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    out.push(new THREE.Vector2(a.x * 0.75 + b.x * 0.25, a.y * 0.75 + b.y * 0.25));
    out.push(new THREE.Vector2(a.x * 0.25 + b.x * 0.75, a.y * 0.25 + b.y * 0.75));
  }
  return out;
}

function diagnose(geo) {
  const pos = geo.attributes.position;
  const index = geo.index;
  let degenerate = 0;
  const tri = index ? index.count / 3 : pos.count / 3;
  const get = (i) => new THREE.Vector3().fromBufferAttribute(pos, index ? index.getX(i) : i);
  for (let t = 0; t < tri; t++) {
    const a = get(t * 3), b = get(t * 3 + 1), c = get(t * 3 + 2);
    const area = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).length() * 0.5;
    if (area < 1e-9) degenerate++;
  }
  const seen = new Map();
  let dup = 0;
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(5)},${pos.getY(i).toFixed(5)},${pos.getZ(i).toFixed(5)}`;
    if (seen.has(key)) dup++;
    else seen.set(key, i);
  }
  // 边计数：只被一个三角形使用的边 = 边界边
  const edges = new Map();
  for (let t = 0; t < tri; t++) {
    const ids = [index ? index.getX(t * 3) : t * 3, index ? index.getX(t * 3 + 1) : t * 3 + 1, index ? index.getX(t * 3 + 2) : t * 3 + 2];
    for (let k = 0; k < 3; k++) {
      const a = ids[k], b = ids[(k + 1) % 3];
      const key = a < b ? `${a}-${b}` : `${b}-${a}`;
      edges.set(key, (edges.get(key) || 0) + 1);
    }
  }
  let boundary = 0;
  for (const v of edges.values()) if (v === 1) boundary++;
  geo.computeBoundingBox();
  const s = new THREE.Vector3();
  geo.boundingBox.getSize(s);
  return { degenerate, duplicate: dup, boundary, bbox: `${s.x.toFixed(2)} × ${s.y.toFixed(2)} × ${s.z.toFixed(2)}` };
}

// ============================================================
// 实验五：光照模型与 PBR
// ============================================================
const P5 = { exposure: 1.0, tonemap: 'ACES', light: 5.0, env: 1.6, showVectors: false, models: 'compare' };
const M5 = {};

function buildMode5() {
  cvgl.style.display = 'none';
  cv3d.style.display = 'block';
  makeRenderer();
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = P5.exposure;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0e15);

  camera = stdCamera(new THREE.Vector3(0, 3.4, 7.2), new THREE.Vector3(0, 1.15, 0), 42);
  controls = new OrbitControls(camera, cv3d);
  controls.target.set(0, 1.15, 0);
  controls.enableDamping = true;
  controls.update();

  // 环境光照（程序化 equirect → PMREM 预过滤）
  const envTex = makeEnvTexture();
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(envTex);
  scene.environment = envRT.texture;
  scene.environmentIntensity = P5.env;
  M5.envTex = envTex;
  M5.pmrem = pmrem;

  const key = new THREE.DirectionalLight(0xfff2e0, P5.light);
  key.position.set(3.5, 6.5, 4.5);
  scene.add(key);
  const fill = new THREE.PointLight(0x6fa8ff, 30, 18, 2);
  fill.position.set(-5, 2.6, 2.5);
  scene.add(fill);
  M5.key = key; M5.fill = fill;

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(9, 64),
    new THREE.MeshStandardMaterial({ color: 0x141b26, roughness: 0.85, metalness: 0.0 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  ground.receiveShadow = true;
  scene.add(ground);

  // 5×5 金属度 / 粗糙度材质球矩阵
  M5.grid = [];
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const metalness = c / 4;
      const roughness = 0.05 + (r / 4) * 0.95;
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.26, 48, 32),
        new THREE.MeshStandardMaterial({ color: 0xd9b26a, metalness, roughness })
      );
      m.position.set((c - 2) * 0.78, 2.3 - r * 0.62, -1.5);
      m.userData = { metalness, roughness };
      scene.add(m);
      M5.grid.push(m);
    }
  }

  // 三种光照模型对照（同一几何、同一光源）
  M5.models = {};
  const mkTriple = (x) => {
    const g = new THREE.Group();
    const geo = new THREE.SphereGeometry(0.55, 64, 48);
    g.position.set(x, 0.7, 1.4);
    scene.add(g);
    return g;
  };
  const gA = mkTriple(-1.9);
  const gB = mkTriple(0);
  const gC = mkTriple(1.9);

  M5.lambert = new THREE.Mesh(new THREE.SphereGeometry(0.55, 64, 48), makeLambertMaterial());
  gA.add(M5.lambert);
  M5.blinn = new THREE.Mesh(new THREE.SphereGeometry(0.55, 64, 48), makeBlinnMaterial());
  gB.add(M5.blinn);
  const pbr = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 64, 48),
    new THREE.MeshStandardMaterial({ color: 0xc98b4b, metalness: 0.0, roughness: 0.35 })
  );
  gC.add(pbr);
  M5.pbrBall = pbr;

  // N / L / V / H 向量可视化
  M5.vecHelper = new THREE.Group();
  M5.vecHelper.visible = false;
  const L = new THREE.Vector3(3.5, 6.5, 4.5).normalize();
  const P = new THREE.Vector3(0.0, 0.55, 1.4 + 0.55);
  const N = new THREE.Vector3(0, 0, 1);
  const V = new THREE.Vector3(0, 3.4, 7.2).sub(P).normalize();
  const Hv = L.clone().add(V).normalize();
  const arrow = (dir, color) => {
    const a = new THREE.ArrowHelper(dir, P, 0.8, color, 0.16, 0.09);
    M5.vecHelper.add(a);
  };
  arrow(N, 0x5fd6a0);
  arrow(L, 0xffc95c);
  arrow(V, 0x6fa8ff);
  arrow(Hv, 0xff5f8d);
  scene.add(M5.vecHelper);

  modeObj = {
    title: '实验五 · 光照模型与 PBR 材质',
    frame() {
      controls.update();
      renderer.render(scene, camera);
    },
    hud() {
      const tmap = { ACES: 'ACESFilmicToneMapping', Reinhard: 'ReinhardToneMapping', Linear: 'NoToneMapping' };
      const rows = [
        { sec: '颜色管线' },
        { k: 'toneMapping', v: tmap[P5.tonemap], hi: true },
        { k: 'toneMappingExposure', v: P5.exposure.toFixed(2) },
        { k: 'outputColorSpace', v: 'SRGBColorSpace' },
        { k: '环境贴图', v: `equirect 512×256 → PMREM` },
        { k: 'environmentIntensity', v: P5.env.toFixed(2) },
        { sec: '光源' },
        { k: '方向光强度', v: P5.light.toFixed(2) },
        { k: '点光', v: '30 cd / 距离 18 / decay 2' },
        { sec: '材质球矩阵 5×5' },
        { k: '横向 metalness', v: '0.00 → 1.00（步长 0.25）' },
        { k: '纵向 roughness', v: '0.05 → 1.00（步长 ≈0.24）' },
        { k: 'baseColor', v: '#d9b26a（线性参与光照）' },
        { sec: '三种模型对照（左→右）' },
        { k: '左', v: 'Lambert：仅 kd·max(0,N·L)' },
        { k: '中', v: 'Blinn-Phong：+ ks·(N·H)^64' },
        { k: '右', v: 'PBR：Cook-Torrance + IBL' },
        { k: '向量显示', v: P5.showVectors ? 'N/L/V/H 已显示' : '关闭' },
        { k: '渲染统计', v: `${renderer.info.render.calls} calls / ${renderer.info.render.triangles} tris` }
      ];
      return rows;
    }
  };
}

function makeEnvTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  // 深色底 + 少量高亮灯箱：给金属球形状清晰的反射，也让 IBL 与直接光对比明显
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#1c2430');
  grad.addColorStop(0.5, '#2b3646');
  grad.addColorStop(1, '#05070b');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 256);
  const blob = (x, y, r, col) => {
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, col);
    rg.addColorStop(0.35, col.replace('1)', '0.7)'));
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };
  blob(130, 55, 110, 'rgba(255,255,255,1)');      // 白色主灯
  blob(390, 45, 80, 'rgba(255,196,110,1)');       // 暖色灯
  blob(300, 165, 130, 'rgba(90,150,255,1)');      // 冷色灯
  // 地面暗色反光条
  g.fillStyle = 'rgba(255,255,255,0.06)';
  g.fillRect(0, 150, 512, 26);
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeLambertMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(3.5, 6.5, 4.5).normalize() },
      uColor: { value: new THREE.Color(0xc98b4b) }
    },
    vertexShader: /* glsl */`
      varying vec3 vN;
      void main() {
        vN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uLight; uniform vec3 uColor;
      varying vec3 vN;
      void main() {
        float ndl = max(dot(normalize(vN), normalize(uLight)), 0.0);
        gl_FragColor = vec4(uColor * ndl * 0.9 + uColor * 0.06, 1.0);
      }`
  });
}

function makeBlinnMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(3.5, 6.5, 4.5).normalize() },
      uColor: { value: new THREE.Color(0xc98b4b) },
      uShin: { value: 64.0 },
      uKs: { value: 0.7 }
    },
    vertexShader: /* glsl */`
      varying vec3 vN; varying vec3 vP;
      void main() {
        vN = normalize(normalMatrix * normal);
        vP = (modelViewMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uLight; uniform vec3 uColor; uniform float uShin; uniform float uKs;
      varying vec3 vN; varying vec3 vP;
      void main() {
        vec3 N = normalize(vN);
        vec3 L = normalize(uLight);
        vec3 V = normalize(-vP);
        vec3 H = normalize(L + V);
        float ndl = max(dot(N, L), 0.0);
        float spec = pow(max(dot(N, H), 0.0), uShin);
        vec3 col = uColor * ndl * 0.85 + vec3(1.0) * spec * uKs + uColor * 0.05;
        gl_FragColor = vec4(col, 1.0);
      }`
  });
}

// ============================================================
// 实验六：纹理采样与程序化着色器
// ============================================================
const P6 = { wrap: 'Repeat', mip: true, aniso: 16, uvScale: 10.0, pattern: 'noise', time: 0, showNormal: true };
const M6 = {};

function buildMode6() {
  cvgl.style.display = 'none';
  cv3d.style.display = 'block';
  makeRenderer();
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1018);

  camera = stdCamera(new THREE.Vector3(0.5, 5.0, 3.4), new THREE.Vector3(0, 1.55, -3.0), 45);
  controls = new OrbitControls(camera, cv3d);
  controls.target.set(0, 0, -4.4);
  controls.enableDamping = true;
  controls.update();

  scene.add(new THREE.HemisphereLight(0x9fc4ff, 0x0d1420, 1.4));
  const dir = new THREE.DirectionalLight(0xffffff, 1.6);
  dir.position.set(2, 5, 3);
  scene.add(dir);

  // —— 程序化棋盘 + 数字纹理（对应项目里 Canvas 贴图的做法）——
  const tex = makeCheckerTexture(512);
  M6.tex = tex;

  // 沿地面远近铺开的三块平面：mipmap / 各向异性对照
  const mkPlane = (x, z, w, h, rotX, mat) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 1, 1), mat);
    m.position.set(x, 0.001, z);
    m.rotation.x = rotX;
    scene.add(m);
    return m;
  };

  const mkTexMat = (extra) => {
    const t = tex.clone();
    t.needsUpdate = true;
    t.wrapS = t.wrapT = P6.wrap === 'Repeat' ? THREE.RepeatWrapping : P6.wrap === 'Mirror' ? THREE.MirroredRepeatWrapping : THREE.ClampToEdgeWrapping;
    t.repeat.set(P6.uvScale, P6.uvScale);
    t.magFilter = THREE.LinearFilter;
    t.minFilter = P6.mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
    t.generateMipmaps = P6.mip;
    t.anisotropy = P6.aniso;
    t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.65, metalness: 0.05, ...extra });
  };

  M6.planeL = mkPlane(-1.55, -4.1, 2.5, 5.0, -Math.PI / 2, mkTexMat({}));
  M6.planeR = mkPlane(1.55, -4.1, 2.5, 5.0, -Math.PI / 2, mkTexMat({}));

  // —— 法线贴图对照：同一球体，开/关法线贴图 ——
  const nrm = makeNormalTexture(256);
  const gNormal = new THREE.Group();
  const sA = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 64, 48),
    new THREE.MeshStandardMaterial({ color: 0xb9c6d8, roughness: 0.35, metalness: 0.1 })
  );
  sA.position.set(-1.25, 0.78, 0.2);
  gNormal.add(sA);
  const sB = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 64, 48),
    new THREE.MeshStandardMaterial({
      color: 0xb9c6d8, roughness: 0.35, metalness: 0.1,
      normalMap: nrm, normalScale: new THREE.Vector2(1, 1)
    })
  );
  sB.position.set(1.25, 0.78, 0.2);
  gNormal.add(sB);
  scene.add(gNormal);
  M6.normalGroup = gNormal;

  // —— 程序化着色器平面：fBm 噪声 / SDF 图案 ——
  const shaderMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMode: { value: 0 },
      uResolution: { value: new THREE.Vector2(3.4, 2.0) }
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      precision highp float;
      uniform float uTime; uniform float uMode;
      uniform vec2 uResolution;
      varying vec2 vUv;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
        return v;
      }
      float sdBox(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }

      void main() {
        vec2 p = vUv - 0.5;
        p.x *= uResolution.x / uResolution.y;
        if (uMode < 0.5) {
          // 火焰：fBm 驱动的颜色与透明度
          vec2 q = vec2(p.x * 3.0, p.y * 3.0 - uTime * 0.9);
          float f = fbm(q + fbm(q * 1.7 + uTime * 0.2));
          float flame = smoothstep(0.45, 0.95, f + (0.55 - abs(p.x) * 1.6));
          vec3 col = mix(vec3(0.95, 0.25, 0.05), vec3(1.0, 0.85, 0.4), flame);
          col = mix(vec3(0.16, 0.10, 0.07), col, flame);
          gl_FragColor = vec4(col, 1.0);
        } else {
          // SDF：圆 + 方框的并/交，smoothstep 抗锯齿
          float d1 = length(p) - 0.28;
          float d2 = sdBox(p, vec2(0.26));
          float d = min(d1, d2);
          float edge = smoothstep(0.006, -0.006, d);
          float ring = smoothstep(0.02, 0.0, abs(d) - 0.012);
          vec3 col = mix(vec3(0.13, 0.19, 0.26), vec3(0.35, 0.95, 0.85), edge);
          col += ring * vec3(1.0, 0.8, 0.3);
          gl_FragColor = vec4(col, 1.0);
        }
      }`
  });
  const shaderPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.0), shaderMat);
  shaderPlane.position.set(0, 2.05, -2.9);
  shaderPlane.rotation.x = -0.18;
  scene.add(shaderPlane);
  // 描边框，确保平面边界在深色背景里清晰可辨
  const frame = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(3.4, 2.0)),
    new THREE.LineBasicMaterial({ color: 0x6fc3ff })
  );
  frame.position.copy(shaderPlane.position);
  frame.rotation.copy(shaderPlane.rotation);
  scene.add(frame);
  M6.shaderMat = shaderMat;

  applyMode6();

  modeObj = {
    title: '实验六 · 纹理采样与程序化着色器',
    frame(dt) {
      controls.update();
      if (P6.pattern === 'noise') M6.shaderMat.uniforms.uTime.value += dt;
      renderer.render(scene, camera);
    },
    hud() {
      const t = M6.planeL.material.map;
      const vramMB = (512 * 512 * 4 * 1.333) / (1024 * 1024);
      const rows = [
        { sec: '纹理参数（左 / 右两块地面共用）' },
        { k: '尺寸', v: '512 × 512 RGBA' },
        { k: 'wrapS/wrapT', v: P6.wrap, hi: true },
        { k: 'minFilter', v: P6.mip ? 'LinearMipmapLinear' : 'Linear（无 mip）', hi: true },
        { k: 'magFilter', v: 'Linear' },
        { k: 'anisotropy', v: `${P6.aniso}×` },
        { k: 'repeat', v: P6.uvScale.toFixed(1) },
        { k: '显存估算（含 mip 链）', v: `${vramMB.toFixed(2)} MB` },
        { sec: '法线贴图对照' },
        { k: '左球', v: '无 normalMap（仅几何法线）' },
        { k: '右球', v: 'normalMap + TBN（切线空间）' },
        { sec: '程序化着色器' },
        { k: '模式', v: P6.pattern === 'noise' ? 'fBm 火焰（5 层）' : 'SDF 圆 ∪ 方框' },
        { k: 'uniform uTime', v: M6.shaderMat.uniforms.uTime.value.toFixed(2) },
        { k: '帧时间', v: `${S.frameMs.toFixed(2)} ms` },
        { k: '渲染统计', v: `${renderer.info.render.calls} calls / ${renderer.info.render.triangles} tris` }
      ];
      return rows;
    }
  };
}

function makeCheckerTexture(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const n = 8;
  const cell = size / n;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      g.fillStyle = (x + y) % 2 === 0 ? '#1d2b3f' : '#d8e6f5';
      g.fillRect(x * cell, y * cell, cell, cell);
    }
  }
  g.strokeStyle = '#5fd6a0';
  g.lineWidth = 3;
  for (let i = 0; i <= n; i++) {
    g.beginPath(); g.moveTo(i * cell, 0); g.lineTo(i * cell, size); g.stroke();
    g.beginPath(); g.moveTo(0, i * cell); g.lineTo(size, i * cell); g.stroke();
  }
  g.fillStyle = '#ff7a59';
  g.font = 'bold 40px monospace';
  g.fillText('UV 0-8', 14, 52);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeNormalTexture(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size * 8, v = y / size * 8;
      const dx = Math.cos(u * Math.PI * 2) * 0.35;
      const dy = Math.cos(v * Math.PI * 2) * 0.35;
      const nz = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy));
      const i = (y * size + x) * 4;
      img.data[i] = (dx * 0.5 + 0.5) * 255;
      img.data[i + 1] = (dy * 0.5 + 0.5) * 255;
      img.data[i + 2] = (nz * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function applyMode6() {
  for (const [plane, mip, aniso] of [[M6.planeL, true, P6.aniso], [M6.planeR, false, 1]]) {
    const t = plane.material.map;
    t.wrapS = t.wrapT = P6.wrap === 'Repeat' ? THREE.RepeatWrapping : P6.wrap === 'Mirror' ? THREE.MirroredRepeatWrapping : THREE.ClampToEdgeWrapping;
    t.repeat.set(P6.uvScale, P6.uvScale);
    t.generateMipmaps = mip;
    t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
    t.anisotropy = aniso;
    t.needsUpdate = true;
  }
  if (M6.normalGroup) M6.normalGroup.visible = P6.showNormal;
  if (M6.shaderMat) M6.shaderMat.uniforms.uMode.value = P6.pattern === 'noise' ? 0 : 1;
}


// ============================================================
// 实验台核心：模式切换、渲染循环、自动化接口
// ============================================================

const MODES = {
  1: { name: '实验一 变换', build: buildMode1, apply: applyMode1, P: P1 },
  2: { name: '实验二 管线', build: buildMode2, apply: applyMode2, P: P2 },
  3: { name: '实验三 相机', build: buildMode3, apply: applyMode3, P: P3 },
  4: { name: '实验四 表示', build: buildMode4, apply: applyMode4, P: P4 },
  5: { name: '实验五 光照', build: buildMode5, apply: applyMode5, P: P5 },
  6: { name: '实验六 纹理', build: buildMode6, apply: applyMode6, P: P6 }
};

function applyMode2() {
  const gl = M2.gl;
  if (!gl) return;
  let fs = M2.fsSrc;
  if (P2.fault === 'type') fs = fs.replace('in vec3 vColor', 'in vec4 vColor').replace('vec4(vColor, uAlpha)', 'vColor');
  M2.prog = compileProgram(gl, M2.vsSrc, fs);
  if (P2.fault === 'count') P2.count = 30;
  else if (P2.count === 30) P2.count = 9;
}

function applyMode3() {
  if (!camera) return;
  camera.fov = P3.fov;
  camera.near = P3.near;
  camera.far = P3.far;
  camera.aspect = W() / H();
  camera.updateProjectionMatrix();
  updateOrthoFrustum();
  M3.ortho.updateProjectionMatrix();
  if (M3.helper) M3.helper.update();
  if (M3.raycaster) doPick3();
}

function applyMode5() {
  if (!renderer) return;
  const map = { ACES: THREE.ACESFilmicToneMapping, Reinhard: THREE.ReinhardToneMapping, Linear: THREE.NoToneMapping };
  const tm = map[P5.tonemap] || THREE.ACESFilmicToneMapping;
  if (renderer.toneMapping !== tm) {
    renderer.toneMapping = tm;
    // 色调映射写入材质着色器：切换后必须让材质重新编译
    scene?.traverse((o) => {
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((mm) => { mm.needsUpdate = true; });
      }
    });
  }
  renderer.toneMappingExposure = P5.exposure;
  if (scene) scene.environmentIntensity = P5.env;
  if (M5.key) M5.key.intensity = P5.light;
  if (M5.vecHelper) M5.vecHelper.visible = P5.showVectors;
}

function buildTabs() {
  for (const k of Object.keys(MODES)) {
    const b = document.createElement('button');
    b.textContent = MODES[k].name;
    b.onclick = () => setMode(Number(k));
    b.dataset.mode = k;
    tabsEl.appendChild(b);
  }
}

function setMode(n) {
  const m = MODES[n];
  if (!m) return;
  S.mode = n;
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.mode === String(n)));
  if (controls) { controls.dispose(); controls = null; }
  if (scene) {
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose?.();
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((mm) => { Object.values(mm).forEach((v) => v && v.isTexture && v.dispose?.()); mm.dispose?.(); });
      }
    });
    scene = null;
  }
  modeObj = null;
  m.build();
  const P = m.P;
  m.apply?.();
  if (modeObj) hudRows(modeObj.title, modeObj.hud());
}

function onResize() {
  if (cvgl) { cvgl.width = W(); cvgl.height = H(); }
  if (renderer) {
    renderer.setSize(W(), H(), false);
    if (camera && camera.isPerspectiveCamera) { camera.aspect = W() / H(); camera.updateProjectionMatrix(); }
  }
  if (S.mode === 3) applyMode3();
}

function loop() {
  rafId = requestAnimationFrame(loop);
  const now = performance.now();
  const dt = Math.min(0.06, (now - lastT) / 1000);
  lastT = now;
  S.frameMs = S.frameMs ? S.frameMs * 0.9 + dt * 1000 * 0.1 : dt * 1000;
  try {
    if (modeObj && modeObj.frame) modeObj.frame(dt);
  } catch (e) {
    window.__errs = window.__errs || [];
    window.__errs.push(String(e && e.stack || e));
  }
  if (modeObj && now - S.lastHud > 320) {
    S.lastHud = now;
    try { hudRows(modeObj.title, modeObj.hud()); } catch (e) { /* 保持上一帧面板 */ }
  }
}

window.addEventListener('resize', onResize);

// ---------------- 自动化接口 ----------------
window.__lab = {
  setMode(n) { setMode(Number(n)); return S.mode; },
  set(k, v) {
    const P = MODES[S.mode].P;
    P[k] = v;
    MODES[S.mode].apply?.();
    if (modeObj) hudRows(modeObj.title, modeObj.hud());
    return P[k];
  },
  setAll(obj) {
    const P = MODES[S.mode].P;
    Object.assign(P, obj);
    MODES[S.mode].apply?.();
    if (modeObj) hudRows(modeObj.title, modeObj.hud());
    return JSON.parse(JSON.stringify(P));
  },
  state() {
    return { mode: S.mode, frameMs: S.frameMs, params: JSON.parse(JSON.stringify(MODES[S.mode].P)) };
  },
  hud() { return hudBody.innerText; },
  pick(x, y) { P3.ndc = [x, y]; doPick3(); return M3.hit ? M3.hit.object.name : null; },
  pickPoint(wx, wy, wz) {
    const v = new THREE.Vector3(wx, wy, wz).project(P3.type === 'ortho' ? M3.ortho : camera);
    P3.ndc = [v.x, v.y];
    doPick3();
    return M3.hit ? { name: M3.hit.object.name, dist: M3.hit.distance, point: M3.hit.point.toArray(), face: M3.hit.faceIndex } : null;
  },
  camMove(pos, target) {
    if (!camera) return false;
    camera.position.set(pos[0], pos[1], pos[2]);
    if (target) { controls.target.set(target[0], target[1], target[2]); }
    camera.lookAt(controls ? controls.target : new THREE.Vector3());
    controls?.update();
    if (S.mode === 3) applyMode3();
    return true;
  },
  // 实测：同一像素区域在三种色调映射下的显示值（真实 gl.readPixels 采样，取 15×15 邻域最亮像素）
  measureTone() {
    if (S.mode !== 5) return null;
    const gl = renderer.getContext();
    const saved = [P5.tonemap, P5.exposure];
    const out = { note: '整帧 1600x900 实测：peak=球面高光最亮像素, clipped=RGB均>=250 的过曝像素数' };
    for (const tm of ['Linear', 'Reinhard', 'ACES']) {
      P5.tonemap = tm;
      applyMode5();
      renderer.render(scene, camera);
      const buf = new Uint8Array(W() * H() * 4);
      gl.readPixels(0, 0, W(), H(), gl.RGBA, gl.UNSIGNED_BYTE, buf);
      let clipped = 0, peak = [0, 0, 0], bl = -1;
      for (let i = 0; i < buf.length; i += 4) {
        const r = buf[i], g = buf[i + 1], b = buf[i + 2];
        if (Math.min(r, g, b) >= 250) clipped++;
        const l = r * 0.299 + g * 0.587 + b * 0.114;
        if (l > bl) { bl = l; peak = [r, g, b]; }
      }
      out[tm] = { peak, clipped };
    }
    P5.tonemap = saved[0];
    applyMode5();
    renderer.render(scene, camera);
    return out;
  },
  sampleRect(cx, cy, r) {  // cx/cy 为屏幕坐标（左上原点）
    const gl = renderer.getContext();
    const x0 = Math.max(0, Math.round(cx - r));
    const y0top = Math.max(0, Math.round(cy - r));
    const w = Math.min(W() - x0, 2 * r);
    const h = Math.min(H() - y0top, 2 * r);
    renderer.render(scene, camera);
    const buf = new Uint8Array(w * h * 4);
    gl.readPixels(x0, H() - y0top - h, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    let sum = [0, 0, 0], n = 0, bright = [0,0,0], bl = -1;
    for (let i = 0; i < buf.length; i += 4) {
      sum[0] += buf[i]; sum[1] += buf[i + 1]; sum[2] += buf[i + 2]; n++;
      const l = buf[i] * 0.299 + buf[i + 1] * 0.587 + buf[i + 2] * 0.114;
      if (l > bl) { bl = l; bright = [buf[i], buf[i + 1], buf[i + 2]]; }
    }
    return { avg: sum.map((v) => Math.round(v / n)), bright, n };
  },
  sampleRect(cx, cy, r) {  // cx/cy 为屏幕坐标（左上原点）
    const gl = renderer.getContext();
    const x0 = Math.max(0, Math.round(cx - r));
    const y0top = Math.max(0, Math.round(cy - r));
    const w = Math.min(W() - x0, 2 * r);
    const h = Math.min(H() - y0top, 2 * r);
    renderer.render(scene, camera);
    const buf = new Uint8Array(w * h * 4);
    gl.readPixels(x0, H() - y0top - h, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    let sum = [0, 0, 0], n = 0, bright = [0,0,0], bl = -1;
    for (let i = 0; i < buf.length; i += 4) {
      sum[0] += buf[i]; sum[1] += buf[i + 1]; sum[2] += buf[i + 2]; n++;
      const l = buf[i] * 0.299 + buf[i + 1] * 0.587 + buf[i + 2] * 0.114;
      if (l > bl) { bl = l; bright = [buf[i], buf[i + 1], buf[i + 2]]; }
    }
    return { avg: sum.map((v) => Math.round(v / n)), bright, n };
  },
  info() {
    return renderer ? {
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      programs: renderer.info.programs ? renderer.info.programs.length : 0
    } : null;
  },
  frameMs() { return S.frameMs; }
};

buildTabs();
const startMode = Number(new URLSearchParams(location.search).get('m') || 1);
cvgl.width = W(); cvgl.height = H();
setMode(startMode);
loop();
