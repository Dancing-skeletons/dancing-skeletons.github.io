// PDF export mode: activated by appending ?pdf=1 to the song URL.
// Used offline by make_pdfs.js to render each song page to a single A4 page
// in two columns. Normal screen viewing and normal printing are unaffected.
(function () {
  "use strict";
  if (!/[?&]pdf=1\b/.test(location.search)) return;

  // A4 at 96dpi, minus 10mm margins on each side (~37.8px)
  var PAGE_W = 794 - 76;
  var PAGE_H = 1123 - 76;
  var MAX_CHORD_SIZE = 0.6; // cap diagram size so ~4 fit per column

  function ready(fn) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn);
    } else {
      fn();
    }
  }

  ready(function () {
    document.body.classList.add("pdf-mode");

    // Cap chord diagram size (uke-chord re-renders on attribute change)
    document.querySelectorAll("uke-chord").forEach(function (c) {
      var s = parseFloat(c.getAttribute("size") || "1");
      if (!isNaN(s)) c.setAttribute("size", String(Math.min(s, MAX_CHORD_SIZE)));
    });

    // Wait for verovio scores to be rendered, then scale to one page
    var tries = 0;
    function fit() {
      var content = document.getElementById("content");
      if (!content) return;
      var pending = document.querySelectorAll(".verovio-block:not(:has(svg))").length;
      if (pending > 0 && tries < 100) {
        tries++;
        setTimeout(fit, 100);
        return;
      }
      var h = content.scrollHeight;
      var w = content.scrollWidth;
      if (h > 0 && w > 0) {
        var scale = Math.min(1, PAGE_H / h, PAGE_W / w);
        // zoom (not transform) so print pagination accounts for the scale
        content.style.zoom = scale;
      }
    }
    fit();
  });
})();
