/* 줄여줘 공통: 공유 버튼, 탭 위치 */
(function () {
  "use strict";
  var on = document.querySelector(".tabs a.on");
  if (on) { var t = on.parentNode; t.scrollLeft = on.offsetLeft - (t.clientWidth - on.offsetWidth) / 2; }
  document.querySelectorAll("[data-share]").forEach(function (b) {
    b.addEventListener("click", function () {
      var msg = b.parentNode.querySelector(".share-msg"), d = { title: document.title, url: location.href.split(/[?#]/)[0] };
      if (navigator.share && matchMedia("(pointer:coarse)").matches) { navigator.share(d).catch(function () {}); return; }
      (navigator.clipboard ? navigator.clipboard.writeText(d.url) : Promise.reject()).then(function () {
        if (msg) msg.textContent = "주소를 복사했어요";
      }, function () { if (msg) msg.textContent = d.url; });
    });
  });
})();
