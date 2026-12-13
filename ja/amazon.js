/* ツールばこ: Amazonアソシエイト枠（/ja/amazon.json にタグと商品が入っているときだけ表示） */
(function () {
  "use strict";
  var slots = document.querySelectorAll("[data-amz]");
  if (!slots.length || !window.fetch) return;
  var me = document.currentScript || document.querySelector('script[src*="amazon.js"]');
  var url = new URL("amazon.json", me ? me.src : location.href).href;
  fetch(url, { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (cfg) {
    if (!cfg || !cfg.tag || !/^[\w-]+-22$/.test(cfg.tag)) return;
    slots.forEach(function (el) {
      var key = el.getAttribute("data-amz"), list = (cfg.items && cfg.items[key]) || [];
      list = list.filter(function (it) {
        try { var u = new URL(it.url); return u.protocol === "https:" && /(^|\.)amazon\.co\.jp$/.test(u.hostname) && it.title; } catch (e) { return false; }
      });
      if (!list.length) return;
      var h = document.createElement("p"); h.className = "amz-h";
      var pr = document.createElement("span"); pr.className = "pr"; pr.textContent = "PR";
      var t = document.createElement("span"); t.textContent = (cfg.titles && cfg.titles[key]) || "あると便利なもの";
      h.appendChild(pr); h.appendChild(t); el.appendChild(h);
      var ul = document.createElement("ul");
      list.slice(0, 4).forEach(function (it) {
        var u = new URL(it.url); u.searchParams.set("tag", cfg.tag);
        var li = document.createElement("li"), a = document.createElement("a");
        a.href = u.href; a.target = "_blank"; a.rel = "sponsored nofollow noopener";
        var b = document.createElement("b"); b.textContent = it.title; a.appendChild(b);
        if (it.desc) { var s = document.createElement("small"); s.textContent = it.desc; a.appendChild(s); }
        li.appendChild(a); ul.appendChild(li);
      });
      el.appendChild(ul);
      var d = document.createElement("p"); d.className = "amz-d";
      d.textContent = "Amazonのアソシエイトとして、当サイトは適格販売により収入を得ています。";
      el.appendChild(d);
      el.hidden = false;
    });
  }).catch(function () {});
})();
