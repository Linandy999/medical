// 臨床處置模擬 service worker：離線可用（2026-12）。有網路時一律先抓最新版，抓不到才用這台裝置上次存的。
// 題庫與複習連結都存一份，醫院訊號差也能練。
const CACHE = 'sim-v1';
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => Promise.all(['./', 'kb_links.json', 'cases_ai.json', '../shared/hub.js', '../shared/hub.css', '../shared/hub-index.json'].map(u => c.add(u).catch(() => {})))).catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('sim-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const font = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (url.origin !== location.origin && !font) return;            // 其他外部資源（例如 OCR 套件）不攔
  if (font || /\/data-[0-9a-f]+\.json$/.test(url.pathname)) {      // 字型、帶指紋的資料檔：內容不會變，先用快取
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok || r.type === 'opaque') { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); } return r; })));
    return;
  }
  const key = req.mode === 'navigate' ? './' : req;
  e.respondWith(fetch(req).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(key, c)); } return r; })
    .catch(() => caches.match(key, { ignoreSearch: req.mode === 'navigate' }).then(hit => hit || Response.error())));
});
