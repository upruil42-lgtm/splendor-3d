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
const P5 = { exposure: 1.0, tonemap: 'ACES', light: 3.0, env: 1.0, showVectors: false, models: 'compare' };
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
  const fill = new THREE.PointLight(0x6fa8ff, 12, 18, 2);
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
        { k: '点光', v: '12 cd / 距离 18 / decay 2' },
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
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#8fb6e8');
  grad.addColorStop(0.45, '#dfe9f5');
  grad.addColorStop(0.52, '#3b4658');
  grad.addColorStop(1, '#0c1119');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 256);
  // 三个高亮“灯箱”，给金属球提供形状明确的反射
  const blob = (x, y, r, col) => {
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, col);
    rg.addColorStop(0.4, col.replace('1)', '0.55)'));
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };
  blob(120, 60, 90, 'rgba(255,255,255,1)');
  blob(360, 40, 70, 'rgba(255,214,150,1)');
  blob(260, 150, 120, 'rgba(120,180,255,1)');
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
const P6 = { wrap: 'Repeat', mip: true, aniso: 16, uvScale: 6.0, pattern: 'noise', time: 0, showNormal: true };
const M6 = {};

function buildMode6() {
  cvgl.style.display = 'none';
  cv3d.style.display = 'block';
  makeRenderer();
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1018);

  camera = stdCamera(new THREE.Vector3(0, 3.2, 1.2), new THREE.Vector3(0, 0.0, -4.4), 45);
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

  M6.planeL = mkPlane(-1.6, -4.2, 2.6, 5.2, -Math.PI / 2, mkTexMat({}));
  M6.planeR = mkPlane(1.6, -4.2, 2.6, 5.2, -Math.PI / 2, mkTexMat({}));

  // —— 法线贴图对照：同一球体，开/关法线贴图 ——
  const nrm = makeNormalTexture(256);
  const gNormal = new THREE.Group();
  const sA = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 64, 48),
    new THREE.MeshStandardMaterial({ color: 0xb9c6d8, roughness: 0.35, metalness: 0.1 })
  );
  sA.position.set(-1.3, 0.85, 0);
  gNormal.add(sA);
  const sB = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 64, 48),
    new THREE.MeshStandardMaterial({
      color: 0xb9c6d8, roughness: 0.35, metalness: 0.1,
      normalMap: nrm, normalScale: new THREE.Vector2(1, 1)
    })
  );
  sB.position.set(1.3, 0.85, 0);
  gNormal.add(sB);
  scene.add(gNormal);
  M6.normalGroup = gNormal;

  // —— 程序化着色器平面：fBm 噪声 / SDF 图案 ——
  const shaderMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMode: { value: 0 },
      uResolution: { value: new THREE.Vector2(2.6, 1.6) }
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
          col = mix(vec3(0.05, 0.06, 0.09), col, flame);
          gl_FragColor = vec4(col, 1.0);
        } else {
          // SDF：圆 + 方框的并/交，用 fwidth 抗锯齿
          float d1 = length(p) - 0.28;
          float d2 = sdBox(p, vec2(0.26));
          float d = min(d1, d2);
          float edge = smoothstep(0.006, -0.006, d - 0.0);
          float ring = smoothstep(0.01 + fwidth(d) * 2.0, 0.0, abs(d) - 0.012);
          vec3 col = mix(vec3(0.06, 0.09, 0.13), vec3(0.35, 0.95, 0.85), edge);
          col += ring * vec3(1.0, 0.8, 0.3);
          gl_FragColor = vec4(col, 1.0);
        }
      }`
  });
  const shaderPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6), shaderMat);
  shaderPlane.position.set(0, 1.9, -2.4);
  scene.add(shaderPlane);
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
