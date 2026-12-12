/* PDF공방 서비스 워커: 한 번 열어 본 화면과 도구는 인터넷이 끊겨도 열리게 (파일은 저장하지 않음) */
var CACHE = "pdfgb-2cdcc20a";
self.addEventListener("install", function (e) { self.skipWaiting(); });
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf("pdfgb-") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var r = e.request;
  if (r.method !== "GET") return;
  var u = new URL(r.url);
  if (u.origin !== location.origin || u.pathname.indexOf(new URL("./", self.registration.scope).pathname) !== 0) return;
  e.respondWith(fetch(r).then(function (res) {
    if (res && res.ok && res.type === "basic") { var c = res.clone(); caches.open(CACHE).then(function (ca) { ca.put(r, c); }); }
    return res;
  }).catch(function () {
    return caches.match(r, { ignoreSearch: true }).then(function (m) { return m || caches.match(new URL("./", self.registration.scope).href); });
  }));
});
