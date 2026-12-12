/* PDF공방 순수 계산 함수 (브라우저와 node 테스트에서 같이 씀) */
(function (root) {
  "use strict";

  function fmtSize(b) {
    if (b < 1024) return b + "B";
    if (b < 1024 * 1024) return Math.max(1, Math.round(b / 1024)) + "KB";
    var m = b / 1048576;
    return (m < 10 ? m.toFixed(1) : String(Math.round(m))) + "MB";
  }

  /* "1-3, 5, 8-" -> [0,1,2,4,7,8,...] (적은 순서 유지, 중복 제거). 잘못되면 {error} */
  function parseRange(str, n) {
    var s = String(str || "").replace(/[~～–—]/g, "-").replace(/\s+/g, "");
    if (!s) return { error: "뽑을 쪽을 고르거나 적어 주세요." };
    var out = [], seen = {}, parts = s.split(/[,，、.]/);
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (!p) continue;
      var m = /^(\d*)-(\d*)$/.exec(p), a, b;
      if (m) {
        if (!m[1] && !m[2]) return { error: "'" + p + "'은(는) 알 수 없는 범위예요." };
        a = m[1] ? +m[1] : 1; b = m[2] ? +m[2] : n;
      } else if (/^\d+$/.test(p)) { a = b = +p; }
      else return { error: "'" + p + "'은(는) 알 수 없는 값이에요. 1-3, 5 처럼 적어 주세요." };
      if (a < 1 || b < 1 || a > n || b > n) return { error: "이 PDF는 " + n + "쪽까지 있어요. (" + p + ")" };
      var step = a <= b ? 1 : -1;
      for (var k = a; step > 0 ? k <= b : k >= b; k += step) {
        if (!seen[k]) { seen[k] = 1; out.push(k - 1); }
      }
    }
    if (!out.length) return { error: "뽑을 쪽을 고르거나 적어 주세요." };
    return { pages: out };
  }

  /* [0,1,2,4,7] -> "1-3, 5, 8" */
  function toRanges(idx) {
    var a = idx.slice().sort(function (x, y) { return x - y; }), out = [], i = 0;
    while (i < a.length) {
      var j = i;
      while (j + 1 < a.length && a[j + 1] === a[j] + 1) j++;
      out.push(j > i ? (a[i] + 1) + "-" + (a[j] + 1) : String(a[i] + 1));
      i = j + 1;
    }
    return out.join(", ");
  }

  function chunks(n, size) {
    var out = [];
    size = Math.max(1, Math.floor(size) || 1);
    for (var i = 0; i < n; i += size) {
      var c = [];
      for (var k = i; k < Math.min(n, i + size); k++) c.push(k);
      out.push(c);
    }
    return out;
  }

  function pageLabel(fmt, num, total) {
    if (fmt === "nt") return num + " / " + total;
    if (fmt === "dash") return "- " + num + " -";
    return String(num);
  }

  /* 보이는 화면 기준 위치(vx,vy: 왼쪽 아래 원점) -> 회전 전 PDF 좌표 */
  function unrotate(vx, vy, rot, box) {
    var w = box.width, h = box.height, x, y;
    rot = ((rot % 360) + 360) % 360;
    if (rot === 90) { x = w - vy; y = vx; }
    else if (rot === 180) { x = w - vx; y = h - vy; }
    else if (rot === 270) { x = vy; y = h - vx; }
    else { x = vx; y = vy; }
    return { x: x + (box.x || 0), y: y + (box.y || 0) };
  }

  /* 쪽 번호 위치: 보이는 쪽 크기 W,H, 글자 폭 tw, 크기 fs */
  function numberSpot(pos, W, H, tw, fs) {
    var m = Math.max(18, Math.min(W, H) * 0.045);
    var vy = pos === "tr" ? H - m - fs * 0.72 : m;
    var vx = pos === "bc" ? (W - tw) / 2 : W - m - tw;
    return { vx: vx, vy: vy };
  }

  /* 이미지를 종이 안에 맞추기 */
  function fitPage(size, orient, iw, ih, margin) {
    var A4 = [595.28, 841.89], LT = [612, 792], pw, ph;
    var land = orient === "l" || (orient === "auto" && iw > ih);
    if (size === "fit") {
      var k = 841.89 / Math.max(iw, ih);
      pw = iw * k + margin * 2; ph = ih * k + margin * 2;
    } else {
      var p = size === "letter" ? LT : A4;
      pw = land ? p[1] : p[0]; ph = land ? p[0] : p[1];
    }
    var bw = pw - margin * 2, bh = ph - margin * 2, s = Math.min(bw / iw, bh / ih);
    var dw = iw * s, dh = ih * s;
    return { pw: pw, ph: ph, x: (pw - dw) / 2, y: (ph - dh) / 2, w: dw, h: dh };
  }

  /* 캔버스 크기 한도(아이폰 약 1,670만 화소) 안에서 배율 */
  function safeScale(wPt, hPt, dpi, maxPx) {
    var s = dpi / 72, lim = maxPx || 16000000;
    if (wPt * s * hPt * s > lim) s = Math.sqrt(lim / (wPt * hPt));
    if (wPt * s > 8000) s = 8000 / wPt;
    if (hPt * s > 8000) s = 8000 / hPt;
    return s;
  }

  function baseName(n) { return String(n || "파일").replace(/\.[^.]+$/, "").replace(/[\\/:*?"<>|]/g, "_").slice(0, 80) || "파일"; }

  var api = { fmtSize: fmtSize, parseRange: parseRange, toRanges: toRanges, chunks: chunks, pageLabel: pageLabel,
    unrotate: unrotate, numberSpot: numberSpot, fitPage: fitPage, safeScale: safeScale, baseName: baseName };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PDFCore = api;
})(this);
