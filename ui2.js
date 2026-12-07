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
  railFly.innerHTML = '<div class="ui2grid">' + hiddenTools().map((el, i) => `<button data-i="${i}" class="${el.classList.contains('on') ? 'on' : ''}">${el.querySelector('svg')?.outerHTML || ''}<span>${esc(el.textContent.trim() || el.title)}</span></button>`).join('')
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
}
