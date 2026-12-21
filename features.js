/* v3.26 시안 기능 모음: 휴지통(30일)·지운 뒤 되돌리기, 마지막 백업 시각, 진단은 메뉴 맨 아래 '고급' */
(() => {
  const DAY = 864e5, KEEP = 30 * DAY;
  /* ---------- 휴지통: 따로 두는 IndexedDB (기존 지도 저장소는 건드리지 않음) ---------- */
  let tdb;
  const topen = () => tdb || (tdb = new Promise((ok, no) => {
    const r = indexedDB.open('pencil-mindmap-trash', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('maps', {keyPath: 'id'});
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  }));
  const tx = async (mode, fn) => { const d = await topen(); return new Promise((ok, no) => { const t = d.transaction('maps', mode), s = t.objectStore('maps'); const q = fn(s); t.oncomplete = () => ok(q?.result); t.onerror = () => no(t.error); }); };
  const trashAll = () => tx('readonly', s => s.getAll());
  const trashPut = m => tx('readwrite', s => s.put(m));
  const trashDel = id => tx('readwrite', s => s.delete(id));
  async function purge() { try { const now = Date.now(); for (const t of await trashAll() || []) if (now - t.trashedAt > KEEP) await trashDel(t.id); } catch (e) {} }

  async function restoreMap(id) {
    const t = (await trashAll()).find(x => x.id === id); if (!t) return;
    const {trashedAt: _t, ...m} = t; m.updated = Date.now(); // 다른 기기의 '지움'보다 새것으로
    await dbPut(m); const T = ls.get('tomb') || {}; delete T[id]; ls.set('tomb', T);
    await trashDel(id); window.onMapSaved?.();
  }

  /* 지운 뒤 잠깐 뜨는 되돌리기 알림 */
  function undoBar(msg, onUndo) {
    document.getElementById('ftUndo')?.remove();
    const b = document.createElement('div'); b.id = 'ftUndo'; b.setAttribute('role', 'status');
    b.innerHTML = `<span></span><button type="button">되돌리기</button>`; b.firstChild.textContent = msg;
    let tm = setTimeout(() => b.remove(), 7000);
    b.querySelector('button').onclick = async () => { clearTimeout(tm); b.remove(); await onUndo(); };
    document.body.append(b);
  }
  window.ftUndoBar = undoBar; // v3.25 A19: 끌어서 부모 바꾼 뒤에도 같은 알림

  // 홈의 삭제 → 휴지통으로 (원래 동작은 막고 대신 처리)
  $('mapList').addEventListener('click', async e => {
    const del = e.target.closest('[data-del]'); if (!del) return;
    e.stopImmediatePropagation(); e.preventDefault();
    const m = await dbGet(del.dataset.del); if (!m) return;
    if (!(await askDlg({title: '휴지통으로 옮기기', msg: `'${titleOf(m)}'을(를) 휴지통으로 옮길까요? 30일 동안 휴지통에서 되살릴 수 있어요.`, buttons: [{label: '취소'}, {label: '휴지통으로', value: true, kind: 'danger'}]}))) return;
    try { await trashPut({...m, trashedAt: Date.now()}); } catch (err) { toast('휴지통에 넣지 못해 지우지 않았어요'); return; }
    await dbDel(m.id); window.onMapDeleted?.(m.id); await showHome();
    undoBar(`'${titleOf(m)}'을(를) 휴지통으로 옮겼어요`, async () => { await restoreMap(m.id); showHome(); });
  }, true);

  async function openTrash() {
    const list = (await trashLive()).sort((a, b) => b.trashedAt - a.trashedAt);
    let d = document.getElementById('trashDlg');
    if (!d) { d = document.createElement('dialog'); d.id = 'trashDlg'; document.body.append(d); }
    const left = t => Math.max(0, Math.ceil((t.trashedAt + KEEP - Date.now()) / DAY));
    d.innerHTML = `<h3>휴지통${list.length ? ' ' + list.length + '개' : ''}</h3><p class="tsub">지운 마인드맵은 30일 동안 여기 있다가 저절로 사라져요.</p>
      <div class="tlist">${list.length ? list.map(t => `<div class="trow" data-id="${esc(t.id)}"><div><b>${esc(titleOf(t))}</b><small>${fmtDate(t.trashedAt)}에 지움 · <span class="${left(t) <= 7 ? 'tsoon' : ''}">${left(t)}일 후 삭제</span></small></div>
      <button data-act="rs">되살리기</button><button data-act="rm" class="danger">영구 삭제</button></div>`).join('') : '<p class="tempty">휴지통이 비어 있어요.</p>'}</div>
      <div class="tfoot">${list.length ? '<button data-act="empty" class="danger">모두 비우기</button>' : ''}<span></span><button data-act="close">닫기</button></div>`;
    d.onclick = async e => {
      const b = e.target.closest('button'); if (!b) { if (e.target === d) d.close(); return; }
      const id = b.closest('.trow')?.dataset.id, act = b.dataset.act;
      if (act === 'close') return d.close();
      if (act === 'rs') { await restoreMap(id); toast('원래 자리로 되살렸어요'); d.close(); showHome(); return; }
      if (act === 'rm') { if (!(await askDlg({title: '영구 삭제', msg: '이 마인드맵을 완전히 지울까요? 되돌릴 수 없어요.', buttons: [{label: '취소'}, {label: '영구 삭제', value: true, kind: 'danger'}]}))) return; await trashDel(id); openTrash(); return; }
      if (act === 'empty') { if (!(await askDlg({title: '휴지통 비우기', msg: `휴지통의 마인드맵 ${list.length}개를 완전히 지울까요? 되돌릴 수 없어요.`, buttons: [{label: '취소'}, {label: '모두 지우기', value: true, kind: 'danger'}]}))) return; for (const t of list) await trashDel(t.id); openTrash(); }
    };
    if (!d.open) d.showModal();
  }
  window.openTrash = openTrash;

  /* ---------- 마지막 백업 시각 ---------- */
  function ago(t) {
    const s = (Date.now() - t) / 1000;
    if (s < 60) return '방금'; if (s < 3600) return Math.floor(s / 60) + '분 전';
    if (s < 86400) return Math.floor(s / 3600) + '시간 전'; return Math.floor(s / 86400) + '일 전';
  }
  function backupLine() {
    const home = $('home'); if (!home || home.hidden) return;
    let el = document.getElementById('lastBk');
    if (!el) { el = document.createElement('p'); el.id = 'lastBk'; $('mapList').before(el); }
    const t = ls.get('lastBackup');
    el.innerHTML = `<span></span> <button type="button" id="trashBtn">휴지통</button>`;
    el.firstChild.textContent = t ? `마지막 백업: ${fmtDate(t)}` : '';
    el.classList.toggle('old', !!t && Date.now() - t > 7 * DAY); // v3.42 백업 기록이 없으면 위 안내 띠가 말해 주므로 빈 주황 띠는 안 보임
    el.querySelector('#trashBtn').onclick = openTrash;
    trashLive().then(l => { const b = el.querySelector('#trashBtn'); if (b) b.textContent = l.length ? `휴지통 ${l.length}개` : '휴지통'; }).catch(() => {});
  }
  // v3.39 휴지통 숫자는 한 곳(따로 둔 휴지통)에서만 읽음: 예전 방식(지도에 trash 표시)으로 남은 지도는 이쪽으로 옮김
  async function migrateOldTrash() {
    try { for (const m of await dbAll()) if (m.trash) { const {trash, ...rest} = m; await trashPut({...rest, trashedAt: trash}); await dbDel(m.id); window.onMapDeleted?.(m.id); } } catch (e) {}
  }
  const trashLive = async () => { await purge(); return (await trashAll() || []).filter(t => Date.now() - t.trashedAt <= KEEP); };
  const _sh = showHome;
  showHome = async function (...a) { await migrateOldTrash(); const r = await _sh.apply(this, a); try { backupLine(); } catch (e) {} return r; };
  new MutationObserver(() => backupLine()).observe($('mapList'), {childList: true});

  /* ---------- 진단은 메뉴 맨 아래 '고급'으로 ---------- */
  document.addEventListener('DOMContentLoaded', () => {
    const M = $('moreMenu'); if (!M) return;
    const items = ['mDiag', 'mDiagLog'].map(id => M.querySelector('#' + id)).filter(Boolean);
    if (!items.length) return;
    const old = items[0].closest('.msec');
    const s = document.createElement('div'); s.className = 'msec madv'; s.innerHTML = '<h5>고급</h5>'; s.append(...items);
    const dz = M.querySelector('.mdanger'); dz ? M.insertBefore(s, dz) : M.insertBefore(s, $('mVer') || null);
    const h = old?.querySelector('h5'); if (h && h.textContent === '도움말·진단') h.textContent = '도움말';
    if (old && !old.querySelector('button')) old.remove();
    const mk = (id, txt, fn, ic) => { const b = document.createElement('button'); b.id = id; b.textContent = txt; b.onclick = () => { M.hidden = true; fn(); }; if (ic) { b.dataset.ic = 'x'; b.style.setProperty('--ic', `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'>${ic}</svg>`)}")`); } return b; };
    const anchor = M.querySelector('#mDesign') || M.querySelector('#mTheme');
    const bF = mk('mFocus', '집중 보기 (고른 가지만)', () => setFocus(!focusOn), "<circle cx='12' cy='12' r='3'/><path d='M3 8V4h4M21 8V4h-4M3 16v4h4M21 16v4h-4'/>");
    const bH = mk('mHist', '되돌리기 기록', openHistory, "<path d='M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4'/><path d='M12 8v4l3 2'/>");
    if (anchor) anchor.after(bF, bH);
    try { if (typeof COMMANDS !== 'undefined') COMMANDS.push(['집중 보기 켜기/끄기', '', 'focus 집중 가지 포커스', () => setFocus(!focusOn)], ['되돌리기 기록', '', 'history undo 실행 취소 기록 단계', openHistory]); } catch (e) {}
    try { if (typeof COMMANDS !== 'undefined') COMMANDS.push(['휴지통 열기', '', 'trash 휴지통 지운 복원 되살리기', () => { location.hash = ''; setTimeout(openTrash, 200); }]); } catch (e) {}
  });

  /* ---------- 집중 보기: 고른 가지만 또렷하게 ---------- */
  let focusOn = false;
  function applyFocus() {
    const layer = $('nodes'); if (!layer || !cur) return;
    let keep = null;
    if (focusOn && sel && cur.nodes[sel] && sel !== cur.root) {
      let top = sel; while (cur.nodes[top]?.p && cur.nodes[top].p !== cur.root) top = cur.nodes[top].p;
      keep = new Set([cur.root]); const st = [top];
      while (st.length) { const id = st.pop(); keep.add(id); for (const c of (CH.get(id) || [])) st.push(typeof c === 'string' ? c : c.id); }
    }
    for (const el of layer.children) el.classList.toggle('ftDim', !!keep && !keep.has(el.dataset.id));
    for (const el of $('links')?.querySelectorAll('[data-n]') || []) el.classList.toggle('ftDim', !!keep && !keep.has(el.dataset.n));
    document.body.classList.toggle('ftFocus', focusOn);
  }
  function setFocus(on) {
    focusOn = on; applyFocus();
    const b = document.getElementById('mFocus'); if (b) b.textContent = on ? '집중 보기 끄기' : '집중 보기 (고른 가지만)';
    toast(on ? (sel && sel !== cur?.root ? '집중 보기: 고른 가지만 보여요' : '집중 보기: 주제를 고르면 그 가지만 보여요') : '집중 보기를 껐어요');
  }
  const _render = render;
  render = function (...a) { const r = _render.apply(this, a); try { applyFocus(); } catch (e) {} return r; };
  document.addEventListener('pointerup', () => { if (focusOn) setTimeout(applyFocus, 0); }, true);
  window.addEventListener('hashchange', () => { if (focusOn) { focusOn = false; document.body.classList.remove('ftFocus'); const b = document.getElementById('mFocus'); if (b) b.textContent = '집중 보기 (고른 가지만)'; } });

  /* ---------- 되돌리기 기록 목록 ---------- */
  function openHistory() {
    if (!cur) return;
    let d = document.getElementById('histDlg');
    if (!d) { d = document.createElement('dialog'); d.id = 'histDlg'; document.body.append(d); }
    const cnt = s => { try { const o = JSON.parse(s); return `주제 ${Math.max(0, Object.keys(o.n || {}).length - 1)}개 · 요소 ${Object.keys(o.it || {}).length}개 · 필기 ${(o.i || []).length}개`; } catch (e) { return ''; } };
    // v3.39 미리보기: 그 단계의 실제 가지 수·하위 주제 수만큼 그림
    const thumb = str => { try {
      const o = JSON.parse(str), N = o.n || {}, root = o.r && N[o.r] ? o.r : Object.keys(N).find(k => !N[k].p); if (!root) return '';
      const kids = {}; for (const n of Object.values(N)) if (n.p && N[n.p]) (kids[n.p] ||= []).push(n);
      for (const k in kids) kids[k].sort((a, b) => (a.o || 0) - (b.o || 0));
      const top = kids[root] || [], W = 96, H = 60, cx = W / 2, cy = H / 2, PAL = ['#5856d6', '#2b8a3e', '#e8590c', '#1c7ed6', '#d6336c', '#0c8599'];
      let out = '';
      top.forEach((t, i) => {
        const a = (i / Math.max(1, top.length)) * Math.PI * 2 - Math.PI / 2, x = cx + Math.cos(a) * 24, y = cy + Math.sin(a) * 17, c = PAL[i % PAL.length];
        out += `<path d="M${cx} ${cy}L${x.toFixed(1)} ${y.toFixed(1)}" stroke="${c}" stroke-width="1.6"/>`;
        const sub = kids[t.id] || [];
        sub.forEach((u, j) => { const b = a + (j - (sub.length - 1) / 2) * .38, x2 = x + Math.cos(b) * 13, y2 = y + Math.sin(b) * 10;
          out += `<path d="M${x.toFixed(1)} ${y.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="${c}" stroke-width="1"/><circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="1.6" fill="${c}"/>`; });
        out += `<rect x="${(x - 5).toFixed(1)}" y="${(y - 2.5).toFixed(1)}" width="10" height="5" rx="2" fill="#fff" stroke="${c}"/>`;
      });
      return `<svg class="hthumb" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" fill="none" aria-hidden="true">${out}<rect x="${cx - 8}" y="${cy - 3.5}" width="16" height="7" rx="3" fill="#fff" stroke="#1d1d1f" stroke-width="1.4"/></svg>`;
    } catch (e) { return ''; } };
    const rows = undoS.slice().reverse().slice(0, 50);
    d.innerHTML = `<h3>되돌리기 기록</h3><p class="tsub">누르면 그 단계로 돌아가요. 다시 실행으로 되돌아올 수 있어요.</p>
      <div class="tlist"><div class="trow now">${thumb(snap())}<div><b>지금</b><small>${cnt(snap())}</small></div></div>
      ${rows.length ? rows.map((s, i) => `<div class="trow">${thumb(s)}<div><b>${i + 1}단계 전</b><small>${cnt(s)}</small></div><button data-k="${i + 1}">여기로</button></div>`).join('') : '<p class="tempty">아직 되돌릴 기록이 없어요.</p>'}</div>
      <div class="tfoot"><span></span><button data-act="close">닫기</button></div>`;
    d.onclick = e => {
      const b = e.target.closest('button'); if (!b) { if (e.target === d) d.close(); return; }
      if (b.dataset.act === 'close') return d.close();
      const k = +b.dataset.k; for (let i = 0; i < k; i++) undo(); d.close(); toast(`${k}단계 전으로 돌아갔어요`);
    };
    if (!d.open) d.showModal();
  }
  window.openUndoHist = openHistory; window.focusBranch = () => setFocus(true); window.endFocus = () => setFocus(false);

  /* ---------- 방사형 배치: 중심에서 사방으로 ---------- */
  try {
    LAYS.push(['radial', '방사형']);
    LY_ICON.radial = '<circle cx="21" cy="12" r="3.5"/><path d="M21 8.5V3M21 15.5V21M17.5 12H9M24.5 12H33M18.5 9.5 13 4.5M23.5 9.5 29 4.5M18.5 14.5 13 19.5M23.5 14.5 29 19.5"/><circle cx="6" cy="12" r="2"/><circle cx="36" cy="12" r="2"/>';
  } catch (e) {}
  const _layoutAll = layoutAll;
  layoutAll = function () {
    if (layOf() !== 'radial') return _layoutAll.apply(this, arguments);
    const kidsOf = n => n.f ? [] : (CH.get(n.id) || []);
    LAYM = new Map(); LAYDECO = [];
    const S = id => sz.get(id) || {w: 80, h: 32};
    const leaves = new Map();
    const cnt = n => { const ks = kidsOf(n); const v = ks.length ? ks.reduce((a, k) => a + cnt(k), 0) : 1; leaves.set(n.id, v); return v; };
    for (const t of tops()) {
      cnt(t);
      const maxW = []; // 단계별 가장 넓은 주제
      const scan = (n, d) => { maxW[d] = Math.max(maxW[d] || 0, S(n.id).w); for (const k of kidsOf(n)) scan(k, d + 1); }; scan(t, 0);
      const R = [0]; for (let d = 1; d < maxW.length; d++) R[d] = R[d - 1] + (d === 1 ? S(t.id).w / 2 + 70 : maxW[d - 1] / 2 + 50) + maxW[d] / 2 * 0.6;
      const tot = leaves.get(t.id) || 1, minR = (tot * 46) / (2 * Math.PI); // 잎이 많으면 바깥 원을 키움
      if (R.length > 1 && R[R.length - 1] < minR) { const k = minR / R[R.length - 1]; for (let d = 1; d < R.length; d++) R[d] *= k; }
      const place = (n, d, a0, a1) => {
        const ks = kidsOf(n), all = ks.reduce((a, k) => a + leaves.get(k.id), 0) || 1; let a = a0;
        for (const k of ks) {
          const span = (a1 - a0) * leaves.get(k.id) / all, mid = a + span / 2;
          k.x = r1(t.x + Math.cos(mid) * R[d + 1]); k.y = r1(t.y + Math.sin(mid) * R[d + 1] * 0.82);
          LAYM.set(k.id, {k: 'rad'}); place(k, d + 1, a, a + span); a += span;
        }
      };
      place(t, 0, -Math.PI / 2, Math.PI * 1.5);
    }
  };
  const _layLink = layLink;
  layLink = function (n, m, p, ps, cs) {
    if (m.k !== 'rad') return _layLink.apply(this, arguments);
    const dx = n.x - p.x, dy = n.y - p.y, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
    const edge = (s, sg) => { const tx = Math.abs(ux) > 1e-6 ? s.w / 2 / Math.abs(ux) : 1e9, ty = Math.abs(uy) > 1e-6 ? s.h / 2 / Math.abs(uy) : 1e9; return sg * Math.min(tx, ty); };
    const a = edge(ps, 1), b = edge(cs, 1);
    const x1 = p.x + ux * a, y1 = p.y + uy * a, x2 = n.x - ux * b, y2 = n.y - uy * b;
    const mx = (x1 + x2) / 2 - uy * len * 0.06, my = (y1 + y2) / 2 + ux * len * 0.06;
    return {d: `M${r1(x1)} ${r1(y1)}Q${r1(mx)} ${r1(my)} ${r1(x2)} ${r1(y2)}`, heads: []};
  };
  document.addEventListener('DOMContentLoaded', () => { try { COMMANDS.push(['지도 배치: 방사형', '', '레이아웃 자동 정렬 방사 원형 radial', () => setLayout('radial')]); } catch (e) {} });

  /* ---------- 주제 삭제 뒤 되돌리기 알림 ---------- */
  const _delNode = delNode;
  delNode = function (id) {
    const n = cur?.nodes[id], before = undoS.length, name = n ? (n.t || '(이름 없는 주제)').slice(0, 20) : '';
    const sub = n ? subtree(id).length - 1 : 0;
    const r = _delNode.apply(this, arguments);
    if (n && !cur.nodes[id] && undoS.length > before) {
      const top = undoS[undoS.length - 1], mapId = cur.id;
      undoBar(`'${name}' 주제를 지웠어요${sub ? ` (하위 ${sub}개 포함)` : ''}`, () => {
        if (cur?.id === mapId && undoS[undoS.length - 1] === top) undo(); else toast('그 뒤에 바뀐 것이 있어 실행 취소(Ctrl+Z)로 되돌려 주세요');
      });
    }
    return r;
  };
  window.addEventListener('hashchange', () => document.getElementById('ftUndo')?.remove());

  /* ---------- 백업 불러오기: 같은 내용은 건너뛰고, 나머지는 새 지도로 ---------- */
  const sig = m => { try { return JSON.stringify([m.root, m.nodes, m.items || {}, m.ink || [], m.edges || {}, m.aink || []]); } catch (e) { return Math.random() + ''; } };
  $('importFile').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const txt = await f.text(); // v3.77 11번: OPML 개요도 같은 화면으로 불러옴
      const j = /^\s*</.test(txt) && window.opmlToMap ? window.opmlToMap(txt, f.name) : JSON.parse(txt);
      const list = (Array.isArray(j) ? j : j?.mindmaps || [j]).filter(m => m && typeof m.nodes === 'object' && m.nodes[m.root]);
      if (!list.length) throw new Error('마인드맵 파일이 아닙니다');
      const all = await dbAll(), have = new Set(all.map(sig)), byId = new Map(all.map(m => [m.id, m])), add = [], same = [];
      for (const m of list) (have.has(sig(m)) ? same : add).push(m);
      if (!add.length) { askDlg({title: '가져올 것이 없어요', msg: `파일의 마인드맵 ${list.length}개가 모두 이미 있어요.`}); return; }
      // v3.77 14번: 같은 지도(같은 id)가 다르게 고쳐져 있으면 지도마다 [둘 다 유지][바꾸기][건너뛰기], 기본 선택 없음
      const olds = new Map(); for (const m of add) { const o = m.id && byId.get(m.id); if (o) olds.set(m, o); }
      const fresh = add.filter(m => !olds.has(m));
      let pick = new Map();
      if (olds.size) { pick = await importConflicts(olds, fresh); if (!pick) return; }
      else {
        const names = add.slice(0, 5).map(m => '· ' + titleOf(m)).join('\n') + (add.length > 5 ? `\n· 그 밖에 ${add.length - 5}개` : '');
        if (!(await askDlg({title: '백업 불러오기', msg: `새 지도 ${add.length}개를 추가해요${same.length ? `, 이미 같은 내용인 ${same.length}개는 건너뛰어요` : ''}. 지금 있는 지도는 바꾸지 않아요.\n${names}`, buttons: [{label: '취소'}, {label: `${add.length}개 추가`, value: true, kind: 'pri'}]}))) return; }
      let n = 0, skip = 0; const undo = [];
      for (const m of add) {
        const how = olds.has(m) ? pick.get(m) : 'new';
        if (!how || how === 'skip') { skip++; continue; }
        const old = how === 'replace' ? olds.get(m) : null;
        if (how === 'keep') { const d = new Date(m.updated || Date.now()); m.name = `${titleOf(m)} (백업 ${d.getMonth() + 1}/${d.getDate()})`; m.named = true; }
        if (how !== 'replace') m.id = uid();
        m.updated = how === 'replace' ? Date.now() : (m.updated || Date.now()); m.ink ||= []; m.view = null; delete m.trash;
        await dbPut(m); n++; undo.push({id: m.id, old});
      }
      window.onMapSaved?.(); showHome();
      const msg = `${n}개를 가져왔어요` + (skip ? ` · ${skip}개 건너뜀` : '') + (same.length ? ` · ${same.length}개는 이미 있어 건너뜀` : '');
      if (!n) { toast(msg); return; }
      // 불러온 뒤 30초 동안 되돌리기
      window.notice ? window.notice(1, msg, {secs: 30, action: '되돌리기', onAction: async () => {
        for (const u of undo) { if (u.old) await dbPut({...u.old, updated: Date.now()}); else { await dbDel(u.id); window.onMapDeleted?.(u.id); } }
        window.onMapSaved?.(); showHome(); toast('가져오기를 되돌렸어요'); }}) : toast(msg);
    } catch (err) { askDlg({title: '가져오기 실패', msg: err.message}); }
  };

  const st = document.createElement('style'); st.id = 'ftStyle';
  st.textContent = `
#trashDlg .tsoon{color:#A24A00;font-weight:600}
#lastBk{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:2px 32px 10px;padding:0 4px;color:var(--mut,#6b6b72);font-size:13px}
#lastBk span{flex:1}
#lastBk.old span:not(:empty)::before{content:"";display:inline-block;width:7px;height:7px;border-radius:50%;background:#ff9500;margin-right:8px;vertical-align:1px}
#lastBk button{min-height:32px;padding:4px 12px;border-radius:999px;font-size:13px}
#ftUndo{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom) + 24px);transform:translateX(-50%);z-index:99;display:flex;gap:14px;align-items:center;background:rgba(28,28,30,.94);color:#fff;padding:10px 10px 10px 18px;border-radius:14px;font-size:14px;box-shadow:0 6px 24px rgba(0,0,0,.25);max-width:calc(100vw - 24px)}
#ftUndo button{background:transparent;color:#8ec5ff;border:0;font-weight:600;font-size:14px;min-height:36px;padding:0 10px}
#trashDlg{border:0;border-radius:16px;padding:20px;width:min(520px,calc(100vw - 32px));box-shadow:0 12px 40px rgba(0,0,0,.25)}
#trashDlg h3{margin:0 0 4px}
#trashDlg .tsub{margin:0 0 12px;color:var(--mut,#6b6b72);font-size:13px}
#trashDlg .tlist{max-height:50vh;overflow:auto;display:flex;flex-direction:column;gap:8px}
#trashDlg .trow{display:flex;gap:8px;align-items:center;padding:8px 10px;border:1px solid rgba(0,0,0,.08);border-radius:10px}
#trashDlg .trow>div{flex:1;min-width:0}
#trashDlg .trow b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#trashDlg .trow small{color:var(--mut,#6b6b72)}
#trashDlg .tfoot{display:flex;gap:8px;margin-top:14px}
#trashDlg .tfoot span{flex:1}
#trashDlg .danger{color:#d70015}
#trashDlg .tempty{color:var(--mut,#6b6b72);text-align:center;padding:18px 0}
body.dv-dark #lastBk button{background:#24242C;color:#ECECF1;border-color:#3a3a44}
#trashDlg button,#histDlg button{background:rgba(127,127,135,.16);color:inherit;border:0;border-radius:10px;min-height:36px;padding:0 14px;font:inherit;font-size:14px;cursor:pointer}
#trashDlg button.danger{color:#ff3b30}
#trashDlg,#histDlg{color:inherit}
#nodes .node.ftDim,#links .ftDim{opacity:.18;transition:opacity .2s}
body.ftFocus #items .item{opacity:.35}
#histDlg{border:0;border-radius:16px;padding:20px;width:min(460px,calc(100vw - 32px));box-shadow:0 12px 40px rgba(0,0,0,.25)}
#histDlg h3{margin:0 0 4px}#histDlg .tsub{margin:0 0 12px;color:var(--mut,#6b6b72);font-size:13px}
#histDlg .tlist{max-height:55vh;overflow:auto;display:flex;flex-direction:column;gap:6px}
#histDlg .trow{display:flex;gap:8px;align-items:center;padding:8px 10px;border:1px solid rgba(0,0,0,.08);border-radius:10px}
#histDlg .trow.now{background:rgba(0,113,227,.08)}#histDlg .trow>div{flex:1}#histDlg .trow b{display:block}#histDlg .trow small{color:var(--mut,#6b6b72)}
#histDlg .tfoot{display:flex;margin-top:14px}#histDlg .tfoot span{flex:1}#histDlg .tempty{color:var(--mut,#6b6b72);text-align:center;padding:12px 0}
body.dv-dark #histDlg{background:#24242C;color:#ECECF1}
body.dv-dark #trashDlg{background:#24242C;color:#ECECF1}
body.dv-dark #trashDlg .trow{border-color:#3a3a44}`;
  document.head.append(st);
  /* ---------- A22: 지금 무엇을 하는 중인지 (주제 글 쓰는 중 · 펜 쓰는 중) ---------- */
  const st2 = document.createElement('style'); st2.id = 'ftStyle2';
  st2.textContent = `#ftTool{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 74px);transform:translateX(-50%);z-index:40;display:flex;align-items:center;gap:8px;padding:5px 6px 5px 12px;border-radius:999px;background:rgba(29,29,31,.86);color:#fff;font-size:13px;box-shadow:0 4px 14px rgba(0,0,0,.18);pointer-events:auto}
#ftTool[hidden]{display:none}
#ftTool i{width:8px;height:8px;border-radius:50%;background:#34c759}
#ftTool button{background:rgba(255,255,255,.16);color:#fff;border:0;border-radius:999px;min-height:28px;padding:0 10px;font:inherit;font-size:12px;cursor:pointer}
#nodes .node.editing{outline:2px solid var(--blue,#0071e3);outline-offset:3px;border-radius:8px}
#gSync.gchip span{display:inline;font-size:13px;color:var(--mut,#6b6b72)}
#gSync.gchip{padding:0 8px}
body.dv-dark #gSync.gchip span{color:#A1A1AA}
#expPrev{margin:8px 0 0;max-height:180px;overflow:auto;padding:10px 12px;border-radius:10px;background:rgba(127,127,135,.12);font:12px/1.5 ui-monospace,Menlo,monospace;white-space:pre-wrap;word-break:break-all}
#expPrevImg{display:block;margin:8px auto 0;max-width:100%;max-height:180px;border-radius:10px;border:1px solid rgba(127,127,135,.25);object-fit:contain;background:#fff}
#expLoss{margin-top:2px;color:#b35c00}
body.dv-dark #expLoss{color:#ffb366}`;
  document.head.append(st2);
  const tool = document.createElement('div'); tool.id = 'ftTool'; tool.hidden = true; tool.setAttribute('role', 'status');
  tool.innerHTML = '<i></i><span></span><button type="button"></button>';
  document.addEventListener('DOMContentLoaded', () => document.body.append(tool));
  let toolKey = '';
  function toolUI() {
    const ed = document.getElementById('editor');
    const on = ed && !ed.hidden && typeof cur !== 'undefined' && cur;
    const ink = on && ed.classList.contains('inkmode');
    const typing = on && !ink && document.querySelector('#nodes .node.editing');
    const seg = ink && typeof fingerSegHTML === 'function' && phoneUI() ? fingerSegHTML(true) : '';
    const k = (ink ? 'ink' : typing ? 'type' : '') + (seg ? ':' + fingerMode() : '');
    if (k === toolKey) return; toolKey = k;
    tool.hidden = !k; if (!k) return;
    tool.classList.toggle('fm', !!seg);
    if (seg) { tool.innerHTML = seg; return; } // v3.38 휴대폰: 안내 알약이 "손가락으로 [쓰기 | 이동]" 바꾸기 단추
    if (!tool.querySelector('button:not(.fmB)')) tool.innerHTML = '<i></i><span></span><button type="button"></button>';
    tool.querySelector('span').textContent = ink ? '펜으로 쓰는 중' : '주제 글 쓰는 중';
    tool.querySelector('button').textContent = ink ? '선택으로' : '다 썼어요';
  }
  tool.addEventListener('pointerdown', e => e.preventDefault());
  window.toolUIRefresh = () => { toolKey = '#'; toolUI(); };
  tool.addEventListener('click', e => {
    if (!e.target.closest('button') || e.target.closest('[data-fm]')) return;
    if (toolKey === 'ink') { if (typeof setMode === 'function') setMode('edit'); }
    else if (typeof finishEdit === 'function') finishEdit();
    toolUI();
  });
  document.addEventListener('DOMContentLoaded', () => {
    const ed = document.getElementById('editor'); if (!ed) return;
    new MutationObserver(toolUI).observe(ed, {attributes: true, attributeFilter: ['class', 'hidden'], subtree: true});
  });
  window.addEventListener('hashchange', () => setTimeout(toolUI, 0));

  /* ---------- A9: 미니맵 자리(오른쪽·왼쪽)·크기(작게·보통·크게) ---------- */
  const MM = {s: [150, 98], m: [200, 130], l: [280, 182]};
  const st3 = document.createElement('style'); st3.id = 'ftStyle3';
  st3.textContent = `#minimap .mmo{position:absolute;top:3px;min-height:0;width:22px;height:22px;padding:0;border-radius:11px;font-size:11px;color:var(--mut,#6b6b72);background:#fffc;border:0;cursor:pointer;display:grid;place-items:center}
#minimap .mmo[data-o="side"]{left:3px}#minimap .mmo[data-o="size"]{left:28px}
body.mm-left #minimap:not(.umoved){right:auto!important;left:14px!important}
body.mm-right #minimap:not(.umoved){left:auto!important;right:14px!important}
body.dv-dark #minimap .mmo{background:#2c2c34cc;color:#A1A1AA}`;
  document.head.append(st3);
  function mmApply() {
    const m = document.getElementById('minimap'); if (!m) return;
    const o = ls.get('miniPos') || {}, [w, h] = MM[o.s] || MM.m, cv = m.querySelector('canvas');
    if (o.s && o.s !== 'm') { m.style.width = cv.style.width = w + 'px'; m.style.height = cv.style.height = h + 'px'; }
    else { m.style.width = m.style.height = cv.style.width = cv.style.height = ''; }
    document.body.classList.toggle('mm-left', o.side === 'l'); document.body.classList.toggle('mm-right', o.side === 'r');
    const sb = m.querySelector('[data-o="side"]'); if (sb) sb.title = '미니맵을 반대쪽으로';
    const zb = m.querySelector('[data-o="size"]'); if (zb) zb.title = '미니맵 크기: ' + ({s: '작게', l: '크게'}[o.s] || '보통') + ' (누르면 바꿈)';
    if (typeof drawMini === 'function') drawMini();
  }
  function mmSet(k) {
    const o = ls.get('miniPos') || {};
    if (k === 'side') { const m = document.getElementById('minimap'), r = m.getBoundingClientRect(); o.side = r.left + r.width / 2 < innerWidth / 2 ? 'r' : 'l'; }
    else o.s = {s: 'm', m: 'l', l: 's'}[o.s || 'm'];
    ls.set('miniPos', o); mmApply();
    if (typeof toast === 'function') toast(k === 'side' ? (o.side === 'l' ? '미니맵을 왼쪽에 둡니다' : '미니맵을 오른쪽에 둡니다') : '미니맵 크기: ' + ({s: '작게', l: '크게'}[o.s] || '보통'));
  }
  document.addEventListener('DOMContentLoaded', () => {
    const m = document.getElementById('minimap'); if (!m) return;
    m.insertAdjacentHTML('beforeend', '<button class="mmo" data-o="side" type="button" aria-label="미니맵 자리 바꾸기">⇆</button><button class="mmo" data-o="size" type="button" aria-label="미니맵 크기 바꾸기">⤢</button>');
    for (const ev of ['pointerdown', 'mousedown']) m.addEventListener(ev, e => { if (e.target.closest('.mmo')) e.stopPropagation(); }, true);
    m.addEventListener('click', e => { const b = e.target.closest('.mmo'); if (b) { e.stopPropagation(); mmSet(b.dataset.o); } });
    mmApply();
  });

  /* ---------- A10: 휴대폰에서 개요는 아래 시트(반/전체), 지도와 함께 보기 ---------- */
  const st4 = document.createElement('style'); st4.id = 'ftStyle4';
  st4.textContent = `@media (max-width:700px){
#layers:not(.umoved){left:0!important;right:0!important;top:auto!important;bottom:0!important;width:auto!important;height:46vh;border-radius:18px 18px 0 0!important;padding-bottom:env(safe-area-inset-bottom);transition:height .2s}
#layers.ftFull:not(.umoved){height:calc(100vh - env(safe-area-inset-top) - 64px)}
#layers .lyh{position:relative;padding-top:14px!important;cursor:pointer}
#layers .lyh::before{content:'';position:absolute;left:50%;top:5px;width:36px;height:5px;margin-left:-18px;border-radius:3px;background:rgba(127,127,135,.45)}
#layers .ftSheet{min-height:28px;padding:0 10px;border-radius:14px;border:0;background:rgba(127,127,135,.16);color:inherit;font:inherit;font-size:12px;cursor:pointer;margin-right:6px}
}
@media (min-width:701px){#layers .ftSheet{display:none}}`;
  document.head.append(st4);
  document.addEventListener('DOMContentLoaded', () => {
    const ly = document.getElementById('layers'), h = ly?.querySelector('.lyh'); if (!h) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ftSheet';
    const lab = () => { b.textContent = ly.classList.contains('ftFull') ? '반만 보기' : '크게 보기'; };
    b.onclick = e => { e.stopPropagation(); ly.classList.toggle('ftFull'); lab(); };
    h.insertBefore(b, h.querySelector('#lyX')); lab();
  });


  /* v3.34.2 세로 도구 모음과 왼쪽 막대(확대·자동 정렬/시간 배치·펜) 겹침 피하기
     모든 디자인 버전·가로·세로: 막대가 도구 모음과 겹치면 도구 모음 옆(세로)이나 아래(가로)로 비켜 둠.
     사용자가 직접 옮긴 막대(.umoved·.moved·.x)는 건드리지 않음. */
  {
    const rail = $('rail'), ED = $('editor');
    const KEEP = ['zoomBar', 'brPill', 'penDock'];
    const hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    const vis = el => el && !el.hidden && el.offsetParent !== null && el.getClientRects().length;
    let busy = false;
    const fix = () => {
      busy = false;
      const els = KEEP.map($).filter(Boolean);
      for (const el of els) if (el.dataset.dodge) { el.style.removeProperty('left'); el.style.removeProperty('top'); delete el.dataset.dodge; }
      if (ED.hidden) return;
      const ed = ED.getBoundingClientRect();
      // v3.38.1 펜 막대가 떠 있으면 확대·배치 막대는 그 아래로
      const pd = $('penDock');
      if (vis(pd)) { const p = pd.getBoundingClientRect(); for (const el of els) { if (el === pd || !vis(el) || el.matches('.umoved,.moved,.x')) continue; if (hit(el.getBoundingClientRect(), p)) { el.style.setProperty('top', (p.bottom - ed.top + 8) + 'px', 'important'); el.dataset.dodge = 1; } } }
      const r = vis(rail) ? rail.getBoundingClientRect() : {left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0};
      const vert = r.height > r.width;
      for (const el of vis(rail) ? els : []) {
        if (!vis(el) || el.matches('.umoved,.moved,.x')) continue;
        const e = el.getBoundingClientRect();
        if (!hit(e, r)) continue;
        if (vert) {
          const x = r.right - ed.left + 8;
          if (r.left - ed.left > ed.width / 2) el.style.setProperty('left', Math.max(8, r.left - ed.left - e.width - 8) + 'px', 'important');
          else el.style.setProperty('left', x + 'px', 'important');
        } else el.style.setProperty('top', (r.bottom - ed.top + 8) + 'px', 'important');
        el.dataset.dodge = 1;
      }
      // 비켜 둔 막대끼리 다시 겹치면 아래로 차례로 내림
      const moved = els.filter(el => el.dataset.dodge && vis(el)).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
      for (let i = 1; i < moved.length; i++) {
        const a = moved[i - 1].getBoundingClientRect(), b = moved[i].getBoundingClientRect();
        if (hit(a, b)) moved[i].style.setProperty('top', (a.bottom - ed.top + 8) + 'px', 'important');
      }
    };
    const later = () => { if (!busy) { busy = true; requestAnimationFrame(() => requestAnimationFrame(fix)); } };
    const mo = new MutationObserver(later);
    if (rail) mo.observe(rail, {attributes: true, attributeFilter: ['class', 'style', 'hidden'], childList: true});
    mo.observe(document.body, {attributes: true, attributeFilter: ['class']});
    for (const id of KEEP) { const el = $(id); if (el) mo.observe(el, {attributes: true, attributeFilter: ['class', 'hidden']}); }
    if (ED) mo.observe(ED, {attributes: true, attributeFilter: ['hidden']});
    addEventListener('resize', later); addEventListener('orientationchange', later); addEventListener('hashchange', later);
    later(); setTimeout(later, 600);
  }

    /* ---------- v3.37 끌어서 부모 바꾸기: 새 부모까지 점선, 다른 주제 이름은 피해 돌아감 ---------- */
  {
    const NS = 'http://www.w3.org/2000/svg';
    let svg = null;
    const box = id => { const n = cur.nodes[id], s = sz.get(id); return s && {x0: n.x - s.w / 2, y0: n.y - s.h / 2, x1: n.x + s.w / 2, y1: n.y + s.h / 2, cx: n.x, cy: n.y}; };
    const segHit = (a, b, r) => { // 선분이 상자와 겹치는지 (Liang–Barsky)
      let t0 = 0, t1 = 1; const dx = b[0] - a[0], dy = b[1] - a[1];
      for (const [p, q] of [[-dx, a[0] - r.x0], [dx, r.x1 - a[0]], [-dy, a[1] - r.y0], [dy, r.y1 - a[1]]]) {
        if (p === 0) { if (q < 0) return false; continue; }
        const t = q / p; if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
      }
      return true;
    };
    const edge = (B, to) => { // 상자 가장자리에서 출발
      const dx = to[0] - B.cx, dy = to[1] - B.cy, hw = (B.x1 - B.x0) / 2 + 4, hh = (B.y1 - B.y0) / 2 + 4;
      const k = Math.min(dx ? hw / Math.abs(dx) : 1e9, dy ? hh / Math.abs(dy) : 1e9, 1);
      return [B.cx + dx * k, B.cy + dy * k];
    };
    window.rpLine = (nid, tid, skip) => {
      if (!nid || !tid || !cur?.nodes[nid] || !cur.nodes[tid]) { svg?.replaceChildren(); return; }
      if (!svg) { svg = document.createElementNS(NS, 'svg'); svg.id = 'rpLine'; svg.setAttribute('class', 'layer'); svg.setAttribute('width', '1'); svg.setAttribute('height', '1'); $('links').after(svg); }
      const A = box(tid), B = box(nid); if (!A || !B) return;
      const P = 8, obs = [];
      for (const [id, el] of els) { if (el.hidden || id === tid || skip?.has(id)) continue; const b = box(id); if (b) obs.push({x0: b.x0 - P, y0: b.y0 - P, x1: b.x1 + P, y1: b.y1 + P}); }
      const clear = pts => { for (let i = 1; i < pts.length; i++) for (const o of obs) if (segHit(pts[i - 1], pts[i], o)) return false; return true; };
      const route = mids => { const a = edge(A, mids[0] || [B.cx, B.cy]), b = edge(B, mids[mids.length - 1] || [A.cx, A.cy]); return [a, ...mids, b]; };
      const cands = [[], [[B.cx, A.cy]], [[A.cx, B.cy]]];
      const blk = obs.filter(o => segHit([A.cx, A.cy], [B.cx, B.cy], o));
      for (const o of blk) {
        for (const y of [o.y0 - 10, o.y1 + 10]) cands.push([[A.cx, y], [B.cx, y]]);
        for (const x of [o.x0 - 10, o.x1 + 10]) cands.push([[x, A.cy], [x, B.cy]]);
      }
      const ys = [Math.min(A.y0, B.y0, ...blk.map(o => o.y0)) - 14, Math.max(A.y1, B.y1, ...blk.map(o => o.y1)) + 14];
      for (const y of ys) cands.push([[A.cx, y], [B.cx, y]]);
      let pts = null;
      for (const m of cands) { const r = route(m); if (clear(r)) { pts = r; break; } }
      pts ||= route([]);
      const w = 2 / Math.max(view.k, .3);
      svg.innerHTML = `<path d="M${pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L')}" fill="none" stroke="var(--blue)" stroke-width="${w.toFixed(2)}" stroke-dasharray="${(w * 3).toFixed(1)} ${(w * 2.5).toFixed(1)}" stroke-linejoin="round" stroke-linecap="round"/>`;
    };
  }
  purge();
})();
