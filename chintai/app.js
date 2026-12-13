/* すまい計算ラボ: 計算はすべてブラウザの中。保存は localStorage（smlab-）だけ。 */
(function () {
  "use strict";
  var $ = function (r, s) { return r.querySelector(s); };
  var $$ = function (r, s) { return Array.prototype.slice.call(r.querySelectorAll(s)); };
  var yen = function (n) { return Math.round(n).toLocaleString("ja-JP") + "円"; };
  var num = function (el) {
    if (!el) return 0;
    var v = String(el.value).replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); }).replace(/[^\d.]/g, "");
    var n = parseFloat(v);
    return isFinite(n) && n > 0 ? n : 0;
  };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem("smlab-" + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem("smlab-" + k, JSON.stringify(v)); } catch (e) { /* 保存できない環境 */ } }
  };
  function copy(text, msgEl) {
    var done = function () { if (msgEl) { msgEl.textContent = "コピーしました"; setTimeout(function () { msgEl.textContent = ""; }, 1800); } };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallback(); });
    } else fallback();
    function fallback() {
      var t = document.createElement("textarea");
      t.value = text; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
      document.body.appendChild(t); t.select();
      try { document.execCommand("copy"); done(); } catch (e) { if (msgEl) msgEl.textContent = "コピーできませんでした"; }
      document.body.removeChild(t);
    }
  }
  function bump(el) { el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); setTimeout(function () { el.classList.remove("bump"); }, 260); }
  // 金額の入力欄: フォーカスが外れたら3桁区切り
  $$(document, ".yen input[type=text]").forEach(function (el) {
    el.addEventListener("blur", function () { var n = num(el); el.value = n ? Math.round(n).toLocaleString("ja-JP") : ""; });
    el.addEventListener("focus", function () { var n = num(el); el.value = n ? String(Math.round(n)) : ""; });
  });
  function radio(root, name) { var r = $(root, "input[name=" + name + "]:checked"); return r ? parseFloat(r.value) : 0; }
  function setVal(root, name, v) {
    var el = $(root, "[name=" + name + "]");
    if (!el) return;
    if (el.type === "radio") { $$(root, "input[name=" + name + "]").forEach(function (r) { r.checked = r.value === String(v); }); }
    else if (el.type === "checkbox") el.checked = !!v;
    else if (el.tagName === "SELECT") el.value = String(v);
    else if (el.type === "number") el.value = v;
    else el.value = v ? Number(v).toLocaleString("ja-JP") : "";
  }

  /* ---------------- 初期費用 ---------------- */
  var shoki = $(document, "[data-tool=shoki]");
  if (shoki) {
    var COLORS = ["#0ca678", "#fab005", "#4c6ef5", "#15aabf", "#7950f2", "#f76707", "#e64980", "#868e96", "#20c997"];
    var PRESETS = {
      std: { rent: 70000, kanri: 5000, shiki: "1", rei: "1", chukai: "1", days: 15, hosho: "0.5", maeyachin: 1, free: 0, kasai: 20000, kagi: 16500, sonota: 0 },
      zero: { rent: 65000, kanri: 5000, shiki: "0", rei: "0", chukai: "1", days: 15, hosho: "1", maeyachin: 1, free: 0, kasai: 20000, kagi: 16500, sonota: 0 },
      city: { rent: 120000, kanri: 10000, shiki: "1", rei: "1", chukai: "1", days: 15, hosho: "0.5", maeyachin: 1, free: 0, kasai: 20000, kagi: 22000, sonota: 0 }
    };
    var calc = function () {
      var R = num($(shoki, "[name=rent]")), K = num($(shoki, "[name=kanri]")), M = R + K;
      var days = Math.min(31, num($(shoki, "[name=days]")));
      var free = $(shoki, "[name=free]").checked, mae = $(shoki, "[name=maeyachin]").checked;
      var ck = radio(shoki, "chukai");
      var items = [
        ["敷金", R * radio(shoki, "shiki"), "退去時に原状回復費などを引いて返ってくるお金"],
        ["礼金", R * radio(shoki, "rei"), "返ってこないお金。空室が長い物件や閑散期は交渉の余地あり"],
        ["仲介手数料（税込）", Math.floor(R * ck * 1.1), ck >= 1 ? "借主の負担は原則0.5ヶ月分＋税。1ヶ月分は事前に承諾した場合" : "法律上の原則どおりの金額"],
        ["日割り家賃（入居月）", Math.floor(M * days / 30), days + "日分。入居日を月末に寄せると安くなる"],
        ["前家賃（翌月分）", mae ? (free ? K : M) : 0, free ? "フリーレントで家賃は無料、管理費のみ" : "契約によっては不要なことも"],
        ["保証会社の初回保証料", Math.floor(M * parseFloat($(shoki, "[name=hosho]").value)), "会社・プランで違う。更新料もあるか確認"],
        ["火災保険", num($(shoki, "[name=kasai]")), "指定がなければ自分で選べる場合あり"],
        ["鍵交換", num($(shoki, "[name=kagi]")), "防犯のため交換するのが一般的"],
        ["その他（付帯サービス）", num($(shoki, "[name=sonota]")), "消毒・24時間サポートなどは任意のことが多い"]
      ];
      var total = items.reduce(function (s, it) { return s + it[1]; }, 0);
      var extra = num($(shoki, "[name=hikkoshi]")) + num($(shoki, "[name=kagu]"));
      return { R: R, items: items, total: total, extra: extra };
    };
    var last = null;
    var render = function () {
      var c = calc(); last = c;
      var tEl = $(shoki, "#r-total"), prev = tEl.textContent;
      tEl.textContent = yen(c.total);
      if (prev !== tEl.textContent) bump(tEl);
      var m = c.R ? "家賃の約" + (c.total / c.R).toFixed(1) + "ヶ月分" : "家賃を入れてください";
      if (c.extra) m += " ・ 引越し・家具家電を含めると " + yen(c.total + c.extra);
      $(shoki, "#r-months").textContent = m;
      var bar = "", leg = "", rows = "";
      c.items.forEach(function (it, i) {
        var col = COLORS[i % COLORS.length];
        if (it[1] > 0 && c.total > 0) {
          bar += '<i style="flex-grow:' + it[1] + ";background:" + col + '"></i>';
          leg += '<li><i style="background:' + col + '"></i>' + it[0].replace("（税込）", "") + " " + Math.round(it[1] / c.total * 100) + "%</li>";
        }
        rows += "<tr" + (it[1] ? "" : ' class="zero"') + "><td><b>" + it[0] + "</b><small>" + it[2] + "</small></td><td>" + yen(it[1]) + "</td></tr>";
      });
      if (c.extra) rows += "<tr><td><b>引越し・家具家電</b><small>契約の費用とは別に用意するお金</small></td><td>" + yen(c.extra) + "</td></tr>";
      $(shoki, "#r-bar").innerHTML = bar;
      $(shoki, "#r-legend").innerHTML = leg;
      $(shoki, "#r-rows").innerHTML = rows;
    };
    var memoRender = function () {
      var list = store.get("memo", []);
      $(shoki, "#memo").hidden = !list.length;
      $(shoki, "#memo-list").innerHTML = list.map(function (x) { return "<li><span>" + x.l + "</span><b>" + yen(x.t) + "</b></li>"; }).join("");
    };
    shoki.addEventListener("input", render);
    shoki.addEventListener("change", render);
    $$(shoki, "[data-preset]").forEach(function (b) {
      b.addEventListener("click", function () {
        var p = PRESETS[b.getAttribute("data-preset")];
        Object.keys(p).forEach(function (k) { setVal(shoki, k, p[k]); });
        $$(shoki, "[data-preset]").forEach(function (x) { x.classList.toggle("on", x === b); });
        render();
      });
    });
    shoki.addEventListener("click", function (ev) {
      var a = ev.target.closest("[data-act]");
      if (!a) return;
      var act = a.getAttribute("data-act"), c = last || calc();
      if (act === "copy") {
        var t = ["【賃貸の初期費用】合計 " + yen(c.total) + (c.R ? "（家賃の約" + (c.total / c.R).toFixed(1) + "ヶ月分）" : "")];
        c.items.forEach(function (it) { if (it[1]) t.push("・" + it[0] + "：" + yen(it[1])); });
        if (c.extra) t.push("・引越し・家具家電：" + yen(c.extra));
        t.push("（" + location.href.split("#")[0] + " で計算）");
        copy(t.join("\n"), $(shoki, "#r-msg"));
      } else if (act === "memo") {
        var list = store.get("memo", []);
        var lbl = "家賃" + (c.R / 10000).toFixed(c.R % 10000 ? 1 : 0) + "万・敷" + radio(shoki, "shiki") + "礼" + radio(shoki, "rei");
        list.unshift({ l: lbl, t: c.total });
        store.set("memo", list.slice(0, 3));
        memoRender();
        $(shoki, "#r-msg").textContent = "比較メモに保存しました";
        setTimeout(function () { $(shoki, "#r-msg").textContent = ""; }, 1800);
      } else if (act === "memo-clear") {
        store.set("memo", []);
        memoRender();
      }
    });
    render(); memoRender();
  }

  /* ---------------- 見積書チェック ---------------- */
  var mitsu = $(document, "[data-tool=mitsu]");
  if (mitsu) {
    var OPT = [["shodoku", "室内消毒・抗菌施工"], ["support", "24時間サポート"], ["shoka", "消火剤・防災セット"]];
    var mrender = function () {
      var save = 0, lines = [];
      OPT.forEach(function (o) {
        if ($(mitsu, "[name=" + o[0] + "]").checked) {
          var v = num($(mitsu, "[name=" + o[0] + "_v]"));
          save += v;
          lines.push("・" + o[1] + (v ? "（" + yen(v) + "）" : "") + "は任意でしょうか。必須でなければ、外していただくことは可能でしょうか。");
        }
      });
      if ($(mitsu, "[name=kasai]").checked) {
        var a = num($(mitsu, "[name=kasai_v]")), b = num($(mitsu, "[name=kasai_jibun]"));
        if (b && a > b) save += a - b;
        lines.push("・火災保険は、契約の条件を満たす保険をこちらで選んで加入してもよろしいでしょうか。");
      }
      if ($(mitsu, "[name=chukai]").checked) {
        var r = num($(mitsu, "[name=chukai_rent]"));
        save += Math.floor(r * 0.5 * 1.1);
        lines.push("・仲介手数料が家賃1ヶ月分＋税となっていますが、借主の負担は事前の承諾がない限り0.5ヶ月分＋税と伺いました。0.5ヶ月分＋税でお願いすることはできますでしょうか。");
      }
      var tEl = $(mitsu, "#m-total"), prev = tEl.textContent;
      tEl.textContent = yen(save);
      if (prev !== tEl.textContent) bump(tEl);
      var mail = "〇〇不動産\nご担当者様\n\nお世話になっております。〇〇（物件名・部屋番号）の見積書をお送りいただき、ありがとうございます。\n"
        + "契約に向けて前向きに検討しておりますが、契約の前にいくつか確認させてください。\n\n"
        + (lines.length ? lines.join("\n") : "・見積書の各項目について、必須のものと任意のものを教えていただけますでしょうか。")
        + "\n\nお手数をおかけしますが、ご確認のほどよろしくお願いいたします。\n\n（お名前）\n（電話番号）";
      $(mitsu, "#m-mail").value = mail;
    };
    mitsu.addEventListener("input", mrender);
    mitsu.addEventListener("change", mrender);
    mitsu.addEventListener("click", function (ev) {
      var a = ev.target.closest("[data-act=mail-copy]");
      if (a) copy($(mitsu, "#m-mail").value, $(mitsu, "#m-msg"));
    });
    mrender();
  }

  /* ---------------- 適正家賃 ---------------- */
  var ted = $(document, "[data-tool=tedori]");
  if (ted) {
    var LIV = ["food", "kounetsu", "tsushin", "kosai", "etc"];
    var trender = function () {
      var inc = num($(ted, "[name=income]")), ratio = radio(ted, "ratio");
      var liv = LIV.reduce(function (s, k) { return s + num($(ted, "[name=" + k + "]")); }, 0);
      var cho = num($(ted, "[name=chokin]"));
      var byRatio = Math.floor(inc * ratio / 1000) * 1000;
      var left = Math.floor((inc - liv - cho) / 1000) * 1000;
      var a = $(ted, "#t-ratio"), prev = a.textContent;
      a.textContent = yen(byRatio);
      if (prev !== a.textContent) bump(a);
      $(ted, "#t-ratio-s").textContent = "手取りの" + (ratio > 0.33 ? "3分の1" : Math.round(ratio * 100) + "%");
      $(ted, "#t-left").textContent = left > 0 ? yen(left) : "0円";
      var rent = Math.max(0, Math.min(byRatio, left));
      var rest = Math.max(0, inc - rent - liv - cho);
      var segs = [["家賃", rent, "#0ca678"], ["生活費", liv, "#4c6ef5"], ["貯金", cho, "#fab005"], ["残り", rest, "#ced4da"]];
      var sum = segs.reduce(function (s, x) { return s + x[1]; }, 0) || 1;
      $(ted, "#t-bar").innerHTML = segs.map(function (x) { return x[1] > 0 ? '<i style="flex-grow:' + x[1] + ";background:" + x[2] + '"></i>' : ""; }).join("");
      $(ted, "#t-legend").innerHTML = segs.map(function (x) { return '<li><i style="background:' + x[2] + '"></i>' + x[0] + " " + yen(x[1]) + " (" + Math.round(x[1] / sum * 100) + "%)</li>"; }).join("");
      var v = $(ted, "#t-verdict");
      v.classList.remove("ng");
      if (!inc) { v.textContent = "手取りの月収を入れてください。"; }
      else if (left <= 0) { v.classList.add("ng"); v.textContent = "生活費と貯金の合計が手取りを上回っています。生活費か貯金の金額を見直してみてください。"; }
      else if (left < byRatio) { v.classList.add("ng"); v.textContent = "生活費と貯金を先に取ると、家賃（管理費込み）は" + yen(left) + "までにすると安心です。割合の目安より" + yen(byRatio - left) + "低くなります。"; }
      else { v.textContent = "家賃（管理費込み）を" + yen(byRatio) + "にしても、生活費と貯金を払って毎月" + yen(left - byRatio) + "残ります。"; }
    };
    ted.addEventListener("input", trender);
    ted.addEventListener("change", trender);
    $$(ted, "[data-income]").forEach(function (b) {
      b.addEventListener("click", function () {
        setVal(ted, "income", b.getAttribute("data-income"));
        $$(ted, "[data-income]").forEach(function (x) { x.classList.toggle("on", x === b); });
        trender();
      });
    });
    trender();
  }

  /* ---------------- 内見チェック ---------------- */
  var nk = $(document, "[data-tool=naiken]");
  if (nk) {
    var boxes = $$(nk, "input[data-k]");
    var saved = store.get("naiken", []);
    boxes.forEach(function (b) { b.checked = saved.indexOf(b.getAttribute("data-k")) >= 0; });
    var nrender = function () {
      var on = boxes.filter(function (b) { return b.checked; });
      $(nk, "#n-count").textContent = on.length + "/" + boxes.length + " 完了";
      $(nk, "#n-prog").style.width = (on.length / boxes.length * 100) + "%";
      store.set("naiken", on.map(function (b) { return b.getAttribute("data-k"); }));
    };
    nk.addEventListener("change", nrender);
    nk.addEventListener("click", function (ev) {
      if (ev.target.closest("[data-act=naiken-reset]")) { boxes.forEach(function (b) { b.checked = false; }); nrender(); }
    });
    nrender();
  }
})();
