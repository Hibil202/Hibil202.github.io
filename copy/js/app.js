/* 복붙 — 누르면 복사 (특수문자·문구·글씨체) */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var app = $(".app");
  if (!app) return;
  var kind = app.getAttribute("data-kind");

  // ── 알림 ──
  var toastEl = $("#toast"), tt;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("on");
    clearTimeout(tt);
    tt = setTimeout(function () { toastEl.classList.remove("on"); }, 1600);
  }

  // ── 복사 ──
  function fallbackCopy(s) {
    var ta = document.createElement("textarea");
    ta.value = s;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px";
    document.body.appendChild(ta);
    var sel = document.getSelection(), prev = sel && sel.rangeCount ? sel.getRangeAt(0) : null;
    ta.select();
    ta.setSelectionRange(0, s.length);
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    if (prev && sel) { sel.removeAllRanges(); sel.addRange(prev); }
    return ok;
  }
  function copy(s) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(s).catch(function () {
        if (!fallbackCopy(s)) throw new Error("copy");
      });
    }
    return fallbackCopy(s) ? Promise.resolve() : Promise.reject(new Error("copy"));
  }
  function used() { try { if (window.PwaHint) window.PwaHint.used(); } catch (e) {} }
  function flash(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }
  function short(s) { s = s.replace(/\s+/g, " "); return s.length > 14 ? s.slice(0, 13) + "…" : s; }
  function doCopy(s, el, cls, msg) {
    return copy(s).then(function () {
      if (el) flash(el, cls || "ok");
      toast(msg || "복사했어요  " + short(s));
      used();
      return true;
    }, function () {
      toast("복사가 막혀 있어요. 길게 눌러 직접 복사해 주세요");
      return false;
    });
  }

  // ── 특수문자 ──
  if (kind === "sym") {
    var KEY = "bokbut-recent", MAX = 24;
    var recent = [];
    try { recent = JSON.parse(localStorage.getItem(KEY) || "[]").filter(function (x) { return typeof x === "string"; }).slice(0, MAX); } catch (e) { recent = []; }
    var rSec = $("#recent"), rList = $("#recent-list");
    function mkBtn(s) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "c" + (s.length > 2 || s.indexOf("\n") > -1 ? " w" : "");
      b.textContent = s;
      return b;
    }
    function drawRecent() {
      if (!rSec) return;
      rList.textContent = "";
      recent.forEach(function (s) { rList.appendChild(mkBtn(s)); });
      rSec.hidden = !recent.length;
    }
    function remember(s) {
      recent = [s].concat(recent.filter(function (x) { return x !== s; })).slice(0, MAX);
      try { localStorage.setItem(KEY, JSON.stringify(recent)); } catch (e) {}
    }
    drawRecent();
    var clr = $("#recent-clear");
    if (clr) clr.addEventListener("click", function () {
      recent = [];
      try { localStorage.removeItem(KEY); } catch (e) {}
      drawRecent();
      toast("최근 복사 기록을 지웠어요");
    });

    // 모아서 복사
    var collect = $("#collect"), bar = $("#bar"), barT = $("#bar-t"), buf = [];
    function drawBar() {
      barT.textContent = buf.join("");
      barT.scrollLeft = barT.scrollWidth;
    }
    function setCollect(on) {
      bar.hidden = !on;
      document.body.classList.toggle("barred", on);
      if (on) drawBar();
    }
    if (collect) {
      collect.checked = false;
      collect.addEventListener("change", function () {
        setCollect(collect.checked);
        toast(collect.checked ? "누르는 기호가 아래에 모여요" : "누르면 바로 복사돼요");
      });
      $("#bar-back").addEventListener("click", function () { buf.pop(); drawBar(); });
      $("#bar-clear").addEventListener("click", function () { buf = []; drawBar(); });
      $("#bar-copy").addEventListener("click", function () {
        if (!buf.length) { toast("먼저 기호를 눌러 모아 주세요"); return; }
        var s = buf.join("");
        doCopy(s, null, null, "모은 기호를 복사했어요");
        if (s.length <= 40) { remember(s); drawRecent(); }
      });
    }

    app.addEventListener("click", function (ev) {
      var b = ev.target.closest(".c");
      if (!b || !app.contains(b)) return;
      var s = b.textContent;
      if (collect && collect.checked) {
        buf.push(s);
        if (buf.length > 200) buf.shift();
        drawBar();
        flash(b, "ok");
        return;
      }
      doCopy(s, b).then(function (ok) {
        if (ok) { remember(s); if (!b.closest("#recent")) drawRecent(); }
      });
    });

    // 찾기
    var q = $("#q"), empty = $("#empty");
    if (q) {
      var secs = $$(".sg:not(.recent)");
      var norm = function (s) { return s.toLowerCase().replace(/\s+/g, ""); };
      var keys = secs.map(function (s) { return norm(s.getAttribute("data-k") || ""); });
      q.addEventListener("input", function () {
        var v = norm(q.value), n = 0;
        secs.forEach(function (s, i) {
          var hit = !v || keys[i].indexOf(v) > -1 || s.textContent.indexOf(q.value.trim()) > -1;
          s.hidden = !hit;
          if (hit) n++;
        });
        empty.hidden = n > 0;
        var j = $(".jump");
        if (j) j.hidden = !!v;
      });
    }
  }

  // ── 문구 ──
  if (kind === "msg") {
    var nameIn = $("#name"), nameX = $("#name-x");
    var items = $$(".mt");
    function josa(n) {
      var c = n.charCodeAt(n.length - 1);
      if (c >= 0xac00 && c <= 0xd7a3) return n + ((c - 0xac00) % 28 ? "아" : "야");
      return n;
    }
    function render(t, n) {
      t = t.replace(/\[\[([\s\S]*?)\]\]/g, function (_, inner) { return n ? inner : ""; });
      return t.split("{n아}").join(n ? josa(n) : "").split("{n}").join(n);
    }
    function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
    function draw() {
      var n = nameIn.value.trim().replace(/\s+/g, " ");
      nameX.hidden = !nameIn.value;
      items.forEach(function (p) {
        var t = p.getAttribute("data-t");
        var plain = render(t, n);
        p._text = plain;
        if (!n) { p.textContent = plain; return; }
        // 이름 부분만 강조
        var mark = "\u0001", t2 = t.replace(/\[\[([\s\S]*?)\]\]/g, "$1");
        var withMark = t2.split("{n아}").join(mark + josa(n) + mark).split("{n}").join(mark + n + mark);
        var parts = withMark.split(mark), html = "";
        parts.forEach(function (x, i) { html += i % 2 ? '<span class="nm">' + esc(x) + "</span>" : esc(x); });
        p.innerHTML = html;
      });
    }
    var dt;
    nameIn.addEventListener("input", function () { clearTimeout(dt); dt = setTimeout(draw, 60); });
    nameX.addEventListener("click", function () { nameIn.value = ""; draw(); nameIn.focus(); });
    draw();

    // 받는 사람 칩
    var chips = $$(".fchips button");
    chips.forEach(function (b) {
      b.addEventListener("click", function () {
        var g = b.getAttribute("data-g");
        chips.forEach(function (x) { x.classList.toggle("on", x === b); });
        $$(".mg").forEach(function (s) { s.hidden = !!g && s.getAttribute("data-g") !== g; });
      });
    });

    function textOf(m) { var p = $(".mt", m); return p._text || p.textContent; }
    app.addEventListener("click", function (ev) {
      var m = ev.target.closest(".m");
      if (!m) return;
      var a = ev.target.closest("[data-a]");
      var s = textOf(m);
      if (a && a.getAttribute("data-a") === "send") {
        if (navigator.share && matchMedia("(pointer:coarse)").matches) {
          navigator.share({ text: s }).then(used, function () {});
          return;
        }
        doCopy(s, m, "ok", "복사했어요. 메신저에 붙여 넣으세요");
        return;
      }
      if (a || ev.target.closest(".mt")) {
        if (!a && window.getSelection && String(window.getSelection()).length > 1) return; // 직접 고르는 중
        doCopy(s, m, "ok", "문구를 복사했어요");
      }
    });
    app.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" && ev.target.classList && ev.target.classList.contains("mt")) {
        ev.preventDefault();
        var m = ev.target.closest(".m");
        doCopy(textOf(m), m, "ok", "문구를 복사했어요");
      }
    });
  }

  // ── 글씨체 ──
  if (kind === "font") {
    var FONTS = JSON.parse(app.getAttribute("data-fonts"));
    var HOLES = {
      italic: { h: 0x210e },
      script: { B: 0x212c, E: 0x2130, F: 0x2131, H: 0x210b, I: 0x2110, L: 0x2112, M: 0x2133, R: 0x211b, e: 0x212f, g: 0x210a, o: 0x2134 },
      fraktur: { C: 0x212d, H: 0x210c, I: 0x2111, R: 0x211c, Z: 0x2128 },
      double: { C: 0x2102, H: 0x210d, N: 0x2115, P: 0x2119, Q: 0x211a, R: 0x211d, Z: 0x2124 }
    };
    var SMALL = "ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀsᴛᴜᴠᴡxʏᴢ";
    function mapChars(s, fn) {
      var out = "";
      for (var i = 0; i < s.length; i++) out += fn(s[i]);
      return out;
    }
    function math(k, up, lo, dg) {
      return function (s) {
        return mapChars(s, function (ch) {
          var c = ch.charCodeAt(0), h = HOLES[k];
          if (h && h[ch]) return String.fromCodePoint(h[ch]);
          if (c >= 65 && c <= 90) return String.fromCodePoint(up + c - 65);
          if (c >= 97 && c <= 122) return String.fromCodePoint(lo + c - 97);
          if (dg && c >= 48 && c <= 57) return String.fromCodePoint(dg + c - 48);
          return ch;
        });
      };
    }
    function comb(mark) {
      return function (s) { return Array.from(s).map(function (ch) { return ch === " " ? ch : ch + mark; }).join(""); };
    }
    var styles = FONTS.map(function (f) { return { n: f[1], f: math(f[0], f[2], f[3], f[4]), latin: true }; });
    styles.push(
      { n: "동그라미", latin: true, f: function (s) { return mapChars(s, function (ch) { var c = ch.charCodeAt(0);
        if (c >= 65 && c <= 90) return String.fromCodePoint(0x24b6 + c - 65);
        if (c >= 97 && c <= 122) return String.fromCodePoint(0x24d0 + c - 97);
        if (c === 48) return "⓪"; if (c >= 49 && c <= 57) return String.fromCodePoint(0x2460 + c - 49); return ch; }); } },
      { n: "검은 동그라미", latin: true, f: function (s) { return mapChars(s, function (ch) { var c = ch.toUpperCase().charCodeAt(0);
        if (c >= 65 && c <= 90) return String.fromCodePoint(0x1f150 + c - 65); return ch; }); } },
      { n: "네모", latin: true, f: function (s) { return mapChars(s, function (ch) { var c = ch.toUpperCase().charCodeAt(0);
        if (c >= 65 && c <= 90) return String.fromCodePoint(0x1f130 + c - 65); return ch; }); } },
      { n: "작은 대문자", latin: true, f: function (s) { return mapChars(s, function (ch) { var c = ch.toLowerCase().charCodeAt(0);
        if (c >= 97 && c <= 122) return SMALL[c - 97]; return ch; }); } },
      { n: "전각(넓게)", latin: true, f: function (s) { return mapChars(s, function (ch) { var c = ch.charCodeAt(0);
        if (c >= 33 && c <= 126) return String.fromCharCode(0xff01 + c - 33); if (c === 32) return "　"; return ch; }); } },
      { n: "취소선", f: comb("̶") },
      { n: "밑줄", f: comb("̲") },
      { n: "띄어 쓰기", f: function (s) { return Array.from(s).join(" "); } },
      { n: "하트", f: function (s) { return "♡ " + s + " ♡"; } },
      { n: "리본", f: function (s) { return "୨ " + s + " ୧"; } },
      { n: "구름 괄호", f: function (s) { return "꒰ " + s + " ꒱"; } },
      { n: "반짝", f: function (s) { return "✦ " + s + " ✦"; } },
      { n: "반짝이", f: function (s) { return "⋆｡°✩ " + s + " ✩°｡⋆"; } },
      { n: "날개", f: function (s) { return "-ˋˏ " + s + " ˎˊ-"; } },
      { n: "겹낫표", f: function (s) { return "『 " + s + " 』"; } },
      { n: "곰돌이", f: function (s) { return "ʕ•ᴥ•ʔ " + s; } },
      { n: "꽃", f: function (s) { return "✿ " + s + " ✿"; } },
      { n: "하트 사이", f: function (s) { return s.split(/(\s+)/).map(function (w) { return /^\s+$/.test(w) ? w : Array.from(w).join("♥"); }).join(""); } }
    );
    var ft = $("#ft"), fx = $("#ft-x"), fl = $("#fl");
    function drawF() {
      var s = ft.value;
      fx.hidden = !s;
      fl.textContent = "";
      if (!s.trim()) {
        var li0 = document.createElement("li");
        li0.className = "nil";
        li0.innerHTML = '<span class="fo"><span class="fn">안내</span>위 칸에 글자를 쓰면 여기에 여러 글씨체가 나타나요.</span>';
        fl.appendChild(li0);
        return;
      }
      styles.forEach(function (st) {
        var out = st.f(s);
        if (st.latin && out === s) return; // 바뀐 게 없으면(한글만) 숨김
        var li = document.createElement("li");
        li.tabIndex = 0;
        var o = document.createElement("span"); o.className = "fo";
        var nm = document.createElement("span"); nm.className = "fn"; nm.textContent = st.n;
        o.appendChild(nm); o.appendChild(document.createTextNode(out));
        var b = document.createElement("button"); b.type = "button"; b.className = "btn-sub sm"; b.textContent = "복사";
        li._t = out;
        li.appendChild(o); li.appendChild(b);
        fl.appendChild(li);
      });
    }
    ft.addEventListener("input", drawF);
    fx.addEventListener("click", function () { ft.value = ""; drawF(); ft.focus(); });
    fl.addEventListener("click", function (ev) {
      var li = ev.target.closest("li");
      if (!li || !li._t) return;
      doCopy(li._t, li, "ok");
    });
    fl.addEventListener("keydown", function (ev) {
      var li = ev.target.closest && ev.target.closest("li");
      if (ev.key === "Enter" && li && li._t) doCopy(li._t, li, "ok");
    });
    drawF();
  }
})();
