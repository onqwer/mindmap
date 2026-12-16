'use strict';
/* ================= 2차 편집 강화 (v3.3) =================
   1. 묶기(Ctrl+G)·풀기(Ctrl+Shift+G) · 잠금(Ctrl+Shift+L)
   2. 서식 복사(Ctrl+Alt+C / 붙이기 Ctrl+Alt+V, 막대의 [서식 복사] → 다음에 누른 요소에 적용)
   3. 보드 요소 8방향 크기 조절 손잡이 (Shift: 비율 유지)
   4. 도형 채우기 방식 (채움·테두리만·점선·옅게) — 그리기는 board.js shapeStyle
   5. 연결선 끝점 손잡이(끌어서 다른 요소로 옮기기) · ＋ 손잡이를 끌어 바로 연결
   6. 주제 아이콘·태그·진행률 (서식 패널 '주제' 탭)
   7. 개요 패널에서 글 고치기 (선택한 줄 한 번 더 누르기/두 번 누르기 · Enter 새 줄 · Tab 들여쓰기) */
// 구형 사파리(15.3 이하)에는 캔버스 roundRect가 없어 그림 내보내기가 멈춤 → 대신 그리기
if (window.CanvasRenderingContext2D && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r = 0) {
    let a = Array.isArray(r) ? r : [r]; a = a.length === 1 ? [a[0], a[0], a[0], a[0]] : a.length === 2 ? [a[0], a[1], a[0], a[1]] : a.length === 3 ? [a[0], a[1], a[2], a[1]] : a;
    const L = Math.min(Math.abs(w), Math.abs(h)) / 2, [tl, tr, br, bl] = a.map(v => Math.min(L, +v || 0));
    this.moveTo(x + tl, y); this.arcTo(x + w, y, x + w, y + h, tr); this.arcTo(x + w, y + h, x, y + h, br);
    this.arcTo(x, y + h, x, y, bl); this.arcTo(x, y, x + w, y, tl); this.closePath();
  };
}
{
const ED = $('editor');
const selItems = () => (msel.size ? [...msel] : sel ? [sel] : []).filter(id => cur?.items[id]);
const locked = id => !!cur?.items[id]?.lk;
const typingIn = t => t?.matches?.('input,textarea,[contenteditable="true"],[contenteditable="plaintext-only"]');
const elemAt = (x, y, skip) => { // 손가락·펜 아래의 요소 id
  for (const el of document.elementsFromPoint(x, y)) {
    if (el.closest('#qadd,#rsz8,#eends')) continue;
    const it = el.closest('.item'); if (it && it.dataset.iid !== skip) return it.dataset.iid;
    const nd = el.closest('.node'); if (nd && !nd.hidden && nd.dataset.id !== skip) return nd.dataset.id;
    if (el === stage) return null;
  }
  return null;
};

/* ---------- 1. 묶기 · 잠금 ---------- */
const members = g => Object.values(cur.items).filter(i => i.g === g).map(i => i.id);
function groupSel() {
  const ids = selItems(); if (ids.length < 2) return toast('묶을 보드 요소를 2개 이상 고르세요');
  finishEdit(true); mark(); const g = uid(); ids.forEach(id => cur.items[id].g = g); render(); save();
  toast(`${ids.length}개를 묶었어요 · 풀기 Ctrl+Shift+G`);
}
function ungroupSel() {
  const gs = new Set(selItems().map(id => cur.items[id].g).filter(Boolean)); if (!gs.size) return toast('묶인 요소가 아니에요');
  finishEdit(true); mark(); for (const it of Object.values(cur.items)) if (gs.has(it.g)) delete it.g; render(); save(); toast('묶음을 풀었어요');
}
function lockSel() {
  const ids = selItems(); if (!ids.length) return toast('잠글 보드 요소를 고르세요');
  const on = !ids.every(locked); finishEdit(true); mark();
  ids.forEach(id => { if (on) cur.items[id].lk = true; else delete cur.items[id].lk; }); render(); save();
  toast(on ? '잠갔어요 · 옮기기·크기·지우기가 막혀요' : '잠금을 풀었어요');
}
{
  const _ti = tapItem;
  tapItem = function (id, cell) {
    if (painter && !connectFrom) { applyPaint(id); return; }
    const it = cur.items[id];
    if (it?.g && !connectFrom && sel !== id && !msel.has(id)) { const m = members(it.g); if (m.length > 1) { finishEdit(true); setMulti(m); return; } }
    _ti(id, cell);
  };
  const _tn = tapNode; tapNode = function (id) { if (painter && !connectFrom) { applyPaint(id); return; } _tn(id); };
  const _gf = groupFor;
  groupFor = function (it) { const g = _gf(it); if (it.g) for (const id of members(it.g)) if (!g.items.includes(id) && !locked(id)) g.items.push(id); return g; };
  const _mb = moveBy; moveBy = function (ids, deltas) { return _mb(ids.filter(id => !locked(id)), deltas); };
  // 잠긴 요소를 끌면 화면 이동
  const _bd = boardDown;
  boardDown = function (e) { const r = _bd(e); if (r && gest?.type === 'item' && locked(gest.iid)) { gest.lk = true; gest.vx = view.x; gest.vy = view.y; } return r; };
  const _bm = boardMove;
  boardMove = function (e) {
    const g = gest;
    if (g?.lk) { const dx = e.clientX - g.sx, dy = e.clientY - g.sy; if (!g.moved && Math.hypot(dx, dy) < 7) return; g.moved = g.pan = true; view.x = g.vx + dx; view.y = g.vy + dy; applyView(); return; }
    _bm(e);
  };
  const _be = boardEnd;
  boardEnd = function (g, e) {
    if (g?.pan) { saveViewSoon(); return; }
    if (painter && g?.type === 'edge' && !g.moved && e.type === 'pointerup') { applyPaint(g.eid); return; }
    _be(g, e);
  };
  const _br = boardResizeDown; boardResizeDown = function (e, id) { if (locked(id)) { toast('잠긴 요소예요'); return; } _br(e, id); };
  const _di = delItem; delItem = function (id) { if (locked(id)) { toast('잠긴 요소는 지울 수 없어요 (잠금을 먼저 푸세요)'); return; } _di(id); }; // 1개 남은 묶음은 renderItems에서 정리
  // 복제한 것은 원래 묶음에 들어가지 않게
  const _dup = dupItem; dupItem = function (id) { _dup(id); if (sel !== id && cur.items[sel]?.g) { delete cur.items[sel].g; render(); } };
  const _dmu = dupMulti; dupMulti = function () { _dmu(); const gm = new Map(); for (const id of msel) { const it = cur.items[id]; if (it?.g) { if (!gm.has(it.g)) gm.set(it.g, uid()); it.g = gm.get(it.g); } } if (gm.size) { render(); save(); } };
  const _dm = deleteMulti;
  deleteMulti = function () {
    const lk = [...msel].filter(locked); lk.forEach(id => msel.delete(id));
    if (!msel.size) { toast('잠긴 요소는 지울 수 없어요'); render(); return; }
    _dm(); if (lk.length) toast(`잠긴 요소 ${lk.length}개는 빼고 지웠어요`);
  };
  const _ri = renderItems;
  renderItems = function () {
    // 하나만 남은 묶음 정리 (지우기·잘라내기 뒤) — 데이터만 고치고 되돌리기 기록은 남기지 않음
    const cnt = new Map(); for (const it of Object.values(cur.items)) if (it.g) cnt.set(it.g, (cnt.get(it.g) || 0) + 1);
    for (const it of Object.values(cur.items)) if (it.g && cnt.get(it.g) < 2) delete it.g;
    _ri(); for (const [id, el] of ielS) { const it = cur.items[id]; el.classList.toggle('locked', !!it?.lk); el.classList.toggle('grouped', !!it?.g); } };
}

/* ---------- 2. 서식 복사 ---------- */
let painter = null;
const IKEYS = ['c', 'tc', 'bc', 'sk', 'fs', 'fw', 'fl'], NKEYS = ['c', 'sh', 'ln', 'lw', 'ar', 'fw', 'fs', 'fc', 'bc'], EKEYS = ['ln', 'ar', 'w', 'c', 'dash'];
const pick = (o, ks) => Object.fromEntries(ks.map(k => [k, o[k]]));
function takeStyle(id = sel) {
  const it = cur.items[id], n = cur.nodes[id], e = cur.edges[id];
  if (it) return {from: 'item', k: it.k, st: pick(it, IKEYS)};
  if (n) return {from: 'node', st: pick(n, NKEYS)};
  if (e) return {from: 'edge', st: pick(e, EKEYS)};
  return null;
}
const COLORED = ['sticky', 'shape', 'card', 'section'];
function putStyle(id, P) {
  const it = cur.items[id], n = cur.nodes[id], e = cur.edges[id];
  const set = (o, k, v) => { if (v == null) delete o[k]; else o[k] = v; };
  if (it && P.from === 'item') {
    for (const k of IKEYS) {
      const v = P.st[k];
      if (k === 'c') { if (v && COLORED.includes(it.k) && (it.k === P.k || COLORED.includes(P.k))) it.c = v; continue; }
      if ((k === 'sk' || k === 'bc' || k === 'fl') && (it.k !== 'shape' || P.k !== 'shape')) continue;
      if (k === 'sk') { if (v) it.sk = v; continue; }
      if (k === 'fs' && !['text', 'sticky', 'shape'].includes(it.k)) continue;
      set(it, k, v);
    }
    return true;
  }
  if (n && P.from === 'node') { for (const k of NKEYS) set(n, k, P.st[k]); return true; }
  if (e && P.from === 'edge') { for (const k of EKEYS) set(e, k, P.st[k]); return true; }
  return false;
}
function setPainter(P) {
  painter = P; document.body.classList.toggle('painting', !!P);
  document.querySelectorAll('[data-act="paint"],#nbPaint').forEach(b => b.classList.toggle('on', !!P));
  if (P) toast('서식을 붙일 요소를 누르세요 · Esc 취소');
}
function applyPaint(id) {
  const P = painter; setPainter(null); if (!P) return;
  finishEdit(true); mark();
  if (!putStyle(id, P)) { undoS.pop(); updateUndo(); toast('같은 종류(주제↔주제, 요소↔요소, 선↔선)에만 붙일 수 있어요'); return; }
  sel = id; render(); save(); toast('서식을 붙였어요');
}
let clipStyle = null;
function copyStyle() { const P = takeStyle(); if (!P) return toast('서식을 가져올 것을 고르세요'); clipStyle = P; toast('서식을 복사했어요 · Ctrl+Alt+V로 붙이기'); }
function pasteStyle() {
  if (!clipStyle) return toast('먼저 Ctrl+Alt+C로 서식을 복사하세요');
  const ids = msel.size ? [...msel] : sel ? [sel] : []; if (!ids.length) return;
  finishEdit(true); mark(); let c = 0; for (const id of ids) if (putStyle(id, clipStyle)) c++;
  if (!c) { undoS.pop(); updateUndo(); return toast('같은 종류에만 붙일 수 있어요'); }
  render(); save(); toast(`${c}개에 서식을 붙였어요`);
}
{
  const _te = tapEmpty; tapEmpty = function (e) { if (painter) { setPainter(null); toast('서식 복사를 취소했어요'); return; } _te(e); };
  const b = document.createElement('button'); b.id = 'nbPaint'; b.textContent = '서식 복사'; b.title = '이 주제의 모양을 다른 주제에 (Ctrl+Alt+C / V)';
  b.onclick = () => { if (painter) return setPainter(null); setPainter(takeStyle()); };
  $('nbConn').before(b);
  window.addEventListener('hashchange', () => setPainter(null));
}

/* ---------- 3·4. 요소 막대: 잠금 · 채우기 · 서식 복사 / 여러 개: 묶기 ---------- */
const FILLS = [['solid', '채움'], ['soft', '옅게'], ['outline', '테두리만'], ['dashed', '점선']];
{
  const _bb = boardBars;
  boardBars = function () {
    _bb();
    const ib = $('itemBar'), it = cur?.items?.[sel], ed = cur?.edges?.[sel]; if (ib.hidden) return;
    const B = (a, l, on) => `<button data-act="${a}"${on ? ' class="on"' : ''}>${l}</button>`;
    if (it) {
      const at = ib.querySelector('[data-act="connect"]');
      at?.insertAdjacentHTML('beforebegin', (it.k === 'shape' ? B('fill', '채우기') : '') + B('paint', '서식 복사', !!painter) + B('lock', it.lk ? '🔒 잠금 해제' : '잠금', it.lk) + (it.g ? B('ungroup', '묶음 풀기') : ''));
    } else if (ed) ib.querySelector('[data-act="edel"]')?.insertAdjacentHTML('beforebegin', B('paint', '서식 복사', !!painter));
  };
  $('itemBar').addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const it = cur.items[sel];
    switch (b.dataset.act) {
      case 'lock': lockSel(); break;
      case 'ungroup': ungroupSel(); break;
      case 'paint': if (painter) setPainter(null); else setPainter(takeStyle()); break;
      case 'fill': if (it) openFly(b, '<h4>채우기</h4><div class="grid">' + FILLS.map(([k, l]) => `<button data-fl="${k}" class="${(it.fl || 'solid') === k ? 'on' : ''}">${shapeIcon2(it, k)}${l}</button>`).join('') + '</div>'); break;
    }
  });
  const shapeIcon2 = (it, fl) => { const S = shapeStyle({...it, fl}); return `<svg viewBox="-2 -2 44 30"><path d="${shapePath(it.sk, 40, 26)}" fill="${S.fill}" stroke="${S.stroke}" stroke-width="1.8"${S.dash ? ' stroke-dasharray="5 3"' : ''}/></svg>`; };
  $('itemFly').addEventListener('click', e => {
    const b = e.target.closest('[data-fl]'); if (!b) return;
    e.stopImmediatePropagation(); const it = cur.items[sel]; if (!it) return;
    finishEdit(true); mark(); if (b.dataset.fl === 'solid') delete it.fl; else it.fl = b.dataset.fl;
    $('itemFly').hidden = true; render(); save();
  }, true);
  const _rm = renderMultiBar;
  renderMultiBar = function () {
    _rm();
    const its = [...msel].filter(id => cur.items[id]); if (!its.length) return;
    const gs = new Set(its.map(id => cur.items[id].g)), oneGroup = gs.size === 1 && !gs.has(undefined);
    multiBar.querySelector('[data-mact="dup"]')?.insertAdjacentHTML('beforebegin',
      (oneGroup ? '<button data-mact="ungroup">묶음 풀기</button>' : its.length > 1 ? '<button data-mact="group" title="Ctrl+G">묶기</button>' : '')
      + `<button data-mact="lock">${its.every(locked) ? '잠금 해제' : '잠금'}</button>`);
  };
  multiBar.addEventListener('click', e => {
    const b = e.target.closest('[data-mact]'); if (!b) return;
    if (b.dataset.mact === 'group') groupSel(); else if (b.dataset.mact === 'ungroup') ungroupSel(); else if (b.dataset.mact === 'lock') lockSel();
  });
}

/* ---------- 3. 8방향 크기 조절 ---------- */
const HS = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
const rz = document.createElement('div'); rz.id = 'rsz8'; rz.hidden = true;
rz.innerHTML = HS.map(h => `<button data-h="${h}" tabindex="-1" aria-label="크기 조절 ${h}"></button>`).join('');
ED.appendChild(rz);
let rd = null;
function placeRsz() {
  const it = cur?.items[sel];
  const show = !!(it && mode === 'edit' && !msel.size && !presenting && !it.lk && editing !== sel && !ED.classList.contains('dragsel') && !connectFrom);
  const b = show && elemBox(sel);
  if (!b || (b.x1 - b.x0) * view.k < 24) { rz.hidden = true; ED.classList.remove('rsz8on'); return; }
  const [x0, y0] = toEd(b.x0, b.y0), [x1, y1] = toEd(b.x1, b.y1), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const P = {nw: [x0, y0], n: [cx, y0], ne: [x1, y0], e: [x1, cy], se: [x1, y1], s: [cx, y1], sw: [x0, y1], w: [x0, cy]};
  const wOnly = AUTO_H.has(it.k), small = (x1 - x0) < 70 || (y1 - y0) < 50;
  rz.hidden = false; ED.classList.add('rsz8on');
  for (const btn of rz.children) {
    const h = btn.dataset.h, on = wOnly ? h === 'e' || h === 'w' : !(small && h.length === 1);
    btn.hidden = !on; if (on) { btn.style.left = P[h][0] + 'px'; btn.style.top = P[h][1] + 'px'; }
  }
}
for (const ev of ['mousedown']) rz.addEventListener(ev, e => e.preventDefault());
rz.addEventListener('pointerdown', e => {
  const h = e.target.closest('[data-h]'); if (!h) return;
  e.preventDefault(); e.stopPropagation();
  const it = cur.items[sel]; if (!it || it.lk) return;
  finishEdit(true);
  const s = sz.get(sel) || {w: it.w, h: it.h};
  rd = {id: e.pointerId, iid: sel, h: h.dataset.h, sx: e.clientX, sy: e.clientY, x0: it.x, y0: it.y, w0: s.w, h0: s.h, moved: false};
  try { h.setPointerCapture(e.pointerId); } catch {}
});
rz.addEventListener('pointermove', e => {
  if (!rd || e.pointerId !== rd.id) return;
  const it = cur.items[rd.iid]; if (!it) { rd = null; return; }
  const dx = (e.clientX - rd.sx) / view.k, dy = (e.clientY - rd.sy) / view.k;
  if (!rd.moved) { if (Math.hypot(e.clientX - rd.sx, e.clientY - rd.sy) < 3) return; rd.moved = true; mark(); }
  const H = rd.h; let w = rd.w0, h = rd.h0;
  if (H.includes('e')) w = rd.w0 + dx; if (H.includes('w')) w = rd.w0 - dx;
  if (H.includes('s')) h = rd.h0 + dy; if (H.includes('n')) h = rd.h0 - dy;
  if ((e.shiftKey || it.k === 'image' || it.k === 'icon') && H.length === 2) { const r = rd.w0 / rd.h0; if (w / rd.w0 > h / rd.h0) h = w / r; else w = h * r; }
  w = Math.max(40, Math.round(w)); h = Math.max(30, Math.round(h)); if (it.k === 'icon') w = h = Math.max(w, h);
  it.w = w; if (!AUTO_H.has(it.k)) it.h = h;
  it.x = r1(H.includes('w') ? rd.x0 + rd.w0 - w : rd.x0); it.y = r1(H.includes('n') && !AUTO_H.has(it.k) ? rd.y0 + rd.h0 - h : rd.y0);
  renderItems(); placeItems([rd.iid]); drawEdges(); placeRsz(); window.refreshSelUI?.();
});
const rzEnd = e => {
  if (!rd || e.pointerId !== rd.id) return; const g = rd; rd = null; if (!g.moved) return;
  if (e.type === 'pointercancel') { const it = cur.items[g.iid]; if (it) { it.x = g.x0; it.y = g.y0; it.w = g.w0; if (!AUTO_H.has(it.k)) it.h = g.h0; } undoS.pop(); updateUndo(); render(); return; } // 취소되면 되돌림
  render(); save();
};
rz.addEventListener('pointerup', rzEnd); rz.addEventListener('pointercancel', rzEnd);

/* ---------- 5. 연결선 끝점 · ＋ 끌어서 연결 ---------- */
const ee = document.createElement('div'); ee.id = 'eends'; ee.hidden = true;
ee.innerHTML = '<button data-end="a" tabindex="-1" aria-label="연결선 시작점 옮기기" title="끌어서 다른 요소에 놓으면 연결을 옮겨요"></button><button data-end="b" tabindex="-1" aria-label="연결선 끝점 옮기기" title="끌어서 다른 요소에 놓으면 연결을 옮겨요"></button>';
ED.appendChild(ee);
const tmp = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); tmp.id = 'ctmp'; tmp.innerHTML = '<path/>'; ED.appendChild(tmp);
const edPt = (x, y) => { const r = ED.getBoundingClientRect(); return [x - r.left, y - r.top]; };
const tmpLine = (a, b) => { tmp.style.display = a ? 'block' : 'none'; if (a) tmp.firstChild.setAttribute('d', `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`); };
function edgeEnds(id) {
  const p = $('edges').querySelector(`[data-eid="${id}"]`); if (!p) return null;
  const v = (p.getAttribute('d').match(/-?\d+(?:\.\d+)?/g) || []).map(Number); if (v.length < 4) return null;
  return {a: [v[0], v[1]], b: [v[v.length - 2], v[v.length - 1]]};
}
function placeEnds() {
  const show = !!(cur?.edges?.[sel] && mode === 'edit' && !msel.size && !presenting && !ED.classList.contains('dragsel'));
  const E = show && edgeEnds(sel); if (!E || ed2) { if (!ed2) ee.hidden = true; return; }
  ee.hidden = false;
  for (const b of ee.children) { const [x, y] = toEd(...E[b.dataset.end]); b.style.left = x + 'px'; b.style.top = y + 'px'; }
}
let ed2 = null;
ee.addEventListener('mousedown', e => e.preventDefault());
ee.addEventListener('pointerdown', e => {
  const b = e.target.closest('[data-end]'); if (!b || !cur.edges[sel]) return;
  e.preventDefault(); e.stopPropagation();
  const E = edgeEnds(sel); if (!E) return;
  const other = b.dataset.end === 'a' ? 'b' : 'a';
  ed2 = {id: e.pointerId, eid: sel, end: b.dataset.end, btn: b, from: toEd(...E[other]), moved: false};
  try { b.setPointerCapture(e.pointerId); } catch {}
});
ee.addEventListener('pointermove', e => {
  if (!ed2 || e.pointerId !== ed2.id) return;
  ed2.moved = true; const p = edPt(e.clientX, e.clientY);
  ed2.btn.style.left = p[0] + 'px'; ed2.btn.style.top = p[1] + 'px'; tmpLine(ed2.from, p);
});
const eeEnd = e => {
  if (!ed2 || e.pointerId !== ed2.id) return;
  const g = ed2; ed2 = null; tmpLine(null);
  const ed = cur.edges[g.eid];
  if (g.moved && e.type === 'pointerup' && ed) {
    const other = g.end === 'a' ? ed.b : ed.a, t = elemAt(e.clientX, e.clientY, other);
    if (t && t !== ed[g.end]) { mark(); ed[g.end] = t; render(); save(); toast('연결을 옮겼어요'); return; }
    if (!t) toast('다른 요소 위에 놓아야 연결이 옮겨져요');
  }
  placeEnds();
};
ee.addEventListener('pointerup', eeEnd); ee.addEventListener('pointercancel', eeEnd);

// ＋ 손잡이를 끌면: 요소 위에 놓기 → 연결선, 빈 곳에 놓기 → 그 자리에 새 상자 (주제는 하위 주제)
{
  const qa = $('qadd'); let qd = null, dragged = false;
  qa.addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-q]'); if (!b || !sel) return;
    const bx = elemBox(sel); if (!bx) return;
    qd = {id: e.pointerId, src: sel, dir: b.dataset.q, sx: e.clientX, sy: e.clientY, from: toEd((bx.x0 + bx.x1) / 2, (bx.y0 + bx.y1) / 2), moved: false};
    try { b.setPointerCapture(e.pointerId); } catch {}
  });
  qa.addEventListener('pointermove', e => {
    if (!qd || e.pointerId !== qd.id) return;
    if (!qd.moved && Math.hypot(e.clientX - qd.sx, e.clientY - qd.sy) < 10) return;
    qd.moved = true; tmpLine(qd.from, edPt(e.clientX, e.clientY));
  });
  const qEnd = e => {
    if (!qd || e.pointerId !== qd.id) return;
    const g = qd; qd = null; tmpLine(null);
    if (!g.moved || e.type !== 'pointerup') return;
    dragged = true; setTimeout(() => dragged = false, 400);
    const t = elemAt(e.clientX, e.clientY, g.src);
    if (t) {
      if (Object.values(cur.edges).some(x => (x.a === g.src && x.b === t) || (x.a === t && x.b === g.src))) return toast('이미 연결돼 있어요');
      finishEdit(true); mark(); const id = uid();
      cur.edges[id] = {id, a: g.src, b: t, ln: edgeStyle.ln, ar: edgeStyle.ar, w: edgeStyle.w, c: edgeStyle.c};
      render(); save(); toast('연결했어요'); return;
    }
    if (cur.items[g.src]) {
      window.quickItem(g.src, g.dir); const nid = sel, it = cur.items[nid]; if (!it || nid === g.src) return;
      const [wx, wy] = toWorld(e.clientX, e.clientY), s = sz.get(nid) || {w: it.w, h: it.h || 40};
      it.x = r1(wx - s.w / 2); it.y = r1(wy - s.h / 2); placeItems([nid]); drawEdges(); window.refreshSelUI?.();
    } else if (cur.nodes[g.src]) {
      window.quickNode(g.src, g.dir); const nid = sel, n = cur.nodes[nid];
      if (n && nid !== g.src && !cur.auto) { // 자유 배치: 놓은 자리에 새 주제
        const [wx, wy] = toWorld(e.clientX, e.clientY); n.x = r1(wx); n.y = r1(wy);
        position(); drawLinks(); save(); window.refreshSelUI?.();
      } else if (n && nid !== g.src) toast('자동 정렬 중이라 가지 끝에 붙였어요 (자유 배치에서는 놓은 자리에 둡니다)');
    }
  };
  qa.addEventListener('pointerup', qEnd); qa.addEventListener('pointercancel', qEnd);
  qa.addEventListener('click', e => { if (dragged) { dragged = false; e.stopImmediatePropagation(); } }, true);
}

/* ---------- 6. 주제 아이콘 · 태그 · 진행률 ---------- */
const NICONS = [...'⭐❗❓✅❌💡🔥🎯📌📅⏰💰👤👥🚀⚠🛑🟢🟡🔴➡🔁📝💬'];
const NICON_GROUPS = [['중요도', '⭐❗❓🔥🎯'], ['상태', '✅❌⚠🛑🟢🟡🔴'], ['표시', '💡📌📝💬➡🔁🚀'], ['일정·사람', '📅⏰💰👤👥']];
window.NICON_GROUPS = NICON_GROUPS;
function decorate(el, n) {
  const key = JSON.stringify([n.ic || '', n.tg || [], n.pg ?? null, n.pg != null ? INF.get(n.id)?.col : 0]);
  if (el._deco === key) return; el._deco = key;
  el.querySelectorAll(':scope > .nic, :scope > .npg, :scope > .ntg').forEach(x => x.remove());
  if (n.ic) el.insertAdjacentHTML('beforeend', `<span class="nic">${esc(n.ic)}</span>`);
  if (n.pg != null) el.insertAdjacentHTML('beforeend', `<span class="npg" title="진행률 ${n.pg}%" style="--p:${n.pg};--pc:${INF.get(n.id)?.col || '#3366ff'}">${n.pg >= 100 ? '✓' : ''}</span>`);
  if (n.tg?.length) el.insertAdjacentHTML('beforeend', `<span class="ntg">${n.tg.map(t => `<i>${esc(t)}</i>`).join('')}</span>`);
}
{
  const _se = syncEls;
  syncEls = function () { _se(); for (const [id, el] of els) { const n = cur.nodes[id]; if (n) decorate(el, n); } };
  const _dn = drawNodeTo;
  drawNodeTo = function (ctx, n, s, el) { _dn(ctx, n, s, el); drawDeco(ctx, n, el); };
}
function drawDeco(ctx, n, el) {
  const tg = el.querySelector(':scope > .ntg');
  if (tg) for (const i of tg.children) { const R = worldRect(i); ctx.beginPath(); ctx.roundRect(R.x, R.y, R.w, R.h, R.h / 2); ctx.fillStyle = getComputedStyle(i).backgroundColor; ctx.fill(); drawTextEl(ctx, i); }
  const pg = el.querySelector(':scope > .npg');
  if (pg) {
    const R = worldRect(pg), cx = R.x + R.w / 2, cy = R.y + R.h / 2, r = R.w / 2, col = INF.get(n.id)?.col || '#3366ff';
    ctx.beginPath(); ctx.arc(cx, cy, r + 2, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = '#e9ecef'; ctx.fill();
    if (n.pg > 0) { ctx.beginPath(); if (n.pg >= 100) ctx.arc(cx, cy, r, 0, Math.PI * 2); else { ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * n.pg / 100); ctx.closePath(); } ctx.fillStyle = col; ctx.fill(); }
    if (n.pg >= 100) { ctx.fillStyle = '#ffffff'; ctx.font = `700 ${Math.round(R.h * 0.62)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('✓', cx, cy + 0.5); }
  }
  const ic = el.querySelector(':scope > .nic');
  if (ic) { const R = worldRect(ic), cs = getComputedStyle(ic); ctx.font = `${cs.fontSize} ${cs.fontFamily}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillStyle = '#000000'; ctx.fillText(n.ic, R.x, R.y); }
}
const PGS = [['', '없음'], [0, '0%'], [25, '25%'], [50, '50%'], [75, '75%'], [100, '완료 ✓']];
function decoHTML(n) {
  // v3.25 M10: 기호를 4묶음으로 나눠 보여줌
  return '<h4>아이콘</h4>' + NICON_GROUPS.map(([g, list]) => `<div class="nicg"><small>${g}</small><div class="nicons">` + [...list].map(e => `<button data-nic="${e}" class="${n.ic === e ? 'on' : ''}" title="${g}">${e}</button>`).join('') + '</div></div>').join('') + `<div class="nicons"><button data-nic="" class="nnone${n.ic ? '' : ' on'}">없음</button></div>`
    + '<h4>진행률</h4><div class="pgopts">' + PGS.map(([v, l]) => `<button data-npg="${v}" class="${(n.pg ?? '') === v ? 'on' : ''}">${l}</button>`).join('') + '</div>'
    + '<h4>태그</h4><div class="ntags">' + (n.tg || []).map((t, i) => `<button data-ntg="${i}" title="태그 지우기">${esc(t)} ✕</button>`).join('')
    + '<input id="ntgIn" type="text" placeholder="태그 입력 후 Enter" maxlength="20" autocomplete="off"></div>'
    + '<h4>가지 묶음</h4><div class="pgopts"><button data-nbd="1" class="' + (n.bd ? 'on' : '') + '">경계선' + (n.bd ? ' 켜짐' : '') + '</button></div>'
    + ((CH.get(n.id) || []).length ? `<div class="ntags" style="margin-top:6px"><input id="nsmIn" type="text" placeholder="하위 가지 요약 글 (Enter)" maxlength="60" autocomplete="off" value="${esc(n.sm || '')}">${n.sm ? '<button data-nsm="1">요약 지우기</button>' : ''}</div>` : '<p class="insphint">하위 주제가 있으면 괄호로 묶은 요약을 달 수 있어요.</p>');
}
{
  const _t = inspTopicHTML; inspTopicHTML = function () { const h = _t(), n = cur.nodes[sel]; return n ? h + decoHTML(n) : h; };
  const ins = $('insp');
  const edit = fn => { const n = cur.nodes[sel]; if (!n) return; finishEdit(true); mark(); fn(n); render(); save(); inspRender(); };
  ins.addEventListener('click', e => {
    const b = e.target.closest('[data-nic],[data-npg],[data-ntg],[data-nbd],[data-nsm]'); if (!b) return;
    e.stopImmediatePropagation();
    if (b.dataset.nic !== undefined) edit(n => { if (b.dataset.nic) n.ic = b.dataset.nic; else delete n.ic; });
    else if (b.dataset.npg !== undefined) edit(n => { if (b.dataset.npg === '') delete n.pg; else n.pg = +b.dataset.npg; });
    else if (b.dataset.nbd) edit(n => { if (n.bd) delete n.bd; else n.bd = true; });
    else if (b.dataset.nsm) edit(n => { delete n.sm; });
    else edit(n => { n.tg = (n.tg || []).filter((_, i) => i !== +b.dataset.ntg); if (!n.tg.length) delete n.tg; });
  }, true);
  ins.addEventListener('keydown', e => {
    if (!['ntgIn', 'nsmIn'].includes(e.target.id) || e.isComposing || e.keyCode === 229) return;
    e.stopPropagation();
    if (e.key !== 'Enter') return; e.preventDefault();
    if (e.target.id === 'nsmIn') { const v = e.target.value.trim().slice(0, 60); edit(n => { if (v) n.sm = v; else delete n.sm; }); toast(v ? '요약을 달았어요' : '요약을 지웠어요'); return; }
    const v = e.target.value.trim().replace(/^#/, '').slice(0, 20); if (!v) return;
    edit(n => { n.tg = [...new Set([...(n.tg || []), v])].slice(0, 8); });
    setTimeout(() => $('ntgIn')?.focus(), 40);
  });
}

/* ---------- 7. 개요 패널에서 글 고치기 ---------- */
let ol = null;
{ const _rl = renderLayers; renderLayers = function () { if (ol) return; _rl(); }; }
function olStart(id) {
  const row = $('lyBody').querySelector(`[data-go="${id}"]`), t = row?.querySelector('.lyt'); if (!t || !cur.nodes[id]) return;
  finishEdit(true);
  ol = {id, t, orig: cur.nodes[id].t || ''};
  t.textContent = ol.orig; t.contentEditable = CE; t.classList.add('olEdit'); t.focus();
  const r = document.createRange(); r.selectNodeContents(t); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  t.addEventListener('keydown', olKey); t.addEventListener('blur', olBlur);
}
function olCommit() {
  if (!ol) return null; const {id, t, orig} = ol; ol = null;
  t.removeEventListener('keydown', olKey); t.removeEventListener('blur', olBlur); t.contentEditable = 'false';
  const v = t.innerText.replace(/^\s+|\s+$/g, ''), n = cur?.nodes[id];
  if (n && v !== orig) { mark(); n.t = v; render(); save(); }
  return id;
}
function olBlur() { olCommit(); renderLayers(); }
function reflow(id) {
  render();
  const n = cur.nodes[id];
  if (n && !cur.auto && n.p) { const ox = n.x, oy = n.y; placeFree(n); const dx = n.x - ox, dy = n.y - oy; for (const k of subtree(id)) if (k !== id) { cur.nodes[k].x = r1(cur.nodes[k].x + dx); cur.nodes[k].y = r1(cur.nodes[k].y + dy); } position(); drawLinks(); }
  save();
}
function indent(id) {
  const n = cur.nodes[id]; if (!n?.p) return false;
  const sibs = index().get(n.p) || [], i = sibs.findIndex(k => k.id === id);
  if (i <= 0) { toast('위에 같은 단계 주제가 있어야 들여쓸 수 있어요'); return false; }
  const ps = sibs[i - 1]; mark(); n.p = ps.id; n.o = nextOrder(ps.id); delete n.s; if (ps.f) ps.f = false; reflow(id); return true;
}
function outdent(id) {
  const n = cur.nodes[id], p = n && cur.nodes[n.p]; if (!p?.p) { toast('더 내어 쓸 수 없어요'); return false; }
  mark(); n.p = p.p; n.o = p.o + 0.5; if (p.p === cur.root) n.s = p.s || 1; else delete n.s;
  (index().get(p.p) || []).forEach((k, i) => { k.o = i; }); reflow(id); return true;
}
function olKey(e) {
  if (imeBusy(e)) return;
  e.stopPropagation();
  if (e.key === 'Enter' && e.shiftKey) { lineBreak(e); return; }
  if (e.key === 'Escape') { e.preventDefault(); ol.t.textContent = ol.orig; olCommit(); renderLayers(); return; }
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault(); const id = olCommit(), n = cur.nodes[id]; if (!n) return;
    mark(); let nid;
    if (n.p) { nid = addNode(n.p, n.o + 0.5, n.s); (index().get(n.p) || []).forEach((k, i) => { k.o = i; }); }
    else { if (n.f) n.f = false; nid = addNode(id, nextOrder(id)); }
    render(); save(); renderLayers(); olStart(nid); return;
  }
  if (e.key === 'Tab') { e.preventDefault(); const id = olCommit(); if (e.shiftKey) outdent(id); else indent(id); sel = id; render(); renderLayers(); olStart(id); }
}
$('lyBody').addEventListener('click', e => {
  if (ol || e.target.closest('[data-fold]')) return;
  const r = e.target.closest('[data-go]'); if (!r) return;
  const id = r.dataset.go; if (!cur.nodes[id] || sel !== id) return;
  e.stopImmediatePropagation(); olStart(id); // 이미 고른 줄을 한 번 더 누르면 글 고치기
}, true);
$('lyBody').addEventListener('dblclick', e => { const r = e.target.closest('[data-go]'); if (r && cur.nodes[r.dataset.go] && !ol) { sel = r.dataset.go; render(); olStart(r.dataset.go); } });
window.addEventListener('hashchange', () => { if (ol) olCommit(); });

/* ---------- 화면 밖 글상자에 글쇠 포커스가 가면 브라우저가 무대(#stage)를 몰래 스크롤해 좌표가 어긋나는 것 막기 ---------- */
const unscroll = () => { for (const el of [stage, ED]) if (el.scrollLeft || el.scrollTop) { el.scrollLeft = 0; el.scrollTop = 0; } };
for (const el of [stage, ED]) el.addEventListener('scroll', unscroll);

/* ---------- 손잡이 위치 갱신 · 단축키 · 명령 ---------- */
let raf = 0;
const placeAll = () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; if (!cur || ED.hidden) { rz.hidden = ee.hidden = true; return; } placeRsz(); placeEnds(); }); };
{
  const _r = render; render = function () { _r(); if (cur && !ED.hidden) { unscroll(); placeRsz(); placeEnds(); } };
  const _av = applyView; applyView = function () { _av(); unscroll(); placeAll(); };
  const _p = position; position = function () { _p(); placeAll(); };
  window.addEventListener('pointerup', () => setTimeout(placeAll, 0));
  window.addEventListener('resize', placeAll);
  window.addEventListener('hashchange', () => { rz.hidden = ee.hidden = true; });
}
document.addEventListener('keydown', e => {
  if (!cur || ED.hidden || editing || ol || typingIn(e.target) || document.querySelector('dialog[open]')) return;
  const mod = e.ctrlKey || e.metaKey, stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
  if (e.key === 'Escape' && painter) { stop(); setPainter(null); return; }
  if (mode !== 'edit' || presenting) return;
  if (mod && e.altKey && e.code === 'KeyC') { stop(); copyStyle(); return; }
  if (mod && e.altKey && e.code === 'KeyV') { stop(); pasteStyle(); return; }
  if (mod && !e.altKey && e.code === 'KeyG') { stop(); e.shiftKey ? ungroupSel() : groupSel(); return; }
  if (mod && e.shiftKey && !e.altKey && e.code === 'KeyL') { stop(); lockSel(); return; }
}, true);
for (const c of [
  ['묶기', 'Mod+G', 'group 그룹', groupSel, () => selItems().length > 1],
  ['묶음 풀기', 'Mod+Shift+G', 'ungroup 그룹 해제', ungroupSel, () => selItems().some(id => cur.items[id].g)],
  ['잠금 켜기/끄기', 'Mod+Shift+L', 'lock 고정', lockSel, () => selItems().length],
  ['서식 복사', 'Mod+Alt+C', 'style 스타일 복사', copyStyle, () => sel],
  ['서식 붙이기', 'Mod+Alt+V', 'style 스타일 붙여넣기', pasteStyle, () => clipStyle && (sel || msel.size)],
  ['주제 아이콘·태그·진행률', '', '아이콘 태그 진행률 마커', () => window.openInspector?.('topic'), () => cur.nodes[sel]],
]) COMMANDS.push(c);
}

/* ================= 3차 (v3.3): 가지 경계선 · 요약 괄호 =================
   n.bd = true → 그 주제와 하위 가지를 점선 둥근 상자로 감쌈
   n.sm = '글' → 하위 가지 전체 옆에 괄호 } 와 요약 글 (아래로 배치면 아래쪽) */
{
const NS = 'http://www.w3.org/2000/svg';
const bl = document.createElementNS(NS, 'svg'); bl.id = 'bdLayer'; bl.setAttribute('class', 'layer'); bl.setAttribute('width', '1'); bl.setAttribute('height', '1');
$('world').insertBefore(bl, $('links'));
const mc = document.createElement('canvas').getContext('2d');
const FONT = () => `600 14px ${getComputedStyle($('editor')).getPropertyValue('--mapFont') || 'sans-serif'}`;
const subBox = id => unionBox(subtree(id).map(elemBox));
function drawBD() {
  if (!cur) { bl.innerHTML = ''; return; }
  const out = [], down = layOf() === 'down', f = r1;
  for (const n of Object.values(cur.nodes)) {
    if (!n.bd && !n.sm) continue;
    const el = els.get(n.id); if (!el || el.hidden) continue;
    const col = INF.get(n.id)?.col || '#868e96';
    if (n.bd) { const b = subBox(n.id); if (b) { const p = 12; out.push(`<rect class="bd" x="${f(b.x0 - p)}" y="${f(b.y0 - p)}" width="${f(b.x1 - b.x0 + 2 * p)}" height="${f(b.y1 - b.y0 + 2 * p)}" rx="16" fill="${col}" fill-opacity="0.07" stroke="${col}" stroke-width="1.6" stroke-dasharray="7 5"/>`); } }
    if (n.sm && !n.f) {
      let kids = CH.get(n.id) || [];
      const side = n.id === cur.root ? 1 : (INF.get(n.id)?.side || 1);
      if (n.id === cur.root && layOf() === 'lr') { const r = kids.filter(k => (k.s || 1) > 0); kids = r.length ? r : kids; }
      const b = unionBox(kids.flatMap(k => subtree(k.id)).map(elemBox)); if (!b) continue;
      mc.font = FONT(); const tw = mc.measureText(n.sm).width + 20, th = 26;
      let path, lx, ly;
      if (!down) {
        const x = side > 0 ? b.x1 + 16 : b.x0 - 16, d = side * 10, y0 = b.y0, y1 = b.y1, m = (y0 + y1) / 2;
        path = `M${f(x)} ${f(y0)}Q${f(x + d)} ${f(y0)} ${f(x + d)} ${f(y0 + 10)}L${f(x + d)} ${f(m - 8)}Q${f(x + d)} ${f(m)} ${f(x + 2 * d)} ${f(m)}Q${f(x + d)} ${f(m)} ${f(x + d)} ${f(m + 8)}L${f(x + d)} ${f(y1 - 10)}Q${f(x + d)} ${f(y1)} ${f(x)} ${f(y1)}`;
        lx = side > 0 ? x + 2 * d + 8 : x + 2 * d - 8 - tw; ly = m - th / 2;
      } else {
        const y = b.y1 + 16, d = 10, x0 = b.x0, x1 = b.x1, m = (x0 + x1) / 2;
        path = `M${f(x0)} ${f(y)}Q${f(x0)} ${f(y + d)} ${f(x0 + 10)} ${f(y + d)}L${f(m - 8)} ${f(y + d)}Q${f(m)} ${f(y + d)} ${f(m)} ${f(y + 2 * d)}Q${f(m)} ${f(y + d)} ${f(m + 8)} ${f(y + d)}L${f(x1 - 10)} ${f(y + d)}Q${f(x1)} ${f(y + d)} ${f(x1)} ${f(y)}`;
        lx = m - tw / 2; ly = y + 2 * d + 6;
      }
      out.push(`<path class="smb" d="${path}" fill="none" stroke="${col}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
        `<rect class="sml" x="${f(lx)}" y="${f(ly)}" width="${f(tw)}" height="${th}" rx="13" fill="#ffffff" stroke="${col}" stroke-width="1.6"/>`,
        `<text class="smt" x="${f(lx + tw / 2)}" y="${f(ly + th / 2)}" text-anchor="middle" dominant-baseline="central" fill="#1f2328" style="font:${esc(FONT())}">${esc(n.sm)}</text>`);
    }
  }
  const h = out.join(''); if (bl._h !== h) { bl._h = h; bl.innerHTML = h; }
}
{
  const has = () => cur?.nodes && Object.values(cur.nodes).some(n => n.bd || n.sm);
  const _r = render; render = function () { _r(); if (has()) drawBD(); else if (bl._h) { bl._h = ''; bl.innerHTML = ''; } };
  const _p = position; position = function () { _p(); if (has()) drawBD(); };
  window.addEventListener('hashchange', () => { bl.innerHTML = ''; bl._h = ''; });
  // 내보내기: 경계선은 맨 아래, 요약은 맨 위
  const paint = (ctx, sel) => {
    for (const e of bl.querySelectorAll(sel)) {
      const A = k => e.getAttribute(k);
      ctx.save(); ctx.setLineDash((A('stroke-dasharray') || '').split(' ').filter(Boolean).map(Number));
      if (e.tagName === 'rect') {
        ctx.beginPath(); ctx.roundRect(+A('x'), +A('y'), +A('width'), +A('height'), +A('rx'));
        ctx.globalAlpha = +(A('fill-opacity') || 1); ctx.fillStyle = A('fill'); ctx.fill(); ctx.globalAlpha = 1;
        ctx.lineWidth = +A('stroke-width'); ctx.strokeStyle = A('stroke'); ctx.stroke();
      } else if (e.tagName === 'path') { ctx.lineWidth = +A('stroke-width'); ctx.strokeStyle = A('stroke'); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(new Path2D(A('d'))); }
      else { ctx.font = FONT(); ctx.fillStyle = A('fill'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(e.textContent, +A('x'), +A('y')); }
      ctx.restore();
    }
  };
  const _dm = drawMapTo; drawMapTo = function (ctx) { paint(ctx, '.bd'); _dm(ctx); paint(ctx, '.smb,.sml,.smt'); };
  const _b = bounds;
  bounds = function () {
    const b = _b(); if (!bl.firstChild) return b;
    let u = b;
    for (const e of bl.children) { try { const r = e.getBBox(); const x = {x0: r.x, y0: r.y, x1: r.x + r.width, y1: r.y + r.height}; u = u ? unionBox([u, x]) : x; } catch {} }
    return u;
  };
  COMMANDS.push(['경계선 켜기/끄기', '', '가지 묶음 boundary 테두리', () => { const n = cur.nodes[sel]; if (!n) return; mark(); if (n.bd) delete n.bd; else n.bd = true; render(); save(); }, () => cur.nodes[sel]],
    ['요약 달기', '', '가지 요약 summary 괄호', () => { window.openInspector?.('topic'); setTimeout(() => $('nsmIn')?.focus(), 80); }, () => (CH.get(sel) || []).length]);
}
}

/* ================= v3.4: 도구 모음 배치 바꾸기 · 미니맵 옮기기 =================
   왼쪽 도구 모음: 순서 바꾸기(끌기 또는 ↑↓) · 숨기기 · 기본값 — 이 기기에 저장(ls 'railCfg')
   미니맵·확대 막대: 손잡이를 끌어 원하는 곳에, 두 번 누르면 원래 자리 (화면 비율로 저장 → 가로·세로 돌려도 비슷한 자리) */
{
const rail = $('rail');
const FIXED = el => el.classList.contains('grip') || el.classList.contains('orient') || el.classList.contains('rszb') || el.dataset.xtool === 'fold' || el.dataset.xtool === 'cust';
// 구분선에 이름 붙이기 (처음 순서대로 s1, s2 …)
let si = 0; for (const el of rail.children) if (el.tagName === 'HR') el.dataset.sep = 's' + (++si);
const keyOf = el => el.dataset.tool ? 't:' + el.dataset.tool : el.dataset.xtool ? 'x:' + el.dataset.xtool : el.dataset.sep ? 'h:' + el.dataset.sep : null;
const items = () => [...rail.children].filter(el => !FIXED(el) && keyOf(el));
const DEFAULT = items().map(keyOf);
const labelOf = el => el.tagName === 'HR' ? '── 구분선 ──' : el.textContent.trim() || el.title;
const DEF_ICON = '<svg viewBox="0 0 24 24"><rect x="5" y="5" width="14" height="14" rx="3"/><path d="M9 12h6"/></svg>'; // v3.25: 아이콘이 없는 도구도 빈칸 대신 기본 아이콘
const iconOf = el => el.querySelector('svg')?.outerHTML || DEF_ICON;
window.railDefIcon = DEF_ICON;
const cfg = () => ({order: DEFAULT, hidden: [], ...(ls.get('railCfg') || {})});
// 편집 단추 (도구 모음 끝)
const cb = document.createElement('button'); cb.dataset.xtool = 'cust'; cb.title = '도구 모음 편집 (순서·숨기기)';
cb.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 7h10M4 12h7M4 17h10"/><path d="M17 14l3-3-3-3M20 11h-5"/></svg>편집';
cb.addEventListener('pointerdown', e => e.preventDefault());
cb.onclick = () => openRailEd();
function applyRail() {
  const c = cfg(), byKey = new Map(items().map(el => [keyOf(el), el]));
  const order = [...c.order.filter(k => byKey.has(k)), ...DEFAULT.filter(k => byKey.has(k) && !c.order.includes(k))]; // 새로 생긴 도구는 기본 자리 쪽(끝)
  const end = rail.querySelector(':scope > .rszb');
  for (const k of order) { const el = byKey.get(k); rail.insertBefore(el, end); el.hidden = c.hidden.includes(k); }
  rail.insertBefore(cb, end);
  // 숨긴 것 때문에 구분선이 붙거나 맨 끝에 남으면 감춤
  let prevSep = true;
  for (const el of items()) { if (el.hidden) continue; if (el.tagName === 'HR') { if (prevSep) el.classList.add('sepoff'); else el.classList.remove('sepoff'); prevSep = !el.classList.contains('sepoff'); } else prevSep = false; }
  const vis = items().filter(el => !el.hidden && !el.classList.contains('sepoff')); const last = vis[vis.length - 1]; if (last?.tagName === 'HR') last.classList.add('sepoff');
}
// 편집 창
const dlg = document.createElement('dialog'); dlg.id = 'railDlg';
dlg.innerHTML = '<h3>도구 모음 편집</h3><p class="hint">≡ 를 끌거나 ↑↓ 로 순서를 바꾸고, 눈 단추로 숨기세요. 이 기기에 저장됩니다.</p><div id="rlList"></div><div class="dlgBtns"><button data-x="reset">기본값으로</button><button data-x="sep">구분선 하나 더</button><button data-x="close" class="pri">완료</button></div>';
document.body.appendChild(dlg);
const save2 = c => { ls.set('railCfg', c); applyRail(); renderEd(); };
function renderEd() {
  const c = cfg(), byKey = new Map(items().map(el => [keyOf(el), el]));
  const order = items().map(keyOf);
  $('rlList').innerHTML = order.map((k, i) => {
    const el = byKey.get(k), hid = c.hidden.includes(k);
    return `<div class="rlr${hid ? ' off' : ''}" data-k="${k}"><span class="rlh" title="끌어서 옮기기">≡</span><span class="rli">${el.tagName === 'HR' ? '' : iconOf(el)}</span><span class="rlt">${esc(labelOf(el))}</span>`
      + `<button data-mv="-1" ${i ? '' : 'disabled'} aria-label="위로">↑</button><button data-mv="1" ${i < order.length - 1 ? '' : 'disabled'} aria-label="아래로">↓</button>`
      + `<button data-hide="1" class="rleye${hid ? '' : ' on'}" aria-label="${hid ? '보이기' : '숨기기'}" title="${hid ? '숨김 — 눌러서 보이기' : '보임 — 눌러서 숨기기'}">${hid ? '숨김' : '보임'}</button></div>`;
  }).join('');
}
function openRailEd() { if (!cur) return; finishEdit(true); renderEd(); dlg.showModal(); }
window.applyRail = applyRail; // v3.25: 나중에 붙는 도구도 저장된 순서·숨김을 따르게
window.openRailEd = openRailEd;
const curOrder = () => items().map(keyOf);
dlg.addEventListener('click', e => {
  if (e.target === dlg) { const r = dlg.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close(); return; }
  const x = e.target.closest('[data-x]')?.dataset.x;
  if (x === 'close') return dlg.close();
  if (x === 'reset') { ls.set('railCfg', null); for (const el of [...rail.querySelectorAll('hr[data-sep]')]) if (!DEFAULT.includes('h:' + el.dataset.sep)) el.remove(); applyRail(); renderEd(); toast('기본 배치로 돌렸어요'); return; }
  if (x === 'sep') { const nums = [...rail.querySelectorAll('hr[data-sep]')].map(h => +h.dataset.sep.slice(1)).filter(Number.isFinite), n = nums.length ? Math.max(...nums) + 1 : 1; const h = document.createElement('hr'); h.dataset.sep = 's' + n; rail.insertBefore(h, rail.querySelector(':scope > .rszb')); const c = cfg(); c.order = curOrder(); c.extra = [...(c.extra || []), 's' + n]; save2(c); return; }
  const row = e.target.closest('[data-k]'); if (!row) return;
  const k = row.dataset.k, c = cfg(); c.order = curOrder();
  const mv = e.target.closest('[data-mv]');
  if (mv) { const i = c.order.indexOf(k), j = i + +mv.dataset.mv; if (j < 0 || j >= c.order.length) return; [c.order[i], c.order[j]] = [c.order[j], c.order[i]]; save2(c); return; }
  if (e.target.closest('[data-hide]')) {
    if (k === 't:select' && !c.hidden.includes(k)) return toast('선택 도구는 숨길 수 없어요');
    c.hidden = c.hidden.includes(k) ? c.hidden.filter(x => x !== k) : [...c.hidden, k]; save2(c);
  }
});
// 손잡이(≡)로 끌어서 순서 바꾸기 — 손가락·펜·마우스
{
  let d = null;
  $('rlList').addEventListener('pointerdown', e => {
    const h = e.target.closest('.rlh'); if (!h) return;
    e.preventDefault(); const row = h.closest('[data-k]');
    d = {id: e.pointerId, row, k: row.dataset.k}; row.classList.add('drag');
    try { h.setPointerCapture(e.pointerId); } catch {}
  });
  $('rlList').addEventListener('pointermove', e => {
    if (!d || e.pointerId !== d.id) return;
    const rows = [...$('rlList').children].filter(r => r !== d.row);
    const after = rows.find(r => { const b = r.getBoundingClientRect(); return e.clientY < b.top + b.height / 2; });
    $('rlList').insertBefore(d.row, after || null);
  });
  const end = e => {
    if (!d || e.pointerId !== d.id) return; d.row.classList.remove('drag'); d = null;
    const c = cfg(); c.order = [...$('rlList').children].map(r => r.dataset.k); save2(c);
  };
  $('rlList').addEventListener('pointerup', end); $('rlList').addEventListener('pointercancel', end);
}
// 저장해 둔 추가 구분선 다시 만들기 → 배치 적용
for (const s of cfg().extra || []) if (!rail.querySelector(`hr[data-sep="${s}"]`)) { const h = document.createElement('hr'); h.dataset.sep = s; rail.insertBefore(h, rail.querySelector(':scope > .rszb')); }
applyRail();
{ const b = document.createElement('button'); b.textContent = '도구 모음 편집'; b.onclick = () => { $('moreMenu').hidden = true; openRailEd(); }; $('mKeys').before(b); }
COMMANDS.push(['도구 모음 편집', '', '도구 순서 배치 숨기기 툴바 rail', () => openRailEd()]);

/* ---------- 미니맵 · 확대 막대 옮기기 ---------- */
function movableCorner(el, key, label) {
  const g = document.createElement('button'); g.className = 'mgrip'; g.title = `끌어서 ${label} 옮기기 (두 번 누르면 원래 자리)`; g.setAttribute('aria-label', g.title);
  g.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="9" cy="7" r="1.5"/><circle cx="15" cy="7" r="1.5"/><circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/><circle cx="9" cy="17" r="1.5"/><circle cx="15" cy="17" r="1.5"/></svg>';
  el.prepend(g);
  const ED = $('editor');
  // 움직일 수 있는 범위: 아이패드 상태바·홈 막대(안전 영역)와 열린 오른쪽 패널을 피함
  const area = () => {
    const E = ED.getBoundingClientRect(), cs = getComputedStyle(document.documentElement);
    const sat = parseFloat(cs.getPropertyValue('--sat')) || 0, sab = parseFloat(cs.getPropertyValue('--sab')) || 0;
    const wide = innerWidth > 700, rp = wide && ED.classList.contains('insp-open') ? 346 : wide && ED.classList.contains('layers-open') ? 318 : 0;
    return {W: E.width - rp, H: E.height, t: sat + 4, b: sab + 4, E};
  };
  const clampXY = (x, y, w, h, A) => [Math.round(Math.max(4, Math.min(A.W - w - 4, x))), Math.round(Math.max(A.t, Math.min(A.H - h - A.b, y)))];
  const place = () => {
    const p = ls.get(key);
    if (!p || el.hidden || !el.offsetParent) { if (!p) el.classList.remove('umoved'); return; }
    const A = area(), w = el.offsetWidth, h = el.offsetHeight;
    const [x, y] = clampXY(p.fx * (A.E.width - w), p.fy * (A.H - h), w, h, A);
    el.classList.add('umoved'); el.style.setProperty('--ux', x + 'px'); el.style.setProperty('--uy', y + 'px');
  };
  let d = null, lastTap = 0;
  g.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation();
    const r = el.getBoundingClientRect(), E = ED.getBoundingClientRect();
    d = {id: e.pointerId, sx: e.clientX, sy: e.clientY, x0: r.left - E.left, y0: r.top - E.top, moved: false};
    try { g.setPointerCapture(e.pointerId); } catch {}
  });
  g.addEventListener('pointermove', e => {
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.sx, dy = e.clientY - d.sy; if (!d.moved && Math.hypot(dx, dy) < 4) return; d.moved = true;
    const A = area(), w = el.offsetWidth, h = el.offsetHeight, [x, y] = clampXY(d.x0 + dx, d.y0 + dy, w, h, A);
    ls.set(key, {fx: x / Math.max(1, A.E.width - w), fy: y / Math.max(1, A.H - h)}); place();
  });
  const up = e => {
    if (!d || e.pointerId !== d.id) return; const m = d.moved; d = null;
    if (m) return;
    const now = Date.now(); if (now - lastTap < 400) { ls.set(key, null); el.classList.remove('umoved'); toast(`${label}를 원래 자리로 돌렸어요`); lastTap = 0; } else lastTap = now;
  };
  g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
  g.addEventListener('click', e => e.stopPropagation());
  window.addEventListener('resize', place);
  new MutationObserver(() => place()).observe(el, {attributes: true, attributeFilter: ['hidden']});
  new MutationObserver(() => requestAnimationFrame(place)).observe(ED, {attributes: true, attributeFilter: ['class', 'hidden']}); // 패널 열고 닫기·발표 모드 뒤 다시 맞춤
  window.addEventListener('hashchange', () => setTimeout(place, 0));
  setTimeout(place, 0);
  return place;
}
movableCorner($('minimap'), 'pos:minimap', '미니맵');
if ($('zoomBar')) movableCorner($('zoomBar'), 'pos:zoomBar', '확대 막대');
}

/* ================= v3.5: 가지 단계 표현 (지도마다 cur.lvl) =================
   기본(def): 깊을수록 작고 가늘고 옅게 · 약하게(soft) · 모두 같게(flat) */
{
const LV = [['def', '기본 (깊을수록 작고 옅게)'], ['soft', '약하게'], ['flat', '모두 같게']];
const lvOf = () => LV.some(l => l[0] === cur?.lvl) ? cur.lvl : 'def';
{
  const _r = render;
  render = function () { const ed = $('editor'), v = cur ? lvOf() : 'def'; ed.classList.toggle('lv-soft', v === 'soft'); ed.classList.toggle('lv-flat', v === 'flat'); _r(); };
  const _lw = linkW; // 선 굵기 '자동'일 때 단계별 굵기
  linkW = function (n, d) { const v = lvOf(); if (v === 'def' || widthOf(n) !== 'auto') return _lw(n, d); return v === 'flat' ? 4 : (d === 1 ? 4 : d === 2 ? 3.2 : 2.6); };
}
const lvHTML = () => '<div class="rrow"><label class="rl">단계</label><select data-sel="lvl" title="가지 단계 표현">' + LV.map(([k, l]) => `<option value="${k}"${lvOf() === k ? ' selected' : ''}>${l}</option>`).join('') + '</select></div>';
{ const _m = inspMapHTML; inspMapHTML = function () { const h = _m(); return h.includes('<!--lv-->') ? h.replace('<!--lv-->', lvHTML()) : h + lvHTML(); }; }
$('insp').addEventListener('change', e => { if (e.target.dataset?.sel !== 'lvl') return; e.stopImmediatePropagation(); setLv(e.target.value); inspRender(); }, true);
const setLv = k => { if (!cur || lvOf() === k) return; mark(); if (k === 'def') delete cur.lvl; else cur.lvl = k; render(); save(); toast('가지 단계 표현: ' + LV.find(l => l[0] === k)[1]); };
$('insp').addEventListener('click', e => { const b = e.target.closest('[data-lvl]'); if (!b) return; e.stopImmediatePropagation(); setLv(b.dataset.lvl); inspRender(); }, true);
for (const [k, l] of LV) COMMANDS.push([`가지 단계 표현: ${l}`, '', '단계 깊이 크기 흐리게 작게 글자', () => setLv(k)]);
}

/* ================= v3.6: 색 창 — 선택 막대 바로 위·아래에 · 채우기·테두리·선 색 따로 =================
   Whimsical처럼: 막대가 요소 위에 있으면 막대 위로, 아래에 있으면 막대 아래로 (공간이 없으면 반대쪽)
   주제: n.c(가지 전체) · n.fc(채우기) · n.bc(테두리) · n.lc(들어오는 선) / 보드 요소: c(채우기) · bc(테두리) · tc(글자) */
{
const ED = $('editor'), CF = $('colorFly'), IF = $('itemFly');
function selScreen() {
  const ids = msel.size ? [...msel] : sel ? [sel] : [];
  const b = cur?.edges?.[sel] ? null : unionBox(ids.map(elemBox)); if (!b) return null;
  const [x0, y0] = window.toEd(b.x0, b.y0), [x1, y1] = window.toEd(b.x1, b.y1); return {top: y0, bottom: y1};
}
function placeFly(f, btn, again) {
  if (!f || f.hidden || !btn?.isConnected) return; // 옮겨 둔 창이어도 선택 막대에서 열면 막대에 붙임
  if (!again) requestAnimationFrame(() => placeFly(f, btn, true)); // 손잡이가 붙어 크기가 바뀐 뒤 한 번 더
  const bar = btn.closest('.subbar'); if (!bar || bar.hidden) return;
  f.classList.add('flyanch'); f.style.removeProperty('--fh');
  const E = ED.getBoundingClientRect(), B = bar.getBoundingClientRect(), b = btn.getBoundingClientRect();
  const w = f.offsetWidth, g = 6, bt = B.top - E.top, bb = B.bottom - E.top; let h = f.offsetHeight;
  const S = selScreen();
  // 요소 쪽으로 열면 요소에 겹치므로, 그쪽 공간은 막대~요소 사이만 씀
  const upLimit = S && S.bottom <= bt ? bt - S.bottom : bt, downLimit = S && S.top >= bb ? S.top - bb : E.height - bb;
  const roomUp = upLimit - g - 4, roomDown = downLimit - g - 4;
  let up = S ? (bt + bb) / 2 < (S.top + S.bottom) / 2 : roomUp > roomDown; // 요소 반대쪽이 먼저
  if ((up ? roomUp : roomDown) < Math.min(h, 120) && (up ? roomDown : roomUp) > (up ? roomUp : roomDown)) up = !up; // 아주 좁을 때만 반대로
  const room = Math.max(60, up ? roomUp : roomDown);
  if (h > room) { h = room; f.style.setProperty('--fh', h + 'px'); } // 넘치면 그 칸만큼만 보이고 스크롤 (겹치지 않게)
  const y = Math.max(4, up ? bt - g - h : bb + g);
  const x = Math.max(8, Math.min(E.width - w - 8, b.left - E.left + b.width / 2 - w / 2));
  f.style.setProperty('--fx', Math.round(x) + 'px'); f.style.setProperty('--fy', Math.round(y) + 'px');
}
// 막대가 다시 그려져도 같은 단추를 찾아 따라감
const btnOf = f => f._abar === 'node' ? $('nbColor') : $('itemBar').querySelector(`[data-act="${f._aact}"]`);
const replace = () => { for (const f of [CF, IF]) if (!f.hidden && f.classList.contains('flyanch')) placeFly(f, btnOf(f)); };
{
  const _of = openFly;
  openFly = function (btn, html) {
    _of(btn, html);
    if (btn.closest('#itemBar') && !IF.hidden) { IF._abar = 'item'; IF._aact = btn.dataset.act; placeFly(IF, btn); }
    else IF.classList.remove('flyanch'); // 왼쪽 도구 막대에서 연 창은 원래 자리
  };
  const _av = applyView; applyView = function () { _av(); requestAnimationFrame(replace); };
  const _r = render; render = function () { _r(); requestAnimationFrame(replace); };
  window.addEventListener('resize', () => requestAnimationFrame(replace));
}
// ----- 주제 색 창 -----
const sw = (list, curv, key, auto) => '<div class="sw">' + list.map(c => `<button data-${key}="${c}" class="${c === curv ? 'on' : ''}" style="background:${c}" aria-label="${c}"></button>`).join('') + (auto ? `<button data-${key}="" class="auto${curv ? '' : ' on'}">${auto}</button>` : '') + '</div>';
const LINE_PAL = () => [...new Set([...PAL(), '#1b1d21', '#868e96'])];
const FILL_PAL = () => [...new Set(['#ffffff', '#f1f3f5', '#dee2e6', ...PAL().slice(0, 6).map(c => mixHex(c, '#ffffff', 0.22)), '#fff3a3', ...PAL().slice(0, 4), '#1b1d21'])];
// 색 창: 위쪽 탭(가지·채우기·테두리·선) + 작은 원형 색 격자 + ＋(직접 고르기)
const tabsHTML = (tabs, t) => '<div class="ctabs">' + tabs.map(([k, l]) => `<button data-ctab="${k}" class="${k === t ? 'on' : ''}">${l}</button>`).join('') + '</div>';
const gridHTML = (list, val, key, auto) => '<div class="cgrid">'
  + (auto ? `<button data-k="${key}" data-v="" class="cauto${val ? '' : ' on'}" title="${auto}" aria-label="${auto}">${auto}</button>` : '')
  + list.map(c => c === 'none' ? `<button data-k="${key}" data-v="none" class="cnone${val === 'none' ? ' on' : ''}" title="없음" aria-label="없음"></button>`
    : `<button data-k="${key}" data-v="${c}" class="${(val || '').toLowerCase() === c.toLowerCase() ? 'on' : ''}" style="background:${c}" aria-label="${c}"></button>`).join('')
  + `<label class="cplus" title="직접 고르기"><input type="color" data-k="${key}" value="${/^#[0-9a-f]{6}$/i.test(val || '') ? val : '#3366ff'}">＋</label></div>`;
const NTABS = [['nc', '가지'], ['nf', '채우기'], ['nb', '테두리'], ['nl', '선']], NPROP = {nc: 'c', nf: 'fc', nb: 'bc', nl: 'lc'};
function nodeColorHTML(n) {
  const tabs = n.p ? NTABS : NTABS.slice(0, 3), t = tabs.some(x => x[0] === CF._tab) ? CF._tab : 'nc', isRoot = n.id === cur.root;
  const list = {nc: isRoot ? ROOT_COLS() : PAL(), nf: FILL_PAL(), nb: LINE_PAL(), nl: LINE_PAL()}[t];
  return tabsHTML(tabs, t) + gridHTML(list, n[NPROP[t]], t, isRoot && t === 'nc' ? '기본' : '자동')
    + (n.fc || n.bc || n.lc ? '<button class="creset" data-nreset="1">채우기·테두리·선 기본으로</button>' : '');
}
function openNodeColor(btn) {
  const n = cur.nodes[sel]; if (!n) return;
  if (!CF.hidden && CF.classList.contains('multi')) { CF.hidden = true; return; }
  CF._tab ||= ls.get('cTabN') || 'nc'; CF.classList.add('multi'); CF.innerHTML = nodeColorHTML(n); CF.hidden = false;
  CF._abar = 'node'; placeFly(CF, btn);
}
$('nbColor').onclick = e => openNodeColor(e.currentTarget);
const applyNode = (key, v) => {
  const n = cur.nodes[sel]; if (!n) return; finishEdit(true); mark();
  if (key === 'reset') { delete n.fc; delete n.bc; delete n.lc; } else if (v) n[NPROP[key]] = v; else delete n[NPROP[key]];
  render(); save(); CF.innerHTML = nodeColorHTML(n); placeFly(CF, $('nbColor')); // 창은 열어 둠
};
CF.addEventListener('click', e => {
  if (!CF.classList.contains('multi')) return;
  const tb = e.target.closest('[data-ctab]');
  if (tb) { e.stopImmediatePropagation(); CF._tab = tb.dataset.ctab; ls.set('cTabN', CF._tab); CF.innerHTML = nodeColorHTML(cur.nodes[sel]); placeFly(CF, $('nbColor')); return; }
  if (e.target.closest('.cplus')) { e.stopImmediatePropagation(); return; } // 색 고르기 창은 브라우저가 엶
  const b = e.target.closest('[data-v],[data-nreset]'); if (!b) return;
  e.stopImmediatePropagation(); applyNode(b.dataset.nreset ? 'reset' : b.dataset.k, b.dataset.v);
}, true);
CF.addEventListener('change', e => { if (e.target.matches('input[type=color]') && CF.classList.contains('multi')) applyNode(e.target.dataset.k, e.target.value); });
for (const ev of ['pointerdown', 'mousedown']) CF.addEventListener(ev, e => { if (e.target.closest('.cplus')) e.stopImmediatePropagation(); }, true); // 색 고르기 입력은 막지 않음
{ const _ub = updateBars; updateBars = function () { _ub(); if (CF.classList.contains('multi') && (!cur?.nodes[sel] || mode !== 'edit')) { CF.hidden = true; } }; }
new MutationObserver(() => { if (CF.hidden) CF.classList.remove('multi', 'flyanch'); }).observe(CF, {attributes: true, attributeFilter: ['hidden']});
// 주제 모양에 채우기·테두리 색 입히기
{
  const _se = syncEls;
  syncEls = function () {
    _se();
    for (const [id, el] of els) {
      const n = cur.nodes[id]; if (!n) continue;
      const bg = n.fc || '', bd = n.bc || '', tx = n.fc ? inkOn(n.fc) : '';
      if (el.style.background !== bg) el.style.background = bg;
      if (el.style.borderColor !== bd) el.style.borderColor = bd;
      if (el.style.color !== tx) el.style.color = tx;
    }
  };
}
// 내보내기·미니맵 대비: 선택 막대의 색 점은 채우기 색이 있으면 그것을 보여줌
{ const _ub = updateBars; updateBars = function () { _ub(); const n = cur?.nodes[sel]; if (n && $('nbColorDot')) $('nbColorDot').style.background = n.fc || INF.get(sel)?.col || '#888'; }; }
// ----- 보드 요소 색 창: 채우기 · 테두리 · 글자를 한 창에서 -----
const ITEM_FILL = it => it.k === 'sticky' ? NOTE_C : it.k === 'section' ? SECT_C : it.k === 'card' ? FILL_C.slice(8).concat(['#f08c00', '#0c8599']) : FILL_C;
const IPROP = {ic: 'c', ib: 'bc', it: 'tc'};
function itemTabs(it) {
  const t = [];
  if (['sticky', 'shape', 'card', 'section'].includes(it.k)) t.push(['ic', it.k === 'card' ? '강조 색' : '채우기']);
  if (it.k === 'shape') t.push(['ib', '테두리']);
  if (['text', 'shape', 'sticky', 'card'].includes(it.k)) t.push(['it', '글자']);
  return t;
}
function itemColorHTML(it) {
  const tabs = itemTabs(it); if (!tabs.length) return '';
  const t = tabs.some(x => x[0] === IF._tab) ? IF._tab : tabs[0][0];
  const list = {ic: ITEM_FILL(it), ib: ['#343a40', '#1c62d6', '#e03131', '#2b8a3e', '#e8590c', '#9c36b5', '#adb5bd', '#ffffff', 'none'], it: TEXT_C.concat(['#ffffff'])}[t];
  const val = t === 'it' ? textColorOf(it) : t === 'ib' ? (it.bc || '#343a40') : it.c;
  return (tabs.length > 1 ? tabsHTML(tabs, t) : `<h4>${tabs[0][1]}</h4>`) + gridHTML(list, val, t, null);
}
$('itemBar').addEventListener('click', e => {
  const b = e.target.closest('[data-act="color"]'); if (!b) return;
  const it = cur.items[sel]; if (!it) return;
  e.stopImmediatePropagation(); IF._tab = IF._tab || null; openFly(b, itemColorHTML(it)); IF._multi = !IF.hidden; IF.classList.toggle('cpop', IF._multi); if (IF._multi) placeFly(IF, b);
}, true);
const applyItem = (key, v) => {
  const it = cur.items[sel]; if (!it || !v) return; finishEdit(true); mark(); it[IPROP[key]] = v; render(); save();
  const btn = $('itemBar').querySelector('[data-act="color"]'); if (btn) { IF.innerHTML = itemColorHTML(it); placeFly(IF, btn); } // 열어 둔 채로
};
IF.addEventListener('click', e => {
  if (!IF._multi || IF._insert) return;
  const tb = e.target.closest('[data-ctab]');
  if (tb) { e.stopImmediatePropagation(); IF._tab = tb.dataset.ctab; IF.innerHTML = itemColorHTML(cur.items[sel]); placeFly(IF, $('itemBar').querySelector('[data-act="color"]')); return; }
  if (e.target.closest('.cplus')) { e.stopImmediatePropagation(); return; }
  const b = e.target.closest('[data-v]'); if (!b) return;
  e.stopImmediatePropagation(); applyItem(b.dataset.k, b.dataset.v);
}, true);
IF.addEventListener('change', e => { if (IF._multi && e.target.matches('input[type=color]')) applyItem(e.target.dataset.k, e.target.value); });
for (const ev of ['pointerdown', 'mousedown']) IF.addEventListener(ev, e => { if (e.target.closest('.cplus')) e.stopImmediatePropagation(); }, true);
new MutationObserver(() => { if (IF.hidden) { IF._multi = false; IF.classList.remove('flyanch', 'cpop'); } }).observe(IF, {attributes: true, attributeFilter: ['hidden']});
// 색 단추 하나로 합쳤으니 따로 있던 '글자색'·'테두리' 단추는 숨김
{ const _bb = boardBars; boardBars = function () { _bb(); $('itemBar').querySelectorAll('[data-act="tcolor"],[data-act="border"]').forEach(b => b.remove()); }; }
}

/* ================= v3.7: 메모지·도형·카드·텍스트에도 [손글씨] 창 · 새 메모는 펜슬 기기에서 바로 펜으로 =================
   손글씨 창의 가운데 점선 칸 = 그 요소. 쓴 획은 요소에 붙은 펜 글씨(cur.aink)로 들어가 함께 움직인다.
   [텍스트로 변환]을 고르면 글자로 요소에 덧붙인다. */
{
const INK_KINDS = ['sticky', 'shape', 'card', 'text'];
let padItem = null, padMap = null, padBg0 = '';
{ const _bb = boardBars; boardBars = function () {
  _bb(); const it = cur?.items[sel], ib = $('itemBar');
  if (it && INK_KINDS.includes(it.k) && !ib.hidden && !ib.querySelector('[data-act="ink"]')) {
    const at = ib.querySelector('[data-act="edit"]'), h = '<button data-act="ink" title="펜슬로 손글씨 쓰기 (글자로 변환도 가능)">손글씨</button>';
    if (at) at.insertAdjacentHTML('afterend', h); else ib.insertAdjacentHTML('afterbegin', h);
  }
}; }
function openItemPad(id) {
  const it = cur?.items[id]; if (!it) return;
  finishEdit(true);
  const s0 = sz.get(id) || {w: it.w, h: it.h || 40}, W = s0.w, H = s0.h;
  const k = Math.min(760 / W, 330 / H), ox = (800 - W * k) / 2, oy = (360 - H * k) / 2;
  padItem = id; padMap = {k, ox, oy}; padNode = null; padNew = false;
  padS = (cur.aink || []).filter(s => s.a === id).map(s => { const {a, ...r} = s; return {...r, w: r1(s.w * k), p: s.p.map((v, i) => i % 3 === 0 ? r1(v * k + ox) : i % 3 === 1 ? r1(v * k + oy) : v)}; });
  const bg = $('padBg'); padBg0 = bg.innerHTML;
  bg.innerHTML = padBg0 + `<rect x="${r1(ox)}" y="${r1(oy)}" width="${r1(W * k)}" height="${r1(H * k)}" rx="10" fill="${it.k === 'text' ? 'none' : (it.c || '#fff')}" fill-opacity=".35" stroke="#868e96" stroke-width="1.5" stroke-dasharray="6 5"/>`;
  renderPenBars(); if (pen.t === 'er' && !padS.length) pen.t = 'pen';
  setPadMode(padMode); drawPad(); $('padDlg').showModal();
}
window.openItemPad = openItemPad;
{ const _spm = setPadMode; setPadMode = function (m) { _spm(m); if (padItem && m !== 'text') $('padHint').textContent = '점선 칸이 이 요소입니다. 펜슬로 쓴 그대로 요소 안에 들어가고, 요소와 함께 움직입니다.'; }; }
const endItemPad = () => { $('padBg').innerHTML = padBg0; const id = padItem; padItem = null; return id; };
const _cp = closePad;
closePad = function (apply) {
  if (!padItem) return _cp(apply);
  $('padDlg').close();
  const id = endItemPad(), it = cur?.items[id]; if (!it) return;
  if (apply) {
    const {k, ox, oy} = padMap, old = (cur.aink || []).filter(s => s.a === id);
    const neu = padS.map(s => ({...s, a: id, w: r1(s.w / k), p: s.p.map((v, i) => i % 3 === 0 ? r1((v - ox) / k) : i % 3 === 1 ? r1((v - oy) / k) : v)}));
    const same = old.length === neu.length && JSON.stringify(old.map(s => s.p)) === JSON.stringify(neu.map(s => s.p));
    if (!same) { mark(); cur.aink = (cur.aink || []).filter(s => s.a !== id).concat(neu); }
  }
  padS = []; sel = id; render(); save();
};
$('padCands').addEventListener('click', e => {
  const b = e.target.closest('[data-cand]'); if (!b || !padItem) return;
  const it = cur?.items[padItem]; if (!it) return;
  mark(); it.t = it.t ? it.t + '\n' + b.dataset.cand : b.dataset.cand;
  padS = []; closePad(false);
});
$('itemBar').addEventListener('click', e => { if (e.target.closest('[data-act="ink"]') && cur?.items[sel]) openItemPad(sel); });
COMMANDS.push(['선택한 요소에 손글씨 쓰기', '', '메모지 도형 펜슬 필기', () => openItemPad(sel), () => cur?.items[sel] && INK_KINDS.includes(cur.items[sel].k)]);

// 펜슬 기기에서 새 메모·도형을 만들면 글자 편집(키보드·스크리블)을 바로 열지 않음 → 펜슬로 바로 쓰기
const penDev = () => !!ls.get('penSeen') && penWrites && navigator.maxTouchPoints > 0;
let noAuto = false;
const _ai = addItem;
addItem = function (...a) { noAuto = penDev(); try { return _ai.apply(this, a); } finally { noAuto = false; } };
const _sie = startItemEdit;
startItemEdit = function (...a) {
  if (noAuto) { const n = ls.get('inkHint') || 0; if (n < 3) { ls.set('inkHint', n + 1); toast('펜슬로 바로 쓰세요 · 글자 입력은 [텍스트]'); } return; }
  return _sie.apply(this, a);
};
}

/* v3.8.1: '펜슬 선택 켬'(펜슬로 고르기) 상태에서도 글자 고치는 요소 위의 펜슬은 스크리블에 맡김
   (펜슬이 끌기·편집 끝내기로 처리되면 변환 도중 편집 칸이 사라져 사파리가 멈춤) */
document.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'pen' || !editing) return;
  const inEd = (editEl && (editEl.contains(e.target) || ielS.get(editing)?.contains(e.target))) || e.target.closest?.('.node.editing');
  if (inEd) e.stopImmediatePropagation(); // 기본 동작(커서·스크리블)은 그대로
}, true);

/* v3.8.2: 두 손가락 확대 뒤 '손가락이 남아 있다'로 굳어 펜·손가락이 무반응이 되던 문제
   - 화면 밖(도구 막대 등)에서 손을 떼 stage가 뗌 신호를 못 받으면 ptrs에 손가락이 남아 gest가 'none'으로 굳었다
   - ① 어디서 떼든 window에서 받아 정리 ② 화면에 닿은 손가락이 0개(touchend)면 남은 손가락 기록을 비움 ③ 펜이 닿으면 굳은 확대 상태를 풂 */
{
  const unstick = why => {
    let n = 0; for (const [id, p] of ptrs) if (p.touch) { ptrs.delete(id); n++; }
    if (gest && (gest.type === 'none' || gest.type === 'pinch')) { gest = null; window.diag?.(`굳은 손가락 상태 풂(${why}, 남은 기록 ${n})`, true); saveViewSoon(); }
  };
  for (const ty of ['pointerup', 'pointercancel']) window.addEventListener(ty, e => {
    if (ptrs.has(e.pointerId)) setTimeout(() => { if (ptrs.has(e.pointerId)) endPtr(e); }, 0); // stage가 못 받은 뗌
  }, true);
  for (const ty of ['touchend', 'touchcancel']) window.addEventListener(ty, e => { if (e.touches.length === 0) setTimeout(() => unstick('손 모두 뗌'), 0); }, {passive: true});
  document.addEventListener('pointerdown', e => { if (e.pointerType === 'pen' && gest && (gest.type === 'none' || gest.type === 'pinch')) unstick('펜 닿음'); }, true);
}

/* v3.8.3: iPad가 페이지를 확대해 버린 경우(visualViewport.scale > 1) 원래 배율로 되돌림
   (확대된 동안 iPad는 손가락을 페이지 이동으로 쓰고 앱에 포인터 신호를 주지 않아 펜·손 모두 무반응이 됨) */
{
  const meta = document.querySelector('meta[name="viewport"]'), base = meta?.content || '';
  let fixing = false, tried = 0; const base0 = window.visualViewport?.scale || 1; // 이 기기의 평소 배율(1.15로 고정된 기기도 있음)
  const resetZoom = why => {
    const vv = window.visualViewport; if (!vv || vv.scale <= base0 + 0.01 || fixing || !meta || tried > 2) return; tried++; setTimeout(() => tried = 0, 5000);
    fixing = true; window.diag?.(`페이지 확대 ${vv.scale.toFixed(2)} → 1로 되돌림(${why})`, true);
    meta.content = base.replace('maximum-scale=1', 'maximum-scale=1.0001'); // 바꿨다 되돌리면 사파리가 배율을 다시 맞춤
    setTimeout(() => { meta.content = base; window.scrollTo(0, 0); fixing = false; setTimeout(() => { if (vv.scale > base0 + 0.01) window.diag?.(`아직 배율 ${vv.scale.toFixed(2)}`, true); }, 400); }, 60);
  };
  window.visualViewport?.addEventListener('resize', () => setTimeout(() => resetZoom('화면 바뀜'), 250));
  for (const ty of ['touchend', 'touchcancel']) window.addEventListener(ty, e => { if (!e.touches.length) setTimeout(() => resetZoom('손 뗌'), 50); }, {passive: true});
  document.addEventListener('focusout', () => setTimeout(() => resetZoom('글자 입력 끝'), 300));
  // 두 손가락 페이지 확대 자체를 막음 (도구 막대 위에서 시작해도)
  document.addEventListener('touchmove', e => { if (e.touches.length > 1 && !e.target.closest?.('#stage')) e.preventDefault(); }, {passive: false});
}

/* v3.8.4: '펜슬이 닿아 있음'(penDown)이 풀리지 않아 손가락이 모두 손바닥으로 막히던 문제
   스크리블이 펜 획을 가져가면 펜 뗌(pointerup/cancel)이 오지 않을 수 있다 → 터치 목록에 펜슬이 없거나, 펜 신호가 3초 넘게 없으면 풂 */
{
  let lastPen = 0;
  for (const ty of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) window.addEventListener(ty, e => { if (e.pointerType === 'pen') lastPen = performance.now(); }, true);
  const release = why => { if (!penDown) return; penDown = false; penUpAt = performance.now() - PALM_AFTER; document.getElementById('editor')?.classList.remove('writing'); window.diag?.(`펜 닿음 상태 풂(${why})`, true); };
  // 터치 이벤트는 펜슬(stylus)이 화면에 있는지 정확히 알려 줌 — 펜슬 없이 손가락이 닿으면 펜은 떨어진 것
  window.addEventListener('touchstart', e => { if (penDown && ![...e.touches].some(t => t.touchType === 'stylus')) release('손가락 닿을 때 펜슬 없음'); }, {capture: true, passive: true});
  for (const ty of ['touchend', 'touchcancel']) window.addEventListener(ty, e => { if (penDown && ![...e.touches].some(t => t.touchType === 'stylus')) setTimeout(() => { if (performance.now() - lastPen > 120) release('펜슬 뗌(터치)'); }, 150); }, {capture: true, passive: true});
  setInterval(() => { if (penDown && performance.now() - lastPen > 3000) release('펜 신호 3초 없음'); }, 500);
}

/* v3.8.5 (QA 반영): 손가락·펜 끌기 상태(gest)가 남아 이후 입력이 모두 무시되던 경로
   ① 손을 모두 뗐는데 손가락으로 시작한 gest가 남아 있으면 그 자리에서 뗀 것으로 끝냄
   ② 포인터 캡처를 잃고(스크리블·시스템 제스처) 0.4초 동안 그 포인터 신호가 없으면 취소로 끝냄 */
{
  const finish = (type, why) => {
    if (!gest || gest.id == null || gest.type === 'draw' || gest.type === 'erase') return;
    const p = ptrs.get(gest.id), g = gest;
    window.diag?.(`남은 동작 ${g.type} 끝냄(${why})`, true);
    endPtr({type, pointerId: g.id, clientX: p?.x ?? g.sx ?? 0, clientY: p?.y ?? g.sy ?? 0, target: stage, preventDefault() {}});
    if (gest === g) gest = null;
  };
  for (const ty of ['touchend', 'touchcancel']) window.addEventListener(ty, e => {
    if (e.touches.length) return;
    setTimeout(() => { if (gest && gest.id != null && (ptrs.get(gest.id)?.touch || !ptrs.has(gest.id))) finish('pointerup', '손 모두 뗌'); }, 120); // 앞의 정리(v3.8.2)가 손가락 기록을 먼저 지웠을 수 있음
  }, {passive: true});
  let lost = null;
  stage.addEventListener('lostpointercapture', e => {
    if (!gest || e.pointerId !== gest.id || gest.type === 'draw' || !ptrs.has(e.pointerId)) return;
    const id = e.pointerId, t0 = performance.now(); lost = {id, t0};
    setTimeout(() => { if (lost?.id === id && lost.t0 === t0 && gest?.id === id && ptrs.has(id)) finish('pointercancel', '캡처 잃음'); }, 400);
  });
  for (const ty of ['pointermove', 'pointerup', 'pointercancel']) window.addEventListener(ty, e => { if (lost && e.pointerId === lost.id) lost = null; }, true);
}

/* v3.9: 오른쪽 위 [⋯] 메뉴 — 묶음(지도·펜슬·저장·도움말)·아이콘·켜짐/꺼짐 스위치, [⋯] 바로 아래에 붙여 펜 막대를 가리지 않게 */
document.addEventListener('DOMContentLoaded', () => {
  const M = $('moreMenu'); if (!M) return;
  const SV = p => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.9' stroke-linecap='round' stroke-linejoin='round'>${p}</svg>`)}")`;
  const IC = {
    rename: '<path d=\'M4 20h4L19 9l-4-4L4 16z\'/><path d=\'M13 7l4 4\'/>',
    theme: '<circle cx=\'12\' cy=\'12\' r=\'8\'/><path d=\'M12 4a8 8 0 0 0 0 16c1.5 0 2-1 2-2s-1-1.5-1-2.5S14 14 15.5 14H18a2 2 0 0 0 2-2\'/><circle cx=\'8.5\' cy=\'10\' r=\'1\'/><circle cx=\'12\' cy=\'7.5\' r=\'1\'/>',
    rail: '<rect x=\'4\' y=\'4\' width=\'6\' height=\'16\' rx=\'2\'/><path d=\'M14 7h6M14 12h6M14 17h6\'/>',
    mini: '<rect x=\'3\' y=\'5\' width=\'18\' height=\'14\' rx=\'2\'/><rect x=\'12\' y=\'11\' width=\'6\' height=\'5\' rx=\'1\'/>',
    pen: '<path d=\'M15 4l5 5L9 20H4v-5z\'/>',
    inkset: '<path d=\'M4 7h10M18 7h2M4 17h4M12 17h8\'/><circle cx=\'16\' cy=\'7\' r=\'2\'/><circle cx=\'10\' cy=\'17\' r=\'2\'/>',
    export: '<path d=\'M12 15V4M8 8l4-4 4 4\'/><path d=\'M5 14v5h14v-5\'/>',
    json: '<path d=\'M6 3h9l4 4v14H6z\'/><path d=\'M15 3v4h4M9 13h6M9 17h6\'/>',
    all: '<rect x=\'4\' y=\'4\' width=\'16\' height=\'5\' rx=\'1.5\'/><rect x=\'4\' y=\'11\' width=\'16\' height=\'5\' rx=\'1.5\'/><path d=\'M8 20h8\'/>',
    sync: '<path d=\'M20 12a8 8 0 0 1-14 5M4 12a8 8 0 0 1 14-5\'/><path d=\'M18 3v4h-4M6 21v-4h4\'/>',
    install: '<rect x=\'7\' y=\'3\' width=\'10\' height=\'18\' rx=\'2\'/><path d=\'M12 8v6M9.5 11.5 12 14l2.5-2.5\'/>',
    pal: '<rect x=\'3\' y=\'5\' width=\'18\' height=\'14\' rx=\'2\'/><path d=\'M7 10l3 2-3 2M12 15h5\'/>',
    keys: '<rect x=\'3\' y=\'6\' width=\'18\' height=\'12\' rx=\'2\'/><path d=\'M7 10h.01M11 10h.01M15 10h.01M8 14h8\'/>',
    diag: '<path d=\'M3 12h4l2-5 4 10 2-5h6\'/>',
    log: '<path d=\'M5 4h14v16H5z\'/><path d=\'M8 8h8M8 12h8M8 16h5\'/>',
    clear: '<path d=\'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3\'/>',
  };
  const byText = t => [...M.querySelectorAll(':scope > button')].find(b => b.textContent.trim().startsWith(t));
  const pick = (sel, ic, tog) => { const b = sel.startsWith('#') ? M.querySelector(sel) : byText(sel); if (!b) return null; b.dataset.ic = ic; b.style.setProperty('--ic', SV(IC[ic])); if (tog) b.classList.add('mtog'); return b; };
  const groups = [
    ['지도', [pick('#mRename', 'rename'), pick('#mTheme', 'theme'), pick('도구 모음 편집', 'rail'), pick('미니맵 켜기', 'mini')]],
    ['펜슬', [pick('#mPenWrite', 'pen', true), pick('필기 설정', 'inkset')]],
    ['저장·내보내기', [pick('#mPng', 'export'), pick('#mJson', 'json'), pick('#mBackupAll', 'all'), pick('#mSync', 'sync'), pick('#mInstall', 'install')]],
    ['도움말·진단', [pick('명령 팔레트', 'pal'), pick('#mKeys', 'keys'), pick('#mDiag', 'diag', true), pick('#mDiagLog', 'log')]],
  ];
  const used = new Set(groups.flatMap(g => g[1]).filter(Boolean)), clr = pick('#mClearInk', 'clear'), ver = $('mVer');
  const rest = [...M.querySelectorAll(':scope > button')].filter(b => !used.has(b) && b !== clr); // 모르는 항목도 빠뜨리지 않음
  if (rest.length) groups.push(['기타', rest]);
  M.textContent = '';
  for (const [h, list] of groups) { const items = list.filter(Boolean); if (!items.length) continue; const s = document.createElement('div'); s.className = 'msec'; s.innerHTML = `<h5>${h}</h5>`; s.append(...items); M.append(s); }
  if (clr) { const s = document.createElement('div'); s.className = 'msec mdanger'; s.append(clr); M.append(s); }
  if (ver) M.append(ver);
  // '…: 켜짐/꺼짐' 글자 → 이름 + 스위치
  const norm = b => { const m = b.textContent.match(/^(.*?):\s*(켜짐|꺼짐)\s*$/); if (!m) return; b.dataset.on = m[2] === '켜짐' ? '1' : '0'; b.textContent = m[1]; b.setAttribute('aria-pressed', m[2] === '켜짐'); };
  for (const b of M.querySelectorAll('.mtog')) { norm(b); new MutationObserver(() => norm(b)).observe(b, {childList: true, characterData: true, subtree: true}); }
  // [⋯] 바로 아래, 오른쪽 끝 맞춤
  const place = () => {
    if (M.hidden) return; const E = $('editor').getBoundingClientRect(), B = $('moreBtn').getBoundingClientRect();
    const top = Math.round(B.bottom - E.top + 8);
    M.style.setProperty('--mt', top + 'px'); M.style.setProperty('--mr', Math.max(8, Math.round(E.right - B.right - 6)) + 'px');
  };
  new MutationObserver(place).observe(M, {attributes: true, attributeFilter: ['hidden']});
  window.addEventListener('resize', place);
});
