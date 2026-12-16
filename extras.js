'use strict';
/* ================= Miro 분석에서 가져온 기능 =================
   미니맵(MinimapApp) · 찾기(FindApp) · 여러 개 선택과 정렬(AlignObjectApp)
   · 프레젠테이션(PresentationModeApp) · 화면 밖 요소 숨김/축소 표시(LOD) · 명령 팔레트(CommandsApp)
   app.js·board.js의 함수(render, applyView 등)를 감싸서 덧붙인다. */

const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- 공통: 요소 상자(세계 좌표) ---------- */
function elemBox(id) {
  const it = cur.items[id];
  if (it) { const s = sz.get(id) || {w: it.w, h: it.h || 40}; return {x0: it.x, y0: it.y, x1: it.x + s.w, y1: it.y + s.h}; }
  const n = cur.nodes[id], s = sz.get(id), el = els.get(id);
  if (!n || !s || !el || el.hidden) return null;
  return {x0: n.x - s.w / 2, y0: n.y - s.h / 2, x1: n.x + s.w / 2, y1: n.y + s.h / 2};
}
const unionBox = boxes => boxes.filter(Boolean).reduce((a, b) => a ? {x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1)} : {...b}, null);
function viewportWorld() {
  const r = stage.getBoundingClientRect();
  return {x0: -view.x / view.k, y0: -view.y / view.k, x1: (r.width - view.x) / view.k, y1: (r.height - view.y) / view.k};
}

/* ---------- 부드러운 화면 이동 ---------- */
let flyRaf = 0;
function viewFor(b, opt = {}) {
  const r = stage.getBoundingClientRect();
  const L = opt.left ?? 70, T = opt.top ?? TOP, M = opt.margin ?? 60;
  const W = r.width - L - M, H = r.height - T - M;
  const bw = Math.max(1, b.x1 - b.x0), bh = Math.max(1, b.y1 - b.y0);
  const k = opt.k ?? Math.max(0.15, Math.min(opt.maxK ?? 1.6, W / bw, H / bh));
  return {k, x: L + (r.width - L) / 2 - (b.x0 + b.x1) / 2 * k, y: T + (r.height - T) / 2 - (b.y0 + b.y1) / 2 * k};
}
function flyTo(target, ms = 380) {
  cancelAnimationFrame(flyRaf);
  if (reduceMotion() || ms <= 0) { view = {...target}; applyView(); return Promise.resolve(); }
  const from = {...view}, t0 = performance.now();
  // 확대 배율은 로그 공간에서 보간해야 자연스럽다
  const lk0 = Math.log(from.k), lk1 = Math.log(target.k);
  return new Promise(res => {
    const step = now => {
      const t = Math.min(1, (now - t0) / ms), e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const k = Math.exp(lk0 + (lk1 - lk0) * e);
      // 화면 가운데가 가리키는 세계 좌표를 보간
      const r = stage.getBoundingClientRect(), cx = r.width / 2, cy = r.height / 2;
      const wx0 = (cx - from.x) / from.k, wy0 = (cy - from.y) / from.k, wx1 = (cx - target.x) / target.k, wy1 = (cy - target.y) / target.k;
      const wx = wx0 + (wx1 - wx0) * e, wy = wy0 + (wy1 - wy0) * e;
      view = {k, x: cx - wx * k, y: cy - wy * k}; applyView();
      if (t < 1) flyRaf = requestAnimationFrame(step); else { view = {...target}; applyView(); res(); }
    };
    flyRaf = requestAnimationFrame(step);
  });
}

/* ---------- 함수 감싸기: 그릴 때마다 덧붙은 기능도 갱신 ---------- */
let extraRaf = 0;
function extrasSoon() {
  if (extraRaf) return;
  extraRaf = requestAnimationFrame(() => { extraRaf = 0; if (!cur || $('editor').hidden) return; cullAndLod(); autoMini(); drawMini(); bigMapHint(); });
}
{
  const _render = render, _applyView = applyView, _select = select;
  render = function () { _render(); if (cur) { drawAnchorInk(); paintMulti(); paintPins(); layersSoon(); extrasSoon(); penDockUI(); } };
  applyView = function () {
    _applyView();
    // 점 격자 바탕이 화면과 함께 움직이고 커지게 (너무 촘촘하면 간격을 두 배로)
    let g = 24 * view.k; while (g < 12) g *= 2;
    stage.style.backgroundSize = `${r1(g)}px ${r1(g)}px`;
    stage.style.backgroundPosition = `${r1(view.x % g)}px ${r1(view.y % g)}px`;
    extrasSoon();
  };
  select = function (id) { if (msel.size && id) clearMulti(true); _select(id); };
}
window.addEventListener('resize', extrasSoon);

/* ================= 1. 화면 밖 요소 숨김 + 축소 표시(LOD) ================= */
const LOD_K = 0.35;
function cullAndLod() {
  const v = viewportWorld(), m = 200 / view.k; // 가장자리 여유
  const out = b => b.x1 < v.x0 - m || b.x0 > v.x1 + m || b.y1 < v.y0 - m || b.y0 > v.y1 + m;
  for (const [id, el] of els) {
    if (el.hidden) continue;
    const b = elemBox(id), off = !!b && out(b) && editing !== id;
    if (el.classList.contains('off') !== off) el.classList.toggle('off', off);
  }
  for (const [id, el] of ielS) {
    const b = elemBox(id);
    // 섹션·프레임 제목은 상자 위로 튀어나오므로 여유를 더 둔다
    const off = !!b && out({...b, y0: b.y0 - 40}) && editing !== id;
    if (el.classList.contains('off') !== off) el.classList.toggle('off', off);
  }
  $('editor').classList.toggle('lod', view.k < LOD_K);
}

/* ================= 2. 미니맵 ================= */
const mini = document.createElement('div');
mini.id = 'minimap';
mini.innerHTML = '<canvas></canvas><button class="mmx" title="미니맵 닫기">✕</button>';
$('editor').appendChild(mini);
const miniCv = mini.querySelector('canvas');
// v3.25 M4: 사용자가 직접 켜거나 끄기 전에는 자동 — 지도가 한 화면을 넘으면 미니맵이 나타남
let miniAuto = ls.get('mini') == null, miniOn = miniAuto ? false : ls.get('mini'), miniMap = null;
function setMini(on) { miniOn = on; miniAuto = false; ls.set('mini', on); mini.hidden = !on; if (on) drawMini(); }
mini.hidden = !miniOn;
function autoMini() {
  if (!miniAuto || !cur) return;
  const c = bounds(), v = viewportWorld();
  const over = !!c && (c.x0 < v.x0 || c.x1 > v.x1 || c.y0 < v.y0 + TOP / view.k || c.y1 > v.y1);
  if (over !== miniOn) { miniOn = over; mini.hidden = !over; }
}
// v3.25 M4: 가지(주제)가 150개를 넘으면 지도마다 한 번 새 지도로 나누기를 권함
function bigMapHint() {
  if (!cur || Object.keys(cur.nodes).length <= 150) return;
  const seen = ls.get('bigHint') || []; if (seen.includes(cur.id) || $('bigHint')) return;
  ls.set('bigHint', [...seen, cur.id].slice(-200));
  const h = document.createElement('div'); h.id = 'bigHint'; h.setAttribute('role', 'status');
  h.innerHTML = '<span>주제가 150개를 넘었어요. 큰 가지를 새 지도로 나누면 더 가볍게 볼 수 있어요.</span><button type="button">닫기</button>';
  h.querySelector('button').onclick = () => h.remove();
  $('editor').appendChild(h);
}
window.addEventListener('hashchange', () => $('bigHint')?.remove());
mini.querySelector('.mmx').onclick = () => setMini(false);
function drawMini() {
  if (!miniOn || !cur) return;
  const W = miniCv.clientWidth || 200, H = miniCv.clientHeight || 130, dpr = devicePixelRatio || 1;
  if (miniCv.width !== W * dpr || miniCv.height !== H * dpr) { miniCv.width = W * dpr; miniCv.height = H * dpr; }
  const ctx = miniCv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
  const content = bounds(), vp = viewportWorld();
  const all = unionBox([content, vp]);
  const pad = 8, bw = all.x1 - all.x0, bh = all.y1 - all.y0;
  const k = Math.min((W - pad * 2) / bw, (H - pad * 2) / bh);
  const ox = pad + ((W - pad * 2) - bw * k) / 2 - all.x0 * k, oy = pad + ((H - pad * 2) - bh * k) / 2 - all.y0 * k;
  miniMap = {k, ox, oy};
  const R = (b, fill, stroke) => { const x = b.x0 * k + ox, y = b.y0 * k + oy, w = Math.max(1.5, (b.x1 - b.x0) * k), h = Math.max(1.5, (b.y1 - b.y0) * k); if (fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.strokeRect(x + .5, y + .5, w - 1, h - 1); } };
  for (const it of Object.values(cur.items).sort((a, b) => isBack(b) - isBack(a))) {
    const b = elemBox(it.id); if (!b) continue;
    R(b, isBack(it) ? (it.k === 'section' ? (it.c || '#f1f3f5') : '#ffffff') : it.k === 'sticky' ? it.c : it.k === 'shape' ? it.c : '#dee2e6', isBack(it) ? '#ced4da' : null);
  }
  for (const id of els.keys()) {
    const b = elemBox(id); if (!b) continue;
    R(b, id === cur.root ? (cur.nodes[id].c || ROOTC()) : (INF.get(id)?.col || '#868e96'));
  }
  // 보이는 영역
  ctx.fillStyle = '#1c62d61a'; ctx.strokeStyle = '#1c62d6'; ctx.lineWidth = 1.5;
  const x = vp.x0 * k + ox, y = vp.y0 * k + oy, w = (vp.x1 - vp.x0) * k, h = (vp.y1 - vp.y0) * k;
  ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h);
}
{
  let drag = false;
  const go = e => {
    if (!miniMap) return;
    const r = miniCv.getBoundingClientRect(), wx = (e.clientX - r.left - miniMap.ox) / miniMap.k, wy = (e.clientY - r.top - miniMap.oy) / miniMap.k;
    const s = stage.getBoundingClientRect();
    view.x = s.width / 2 - wx * view.k; view.y = s.height / 2 - wy * view.k; applyView();
  };
  miniCv.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); drag = true; try { miniCv.setPointerCapture(e.pointerId); } catch {} go(e); });
  miniCv.addEventListener('pointermove', e => { if (drag) go(e); });
  const up = () => { if (drag) { drag = false; saveViewSoon(); } };
  miniCv.addEventListener('pointerup', up); miniCv.addEventListener('pointercancel', up);
}

/* ================= 3. 찾기 ================= */
const findBox = document.createElement('div');
findBox.id = 'findBox'; findBox.hidden = true;
findBox.innerHTML = '<input id="findIn" type="search" placeholder="주제·메모·표 내용 찾기" autocomplete="off"><span id="findCnt"></span><button id="findPrev" title="이전 (Shift+Enter)">‹</button><button id="findNext" title="다음 (Enter)">›</button><button id="findX" title="닫기 (Esc)">✕</button>';
$('editor').appendChild(findBox);
let findRes = [], findI = -1;
const norm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ');
function textOfItem(it) { return [it.t, it.u, ...(it.cells || []).flat()].filter(Boolean).join(' '); }
function runFind() {
  const q = norm($('findIn').value).trim();
  findRes = [];
  if (q) {
    for (const n of Object.values(cur.nodes)) if (norm(n.t + ' ' + (n.note || '')).includes(q)) findRes.push(n.id);
    for (const it of Object.values(cur.items)) if (norm(textOfItem(it) + ' ' + (it.note || '')).includes(q)) findRes.push(it.id);
    // 화면 순서(위→아래, 왼쪽→오른쪽)
    const pos = id => cur.nodes[id] ? [cur.nodes[id].y, cur.nodes[id].x] : [cur.items[id].y, cur.items[id].x];
    findRes.sort((a, b) => { const A = pos(a), B = pos(b); return Math.abs(A[0] - B[0]) > 40 ? A[0] - B[0] : A[1] - B[1]; });
  }
  findI = findRes.length ? 0 : -1;
  showFindCount(q);
  if (findI >= 0) goToElem(findRes[0]);
}
function showFindCount(q) { $('findCnt').textContent = !q ? '' : findRes.length ? `${findI + 1} / ${findRes.length}` : '없음'; }
function stepFind(d) { if (!findRes.length) return; findI = (findI + d + findRes.length) % findRes.length; showFindCount(true); goToElem(findRes[findI]); }
function goToElem(id) {
  const n = cur.nodes[id];
  if (n) { // 접힌 가지 안에 있으면 펼친다
    let p = n.p, opened = false;
    while (p && cur.nodes[p]) { if (cur.nodes[p].f) { cur.nodes[p].f = false; opened = true; } p = cur.nodes[p].p; }
    if (opened) { render(); save(); }
  }
  select(id);
  const b = elemBox(id); if (!b) return;
  const k = Math.max(view.k, 0.8);
  flyTo(viewFor(b, {k})).then(saveViewSoon);
}
function openFind() {
  if (!cur) return; closePalette(); finishEdit(true);
  findBox.hidden = false; const i = $('findIn'); i.focus(); i.select();
  if (i.value) runFind();
}
function closeFind() { findBox.hidden = true; $('findIn').blur(); }
let findT;
$('findIn').addEventListener('input', () => { clearTimeout(findT); findT = setTimeout(runFind, 150); });
$('findIn').addEventListener('keydown', e => {
  if (e.isComposing || e.keyCode === 229) return;
  if (e.key === 'Enter') { e.preventDefault(); clearTimeout(findT); if (!findRes.length || norm($('findIn').value).trim() && findI < 0) runFind(); else stepFind(e.shiftKey ? -1 : 1); }
  else if (e.key === 'Escape') { e.preventDefault(); closeFind(); }
  e.stopPropagation();
});
$('findPrev').onclick = () => stepFind(-1);
$('findNext').onclick = () => stepFind(1);
$('findX').onclick = closeFind;

/* ================= 4. 여러 개 선택 + 정렬 ================= */
const msel = new Set();
let lassoMode = false, mdrag = null;
const band = document.createElement('div'); band.id = 'band'; band.hidden = true; stage.appendChild(band);
const multiBar = document.createElement('div');
multiBar.id = 'multiBar'; multiBar.className = 'subbar'; multiBar.hidden = true;
$('editor').appendChild(multiBar);
for (const ev of ['pointerdown', 'mousedown']) multiBar.addEventListener(ev, e => e.preventDefault());

const AL_ICON = {
  left: '<path d="M4 3v18"/><rect x="7" y="6" width="12" height="4" rx="1"/><rect x="7" y="14" width="7" height="4" rx="1"/>',
  hcenter: '<path d="M12 3v18"/><rect x="5" y="6" width="14" height="4" rx="1"/><rect x="8" y="14" width="8" height="4" rx="1"/>',
  right: '<path d="M20 3v18"/><rect x="5" y="6" width="12" height="4" rx="1"/><rect x="10" y="14" width="7" height="4" rx="1"/>',
  top: '<path d="M3 4h18"/><rect x="6" y="7" width="4" height="12" rx="1"/><rect x="14" y="7" width="4" height="7" rx="1"/>',
  vcenter: '<path d="M3 12h18"/><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="8" width="4" height="8" rx="1"/>',
  bottom: '<path d="M3 20h18"/><rect x="6" y="5" width="4" height="12" rx="1"/><rect x="14" y="10" width="4" height="7" rx="1"/>',
  hdist: '<rect x="3" y="7" width="4" height="10" rx="1"/><rect x="10" y="7" width="4" height="10" rx="1"/><rect x="17" y="7" width="4" height="10" rx="1"/>',
  vdist: '<rect x="7" y="3" width="10" height="4" rx="1"/><rect x="7" y="10" width="10" height="4" rx="1"/><rect x="7" y="17" width="10" height="4" rx="1"/>',
};
const AL_LABEL = {left: '왼쪽 맞춤', hcenter: '가운데 맞춤', right: '오른쪽 맞춤', top: '위 맞춤', vcenter: '중간 맞춤', bottom: '아래 맞춤', hdist: '가로 간격 똑같이', vdist: '세로 간격 똑같이'};
function renderMultiBar() {
  const ic = k => `<button data-al="${k}" class="pz" title="${AL_LABEL[k]}"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round">${AL_ICON[k]}</svg></button>`;
  multiBar.innerHTML = `<b class="mcount">${msel.size}개 선택</b><span class="vsep"></span>`
    + ['left', 'hcenter', 'right', 'top', 'vcenter', 'bottom'].map(ic).join('')
    + '<span class="vsep"></span>' + ic('hdist') + ic('vdist')
    + '<span class="vsep"></span>' + ([...msel].some(id => cur.nodes[id] || ['sticky', 'shape', 'section', 'text', 'card'].includes(cur.items[id]?.k)) ? '<button data-mact="fmt" title="고른 주제·메모지·도형의 색·글자 크기·굵기를 한 번에">서식</button>' : '') + '<button data-mact="dup">복제</button><button data-mact="del" class="danger">삭제</button><button data-mact="none">해제</button>';
}
function paintMulti() {
  for (const [id, el] of els) el.classList.toggle('msel', msel.has(id));
  for (const [id, el] of ielS) el.classList.toggle('msel', msel.has(id));
  const show = msel.size > 1 && mode === 'edit' && !presenting;
  multiBar.hidden = !show;
  if (show) renderMultiBar();
}
function setMulti(ids) {
  msel.clear(); for (const id of ids) msel.add(id);
  if (msel.size === 1) { const [one] = msel; msel.clear(); paintMulti(); select(one); return; }
  sel = null; $('colorFly').hidden = true; $('styleFly').hidden = true; $('itemFly').hidden = true;
  render();
}
function clearMulti(quiet) { if (!msel.size) return; msel.clear(); if (!quiet) render(); else paintMulti(); }
function selectAll() {
  finishEdit(true);
  const ids = [...Object.keys(cur.items), ...[...els.keys()].filter(id => !els.get(id).hidden)];
  if (ids.length) setMulti(ids);
}
// 선택된 주제가 옮겨질 때 함께 움직이는 하위 주제(다른 선택된 주제의 하위는 그쪽에서 옮김)
function moversOf(ids) {
  const nodeSel = ids.filter(id => cur.nodes[id]), owner = new Map();
  for (const id of nodeSel) for (const k of subtree(id)) {
    // 가장 가까운 선택된 조상이 주인
    let a = k; while (a && !nodeSel.includes(a)) a = cur.nodes[a]?.p;
    if (a === id) owner.set(k, id);
  }
  return owner; // 주제 id → 그 주제를 옮기는 선택된 주제 id
}
function moveBy(ids, deltas) { // deltas: id → [dx, dy]
  const owner = moversOf(ids);
  for (const [k, o] of owner) { const d = deltas.get(o); if (d) { cur.nodes[k].x = r1(cur.nodes[k].x + d[0]); cur.nodes[k].y = r1(cur.nodes[k].y + d[1]); } }
  for (const id of ids) { const it = cur.items[id], d = deltas.get(id); if (it && d) { it.x = r1(it.x + d[0]); it.y = r1(it.y + d[1]); } }
}
function freeLayoutIfNeeded(ids) {
  if (cur.auto && ids.some(id => cur.nodes[id]?.p)) { cur.auto = false; toast('자유 배치로 바꿨어요 · 상단 [자동 정렬]로 다시 정리'); }
}
function alignMulti(kind) {
  const ids = [...msel].filter(id => elemBox(id)); if (ids.length < 2) return;
  const B = new Map(ids.map(id => [id, elemBox(id)])), all = unionBox([...B.values()]);
  const deltas = new Map();
  if (kind === 'hdist' || kind === 'vdist') {
    if (ids.length < 3) { toast('간격 맞추기는 3개 이상 선택하세요'); return; }
    const h = kind === 'hdist', a0 = h ? 'x0' : 'y0', a1 = h ? 'x1' : 'y1';
    const order = ids.slice().sort((p, q) => B.get(p)[a0] - B.get(q)[a0]);
    const total = order.reduce((s, id) => s + B.get(id)[a1] - B.get(id)[a0], 0);
    const gap = (all[a1] - all[a0] - total) / (order.length - 1);
    let at = all[a0];
    for (const id of order) { const b = B.get(id), d = at - b[a0]; deltas.set(id, h ? [d, 0] : [0, d]); at += b[a1] - b[a0] + gap; }
  } else {
    for (const id of ids) {
      const b = B.get(id); let dx = 0, dy = 0;
      if (kind === 'left') dx = all.x0 - b.x0;
      if (kind === 'right') dx = all.x1 - b.x1;
      if (kind === 'hcenter') dx = (all.x0 + all.x1) / 2 - (b.x0 + b.x1) / 2;
      if (kind === 'top') dy = all.y0 - b.y0;
      if (kind === 'bottom') dy = all.y1 - b.y1;
      if (kind === 'vcenter') dy = (all.y0 + all.y1) / 2 - (b.y0 + b.y1) / 2;
      deltas.set(id, [dx, dy]);
    }
  }
  mark(); freeLayoutIfNeeded(ids); moveBy(ids, deltas); render(); save();
}
function deleteMulti() {
  const ids = [...msel]; if (!ids.length) return;
  finishEdit(true); mark();
  let keptRoot = false;
  for (const id of ids) {
    if (cur.items[id]) delete cur.items[id];
    else if (cur.nodes[id]) { if (id === cur.root) { keptRoot = true; continue; } for (const k of subtree(id)) delete cur.nodes[k]; }
  }
  pruneEdges(); msel.clear(); sel = null; render(); save();
  toast(keptRoot ? '지웠어요 (중심 주제는 남겼어요 · ↶로 되돌리기)' : '지웠어요 (↶로 되돌리기)');
}
function dupMulti() {
  const ids = [...msel]; if (!ids.length) return;
  finishEdit(true); mark();
  const map = new Map(), out = [], D = 40;
  const nodeSel = ids.filter(id => cur.nodes[id] && id !== cur.root);
  const topSel = nodeSel.filter(id => { let p = cur.nodes[id].p; while (p) { if (nodeSel.includes(p)) return false; p = cur.nodes[p]?.p; } return true; });
  for (const id of topSel) for (const k of subtree(id)) { const nid = uid(); map.set(k, nid); }
  for (const [old, nid] of map) {
    const o = cur.nodes[old], c = JSON.parse(JSON.stringify(o));
    c.id = nid; c.x = r1(o.x + D); c.y = r1(o.y + D);
    if (map.has(o.p)) c.p = map.get(o.p); else { c.o = nextOrder(o.p) + 0.5; out.push(nid); }
    cur.nodes[nid] = c;
  }
  for (const id of ids) {
    const it = cur.items[id]; if (!it) continue;
    const nid = uid(); map.set(id, nid);
    cur.items[nid] = {...JSON.parse(JSON.stringify(it)), id: nid, x: r1(it.x + D), y: r1(it.y + D), z: isBack(it) ? it.z : maxZ() + 1};
    out.push(nid);
  }
  for (const e of Object.values(cur.edges)) if (map.has(e.a) && map.has(e.b)) { const nid = uid(); cur.edges[nid] = {...e, id: nid, a: map.get(e.a), b: map.get(e.b)}; }
  msel.clear(); for (const id of out) msel.add(id);
  render(); save(); toast(`${out.length}개를 복제했어요`);
}
multiBar.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.al) alignMulti(b.dataset.al);
  else if (b.dataset.mact === 'del') deleteMulti();
  else if (b.dataset.mact === 'dup') dupMulti();
  else if (b.dataset.mact === 'fmt') openInspector('topic');
  else if (b.dataset.mact === 'none') clearMulti();
});

// 범위 선택 도구 단추(왼쪽 막대) — 손가락·펜으로도 여러 개 고를 수 있게
{
  const btn = document.createElement('button');
  btn.dataset.xtool = 'lasso'; btn.title = '끌어서 여러 개 선택 (PC 마우스: 빈 곳 끌기)';
  btn.innerHTML = '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2" stroke-dasharray="3 3"/><path d="M12 12l6 3-2.6.8L14 18.5z"/></svg>범위';
  const first = $('rail').querySelector('[data-tool="pen"]');
  first.after(btn);
  btn.addEventListener('pointerdown', e => e.preventDefault());
  btn.onclick = () => { if (mode !== 'edit') setMode('edit'); lassoMode = !lassoMode; btn.classList.toggle('on', lassoMode); toast(lassoMode ? '빈 곳을 끌어 여러 개를 고르세요' : '범위 선택을 껐어요'); };
}
const onElem = t => t.closest('.node,.item,[data-eid],.rsz,.fold');
stage.addEventListener('pointerdown', e => {
  if (!cur || presenting || mode !== 'edit' || gest) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (e.pointerType === 'touch' && [...ptrs.values()].some(p => p.touch)) return; // 두 손가락(확대)은 원래대로
  if (spaceDown) return;
  const t = e.target, member = t.closest('.node,.item');
  const mid = member && (member.dataset.id || member.dataset.iid);
  // Shift+누르기: 선택에 더하기·빼기
  if (e.shiftKey && mid && !t.closest('.rsz')) {
    e.preventDefault(); e.stopImmediatePropagation(); finishEdit(true);
    const ids = new Set(msel); if (sel && (cur.nodes[sel] || cur.items[sel])) ids.add(sel);
    ids.has(mid) ? ids.delete(mid) : ids.add(mid);
    if (!ids.size) { sel = null; render(); } else setMulti([...ids]);
    return;
  }
  // 여러 개 선택된 것 중 하나를 누름 → 함께 끌기
  if (msel.size > 1 && mid && msel.has(mid) && !t.closest('.rsz')) {
    e.preventDefault(); e.stopImmediatePropagation(); finishEdit(true);
    try { stage.setPointerCapture(e.pointerId); } catch {}
    mdrag = {type: 'move', id: e.pointerId, mid, sx: e.clientX, sy: e.clientY, moved: false};
    return;
  }
  // 빈 곳: Shift+끌기 · 범위 도구 · PC 마우스 왼쪽 끌기 → 사각형 선택 (마우스 화면 이동은 스페이스+끌기 · 가운데/오른쪽 버튼)
  const mouseBand = e.pointerType === 'mouse' && !e.shiftKey && !lassoMode;
  if (!onElem(t) && (e.shiftKey || lassoMode || mouseBand)) {
    e.preventDefault(); e.stopImmediatePropagation(); finishEdit(true);
    try { stage.setPointerCapture(e.pointerId); } catch {}
    mdrag = {type: 'band', id: e.pointerId, sx: e.clientX, sy: e.clientY, add: e.shiftKey && msel.size ? new Set(msel) : null, tap: mouseBand};
    const r = stage.getBoundingClientRect(); Object.assign(band.style, {left: (e.clientX - r.left) + 'px', top: (e.clientY - r.top) + 'px', width: '0px', height: '0px'}); band.hidden = false;
    return;
  }
  if (msel.size && !t.closest('#multiBar')) clearMulti();
}, true);
stage.addEventListener('pointermove', e => {
  if (!mdrag || e.pointerId !== mdrag.id) return;
  e.stopImmediatePropagation();
  const dx = e.clientX - mdrag.sx, dy = e.clientY - mdrag.sy;
  if (mdrag.type === 'band') {
    const r = stage.getBoundingClientRect();
    Object.assign(band.style, {left: (Math.min(e.clientX, mdrag.sx) - r.left) + 'px', top: (Math.min(e.clientY, mdrag.sy) - r.top) + 'px', width: Math.abs(dx) + 'px', height: Math.abs(dy) + 'px'});
    return;
  }
  if (!mdrag.moved) {
    if (Math.hypot(dx, dy) < 6) return;
    mdrag.moved = true; mark();
    const ids = [...msel];
    // 섹션·프레임은 안에 든 것도 함께
    const extraI = new Set(), extraN = new Set(), ink = new Set();
    for (const id of ids) { const it = cur.items[id]; if (it && isBack(it)) { const g = groupFor(it); g.items.forEach(x => extraI.add(x)); g.nodes.forEach(x => extraN.add(x)); g.ink.forEach(x => ink.add(x)); } }
    const owner = moversOf(ids);
    mdrag.nodes = [...new Set([...owner.keys(), ...extraN])];
    mdrag.items = [...new Set([...ids.filter(id => cur.items[id]), ...extraI])];
    mdrag.ink = [...ink];
    mdrag.b0 = unionBox(ids.map(elemBox)); mdrag.ex = new Set([...mdrag.nodes, ...mdrag.items]);
    mdrag.on = mdrag.nodes.map(id => [cur.nodes[id].x, cur.nodes[id].y]);
    mdrag.oi = mdrag.items.map(id => [cur.items[id].x, cur.items[id].y]);
    mdrag.ok = mdrag.ink.map(i => cur.ink[i].p.slice());
  }
  let ddx = dx / view.k, ddy = dy / view.k;
  if (mdrag.b0 && !e.altKey) { const b = mdrag.b0, sn = snapMove({x0: b.x0 + ddx, y0: b.y0 + ddy, x1: b.x1 + ddx, y1: b.y1 + ddy}, mdrag.ex); ddx += sn.dx; ddy += sn.dy; }
  mdrag.nodes.forEach((id, i) => { cur.nodes[id].x = r1(mdrag.on[i][0] + ddx); cur.nodes[id].y = r1(mdrag.on[i][1] + ddy); });
  mdrag.items.forEach((id, i) => { cur.items[id].x = r1(mdrag.oi[i][0] + ddx); cur.items[id].y = r1(mdrag.oi[i][1] + ddy); });
  mdrag.ink.forEach((si, i) => { const P = cur.ink[si].p, O = mdrag.ok[i]; for (let j = 0; j < P.length; j += 3) { P[j] = r1(O[j] + ddx); P[j + 1] = r1(O[j + 1] + ddy); } });
  placeItems(mdrag.items); position(); drawLinks(); if (mdrag.ink.length) drawInk();
}, true);
function endMulti(e) {
  if (!mdrag || e.pointerId !== mdrag.id) return;
  e.stopImmediatePropagation(); clearGuides();
  const g = mdrag; mdrag = null;
  if (g.type === 'band') {
    band.hidden = true;
    const [x0, y0] = toWorld(Math.min(g.sx, e.clientX), Math.min(g.sy, e.clientY));
    const [x1, y1] = toWorld(Math.max(g.sx, e.clientX), Math.max(g.sy, e.clientY));
    if (Math.abs(e.clientX - g.sx) < 4 && Math.abs(e.clientY - g.sy) < 4) {
      // 마우스로 빈 곳을 그냥 누름 → 원래 빈 곳 누르기(선택 해제 · 두 번 눌러 새 주제 · 도구 놓기 · 연결 취소)
      if (g.tap) { clearMulti(true); if (e.type === 'pointerup') tapEmpty(e); return; }
      if (!g.add) { clearMulti(); if (sel) { sel = null; render(); } } return;
    }
    const inside = b => b && b.x0 >= x0 && b.y0 >= y0 && b.x1 <= x1 && b.y1 <= y1;
    const ids = new Set(g.add || []);
    for (const id of els.keys()) if (inside(elemBox(id))) ids.add(id);
    for (const id of Object.keys(cur.items)) if (inside(elemBox(id))) ids.add(id);
    if (ids.size) setMulti([...ids]); else { clearMulti(); toast('상자 안에 완전히 들어간 요소가 없어요'); }
    return;
  }
  if (!g.moved) { if (e.type === 'pointerup') { clearMulti(true); select(g.mid); } return; }
  if (e.type === 'pointercancel') { undo(); return; }
  freeLayoutIfNeeded([...msel]); render(); save();
}
stage.addEventListener('pointerup', endMulti, true);
stage.addEventListener('pointercancel', endMulti, true);

/* ================= 5. 프레젠테이션 ================= */
let presenting = false, slides = [], slideI = 0, viewBefore = null;
const pbar = document.createElement('div');
pbar.id = 'presentBar'; pbar.hidden = true;
pbar.innerHTML = '<button id="pPrev" title="이전 (←)">‹</button><span id="pNum"></span><button id="pNext" title="다음 (→, 스페이스)">›</button><span class="vsep"></span><button id="pExit" title="끝내기 (Esc)">끝내기</button>';
$('editor').appendChild(pbar);
const pTitle = document.createElement('div'); pTitle.id = 'presentTitle'; pTitle.hidden = true; $('editor').appendChild(pTitle);
function buildSlides() {
  const out = [];
  // 프레임·섹션이 있으면 그것들이 슬라이드 (위→아래, 왼쪽→오른쪽)
  const fr = Object.values(cur.items).filter(isBack).map(it => ({it, b: elemBox(it.id)})).filter(s => s.b);
  fr.sort((a, b) => Math.abs(a.b.y0 - b.b.y0) > 120 ? a.b.y0 - b.b.y0 : a.b.x0 - b.b.x0);
  const whole = bounds();
  if (whole) out.push({title: titleOf(cur), b: {x0: whole.x0, y0: whole.y0, x1: whole.x1, y1: whole.y1}});
  if (fr.length) {
    for (const s of fr) out.push({title: s.it.t || (s.it.k === 'frame' ? '화면' : '섹션'), b: {...s.b, y0: s.b.y0 - 36}});
  } else if (cur.nodes[cur.root]) { // 없으면 중심 주제의 가지마다 한 장씩
    for (const k of (CH.get(cur.root) || []).slice().sort((a, b) => ((a.s || 1) - (b.s || 1)) || a.y - b.y)) {
      const b = unionBox([elemBox(cur.root), ...subtree(k.id).map(elemBox)]);
      if (b) out.push({title: (k.t || '').split('\n')[0] || '가지', b});
    }
  }
  return out;
}
function showSlide(i) {
  slideI = Math.max(0, Math.min(slides.length - 1, i));
  const s = slides[slideI], b = s.b, M = 40;
  flyTo(viewFor({x0: b.x0 - M, y0: b.y0 - M, x1: b.x1 + M, y1: b.y1 + M}, {left: 0, top: 0, margin: 70, maxK: 2.5}), 520);
  $('pNum').textContent = `${slideI + 1} / ${slides.length}`;
  pTitle.textContent = s.title; pTitle.hidden = !s.title;
  $('pPrev').disabled = slideI === 0; $('pNext').disabled = slideI === slides.length - 1;
}
function startPresent() {
  if (!cur || presenting) return;
  finishEdit(true); closePalette(); closeFind(); clearMulti(true);
  sel = null; render();
  slides = buildSlides();
  if (!slides.length) { toast('보여줄 내용이 없어요'); return; }
  presenting = true; viewBefore = {...view};
  if (mode !== 'edit') setMode('edit');
  $('editor').classList.add('present'); pbar.hidden = false;
  document.documentElement.requestFullscreen?.().catch(() => {});
  showSlide(0);
  toast(slides.length > 1 ? '→ / 스페이스 / 오른쪽 누르기: 다음 · Esc: 끝내기' : 'Esc로 끝내기');
}
function endPresent() {
  if (!presenting) return;
  presenting = false; $('editor').classList.remove('present'); pbar.hidden = true; pTitle.hidden = true;
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  if (viewBefore) flyTo(viewBefore, 300);
  render();
}
$('pPrev').onclick = () => showSlide(slideI - 1);
$('pNext').onclick = () => showSlide(slideI + 1);
$('pExit').onclick = endPresent;
for (const ev of ['pointerdown', 'mousedown']) pbar.addEventListener(ev, e => e.stopPropagation());
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && presenting) endPresent(); });
// 발표 중에는 편집을 막고, 누르기·밀기로 넘김
{
  let sw = null;
  stage.addEventListener('pointerdown', e => {
    if (!presenting) return;
    e.preventDefault(); e.stopImmediatePropagation(); sw = {x: e.clientX, y: e.clientY, id: e.pointerId};
  }, true);
  stage.addEventListener('pointermove', e => { if (presenting) e.stopImmediatePropagation(); }, true);
  stage.addEventListener('pointerup', e => {
    if (!presenting) return; e.stopImmediatePropagation();
    if (!sw || sw.id !== e.pointerId) return;
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y; sw = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) showSlide(slideI + (dx < 0 ? 1 : -1));
    else if (Math.hypot(dx, dy) < 10) { const r = stage.getBoundingClientRect(); showSlide(slideI + (e.clientX - r.left > r.width / 3 ? 1 : -1)); }
  }, true);
  stage.addEventListener('wheel', e => { if (presenting) { e.preventDefault(); e.stopImmediatePropagation(); } }, {capture: true, passive: false});
}

/* ================= 6. 명령 팔레트 ================= */
const pal = document.createElement('dialog');
pal.id = 'palDlg';
pal.innerHTML = '<input id="palIn" placeholder="무엇을 할까요? (예: 메모, 정렬, 발표)" autocomplete="off"><div id="palList"></div>';
document.body.appendChild(pal);
const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
const KEY = s => s.replace(/Mod/g, isMac ? '⌘' : 'Ctrl');
const clickTool = t => () => $('rail').querySelector(`[data-tool="${t}"]`)?.click();
const clickEl = id => () => $(id)?.click();
const COMMANDS = [
  ['찾기', 'Mod+F', '검색 텍스트', () => openFind()],
  ['프레젠테이션 시작', 'F5', '발표 슬라이드 보여주기', () => startPresent()],
  ['전체 보기', 'Mod+0', '맞춤 화면', () => fit()],
  ['확대', 'Mod++', 'zoom', () => { const r = stage.getBoundingClientRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1.25); saveViewSoon(); }],
  ['축소', 'Mod+-', 'zoom', () => { const r = stage.getBoundingClientRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1 / 1.25); saveViewSoon(); }],
  ['100% 크기로', '', '원래 크기 배율', () => { const r = stage.getBoundingClientRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1 / view.k); saveViewSoon(); }],
  ['미니맵 켜기/끄기', 'M', '작은 지도', () => setMini(!miniOn)],
  ['모두 선택', 'Mod+A', '전체 선택 여러 개', () => selectAll()],
  ['범위 선택 도구', '', '여러 개 고르기 사각형', () => $('rail').querySelector('[data-xtool="lasso"]').click()],
  ['왼쪽 맞춤', '', '정렬 align', () => alignMulti('left'), () => msel.size > 1],
  ['가운데 맞춤', '', '정렬 align', () => alignMulti('hcenter'), () => msel.size > 1],
  ['오른쪽 맞춤', '', '정렬 align', () => alignMulti('right'), () => msel.size > 1],
  ['위 맞춤', '', '정렬 align', () => alignMulti('top'), () => msel.size > 1],
  ['중간 맞춤', '', '정렬 align', () => alignMulti('vcenter'), () => msel.size > 1],
  ['아래 맞춤', '', '정렬 align', () => alignMulti('bottom'), () => msel.size > 1],
  ['가로 간격 똑같이', '', '정렬 분배', () => alignMulti('hdist'), () => msel.size > 2],
  ['세로 간격 똑같이', '', '정렬 분배', () => alignMulti('vdist'), () => msel.size > 2],
  ['선택한 것 복제', 'Mod+D', '복사', () => msel.size ? dupMulti() : (cur.items[sel] ? dupItem(sel) : null), () => msel.size || cur.items[sel]],
  ['선택한 것 삭제', 'Delete', '지우기', () => msel.size ? deleteMulti() : (cur.nodes[sel] ? delNode(sel) : cur.items[sel] ? delItem(sel) : cur.edges[sel] ? delEdge(sel) : null), () => msel.size || sel],
  ['하위 주제 추가', 'Tab', '마인드맵 자식', () => addChild(sel), () => cur.nodes[sel]],
  ['같은 단계 주제 추가', 'Enter', '마인드맵 형제', () => addSibling(sel), () => cur.nodes[sel]?.p],
  ['가지 접기/펼치기', '', 'fold', () => toggleFold(sel), () => (CH.get(sel) || []).length],
  ['떨어진 주제 추가', '', '마인드맵 새 주제', clickTool('mind')],
  ['메모지 추가', '', 'sticky 포스트잇', clickTool('sticky')],
  ['텍스트 추가', '', '글상자', clickTool('text')],
  ['도형 추가', '', 'shape 사각형 원', clickTool('shape')],
  ['카드 추가', '', 'card 할 일', clickTool('card')],
  ['표 추가', '', 'table', clickTool('table')],
  ['사진 추가', '', 'image 이미지', clickTool('image')],
  ['아이콘 추가', '', 'emoji 이모지', clickTool('icon')],
  ['링크 추가', '', 'url 주소', clickTool('link')],
  ['섹션 추가', '', '영역 묶음', clickTool('section')],
  ['프레임 추가', '', '화면 휴대폰 태블릿', clickTool('frame')],
  ['연결선 그리기', '', 'connector 화살표', clickTool('conn')],
  ['템플릿', '', '서식 양식', clickTool('tpl')],
  ['펜(필기) 모드', 'P', '손글씨 그리기', clickTool('pen')],
  ['자동 정렬 켜기/끄기', '', '레이아웃 배치', clickEl('autoBtn')],
  ['실행 취소', 'Mod+Z', 'undo 되돌리기', () => undo()],
  ['다시 실행', 'Mod+Y', 'redo', () => redo()],
  ['이름 바꾸기', '', '제목', clickEl('mRename')],
  ['PNG 이미지로 저장', '', '내보내기 그림', clickEl('mPng')],
  ['백업 파일(JSON) 저장', '', '내보내기 백업', clickEl('mJson')],
  ['구글 동기화 지금 하기', '', 'sync 드라이브', clickEl('mSync')],
  ['자유 필기 모두 지우기', '', '잉크 삭제', clickEl('mClearInk')],
  ['마우스·단축키 안내', '?', '도움말', clickEl('mKeys')],
  ['목록으로 돌아가기', '', '홈 뒤로', clickEl('back')],
];
let palItems = [], palI = 0;
function renderPalette() {
  const q = norm($('palIn').value).trim().split(' ').filter(Boolean);
  palItems = COMMANDS.filter(c => !c[4] || c[4]()).filter(c => { const hay = norm(c[0] + ' ' + c[2] + ' ' + c[1]); return q.every(w => hay.includes(w)); });
  palI = Math.min(palI, Math.max(0, palItems.length - 1));
  $('palList').innerHTML = palItems.length ? palItems.map((c, i) => `<button data-i="${i}" class="${i === palI ? 'on' : ''}"><span>${esc(c[0])}</span>${c[1] ? `<kbd>${esc(KEY(c[1]))}</kbd>` : ''}</button>`).join('') : '<p class="hint">맞는 명령이 없어요</p>';
  $('palList').querySelector('.on')?.scrollIntoView({block: 'nearest'});
}
function openPalette() {
  if (!cur || presenting) return; finishEdit(true); closeFind();
  $('palIn').value = ''; palI = 0; renderPalette(); pal.showModal(); $('palIn').focus();
}
function closePalette() { if (pal.open) pal.close(); }
function runPalette(i) { const c = palItems[i]; if (!c) return; closePalette(); setTimeout(c[3], 0); }
$('palIn').addEventListener('input', () => { palI = 0; renderPalette(); });
$('palIn').addEventListener('keydown', e => {
  if (e.isComposing || e.keyCode === 229) return;
  if (e.key === 'ArrowDown') { e.preventDefault(); palI = (palI + 1) % Math.max(1, palItems.length); renderPalette(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); palI = (palI - 1 + palItems.length) % Math.max(1, palItems.length); renderPalette(); }
  else if (e.key === 'Enter') { e.preventDefault(); runPalette(palI); }
  e.stopPropagation();
});
$('palList').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) runPalette(+b.dataset.i); });
pal.addEventListener('click', e => { if (e.target === pal) closePalette(); }); // 바깥 누르면 닫기

/* ---------- 위쪽 막대·메뉴 단추 ---------- */
{
  const mk = (id, svg, title, fn) => { const b = document.createElement('button'); b.id = id; b.className = 'ico'; b.innerHTML = `<svg class="i" viewBox="0 0 24 24">${svg}</svg>`; b.title = title; b.onclick = fn; return b; };
  $('moreBtn').before(
    mk('findBtn', '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>', '찾기 (Ctrl+F)', openFind),
    mk('palBtn', '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M7 10l2.5 2L7 14M12 14h5"/>', '명령 팔레트 (Ctrl+K)', openPalette),
    mk('presentBtn', '<path d="M7 4.5v15l12-7.5z"/>', '프레젠테이션 (F5)', startPresent));
  const mm = (label, fn) => { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { $('moreMenu').hidden = true; fn(); }; return b; };
  $('mPng').before(mm('명령 팔레트 열기', openPalette), mm('미니맵 켜기/끄기', () => setMini(!miniOn)));
}

/* ---------- 단축키 (app.js보다 먼저 받음) ---------- */
document.addEventListener('keydown', e => {
  if (!cur || $('editor').hidden || $('padDlg').open || $('tplDlg').open || document.querySelector('dialog.askDlg[open]')) return;
  if (pal.open) return;
  const mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
  if (presenting) {
    const next = ['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key), prev = ['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(e.key);
    if (next || prev || e.key === 'Escape' || e.key === 'Home' || e.key === 'End') {
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.key === 'Escape') endPresent(); else if (e.key === 'Home') showSlide(0); else if (e.key === 'End') showSlide(slides.length - 1); else showSlide(slideI + (next ? 1 : -1));
    } else if (!mod) e.stopImmediatePropagation();
    return;
  }
  if (mod && k === 'k') { e.preventDefault(); e.stopImmediatePropagation(); openPalette(); return; }
  if (mod && k === 'f') { e.preventDefault(); e.stopImmediatePropagation(); openFind(); return; }
  if (editing || e.target.matches?.('input,textarea,[contenteditable="true"],[contenteditable="plaintext-only"]')) return;
  // v3.25 M15: 한 글자 단축키 P 펜 · E 지우개 · V 선택. 선택 중에도 듣고, 글 쓰는 중(위에서 이미 빠짐)에는 꺼짐
  if (!mod && !e.altKey && !e.shiftKey && !msel.size && (k === 'p' || k === 'e' || k === 'v')) {
    e.preventDefault(); e.stopImmediatePropagation();
    if (k === 'v') { setMode('edit'); toast('선택 (V)'); }
    else { if (k === 'e') pen.t = 'er'; else if (pen.t === 'er') pen.t = 'pen'; ls.set('pen', pen); setMode('ink'); renderPenBars(); toast(k === 'e' ? '지우개 (E)' : '펜 (P)'); }
    return;
  }
  if (mod && e.key === '/') { e.preventDefault(); e.stopImmediatePropagation(); $('mKeys').click(); return; }
  if (e.key === 'F5') { e.preventDefault(); e.stopImmediatePropagation(); startPresent(); return; }
  if (mod && k === 'a') { e.preventDefault(); e.stopImmediatePropagation(); selectAll(); return; }
  if (!mod && !e.altKey && !sel && !msel.size) {
    if (k === 'm') { e.preventDefault(); setMini(!miniOn); return; }
    if (e.key === '?') { e.preventDefault(); $('mKeys').click(); return; }
  }
  if (msel.size > 1) {
    const big = e.shiftKey ? 10 : 1;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); clearMulti(); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); e.stopImmediatePropagation(); deleteMulti(); return; }
    if (mod && k === 'd') { e.preventDefault(); e.stopImmediatePropagation(); dupMulti(); return; }
    if (e.key.startsWith('Arrow')) { // 방향키로 조금씩 옮기기
      e.preventDefault(); e.stopImmediatePropagation();
      const d = [{ArrowLeft: -1, ArrowRight: 1}[e.key] || 0, {ArrowUp: -1, ArrowDown: 1}[e.key] || 0].map(v => v * big * 2);
      const ids = [...msel]; mark(); freeLayoutIfNeeded(ids); moveBy(ids, new Map(ids.map(id => [id, d]))); render(); save();
      return;
    }
    if (mod && (k === 'z' || k === 'y')) return; // 되돌리기는 app.js가 처리
    if (!mod) e.stopImmediatePropagation(); // 여러 개 선택 중 다른 키가 첫 주제를 고르지 않게
  }
}, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !findBox.hidden && document.activeElement !== $('findIn')) closeFind(); });

// 목록으로 나가면 정리
window.addEventListener('hashchange', () => { if (presenting) endPresent(); closeFind(); closePalette(); msel.clear(); lassoMode = false; $('rail').querySelector('[data-xtool="lasso"]')?.classList.remove('on'); multiBar.hidden = true; });

/* ================= 7. 정렬 안내선(스냅) — Miro의 GridApp·ShowObjectDimensionsApp ================= */
const guides = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
guides.id = 'guides'; guides.setAttribute('class', 'layer'); guides.setAttribute('width', '1'); guides.setAttribute('height', '1');
$('world').appendChild(guides);
function clearGuides() { if (guides.firstChild) guides.innerHTML = ''; }
// 옮기는 상자 b가 다른 요소의 왼쪽·가운데·오른쪽(위·중간·아래)과 가까우면 붙이고 안내선을 그림
function snapMove(b, ex) {
  const th = 7 / view.k, v = viewportWorld();
  const mx = [b.x0, (b.x0 + b.x1) / 2, b.x1], my = [b.y0, (b.y0 + b.y1) / 2, b.y1];
  let bx = null, by = null;
  const cands = [];
  for (const [id, el] of els) if (!el.hidden && !ex.has(id) && !el.classList.contains('off')) cands.push(id);
  for (const [id, el] of ielS) if (!ex.has(id) && !el.classList.contains('off')) cands.push(id);
  const boxes = [];
  for (const id of cands) {
    const c = elemBox(id); if (!c || c.x1 < v.x0 || c.x0 > v.x1 || c.y1 < v.y0 || c.y0 > v.y1) continue;
    boxes.push(c);
    const cx = [c.x0, (c.x0 + c.x1) / 2, c.x1], cy = [c.y0, (c.y0 + c.y1) / 2, c.y1];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      // 가운데끼리, 가장자리끼리만 (가운데↔가장자리는 헷갈림)
      if ((i === 1) !== (j === 1)) continue;
      const dX = cx[j] - mx[i]; if (Math.abs(dX) < th && (!bx || Math.abs(dX) < Math.abs(bx.d))) bx = {d: dX, at: cx[j]};
      const dY = cy[j] - my[i]; if (Math.abs(dY) < th && (!by || Math.abs(dY) < Math.abs(by.d))) by = {d: dY, at: cy[j]};
    }
  }
  const dx = bx ? bx.d : 0, dy = by ? by.d : 0;
  const nb = {x0: b.x0 + dx, y0: b.y0 + dy, x1: b.x1 + dx, y1: b.y1 + dy};
  let out = '';
  const near = (a, z) => Math.abs(a - z) < 0.6;
  if (bx) { // 세로 안내선: 같은 선에 걸친 모든 요소를 잇는 길이
    let y0 = nb.y0, y1 = nb.y1;
    for (const c of boxes) if (near(c.x0, bx.at) || near((c.x0 + c.x1) / 2, bx.at) || near(c.x1, bx.at)) { y0 = Math.min(y0, c.y0); y1 = Math.max(y1, c.y1); }
    out += `<line x1="${r1(bx.at)}" y1="${r1(y0 - 12)}" x2="${r1(bx.at)}" y2="${r1(y1 + 12)}"/>`;
  }
  if (by) {
    let x0 = nb.x0, x1 = nb.x1;
    for (const c of boxes) if (near(c.y0, by.at) || near((c.y0 + c.y1) / 2, by.at) || near(c.y1, by.at)) { x0 = Math.min(x0, c.x0); x1 = Math.max(x1, c.x1); }
    out += `<line x1="${r1(x0 - 12)}" y1="${r1(by.at)}" x2="${r1(x1 + 12)}" y2="${r1(by.at)}"/>`;
  }
  guides.innerHTML = out;
  return {dx, dy};
}

/* ================= 8. 요소별 메모 핀 — Miro CommentApp의 개인용 ================= */
const noteFly = document.createElement('div');
noteFly.id = 'noteFly'; noteFly.hidden = true;
noteFly.innerHTML = '<div class="nfh"><b>메모</b><span class="sp"></span><button id="noteDel" class="danger">지우기</button><button id="noteOk" class="pri">완료</button></div><textarea id="noteTx" placeholder="이 요소에 남길 메모 (나만 보임)"></textarea><small id="noteWhen"></small>';
$('editor').appendChild(noteFly);
let noteId = null;
const noteHolder = id => cur?.nodes[id] || cur?.items[id];
const PIN_SVG = '<svg viewBox="0 0 24 24"><path d="M5 4h14a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-6l-4 4v-4H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z"/><path d="M8 9h8M8 12h5"/></svg>';
function paintPins() {
  const put = (el, has) => {
    let p = el.querySelector(':scope > .notepin');
    if (has && !p) { p = document.createElement('button'); p.className = 'notepin'; p.tabIndex = -1; p.title = '메모 보기'; p.innerHTML = PIN_SVG; el.appendChild(p); }
    else if (!has && p) p.remove();
  };
  for (const [id, el] of els) put(el, !!cur.nodes[id]?.note);
  for (const [id, el] of ielS) put(el, !!cur.items[id]?.note);
}
function openNote(id) {
  const h = noteHolder(id); if (!h) return;
  finishEdit(true); closeNote(); noteId = id;
  $('noteTx').value = h.note || '';
  $('noteWhen').textContent = h.noteAt ? '마지막 수정 ' + fmtDate(h.noteAt) : '';
  $('noteDel').hidden = !h.note;
  noteFly.hidden = false;
  const el = els.get(id) || ielS.get(id), r = el.getBoundingClientRect(), W = noteFly.offsetWidth, H = noteFly.offsetHeight;
  let x = r.right + 12, y = r.top;
  if (x + W > innerWidth - 8) x = Math.max(8, r.left - W - 12);
  noteFly.style.left = Math.max(8, Math.min(innerWidth - W - 8, x)) + 'px';
  noteFly.style.top = Math.max(70, Math.min(innerHeight - H - 8, y)) + 'px';
  $('noteTx').focus();
}
function closeNote(apply = true) {
  if (noteId === null) return;
  const id = noteId, h = noteHolder(id), v = $('noteTx').value.replace(/\s+$/, '');
  noteId = null; noteFly.hidden = true; $('noteTx').blur();
  if (apply && h && v !== (h.note || '')) {
    mark(); if (v) { h.note = v; h.noteAt = Date.now(); } else { delete h.note; delete h.noteAt; }
    render(); save(); toast(v ? '메모를 남겼어요' : '메모를 지웠어요');
  }
}
$('noteOk').onclick = () => closeNote();
$('noteDel').onclick = () => { $('noteTx').value = ''; closeNote(); };
$('noteTx').addEventListener('keydown', e => {
  if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); closeNote(); }
  e.stopPropagation();
});
document.addEventListener('pointerdown', e => { if (noteId !== null && !e.target.closest('#noteFly,.notepin')) closeNote(); }, true);
// 핀을 누르면 끌기·선택 대신 메모 열기
stage.addEventListener('pointerdown', e => {
  const p = e.target.closest('.notepin'); if (!p || presenting) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const host = p.parentElement, id = host.dataset.id || host.dataset.iid;
  noteId === id ? closeNote() : openNote(id);
}, true);
// 선택 막대에 [메모] 단추
{
  const b = document.createElement('button'); b.id = 'nbNote'; b.textContent = '메모';
  $('nbConn').after(b); b.onclick = () => sel && openNote(sel);
  const _boardBars = boardBars;
  boardBars = function () {
    _boardBars();
    const ib = $('itemBar'), c = ib.querySelector('[data-act="connect"]');
    if (c && cur?.items?.[sel]) c.insertAdjacentHTML('beforebegin', `<button data-act="note"${cur.items[sel].note ? ' class="on"' : ''}>메모</button>`);
  };
  $('itemBar').addEventListener('click', e => { if (e.target.closest('[data-act="note"]') && sel) openNote(sel); });
  const _updateBars = updateBars;
  updateBars = function () { _updateBars(); const n = cur?.nodes?.[sel]; $('nbNote').classList.toggle('on', !!n?.note); };
}

/* ================= 9. 레이어·개요 패널 — Miro LayersApp ================= */
const layers = document.createElement('aside');
layers.id = 'layers'; layers.hidden = true;
layers.innerHTML = '<div class="lyh"><b>개요</b><span class="sp"></span><button id="lyX" class="ico" title="닫기 (L)">✕</button></div><input id="lyIn" type="search" placeholder="목록에서 찾기" autocomplete="off"><div id="lyBody"></div>';
$('editor').appendChild(layers);
const KIND_L = {sticky: '메모지', text: '텍스트', shape: '도형', card: '카드', table: '표', image: '사진', icon: '아이콘', link: '링크', section: '섹션', frame: '프레임'};
const KIND_I = {sticky: '▤', text: 'T', shape: '◆', card: '▭', table: '▦', image: '▨', icon: '☺', link: '⛓', section: '▢', frame: '▯'};
let layersOn = false, layersT = 0;
function setLayers(on) {
  layersOn = on; layers.hidden = !on; $('editor').classList.toggle('layers-open', on);
  $('layersBtn')?.classList.toggle('on', on); if (on) renderLayers();
}
function layersSoon() { if (!layersOn) return; clearTimeout(layersT); layersT = setTimeout(renderLayers, 120); }
const firstLine = s => (s || '').split('\n').find(x => x.trim())?.trim() || '';
function renderLayers() {
  if (!layersOn || !cur) return;
  const q = norm($('lyIn').value).trim();
  const noteMark = h => h.note ? '<i class="lnote" title="메모 있음"></i>' : '';
  const row = (id, depth, label, lead, extra = '') => `<div class="lyr${sel === id || msel.has(id) ? ' on' : ''}" data-go="${id}" style="padding-left:${8 + depth * 16}px">${lead}<span class="lyt">${esc(label)}</span>${extra}</div>`;
  let h = '';
  // 마인드맵 가지
  const mind = [];
  const walk = (id, d) => {
    const n = cur.nodes[id], kids = CH.get(id) || [], inf = INF.get(id);
    const label = firstLine(n.t) || (n.ink ? '(손글씨)' : '(빈 주제)');
    if (!q || norm(n.t + ' ' + (n.note || '')).includes(q)) {
      const caret = kids.length ? `<button class="lyc" data-fold="${id}">${n.f && !q ? '▸' : '▾'}</button>` : '<span class="lyc"></span>';
      mind.push(row(id, q ? 0 : d, label, caret + `<i class="lyd" style="background:${inf?.col || '#adb5bd'}"></i>`, noteMark(n) + (n.f && kids.length && !q ? `<small>${kids.length}</small>` : '')));
    }
    if (!n.f || q) for (const k of kids) walk(k.id, d + 1);
  };
  for (const t of tops()) walk(t.id, 0);
  if (mind.length) h += `<h5>마인드맵</h5>` + mind.join('');
  // 보드 요소 (앞에 있는 것부터)
  const its = Object.values(cur.items).sort((a, b) => (isBack(a) - isBack(b)) || ((b.z || 0) - (a.z || 0)))
    .filter(it => !q || norm(textOfItem(it) + ' ' + (it.note || '') + ' ' + KIND_L[it.k]).includes(q));
  if (its.length) h += `<h5>보드 요소 <small>${its.length}</small></h5>` + its.map(it => row(it.id, 0, firstLine(it.t) || firstLine((it.cells || []).flat().join('\n')) || KIND_L[it.k], `<span class="lyk">${KIND_I[it.k] || '•'}</span>`, noteMark(it) + `<small>${KIND_L[it.k]}</small>`)).join('');
  $('lyBody').innerHTML = h || '<p class="hint" style="padding:12px">비어 있어요</p>';
}
$('lyBody').addEventListener('click', e => {
  const f = e.target.closest('[data-fold]'); if (f) { toggleFold(f.dataset.fold); return; }
  const r = e.target.closest('[data-go]'); if (r) goToElem(r.dataset.go);
});
$('lyIn').addEventListener('input', renderLayers);
$('lyIn').addEventListener('keydown', e => { if (e.key === 'Escape') { $('lyIn').value = ''; renderLayers(); } e.stopPropagation(); });
$('lyX').onclick = () => setLayers(false);
{
  const b = document.createElement('button'); b.id = 'layersBtn'; b.className = 'ico'; b.title = '개요 패널 (L)';
  b.innerHTML = '<svg class="i" viewBox="0 0 24 24"><path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/></svg>';
  b.onclick = () => setLayers(!layersOn); $('findBtn').before(b);
}

/* ---------- 명령 팔레트·단축키에 새 기능 추가 ---------- */
COMMANDS.splice(7, 0,
  ['개요 패널 열기/닫기', 'L', '레이어 목록 아웃라인', () => setLayers(!layersOn)],
  ['지도 배치: 양쪽으로', '', '레이아웃 자동 정렬 마인드맵', () => setLayout('lr')],
  ['지도 배치: 오른쪽으로', '', '레이아웃 자동 정렬 마인드맵 한쪽', () => setLayout('right')],
  ['지도 배치: 아래로 (조직도)', '', '레이아웃 자동 정렬 트리 위에서 아래', () => setLayout('down')],
  ['지도 배치: 트리 표', '', '레이아웃 자동 정렬 개요 들여쓰기 표 일정', () => setLayout('tree')],
  ['지도 배치: 타임라인', '', '레이아웃 자동 정렬 시간 순서 날짜 가로 축', () => setLayout('tl')],
  ['지도 배치: 피시본', '', '레이아웃 자동 정렬 원인 분석 물고기 뼈', () => setLayout('fish')],
  ['메모 달기/보기', '','코멘트 노트 핀', () => openNote(sel), () => cur.nodes[sel] || cur.items[sel]],
);
document.addEventListener('keydown', e => {
  if (!cur || $('editor').hidden || presenting || pal.open || $('padDlg').open || $('tplDlg').open || editing || document.querySelector('dialog.askDlg[open]')) return;
  if (e.target.matches?.('input,textarea,[contenteditable="true"],[contenteditable="plaintext-only"]')) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === 'l' && !sel && !msel.size) { e.preventDefault(); e.stopImmediatePropagation(); setLayers(!layersOn); }
}, true);
window.addEventListener('hashchange', () => { closeNote(false); clearGuides(); });

/* ================= 10. 펜슬은 언제나 쓰기, 손가락은 선택·이동 =================
   편집 모드에서도 애플펜슬(pointerType 'pen')로 바로 쓴다.
   박스·도형·주제 위에서 시작한 획은 그 요소에 붙어(cur.aink) 함께 움직인다. */
let penWrites = ls.get('penWrite') ?? true;
const ainkLayer = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
ainkLayer.id = 'ainkLayer'; ainkLayer.setAttribute('class', 'layer'); ainkLayer.setAttribute('width', '1'); ainkLayer.setAttribute('height', '1');
$('world').insertBefore(ainkLayer, $('inkLayer'));
function anchorOrigin(id) {
  const it = cur?.items[id]; if (it) return [it.x, it.y];
  const n = cur?.nodes[id], el = els.get(id);
  return n && el && !el.hidden ? [n.x, n.y] : null;
}
const strokeCache = new WeakMap();
const strokeHTML = s => { let h = strokeCache.get(s); if (!h) { h = strokeEl(s); strokeCache.set(s, h); } return h; };
function drawAnchorInk() {
  if (!cur) return;
  cur.aink ||= [];
  if (cur.aink.some(s => !cur.items[s.a] && !cur.nodes[s.a])) cur.aink = cur.aink.filter(s => cur.items[s.a] || cur.nodes[s.a]); // 지워진 요소의 글씨 정리
  const by = new Map();
  for (const s of cur.aink) { if (!by.has(s.a)) by.set(s.a, []); by.get(s.a).push(s); }
  let h = '';
  for (const [a, list] of by) { const o = anchorOrigin(a); if (o) h += `<g data-a="${a}" transform="translate(${o[0]} ${o[1]})">${list.some(isPencil) ? strokesHTML(list) : list.map(strokeHTML).join('')}</g>`; }
  ainkLayer.innerHTML = h;
}
function moveAnchorInk() { // 끄는 동안에는 위치만
  for (const g of ainkLayer.children) { const o = anchorOrigin(g.dataset.a); if (o) g.setAttribute('transform', `translate(${o[0]} ${o[1]})`); else g.remove(); }
}
{
  const _position = position, _placeItems = placeItems;
  position = function () { _position(); if (cur?.aink?.length) moveAnchorInk(); };
  placeItems = function (ids) { _placeItems(ids); if (cur?.aink?.length) moveAnchorInk(); };
  const _commitDraw = commitDraw;
  commitDraw = function (g) {
    const o = g.anchor && anchorOrigin(g.anchor);
    if (!o) return _commitDraw(g);
    if (liveRaf) { cancelAnimationFrame(liveRaf); liveRaf = 0; }
    if (gest === g) gest = null;
    mark();
    const P = g.s.p.slice();
    for (let i = 0; i < P.length; i += 3) { P[i] = r1(P[i] - o[0]); P[i + 1] = r1(P[i + 1] - o[1]); }
    (cur.aink ||= []).push({a: g.anchor, c: g.s.c, w: g.s.w, h: g.s.h, ...(g.s.t ? {t: g.s.t} : {}), p: P});   // t: 펜 종류(연필·만년필 등)도 함께
    $('liveInk')?.removeAttribute('d'); pencilLiveOff();
    drawAnchorInk(); save();
  };
  const _eraseAt = eraseAt;
  eraseAt = function (x, y) {
    _eraseAt(x, y);
    if (!cur.aink?.length) return;
    const r = 10 / view.k, hit = new Set();
    cur.aink.forEach((s, j) => {
      const o = anchorOrigin(s.a); if (!o) return;
      const P = s.p, lim = r + (s.h ? s.w * 1.5 : s.w / 2);
      for (let i = 0; i < P.length; i += 3) if (Math.hypot(P[i] + o[0] - x, P[i + 1] + o[1] - y) < lim) { hit.add(j); break; }
    });
    if (!hit.size) return;
    if (!gest.changed) { mark(); gest.changed = true; }
    cur.aink = cur.aink.filter((s, j) => !hit.has(j)); drawAnchorInk();
  };
}
window.exportAnchorInk = ctx => {
  for (const s of cur.aink || []) { const o = anchorOrigin(s.a); if (!o) continue; ctx.save(); ctx.translate(o[0], o[1]); fillStroke(ctx, s); ctx.restore(); }
};
// 펜 끝이 놓인 요소 (섹션·프레임은 안의 것을 감싸는 틀이라 제외 → 자유 필기)
function penAnchor(target) {
  const el = target.closest('.node,.item'); if (!el) return null;
  const id = el.dataset.id || el.dataset.iid, it = cur.items[id];
  if (it && isBack(it)) return null;
  return id;
}
const PEN_SKIP = '.rsz,.fold,.notepin,#band,.nlink'; // v3.25 노드 링크 칩은 펜으로 눌러도 열림
document.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'pen' || !penWrites || !cur || presenting || mode !== 'edit' || $('editor').hidden) return;
  if (!e.target.closest('#stage') || e.target.closest(PEN_SKIP)) return;
  if (editing && e.target.closest('.node.editing')) return; // 글자 고치는 중(스크리블)
  if (editEl && (editEl.contains(e.target) || ielS.get(editing)?.contains(e.target))) { e.stopImmediatePropagation(); return; } // 글자 고치는 요소 위 = 스크리블에 맡김: 끌기·편집 끝내기를 하지 않음 (도중에 편집을 끝내면 사파리가 멈춤)
  e.preventDefault(); e.stopImmediatePropagation();
  if (!ls.get('penSeen')) { ls.set('penSeen', 1); toast('펜슬로 바로 쓸 수 있어요 · 선택·이동은 손가락으로'); }
  finishEdit(true); clearMulti(true); if (connectFrom) { connectFrom = null; render(); }
  if (gest?.type === 'draw') commitDraw(gest); else revertPalm();
  gest = null; for (const [id, p] of ptrs) if (p.touch) ptrs.delete(id); // 손바닥 무시
  ptrs.set(e.pointerId, {x: e.clientX, y: e.clientY, touch: false});
  try { stage.setPointerCapture(e.pointerId); } catch {}
  const [wx, wy] = toWorld(e.clientX, e.clientY);
  if (pen.t === 'er') { gest = {type: 'erase', id: e.pointerId, changed: false}; eraseAt(wx, wy); }
  else { gest = {type: 'draw', id: e.pointerId, last: e.timeStamp, anchor: penAnchor(e.target), s: {c: pen.c, w: PENW[pen.z], h: pen.t === 'hl' ? 1 : 0, ...penKindProp(), p: [r1(wx), r1(wy), pr(e)]}}; drawLive(); }
  penDockUI();
}, true);
// 아이패드 사파리가 펜슬 획을 스크롤·글자 선택으로 가로채지 않게 (편집 모드)
for (const ev of ['touchstart', 'touchmove']) stage.addEventListener(ev, e => {
  if (!penWrites || mode !== 'edit' || presenting) return;
  // 펜슬 획을 앱이 받는 곳이면 기본 동작(스크리블·글자 선택)을 막음. 글자 고치는 칸 안에서만 스크리블 허용 (위 pointerdown과 같은 기준)
  if ((editing && e.target.closest?.('.node.editing')) || (editEl && (editEl.contains(e.target) || ielS.get(editing)?.contains(e.target)))) return;
  if ([...e.changedTouches].some(t => t.touchType === 'stylus')) e.preventDefault();
}, {passive: false});

/* 편집 모드용 펜 도구 (펜슬을 한 번이라도 쓰면 아래에 나타남) */
const penDock = document.createElement('div');
penDock.id = 'penDock'; penDock.className = 'penbar'; penDock.hidden = true;
$('editor').appendChild(penDock);
for (const ev of ['pointerdown', 'mousedown']) penDock.addEventListener(ev, e => e.preventDefault());
function penDockUI() {
  const show = penWrites && !!ls.get('penSeen') && mode === 'edit' && !!cur && !presenting;
  penDock.hidden = !show;
  if (show && !penDock.firstChild) penDock.innerHTML = penBarHTML();
}
{
  const _renderPenBars = renderPenBars;
  renderPenBars = function () { _renderPenBars(); penDock.innerHTML = penBarHTML(); };
  const _setMode = setMode;
  setMode = function (m, quiet) { _setMode(m, quiet); penDockUI(); };
}
function setPenWrites(on) {
  penWrites = on; ls.set('penWrite', on); if (on) ls.set('penSeen', 1);
  $('mPenWrite').textContent = '펜슬로 바로 쓰기: ' + (on ? '켜짐' : '꺼짐');
  penDockUI(); toast(on ? '펜슬은 쓰기, 손가락은 선택·이동' : '펜슬도 선택·이동 (쓰려면 펜 모드)');
}
{
  const b = document.createElement('button'); b.id = 'mPenWrite'; b.textContent = '펜슬로 바로 쓰기: ' + (penWrites ? '켜짐' : '꺼짐');
  b.onclick = () => { $('moreMenu').hidden = true; setPenWrites(!penWrites); };
  $('mPng').before(b);
}
COMMANDS.push(['펜슬로 바로 쓰기 켜기/끄기', '', '애플펜슬 필기 손글씨 손가락', () => setPenWrites(!penWrites)]);

/* ================= 11. 필기(펜) 모드에서 손가락으로도 그리기 =================
   손가락 하나 = 그리기, 두 손가락 = 이동·확대.
   이 기기에서 애플펜슬을 쓴 적이 있으면 손바닥이 그려지지 않게 손가락 필기는 하지 않는다. */
const fingerDraws = () => mode === 'ink' && fingerMode() === 'write';
document.addEventListener('pointerdown', e => {
  if (e.pointerType === 'pen' && !ls.get('penSeen')) { ls.set('penSeen', 1); localStorage.removeItem('mm:fingerMode'); renderPenBars(); penDockUI(); window.toolUIRefresh?.(); toast('펜슬이 닿아서 손가락은 이동으로 바꿨어요'); }
  if (e.pointerType !== 'touch' || !cur || presenting || $('editor').hidden || !e.target.closest('#stage')) return;
  // 손가락으로 그리던 중 두 번째 손가락 → 그리던 획을 버리고 확대·이동으로
  if (gest?.finger) {
    if (liveRaf) { cancelAnimationFrame(liveRaf); liveRaf = 0; }
    $('liveInk')?.removeAttribute('d'); pencilLiveOff();
    if (gest.type === 'erase' && gest.changed) undo();
    gest = null; return; // app.js가 두 손가락으로 보고 확대를 시작
  }
  if (!fingerDraws() || gest || [...ptrs.values()].some(p => p.touch)) return;
  e.preventDefault(); e.stopImmediatePropagation();
  ptrs.set(e.pointerId, {x: e.clientX, y: e.clientY, touch: true});
  try { stage.setPointerCapture(e.pointerId); } catch {}
  const [wx, wy] = toWorld(e.clientX, e.clientY);
  if (pen.t === 'er') { gest = {type: 'erase', id: e.pointerId, changed: false, finger: true}; eraseAt(wx, wy); }
  else { gest = {type: 'draw', id: e.pointerId, last: e.timeStamp, finger: true, s: {c: pen.c, w: PENW[pen.z], h: pen.t === 'hl' ? 1 : 0, ...penKindProp(), p: [r1(wx), r1(wy), 50]}}; drawLive(); }
}, true);

// 손가락으로 [쓰기 | 이동] 바꾸기
document.addEventListener('click', e => {
  const b = e.target.closest?.('[data-fm]'); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  ls.set('fingerMode', b.dataset.fm); renderPenBars(); penDockUI(); window.toolUIRefresh?.();
  toast(b.dataset.fm === 'write' ? '손가락 하나로 써요 · 두 손가락은 이동' : '손가락은 화면 이동 · 쓰기는 펜슬로');
}, true);

/* ================= 12. 손바닥 무시 강화 =================
   브라우저는 펜촉(pointerType 'pen')과 손가락('touch')은 구분해 주지만, 손가락과 손바닥은 둘 다 'touch'다.
   그래서 시간으로 가른다: 펜슬이 닿아 있는 동안과 뗀 뒤 잠깐은 닿는 손을 손바닥으로 본다.
   손이 먼저 닿고 곧바로 펜슬이 오면, 그 손이 한 일(화면 이동·끌기)을 되돌린다. */
const PALM_AFTER = 600, PALM_BEFORE = 350;
let penDown = false, penUpAt = 0, lastTouch = null; // lastTouch: {t, sel, view}
function revertPalm() {
  if (!gest || !lastTouch || performance.now() - lastTouch.t > PALM_BEFORE) return;
  if (gest.type === 'pan') { view = {...lastTouch.view}; applyView(); }
  else if (gest.type === 'node' && gest.moved) revertDrag(gest);
  else if (gest.type === 'item' && gest.moved) boardRevert(gest);
  else if (gest.type === 'pinch' || gest.type === 'none') { view = {...lastTouch.view}; applyView(); }
  if (sel !== lastTouch.sel) { sel = lastTouch.sel; render(); }
  ls.set('palmHits', (ls.get('palmHits') || 0) + 1);
}
// v3.8.5: '펜 닿음'은 펜 신호가 최근(1.5초 안)에 있을 때만 유효 — 뗌 신호가 빠져도 오래 굳지 않게
let lastPenEvt = 0;
for (const ty of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) window.addEventListener(ty, e => { if (e.pointerType === 'pen') lastPenEvt = performance.now(); }, true);
const penActive = () => penDown && performance.now() - lastPenEvt < 1500;
// 글자 고치는 요소 위의 펜 = 스크리블로 감 (뗌 신호가 안 올 수 있으니 '펜 닿음'으로 세지 않음)
const toScribble = t => !!editing && !!t?.closest && ((editEl && (editEl.contains(t) || ielS.get(editing)?.contains(t))) || !!t.closest('.node.editing'));
window.addEventListener('pointerdown', e => {
  if (e.pointerType === 'pen') {
    if (toScribble(e.target)) return;
    penDown = true;
    // 필기 모드는 app.js가 처리 → 손이 먼저 만든 동작만 되돌림
    if (mode === 'ink' && gest && gest.type !== 'draw') { revertPalm(); }
    return;
  }
  if (e.pointerType !== 'touch' || !cur || !ls.get('penSeen') || !e.target.closest?.('#stage')) return;
  if (penActive() || performance.now() - penUpAt < PALM_AFTER) { e.preventDefault(); e.stopImmediatePropagation(); return; } // 손바닥
  lastTouch = {t: performance.now(), sel, view: {...view}};
}, true);
const penUp = e => { if (e.pointerType === 'pen') { penDown = false; penUpAt = performance.now(); } };
window.addEventListener('pointerup', penUp, true);
window.addEventListener('pointercancel', penUp, true);
// 손바닥으로 무시한 접촉의 나머지 이벤트도 막음
for (const t of ['pointermove', 'pointerup', 'pointercancel']) window.addEventListener(t, e => {
  if (e.pointerType === 'touch' && !ptrs.has(e.pointerId) && (penActive() || performance.now() - penUpAt < PALM_AFTER) && e.target.closest?.('#stage')) e.stopImmediatePropagation();
}, true);

/* ================= 13. 도구 접기·펼치기 =================
   왼쪽 도구 막대와 펜 도구 막대(편집 모드·필기 모드 공용)를 접어 화면을 넓게 쓴다. 상태는 기기에 기억. */
{
  const CHEV_L = '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>', CHEV_R = '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>';
  const tg = document.createElement('button'); tg.className = 'rtoggle'; tg.dataset.xtool = 'fold';
  $('rail').prepend(tg);
  const railUIx = () => { const m = !!ls.get('railMin'); $('editor').classList.toggle('rail-min', m); tg.innerHTML = (m ? CHEV_R : CHEV_L) + (m ? '펼치기' : '접기'); tg.title = m ? '도구 펼치기' : '도구 접기'; };
  tg.addEventListener('pointerdown', e => e.preventDefault());
  tg.onclick = () => { ls.set('railMin', !ls.get('railMin')); railUIx(); };
  railUIx();
}
function penToggleHTML() {
  const m = !!ls.get('penMin');
  return `<button class="pdt" title="${m ? '펜 도구 펼치기' : '펜 도구 접기'}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${m ? '<path d="M9 6l6 6-6 6"/>' : '<path d="M15 6l-6 6 6 6"/>'}</svg></button>`;
}
{
  const _r = renderPenBars;
  renderPenBars = function () {
    _r(); // inkBar·padPen·penDock 채움
    const m = !!ls.get('penMin');
    for (const bar of [$('inkBar'), penDock]) { bar.insertAdjacentHTML('afterbegin', penToggleHTML()); bar.classList.toggle('min', m); }
  };
  document.addEventListener('click', e => {
    if (!e.target.closest('.pdt')) return;
    ls.set('penMin', !ls.get('penMin')); renderPenBars();
  });
  renderPenBars();
}

/* ================= 14. 필기 설정 — 펜슬 다이어리와 같은 항목 =================
   펜 종류 · 떨림 보정 · 모서리 살리기 · 압력 감도 · 최소 굵기 · 획 끝 가늘게 + 시험 패드.
   바꾸면 이미 쓴 글씨에도 바로 적용된다 (획은 점과 압력만 저장하고 그릴 때 계산). */
const inkDlg = document.createElement('dialog');
inkDlg.id = 'inkDlg';
inkDlg.innerHTML = `<h2>필기 설정</h2>
  <section><strong>펜 종류</strong><div class="seg" id="inkKind">${PEN_KINDS.map(([k, l]) => `<button data-k="${k}">${l}</button>`).join('')}</div>
    <p>볼펜: 고른 굵기 · 만년필: 누르는 힘에 따라 굵기가 크게 변함 · 연필: 힘에 따라 진하기가 변함 · 마커: 일정한 굵기</p></section>
  <section><label class="rng">떨림 보정 <input type="range" id="inkSmooth" min="0" max="3" step="1"><output id="inkSmoothV"></output></label>
    <p>높일수록 매끄럽지만 글씨가 흘려 보일 수 있습니다. 또박또박 쓰려면 "끄기"나 "약하게"를 고르세요.</p>
    <label class="chk"><input type="checkbox" id="inkCorner"> 꺾이는 모서리 살리기 (ㄱ·ㄴ·ㅁ 같은 획을 또렷하게)</label></section>
  <section><strong>압력 감도</strong><div class="seg" id="inkPress"><button data-p="soft">둔하게</button><button data-p="normal">보통</button><button data-p="strong">민감하게</button></div>
    <label class="rng">최소 굵기 <input type="range" id="inkMin" min="0.5" max="3" step="0.1"><output id="inkMinV"></output></label>
    <label class="chk"><input type="checkbox" id="inkTaper"> 획 끝을 붓처럼 가늘게</label></section>
  <section><strong>시험 패드</strong><p>여기에 써 보고 설정을 바꾸면 바로 다시 그려집니다. 보드에 이미 쓴 글씨에도 함께 적용됩니다.</p>
    <svg id="testPad" viewBox="0 0 500 170"><g id="tpLines"></g><g id="tpInk"></g></svg>
    <div class="row"><button id="tpClear">패드 지우기</button><span class="sp"></span><button id="inkReset">기본값</button><button id="inkClose" class="pri">닫기</button></div></section>`;
document.body.appendChild(inkDlg);
$('tpLines').innerHTML = [44, 88, 132].map(y => `<line x1="0" y1="${y}" x2="500" y2="${y}" stroke="#d6e0f0" stroke-width="1"/>`).join('');
let tpStrokes = [], tpLive = null, tpLast = 0;
function drawTestPad() { $('tpInk').innerHTML = strokesHTML([...tpStrokes, ...(tpLive ? [tpLive] : [])]); }
function inkUI() {
  $('inkSmooth').value = INK.smooth; $('inkSmoothV').textContent = ['끄기', '약하게', '보통', '강하게'][INK.smooth];
  $('inkCorner').checked = INK.corner; $('inkTaper').checked = INK.taper;
  $('inkMin').value = INK.minW; $('inkMinV').textContent = INK.minW.toFixed(1) + '배';
  inkDlg.querySelectorAll('#inkPress button').forEach(b => b.classList.toggle('on', b.dataset.p === INK.press));
  inkDlg.querySelectorAll('#inkKind button').forEach(b => b.classList.toggle('on', b.dataset.k === (pen.k || 'ball')));
}
function redrawAllInk() {
  if (cur) {
    drawInk();
    if (cur.aink) cur.aink = cur.aink.map(s => ({...s})); // 붙은 글씨 그림 캐시 비우기
    for (const el of els.values()) { const ik = el.children[1]; if (ik) ik.dataset.v = ''; } // 손글씨 주제 다시 그리기
    render();
  }
  if ($('padDlg').open) drawPad();
}
function inkChanged() { ls.set('ink', INK); inkUI(); drawTestPad(); redrawAllInk(); }
function openInkSettings() { finishEdit(true); closePalette(); inkUI(); drawTestPad(); inkDlg.showModal(); }
$('inkSmooth').oninput = e => { INK.smooth = +e.target.value; inkChanged(); };
$('inkMin').oninput = e => { INK.minW = +e.target.value; inkChanged(); };
$('inkCorner').onchange = e => { INK.corner = e.target.checked; inkChanged(); };
$('inkTaper').onchange = e => { INK.taper = e.target.checked; inkChanged(); };
$('inkPress').addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) { INK.press = b.dataset.p; inkChanged(); } });
$('inkKind').addEventListener('click', e => {
  const b = e.target.closest('[data-k]'); if (!b) return;
  pen.k = b.dataset.k; if (pen.t !== 'pen') pen.t = 'pen'; ls.set('pen', pen); renderPenBars(); inkUI();
  tpStrokes = tpStrokes.map(s => s.h ? s : {...s, t: pen.k === 'ball' ? undefined : pen.k}); drawTestPad(); // 시험 패드는 새 펜으로 다시
});
$('inkReset').onclick = () => { INK = {...INK_DEF}; inkChanged(); };
$('inkClose').onclick = () => inkDlg.close();
$('tpClear').onclick = () => { tpStrokes = []; drawTestPad(); };
inkDlg.addEventListener('click', e => { if (e.target === inkDlg) inkDlg.close(); });
{
  const tp = $('testPad');
  const tpPt = e => { const r = tp.getBoundingClientRect(), k = 500 / r.width; return [r1((e.clientX - r.left) * k), r1((e.clientY - r.top) * k), Math.round((e.pointerType === 'pen' ? (e.pressure || 0.5) : 0.5) * 100)]; };
  tp.addEventListener('pointerdown', e => {
    e.preventDefault(); try { tp.setPointerCapture(e.pointerId); } catch {}
    tpLast = e.timeStamp; tpLive = {c: pen.t === 'er' ? PENC[0] : pen.c, w: PENW[pen.z], h: pen.t === 'hl' ? 1 : 0, ...penKindProp(), p: tpPt(e)}; drawTestPad();
  });
  tp.addEventListener('pointermove', e => {
    if (!tpLive) return; e.preventDefault();
    const list = e.getCoalescedEvents?.() || [];
    for (const ce of (list.length ? list : [e])) { if (ce.timeStamp <= tpLast) continue; tpLast = ce.timeStamp; tpLive.p.push(...tpPt(ce)); }
    drawTestPad();
  });
  const end = () => { if (tpLive) { tpStrokes.push(tpLive); tpLive = null; drawTestPad(); } };
  tp.addEventListener('pointerup', end); tp.addEventListener('pointercancel', end);
  tp.addEventListener('touchstart', e => e.preventDefault(), {passive: false});
}
// 펜 막대마다 [설정] 단추, 메뉴·명령 팔레트에도
{
  const _r = renderPenBars;
  renderPenBars = function () {
    _r();
    const kind = (PEN_KINDS.find(k => k[0] === (pen.k || 'ball')) || PEN_KINDS[0])[1];
    for (const bar of [$('inkBar'), penDock, $('padPen')]) bar.insertAdjacentHTML('beforeend', `<span class="vsep"></span><button class="pset" title="필기 설정">${kind} ⚙</button>`);
  };
  document.addEventListener('click', e => { if (e.target.closest('.pset')) openInkSettings(); });
  renderPenBars();
  const b = document.createElement('button'); b.textContent = '필기 설정 (펜 종류·떨림 보정·압력)'; b.onclick = () => { $('moreMenu').hidden = true; openInkSettings(); };
  $('mPenWrite').after(b);
  COMMANDS.push(['필기 설정', '', '펜 종류 떨림 보정 압력 감도 굵기 붓 만년필 연필 마커 볼펜', openInkSettings]);
}

/* ================= 15. 도구 막대 옮기기 · 가로/세로 · 펜슬로 선택 켜기/끄기 =================
   왼쪽 도구 막대와 펜 도구 막대에 손잡이(끌어서 옮기기, 두 번 누르면 원래 자리)와 가로/세로 단추.
   필기 모드도 같은 펜 막대를 쓴다 (예전 위쪽 inkBar는 숨김). */
const GRIP = '<svg viewBox="0 0 24 24"><circle cx="9" cy="6" r="1.4"/><circle cx="15" cy="6" r="1.4"/><circle cx="9" cy="12" r="1.4"/><circle cx="15" cy="12" r="1.4"/><circle cx="9" cy="18" r="1.4"/><circle cx="15" cy="18" r="1.4"/></svg>';
const ORIENT = o => `<svg viewBox="0 0 24 24">${o === 'v' ? '<rect x="3" y="9" width="18" height="6" rx="2"/><path d="M8 4l4-2 4 2"/>' : '<rect x="9" y="3" width="6" height="18" rx="2"/><path d="M4 8l-2 4 2 4"/>'}</svg>`;
const movers = [];
const RSZ = '<svg viewBox="0 0 24 24"><path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/></svg>';
/* el: 옮길 창, key: 저장 이름, defO: 'v'|'h'(막대) 또는 'p'(설정창: 가로·세로 둘 다 크기 조절)
   opt.orient: 가로/세로 단추, opt.auto: 내용이 다시 그려져도 손잡이를 자동으로 다시 붙임 */
function makeMovable(el, key, defO, opt = {}) {
  const panel = defO === 'p';
  const st = {x: null, y: null, o: defO, len: null, w: null, h: null, ...(ls.get(key) || {})};
  if (panel) st.o = 'p';
  el.classList.add('movable', panel ? 'mpanel' : 'mbar');
  const save = () => ls.set(key, st);
  const S = (k, v) => { if (el.style[k] !== v) el.style[k] = v; };
  const ensure = () => {
    if (!el.querySelector(':scope > .grip')) el.insertAdjacentHTML('afterbegin', `<button class="grip" title="끌어서 옮기기 (두 번 누르면 원래 자리·크기)">${GRIP}</button>` + (opt.orient ? '<button class="orient"></button>' : ''));
    if (!el.querySelector(':scope > .rszb')) el.insertAdjacentHTML('beforeend', `<button class="rszb" title="끌어서 길이 늘이기·줄이기">${RSZ}</button>`);
  };
  const apply = () => {
    ensure();
    if (!panel) { el.classList.toggle('vert', st.o === 'v'); el.classList.toggle('horz', st.o === 'h'); }
    el.querySelectorAll(':scope > .orient').forEach(b => { const t = st.o === 'v' ? '가로로 놓기' : '세로로 놓기'; if (b.title !== t) { b.innerHTML = ORIENT(st.o); b.title = t; } });
    const ed = $('editor').getBoundingClientRect();
    // 길이(크기)
    if (panel) {
      S('width', st.w ? Math.min(st.w, ed.width - 8) + 'px' : ''); S('maxWidth', st.w ? 'none' : '');
      S('height', st.h ? Math.min(st.h, ed.height - 8) + 'px' : ''); S('maxHeight', st.h ? 'none' : '');
      S('overflow', st.w || st.h ? 'auto' : '');
    } else {
      const main = st.o === 'v' ? 'height' : 'width', other = main === 'height' ? 'width' : 'height';
      S(other, ''); S(main, st.len ? Math.min(st.len, (main === 'height' ? ed.height : ed.width) - 8) + 'px' : '');
      S(main === 'height' ? 'maxHeight' : 'maxWidth', st.len ? 'none' : '');
      S(main === 'height' ? 'maxWidth' : 'maxHeight', '');
    }
    // 위치
    if (st.x == null) { el.classList.remove('moved'); if (!panel) { S('left', ''); S('top', ''); } return; }
    el.classList.add('moved');
    // 화면 안으로 맞춘 값은 저장값(st)을 바꾸지 않는다 → 안드로이드 키보드가 잠깐 화면을 줄여도 자리가 그대로
    let x = st.x, y = st.y;
    if (!el.hidden && el.offsetParent) {
      if (!panel && !st.len) {
        if (st.o === 'v') S('maxHeight', `${Math.max(120, ed.height - Math.max(4, y) - 10)}px`);
        else S('maxWidth', `${Math.max(160, ed.width - Math.max(4, x) - 10)}px`);
      }
      const r = el.getBoundingClientRect();
      x = Math.round(Math.min(Math.max(4, x), Math.max(4, ed.width - r.width - 4)));
      y = Math.round(Math.min(Math.max(4, y), Math.max(4, ed.height - r.height - 4)));
    }
    el._cx = x; el._cy = y;
    S('left', x + 'px'); S('top', y + 'px');
  };
  let drag = null;
  el.addEventListener('pointerdown', e => {
    const g = e.target.closest('.grip, .rszb'); if (!g || g.parentElement !== el) return;
    e.preventDefault(); e.stopPropagation();
    const r = el.getBoundingClientRect(), ed = $('editor').getBoundingClientRect();
    drag = {id: e.pointerId, rs: g.classList.contains('rszb'), sx: e.clientX, sy: e.clientY, x0: r.left - ed.left, y0: r.top - ed.top, w0: r.width, h0: r.height,
      k: !el.classList.contains('moved') && getComputedStyle(el).transform !== 'none' ? 2 : 1, moved: false}; // 가운데 맞춤 막대는 양쪽으로 늘어남
    try { el.setPointerCapture(e.pointerId); } catch {}
  });
  el.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    if (drag.rs) {
      if (panel) { st.w = Math.round(Math.max(180, drag.w0 + dx)); st.h = Math.round(Math.max(90, drag.h0 + dy)); }
      else if (st.o === 'v') st.len = Math.round(Math.max(110, drag.h0 + dy));
      else st.len = Math.round(Math.max(130, drag.w0 + dx * drag.k));
    } else { st.x = drag.x0 + dx; st.y = drag.y0 + dy; }
    apply();
    if (!drag.rs && el._cx != null) { st.x = el._cx; st.y = el._cy; } // 끌어 놓은 자리는 화면 안 값으로 저장
  });
  const up = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const g = drag; drag = null;
    if (g.moved) { save(); el._dragEnd = Date.now(); return; }
    if (g.rs) return;
    const now = Date.now(); // 손잡이를 두 번 누르면 원래 자리·크기
    if (el._gripTap && now - el._gripTap < 400) { st.x = st.y = st.len = st.w = st.h = null; apply(); save(); toast('원래 자리·크기로 돌렸어요'); el._gripTap = 0; }
    else el._gripTap = now;
  };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('click', e => {
    if (e.target.closest('.grip, .rszb')?.parentElement === el) { e.stopPropagation(); return; }
    const b = e.target.closest('.orient'); if (!b || b.parentElement !== el) return;
    e.stopPropagation(); st.o = st.o === 'v' ? 'h' : 'v'; st.len = null; apply(); save();
  }, true);
  if (opt.auto) { // 내용을 새로 그리거나 다른 코드가 위치를 정해도 내가 정한 자리·크기를 지킴
    let busy = false;
    new MutationObserver(() => { if (busy) return; busy = true; try { apply(); } finally { Promise.resolve().then(() => busy = false); } })
      .observe(el, {childList: true, attributes: true, attributeFilter: ['hidden', 'style']});
  }
  const m = {el, st, apply}; movers.push(m); return m;
}
window.addEventListener('resize', () => movers.forEach(m => m.apply()));
const moveBtns = () => `<button class="grip" title="끌어서 옮기기 (두 번 누르면 원래 자리·크기)">${GRIP}</button><button class="orient"></button>`;

// 왼쪽 도구 막대
$('rail').insertAdjacentHTML('afterbegin', moveBtns());
for (const b of $('rail').querySelectorAll(':scope > .grip, :scope > .orient')) b.addEventListener('pointerdown', e => { if (!b.classList.contains('grip')) e.preventDefault(); });
const railMover = makeMovable($('rail'), 'railPos', 'v', {orient: true});
railMover.apply();

// 펜 도구 막대 (편집·필기 모드 공용) + 펜슬로 선택 켜기/끄기
const penMover = makeMovable(penDock, 'penPos', 'h', {orient: true});
const pselHTML = () => `<button class="psel${penWrites ? '' : ' on'}" title="${penWrites ? '지금: 펜슬로 씀 · 누르면 펜슬로 고르기·옮기기' : '지금: 펜슬로 고르고 옮김 · 누르면 펜슬로 쓰기'}">${penWrites ? '펜슬: 쓰기' : '펜슬: 선택'}</button>`;   // 지금 상태를 그대로 보여 줌
{
  const _r = renderPenBars;
  renderPenBars = function () {
    _r();
    penDock.insertAdjacentHTML('afterbegin', moveBtns());
    penDock.querySelector('.pdt')?.insertAdjacentHTML('afterend', pselHTML());
    penMover?.apply();
  };
  penDock.addEventListener('click', e => { if (e.target.closest('.psel')) setPenWrites(!penWrites); });
  const _setPW = setPenWrites;
  setPenWrites = function (on) { _setPW(on); renderPenBars(); };
}
// 펜 막대 보이기: 필기 모드이거나, 펜슬을 쓴 기기의 편집 모드
penDockUI = function () {
  const show = !!cur && !presenting && (mode === 'ink' || !!ls.get('penSeen'));
  penDock.hidden = !show;
  penDock.classList.toggle('inkmode-dock', mode === 'ink');
  if (show && !penDock.firstChild) renderPenBars();
  if (show) penMover.apply();
};
renderPenBars(); penDockUI();

/* ================= 16. 선택·설정 창도 옮기기 · 길이 조절 =================
   선택 막대(노드·요소), 도구를 고르면 뜨는 설정창, 색·모양 창 */
// 선택 막대·색 창은 항상 선택한 요소 바로 위·아래에 붙음 (v3.6.3: 끌어 옮기기 없앰, 예전에 옮겨 둔 자리 지움)
for (const k of ['pos:nodeBar', 'pos:itemBar', 'pos:colorFly']) localStorage.removeItem('mm:' + k);
makeMovable($('itemFly'), 'pos:itemFly', 'p', {auto: true});
makeMovable($('styleFly'), 'pos:styleFly', 'p', {auto: true});

/* ================= 17. 안드로이드 대응 =================
   - 뒤로 가기(제스처·버튼): 열린 창·메뉴·발표를 먼저 닫는다 (CloseWatcher, 크롬 120+)
   - 화면 위 '목록으로' 단추가 기록을 쌓지 않게 (뒤로 가기 두 번 문제)
   - 갤럭시 S펜 옆 단추를 누른 채 쓰면 지우개
   - 길게 누를 때 뜨는 메뉴·글자 선택 막기 */
{
  // 닫을 수 있는 것들 (위에 있는 것부터)
  const OV = [
    ['presenting', () => presenting, () => endPresent()],
    ['inkDlg', null, null], // dialog는 브라우저가 알아서 닫음
    ['noteFly', () => !noteFly.hidden, () => closeNote()],
    ['colorFly', () => !$('colorFly').hidden, () => { $('colorFly').hidden = true; }],
    ['styleFly', () => !$('styleFly').hidden, () => { $('styleFly').hidden = true; }],
    ['itemFly', () => !$('itemFly').hidden, () => { $('itemFly').hidden = true; $('itemFly')._insert = null; }],
    ['moreMenu', () => !$('moreMenu').hidden, () => { $('moreMenu').hidden = true; }],
    ['findBox', () => !findBox.hidden, () => closeFind()],
    ['insp', () => !$('insp').hidden, () => window.closeInspector?.()],
    ['layers', () => !layers.hidden, () => setLayers(false)],
    ['select', () => !!cur && !$('editor').hidden && (sel != null || msel.size > 0), () => { clearMulti?.(true); select(null); }],
  ].filter(o => o[1]);
  const anyOpen = () => OV.some(o => { try { return o[1](); } catch { return false; } });
  let watcher = null;
  const isAndroid = /Android/i.test(navigator.userAgent); // 데스크톱에선 Esc가 겹치지 않게 안드로이드만
  const sync = () => {
    if (!isAndroid || typeof CloseWatcher !== 'function') return;
    if (anyOpen() && !watcher) {
      try {
        watcher = new CloseWatcher();
        watcher.onclose = () => {
          watcher = null;
          const o = OV.find(o => { try { return o[1](); } catch { return false; } });
          if (o) o[2]();
          setTimeout(sync, 0); // 아직 열린 게 있으면 다음 뒤로 가기도 받기
        };
      } catch { watcher = null; }
    } else if (!anyOpen() && watcher) { const w = watcher; watcher = null; w.onclose = null; w.destroy(); }
  };
  window.androidBackSync = sync;
  window.androidBackTest = () => (watcher ? (watcher.requestClose(), true) : false); // 시험용: 뒤로 가기 흉내
  const mo = new MutationObserver(() => queueMicrotask(sync));
  mo.observe($('editor'), {attributes: true, attributeFilter: ['hidden', 'class']});
  for (const el of [noteFly, $('colorFly'), $('styleFly'), $('itemFly'), $('moreMenu'), findBox, layers, $('insp'), $('nodeBar'), $('itemBar')]) mo.observe(el, {attributes: true, attributeFilter: ['hidden']});
  if (isAndroid) for (const ev of ['pointerup', 'keyup', 'hashchange']) window.addEventListener(ev, () => setTimeout(sync, 0));

  // '목록으로' 단추: 목록에서 들어왔으면 기록을 되돌린다
  let fromHome = !location.hash;
  window.addEventListener('hashchange', e => {
    let was = ''; try { was = new URL(e.oldURL).hash; } catch {} const now = location.hash;
    if (/^#m-/.test(now)) fromHome = !was; else if (!now) fromHome = true;
  });
  $('back').onclick = () => { if (fromHome && /^#m-/.test(location.hash) && history.length > 1) history.back(); else location.hash = ''; };

  // S펜 옆 단추(오른쪽 버튼) 또는 지우개 끝 → 그 획만 지우개
  const penErase = e => e.pointerType === 'pen' && !!((e.buttons & 32) || (e.buttons & 2) || e.button === 5 || e.button === 2);
  // 지우개로 바꿔 둔 상태는 펜을 떼거나(어느 펜 포인터든), 다음 펜 누름이 오면 반드시 되돌린다 (이벤트가 빠져도 'er'로 남지 않게)
  let eraseKeep = null;
  const eraseRestore = () => { if (eraseKeep !== null) { pen.t = eraseKeep; eraseKeep = null; } };
  window.addEventListener('pointerdown', e => { // window capture = 펜 그리기 처리(document)보다 먼저
    if (e.pointerType !== 'pen') return;
    eraseRestore();
    if (!penErase(e) || pen.t === 'er') return;
    eraseKeep = pen.t; pen.t = 'er';
  }, true);
  for (const ev of ['pointerup', 'pointercancel']) window.addEventListener(ev, e => { if (e.pointerType === 'pen') eraseRestore(); }, true);
  window.addEventListener('blur', eraseRestore);

  // 길게 누르기 메뉴 막기 (글 고치는 곳·입력 칸은 그대로)
  $('editor').addEventListener('contextmenu', e => { if (!e.target.closest('input,textarea,.editing,[contenteditable="true"],[contenteditable="plaintext-only"]')) e.preventDefault(); });
}

/* ================= 18. 쓰는 동안 미니맵·확대 막대가 손바닥에 눌리지 않게 =================
   - 펜슬이 화면에 닿으면 오른쪽 아래 미니맵·확대 막대를 흐리게 하고 손이 닿아도 반응하지 않게 (뗀 뒤 1.5초 지나면 원래대로)
   - 손바닥이 펜슬보다 먼저 미니맵에 닿아 화면이 움직였으면, 곧이어 펜슬이 닿을 때 화면 위치를 되돌림 */
{
  const ed = $('editor'), WRITE_HOLD = 1500;
  let writeT = 0, miniTouch = null; // {id, t, view, cancelled}
  const quietEls = () => [document.getElementById('minimap'), document.getElementById('zoomBar')].filter(el => el && !el.hidden && el.offsetParent !== null);
  // 흐려진 동안엔 손이 그 자리(아래 화면)에 닿아도 손바닥으로 봄
  const isQuiet = (el, x, y) => el?.closest?.('#minimap,#zoomBar,#rail,.tbar,#brPill,#nodeBar,#itemBar') ||   /* v3.22 막대도: 쓰는 중 손바닥 터치는 버림(펜슬은 통과) */ (ed.classList.contains('writing') && quietEls().some(q => { const r = q.getBoundingClientRect(); return x >= r.left - 8 && x <= r.right + 8 && y >= r.top - 8 && y <= r.bottom + 8; }));
  const palmIds = new Set();
  window.addEventListener('pointerdown', e => {
    if (e.pointerType === 'pen') {
      if (e.target.closest?.('#stage') && !toScribble(e.target) && (mode === 'ink' || penWrites)) { clearTimeout(writeT); ed.classList.add('writing'); } // 펜슬로 선택하는 설정이면 흐리지 않음
      // 손바닥이 먼저 미니맵을 건드린 경우 → 그 이동을 되돌리고 남은 움직임은 무시
      if (miniTouch && !miniTouch.cancelled && performance.now() - miniTouch.t < PALM_BEFORE) {
        view = {...miniTouch.view}; applyView(); miniTouch.cancelled = true; window.extrasSoon?.();
      }
      return;
    }
    if (e.pointerType !== 'touch' || !isQuiet(e.target, e.clientX, e.clientY)) return;
    // 쓰는 중이거나 막 뗀 직후의 손 = 손바닥
    if (penActive() || performance.now() - penUpAt < PALM_AFTER || ed.classList.contains('writing')) { e.preventDefault(); e.stopImmediatePropagation(); palmIds.add(e.pointerId); return; }
    miniTouch = {id: e.pointerId, t: performance.now(), view: {...view}, cancelled: false};
  }, true);
  for (const t of ['pointermove', 'pointerup', 'pointercancel']) window.addEventListener(t, e => {
    if (e.pointerType !== 'touch') return;
    if (palmIds.has(e.pointerId)) { e.stopImmediatePropagation(); if (t !== 'pointermove') palmIds.delete(e.pointerId); return; }
    if (miniTouch?.cancelled && e.pointerId === miniTouch.id) { e.stopImmediatePropagation(); if (t !== 'pointermove') miniTouch = null; }
  }, true);
  const penLift = e => {
    if (e.pointerType !== 'pen') return;
    clearTimeout(writeT); writeT = setTimeout(() => ed.classList.remove('writing'), WRITE_HOLD);
  };
  window.addEventListener('pointerup', penLift, true);
  window.addEventListener('pointercancel', penLift, true);
  const endWrite = () => { clearTimeout(writeT); ed.classList.remove('writing'); };
  window.addEventListener('hashchange', endWrite);
  window.addEventListener('blur', endWrite); // 앱 전환·화면 잠금으로 펜 뗌 신호가 안 와도 풀림
  document.addEventListener('visibilitychange', () => { if (document.hidden) endWrite(); });
}

/* v3.25 M15: 처음 키보드를 쓸 때 한 번만 위쪽 안내 띠 (도구 막대 바로 아래, 주제를 가리지 않게) */
document.addEventListener('keydown', e => {
  if (!cur || $('editor').hidden || ls.get('keyHint1')) return;
  if (!(matchMedia('(hover:hover)').matches || e.key === 'Tab' || e.key.startsWith('Arrow'))) return;
  ls.set('keyHint1', 1);
  const mac = /Mac|iPhone|iPad/.test(navigator.platform), h = document.createElement('div');
  h.id = 'keyHint'; h.setAttribute('role', 'status');
  h.innerHTML = `<span><b>Tab</b> 하위 · <b>Enter</b> 같은 단계 · <b>${mac ? '⌘' : 'Ctrl'}+/</b> 단축키 모두 보기 · 글 쓰는 중이 아니면 <b>P</b> 펜 <b>E</b> 지우개 <b>V</b> 선택</span><button type="button">닫기</button>`;
  h.querySelector('button').onclick = () => h.remove();
  $('editor').appendChild(h); setTimeout(() => h.remove(), 12000);
}, true);

/* v3.25 M11: 주제 밖에서 쓴 필기라도 주제 테두리에서 40pt(화면 기준) 안이면 그 주제에 붙어 함께 움직임.
   여러 주제를 감싸는 큰 획·형광펜은 붙이지 않음 */
{
  const _cd = commitDraw;
  commitDraw = function (g) {
    try {
      if (g && !g.anchor && g.s && !g.s.h && g.s.p?.length >= 3 && cur) {
        const P = g.s.p; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (let i = 0; i < P.length; i += 3) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); y0 = Math.min(y0, P[i + 1]); y1 = Math.max(y1, P[i + 1]); }
        const lim = 40 / (view.k || 1); let best = null, bd = Infinity, covers = 0;
        for (const [id, el] of els) {
          if (el.hidden) continue; const n = cur.nodes[id], s = sz.get(id); if (!n || !s) continue;
          const nx0 = n.x - s.w / 2, nx1 = n.x + s.w / 2, ny0 = n.y - s.h / 2, ny1 = n.y + s.h / 2;
          if (x0 <= nx0 && x1 >= nx1 && y0 <= ny0 && y1 >= ny1) covers++;
          const d = Math.hypot(Math.max(0, nx0 - x1, x0 - nx1), Math.max(0, ny0 - y1, y0 - ny1));
          if (d < bd) { bd = d; best = id; }
        }
        if (best && bd <= lim && covers < 2) g.anchor = best;
      }
    } catch {}
    return _cd.apply(this, arguments);
  };
}
