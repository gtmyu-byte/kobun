// 共テ古文単語ラボ：オフラインで開くための Service Worker
// 更新のしかた：ファイルを差し替えたら、下の VERSION の数字を 1 つ上げてアップロードする。
// （例 "1.0.0" → "1.0.1"）すると、次にアプリを開いたとき「新しい版があります」と出る。
const VERSION = "1.0.0";
const CACHE = "kobun-" + VERSION;
const FONT_CACHE = "kobunfonts-1";
const ASSETS = [
  "./", "index.html",
  "w1.js", "w2.js", "w3.js", "w4.js", "w5.js",
  "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png"
];

self.addEventListener("install", e => {
  // HTTP キャッシュを通さず、必ず最新のファイルを取りに行く
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, {cache: "reload"})))));
});

self.addEventListener("activate", e => {
  // 古い版のキャッシュだけ消す（同じ github.io の他のアプリのキャッシュには触らない）
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith("kobun-") && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", e => {
  const d = e.data || {};
  if (d.type === "SKIP_WAITING") self.skipWaiting();
  if (d.type === "VERSION" && e.source) e.source.postMessage({version: VERSION});
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (url.origin === location.origin) {
    if (req.mode === "navigate") {
      e.respondWith(caches.open(CACHE).then(c => c.match("index.html")).then(r => r || fetch(req)));
      return;
    }
    e.respondWith(caches.open(CACHE).then(c =>
      c.match(req, {ignoreSearch: true}).then(hit => hit || fetch(req).then(res => {
        if (res.ok && url.pathname.startsWith(new URL("./", location).pathname)) c.put(req, res.clone());
        return res;
      }))
    ));
    return;
  }

  // 見出しの明朝体フォント：一度読めたら保存しておき、オフラインでも使う
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(caches.open(FONT_CACHE).then(c => c.match(req).then(hit => {
      const net = fetch(req).then(res => {
        if (res.ok || res.type === "opaque") c.put(req, res.clone());
        return res;
      }).catch(() => hit || Response.error());
      return hit || net;
    })));
  }
});
