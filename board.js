'use strict';
/* ================= 보드 요소: 메모지·텍스트·도형·카드·표·이미지·아이콘·링크·섹션·프레임 + 연결선 ================= */
const NOTE_C = ['#fff3a3', '#ffd2e1', '#c9f2d0', '#cfe6ff', '#e5d4ff', '#ffdcb5', '#ffffff', '#e9ecef'];
const FILL_C = ['#ffffff', '#fff3a3', '#ffd2e1', '#c9f2d0', '#cfe6ff', '#e5d4ff', '#ffdcb5', '#e9ecef', '#1c62d6', '#2f9e44', '#e8590c', '#e03131', '#9c36b5', '#2b2f36'];
const SECT_C = ['#f8f9fa', '#fff9db', '#fff0f6', '#e6fcf5', '#e7f5ff', '#f3f0ff', '#fff4e6', '#ffffff'];
const TEXT_C = ['#1f2328', '#1c62d6', '#e03131', '#2b8a3e', '#e8590c', '#9c36b5', '#868e96'];
const LINE_C = ['#495057', '#1c62d6', '#e03131', '#2b8a3e', '#e8590c', '#9c36b5', '#adb5bd'];
const SHAPE_K = [['rect', '사각형'], ['round', '둥근 사각'], ['ellipse', '원'], ['diamond', '마름모'], ['triangle', '삼각형'], ['parallel', '평행사변형'],
  ['hexagon', '육각형'], ['cylinder', '원통'], ['arrowR', '화살표'], ['chevron', '단계'], ['star', '별'], ['bubble', '말풍선'], ['doc', '문서']];
const DEVICES = [['phone', '휴대폰', 320, 640], ['tablet', '태블릿', 560, 760], ['browser', '웹 브라우저', 900, 600]];
const EMOJI = [...'⭐✅❌❓❗💡🔥🎯📌📎📅⏰📊📈📉💰👤👥🏢🏠📱💻🔒🔑⚙🔧🚀🎉👍👎❤⚠🛑🟢🟡🔴➡⬅⬆⬇🔁📝📁🧩🔍💬📣🏁⭕✏🗓📦🤝'];
const AUTO_H = new Set(['text', 'card', 'table', 'link']);
const PH = {sticky: '메모', text: '텍스트', card: '제목\n설명', section: '섹션 이름', frame: '화면 이름', link: '링크', shape: ''};
const ITEM_DEF = {
  sticky: () => ({c: NOTE_C[0]}), text: () => ({fs: 20}), shape: () => ({sk: 'round', c: '#ffffff', bc: '#343a40'}),
  card: () => ({c: '#1c62d6'}), table: () => ({cells: [['', '', ''], ['', '', ''], ['', '', '']]}),
  section: () => ({c: SECT_C[0], t: '섹션'}), frame: () => ({dev: 'phone', t: '화면'}), icon: () => ({t: '⭐'}), link: () => ({u: ''}), image: () => ({}),
};
const ielS = new Map();
let connectFrom = null, editEl = null, editCell = null, cascade = 0;
let edgeStyle = {ln: 'elbow', ar: 'end', w: 2, c: LINE_C[0], ...(ls.get('edge') || {})};
const isBack = it => it.k === 'section' || it.k === 'frame';
const isDark = hex => { const v = parseInt((hex || '#fff').slice(1), 16); return ((v >> 16 & 255) * 0.299 + (v >> 8 & 255) * 0.587 + (v & 255) * 0.114) < 140; };
function ensureBoard(m) { m.items ||= {}; m.edges ||= {}; m.imgs ||= {}; }
const maxZ = () => Math.max(0, ...Object.values(cur.items).map(i => i.z || 0));
const minZ = () => Math.min(0, ...Object.values(cur.items).map(i => i.z || 0));

/* ---------- 도형 외곽선 ---------- */
function shapePath(k, w, h) {
  const f = r1;
  switch (k) {
    case 'round': { const r = f(Math.min(16, w / 4, h / 4)); return `M${r} 0H${w - r}Q${w} 0 ${w} ${r}V${h - r}Q${w} ${h} ${w - r} ${h}H${r}Q0 ${h} 0 ${h - r}V${r}Q0 0 ${r} 0Z`; }
    case 'ellipse': return `M0 ${h / 2}A${w / 2} ${h / 2} 0 1 0 ${w} ${h / 2}A${w / 2} ${h / 2} 0 1 0 0 ${h / 2}Z`;
    case 'diamond': return `M${w / 2} 0L${w} ${h / 2}L${w / 2} ${h}L0 ${h / 2}Z`;
    case 'triangle': return `M${w / 2} 0L${w} ${h}H0Z`;
    case 'parallel': { const s = f(Math.min(w * 0.2, h * 0.6)); return `M${s} 0H${w}L${w - s} ${h}H0Z`; }
    case 'hexagon': { const s = f(Math.min(w * 0.25, h * 0.5)); return `M${s} 0H${w - s}L${w} ${h / 2}L${w - s} ${h}H${s}L0 ${h / 2}Z`; }
    case 'cylinder': { const e = f(Math.min(h * 0.15, 18)); return `M0 ${e}A${w / 2} ${e} 0 0 1 ${w} ${e}V${h - e}A${w / 2} ${e} 0 0 1 0 ${h - e}ZM0 ${e}A${w / 2} ${e} 0 0 0 ${w} ${e}`; }
    case 'arrowR': { const hd = f(Math.min(w * 0.35, h)); return `M0 ${f(h * 0.25)}H${w - hd}V0L${w} ${h / 2}L${w - hd} ${h}V${f(h * 0.75)}H0Z`; }
    case 'chevron': { const s = f(Math.min(w * 0.3, h * 0.5)); return `M0 0H${w - s}L${w} ${h / 2}L${w - s} ${h}H0L${s} ${h / 2}Z`; }
    case 'star': { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? 0.42 : 1; d += (i ? 'L' : 'M') + f(w / 2 + Math.cos(a) * w / 2 * q) + ' ' + f(h * 0.53 + Math.sin(a) * h * 0.53 * q); } return d + 'Z'; }
    case 'bubble': { const r = f(Math.min(14, w / 5, h / 5)), b = f(h - Math.min(h * 0.22, 24)); return `M${r} 0H${w - r}Q${w} 0 ${w} ${r}V${b - r}Q${w} ${b} ${w - r} ${b}H${f(w * 0.42)}L${f(w * 0.22)} ${h}L${f(w * 0.26)} ${b}H${r}Q0 ${b} 0 ${b - r}V${r}Q0 0 ${r} 0Z`; }
    case 'doc': { const v = f(Math.min(h * 0.12, 14)); return `M0 0H${w}V${h - v}Q${f(w * 0.75)} ${f(h - v * 2.6)} ${w / 2} ${h - v}T0 ${h - v}Z`; }
    default: return `M0 0H${w}V${h}H0Z`;
  }
}
/* 도형 채우기 방식: solid(채움) · outline(테두리만) · dashed(점선 테두리) · soft(옅은 채움) */
function shapeStyle(it) {
  const fl = it.fl || 'solid', c = it.c || '#ffffff', bc = it.bc === 'none' ? 'none' : (it.bc || '#343a40');
  const line = c.toLowerCase() === '#ffffff' ? (bc === 'none' ? '#343a40' : bc) : c;
  if (fl === 'outline') return {fill: 'none', stroke: line, w: 2.5, dash: ''};
  if (fl === 'dashed') return {fill: 'none', stroke: line, w: 2.5, dash: '9 6'};
  if (fl === 'soft') return {fill: mixHex(c, '#ffffff', 0.28), stroke: line, w: 2, dash: ''};
  return {fill: c, stroke: bc, w: 2, dash: ''};
}
const textColorOf = it => it.tc || (it.k === 'shape' && (!it.fl || it.fl === 'solid') && isDark(it.c) ? '#ffffff' : '#1f2328');

/* ---------- 그리기 ---------- */
function itemHTML(it) {
  const t = esc(it.t || '');
  switch (it.k) {
    case 'shape': { const S = shapeStyle(it); return `<svg class="shp" viewBox="0 0 ${it.w} ${it.h}"><path d="${shapePath(it.sk, it.w, it.h)}" fill="${S.fill}" stroke="${S.stroke}" stroke-width="${S.w}" stroke-linejoin="round"${S.dash ? ` stroke-dasharray="${S.dash}"` : ''}/></svg><div class="itx">${t}</div>`; }
    case 'card': return `<i class="strip" style="background:${it.c}"></i><div class="itx">${t}</div>`;
    case 'table': return `<table>${it.cells.map((row, r) => `<tr>${row.map((v, c) => `<td data-r="${r}" data-c="${c}">${esc(v)}</td>`).join('')}</tr>`).join('')}</table>`;
    case 'image': return `<img src="${cur.imgs?.[it.img] || ''}" alt="">`;
    case 'frame': return `<div class="dev dev-${it.dev || 'phone'}"></div><div class="stitle itx">${t}</div>`;
    case 'section': return `<div class="stitle itx">${t}</div>`;
    case 'icon': return `<div class="ico" style="font-size:${Math.round(Math.min(it.w, it.h) * 0.8)}px">${t}</div>`;
    case 'link': return `<div class="itx">${t}</div><small>${esc(it.u || '')}</small>`;
    default: return `<div class="itx">${t}</div>`; // sticky, text
  }
}
function renderItems() {
  const layer = $('items');
  const list = Object.values(cur.items).sort((a, b) => (isBack(b) - isBack(a)) || ((a.z || 0) - (b.z || 0)));
  const seen = new Set();
  list.forEach((it, i) => {
    seen.add(it.id);
    let el = ielS.get(it.id);
    if (!el) { el = document.createElement('div'); el.dataset.iid = it.id; ielS.set(it.id, el); }
    const sig = JSON.stringify([it.k, it.t, it.c, it.bc, it.sk, it.fl, it.w, it.h, it.cells, it.img, cur.imgs?.[it.img]?.length, it.dev, it.u]);
    if (el._sig !== sig && editing !== it.id) {
      el._sig = sig; el.innerHTML = itemHTML(it) + '<div class="rsz" title="크기 조절"></div>';
      const tx = el.querySelector('.itx'); if (tx) tx.dataset.ph = PH[it.k] ?? '';
    }
    const cls = `item k-${it.k}` + (sel === it.id ? ' sel' : '') + (editing === it.id ? ' editing' : '') + (connectFrom === it.id ? ' conn-src' : '');
    if (el.className !== cls) el.className = cls;
    const st = el.style;
    st.width = it.w + 'px'; st.height = AUTO_H.has(it.k) ? '' : it.h + 'px';
    st.background = it.k === 'sticky' || it.k === 'section' ? it.c : '';
    st.color = textColorOf(it);
    st.fontSize = it.fs ? it.fs + 'px' : '';
    st.fontWeight = it.fw || '';
    st.transform = `translate(${it.x}px,${it.y}px)`;
    if (layer.children[i] !== el) layer.insertBefore(el, layer.children[i] || null);
  });
  for (const [id, el] of ielS) if (!seen.has(id)) { el.remove(); ielS.delete(id); sz.delete(id); }
  for (const it of list) { const el = ielS.get(it.id); sz.set(it.id, {w: el.offsetWidth, h: el.offsetHeight}); }
}
function placeItems(ids) { // 이동 중에는 위치만 갱신
  for (const id of ids) { const it = cur.items[id], el = ielS.get(id); if (it && el) el.style.transform = `translate(${it.x}px,${it.y}px)`; }
}

/* ---------- 연결선 ---------- */
function boxOf(id) {
  const it = cur.items[id];
  if (it) { const s = sz.get(id) || {w: it.w, h: it.h || 40}; return {x: it.x, y: it.y, w: s.w, h: s.h}; }
  const n = cur.nodes[id], el = els.get(id), s = sz.get(id);
  if (!n || !s || !el || el.hidden) return null;
  return {x: n.x - s.w / 2, y: n.y - s.h / 2, w: s.w, h: s.h};
}
function edgeGeo(e) {
  const A = boxOf(e.a), B = boxOf(e.b); if (!A || !B) return null;
  const ca = [A.x + A.w / 2, A.y + A.h / 2], cb = [B.x + B.w / 2, B.y + B.h / 2];
  const dx = cb[0] - ca[0], dy = cb[1] - ca[1];
  const hor = Math.abs(dx) / (A.w + B.w) >= Math.abs(dy) / (A.h + B.h);
  let pa, na, pb, nb;
  if (hor) { const s = Math.sign(dx) || 1; pa = [ca[0] + s * A.w / 2, ca[1]]; na = [s, 0]; pb = [cb[0] - s * B.w / 2, cb[1]]; nb = [-s, 0]; }
  else { const s = Math.sign(dy) || 1; pa = [ca[0], ca[1] + s * A.h / 2]; na = [0, s]; pb = [cb[0], cb[1] - s * B.h / 2]; nb = [0, -s]; }
  const w = e.w || 2, L = 5 + w * 2.6, Hh = 3 + w * 1.6, ar = e.ar || 'end', ln = e.ln || 'elbow', f = r1;
  let dE, dS;
  if (ln === 'straight') { const len = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]) || 1; dE = [(pb[0] - pa[0]) / len, (pb[1] - pa[1]) / len]; dS = [-dE[0], -dE[1]]; }
  else { dE = [-nb[0], -nb[1]]; dS = [-na[0], -na[1]]; }
  const head = (tx, ty, d) => `M${f(tx)} ${f(ty)}L${f(tx - d[0] * L - d[1] * Hh)} ${f(ty - d[1] * L + d[0] * Hh)}L${f(tx - d[0] * L + d[1] * Hh)} ${f(ty - d[1] * L - d[0] * Hh)}Z`;
  const heads = [], a = [...pa], b = [...pb];
  if (ar === 'end' || ar === 'both') { heads.push(head(b[0], b[1], dE)); b[0] -= dE[0] * L * 0.8; b[1] -= dE[1] * L * 0.8; }
  if (ar === 'start' || ar === 'both') { heads.push(head(a[0], a[1], dS)); a[0] -= dS[0] * L * 0.8; a[1] -= dS[1] * L * 0.8; }
  let d;
  if (ln === 'straight') d = `M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}`;
  else if (ln === 'curve') {
    const k = Math.max(30, Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.4);
    d = `M${f(a[0])} ${f(a[1])}C${f(a[0] + na[0] * k)} ${f(a[1] + na[1] * k)} ${f(b[0] + nb[0] * k)} ${f(b[1] + nb[1] * k)} ${f(b[0])} ${f(b[1])}`;
  } else if (hor) { const mx = (a[0] + b[0]) / 2; d = `M${f(a[0])} ${f(a[1])}H${f(mx)}V${f(b[1])}H${f(b[0])}`; }
  else { const my = (a[1] + b[1]) / 2; d = `M${f(a[0])} ${f(a[1])}V${f(my)}H${f(b[0])}V${f(b[1])}`; }
  return {d, heads};
}
function drawEdges() {
  if (!cur?.edges) return;
  const out = [];
  for (const e of Object.values(cur.edges)) {
    const g = edgeGeo(e); if (!g) continue;
    const c = e.c || LINE_C[0], w = e.w || 2;
    out.push(`<path class="ehit" data-eid="${e.id}" d="${g.d}"/>`);
    if (sel === e.id) out.push(`<path d="${g.d}" stroke="#9dbbf3" stroke-width="${w + 8}" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".7"/>`);
    out.push(`<path class="eln" d="${g.d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"${e.dash ? ` stroke-dasharray="${w * 3} ${w * 2.5}"` : ''}/>`);
    for (const h of g.heads) out.push(`<path class="ear" d="${h}" fill="${c}" stroke="${c}" stroke-width="1" stroke-linejoin="round"/>`);
  }
  $('edges').innerHTML = out.join('');
}
function renderBoard() { if (!cur) return; ensureBoard(cur); renderItems(); drawEdges(); boardBars(); railUI(); }

/* ---------- 추가 ---------- */
function viewCenter() { const r = stage.getBoundingClientRect(); return [(r.width / 2 + 30 - view.x) / view.k, (TOP + (r.height - TOP) / 2 - view.y) / view.k]; }
const DSIZE = {sticky: [170, 170], text: [240, 40], shape: [170, 100], card: [260, 80], table: [360, 120], image: [320, 240], section: [640, 440], frame: [320, 640], icon: [80, 80], link: [300, 70]};
// 가장 가까운 빈자리: 다른 요소·주제와 겹치면 둘레를 넓혀 가며 찾음 (못 찾으면 원래 자리)
function spotFree(x, y, w, h) {   // (x,y,w,h) 둘레 12px 안에 다른 요소(배경 요소 제외)·주제가 없는지
  const m = 12, hit = b => b && x < b.x1 + m && x + w > b.x0 - m && y < b.y1 + m && y + h > b.y0 - m;
  for (const it of Object.values(cur.items)) if (!isBack(it) && hit(elemBox(it.id))) return false;
  for (const id of els.keys()) if (hit(elemBox(id))) return false;
  return true;
}
function freeSpot(x, y, w, h) {
  const freeAt = spotFree;
  if (freeAt(x, y, w, h)) return [x, y];
  const st = 24;
  for (let r = 1; r <= 50; r++) {
    let best = null, bd = Infinity;
    for (let i = -r; i <= r; i++) for (const [dx, dy] of [[i, -r], [i, r], [-r, i], [r, i]]) {
      const nx = x + dx * st, ny = y + dy * st, d = dx * dx + dy * dy;
      if (d < bd && freeAt(nx, ny, w, h)) { best = [nx, ny]; bd = d; }
    }
    if (best) return best;
  }
  return [x, y];
}
function addItem(k, p = {}) {
  finishEdit(true); if (mode !== 'edit') setMode('edit');
  const [w, h] = p.w ? [p.w, p.h] : DSIZE[k];
  const [cx, cy] = viewCenter(), back = isBack({k});
  // 메모지·도형·카드 등은 다른 요소와 겹치지 않는 가장 가까운 자리에 (섹션·프레임처럼 위에 얹는 배경 요소는 그대로)
  let x = p.x ?? cx - w / 2, y = p.y ?? cy - h / 2;
  if (back) { if (p.x == null) { const o = (cascade++ % 6) * 26; x += o; y += o; } }
  else [x, y] = freeSpot(x, y, w, h);
  mark();
  const id = uid();
  cur.items[id] = {id, k, w, h, t: '', z: back ? minZ() - 1 : maxZ() + 1, ...ITEM_DEF[k](), ...p, x: r1(x), y: r1(y)};
  sel = id; render(); save();
  if (['sticky', 'text', 'shape', 'card'].includes(k)) startItemEdit(id);
  return id;
}
function delItem(id) {
  finishEdit(true); if (!cur.items[id]) return;
  mark(); delete cur.items[id];
  for (const e of Object.values(cur.edges)) if (e.a === id || e.b === id) delete cur.edges[e.id];
  sel = null; render(); save();
}
function dupItem(id) {
  const it = cur.items[id]; if (!it) return;
  finishEdit(true); mark();
  const nid = uid(); cur.items[nid] = {...JSON.parse(JSON.stringify(it)), id: nid, x: it.x + 30, y: it.y + 30, z: isBack(it) ? it.z : maxZ() + 1};
  sel = nid; render(); save();
}

/* ---------- 글자 편집 ---------- */
function startItemEdit(id, cell) {
  const cr = cell ? [cell.dataset.r, cell.dataset.c] : null;
  if (editing) finishEdit(true);
  const it = cur.items[id], el = ielS.get(id); if (!it || !el || it.k === 'image' || it.k === 'icon') return;
  let t;
  if (it.k === 'table') {
    t = (cr && el.querySelector(`td[data-r="${cr[0]}"][data-c="${cr[1]}"]`)) || el.querySelector('td');
    editCell = [+t.dataset.r, +t.dataset.c]; t.classList.add('editing');
  } else t = el.querySelector('.itx');
  if (!t) return;
  editing = id; editEl = t; editNew = false; editSnap = snap(); sel = id;
  el.classList.add('editing', 'sel');
  t.contentEditable = CE; t.focus();
  const r = document.createRange(); r.selectNodeContents(t); r.collapse(false);
  const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  updateBars();
}
function boardFinishEdit() {
  const id = editing, t = editEl; editing = null; editEl = null;
  const el = ielS.get(id); el?.classList.remove('editing');
  if (t) { t.contentEditable = 'false'; t.classList.remove('editing'); if (document.activeElement === t) t.blur(); }
  const it = cur?.items[id];
  if (it && t) {
    const v = t.innerText.replace(/^\s+|\s+$/g, '');
    let before;
    if (it.k === 'table' && editCell) { before = it.cells[editCell[0]][editCell[1]]; it.cells[editCell[0]][editCell[1]] = v; }
    else { before = it.t || ''; it.t = v; }
    if (v !== before) { undoS.push(editSnap); redoS = []; }
    if (el) el._sig = null;
  }
  editCell = null; render(); save();
}
const itemsEl = $('items');
itemsEl.addEventListener('input', () => {
  if (!editEl || !cur.items[editing]) return;
  const el = ielS.get(editing); sz.set(editing, {w: el.offsetWidth, h: el.offsetHeight}); drawEdges();
});
itemsEl.addEventListener('keydown', e => {
  if (!editEl) return;
  if (imeBusy(e)) return;
  const it = cur.items[editing]; if (!it) return;
  const single = it.k === 'table' || it.k === 'section' || it.k === 'frame' || it.k === 'link';
  if (e.key === 'Enter' && e.shiftKey) lineBreak(e);
  else if (e.key === 'Escape' || (e.key === 'Enter' && !e.shiftKey && single)) { e.preventDefault(); finishEdit(); }
  else if (e.key === 'Tab' && it.k === 'table') {
    e.preventDefault(); const [r, c] = editCell, R = it.cells.length, C = it.cells[0].length;
    let n = r * C + c + (e.shiftKey ? -1 : 1); n = (n + R * C) % (R * C);
    const id = editing; finishEdit();
    startItemEdit(id, ielS.get(id).querySelector(`td[data-r="${Math.floor(n / C)}"][data-c="${n % C}"]`));
  }
  e.stopPropagation();
});
itemsEl.addEventListener('focusout', e => { if (editEl && e.target === editEl) finishEdit(true); });

/* ---------- 손가락·펜 처리 (app.js에서 호출) ---------- */
function boardDown(e) {
  const ie = e.target.closest('.item');
  if (ie) { gest = {type: 'item', id: e.pointerId, iid: ie.dataset.iid, sx: e.clientX, sy: e.clientY, moved: false, cell: e.target.closest('td')}; return true; }
  const eh = e.target.closest('[data-eid]');
  if (eh) { gest = {type: 'edge', id: e.pointerId, eid: eh.dataset.eid, sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y, moved: false}; return true; }
  return false;
}
function boardResizeDown(e, id) {
  const it = cur.items[id], s = sz.get(id) || {w: it.w, h: it.h};
  gest = {type: 'iresize', id: e.pointerId, iid: id, sx: e.clientX, sy: e.clientY, w0: s.w, h0: s.h, moved: false};
}
function groupFor(it) { // 섹션·프레임을 옮기면 안에 든 것도 함께
  const g = {items: [it.id], nodes: [], ink: []};
  if (!isBack(it)) return g;
  const inside = (x, y) => x >= it.x && x <= it.x + it.w && y >= it.y && y <= it.y + it.h;
  for (const o of Object.values(cur.items)) {
    if (o.id === it.id) continue; const s = sz.get(o.id) || o;
    if (inside(o.x + s.w / 2, o.y + s.h / 2) && (!isBack(o) || (o.w * o.h < it.w * it.h))) g.items.push(o.id);
  }
  for (const t of tops()) if (inside(t.x, t.y)) g.nodes.push(...subtree(t.id));
  cur.ink.forEach((s, i) => { let ok = true; for (let j = 0; j < s.p.length; j += 3) if (!inside(s.p[j], s.p[j + 1])) { ok = false; break; } if (ok) g.ink.push(i); });
  return g;
}
function boardMove(e) {
  const g = gest, dx = e.clientX - g.sx, dy = e.clientY - g.sy;
  if (g.type === 'iresize') {
    const it = cur.items[g.iid]; if (!it) return;
    if (!g.moved) { g.moved = true; mark(); }
    let w = Math.max(40, Math.round(g.w0 + dx / view.k)), h = Math.max(30, Math.round(g.h0 + dy / view.k));
    if (it.k === 'icon') w = h = Math.max(w, h);
    if (it.k === 'image') h = Math.round(w * g.h0 / g.w0);
    it.w = w; if (!AUTO_H.has(it.k)) it.h = h;
    renderItems(); drawEdges(); return;
  }
  if (!g.moved && Math.hypot(dx, dy) < 7) return;
  if (g.type === 'edge') { g.moved = true; view.x = g.vx + dx; view.y = g.vy + dy; applyView(); return; }
  if (g.type === 'item') {
    const it = cur.items[g.iid]; if (!it) return;
    if (!g.moved) {
      g.moved = true; if (editing) finishEdit(true);
      g.grp = groupFor(it); mark();
      g.oi = g.grp.items.map(id => [cur.items[id].x, cur.items[id].y]);
      g.on = g.grp.nodes.map(id => [cur.nodes[id].x, cur.nodes[id].y]);
      g.ok = g.grp.ink.map(i => cur.ink[i].p.slice());
      ielS.get(g.iid)?.classList.add('dragging');
    }
    let ddx = dx / view.k, ddy = dy / view.k;
    if (window.snapMove && !e.altKey) { // 다른 요소와 가장자리·가운데 맞춤 안내선
      const s = sz.get(it.id) || {w: it.w, h: it.h || 40}, o = g.oi[0];
      const sn = snapMove({x0: o[0] + ddx, y0: o[1] + ddy, x1: o[0] + s.w + ddx, y1: o[1] + s.h + ddy}, new Set([...g.grp.items, ...g.grp.nodes]));
      ddx += sn.dx; ddy += sn.dy;
    }
    g.grp.items.forEach((id, i) => { cur.items[id].x = r1(g.oi[i][0] + ddx); cur.items[id].y = r1(g.oi[i][1] + ddy); });
    g.grp.nodes.forEach((id, i) => { cur.nodes[id].x = r1(g.on[i][0] + ddx); cur.nodes[id].y = r1(g.on[i][1] + ddy); });
    g.grp.ink.forEach((si, i) => { const P = cur.ink[si].p, O = g.ok[i]; for (let j = 0; j < P.length; j += 3) { P[j] = r1(O[j] + ddx); P[j + 1] = r1(O[j + 1] + ddy); } });
    placeItems(g.grp.items);
    if (g.grp.nodes.length) position();
    if (g.grp.ink.length) drawInk();
    drawLinks();
  }
}
function boardRevert(g) {
  window.clearGuides?.();
  if (!g.grp) return;
  g.grp.items.forEach((id, i) => { cur.items[id].x = g.oi[i][0]; cur.items[id].y = g.oi[i][1]; });
  g.grp.nodes.forEach((id, i) => { cur.nodes[id].x = g.on[i][0]; cur.nodes[id].y = g.on[i][1]; });
  g.grp.ink.forEach((si, i) => { cur.ink[si].p = g.ok[i]; });
  undoS.pop(); render();
}
function boardEnd(g, e) {
  window.clearGuides?.();
  const up = e.type === 'pointerup';
  if (g.type === 'iresize') { if (g.moved) save(); render(); return; }
  if (g.type === 'edge') {
    if (g.moved) { saveViewSoon(); return; }
    if (up) { if (connectFrom) { connectFrom = null; render(); } select(g.eid); }
    return;
  }
  if (g.type === 'item') {
    ielS.get(g.iid)?.classList.remove('dragging');
    if (!g.moved) { if (up) tapItem(g.iid, g.cell); return; }
    if (!up) { boardRevert(g); return; }
    if (cur.auto && g.grp.nodes.length) layoutAll();
    render(); save();
  }
}
function tapItem(id, cell) {
  if (connectFrom) { makeEdge(connectFrom, id); return; }
  const it = cur.items[id];
  if (sel === id && it && !['image', 'icon'].includes(it.k)) startItemEdit(id, cell);
  else select(id);
}

/* ---------- 연결 ---------- */
function startConnect(from) {
  if (!from || !(cur.items[from] || cur.nodes[from])) { toast('먼저 연결을 시작할 요소를 선택하세요'); return; }
  finishEdit(true); connectFrom = from; render();
  toast('연결할 대상을 누르세요 · 빈 곳을 누르면 취소');
}
function makeEdge(a, b) {
  connectFrom = null;
  if (a === b || !(cur.items[a] || cur.nodes[a]) || !(cur.items[b] || cur.nodes[b])) { render(); return; }
  mark(); const id = uid();
  cur.edges[id] = {id, a, b, ln: edgeStyle.ln, ar: edgeStyle.ar, w: edgeStyle.w, c: edgeStyle.c};
  sel = id; render(); save();
}
function delEdge(id) { finishEdit(true); if (!cur.edges[id]) return; mark(); delete cur.edges[id]; sel = null; render(); save(); }
function pruneEdges() { for (const e of Object.values(cur.edges || {})) if (!(cur.items[e.a] || cur.nodes[e.a]) || !(cur.items[e.b] || cur.nodes[e.b])) delete cur.edges[e.id]; }

/* ---------- 선택된 요소 막대 ---------- */
function boardBars() {
  const ib = $('itemBar'), it = cur?.items?.[sel], ed = cur?.edges?.[sel];
  const show = mode === 'edit' && (it || ed);
  ib.hidden = !show;
  if (!show) { $('itemFly').hidden = true; return; }
  const B = (act, label, cls = '') => `<button data-act="${act}"${cls ? ` class="${cls}"` : ''}>${label}</button>`;
  const dot = c => `<i class="dot" style="background:${c};box-shadow:0 0 0 1px #ced4da"></i>`;
  const TRASH = act => `<button data-act="${act}" class="danger ibdel" title="삭제" aria-label="삭제"><svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/></svg></button>`;
  let h = '';
  if (it) {
    if (!['image', 'icon'].includes(it.k)) h += B('edit', isBack(it) ? '이름' : it.k === 'table' ? '칸 입력' : '텍스트');
    if (it.k === 'icon') h += B('icon', '아이콘 바꾸기');
    if (it.k === 'image') h += B('img', '사진 바꾸기');
    if (['sticky', 'shape', 'card', 'section'].includes(it.k)) h += B('color', dot(it.c) + '색');
    if (['text', 'shape', 'sticky'].includes(it.k)) h += B('tcolor', dot(textColorOf(it)) + '글자색');
    if (it.k === 'shape') h += B('shape', '도형') + B('border', '테두리');
    if (it.k === 'frame') h += B('device', '기기');
    if (['text', 'sticky', 'shape'].includes(it.k)) h += B('fs', '글자 크기');
    if (it.k === 'table') h += B('row+', '행＋') + B('col+', '열＋') + B('row-', '행－') + B('col-', '열－');
    if (it.k === 'link') h += B('open', '열기') + B('url', '주소');
    h += '<span class="vsep"></span>' + B('connect', '연결') + '<button data-ibmore title="더 보기 (복제·앞뒤)" aria-label="더 보기" aria-expanded="' + !!(ibxOpen && ibxSel === sel) + '"' + (ibxOpen && ibxSel === sel ? ' class="on"' : '') + '><svg viewBox="0 0 24 24"><circle cx="5.5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="18.5" cy="12" r="1.3" fill="currentColor"/></svg></button><span class="ibx"' + (ibxOpen && ibxSel === sel ? '' : ' hidden') + '>' + B('dup', '복제') + B('front', '앞으로') + B('back', '뒤로') + '</span>' + TRASH('del');   // v3.21 주요 단추 + ⋯ (M-22)
  } else {
    h += B('estyle', '선 모양') + B('ecolor', dot(ed.c || LINE_C[0]) + '색') + B('dash', '점선', ed.dash ? 'on' : '') + B('thin', '가늘게') + B('thick', '굵게') + B('flip', '방향 바꾸기')
      + '<span class="vsep"></span>' + TRASH('edel');
  }
  ib.innerHTML = h;
}
for (const ev of ['pointerdown', 'mousedown']) { $('itemBar').addEventListener(ev, e => e.preventDefault()); $('itemFly').addEventListener(ev, e => e.preventDefault()); }
function openFly(btn, html) {
  const f = $('itemFly');
  if (!f.hidden && f._btn === btn.dataset.act) { f.hidden = true; return; }
  f.innerHTML = html; f._btn = btn.dataset.act; f.hidden = false;
  const r = btn.getBoundingClientRect();
  f.style.top = (r.bottom + 8) + 'px'; f.style.left = Math.max(8, Math.min(innerWidth - f.offsetWidth - 8, r.left + r.width / 2 - f.offsetWidth / 2)) + 'px';
}
const swatches = (list, curv, key) => `<div class="sw">${list.map(c => `<button data-${key}="${c}" class="${c === curv ? 'on' : ''}" style="background:${c === 'none' ? '#fff' : c}">${c === 'none' ? '✕' : ''}</button>`).join('')}</div>`;
const shapeIcon = k => `<svg viewBox="-2 -2 44 30"><path d="${shapePath(k, 40, 26)}" fill="#e7efff" stroke="#1c62d6" stroke-width="1.6"/></svg>`;
const shapeGrid = () => `<h4>도형</h4><div class="grid">${SHAPE_K.map(([k, l]) => `<button data-sk="${k}">${shapeIcon(k)}${l}</button>`).join('')}</div>`;
const emojiGrid = () => `<h4>아이콘</h4><div class="emo">${EMOJI.map(e => `<button data-emo="${e}">${e}</button>`).join('')}</div>`;
const deviceGrid = () => `<h4>프레임</h4><div class="grid">${DEVICES.map(([k, l]) => `<button data-dev="${k}"><svg viewBox="0 0 40 26"><rect x="${k === 'phone' ? 14 : k === 'tablet' ? 10 : 2}" y="1" width="${k === 'phone' ? 12 : k === 'tablet' ? 20 : 36}" height="24" rx="3" fill="#fff" stroke="#343a40" stroke-width="1.6"/></svg>${l}</button>`).join('')}</div>`;
function edgeStyleHTML(ed) {
  const ic = d => `<svg viewBox="0 0 44 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">${d}</svg>`;
  return '<h4>선 종류</h4><div class="grid">'
    + [['elbow', '꺾은선', '<path d="M3 20H22V4H41"/>'], ['straight', '직선', '<path d="M3 20L41 4"/>'], ['curve', '곡선', '<path d="M3 20C22 20 22 4 41 4"/>']]
      .map(([k, l, d]) => `<button data-eln="${k}" class="${(ed.ln || 'elbow') === k ? 'on' : ''}">${ic(d)}${l}</button>`).join('') + '</div>'
    + '<h4>화살표</h4><div class="grid">'
    + [['none', '없음', '<path d="M4 12H40"/>'], ['end', '끝', '<path d="M4 12H34"/><path d="M41 12l-9-5v10z" fill="currentColor"/>'], ['start', '시작', '<path d="M10 12H40"/><path d="M3 12l9-5v10z" fill="currentColor"/>'], ['both', '양쪽', '<path d="M10 12H34"/><path d="M41 12l-9-5v10z" fill="currentColor"/><path d="M3 12l9-5v10z" fill="currentColor"/>']]
      .map(([k, l, d]) => `<button data-ear="${k}" class="${(ed.ar || 'end') === k ? 'on' : ''}">${ic(d)}${l}</button>`).join('') + '</div>';
}
var ibxOpen = false, ibxSel = null; // ⋯ 펼침 상태 (같은 요소를 고른 동안은 다시 그려도 유지)
$('itemBar').addEventListener('click', e => { const m = e.target.closest('[data-ibmore]'); if (!m) return; const x = $('itemBar').querySelector('.ibx'); if (!x) return; x.hidden = !x.hidden; ibxOpen = !x.hidden; ibxSel = sel; m.classList.toggle('on', ibxOpen); m.setAttribute('aria-expanded', ibxOpen); if (typeof refreshNow === 'function') refreshNow(); });
$('itemBar').addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act, it = cur.items[sel], ed = cur.edges[sel];
  const change = fn => { finishEdit(true); mark(); fn(); render(); save(); };
  switch (act) {
    case 'edit': if (editing === sel) finishEdit(true); else startItemEdit(sel); break;
    case 'color': openFly(b, '<h4>색</h4>' + swatches(it.k === 'sticky' ? NOTE_C : it.k === 'section' ? SECT_C : it.k === 'card' ? FILL_C.slice(8).concat(['#f08c00', '#0c8599']) : FILL_C, it.c, 'c')); break;
    case 'tcolor': openFly(b, '<h4>글자색</h4>' + swatches(TEXT_C.concat(['#ffffff']), textColorOf(it), 'tc')); break;
    case 'border': openFly(b, '<h4>테두리</h4>' + swatches(['#343a40', '#1c62d6', '#e03131', '#2b8a3e', '#e8590c', '#adb5bd', 'none'], it.bc || '#343a40', 'bc')); break;
    case 'shape': openFly(b, shapeGrid()); break;
    case 'icon': openFly(b, emojiGrid()); break;
    case 'device': openFly(b, deviceGrid()); break;
    case 'img': pickImage(sel); break;
    case 'fs': change(() => { const L = [14, 16, 20, 28, 40, 56], c = it.fs || (it.k === 'sticky' ? 18 : it.k === 'text' ? 20 : 16); it.fs = L[(L.indexOf(c) + 1) % L.length] || 20; toast(`글자 크기 ${it.fs}`); }); break;
    case 'row+': change(() => it.cells.push(it.cells[0].map(() => ''))); break;
    case 'col+': change(() => { it.cells.forEach(r => r.push('')); it.w += 110; }); break;
    case 'row-': if (it.cells.length > 1) change(() => it.cells.pop()); break;
    case 'col-': if (it.cells[0].length > 1) change(() => { it.cells.forEach(r => r.pop()); it.w = Math.max(110, it.w - 110); }); break;
    case 'open': if (it.u) window.open(it.u, '_blank', 'noopener'); break;
    case 'url': { askDlg({title: '링크 주소', input: {value: it.u || 'https://'}, buttons: [{label: '취소'}, {label: '저장', value: true, kind: 'pri'}]}).then(v => { if (v != null) change(() => { it.u = normUrl(v); if (!it.t) it.t = hostOf(it.u); }); }); break; }
    case 'connect': startConnect(sel); break;
    case 'dup': dupItem(sel); break;
    case 'front': change(() => { it.z = isBack(it) ? Math.max(...Object.values(cur.items).filter(isBack).map(o => o.z || 0)) + 1 : maxZ() + 1; }); break;
    case 'back': change(() => { it.z = minZ() - 1; }); break;
    case 'del': delItem(sel); break;
    case 'estyle': openFly(b, edgeStyleHTML(ed)); break;
    case 'ecolor': openFly(b, '<h4>선 색</h4>' + swatches(LINE_C, ed.c || LINE_C[0], 'ec')); break;
    case 'dash': change(() => { ed.dash = !ed.dash; }); break;
    case 'thin': change(() => { ed.w = Math.max(1, (ed.w || 2) - 1); edgeStyle.w = ed.w; ls.set('edge', edgeStyle); }); break;
    case 'thick': change(() => { ed.w = Math.min(10, (ed.w || 2) + 1); edgeStyle.w = ed.w; ls.set('edge', edgeStyle); }); break;
    case 'flip': change(() => { [ed.a, ed.b] = [ed.b, ed.a]; }); break;
    case 'edel': delEdge(sel); break;
  }
});
$('itemFly').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset, it = cur.items[sel], ed = cur.edges[sel];
  if ($('itemFly')._insert) { // 도구 막대에서 연 고르기 창 → 새로 추가
    const kind = $('itemFly')._insert; $('itemFly').hidden = true; $('itemFly')._insert = null;
    if (kind === 'shape' && d.sk) addItem('shape', {sk: d.sk, ...(d.sk === 'ellipse' ? {w: 130, h: 130} : d.sk === 'diamond' ? {w: 160, h: 120} : d.sk === 'star' ? {w: 120, h: 120} : {})});
    if (kind === 'icon' && d.emo) addItem('icon', {t: d.emo});
    if (kind === 'frame' && d.dev) { const v = DEVICES.find(x => x[0] === d.dev); addItem('frame', {dev: v[0], w: v[2], h: v[3], t: v[1]}); }
    return;
  }
  if (!it && !ed) return;
  finishEdit(true); mark();
  if (d.c) it.c = d.c;
  if (d.tc) it.tc = d.tc;
  if (d.bc) it.bc = d.bc;
  if (d.sk) it.sk = d.sk;
  if (d.emo) it.t = d.emo;
  if (d.dev) { const v = DEVICES.find(x => x[0] === d.dev); it.dev = v[0]; it.w = v[2]; it.h = v[3]; }
  if (d.ec) { ed.c = d.ec; edgeStyle.c = d.ec; }
  if (d.eln) { ed.ln = d.eln; edgeStyle.ln = d.eln; }
  if (d.ear) { ed.ar = d.ear; edgeStyle.ar = d.ear; }
  ls.set('edge', edgeStyle);
  render(); save();
  if (d.eln || d.ear) $('itemFly').innerHTML = edgeStyleHTML(ed); else $('itemFly').hidden = true;
});
document.addEventListener('pointerdown', e => {
  if (!$('itemFly').hidden && !e.target.closest('#itemFly,#itemBar,#rail')) { $('itemFly').hidden = true; $('itemFly')._insert = null; }
}, true);
const normUrl = v => { v = v.trim(); return !v ? '' : /^[a-z]+:/i.test(v) ? v : 'https://' + v; };
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };

/* ---------- 사진 ---------- */
let imgTarget = null;
function pickImage(target) { imgTarget = target || null; $('imgFile').click(); }
$('imgFile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const url = URL.createObjectURL(f);
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const M = 1600, k = Math.min(1, M / Math.max(img.naturalWidth, img.naturalHeight));
    const cv = document.createElement('canvas'); cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
    const ctx = cv.getContext('2d'); ctx.drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
    const data = f.type === 'image/png' && f.size < 1.5e6 ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', 0.85);
    const imgId = uid(); cur.imgs[imgId] = data;
    const w = 360, h = Math.round(360 * cv.height / cv.width);
    const t = imgTarget && cur.items[imgTarget];
    if (t) { mark(); t.img = imgId; t.h = Math.round(t.w * cv.height / cv.width); render(); save(); }
    else addItem('image', {img: imgId, w, h});
  } catch { toast('사진을 열지 못했어요'); }
};

/* ---------- 왼쪽 도구 막대 ---------- */
const RAIL = [
  ['select', '선택', '<path d="M5 3l14 8-6 1.6L10 19z"/>'],
  ['pen', '펜', '<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>'],
  '-',
  ['sticky', '메모지', '<path d="M4 4h16v11l-5 5H4z"/><path d="M15 20v-5h5"/>'],
  ['text', '텍스트', '<path d="M5 5h14M12 5v14"/>'],
  ['shape', '도형', '<rect x="3" y="11" width="9" height="9" rx="1"/><circle cx="16" cy="8" r="5"/>'],
  ['card', '카드', '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h7M7 14h10"/>'],
  ['table', '표', '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 10h18M3 15h18M10 4v16"/>'],
  ['image', '사진', '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-6-5-9 7"/>'],
  ['icon', '아이콘', '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5q3.5 3 7 0M9 9.5h.01M15 9.5h.01"/>'],
  ['link', '링크', '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'],
  '-',
  ['section', '섹션', '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M3 4h8"/>'],
  ['frame', '프레임', '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>'],
  ['conn', '연결선', '<circle cx="5" cy="18" r="2"/><path d="M7 18h5V6h5"/><path d="M15 3l3 3-3 3"/>'],
  ['mind', '마인드맵', '<circle cx="6" cy="12" r="3"/><path d="M9 12h3l4-5h4M12 12l4 5h4"/>'],
  '-',
  ['tpl', '템플릿', '<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="8" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/>'],
];
$('rail').innerHTML = RAIL.map(r => r === '-' ? '<hr>' : `<button data-tool="${r[0]}"><svg viewBox="0 0 24 24">${r[2]}</svg>${r[1]}</button>`).join('');
function railUI() { document.querySelectorAll('#rail [data-tool]').forEach(b => b.classList.toggle('on', (b.dataset.tool === 'select' && mode === 'edit') || (b.dataset.tool === 'pen' && mode === 'ink'))); }
for (const ev of ['pointerdown', 'mousedown']) $('rail').addEventListener(ev, e => { if (e.target.closest('button')) e.preventDefault(); });
$('rail').addEventListener('click', e => {
  const b = e.target.closest('[data-tool]'); if (!b) return;
  const t = b.dataset.tool;
  const fly = (kind, html) => { finishEdit(true); openFly(b, html); $('itemFly')._insert = $('itemFly').hidden ? null : kind; const r = b.getBoundingClientRect(); $('itemFly').style.left = (r.right + 8) + 'px'; $('itemFly').style.top = Math.max(60, Math.min(innerHeight - $('itemFly').offsetHeight - 10, r.top - 10)) + 'px'; };
  switch (t) {
    case 'select': setMode('edit'); break;
    case 'pen': setMode(mode === 'ink' ? 'edit' : 'ink'); break;
    case 'shape': fly('shape', shapeGrid()); break;
    case 'icon': fly('icon', emojiGrid()); break;
    case 'frame': fly('frame', deviceGrid()); break;
    case 'image': pickImage(null); break;
    case 'link': { askDlg({title: '링크 추가', input: {value: 'https://'}, buttons: [{label: '취소'}, {label: '추가', value: true, kind: 'pri'}]}).then(v => { if (v && normUrl(v) !== 'https://') { const u = normUrl(v); addItem('link', {u, t: hostOf(u)}); } }); break; }
    case 'conn': startConnect(sel); break;
    case 'mind': {
      finishEdit(true); if (mode !== 'edit') setMode('edit');
      const [cx, cy] = viewCenter();
      if (!cur.root || !cur.nodes[cur.root]) { mark(); const id = uid(); cur.nodes[id] = {id, p: null, x: r1(cx), y: r1(cy), t: '', o: 0}; cur.root = id; sel = id; render(); save(); startEdit(id, true); }
      else addFloating(cx + (cascade++ % 6) * 26, cy);
      break;
    }
    case 'tpl': openTemplates(false); break;
    default: addItem(t);
  }
});

/* ---------- 키보드 ---------- */
function boardKey(e) {
  const mod = e.metaKey || e.ctrlKey;
  const isI = !!cur.items[sel];
  switch (e.key) {
    case 'Backspace': case 'Delete': e.preventDefault(); isI ? delItem(sel) : delEdge(sel); return;
    case 'Escape': select(null); return;
    case 'Enter': case 'F2': if (isI) { e.preventDefault(); startItemEdit(sel); } return;
  }
  if (mod && e.key.toLowerCase() === 'd' && isI) { e.preventDefault(); dupItem(sel); }
}

/* ---------- PNG 내보내기 ---------- */
function worldRect(el) {
  const sr = stage.getBoundingClientRect(), r = el.getBoundingClientRect();
  return {x: (r.left - sr.left - view.x) / view.k, y: (r.top - sr.top - view.y) / view.k, w: r.width / view.k, h: r.height / view.k};
}
function drawTextEl(ctx, el, text) {
  text = text ?? el.innerText; if (!text || !text.trim()) return;
  const cs = getComputedStyle(el), R = worldRect(el);
  const pl = parseFloat(cs.paddingLeft) || 0, pr2 = parseFloat(cs.paddingRight) || 0, pt = parseFloat(cs.paddingTop) || 0;
  const fs = parseFloat(cs.fontSize), lh = parseFloat(cs.lineHeight) || fs * 1.35;
  const W = R.w - pl - pr2 + 1;
  ctx.fillStyle = cs.color; ctx.textBaseline = 'middle';
  const al = cs.textAlign === 'center' ? 'center' : 'left'; ctx.textAlign = al;
  const x = al === 'center' ? R.x + pl + (R.w - pl - pr2) / 2 : R.x + pl;
  let y = R.y + pt;
  const paras = text.split('\n');
  paras.forEach((para, pi) => {
    const bold = el.closest('.k-card') && pi === 0;
    ctx.font = `${bold ? 700 : cs.fontWeight} ${bold ? fs + 1 : fs}px ${cs.fontFamily}`;
    for (const ln of wrapText(ctx, para, W)) { ctx.fillText(ln, x, y + lh / 2); y += lh; }
  });
}
function boardExport(ctx) {
  const list = Object.values(cur.items).sort((a, b) => (isBack(b) - isBack(a)) || ((a.z || 0) - (b.z || 0)));
  for (const it of list) {
    const el = ielS.get(it.id), s = sz.get(it.id); if (!el || !s) continue;
    const x = it.x, y = it.y, w = s.w, h = s.h;
    ctx.save();
    const rr = (r, fill, stroke, lw = 1.5) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); } };
    switch (it.k) {
      case 'section': rr(12, it.c, '#ced4da'); break;
      case 'frame': { const r = it.dev === 'phone' ? 38 : it.dev === 'tablet' ? 26 : 10; ctx.beginPath(); ctx.roundRect(x + 1.5, y + 1.5, w - 3, h - 3, r); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#343a40'; ctx.stroke(); if (it.dev === 'browser') { ctx.fillStyle = '#343a40'; ctx.fillRect(x, y, w, 34); } if (it.dev === 'phone') { ctx.beginPath(); ctx.roundRect(x + w / 2 - 45, y + 10, 90, 22, 12); ctx.fillStyle = '#343a40'; ctx.fill(); } break; }
      case 'sticky': ctx.shadowColor = '#0003'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3; rr(3, it.c); ctx.shadowColor = 'transparent'; break;
      case 'shape': { ctx.translate(x, y); const P = new Path2D(shapePath(it.sk, it.w, it.h)), S = shapeStyle(it); if (S.fill !== 'none') { ctx.fillStyle = S.fill; ctx.fill(P); } if (S.stroke !== 'none') { ctx.lineWidth = S.w; ctx.lineJoin = 'round'; ctx.strokeStyle = S.stroke; ctx.setLineDash(S.dash ? S.dash.split(' ').map(Number) : []); ctx.stroke(P); ctx.setLineDash([]); } break; }
      case 'card': rr(8, '#ffffff', '#dee2e6', 1); ctx.beginPath(); ctx.roundRect(x, y, 7, h, [8, 0, 0, 8]); ctx.fillStyle = it.c; ctx.fill(); break;
      case 'link': rr(10, '#ffffff', '#dee2e6', 1); ctx.font = `18px ${getComputedStyle(el).fontFamily}`; ctx.textBaseline = 'top'; ctx.textAlign = 'left'; ctx.fillText('🔗', x + 12, y + 10); break;
      case 'image': { const im = el.querySelector('img'); if (im?.naturalWidth) { const k = Math.min(w / im.naturalWidth, h / im.naturalHeight), iw = im.naturalWidth * k, ih = im.naturalHeight * k; ctx.drawImage(im, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih); } break; }
      case 'icon': { const ic = el.querySelector('.ico'), cs = getComputedStyle(ic); ctx.font = `${cs.fontSize} ${cs.fontFamily}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(it.t, x + w / 2, y + h / 2); break; }
      case 'table': for (const td of el.querySelectorAll('td')) { const R = worldRect(td); ctx.fillStyle = td.parentElement.rowIndex === 0 ? '#f1f3f5' : '#ffffff'; ctx.fillRect(R.x, R.y, R.w, R.h); ctx.lineWidth = 1; ctx.strokeStyle = '#adb5bd'; ctx.strokeRect(R.x, R.y, R.w, R.h); } break;
    }
    ctx.restore();
    if (it.k === 'section') { const tt = el.querySelector('.stitle'); const R = worldRect(tt); ctx.beginPath(); ctx.roundRect(R.x, R.y, R.w, R.h, 8); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#ced4da'; ctx.stroke(); }
    if (it.k === 'table') el.querySelectorAll('td').forEach(td => drawTextEl(ctx, td));
    else { const tx = el.querySelector('.itx'); if (tx) drawTextEl(ctx, tx); const sm = it.k === 'link' && el.querySelector('small'); if (sm) drawTextEl(ctx, sm); }
  }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const p of $('edges').querySelectorAll('.eln,.ear')) {
    const P = new Path2D(p.getAttribute('d'));
    if (p.classList.contains('ear')) { ctx.setLineDash([]); ctx.fillStyle = ctx.strokeStyle = p.getAttribute('fill'); ctx.lineWidth = 1; ctx.fill(P); ctx.stroke(P); continue; }
    ctx.strokeStyle = p.getAttribute('stroke'); ctx.lineWidth = +p.getAttribute('stroke-width');
    ctx.setLineDash((p.getAttribute('stroke-dasharray') || '').split(' ').filter(Boolean).map(Number));
    ctx.stroke(P);
  }
  ctx.setLineDash([]);
}
function boardBounds(ext) {
  for (const it of Object.values(cur?.items || {})) { const s = sz.get(it.id) || it; ext(it.x, it.y - (isBack(it) ? 34 : 0), it.x + s.w, it.y + (s.h || 40)); }
}
