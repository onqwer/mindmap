'use strict';
/* 구글드라이브 동기화 — 아이패드·PC 등 여러 기기에서 같은 마인드맵을 씀
   - 다이어리 앱과 같은 구글 OAuth 클라이언트 → 같은 '앱 전용 폴더(appDataFolder)'에 mm-<id>.json 으로 저장
   - 고친 시각(updated)이 더 최근인 쪽이 이김. 지운 마인드맵은 '지움 표시' 파일로 남겨 다른 기기에서도 지움
   - 화면 위치(view)는 기기마다 따로 둠 */
const G_CLIENT = '246663513471-bpr93j9teannp60p411cpo118dd33fdn.apps.googleusercontent.com'; // 비밀값 아님
const G_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const G_REDIRECT = location.origin + location.pathname;
const DRIVE = 'https://www.googleapis.com/drive/v3/files', UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';

let gTok = ls.get('tok');                                     // {a, exp}
const tokOk = t => t && t.exp > Date.now() + 60000;
const gConnected = () => !!ls.get('g');
// 같은 주소(onqwer.github.io)의 다이어리 앱이 이미 받은 토큰이 있으면 같이 씀 (PC 브라우저)
function borrowDiaryToken() {
  try {
    const t = JSON.parse(localStorage.getItem('diary:tok') || 'null'), sc = JSON.parse(localStorage.getItem('diary:scopes') || '""');
    if (tokOk(t) && (!sc || sc.includes('drive.appdata'))) { gTok = t; ls.set('tok', t); ls.set('g', 1); return true; }
  } catch {}
  return false;
}
const haveTok = () => tokOk(gTok) || borrowDiaryToken();

function parseOAuthReturn() {
  if (!/access_token=|error=/.test(location.hash)) return;
  const q = new URLSearchParams(location.hash.slice(1)), saved = ls.get('oauth') || {};
  localStorage.removeItem('mm:oauth');
  if (q.get('state') && q.get('state') === saved.st) {
    if (q.get('access_token')) {
      gTok = {a: q.get('access_token'), exp: Date.now() + (+q.get('expires_in') || 3600) * 1000};
      ls.set('tok', gTok); ls.set('g', 1); localStorage.removeItem('mm:needLogin');
    } else if (/interaction_required|login_required|consent_required/.test(q.get('error') || '')) ls.set('needLogin', 1);
    else if (q.get('error')) setTimeout(() => toast('구글 연결 실패: ' + q.get('error')), 500);
  }
  history.replaceState(null, '', location.pathname + (saved.h || ''));
}
function gConnect(silent) {
  try { flush(); } catch {}
  const st = Math.random().toString(36).slice(2) + Date.now().toString(36);
  ls.set('oauth', {st, h: location.hash});
  const u = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  u.search = new URLSearchParams({client_id: G_CLIENT, redirect_uri: G_REDIRECT, response_type: 'token', scope: G_SCOPE,
    include_granted_scopes: 'true', state: st, ...(silent ? {prompt: 'none'} : {})}).toString();
  location.href = u.toString();
}
function gDisconnect() {
  gTok = null; for (const k of ['tok', 'g', 'meta', 'lastSync']) localStorage.removeItem('mm:' + k); gStat();
}
async function gApi(url, opts = {}) {
  if (!navigator.onLine) throw Object.assign(new Error('오프라인'), {code: 'offline'});
  if (!haveTok()) throw Object.assign(new Error('다시 연결 필요'), {code: 'auth'});
  const r = await fetch(url, {...opts, headers: {...(opts.headers || {}), Authorization: 'Bearer ' + gTok.a}});
  if (r.status === 401) { gTok = null; localStorage.removeItem('mm:tok'); throw Object.assign(new Error('다시 연결 필요'), {code: 'auth'}); }
  if (!r.ok) {
    let m = '', why = ''; try { const e = (await r.json()).error || {}; m = e.message || ''; why = e.errors?.[0]?.reason || ''; } catch {}
    if (/storageQuotaExceeded|quotaExceeded/i.test(why) || /storage quota/i.test(m)) throw Object.assign(new Error('구글 드라이브 공간이 꽉 찼어요'), {code: 'quota'});
    throw new Error(`구글 오류 ${r.status} ${m.slice(0, 60)}`);
  }
  if (r.status === 204) return null;
  return (r.headers.get('content-type') || '').includes('json') ? r.json() : r.text();
}

/* ---------- 상태 표시 ---------- */
let gBusy = false, gErr = '', gErrCode = '', gLast = ls.get('lastSync') || 0;
const hhmm = t => { const d = new Date(t); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
function gStat() {
  const c = $('gSync'); if (!c) return;
  let cls = '', txt;
  if (!gConnected()) txt = '구글 동기화 켜기';
  else if (!navigator.onLine) { cls = 'busy'; txt = '오프라인 · 기기에 저장됨'; }
  else if (!haveTok()) { cls = 'err'; txt = '구글 다시 연결'; }
  else if (gBusy) { cls = 'busy'; txt = '동기화 중…'; }
  else if (gErr) { cls = 'err'; txt = '동기화 실패'; }
  else { cls = 'ok'; txt = '동기화됨' + (gLast ? ' · ' + hhmm(gLast) : ''); }
  c.className = 'gchip ' + cls; c.lastElementChild.textContent = txt; c.title = gErr || '';
}

/* ---------- 동기화 ---------- */
const meta = () => ls.get('meta') || {};                      // {id: {fid}}
const tombs = () => ls.get('tomb') || {};                     // 이 기기에서 지운 것 {id: 지운 시각}
async function listRemote() {
  const out = new Map(); let pt = '';
  do {
    const q = new URLSearchParams({spaces: 'appDataFolder', q: "name contains 'mm-'", fields: 'nextPageToken,files(id,name,appProperties)', pageSize: '1000', ...(pt ? {pageToken: pt} : {})});
    const r = await gApi(DRIVE + '?' + q);
    for (const f of r.files || []) {
      const m = /^mm-(.+)\.json$/.exec(f.name); if (!m) continue;
      const v = {fid: f.id, u: +(f.appProperties?.u || 0), del: f.appProperties?.del === '1'};
      const old = out.get(m[1]); if (!old || v.u > old.u) out.set(m[1], v);   // 혹시 둘 생기면 최신 것
    }
    pt = r.nextPageToken || '';
  } while (pt);
  return out;
}
async function putRemote(id, fid, body, u, del) {
  const b = 'mm' + Math.random().toString(36).slice(2);
  const props = {appProperties: {u: String(u), del: del ? '1' : '0'}};
  const metaJ = fid ? props : {name: `mm-${id}.json`, parents: ['appDataFolder'], ...props};
  const data = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metaJ)}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${b}--`;
  const r = await gApi(fid ? `${UPLOAD}/${fid}?uploadType=multipart&fields=id` : `${UPLOAD}?uploadType=multipart&fields=id`,
    {method: fid ? 'PATCH' : 'POST', headers: {'Content-Type': 'multipart/related; boundary=' + b}, body: data});
  return r.id;
}
const busyHere = () => saveT || editing || gest;            // 고치는 중인 지도는 덮어쓰지 않음
let gAgain = false, gTimer = null;
const syncSoon = (ms = 3000) => { clearTimeout(gTimer); gTimer = setTimeout(syncAll, ms); };
async function syncAll() {
  if (!gConnected() || !navigator.onLine || !haveTok()) { gStat(); return; }
  if (gBusy) { gAgain = true; return; }
  gBusy = true; gErr = ''; gErrCode = ''; gStat();
  let listChanged = false;
  try {
    const remote = await listRemote(), M = meta(), T = tombs();
    // 1) 이 기기에서 지운 것 → 지움 표시 올리기
    for (const [id, t] of Object.entries(T)) {
      const r = remote.get(id);
      if (r && !r.del && r.u <= t) await putRemote(id, r.fid, JSON.stringify({id, del: 1}), t, true);
      const T2 = tombs(); delete T2[id]; ls.set('tomb', T2); delete M[id];
    }
    // 2) 이 기기 것 올리기 / 다른 기기에서 지운 것 지우기
    const locals = await dbAll();
    for (const m of locals) {
      const r = remote.get(m.id);
      if (r?.del && r.u >= (m.updated || 0)) {
        if (cur?.id === m.id) { if (busyHere()) continue; location.hash = ''; toast('다른 기기에서 지운 마인드맵입니다'); }
        await dbDel(m.id); delete M[m.id]; listChanged = true; continue;
      }
      if (!r || r.del || (m.updated || 0) > r.u) {
        const live = cur?.id === m.id ? cur : m, u = live.updated || Date.now();
        const {view: _v, ...body} = live;
        M[m.id] = {fid: await putRemote(m.id, r?.fid, JSON.stringify(body), u, false)};
      } else M[m.id] = {fid: r.fid};
    }
    // 3) 다른 기기에서 새로 만들거나 고친 것 받기
    const lmap = new Map(locals.map(m => [m.id, m]));
    for (const [id, r] of remote) {
      if (r.del || T[id]) continue;
      const l = lmap.get(id); if (l && (l.updated || 0) >= r.u) continue;
      if (cur?.id === id && busyHere()) { gAgain = true; continue; }
      const c = await gApi(`${DRIVE}/${r.fid}?alt=media`);
      const m = typeof c === 'string' ? JSON.parse(c) : c;
      if (!m || typeof m.nodes !== 'object' || !m.nodes[m.root]) continue;
      const now = await dbGet(id); if (now && (now.updated || 0) >= r.u) continue;
      m.id = id; m.updated = r.u; m.ink ||= []; m.view = now?.view || null;
      if (cur?.id === id) { if (busyHere()) { gAgain = true; continue; } m.view = {...view}; await dbPut(m); openMap(m); toast('다른 기기에서 고친 내용을 받았어요'); }
      else await dbPut(m);
      M[id] = {fid: r.fid}; listChanged = true;
    }
    ls.set('meta', M); gLast = Date.now(); ls.set('lastSync', gLast);
  } catch (e) { gErr = e.code === 'auth' ? '' : (e.message || '오류'); gErrCode = e.code || ''; if (gErrCode === 'quota' && !ls.get('quotaShown')) { ls.set('quotaShown', 1); setTimeout(failSheet, 0); } }
  finally {
    gBusy = false; gStat();
    if (listChanged && !$('home').hidden) showHome();
    if (gAgain) { gAgain = false; syncSoon(1500); }
  }
}

/* ---------- app.js에서 부르는 고리 ---------- */
window.onMapSaved = () => { if (gConnected()) syncSoon(4000); };
window.onMapDeleted = id => { const T = tombs(); T[id] = Date.now(); ls.set('tomb', T); if (gConnected()) syncSoon(500); };

/* ---------- 백업 실패 안내 (v3.36) ---------- */
// 공간 부족: 큰 버튼 [백업 파일로 내보내기] + [드라이브 공간 비우는 법] + 작은 링크 "공간을 비운 뒤 다시 백업하기 >"
// 그 밖의 실패(네트워크 등): 큰 버튼 [다시 백업하기]
function failSheet() {
  document.getElementById('bkFail')?.remove();
  const quota = gErrCode === 'quota';
  const d = document.createElement('dialog'); d.id = 'bkFail'; d.className = 'askDlg bkFail';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const why = quota ? '구글 드라이브 공간이 꽉 찼어요' : (gErr || '연결이 끊겼어요').replace(/^구글 오류 /, '구글 응답 ');
  d.innerHTML = `<h3>백업하지 못했어요</h3><p class="bkWhy">까닭: ${esc(why)}</p>`
    + `<p class="hint">이 기기의 마인드맵은 그대로 있어요.${gLast ? ' 마지막 백업 ' + hhmm(gLast) : ''}</p>`
    + (quota
      ? `<button class="pri bkBig" data-b="file">백업 파일로 내보내기</button><button class="bkSec" data-b="howto">드라이브 공간 비우는 법</button><a href="#" class="bkLink" data-b="retry">공간을 비운 뒤 다시 백업하기 &gt;</a>`
      : `<button class="pri bkBig" data-b="retry">다시 백업하기</button><button class="bkSec" data-b="file">백업 파일로 내보내기</button>`)
    + `<button class="bkClose" data-b="close">닫기</button>`;
  document.body.appendChild(d); d.showModal();
  d.addEventListener('click', e => {
    const b = e.target.closest('[data-b]')?.dataset.b;
    if (!b) { if (e.target === d) d.close(); return; }
    e.preventDefault();
    if (b === 'howto') { d.querySelector('.bkHow') || d.querySelector('.bkSec').insertAdjacentHTML('afterend', '<ol class="bkHow"><li>휴대폰이나 PC에서 구글 드라이브를 열어요.</li><li>저장용량(남은 공간)을 눌러 큰 파일부터 봐요.</li><li>필요 없는 파일을 지우고 휴지통도 비워요.</li><li>여기로 돌아와 아래 링크로 다시 백업해요.</li></ol>'); return; }
    d.close();
    if (b === 'file') window.backupAll?.();
    if (b === 'retry') { ls.set('quotaShown', 0); syncAll(); }
  });
  d.addEventListener('close', () => d.remove());
}
window.failSheet = failSheet;

/* ---------- 화면 ---------- */
$('gSync').onclick = () => {
  if (!gConnected()) {
    if (borrowDiaryToken()) { gStat(); syncAll(); toast('다이어리의 구글 연결을 같이 씁니다'); return; }
    askDlg({title: '구글드라이브로 동기화할까요?', msg: '같은 구글 계정으로 연결한 아이패드·PC에서 같은 마인드맵을 보고 고칠 수 있습니다. 파일은 내 구글드라이브의 앱 전용 공간(다른 앱에서 안 보임)에 저장됩니다.', buttons: [{label: '취소'}, {label: '연결', value: true, kind: 'pri'}]}).then(ok => { if (ok) gConnect(false); });
    return;
  }
  if (!navigator.onLine) return toast('오프라인입니다. 연결되면 자동으로 동기화합니다');
  if (!haveTok()) { gConnect(false); return; }
  if (gErr) { failSheet(); return; }
  askDlg({title: '구글 동기화', msg: `마지막 동기화 ${gLast ? hhmm(gLast) : '-'}`, buttons: [{label: '닫기'}, {label: '연결 끊기', value: 'off', kind: 'danger'}, {label: '지금 동기화', value: 'sync', kind: 'pri'}]}).then(c => {
    if (c === 'off') { gDisconnect(); toast('구글 연결을 끊었습니다 (이 기기의 마인드맵은 그대로)'); } else if (c === 'sync') syncAll();
  });
};
$('mSync').onclick = () => { $('moreMenu').hidden = true; if (!gConnected()) return $('gSync').click(); flush(); syncAll(); };

parseOAuthReturn();
gStat();
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (haveTok()) syncSoon(300); else gStat(); } });
window.addEventListener('online', () => { gStat(); syncSoon(300); });
window.addEventListener('offline', gStat);
setInterval(() => { if (!document.hidden && gConnected() && haveTok()) syncAll(); }, 60000);
if (gConnected() && navigator.onLine) {
  if (haveTok()) syncSoon(400);
  else if (!ls.get('needLogin') && !/^#m-/.test(location.hash)) gConnect(true);   // 토큰 만료(1시간) → 조용히 다시 받기
}
