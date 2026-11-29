/* Ynklat's Newsroom — 中英切换文字粒子化爆破与重塑引擎（点击 EN/中 时按需懒加载） */
(function () {
  "use strict";

  var NS = window.Newsroom = window.Newsroom || {};
  var scrollToInstant = NS.scrollToInstant || function (y) { window.scrollTo(0, y); };

  var langFxCanvas = null;
  var langFxCtx = null;
  var langNavCanvas = null;
  var langNavCtx = null;
  var langMorphRaf = null;
  var langMorphActiveEls = [];
  var langMorphHeightTimers = [];
  var langMorphSiblingCleanups = [];
  var langMorphVerticalCleanups = [];
  var langMorphMistEls = [];
  var sharedSampleCanvas = null;
  var sharedSampleCtx = null;
  var activeMorph = null;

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
    el.style.color = "";
    el.style.clipPath = "";
    el.style.webkitClipPath = "";
    el.style.transition = "";
  }

  function clearHeightAnimations() {
    for (var h = 0; h < langMorphHeightTimers.length; h++) langMorphHeightTimers[h]();
    langMorphHeightTimers = [];
  }

  function clearSiblingAnimations() {
    for (var s = 0; s < langMorphSiblingCleanups.length; s++) langMorphSiblingCleanups[s]();
    langMorphSiblingCleanups = [];
  }

  function clearVerticalAnimations() {
    for (var v = 0; v < langMorphVerticalCleanups.length; v++) langMorphVerticalCleanups[v]();
    langMorphVerticalCleanups = [];
  }

  function cancelLangMorph() {
    if (langMorphRaf) {
      window.cancelAnimationFrame(langMorphRaf);
      langMorphRaf = null;
    }
    for (var i = 0; i < langMorphActiveEls.length; i++) clearMorphStyles(langMorphActiveEls[i]);
    langMorphActiveEls = [];
    clearHeightAnimations();
    clearSiblingAnimations();
    clearVerticalAnimations();
    document.documentElement.classList.remove("lang-morph-mist");
    for (var mi = 0; mi < langMorphMistEls.length; mi++) langMorphMistEls[mi].classList.remove("lang-mist-target");
    langMorphMistEls = [];
    if (NS.setRotatorPaused) NS.setRotatorPaused(false);
    if (langFxCtx && langFxCanvas) langFxCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    if (langNavCtx && langNavCanvas) langNavCtx.clearRect(0, 0, window.innerWidth, langNavCanvas.height);
  }

  function finishActiveMorph() {
    activeMorph = null;
    cancelLangMorph();
  }

  function collectMorphTargets() {
    var nodes = Array.prototype.slice.call(
      document.querySelectorAll("[data-i18n], [data-i18n-html], [data-i18n-morph], [data-read-min], .post-meta time[datetime], #result-count, #word-count, .back-link")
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
      if (el.closest && el.closest(".nav-menu")) continue;
      var inHeader = !!(el.closest && el.closest("header.top"));
      if (el.classList.contains("rotator-item") && !el.classList.contains("is-active")) continue;
      var cs = window.getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) < 0.05) continue;
      var rect = el.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) continue;
      if (!inHeader && rect.bottom < -360) continue;
      if (rect.top > vh + 160 || rect.right < 0 || rect.left > vw) continue;
      if (!(el.textContent || "").trim()) continue;
      result.push(el);
    }
    return result;
  }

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
          if (mr && mr.length && Math.abs(mr[0].top - lineTop) <= tol) lo = mid;
          else hi = mid - 1;
        }
        var slice = val.slice(start, lo).replace(/[\r\n]+/g, "");
        if (slice) lines.push({ text: slice, left: lineLeft, top: lineTop, height: lineH });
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

    var off, octx;
    if (keepSnapshot) {
      off = document.createElement("canvas");
      off.width = cw;
      off.height = ch;
      octx = off.getContext("2d", { willReadFrequently: true });
    } else {
      if (!sharedSampleCanvas) {
        sharedSampleCanvas = document.createElement("canvas");
        sharedSampleCtx = sharedSampleCanvas.getContext("2d", { willReadFrequently: true });
      }
      off = sharedSampleCanvas;
      if (off.width < cw) off.width = cw;
      if (off.height < ch) off.height = ch;
      octx = sharedSampleCtx;
      octx.clearRect(0, 0, cw, ch);
    }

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
    var hasFontBox = refMetrics &&
      typeof refMetrics.fontBoundingBoxAscent === "number" &&
      typeof refMetrics.fontBoundingBoxDescent === "number" &&
      (refMetrics.fontBoundingBoxAscent + refMetrics.fontBoundingBoxDescent) > 0;
    var ascent = hasFontBox
      ? refMetrics.fontBoundingBoxAscent
      : (refMetrics && refMetrics.actualBoundingBoxAscent ? refMetrics.actualBoundingBoxAscent : fontSize * 0.85);
    var descent = hasFontBox
      ? refMetrics.fontBoundingBoxDescent
      : (refMetrics && refMetrics.actualBoundingBoxDescent ? refMetrics.actualBoundingBoxDescent : fontSize * 0.15);
    var glyphH = ascent + descent;

    for (var li = 0; li < lines.length; li++) {
      var ln = lines[li];
      var drawX = ln.left - rect.left + pad;
      var baselineY = ln.top - rect.top + pad + (ln.height - glyphH) * 0.5 + ascent;
      octx.fillText(ln.text, drawX, baselineY);
    }

    var imgData;
    try { imgData = octx.getImageData(0, 0, cw, ch).data; }
    catch (e) { return { pts: [], snap: null, color: cs.color || "#35304a" }; }

    var step = forceFine ? 1 : (isMobile ? (fontSize >= 28 ? 3 : 2) : (fontSize >= 34 ? 2 : 1));
    var dotSz = forceFine ? 1.2 : (step >= 3 ? 2.4 : (step === 2 ? 1.7 : 1.1));
    var pts = [];

    for (var y = 0; y < ch; y += step) {
      for (var x = 0; x < cw; x += step) {
        var idx = (y * cw + x) * 4;
        var a = imgData[idx + 3];
        if (a > 72) {
          pts.push({ x: rect.left - pad + x, y: rect.top - pad + y, a: a / 255, sz: dotSz });
        }
      }
    }

    if (pts.length > maxPts) {
      var stride = pts.length / maxPts;
      var trimmed = [];
      for (var k = 0; k < maxPts; k++) trimmed.push(pts[Math.floor(k * stride)]);
      pts = trimmed;
    }

    return {
      pts: pts,
      color: cs.color || "#35304a",
      snap: keepSnapshot ? { canvas: off, x: rect.left - pad, y: rect.top - pad, w: cw, h: ch } : null
    };
  }

  function collectRightSiblings(targets) {
    var list = [];
    var seen = [];
    for (var i = 0; i < targets.length; i++) {
      var el = targets[i];
      if (el.closest && el.closest("header.top")) continue;
      var sib = el.nextElementSibling;
      while (sib) {
        if (targets.indexOf(sib) === -1 && seen.indexOf(sib) === -1 && !sib.hidden && !sib.querySelector("[data-i18n], [data-i18n-html]")) {
          var sr = sib.getBoundingClientRect();
          if (sr.width > 0 && sr.height > 0) {
            seen.push(sib);
            list.push({ el: sib, anchorEl: el, beforeRect: sr, anchorBeforeRect: el.getBoundingClientRect() });
          }
        }
        sib = sib.nextElementSibling;
      }
    }
    return list;
  }

  function collectMistTargets(rightSiblings, bodyHasI18n) {
    var res = [];
    var seen = [];
    if (bodyHasI18n) {
      var lis = document.querySelectorAll(".post-body li");
      for (var i = 0; i < lis.length; i++) {
        var li = lis[i];
        if (li.hidden || li.querySelector("[data-i18n], [data-i18n-html]")) continue;
        if (seen.indexOf(li) === -1) { seen.push(li); res.push(li); }
      }
    }
    for (var j = 0; j < rightSiblings.length; j++) {
      var sib = rightSiblings[j].el;
      if (seen.indexOf(sib) === -1) { seen.push(sib); res.push(sib); }
    }
    return res;
  }

  function snapBlockquotesInPlace(list) {
    var moved = [];
    for (var i = 0; i < list.length; i++) {
      var entry = list[i];
      var dy = entry.el.getBoundingClientRect().top - entry.top;
      if (Math.abs(dy) < 1) continue;
      var prevTransform = entry.el.style.transform;
      entry.el.style.transform = "translate3d(0, " + (-dy).toFixed(1) + "px, 0)";
      moved.push({ el: entry.el, prevTransform: prevTransform });
    }
    if (moved.length) {
      var tid = window.setTimeout(function () {
        for (var k = 0; k < moved.length; k++) moved[k].el.style.transform = moved[k].prevTransform;
      }, 180);
      langMorphVerticalCleanups.push(function () {
        window.clearTimeout(tid);
        for (var k = 0; k < moved.length; k++) moved[k].el.style.transform = moved[k].prevTransform;
      });
    }
  }

  function snapMistInPlace(mistBeforeList) {
    var moved = [];
    for (var i = 0; i < mistBeforeList.length; i++) {
      var entry = mistBeforeList[i];
      var el = entry.el;
      el.classList.add("lang-mist-target");
      var afterR = el.getBoundingClientRect();
      var dx = afterR.left - entry.left;
      var dy = afterR.top - entry.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;

      var cs = window.getComputedStyle(el);
      var prevDisplay = el.style.display;
      var prevTransform = el.style.transform;
      var prevTransition = el.style.transition;
      if (cs.display === "inline") el.style.display = "inline-block";
      el.style.transition = "none";
      el.style.transform = "translate3d(" + (-dx).toFixed(1) + "px, " + (-dy).toFixed(1) + "px, 0)";
      moved.push({ el: el, prevDisplay: prevDisplay, prevTransform: prevTransform, prevTransition: prevTransition });
    }

    void document.body.offsetHeight;
    for (var j = 0; j < moved.length; j++) moved[j].el.style.transition = "";
    document.documentElement.classList.add("lang-morph-mist");

    if (moved.length) {
      var tid = window.setTimeout(function () {
        for (var k = 0; k < moved.length; k++) {
          moved[k].el.style.transform = moved[k].prevTransform;
          moved[k].el.style.display = moved[k].prevDisplay;
        }
      }, 320);
      langMorphVerticalCleanups.push(function () {
        window.clearTimeout(tid);
        for (var k = 0; k < moved.length; k++) {
          moved[k].el.style.transition = moved[k].prevTransition;
          moved[k].el.style.transform = moved[k].prevTransform;
          moved[k].el.style.display = moved[k].prevDisplay;
        }
      });
    }
  }

  function hideMorphTarget(el) {
    el.style.transition = "none";
    if (el.closest && el.closest("header.top") && !el.classList.contains("nav-caret")) {
      el.style.color = "transparent";
      el.style.opacity = "";
    } else {
      el.style.opacity = "0";
    }
  }

  function buildElementParticleTargets(el, isNav, afterRect, afterPts, br) {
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

    var minX, maxX, minY, maxY, maxDist;
    var fs = parseFloat(window.getComputedStyle(el).fontSize) || 15;
    if (isNav) {
      var boxEl = el.closest(".nav-trigger, a") || el;
      var boxR = boxEl.getBoundingClientRect();
      minX = boxR.left + 5;
      maxX = boxR.right - 5;
      minY = boxR.top + 4;
      maxY = boxR.bottom - 4;
      maxDist = 8.5;
    } else {
      var padBox = Math.min(54, Math.max(22, fs * 0.95));
      maxDist = Math.min(52, Math.max(20, fs * 0.92));
      minX = Math.min(br.left, inkMinX) - padBox;
      maxX = Math.max(br.right, inkMaxX) + padBox;
      minY = Math.min(br.top, afterRect.top) - padBox;
      maxY = Math.max(br.bottom, afterRect.bottom) + padBox;
    }
    return { inkMinX: inkMinX, inkMaxX: inkMaxX, inkW: inkW, minX: minX, maxX: maxX, minY: minY, maxY: maxY, maxDist: maxDist };
  }

  function switchLangWithParticles(nextLang) {
    var applyLang = NS.applyLang;
    if (!applyLang) return;

    var isMobile = window.innerWidth <= 900;
    var MELT_DUR = 70;
    var DISPERSE_DUR = 520;
    var HOLD_DUR = 70;
    var TAP_HOLD_DUR = 320;
    var WAVE_SPAN = 260;
    var REFORM_DUR = 280;

    /* 情况 A：连续点击，保持粒子态悬浮不闪回 */
    if (activeMorph) {
      var st = activeMorph;
      for (var m0 = 0; m0 < st.morphEls.length; m0++) hideMorphTarget(st.morphEls[m0]);
      st.revealTriggered = false;
      st.navRevealTriggered = false;
      st.reformStarted = false;
      st.mistCleared = false;
      if (st.useMist) document.documentElement.classList.add("lang-morph-mist");
      st.morphSnaps = [];
      st.navSnaps = [];

      var curHeights = st.heightEls.map(function (node) {
        return { el: node, curH: node.getBoundingClientRect().height };
      });
      clearHeightAnimations();
      clearSiblingAnimations();
      clearVerticalAnimations();

      var savedY2 = window.scrollY;
      applyLang(nextLang);
      if (window.scrollY !== savedY2) scrollToInstant(savedY2);

      var newHeights = curHeights.map(function (entry) {
        return { el: entry.el, oldH: entry.curH, newH: entry.el.getBoundingClientRect().height };
      });
      st.revealDomEls = [];
      st.elWaveMap = [];

      function retargetGroupList(gList) {
        for (var gi = 0; gi < gList.length; gi++) {
          var g = gList[gi];
          var el = g.el;
          var isNav = g.isNav;
          var afterRect = el.getBoundingClientRect();
          var sampled = sampleElementPixels(el, g.cap, false, isMobile, isNav);
          var afterPts = sampled.pts;
          if (!afterPts.length) continue;

          afterPts.sort(function (a, b) { return (a.x - b.x) + (Math.random() - 0.5) * 14; });
          var bounds = buildElementParticleTargets(el, isNav, afterRect, afterPts, afterRect);

          if (!isNav) {
            var startRightPx = Math.max(0, Math.ceil(afterRect.right - bounds.inkMinX));
            var endRightPx = Math.max(0, Math.floor(afterRect.right - bounds.inkMaxX));
            st.revealDomEls.push({ el: el, startRightPx: startRightPx, endRightPx: endRightPx });
            st.elWaveMap.push({ el: el, minX: bounds.inkMinX, width: bounds.inkW });
            el.style.clipPath = "inset(0 " + startRightPx + "px 0 0)";
            el.style.webkitClipPath = "inset(0 " + startRightPx + "px 0 0)";
          }

          g.color = sampled.color;
          var oldList = g.list;
          var newTotal = Math.max(oldList.length, afterPts.length);
          var nextList = [];
          for (var k = 0; k < newTotal; k++) {
            var dp = afterPts[k % afterPts.length];
            var prev = oldList[k % oldList.length];
            var curX = prev ? prev.cx : dp.x;
            var curY = prev ? prev.cy : dp.y;
            var ang = Math.random() * Math.PI * 2;
            var dist = (0.3 + Math.random() * 0.7) * bounds.maxDist;
            var fx = Math.max(bounds.minX, Math.min(bounds.maxX, dp.x + Math.cos(ang) * dist));
            var fy = Math.max(bounds.minY, Math.min(bounds.maxY, dp.y + Math.sin(ang) * dist));
            var reformDelay = isNav
              ? Math.random() * 24
              : Math.max(0, Math.min(1, (dp.x - bounds.inkMinX) / bounds.inkW)) * WAVE_SPAN + Math.random() * 20;

            nextList.push({
              sx: curX, sy: curY, mx: fx, my: fy, rx: fx, ry: fy, cx: curX, cy: curY,
              tx: dp.x, ty: dp.y, ox: dp.x - afterRect.left, oy: dp.y - afterRect.top,
              sz: isNav ? Math.min(dp.sz, 1.35) : dp.sz,
              seed: prev ? prev.seed : Math.random() * Math.PI * 2,
              isExtra: !prev, disperseDelay: 0, reformDelay: reformDelay
            });
          }
          g.list = nextList;
        }
      }

      retargetGroupList(st.groups);
      retargetGroupList(st.navGroups);

      var anyHeightChange = false;
      for (var lh2 = 0; lh2 < newHeights.length; lh2++) {
        (function (entry) {
          if (Math.abs(entry.newH - entry.oldH) < 2) return;
          anyHeightChange = true;
          var node = entry.el;
          var prevOverflow = node.style.overflow;
          var prevTransition = node.style.transition;
          node.style.height = entry.oldH + "px";
          node.style.overflow = "hidden";
          void node.offsetHeight;
          node.style.transition = "height 560ms cubic-bezier(0.22, 1, 0.36, 1)";
          node.style.height = entry.newH + "px";
          var cleaned = false;
          var cleanup = function () {
            if (cleaned) return;
            cleaned = true;
            node.style.height = "";
            node.style.overflow = prevOverflow;
            node.style.transition = prevTransition;
          };
          var tid = window.setTimeout(cleanup, 620);
          langMorphHeightTimers.push(function () { window.clearTimeout(tid); cleanup(); });
        })(newHeights[lh2]);
      }
      if (window.scrollY !== savedY2) scrollToInstant(savedY2);

      st.hasHeightAnim = anyHeightChange;
      st.phase = "floating";
      st.floatStartTs = performance.now();
      st.reformAt = st.floatStartTs + TAP_HOLD_DUR;
      st.totalEndAt = st.reformAt + WAVE_SPAN + REFORM_DUR + 45;
      st.pendingSiblings = [];
      return;
    }

    /* 情况 B：首次点击，从清晰文字爆开散成粒子并重塑 */
    var targets = collectMorphTargets();
    if (!targets.length) {
      applyLang(nextLang);
      return;
    }

    var globalBudget = isMobile ? 560 : 1400;
    var perElCap = Math.max(80, Math.floor(globalBudget / Math.max(1, targets.length)));

    var bodyHasI18n = !!document.querySelector(".post-body [data-i18n], .post-body [data-i18n-html]");
    var heightEls = Array.prototype.slice.call(
      document.querySelectorAll(bodyHasI18n ? ".hero, .post, .post-body, .card" : ".hero, .card")
    );
    var beforeHeights = heightEls.map(function (el) {
      return { el: el, h: el.getBoundingClientRect().height };
    });

    var rightSiblings = bodyHasI18n ? collectRightSiblings(targets) : [];
    langMorphMistEls = bodyHasI18n ? collectMistTargets(rightSiblings, bodyHasI18n) : [];
    var useMist = bodyHasI18n;
    var mistBefore = langMorphMistEls.map(function (el) {
      var r = el.getBoundingClientRect();
      return { el: el, left: r.left, top: r.top };
    });
    var blockquotes = bodyHasI18n
      ? Array.prototype.slice.call(document.querySelectorAll(".post-body blockquote"))
      : [];
    var blockquoteBefore = blockquotes.map(function (bq) {
      return { el: bq, top: bq.getBoundingClientRect().top };
    });

    var beforeData = [];
    for (var i = 0; i < targets.length; i++) {
      var el = targets[i];
      var isNavEl = !!(el.closest && el.closest("header.top"));
      var fs = parseFloat(window.getComputedStyle(el).fontSize) || 15;
      var cap = isNavEl ? 160 : Math.min(fs >= 32 ? perElCap * 2 : perElCap, isMobile ? 300 : 720);
      var sampled = sampleElementPixels(el, cap, true, isMobile, isNavEl);
      beforeData.push({
        el: el, isNav: isNavEl, textBefore: el.textContent,
        rectBefore: el.getBoundingClientRect(), pts: sampled.pts, snap: sampled.snap, cap: cap
      });
    }

    var savedScrollY = window.scrollY;
    applyLang(nextLang);
    if (window.scrollY !== savedScrollY) scrollToInstant(savedScrollY);

    var afterHeights = beforeHeights.map(function (item) {
      return { el: item.el, oldH: item.h, newH: item.el.getBoundingClientRect().height };
    });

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
      var forceMorph = item.el.hasAttribute("data-i18n-morph");
      if (!forceMorph && item.el.textContent === item.textBefore) continue;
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

      var bounds = buildElementParticleTargets(item.el, isNav, afterRect, afterPts, item.rectBefore);

      if (isNav) {
        navRevealEls.push(item.el);
      } else {
        var startRightPx = Math.max(0, Math.ceil(afterRect.right - bounds.inkMinX));
        var endRightPx = Math.max(0, Math.floor(afterRect.right - bounds.inkMaxX));
        revealDomEls.push({ el: item.el, startRightPx: startRightPx, endRightPx: endRightPx });
        elWaveMap.push({ el: item.el, minX: bounds.inkMinX, width: bounds.inkW });
      }

      var br = item.rectBefore;
      var ecx = br.left + br.width * 0.5;
      var ecy = br.top + br.height * 0.5;

      fromPts.sort(function (a, b) { return (a.x - b.x) + (Math.random() - 0.5) * 18; });
      afterPts.sort(function (a, b) { return (a.x - b.x) + (Math.random() - 0.5) * 14; });

      var total = Math.max(fromPts.length, afterPts.length);
      var gParticles = [];

      for (var k = 0; k < total; k++) {
        var isExtra = fromPts.length > 0 && k >= fromPts.length;
        var sp = fromPts.length ? fromPts[k % fromPts.length] : afterPts[k % afterPts.length];
        var dp = afterPts.length ? afterPts[k % afterPts.length] : sp;

        var outAng = Math.atan2(sp.y - ecy, sp.x - ecx);
        var ang = outAng + (Math.random() - 0.5) * 1.35;
        var dist = (0.38 + Math.random() * 0.62) * bounds.maxDist;
        var mx = Math.max(bounds.minX, Math.min(bounds.maxX, sp.x + Math.cos(ang) * dist));
        var my = Math.max(bounds.minY, Math.min(bounds.maxY, sp.y + Math.sin(ang) * dist));

        var reformDelay = isNav
          ? Math.random() * 24
          : Math.max(0, Math.min(1, (dp.x - bounds.inkMinX) / bounds.inkW)) * WAVE_SPAN + Math.random() * 20;

        gParticles.push({
          sx: sp.x, sy: sp.y, mx: mx, my: my, rx: mx, ry: my, cx: sp.x, cy: sp.y,
          tx: dp.x, ty: dp.y, ox: dp.x - afterRect.left, oy: dp.y - afterRect.top,
          sz: isNav ? Math.min(dp.sz, 1.35) : dp.sz,
          seed: Math.random() * Math.PI * 2,
          isExtra: isExtra, disperseDelay: Math.random() * 40, reformDelay: reformDelay
        });
      }

      var grpObj = { el: item.el, isNav: isNav, cap: item.cap, color: afterSampled.color, list: gParticles };
      if (isNav) navGroups.push(grpObj);
      else groups.push(grpObj);
    }

    if ((!groups.length && !navGroups.length) || !morphEls.length) return;

    var lockedEarly = [];
    for (var lh = 0; lh < afterHeights.length; lh++) {
      var he = afterHeights[lh];
      if (Math.abs(he.newH - he.oldH) >= 2) {
        lockedEarly.push({
          el: he.el, oldH: he.oldH, newH: he.newH,
          prevOverflow: he.el.style.overflow, prevTransition: he.el.style.transition
        });
        he.el.style.height = he.oldH + "px";
        he.el.style.overflow = "hidden";
      }
    }
    if (window.scrollY !== savedScrollY) scrollToInstant(savedScrollY);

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
        langMorphHeightTimers.push(function () { window.clearTimeout(tid); cleanup(); });
      })(lockedEarly[hi]);
    }

    if (useMist) {
      snapBlockquotesInPlace(blockquoteBefore);
      snapMistInPlace(mistBefore);
    }

    var navCarets = navRevealEls.length
      ? Array.prototype.slice.call(document.querySelectorAll("header.top .nav-caret"))
      : [];
    for (var ci = 0; ci < navCarets.length; ci++) morphEls.push(navCarets[ci]);

    langMorphActiveEls = morphEls;
    if (NS.setRotatorPaused) NS.setRotatorPaused(true);

    for (var m = 0; m < morphEls.length; m++) hideMorphTarget(morphEls[m]);
    for (var rdi = 0; rdi < revealDomEls.length; rdi++) {
      var rd = revealDomEls[rdi];
      rd.el.style.clipPath = "inset(0 " + rd.startRightPx + "px 0 0)";
      rd.el.style.webkitClipPath = "inset(0 " + rd.startRightPx + "px 0 0)";
    }

    var dim = ensureLangCanvas();
    var navDim = navGroups.length ? ensureNavCanvas() : null;

    var state = {
      phase: "dispersing",
      startTs: null,
      floatStartTs: null,
      reformAt: 0,
      totalEndAt: 0,
      reformStarted: false,
      hasHeightAnim: lockedEarly.length > 0,
      useMist: useMist,
      mistCleared: !useMist,
      revealTriggered: false,
      navRevealTriggered: false,
      dim: dim,
      navDim: navDim,
      heightEls: heightEls,
      rightSiblings: rightSiblings,
      pendingSiblings: [],
      groups: groups,
      navGroups: navGroups,
      morphEls: morphEls,
      morphSnaps: morphSnaps,
      navSnaps: navSnaps,
      revealDomEls: revealDomEls,
      navRevealEls: navRevealEls,
      navCarets: navCarets,
      elWaveMap: elWaveMap
    };
    activeMorph = state;

    function snapshotReformOrigins(gList) {
      for (var gi = 0; gi < gList.length; gi++) {
        var list = gList[gi].list;
        for (var pi = 0; pi < list.length; pi++) {
          list[pi].rx = list[pi].cx;
          list[pi].ry = list[pi].cy;
        }
      }
    }

    function drawGroupList(c, gList, frameNow, st) {
      var elapsed = frameNow - st.startTs;
      var particleFadeIn = Math.min(1, elapsed / MELT_DUR);
      var floatElapsed = frameNow - st.floatStartTs;
      var liveRects = null;
      if (st.reformStarted && st.hasHeightAnim) {
        liveRects = [];
        for (var rIdx = 0; rIdx < gList.length; rIdx++) {
          liveRects.push(gList[rIdx].el.getBoundingClientRect());
        }
      }

      var lastAlpha = -1;
      for (var gIdx = 0; gIdx < gList.length; gIdx++) {
        var g = gList[gIdx];
        var list = g.list;
        var liveRect = liveRects ? liveRects[gIdx] : null;
        c.fillStyle = g.color;

        for (var pIdx = 0; pIdx < list.length; pIdx++) {
          var p = list[pIdx];
          var x, y, alpha, sz = p.sz;

          if (!st.reformStarted) {
            if (st.phase === "dispersing") {
              var td = Math.max(0, elapsed - p.disperseDelay);
              var u = Math.min(1, td / DISPERSE_DUR);
              var easeOut = 1 - Math.pow(1 - u, 2.35);
              x = p.sx + (p.mx - p.sx) * easeOut;
              y = p.sy + (p.my - p.sy) * easeOut;
              var extraFade = p.isExtra ? Math.min(1, td / 180) : particleFadeIn;
              alpha = extraFade * (0.94 - u * 0.14);
            } else {
              var fu = Math.min(1, floatElapsed / 280);
              var fEase = 1 - Math.pow(1 - fu, 2.6);
              var driftX = Math.sin(frameNow * 0.005 + p.seed) * 1.4;
              var driftY = Math.cos(frameNow * 0.0042 + p.seed * 1.3) * 1.4;
              x = p.sx + (p.mx - p.sx) * fEase + driftX;
              y = p.sy + (p.my - p.sy) * fEase + driftY;
              alpha = 0.84;
            }
          } else {
            var reformElapsed = frameNow - (st.reformAt + p.reformDelay);
            if (reformElapsed < 0) {
              var dX = Math.sin(frameNow * 0.005 + p.seed) * 1.1;
              var dY = Math.cos(frameNow * 0.0042 + p.seed * 1.3) * 1.1;
              x = p.rx + dX;
              y = p.ry + dY;
              alpha = 0.84;
            } else {
              var v = Math.min(1, reformElapsed / REFORM_DUR);
              var easeInOut = v < 0.5
                ? 8 * v * v * v * v
                : 1 - Math.pow(-2 * v + 2, 4) * 0.5;
              var liveTx = liveRect ? (liveRect.left + p.ox) : p.tx;
              var liveTy = liveRect ? (liveRect.top + p.oy) : p.ty;
              x = p.rx + (liveTx - p.rx) * easeInOut;
              y = p.ry + (liveTy - p.ry) * easeInOut;
              var settleFade = v > 0.65 ? Math.max(0, 1 - (v - 0.65) / 0.35) : 1;
              alpha = (0.84 + 0.16 * v) * settleFade;
            }
          }

          p.cx = x;
          p.cy = y;

          if (alpha > 0.03) {
            if (Math.abs(alpha - lastAlpha) > 0.04) {
              c.globalAlpha = alpha;
              lastAlpha = alpha;
            }
            c.fillRect(x - sz * 0.5, y - sz * 0.5, sz, sz);
          }
        }
      }
      c.globalAlpha = 1;
    }

    function frame(frameNow) {
      var st = activeMorph;
      if (!st) return;

      if (st.startTs === null) {
        st.startTs = frameNow;
        st.floatStartTs = frameNow;
        st.reformAt = frameNow + DISPERSE_DUR + HOLD_DUR;
        st.totalEndAt = st.reformAt + WAVE_SPAN + REFORM_DUR + 45;
      }

      langFxCtx.clearRect(0, 0, st.dim.w, st.dim.h);
      if (st.navDim && langNavCtx) langNavCtx.clearRect(0, 0, st.navDim.w, st.navDim.h);

      if (frameNow >= st.totalEndAt) {
        finishActiveMorph();
        return;
      }

      var elapsed = frameNow - st.startTs;
      if (st.phase === "dispersing" && elapsed < MELT_DUR) {
        var meltAlpha = 1 - elapsed / MELT_DUR;
        var ma2 = meltAlpha * meltAlpha;
        if (st.morphSnaps.length) {
          langFxCtx.globalAlpha = ma2;
          for (var sn = 0; sn < st.morphSnaps.length; sn++) {
            var sObj = st.morphSnaps[sn];
            langFxCtx.drawImage(sObj.canvas, sObj.x, sObj.y, sObj.w, sObj.h);
          }
        }
        if (st.navDim && langNavCtx && st.navSnaps.length) {
          langNavCtx.globalAlpha = ma2;
          for (var nsn = 0; nsn < st.navSnaps.length; nsn++) {
            var nsObj = st.navSnaps[nsn];
            langNavCtx.drawImage(nsObj.canvas, nsObj.x, nsObj.y, nsObj.w, nsObj.h);
          }
        }
      }

      if (!st.reformStarted && frameNow >= st.reformAt) {
        st.reformStarted = true;
        st.phase = "reforming";
        snapshotReformOrigins(st.groups);
        snapshotReformOrigins(st.navGroups);
      }

      if (st.reformStarted) {
        var rElapsed = frameNow - st.reformAt;
        if (!st.mistCleared && rElapsed >= REFORM_DUR * 0.55) {
          st.mistCleared = true;
          document.documentElement.classList.remove("lang-morph-mist");
        }
        if (!st.revealTriggered && rElapsed >= REFORM_DUR * 0.56) {
          st.revealTriggered = true;
          var rDur = Math.round(WAVE_SPAN + REFORM_DUR * 0.34);
          var transStr = "clip-path " + rDur + "ms linear, -webkit-clip-path " + rDur + "ms linear";
          for (var ri = 0; ri < st.revealDomEls.length; ri++) {
            var rv = st.revealDomEls[ri];
            rv.el.style.opacity = "1";
            void rv.el.offsetWidth;
            rv.el.style.transition = transStr;
            rv.el.style.clipPath = "inset(0 " + rv.endRightPx + "px 0 0)";
            rv.el.style.webkitClipPath = "inset(0 " + rv.endRightPx + "px 0 0)";
          }
        }
        if (!st.navRevealTriggered && rElapsed >= REFORM_DUR * 0.58 && st.navRevealEls.length) {
          st.navRevealTriggered = true;
          for (var ni = 0; ni < st.navRevealEls.length; ni++) {
            var nel = st.navRevealEls[ni];
            void nel.offsetWidth;
            nel.style.transition = "color 160ms ease";
            nel.style.color = "";
          }
          for (var nci = 0; nci < st.navCarets.length; nci++) {
            st.navCarets[nci].style.transition = "opacity 180ms ease, transform .22s ease";
            st.navCarets[nci].style.opacity = "";
          }
        }
      }

      if (st.groups.length) drawGroupList(langFxCtx, st.groups, frameNow, st);
      if (st.navDim && langNavCtx && st.navGroups.length) drawGroupList(langNavCtx, st.navGroups, frameNow, st);

      langMorphRaf = window.requestAnimationFrame(frame);
    }

    langMorphRaf = window.requestAnimationFrame(frame);
  }

  NS.switchLangWithParticles = switchLangWithParticles;
})();
