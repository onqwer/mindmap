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
  extraRaf = requestAnimationFrame(() => { extraRaf = 0; if (!cur || $('editor').hidden) return; cullAndLod(); drawMini(); });
}
{
  const _render = render, _applyView = applyView, _select = select;
  render = function () { _render(); if (cur) { paintMulti(); extrasSoon(); } };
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
let miniOn = ls.get('mini') ?? innerWidth > 700, miniMap = null;
function setMini(on) { miniOn = on; ls.set('mini', on); mini.hidden = !on; if (on) drawMini(); }
setMini(miniOn);
mini.querySelector('.mmx').onclick = () => setMini(false);
function drawMini() {
  if (!miniOn || !cur) return;
  const W = 200, H = 130, dpr = devicePixelRatio || 1;
  if (miniCv.width !== W * dpr) { miniCv.width = W * dpr; miniCv.height = H * dpr; }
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
    R(b, id === cur.root ? '#2b2f36' : (INF.get(id)?.col || '#868e96'));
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
  miniCv.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); drag = true; miniCv.setPointerCapture(e.pointerId); go(e); });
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
    for (const n of Object.values(cur.nodes)) if (norm(n.t).includes(q)) findRes.push(n.id);
    for (const it of Object.values(cur.items)) if (norm(textOfItem(it)).includes(q)) findRes.push(it.id);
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
    + '<span class="vsep"></span><button data-mact="dup">복제</button><button data-mact="del" class="danger">삭제</button><button data-mact="none">해제</button>';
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
  else if (b.dataset.mact === 'none') clearMulti();
});

// 범위 선택 도구 단추(왼쪽 막대) — 손가락·펜으로도 여러 개 고를 수 있게
{
  const btn = document.createElement('button');
  btn.dataset.xtool = 'lasso'; btn.title = '끌어서 여러 개 선택 (PC: Shift+끌기)';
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
  // 빈 곳: Shift+끌기 또는 범위 도구 → 사각형 선택
  if (!onElem(t) && (e.shiftKey || lassoMode)) {
    e.preventDefault(); e.stopImmediatePropagation(); finishEdit(true);
    try { stage.setPointerCapture(e.pointerId); } catch {}
    mdrag = {type: 'band', id: e.pointerId, sx: e.clientX, sy: e.clientY, add: e.shiftKey && msel.size ? new Set(msel) : null};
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
    mdrag.on = mdrag.nodes.map(id => [cur.nodes[id].x, cur.nodes[id].y]);
    mdrag.oi = mdrag.items.map(id => [cur.items[id].x, cur.items[id].y]);
    mdrag.ok = mdrag.ink.map(i => cur.ink[i].p.slice());
  }
  const ddx = dx / view.k, ddy = dy / view.k;
  mdrag.nodes.forEach((id, i) => { cur.nodes[id].x = r1(mdrag.on[i][0] + ddx); cur.nodes[id].y = r1(mdrag.on[i][1] + ddy); });
  mdrag.items.forEach((id, i) => { cur.items[id].x = r1(mdrag.oi[i][0] + ddx); cur.items[id].y = r1(mdrag.oi[i][1] + ddy); });
  mdrag.ink.forEach((si, i) => { const P = cur.ink[si].p, O = mdrag.ok[i]; for (let j = 0; j < P.length; j += 3) { P[j] = r1(O[j] + ddx); P[j + 1] = r1(O[j + 1] + ddy); } });
  placeItems(mdrag.items); position(); drawLinks(); if (mdrag.ink.length) drawInk();
}, true);
function endMulti(e) {
  if (!mdrag || e.pointerId !== mdrag.id) return;
  e.stopImmediatePropagation();
  const g = mdrag; mdrag = null;
  if (g.type === 'band') {
    band.hidden = true;
    const [x0, y0] = toWorld(Math.min(g.sx, e.clientX), Math.min(g.sy, e.clientY));
    const [x1, y1] = toWorld(Math.max(g.sx, e.clientX), Math.max(g.sy, e.clientY));
    if (Math.abs(e.clientX - g.sx) < 4 && Math.abs(e.clientY - g.sy) < 4) { if (!g.add) { clearMulti(); if (sel) { sel = null; render(); } } return; }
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
  if (!cur || $('editor').hidden || $('padDlg').open || $('tplDlg').open) return;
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
  if (e.key === 'F5') { e.preventDefault(); e.stopImmediatePropagation(); startPresent(); return; }
  if (mod && k === 'a') { e.preventDefault(); e.stopImmediatePropagation(); selectAll(); return; }
  if (!mod && !e.altKey && !sel && !msel.size) {
    if (k === 'm') { e.preventDefault(); setMini(!miniOn); return; }
    if (k === 'p') { e.preventDefault(); clickTool('pen')(); return; }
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
