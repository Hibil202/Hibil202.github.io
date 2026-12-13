
(function () {
  document.querySelectorAll("[data-share]").forEach(function (b) {
    b.addEventListener("click", function () {
      var msg = b.parentNode.querySelector(".share-msg");
      var data = { title: document.title, url: location.href };
      if (navigator.share) { navigator.share(data).catch(function () {}); return; }
      var done = function () { if (msg) msg.textContent = "URLをコピーしました。LINEやメッセージに貼り付けてください。"; };
      if (navigator.clipboard) navigator.clipboard.writeText(data.url).then(done, function () { if (msg) msg.textContent = data.url; });
      else if (msg) msg.textContent = data.url;
    });
  });
})();

(function () {
  var t = document.querySelector(".tabs"), on = t && t.querySelector(".on");
  if (on) t.scrollLeft = on.offsetLeft - (t.clientWidth - on.clientWidth) / 2;
})();
