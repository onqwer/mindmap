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

/* v3.79 최종 17번: 설정 › 저장 공간(보호·사용량·사진 많은 지도·밀린 저장·안내띠 다시 보기·백업), 밀린 저장 바로 처리, 단축키 ⌘/ */
(() => {
  const st = document.createElement('style');
  st.textContent = `.askDlg p{white-space:pre-line}
#stDlg{border:0;border-radius:20px;padding:20px;width:min(480px,calc(100vw - 24px));max-height:min(88vh,720px);box-shadow:0 12px 40px #0004;box-sizing:border-box;overflow:auto}
#stDlg::backdrop{background:#0004}#stDlg h3{margin:0 0 12px;font-size:18px}
#stDlg .stRow{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0;border-top:1px solid var(--line,#e2e2e6);font-size:14px}
#stDlg .stRow:first-of-type{border-top:0}#stDlg .stRow small{display:block;color:#5A5A64;font-size:12.5px;margin-top:2px}
#stDlg .stRow b.no{color:#9A4A00}#stDlg ol{margin:4px 0 0;padding-left:20px;font-size:13px;color:#5A5A64}#stDlg ol li{margin:2px 0}
#stDlg button{min-height:40px;padding:0 14px;border-radius:12px;white-space:nowrap}
#stDlg .stFoot{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;margin-top:14px}
body.ui-dark #stDlg{background:#24242C;color:#ECECF1}body.ui-dark #stDlg .stRow small,body.ui-dark #stDlg ol{color:#B4B4BE}`;
  document.head.append(st);
  // 밀린 저장: 실패했거나 아직 쓰지 않은 저장
  let pendFail = false;
  const prevFail = window.onSaveFail;
  window.onSaveFail = e => { pendFail = true; prevFail?.(e); };
  let asked = false;
  const prevSaved = window.onMapSaved;
  window.onMapSaved = (...a) => {
    pendFail = false; prevSaved?.(...a);
    if (!asked) { asked = true; (async () => { try { if (navigator.storage?.persist && !(await navigator.storage.persisted())) ls.set('persist', await navigator.storage.persist()); } catch {} })(); } // 첫 저장 때 저장소 보호 요청
  };
  const pending = () => pendFail || (typeof saveT !== 'undefined' && !!saveT);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && cur && pending()) { try { pendFail ? save() : flush(); } catch {} } });
  window.addEventListener('online', () => { if (cur && pendFail) { try { save(); } catch {} } });

  const fmtMB = b => { const mb = b / 1048576; return mb < 0.1 ? '0.1MB 미만' : (mb < 10 ? mb.toFixed(1) : Math.round(mb)) + 'MB'; };
  const dlg = document.createElement('dialog'); dlg.id = 'stDlg'; document.body.append(dlg);
  async function openStore() {
    dlg.innerHTML = '<h3>저장 공간</h3><div id="stBody">확인 중…</div><div class="stFoot"><button id="stBk" class="pri">지금 백업 파일 만들기 (.json)</button><button id="stX">닫기</button></div>';
    dlg.querySelector('#stX').onclick = () => dlg.close();
    dlg.querySelector('#stBk').onclick = () => { dlg.close(); window.backupAll?.(); };
    dlg.addEventListener('keydown', e => e.stopPropagation());
    dlg.showModal();
    let prot = false, est = null, maps = [];
    try { prot = navigator.storage?.persisted ? await navigator.storage.persisted() : false; } catch {}
    try { est = navigator.storage?.estimate ? await navigator.storage.estimate() : null; } catch {}
    try { maps = (await dbAll()).filter(m => !m.trash); } catch {}
    const pics = maps.map(m => ({m, b: Object.values(m.imgs || {}).reduce((s, v) => s + (typeof v === 'string' ? v.length : 0), 0)})).filter(x => x.b > 0).sort((a, b) => b.b - a.b).slice(0, 5);
    const used = est && est.usage != null ? fmtMB(est.usage) : maps.reduce((s, m) => s + JSON.stringify(m).length, 0) ? fmtMB(maps.reduce((s, m) => s + JSON.stringify(m).length, 0)) : '알 수 없음';
    const pend = pending();
    const body = dlg.querySelector('#stBody'); if (!body) return;
    body.innerHTML = `<div class="stRow"><span>저장소 보호<small>${prot ? '브라우저가 공간이 부족해도 지도를 지우지 않아요' : '공간이 부족하면 브라우저가 지울 수 있어요. 홈 화면에 추가하면 보호돼요'}</small></span><b class="${prot ? '' : 'no'}">${prot ? '보호됨' : '보호 안 됨'}</b></div>`
      + `<div class="stRow"><span>사용량<small>지도 ${maps.length}개</small></span><b>${used}</b></div>`
      + `<div class="stRow"><span style="flex:1">사진 많은 지도${pics.length ? '<ol>' + pics.map(x => `<li>${esc(titleOf(x.m))} · ${fmtMB(x.b * 0.75)}</li>`).join('') + '</ol>' : '<small>사진이 든 지도가 없어요</small>'}</span></div>`
      + `<div class="stRow"><span>밀린 저장<small>앱이 다시 앞으로 오면 밀린 저장을 바로 처리해요</small></span>${pend ? '<button id="stNow">지금 저장</button>' : '<b>밀린 저장 없음</b>'}</div>`
      + `<div class="stRow"><span>홈 화면 추가 안내띠<small>Safari 탭으로 열었을 때만 보여요</small></span><button id="stAgain">다시 보기</button></div>`;
    body.querySelector('#stNow')?.addEventListener('click', () => { try { pendFail ? save() : flush(); } catch {} setTimeout(openStore, 600); });
    body.querySelector('#stAgain').onclick = () => { ls.set('hmBand', {n: 0, t: 0}); if (!document.body.classList.contains('do-hmb-on') && typeof setOpt === 'function') setOpt('hmb', 'on'); dlg.close(); toast('홈 화면 안내를 다시 띄웠어요'); };
  }
  window.openStore = openStore;
  document.addEventListener('DOMContentLoaded', () => {
    // 디자인(설정) 창 맨 아래와 홈 저장 공간 줄에서 열기
    const dv = $('dvDlg');
    if (dv && !dv.querySelector('#dvStore')) {
      const f = dv.querySelector('.dvfoot'); const b = document.createElement('button'); b.id = 'dvStore'; b.type = 'button'; b.textContent = '저장 공간';
      b.style.cssText = 'background:none;color:inherit;border:1px solid var(--line,#ddd);margin-right:auto';
      b.onclick = () => { dv.close(); openStore(); };
      if (f) { f.style.justifyContent = 'space-between'; f.prepend(b); } else dv.append(b);
    }
  });
  new MutationObserver(() => { const s = $('hmStore'); if (s && !s.querySelector('#hmMore')) { const b = document.createElement('button'); b.id = 'hmMore'; b.textContent = '자세히'; b.onclick = openStore; s.append(b); } }).observe(document.body, {childList: true, subtree: true});
  // 단축키 ⌘/ (Ctrl+/) 개요 목록 열고 닫기. ⌘W·T·N·L은 브라우저에 맡김
  document.addEventListener('keydown', e => {
    if (!(e.metaKey || e.ctrlKey) || e.key !== '/' || !cur || $('editor').hidden || document.querySelector('dialog[open]')) return;
    if (e.target.matches?.('input,textarea,[contenteditable="true"]')) return;
    e.preventDefault(); if (typeof setLayers === 'function') setLayers(!layersOn);
  });
})();

/* v3.79 최종 15번: 펜이 닿으면 '펜만 쓰기' 자동 켜짐(손가락=지도 이동), [손으로 쓰기] 임시 단추, 펜 15분 안 쓰면 꺼짐.
   펜만 쓰기일 때 펜으로 주제에서 끌면 관계선 연결(손가락은 그대로 이동). */
(() => {
  const st = document.createElement('style');
  st.textContent = `#poChip{position:absolute;right:14px;top:calc(env(safe-area-inset-top) + 70px);z-index:7;display:flex;align-items:center;gap:6px;padding:4px 4px 4px 12px;border-radius:999px;background:#ffffffeb;-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);border:1px solid var(--line,#e2e2e6);box-shadow:var(--sh2,0 2px 8px #0002);font-size:12.5px;color:#3F3F46}
#poChip[hidden]{display:none}#poChip button{min-height:32px;padding:0 12px;border-radius:999px;border:0;background:var(--blue-soft,#E8F0FE);color:var(--blue,#1A73E8);font-weight:600;font-size:12.5px}
.layers-open #poChip{right:318px}@media (max-width:700px){.layers-open #poChip{right:14px}}
.present #poChip{display:none!important}
body.ui-dark #poChip{background:#2c2c34eb;color:#D4D4DC;border-color:#3a3a44}
#poLine{position:fixed;inset:0;pointer-events:none;z-index:40;width:100vw;height:100vh}#poLine line{stroke:var(--blue,#1A73E8);stroke-width:2.5;stroke-dasharray:6 5;stroke-linecap:round}`;
  document.head.append(st);
  const MIN15 = 15 * 60 * 1000;
  const get = () => ls.get('penOnly') || {on: false, t: 0, hand: false};
  const put = o => ls.set('penOnly', o);
  const refresh = () => { try { renderPenBars(); } catch {} try { penDockUI(); } catch {} window.toolUIRefresh?.(); chip(); };
  let chipEl = null;
  function chip() {
    const ed = $('editor'); if (!ed) return;
    if (!chipEl) { chipEl = document.createElement('div'); chipEl.id = 'poChip'; chipEl.setAttribute('role', 'status'); ed.append(chipEl);
      chipEl.addEventListener('click', e => { if (!e.target.closest('button')) return; const o = get(); o.hand = !o.hand; put(o); ls.set('fingerMode', o.hand ? 'write' : 'move'); refresh(); }); }
    const o = get(); chipEl.hidden = !o.on || mode !== 'ink';
    chipEl.innerHTML = o.hand ? '<span>손가락으로 쓰는 중</span><button type="button">펜만 쓰기로</button>' : '<span>펜만 쓰기</span><button type="button">손으로 쓰기</button>';
  }
  window.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'pen') return;
    const o = get(), first = !ls.get('penSeen');
    const was = o.on && !o.hand; o.t = Date.now();
    if (!was) { o.on = true; o.hand = false; put(o); ls.set('fingerMode', 'move'); setTimeout(refresh, 0); if (!first) window.notice?.(1, "펜이 닿아 '펜만 쓰기'를 켰어요 · 손가락은 지도 이동", {secs: 4}); }
    else put(o);
  }, true);
  setInterval(() => {
    const o = get(); if (!o.on || Date.now() - o.t < MIN15) return;
    o.on = false; o.hand = false; put(o); ls.set('fingerMode', 'write'); refresh();
    window.notice?.(1, "펜을 15분 쓰지 않아 '펜만 쓰기'를 껐어요", {secs: 6});
  }, 30000);
  // 펜 도구로 바꾸거나 화면이 바뀌면 칩 다시 그리기
  if (typeof setMode === 'function') { const orig = setMode; setMode = function (...a) { const r = orig.apply(this, a); chip(); return r; }; }
  document.addEventListener('DOMContentLoaded', () => setTimeout(chip, 400));

  // 펜으로 주제에서 끌면 연결
  let pc = null; const NS = 'http://www.w3.org/2000/svg';
  window.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'pen' || mode !== 'edit' || !cur || editing || $('editor').hidden || !get().on || get().hand) return;
    const el = e.target.closest?.('#stage .node[data-id], #stage .item[data-iid]');
    if (!el || e.target.closest('.rsz,.fold,button,input,textarea,[contenteditable="true"]')) return;
    if (typeof connectFrom !== 'undefined' && connectFrom) return; // 이미 연결 중이면 앱 흐름대로
    const id = el.dataset.id || el.dataset.iid; if (!cur.nodes[id] && !cur.items[id]) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const r = el.getBoundingClientRect();
    pc = {pid: e.pointerId, id, sx: e.clientX, sy: e.clientY, cx: r.left + r.width / 2, cy: r.top + r.height / 2, moved: false, svg: null};
  }, true);
  window.addEventListener('pointermove', e => {
    if (!pc || e.pointerId !== pc.pid) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!pc.moved && Math.hypot(e.clientX - pc.sx, e.clientY - pc.sy) < 10) return;
    if (!pc.moved) { pc.moved = true; pc.svg = document.createElementNS(NS, 'svg'); pc.svg.id = 'poLine'; pc.svg.innerHTML = `<line x1="${pc.cx}" y1="${pc.cy}" x2="${pc.cx}" y2="${pc.cy}"/>`; document.body.append(pc.svg); }
    const ln = pc.svg.firstChild; ln.setAttribute('x2', e.clientX); ln.setAttribute('y2', e.clientY);
  }, true);
  const end = e => {
    if (!pc || e.pointerId !== pc.pid) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const g = pc; pc = null; g.svg?.remove();
    if (e.type === 'pointercancel') return;
    if (!g.moved) { try { if (cur.nodes[g.id]) tapNode(g.id); else select(g.id); } catch {} return; }
    const t = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('#stage .node[data-id], #stage .item[data-iid]');
    const tid = t && (t.dataset.id || t.dataset.iid);
    if (!tid || tid === g.id) { toast('연결할 주제 위에서 펜을 떼세요'); return; }
    makeEdge(g.id, tid); toast('관계선으로 연결했어요');
  };
  window.addEventListener('pointerup', end, true); window.addEventListener('pointercancel', end, true);
})();

/* v3.79 최종 18번: 화면 키보드가 열리면 머리말·도구 막대는 그대로 두고 지도만 옮겨 고치는 주제를 키보드 위로.
   키보드 바로 위 Enter·Tab·Esc 도움 막대, 확대 단추도 키보드 위. 미니맵은 키보드가 열린 동안 숨김. */
(() => {
  const vv = window.visualViewport; if (!vv) return;
  const st = document.createElement('style');
  st.textContent = `#kbBar{position:fixed;left:0;right:0;z-index:30;display:flex;gap:6px;justify-content:center;padding:6px 8px;background:#F4F4F6f2;-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);border-top:1px solid var(--line,#e2e2e6)}
#kbBar[hidden]{display:none}#kbBar button{flex:1;max-width:160px;min-height:40px;border-radius:10px;border:1px solid var(--line,#e2e2e6);background:#fff;font-size:14px;color:#3F3F46}
#kbBar button b{font-weight:700;margin-right:4px}
body.ui-dark #kbBar{background:#1E1E24f2;border-color:#3a3a44}body.ui-dark #kbBar button{background:#2c2c34;color:#D4D4DC;border-color:#3a3a44}
body.kb-open #minimap{display:none!important}body.kb-open #zoomBar{bottom:var(--kbB,14px)!important}`;
  document.head.append(st);
  const bar = document.createElement('div'); bar.id = 'kbBar'; bar.hidden = true; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', '입력 도움');
  bar.innerHTML = '<button type="button" data-k="enter"><b>Enter</b>같은 단계</button><button type="button" data-k="tab"><b>Tab</b>하위 주제</button><button type="button" data-k="esc"><b>Esc</b>끝내기</button>';
  document.body.append(bar);
  bar.addEventListener('pointerdown', e => e.preventDefault()); // 글자칸 초점(키보드)을 지킴
  bar.addEventListener('mousedown', e => e.preventDefault());
  bar.addEventListener('click', e => {
    const k = e.target.closest('[data-k]')?.dataset.k; if (!k || !editing || !cur?.nodes[editing]) return;
    const id = editing, n = cur.nodes[id];
    if (k === 'esc') { finishEdit(); return; }
    finishEdit(); if (!cur.nodes[id]) return;
    if (k === 'tab') addChild(id); else (n.p ? addSibling(id) : addChild(id));
  });
  let raf = 0;
  function fit() {
    raf = 0;
    const kb = Math.max(0, innerHeight - vv.height - vv.offsetTop);
    const open = kb > 120 && !!editing && !!cur?.nodes[editing] && !$('editor').hidden;
    document.body.classList.toggle('kb-open', open);
    bar.hidden = !open; if (!open) return;
    const bh = bar.offsetHeight || 52;
    bar.style.top = Math.round(vv.offsetTop + vv.height - bh) + 'px'; bar.style.bottom = 'auto';
    document.body.style.setProperty('--kbB', Math.round(kb + bh + 8) + 'px');
    const el = els.get(editing); if (!el) return;
    const r = el.getBoundingClientRect(), lim = vv.offsetTop + vv.height - bh - 12, topLim = vv.offsetTop + 80;
    if (r.bottom > lim) { view.y -= Math.min(r.bottom - lim, Math.max(0, r.top - topLim)); applyView(); }
  }
  const soon = () => { if (!raf) raf = requestAnimationFrame(fit); };
  vv.addEventListener('resize', soon); vv.addEventListener('scroll', soon);
  document.addEventListener('focusin', () => setTimeout(soon, 50)); document.addEventListener('focusout', () => setTimeout(soon, 50));
})();

/* v3.79 최종 3·8·9·10번: 흐린 보조 글자 대비 올림(밝은 화면 #5A5A64 · 어두운 화면 #B4B4BE, 4.5 이상) */
(() => {
  const st = document.createElement('style');
  st.textContent = `.lpHead small,.bringList small,.fmNote,.foldSec{opacity:1!important;color:#5A5A64}
#findIn::placeholder,#lyIn::placeholder{color:#5A5A64;opacity:1}#findCnt{color:#3F3F46;font-weight:600}
#histDlg .tsub,#histDlg .trow small,#trashDlg .trow small,#layers .lyr small,#layers .lyk{color:#5A5A64}
.rlr.off,#railDlg .rlr.off{opacity:.7}
body.ui-dark :is(.lpHead small,.bringList small,.fmNote,.foldSec,#histDlg .tsub,#histDlg .trow small,#trashDlg .trow small,#layers .lyr small,#layers .lyk),body.dv-dark :is(#histDlg .tsub,#histDlg .trow small,#trashDlg .trow small){color:#B4B4BE}
body.ui-dark :is(#findIn,#lyIn)::placeholder{color:#B4B4BE}body.ui-dark #findCnt{color:#D4D4DC}
#ftTool.fm .fmNote{color:#fff}`;
  document.head.append(st);
})();
