/* Ynklat's Newsroom — 核心基础模块：背景锁高、吸顶顶栏、深浅色同步、下拉菜单、轮播与智能返回 */
(function () {
  "use strict";

  try {
    var interLink = document.createElement("link");
    interLink.rel = "stylesheet";
    interLink.href = "https://" + ["fonts", "googleapis", "com"].join(".") + "/css2?family=Inter:wght@400&display=swap";
    document.head.appendChild(interLink);
  } catch (e) {}

  var NS = window.Newsroom = window.Newsroom || {};
  var isAndroidOrMobile = (window.innerWidth <= 900) || /Android/i.test(navigator.userAgent || "");

  function scrollToInstant(y) {
    var root = document.documentElement;
    var prev = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    window.scrollTo(0, y);
    root.style.scrollBehavior = prev;
  }

  function triggerJellyTap(el) {
    if (!el || isAndroidOrMobile) return;
    el.classList.remove("is-jelly-tap");
    void el.offsetWidth;
    el.classList.add("is-jelly-tap");
  }

  NS.isAndroidOrMobile = isAndroidOrMobile;
  NS.scrollToInstant = scrollToInstant;
  NS.triggerJellyTap = triggerJellyTap;

  /* 1. 锁定背景最大高度：允许视口变高时铺满底部消除黑条，同时防止弹起输入法键盘时压缩背景 */
  var bgLastW = window.innerWidth;
  var bgMaxH = window.innerHeight;
  function lockBgHeight() {
    bgMaxH = Math.max(bgMaxH, window.innerHeight);
    document.documentElement.style.setProperty("--bg-h", bgMaxH + "px");
  }
  lockBgHeight();
  window.addEventListener("resize", function () {
    if (window.innerWidth !== bgLastW) {
      bgLastW = window.innerWidth;
      bgMaxH = window.innerHeight;
      lockBgHeight();
    } else if (window.innerHeight > bgMaxH) {
      lockBgHeight();
    }
  });

  /* 2. 顶栏吸顶滚动磨砂态（滞回区间消除边界抖动） */
  var topBar = document.querySelector(".top");
  if (topBar) {
    var topScrolled = false;
    var syncTopBar = function () {
      var y = window.scrollY;
      if (!topScrolled && y > 14) {
        topScrolled = true;
        topBar.classList.add("is-scrolled");
      } else if (topScrolled && y < 4) {
        topScrolled = false;
        topBar.classList.remove("is-scrolled");
      }
    };
    syncTopBar();
    window.addEventListener("scroll", syncTopBar, { passive: true });
  }

  /* 3. 全站深色 / 浅色模式自动匹配系统、实时跟随与手动切换 */
  var THEME_KEY = "site-theme";
  var THEME_SYS_KEY = "site-theme-sys";
  var themeBtn = document.getElementById("theme-toggle");
  var themeMeta = document.querySelector('meta[name="theme-color"]');
  var systemDarkMq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

  function getSystemTheme() {
    return (systemDarkMq && systemDarkMq.matches) ? "dark" : "light";
  }

  var currentTheme = getSystemTheme();
  try {
    var savedTheme = localStorage.getItem(THEME_KEY);
    var savedSys = localStorage.getItem(THEME_SYS_KEY);
    if ((savedTheme === "dark" || savedTheme === "light") && savedSys === currentTheme && savedTheme !== currentTheme) {
      currentTheme = savedTheme;
    } else if (savedTheme !== null || savedSys !== null) {
      localStorage.removeItem(THEME_KEY);
      localStorage.removeItem(THEME_SYS_KEY);
    }
  } catch (e) {}

  function syncThemeBtn() {
    if (!themeBtn) return;
    var isDark = currentTheme === "dark";
    var lang = NS.getLang ? NS.getLang() : (document.documentElement.lang === "en" ? "en" : "zh");
    themeBtn.setAttribute("aria-label", isDark
      ? (lang === "en" ? "Switch to light mode" : "切换到浅色模式")
      : (lang === "en" ? "Switch to dark mode" : "切换到深色模式"));
  }
  NS.syncThemeBtn = syncThemeBtn;

  function applyTheme(theme, persist) {
    currentTheme = theme === "dark" ? "dark" : "light";
    if (currentTheme === "dark") {
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
    if (themeMeta) {
      themeMeta.setAttribute("content", currentTheme === "dark" ? "#161322" : "#f8f5fc");
    }
    var bgLayer = document.querySelector(".bg");
    if (bgLayer) bgLayer.style.background = "";
    syncThemeBtn();
    if (persist) {
      try {
        var sys = getSystemTheme();
        if (currentTheme === sys) {
          localStorage.removeItem(THEME_KEY);
          localStorage.removeItem(THEME_SYS_KEY);
        } else {
          localStorage.setItem(THEME_KEY, currentTheme);
          localStorage.setItem(THEME_SYS_KEY, sys);
        }
      } catch (e) {}
    }
  }

  var themeVeilEl = null;
  var themeVeilRaf1 = null;
  var themeVeilRaf2 = null;

  function ensureThemeVeil() {
    if (!themeVeilEl) {
      themeVeilEl = document.createElement("div");
      themeVeilEl.className = "theme-veil";
      themeVeilEl.setAttribute("aria-hidden", "true");
      document.body.appendChild(themeVeilEl);
    }
    return themeVeilEl;
  }

  function switchThemeAnimated(next, persist) {
    var fromTheme = currentTheme;
    if (next === fromTheme) {
      applyTheme(next, persist);
      return;
    }
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      applyTheme(next, persist);
      return;
    }
    var veil = ensureThemeVeil();
    if (themeVeilRaf1) window.cancelAnimationFrame(themeVeilRaf1);
    if (themeVeilRaf2) window.cancelAnimationFrame(themeVeilRaf2);
    veil.style.transition = "none";
    veil.style.background = fromTheme === "dark" ? "#14111f" : "#f7f3fc";
    veil.style.opacity = "0.92";
    applyTheme(next, persist);
    themeVeilRaf1 = window.requestAnimationFrame(function () {
      themeVeilRaf2 = window.requestAnimationFrame(function () {
        veil.style.transition = "opacity 380ms cubic-bezier(0.22, 1, 0.36, 1)";
        veil.style.opacity = "0";
      });
    });
  }

  applyTheme(currentTheme, false);

  if (systemDarkMq) {
    var onSystemThemeChange = function (e) {
      var nextSys = e.matches ? "dark" : "light";
      try {
        localStorage.removeItem(THEME_KEY);
        localStorage.removeItem(THEME_SYS_KEY);
      } catch (err) {}
      switchThemeAnimated(nextSys, false);
    };
    if (typeof systemDarkMq.addEventListener === "function") {
      systemDarkMq.addEventListener("change", onSystemThemeChange);
    } else if (typeof systemDarkMq.addListener === "function") {
      systemDarkMq.addListener(onSystemThemeChange);
    }
  }

  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      triggerJellyTap(themeBtn);
      switchThemeAnimated(currentTheme === "dark" ? "light" : "dark", true);
    });
  }

  /* 4. 兜底恢复：防止安卓微信切换系统深浅色重建 WebView 把内页刷回主页 */
  var LAST_ROUTE_KEY = "site-last-route";
  var RESTORE_SCROLL_KEY = "site-restore-scroll";
  function saveLastRoute() {
    try {
      var path = window.location.pathname + window.location.search + window.location.hash;
      localStorage.setItem(LAST_ROUTE_KEY, JSON.stringify({
        path: path,
        sys: getSystemTheme(),
        scrollY: Math.round(window.scrollY || 0),
        ts: Date.now()
      }));
    } catch (e) {}
  }
  saveLastRoute();
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) saveLastRoute();
  });
  window.addEventListener("pagehide", saveLastRoute);
  document.querySelectorAll('a[href="index.html"], a.brand').forEach(function (a) {
    a.addEventListener("click", function () {
      try { localStorage.removeItem(LAST_ROUTE_KEY); } catch (e) {}
    });
  });

  var hubHomeLink = document.getElementById("hub-home");
  if (hubHomeLink) {
    var h = location.hostname;
    var isLocal = h === "localhost"
      || h === "127.0.0.1"
      || /^192\.168\./.test(h)
      || /^10\./.test(h)
      || /^172\.(1[6-9]|2\d|3[01])\./.test(h);
    hubHomeLink.href = isLocal ? "/ynklat.github.io/index.html" : "/";
    hubHomeLink.addEventListener("click", function () {
      try { localStorage.removeItem(LAST_ROUTE_KEY); } catch (e) {}
    });
  }
  try {
    var restoredY = sessionStorage.getItem(RESTORE_SCROLL_KEY);
    if (restoredY !== null) {
      sessionStorage.removeItem(RESTORE_SCROLL_KEY);
      var ry = parseInt(restoredY, 10);
      if (isFinite(ry) && ry > 0) {
        window.requestAnimationFrame(function () { scrollToInstant(ry); });
      }
    }
  } catch (e) {}

  /* 5. 顶栏下拉菜单（互斥展开 + 滑动/滚动/Esc 自动收起） */
  var dropdowns = Array.prototype.slice.call(document.querySelectorAll(".nav-dropdown"));
  function closeAllDropdowns() {
    dropdowns.forEach(function (dd) {
      if (dd.classList.contains("open")) {
        dd.classList.remove("open");
        var trigger = dd.querySelector(".nav-trigger");
        if (trigger) trigger.setAttribute("aria-expanded", "false");
      }
    });
  }
  function hasOpenDropdown() {
    return dropdowns.some(function (dd) { return dd.classList.contains("open"); });
  }

  dropdowns.forEach(function (dd) {
    var btn = dd.querySelector(".nav-trigger");
    if (!btn) return;
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      triggerJellyTap(btn);
      var willOpen = !dd.classList.contains("open");
      closeAllDropdowns();
      if (willOpen) {
        dd.classList.add("open");
        btn.setAttribute("aria-expanded", "true");
      }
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

  window.addEventListener("scroll", function () {
    if (hasOpenDropdown()) closeAllDropdowns();
  }, { passive: true });

  window.addEventListener("wheel", function () {
    if (hasOpenDropdown()) closeAllDropdowns();
  }, { passive: true });

  var ddTouchStartX = 0;
  var ddTouchStartY = 0;
  var ddTouchTracking = false;
  document.addEventListener("touchstart", function (e) {
    if (!hasOpenDropdown() || !e.touches || !e.touches.length) {
      ddTouchTracking = false;
      return;
    }
    ddTouchStartX = e.touches[0].clientX;
    ddTouchStartY = e.touches[0].clientY;
    ddTouchTracking = true;
  }, { passive: true });

  document.addEventListener("touchmove", function (e) {
    if (!ddTouchTracking || !hasOpenDropdown() || !e.touches || !e.touches.length) return;
    var dx = Math.abs(e.touches[0].clientX - ddTouchStartX);
    var dy = Math.abs(e.touches[0].clientY - ddTouchStartY);
    if (dx > 6 || dy > 6) {
      ddTouchTracking = false;
      closeAllDropdowns();
    }
  }, { passive: true });

  window.addEventListener("resize", function () {
    if (hasOpenDropdown()) closeAllDropdowns();
  });

  /* 6. 主页轮播句子自动向上渐变翻滚 */
  var rotatorPaused = false;
  NS.setRotatorPaused = function (paused) { rotatorPaused = !!paused; };

  var rotator = document.querySelector(".hero-rotator");
  if (rotator) {
    var items = Array.prototype.slice.call(rotator.querySelectorAll(".rotator-item"));
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (items.length > 1 && !reduced) {
      var current = 0;
      var timer = null;
      var step = function () {
        if (rotatorPaused) return;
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
      var start = function () { if (!timer) timer = window.setInterval(step, 3200); };
      var stop = function () { if (timer) { window.clearInterval(timer); timer = null; } };
      document.addEventListener("visibilitychange", function () {
        if (document.hidden) stop();
        else start();
      });
      start();
    }
  }

  /* 7. 智能返回链接：从哪个列表点进文章，左上角就返回到哪里 */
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
    NS.refreshBackLink = function () {
      var info = FROM_MAP[sourceKey] || FROM_MAP.posts;
      var lang = NS.getLang ? NS.getLang() : "zh";
      backLink.setAttribute("href", info.href);
      backLink.textContent = lang === "en" ? info.en : info.zh;
    };
    NS.refreshBackLink();
  }

  /* 8. 注册轻量 Service Worker 以支持浏览器 PWA 安装到桌面 */
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch(function () {});
    });
  }
})();
