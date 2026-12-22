/* 차셈 계산 함수 (화면과 분리, node 테스트 가능) */
(function (root) {
  "use strict";
  var f10 = function (n) { return Math.floor(n / 10 + 1e-9) * 10; };
  var leap = function (y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; };

  /* 자동차세 (비영업용 승용) */
  function ccRate(cc) { return cc <= 1000 ? 80 : cc <= 1600 ? 140 : 200; }
  function carTax(o) {
    var y = o.taxYear || 2027, base;
    if (o.fuel === "ev") base = 100000; else base = Math.max(0, +o.cc || 0) * ccRate(+o.cc || 0);
    var age = o.regYear ? Math.max(1, y - o.regYear + 1) : 1;
    // 차령 경감은 지방세법 제127조 1항 2호: 배기량 과세 승용차만. 전기·수소차(3호)는 정액
    var cut = o.fuel !== "ev" && age >= 3 ? Math.min(0.05 * (age - 2), 0.5) : 0;
    var tax = f10(base * (1 - cut));
    var edu = f10(tax * 0.3);
    var total = tax + edu;
    var h1 = f10(total / 2);
    return { base: base, rate: o.fuel === "ev" ? 0 : ccRate(+o.cc || 0), age: age, cut: cut, tax: tax, edu: edu, total: total,
             first: h1, second: total - h1 };
  }

  /* 연납 할인: 신청 달 다음 달 1일 ~ 12월 31일 일수만큼 공제 */
  function prepay(total, month, rate, year) {
    year = year || 2027; rate = rate == null ? 0.05 : rate;
    var days = leap(year) ? 366 : 365;
    var start = Date.UTC(year, month, 1), end = Date.UTC(year + 1, 0, 1);
    var left = Math.round((end - start) / 864e5);
    var disc = f10(total * rate * left / days);
    var half = f10(total / 2);
    // 9월에는 1기분(6월)을 이미 냈으므로 2기분만 냄
    var pay = month === 9 ? (total - half) - disc : total - disc;
    return { left: left, days: days, discount: disc, pay: pay, effective: total ? disc / total : 0 };
  }

  /* 취득세 */
  var ACQ_RATE = { car: 0.07, light: 0.04, van: 0.05, ev: 0.07, hydrogen: 0.07 };
  function acqTax(o) {
    var price = Math.max(0, +o.price || 0);
    var base = o.kind === "used" ? price : Math.floor(price * 10 / 11 + 1e-6);
    var rate = ACQ_RATE[o.cat] || 0.07;
    var tax = f10(base * rate);
    var cuts = [];
    if (o.cat === "light") cuts.push({ name: "경차 감면", v: Math.min(tax, 750000) });
    if (o.cat === "ev" && o.kind !== "used" && +o.evCap > 0) cuts.push({ name: "전기차 감면", v: Math.min(tax, +o.evCap * 10000) });
    if (o.cat === "hydrogen" && o.kind !== "used") cuts.push({ name: "수소차 감면", v: Math.min(tax, 1400000) });
    if (+o.kids >= 3) cuts.push({ name: "다자녀(3명 이상) 감면", v: Math.min(tax, 1400000) });
    else if (+o.kids === 2) cuts.push({ name: "다자녀(2명) 감면", v: Math.min(f10(tax * 0.5), 700000) });
    var best = cuts.reduce(function (a, c) { return c.v > a.v ? c : a; }, { name: "", v: 0 });
    return { base: base, rate: rate, tax: tax, cut: best.v, cutName: best.name, pay: tax - best.v };
  }

  /* 할부 (원리금균등) */
  function loan(o) {
    var P = Math.max(0, (+o.price || 0) - (+o.down || 0)), n = Math.max(1, Math.round(+o.months || 1)), r = (+o.rate || 0) / 1200;
    var m = r ? P * r / (1 - Math.pow(1 + r, -n)) : P / n;
    var bal = P, rows = [], interest = 0;
    for (var i = 1; i <= n; i++) {
      var it = bal * r, pr = m - it;
      bal = Math.max(0, bal - pr); interest += it;
      if (i <= 3 || i % 12 === 0 || i === n) rows.push({ k: i, pay: Math.round(m), interest: Math.round(it), principal: Math.round(pr), bal: Math.round(bal) });
    }
    return { principal: P, monthly: Math.round(m), interest: Math.round(interest), total: Math.round(m * n) + (+o.down || 0), months: n, rows: rows };
  }

  /* 유류비 */
  function fuel(o) {
    var km = Math.max(0, +o.km || 0) * (o.round ? 2 : 1);
    var L = (+o.eff > 0) ? km / +o.eff : 0;
    var cost = Math.round(L * (+o.price || 0));
    var ppl = Math.max(1, Math.round(+o.people || 1));
    return { km: km, liters: L, cost: cost, each: Math.ceil(cost / ppl / 10) * 10, people: ppl, perKm: km ? cost / km : 0 };
  }

  /* 연료비 비교 (1년) */
  function compare(o) {
    var km = Math.max(0, +o.km || 0);
    var gas = o.gasEff > 0 ? km / o.gasEff * o.gasPrice : 0;
    var hyb = o.hybEff > 0 ? km / o.hybEff * o.gasPrice : 0;
    var ev = o.evEff > 0 ? km / o.evEff * o.kwhPrice : 0;
    return { gas: Math.round(gas), hybrid: Math.round(hyb), ev: Math.round(ev), saveEv: Math.round(gas - ev), saveHyb: Math.round(gas - hyb) };
  }

  /* 연간 유지비 */
  function upkeep(o) {
    var t = carTax({ fuel: o.fuel, cc: o.cc, regYear: o.regYear, taxYear: o.taxYear });
    var perUnit = o.fuel === "ev" ? (o.kwhPrice || 0) : (o.fuelPrice || 0);
    var fuelY = o.eff > 0 ? Math.round((+o.km || 0) / o.eff * perUnit) : 0;
    var items = [
      { k: "연료·충전비", v: fuelY },
      { k: "자동차보험", v: Math.round(+o.insurance || 0) },
      { k: "자동차세", v: t.total },
      { k: "정비·소모품", v: Math.round(+o.repair || 0) },
      { k: "주차·통행료", v: Math.round((+o.parking || 0) * 12) },
      { k: "할부·리스", v: Math.round((+o.installment || 0) * 12) }
    ];
    var y = items.reduce(function (a, b) { return a + b.v; }, 0);
    return { items: items, year: y, month: Math.round(y / 12), perKm: o.km > 0 ? y / o.km : 0, tax: t };
  }

  /* 속도위반 과태료·범칙금 (승용 기준, 승합 과태료) */
  var BANDS = [20, 40, 60, Infinity];
  function band(over) { for (var i = 0; i < BANDS.length; i++) if (over <= BANDS[i]) return i; return 3; }
  var T = {
    normal: { car: [40000, 70000, 100000, 130000], van: [40000, 80000, 110000, 140000], ticket: [30000, 60000, 90000, 120000] },
    school: { car: [70000, 100000, 130000, 160000], ticket: [60000, 90000, 120000, 150000] }
  };
  function speeding(o) {
    var over = Math.max(1, Math.round(+o.over || 0));
    var b = band(over), zone = o.zone === "school" ? "school" : "normal";
    var veh = zone === "school" ? "car" : (o.vehicle === "van" ? "van" : "car");
    var fine = T[zone][veh][b];
    var ticket = (veh === "car") ? T[zone].ticket[b] : null;
    var pts = over <= 20 ? 0 : over <= 40 ? 15 : over <= 60 ? 30 : over <= 80 ? 60 : over <= 100 ? 80 : 100;
    if (zone === "school") pts = [15, 30, 60, 120][b];
    return { over: over, band: b, zone: zone, vehicle: veh, fine: fine, early: Math.round(fine * 0.8), ticket: over > 80 ? null : ticket,
             points: pts, criminal: over > 80 };
  }

  var api = { carTax: carTax, prepay: prepay, acqTax: acqTax, loan: loan, fuel: fuel, compare: compare, upkeep: upkeep, speeding: speeding, ccRate: ccRate };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.CALC = api;
})(this);
