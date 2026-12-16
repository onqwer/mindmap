/* ================= v3.8: 입력 진단 (펜슬 다이어리와 같은 방식) =================
   켜면 화면 왼쪽 아래에 펜·손가락·글자 입력(스크리블)·편집·그리기 처리와 '화면 멈춤'을 기록해 보여 준다.
   기록은 기기(localStorage)에 바로 저장 → 앱이 멈춰 다시 열어도 [진단 기록 보기]에서 멈추기 직전까지 볼 수 있다.
   지연 = 이벤트가 일어난 뒤 앱이 처리하기까지 걸린 시간 (크면 앱 계산이 막힌 것) */
{
const KEY = 'mm:diagLog', MAX = 400;
let on = !!ls.get('diag');
let lines = []; try { lines = JSON.parse(localStorage.getItem(KEY)) || []; } catch {}
const ov = document.createElement('div'); ov.id = 'diag'; ov.hidden = true; document.body.appendChild(ov);
const t = () => { const d = new Date(); return d.toTimeString().slice(0, 8) + '.' + String(d.getMilliseconds()).padStart(3, '0').slice(0, 1); };
let persistT = 0;
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch {} };
function diag(msg, now) {
  if (!on) return;
  lines.push(`${t()} ${msg}`); if (lines.length > MAX) lines.splice(0, lines.length - MAX);
  ov.hidden = false; ov.textContent = lines.slice(-14).join('\n');
  if (now) { clearTimeout(persistT); persist(); } else { clearTimeout(persistT); persistT = setTimeout(persist, 0); } // 멈추기 직전 것도 남게 곧바로
}
window.diag = diag;
const lag = e => Math.round(performance.now() - e.timeStamp);
const who = el => {
  if (!el?.closest) return el === document ? 'document' : '?';
  const it = el.closest('.item'), n = el.closest('.node');
  const base = it ? 'item:' + (cur?.items[it.dataset.iid || it.dataset.id]?.k || '?') : n ? 'node' : el.id ? '#' + el.id : el.tagName.toLowerCase();
  const tags = [el.classList.contains('itx') && 'itx', el.classList.contains('tx') && 'tx', el.isContentEditable && 'CE', (it || n)?.classList.contains('editing') && 'editing'].filter(Boolean);
  return base + (tags.length ? '(' + tags.join(',') + ')' : '');
};
const kind = e => e.pointerType === 'pen' ? '펜' : e.pointerType === 'touch' ? '손가락' : '마우스';
const st = () => (penWrites ? '' : ' [펜슬선택]') + (editing ? ` [편집중 ${cur?.items[editing] ? 'item' : 'node'}]` : '') + (gest ? ` [gest ${gest.type}]` : '');

// 포인터: down·up·cancel + 움직임 수, 앱이 막았는지
const moves = new Map();
window.addEventListener('pointerdown', e => { if (on) { moves.set(e.pointerId, 0); diag(`${kind(e)} down ${who(e.target)} 지연${lag(e)}ms${st()}`, true); } }, true);
window.addEventListener('pointermove', e => { if (on && moves.has(e.pointerId)) moves.set(e.pointerId, moves.get(e.pointerId) + 1); }, true);
for (const ty of ['pointerup', 'pointercancel']) window.addEventListener(ty, e => { if (!on) return; const m = moves.get(e.pointerId) || 0; moves.delete(e.pointerId); diag(`${kind(e)} ${ty === 'pointerup' ? 'up' : '취소(cancel)'} 움직임${m} 지연${lag(e)}ms${st()}`, true); }, true);
// 터치: 펜슬(stylus) 여부와 앱이 기본 동작을 막았는지 (막지 않으면 스크리블·스크롤이 받음)
for (const ty of ['touchstart', 'touchend', 'touchcancel']) window.addEventListener(ty, e => {
  if (!on) return; const all = [...e.changedTouches], s = all.filter(x => x.touchType === 'stylus').length;
  diag(`${ty.slice(5)} 펜${s} 손가락${all.length - s} ${who(e.target)}${e.defaultPrevented ? ' 막음' : ''}${penDown ? ' [펜닿음상태]' : ''}`);
}, {passive: true}); // 버블 단계 → 앞의 처리기가 막았는지 보임
// 글자 입력 (스크리블 변환은 insertText·insertReplacementText 등으로 들어옴)
document.addEventListener('beforeinput', e => { if (on) diag(`입력전 ${e.inputType} "${(e.data || '').slice(0, 12)}" ${who(e.target)} 지연${lag(e)}ms`, true); }, true);
document.addEventListener('input', e => { if (on) diag(`입력 ${e.inputType || ''} 글자수${(e.target.innerText ?? e.target.value ?? '').length} ${who(e.target)}`); }, true);
for (const ty of ['compositionstart', 'compositionend']) document.addEventListener(ty, e => { if (on) diag(`${ty === 'compositionstart' ? '조합 시작' : '조합 끝'} ${who(e.target)}`); }, true);
document.addEventListener('focusin', e => { if (on) diag(`포커스 ${who(e.target)}`); }, true);
document.addEventListener('focusout', e => { if (on) diag(`포커스 잃음 ${who(e.target)}`, true); }, true);
// selectionchange가 쏟아지면(무한 반복 의심) 1초 단위로 알림
let selN = 0; document.addEventListener('selectionchange', () => { if (on) selN++; });
setInterval(() => { if (on && selN > 40) diag(`selectionchange 폭주 ${selN}회/초`); selN = 0; }, 1000);
// 키보드가 뜨고 내려가는 것 (화면 높이)
window.visualViewport?.addEventListener('resize', () => { if (on) diag(`화면 높이 ${Math.round(visualViewport.height)} 배율${visualViewport.scale.toFixed(2)}`); });
window.addEventListener('error', e => { if (on) diag(`오류 ${e.message} @${(e.filename || '').split('/').pop()}:${e.lineno}`, true); });
window.addEventListener('unhandledrejection', e => { if (on) diag(`오류(promise) ${e.reason?.message || e.reason}`, true); });
document.addEventListener('visibilitychange', () => { if (on) diag(document.hidden ? '앱 숨김(백그라운드)' : '앱 보임', true); });

// 앱 작업 시간: 다시 그리기·저장·편집 시작/끝·획 저장
let rN = 0, rWin = performance.now();
const timed = (name, label, every) => {
  const f = window[name] ?? globalThis[name]; if (typeof f !== 'function') return;
  const w = function (...a) {
    if (!on) return f.apply(this, a);
    const t0 = performance.now(); try { return f.apply(this, a); } finally {
      const ms = performance.now() - t0;
      if (name === 'render') { rN++; const now = performance.now(); if (now - rWin > 1000) { if (rN > 30) diag(`다시 그리기 폭주 ${rN}회/초`); rN = 0; rWin = now; } }
      if (every || ms >= 30) diag(`${label} ${Math.round(ms)}ms${st()}`, ms >= 100);
    }
  };
  return w;
};
render = timed('render', '다시 그리기') || render;
save = timed('save', '저장') || save;
startEdit = timed('startEdit', '주제 글자 편집 시작', true) || startEdit;
startItemEdit = timed('startItemEdit', '요소 글자 편집 시작', true) || startItemEdit;
finishEdit = timed('finishEdit', '글자 편집 끝', true) || finishEdit;
commitDraw = timed('commitDraw', '획 저장', true) || commitDraw;
// 화면 멈춤: 프레임 사이가 150ms 넘게 비면
{ let last = performance.now(), shownAt = 0; document.addEventListener('visibilitychange', () => { shownAt = performance.now(); });
  const tick = now => { if (on && !document.hidden && now - last > 150 && now - shownAt > 1000) diag(`화면 멈춤 ${Math.round(now - last)}ms${st()}`, true); last = now; requestAnimationFrame(tick); };
  requestAnimationFrame(tick); }
// 살아 있음 표시 (멈춘 뒤 다시 열었을 때 언제까지 살아 있었는지)
setInterval(() => { if (on) try { localStorage.setItem('mm:diagAlive', String(Date.now())); } catch {} }, 1000);

// 켜기·끄기 · 기록 보기
const dlg = document.createElement('dialog'); dlg.id = 'diagDlg';
dlg.innerHTML = '<h3>입력 진단 기록</h3><p class="dmsg">멈췄던 시각 근처를 보내 주세요. [복사]로 전부 복사됩니다.</p><textarea id="diagTx" readonly></textarea><div class="drow"><button id="diagCopy" class="pri">복사</button><button id="diagClr" class="danger">지우기</button><span class="sp"></span><button id="diagClose">닫기</button></div>';
document.body.appendChild(dlg);
const openLog = () => { $('moreMenu').hidden = true; $('diagTx').value = lines.join('\n') || '(기록 없음 — 메뉴에서 입력 진단을 켜세요)'; dlg.showModal(); const tx = $('diagTx'); tx.scrollTop = tx.scrollHeight; };
$('diagCopy').onclick = async () => { const v = lines.join('\n'); try { await navigator.clipboard.writeText(v); toast('진단 기록을 복사했어요'); } catch { const tx = $('diagTx'); tx.focus(); tx.select(); document.execCommand('copy'); toast('진단 기록을 복사했어요'); } };
$('diagClr').onclick = () => { lines = []; persist(); $('diagTx').value = ''; ov.textContent = ''; ov.hidden = true; toast('진단 기록을 지웠어요'); };
$('diagClose').onclick = () => dlg.close();
const ui = () => { bOn.textContent = '입력 진단: ' + (on ? '켜짐' : '꺼짐'); if (!on) ov.hidden = true; };
const setOn = v => {
  on = v; ls.set('diag', v); ui();
  if (v) diag(`=== 진단 켜짐 v${APP_VERSION} · 메모 만들기 → 펜슬로 쓰기를 해 보세요 ===`, true);
  toast(v ? '입력 진단을 켰어요 (화면 왼쪽 아래 기록)' : '입력 진단을 껐어요');
};
const bOn = document.createElement('button'); bOn.id = 'mDiag'; bOn.onclick = () => { $('moreMenu').hidden = true; setOn(!on); };
const bLog = document.createElement('button'); bLog.id = 'mDiagLog'; bLog.textContent = '입력 진단 기록 보기'; bLog.onclick = openLog;
$('mPng').before(bOn, bLog); ui();
COMMANDS.push(['입력 진단 켜기/끄기', '', '디버그 멈춤 기록 diag', () => setOn(!on)], ['입력 진단 기록 보기', '', '디버그 멈춤 로그 복사', openLog]);
// 시작: 지난번에 언제까지 살아 있었는지
if (on) {
  const alive = +localStorage.getItem('mm:diagAlive') || 0;
  diag(`=== 앱 시작 v${APP_VERSION}${alive ? ' · 지난번 마지막 신호 ' + new Date(alive).toTimeString().slice(0, 8) : ''} · ${/iPad|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1 ? 'iPad' : /Android/.test(navigator.userAgent) ? 'Android' : 'PC'} ===`, true);
}
}

/* 확대·축소 단추·단축키는 10% 단위 (100 → 110 → 120 … / 100 → 90 → 80 …) */
{
  const STEP = new Set([1.2, 1 / 1.2, 1.25, 1 / 1.25]);
  const _z = zoomAt;
  zoomAt = function (cx, cy, f) {
    if (!STEP.has(f)) return _z(cx, cy, f); // 손가락 확대·휠은 그대로
    const p = Math.round(view.k * 1000) / 10; // 현재 %
    let n = f > 1 ? Math.floor(p / 10 + 1e-6) * 10 + 10 : Math.ceil(p / 10 - 1e-6) * 10 - 10;
    n = Math.max(20, Math.min(400, n));
    return _z(cx, cy, n / 100 / view.k);
  };
}

/* ---------- v3.42 화면 점검용 (주소에 ?uitest=quota|fail|paste|drag 일 때만, 데이터는 바꾸지 않음) ---------- */
{
  const t = new URLSearchParams(location.search).get('uitest');
  let tries = 0;
  const run = () => { try {
    if ((t === 'paste' || t === 'drag') && !(cur && !$('editor').hidden)) { if (++tries < 40) setTimeout(run, 250); return; }
    if (t === 'quota' || t === 'fail') { gErrCode = t === 'quota' ? 'quota' : 'net'; gErr = t === 'quota' ? '구글 드라이브 공간이 꽉 찼어요' : '연결이 끊겼어요'; window.failSheet?.(); }
    if (t === 'paste' && cur) window.pastePreview(window.parseOutline('- 여행 준비\n  - 항공권\n  - 숙소\n  - 환전\n- 할 일\n  - 짐 싸기\n- 예산'), null);
    if (t === 'drag' && cur) {
      const ids = Object.keys(cur.nodes).filter(id => cur.nodes[id].p && cur.nodes[cur.nodes[id].p]?.p);
      const a = ids[0], b = Object.keys(cur.nodes).find(id => cur.nodes[id].p === cur.root && id !== cur.nodes[a].p);
      if (a && b) { els.get(b)?.classList.add('drop'); window.rpLine?.(a, b, new Set([a])); }
    }
  } catch (e) { toast('점검 화면 오류: ' + e.message); } };
  if (t) setTimeout(run, 1200);
}
