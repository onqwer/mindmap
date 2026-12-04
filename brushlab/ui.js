'use strict';
/* ================= 브러시 실험실: 화면·입력 ================= */
const $ = id => document.getElementById(id);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ls = {get(k) { try { return JSON.parse(localStorage.getItem('bl:' + k)); } catch { return null; } }, set(k, v) { localStorage.setItem('bl:' + k, JSON.stringify(v)); }};
let toastT;
function toast(html) { const t = $('toast'); t.innerHTML = html; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1600); }

/* ---------- 브러시 기본값 ----------
   size: 지름(문서 픽셀) · opacity: 획 전체 불투명도 · flow: 자국 하나의 농도 · spacing: 자국 간격(지름 대비)
   hard: 가장자리 단단함 · shape: 끝 모양 질감 · grain: 종이 질감 세기 · mode: build(겹칠수록 진해짐)/wash(한 획 안에서는 일정)
   streamline: 손떨림 보정 · sizeP/opP: 압력이 크기·농도에 주는 영향 · tiltSize/tiltOp: 기울기 영향
   angle: dir(진행 방향)/fixed/azimuth(펜 방향)/random · aspect: 납작함 · jitter·scatter: 흔들림·흩뿌림 · taper: 시작 가늘게(px) */
const PRESETS = [
  {id: 'pencil', name: '연필', desc: '종이 결이 보이는 흑연, 눕히면 넓게', size: 7, min: 1, max: 40, opacity: 1, flow: 0.55, spacing: 0.12, hard: 0.6, shape: 'pencil', grain: 0.85, grainScale: 0.8, mode: 'build', streamline: 0.15, sizeP: 0.3, opP: 0.9, tiltSize: 2.6, tiltOp: 0.45, angle: 'azimuth', aspect: 0.55, jitter: 0, rotJ: 0.2, scatter: 0, taper: 0},
  {id: 'ink', name: '잉크 펜', desc: '압력에 따라 굵기가 크게 변함', size: 12, min: 1, max: 60, opacity: 1, flow: 1, spacing: 0.06, hard: 0.92, mode: 'build', streamline: 0.4, sizeP: 0.9, opP: 0, tiltSize: 0, tiltOp: 0, angle: 'dir', aspect: 1, jitter: 0, rotJ: 0, scatter: 0, taper: 26},
  {id: 'marker', name: '마커', desc: '납작한 촉, 한 획 안에서는 고른 농도', size: 26, min: 4, max: 90, opacity: 0.6, flow: 1, spacing: 0.05, hard: 0.85, mode: 'wash', streamline: 0.2, sizeP: 0.15, opP: 0.2, tiltSize: 0, tiltOp: 0, angle: 'fixed', angleV: 35, aspect: 0.42, jitter: 0, rotJ: 0, scatter: 0, taper: 0},
  {id: 'air', name: '에어브러시', desc: '부드럽게 뿌려지며 겹칠수록 진해짐', size: 140, min: 10, max: 500, opacity: 0.9, flow: 0.05, spacing: 0.06, hard: 0, mode: 'build', streamline: 0.1, sizeP: 0.1, opP: 0.9, tiltSize: 0, tiltOp: 0, angle: 'dir', aspect: 1, jitter: 0, rotJ: 0, scatter: 0, taper: 0},
  {id: 'water', name: '수채', desc: '가장자리가 진하게 마르는 물감', size: 70, min: 8, max: 300, opacity: 0.6, flow: 0.8, spacing: 0.07, hard: 0.15, grain: 0.55, grainScale: 2, wet: 0.85, mode: 'wash', streamline: 0.25, sizeP: 0.5, opP: 0.5, tiltSize: 0.6, tiltOp: 0, angle: 'dir', aspect: 1, jitter: 0.08, rotJ: 0, scatter: 0.03, taper: 0},
  {id: 'charcoal', name: '목탄', desc: '거칠고 덩어리진 질감', size: 30, min: 4, max: 140, opacity: 1, flow: 0.45, spacing: 0.1, hard: 0.5, shape: 'charcoal', grain: 0.75, grainScale: 1.2, mode: 'build', streamline: 0.1, sizeP: 0.5, opP: 0.8, tiltSize: 1.2, tiltOp: 0.3, angle: 'random', aspect: 1, jitter: 0.15, rotJ: 1, scatter: 0.08, taper: 0},
  {id: 'callig', name: '서예 붓', desc: '45° 납작한 붓끝, 방향 따라 굵기 변화', size: 22, min: 3, max: 100, opacity: 1, flow: 1, spacing: 0.035, hard: 0.95, mode: 'build', streamline: 0.45, sizeP: 0.7, opP: 0, tiltSize: 0, tiltOp: 0, angle: 'fixed', angleV: 45, aspect: 0.22, jitter: 0, rotJ: 0, scatter: 0, taper: 14},
  {id: 'smudge', name: '문지르기', desc: '그린 것을 끌어 번지게', size: 60, min: 5, max: 300, opacity: 1, flow: 1, spacing: 0.1, hard: 0.35, strength: 0.75, smudge: true, mode: 'build', streamline: 0.2, sizeP: 0.3, opP: 0.6, tiltSize: 0, tiltOp: 0, angle: 'dir', aspect: 1, jitter: 0, rotJ: 0, scatter: 0, taper: 0},
  {id: 'eraser', name: '지우개', desc: '부드러운 둥근 지우개', size: 40, min: 2, max: 400, opacity: 1, flow: 1, spacing: 0.06, hard: 0.7, eraser: true, mode: 'build', streamline: 0.1, sizeP: 0.4, opP: 0, tiltSize: 0, tiltOp: 0, angle: 'dir', aspect: 1, jitter: 0, rotJ: 0, scatter: 0, taper: 0},
];
const saved = ls.get('brushes') || {};
const brushes = PRESETS.map(p => ({...p, ...(saved[p.id] || {})}));
let brush = brushes.find(b => b.id === ls.get('brush')) || brushes[0];
const set = {gamma: 1, predict: true, stats: true, paper: '#ffffff', ...(ls.get('set') || {})};
let color = ls.get('color') || {h: 220, s: 0.85, v: 0.35};
const SWATCHES = ['#1d1d1f', '#5a5a5e', '#ffffff', '#c0392b', '#e8590c', '#f2c12e', '#2f9e44', '#0c8599', '#1c62d6', '#5f3dc4', '#c2255c', '#8d5524', '#f8d5c2', '#a5d8ff', '#b2f2bb', '#ffd8a8'];
function saveBrush() {
  const o = {};
  for (const b of brushes) { if (b.imp) continue; const p = PRESETS.find(x => x.id === b.id), d = {}; for (const k in b) if (b[k] !== p[k]) d[k] = b[k]; if (Object.keys(d).length) o[b.id] = d; }
  ls.set('brushes', o); ls.set('brush', brush.id);
  if (brush.imp) saveImported(brush);
}
/* ---------- 가져온 Procreate 브러시 ---------- */
const impRecs = new Map();
const PKEYS = ['name', 'size', 'min', 'max', 'opacity', 'flow', 'spacing', 'hard', 'mode', 'streamline', 'sizeP', 'opP', 'tiltSize', 'tiltOp', 'angle', 'angleV', 'aspect', 'jitter', 'rotJ', 'scatter', 'taper', 'grain', 'grainScale', 'wet', 'shapeInv', 'grainInv'];
function brushFromRec(rec) {
  return {...rec.params, id: rec.id, imp: true, desc: rec.src + (rec.missing?.length ? ` · ${rec.missing.join('·')} 이미지 없음` : ''),
    shape: rec.shape ? rec.id : undefined, grainTex: rec.grain ? rec.id : undefined, grainPx: rec.grain ? rec.grain.w : 256,
    thumbUrl: rec.thumb ? URL.createObjectURL(rec.thumb) : ''};
}
function uploadImpTex(b) {
  const rec = impRecs.get(b.id); if (!rec) return;
  if (rec.shape) eng.setShape(b.id, b.shapeInv ? invMask(rec.shape) : rec.shape);
  if (rec.grain) eng.setGrain(b.id, b.grainInv ? invMask(rec.grain) : rec.grain);
}
function registerImported(rec) {
  impRecs.set(rec.id, rec);
  const b = brushFromRec(rec); uploadImpTex(b);
  const i = brushes.findIndex(x => x.id === rec.id); if (i >= 0) brushes[i] = b; else brushes.push(b);
  return b;
}
let impSaveT;
function saveImported(b) {
  const rec = impRecs.get(b.id); if (!rec) return;
  for (const k of PKEYS) rec.params[k] = b[k];
  clearTimeout(impSaveT); impSaveT = setTimeout(() => idb('readwrite', s => s.put(rec), 'brushes').catch(() => {}), 500);
}
async function importFiles(files) {
  let added = [], fails = [];
  for (const f of files) {
    try {
      for (const rec of await importBrushFile(f)) { await idb('readwrite', s => s.put(rec), 'brushes'); added.push(registerImported(rec)); }
    } catch (e) { fails.push(`${f.name}: ${e.message}`); }
  }
  if (added.length) { brush = added[0]; brushChanged(); renderBrushList(); toast(`브러시 ${added.length}개를 가져왔어요 · 설정은 비슷하게 맞췄어요`); }
  if (fails.length) alert('가져오지 못한 파일\n' + fails.join('\n'));
}
async function deleteImported(id) {
  const b = brushes.find(x => x.id === id); if (!b || !confirm(`'${b.name}' 브러시를 지울까요?`)) return;
  await idb('readwrite', s => s.delete(id), 'brushes').catch(() => {});
  impRecs.delete(id); eng.dropTex(id); brushes.splice(brushes.indexOf(b), 1);
  if (brush === b) brush = brushes[0];
  brushChanged(); renderBrushList();
}
const hex2rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
function hsv2rgb({h, s, v}) { const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return [f(5), f(3), f(1)]; }
function rgb2hsv([r, g, b]) { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; } return {h, s: mx ? d / mx : 0, v: mx}; }
const rgbCss = c => `rgb(${c.map(v => Math.round(v * 255)).join(',')})`;

/* ---------- 엔진 준비 ---------- */
const cv = $('cv');
let eng, DPR = Math.min(window.devicePixelRatio || 1, 2);
try { eng = new BrushEngine(cv); } catch (e) { $('err').hidden = false; $('err').textContent = '시작할 수 없습니다: ' + e.message; throw e; }
let view = {s: 1, tx: 0, ty: 0};
let dirty = true, raf = 0;
// 그림판의 실제 화면 위치·크기로 좌표를 계산 (사파리 주소창 때문에 100vh와 보이는 높이가 다를 수 있음)
let cvRect = {left: 0, top: 0, width: 1, height: 1};
function sizeCanvas() { cvRect = cv.getBoundingClientRect(); cv.width = Math.round(cvRect.width * DPR); cv.height = Math.round(cvRect.height * DPR); }
const toPx = (cx, cy) => [(cx - cvRect.left) * cv.width / cvRect.width, (cy - cvRect.top) * cv.height / cvRect.height];
function fit() {
  sizeCanvas();
  const pad = 20 * DPR, s = Math.min((cv.width - pad * 2) / eng.W, (cv.height - pad * 2) / eng.H, 1);
  view = {s, tx: (cv.width - eng.W * s) / 2, ty: (cv.height - eng.H * s) / 2}; redraw();
}
window.addEventListener('resize', () => { fit(); });
const toDoc = (cx, cy) => { const [x, y] = toPx(cx, cy); return [(x - view.tx) / view.s, (y - view.ty) / view.s]; };
window.visualViewport?.addEventListener('resize', () => { const r = cv.getBoundingClientRect(); if (r.width !== cvRect.width || r.height !== cvRect.height) fit(); });
function redraw() { dirty = true; if (!raf) raf = requestAnimationFrame(frame); }

/* ---------- 획 만들기 ---------- */
let stroke = null;           // 그리는 중인 획
const queue = [];            // 아직 처리 안 한 펜 입력
const MAXD = 4096; const dabArr = new Float32Array(MAXD * 6), deltaArr = new Float32Array(MAXD * 2), prevArr = new Float32Array(512 * 6);
let dabN = 0, prevN = 0;
const stat = {samples: [], frames: [], dabs: 0, lat: 0};

function sampleOf(e) {
  const [x, y] = toDoc(e.clientX, e.clientY);
  let p = e.pointerType === 'pen' ? e.pressure : 0.5; if (e.pointerType === 'pen' && p === 0) p = 0.02;
  let alt = Math.PI / 2, az = 0;
  if (e.pointerType === 'pen') {
    if (typeof e.altitudeAngle === 'number') { alt = e.altitudeAngle; az = e.azimuthAngle || 0; }
    else if (e.tiltX || e.tiltY) { const tx = Math.tan(e.tiltX * Math.PI / 180), ty = Math.tan(e.tiltY * Math.PI / 180); az = Math.atan2(ty, tx); alt = Math.atan(1 / Math.hypot(tx, ty)); }
  }
  return {x, y, p, alt, az, t: e.timeStamp};
}
function pushDab(x, y, size, rot, alpha, aspect, dx, dy) {
  if (dabN >= MAXD) flushDabs();
  if (size < 1.5) { alpha *= size / 1.5; size = 1.5; }
  const o = dabN * 6; dabArr[o] = x; dabArr[o + 1] = y; dabArr[o + 2] = size; dabArr[o + 3] = rot; dabArr[o + 4] = clamp(alpha); dabArr[o + 5] = aspect;
  deltaArr[dabN * 2] = dx; deltaArr[dabN * 2 + 1] = dy; dabN++;
}
function flushDabs() {
  if (!dabN) return;
  if (stroke.b.smudge) eng.smudge(dabArr, deltaArr, dabN); else eng.dabs(dabArr, dabN);
  stat.dabs += dabN; dabN = 0;
}
// 한 점에서 자국 하나의 크기·농도·각도를 정함
function dabAt(st, pt, dir, out) {
  const b = st.b, P = Math.pow(clamp(pt.p), set.gamma), tilt = clamp(1 - pt.alt / (Math.PI / 2));
  let size = b.size * lerp(1, 0.12 + 0.88 * P, b.sizeP) * (1 + b.tiltSize * tilt * tilt);
  let alpha = b.flow * lerp(1, P, b.opP) * (1 - b.tiltOp * tilt);
  if (b.taper && st.dist < b.taper) size *= 0.2 + 0.8 * (st.dist / b.taper);
  if (b.jitter) size *= 1 + (Math.random() * 2 - 1) * b.jitter;
  let rot = b.angle === 'fixed' ? (b.angleV || 0) * Math.PI / 180 : b.angle === 'azimuth' ? pt.az : b.angle === 'random' ? Math.random() * Math.PI * 2 : dir;
  if (b.rotJ && b.angle !== 'random') rot += (Math.random() * 2 - 1) * b.rotJ;
  const aspect = b.angle === 'azimuth' ? lerp(1, b.aspect, tilt) : b.aspect;
  let x = pt.x, y = pt.y;
  if (b.scatter) { const s = (Math.random() * 2 - 1) * b.scatter * size; x += -Math.sin(dir) * s; y += Math.cos(dir) * s; }
  if (b.smudge) alpha = lerp(1, P, b.opP); // 문지르기: 압력이 세기에 영향
  const dx = st.lastDab ? x - st.lastDab[0] : 0, dy = st.lastDab ? y - st.lastDab[1] : 0;
  if (!out) st.lastDab = [x, y];
  out ? out(x, y, size, rot, alpha, aspect) : pushDab(x, y, size, rot, alpha, aspect, dx, dy);
  return size;
}
// 두 점 사이에 간격에 맞춰 자국을 찍음
function segment(st, a, b, out) {
  const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy);
  if (L < 1e-4) return;
  const dir = Math.atan2(dy, dx);
  let pos = 0;
  while (pos + st.rem <= L) {
    pos += st.rem; st.dist += st.rem;
    const u = pos / L;
    const pt = {x: a.x + dx * u, y: a.y + dy * u, p: lerp(a.p, b.p, u), alt: lerp(a.alt, b.alt, u), az: b.az};
    const sz = dabAt(st, pt, dir, out);
    st.rem = Math.max(0.6, st.b.spacing * sz);
  }
  st.rem -= L - pos; st.dist += L - pos;
}
/* 손떨림 보정: 속도에 따라 세기가 바뀌는 필터(One Euro).
   천천히 그릴 때는 떨림을 강하게 잡고, 빠르게 그릴 때는 거의 보정하지 않아 펜 끝을 바로 따라감 */
function feed(st, s) {
  if (!st.sm) {
    st.sm = {...s}; st.f = {x: s.x, y: s.y, dx: 0, dy: 0}; st.raws = [s]; st.raw = s;
    st.rem = 0; st.dist = 0; dabAt(st, s, 0); st.rem = Math.max(0.6, st.b.spacing * st.b.size * 0.5); return;
  }
  st.raw = s; st.raws.push(s); if (st.raws.length > 10) st.raws.shift();
  const dt = Math.max(0.001, (s.t - st.sm.t) / 1000); // 같은 시각에 온 점도 버리지 않음
  const sl = st.b.streamline, f = st.f;
  let nx = s.x, ny = s.y;
  if (sl > 0) {
    const al = cut => 1 / (1 + 1 / (2 * Math.PI * cut * dt));
    const ad = al(1); f.dx += ((s.x - f.x) / dt - f.dx) * ad; f.dy += ((s.y - f.y) / dt - f.dy) * ad;
    const cut = lerp(14, 0.8, sl) + lerp(0.03, 0.006, sl) * Math.hypot(f.dx, f.dy); // 문서 px/초
    const a = al(cut); f.x += (s.x - f.x) * a; f.y += (s.y - f.y) * a; nx = f.x; ny = f.y;
  } else { f.x = s.x; f.y = s.y; }
  const n = {x: nx, y: ny, p: st.sm.p + (s.p - st.sm.p) * Math.min(1, dt * 60), alt: st.sm.alt + (s.alt - st.sm.alt) * Math.min(1, dt * 40), az: s.az, t: s.t};
  segment(st, st.sm, n);
  st.sm = n;
}
function predict(st) { // 다음 프레임까지 펜이 갈 곳을 미리 그려 지연을 덜 느끼게
  prevN = 0;
  if (!st.sm || !st.raw || st.b.smudge || st.b.eraser) return null;
  const out = (x, y, size, rot, alpha, aspect) => {
    if (prevN >= 512) return; const o = prevN * 6;
    if (size < 1.5) { alpha *= size / 1.5; size = 1.5; }
    prevArr[o] = x; prevArr[o + 1] = y; prevArr[o + 2] = size; prevArr[o + 3] = rot; prevArr[o + 4] = clamp(alpha); prevArr[o + 5] = aspect; prevN++;
  };
  const tmp = {...st}, raw = st.raw;
  segment(tmp, st.sm, raw, out); // ① 보정된 선 끝 → 실제 펜 위치까지 이어 그림 (보정 때문에 생기는 틈 없앰)
  if (set.predict) { // ② 펜이 다음 화면까지 갈 곳을 미리 그림
    const old = st.raws.find(r => raw.t - r.t <= 40) || st.raws[0], dt = raw.t - old.t;
    if (dt > 4) {
      const LEAD = 30, vx = (raw.x - old.x) / dt, vy = (raw.y - old.y) / dt;
      let ex = vx * LEAD, ey = vy * LEAD; const L = Math.hypot(ex, ey), cap = 30 * DPR / view.s + st.b.size * 0.5;
      if (L > cap) { ex *= cap / L; ey *= cap / L; }
      if (L > 0.5) segment(tmp, raw, {...raw, x: raw.x + ex, y: raw.y + ey}, out);
    }
  }
  return prevN ? {arr: prevArr, n: prevN} : null;
}
function startStroke(e) {
  closePanels();
  stroke = {id: e.pointerId, b: brush, sm: null, rem: 0, dist: 0, lastDab: null, ending: false};
  eng.begin(brush, brush.eraser ? [0, 0, 0] : hsv2rgb(color));
  queue.push(sampleOf(e)); redraw();
}
function finishStroke() {
  const st = stroke; if (!st) return;
  for (const s of queue.splice(0)) feed(st, s);
  if (st.raw && st.sm) segment(st, st.sm, st.raw); // 보정으로 뒤처진 끝을 펜 위치까지 이어 줌
  flushDabs();
  stroke = null;
  if (eng.end()) autosave();
  redraw();
}

/* ---------- 매 프레임 ---------- */
function frame(now) {
  raf = 0;
  let pv = null;
  if (stroke) {
    const newest = queue.length ? queue[queue.length - 1].t : 0;
    for (const s of queue.splice(0)) feed(stroke, s);
    flushDabs();
    if (newest) stat.lat = performance.now() - newest;
    if (stroke.ending) finishStroke(); else pv = predict(stroke);
  }
  if (dirty || pv || stroke) {
    eng.composite(view, hex2rgb(set.paper), [0.11, 0.11, 0.118], pv);
    dirty = false;
    stat.frames.push(now);
  }
  if (set.stats) showStats(now);
}
function showStats(now) {
  const cut = now - 1000;
  while (stat.frames.length && stat.frames[0] < cut) stat.frames.shift();
  while (stat.samples.length && stat.samples[0] < performance.now() - 1000) stat.samples.shift();
  $('stats').hidden = false;
  $('stats').textContent = `펜 입력 ${stat.samples.length}회/초 · 화면 ${stat.frames.length}fps\n입력→그리기 ${stat.lat.toFixed(1)}ms · 자국 ${stat.dabs}개\n${eng.W}×${eng.H} · ${eng.format} · 실행취소 ${eng.undoS.length}단계`;
  if (stroke || stat.frames.length > 1) { if (!raf) raf = requestAnimationFrame(frame); }
}

/* ---------- 펜·손가락 ---------- */
const touches = new Map();
let gest = null, pressT = 0;
cv.addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch') { touchDown(e); return; }
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  e.preventDefault();
  try { cv.setPointerCapture(e.pointerId); } catch {}
  if (stroke) { stroke.ending = true; finishStroke(); }
  touches.clear(); gest = null; clearTimeout(pressT); // 손바닥이 먼저 닿았으면 무시
  startStroke(e);
});
cv.addEventListener('pointermove', e => {
  if (e.pointerType === 'touch') { touchMove(e); return; }
  if (e.pointerType === 'pen' || e.pointerType === 'mouse') showCursor(e);
  if (!stroke || e.pointerId !== stroke.id) return;
  const list = e.getCoalescedEvents?.() || [];
  for (const ce of (list.length ? list : [e])) { queue.push(sampleOf(ce)); stat.samples.push(performance.now()); }
  redraw();
});
const penUp = e => {
  if (e.pointerType === 'touch') { touchUp(e); return; }
  if (!stroke || e.pointerId !== stroke.id) return;
  stroke.ending = true; redraw();
};
cv.addEventListener('pointerup', penUp); cv.addEventListener('pointercancel', penUp);
cv.addEventListener('touchstart', e => e.preventDefault(), {passive: false});
for (const ev of ['gesturestart', 'gesturechange']) document.addEventListener(ev, e => e.preventDefault());
cv.addEventListener('wheel', e => { e.preventDefault(); if (e.ctrlKey) zoomAt(...toPx(e.clientX, e.clientY), Math.exp(-e.deltaY * 0.01)); else { view.tx -= e.deltaX * DPR; view.ty -= e.deltaY * DPR; } redraw(); }, {passive: false});
function zoomAt(cx, cy, f) { const s = clamp(view.s * f, 0.1, 8), wx = (cx - view.tx) / view.s, wy = (cy - view.ty) / view.s; view = {s, tx: cx - wx * s, ty: cy - wy * s}; }

function touchDown(e) {
  if (stroke) return; // 펜으로 그리는 중이면 손바닥으로 보고 무시
  touches.set(e.pointerId, {x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY});
  if (!gest) gest = {t0: performance.now(), max: 0, moved: false};
  gest.max = Math.max(gest.max, touches.size);
  clearTimeout(pressT);
  if (touches.size === 1) { const [x, y] = [e.clientX, e.clientY]; pressT = setTimeout(() => { if (gest && !gest.moved && touches.size === 1) { pickColor(x, y); gest.picked = true; } }, 450); }
  if (touches.size === 2) { const [a, b] = [...touches.values()]; const [mx, my] = toPx((a.x + b.x) / 2, (a.y + b.y) / 2); gest.pinch = {d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, s0: view.s, wx: (mx - view.tx) / view.s, wy: (my - view.ty) / view.s}; }
}
function touchMove(e) {
  const t = touches.get(e.pointerId); if (!t || !gest) return;
  t.x = e.clientX; t.y = e.clientY;
  if (Math.hypot(t.x - t.sx, t.y - t.sy) > 10) { gest.moved = true; clearTimeout(pressT); }
  if (touches.size === 2 && gest.pinch) {
    const [a, b] = [...touches.values()], g = gest.pinch;
    const s = clamp(g.s0 * Math.hypot(a.x - b.x, a.y - b.y) / g.d0, 0.1, 8), [mx, my] = toPx((a.x + b.x) / 2, (a.y + b.y) / 2);
    view = {s, tx: mx - g.wx * s, ty: my - g.wy * s}; redraw();
  }
}
function touchUp(e) {
  if (!touches.delete(e.pointerId) || !gest) return;
  if (touches.size) { if (touches.size < 2) gest.pinch = null; return; }
  clearTimeout(pressT);
  const quick = performance.now() - gest.t0 < 350;
  if (!gest.moved && quick && !gest.picked) { if (gest.max === 2) doUndo(); else if (gest.max === 3) doRedo(); }
  gest = null;
}
function pickColor(cx, cy) {
  const [x, y] = toDoc(cx, cy); if (x < 0 || y < 0 || x >= eng.W || y >= eng.H) return;
  const p = eng.readPixel(x, y), paper = hex2rgb(set.paper);
  const rgb = [0, 1, 2].map(i => clamp(p[i] + paper[i] * (1 - p[3])));
  color = rgb2hsv(rgb); colorChanged();
  toast(`<i style="width:22px;height:22px;border-radius:50%;background:${rgbCss(rgb)};border:2px solid #fff"></i>색을 가져왔어요`);
}
function showCursor(e) { // 브러시 크기 미리보기 (마우스·펜 위치)
  const c = $('cursor'), d = brush.size * view.s / DPR;
  c.style.width = c.style.height = d + 'px'; c.style.transform = `translate(${e.clientX - d / 2}px,${e.clientY - d / 2}px)`;
  c.style.opacity = e.pointerType === 'mouse' ? 0.8 : 0;
}

/* ---------- 실행 취소 · 저장 ---------- */
function doUndo() { if (stroke) return; if (eng.undo()) { toast('실행 취소'); redraw(); autosave(); } }
function doRedo() { if (stroke) return; if (eng.redo()) { toast('다시 실행'); redraw(); autosave(); } }
$('undoB').onclick = doUndo; $('redoB').onclick = doRedo;
document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? doRedo() : doUndo(); } });
let dbp;
const db = () => dbp ||= new Promise((res, rej) => {
  const r = indexedDB.open('brushlab', 2);
  r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('doc')) d.createObjectStore('doc'); if (!d.objectStoreNames.contains('brushes')) d.createObjectStore('brushes', {keyPath: 'id'}); };
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
async function idb(mode, fn, store = 'doc') { const d = await db(); return new Promise((res, rej) => { const t = d.transaction(store, mode), q = fn(t.objectStore(store)); t.oncomplete = () => res(q?.result); t.onerror = () => rej(t.error); }); }
let saveT;
function autosave() { clearTimeout(saveT); saveT = setTimeout(saveNow, 2500); }
async function saveNow() {
  if (stroke) { autosave(); return; }
  const c = eng.toCanvas(hex2rgb(set.paper));
  const blob = await new Promise(r => c.toBlob(r, 'image/png'));
  await idb('readwrite', s => s.put({w: eng.W, h: eng.H, blob}, 'cur')).catch(() => {});
}
$('saveB').onclick = async () => {
  const c = eng.toCanvas(hex2rgb(set.paper)), blob = await new Promise(r => c.toBlob(r, 'image/png'));
  const d = new Date(), name = `brushlab-${d.getMonth() + 1}${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}.png`;
  const file = new File([blob], name, {type: 'image/png'});
  if ('ontouchend' in document && navigator.canShare?.({files: [file]})) { try { await navigator.share({files: [file]}); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};
document.addEventListener('visibilitychange', () => { if (document.hidden && saveT) { clearTimeout(saveT); saveNow(); } });

/* ---------- 왼쪽 세로 막대: 크기 · 불투명도 ---------- */
function vslider(el, get, setv, label) {
  const upd = () => { const v = get(); el.querySelector('i').style.height = `calc(${v * 100}% - ${v * 6}px)`; el.querySelector('b').style.bottom = `calc(${v * 100}% - ${v * 26}px)`; };
  let drag = false;
  const at = e => { const r = el.getBoundingClientRect(); setv(clamp(1 - (e.clientY - r.top) / r.height)); upd(); toast(label()); };
  el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); drag = true; try { el.setPointerCapture(e.pointerId); } catch {} at(e); });
  el.addEventListener('pointermove', e => { if (drag) at(e); });
  el.addEventListener('pointerup', () => { drag = false; saveBrush(); });
  el.addEventListener('pointercancel', () => { drag = false; });
  return upd;
}
const sizeToT = b => Math.log(b.size / b.min) / Math.log(b.max / b.min), tToSize = (b, t) => Math.round(b.min * Math.pow(b.max / b.min, t) * 10) / 10;
const updSize = vslider($('sizeS'), () => clamp(sizeToT(brush)), t => { brush.size = tToSize(brush, t); }, () => `크기 ${brush.size}px`);
const updOp = vslider($('opS'), () => brush.smudge ? brush.strength : brush.opacity, t => { if (brush.smudge) brush.strength = Math.round(t * 100) / 100; else brush.opacity = Math.round(Math.max(0.02, t) * 100) / 100; }, () => brush.smudge ? `세기 ${Math.round(brush.strength * 100)}%` : `불투명도 ${Math.round(brush.opacity * 100)}%`);

/* ---------- 패널 ---------- */
function closePanels() { for (const p of ['brushP', 'colorP', 'setP']) $(p).hidden = true; for (const b of ['brushB', 'setB']) $(b).classList.remove('on'); }
function togglePanel(id, btn) { const open = $(id).hidden; closePanels(); if (open) { $(id).hidden = false; btn?.classList.add('on'); } }
$('brushB').onclick = () => { renderBrushList(); togglePanel('brushP', $('brushB')); };
$('colorB').onclick = () => { togglePanel('colorP'); drawSV(); };
$('setB').onclick = () => { renderSettings(); togglePanel('setP', $('setB')); };
$('fitB').onclick = fit;
const escH = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
function renderBrushList() {
  const card = b => `<button data-b="${b.id}" class="${b === brush ? 'on' : ''}${b.imp ? ' imp' : ''}">${b.thumbUrl ? `<img src="${b.thumbUrl}" alt="">` : ''}<b>${escH(b.name)}</b><small>${escH(b.desc)}</small>${b.imp ? `<span class="del" data-del="${b.id}" title="지우기">✕</span>` : ''}</button>`;
  const imp = brushes.filter(b => b.imp);
  $('blist').innerHTML = brushes.filter(b => !b.imp).map(card).join('')
    + `<div class="bsub">가져온 브러시${imp.length ? ` · ${imp.length}개` : ''}</div>` + imp.map(card).join('')
    + `<button class="impB" id="impB">＋ Procreate 브러시 가져오기<small>.brush · .brushset 파일 (여러 개 선택 가능)</small></button>`;
}
$('blist').onclick = e => {
  const d = e.target.closest('[data-del]'); if (d) { e.stopPropagation(); deleteImported(d.dataset.del); return; }
  if (e.target.closest('#impB')) { $('impFile').click(); return; }
  const t = e.target.closest('[data-b]'); if (!t) return; brush = brushes.find(b => b.id === t.dataset.b); brushChanged(); renderBrushList();
};
$('impFile').onchange = e => { const fs = [...e.target.files]; e.target.value = ''; if (fs.length) importFiles(fs); };
function brushChanged() { $('brushB').textContent = brush.name; updSize(); updOp(); saveBrush(); }

// 브러시 세부 설정
const BSET = [
  ['streamline', '손떨림 보정', 0, 1, 0.01, v => Math.round(v * 100) + '%'],
  ['sizeP', '압력→굵기', 0, 1, 0.01, v => Math.round(v * 100) + '%'],
  ['opP', '압력→농도', 0, 1, 0.01, v => Math.round(v * 100) + '%'],
  ['tiltSize', '기울기→굵기', 0, 3, 0.05, v => v.toFixed(2)],
  ['tiltOp', '기울기→옅게', 0, 1, 0.01, v => Math.round(v * 100) + '%'],
  ['flow', '흐름(자국 농도)', 0.01, 1, 0.01, v => Math.round(v * 100) + '%'],
  ['spacing', '자국 간격', 0.01, 0.5, 0.005, v => Math.round(v * 100) + '%'],
  ['hard', '가장자리 단단함', 0, 1, 0.01, v => Math.round(v * 100) + '%'],
  ['grain', '종이 질감', 0, 1, 0.01, v => Math.round(v * 100) + '%'],
  ['jitter', '크기 흔들림', 0, 0.6, 0.01, v => Math.round(v * 100) + '%'],
  ['scatter', '흩뿌림', 0, 0.6, 0.01, v => Math.round(v * 100) + '%'],
  ['taper', '시작 가늘게', 0, 80, 1, v => v + 'px'],
];
function renderSettings() {
  $('setH').textContent = `브러시 설정 · ${brush.name}`;
  $('bset').innerHTML = BSET.map(([k, l, a, b, st]) => `<div class="row"><label>${l}</label><input type="range" data-k="${k}" min="${a}" max="${b}" step="${st}" value="${brush[k] ?? 0}"><output>${BSET.find(x => x[0] === k)[5](brush[k] ?? 0)}</output></div>`).join('')
    + `<div class="row"><label>겹침 방식</label><select data-k="mode" style="flex:1;font:inherit;background:#1c1c1e;color:#fff;border-radius:8px;padding:6px"><option value="build"${brush.mode === 'build' ? ' selected' : ''}>겹칠수록 진하게</option><option value="wash"${brush.mode === 'wash' ? ' selected' : ''}>한 획 안에서는 고르게</option></select></div>`
    + (brush.imp ? impSettingsHTML(brush) : '');
  $('gamma').value = set.gamma; $('gammaV').textContent = set.gamma.toFixed(2);
  $('predict').checked = set.predict; $('statsOn').checked = set.stats; $('paper').value = set.paper;
  $('info').textContent = `그림 ${eng.W}×${eng.H}px · 저장 형식 ${eng.format}${eng.half ? ' (부드러운 농도 단계)' : ''} · 두 손가락 탭: 실행 취소 · 세 손가락 탭: 다시 실행 · 두 손가락 벌리기: 확대`;
}
function impSettingsHTML(b) {
  const rec = impRecs.get(b.id); if (!rec) return '';
  const keys = Object.entries(rec.keys || {});
  return `<div class="row"><label>모양 반전</label><input type="checkbox" data-k="shapeInv"${b.shapeInv ? ' checked' : ''}${rec.shape ? '' : ' disabled'}> <span style="color:var(--mut);font-size:12px">${rec.shape ? '붓 끝이 네모로 찍히면 켜기' : '모양 이미지 없음'}</span></div>`
    + `<div class="row"><label>질감 반전</label><input type="checkbox" data-k="grainInv"${b.grainInv ? ' checked' : ''}${rec.grain ? '' : ' disabled'}> <span style="color:var(--mut);font-size:12px">${rec.grain ? '질감이 거꾸로 보이면 켜기' : '질감 이미지 없음'}</span></div>`
    + `<details class="raw"><summary>원본 설정값 ${keys.length}개 보기</summary><div>${keys.map(([k, v]) => `<code>${escH(k)}</code> ${escH(typeof v === 'number' ? +v.toFixed(4) : v)}`).join('<br>')}</div></details>`;
}
$('bset').addEventListener('input', e => {
  const k = e.target.dataset.k; if (!k) return;
  if (k === 'shapeInv' || k === 'grainInv') { brush[k] = e.target.checked; uploadImpTex(brush); saveBrush(); return; }
  brush[k] = k === 'mode' ? e.target.value : +e.target.value;
  const o = e.target.parentElement.querySelector('output'); if (o) o.textContent = BSET.find(x => x[0] === k)[5](brush[k]);
  saveBrush();
});
$('bReset').onclick = () => {
  if (brush.imp) { const rec = impRecs.get(brush.id); Object.assign(brush, rec.defaults); uploadImpTex(brush); }
  else { const p = PRESETS.find(x => x.id === brush.id); for (const k of Object.keys(brush)) delete brush[k]; Object.assign(brush, p); }
  brushChanged(); renderSettings(); toast('기본값으로 되돌렸어요');
};
$('gamma').oninput = e => { set.gamma = +e.target.value; $('gammaV').textContent = set.gamma.toFixed(2); ls.set('set', set); };
$('predict').onchange = e => { set.predict = e.target.checked; ls.set('set', set); };
$('statsOn').onchange = e => { set.stats = e.target.checked; ls.set('set', set); $('stats').hidden = !set.stats; };
$('paper').oninput = e => { set.paper = e.target.value; ls.set('set', set); redraw(); };
$('clearB').onclick = () => { if (!confirm('그림을 모두 지울까요? (실행 취소로 되돌릴 수 있어요)')) return; eng.clearAll(); closePanels(); redraw(); autosave(); };

// 색 고르기
const svCv = $('svCv'), svCtx = svCv.getContext('2d');
function drawSV() {
  const w = svCv.width, h = svCv.height;
  svCtx.fillStyle = rgbCss(hsv2rgb({h: color.h, s: 1, v: 1})); svCtx.fillRect(0, 0, w, h);
  let g = svCtx.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#fff'); g.addColorStop(1, '#fff0'); svCtx.fillStyle = g; svCtx.fillRect(0, 0, w, h);
  g = svCtx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0000'); g.addColorStop(1, '#000'); svCtx.fillStyle = g; svCtx.fillRect(0, 0, w, h);
  const k = $('svK'); k.style.left = color.s * 100 + '%'; k.style.top = (1 - color.v) * 100 + '%'; k.style.background = rgbCss(hsv2rgb(color));
  const hk = $('hueK'); hk.style.left = color.h / 360 * 100 + '%'; hk.style.background = rgbCss(hsv2rgb({h: color.h, s: 1, v: 1}));
}
function colorChanged() { $('colorB').style.background = rgbCss(hsv2rgb(color)); ls.set('color', color); if (!$('colorP').hidden) drawSV(); }
function dragArea(el, fn) {
  let on = false; const at = e => { const r = el.getBoundingClientRect(); fn(clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height)); };
  el.addEventListener('pointerdown', e => { e.preventDefault(); on = true; try { el.setPointerCapture(e.pointerId); } catch {} at(e); });
  el.addEventListener('pointermove', e => { if (on) at(e); });
  el.addEventListener('pointerup', () => { on = false; }); el.addEventListener('pointercancel', () => { on = false; });
}
dragArea($('svBox'), (x, y) => { color.s = x; color.v = 1 - y; colorChanged(); });
dragArea($('hueBar'), x => { color.h = x * 359.9; colorChanged(); });
$('sws').innerHTML = SWATCHES.map(c => `<button data-c="${c}" style="background:${c}"></button>`).join('');
$('sws').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; color = rgb2hsv(hex2rgb(b.dataset.c)); colorChanged(); };
cv.addEventListener('pointerdown', () => closePanels(), true);

/* ---------- 시작 ---------- */
(async () => {
  const doc = await idb('readonly', s => s.get('cur')).catch(() => null);
  sizeCanvas(); let W = cv.width, H = cv.height;
  if (doc?.w) { W = doc.w; H = doc.h; }
  eng.setDoc(W, H);
  if (doc?.blob) {
    try { const bmp = await createImageBitmap(doc.blob); eng.loadImage(bmp); } catch { /* 저장본을 못 읽으면 빈 그림 */ }
  }
  try { for (const rec of await idb('readonly', s => s.getAll(), 'brushes')) registerImported(rec); } catch { /* 가져온 브러시 없음 */ }
  brush = brushes.find(b => b.id === ls.get('brush')) || brush;
  brushChanged(); colorChanged(); $('stats').hidden = !set.stats;
  fit();
  if (!ls.get('seen')) { toast('애플펜슬로 그려 보세요 · 두 손가락 탭 = 실행 취소'); ls.set('seen', 1); }
})();
