/* 차셈 공통: 공유, 최근 쓴 계산기, 찾기, 탭 위치 */
(function () {
  "use strict";
  var RK = "chasem-recent";
  function get() { try { return JSON.parse(localStorage.getItem(RK) || "[]"); } catch (e) { return []; } }

  var h = document.querySelector("h1[data-recent]");
  if (h) {
    var s = h.getAttribute("data-recent"), list = get().filter(function (x) { return x !== s; });
    list.unshift(s);
    try { localStorage.setItem(RK, JSON.stringify(list.slice(0, 4))); } catch (e) {}
  }

  var rec = document.getElementById("recent");
  if (rec) {
    var ul = rec.querySelector("ul");
    get().forEach(function (slug) {
      var a = document.querySelector('.grp ul.tools a[href="' + slug + '/"]');
      if (a) ul.appendChild(a.parentNode.cloneNode(true));
    });
    if (ul.children.length) rec.hidden = false;
  }

  var q = document.getElementById("q");
  if (q) {
    var noq = document.getElementById("noq");
    q.addEventListener("input", function () {
      var v = q.value.trim().toLowerCase().replace(/\s+/g, ""), any = false;
      document.querySelectorAll(".grp:not(#recent)").forEach(function (g) {
        var shown = 0;
        g.querySelectorAll("li[data-k]").forEach(function (li) {
          var ok = !v || li.getAttribute("data-k").toLowerCase().replace(/\s+/g, "").indexOf(v) >= 0;
          li.hidden = !ok; if (ok) shown++;
        });
        g.hidden = !shown; if (shown) any = true;
      });
      if (rec) rec.hidden = !!v || !rec.querySelector("li");
      if (noq) noq.hidden = any;
    });
  }

  var on = document.querySelector(".tabs a.on");
  if (on) { var t = on.parentNode; t.scrollLeft = on.offsetLeft - (t.clientWidth - on.offsetWidth) / 2; }

  document.querySelectorAll("[data-share]").forEach(function (b) {
    b.addEventListener("click", function () {
      var msg = b.parentNode.querySelector(".share-msg"), d = { title: document.title, url: location.href.split("?")[0] };
      if (navigator.share) { navigator.share(d).catch(function () {}); return; }
      (navigator.clipboard ? navigator.clipboard.writeText(d.url) : Promise.reject()).then(function () {
        if (msg) msg.textContent = "주소를 복사했어요";
      }, function () { if (msg) msg.textContent = d.url; });
    });
  });
})();
