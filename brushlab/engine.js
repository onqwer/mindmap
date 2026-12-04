'use strict';
/* ================= 브러시 엔진 (WebGL2) =================
   획을 따라 붓 자국(dab)을 GPU로 촘촘히 찍는다.
   - stroke 버퍼: 한 획 동안의 덮임 정도를 모아 두고, 획이 끝나면 layer에 합친다(겹침 방식: 쌓기/최대치).
   - 문지르기: 자국마다 바로 앞 위치의 색을 끌어와 layer에 직접 섞는다.
   - 실행 취소: 획이 바뀐 영역만 전/후로 복사해 둔다. */

const VS_DAB = `#version 300 es
layout(location=0) in vec2 a_corner;
layout(location=1) in vec2 a_pos;
layout(location=2) in vec4 a_p; // size, rot, alpha, aspect
uniform mat3 u_m;
out vec2 v_uv; out vec2 v_doc; out float v_alpha; out float v_size;
void main(){
  float c = cos(a_p.y), s = sin(a_p.y);
  vec2 q = a_corner * vec2(a_p.x * 0.5, a_p.x * 0.5 * a_p.w);
  vec2 p = a_pos + vec2(c * q.x - s * q.y, s * q.x + c * q.y);
  v_uv = a_corner; v_doc = p; v_alpha = a_p.z; v_size = a_p.x * min(1.0, a_p.w);
  gl_Position = vec4((u_m * vec3(p, 1.0)).xy, 0.0, 1.0);
}`;
const FS_COVER = `#version 300 es
precision highp float;
in vec2 v_uv; in vec2 v_doc; in float v_alpha; in float v_size;
uniform sampler2D u_shape; uniform int u_useShape; uniform float u_hard;
uniform sampler2D u_grain; uniform float u_grainAmt; uniform float u_grainScale; uniform float u_wet;
out vec4 o;
float cover(){
  float d = length(v_uv);
  if (u_useShape == 0 && d >= 1.0) return 0.0;
  float aa = min(1.0, 2.5 / max(v_size, 1.0));
  float a = (u_useShape == 1) ? texture(u_shape, v_uv * 0.5 + 0.5).r   // 가져온 모양은 사각형 전체를 씀
                              : 1.0 - smoothstep(min(u_hard, 1.0 - aa), 1.0, d);
  if (u_wet > 0.0) a = min(1.0, a * mix(1.0, 0.55 + 0.9 * smoothstep(0.45, 0.92, d), u_wet));
  if (u_grainAmt > 0.0) {
    float g = texture(u_grain, v_doc / u_grainScale).r;
    a *= mix(1.0, clamp((g - 0.5) * 2.4 + 0.55, 0.0, 1.0), u_grainAmt);
  }
  return a * v_alpha;
}
`;
const FS_DAB = FS_COVER + `
uniform vec4 u_tint;
void main(){ float a = cover(); if (a <= 0.0) discard; o = u_tint * a; }`;
const FS_SMUDGE = FS_COVER + `
uniform sampler2D u_src; uniform vec2 u_delta; uniform float u_str; uniform vec2 u_doc;
void main(){
  float a = cover() * u_str; if (a <= 0.0) discard;
  vec2 uv  = vec2(v_doc.x / u_doc.x, 1.0 - v_doc.y / u_doc.y);
  vec2 uv2 = vec2((v_doc.x - u_delta.x) / u_doc.x, 1.0 - (v_doc.y - u_delta.y) / u_doc.y);
  o = mix(texture(u_src, uv), texture(u_src, uv2), a);
}`;
const VS_QUAD = `#version 300 es
layout(location=0) in vec2 a_corner;
uniform mat3 u_m; uniform vec2 u_doc;
out vec2 v_tex;
void main(){
  vec2 t = a_corner * 0.5 + 0.5;
  v_tex = vec2(t.x, 1.0 - t.y);
  gl_Position = vec4((u_m * vec3(t * u_doc, 1.0)).xy, 0.0, 1.0);
}`;
const FS_COMP = `#version 300 es
precision highp float;
in vec2 v_tex;
uniform sampler2D u_layer; uniform sampler2D u_stroke;
uniform int u_mode; uniform int u_out; uniform vec3 u_color; uniform float u_op; uniform vec3 u_paper;
out vec4 o;
void main(){
  if (u_out == 1) { // 획을 layer에 합칠 때: 미리 곱한 색을 내보내고 혼합은 GPU 블렌딩으로
    float a = texture(u_stroke, v_tex).a * u_op;
    o = (u_mode == 2) ? vec4(0.0, 0.0, 0.0, a) : vec4(u_color * a, a);
    return;
  }
  vec4 L = texture(u_layer, v_tex);
  if (u_mode != 0) {
    float a = texture(u_stroke, v_tex).a * u_op;
    L = (u_mode == 2) ? L * (1.0 - a) : vec4(u_color * a, a) + L * (1.0 - a);
  }
  o = vec4(L.rgb + u_paper * (1.0 - L.a), 1.0);
}`;

/* ---------- 질감 만들기 ---------- */
function tileNoise(n, seed) { // 이어 붙여도 이음새가 없는 잡음
  let s = seed || 1; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const out = new Float32Array(n * n);
  let wsum = 0;
  for (const [cell, w] of [[64, 0.5], [32, 0.6], [16, 0.8], [8, 1], [4, 1.1], [2, 0.9], [1, 0.6]]) {
    const g = n / cell, lat = new Float32Array(g * g).map(rnd);
    const at = (i, j) => lat[((j % g + g) % g) * g + ((i % g + g) % g)];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const fx = x / cell, fy = y / cell, i = Math.floor(fx), j = Math.floor(fy);
      let u = fx - i, v = fy - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
      const a = at(i, j) + (at(i + 1, j) - at(i, j)) * u, b = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * u;
      out[y * n + x] += (a + (b - a) * v) * w;
    }
    wsum += w;
  }
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < out.length; i++) { out[i] /= wsum; lo = Math.min(lo, out[i]); hi = Math.max(hi, out[i]); }
  const u8 = new Uint8Array(n * n);
  for (let i = 0; i < out.length; i++) u8[i] = Math.round((out[i] - lo) / (hi - lo) * 255);
  return u8;
}
function shapeTex(kind, n = 128) {
  let s = kind === 'pencil' ? 7 : 13; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const a = new Float32Array(n * n);
  if (kind === 'pencil') { // 흑연 알갱이가 박힌 둥근 끝
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dx = (x + 0.5) / n * 2 - 1, dy = (y + 0.5) / n * 2 - 1, d = Math.hypot(dx, dy);
      if (d < 1) a[y * n + x] = (1 - Math.max(0, (d - 0.55) / 0.45) ** 1.5) * (rnd() < 0.62 ? 0.55 + rnd() * 0.45 : rnd() * 0.25);
    }
  } else { // 목탄: 덩어리진 거친 끝
    for (let k = 0; k < 70; k++) {
      const r = 0.08 + rnd() * 0.22, ang = rnd() * Math.PI * 2, dist = Math.sqrt(rnd()) * (0.85 - r);
      const cx = Math.cos(ang) * dist, cy = Math.sin(ang) * dist, str = 0.3 + rnd() * 0.7;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const dx = (x + 0.5) / n * 2 - 1 - cx, dy = (y + 0.5) / n * 2 - 1 - cy, d = Math.hypot(dx, dy) / r;
        if (d < 1) a[y * n + x] = Math.max(a[y * n + x], str * (1 - d * d));
      }
    }
    for (let i = 0; i < a.length; i++) a[i] *= 0.6 + rnd() * 0.4;
  }
  const u8 = new Uint8Array(n * n); for (let i = 0; i < a.length; i++) u8[i] = Math.round(Math.min(1, a[i]) * 255);
  return u8;
}

/* ---------- 엔진 ---------- */
class BrushEngine {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', {alpha: false, antialias: false, depth: false, stencil: false, desynchronized: true, powerPreference: 'high-performance'});
    if (!gl) throw new Error('이 브라우저는 WebGL2를 지원하지 않습니다');
    this.gl = gl; this.cv = canvas;
    this.half = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    this.P = {dab: this.prog(VS_DAB, FS_DAB), smudge: this.prog(VS_DAB, FS_SMUDGE), comp: this.prog(VS_QUAD, FS_COMP)};
    // 사각형 꼭짓점
    this.quadBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.quadVao = gl.createVertexArray(); gl.bindVertexArray(this.quadVao);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    // 자국(인스턴스) 데이터: x, y, size, rot, alpha, aspect
    this.instBuf = gl.createBuffer(); this.instCap = 0;
    this.dabVao = gl.createVertexArray(); gl.bindVertexArray(this.dabVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf);
    gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2);
    gl.vertexAttribDivisor(1, 1); gl.vertexAttribDivisor(2, 1);
    this.setInstOffset(0);
    gl.bindVertexArray(null);
    // 질감
    this.grain = this.texR8(tileNoise(256, 3), 256, 256, true);
    this.grains = {};
    this.shapes = {pencil: this.texR8(shapeTex('pencil'), 128, 128, false), charcoal: this.texR8(shapeTex('charcoal'), 128, 128, false)};
    this.undoS = []; this.redoS = []; this.undoBytes = 0;
    this.active = null;
  }
  prog(vs, fs) {
    const gl = this.gl, mk = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
    return {p, u};
  }
  texR8(data, w, h, repeat) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return t;
  }
  target(w, h, forceRGBA8) {
    const gl = this.gl, t = gl.createTexture(), half = this.half && !forceRGBA8;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, half ? gl.RGBA16F : gl.RGBA8, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      gl.deleteFramebuffer(fb); gl.deleteTexture(t);
      if (half) { this.half = false; return this.target(w, h); }
      throw new Error('그림판 메모리를 만들지 못했습니다');
    }
    return {t, fb, w, h};
  }
  // 가져온 브러시의 모양·질감 (밝을수록 물감이 묻음)
  setShape(id, m) { if (this.shapes[id]) this.gl.deleteTexture(this.shapes[id]); this.shapes[id] = this.texR8(m.data, m.w, m.h, false); }
  setGrain(id, m) { if (this.grains[id]) this.gl.deleteTexture(this.grains[id]); this.grains[id] = this.texR8(m.data, m.w, m.h, true); }
  dropTex(id) { for (const M of [this.shapes, this.grains]) if (M[id]) { this.gl.deleteTexture(M[id]); delete M[id]; } }
  drop(tg) { if (!tg) return; this.gl.deleteFramebuffer(tg.fb); this.gl.deleteTexture(tg.t); }
  clearTarget(tg) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, tg.fb); gl.viewport(0, 0, tg.w, tg.h); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
  setDoc(W, H) {
    for (const k of ['layer', 'stroke', 'pre', 'tmp']) this.drop(this[k]);
    this.clearHistory();
    this.W = W; this.H = H;
    this.layer = this.target(W, H); this.stroke = this.target(W, H); this.pre = this.target(W, H); this.tmp = this.target(W, H);
    for (const k of ['layer', 'stroke', 'pre', 'tmp']) this.clearTarget(this[k]);
  }
  get format() { return this.half ? 'RGBA16F' : 'RGBA8'; }
  fboMat() { return new Float32Array([2 / this.W, 0, 0, 0, -2 / this.H, 0, -1, 1, 1]); }
  screenMat(v) { const cw = this.cv.width, ch = this.cv.height; return new Float32Array([2 * v.s / cw, 0, 0, 0, -2 * v.s / ch, 0, 2 * v.tx / cw - 1, 1 - 2 * v.ty / ch, 1]); }
  // 문서 좌표(위가 0)의 영역을 다른 대상에 복사
  blitRegion(src, sx, sy, dst, dx, dy, w, h) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, src.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dst.fb);
    const sfy = src.h - sy - h, dfy = dst.h - dy - h;
    gl.blitFramebuffer(sx, sfy, sx + w, sfy + h, dx, dfy, dx + w, dfy + h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
  }
  setInstOffset(i) {
    const gl = this.gl, B = 24;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, B, i * B);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, B, i * B + 8);
  }
  upload(data) {
    const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf);
    if (data.byteLength > this.instCap) { this.instCap = Math.max(data.byteLength, this.instCap * 2, 24 * 256); gl.bufferData(gl.ARRAY_BUFFER, this.instCap, gl.DYNAMIC_DRAW); }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
  }
  shapeUniforms(P, b) {
    const gl = this.gl;
    const sh = b.shape && this.shapes[b.shape];
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sh || this.shapes.pencil); gl.uniform1i(P.u.u_shape, 0);
    gl.uniform1i(P.u.u_useShape, sh ? 1 : 0);
    gl.uniform1f(P.u.u_hard, b.hard ?? 0.8);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, (b.grainTex && this.grains[b.grainTex]) || this.grain); gl.uniform1i(P.u.u_grain, 1);
    gl.uniform1f(P.u.u_grainAmt, b.grain || 0); gl.uniform1f(P.u.u_grainScale, (b.grainPx || 256) * (b.grainScale || 1));
    gl.uniform1f(P.u.u_wet, b.wet || 0);
  }

  /* ----- 획 ----- */
  begin(brush, rgb) {
    this.blitRegion(this.layer, 0, 0, this.pre, 0, 0, this.W, this.H); // 실행 취소용 획 전 상태
    if (!brush.smudge) this.clearTarget(this.stroke);
    this.active = {brush, rgb, box: [Infinity, Infinity, -Infinity, -Infinity]};
  }
  grow(x, y, r) { const b = this.active.box; b[0] = Math.min(b[0], x - r); b[1] = Math.min(b[1], y - r); b[2] = Math.max(b[2], x + r); b[3] = Math.max(b[3], y + r); }
  dabs(arr, n) { // arr: Float32Array(n*6)
    if (!n || !this.active) return;
    const gl = this.gl, b = this.active.brush;
    for (let i = 0; i < n; i++) this.grow(arr[i * 6], arr[i * 6 + 1], arr[i * 6 + 2] * 0.5 * Math.max(1, arr[i * 6 + 5]) + 2);
    this.upload(arr.subarray(0, n * 6));
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.stroke.fb); gl.viewport(0, 0, this.W, this.H);
    const P = this.P.dab; gl.useProgram(P.p);
    gl.uniformMatrix3fv(P.u.u_m, false, this.fboMat()); this.shapeUniforms(P, b); gl.uniform4f(P.u.u_tint, 1, 1, 1, 1);
    gl.enable(gl.BLEND);
    if (b.mode === 'wash') { gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); }
    else { gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
    gl.bindVertexArray(this.dabVao); this.setInstOffset(0);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD);
  }
  smudge(arr, deltas, n) { // 자국마다 바로 뒤 색을 끌어와 섞음
    if (!n || !this.active) return;
    const gl = this.gl, b = this.active.brush, W = this.W, H = this.H;
    this.upload(arr.subarray(0, n * 6));
    const P = this.P.smudge; gl.useProgram(P.p);
    gl.uniformMatrix3fv(P.u.u_m, false, this.fboMat()); this.shapeUniforms(P, b);
    gl.uniform2f(P.u.u_doc, W, H);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.tmp.t); gl.uniform1i(P.u.u_src, 2);
    gl.disable(gl.BLEND); gl.bindVertexArray(this.dabVao);
    for (let i = 0; i < n; i++) {
      const x = arr[i * 6], y = arr[i * 6 + 1], r = arr[i * 6 + 2] * 0.5 * Math.max(1, arr[i * 6 + 5]) + 2;
      const dx = deltas[i * 2], dy = deltas[i * 2 + 1], m = r + Math.hypot(dx, dy) + 2;
      const x0 = Math.max(0, Math.floor(x - m)), y0 = Math.max(0, Math.floor(y - m)), x1 = Math.min(W, Math.ceil(x + m)), y1 = Math.min(H, Math.ceil(y + m));
      if (x1 <= x0 || y1 <= y0) continue;
      this.grow(x, y, r);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null);
      this.blitRegion(this.layer, x0, y0, this.tmp, x0, y0, x1 - x0, y1 - y0);
      gl.bindTexture(gl.TEXTURE_2D, this.tmp.t);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.layer.fb); gl.viewport(0, 0, W, H);
      gl.uniform2f(P.u.u_delta, dx, dy); gl.uniform1f(P.u.u_str, b.strength ?? 0.8);
      this.setInstOffset(i);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1);
    }
    gl.bindVertexArray(null);
  }
  end() {
    const a = this.active; if (!a) return false;
    this.active = null;
    const bx = a.box; if (!isFinite(bx[0])) return false;
    const x = Math.max(0, Math.floor(bx[0])), y = Math.max(0, Math.floor(bx[1])), w = Math.min(this.W, Math.ceil(bx[2])) - x, h = Math.min(this.H, Math.ceil(bx[3])) - y;
    if (w <= 0 || h <= 0) return false;
    if (!a.brush.smudge) { // 획 버퍼를 layer에 합침
      const gl = this.gl, P = this.P.comp;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.layer.fb); gl.viewport(0, 0, this.W, this.H);
      gl.enable(gl.SCISSOR_TEST); gl.scissor(x, this.H - y - h, w, h);
      gl.useProgram(P.p); gl.uniformMatrix3fv(P.u.u_m, false, this.fboMat()); gl.uniform2f(P.u.u_doc, this.W, this.H);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.layer.t); gl.uniform1i(P.u.u_layer, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.stroke.t); gl.uniform1i(P.u.u_stroke, 1);
      gl.uniform1i(P.u.u_out, 1); gl.uniform1i(P.u.u_mode, a.brush.eraser ? 2 : 1);
      gl.uniform3f(P.u.u_color, ...a.rgb); gl.uniform1f(P.u.u_op, a.brush.opacity);
      gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD);
      gl.blendFunc(a.brush.eraser ? gl.ZERO : gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null); // 쓰는 대상을 동시에 읽지 않게
      gl.bindVertexArray(this.quadVao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindVertexArray(null);
      gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
    }
    this.pushUndo(x, y, w, h);
    return true;
  }

  /* ----- 실행 취소 ----- */
  pushUndo(x, y, w, h) {
    const before = this.target(w, h), after = this.target(w, h);
    this.blitRegion(this.pre, x, y, before, 0, 0, w, h);
    this.blitRegion(this.layer, x, y, after, 0, 0, w, h);
    this.undoS.push({x, y, w, h, before, after});
    this.undoBytes += w * h * (this.half ? 8 : 4) * 2;
    for (const e of this.redoS) { this.drop(e.before); this.drop(e.after); this.undoBytes -= e.w * e.h * (this.half ? 8 : 4) * 2; }
    this.redoS = [];
    const LIMIT = 320e6; // 아이패드 사파리 메모리 여유를 위해 약 320MB까지만 보관
    while (this.undoS.length > 1 && (this.undoBytes > LIMIT || this.undoS.length > 80)) {
      const e = this.undoS.shift(); this.drop(e.before); this.drop(e.after); this.undoBytes -= e.w * e.h * (this.half ? 8 : 4) * 2;
    }
  }
  undo() { const e = this.undoS.pop(); if (!e) return false; this.blitRegion(e.before, 0, 0, this.layer, e.x, e.y, e.w, e.h); this.redoS.push(e); return true; }
  redo() { const e = this.redoS.pop(); if (!e) return false; this.blitRegion(e.after, 0, 0, this.layer, e.x, e.y, e.w, e.h); this.undoS.push(e); return true; }
  clearHistory() { for (const e of [...this.undoS, ...this.redoS]) { this.drop(e.before); this.drop(e.after); } this.undoS = []; this.redoS = []; this.undoBytes = 0; }
  clearAll() { this.blitRegion(this.layer, 0, 0, this.pre, 0, 0, this.W, this.H); this.clearTarget(this.layer); this.pushUndo(0, 0, this.W, this.H); }

  /* ----- 화면에 그리기 ----- */
  composite(view, paper, bg, preview) {
    const gl = this.gl, a = this.active;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.cv.width, this.cv.height);
    gl.clearColor(bg[0], bg[1], bg[2], 1); gl.clear(gl.COLOR_BUFFER_BIT);
    const P = this.P.comp, m = this.screenMat(view);
    gl.useProgram(P.p); gl.uniformMatrix3fv(P.u.u_m, false, m); gl.uniform2f(P.u.u_doc, this.W, this.H);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.layer.t); gl.uniform1i(P.u.u_layer, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.stroke.t); gl.uniform1i(P.u.u_stroke, 1);
    gl.uniform1i(P.u.u_out, 0);
    gl.uniform1i(P.u.u_mode, a && !a.brush.smudge ? (a.brush.eraser ? 2 : 1) : 0);
    gl.uniform3f(P.u.u_color, ...(a ? a.rgb : [0, 0, 0])); gl.uniform1f(P.u.u_op, a ? a.brush.opacity : 1);
    gl.uniform3f(P.u.u_paper, ...paper);
    gl.bindVertexArray(this.quadVao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindVertexArray(null);
    if (preview && preview.n && a && !a.brush.smudge && !a.brush.eraser) { // 예측 선: 화면에만 잠깐 그림
      const D = this.P.dab; gl.useProgram(D.p); gl.uniformMatrix3fv(D.u.u_m, false, m); this.shapeUniforms(D, a.brush);
      const op = a.brush.opacity; gl.uniform4f(D.u.u_tint, a.rgb[0] * op, a.rgb[1] * op, a.rgb[2] * op, op);
      this.upload(preview.arr.subarray(0, preview.n * 6));
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(this.dabVao); this.setInstOffset(0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, preview.n);
      gl.bindVertexArray(null); gl.disable(gl.BLEND);
    }
  }

  /* ----- 색 읽기 · 내보내기 · 불러오기 ----- */
  readPixel(x, y) { // 미리 곱한 색 0~1
    const gl = this.gl; x = Math.max(0, Math.min(this.W - 1, Math.floor(x))); y = Math.max(0, Math.min(this.H - 1, Math.floor(y)));
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.layer.fb);
    let px;
    if (this.half) { px = new Float32Array(4); gl.readPixels(x, this.H - 1 - y, 1, 1, gl.RGBA, gl.FLOAT, px); }
    else { const u = new Uint8Array(4); gl.readPixels(x, this.H - 1 - y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, u); px = [...u].map(v => v / 255); }
    return px;
  }
  toCanvas(paper) {
    const gl = this.gl, W = this.W, H = this.H, tg = this.target(W, H, true), P = this.P.comp;
    gl.bindFramebuffer(gl.FRAMEBUFFER, tg.fb); gl.viewport(0, 0, W, H);
    gl.useProgram(P.p); gl.uniformMatrix3fv(P.u.u_m, false, this.fboMat()); gl.uniform2f(P.u.u_doc, W, H);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.layer.t); gl.uniform1i(P.u.u_layer, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.stroke.t); gl.uniform1i(P.u.u_stroke, 1);
    gl.uniform1i(P.u.u_out, 0); gl.uniform1i(P.u.u_mode, 0); gl.uniform3f(P.u.u_paper, ...paper);
    gl.bindVertexArray(this.quadVao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindVertexArray(null);
    const px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    this.drop(tg);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d'), img = ctx.createImageData(W, H), row = W * 4;
    for (let y = 0; y < H; y++) img.data.set(px.subarray((H - 1 - y) * row, (H - y) * row), y * row); // 위아래 뒤집기
    ctx.putImageData(img, 0, 0);
    return c;
  }
  loadImage(src) { // 이미지·캔버스를 layer로
    const gl = this.gl, c = document.createElement('canvas'); c.width = this.W; c.height = this.H;
    c.getContext('2d').drawImage(src, 0, 0, this.W, this.H);
    gl.bindTexture(gl.TEXTURE_2D, this.layer.t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, this.half ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, c);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  }
}
