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
  renderer.toneMapping = map[P5.tonemap] || THREE.ACESFilmicToneMapping;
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
  camMove(pos, target) {
    if (!camera) return false;
    camera.position.set(pos[0], pos[1], pos[2]);
    if (target) { controls.target.set(target[0], target[1], target[2]); }
    camera.lookAt(controls ? controls.target : new THREE.Vector3());
    controls?.update();
    if (S.mode === 3) applyMode3();
    return true;
  },
  // 实测：同一像素在三种色调映射下的显示值（真实 gl.readPixels 采样）
  measureTone() {
    if (S.mode !== 5) return null;
    const gl = renderer.getContext();
    const saved = [P5.tonemap, P5.exposure];
    const px = new Uint8Array(4);
    const out = {};
    const pt = M5.pbrBall.position.clone().project(camera);
    const x = Math.round((pt.x * 0.5 + 0.5) * W());
    const y = Math.round((pt.y * 0.5 + 0.5) * H());
    for (const tm of ['Linear', 'Reinhard', 'ACES']) {
      P5.tonemap = tm;
      applyMode5();
      renderer.render(scene, camera);
      gl.readPixels(x, H() - y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      out[tm] = [px[0], px[1], px[2]];
    }
    P5.tonemap = saved[0];
    applyMode5();
    renderer.render(scene, camera);
    return out;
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
