/* Ynklat 的博客 — 首页标签筛选与搜索 */
(function () {
  "use strict";

  var grid = document.getElementById("post-grid");
  if (!grid) {
    return;
  }

  var SCROLL_KEY = "home-scroll";
  var QUERY_KEY = "home-query";
  var RETURN_KEY = "home-return";
  var navEntry = performance.getEntriesByType
    ? performance.getEntriesByType("navigation")[0]
    : null;
  var isBack = !!(navEntry && navEntry.type === "back_forward");
  if (!isBack && performance.navigation && performance.navigation.type === 2) {
    isBack = true;
  }
  var shouldRestore = isBack;
  try {
    if (sessionStorage.getItem(RETURN_KEY) === "1") {
      shouldRestore = true;
    }
  } catch (e) {}

  var cards = Array.prototype.slice.call(grid.querySelectorAll(".card"));
  var chips = Array.prototype.slice.call(document.querySelectorAll(".chip[data-tag]"));
  var input = document.getElementById("search-input");
  var countEl = document.getElementById("result-count");
  var empty = document.getElementById("empty-state");

  var activeTag = "all";
  var initialTag = new URLSearchParams(window.location.search).get("tag");
  if (initialTag) {
    activeTag = initialTag;
  }

  if (shouldRestore && input) {
    try {
      var savedQuery = sessionStorage.getItem(QUERY_KEY);
      if (savedQuery !== null) {
        input.value = savedQuery;
      }
    } catch (e) {}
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
      chip.classList.toggle("on", on);
      if (on) {
        chip.setAttribute("aria-pressed", "true");
      } else {
        chip.removeAttribute("aria-pressed");
      }
    });

    if (countEl) {
      var filtered = query !== "" || activeTag !== "all";
      countEl.textContent = filtered
        ? "找到 " + shown + " 篇"
        : "共 " + shown + " 篇";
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

  function restoreScroll() {
    if (!shouldRestore) {
      return;
    }
    var saved;
    try {
      saved = sessionStorage.getItem(SCROLL_KEY);
    } catch (e) {
      return;
    }
    if (saved === null) {
      try { sessionStorage.removeItem(RETURN_KEY); } catch (e) {}
      return;
    }
    var y = parseInt(saved, 10);
    if (!isFinite(y)) {
      return;
    }
    var root = document.documentElement;
    var previous = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    window.scrollTo(0, y);
    root.style.scrollBehavior = previous;
    try { sessionStorage.removeItem(RETURN_KEY); } catch (e) {}
  }

  if (shouldRestore) {
    window.requestAnimationFrame(restoreScroll);
    window.addEventListener("load", restoreScroll, { once: true });
  }

  window.addEventListener("pageshow", function (event) {
    if (event.persisted) {
      try { sessionStorage.removeItem(RETURN_KEY); } catch (e) {}
    }
  });

  window.addEventListener("pagehide", function () {
    try {
      sessionStorage.setItem(RETURN_KEY, "1");
      sessionStorage.setItem(SCROLL_KEY, String(window.scrollY));
      sessionStorage.setItem(QUERY_KEY, input ? input.value : "");
    } catch (e) {}
  });
})();
