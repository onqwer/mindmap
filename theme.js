'use strict';
/* ================= 지도 테마 (v3.0) =================
   유료 마인드맵 앱(MindNode·Xmind·MindMeister)처럼 지도 전체의 색·가지·상자 모양을 한 번에 바꾼다.
   - 지도마다 cur.th 에 저장 (없으면 'fresh' — 예전 지도 보호. v3.16부터 새 지도는 'mind')
   - 사용자가 주제마다 직접 고른 모양·선·색(n.sh, n.ln, n.c)과 지도 전체 기본값(cur.st)이 테마보다 우선
   - app.js 는 window.themePal / themeRoot / themeBase / themeShape / themeLine / taperPath / themeBg / themeOf 를 부른다 */
const THEMES = {
  mind: {name: '모던', desc: '연한 바탕 · 가는 밑줄 가지 · 글자 단계 (새 지도 기본)',
    pal: ['#ff9856', '#4fb3f0', '#4fb8bb', '#f25f6d', '#f2b92c', '#aa48c3', '#45c25c', '#7b7be0'],   // MindNode 계열 8색 (밝은 바탕에서 선이 보이게 조금 진하게)
    root: '#23262d', rootTx: '#ffffff', base: '#ffffff', bg: '#f4f3f8', taper: true, taperK: 1, shape: d => d >= 1 ? 'underline' : null,
    tw: d => d <= 1 ? [6, 3] : d === 2 ? [3, 2.5] : [2.5, 2]},   // [시작 굵기, 끝 굵기] — 끝 굵기 = 밑줄 굵기라 이음매가 매끈
  cvd: {name: '색약 배려', desc: '색을 잘 구별하기 어려워도 가지가 갈리는 8색 (Okabe-Ito) · 모던 모양',   // v3.25 A24
    pal: ['#E69F00', '#0072B2', '#009E73', '#D55E00', '#56B4E9', '#CC79A7', '#9E8A00', '#4D4D4D'],
    root: '#23262d', rootTx: '#ffffff', base: '#ffffff', bg: '#f4f3f8', taper: true, taperK: 1, shape: d => d >= 1 ? 'underline' : null,
    tw: d => d <= 1 ? [6, 3] : d === 2 ? [3, 2.5] : [2.5, 2]},
  fresh: {name: '산뜻한 가지', desc: '흰 중심 카드 · 밑줄 글자 · 굵고 밝은 가지 (예전 기본)',
    pal: ['#f0883e', '#3b8fe5', '#9b6bdf', '#2faf9b', '#e5636b', '#d9a51f', '#4fa9d9', '#5db36a'],   // 밝기·채도를 맞춘 8색 (시스템 색 계열)
    root: '#23262d', rootTx: '#ffffff', base: '#ffffff', bg: '#f4f4f2', taper: true, taperK: 1.45, shape: d => d >= 1 ? 'underline' : null},
  basic: {name: '기본', desc: '깔끔한 상자 · 굵기가 변하는 가지',
    pal: ['#e8590c', '#2f9e44', '#1971c2', '#9c36b5', '#e03131', '#0c8599', '#f08c00', '#5c7cfa'],
    root: '#2b2f36', rootTx: '#ffffff', base: '#ffffff', taper: true},
  organic: {name: '자연스러운 가지', desc: '밑줄 글자 · 굵은 곡선 가지',
    pal: ['#ff6b5b', '#2fb380', '#3f83f8', '#9f67f0', '#f2a23b', '#1fb2c4', '#ec5a9f', '#6f83ff'],
    root: '#23262d', rootTx: '#ffffff', base: '#ffffff', taper: true, taperK: 1.25, shape: d => d >= 1 ? 'underline' : null},
  pastel: {name: '파스텔', desc: '부드러운 색 채움',
    pal: ['#f28b82', '#6cc28f', '#7aa7f5', '#b98af2', '#f5b462', '#5cc8d8', '#f18bb5', '#8f9cf7'],
    root: '#3d405b', rootTx: '#ffffff', base: '#ffffff', taper: true, shape: d => d >= 1 ? 'fill' : null},
  business: {name: '비즈니스', desc: '각진 상자 · 꺾은선',
    pal: ['#1f4e79', '#2e75b6', '#00838f', '#5b6770', '#7b5ea7', '#c55a11', '#2f7d4f', '#8a6d1f'],
    root: '#1b2f4a', rootTx: '#ffffff', base: '#ffffff', taper: false, shape: d => d >= 1 ? 'rect' : null, line: () => 'elbow'},
  dark: {name: '다크', desc: '어두운 배경 · 밝은 가지',
    pal: ['#f2945f', '#5cc98a', '#6aaee8', '#c38be8', '#f0b45a', '#4cc3d0', '#ef85ad', '#939ff0'], // v3.16 채도 낮춤(M-64)
    root: '#2c2c2e', rootTx: '#f2f2f7', base: '#1f2228', bg: '#16181c', taper: true, dark: true}, // v3.16 중심 카드도 어둡게(M-62)
  paper: {name: '노트', desc: '줄 노트 · 잉크 색',
    pal: ['#b5533c', '#4a7b58', '#365f94', '#77548c', '#a87a24', '#357f81', '#a64d6f', '#55608f'],
    root: '#2f2a24', rootTx: '#fbf7ec', base: '#fffdf6', bg: '#fbf7ec', taper: true, shape: d => d >= 2 ? 'underline' : null},
};
const themeOf = m => THEMES[m?.th] || THEMES.fresh;
const TH = () => themeOf(cur);
window.themeOf = themeOf;
window.themePal = () => TH().pal;
window.themeRoot = () => TH().dark ? TH().root : '#1b1d21'; // 미니맵·가지 계산용(테두리 색)
window.themeBase = () => TH().base;
window.themeBg = () => TH().bg || '#ffffff';
window.themeShape = n => { const f = TH().shape; return f ? f(INF.get(n.id)?.d ?? 1) : null; };
window.themeLine = n => TH().line?.(n) || null;

/* 곡선 가지를 굵기가 변하는 채운 도형으로 (부모 쪽 굵게 → 자식 쪽 가늘게) */
window.taperPath = (n, w, d) => {
  const T = TH(); if (!T.taper || lineOf(n) !== 'curve' || arrowOf(n) !== 'none' || widthOf(n) !== 'auto') return null;
  const v = (d.match(/-?\d+(?:\.\d+)?/g) || []).map(Number); if (v.length !== 8 || !/C/.test(d)) return null;
  const [x0, y0, cx1, cy1, cx2, cy2, x3, y3] = v, k = T.taperK || 1;
  const tw = widthOf(n) === 'auto' && T.tw ? T.tw(INF.get(n.id)?.d ?? 1) : null;
  const w0 = tw ? tw[0] : w * 1.75 * k, w1 = tw ? tw[1] : Math.max(1.3, w * 0.7 * k), N = 22, L = [], Rt = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, u = 1 - t;
    const x = u * u * u * x0 + 3 * u * u * t * cx1 + 3 * u * t * t * cx2 + t * t * t * x3;
    const y = u * u * u * y0 + 3 * u * u * t * cy1 + 3 * u * t * t * cy2 + t * t * t * y3;
    let dx = 3 * u * u * (cx1 - x0) + 6 * u * t * (cx2 - cx1) + 3 * t * t * (x3 - cx2);
    let dy = 3 * u * u * (cy1 - y0) + 6 * u * t * (cy2 - cy1) + 3 * t * t * (y3 - cy2);
    const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
    const e = t * t * (3 - 2 * t), hw = (w0 + (w1 - w0) * e) / 2; // 부드럽게 가늘어짐
    L.push([x - dy * hw, y + dx * hw]); Rt.push([x + dy * hw, y - dx * hw]);
  }
  const f = r1, pts = L.concat(Rt.reverse());
  return 'M' + pts.map(p => f(p[0]) + ' ' + f(p[1])).join('L') + 'Z';
};

/* 테마를 화면에 적용 (편집기 class + 뿌리 색 변수) */
function applyThemeUI() {
  const ed = $('editor'), T = TH(), key = THEMES[cur?.th] ? cur.th : 'fresh';
  for (const k of Object.keys(THEMES)) ed.classList.toggle('th-' + k, k === key);
  const ol = !T.dark; // 밝은 테마: 중심 주제는 흰 바탕·검은 테두리·검은 글씨가 기본 (색을 고르면 그 색으로 채움)
  ed.style.setProperty('--root', ol ? (T.base || '#ffffff') : T.root); ed.style.setProperty('--rootTx', ol ? '#1b1d21' : T.rootTx); ed.style.setProperty('--rootBd', ol ? '#1b1d21' : T.root);
  ed.style.setProperty('--rootFillTx', ol ? '#ffffff' : T.rootTx); // '색만 채움' 중심 주제의 글자색
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', !ed.hidden && T.bg ? T.bg : '#f6f5f1');
}
{
  const _render = render;
  render = function () { if (cur) applyThemeUI(); _render(); };
  window.addEventListener('hashchange', () => setTimeout(() => { if (!cur) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#f6f5f1'); }, 0));
}
function setTheme(k) {
  if (!cur || !THEMES[k] || (cur.th || 'fresh') === k) return;
  mark(); cur.th = k; render(); save();
  toast(`테마: ${THEMES[k].name}`);
  if (!$('styleFly').hidden) renderStyleFly(); // 열린 창의 선택 표시 갱신
}

/* 테마 고르기: '모양' 창 맨 위 + 명령 팔레트 + 더보기 메뉴 */
const themeThumb = k => {
  const T = THEMES[k], bg = T.bg || '#fbfbf9', c = T.pal, sh = T.shape?.(1), ln = T.line ? 'elbow' : 'curve';
  const kid = (y, col) => {
    const path = ln === 'elbow' ? `M30 26H40V${y}H50` : `M30 26C40 26 40 ${y} 50 ${y}`;
    const box = sh === 'underline' ? `<path d="M50 ${y + 4}H70" stroke="${col}" stroke-width="2"/>`
      : `<rect x="50" y="${y - 5}" width="20" height="10" rx="${sh === 'rect' ? 1 : 3}" fill="${sh === 'fill' ? mixHex(col, T.base, .35) : mixHex(col, T.base, .12)}" stroke="${sh === 'fill' ? 'none' : col}" stroke-width="1.2"/>`;
    return `<path d="${path}" fill="none" stroke="${col}" stroke-width="${T.taper ? 2.6 : 1.6}" stroke-linecap="round"/>${box}`;
  };
  return `<svg viewBox="0 0 78 52"><rect width="78" height="52" rx="6" fill="${bg}"/>${kid(12, c[0])}${kid(26, c[1])}${kid(40, c[2])}<rect x="6" y="19" width="26" height="14" rx="6" fill="${T.dark ? T.root : (T.base || '#fff')}"${T.dark ? '' : ' stroke="#1b1d21" stroke-width="1.6"'}/></svg>`;
};
const themeHTML = () => '<h4>지도 스타일</h4><div class="thopts">' + Object.entries(THEMES).map(([k, T]) =>
  `<button data-th="${k}" class="${(cur?.th || 'fresh') === k ? 'on' : ''}" title="${T.desc}">${themeThumb(k)}<span>${T.name}</span></button>`).join('') + '</div>';
{
  const _rs = renderStyleFly;
  renderStyleFly = function () {
    if (!cur?.nodes[sel]) { $('styleFly').innerHTML = themeHTML(); return; } // 테마만 고르는 창
    _rs(); $('styleFly').insertAdjacentHTML('afterbegin', themeHTML());
  };
  $('styleFly').addEventListener('click', e => { const b = e.target.closest('[data-th]'); if (b) { e.stopPropagation(); setTheme(b.dataset.th); } }, true);
  // 더보기 메뉴에서 바로 고르는 테마 창 (주제를 고르지 않아도)
  const b = document.createElement('button'); b.id = 'mTheme'; b.textContent = '지도 스타일 바꾸기';
  b.onclick = () => { $('moreMenu').hidden = true; window.openInspector?.('map'); }; // 서식 패널(ui.js)의 지도 탭
  $('mRename').after(b);
  for (const [k, T] of Object.entries(THEMES)) COMMANDS.push([`지도 스타일: ${T.name}`, '', `테마 색 디자인 스타일 ${T.desc}`, () => setTheme(k), () => !!cur]);
}
