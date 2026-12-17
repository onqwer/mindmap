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
