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
  ['noto', '본고딕', '"Noto Sans KR"', 'Noto+Sans+KR:wght@300;400;500;700;900', '고딕'],
  ['nanum', '나눔고딕', '"Nanum Gothic"', 'Nanum+Gothic:wght@400;700;800', '고딕'],
  ['ibm', 'IBM 플렉스', '"IBM Plex Sans KR"', 'IBM+Plex+Sans+KR:wght@300;400;500;700', '고딕'],
  ['gowun', '고운돋움', '"Gowun Dodum"', 'Gowun+Dodum', '고딕'],
  ['myeongjo', '나눔명조', '"Nanum Myeongjo"', 'Nanum+Myeongjo:wght@400;700;800', '명조'],
  ['batang', '고운바탕', '"Gowun Batang"', 'Gowun+Batang:wght@400;700', '명조'],
  ['pen', '나눔펜 손글씨', '"Nanum Pen Script"', 'Nanum+Pen+Script', '손글씨'],
  ['gaegu', '개구쟁이', '"Gaegu"', 'Gaegu:wght@300;400;700', '손글씨'],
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
/* 지도 탭도 리본처럼: [테마 ▾] 단추(누르면 테마 목록) · 글꼴·배치·단계 표현은 지금 값이 보이는 고르기 칸 */
function inspMapHTML() {
  const fk = fontOf(cur)[0], def = ls.get('defFont') || 'pretendard', thk = THEMES[cur?.th] ? cur.th : 'fresh';
  const lyv = cur.auto ? layOf() : 'free';
  return '<div class="rgrp"><h5>지도</h5><div class="rrow">'
      + `<button data-pop="th" class="thbtn${inspPop === 'th' ? ' on' : ''}" title="지도 스타일">${themeThumb(thk)}<span><small>지도 스타일</small>${THEMES[thk].name}</span><span class="dd">▾</span></button></div>`
      + (inspPop === 'th' ? '<div class="cpal"><b>지도 스타일</b><div class="thopts">' + Object.entries(THEMES).map(([k, T]) => `<button data-th="${k}" class="${thk === k ? 'on' : ''}" title="${T.desc}">${themeThumb(k)}<span>${T.name}</span></button>`).join('') + '</div></div>' : '')
      + '<div class="rrow"><label class="rl">글꼴</label>'
        + `<select data-sel="font" title="글꼴 (이 지도 전체)">${FONTS.map(([k, name, , , kind]) => `<option value="${k}"${fk === k ? ' selected' : ''}>${name} · ${kind}${def === k ? ' (새 지도 기본)' : ''}</option>`).join('')}</select>`
        + (fk !== def ? `<button class="rb small" data-deffont="${fk}" title="이 글꼴을 새 지도의 기본으로">기본으로</button>` : '') + '</div>'
      + '<div class="rrow"><label class="rl">배치</label>'
        + `<select data-sel="ly" title="지도 배치 (자동 정렬)">${LAYS.map(([k, l]) => `<option value="${k}"${lyv === k ? ' selected' : ''}>${l}</option>`).join('')}${lyv === 'free' ? '<option value="" selected disabled>자유 배치 (자동 정렬 꺼짐)</option>' : ''}</select></div>`
      + '<!--lv--></div>';
}
// 서식을 바꿀 주제들: 범위·Shift로 여러 개 골랐으면 그 안의 주제 전부, 아니면 고른 주제 하나
function inspTargets() {
  if (!cur) return [];
  const ms = typeof msel !== 'undefined' && msel.size > 1 ? [...msel].filter(id => cur.nodes[id]) : [];
  return ms.length ? ms : sel && cur.nodes[sel] && !(typeof msel !== 'undefined' && msel.size > 1) ? [sel] : [];
}
// 함께 고른 보드 요소(메모지·도형·텍스트·카드·섹션) — 주제와 같이 적용할 수 있는 것만 바꿈
const FILL_K = ['sticky', 'shape', 'section'], BORDER_K = ['shape'], TEXT_K = ['text', 'sticky', 'shape', 'card'];
function inspItems() {
  if (!cur || typeof msel === 'undefined' || msel.size < 2) return [];
  return [...msel].map(id => cur.items[id]).filter(Boolean);
}
const itemFs = it => it.fs || parseFloat(getComputedStyle(ielS.get(it.id) || document.body).fontSize) || 16;
const stepFs = (now, up) => up ? (FSIZES.find(z => z > now) || FSIZES[FSIZES.length - 1]) : ([...FSIZES].reverse().find(z => z < now) || FSIZES[0]);
/* 주제 탭 = 엑셀 리본처럼: 지금 값을 보여 주는 고르기 칸 + 색 단추(아래 막대가 지금 색, ▾로 색 목록) */
let inspPop = null; // 열린 색 목록: 'c' | 'fc' | 'bc'
const optList = (key, opts, vals, title, fmt = l => l) => {
  const one = vals.length && vals.every(v => v === vals[0]) ? vals[0] : null;
  return `<select data-sel="${key}" title="${title}">` + (one === null ? '<option value="" selected disabled>여러 값</option>' : '')
    + opts.map(([k, l]) => `<option value="${k}"${one === k ? ' selected' : ''}>${fmt(l, k)}</option>`).join('') + '</select>';
};
const C_ICON = {
  c: '<path d="M3 17C9 17 9 7 15 7h6" fill="none" stroke-width="2.2"/><circle cx="4" cy="17" r="2.4"/>',
  fc: '<path d="M5 11l6-6 7 7-6 6z" fill="none" stroke-width="1.8"/><path d="M19.5 14.5s1.8 2.1 1.8 3.2a1.8 1.8 0 0 1-3.6 0c0-1.1 1.8-3.2 1.8-3.2z" stroke="none"/>',
  bc: '<rect x="4" y="4" width="16" height="13" rx="2" fill="none" stroke-width="2" stroke-dasharray="3 2"/>',
};
function inspTopicHTML() {
  const ids = inspTargets(), N = ids.map(id => cur.nodes[id]), n = N[0], I = inspItems();
  const IF = I.filter(i => FILL_K.includes(i.k)), IB = I.filter(i => BORDER_K.includes(i.k)), IT = I.filter(i => TEXT_K.includes(i.k));
  if (!n && !IF.length && !IB.length && !IT.length) return '<p class="inspempty">주제를 고르면 그 주제의 색·굵기·모양·선을 바꿀 수 있어요.<br><small>빈 곳을 끌어 여러 주제·메모지·도형을 고르면 함께 쓸 수 있는 서식을 한 번에 바꿀 수 있어요.</small></p>';
  const multi = N.length + I.length > 1;
  const same = vals => vals.length && vals.every(v => v === vals[0]) ? vals[0] : null;
  const isRoot = !multi && n && n.id === cur.root; // 부모 없는 떨어진 주제와 구분
  const anyP = N.some(x => x.p);
  const anySet = N.some(x => x.sh || x.ln || x.lw || x.ar || x.c || x.fw || x.fs || x.fc || x.bc) || IT.some(i => i.fw || i.fs);
  const FP = N.length ? (typeof FILL_PAL === 'function' ? FILL_PAL() : ['#ffffff', '#f1f3f5', '#fff3a3', ...PAL()]) : FILL_C;
  const LP = typeof LINE_PAL === 'function' ? LINE_PAL() : [...PAL(), '#1b1d21'];
  // 색 단추: 막대 = 지금 보이는 색 (값이 여러 개면 빗금)
  const shown = {
    c: N.map(x => INF.get(x.id)?.col || ''),
    fc: [...N.map(x => x.fc || (els.get(x.id) ? getComputedStyle(els.get(x.id)).backgroundColor : '')), ...IF.map(i => i.c || '')],
    bc: [...N.map(x => x.bc || (els.get(x.id) ? getComputedStyle(els.get(x.id)).borderTopColor : '')), ...IB.map(i => i.bc || '#343a40')],
  };
  const set = {c: N.map(x => x.c || ''), fc: [...N.map(x => x.fc || ''), ...IF.map(i => i.c || '')], bc: [...N.map(x => x.bc || ''), ...IB.map(i => i.bc || '')]};
  const cBtn = (k, title, show) => {
    if (!show) return '';
    const v = same(shown[k]);
    return `<button data-pop="${k}" class="cbtn${inspPop === k ? ' on' : ''}" title="${title}"><svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor">${C_ICON[k]}</svg><i style="background:${v || 'repeating-linear-gradient(45deg,#ced4da 0 3px,#fff 3px 6px)'}"></i><span class="dd">▾</span></button>`;
  };
  const palette = k => {
    const list = k === 'c' ? (isRoot ? ROOT_COLS() : PAL()) : k === 'fc' ? FP : LP, one = same(set[k]), auto = k !== 'fc' || N.length;
    const title = {c: '가지 색', fc: '채우기 색', bc: '테두리 색'}[k];
    const hint = k === 'bc' && N.length && !IB.length && N.every(x => ['fill', 'none'].includes(shapeOf(x))) ? '<p class="insphint">지금 모양(색만 채움·글자만)은 테두리가 없어요.</p>' : '';
    return `<div class="cpal"><b>${title}</b>${hint}<div class="sw">`
      + list.map(c => `<button data-${k}="${c}" class="${one && one.toLowerCase() === c.toLowerCase() ? 'on' : ''}" style="background:${c}" title="${c}"></button>`).join('')
      + (auto ? `<button data-${k}="" class="auto ${one === '' ? 'on' : ''}" title="테마 기본">자동</button>` : '')
      + `<label class="auto pick" title="직접 고르기">＋<input type="color" data-pick="${k}" value="${/^#[0-9a-f]{6}$/i.test(one || '') ? one : '#3366ff'}"></label></div></div>`;
  };
  // 글자 크기: 지금 보이는 크기를 숫자로 (자동이면 '자동 (17)')
  const effFs = [...N.map(x => Math.round(parseFloat(getComputedStyle(els.get(x.id) || document.body).fontSize))), ...IT.map(i => Math.round(itemFs(i)))];
  const fsVals = [...N.map(x => String(fsizeOf(x))), ...IT.map(i => String(i.fs || 'auto'))];
  const effOne = same(effFs);
  const fsOpts = [['auto', '자동'], ...FSIZES.map(z => [String(z), String(z)])];
  const fwVals = [...N.map(weightOf), ...IT.map(i => i.fw || 'auto')];
  const txt = N.length || IT.length, fk = fontOf(cur)[0];
  const parts = [N.length && `주제 ${N.length}개`, I.length && `메모지·도형 등 ${I.length}개`].filter(Boolean).join(' · ');
  return (multi ? `<p class="insphint rhead"><b>${parts}</b> 함께 바꾸기${I.length && N.length ? ' · 가지 색·모양·선은 주제에만' : ''}</p>` : '')
    + (isRoot ? '<p class="insphint rhead"><b>중심 주제</b> · 색·모양을 바꿔도 가지 색은 그대로예요.</p>' : '')
    + (txt ? '<div class="rgrp"><h5>글꼴</h5>'
      + `<div class="rrow"><select data-sel="font" class="wide" title="글꼴 (지도 전체)">${FONTS.map(([k, name]) => `<option value="${k}"${fk === k ? ' selected' : ''}>${name}</option>`).join('')}</select></div>`
      + (() => { // v3.25 M16: 글자 크기는 작게·보통·크게 3단계, 숫자는 [더 보기] 안에
        const st = same([...N.map(x => fszOf(x)), ...IT.map(i => fszOf(i))]);
        return `<div class="rrow fs3" role="group" aria-label="글자 크기">${[['s', '작게'], ['m', '보통'], ['l', '크게']].map(([k, l]) => `<button data-fsz="${k}" class="${st === k ? 'on' : ''}" aria-pressed="${st === k}">${l}</button>`).join('')}</div>`
          + `<details class="fsMore"${st === 'x' || fsMoreOpen ? ' open' : ''}><summary>더 보기 · 숫자로</summary><div class="rrow">`
          + optList('fs', fsOpts, fsVals, '글자 크기', (l, k) => k === 'auto' && effOne ? `자동 (${effOne})` : l).replace('<select', '<select class="num"')
          + '<button data-fstep="1" class="rb" title="글자 크게">가<sup>▲</sup></button><button data-fstep="-1" class="rb" title="글자 작게">가<sup>▼</sup></button></div></details>';
      })()
        + '<div class="rrow">' + optList('fw', WEIGHTS, fwVals, '글자 굵기') + '</div></div>' : '')
    + '<div class="rgrp"><h5>색</h5><div class="rrow">'
      + cBtn('c', '가지 색', N.length) + cBtn('fc', '채우기 색', N.length || IF.length) + cBtn('bc', '테두리 색', N.length || IB.length) + '</div>'
      + (inspPop && ((inspPop === 'c' && N.length) || (inspPop === 'fc' && (N.length || IF.length)) || (inspPop === 'bc' && (N.length || IB.length))) ? palette(inspPop) : '') + '</div>'
    + (N.length ? '<div class="rgrp"><h5>모양 · 선</h5><div class="rrow">' + optList('sh', SHAPES, N.map(shapeOf), '상자 모양')
      + (anyP ? optList('ln', LINES, N.filter(x => x.p).map(lineOf), '연결선 모양') + optList('lw', WIDTHS, N.filter(x => x.p).map(widthOf), '선 두께', l => '두께: ' + l)
        + optList('ar', ARROWS, N.filter(x => x.p).map(arrowOf), '화살표', l => '화살표: ' + l) : '') + '</div></div>' : '')
    + (multi || !n ? '' : '<button class="all" data-all="1">이 크기·굵기·모양·선을 모든 주제에 적용</button>')
    + (anySet ? `<button class="all ghost" data-reset="1">${multi ? '고른 것을' : '이 주제를'} 기본으로 되돌리기</button>` : '')
    ;
}
// v3.25 M16: 글자 3단계. 단계 기본 크기(중심 22·첫 가지 17·그 아래 15·넷째부터 14, 요소는 종류 기본)의 0.85배·1배·1.25배
let fsMoreOpen = false;
function fszBase(x) {
  if (cur.nodes[x.id] === x) { let d = 0, p = x.p; while (p && cur.nodes[p] && d < 4) { d++; p = cur.nodes[p].p; } return x.p ? [22, 17, 15, 14, 14][d] : 22; }
  return x.k === 'sticky' ? 18 : x.k === 'text' ? 20 : 16;
}
function fszOf(x) {
  const isN = cur.nodes[x.id] === x;
  if (!x.fs) return isN && cur.st?.fs && cur.st.fs !== 'auto' ? 'x' : 'm';
  const b = fszBase(x); return x.fs === Math.round(b * 0.85) ? 's' : x.fs === Math.round(b * 1.25) ? 'l' : x.fs === b ? 'm' : 'x';
}
function applyFsz(k) {
  const N = inspTargets().map(id => cur.nodes[id]).filter(Boolean), I = inspItems().filter(it => TEXT_K.includes(it.k)); if (!N.length && !I.length) return;
  mark();
  for (const x of [...N, ...I]) { if (k === 'm') delete x.fs; else x.fs = Math.round(fszBase(x) * (k === 's' ? 0.85 : 1.25)); }
  render(); save(); inspRender();
}
// 보드 요소에 같은 서식 적용 (주제와 함께 쓸 수 있는 것만)
function applyItemsFmt(I, d) {
  for (const it of I) {
    const fillK = FILL_K.includes(it.k), bordK = BORDER_K.includes(it.k), textK = TEXT_K.includes(it.k);
    if (d.fc && fillK) it.c = d.fc; // '자동'은 요소에 없음 → 그대로
    if (d.bc !== undefined && bordK) { if (d.bc) it.bc = d.bc; else delete it.bc; }
    if (textK) {
      if (d.fs) { if (d.fs === 'auto') delete it.fs; else it.fs = +d.fs; }
      if (d.fstep) it.fs = stepFs(itemFs(it), +d.fstep > 0);
      if (d.fw) { if (d.fw === 'auto') delete it.fw; else it.fw = d.fw; }
      if (d.reset) { delete it.fs; delete it.fw; }
    }
  }
}
// 고른 주제·요소에 서식 적용. d = {c|fc|bc: 색('' = 자동), fs, fstep, fw, sh, ln, lw, ar, reset, all}
function applyFmt(d) {
  const N = inspTargets().map(id => cur.nodes[id]), n = N[0], I = inspItems(); if (!n && !I.length) return;
  mark();
  for (const x of N) {
    if (d.c !== undefined) { if (d.c) x.c = d.c; else delete x.c; }
    if (d.sh) x.sh = d.sh;
    if (d.ln && x.p) x.ln = d.ln;
    if (d.lw && x.p) x.lw = d.lw;
    if (d.ar && x.p) x.ar = d.ar;
    if (d.fw) { if (d.fw === 'auto') delete x.fw; else x.fw = d.fw; }
    if (d.fs) { if (d.fs === 'auto') delete x.fs; else x.fs = +d.fs; }
    if (d.fstep) x.fs = stepFs(x.fs || parseFloat(getComputedStyle(els.get(x.id) || document.body).fontSize) || 15, +d.fstep > 0); // 지금 보이는 크기에서 한 단계씩
    for (const k of ['fc', 'bc']) if (d[k] !== undefined) { if (d[k]) x[k] = d[k]; else delete x[k]; }
    if (d.reset) { delete x.sh; delete x.ln; delete x.lw; delete x.ar; delete x.c; delete x.fw; delete x.fs; delete x.fc; delete x.bc; }
  }
  applyItemsFmt(I, d);
  if (d.all && N.length === 1 && !I.length) {
    cur.st = {sh: shapeOf(n), ln: lineOf(n), lw: widthOf(n), ar: arrowOf(n), fw: weightOf(n), fs: fsizeOf(n)};
    for (const k of Object.values(cur.nodes)) { delete k.sh; delete k.ln; delete k.lw; delete k.ar; delete k.fw; delete k.fs; }
    toast('모든 주제에 적용했어요');
  }
  render(); save(); inspRender();
}
insp.addEventListener('toggle', e => { if (e.target.classList?.contains('fsMore')) fsMoreOpen = e.target.open; }, true);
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
insp.addEventListener('pointerdown', e => { if (!e.target.closest('input,textarea,select')) e.preventDefault(); }); // 글자 고치는 중에도 입력이 끊기지 않게
insp.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.tab) { inspTab = b.dataset.tab; inspPop = null; inspRender(); return; }
  if (b.dataset.th) inspPop = null; // 테마를 고르면 목록 닫음
  if (b.classList.contains('inspx')) { closeInspector(); return; }
  if (b.dataset.th) { setTheme(b.dataset.th); inspRender(); return; }
  if (b.dataset.font) { setFont(b.dataset.font); return; }
  if (b.dataset.deffont) { ls.set('defFont', b.dataset.deffont); toast(`새 지도 기본 글꼴: ${fontOf({font: b.dataset.deffont})[1]}`); inspRender(); return; }
  if (b.dataset.ly) { setLayout(b.dataset.ly); inspRender(); return; }
  if (b.dataset.pop) { inspPop = inspPop === b.dataset.pop ? null : b.dataset.pop; inspRender(); return; } // 색 목록 열고 닫기
  if (b.dataset.fsz) { applyFsz(b.dataset.fsz); return; }
  const d = {...b.dataset};
  if (['c', 'fc', 'bc'].some(k => d[k] !== undefined)) inspPop = null; // 색을 고르면 목록 닫음
  applyFmt(d);
});
// 고르기 칸(크기·굵기·모양·선·글꼴) · 색 직접 고르기
insp.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset?.sel === 'font') { setFont(t.value); return; }
  if (t.dataset?.sel === 'ly') { if (t.value) setLayout(t.value); inspRender(); return; }
  if (['fs', 'fw', 'sh', 'ln', 'lw', 'ar'].includes(t.dataset?.sel) && t.value) { applyFmt({[t.dataset.sel]: t.value}); return; }
  const k = t.dataset?.pick; if (!k || !['c', 'fc', 'bc'].includes(k)) return;
  inspPop = null; applyFmt({[k]: t.value});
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
  strip.innerHTML = '<div class="tsh"><b>지도 스타일로 새 지도 시작</b><span>색과 모양을 고르고 바로 시작하세요</span></div><div class="tsl">'
    + Object.entries(THEMES).map(([k, T]) => `<button data-newth="${k}">${themeThumb(k)}<span>${T.name}</span></button>`).join('') + '</div>';
  $('mapList').before(strip);
  strip.addEventListener('click', async e => {
    const b = e.target.closest('[data-newth]'); if (!b) return;
    const m = newMapObj(); m.th = b.dataset.newth;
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
