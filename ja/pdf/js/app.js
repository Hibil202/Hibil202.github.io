
(function () {
  "use strict";
  var C = window.PDFCore;
  var ME = document.currentScript && document.currentScript.src;
  var ROOT = ME ? new URL("../", ME).href : location.href;
  var VEND = ROOT + "vendor/";
  var QV = ME && ME.indexOf("?") > 0 ? ME.slice(ME.indexOf("?")) : "";
  var IS_TOUCH = matchMedia("(pointer:coarse)").matches;

  
  var libs = {};
  function script(src, name) {
    return new Promise(function (ok, no) {
      if (window[name]) return ok(window[name]);
      var s = document.createElement("script");
      s.src = src; s.async = true;
      s.onload = function () { window[name] ? ok(window[name]) : no(new Error("lib")); };
      s.onerror = function () { no(new Error("lib")); };
      document.head.appendChild(s);
    });
  }
  function once(k, f) { if (!libs[k]) { libs[k] = f().catch(function (e) { delete libs[k]; throw e; }); } return libs[k]; }
  function pdfLib() { return once("pl", function () { return script(VEND + "pdf-lib.min.js", "PDFLib"); }); }
  function zipLib() { return once("zip", function () { return script(VEND + "fflate.min.js", "fflate"); }); }
  function sortLib() { return once("sort", function () { return script(VEND + "Sortable.min.js", "Sortable"); }); }
  function pdfjs() {
    return once("pj", function () {
      return import(VEND + "pdf.min.mjs").then(function (m) { m.GlobalWorkerOptions.workerSrc = VEND + "pdf.worker.min.mjs"; return m; });
    });
  }

  
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function tick() { return new Promise(function (r) { setTimeout(r, 0); }); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  var uid = 0;
  function isPdf(f) { return /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name); }
  function isHwp(f) { return /\.hwpx?$/i.test(f.name || "") || /hwp/i.test(f.type || ""); }
  function isImg(f) { return /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp|heic|heif|avif)$/i.test(f.name); }
  function readBytes(f) {
    if (f.arrayBuffer) return f.arrayBuffer().then(function (b) { return new Uint8Array(b); });
    return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(new Uint8Array(r.result)); }; r.onerror = no; r.readAsArrayBuffer(f); });
  }
  function toBlob(canvas, type, q) {
    return new Promise(function (ok, no) { canvas.toBlob(function (b) { b ? ok(b) : no(new Error("canvas")); }, type, q); });
  }
  function ev(name, p) { try { if (window.gtag) window.gtag("event", name, p || {}); } catch (e) {} }
  var ICON = {
    up: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"/></svg>',
    down: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
    x: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    rot: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg>',
    ok: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    chk: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    dl: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/></svg>',
    share: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4M8 8l4-4 4 4"/><path d="M6 12v7a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-7"/></svg>'
  };

  function friendly(err) {
    var m = String(err && (err.message || err.name) || err);
    if (err && err.name === "PasswordException") return "パスワード付きのPDFのため開けません。作成元のアプリでパスワードを解除してから、もう一度選んでください。";
    if (/lib/.test(m)) return "必要なプログラムを読み込めませんでした。インターネット接続を確認して、ページを再読み込みしてください。";
    if (/Invalid PDF|InvalidPDF|No PDF header|Failed to parse/i.test(m) || (err && err.name === "InvalidPDFException")) return "PDFファイルではないか、壊れたファイルです。";
    if (/memory|allocation|Array buffer/i.test(m)) return "端末のメモリが足りません。ファイルの数を減らすか、パソコンでお試しください。";
    return "処理中に問題が起きました。別のファイルで試すか、再読み込みしてからもう一度お試しください。(" + m.slice(0, 80) + ")";
  }

  
  function openPj(bytes) {
    return pdfjs().then(function (pj) {
      var task = pj.getDocument({ data: bytes.slice(), isEvalSupported: false, cMapUrl: VEND + "cmaps/", cMapPacked: true, standardFontDataUrl: VEND + "standard_fonts/" });
      return task.promise.catch(function (e) {
        if (e && e.name === "PasswordException") throw e;
        if (/destroyed|Worker was terminated/i.test(String(e && e.message))) { var p = new Error("password"); p.name = "PasswordException"; throw p; }
        throw e;
      });
    });
  }

  
  function openForCopy(doc) {
    return pdfLib().then(function (L) {
      return L.PDFDocument.load(doc.bytes, { updateMetadata: false }).catch(function (e) {
        if (!/encrypt/i.test(String(e && e.message))) throw e;
        return rasterize(doc, 150, 0.85).then(function (b) { doc.raster = true; return L.PDFDocument.load(b); });
      });
    });
  }

  function renderPage(pjdoc, n, scale) {
    return pjdoc.getPage(n).then(function (page) {
      var vp = page.getViewport({ scale: scale });
      var c = document.createElement("canvas");
      c.width = Math.max(1, Math.floor(vp.width)); c.height = Math.max(1, Math.floor(vp.height));
      var ctx = c.getContext("2d", { alpha: false });
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
      return page.render({ canvasContext: ctx, viewport: vp }).promise.then(function () { page.cleanup(); return c; });
    });
  }

  
  function rasterize(doc, dpi, q, onp) {
    return Promise.all([pdfLib(), doc.pj ? Promise.resolve(doc.pj) : openPj(doc.bytes)]).then(function (r) {
      var L = r[0], pj = r[1], out;
      doc.pj = pj;
      return L.PDFDocument.create().then(function (o) {
        out = o;
        var chain = Promise.resolve();
        for (var i = 1; i <= pj.numPages; i++) (function (n) {
          chain = chain.then(function () { return pj.getPage(n); }).then(function (page) {
            var vp1 = page.getViewport({ scale: 1 });
            var s = C.safeScale(vp1.width, vp1.height, dpi, 9000000);
            page.cleanup();
            return renderPage(pj, n, s).then(function (c) { return toBlob(c, "image/jpeg", q).then(function (b) { c.width = c.height = 0; return b.arrayBuffer(); }); })
              .then(function (ab) { return out.embedJpg(ab); })
              .then(function (img) {
                var p = out.addPage([vp1.width, vp1.height]);
                p.drawImage(img, { x: 0, y: 0, width: vp1.width, height: vp1.height });
                if (onp) onp(n, pj.numPages);
                return tick();
              });
          });
        })(i);
        return chain.then(function () { return out.save({ useObjectStreams: true }); });
      });
    });
  }

  
  var thumbQ = [], thumbBusy = 0;
  function pumpThumbs() {
    while (thumbBusy < 2 && thumbQ.length) {
      var job = thumbQ.shift();
      if (!job.box.isConnected) continue;
      thumbBusy++;
      (function (job) {
        job.doc.pjReady.then(function (pj) {
          return pj.getPage(job.n).then(function (page) {
            var vp = page.getViewport({ scale: 1 });
            var s = Math.min(3, (job.w * (window.devicePixelRatio || 1)) / vp.width);
            page.cleanup();
            return renderPage(pj, job.n, s);
          });
        }).then(function (c) {
          c.className = "cv"; job.box.innerHTML = ""; job.box.appendChild(c); job.box.classList.add("ld");
        }).catch(function () { job.box.classList.add("bad"); })
          .then(function () { thumbBusy--; pumpThumbs(); });
      })(job);
    }
  }
  var io = "IntersectionObserver" in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (e.isIntersecting && e.target._job) { thumbQ.push(e.target._job); e.target._job = null; io.unobserve(e.target); pumpThumbs(); }
    });
  }, { rootMargin: "300px" }) : null;
  function thumb(box, doc, n, w) {
    box._job = { box: box, doc: doc, n: n, w: w };
    if (io) io.observe(box); else { thumbQ.push(box._job); pumpThumbs(); }
  }

  
  function save(blob, name) {
    var u = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = u; a.download = name; a.rel = "noopener";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
  }
  function canShare(files) {
    try { return !!(IS_TOUCH && navigator.canShare && navigator.canShare({ files: files })); } catch (e) { return false; }
  }
  function zipOut(outs, name) {
    return zipLib().then(function (F) {
      return Promise.all(outs.map(function (o) { return o.blob.arrayBuffer(); })).then(function (bufs) {
        var z = {};
        outs.forEach(function (o, i) { z[o.name] = [new Uint8Array(bufs[i]), { level: 0 }]; });
        return new Blob([F.zipSync(z)], { type: "application/zip" });
      }).then(function (b) { return { blob: b, name: name }; });
    });
  }

  
  function Tool(ws) {
    var T = this;
    T.ws = ws; T.ui = ws.getAttribute("data-ui"); T.multi = ws.getAttribute("data-multi") === "1";
    T.drop = $(".drop", ws); T.stage = $(".stage", ws); T.items = $(".items", ws); T.info = $(".info", ws);
    T.go = $(".go", ws); T.err = $(".err", ws); T.prog = $(".prog", ws); T.done = $(".done", ws);
    T.fin = $(".fin", ws); T.form = $(".opt", ws); T.docs = []; T.busy = false;
    T.h = UI[T.ui];
    T.drop.addEventListener("click", function () { T.fin.click(); });
    T.drop.addEventListener("keydown", function (e) { if (e.target !== T.drop) return; if (e.key === "Enter" || e.key === " ") { e.preventDefault(); T.fin.click(); } });
    T.fin.addEventListener("change", function () { var f = Array.prototype.slice.call(T.fin.files); T.fin.value = ""; if (f.length) T.add(f); });
    $(".add", ws).addEventListener("click", function () { T.fin.click(); });
    $(".reset", ws).addEventListener("click", function () { T.reset(); });
    T.go.addEventListener("click", function () { T.run(); });
    if (T.form) {
      T.form.addEventListener("change", function () { if (!T.busy) T.clearDone(); T.showOpts(); if (T.h.opt) T.h.opt(T); });
      T.form.addEventListener("input", function (e) { if (T.h.input) T.h.input(T, e); });
      T.form.addEventListener("submit", function (e) { e.preventDefault(); });
      T.showOpts();
    }
    if (!T.multi) $(".add", ws).hidden = true;
    var demo = $(".demo", ws);
    if (demo) demo.addEventListener("click", function (e) {
      e.stopPropagation();
      if (demo.disabled) return;
      demo.disabled = true; demo.textContent = "サンプルを作成中…";
      sampleFiles(T.ui).then(function (f) { T.add(f); ev("pdf_demo", { tool: T.ui }); })
        .catch(function (er) { T.flashDrop(friendly(er)); })
        .then(function () { demo.disabled = false; demo.textContent = "サンプルで試してみる"; });
    });
    
    var depth = 0;
    document.addEventListener("dragenter", function (e) { if (hasFiles(e)) { depth++; document.body.classList.add("dragging"); } });
    document.addEventListener("dragleave", function () { if (--depth <= 0) { depth = 0; document.body.classList.remove("dragging"); } });
    document.addEventListener("dragover", function (e) { if (hasFiles(e)) e.preventDefault(); });
    document.addEventListener("drop", function (e) {
      if (!hasFiles(e)) return;
      e.preventDefault(); depth = 0; document.body.classList.remove("dragging");
      var f = Array.prototype.slice.call(e.dataTransfer.files || []);
      if (f.length && !T.busy) T.add(f);
    });
    T.h.init && T.h.init(T);
  }
  function hasFiles(e) { var t = e.dataTransfer && e.dataTransfer.types; return t && Array.prototype.indexOf.call(t, "Files") >= 0; }

  Tool.prototype.opt = function (name) {
    var f = this.form && this.form.elements[name];
    if (!f) return null;
    if (f.length !== undefined && !f.tagName) { for (var i = 0; i < f.length; i++) if (f[i].checked) return f[i].value; return null; }
    return f.type === "checkbox" ? f.checked : f.value;
  };
  Tool.prototype.showOpts = function () {
    var T = this;
    $$("[data-show]", T.form).forEach(function (n) {
      var m = n.getAttribute("data-show").split("="), v = T.opt(m[0]);
      n.hidden = m[1].split("|").indexOf(v) < 0;
    });
  };
  Tool.prototype.error = function (msg) { this.err.textContent = msg || ""; this.err.hidden = !msg; };
  Tool.prototype.progress = function (p, txt) {
    if (p == null) { this.prog.hidden = true; return; }
    this.prog.hidden = false;
    $(".pbar i", this.prog).style.transform = "scaleX(" + Math.max(0.03, Math.min(1, p)) + ")";
    $(".ptxt", this.prog).textContent = txt || "";
  };
  Tool.prototype.reset = function () {
    var T = this;
    T.docs.forEach(function (d) { if (d.pj) try { d.pj.destroy(); } catch (e) {} if (d.hd) { try { d.hd.free(); } catch (e) {} d.hd = null; } if (d.url) URL.revokeObjectURL(d.url); });
    T.docs = []; T.items.innerHTML = ""; T.list = null; T.grid = null; T.pages = null; T.error(""); T.progress(null);
    T.clearDone();
    T.stage.hidden = true; T.drop.hidden = false;
    T.h.reset && T.h.reset(T);
    T.ws.classList.remove("on");
  };
  Tool.prototype.clearDone = function () {
    (this.outUrls || []).forEach(function (u) { URL.revokeObjectURL(u); });
    this.outUrls = []; this.done.innerHTML = ""; this.done.hidden = true;
  };
  Tool.prototype.add = function (files) {
    var T = this, ok = files.filter(T.h.accept || (T.h.img ? isImg : isPdf)), bad = files.length - ok.length;
    T.clearDone();
    if (!ok.length) { T.flashDrop(T.h.only || (T.h.img ? "画像ファイル（JPG・PNGなど）だけ追加できます。" : "PDFファイルだけ追加できます。")); return; }
    if (!T.multi) { T.reset(); ok = ok.slice(0, 1); }
    T.drop.hidden = true; T.stage.hidden = false; T.ws.classList.add("on");
    T.error(bad && !T.h.accept ? "PDF以外のファイル" + bad + "件を除外しました。" : "");
    if (T.h.img) bad && T.error("画像以外のファイル" + bad + "件を除外しました。");
    var start = T.docs.length;
    ok.forEach(function (f) {
      var d = { id: ++uid, file: f, name: f.name, size: f.size };
      T.docs.push(d);
      if (!T.h.img && !T.h.accept) {
        d.bytesReady = readBytes(f).then(function (b) { d.bytes = b; return b; });
        d.pjReady = d.bytesReady.then(openPj).then(function (pj) { d.pj = pj; d.n = pj.numPages; return pj; });
        d.pjReady.catch(function (e) { d.err = friendly(e); });
      }
    });
    T.h.add(T, T.docs.slice(start));
    ev("pdf_files_added", { tool: T.ui, count: ok.length });
    if (!IS_TOUCH || window.innerWidth > 900) return;
    setTimeout(function () { T.ws.scrollIntoView({ behavior: "smooth", block: "start" }); }, 60);
  };
  Tool.prototype.flashDrop = function (msg) {
    var T = this, s = $("small", T.drop), old = s.getAttribute("data-o") || s.textContent;
    s.setAttribute("data-o", old); s.textContent = msg; T.drop.classList.add("warn");
    setTimeout(function () { s.textContent = old; T.drop.classList.remove("warn"); }, 2600);
  };
  Tool.prototype.ready = function () {
    var T = this;
    return Promise.all(T.docs.map(function (d) { return d.pjReady ? d.pjReady.catch(function () {}) : null; })).then(function () {
      var bad = T.docs.filter(function (d) { return d.err; });
      if (bad.length) throw new Error("§" + bad[0].name + ": " + bad[0].err);
    });
  };
  Tool.prototype.run = function () {
    var T = this;
    if (T.busy) return;
    var pre = T.h.check ? T.h.check(T) : null;
    if (pre) { T.error(pre); return; }
    T.busy = true; T.error(""); T.clearDone(); T.go.disabled = true; T.ws.classList.add("busy");
    T.progress(0.02, "準備中…");
    var t0 = Date.now();
    Promise.resolve().then(function () { return T.ready(); }).then(function () { return T.h.run(T); }).then(function (res) {
      T.progress(null);
      T.showDone(res);
      ev("pdf_tool_done", { tool: T.ui, ms: Date.now() - t0 });
    }).catch(function (e) {
      T.progress(null);
      var m = String(e && e.message || "");
      T.error(m.charAt(0) === "§" ? m.slice(1) : friendly(e));
      if (window.console) console.error(e);
    }).then(function () { T.busy = false; T.go.disabled = false; T.ws.classList.remove("busy"); });
  };

  /* res: {outs:[{blob,name,url?}], title, note, zipName, grid} */
  Tool.prototype.showDone = function (res) {
    var T = this, outs = res.outs || [], d = T.done;
    T.outUrls = [];
    var total = outs.reduce(function (s, o) { return s + o.blob.size; }, 0);
    var html = '<div class="dhead"><i class="okc">' + ICON.ok + '</i><div><b>' + esc(res.title || "完了しました") + '</b>' +
      (res.note ? '<p>' + res.note + '</p>' : "") + '</div></div>';
    if (res.extra) html += res.extra;
    if (outs.length) {
      html += '<div class="dact"><button type="button" class="btn dl">' + ICON.dl + '<span>' +
        (outs.length > 1 ? "まとめて保存 (ZIP · " + C.fmtSize(total) + ")" : "保存 · " + C.fmtSize(total)) + '</span></button>' +
        '<button type="button" class="btn-sub sh" hidden>' + ICON.share + '<span>共有・保存</span></button></div>';
      if (outs.length > 1 || res.grid) {
        html += '<ul class="outs' + (res.grid ? " og" : "") + '">' + outs.map(function (o, i) {
          var u = URL.createObjectURL(o.blob); T.outUrls.push(u);
          return '<li><a href="' + u + '" download="' + esc(o.name) + '">' + (res.grid ? '<img src="' + u + '" alt="" loading="lazy">' : "") +
            '<span>' + esc(o.name) + '</span><small>' + C.fmtSize(o.blob.size) + '</small></a></li>';
        }).join("") + "</ul>";
      }
    }
    html += '<div class="dmore"><button type="button" class="lnk again">別のファイルで行う</button>' +
      (T.h.keep === false ? "" : '<button type="button" class="lnk back">設定を変えてやり直す</button>') + '</div>';
    d.innerHTML = html; d.hidden = false;
    if (res.after) res.after(d);
    try { if (window.PwaHint && outs.length) window.PwaHint.used(); } catch (e) {}
    var files = outs.map(function (o) { try { return new File([o.blob], o.name, { type: o.blob.type }); } catch (e) { return null; } }).filter(Boolean);
    var dl = $(".dl", d), sh = $(".sh", d);
    if (dl) dl.addEventListener("click", function () {
      if (outs.length === 1) { save(outs[0].blob, outs[0].name); ev("pdf_download", { tool: T.ui }); return; }
      dl.disabled = true;
      zipOut(outs, res.zipName || "PDF工房.zip").then(function (z) { save(z.blob, z.name); ev("pdf_download", { tool: T.ui, zip: 1 }); })
        .catch(function (e) { T.error(friendly(e)); }).then(function () { dl.disabled = false; });
    });
    if (sh && files.length && canShare(files)) {
      sh.hidden = false;
      sh.addEventListener("click", function () { navigator.share({ files: files }).catch(function () {}); ev("pdf_share", { tool: T.ui }); });
    }
    $(".again", d).addEventListener("click", function () { T.reset(); T.ws.scrollIntoView({ behavior: "smooth", block: "start" }); });
    var back = $(".back", d);
    if (back) back.addEventListener("click", function () { T.clearDone(); T.go.focus(); });
    setTimeout(function () { d.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, 50);
  };

  
  function fileList(T, render) {
    if (!T.list) {
      T.list = el("ol", "flist"); T.items.appendChild(T.list);
      T.list.addEventListener("click", function (e) {
        var b = e.target.closest("button"); if (!b) return;
        var li = b.closest("li"), id = +li.getAttribute("data-id"), i = T.docs.findIndex(function (d) { return d.id === id; });
        if (b.classList.contains("rm")) { var d = T.docs.splice(i, 1)[0]; if (d.pj) d.pj.destroy(); if (d.url) URL.revokeObjectURL(d.url); li.remove(); }
        else if (b.classList.contains("up") && i > 0) { T.docs.splice(i - 1, 0, T.docs.splice(i, 1)[0]); li.previousElementSibling.before(li); }
        else if (b.classList.contains("dn") && i < T.docs.length - 1) { T.docs.splice(i + 1, 0, T.docs.splice(i, 1)[0]); li.nextElementSibling.after(li); }
        T.h.count(T);
        if (!T.docs.length) T.reset();
      });
      sortLib().then(function (S) {
        S.create(T.list, { animation: 180, delay: 160, delayOnTouchOnly: true, ghostClass: "ghost", chosenClass: "chosen", filter: "button", preventOnFilter: false,
          onEnd: function () {
            var ids = $$("li", T.list).map(function (li) { return +li.getAttribute("data-id"); });
            T.docs.sort(function (a, b) { return ids.indexOf(a.id) - ids.indexOf(b.id); });
          } });
      }).catch(function () {});
    }
  }
  function fileRow(d, thumbHtml, meta) {
    var li = el("li", "fi");
    li.setAttribute("data-id", d.id);
    li.innerHTML = '<span class="th">' + thumbHtml + '</span><span class="fm"><b>' + esc(d.name) + '</b><small>' + meta + '</small></span>' +
      '<span class="fb"><button type="button" class="ib up" aria-label="上へ">' + ICON.up + '</button><button type="button" class="ib dn" aria-label="下へ">' + ICON.down +
      '</button><button type="button" class="ib rm" aria-label="外す">' + ICON.x + '</button></span>';
    return li;
  }

  
  function pageGrid(T, docs, opts) {
    if (!T.grid) { T.grid = el("div", "pgrid" + (opts.cls ? " " + opts.cls : "")); T.items.appendChild(T.grid); T.pages = []; }
    var chain = Promise.resolve();
    docs.forEach(function (d) {
      var ph = el("div", "pload", '<span class="spin"></span>' + esc(d.name) + " を開いています…");
      T.grid.appendChild(ph);
      chain = chain.then(function () { return d.pjReady; }).then(function (pj) {
        var frag = document.createDocumentFragment(), proms = [];
        for (var n = 1; n <= pj.numPages; n++) {
          var p = { key: ++uid, doc: d, idx: n - 1, rot: 0, del: false, sel: false };
          T.pages.push(p);
          var card = el("div", "pg");
          card.setAttribute("data-k", p.key);
          card.innerHTML = '<div class="pv"><div class="pvi"></div>' + (opts.overlay || "") + '</div><span class="pn">' + n + "</span>" + (opts.buttons || "");
          p.card = card;
          thumb($(".pvi", card), d, n, opts.w || 150);
          frag.appendChild(card);
          if (opts.size) proms.push(pj.getPage(n).then((function (p) { return function (pg) { var v = pg.getViewport({ scale: 1 }); p.w = v.width; p.h = v.height; pg.cleanup(); $(".pv", p.card).style.aspectRatio = v.width + " / " + v.height; }; })(p)));
        }
        ph.replaceWith(frag);
        return Promise.all(proms);
      }).catch(function (e) { ph.className = "pload bad"; ph.textContent = d.name + ": " + friendly(e); });
    });
    return chain;
  }

  
  var UI = {};

  UI.merge = {
    add: function (T, docs) {
      fileList(T);
      docs.forEach(function (d) {
        var li = fileRow(d, '<span class="pvi"></span>', C.fmtSize(d.size));
        T.list.appendChild(li);
        thumb($(".pvi", li), d, 1, 56);
        d.pjReady.then(function (pj) { $("small", li).textContent = pj.numPages + "ページ · " + C.fmtSize(d.size); })
          .catch(function (e) { li.classList.add("bad"); $("small", li).textContent = friendly(e); });
      });
      UI.merge.count(T);
    },
    count: function (T) {
      Promise.all(T.docs.map(function (d) { return d.pjReady.catch(function () { return null; }); })).then(function () {
        var pages = T.docs.reduce(function (s, d) { return s + (d.n || 0); }, 0);
        T.info.textContent = "PDF " + T.docs.length + "件 · 合計 " + pages + "ページ";
      });
      T.go.textContent = T.docs.length > 1 ? "PDF " + T.docs.length + "件を結合" : "PDFを結合";
    },
    check: function (T) { return T.docs.length < 2 ? "結合するPDFを2つ以上追加してください。「＋ ファイルを追加」を押してください。" : null; },
    run: function (T) {
      return pdfLib().then(function (L) {
        return L.PDFDocument.create().then(function (out) {
          var chain = Promise.resolve(), raster = 0;
          T.docs.forEach(function (d, i) {
            chain = chain.then(function () { T.progress((i + 0.3) / (T.docs.length + 1), (i + 1) + "/" + T.docs.length + " 結合中…"); return openForCopy(d); })
              .then(function (src) { if (d.raster) raster++; return out.copyPages(src, src.getPageIndices()); })
              .then(function (ps) { ps.forEach(function (p) { out.addPage(p); }); return tick(); });
          });
          return chain.then(function () { T.progress(0.95, "保存中…"); return out.save({ useObjectStreams: true }); }).then(function (b) {
            var n = out.getPageCount();
            return { outs: [{ blob: new Blob([b], { type: "application/pdf" }), name: C.baseName(T.docs[0].name) + "_結合.pdf" }],
              title: "PDF " + T.docs.length + "件を結合しました", note: "合計 " + n + "ページ" + (raster ? " · 保護されたPDF " + raster + "件はページを画像に変換しました（文字の選択不可）" : "") };
          });
        });
      });
    }
  };

  UI.split = {
    init: function (T) { T.rangeInput = T.form.elements.range; },
    add: function (T, docs) {
      var d = docs[0];
      pageGrid(T, docs, { cls: "sel", overlay: '<span class="ck">' + ICON.chk + "</span>" }).then(function () {
        if (!d.n) return;
        T.info.textContent = d.name + " · " + d.n + "ページ · " + C.fmtSize(d.size);
        UI.split.opt(T);
      });
      if (!T.gridBound) {
        T.gridBound = true;
        T.items.addEventListener("click", function (e) {
          var c = e.target.closest(".pg"); if (!c || T.opt("mode") !== "pick") return;
          var p = T.pages.find(function (x) { return x.key === +c.getAttribute("data-k"); });
          p.sel = !p.sel; c.classList.toggle("on", p.sel);
          T.rangeInput.value = C.toRanges(T.pages.filter(function (x) { return x.sel; }).map(function (x) { return x.idx; }));
          UI.split.label(T);
        });
      }
    },
    input: function (T, e) {
      if (e.target.name === "every") { if (!T.busy) T.clearDone(); UI.split.label(T); return; }
      if (e.target.name !== "range" || !T.pages) return;
      if (!T.busy) T.clearDone();
      var r = C.parseRange(T.rangeInput.value, T.pages.length), set = {};
      (r.pages || []).forEach(function (i) { set[i] = 1; });
      T.pages.forEach(function (p) { p.sel = !!set[p.idx]; p.card.classList.toggle("on", p.sel); });
      UI.split.label(T);
    },
    opt: function (T) { T.items.classList.toggle("picking", T.opt("mode") === "pick"); UI.split.label(T); },
    label: function (T) {
      var m = T.opt("mode"), n = T.pages ? T.pages.length : 0;
      if (m === "pick") {
        var k = T.pages ? T.pages.filter(function (p) { return p.sel; }).length : 0;
        T.go.textContent = k ? k + "ページを抽出して新しいPDFを作成" : "抽出するページを選んでください";
      } else if (m === "each") T.go.textContent = n + "個のファイルに分割";
      else { var e = Math.max(1, +T.opt("every") || 1); T.go.textContent = Math.ceil(n / e) + "個のファイルに分割（" + e + "ページずつ）"; }
    },
    check: function (T) {
      if (!T.pages || !T.pages.length) return "PDFを開いています。少々お待ちください。";
      if (T.opt("mode") === "pick") { var r = C.parseRange(T.rangeInput.value, T.pages.length); if (r.error) return r.error; }
      if (T.opt("mode") === "every" && !(+T.opt("every") >= 1)) return "何ページずつ分けるか、1以上の数字を入力してください。";
      return null;
    },
    run: function (T) {
      var d = T.docs[0], m = T.opt("mode"), base = C.baseName(d.name), groups;
      if (m === "pick") groups = [C.parseRange(T.rangeInput.value, d.n).pages];
      else groups = C.chunks(d.n, m === "each" ? 1 : +T.opt("every"));
      return Promise.all([pdfLib(), openForCopy(d)]).then(function (r) {
        var L = r[0], src = r[1], outs = [], chain = Promise.resolve();
        groups.forEach(function (g, i) {
          chain = chain.then(function () { return L.PDFDocument.create(); }).then(function (o) {
            return o.copyPages(src, g).then(function (ps) { ps.forEach(function (p) { o.addPage(p); }); return o.save({ useObjectStreams: true }); });
          }).then(function (b) {
            var nm = m === "pick" ? base + "_" + C.toRanges(g).replace(/, /g, "_").replace(/\s/g, "") + ".pdf"
              : base + "_" + (g.length > 1 ? (g[0] + 1) + "-" + (g[g.length - 1] + 1) : (g[0] + 1)) + ".pdf";
            if (m === "pick" && nm.length > 90) nm = base + "_抽出.pdf";
            outs.push({ blob: new Blob([b], { type: "application/pdf" }), name: nm });
            T.progress((i + 1) / groups.length, (i + 1) + "/" + groups.length + " 作成中…");
            return tick();
          });
        });
        return chain.then(function () {
          var note = d.raster ? "保護されたPDFのため、ページを画像に変換しました（文字の選択不可）" : "";
          if (outs.length === 1) return { outs: outs, title: groups[0].length + "ページを抽出しました", note: note || ("全" + d.n + "ページ中 " + C.toRanges(groups[0]) + "ページ") };
          return { outs: outs, title: outs.length + "個のファイルに分割しました", note: note || "ZIPでまとめて保存するか、下から1つずつ保存できます", zipName: base + "_分割.zip" };
        });
      });
    },
    reset: function (T) { T.grid = null; T.pages = null; if (T.rangeInput) T.rangeInput.value = ""; T.items.classList.remove("picking"); }
  };

  UI.organize = {
    add: function (T, docs) {
      var first = !T.grid;
      pageGrid(T, docs, { cls: "org", buttons: '<span class="pb"><button type="button" class="ib rot" aria-label="右に回転">' + ICON.rot +
        '</button><button type="button" class="ib del" aria-label="このページを削除">' + ICON.x + "</button></span>" }).then(function () { UI.organize.count(T); });
      if (!T.orgBound) {
        T.orgBound = true;
        T.items.addEventListener("click", function (e) {
          var b = e.target.closest("button"); if (!b) return;
          var c = b.closest(".pg"); if (!c) return;
          var p = T.pages.find(function (x) { return x.key === +c.getAttribute("data-k"); });
          if (b.classList.contains("rot")) { p.rot = (p.rot + 90) % 360; $(".pvi", c).style.transform = "rotate(" + p.rot + "deg)" + (p.rot % 180 ? " scale(.72)" : ""); }
          if (b.classList.contains("del")) { p.del = !p.del; c.classList.toggle("off", p.del); b.setAttribute("aria-label", p.del ? "このページを戻す" : "このページを削除"); }
          if (!T.busy) T.clearDone();
          UI.organize.count(T);
        });
      }
      if (first) {
        var tb = el("div", "otb", '<button type="button" class="btn-sub rall">' + ICON.rot + " すべて回転</button>" +
          '<button type="button" class="btn-sub undo">元に戻す</button><span class="otip">' + (IS_TOUCH ? "長押ししてドラッグすると順番を変えられます" : "ドラッグで順番を変えられます") + "</span>");
        T.items.insertBefore(tb, T.grid);
        $(".rall", tb).addEventListener("click", function () {
          T.pages.forEach(function (p) { p.rot = (p.rot + 90) % 360; $(".pvi", p.card).style.transform = "rotate(" + p.rot + "deg)" + (p.rot % 180 ? " scale(.72)" : ""); });
          if (!T.busy) T.clearDone();
        });
        $(".undo", tb).addEventListener("click", function () {
          T.pages.sort(function (a, b) { return a.key - b.key; });
          T.pages.forEach(function (p) { p.rot = 0; p.del = false; p.card.classList.remove("off"); $(".pvi", p.card).style.transform = ""; T.grid.appendChild(p.card); });
          if (!T.busy) T.clearDone();
          UI.organize.count(T);
        });
        sortLib().then(function (S) {
          S.create(T.grid, { animation: 180, delay: 200, delayOnTouchOnly: true, ghostClass: "ghost", chosenClass: "chosen", filter: "button,.pload", preventOnFilter: false,
            onEnd: function () {
              var keys = $$(".pg", T.grid).map(function (c) { return +c.getAttribute("data-k"); });
              T.pages.sort(function (a, b) { return keys.indexOf(a.key) - keys.indexOf(b.key); });
              if (!T.busy) T.clearDone();
            } });
        }).catch(function () {});
      }
    },
    count: function (T) {
      var live = T.pages.filter(function (p) { return !p.del; }).length, del = T.pages.length - live;
      T.info.textContent = (T.docs.length > 1 ? "PDF " + T.docs.length + "件 · " : T.docs[0].name + " · ") + T.pages.length + "ページ" + (del ? " · " + del + "ページ削除" : "");
      T.go.textContent = live ? live + "ページで新しいPDFを保存" : "残っているページがありません";
    },
    check: function (T) {
      if (!T.pages || !T.pages.length) return "PDFを開いています。少々お待ちください。";
      return T.pages.some(function (p) { return !p.del; }) ? null : "すべてのページを削除しています。1ページ以上残してください。";
    },
    run: function (T) {
      return pdfLib().then(function (L) {
        var srcs = {}, chain = Promise.resolve();
        T.docs.forEach(function (d) { chain = chain.then(function () { return openForCopy(d); }).then(function (s) { srcs[d.id] = s; }); });
        return chain.then(function () { return L.PDFDocument.create(); }).then(function (out) {
          var keep = T.pages.filter(function (p) { return !p.del; }), c2 = Promise.resolve();
          keep.forEach(function (p, i) {
            c2 = c2.then(function () { return out.copyPages(srcs[p.doc.id], [p.idx]); }).then(function (ps) {
              var pg = ps[0];
              if (p.rot) pg.setRotation(L.degrees((pg.getRotation().angle + p.rot) % 360));
              out.addPage(pg);
              if (i % 20 === 0) { T.progress((i + 1) / keep.length, (i + 1) + "/" + keep.length + "ページ 整理中…"); return tick(); }
            });
          });
          return c2.then(function () { return out.save({ useObjectStreams: true }); }).then(function (b) {
            var rotated = keep.filter(function (p) { return p.rot; }).length, del = T.pages.length - keep.length;
            var bits = [keep.length + "ページ"];
            if (del) bits.push(del + "ページ削除");
            if (rotated) bits.push(rotated + "ページ回転");
            if (T.docs.some(function (d) { return d.raster; })) bits.push("保護されたPDFは画像に変換");
            return { outs: [{ blob: new Blob([b], { type: "application/pdf" }), name: C.baseName(T.docs[0].name) + "_整理.pdf" }], title: "新しいPDFとして保存しました", note: bits.join(" · ") };
          });
        });
      });
    },
    reset: function (T) { T.grid = null; T.pages = null; }
  };

  UI.pagenum = {
    add: function (T, docs) {
      var d = docs[0];
      pageGrid(T, docs, { cls: "num", overlay: '<span class="nl"></span>', size: true, w: 170 }).then(function () {
        if (!d.n) return;
        T.info.textContent = d.name + " · " + d.n + "ページ";
        UI.pagenum.opt(T);
      });
    },
    opt: function (T) {
      if (!T.pages) return;
      var pos = T.opt("pos"), fmt = T.opt("fmt"), fs = +T.opt("fs"), st = Math.floor(+T.opt("start") || 0), skip = T.opt("skip"), n = T.pages.length;
      var total = n - (skip ? 1 : 0) + st - 1;
      T.pages.forEach(function (p, i) {
        var nl = $(".nl", p.card), num = i - (skip ? 1 : 0) + st;
        if (skip && i === 0) { nl.textContent = ""; nl.hidden = true; return; }
        nl.hidden = false; nl.textContent = C.pageLabel(fmt, num, total);
        nl.className = "nl " + pos;
        var box = p.card.querySelector(".pv").clientWidth || 150;
        nl.style.fontSize = Math.max(6, fs * box / (p.w || 595)) + "px";
      });
      T.go.textContent = (n - (skip ? 1 : 0)) + "ページに番号を入れる";
    },
    input: function (T, e) { if (e.target.name === "start") { if (!T.busy) T.clearDone(); UI.pagenum.opt(T); } },
    check: function (T) { return T.pages && T.pages.length ? null : "PDFを開いています。少々お待ちください。"; },
    run: function (T) {
      var d = T.docs[0];
      return Promise.all([pdfLib(), openForCopy(d)]).then(function (r) {
        var L = r[0], doc = r[1];
        return doc.embedFont(L.StandardFonts.Helvetica).then(function (font) {
          var pos = T.opt("pos"), fmt = T.opt("fmt"), fs = +T.opt("fs"), st = Math.floor(+T.opt("start") || 0), skip = T.opt("skip");
          var pages = doc.getPages(), total = pages.length - (skip ? 1 : 0) + st - 1;
          pages.forEach(function (pg, i) {
            if (skip && i === 0) return;
            var label = C.pageLabel(fmt, i - (skip ? 1 : 0) + st, total);
            var rot = ((pg.getRotation().angle % 360) + 360) % 360, box = pg.getCropBox();
            var W = rot % 180 ? box.height : box.width, H = rot % 180 ? box.width : box.height;
            var tw = font.widthOfTextAtSize(label, fs), v = C.numberSpot(pos, W, H, tw, fs), pt = C.unrotate(v.vx, v.vy, rot, box);
            pg.drawText(label, { x: pt.x, y: pt.y, size: fs, font: font, color: L.rgb(0.29, 0.31, 0.35), rotate: L.degrees(rot) });
          });
          T.progress(0.8, "保存中…");
          return doc.save({ useObjectStreams: true });
        }).then(function (b) {
          return { outs: [{ blob: new Blob([b], { type: "application/pdf" }), name: C.baseName(d.name) + "_ページ番号.pdf" }], title: "ページ番号を入れました",
            note: (pagesCount(T) - (T.opt("skip") ? 1 : 0)) + "ページに番号を入れました" + (d.raster ? " · 保護されたPDFのためページを画像に変換" : "") };
        });
      });
    },
    reset: function (T) { T.grid = null; T.pages = null; }
  };
  function pagesCount(T) { return T.pages ? T.pages.length : 0; }

  UI.pdf2img = {
    keep: true,
    add: function (T, docs) {
      var d = docs[0];
      pageGrid(T, docs, { cls: "plain" }).then(function () { if (d.n) T.info.textContent = d.name + " · " + d.n + "ページ"; UI.pdf2img.opt(T); });
    },
    opt: function (T) { var n = T.pages ? T.pages.length : 0; T.go.textContent = n ? n + "ページを" + (T.opt("fmt") === "png" ? "PNG" : "JPG") + "に変換" : "画像に変換"; },
    check: function (T) { return T.docs[0] && T.docs[0].n ? null : null; },
    run: function (T) {
      var d = T.docs[0], fmt = T.opt("fmt"), dpi = +T.opt("dpi"), type = fmt === "png" ? "image/png" : "image/jpeg", base = C.baseName(d.name);
      return d.pjReady.then(function (pj) {
        var outs = [], chain = Promise.resolve(), n = pj.numPages, pad = String(n).length;
        for (var i = 1; i <= n; i++) (function (k) {
          chain = chain.then(function () { return pj.getPage(k); }).then(function (pg) {
            var v = pg.getViewport({ scale: 1 }), s = C.safeScale(v.width, v.height, dpi); pg.cleanup();
            return renderPage(pj, k, s);
          }).then(function (c) { return toBlob(c, type, 0.92).then(function (b) { c.width = c.height = 0; return b; }); }).then(function (b) {
            var num = String(k); while (num.length < pad) num = "0" + num;
            outs.push({ blob: b, name: base + "_" + num + "." + fmt });
            T.progress(k / n, k + "/" + n + "ページ 変換中…");
            return tick();
          });
        })(i);
        return chain.then(function () {
          return { outs: outs, grid: true, title: n + "枚の" + fmt.toUpperCase() + "画像に変換しました", note: IS_TOUCH ? "画像を1枚ずつタップして保存するか、「共有・保存」から「画像を保存」を選ぶと写真アプリに入ります" : (n > 1 ? "1枚ずつクリックして保存するか、ZIPでまとめて保存してください" : "「保存」を押すと保存されます"), zipName: base + "_画像.zip" };
        });
      });
    },
    reset: function (T) { T.grid = null; T.pages = null; }
  };

  
  function pageText(tc) {
    var out = "", lastY = null, lastH = 0;
    tc.items.forEach(function (it) {
      if (typeof it.str !== "string") return;
      var y = it.transform[5], h = Math.abs(it.transform[3]) || it.height || 10;
      if (it.str && lastY !== null) {
        var nl = /\n$/.test(out);
        if (!nl && out && Math.abs(y - lastY) > h * 0.6) { out += "\n"; nl = true; }
        if (nl && lastY - y > lastH * 1.9) out += "\n";
      }
      out += it.str;
      if (it.hasEOL) out += "\n";
      if (it.str) { lastY = y; lastH = h; }
    });
    return out.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  }
  function copyText(t) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t);
    return new Promise(function (ok, no) {
      var ta = document.createElement("textarea"); ta.value = t; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy") ? ok() : no(); } catch (e) { no(e); }
      document.body.removeChild(ta);
    });
  }
  UI.pdf2txt = {
    keep: true,
    add: function (T, docs) {
      var d = docs[0];
      pageGrid(T, docs, { cls: "plain" }).then(function () { if (d.n) T.info.textContent = d.name + " · " + d.n + "ページ"; UI.pdf2txt.opt(T); });
    },
    opt: function (T) { var n = T.pages ? T.pages.length : 0; T.go.textContent = n ? n + "ページから文字を抽出" : "文字を抽出"; },
    check: function () { return null; },
    run: function (T) {
      var d = T.docs[0], mark = T.opt("sep") === "mark", base = C.baseName(d.name);
      return d.pjReady.then(function (pj) {
        var n = pj.numPages, parts = [], chars = 0, chain = Promise.resolve();
        for (var i = 1; i <= n; i++) (function (k) {
          chain = chain.then(function () { return pj.getPage(k); }).then(function (pg) {
            return pg.getTextContent().then(function (tc) {
              pg.cleanup();
              var t = pageText(tc);
              chars += t.replace(/\s/g, "").length;
              parts.push(mark ? "──── " + k + "ページ ────\n" + t : t);
              T.progress(k / n, k + "/" + n + "ページ 読み取り中…");
              return tick();
            });
          });
        })(i);
        return chain.then(function () {
          if (chars < Math.max(5, n * 3)) return { outs: [], title: "抽出できる文字がありません", note: "スキャンや写真から作ったPDFのため、文字が画像としてしか入っていません。元の文書（Wordなど）があれば、そのファイルを使うのがいちばん確実です。" };
          var text = parts.filter(function (x) { return x; }).join("\n\n") + "\n";
          var prev = text.length > 200000 ? text.slice(0, 200000) + "\n…（プレビューはここまでです。全文は「保存」で保存してください）" : text;
          return {
            outs: [{ blob: new Blob(["\ufeff" + text], { type: "text/plain;charset=utf-8" }), name: base + ".txt" }],
            title: "" + chars.toLocaleString("ja-JP") + "文字を抽出しました", note: n + "ページ · そのままコピーするか、TXTで保存してください",
            extra: '<div class="txw"><textarea class="txo" readonly spellcheck="false" aria-label="抽出した文字">' + esc(prev) + '</textarea><button type="button" class="btn-sub cpy">すべてコピー</button></div>',
            after: function (dn) {
              var b = $(".cpy", dn), ta = $(".txo", dn);
              b.addEventListener("click", function () {
                copyText(text).then(function () { b.textContent = "コピーしました"; b.classList.add("okd"); setTimeout(function () { b.textContent = "すべてコピー"; b.classList.remove("okd"); }, 1800); },
                  function () { ta.focus(); ta.select(); b.textContent = "選択された文字をコピーしてください"; });
                ev("pdf_copy", { tool: T.ui });
              });
            }
          };
        });
      });
    },
    reset: function (T) { T.grid = null; T.pages = null; }
  };

  UI.compress = {
    add: function (T, docs) {
      var d = docs[0];
      var card = el("div", "one", '<span class="th big"><span class="pvi"></span></span><span class="fm"><b>' + esc(d.name) + '</b><small>' + C.fmtSize(d.size) + "</small></span>");
      T.items.appendChild(card);
      thumb($(".pvi", card), d, 1, 120);
      d.pjReady.then(function (pj) { $("small", card).textContent = pj.numPages + "ページ · " + C.fmtSize(d.size); T.info.textContent = "現在のサイズ " + C.fmtSize(d.size); })
        .catch(function (e) { $("small", card).textContent = friendly(e); });
    },
    check: function () { return null; },
    run: function (T) {
      var d = T.docs[0], lv = T.opt("level"), base = C.baseName(d.name), p, tgt = 0;
      if (lv === "size") {
        tgt = Math.round(parseFloat(String(T.opt("target") || "").replace(",", ".")) * 1048576);
        if (!(tgt > 0)) return Promise.reject(new Error("§目標の容量をMBで入力してください。例：5"));
        if (d.size <= tgt) return Promise.resolve({ outs: [], title: "すでに" + C.fmtSize(tgt) + "より小さいです", note: "今のファイル（" + C.fmtSize(d.size) + "）をそのままお使いいただけます。" });
        var steps = [[150, 0.75], [125, 0.68], [105, 0.6], [90, 0.52], [75, 0.45], [62, 0.4], [50, 0.34]], si = 0, best = null, tries = 0;
        var attempt = function () {
          var st = steps[si]; tries++;
          return rasterize(d, st[0], st[1], function (k, n) { T.progress(Math.min(0.97, (si + k / n) / steps.length), tries + "回目の調整中 · " + k + "/" + n + "ページ"); }).then(function (b) {
            if (!best || b.byteLength < best.byteLength) best = b;
            if (b.byteLength <= tgt) return b;
            si += b.byteLength > tgt * 2.2 ? 2 : 1;
            if (si >= steps.length) { var err = new Error("short"); err.best = best; throw err; }
            return attempt();
          });
        };
        p = attempt();
      } else if (lv === "light") {
        p = pdfLib().then(function (L) { return L.PDFDocument.load(d.bytes, { updateMetadata: false }); }).then(function (doc) { T.progress(0.6, "仕上げ中…"); return doc.save({ useObjectStreams: true }); })
          .catch(function (e) { if (/encrypt/i.test(String(e && e.message))) throw new Error("§保護されたPDFのため「文字そのまま」では圧縮できません。「標準」か「強め」を選んでください。"); throw e; });
      } else {
        var dpi = lv === "strong" ? 85 : 125, q = lv === "strong" ? 0.5 : 0.68;
        p = rasterize(d, dpi, q, function (k, n) { T.progress(k / n, k + "/" + n + "ページ 圧縮中…"); });
      }
      return p.catch(function (e) {
        if (!(e && e.best)) throw e;
        var b = e.best;
        if (b.byteLength >= d.size * 0.97) return { outs: [], title: C.fmtSize(tgt) + "以下にするのは難しいです", note: "最小まで圧縮しても" + C.fmtSize(b.byteLength) + "です。PDF分割で2つに分けて提出する方法があります。" };
        return { outs: [{ blob: new Blob([b], { type: "application/pdf" }), name: base + "_圧縮.pdf" }], title: C.fmtSize(tgt) + "までは小さくできませんでした",
          note: "最小まで圧縮した結果は" + C.fmtSize(b.byteLength) + "です。さらに小さくするには、PDF分割で2つに分けてください。" };
      }).then(function (b) {
        if (!(b instanceof Uint8Array) && !(b instanceof ArrayBuffer)) return b;
        var before = d.size, after = b.byteLength, pct = Math.round((1 - after / before) * 100);
        var bars = '<div class="cmp"><div><small>元のファイル</small><b>' + C.fmtSize(before) + '</b><i style="--w:100%"></i></div><div><small>圧縮後</small><b>' + C.fmtSize(after) +
          '</b><i class="a" style="--w:' + Math.max(3, Math.min(100, after / before * 100)) + '%"></i></div></div>';
        if (after >= before * 0.97) {
          return { outs: [], title: "このファイルはこれ以上小さくできません", note: "圧縮後（" + C.fmtSize(after) + "）が元のファイルとほぼ同じか大きくなりました。元のファイルをそのままお使いください。" +
            (lv !== "strong" ? " さらに小さくする必要があれば「強め」でやり直してください。" : ""), extra: bars };
        }
        return { outs: [{ blob: new Blob([b], { type: "application/pdf" }), name: base + "_圧縮.pdf" }], title: pct + "% 小さくなりました" + (tgt ? " · " + C.fmtSize(tgt) + " 以下" : ""), note: C.fmtSize(before) + " → " + C.fmtSize(after) + (lv === "light" ? "" : " · 文字は選択できません"), extra: bars };
      });
    }
  };

  UI.img2pdf = {
    img: true,
    add: function (T, docs) {
      fileList(T);
      docs.forEach(function (d) {
        d.url = URL.createObjectURL(d.file);
        var li = fileRow(d, '<img alt="" src="' + d.url + '">', C.fmtSize(d.size));
        T.list.appendChild(li);
        d.imgReady = new Promise(function (ok, no) {
          var im = $("img", li);
          if (im.complete && im.naturalWidth) return ok(im);
          im.onload = function () { ok(im); };
          im.onerror = function () { no(new Error("img")); };
        }).then(function (im) {
          d.w = im.naturalWidth; d.h = im.naturalHeight; $("small", li).textContent = d.w + "×" + d.h + " · " + C.fmtSize(d.size); return im;
        }, function (e) {
          d.err = /heic|heif/i.test(d.name) || /heic|heif/i.test(d.file.type) ? "このブラウザはiPhoneの写真（HEIC）を開けません。Safariで行うか、JPGに変換してから追加してください。" : "開けない画像です。";
          li.classList.add("bad"); $("small", li).textContent = d.err; throw e;
        });
        d.imgReady.catch(function () {});
      });
      UI.img2pdf.count(T);
    },
    count: function (T) { T.info.textContent = "画像 " + T.docs.length + "枚"; T.go.textContent = "画像 " + T.docs.length + "枚をPDFにする"; },
    check: function (T) { return T.docs.length ? null : "画像を追加してください。"; },
    run: function (T) {
      var size = T.opt("size"), orient = T.opt("orient"), margin = +T.opt("margin");
      return Promise.all(T.docs.map(function (d) { return d.imgReady.catch(function () { return null; }); })).then(function () {
        var bad = T.docs.filter(function (d) { return d.err; });
        if (bad.length) throw new Error("§" + bad[0].name + ": " + bad[0].err + "（一覧から✕で外すと、残りでPDFを作れます）");
        return pdfLib();
      }).then(function (L) {
        return L.PDFDocument.create().then(function (out) {
          var chain = Promise.resolve();
          T.docs.forEach(function (d, i) {
            chain = chain.then(function () { return d.imgReady; }).then(function (im) {
              var max = 3000, k = Math.min(1, max / Math.max(d.w, d.h));
              var c = document.createElement("canvas"); c.width = Math.round(d.w * k); c.height = Math.round(d.h * k);
              var ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(im, 0, 0, c.width, c.height);
              return toBlob(c, "image/jpeg", 0.88).then(function (b) { var w = c.width, h = c.height; c.width = c.height = 0; return b.arrayBuffer().then(function (ab) { return { ab: ab, w: w, h: h }; }); });
            }).then(function (r) { return out.embedJpg(r.ab).then(function (img) { return { img: img, w: r.w, h: r.h }; }); }).then(function (r) {
              var f = C.fitPage(size, orient, r.w, r.h, margin), pg = out.addPage([f.pw, f.ph]);
              pg.drawImage(r.img, { x: f.x, y: f.y, width: f.w, height: f.h });
              T.progress((i + 1) / T.docs.length, (i + 1) + "/" + T.docs.length + "枚 追加中…");
              return tick();
            });
          });
          return chain.then(function () { return out.save({ useObjectStreams: true }); }).then(function (b) {
            return { outs: [{ blob: new Blob([b], { type: "application/pdf" }), name: (T.docs.length === 1 ? C.baseName(T.docs[0].name) : "画像まとめ") + ".pdf" }],
              title: "画像 " + T.docs.length + "枚をPDFにしました", note: (size === "a4" ? "A4" : size === "letter" ? "レター" : "画像サイズ") + " · " + T.docs.length + "ページ" };
          });
        });
      });
    }
  };

  
  var TINT = ["#f04452", "#3182f6", "#03b26c", "#7c5cff", "#ff8a00", "#00a3d9"];
  function samplePage(title, n, total, tint, w, h, heavy) {
    var k = heavy ? 2.6 : 1.4, c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k);
    var x = c.getContext("2d"); x.scale(k, k);
    x.fillStyle = "#fff"; x.fillRect(0, 0, w, h);
    x.fillStyle = tint; x.fillRect(0, 0, w, 8);
    var F = '"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Yu Gothic UI","Meiryo",sans-serif';
    x.fillStyle = "#191f28"; x.font = "700 26px " + F; x.fillText(title, 48, 78);
    x.fillStyle = "#8b95a1"; x.font = "500 13px " + F; x.fillText("PDF工房 サンプル · " + n + " / " + total + "ページ", 48, 102);
    x.fillStyle = tint; x.globalAlpha = 0.12; x.fillRect(48, 130, w - 96, 150); x.globalAlpha = 1;
    x.fillStyle = tint; x.font = "800 96px " + F; x.textAlign = "center"; x.fillText(String(n), w / 2, 240); x.textAlign = "left";
    x.fillStyle = "#e5e8eb";
    var y0 = 316;
    if (heavy) {
      
      var pw = w - 96, ph = 250, g = x.createLinearGradient(48, y0, 48 + pw, y0 + ph);
      g.addColorStop(0, TINT[(n + 1) % TINT.length]); g.addColorStop(1, TINT[(n + 3) % TINT.length]);
      x.fillStyle = g; x.fillRect(48, y0, pw, ph);
      x.setTransform(1, 0, 0, 1, 0, 0);
      var id = x.getImageData(0, 0, c.width, c.height), d = id.data, s = n * 9301 + 49297;
      for (var q = 0; q < d.length; q += 4) { s = (s * 9301 + 49297) % 233280; var r = (s / 233280 - 0.5) * 34; d[q] += r; d[q + 1] += r; d[q + 2] += r; }
      x.putImageData(id, 0, 0); x.scale(k, k);
      y0 += ph + 26;
    }
    x.fillStyle = "#e5e8eb";
    for (var i = 0, y = y0; y < h - 90; i++, y += 22) { var lw = (w - 96) * (i % 5 === 4 ? 0.55 : 0.85 + 0.15 * Math.sin(i * 1.7 + n)); x.fillRect(48, y, lw, 9); if (i % 6 === 5) y += 18; }
    return toBlob(c, "image/jpeg", heavy ? 0.95 : 0.9);
  }
  function samplePdf(name, title, pages, tint, land, heavy) {
    return pdfLib().then(function (L) {
      return L.PDFDocument.create().then(function (doc) {
        var chain = Promise.resolve();
        for (var i = 1; i <= pages; i++) (function (n) {
          var ls = land && n === 2, w = ls ? 842 : 595, h = ls ? 595 : 842;
          chain = chain.then(function () { return samplePage(title, n, pages, tint, w, h, heavy); }).then(function (b) { return b.arrayBuffer(); })
            .then(function (ab) { return doc.embedJpg(ab); }).then(function (img) { doc.addPage([w, h]).drawImage(img, { x: 0, y: 0, width: w, height: h }); });
        })(i);
        return chain.then(function () { doc.setTitle(title); return doc.save(); }).then(function (b) { return new File([b], name, { type: "application/pdf" }); });
      });
    });
  }
  function samplePhoto(name, w, h, a, b, label) {
    var c = document.createElement("canvas"); c.width = w; c.height = h;
    var x = c.getContext("2d"), g = x.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = "rgba(255,255,255,.9)"; x.beginPath(); x.arc(w * 0.72, h * 0.3, Math.min(w, h) * 0.09, 0, 7); x.fill();
    x.fillStyle = "rgba(0,0,0,.18)"; x.beginPath(); x.moveTo(0, h); x.lineTo(w * 0.35, h * 0.55); x.lineTo(w * 0.6, h * 0.8); x.lineTo(w * 0.8, h * 0.6); x.lineTo(w, h * 0.85); x.lineTo(w, h); x.fill();
    x.fillStyle = "#fff"; x.font = "800 " + Math.round(Math.min(w, h) * 0.08) + 'px "Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Yu Gothic UI","Meiryo",sans-serif'; x.fillText(label, w * 0.07, h * 0.16);
    return toBlob(c, "image/jpeg", 0.9).then(function (bl) { return new File([bl], name, { type: "image/jpeg" }); });
  }
  function sampleFiles(ui) {
    if (ui === "img2pdf") return Promise.all([samplePhoto("umi.jpg", 1600, 1067, "#3182f6", "#00c4b4", "写真 1"), samplePhoto("yuuyake.jpg", 1067, 1600, "#ff8a00", "#f04452", "写真 2"), samplePhoto("mori.jpg", 1200, 1200, "#03b26c", "#1b64da", "写真 3")]);
    if (ui === "merge") return Promise.all([samplePdf("見積書.pdf", "見積書", 3, TINT[1]), samplePdf("契約書.pdf", "契約書", 2, TINT[2])]);
    if (ui === "pdf2txt") return fetch(VEND + "sample-meeting-ja.pdf").then(function (r) { if (!r.ok) throw new Error("sample"); return r.blob(); }).then(function (b) { return [new File([b], "議事録_サンプル.pdf", { type: "application/pdf" })]; });
    if (ui === "compress") return samplePdf("スキャン_サンプル.pdf", "2027 サンプル報告書", 4, TINT[0], false, true).then(function (f) { return [f]; });
    return samplePdf("サンプル_報告書.pdf", "2027 サンプル報告書", 6, TINT[0], ui === "organize" || ui === "pagenum").then(function (f) { return [f]; });
  }

  
  function idb() {
    return new Promise(function (ok, no) {
      if (!window.indexedDB) return no(new Error("idb"));
      var r = indexedDB.open("pdfgongbang-ja", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("hand"); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); };
    });
  }
  function handOff(files) {
    return idb().then(function (db) {
      return new Promise(function (ok, no) {
        var tx = db.transaction("hand", "readwrite");
        tx.objectStore("hand").put({ t: Date.now(), files: files.map(function (f) { return { name: f.name, type: f.type, blob: f }; }) }, "x");
        tx.oncomplete = function () { db.close(); ok(); }; tx.onerror = function () { no(tx.error); };
      });
    });
  }
  function takeOver() {
    return idb().then(function (db) {
      return new Promise(function (ok) {
        var tx = db.transaction("hand", "readwrite"), st = tx.objectStore("hand"), g = st.get("x");
        g.onsuccess = function () { st.delete("x"); };
        tx.oncomplete = function () {
          db.close();
          var v = g.result;
          if (!v || Date.now() - v.t > 5 * 60000) return ok([]);
          ok(v.files.map(function (x) { try { return new File([x.blob], x.name, { type: x.type }); } catch (e) { x.blob.name = x.name; return x.blob; } }));
        };
        tx.onerror = function () { ok([]); };
      });
    }).catch(function () { return []; });
  }

  function quickDrop(qd) {
    var inp = $("#qdin"), box = $(".qdo", qd), files = [];
    var T = { pdf: [["merge", "PDFを結合"], ["compress", "容量を小さく"], ["split", "分割・ページ抽出"], ["organize", "ページ整理"], ["pdf-to-jpg", "画像に変換"], ["pdf-to-text", "文字を抽出"], ["page-numbers", "ページ番号を入れる"]] };
    function pickBtn(slug, label, main) { return '<a class="' + (main ? "btn" : "btn-sub") + '" href="' + ROOT + slug + '/?from=home" data-slug="' + slug + '">' + label + "</a>"; }
    function show(list) {
      files = list;
      var pdfs = list.filter(isPdf), imgs = list.filter(isImg), hwps = [], h = "";
      if (hwps.length && !pdfs.length && !imgs.length) {
        files = hwps.slice(0, 1);
        h = '<p class="qdm">HWPファイル' + (hwps.length > 1 ? " " + hwps.length + "件のうち最初のファイル" : "") + 'を選びました。何に変換しますか？</p><div class="qdb">' +
          pickBtn("hwp", "PDFに変換", true).replace("?from=home", "?from=home&amp;fmt=pdf") + pickBtn("hwp", "Wordに変換").replace("?from=home", "?from=home&amp;fmt=docx") +
          pickBtn("hwp", "画像に変換").replace("?from=home", "?from=home&amp;fmt=jpg") + "</div>";
        box.innerHTML = h; box.hidden = false; qd.classList.add("has");
        return;
      }
      if (!pdfs.length && !imgs.length) { h = '<p class="qdm">PDFと画像ファイルだけ扱えます。</p>'; }
      else {
        h = '<p class="qdm">' + (pdfs.length ? "PDF " + pdfs.length + "件" : "") + (pdfs.length && imgs.length ? ", " : "") + (imgs.length ? "画像 " + imgs.length + "枚" : "") + "を選びました。何をしますか？</p><div class=\"qdb\">";
        if (imgs.length) { h += pickBtn("jpg-to-pdf", "画像 " + imgs.length + "枚をPDFに", true); files = imgs; }
        else if (pdfs.length > 1) h += pickBtn("merge", "PDF " + pdfs.length + "件を結合", true) + pickBtn("organize", "まとめてページ整理") + pickBtn("compress", "最初のファイルを圧縮");
        else T.pdf.slice(1).forEach(function (x, i) { h += pickBtn(x[0], x[1], i === 0); });
        if (imgs.length && pdfs.length) h += '<small class="qdn">PDFと画像が混ざっているときは、先に画像をPDFにしてから結合してください。</small>';
        h += "</div>";
        if (!imgs.length) files = pdfs;
      }
      box.innerHTML = h; box.hidden = false; qd.classList.add("has");
    }
    qd.addEventListener("click", function (e) {
      var a = e.target.closest("a[data-slug]");
      if (a) {
        e.preventDefault();
        handOff(files).catch(function () {}).then(function () { location.href = a.href; });
        return;
      }
      if (e.target === inp || e.target.closest(".qdo")) return;
      inp.click();
    });
    qd.addEventListener("keydown", function (e) { if ((e.key === "Enter" || e.key === " ") && e.target === qd) { e.preventDefault(); inp.click(); } });
    inp.addEventListener("change", function () { var f = Array.prototype.slice.call(inp.files); inp.value = ""; if (f.length) show(f); });
    document.addEventListener("dragover", function (e) { if (hasFiles(e)) { e.preventDefault(); qd.classList.add("over"); } });
    document.addEventListener("dragleave", function (e) { if (!e.relatedTarget) qd.classList.remove("over"); });
    document.addEventListener("drop", function (e) { if (!hasFiles(e)) return; e.preventDefault(); qd.classList.remove("over"); var f = Array.prototype.slice.call(e.dataTransfer.files || []); if (f.length) show(f); });
  }

  
  var ws = $(".ws");
  if (ws) {
    var tool = new Tool(ws);
    window.__pdfTool = tool;
    var fm = /[?&]fmt=(\w+)/.exec(location.search);
    if (fm && tool.form && tool.form.elements.fmt) { $$('input[name="fmt"]', tool.form).forEach(function (r) { r.checked = r.value === fm[1]; }); tool.showOpts(); }
    if (/[?&]from=home/.test(location.search)) {
      takeOver().then(function (f) { if (f.length) tool.add(f); });
      try { history.replaceState(null, "", location.pathname); } catch (e) {}
    }
    
    var wui = ws.getAttribute("data-ui");
    var warm = function () { if (wui === "hwp") { pdfLib().catch(function () {}); return; } (wui === "img2pdf" ? pdfLib() : pdfjs()).catch(function () {}); };
    if ("requestIdleCallback" in window) requestIdleCallback(warm, { timeout: 3000 }); else setTimeout(warm, 1500);
  }
  var qd = $("#qd");
  if (qd) quickDrop(qd);
})();
