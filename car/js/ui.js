/* 차셈 화면: 입력하면 바로 계산 (버튼 없이) */
(function () {
  "use strict";
  var C = window.CALC;
  var form = document.querySelector("form.calc");
  if (!form || !C) return;
  var tool = form.getAttribute("data-tool");
  var out = document.getElementById("result");
  var KEY = "chasem-in-" + tool;

  function won(n) { return Math.round(n).toLocaleString("ko-KR") + "원"; }
  function kor(n) {
    n = Math.round(n); if (!n) return "";
    var eok = Math.floor(n / 1e8), man = Math.floor((n % 1e8) / 1e4), rest = n % 1e4, s = [];
    if (eok) s.push(eok.toLocaleString("ko-KR") + "억");
    if (man) s.push(man.toLocaleString("ko-KR") + "만");
    if (rest && !eok) s.push(rest.toLocaleString("ko-KR"));
    return s.join(" ") + "원";
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function el(name) { return form.elements[name]; }
  function num(name) { var e = el(name); if (!e) return 0; var v = parseFloat(String(e.value).replace(/[^0-9.\-]/g, "")); return isFinite(v) ? v : 0; }
  function val(name) { var e = el(name); return e ? (e.value != null ? e.value : "") : ""; }
  function chk(name) { var e = el(name); return !!(e && e.checked); }
  function rows(list) {
    return '<dl class="res">' + list.filter(Boolean).map(function (r) {
      return '<div' + (r[2] ? ' class="hl"' : "") + "><dt>" + esc(r[0]) + "</dt><dd>" + esc(r[1]) + "</dd></div>";
    }).join("") + "</dl>";
  }
  function big(label, n, sub) {
    return '<div class="big"><small>' + esc(label) + '</small><b data-n="' + Math.round(n) + '">' + won(n) + "</b>" + (sub ? "<p>" + esc(sub) + "</p>" : "") + "</div>";
  }
  function note(t) { return '<p class="note">' + t + "</p>"; }
  function bars(items, max) {
    return '<div class="bars">' + items.map(function (x) {
      var w = max > 0 ? Math.max(2, Math.round(x.v / max * 100)) : 0;
      return '<div class="bar"><span class="k">' + esc(x.k) + '</span><span class="v">' + won(x.v) + '</span><i style="--w:' + w + '%"' + (x.c ? ' class="' + x.c + '"' : "") + "></i></div>";
    }).join("") + "</div>";
  }

  /* 큰 숫자가 부드럽게 바뀜 */
  var last = {};
  function animate() {
    Array.prototype.forEach.call(out.querySelectorAll(".big b[data-n]"), function (b, i) {
      var to = +b.getAttribute("data-n"), from = last[i] == null ? to * 0.6 : last[i];
      last[i] = to;
      if (from === to || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      var t0 = performance.now(), d = 420;
      (function step(t) {
        var p = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - p, 3);
        b.textContent = won(from + (to - from) * e);
        if (p < 1) requestAnimationFrame(step);
      })(t0);
    });
  }
  function show(html) { out.innerHTML = html; out.hidden = false; animate(); }

  function ccShow() { var c = el("cc"), l = c && c.closest("label"); if (l) l.hidden = val("fuel") === "ev"; }
  var H = {};
  var YEAR = function () { return +val("taxYear") || 2027; };

  H.tax = function () {
    ccShow();
    var fuel = val("fuel"), r = C.carTax({ fuel: fuel, cc: num("cc"), regYear: +val("regYear"), taxYear: YEAR() });
    if (fuel !== "ev" && !num("cc")) return show(note("배기량(cc)을 넣어 주세요."));
    var p = C.prepay(r.total, 1, 0.05, YEAR());
    show(big(YEAR() + "년 1년 자동차세", r.total, r.tax <= 100000 ? "자동차세가 10만 원 이하라 보통 6월에 한 번에 내요" : "6월 " + won(r.first) + " · 12월 " + won(r.second) + " 두 번 나눠 내요") + rows([
      fuel === "ev" ? ["자동차세 (전기·수소차 정액)", won(r.base)] : ["자동차세 (" + num("cc").toLocaleString() + "cc × " + r.rate + "원)", won(r.base)],
      r.cut ? ["차령 " + r.age + "년차 경감 (" + Math.round(r.cut * 100) + "%)", "−" + won(r.base - r.tax)] : ["차령 경감", "없음 (" + r.age + "년차)"],
      ["지방교육세 (자동차세의 30%)", won(r.edu)],
      ["1월에 한 번에 내면 (공제 5% 가정)", won(p.pay) + " · " + won(p.discount) + " 절약", true]
    ]) + '<a class="next" href="../car-tax-prepay/?cc=' + num("cc") + "&fuel=" + fuel + "&reg=" + val("regYear") + '">연납 달마다 얼마나 아끼는지 보기 →</a>');
  };

  H.prepay = function () {
    ccShow();
    var fuel = val("fuel"), y = YEAR(), rate = num("rate") / 100;
    var r = C.carTax({ fuel: fuel, cc: num("cc"), regYear: +val("regYear"), taxYear: y });
    if (fuel !== "ev" && !num("cc")) return show(note("배기량(cc)을 넣어 주세요."));
    var m = +val("month") || 1, p = C.prepay(r.total, m, rate, y), MS = r.tax <= 100000 ? [1, 3] : [1, 3, 6, 9];
    if (MS.indexOf(m) < 0) return show(note("자동차세가 10만 원 이하면 보통 6월에 1년 치가 한 번에 나와서, 6월·9월 연납은 해당이 없어요. 1월이나 3월을 골라 보세요."));
    var tbl = '<table class="tbl"><thead><tr><th>신청 달</th><th>아끼는 돈</th><th>그때 낼 돈</th></tr></thead><tbody>' + MS.map(function (k) {
      var q = C.prepay(r.total, k, rate, y);
      return "<tr" + (k === m ? ' class="on"' : "") + "><td>" + k + "월</td><td>" + won(q.discount) + "</td><td>" + won(q.pay) + "</td></tr>";
    }).join("") + "</tbody></table>";
    show(big(m + "월에 연납하면 아끼는 돈", p.discount, "실제 할인율 약 " + (p.effective * 100).toFixed(2) + "%") + rows([
      ["1년 자동차세 (교육세 포함)", won(r.total)],
      ["공제 기간", (m + 1) + "월 1일 ~ 12월 31일 (" + p.left + "일)"],
      [m === 9 ? "9월에 낼 돈 (12월분만)" : m + "월에 낼 돈", won(p.pay), true]
    ]) + tbl + note("공제율은 " + (rate * 100).toFixed(1) + "%로 계산했어요. " + y + "년 공제율은 발표되면 위택스 안내를 따라 주세요."));
  };

  H.acq = function () {
    var cat = val("cat"), kind = val("kind");
    var evRow = form.querySelector("[data-show=ev]"); if (evRow) evRow.hidden = !(cat === "ev" && kind === "new");
    if (!num("price")) return show(note("차 값을 넣어 주세요."));
    var r = C.acqTax({ kind: kind, price: num("price"), cat: cat, kids: +val("kids"), evCap: +val("evCap") });
    show(big("낼 취득세", r.pay, kind === "new" ? "부가세를 뺀 공급가액에 세율을 곱해요" : "거래 금액이 시가표준액보다 낮으면 시가표준액으로 매겨져요") + rows([
      [kind === "new" ? "과세표준 (차 값 ÷ 1.1)" : "과세표준 (거래 금액)", won(r.base)],
      ["세율", Math.round(r.rate * 100) + "%"],
      ["취득세", won(r.tax)],
      r.cut ? [r.cutName, "−" + won(r.cut)] : null,
      ["낼 취득세", won(r.pay), true]
    ]) + note("등록할 때는 취득세 말고도 공채(지역마다 다름), 번호판, 인지대가 더 들어요.") +
      '<a class="next" href="../car-installment/?price=' + num("price") + '">이 차를 할부로 사면 매달 얼마인지 보기 →</a>');
  };

  H.loan = function () {
    var price = num("price"), down = num("down");
    if (!price) return show(note("차 값을 넣어 주세요."));
    if (down >= price) return show(note("선수금이 차 값보다 커요."));
    var r = C.loan({ price: price, down: down, rate: num("rate"), months: +val("months") });
    var tbl = '<table class="tbl"><thead><tr><th>회차</th><th>이자</th><th>남은 원금</th></tr></thead><tbody>' + r.rows.map(function (x) {
      return "<tr><td>" + x.k + "회</td><td>" + won(x.interest) + "</td><td>" + won(x.bal) + "</td></tr>";
    }).join("") + "</tbody></table>";
    show(big("매달 낼 돈", r.monthly, r.months + "개월 동안 원리금 균등") + rows([
      ["할부 원금", won(r.principal)],
      ["총 이자", won(r.interest)],
      ["선수금 포함 총 비용", won(r.total), true]
    ]) + tbl + '<a class="next" href="../acquisition-tax/?price=' + price + '">이 차 취득세도 계산하기 →</a>');
  };

  H.fuel = function () {
    if (!num("eff")) return show(note("연비를 넣어 주세요."));
    var r = C.fuel({ km: num("km"), round: chk("round"), eff: num("eff"), price: num("price"), people: num("people") });
    show(big(r.people > 1 ? "한 사람당 기름값" : "기름값", r.people > 1 ? r.each : r.cost, r.km.toLocaleString() + "km를 달릴 때") + rows([
      ["필요한 연료", r.liters.toFixed(1) + "L"],
      ["전체 기름값", won(r.cost), true],
      r.people > 1 ? [r.people + "명이 나누면 (10원 올림)", won(r.each)] : null,
      ["1km당", won(r.perKm)]
    ]));
  };

  H.compare = function () {
    var r = C.compare({ km: num("km"), gasEff: num("gasEff"), gasPrice: num("gasPrice"), hybEff: num("hybEff"), evEff: num("evEff"), kwhPrice: num("kwhPrice") });
    var max = Math.max(r.gas, r.hybrid, r.ev);
    show(big("전기차로 바꾸면 1년에 아끼는 연료비", r.saveEv, "매달 약 " + won(r.saveEv / 12)) +
      bars([{ k: "휘발유차", v: r.gas, c: "g" }, { k: "하이브리드", v: r.hybrid, c: "h" }, { k: "전기차", v: r.ev, c: "e" }], max) + rows([
      ["하이브리드로 바꾸면", won(r.saveHyb) + " 절약 / 1년"],
      ["전기차로 바꾸면", won(r.saveEv) + " 절약 / 1년", true]
    ]) + note("연료비만 비교했어요. 차 값 차이, 보험료, 자동차세(전기차 13만 원)는 유지비 계산기에서 함께 볼 수 있어요."));
  };

  H.upkeep = function () {
    ccShow();
    var fuel = val("fuel");
    var r = C.upkeep({ fuel: fuel, cc: num("cc"), regYear: +val("regYear"), taxYear: 2027, km: num("km"), eff: num("eff"),
      fuelPrice: num("fuelPrice"), kwhPrice: num("fuelPrice"), insurance: num("insurance"), repair: num("repair"), parking: num("parking"), installment: num("installment") });
    var effLab = form.querySelector("[data-eff]"); if (effLab) effLab.textContent = fuel === "ev" ? "전비 (km/kWh)" : "연비 (km/L)";
    var prLab = form.querySelector("[data-price]"); if (prLab) prLab.textContent = fuel === "ev" ? "충전 요금 (원/kWh)" : "기름값 (원/L)";
    var items = r.items.filter(function (x) { return x.v > 0; }).sort(function (a, b) { return b.v - a.v; });
    show(big("한 달 유지비", r.month, "1년 " + won(r.year) + " · 1km당 " + won(r.perKm)) +
      bars(items, items.length ? items[0].v : 0) + note("자동차세는 2027년 기준, 배기량과 차령으로 계산했어요."));
  };

  H.fine = function () {
    var school = val("zone") === "school";
    var vRow = form.querySelector("[data-show=vehicle]"); if (vRow) vRow.hidden = school;
    var over = num("speed") - num("limit");
    if (!num("limit") || !num("speed")) return show(note("제한 속도와 달린 속도를 넣어 주세요."));
    if (over <= 0) return show(note("제한 속도를 넘지 않았어요. 단속 대상이 아니에요."));
    var r = C.speeding({ over: over, zone: school ? "school" : "normal", vehicle: val("vehicle") });
    show(big("카메라 단속 과태료", r.fine, Math.round(r.over) + "km/h 초과" + (school ? " · 어린이보호구역" : "")) + rows([
      ["의견 진술 기간에 미리 내면 (20% 감경)", won(r.early), true],
      r.ticket != null ? ["경찰 현장 단속 범칙금", won(r.ticket)] : (r.criminal ? ["경찰 현장 단속", "범칙금이 아닌 형사처벌 대상"] : ["경찰 현장 단속 범칙금", "승합차는 따로 확인"]),
      r.points != null ? ["벌점 (현장 단속)", r.points ? r.points + "점" : "없음"] : ["벌점 (현장 단속)", "일반도로의 2배"]
    ]) + note("과태료는 차 주인에게, 범칙금과 벌점은 운전한 사람에게 매겨져요." + (r.criminal ? " 80km/h를 넘게 과속하면 벌금 같은 형사처벌을 받을 수 있어요." : "")));
  };

  /* 입력 기억, 주소로 받은 값 채우기 */
  function save() { var o = {}; Array.prototype.forEach.call(form.elements, function (e) { if (!e.name) return; if (e.type === "radio") { if (e.checked) o[e.name] = e.value; } else if (e.type === "checkbox") o[e.name] = e.checked; else o[e.name] = e.value; }); try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (x) {} }
  function setv(name, v) {
    var e = form.elements[name]; if (!e || v == null) return;
    if (e.length && e[0] && e[0].type === "radio") Array.prototype.forEach.call(e, function (r) { r.checked = r.value === String(v); });
    else if (e.type === "checkbox") e.checked = !!v; else e.value = v;
  }
  if (el("evCap")) { var yr = new Date().getFullYear(); setv("evCap", yr <= 2026 ? "140" : yr === 2027 ? "90" : "70"); }  // 취득 연도에 맞는 한도
  try { var saved = JSON.parse(localStorage.getItem(KEY) || "null"); if (saved) Object.keys(saved).forEach(function (k) { setv(k, saved[k]); }); } catch (x) {}
  var qs = new URLSearchParams(location.search);
  if (qs.get("cc")) setv("cc", qs.get("cc"));
  if (qs.get("fuel")) setv("fuel", qs.get("fuel"));
  if (qs.get("reg")) setv("regYear", qs.get("reg"));
  if (qs.get("price") && el("price") && /money/.test(el("price").className)) setv("price", qs.get("price"));

  /* 금액칸: 쉼표 + 한글 단위 */
  Array.prototype.forEach.call(form.querySelectorAll("input.money"), function (e) {
    var hint = document.createElement("span"); hint.className = "hint"; e.parentNode.appendChild(hint);
    function fmt() { var raw = String(e.value).replace(/[^0-9]/g, ""); e.value = raw ? (+raw).toLocaleString("ko-KR") : ""; hint.textContent = kor(+raw || 0); }
    e.addEventListener("input", fmt); fmt();
  });

  var timer;
  function run() { try { H[tool](); } catch (x) { show(note("값을 다시 확인해 주세요.")); } }
  form.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(function () { run(); save(); }, 120); });
  form.addEventListener("change", function () { run(); save(); });
  form.addEventListener("submit", function (ev) { ev.preventDefault(); run(); out.scrollIntoView({ behavior: "smooth", block: "start" }); });
  run();
})();
