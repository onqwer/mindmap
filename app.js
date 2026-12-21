'use strict';
/* 펜슬 마인드맵 — 타이핑 + 애플펜슬 필기 마인드맵 (PWA, 기기 안에 저장) */
const APP_VERSION = '3.82.0';
const $ = id => document.getElementById(id);
const BR = ['#e8590c', '#2f9e44', '#1971c2', '#9c36b5', '#e03131', '#0c8599', '#f08c00', '#5c7cfa'];
const PENC = ['#1d1d1f', '#1c62d6', '#d6336c', '#2b8a3e', '#e8590c'];
const PENW = [2, 4, 7];
const HG = 46, VG = 14, INK_K = 0.45, PAD_W = 1.6;
const ls = {
  get(k) { try { return JSON.parse(localStorage.getItem('mm:' + k)); } catch { return null; } },
  set(k, v) { localStorage.setItem('mm:' + k, JSON.stringify(v)); },
};
// v3.13 화면 정리(한 번만): 도구 모음을 아래 가운데 가로로, 자주 안 쓰는 도구는 숨겨 ＋(더 보기) 안으로. 이후엔 사용자가 옮기거나 바꾼 대로
if (!ls.get('ui2')) {
  ls.set('ui2', 1);
  const rp = ls.get('railPos'); if (!rp || rp.x == null) ls.set('railPos', {...(rp || {}), x: null, y: null, o: 'h', len: null});
  if (!ls.get('railCfg')) ls.set('railCfg', {hidden: ['x:lasso', 't:card', 't:table', 't:icon', 't:link', 't:section', 't:frame', 't:conn', 't:mind', 'x:lock', 't:tpl']});
}
// v3.14(한 번만): Freeform·MindNode처럼 미니맵은 기본으로 끔 (메뉴 '미니맵 켜기/끄기'로 다시 켬)
if (!ls.get('ui3')) { ls.set('ui3', 1); ls.set('mini', false); }
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const r1 = v => Math.round(v * 10) / 10;
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
// 배경색 위에 읽히는 글자색 (밝으면 진한 글자)
function inkOn(hex) { const v = parseInt(hex.slice(1), 16); const L = (0.299 * (v >> 16 & 255) + 0.587 * (v >> 8 & 255) + 0.114 * (v & 255)) / 255; return L > 0.62 ? '#1b1d21' : '#ffffff'; }
function mixHex(a, b, t) { // a를 t만큼, b를 1-t만큼 섞음
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return '#' + A.map((v, i) => Math.round(v * t + B[i] * (1 - t)).toString(16).padStart(2, '0')).join('');
}
let toastT;
/* v3.18 앱 공통 대화 상자 (브라우저 기본 confirm·alert·prompt 대신, 전수조사 M-41)
   askDlg({title, msg, input: {value, placeholder}, buttons: [{label, value, kind: 'pri'|'danger'}]})
   → 누른 단추의 value (입력칸이 있으면 value가 있는 단추일 때 입력한 글), 취소·Esc·바깥은 null */
function askDlg({title = '', msg = '', input = null, buttons = [{label: '확인', value: true, kind: 'pri'}]} = {}) {
  return new Promise(res => {
    const d = document.createElement('dialog'); d.className = 'askDlg';
    const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
    d.innerHTML = (title ? `<h3>${esc(title)}</h3>` : '') + (msg ? `<p>${esc(msg)}</p>` : '')
      + (input ? `<input type="text" value="${esc(input.value || '')}" placeholder="${esc(input.placeholder || '')}">` : '')
      + `<div class="askBtns">${buttons.map((b, i) => `<button data-i="${i}" class="${b.kind || ''}">${esc(b.label)}</button>`).join('')}</div>`;
    let done = false;
    const end = v => { if (done) return; done = true; d.close(); d.remove(); res(v); };
    const inp = d.querySelector('input');
    d.addEventListener('click', e => {
      const b = e.target.closest('[data-i]'); if (b) { const v = buttons[+b.dataset.i].value ?? null; return end(v != null && inp ? inp.value : v); }
      if (e.target === d) end(null); // 바깥(뒤 바탕) 누르기
    });
    d.addEventListener('cancel', e => { e.preventDefault(); end(null); });
    d.addEventListener('keydown', e => e.stopPropagation()); // 뒤의 지도 단축키로 새지 않게
    inp?.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); if (buttons.some(b => b.kind === 'pri')) end(inp.value); } });
    document.body.appendChild(d); d.showModal(); if (inp) { inp.focus(); inp.select(); } else d.querySelector('.pri,[data-i]:not(.danger)')?.focus(); // 위험한 단추에 첫 포커스가 가지 않게
  });
}
window.askDlg = askDlg;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2000); }

/* ================= 저장소 (IndexedDB) ================= */
let dbp;
function db() {
  return dbp ||= new Promise((res, rej) => {
    const r = indexedDB.open('pencil-mindmap', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('maps', {keyPath: 'id'});
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function tx(mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction('maps', mode); const q = fn(t.objectStore('maps'));
    t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error);
  });
}
const dbAll = () => tx('readonly', s => s.getAll());
const dbGet = id => tx('readonly', s => s.get(id));
const dbPut = m => tx('readwrite', s => s.put(m));
const dbDel = id => tx('readwrite', s => s.delete(id));

/* ================= 상태 ================= */
let cur = null, sel = null, editing = null, editNew = false, editOrig = '', editSnap = null;
let mode = 'edit', view = {x: 0, y: 0, k: 1};
let CH = new Map(), INF = new Map();
const els = new Map(), sz = new Map();
let undoS = [], redoS = [];
let pen = {c: PENC[0], z: 1, t: 'pen', ...(ls.get('pen') || {})};
let pendingEdit = null;

const titleOf = m => m.named ? m.name : ((m.nodes[m.root]?.t || '').split('\n')[0].trim() || (m.nodes[m.root]?.ink ? '손글씨 마인드맵' : '제목 없음')); // v3.25 M8: 이름이 없으면 회색 "제목 없음"

/* ================= 목록 화면 ================= */
function preview(m) {
  const ns = Object.values(m.nodes), its = Object.values(m.items || {}); if (!ns.length && !its.length) return '';
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const n of ns) { x0 = Math.min(x0, n.x); y0 = Math.min(y0, n.y); x1 = Math.max(x1, n.x); y1 = Math.max(y1, n.y); }
  for (const it of its) { x0 = Math.min(x0, it.x); y0 = Math.min(y0, it.y); x1 = Math.max(x1, it.x + it.w); y1 = Math.max(y1, it.y + (it.h || 40)); }
  const pad = 80; x0 -= pad; y0 -= pad / 2; x1 += pad; y1 += pad / 2;
  const w = Math.max(x1 - x0, 400), h = Math.max(y1 - y0, 200), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  let out = '';
  for (const it of its.sort((a, b) => ((b.k === 'section' || b.k === 'frame') - (a.k === 'section' || a.k === 'frame')) || ((a.z || 0) - (b.z || 0)))) {
    const fill = it.k === 'text' || it.k === 'icon' ? 'none' : it.k === 'frame' || it.k === 'card' || it.k === 'table' || it.k === 'link' ? '#fff' : (it.c || '#fff');
    out += `<rect x="${it.x}" y="${it.y}" width="${it.w}" height="${it.h || 40}" rx="${it.k === 'frame' ? 20 : 4}" fill="${fill}" stroke="${it.k === 'sticky' ? 'none' : '#adb5bd'}" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`;
    if (it.k === 'text') out += `<rect x="${it.x}" y="${it.y + 8}" width="${it.w * 0.7}" height="8" fill="#ced4da"/>`;
  }
  // 가지 색 (테마 색) — 첫 단계 가지마다 다른 색
  const T = window.themeOf?.(m), pal = T?.pal || BR, col = new Map();
  { const kids = ns.filter(n => n.p === m.root).sort((a, b) => a.o - b.o); kids.forEach((k, i) => col.set(k.id, k.c || pal[i % pal.length]));
    const get = n => { if (col.has(n.id)) return col.get(n.id); const p = m.nodes[n.p]; const c = p && p.id !== m.root ? (n.c || get(p)) : '#9aa0a6'; col.set(n.id, c); return c; };
    ns.forEach(get); }
  for (const n of ns) { const p = m.nodes[n.p]; if (p) out += `<path d="M${p.x} ${p.y}C${(p.x + n.x) / 2} ${p.y} ${(p.x + n.x) / 2} ${n.y} ${n.x} ${n.y}" fill="none" stroke="${col.get(n.id)}" stroke-width="${p.id === m.root ? 3.2 : 2}" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`; }
  const base = T?.base || '#ffffff';
  for (const n of ns) out += n.id === m.root
    ? `<rect x="${n.x - 50}" y="${n.y - 18}" width="100" height="36" rx="14" fill="${n.c || (T?.dark ? T.root : (T?.base || '#ffffff'))}"${n.c || T?.dark ? '' : ' stroke="#1b1d21" stroke-width="2" vector-effect="non-scaling-stroke"'}/>`
    : `<rect x="${n.x - 36}" y="${n.y - 12}" width="72" height="24" rx="8" fill="${mixHex(col.get(n.id), base, n.p === m.root ? 0.16 : 0.06)}" stroke="${col.get(n.id)}" stroke-opacity=".7" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`;
  if (T?.bg) out = `<rect x="${cx - w}" y="${cy - h}" width="${w * 2}" height="${h * 2}" fill="${T.bg}"/>` + out;
  return `<svg viewBox="${cx - w / 2} ${cy - h / 2} ${w} ${h}" preserveAspectRatio="xMidYMid meet">${out}</svg>`;
}
// v3.37 날짜 표기 하나로: "12월 14일 오후 3:38" (올해가 아니면 "2025년 12월 14일 …"), '어제'·'N분 전' 같은 상대 표기는 쓰지 않음
const fmtDate = t => { const d = new Date(t), h = d.getHours(); return `${d.getFullYear() !== new Date().getFullYear() ? d.getFullYear() + '년 ' : ''}${d.getMonth() + 1}월 ${d.getDate()}일 ${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`; };
const fmtDay = t => { const d = new Date(t); return `${d.getFullYear() !== new Date().getFullYear() ? d.getFullYear() + '년 ' : ''}${d.getMonth() + 1}월 ${d.getDate()}일`; };
async function showHome() {
  finishEdit(true); flush();
  cur = null; $('editor').hidden = true; $('home').hidden = false;
  const all = (await dbAll()).sort((a, b) => b.updated - a.updated);
  // v3.25 M12 휴지통: 지운 지도는 30일 동안 보관했다가 완전히 지움
  for (const m of all) if (m.trash && Date.now() - m.trash > TRASH_DAYS * 864e5) { await dbDel(m.id); window.onMapDeleted?.(m.id); }
  const trashed = all.filter(m => m.trash && Date.now() - m.trash <= TRASH_DAYS * 864e5), maps = all.filter(m => !m.trash);
  const list = $('mapList');
  if (homeTrash && !trashed.length) homeTrash = false; // 마지막 것을 되살리면 목록으로
  if (homeTrash) { renderTrash(list, trashed); return; }
  const trashBtn = trashed.length ? `<button class="trashOpen" data-trash-open="1">휴지통 ${trashed.length}개 · 30일 뒤 지워져요</button>` : '';
  if (!maps.length) { // v3.25 M8: 빈 맵이 크게(강조), 템플릿은 보조. 예시는 자동으로 열지 않음
    list.innerHTML = '<div class="empty"><b>첫 마인드맵을 만들어 보세요</b><span>가운데 주제부터 바로 쓰면 됩니다.</span><div class="emptyBtns"><button class="pri" data-empty="new">빈 맵 만들기</button><button data-empty="tpl">템플릿으로 시작</button></div></div>';
    list.querySelector('[data-empty="new"]').onclick = () => $('newMap').click();
    list.querySelector('[data-empty="tpl"]').onclick = () => $('tplHome').click();
    if (trashBtn) list.insertAdjacentHTML('beforeend', trashBtn);
    return; }
  list.innerHTML = maps.map(m => `<div class="card" data-id="${m.id}"><div class="cprev">${preview(m)}</div>
    <div class="cinfo"><b>${esc(titleOf(m))}</b><small>${fmtDay(m.updated)} · 주제 ${Math.max(0, Object.keys(m.nodes).length - 1)}개</small></div>
    <button class="cdel" data-del="${m.id}">삭제</button></div>`).join('') + trashBtn;
}
const TRASH_DAYS = 30;
let homeTrash = false;
function renderTrash(list, trashed) {
  const left = m => Math.max(1, Math.ceil((m.trash + TRASH_DAYS * 864e5 - Date.now()) / 864e5));
  list.innerHTML = `<div class="trashHead"><button data-trash-close="1">‹ 목록</button><b>휴지통</b><small>지운 지도는 30일 동안 여기 있다가 완전히 지워져요</small></div>`
    + (trashed.length ? trashed.map(m => `<div class="card trashed" data-tid="${m.id}"><div class="cprev">${preview(m)}</div>
    <div class="cinfo"><b>${esc(titleOf(m))}</b><small class="${left(m) <= 7 ? 'soon' : ''}">${left(m)}일 후 삭제</small></div>
    <div class="tbtns"><button data-restore="${m.id}">되살리기</button><button class="danger" data-purge="${m.id}">영구 삭제</button></div></div>`).join('')
      : '<p class="empty"><b>휴지통이 비었어요</b></p>');
}
$('mapList').addEventListener('click', async e => {
  const del = e.target.closest('[data-del]');
  if (del) { // v3.25 M12: 바로 지우지 않고 휴지통으로 (30일 보관)
    const m = await dbGet(del.dataset.del); if (!m) return;
    m.trash = m.updated = Date.now(); await dbPut(m); window.onMapSaved?.(); // updated를 올려야 다른 기기에도 동기화됨
    toast(`'${titleOf(m)}'을(를) 휴지통으로 옮겼어요 · 30일 뒤 지워져요`); showHome(); return;
  }
  if (e.target.closest('[data-trash-open]')) { homeTrash = true; showHome(); return; }
  if (e.target.closest('[data-trash-close]')) { homeTrash = false; showHome(); return; }
  const rs = e.target.closest('[data-restore]');
  if (rs) { const m = await dbGet(rs.dataset.restore); if (!m) return; delete m.trash; m.updated = Date.now(); await dbPut(m); window.onMapSaved?.(); toast('목록으로 되살렸어요'); showHome(); return; }
  const pg = e.target.closest('[data-purge]');
  if (pg) {
    const m = await dbGet(pg.dataset.purge); if (!m) return;
    if (!(await askDlg({title: '영구 삭제', msg: `'${titleOf(m)}'을(를) 완전히 지울까요? 되돌릴 수 없습니다.`, buttons: [{label: '취소'}, {label: '영구 삭제', value: true, kind: 'danger'}]}))) return;
    await dbDel(m.id); window.onMapDeleted?.(m.id); showHome(); return;
  }
  const c = e.target.closest('.card'); if (c && !c.classList.contains('trashed')) location.hash = 'm-' + c.dataset.id;
});
function newMapObj() {
  const id = uid(), rid = uid();
  return {id, name: '', named: false, created: Date.now(), updated: Date.now(), root: rid, auto: true,
    nodes: {[rid]: {id: rid, p: null, x: 0, y: 0, t: '', o: 0}}, ink: [], view: null, th: 'mind'}; // v3.16 새 지도 기본 테마 = 모던
}
$('newMap').onclick = async () => {
  const m = newMapObj(); await dbPut(m); window.onMapSaved?.();
  pendingEdit = m.root; location.hash = 'm-' + m.id;
};
$('importBtn').onclick = () => $('importFile').click();
$('importFile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const j = JSON.parse(await f.text());
    const list = (Array.isArray(j) ? j : j?.mindmaps || [j]).filter(m => m && typeof m.nodes === 'object' && m.nodes[m.root]);
    if (!list.length) throw new Error('마인드맵 파일이 아닙니다');
    // v3.25 A17: 이미 있는 지도와 겹치면 항목마다 [둘 다 유지]·[바꾸기]·[건너뛰기]. 기본 선택 없음, 안 고르면 건너뜀
    const olds = new Map(); for (const m of list) { const o = m.id && await dbGet(m.id); if (o && !o.trash) olds.set(m, o); }
    const pick = olds.size ? await importConflicts(olds, list.filter(m => !olds.has(m))) : new Map();
    if (!pick) return;
    let n = 0, skip = 0; const undo = []; // v3.77 14번: 불러온 뒤 30초 동안 되돌리기
    for (const m of list) {
      const how = olds.has(m) ? pick.get(m) : 'new';
      if (!how || how === 'skip') { skip++; continue; }
      const old = how === 'replace' ? olds.get(m) : null;
      if (how === 'keep' || (how === 'new' && m.id && await dbGet(m.id))) { // 둘 다 유지: 이름 뒤에 '(백업 12/2)'
        const d = new Date(m.updated || Date.now()); m.id = uid();
        if (how === 'keep') { m.name = `${titleOf(m)} (백업 ${d.getMonth() + 1}/${d.getDate()})`; m.named = true; } }
      if (!m.id) m.id = uid();
      m.updated = how === 'replace' ? Date.now() : (m.updated || Date.now()); m.ink ||= []; m.view = null; delete m.trash;
      await dbPut(m); n++; undo.push({id: m.id, old});
    }
    window.onMapSaved?.(); showHome();
    const msg = `${n}개를 가져왔어요` + (skip ? ` · ${skip}개 건너뜀` : '');
    if (n && window.notice) window.notice(1, msg, {secs: 30, action: '되돌리기', onAction: async () => {
      for (const u of undo) { if (u.old) await dbPut(u.old); else { await dbDel(u.id); window.onMapDeleted?.(u.id); } }
      window.onMapSaved?.(); showHome(); toast('가져오기를 되돌렸어요'); }});
    else toast(msg);
  } catch (err) { askDlg({title: '가져오기 실패', msg: err.message}); }
};

function importConflicts(olds, fresh = []) {
  return new Promise(res => {
    const d = document.createElement('dialog'); d.className = 'askDlg impDlg';
    const cnt = m => Math.max(0, Object.keys(m.nodes || {}).length - 1);
    // v3.77 14번: 두 열 비교(수정 날짜·노드 수), 새로운 쪽 굵게
    const col = (lab, x, newer) => `<div class="impCol${newer ? ' newer' : ''}"><em>${lab}</em><span>${fmtDate(x.updated || 0)}</span><span>주제 ${cnt(x)}개</span></div>`;
    const rows = [...olds].map(([m, o], i) => `<div class="impRow"><b>${esc(titleOf(m))}</b><div class="impCmp">${col('백업 파일', m, (m.updated || 0) > (o.updated || 0))}${col('이 기기', o, (o.updated || 0) > (m.updated || 0))}</div>
      <div class="impSeg" role="radiogroup">${[['keep', '둘 다 유지'], ['replace', '바꾸기'], ['skip', '건너뛰기']].map(([k, l]) => `<label><input type="radio" name="imp${i}" value="${k}"><span>${l}</span></label>`).join('')}</div>
      ${(m.updated || 0) < (o.updated || 0) ? '<p class="impWarn">지금 것이 더 최신이에요. [바꾸기]를 고르면 더 최근 내용이 사라져요.</p>' : ''}</div>`).join('');
    const freshBox = fresh.length ? `<div class="impFresh"><b>새 지도 ${fresh.length}개</b><small>${fresh.slice(0, 5).map(m => esc(titleOf(m))).join(' · ')}${fresh.length > 5 ? ' …' : ''} · 그대로 추가돼요</small></div>` : '';
    d.innerHTML = `<h3>이미 있는 지도 ${olds.size}개</h3><p>지도마다 어떻게 할지 골라 주세요. 고르지 않은 지도는 건너뜁니다.</p><div class="impList">${freshBox}${rows}</div>
      <div class="askBtns"><button data-x="0">취소</button><button data-x="1" class="pri">가져오기</button></div>`;
    document.body.appendChild(d); d.showModal(); d.addEventListener('keydown', e => e.stopPropagation());
    const done = v => { d.close(); d.remove(); res(v); };
    d.addEventListener('cancel', () => done(null));
    d.querySelector('.askBtns').onclick = e => { const b = e.target.closest('[data-x]'); if (!b) return;
      if (b.dataset.x !== '1') return done(null);
      const out = new Map(); [...olds.keys()].forEach((m, i) => out.set(m, d.querySelector(`input[name="imp${i}"]:checked`)?.value || 'skip')); done(out); };
  });
}

/* ================= 라우팅 ================= */
async function route() {
  const h = location.hash.slice(1);
  if (h.startsWith('m-')) { const m = await dbGet(h.slice(2)); if (m && !m.trash) return openMap(m); }
  showHome();
}
window.addEventListener('hashchange', route);
$('back').onclick = () => { location.hash = ''; };

function openMap(m) {
  finishEdit(true);
  for (const n of Object.values(m.nodes)) if (n.p && !m.nodes[n.p]) n.p = null; // 끊긴 연결 정리
  ensureBoard(m); connectFrom = null;
  { const used = new Set(Object.values(m.items).map(i => i.img)); for (const k of Object.keys(m.imgs)) if (!used.has(k)) delete m.imgs[k]; } // 안 쓰는 사진 정리
  cur = m; sel = null; undoS = []; redoS = []; setMode('edit', true);
  $('home').hidden = true; $('editor').hidden = false; $('moreMenu').hidden = true; $('colorFly').hidden = true;
  for (const el of els.values()) el.remove(); els.clear(); sz.clear();
  for (const el of ielS.values()) el.remove(); ielS.clear();
  render(); updateUndo();
  if (m.view) { view = {...m.view}; applyView(); if (!rootOnScreen()) fit(); } else fit(); // 다른 크기 화면에서 저장한 보기라 중심 주제가 화면 밖이면 전체 맞춤
  if (pendingEdit && m.nodes[pendingEdit]) { sel = pendingEdit; render(); startEdit(pendingEdit, false); }
  pendingEdit = null;
}

/* ================= 트리 계산 ================= */
function index() {
  const M = new Map();
  for (const n of Object.values(cur.nodes)) if (n.p) { if (!M.has(n.p)) M.set(n.p, []); M.get(n.p).push(n); }
  for (const a of M.values()) a.sort((x, y) => x.o - y.o);
  return M;
}
const tops = () => Object.values(cur.nodes).filter(n => !n.p).sort((a, b) => (a.id === cur.root ? -1 : b.id === cur.root ? 1 : 0));
// 테마(theme.js)가 있으면 그 색을 씀
const PAL = () => window.themePal?.() || BR;
const ROOTC = () => window.themeRoot?.() || '#2b2f36';
// 중심 주제에 고를 수 있는 색: 진한 색 몇 가지 + 흰색·노랑 + 테마 가지 색
const ROOT_COLS = () => [...new Set(['#2b2f36', '#1b2f4a', '#3d405b', '#5b3a29', '#ffffff', '#fff3a3', ...PAL()])];
function info() {
  const I = new Map();
  const walk = (id, d, col, side, hid) => {
    const n = cur.nodes[id], c = n.c || col;
    I.set(id, {d, col: c, side, hid});
    (CH.get(id) || []).forEach((k, i) => walk(k.id, d + 1, d === 0 ? PAL()[i % PAL().length] : c, d === 0 ? (cur.auto && layOf() !== 'lr' ? 1 : (k.s || 1)) : side, hid || !!n.f));
  };
  let fi = 0;
  for (const t of tops()) {
    if (t.id === cur.root) walk(t.id, 0, ROOTC(), 1, false);
    else walk(t.id, 1, PAL()[(fi++ + 3) % PAL().length], 1, false); // 따로 떨어진 주제
  }
  return I;
}
function subtree(id) {
  const M = index(), out = [];
  const go = i => { out.push(i); (M.get(i) || []).forEach(k => go(k.id)); };
  go(id); return out;
}
const nextOrder = pid => Math.max(-1, ...(index().get(pid) || []).map(k => k.o)) + 1;

/* ================= 그리기 ================= */
function render() {
  if (!cur) return;
  CH = index(); INF = info();
  syncEls(); measure();
  if (cur.auto) layoutAll();
  position(); drawLinks(); drawInk(); renderBoard(); updateBars();
  $('mapTitle').textContent = titleOf(cur);
  { const r = cur.nodes[cur.root]; $('mapTitle').classList.toggle('untitled', !cur.named && !(r?.t || '').trim() && !r?.ink); } // v3.25 M8
  updateFirstHint();
}
// v3.25 M8 빈 맵 첫 화면: 주제가 하나뿐일 때만 한 줄 안내 (가지가 생기면 사라짐)
function updateFirstHint() {
  let h = $('firstHint');
  const show = !!cur && Object.keys(cur.nodes).length === 1 && !(cur.ink || []).length && !Object.keys(cur.items || {}).length;
  if (!h) { if (!show) return; h = document.createElement('div'); h.id = 'firstHint'; h.setAttribute('role', 'status');
    h.innerHTML = matchMedia('(pointer:coarse)').matches ? '주제를 쓰고 <b>하위 주제</b> 버튼으로 가지를 늘려요' : '<b>Enter</b> 쓰기 끝 · <b>Tab</b> 하위 가지 · <b>Shift+Tab</b> 같은 단계'; $('editor').appendChild(h); }
  h.hidden = !show;
}
function syncEls() {
  const layer = $('nodes'), seen = new Set();
  for (const n of Object.values(cur.nodes)) {
    const inf = INF.get(n.id); if (!inf) continue;
    seen.add(n.id);
    let el = els.get(n.id);
    if (!el) {
      el = document.createElement('div'); el.dataset.id = n.id;
      el.innerHTML = '<div class="tx"></div><div class="ik"></div><button class="fold" tabindex="-1"></button><div class="rsz" title="크기 조절 (두 번 누르면 원래 크기)"></div>';
      layer.appendChild(el); els.set(n.id, el);
    }
    el.hidden = inf.hid;
    const nk = CH.get(n.id)?.length || 0;
    const cls = 'node d' + Math.min(inf.d, 3) + ' sh-' + shapeOf(n) + (sel === n.id ? ' sel' : '') + (editing === n.id ? ' editing' : '') + (inf.side < 0 ? ' left' : '');
    if (el.className !== cls) el.className = cls;
    const wv = n.w ? n.w + 'px' : '', hv = n.h ? n.h + 'px' : '';
    if (el.style.width !== wv) { el.style.width = wv; el.style.maxWidth = n.w ? 'none' : ''; }
    if (el.style.minHeight !== hv) el.style.minHeight = hv;
    const fw = weightOf(n), fwv = fw === 'auto' ? '' : fw;
    if (el.style.fontWeight !== fwv) el.style.fontWeight = fwv;
    const fz = fsizeOf(n), fzv = fz === 'auto' ? '' : fz + 'px';
    if (el.style.fontSize !== fzv) el.style.fontSize = fzv;
    el.style.setProperty('--c', inf.col);
    if (inf.d === 0 && n.c) { el.style.setProperty('--rc', n.c); el.style.setProperty('--rtx', inkOn(n.c)); } // 중심 주제 색 직접 고름
    else if (el.style.getPropertyValue('--rc')) { el.style.removeProperty('--rc'); el.style.removeProperty('--rtx'); }
    const NB = window.themeBase?.() || '#ffffff';
    el.style.setProperty('--bd', mixHex(inf.col, NB, 0.5));
    el.style.setProperty('--bg1', mixHex(inf.col, NB, 0.12));
    el.style.setProperty('--bg2', mixHex(inf.col, NB, 0.3));
    const tx = el.children[0];
    if (editing !== n.id) { const t = n.t || ''; if (tx.textContent !== t) tx.textContent = t; tx.classList.toggle('ph', !t && !n.ink); }
    const ik = el.children[1], key = n.ink ? String(n.ink.v) : '';
    if (ik.dataset.v !== key) { ik.dataset.v = key; ik.innerHTML = n.ink ? inkSVG(n.ink) : ''; }
    const fb = el.children[2]; fb.hidden = !(n.f && nk); fb.textContent = nk;
  }
  for (const [id, el] of els) if (!seen.has(id)) { el.remove(); els.delete(id); sz.delete(id); }
}
function measure(only) {
  for (const [id, el] of els) { if (only && id !== only) continue; if (!el.hidden) sz.set(id, {w: el.offsetWidth, h: el.offsetHeight}); }
}
function position() {
  for (const [id, el] of els) {
    const n = cur.nodes[id], s = sz.get(id); if (!n || !s || el.hidden) continue;
    el.style.transform = `translate(${r1(n.x - s.w / 2)}px,${r1(n.y - s.h / 2)}px)`;
  }
}
/* 자동 정렬
   - 상위 주제는 하위 주제들(첫째~마지막)의 한가운데에 놓임
   - 형제 사이 간격은 그 아래 단계가 깊을수록 넓어짐 (가지 묶음이 서로 붙어 보이지 않게)
   각 주제 묶음을 '자기 위치 기준 위·아래(또는 좌·우) 범위'로 계산해 쌓음 */
const VSTEP = 10, VMAXD = 6; // 단계 하나마다 더 벌릴 간격 · 최대 단계 수
function layoutKit(kidsOf, sizeOf, base) {
  const D = new Map(), E = new Map(), REL = new Map();
  const depth = id => { // 보이는 하위 단계 수 (잎 = 0)
    if (D.has(id)) return D.get(id);
    const ks = kidsOf(cur.nodes[id]); const d = ks.length ? 1 + Math.max(...ks.map(k => depth(k.id))) : 0;
    D.set(id, d); return d;
  };
  const gap = (a, b) => base + VSTEP * Math.min(VMAXD, Math.max(depth(a.id), depth(b.id)));
  // ks를 쌓아 부모 기준 상대 위치(REL)를 정하고, 부모 크기 half와 합친 범위 [lo, hi] 를 돌려줌
  const stack = (ks, half) => {
    if (!ks.length) return [-half, half];
    const off = []; let end = 0;
    ks.forEach((k, i) => { const e = ext(k.id); const o = i ? end + gap(ks[i - 1], k) - e[0] : -e[0]; off.push(o); end = o + e[1]; });
    const mid = (off[0] + off[off.length - 1]) / 2; // 첫째와 마지막 하위의 한가운데
    let lo = -half, hi = half;
    ks.forEach((k, i) => { const r = off[i] - mid, e = ext(k.id); REL.set(k.id, r); lo = Math.min(lo, r + e[0]); hi = Math.max(hi, r + e[1]); });
    return [lo, hi];
  };
  const ext = id => {
    if (E.has(id)) return E.get(id);
    const e = stack(kidsOf(cur.nodes[id]), sizeOf(id) / 2); E.set(id, e); return e;
  };
  return {stack, ext, rel: id => REL.get(id) || 0};
}
function layoutAll() {
  const kidsOf = n => n.f ? [] : (CH.get(n.id) || []);
  LAYM = new Map(); LAYDECO = [];
  if (layOf() === 'down') return layoutDown(kidsOf);
  if (layOf() === 'tree') return layoutTree(kidsOf);
  if (layOf() === 'tl') return layoutTL(kidsOf);
  if (layOf() === 'fish') return layoutFish(kidsOf);
  const S = id => sz.get(id) || {w: 80, h: 32};
  const L = layoutKit(kidsOf, id => S(id).h, VG);
  const place = (id, ks, side) => {
    const n = cur.nodes[id], s = S(id);
    for (const k of ks) {
      k.y = r1(n.y + L.rel(k.id)); k.x = r1(n.x + side * (s.w / 2 + gapFor(k) + S(k.id).w / 2));
      place(k.id, kidsOf(k), side);
    }
  };
  for (const t of tops()) {
    const ks = kidsOf(t);
    if (t.id === cur.root && layOf() === 'lr') {
      const R = ks.filter(k => (k.s || 1) > 0), Lf = ks.filter(k => (k.s || 1) < 0);
      L.stack(R, S(t.id).h / 2); place(t.id, R, 1);
      L.stack(Lf, S(t.id).h / 2); place(t.id, Lf, -1);
    } else { L.ext(t.id); place(t.id, ks, 1); }
  }
}
/* 지도 배치 방식: lr(양쪽, 기본) · right(오른쪽으로만) · down(아래로, 조직도) */
const layOf = () => cur?.ly || 'lr';
const DG = 26, DV = 54; // 아래로 배치: 옆 간격 · 단계 간격
function layoutDown(kidsOf) {
  const S = id => sz.get(id) || {w: 80, h: 32};
  const L = layoutKit(kidsOf, id => S(id).w, DG);
  const place = id => {
    const n = cur.nodes[id], s = S(id);
    for (const k of kidsOf(n)) {
      k.x = r1(n.x + L.rel(k.id)); k.y = r1(n.y + s.h / 2 + gapFor(k, DV) + S(k.id).h / 2);
      place(k.id);
    }
  };
  for (const t of tops()) { L.ext(t.id); place(t.id); }
}
/* 새 배치 (스마트아트 참고): tree(트리 표) · tl(타임라인) · fish(피시본)
   LAYM: 주제마다 연결선을 어떻게 그릴지 · LAYDECO: 축·등뼈·표 칸처럼 주제 사이 선 말고 따로 그릴 것 (drawLinks가 함께 그림) */
let LAYM = new Map(), LAYDECO = [];
const NEWLAYS = ['tree', 'tl', 'fish'];
const LS = id => sz.get(id) || {w: 80, h: 32};
const dateKey = n => n.ds || n.de || '';
const mdS = s => s ? `${+s.slice(5, 7)}/${+s.slice(8, 10)}` : '';
const escT = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
// 트리 표: 중심 주제 아래로 한 줄에 주제 하나씩 들여쓰고, 일정·완료가 있으면 오른쪽에 칸
function layoutTree(kidsOf) {
  for (const t of tops()) {
    const ts = LS(t.id), x0 = t.x - ts.w / 2, rows = [];
    let y = t.y + ts.h / 2 + 12;
    const go = (n, dp) => { let prev = null; for (const k of kidsOf(n)) { const s = LS(k.id); k.x = r1(x0 + 28 * dp + s.w / 2); k.y = r1(y + s.h / 2); y += s.h + 8; LAYM.set(k.id, {k: 'tree', y0: prev ? prev.y : null}); rows.push(k); prev = k; go(k, dp + 1); } };   // y0: 바로 앞 형제 높이 — 세로선을 거기서부터 그려 형제 선이 겹치지 않게
    go(t, 1);
    if (!rows.some(k => k.ds || k.de || k.dd)) continue;
    const cx = Math.max(...rows.map(k => k.x + LS(k.id).w / 2), t.x + ts.w / 2) + 40, f = r1;
    LAYDECO.push(`<text x="${f(cx)}" y="${f(t.y + 4)}" class="lyhd">일정</text><text x="${f(cx + 120)}" y="${f(t.y + 4)}" class="lyhd">완료</text>`);
    for (const k of rows) {
      const s = LS(k.id), dt = k.ds && k.de && k.de !== k.ds ? `${mdS(k.ds)} ~ ${mdS(k.de)}` : k.de ? `~ ${mdS(k.de)}` : mdS(k.ds);
      LAYDECO.push(`<path class="lyrule" d="M${f(x0)} ${f(k.y + s.h / 2 + 4)}H${f(cx + 150)}"/>`
        + (dt ? `<text x="${f(cx)}" y="${f(k.y + 4)}" class="lytx">${escT(dt)}${k.dt ? ' ' + escT(k.dt) : ''}</text>` : '')
        + (k.dd ? `<text x="${f(cx + 124)}" y="${f(k.y + 5)}" class="lyok">✓</text>` : ''));
    }
  }
}
// 타임라인: 중심 주제 오른쪽으로 가로 축, 큰 가지는 축 위·아래로 번갈아, 그 아래 주제는 가지에서 멀어지는 쪽으로 목록. 일정이 있으면 날짜 순
function layoutTL(kidsOf) {
  for (const t of tops()) {
    const ts = LS(t.id), ay = t.y, f = r1;
    const ks = kidsOf(t).map((k, i) => [k, i]).sort((A, B) => (dateKey(A[0]) || '9').localeCompare(dateKey(B[0]) || '9') || A[1] - B[1]).map(v => v[0]);
    let x = t.x + ts.w / 2 + 46; const dots = [];
    ks.forEach((k, i) => {
      const up = i % 2 === 0, sg = up ? -1 : 1, col = [];
      const go = (n, dp) => { for (const c of kidsOf(n)) { col.push([c, dp]); go(c, dp + 1); } }; go(k, 1);
      const ks0 = LS(k.id); let w = ks0.w; for (const [c, dp] of col) w = Math.max(w, 20 * dp + LS(c.id).w);
      const left = x, ax = r1(left + Math.min(ks0.w / 2, 18));
      k.x = r1(left + ks0.w / 2); k.y = r1(ay + sg * (34 + ks0.h / 2));
      LAYM.set(k.id, {k: 'tl1', ax, ay});
      let yy = up ? k.y - ks0.h / 2 - 10 : k.y + ks0.h / 2 + 10;
      for (const [c, dp] of col) { const s = LS(c.id); c.x = r1(left + 20 * dp + s.w / 2); c.y = r1(up ? yy - s.h / 2 : yy + s.h / 2); yy += sg * (s.h + 8); LAYM.set(c.id, {k: 'tlc', up}); }
      dots.push([ax, dateKey(k)]);
      x += w + 34;
    });
    const col = ROOTC(), x1 = t.x + ts.w / 2, x2 = Math.max(x - 10, x1 + 60);
    LAYDECO.push(`<path class="lyaxis" d="M${f(x1)} ${f(ay)}H${f(x2)}" stroke="${col}"/><path d="M${f(x2 + 9)} ${f(ay)}L${f(x2 - 3)} ${f(ay - 6)}L${f(x2 - 3)} ${f(ay + 6)}Z" fill="${col}"/>`
      + dots.map(([dx, dk], i) => `<circle cx="${dx}" cy="${f(ay)}" r="5" fill="#fff" stroke="${col}" stroke-width="2.5"/>` + (dk ? `<text x="${f(dx + 9)}" y="${f(ay + (i % 2 === 0 ? 18 : -9))}" class="lytx">${mdS(dk)}</text>` : '')).join(''));
  }
}
// 피시본: 중심 주제가 오른쪽 머리, 왼쪽으로 등뼈. 큰 가지는 위·아래 번갈아 비스듬한 뼈 끝에, 그 아래 주제는 뼈에 가로로 붙음
const FB_SLOPE = 0.55;
function layoutFish(kidsOf) {
  for (const t of tops()) {
    const ts = LS(t.id), sy = t.y, f = r1, ks = kidsOf(t);
    let sx = t.x - ts.w / 2 - 56;
    for (let j = 0; j < ks.length; j += 2) {
      let pw = 0;
      [ks[j], ks[j + 1]].forEach((k, ii) => {
        if (!k) return;
        const sg = ii === 0 ? -1 : 1, rows = [];
        const go = (n, dp) => { for (const c of kidsOf(n)) { rows.push([c, dp]); go(c, dp + 1); } }; go(k, 1);
        let dist = 26;
        for (const [c, dp] of rows) {
          const s = LS(c.id), mid = dist + s.h / 2, bx = sx - FB_SLOPE * mid;
          c.x = r1(bx - 12 - 18 * (dp - 1) - s.w / 2); c.y = r1(sy + sg * mid);
          LAYM.set(c.id, dp === 1 ? {k: 'fb2', bx: r1(bx)} : {k: 'fbc', sg});
          dist += s.h + 10; pw = Math.max(pw, sx - (c.x - s.w / 2));
        }
        const s1 = LS(k.id), kd = dist + 8 + s1.h / 2;
        k.x = r1(sx - FB_SLOPE * kd); k.y = r1(sy + sg * kd);
        LAYM.set(k.id, {k: 'fb1', sx: r1(sx), sy, sg, h: s1.h});
        pw = Math.max(pw, sx - (k.x - s1.w / 2));
      });
      sx -= pw + 30;
    }
    const col = ROOTC();
    LAYDECO.push(`<path class="lyaxis" d="M${f(sx + 20)} ${f(sy)}H${f(t.x - ts.w / 2)}" stroke="${col}"/><path d="M${f(sx + 20)} ${f(sy)}l-14 -10M${f(sx + 20)} ${f(sy)}l-14 10" class="lyaxis" stroke="${col}"/>`);
  }
}
function layLink(n, m, p, ps, cs) {
  const f = r1;
  if (m.k === 'tree') { const x1 = p.x - ps.w / 2 + 14, y1 = m.y0 != null ? m.y0 : p.y + ps.h / 2, x2 = n.x - cs.w / 2, y2 = n.y; return {d: `M${f(x1)} ${f(y1)}V${f(y2 - 6)}Q${f(x1)} ${f(y2)} ${f(x1 + 6)} ${f(y2)}H${f(x2)}`, heads: []}; }
  if (m.k === 'tl1') { const y2 = n.y + (n.y < m.ay ? cs.h / 2 : -cs.h / 2); return {d: `M${f(m.ax)} ${f(m.ay)}V${f(y2)}`, heads: []}; }
  if (m.k === 'tlc') { const x1 = p.x - ps.w / 2 + 10, y1 = p.y + (m.up ? -ps.h / 2 : ps.h / 2), x2 = n.x - cs.w / 2; return {d: `M${f(x1)} ${f(y1)}V${f(n.y)}H${f(x2)}`, heads: []}; }
  if (m.k === 'fb1') { const e = Math.abs(n.y - m.sy) - m.h / 2; return {d: `M${f(m.sx)} ${f(m.sy)}L${f(m.sx - FB_SLOPE * e)} ${f(m.sy + m.sg * e)}`, heads: []}; }
  if (m.k === 'fb2') return {d: `M${f(n.x + cs.w / 2)} ${f(n.y)}H${f(m.bx)}`, heads: []};
  const x1 = p.x - ps.w / 2 + 10, y1 = p.y + m.sg * ps.h / 2;   // fbc: 바로 위(뼈 쪽) 주제에서
  return {d: `M${f(x1)} ${f(y1)}V${f(n.y)}H${f(n.x + cs.w / 2)}`, heads: []};
}
/* 박스 모양 · 연결선 종류 */
const SHAPES = [['round', '둥근 사각'], ['fill', '색만 채움'], ['rect', '사각'], ['pill', '알약'], ['ellipse', '타원'], ['underline', '밑줄'], ['none', '글자만']];
const LINES = [['curve', '곡선'], ['straight', '직선'], ['elbow', '꺾은선'], ['dash', '점선']];
const shapeOf = n => n.sh || cur.st?.sh || window.themeShape?.(n) || 'round';
const lineOf = n => n.ln || cur.st?.ln || window.themeLine?.(n) || 'curve';
const WIDTHS = [['auto', '자동'], ['1.5', '얇게'], ['3', '보통'], ['5', '굵게'], ['8', '아주 굵게']];
const ARROWS = [['none', '없음'], ['end', '끝'], ['start', '시작'], ['both', '양쪽']];
const widthOf = n => n.lw || cur.st?.lw || 'auto';
// 글자 굵기 ('auto' = 단계·테마 기본: 중심·첫 가지 굵게, 나머지 보통)
const WEIGHTS = [['auto', '자동'], ['300', '얇게'], ['400', '보통'], ['500', '중간'], ['700', '굵게'], ['900', '아주 굵게']];
const weightOf = n => n.fw || cur.st?.fw || 'auto';
// 글자 크기 (px, 'auto' = 단계 기본: 중심 22 · 첫 가지 17 · 그 아래 15 · 넷째 단계부터 14)
const FSIZES = [12, 14, 15, 16, 18, 20, 24, 28, 32, 40, 48];
const fsizeOf = n => n.fs || cur.st?.fs || 'auto';
const arrowOf = n => n.ar || cur.st?.ar || 'none';
// 화살표·굵은 선이면 박스 사이를 넓혀 촉이 보이게 함
function gapFor(n, base = HG) {
  const a = arrowOf(n); if (a === 'none') return base;
  const L = 5 + linkW(n, INF.get(n.id)?.d || 2) * 2.6;
  return base + L * (a === 'both' ? 2 : 1);
}
function linkW(n, d) { const v = widthOf(n); return v === 'auto' ? (d === 1 ? 4 : d === 2 ? 2.6 : 1.8) : +v; }
// 연결선 모양과 화살촉. 화살표가 있는 끝은 선을 조금 줄여 촉 밖으로 삐져나오지 않게 함
function linkGeo(n, w) {
  const p = cur.nodes[n.p], ps = sz.get(p.id), cs = sz.get(n.id);
  const side = Math.sign(n.x - p.x) || 1;
  // 밑줄 모양은 박스 아래 모서리에서 이어짐
  const ay = (m, s) => shapeOf(m) === 'underline' ? m.y + s.h / 2 : m.y;
  // 아래로 배치(자동 정렬일 때): 부모 아래 가운데 → 자식 위 가운데
  if (cur.auto && layOf() === 'down') return linkGeoDown(n, w, p, ps, cs);
  if (cur.auto && LAYM.has(n.id)) return layLink(n, LAYM.get(n.id), p, ps, cs);
  let x1 = p.x + side * ps.w / 2, y1 = ay(p, ps), x2 = n.x - side * cs.w / 2, y2 = ay(n, cs);
  if (!p.p && cur.th === 'mind' && shapeOf(p) !== 'underline') { const s = ps.h * 0.28; y1 = p.y + Math.max(-s, Math.min(s, (n.y - p.y) * 0.18)); x1 -= side * 3; } // 중심 카드: 한 점에 몰리지 않게 높이 안에서 나눠 출발
  const mx = (x1 + x2) / 2, t = lineOf(n), ar = arrowOf(n), f = r1;
  const L = 5 + w * 2.6, Hh = 3 + w * 1.6;
  let dE = [side, 0], dS = [-side, 0];
  if (t === 'straight') { const len = Math.hypot(x2 - x1, y2 - y1) || 1; dE = [(x2 - x1) / len, (y2 - y1) / len]; dS = [-dE[0], -dE[1]]; }
  const heads = [];
  const head = (tx, ty, d) => `M${f(tx)} ${f(ty)}L${f(tx - d[0] * L - d[1] * Hh)} ${f(ty - d[1] * L + d[0] * Hh)}L${f(tx - d[0] * L + d[1] * Hh)} ${f(ty - d[1] * L - d[0] * Hh)}Z`;
  const trimMax = t === 'straight' ? L : Math.max(0, Math.abs(x2 - mx) - 2);
  if (ar === 'end' || ar === 'both') { heads.push(head(x2, y2, dE)); const k = Math.min(L * 0.8, trimMax); x2 -= dE[0] * k; y2 -= dE[1] * k; }
  if (ar === 'start' || ar === 'both') { heads.push(head(x1, y1, dS)); const k = Math.min(L * 0.8, trimMax); x1 -= dS[0] * k; y1 -= dS[1] * k; }
  let d;
  if (t === 'straight') d = `M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`;
  else if (t === 'elbow') {
    const dy = y2 - y1, sy = Math.sign(dy), r = Math.min(10, Math.abs(dy) / 2, Math.abs(mx - x1));
    d = (!sy || r < 1) ? `M${f(x1)} ${f(y1)}H${f(mx)}V${f(y2)}H${f(x2)}`
      : `M${f(x1)} ${f(y1)}H${f(mx - side * r)}Q${f(mx)} ${f(y1)} ${f(mx)} ${f(y1 + sy * r)}V${f(y2 - sy * r)}Q${f(mx)} ${f(y2)} ${f(mx + side * r)} ${f(y2)}H${f(x2)}`;
  } else d = `M${f(x1)} ${f(y1)}C${f(mx)} ${f(y1)} ${f(mx)} ${f(y2)} ${f(x2)} ${f(y2)}`;
  return {d, heads};
}
function linkGeoDown(n, w, p, ps, cs) {
  let x1 = p.x, y1 = p.y + ps.h / 2, x2 = n.x, y2 = n.y - cs.h / 2;
  const t = lineOf(n), ar = arrowOf(n), f = r1, L = 5 + w * 2.6, Hh = 3 + w * 1.6;
  let dE = [0, 1], dS = [0, -1];
  if (t === 'straight') { const len = Math.hypot(x2 - x1, y2 - y1) || 1; dE = [(x2 - x1) / len, (y2 - y1) / len]; dS = [-dE[0], -dE[1]]; }
  const head = (tx, ty, d) => `M${f(tx)} ${f(ty)}L${f(tx - d[0] * L - d[1] * Hh)} ${f(ty - d[1] * L + d[0] * Hh)}L${f(tx - d[0] * L + d[1] * Hh)} ${f(ty - d[1] * L - d[0] * Hh)}Z`;
  const heads = [], my0 = (y1 + y2) / 2, trim = Math.max(0, Math.abs(y2 - my0) - 2);
  if (ar === 'end' || ar === 'both') { heads.push(head(x2, y2, dE)); const k = Math.min(L * 0.8, t === 'straight' ? L : trim); x2 -= dE[0] * k; y2 -= dE[1] * k; }
  if (ar === 'start' || ar === 'both') { heads.push(head(x1, y1, dS)); const k = Math.min(L * 0.8, t === 'straight' ? L : trim); x1 -= dS[0] * k; y1 -= dS[1] * k; }
  const my = (y1 + y2) / 2;
  let d;
  if (t === 'straight') d = `M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`;
  else if (t === 'elbow') {
    const dx = x2 - x1, sx = Math.sign(dx), r = Math.min(10, Math.abs(dx) / 2, Math.abs(my - y1));
    d = (!sx || r < 1) ? `M${f(x1)} ${f(y1)}V${f(my)}H${f(x2)}V${f(y2)}`
      : `M${f(x1)} ${f(y1)}V${f(my - r)}Q${f(x1)} ${f(my)} ${f(x1 + sx * r)} ${f(my)}H${f(x2 - sx * r)}Q${f(x2)} ${f(my)} ${f(x2)} ${f(my + r)}V${f(y2)}`;
  } else d = `M${f(x1)} ${f(y1)}C${f(x1)} ${f(my)} ${f(x2)} ${f(my)} ${f(x2)} ${f(y2)}`;
  return {d, heads};
}
function drawLinks() {
  const out = [];
  for (const n of Object.values(cur.nodes)) {
    if (!n.p) continue;
    const inf = INF.get(n.id); if (!inf || inf.hid || !sz.get(n.id) || !sz.get(n.p)) continue;
    const w = linkW(n, inf.d), g = linkGeo(n, w), lc = n.lc || inf.col; // n.lc: 이 주제로 들어오는 선 색만 따로
    const tp = !(cur.auto && LAYM.has(n.id)) && window.taperPath?.(n, w, g.d); // 가지가 끝으로 갈수록 가늘어짐 (테마) — 새 배치는 곧은 선이라 제외
    if (tp) { out.push(`<path class="ln tp" data-n="${n.id}" d="${tp}" fill="${lc}" style="fill:${lc}"/>`); continue; }
    out.push(`<path class="ln" data-n="${n.id}" d="${g.d}" stroke="${lc}" stroke-width="${w}"${lineOf(n) === 'dash' ? ` stroke-dasharray="${r1(w * 2)} ${r1(w * 2.2)}"` : ''}/>`);
    for (const h of g.heads) out.push(`<path class="ar" data-n="${n.id}" d="${h}" fill="${lc}" stroke="${lc}" stroke-width="1" stroke-linejoin="round"/>`);
  }
  if (cur.auto && NEWLAYS.includes(layOf())) out.unshift(...LAYDECO);
  $('links').innerHTML = out.join('');
  drawEdges(); // 주제에 이어진 연결선도 함께 갱신
}

/* ---------- 펜 획 → 굵기가 변하는 외곽선 ---------- */
/* 필기 설정 (펜슬 다이어리와 같은 방식·같은 기본값)
   smooth: 떨림 보정 0~3 · corner: 모서리 살리기 · press: 압력 감도 · taper: 획 끝 가늘게 · minW: 최소 굵기 배율 */
const INK_DEF = {smooth: 1, corner: true, press: 'normal', taper: false, minW: 1};
let INK = {...INK_DEF, ...(ls.get('ink') || {})};
const PRESS_G = {soft: 0.6, normal: 1, strong: 1.7};
const PEN_KINDS = [['ball', '볼펜'], ['fountain', '만년필'], ['pencil', '연필'], ['marker', '마커']];
const penKindProp = () => pen.k && pen.k !== 'ball' && pen.t !== 'hl' ? {t: pen.k} : {};
// 압력(0~1) → [굵기, 진하기]
function penWA(s, p) {
  const b = s.w * 1.1;
  if (s.h) return [s.w * 3, 0.35];                           // 형광펜: 일정한 굵기, 반투명
  switch (s.t) {
    case 'fountain': return [b * (0.2 + 1.6 * p), 1];         // 만년필: 압력에 민감
    case 'pencil': return [b * (0.5 + 0.5 * p), 0.3 + 0.55 * p]; // 연필: 압력에 따라 진하기
    case 'marker': return [b * 1.6, 1];                       // 마커: 일정한 굵기
    default: return [b * (0.5 + 0.6 * p), 1];                 // 볼펜
  }
}
const strokeAlpha = s => {
  if (s.h) return 0.35; if (s.t !== 'pencil') return 1;
  const P = s.p; let a = 0, n = 0; for (let i = 2; i < P.length; i += 3) { a += penWA(s, (P[i] ?? 50) / 100)[1]; n++; } return n ? Math.round(a / n * 100) / 100 : 1;
};
function strokePath(s, m = 1, jit = 0) {   // m: 굵기 배율, jit: 가장자리 흔들림(연필) — 점 번호로 정해져 다시 그려도 같은 모양
  const P = s.p, n = P.length / 3, f = v => Math.round(v * 10) / 10;
  const X = new Float64Array(n), Y = new Float64Array(n), Pr = new Float64Array(n);
  for (let i = 0; i < n; i++) { X[i] = P[i * 3]; Y[i] = P[i * 3 + 1]; Pr[i] = P[i * 3 + 2] ?? 50; }
  const passes = n >= 3 ? INK.smooth : 0;
  for (let pass = 0; pass < passes; pass++) {                 // 위치 다듬기 (양끝 고정, 꺾이는 모서리는 그대로)
    let px = X[0], py = Y[0];
    for (let i = 1; i < n - 1; i++) {
      const cx = X[i], cy = Y[i];
      if (INK.corner) {
        const ax = cx - px, ay = cy - py, bx = X[i + 1] - cx, by = Y[i + 1] - cy, la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
        if (la > 0.5 && lb > 0.5 && (ax * bx + ay * by) / (la * lb) < 0.35) { px = cx; py = cy; continue; }
      }
      X[i] = .25 * px + .5 * cx + .25 * X[i + 1]; Y[i] = .25 * py + .5 * cy + .25 * Y[i + 1]; px = cx; py = cy;
    }
  }
  const pw = n >= 3 ? Math.min(2, INK.smooth) : 0;            // 압력 다듬기
  if (pw) { const q = Pr.slice(); for (let i = 0; i < n; i++) { let a = 0, c = 0; for (let j = Math.max(0, i - pw); j <= Math.min(n - 1, i + pw); j++) { a += q[j]; c++; } Pr[i] = a / c; } }
  const gma = PRESS_G[INK.press] || 1, floor = s.h ? 0 : s.w * 1.1 * 0.2 * INK.minW;
  const R = [];
  for (let i = 0; i < n; i++) {
    const pp = Math.pow(Math.max(0, Math.min(1, Pr[i] / 100)), gma);
    let rr = Math.max(0.6, penWA(s, pp)[0], floor) / 2;
    if (INK.taper && !s.h && n > 8) { const e = Math.min(i, n - 1 - i); if (e < 6) rr *= 0.35 + 0.65 * e / 6; }
    R.push(rr * m * (jit ? 1 + jit * (dabH(i + 1) - 0.5) : 1));
  }
  if (n < 2) { const r = R[0]; return `M${f(X[0] - r)} ${f(Y[0])}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`; }
  const L = [], Rt = [];
  let nx = 0, ny = -1;
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
    const dx = X[b] - X[a], dy = Y[b] - Y[a], len = Math.hypot(dx, dy);
    if (len > 1e-6) { nx = -dy / len; ny = dx / len; } // 제자리 점은 앞 방향 유지
    L.push([X[i] + nx * R[i], Y[i] + ny * R[i]]); Rt.push([X[i] - nx * R[i], Y[i] - ny * R[i]]);
  }
  let d = `M${f(L[0][0])} ${f(L[0][1])}`;
  const side = A => {
    for (let i = 1; i < A.length - 1; i++) d += `Q${f(A[i][0])} ${f(A[i][1])} ${f((A[i][0] + A[i + 1][0]) / 2)} ${f((A[i][1] + A[i + 1][1]) / 2)}`;
    d += `L${f(A[A.length - 1][0])} ${f(A[A.length - 1][1])}`;
  };
  side(L);
  const re = f(R[n - 1]); d += s.h ? `L${f(Rt[n - 1][0])} ${f(Rt[n - 1][1])}` : `A${re} ${re} 0 0 0 ${f(Rt[n - 1][0])} ${f(Rt[n - 1][1])}`;
  side(Rt.slice().reverse());
  const rs = f(R[0]); d += s.h ? 'Z' : `A${rs} ${rs} 0 0 0 ${f(L[0][0])} ${f(L[0][1])}Z`;
  return d;
}
/* 연필 질감: 굵기를 달리한 외곽선 3겹(가운데일수록 진함, 가장자리는 살짝 흔들림)을 종이 결 마스크로 덮어
   흑연이 결의 봉우리에만 묻은 것처럼 보이게 함. 다른 펜처럼 SVG 경로라서 이동·되돌리기·테마·필기 설정·확대가 그대로 적용됨.
   결 마스크(#mmTooth)는 문서에 하나만 두고 모든 연필 획이 같이 씀. 세게 누를수록 3겹이 진해짐 */
const isPencil = s => s && s.t === 'pencil' && !s.h;
const dabH = i => { const v = Math.sin(i * 12.9898) * 43758.5453; return v - Math.floor(v); };
const PENCIL_L = [[1.05, 0.36], [0.8, 0.3], [0.55, 0.32]];
function pencilPress(s) { const P = s.p; let a = 0, n = 0; for (let i = 2; i < P.length; i += 3) { a += (P[i] ?? 50) / 100; n++; } return n ? a / n : 0.5; }
function pencilInner(s) {
  const pa = pencilPress(s), k = 0.75 + 0.5 * pa;
  return PENCIL_L.map(([m, al]) => `<path d="${strokePath(s, m, 0.36)}" fill="${s.c}" fill-opacity="${Math.round(al * k * 100) / 100}"/>`).join('');
}
const pencilEl = s => `<g mask="url(#mmTooth)">${pencilInner(s)}</g>`;
// 여러 획을 한 번에 그릴 때: 연달아 있는 연필 획은 마스크 하나로 묶음 (마스크 수를 줄여 iPad 메모리·확대 부담을 덜고, 위아래 순서는 그대로)
function strokesHTML(list) {
  // 묶음이 너무 넓어지면(가로·세로 1,200 지도단위 넘음) 새 묶음 — 마스크 버퍼가 지도 전체만큼 커지지 않게
  let h = '', run = '', bx0 = 0, by0 = 0, bx1 = 0, by1 = 0;
  const flush = () => { if (run) { h += `<g mask="url(#mmTooth)">${run}</g>`; run = ''; } };
  for (const s of list) {
    if (!isPencil(s)) { flush(); h += strokeEl(s); continue; }
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const P = s.p;
    for (let i = 0; i < P.length; i += 3) { if (P[i] < x0) x0 = P[i]; if (P[i] > x1) x1 = P[i]; if (P[i + 1] < y0) y0 = P[i + 1]; if (P[i + 1] > y1) y1 = P[i + 1]; }
    if (run && (Math.max(bx1, x1) - Math.min(bx0, x0) > 1200 || Math.max(by1, y1) - Math.min(by0, y0) > 1200)) flush();
    if (!run) { bx0 = x0; by0 = y0; bx1 = x1; by1 = y1; } else { bx0 = Math.min(bx0, x0); by0 = Math.min(by0, y0); bx1 = Math.max(bx1, x1); by1 = Math.max(by1, y1); }
    run += pencilInner(s);
  }
  flush(); return h;
}
// 쓰는 중인 연필 획: 쓰는 중 경로(lp) 바로 앞 묶음(.livePencil)에 끝낸 뒤와 같은 3겹으로
function pencilLiveTo(lp, s) {
  lp.removeAttribute('d');
  let g = lp.previousElementSibling;
  if (!g || !g.classList.contains('livePencil')) { lp.insertAdjacentHTML('beforebegin', '<g class="livePencil" mask="url(#mmTooth)"></g>'); g = lp.previousElementSibling; }
  g.innerHTML = pencilInner(s);
}
const pencilLiveOff = () => document.querySelectorAll('.livePencil').forEach(g => g.remove());
(function pencilDefs() {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), im = g.createImageData(N, N);
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const grid = (sz, ax) => { const mx = N / (sz * ax), my = N / sz, A = Array.from({length: mx * my}, rnd); return (x, y) => {
    const gx = x / (sz * ax), gy = y / sz, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const v = (i, j) => A[((j % my) * mx) + (i % mx)];
    return (v(x0, y0) * (1 - sx) + v(x0 + 1, y0) * sx) * (1 - sy) + (v(x0, y0 + 1) * (1 - sx) + v(x0 + 1, y0 + 1) * sx) * sy; }; };
  const fine = grid(2, 1), fib = grid(2, 4), mid = grid(8, 1), coarse = grid(32, 1);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {   // 검정(결의 골: 흑연이 안 묻는 곳)만 남기고 나머지는 투명
    const v = 0.3 * rnd() + 0.3 * fine(x, y) + 0.22 * fib(x, y) + 0.12 * mid(x, y) + 0.06 * coarse(x, y);
    im.data[(y * N + x) * 4 + 3] = Math.max(0, Math.min(1, (v - 0.43) * 4.6)) * 255;
  }
  g.putImageData(im, 0, 0);
  const S = N * 1.2, B = 100000, url = c.toDataURL();
  document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>`
    + `<pattern id="mmToothPat" patternUnits="userSpaceOnUse" width="${S}" height="${S}"><image href="${url}" width="${S}" height="${S}" preserveAspectRatio="none"/></pattern>`
    + `<mask id="mmTooth"><rect x="${-B}" y="${-B}" width="${2 * B}" height="${2 * B}" fill="#fff"/><rect x="${-B}" y="${-B}" width="${2 * B}" height="${2 * B}" fill="url(#mmToothPat)" opacity="0.8"/></mask>`
    + `</defs></svg>`);
})();
const strokeEl = s => { if (isPencil(s)) return pencilEl(s); const a = strokeAlpha(s); return `<path d="${strokePath(s)}" fill="${s.c}"${a < 1 ? ` fill-opacity="${a}"` : ''}/>`; };
const inkSVG = ink => `<svg viewBox="0 0 ${ink.w} ${ink.h}" width="${r1(ink.w * INK_K)}" height="${r1(ink.h * INK_K)}">${strokesHTML(ink.s)}</svg>`;
function drawInk() { $('inkLayer').innerHTML = strokesHTML(cur.ink) + '<path id="liveInk"/>'; }

/* ================= 화면 이동·확대 ================= */
const stage = $('stage');
function applyView() { $('world').style.transform = `translate(${r1(view.x)}px,${r1(view.y)}px) scale(${view.k})`; }
let viewT;
function saveViewSoon() { if (!cur) return; cur.view = {...view}; clearTimeout(viewT); const m = cur; viewT = setTimeout(() => dbPut(m).catch(() => {}), 800); }
function bounds() {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [id, el] of els) {
    if (el.hidden) continue; const n = cur.nodes[id], s = sz.get(id); if (!n || !s) continue;
    x0 = Math.min(x0, n.x - s.w / 2); y0 = Math.min(y0, n.y - s.h / 2); x1 = Math.max(x1, n.x + s.w / 2); y1 = Math.max(y1, n.y + s.h / 2);
  }
  for (const s of cur.ink) for (let i = 0; i < s.p.length; i += 3) {
    x0 = Math.min(x0, s.p[i]); y0 = Math.min(y0, s.p[i + 1]); x1 = Math.max(x1, s.p[i]); y1 = Math.max(y1, s.p[i + 1]);
  }
  boardBounds((a, b, c, d) => { x0 = Math.min(x0, a); y0 = Math.min(y0, b); x1 = Math.max(x1, c); y1 = Math.max(y1, d); });
  return isFinite(x0) ? {x0, y0, x1, y1} : null;
}
const TOP = 112; // 위쪽 도구 막대에 가리는 높이
// 중심 주제가 지금 화면 안에 보이는지 (좁은 화면에서 넓은 화면의 보기를 그대로 쓰면 밖으로 나감)
function rootOnScreen() {
  const n = cur?.nodes[cur.root]; if (!n) return true;
  const r = stage.getBoundingClientRect(); if (!r.width || !r.height) return true;
  const sx = n.x * view.k + view.x, sy = n.y * view.k + view.y;
  return sx > 20 && sx < r.width - 20 && sy > 20 && sy < r.height - 20;
}
function fit() {
  const r = stage.getBoundingClientRect(), b = bounds();
  const L = 70, W = r.width - L, H = r.height - TOP; // 왼쪽 도구 막대 폭 제외
  if (!b) { view = {x: L + W / 2, y: TOP + H / 2, k: 1}; applyView(); return; }
  const bw = b.x1 - b.x0 + 80, bh = b.y1 - b.y0 + 80;
  const k = Math.max(0.1, Math.min(1.3, W / bw, H / bh));
  view = {k, x: L + W / 2 - (b.x0 + b.x1) / 2 * k, y: TOP + H / 2 - (b.y0 + b.y1) / 2 * k};
  applyView(); saveViewSoon();
}
function ensureVisible(id) {
  const n = cur.nodes[id], s = sz.get(id); if (!n || !s) return;
  const r = stage.getBoundingClientRect();
  const sx0 = (n.x - s.w / 2) * view.k + view.x, sx1 = (n.x + s.w / 2) * view.k + view.x;
  const sy0 = (n.y - s.h / 2) * view.k + view.y, sy1 = (n.y + s.h / 2) * view.k + view.y;
  let dx = 0, dy = 0;
  if (sx1 > r.width - 30) dx = r.width - 30 - sx1; if (sx0 + dx < 30) dx = 30 - sx0;
  if (sy1 > r.height * 0.55) dy = r.height * 0.55 - sy1; if (sy0 + dy < TOP + 10) dy = TOP + 10 - sy0;
  if (dx || dy) { view.x += dx; view.y += dy; applyView(); saveViewSoon(); }
}
function zoomAt(cx, cy, f) {
  const r = stage.getBoundingClientRect(), k = Math.max(0.15, Math.min(4, view.k * f));
  const wx = (cx - r.left - view.x) / view.k, wy = (cy - r.top - view.y) / view.k;
  view = {k, x: cx - r.left - wx * k, y: cy - r.top - wy * k}; applyView();
}
const toWorld = (cx, cy) => { const r = stage.getBoundingClientRect(); return [(cx - r.left - view.x) / view.k, (cy - r.top - view.y) / view.k]; };
function hitNode(wx, wy, skip) {
  let hit = null;
  for (const [id, el] of els) {
    if (el.hidden || skip?.has(id)) continue; const n = cur.nodes[id], s = sz.get(id); if (!s) continue;
    if (Math.abs(wx - n.x) <= s.w / 2 + 4 && Math.abs(wy - n.y) <= s.h / 2 + 4) hit = id;
  }
  return hit;
}

/* ================= 되돌리기 · 저장 ================= */
const snap = () => JSON.stringify({n: cur.nodes, i: cur.ink, a: cur.auto, st: cur.st || null, it: cur.items, e: cur.edges, r: cur.root, ly: cur.ly || null, ak: cur.aink || [], th: cur.th || null, lv: cur.lvl || null});
function mark() { undoS.push(snap()); if (undoS.length > 100) undoS.shift(); redoS = []; updateUndo(); }
function restore(s) {
  const o = JSON.parse(s); cur.nodes = o.n; cur.ink = o.i; cur.auto = o.a; cur.st = o.st || null;
  cur.items = o.it || {}; cur.edges = o.e || {}; if (o.r !== undefined) cur.root = o.r;
  if (o.ly) cur.ly = o.ly; else delete cur.ly;
  if (o.th) cur.th = o.th; else delete cur.th; // 지도 테마
  if (o.lv) cur.lvl = o.lv; else delete cur.lvl;
  cur.aink = o.ak || []; // 요소에 붙은 펜 글씨
  if (sel && !cur.nodes[sel] && !cur.items[sel] && !cur.edges[sel]) sel = null; render(); save();
}
function undo() { finishEdit(true); if (!undoS.length) return; redoS.push(snap()); restore(undoS.pop()); updateUndo(); }
function redo() { finishEdit(true); if (!redoS.length) return; undoS.push(snap()); restore(redoS.pop()); updateUndo(); }
function updateUndo() { $('undo').disabled = !undoS.length; $('redo').disabled = !redoS.length; $('autoBtn').classList.toggle('on', !!cur?.auto); }
let saveT;
function save() {
  if (!cur) return; cur.updated = Date.now(); if (!cur.named) cur.name = titleOf(cur); pruneEdges();
  clearTimeout(saveT); const m = cur;
  saveT = setTimeout(() => { saveT = null; dbPut(m).then(() => window.onMapSaved?.()).catch(e => { toast('저장 실패: ' + e.message); window.onSaveFail?.(e); }); }, 300);
  updateUndo();
}
function flush() { if (saveT && cur) { clearTimeout(saveT); saveT = null; dbPut(cur).then(() => window.onMapSaved?.()).catch(e => window.onSaveFail?.(e)); } }
document.addEventListener('visibilitychange', () => { if (document.hidden) { finishEdit(true); flush(); } });
window.addEventListener('pagehide', () => { finishEdit(true); flush(); });

/* ================= 주제 추가·편집 ================= */
function pickSide() {
  let r = 0, l = 0;
  for (const k of index().get(cur.root) || []) { const c = subtree(k.id).length; if ((k.s || 1) > 0) r += c; else l += c; }
  return r <= l ? 1 : -1;
}
function placeFree(n) {
  const p = cur.nodes[n.p], ps = sz.get(p.id), s = sz.get(n.id); if (!ps || !s) return;
  const side = p.id === cur.root ? (n.s || 1) : (INF.get(p.id)?.side || 1);
  const sibs = (index().get(p.id) || []).filter(k => k.id !== n.id && !els.get(k.id)?.hidden && Math.sign(k.x - p.x) === side);
  n.x = r1(p.x + side * (ps.w / 2 + gapFor(n) + s.w / 2));
  n.y = sibs.length ? r1(Math.max(...sibs.map(k => k.y + (sz.get(k.id)?.h || 30) / 2)) + VG + s.h / 2) : p.y;
}
function addNode(pid, o, s) {
  const p = cur.nodes[pid], id = uid();
  const n = {id, p: pid, x: p.x, y: p.y, t: '', o};
  if (pid === cur.root) n.s = s || pickSide();
  cur.nodes[id] = n; sel = id;
  render();
  if (!cur.auto) { placeFree(n); position(); drawLinks(); }
  ensureVisible(id);
  return id;
}
function addChild(pid, viaPad) {
  finishEdit(true); if (!cur.nodes[pid]) return;
  mark(); const p = cur.nodes[pid]; if (p.f) p.f = false;
  const id = addNode(pid, nextOrder(pid));
  save(); if (viaPad) openPad(id, true); else startEdit(id, true);
}
function addSibling(id) {
  finishEdit(true); const n = cur.nodes[id]; if (!n) return;
  if (!n.p) return addChild(id);
  mark();
  const nid = addNode(n.p, n.o + 0.5, n.s);
  (index().get(n.p) || []).forEach((k, i) => { k.o = i; });
  render(); save(); startEdit(nid, true);
}
function addFloating(wx, wy) {
  mark(); const id = uid();
  cur.nodes[id] = {id, p: null, x: r1(wx), y: r1(wy), t: '', o: 0};
  sel = id; render(); save(); startEdit(id, true);
}
function delNode(id) {
  finishEdit(true);
  if (id === cur.root) { toast('중심 주제는 지울 수 없어요'); return; }
  const n = cur.nodes[id]; if (!n) return;
  mark(); for (const k of subtree(id)) delete cur.nodes[k];
  sel = n.p && cur.nodes[n.p] ? n.p : null; render(); save();
}
function toggleFold(id) {
  const n = cur.nodes[id]; if (!n || !(index().get(id) || []).length) return;
  mark(); n.f = !n.f; render(); save();
}
function select(id) { if (sel === id) return; sel = id; $('colorFly').hidden = true; $('itemFly').hidden = true; render(); }

// 한글 조합 중인 키인지. 사파리는 조합을 끝낸 '뒤에' Enter를 keyCode 229로 보내므로 그 Enter는 보통 Enter로 처리
const imeBusy = e => e.isComposing || (e.keyCode === 229 && e.key !== 'Enter');
// Shift+Enter 줄바꿈: 브라우저마다 다르게 처리하지 않게 직접 넣음
function lineBreak(e) { e.preventDefault(); if (!document.execCommand('insertLineBreak')) document.execCommand('insertText', false, '\n'); }
const CE = (() => { const d = document.createElement('div'); d.contentEditable = 'plaintext-only'; return d.contentEditable === 'plaintext-only' ? 'plaintext-only' : 'true'; })();
function startEdit(id, isNew, selectAll) {
  if (editing) finishEdit(true);
  const el = els.get(id); if (!el || !cur.nodes[id]) return;
  editing = id; editNew = !!isNew; editOrig = cur.nodes[id].t || ''; editSnap = snap();
  sel = id; el.classList.add('editing'); el.classList.add('sel');
  const tx = el.children[0]; tx.classList.remove('ph'); tx.contentEditable = CE; tx.focus();
  const r = document.createRange(); r.selectNodeContents(tx); if (!selectAll) r.collapse(false);
  const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  updateBars();
}
function finishEdit(keepEmpty) {
  if (!editing) return;
  if (editEl) return boardFinishEdit(); // 보드 요소 편집 중
  const id = editing, el = els.get(id); editing = null;
  if (!el) return;
  const tx = el.children[0]; tx.contentEditable = 'false'; el.classList.remove('editing');
  if (document.activeElement === tx) tx.blur();
  const n = cur?.nodes[id]; if (!n) return;
  n.t = tx.innerText.replace(/^\s+|\s+$/g, ''); tx.textContent = n.t;
  if (!editNew && n.t !== editOrig) { undoS.push(editSnap); redoS = []; } // 빈 주제도 그대로 남김
  render(); save();
}
const nodesEl = $('nodes');
nodesEl.addEventListener('input', e => {
  if (!editing || !e.target.classList.contains('tx')) return;
  cur.nodes[editing].t = e.target.innerText;
  measure(editing); if (cur.auto) layoutAll(); position(); drawLinks(); ensureVisible(editing);
});
nodesEl.addEventListener('keydown', e => {
  if (!editing || !e.target.classList.contains('tx')) return;
  if (imeBusy(e)) return; // 한글 조합 중
  const id = editing;
  if (e.key === 'Enter' && e.shiftKey) lineBreak(e);
  else if (e.key === 'Enter') { e.preventDefault(); finishEdit(); }
  else if (e.key === 'Tab') { e.preventDefault(); finishEdit(); if (cur.nodes[id]) (e.shiftKey ? addSibling(id) : addChild(id)); }
  else if (e.key === 'Escape') { e.preventDefault(); finishEdit(); }
  e.stopPropagation();
});
nodesEl.addEventListener('focusout', e => { if (editing && e.target.classList.contains('tx')) finishEdit(true); });
nodesEl.addEventListener('click', e => { const f = e.target.closest('.fold'); if (f) toggleFold(f.parentElement.dataset.id); });

/* ================= 도구 막대 ================= */
function updateBars() {
  const show = mode === 'edit' && sel && cur?.nodes[sel];
  $('nodeBar').hidden = !show; $('inkBar').hidden = mode !== 'ink'; boardBars();
  if (!show) { $('colorFly').hidden = true; $('styleFly').hidden = true; return; }
  const n = cur.nodes[sel], k = CH.get(sel)?.length || 0;
  $('nbSib').disabled = !n.p;
  $('nbColor').hidden = false; // 중심 주제도 색을 고를 수 있음
  $('nbFold').hidden = !k; $('nbFold').textContent = n.f ? `펼치기 (${k})` : '접기';
  $('nbColorDot').style.background = INF.get(sel)?.col || '#888';
  $('nbDel').disabled = sel === cur.root;
}
// 도구 막대를 눌러도 글자 입력이 끊기지 않게
for (const b of ['nodeBar', 'colorFly', 'styleFly']) { $(b).addEventListener('pointerdown', e => e.preventDefault()); $(b).addEventListener('mousedown', e => e.preventDefault()); }
$('nbChild').onclick = () => sel && addChild(sel);
$('nbSib').onclick = () => sel && addSibling(sel);
$('nbText').onclick = () => { if (!sel) return; if (editing === sel) finishEdit(true); else startEdit(sel, false); };
$('nbInk').onclick = () => {
  if (!sel) return; const id = sel, wasNew = editing === id && editNew;
  finishEdit(true); const n = cur.nodes[id]; if (!n) return;
  openPad(id, wasNew && !n.t && !n.ink);
};
$('nbFold').onclick = () => sel && toggleFold(sel);
$('nbDel').onclick = () => sel && delNode(sel);
$('nbConn').onclick = () => sel && startConnect(sel);
$('nbColor').onclick = e => {
  const f = $('colorFly');
  if (!f.hidden) { f.hidden = true; return; }
  f.innerHTML = (sel === cur.root ? ROOT_COLS() : PAL()).map(c => `<button data-c="${c}" style="background:${c}"></button>`).join('') + '<button data-c="" title="기본 색" style="background:#fff;font-size:12px">기본</button>';
  const r = e.currentTarget.getBoundingClientRect();
  f.hidden = false; f.style.top = (r.bottom + 8) + 'px'; f.style.left = Math.max(8, Math.min(innerWidth - f.offsetWidth - 8, r.left + r.width / 2 - f.offsetWidth / 2)) + 'px';
};
// 모양 고르기 창
const SH_ICON = {
  round: '<rect x="4" y="4" width="36" height="16" rx="5"/>', fill: '<rect x="4" y="4" width="36" height="16" rx="5" fill="currentColor" fill-opacity=".35" stroke="none"/>', rect: '<rect x="4" y="4" width="36" height="16" rx="1"/>',
  pill: '<rect x="4" y="4" width="36" height="16" rx="8"/>', ellipse: '<ellipse cx="22" cy="12" rx="19" ry="9"/>',
  underline: '<line x1="4" y1="20" x2="40" y2="20"/>', none: '<text x="22" y="17" text-anchor="middle" font-size="13" stroke="none" fill="currentColor">가나</text>',
};
const LN_ICON = {
  curve: '<path d="M3 20C22 20 22 4 41 4"/>', straight: '<path d="M3 20L41 4"/>',
  elbow: '<path d="M3 20H18Q22 20 22 16V8Q22 4 26 4H41"/>', dash: '<path d="M3 20C22 20 22 4 41 4" stroke-dasharray="4 4"/>',
};
const AR_ICON = {
  none: '<path d="M4 12H40"/>', end: '<path d="M4 12H34"/><path d="M41 12l-9-5v10z" fill="currentColor"/>',
  start: '<path d="M10 12H40"/><path d="M3 12l9-5v10z" fill="currentColor"/>',
  both: '<path d="M10 12H34"/><path d="M41 12l-9-5v10z" fill="currentColor"/><path d="M3 12l9-5v10z" fill="currentColor"/>',
};
function renderStyleFly() {
  const n = cur.nodes[sel]; if (!n) return;
  const sh = shapeOf(n), ln = lineOf(n);
  const ic = (d, extra = '') => `<svg viewBox="0 0 44 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" ${extra}>${d}</svg>`;
  $('styleFly').innerHTML = '<h4>박스 모양</h4><div class="opts">'
    + SHAPES.map(([k, l]) => `<button data-sh="${k}" class="${sh === k ? 'on' : ''}">${ic(SH_ICON[k])}${l}</button>`).join('') + '</div>'
    + (n.p ? '<h4>연결선 (이 주제로 들어오는 선)</h4><div class="opts">' + LINES.map(([k, l]) => `<button data-ln="${k}" class="${ln === k ? 'on' : ''}">${ic(LN_ICON[k])}${l}</button>`).join('') + '</div>'
      + '<h4>선 두께</h4><div class="opts">' + WIDTHS.map(([k, l]) => `<button data-lw="${k}" class="${widthOf(n) === k ? 'on' : ''}">${ic(k === 'auto' ? '<path d="M3 20C22 20 22 4 41 4" stroke-width="4"/><path d="M30 20h11" stroke-width="1.5"/>' : `<path d="M3 12H41" stroke-width="${k}"/>`)}${l}</button>`).join('') + '</div>'
      + '<h4>화살표</h4><div class="opts">' + ARROWS.map(([k, l]) => `<button data-ar="${k}" class="${arrowOf(n) === k ? 'on' : ''}">${ic(AR_ICON[k])}${l}</button>`).join('') + '</div>' : '')
    + '<button class="all" data-all="1">이 모양·선을 모든 주제에 적용</button>'
    + '<h4 style="margin-top:12px">지도 배치 (자동 정렬)</h4><div class="opts">' + LAYS.map(([k, l]) => `<button data-ly="${k}" class="${cur.auto && layOf() === k ? 'on' : ''}">${ic(LY_ICON[k])}${l}</button>`).join('') + '</div>';
}
const LAYS = [['lr', '양쪽으로'], ['right', '오른쪽으로'], ['down', '아래로'], ['tree', '트리 표'], ['tl', '타임라인'], ['fish', '피시본']];
const LY_ICON = {
  tree: '<rect x="4" y="2" width="12" height="5" rx="1.5"/><path d="M8 7v13M8 13h5M8 20h5"/><rect x="13" y="11" width="12" height="4" rx="1.5"/><rect x="13" y="18" width="12" height="4" rx="1.5"/><path d="M30 13h9M30 20h9"/>',
  tl: '<path d="M3 12h37"/><circle cx="10" cy="12" r="2"/><circle cx="22" cy="12" r="2"/><circle cx="34" cy="12" r="2"/><rect x="5" y="1" width="10" height="5" rx="1.5"/><rect x="17" y="18" width="10" height="5" rx="1.5"/><rect x="29" y="1" width="10" height="5" rx="1.5"/>',
  fish: '<path d="M3 12h30M13 12L8 3M25 12L20 3M13 12L8 21M25 12L20 21"/><rect x="33" y="8" width="9" height="8" rx="2"/>',
  lr: '<rect x="17" y="9" width="10" height="6" rx="2"/><path d="M17 12H10M27 12h7M10 6v12M34 6v12M10 6h-4M10 18h-4M34 6h4M34 18h4"/>',
  right: '<rect x="3" y="9" width="10" height="6" rx="2"/><path d="M13 12h8M21 5v14M21 5h6M21 12h6M21 19h6"/>',
  down: '<rect x="17" y="2" width="10" height="6" rx="2"/><path d="M22 8v5M10 13h24M10 13v4M22 13v4M34 13v4"/><rect x="6" y="17" width="8" height="5" rx="1.5"/><rect x="18" y="17" width="8" height="5" rx="1.5"/><rect x="30" y="17" width="8" height="5" rx="1.5"/>',
};
function setLayout(k) {
  finishEdit(true); if (!cur) return;
  mark(); if (k === 'lr') delete cur.ly; else cur.ly = k; cur.auto = true;
  render(); save(); requestAnimationFrame(fit);
  toast(`지도 배치: ${LAYS.find(l => l[0] === k)[1]}`);
}
$('nbStyle').onclick = e => {
  const f = $('styleFly'); if (!f.hidden) { f.hidden = true; return; }
  renderStyleFly(); f.hidden = false;
  const r = e.currentTarget.getBoundingClientRect();
  f.style.top = (r.bottom + 8) + 'px'; f.style.left = Math.max(8, Math.min(innerWidth - f.offsetWidth - 8, r.left + r.width / 2 - f.offsetWidth / 2)) + 'px';
};
$('styleFly').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !sel) return;
  if (b.dataset.ly) { setLayout(b.dataset.ly); renderStyleFly(); return; }
  const n = cur.nodes[sel]; mark();
  if (b.dataset.sh) n.sh = b.dataset.sh;
  if (b.dataset.ln) n.ln = b.dataset.ln;
  if (b.dataset.lw) n.lw = b.dataset.lw;
  if (b.dataset.ar) n.ar = b.dataset.ar;
  if (b.dataset.all) {
    cur.st = {sh: shapeOf(n), ln: lineOf(n), lw: widthOf(n), ar: arrowOf(n), fw: weightOf(n), fs: fsizeOf(n)};
    for (const k of Object.values(cur.nodes)) { delete k.sh; delete k.ln; delete k.lw; delete k.ar; delete k.fw; delete k.fs; }
    toast('모든 주제에 적용했어요');
  }
  render(); save(); renderStyleFly();
});
$('colorFly').addEventListener('click', e => {
  const b = e.target.closest('[data-c]'); if (!b || !sel) return;
  mark(); const n = cur.nodes[sel]; if (b.dataset.c) n.c = b.dataset.c; else delete n.c;
  $('colorFly').hidden = true; render(); save();
});

function setMode(m, quiet) {
  mode = m; if (m === 'ink') finishEdit(true);
  $('editor').classList.toggle('inkmode', m === 'ink'); railUI();
  document.querySelectorAll('#modeSeg button').forEach(b => b.classList.toggle('on', b.dataset.m === m));
  renderPenBars(); if (!quiet) updateBars(); else { $('inkBar').hidden = m !== 'ink'; $('nodeBar').hidden = true; }
}
$('modeSeg').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) setMode(b.dataset.m); });
$('undo').onclick = undo; $('redo').onclick = redo;
$('autoBtn').onclick = () => {
  finishEdit(true); mark(); cur.auto = !cur.auto; render(); save();
  toast(cur.auto ? '자동 정렬: 주제가 가지런히 놓입니다' : '자유 배치: 끌어서 원하는 곳에 둘 수 있어요');
};
$('fitBtn').onclick = fit;
$('moreBtn').onclick = () => { $('moreMenu').hidden = !$('moreMenu').hidden; $('mVer').textContent = '펜슬 마인드맵 v' + APP_VERSION; };
document.addEventListener('pointerdown', e => {
  if (!$('moreMenu').hidden && !e.target.closest('#moreMenu,#moreBtn')) $('moreMenu').hidden = true;
  if (!$('colorFly').hidden && !e.target.closest('#colorFly,#nbColor')) $('colorFly').hidden = true;
  if (!$('styleFly').hidden && !e.target.closest('#styleFly,#nbStyle')) $('styleFly').hidden = true;
}, true);
async function rename() {
  const m0 = cur; if (!m0) return;
  const v = await askDlg({title: '마인드맵 이름', msg: '비우면 중심 주제를 이름으로 씁니다', input: {value: titleOf(cur)}, buttons: [{label: '취소'}, {label: '저장', value: true, kind: 'pri'}]});
  if (v === null || cur !== m0) return;
  cur.named = !!v.trim(); cur.name = v.trim(); render(); save();
}
$('mapTitle').onclick = rename;
$('mRename').onclick = () => { $('moreMenu').hidden = true; rename(); };
// PC(엣지·크롬)에서 앱으로 설치
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('mInstall').hidden = false; });
window.addEventListener('appinstalled', () => { installEvt = null; $('mInstall').hidden = true; toast('앱으로 설치했어요'); });
$('mInstall').onclick = async () => {
  $('moreMenu').hidden = true; if (!installEvt) return;
  installEvt.prompt(); await installEvt.userChoice.catch(() => {}); installEvt = null; $('mInstall').hidden = true;
};
$('mKeys').onclick = () => {
  $('moreMenu').hidden = true;
  askDlg({title: '마우스·단축키 안내', msg: ['[마우스]',
    '휠: 확대/축소 · Shift+휠: 좌우 이동',
    '빈 곳 끌기: 범위 선택 · 스페이스+끌기, 가운데·오른쪽 버튼 끌기: 화면 이동',
    '빈 곳 더블클릭: 새 주제 · 주제 클릭 두 번: 글자 고치기',
    '', '[키보드]',
    'Tab: 하위 주제 · Enter: 같은 단계 주제 · Space/F2: 글자 고치기',
    'P: 펜 · E: 지우개 · V: 선택 (글 쓰는 중에는 꺼짐) · Ctrl+/: 이 안내',
    'Delete: 지우기 · 방향키: 주제 이동 · Esc: 선택 해제',
    'Ctrl+Z / Ctrl+Y: 되돌리기 / 다시',
    'Ctrl + / Ctrl - : 확대/축소 · Ctrl+0: 전체 맞춤',
    'Ctrl+D: 보드 요소 복제 · Ctrl+C/X/V: 복사·잘라내기·붙여넣기',
    '목록 글(들여쓰기·- 글머리표·# 제목) 붙여넣기: 주제로 바뀜',
    '보드 요소: Tab 오른쪽 상자 · Enter 아래 상자 · Alt+방향키 그 방향 상자 · ] [ 맨 앞/뒤',
    'Shift+0: 100% · Shift+1: 전체 맞춤 · Shift+2: 선택한 곳 맞춤',
    'Ctrl+G: 묶기 · Ctrl+Shift+G: 묶음 풀기 · Ctrl+Shift+L: 잠금',
    'Ctrl+Alt+C / Ctrl+Alt+V: 서식 복사 / 붙이기 · ＋를 끌어 다른 요소에 놓으면 연결',
    '개요 패널: 고른 줄을 한 번 더 누르면 글 고치기 · Enter 새 줄 · Tab/Shift+Tab 들여쓰기',
    '', '[찾기·선택·발표]',
    'Ctrl+K: 명령 팔레트 · Ctrl+F: 찾기 · Ctrl+H: 찾아 바꾸기 · F5: 프레젠테이션',
    '범위로 고른 뒤 [서식]: 여러 주제를 한 번에 · Shift+클릭: 선택에 더하기/빼기',
    'Ctrl+A: 모두 선택 · 여러 개 선택 후 방향키: 조금씩 옮기기',
    'M: 미니맵 켜기/끄기 · L: 개요 패널 · P: 펜 모드 · ?: 이 안내',
    'Alt 누른 채 끌기: 안내선에 붙지 않기'].join('\n')});
};
$('mClearInk').onclick = () => {
  $('moreMenu').hidden = true; if (!cur.ink.length) return toast('지울 자유 필기가 없습니다');
  mark(); cur.ink = []; drawInk(); save(); toast('자유 필기를 지웠습니다 (↶로 되돌리기)');
};

/* 펜 막대 (필기 모드 · 손글씨 창 공용) */
// v3.39 휴대폰 펜 막대: "손가락으로 [쓰기 | 이동]" — 기본은 펜슬이 닿은 적 없으면 쓰기, 닿으면 이동. 두 손가락은 늘 이동·확대
const fingerMode = () => ls.get('fingerMode') || (ls.get('penSeen') ? 'move' : 'write');
const phoneUI = () => document.body.classList.contains('do-rail-bottom') || Math.min(innerWidth, innerHeight) < 600;
// chip=true: 휴대폰 위쪽 안내 알약 자리(펜 막대 대신)
function fingerSegHTML(chip) {
  if (!(navigator.maxTouchPoints > 0) && !document.body.classList.contains('do-rail-bottom')) return '';
  if (!chip && phoneUI()) return ''; // 휴대폰은 위쪽 알약에 둠
  const f = fingerMode();
  return `<span class="fmSeg" role="group" aria-label="손가락으로"><span class="fmLab">손가락으로</span><button data-fm="write" class="fmB${f === 'write' ? ' on' : ''}">쓰기</button><button data-fm="move" class="fmB${f === 'move' ? ' on' : ''}">이동</button></span><span class="fmNote">두 손가락은 늘 이동</span>` + (chip ? '' : '<span class="vsep"></span>');
}
function penBarHTML() {
  return fingerSegHTML() + `<button class="pc on pcopen" data-pcopen="1" style="--pc:${pen.c}" title="펜 색 (눌러서 고르기)" aria-label="펜 색 고르기"><i></i></button>`
    + '<span class="vsep"></span>'
    + PENW.map((w, i) => `<button class="pz${pen.z === i ? ' on' : ''}" data-pz="${i}" title="굵기"><i style="width:${4 + i * 4}px;height:${4 + i * 4}px"></i></button>`).join('')
    + '<span class="vsep"></span>'
    + [['pen', '펜'], ['hl', '형광펜'], ['er', '지우개']].map(([t, l]) => `<button class="${pen.t === t ? 'on' : ''}" data-pt="${t}">${l}</button>`).join('');
}
function renderPenBars() { const h = penBarHTML(); $('inkBar').innerHTML = h; $('padPen').innerHTML = h; }
// 펜 색: 박스 도구처럼 현재 색 단추 하나 → 누르면 색 창이 펼쳐짐
const PEN_PAL = ['#1d1d1f', '#495057', '#868e96', '#1c62d6', '#0c8599', '#2b8a3e', '#82c91e', '#f59f00', '#e8590c', '#e03131', '#d6336c', '#9c36b5'];
function penColorClose() { const f = $('penColorFly'); if (f) f.remove(); }
function penColorOpen(b) {
  if ($('penColorFly')) return penColorClose();
  const f = document.createElement('div'); f.id = 'penColorFly';
  const cs = PEN_PAL.includes(pen.c) ? PEN_PAL : PEN_PAL.concat([pen.c]);
  f.innerHTML = '<h4>펜 색</h4><div class="sw">' + cs.map(c => `<button data-pcc="${c}" class="${pen.c === c ? 'on' : ''}" style="background:${c}" title="${c}"></button>`).join('')
    + `<label class="pcpick" title="색 직접 고르기"><input type="color" value="${/^#[0-9a-f]{6}$/i.test(pen.c) ? pen.c : '#1d1d1f'}"><b>+</b></label></div>`;
  (b.closest('dialog') || document.body).appendChild(f);
  const r = b.getBoundingClientRect(), w = f.offsetWidth, h = f.offsetHeight;
  const below = r.bottom + 8 + h < innerHeight;
  f.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
  f.style.top = (below ? r.bottom + 8 : Math.max(8, r.top - h - 8)) + 'px';
  const pick = (c, close) => { pen.c = c; if (pen.t === 'er') pen.t = 'pen'; ls.set('pen', pen); renderPenBars(); if (close) penColorClose(); };
  f.addEventListener('click', e => { const s = e.target.closest('[data-pcc]'); if (s) pick(s.dataset.pcc, true); });
  const inp = f.querySelector('input'); inp.addEventListener('input', () => pick(inp.value, false)); inp.addEventListener('change', () => pick(inp.value, true));
}
document.addEventListener('pointerdown', e => { if ($('penColorFly') && !e.target.closest('#penColorFly,.pcopen')) penColorClose(); }, true);
document.addEventListener('click', e => {
  const b = e.target.closest('.penbar button'); if (!b) return;
  if (b.dataset.pcopen) { penColorOpen(b); return; }
  if (b.dataset.pc) { pen.c = b.dataset.pc; if (pen.t === 'er') pen.t = 'pen'; }
  if (b.dataset.pz) pen.z = +b.dataset.pz;
  if (b.dataset.pt) pen.t = b.dataset.pt;
  ls.set('pen', pen); renderPenBars();
});
const pr = e => Math.round((e.pointerType === 'pen' ? (e.pressure || 0.5) : 0.5) * 100);

/* ================= 캔버스 손가락·펜 처리 ================= */
const ptrs = new Map();
let gest = null, lastTap = null, lastRsz = null, liveRaf = 0;
const touchList = () => [...ptrs.values()].filter(p => p.touch);
function startPinch() {
  const [a, b] = touchList(); const r = stage.getBoundingClientRect();
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  gest = {type: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, k0: view.k, wx: (mx - r.left - view.x) / view.k, wy: (my - r.top - view.y) / view.k};
}
function movePinch() {
  const [a, b] = touchList(); if (!b) return; const r = stage.getBoundingClientRect();
  const k = Math.max(0.15, Math.min(4, gest.k0 * Math.hypot(a.x - b.x, a.y - b.y) / gest.d0));
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  view = {k, x: mx - r.left - gest.wx * k, y: my - r.top - gest.wy * k}; applyView();
}
function revertDrag(g) {
  window.clearGuides?.();
  g.ids.forEach((id, i) => { const n = cur.nodes[id]; if (n) { n.x = g.orig[i][0]; n.y = g.orig[i][1]; } });
  window.rpLine?.(null); undoS.pop(); els.get(g.nid)?.classList.remove('dragging'); if (g.target) els.get(g.target)?.classList.remove('drop');
  render();
}
// 그리던 획을 그 자리에서 확정: 화면에 그려진 선을 지우고 다시 만들지 않고 그대로 굳힘
function commitDraw(g) {
  if (liveRaf) { cancelAnimationFrame(liveRaf); liveRaf = 0; }
  if (gest === g) gest = null;
  mark(); cur.ink.push(g.s);
  const layer = $('inkLayer'), lp = $('liveInk');
  pencilLiveOff();
  if (lp && isPencil(g.s)) { lp.removeAttribute('d'); lp.insertAdjacentHTML('beforebegin', strokeEl(g.s)); }
  else if (lp) {
    lp.removeAttribute('id');
    lp.setAttribute('d', strokePath(g.s)); lp.setAttribute('fill', g.s.c);
    const al = strokeAlpha(g.s); if (al < 1) lp.setAttribute('fill-opacity', al); else lp.removeAttribute('fill-opacity');
    const np = document.createElementNS('http://www.w3.org/2000/svg', 'path'); np.id = 'liveInk'; layer.appendChild(np);
  } else drawInk();
  save();
}
function drawLive() {
  if (liveRaf) return;
  liveRaf = requestAnimationFrame(() => {
    liveRaf = 0; const lp = $('liveInk'); if (!lp || !gest || gest.type !== 'draw') return;
    const s = gest.s;
    if (isPencil(s)) { pencilLiveTo(lp, s); return; }   // 연필: 끝낸 뒤와 똑같은 3겹으로
    lp.setAttribute('d', strokePath(s)); lp.setAttribute('fill', s.c); lp.setAttribute('fill-opacity', strokeAlpha(s));
  });
}
function eraseAt(x, y) {
  const r = 10 / view.k;
  const hitIdx = new Set();
  cur.ink.forEach((s, j) => {
    const P = s.p, lim = r + (s.h ? s.w * 1.5 : s.w / 2);
    for (let i = 0; i < P.length; i += 3) if (Math.hypot(P[i] - x, P[i + 1] - y) < lim) { hitIdx.add(j); break; }
  });
  if (!hitIdx.size) return;
  if (!gest.changed) { mark(); gest.changed = true; }
  cur.ink = cur.ink.filter((s, j) => !hitIdx.has(j)); drawInk();
}

/* PC 마우스: 가운데·오른쪽 버튼 끌기 또는 스페이스+끌기 = 화면 이동 (왼쪽 끌기는 범위 선택, extras.js) */
let spaceDown = false;
stage.addEventListener('contextmenu', e => { if (!e.target.closest('.editing,[contenteditable="true"]')) e.preventDefault(); });
stage.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' && (e.button === 1 || e.button === 2 || (e.button === 0 && spaceDown))) {
    if (gest) return; e.preventDefault();
    ptrs.set(e.pointerId, {x: e.clientX, y: e.clientY, touch: false});
    try { stage.setPointerCapture(e.pointerId); } catch {}
    gest = {type: 'pan', id: e.pointerId, sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y, moved: true, mpan: true};
    stage.classList.add('panning'); return;
  }
  if (e.pointerType === 'mouse' && e.button > 0) return;
  const rz = mode === 'edit' && e.target.closest('.rsz');
  if (rz && !gest && rz.closest('.item')) { // 보드 요소 크기 조절
    e.preventDefault(); finishEdit(true);
    try { stage.setPointerCapture(e.pointerId); } catch {}
    ptrs.set(e.pointerId, {x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch'});
    boardResizeDown(e, rz.closest('.item').dataset.iid); return;
  }
  if (rz && !gest) { // 크기 조절 손잡이
    e.preventDefault(); finishEdit(true);
    const id = rz.parentElement.dataset.id, n = cur.nodes[id], s = sz.get(id);
    const now = Date.now();
    if (lastRsz && lastRsz.id === id && now - lastRsz.t < 380) { // 두 번 누르면 원래 크기
      lastRsz = null; mark(); delete n.w; delete n.h; render(); save(); return;
    }
    lastRsz = {id, t: now};
    try { stage.setPointerCapture(e.pointerId); } catch {}
    ptrs.set(e.pointerId, {x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch'});
    gest = {type: 'resize', id: e.pointerId, nid: id, sx: e.clientX, sy: e.clientY, w0: s.w, h0: s.h, x0: n.x, y0: n.y, moved: false, side: INF.get(id)?.side || 1};
    return;
  }
  if (editing && e.target.closest('.node.editing')) return; // 글자 사이 커서 이동
  if (editEl && editEl.contains(e.target)) return;
  if (e.target.closest('.fold')) return;
  e.preventDefault();
  const isTouch = e.pointerType === 'touch';
  if (isTouch && gest && (gest.type === 'draw' || gest.type === 'erase')) return; // 펜 쓰는 중 손바닥 무시
  ptrs.set(e.pointerId, {x: e.clientX, y: e.clientY, touch: isTouch});
  try { stage.setPointerCapture(e.pointerId); } catch {}
  const [wx, wy] = toWorld(e.clientX, e.clientY);
  if (mode === 'ink' && !isTouch) {
    if (gest?.type === 'draw') commitDraw(gest); // 손을 뗀 신호를 못 받았어도 앞 획은 살림
    gest = null; for (const [id, p] of ptrs) if (p.touch) ptrs.delete(id);
    if (pen.t === 'er') { gest = {type: 'erase', id: e.pointerId, changed: false}; eraseAt(wx, wy); }
    else { gest = {type: 'draw', id: e.pointerId, last: e.timeStamp, s: {c: pen.c, w: PENW[pen.z], h: pen.t === 'hl' ? 1 : 0, ...penKindProp(), p: [r1(wx), r1(wy), pr(e)]}}; drawLive(); }
    return;
  }
  if (isTouch && touchList().length === 2 && (!gest || ['pan', 'node', 'none', 'item', 'edge'].includes(gest.type))) {
    if (gest?.type === 'node' && gest.moved) revertDrag(gest);
    if (gest?.type === 'item' && gest.moved) boardRevert(gest);
    startPinch(); return;
  }
  if (gest) return;
  finishEdit();
  if (mode === 'edit' && boardDown(e)) return; // 보드 요소·연결선
  const nodeEl = mode === 'edit' ? e.target.closest('.node') : null;
  if (nodeEl) gest = {type: 'node', id: e.pointerId, nid: nodeEl.dataset.id, sx: e.clientX, sy: e.clientY, moved: false};
  else gest = {type: 'pan', id: e.pointerId, sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y, moved: false};
});
stage.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId); if (!p) return;
  p.x = e.clientX; p.y = e.clientY;
  if (!gest) return;
  if (gest.type === 'pinch') { movePinch(); return; }
  if (e.pointerId !== gest.id) return;
  if (gest.type === 'draw') {
    const list = e.getCoalescedEvents?.() || [];
    for (const ce of (list.length ? list : [e])) {
      if (ce.timeStamp <= gest.last) continue; gest.last = ce.timeStamp; // iPad Safari가 이전 좌표를 다시 넘기는 경우 건너뜀
      const [x, y] = toWorld(ce.clientX, ce.clientY), P = gest.s.p;
      if (Math.hypot(x - P[P.length - 3], y - P[P.length - 2]) < 0.25 / view.k) continue; // 작은 글씨도 끊기지 않게 촘촘히
      P.push(r1(x), r1(y), pr(ce));
    }
    drawLive(); return;
  }
  if (gest.type === 'erase') { const [x, y] = toWorld(e.clientX, e.clientY); eraseAt(x, y); return; }
  if (gest.type === 'item' || gest.type === 'iresize' || gest.type === 'edge') { boardMove(e); return; }
  if (gest.type === 'resize') {
    const g = gest, n = cur.nodes[g.nid];
    if (!g.moved) { g.moved = true; mark(); }
    const w = Math.max(48, Math.round(g.w0 + (e.clientX - g.sx) / view.k)), h = Math.max(30, Math.round(g.h0 + (e.clientY - g.sy) / view.k));
    n.w = w; n.h = h;
    syncEls(); measure(g.nid);
    const s = sz.get(g.nid); // 왼쪽 위 모서리는 그대로
    n.x = r1(g.x0 - g.w0 / 2 + s.w / 2); n.y = r1(g.y0 - g.h0 / 2 + s.h / 2);
    if (cur.auto) layoutAll(); position(); drawLinks(); return;
  }
  const dx = e.clientX - gest.sx, dy = e.clientY - gest.sy;
  if (!gest.moved && Math.hypot(dx, dy) < 7) return;
  if (gest.type === 'pan') { gest.moved = true; view.x = gest.vx + dx; view.y = gest.vy + dy; applyView(); return; }
  if (gest.type === 'node') {
    if (!gest.moved) {
      gest.moved = true; finishEdit(true);
      gest.ids = subtree(gest.nid); gest.orig = gest.ids.map(id => [cur.nodes[id].x, cur.nodes[id].y]);
      mark(); els.get(gest.nid)?.classList.add('dragging');
    }
    let ddx = dx / view.k, ddy = dy / view.k;
    if (window.snapMove && !e.altKey) { // 다른 요소와 가장자리·가운데 맞춤 안내선
      const o = gest.orig[0], s = sz.get(gest.nid) || {w: 0, h: 0};
      const sn = snapMove({x0: o[0] - s.w / 2 + ddx, y0: o[1] - s.h / 2 + ddy, x1: o[0] + s.w / 2 + ddx, y1: o[1] + s.h / 2 + ddy}, new Set(gest.ids));
      ddx += sn.dx; ddy += sn.dy;
    }
    gest.ids.forEach((id, i) => { const n = cur.nodes[id]; n.x = r1(gest.orig[i][0] + ddx); n.y = r1(gest.orig[i][1] + ddy); });
    position(); drawLinks();
    const [wx, wy] = toWorld(e.clientX, e.clientY);
    const t = gest.nid === cur.root ? null : hitNode(wx, wy, new Set(gest.ids));
    if (t !== gest.target) { if (gest.target) els.get(gest.target)?.classList.remove('drop'); gest.target = t; if (t) els.get(t)?.classList.add('drop'); }
    window.rpLine?.(gest.nid, gest.target, new Set(gest.ids));
  }
});
function endPtr(e) {
  const had = ptrs.delete(e.pointerId);
  if (!gest) return;
  if (gest.type === 'pinch' || gest.type === 'none') {
    if (!had) return;
    gest = touchList().length ? {type: 'none'} : null; saveViewSoon(); return;
  }
  if (e.pointerId !== gest.id) return;
  const g = gest; gest = null; window.rpLine?.(null);
  if (g.type === 'draw') { commitDraw(g); return; }
  if (g.type === 'erase') { if (g.changed) save(); return; }
  if (g.type === 'resize') { if (g.moved) { render(); save(); } return; }
  if (g.type === 'item' || g.type === 'iresize' || g.type === 'edge') { boardEnd(g, e); return; }
  if (g.mpan) stage.classList.remove('panning');
  if (g.type === 'pan') { if (g.moved) saveViewSoon(); else if (e.type === 'pointerup') tapEmpty(e); return; }
  if (g.type === 'node') {
    if (!g.moved) { if (e.type === 'pointerup') tapNode(g.nid); return; }
    if (e.type === 'pointercancel') { revertDrag(g); return; }
    dropNode(g);
  }
}
stage.addEventListener('pointerup', endPtr);
stage.addEventListener('pointercancel', endPtr);
stage.addEventListener('lostpointercapture', e => { if (gest?.type === 'draw' && e.pointerId === gest.id) endPtr(e); });
// 아이패드 사파리가 펜슬 획을 스크롤·선택 동작으로 가로채 취소하지 않게 함
stage.addEventListener('touchstart', e => { if (mode === 'ink' && [...e.changedTouches].some(t => t.touchType === 'stylus')) e.preventDefault(); }, {passive: false});
stage.addEventListener('touchmove', e => { if (mode === 'ink' && [...e.changedTouches].some(t => t.touchType === 'stylus')) e.preventDefault(); }, {passive: false});
stage.addEventListener('wheel', e => {
  e.preventDefault();
  // 마우스 휠(줄 단위이거나 한 칸이 큼) = 확대/축소, 터치패드 두 손가락 = 이동, Ctrl+휠·터치패드 집기 = 확대/축소
  const line = e.deltaMode === 1, dy = line ? e.deltaY * 33 : e.deltaY, dx = line ? e.deltaX * 33 : e.deltaX;
  const wheelish = line || (!e.deltaX && Math.abs(e.deltaY) >= 50 && Number.isInteger(e.deltaY));
  if (e.ctrlKey || e.metaKey) zoomAt(e.clientX, e.clientY, Math.exp(-dy * 0.01));
  else if (e.shiftKey) { view.x -= dx || dy; applyView(); }
  else if (wheelish) zoomAt(e.clientX, e.clientY, Math.exp(-Math.max(-120, Math.min(120, dy)) * 0.0022));
  else { view.x -= dx; view.y -= dy; applyView(); }
  saveViewSoon();
}, {passive: false});
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, e => e.preventDefault());

function tapNode(id) {
  if (connectFrom) { makeEdge(connectFrom, id); return; }
  const now = Date.now();
  if (sel === id) startEdit(id, false); else select(id);
  lastTap = {t: now, id};
}
function tapEmpty(e) {
  if (connectFrom) { connectFrom = null; toast('연결을 취소했어요'); render(); return; }
  const now = Date.now(), [wx, wy] = toWorld(e.clientX, e.clientY);
  if (mode === 'edit' && lastTap && !lastTap.id && now - lastTap.t < 380 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) {
    lastTap = null; addFloating(wx, wy); return; // 빈 곳 두 번 탭 → 새 주제
  }
  lastTap = {t: now, x: e.clientX, y: e.clientY};
  if (sel) { sel = null; render(); }
}
function dropNode(g) {
  window.clearGuides?.();
  els.get(g.nid)?.classList.remove('dragging'); if (g.target) els.get(g.target)?.classList.remove('drop');
  const n = cur.nodes[g.nid], root = cur.nodes[cur.root];
  if (g.target) { // 다른 주제 위에 놓으면 그 주제의 하위로
    n.p = g.target; n.o = nextOrder(g.target) + 1;
    if (g.target === cur.root) n.s = n.x < root.x ? -1 : 1; else delete n.s;
    const pt = cur.nodes[g.target]; if (pt.f) pt.f = false;
  } else if (n.p && cur.auto) { // 끌어 놓은 자리에 두려면 자동 정렬을 끔
    if (n.p === cur.root) n.s = n.x < root.x ? -1 : 1;
    cur.auto = false;
    toast('자유 배치로 바꿨어요 · 상단 [자동 정렬]로 다시 정리');
  }
  sel = g.nid; render(); save();
}

/* 키보드 (PC · 아이패드 키보드 연결 시) */
document.addEventListener('keyup', e => { if (e.code === 'Space') { spaceDown = false; stage.classList.remove('grab'); } });
window.addEventListener('blur', () => { spaceDown = false; stage.classList.remove('grab'); });
document.addEventListener('keydown', e => {
  if (!cur || $('editor').hidden || $('padDlg').open || editing || document.querySelector('dialog.askDlg[open]')) return;
  if (e.target.matches?.('input,textarea,[contenteditable="true"]')) return;
  const mod = e.metaKey || e.ctrlKey;
  if (mod && (e.key === '=' || e.key === '+' || e.key === '-' || e.key === '0')) { // 앱 화면 확대/축소 (브라우저 확대 대신)
    e.preventDefault(); const r = stage.getBoundingClientRect();
    if (e.key === '0') fit(); else zoomAt(r.left + r.width / 2, r.top + r.height / 2, e.key === '-' ? 1 / 1.2 : 1.2);
    saveViewSoon(); return;
  }
  if (e.code === 'Space' && !sel && !mod) { e.preventDefault(); if (!spaceDown) { spaceDown = true; stage.classList.add('grab'); } return; }
  if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
  if (mode !== 'edit') return;
  if (!sel) { if (e.key.startsWith('Arrow') || e.key === 'Enter') { e.preventDefault(); select(cur.root); } return; }
  if (!cur.nodes[sel]) { if (cur.items[sel] || cur.edges[sel]) boardKey(e); return; }
  const n = cur.nodes[sel]; if (!n) return;
  switch (e.key) {
    case 'Tab': e.preventDefault(); addChild(sel); return;
    case 'Enter': e.preventDefault(); n.p ? addSibling(sel) : addChild(sel); return;
    case 'F2': case ' ': e.preventDefault(); startEdit(sel, false); return;
    case 'Backspace': case 'Delete': e.preventDefault(); delNode(sel); return;
    case 'Escape': select(null); return;
    case 'ArrowRight': case 'ArrowLeft': case 'ArrowUp': case 'ArrowDown': e.preventDefault(); nav(e.key); return;
  }
  if (e.key.length === 1 && !mod && !e.altKey) startEdit(sel, false, true); // 바로 타이핑하면 내용 바꾸기
});
function nav(key) {
  const n = cur.nodes[sel], side = sel === cur.root ? 0 : (INF.get(sel)?.side || 1);
  const ch = n.f ? [] : (CH.get(sel) || []);
  const toChild = s => { const c = ch.filter(k => sel !== cur.root || (k.s || 1) === s); if (c.length) { c.sort((a, b) => Math.abs(a.y - n.y) - Math.abs(b.y - n.y)); select(c[0].id); } };
  if (key === 'ArrowRight') { if (side >= 0) toChild(1); else if (n.p) select(n.p); }
  else if (key === 'ArrowLeft') { if (side <= 0) toChild(-1); else if (n.p) select(n.p); }
  else if (n.p) {
    const sib = (CH.get(n.p) || []).filter(k => n.p !== cur.root || (k.s || 1) === (n.s || 1)).sort((a, b) => a.y - b.y);
    const i = sib.findIndex(k => k.id === sel), j = i + (key === 'ArrowUp' ? -1 : 1);
    if (sib[j]) select(sib[j].id);
  }
  ensureVisible(sel);
}

/* ================= 손글씨 창 ================= */
const pad = $('pad');
let padS = [], padLive = null, padNode = null, padNew = false, padLast = 0;
(() => { let g = ''; for (let y = 60; y < 360; y += 60) g += `<line x1="0" y1="${y}" x2="800" y2="${y}" stroke="#e8e6df" stroke-width="1.5"/>`; $('padBg').innerHTML = g; })();
let padMode = ls.get('padMode') || 'ink';
function setPadMode(m) {
  padMode = m; ls.set('padMode', m);
  document.querySelectorAll('#padMode button').forEach(b => b.classList.toggle('on', b.dataset.pm === m));
  $('padDone').textContent = m === 'text' ? '텍스트로 변환' : '완료';
  $('padHint').textContent = m === 'text'
    ? '한 줄로 쓰고 [텍스트로 변환]을 누르면 후보가 나옵니다. 글씨 인식은 구글 서버에서 하므로 인터넷이 필요합니다.'
    : '애플펜슬로 쓰세요. 손가락 터치는 무시합니다. 쓴 부분만 잘라서 박스 안에 손글씨로 들어갑니다.';
  $('padCands').hidden = true;
}
$('padMode').addEventListener('click', e => { const b = e.target.closest('[data-pm]'); if (b) setPadMode(b.dataset.pm); });
function openPad(id, isNew) {
  const n = cur.nodes[id]; if (!n) return;
  padNode = id; padNew = isNew;
  padS = n.ink ? n.ink.s.map(s => ({...s, p: s.p.map((v, i) => i % 3 === 2 ? v : r1(v + 20))})) : [];
  renderPenBars(); if (pen.t === 'er' && !padS.length) pen.t = 'pen';
  setPadMode(padMode); drawPad(); $('padDlg').showModal();
}
// 손글씨 → 글자 (구글 필기 인식). 후보 문자열 배열을 돌려줌
async function recognize(strokes) {
  const ink = strokes.map(s => { const xs = [], ys = []; for (let i = 0; i < s.p.length; i += 3) { xs.push(Math.round(s.p[i])); ys.push(Math.round(s.p[i + 1])); } return [xs, ys]; });
  const r = await fetch('https://inputtools.google.com/request?itc=ko-t-i0-handwrit&app=pencil-mindmap', {
    method: 'POST', headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({options: 'enable_pre_space', requests: [{writing_guide: {writing_area_width: 800, writing_area_height: 360}, ink, language: 'ko'}]}),
  });
  const j = await r.json();
  if (j[0] !== 'SUCCESS') throw new Error('인식 실패');
  return [...new Set((j[1]?.[0]?.[1] || []).map(t => t.trim()).filter(Boolean))].slice(0, 6);
}
async function convertPad() {
  if (!padS.length) { toast('먼저 글씨를 쓰세요'); return; }
  const box = $('padCands'); box.hidden = false; box.innerHTML = '<b>인식하는 중…</b>';
  try {
    const list = await recognize(padS);
    if (!list.length) { box.innerHTML = '<b>글씨를 알아보지 못했어요. 다시 써 보세요.</b>'; return; }
    box.innerHTML = '<b>고르세요:</b>' + list.map(t => `<button data-cand="${esc(t)}">${esc(t)}</button>`).join('');
  } catch (err) { box.innerHTML = '<b>변환 실패 — 인터넷 연결을 확인하세요.</b>'; }
}
$('padCands').addEventListener('click', e => {
  const b = e.target.closest('[data-cand]'); if (!b) return;
  const n = cur?.nodes[padNode]; if (!n) return;
  if (!padNew) { undoS.push(snap()); redoS = []; }
  n.t = n.t ? n.t + '\n' + b.dataset.cand : b.dataset.cand;
  n.ink = null; // 변환한 손글씨는 글자로 바뀜
  padNew = false; padS = [];
  closePad(false);
});
function drawPad() { $('padInk').innerHTML = strokesHTML(padS); $('padLive').removeAttribute('d'); pencilLiveOff(); }
const padPt = e => { const r = pad.getBoundingClientRect(); return [r1((e.clientX - r.left) * 800 / r.width), r1((e.clientY - r.top) * 360 / r.height), pr(e)]; };
function padErase(e) {
  const [x, y] = padPt(e), n0 = padS.length;
  padS = padS.filter(s => { for (let i = 0; i < s.p.length; i += 3) if (Math.hypot(s.p[i] - x, s.p[i + 1] - y) < 12 + s.w) return false; return true; });
  if (padS.length !== n0) drawPad();
}
pad.addEventListener('pointerdown', e => {
  e.preventDefault(); if (e.pointerType === 'touch') return;
  try { pad.setPointerCapture(e.pointerId); } catch {}
  padLast = e.timeStamp;
  if (pen.t === 'er') { padLive = 'er'; padErase(e); return; }
  padLive = {c: pen.c, w: PENW[pen.z] * PAD_W, h: pen.t === 'hl' ? 1 : 0, ...penKindProp(), p: padPt(e)};
  if (isPencil(padLive)) pencilLiveTo($('padLive'), padLive);
  else { $('padLive').setAttribute('d', strokePath(padLive)); $('padLive').setAttribute('fill', padLive.c); $('padLive').setAttribute('fill-opacity', strokeAlpha(padLive)); }
});
pad.addEventListener('pointermove', e => {
  if (!padLive) return; e.preventDefault();
  if (padLive === 'er') { padErase(e); return; }
  const list = e.getCoalescedEvents?.() || [];
  for (const ce of (list.length ? list : [e])) {
    if (ce.timeStamp <= padLast) continue; padLast = ce.timeStamp;
    const q = padPt(ce), P = padLive.p; if (Math.hypot(q[0] - P[P.length - 3], q[1] - P[P.length - 2]) < 0.25) continue;
    P.push(...q);
  }
  if (isPencil(padLive)) pencilLiveTo($('padLive'), padLive); else $('padLive').setAttribute('d', strokePath(padLive));
});
const padEnd = () => { if (padLive && padLive !== 'er') { padS.push(padLive); $('padCands').hidden = true; } padLive = null; drawPad(); };
pad.addEventListener('pointerup', padEnd); pad.addEventListener('pointercancel', padEnd);
pad.addEventListener('touchstart', e => { if ([...e.touches].some(t => t.touchType === 'stylus')) e.preventDefault(); }, {passive: false});
$('padClear').onclick = () => { padS = []; drawPad(); $('padCands').hidden = true; };
function closePad(apply) {
  $('padDlg').close();
  const n = cur?.nodes[padNode]; if (!n) return;
  if (apply) {
    const before = snap();
    if (!padS.length) n.ink = null;
    else {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const s of padS) { const m = (s.h ? s.w * 1.5 : s.w / 2) + 3; for (let i = 0; i < s.p.length; i += 3) { x0 = Math.min(x0, s.p[i] - m); y0 = Math.min(y0, s.p[i + 1] - m); x1 = Math.max(x1, s.p[i] + m); y1 = Math.max(y1, s.p[i + 1] + m); } }
      n.ink = {w: r1(x1 - x0), h: r1(y1 - y0), v: Date.now(), s: padS.map(s => ({...s, p: s.p.map((v, i) => i % 3 === 0 ? r1(v - x0) : i % 3 === 1 ? r1(v - y0) : v)}))};
    }
    if (!padNew) { undoS.push(before); redoS = []; }
  }
  padNode = null; render(); save();
}
$('padDone').onclick = () => padMode === 'text' ? convertPad() : closePad(true);
$('padCancel').onclick = () => closePad(false);
$('padDlg').addEventListener('cancel', e => { e.preventDefault(); closePad(false); });

/* ================= 내보내기 ================= */
function wrapText(ctx, text, W) {
  const out = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const tok of para.split(/(?<=\s)/)) {
      if (ctx.measureText(line + tok).width <= W) { line += tok; continue; }
      if (line) { out.push(line.trimEnd()); line = ''; }
      let t = tok;
      while (ctx.measureText(t).width > W && t.length > 1) {
        let k = t.length; while (k > 1 && ctx.measureText(t.slice(0, k)).width > W) k--;
        out.push(t.slice(0, k)); t = t.slice(k);
      }
      line = t;
    }
    out.push(line.trimEnd());
  }
  return out;
}
function fillStroke(ctx, s) {
  if (isPencil(s)) { const k = 0.75 + 0.5 * pencilPress(s); ctx.fillStyle = s.c; for (const [m, al] of PENCIL_L) { ctx.globalAlpha = al * k; ctx.fill(new Path2D(strokePath(s, m, 0.36))); } ctx.globalAlpha = 1; return; }
  ctx.globalAlpha = strokeAlpha(s); ctx.fillStyle = s.c; ctx.fill(new Path2D(strokePath(s))); ctx.globalAlpha = 1; }
function drawNodeTo(ctx, n, s, el) {
  const cs = getComputedStyle(el), x = n.x - s.w / 2, y = n.y - s.h / 2;
  const shp = shapeOf(n), bw = parseFloat(cs.borderTopWidth) || 0;
  if (shp === 'underline') {
    const bb = parseFloat(cs.borderBottomWidth) || 2.5;
    ctx.fillStyle = cs.borderBottomColor; ctx.fillRect(x, y + s.h - bb, s.w, bb);
  } else if (shp !== 'none') {
    ctx.beginPath();
    if (shp === 'ellipse') ctx.ellipse(n.x, n.y, (s.w - bw) / 2, (s.h - bw) / 2, 0, 0, Math.PI * 2);
    else ctx.roundRect(x + bw / 2, y + bw / 2, s.w - bw, s.h - bw, Math.min(parseFloat(cs.borderTopLeftRadius) || 0, s.h / 2));
    ctx.fillStyle = cs.backgroundColor; ctx.fill();
    if (bw) { ctx.lineWidth = bw; ctx.strokeStyle = cs.borderTopColor; ctx.stroke(); }
  }
  const tx = el.children[0];
  if (tx.textContent && tx.offsetHeight) {
    const ts = getComputedStyle(tx);
    ctx.font = `${ts.fontWeight} ${ts.fontSize} ${ts.fontFamily}`; ctx.fillStyle = ts.color;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const lh = parseFloat(ts.lineHeight) || parseFloat(ts.fontSize) * 1.35;
    const cx = x + bw + tx.offsetLeft + tx.offsetWidth / 2;
    wrapText(ctx, tx.textContent, tx.offsetWidth + 1).forEach((ln, i) => ctx.fillText(ln, cx, y + bw + tx.offsetTop + lh * (i + 0.5)));
  }
  const ik = el.children[1];
  if (n.ink && ik.offsetHeight) {
    const w = ik.firstChild.getBoundingClientRect().width / view.k, k = w / n.ink.w;
    ctx.save(); ctx.translate(x + bw + ik.offsetLeft + (ik.offsetWidth - w) / 2, y + bw + ik.offsetTop + 2); ctx.scale(k, k);
    n.ink.s.forEach(st => fillStroke(ctx, st)); ctx.restore();
  }
}
async function shareFile(blob, name) {
  const file = new File([blob], name, {type: blob.type});
  if ('ontouchend' in document && navigator.canShare?.({files: [file]})) {
    try { await navigator.share({files: [file]}); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const fileBase = () => titleOf(cur).replace(/[\\/:*?"<>|\n]+/g, ' ').trim().slice(0, 40) || 'mindmap';
/* 지도 전체를 캔버스(또는 같은 함수를 가진 SVG 기록기)에 그린다 */
function drawMapTo(ctx) {
  boardExport(ctx);
  ctx.lineCap = 'round';
  for (const p of $('links').querySelectorAll('path')) {
    if (p.classList.contains('tp')) { ctx.fillStyle = p.getAttribute('fill'); ctx.fill(new Path2D(p.getAttribute('d'))); continue; }
    if (p.classList.contains('ar')) { ctx.setLineDash([]); ctx.fillStyle = ctx.strokeStyle = p.getAttribute('fill'); ctx.lineWidth = 1; ctx.lineJoin = 'round'; const P = new Path2D(p.getAttribute('d')); ctx.fill(P); ctx.stroke(P); continue; }
    ctx.strokeStyle = p.getAttribute('stroke'); ctx.lineWidth = +p.getAttribute('stroke-width');
    ctx.setLineDash((p.getAttribute('stroke-dasharray') || '').split(' ').filter(Boolean).map(Number));
    ctx.stroke(new Path2D(p.getAttribute('d')));
  }
  ctx.setLineDash([]);
  for (const [id, el] of els) if (!el.hidden && cur.nodes[id] && sz.get(id)) drawNodeTo(ctx, cur.nodes[id], sz.get(id), el);
  cur.ink.forEach(s => fillStroke(ctx, s));
  window.exportAnchorInk?.(ctx); // 박스·도형에 붙은 펜 글씨
}
/* opt: sc(배율), bg(배경색 또는 'none'), box(이 영역만, 세계 좌표) */
async function exportPng(opt = {}) {
  finishEdit(true);
  const b = opt.box || bounds(); if (!b) return null;
  const M = opt.box ? 16 : 40, x0 = b.x0 - M, y0 = b.y0 - M, W = b.x1 - b.x0 + 2 * M, H = b.y1 - b.y0 + 2 * M;
  let sc = opt.sc || 2; if (W * H * sc * sc > 16e6) sc = Math.sqrt(16e6 / (W * H));
  const cv = document.createElement('canvas'); cv.width = Math.ceil(W * sc); cv.height = Math.ceil(H * sc);
  const ctx = cv.getContext('2d'), bg = opt.bg || window.themeBg?.() || '#ffffff';
  if (bg !== 'none') { ctx.fillStyle = bg; ctx.fillRect(0, 0, cv.width, cv.height); }
  ctx.setTransform(sc, 0, 0, sc, -x0 * sc, -y0 * sc);
  drawMapTo(ctx);
  return new Promise(r => cv.toBlob(r, 'image/png'));
}
$('mPng').onclick = async () => {
  $('moreMenu').hidden = true;
  const blob = await exportPng(); if (blob) await shareFile(blob, fileBase() + '.png');
};
$('mJson').onclick = async () => {
  $('moreMenu').hidden = true; finishEdit(true); flush();
  await shareFile(new Blob([JSON.stringify(cur)], {type: 'application/json'}), fileBase() + '.json');
};

/* ================= 시작 ================= */
window.addEventListener('DOMContentLoaded', () => { renderPenBars(); route(); }); // board.js·templates.js까지 읽은 뒤 시작
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
