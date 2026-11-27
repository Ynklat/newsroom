/* Ynklat 的博客 — 主题切换、文章筛选、阅读进度 */
(function () {
  "use strict";

  var root = document.documentElement;

  /* ---------- 深色 / 浅色主题 ---------- */
  var toggle = document.getElementById("theme-toggle");
  var media = window.matchMedia("(prefers-color-scheme: dark)");

  function resolvedTheme() {
    return root.dataset.theme || (media.matches ? "dark" : "light");
  }

  function syncThemeMeta() {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute("content", resolvedTheme() === "dark" ? "#0a0b10" : "#f7f5f0");
    }
  }

  if (toggle) {
    toggle.addEventListener("click", function () {
      var next = resolvedTheme() === "dark" ? "light" : "dark";
      root.dataset.theme = next;
      try {
        localStorage.setItem("theme", next);
      } catch (e) {}
      syncThemeMeta();
    });
  }

  if (media.addEventListener) {
    media.addEventListener("change", syncThemeMeta);
  }
  syncThemeMeta();

  /* ---------- 页头滚动阴影 ---------- */
  var header = document.getElementById("site-header");

  function onScroll() {
    if (header) {
      header.classList.toggle("is-scrolled", window.scrollY > 6);
    }
  }

  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* ---------- 文章阅读进度 ---------- */
  var bar = document.getElementById("progress");

  if (bar && document.querySelector(".post-body")) {
    bar.style.display = "block";

    var updateProgress = function () {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var ratio = max > 0 ? window.scrollY / max : 0;
      bar.style.width = Math.min(100, Math.max(0, ratio * 100)) + "%";
    };

    updateProgress();
    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress);
  }

  /* ---------- 首页：标签筛选 + 搜索 ---------- */
  var grid = document.getElementById("post-grid");

  if (grid) {
    var cards = Array.prototype.slice.call(grid.querySelectorAll(".post-card"));
    var chips = Array.prototype.slice.call(document.querySelectorAll(".chip[data-tag]"));
    var input = document.getElementById("search-input");
    var countEl = document.getElementById("result-count");
    var empty = document.getElementById("empty-state");

    var activeTag = "all";
    var initialTag = new URLSearchParams(window.location.search).get("tag");
    if (initialTag) {
      activeTag = initialTag;
    }

    function lower(value) {
      return (value || "").toLowerCase();
    }

    function applyFilter() {
      var query = lower(input ? input.value.trim() : "");
      var shown = 0;

      cards.forEach(function (card) {
        var tags = (card.getAttribute("data-tags") || "").split(",");
        var matchesTag = activeTag === "all" || tags.indexOf(activeTag) !== -1;
        var haystack = lower(card.getAttribute("data-search"));
        var matchesQuery = !query || haystack.indexOf(query) !== -1;
        var visible = matchesTag && matchesQuery;

        card.hidden = !visible;
        if (visible) {
          shown += 1;
        }
      });

      chips.forEach(function (chip) {
        var on = chip.getAttribute("data-tag") === activeTag;
        chip.classList.toggle("is-active", on);
        if (on) {
          chip.setAttribute("aria-pressed", "true");
        } else {
          chip.removeAttribute("aria-pressed");
        }
      });

      if (countEl) {
        var filtered = query !== "" || activeTag !== "all";
        countEl.textContent = filtered
          ? "找到 " + shown + " 篇文章"
          : "共 " + shown + " 篇文章";
      }

      if (empty) {
        empty.hidden = shown !== 0;
      }

      var url = new URL(window.location.href);
      if (activeTag === "all") {
        url.searchParams.delete("tag");
      } else {
        url.searchParams.set("tag", activeTag);
      }
      try {
        window.history.replaceState(null, "", url);
      } catch (e) {}
    }

    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        activeTag = chip.getAttribute("data-tag");
        applyFilter();
      });
    });

    if (input) {
      input.addEventListener("input", applyFilter);
      input.addEventListener("search", applyFilter);
    }

    applyFilter();
  }
})();
