/* Service Worker：離線快取。
   ★ 每次修改網站任何檔案後，請把下面的 VERSION 改成新的版本號（例如 v1.0.1），
     iPad 重新連線並開啟網頁時就會自動更新，不會卡在舊版。 */
const VERSION = "v1.0.10";
const CACHE = "unclaimed-" + VERSION;
// 需要離線使用的檔案（全部使用相對路徑，支援 GitHub Pages 子路徑）
const FILES = ["./","./index.html","./style.css","./script.js","./manifest.json",
  "./icons/icon-192.png","./icons/icon-512.png","./icons/apple-touch-icon.png"];

self.addEventListener("install", e => {
  // cache:"reload" 略過瀏覽器 HTTP 快取，確保抓到最新檔案
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(u => new Request(u,{cache:"reload"})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("unclaimed-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// 快取優先；快取沒有才連網；連網也失敗時，頁面導覽退回首頁
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(caches.match(req,{ignoreSearch:true}).then(hit => hit || fetch(req).catch(() =>
    req.mode === "navigate" ? caches.match("./index.html") : Response.error())));
});
