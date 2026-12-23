/* ふるさと納税ナビ — 控除上限額の計算エンジン
   令和8年分の所得税／令和9年度の個人住民税の制度に対応（概算）
   ブラウザ / Node 共用 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Furusato = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ---------- 所得税の速算 ---------- */
  var BRACKETS = [
    { up: 1949000, rate: 0.05, sub: 0 },
    { up: 3299000, rate: 0.10, sub: 97500 },
    { up: 6949000, rate: 0.20, sub: 427500 },
    { up: 8999000, rate: 0.23, sub: 636000 },
    { up: 17999000, rate: 0.33, sub: 1536000 },
    { up: 39999000, rate: 0.40, sub: 2796000 },
    { up: Infinity, rate: 0.45, sub: 4796000 }
  ];
  function marginalRate(taxable) {
    for (var i = 0; i < BRACKETS.length; i++) if (taxable <= BRACKETS[i].up) return BRACKETS[i].rate;
    return 0.45;
  }
  function incomeTax(taxable) {
    if (taxable <= 0) return 0;
    for (var i = 0; i < BRACKETS.length; i++) {
      if (taxable <= BRACKETS[i].up) return Math.floor(taxable * BRACKETS[i].rate - BRACKETS[i].sub);
    }
    return 0;
  }

  /* ---------- 給与所得控除（令和8年分・9年分。最低保障74万円） ---------- */
  function salaryDeduction(income) {
    if (income < 2191000) return 740000;
    if (income < 2193000) return income - 1451000;
    if (income < 2196000) return income - 1453000;
    if (income < 2200000) return income - 1456000;
    if (income <= 3600000) return Math.floor(income * 0.30 + 80000);
    if (income <= 6600000) return Math.floor(income * 0.20 + 440000);
    if (income <= 8500000) return Math.floor(income * 0.10 + 1100000);
    return 1950000;
  }
  function salaryIncome(income) {
    var si = income - salaryDeduction(income);
    if (si < 0) si = 0;
    return Math.floor(si / 1000) * 1000; // 千円未満切り捨て
  }

  /* ---------- 基礎控除 ---------- */
  function baseDeductionIT(totalIncome) { // 所得税（令和8年分・9年分。本則62万円＋特例加算42万円／5万円）
    if (totalIncome <= 4890000) return 1040000;
    if (totalIncome <= 6550000) return 670000;
    if (totalIncome <= 23500000) return 620000;
    if (totalIncome <= 24000000) return 480000;
    if (totalIncome <= 24500000) return 320000;
    if (totalIncome <= 25000000) return 160000;
    return 0;
  }
  function baseDeductionRT(totalIncome) { // 住民税
    if (totalIncome <= 24000000) return 430000;
    if (totalIncome <= 24500000) return 290000;
    if (totalIncome <= 25000000) return 150000;
    return 0;
  }

  /* ---------- 配偶者控除（本人の合計所得による逓減） ---------- */
  function spouseDeduction(totalIncome, base) { // base: 380000(所得税) / 330000(住民税)
    if (totalIncome <= 9000000) return base;
    if (totalIncome <= 9500000) return Math.round(base * 26 / 38);
    if (totalIncome <= 10000000) return Math.round(base * 13 / 38);
    return 0;
  }

  /* ---------- 扶養控除 ---------- */
  var DEP = {
    general: { it: 380000, rt: 330000, label: '一般（16〜18歳・23〜69歳）' },
    specific: { it: 630000, rt: 450000, label: '特定（19〜22歳）' },
    elderly: { it: 480000, rt: 380000, label: '老人（70歳以上）' },
    parent: { it: 580000, rt: 450000, label: '同居老親等' }
  };

  /**
   * 入力
   *  income        給与収入（年収）
   *  family        'single' | 'dual' | 'spouse'（専業配偶者）
   *  depGeneral    一般扶養の人数
   *  depSpecific   特定扶養（19〜22歳）の人数
   *  depElderly    老人扶養（70歳以上・別居）の人数
   *  depParent     同居老親等の人数
   *  social        社会保険料（円）。null なら年収の15%で概算
   *  socialRate    概算に使う料率（既定 0.15）
   *  ideco         iDeCo・小規模企業共済等掛金
   *  medical       年間の医療費支払額（10万円を超えた分を控除）
   *  other         その他の所得控除（生命保険料・地震保険料など）
   *  housing       住宅ローン控除（年末残高×0.7%など、税額控除）
   */
  function simulate(p) {
    p = p || {};
    var income = Math.max(0, +p.income || 0);
    var salary = salaryIncome(income);
    var social = (p.social === '' || p.social == null) ? Math.round(income * (p.socialRate || 0.15)) : Math.max(0, +p.social);
    social = Math.floor(social / 1000) * 1000;

    var totalIncome = salary; // 給与所得以外の所得は考えない
    var baseIT = baseDeductionIT(totalIncome);
    var baseRT = baseDeductionRT(totalIncome);

    var family = p.family || 'single';
    var spouseIT = 0, spouseRT = 0;
    if (family === 'spouse') {
      spouseIT = spouseDeduction(totalIncome, 380000);
      spouseRT = spouseDeduction(totalIncome, 330000);
    }

    var nG = Math.max(0, +p.depGeneral || 0);
    var nS = Math.max(0, +p.depSpecific || 0);
    var nE = Math.max(0, +p.depElderly || 0);
    var nP = Math.max(0, +p.depParent || 0);
    var depIT = DEP.general.it * nG + DEP.specific.it * nS + DEP.elderly.it * nE + DEP.parent.it * nP;
    var depRT = DEP.general.rt * nG + DEP.specific.rt * nS + DEP.elderly.rt * nE + DEP.parent.rt * nP;

    var ideco = Math.max(0, +p.ideco || 0);
    var medicalPay = Math.max(0, +p.medical || 0);
    var medical = medicalPay > 100000 ? Math.min(2000000, medicalPay - 100000) : 0;
    var other = Math.max(0, +p.other || 0);

    var dedIT = baseIT + spouseIT + depIT + social + ideco + medical + other;
    var dedRT = baseRT + spouseRT + depRT + social + ideco + medical + other;

    var taxableIT = Math.max(0, salary - dedIT);
    taxableIT = Math.floor(taxableIT / 1000) * 1000;
    var taxableRT = Math.max(0, salary - dedRT);
    taxableRT = Math.floor(taxableRT / 1000) * 1000;

    var rate = marginalRate(taxableIT);
    var taxBefore = incomeTax(taxableIT);

    /* 住民税所得割（調整控除・均等割・森林環境税は含めない簡易計算） */
    var juminLevy = Math.floor(taxableRT * 0.10 / 100) * 100;
    var adj = 0;

    /* 住宅ローン控除（税額控除） */
    var housing = Math.max(0, +p.housing || 0);
    var taxAfter = Math.max(0, taxBefore - housing);
    var unused = Math.max(0, housing - taxBefore);
    var housingRT = Math.min(unused, Math.floor(taxableRT * 0.05), 136500);
    var juminLevyNet = Math.max(0, juminLevy - housingRT);

    /* 控除上限額 */
    var d = 0.9 - rate * 1.021;
    var limitRaw = d > 0 ? juminLevyNet * 0.2 / d : 0;
    var limit = Math.floor(limitRaw / 1000) * 1000 + 2000;
    if (juminLevyNet <= 0) limit = 2000;

    /* 上限額まで寄附したときの内訳 */
    var x = Math.max(0, limit - 2000);
    var taxCut = Math.floor(x * rate * 1.021);
    var rtBasic = Math.floor(x * 0.10);
    var rtSpecial = Math.min(Math.floor(x * d), Math.floor(juminLevyNet * 0.2));
    var totalCut = taxCut + rtBasic + rtSpecial;
    var netCost = 2000;

    return {
      income: income, salary: salary, salaryDeduction: salaryDeduction(income),
      social: social, baseIT: baseIT, baseRT: baseRT, spouseIT: spouseIT, spouseRT: spouseRT,
      depIT: depIT, depRT: depRT, ideco: ideco, medical: medical, other: other,
      dedIT: dedIT, dedRT: dedRT, taxableIT: taxableIT, taxableRT: taxableRT,
      rate: rate, taxBefore: taxBefore, taxAfter: taxAfter, housing: housing, housingRT: housingRT,
      juminLevyGross: juminLevy, juminLevy: juminLevyNet, adjust: adj,
      limit: limit, safe: Math.floor(limit * 0.9 / 1000) * 1000,
      gift: Math.floor(limit * 0.3 / 1000) * 1000,
      taxCut: taxCut, rtBasic: rtBasic, rtSpecial: rtSpecial, totalCut: totalCut, netCost: netCost
    };
  }

  /* ---------- 早見表の家族構成 ---------- */
  var PRESETS = [
    { key: 'single', label: '独身・共働き', p: { family: 'single' } },
    { key: 'couple', label: '夫婦（配偶者控除）', p: { family: 'spouse' } },
    { key: 'hs', label: '夫婦＋子1人（高校生）', p: { family: 'spouse', depGeneral: 1 } },
    { key: 'hsuni', label: '夫婦＋子2人（高校生・大学生）', p: { family: 'spouse', depGeneral: 1, depSpecific: 1 } },
    { key: 'parent', label: '夫婦＋子2人＋同居老親', p: { family: 'spouse', depGeneral: 1, depSpecific: 1, depParent: 1 } }
  ];

  function hayami(min, max, step) {
    var rows = [];
    for (var y = min; y <= max; y += step) {
      var r = { income: y, vals: {} };
      PRESETS.forEach(function (ps) {
        var q = {};
        for (var k in ps.p) q[k] = ps.p[k];
        q.income = y;
        r.vals[ps.key] = simulate(q).limit;
      });
      rows.push(r);
    }
    return rows;
  }

  function yen(n) { return Number(n).toLocaleString('ja-JP'); }

  return {
    BRACKETS: BRACKETS, DEP: DEP, PRESETS: PRESETS,
    marginalRate: marginalRate, incomeTax: incomeTax,
    salaryDeduction: salaryDeduction, salaryIncome: salaryIncome,
    baseDeductionIT: baseDeductionIT, baseDeductionRT: baseDeductionRT,
    simulate: simulate, hayami: hayami, yen: yen
  };
});
