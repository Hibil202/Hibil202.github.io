/* ふるさと納税ナビ — 画面の動作 */
(function () {
  'use strict';
  var F = window.Furusato;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$ (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function yen(n) { return Number(n).toLocaleString('ja-JP'); }
  function man(v) { return Math.round((+v || 0) * 10000); }

  /* ---------------- シミュレーター ---------------- */
  function initSim() {
    var form = $('#sim');
    if (!form) return;
    var out = $('#sim-result');

    function read() {
      var income = man($('#f-income').value);
      var family = 'single';
      $$('input[name=fam]').forEach(function (r) { if (r.checked) family = r.value; });
      var social = null;
      if (!$('#f-social-auto').checked) {
        var sv = $('#f-social').value;
        social = (sv === '' ? null : man(sv));
      }
      return {
        income: income,
        family: family,
        depGeneral: +$('#f-dep-g').value,
        depSpecific: +$('#f-dep-s').value,
        depElderly: +$('#f-dep-e').value,
        depParent: +$('#f-dep-p').value,
        social: social,
        ideco: man($('#f-ideco').value),
        medical: man($('#f-medical').value),
        other: man($('#f-other').value),
        housing: man($('#f-housing').value)
      };
    }

    function render() {
      var p = read();
      if (p.income <= 0) {
        out.innerHTML = '<p class="note">年収を入れてください。</p>';
        return;
      }
      var r = F.simulate(p);
      var low = r.limit <= 5000;
      var socialEmpty = !$('#f-social-auto').checked && $('#f-social').value === '';
      out.innerHTML =
        '<div class="res-top"><span>控除上限額の目安</span><span class="badges"><span class="badge gold">自己負担 2,000円</span><span class="badge">所得税' + Math.round(r.rate * 100) + '%の区分</span></span></div>' +
        '<div class="res-num"><b>' + yen(r.limit) + '</b><small>円</small></div>' +
        '<p class="res-sub">この額まで寄附すると、自己負担は2,000円で収まります。年収' + yen(p.income / 10000) + '万円・' +
        (p.family === 'spouse' ? '配偶者控除あり' : '配偶者控除なし') + 'の場合の概算です。</p>' +
        (low ? '<p class="note warn">住民税の所得割がほとんどないため、控除できる枠がほぼありません。寄附しても自己負担が増えるだけになる可能性があります。</p>' : '') +
        (socialEmpty ? '<p class="note">社会保険料が空のため、年収の15%（' + yen(Math.round(p.income * 0.15 / 1000) * 1000) + '円）で概算しています。</p>' : '') +
        '<div class="grid2">' +
        '<div class="stat good"><small>安全に収まる額（上限の90%）</small><b>' + yen(r.safe) + '円</b></div>' +
        '<div class="stat gift"><small>返礼品の目安（約30%）</small><b>' + yen(r.gift) + '円</b></div>' +
        '</div>' +
        '<ul class="lines">' +
        '<li><span>寄附額</span><b>' + yen(r.limit) + '円</b></li>' +
        '<li><span>自己負担</span><b>2,000円</b></li>' +
        '<li class="hi"><span>所得税から戻る額</span><b>' + yen(r.taxCut) + '円</b></li>' +
        '<li><span>住民税から引かれる額（基本分）</span><b>' + yen(r.rtBasic) + '円</b></li>' +
        '<li><span>住民税から引かれる額（特例分）</span><b>' + yen(r.rtSpecial) + '円</b></li>' +
        '</ul>' +
        '<p class="tblhint">税の軽減は合計 ' + yen(r.taxCut + r.rtBasic + r.rtSpecial) + '円。差額の2,000円が自己負担です（端数は切り捨てのため多少前後します）。</p>' +
        '<details class="alt"><summary>計算の内訳を見る</summary>' +
        '<ul class="lines">' +
        '<li><span>給与所得（収入 − 給与所得控除）</span><b>' + yen(r.salary) + '円</b></li>' +
        '<li><span>社会保険料控除</span><b>' + yen(r.social) + '円</b></li>' +
        '<li><span>所得控除の合計（所得税）</span><b>' + yen(r.dedIT) + '円</b></li>' +
        '<li><span>課税所得（所得税）</span><b>' + yen(r.taxableIT) + '円</b></li>' +
        '<li><span>所得税の限界税率</span><b>' + Math.round(r.rate * 100) + '%</b></li>' +
        '<li><span>所得税（年税額・復興特別所得税込み）</span><b>' + yen(Math.floor(r.taxAfter * 1.021)) + '円</b></li>' +
        '<li><span>課税所得（住民税）</span><b>' + yen(r.taxableRT) + '円</b></li>' +
        '<li><span>住民税所得割</span><b>' + yen(r.juminLevy) + '円</b></li>' +
        (r.housing > 0 ? '<li><span>住宅ローン控除で減った住民税</span><b>' + yen(r.housingRT) + '円</b></li>' : '') +
        '</ul>' +
        '<p class="tblhint">計算式：控除上限額 ＝ 住民税所得割 × 20% ÷（90% − 所得税の限界税率 × 1.021）＋ 2,000円。令和8年分の所得税・令和8年度の住民税の制度にもとづく概算で、調整控除・均等割・森林環境税は含めていません。</p>' +
        '</details>';
    }

    form.addEventListener('input', render);
    form.addEventListener('change', render);
    $('#f-social-auto').addEventListener('change', function () {
      $('#f-social-wrap').hidden = this.checked;
      render();
    });
    render();
  }

  /* ---------------- ワンストップ特例の判定 ---------------- */
  function initOneStop() {
    var host = $('#os');
    if (!host) return;
    var out = $('#os-result');

    function render() {
      var n = +$('#os-count').value;
      var salary = $('input[name=os-salary]:checked').value === 'yes';
      var reasons = [];
      $$('input[name=os-reason]:checked').forEach(function (c) { reasons.push(c.getAttribute('data-label')); });

      var ok = salary && n <= 5 && reasons.length === 0;
      var ng = [];
      if (!salary) ng.push('給与所得者ではない（事業所得・年金収入のみなど）');
      if (n > 5) ng.push('寄附した自治体が6か所以上');
      reasons.forEach(function (r) { ng.push(r); });

      if (ok) {
        out.innerHTML =
          '<div class="res-top"><span>判定</span><span class="badge ok">ワンストップ特例が使えます</span></div>' +
          '<div class="res-num"><b>申請する</b><small>だけでOK</small></div>' +
          '<p class="res-sub">寄附先が5か所以内で、ほかに確定申告が必要な事情がなければ、確定申告をしなくても寄附金控除を受けられます。寄附ごとに申請書を出してください。</p>' +
          checklist(n);
      } else {
        out.innerHTML =
          '<div class="res-top"><span>判定</span><span class="badge">確定申告が必要です</span></div>' +
          '<div class="res-num"><b>確定申告</b><small>で控除します</small></div>' +
          '<p class="res-sub">次の理由に当てはまるため、ワンストップ特例は使えません。</p>' +
          '<ul class="lines">' + ng.map(function (x) { return '<li><span>' + x + '</span><b>該当</b></li>'; }).join('') + '</ul>' +
          '<p class="note">確定申告の期限は、寄附した翌年の2月16日〜3月15日です。寄附金受領証明書（または寄附金控除に関する証明書）を添えて申告してください。' +
          'ワンストップ特例の申請書を出していても、確定申告をすると特例の申請は取り消されます（二重には控除されません）。</p>' +
          checklist(n, true);
      }
    }

    function checklist(n, noOneStop) {
      var items = [
        '寄附した翌年の1月10日（必着）までに、各自治体へ申請書を郵送またはオンラインで提出する',
        '申請書は寄附した自治体ごとに1枚。同じ自治体に複数回寄附した場合も、寄附ごとに必要',
        'マイナンバーと本人確認書類の写しを添える（自治体によってはオンライン申請可）',
        '寄附した年に転出した場合、翌年1月1日時点の住所地の自治体へ出す',
        '5か所を超えたら、ワンストップは使えないので確定申告に切り替える'
      ];
      var out = '<h3>提出前のチェックリスト</h3><ul class="lines">';
      items.forEach(function (t, i) { out += '<li><span>' + (i + 1) + '. ' + t + '</span><b>確認</b></li>'; });
      out += '</ul>';
      if (noOneStop) out += '<p class="tblhint">確定申告をする場合は、寄附金受領証明書をなくさずに保管してください。ワンストップ特例の申請書を送っていても、確定申告をすると特例は適用されません。</p>';
      out += '<p class="tblhint">12月に寄附した場合も期限は翌年1月10日です。年末は郵送が遅れやすいため、余裕をもって出してください。</p>';
      return out;
    }

    host.addEventListener('input', render);
    host.addEventListener('change', render);
    render();
  }

  function boot() {
    initSim();
    initOneStop();
    var on = $('.tabs a.on');
    if (on) { var t = on.parentNode; t.scrollLeft = on.offsetLeft - (t.clientWidth - on.offsetWidth) / 2; }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
