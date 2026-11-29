/* Ynklat's Newsroom — 中英文实时翻译与按需懒加载粒子动效入口 */
(function () {
  "use strict";

  var NS = window.Newsroom = window.Newsroom || {};
  var LANG_KEY = "site-lang";

  var I18N = {
    zh: {
      "nav.all": "全部",
      "nav.home": "主页",
      "nav.diary": "日记",
      "nav.srs": "SRS",
      "nav.posts": "全部文章",
      "nav.about": "关于",
      "nav.more": "更多",
      "nav.langSwitch": "English",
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
      "about.githubLabel": "GitHub：",
      "about.emailLabel": "邮箱：",
      "about.quote": "想说的？想问的？我等你！",
      "card.readMore": "阅读全文 →",
      "post.prev": "← 上一篇",
      "post.next": "下一篇 →",
      "title.home": "Ynklat's Newsroom",
      "title.posts": "全部文章 · Ynklat's Newsroom",
      "title.diary": "日记 · Ynklat's Newsroom",
      "title.srs": "SRS · Ynklat's Newsroom",
      "title.about": "关于 · Ynklat's Newsroom"
    },
    en: {
      "nav.all": "All",
      "nav.home": "Home",
      "nav.diary": "Diary",
      "nav.srs": "SRS",
      "nav.posts": "All Posts",
      "nav.about": "About",
      "nav.more": "More",
      "nav.langSwitch": "中文",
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
      "about.githubLabel": "GitHub: ",
      "about.emailLabel": "Email: ",
      "about.quote": "Got something to say or ask? I'm waiting for you!",
      "card.readMore": "Read more →",
      "post.prev": "← Previous",
      "post.next": "Next →",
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
    document.querySelectorAll("[data-read-min]").forEach(function (el) {
      var mins = el.getAttribute("data-read-min");
      var style = el.getAttribute("data-read-style");
      if (currentLang === "en") {
        el.textContent = mins + " min read";
      } else {
        el.textContent = style === "meta" ? "约 " + mins + " 分钟" : "约 " + mins + " 分钟阅读";
      }
    });

    var EN_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    document.querySelectorAll(".post-meta time[datetime]").forEach(function (el) {
      var iso = el.getAttribute("datetime") || "";
      var m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (!m) return;
      var y = parseInt(m[1], 10);
      var mo = parseInt(m[2], 10);
      var d = parseInt(m[3], 10);
      el.textContent = currentLang === "en"
        ? EN_MONTHS[mo - 1] + " " + d + ", " + y
        : y + " 年 " + mo + " 月 " + d + " 日";
    });

    var pageKey = document.body.getAttribute("data-page");
    if (pageKey && dict["title." + pageKey]) {
      document.title = dict["title." + pageKey];
    }

    if (langBtn) {
      var orbLang = langBtn.querySelector(".nav-orb-lang");
      var nextTxt = currentLang === "en" ? "中" : "EN";
      if (orbLang) {
        if (orbLang.textContent !== nextTxt) {
          orbLang.textContent = nextTxt;
          orbLang.classList.remove("is-flipping");
          void orbLang.offsetWidth;
          orbLang.classList.add("is-flipping");
        }
      } else {
        langBtn.textContent = nextTxt;
      }
      langBtn.setAttribute("aria-label", currentLang === "en" ? "切换到中文" : "Switch to English");
    }

    if (NS.syncThemeBtn) NS.syncThemeBtn();
    if (NS.refreshPostCounts) NS.refreshPostCounts();
    else updateCounters(0, false);
    if (NS.refreshBackLink) NS.refreshBackLink();

    try { localStorage.setItem(LANG_KEY, currentLang); } catch (e) {}
  }

  NS.getLang = function () { return currentLang; };
  NS.applyLang = applyLang;
  NS.updateCounters = updateCounters;

  /* 按需懒加载粒子切换引擎：未点击语言按钮时不下载、不解析重型 Canvas 采样代码 */
  var morphLoading = false;
  var pendingLang = null;

  function loadAndSwitchLang(nextLang) {
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      applyLang(nextLang);
      return;
    }
    if (typeof NS.switchLangWithParticles === "function") {
      NS.switchLangWithParticles(nextLang);
      return;
    }
    pendingLang = nextLang;
    if (morphLoading) return;
    morphLoading = true;

    var script = document.createElement("script");
    script.src = "assets/js/lang-morph.js";
    script.onload = function () {
      morphLoading = false;
      var target = pendingLang;
      pendingLang = null;
      if (typeof NS.switchLangWithParticles === "function") {
        NS.switchLangWithParticles(target);
      } else {
        applyLang(target);
      }
    };
    script.onerror = function () {
      morphLoading = false;
      var target = pendingLang;
      pendingLang = null;
      if (target) applyLang(target);
    };
    document.head.appendChild(script);
  }

  if (langBtn) {
    langBtn.addEventListener("click", function () {
      if (NS.triggerJellyTap) NS.triggerJellyTap(langBtn);
      loadAndSwitchLang(currentLang === "zh" ? "en" : "zh");
    });
  }

  /* 首次初始化（非列表页直接套用；列表页由 posts-search.js 就绪后统一刷新） */
  if (!document.getElementById("post-grid")) {
    applyLang(currentLang);
  }
})();
