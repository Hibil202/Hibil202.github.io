/* 履歴書ラボ — 画面の動作 */
(function () {
  'use strict';
  var R = window.Rireki;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$ (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmt(n) { return Number(n).toLocaleString('ja-JP'); }
  function today() { var d = new Date(); return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() }; }
  function daysIn(y, m) { return new Date(y, m, 0).getDate(); }

  /* ---------- 日付セレクト ---------- */
  function datePick(host, opt) {
    opt = opt || {};
    var minY = opt.minY || 1900, maxY = opt.maxY || 2035;
    var d0 = opt.value || null;
    var ys = '<select name="y" aria-label="年"><option value="">----</option>';
    for (var y = maxY; y >= minY; y--) ys += '<option value="' + y + '"' + (d0 && d0.y === y ? ' selected' : '') + '>' + y + '年</option>';
    ys += '</select>';
    var ms = '<select name="m" aria-label="月"><option value="">--</option>';
    for (var m = 1; m <= 12; m++) ms += '<option value="' + m + '"' + (d0 && d0.m === m ? ' selected' : '') + '>' + m + '月</option>';
    ms += '</select>';
    host.innerHTML = '<span class="sel">' + ys + '</span><span class="sel">' + ms + '</span><span class="sel day"></span>';
    var yS = $('select[name=y]', host), mS = $('select[name=m]', host), dHost = $('.day', host);
    function fillDays() {
      var y = +yS.value, m = +mS.value, max = (y && m) ? daysIn(y, m) : 31, cur = +(dHost.getAttribute('data-d') || (d0 && d0.d) || 0);
      var h = '<select name="d" aria-label="日"><option value="">--</option>';
      for (var d = 1; d <= max; d++) h += '<option value="' + d + '"' + (cur === d ? ' selected' : '') + '>' + d + '日</option>';
      dHost.innerHTML = h + '</select>';
      dHost.onchange = function () { dHost.setAttribute('data-d', $('select', dHost).value); var sel = host; sel.dispatchEvent(new CustomEvent('datechange', { bubbles: true })); };
      $('select', dHost).addEventListener('change', function () { host.dispatchEvent(new CustomEvent('datechange', { bubbles: true })); });
    }
    yS.addEventListener('change', function () { fillDays(); host.dispatchEvent(new CustomEvent('datechange', { bubbles: true })); });
    mS.addEventListener('change', function () { fillDays(); host.dispatchEvent(new CustomEvent('datechange', { bubbles: true })); });
    fillDays();
    host.getDate = function () {
      var y = +yS.value, m = +mS.value, d = +$('select[name=d]', host).value;
      return (y && m && d) ? { y: y, m: m, d: d } : null;
    };
    host.setDate = function (dt) { if (!dt) return; yS.value = dt.y; mS.value = dt.m; fillDays(); $('select[name=d]', host).value = dt.d; };
  }

  /* ---------- コピー ---------- */
  function copyText(txt, btn) {
    function done() {
      if (!btn) return;
      var old = btn.textContent; btn.textContent = '✓ コピーしました'; btn.classList.add('copied');
      setTimeout(function () { btn.textContent = old; btn.classList.remove('copied'); }, 1600);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(done, function () { fallback(txt); done(); });
    } else { fallback(txt); done(); }
    function fallback(t) {
      var ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0'; document.body.appendChild(ta);
      ta.select(); try { document.execCommand('copy'); } catch (e) {} document.body.removeChild(ta);
    }
  }
  function bindCopy(btn, getText) {
    if (!btn) return;
    btn.addEventListener('click', function () { var t = getText(); if (t) copyText(t, btn); });
  }

  /* =========================================================
     学歴計算（トップ）
     ========================================================= */
  function initSchool() {
    var host = $('#birth');
    if (!host) return;
    datePick(host, { minY: 1900, maxY: 2035 });
    var out = $('#school-result');
    var empty = $('#school-empty');
    var styleBtns = $$('input[name=style]');
    var roninI = $('#ronin'), leaveI = $('#leave');
    var nameB = $('#gakko-names');
    if (nameB) $('#gakko-toggle').addEventListener('change', function () { nameB.hidden = !this.checked; });

    function names() {
      if (!$('#gakko-toggle') || !$('#gakko-toggle').checked) return {};
      var g = {};
      ['elem', 'jhs', 'hs', 'uni'].forEach(function (k) {
        var v = ($('#g-' + k) || {}).value; if (v && v.trim()) g[k] = v.trim();
      });
      return g;
    }
    function style() {
      var s = 'wareki';
      styleBtns.forEach(function (b) { if (b.checked) s = b.value; });
      return s;
    }

    function render() {
      var b = host.getDate();
      if (!b) { out.hidden = true; if (empty) empty.hidden = false; return; }
      if (empty) empty.hidden = true;
      var opt = { ronin: +roninI.value || 0, leave: +leaveI.value || 0 };
      var t = R.schoolTable(b, opt);
      var st = style();
      var rows = '';
      var main = t.rows.slice(0, 4);
      function subYear(yr, mo) { return st === 'wareki' ? yr + '年' : R.eraMonth(yr, mo); }
      main.forEach(function (r) {
        rows += '<tr><td class="wrap"><b>' + r.name + '</b></td>' +
          '<td><b>' + R.ymLabel(r.inY, 4, st) + '</b><span class="yr">' + subYear(r.inY, 4) + '</span></td>' +
          '<td><b>' + R.ymLabel(r.outY, 3, st) + '</b><span class="yr">' + subYear(r.outY, 3) + '</span></td>' +
          '<td class="n">' + r.inAge + '歳 → ' + r.outAge + '歳</td></tr>';
      });
      var alt = '';
      t.rows.slice(4).forEach(function (r) {
        alt += '<tr><td class="wrap">' + r.name + '</td>' +
          '<td>' + R.ymLabel(r.inY, 4, st) + '<span class="yr">' + subYear(r.inY, 4) + '</span></td>' +
          '<td>' + R.ymLabel(r.outY, 3, st) + '<span class="yr">' + subYear(r.outY, 3) + '</span></td>' +
          '<td class="n">' + r.inAge + '歳 → ' + r.outAge + '歳</td></tr>';
      });

      var uni = t.rows[3];
      var uniOther = st === 'wareki' ? (uni.outY + '年3月') : (R.eraMonthShort(uni.outY, 3) + '3月');
      var earlyTag = t.early
        ? '<span class="badge">早生まれ（1月1日〜4月1日）</span>'
        : '<span class="badge ok">早生まれではない（4月2日〜12月31日）</span>';

      out.innerHTML =
        '<div class="res-top"><span>計算結果</span>' + earlyTag + '</div>' +
        '<div class="res-num"><b>' + t.entry + '</b><small>年 4月 小学校入学</small></div>' +
        '<p class="res-sub">同学年は ' + t.cohort + '年4月2日〜' + (t.cohort + 1) + '年4月1日生まれの区分です。大学を卒業する場合、卒業は ' +
        R.ymLabel(uni.outY, 3, st) + '（' + uniOther + '）になります。</p>' +
        '<div class="tblw"><table class="tbl"><thead><tr><th>学校</th><th>入学</th><th>卒業</th><th class="n">年齢</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
        '<details class="alt"><summary>短大・専門学校・大学院に進む場合</summary>' +
        '<div class="tblw"><table class="tbl"><thead><tr><th>学校</th><th>入学</th><th>卒業</th><th class="n">年齢</th></tr></thead><tbody>' + alt + '</tbody></table></div></details>' +
        '<div class="copybar"><button type="button" class="btn-sub" id="copy-table">表をコピー</button><button type="button" class="btn-sub" id="copy-resume">学歴欄用テキストをコピー</button></div>' +
        '<div class="out" id="resume-out">' + escapeHtml(R.resumeText(b, { style: st, ronin: opt.ronin, leave: opt.leave, gakko: names() })) + '</div>' +
        '<p class="tblhint">上の枠は履歴書の学歴欄にそのまま貼れます。学校名は「学校名を入れる」を開いて書き換えてください。</p>';

      out.hidden = false;
      bindCopy($('#copy-resume', out), function () { return $('#resume-out', out).textContent; });
      bindCopy($('#copy-table', out), function () {
        var lines = [];
        main.forEach(function (r) {
          lines.push(r.name + '：' + R.ymLabel(r.inY, 4, st) + ' 入学 / ' + R.ymLabel(r.outY, 3, st) + ' 卒業');
        });
        return lines.join('\n');
      });
    }
    function escapeHtml(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

    host.addEventListener('datechange', render);
    styleBtns.forEach(function (b) { b.addEventListener('change', render); });
    [roninI, leaveI].forEach(function (i) { if (i) { i.addEventListener('input', render); i.addEventListener('change', render); } });
    ['elem', 'jhs', 'hs', 'uni'].forEach(function (k) { var i = $('#g-' + k); if (i) i.addEventListener('input', render); });
    render();
  }

  /* =========================================================
     和暦・西暦変換
     ========================================================= */
  function initWareki() {
    var toW = $('#to-wareki');
    if (toW) {
      datePick(toW, { minY: 1868, maxY: 2100 });
      var res = $('#w-result');
      function render() {
        var d = toW.getDate();
        if (!d) { res.innerHTML = '<p class="note">生年月日や調べたい日を選ぶと、和暦・干支・年齢がすぐに出ます。</p>'; return; }
        var e = R.eraOf(d.y, d.m, d.d);
        var eraTxt = e ? R.eraYearText(e, d.y) : '—';
        var n = e ? R.eraYear(e, d.y) : 0;
        var tg = today();
        var age = R.fullAge(d, tg);
        var next = { y: d.m > tg.m || (d.m === tg.m && d.d > tg.d) ? tg.y : tg.y + 1, m: d.m, d: d.d };
        var left = Math.ceil((new Date(next.y, next.m - 1, next.d) - new Date(tg.y, tg.m - 1, tg.d)) / 86400000);
        res.innerHTML =
          '<div class="res-top"><span>和暦</span><span class="badge">' + (e ? e.name : '—') + '</span></div>' +
          '<div class="res-num"><b>' + eraTxt + '</b><small>' + d.m + '月' + d.d + '日</small></div>' +
          '<p class="res-sub">西暦 ' + d.y + '年' + d.m + '月' + d.d + '日（' + R.eto(d.y) + '年・' + R.kanshi(d.y) + '）</p>' +
          '<ul class="lines">' +
          '<li><span>元号</span><b>' + (e ? e.name + '（' + (n === 1 ? '元年' : n + '年') + '）' : '明治より前') + '</b></li>' +
          '<li><span>十二支</span><b>' + R.eto(d.y) + '</b></li>' +
          '<li><span>十干十二支</span><b>' + R.kanshi(d.y) + '</b></li>' +
          '<li><span>今日時点の満年齢</span><b>' + (age >= 0 ? age + '歳' : '—') + '</b></li>' +
          '<li><span>数え年</span><b>' + (age >= 0 ? R.kazoedoshi(d, tg) + '歳' : '—') + '</b></li>' +
          '<li><span>誕生日まで</span><b>' + (left === 0 ? '今日' : 'あと' + left + '日') + '</b></li>' +
          '</ul>' +
          '<div class="copybar"><button type="button" class="btn-sub" id="copy-w">コピー「' + (e ? R.eraYearText(e, d.y) + d.m + '月' + d.d + '日' : d.y + '年' + d.m + '月' + d.d + '日') + '」</button></div>';
        bindCopy($('#copy-w'), function () { return (e ? R.eraYearText(e, d.y) : d.y + '年') + d.m + '月' + d.d + '日'; });
      }
      toW.addEventListener('datechange', render);
      render();
    }

    var fromW = $('#from-wareki');
    if (fromW) {
      var eS = $('select[name=era]', fromW), yS = $('input[name=wn]', fromW), mS = $('select[name=wm]', fromW), dS = $('select[name=wd]', fromW);
      var res2 = $('#w2-result');
      function fillDays2() {
        var m = +mS.value || 1, max = daysIn(2000, m), cur = +dS.value || 0;
        var h = '<option value="">--</option>';
        for (var d = 1; d <= max; d++) h += '<option value="' + d + '"' + (cur === d ? ' selected' : '') + '>' + d + '日</option>';
        dS.innerHTML = h;
      }
      mS.innerHTML = '<option value="">--</option>';
      for (var m = 1; m <= 12; m++) mS.innerHTML += '<option value="' + m + '">' + m + '月</option>';
      fillDays2();
      mS.addEventListener('change', fillDays2);
      function render2() {
        var era = eS.value, raw = (yS.value || '').trim();
        var n = raw === '元' || raw === '元号' ? 1 : parseInt(raw.replace(/[^0-9]/g, ''), 10);
        var m = mS.value ? +mS.value : null, d = dS.value ? +dS.value : null;
        if (!n || n < 1 || n > 99) { res2.innerHTML = '<p class="note">元号と年を入れてください（例：令和 8）。</p>'; return; }
        if (d && !m) { res2.innerHTML = '<p class="note">日まで入れるときは月も選んでください。</p>'; return; }
        var s = R.toSeireki(era, n, m || 1, d);
        if (!s) {
          var e = null; R.ERAS.forEach(function (x) { if (x.name === era) e = x; });
          var end = e ? R.eraEnd(e) : null;
          res2.innerHTML = '<p class="note warn">' + era + (n === 1 ? '元' : n) + '年' + (m ? m + '月' : '') + (d ? d + '日' : '') +
            ' は存在しません。' + (end ? 'この元号は ' + end.y + '年' + end.m + '月' + end.d + '日 までです。' : '') + '</p>';
          return;
        }
        var tg = today(), age = R.fullAge(s, tg);
        res2.innerHTML =
          '<div class="res-top"><span>西暦</span><span class="badge">' + s.y + '年</span></div>' +
          '<div class="res-num"><b>' + s.y + '</b><small>年' + (m ? m + '月' : '') + (d ? d + '日' : '') + '</small></div>' +
          '<p class="res-sub">' + era + (n === 1 ? '元年' : n + '年') + ' は ' + s.y + '年' + (m ? m + '月' : '') + (d ? d + '日' : '') + 'です。干支は' + R.eto(s.y) + '（' + R.kanshi(s.y) + '）。</p>' +
          (age >= 0 && d ? '<ul class="lines"><li><span>満年齢</span><b>' + age + '歳</b></li><li><span>数え年</span><b>' + R.kazoedoshi(s, tg) + '歳</b></li></ul>' : '') +
          '<div class="copybar"><button type="button" class="btn-sub" id="copy-s">「' + s.y + '年' + (m ? m + '月' : '') + (d ? d + '日' : '') + '」をコピー</button></div>';
        bindCopy($('#copy-s'), function () { return s.y + '年' + (m ? m + '月' : '') + (d ? d + '日' : ''); });
      }
      [eS, yS, mS, dS].forEach(function (el) { el.addEventListener('input', render2); el.addEventListener('change', render2); });
      render2();
    }

    var ageHost = $('#age-birth');
    if (ageHost) {
      datePick(ageHost, { minY: 1900, maxY: 2035 });
      var res3 = $('#age-result');
      function render3() {
        var b = ageHost.getDate();
        if (!b) { res3.innerHTML = '<p class="note">生年月日を選ぶと満年齢・数え年・干支が出ます。</p>'; return; }
        var tg = today(), age = R.fullAge(b, tg);
        var nextY = (b.m > tg.m || (b.m === tg.m && b.d > tg.d)) ? tg.y : tg.y + 1;
        var left = Math.round((new Date(nextY, b.m - 1, b.d) - new Date(tg.y, tg.m - 1, tg.d)) / 86400000);
        var e = R.eraOf(b.y, b.m, b.d);
        res3.innerHTML =
          '<div class="res-top"><span>満年齢</span><span class="badge">' + (e ? R.eraYearText(e, b.y) + '生まれ' : '') + '</span></div>' +
          '<div class="res-num"><b>' + age + '</b><small>歳（' + tg.y + '年' + tg.m + '月' + tg.d + '日時点）</small></div>' +
          '<ul class="lines">' +
          '<li><span>数え年</span><b>' + R.kazoedoshi(b, tg) + '歳</b></li>' +
          '<li><span>干支（生まれ年）</span><b>' + R.eto(b.y) + '年（' + R.kanshi(b.y) + '）</b></li>' +
          '<li><span>次の誕生日まで</span><b>' + (left === 0 ? '今日' : left + '日') + '</b></li>' +
          '<li><span>早生まれ</span><b>' + (R.isEarlyBorn(b) ? '該当（1/1〜4/1）' : '該当しない') + '</b></li>' +
          '<li><span>小学校入学</span><b>' + R.cohortYear(b) + 7 + '年4月</b></li>' +
          '</ul>';
      }
      ageHost.addEventListener('datechange', render3);
      render3();
    }
  }

  /* =========================================================
     文字数・全角半角・フリガナ
     ========================================================= */
  var KANA_HALF = { 'ｱ': 'ア', 'ｲ': 'イ', 'ｳ': 'ウ', 'ｴ': 'エ', 'ｵ': 'オ', 'ｶ': 'カ', 'ｷ': 'キ', 'ｸ': 'ク', 'ｹ': 'ケ', 'ｺ': 'コ', 'ｻ': 'サ', 'ｼ': 'シ', 'ｽ': 'ス', 'ｾ': 'セ', 'ｿ': 'ソ', 'ﾀ': 'タ', 'ﾁ': 'チ', 'ﾂ': 'ツ', 'ﾃ': 'テ', 'ﾄ': 'ト', 'ﾅ': 'ナ', 'ﾆ': 'ニ', 'ﾇ': 'ヌ', 'ﾈ': 'ネ', 'ﾉ': 'ノ', 'ﾊ': 'ハ', 'ﾋ': 'ヒ', 'ﾌ': 'フ', 'ﾍ': 'ヘ', 'ﾎ': 'ホ', 'ﾏ': 'マ', 'ﾐ': 'ミ', 'ﾑ': 'ム', 'ﾒ': 'メ', 'ﾓ': 'モ', 'ﾔ': 'ヤ', 'ﾕ': 'ユ', 'ﾖ': 'ヨ', 'ﾗ': 'ラ', 'ﾘ': 'リ', 'ﾙ': 'ル', 'ﾚ': 'レ', 'ﾛ': 'ロ', 'ﾜ': 'ワ', 'ｦ': 'ヲ', 'ﾝ': 'ン', 'ｧ': 'ァ', 'ｨ': 'ィ', 'ｩ': 'ゥ', 'ｪ': 'ェ', 'ｫ': 'ォ', 'ｬ': 'ャ', 'ｭ': 'ュ', 'ｮ': 'ョ', 'ｯ': 'ッ', 'ｰ': 'ー', 'ﾞ': '゛', 'ﾟ': '゜', '｡': '。', '｢': '「', '｣': '」', '､': '、', '･': '・' };
  var KANA_HALF_REV = {}; Object.keys(KANA_HALF).forEach(function (k) { KANA_HALF_REV[KANA_HALF[k]] = k; });
  var DAKU = { 'ｶﾞ': 'ガ', 'ｷﾞ': 'ギ', 'ｸﾞ': 'グ', 'ｹﾞ': 'ゲ', 'ｺﾞ': 'ゴ', 'ｻﾞ': 'ザ', 'ｼﾞ': 'ジ', 'ｽﾞ': 'ズ', 'ｾﾞ': 'ゼ', 'ｿﾞ': 'ゾ', 'ﾀﾞ': 'ダ', 'ﾁﾞ': 'ヂ', 'ﾂﾞ': 'ヅ', 'ﾃﾞ': 'デ', 'ﾄﾞ': 'ド', 'ﾊﾞ': 'バ', 'ﾋﾞ': 'ビ', 'ﾌﾞ': 'ブ', 'ﾍﾞ': 'ベ', 'ﾎﾞ': 'ボ', 'ﾊﾟ': 'パ', 'ﾋﾟ': 'ピ', 'ﾌﾟ': 'プ', 'ﾍﾟ': 'ペ', 'ﾎﾟ': 'ポ', 'ｳﾞ': 'ヴ', 'ﾜﾞ': 'ヷ', 'ｦﾞ': 'ヺ' };
  var KANA_FULL = { 'ガ': 'ｶﾞ', 'ギ': 'ｷﾞ', 'グ': 'ｸﾞ', 'ゲ': 'ｹﾞ', 'ゴ': 'ｺﾞ', 'ザ': 'ｻﾞ', 'ジ': 'ｼﾞ', 'ズ': 'ｽﾞ', 'ゼ': 'ｾﾞ', 'ゾ': 'ｿﾞ', 'ダ': 'ﾀﾞ', 'ヂ': 'ﾁﾞ', 'ヅ': 'ﾂﾞ', 'デ': 'ﾃﾞ', 'ド': 'ﾄﾞ', 'バ': 'ﾊﾞ', 'ビ': 'ﾋﾞ', 'ブ': 'ﾌﾞ', 'ベ': 'ﾍﾞ', 'ボ': 'ﾎﾞ', 'パ': 'ﾊﾟ', 'ピ': 'ﾋﾟ', 'プ': 'ﾌﾟ', 'ペ': 'ﾍﾟ', 'ポ': 'ﾎﾟ', 'ヴ': 'ｳﾞ' };

  function halfKanaToFull(s) {
    var out = '';
    for (var i = 0; i < s.length; i++) {
      var two = s.substr(i, 2);
      if (DAKU[two]) { out += DAKU[two]; i++; continue; }
      out += KANA_HALF[s[i]] || s[i];
    }
    return out;
  }
  function fullKanaToHalf(s) {
    return Array.prototype.map.call(s, function (c) { return KANA_FULL[c] || KANA_HALF_REV[c] || c; }).join('');
  }
  function zenToHan(s) {
    return s.replace(/[０-９Ａ-Ｚａ-ｚ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/[！-～]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/\u3000/g, ' ');
  }
  function hanToZen(s) {
    return s.replace(/[!-~]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) + 0xFEE0); })
      .replace(/ /g, '\u3000');
  }
  function kataToHira(s) { return s.replace(/[\u30A1-\u30F6]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); }); }
  function hiraToKata(s) { return s.replace(/[\u3041-\u3096]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) + 0x60); }); }

  /* ---------- ローマ字（ヘボン式） ---------- */
  var ROMA = {
    'あ': 'a', 'い': 'i', 'う': 'u', 'え': 'e', 'お': 'o',
    'か': 'ka', 'き': 'ki', 'く': 'ku', 'け': 'ke', 'こ': 'ko',
    'が': 'ga', 'ぎ': 'gi', 'ぐ': 'gu', 'げ': 'ge', 'ご': 'go',
    'さ': 'sa', 'し': 'shi', 'す': 'su', 'せ': 'se', 'そ': 'so',
    'ざ': 'za', 'じ': 'ji', 'ず': 'zu', 'ぜ': 'ze', 'ぞ': 'zo',
    'た': 'ta', 'ち': 'chi', 'つ': 'tsu', 'て': 'te', 'と': 'to',
    'だ': 'da', 'ぢ': 'ji', 'づ': 'zu', 'で': 'de', 'ど': 'do',
    'な': 'na', 'に': 'ni', 'ぬ': 'nu', 'ね': 'ne', 'の': 'no',
    'は': 'ha', 'ひ': 'hi', 'ふ': 'fu', 'へ': 'he', 'ほ': 'ho',
    'ば': 'ba', 'び': 'bi', 'ぶ': 'bu', 'べ': 'be', 'ぼ': 'bo',
    'ぱ': 'pa', 'ぴ': 'pi', 'ぷ': 'pu', 'ぺ': 'pe', 'ぽ': 'po',
    'ま': 'ma', 'み': 'mi', 'む': 'mu', 'め': 'me', 'も': 'mo',
    'や': 'ya', 'ゆ': 'yu', 'よ': 'yo',
    'ら': 'ra', 'り': 'ri', 'る': 'ru', 'れ': 're', 'ろ': 'ro',
    'わ': 'wa', 'ゐ': 'i', 'ゑ': 'e', 'を': 'o', 'ん': 'n', 'ゔ': 'vu',
    'ぁ': 'a', 'ぃ': 'i', 'ぅ': 'u', 'ぇ': 'e', 'ぉ': 'o',
    'ゃ': 'ya', 'ゅ': 'yu', 'ょ': 'yo', 'ゎ': 'wa',
    'きゃ': 'kya', 'きゅ': 'kyu', 'きょ': 'kyo', 'きぇ': 'kye',
    'しゃ': 'sha', 'しゅ': 'shu', 'しょ': 'sho', 'しぇ': 'she',
    'ちゃ': 'cha', 'ちゅ': 'chu', 'ちょ': 'cho', 'ちぇ': 'che',
    'にゃ': 'nya', 'にゅ': 'nyu', 'にょ': 'nyo',
    'ひゃ': 'hya', 'ひゅ': 'hyu', 'ひょ': 'hyo',
    'みゃ': 'mya', 'みゅ': 'myu', 'みょ': 'myo',
    'りゃ': 'rya', 'りゅ': 'ryu', 'りょ': 'ryo',
    'ぎゃ': 'gya', 'ぎゅ': 'gyu', 'ぎょ': 'gyo',
    'じゃ': 'ja', 'じゅ': 'ju', 'じょ': 'jo', 'じぇ': 'je',
    'びゃ': 'bya', 'びゅ': 'byu', 'びょ': 'byo',
    'ぴゃ': 'pya', 'ぴゅ': 'pyu', 'ぴょ': 'pyo',
    'ふぁ': 'fa', 'ふぃ': 'fi', 'ふぇ': 'fe', 'ふぉ': 'fo', 'ふゅ': 'fyu',
    'てぃ': 'ti', 'てゅ': 'tyu', 'でぃ': 'di', 'でゅ': 'dyu',
    'とぅ': 'tu', 'どぅ': 'du', 'うぃ': 'wi', 'うぇ': 'we', 'うぉ': 'wo',
    'ゔぁ': 'va', 'ゔぃ': 'vi', 'ゔぇ': 've', 'ゔぉ': 'vo'
  };
  function pickRoma(s) {
    if (s.length >= 2 && ROMA[s.substr(0, 2)]) return { ro: ROMA[s.substr(0, 2)], len: 2 };
    if (s.length >= 1 && ROMA[s[0]]) return { ro: ROMA[s[0]], len: 1 };
    return null;
  }
  function toRomaji(input) {
    var s = halfKanaToFull(input)
      .replace(/[\u30A1-\u30F6]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); })
      .replace(/[\u30FC\uFF0D\u2015\u2014\u2013]/g, '-');
    var i = 0, out = '';
    while (i < s.length) {
      var c = s[i];
      if (c === 'っ') {
        var nx = pickRoma(s.slice(i + 1));
        if (nx) { out += (nx.ro.slice(0, 2) === 'ch') ? 't' + nx.ro : nx.ro[0] + nx.ro; i += 1 + nx.len; continue; }
        i++; continue;
      }
      if (c === 'ん') {
        var n2 = pickRoma(s.slice(i + 1));
        if (n2) {
          var f = n2.ro[0];
          out += /[bpm]/.test(f) ? 'm' : (/[aiueoy]/.test(f) ? "n'" : 'n');
        } else out += 'n';
        i++; continue;
      }
      if (c === '-') {
        var v = out.match(/[aiueo]$/);
        out += v ? v[0] : '-';
        i++; continue;
      }
      var m = pickRoma(s.slice(i));
      if (m) { out += m.ro; i += m.len; continue; }
      if (c === ' ') { out += ' '; i++; continue; }
      out += s[i]; i++;
    }
    // 長音の処理
    out = out.replace(/ou/g, 'ō').replace(/oo/g, 'ō').replace(/aa/g, 'ā')
      .replace(/ii/g, 'ī').replace(/uu/g, 'ū').replace(/ee/g, 'ē');
    return out;
  }
  function romanize(name, mode) {
    var parts = name.trim().split(/[\s\u3000]+/).filter(Boolean);
    var rom = parts.map(toRomaji);
    var joined = rom.join(' ');
    if (mode === 'plain') joined = joined.replace(/[āīūēō]/g, function (c) { return ({ 'ā': 'a', 'ī': 'i', 'ū': 'u', 'ē': 'e', 'ō': 'o' })[c]; });
    return joined;
  }
  function cap(s) { return s.replace(/(^|[\s-])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); }); }

  function initTextCheck() {
    var ta = $('#tc-text');
    if (!ta) return;
    var stats = $('#tc-stats');
    var limitS = $('#tc-limit');
    var bar = $('#tc-bar');
    var warn = $('#tc-warn');

    function update() {
      var v = ta.value;
      var chars = Array.from(v);
      var noSpace = chars.filter(function (c) { return !/\s/.test(c); }).length;
      var noBreak = v.replace(/\r?\n/g, '').length;
      var lines = v ? v.split(/\r?\n/).length : 0;
      var pages = v ? (chars.length / 400) : 0;
      var sentences = v.split(/[。．！？!?\n]/).filter(function (s) { return s.trim().length; }).length;
      var avg = sentences ? Math.round(chars.length / sentences) : 0;
      stats.innerHTML =
        '<div class="stat"><small>文字数（空白を含む）</small><b class="num">' + chars.length + '</b></div>' +
        '<div class="stat"><small>文字数（空白を除く）</small><b class="num">' + noSpace + '</b></div>' +
        '<div class="stat"><small>改行を除く</small><b class="num">' + noBreak + '</b></div>' +
        '<div class="stat"><small>行数</small><b class="num">' + lines + '</b></div>' +
        '<div class="stat"><small>原稿用紙（400字）</small><b class="num">' + pages.toFixed(2) + '枚</b></div>' +
        '<div class="stat"><small>1文あたりの平均</small><b class="num">' + avg + '字</b></div>';
      var lim = +limitS.value || 0;
      if (lim) {
        var pct = Math.min(100, noSpace / lim * 100);
        bar.hidden = false;
        bar.querySelector('i').style.width = pct.toFixed(1) + '%';
        var over = noSpace - lim;
        bar.querySelector('span').textContent = noSpace + ' / ' + lim + '字（空白を除く）';
        warn.hidden = false;
        warn.className = 'note' + (over > 0 ? ' warn' : '');
        warn.textContent = over > 0
          ? lim + '字を' + over + '字オーバーしています。' + (over <= lim * 0.1 ? 'あと少しなので、文末表現を短くすると収まります。' : '1〜2文を削るか、具体例を1つに絞ると収まりやすくなります。')
          : 'あと' + Math.abs(over) + '字書けます（' + Math.round(noSpace / lim * 100) + '%）。';
      } else {
        bar.hidden = true; warn.hidden = true;
      }
    }
    ta.addEventListener('input', update);
    limitS.addEventListener('change', update);
    update();

    $$('[data-conv]', document).forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-conv'), v = ta.value, r = v;
        if (k === 'han') r = zenToHan(v);
        else if (k === 'zen') r = hanToZen(v);
        else if (k === 'hkata') r = hiraToKata(v);
        else if (k === 'hira') r = kataToHira(v);
        else if (k === 'hankata') r = fullKanaToHalf(v);
        else if (k === 'zenkata') r = halfKanaToFull(v);
        else if (k === 'trim') r = v.replace(/[ \u3000]+/g, ' ').replace(/ *\n */g, '\n').trim();
        else if (k === 'comma') r = v.replace(/、/g, '，').replace(/。/g, '．');
        else if (k === 'jpcomma') r = v.replace(/，/g, '、').replace(/．/g, '。');
        else if (k === 'clear') r = '';
        ta.value = r; update();
      });
    });

    var fr = $('#tc-furi');
    if (fr) {
      var fres = $('#tc-furi-result');
      function fcheck() {
        var v = fr.value, bad = [];
        Array.from(v).forEach(function (c, i) {
          if (/[\u30A1-\u30FA\u30FC\u30FB\u3000\s]/.test(c)) return;
          bad.push(c);
        });
        if (!v.trim()) { fres.innerHTML = '<p class="note">フリガナ欄に入れる文字を貼り付けると、全角カタカナになっているか確認します。</p>'; return; }
        fres.innerHTML = bad.length
          ? '<p class="note warn">全角カタカナ以外の文字が ' + bad.length + ' 文字あります：' + bad.slice(0, 20).join(' ') + (bad.length > 20 ? ' ほか' : '') + '</p><div class="btns"><button type="button" class="btn-sub" id="furi-fix">カタカナに直す</button></div>'
          : '<p class="note">すべて全角カタカナです。このまま貼り付けられます。</p>';
        var fix = $('#furi-fix');
        if (fix) fix.addEventListener('click', function () { fr.value = hiraToKata(halfKanaToFull(fr.value)); fcheck(); });
      }
      fr.addEventListener('input', fcheck); fcheck();
    }

    var rn = $('#tc-name');
    if (rn) {
      var rres = $('#tc-name-result');
      function rrun() {
        var v = rn.value.trim();
        if (!v) { rres.innerHTML = '<p class="note">氏名の<strong>読み</strong>をひらがな・カタカナで入れると、ヘボン式ローマ字の目安を表示します。</p>'; return; }
        var plain = romanize(v, 'plain'), macr = romanize(v, 'macron');
        if (/[^\x00-\x7F]/.test(plain)) {
          rres.innerHTML = '<p class="note warn">漢字・記号は読みが分からないと変換できません。「さとう たろう」のように、ひらがなかカタカナで入れてください。</p>';
          return;
        }
        rres.innerHTML =
          '<ul class="lines">' +
          '<li><span>パスポート式（長音を書かない）</span><b>' + cap(plain) + '</b></li>' +
          '<li><span>長音つき</span><b>' + cap(macr) + '</b></li>' +
          '<li><span>すべて大文字</span><b>' + plain.toUpperCase() + '</b></li>' +
          '</ul><p class="tblhint">姓と名の間は半角スペースです。パスポートの表記は申請窓口の規定に従ってください。</p>';
      }
      rn.addEventListener('input', rrun); rrun();
    }
  }

  /* =========================================================
     起動
     ========================================================= */
  window.RirekiUtil = {
    toRomaji: toRomaji, romanize: romanize, zenToHan: zenToHan, hanToZen: hanToZen,
    hiraToKata: hiraToKata, kataToHira: kataToHira, fullKanaToHalf: fullKanaToHalf, halfKanaToFull: halfKanaToFull
  };
  function boot() {
    initSchool();
    initWareki();
    initTextCheck();
    var on = $('.tabs a.on');
    if (on) { var t = on.parentNode; t.scrollLeft = on.offsetLeft - (t.clientWidth - on.offsetWidth) / 2; }
    var dn = $('.dnav a.on');
    if (dn) { var d = dn.parentNode; d.scrollLeft = dn.offsetLeft - (d.clientWidth - dn.offsetWidth) / 2; }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
