
(function () {
  "use strict";
  var L = window.JL, $ = function (s, r) { return (r || document).querySelector(s); };
  var APP = $(".app");
  if (!APP || !L) return;
  var TOOL = APP.getAttribute("data-tool"), FORM = $("#opts"), INPUT = $("#file"), DROP = $("#drop");
  var WORK = $("#work"), OUT = $("#out"), ACT = $("#act"), BAR = $("#bar");
  var MULTI = TOOL !== "crop" && TOOL !== "idphoto";
  var LISTMODE = TOOL === "pdf" || TOOL === "gif";
  var IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var COARSE = window.matchMedia && matchMedia("(pointer:coarse)").matches;
  var MAXPX = IOS ? 16e6 : 50e6;
  var OKEY = "jyja-opts-" + TOOL;
  var webpOK = null;

  
  function opts() {
    var o = {};
    new FormData(FORM).forEach(function (v, k) { o[k] = v; });
    FORM.querySelectorAll("input[type=checkbox]").forEach(function (c) { o[c.name] = c.checked; });
    return o;
  }
  function restore() {
    try {
      var o = JSON.parse(localStorage.getItem(OKEY) || "null");
      if (!o) return;
      Object.keys(o).forEach(function (k) {
        FORM.querySelectorAll('[name="' + k + '"]').forEach(function (el) {
          if (el.type === "radio") el.checked = el.value === String(o[k]);
          else if (el.type === "checkbox") el.checked = !!o[k];
          else el.value = o[k];
        });
      });
    } catch (e) {}
  }
  function syncUi() {
    var o = opts();
    FORM.querySelectorAll("[data-show]").forEach(function (el) {
      var p = el.getAttribute("data-show").split("="), vals = p[1].split(",");
      el.hidden = vals.indexOf(String(o[p[0]])) < 0;
    });
    FORM.querySelectorAll("[data-out]").forEach(function (el) { el.textContent = o[el.getAttribute("data-out")]; });
    FORM.querySelectorAll("[data-fill]").forEach(function (box) {
      var v = String(o[box.getAttribute("data-fill")]);
      box.querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-v") === v); });
    });
    hint(o);
  }
  function hint(o) {
    var h = FORM.querySelector("[data-hint]");
    if (!h) return;
    var t = "";
    if (TOOL === "compress" && o.fmt === "webp" && webpOK === false) t = "このブラウザはWEBPで保存できないため、JPGで保存します。";
    if (TOOL === "convert" && o.fmt === "webp" && webpOK === false) t = "このブラウザはWEBPで保存できないため、JPGで保存します。Chrome・EdgeならWEBPで保存できます。";
    if (TOOL === "convert" && o.fmt === "png") t = "PNGは画質が劣化しない代わりに、ファイルサイズが大きくなります。";
    if (TOOL === "convert" && o.fmt === "gif") t = "GIFは256色までなので、写真は色が少し粗くなることがあります。長辺は2000pxまでに調整します。";
    h.textContent = t; h.hidden = !t;
  }

  
  var heicP = null;
  function loadHeic() {
    if (window.heic2any) return Promise.resolve(window.heic2any);
    if (!heicP) heicP = new Promise(function (ok, no) {
      var s = document.createElement("script");
      s.src = new URL("heic2any.min.js", document.querySelector('script[src*="app.js"]').src).href;
      s.onload = function () { window.heic2any ? ok(window.heic2any) : no(new Error("heic")); };
      s.onerror = function () { heicP = null; no(new Error("load")); };
      document.head.appendChild(s);
    });
    return heicP;
  }
  function imgDecode(blob) {
    return new Promise(function (ok, no) {
      var url = URL.createObjectURL(blob), im = new Image();
      im.onload = function () {
        var go = function () { ok({ img: im, w: im.naturalWidth, h: im.naturalHeight, url: url }); };
        im.decode ? im.decode().then(go, go) : go();
      };
      im.onerror = function () { URL.revokeObjectURL(url); no(new Error("decode")); };
      im.src = url;
    });
  }
  
  function decode(item, onStep) {
    var blob = item.view || item.file;
    return imgDecode(blob).then(function (r) {
      if (!r.w) throw new Error("empty");
      if (!item.view) item.view = item.file;
      item.w = r.w; item.h = r.h;
      return r;
    }).catch(function (err) {
      if (item.mime !== "image/heic" || item.view !== undefined && item.view !== item.file) throw err;
      onStep && onStep("HEICを読み込み中…");
      return loadHeic().then(function (h2a) {
        return h2a({ blob: item.file, toType: "image/jpeg", quality: 0.95 });
      }).then(function (b) {
        item.view = Array.isArray(b) ? b[0] : b;
        return imgDecode(item.view);
      }).then(function (r) { item.w = r.w; item.h = r.h; return r; });
    });
  }
  function release(r) { if (r && r.url) URL.revokeObjectURL(r.url); }

  
  function canvasOf(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
  function freeCanvas(c) { if (c) { c.width = 1; c.height = 1; } }
  
  function draw(src, w, h, fillWhite, crop) {
    var sx = 0, sy = 0, sw = src.width || src.naturalWidth, sh = src.height || src.naturalHeight;
    if (crop) { sx = crop.x; sy = crop.y; sw = crop.w; sh = crop.h; }
    var cur = src, cx = sx, cy = sy, cw = sw, ch = sh, tmp = null;
    while (cw / 2 >= w * 1.05 && ch / 2 >= h * 1.05) {
      var nw = Math.round(cw / 2), nh = Math.round(ch / 2), c = canvasOf(nw, nh), g = c.getContext("2d");
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
      g.drawImage(cur, cx, cy, cw, ch, 0, 0, nw, nh);
      if (tmp) freeCanvas(tmp);
      tmp = c; cur = c; cx = 0; cy = 0; cw = nw; ch = nh;
    }
    var out = canvasOf(w, h), ctx = out.getContext("2d");
    if (fillWhite) { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); }
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    ctx.drawImage(cur, cx, cy, cw, ch, 0, 0, w, h);
    if (tmp) freeCanvas(tmp);
    return out;
  }
  function encode(c, mime, q) {
    return new Promise(function (ok, no) {
      c.toBlob(function (b) { b ? ok(b) : no(new Error("encode")); }, mime, q);
    }).then(function (b) {
      if (mime === "image/webp") webpOK = b.type === "image/webp";
      if (b.type !== mime && mime !== "image/png") {
        return new Promise(function (ok) { c.toBlob(ok, "image/jpeg", q); });
      }
      return b;
    });
  }
  function checkWebp() {
    var c = canvasOf(2, 2);
    return new Promise(function (ok) { c.toBlob(function (b) { webpOK = !!b && b.type === "image/webp"; ok(); }, "image/webp", 0.8); });
  }
  
  function toTarget(src, w, h, mime, target, crop, live) {
    var fill = mime === "image/jpeg", round = 0, best = null;
    function step(cw, ch) {
      if (!live()) return Promise.reject(new Error("stale"));
      var c = draw(src, cw, ch, fill, crop);
      var finish = function (b) { freeCanvas(c); return b; };
      if (mime === "image/png") {
        return encode(c, mime).then(finish).then(function (b) {
          if (!best || b.size < best.blob.size) best = { blob: b, w: cw, h: ch };
          if (b.size <= target || round++ > 6) return best;
          var f = Math.max(0.4, Math.min(0.9, Math.sqrt(target / b.size) * 0.95));
          return step(Math.max(1, Math.round(cw * f)), Math.max(1, Math.round(ch * f)));
        });
      }
      var lo = 0.4, hi = 0.92, fit = null, last = null, i = 0;
      function probe(q) {
        return encode(c, mime, q).then(function (b) {
          last = b;
          if (b.size <= target) { if (!fit || b.size > fit.size) fit = b; lo = q; } else hi = q;
        });
      }
      return probe(hi).then(function () {
        if (fit) return;
        return probe(lo).then(function () {
          if (!fit) return;
          function loop() {
            if (i++ >= 5 || hi - lo < 0.02) return;
            return probe((lo + hi) / 2).then(loop);
          }
          return loop();
        });
      }).then(function () {
        freeCanvas(c);
        if (fit) return { blob: fit, w: cw, h: ch };
        if (!best || last.size < best.blob.size) best = { blob: last, w: cw, h: ch };
        if (round++ > 6) return best;
        var f = Math.max(0.35, Math.min(0.92, Math.sqrt(target / last.size) * 0.92));
        return step(Math.max(1, Math.round(cw * f)), Math.max(1, Math.round(ch * f)));
      });
    }
    return step(w, h);
  }

  
  var items = [], gen = 0, busy = false, seq = 0;
  var FMTNAME = { "image/jpeg": "JPG", "image/png": "PNG", "image/webp": "WEBP", "image/heic": "HEIC", "image/gif": "GIF", "image/avif": "AVIF", "image/bmp": "BMP" };
  var SUFFIX = { compress: "_min", resize: "", convert: "", heic: "", location: "_clean" };

  function addFiles(list) {
    var files = Array.prototype.filter.call(list || [], function (f) {
      return /^image\//.test(f.type) || /\.(heic|heif|avif|jpe?g|png|webp|gif|bmp)$/i.test(f.name);
    });
    if (!files.length) { toast("画像ファイルを選んでください"); return; }
    if (!MULTI) { single(files[0]); if (files.length > 1) toast("1枚ずつ処理します。最初の1枚を開きました"); return; }
    files.forEach(function (f) {
      var it = { id: ++seq, file: f, name: f.name || "image.jpg", size: f.size, st: "wait" };
      items.push(it); row(it);
    });
    APP.classList.add("has");
    if (LISTMODE) {
      if (TOOL === "gif" && items.length > 60) { items.splice(60).forEach(function (x) { x.el.remove(); }); toast("GIFアニメは60枚まで追加できます"); }
      ACT.hidden = false; summary(); return;
    }
    run();
  }

  function row(it) {
    var li = document.createElement("li");
    li.className = "it wait";
    li.innerHTML = '<button type="button" class="th" aria-label="元画像と比較"><i class="sp"></i></button>' +
      '<div class="meta"><b class="nm"></b><span class="sz">待機中…</span><span class="dim"></span><span class="note"></span></div>' +
      '<div class="act"></div>';
    $(".nm", li).textContent = it.name;
    it.el = li;
    list().appendChild(li);
    li.querySelector(".th").addEventListener("click", function () { compare(it); });
    if (LISTMODE) {
      var a = $(".act", li);
      a.innerHTML = '<button type="button" class="ib" data-mv="-1" aria-label="上へ">↑</button><button type="button" class="ib" data-mv="1" aria-label="下へ">↓</button><button type="button" class="ib x" aria-label="削除">✕</button>';
      a.addEventListener("click", function (ev) {
        var b = ev.target.closest("button"); if (!b) return;
        if (b.classList.contains("x")) return remove(it);
        var i = items.indexOf(it), j = i + +b.getAttribute("data-mv");
        if (j < 0 || j >= items.length) return;
        items.splice(i, 1); items.splice(j, 0, it);
        var ul = list(); items.forEach(function (x) { ul.appendChild(x.el); });
        li.animate && li.animate([{ transform: "scale(.97)" }, { transform: "none" }], { duration: 220, easing: "ease-out" });
      });
      thumbQ = thumbQ.then(function () { return items.indexOf(it) >= 0 ? pdfThumb(it) : null; });
    }
  }
  var thumbQ = Promise.resolve();
  function list() {
    var ul = $("ul.list", WORK);
    if (!ul) { ul = document.createElement("ul"); ul.className = "list"; WORK.appendChild(ul); }
    return ul;
  }
  function remove(it) {
    var i = items.indexOf(it); if (i < 0) return;
    items.splice(i, 1);
    if (it.out && it.out.url) URL.revokeObjectURL(it.out.url);
    if (it.thumb) URL.revokeObjectURL(it.thumb);
    it.el.remove();
    if (!items.length) reset(); else summary();
  }
  function reset() {
    items.forEach(function (it) { if (it.out && it.out.url) URL.revokeObjectURL(it.out.url); if (it.thumb) URL.revokeObjectURL(it.thumb); });
    items = []; gen++; WORK.innerHTML = ""; OUT.innerHTML = ""; BAR.hidden = true; APP.classList.remove("has");
    if (ACT) ACT.hidden = true;
    document.body.classList.remove("barred");
  }

  function run() {
    gen++;
    items.forEach(function (it) { if (it.st !== "err") it.st = "wait"; it.el && it.el.classList.add("wait"); });
    summary();
    if (!busy) next();
  }
  function next() {
    var it = items.find(function (x) { return x.st === "wait"; });
    if (!it) { busy = false; summary(); return; }
    busy = true; it.st = "work";
    var my = gen, live = function () { return my === gen && items.indexOf(it) >= 0; };
    $(".sz", it.el).textContent = "処理中…";
    process(it, live).then(function (res) {
      if (!live()) return;
      show(it, res); it.st = "done";
    }).catch(function (err) {
      if (!live() || (err && err.message === "stale")) return;
      it.st = "err"; it.el.classList.remove("wait"); it.el.classList.add("err");
      $(".sz", it.el).textContent = err && err.message === "load" ? "HEIC変換ツールを読み込めませんでした。ネット接続を確認してください" : "この画像は開けません";
    }).then(function () { setTimeout(next, 0); });
  }

  function readHead(it) {
    if (it.u8) return Promise.resolve(it.u8);
    return it.file.arrayBuffer().then(function (b) {
      it.u8 = new Uint8Array(b);
      it.mime = L.sniff(it.u8) || it.file.type || "image/jpeg";
      if (it.mime === "image/heif") it.mime = "image/heic";
      it.exif = L.parseExif(it.u8);
      return it.u8;
    });
  }

  function outMime(src, want) {
    var m = want === "same" ? src : want;
    if (!/^image\/(jpeg|png|webp)$/.test(m)) m = "image/jpeg";
    if (m === "image/webp" && webpOK === false) m = "image/jpeg";
    return m;
  }

  function process(it, live) {
    var o = opts();
    return readHead(it).then(function () {
      if (TOOL === "location") return locationJob(it, live);
      return decode(it, function (s) { $(".sz", it.el).textContent = s; }).then(function (r) {
        var src = r.img, W = r.w, H = r.h, mime, q = 0.92, size, target = 0;
        if (TOOL === "compress") {
          mime = outMime(it.mime, o.fmt);
          size = L.fitSize(W, H, { mode: "max", max: +o.max, maxPixels: MAXPX });
          if (o.target === "custom") target = Math.max(5, +o.tkb || 0) * 1024;
          else if (o.target !== "auto") target = +o.target * 1024;
          q = 0.8;
        } else if (TOOL === "heic") {
          mime = o.fmt === "png" ? "image/png" : "image/jpeg";
          size = L.fitSize(W, H, { mode: "max", max: +o.max, maxPixels: MAXPX });
        } else if (TOOL === "resize") {
          mime = outMime(it.mime, o.fmt);
          size = L.fitSize(W, H, { mode: o.rmode, max: +o.max, w: +o.w, h: +o.h, keep: !!o.keep, pct: +o.pct, maxPixels: MAXPX });
        } else if (TOOL === "convert") {
          mime = o.fmt === "gif" ? "image/gif" : outMime(it.mime, o.fmt);
          q = (+o.q || 90) / 100;
          size = L.fitSize(W, H, mime === "image/gif" ? { mode: "max", max: 2000, maxPixels: MAXPX } : { maxPixels: MAXPX });
        }
        var job;
        if (mime === "image/gif") job = toGif(src, size.w, size.h);
        else if (target) job = toTarget(src, size.w, size.h, mime, target, null, live);
        else {
          var c = draw(src, size.w, size.h, mime === "image/jpeg");
          job = encode(c, mime, q).then(function (b) { freeCanvas(c); return { blob: b, w: size.w, h: size.h }; });
        }
        return job.then(function (res) {
          release(r);
          res.capped = size.w * size.h < W * H && (TOOL === "heic" || TOOL === "convert") && !(+o.max);
          if (res.blob.type === "image/gif" && size.w < W) { res.capped = false; res.gifcap = true; }
          res.srcW = W; res.srcH = H;
          
          if (TOOL === "compress" && res.blob.size >= it.size && (res.blob.type === it.mime) && size.w === W) {
            var same = it.mime === "image/jpeg" ? L.stripJpeg(it.u8, it.exif && it.exif.orientation) : it.mime === "image/png" ? L.stripPng(it.u8) : null;
            if (same) { res.blob = new Blob([same], { type: it.mime }); res.kept = true; }
          }
          if (TOOL === "compress" && !res.kept && res.blob.size >= it.size) {
            res.bigger = true;
          }
          if (target && res.blob.size > target) res.over = true;
          return res;
        }, function (e) { release(r); throw e; });
      });
    });
  }

  function toGif(src, w, h) {
    var c = draw(src, w, h, false), d = c.getContext("2d").getImageData(0, 0, w, h);
    freeCanvas(c);
    return new Promise(function (ok) { setTimeout(ok, 0); }).then(function () {
      var g = L.makeGif([{ rgba: d.data, w: w, h: h }], { loop: false });
      return { blob: new Blob([g], { type: "image/gif" }), w: w, h: h };
    });
  }

  function locationJob(it, live) {
    var ex = it.exif || {}, out = null;
    if (it.mime === "image/jpeg") out = L.stripJpeg(it.u8, ex.orientation);
    else if (it.mime === "image/png") out = L.stripPng(it.u8);
    if (out) {
      var blob = new Blob([out], { type: it.mime });
      return imgDecode(blob).then(function (r) { release(r); return { blob: blob, w: r.w, h: r.h, lossless: true, srcW: r.w, srcH: r.h }; });
    }
    return decode(it).then(function (r) {
      var mime = it.mime === "image/webp" && webpOK ? "image/webp" : "image/jpeg";
      var size = L.fitSize(r.w, r.h, { maxPixels: MAXPX }), c = draw(r.img, size.w, size.h, mime === "image/jpeg");
      return encode(c, mime, 0.95).then(function (b) { freeCanvas(c); release(r); return { blob: b, w: size.w, h: size.h, srcW: r.w, srcH: r.h }; });
    });
  }

  function outName(it, blob) {
    var base = L.baseName(it.name), suf = SUFFIX[TOOL] || "";
    if (TOOL === "resize") suf = "_" + blob._w + "x" + blob._h;
    return base + suf + "." + L.extOf(blob.type);
  }

  function show(it, res) {
    if (it.out && it.out.url) URL.revokeObjectURL(it.out.url);
    res.blob._w = res.w; res.blob._h = res.h;
    var url = URL.createObjectURL(res.blob), name = outName(it, res.blob);
    it.out = { blob: res.blob, url: url, name: name, w: res.w, h: res.h };
    var li = it.el, th = $(".th", li);
    li.classList.remove("wait", "err");
    th.innerHTML = '<img alt="" decoding="async">';
    $("img", th).src = url;
    var diff = res.blob.size - it.size, pct = Math.round(diff / it.size * 100);
    var sz = $(".sz", li);
    sz.innerHTML = "";
    sz.appendChild(document.createTextNode(L.fmtBytes(it.size) + " → "));
    var em = document.createElement("em"); em.textContent = L.fmtBytes(res.blob.size); sz.appendChild(em);
    if (TOOL !== "location") {
      var bd = document.createElement("i");
      bd.className = "pct" + (diff > 0 ? " up" : "");
      bd.textContent = diff > 0 ? "+" + Math.min(999, pct) + "%" : (pct === 0 ? "0%" : "−" + Math.abs(pct) + "%");
      sz.appendChild(bd);
    }
    var dim = (res.srcW && (res.srcW !== res.w || res.srcH !== res.h)) ? res.srcW + "×" + res.srcH + " → " + res.w + "×" + res.h : res.w + "×" + res.h;
    $(".dim", li).textContent = dim + " · " + (FMTNAME[it.mime] || "") + (it.mime !== res.blob.type ? " → " + FMTNAME[res.blob.type] : "");
    var note = "";
    if (res.kept) note = "元画像が十分小さいため、画質はそのままで付加情報だけ削除しました";
    else if (res.over) note = "目標より少し大きめです。細かい模様が多く、これ以上は圧縮しにくい画像です";
    else if (res.bigger) note = "すでに圧縮済みの画像のため、これ以上小さくなりませんでした";
    else if (res.capped) note = "端末のメモリ制限のため、サイズを少し小さくしました";
    else if (res.gifcap) note = "GIFは長辺2000pxに合わせて保存しました";
    if (TOOL === "location") locInfo(it, li, res);
    $(".note", li).textContent = note;
    var act = $(".act", li);
    act.innerHTML = '<a class="dl" download>保存</a><button type="button" class="ib x" aria-label="削除">✕</button>';
    var a = $("a", act); a.href = url; a.download = name;
    $(".x", act).addEventListener("click", function () { remove(it); });
    li.animate && li.animate([{ opacity: .4, transform: "scale(.985)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "cubic-bezier(.2,.8,.2,1)" });
    summary();
  }

  function locInfo(it, li, res) {
    var ex = it.exif || {}, box = $(".loc", li);
    if (!box) { box = document.createElement("div"); box.className = "loc"; $(".meta", li).appendChild(box); }
    var rows = [];
    if (ex.lat !== undefined) rows.push(["📍 撮影場所", ex.lat.toFixed(5) + ", " + ex.lon.toFixed(5), "https://www.google.com/maps?q=" + ex.lat + "," + ex.lon]);
    if (ex.make || ex.model) rows.push(["📱 機種", [ex.make, ex.model].filter(Boolean).join(" ").replace(/^(\w+) \1 /, "$1 ")]);
    if (ex.date) rows.push(["🕒 撮影日時", L.exifDate(ex.date) || ex.date]);
    if (ex.software) rows.push(["🛠 編集ソフト", ex.software]);
    box.innerHTML = "";
    var h = document.createElement("p");
    h.className = "lh " + (ex.lat !== undefined ? "bad" : "ok");
    h.textContent = ex.lat !== undefined ? "位置情報が含まれていました" : rows.length ? "位置情報はなく、機種・日時の情報が含まれていました" : (it.mime === "image/heic" ? "読み取れる情報はありませんでした" : "付加情報はありませんでした");
    box.appendChild(h);
    rows.forEach(function (r) {
      var p = document.createElement("p"); p.className = "lr";
      var s = document.createElement("span"); s.textContent = r[0]; p.appendChild(s);
      var b = document.createElement("b"); b.textContent = r[1]; p.appendChild(b);
      if (r[2]) { var a = document.createElement("a"); a.href = r[2]; a.target = "_blank"; a.rel = "noopener nofollow"; a.textContent = "地図で見る"; p.appendChild(a); }
      box.appendChild(p);
    });
    var done = document.createElement("p"); done.className = "lh ok";
    done.textContent = "✓ 保存する画像からはすべて削除しました" + (res.lossless ? "（画質そのまま）" : "");
    box.appendChild(done);
  }

  function summary() {
    var done = items.filter(function (x) { return x.st === "done" && x.out; });
    var working = items.some(function (x) { return x.st === "wait" || x.st === "work"; });
    if (!items.length) { BAR.hidden = true; document.body.classList.remove("barred"); return; }
    BAR.hidden = false; document.body.classList.add("barred");
    var a = 0, b = 0;
    done.forEach(function (x) { a += x.size; b += x.out.blob.size; });
    var allBtn = $("#saveall"), zip = $("#zip");
    if (LISTMODE) {
      $("#bar-n").textContent = "画像 " + items.length + "枚";
      $("#bar-s").textContent = TOOL === "gif" ? (items.length < 2 ? "画像を2枚以上追加してください" : "順番を並べて「GIFを作成」を押してください") : "順番を並べて「PDFを作成」を押してください";
      allBtn.hidden = true; zip.hidden = true;
      return;
    }
    allBtn.hidden = false;
    $("#bar-n").textContent = working ? "処理中 " + done.length + "/" + items.length : "画像 " + done.length + "枚 完了";
    $("#bar-s").textContent = done.length ? L.fmtBytes(a) + " → " + L.fmtBytes(b) + (a ? " (" + (b <= a ? "−" + Math.round((1 - b / a) * 100) : "+" + Math.round((b / a - 1) * 100)) + "%)" : "") : "";
    allBtn.disabled = working || !done.length;
    var share = canShareFiles(done);
    if (done.length && !working && !summary.hinted) { summary.hinted = true; try { window.PwaHint && PwaHint.used(); } catch (e) {} }
    allBtn.textContent = done.length > 1 ? (share ? "まとめて保存" : "まとめて保存（ZIP）") : "保存";
    zip.hidden = !(share && done.length > 1);
  }

  
  function fileOf(x) {
    try { return new File([x.blob], x.name, { type: x.blob.type }); } catch (e) { return null; }
  }
  function canShareFiles(done) {
    if (!COARSE || !navigator.canShare || !done.length) return false;
    var fs = done.slice(0, 2).map(function (x) { return fileOf(x.out); });
    try { return fs[0] && navigator.canShare({ files: fs }); } catch (e) { return false; }
  }
  function download(blob, name) {
    var a = document.createElement("a"), url = URL.createObjectURL(blob);
    a.href = url; a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { a.remove(); URL.revokeObjectURL(url); }, 4000);
  }
  function zipAll(done) {
    var parts = done.map(function (x) { return x.out.blob.arrayBuffer().then(function (b) { return { name: x.out.name, data: new Uint8Array(b) }; }); });
    return Promise.all(parts).then(function (fs) {
      var z = L.makeZip(fs);
      download(new Blob([z], { type: "application/zip" }), "chijimete_" + (APP.getAttribute("data-name") || "image").replace(/\s+/g, "") + "_" + fs.length + "files.zip");
      toast("ZIPファイルで保存しました");
    });
  }
  function saveAll(forceZip) {
    var done = items.filter(function (x) { return x.st === "done" && x.out; });
    if (!done.length) return;
    if (!forceZip && canShareFiles(done)) {
      var files = done.map(function (x) { return fileOf(x.out); });
      navigator.share({ files: files }).catch(function (e) { if (e && e.name !== "AbortError") zipAll(done); });
      return;
    }
    if (done.length === 1) { download(done[0].out.blob, done[0].out.name); return; }
    zipAll(done);
  }
  $("#saveall").addEventListener("click", function () { saveAll(false); });
  $("#zip").addEventListener("click", function () { saveAll(true); });
  $("#more").addEventListener("click", function () { INPUT.click(); });

  
  var CMP = $("#cmp");
  function compare(it) {
    if (!it.out || !CMP || !CMP.showModal) return;
    var b = $("#cmp-b"), a = $("#cmp-a"), r = $("#cmp-r"), bu = URL.createObjectURL(it.view || it.file);
    b.src = bu; a.src = it.out.url;
    r.value = 50; CMP.style.setProperty("--p", "50%");
    $("#cmp-s").textContent = "元 " + L.fmtBytes(it.size) + " → 結果 " + L.fmtBytes(it.out.blob.size) + " (" + it.out.w + "×" + it.out.h + ")";
    CMP.showModal();
    CMP.addEventListener("close", function f() { CMP.removeEventListener("close", f); URL.revokeObjectURL(bu); b.removeAttribute("src"); });
  }
  if (CMP) {
    $("#cmp-r").addEventListener("input", function (e) { CMP.style.setProperty("--p", e.target.value + "%"); });
    CMP.addEventListener("click", function (e) { if (e.target === CMP || e.target.closest("[data-close]")) CMP.close(); });
  }

  /* ---------- PDF ---------- */
  function pdfThumb(it) {
    return readHead(it).then(function () { return decode(it); }).then(function (r) {
      var s = L.fitSize(r.w, r.h, { mode: "max", max: 160 }), c = draw(r.img, s.w, s.h, true);
      return encode(c, "image/jpeg", 0.8).then(function (b) {
        freeCanvas(c); release(r);
        it.thumb = URL.createObjectURL(b);
        var th = $(".th", it.el); th.innerHTML = '<img alt="">'; $("img", th).src = it.thumb;
        it.el.classList.remove("wait"); it.st = "ready";
        $(".sz", it.el).textContent = L.fmtBytes(it.size) + " · " + r.w + "×" + r.h;
      });
    }).catch(function () {
      it.st = "err"; it.el.classList.remove("wait"); it.el.classList.add("err");
      $(".sz", it.el).textContent = "この画像は開けません（除いて作成します）";
    });
  }
  function makePdf() {
    var o = opts(), use = items.filter(function (x) { return x.st !== "err"; });
    if (!use.length) return;
    ACT.disabled = true;
    var maxSide = o.quality === "high" ? 2480 : 1600, q = o.quality === "high" ? 0.9 : 0.8, pages = [], i = 0;
    function one() {
      if (i >= use.length) return Promise.resolve();
      var it = use[i++];
      ACT.textContent = "PDFを作成中… " + i + "/" + use.length;
      return readHead(it).then(function () { return decode(it); }).then(function (r) {
        var s = L.fitSize(r.w, r.h, { mode: "max", max: maxSide, maxPixels: MAXPX }), c = draw(r.img, s.w, s.h, true);
        return encode(c, "image/jpeg", q).then(function (b) { freeCanvas(c); release(r); return b.arrayBuffer(); }).then(function (buf) {
          var u8 = new Uint8Array(buf), js = L.jpegSize(u8) || { w: s.w, h: s.h, comps: 3 };
          var pl = L.pdfPlace(js.w, js.h, o.paper, +o.margin);
          pages.push(Object.assign({ jpeg: u8, iw: js.w, ih: js.h, comps: js.comps }, pl));
        });
      }).then(one);
    }
    one().then(function () {
      var pdf = L.makePdf(pages, "photos"), blob = new Blob([pdf], { type: "application/pdf" });
      var name = L.baseName(use[0].name) + (use.length > 1 ? "_ほか" + (use.length - 1) + "枚" : "") + ".pdf";
      pdfResult(blob, name, use.length);
    }).catch(function () { toast("PDFを作成できませんでした。枚数を減らしてもう一度お試しください"); }).then(function () {
      ACT.disabled = false; ACT.textContent = "PDFを作成";
    });
  }
  function pdfResult(blob, name, n) {
    resultCard(blob, name, '<span class="pdfi" aria-hidden="true">PDF</span>', "画像 " + n + "枚 · " + L.fmtBytes(blob.size), "PDFができました");
  }

  
  function makeAnim() {
    var o = opts(), use = items.filter(function (x) { return x.st !== "err"; });
    if (use.length < 2) { toast("画像を2枚以上追加してください"); return; }
    ACT.disabled = true; OUT.innerHTML = "";
    var long = +o.gsize || 480, delay = +o.delay || 600, cover = o.gfit === "cover", frames = [], i = 0, W, H;
    function one() {
      if (i >= use.length) return Promise.resolve();
      var it = use[i++];
      ACT.textContent = "画像を準備中… " + i + "/" + use.length;
      return readHead(it).then(function () { return decode(it); }).then(function (r) {
        if (!W) { var s = L.fitSize(r.w, r.h, { mode: "max", max: long }); W = s.w; H = s.h; if (r.w <= long && r.h <= long) { W = r.w; H = r.h; } }
        var sc = cover ? Math.max(W / r.w, H / r.h) : Math.min(W / r.w, H / r.h);
        var dw = Math.max(1, Math.round(r.w * sc)), dh = Math.max(1, Math.round(r.h * sc));
        var pic = draw(r.img, dw, dh, false), c = canvasOf(W, H), g = c.getContext("2d");
        g.fillStyle = "#fff"; g.fillRect(0, 0, W, H);
        g.drawImage(pic, Math.round((W - dw) / 2), Math.round((H - dh) / 2));
        freeCanvas(pic); release(r);
        frames.push({ rgba: g.getImageData(0, 0, W, H).data, w: W, h: H, delay: delay });
        freeCanvas(c);
        return new Promise(function (ok) { setTimeout(ok, 0); });
      }).then(one);
    }
    var k = 0;
    function quant() {
      if (k >= frames.length) return Promise.resolve();
      ACT.textContent = "GIFを作成中… " + Math.round(k / frames.length * 100) + "%";
      var f = frames[k++];
      f.q = L.quantize(f.rgba, f.w, f.h, { dither: true });
      f.rgba = null;
      return new Promise(function (ok) { setTimeout(ok, 0); }).then(quant);
    }
    one().then(quant).then(function () {
      var g = L.makeGif(frames, { loop: o.loop === "1" ? false : 0 });
      var blob = new Blob([g], { type: "image/gif" });
      var name = L.baseName(use[0].name) + "_anime.gif";
      resultCard(blob, name, "", "画像 " + use.length + "枚 · " + W + "×" + H + " · " + L.fmtBytes(blob.size), "GIFアニメができました");
    }).catch(function () { toast("GIFを作成できませんでした。枚数かサイズを減らしてもう一度お試しください"); }).then(function () {
      frames = []; ACT.disabled = false; ACT.textContent = "GIFを作成";
    });
  }

  
  function resultCard(blob, name, thumbHtml, info, title) {
    if (OUT._url) URL.revokeObjectURL(OUT._url);
    var url = URL.createObjectURL(blob); OUT._url = url;
    try { window.PwaHint && PwaHint.used(); } catch (e) {}
    var share = COARSE && navigator.canShare && (function () { try { return navigator.canShare({ files: [new File([blob], name, { type: blob.type })] }); } catch (e) { return false; } })();
    OUT.innerHTML = '<div class="card res"><div class="res-h"><span class="ok">✓</span><b></b></div><div class="res-b"><div class="res-t"></div><div class="res-m"><b class="nm"></b><span></span></div></div>' +
      '<div class="res-a"><a class="btn" download>保存する</a>' + (share ? '<button type="button" class="btn-sub sh">共有・写真アプリに保存</button>' : "") + "</div></div>";
    $(".res-h b", OUT).textContent = title;
    $(".res-t", OUT).innerHTML = thumbHtml;
    if (!thumbHtml) { var im = document.createElement("img"); im.src = url; im.alt = "結果"; $(".res-t", OUT).appendChild(im); }
    $(".res-m .nm", OUT).textContent = name;
    $(".res-m span", OUT).textContent = info;
    var a = $("a.btn", OUT); a.href = url; a.download = name;
    var sh = $(".sh", OUT);
    if (sh) sh.addEventListener("click", function () { navigator.share({ files: [new File([blob], name, { type: blob.type })] }).catch(function () {}); });
    OUT.firstChild.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  
  var SPEC = { "30x40": [354, 472, "履歴書", 30, 40], "35x45": [413, 531, "パスポート", 35, 45], "24x30": [283, 354, "運転免許", 24, 30], "51x51": [600, 600, "米国ビザ", 51, 51] };
  var C = null; 
  function single(file) {
    if (C) cropClear();
    var it = { file: file, name: file.name || "image.jpg", size: file.size };
    APP.classList.add("has");
    WORK.innerHTML = '<div class="crop card"><div class="cw"><div class="cbox"><i class="sp"></i></div></div>' +
      '<div class="ctl"><button type="button" class="ib" data-z="-1" aria-label="縮小">−</button><input type="range" class="zoom" min="1" max="5" step="0.01" value="1" aria-label="拡大率"><button type="button" class="ib" data-z="1" aria-label="拡大">+</button></div>' +
      '<div class="ctl2"><button type="button" class="btn-sub" data-rot>↻ 回転</button><button type="button" class="btn-sub" data-new>別の画像</button></div>' +
      '<p class="small chint">ドラッグで位置を、ピンチかスライダーで大きさを調整できます</p></div>';
    OUT.innerHTML = "";
    ACT.hidden = true;
    readHead(it).then(function () { return decode(it); }).then(function (r) {
      C = { it: it, src: r.img, url: r.url, rot: 0, W: r.w, H: r.h, z: 1, tx: 0, ty: 0, r: r };
      var box = $(".cbox", WORK);
      box.innerHTML = '<img class="cimg" alt="" draggable="false"><div class="cgrid"></div>' + (TOOL === "idphoto" ? '<div class="face"><i class="o"></i><i class="l1"></i><i class="l2"></i><span>頭頂</span><span class="b">あご</span></div>' : "");
      $(".cimg", box).src = r.url;
      ACT.hidden = false;
      cropBind(box);
      cropLayout(true);
    }).catch(function (err) {
      WORK.innerHTML = '<div class="card"><p class="err-t">' + (err && err.message === "load" ? "HEIC変換ツールを読み込めませんでした。ネット接続を確認してください。" : "この画像は開けません。別の画像を選んでください。") + "</p></div>";
      APP.classList.remove("has");
    });
  }
  function cropClear() {
    if (C) { release(C.r); if (C.rotUrl) URL.revokeObjectURL(C.rotUrl); }
    C = null;
  }
  function ratio() {
    var o = opts();
    if (TOOL === "idphoto") { var s = SPEC[o.spec] || SPEC["30x40"]; return s[0] / s[1]; }
    if (o.ratio === "orig" || !o.ratio) return C.W / C.H;
    var p = o.ratio.split(":"); return +p[0] / +p[1];
  }
  function cropLayout(reset) {
    if (!C) return;
    var cw = $(".cw", WORK), box = $(".cbox", WORK), img = $(".cimg", WORK);
    var r = ratio(), maxW = cw.clientWidth, maxH = Math.min(window.innerHeight * 0.58, 560);
    var bw = maxW, bh = bw / r;
    if (bh > maxH) { bh = maxH; bw = bh * r; }
    box.style.width = Math.round(bw) + "px"; box.style.height = Math.round(bh) + "px";
    var oldS = C.bw ? C.s0 * C.z : 0, cx = 0.5, cy = 0.5;
    if (!reset && oldS) { cx = (C.bw / 2 - C.tx) / (C.W * oldS); cy = (C.bh / 2 - C.ty) / (C.H * oldS); }
    C.bw = bw; C.bh = bh; C.s0 = Math.max(bw / C.W, bh / C.H);
    if (reset) C.z = 1;
    var s = C.s0 * C.z;
    C.tx = bw / 2 - cx * C.W * s; C.ty = bh / 2 - cy * C.H * s;
    img.style.width = C.W + "px"; img.style.height = C.H + "px";
    $(".zoom", WORK).value = C.z;
    cropApply();
  }
  function cropApply() {
    var s = C.s0 * C.z, dw = C.W * s, dh = C.H * s;
    C.tx = Math.min(0, Math.max(C.bw - dw, C.tx)); C.ty = Math.min(0, Math.max(C.bh - dh, C.ty));
    $(".cimg", WORK).style.transform = "translate3d(" + C.tx + "px," + C.ty + "px,0) scale(" + s + ")";
  }
  function zoomAt(z, px, py) {
    z = Math.max(1, Math.min(5, z));
    var s0 = C.s0 * C.z, s1 = C.s0 * z;
    if (px === undefined) { px = C.bw / 2; py = C.bh / 2; }
    C.tx = px - (px - C.tx) * s1 / s0; C.ty = py - (py - C.ty) * s1 / s0; C.z = z;
    $(".zoom", WORK).value = z;
    cropApply();
  }
  function cropBind(box) {
    var pts = {}, last = null;
    box.addEventListener("pointerdown", function (e) {
      box.setPointerCapture(e.pointerId); pts[e.pointerId] = { x: e.clientX, y: e.clientY }; last = null; box.classList.add("drag");
    });
    box.addEventListener("pointermove", function (e) {
      if (!pts[e.pointerId] || !C) return;
      var p = pts[e.pointerId], ids = Object.keys(pts);
      if (ids.length === 1) { C.tx += e.clientX - p.x; C.ty += e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; cropApply(); return; }
      p.x = e.clientX; p.y = e.clientY;
      var a = pts[ids[0]], b = pts[ids[1]], d = Math.hypot(a.x - b.x, a.y - b.y), rc = box.getBoundingClientRect();
      var mx = (a.x + b.x) / 2 - rc.left, my = (a.y + b.y) / 2 - rc.top;
      if (last) { C.tx += mx - last.mx; C.ty += my - last.my; zoomAt(C.z * d / last.d, mx, my); }
      last = { d: d, mx: mx, my: my };
    });
    function up(e) { delete pts[e.pointerId]; last = null; if (!Object.keys(pts).length) box.classList.remove("drag"); }
    box.addEventListener("pointerup", up); box.addEventListener("pointercancel", up);
    box.addEventListener("wheel", function (e) {
      e.preventDefault(); var rc = box.getBoundingClientRect();
      zoomAt(C.z * Math.exp(-e.deltaY * 0.0015), e.clientX - rc.left, e.clientY - rc.top);
    }, { passive: false });
    var zr = $(".zoom", WORK);
    zr.addEventListener("input", function () { zoomAt(+zr.value); });
    WORK.querySelectorAll("[data-z]").forEach(function (b) { b.addEventListener("click", function () { zoomAt(C.z * (b.getAttribute("data-z") > 0 ? 1.2 : 1 / 1.2)); }); });
    $("[data-rot]", WORK).addEventListener("click", rotate);
    $("[data-new]", WORK).addEventListener("click", function () { INPUT.click(); });
  }
  function rotate() {
    if (!C) return;
    var c = canvasOf(C.H, C.W), g = c.getContext("2d");
    g.translate(C.H, 0); g.rotate(Math.PI / 2); g.drawImage(C.src, 0, 0);
    if (C.src.tagName === "CANVAS") freeCanvas(C.src);
    C.src = c; var t = C.W; C.W = C.H; C.H = t;
    c.toBlob(function (b) {
      if (C.rotUrl) URL.revokeObjectURL(C.rotUrl);
      C.rotUrl = URL.createObjectURL(b);
      var img = $(".cimg", WORK); img.src = C.rotUrl;
      cropLayout(true);
    }, "image/jpeg", 0.9);
  }
  function doCrop() {
    if (!C) return;
    var o = opts(), s = C.s0 * C.z;
    var rect = { x: -C.tx / s, y: -C.ty / s, w: C.bw / s, h: C.bh / s };
    rect.x = Math.max(0, rect.x); rect.y = Math.max(0, rect.y);
    rect.w = Math.min(C.W - rect.x, rect.w); rect.h = Math.min(C.H - rect.y, rect.h);
    var it = C.it, mime, w, h, target = 0, label = "";
    if (TOOL === "idphoto") {
      var sp = SPEC[o.spec] || SPEC["30x40"]; w = sp[0]; h = sp[1]; mime = "image/jpeg"; target = +o.target * 1024; label = sp[2];
    } else {
      mime = outMime(it.mime, o.fmt);
      var sz = L.fitSize(Math.round(rect.w), Math.round(rect.h), { maxPixels: MAXPX }); w = sz.w; h = sz.h;
    }
    ACT.disabled = true; ACT.textContent = "作成中…";
    var job = target ? toTarget(C.src, w, h, mime, target, rect, function () { return true; }).then(function (r) { return r.blob; })
      : (function () { var c = draw(C.src, w, h, mime === "image/jpeg", rect); return encode(c, mime, 0.95).then(function (b) { freeCanvas(c); return b; }); })();
    job.then(function (b) {
      var name = L.baseName(it.name) + (TOOL === "idphoto" ? "_" + label + "_" + w + "x" + h : "_crop") + "." + L.extOf(b.type);
      var info = w + "×" + h + "px · " + L.fmtBytes(b.size) + (target && b.size > target ? "（目標より少し大きめ）" : "");
      resultCard(b, name, "", info, TOOL === "idphoto" ? label + "サイズにしました" : "切り抜きました");
      if (TOOL === "idphoto" && o.sheet !== "0") sheetCard(b, sp, L.baseName(it.name));
    }).catch(function () { toast("作成できませんでした。もう一度お試しください"); }).then(function () {
      ACT.disabled = false; ACT.textContent = "切り抜く";
    });
  }

  /* ---------- L判シート (コンビニ・写真店プリント用) ---------- */
  function sheetCard(blob, sp, base) {
    var mmw = sp[3], mmh = sp[4], g = 2, m = 3, DPI = 300 / 25.4;
    function fit(W, H) { var c = Math.floor((W - 2 * m + g) / (mmw + g)), r = Math.floor((H - 2 * m + g) / (mmh + g)); return { c: c, r: r, n: c * r, W: W, H: H }; }
    var a = fit(89, 127), b = fit(127, 89), L2 = b.n > a.n ? b : a;
    if (!L2.n) return;
    var img = new Image(), u = URL.createObjectURL(blob);
    img.onload = function () {
      var cw = Math.round(L2.W * DPI), ch = Math.round(L2.H * DPI), c = canvasOf(cw, ch), x = c.getContext("2d");
      x.fillStyle = "#fff"; x.fillRect(0, 0, cw, ch);
      var pw = mmw * DPI, ph = mmh * DPI, gw = (L2.c * mmw + (L2.c - 1) * g) * DPI, gh = (L2.r * mmh + (L2.r - 1) * g) * DPI;
      var ox = (cw - gw) / 2, oy = (ch - gh) / 2;
      x.imageSmoothingQuality = "high";
      for (var r = 0; r < L2.r; r++) for (var k = 0; k < L2.c; k++) {
        var px = Math.round(ox + k * (mmw + g) * DPI), py = Math.round(oy + r * (mmh + g) * DPI);
        x.drawImage(img, px, py, Math.round(pw), Math.round(ph));
        x.strokeStyle = "#c8c8c8"; x.lineWidth = 1; x.strokeRect(px - 0.5, py - 0.5, Math.round(pw) + 1, Math.round(ph) + 1);
      }
      URL.revokeObjectURL(u);
      c.toBlob(function (sb) {
        freeCanvas(c);
        if (!sb) return;
        var name = base + "_L判_" + L2.n + "枚.jpg", url = URL.createObjectURL(sb);
        var share = COARSE && navigator.canShare && (function () { try { return navigator.canShare({ files: [new File([sb], name, { type: sb.type })] }); } catch (e) { return false; } })();
        var d = document.createElement("div");
        d.className = "card res sheet";
        d.innerHTML = '<div class="res-h"><span class="ok">✓</span><b>L判シート（' + L2.n + '枚並び）もできました</b></div><div class="res-b"><div class="res-t"><img alt="L判シート"></div><div class="res-m"><b class="nm"></b><span>89×127mm・300dpi。コンビニの「写真プリント（L判）」でそのまま印刷できます。</span></div></div>' +
          '<div class="res-a"><a class="btn" download>L判シートを保存</a>' + (share ? '<button type="button" class="btn-sub sh">共有・写真アプリに保存</button>' : "") + "</div>";
        $("img", d).src = url; $(".nm", d).textContent = name;
        var a2 = $("a.btn", d); a2.href = url; a2.download = name;
        var sh = $(".sh", d);
        if (sh) sh.addEventListener("click", function () { navigator.share({ files: [new File([sb], name, { type: sb.type })] }).catch(function () {}); });
        OUT.appendChild(d);
      }, "image/jpeg", 0.95);
    };
    img.src = u;
  }

  
  INPUT.addEventListener("change", function () { addFiles(INPUT.files); INPUT.value = ""; });
  DROP.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); INPUT.click(); } });
  var dragN = 0;
  document.addEventListener("dragenter", function (e) { if (e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], "Files") >= 0) { dragN++; document.body.classList.add("dragging"); } });
  document.addEventListener("dragleave", function () { if (--dragN <= 0) { dragN = 0; document.body.classList.remove("dragging"); } });
  document.addEventListener("dragover", function (e) { if (e.dataTransfer) { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; } });
  document.addEventListener("drop", function (e) {
    dragN = 0; document.body.classList.remove("dragging");
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) { e.preventDefault(); addFiles(e.dataTransfer.files); }
  });
  document.addEventListener("paste", function (e) {
    var fs = [];
    Array.prototype.forEach.call((e.clipboardData && e.clipboardData.items) || [], function (x) {
      if (x.kind === "file") { var f = x.getAsFile(); if (f) fs.push(f.name && f.name !== "image.png" ? f : new File([f], "pasted_" + (seq + 1) + "." + (L.extOf(f.type)), { type: f.type })); }
    });
    if (fs.length) { e.preventDefault(); addFiles(fs); }
  });

  var tmr = null;
  function onOpt(e) {
    syncUi();
    try { localStorage.setItem(OKEY, JSON.stringify(opts())); } catch (x) {}
    if (TOOL === "crop" || TOOL === "idphoto") { if (e && /ratio|spec/.test(e.target.name)) cropLayout(true); if (OUT.firstChild) OUT.innerHTML = ""; return; }
    if (LISTMODE) { if (TOOL === "gif" && OUT.firstChild) OUT.innerHTML = ""; return; }
    clearTimeout(tmr);
    var typing = e && e.target && e.target.type === "number";
    tmr = setTimeout(function () { if (items.length) run(); }, typing ? 600 : 120);
  }
  FORM.addEventListener("change", onOpt);
  FORM.addEventListener("input", function (e) { if (e.target.type === "range" || e.target.type === "number") { syncUi(); if (e.target.type === "number") onOpt(e); } });
  FORM.querySelectorAll("[data-fill]").forEach(function (box) {
    box.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      var inp = FORM.querySelector('[name="' + box.getAttribute("data-fill") + '"]'); inp.value = b.getAttribute("data-v");
      onOpt({ target: inp });
    });
  });
  if (ACT) ACT.addEventListener("click", function () { TOOL === "pdf" ? makePdf() : TOOL === "gif" ? makeAnim() : doCrop(); });
  window.addEventListener("resize", function () { if (C) cropLayout(false); });

  
  var toastEl = null, toastT = null;
  function toast(msg) {
    if (!toastEl) { toastEl = document.createElement("div"); toastEl.className = "toast"; toastEl.setAttribute("role", "status"); document.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.classList.add("on");
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove("on"); }, 2600);
  }

  
  var DEMO = { compress: ["sample-1.jpg"], resize: ["sample-1.jpg"], convert: ["sample-2.jpg"], heic: ["sample.heic"],
    crop: ["sample-2.jpg"], idphoto: ["sample-portrait.jpg"], location: ["sample-gps.jpg"],
    pdf: ["sample-1.jpg", "sample-2.jpg", "sample-3.jpg"], gif: ["sample-1.jpg", "sample-2.jpg", "sample-3.jpg"] };
  var demoBtn = $("#demo");
  function demo() {
    var names = DEMO[TOOL] || ["sample-1.jpg"], base = document.querySelector('script[src*="app.js"]').src;
    if (demoBtn) demoBtn.disabled = true;
    Promise.all(names.map(function (n, i) {
      return fetch(new URL("../samples/" + n + (new URL(base).search || ""), base).href).then(function (r) { if (!r.ok) throw new Error("demo"); return r.blob(); }).then(function (b) {
        var ext = n.split(".").pop(), type = ext === "heic" ? "image/heic" : "image/jpeg";
        return new File([b], "sample_" + (i + 1) + "." + ext, { type: type });
      });
    })).then(addFiles).catch(function () { toast("サンプル画像を読み込めませんでした。ネット接続を確認してください"); })
      .then(function () { if (demoBtn) demoBtn.disabled = false; });
  }
  if (demoBtn) demoBtn.addEventListener("click", demo);

  restore();
  checkWebp().then(syncUi);
  syncUi();
  if (!COARSE) document.body.classList.add("fine");
  if (/[?&]demo\b/.test(location.search)) demo();
})();
