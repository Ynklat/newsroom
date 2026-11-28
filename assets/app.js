/* Ynklat's Newsroom — 顶栏栏目下拉、中英文切换、主页轮播与文章搜索 */
(function () {
  "use strict";

  /* 1. 全站中英文实时切换与偏好记忆 */
  var LANG_KEY = "site-lang";
  var I18N = {
    zh: {
      "nav.all": "全部",
      "nav.home": "主页",
      "nav.diary": "日记",
      "nav.srs": "SRS",
      "nav.posts": "全部文章",
      "nav.about": "关于",
      "home.title": "感受，<br>至关重要。",
      "home.rot1": "永远不会放弃你",
      "home.rot2": "永远不会辜负你",
      "home.rot3": "永远不会抛弃你",
      "home.lead": "不设目的地去触碰，意外才有无限可能…",
      "posts.title": "全部文章",
      "posts.lead": "按时间整理的所有记录，也可以点击右侧图标搜索。",
      "posts.searchPlaceholder": "搜索文章…",
      "posts.empty": "没有找到匹配的文章，换个关键词试试。",
      "srs.lead": "整理与记录 SRS 相关的笔记、资料与想法。",
      "srs.ready": "栏目已就绪",
      "srs.emptyTitle": "这里还没有内容",
      "srs.emptyBody": "后续写的 SRS 相关笔记、卡片或文档都可以直接放到这个栏目里，版式和首页的磨砂卡片保持一致。",
      "srs.section": "SRS 栏目",
      "diary.title": "日记",
      "diary.lead": "记下日常里的碎碎念、心情与慢下来的瞬间。",
      "diary.ready": "栏目已就绪",
      "diary.emptyTitle": "等待第一篇日记",
      "diary.emptyBody": "之后写下的日常随笔和生活记录都会放在这里，并同步收录进「全部文章」。",
      "diary.section": "日记栏目",
      "about.meta": "关于我，以及这个站点",
      "about.title": "关于我",
      "about.p1": "我，一个孤独的美食哲学心理学堪舆学社会学爱好者？一个术后跨女？一个没有情绪价值的干尸？Whatever～It's up to you～",
      "about.p1Love": "总之，我爱你！！！",
      "about.h2Site": "关于这个站点",
      "about.p2": "本来我只是想写点帖子什么的，但是我发现了好玩的东西，于是我就把“更有趣”带了进来。",
      "about.h2Contact": "联系方式",
      "about.emailLabel": "邮箱：",
      "about.quote": "想说的？想问的？客官这里请",
      "title.home": "Ynklat's Newsroom",
      "title.posts": "全部文章 · Ynklat's Newsroom",
      "title.diary": "日记 · Ynklat's Newsroom",
      "title.srs": "SRS · Ynklat's Newsroom",
      "title.about": "关于 · Ynklat's Newsroom"
    },
    en: {
      "nav.all": "Menu",
      "nav.home": "Home",
      "nav.diary": "Diary",
      "nav.srs": "SRS",
      "nav.posts": "All Posts",
      "nav.about": "About",
      "home.title": "Feeling,<br>matters most.",
      "home.rot1": "Never gonna give you up",
      "home.rot2": "Never gonna let you down",
      "home.rot3": "Never gonna run around and desert you",
      "home.lead": "Reach out without a destination, and the unexpected holds endless possibilities…",
      "posts.title": "All Posts",
      "posts.lead": "Everything written so far — tap the search icon on the right to filter.",
      "posts.searchPlaceholder": "Search posts…",
      "posts.empty": "No matching posts found. Try another keyword.",
      "srs.lead": "Notes, references, and thoughts around SRS.",
      "srs.ready": "Ready",
      "srs.emptyTitle": "Nothing here yet",
      "srs.emptyBody": "Future SRS notes, cards, and documents will live here in the same soft frosted-card style.",
      "srs.section": "SRS",
      "diary.title": "Diary",
      "diary.lead": "Everyday notes, passing moods, and quiet little moments.",
      "diary.ready": "Ready",
      "diary.emptyTitle": "Awaiting the first entry",
      "diary.emptyBody": "Future everyday notes and personal entries will live here and also appear in All Posts.",
      "diary.section": "Diary",
      "about.meta": "About me & this space",
      "about.title": "About me",
      "about.p1": "Me — a lonely enthusiast of food, philosophy, psychology, feng shui, and sociology? A post-op trans woman? A dried-up husk with zero emotional value? Whatever~ It's up to you~",
      "about.p1Love": "Anyway, I love you!!!",
      "about.h2Site": "About this site",
      "about.p2": "At first I just wanted to write a few posts, then I stumbled upon fun things — so I brought \"even more fun\" right in.",
      "about.h2Contact": "Contact",
      "about.emailLabel": "Email: ",
      "about.quote": "Got something to say or ask? Right this way.",
      "title.home": "Ynklat's Newsroom",
      "title.posts": "All Posts · Ynklat's Newsroom",
      "title.diary": "Diary · Ynklat's Newsroom",
      "title.srs": "SRS · Ynklat's Newsroom",
      "title.about": "About · Ynklat's Newsroom"
    }
  };

  var currentLang = "zh";
  try {
    var savedLang = localStorage.getItem(LANG_KEY);
    if (savedLang === "en" || savedLang === "zh") {
      currentLang = savedLang;
    }
  } catch (e) {}

  var langBtn = document.getElementById("lang-toggle");
  var countEl = document.getElementById("result-count");
  var wordCountEl = document.getElementById("word-count");
  var wordSepEl = document.querySelector(".posts-meta-sep");

  function updateCounters(shown, filtered) {
    if (countEl) {
      if (currentLang === "en") {
        countEl.textContent = filtered
          ? "Found " + shown
          : shown + (shown === 1 ? " post" : " posts");
      } else {
        countEl.textContent = filtered
          ? "找到 " + shown + " 篇"
          : "共 " + shown + " 篇";
      }
    }
    if (wordCountEl) {
      var words = wordCountEl.getAttribute("data-words");
      if (words === null) {
        var m = (wordCountEl.textContent || "").match(/[\d,]+/);
        words = m ? m[0] : "0";
        wordCountEl.setAttribute("data-words", words);
      }
      wordCountEl.textContent = currentLang === "en"
        ? words + " words"
        : "共 " + words + " 字";
      wordCountEl.hidden = !!filtered;
    }
    if (wordSepEl) {
      wordSepEl.hidden = !!filtered;
    }
  }

  function applyLang(lang) {
    currentLang = lang === "en" ? "en" : "zh";
    var dict = I18N[currentLang];
    document.documentElement.lang = currentLang === "en" ? "en" : "zh-CN";

    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      var key = el.getAttribute("data-i18n");
      if (dict[key] !== undefined) el.textContent = dict[key];
    });
    document.querySelectorAll("[data-i18n-html]").forEach(function (el) {
      var key = el.getAttribute("data-i18n-html");
      if (dict[key] !== undefined) el.innerHTML = dict[key];
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach(function (el) {
      var key = el.getAttribute("data-i18n-placeholder");
      if (dict[key] !== undefined) el.setAttribute("placeholder", dict[key]);
    });

    var pageKey = document.body.getAttribute("data-page");
    if (pageKey && dict["title." + pageKey]) {
      document.title = dict["title." + pageKey];
    }

    if (langBtn) {
      langBtn.textContent = currentLang === "en" ? "中" : "EN";
      langBtn.setAttribute("aria-label", currentLang === "en" ? "切换到中文" : "Switch to English");
    }

    if (typeof window.__refreshPostCounts === "function") {
      window.__refreshPostCounts();
    } else {
      updateCounters(0, false);
    }

    if (typeof window.__refreshBackLink === "function") {
      window.__refreshBackLink();
    }

    try {
      localStorage.setItem(LANG_KEY, currentLang);
    } catch (e) {}
  }

  if (langBtn) {
    langBtn.addEventListener("click", function () {
      applyLang(currentLang === "zh" ? "en" : "zh");
    });
  }

  /* 2. 顶栏「全部」栏目下拉菜单 */
  var dropdowns = Array.prototype.slice.call(document.querySelectorAll(".nav-dropdown"));
  dropdowns.forEach(function (dd) {
    var btn = dd.querySelector(".nav-trigger");
    if (!btn) return;
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      var isOpen = dd.classList.toggle("open");
      btn.setAttribute("aria-expanded", isOpen ? "true" : "false");
    });
  });

  document.addEventListener("click", function (e) {
    dropdowns.forEach(function (dd) {
      if (!dd.contains(e.target) && dd.classList.contains("open")) {
        dd.classList.remove("open");
        var btn = dd.querySelector(".nav-trigger");
        if (btn) btn.setAttribute("aria-expanded", "false");
      }
    });
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      dropdowns.forEach(function (dd) {
        if (dd.classList.contains("open")) {
          dd.classList.remove("open");
          var btn = dd.querySelector(".nav-trigger");
          if (btn) {
            btn.setAttribute("aria-expanded", "false");
            btn.focus();
          }
        }
      });
    }
  });

  /* 3. 「全部文章」圆形搜索按钮展开/收起 */
  var searchBox = document.querySelector(".search-expand");
  if (searchBox) {
    var searchBtn = searchBox.querySelector(".search-icon-btn");
    var searchField = searchBox.querySelector("input");
    if (searchBtn && searchField) {
      searchBtn.addEventListener("click", function () {
        if (!searchBox.classList.contains("open")) {
          searchBox.classList.add("open");
          searchBtn.setAttribute("aria-expanded", "true");
          searchField.focus();
        } else if (!searchField.value.trim()) {
          searchBox.classList.remove("open");
          searchBtn.setAttribute("aria-expanded", "false");
        } else {
          searchField.focus();
        }
      });
      searchField.addEventListener("blur", function () {
        if (!searchField.value.trim()) {
          searchBox.classList.remove("open");
          searchBtn.setAttribute("aria-expanded", "false");
        }
      });
      searchField.addEventListener("keydown", function (e) {
        if (e.key === "Escape") {
          searchField.value = "";
          searchField.dispatchEvent(new Event("input"));
          searchBox.classList.remove("open");
          searchBtn.setAttribute("aria-expanded", "false");
          searchBtn.focus();
        }
      });
    }
  }

  /* 4. 主页轮播句子自动向上渐变翻滚 */
  var rotator = document.querySelector(".hero-rotator");
  if (rotator) {
    var items = Array.prototype.slice.call(rotator.querySelectorAll(".rotator-item"));
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (items.length > 1 && !reduced) {
      var current = 0;
      var timer = null;
      var step = function () {
        var prev = items[current];
        var nextIdx = (current + 1) % items.length;
        var next = items[nextIdx];

        next.classList.remove("is-exit", "is-reset");
        void next.offsetWidth;
        prev.classList.remove("is-active");
        prev.classList.add("is-exit");
        next.classList.add("is-active");

        window.setTimeout(function () {
          prev.classList.remove("is-exit");
          prev.classList.add("is-reset");
        }, 900);

        current = nextIdx;
      };
      var start = function () {
        if (!timer) timer = window.setInterval(step, 3200);
      };
      var stop = function () {
        if (timer) {
          window.clearInterval(timer);
          timer = null;
        }
      };
      document.addEventListener("visibilitychange", function () {
        if (document.hidden) stop();
        else start();
      });
      start();
    }
  }

  /* 4.5 智能返回链接：从哪个列表点进文章，左上角就返回到哪里 */
  var FROM_KEY = "post-from";
  var FROM_MAP = {
    posts: { href: "posts.html", zh: "← 返回全部文章", en: "← Back to All Posts" },
    diary: { href: "diary.html", zh: "← 返回日记", en: "← Back to Diary" },
    srs: { href: "srs.html", zh: "← 返回 SRS", en: "← Back to SRS" }
  };
  var currentPage = document.body.getAttribute("data-page");
  if (currentPage && FROM_MAP[currentPage]) {
    document.querySelectorAll("a.card").forEach(function (card) {
      card.addEventListener("click", function () {
        try { sessionStorage.setItem(FROM_KEY, currentPage); } catch (e) {}
      });
    });
  }
  var backLink = document.querySelector(".back-link");
  if (backLink) {
    var sourceKey = "posts";
    var ref = document.referrer || "";
    if (/\/diary\.html(?:[?#]|$)/.test(ref)) sourceKey = "diary";
    else if (/\/srs\.html(?:[?#]|$)/.test(ref)) sourceKey = "srs";
    else if (/\/posts\.html(?:[?#]|$)/.test(ref)) sourceKey = "posts";
    else {
      try {
        var savedFrom = sessionStorage.getItem(FROM_KEY);
        if (savedFrom && FROM_MAP[savedFrom]) sourceKey = savedFrom;
      } catch (e) {}
    }
    window.__refreshBackLink = function () {
      var info = FROM_MAP[sourceKey] || FROM_MAP.posts;
      backLink.setAttribute("href", info.href);
      backLink.textContent = currentLang === "en" ? info.en : info.zh;
    };
    window.__refreshBackLink();
  }

  /* 5. 文章搜索与滚动恢复 */
  var grid = document.getElementById("post-grid");
  if (!grid) {
    applyLang(currentLang);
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

    var filtered = query !== "" || activeTag !== "all";
    updateCounters(shown, filtered);

    if (empty) {
      empty.hidden = !(shown === 0 && filtered);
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

  window.__refreshPostCounts = applyFilter;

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

  applyLang(currentLang);

  function restoreScroll() {
    if (!shouldRestore) return;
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
    if (!isFinite(y)) return;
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
