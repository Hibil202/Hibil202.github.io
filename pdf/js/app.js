/* PDF공방 — 모든 처리는 브라우저 안에서만 (서버 전송 없음) */
(function () {
  "use strict";
  var C = window.PDFCore;
  var ME = document.currentScript && document.currentScript.src;
  var ROOT = ME ? new URL("../", ME).href : location.href;
  var VEND = ROOT + "vendor/";
  var QV = ME && ME.indexOf("?") > 0 ? ME.slice(ME.indexOf("?")) : "";
  var IS_TOUCH = matchMedia("(pointer:coarse)").matches;

  /* ---------- 라이브러리 (필요할 때만 불러옴) ---------- */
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

  /* ---------- 작은 도우미 ---------- */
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
    if (err && err.name === "PasswordException") return "비밀번호가 걸린 PDF라서 열 수 없어요. 원래 프로그램에서 비밀번호를 푼 뒤 다시 넣어 주세요.";
    if (/lib/.test(m)) return "필요한 프로그램을 불러오지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.";
    if (/Invalid PDF|InvalidPDF|No PDF header|Failed to parse/i.test(m) || (err && err.name === "InvalidPDFException")) return "PDF 파일이 아니거나 손상된 파일이에요.";
    if (/memory|allocation|Array buffer/i.test(m)) return "기기 메모리가 부족해요. 파일 수를 줄이거나 컴퓨터에서 해 보세요.";
    return "처리하다가 문제가 생겼어요. 다른 파일로 해 보거나 새로고침 후 다시 시도해 주세요. (" + m.slice(0, 80) + ")";
  }

  /* ---------- PDF 열기 ---------- */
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

  /* 쪽 복사용으로 열기. 암호(편집 제한)가 걸린 PDF는 쪽을 이미지로 옮겨 새 PDF로 */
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

  /* 쪽을 JPEG로 다시 그려 새 PDF (용량 줄이기·보호된 PDF용) */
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

  /* ---------- 썸네일 (보이는 것만, 2개씩 차례로) ---------- */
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

  /* ---------- 받기 · 공유 ---------- */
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

  /* ====================================================================
     도구 화면 공통
     ==================================================================== */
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
      demo.disabled = true; demo.textContent = "예시 파일 만드는 중…";
      sampleFiles(T.ui).then(function (f) { T.add(f); ev("pdf_demo", { tool: T.ui }); })
        .catch(function (er) { T.flashDrop(friendly(er)); })
        .then(function () { demo.disabled = false; demo.textContent = "예시 파일로 먼저 해 보기"; });
    });
    /* 창 어디든 끌어다 놓기 */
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
    if (!ok.length) { T.flashDrop(T.h.only || (T.h.img ? "사진 파일(JPG·PNG 등)만 넣을 수 있어요." : "PDF 파일만 넣을 수 있어요.")); return; }
    if (!T.multi) { T.reset(); ok = ok.slice(0, 1); }
    T.drop.hidden = true; T.stage.hidden = false; T.ws.classList.add("on");
    T.error(bad && !T.h.accept ? "PDF가 아닌 파일 " + bad + "개는 뺐어요." : "");
    if (T.h.img) bad && T.error("사진이 아닌 파일 " + bad + "개는 뺐어요.");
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
    T.progress(0.02, "준비하는 중…");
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
    var html = '<div class="dhead"><i class="okc">' + ICON.ok + '</i><div><b>' + esc(res.title || "다 됐어요") + '</b>' +
      (res.note ? '<p>' + res.note + '</p>' : "") + '</div></div>';
    if (res.extra) html += res.extra;
    if (outs.length) {
      html += '<div class="dact"><button type="button" class="btn dl">' + ICON.dl + '<span>' +
        (outs.length > 1 ? "모두 받기 (ZIP · " + C.fmtSize(total) + ")" : "받기 · " + C.fmtSize(total)) + '</span></button>' +
        '<button type="button" class="btn-sub sh" hidden>' + ICON.share + '<span>공유·저장</span></button></div>';
      if (outs.length > 1 || res.grid) {
        html += '<ul class="outs' + (res.grid ? " og" : "") + '">' + outs.map(function (o, i) {
          var u = URL.createObjectURL(o.blob); T.outUrls.push(u);
          return '<li><a href="' + u + '" download="' + esc(o.name) + '">' + (res.grid ? '<img src="' + u + '" alt="" loading="lazy">' : "") +
            '<span>' + esc(o.name) + '</span><small>' + C.fmtSize(o.blob.size) + '</small></a></li>';
        }).join("") + "</ul>";
      }
    }
    html += '<div class="dmore"><button type="button" class="lnk again">다른 파일로 하기</button>' +
      (T.h.keep === false ? "" : '<button type="button" class="lnk back">설정 바꿔서 다시 하기</button>') + '</div>';
    d.innerHTML = html; d.hidden = false;
    if (res.after) res.after(d);
    try { if (window.PwaHint && outs.length) window.PwaHint.used(); } catch (e) {}
    var files = outs.map(function (o) { try { return new File([o.blob], o.name, { type: o.blob.type }); } catch (e) { return null; } }).filter(Boolean);
    var dl = $(".dl", d), sh = $(".sh", d);
    if (dl) dl.addEventListener("click", function () {
      if (outs.length === 1) { save(outs[0].blob, outs[0].name); ev("pdf_download", { tool: T.ui }); return; }
      dl.disabled = true;
      zipOut(outs, res.zipName || "PDF공방.zip").then(function (z) { save(z.blob, z.name); ev("pdf_download", { tool: T.ui, zip: 1 }); })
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

  /* 파일 목록 (합치기 · 사진→PDF) */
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
      '<span class="fb"><button type="button" class="ib up" aria-label="위로">' + ICON.up + '</button><button type="button" class="ib dn" aria-label="아래로">' + ICON.down +
      '</button><button type="button" class="ib rm" aria-label="빼기">' + ICON.x + '</button></span>';
    return li;
  }

  /* 쪽 미리보기 격자 (나누기 · 정리 · 쪽 번호) */
  function pageGrid(T, docs, opts) {
    if (!T.grid) { T.grid = el("div", "pgrid" + (opts.cls ? " " + opts.cls : "")); T.items.appendChild(T.grid); T.pages = []; }
    var chain = Promise.resolve();
    docs.forEach(function (d) {
      var ph = el("div", "pload", '<span class="spin"></span>' + esc(d.name) + " 여는 중…");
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

  /* ====================================================================
     도구별
     ==================================================================== */
  var UI = {};

  UI.merge = {
    add: function (T, docs) {
      fileList(T);
      docs.forEach(function (d) {
        var li = fileRow(d, '<span class="pvi"></span>', C.fmtSize(d.size));
        T.list.appendChild(li);
        thumb($(".pvi", li), d, 1, 56);
        d.pjReady.then(function (pj) { $("small", li).textContent = pj.numPages + "쪽 · " + C.fmtSize(d.size); })
          .catch(function (e) { li.classList.add("bad"); $("small", li).textContent = friendly(e); });
      });
      UI.merge.count(T);
    },
    count: function (T) {
      Promise.all(T.docs.map(function (d) { return d.pjReady.catch(function () { return null; }); })).then(function () {
        var pages = T.docs.reduce(function (s, d) { return s + (d.n || 0); }, 0);
        T.info.textContent = "PDF " + T.docs.length + "개 · 모두 " + pages + "쪽";
      });
      T.go.textContent = T.docs.length > 1 ? "PDF " + T.docs.length + "개 합치기" : "PDF 합치기";
    },
    check: function (T) { return T.docs.length < 2 ? "합칠 PDF를 2개 이상 넣어 주세요. '+ 파일 더 넣기'를 누르세요." : null; },
    run: function (T) {
      return pdfLib().then(function (L) {
        return L.PDFDocument.create().then(function (out) {
          var chain = Promise.resolve(), raster = 0;
          T.docs.forEach(function (d, i) {
            chain = chain.then(function () { T.progress((i + 0.3) / (T.docs.length + 1), (i + 1) + "/" + T.docs.length + " 붙이는 중…"); return openForCopy(d); })
              .then(function (src) { if (d.raster) raster++; return out.copyPages(src, src.getPageIndices()); })
              .then(function (ps) { ps.forEach(function (p) { out.addPage(p); }); return tick(); });
          });
          return chain.then(function () { T.progress(0.95, "저장하는 중…"); return out.save({ useObjectStreams: true }); }).then(function (b) {
            var n = out.getPageCount();
            return { outs: [{ blob: new Blob([b], { type: "application/pdf" }), name: C.baseName(T.docs[0].name) + "_합침.pdf" }],
              title: "PDF " + T.docs.length + "개를 합쳤어요", note: "모두 " + n + "쪽" + (raster ? " · 보호된 PDF " + raster + "개는 쪽을 이미지로 옮겼어요(글자 선택 안 됨)" : "") };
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
        T.info.textContent = d.name + " · " + d.n + "쪽 · " + C.fmtSize(d.size);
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
        T.go.textContent = k ? k + "쪽 뽑아서 새 PDF 만들기" : "뽑을 쪽을 골라 주세요";
      } else if (m === "each") T.go.textContent = n + "개 파일로 나누기";
      else { var e = Math.max(1, +T.opt("every") || 1); T.go.textContent = Math.ceil(n / e) + "개 파일로 나누기 (" + e + "쪽씩)"; }
    },
    check: function (T) {
      if (!T.pages || !T.pages.length) return "PDF를 여는 중이에요. 잠시만요.";
      if (T.opt("mode") === "pick") { var r = C.parseRange(T.rangeInput.value, T.pages.length); if (r.error) return r.error; }
      if (T.opt("mode") === "every" && !(+T.opt("every") >= 1)) return "몇 쪽씩 나눌지 1 이상으로 적어 주세요.";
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
            if (m === "pick" && nm.length > 90) nm = base + "_뽑은쪽.pdf";
            outs.push({ blob: new Blob([b], { type: "application/pdf" }), name: nm });
            T.progress((i + 1) / groups.length, (i + 1) + "/" + groups.length + " 만드는 중…");
            return tick();
          });
        });
        return chain.then(function () {
          var note = d.raster ? "보호된 PDF라서 쪽을 이미지로 옮겼어요(글자 선택 안 됨)" : "";
          if (outs.length === 1) return { outs: outs, title: groups[0].length + "쪽을 뽑았어요", note: note || ("원래 " + d.n + "쪽 중 " + C.toRanges(groups[0]) + "쪽") };
          return { outs: outs, title: outs.length + "개 파일로 나눴어요", note: note || "ZIP 하나로 받거나 아래에서 하나씩 받을 수 있어요", zipName: base + "_나눔.zip" };
        });
      });
    },
    reset: function (T) { T.grid = null; T.pages = null; if (T.rangeInput) T.rangeInput.value = ""; T.items.classList.remove("picking"); }
  };

  UI.organize = {
    add: function (T, docs) {
      var first = !T.grid;
      pageGrid(T, docs, { cls: "org", buttons: '<span class="pb"><button type="button" class="ib rot" aria-label="오른쪽으로 돌리기">' + ICON.rot +
        '</button><button type="button" class="ib del" aria-label="이 쪽 빼기">' + ICON.x + "</button></span>" }).then(function () { UI.organize.count(T); });
      if (!T.orgBound) {
        T.orgBound = true;
        T.items.addEventListener("click", function (e) {
          var b = e.target.closest("button"); if (!b) return;
          var c = b.closest(".pg"); if (!c) return;
          var p = T.pages.find(function (x) { return x.key === +c.getAttribute("data-k"); });
          if (b.classList.contains("rot")) { p.rot = (p.rot + 90) % 360; $(".pvi", c).style.transform = "rotate(" + p.rot + "deg)" + (p.rot % 180 ? " scale(.72)" : ""); }
          if (b.classList.contains("del")) { p.del = !p.del; c.classList.toggle("off", p.del); b.setAttribute("aria-label", p.del ? "이 쪽 되살리기" : "이 쪽 빼기"); }
          if (!T.busy) T.clearDone();
          UI.organize.count(T);
        });
      }
      if (first) {
        var tb = el("div", "otb", '<button type="button" class="btn-sub rall">' + ICON.rot + " 모두 돌리기</button>" +
          '<button type="button" class="btn-sub undo">되돌리기</button><span class="otip">' + (IS_TOUCH ? "길게 눌러 끌면 순서가 바뀌어요" : "끌어서 순서를 바꾸세요") + "</span>");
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
      T.info.textContent = (T.docs.length > 1 ? "PDF " + T.docs.length + "개 · " : T.docs[0].name + " · ") + T.pages.length + "쪽" + (del ? " · " + del + "쪽 뺌" : "");
      T.go.textContent = live ? live + "쪽으로 새 PDF 저장" : "남은 쪽이 없어요";
    },
    check: function (T) {
      if (!T.pages || !T.pages.length) return "PDF를 여는 중이에요. 잠시만요.";
      return T.pages.some(function (p) { return !p.del; }) ? null : "모든 쪽을 뺐어요. 한 쪽 이상 남겨 주세요.";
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
              if (i % 20 === 0) { T.progress((i + 1) / keep.length, (i + 1) + "/" + keep.length + "쪽 정리하는 중…"); return tick(); }
            });
          });
          return c2.then(function () { return out.save({ useObjectStreams: true }); }).then(function (b) {
            var rotated = keep.filter(function (p) { return p.rot; }).length, del = T.pages.length - keep.length;
            var bits = [keep.length + "쪽"];
            if (del) bits.push(del + "쪽 뺌");
            if (rotated) bits.push(rotated + "쪽 돌림");
            if (T.docs.some(function (d) { return d.raster; })) bits.push("보호된 PDF는 이미지로 옮김");
            return { outs: [{ blob: new Blob([b], { type: "application/pdf" }), name: C.baseName(T.docs[0].name) + "_정리.pdf" }], title: "새 PDF로 저장했어요", note: bits.join(" · ") };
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
        T.info.textContent = d.name + " · " + d.n + "쪽";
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
      T.go.textContent = (n - (skip ? 1 : 0)) + "쪽에 번호 넣기";
    },
    input: function (T, e) { if (e.target.name === "start") { if (!T.busy) T.clearDone(); UI.pagenum.opt(T); } },
    check: function (T) { return T.pages && T.pages.length ? null : "PDF를 여는 중이에요. 잠시만요."; },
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
          T.progress(0.8, "저장하는 중…");
          return doc.save({ useObjectStreams: true });
        }).then(function (b) {
          return { outs: [{ blob: new Blob([b], { type: "application/pdf" }), name: C.baseName(d.name) + "_쪽번호.pdf" }], title: "쪽 번호를 넣었어요",
            note: (pagesCount(T) - (T.opt("skip") ? 1 : 0)) + "쪽에 번호를 넣었어요" + (d.raster ? " · 보호된 PDF라서 쪽을 이미지로 옮김" : "") };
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
      pageGrid(T, docs, { cls: "plain" }).then(function () { if (d.n) T.info.textContent = d.name + " · " + d.n + "쪽"; UI.pdf2img.opt(T); });
    },
    opt: function (T) { var n = T.pages ? T.pages.length : 0; T.go.textContent = n ? n + "쪽을 " + (T.opt("fmt") === "png" ? "PNG" : "JPG") + "로 바꾸기" : "사진으로 바꾸기"; },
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
            T.progress(k / n, k + "/" + n + "쪽 바꾸는 중…");
            return tick();
          });
        })(i);
        return chain.then(function () {
          return { outs: outs, grid: true, title: n + "장의 " + fmt.toUpperCase() + " 사진으로 바꿨어요", note: IS_TOUCH ? "사진을 하나씩 눌러 받거나, 공유·저장에서 '이미지 저장'을 고르면 사진 앱에 들어가요" : (n > 1 ? "하나씩 눌러 받거나 ZIP으로 한 번에 받으세요" : "받기를 누르면 저장돼요"), zipName: base + "_사진.zip" };
        });
      });
    },
    reset: function (T) { T.grid = null; T.pages = null; }
  };

  /* PDF 글자 뽑기 */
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
      pageGrid(T, docs, { cls: "plain" }).then(function () { if (d.n) T.info.textContent = d.name + " · " + d.n + "쪽"; UI.pdf2txt.opt(T); });
    },
    opt: function (T) { var n = T.pages ? T.pages.length : 0; T.go.textContent = n ? n + "쪽에서 글자 뽑기" : "글자 뽑기"; },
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
              parts.push(mark ? "──── " + k + "쪽 ────\n" + t : t);
              T.progress(k / n, k + "/" + n + "쪽 읽는 중…");
              return tick();
            });
          });
        })(i);
        return chain.then(function () {
          if (chars < Math.max(5, n * 3)) return { outs: [], title: "뽑을 글자가 없어요", note: "스캔하거나 사진으로 만든 PDF라서 글자가 그림으로만 들어 있어요. 원본 문서(한글·워드)가 있다면 그 파일을 쓰는 게 가장 정확해요." };
          var text = parts.filter(function (x) { return x; }).join("\n\n") + "\n";
          var prev = text.length > 200000 ? text.slice(0, 200000) + "\n…(미리보기는 여기까지예요. 전체는 받기로 저장하세요)" : text;
          return {
            outs: [{ blob: new Blob(["\ufeff" + text], { type: "text/plain;charset=utf-8" }), name: base + ".txt" }],
            title: "글자 " + chars.toLocaleString("ko-KR") + "자를 뽑았어요", note: n + "쪽 · 바로 복사하거나 TXT로 받으세요",
            extra: '<div class="txw"><textarea class="txo" readonly spellcheck="false" aria-label="뽑은 글자">' + esc(prev) + '</textarea><button type="button" class="btn-sub cpy">모두 복사</button></div>',
            after: function (dn) {
              var b = $(".cpy", dn), ta = $(".txo", dn);
              b.addEventListener("click", function () {
                copyText(text).then(function () { b.textContent = "복사했어요"; b.classList.add("okd"); setTimeout(function () { b.textContent = "모두 복사"; b.classList.remove("okd"); }, 1800); },
                  function () { ta.focus(); ta.select(); b.textContent = "선택된 글자를 복사하세요"; });
                ev("pdf_copy", { tool: T.ui });
              });
            }
          };
        });
      });
    },
    reset: function (T) { T.grid = null; T.pages = null; }
  };

  /* ---------- 한글(HWP·HWPX) ---------- */
  var HWP_WASM_SIZE = 29232856;
  function hwpLib(onp) {
    return once("hwp", function () {
      var conv = window.HWPConv ? Promise.resolve(window.HWPConv) : script(ROOT + "js/hwpconv.js" + QV, "HWPConv");
      var mod = import(VEND + "rhwp/rhwp.js");
      var wasm = fetch(VEND + "rhwp/rhwp_bg.wasm").then(function (r) {
        if (!r.ok) throw new Error("lib");
        if (!r.body || !r.body.getReader) return r.arrayBuffer();
        var rd = r.body.getReader(), parts = [], got = 0;
        return (function pump() {
          return rd.read().then(function (x) {
            if (x.done) {
              var u = new Uint8Array(got), o = 0;
              parts.forEach(function (p) { u.set(p, o); o += p.length; });
              return u;
            }
            parts.push(x.value); got += x.value.length;
            if (onp) onp(Math.min(0.99, got / HWP_WASM_SIZE));
            return pump();
          });
        })();
      });
      return Promise.all([mod, wasm, conv]).then(function (r) {
        var m = r[0], cx = null, last = "";
        window.measureTextWidth = function (font, text) {
          if (!cx) cx = document.createElement("canvas").getContext("2d");
          if (font !== last) { cx.font = font; last = font; }
          return cx.measureText(text).width;
        };
        return m.default({ module_or_path: r[1] }).then(function () { return m; });
      }).catch(function (e) { if (!/lib/.test(String(e && e.message))) e = new Error("lib"); throw e; });
    });
  }
  function hwpErr(e) {
    var m = String(e && (e.message || e) || "");
    if (/lib/.test(m)) return "한글 파일을 읽는 프로그램을 받지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.";
    if (/암호|password|encrypt|distribut|배포/i.test(m)) return "암호가 걸렸거나 배포용으로 잠긴 한글 파일이라 열 수 없어요. 한글에서 잠금을 푼 뒤 다시 넣어 주세요.";
    if (/memory|alloc|RangeError/i.test(m)) return "기기 메모리가 부족해요. 컴퓨터에서 해 보세요.";
    return "한글 파일이 아니거나 손상된 파일이라 열 수 없어요. (" + m.slice(0, 60) + ")";
  }
  /* 한 쪽을 흰 바탕 캔버스로 */
  function hwpCanvas(hd, i, scale) {
    var c = document.createElement("canvas");
    hd.renderPageToCanvas(i, c, scale);
    var x = c.getContext("2d");
    x.save(); x.globalCompositeOperation = "destination-over"; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.restore();
    return c;
  }
  function hwpScale(pi, dpi) {
    var s = dpi / 96, lim = 9000000;
    if (pi.width * s * pi.height * s > lim) s = Math.sqrt(lim / (pi.width * pi.height));
    return s;
  }
  var hwpQ = [], hwpBusy = false;
  function hwpPump() {
    if (hwpBusy) return;
    var job = hwpQ.shift();
    if (!job) return;
    hwpBusy = true;
    setTimeout(function () {
      try {
        if (job.box.isConnected && job.d.hd) {
          var c = hwpCanvas(job.d.hd, job.i, Math.min(2.5, (job.w * (window.devicePixelRatio || 1)) / job.pi.width));
          c.className = "cv"; job.box.innerHTML = ""; job.box.appendChild(c); job.box.classList.add("ld");
        }
      } catch (e) { job.box.classList.add("bad"); }
      hwpBusy = false; hwpPump();
    }, 16);
  }
  var hwpIo = "IntersectionObserver" in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting && e.target._hj) { hwpQ.push(e.target._hj); e.target._hj = null; hwpIo.unobserve(e.target); hwpPump(); } });
  }, { rootMargin: "300px" }) : null;

  UI.hwp = {
    keep: true,
    accept: isHwp,
    only: "한글 파일(.hwp · .hwpx)만 넣을 수 있어요.",
    add: function (T, docs) {
      var d = docs[0];
      T.grid = el("div", "pgrid plain"); T.items.appendChild(T.grid);
      var ph = el("div", "pload", '<span class="spin"></span><span class="lt">한글 파일 여는 중…</span>');
      T.grid.appendChild(ph);
      var lt = $(".lt", ph), first = !libs.hwp;
      T.info.textContent = d.name;
      d.pjReady = readBytes(d.file).then(function (b) {
        d.bytes = b;
        return hwpLib(function (p) { if (first) lt.textContent = "처음 한 번만 한글 읽기 프로그램을 받아요 · " + Math.round(p * 100) + "%"; });
      }).then(function (m) {
        lt.textContent = "한글 파일 여는 중…";
        return tick().then(function () {
          var hd;
          try { hd = new m.HwpDocument(d.bytes); } catch (e) { throw new Error(String(e && e.message || e)); }
          try { var inf = JSON.parse(hd.getDocumentInfo()); if (inf.encrypted) { hd.free(); throw new Error("encrypt"); } } catch (e) { if (/encrypt/.test(e.message)) throw e; }
          d.hd = hd; d.n = hd.pageCount(); d.m = m;
          return hd;
        });
      }).catch(function (e) { d.err = hwpErr(e); if (window.console) console.error(e); throw e; });
      d.pjReady.then(function (hd) {
        if (T.docs[0] !== d) return;
        var frag = document.createDocumentFragment();
        T.pages = [];
        for (var i = 0; i < d.n; i++) {
          var pi; try { pi = JSON.parse(hd.getPageInfo(i)); } catch (e) { pi = { width: 794, height: 1123 }; }
          var card = el("div", "pg");
          card.innerHTML = '<div class="pv" style="aspect-ratio:' + pi.width + " / " + pi.height + '"><div class="pvi"></div></div><span class="pn">' + (i + 1) + "</span>";
          var box = $(".pvi", card);
          box._hj = { box: box, d: d, i: i, pi: pi, w: 150 };
          if (hwpIo) hwpIo.observe(box); else { hwpQ.push(box._hj); }
          T.pages.push({ pi: pi });
          frag.appendChild(card);
        }
        ph.replaceWith(frag);
        hwpPump();
        T.info.textContent = d.name + " · " + d.n + "쪽";
        UI.hwp.opt(T);
        ev("hwp_open", { pages: d.n, x: /x$/i.test(d.name) ? 1 : 0 });
      }).catch(function () {
        ph.className = "pload bad"; ph.textContent = d.err;
      });
    },
    opt: function (T) {
      var n = T.pages ? T.pages.length : 0, f = T.opt("fmt"), L = { pdf: "PDF로", docx: "워드로", jpg: "사진으로" }[f];
      T.go.textContent = !L ? (n ? n + "쪽에서 글자 뽑기" : "글자 뽑기") : n ? n + "쪽을 " + L + " 바꾸기" : L + " 바꾸기";
    },
    check: function (T) { var d = T.docs[0]; if (d && d.err) return d.err; return null; },
    run: function (T) {
      var d = T.docs[0], f = T.opt("fmt"), base = C.baseName(d.name);
      return d.pjReady.then(function (hd) {
        var n = d.n, H = window.HWPConv;
        if (f === "txt") {
          var raw = ""; try { raw = JSON.parse(hd.getTextFileText()); } catch (e) { raw = ""; }
          var text = String(raw).replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
          var chars = text.replace(/\s/g, "").length;
          if (!chars) return { outs: [], title: "뽑을 글자가 없어요", note: "그림으로만 된 문서예요. 모양 그대로 쓰려면 PDF나 사진으로 바꿔 보세요." };
          var prev = text.length > 200000 ? text.slice(0, 200000) + "\n…(미리보기는 여기까지예요. 전체는 받기로 저장하세요)" : text;
          return {
            outs: [{ blob: new Blob(["﻿" + text], { type: "text/plain;charset=utf-8" }), name: base + ".txt" }],
            title: "글자 " + chars.toLocaleString("ko-KR") + "자를 뽑았어요", note: "표 안 글자까지 담았어요 · 바로 복사하거나 TXT로 받으세요",
            extra: '<div class="txw"><textarea class="txo" readonly spellcheck="false" aria-label="뽑은 글자">' + esc(prev) + '</textarea><button type="button" class="btn-sub cpy">모두 복사</button></div>',
            after: function (dn) {
              var b = $(".cpy", dn), ta = $(".txo", dn);
              b.addEventListener("click", function () {
                copyText(text).then(function () { b.textContent = "복사했어요"; b.classList.add("okd"); setTimeout(function () { b.textContent = "모두 복사"; b.classList.remove("okd"); }, 1800); },
                  function () { ta.focus(); ta.select(); b.textContent = "선택된 글자를 복사하세요"; });
                ev("pdf_copy", { tool: T.ui });
              });
            }
          };
        }
        if (f === "docx") {
          T.progress(0.2, "문서 구조 읽는 중…");
          return Promise.all([zipLib(), tick()]).then(function (r) {
            var F = r[0], full = "";
            try { full = JSON.parse(hd.getTextFileText()); } catch (e) {}
            var html = H.docHtml(hd), cov = H.coverage(html, full), media = new H.Media(), body, mode;
            var p0 = T.pages[0].pi, page = { w: p0.width, h: p0.height, mt: p0.marginTop, mb: p0.marginBottom, ml: p0.marginLeft, mr: p0.marginRight };
            if (cov >= 0.95) {
              mode = "dom";
              var dom = new DOMParser().parseFromString("<!doctype html><html><body>" + html + "</body></html>", "text/html");
              body = H.fromDom(dom.body, media);
            } else {
              mode = "layout";
              var pages = [];
              for (var i = 0; i < n; i++) {
                var runs = []; try { runs = JSON.parse(hd.getPageTextLayout(i)).runs || []; } catch (e) {}
                pages.push({ runs: runs, left: 24, top: 24 });
              }
              body = H.fromLayout(pages);
              page.mt = page.ml = page.mr = 24; page.mb = 10;
            }
            T.progress(0.8, "워드 파일 만드는 중…");
            var z = H.pack(body, media, page, F.zipSync, base);
            ev("hwp_docx", { mode: mode, cov: Math.round(cov * 100) });
            return {
              outs: [{ blob: new Blob([z], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }), name: base + ".docx" }],
              title: "워드(DOCX) 파일로 바꿨어요",
              note: mode === "dom" ? "글자·표·글자 크기를 살렸어요 · 워드, 구글 문서, 한컴오피스에서 열고 고칠 수 있어요" :
                "글상자·도형이 많은 문서라 글자 위치 위주로 옮겼어요 · 모양이 중요하면 PDF로 바꾸세요"
            };
          });
        }
        var jpg = f === "jpg";
        return (jpg ? Promise.resolve(null) : pdfLib()).then(function (L) {
          return L ? L.PDFDocument.create() : null;
        }).then(function (out) {
          var outs = [], chain = Promise.resolve(), pad = String(n).length;
          for (var i = 0; i < n; i++) (function (k) {
            chain = chain.then(tick).then(function () {
              var pi = T.pages[k].pi, c = hwpCanvas(hd, k, hwpScale(pi, jpg ? 150 : 200));
              return toBlob(c, "image/jpeg", jpg ? 0.9 : 0.88).then(function (b) {
                c.width = c.height = 0;
                if (jpg) { var num = String(k + 1); while (num.length < pad) num = "0" + num; outs.push({ blob: b, name: base + "_" + num + ".jpg" }); return; }
                return b.arrayBuffer().then(function (ab) { return out.embedJpg(ab); }).then(function (img) {
                  var w = pi.width * 0.75, h = pi.height * 0.75, pg = out.addPage([w, h]);
                  pg.drawImage(img, { x: 0, y: 0, width: w, height: h });
                });
              }).then(function () { T.progress((k + 1) / n, (k + 1) + "/" + n + "쪽 바꾸는 중…"); });
            });
          })(i);
          return chain.then(function () {
            if (jpg) return { outs: outs, grid: true, title: n + "장의 JPG 사진으로 바꿨어요", note: IS_TOUCH ? "공유·저장에서 '이미지 저장'을 고르면 사진 앱에 들어가요" : (n > 1 ? "하나씩 눌러 받거나 ZIP으로 한 번에 받으세요" : "받기를 누르면 저장돼요"), zipName: base + "_사진.zip" };
            out.setTitle(base); out.setCreator("PDF공방");
            return out.save({ useObjectStreams: true }).then(function (b) {
              return { outs: [{ blob: new Blob([b], { type: "application/pdf" }), name: base + ".pdf" }], title: "PDF로 바꿨어요", note: n + "쪽 · 한글에서 보이는 모양 그대로예요 (글자 선택은 안 되는 그림 PDF)" };
            });
          });
        });
      });
    },
    reset: function () { hwpQ = []; }
  };

  UI.compress = {
    add: function (T, docs) {
      var d = docs[0];
      var card = el("div", "one", '<span class="th big"><span class="pvi"></span></span><span class="fm"><b>' + esc(d.name) + '</b><small>' + C.fmtSize(d.size) + "</small></span>");
      T.items.appendChild(card);
      thumb($(".pvi", card), d, 1, 120);
      d.pjReady.then(function (pj) { $("small", card).textContent = pj.numPages + "쪽 · " + C.fmtSize(d.size); T.info.textContent = "지금 크기 " + C.fmtSize(d.size); })
        .catch(function (e) { $("small", card).textContent = friendly(e); });
    },
    check: function () { return null; },
    run: function (T) {
      var d = T.docs[0], lv = T.opt("level"), base = C.baseName(d.name), p, tgt = 0;
      if (lv === "size") {
        tgt = Math.round(parseFloat(String(T.opt("target") || "").replace(",", ".")) * 1048576);
        if (!(tgt > 0)) return Promise.reject(new Error("§맞출 용량을 MB로 적어 주세요. 예: 5"));
        if (d.size <= tgt) return Promise.resolve({ outs: [], title: "이미 " + C.fmtSize(tgt) + "보다 작아요", note: "지금 파일(" + C.fmtSize(d.size) + ")을 그대로 쓰면 돼요." });
        var steps = [[150, 0.75], [125, 0.68], [105, 0.6], [90, 0.52], [75, 0.45], [62, 0.4], [50, 0.34]], si = 0, best = null, tries = 0;
        var attempt = function () {
          var st = steps[si]; tries++;
          return rasterize(d, st[0], st[1], function (k, n) { T.progress(Math.min(0.97, (si + k / n) / steps.length), tries + "번째 맞춰 보는 중 · " + k + "/" + n + "쪽"); }).then(function (b) {
            if (!best || b.byteLength < best.byteLength) best = b;
            if (b.byteLength <= tgt) return b;
            si += b.byteLength > tgt * 2.2 ? 2 : 1;
            if (si >= steps.length) { var err = new Error("short"); err.best = best; throw err; }
            return attempt();
          });
        };
        p = attempt();
      } else if (lv === "light") {
        p = pdfLib().then(function (L) { return L.PDFDocument.load(d.bytes, { updateMetadata: false }); }).then(function (doc) { T.progress(0.6, "정리하는 중…"); return doc.save({ useObjectStreams: true }); })
          .catch(function (e) { if (/encrypt/i.test(String(e && e.message))) throw new Error("§보호된 PDF라서 '글자 그대로'로는 줄일 수 없어요. '보통'이나 '많이'를 골라 주세요."); throw e; });
      } else {
        var dpi = lv === "strong" ? 85 : 125, q = lv === "strong" ? 0.5 : 0.68;
        p = rasterize(d, dpi, q, function (k, n) { T.progress(k / n, k + "/" + n + "쪽 줄이는 중…"); });
      }
      return p.catch(function (e) {
        if (!(e && e.best)) throw e;
        var b = e.best;
        if (b.byteLength >= d.size * 0.97) return { outs: [], title: C.fmtSize(tgt) + " 아래로는 줄이기 어려워요", note: "가장 작게 줄여도 " + C.fmtSize(b.byteLength) + "예요. PDF 나누기로 파일을 둘로 나눠 내는 방법이 있어요." };
        return { outs: [{ blob: new Blob([b], { type: "application/pdf" }), name: base + "_줄임.pdf" }], title: C.fmtSize(tgt) + "까지는 못 줄였어요",
          note: "가장 작게 줄인 결과는 " + C.fmtSize(b.byteLength) + "예요. 더 줄이려면 PDF 나누기로 파일을 둘로 나눠 내세요." };
      }).then(function (b) {
        if (!(b instanceof Uint8Array) && !(b instanceof ArrayBuffer)) return b;
        var before = d.size, after = b.byteLength, pct = Math.round((1 - after / before) * 100);
        var bars = '<div class="cmp"><div><small>원래</small><b>' + C.fmtSize(before) + '</b><i style="--w:100%"></i></div><div><small>줄인 뒤</small><b>' + C.fmtSize(after) +
          '</b><i class="a" style="--w:' + Math.max(3, Math.min(100, after / before * 100)) + '%"></i></div></div>';
        if (after >= before * 0.97) {
          return { outs: [], title: "이 파일은 더 줄이기 어려워요", note: "줄인 결과(" + C.fmtSize(after) + ")가 원래 파일과 비슷하거나 더 커요. 원래 파일을 그대로 쓰세요." +
            (lv !== "strong" ? " 더 줄여야 한다면 '많이'로 다시 해 보세요." : ""), extra: bars };
        }
        return { outs: [{ blob: new Blob([b], { type: "application/pdf" }), name: base + "_줄임.pdf" }], title: pct + "% 줄였어요" + (tgt ? " · " + C.fmtSize(tgt) + " 이하" : ""), note: C.fmtSize(before) + " → " + C.fmtSize(after) + (lv === "light" ? "" : " · 글자 선택은 안 돼요"), extra: bars };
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
          d.err = /heic|heif/i.test(d.name) || /heic|heif/i.test(d.file.type) ? "이 브라우저는 아이폰 사진(HEIC)을 못 열어요. 사파리에서 하거나 JPG로 바꿔 넣어 주세요." : "열 수 없는 사진이에요.";
          li.classList.add("bad"); $("small", li).textContent = d.err; throw e;
        });
        d.imgReady.catch(function () {});
      });
      UI.img2pdf.count(T);
    },
    count: function (T) { T.info.textContent = "사진 " + T.docs.length + "장"; T.go.textContent = "사진 " + T.docs.length + "장으로 PDF 만들기"; },
    check: function (T) { return T.docs.length ? null : "사진을 넣어 주세요."; },
    run: function (T) {
      var size = T.opt("size"), orient = T.opt("orient"), margin = +T.opt("margin");
      return Promise.all(T.docs.map(function (d) { return d.imgReady.catch(function () { return null; }); })).then(function () {
        var bad = T.docs.filter(function (d) { return d.err; });
        if (bad.length) throw new Error("§" + bad[0].name + ": " + bad[0].err + " (목록에서 ✕로 빼면 나머지로 만들 수 있어요)");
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
              T.progress((i + 1) / T.docs.length, (i + 1) + "/" + T.docs.length + "장 넣는 중…");
              return tick();
            });
          });
          return chain.then(function () { return out.save({ useObjectStreams: true }); }).then(function (b) {
            return { outs: [{ blob: new Blob([b], { type: "application/pdf" }), name: (T.docs.length === 1 ? C.baseName(T.docs[0].name) : "사진모음") + ".pdf" }],
              title: "사진 " + T.docs.length + "장을 PDF로 만들었어요", note: (size === "a4" ? "A4" : size === "letter" ? "레터" : "사진 크기") + " · " + T.docs.length + "쪽" };
          });
        });
      });
    }
  };

  /* ====================================================================
     예시 파일 (써 보기용, 기기 안에서 바로 만듦)
     ==================================================================== */
  var TINT = ["#f04452", "#3182f6", "#03b26c", "#7c5cff", "#ff8a00", "#00a3d9"];
  function samplePage(title, n, total, tint, w, h, heavy) {
    var k = heavy ? 2.6 : 1.4, c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k);
    var x = c.getContext("2d"); x.scale(k, k);
    x.fillStyle = "#fff"; x.fillRect(0, 0, w, h);
    x.fillStyle = tint; x.fillRect(0, 0, w, 8);
    var F = '"Pretendard Variable",Pretendard,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif';
    x.fillStyle = "#191f28"; x.font = "700 26px " + F; x.fillText(title, 48, 78);
    x.fillStyle = "#8b95a1"; x.font = "500 13px " + F; x.fillText("PDF공방 예시 파일 · " + n + " / " + total + "쪽", 48, 102);
    x.fillStyle = tint; x.globalAlpha = 0.12; x.fillRect(48, 130, w - 96, 150); x.globalAlpha = 1;
    x.fillStyle = tint; x.font = "800 96px " + F; x.textAlign = "center"; x.fillText(String(n), w / 2, 240); x.textAlign = "left";
    x.fillStyle = "#e5e8eb";
    var y0 = 316;
    if (heavy) {
      /* 스캔본처럼 사진과 종이 질감이 들어간 쪽: 용량 줄이기 체험용 */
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
    x.fillStyle = "#fff"; x.font = "800 " + Math.round(Math.min(w, h) * 0.08) + 'px "Pretendard Variable",Pretendard,sans-serif'; x.fillText(label, w * 0.07, h * 0.16);
    return toBlob(c, "image/jpeg", 0.9).then(function (bl) { return new File([bl], name, { type: "image/jpeg" }); });
  }
  function sampleFiles(ui) {
    if (ui === "img2pdf") return Promise.all([samplePhoto("바다.jpg", 1600, 1067, "#3182f6", "#00c4b4", "사진 1"), samplePhoto("노을.jpg", 1067, 1600, "#ff8a00", "#f04452", "사진 2"), samplePhoto("숲.jpg", 1200, 1200, "#03b26c", "#1b64da", "사진 3")]);
    if (ui === "merge") return Promise.all([samplePdf("견적서.pdf", "견적서", 3, TINT[1]), samplePdf("계약서.pdf", "계약서", 2, TINT[2])]);
    if (ui === "pdf2txt") return fetch(VEND + "sample-meeting.pdf").then(function (r) { if (!r.ok) throw new Error("sample"); return r.blob(); }).then(function (b) { return [new File([b], "회의록_예시.pdf", { type: "application/pdf" })]; });
    if (ui === "hwp") return fetch(VEND + "sample-plan.hwp").then(function (r) { if (!r.ok) throw new Error("sample"); return r.blob(); }).then(function (b) { return [new File([b], "활동계획서_예시.hwp", { type: "application/x-hwp" })]; });
    if (ui === "compress") return samplePdf("스캔본_예시.pdf", "2027 예시 보고서", 4, TINT[0], false, true).then(function (f) { return [f]; });
    return samplePdf("예시_보고서.pdf", "2027 예시 보고서", 6, TINT[0], ui === "organize" || ui === "pagenum").then(function (f) { return [f]; });
  }

  /* ====================================================================
     첫 화면에서 넘겨받은 파일 (IndexedDB에 잠깐 보관했다가 바로 지움)
     ==================================================================== */
  function idb() {
    return new Promise(function (ok, no) {
      if (!window.indexedDB) return no(new Error("idb"));
      var r = indexedDB.open("pdfgongbang", 1);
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
    var T = { pdf: [["merge", "PDF 합치기"], ["compress", "용량 줄이기"], ["split", "나누기·쪽 뽑기"], ["organize", "페이지 정리"], ["pdf-to-jpg", "사진으로 바꾸기"], ["pdf-to-text", "글자 뽑기"], ["page-numbers", "쪽 번호 넣기"]] };
    function pickBtn(slug, label, main) { return '<a class="' + (main ? "btn" : "btn-sub") + '" href="' + ROOT + slug + '/?from=home" data-slug="' + slug + '">' + label + "</a>"; }
    function show(list) {
      files = list;
      var pdfs = list.filter(isPdf), imgs = list.filter(isImg), hwps = list.filter(isHwp), h = "";
      if (hwps.length && !pdfs.length && !imgs.length) {
        files = hwps.slice(0, 1);
        h = '<p class="qdm">한글 파일' + (hwps.length > 1 ? " " + hwps.length + "개 중 첫 파일" : "") + '을 골랐어요. 무엇으로 바꿀까요?</p><div class="qdb">' +
          pickBtn("hwp", "PDF로 바꾸기", true).replace("?from=home", "?from=home&amp;fmt=pdf") + pickBtn("hwp", "워드로 바꾸기").replace("?from=home", "?from=home&amp;fmt=docx") +
          pickBtn("hwp", "사진으로 바꾸기").replace("?from=home", "?from=home&amp;fmt=jpg") + "</div>";
        box.innerHTML = h; box.hidden = false; qd.classList.add("has");
        return;
      }
      if (!pdfs.length && !imgs.length) { h = '<p class="qdm">PDF, 사진, 한글 파일만 다룰 수 있어요.</p>'; }
      else {
        h = '<p class="qdm">' + (pdfs.length ? "PDF " + pdfs.length + "개" : "") + (pdfs.length && imgs.length ? ", " : "") + (imgs.length ? "사진 " + imgs.length + "장" : "") + "을 골랐어요. 무엇을 할까요?</p><div class=\"qdb\">";
        if (imgs.length) { h += pickBtn("jpg-to-pdf", "사진 " + imgs.length + "장을 PDF로", true); files = imgs; }
        else if (pdfs.length > 1) h += pickBtn("merge", "PDF " + pdfs.length + "개 합치기", true) + pickBtn("organize", "함께 페이지 정리") + pickBtn("compress", "첫 파일 용량 줄이기");
        else T.pdf.slice(1).forEach(function (x, i) { h += pickBtn(x[0], x[1], i === 0); });
        if (imgs.length && pdfs.length) h += '<small class="qdn">PDF와 사진이 섞여 있으면 사진을 먼저 PDF로 바꾼 뒤 합치세요.</small>';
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

  /* ---------- 시작 ---------- */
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
    /* 미리 불러 두기: 파일을 고르는 동안 라이브러리 준비 */
    var wui = ws.getAttribute("data-ui");
    var warm = function () { if (wui === "hwp") { pdfLib().catch(function () {}); return; } (wui === "img2pdf" ? pdfLib() : pdfjs()).catch(function () {}); };
    if ("requestIdleCallback" in window) requestIdleCallback(warm, { timeout: 3000 }); else setTimeout(warm, 1500);
  }
  var qd = $("#qd");
  if (qd) quickDrop(qd);
})();
