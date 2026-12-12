/* 줄여줘 — 순수 함수 모음 (ZIP·PDF 만들기, EXIF 읽기, 메타데이터 지우기). 브라우저와 node 둘 다에서 동작 */
(function (root) {
  "use strict";
  var L = {};

  /* ---------- 공통 ---------- */
  L.fmtBytes = function (n) {
    if (!(n >= 0)) return "-";
    if (n < 1024) return n + "B";
    if (n < 1024 * 1024) return (n < 10240 ? (n / 1024).toFixed(1) : Math.round(n / 1024)) + "KB";
    return (n / 1048576).toFixed(n < 10485760 ? 2 : 1) + "MB";
  };
  L.baseName = function (name) {
    var b = String(name || "photo").replace(/\.[^.\/]{1,5}$/, "");
    return b.replace(/[\\\/:*?"<>|]+/g, "_").slice(0, 80) || "photo";
  };
  L.extOf = function (mime) {
    return { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf", "image/gif": "gif" }[mime] || "jpg";
  };
  /* 긴 변 제한·퍼센트·가로세로 지정에 맞춘 출력 크기 */
  L.fitSize = function (w, h, o) {
    var nw = w, nh = h;
    o = o || {};
    if (o.mode === "max" && o.max > 0) {
      var k = Math.min(1, o.max / Math.max(w, h));
      nw = w * k; nh = h * k;
    } else if (o.mode === "pct" && o.pct > 0) {
      nw = w * o.pct / 100; nh = h * o.pct / 100;
    } else if (o.mode === "wh") {
      var W = o.w > 0 ? o.w : 0, H = o.h > 0 ? o.h : 0;
      if (o.keep !== false) {
        if (W && H) { var s = Math.min(W / w, H / h); nw = w * s; nh = h * s; }
        else if (W) { nw = W; nh = h * W / w; }
        else if (H) { nh = H; nw = w * H / h; }
      } else { nw = W || w; nh = H || h; }
    }
    if (o.maxPixels && nw * nh > o.maxPixels) {
      var r = Math.sqrt(o.maxPixels / (nw * nh)); nw *= r; nh *= r;
    }
    return { w: Math.max(1, Math.round(nw)), h: Math.max(1, Math.round(nh)) };
  };

  /* ---------- CRC32 · ZIP(무압축) ---------- */
  var CRC = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  L.crc32 = function (u8) {
    var c = 0xffffffff;
    for (var i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  function utf8(s) {
    if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(s);
    return Uint8Array.from(Buffer.from(s, "utf8"));
  }
  L.utf8 = utf8;
  function concat(parts) {
    var n = 0, i;
    for (i = 0; i < parts.length; i++) n += parts[i].length;
    var out = new Uint8Array(n), o = 0;
    for (i = 0; i < parts.length; i++) { out.set(parts[i], o); o += parts[i].length; }
    return out;
  }
  L.concat = concat;
  /* 같은 이름이 있으면 (2), (3)… 붙이기 */
  L.uniqueNames = function (names) {
    var seen = {};
    return names.map(function (n) {
      var key = n.toLowerCase();
      if (!seen[key]) { seen[key] = 1; return n; }
      var m = n.match(/^(.*?)(\.[^.]+)?$/), i = ++seen[key], c;
      do { c = m[1] + " (" + i + ")" + (m[2] || ""); i++; } while (seen[c.toLowerCase()]);
      seen[c.toLowerCase()] = 1;
      return c;
    });
  };
  L.makeZip = function (files, date) {
    var d = date || new Date();
    var time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    var day = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    var locals = [], central = [], off = 0;
    var names = L.uniqueNames(files.map(function (f) { return f.name; }));
    files.forEach(function (f, i) {
      var name = utf8(names[i]), data = f.data, crc = L.crc32(data);
      var h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, time, true); h.setUint16(12, day, true); h.setUint32(14, crc, true);
      h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      locals.push(new Uint8Array(h.buffer), name, data);
      var c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
      c.setUint16(12, time, true); c.setUint16(14, day, true); c.setUint32(16, crc, true);
      c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true);
      c.setUint32(42, off, true);
      central.push(new Uint8Array(c.buffer), name);
      off += 30 + name.length + data.length;
    });
    var cd = concat(central), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, cd.length, true); e.setUint32(16, off, true);
    return concat([concat(locals), cd, new Uint8Array(e.buffer)]);
  };

  /* ---------- JPEG 크기 ---------- */
  L.jpegSize = function (u8) {
    if (u8[0] !== 0xff || u8[1] !== 0xd8) return null;
    var i = 2;
    while (i + 9 < u8.length) {
      if (u8[i] !== 0xff) { i++; continue; }
      var m = u8[i + 1];
      if (m === 0xff) { i++; continue; }
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
      var len = (u8[i + 2] << 8) | u8[i + 3];
      if ((m >= 0xc0 && m <= 0xcf) && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
        return { h: (u8[i + 5] << 8) | u8[i + 6], w: (u8[i + 7] << 8) | u8[i + 8], comps: u8[i + 9] };
      }
      i += 2 + len;
    }
    return null;
  };

  /* ---------- PDF (JPEG 그대로 넣기) ---------- */
  /* pages: [{jpeg:Uint8Array, iw, ih, pw, ph, x, y, dw, dh}] 단위 pt(1/72인치) */
  L.makePdf = function (pages, title) {
    var parts = [], off = 0, offs = [];
    function add(x) { var u = typeof x === "string" ? utf8(x) : x; parts.push(u); off += u.length; }
    function obj(n, body) { offs[n] = off; add(n + " 0 obj\n"); body(); add("\nendobj\n"); }
    function num(v) { return (Math.round(v * 100) / 100).toString(); }
    add("%PDF-1.4\n"); add(new Uint8Array([37, 226, 227, 207, 211, 10]));
    var n = pages.length, kids = [];
    for (var i = 0; i < n; i++) kids.push((4 + 3 * i) + " 0 R");
    obj(1, function () { add("<< /Type /Catalog /Pages 2 0 R >>"); });
    obj(2, function () { add("<< /Type /Pages /Kids [" + kids.join(" ") + "] /Count " + n + " >>"); });
    obj(3, function () {
      var t = String(title || "photos").replace(/[^\x20-\x7e]/g, "").replace(/[()\\]/g, "") || "photos";
      add("<< /Producer (hibil202.github.io/photo) /Title (" + t + ") >>");
    });
    pages.forEach(function (p, i) {
      var pn = 4 + 3 * i, im = pn + 1, cn = pn + 2;
      var cs = (p.comps === 1) ? "/DeviceGray" : "/DeviceRGB";
      obj(pn, function () {
        add("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + num(p.pw) + " " + num(p.ph) + "] /Resources << /XObject << /Im0 " + im +
          " 0 R >> /ProcSet [/PDF /ImageC /ImageB] >> /Contents " + cn + " 0 R >>");
      });
      obj(im, function () {
        add("<< /Type /XObject /Subtype /Image /Width " + p.iw + " /Height " + p.ih + " /ColorSpace " + cs +
          " /BitsPerComponent 8 /Filter /DCTDecode /Length " + p.jpeg.length + " >>\nstream\n");
        add(p.jpeg); add("\nendstream");
      });
      var c = "q " + num(p.dw) + " 0 0 " + num(p.dh) + " " + num(p.x) + " " + num(p.y) + " cm /Im0 Do Q";
      obj(cn, function () { add("<< /Length " + utf8(c).length + " >>\nstream\n" + c + "\nendstream"); });
    });
    var total = 4 + 3 * n, xref = off;
    var x = "xref\n0 " + total + "\n0000000000 65535 f \n";
    for (var k = 1; k < total; k++) x += String(offs[k]).padStart(10, "0") + " 00000 n \n";
    add(x + "trailer\n<< /Size " + total + " /Root 1 0 R /Info 3 0 R >>\nstartxref\n" + xref + "\n%%EOF\n");
    return concat(parts);
  };
  /* 용지에 사진 놓을 자리 계산 (pt) */
  L.pdfPlace = function (iw, ih, paper, margin) {
    var A4 = [595.28, 841.89];
    var pw, ph;
    if (paper === "fit") { pw = iw * 72 / 150; ph = ih * 72 / 150; var big = Math.max(pw, ph); if (big > 1190) { pw *= 1190 / big; ph *= 1190 / big; } return { pw: pw, ph: ph, x: 0, y: 0, dw: pw, dh: ph }; }
    if (paper === "a4l") { pw = A4[1]; ph = A4[0]; } else if (paper === "a4auto") { if (iw > ih) { pw = A4[1]; ph = A4[0]; } else { pw = A4[0]; ph = A4[1]; } } else { pw = A4[0]; ph = A4[1]; }
    var m = margin || 0, bw = pw - 2 * m, bh = ph - 2 * m, s = Math.min(bw / iw, bh / ih);
    var dw = iw * s, dh = ih * s;
    return { pw: pw, ph: ph, x: (pw - dw) / 2, y: (ph - dh) / 2, dw: dw, dh: dh };
  };

  /* ---------- EXIF 읽기 ---------- */
  function findTiff(u8) {
    // "Exif\0\0" 뒤에 TIFF 머리("II*\0" 또는 "MM\0*")가 오는 첫 자리
    var lim = u8.length - 14;
    for (var i = 0; i < lim; i++) {
      if (u8[i] === 0x45 && u8[i + 1] === 0x78 && u8[i + 2] === 0x69 && u8[i + 3] === 0x66 && u8[i + 4] === 0 && u8[i + 5] === 0) {
        var t = i + 6;
        if ((u8[t] === 0x49 && u8[t + 1] === 0x49 && u8[t + 2] === 0x2a && u8[t + 3] === 0) ||
            (u8[t] === 0x4d && u8[t + 1] === 0x4d && u8[t + 2] === 0 && u8[t + 3] === 0x2a)) return t;
      }
    }
    return -1;
  }
  L.parseExif = function (u8) {
    var t = findTiff(u8);
    if (t < 0) return null;
    var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), le = u8[t] === 0x49;
    function u16(o) { return dv.getUint16(t + o, le); }
    function u32(o) { return dv.getUint32(t + o, le); }
    var SZ = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };
    function ifd(o) {
      var out = {};
      if (o <= 0 || t + o + 2 > u8.length) return out;
      var n = u16(o);
      if (n > 500) return out;
      for (var k = 0; k < n; k++) {
        var e = o + 2 + k * 12;
        if (t + e + 12 > u8.length) break;
        var tag = u16(e), type = u16(e + 2), cnt = u32(e + 4), sz = (SZ[type] || 1) * cnt;
        var vo = sz <= 4 ? e + 8 : u32(e + 8);
        if (t + vo + sz > u8.length) continue;
        var v;
        if (type === 2) { v = ""; for (var j = 0; j < cnt; j++) { var ch = u8[t + vo + j]; if (!ch) break; v += String.fromCharCode(ch); } v = v.trim(); }
        else if (type === 3) v = cnt === 1 ? u16(vo) : null;
        else if (type === 4) v = cnt === 1 ? u32(vo) : null;
        else if (type === 5) { v = []; for (var r = 0; r < Math.min(cnt, 4); r++) { var d = u32(vo + 8 * r + 4); v.push(d ? u32(vo + 8 * r) / d : 0); } }
        else continue;
        out[tag] = v;
      }
      return out;
    }
    try {
      var i0 = ifd(u32(4)), res = {};
      if (i0[0x010f]) res.make = i0[0x010f];
      if (i0[0x0110]) res.model = i0[0x0110];
      if (i0[0x0112]) res.orientation = i0[0x0112];
      if (i0[0x0131]) res.software = i0[0x0131];
      if (i0[0x8769]) { var ex = ifd(i0[0x8769]); res.date = ex[0x9003] || ex[0x9004] || i0[0x0132]; }
      else if (i0[0x0132]) res.date = i0[0x0132];
      if (i0[0x8825]) {
        var g = ifd(i0[0x8825]);
        function deg(a) { return a && a.length >= 3 ? a[0] + a[1] / 60 + a[2] / 3600 : null; }
        var lat = deg(g[2]), lon = deg(g[4]);
        if (lat !== null && lon !== null && (lat !== 0 || lon !== 0)) {
          if (g[1] === "S") lat = -lat;
          if (g[3] === "W") lon = -lon;
          res.lat = Math.round(lat * 1e6) / 1e6; res.lon = Math.round(lon * 1e6) / 1e6;
        }
      }
      return res;
    } catch (e) { return null; }
  };
  L.exifDate = function (s) {
    var m = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d)/.exec(s || "");
    return m ? m[1] + "년 " + (+m[2]) + "월 " + (+m[3]) + "일 " + m[4] + ":" + m[5] : "";
  };

  /* ---------- 화질 그대로 메타데이터 지우기 ---------- */
  function orientApp1(o) {
    // Exif에 방향(Orientation) 하나만 남긴 아주 작은 APP1
    var b = new Uint8Array(2 + 2 + 6 + 8 + 2 + 12 + 4), dv = new DataView(b.buffer);
    b[0] = 0xff; b[1] = 0xe1; dv.setUint16(2, b.length - 2);
    b.set([0x45, 0x78, 0x69, 0x66, 0, 0], 4);
    b.set([0x4d, 0x4d, 0, 0x2a], 10); dv.setUint32(14, 8);
    dv.setUint16(18, 1);
    dv.setUint16(20, 0x0112); dv.setUint16(22, 3); dv.setUint32(24, 1); dv.setUint16(28, o);
    dv.setUint32(32, 0);
    return b;
  }
  /* JPEG: APP1(Exif·XMP)·APP13(IPTC)·주석 지움, ICC 색 정보(APP2)와 화질은 그대로 */
  L.stripJpeg = function (u8, orientation) {
    if (u8[0] !== 0xff || u8[1] !== 0xd8) return null;
    var keep = [u8.subarray(0, 2)], i = 2, inserted = false;
    var ins = orientation && orientation > 1 && orientation <= 8 ? orientApp1(orientation) : null;
    while (i + 4 <= u8.length) {
      if (u8[i] !== 0xff) return null;
      var m = u8[i + 1];
      if (m === 0xff) { i++; continue; }
      if (m === 0xda) break;
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
      var len = (u8[i + 2] << 8) | u8[i + 3], seg = u8.subarray(i, i + 2 + len);
      if (i + 2 + len > u8.length) return null;
      if (ins && !inserted && m !== 0xe0) { keep.push(ins); inserted = true; }
      if (!(m === 0xe1 || m === 0xed || m === 0xfe || (m >= 0xe3 && m <= 0xef && m !== 0xee))) keep.push(seg);
      if (ins && !inserted && m === 0xe0) { keep.push(ins); inserted = true; }
      i += 2 + len;
    }
    if (i + 4 > u8.length) return null;
    if (ins && !inserted) keep.push(ins);
    keep.push(u8.subarray(i));
    return concat(keep);
  };
  /* PNG: 글·Exif·시간 조각 지움 */
  L.stripPng = function (u8) {
    var sig = [137, 80, 78, 71, 13, 10, 26, 10];
    for (var s = 0; s < 8; s++) if (u8[s] !== sig[s]) return null;
    var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), keep = [u8.subarray(0, 8)], i = 8;
    var drop = { eXIf: 1, tEXt: 1, iTXt: 1, zTXt: 1, tIME: 1 };
    while (i + 12 <= u8.length) {
      var len = dv.getUint32(i), type = String.fromCharCode(u8[i + 4], u8[i + 5], u8[i + 6], u8[i + 7]);
      if (i + 12 + len > u8.length) return null;
      if (!drop[type]) keep.push(u8.subarray(i, i + 12 + len));
      i += 12 + len;
      if (type === "IEND") break;
    }
    return concat(keep);
  };

  /* 파일 앞부분으로 종류 알아내기 */
  L.sniff = function (u8) {
    if (u8[0] === 0xff && u8[1] === 0xd8) return "image/jpeg";
    if (u8[0] === 0x89 && u8[1] === 0x50 && u8[2] === 0x4e && u8[3] === 0x47) return "image/png";
    if (u8[0] === 0x52 && u8[1] === 0x49 && u8[2] === 0x46 && u8[3] === 0x46 && u8[8] === 0x57 && u8[9] === 0x45) return "image/webp";
    if (u8[0] === 0x47 && u8[1] === 0x49 && u8[2] === 0x46) return "image/gif";
    if (u8[4] === 0x66 && u8[5] === 0x74 && u8[6] === 0x79 && u8[7] === 0x70) {
      var b = String.fromCharCode(u8[8], u8[9], u8[10], u8[11]);
      if (/^(heic|heix|hevc|heim|heis|mif1|msf1|hevx)$/.test(b)) return "image/heic";
      if (/^avi[fs]$/.test(b)) return "image/avif";
    }
    if (u8[0] === 0x42 && u8[1] === 0x4d) return "image/bmp";
    return "";
  };


  /* ---------- GIF 만들기 (색 줄이기 + LZW) ---------- */
  /* rgba: Uint8ClampedArray(w*h*4) → { idx: Uint8Array, pal: Uint8Array(3*n), trans: -1|index } */
  L.quantize = function (rgba, w, h, opt) {
    opt = opt || {};
    var n = w * h, hasT = false, i;
    for (i = 3; i < rgba.length; i += 4) if (rgba[i] < 128) { hasT = true; break; }
    var maxC = hasT ? 255 : 256;
    // 표본 모으기
    var step = Math.max(1, Math.floor(n / 60000)), samp = [];
    for (i = 0; i < n; i += step) { var o = i * 4; if (rgba[o + 3] >= 128) samp.push((rgba[o] << 16) | (rgba[o + 1] << 8) | rgba[o + 2]); }
    if (!samp.length) samp.push(0);
    var boxes = [samp];
    function range(b) {
      var mn = [255, 255, 255], mx = [0, 0, 0];
      for (var j = 0; j < b.length; j++) { var c = b[j], r = c >> 16, g = (c >> 8) & 255, bl = c & 255;
        if (r < mn[0]) mn[0] = r; if (r > mx[0]) mx[0] = r; if (g < mn[1]) mn[1] = g; if (g > mx[1]) mx[1] = g; if (bl < mn[2]) mn[2] = bl; if (bl > mx[2]) mx[2] = bl; }
      var d = [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]], ch = d[0] >= d[1] && d[0] >= d[2] ? 0 : d[1] >= d[2] ? 1 : 2;
      return { ch: ch, d: d[ch] };
    }
    while (boxes.length < maxC) {
      var bi = -1, bd = 0, bc = 0;
      for (var k = 0; k < boxes.length; k++) { if (boxes[k].length < 2) continue; var rr = range(boxes[k]), sc = rr.d * Math.sqrt(boxes[k].length); if (rr.d > 0 && sc > bd) { bd = sc; bi = k; bc = rr.ch; } }
      if (bi < 0) break;
      var sh = bc === 0 ? 16 : bc === 1 ? 8 : 0, box = boxes[bi];
      box.sort(function (a, b) { return ((a >> sh) & 255) - ((b >> sh) & 255); });
      var mid = box.length >> 1;
      boxes.splice(bi, 1, box.slice(0, mid), box.slice(mid));
    }
    var nc = boxes.length, pal = new Uint8Array(3 * nc);
    boxes.forEach(function (b, j) {
      var r = 0, g = 0, bl = 0;
      for (var q = 0; q < b.length; q++) { r += b[q] >> 16; g += (b[q] >> 8) & 255; bl += b[q] & 255; }
      pal[j * 3] = Math.round(r / b.length); pal[j * 3 + 1] = Math.round(g / b.length); pal[j * 3 + 2] = Math.round(bl / b.length);
    });
    var cache = new Int16Array(32768).fill(-1);
    function near(r, g, b) {
      var key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3), v = cache[key];
      if (v >= 0) return v;
      var best = 0, bdist = 1e9, rr = (r & 0xf8) | 4, gg = (g & 0xf8) | 4, bb = (b & 0xf8) | 4;
      for (var j = 0; j < nc; j++) { var dr = pal[j * 3] - rr, dg = pal[j * 3 + 1] - gg, db = pal[j * 3 + 2] - bb, dd = dr * dr * 2 + dg * dg * 4 + db * db * 3; if (dd < bdist) { bdist = dd; best = j; } }
      cache[key] = best; return best;
    }
    var idx = new Uint8Array(n), trans = hasT ? nc : -1, dither = opt.dither !== false;
    var er = dither ? new Float32Array((w + 2) * 2 * 3) : null;
    for (var y = 0; y < h; y++) {
      if (dither) { var cur = (y & 1) * (w + 2) * 3, nxt = ((y + 1) & 1) * (w + 2) * 3; for (var z = 0; z < (w + 2) * 3; z++) er[nxt + z] = 0; }
      for (var x = 0; x < w; x++) {
        var p = y * w + x, o4 = p * 4;
        if (hasT && rgba[o4 + 3] < 128) { idx[p] = trans; continue; }
        var R = rgba[o4], G = rgba[o4 + 1], B = rgba[o4 + 2];
        if (dither) { var e = cur + (x + 1) * 3; R = Math.max(0, Math.min(255, R + er[e])); G = Math.max(0, Math.min(255, G + er[e + 1])); B = Math.max(0, Math.min(255, B + er[e + 2])); }
        var ci = near(R | 0, G | 0, B | 0); idx[p] = ci;
        if (dither) {
          var qr = R - pal[ci * 3], qg = G - pal[ci * 3 + 1], qb = B - pal[ci * 3 + 2], a = cur + (x + 2) * 3, b1 = nxt + x * 3, b2 = nxt + (x + 1) * 3, b3 = nxt + (x + 2) * 3;
          er[a] += qr * 7 / 16; er[a + 1] += qg * 7 / 16; er[a + 2] += qb * 7 / 16;
          er[b1] += qr * 3 / 16; er[b1 + 1] += qg * 3 / 16; er[b1 + 2] += qb * 3 / 16;
          er[b2] += qr * 5 / 16; er[b2 + 1] += qg * 5 / 16; er[b2 + 2] += qb * 5 / 16;
          er[b3] += qr / 16; er[b3 + 1] += qg / 16; er[b3 + 2] += qb / 16;
        }
      }
    }
    var total = nc + (hasT ? 1 : 0), full = new Uint8Array(3 * total); full.set(pal);
    return { idx: idx, pal: full, trans: trans };
  };
  function lzw(idx, mcs, out) {
    var clear = 1 << mcs, eoi = clear + 1, size = mcs + 1, next = eoi + 1;
    var code = new Int32Array(4096 * 256), stamp = new Int32Array(4096 * 256), gen = 1;
    var buf = 0, cnt = 0, blk = new Uint8Array(255), bl = 0;
    function byte(b) { blk[bl++] = b; if (bl === 255) { out.push(255); for (var q = 0; q < 255; q++) out.push(blk[q]); bl = 0; } }
    function emit(c) { buf |= c << cnt; cnt += size; while (cnt >= 8) { byte(buf & 255); buf >>>= 8; cnt -= 8; } }
    emit(clear);
    var pre = idx[0];
    for (var i = 1; i < idx.length; i++) {
      var k = idx[i], key = (pre << 8) | k;
      if (stamp[key] === gen) { pre = code[key]; continue; }
      emit(pre);
      if (next === 4096) { emit(clear); gen++; size = mcs + 1; next = eoi + 1; }
      else { if (next >= (1 << size)) size++; code[key] = next++; stamp[key] = gen; }
      pre = k;
    }
    emit(pre); emit(eoi);
    if (cnt > 0) byte(buf & 255);
    if (bl) { out.push(bl); for (var q = 0; q < bl; q++) out.push(blk[q]); }
    out.push(0);
  }
  /* frames: [{rgba,w,h,delay(ms)}], 모두 같은 크기. loop: 0=무한, n=횟수, false=반복 정보 없음 */
  L.makeGif = function (frames, opt) {
    opt = opt || {};
    var W = frames[0].w, H = frames[0].h, out = [];
    function s(t) { for (var i = 0; i < t.length; i++) out.push(t.charCodeAt(i)); }
    function u16(v) { out.push(v & 255, (v >> 8) & 255); }
    s("GIF89a"); u16(W); u16(H); out.push(0, 0, 0);
    if (frames.length > 1 && opt.loop !== false) { out.push(0x21, 0xff, 11); s("NETSCAPE2.0"); out.push(3, 1); u16(opt.loop || 0); out.push(0); }
    frames.forEach(function (f, n) {
      var q = f.q || L.quantize(f.rgba, f.w, f.h, opt);
      var ncol = q.pal.length / 3, bits = 1; while ((1 << bits) < ncol) bits++;
      out.push(0x21, 0xf9, 4, (2 << 2) | (q.trans >= 0 ? 1 : 0)); u16(Math.round((f.delay || 0) / 10)); out.push(q.trans >= 0 ? q.trans : 0, 0);
      out.push(0x2c); u16(0); u16(0); u16(f.w); u16(f.h); out.push(0x80 | (bits - 1));
      for (var i = 0; i < (1 << bits) * 3; i++) out.push(i < q.pal.length ? q.pal[i] : 0);
      var mcs = Math.max(2, bits); out.push(mcs);
      lzw(q.idx, mcs, out);
      if (opt.onFrame) opt.onFrame(n);
    });
    out.push(0x3b);
    return new Uint8Array(out);
  };

  if (typeof module !== "undefined" && module.exports) module.exports = L;
  else root.JL = L;
})(this);
