
(function (root) {
  "use strict";

  function fmtSize(b) {
    if (b < 1024) return b + "B";
    if (b < 1024 * 1024) return Math.max(1, Math.round(b / 1024)) + "KB";
    var m = b / 1048576;
    return (m < 10 ? m.toFixed(1) : String(Math.round(m))) + "MB";
  }

  
  function parseRange(str, n) {
    var s = String(str || "").replace(/[~～–—]/g, "-").replace(/\s+/g, "");
    if (!s) return { error: "抽出するページを選ぶか、入力してください。" };
    var out = [], seen = {}, parts = s.split(/[,，、.]/);
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (!p) continue;
      var m = /^(\d*)-(\d*)$/.exec(p), a, b;
      if (m) {
        if (!m[1] && !m[2]) return { error: "'" + p + "'は範囲として認識できません。" };
        a = m[1] ? +m[1] : 1; b = m[2] ? +m[2] : n;
      } else if (/^\d+$/.test(p)) { a = b = +p; }
      else return { error: "'" + p + "'は認識できない値です。1-3, 5 のように入力してください。" };
      if (a < 1 || b < 1 || a > n || b > n) return { error: "このPDFは" + n + "ページまでです。(" + p + ")" };
      var step = a <= b ? 1 : -1;
      for (var k = a; step > 0 ? k <= b : k >= b; k += step) {
        if (!seen[k]) { seen[k] = 1; out.push(k - 1); }
      }
    }
    if (!out.length) return { error: "抽出するページを選ぶか、入力してください。" };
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

  
  function unrotate(vx, vy, rot, box) {
    var w = box.width, h = box.height, x, y;
    rot = ((rot % 360) + 360) % 360;
    if (rot === 90) { x = w - vy; y = vx; }
    else if (rot === 180) { x = w - vx; y = h - vy; }
    else if (rot === 270) { x = vy; y = h - vx; }
    else { x = vx; y = vy; }
    return { x: x + (box.x || 0), y: y + (box.y || 0) };
  }

  
  function numberSpot(pos, W, H, tw, fs) {
    var m = Math.max(18, Math.min(W, H) * 0.045);
    var vy = pos === "tr" ? H - m - fs * 0.72 : m;
    var vx = pos === "bc" ? (W - tw) / 2 : W - m - tw;
    return { vx: vx, vy: vy };
  }

  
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

  
  function safeScale(wPt, hPt, dpi, maxPx) {
    var s = dpi / 72, lim = maxPx || 16000000;
    if (wPt * s * hPt * s > lim) s = Math.sqrt(lim / (wPt * hPt));
    if (wPt * s > 8000) s = 8000 / wPt;
    if (hPt * s > 8000) s = 8000 / hPt;
    return s;
  }

  function baseName(n) { return String(n || "ファイル").replace(/\.[^.]+$/, "").replace(/[\\/:*?"<>|]/g, "_").slice(0, 80) || "ファイル"; }

  var api = { fmtSize: fmtSize, parseRange: parseRange, toRanges: toRanges, chunks: chunks, pageLabel: pageLabel,
    unrotate: unrotate, numberSpot: numberSpot, fitPage: fitPage, safeScale: safeScale, baseName: baseName };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PDFCore = api;
})(this);
