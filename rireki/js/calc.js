/* 履歴書ラボ — 和暦・学歴・年齢の計算エンジン（ブラウザ / Node 共用） */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Rireki = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ---------- 元号 ---------- */
  var ERAS = [
    { name: '令和', y: 2019, m: 5, d: 1 },
    { name: '平成', y: 1989, m: 1, d: 8 },
    { name: '昭和', y: 1926, m: 12, d: 25 },
    { name: '大正', y: 1912, m: 7, d: 30 },
    { name: '明治', y: 1868, m: 1, d: 25 }
  ];
  var ERA_NAMES = ERAS.map(function (e) { return e.name; }).reverse(); // 明治→令和

  function cmp(a, b) { return (a.y - b.y) || (a.m - b.m) || (a.d - b.d); }
  function eraOf(y, m, d) {
    var t = { y: y, m: m || 1, d: d || 1 };
    for (var i = 0; i < ERAS.length; i++) {
      if (cmp(t, ERAS[i]) >= 0) return ERAS[i];
    }
    return null;
  }
  function eraEnd(e) {
    var i = ERAS.indexOf(e);
    if (i <= 0) return null; // 令和に終わりはない
    var p = ERAS[i - 1];
    var prev = new Date(p.y, p.m - 1, p.d);
    prev.setDate(prev.getDate() - 1);
    return { y: prev.getFullYear(), m: prev.getMonth() + 1, d: prev.getDate() };
  }
  function eraYear(e, y) { return y - e.y + 1; }
  function eraYearText(e, y) {
    var n = eraYear(e, y);
    return e.name + (n === 1 ? '元' : n) + '年';
  }

  /* 年月（日なし）での元号表記。月をまたいで元号が変わる月は「昭和64年／平成元年」のように併記 */
  function eraMonth(y, m) {
    var last = new Date(y, m, 0).getDate();
    var e1 = eraOf(y, m, 1), e2 = eraOf(y, m, last);
    if (e1 && e2 && e1.name === e2.name) return eraYearText(e1, y);
    if (e1 && e2) return eraYearText(e1, y) + '／' + eraYearText(e2, y);
    return y + '年';
  }
  function eraMonthShort(y, m) { // 「令和8年4月」向け（境界月は代表日で）
    var e = eraOf(y, m, 1);
    return (e ? eraYearText(e, y) : y + '年');
  }

  /* 和暦 → 西暦。存在しない年月日は null */
  function toSeireki(eraName, n, m, d) {
    var e = null;
    for (var i = 0; i < ERAS.length; i++) if (ERAS[i].name === eraName) e = ERAS[i];
    if (!e) return null;
    var y = e.y + (n - 1);
    var em = eraEnd(e);
    if (d) {
      var t = { y: y, m: m, d: d };
      var dt = new Date(y, m - 1, d);
      if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
      if (cmp(t, e) < 0) return null;
      if (em && cmp(t, em) > 0) return null;
      return { y: y, m: m, d: d };
    }
    if (em && y > em.y) return null;
    var em2 = eraEnd(e);
    return { y: y, m: m || (y === e.y ? e.m : 1), d: null };
  }

  /* ---------- 干支 ---------- */
  var ETO = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var KAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  function mod(n, m) { return ((n % m) + m) % m; }
  function eto(y) { return ETO[mod(y - 4, 12)]; }
  function kanshi(y) { return KAN[mod(y - 4, 10)] + ETO[mod(y - 4, 12)]; }

  /* ---------- 年齢 ---------- */
  function fullAge(b, t) {
    var a = t.y - b.y;
    if (t.m < b.m || (t.m === b.m && t.d < b.d)) a--;
    return a;
  }
  function kazoedoshi(b, t) { return t.y - b.y + 1; }

  /* ---------- 学歴 ---------- */
  function isEarlyBorn(b) {
    return b.m < 4 || (b.m === 4 && b.d === 1);
  }
  function cohortYear(b) {
    // 4/2〜12/31 生まれはその年、1/1〜4/1 生まれ（早生まれ）は前年が同学年
    return (b.m > 4 || (b.m === 4 && b.d >= 2)) ? b.y : b.y - 1;
  }

  /* 満年齢（4月1日時点） */
  function ageOnApr1(b, y) { return y - b.y - (isEarlyBorn(b) ? 1 : 0) + 0; }
  function ageAt(b, y, m, d) { return fullAge(b, { y: y, m: m, d: d }); }

  /**
   * 学歴の年表
   * opt.ronin  : 高校卒業後の浪人・留年など（大学進学を遅らせた年数）
   * opt.leave  : 大学（学部）での留年・休学年数
   */
  function schoolTable(b, opt) {
    opt = opt || {};
    var ronin = Math.max(0, Math.min(8, opt.ronin || 0));
    var leave = Math.max(0, Math.min(8, opt.leave || 0));
    var E = cohortYear(b) + 7;              // 小学校入学年
    var uni = E + 12 + ronin;               // 大学入学年
    var uniOut = uni + 4 + leave;           // 大学卒業年
    var rows = [
      { key: 'elem', name: '小学校', inY: E, outY: E + 6, tag: '義務教育' },
      { key: 'jhs', name: '中学校', inY: E + 6, outY: E + 9, tag: '義務教育' },
      { key: 'hs', name: '高校（全日制）', inY: E + 9, outY: E + 12, tag: '' },
      { key: 'uni', name: '大学（4年制）', inY: uni, outY: uniOut, tag: '学部' },
      { key: 'jc', name: '短期大学（2年）', inY: uni, outY: uni + 2, tag: '' },
      { key: 'sen2', name: '専門学校（2年）', inY: uni, outY: uni + 2, tag: '' },
      { key: 'sen3', name: '専門学校（3年）', inY: uni, outY: uni + 3, tag: '' },
      { key: 'sen4', name: '専門学校（4年）', inY: uni, outY: uni + 4, tag: '高度専門士' },
      { key: 'gradM', name: '大学院（修士2年）', inY: uniOut, outY: uniOut + 2, tag: '' },
      { key: 'gradD', name: '大学院（博士3年）', inY: uniOut + 2, outY: uniOut + 5, tag: '' }
    ];
    rows.forEach(function (r) {
      r.inAge = ageAt(b, r.inY, 4, 1);
      r.outAge = ageAt(b, r.outY, 3, 31);
    });
    return { entry: E, uni: uni, uniOut: uniOut, rows: rows, early: isEarlyBorn(b), cohort: cohortYear(b) };
  }

  /* 「平成31年4月」形式 / 「2019年4月」形式 */
  function ymLabel(y, m, style) {
    if (style === 'seireki') return y + '年' + m + '月';
    return eraMonthShort(y, m) + m + '月';
  }

  /* 履歴書の学歴欄に貼るテキスト */
  function resumeText(b, opt) {
    opt = opt || {};
    var t = schoolTable(b, opt);
    var style = opt.style || 'wareki';
    var g = opt.gakko || {};
    var elem = t.rows[0], jhs = t.rows[1], hs = t.rows[2], uni = t.rows[3];
    var n = {
      elem: g.elem || '○○小学校',
      jhs: g.jhs || '○○中学校',
      hs: g.hs || '○○高等学校',
      uni: g.uni || '○○大学 ○○学部○○学科'
    };
    var L = [];
    [elem, jhs, hs, uni].forEach(function (r) {
      var key = r.key === 'uni' ? 'uni' : r.key;
      L.push(ymLabel(r.inY, 4, style) + '\u3000' + n[key] + '\u3000入学');
      L.push(ymLabel(r.outY, 3, style) + '\u3000' + n[key] + '\u3000卒業');
    });
    return L.join('\n');
  }

  return {
    ERAS: ERAS, ERA_NAMES: ERA_NAMES, ETO: ETO,
    eraOf: eraOf, eraEnd: eraEnd, eraYear: eraYear, eraYearText: eraYearText,
    eraMonth: eraMonth, eraMonthShort: eraMonthShort, toSeireki: toSeireki,
    eto: eto, kanshi: kanshi, fullAge: fullAge, kazoedoshi: kazoedoshi,
    isEarlyBorn: isEarlyBorn, cohortYear: cohortYear, ageAt: ageAt, ageOnApr1: ageOnApr1,
    schoolTable: schoolTable, ymLabel: ymLabel, resumeText: resumeText
  };
});
