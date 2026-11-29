/* Ynklat's Newsroom — 主页全局小火柴人丢鱼板 🍥 & 氢弹两级爆震 💣 互动 */
(function () {
  "use strict";

  if (document.body.getAttribute("data-page") !== "home") return;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var stage = document.getElementById("stickman-stage");
  var canvas = document.getElementById("fx-canvas");
  var ctx = canvas ? canvas.getContext("2d") : null;
  var bgEl = document.getElementById("bg-layer") || document.querySelector(".bg");
  var veilEl = document.getElementById("atmo-veil");
  var quakeEl = document.getElementById("quake-layer");
  var hudEl = document.getElementById("naruto-hud");
  var countEl = document.getElementById("naruto-count");
  var msgEl = document.getElementById("naruto-msg");
  var pocketEl = document.getElementById("naruto-pocket");
  var pocketCountEl = document.getElementById("pocket-count");
  if (!stage) return;

  var MANIFEST_URL = "assets/stickmen/manifest.json";
  var STICKMEN_DIR = "assets/stickmen/";
  var POCKET_KEY = "naruto-pocket-count";
  var manifest = [];
  var svgCache = {};
  var screamSvgData = null;
  var diveSvgData = null;
  var runners = [];
  var projectiles = [];
  var blasts = [];
  var caught = 0;
  var pocketCount = 0;
  try {
    var savedPocket = parseInt(sessionStorage.getItem(POCKET_KEY) || "0", 10);
    if (savedPocket > 0) pocketCount = savedPocket;
  } catch (e) {}
  if (pocketEl && pocketCountEl && pocketCount > 0) {
    pocketCountEl.textContent = "× " + pocketCount;
    pocketEl.classList.add("is-visible");
  }

  /* 鱼板小口袋长按约 2.6 秒蓄力（从外到内线条收缩 + 贴合袋子轮廓进度条）与随机快速喷射 */
  var CHARGE_DUR = 2.6;
  var CHARGE_COLORS = [
    "rgba(243, 168, 207, ",
    "rgba(183, 159, 240, ",
    "rgba(154, 200, 250, ",
    "rgba(130, 108, 194, ",
    "rgba(240, 142, 185, "
  ];
  var charge = {
    active: false,
    pointerId: null,
    t: 0,
    startTime: 0,
    cx: 0,
    cy: 0,
    w: 84,
    h: 44,
    lines: [],
    rings: [],
    ringCooldown: 0,
    suppressClick: false,
    ejecting: false
  };

  function makeChargeLine(prog, randomPhase) {
    var a = Math.random() * Math.PI * 2;
    var outerR = 118 + Math.random() * 105;
    return {
      a: a,
      outerR: outerR,
      innerR: 22 + Math.random() * 12,
      len: 24 + Math.random() * 38,
      w: 1.3 + Math.random() * 1.6,
      speed: 0.85 + Math.random() * 0.55,
      u: randomPhase ? Math.random() : 0,
      col: CHARGE_COLORS[Math.floor(Math.random() * CHARGE_COLORS.length)]
    };
  }

  function startCharge(e) {
    if (!pocketEl || pocketCount <= 0 || charge.ejecting) return;
    if (e.button && e.button !== 0) return;
    e.preventDefault();
    var rect = pocketEl.getBoundingClientRect();
    charge.active = true;
    charge.pointerId = e.pointerId;
    charge.t = 0;
    charge.startTime = performance.now();
    charge.cx = rect.left + rect.width * 0.5;
    charge.cy = rect.top + rect.height * 0.5;
    charge.w = rect.width;
    charge.h = rect.height;
    charge.lines = [];
    for (var i = 0; i < 30; i++) {
      charge.lines.push(makeChargeLine(0, true));
    }
    charge.rings = [{ r: 138, maxR: 138, alpha: 0.5 }];
    charge.ringCooldown = 0.36;
    charge.suppressClick = false;
    pocketEl.classList.add("is-charging");
    if (pocketEl.setPointerCapture && e.pointerId !== undefined) {
      try { pocketEl.setPointerCapture(e.pointerId); } catch (err) {}
    }
  }

  function cancelCharge(fromRelease) {
    if (!charge.active) return;
    if (fromRelease && performance.now() - charge.startTime >= 240) {
      charge.suppressClick = true;
    }
    charge.active = false;
    charge.pointerId = null;
    charge.lines = [];
    charge.rings = [];
    if (pocketEl) {
      pocketEl.classList.remove("is-charging");
      pocketEl.style.transform = "";
    }
  }

  /* 沿鱼板袋子胶囊轮廓绘制闭合环绕进度条 */
  function drawPillProgress(c, cx, cy, pw, ph, prog) {
    var pad = 3.5;
    var w = pw + pad * 2;
    var h = ph + pad * 2;
    var r = h * 0.5;
    var halfS = Math.max(0, (w - h) * 0.5);
    var arcLen = Math.PI * r;
    var totalLen = halfS * 4 + arcLen * 2;

    /* 淡色底轨 */
    c.beginPath();
    c.moveTo(cx - halfS, cy - r);
    c.lineTo(cx + halfS, cy - r);
    c.arc(cx + halfS, cy, r, -Math.PI * 0.5, Math.PI * 0.5, false);
    c.lineTo(cx - halfS, cy + r);
    c.arc(cx - halfS, cy, r, Math.PI * 0.5, Math.PI * 1.5, false);
    c.closePath();
    c.strokeStyle = "rgba(183, 159, 240, 0.22)";
    c.lineWidth = 2.6;
    c.stroke();

    if (prog <= 0.001) return;
    var rem = Math.min(1, prog) * totalLen;

    var grad = c.createLinearGradient(cx - w * 0.5, cy - r, cx + w * 0.5, cy + r);
    grad.addColorStop(0, "#f09ec6");
    grad.addColorStop(0.5, "#9c82e3");
    grad.addColorStop(1, "#7db8f5");

    c.beginPath();
    c.moveTo(cx, cy - r);

    /* 1. 顶部右半段直线 */
    if (rem > 0 && halfS > 0) {
      var d1 = Math.min(rem, halfS);
      c.lineTo(cx + d1, cy - r);
      rem -= d1;
    }
    /* 2. 右侧半圆弧 */
    if (rem > 0) {
      var d2 = Math.min(rem, arcLen);
      c.arc(cx + halfS, cy, r, -Math.PI * 0.5, -Math.PI * 0.5 + d2 / r, false);
      rem -= d2;
    }
    /* 3. 底部整段直线 */
    if (rem > 0 && halfS > 0) {
      var d3 = Math.min(rem, halfS * 2);
      c.lineTo(cx + halfS - d3, cy + r);
      rem -= d3;
    }
    /* 4. 左侧半圆弧 */
    if (rem > 0) {
      var d4 = Math.min(rem, arcLen);
      c.arc(cx - halfS, cy, r, Math.PI * 0.5, Math.PI * 0.5 + d4 / r, false);
      rem -= d4;
    }
    /* 5. 顶部左半段直线回到起点 */
    if (rem > 0 && halfS > 0) {
      var d5 = Math.min(rem, halfS);
      c.lineTo(cx - halfS + d5, cy - r);
    }

    c.strokeStyle = grad;
    c.lineWidth = 3;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.stroke();
  }

  function drawChargeEffect(dt) {
    if (!ctx || !charge.active) return;
    var prog = Math.min(1, charge.t / CHARGE_DUR);
    var cx = charge.cx;
    var cy = charge.cy;

    /* 收缩光环（从外向内） */
    charge.ringCooldown -= dt;
    if (charge.ringCooldown <= 0) {
      var startR = 128 + prog * 40;
      charge.rings.push({ r: startR, maxR: startR, alpha: 0.34 + prog * 0.44 });
      charge.ringCooldown = Math.max(0.16, 0.48 - prog * 0.3);
    }

    ctx.save();
    for (var ri = charge.rings.length - 1; ri >= 0; ri--) {
      var rg = charge.rings[ri];
      rg.r -= (165 + prog * 230) * dt;
      if (rg.r <= 18) {
        charge.rings.splice(ri, 1);
        continue;
      }
      var ratio = rg.r / rg.maxR;
      var ra = Math.sin((1 - ratio) * Math.PI) * rg.alpha;
      ctx.beginPath();
      ctx.arc(cx, cy, rg.r, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(183, 159, 240, " + ra.toFixed(3) + ")";
      ctx.lineWidth = 1.2 + (1 - ratio) * 1.7;
      ctx.stroke();
    }

    /* 从外到内放射状收缩线条 */
    var speedBoost = 1 + prog * 2.1;
    for (var li = 0; li < charge.lines.length; li++) {
      var ln = charge.lines[li];
      ln.u += ln.speed * speedBoost * dt;
      if (ln.u >= 1) {
        charge.lines[li] = makeChargeLine(prog, false);
        ln = charge.lines[li];
      }
      var easeIn = ln.u * ln.u;
      var headR = ln.outerR * (1 - easeIn) + ln.innerR * easeIn;
      var tailR = Math.min(ln.outerR + 24, headR + ln.len * (0.45 + 0.55 * (1 - easeIn)) * (0.8 + prog * 0.55));
      var alpha = Math.sin(ln.u * Math.PI) * (0.44 + prog * 0.5);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ln.a) * tailR, cy + Math.sin(ln.a) * tailR);
      ctx.lineTo(cx + Math.cos(ln.a) * headR, cy + Math.sin(ln.a) * headR);
      ctx.strokeStyle = ln.col + alpha.toFixed(3) + ")";
      ctx.lineWidth = ln.w * (0.85 + prog * 0.5);
      ctx.lineCap = "round";
      ctx.stroke();
    }

    /* 贴合鱼板小袋子胶囊轮廓的环绕进度条 */
    drawPillProgress(ctx, cx, cy, charge.w, charge.h, prog);
    ctx.restore();
  }

  function eruptPocket(cx, cy) {
    var total = pocketCount;
    if (total <= 0) return;
    charge.ejecting = true;
    spawnSpark(cx, cy);

    var stepMs = Math.max(48, Math.min(110, Math.round(2200 / Math.max(1, total))));
    var fired = 0;

    function fireOne() {
      if (pocketCount <= 0) {
        charge.ejecting = false;
        if (pocketEl) pocketEl.classList.remove("is-visible");
        showHud(isEn()
          ? "Launched all " + fired + " narutomaki!"
          : "嗖嗖嗖——口袋里的 " + fired + " 颗鱼板全部射出去啦~");
        return;
      }

      pocketCount -= 1;
      fired += 1;
      if (pocketCountEl) pocketCountEl.textContent = "× " + pocketCount;
      try { sessionStorage.setItem(POCKET_KEY, String(pocketCount)); } catch (e) {}

      if (pocketEl) {
        var r = pocketEl.getBoundingClientRect();
        cx = r.left + r.width * 0.5;
        cy = r.top + r.height * 0.5;
        pocketEl.classList.remove("is-gulp");
        void pocketEl.offsetWidth;
        pocketEl.classList.add("is-gulp");
      }

      /* 随机朝屏幕上方/右上方高速射出，随后受重力自然掉落 */
      var deg = -84 + Math.random() * 62;
      var rad = (deg * Math.PI) / 180;
      var baseSpd = Math.min(1080, Math.max(660, H * 1.15));
      var spd = baseSpd * (0.72 + Math.random() * 0.46);
      var vx = Math.cos(rad) * spd;
      var vy = Math.sin(rad) * spd;
      var ay = 760 + Math.random() * 240;
      var spin = (Math.random() < 0.5 ? -1 : 1) * (280 + Math.random() * 380);
      spawnProjectile(cx, cy - 6, 1, 0.5, isEn() ? "Pocket" : "小口袋", false, {
        vx: vx,
        vy: vy,
        ay: ay,
        spin: spin
      });

      if (pocketCount > 0) {
        window.setTimeout(fireOne, stepMs);
      } else {
        window.setTimeout(function () {
          charge.ejecting = false;
          if (pocketEl && pocketCount <= 0) {
            pocketEl.classList.remove("is-visible");
          }
          showHud(isEn()
            ? "Launched all " + fired + " narutomaki!"
            : "嗖嗖嗖——口袋里的 " + fired + " 颗鱼板全部射出去啦~");
        }, 180);
      }
    }

    fireOne();
  }

  if (pocketEl) {
    pocketEl.addEventListener("pointerdown", startCharge, { passive: false });
    pocketEl.addEventListener("pointerup", function () { cancelCharge(true); });
    pocketEl.addEventListener("pointercancel", function () { cancelCharge(true); });
    pocketEl.addEventListener("lostpointercapture", function () { cancelCharge(true); });
    pocketEl.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    pocketEl.addEventListener("click", function () {
      if (charge.suppressClick) {
        charge.suppressClick = false;
        return;
      }
      if (charge.ejecting) return;
      pocketEl.classList.remove("is-gulp");
      void pocketEl.offsetWidth;
      pocketEl.classList.add("is-gulp");
      showHud(isEn()
        ? "Narutomaki Pocket · " + pocketCount + " saved!"
        : "鱼板小口袋里已经藏了 " + pocketCount + " 颗鱼板啦~");
    });
  }
  var uid = 0;
  var lastTs = 0;
  var spawnTimer = 0;
  var hudHideTimer = null;
  var veilTimer = null;

  var W = 0, H = 0, DPR = 1, canvasDirty = false;
  function resizeCanvas() {
    W = window.innerWidth;
    H = window.innerHeight;
    if (!canvas || !ctx) return;
    var maxDpr = W <= 900 ? 1 : 1.5;
    DPR = Math.min(window.devicePixelRatio || 1, maxDpr);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  /* 6 套柔和耐看的柔雾次元色板（爆炸后平滑转换 + 随机渐变角度，适配浅色/深色模式） */
  var PALETTES = [
    { stops: ["#fdf2f8", "#f2f7ff", "#f4effd"], tint: "hue-rotate(0deg)" },
    { stops: ["#fff1ec", "#fdf2f8", "#f3efff"], tint: "hue-rotate(-14deg) saturate(1.05)" },
    { stops: ["#edf7ff", "#eef3ff", "#f5eeff"], tint: "hue-rotate(18deg) saturate(1.06)" },
    { stops: ["#f4ecff", "#fceef7", "#eef5ff"], tint: "hue-rotate(10deg) saturate(1.05)" },
    { stops: ["#edfaf7", "#eef6ff", "#f4f0ff"], tint: "hue-rotate(30deg) saturate(1.04)" },
    { stops: ["#feeff5", "#f6effe", "#fff5ee"], tint: "hue-rotate(-20deg) saturate(1.06)" }
  ];
  var DARK_PALETTES = [
    { stops: ["#1b1326", "#121728", "#181329"] },
    { stops: ["#221324", "#181429", "#131a2a"] },
    { stops: ["#121a2b", "#16152a", "#1f1429"] },
    { stops: ["#1d142b", "#221426", "#131829"] },
    { stops: ["#111c26", "#131729", "#1b1428"] },
    { stops: ["#231424", "#1a1328", "#1c1724"] }
  ];
  var paletteIdx = 0;

  function shiftBackground() {
    if (!bgEl) return;
    var list = document.documentElement.getAttribute("data-theme") === "dark" ? DARK_PALETTES : PALETTES;
    var next = paletteIdx;
    while (next === paletteIdx) {
      next = Math.floor(Math.random() * list.length);
    }
    paletteIdx = next;
    var p = list[paletteIdx];
    var deg = Math.round(95 + Math.random() * 170);
    var mid = Math.round(35 + Math.random() * 30);

    bgEl.style.background =
      "linear-gradient(" + deg + "deg, " + p.stops[0] + " 0%, " + p.stops[1] + " " + mid + "%, " + p.stops[2] + " 100%)";
  }

  /* 连续阻尼地震余波 */
  var quake = { active: false, t: 0, dur: 2.35, amp: 0, phase: 0 };
  function startQuake(amp, dur) {
    quake.active = true;
    quake.t = 0;
    quake.dur = dur;
    quake.amp = amp;
    quake.phase = Math.random() * Math.PI * 2;
  }

  var FORTUNES_ZH = [
    "今天的风很温柔，你也是。",
    "慢慢来，美好的事都在路上。",
    "把小烦恼交给云朵吧。",
    "愿你此刻心里轻飘飘的。",
    "世界很大，先照顾好自己。",
    "哪怕只是发一会儿呆，也很珍贵。"
  ];
  var FORTUNES_EN = [
    "The breeze is gentle today, and so are you.",
    "Take it slow — good things are on the way.",
    "Hand your little worries over to the clouds.",
    "Hope your heart feels light right now.",
    "Big world out there — take care of yourself first.",
    "Even daydreaming for a while is precious."
  ];

  function isEn() {
    return document.documentElement.lang === "en";
  }

  function showHud(text, icon) {
    if (!hudEl || !countEl || !msgEl) return;
    if (icon === "") {
      countEl.textContent = "";
      countEl.style.display = "none";
    } else {
      countEl.textContent = icon || "🍥";
      countEl.style.display = "";
    }
    msgEl.textContent = text;
    hudEl.classList.add("is-active");
    if (hudHideTimer) window.clearTimeout(hudHideTimer);
    hudHideTimer = window.setTimeout(function () {
      hudEl.classList.remove("is-active");
    }, 4200);
  }

  function updateHud(moodName) {
    if (!moodName) return;
    var list = isEn() ? FORTUNES_EN : FORTUNES_ZH;
    var line = list[caught % list.length];
    showHud(isEn()
      ? "Bounced! · " + line
      : "颠起了「" + moodName + "」丢的鱼板 · " + line);
  }

  function getStickmanHeight() {
    var rot = document.querySelector(".hero-rotator");
    if (rot) {
      var h = rot.getBoundingClientRect().height;
      if (h > 10) return Math.max(38, Math.round(h * 0.96));
    }
    return window.innerWidth <= 720 ? 40 : 46;
  }

  /* 按需将主页文字拆分为独立字节点以实现逐字爆震（兼容中英文实时切换） */
  function splitTextNodes(el) {
    Array.prototype.slice.call(el.childNodes).forEach(function (node) {
      if (node.nodeType === 3 && node.nodeValue && node.nodeValue.trim()) {
        var frag = document.createDocumentFragment();
        Array.from(node.nodeValue).forEach(function (ch) {
          if (ch === "\n") return;
          var sp = document.createElement("span");
          sp.className = "kchar";
          sp.textContent = ch === " " ? "\u00a0" : ch;
          frag.appendChild(sp);
        });
        el.replaceChild(frag, node);
      }
    });
  }

  var charResetTimer = null;
  function shockHomepageChars(bx, by) {
    var containers = document.querySelectorAll(".hero-title, .rotator-item.is-active, .hero .lead, .site-footer .foot-row span");
    containers.forEach(splitTextNodes);
    var chars = Array.prototype.slice.call(document.querySelectorAll(".kchar"));
    if (!chars.length) return;

    var metrics = chars.map(function (ch) {
      return { ch: ch, r: ch.getBoundingClientRect() };
    });

    for (var i = 0; i < metrics.length; i++) {
      var m = metrics[i];
      if (!m.r.width && !m.r.height) continue;
      var cx = m.r.left + m.r.width / 2;
      var cy = m.r.top + m.r.height / 2;
      var dx = cx - bx;
      var dy = cy - by;
      var dist = Math.hypot(dx, dy) || 1;
      var power = Math.max(12, Math.min(40, 42 - dist * 0.03));
      m.ch.style.setProperty("--tx", ((dx / dist) * power).toFixed(1) + "px");
      m.ch.style.setProperty("--ty", ((dy / dist) * power).toFixed(1) + "px");
      m.ch.style.setProperty("--tr", (((dx / dist) * 16) * (power / 28)).toFixed(1) + "deg");
      m.ch.style.setProperty("--delay", Math.min(220, Math.round(dist * 0.28)) + "ms");
      m.ch.classList.remove("h-hit");
    }

    window.requestAnimationFrame(function () {
      for (var j = 0; j < chars.length; j++) {
        chars[j].classList.add("h-hit");
      }
    });

    if (charResetTimer) window.clearTimeout(charResetTimer);
    charResetTimer = window.setTimeout(function () {
      for (var k = 0; k < chars.length; k++) {
        chars[k].classList.remove("h-hit");
      }
    }, 2350);
  }

  /* 预处理 SVG：隔离样式并为双腿添加髋关节摆动类名 */
  function prepareSvg(rawSvg, scopeId) {
    var parser = new DOMParser();
    var doc = parser.parseFromString(rawSvg, "image/svg+xml");
    var svg = doc.querySelector("svg");
    if (!svg) return null;

    svg.removeAttribute("width");
    svg.removeAttribute("height");
    svg.setAttribute("data-sm-id", scopeId);

    var styleEl = svg.querySelector("style");
    if (styleEl && styleEl.textContent) {
      var css = styleEl.textContent;
      var scoped = css.replace(/(^|\})\s*([^{}@][^{}]*)\{/g, function (m, sep, sel) {
        var trimmed = sel.trim();
        if (!trimmed || /^(from|to|\d+%)/.test(trimmed)) return m;
        var parts = trimmed.split(",").map(function (p) {
          return 'svg[data-sm-id="' + scopeId + '"] ' + p.trim();
        });
        return sep + "\n" + parts.join(", ") + " {";
      });
      styleEl.textContent = scoped;
    }

    var paths = Array.prototype.slice.call(svg.querySelectorAll("path"));
    var legPaths = paths.filter(function (p) {
      var d = (p.getAttribute("d") || "").trim();
      return /^M\s*80[\s,]+1[23]\d/.test(d);
    });

    var hasLegs = legPaths.length >= 2;
    if (hasLegs) {
      legPaths[0].classList.add("sm-leg", "sm-leg-l");
      legPaths[1].classList.add("sm-leg", "sm-leg-r");
    }

    return {
      markup: new XMLSerializer().serializeToString(svg),
      hasLegs: hasLegs
    };
  }

  function loadStickmanSvg(entry) {
    if (svgCache[entry.file]) {
      return Promise.resolve(svgCache[entry.file]);
    }
    return fetch(STICKMEN_DIR + entry.file)
      .then(function (r) { return r.text(); })
      .then(function (txt) {
        var prepared = prepareSvg(txt, entry.id);
        svgCache[entry.file] = prepared;
        return prepared;
      })
      .catch(function () { return null; });
  }

  function spawnSpark(x, y) {
    var ring = document.createElement("span");
    ring.className = "naruto-ring";
    ring.style.left = x + "px";
    ring.style.top = y + "px";
    stage.appendChild(ring);
    window.setTimeout(function () { ring.remove(); }, 620);

    var colors = ["#f3a8cf", "#b79ff0", "#9ac8fa"];
    for (var i = 0; i < 6; i++) {
      var dot = document.createElement("span");
      dot.className = "naruto-spark";
      var ang = (Math.PI * 2 * i) / 6 + Math.random() * 0.3;
      dot.style.left = x + "px";
      dot.style.top = y + "px";
      dot.style.background = colors[i % colors.length];
      dot.style.setProperty("--dx", Math.cos(ang) * 28 + "px");
      dot.style.setProperty("--dy", Math.sin(ang) * 28 + "px");
      stage.appendChild(dot);
      (function (node) {
        window.setTimeout(function () { node.remove(); }, 540);
      })(dot);
    }
  }

  function spawnPuff(x, y) {
    var puff = document.createElement("span");
    puff.className = "sm-puff";
    puff.textContent = "💨";
    puff.style.left = x + "px";
    puff.style.top = y + "px";
    stage.appendChild(puff);
    window.setTimeout(function () { puff.remove(); }, 550);
  }

  /* 氢弹两级爆震：初爆黑核微震 → 黑白灰放射长条内缩 → 二级强震大爆 + 粉红黄灰菱形残骸 + 墨灰尘浪马赫环 + 背景换色 */
  function triggerHBomb(bx, by, moodName) {
    var maxR = Math.hypot(Math.max(bx, W - bx), Math.max(by, H - by)) * 1.2;

    if (veilEl) {
      veilEl.style.setProperty("--bx", bx + "px");
      veilEl.style.setProperty("--by", by + "px");
      veilEl.classList.add("is-dim");
      if (veilTimer) window.clearTimeout(veilTimer);
      veilTimer = window.setTimeout(function () {
        veilEl.classList.remove("is-dim");
      }, 860);
    }

    startQuake(7.5, 0.42);
    shockHomepageChars(bx, by);

    var bwPalette = [
      "rgba(18, 18, 22, ",
      "rgba(58, 60, 68, ",
      "rgba(130, 134, 144, ",
      "rgba(242, 244, 248, "
    ];
    var rays = [];
    for (var i = 0; i < 38; i++) {
      var a = (Math.PI * 2 * i) / 38 + (Math.random() - 0.5) * 0.08;
      rays.push({
        a: a,
        startR: 115 + Math.random() * 175,
        len: 36 + Math.random() * 68,
        w: 1.6 + Math.random() * 2.6,
        col: bwPalette[i % bwPalette.length]
      });
    }

    var diamondColors = [
      "#ff77b7", "#ff99c8",
      "#f03e3e", "#ff595e",
      "#ffd43b", "#ffe066",
      "#495057", "#adb5bd"
    ];
    var diamonds = [];
    for (var j = 0; j < 26; j++) {
      var da = (Math.PI * 2 * j) / 26 + (Math.random() - 0.5) * 0.22;
      var spd = 170 + Math.random() * 340;
      diamonds.push({
        x: bx, y: by,
        vx: Math.cos(da) * spd,
        vy: Math.sin(da) * spd,
        size: 6 + Math.random() * 9.5,
        rot: da + Math.PI / 4,
        vr: (Math.random() - 0.5) * 10,
        col: diamondColors[j % diamondColors.length],
        hollow: j % 5 === 0
      });
    }

    var dustArcs = [];
    for (var m = 0; m < 10; m++) {
      var baseA = (Math.PI * 2 * m) / 10 + Math.random() * 0.25;
      dustArcs.push({
        startA: baseA,
        span: 0.22 + Math.random() * 0.28,
        offsetR: (Math.random() - 0.5) * 24,
        w: 4 + Math.random() * 7,
        spin: (m % 2 === 0 ? 1 : -1) * (0.25 + Math.random() * 0.35),
        dark: m % 2 === 0
      });
    }

    var outerSparks = [];
    for (var s = 0; s < 28; s++) {
      var sa = Math.random() * Math.PI * 2;
      var sspd = 360 + Math.random() * 640;
      outerSparks.push({
        x: bx, y: by,
        vx: Math.cos(sa) * sspd,
        vy: Math.sin(sa) * sspd,
        len: 10 + Math.random() * 18,
        col: s % 3 === 0 ? "#343a40" : (s % 3 === 1 ? "#ff8fab" : "#ffd43b")
      });
    }

    blasts.push({
      x: bx, y: by,
      t: 0,
      t1: 0.36,
      t2: 0.56,
      dur: 2.78,
      maxR: maxR,
      rays: rays,
      diamonds: diamonds,
      dustArcs: dustArcs,
      outerSparks: outerSparks,
      stage2Boomed: false,
      aftershocked: false
    });

    showHud(isEn()
      ? "💥 Boom! Dimensional shockwave unleashed!"
      : "💥 轰——引爆了「" + moodName + "」丢的炸弹！", "");
  }

  function applyStage2Impulse(bx, by) {
    for (var j = 0; j < projectiles.length; j++) {
      var p = projectiles[j];
      if (p.dead) continue;
      var pdx = p.x - bx;
      var pdy = p.y - by;
      var pd = Math.hypot(pdx, pdy) || 1;
      var impulse = Math.max(180, 520 - pd * 0.55);
      p.vx += (pdx / pd) * impulse;
      p.vy += (pdy / pd) * impulse - 160;
      p.spin += (pdx >= 0 ? 1 : -1) * 340;
    }

    for (var k = 0; k < runners.length; k++) {
      var r = runners[k];
      var rcx = r.x + r.w * 0.5;
      if (r.state === "dive") {
        r.vx += (rcx >= bx ? 1 : -1) * 140;
        continue;
      }
      if (r.state === "stunned") {
        restoreRunnerVisual(r);
      }
      r.dir = rcx >= bx ? 1 : -1;
      r.state = "flee";
      r.dropped = true;
      r.el.classList.remove("is-paused", "is-screaming");
      r.el.classList.add("is-fleeing");
      r.speed = Math.max(r.speed * 1.9, 250);
      r.el.style.setProperty("--step-dur", "0.12s");
      r.inner.style.transform = "scaleX(" + r.dir + ") skewX(-12deg)";
      spawnPuff(rcx, r.y + r.h * 0.78);
    }
  }

  function drawBlast(b, dt) {
    if (!ctx) return;
    ctx.save();

    if (b.t < b.t1) {
      var p1 = b.t / b.t1;
      var expand = Math.min(1, p1 / 0.62);
      var easeOut = 1 - Math.pow(1 - expand, 3);
      var coreR = 8 + easeOut * 38;

      var miniR = 14 + easeOut * 96;
      ctx.beginPath();
      ctx.arc(b.x, b.y, miniR, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(24, 24, 30, " + (0.76 * (1 - p1 * 0.88)) + ")";
      ctx.lineWidth = Math.max(1.5, 6.5 * (1 - p1 * 0.8));
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(b.x, b.y, coreR, 0, Math.PI * 2);
      ctx.fillStyle = "#111116";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, .88)";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else if (b.t < b.t2) {
      var p2 = (b.t - b.t1) / (b.t2 - b.t1);
      var easeIn = p2 * p2;
      var coreR2 = 44 * (1 - easeIn * 0.86);

      var gIn = ctx.createRadialGradient(b.x, b.y, coreR2 * 0.5, b.x, b.y, 145 * (1 - p2 * 0.55));
      gIn.addColorStop(0, "rgba(15, 15, 20, .72)");
      gIn.addColorStop(0.5, "rgba(64, 66, 74, .22)");
      gIn.addColorStop(1, "rgba(64, 66, 74, 0)");
      ctx.fillStyle = gIn;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 145 * (1 - p2 * 0.55), 0, Math.PI * 2);
      ctx.fill();

      b.rays.forEach(function (r) {
        var curR = r.startR * (1 - easeIn * 0.92);
        var tailR = curR + r.len * (1 - p2 * 0.45);
        ctx.beginPath();
        ctx.moveTo(b.x + Math.cos(r.a) * tailR, b.y + Math.sin(r.a) * tailR);
        ctx.lineTo(b.x + Math.cos(r.a) * curR, b.y + Math.sin(r.a) * curR);
        ctx.strokeStyle = r.col + (0.88 * (0.35 + 0.65 * p2)) + ")";
        ctx.lineWidth = r.w * (1 - p2 * 0.3);
        ctx.lineCap = "round";
        ctx.stroke();
      });

      ctx.beginPath();
      ctx.arc(b.x, b.y, Math.max(5, coreR2), 0, Math.PI * 2);
      ctx.fillStyle = "#0b0b0f";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, " + (0.65 + 0.35 * p2) + ")";
      ctx.lineWidth = 2 + p2 * 2.5;
      ctx.stroke();
    } else {
      var bt = b.t - b.t2;
      var bdur = b.dur - b.t2;
      var p = bt / bdur;

      if (!b.stage2Boomed) {
        b.stage2Boomed = true;
        startQuake(20, 2.35);
        shiftBackground();
        applyStage2Impulse(b.x, b.y);
      }

      if (bt < 1.1) {
        var fp = bt / 1.1;
        var fireR = 175 * Math.pow(fp, 0.35);
        var fa = Math.max(0, 1 - Math.pow(fp, 1.35));
        var fg = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, fireR);
        fg.addColorStop(0, "rgba(255, 246, 224, " + (fa * 0.78) + ")");
        fg.addColorStop(0.28, "rgba(255, 168, 178, " + (fa * 0.5) + ")");
        fg.addColorStop(0.56, "rgba(92, 96, 108, " + (fa * 0.28) + ")");
        fg.addColorStop(1, "rgba(40, 42, 50, 0)");
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(b.x, b.y, fireR, 0, Math.PI * 2);
        ctx.fill();
      }

      if (bt < 1.25) {
        var mp = bt / 1.25;
        var waveR = Math.pow(mp, 0.52) * b.maxR;
        var wa = Math.max(0, 1 - Math.pow(mp, 1.3));

        ctx.beginPath();
        ctx.arc(b.x, b.y, waveR + 6, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(32, 34, 42, " + (wa * 0.45) + ")";
        ctx.lineWidth = Math.max(1.5, 8 * (1 - mp));
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(b.x, b.y, waveR, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(255, 255, 255, " + (wa * 0.85) + ")";
        ctx.lineWidth = Math.max(2, 26 * (1 - mp * 0.86));
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(b.x, b.y, Math.max(0, waveR - 12), 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(255, 118, 164, " + (wa * 0.48) + ")";
        ctx.lineWidth = Math.max(1.2, 10 * (1 - mp));
        ctx.stroke();

        var dustR = Math.pow(mp, 0.58) * b.maxR * 0.82;
        b.dustArcs.forEach(function (arc) {
          var a0 = arc.startA + arc.spin * bt;
          ctx.beginPath();
          ctx.arc(b.x, b.y, Math.max(6, dustR + arc.offsetR), a0, a0 + arc.span);
          ctx.strokeStyle = arc.dark
            ? "rgba(44, 46, 56, " + (wa * 0.56) + ")"
            : "rgba(148, 152, 166, " + (wa * 0.46) + ")";
          ctx.lineWidth = Math.max(1.5, arc.w * (1 - mp * 0.6));
          ctx.lineCap = "round";
          ctx.stroke();
        });
      }

      if (bt > 0.34) {
        if (!b.aftershocked) {
          b.aftershocked = true;
          quake.amp = Math.max(quake.amp, 7.5);
        }
        var ap = (bt - 0.34) / (bdur - 0.34);
        var aR = Math.pow(ap, 0.6) * b.maxR * 0.96;
        var aa = Math.max(0, (1 - ap) * 0.52);

        ctx.beginPath();
        ctx.arc(b.x, b.y, aR, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(86, 90, 104, " + (aa * 0.72) + ")";
        ctx.lineWidth = Math.max(1.5, 14 * (1 - ap));
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(b.x, b.y, Math.max(0, aR - 9), 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(255, 152, 192, " + (aa * 0.65) + ")";
        ctx.lineWidth = Math.max(1, 7 * (1 - ap));
        ctx.stroke();
      }

      var dDrag = Math.pow(0.055, dt);
      var da = Math.max(0, 1 - Math.pow(p, 1.15));
      b.diamonds.forEach(function (d) {
        d.vx *= dDrag;
        d.vy *= dDrag;
        d.vy += 24 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.rot += d.vr * dt;

        var sz = d.size * (1 - p * 0.35);
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.rot);
        ctx.globalAlpha = da;
        ctx.beginPath();
        ctx.moveTo(0, -sz);
        ctx.lineTo(sz * 0.78, 0);
        ctx.lineTo(0, sz);
        ctx.lineTo(-sz * 0.78, 0);
        ctx.closePath();
        if (d.hollow) {
          ctx.strokeStyle = d.col;
          ctx.lineWidth = 2;
          ctx.stroke();
        } else {
          ctx.fillStyle = d.col;
          ctx.fill();
        }
        ctx.restore();
      });

      var sDrag = Math.pow(0.08, dt);
      var sa2 = Math.max(0, 1 - Math.pow(p * 1.4, 1.2));
      if (sa2 > 0.01) {
        b.outerSparks.forEach(function (sp) {
          sp.vx *= sDrag;
          sp.vy *= sDrag;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          var ang = Math.atan2(sp.vy, sp.vx);
          ctx.save();
          ctx.globalAlpha = sa2 * 0.85;
          ctx.strokeStyle = sp.col;
          ctx.lineWidth = 2;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(sp.x, sp.y);
          ctx.lineTo(sp.x - Math.cos(ang) * sp.len * sa2, sp.y - Math.sin(ang) * sp.len * sa2);
          ctx.stroke();
          ctx.restore();
        });
      }
    }

    ctx.restore();
  }

  function spawnProjectile(x, y, dir, anger, moodName, isBomb, customVel) {
    var el = document.createElement("button");
    el.type = "button";
    el.className = "naruto-item" + (isBomb ? " is-bomb" : "");
    el.textContent = isBomb ? "💣" : "🍥";
    el.setAttribute(
      "aria-label",
      isBomb
        ? (isEn() ? "Detonate bomb" : "点爆炸弹")
        : (isEn() ? "Bounce narutomaki" : "点一下弹起鱼板")
    );

    var vy = customVel && customVel.vy !== undefined ? customVel.vy : -(155 + anger * 165);
    var ay = customVel && customVel.ay !== undefined ? customVel.ay : (230 + anger * 500);
    var vx = customVel && customVel.vx !== undefined ? customVel.vx : (dir * (48 + anger * 78) + (Math.random() - 0.5) * 26);
    var spin = customVel && customVel.spin !== undefined ? customVel.spin : (dir * (110 + anger * 340));

    var item = {
      el: el,
      isBomb: isBomb,
      x: x,
      y: y,
      vx: vx,
      vy: vy,
      ay: ay,
      rot: 0,
      spin: spin,
      taps: 0,
      bounceLock: 0,
      justBounced: false,
      dead: false
    };

    function collectIntoPocket(sx, sy, mName) {
      if (!pocketEl || !pocketCountEl) return;
      pocketEl.classList.add("is-visible");

      var rect = pocketEl.getBoundingClientRect();
      var tx = rect.left + 22;
      var ty = rect.top + rect.height / 2;

      var flyer = document.createElement("span");
      flyer.className = "naruto-fly";
      flyer.textContent = "🍥";
      document.body.appendChild(flyer);

      var startTime = performance.now();
      var flyDur = 460;
      var cx = (sx + tx) * 0.5 - 30;
      var cy = Math.min(sy, ty) - 70;

      function stepFly(now) {
        var u = Math.min(1, (now - startTime) / flyDur);
        var ease = 1 - Math.pow(1 - u, 3);
        var inv = 1 - ease;
        var px = inv * inv * sx + 2 * inv * ease * cx + ease * ease * tx;
        var py = inv * inv * sy + 2 * inv * ease * cy + ease * ease * ty;
        var sc = 1 - ease * 0.55;
        var rot = ease * 380;
        flyer.style.transform = "translate3d(" + (px - 12).toFixed(1) + "px, " + (py - 12).toFixed(1) + "px, 0) scale(" + sc.toFixed(2) + ") rotate(" + rot.toFixed(0) + "deg)";
        flyer.style.opacity = String(1 - Math.max(0, (u - 0.78) / 0.22));
        if (u < 1) {
          window.requestAnimationFrame(stepFly);
        } else {
          flyer.remove();
          pocketCount += 1;
          pocketCountEl.textContent = "× " + pocketCount;
          try { sessionStorage.setItem(POCKET_KEY, String(pocketCount)); } catch (e) {}

          pocketEl.classList.remove("is-gulp");
          void pocketEl.offsetWidth;
          pocketEl.classList.add("is-gulp");

          var plus = document.createElement("span");
          plus.className = "pocket-plus";
          plus.textContent = "+1";
          plus.style.left = (tx + 28) + "px";
          plus.style.top = (ty - 14) + "px";
          document.body.appendChild(plus);
          window.setTimeout(function () { plus.remove(); }, 720);

          showHud(isEn()
            ? "Saved into Narutomaki Pocket! (×" + pocketCount + ")"
            : "连点 3 次！已把「" + mName + "」的鱼板收进小口袋（×" + pocketCount + "）");
        }
      }
      window.requestAnimationFrame(stepFly);
    }

    function handleTap(e) {
      e.preventDefault();
      e.stopPropagation();
      if (item.dead) return;

      if (item.isBomb) {
        item.dead = true;
        el.remove();
        triggerHBomb(item.x, item.y, moodName);
        return;
      }

      var now = performance.now();
      if (now - item.bounceLock < 90) return;
      item.bounceLock = now;

      item.taps += 1;
      spawnSpark(item.x, item.y);
      caught += 1;

      if (item.taps >= 3) {
        item.dead = true;
        el.remove();
        collectIntoPocket(item.x, item.y, moodName);
        return;
      }

      item.vy = -(320 + Math.random() * 70);
      item.vx = (Math.random() - 0.5) * 110;
      item.ay = 420;
      item.spin = (Math.random() < 0.5 ? -1 : 1) * (200 + Math.random() * 180);
      item.y -= 6;
      item.justBounced = true;

      el.style.transform =
        "translate3d(" + item.x.toFixed(1) + "px, " + item.y.toFixed(1) + "px, 0) rotate(" + item.rot.toFixed(0) + "deg)";

      updateHud(moodName);
    }

    el.addEventListener("pointerdown", handleTap, { passive: false });

    el.style.transform = "translate3d(" + x + "px, " + y + "px, 0)";
    stage.appendChild(el);
    projectiles.push(item);
  }

  var SCREAM_ZH = ["啊——!!", "呀!!", "呜哇!!"];
  var SCREAM_EN = ["AAA!!", "EEK!!", "WHOA!!"];
  var DIVE_ZH = ["啊————！", "我跳啦——！", "呜哇———！"];
  var DIVE_EN = ["WAAA—!", "GERONIMO—!", "AAAHH—!"];

  function spawnScreamTag(x, y, isDive) {
    var list = isDive ? (isEn() ? DIVE_EN : DIVE_ZH) : (isEn() ? SCREAM_EN : SCREAM_ZH);
    var tag = document.createElement("span");
    tag.className = "sm-scream-tag" + (isDive ? " is-dive" : "");
    tag.textContent = list[Math.floor(Math.random() * list.length)];
    tag.style.left = x + "px";
    tag.style.top = y + "px";
    stage.appendChild(tag);
    window.setTimeout(function () { tag.remove(); }, 1100);
  }

  function applyRunnerVisual(r, svgData) {
    if (!svgData) return;
    r.inner.innerHTML = svgData.markup;
    r.el.classList.toggle("has-legs", !!svgData.hasLegs);
    r.el.classList.toggle("no-legs", !svgData.hasLegs);
  }

  function restoreRunnerVisual(r) {
    r.inner.innerHTML = r.origMarkup;
    r.el.classList.toggle("has-legs", !!r.origHasLegs);
    r.el.classList.toggle("no-legs", !r.origHasLegs);
  }

  function handleRunnerTap(r, e) {
    e.preventDefault();
    e.stopPropagation();
    if (r.state === "dive") return;
    var now = performance.now();
    if (now - r.lastTap < 80) return;
    r.lastTap = now;

    if (r.state !== "stunned") {
      /* 第一下点击：迟钝地停在原地发愣一小拍，随后发出尖叫动作 */
      r.state = "stunned";
      r.stunTimer = 0;
      r.screamAt = 0.25 + Math.random() * 0.09;
      r.stunDuration = 2.65 + Math.random() * 0.45;
      r.screamed = false;
      r.el.classList.add("is-paused");
      r.el.classList.remove("is-fleeing", "is-screaming");
      r.inner.style.transform = "scaleX(" + r.dir + ")";
    } else {
      /* 第二下点击：向前纵身跳起，随后像跳楼一样向下俯冲掉落 */
      r.state = "dive";
      r.diveTime = 0;
      r.vx = r.dir * (175 + Math.random() * 55);
      r.vy = -(285 + Math.random() * 45);
      r.ay = 1150;
      r.rot = r.dir * 18;
      r.el.classList.remove("is-paused", "is-screaming");
      r.el.classList.add("is-diving", "is-fleeing");
      r.el.style.setProperty("--step-dur", "0.09s");
      r.inner.style.transform = "scaleX(" + r.dir + ")";
      if (diveSvgData) {
        applyRunnerVisual(r, diveSvgData);
      } else if (screamSvgData) {
        applyRunnerVisual(r, screamSvgData);
      }
      spawnPuff(r.x + r.w * 0.5, r.y + r.h * 0.82);
      spawnScreamTag(r.x + r.w * 0.5, r.y - 6, true);
      showHud(isEn()
        ? "Took a dramatic leap off the screen!"
        : "「" + r.moodName + "」纵身一跃跳下去啦…", "🏃");
    }
  }

  function spawnRunner() {
    var maxRunners = window.innerWidth <= 720 ? 3 : 4;
    if (!manifest.length || runners.length >= maxRunners) return;
    var entry = manifest[Math.floor(Math.random() * manifest.length)];
    loadStickmanSvg(entry).then(function (data) {
      if (!data || document.hidden) return;
      var vw = window.innerWidth;
      var vh = window.innerHeight;
      var h = getStickmanHeight();
      var w = Math.round(h * 0.8);

      var happiness = (entry.mood - 1) / 49;
      var anger = 1 - happiness;

      var bombChance = entry.mood <= 30 ? 0.10 + ((31 - entry.mood) / 30) * 0.65 : 0;
      var willThrowBomb = Math.random() < bombChance;

      var fromLeft = Math.random() < 0.5;
      var dir = fromLeft ? 1 : -1;
      var startX = fromLeft ? -w - 10 : vw + 10;
      var y = Math.round(vh * (0.24 + Math.random() * 0.38));
      var dropX = Math.round(vw * (0.16 + Math.random() * 0.68));

      var walkSpeed = 42 + happiness * 135;
      var fleeAccel = 220 + happiness * 460;

      var wrap = document.createElement("div");
      wrap.className = "sm-runner" + (data.hasLegs ? " has-legs" : " no-legs");
      wrap.style.width = w + "px";
      wrap.style.height = h + "px";

      var inner = document.createElement("div");
      inner.className = "sm-body";
      inner.innerHTML = data.markup;
      wrap.appendChild(inner);

      var stepDur = Math.max(0.16, 0.54 - happiness * 0.32).toFixed(2) + "s";
      wrap.style.setProperty("--step-dur", stepDur);
      wrap.style.transform = "translate3d(" + startX + "px, " + y + "px, 0)";
      inner.style.transform = "scaleX(" + dir + ")";

      var runner = {
        id: ++uid,
        el: wrap,
        inner: inner,
        origMarkup: data.markup,
        origHasLegs: data.hasLegs,
        x: startX,
        y: y,
        w: w,
        h: h,
        dir: dir,
        dropX: dropX,
        speed: walkSpeed,
        fleeAccel: fleeAccel,
        anger: anger,
        happiness: happiness,
        moodName: entry.name,
        willThrowBomb: willThrowBomb,
        state: "walk",
        pauseLeft: 0,
        dropped: false,
        lastTap: 0,
        stunTimer: 0,
        screamAt: 0,
        stunDuration: 0,
        screamed: false,
        diveTime: 0,
        vx: 0,
        vy: 0,
        ay: 0,
        rot: 0
      };

      wrap.addEventListener("pointerdown", function (e) {
        handleRunnerTap(runner, e);
      }, { passive: false });

      stage.appendChild(wrap);
      runners.push(runner);
    });
  }

  function tick(ts) {
    if (!lastTs) lastTs = ts;
    var dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    if (!document.hidden) {
      /* 连续阻尼余震 */
      if (quake.active && quakeEl) {
        quake.t += dt;
        if (quake.t >= quake.dur) {
          quake.active = false;
          quakeEl.style.transform = "";
        } else {
          var q = quake.t / quake.dur;
          var decay = Math.exp(-3.1 * q) * (1 - q);
          var freq = 40 - q * 26;
          var ox = Math.sin(quake.t * freq + quake.phase) * quake.amp * decay;
          var oy = Math.cos(quake.t * freq * 0.81 + quake.phase * 1.6) * quake.amp * 0.82 * decay;
          var orot = Math.sin(quake.t * freq * 0.52) * 0.8 * decay;
          quakeEl.style.transform =
            "translate3d(" + ox.toFixed(2) + "px, " + oy.toFixed(2) + "px, 0) rotate(" + orot.toFixed(3) + "deg)";
        }
      }

      /* 长按鱼板袋子蓄力推进与轻微震颤（按真实经过时间计时，不受帧率波动拖慢） */
      if (charge.active) {
        charge.t = (performance.now() - charge.startTime) / 1000;
        var prog = Math.min(1, charge.t / CHARGE_DUR);
        if (pocketEl) {
          var vib = prog * prog * 4.5;
          var vx = (Math.random() - 0.5) * 2 * vib;
          var vy = (Math.random() - 0.5) * 2 * vib;
          var sc = 1 - prog * 0.08 + Math.sin(charge.t * (10 + prog * 28)) * 0.025 * prog;
          pocketEl.style.transform =
            "translate3d(" + vx.toFixed(1) + "px, " + vy.toFixed(1) + "px, 0) scale(" + sc.toFixed(3) + ")";
        }
        if (charge.t >= CHARGE_DUR) {
          var eruptX = charge.cx;
          var eruptY = charge.cy;
          charge.active = false;
          charge.pointerId = null;
          charge.suppressClick = true;
          charge.lines = [];
          charge.rings = [];
          if (pocketEl) {
            pocketEl.classList.remove("is-charging");
            pocketEl.style.transform = "";
          }
          eruptPocket(eruptX, eruptY);
        }
      }

      /* 绘制氢弹两级爆震 + 长按蓄力线条收缩画布 */
      if (ctx && (blasts.length > 0 || charge.active || canvasDirty)) {
        ctx.clearRect(0, 0, W, H);
        canvasDirty = blasts.length > 0 || charge.active;
        for (var bIdx = blasts.length - 1; bIdx >= 0; bIdx--) {
          var b = blasts[bIdx];
          b.t += dt;
          if (b.t >= b.dur) {
            blasts.splice(bIdx, 1);
            continue;
          }
          drawBlast(b, dt);
        }
        if (charge.active) {
          drawChargeEffect(dt);
        }
      }

      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnRunner();
        spawnTimer = 1.7 + Math.random() * 2.1;
      }

      var vw = window.innerWidth;
      var vh = window.innerHeight;

      for (var i = runners.length - 1; i >= 0; i--) {
        var r = runners[i];
        if (r.state === "walk") {
          r.x += r.dir * r.speed * dt;
          var reached = r.dir > 0 ? r.x >= r.dropX : r.x <= r.dropX;
          if (reached && !r.dropped) {
            r.dropped = true;
            r.state = "pause";
            r.pauseLeft = 0.42 + Math.random() * 0.22;
            r.el.classList.add("is-paused");
            spawnProjectile(
              r.x + r.w * 0.5,
              r.y + r.h * 0.35,
              r.dir,
              r.anger,
              r.moodName,
              r.willThrowBomb
            );
          }
        } else if (r.state === "pause") {
          r.pauseLeft -= dt;
          if (r.pauseLeft <= 0) {
            r.state = "flee";
            r.el.classList.remove("is-paused");
            spawnPuff(r.x + r.w * 0.5, r.y + r.h * 0.78);
            if (Math.random() < 0.55) {
              r.dir = -r.dir;
            }
            r.speed = Math.max(r.speed * 1.85, 120 + r.happiness * 145);
            r.el.classList.add("is-fleeing");
            r.el.style.setProperty("--step-dur", Math.max(0.11, 0.24 - r.happiness * 0.1).toFixed(2) + "s");
            r.inner.style.transform = "scaleX(" + r.dir + ") skewX(-10deg)";
          }
        } else if (r.state === "stunned") {
          r.stunTimer += dt;
          if (!r.screamed && r.stunTimer >= r.screamAt) {
            r.screamed = true;
            if (screamSvgData) {
              applyRunnerVisual(r, screamSvgData);
            }
            r.el.classList.add("is-screaming");
            spawnScreamTag(r.x + r.w * 0.5, r.y - 8, false);
          }
          if (r.stunTimer >= r.stunDuration) {
            restoreRunnerVisual(r);
            r.state = "flee";
            r.dropped = true;
            r.el.classList.remove("is-paused", "is-screaming");
            spawnPuff(r.x + r.w * 0.5, r.y + r.h * 0.78);
            r.speed = Math.max(r.speed * 1.85, 135 + r.happiness * 140);
            r.el.classList.add("is-fleeing");
            r.el.style.setProperty("--step-dur", "0.14s");
            r.inner.style.transform = "scaleX(" + r.dir + ") skewX(-10deg)";
          }
        } else if (r.state === "dive") {
          r.diveTime += dt;
          r.vx *= Math.pow(0.45, dt);
          r.vy += r.ay * dt;
          r.x += r.vx * dt;
          r.y += r.vy * dt;
          var pitch = r.vy < 0
            ? 16 + (1 + r.vy / 320) * 34
            : 50 + Math.min(1, r.vy / 560) * 102;
          var wobble = Math.sin(r.diveTime * 26) * 7;
          r.rot = r.dir * pitch + wobble;
          r.el.style.transform =
            "translate3d(" + r.x.toFixed(1) + "px, " + r.y.toFixed(1) + "px, 0) rotate(" + r.rot.toFixed(1) + "deg)";
          if (r.y > vh + 110) {
            r.el.remove();
            runners.splice(i, 1);
          }
          continue;
        } else {
          r.speed += r.fleeAccel * dt;
          r.x += r.dir * r.speed * dt;
        }

        r.el.style.transform = "translate3d(" + r.x.toFixed(1) + "px, " + r.y + "px, 0)";

        if (r.x < -r.w - 90 || r.x > vw + 90) {
          r.el.remove();
          runners.splice(i, 1);
        }
      }

      for (var j = projectiles.length - 1; j >= 0; j--) {
        var n = projectiles[j];
        if (n.dead) {
          projectiles.splice(j, 1);
          continue;
        }
        if (n.justBounced) {
          n.justBounced = false;
        } else {
          n.vy += n.ay * dt;
        }
        n.x += n.vx * dt;
        n.y += n.vy * dt;
        n.rot += n.spin * dt;

        if (n.x < 20 && n.vx < 0) {
          n.x = 20;
          n.vx = -n.vx * 0.72;
        } else if (n.x > vw - 20 && n.vx > 0) {
          n.x = vw - 20;
          n.vx = -n.vx * 0.72;
        }

        n.el.style.transform =
          "translate3d(" + n.x.toFixed(1) + "px, " + n.y.toFixed(1) + "px, 0) rotate(" + n.rot.toFixed(0) + "deg)";

        if (n.y > vh + 60) {
          n.el.remove();
          projectiles.splice(j, 1);
        }
      }
    }

    window.requestAnimationFrame(tick);
  }

  fetch(MANIFEST_URL)
    .then(function (r) { return r.json(); })
    .then(function (list) {
      if (!Array.isArray(list) || !list.length) return;
      manifest = list;
      for (var mi = 0; mi < list.length; mi++) {
        if (list[mi].file === "22-shocked.svg") {
          loadStickmanSvg(list[mi]).then(function (d) { screamSvgData = d; });
        } else if (list[mi].file === "08-terrified.svg") {
          loadStickmanSvg(list[mi]).then(function (d) { diveSvgData = d; });
        }
      }
      spawnTimer = 0.45;
      window.requestAnimationFrame(tick);
    })
    .catch(function () {});
})();
