/* v3.77 마인드맵 최종 묶음 (마인드맵 채널 handoff-final, 2026-12-17)
   12번 오류 안내 3단계: 1 정보띠(저절로 사라짐) · 2 경고띠(✕로 닫음) · 3 위험 대화상자 */
(() => {
  const host = document.createElement('div'); host.id = 'ntHost'; host.setAttribute('aria-live', 'polite'); document.body.append(host);
  // 메뉴·도구 막대를 가리지 않게: 화면 위쪽에 가로로 놓인 막대들 바로 아래에 띄움
  function place() {
    let top = 12;
    for (const el of document.querySelectorAll('.island,.subbar,#home .hbar,#home h1,#hmBand,#lastBk')) {
      if (!el.offsetParent && getComputedStyle(el).position !== 'fixed') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 120 || r.height === 0 || r.height > 160 || r.top > 160) continue; // 세로 막대·아래쪽 막대는 빼고
      top = Math.max(top, r.bottom + 8);
    }
    host.style.top = `calc(env(safe-area-inset-top, 0px) * 0 + ${Math.round(top)}px)`;
  }
  function notice(level, msg, opt = {}) {
    if (level >= 3) return askDlg({title: opt.title || '문제가 생겼어요', msg, buttons: opt.buttons || [{label: '확인', value: true, kind: 'danger'}]});
    const b = document.createElement('div'); b.className = 'ntBand ' + (level === 2 ? 'warn' : 'info'); b.setAttribute('role', level === 2 ? 'alert' : 'status');
    b.innerHTML = `<i aria-hidden="true">${level === 2 ? '!' : 'i'}</i><span></span>${opt.action ? '<button class="ntAct"></button>' : ''}<button class="ntX" aria-label="안내 닫기">×</button>`;
    b.querySelector('span').textContent = msg;
    if (opt.action) { const a = b.querySelector('.ntAct'); a.textContent = opt.action; a.onclick = async () => { close(); await opt.onAction?.(); }; }
    let tm; const close = () => { clearTimeout(tm); b.remove(); };
    b.querySelector('.ntX').onclick = close;
    // 같은 글이 이미 떠 있으면 하나만
    for (const o of host.children) if (o.querySelector('span')?.textContent === msg) o.remove();
    while (host.children.length >= 2) host.firstChild.remove();
    place(); host.append(b);
    if (level === 1) tm = setTimeout(close, (opt.secs || 5) * 1000);
    return {close};
  }
  window.notice = notice;
  addEventListener('resize', place); window.visualViewport?.addEventListener('resize', place);
  addEventListener('hashchange', () => setTimeout(place, 50));

  // 실패를 알리는 짧은 알림은 경고띠로 (사라지지 않고 남아 있게)
  const _toast = window.toast;
  window.toast = function (msg) {
    if (typeof msg === 'string' && /실패|못했어요|못 했어요|못해|꽉 찼|오류/.test(msg)) return notice(2, msg);
    return _toast.apply(this, arguments);
  };
  addEventListener('offline', () => notice(1, '인터넷이 끊겼어요. 이 기기에는 계속 저장돼요.', {secs: 6}));
  addEventListener('online', () => notice(1, '인터넷에 다시 연결됐어요.', {secs: 4}));

  const st = document.createElement('style'); st.id = 'finalStyle';
  st.textContent = `
#ntHost{position:fixed;left:50%;transform:translateX(-50%);width:min(560px,calc(100vw - 32px));z-index:60;display:flex;flex-direction:column;gap:8px;pointer-events:none}
.ntBand{pointer-events:auto;display:flex;align-items:center;gap:10px;padding:8px 8px 8px 14px;border-radius:14px;font-size:14px;line-height:1.4;box-shadow:0 6px 18px rgba(0,0,0,.12);border:1px solid}
.ntBand.info{background:#EEF4FF;border-color:#C9DAFB;color:#1D3A72}
.ntBand.warn{background:#FFF4E5;border-color:#F3C98B;color:#6B3A00}
.ntBand i{flex:none;width:22px;height:22px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-weight:700;font-size:13px;color:#fff}
.ntBand.info i{background:#2F5FC4}.ntBand.warn i{background:#A24A00}
.ntBand span{flex:1;min-width:0}
.ntBand button{min-height:36px;border-radius:999px;padding:0 12px;font-weight:600;background:transparent;border:0;color:inherit}
.ntBand .ntAct{background:#fff;border:1px solid currentColor}
.ntBand .ntX{min-width:36px;padding:0;font-size:18px;font-weight:400}
body.ui-dark .ntBand.info{background:#1E2A44;border-color:#34497A;color:#DCE6FF}
body.ui-dark .ntBand.warn{background:#3A2A14;border-color:#7A5420;color:#FFE3BD}
body.ui-dark .ntBand .ntAct{background:transparent}
.impFresh{padding:10px 12px;border-radius:14px;background:var(--press,rgba(27,29,36,.06))}
.impFresh b{display:block;font-size:14px}.impFresh small{display:block;font-size:13px;color:#5A5A64}
.impCmp{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:6px 0 10px}
.impCol{display:flex;flex-direction:column;gap:1px;padding:8px 10px;border:1px solid var(--line,#e2e2e6);border-radius:10px;font-size:13px;color:#5A5A64}
.impCol em{font-style:normal;font-size:12px}
.impCol.newer{color:inherit;font-weight:700;border-color:currentColor}
`;
  document.head.append(st);
})();

/* 11번 내보내기·가져오기 */
(() => {
  // OPML 개요 → 새 지도 (가져오기 화면에서 씀)
  window.opmlToMap = (txt, fname = '') => {
    const doc = new DOMParser().parseFromString(txt, 'text/xml');
    if (doc.querySelector('parsererror') || !doc.querySelector('opml')) throw new Error('OPML 파일을 읽지 못했어요');
    const m = newMapObj(), body = doc.querySelector('body'); m.auto = true;
    const tops = [...(body?.children || [])].filter(e => e.tagName === 'outline');
    const title = doc.querySelector('head > title')?.textContent?.trim() || fname.replace(/\.(opml|xml)$/i, '');
    const attr = e => (e.getAttribute('text') || e.getAttribute('title') || '').trim();
    let rootSrc = null;
    if (tops.length === 1) { rootSrc = tops[0]; m.nodes[m.root].t = attr(tops[0]) || title; }
    else m.nodes[m.root].t = title || '가져온 개요';
    let o = 0;
    const add = (el, pid) => [...el.children].filter(c => c.tagName === 'outline').forEach((c, i) => {
      const id = uid(); m.nodes[id] = {id, p: pid, x: 0, y: 0, t: attr(c), o: i}; o++; add(c, id); });
    rootSrc ? add(rootSrc, m.root) : tops.forEach((c, i) => { const id = uid(); m.nodes[id] = {id, p: m.root, x: 0, y: 0, t: attr(c), o: i}; add(c, id); });
    m.name = ''; m.named = false; delete m.id; // 불러오기 쪽에서 새 id를 붙임
    m.id = undefined; return [m];
  };
  // 내보내기 형식: 다시 고칠 수 있는 파일(.json)이 맨 앞·기본, PDF, 그림, 개요 순으로 묶음
  const dlg = document.getElementById('expDlg'), seg = dlg?.querySelector('[data-o="fmt"]'); if (!seg) return;
  const B = v => seg.querySelector(`[data-v="${v}"]`);
  const lab = {json: '다시 고칠 수 있는 파일 (.json)', pdf: 'PDF (선 그대로)', png: '그림 PNG', svg: '그림 SVG', opml: '개요 OPML', md: '개요 Markdown', txt: '개요 텍스트'};
  for (const [v, l] of Object.entries(lab)) if (B(v)) B(v).textContent = l;
  ['json', 'pdf', 'png', 'svg', 'opml', 'md', 'txt', 'html'].forEach(v => B(v) && seg.append(B(v)));
  const rg = dlg.querySelector('[data-o="range"]');
  if (rg) { const a = rg.querySelector('[data-v="all"]'), s = rg.querySelector('[data-v="sel"]'); if (a) a.textContent = '이 지도'; if (s) s.textContent = '고른 가지'; }
  if (!ls.get('exp') && window._EXP) window._EXP.fmt = 'json';
  const loss = {opml: '빠지는 것: 손글씨·색·위치 (보드 요소·사진도 빠져요)', md: '빠지는 것: 손글씨·색·위치 (사진·연결선도 빠져요)', txt: '빠지는 것: 손글씨·색·위치 (메모·사진도 빠져요)', json: '빠지는 것 없음 · 이 앱에서 그대로 다시 고칠 수 있어요'};
  const prev = window.expUIHook;
  window.expUIHook = () => { prev?.(); const E = window._EXP, el = document.getElementById('expLoss'); if (el && loss[E.fmt]) el.textContent = loss[E.fmt]; };
})();

/* C13-a·b·c 화면 상태 되살리기: 지도 ID·확대·위치·도구·입력 중 글을 데이터와 다른 키에 작게 저장 */
(() => {
  const KEY = 'vstate';
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };
  const write = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} };
  function snapState() {
    if (!cur) return write({v: APP_VERSION, home: true});
    const o = {v: APP_VERSION, map: cur.id, view: {x: Math.round(view.x), y: Math.round(view.y), k: +view.k.toFixed(3)}, tool: mode};
    if (editing && els.get(editing)) o.draft = {id: editing, map: cur.id, t: els.get(editing).children[0].innerText};
    write(o);
  }
  // C13-b: 화면 상태는 화면을 떠날 때(hidden), 입력 중 글은 1초마다. unload에는 기대지 않음
  document.addEventListener('visibilitychange', () => { if (document.hidden) snapState(); });
  addEventListener('pagehide', snapState);
  setInterval(() => { if (editing && cur) snapState(); }, 1000);
  addEventListener('hashchange', () => setTimeout(snapState, 300));

  // 시작할 때 늘 되살림 (팝업·확인 창은 되살리지 않음). 앱 버전이 바뀌면 화면 상태만 버림
  window.addEventListener('DOMContentLoaded', () => setTimeout(async () => {
    const s = read(); if (!s || s.home) return;
    if (s.v !== APP_VERSION) { localStorage.removeItem(KEY); return; }
    if (location.hash.slice(1).startsWith('m-') && location.hash.slice(3) !== s.map) return; // 다른 지도 주소로 열었으면 그쪽이 먼저
    const m = s.map && await dbGet(s.map).catch(() => null);
    if (!m || m.trash) { localStorage.removeItem(KEY); window.notice?.(1, '마지막 위치를 찾지 못해 처음 화면을 열었어요'); return; }
    if (!cur || cur.id !== m.id) { location.hash = 'm-' + m.id; await new Promise(r => setTimeout(r, 400)); }
    if (!cur || cur.id !== m.id) return;
    if (s.view && isFinite(s.view.k)) { view = {...s.view}; applyView(); if (typeof rootOnScreen === 'function' && !rootOnScreen()) fit(); }
    if (s.tool && s.tool !== mode && typeof setMode === 'function') try { setMode(s.tool, true); } catch (e) {}
    const d = s.draft;
    if (d && d.map === m.id && cur.nodes[d.id] && (cur.nodes[d.id].t || '') !== d.t.trim()) {
      const before = cur.nodes[d.id].t || '';
      cur.nodes[d.id].t = d.t.trim(); render(); save();
      window.notice?.(1, '쓰던 글을 되살렸어요', {secs: 10, action: '되돌리기', onAction: () => { if (cur?.nodes[d.id]) { cur.nodes[d.id].t = before; render(); save(); } }});
    }
  }, 300));
})();
