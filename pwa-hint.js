/*! 쓸모 홈 화면 추가·북마크 안내 (공용)
 * 쓰는 법: <script src="https://hibil202.github.io/pwa-hint.js" data-name="앱이름" defer></script>
 * - 들어오자마자 띄우지 않고, 몇 번 써 본 뒤(또는 앱이 PwaHint.used() 를 부른 뒤) 위쪽에 작은 띠로 한 번 보여 줍니다.
 * - 닫으면 hibil202.github.io 의 모든 앱에서 60일 동안 다시 뜨지 않습니다.
 * - 홈 화면 앱으로 열었거나 카카오톡 등 앱 안 브라우저면 띄우지 않습니다.
 * - 확인용: 주소 끝에 ?pwahint=ios | android | install | desktop (바로 보기), ?pwahint=reset (기록 지우고 실제처럼)
 */
(function () {
  "use strict";
  if (window.PwaHint) return;
  var d = document, w = window, KEY = "ssm-pwa-hint", DAY = 864e5;
  var me = d.currentScript;
  var ua = navigator.userAgent || "";
  var force = (/[?&]pwahint=(\w+)/.exec(location.search) || [])[1] || "";
  if (force === "reset") { try { localStorage.removeItem(KEY); } catch (e) {} force = ""; }

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function track(a) { try { if (w.gtag) w.gtag("event", "pwa_hint", { hint_action: a }); } catch (e) {} }

  var deferred = null, api = { used: function () { bump(3); } };
  w.PwaHint = api;

  w.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); deferred = e; });
  w.addEventListener("appinstalled", function () {
    var s = load(); s.until = Date.now() + 3650 * DAY; save(s); hide(); track("installed");
  });

  var standalone = (w.matchMedia && w.matchMedia("(display-mode: standalone)").matches) || navigator.standalone;
  var inApp = /KAKAOTALK|NAVER\(|Instagram|FBAN|FBAV|Line\/|DaumApps|everytimeApp|; wv\)/i.test(ua);
  var ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var ipad = /iPad/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var android = /Android/i.test(ua);
  var mac = /Mac/.test(navigator.platform || ua) && !ios;

  if (!force) {
    if (standalone || inApp) return;
    var s0 = load(), now = Date.now();
    if (s0.until && now < s0.until) return;
    if (s0.shownAt && now - s0.shownAt < 3 * DAY) return;
    if ((s0.shows || 0) >= 3) return;
  }

  var name = (me && me.getAttribute("data-name")) || (d.title || "").split(/\s[—|·-]\s/)[0].trim() || "쓸모";

  // ---- 언제 띄울지: 몇 번 써 본 뒤 ----
  var score = 0, t0 = Date.now(), armed = false, lastInput = 0;
  function bump(n) { score += n; check(); }
  function check() {
    if (armed) return;
    if (force || (score >= 3 && Date.now() - t0 > 20000)) { armed = true; setTimeout(show, force ? 300 : 2500); }
  }
  d.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target.closest("button,[role=button],input[type=submit],input[type=button],summary,label") : null;
    bump(t ? 1 : 0.25);
  }, true);
  d.addEventListener("change", function () { bump(1); }, true);
  d.addEventListener("input", function () { var n = Date.now(); if (n - lastInput > 1500) { lastInput = n; bump(0.5); } }, true);
  if (force) check();
  var tick = setInterval(function () { if (armed) clearInterval(tick); else check(); }, 5000);

  // ---- 그리기 ----
  var box = null, timer = null;
  var SHARE = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 10H6.5A1.5 1.5 0 0 0 5 11.5v8A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-8A1.5 1.5 0 0 0 17.5 10H16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>';
  var PLUS = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M12 8.5v7M8.5 12h7" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>';
  var DOTS = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="5.5" r="1.8" fill="currentColor"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/><circle cx="12" cy="18.5" r="1.8" fill="currentColor"/></svg>';
  var STAR = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.6L12 16.5 6.9 19.2l1-5.6-4.1-4 5.7-.8z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';

  function css() {
    if (d.getElementById("ssm-h-css")) return;
    var st = d.createElement("style"); st.id = "ssm-h-css";
    st.textContent =
      ".ssm-h{position:fixed;z-index:2147483000;left:50%;top:max(10px,env(safe-area-inset-top));width:min(440px,calc(100% - 20px));" +
      "transform:translate(-50%,-140%);opacity:0;transition:transform .45s cubic-bezier(.2,.9,.25,1),opacity .3s ease;" +
      "font:14px/1.45 -apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Pretendard','Noto Sans KR','Segoe UI',sans-serif;" +
      "color:#191f28;background:rgba(255,255,255,.94);-webkit-backdrop-filter:saturate(180%) blur(18px);backdrop-filter:saturate(180%) blur(18px);" +
      "border:1px solid rgba(0,0,0,.06);border-radius:18px;box-shadow:0 10px 34px rgba(0,27,55,.16);letter-spacing:-.01em;-webkit-tap-highlight-color:transparent}" +
      ".ssm-h.on{transform:translate(-50%,0);opacity:1}" +
      ".ssm-h *{box-sizing:border-box}" +
      ".ssm-h-row{display:flex;align-items:center;gap:10px;padding:10px 6px 10px 12px}" +
      ".ssm-h-ic{flex:0 0 36px;width:36px;height:36px;border-radius:10px;background:#3182f6;color:#fff;display:flex;align-items:center;justify-content:center}" +
      ".ssm-h-tx{flex:1;min-width:0}" +
      ".ssm-h-tx b{display:block;font-weight:700;font-size:14px}" +
      ".ssm-h-tx span{display:block;color:#6b7684;font-size:12.5px;margin-top:1px}" +
      ".ssm-h-go{flex:0 0 auto;border:0;border-radius:10px;background:#e8f3ff;color:#1b64da;font:inherit;font-weight:700;font-size:13.5px;padding:8px 12px;cursor:pointer;white-space:nowrap}" +
      ".ssm-h-go:active{transform:scale(.96)}" +
      ".ssm-h-x{flex:0 0 36px;width:36px;height:36px;border:0;background:none;color:#8b95a1;border-radius:10px;cursor:pointer;font-size:20px;line-height:1;display:flex;align-items:center;justify-content:center}" +
      ".ssm-h-x:hover{background:rgba(0,0,0,.05)}" +
      ".ssm-h-steps{display:none;margin:0 12px 12px;padding:10px 12px;border-radius:12px;background:#f2f4f6;list-style:none}" +
      ".ssm-h.open .ssm-h-steps{display:block;animation:ssmIn .3s ease}" +
      ".ssm-h-steps li{display:flex;align-items:center;gap:8px;padding:4px 0;font-size:13.5px}" +
      ".ssm-h-steps em{font-style:normal;flex:0 0 20px;height:20px;border-radius:50%;background:#3182f6;color:#fff;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center}" +
      ".ssm-h-steps i{font-style:normal;display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:7px;background:#fff;color:#3182f6;box-shadow:0 1px 2px rgba(0,0,0,.08)}" +
      ".ssm-h kbd{font:600 12px/1 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;padding:3px 6px;border-radius:6px;background:#f2f4f6;border:1px solid #e5e8eb;color:#333d4b}" +
      "@keyframes ssmIn{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}" +
      "@media (prefers-color-scheme:dark){.ssm-h{color:#f2f4f6;background:rgba(32,34,40,.94);border-color:rgba(255,255,255,.08);box-shadow:0 10px 34px rgba(0,0,0,.45)}" +
      ".ssm-h-tx span{color:#a3acb7}.ssm-h-go{background:rgba(49,130,246,.2);color:#8ab8ff}.ssm-h-x{color:#a3acb7}.ssm-h-x:hover{background:rgba(255,255,255,.08)}" +
      ".ssm-h-steps{background:rgba(255,255,255,.06)}.ssm-h-steps i{background:rgba(255,255,255,.1);color:#8ab8ff}.ssm-h kbd{background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.12);color:#e5e8eb}}" +
      "@media (prefers-reduced-motion:reduce){.ssm-h{transition:opacity .2s}.ssm-h,.ssm-h.on{transform:translate(-50%,0)}}" +
      "@media print{.ssm-h{display:none}}";
    d.head.appendChild(st);
  }

  function mode() {
    if (force) return force;
    if (deferred) return "install";
    if (ios) return "ios";
    if (android) return "android";
    return "desktop";
  }

  function show() {
    if (box || d.hidden) { if (!box) d.addEventListener("visibilitychange", function v() { if (!d.hidden) { d.removeEventListener("visibilitychange", v); show(); } }); return; }
    var a = d.activeElement;
    if (!force && a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) { setTimeout(show, 2500); return; }
    css();
    var m = mode(), title, sub, go = "", steps = "";
    if (m === "install") {
      title = "‘" + name + "’ 앱처럼 설치하기";
      sub = "설치해 두면 다음에 한 번에 열려요";
      go = '<button type="button" class="ssm-h-go" data-a="install">설치</button>';
    } else if (m === "ios") {
      title = "홈 화면에 ‘" + name + "’ 두기";
      sub = "앱처럼 바로 열려요 · 설치 없이 무료";
      go = '<button type="button" class="ssm-h-go" data-a="how">방법</button>';
      steps = "<li><em>1</em>" + (ipad ? "위쪽" : "아래쪽") + " <i>" + SHARE + "</i> 공유 버튼 누르기</li>" +
              "<li><em>2</em><i>" + PLUS + "</i> ‘홈 화면에 추가’ 누르기</li>";
    } else if (m === "android") {
      title = "홈 화면에 ‘" + name + "’ 두기";
      sub = "앱처럼 바로 열려요 · 설치 없이 무료";
      go = '<button type="button" class="ssm-h-go" data-a="how">방법</button>';
      steps = "<li><em>1</em>오른쪽 위 <i>" + DOTS + "</i> 메뉴 누르기</li>" +
              "<li><em>2</em><i>" + PLUS + "</i> ‘홈 화면에 추가’ 누르기</li>";
    } else {
      title = "‘" + name + "’ 북마크해 두기";
      sub = "<kbd>" + (mac ? "⌘" : "Ctrl") + "</kbd> + <kbd>D</kbd> 를 누르면 다음에 바로 찾을 수 있어요";
    }
    box = d.createElement("div");
    box.className = "ssm-h";
    box.setAttribute("role", "status");
    box.setAttribute("aria-live", "polite");
    box.innerHTML =
      '<div class="ssm-h-row"><div class="ssm-h-ic">' + (m === "desktop" ? STAR : PLUS) + "</div>" +
      '<div class="ssm-h-tx"><b>' + title + "</b><span>" + sub + "</span></div>" + go +
      '<button type="button" class="ssm-h-x" data-a="close" aria-label="닫기">×</button></div>' +
      (steps ? '<ol class="ssm-h-steps">' + steps + "</ol>" : "");
    d.body.appendChild(box);
    box.addEventListener("click", onClick);
    requestAnimationFrame(function () { requestAnimationFrame(function () { box && box.classList.add("on"); }); });
    if (!force) { var s = load(); s.shownAt = Date.now(); s.shows = (s.shows || 0) + 1; save(s); }
    track("shown_" + m);
    arm(14000);
  }

  function arm(ms) { clearTimeout(timer); timer = setTimeout(function () { hide(); }, ms); }

  function onClick(e) {
    var b = e.target.closest && e.target.closest("[data-a]");
    if (!b) return;
    var a = b.getAttribute("data-a");
    if (a === "close") {
      if (!force) { var s = load(); s.until = Date.now() + 60 * DAY; save(s); }
      track("close"); hide();
    } else if (a === "how") {
      box.classList.toggle("open"); clearTimeout(timer); track("how");
    } else if (a === "install" && deferred) {
      var p = deferred; deferred = null;
      p.prompt();
      (p.userChoice || Promise.resolve({})).then(function (r) {
        var s = load();
        if (r && r.outcome === "accepted") { s.until = Date.now() + 3650 * DAY; track("install_ok"); }
        else { s.until = Date.now() + 30 * DAY; track("install_no"); }
        if (!force) save(s);
        hide();
      });
    }
  }

  function hide() {
    clearTimeout(timer);
    if (!box) return;
    var b = box; box = null;
    b.classList.remove("on");
    setTimeout(function () { b.remove(); }, 450);
  }
})();
