/* Ynklat's Newsroom — 顶栏栏目下拉、中英文切换、主页轮播与文章搜索 */
(function () {
  "use strict";

  /* 0. 锁定背景初始高度：防止安卓/微信弹起输入法键盘时压缩背景色块 */
  var bgLastW = window.innerWidth;
  function lockBgHeight() {
    document.documentElement.style.setProperty("--bg-h", window.innerHeight + "px");
  }
  lockBgHeight();
  window.addEventListener("resize", function () {
    if (window.innerWidth !== bgLastW) {
      bgLastW = window.innerWidth;
      lockBgHeight();
    }
  });

  /* 0.5 顶栏吸顶滚动磨砂态（带滞回区间，彻底消除边界来回抖动） */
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

  /* 1.5 中英切换文字粒子化动效（正文层在顶栏毛玻璃后方从左到右重塑；右上角目录在小框内整体重塑） */
  var langFxCanvas = null;
  var langFxCtx = null;
  var langNavCanvas = null;
  var langNavCtx = null;
  var langMorphRaf = null;
  var langMorphActiveEls = [];
  var langMorphHeightTimers = [];
  var langMorphSiblingCleanups = [];
  var langMorphRotatorPaused = false;

  function ensureLangCanvas() {
    if (!langFxCanvas) {
      langFxCanvas = document.createElement("canvas");
      langFxCanvas.className = "lang-fx-canvas";
      langFxCanvas.setAttribute("aria-hidden", "true");
      document.body.appendChild(langFxCanvas);
      langFxCtx = langFxCanvas.getContext("2d", { alpha: true });
    }
    var w = window.innerWidth;
    var h = window.innerHeight;
    var dpr = w <= 900 ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    langFxCanvas.width = Math.round(w * dpr);
    langFxCanvas.height = Math.round(h * dpr);
    langFxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w: w, h: h };
  }

  function ensureNavCanvas() {
    var topBarEl = document.querySelector("header.top");
    var nh = topBarEl ? Math.ceil(topBarEl.getBoundingClientRect().bottom + 12) : 84;
    var w = window.innerWidth;
    if (!langNavCanvas) {
      langNavCanvas = document.createElement("canvas");
      langNavCanvas.className = "lang-nav-fx-canvas";
      langNavCanvas.setAttribute("aria-hidden", "true");
      document.body.appendChild(langNavCanvas);
      langNavCtx = langNavCanvas.getContext("2d", { alpha: true });
    }
    var dpr = w <= 900 ? 1.25 : Math.min(window.devicePixelRatio || 1, 1.5);
    langNavCanvas.style.width = w + "px";
    langNavCanvas.style.height = nh + "px";
    langNavCanvas.width = Math.round(w * dpr);
    langNavCanvas.height = Math.round(nh * dpr);
    langNavCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w: w, h: nh };
  }

  function clearMorphStyles(el) {
    el.classList.remove("i18n-morphing");
    el.style.opacity = "";
    el.style.clipPath = "";
    el.style.webkitClipPath = "";
    el.style.transition = "";
  }

  function cancelLangMorph() {
    if (langMorphRaf) {
      window.cancelAnimationFrame(langMorphRaf);
      langMorphRaf = null;
    }
    for (var i = 0; i < langMorphActiveEls.length; i++) {
      clearMorphStyles(langMorphActiveEls[i]);
    }
    langMorphActiveEls = [];
    for (var h = 0; h < langMorphHeightTimers.length; h++) {
      langMorphHeightTimers[h]();
    }
    langMorphHeightTimers = [];
    for (var s = 0; s < langMorphSiblingCleanups.length; s++) {
      langMorphSiblingCleanups[s]();
    }
    langMorphSiblingCleanups = [];
    langMorphRotatorPaused = false;
    if (langFxCtx && langFxCanvas) {
      langFxCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }
    if (langNavCtx && langNavCanvas) {
      langNavCtx.clearRect(0, 0, window.innerWidth, langNavCanvas.height);
    }
  }

  function collectMorphTargets() {
    var nodes = Array.prototype.slice.call(
      document.querySelectorAll("[data-i18n], [data-i18n-html], #result-count, #word-count, .back-link")
    );
    var vh = window.innerHeight;
    var vw = window.innerWidth;
    var seen = [];
    var result = [];

    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (seen.indexOf(el) !== -1) continue;
      seen.push(el);
      if (el.hidden) continue;
      /* 下拉菜单项不参与粒子动画，切换语言前会先收起目录 */
      if (el.closest && el.closest(".nav-menu")) continue;
      var inHeader = !!(el.closest && el.closest("header.top"));
      if (el.classList.contains("rotator-item") && !el.classList.contains("is-active")) continue;
      var cs = window.getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) < 0.05) continue;
      var rect = el.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) continue;
      /* 向上预留 360px 缓冲，防止英文切中文页面变短、滚动回弹时把上方刚滚出顶栏的标题拉回视口却漏掉动画 */
      if (!inHeader && rect.bottom < -360) continue;
      if (rect.top > vh + 160 || rect.right < 0 || rect.left > vw) continue;
      if (!(el.textContent || "").trim()) continue;
      result.push(el);
    }
    return result;
  }

  /* 高速视觉行提取：单行零逐字 reflow，多行按词/块二分定位换行，避免安卓点击卡顿 */
  function extractVisualLines(el) {
    var lines = [];
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var range = document.createRange();
    var node;

    while ((node = walker.nextNode())) {
      var val = node.nodeValue || "";
      if (!val.trim()) continue;
      range.selectNodeContents(node);
      var nodeRects = range.getClientRects();
      if (!nodeRects || !nodeRects.length) continue;

      if (nodeRects.length === 1) {
        var r0 = nodeRects[0];
        if (r0.width > 0 && r0.height > 0) {
          lines.push({ text: val.replace(/[\r\n]+/g, ""), left: r0.left, top: r0.top, height: r0.height });
        }
        continue;
      }

      /* 多行文本：用二分查找每一行的结束字符，复杂度从 O(N) 降至 O(lines * log N) */
      var start = 0;
      var len = val.length;
      while (start < len) {
        while (start < len && (val[start] === "\n" || val[start] === "\r")) start++;
        if (start >= len) break;
        range.setStart(node, start);
        range.setEnd(node, start + 1);
        var firstRects = range.getClientRects();
        if (!firstRects || !firstRects.length) { start++; continue; }
        var lineTop = firstRects[0].top;
        var lineLeft = firstRects[0].left;
        var lineH = firstRects[0].height;
        var tol = Math.max(4, lineH * 0.45);

        var lo = start + 1;
        var hi = len;
        while (lo < hi) {
          var mid = (lo + hi + 1) >> 1;
          range.setStart(node, mid - 1);
          range.setEnd(node, mid);
          var mr = range.getClientRects();
          if (mr && mr.length && Math.abs(mr[0].top - lineTop) <= tol) {
            lo = mid;
          } else {
            hi = mid - 1;
          }
        }
        var slice = val.slice(start, lo).replace(/[\r\n]+/g, "");
        if (slice) {
          lines.push({ text: slice, left: lineLeft, top: lineTop, height: lineH });
        }
        start = lo;
      }
    }
    return lines;
  }

  function sampleElementPixels(el, maxPts, keepSnapshot, isMobile, forceFine) {
    var rect = el.getBoundingClientRect();
    var cs = window.getComputedStyle(el);
    var lines = extractVisualLines(el);
    if (!lines.length) return { pts: [], snap: null, color: cs.color || "#35304a" };

    var pad = 6;
    var cw = Math.min(1200, Math.ceil(rect.width + pad * 2));
    var ch = Math.min(720, Math.ceil(rect.height + pad * 2));
    if (cw <= 0 || ch <= 0) return { pts: [], snap: null, color: cs.color || "#35304a" };

    var off = document.createElement("canvas");
    off.width = cw;
    off.height = ch;
    var octx = off.getContext("2d");
    var fontSize = parseFloat(cs.fontSize) || 15;
    octx.font = (cs.fontStyle !== "normal" ? cs.fontStyle + " " : "") +
      cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
    octx.fillStyle = cs.color || "#35304a";
    octx.textBaseline = "alphabetic";
    octx.textAlign = "left";
    if ("letterSpacing" in octx && cs.letterSpacing && cs.letterSpacing !== "normal") {
      try { octx.letterSpacing = cs.letterSpacing; } catch (e) {}
    }

    var refMetrics = octx.measureText("汉Ag");
    var ascent = refMetrics && refMetrics.actualBoundingBoxAscent
      ? refMetrics.actualBoundingBoxAscent
      : fontSize * 0.78;
    var descent = refMetrics && refMetrics.actualBoundingBoxDescent
      ? refMetrics.actualBoundingBoxDescent
      : fontSize * 0.22;
    var glyphH = ascent + descent;

    for (var li = 0; li < lines.length; li++) {
      var ln = lines[li];
      var drawX = ln.left - rect.left + pad;
      var baselineY = ln.top - rect.top + pad + (ln.height - glyphH) * 0.5 + ascent;
      octx.fillText(ln.text, drawX, baselineY);
    }

    var imgData;
    try {
      imgData = octx.getImageData(0, 0, cw, ch).data;
    } catch (e) {
      return { pts: [], snap: null, color: cs.color || "#35304a" };
    }

    var step = forceFine ? 1 : (isMobile ? (fontSize >= 32 ? 3 : 2) : (fontSize >= 34 ? 2 : 1));
    var dotSz = forceFine ? 1.2 : (step >= 3 ? 2.2 : (step === 2 ? 1.55 : 1.0));
    var pts = [];

    for (var y = 0; y < ch; y += step) {
      for (var x = 0; x < cw; x += step) {
        var idx = (y * cw + x) * 4;
        var a = imgData[idx + 3];
        if (a > 72) {
          pts.push({
            x: rect.left - pad + x,
            y: rect.top - pad + y,
            a: a / 255,
            sz: dotSz
          });
        }
      }
    }

    if (pts.length > maxPts) {
      var stride = pts.length / maxPts;
      var trimmed = [];
      for (var k = 0; k < maxPts; k++) {
        trimmed.push(pts[Math.floor(k * stride)]);
      }
      pts = trimmed;
    }

    return {
      pts: pts,
      color: cs.color || "#35304a",
      snap: keepSnapshot ? { canvas: off, x: rect.left - pad, y: rect.top - pad, w: cw, h: ch } : null
    };
  }

  /* 收集变化文字右侧紧邻的「不更改」同级元素（排除顶栏导航，保持右上角绝对固定） */
  function collectRightSiblings(targets) {
    var list = [];
    var seen = [];
    for (var i = 0; i < targets.length; i++) {
      var el = targets[i];
      if (el.closest && el.closest("header.top")) continue;
      var sib = el.nextElementSibling;
      while (sib) {
        if (
          targets.indexOf(sib) === -1 &&
          seen.indexOf(sib) === -1 &&
          !sib.hidden &&
          !sib.querySelector("[data-i18n], [data-i18n-html]")
        ) {
          var sr = sib.getBoundingClientRect();
          if (sr.width > 0 && sr.height > 0) {
            seen.push(sib);
            list.push({
              el: sib,
              anchorEl: el,
              beforeRect: sr,
              anchorBeforeRect: el.getBoundingClientRect()
            });
          }
        }
        sib = sib.nextElementSibling;
      }
    }
    return list;
  }

  function switchLangWithParticles(nextLang) {
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      applyLang(nextLang);
      return;
    }

    cancelLangMorph();

    var targets = collectMorphTargets();
    if (!targets.length) {
      applyLang(nextLang);
      return;
    }

    var isMobile = window.innerWidth <= 900;
    var globalBudget = isMobile ? 820 : 1700;
    var perElCap = Math.max(80, Math.floor(globalBudget / Math.max(1, targets.length)));

    /* 记录切换前容器高度，避免切换后上下页面长度突然跳动 */
    var heightEls = Array.prototype.slice.call(
      document.querySelectorAll(".hero, .post, .post-body, .card")
    );
    var beforeHeights = heightEls.map(function (el) {
      return { el: el, h: el.getBoundingClientRect().height };
    });

    var rightSiblings = collectRightSiblings(targets);

    var beforeData = [];
    for (var i = 0; i < targets.length; i++) {
      var el = targets[i];
      var isNavEl = !!(el.closest && el.closest("header.top"));
      var fs = parseFloat(window.getComputedStyle(el).fontSize) || 15;
      var cap = isNavEl ? 160 : Math.min(fs >= 32 ? perElCap * 2 : perElCap, isMobile ? 340 : 820);
      var sampled = sampleElementPixels(el, cap, true, isMobile, isNavEl);
      beforeData.push({
        el: el,
        isNav: isNavEl,
        textBefore: el.textContent,
        fontSize: fs,
        rectBefore: el.getBoundingClientRect(),
        pts: sampled.pts,
        snap: sampled.snap,
        cap: cap
      });
    }

    var savedScrollY = window.scrollY;
    applyLang(nextLang);

    var afterHeights = beforeHeights.map(function (item) {
      return { el: item.el, oldH: item.h, newH: item.el.getBoundingClientRect().height };
    });

    /* 如果英文切中文导致页面瞬间变短、浏览器强行把 scrollY 往上顶，先锁住旧高度并恢复原滚动位再采样，彻底消除上方标题漏动画 */
    var lockedEarly = [];
    for (var lh = 0; lh < afterHeights.length; lh++) {
      var he = afterHeights[lh];
      if (Math.abs(he.newH - he.oldH) >= 2) {
        lockedEarly.push({
          el: he.el,
          oldH: he.oldH,
          newH: he.newH,
          prevOverflow: he.el.style.overflow,
          prevTransition: he.el.style.transition
        });
        he.el.style.height = he.oldH + "px";
        he.el.style.overflow = "hidden";
      }
    }
    if (window.scrollY !== savedScrollY) {
      window.scrollTo(0, savedScrollY);
    }

    var MELT_DUR = 160;
    var DISPERSE_DUR = 480;
    var HOLD_DUR = 35;
    var WAVE_SPAN = 340;
    var REFORM_DUR = 360;
    var REFORM_BASE = DISPERSE_DUR + HOLD_DUR;

    var groups = [];
    var navGroups = [];
    var morphEls = [];
    var morphSnaps = [];
    var navSnaps = [];
    var revealDomEls = [];
    var navRevealEls = [];
    var elWaveMap = [];

    for (var j = 0; j < beforeData.length; j++) {
      var item = beforeData[j];
      if (item.el.textContent === item.textBefore) continue;
      var isNav = item.isNav;
      var afterRect = item.el.getBoundingClientRect();
      var afterSampled = sampleElementPixels(item.el, item.cap, false, isMobile, isNav);
      var afterPts = afterSampled.pts;
      var fromPts = item.pts;
      if (!fromPts.length && !afterPts.length) continue;

      morphEls.push(item.el);
      if (item.snap) {
        if (isNav) navSnaps.push(item.snap);
        else morphSnaps.push(item.snap);
      }

      /* 计算实际文字像素的左右边界，避免像 h1 这种整行块元素把波次拉空 */
      var inkMinX = afterRect.left;
      var inkMaxX = afterRect.right;
      if (afterPts.length) {
        inkMinX = afterPts[0].x;
        inkMaxX = afterPts[0].x;
        for (var ai = 1; ai < afterPts.length; ai++) {
          if (afterPts[ai].x < inkMinX) inkMinX = afterPts[ai].x;
          if (afterPts[ai].x > inkMaxX) inkMaxX = afterPts[ai].x;
        }
        inkMinX = Math.max(afterRect.left, inkMinX - 3);
        inkMaxX = Math.min(afterRect.right, inkMaxX + 5);
      }
      var inkW = Math.max(12, inkMaxX - inkMinX);

      if (isNav) {
        navRevealEls.push(item.el);
      } else {
        var startRightPx = Math.max(0, Math.ceil(afterRect.right - inkMinX));
        var endRightPx = Math.max(0, Math.floor(afterRect.right - inkMaxX));
        revealDomEls.push({
          el: item.el,
          startRightPx: startRightPx,
          endRightPx: endRightPx
        });
        elWaveMap.push({ el: item.el, minX: inkMinX, width: inkW });
      }

      var br = item.rectBefore;
      var ecx = br.left + br.width * 0.5;
      var ecy = br.top + br.height * 0.5;

      /* 右上角目录严格限制在自身小胶囊框内部爆炸；正文在文字方框附近优雅弥散 */
      var minX, maxX, minY, maxY, maxDist;
      if (isNav) {
        var boxEl = item.el.closest(".nav-trigger, a") || item.el;
        var boxR = boxEl.getBoundingClientRect();
        minX = boxR.left + 5;
        maxX = boxR.right - 5;
        minY = boxR.top + 4;
        maxY = boxR.bottom - 4;
        maxDist = 6.5;
      } else {
        var padBox = Math.min(11, Math.max(4, item.fontSize * 0.24));
        maxDist = Math.min(16, Math.max(4.5, item.fontSize * 0.34));
        minX = Math.min(br.left, inkMinX) - padBox;
        maxX = Math.max(br.right, inkMaxX) + padBox;
        minY = Math.min(br.top, afterRect.top) - padBox;
        maxY = Math.max(br.bottom, afterRect.bottom) + padBox;
      }

      fromPts.sort(function (a, b) { return (a.x - b.x) + (Math.random() - 0.5) * 18; });
      afterPts.sort(function (a, b) { return (a.x - b.x) + (Math.random() - 0.5) * 14; });

      var total = Math.max(fromPts.length, afterPts.length);
      var gParticles = [];

      for (var k = 0; k < total; k++) {
        var isExtra = fromPts.length > 0 && k >= fromPts.length;
        var sp = fromPts.length ? fromPts[k % fromPts.length] : afterPts[k % afterPts.length];
        var dp = afterPts.length ? afterPts[k % afterPts.length] : sp;

        var outAng = Math.atan2(sp.y - ecy, sp.x - ecx);
        var ang = outAng + (Math.random() - 0.5) * 2.8;
        var dist = (0.28 + Math.random() * 0.72) * maxDist;
        var mx = Math.max(minX, Math.min(maxX, sp.x + Math.cos(ang) * dist));
        var my = Math.max(minY, Math.min(maxY, sp.y + Math.sin(ang) * dist));

        /* 右上角目录整体同时重塑（不从左到右）；正文按文字真实宽度从左到右依次重塑 */
        var reformDelay = isNav
          ? Math.random() * 24
          : Math.max(0, Math.min(1, (dp.x - inkMinX) / inkW)) * WAVE_SPAN + Math.random() * 20;

        gParticles.push({
          sx: sp.x,
          sy: sp.y,
          mx: mx,
          my: my,
          tx: dp.x,
          ty: dp.y,
          sz: isNav ? Math.min(dp.sz, 1.35) : dp.sz,
          isExtra: isExtra,
          disperseDelay: Math.random() * 40,
          reformDelay: reformDelay
        });
      }

      if (isNav) {
        navGroups.push({ color: afterSampled.color, list: gParticles });
      } else {
        groups.push({ color: afterSampled.color, list: gParticles });
      }
    }

    if ((!groups.length && !navGroups.length) || !morphEls.length) return;

    /* 启动容器高度平滑过渡（防止上下页面长度突跳） */
    for (var hi = 0; hi < lockedEarly.length; hi++) {
      (function (entry) {
        var node = entry.el;
        void node.offsetHeight;
        node.style.transition = "height 660ms cubic-bezier(0.22, 1, 0.36, 1)";
        node.style.height = entry.newH + "px";

        var cleaned = false;
        var cleanup = function () {
          if (cleaned) return;
          cleaned = true;
          node.style.height = "";
          node.style.overflow = entry.prevOverflow;
          node.style.transition = entry.prevTransition;
        };
        var tid = window.setTimeout(cleanup, 720);
        langMorphHeightTimers.push(function () {
          window.clearTimeout(tid);
          cleanup();
        });
      })(lockedEarly[hi]);
    }

    /* 预测右侧不更改文本的新位置：
       - 若新位置在后面（更靠右）：先留在原位，等从左到右的粒子重塑波到达时推动它顺滑往后移；
       - 若新位置在前面（更靠左）：跟随粒子过程缓慢向前移动到位。 */
    for (var si = 0; si < rightSiblings.length; si++) {
      (function (info) {
        if (morphEls.indexOf(info.anchorEl) === -1) return;
        var sib = info.el;
        var afterSr = sib.getBoundingClientRect();
        var deltaX = afterSr.left - info.beforeRect.left;
        if (Math.abs(deltaX) < 1.5) return;

        var cs = window.getComputedStyle(sib);
        var prevDisplay = sib.style.display;
        var prevTransition = sib.style.transition;
        var prevTransform = sib.style.transform;
        var startOffset = -deltaX;

        if (cs.display === "inline") {
          sib.style.display = "inline-block";
        }
        sib.style.transition = "none";
        sib.style.transform = "translate3d(" + startOffset.toFixed(1) + "px, 0, 0)";
        void sib.offsetWidth;

        var moveTimer = null;
        var doneDelay = REFORM_BASE + WAVE_SPAN + REFORM_DUR + 80;

        if (deltaX > 0) {
          var waveInfo = null;
          for (var wi = 0; wi < elWaveMap.length; wi++) {
            if (elWaveMap[wi].el === info.anchorEl) {
              waveInfo = elWaveMap[wi];
              break;
            }
          }
          var hitRatio = waveInfo
            ? Math.max(0.15, Math.min(0.85, (info.beforeRect.left - waveInfo.minX) / waveInfo.width))
            : 0.55;
          var pushStartMs = Math.round(REFORM_BASE + hitRatio * WAVE_SPAN + REFORM_DUR * 0.28);
          var pushDurMs = Math.max(260, Math.round((1 - hitRatio) * WAVE_SPAN + REFORM_DUR * 0.65));

          moveTimer = window.setTimeout(function () {
            sib.style.transition = "transform " + pushDurMs + "ms cubic-bezier(0.25, 0.82, 0.35, 1)";
            sib.style.transform = "translate3d(0, 0, 0)";
          }, pushStartMs);
          doneDelay = Math.max(doneDelay, pushStartMs + pushDurMs + 60);
        } else {
          var glideDurMs = Math.round(DISPERSE_DUR + HOLD_DUR + WAVE_SPAN * 0.85);
          sib.style.transition = "transform " + glideDurMs + "ms cubic-bezier(0.22, 1, 0.36, 1)";
          sib.style.transform = "translate3d(0, 0, 0)";
          doneDelay = Math.max(doneDelay, glideDurMs + 60);
        }

        var cleaned = false;
        var cleanup = function () {
          if (cleaned) return;
          cleaned = true;
          sib.style.display = prevDisplay;
          sib.style.transition = prevTransition;
          sib.style.transform = prevTransform;
        };
        var doneTimer = window.setTimeout(cleanup, doneDelay);
        langMorphSiblingCleanups.push(function () {
          if (moveTimer) window.clearTimeout(moveTimer);
          window.clearTimeout(doneTimer);
          cleanup();
        });
      })(rightSiblings[si]);
    }

    /* 下拉箭头在「全部 / Menu」粒子打散期间柔和淡出，避免孤零零浮在粒子旁边显得突兀 */
    var navCarets = navRevealEls.length
      ? Array.prototype.slice.call(document.querySelectorAll("header.top .nav-caret"))
      : [];
    for (var ci = 0; ci < navCarets.length; ci++) {
      navCarets[ci].style.opacity = "0";
      morphEls.push(navCarets[ci]);
    }

    langMorphActiveEls = morphEls;
    langMorphRotatorPaused = true;

    /* 阶段 1 全程保持所有待重塑 DOM 文字 opacity: 0 */
    for (var m = 0; m < morphEls.length; m++) {
      morphEls[m].style.transition = "none";
      morphEls[m].style.opacity = "0";
    }
    for (var rdi = 0; rdi < revealDomEls.length; rdi++) {
      var rd = revealDomEls[rdi];
      rd.el.style.clipPath = "inset(0 " + rd.startRightPx + "px 0 0)";
      rd.el.style.webkitClipPath = "inset(0 " + rd.startRightPx + "px 0 0)";
    }

    var dim = ensureLangCanvas();
    var navDim = navGroups.length ? ensureNavCanvas() : null;
    var REVEAL_START = REFORM_BASE + REFORM_DUR * 0.56;
    var REVEAL_DUR = Math.round(WAVE_SPAN + REFORM_DUR * 0.34);
    var NAV_REVEAL_START = REFORM_BASE + REFORM_DUR * 0.58;
    var TOTAL_DUR = REFORM_BASE + WAVE_SPAN + REFORM_DUR + 45;
    var startTs = performance.now();
    var revealTriggered = false;
    var navRevealTriggered = false;

    function drawGroupList(c, gList, elapsed, particleFadeIn) {
      for (var gIdx = 0; gIdx < gList.length; gIdx++) {
        var g = gList[gIdx];
        var list = g.list;
        c.fillStyle = g.color;

        for (var pIdx = 0; pIdx < list.length; pIdx++) {
          var p = list[pIdx];
          var x, y, alpha, sz;
          var reformStart = REFORM_BASE + p.reformDelay;

          if (elapsed < reformStart) {
            var td = Math.max(0, elapsed - p.disperseDelay);
            var u = Math.min(1, td / DISPERSE_DUR);
            var easeOut = 1 - Math.pow(1 - u, 3.8);
            x = p.sx + (p.mx - p.sx) * easeOut;
            y = p.sy + (p.my - p.sy) * easeOut;
            var extraFade = p.isExtra ? Math.min(1, td / 220) : particleFadeIn;
            alpha = extraFade * (0.9 - u * 0.12);
            sz = p.sz;
          } else {
            var v = Math.min(1, (elapsed - reformStart) / REFORM_DUR);
            var easeInOut = v < 0.5
              ? 4 * v * v * v
              : 1 - Math.pow(-2 * v + 2, 3) * 0.5;
            x = p.mx + (p.tx - p.mx) * easeInOut;
            y = p.my + (p.ty - p.my) * easeInOut;
            var settleFade = v > 0.65 ? Math.max(0, 1 - (v - 0.65) / 0.35) : 1;
            alpha = (0.78 + 0.22 * v) * settleFade;
            sz = p.sz;
          }

          if (alpha > 0.03) {
            c.globalAlpha = alpha;
            c.fillRect(x - sz * 0.5, y - sz * 0.5, sz, sz);
          }
        }
      }
      c.globalAlpha = 1;
    }

    function frame(now) {
      var elapsed = now - startTs;
      langFxCtx.clearRect(0, 0, dim.w, dim.h);
      if (navDim && langNavCtx) {
        langNavCtx.clearRect(0, 0, navDim.w, navDim.h);
      }

      if (elapsed >= TOTAL_DUR) {
        cancelLangMorph();
        return;
      }

      /* 0 → MELT_DUR：原文字快照平滑淡出 */
      if (elapsed < MELT_DUR) {
        var meltAlpha = 1 - elapsed / MELT_DUR;
        var ma2 = meltAlpha * meltAlpha;
        if (morphSnaps.length) {
          langFxCtx.globalAlpha = ma2;
          for (var sn = 0; sn < morphSnaps.length; sn++) {
            var sObj = morphSnaps[sn];
            langFxCtx.drawImage(sObj.canvas, sObj.x, sObj.y, sObj.w, sObj.h);
          }
        }
        if (navDim && langNavCtx && navSnaps.length) {
          langNavCtx.globalAlpha = ma2;
          for (var nsn = 0; nsn < navSnaps.length; nsn++) {
            var nsObj = navSnaps[nsn];
            langNavCtx.drawImage(nsObj.canvas, nsObj.x, nsObj.y, nsObj.w, nsObj.h);
          }
        }
      }

      /* 正文：到重塑波时刻才显现 opacity: 1，并按真实像素宽度从左到右匀速展开 */
      if (!revealTriggered && elapsed >= REVEAL_START) {
        revealTriggered = true;
        var transStr = "clip-path " + REVEAL_DUR + "ms linear, -webkit-clip-path " + REVEAL_DUR + "ms linear";
        for (var ri = 0; ri < revealDomEls.length; ri++) {
          var rv = revealDomEls[ri];
          rv.el.style.opacity = "1";
          void rv.el.offsetWidth;
          rv.el.style.transition = transStr;
          rv.el.style.clipPath = "inset(0 " + rv.endRightPx + "px 0 0)";
          rv.el.style.webkitClipPath = "inset(0 " + rv.endRightPx + "px 0 0)";
        }
      }

      /* 右上角目录：整体同步柔和浮现（连同小箭头一起平滑回来，不从左到右） */
      if (!navRevealTriggered && elapsed >= NAV_REVEAL_START && navRevealEls.length) {
        navRevealTriggered = true;
        for (var ni = 0; ni < navRevealEls.length; ni++) {
          var nel = navRevealEls[ni];
          void nel.offsetWidth;
          nel.style.transition = "opacity 160ms ease";
          nel.style.opacity = "1";
        }
        for (var nci = 0; nci < navCarets.length; nci++) {
          navCarets[nci].style.transition = "opacity 180ms ease, transform .22s ease";
          navCarets[nci].style.opacity = "";
        }
      }

      var particleFadeIn = Math.min(1, elapsed / MELT_DUR);
      if (groups.length) drawGroupList(langFxCtx, groups, elapsed, particleFadeIn);
      if (navDim && langNavCtx && navGroups.length) {
        drawGroupList(langNavCtx, navGroups, elapsed, particleFadeIn);
      }

      langMorphRaf = window.requestAnimationFrame(frame);
    }

    langMorphRaf = window.requestAnimationFrame(frame);
  }

  if (langBtn) {
    langBtn.addEventListener("click", function () {
      /* 点击翻译时先收起展开的「全部」下拉目录，避免目录渲染与粒子冲突 */
      document.querySelectorAll(".nav-dropdown.open").forEach(function (dd) {
        dd.classList.remove("open");
        var trigger = dd.querySelector(".nav-trigger");
        if (trigger) trigger.setAttribute("aria-expanded", "false");
      });
      switchLangWithParticles(currentLang === "zh" ? "en" : "zh");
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
        if (langMorphRotatorPaused) return;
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
