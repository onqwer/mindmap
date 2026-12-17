// 앱 파일을 저장해 두어 오프라인에서도 열리게 함. 앱을 고치면 VERSION을 올릴 것.
const VERSION = 'mindmap-v3.80.1';
const SHELL = ['./', 'index.html', 'app.js', 'board.js', 'templates.js', 'sync.js', 'extras.js', 'theme.js', 'ui.js', 'edit.js', 'power.js', 'diag.js', 'link.js', 'ui2.js', 'design.js', 'features.js', 'final.js','manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, {cache: 'reload'})))) /* 브라우저 HTTP 캐시의 옛 파일을 담지 않게 */.then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('mindmap-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  // 글꼴(구글 폰트·프리텐다드)은 한 번 받으면 저장본 우선 → 오프라인에서도 고른 글꼴 유지
  if (e.request.method === 'GET' && /^(fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net)$/.test(u.hostname)) {
    e.respondWith(caches.open('fonts-cache-v1').then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()); return r; }))));
    return;
  }
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // 네트워크 우선(최신 반영), 실패하면 저장본
  e.respondWith(fetch(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}).then(r => {
    if (r.ok) { const cp = r.clone(); caches.open(VERSION).then(c => c.put(e.request, cp)); }
    return r;
  }).catch(() => caches.match(e.request, {ignoreSearch: true}).then(r => r || caches.match('index.html'))));
});
