/* PDF공방 공통: 최근 쓴 도구, 탭 위치, 오프라인 사용(서비스 워커) */
(function () {
  "use strict";
  var RK = "pdfgb-recent";
  function get() { try { return JSON.parse(localStorage.getItem(RK) || "[]"); } catch (e) { return []; } }

  var h = document.querySelector("h1[data-recent]");
  if (h) {
    var s = h.getAttribute("data-recent"), list = get().filter(function (x) { return x !== s; });
    list.unshift(s);
    try { localStorage.setItem(RK, JSON.stringify(list.slice(0, 3))); } catch (e) {}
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

  var on = document.querySelector(".tabs a.on");
  if (on) { var t = on.parentNode; t.scrollLeft = on.offsetLeft - (t.clientWidth - on.offsetWidth) / 2; }
  var dn = document.querySelector(".dnav a.on");
  if (dn) { var d = dn.parentNode; d.scrollLeft = dn.offsetLeft - (d.clientWidth - dn.offsetWidth) / 2; }

  var me = document.currentScript && document.currentScript.src;
  if (me && "serviceWorker" in navigator && location.protocol === "https:") {
    window.addEventListener("load", function () {
      var root = new URL("../", me);
      navigator.serviceWorker.register(new URL("sw.js", root).href, { scope: root.pathname }).catch(function () {});
    });
  }
})();
