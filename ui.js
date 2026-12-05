'use strict';
/* ================= UI 구성 · 글꼴 (v3.0) =================
   유료 앱(Xmind 서식 패널 · MindNode 인스펙터)처럼
   - 오른쪽 '서식' 패널 하나에 [지도: 테마·글꼴·배치] / [주제: 색·모양·선] 을 모음 (좁은 화면은 아래에서 올라오는 시트)
   - 글꼴 고르기 (지도마다 cur.font, 새 지도 기본은 localStorage 'defFont')
   - 확대 비율 막대(− 100% +), 목록 화면의 '테마로 새 지도' 줄 */

/* ---------- 글꼴 ---------- */
// [키, 이름, CSS font-family, 구글 폰트 family 파라미터(null = 이미 들어 있음), 종류]
const FONTS = [
  ['pretendard', '프리텐다드', '"Pretendard Variable",Pretendard', null, '고딕'],
  ['noto', '본고딕', '"Noto Sans KR"', 'Noto+Sans+KR:wght@400;500;700', '고딕'],
  ['nanum', '나눔고딕', '"Nanum Gothic"', 'Nanum+Gothic:wght@400;700;800', '고딕'],
  ['ibm', 'IBM 플렉스', '"IBM Plex Sans KR"', 'IBM+Plex+Sans+KR:wght@400;500;700', '고딕'],
  ['gowun', '고운돋움', '"Gowun Dodum"', 'Gowun+Dodum', '고딕'],
  ['myeongjo', '나눔명조', '"Nanum Myeongjo"', 'Nanum+Myeongjo:wght@400;700;800', '명조'],
  ['batang', '고운바탕', '"Gowun Batang"', 'Gowun+Batang:wght@400;700', '명조'],
  ['pen', '나눔펜 손글씨', '"Nanum Pen Script"', 'Nanum+Pen+Script', '손글씨'],
  ['gaegu', '개구쟁이', '"Gaegu"', 'Gaegu:wght@400;700', '손글씨'],
  ['jua', '주아', '"Jua"', 'Jua', '둥근'],
];
const FONT_FALLBACK = ',"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",system-ui,sans-serif';
const fontOf = m => FONTS.find(f => f[0] === (m?.font || 'pretendard')) || FONTS[0];
const fontLoaded = new Set(['pretendard']);
function loadFont(k, previewText) {
  const f = FONTS.find(x => x[0] === k); if (!f || !f[3]) return Promise.resolve();
  const id = 'gf-' + k + (previewText ? '-pv' : '');
  if (!document.getElementById(id)) {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.id = id;
    l.href = `https://fonts.googleapis.com/css2?family=${f[3]}&display=swap` + (previewText ? '&text=' + encodeURIComponent(previewText) : '');
    document.head.appendChild(l);
  }
  if (previewText) return Promise.resolve();
  fontLoaded.add(k);
  // 글자 모양이 바뀌면 상자 크기도 바뀌므로 다 받은 뒤 다시 잰다
  return document.fonts.load(`16px ${f[2]}`, '가나다Aa').then(() => document.fonts.ready).catch(() => {});
}
function applyFont() {
  const f = fontOf(cur);
  $('editor').style.setProperty('--mapFont', f[2] + FONT_FALLBACK);
  $('editor').classList.toggle('font-hand', f[4] === '손글씨');
  if (!fontLoaded.has(f[0])) loadFont(f[0]).then(() => { if (cur && fontOf(cur)[0] === f[0]) { render(); if (typeof drawMini === 'function') drawMini(); } });
}
function setFont(k) {
  if (!cur || (cur.font || 'pretendard') === k) return;
  mark(); if (k === 'pretendard') delete cur.font; else cur.font = k;
  applyFont(); render(); save(); inspRender();
  toast(`글꼴: ${fontOf(cur)[1]}`);
}

/* ---------- 서식 패널 ---------- */
const insp = $('insp');
let inspTab = 'map';
const inspOpen = () => !insp.hidden;
function openInspector(tab) {
  if (!cur) return;
  if (tab) inspTab = tab;
  if (typeof setLayers === 'function' && layersOn) setLayers(false); // 오른쪽 자리를 같이 쓰는 개요 패널은 닫음
  for (const f of ['styleFly', 'colorFly']) $(f).hidden = true;
  insp.hidden = false; $('editor').classList.add('insp-open'); $('inspBtn').classList.add('on');
  inspRender();
}
function closeInspector() { insp.hidden = true; $('editor').classList.remove('insp-open'); $('inspBtn')?.classList.remove('on'); }
window.closeInspector = closeInspector; window.openInspector = openInspector;
{ // 개요 패널을 열면 서식 패널은 닫음 (같은 오른쪽 자리)
  const _sl = setLayers; setLayers = function (on) { if (on && !insp.hidden) closeInspector(); _sl(on); };
}
const icn = (d, extra = '') => `<svg viewBox="0 0 44 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" ${extra}>${d}</svg>`;
function inspMapHTML() {
  const fk = fontOf(cur)[0], def = ls.get('defFont') || 'pretendard';
  return themeHTML()
    + '<h4>글꼴</h4><div class="fontlist">' + FONTS.map(([k, name, fam, , kind]) =>
      `<button data-font="${k}" class="${fk === k ? 'on' : ''}"><span class="fp" style="font-family:${fam.replace(/"/g, '&quot;')}${FONT_FALLBACK.replace(/"/g, '&quot;')}">${name} 가나다 Aa</span><small>${kind}${def === k ? ' · 새 지도 기본' : ''}</small></button>`).join('') + '</div>'
    + (fk !== def ? `<button class="all" data-deffont="${fk}">이 글꼴을 새 지도 기본으로</button>` : '')
    + '<h4>지도 배치 (자동 정렬)</h4><div class="opts">' + LAYS.map(([k, l]) => `<button data-ly="${k}" class="${cur.auto && layOf() === k ? 'on' : ''}">${icn(LY_ICON[k])}${l}</button>`).join('') + '</div>';
}
function inspTopicHTML() {
  const n = cur.nodes[sel];
  if (!n) return '<p class="inspempty">주제를 하나 고르면 그 주제의 색·모양·선을 바꿀 수 있어요.<br><small>여러 주제에 한 번에 적용하려면 고른 뒤 아래 "모든 주제에 적용"을 누르세요.</small></p>';
  const sh = shapeOf(n), ln = lineOf(n);
  // 중심 주제(처음 상자)는 진한 색 몇 가지 + 테마 색, '자동' = 테마의 중심 색
  const isRoot = n.id === cur.root; // 부모 없는 떨어진 주제와 구분
  const cols = isRoot ? ROOT_COLS() : PAL();
  return (isRoot ? '<h4>중심 주제</h4><p class="insphint">처음 만든 상자예요. 색·모양을 바꿔도 가지 색은 그대로예요.</p>' : '')
    + '<h4>색</h4><div class="sw">' + cols.map(c => `<button data-c="${c}" class="${n.c === c ? 'on' : ''}" style="background:${c}"></button>`).join('')
      + `<button data-c="" class="auto${n.c ? '' : ' on'}" title="${isRoot ? '테마 기본 색' : '가지 색 따르기'}">자동</button></div>`
    + '<h4>상자 모양</h4><div class="opts">' + SHAPES.map(([k, l]) => `<button data-sh="${k}" class="${sh === k ? 'on' : ''}">${icn(SH_ICON[k])}${l}</button>`).join('') + '</div>'
    + (n.p ? '<h4>들어오는 선</h4><div class="opts">' + LINES.map(([k, l]) => `<button data-ln="${k}" class="${ln === k ? 'on' : ''}">${icn(LN_ICON[k])}${l}</button>`).join('') + '</div>'
      + '<h4>선 두께</h4><div class="opts">' + WIDTHS.map(([k, l]) => `<button data-lw="${k}" class="${widthOf(n) === k ? 'on' : ''}">${icn(k === 'auto' ? '<path d="M3 20C22 20 22 4 41 4" stroke-width="4"/><path d="M30 20h11" stroke-width="1.5"/>' : `<path d="M3 12H41" stroke-width="${k}"/>`)}${l}</button>`).join('') + '</div>'
      + '<h4>화살표</h4><div class="opts">' + ARROWS.map(([k, l]) => `<button data-ar="${k}" class="${arrowOf(n) === k ? 'on' : ''}">${icn(AR_ICON[k])}${l}</button>`).join('') + '</div>' : '')
    + '<button class="all" data-all="1">이 모양·선을 모든 주제에 적용</button>'
    + (n.sh || n.ln || n.lw || n.ar || n.c ? '<button class="all ghost" data-reset="1">이 주제를 테마 기본으로 되돌리기</button>' : '')
    ;
}
let inspRaf = 0;
function inspRender() {
  if (!cur || insp.hidden) return;
  insp.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === inspTab));
  const body = insp.querySelector('.inspbody'), top = body.scrollTop;
  body.innerHTML = inspTab === 'map' ? inspMapHTML() : inspTopicHTML();
  body.scrollTop = top;
  if (inspTab === 'map') FONTS.forEach(f => loadFont(f[0], `${f[1]} 가나다 Aa`)); // 미리보기용 글자만 받기
}
const inspSoon = () => { if (insp.hidden || inspRaf) return; inspRaf = setTimeout(() => { inspRaf = 0; inspRender(); }, 30); }; // rAF는 화면이 가려지면 멈출 수 있어 타이머로
insp.addEventListener('pointerdown', e => { if (!e.target.closest('input,textarea')) e.preventDefault(); }); // 글자 고치는 중에도 입력이 끊기지 않게
insp.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.tab) { inspTab = b.dataset.tab; inspRender(); return; }
  if (b.classList.contains('inspx')) { closeInspector(); return; }
  if (b.dataset.th) { setTheme(b.dataset.th); inspRender(); return; }
  if (b.dataset.font) { setFont(b.dataset.font); return; }
  if (b.dataset.deffont) { ls.set('defFont', b.dataset.deffont); toast(`새 지도 기본 글꼴: ${fontOf({font: b.dataset.deffont})[1]}`); inspRender(); return; }
  if (b.dataset.ly) { setLayout(b.dataset.ly); inspRender(); return; }
  const n = cur?.nodes[sel]; if (!n) return;
  mark();
  if (b.dataset.c !== undefined) { if (b.dataset.c) n.c = b.dataset.c; else delete n.c; }
  if (b.dataset.sh) n.sh = b.dataset.sh;
  if (b.dataset.ln) n.ln = b.dataset.ln;
  if (b.dataset.lw) n.lw = b.dataset.lw;
  if (b.dataset.ar) n.ar = b.dataset.ar;
  if (b.dataset.reset) { delete n.sh; delete n.ln; delete n.lw; delete n.ar; delete n.c; }
  if (b.dataset.all) {
    cur.st = {sh: shapeOf(n), ln: lineOf(n), lw: widthOf(n), ar: arrowOf(n)};
    for (const k of Object.values(cur.nodes)) { delete k.sh; delete k.ln; delete k.lw; delete k.ar; }
    toast('모든 주제에 적용했어요');
  }
  render(); save(); inspRender();
});
// 주제 선택 막대의 '모양' → 서식 패널의 주제 탭
$('nbStyle').onclick = () => { if (inspOpen() && inspTab === 'topic') closeInspector(); else openInspector('topic'); };
$('inspBtn').onclick = () => inspOpen() ? closeInspector() : openInspector(cur?.nodes[sel] ? 'topic' : 'map');
{ // 더보기의 '지도 테마 바꾸기' 도 패널로
  const mt = $('mTheme'); if (mt) mt.onclick = () => { $('moreMenu').hidden = true; openInspector('map'); };
  COMMANDS.push(['서식 패널 열기', '', '서식 스타일 테마 글꼴 폰트 모양 인스펙터', () => openInspector('map'), () => !!cur]);
  for (const [k, name] of FONTS) COMMANDS.push([`글꼴: ${name}`, '', '글꼴 폰트 서체 ' + name, () => setFont(k), () => !!cur]);
}
// 그리기·선택이 바뀌면 패널 내용도 맞춤
{
  const _render = render;
  render = function () { if (cur) applyFont(); _render(); inspSoon(); };
  const _select = select;
  select = function (id) { _select(id); if (!insp.hidden && inspTab === 'topic') inspSoon(); };
  window.addEventListener('hashchange', () => { if (!/^#m-/.test(location.hash)) closeInspector(); });
}

/* ---------- 확대 비율 막대 ---------- */
const zoomBar = document.createElement('div');
zoomBar.id = 'zoomBar';
zoomBar.innerHTML = '<button data-z="out" title="축소 (Ctrl -)"><svg viewBox="0 0 24 24"><path d="M6 12h12"/></svg></button><button data-z="fit" class="zp" title="전체 보기 (Ctrl 0)">100%</button><button data-z="in" title="확대 (Ctrl +)"><svg viewBox="0 0 24 24"><path d="M6 12h12M12 6v12"/></svg></button>';
$('editor').appendChild(zoomBar);
for (const ev of ['pointerdown', 'mousedown']) zoomBar.addEventListener(ev, e => e.preventDefault());
zoomBar.addEventListener('click', e => {
  const b = e.target.closest('[data-z]'); if (!b || !cur) return;
  const r = $('stage').getBoundingClientRect();
  if (b.dataset.z === 'fit') fit(); else zoomAt(r.left + r.width / 2, r.top + r.height / 2, b.dataset.z === 'out' ? 1 / 1.25 : 1.25);
});
{
  const _av = applyView;
  applyView = function () { _av(); const t = Math.round(view.k * 100) + '%'; const zp = zoomBar.querySelector('.zp'); if (zp.textContent !== t) zp.textContent = t; };
}

/* ---------- 목록 화면: 테마로 새 지도 ---------- */
{
  const strip = document.createElement('div'); strip.id = 'themeStart';
  strip.innerHTML = '<div class="tsh"><b>테마로 새 지도 시작</b><span>색과 모양을 고르고 바로 시작하세요</span></div><div class="tsl">'
    + Object.entries(THEMES).map(([k, T]) => `<button data-newth="${k}">${themeThumb(k)}<span>${T.name}</span></button>`).join('') + '</div>';
  $('mapList').before(strip);
  strip.addEventListener('click', async e => {
    const b = e.target.closest('[data-newth]'); if (!b) return;
    const m = newMapObj(); if (b.dataset.newth !== 'basic') m.th = b.dataset.newth;
    const df = ls.get('defFont'); if (df && df !== 'pretendard') m.font = df;
    await dbPut(m); window.onMapSaved?.();
    pendingEdit = m.root; location.hash = 'm-' + m.id;
  });
  // '＋ 새 마인드맵' 도 기본 글꼴을 따름
  const nb = $('newMap'), _old = nb.onclick;
  nb.onclick = async () => {
    const df = ls.get('defFont');
    if (!df || df === 'pretendard') return _old();
    const m = newMapObj(); m.font = df; await dbPut(m); window.onMapSaved?.();
    pendingEdit = m.root; location.hash = 'm-' + m.id;
  };
}
