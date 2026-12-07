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
#dateFly .fmode{grid-column:1/-1;display:flex;gap:2px;background:#f1f3f5;border-radius:9px;padding:2px}
#dateFly .fmode button{flex:1;border:0;background:none;padding:5px 8px;border-radius:7px;font-size:13px;min-height:0}
#dateFly .fmode button.on{background:#fff;color:#5b3fc4;box-shadow:0 1px 2px #0002}
#dateFly .pick{grid-column:1/-1;display:flex;flex-direction:column;gap:8px}
#dateFly .plist{display:flex;flex-direction:column;gap:4px;max-height:220px;overflow:auto}
#dateFly .pit{display:flex;align-items:center;gap:6px;text-align:left;border:1px solid #e9ecef;border-radius:9px;padding:6px 8px;background:#fff;min-height:0}
#dateFly .pit:hover{border-color:#b9a8f0;background:#f8f6ff}
#dateFly .pit .pt{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#dateFly .pmsg{color:#868e96;font-size:13px;padding:8px 2px}
#dateFly .src{font-size:11px;border-radius:5px;padding:1px 6px;white-space:nowrap}#dateFly .s-cal{background:#e3f6f4;color:#0c8599}#dateFly .s-road{background:#fff1e6;color:#d9480f}#dateFly .s-memo{background:#ebfbee;color:#2b8a3e}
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
/* 일정 창: [직접 입력] 예정·마감·완료를 넣음 / [다이어리에서 고르기] 고른 날의 다이어리 일정(캘린더·로드맵·메모) 하나를 이 주제의 일정으로 */
let flyMode = 'manual', flyRect = null, pickDay = '';
function openDate(id, rect) {
  const n = cur?.nodes[id]; if (!n) return;
  finishEdit(true); flyId = id; flyRect = rect || els.get(id).getBoundingClientRect();
  pickDay = n.ds || n.de || ymdL(new Date());
  drawFly(n);
}
function placeFly() {
  const r = flyRect, W = fly.offsetWidth, H = fly.offsetHeight;
  let x = r.right + 12, y = r.top;
  if (x + W > innerWidth - 8) x = Math.max(8, r.left - W - 12);
  fly.style.left = Math.max(8, Math.min(innerWidth - W - 8, x)) + 'px';
  fly.style.top = Math.max(70, Math.min(innerHeight - H - 8, y)) + 'px';
}
function pickItems(day) {   // 그날 걸친 다이어리 일정
  if (!D.data) return [];
  const out = [];
  for (const e of D.data.ev?.events || []) if (isDate(e.s) && e.s <= day && (e.e || e.s) >= day) out.push({k: 'cal:' + e.id + ':' + e.s, src: 'cal', t: e.t, s: e.s, tm: e.tm || '', e: e.e || '', link: e.link || ''});
  for (const r of D.data.road) if (isDate(r.start) && isDate(r.end) && r.start <= day && r.end >= day) out.push({k: 'road:' + r.id, src: 'road', t: r.title || '(제목 없음)', s: r.start, tm: '', e: r.end, link: ''});
  if (D.data.memo[day]) out.push({k: 'memo:' + day, src: 'memo', t: D.data.memo[day], s: day, tm: '', e: '', link: ''});
  return out;
}
function drawFly(n) {
  const head = `<h4>📅 ${esc(pathOf(cur, n))}</h4><div class="fmode"><button data-fm="manual" class="${flyMode === 'manual' ? 'on' : ''}">직접 입력</button><button data-fm="pick" class="${flyMode === 'pick' ? 'on' : ''}">다이어리에서 고르기</button></div>`;
  if (flyMode === 'pick') {
    let list;
    if (!gConnected() || !haveTok()) list = '<div class="pmsg">구글 동기화를 켜야 다이어리 일정을 고를 수 있습니다 (오른쪽 위 동기화 단추)</div>';
    else if (!D.data) { list = `<div class="pmsg">${D.loadErr ? esc(D.loadErr) : '다이어리 일정을 받는 중…'}</div>`; if (!D.loading && !D.loadErr) loadSources().then(() => { if (flyId === n.id && flyMode === 'pick') drawFly(n); }); }
    else {
      if (D.data.notes.some(x => x.d === pickDay) && !(pickDay in D.data.memo)) ensureMemos(pickDay, pickDay).then(() => { if (flyId === n.id && flyMode === 'pick') drawFly(n); });
      const its = pickItems(pickDay);
      list = its.length ? its.map(x => `<button class="pit" data-pk="${esc(x.k)}"><span class="src s-${x.src}">${SL[x.src]}</span><span class="pt">${esc(x.t)}</span><small>${x.src === 'road' ? mdL(x.s) + '~' + mdL(x.e) : x.tm || (x.e ? '~' + mdL(x.e) : '종일')}</small>${already(x.k) ? '<small>이미 있음</small>' : ''}</button>`).join('')
        : '<div class="pmsg">이 날에는 다이어리 일정이 없습니다</div>';
    }
    fly.innerHTML = head + `<div class="pick"><div class="row"><button id="pkPrev" aria-label="전날">‹</button><input type="date" id="pkDay" value="${pickDay}"><button id="pkNext" aria-label="다음 날">›</button><small>${isDate(pickDay) ? DOWK[parseL(pickDay).getDay()] + '요일' : ''}</small></div>
      <div class="plist">${list}</div>
      <div class="pmsg" style="padding:2px">고르면 <b>${esc(nodeLabel(n))}</b> 아래에 새 하위 주제로 추가됩니다. 이 주제는 바뀌지 않습니다.</div></div>
      <div class="btns"><span class="err" id="dfErr"></span><button id="dfX">닫기</button></div>`;
    fly.hidden = false; placeFly();
    const go = d => { pickDay = d; drawFly(n); };
    $('pkPrev').onclick = () => go(addD(pickDay, -1)); $('pkNext').onclick = () => go(addD(pickDay, 1));
    $('pkDay').onchange = e => { if (isDate(e.target.value)) go(e.target.value); };
    $('dfX').onclick = closeDate;
    fly.querySelectorAll('[data-pk]').forEach(b => b.onclick = () => { const x = pickItems(pickDay).find(i => i.k === b.dataset.pk); if (x) applyPick(n, x); });
    fly.querySelectorAll('[data-fm]').forEach(b => b.onclick = () => { flyMode = b.dataset.fm; drawFly(n); });
    return;
  }
  fly.innerHTML = head + `
    <small>예정<br>언제 할지</small><div class="row"><input type="date" id="dfS" value="${n.ds || ''}"><input type="time" id="dfT" value="${n.dt || ''}"></div>
    <small>마감<br>언제까지</small><div class="row"><input type="date" id="dfE" value="${n.de || ''}"></div>
    <small>완료</small><label class="row"><input type="checkbox" id="dfD"${n.dd ? ' checked' : ''}> 다 했음</label>
    ${n.lkUrl ? `<small>원본</small><a href="${esc(n.lkUrl)}" target="_blank" rel="noopener">원래 일정 열기 ↗</a>` : ''}
    <div class="btns"><span class="err" id="dfErr"></span><button id="dfClr">일정 지우기</button><button id="dfOk" class="pri">적용</button></div>`;
  fly.hidden = false; placeFly();
  fly.querySelectorAll('[data-fm]').forEach(b => b.onclick = () => { flyMode = b.dataset.fm; drawFly(n); });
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
  const moved = (n.ds || '') !== s || (n.dt || '') !== t || (n.de || '') !== e;
  for (const [k, v] of [['ds', s], ['dt', t], ['de', e]]) { if (v) n[k] = v; else delete n[k]; }
  if (d) n.dd = true; else delete n.dd;
  if (moved && n.lk) delete n.lk;   // 불러온 일정을 직접 고치면 이제 이 주제의 일정 → 다이어리에 보냄 (원본 링크는 남김)
  render(); save();
  toast(s || e ? '일정을 달았어요 · 동기화되면 다이어리 달력에 표시됩니다' : '일정을 지웠어요');
}
function applyPick(n, x) {   // 다이어리 일정 하나를 n 아래 새 하위 주제로 (기존 주제는 그대로)
  closeDate(); finishEdit(true); mark();
  if (n.f) n.f = false;   // 접혀 있으면 펴서 새 주제가 보이게
  const id = addNode(n.id, nextOrder(n.id)), k = cur.nodes[id];
  k.t = x.t; k.lk = x.k; if (x.link) k.lkUrl = x.link;
  k.ds = x.s; if (x.tm) k.dt = x.tm; if (x.e && x.e !== x.s) k.de = x.e;
  sel = id; render(); save();
  toast(`'${x.t}'을(를) '${nodeLabel(n)}' 아래 새 주제로 추가했어요`);
}
function closeDate() { flyId = null; fly.hidden = true; }
document.addEventListener('pointerdown', e => { if (flyId && !e.target.closest('#dateFly,#nbDate')) closeDate(); }, true);
fly.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); closeDate(); } else if (e.key === 'Enter') { e.preventDefault(); $('dfOk')?.click(); } e.stopPropagation(); });
window.addEventListener('hashchange', closeDate);
{
  const b = document.createElement('button'); b.id = 'nbDate'; b.textContent = '일정';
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
  D.loading = true; D.loadErr = ''; if (dlg.open) draw();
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
  D.loading = false; if (dlg.open) draw();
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
    <div style="font-size:13px"><b style="color:#5b3fc4">${esc(target)}</b> 아래에 새 묶음 주제 <b>"다이어리 일정 ${isDate(a) ? mdL(a) : ''}~${isDate(b) ? mdL(b) : ''}"</b>를 만들어 넣습니다 <small style="color:#868e96">(기존 주제는 바뀌거나 합쳐지지 않음)</small></div>
    <label style="display:flex;gap:6px;align-items:center"><input type="radio" name="ipMode" value="date"${D.mode === 'date' ? ' checked' : ''}>날짜별 가지로 나눠서 <small style="color:#868e96">(묶음 안에 "12/8 (화)" 가지)</small></label>
    <label style="display:flex;gap:6px;align-items:center"><input type="radio" name="ipMode" value="sel"${D.mode === 'sel' ? ' checked' : ''}>나누지 않고 한 묶음으로 <small style="color:#868e96">(날짜 가지 없이)</small></label></div>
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
function doImport(list) {   // 늘 새 주제만 추가: 기존 주제·가지는 찾거나 합치거나 지우지 않음
  finishEdit(true); mark();
  const keepAuto = cur.auto, base = cur.nodes[sel] ? sel : cur.root;   // 선택한 주제(없으면 중심 주제) 아래
  if (cur.nodes[base].f) cur.nodes[base].f = false;
  const [a, b] = rangeOf();
  // 이번에 불러온 것을 묶는 새 주제 하나 (예: 다이어리 일정 12/6~12/12)
  const gid = addNode(base, nextOrder(base)), grp = cur.nodes[gid];
  grp.t = `다이어리 일정 ${mdL(a)}~${mdL(b)}`;
  const sub = new Map();   // 이번 묶음 안에서만 쓰는 날짜 가지
  let last = gid;
  for (const x of list) {
    let parent = gid;
    if (D.mode === 'date') {
      const label = x.src === 'road' ? '기간 일정' : mdw(x.s);
      if (!sub.has(label)) { const sid = addNode(gid, nextOrder(gid)); cur.nodes[sid].t = label; sub.set(label, sid); }
      parent = sub.get(label);
    }
    const id = addNode(parent, nextOrder(parent)), n = cur.nodes[id];
    n.t = x.t; n.lk = x.k; if (x.link) n.lkUrl = x.link;
    if (x.src === 'road') { n.ds = x.s; n.de = x.e; }
    else { n.ds = x.s; if (x.tm) n.dt = x.tm; if (x.e && x.e !== x.s) n.de = x.e; }
    last = id;
  }
  cur.auto = keepAuto; sel = gid; render(); save(); dlg.close();
  toast(`'${grp.t}' 새 주제 아래에 ${list.length}개를 추가했어요 · 기존 주제는 그대로입니다`);
}
function openImport() {
  if (!cur) return;
  D.pick = {}; D.err = ''; dlg.showModal(); draw();
  if (!gConnected() || !haveTok()) { D.loadErr = '구글 동기화를 켜야 다이어리 자료를 받을 수 있습니다'; D.data = null; draw(); return; }
  loadSources();
}
/* ---------- 4. 시간 배치 (가로축 = 날짜, 가지 연결은 그대로) ----------
   상단 [시간 배치] → 지도 위에 덮는 보기 전용 화면. 주제 위치는 날짜로 계산하고 지도에 저장된 위치는 건드리지 않음.
   첫 단계 가지마다 가로 레인 하나, 하위 주제는 예정일(없으면 마감, 둘 다 없으면 하위 주제들의 가장 이른 날짜) 자리에 놓고
   글자가 겹치면 아래 줄로 비킴. 주제를 누르면 날짜 창. 옵션은 위쪽 막대에서 고르고 이 기기에 기억 */
const TOPT = Object.assign({layout: 'map', scale: 'month', fill: true, today: true, span: true, week: false, bars: true, und: true, wkend: true}, ls.get('timeOpts') || {});
let timeOn = false;
const gFold = new Set();   // 간트에서 접은 가지
document.head.insertAdjacentHTML('beforeend', `<style>
#timeView{position:absolute;left:0;right:0;bottom:0;top:calc(env(safe-area-inset-top) + 58px);z-index:7;background:#fbfaf7;display:flex;flex-direction:column}
#timeView .tvbar{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;padding:8px 12px;border-bottom:1px solid #e9e6de;background:#fff;font-size:13px;color:#495057}
#timeView .tvbar label{display:flex;gap:5px;align-items:center;white-space:nowrap;cursor:pointer}
#timeView .tvseg{display:flex;gap:2px;background:#f1f3f5;border-radius:9px;padding:2px}
#timeView .tvseg button{border:0;background:none;padding:4px 10px;border-radius:7px;font-size:13px;min-height:0}
#timeView .tvseg button.on{background:#fff;color:#5b3fc4;box-shadow:0 1px 2px #0002}
#timeView .tvscroll{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;touch-action:pan-x pan-y;position:relative}
#timeView .tvhead{position:sticky;top:0;z-index:2;display:block}
#timeView svg text{font-family:inherit}
#timeView .tn{cursor:pointer}
#timeView .tn:hover text{text-decoration:underline}
#timeView .empty{padding:30px;color:#868e96;font-size:14px}
</style>`);
const tv = document.createElement('div'); tv.id = 'timeView'; tv.hidden = true;
tv.innerHTML = '<div class="tvbar" id="tvBar"></div><div class="tvscroll" id="tvScroll"></div>';
$('editor').appendChild(tv);
const tvBtn = document.createElement('button');
tvBtn.id = 'timeBtn'; tvBtn.className = 'tx-btn'; tvBtn.title = '시간 배치 — 일정을 가로축 날짜에 맞춰 놓기';
tvBtn.innerHTML = '<svg class="i" viewBox="0 0 24 24"><path d="M3 18h18M6 18v-3M12 18v-3M18 18v-3"/><circle cx="6" cy="8" r="2"/><path d="M8 8h3l3 3h4"/></svg><span>시간 배치</span>';
$('autoBtn').after(tvBtn);
tvBtn.onclick = () => setTime(!timeOn);
function setTime(on) {
  timeOn = on && !!cur; tv.hidden = !timeOn; tvBtn.classList.toggle('on', timeOn);
  if (timeOn) { finishEdit(true); drawTime(true); }
}
window.addEventListener('hashchange', () => setTime(false));
const OPTS = [['fill', '진행률 채우기'], ['today', '오늘 선'], ['span', '가지 기간'], ['week', '이번 주만 강조'], ['bars', '기간 막대'], ['und', '일정 없는 주제'], ['wkend', '주말 음영']];
function drawBar() {
  $('tvBar').innerHTML = `<span class="tvseg">${[['map', '가지 연결'], ['gantt', '간트']].map(([k, l]) => `<button data-ly="${k}" class="${TOPT.layout === k ? 'on' : ''}">${l}</button>`).join('')}</span><span class="tvseg">${[['2w', '2주'], ['month', '한 달'], ['q', '석 달']].map(([k, l]) => `<button data-sc="${k}" class="${TOPT.scale === k ? 'on' : ''}">${l}</button>`).join('')}</span>`
    + OPTS.map(([k, l]) => `<label><input type="checkbox" data-op="${k}"${TOPT[k] ? ' checked' : ''}>${l}</label>`).join('')
    + '<button id="tvToday" style="margin-left:auto">오늘로</button>';
}
tv.addEventListener('click', e => {
  const ly = e.target.closest('[data-ly]'); if (ly) { TOPT.layout = ly.dataset.ly; ls.set('timeOpts', TOPT); drawTime(); return; }
  const gf = e.target.closest('[data-gf]'); if (gf) { gFold.has(gf.dataset.gf) ? gFold.delete(gf.dataset.gf) : gFold.add(gf.dataset.gf); drawTime(); return; }
  const sc = e.target.closest('[data-sc]'); if (sc) { TOPT.scale = sc.dataset.sc; ls.set('timeOpts', TOPT); drawTime(true); return; }
  if (e.target.closest('#tvToday')) { scrollToday(); return; }
  const g = e.target.closest('[data-tid]');
  if (g && cur?.nodes[g.dataset.tid]) { sel = g.dataset.tid; updateBars(); openDate(sel, g.getBoundingClientRect()); }
});
tv.addEventListener('change', e => { const o = e.target.closest('[data-op]'); if (o) { TOPT[o.dataset.op] = o.checked; ls.set('timeOpts', TOPT); drawTime(); } });
let tvX = null, tvT = 0;
function scrollToday() { const s = $('tvScroll'); if (tvX) s.scrollTo({left: Math.max(0, tvX(ymdL(new Date())) - 260), behavior: 'smooth'}); }
const _render = render;
render = function () { _render(); if (timeOn) { cancelAnimationFrame(tvT); tvT = requestAnimationFrame(() => drawTime()); } };
window.addEventListener('resize', () => { if (timeOn) drawTime(); });
let measCtx;
const textW = (s, px) => { measCtx ||= document.createElement('canvas').getContext('2d'); measCtx.font = `${px}px ${getComputedStyle(document.body).fontFamily}`; return measCtx.measureText(s).width; };
function drawTime(jump) {
  if (!timeOn || !cur) return;
  drawBar();
  const box = $('tvScroll'), keepL = box.scrollLeft, keepT = box.scrollTop;
  const nodes = cur.nodes, kidsOf = id => Object.values(nodes).filter(n => n.p === id).sort((a, b) => (a.o || 0) - (b.o || 0));
  const today = ymdL(new Date());
  const memo = new Map();
  const spanOf = n => {   // [시작, 끝, 직접 단 날짜인지]
    if (memo.has(n.id)) return memo.get(n.id);
    let r = null;
    if (n.ds || n.de) r = [n.ds || n.de, n.de || n.ds, true];
    else { const ks = kidsOf(n.id).map(spanOf).filter(Boolean); if (ks.length) r = [ks.map(k => k[0]).sort()[0], ks.map(k => k[1]).sort().pop(), false]; }
    memo.set(n.id, r); return r;
  };
  const branches = kidsOf(cur.root);
  const all = Object.values(nodes).filter(n => n.id !== cur.root).map(spanOf).filter(Boolean);
  const PX = {'2w': 56, month: 26, q: 10}[TOPT.scale];
  const L = 200, vw = box.clientWidth || 800;
  let from = addD([today, ...all.map(a => a[0])].sort()[0], -3), to = addD([today, ...all.map(a => a[1])].sort().pop(), 5);
  let days = Math.round((parseL(to) - parseL(from)) / 864e5) + 1;
  const need = Math.ceil((vw - L - (TOPT.und ? 170 : 20)) / PX); if (days < need) { to = addD(from, need - 1); days = need; }
  const di = s => Math.round((parseL(s) - parseL(from)) / 864e5);
  const X = s => L + di(s) * PX + PX / 2; tvX = X;
  const G = TOPT.layout === 'gantt';   // 간트: 가지마다 묶음 막대 + 하위 주제 한 줄씩
  const UX = L + days * PX + 30, W = L + days * PX + (TOPT.und && !G ? 190 : 24);
  const ws = addD(today, -parseL(today).getDay()), we = addD(ws, 6);
  const col = id => INF.get(id)?.col || '#868e96';
  const font = 13, ROW = 30;
  // 레인 배치
  const pos = new Map(); let y = 18; const lanes = [], grows = [];
  if (G) {
    for (const b of branches) {
      const top = y; grows.push({n: b, d: 0, y: y + 14, sp: spanOf(b)}); y += 30;
      if (!gFold.has(b.id)) { const walk = (n, d) => { for (const k of kidsOf(n.id)) { const sp = spanOf(k); if (sp || TOPT.und) { grows.push({n: k, d, y: y + 12, sp}); y += 24; } walk(k, d + 1); } }; walk(b, 1); }
      lanes.push({b, top, h: y - top + 4}); y += 12;
    }
  } else
  for (const b of branches) {
    const top = y, rowsEnd = [], list = [];
    const walk = (n, d) => { for (const k of kidsOf(n.id)) { const sp = spanOf(k); if (sp || TOPT.und) list.push({n: k, d, sp}); walk(k, d + 1); } };
    walk(b, 1);
    list.sort((a, c) => (a.sp ? X(a.sp[0]) : UX) - (c.sp ? X(c.sp[0]) : UX));
    for (const it of list) {
      const x = it.sp ? X(it.sp[0]) : UX, w = textW(nodeLabel(it.n), it.d > 1 ? 12 : font) + 26;
      let r = 0; while (rowsEnd[r] !== undefined && rowsEnd[r] > x - 4) r++;
      rowsEnd[r] = x + w; pos.set(it.n.id, {x, y: top + 16 + r * ROW, ...it});
    }
    const rows = Math.max(1, rowsEnd.length), h = rows * ROW + 16;
    lanes.push({b, top, h}); pos.set(b.id, {x: 70, y: top + h / 2, n: b, d: 0, sp: spanOf(b)});
    y += h + 12;
  }
  const H = Math.max(y + 10, box.clientHeight - 40);
  // 머리 (날짜 눈금)
  let head = `<rect width="${W}" height="30" fill="#fff"/><line x1="0" y1="29.5" x2="${W}" y2="29.5" stroke="#e9e6de"/>`;
  let body = '';
  for (let i = 0; i < days; i++) {
    const s = addD(from, i), d = parseL(s), dw = d.getDay(), x0 = L + i * PX;
    if (TOPT.wkend && (dw === 0 || dw === 6) && PX >= 10) body += `<rect x="${x0}" y="0" width="${PX}" height="${H}" fill="#f1efe8" opacity=".7"/>`;
    const nearM = d.getDate() !== 1 && (d.getDate() <= 3 || new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() - d.getDate() < 3);   // 1일 글씨와 겹치지 않게
    const lab = TOPT.scale === '2w' ? `${d.getDate()} ${DOWK[dw]}` : TOPT.scale === 'month' ? (d.getDate() === 1 || (dw === 1 && !nearM) ? mdL(s) : '') : (d.getDate() === 1 ? `${d.getMonth() + 1}월` : dw === 1 ? String(d.getDate()) : '');
    if (lab) head += `<text x="${x0 + (TOPT.scale === '2w' ? PX / 2 : 2)}" y="19" font-size="11.5" text-anchor="${TOPT.scale === '2w' ? 'middle' : 'start'}" fill="${s === today ? '#e03131' : d.getDate() === 1 ? '#343a40' : '#868e96'}" font-weight="${d.getDate() === 1 ? 600 : 400}">${lab}</text>`;
    if (dw === 1 || d.getDate() === 1) body += `<line x1="${x0}" y1="0" x2="${x0}" y2="${H}" stroke="#e9e6de" stroke-width="${d.getDate() === 1 ? 1.2 : .6}"/>`;
  }
  if (TOPT.und && !G) { head += `<text x="${UX - 6}" y="19" font-size="11.5" fill="#868e96">일정 없음</text>`; body += `<line x1="${UX - 14}" y1="0" x2="${UX - 14}" y2="${H}" stroke="#ced4da" stroke-dasharray="3 3"/>`; }
  head += `<rect x="0" y="0" width="${L - 6}" height="30" fill="#fff"/><text x="14" y="19" font-size="11.5" fill="#868e96">${esc(titleOf(cur))}</text>`;
  for (const ln of lanes) body += `<rect x="${L}" y="${ln.top}" width="${W - L}" height="${ln.h}" fill="${col(ln.b.id)}" opacity=".05"/>`;
  // 가지 기간 묶음
  if (TOPT.span && !G) for (const ln of lanes) { const sp = spanOf(ln.b); if (sp) body += `<path d="M${X(sp[0]) - PX / 2} ${ln.top + 6}v-3h${X(sp[1]) - X(sp[0]) + PX}v3" fill="none" stroke="${col(ln.b.id)}" stroke-width="1.5" opacity=".6"/>`; }
  if (TOPT.today) { const tx = X(today); body += `<line x1="${tx}" y1="0" x2="${tx}" y2="${H}" stroke="#e03131" stroke-width="1.2" stroke-dasharray="4 3"/>`; head += `<text x="${tx + 3}" y="28" font-size="10" fill="#e03131">오늘</text>`; }
  if (G) {
    for (const r of grows) {
      const n = r.n, c = col(n.id), label = nodeLabel(n), y0 = r.y;
      if (r.d === 0) {
        const sub = []; const w = k => kidsOf(k.id).forEach(x => { if (x.ds || x.de) sub.push(x); w(x); }); w(n);
        const prog = sub.length ? sub.filter(x => x.dd).length / sub.length : (n.dd ? 1 : 0);
        body += `<g class="tn" data-gf="${n.id}"><title>누르면 접기·펴기</title><rect x="4" y="${y0 - 12}" width="${L - 12}" height="24" fill="transparent"/><text x="10" y="${y0 + 5}" font-size="13.5" font-weight="700" fill="#212529">${gFold.has(n.id) ? '▸' : '▾'} ${esc(label.length > 12 ? label.slice(0, 12) + '…' : label)}</text></g>`;
        if (r.sp) {
          const x0 = X(r.sp[0]) - PX / 2, w0 = X(r.sp[1]) - X(r.sp[0]) + PX;
          body += `<g class="tn" data-tid="${n.id}"><rect x="${x0}" y="${y0 - 9}" width="${w0}" height="18" rx="4" fill="${c}" opacity=".22"/>`
            + (TOPT.fill ? `<rect x="${x0}" y="${y0 - 9}" width="${w0 * prog}" height="18" rx="4" fill="${c}" opacity=".85"/>` : '')
            + `<text x="${x0 + w0 + 6}" y="${y0 + 4}" font-size="11" fill="#868e96">${Math.round(prog * 100)}%${TOPT.span ? ` · ${mdL(r.sp[0])}–${mdL(r.sp[1])}` : ''}</text></g>`;
        }
        continue;
      }
      const late = !n.dd && n.de && n.de < today, own = r.sp && r.sp[2], dim = TOPT.week && !(r.sp && r.sp[0] <= we && r.sp[1] >= ws);
      let g = `<g class="tn" data-tid="${n.id}" opacity="${dim ? .25 : 1}"><title>${esc(pathOf(cur, n))}${r.sp ? ` · ${mdL(r.sp[0])}${r.sp[1] !== r.sp[0] ? '–' + mdL(r.sp[1]) : ''}` : ' · 일정 없음'}</title>`
        + `<rect x="4" y="${y0 - 11}" width="${L - 12}" height="22" fill="transparent"/><text x="${12 + r.d * 14}" y="${y0 + 4}" font-size="${r.d > 1 ? 12 : 12.5}" fill="${late ? '#e03131' : '#343a40'}"${n.dd ? ' text-decoration="line-through" opacity=".55"' : ''}>${esc(label.length > 13 ? label.slice(0, 13) + '…' : label)}</text>`;
      if (r.sp) {
        if (own && n.ds && n.de && n.de !== n.ds) g += `<rect x="${X(n.ds) - PX / 2 + 1}" y="${y0 - 6}" width="${X(n.de) - X(n.ds) + PX - 2}" height="12" rx="3" fill="${c}" opacity="${n.dd ? .3 : .65}"${late ? ' stroke="#e03131" stroke-width="1.5"' : ''}/>`;
        else if (own) { const cx = X(n.ds || n.de); g += `<rect x="${cx - 5}" y="${y0 - 5}" width="10" height="10" transform="rotate(45 ${cx} ${y0})" fill="${c}" opacity="${n.dd ? .35 : 1}"${late ? ' stroke="#e03131" stroke-width="1.5"' : ''}/>`; }
        else g += `<rect x="${X(r.sp[0]) - PX / 2 + 1}" y="${y0 - 4}" width="${X(r.sp[1]) - X(r.sp[0]) + PX - 2}" height="8" rx="3" fill="none" stroke="${c}" stroke-dasharray="3 2"/>`;
      }
      body += g + '</g>';
    }
  } else {
  // 연결선
  const root = {x: 14, y: H / 2};
  for (const [id, p] of pos) {
    const n = p.n, c = col(id);
    let sx, sy;
    if (n.p === cur.root) { sx = root.x + 50; sy = root.y; }
    else { const q = pos.get(n.p); if (!q) continue; sx = q.d === 0 ? q.x + 112 : q.x + 5; sy = q.y; }
    const ex = p.d === 0 ? p.x - 2 : p.x - 6, ey = p.y, mx = sx + Math.max(12, (ex - sx) / 2);
    const dim = TOPT.week && p.d > 0 && !(p.sp && p.sp[0] <= we && p.sp[1] >= ws);
    body += `<path d="M${sx} ${sy}C${mx} ${sy} ${mx} ${ey} ${ex} ${ey}" fill="none" stroke="${c}" stroke-width="${p.d === 0 ? 4 : p.d > 1 ? 1.2 : 2}" opacity="${dim ? .15 : n.dd ? .4 : .8}"/>`;
  }
  // 주제
  for (const [id, p] of pos) {
    const n = p.n, c = col(id), label = nodeLabel(n);
    const sub = TOPT.fill || TOPT.span ? (() => { const ds = []; const w = k => kidsOf(k.id).forEach(x => { if (x.ds || x.de) ds.push(x); w(x); }); w(n); return ds; })() : [];
    const prog = sub.length ? sub.filter(x => x.dd).length / sub.length : (n.dd ? 1 : 0);
    if (p.d === 0) {
      body += `<g class="tn" data-tid="${id}"><title>${esc(label)}</title><rect x="${p.x}" y="${p.y - 15}" width="110" height="30" rx="8" fill="#fff" stroke="${c}" stroke-width="1.6"/>`
        + (TOPT.fill && sub.length ? `<rect x="${p.x + 1}" y="${p.y - 14}" width="${108 * prog}" height="28" rx="7" fill="${c}" opacity=".22"/>` : '')
        + `<text x="${p.x + 55}" y="${p.y + 4.5}" text-anchor="middle" font-size="12.5" font-weight="600" fill="#212529">${esc(label.length > 8 ? label.slice(0, 8) + '…' : label)}</text></g>`;
      if (TOPT.span && p.sp) body += `<text x="${p.x + 55}" y="${p.y + 28}" text-anchor="middle" font-size="10.5" fill="${c}">${mdL(p.sp[0])}–${mdL(p.sp[1])}${sub.length ? ` · ${sub.filter(x => x.dd).length}/${sub.length}` : ''}</text>`;
      continue;
    }
    const dim = TOPT.week && !(p.sp && p.sp[0] <= we && p.sp[1] >= ws), late = !n.dd && n.de && n.de < today, own = p.sp && p.sp[2];
    let g = `<g class="tn" data-tid="${id}" opacity="${dim ? .25 : 1}"><title>${esc(pathOf(cur, n))}${p.sp ? ` · ${mdL(p.sp[0])}${p.sp[1] !== p.sp[0] ? '–' + mdL(p.sp[1]) : ''}` : ' · 날짜 없음'}</title>`;
    if (TOPT.bars && own && n.ds && n.de && n.de > n.ds) g += `<rect x="${X(n.ds) - PX / 2 + 2}" y="${p.y + 8}" width="${X(n.de) - X(n.ds) + PX - 4}" height="4" rx="2" fill="${c}" opacity="${n.dd ? .3 : .55}"/>`;
    g += `<circle cx="${p.x}" cy="${p.y}" r="${n.ds && n.de && n.ds === n.de ? 5.5 : 4.5}" fill="${!p.sp || !own || n.dd ? '#fff' : c}" stroke="${c}" stroke-width="1.6"${p.sp ? '' : ' stroke-dasharray="2 2"'}/>`;
    g += `<text x="${p.x + 9}" y="${p.y + 4.5}" font-size="${p.d > 1 ? 12 : 13}" fill="${late ? '#e03131' : '#212529'}"${n.dd ? ' text-decoration="line-through" opacity=".5"' : ''}>${esc(label)}</text>`;
    // 진행률 채우기: 하위가 있는 주제는 글자 밑줄을 완료 비율만큼
    if (TOPT.fill && sub.length) { const tw = textW(label, p.d > 1 ? 12 : 13); g += `<rect x="${p.x + 9}" y="${p.y + 7}" width="${tw}" height="2" fill="${c}" opacity=".2"/><rect x="${p.x + 9}" y="${p.y + 7}" width="${tw * prog}" height="2" fill="${c}"/>`; }
    body += g + '</g>';
  }
  body += `<g class="tn" data-tid="${cur.root}"><rect x="${root.x - 6}" y="${root.y - 17}" width="56" height="34" rx="11" fill="#fff" stroke="#212529" stroke-width="1.5"/><text x="${root.x + 22}" y="${root.y + 4.5}" text-anchor="middle" font-size="12" font-weight="700" fill="#212529">${esc(nodeLabel(nodes[cur.root]).slice(0, 4))}</text></g>`;
  }
  box.innerHTML = (branches.length ? '' : '<div class="empty">가지가 없습니다. 중심 주제에 하위 주제를 만들어 보세요.</div>')
    + (all.length ? '' : '<div class="empty">아직 일정을 단 주제가 없습니다. 지도에서 주제를 고르고 [일정]을 누르거나, 여기서 주제를 눌러 일정을 다세요.</div>')
    + `<svg class="tvhead" width="${W}" height="30">${head}</svg><svg width="${W}" height="${H}" style="display:block">${body}</svg>`;
  if (jump) scrollToday(); else { box.scrollLeft = keepL; box.scrollTop = keepT; }
}

document.addEventListener('DOMContentLoaded', () => {   // [⋯] 메뉴는 power.js가 DOMContentLoaded 때 묶음으로 다시 짬 → 그 뒤에 넣음
  const M = $('moreMenu'), sec = [...M.querySelectorAll('.msec')].find(s => s.querySelector('h5')?.textContent === '지도') || M.querySelector('.msec');
  const b = document.createElement('button'); b.id = 'mDiaryImp'; b.textContent = '다이어리 일정 불러오기 (테스트)';
  const ic = $('mJson'); if (ic) { b.dataset.ic = 'json'; b.style.setProperty('--ic', ic.style.getPropertyValue('--ic')); }
  sec.appendChild(b);
  b.onclick = () => { M.hidden = true; openImport(); };
});
}
