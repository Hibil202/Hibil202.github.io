
(function (root, factory) {
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Golla = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  var MAX_ITEMS = 100;

  
  function rnd(n) {
    if (!(n > 0)) return 0;
    var c = root && root.crypto;
    if (c && c.getRandomValues) {
      var a = new Uint32Array(1);
      var lim = Math.floor(4294967296 / n) * n;
      do { c.getRandomValues(a); } while (a[0] >= lim);
      return a[0] % n;
    }
    return Math.floor(Math.random() * n);
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = rnd(i + 1);
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  
  function parseItems(text) {
    return String(text || "")
      .split(/[\n,，、]/)
      .map(function (s) { return s.trim(); })
      .filter(function (s) { return s.length > 0; })
      .slice(0, MAX_ITEMS);
  }

  function pick(arr, k) {
    return shuffle(arr).slice(0, Math.max(0, Math.min(k, arr.length)));
  }

  
  function makeLadder(n, rows) {
    rows = rows || Math.max(8, n * 2);
    var r, c, rungs = [];
    for (r = 0; r < rows; r++) {
      var row = [];
      for (c = 0; c < n - 1; c++) row.push(!row[c - 1] && rnd(5) < 2);
      rungs.push(row);
    }
    for (c = 0; c < n - 1; c++) {
      var has = false;
      for (r = 0; r < rows; r++) if (rungs[r][c]) has = true;
      if (has) continue;
      var free = [];
      for (r = 0; r < rows; r++) if (!rungs[r][c - 1] && !rungs[r][c + 1]) free.push(r);
      if (!free.length) { r = rnd(rows); rungs[r][c - 1] = false; rungs[r][c + 1] = false; free = [r]; }
      rungs[free[rnd(free.length)]][c] = true;
    }
    return rungs;
  }

  
  function tracePath(rungs, start) {
    var col = start, pts = [[col, -1]];
    for (var r = 0; r < rungs.length; r++) {
      if (rungs[r][col]) { pts.push([col, r]); col++; pts.push([col, r]); }
      else if (col > 0 && rungs[r][col - 1]) { pts.push([col, r]); col--; pts.push([col, r]); }
    }
    pts.push([col, rungs.length]);
    return { end: col, points: pts };
  }

  function ladderResult(rungs, n) {
    var out = [];
    for (var i = 0; i < n; i++) out.push(tracePath(rungs, i).end);
    return out;
  }

  
  function splitTeams(names, k, mode) {
    var list = shuffle(names);
    var nTeams = mode === "size" ? Math.max(1, Math.ceil(list.length / Math.max(1, k))) : Math.max(1, Math.min(k, list.length));
    var teams = [];
    for (var i = 0; i < nTeams; i++) teams.push([]);
    list.forEach(function (name, i) { teams[i % nTeams].push(name); });
    return teams;
  }

  
  function pickNumbers(min, max, count, unique) {
    min = Math.ceil(min); max = Math.floor(max); count = Math.floor(count);
    if (!(max >= min) || !(count > 0)) return [];
    var span = max - min + 1;
    if (unique) {
      if (count > span) count = span;
      if (span <= 10000) {
        var all = [];
        for (var v = min; v <= max; v++) all.push(v);
        return pick(all, count);
      }
      var seen = {}, out = [];
      while (out.length < count) { var x = min + rnd(span); if (!seen[x]) { seen[x] = 1; out.push(x); } }
      return out;
    }
    var res = [];
    for (var i = 0; i < count; i++) res.push(min + rnd(span));
    return res;
  }

  // ロト6: 1〜43から6個+ボーナス1 / ロト7: 1〜37から7個+ボーナス2 / ミニロト: 1〜31から5個+ボーナス1
  function lotto(kind) {
    var g = { loto6: [43, 6, 1], loto7: [37, 7, 2], mini: [31, 5, 1] }[kind] || [43, 6, 1];
    var all = pickNumbers(1, g[0], g[1] + g[2], true), by = function (a, b) { return a - b; };
    return { main: all.slice(0, g[1]).sort(by), bonus: all.slice(g[1]).sort(by) };
  }

  
  var TAU = Math.PI * 2;
  function wheelIndex(rot, n) {
    var seg = TAU / n;
    var a = ((-rot % TAU) + TAU) % TAU;
    return Math.min(n - 1, Math.floor(a / seg));
  }

  
  function targetRotation(current, idx, n, spins, jitter) {
    var seg = TAU / n;
    var j = typeof jitter === "number" ? jitter : 0.5;
    var want = TAU - (idx + 0.15 + 0.7 * j) * seg; 
    var base = current - (current % TAU) + spins * TAU;
    var t = base + want;
    while (t < current + spins * TAU) t += TAU;
    return t;
  }

  return {
    rnd: rnd, shuffle: shuffle, parseItems: parseItems, pick: pick,
    makeLadder: makeLadder, tracePath: tracePath, ladderResult: ladderResult,
    splitTeams: splitTeams, pickNumbers: pickNumbers, lotto: lotto,
    wheelIndex: wheelIndex, targetRotation: targetRotation, MAX_ITEMS: MAX_ITEMS
  };
});
