'use strict';
/* ================= 디자인 버전 (v3.25) =================
   시안(휴대폰·태블릿·PC·어두운·색약 친화)을 이 기기에서 골라 쓴다. ls 'designVer', 기본 'now' = 지금 디자인 그대로.
   지도 데이터(cur, 저장된 지도)는 건드리지 않는다: body.dv-* 클래스의 CSS와 화면 표시용 가지 색만 바뀐다.
   어두운 시안만 메뉴 바탕(ls 'uiMode')을 '어둡게'로 바꾸고, 다른 버전으로 돌아가면 예전 값으로 되돌린다. */
{
const DV = [   // v3.82 2단계: 46개 → 7개 (디자인 에이전트 결정, _design_refs/앱테마_7개_결정_2026-12-21.md). 강조색만 다른 것은 메뉴 강조색으로 직접 만들 수 있어 표면이 다른 것만 남김
  ['now', '기본', '따뜻한 흰 바탕 · 흐림 막대 · 메뉴 바탕 직접 선택', '밝게'],
  ['paper', '종이', '연한 종이색 바탕 · 갈색 강조', '밝게'],
  ['lagoon', '물빛', '맑은 물빛 바탕 · 청록 강조', '밝게'],
  ['dark', '밤', '중립 검정 · 강조는 메뉴 강조색 그대로', '어둡게'],
  ['navy', '남색 밤', '남색 바탕 · 밝은 파랑 강조', '어둡게'],
  ['mocha', '모카 밤', '짙은 갈색 바탕 · 캐러멜 강조', '어둡게'],
  ['hc', '고대비', '흰 바탕 · 검은 테두리 · 굵은 선택 표시', '보기 쉽게'],
];
/* v3.40 세부 옵션: 디자인 버전과 따로 이 기기에 저장 (ls 'dvOpt'), body.do-<키>-<값> */
const OPTS = [
  ['rail', '도구 막대 자리', [['left', '왼쪽 세로'], ['top', '위 가로'], ['bottom', '아래 가로(휴대폰 한 손)']], 'left'],   // v3.82 예전 태블릿·휴대폰 시안의 배치
  ['cvd', '가지 색', [['normal', '보통'], ['cvd', '색약 친화']], 'normal'],   // v3.82 예전 색약 친화 시안 (어느 테마와도 함께)
  ['size', '단추·글자 크기', [['s', '작게'], ['m', '보통'], ['l', '크게']], 'm'],
  ['bar', '막대 모양', [['blur', '흐림'], ['solid', '불투명'], ['line', '테두리']], 'blur'],
  ['corner', '모서리', [['round', '둥글게'], ['soft', '덜 둥글게'], ['square', '각지게']], 'round'],
  ['dens', '간격', [['normal', '보통'], ['tight', '촘촘하게']], 'normal'],
  ['font', '메뉴 글꼴', [['sys', '기본'], ['round', '둥글게'], ['serif', '명조']], 'sys'],
  ['motion', '움직임', [['on', '보통'], ['off', '줄이기']], 'on'],
  ['shadow', '그림자', [['normal', '보통'], ['none', '없음'], ['deep', '진하게']], 'normal'],
  ['label', '도구 이름', [['show', '보이기'], ['hide', '숨기기']], 'show'],
  ['selmark', '선택 표시', [['normal', '보통'], ['bold', '굵게'], ['glow', '빛나게']], 'normal'],
  ['card', '홈 썸네일 크기', [['s', '작게'], ['m', '보통'], ['l', '크게']], 'm'],
  ['grid', '지도 바탕 무늬', [['auto', '지도 따라'], ['dot', '점'], ['line', '모눈'], ['none', '없음']], 'auto'],
  ['dlg', '대화창 위치', [['center', '가운데'], ['sheet', '아래에서 올라오게']], 'center'],
  ['toast', '알림 위치', [['top', '위'], ['bottom', '아래']], 'top'],
  ['txtw', '메뉴 글자 굵기', [['normal', '보통'], ['bold', '굵게']], 'normal'],
  ['sb', '스크롤 막대', [['normal', '보통'], ['thin', '얇게'], ['hide', '숨기기']], 'normal'],
  ['stg', '지도 바탕 색', [['auto', '지도 따라'], ['white', '흰색'], ['warm', '종이색'], ['cool', '차가운 회색']], 'auto'],
  ['hbg', '홈 화면 바탕', [['auto', '시안 따라'], ['white', '흰색'], ['grad', '그러데이션']], 'auto'],
  ['bd', '대화창 뒤 배경', [['normal', '보통'], ['blur', '흐리게'], ['clear', '투명하게']], 'normal'],
  ['ttl', '홈 제목 크기', [['normal', '보통'], ['small', '작게'], ['large', '크게']], 'normal'],
  ['thr', '썸네일 모서리', [['normal', '보통'], ['square', '각지게'], ['round', '더 둥글게']], 'normal'],
  ['hw', '홈 화면 너비', [['wide', '넓게'], ['narrow', '가운데로 좁게']], 'wide'],
  ['hbt', '홈 위 단추 모양', [['auto', '시안 따라'], ['pill', '알약'], ['text', '글자만']], 'auto'],
  ['nbt', '새 마인드맵 단추', [['fill', '채움'], ['outline', '테두리만']], 'fill'],
  ['gch', '구글 동기화 표시', [['show', '보이기'], ['hide', '숨기기']], 'show'],
  ['bkn', '백업 알림 띠', [['normal', '보통'], ['compact', '작게']], 'normal'],
  ['cim', '썸네일 아래 날짜·주제 수', [['show', '보이기'], ['hide', '숨기기']], 'show'],
  ['cbd', '썸네일 테두리', [['none', '없음'], ['line', '선']], 'none'],
  ['cgp', '썸네일 사이 간격', [['normal', '보통'], ['tight', '좁게'], ['wide', '넓게']], 'normal'],
  ['fch', '폴더 단추 모양', [['pill', '알약'], ['square', '네모']], 'pill'],
  ['cnw', '썸네일 이름 굵기', [['bold', '굵게'], ['normal', '보통']], 'bold'],
  ['htw', '홈 제목 굵기', [['bold', '굵게'], ['light', '가늘게']], 'bold'],
  ['lbk', '휴지통·마지막 백업 줄', [['right', '오른쪽'], ['left', '왼쪽']], 'right'],
  ['hbsh', '홈 위 단추 그림자', [['soft', '보통'], ['none', '없음']], 'soft'],
  ['htop', '홈 맨 위 여백', [['normal', '보통'], ['tight', '좁게']], 'normal'],
  ['fcw', '폴더 단추 글자', [['bold', '굵게'], ['normal', '보통']], 'bold'],
  ['lbks', '휴지통·마지막 백업 줄 글자', [['normal', '보통'], ['small', '작게']], 'normal'],
  ['nmw', '새 마인드맵 단추 글자', [['bold', '굵게'], ['normal', '보통']], 'bold'],
  ['hbw', '홈 위 단추 글자', [['bold', '굵게'], ['normal', '보통']], 'bold'],
  ['hmb', '홈 화면 추가 안내·저장 공간', [['off', '숨기기'], ['on', '보이기']], 'off'],   // v3.76 시안 C6
  ['qa1', '주제 옆 ＋ 단추', [['multi', '방향마다'], ['one', '하나만(자리 미리보기)']], 'multi'],   // v3.79 최종 24번
  ['cpop', '색 고르기 창', [['now', '지금처럼'], ['rich', '지금 색·최근 색·이 지도 색 함께']], 'now'],   // v3.79 최종 22번
  ['lay2', '자동 정렬 방식', [['now', '지금처럼'], ['calm', '옮긴 주제 기억·쓰는 동안 멈춤']], 'now'],   // v3.79 최종 27·20번
];
const FUNC_OPTS = new Set(['gch', 'bkn', 'hmb', 'qa1', 'cpop', 'lay2']);   // v3.81 디자인과 상관없는 기능 옵션 (창에서 따로 묶어 보임)
{ // v3.81 옮기기: 예전 세부 옵션 '강조 색'(앱 테마에 덮여 대부분 안 먹던 것)은 메뉴 강조색 하나로 합침
  const o = ls.get('dvOpt'), A = {blue: '#3366ff', green: '#2b8a3e', orange: '#e8590c', pink: '#d6336c'};   // 메뉴 강조색 목록의 가장 가까운 색
  if (o && A[o.accent]) { ls.set('uiAcc', A[o.accent]); ls.set('uiAccOv', true); }
  if (o && 'accent' in o) { delete o.accent; ls.set('dvOpt', o); }
  // 예전에는 어두운 시안이 메뉴 바탕을 '다크'로 덮어쓰고 원래 값을 맡겨 뒀음 → 원래 값으로 돌려놓음 (이제는 앱 테마가 직접 정함)
  if (ls.get('dvPrevUiMode') != null) { ls.set('uiMode', ls.get('dvPrevUiMode')); ls.set('dvPrevUiMode', null); }
  // v3.82 앱 테마 46개 → 7개: 없어진 테마는 표면이 가장 가까운 테마로 (세부 옵션은 지금 값이 기본값일 때만 바꿈)
  const MAP = {mono: 'now', stone: 'now', cream: 'now', pine: 'now', sage: 'now', cherry: 'now', mist: 'now', rose: 'now', berry: 'now', lav: 'now', glass: 'now', phone: 'now', tablet: 'now', pc: 'now', cvd: 'now',
    barley: 'paper', sand: 'paper', walnut: 'paper', terra: 'paper', amber: 'paper', peach: 'paper', matcha: 'paper', sunset: 'paper', coral: 'paper', lemon: 'paper',
    ocean: 'lagoon', mint: 'lagoon', ice: 'lagoon', slate: 'lagoon', sky: 'lagoon', denim: 'lagoon',
    ink: 'dark', aurora: 'dark', neon: 'dark', plum: 'dark', forest: 'dark', lilac: 'navy', ember: 'mocha', olive: 'mocha'};
  const OPTX = {phone: {rail: 'bottom'}, tablet: {rail: 'top'}, pc: {bar: 'line', corner: 'soft'}, cvd: {cvd: 'cvd', selmark: 'bold'}};
  const dv0 = ls.get('designVer');
  if (MAP[dv0]) {
    const DEF = {rail: 'left', size: 'm', bar: 'blur', corner: 'round', cvd: 'normal', selmark: 'normal'}, oo = ls.get('dvOpt') || {};
    for (const [k, v] of Object.entries(OPTX[dv0] || {})) if ((oo[k] || DEF[k]) === DEF[k]) oo[k] = v;
    if (MAP[dv0] === 'now' && !['phone', 'tablet', 'pc', 'cvd'].includes(dv0) && (ls.get('uiMode') || 'system') === 'system') ls.set('uiMode', 'light');   // 예전엔 밝게 고정이던 테마 → 갑자기 어두워지지 않게
    if (dv0 === 'cvd' && !ls.get('uiAccOv')) { ls.set('uiAcc', '#3366ff'); ls.set('uiAccOv', true); }   // 색약 친화의 파랑 강조 유지
    ls.set('dvOpt', oo); ls.set('designVer', MAP[dv0]);
  }
}
const dvOpt = () => { const o = ls.get('dvOpt') || {}; const r = {}; for (const [k, , vals, def] of OPTS) r[k] = vals.some(v => v[0] === o[k]) ? o[k] : def; return r; };
function applyOpt() {
  const o = dvOpt();
  for (const [k, , vals] of OPTS) for (const [v] of vals) document.body.classList.toggle(`do-${k}-${v}`, o[k] === v);
}
function setOpt(k, v) { const o = dvOpt(); o[k] = v; ls.set('dvOpt', o); applyOpt(); dlgPaint(); window.dispatchEvent(new Event('resize')); }
const optRow = o => ([k, n, vals]) => `<div class="dvOrow"><span>${n}</span><div class="dvSeg" role="radiogroup" aria-label="${n}">${vals.map(([v, l]) => `<button data-dok="${k}" data-dov="${v}" role="radio" aria-checked="${o[k] === v}" class="${o[k] === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>`;
const optHTML = () => { const o = dvOpt(); return '<div class="dvOpts"><h4>세부 옵션 <small>(이 기기 · 고른 값은 앱 테마보다 항상 앞서요)</small></h4>' + OPTS.filter(x => !FUNC_OPTS.has(x[0])).map(optRow(o)).join('')
  + '<h4>기능 <small>(디자인과 상관없음)</small></h4>' + OPTS.filter(x => FUNC_OPTS.has(x[0])).map(optRow(o)).join('')
  + '<button class="dvReset" data-doreset>세부 옵션 처음대로</button></div>'; };
const OKABE = ['#E69F00', '#0072B2', '#009E73', '#D55E00', '#CC79A7', '#56B4E9', '#B8A400', '#7A7A7A'];
const dvCur = () => DV.some(d => d[0] === ls.get('designVer')) ? ls.get('designVer') : 'now';
window.designVer = dvCur;

/* 색약 친화: 가지 색은 그릴 때마다 themePal()에서 가져오므로 표시만 바뀌고 저장된 지도는 그대로 */
{ const _p = window.themePal; window.themePal = function () { return dvOpt().cvd === 'cvd' ? OKABE : _p(); }; }

const DARKS = new Set(['dark', 'navy', 'mocha']); // 메뉴 바탕을 어둡게 쓰는 버전 (남색 밤 시안은 어두운 시안 위에 남색만 덧칠)
const FREE_UI = new Set(['now']);   // 색을 정하지 않는 앱 테마: 메뉴 바탕은 사용자가 고름
window.dvUiDark = () => { const k = dvCur(); return FREE_UI.has(k) ? null : DARKS.has(k); };
function applyDV() {
  const k = dvCur();
  for (const d of DV) document.body.classList.toggle('dv-' + d[0], d[0] === k);
  if (k === 'navy' || k === 'mocha') document.body.classList.add('dv-dark');
}
function setDV(k, quiet) {
  if (!DV.some(d => d[0] === k)) return;
  const was = dvCur();
  ls.set('designVer', k);
  applyDV(); window.applyUI?.();
  if (cur && !$('editor').hidden) render();
  if (!quiet) toast('디자인: ' + DV.find(d => d[0] === k)[1]);
  dlgPaint();
}
window.setDesignVer = setDV;

const pv = k => `<span class="dvpv dvpv-${k}"><i class="a"></i><i class="b"></i><i class="c"></i><i class="d"></i></span>`;
const pickHTML = () => ['밝게', '어둡게', '보기 쉽게'].map(g => `<div class="dvGrp">${g}</div><div class="dvPick" role="radiogroup" aria-label="앱 테마 ${g}">` + DV.filter(d => d[3] === g).map(([k, n, s]) =>
  `<button data-dvk="${k}" role="radio" aria-checked="${dvCur() === k}" class="${dvCur() === k ? 'on' : ''}">${pv(k)}<b>${n}</b><small>${s}</small></button>`).join('') + '</div>').join('');

/* 1) 서식 패널 > 지도 탭 */
{ const _m = inspMapHTML; inspMapHTML = function () { return _m() + '<div class="rgrp dvgrp"><h5>앱 테마 <small>(디자인 버전 · 이 기기 · 모든 지도)</small></h5>' + pickHTML() + '</div>'; }; }
$('insp').addEventListener('click', e => {
  const b = e.target.closest('[data-dvk]'); if (!b) return;
  e.stopImmediatePropagation(); setDV(b.dataset.dvk); window.openInspector?.('map');
}, true);

/* 2) 고르는 창 (홈 화면 단추 · 더 보기 메뉴 · 명령) */
const dlg = document.createElement('dialog'); dlg.id = 'dvDlg';
dlg.innerHTML = '<h3>앱 테마</h3><p class="dvsub">이 기기에서 쓰는 앱 화면(메뉴·홈·대화창)의 바탕을 골라요. 강조색만 바꾸고 싶으면 서식 패널의 메뉴 강조색을 쓰세요. 직접 고른 메뉴 강조색·메뉴 모양·세부 옵션은 테마를 바꿔도 그대로예요. 지도 내용과 지도 스타일 \'다크\'·\'노트\'의 바탕은 바뀌지 않아요.</p><div class="dvbody"></div><div class="dvfoot"><button class="pri" data-dvclose>닫기</button></div>';
document.body.appendChild(dlg);
function dlgPaint() { if (dlg.open) dlg.querySelector('.dvbody').innerHTML = pickHTML() + optHTML(); }
function openDV() { $('moreMenu') && ($('moreMenu').hidden = true); dlg.showModal(); dlgPaint(); }
window.openDesignVer = openDV;
dlg.addEventListener('click', e => {
  if (e.target === dlg || e.target.closest('[data-dvclose]')) { dlg.close(); return; }
  const b = e.target.closest('[data-dvk]'); if (b) setDV(b.dataset.dvk);
  const o = e.target.closest('[data-dok]'); if (o) setOpt(o.dataset.dok, o.dataset.dov);
  if (e.target.closest('[data-doreset]')) { ls.set('dvOpt', null); applyOpt(); dlgPaint(); toast('세부 옵션을 처음대로 돌렸어요'); }
});
{ const hb = document.createElement('button'); hb.id = 'dvHome'; hb.textContent = '디자인'; hb.title = '앱 테마 고르기';
  $('importBtn')?.before(hb); hb.addEventListener('click', openDV); }
{ const mb = document.createElement('button'); mb.id = 'mDesign'; mb.textContent = '앱 테마 바꾸기';
  const after = $('mTheme') || $('mRename'); after ? after.after(mb) : $('moreMenu')?.prepend(mb);
  mb.addEventListener('click', openDV);
  // 더 보기 메뉴는 DOMContentLoaded 때 묶음으로 다시 짜이므로(power.js), 그 뒤에 '지도 테마 바꾸기' 바로 아래로 옮기고 아이콘을 단다
  document.addEventListener('DOMContentLoaded', () => {
    const t = $('mTheme'); if (t && t.parentElement !== mb.parentElement) t.after(mb);
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.9' stroke-linecap='round' stroke-linejoin='round'><rect x='3' y='4' width='18' height='16' rx='2'/><path d='M3 9h18M9 9v11'/></svg>`;
    mb.dataset.ic = 'design'; mb.style.setProperty('--ic', `url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
  }); }
COMMANDS.push(['앱 테마 고르기', '', '디자인 시안 버전 모양 design', openDV]);
for (const [k, n, vals] of OPTS) for (const [v, l] of vals) COMMANDS.push([`디자인 옵션: ${n} ${l}`, '', '디자인 옵션 크기 색 막대 모서리 간격 글꼴 움직임 그림자 도구 이름 선택 표시 썸네일 카드 바탕 무늬 모눈 격자 대화창 위치 시트 알림 토스트 글자 굵기 굵게 스크롤 막대 바탕 색 흰색 종이색 홈 화면 그러데이션 크림 대화창 배경 흐리게 투명 먹 제목 베리 썸네일 모서리 노을 너비 좁게 호박 단추 알약 글자만 숯불 새 마인드맵 채움 테두리 데님 구글 동기화 표시 숨기기 말차 백업 알림 띠 작게 테라코타 썸네일 날짜 오로라 테두리 선 돌 사이 간격 넓게 좁게 네온 폴더 네모 얼음 이름 굵기 올리브 제목 라군 휴지통 백업 줄 안개 그림자 라일락 여백 보리 폴더글자 솔잎 백업글자 체리 새단추글자 호두 홈단추글자', () => setOpt(k, v)]);
for (const [k, n] of DV) COMMANDS.push([`디자인: ${n}`, '', '디자인 시안 버전 모양 design', () => setDV(k)]);

/* 3) 모양 */
const st = document.createElement('style'); st.id = 'dvStyle';
st.textContent = `
#dvHome{display:inline-flex;align-items:center;gap:6px}
#dvDlg{border:0;border-radius:20px;padding:20px;width:min(560px,calc(100vw - 24px));max-height:min(88vh,760px);box-shadow:0 12px 40px #0004;box-sizing:border-box;overflow:auto}
#dvDlg::backdrop{background:#0004}
#dvDlg h3{margin:0 0 4px;font-size:18px}
#dvDlg .dvsub{margin:0 0 14px;color:var(--mut);font-size:13.5px;line-height:1.45}
#dvDlg .dvfoot{display:flex;justify-content:flex-end;margin-top:14px}
#dvDlg .dvfoot button{min-height:40px;padding:0 18px;border-radius:12px;border:0;background:var(--blue);color:var(--blue-ink,#fff);font-weight:600}
.dvPick{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.dvgrp .dvPick{grid-template-columns:1fr 1fr;gap:8px}
.dvPick button{display:flex;flex-direction:column;align-items:flex-start;gap:3px;padding:8px 8px 10px;border:1px solid var(--line);border-radius:14px;background:#fff;text-align:left;color:var(--ink);min-height:0}
.dvPick button.on{border-color:var(--blue);box-shadow:inset 0 0 0 1.5px var(--blue);background:var(--blue-soft)}
.dvPick b{font-size:13.5px;font-weight:600}
.dvPick small{font-size:11.5px;color:var(--mut);line-height:1.35;white-space:normal}
.dvpv{position:relative;display:block;width:100%;height:64px;border-radius:10px;background:#F3F2F7;overflow:hidden;margin-bottom:4px}
.dvpv i{position:absolute;display:block;background:#fff;border-radius:6px;box-shadow:0 1px 3px rgba(0,0,0,.1)}
.dvpv .a{left:6px;top:6px;width:24%;height:9px}.dvpv .b{right:6px;top:6px;width:22%;height:9px}
.dvpv .c{left:32%;right:32%;top:6px;width:auto;height:9px}.dvpv .d{left:42%;top:30px;width:22%;height:10px;background:#5A55D6}
.dvpv-dark{background:#121216}.dvpv-dark i{background:#24242C;box-shadow:none}.dvpv-dark .d{background:#8E8AF0}
body.ui-dark #dvDlg{background:#24242C;color:#ECECF1}
body.ui-dark .dvPick button{background:#2c2c34;border-color:#3a3a44;color:#ECECF1}
body.ui-dark .dvPick button.on{background:var(--blue-soft);border-color:var(--blue)}

/* --- 시안 공통 (휴대폰·태블릿·PC): 시안 색 --- */

/* --- 휴대폰 시안: 도구 막대를 아래 가운데에 가로로, 도구 이름 보이게 --- */
body.do-rail-bottom #rail:not(.moved){flex-direction:row;align-items:center;left:50%;right:auto;top:auto;bottom:calc(env(safe-area-inset-bottom) + 12px);transform:translateX(-50%);max-height:none;max-width:calc(100% - 24px);overflow-x:auto;overflow-y:hidden;border-radius:22px;padding:4px 6px;box-shadow:0 4px 16px rgba(0,0,0,.08)}
body.do-rail-bottom #rail:not(.moved)>button:not(.grip){width:56px;min-height:50px;font-size:11px!important;gap:2px;flex:none}
body.do-rail-bottom #rail:not(.moved)>button:not(.grip) svg{width:22px;height:22px}
body.do-rail-bottom #rail:not(.moved) hr{border-top:0;border-left:1px solid var(--line2);margin:8px 3px;align-self:stretch}
body.do-rail-bottom #rail:not(.moved)>:is(.orient,.rszb,[data-xtool="cust"],[data-xtool="fold"]){display:none}
body.do-rail-bottom #nodeBar{bottom:calc(env(safe-area-inset-bottom) + 80px)}

/* --- 태블릿 시안: 가로 화면은 위 가운데, 세로 화면은 아래 가운데에 큰 도구 막대 --- */
body.do-rail-top #rail:not(.moved){flex-direction:row;align-items:center;left:50%;right:auto;top:calc(env(safe-area-inset-top) + 64px);bottom:auto;transform:translateX(-50%);max-height:none;max-width:calc(100% - 24px);overflow-x:auto;overflow-y:hidden;border-radius:24px;padding:5px 8px;box-shadow:0 4px 16px rgba(0,0,0,.08)}
body.do-rail-top #rail:not(.moved)>button:not(.grip){width:62px;min-height:56px;font-size:11.5px!important;gap:3px;flex:none}
body.do-rail-top #rail:not(.moved)>button:not(.grip) svg{width:24px;height:24px}
body.do-rail-top #rail:not(.moved) hr{border-top:0;border-left:1px solid var(--line2);margin:10px 4px;align-self:stretch}
body.do-rail-top #rail:not(.moved)>:is(.orient,.rszb,[data-xtool="cust"],[data-xtool="fold"]){display:none}

/* --- PC 시안: 왼쪽 세로 도구 막대, 흐림 대신 또렷한 테두리, 작은 둥글기 --- */

/* --- 어두운 시안: 시안의 어두운 색(바탕 #121216, 면 #24242C, 글자 #ECECF1) --- */
body.dv-dark{--ink:#ECECF1;--mut:#A6A6B0;--line:#33333C;--line2:#2B2B33}
body.dv-dark #home{background:#121216!important;color:#ECECF1}
body.dv-dark #home :is(.hbar button:not(.pri),.gchip){background:#24242C;color:#ECECF1;border-color:#33333C}
body.dv-dark #mapList .cprev{background:#24242C;box-shadow:0 0 0 1px #33333C}
body.dv-dark #mapList :is(.cinfo,.cinfo *){color:#ECECF1}
body.dv-dark .hsub{color:#A6A6B0}
body.dv-dark :is(.island,#rail,.subbar,#zoomBar,#brPill,#penDock,.ui2fly,.menu,#insp){background:rgba(36,36,44,.94)!important;color:#ECECF1}
body.dv-dark :is(dialog){background:#24242C;color:#ECECF1}

/* --- 색약 친화 시안: 파랑(#0072B2) 강조, 선택 표시를 굵게 --- */
body.do-cvd-cvd .node.sel,body.do-cvd-cvd .node.selected{outline:3px solid var(--blue)!important;outline-offset:3px}
body.do-cvd-cvd :is(.island,#rail,.subbar,#zoomBar,#brPill) button.on{box-shadow:inset 0 0 0 2px var(--blue)!important}

/* v3.82 남색 밤: 주 단추 글자 대비 2.4 → 7.5 (흰 글자가 밝은 파랑 위) */
body.dv-navy :is(button.pri,.pri){color:#0f1729}
.dvGrp{margin:12px 0 6px;font-size:13px;font-weight:600;color:var(--mut)}
.dvGrp:first-child{margin-top:0}`;
st.textContent += `
/* --- v3.40 세부 옵션 창 --- */
#dvDlg .dvOpts{margin-top:16px;border-top:1px solid #0000001a;padding-top:12px}
#dvDlg .dvOpts h4{margin:0 0 8px;font-size:15px}#dvDlg .dvOpts h4 small{font-weight:400;opacity:.6;font-size:12px}
#dvDlg .dvOrow{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:6px 0;flex-wrap:wrap}
#dvDlg .dvOrow>span{font-size:14px}
#dvDlg .dvSeg{display:inline-flex;background:#0000000d;border-radius:10px;padding:2px;gap:2px;flex-wrap:wrap}
#dvDlg .dvSeg button{border:0;background:none;border-radius:8px;min-height:32px;padding:0 10px;font-size:13px}
#dvDlg .dvSeg button.on{background:#fff;box-shadow:0 1px 3px #0002;font-weight:600;color:var(--blue)}
#dvDlg .dvReset{margin-top:8px;background:none;border:0;color:var(--blue);padding:4px 0}
body.ui-dark #dvDlg .dvSeg{background:#ffffff14}body.ui-dark #dvDlg .dvSeg button.on{background:#3a3a3c}

/* 크기 */
body.do-size-s :is(.island,#rail,.subbar,#zoomBar,#brPill,#penDock,.menu,#ftTool){zoom:.88}
body.do-size-l :is(.island,#rail,.subbar,#zoomBar,#brPill,#penDock,.menu,#ftTool){zoom:1.15}
body.do-size-l #home{font-size:17px}
/* 강조 색 (보라가 기본) */
body.do-accent-blue{--blue:#1c62d6;--blue-soft:#e3ecfc}
body.do-accent-green{--blue:#2b8a3e;--blue-soft:#e3f4e7}
body.do-accent-orange{--blue:#d9480f;--blue-soft:#fdeadf}
body.do-accent-pink{--blue:#c2255c;--blue-soft:#fbe4ec}
body.ui-dark:is(.do-accent-blue,.do-accent-green,.do-accent-orange,.do-accent-pink){--blue-soft:#ffffff1a}
/* 막대 모양 */
body.do-bar-solid :is(.island,#rail,.subbar,#zoomBar,#brPill,#penDock,.menu){-webkit-backdrop-filter:none!important;backdrop-filter:none!important;background:#fff!important}
body.ui-dark.do-bar-solid :is(.island,#rail,.subbar,#zoomBar,#brPill,#penDock,.menu){background:#2c2c2e!important}
body.do-bar-line :is(.island,#rail,.subbar,#zoomBar,#brPill,#penDock,.menu){box-shadow:none!important;border:1.5px solid #00000033!important}
body.ui-dark.do-bar-line :is(.island,#rail,.subbar,#zoomBar,#brPill,#penDock,.menu){border-color:#ffffff40!important}
/* 모서리 */
body.do-corner-soft :is(.island,#rail,.subbar,#zoomBar,#brPill,#penDock,.menu,dialog){border-radius:10px!important}
body.do-corner-square :is(.island,#rail,.subbar,#zoomBar,#brPill,#penDock,.menu,dialog){border-radius:4px!important}
body.do-corner-square :is(.island,#rail,.subbar,#zoomBar,#brPill,#penDock,.menu,dialog) button{border-radius:3px!important}
/* 간격 */
body.do-dens-tight :is(.island,#rail,.subbar,#zoomBar,#brPill,#penDock){padding:2px!important;gap:0!important}
body.do-dens-tight #rail button{min-height:36px!important;padding-top:2px!important;padding-bottom:2px!important}
body.do-dens-tight #mapList{gap:8px!important}

/* --- v3.40 종이 시안 --- */
body.dv-paper{--bg:#f4eee2;--blue:#8a5a2b;--blue-soft:#efe3d0}
body.dv-paper #stage{background-color:#f6f1e6!important;background-image:radial-gradient(circle,#ddd2bd 1.1px,transparent 1.3px)!important}
body.dv-paper :is(.island,#rail,.subbar,#zoomBar,#brPill,#penDock,.menu){background:#fffaf0!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;border:1px solid #e3d7c2!important;box-shadow:0 1px 2px #6b4a2a1a!important}
body.dv-paper #home{background:#f4eee2}
/* --- v3.40 고대비 시안 --- */
body.dv-hc{--blue:#0040dd;--blue-soft:#dfe7ff;--ink:#000}
body.dv-hc :is(.island,#rail,.subbar,#zoomBar,#brPill,#penDock,.menu){background:#fff!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;border:2px solid #000!important;box-shadow:none!important;color:#000!important}
body.dv-hc :is(.island,#rail,.subbar,#zoomBar,#brPill,#penDock,.menu) button{color:#000!important}
body.dv-hc :is(.island,#rail,.subbar,#zoomBar,#brPill,#penDock,.menu) button.on{background:#000!important;color:#fff!important}
body.dv-hc .node.sel,body.dv-hc .node.selected{outline:3px solid #000!important;outline-offset:3px}
body.dv-hc :focus-visible{outline:3px solid #0040dd!important;outline-offset:2px}
body.dv-hc #home small{color:#222!important}
/* 미리보기 그림 */
.dvpv-paper{background:#f4eee2!important}.dvpv-paper i{background:#fffaf0!important;border:1px solid #e3d7c2}.dvpv-paper i.d{background:#8a5a2b!important}
.dvpv-hc{background:#fff!important}.dvpv-hc i{background:#fff!important;border:2px solid #000}.dvpv-hc i.d{background:#0040dd!important;border-color:#0040dd}
/* --- v3.41 민트 시안 --- */
/* --- v3.41 흑백 시안 --- */
/* 메뉴 글꼴 (지도 글자는 지도 서식 그대로) */
body.do-font-round :is(.island,#rail,.subbar,#zoomBar,#brPill,#penDock,.menu,dialog,#home,.toast){font-family:"Jua","Nanum Square Round","NanumSquareRound","Apple SD Gothic Neo",system-ui,sans-serif!important}
body.do-font-serif :is(.island,#rail,.subbar,#zoomBar,#brPill,#penDock,.menu,dialog,#home,.toast){font-family:"Noto Serif KR","Nanum Myeongjo","AppleMyungjo","Batang",serif!important}
/* 움직임 줄이기 */
body.do-motion-off *,body.do-motion-off *::before,body.do-motion-off *::after{transition-duration:0s!important;animation-duration:0s!important;animation-iteration-count:1!important;scroll-behavior:auto!important}
/* --- v3.42 하늘·장미 시안 --- */
body.do-label-hide #rail button{font-size:0!important;gap:0!important;min-height:42px!important;justify-content:center}
body.dv-navy{--blue:#7aa7ff;--blue-soft:#1d2b4a;--line:#2a3a5e;--line2:#22304f}
body.dv-navy #home{background:#0f1729!important}
body.dv-navy #home :is(.hbar button:not(.pri),.gchip){background:#18223a;border-color:#2a3a5e}
body.dv-navy #mapList .cprev{background:#18223a;box-shadow:0 0 0 1px #2a3a5e}
body.dv-navy :is(.island,#rail,.subbar,#zoomBar,#brPill,#penDock,.ui2fly,.menu,#insp){background:rgba(24,34,58,.95)!important}
body.dv-navy dialog{background:#18223a!important}
body.dv-dark #bkNudge{background:#24242C;color:#ECECF1;box-shadow:0 0 0 1px #33333C}
body.dv-dark #bkNudge button:not(.pri){background:transparent;color:#ECECF1}
body.dv-navy #bkNudge{background:#18223a;box-shadow:0 0 0 1px #2a3a5e}
body.do-card-s #mapList:not(.lv){grid-template-columns:repeat(auto-fill,minmax(160px,1fr))!important;gap:10px!important}
body.do-card-l #mapList:not(.lv){grid-template-columns:repeat(auto-fill,minmax(340px,1fr))!important;gap:22px!important}
body.do-card-l #mapList.lv .card .cprev{width:96px!important;height:72px!important}
body.do-card-s #mapList.lv .card .cprev{width:44px!important;height:34px!important}
body:not(.present).do-selmark-bold :is(.node.sel,.item.sel){outline:4px solid var(--blue)!important;outline-offset:4px!important}
body:not(.present).do-selmark-glow :is(.node.sel,.item.sel){outline:2px solid var(--blue)!important;outline-offset:3px!important;box-shadow:0 0 0 7px color-mix(in srgb,var(--blue) 22%,transparent),0 0 18px color-mix(in srgb,var(--blue) 45%,transparent)!important}
/* 그림자 */
body.do-shadow-none :is(.island,#rail,.subbar,#zoomBar,#brPill,#penDock,.menu,dialog){box-shadow:none!important}
body.do-shadow-deep :is(.island,#rail,.subbar,#zoomBar,#brPill,#penDock,.menu){box-shadow:0 6px 22px #0000003a,0 1px 3px #00000026!important}
.dvpv-navy{background:#0f1729!important}.dvpv-navy i{background:#1d2a48!important;border:1px solid #2a3a5e}.dvpv-navy i.d{background:#7aa7ff!important}
/* --- v3.48 모래·자두 밤 시안, 지도 바탕 무늬 --- */
body.do-grid-dot #editor:not(.lod) #stage{background-image:radial-gradient(circle,rgba(120,120,128,.38) 1.1px,transparent 1.3px)!important}
body.do-grid-line #editor:not(.lod) #stage{background-image:linear-gradient(rgba(120,120,128,.17) 1px,transparent 1px),linear-gradient(90deg,rgba(120,120,128,.17) 1px,transparent 1px)!important}
body.do-grid-none #stage{background-image:none!important}
/* --- v3.49 바다 시안, 대화창 위치 --- */
body.do-dlg-sheet dialog:not(#palDlg)[open]{margin:auto auto 0!important;width:min(100vw,760px)!important;max-width:100vw!important;max-height:88vh!important;border-radius:20px 20px 0 0!important;padding-bottom:calc(env(safe-area-inset-bottom) + 12px)!important;animation:dvSheetUp .22s ease-out}
@keyframes dvSheetUp{from{transform:translateY(40px);opacity:.4}to{transform:none;opacity:1}}
/* --- v3.50 유리 시안, 알림 위치 --- */
body.do-toast-bottom #toast{top:auto!important;bottom:calc(env(safe-area-inset-bottom) + 96px)!important}
body.do-txtw-bold :is(.menu,dialog,#home,.island,#rail,.subbar,#toast) :is(button,span,div,label,a,p,li,b,h1,h2,h3,h4){font-weight:650!important}
/* --- v3.52 모카 밤 시안, 스크롤 막대 --- */
body.dv-mocha{--blue:#e0a96d;--blue-soft:#3a2c20;--line:#4e3b2c;--line2:#423225}
body.dv-mocha #home{background:#1b140f!important}
body.dv-mocha #home :is(.hbar button:not(.pri),.gchip){background:#2a2019;border-color:#4e3b2c}
body.dv-mocha #mapList .cprev{background:#2a2019;box-shadow:0 0 0 1px #4e3b2c}
body.dv-mocha :is(.island,#rail,.subbar,#zoomBar,#brPill,#penDock,.ui2fly,.menu,#insp){background:rgba(42,32,25,.95)!important}
body.dv-mocha dialog{background:#261d16!important}
body.dv-mocha #bkNudge{background:#2a2019;box-shadow:0 0 0 1px #4e3b2c}
body.dv-mocha :is(button.pri,.pri){color:#1b140f}
.dvpv-mocha{background:#1b140f!important}.dvpv-mocha i{background:#2a2019!important;border:1px solid #4e3b2c}.dvpv-mocha i.d{background:#e0a96d!important}
body.do-sb-thin *{scrollbar-width:thin}
body.do-sb-thin ::-webkit-scrollbar{width:6px;height:6px}
body.do-sb-thin ::-webkit-scrollbar-thumb{background:rgba(120,120,128,.45);border-radius:3px}
body.do-sb-hide *{scrollbar-width:none}
body.do-sb-hide ::-webkit-scrollbar{width:0;height:0}
/* --- v3.53 슬레이트 시안, 지도 바탕 색 --- */
body.do-stg-white #stage{background-color:#ffffff!important}
body.do-stg-warm #stage{background-color:#f7f1e3!important}
body.do-stg-cool #stage{background-color:#eceff3!important}
/* --- v3.54 세이지 시안, 홈 화면 바탕 --- */
body.do-hbg-white #home{background:#ffffff!important}
body.do-hbg-grad #home{background:linear-gradient(160deg,var(--blue-soft,#e9e8ff) 0%,var(--bg,#f4f4f7) 55%,#ffffff 100%)!important}
body.dv-dark.do-hbg-white #home{background:#1e1e22!important}
body.do-bd-blur dialog::backdrop{background:#0003!important;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
body.do-bd-clear dialog::backdrop{background:transparent!important;-webkit-backdrop-filter:none;backdrop-filter:none}
body.do-ttl-small #home h1{font-size:24px!important}
body.do-ttl-large #home h1{font-size:46px!important}
body.do-thr-square #mapList .cprev{border-radius:3px!important}
body.do-thr-round #mapList .cprev{border-radius:26px!important}
body.do-hw-narrow #home{padding-left:max(0px,calc((100vw - 960px)/2))!important;padding-right:max(0px,calc((100vw - 960px)/2))!important}
body.do-hbt-pill #home .hbar>button:not(.gchip):not(.pri){background:var(--panel,#fff)!important;border:1px solid var(--line,#e3e3ea)!important;border-radius:999px!important;box-shadow:none!important;padding-left:14px!important;padding-right:14px!important}
body.do-hbt-text #home .hbar>button:not(.gchip):not(.pri){background:transparent!important;border:0!important;box-shadow:none!important}
body.do-nbt-outline #home .hbar>button.pri{background:transparent!important;color:var(--blue)!important;border:1.5px solid var(--blue)!important;box-shadow:none!important}
body.do-gch-hide #home .gchip{display:none!important}
body.do-bkn-compact #bkNudge{padding-top:3px!important;padding-bottom:3px!important;font-size:12px!important;min-height:0!important}
body.do-bkn-compact #bkNudge button{min-height:26px!important;padding-top:2px!important;padding-bottom:2px!important;font-size:12px!important}
body.do-cim-hide .cinfo small{display:none!important}
body.do-cbd-line #mapList .cprev{box-shadow:0 0 0 1.5px var(--line,#d0d0d8)!important}
body.do-cgp-tight #mapList{gap:8px!important}
body.do-cgp-wide #mapList{gap:40px 32px!important}
body.do-fch-square .foldBar button{border-radius:6px!important}

body.do-cnw-normal #home .cinfo b{font-weight:400!important}
body.do-htw-light #home h1{font-weight:300!important}
body.dv-lagoon{--bg:#e8f6f6;--blue:#0f7c8c;--blue-soft:#d3eef0}
body.dv-lagoon #stage{background-color:#f6fbfb!important;background-image:radial-gradient(circle,#c6e3e6 1.1px,transparent 1.3px)!important}
body.dv-lagoon :is(.island,#rail,.subbar,#zoomBar,#brPill,#penDock,.menu){background:#fff!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;border:1px solid #cfe6e8!important;box-shadow:0 2px 10px #0f7c8c17!important}
body.dv-lagoon #home{background:linear-gradient(160deg,#e3f6f4,#eaf1fb)}
.dvpv-lagoon{background:linear-gradient(160deg,#e3f6f4,#eaf1fb)!important}.dvpv-lagoon i{background:#fff!important;border:1px solid #cfe6e8}.dvpv-lagoon i.d{background:#0f7c8c!important}
body.do-lbk-left #lastBk{justify-content:flex-start!important}
body.do-lbk-left #lastBk button{order:-1}
body.do-hbsh-none #home .hbar button{box-shadow:none!important}
body.do-htop-tight #home .hbar{padding-top:12px!important}
body.do-fcw-normal #home .foldBar button{font-weight:400!important}
body.do-lbks-small #home #lastBk,body.do-lbks-small #home #lastBk :is(span,button){font-size:11.5px!important}

body.do-nmw-normal #home .hbar button.pri{font-weight:400!important}

body.do-hbw-normal #home .hbar button:not(.pri){font-weight:400!important}`;
/* v3.81 우선순위 정리 (값은 그대로, 누가 이기는지만):
   ① 세부 옵션(body.do-*)은 사용자가 고른 값이라 앱 테마(body.dv-*)보다 항상 앞서게 — 앞에 html을 붙여 특이도 +1 (예전엔 CSS 순서에 따라 먹다 말다 함)
   ② 앱 테마의 지도 바탕은 지도 스타일 '다크'·'노트'를 덮지 않게 — :where()라 특이도는 그대로(세부 옵션 '지도 바탕'이 여전히 이김) */
st.textContent = st.textContent
  .replace(/(^|[\s,}])body((?:[.:][^\s{,>~+]*)?\.do-)/g, '$1html body$2')
  .replace(/(body\.dv-[\w-]+) #stage\{/g, '$1 #stage:where(#editor:not(.th-dark):not(.th-paper) *){');
document.head.appendChild(st);
applyDV(); applyOpt(); window.applyUI?.();
}

/* ================= v3.76 시안 C6: Safari 탭으로 열었을 때만 '홈 화면에 추가' 안내 띠 + 홈에 저장 공간 줄 =================
   디자인 옵션 '홈 화면 추가 안내·저장 공간'을 '보이기'로 골랐을 때만 (기본 숨기기 = 지금 앱 그대로).
   띠는 닫으면 30일 뒤 한 번 더, 두 번째로 닫으면 끝(저장 공간 줄의 [안내 다시 보기]로만 다시). 저장 보호 요청은 edit.js가 이미 함. */
{
const on = () => document.body.classList.contains('do-hmb-on');
const standalone = () => navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
const safari = () => { const u = navigator.userAgent; return /Safari\//.test(u) && !/Chrome|Chromium|CriOS|FxiOS|EdgiOS|Edg\/|OPR|Android|SamsungBrowser/.test(u); }; // v3.79 최종 17번: Safari 탭일 때만
const st = document.createElement('style');
st.textContent = `#hmBand,#hmStore{display:none}
body.do-hmb-on #hmBand:not([hidden]){display:flex}body.do-hmb-on #hmStore{display:flex}
#hmBand{align-items:center;gap:10px;margin:4px 32px 10px;padding:10px 10px 10px 16px;border-radius:14px;background:var(--card,#fff);border:1px solid var(--line,#e2e2e6);box-shadow:0 4px 14px rgba(0,0,0,.08);font-size:14px}
#hmBand span{flex:1;display:flex;flex-direction:column;gap:2px;min-width:0}#hmBand small{color:#5A5A64;font-size:12.5px}
#hmBand button{min-height:40px;border-radius:999px;padding:0 14px;font-weight:600;white-space:nowrap}
#hmBand #hmClose{min-width:40px;padding:0;font-size:18px;font-weight:400;background:none;border:0}
#hmStore{align-items:center;gap:8px;flex-wrap:wrap;margin:0 32px 10px;padding:0 4px;font-size:13px;color:#5A5A64}
#hmStore b.no{color:#9A4A00}#hmStore button{border:0;background:none;color:inherit;text-decoration:underline;font-size:13px;min-height:32px;padding:0 6px}
@media (max-width:600px){#hmBand,#hmStore{margin-left:14px;margin-right:14px}}`;
document.head.appendChild(st);
function place() {
  const list = $('mapList'); if (!list) return;
  let band = $('hmBand'), store = $('hmStore');
  if (!band) {
    band = document.createElement('div'); band.id = 'hmBand'; band.setAttribute('role', 'region'); band.setAttribute('aria-label', '홈 화면 추가 안내');
    band.innerHTML = '<span><b>홈 화면에 추가하면 더 안전해요</b><small>공유 › 홈 화면에 추가 · 홈 화면 앱은 저장이 따로라서 먼저 백업 파일로 내보내 두세요</small></span><button id="hmExp" class="pri">내보내기</button><button id="hmHow">방법 보기</button><button id="hmClose" aria-label="안내 닫기">×</button>';
    store = document.createElement('p'); store.id = 'hmStore'; store.setAttribute('role', 'status');
    store.innerHTML = '<span>저장 공간 <b id="hmProt">확인 중…</b> · <span id="hmUse"></span></span><button id="hmAgain">안내 다시 보기</button>';
    band.querySelector('#hmExp').onclick = () => window.backupAll?.();
    band.querySelector('#hmHow').onclick = () => askDlg({title: '홈 화면에 추가하는 방법', msg: '1. 먼저 [내보내기]로 백업 파일을 저장해 두세요.\n2. Safari 아래(또는 위) 막대의 공유 단추(네모에 위쪽 화살표)를 누르세요.\n3. 목록에서 \'홈 화면에 추가\'를 고르고 [추가]를 누르세요.\n4. 홈 화면의 아이콘으로 열고, 처음 한 번 백업 파일을 가져오기 하세요.', buttons: [{label: '알겠어요', value: true, kind: 'pri'}]});
    band.querySelector('#hmClose').onclick = () => { const s = ls.get('hmBand') || {n: 0, t: 0}; ls.set('hmBand', {n: s.n + 1, t: Date.now()}); update(); toast(s.n ? '이 안내는 이제 띄우지 않아요' : '30일 뒤에 한 번 더 알려 드릴게요'); };
    store.querySelector('#hmAgain').onclick = () => { ls.set('hmBand', {n: 0, t: 0}); update(); toast(standalone() ? '홈 화면 앱으로 열려 있어 띠는 뜨지 않아요' : '홈 화면 안내를 다시 띄웠어요'); };
  }
  if (!band.isConnected) { list.before(band); list.before(store); }
}
function update() {
  place(); const band = $('hmBand'); if (!band) return;
  const s = ls.get('hmBand') || {n: 0, t: 0};
  band.hidden = !(on() && safari() && !standalone() && (s.n === 0 || (s.n === 1 && Date.now() - s.t >= 30 * 864e5)));
  if (on()) info();
}
async function info() {
  const pe = $('hmProt'), ue = $('hmUse'); if (!pe || !ue) return;
  try {
    const prot = navigator.storage?.persisted ? await navigator.storage.persisted() : false;
    pe.textContent = prot ? '보호됨' : '보호 안 됨'; pe.className = prot ? '' : 'no';
    const est = navigator.storage?.estimate ? await navigator.storage.estimate() : null;
    const mb = est && est.usage != null ? est.usage / 1048576 : null;
    ue.textContent = mb == null ? '쓴 양을 알 수 없어요' : `약 ${mb < 1 ? mb.toFixed(1) : Math.round(mb)}MB 사용` + (prot ? '' : ' · 홈 화면에 추가하면 보호돼요');
  } catch { pe.textContent = '확인 못 함'; ue.textContent = '이 브라우저는 저장 공간 정보를 알려 주지 않아요'; }
}
new MutationObserver(() => { if (on() !== update.was) { update.was = on(); update(); } }).observe(document.body, {attributes: true, attributeFilter: ['class']});
update.was = on(); setTimeout(update, 500);
}
