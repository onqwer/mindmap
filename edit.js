'use strict';
/* ================= 편집 강화 (v3.2) — Whimsical 실측·오픈소스 비교에서 나온 개선 =================
   1. 빠른 추가 손잡이(＋): 고른 요소 둘레 4방향 → 같은 모양 상자 + 연결선 + 바로 입력
   2. 선택 막대를 고른 요소 바로 위에 띄움 (옮기는 동안 숨김, 사용자가 옮긴 막대는 그 자리 유지)
   3. 복사·잘라내기·붙여넣기 (Ctrl+C/X/V, 같은 지도는 +24 어긋나게, 연결선 함께)
   4. 글 붙여넣기: 들여쓰기·글머리표·# 제목 목록 → 마인드맵 주제로
   5. 저장 보호: 영구 저장 요청 · 저장 실패 안내 창 · 백업 알림
   6. 내보내기 창: PNG(배율·배경·선택만·클립보드) · SVG · Markdown · OPML
   P1: ] [ 앞뒤 순서 · 요소 Tab/Enter/Alt+방향키 · 도구 고정 · 찾아 바꾸기 · Shift+0/1/2 확대 · 접근성 */
{
const ED = $('editor');
const onSel = () => msel.size ? [...msel] : sel && (cur?.nodes[sel] || cur?.items[sel]) ? [sel] : [];
const toEd = (wx, wy) => { const s = stage.getBoundingClientRect(), e = ED.getBoundingClientRect(); return [s.left - e.left + view.x + wx * view.k, s.top - e.top + view.y + wy * view.k]; };
const typing = t => t?.closest?.('input,textarea,[contenteditable="true"],[contenteditable="plaintext-only"]');
const busyUI = () => !cur || ED.hidden || $('padDlg').open || $('tplDlg').open || $('palDlg')?.open || document.querySelector('dialog[open]');
const QK = ['sticky', 'text', 'shape', 'card'];

/* ---------- 1. 빠른 추가 손잡이 ---------- */
const qa = document.createElement('div'); qa.id = 'qadd'; qa.hidden = true;
const PLUS = '<svg viewBox="0 0 24 24"><path d="M12 7v10M7 12h10"/></svg>';
qa.innerHTML = ['t', 'r', 'b', 'l'].map(d => `<button data-q="${d}">${PLUS}</button>`).join('');
ED.appendChild(qa);
const GAP = 96;
function freeAt(x, y, w, h, skip) {
  const m = 10;
  for (const it of Object.values(cur.items)) {
    if (it.id === skip || isBack(it)) continue; const b = elemBox(it.id); if (!b) continue;
    if (x < b.x1 + m && x + w > b.x0 - m && y < b.y1 + m && y + h > b.y0 - m) return false;
  }
  for (const id of els.keys()) { const b = elemBox(id); if (b && x < b.x1 + m && x + w > b.x0 - m && y < b.y1 + m && y + h > b.y0 - m) return false; }
  return true;
}
// 요소 옆에 같은 모양 상자를 만들고 연결 (from: 연결 시작 요소, null이면 연결 없음)
function quickItem(id, dir, from) {
  const it = cur.items[id]; if (!it || isBack(it)) return;
  finishEdit(true);
  const s = sz.get(id) || {w: it.w, h: it.h || 40};
  const same = QK.includes(it.k), k = same ? it.k : 'card';
  const [w, h] = same ? [it.w, it.h] : DSIZE.card, hh = same && AUTO_H.has(k) ? s.h : h;
  let x = it.x + (s.w - w) / 2, y = it.y + (s.h - hh) / 2;
  if (dir === 'r') x = it.x + s.w + GAP; if (dir === 'l') x = it.x - GAP - w;
  if (dir === 'b') y = it.y + s.h + GAP * 0.6; if (dir === 't') y = it.y - GAP * 0.6 - hh;
  const step = dir === 'r' || dir === 'l' ? [0, hh + 28] : [w + 28, 0];
  for (let i = 0; i < 14 && !freeAt(x, y, w, hh, id); i++) { x += step[0]; y += step[1]; }
  mark();
  const nid = uid(), keep = {};
  if (same) for (const p of ['c', 'tc', 'bc', 'sk', 'fs', 'fw']) if (it[p] != null) keep[p] = it[p];
  cur.items[nid] = {id: nid, k, x: r1(x), y: r1(y), w, h, t: '', z: maxZ() + 1, ...ITEM_DEF[k](), ...keep};
  const a = from === undefined ? id : from;
  if (a && (cur.items[a] || cur.nodes[a])) { const eid = uid(); cur.edges[eid] = {id: eid, a, b: nid, ln: edgeStyle.ln, ar: edgeStyle.ar, w: edgeStyle.w, c: edgeStyle.c}; }
  sel = nid; render(); save(); startItemEdit(nid);
}
function quickNode(id, dir) {
  const n = cur.nodes[id]; if (!n) return;
  const down = layOf() === 'down', side = id === cur.root ? 0 : (INF.get(id)?.side || 1);
  const child = down ? dir === 'b' : (dir === 'r' && side >= 0) || (dir === 'l' && side <= 0);
  if (!child) { if (n.p) addSibling(id); return; }
  finishEdit(true); mark(); if (n.f) n.f = false;
  const nid = addNode(id, nextOrder(id), id === cur.root && !down ? (dir === 'l' ? -1 : 1) : undefined);
  save(); startEdit(nid, true);
}
function qaDirs() {
  if (cur.items[sel]) return ['t', 'r', 'b', 'l'];
  const n = cur.nodes[sel]; if (!n) return [];
  if (layOf() === 'down') return n.p ? ['b', 'r'] : ['b'];
  if (NEWLAYS.includes(layOf())) return n.p ? ['b', 'r'] : ['r'];   // 트리 표·타임라인·피시본: 오른쪽 = 하위, 아래 = 같은 단계
  if (layOf() === 'right' && !n.p) return ['r'];
  const side = sel === cur.root ? 0 : (INF.get(sel)?.side || 1), d = [];
  if (side >= 0) d.push('r'); if (side <= 0) d.push('l'); if (n.p) d.push('b');
  return d;
}
const QLAB = {item: {t: '위에 상자 추가', r: '오른쪽에 이어서 추가 (Tab)', b: '아래에 추가', l: '왼쪽에 추가'}};
function placeQA() {
  const it = cur?.items[sel], n = cur?.nodes[sel];
  const show = !!(cur && (it && !isBack(it) || n) && mode === 'edit' && !msel.size && !presenting && !connectFrom && !ED.classList.contains('dragsel'));
  const b = show && elemBox(sel);
  if (!b || (b.x1 - b.x0) * view.k < 18) { qa.hidden = true; return; }
  const [x0, y0] = toEd(b.x0, b.y0), [x1, y1] = toEd(b.x1, b.y1), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, o = it ? 32 : 34; // 요소는 크기 조절 손잡이와 겹치지 않게 조금 더 밖
  const bs = bars().find(x => !x.hidden && x.classList.contains('anch'))?._side; // 막대가 붙은 쪽의 ＋는 숨김(막대와 겹치지 않게)
  const kidD = d => layOf() === 'down' ? d === 'b' : d === 'r' || d === 'l'; // 모던 테마: 주제의 ＋는 가지 방향(하위) 하나만 — 같은 단계는 Enter
  const dirs = qaDirs().filter(d => !(d === 't' && bs === 'up') && !(d === 'b' && bs === 'down') && !(n && cur.th === 'mind' && !kidD(d))), pos = {t: [cx, y0 - o], r: [x1 + o, cy], b: [cx, y1 + o], l: [x0 - o, cy]};
  qa.hidden = false;
  for (const btn of qa.children) {
    const d = btn.dataset.q, on = dirs.includes(d); btn.hidden = !on; if (!on) continue;
    btn.style.left = pos[d][0] + 'px'; btn.style.top = pos[d][1] + 'px';
    const lab = it ? QLAB.item[d] : (d === 'b' && layOf() !== 'down') || (d === 'r' && layOf() === 'down') ? '같은 단계 주제 추가 (Enter)' : '하위 주제 추가 (Tab)';
    if (btn.title !== lab) { btn.title = lab; btn.setAttribute('aria-label', lab); }
  }
}
for (const ev of ['pointerdown', 'mousedown']) qa.addEventListener(ev, e => { e.preventDefault(); e.stopPropagation(); });
qa.addEventListener('click', e => {
  const b = e.target.closest('[data-q]'); if (!b || !sel) return;
  if (cur.items[sel]) quickItem(sel, b.dataset.q); else if (cur.nodes[sel]) quickNode(sel, b.dataset.q);
});

/* ---------- 2. 선택 막대를 고른 요소 위에 ---------- */
const bars = () => [$('nodeBar'), $('itemBar'), $('multiBar')].filter(Boolean);
function selBox() {
  if (msel.size > 1) return unionBox([...msel].map(elemBox));
  if (!sel || !cur) return null;
  if (cur.edges?.[sel]) { const p = $('edges').querySelector(`[data-eid="${sel}"]`); if (!p) return null; const r = p.getBBox(); return {x0: r.x, y0: r.y, x1: r.x + r.width, y1: r.y + r.height}; }
  return elemBox(sel);
}
function anchorBars() {
  const b = cur && selBox(), drag = ED.classList.contains('dragsel');
  const E = ED.getBoundingClientRect();
  for (const bar of bars()) {
    if (bar.hidden || !b || presenting) { bar.classList.remove('anch'); continue; }
    if (drag) continue; // 옮기는 동안은 숨김(CSS)
    bar.classList.add('anch');
    const [x0, y0] = toEd(b.x0, b.y0), [x1, y1] = toEd(b.x1, b.y1);
    const g = 10, w = bar.offsetWidth, h = bar.offsetHeight, top = 62; // 요소 바로 위(공간 없으면 바로 아래)
    let y = y0 - g - h; bar._side = 'up'; if (y < top) { y = y1 + g; bar._side = 'down'; } if (y + h > E.height - 8) { y = Math.max(top, Math.min(y0 - g - h, E.height - h - 8)); bar._side = y < y0 ? 'up' : 'down'; }
    const rl = $('rail'), rr = !rl.hidden && rl.offsetParent && rl.getBoundingClientRect();
    const minX = rr && rr.left - E.left < 40 && rr.right - E.left + 6 + w < E.width - 8 && y < rr.bottom - E.top && y + h > rr.top - E.top ? rr.right - E.left + 6 : 8; // 왼쪽 도구 막대에 가리지 않게
    const x = Math.max(minX, Math.min(E.width - w - 8, (x0 + x1) / 2 - w / 2));
    bar.style.setProperty('--ax', Math.round(x) + 'px'); bar.style.setProperty('--ay', Math.round(y) + 'px');
  }
}
let anRaf = 0;
const refresh = () => { if (anRaf) return; anRaf = requestAnimationFrame(() => { anRaf = 0; if (!cur || ED.hidden) { qa.hidden = true; return; } anchorBars(); placeQA(); }); };
const refreshNow = () => { cancelAnimationFrame(anRaf); anRaf = 0; if (!cur || ED.hidden) { qa.hidden = true; return; } anchorBars(); placeQA(); };
{
  const _render = render; render = function () { _render(); refreshNow(); };
  const _av = applyView; applyView = function () { _av(); refresh(); };
  const _pos = position; position = function () { _pos(); refresh(); };
}
// 옮기는 동안 손잡이·막대 숨김
window.addEventListener('pointermove', () => {
  const on = !!((gest && gest.moved && ['node', 'item', 'iresize', 'resize'].includes(gest.type)) || mdrag);
  if (on !== ED.classList.contains('dragsel')) { ED.classList.toggle('dragsel', on); if (on) qa.hidden = true; else refresh(); }
}, {passive: true});
const endDrag = () => setTimeout(() => { if (ED.classList.contains('dragsel')) { ED.classList.remove('dragsel'); refresh(); } }, 0);
window.addEventListener('pointerup', endDrag); window.addEventListener('pointercancel', endDrag);
window.addEventListener('resize', refresh);
// 글자를 쓰거나 막대 내용이 바뀌어 크기가 달라져도 바로 다시 붙임
document.addEventListener('input', refresh, true);
{ const ro = new ResizeObserver(refresh); for (const b of bars()) { ro.observe(b); new MutationObserver(refresh).observe(b, {attributes: true, attributeFilter: ['hidden']}); } }
window.addEventListener('hashchange', () => { qa.hidden = true; ED.classList.remove('dragsel'); });

/* ---------- 3. 복사 · 잘라내기 · 붙여넣기 ---------- */
let clip = null;
const nodeLabel = n => { const t = (n.t || '').replace(/\s*\n\s*/g, ' / ').trim() || (n.ink ? '(손글씨)' : ''); return t && ((n.ic ? n.ic + ' ' : '') + t + (n.pg != null ? ` (${n.pg}%)` : '') + (n.tg?.length ? ' ' + n.tg.map(x => '#' + x.replace(/\s+/g, '_')).join(' ') : '')); };
function clipText(c) {
  const kids = new Map(), ids = new Set(c.nodes.map(n => n.id)), out = [];
  for (const n of c.nodes) if (ids.has(n.p)) { if (!kids.has(n.p)) kids.set(n.p, []); kids.get(n.p).push(n); }
  for (const a of kids.values()) a.sort((x, y) => x.o - y.o);
  const go = (n, d) => { out.push('  '.repeat(d) + '- ' + nodeLabel(n)); (kids.get(n.id) || []).forEach(k => go(k, d + 1)); };
  c.nodes.filter(n => !ids.has(n.p)).forEach(n => go(n, 0));
  for (const it of c.items) { const t = [it.t, it.u, ...(it.cells || []).flat()].filter(Boolean).join(' ').trim(); if (t) out.push(t); }
  return out.join('\n') || `[마인드맵 요소 ${c.nodes.length + c.items.length}개]`;
}
function doCopy(ids) {
  if (!ids.length) return null;
  const nodeIds = new Set();
  for (const id of ids) if (cur.nodes[id]) for (const k of subtree(id)) nodeIds.add(k);
  const nodes = [...nodeIds].map(k => JSON.parse(JSON.stringify(cur.nodes[k])));
  const items = ids.filter(id => cur.items[id]).map(id => JSON.parse(JSON.stringify(cur.items[id])));
  const all = new Set([...nodeIds, ...items.map(i => i.id)]);
  const edges = Object.values(cur.edges).filter(e => all.has(e.a) && all.has(e.b)).map(e => ({...e}));
  const imgs = {}; for (const it of items) if (it.img && cur.imgs[it.img]) imgs[it.img] = cur.imgs[it.img];
  const aink = (cur.aink || []).filter(s => all.has(s.a)).map(s => JSON.parse(JSON.stringify(s)));
  clip = {src: cur.id, nodes, items, edges, imgs, aink, box: unionBox([...all].map(elemBox)), n: 0};
  clip.text = clipText(clip);
  return clip;
}
function pasteClip(c = clip) {
  if (!c || !cur) return;
  finishEdit(true); mark(); c.n++;
  const map = new Map(), nid = k => { if (!map.has(k)) map.set(k, uid()); return map.get(k); };
  let dx = 24 * c.n, dy = 24 * c.n;
  const vw = viewportWorld(), b = c.box;
  if (b && (c.src !== cur.id || b.x1 + dx < vw.x0 || b.x0 + dx > vw.x1 || b.y1 + dy < vw.y0 || b.y0 + dy > vw.y1)) {
    const [cx, cy] = viewCenter(); dx = r1(cx - (b.x0 + b.x1) / 2); dy = r1(cy - (b.y0 + b.y1) / 2); // 화면 밖이면 가운데로
  }
  const target = !msel.size && cur.nodes[sel] ? sel : null; // 고른 주제 아래로 붙임
  if (target && cur.nodes[target].f) cur.nodes[target].f = false;
  const inSet = new Set(c.nodes.map(n => n.id)), out = [], attached = [];
  for (const n of c.nodes) {
    const m = {...JSON.parse(JSON.stringify(n)), id: nid(n.id), x: r1(n.x + dx), y: r1(n.y + dy)};
    if (inSet.has(n.p)) m.p = nid(n.p);
    else {
      delete m.s; delete m.f;
      if (target) { m.p = target; m.o = nextOrder(target); if (target === cur.root) m.s = pickSide(); attached.push(m.id); }
      else m.p = null;
      out.push(m.id);
    }
    cur.nodes[m.id] = m;
  }
  if (!cur.root || !cur.nodes[cur.root]) cur.root = out.find(id => !cur.nodes[id].p) || cur.root;
  for (const [k, v] of Object.entries(c.imgs)) if (!cur.imgs[k]) cur.imgs[k] = v;
  const gmap = new Map(); // 붙인 것끼리 새 묶음 (원래 묶음에 섞이지 않게)
  for (const it of c.items.slice().sort((a, b) => (a.z || 0) - (b.z || 0))) {
    const id = nid(it.id);
    cur.items[id] = {...JSON.parse(JSON.stringify(it)), id, x: r1(it.x + dx), y: r1(it.y + dy), z: isBack(it) ? minZ() - 1 : maxZ() + 1};
    if (it.g) { if (!gmap.has(it.g)) gmap.set(it.g, uid()); cur.items[id].g = gmap.get(it.g); }
    out.push(id);
  }
  for (const e of c.edges) { const id = uid(); cur.edges[id] = {...e, id, a: nid(e.a), b: nid(e.b)}; }
  if (c.aink.length) { cur.aink ||= []; for (const s of c.aink) cur.aink.push({...JSON.parse(JSON.stringify(s)), a: nid(s.a)}); }
  msel.clear(); sel = null; render();
  if (attached.length && !cur.auto) placeTrees(attached);
  if (out.length > 1) setMulti(out); else { sel = out[0] || null; render(); }
  save(); toast(`${out.length}개를 붙여넣었어요`);
}
// 자유 배치 지도: 새 가지를 부모 옆 빈자리로 옮기고 하위도 함께
function placeTrees(ids) {
  for (const id of ids) {
    const n = cur.nodes[id]; if (!n || !n.p) continue;
    const ox = n.x, oy = n.y; placeFree(n);
    const ddx = n.x - ox, ddy = n.y - oy;
    for (const k of subtree(id)) if (k !== id) { cur.nodes[k].x = r1(cur.nodes[k].x + ddx); cur.nodes[k].y = r1(cur.nodes[k].y + ddy); }
  }
  position(); drawLinks();
}
function doCut(ids) {
  if (!doCopy(ids)) return;
  if (msel.size) deleteMulti(); else if (cur.nodes[sel]) delNode(sel); else if (cur.items[sel]) delItem(sel);
}

/* ---------- 4. 글 붙여넣기 → 주제 ---------- */
function parseOutline(txt) {
  const lines = txt.replace(/\r/g, '').split('\n').filter(l => l.trim()).slice(0, 400);
  if (lines.length < 2) return null;
  const rows = []; let list = false;
  for (const raw of lines) {
    const line = raw.replace(/\t/g, '    ');
    const h = line.match(/^\s*(#{1,6})\s+(.+)$/);
    if (h) { rows.push({hd: h[1].length, t: h[2]}); list = true; continue; }
    const ind = line.match(/^\s*/)[0].length;
    const m = line.match(/^\s*(?:[-*+•▪◦‣·]|\d{1,3}[.)])\s+(.+)$/);
    if (m) list = true;
    rows.push({ind, t: m ? m[1] : line.trim()});
  }
  if (!list && !rows.some(r => r.ind > 0)) return null; // 그냥 문단
  const hl = [...new Set(rows.filter(r => r.hd).map(r => r.hd))].sort((a, b) => a - b);
  const inds = [...new Set(rows.filter(r => !r.hd).map(r => r.ind))].sort((a, b) => a - b);
  let lastH = -1;
  for (const r of rows) {
    if (r.hd) { r.d = hl.indexOf(r.hd); lastH = r.d; } else r.d = lastH + 1 + inds.indexOf(r.ind);
    r.t = r.t.replace(/^\[[ xX]\]\s+/, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*|__|`/g, '').trim().slice(0, 500);
  }
  const roots = [], stack = [];
  for (const r of rows) {
    const node = {t: r.t, k: []};
    while (stack.length && stack[stack.length - 1].d >= r.d) stack.pop();
    (stack.length ? stack[stack.length - 1].n.k : roots).push(node);
    stack.push({d: r.d, n: node});
  }
  return roots;
}
function insertTree(roots, target) {
  finishEdit(true); mark();
  const tn = target && cur.nodes[target];
  if (tn && roots.length === 1 && !tn.t && !tn.ink && !(index().get(target) || []).length) { tn.t = roots[0].t; roots = roots[0].k; } // 빈 주제에 붙이면 그 주제가 맨 위 항목
  if (!roots.length) { render(); save(); sel = target; render(); return; }
  const made = [], tops = [], [cx, cy] = viewCenter();
  const make = (t, pid, o, x, y) => {
    const id = uid(), n = {id, p: pid, x: r1(x), y: r1(y), t: t.t, o};
    if (pid && pid === cur.root) n.s = pickSide();
    cur.nodes[id] = n; made.push(id);
    t.k.forEach((k, i) => make(k, id, i, x, y));
    return id;
  };
  if (target) { if (cur.nodes[target].f) cur.nodes[target].f = false; const p = cur.nodes[target]; for (const r of roots) tops.push(make(r, target, nextOrder(target), p.x, p.y)); }
  else roots.forEach((r, i) => tops.push(make(r, null, 0, cx, cy + i * 160 - (roots.length - 1) * 80)));
  if (!cur.root || !cur.nodes[cur.root]) cur.root = tops[0];
  msel.clear(); sel = null; render();
  if (!cur.auto) { // 자유 배치: 부모 옆으로 차례로
    for (const id of made) if (cur.nodes[id].p) placeFree(cur.nodes[id]);
    position(); drawLinks();
  }
  if (tops.length > 1) setMulti(tops); else { sel = tops[0]; render(); ensureVisible(sel); }
  save(); toast(`${made.length}개 주제를 붙여넣었어요`);
}
/* v3.38 휴대폰 목록 붙여넣기 미리보기: 세로는 아래 43% 시트·지도를 위로, 가로는 지도 왼쪽 절반·패널 오른쪽.
   옵션 '미리보기 목록 접힘'(기본 켜짐): 첫 4줄만 보이고 [나머지 N개 모두 보기]로 펼침 */
const lpPhone = () => document.body.classList.contains('do-rail-bottom') || Math.min(innerWidth, innerHeight) < 600;
function pastePreview(tree, target) {
  document.getElementById('lpSheet')?.remove();
  const rows = []; const walk = (a, d) => a.forEach(n => { rows.push({t: n.t, d}); walk(n.k, d + 1); }); walk(tree, 0);
  const land = innerWidth > innerHeight, fold = ls.get('lpFold') !== false, N = rows.length;
  const host = target || cur.root || null, hn = host && cur.nodes[host];
  const escL = x => String(x).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const old = {...view}, r = stage.getBoundingClientRect();
  // 지도 옮기기: 가운데 주제(또는 고른 주제)가 시트 위(가로는 왼쪽 절반) 가운데 오도록
  if (hn) { const fx = land ? r.width / 4 : r.width / 2 - 60 * view.k, fy = land ? r.height / 2 : r.height * 0.57 / 2 + 20; view.x = fx - hn.x * view.k; view.y = fy - hn.y * view.k; applyView(); }
  // 새 가지 점선 미리보기
  const NS = 'http://www.w3.org/2000/svg', g = document.createElementNS(NS, 'svg'); g.id = 'lpGhost'; g.setAttribute('class', 'layer'); g.setAttribute('width', '1'); g.setAttribute('height', '1');
  if (hn) {
    const s = sz.get(host) || {w: 80, h: 30}, x0 = hn.x + s.w / 2, y0 = hn.y, kids = tree.length, gap = 44;
    let out = '';
    tree.slice(0, 6).forEach((n, i) => {
      const y = y0 + (i - (Math.min(kids, 6) - 1) / 2) * gap, x = x0 + 70;
      out += `<path d="M${x0} ${y0}C${x0 + 35} ${y0} ${x - 35} ${y} ${x} ${y}" fill="none" stroke="var(--blue)" stroke-width="2" stroke-dasharray="6 5"/>`
        + `<rect x="${x}" y="${y - 14}" rx="8" width="${Math.min(150, 20 + n.t.length * 13)}" height="28" fill="var(--blue-soft,#eeeefb)" stroke="var(--blue)" stroke-dasharray="4 3"/>`
        + `<text x="${x + 10}" y="${y + 5}" font-size="13" fill="var(--blue)">${escL(n.t.slice(0, 9))}${n.t.length > 9 ? '…' : ''}</text>`;
    });
    if (kids > 6) out += `<text x="${x0 + 70}" y="${y0 + 3.6 * gap}" font-size="12" fill="var(--blue)">외 ${kids - 6}개</text>`;
    g.innerHTML = out;
  }
  $('links').after(g);
  const sh = document.createElement('div'); sh.id = 'lpSheet'; sh.className = (land ? 'land' : 'port') + (fold && N > 4 ? ' lpFolded' : '');
  sh.innerHTML = `<div class="lpGrab"></div><div class="lpHead"><b>목록 붙여넣기</b><small>${escL(hn ? (hn.t || '가운데 주제') : '새 지도')} 아래에 주제 ${N}개를 만들어요</small></div>
    <ol class="lpList">${rows.map((x, i) => `<li style="padding-left:${10 + x.d * 18}px"${i >= 4 ? ' class="lpMore"' : ''}>${escL(x.t)}</li>`).join('')}</ol>
    ${N > 4 ? `<button class="lpAll" data-l="all">나머지 ${N - 4}개 모두 보기</button>` : ''}
    <label class="lpOpt"><input type="checkbox" data-l="opt"${fold ? ' checked' : ''}> 미리보기 목록 접힘</label>
    <div class="lpBtns"><button data-l="no">취소</button><button class="pri" data-l="ok">주제 ${N}개 넣기</button></div>`;
  document.body.appendChild(sh);
  const end = ok => { sh.remove(); g.remove(); if (ok) insertTree(tree, target); else { view = old; applyView(); } };
  sh.addEventListener('click', e => {
    const l = e.target.closest('[data-l]')?.dataset.l;
    if (l === 'all') { sh.classList.remove('lpFolded'); sh.classList.add('open'); }
    else if (l === 'opt') { ls.set('lpFold', e.target.checked); }
    else if (l === 'ok') end(true); else if (l === 'no') end(false);
  });
}
window.pastePreview = pastePreview; window.parseOutline = parseOutline; // v3.41.3 화면 점검용
function pasteText(txt) {
  const t = txt.trim(); if (!t) return;
  const target = !msel.size && cur.nodes[sel] ? sel : null;
  if (/^https?:\/\/\S+$/.test(t) && !target) { addItem('link', {u: t, t: hostOf(t)}); finishEdit(true); return; }
  const tree = parseOutline(t);
  if (tree) return lpPhone() ? pastePreview(tree, target) : insertTree(tree, target);
  if (target) { // 고른 주제가 있으면 줄마다 하위 주제
    const lines = t.split(/\n+/).map(s => s.trim()).filter(Boolean);
    if (lines.length <= 50) return insertTree(lines.map(s => ({t: s.slice(0, 500), k: []})), target);
  }
  addItem('text', {t: t.slice(0, 5000)}); finishEdit(true);
}
async function pasteImage(file) {
  imgTarget = null; await $('imgFile').onchange({target: {files: [file], value: ''}});
}
let copyEvt = 0, pasteEvt = 0, copyTm = 0, pasteTm = 0;
// 다른 곳(패널 글 등)을 드래그해 고른 글이 있으면 브라우저 기본 복사를 그대로 둠
const selOk = () => { const s = getSelection(); return s.isCollapsed || !s.anchorNode || stage.contains(s.anchorNode); };
const canClip = e => cur && !ED.hidden && mode === 'edit' && !editing && !presenting && !typing(e.target) && !busyUI() && selOk();
document.addEventListener('copy', e => {
  copyEvt = Date.now(); if (!canClip(e)) return; const ids = onSel(); if (!ids.length) return;
  doCopy(ids); e.clipboardData.setData('text/plain', clip.text); e.preventDefault(); toast(`${ids.length}개 복사했어요`);
});
document.addEventListener('cut', e => {
  copyEvt = Date.now(); if (!canClip(e)) return; const ids = onSel(); if (!ids.length) return;
  e.clipboardData.setData('text/plain', doCopy(ids).text); e.preventDefault(); doCut(ids);
});
function handlePaste(txt, files) {
  const img = [...(files || [])].find(f => f.type.startsWith('image/'));
  if (clip && txt && txt === clip.text) return pasteClip();
  if (img && (!txt || !txt.trim() || /^https?:\/\//.test(txt.trim()))) return pasteImage(img);
  if (txt && txt.trim()) return pasteText(txt);
  if (img) return pasteImage(img);
  if (clip) pasteClip();
}
document.addEventListener('paste', e => {
  pasteEvt = Date.now(); if (!canClip(e)) return;
  e.preventDefault(); handlePaste(e.clipboardData.getData('text/plain'), e.clipboardData.files);
});
// 사파리처럼 선택한 글이 없으면 copy/paste 이벤트가 안 오는 브라우저를 위한 대비
window.clipCopyExt = c => clipCopy(c); // v3.25 M14: 휴대폰 ⋯ 메뉴 [복사]
async function clipCopy(cut) {
  const ids = onSel(); if (!ids.length) return;
  const c = doCopy(ids); try { await navigator.clipboard.writeText(c.text); } catch {}
  if (cut) doCut(ids); else toast(`${ids.length}개 복사했어요`);
}
async function clipPaste() {
  try {
    if (navigator.clipboard?.read) {
      for (const item of await navigator.clipboard.read()) {
        const it = item.types.find(t => t.startsWith('image/'));
        const txt = item.types.includes('text/plain') ? await (await item.getType('text/plain')).text() : '';
        const files = it ? [new File([await item.getType(it)], 'paste.' + it.split('/')[1], {type: it})] : [];
        return handlePaste(txt, files);
      }
    }
    return handlePaste(await navigator.clipboard.readText(), []);
  } catch { if (clip) pasteClip(); else toast('클립보드를 읽지 못했어요'); }
}
window.clipCopy = clipCopy; window.clipPaste = clipPaste;
window.quickItem = quickItem; window.quickNode = quickNode; window.refreshSelUI = refreshNow; window.toEd = toEd;

/* ---------- 5. 저장 보호 ---------- */
(async () => { try { if (navigator.storage?.persist && !(await navigator.storage.persisted())) ls.set('persist', await navigator.storage.persist()); } catch {} })();
const failDlg = document.createElement('dialog'); failDlg.id = 'saveFailDlg';
failDlg.innerHTML = '<h3>저장하지 못했어요</h3><p id="sfWhy"></p><p class="hint">지금 내용을 잃지 않도록 백업 파일로 저장해 두세요.</p><div class="dlgBtns"><button data-x="close">닫기</button><button data-x="retry">다시 저장</button><button data-x="backup" class="pri">백업 파일 저장</button></div>';
document.body.appendChild(failDlg);
let failAt = 0;
window.onSaveFail = err => {
  if (Date.now() - failAt < 30000 || failDlg.open) return; failAt = Date.now();
  $('sfWhy').textContent = err?.name === 'QuotaExceededError' ? '기기의 저장 공간이 부족합니다. 사진이 많은 지도는 용량이 큽니다.' : '브라우저 저장소에 쓰지 못했습니다. (' + (err?.message || err) + ')';
  failDlg.showModal();
};
failDlg.addEventListener('click', e => {
  const x = e.target.closest('[data-x]')?.dataset.x; if (!x) return;
  failDlg.close();
  if (x === 'retry') { failAt = 0; save(); }
  if (x === 'backup') $('mJson').click();
});
$('mJson').addEventListener('click', () => ls.set('lastBackup', Date.now()));
async function backupAll() {
  finishEdit(true); flush();
  const maps = await dbAll(); if (!maps.length) return toast('백업할 지도가 없어요');
  const d = new Date(), stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  await shareFile(new Blob([JSON.stringify({mindmaps: maps})], {type: 'application/json'}), `마인드맵_전체백업_${stamp}.json`);
  ls.set('lastBackup', Date.now()); $('bkNudge')?.remove();
}
window.backupAll = backupAll;
async function backupNudge() {
  $('bkNudge')?.remove();
  const last = ls.get('lastBackup'), day = new Date().toDateString();
  if (ls.get('nudgeDay') === day || (last && Date.now() - last < 7 * 864e5)) return;
  const maps = await dbAll().catch(() => []);
  if (!maps.length || !maps.some(m => m.updated > (last || 0))) return;
  const days = last ? Math.floor((Date.now() - last) / 864e5) : null;
  const el = document.createElement('div'); el.id = 'bkNudge';
  el.innerHTML = `<span>${days == null ? '아직 백업한 적이 없어요.' : `마지막 백업은 ${fmtDay(last)}이에요.`} 지도는 이 기기 브라우저에만 저장됩니다.</span><button class="pri" data-b="all">전체 백업 저장</button><button data-b="later">나중에</button>`;
  el.addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (!b) return; if (b.dataset.b === 'all') backupAll(); else { ls.set('nudgeDay', day); el.remove(); } });
  $('home').querySelector('.hsub')?.after(el);
}
{ const _sh = showHome; showHome = async function () { await _sh(); if (!cur) backupNudge(); }; }
{ const b = document.createElement('button'); b.id = 'mBackupAll'; b.textContent = '모든 지도 백업 저장'; b.onclick = () => { $('moreMenu').hidden = true; backupAll(); }; $('mJson').after(b); }

/* ---------- 6. 내보내기 창 ---------- */
class SvgCtx { // 캔버스 그리기 함수를 SVG 요소로 기록
  constructor() {
    this.out = []; this.m = [1, 0, 0, 1, 0, 0]; this.stack = []; this.path = ''; this.dash = [];
    Object.assign(this, {fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', globalAlpha: 1, font: '10px sans-serif', textAlign: 'start', textBaseline: 'alphabetic', shadowColor: '', shadowBlur: 0, shadowOffsetX: 0, shadowOffsetY: 0});
    this.mc = document.createElement('canvas').getContext('2d');
  }
  static K = ['fillStyle', 'strokeStyle', 'lineWidth', 'lineCap', 'lineJoin', 'globalAlpha', 'font', 'textAlign', 'textBaseline', 'dash'];
  save() { const s = {m: [...this.m]}; for (const k of SvgCtx.K) s[k] = this[k]; this.stack.push(s); }
  restore() { const s = this.stack.pop(); if (s) Object.assign(this, s); }
  setTransform(a, b, c, d, e, f) { this.m = [a, b, c, d, e, f]; }
  transform(a, b, c, d, e, f) { const [A, B, C, D, E, F] = this.m; this.m = [A * a + C * b, B * a + D * b, A * c + C * d, B * c + D * d, A * e + C * f + E, B * e + D * f + F]; }
  translate(x, y) { this.transform(1, 0, 0, 1, x, y); }
  scale(x, y) { this.transform(x, 0, 0, y, 0, 0); }
  setLineDash(a) { this.dash = a || []; } getLineDash() { return this.dash; }
  measureText(t) { this.mc.font = this.font; return this.mc.measureText(t); }
  beginPath() { this.path = ''; } closePath() { this.path += 'Z'; }
  moveTo(x, y) { this.path += `M${r1(x)} ${r1(y)}`; } lineTo(x, y) { this.path += `L${r1(x)} ${r1(y)}`; }
  rect(x, y, w, h) { this.path += `M${r1(x)} ${r1(y)}h${r1(w)}v${r1(h)}h${r1(-w)}Z`; }
  roundRect(x, y, w, h, r = 0) {
    let a = Array.isArray(r) ? r : [r]; a = a.length === 1 ? [a[0], a[0], a[0], a[0]] : a.length === 2 ? [a[0], a[1], a[0], a[1]] : a.length === 3 ? [a[0], a[1], a[2], a[1]] : a;
    const L = Math.min(Math.abs(w), Math.abs(h)) / 2, [tl, tr, br, bl] = a.map(v => r1(Math.min(L, +v || 0))), f = r1;
    this.path += `M${f(x + tl)} ${f(y)}H${f(x + w - tr)}A${tr} ${tr} 0 0 1 ${f(x + w)} ${f(y + tr)}V${f(y + h - br)}A${br} ${br} 0 0 1 ${f(x + w - br)} ${f(y + h)}H${f(x + bl)}A${bl} ${bl} 0 0 1 ${f(x)} ${f(y + h - bl)}V${f(y + tl)}A${tl} ${tl} 0 0 1 ${f(x + tl)} ${f(y)}Z`;
  }
  ellipse(cx, cy, rx, ry, rot = 0, a0 = 0, a1 = Math.PI * 2, ccw = false) {
    const f = r1;
    if (Math.abs(a1 - a0) < Math.PI * 2 - 1e-6) { const p = a => [cx + rx * Math.cos(a), cy + ry * Math.sin(a)], [x0, y0] = p(a0), [x1, y1] = p(a1), sw = (a1 - a0) % (Math.PI * 2); this.path += `${this.path ? 'L' : 'M'}${f(x0)} ${f(y0)}A${f(rx)} ${f(ry)} 0 ${Math.abs(sw) > Math.PI !== ccw ? 1 : 0} ${ccw ? 0 : 1} ${f(x1)} ${f(y1)}`; return; } this.path += `M${f(cx - rx)} ${f(cy)}A${f(rx)} ${f(ry)} 0 1 0 ${f(cx + rx)} ${f(cy)}A${f(rx)} ${f(ry)} 0 1 0 ${f(cx - rx)} ${f(cy)}Z`; }
  arc(cx, cy, r, a0, a1, ccw) { this.ellipse(cx, cy, r, r, 0, a0, a1, ccw); }
  attrs() {
    const m = this.m, id = m[0] === 1 && !m[1] && !m[2] && m[3] === 1 && !m[4] && !m[5];
    return (id ? '' : ` transform="matrix(${m.map(v => +v.toFixed(4)).join(' ')})"`) + (this.globalAlpha < 1 ? ` opacity="${+this.globalAlpha.toFixed(3)}"` : '');
  }
  fill(p) { const d = p ? p.d : this.path; if (d) this.out.push(`<path d="${d}" fill="${esc(this.fillStyle)}"${this.attrs()}/>`); }
  stroke(p) {
    const d = p ? p.d : this.path; if (!d) return;
    this.out.push(`<path d="${d}" fill="none" stroke="${esc(this.strokeStyle)}" stroke-width="${this.lineWidth}" stroke-linecap="${this.lineCap}" stroke-linejoin="${this.lineJoin}"${this.dash.length ? ` stroke-dasharray="${this.dash.join(' ')}"` : ''}${this.attrs()}/>`);
  }
  fillRect(x, y, w, h) { this.out.push(`<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" fill="${esc(this.fillStyle)}"${this.attrs()}/>`); }
  strokeRect(x, y, w, h) { this.out.push(`<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" fill="none" stroke="${esc(this.strokeStyle)}" stroke-width="${this.lineWidth}"${this.attrs()}/>`); }
  fillText(t, x, y) {
    const an = {center: 'middle', right: 'end', end: 'end'}[this.textAlign] || 'start';
    const bl = {middle: 'central', top: 'hanging', hanging: 'hanging', bottom: 'text-after-edge'}[this.textBaseline] || 'auto';
    this.out.push(`<text x="${r1(x)}" y="${r1(y)}" fill="${esc(this.fillStyle)}" text-anchor="${an}" dominant-baseline="${bl}" style="font:${esc(this.font)};white-space:pre"${this.attrs()}>${esc(t)}</text>`);
  }
  drawImage(img, x, y, w, h) { const src = img.currentSrc || img.src; if (src) this.out.push(`<image href="${esc(src)}" x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" preserveAspectRatio="none"${this.attrs()}/>`); }
}
class PathRec { constructor(d) { this.d = typeof d === 'string' ? d : d?.d || ''; } addPath(p) { if (p?.d) this.d += p.d; } }
function exportSvg(opt = {}) {
  finishEdit(true);
  const b = opt.box || bounds(); if (!b) return null;
  const M = opt.box ? 16 : 40, x0 = r1(b.x0 - M), y0 = r1(b.y0 - M), W = r1(b.x1 - b.x0 + 2 * M), H = r1(b.y1 - b.y0 + 2 * M);
  const ctx = new SvgCtx(), P2 = window.Path2D;
  window.Path2D = PathRec;
  try { drawMapTo(ctx); } finally { window.Path2D = P2; }
  const bg = opt.bg || window.themeBg?.() || '#ffffff';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${y0} ${W} ${H}" width="${W}" height="${H}">`
    + (bg !== 'none' ? `<rect x="${x0}" y="${y0}" width="${W}" height="${H}" fill="${bg}"/>` : '')
    + (opt.box ? `<clipPath id="c"><rect x="${x0}" y="${y0}" width="${W}" height="${H}"/></clipPath><g clip-path="url(#c)">` : '<g>')
    + ctx.out.join('') + '</g></svg>';
  return new Blob([svg], {type: 'image/svg+xml'});
}
// 개요(주제 나무) 글로
function outlineRows() {
  const M = index(), rows = [];
  const go = (n, d) => { rows.push({d, t: nodeLabel(n) || (n.id === cur.root ? titleOf(cur) : '(빈 주제)'), note: n.note || ''}); (M.get(n.id) || []).forEach(k => go(k, d + 1)); };
  tops().forEach(n => go(n, 0));
  return rows;
}
function boardTexts() {
  return Object.values(cur.items).filter(it => it.k !== 'image').sort((a, b) => a.y - b.y || a.x - b.x)
    .map(it => it.k === 'table' ? it.cells.map(r => '| ' + r.map(v => (v || ' ').replace(/\|/g, '\\|').replace(/\n/g, ' ')).join(' | ') + ' |').join('\n') : [it.t, it.u].filter(Boolean).join(' — ').replace(/\n+/g, ' '))
    .filter(s => s.trim());
}
function toMarkdown() {
  const rows = outlineRows(), out = [];
  for (const r of rows) {
    if (r.d === 0) out.push((out.length ? '\n' : '') + '# ' + r.t);
    else out.push('  '.repeat(r.d - 1) + '- ' + r.t);
    if (r.note) out.push(r.note.split('\n').map(l => '  '.repeat(Math.max(0, r.d)) + '> ' + l).join('\n'));
  }
  const bt = boardTexts();
  if (bt.length) out.push('\n## 보드', ...bt.map(s => s.startsWith('|') ? s : '- ' + s));
  return out.join('\n') + '\n';
}
function toOpml() {
  const A = s => esc(s).replace(/\n/g, '&#10;'), rows = outlineRows(), out = [];
  let d = -1;
  for (const r of rows) {
    while (d >= r.d) { out.push('  '.repeat(d + 2) + '</outline>'); d--; }
    out.push('  '.repeat(r.d + 2) + `<outline text="${A(r.t)}"${r.note ? ` _note="${A(r.note)}"` : ''}>`); d = r.d;
  }
  while (d >= 0) { out.push('  '.repeat(d + 2) + '</outline>'); d--; }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<opml version="2.0">\n<head><title>${A(titleOf(cur))}</title></head>\n<body>\n${out.join('\n')}\n</body>\n</opml>\n`;
}
function toText() { return titleOf(cur) + '\n' + outlineRows().map(r => '    '.repeat(r.d) + r.t).join('\n') + '\n'; }
async function toPdf(o) { // PNG 그림을 JPEG로 바꿔 한 쪽짜리 PDF에 넣음
  const png = await exportPng({...o, bg: o.bg === 'none' ? '#ffffff' : o.bg}); if (!png) return null;
  const im = await createImageBitmap(png), cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height;
  const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(im, 0, 0);
  const jpg = new Uint8Array(await (await new Promise(r => cv.toBlob(r, 'image/jpeg', .92))).arrayBuffer());
  const W = 842, H = Math.round(842 * cv.height / cv.width) || 595, enc = new TextEncoder(), parts = [], offs = []; let len = 0;
  const put = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
  const obj = (n, body, stream) => { offs[n] = len; put(`${n} 0 obj\n${body}\n`); if (stream) { put('stream\n'); put(stream); put('\nendstream\n'); } put('endobj\n'); };
  const cs = enc.encode(`q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`);
  put('%PDF-1.4\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  obj(4, `<< /Type /XObject /Subtype /Image /Width ${cv.width} /Height ${cv.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>`, jpg);
  obj(5, `<< /Length ${cs.length} >>`, cs);
  const x = len; put(`xref\n0 6\n0000000000 65535 f \n${[1, 2, 3, 4, 5].map(n => String(offs[n]).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`);
  return new Blob(parts, {type: 'application/pdf'});
}
const expDlg = document.createElement('dialog'); expDlg.id = 'expDlg';
const seg = (o, list) => `<div class="eseg" data-o="${o}">${list.map(([v, l]) => `<button data-v="${v}">${l}</button>`).join('')}</div>`;
expDlg.innerHTML = '<h3>내보내기</h3>'
  + '<label>형식</label>' + seg('fmt', [['png', 'PNG 그림'], ['svg', 'SVG 그림'], ['pdf', 'PDF'], ['md', 'Markdown 개요'], ['txt', '텍스트 개요'], ['opml', 'OPML 개요'], ['json', 'JSON (이 지도)']])
  + '<label class="eimg">범위</label>' + seg('range', [['all', '지도 전체'], ['sel', '선택한 것만']])
  + '<label class="epng">배율</label>' + seg('sc', [['1', '1배'], ['2', '2배'], ['3', '3배']])
  + '<label class="eimg">배경</label>' + seg('bg', [['theme', '테마 배경'], ['#ffffff', '흰색'], ['none', '투명']])
  + '<p class="hint" id="expHint"></p><p class="hint" id="expLoss"></p><pre id="expPrev" hidden></pre><img id="expPrevImg" alt="미리 보기" hidden><div class="dlgBtns"><button data-x="close">닫기</button><button data-x="copy">클립보드에 복사</button><button data-x="save" class="pri">저장</button></div>';
document.body.appendChild(expDlg);
const EXP = {fmt: 'png', range: 'all', sc: '2', bg: 'theme', ...(ls.get('exp') || {})};
function selExportBox() {
  const ids = onSel(); if (!ids.length) return null;
  const all = new Set(); for (const id of ids) { if (cur.nodes[id]) subtree(id).forEach(k => all.add(k)); else all.add(id); }
  return unionBox([...all].map(elemBox));
}
function expUI() {
  const hasSel = !!selExportBox(); if (!hasSel && EXP.range === 'sel') EXP.range = 'all';
  for (const g of expDlg.querySelectorAll('.eseg')) for (const b of g.children) {
    b.classList.toggle('on', EXP[g.dataset.o] === b.dataset.v);
    b.setAttribute('aria-pressed', EXP[g.dataset.o] === b.dataset.v);
    if (g.dataset.o === 'range' && b.dataset.v === 'sel') b.disabled = !hasSel;
  }
  const img = EXP.fmt === 'png' || EXP.fmt === 'svg' || EXP.fmt === 'pdf';
  expDlg.querySelectorAll('.eimg,[data-o="range"],[data-o="bg"]').forEach(e => e.hidden = !img);
  expDlg.querySelectorAll('.epng,[data-o="sc"]').forEach(e => e.hidden = EXP.fmt !== 'png');
  expDlg.querySelector('[data-x="copy"]').hidden = !['png', 'md', 'txt'].includes(EXP.fmt) || (EXP.fmt === 'png' && !window.ClipboardItem);
  $('expHint').textContent = {png: '사진·문서에 붙이기 좋은 그림 파일', svg: '확대해도 깨지지 않는 그림 (일러스트·피그마 등)', md: '노션·옵시디언 등에 붙이는 글머리표 개요 (주제 나무 + 보드 글)', opml: '다른 마인드맵·아웃라이너 앱으로 옮길 때', pdf: '인쇄하거나 그대로 보내기 좋은 한 쪽짜리 문서', txt: '어디에나 붙는 들여쓰기 글 개요', json: '이 앱에서 그대로 다시 불러올 수 있는 파일'}[EXP.fmt] || "";
  $('expLoss').textContent = {png: '빠지는 것: 글을 고칠 수 없는 그림이 돼요', svg: '빠지는 것: 사진·일부 글꼴은 앱마다 다르게 보일 수 있어요', pdf: '빠지는 것: 글을 고칠 수 없는 그림이 돼요', md: '빠지는 것: 손글씨·사진·색·위치·연결선', txt: '빠지는 것: 메모·보드 글·손글씨·사진·색', opml: '빠지는 것: 보드 요소·손글씨·사진·색', json: '빠지는 것 없음'}[EXP.fmt] || "";
  window.expUIHook?.(); // v3.25: 보기 전용 HTML 등 다른 파일에서 덧붙이는 형식
  expPrev();
}
let prevSeq = 0, prevUrl = '';
async function expPrev() {
  const pre = $('expPrev'), im = $('expPrevImg'), my = ++prevSeq;
  if (['md', 'txt', 'opml', 'json'].includes(EXP.fmt)) {
    const t = EXP.fmt === 'md' ? toMarkdown() : EXP.fmt === 'txt' ? toText() : EXP.fmt === 'opml' ? toOpml() : JSON.stringify(cur, null, 1);
    const ln = t.split('\n'); pre.textContent = ln.slice(0, 12).join('\n') + (ln.length > 12 ? `\n… (${ln.length - 12}줄 더)` : '');
    pre.hidden = false; im.hidden = true; return;
  }
  pre.hidden = true;
  try {
    const b = await exportPng({...imgOpt(), sc: 1}); if (my !== prevSeq || !b) return;
    if (prevUrl) URL.revokeObjectURL(prevUrl); prevUrl = URL.createObjectURL(b); im.src = prevUrl; im.hidden = false;
  } catch { im.hidden = true; }
}
function openExport(fmt, selOnly) {
  if (!cur) return; $('moreMenu').hidden = true; finishEdit(true);
  if (fmt) EXP.fmt = fmt; if (selOnly && selExportBox()) EXP.range = 'sel';
  expUI(); expDlg.showModal();
}
window.openExport = openExport;
Object.assign(window, {exportSvg, outlineRows, selExportBox, toMarkdown, toOpml, _EXP: EXP}); // v3.25 인쇄·보기 전용 HTML에서 씀
const imgOpt = () => ({box: EXP.range === 'sel' ? selExportBox() : null, bg: EXP.bg === 'theme' ? null : EXP.bg, sc: +EXP.sc});
expDlg.addEventListener('click', async e => {
  if (e.target === expDlg) { const r = expDlg.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) expDlg.close(); return; }
  const s = e.target.closest('.eseg button');
  if (s) { EXP[s.parentElement.dataset.o] = s.dataset.v; ls.set('exp', EXP); expUI(); return; }
  const x = e.target.closest('[data-x]')?.dataset.x; if (!x) return;
  if (x === 'close') return expDlg.close();
  const base = fileBase() + (EXP.range === 'sel' && (EXP.fmt === 'png' || EXP.fmt === 'svg') ? '_선택' : '');
  try {
    if (x === 'copy') {
      if (EXP.fmt === 'png') await navigator.clipboard.write([new ClipboardItem({'image/png': exportPng(imgOpt())})]);
      else await navigator.clipboard.writeText(EXP.fmt === 'txt' ? toText() : toMarkdown());
      expDlg.close(); toast('클립보드에 복사했어요'); return;
    }
    expDlg.close();
    if (EXP.fmt === 'png') { const b = await exportPng(imgOpt()); if (b) await shareFile(b, base + '.png'); }
    if (EXP.fmt === 'svg') { const b = exportSvg(imgOpt()); if (b) await shareFile(b, base + '.svg'); }
    if (EXP.fmt === 'md') await shareFile(new Blob([toMarkdown()], {type: 'text/markdown'}), base + '.md');
    if (EXP.fmt === 'opml') await shareFile(new Blob([toOpml()], {type: 'text/x-opml'}), base + '.opml');
    if (EXP.fmt === 'txt') await shareFile(new Blob([toText()], {type: 'text/plain'}), base + '.txt');
    if (EXP.fmt === 'json') await shareFile(new Blob([JSON.stringify(cur)], {type: 'application/json'}), base + '.json');
    if (EXP.fmt === 'pdf') { const b = await toPdf(imgOpt()); if (b) await shareFile(b, base + '.pdf'); }
  } catch (err) { toast('내보내지 못했어요: ' + (err?.message || err)); }
});
$('mPng').textContent = '내보내기 (그림·PDF·개요·JSON)';
$('mPng').onclick = () => openExport();

/* ---------- P1: 도구 고정 (같은 도구로 여러 번 놓기) ---------- */
const PLACE = ['sticky', 'text', 'card', 'table', 'mind'];
let toolLock = false, armed = null;
$('rail').querySelector('[data-tool="tpl"]').insertAdjacentHTML('beforebegin', '<button data-xtool="lock" title="도구 고정: 켜면 고른 도구로 빈 곳을 누를 때마다 놓습니다" aria-pressed="false"><svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>고정</button>');
function lockUI() {
  const lb = $('rail').querySelector('[data-xtool="lock"]'); lb.classList.toggle('on', toolLock); lb.setAttribute('aria-pressed', toolLock);
  $('rail').querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('armed', b.dataset.tool === armed));
  stage.classList.toggle('placing', !!armed);
}
function disarm() { if (armed) { armed = null; lockUI(); } }
$('rail').addEventListener('click', e => {
  const lb = e.target.closest('[data-xtool="lock"]');
  if (lb) { toolLock = !toolLock; if (!toolLock) armed = null; lockUI(); toast(toolLock ? '도구 고정: 도구를 고른 뒤 빈 곳을 누르면 계속 놓아요 · Esc로 끝' : '도구 고정을 껐어요'); return; }
  const b = e.target.closest('[data-tool]'); if (!b) return;
  if (toolLock && PLACE.includes(b.dataset.tool)) { e.stopImmediatePropagation(); armed = armed === b.dataset.tool ? null : b.dataset.tool; if (mode !== 'edit') setMode('edit'); lockUI(); if (armed) toast('빈 곳을 누르면 놓아요'); return; }
  if (b.dataset.tool !== 'pen') disarm();
}, true);
{
  const _te = tapEmpty;
  tapEmpty = function (e) {
    if (armed && mode === 'edit' && !connectFrom) {
      const [wx, wy] = toWorld(e.clientX, e.clientY);
      if (armed === 'mind') addFloating(wx, wy);
      else { const [w, h] = DSIZE[armed]; addItem(armed, {x: r1(wx - w / 2), y: r1(wy - (AUTO_H.has(armed) ? 20 : h / 2))}); }
      return;
    }
    _te(e);
  };
}
window.addEventListener('hashchange', disarm);

/* ---------- P1: 찾아 바꾸기 ---------- */
{
  const fb = $('findBox');
  $('findX').insertAdjacentHTML('beforebegin', '<button id="replTog" title="바꾸기 열기">바꾸기</button>');
  fb.insertAdjacentHTML('beforeend', '<div id="replRow" hidden><input id="replIn" type="text" placeholder="바꿀 글자" autocomplete="off"><button id="replOne">바꾸기</button><button id="replAll">모두 바꾸기</button></div>');
  const rx = () => { const q = $('findIn').value.trim(); return q ? new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'), 'gi') : null; };
  const replIn = (id, re, to) => {
    const n = cur.nodes[id], it = cur.items[id]; let c = 0;
    const f = s => s == null ? s : s.replace(re, () => { c++; return to; });
    if (n) n.t = f(n.t);
    if (it) { it.t = f(it.t); if (it.cells) it.cells = it.cells.map(r => r.map(f)); }
    return c;
  };
  const run = all => {
    const re = rx(); if (!re || !findRes.length) return toast('먼저 찾을 글자를 넣으세요');
    const to = $('replIn').value, ids = all ? [...findRes] : [findRes[Math.max(0, findI)]];
    mark(); let c = 0; for (const id of ids) c += replIn(id, re, to);
    if (!c) { undoS.pop(); updateUndo(); return toast('바꿀 글자가 주제·요소 글에 없어요 (메모만 맞을 수 있어요)'); }
    for (const el of ielS.values()) el._sig = null;
    render(); save(); toast(`${c}곳을 바꿨어요`); runFind();
  };
  $('replTog').onclick = () => { const r = $('replRow'); r.hidden = !r.hidden; fb.classList.toggle('repl', !r.hidden); if (!r.hidden) $('replIn').focus(); };
  $('replOne').onclick = () => run(false); $('replAll').onclick = () => run(true);
  $('replIn').addEventListener('keydown', e => { if (e.isComposing || e.keyCode === 229) return; if (e.key === 'Enter') { e.preventDefault(); run(e.ctrlKey || e.metaKey); } else if (e.key === 'Escape') { e.preventDefault(); closeFind(); } e.stopPropagation(); });
}
COMMANDS.splice(1, 0, ['찾아 바꾸기', 'Mod+H', '바꾸기 replace', () => { openFind(); $('replRow').hidden = false; $('findBox').classList.add('repl'); }]);

/* ---------- 키보드 ---------- */
const zoom100 = () => { const r = stage.getBoundingClientRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1 / view.k); saveViewSoon(); };
function fitSel() { const b = selExportBox(); if (!b) return fit(); flyTo(viewFor(b, {maxK: 2})).then(saveViewSoon); }
document.addEventListener('keydown', e => {
  if (busyUI() || editing || typing(e.target)) return;
  const mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase(), stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
  if (mod && k === 'h') { stop(); COMMANDS.find(c => c[0] === '찾아 바꾸기')[3](); return; }
  if (e.key === 'Escape' && armed) { stop(); disarm(); return; }
  // 확대: Shift+0 100% · Shift+1 전체 · Shift+2 선택 (아무것도 안 골랐으면 숫자만으로도)
  const dg = /^Digit[012]$/.test(e.code) ? +e.code[5] : -1;
  if (dg >= 0 && !mod && !e.altKey && (e.shiftKey || (!sel && !msel.size))) { stop(); [zoom100, fit, fitSel][dg](); return; }
  if (mode !== 'edit') return;
  if (mod && !e.altKey && (k === 'c' || k === 'x') && onSel().length) { // copy 이벤트가 안 오면 직접
    clearTimeout(copyTm); copyEvt = 0; const cut = k === 'x'; copyTm = setTimeout(() => { if (!copyEvt) clipCopy(cut); }, 60); return;
  }
  if (mod && !e.altKey && k === 'v') { clearTimeout(pasteTm); pasteEvt = 0; pasteTm = setTimeout(() => { if (!pasteEvt) clipPaste(); }, 60); return; }
  const it = !msel.size && cur.items[sel];
  if (it) {
    if ((e.key === ']' || e.key === '[') && !mod) { stop(); finishEdit(true); mark(); it.z = e.key === ']' ? (isBack(it) ? Math.max(...Object.values(cur.items).filter(isBack).map(o => o.z || 0)) + 1 : maxZ() + 1) : minZ() - 1; render(); save(); toast(e.key === ']' ? '맨 앞으로' : '맨 뒤로'); return; }
    if (isBack(it)) return;
    if (e.key === 'Tab' && !mod && !e.shiftKey) { stop(); quickItem(sel, 'r'); return; }
    if (e.key === 'Enter' && !mod && !e.shiftKey) { stop(); const inc = Object.values(cur.edges).find(x => x.b === sel); quickItem(sel, 'b', inc ? inc.a : null); return; }
    if (e.altKey && !mod && e.key.startsWith('Arrow')) { stop(); quickItem(sel, {ArrowRight: 'r', ArrowLeft: 'l', ArrowUp: 't', ArrowDown: 'b'}[e.key]); return; }
    if ((e.key === ' ' || e.key === 'F2') && !['image', 'icon'].includes(it.k)) { stop(); startItemEdit(sel); return; }
    if (e.key.length === 1 && !mod && !e.altKey && !['image', 'icon'].includes(it.k)) { // 바로 타이핑 → 내용 바꾸기
      startItemEdit(sel); if (editEl) { const r = document.createRange(); r.selectNodeContents(editEl); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
    }
  }
}, true);
for (const [n, k, h, f, w] of [
  ['복사', 'Mod+C', 'copy', () => clipCopy(false), () => onSel().length],
  ['잘라내기', 'Mod+X', 'cut', () => clipCopy(true), () => onSel().length],
  ['붙여넣기', 'Mod+V', 'paste 목록 개요', () => clipPaste(), () => true],
  ['내보내기 (PNG·SVG·개요)', '', 'export 저장 그림 markdown opml svg', () => openExport()],
  ['선택한 것 PNG로 복사', '', 'export 클립보드 그림', () => openExport('png', true), () => onSel().length],
  ['Markdown 개요로 저장', '', 'export md 노션 옵시디언', () => openExport('md')],
  ['OPML로 저장', '', 'export opml 아웃라인', () => openExport('opml')],
  ['SVG 그림으로 저장', '', 'export svg 벡터', () => openExport('svg')],
  ['모든 지도 백업 저장', '', 'backup 전체 백업', () => backupAll()],
  ['선택한 곳으로 확대', 'Shift+2', 'zoom 선택 맞춤', fitSel],
  ['도구 고정 켜기/끄기', '', '계속 놓기 lock', () => $('rail').querySelector('[data-xtool="lock"]').click()],
]) COMMANDS.push([n, k, h, f, w]);
{ const c = COMMANDS.find(c => c[0] === '100% 크기로'); if (c) c[1] = 'Shift+0'; const f = COMMANDS.find(c => c[0] === '전체 보기'); if (f) f[1] = 'Shift+1'; }

/* ---------- P1: 접근성 — 글자 없는 단추에 이름 ---------- */
function labelButtons(root = document) {
  for (const b of root.querySelectorAll('button[title]:not([aria-label])')) if (!b.textContent.trim()) b.setAttribute('aria-label', b.title);
}
labelButtons();
new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && n.namespaceURI !== 'http://www.w3.org/2000/svg') { if (n.matches('button[title]:not([aria-label])') && !n.textContent.trim()) n.setAttribute('aria-label', n.title); labelButtons(n); } })
  .observe(document.body, {childList: true, subtree: true});
}

/* ================= 메뉴 색 (v3.2) — 강조색 + 메뉴 바탕(밝게·어둡게·지도 테마 따라) =================
   기기마다 저장(ls 'uiAcc', 'uiMode'), 모든 지도에 같게. 색은 CSS 변수(--blue 등)로 한 번에 바뀐다. */
{
const ACC = [['#5856d6', '인디고'], ['#9b6bd6', '라일락'], ['#f2d64b', '레몬'], ['#3366ff', '파랑'], ['#7048e8', '보라'], ['#2b8a3e', '초록'], ['#e8590c', '주황'], ['#e03131', '빨강'], ['#d6336c', '분홍'], ['#0c8599', '청록'], ['#343a40', '검정']];
const MODES = [['system', '시스템 설정 따라'], ['light', '라이트'], ['dark', '다크']]; // v3.25 M17: 테마 3개 (시스템·라이트·다크)
const DARK_BG = '#22242A';
const uiAcc = () => ls.get('uiAcc') || ACC[0][0], uiMode = () => MODES.some(m => m[0] === ls.get('uiMode')) ? ls.get('uiMode') : 'system'; // v3.25 M17: 기본 = 시스템 설정 따라 (이전 '지도 테마 따라'도 시스템으로)
const sysDark = matchMedia('(prefers-color-scheme: dark)');
const isDarkUI = () => uiMode() === 'dark' || (uiMode() === 'system' && !!sysDark.matches);
// v3.81 색이 정해진 앱 테마(디자인 버전)는 메뉴 바탕을 직접 정함: design.js의 window.dvUiDark() → true/false, 자유면 null
const uiDarkNow = () => { const f = window.dvUiDark?.(); return f == null ? isDarkUI() : f; };
// v3.81 메뉴 강조색을 직접 골랐으면(uiAccOv) 앱 테마 색보다 항상 앞섬 (body 인라인 변수가 body.dv-* 규칙을 이김)
// 옮기기: 예전 화면에 실제로 보이던 색이면 '직접 고름'으로 — 색을 정하지 않는 앱 테마에서는 uiAcc가 보였고, 색 테마에서는 테마 색이 보였음(메뉴 모양이 대신 넣은 라일락·레몬은 직접 고른 것이 아님)
if (ls.get('uiAccOv') == null) { const a = ls.get('uiAcc'), dv = ls.get('designVer') || 'now'; ls.set('uiAccOv', !!a && a !== ACC[0][0] && (['now', 'phone', 'tablet', 'pc', 'dark'].includes(dv) || !['#9b6bd6', '#f2d64b'].includes(a))); }
function applyUI() {
  const dark = uiDarkNow(), c = ls.get('uiAccOv') ? uiAcc() : ACC[0][0], R = document.documentElement.style;   // 직접 고르지 않았으면 기본 인디고(색 테마에서는 테마 색이 이김)
  const n = parseInt(c.slice(1), 16), lum = (.299 * (n >> 16) + .587 * ((n >> 8) & 255) + .114 * (n & 255)) / 255;
  const acc = dark && c === '#343a40' ? '#ced4da' : dark ? mixHex(c, '#ffffff', .78) : lum > .62 ? mixHex(c, '#000000', .58) : c; // 어두운 바탕에선 조금 밝게, 밝은 바탕에선 너무 밝은 색(레몬)을 진하게
  R.setProperty('--blue', acc);
  R.setProperty('--blue-soft', dark ? mixHex(acc, DARK_BG, .28) : mixHex(c, '#ffffff', .15)); // v3.24 옅은 면 15% (계산: 면 색차 13)
  R.setProperty('--blue-line', dark ? mixHex(acc, DARK_BG, .55) : mixHex(c, '#ffffff', .35));
  R.setProperty('--blue-ink', dark ? '#16181c' : '#ffffff'); // 강조색 위 글자
  const B = document.body.style, ov = !!ls.get('uiAccOv');
  for (const k of ['--blue', '--blue-soft', '--blue-line', '--blue-ink']) { if (ov) B.setProperty(k, R.getPropertyValue(k)); else B.removeProperty(k); }
  document.body.classList.toggle('ui-dark', dark);
}
window.applyUI = applyUI;
{ const _r = render; render = function () { _r(); if (document.body.classList.contains('ui-dark') !== uiDarkNow()) applyUI(); }; }
window.addEventListener('hashchange', () => setTimeout(applyUI, 0));
applyUI();
sysDark.addEventListener?.('change', () => { if (uiMode() === 'system' && window.dvUiDark?.() == null) applyUI(); }); // 기기 설정이 바뀌면 바로 따라감
// 리본처럼: [강조색 ▾] 단추 + 메뉴 바탕 고르기 칸
let uiPop = false;
/* v3.23 메뉴 모양 (예전 이름 '메뉴 테마'). v3.81부터 모양(body.mt-*)만 바꿈 — 강조색·메뉴 바탕은 건드리지 않음 */
const MT = [['std', '기본', '선택 = 옅은 강조 면', '#5856d6', 'system'], ['cap', '캡슐 바', '선택 = 강조색 채움', '#5856d6', 'system'], ['cir', '떠 있는 원', '막대 없이 동그란 단추', '#9b6bd6', 'light'], ['til', '타일', '네모 타일 단추', '#f2d64b', 'dark']];
const uiMT = () => MT.some(m => m[0] === ls.get('uiTheme')) ? ls.get('uiTheme') : 'std'; // v3.24 기본 = 1단계 기준
const applyMT = () => { for (const m of MT) document.body.classList.toggle('mt-' + m[0], uiMT() === m[0]); };
applyMT();
const setMT = k => { const m = MT.find(x => x[0] === k); if (!m) return; ls.set('uiTheme', k); applyMT(); applyUI(); toast('메뉴 모양: ' + m[1]); };
const mtHTML = () => '<div class="mtPick" role="radiogroup" aria-label="메뉴 모양">' + MT.map(([k, n, c, a]) => `<button data-mtk="${k}" role="radio" aria-checked="${uiMT() === k}" class="${uiMT() === k ? 'on' : ''}"><span class="pv pv-${k}" style="--a:${a}"><i></i><i></i><i></i></span><b>${n}</b><small>${c}</small></button>`).join('') + '</div>';
const uiHTML = () => '<div class="rgrp"><h5>메뉴 <small>(이 기기 · 모든 지도)</small></h5>' + mtHTML() + '<div class="rrow">'
  + `<button data-uipop="1" class="cbtn${uiPop ? ' on' : ''}" title="메뉴 강조색"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 5h16v3H4zM4 11h10v3H4z"/></svg><i style="background:var(--blue)"></i><span class="dd">▾</span></button>`
  + (window.dvUiDark?.() == null
    ? '<select data-sel="uimode" title="메뉴 바탕">' + MODES.map(([k, l]) => `<option value="${k}"${uiMode() === k ? ' selected' : ''}>메뉴 바탕: ${l}</option>`).join('') + '</select>'
    : `<select disabled title="색이 정해진 앱 테마는 메뉴 바탕도 정해요"><option>메뉴 바탕: 앱 테마가 정함 (${window.dvUiDark() ? '다크' : '라이트'})</option></select>`) + '</div>'
  + (uiPop ? '<div class="cpal"><b>메뉴 강조색</b><div class="sw uiacc">' + ACC.map(([c, l]) => `<button data-uiacc="${c}" class="${ls.get('uiAccOv') && uiAcc() === c ? 'on' : ''}" style="background:${c}" title="${l}" aria-label="강조색 ${l}"></button>`).join('') + `</div><button data-uiacc="theme" class="${ls.get('uiAccOv') ? '' : 'on'}">앱 테마 색 따르기</button></div>` : '')
  + '</div>';
{ const _m = inspMapHTML; inspMapHTML = function () { return _m() + uiHTML(); }; }
const setAcc = c => { if (c === 'theme') { ls.set('uiAccOv', false); applyUI(); toast('메뉴 강조색: 앱 테마 색을 따라요'); return; } ls.set('uiAcc', c); ls.set('uiAccOv', true); applyUI(); toast('메뉴 강조색을 바꿨어요 · 앱 테마를 바꿔도 그대로예요'); };
const setUIMode = m => { ls.set('uiMode', m); applyUI(); toast(window.dvUiDark?.() == null ? '메뉴 바탕: ' + MODES.find(x => x[0] === m)[1] : '지금 앱 테마가 메뉴 바탕을 정해요 · 고른 값은 기본·기기 시안에서 쓰여요'); };
$('insp').addEventListener('click', e => { // 서식 패널의 원래 처리(주제 바꾸기·되돌리기 기록)보다 먼저
  const b = e.target.closest('[data-uiacc],[data-uimode],[data-uipop],[data-mtk]'); if (!b) return;
  e.stopImmediatePropagation();
  if (b.dataset.mtk) { uiPop = false; setMT(b.dataset.mtk); window.openInspector?.('map'); return; }
  if (b.dataset.uipop) { uiPop = !uiPop; window.openInspector?.('map'); return; }
  if (b.dataset.uiacc) { uiPop = false; setAcc(b.dataset.uiacc); } else setUIMode(b.dataset.uimode);
  window.openInspector?.('map');
}, true);
$('insp').addEventListener('change', e => { if (e.target.dataset?.sel !== 'uimode') return; e.stopImmediatePropagation(); setUIMode(e.target.value); window.openInspector?.('map'); }, true);
for (const [m, l] of MODES) COMMANDS.push([`메뉴 바탕: ${l}`, '', '메뉴 색 다크 모드 어둡게 밝게 ui', () => setUIMode(m)]);
for (const [k, n, c] of MT) COMMANDS.push([`메뉴 모양: ${n} · ${c}`, '', '메뉴 테마 모양 디자인 ui theme', () => setMT(k)]);
for (const [c, l] of ACC) COMMANDS.push([`메뉴 강조색: ${l}`, '', '메뉴 색 강조 accent', () => setAcc(c)]);
}
