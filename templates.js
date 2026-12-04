'use strict';
/* ================= 템플릿 ================= */
function TB() {
  const o = {items: {}, edges: {}, nodes: {}, n: 0};
  const id = () => 'q' + (o.n++);
  o.it = (k, x, y, w, h, p = {}) => { const i = id(); o.items[i] = {id: i, k, x, y, w, h, t: '', z: o.n, ...ITEM_DEF[k](), ...p}; return i; };
  o.sh = (x, y, w, h, t, p = {}) => o.it('shape', x, y, w, h, {t, ...p});
  o.tx = (x, y, w, t, p = {}) => o.it('text', x, y, w, 40, {t, ...p});
  o.note = (x, y, t, c = NOTE_C[0], p = {}) => o.it('sticky', x, y, 150, 150, {t, c, ...p});
  o.ed = (a, b, p = {}) => { const i = id(); o.edges[i] = {id: i, a, b, ln: 'elbow', ar: 'end', w: 2, c: LINE_C[0], ...p}; return i; };
  o.nd = (pid, t, x, y, p = {}) => { const i = id(); o.nodes[i] = {id: i, p: pid, x, y, t, o: o.n, ...p}; return i; };
  return o;
}
const GRAY = '#e9ecef', LINE = '#ced4da';

const TEMPLATES = [
  /* ---------- 마인드맵 ---------- */
  {cat: 'mind', name: '기본 마인드맵', desc: '중심 주제와 네 가지', build() {
    const b = TB(), r = b.nd(null, '중심 주제', 0, 0);
    [['목표', 1], ['아이디어', 1], ['할 일', -1], ['참고 자료', -1]].forEach(([t, s], i) => {
      const y = (i % 2 ? 70 : -70), k = b.nd(r, t, s * 200, y, {s});
      b.nd(k, '세부 1', s * 360, y - 25); b.nd(k, '세부 2', s * 360, y + 25);
    });
    return b;
  }},
  {cat: 'mind', name: '조직도', desc: '대표 → 본부 → 팀', build() {
    const b = TB(), W = 170, H = 64;
    const ceo = b.sh(340, 0, W, H, '대표이사', {c: '#2b2f36', bc: 'none'});
    [['경영지원본부', 0], ['사업본부', 340], ['기술본부', 680]].forEach(([t, x], i) => {
      const h = b.sh(x, 140, W, H, t, {c: ['#cfe6ff', '#c9f2d0', '#e5d4ff'][i], bc: 'none'});
      b.ed(ceo, h, {ar: 'none'});
      ['팀 A', '팀 B'].forEach((m, j) => { const n = b.sh(x - 95 + j * 190 + 10, 290, 150, 56, `${t.slice(0, 2)} ${m}`, {sk: 'rect', c: '#ffffff', bc: '#adb5bd'}); b.ed(h, n, {ar: 'none'}); });
    });
    return b;
  }},
  /* ---------- 다이어그램 ---------- */
  {cat: 'diagram', name: '순서도', desc: '시작 · 처리 · 판단 · 끝', build() {
    const b = TB(), X = 100;
    const s = b.sh(X + 20, 0, 160, 60, '시작', {sk: 'ellipse', c: '#c9f2d0', bc: '#2f9e44'});
    const i1 = b.sh(X, 110, 200, 70, '입력 받기', {sk: 'parallel', c: '#cfe6ff', bc: '#1c62d6'});
    const p1 = b.sh(X, 230, 200, 70, '처리하기', {sk: 'rect', c: '#ffffff'});
    const d = b.sh(X - 10, 350, 220, 120, '조건을\n만족하나?', {sk: 'diamond', c: '#fff3a3', bc: '#f08c00'});
    const p2 = b.sh(X, 530, 200, 70, '결과 저장', {sk: 'rect', c: '#ffffff'});
    const e = b.sh(X + 20, 650, 160, 60, '끝', {sk: 'ellipse', c: '#ffd2e1', bc: '#e03131'});
    const fx = b.sh(X + 330, 230, 170, 70, '값 수정', {sk: 'round', c: '#ffffff'});
    b.ed(s, i1); b.ed(i1, p1); b.ed(p1, d); b.ed(d, p2); b.ed(p2, e); b.ed(d, fx); b.ed(fx, p1);
    b.tx(X + 110, 478, 60, '예', {fs: 16}); b.tx(X + 250, 330, 80, '아니오', {fs: 16});
    return b;
  }},
  {cat: 'diagram', name: '사용자 흐름', desc: '화면과 판단 단계', build() {
    const b = TB(), Y = 120;
    const a = b.sh(0, Y + 10, 140, 60, '앱 실행', {sk: 'ellipse', c: '#c9f2d0', bc: '#2f9e44'});
    const l = b.sh(200, Y, 170, 80, '로그인 화면', {sk: 'round', c: '#cfe6ff', bc: '#1c62d6'});
    const d = b.sh(430, Y - 10, 180, 100, '로그인\n성공?', {sk: 'diamond', c: '#fff3a3', bc: '#f08c00'});
    const h = b.sh(680, Y, 170, 80, '홈 화면', {sk: 'round', c: '#cfe6ff', bc: '#1c62d6'});
    const dt = b.sh(910, Y, 170, 80, '상세 화면', {sk: 'round', c: '#cfe6ff', bc: '#1c62d6'});
    const er = b.sh(430, Y + 170, 180, 70, '오류 안내', {sk: 'round', c: '#ffd2e1', bc: '#e03131'});
    b.ed(a, l); b.ed(l, d); b.ed(d, h); b.ed(h, dt); b.ed(d, er); b.ed(er, l, {ln: 'curve'});
    b.tx(615, Y + 2, 50, '예', {fs: 15}); b.tx(530, Y + 100, 70, '아니오', {fs: 15});
    b.note(910, Y + 150, '메모: 각 화면의\n주요 동작을 적으세요');
    return b;
  }},
  {cat: 'diagram', name: '단계별 프로세스', desc: '5단계 흐름', build() {
    const b = TB(), C = ['#1c62d6', '#0c8599', '#2f9e44', '#f08c00', '#e8590c'];
    ['기획', '설계', '개발', '테스트', '출시'].forEach((t, i) => {
      b.sh(i * 175, 0, 190, 80, `${i + 1}단계\n${t}`, {sk: i ? 'chevron' : 'arrowR', c: C[i], bc: 'none'});
      b.tx(i * 175 + 10, 100, 160, '할 일을 적으세요', {fs: 14, tc: '#868e96'});
    });
    return b;
  }},
  /* ---------- 프로젝트 관리 ---------- */
  {cat: 'pm', name: '간트 차트', desc: '6개월 일정표', build() {
    const b = TB(), LW = 150, CW = 100, RH = 46, M = ['1월', '2월', '3월', '4월', '5월', '6월'];
    b.tx(0, -60, 400, '프로젝트 일정', {fs: 28});
    b.sh(0, 0, LW, RH, '작업', {sk: 'rect', c: GRAY, bc: LINE});
    M.forEach((m, i) => b.sh(LW + i * CW, 0, CW, RH, m, {sk: 'rect', c: GRAY, bc: LINE}));
    const T = [['요구사항 정리', 0, 1.2, '#cfe6ff'], ['설계', 1, 1.5, '#e5d4ff'], ['개발', 2.2, 2.3, '#c9f2d0'], ['테스트', 4.2, 1, '#ffdcb5'], ['출시 준비', 5, 1, '#ffd2e1']];
    T.forEach(([t, s, l, c], r) => {
      const y = RH * (r + 1);
      b.sh(0, y, LW, RH, t, {sk: 'rect', c: '#ffffff', bc: LINE});
      M.forEach((_, i) => b.sh(LW + i * CW, y, CW, RH, '', {sk: 'rect', c: '#ffffff', bc: '#f1f3f5'}));
      b.sh(LW + s * CW + 4, y + 9, l * CW - 8, RH - 18, '', {sk: 'round', c, bc: 'none'});
    });
    b.sh(LW + 6 * CW - 18, RH * 6 + 8, 28, 28, '', {sk: 'diamond', c: '#9c36b5', bc: 'none'});
    b.tx(LW + 6 * CW - 120, RH * 6 + 40, 140, '출시 ◆', {fs: 14, tc: '#9c36b5'});
    return b;
  }},
  {cat: 'pm', name: '프로젝트 타임라인', desc: '분기별 마일스톤', build() {
    const b = TB(), Y = 200, W = 900;
    b.tx(0, 0, 400, '프로젝트 타임라인', {fs: 28});
    b.sh(0, Y, W, 4, '', {sk: 'rect', c: '#495057', bc: 'none'});
    ['1분기', '2분기', '3분기', '4분기'].forEach((q, i) => { b.sh(i * 225, Y - 8, 3, 20, '', {sk: 'rect', c: '#495057', bc: 'none'}); b.tx(i * 225 + 8, Y + 14, 100, q, {fs: 16}); });
    [['착수', 120, '#2f9e44'], ['중간 점검', 470, '#1c62d6'], ['출시', 820, '#9c36b5']].forEach(([t, x, c]) => {
      b.sh(x - 22, Y - 100, 44, 44, '', {sk: 'diamond', c, bc: 'none'});
      b.sh(x - 1, Y - 56, 2, 56, '', {sk: 'rect', c, bc: 'none'});
      b.tx(x - 60, Y - 140, 120, t, {fs: 16});
    });
    [['1단계 설계', 0, 290], ['2단계 개발', 300, 390], ['3단계 출시', 700, 200]].forEach(([t, x, w]) => b.sh(x, Y + 60, w, 44, t, {sk: 'round', c: '#e5d4ff', bc: 'none'}));
    b.note(0, Y + 130, '메모');
    return b;
  }},
  {cat: 'pm', name: '분기 로드맵', desc: '분야별 분기 계획', build() {
    const b = TB(), LW = 140, CW = 200, RH = 90, Q = ['1분기', '2분기', '3분기', '4분기'];
    b.tx(0, -60, 500, '2027 제품 로드맵', {fs: 28});
    b.sh(0, 0, LW, 46, '분야', {sk: 'rect', c: '#495057', bc: 'none'});
    Q.forEach((q, i) => b.sh(LW + i * CW, 0, CW, 46, q, {sk: 'rect', c: '#495057', bc: 'none'}));
    const L = [['기획', '#cfe6ff', [[0, 1.4, '시장 조사'], [1.5, 1.2, '요구사항']]], ['디자인', '#e5d4ff', [[0.8, 1.5, 'UI 설계'], [2.5, 1, '개선']]], ['개발', '#c9f2d0', [[1.2, 2.2, '1차 개발'], [3.5, 0.5, 'QA']]], ['마케팅', '#ffdcb5', [[2.6, 1.4, '출시 캠페인']]]];
    L.forEach(([t, c, bars], r) => {
      const y = 46 + r * RH;
      b.sh(0, y, LW, RH, t, {sk: 'rect', c: '#f8f9fa', bc: LINE});
      b.sh(LW, y, CW * 4, RH, '', {sk: 'rect', c: '#ffffff', bc: LINE});
      bars.forEach(([s, l, n]) => b.sh(LW + s * CW + 4, y + 22, l * CW - 8, 46, n, {sk: 'round', c, bc: 'none'}));
    });
    b.sh(LW + 4 * CW - 20, 46 + 4 * RH + 10, 30, 30, '', {sk: 'diamond', c: '#e03131', bc: 'none'});
    b.tx(LW + 4 * CW - 160, 46 + 4 * RH + 46, 180, '정식 출시', {fs: 14, tc: '#e03131'});
    return b;
  }},
  {cat: 'pm', name: '칸반 보드', desc: '할 일 · 진행 중 · 검토 · 완료', build() {
    const b = TB(), C = ['#f8f9fa', '#e7f5ff', '#fff9db', '#e6fcf5'];
    [['할 일', ['자료 조사', '일정 정하기', '역할 나누기']], ['진행 중', ['화면 설계', '예산 검토']], ['검토', ['1차 보고서']], ['완료', ['착수 회의']]].forEach(([t, cards], i) => {
      const x = i * 300;
      b.it('section', x, 0, 280, 600, {t, c: C[i]});
      cards.forEach((c, j) => b.it('card', x + 16, 20 + j * 100, 248, 80, {t: `${c}\n담당: `, c: ['#1c62d6', '#e8590c', '#2f9e44', '#9c36b5'][(i + j) % 4]}));
    });
    return b;
  }},
  /* ---------- 회의 · 화이트보드 ---------- */
  {cat: 'meet', name: '브레인스토밍', desc: '아이디어 모으고 묶기', build() {
    const b = TB();
    b.it('section', 0, 0, 980, 640, {t: '브레인스토밍', c: '#ffffff'});
    b.tx(24, 20, 900, '주제: 여기에 주제를 적으세요', {fs: 24});
    b.tx(24, 64, 900, '① 5분 동안 메모지에 아이디어 적기   ② 비슷한 것끼리 묶기   ③ ⭐ 아이콘으로 투표하기', {fs: 15, tc: '#868e96'});
    [['고객', NOTE_C[0]], ['제품', NOTE_C[1]], ['운영', NOTE_C[3]]].forEach(([g, c], i) => {
      const x = 24 + i * 320;
      b.tx(x, 110, 280, g, {fs: 20});
      for (let j = 0; j < 4; j++) b.note(x + (j % 2) * 160, 150 + Math.floor(j / 2) * 160, '', c);
    });
    b.it('icon', 900, 110, 56, 56, {t: '⭐'}); b.it('icon', 900, 170, 56, 56, {t: '⭐'}); b.it('icon', 900, 230, 56, 56, {t: '⭐'});
    return b;
  }},
  {cat: 'meet', name: '회고 (KPT)', desc: '잘한 점 · 아쉬운 점 · 해볼 것', build() {
    const b = TB();
    [['Keep · 잘한 점', '#e6fcf5', NOTE_C[2]], ['Problem · 아쉬운 점', '#fff0f6', NOTE_C[1]], ['Try · 해볼 것', '#e7f5ff', NOTE_C[3]]].forEach(([t, c, n], i) => {
      const x = i * 360;
      b.it('section', x, 0, 340, 560, {t, c});
      b.note(x + 20, 20, '', n); b.note(x + 175, 20, '', n); b.note(x + 20, 180, '', n);
    });
    return b;
  }},
  {cat: 'meet', name: 'SWOT 분석', desc: '강점 · 약점 · 기회 · 위협', build() {
    const b = TB();
    b.tx(0, -90, 600, 'SWOT 분석: 대상을 적으세요', {fs: 26});
    [['S · 강점', '#e6fcf5', NOTE_C[2]], ['W · 약점', '#fff0f6', NOTE_C[1]], ['O · 기회', '#e7f5ff', NOTE_C[3]], ['T · 위협', '#fff9db', NOTE_C[0]]].forEach(([t, c, n], i) => {
      const x = (i % 2) * 440, y = Math.floor(i / 2) * 360;
      b.it('section', x, y, 420, 320, {t, c});
      b.note(x + 20, y + 20, '', n); b.note(x + 185, y + 20, '', n);
    });
    return b;
  }},
  {cat: 'meet', name: '회의록', desc: '안건 · 결정 사항 · 할 일', build() {
    const b = TB();
    b.it('section', 0, 0, 780, 900, {t: '회의록', c: '#ffffff'});
    b.tx(24, 20, 700, '회의 제목', {fs: 28});
    b.tx(24, 70, 700, '일시:\n장소:\n참석자:', {fs: 16});
    b.tx(24, 170, 300, '안건', {fs: 20});
    b.it('table', 24, 210, 730, 120, {cells: [['번호', '안건', '발표자'], ['1', '', ''], ['2', '', ''], ['3', '', '']]});
    b.tx(24, 400, 300, '결정 사항', {fs: 20});
    b.note(24, 440, '결정 1', NOTE_C[2]); b.note(190, 440, '결정 2', NOTE_C[2]); b.note(356, 440, '결정 3', NOTE_C[2]);
    b.tx(24, 620, 300, '할 일', {fs: 20});
    b.it('table', 24, 660, 730, 120, {cells: [['할 일', '담당', '기한'], ['', '', ''], ['', '', ''], ['', '', '']]});
    return b;
  }},
  /* ---------- 와이어프레임 ---------- */
  {cat: 'wire', name: '모바일 와이어프레임', desc: '로그인 → 홈 → 상세', build() {
    const b = TB(), W = 320, H = 640, G = 420;
    ['로그인', '홈', '상세'].forEach((t, i) => {
      const x = i * G;
      b.it('frame', x, 0, W, H, {dev: 'phone', t});
      b.sh(x + 20, 50, W - 40, 44, t, {sk: 'rect', c: GRAY, bc: 'none'});
      if (i === 0) {
        b.sh(x + 110, 130, 100, 100, '로고', {sk: 'ellipse', c: GRAY, bc: 'none'});
        b.sh(x + 30, 270, W - 60, 44, '아이디', {sk: 'round', c: '#ffffff', bc: '#adb5bd', tc: '#adb5bd'});
        b.sh(x + 30, 330, W - 60, 44, '비밀번호', {sk: 'round', c: '#ffffff', bc: '#adb5bd', tc: '#adb5bd'});
        b.sh(x + 30, 400, W - 60, 48, '로그인', {sk: 'round', c: '#1c62d6', bc: 'none'});
      } else if (i === 1) {
        b.sh(x + 20, 110, W - 40, 150, '배너 이미지', {sk: 'rect', c: GRAY, bc: 'none'});
        for (let j = 0; j < 3; j++) b.sh(x + 20, 280 + j * 95, W - 40, 80, `목록 ${j + 1}`, {sk: 'round', c: '#ffffff', bc: '#adb5bd'});
      } else {
        b.sh(x + 20, 110, W - 40, 200, '사진', {sk: 'rect', c: GRAY, bc: 'none'});
        b.sh(x + 20, 330, W - 120, 20, '', {sk: 'rect', c: '#ced4da', bc: 'none'});
        b.sh(x + 20, 365, W - 60, 14, '', {sk: 'rect', c: GRAY, bc: 'none'});
        b.sh(x + 20, 390, W - 80, 14, '', {sk: 'rect', c: GRAY, bc: 'none'});
        b.sh(x + 30, 540, W - 60, 48, '구매하기', {sk: 'round', c: '#1c62d6', bc: 'none'});
      }
    });
    return b;
  }, after(b) { // 화면 사이 연결: 로그인 버튼 → 홈 프레임, 첫 목록 → 상세 프레임
    const frames = Object.values(b.items).filter(i => i.k === 'frame').map(i => i.id);
    const btn = Object.values(b.items).filter(i => i.t === '로그인' && i.c === '#1c62d6').map(i => i.id)[0];
    const lst = Object.values(b.items).filter(i => i.t === '목록 1').map(i => i.id)[0];
    b.edges = {}; b.ed(btn, frames[1], {ln: 'curve', c: '#1c62d6'}); b.ed(lst, frames[2], {ln: 'curve', c: '#1c62d6'});
  }},
  {cat: 'wire', name: '웹 페이지 와이어프레임', desc: '메뉴 · 메인 · 카드 · 하단', build() {
    const b = TB(), W = 960;
    b.it('frame', 0, 0, W, 680, {dev: 'browser', t: '웹 페이지'});
    b.sh(20, 20, 120, 40, '로고', {sk: 'rect', c: GRAY, bc: 'none'});
    ['소개', '서비스', '가격', '문의'].forEach((t, i) => b.tx(560 + i * 90, 26, 80, t, {fs: 16}));
    b.sh(20, 80, W - 40, 240, '메인 이미지 · 핵심 문구', {sk: 'rect', c: GRAY, bc: 'none'});
    b.sh(W / 2 - 90, 260, 180, 44, '시작하기', {sk: 'round', c: '#1c62d6', bc: 'none'});
    for (let i = 0; i < 3; i++) b.it('card', 20 + i * 312, 350, 296, 120, {t: `기능 ${i + 1}\n짧은 설명을 적으세요`, c: ['#1c62d6', '#2f9e44', '#e8590c'][i]});
    b.sh(20, 580, W - 40, 60, '하단 정보 · 연락처', {sk: 'rect', c: '#dee2e6', bc: 'none'});
    return b;
  }},
];
const TPL_CATS = [['all', '전체'], ['mind', '마인드맵 · 조직도'], ['diagram', '다이어그램'], ['pm', '프로젝트 관리'], ['meet', '회의 · 화이트보드'], ['wire', '와이어프레임']];
function buildTpl(t) { const b = t.build(); t.after?.(b); return b; }

/* ---------- 미리보기 ---------- */
function tplPreview(b) {
  const its = Object.values(b.items), ns = Object.values(b.nodes);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const ext = (a, c, d, e) => { x0 = Math.min(x0, a); y0 = Math.min(y0, c); x1 = Math.max(x1, d); y1 = Math.max(y1, e); };
  its.forEach(i => ext(i.x, i.y - (isBack(i) ? 30 : 0), i.x + i.w, i.y + (i.h || 40)));
  ns.forEach(n => ext(n.x - 60, n.y - 20, n.x + 60, n.y + 20));
  const pad = 20, W = x1 - x0 + pad * 2, H = y1 - y0 + pad * 2;
  let out = '';
  const cen = id => { const i = b.items[id]; if (i) return [i.x + i.w / 2, i.y + (i.h || 40) / 2]; const n = b.nodes[id]; return n ? [n.x, n.y] : null; };
  for (const n of ns) { const p = b.nodes[n.p]; if (p) out += `<line x1="${p.x}" y1="${p.y}" x2="${n.x}" y2="${n.y}" stroke="#adb5bd" stroke-width="2" vector-effect="non-scaling-stroke"/>`; }
  for (const i of its.sort((a, c) => (isBack(c) - isBack(a)) || (a.z - c.z))) {
    const h = i.h || 40;
    if (i.k === 'shape') out += `<path transform="translate(${i.x} ${i.y})" d="${shapePath(i.sk, i.w, h)}" fill="${i.c}" stroke="${i.bc === 'none' ? 'none' : (i.bc || '#343a40')}" stroke-width="1.2" vector-effect="non-scaling-stroke"/>`;
    else if (i.k === 'text') out += `<rect x="${i.x}" y="${i.y + h * 0.3}" width="${Math.min(i.w, (i.t || '').length * (i.fs || 20) * 0.7)}" height="${Math.max(4, (i.fs || 20) * 0.45)}" rx="2" fill="#adb5bd"/>`;
    else if (i.k === 'icon') out += `<text x="${i.x + i.w / 2}" y="${i.y + h * 0.8}" font-size="${h * 0.8}" text-anchor="middle">${i.t}</text>`;
    else {
      const fill = i.k === 'sticky' || i.k === 'section' ? i.c : '#ffffff', rx = i.k === 'frame' ? (i.dev === 'phone' ? 30 : 10) : i.k === 'section' ? 10 : 3;
      out += `<rect x="${i.x}" y="${i.y}" width="${i.w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${i.k === 'sticky' ? 'none' : i.k === 'frame' ? '#343a40' : '#ced4da'}" stroke-width="${i.k === 'frame' ? 2 : 1}" vector-effect="non-scaling-stroke"/>`;
      if (i.k === 'card') out += `<rect x="${i.x}" y="${i.y}" width="6" height="${h}" fill="${i.c}"/>`;
    }
  }
  for (const e of Object.values(b.edges)) { const a = cen(e.a), c = cen(e.b); if (a && c) out += `<line x1="${a[0]}" y1="${a[1]}" x2="${c[0]}" y2="${c[1]}" stroke="#868e96" stroke-width="1.2" vector-effect="non-scaling-stroke"/>`; }
  for (const n of ns) out += `<rect x="${n.x - 46}" y="${n.y - 14}" width="92" height="28" rx="8" fill="${n.p ? '#fff' : '#2b2f36'}" stroke="#adb5bd" vector-effect="non-scaling-stroke"/>`;
  return `<svg viewBox="${x0 - pad} ${y0 - pad} ${W} ${H}" preserveAspectRatio="xMidYMid meet">${out}</svg>`;
}

/* ---------- 넣기 ---------- */
function mergeTpl(m, b, cx, cy) {
  ensureBoard(m);
  const its = Object.values(b.items), ns = Object.values(b.nodes);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  its.forEach(i => { x0 = Math.min(x0, i.x); y0 = Math.min(y0, i.y); x1 = Math.max(x1, i.x + i.w); y1 = Math.max(y1, i.y + (i.h || 40)); });
  ns.forEach(n => { x0 = Math.min(x0, n.x - 60); y0 = Math.min(y0, n.y - 20); x1 = Math.max(x1, n.x + 60); y1 = Math.max(y1, n.y + 20); });
  const ox = r1(cx - (x0 + x1) / 2), oy = r1(cy - (y0 + y1) / 2);
  const map = {}, nid = k => map[k] ||= uid();
  const z0 = Math.max(0, ...Object.values(m.items).map(i => i.z || 0)), zb = Math.min(0, ...Object.values(m.items).map(i => i.z || 0));
  for (const n of ns) {
    const id = nid(n.id);
    m.nodes[id] = {...n, id, p: n.p ? nid(n.p) : null, x: n.x + ox, y: n.y + oy};
    if (!n.p && (!m.root || !m.nodes[m.root])) m.root = id;
  }
  for (const i of its) {
    const id = nid(i.id), c = JSON.parse(JSON.stringify(i));
    m.items[id] = {...c, id, x: i.x + ox, y: i.y + oy, z: isBack(i) ? zb - 100 + i.z : z0 + i.z};
  }
  for (const e of Object.values(b.edges)) { const id = nid(e.id); m.edges[id] = {...e, id, a: nid(e.a), b: nid(e.b)}; }
  return {ox, oy, ids: its.map(i => nid(i.id))};
}
let tplNewMap = false, tplCat = 'all';
function openTemplates(newMap) {
  finishEdit?.(true); tplNewMap = newMap;
  $('tplHead').textContent = newMap ? '템플릿으로 새로 만들기' : '템플릿 넣기';
  renderTplCats(); renderTplGrid(); $('tplDlg').showModal();
}
function renderTplCats() { $('tplCats').innerHTML = TPL_CATS.map(([k, l]) => `<button data-cat="${k}" class="${k === tplCat ? 'on' : ''}">${l}</button>`).join(''); }
const tplCache = new Map();
function renderTplGrid() {
  $('tplGrid').innerHTML = TEMPLATES.map((t, i) => (tplCat === 'all' || t.cat === tplCat) ? `<button class="tcard" data-ti="${i}"><b>${t.name}</b><div class="tprev">${tplCache.get(i) || (tplCache.set(i, tplPreview(buildTpl(t))), tplCache.get(i))}</div><small>${t.desc}</small></button>` : '').join('');
}
$('tplCats').addEventListener('click', e => { const b = e.target.closest('[data-cat]'); if (!b) return; tplCat = b.dataset.cat; renderTplCats(); renderTplGrid(); });
$('tplClose').onclick = () => $('tplDlg').close();
$('tplGrid').addEventListener('click', async e => {
  const c = e.target.closest('[data-ti]'); if (!c) return;
  const t = TEMPLATES[+c.dataset.ti], b = buildTpl(t);
  $('tplDlg').close();
  if (tplNewMap) {
    const id = uid();
    const m = {id, name: t.name, named: true, created: Date.now(), updated: Date.now(), root: null, auto: true, nodes: {}, items: {}, edges: {}, imgs: {}, ink: [], view: null};
    mergeTpl(m, b, 0, 0);
    await dbPut(m); location.hash = 'm-' + id;
  } else {
    if (mode !== 'edit') setMode('edit');
    mark(); const [cx, cy] = viewCenter(); mergeTpl(cur, b, cx, cy);
    sel = null; render(); save(); fit();
    toast(`'${t.name}' 템플릿을 넣었어요`);
  }
});
$('tplHome').onclick = () => openTemplates(true);
