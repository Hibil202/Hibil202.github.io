/* ふるさと納税ナビ — ライト／ダークの表示切替（選択は localStorage に保存） */
(function () {
  'use strict';
  var KEY = 'jp-theme';
  var COLORS = { light: '#f6faf9', dark: '#0a1413' };
  var root = document.documentElement;
  function current() { return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }
  function paint(t) {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', COLORS[t] || COLORS.light);
    var btn = document.getElementById('theme-toggle');
    if (!btn) return;
    var dark = t === 'dark';
    btn.setAttribute('aria-pressed', dark ? 'true' : 'false');
    btn.setAttribute('aria-label', dark ? 'ライトモードに切り替える' : 'ダークモードに切り替える');
    btn.setAttribute('title', dark ? 'ライトモードに切り替える' : 'ダークモードに切り替える');
    var ic = btn.querySelector('.ti'), tx = btn.querySelector('.tt');
    if (ic) ic.textContent = dark ? '☀' : '☾';
    if (tx) tx.textContent = dark ? 'ライト' : 'ダーク';
  }
  function apply(v) {
    if (v === 'dark') root.setAttribute('data-theme', 'dark');
    else root.removeAttribute('data-theme');
  }
  var btn = document.getElementById('theme-toggle');
  if (btn) {
    btn.addEventListener('click', function () {
      var next = current() === 'dark' ? 'light' : 'dark';
      apply(next);
      try { localStorage.setItem(KEY, next); } catch (e) {}
      paint(next);
    });
  }
  window.addEventListener('storage', function (e) {
    if (e.key === KEY) { apply(e.newValue); paint(e.newValue === 'dark' ? 'dark' : 'light'); }
  });
  paint(current());
})();
