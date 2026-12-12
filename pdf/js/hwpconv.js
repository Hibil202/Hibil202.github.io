/* PDF공방 · 한글(HWP·HWPX) → 워드(DOCX) 만들기. 브라우저 안에서만 돌아요. */
(function (G) {
  "use strict";

  function x(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, ""); }
  function cut(h) { return String(h || "").replace(/^[\s\S]*?<!--StartFragment-->/, "").replace(/<!--EndFragment-->[\s\S]*$/, ""); }

  /* ---------- rhwp 문서 → 본문 HTML (문단 + 표 + 그림) ---------- */
  function docHtml(doc) {
    var by = {};
    try {
      JSON.parse(doc.getControls()).forEach(function (c) {
        if (c.ctrlCh !== 11) return;
        (by[c.list + ":" + c.para] = by[c.list + ":" + c.para] || []).push(c);
      });
    } catch (e) {}
    var out = [];
    for (var s = 0; s < doc.getSectionCount(); s++) {
      var n = doc.getParagraphCount(s);
      for (var p = 0; p < n; p++) {
        var h = "";
        try { h = cut(doc.exportSelectionHtml(s, p, 0, p, doc.getParagraphLength(s, p))); } catch (e) {}
        var cs = by[s + ":" + p] || [], ch = "";
        cs.forEach(function (c) { try { ch += cut(doc.exportControlHtml(s, p, "[]", c.controlIndex)); } catch (e) {} });
        if (/<p[\s>]/.test(h) && (!ch || h.replace(/<[^>]+>/g, "").trim())) out.push(h);
        else if (!cs.length) out.push('<p style="margin:0;line-height:150%;"></p>');
        if (ch) out.push(ch);
      }
    }
    return out.join("\n");
  }

  function plain(s) { return String(s).replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&[a-z#0-9]+;/gi, "x").replace(/\s/g, ""); }

  /* 본문 HTML 이 전체 글자의 몇 %를 담았는지 */
  function coverage(html, fullText) {
    var a = plain(html).length, b = String(fullText || "").replace(/\s/g, "").length;
    return b ? a / b : 1;
  }

  /* ---------- 공통 DOCX 조각 ---------- */
  function sty(st) {
    var o = {};
    String(st || "").split(";").forEach(function (d) { var i = d.indexOf(":"); if (i > 0) o[d.slice(0, i).trim().toLowerCase()] = d.slice(i + 1).trim(); });
    return o;
  }
  function hex(c) {
    if (!c) return null;
    c = c.trim().toLowerCase();
    var m = /^#([0-9a-f]{6})$/.exec(c); if (m) return m[1].toUpperCase();
    m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(c); if (m) return (m[1] + m[1] + m[2] + m[2] + m[3] + m[3]).toUpperCase();
    m = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c);
    if (m) return [m[1], m[2], m[3]].map(function (v) { return ("0" + (+v).toString(16)).slice(-2); }).join("").toUpperCase();
    return null;
  }
  function firstFont(ff) {
    if (!ff) return null;
    var f = ff.split(",")[0].replace(/['"]/g, "").trim();
    return f || null;
  }
  function rPr(r) {
    var o = "";
    if (r.font) o += '<w:rFonts w:ascii="' + x(r.font) + '" w:hAnsi="' + x(r.font) + '" w:eastAsia="' + x(r.font) + '" w:cs="' + x(r.font) + '"/>';
    if (r.b) o += "<w:b/>";
    if (r.i) o += "<w:i/>";
    if (r.strike) o += "<w:strike/>";
    if (r.color && r.color !== "000000") o += '<w:color w:val="' + r.color + '"/>';
    if (r.size) { var hp = Math.max(2, Math.min(3276, Math.round(r.size * 2))); o += '<w:sz w:val="' + hp + '"/><w:szCs w:val="' + hp + '"/>'; }
    if (r.u) o += '<w:u w:val="single"/>';
    if (r.bg) o += '<w:shd w:val="clear" w:color="auto" w:fill="' + r.bg + '"/>';
    return o ? "<w:rPr>" + o + "</w:rPr>" : "";
  }
  function runXml(text, r) {
    var parts = String(text).split(/(\t|\n)/), o = "";
    parts.forEach(function (t) {
      if (t === "\t") o += "<w:tab/>";
      else if (t === "\n") o += "<w:br/>";
      else if (t) o += '<w:t xml:space="preserve">' + x(t) + "</w:t>";
    });
    return o ? "<w:r>" + rPr(r) + o + "</w:r>" : "";
  }
  function pPr(p) {
    var o = "";
    if (p.pageBreak) o += '<w:pageBreakBefore/>';
    if (p.tabs && p.tabs.length) o += "<w:tabs>" + p.tabs.map(function (t) { return '<w:tab w:val="left" w:pos="' + Math.round(t) + '"/>'; }).join("") + "</w:tabs>";
    var sp = '<w:spacing w:before="' + Math.round(p.before || 0) + '" w:after="' + Math.round(p.after || 0) + '"';
    if (p.line) sp += ' w:line="' + Math.round(p.line) + '" w:lineRule="' + (p.lineRule || "auto") + '"';
    o += sp + "/>";
    if (p.left || p.first) o += '<w:ind w:left="' + Math.round(p.left || 0) + '"' + (p.first ? (p.first > 0 ? ' w:firstLine="' + Math.round(p.first) + '"' : ' w:hanging="' + Math.round(-p.first) + '"') : "") + "/>";
    if (p.jc) o += '<w:jc w:val="' + p.jc + '"/>';
    return "<w:pPr>" + o + "</w:pPr>";
  }

  /* ---------- 그림 ---------- */
  function Media() { this.list = []; }
  Media.prototype.add = function (src, wpx, hpx) {
    var m = /^data:image\/(png|jpe?g|gif|bmp);base64,(.+)$/i.exec(src || "");
    if (!m) return "";
    var ext = m[1].toLowerCase().replace("jpeg", "jpg"), bin;
    try { bin = atob(m[2]); } catch (e) { return ""; }
    var u = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    var id = this.list.length + 1, name = "image" + id + "." + ext;
    this.list.push({ id: "rIdImg" + id, name: name, data: u, ext: ext });
    var maxW = 600, w = +wpx || 200, h = +hpx || 150;
    if (w > maxW) { h = h * maxW / w; w = maxW; }
    var cx = Math.round(w * 9525), cy = Math.round(h * 9525);
    return '<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + cx + '" cy="' + cy + '"/><wp:docPr id="' + id + '" name="그림 ' + id + '"/>' +
      '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
      '<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="' + id + '" name="' + name + '"/><pic:cNvPicPr/></pic:nvPicPr>' +
      '<pic:blipFill><a:blip r:embed="rIdImg' + id + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>' +
      '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>';
  };

  /* ---------- 방법 1: 본문 HTML(DOM) → 문단·표 ---------- */
  function fromDom(root, media) {
    var body = [];
    function inlineRuns(node, base, acc) {
      node.childNodes.forEach(function (n) {
        if (n.nodeType === 3) { var t = n.nodeValue.replace(/\r?\n/g, ""); if (t) acc.push(runXml(t, base)); return; }
        if (n.nodeType !== 1) return;
        var tag = n.tagName.toLowerCase();
        if (tag === "br") { acc.push("<w:r><w:br/></w:r>"); return; }
        if (tag === "img") { acc.push(media.add(n.getAttribute("src"), n.getAttribute("width"), n.getAttribute("height"))); return; }
        if (tag === "table") return;
        var s = sty(n.getAttribute("style")), r = {};
        for (var k in base) r[k] = base[k];
        var ff = firstFont(s["font-family"]); if (ff) r.font = ff;
        var fs = /([\d.]+)\s*pt/.exec(s["font-size"] || ""); if (fs) r.size = +fs[1];
        else { var fx = /([\d.]+)\s*px/.exec(s["font-size"] || ""); if (fx) r.size = +fx[1] * 0.75; }
        if (/bold|[6-9]00/.test(s["font-weight"] || "") || tag === "b" || tag === "strong") r.b = true;
        if (/italic/.test(s["font-style"] || "") || tag === "i" || tag === "em") r.i = true;
        var td = (s["text-decoration"] || "") + " " + (s["text-decoration-line"] || "");
        if (/underline/.test(td) || tag === "u") r.u = true;
        if (/line-through/.test(td) || tag === "s") r.strike = true;
        var c = hex(s.color); if (c) r.color = c;
        var bg = hex(s["background-color"]); if (bg && bg !== "FFFFFF") r.bg = bg;
        inlineRuns(n, r, acc);
      });
    }
    function para(n) {
      var s = sty(n.getAttribute("style")), p = {};
      var ta = s["text-align"]; p.jc = ta === "center" ? "center" : ta === "right" ? "right" : ta === "justify" ? "both" : null;
      var lh = /([\d.]+)%/.exec(s["line-height"] || ""); if (lh) p.line = Math.max(120, Math.min(720, +lh[1] * 2.4));
      var ml = /([\d.]+)\s*(pt|px)/.exec(s["margin-left"] || s["padding-left"] || ""); if (ml) p.left = (+ml[1]) * (ml[2] === "pt" ? 20 : 15);
      var ti = /(-?[\d.]+)\s*(pt|px)/.exec(s["text-indent"] || ""); if (ti) p.first = (+ti[1]) * (ti[2] === "pt" ? 20 : 15);
      var acc = []; inlineRuns(n, {}, acc);
      return "<w:p>" + pPr(p) + acc.join("") + "</w:p>";
    }
    function border(v) {
      var m = /([\d.]+)px\s+(\w+)\s+(#[0-9a-f]{3,6}|rgb[^)]*\))/i.exec(v || "");
      if (!m || m[2] === "none" || +m[1] === 0) return '<w:nil/>';
      var sz = Math.max(2, Math.min(12, Math.round(+m[1] * 6)));
      return '<w:single w:sz="' + sz + '" w:space="0" w:color="' + (hex(m[3]) || "000000") + '"/>';
    }
    function bxml(tag, v) { var b = border(v); return b === "<w:nil/>" ? "<w:" + tag + ' w:val="nil"/>' : b.replace("<w:single", "<w:" + tag + ' w:val="single"'); }
    function table(t) {
      var rows = [];
      t.childNodes.forEach(function walk(n) {
        if (n.nodeType !== 1) return;
        var tg = n.tagName.toLowerCase();
        if (tg === "tr") rows.push(n);
        else if (tg === "tbody" || tg === "thead" || tg === "tfoot") n.childNodes.forEach(walk);
      });
      if (!rows.length) return "";
      /* 칸 위치 계산 (rowspan·colspan) */
      var grid = [], cols = 0;
      rows.forEach(function (tr, ri) {
        grid[ri] = grid[ri] || [];
        var ci = 0;
        Array.prototype.forEach.call(tr.children, function (td) {
          var tg = td.tagName.toLowerCase(); if (tg !== "td" && tg !== "th") return;
          while (grid[ri][ci]) ci++;
          var cs = Math.max(1, +td.getAttribute("colspan") || 1), rs = Math.max(1, +td.getAttribute("rowspan") || 1);
          for (var r = 0; r < rs; r++) { grid[ri + r] = grid[ri + r] || []; for (var c = 0; c < cs; c++) grid[ri + r][ci + c] = r === 0 && c === 0 ? { td: td, cs: cs, rs: rs } : { cont: r > 0 && c === 0, cs: cs, of: td }; }
          ci += cs;
          cols = Math.max(cols, ci);
        });
      });
      cols = Math.max(cols, 1);
      var gw = Math.floor(9000 / cols), o = '<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblLayout w:type="autofit"/><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>';
      for (var g = 0; g < cols; g++) o += '<w:gridCol w:w="' + gw + '"/>';
      o += "</w:tblGrid>";
      for (var ri = 0; ri < grid.length; ri++) {
        var row = grid[ri] || [], rx = "<w:tr>";
        for (var ci = 0; ci < cols; ci++) {
          var cell = row[ci];
          if (!cell) { rx += '<w:tc><w:tcPr><w:tcW w:w="' + gw + '" w:type="dxa"/></w:tcPr><w:p/></w:tc>'; continue; }
          if (!cell.td && !cell.cont) continue; /* colspan 이어짐 */
          var td = cell.td || cell.of, s = sty(td.getAttribute("style")), pr = "";
          pr += '<w:tcW w:w="' + gw * cell.cs + '" w:type="dxa"/>';
          if (cell.cs > 1) pr += '<w:gridSpan w:val="' + cell.cs + '"/>';
          if (cell.rs > 1) pr += '<w:vMerge w:val="restart"/>';
          if (cell.cont) pr += "<w:vMerge/>";
          pr += "<w:tcBorders>" + bxml("top", s["border-top"]) + bxml("left", s["border-left"]) + bxml("bottom", s["border-bottom"]) + bxml("right", s["border-right"]) + "</w:tcBorders>";
          var bg = hex(s["background-color"] || s.background); if (bg && bg !== "FFFFFF") pr += '<w:shd w:val="clear" w:color="auto" w:fill="' + bg + '"/>';
          var va = s["vertical-align"]; if (va === "middle" || va === "bottom") pr += '<w:vAlign w:val="' + (va === "middle" ? "center" : "bottom") + '"/>';
          var inner = cell.cont ? "<w:p/>" : blocks(td).join("") || "<w:p/>";
          if (!/<w:p[ >\/]/.test(inner.slice(-400)) || /<\/w:tbl>$/.test(inner)) inner += "<w:p/>";
          rx += "<w:tc><w:tcPr>" + pr + "</w:tcPr>" + inner + "</w:tc>";
        }
        o += rx + "</w:tr>";
      }
      return o + "</w:tbl>";
    }
    function blocks(node) {
      var out = [], loose = [];
      function flush() { if (loose.length) { out.push("<w:p>" + pPr({}) + loose.join("") + "</w:p>"); loose = []; } }
      node.childNodes.forEach(function (n) {
        if (n.nodeType === 3) { var t = n.nodeValue.replace(/\s+/g, " "); if (t.trim()) loose.push(runXml(t, {})); return; }
        if (n.nodeType !== 1) return;
        var tg = n.tagName.toLowerCase();
        if (tg === "p" || /^h[1-6]$/.test(tg)) { flush(); out.push(para(n)); }
        else if (tg === "table") { flush(); var tx = table(n); if (tx) { if (out.length && /<\/w:tbl>$/.test(out[out.length - 1])) out.push("<w:p/>"); out.push(tx); } }
        else if (tg === "img") loose.push(media.add(n.getAttribute("src"), n.getAttribute("width"), n.getAttribute("height")));
        else if (tg === "br") loose.push("<w:r><w:br/></w:r>");
        else if (tg === "div" || tg === "body" || tg === "section") { flush(); out = out.concat(blocks(n)); }
        else { var acc = []; inlineRuns({ childNodes: [n] }, {}, acc); loose = loose.concat(acc); }
      });
      flush();
      return out;
    }
    body = blocks(root);
    return body.join("");
  }

  /* ---------- 방법 2: 쪽 배치(글자 위치) → 읽는 순서대로 줄 ---------- */
  function fromLayout(pages) {
    var o = [];
    pages.forEach(function (pg, pi) {
      var raw = (pg.runs || []).filter(function (r) { return r.text && r.text.replace(/\s/g, "") && r.x > -50 && r.y > -50; }), runs = [];
      /* 세로로 쌓인 글자(세로쓰기·돌린 글상자)는 한 줄로 이어 붙임 */
      raw.forEach(function (r) {
        var k = [r.secIdx, r.parentParaIdx, r.controlIdx, JSON.stringify(r.cellPath || ""), r.paraIdx].join("|"), last = runs[runs.length - 1];
        if (last && last._k === k && Math.abs(r.x - last._x) < Math.max(4, r.fontSize * 0.3) && r.y > last._y && r.y - last._y < r.fontSize * 1.6 && [...r.text.trim()].length <= 2) {
          last.text += r.text; last._y = r.y; last.w = Math.max(last.w, r.w); return;
        }
        var c = {}; for (var q in r) c[q] = r[q];
        c._k = k; c._x = r.x; c._y = r.y; c.h = Math.max(r.h, r.fontSize * 1.1);
        runs.push(c);
      });
      runs.sort(function (a, b) { return a.y - b.y || a.x - b.x; });
      var lines = [];
      runs.forEach(function (r) {
        var cy = r.y + r.h / 2, L = null;
        for (var i = lines.length - 1; i >= 0 && i >= lines.length - 4; i--) {
          var l = lines[i];
          if (Math.abs(cy - l.cy) < Math.min(r.h, l.h) * 0.5) { L = l; break; }
        }
        if (!L) { L = { top: r.y, bot: r.y + r.h, h: r.h, cy: cy, runs: [] }; lines.push(L); }
        L.runs.push(r); L.top = Math.min(L.top, r.y); L.bot = Math.max(L.bot, r.y + r.h);
      });
      lines.sort(function (a, b) { return a.top - b.top; });
      var left = pg.left || 0, prevBot = pg.top || 0, first = true;
      lines.forEach(function (L, li) {
        L.runs.sort(function (a, b) { return a.x - b.x; });
        var acc = [], endX = null, maxSz = 0, tabs = [];
        L.runs.forEach(function (r) {
          var size = (r.fontSize || 13.3) * 0.75;
          maxSz = Math.max(maxSz, size);
          var gap = endX == null ? 0 : r.x - endX, t = r.text;
          if (endX != null) {
            if (gap > (r.fontSize || 13) * 0.9) { t = "\t" + t.replace(/^\s+/, ""); tabs.push(Math.max(0, (r.x - left) * 15)); }
            else if (gap > (r.fontSize || 13) * 0.25 && !/^\s/.test(t)) t = " " + t;
          }
          var col = hex(r.textColor);
          if (col) { var lum = parseInt(col.slice(0, 2), 16) * 0.3 + parseInt(col.slice(2, 4), 16) * 0.59 + parseInt(col.slice(4, 6), 16) * 0.11; if (lum > 200) col = lum > 235 ? null : "808080"; }
          acc.push(runXml(t, { font: r.fontFamily, size: size, b: r.bold, i: r.italic, u: r.underline, strike: r.strikethrough, color: col }));
          endX = r.x + r.w;
        });
        var fpx = maxSz / 0.75, lh = Math.max(L.bot - L.top, fpx * 1.15), nx = lines[li + 1];
        if (nx && nx.top > L.top) lh = Math.max(fpx * 1.15, Math.min(lh, nx.top - L.top));
        var before = Math.max(0, Math.min(192, (L.top - prevBot) * 0.95));
        var p = { left: Math.max(0, Math.min(9000, (L.runs[0].x - left) * 15)), before: before * 15, line: Math.round(lh * 15), lineRule: "exact", tabs: tabs };
        if (first && pi > 0) p.pageBreak = true;
        first = false;
        prevBot = Math.max(prevBot + before, L.top) + lh;
        o.push("<w:p>" + pPr(p) + acc.join("") + "</w:p>");
      });
      if (first && pi > 0) o.push('<w:p><w:pPr><w:pageBreakBefore/></w:pPr></w:p>');
    });
    return o.join("");
  }

  /* ---------- DOCX 묶기 ---------- */
  function pack(bodyXml, media, page, zipSync, title) {
    var enc = new TextEncoder();
    var W = Math.round((page && page.w || 793.7) * 15), H = Math.round((page && page.h || 1122.5) * 15);
    var mt = Math.round((page && page.mt || 56.7) * 15), mb = Math.round((page && page.mb || 56.7) * 15), ml = Math.round((page && page.ml || 75.6) * 15), mr = Math.round((page && page.mr || 75.6) * 15);
    var doc = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
      "<w:body>" + (bodyXml || "<w:p/>") +
      '<w:sectPr><w:pgSz w:w="' + W + '" w:h="' + H + '"/><w:pgMar w:top="' + mt + '" w:right="' + mr + '" w:bottom="' + mb + '" w:left="' + ml + '" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>';
    var styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
      '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="맑은 고딕" w:hAnsi="맑은 고딕" w:eastAsia="맑은 고딕" w:cs="맑은 고딕"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="en-US" w:eastAsia="ko-KR"/></w:rPr></w:rPrDefault>' +
      '<w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
      '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' +
      '<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style></w:styles>';
    var ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
      '<Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/><Default Extension="gif" ContentType="image/gif"/><Default Extension="bmp" ContentType="image/bmp"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>';
    var rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>';
    var drels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      media.list.map(function (m) { return '<Relationship Id="' + m.id + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/' + m.name + '"/>'; }).join("") + "</Relationships>";
    var core = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
      "<dc:title>" + x(title || "") + "</dc:title><dc:creator>PDF공방</dc:creator></cp:coreProperties>";
    var z = {
      "[Content_Types].xml": enc.encode(ct), "_rels/.rels": enc.encode(rels), "docProps/core.xml": enc.encode(core),
      "word/document.xml": enc.encode(doc), "word/styles.xml": enc.encode(styles), "word/_rels/document.xml.rels": enc.encode(drels)
    };
    media.list.forEach(function (m) { z["word/media/" + m.name] = [m.data, { level: 0 }]; });
    return zipSync(z, { level: 6 });
  }

  G.HWPConv = { docHtml: docHtml, coverage: coverage, fromDom: fromDom, fromLayout: fromLayout, pack: pack, Media: Media };
})(typeof window !== "undefined" ? window : globalThis);
