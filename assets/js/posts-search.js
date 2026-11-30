/* Ynklat's Newsroom — 全部文章页搜索展开、标签筛选与返回滚动恢复（仅 posts.html 加载） */
(function () {
  "use strict";

  var NS = window.Newsroom = window.Newsroom || {};
  var scrollToInstant = NS.scrollToInstant || function (y) { window.scrollTo(0, y); };

  /* 1. 圆形搜索按钮展开/收起（配合滚动锁消除手机端收起键盘抖动） */
  var searchBox = document.querySelector(".search-expand");
  if (searchBox) {
    var searchBtn = searchBox.querySelector(".search-icon-btn");
    var searchField = searchBox.querySelector("input");
    var searchOpenScrollY = 0;
    var searchUserScrolled = false;
    var searchLockActive = false;

    var focusSearchQuietly = function () {
      try { searchField.focus({ preventScroll: true }); } catch (e) { searchField.focus(); }
    };
    var markUserScrolled = function () {
      if (searchLockActive) searchUserScrolled = true;
    };
    window.addEventListener("wheel", markUserScrolled, { passive: true });
    document.addEventListener("touchmove", markUserScrolled, { passive: true });

    var restoreSearchScroll = function () {
      if (searchLockActive && !searchUserScrolled && Math.abs(window.scrollY - searchOpenScrollY) > 1) {
        scrollToInstant(searchOpenScrollY);
      }
    };
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", restoreSearchScroll);
    }

    if (searchBtn && searchField) {
      searchBtn.addEventListener("pointerdown", function (e) {
        if (searchBox.classList.contains("open") && !searchField.value.trim()) {
          e.preventDefault();
        }
      });
      searchBtn.addEventListener("click", function () {
        if (!searchBox.classList.contains("open")) {
          searchOpenScrollY = window.scrollY;
          searchUserScrolled = false;
          searchLockActive = true;
          searchBox.classList.add("open");
          searchBtn.setAttribute("aria-expanded", "true");
          focusSearchQuietly();
          window.requestAnimationFrame(restoreSearchScroll);
        } else if (!searchField.value.trim()) {
          searchBox.classList.remove("open");
          searchBtn.setAttribute("aria-expanded", "false");
          searchField.blur();
        } else {
          focusSearchQuietly();
        }
      });
      searchField.addEventListener("blur", function () {
        if (!searchField.value.trim()) {
          searchBox.classList.remove("open");
          searchBtn.setAttribute("aria-expanded", "false");
        }
        window.setTimeout(function () {
          restoreSearchScroll();
          searchLockActive = false;
        }, 120);
      });
      searchField.addEventListener("keydown", function (e) {
        if (e.key === "Escape") {
          searchField.value = "";
          searchField.dispatchEvent(new Event("input"));
          searchBox.classList.remove("open");
          searchBtn.setAttribute("aria-expanded", "false");
          searchField.blur();
        }
      });
    }
  }

  /* 2. 文章卡片过滤与滚动恢复 */
  var grid = document.getElementById("post-grid");
  if (!grid) return;

  var SCROLL_KEY = "home-scroll";
  var QUERY_KEY = "home-query";
  var RETURN_KEY = "home-return";
  var navEntry = performance.getEntriesByType ? performance.getEntriesByType("navigation")[0] : null;
  var isBack = !!(navEntry && navEntry.type === "back_forward");
  if (!isBack && performance.navigation && performance.navigation.type === 2) {
    isBack = true;
  }
  var shouldRestore = isBack;
  try {
    if (sessionStorage.getItem(RETURN_KEY) === "1") shouldRestore = true;
  } catch (e) {}

  var cards = Array.prototype.slice.call(grid.querySelectorAll(".card"));
  var chips = Array.prototype.slice.call(document.querySelectorAll(".chip[data-tag]"));
  var input = document.getElementById("search-input");
  var empty = document.getElementById("empty-state");

  var activeTag = new URLSearchParams(window.location.search).get("tag") || "all";

  if (shouldRestore && input) {
    try {
      var savedQuery = sessionStorage.getItem(QUERY_KEY);
      if (savedQuery !== null) input.value = savedQuery;
    } catch (e) {}
  }

  function lower(value) { return (value || "").toLowerCase(); }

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
      if (visible) shown += 1;
    });

    chips.forEach(function (chip) {
      var on = chip.getAttribute("data-tag") === activeTag;
      chip.classList.toggle("on", on);
      if (on) chip.setAttribute("aria-pressed", "true");
      else chip.removeAttribute("aria-pressed");
    });

    var filtered = query !== "" || activeTag !== "all";
    if (NS.updateCounters) NS.updateCounters(shown, filtered);
    if (empty) empty.hidden = !(shown === 0 && filtered);

    var url = new URL(window.location.href);
    if (activeTag === "all") url.searchParams.delete("tag");
    else url.searchParams.set("tag", activeTag);
    try { window.history.replaceState(null, "", url); } catch (e) {}
  }

  NS.refreshPostCounts = applyFilter;

  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      activeTag = chip.getAttribute("data-tag");
      applyFilter();
    });
  });

  /* 点击文章卡片前的标签直接跳转到对应分类栏目页 */
  var TAG_ROUTE_MAP = {
    srs: "srs.html",
    "日记": "diary.html",
    diary: "diary.html"
  };
  grid.querySelectorAll(".card-head .tag").forEach(function (tagEl) {
    var tagText = (tagEl.textContent || "").trim();
    if (!tagText) return;
    tagEl.setAttribute("role", "link");
    tagEl.setAttribute("tabindex", "0");
    var goCategory = function (e) {
      e.preventDefault();
      e.stopPropagation();
      var target = TAG_ROUTE_MAP[tagText.toLowerCase()] || TAG_ROUTE_MAP[tagText];
      if (target) {
        window.location.href = target;
      } else {
        activeTag = tagText;
        applyFilter();
      }
    };
    tagEl.addEventListener("click", goCategory);
    tagEl.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") goCategory(e);
    });
  });

  if (input) {
    input.addEventListener("input", applyFilter);
    input.addEventListener("search", applyFilter);
  }

  if (NS.applyLang && NS.getLang) {
    NS.applyLang(NS.getLang());
  } else {
    applyFilter();
  }

  function restoreScroll() {
    if (!shouldRestore) return;
    var saved;
    try { saved = sessionStorage.getItem(SCROLL_KEY); } catch (e) { return; }
    if (saved === null) {
      try { sessionStorage.removeItem(RETURN_KEY); } catch (e) {}
      return;
    }
    var y = parseInt(saved, 10);
    if (!isFinite(y)) return;
    scrollToInstant(y);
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
