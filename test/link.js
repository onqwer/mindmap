'use strict';
/* [테스트 버전] 다이어리 연동
   1) 주제에 날짜: 선택 막대 [날짜] → 예정(날짜·시간)·마감·완료. 주제 아래에 ▷ 12/8 · ⚑ 12/10 배지
      노드 필드: ds(예정 YYYY-MM-DD) dt(예정 시각 HH:MM) de(마감) dd(완료 true) · lk(불러온 원본 키) lkUrl(원본 링크)
   2) 연결 파일: 동기화할 때 날짜가 있는 주제 목록을 드라이브 앱 폴더 test-link-dates.json 에 씀 → 다이어리가 읽어 달력·로드맵에 표시
   3) 다이어리 일정 불러오기: [⋯] 메뉴 → 다이어리가 써 둔 test-link-events.json(구글캘린더), test-roadmap.json, test-note-*.json(메모 첫 줄)
      에서 기간·종류를 골라 주제로 한 번 복사. 이미 불러온 것은 '이미 있음'
   다이어리 쪽 파일 이름은 테스트 전용(test-) — 실제 다이어리·마인드맵 데이터는 건드리지 않음 */
{
const LINK_DATES = 'test-link-dates.json', LINK_EVENTS = 'test-link-events.json', ROAD = 'test-roadmap.json';
const DOWK = '일월화수목금토';
const pad2 = n => String(n).padStart(2, '0');
const ymdL = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const parseL = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addD = (s, n) => { const d = parseL(s); d.setDate(d.getDate() + n); return ymdL(d); };
const mdL = s => `${+s.slice(5, 7)}/${+s.slice(8, 10)}`;
const mdw = s => `${mdL(s)} (${DOWK[parseL(s).getDay()]})`;
const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);

/* ---------- 화면 꾸밈 ---------- */
document.head.insertAdjacentHTML('beforeend', `<style>
body::after{content:'TEST';position:fixed;right:10px;bottom:10px;z-index:9999;background:#e8590c;color:#fff;font:700 11px/1 system-ui;padding:4px 7px;border-radius:6px;pointer-events:none;opacity:.85}
.node .dbadge{display:flex;gap:4px;justify-content:center;flex-wrap:wrap;margin-top:3px;font-size:11px;font-weight:600;line-height:1.5;pointer-events:none}
.node .dbadge span{background:#efeafd;color:#5b3fc4;border-radius:5px;padding:0 5px;white-space:nowrap}
.node .dbadge span.due{background:#fde8ef;color:#c2255c}
.node.ddone>.tx{text-decoration:line-through;opacity:.6}
.node .dbadge .ok{background:#e6f4ea;color:#2b8a3e}
#dateFly{position:absolute;z-index:12;width:min(94vw,330px);padding:12px;background:#fff;border:1px solid #d9d2f5;border-radius:14px;box-shadow:var(--sh2);display:grid;grid-template-columns:auto 1fr;gap:8px 10px;align-items:center;font-size:14px}
#dateFly h4{grid-column:1/-1;margin:0;font-size:14px;color:#5b3fc4;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#dateFly small{color:#868e96}
#dateFly input[type=date],#dateFly input[type=time]{font:inherit;padding:4px 6px;border:1px solid #ced4da;border-radius:8px;min-width:0}
#dateFly .row{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
#dateFly .btns{grid-column:1/-1;display:flex;gap:6px;justify-content:flex-end;align-items:center}
#dateFly .err{color:#e03131;font-size:13px;margin-right:auto}
#nbDate.on{color:#5b3fc4}
#impDlg{width:min(96vw,620px);max-height:90vh;border:0;border-radius:16px;padding:16px;box-shadow:var(--sh2)}
#impDlg::backdrop{background:#0005}
#impDlg h3{margin:0 0 4px;font-size:17px}
#impDlg .upd{font-size:12.5px;color:#868e96;margin-bottom:12px}#impDlg .upd.warn{color:#e8590c}
#impDlg .grid{display:grid;grid-template-columns:70px 1fr;gap:10px;align-items:start}
#impDlg .lab{font-size:13px;color:#868e96;padding-top:4px}
#impDlg .seg{display:flex;gap:4px;flex-wrap:wrap}#impDlg .seg button{padding:4px 12px;border-radius:8px}#impDlg .seg button.on{background:#efeafd;color:#5b3fc4;border-color:#b9a8f0}
#impDlg .lst{max-height:38vh;overflow:auto;border:1px solid #eee;border-radius:10px}
#impDlg .it{display:flex;align-items:center;gap:8px;padding:6px 8px;border-bottom:1px solid #f1f3f5;font-size:14px}
#impDlg .it .d{min-width:74px;color:#868e96;font-size:12.5px}#impDlg .it .t{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#impDlg .it.dup{opacity:.55}
#impDlg .src{font-size:11px;border-radius:5px;padding:1px 6px;white-space:nowrap}
#impDlg .s-cal{background:#e3f6f4;color:#0c8599}#impDlg .s-road{background:#fff1e6;color:#d9480f}#impDlg .s-memo{background:#ebfbee;color:#2b8a3e}
#impDlg .foot{display:flex;gap:8px;align-items:center;margin-top:14px;border-top:1px solid #eee;padding-top:10px}
#impDlg .err{color:#e03131;font-size:13px;margin-right:auto}
#impDlg .hint{font-size:12px;color:#868e96;margin-top:6px}
</style>`);

/* ---------- 1. 날짜 배지 ---------- */
const hasDate = n => !!(n && (n.ds || n.de));
function badgeHTML(n) {
  const today = ymdL(new Date());
  let h = '';
  if (n.ds) h += `<span>▷ ${mdL(n.ds)}${n.dt ? ' ' + n.dt : ''}</span>`;
  if (n.de) h += `<span class="${!n.dd && n.de <= today ? 'due' : ''}">⚑ ${mdL(n.de)}</span>`;
  if (n.dd) h += '<span class="ok">✓ 완료</span>';
  return h;
}
const _syncEls = syncEls;
syncEls = function () {
  _syncEls();
  for (const [id, el] of els) {
    const n = cur.nodes[id]; if (!n) continue;
    let b = el.querySelector(':scope > .dbadge');
    const h = hasDate(n) ? badgeHTML(n) : '';
    if (!h) { if (b) b.remove(); el.classList.remove('ddone'); continue; }
    if (!b) { b = document.createElement('div'); b.className = 'dbadge'; el.appendChild(b); }
    if (b.innerHTML !== h) b.innerHTML = h;
    el.classList.toggle('ddone', !!n.dd);
  }
};

/* ---------- 1. 날짜 입력 창 ---------- */
const fly = document.createElement('div'); fly.id = 'dateFly'; fly.hidden = true;
$('editor').appendChild(fly);
let flyId = null;
function nodeLabel(n) { return ((n.t || '').split('\n')[0].trim()) || (n.ink ? '손글씨 주제' : '(빈 주제)'); }
function pathOf(m, n) { const out = []; let x = n, g = 0; while (x && g++ < 50) { out.unshift(nodeLabel(x)); x = m.nodes[x.p]; } return out.join(' › '); }
function openDate(id) {
  const n = cur?.nodes[id]; if (!n) return;
  finishEdit(true); flyId = id;
  fly.innerHTML = `<h4>📅 ${esc(pathOf(cur, n))}</h4>
    <small>예정<br>언제 할지</small><div class="row"><input type="date" id="dfS" value="${n.ds || ''}"><input type="time" id="dfT" value="${n.dt || ''}"></div>
    <small>마감<br>언제까지</small><div class="row"><input type="date" id="dfE" value="${n.de || ''}"></div>
    <small>완료</small><label class="row"><input type="checkbox" id="dfD"${n.dd ? ' checked' : ''}> 다 했음</label>
    ${n.lkUrl ? `<small>원본</small><a href="${esc(n.lkUrl)}" target="_blank" rel="noopener">원래 일정 열기 ↗</a>` : ''}
    <div class="btns"><span class="err" id="dfErr"></span><button id="dfClr">날짜 지우기</button><button id="dfOk" class="pri">적용</button></div>`;
  fly.hidden = false;
  const el = els.get(id), r = el.getBoundingClientRect(), W = fly.offsetWidth, H = fly.offsetHeight;
  let x = r.right + 12, y = r.top;
  if (x + W > innerWidth - 8) x = Math.max(8, r.left - W - 12);
  fly.style.left = Math.max(8, Math.min(innerWidth - W - 8, x)) + 'px';
  fly.style.top = Math.max(70, Math.min(innerHeight - H - 8, y)) + 'px';
  const err = t => { $('dfErr').textContent = t; };
  ['dfS', 'dfT', 'dfE'].forEach(i => $(i).addEventListener('input', () => err('')));
  $('dfClr').onclick = () => apply(n, '', '', '', false);
  $('dfOk').onclick = () => {
    const s = $('dfS').value, t = $('dfT').value, e = $('dfE').value, d = $('dfD').checked;
    if (t && !s) return err('시간을 넣으려면 예정 날짜도 고르세요');
    if (s && e && e < s) return err('마감이 예정보다 빠릅니다');
    apply(n, s, t, e, d);
  };
}
function apply(n, s, t, e, d) {
  const same = (n.ds || '') === s && (n.dt || '') === t && (n.de || '') === e && !!n.dd === d;
  closeDate();
  if (same) return;
  mark();
  for (const [k, v] of [['ds', s], ['dt', t], ['de', e]]) { if (v) n[k] = v; else delete n[k]; }
  if (d) n.dd = true; else delete n.dd;
  render(); save();
  toast(s || e ? '날짜를 달았어요 · 동기화되면 다이어리 달력에 표시됩니다' : '날짜를 지웠어요');
}
function closeDate() { flyId = null; fly.hidden = true; }
document.addEventListener('pointerdown', e => { if (flyId && !e.target.closest('#dateFly,#nbDate')) closeDate(); }, true);
fly.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); closeDate(); } else if (e.key === 'Enter') { e.preventDefault(); $('dfOk')?.click(); } e.stopPropagation(); });
window.addEventListener('hashchange', closeDate);
{
  const b = document.createElement('button'); b.id = 'nbDate'; b.textContent = '날짜';
  ($('nbNote') || $('nbConn')).after(b);
  b.onclick = () => { if (!sel || !cur.nodes[sel]) return; flyId === sel ? closeDate() : openDate(sel); };
  const _ub = updateBars;
  updateBars = function () { _ub(); const n = cur?.nodes?.[sel]; b.classList.toggle('on', hasDate(n)); };
}

/* ---------- 2. 연결 파일 쓰기 (동기화 뒤) ---------- */
async function linkItemsAll() {
  const maps = await dbAll(), out = [];
  for (let m of maps) {
    if (cur && cur.id === m.id) m = cur;
    for (const n of Object.values(m.nodes || {})) {
      if (!hasDate(n)) continue;
      if (n.lk) continue;   // 다이어리에서 불러온 주제(캘린더·로드맵·메모)는 이미 다이어리에 있으므로 다시 보내지 않음 (달력에 두 번 보이지 않게)
      out.push({map: m.id, mapName: titleOf(m), node: n.id, path: pathOf(m, n), s: n.ds || null, t: n.dt || null, e: n.de || null, done: !!n.dd});
    }
  }
  return out.sort((a, b) => (a.s || a.e).localeCompare(b.s || b.e));
}
async function findFile(name) {
  const q = new URLSearchParams({spaces: 'appDataFolder', q: `name = '${name}'`, fields: 'files(id,name,appProperties)', pageSize: '10'});
  const r = await gApi(DRIVE + '?' + q);
  return (r.files || []).sort((a, b) => +(b.appProperties?.u || 0) - +(a.appProperties?.u || 0))[0] || null;
}
async function putJson(name, fid, obj, u) {
  const b = 'lk' + Math.random().toString(36).slice(2);
  const meta = fid ? {appProperties: {u: String(u)}} : {name, parents: ['appDataFolder'], appProperties: {u: String(u)}};
  const body = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(obj)}\r\n--${b}--`;
  return (await gApi(fid ? `${UPLOAD}/${fid}?uploadType=multipart&fields=id` : `${UPLOAD}?uploadType=multipart&fields=id`,
    {method: fid ? 'PATCH' : 'POST', headers: {'Content-Type': 'multipart/related; boundary=' + b}, body})).id;
}
let pushing = false;
async function pushLinkDates() {
  if (pushing || !gConnected() || !navigator.onLine || !haveTok()) return;
  pushing = true;
  try {
    const items = await linkItemsAll(), sig = JSON.stringify(items);
    if (sig === ls.get('linkSig') && ls.get('linkFid')) return;
    const u = Date.now(), obj = {v: 1, u, items};
    let fid = ls.get('linkFid') || (await findFile(LINK_DATES))?.id || null;
    try { fid = await putJson(LINK_DATES, fid, obj, u); }
    catch (e) { if (!fid) throw e; fid = await putJson(LINK_DATES, null, obj, u); }   // 지워진 파일이면 새로
    ls.set('linkFid', fid); ls.set('linkSig', sig);
  } finally { pushing = false; }
}
const _syncAll = syncAll;
syncAll = async function () { await _syncAll(); try { await pushLinkDates(); } catch (e) { console.warn('연결 파일 쓰기 실패', e); } };

// 다이어리에서 '마인드맵에서 열기' → ?n=주제ID#m-지도ID : 지도를 연 뒤 그 주제를 골라 보여 줌
const _openMap = openMap;
openMap = function (m) {
  _openMap(m);
  const q = new URLSearchParams(location.search), n = q.get('n');
  if (n && cur?.nodes[n]) { sel = n; render(); ensureVisible(n); history.replaceState(null, '', location.pathname + location.hash); }
};

/* ---------- 3. 다이어리 일정 불러오기 ---------- */
const dlg = document.createElement('dialog'); dlg.id = 'impDlg'; document.body.appendChild(dlg);
const SL = {cal: '캘린더', road: '로드맵', memo: '메모'};
const D = {per: 'w', from: '', to: '', types: {cal: true, road: true, memo: false}, mode: 'date', pick: {}, err: '', data: null, loading: false, loadErr: ''};
function weekOf(off) { const t = new Date(); t.setHours(0, 0, 0, 0); t.setDate(t.getDate() - t.getDay() + off * 7); const a = ymdL(t); return [a, addD(a, 6)]; }
function rangeOf() {
  if (D.per === 'w') return weekOf(0);
  if (D.per === 'n') return weekOf(1);
  if (D.per === 'm') { const t = new Date(); const a = ymdL(new Date(t.getFullYear(), t.getMonth(), 1)), b = ymdL(new Date(t.getFullYear(), t.getMonth() + 1, 0)); return [a, b]; }
  return [D.from, D.to];
}
async function loadSources() {
  D.loading = true; D.loadErr = ''; draw();
  try {
    const q = new URLSearchParams({spaces: 'appDataFolder', q: "name contains 'test-'", fields: 'nextPageToken,files(id,name,appProperties)', pageSize: '1000'});
    let files = [], pt = '';
    do { const r = await gApi(DRIVE + '?' + q + (pt ? '&pageToken=' + pt : '')); files = files.concat(r.files || []); pt = r.nextPageToken || ''; } while (pt);
    const newest = name => files.filter(f => f.name === name).sort((a, b) => +(b.appProperties?.u || 0) - +(a.appProperties?.u || 0))[0];
    const get = async f => { if (!f) return null; const c = await gApi(`${DRIVE}/${f.id}?alt=media`); return typeof c === 'string' ? JSON.parse(c) : c; };
    const ev = await get(newest(LINK_EVENTS)), rd = await get(newest(ROAD));
    const notes = files.map(f => /^test-note-(\d{4}-\d{2}-\d{2})\.json$/.exec(f.name)).filter(Boolean).map((m, i) => ({d: m[1], f: files.find(x => x.name === m[0])}));
    D.data = {ev, road: Array.isArray(rd?.items) ? rd.items : [], notes, memo: {}};
  } catch (e) { D.loadErr = e.code === 'auth' ? '구글 연결이 필요합니다 (오른쪽 위 동기화 단추)' : (e.message || '불러오기 실패'); }
  D.loading = false; draw();
}
const memoWait = new Set();
async function ensureMemos(a, b) {   // 기간 안의 데일리 메모 첫 줄 (필요할 때만 받음)
  const want = D.data.notes.filter(x => x.d >= a && x.d <= b && !(x.d in D.data.memo) && !memoWait.has(x.d)).slice(0, 40);
  if (!want.length) return;
  want.forEach(x => memoWait.add(x.d));
  await Promise.all(want.map(async x => {
    try { const c = await gApi(`${DRIVE}/${x.f.id}?alt=media`), j = typeof c === 'string' ? JSON.parse(c) : c; D.data.memo[x.d] = String(j.t || '').split('\n')[0].trim(); }
    catch { D.data.memo[x.d] = ''; }
    memoWait.delete(x.d);
  }));
  if (dlg.open) draw();
}
function cands() {
  const [a, b] = rangeOf(); if (!isDate(a) || !isDate(b) || b < a || !D.data) return [];
  const out = [];
  if (D.types.cal) for (const e of D.data.ev?.events || []) if (isDate(e.s) && e.s >= a && e.s <= b) out.push({k: 'cal:' + e.id + ':' + e.s, src: 'cal', t: e.t, s: e.s, tm: e.tm || '', e: e.e || '', link: e.link || ''});
  if (D.types.road) for (const r of D.data.road) if (isDate(r.start) && isDate(r.end) && r.start <= b && r.end >= a) out.push({k: 'road:' + r.id, src: 'road', t: r.title || '(제목 없음)', s: r.start, tm: '', e: r.end, link: ''});
  if (D.types.memo) { ensureMemos(a, b); for (const [d, t] of Object.entries(D.data.memo)) if (t && d >= a && d <= b) out.push({k: 'memo:' + d, src: 'memo', t, s: d, tm: '', e: '', link: ''}); }
  return out.sort((x, y) => x.s.localeCompare(y.s) || x.tm.localeCompare(y.tm));
}
const already = k => Object.values(cur?.nodes || {}).some(n => n.lk === k);
const isOn = x => x.k in D.pick ? D.pick[x.k] : !already(x.k);
function draw() {
  const [a, b] = rangeOf(), bad = D.per === 'c' && (!isDate(a) || !isDate(b) || b < a);
  const L = bad ? [] : cands(), n = L.filter(isOn).length;
  const evU = D.data?.ev?.u, stale = evU && Date.now() - evU > 24 * 3600e3;
  const target = cur?.nodes[sel] ? nodeLabel(cur.nodes[sel]) : nodeLabel(cur.nodes[cur.root]);
  dlg.innerHTML = `<h3>다이어리 일정 불러오기</h3>
  <div class="upd${stale || (D.data && !evU) ? ' warn' : ''}">${D.loading ? '다이어리 자료를 받는 중…' : D.loadErr ? '⚠ ' + esc(D.loadErr)
    : !D.data ? '' : evU ? `캘린더 일정은 다이어리에서 마지막 갱신: ${fmtDate(evU)}${stale ? ' · 다이어리 테스트 앱을 한 번 열면 최신이 됩니다' : ''}` : '⚠ 다이어리 테스트 앱이 아직 캘린더 일정을 써 두지 않았습니다 (다이어리 테스트에서 구글 연결 후 열기)'}</div>
  <div class="grid">
   <span class="lab">기간</span><div><div class="seg">${[['w', '이번 주'], ['n', '다음 주'], ['m', '이번 달'], ['c', '직접']].map(([k, l]) => `<button data-per="${k}" class="${D.per === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    ${D.per === 'c' ? `<div style="display:flex;gap:6px;align-items:center;margin-top:6px"><input type="date" id="ipA" value="${D.from}"> ~ <input type="date" id="ipB" value="${D.to}"></div>` : `<div class="hint">${mdw(a)} ~ ${mdw(b)}</div>`}
    ${bad ? '<div class="err" style="margin-top:4px">기간을 골라 주세요 (끝 날짜가 시작보다 빠르면 안 됩니다)</div>' : ''}</div>
   <span class="lab">종류</span><div style="display:flex;gap:14px;flex-wrap:wrap">${['cal', 'road', 'memo'].map(k => `<label style="display:flex;gap:5px;align-items:center"><input type="checkbox" data-type="${k}"${D.types[k] ? ' checked' : ''}><span class="src s-${k}">${SL[k]}</span></label>`).join('')}</div>
   <span class="lab">미리보기</span><div class="lst">${L.length ? L.map(x => { const d = already(x.k); return `<label class="it${d && !isOn(x) ? ' dup' : ''}"><input type="checkbox" data-pick="${esc(x.k)}"${isOn(x) ? ' checked' : ''}><span class="d">${x.src === 'road' ? mdL(x.s) + '~' + mdL(x.e) : mdw(x.s)}</span><span class="t">${esc(x.t)}${x.tm ? ` <small style="color:#868e96">${x.tm}</small>` : ''}</span>${d ? '<small style="color:#868e96">이미 있음</small>' : ''}<span class="src s-${x.src}">${SL[x.src]}</span></label>`; }).join('')
      : `<div class="hint" style="padding:10px">${D.loading ? '받는 중…' : bad ? '기간을 고쳐 주세요' : '이 기간에 불러올 항목이 없습니다'}</div>`}</div>
   <span class="lab">놓을 곳</span><div style="display:flex;flex-direction:column;gap:4px">
    <label style="display:flex;gap:6px;align-items:center"><input type="radio" name="ipMode" value="date"${D.mode === 'date' ? ' checked' : ''}>날짜별 가지로 <small style="color:#868e96">(중심 주제 아래 "12/8 (화)" 가지)</small></label>
    <label style="display:flex;gap:6px;align-items:center"><input type="radio" name="ipMode" value="sel"${D.mode === 'sel' ? ' checked' : ''}>선택한 주제 아래로 <b style="color:#5b3fc4">${esc(target)}</b></label></div>
  </div>
  <div class="foot"><span class="err" id="ipErr">${esc(D.err)}</span><button id="ipX">취소</button><button id="ipGo" class="pri">${n}개 불러오기</button></div>
  <div class="hint">한 번 복사입니다. 불러온 뒤 주제를 고쳐도 다이어리·캘린더는 그대로입니다.</div>`;
  $('ipX').onclick = () => dlg.close();
  if (D.per === 'c') { $('ipA').onchange = e => { D.from = e.target.value; D.pick = {}; D.err = ''; draw(); }; $('ipB').onchange = e => { D.to = e.target.value; D.pick = {}; D.err = ''; draw(); }; }
  $('ipGo').onclick = () => {
    if (D.loading) return;
    if (bad) { D.err = '기간을 먼저 고쳐 주세요'; $('ipErr').textContent = D.err; return; }
    const go = L.filter(isOn).filter(x => !already(x.k));
    if (!go.length) { D.err = '불러올 항목을 하나 이상 고르세요'; $('ipErr').textContent = D.err; return; }
    doImport(go);
  };
}
dlg.addEventListener('click', e => {
  const p = e.target.closest('[data-per]'); if (p) { D.per = p.dataset.per; if (D.per === 'c' && !D.from) [D.from, D.to] = weekOf(0); D.pick = {}; D.err = ''; draw(); }
});
dlg.addEventListener('change', e => {
  const ty = e.target.closest('[data-type]'); if (ty) { D.types[ty.dataset.type] = ty.checked; D.err = ''; draw(); return; }
  const pk = e.target.closest('[data-pick]'); if (pk) { D.pick[pk.dataset.pick] = pk.checked; D.err = ''; draw(); return; }
  if (e.target.name === 'ipMode') { D.mode = e.target.value; draw(); }
});
dlg.addEventListener('keydown', e => e.stopPropagation());
function doImport(list) {
  finishEdit(true); mark();
  const keepAuto = cur.auto, base = D.mode === 'sel' && cur.nodes[sel] ? sel : cur.root;
  let last = null;
  for (const x of list) {
    let parent = base;
    if (D.mode === 'date') {
      const label = x.src === 'road' ? '기간 일정' : mdw(x.s);
      let g = Object.values(cur.nodes).find(n => n.p === cur.root && (n.t || '') === label);
      if (!g) { const gid = addNode(cur.root, nextOrder(cur.root)); g = cur.nodes[gid]; g.t = label; }
      parent = g.id;
    }
    const id = addNode(parent, nextOrder(parent)), n = cur.nodes[id];
    n.t = x.t; n.lk = x.k; if (x.link) n.lkUrl = x.link;
    if (x.src === 'road') { n.ds = x.s; n.de = x.e; }
    else { n.ds = x.s; if (x.tm) n.dt = x.tm; if (x.e && x.e !== x.s) n.de = x.e; }
    last = id;
  }
  cur.auto = keepAuto; sel = last; render(); save(); dlg.close();
  toast(`${list.length}개 주제를 불러왔어요 · 날짜가 붙어 다이어리 달력에도 표시됩니다`);
}
function openImport() {
  if (!cur) return;
  D.pick = {}; D.err = ''; dlg.showModal(); draw();
  if (!gConnected() || !haveTok()) { D.loadErr = '구글 동기화를 켜야 다이어리 자료를 받을 수 있습니다'; D.data = null; draw(); return; }
  loadSources();
}
document.addEventListener('DOMContentLoaded', () => {   // [⋯] 메뉴는 power.js가 DOMContentLoaded 때 묶음으로 다시 짬 → 그 뒤에 넣음
  const M = $('moreMenu'), sec = [...M.querySelectorAll('.msec')].find(s => s.querySelector('h5')?.textContent === '지도') || M.querySelector('.msec');
  const b = document.createElement('button'); b.id = 'mDiaryImp'; b.textContent = '다이어리 일정 불러오기 (테스트)';
  const ic = $('mJson'); if (ic) { b.dataset.ic = 'json'; b.style.setProperty('--ic', ic.style.getPropertyValue('--ic')); }
  sec.appendChild(b);
  b.onclick = () => { M.hidden = true; openImport(); };
});
}
