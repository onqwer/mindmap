'use strict';
/* v3.13 화면 정리 (Freeform·MindNode 참고) — 다른 스크립트가 다 붙인 뒤에 실행
   1) 도구 모음: 처음 한 번 아래 가운데 가로로 (app.js의 ui2 이주) + 숨긴 도구는 ＋ 안에서 고르기
   2) 주제 막대: 텍스트·색·디자인·일정·메모만 보이고 나머지(손글씨·서식 복사·연결·접기·삭제)는 ⋯ 안으로
   3) 위 막대: 전체 보기(확대 막대에 있음)·명령 팔레트·프레젠테이션은 메뉴로 */
{
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ED = $('editor');
const SVG = d => `<svg viewBox="0 0 24 24">${d}</svg>`;
function placeFly(fly, btn) {   // 단추 위나 아래, 화면 안에
  fly.hidden = false;
  const r = btn.getBoundingClientRect(), E = ED.getBoundingClientRect(), w = fly.offsetWidth, h = fly.offsetHeight;
  let x = r.left + r.width / 2 - w / 2 - E.left, y = r.top - E.top - h - 8;
  if (y < 60) y = r.bottom - E.top + 8;
  fly.style.left = Math.round(Math.max(8, Math.min(E.width - w - 8, x))) + 'px';
  fly.style.top = Math.round(Math.max(8, Math.min(E.height - h - 8, y))) + 'px';
}
const flies = [];
function mkFly(id) { const f = document.createElement('div'); f.id = id; f.className = 'ui2fly'; f.hidden = true; ED.appendChild(f); flies.push(f); for (const ev of ['pointerdown', 'mousedown']) f.addEventListener(ev, e => e.preventDefault()); return f; }
document.addEventListener('pointerdown', e => { for (const f of flies) if (!f.hidden && !f.contains(e.target) && !e.target.closest?.('[data-ui2open]')) f.hidden = true; }, true);

/* ---------- 1. 도구 모음 ＋ ---------- */
const rail = $('rail'), railFly = mkFly('railMore');
const more = document.createElement('button');
more.dataset.ui2open = 'rail'; more.className = 'railmore'; more.title = '다른 도구 (숨긴 도구)';
more.innerHTML = SVG('<path d="M12 5v14M5 12h14"/>') + '더 보기';
more.addEventListener('pointerdown', e => e.preventDefault());
const hiddenTools = () => $$(':scope > [data-tool], :scope > [data-xtool]', rail).filter(el => el.hidden && el !== more && !['cust', 'fold'].includes(el.dataset.xtool));
function placeMore() {
  const cust = rail.querySelector(':scope > [data-xtool="cust"]') || rail.querySelector(':scope > .rszb');
  if (more.nextElementSibling !== cust || more.parentNode !== rail) rail.insertBefore(more, cust);
  const hs = hiddenTools();
  const hid = !hs.length; if (more.hidden !== hid) more.hidden = hid;   // 같은 값을 다시 쓰면 감시(MutationObserver)가 또 불려 끝없이 돎
  more.classList.toggle('on', hs.some(el => el.classList.contains('on')));
}
new MutationObserver(() => placeMore()).observe(rail, {childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden']});
placeMore();
more.onclick = () => {
  if (!railFly.hidden) { railFly.hidden = true; return; }
  railFly.innerHTML = '<div class="ui2grid">' + hiddenTools().map((el, i) => `<button data-i="${i}" class="${el.classList.contains('on') ? 'on' : ''}">${el.querySelector('svg')?.outerHTML || window.railDefIcon || ''}<span>${esc(el.textContent.trim() || el.title)}</span></button>`).join('')
    + '</div><button class="ui2link" data-ed="1">도구 모음 편집…</button>';
  placeFly(railFly, more);
};
railFly.addEventListener('click', e => {
  if (e.target.closest('[data-ed]')) { railFly.hidden = true; window.openRailEd?.(); return; }
  const b = e.target.closest('[data-i]'); if (!b) return;
  const el = hiddenTools()[+b.dataset.i]; railFly.hidden = true; if (!el) return;
  // 숨긴 도구를 ＋ 자리에서 잠깐 보이게 해 눌러 줌 (고르기 창이 그 자리 옆에 뜸)
  rail.insertBefore(el, more); el.hidden = false; el.click();
  requestAnimationFrame(() => { el.hidden = true; placeMore(); });
});

/* ---------- 2. 주제 막대 ⋯ ---------- */
const nb = $('nodeBar'), nbFly = mkFly('nbMoreFly');
const MOVE = ['nbInk', 'nbPaint', 'nbConn', 'nbFold', 'nbDel'];
const nbMore = document.createElement('button');
nbMore.id = 'nbMore'; nbMore.dataset.ui2open = 'nb'; nbMore.title = '더 보기 (손글씨·서식 복사·연결·접기·삭제)'; nbMore.textContent = '⋯';
nb.appendChild(nbMore);
const list = document.createElement('div'); list.className = 'ui2list'; nbFly.appendChild(list);
for (const id of MOVE) { const b = $(id); if (b) list.appendChild(b); }
for (const s of $$(':scope > .vsep', nb)) { const n = s.nextElementSibling; if (!n || n === nbMore || n.classList.contains('vsep')) s.remove(); }
nbMore.onclick = () => { if (!nbFly.hidden) { nbFly.hidden = true; return; } placeFly(nbFly, nbMore); };
nbFly.addEventListener('click', e => { if (e.target.closest('button') && !e.target.closest('#nbFold')) nbFly.hidden = true; });
new MutationObserver(() => { if (nb.hidden) nbFly.hidden = true; }).observe(nb, {attributes: true, attributeFilter: ['hidden']});

/* ---------- 4. v3.14 알약 막대 (iPadOS 26 Freeform 참고) ---------- */
{ // 오른쪽 아래 알약: 자동 정렬(배치) · 시간 배치
  const br = document.createElement('div'); br.id = 'brPill'; ED.appendChild(br);
  for (const ev of ['pointerdown', 'mousedown']) br.addEventListener(ev, e => e.preventDefault());
  for (const id of ['autoBtn', 'timeBtn']) { const b = $(id); if (b) br.appendChild(b); }
  // 오른쪽 위 끝 동그라미: 서식(붓)
  const ins = $('inspBtn');
  if (ins) { const c = document.createElement('div'); c.className = 'island'; c.id = 'brushPill'; c.appendChild(ins); ins.innerHTML = SVG('<path d="M9.5 14.5c-2 0-3.5 1.6-3.5 3.5 0 1-.6 1.8-1.5 2 3.6.9 7-.6 7.5-3.6"/><path d="M10 14l9-9a2 2 0 0 1 3 3l-9 9"/>').replace('<svg', '<svg class="i"'); ins.title = '서식 (테마·색·모양·배치)'; document.querySelector('.tbar').appendChild(c); }
  const pres = new MutationObserver(() => { br.hidden = document.body.classList.contains('present') || $('editor').hidden; });
  pres.observe(document.body, {attributes: true, attributeFilter: ['class']}); pres.observe($('editor'), {attributes: true, attributeFilter: ['hidden']});
}
/* ---------- 3. 위 막대 정리 ---------- */
for (const id of ['fitBtn', 'palBtn', 'presentBtn']) { const b = $(id); if (b) b.hidden = true; }
const mm = $('moreMenu');
if (mm && $('presentBtn') && ![...mm.querySelectorAll('button')].some(b => b.textContent.includes('프레젠테이션'))) {
  const b = document.createElement('button'); b.textContent = '프레젠테이션 (F5)';
  b.onclick = () => { mm.hidden = true; $('presentBtn').click(); };
  const pal = [...mm.querySelectorAll('button')].find(x => x.textContent.includes('명령 팔레트'));
  pal ? pal.after(b) : mm.appendChild(b);
}

/* ---------- 5. v3.15 디자인 1단계 (전수조사 M-04·07·09) ---------- */
{ // M-09 확대 캡슐: 누르면 맞춤·배율 목록
  const zb = $('zoomBar'), zf = mkFly('zoomFly');
  zf.innerHTML = '<div class="ui2list"><button data-zz="fit">전체 보기<small>Ctrl 0</small></button><button data-zz="0.5">50%</button><button data-zz="1">100%</button><button data-zz="2">200%</button><button data-zz="in">확대<small>Ctrl +</small></button><button data-zz="out">축소<small>Ctrl −</small></button></div>';
  const zp = zb?.querySelector('.zp');
  if (zp) {
    zp.dataset.ui2open = 'zoom'; zp.title = '확대 비율';
    zb.addEventListener('click', e => { if (!e.target.closest('.zp')) return; e.stopImmediatePropagation(); if (!zf.hidden) { zf.hidden = true; return; } placeFly(zf, zp); }, true);
  }
  zf.addEventListener('click', e => {
    const b = e.target.closest('[data-zz]'); if (!b || !cur) return; zf.hidden = true;
    const r = $('stage').getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, z = b.dataset.zz;
    if (z === 'fit') fit(); else zoomAt(cx, cy, z === 'in' ? 1.25 : z === 'out' ? 1 / 1.25 : (+z) / view.k);
  });
}
{ // M-04 끌기 손잡이는 '막대 위치 옮기기'를 켰을 때만
  const mm = $('moreMenu');
  if (mm) {
    const b = document.createElement('button'); b.id = 'mArrange'; b.textContent = '막대 위치 옮기기';
    b.onclick = () => { mm.hidden = true; const on = document.body.classList.toggle('arrange'); b.textContent = on ? '막대 위치 옮기기 끝내기' : '막대 위치 옮기기'; toast(on ? '손잡이를 끌어 막대를 옮기세요 · 두 번 누르면 원래 자리' : '막대 위치를 고정했어요'); };
    const ref = [...mm.querySelectorAll('button')].find(x => x.textContent.includes('단축키'));
    ref ? ref.before(b) : mm.appendChild(b);
  }
}
{ // M-07 글자 기호(⋯ ⚙) → SVG
  const dots = '<svg viewBox="0 0 24 24"><circle cx="5.5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="18.5" cy="12" r="1.3" fill="currentColor"/></svg>';
  if (nbMore) { nbMore.innerHTML = dots; nbMore.setAttribute('aria-label', nbMore.title || '더 보기'); }
  const gear = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/></svg>';
  const fixGear = () => { for (const b of document.querySelectorAll('.pset')) if (b.textContent.includes('⚙')) b.innerHTML = b.textContent.replace('⚙', '').trim() + ' ' + gear; };
  fixGear(); // 펜 막대는 renderPenBars가 다시 채움 → 그 뒤에만 (지도 그릴 때마다 감시하지 않게)
  if (typeof renderPenBars === 'function') { const _rp = renderPenBars; renderPenBars = function () { _rp.apply(this, arguments); fixGear(); }; }
}

/* ---------- 6. v3.19 이동·확대 중에는 연필 결 마스크를 잠깐 끔 (M-66·P-3: 아이패드에서 프레임마다 마스크 다시 그리는 비용) ---------- */
{
  let t = 0;
  const _av = applyView;
  applyView = function () { _av.apply(this, arguments); if (!cur) return; if (!ED.classList.contains('moving') && ED.querySelector('#inkLayer [mask]')) ED.classList.add('moving'); clearTimeout(t); t = setTimeout(() => ED.classList.remove('moving'), 180); };
}


/* ---------- 8. v3.22 주제 맥락 메뉴 (M-40): 마우스 오른쪽 클릭 · 손가락 길게 누르기 ---------- */
{
  const cm = mkFly('ctxMenu');
  const ACTS = [['nbChild', '하위 주제', 'Tab'], ['nbSib', '같은 단계 주제', '↩'], ['nbText', '글자 고치기', ''], ['nbColor', '색', ''], ['nbNote', '메모', ''], ['nbDate', '날짜', ''], ['nbFold', '접기·펼치기', ''], ['nbConn', '연결선', ''], ['nbSend', '다른 지도로…', ''], ['nbNlink', '노드 링크…', ''], ['nbDel', '삭제', '']]; // v3.25 M14: 지우기 위에 [다른 지도로…]
  const open = (id, x, y) => {
    if (!cur?.nodes[id] || mode !== 'edit' || presenting) return;
    if (sel !== id) select(id);
    cm.innerHTML = '<div class="ui2list">' + ACTS.filter(([b]) => $(b) && !$(b).hidden && !$(b).disabled).map(([b, l, k]) => `<button data-cm="${b}" class="${b === 'nbDel' ? 'danger' : ''}">${l}${k ? `<small>${k}</small>` : ''}</button>`).join('') + '</div>';
    cm.hidden = false;
    const E = ED.getBoundingClientRect(), w = cm.offsetWidth, h = cm.offsetHeight;
    cm.style.left = Math.round(Math.max(8, Math.min(E.width - w - 8, x - E.left))) + 'px';
    cm.style.top = Math.round(Math.max(60, Math.min(E.height - h - 8, y - E.top - h / 3))) + 'px';
  };
  cm.addEventListener('click', e => { const b = e.target.closest('[data-cm]'); if (!b) return; cm.hidden = true; $(b.dataset.cm)?.click(); });
  let down = null;   // 오른쪽 단추로 끌어 화면을 옮긴 경우는 메뉴를 열지 않음
  ED.addEventListener('pointerdown', e => { down = {x: e.clientX, y: e.clientY}; }, true);
  ED.addEventListener('pointerup', e => {
    if (e.pointerType !== 'mouse' || e.button !== 2) return;
    const n = e.target.closest?.('#nodes .node'); if (!n || e.target.closest('.editing')) return;
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
    open(n.dataset.id, e.clientX, e.clientY);
  }, true);
  // 손가락으로 길게(0.55초) 누르고 움직이지 않으면
  let lp = null;
  const cancel = () => { if (lp) { clearTimeout(lp.t); lp = null; } };
  ED.addEventListener('pointerdown', e => {
    cancel(); if (e.pointerType !== 'touch' || !e.isPrimary || ED.classList.contains('writing')) return;
    const n = e.target.closest?.('#nodes .node'); if (!n || n.classList.contains('editing') || e.target.closest('.rsz,.fold,.notepin')) return;
    lp = {x: e.clientX, y: e.clientY, id: e.pointerId, t: setTimeout(() => {
      const p = lp; lp = null; if (!p || ED.classList.contains('writing')) return;
      if (typeof gest !== 'undefined' && gest && (gest.type !== 'node' || gest.moved)) return;   // 끌기·핀치 중이면 열지 않음
      if (typeof gest !== 'undefined') gest = {type: 'none'};   // 손을 뗄 때 탭(글자 편집)으로 처리되지 않게
      open(n.dataset.id, p.x, p.y);
    }, 550)};
  }, true);
  ED.addEventListener('pointermove', e => { if (lp && e.pointerId === lp.id && Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > 8) cancel(); }, true);
  for (const ev of ['pointerup', 'pointercancel']) ED.addEventListener(ev, e => { if (lp && e.pointerId === lp.id) cancel(); }, true);
}

/* ---------- 9. v3.22 피시본 맞춤 배율 최소 80% (M-54): 너무 작게 줄어 글자가 안 보이던 문제 ---------- */
if (typeof fit === 'function') {
  const _fit = fit;
  fit = function () {
    const r = _fit.apply(this, arguments);
    if (cur && cur.auto && typeof layOf === 'function' && layOf() === 'fish' && view.k < .8) { const s = $('stage').getBoundingClientRect(); zoomAt(s.left + s.width / 2, s.top + s.height / 2, .8 / view.k); window.saveViewSoon?.(); if (typeof saveViewSoon === 'function') saveViewSoon(); }
    return r;
  };
}
}

/* ===== v3.24 글자 기호 단추 → 선 아이콘 (‹ › ✕ ×) — 1단계 아이콘 한 벌 ===== */
{
  const P = {'‹': '<path d="M15 18l-6-6 6-6"/>', '›': '<path d="M9 18l6-6-6-6"/>', '✕': '<path d="M6 6l12 12M18 6L6 18"/>', '×': '<path d="M6 6l12 12M18 6L6 18"/>'};
  const L = {'‹': '이전', '›': '다음', '✕': '닫기', '×': '닫기'};
  const fix = root => {
    for (const b of (root.querySelectorAll ? root.querySelectorAll('button') : [])) {
      const t = b.textContent.trim();
      if (b.children.length || !P[t]) continue;
      if (!b.getAttribute('aria-label')) b.setAttribute('aria-label', b.title || L[t]);
      b.innerHTML = `<svg class="gic" viewBox="0 0 24 24" aria-hidden="true">${P[t]}</svg>`;
    }
  };
  fix(document);
  new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.tagName === 'BUTTON') fix(n.parentElement || n); else fix(n); } })
    .observe(document.body, {childList: true, subtree: true});
}


/* ---------- v3.25 M14: 주제를 [다른 지도로…] 보내기 — 기본 복사, [이동] 고를 수 있음. 링크 흔적 없음, 보낸 뒤 [그 지도 열기]·[되돌리기] ---------- */
{
  const btn = document.createElement('button'); btn.id = 'nbSend'; btn.style.display = 'none'; document.body.appendChild(btn);
  const escH = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  async function sendTo() {
    const id = sel; if (!cur?.nodes[id]) return;
    if (id === cur.root) { toast('중심 주제는 보낼 수 없어요'); return; }
    finishEdit(true); flush();
    const maps = (await dbAll()).filter(m => m.id !== cur.id && !m.trash).sort((a, b) => b.updated - a.updated);
    if (!maps.length) { toast('보낼 다른 지도가 없어요'); return; }
    const ids = subtree(id), src = cur;
    const d = document.createElement('dialog'); d.className = 'askDlg sendDlg';
    d.innerHTML = `<h3>다른 지도로 보내기</h3><p>'${escH(cur.nodes[id].t || '주제')}'와 하위 주제 ${ids.length - 1}개</p>
      <div class="sendSeg" role="radiogroup"><button data-how="copy" class="on" role="radio" aria-checked="true">복사</button><button data-how="move" role="radio" aria-checked="false">이동</button></div>
      <div class="sendList">${maps.map((m, i) => `<label><input type="radio" name="sendMap" value="${m.id}"${i ? '' : ' checked'}><span>${escH(titleOf(m))}</span></label>`).join('')}</div>
      <div class="askBtns"><button data-x="0">취소</button><button data-x="1" class="pri">보내기</button></div>`;
    document.body.appendChild(d); d.showModal(); d.addEventListener('keydown', e => e.stopPropagation());
    let how = 'copy';
    d.querySelector('.sendSeg').onclick = e => { const b = e.target.closest('[data-how]'); if (!b) return; how = b.dataset.how; d.querySelectorAll('[data-how]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); }); };
    const ok = await new Promise(res => { d.querySelector('.askBtns').onclick = e => { const b = e.target.closest('[data-x]'); if (b) res(b.dataset.x === '1'); }; d.addEventListener('cancel', () => res(false)); });
    const tid = d.querySelector('input[name="sendMap"]:checked')?.value; d.close(); d.remove();
    if (!ok || !tid || cur !== src || !cur.nodes[id]) return;
    const tm = await dbGet(tid); if (!tm || !tm.nodes?.[tm.root]) return;
    // 새 id로 복사해 대상 지도 중심 주제 아래에 붙임 (자리는 대상 지도의 자동 배치가 정함)
    const map = new Map(ids.map(k => [k, uid()])), added = [];
    const ord = Math.max(-1, ...Object.values(tm.nodes).filter(n => n.p === tm.root).map(n => n.o || 0)) + 1;
    for (const k of ids) {
      const n = JSON.parse(JSON.stringify(cur.nodes[k])), nid = map.get(k);
      n.id = nid; n.p = k === id ? tm.root : map.get(n.p);
      if (k === id) { n.o = ord; n.s = 1; delete n.w; }
      const r = tm.nodes[tm.root]; n.x = (r.x || 0) + 200; n.y = r.y || 0;
      tm.nodes[nid] = n; added.push(nid);
    }
    tm.updated = Date.now(); await dbPut(tm); window.onMapSaved?.();
    if (how === 'move') delNode(id);
    const name = titleOf(tm);
    $('sendHint')?.remove();
    const h = document.createElement('div'); h.id = 'sendHint'; h.setAttribute('role', 'status');
    h.innerHTML = `<span>'${escH(name)}'에 ${how === 'move' ? '옮겼어요' : '복사했어요'}</span><button data-s="undo">되돌리기</button><button data-s="open">그 지도 열기</button><button data-s="x" aria-label="닫기">닫기</button>`;
    h.onclick = async e => {
      const b = e.target.closest('[data-s]'); if (!b) return; h.remove();
      if (b.dataset.s === 'open') { location.hash = 'm-' + tid; return; }
      if (b.dataset.s !== 'undo') return;
      const t2 = await dbGet(tid); if (t2) { for (const k of added) delete t2.nodes[k]; t2.updated = Date.now(); await dbPut(t2); window.onMapSaved?.(); }
      if (how === 'move' && cur === src) undo();
      toast('보내기를 되돌렸어요');
    };
    $('editor').appendChild(h); setTimeout(() => h.remove(), 10000);
  }
  btn.onclick = sendTo;
  window.sendToMap = sendTo;
  if (typeof COMMANDS !== 'undefined') COMMANDS.push(['다른 지도로 보내기…', '', '복사 이동 옮기기 다른 맵 지도 보내기', () => sendTo(), () => !!cur?.nodes[sel] && sel !== cur.root]);
  window.addEventListener('hashchange', () => $('sendHint')?.remove());
}

/* ---------- v3.25 M13: 자동 기록 — 지도마다 최근 20개 · 30일 보관 (이 기기 IndexedDB 'mm-hist'), [바뀐 기록] 패널 ---------- */
{
  const KEEP = 20, DAYS = 30, GAP = 10 * 60e3; // 같은 지도는 10분에 한 번까지 (가지 지우기 직전은 언제나)
  let hdb = null;
  const openH = () => hdb || (hdb = new Promise((res, rej) => { const r = indexedDB.open('mm-hist', 1); r.onupgradeneeded = () => r.result.createObjectStore('h', {keyPath: 'id'}); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const hx = (m, f) => openH().then(db => new Promise((res, rej) => { const t = db.transaction('h', m), q = f(t.objectStore('h')); t.oncomplete = () => res(q?.result); t.onerror = () => rej(t.error); }));
  const getList = async id => ((await hx('readonly', s => s.get(id)).catch(() => null))?.list || []).filter(r => Date.now() - r.t < DAYS * 864e5);
  const lastT = new Map(); // 지도별 마지막 기록 시각 (저장할 때마다 DB를 읽지 않게)
  async function record(why, force) {
    if (!cur) return; const id = cur.id;
    if (!force && lastT.has(id) && Date.now() - lastT.get(id) < GAP) return;
    const data = snap(), n = Object.keys(cur.nodes).length;
    const list = await getList(id); lastT.set(id, list[0]?.t || 0);
    if (!force && list[0] && Date.now() - list[0].t < GAP) return;
    if (list[0]?.data === data) return;
    list.unshift({t: Date.now(), why, n, data}); lastT.set(id, list[0].t);
    await hx('readwrite', s => s.put({id, list: list.slice(0, KEEP)})).catch(() => {});
  }
  window.recordHistory = record;
  // 가지(하위 주제가 있는 주제)를 지우기 직전에 기록
  if (typeof delNode === 'function') { const _d = delNode; delNode = function (id) { const n = cur?.nodes[id]; if (n && id !== cur.root && subtree(id).length > 1) record(`'${(n.t || '주제').split('\n')[0].slice(0, 20)}' 가지 지우기 직전`, true); return _d.apply(this, arguments); }; }
  // 지도를 열 때와 고치는 중에도 10분에 한 번
  window.addEventListener('hashchange', () => setTimeout(() => { if (cur && !$('editor').hidden) record('지도를 연 때'); }, 500));
  if (typeof save === 'function') { const _s = save; save = function () { const r = _s.apply(this, arguments); if (cur) record('고치는 중'); return r; }; }

  const panel = document.createElement('aside'); panel.id = 'histPanel'; panel.hidden = true; panel.setAttribute('aria-label', '바뀐 기록');
  $('editor').appendChild(panel);
  const fmt = t => { const d = new Date(t), now = new Date(), hm = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
    const day = Math.round((new Date(now.toDateString()) - new Date(d.toDateString())) / 864e5);
    return (day === 0 ? '오늘 ' : day === 1 ? '어제 ' : `${d.getMonth() + 1}월 ${d.getDate()}일 `) + hm; };
  const escH = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  let shown = [];
  async function openHist() {
    if (!cur) return; $('moreMenu').hidden = true;
    shown = await getList(cur.id);
    panel.innerHTML = `<div class="hpHead"><b>바뀐 기록</b><button data-h="close">닫기</button></div>
      <p class="hpSub">줄을 누르면 그 시점으로 되돌릴 수 있어요</p>
      <div class="hpRow"><span>되돌리기 단계</span><small>${undoS.length}단계 · 이 지도 100단계까지</small></div>
      <div class="hpRow"><span>자동 기록</span><small>최근 ${KEEP}개 · ${DAYS}일 보관</small></div>
      ${shown.length ? shown.map((r, i) => `<button class="hpItem" data-hi="${i}"><svg class="gic" viewBox="0 0 24 24"><path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/></svg><span><b>${fmt(r.t)} · 자동</b><small>${escH(r.why)} · 주제 ${r.n}개</small></span></button>`).join('')
        : '<p class="hpEmpty">아직 자동 기록이 없어요. 지도를 고치면 10분마다, 가지를 지우기 직전에는 바로 남겨요.</p>'}
      <p class="hpFoot">기록은 이 기기에 저장돼요. 다시 열어도 남아요.</p>`;
    panel.hidden = false;
  }
  panel.addEventListener('click', async e => {
    if (e.target.closest('[data-h="close"]')) { panel.hidden = true; return; }
    const b = e.target.closest('[data-hi]'); if (!b) return;
    const r = shown[+b.dataset.hi]; if (!r || !cur) return;
    if (!(await askDlg({title: '이 시점으로 되돌릴까요?', msg: `${fmt(r.t)} 모습(주제 ${r.n}개)으로 바꿉니다. 지금 모습은 되돌리기(Ctrl+Z)로 다시 돌아올 수 있어요.`, buttons: [{label: '취소'}, {label: '되돌리기', value: true, kind: 'pri'}]}))) return;
    finishEdit(true); await record('기록으로 되돌리기 직전', true); mark(); restore(r.data); panel.hidden = true; toast('기록한 시점으로 되돌렸어요');
  });
  window.addEventListener('hashchange', () => { panel.hidden = true; });
  { const b = document.createElement('button'); b.id = 'mHist'; b.textContent = '바뀐 기록'; b.onclick = openHist; $('mKeys').before(b); }
  if (typeof COMMANDS !== 'undefined') COMMANDS.push(['바뀐 기록 (자동 기록)', '', '기록 버전 되돌리기 history 복원', () => openHist()]);
  window.openHistory = openHist;
}


/* ---------- v3.25 M18: 노드 링크 — 주제에 다른 주제(같은/다른 지도)로 가는 파란 칩. 한쪽 방향이 기본,
   대상 주제엔 '들어온 링크 n'만 작게. 주소는 내부 id(이름·폴더가 바뀌어도 유지), 칩 글은 "지도 이름 › 주제 이름" ---------- */
{
  const btn = document.createElement('button'); btn.id = 'nbNlink'; btn.style.display = 'none'; document.body.appendChild(btn);
  const escH = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const label = n => ((n?.t || '').split('\n')[0].trim()) || (n?.ink ? '손글씨 주제' : '(빈 주제)');
  const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>';
  let inLinks = new Map(); // 이 지도 주제 id → 다른 곳에서 들어온 링크 수
  const _se = syncEls;
  syncEls = function () {
    _se();
    for (const [id, el] of els) {
      const n = cur.nodes[id]; if (!n) continue;
      let c = el.querySelector(':scope > .nlink'), g = el.querySelector(':scope > .nlin');
      if (n.nl) {
        const h = `${ICON}<span>${escH(n.nl.mt || '지도')} › ${escH(n.nl.nt || '주제')}</span>`;
        if (!c) { c = document.createElement('button'); c.type = 'button'; c.className = 'nlink'; el.appendChild(c); }
        if (c.innerHTML !== h) c.innerHTML = h; c.title = '연결한 주제로 가기';
      } else c?.remove();
      const k = inLinks.get(id) || 0;
      if (k) { if (!g) { g = document.createElement('small'); g.className = 'nlin'; el.appendChild(g); } g.textContent = `들어온 링크 ${k}`; } else g?.remove();
    }
  };
  async function go(nl) {
    if (!nl) return;
    if (cur && nl.m === cur.id) { if (cur.nodes[nl.n]) { sel = nl.n; render(); ensureVisible(nl.n); } else toast('연결한 주제를 찾을 수 없어요'); return; }
    const m = await dbGet(nl.m); if (!m || m.trash) { toast('연결한 지도를 찾을 수 없어요'); return; }
    finishEdit(true); flush();
    history.pushState(null, '', location.pathname + '?n=' + encodeURIComponent(nl.n) + '#m-' + nl.m); route();
  }
  $('nodes').addEventListener('pointerdown', e => {
    const c = e.target.closest?.('.nlink'); if (!c) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const id = c.closest('.node')?.dataset.id; go(cur?.nodes[id]?.nl);
  }, true);
  // 지도를 열 때 들어온 링크 세기 + 칩 이름을 지금 이름으로 고침 (id는 그대로)
  async function refresh() {
    if (!cur || $('editor').hidden) return; const me = cur;
    const maps = await dbAll().catch(() => []), M = new Map(maps.map(m => [m.id, m])), inc = new Map();
    for (const m of maps) { if (m.trash) continue; const src = m.id === me.id ? me : m;
      for (const n of Object.values(src.nodes || {})) if (n.nl?.m === me.id) inc.set(n.nl.n, (inc.get(n.nl.n) || 0) + 1); }
    if (cur !== me) return;
    inLinks = inc; let changed = false;
    for (const n of Object.values(me.nodes)) if (n.nl) {
      const tm = n.nl.m === me.id ? me : M.get(n.nl.m), tn = tm?.nodes?.[n.nl.n]; if (!tn) continue;
      const mt = titleOf(tm), nt = label(tn);
      if (n.nl.mt !== mt || n.nl.nt !== nt) { n.nl.mt = mt; n.nl.nt = nt; changed = true; }
    }
    render(); if (changed) save();
  }
  { const _om = openMap; openMap = function () { const r = _om.apply(this, arguments); inLinks = new Map(); setTimeout(refresh, 300); return r; }; }
  setTimeout(refresh, 800);

  async function pick() {
    const id = sel; if (!cur?.nodes[id]) return; finishEdit(true); flush();
    const src = cur, n0 = cur.nodes[id];
    const maps = (await dbAll()).filter(m => !m.trash).map(m => m.id === cur.id ? cur : m).sort((a, b) => (b.id === cur.id) - (a.id === cur.id) || b.updated - a.updated);
    const d = document.createElement('dialog'); d.className = 'askDlg nlDlg';
    d.innerHTML = `<h3>노드 링크</h3><p>'${escH(label(n0))}'에서 갈 주제를 골라요</p>
      <select class="nlMap">${maps.map(m => `<option value="${m.id}"${m.id === (n0.nl?.m || cur.id) ? ' selected' : ''}>${escH(titleOf(m))}${m.id === cur.id ? ' (이 지도)' : ''}</option>`).join('')}</select>
      <input type="search" class="nlFind" placeholder="주제 찾기">
      <div class="sendList nlList"></div>
      <div class="askBtns">${n0.nl ? '<button data-x="rm" class="danger">링크 빼기</button>' : ''}<button data-x="0">취소</button><button data-x="1" class="pri">링크 걸기</button></div>`;
    document.body.appendChild(d); d.showModal(); d.addEventListener('keydown', e => e.stopPropagation());
    const fill = () => {
      const m = maps.find(x => x.id === d.querySelector('.nlMap').value), q = d.querySelector('.nlFind').value.trim().toLowerCase();
      const list = Object.values(m.nodes).filter(n => !(m.id === src.id && n.id === id)).filter(n => !q || label(n).toLowerCase().includes(q)).slice(0, 200);
      d.querySelector('.nlList').innerHTML = list.length ? list.map(n => `<label><input type="radio" name="nlNode" value="${n.id}"${n0.nl?.n === n.id ? ' checked' : ''}><span>${escH(label(n))}${n.id === m.root ? ' · 중심' : ''}</span></label>`).join('') : '<p class="hpEmpty">고를 주제가 없어요</p>';
    };
    fill(); d.querySelector('.nlMap').onchange = fill; d.querySelector('.nlFind').oninput = fill;
    const ans = await new Promise(res => { d.querySelector('.askBtns').onclick = e => { const b = e.target.closest('[data-x]'); if (b) res(b.dataset.x); }; d.addEventListener('cancel', () => res('0')); });
    const mid = d.querySelector('.nlMap').value, nid = d.querySelector('input[name="nlNode"]:checked')?.value; d.close(); d.remove();
    if (cur !== src || !cur.nodes[id] || ans === '0') return;
    mark();
    if (ans === 'rm') { delete cur.nodes[id].nl; render(); save(); toast('노드 링크를 뺐어요'); refresh(); return; }
    if (!nid) { toast('갈 주제를 골라 주세요'); return; }
    const m = maps.find(x => x.id === mid);
    cur.nodes[id].nl = {m: mid, n: nid, mt: titleOf(m), nt: label(m.nodes[nid])};
    render(); save(); toast('노드 링크를 걸었어요 · 칩을 누르면 그 주제로 가요'); refresh();
  }
  btn.onclick = pick;
  if (typeof COMMANDS !== 'undefined') COMMANDS.push(['노드 링크 걸기…', '', '링크 연결 다른 주제 지도 바로가기', () => pick(), () => !!cur?.nodes[sel]]);
}

/* ---------- v3.25 M15 오류 안내 1단계: 오프라인이 되면 회색 정보 띠 (i), 닫기 가능·8초 뒤 저절로 사라짐 ---------- */
{
  const show = () => {
    if (!cur || $('editor').hidden || $('offHint')) return;
    const h = document.createElement('div'); h.id = 'offHint'; h.setAttribute('role', 'status');
    h.innerHTML = '<svg class="gic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg><span>인터넷이 끊겼어요. 고친 내용은 이 기기에 저장되고, 연결되면 동기화해요.</span><button type="button" aria-label="닫기">닫기</button>';
    h.querySelector('button').onclick = () => h.remove();
    $('editor').appendChild(h); setTimeout(() => h.remove(), 8000);
  };
  window.addEventListener('offline', show);
  window.addEventListener('online', () => $('offHint')?.remove());
  window.addEventListener('hashchange', () => setTimeout(() => { if (!navigator.onLine) show(); }, 400));
}

/* ===== v3.25 M21: 바꾸기에 [메모도 바꾸기], 찾기 결과가 메모에만 있으면 '메모' 표시 ===== */
{
  const row = $('replRow');
  if (row) {
    row.insertAdjacentHTML('beforeend', '<label id="replMemoL"><input type="checkbox" id="replMemo"> 메모도 바꾸기</label>');
    const rx = () => { const q = $('findIn').value.trim(); return q ? new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'), 'gi') : null; };
    const run = all => {
      const re = rx(); if (!re || !findRes.length) return toast('먼저 찾을 글자를 넣으세요');
      const to = $('replIn').value, memo = $('replMemo').checked, ids = all ? [...findRes] : [findRes[Math.max(0, findI)]];
      mark(); let c = 0;
      const f = s => s == null ? s : s.replace(re, () => { c++; return to; });
      for (const id of ids) {
        const n = cur.nodes[id], it = cur.items[id];
        if (n) { n.t = f(n.t); if (memo && n.note) n.note = f(n.note); }
        if (it) { it.t = f(it.t); if (it.cells) it.cells = it.cells.map(r => r.map(f)); if (memo && it.note) it.note = f(it.note); }
      }
      if (!c) { undoS.pop(); updateUndo(); return toast(memo ? '바꿀 글자가 없어요' : '바꿀 글자가 주제 글에 없어요. 메모에만 있으면 [메모도 바꾸기]를 켜세요'); }
      for (const el of ielS.values()) el._sig = null;
      render(); save(); toast(`${c}곳을 바꿨어요`); runFind();
    };
    $('replOne').onclick = () => run(false); $('replAll').onclick = () => run(true);
    $('replIn').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); e.stopImmediatePropagation(); run(e.ctrlKey || e.metaKey); } }, true);
  }
  const _sfc = showFindCount;
  showFindCount = function (q) {
    _sfc(q);
    const id = findRes[findI], n = id && (cur.nodes[id] || cur.items[id]); if (!n || !q) return;
    const qq = norm($('findIn').value).trim();
    const main = cur.nodes[id] ? norm(n.t) : norm(textOfItem(n));
    if (qq && !main.includes(qq)) $('findCnt').insertAdjacentHTML('beforeend', ' <span class="fMemo">메모</span>');
  };
}

const blobText = b => b.text ? b.text() : new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsText(b); });
/* ===== v3.25 M20: 인쇄 — 기본 한 장에 맞추기, 글자가 10pt 밑이면 경고 + [여러 장으로] ===== */
{
  const PG = {land: [1047, 718], port: [718, 1047]}; // A4, 여백 10mm, 96dpi 기준 px
  const minFont = () => {
    let m = Infinity;
    for (const el of document.querySelectorAll('#nodes .node')) { const v = parseFloat(getComputedStyle(el).fontSize); if (v > 0) m = Math.min(m, v); }
    return m === Infinity ? 15 : m;
  };
  function plan(multi) {
    const b = bounds(); if (!b) return null;
    const W = b.x1 - b.x0 + 80, H = b.y1 - b.y0 + 80, o = W >= H ? 'land' : 'port', [pw, ph] = PG[o];
    const fit = Math.min(pw / W, ph / H), mf = minFont(), pt = mf * fit * 0.75;
    if (!multi) return {o, tiles: [[0, 0, W, H]], pt, W, H};
    const s = Math.max(fit, 10 / 0.75 / mf), tw = pw / s, th = ph / s, cols = Math.ceil(W / tw), rows = Math.ceil(H / th), tiles = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) tiles.push([c * tw, r * th, tw, th]);
    return {o, tiles, pt: mf * s * 0.75, W, H};
  }
  async function doPrint(multi) {
    const p = plan(multi), blob = window.exportSvg({bg: '#ffffff'}); if (!p || !blob) return toast('인쇄할 내용이 없어요');
    const svg = await blobText(blob), vb = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
    const pages = p.tiles.map(([x, y, w, h]) => `<div class="pg">${svg.replace(/viewBox="[^"]+" width="[^"]+" height="[^"]+"/, `viewBox="${vb[0] + x} ${vb[1] + y} ${w} ${h}" preserveAspectRatio="xMidYMid meet"`)}</div>`).join('');
    const fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0'; document.body.appendChild(fr);
    const d = fr.contentDocument;
    d.open(); d.write(`<!doctype html><title>${esc(titleOf(cur))}</title><style>@page{size:A4 ${p.o === 'land' ? 'landscape' : 'portrait'};margin:10mm}html,body{margin:0}.pg{width:100%;height:${p.o === 'land' ? 190 : 277}mm;page-break-after:always;break-after:page}.pg:last-child{page-break-after:auto;break-after:auto}.pg svg{width:100%;height:100%}</style>${pages}`); d.close();
    setTimeout(() => { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) { toast('인쇄를 열지 못했어요'); } setTimeout(() => fr.remove(), 60000); }, 300);
  }
  const dlg = document.createElement('dialog'); dlg.id = 'printDlg';
  document.body.appendChild(dlg);
  function openPrint() {
    if (!cur) return; $('moreMenu') && ($('moreMenu').hidden = true); finishEdit(true);
    const one = plan(false); if (!one) return toast('인쇄할 내용이 없어요');
    const multi = plan(true), low = one.pt < 10;
    dlg.innerHTML = `<h3>인쇄</h3><p>A4 ${one.o === 'land' ? '가로' : '세로'} 한 장에 맞춰요. 가장 작은 글자 약 ${one.pt.toFixed(1)}pt</p>`
      + (low ? `<p class="prWarn">글자가 10pt보다 작아져 읽기 어려워요. [여러 장으로]를 고르면 ${multi.tiles.length}장에 10pt 이상으로 나눠 찍어요.</p>` : '')
      + `<div class="dlgBtns"><button data-x="close">닫기</button>${low ? '<button data-x="multi">여러 장으로</button>' : ''}<button data-x="one" class="pri">한 장에 인쇄</button></div>`;
    dlg.showModal();
  }
  dlg.addEventListener('click', e => {
    const x = e.target.closest('[data-x]')?.dataset.x; if (!x) return;
    dlg.close(); if (x === 'one') doPrint(false); if (x === 'multi') doPrint(true);
  });
  { const b = document.createElement('button'); b.id = 'mPrint'; b.textContent = '인쇄…'; b.onclick = openPrint; $('mPng')?.after(b); }
  COMMANDS.push(['인쇄', 'Mod+P', '인쇄 print 종이', openPrint]);
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'p' && cur && !$('editor').hidden) { e.preventDefault(); e.stopImmediatePropagation(); openPrint(); }
  }, true);
  window.openPrint = openPrint; window._printPlan = plan;
}

/* ===== v3.25 M19: 발표 모드 — 메모는 기본 숨김, [메모 보기]를 켜면 노드 옆에 작게 ===== */
{
  let memoOn = false;
  const pb = $('presentBar');
  if (pb) $('pExit').insertAdjacentHTML('beforebegin', '<button id="pMemo" aria-pressed="false" title="메모 보기">메모 보기</button><span class="vsep"></span>');
  const clear = () => document.querySelectorAll('#nodes .pmemo').forEach(e => e.remove());
  const paint = () => {
    clear(); if (!memoOn || !presenting || !cur) return;
    for (const n of Object.values(cur.nodes)) {
      if (!n.note) continue; const el = els.get(n.id); if (!el || el.hidden) continue;
      const d = document.createElement('div'); d.className = 'pmemo'; d.textContent = n.note.length > 160 ? n.note.slice(0, 160) + '…' : n.note; el.appendChild(d);
    }
  };
  const set = v => { memoOn = v; const b = $('pMemo'); if (b) { b.classList.toggle('on', v); b.setAttribute('aria-pressed', v); } paint(); };
  $('pMemo')?.addEventListener('click', () => set(!memoOn));
  const _r = render; render = function (...a) { const r = _r.apply(this, a); if (memoOn && presenting) paint(); return r; };
  const _sp = startPresent; startPresent = function () { set(false); return _sp.apply(this, arguments); };
  const _ep = endPresent; endPresent = function () { memoOn = false; clear(); return _ep.apply(this, arguments); };
  $('pExit').onclick = () => endPresent();
}

/* ===== v3.25 M12: 지도 목록 보기 — 휴대폰은 목록, 태블릿·PC는 썸네일 (기기마다 기억) ===== */
{
  const KEY = 'homeView';
  const defView = () => matchMedia('(max-width: 640px)').matches ? 'list' : 'grid';
  const view = () => { const v = ls.get(KEY); return v === 'list' || v === 'grid' ? v : defView(); };
  const tools = document.createElement('div'); tools.id = 'homeTools';
  tools.innerHTML = '<span class="sp"></span><div class="hvSeg" role="group" aria-label="목록 보기"><button data-hv="list" title="목록으로 보기">목록</button><button data-hv="grid" title="썸네일로 보기">썸네일</button></div>';
  $('mapList').before(tools);
  const apply = () => {
    const v = view(); $('mapList').classList.toggle('lv', v === 'list');
    tools.querySelectorAll('[data-hv]').forEach(b => { b.classList.toggle('on', b.dataset.hv === v); b.setAttribute('aria-pressed', b.dataset.hv === v); });
  };
  tools.addEventListener('click', e => { const b = e.target.closest('[data-hv]'); if (!b) return; ls.set(KEY, b.dataset.hv); apply(); });
  const _sh = showHome; showHome = async function () { const r = await _sh.apply(this, arguments); apply(); return r; };
  apply();
}

/* ===== v3.25 M12: 폴더 2단계 — 지도에 '상위' 또는 '상위/하위' 폴더, 목록 위 칩으로 거르기 ===== */
{
  let curFold = ls.get('homeFold') || '';
  const tools = $('homeTools');
  const bar = document.createElement('div'); bar.className = 'foldBar'; tools.prepend(bar);
  const clean = s => String(s || '').split('/').map(x => x.trim()).filter(Boolean).slice(0, 2).join('/');
  const inFold = (f, c) => !c || f === c || f.startsWith(c + '/');
  async function paint() {
    const list = $('mapList'); if (list.querySelector('.trashHead')) { bar.innerHTML = ''; return; }
    const maps = (await dbAll()).filter(m => !m.trash), byId = new Map(maps.map(m => [m.id, m]));
    const all = [...new Set(maps.map(m => clean(m.folder)).filter(Boolean))];
    const tops = [...new Set(all.map(f => f.split('/')[0]))].sort();
    if (curFold && !all.some(f => inFold(f, curFold))) curFold = '';
    const top = curFold.split('/')[0], subs = top ? [...new Set(all.filter(f => f.startsWith(top + '/')).map(f => f.split('/')[1]))].sort() : [];
    const chip = (f, l) => `<button data-fold-go="${esc(f)}" class="${f === curFold ? 'on' : ''}">${esc(l)}</button>`;
    bar.innerHTML = !tops.length ? '' : !top ? chip('', '전체') + tops.map(t => chip(t, t)).join('')
      : `<button data-fold-go="" class="back">‹ 전체</button>${chip(top, top)}${subs.length ? '<span class="fsep">›</span>' + subs.map(s => chip(top + '/' + s, s)).join('') : ''}`;
    for (const c of list.querySelectorAll('.card[data-id]')) {
      const m = byId.get(c.dataset.id); if (!m) continue; const f = clean(m.folder);
      c.hidden = !inFold(f, curFold);
      if (!c.querySelector('.cfold')) c.querySelector('.cdel')?.insertAdjacentHTML('beforebegin', `<button class="cfold" data-fold="${m.id}" title="폴더 고르기">${f ? esc(f.replace('/', ' › ')) : '폴더'}</button>`);
    }
  }
  bar.addEventListener('click', e => { const b = e.target.closest('[data-fold-go]'); if (!b) return; curFold = b.dataset.foldGo; ls.set('homeFold', curFold); paint(); });
  async function pick(id) {
    const m = await dbGet(id); if (!m) return;
    const all = [...new Set((await dbAll()).filter(x => !x.trash).map(x => clean(x.folder)).filter(Boolean))].sort();
    const now = clean(m.folder);
    const d = document.createElement('dialog'); d.className = 'foldDlg';
    d.innerHTML = `<h3>'${esc(titleOf(m))}' 폴더</h3>
      <div class="fl"><label><input type="radio" name="fd" value=""${now ? '' : ' checked'}> 폴더 없음</label>${all.map(f => `<label><input type="radio" name="fd" value="${esc(f)}"${f === now ? ' checked' : ''}> ${esc(f.replace('/', ' › '))}</label>`).join('')}</div>
      <label class="fnew">새 폴더 <input type="text" placeholder="예: 업무 또는 업무/회의 (2단계까지)" autocomplete="off"></label>
      <div class="dlgBtns"><button data-x="0">취소</button><button data-x="1" class="pri">옮기기</button></div>`;
    document.body.appendChild(d); d.showModal();
    const inp = d.querySelector('.fnew input');
    inp.addEventListener('input', () => { if (inp.value.trim()) d.querySelectorAll('input[name="fd"]').forEach(r => r.checked = false); });
    d.addEventListener('click', async e => {
      const x = e.target.closest('[data-x]')?.dataset.x; if (x == null) return;
      if (x === '1') {
        if ((inp.value.match(/\//g) || []).length > 1) { toast('폴더는 2단계까지만 만들 수 있어요'); return; }
        const v = inp.value.trim() ? clean(inp.value) : (d.querySelector('input[name="fd"]:checked')?.value ?? now);
        if (v !== now) { if (v) m.folder = v; else delete m.folder; m.updated = Date.now(); await dbPut(m); window.onMapSaved?.(); toast(v ? `'${v.replace('/', ' › ')}' 폴더로 옮겼어요` : '폴더에서 뺐어요'); }
      }
      d.close(); d.remove(); showHome();
    });
  }
  $('mapList').addEventListener('click', e => { const b = e.target.closest('[data-fold]'); if (!b) return; e.stopImmediatePropagation(); pick(b.dataset.fold); }, true);
  const _sh = showHome; showHome = async function () { const r = await _sh.apply(this, arguments); await paint(); return r; };
}

/* ===== v3.25 M15: 개요 패널 키보드 — ↑↓ 옮기기, ← 접기/부모, → 펼치기/첫 자식 ===== */
{
  const body = $('lyBody');
  if (body) {
    body.tabIndex = 0; body.setAttribute('aria-label', '개요 목록 (↑↓ 옮기기 · ← 접기 · → 펼치기)');
    body.addEventListener('click', () => body.focus({preventScroll: true}));
    const kidsOf = id => (index().get(id) || []);
    window.addEventListener('keydown', e => {
      if (document.activeElement !== body || !cur || e.ctrlKey || e.metaKey || e.altKey) return;
      if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter'].includes(e.key)) return;
      e.preventDefault(); e.stopImmediatePropagation();
      const rows = [...body.querySelectorAll('[data-go]')].map(r => r.dataset.go); if (!rows.length) return;
      const i = rows.indexOf(sel);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { const j = i < 0 ? 0 : Math.max(0, Math.min(rows.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))); goToElem(rows[j]); }
      else {
        const n = cur.nodes[sel]; if (!n) { if (i < 0) goToElem(rows[0]); return; }
        const kids = kidsOf(n.id);
        if (e.key === 'ArrowLeft') { if (kids.length && !n.f) toggleFold(n.id); else if (n.p && cur.nodes[n.p]) goToElem(n.p); }
        else if (e.key === 'ArrowRight') { if (kids.length && n.f) toggleFold(n.id); else if (kids.length) { const nx = rows[i + 1]; goToElem(cur.nodes[nx]?.p === n.id ? nx : kids[0].id); } }
        else if (e.key === 'Enter') { setLayers(false); select(n.id); }
      }
      setTimeout(() => { renderLayers(); body.querySelector('.lyr.on')?.scrollIntoView?.({block: 'nearest'}); body.focus({preventScroll: true}); }, 0);
    }, true);
  }
}

/* ===== v3.25 M5·M6: 보기 전용 HTML 내보내기 (공유 링크 없음, 그림과 개요만 담은 파일 하나) ===== */
{
  const fmtSeg = document.querySelector('#expDlg [data-o="fmt"]');
  if (fmtSeg) {
    fmtSeg.insertAdjacentHTML('beforeend', '<button data-v="html">보기 전용 HTML</button>');
    const EXP = window._EXP;
    window.expUIHook = () => {
      if (EXP.fmt !== 'html') return;
      document.querySelectorAll('#expDlg .epng,#expDlg [data-o="sc"],#expDlg [data-o="bg"]').forEach(e => e.hidden = true);
      document.querySelectorAll('#expDlg [data-o="range"]').forEach(e => e.hidden = false);
      const lb = [...document.querySelectorAll('#expDlg label.eimg')]; lb.forEach((e, i) => e.hidden = i !== 0); // 범위 이름표만
      document.querySelector('#expDlg [data-x="copy"]').hidden = true;
      $('expHint').textContent = '받는 사람이 브라우저로 열어 보기만 하는 파일이에요. 지도 그림(사진 포함)과 개요가 들어가고, 고칠 수는 없어요.';
    };
    // v3.25 M10: 범례는 내보내기에만 — 이 지도에 쓴 기호를 묶음 이름과 함께
    const legend = () => {
      const used = new Set(Object.values(cur.nodes).map(n => n.ic).filter(Boolean)); if (!used.size) return '';
      const G = window.NICON_GROUPS || [];
      const rows = G.map(([g, l]) => [g, [...l].filter(e => used.has(e))]).filter(r => r[1].length);
      const other = [...used].filter(e => !G.some(([, l]) => [...l].includes(e)));
      if (other.length) rows.push(['기타', other]);
      return `<details open class="lg"><summary>기호 범례</summary><p>${rows.map(([g, l]) => `<b>${esc(g)}</b> ${l.map(esc).join(' ')}`).join(' · ')}</p></details>`;
    };
    const build = async () => {
      const box = EXP.range === 'sel' ? window.selExportBox() : null;
      const blob = window.exportSvg({box}); if (!blob) return null;
      const svg = await blobText(blob), title = titleOf(cur);
      const rows = window.outlineRows().map(r => `<li style="margin-left:${r.d * 18}px">${esc(r.t)}${r.note ? `<div class="nt">${esc(r.note)}</div>` : ''}</li>`).join('');
      return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<style>body{margin:0;font-family:system-ui,-apple-system,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;color:#1d1d1f;background:#f4f3f8}
header{position:sticky;top:0;display:flex;align-items:center;gap:8px;padding:10px 16px;background:#fffffff0;border-bottom:1px solid #e5e5ea;z-index:2}
header h1{font-size:17px;margin:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}header small{color:#5a5a64}
header button{min-width:44px;min-height:36px;border:1px solid #d1d1d6;background:#fff;border-radius:8px;font-size:16px}
#map{overflow:auto;height:calc(100vh - 57px);touch-action:pan-x pan-y pinch-zoom}#map>div{transform-origin:0 0;width:max-content}
#map svg{display:block;max-width:none}details{background:#fff;margin:0;padding:12px 16px;border-top:1px solid #e5e5ea}
summary{font-weight:600;cursor:pointer}ul{list-style:none;padding:8px 0 0;margin:0}li{padding:3px 0}.nt{color:#5a5a64;font-size:13px;white-space:pre-wrap;margin-left:12px}</style></head>
<body><header><h1>${esc(title)}</h1><small>보기 전용</small><button id="zo" title="작게">−</button><button id="zf" title="화면에 맞추기">맞춤</button><button id="zi" title="크게">＋</button></header>
<div id="map"><div id="cv">${svg}</div></div>${legend()}<details><summary>개요</summary><ul>${rows}</ul></details>
<script>(()=>{const m=document.getElementById('map'),c=document.getElementById('cv'),s=c.querySelector('svg'),W=+s.getAttribute('width'),H=+s.getAttribute('height');let k=1;
const set=v=>{k=Math.max(.1,Math.min(4,v));s.setAttribute('width',W*k);s.setAttribute('height',H*k);};
const fit=()=>set(Math.min(m.clientWidth/W,m.clientHeight/H,1));
document.getElementById('zi').onclick=()=>set(k*1.25);document.getElementById('zo').onclick=()=>set(k/1.25);document.getElementById('zf').onclick=fit;fit();})();<\/script></body></html>`;
    };
    $('expDlg').addEventListener('click', async e => {
      if (EXP.fmt !== 'html' || e.target.closest('[data-x]')?.dataset.x !== 'save') return;
      e.stopImmediatePropagation(); $('expDlg').close();
      try { const h = await build(); if (h) await shareFile(new Blob([h], {type: 'text/html'}), fileBase() + (EXP.range === 'sel' ? '_선택' : '') + '_보기전용.html'); }
      catch (err) { toast('내보내지 못했어요: ' + (err?.message || err)); }
    }, true);
    window._viewHtml = build;
  }
}

/* ===== v3.25 M14: 휴대폰 주제 ⋯ 메뉴에 복사·복제·다른 지도로 묶음 (지우기 바로 위) ===== */
{
  const del = $('nbDel'), box = del?.parentElement;
  if (box) {
    const mk = (id, label, fn) => { const b = document.createElement('button'); b.id = id; b.className = 'nbGrp'; b.textContent = label; b.onclick = fn; box.insertBefore(b, del); return b; };
    const sep = document.createElement('div'); sep.className = 'nbSep'; box.insertBefore(sep, del);
    mk('nbCopyM', '복사', () => { if (sel && cur.nodes[sel]) window.clipCopyExt?.(false); });
    mk('nbDupM', '복제', () => { if (!sel || !cur.nodes[sel] || sel === cur.root) return toast('중심 주제는 복제할 수 없어요'); msel.clear(); msel.add(sel); dupMulti(); });
    mk('nbSendM', '다른 지도로…', () => $('nbSend')?.click());
    const sep2 = document.createElement('div'); sep2.className = 'nbSep'; box.insertBefore(sep2, del);
  }
}

/* ===== v3.25 A6: 집중 보기 — 고른 가지(와 거기까지 오는 길)만 보이게, 띠에서 [끝내기] ===== */
{
  let focusId = null, keep = new Set();
  const calc = () => {
    keep = new Set(); if (!focusId || !cur?.nodes[focusId]) { focusId = null; return; }
    subtree(focusId).forEach(id => keep.add(id));
    let p = cur.nodes[focusId].p; while (p && cur.nodes[p]) { keep.add(p); p = cur.nodes[p].p; }
  };
  const _dl = drawLinks;
  drawLinks = function () {
    if (!focusId) return _dl.apply(this, arguments);
    const off = [];
    for (const id of Object.keys(cur.nodes)) if (!keep.has(id)) { const inf = INF.get(id); if (inf && !inf.hid) { inf.hid = true; off.push(inf); } }
    try { return _dl.apply(this, arguments); } finally { off.forEach(i => { i.hid = false; }); }
  };
  const paint = () => { for (const [id, el] of els) el.classList.toggle('fhide', !!focusId && !keep.has(id)); };
  const band = () => {
    let b = $('focusBand');
    if (!focusId) { b?.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'focusBand'; b.setAttribute('role', 'status'); $('editor').appendChild(b); b.addEventListener('click', e => { if (e.target.closest('[data-fx]')) stop(); }); }
    const n = cur.nodes[focusId]; b.innerHTML = `<span>집중 보기 · '${esc((n.t || '').split('\n')[0] || '빈 주제')}' 가지만 보여요</span><button data-fx="1">끝내기</button>`;
  };
  function start(id) {
    id = id || sel; if (!cur?.nodes[id]) return toast('먼저 주제를 고르세요');
    if (id === cur.root) return toast('중심 주제는 이미 전체예요. 가지를 골라 주세요');
    finishEdit(true); focusId = id; calc(); $('editor').classList.add('focusing'); render(); band();
    const b = unionBox([...subtree(id)].map(elemBox).filter(Boolean)); if (b) flyTo(viewFor(b, {maxK: 1.6}));
  }
  function stop() { if (!focusId) return; focusId = null; keep.clear(); $('editor').classList.remove('focusing'); render(); band(); }
  const _r = render; render = function () { if (focusId) calc(); const r = _r.apply(this, arguments); paint(); if (focusId) band(); else $('focusBand')?.remove(); return r; };
  window.addEventListener('hashchange', stop);
  document.addEventListener('keydown', e => { if (focusId && e.key === 'Escape' && !editing && !document.querySelector('dialog[open]')) { e.preventDefault(); e.stopImmediatePropagation(); stop(); } }, true);
  COMMANDS.push(['집중 보기 (고른 가지만)', '', '포커스 집중 가지만 보기 focus', () => start(), () => cur?.nodes[sel] && sel !== cur.root]);
  const box = $('nbDel')?.parentElement;
  if (box) { const b = document.createElement('button'); b.id = 'nbFocus'; b.textContent = '집중 보기'; b.onclick = () => start(); box.insertBefore(b, $('nbCopyM') || $('nbDel')); }
  window.focusBranch = start; window.endFocus = stop;
}

/* ===== v3.25 A16: 홈에 마지막 백업 시각 (오늘·며칠 전·없음, 7일 넘으면 주황) ===== */
{
  const tools = $('homeTools');
  if (tools) {
    const el = document.createElement('button'); el.id = 'lastBk'; el.title = '모든 지도 백업 저장';
    tools.querySelector('.sp')?.after(el);
    const paint = () => {
      const t = ls.get('lastBackup'), now = Date.now();
      if (!t) { el.textContent = '백업한 적 없음 · 지금 백업'; el.className = 'old'; return; }
      const d = new Date(t), days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5);
      const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      el.textContent = '마지막 백업 ' + (days <= 0 ? `오늘 ${hm}` : days === 1 ? `어제 ${hm}` : `${days}일 전`);
      el.className = now - t > 7 * 864e5 ? 'old' : '';
    };
    el.onclick = async () => { await window.backupAll?.(); paint(); };
    const _sh = showHome; showHome = async function () { const r = await _sh.apply(this, arguments); paint(); return r; };
    paint();
  }
}

/* ===== v3.25 A20: 방사형 배치 — 중심 둘레로 가지를 고리마다 펼침 (잎 수만큼 각도를 나눠 가짐) ===== */
{
  LAYS.push(['radial', '방사형']);
  LY_ICON.radial = '<rect x="17" y="9" width="10" height="6" rx="2"/><path d="M22 9V4M22 15v5M17 12h-7M27 12h7M18 9l-5-5M26 9l5-5M18 15l-5 5M26 15l5 5"/>';
  const S = id => sz.get(id) || {w: 80, h: 32};
  COMMANDS.push(['지도 배치: 방사형', '', '레이아웃 자동 정렬 방사형 원형 둘레 radial', () => setLayout('radial')]);
  const _la = layoutAll;
  layoutAll = function () {
    if (layOf() !== 'radial') return _la.apply(this, arguments);
    LAYM = new Map(); LAYDECO = [];
    const root = cur.nodes[cur.root]; if (!root) return;
    const kidsOf = n => n.f ? [] : (CH.get(n.id) || []);
    const LV = new Map(), DP = new Map();
    const leaves = id => { if (LV.has(id)) return LV.get(id); const ks = kidsOf(cur.nodes[id]); const v = ks.length ? ks.reduce((a, k) => a + leaves(k.id), 0) : 1; LV.set(id, v); return v; };
    const depth = id => { if (DP.has(id)) return DP.get(id); const ks = kidsOf(cur.nodes[id]); const v = ks.length ? 1 + Math.max(...ks.map(k => depth(k.id))) : 0; DP.set(id, v); return v; };
    const total = leaves(root.id), maxD = Math.max(1, depth(root.id));
    let maxW = 0; for (const n of Object.values(cur.nodes)) if (n.id !== root.id) maxW = Math.max(maxW, Math.min(220, S(n.id).w));
    const g = Math.max(150, maxW + 50, (total * 48) / (2 * Math.PI * maxD));
    const r0 = Math.max(S(root.id).w, S(root.id).h) / 2 + 40;
    const place = (n, a0, a1, d) => {
      const ks = kidsOf(n), L = leaves(n.id); let a = a0;
      for (const k of ks) {
        const span = (a1 - a0) * leaves(k.id) / L, mid = a + span / 2, r = r0 + g * (d + 0.7);
        k.x = r1(root.x + Math.cos(mid) * r); k.y = r1(root.y + Math.sin(mid) * r);
        k.s = Math.cos(mid) >= 0 ? 1 : -1;
        place(k, a, a + span, d + 1); a += span;
      }
    };
    place(root, -Math.PI / 2, Math.PI * 1.5, 0);
  };
  const _lg = linkGeo;
  linkGeo = function (n, w) {
    if (!(cur.auto && layOf() === 'radial')) return _lg.apply(this, arguments);
    const p = cur.nodes[n.p], ps = S(p.id), cs = S(n.id), f = r1;
    const dx = n.x - p.x, dy = n.y - p.y, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
    const edge = (m, s, x, y) => { const t = Math.min(s.w / 2 / (Math.abs(x) || 1e-9), s.h / 2 / (Math.abs(y) || 1e-9)); return [m.x + x * t, m.y + y * t]; };
    const [x1, y1] = edge(p, ps, ux, uy), [x2, y2] = edge(n, cs, -ux, -uy);
    return {d: `M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`, heads: []};
  };
}

/* ===== v3.25 A15: 내보내기 — 텍스트 개요·PDF(인쇄 창) 형식, 형식마다 '빠지는 것' 한 줄, 글 형식은 미리 보기 ===== */
{
  const EXP = window._EXP, dlg = $('expDlg'), seg = dlg?.querySelector('[data-o="fmt"]');
  if (seg && EXP) {
    seg.insertAdjacentHTML('beforeend', '<button data-v="txt">텍스트 개요</button><button data-v="pdf">PDF (인쇄 창)</button>');
    const toTxt = () => window.outlineRows().map(r => '    '.repeat(r.d) + r.t + (r.note ? '\n' + r.note.split('\n').map(l => '    '.repeat(r.d + 1) + '· ' + l).join('\n') : '')).join('\n') + '\n';
    const LOSE = {png: '메모 글·노드 링크는 그림에 안 들어가요', svg: '메모 글·노드 링크는 그림에 안 들어가요', md: '그림·손글씨·색·위치는 빠지고 글만 남아요', opml: '보드 요소·그림·색·위치는 빠지고 주제 나무만 남아요', txt: '메모 외의 서식·그림·위치는 빠지고 들여쓴 글만 남아요', html: '고치기 기능은 빠지고 보기만 돼요', pdf: '메모 글은 빠지고 지도 그림만 종이 크기로 나가요'};
    const prev = document.createElement('pre'); prev.className = 'expPrev'; prev.hidden = true; $('expHint').after(prev);
    const lose = document.createElement('p'); lose.className = 'expLose'; prev.after(lose);
    const baseHook = window.expUIHook;
    window.expUIHook = () => {
      baseHook?.();
      const f = EXP.fmt, img = f === 'png' || f === 'svg';
      if (f === 'txt' || f === 'pdf') {
        dlg.querySelectorAll('.epng,[data-o="sc"],[data-o="bg"],[data-o="range"],label.eimg').forEach(e => e.hidden = true);
        dlg.querySelector('[data-x="copy"]').hidden = f !== 'txt';
        $('expHint').textContent = f === 'txt' ? '메모장·메일에 붙이는 들여쓴 글 개요' : '인쇄 창이 열리면 대상에서 [PDF로 저장]을 고르세요';
      }
      lose.textContent = LOSE[f] ? '빠지는 것: ' + LOSE[f] : '';
      const text = f === 'md' ? window.toMarkdown() : f === 'opml' ? window.toOpml() : f === 'txt' ? toTxt() : '';
      prev.hidden = !text; if (text) { const L = text.split('\n'); prev.textContent = L.slice(0, 12).join('\n') + (L.length > 13 ? '\n…' : ''); }
      void img;
    };
    dlg.addEventListener('click', async e => {
      const x = e.target.closest('[data-x]')?.dataset.x; if (!x || x === 'close' || (EXP.fmt !== 'txt' && EXP.fmt !== 'pdf')) return;
      e.stopImmediatePropagation();
      if (EXP.fmt === 'pdf') { dlg.close(); window.openPrint?.(); return; }
      try {
        if (x === 'copy') { await navigator.clipboard.writeText(toTxt()); dlg.close(); toast('클립보드에 복사했어요'); return; }
        dlg.close(); await shareFile(new Blob([toTxt()], {type: 'text/plain'}), fileBase() + '.txt');
      } catch (err) { toast('내보내지 못했어요: ' + (err?.message || err)); }
    }, true);
  }
}

/* ===== v3.25 A10: 휴대폰에서 개요는 아래 시트 (반 → 전체), 위쪽에 지도가 함께 보임 ===== */
{
  const ly = $('layers'), head = ly?.querySelector('.lyh');
  if (head) {
    const grab = document.createElement('button'); grab.className = 'lyGrab'; grab.title = '개요 시트 크게·작게'; grab.setAttribute('aria-label', '개요 시트 크게·작게');
    head.prepend(grab);
    const set = full => { ly.classList.toggle('full', full); grab.setAttribute('aria-expanded', full); };
    grab.onclick = () => set(!ly.classList.contains('full'));
    let y0 = null;
    grab.addEventListener('pointerdown', e => { y0 = e.clientY; });
    grab.addEventListener('pointerup', e => { if (y0 == null) return; const dy = e.clientY - y0; y0 = null; if (Math.abs(dy) < 24) return; e.preventDefault(); if (dy < 0) set(true); else if (ly.classList.contains('full')) set(false); else setLayers(false); });
    new MutationObserver(() => { if (ly.hidden) set(false); }).observe(ly, {attributes: true, attributeFilter: ['hidden']});
  }
}

/* ===== v3.25 A14: 주제를 지우면 아래 띠에 [되돌리기] (6초) ===== */
{
  let t = 0;
  const band = html => {
    $('delHint')?.remove(); clearTimeout(t);
    const b = document.createElement('div'); b.id = 'delHint'; b.setAttribute('role', 'status');
    b.innerHTML = `<span>${html}</span><button data-dh="u">되돌리기</button><button data-dh="x" aria-label="닫기">✕</button>`;
    b.addEventListener('click', e => { const k = e.target.closest('[data-dh]')?.dataset.dh; if (!k) return; if (k === 'u') { undo(); render(); save(); toast('되돌렸어요'); } b.remove(); });
    for (const ev of ['pointerdown', 'mousedown']) b.addEventListener(ev, e => e.stopPropagation());
    $('editor').appendChild(b); t = setTimeout(() => b.remove(), 6000);
  };
  const show = (name, n) => band(`'${esc(name)}'${n > 1 ? ` 가지(주제 ${n}개)` : ''}를 지웠어요`);
  window.undoBand = band;
  // A19: 끌어서 다른 주제 위에 놓아 부모를 바꾸면 같은 띠로 알리고 [되돌리기]
  const nm = id => (cur.nodes[id]?.t || '').split('\n')[0] || '빈 주제';
  const _drop = dropNode;
  dropNode = function (g) {
    const n = cur?.nodes[g?.nid], p0 = n?.p;
    _drop.apply(this, arguments);
    if (n && g.target && cur.nodes[g.nid] && p0 !== g.target) band(`'${esc(nm(g.nid))}' 주제를 '${esc(nm(g.target))}' 아래로 옮겼어요`);
  };
  const watch = () => {
    if (!cur || !sel || !cur.nodes[sel] || sel === cur.root) return;
    const id = sel, name = (cur.nodes[id].t || '').split('\n')[0] || '빈 주제', n = subtree(id).length, before = Object.keys(cur.nodes).length;
    setTimeout(() => { if (cur && !cur.nodes[id] && Object.keys(cur.nodes).length < before) show(name, n); }, 0);
  };
  document.addEventListener('click', e => { if (e.target.closest('#nbDel,[data-cm="nbDel"]')) watch(); }, true);
  document.addEventListener('keydown', e => { if ((e.key === 'Delete' || e.key === 'Backspace') && !editing && !e.target.closest?.('input,textarea,[contenteditable]')) watch(); }, true);
  window.addEventListener('hashchange', () => $('delHint')?.remove());
}

/* ===== v3.25 A22: 지금 쓰는 도구를 위 가운데 작은 칩으로 (펜·형광펜·지우개 / 글 쓰는 중) ===== */
{
  const chip = document.createElement('div'); chip.id = 'toolChip'; chip.hidden = true; chip.setAttribute('role', 'status');
  $('editor').appendChild(chip);
  for (const ev of ['pointerdown', 'mousedown']) chip.addEventListener(ev, e => e.stopPropagation());
  chip.addEventListener('click', e => { if (!e.target.closest('[data-tc]')) return; if (mode === 'ink') setMode('edit'); else finishEdit(true); upd(); });
  function upd() {
    if (!cur || $('editor').hidden || presenting) { chip.hidden = true; return; }
    let txt = '';
    if (mode === 'ink') txt = pen.t === 'er' ? '지우개' : pen.t === 'hl' ? '형광펜' : '펜으로 쓰는 중';
    else if (editing && cur.nodes[editing]) txt = '글 쓰는 중';
    chip.hidden = !txt; if (!txt) return;
    chip.innerHTML = `<i class="dot${mode === 'ink' && pen.t !== 'er' ? '' : ' plain'}" style="${mode === 'ink' && pen.t !== 'er' ? `background:${esc(pen.c || '#1d1d1f')}` : ''}"></i><span>${txt}</span><button data-tc="1">${mode === 'ink' ? '끝내기' : '쓰기 끝'}</button>`;
  }
  const _sm = setMode; setMode = function () { const r = _sm.apply(this, arguments); upd(); return r; };
  const _se = startEdit; startEdit = function () { const r = _se.apply(this, arguments); upd(); return r; };
  const _fe = finishEdit; finishEdit = function () { const r = _fe.apply(this, arguments); upd(); return r; };
  const _rb = renderPenBars; renderPenBars = function () { const r = _rb.apply(this, arguments); upd(); return r; };
  window.addEventListener('hashchange', () => setTimeout(upd, 0));
}

/* ===== v3.25 A23: 주제 잠금 — 🔒 표시, 잠긴 주제(와 그 가지)는 글 고치기·옮기기·지우기가 막힘 ===== */
{
  const lockedIn = id => subtree(id).some(k => cur.nodes[k]?.lk);
  const toggle = () => {
    const n = cur?.nodes[sel]; if (!n) return;
    finishEdit(true); mark(); if (n.lk) delete n.lk; else n.lk = true; render(); save();
    toast(n.lk ? '주제를 잠갔어요 · 고치기·옮기기·지우기가 막혀요' : '주제 잠금을 풀었어요');
  };
  const _se = startEdit; startEdit = function (id) { if (cur?.nodes[id]?.lk) { toast('잠긴 주제예요 · 잠금을 풀면 고칠 수 있어요'); return; } return _se.apply(this, arguments); };
  const _dn = delNode; delNode = function (id) { if (cur?.nodes[id] && lockedIn(id)) { toast('잠긴 주제가 있어 지울 수 없어요 (잠금을 먼저 푸세요)'); return; } return _dn.apply(this, arguments); };
  $('stage').addEventListener('pointermove', () => { if (gest?.type === 'node' && !gest.moved && cur?.nodes[gest.nid]?.lk) { gest.type = 'pan'; gest.vx = view.x; gest.vy = view.y; } }, true);
  const _r = render; render = function () { const r = _r.apply(this, arguments); if (cur) for (const [id, el] of els) el.classList.toggle('nlocked', !!cur.nodes[id]?.lk); const b = $('nbLockN'); if (b && cur?.nodes[sel]) b.textContent = cur.nodes[sel].lk ? '잠금 풀기' : '잠그기'; return r; };
  const box = $('nbDel')?.parentElement;
  if (box) { const b = document.createElement('button'); b.id = 'nbLockN'; b.textContent = '잠그기'; b.onclick = toggle; box.insertBefore(b, $('nbFocus') || $('nbCopyM') || $('nbDel')); }
  document.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey) || !e.shiftKey || e.key.toLowerCase() !== 'l' || !cur?.nodes[sel] || msel.size || editing) return;
    e.preventDefault(); e.stopImmediatePropagation(); toggle();
  }, true);
  COMMANDS.push(['주제 잠그기/풀기', 'Mod+Shift+L', '잠금 lock 고정 주제', toggle, () => !!cur?.nodes[sel]]);
}

/* ===== v3.25 M7: 펜으로 한 주제 안에서 다른 주제 안까지 그으면 필기 대신 연결선 (형광펜·지우개 제외) ===== */
{
  const hit = (x, y) => { for (const [id, el] of els) { if (el.hidden) continue; const n = cur.nodes[id], s = sz.get(id); if (n && s && Math.abs(x - n.x) <= s.w / 2 && Math.abs(y - n.y) <= s.h / 2) return id; } return null; };
  const _cd = commitDraw;
  commitDraw = function (g) {
    let a = null, b = null;
    try {
      const P = g?.s?.p;
      if (cur && P && P.length >= 6 && !g.s.h && g.s.t !== 'er') { a = hit(P[0], P[1]); b = hit(P[P.length - 3], P[P.length - 2]); }
    } catch { a = b = null; }
    if (!a || !b || a === b) return _cd.apply(this, arguments);
    if (liveRaf) { cancelAnimationFrame(liveRaf); liveRaf = 0; }
    if (gest === g) gest = null;
    try { pencilLiveOff(); $('liveInk')?.removeAttribute('d'); } catch {}
    toast('두 주제를 연결선으로 이었어요 · ↶로 되돌리기');
    makeEdge(a, b);
  };
}

/* ===== v3.25 도구 모음에 새 기능 등록 — 도구 모음 편집 목록과 [더 보기]에 아이콘·이름으로 나옴.
   기존 사용자의 저장된 배치는 그대로 두고, 새 도구는 처음엔 숨김(더 보기 안)으로 붙임 ===== */
{
  const rail = $('rail'), end = rail?.querySelector(':scope > [data-xtool="cust"]') || rail?.querySelector(':scope > .rszb');
  if (rail) {
    const P = s => `<svg viewBox="0 0 24 24">${s}</svg>`;
    const NEED = () => { if (!cur) { toast('지도를 연 뒤에 쓸 수 있어요'); return false; } return true; };
    const SELN = () => { if (!cur?.nodes[sel]) { toast('먼저 주제를 고르세요'); return false; } return true; };
    const TOOLS = [
      ['focus', '집중', '집중 보기 (고른 가지만)', P('<circle cx="12" cy="12" r="3"/><path d="M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4"/>'), () => SELN() && window.focusBranch?.()],
      ['radial', '방사형', '지도 배치: 방사형', P('<circle cx="12" cy="12" r="2.5"/><path d="M12 9.5V3M12 14.5V21M9.5 12H3M14.5 12H21M10.2 10.2 5.5 5.5M13.8 13.8l4.7 4.7M13.8 10.2l4.7-4.7M10.2 13.8l-4.7 4.7"/>'), () => NEED() && setLayout('radial')],
      ['nlink', '노드 링크', '노드 링크 (다른 주제로 가는 칩)', P('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'), () => SELN() && $('nbNlink')?.click()],
      ['send', '다른 지도로', '다른 지도로 복사·이동', P('<rect x="3" y="6" width="11" height="12" rx="2"/><path d="M14 12h7M18 9l3 3-3 3"/>'), () => SELN() && $('nbSend')?.click()],
      ['lockn', '주제 잠금', '주제 잠그기·풀기', P('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'), () => SELN() && $('nbLockN')?.click()],
      ['replace', '바꾸기', '찾아 바꾸기', P('<circle cx="10" cy="10" r="5.5"/><path d="M14 14l3 3M15 20h6M18 17l3 3-3 3"/>'), () => NEED() && COMMANDS.find(c => c[0] === '찾아 바꾸기')?.[3]()],
      ['hist', '기록', '바뀐 기록 (자동 기록)', P('<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.6"/><path d="M4 4v4.6h4.6M12 8v4l3 2"/>'), () => NEED() && window.openHistory?.()],
      ['present', '발표', '프레젠테이션 (F5)', P('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M10 8l4 2-4 2zM12 16v4M8 20h8"/>'), () => NEED() && startPresent()],
      ['print', '인쇄', '인쇄·PDF', P('<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>'), () => NEED() && window.openPrint?.()],
      ['export', '내보내기', '내보내기 (그림·개요·보기 전용)', P('<path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>'), () => NEED() && window.openExport?.()],
    ];
    const keys = [];
    for (const [k, label, title, svg, fn] of TOOLS) {
      if (rail.querySelector(`:scope > [data-xtool="${k}"]`)) continue;
      const b = document.createElement('button'); b.dataset.xtool = k; b.title = title; b.innerHTML = svg + label;
      b.addEventListener('pointerdown', e => e.preventDefault());
      b.onclick = () => { railFly && (railFly.hidden = true); fn(); };
      rail.insertBefore(b, end); keys.push('x:' + k);
    }
    // 한 번만: 저장된 배치에 새 도구를 끝에 붙이되 숨김으로 (이미 사용자가 다룬 도구는 건드리지 않음)
    const c = ls.get('railCfg') || {};
    const known = new Set([...(c.order || []), ...(c.hidden || [])]);
    const fresh = keys.filter(k => !known.has(k));
    if (fresh.length) {
      const cur0 = [...rail.children].map(el => el.dataset.tool ? 't:' + el.dataset.tool : el.dataset.xtool && !['fold', 'cust'].includes(el.dataset.xtool) ? 'x:' + el.dataset.xtool : el.dataset.sep ? 'h:' + el.dataset.sep : null).filter(Boolean);
      const order = c.order ? [...c.order, ...fresh.filter(k => !c.order.includes(k))] : cur0;
      ls.set('railCfg', {...c, order, hidden: [...(c.hidden || []), ...fresh]});
    }
    window.applyRail?.();
  }
}

/* ===== v3.25 A21: 지도 안 찾기 — 접힌 가지 안 결과 표시, 결과 없을 때 비슷한 주제 ===== */
{
  const fb = $('findBox');
  if (fb) {
    const sim = document.createElement('div'); sim.id = 'findSim'; sim.hidden = true; fb.after(sim);
    const grams = s => { s = norm(s).replace(/\s/g, ''); const g = new Set(); for (let i = 0; i < s.length; i++) { g.add(s[i]); if (i < s.length - 1) g.add(s.slice(i, i + 2)); } return g; }; // 글자+두 글자 묶음(짧은 한글 오타도 잡힘)
    const score = (a, b) => { if (!a.size || !b.size) return 0; let c = 0; for (const x of a) if (b.has(x)) c++; return 2 * c / (a.size + b.size); };
    const inFold = id => { let p = cur?.nodes[id]?.p; while (p && cur.nodes[p]) { if (cur.nodes[p].f) return true; p = cur.nodes[p].p; } return false; };
    const _sfc = showFindCount;
    showFindCount = function (q) {
      _sfc.apply(this, arguments);
      const c = $('findCnt'); sim.hidden = true; sim.innerHTML = '';
      if (!q || !cur) return;
      if (findRes.length && findI >= 0 && inFold(findRes[findI])) c.insertAdjacentHTML('beforeend', '<span class="fFold">접힌 가지 안</span>');
      if (findRes.length) return;
      const qv = $('findIn').value.trim(), qg = grams(qv);
      const best = Object.values(cur.nodes).map(n => [n, score(qg, grams((n.t || '').split('\n')[0]))]).filter(x => x[1] >= 0.3).sort((a, b) => b[1] - a[1]).filter((x, i, a) => a.findIndex(y => (y[0].t || '').split('\n')[0] === (x[0].t || '').split('\n')[0]) === i).slice(0, 3);
      sim.innerHTML = best.length ? '<span>비슷한 주제</span>' + best.map(([n]) => `<button data-id="${n.id}">${esc((n.t || '').split('\n')[0])}</button>`).join('') : '<span>찾는 글이 주제·메모·표에 없어요</span>';
      sim.hidden = false;
    };
    sim.addEventListener('click', e => { const id = e.target.closest('[data-id]')?.dataset.id; if (id && cur?.nodes[id]) { sim.hidden = true; goToElem(id); } });
    for (const ev of ['pointerdown', 'mousedown']) sim.addEventListener(ev, e => e.stopPropagation());
    new MutationObserver(() => { if (fb.hidden) sim.hidden = true; }).observe(fb, {attributes: true, attributeFilter: ['hidden']});
  }
}

/* ===== v3.25 A4: 입력 진단은 메뉴 맨 아래 [고급] 안으로 (메뉴 묶음은 DOMContentLoaded에 만들어지므로 그 뒤에) ===== */
{
  const run = () => {
    const mm = $('moreMenu'), a = $('mDiag'), b = $('mDiagLog');
    if (!mm || !a || !b || mm.querySelector('.mAdv')) return;
    const from = a.closest('.msec');
    const d = document.createElement('details'); d.className = 'msec mAdv';
    d.innerHTML = '<summary>고급</summary>'; d.append(a, b);
    const ver = $('mVer'); ver && ver.parentNode === mm ? mm.insertBefore(d, ver) : mm.appendChild(d);
    const h = from?.querySelector('h5'); if (h && h.textContent === '도움말·진단') h.textContent = '도움말';
    if (from && !from.querySelector('button')) from.remove();
    new MutationObserver(() => { if (mm.hidden) d.open = false; }).observe(mm, {attributes: true, attributeFilter: ['hidden']});
  };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', run) : setTimeout(run, 0);
}

/* ===== v3.25 A13: 주제 막대는 하위·같은 단계·색·메모 4개 + ⋯ (글자 고치기·서식·일정은 ⋯ 맨 위로) ===== */
{
  const lst = $('nbMoreFly')?.querySelector('.ui2list');
  if (lst) {
    const mv = ['nbText', 'nbStyle', 'nbDate'].map(id => $(id)).filter(Boolean);
    const first = lst.firstElementChild;
    for (const b of mv) lst.insertBefore(b, first);
    if (mv.length && first) { const s = document.createElement('div'); s.className = 'nbSep'; lst.insertBefore(s, first); }
    for (const s of $$(':scope > .vsep', $('nodeBar'))) { const n = s.nextElementSibling, p = s.previousElementSibling; if (!n || !p || n.id === 'nbMore' || n.classList.contains('vsep')) s.hidden = true; }
    const nbm = $('nbMore'); if (nbm) nbm.title = '더 보기 (글자·서식·일정·손글씨·연결·접기·삭제)';
  }
}
