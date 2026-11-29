/* Ynklat's Newsroom — 主页小火柴人丢鱼板 🍥 / 炸弹 💣 互动玩法与口袋收纳 */
(function () {
  "use strict";

  if (document.body.getAttribute("data-page") !== "home") return;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var NS = window.Newsroom = window.Newsroom || {};
  var FX = NS.StickmenFX;
  var stage = document.getElementById("stickman-stage");
  var hudEl = document.getElementById("naruto-hud");
  var countEl = document.getElementById("naruto-count");
  var msgEl = document.getElementById("naruto-msg");
  var pocketEl = document.getElementById("naruto-pocket");
  var pocketCountEl = document.getElementById("pocket-count");
  if (!stage || !FX) return;

  var MANIFEST_URL = "assets/stickmen/manifest.json";
  var STICKMEN_DIR = "assets/stickmen/";
  var POCKET_KEY = "naruto-pocket-count";

  var manifest = [];
  var svgCache = {};
  var screamSvgData = null;
  var diveSvgData = null;
  var runners = [];
  var projectiles = [];
  var caught = 0;
  var pocketCount = 0;
  var uid = 0;
  var lastTs = 0;
  var spawnTimer = 0;
  var hudHideTimer = null;

  try {
    var savedPocket = parseInt(sessionStorage.getItem(POCKET_KEY) || "0", 10);
    if (savedPocket > 0) pocketCount = savedPocket;
  } catch (e) {}
  if (pocketEl && pocketCountEl && pocketCount > 0) {
    pocketCountEl.textContent = "× " + pocketCount;
    pocketEl.classList.add("is-visible");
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
  var SCREAM_ZH = ["啊——!!", "呀!!", "呜哇!!"];
  var SCREAM_EN = ["AAA!!", "EEK!!", "WHOA!!"];
  var DIVE_ZH = ["啊————！", "我跳啦——！", "呜哇———！"];
  var DIVE_EN = ["WAAA—!", "GERONIMO—!", "AAAHH—!"];

  function isEn() { return document.documentElement.lang === "en"; }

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
      var scoped = styleEl.textContent.replace(/(^|\})\s*([^{}@][^{}]*)\{/g, function (m, sep, sel) {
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

    return { markup: new XMLSerializer().serializeToString(svg), hasLegs: hasLegs };
  }

  function loadStickmanSvg(entry) {
    if (svgCache[entry.file]) return Promise.resolve(svgCache[entry.file]);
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
      (function (node) { window.setTimeout(function () { node.remove(); }, 540); })(dot);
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
      if (r.state === "dive") { r.vx += (rcx >= bx ? 1 : -1) * 140; continue; }
      if (r.state === "stunned") restoreRunnerVisual(r);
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

  /* 鱼板小口袋蓄力满槽喷射 */
  function eruptPocket(cx, cy) {
    var total = pocketCount;
    if (total <= 0) return;
    FX.charge.ejecting = true;
    spawnSpark(cx, cy);

    var stepMs = Math.max(48, Math.min(110, Math.round(2200 / Math.max(1, total))));
    var fired = 0;

    function fireOne() {
      if (pocketCount <= 0) {
        FX.charge.ejecting = false;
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

      var size = FX.getSize();
      var deg = -84 + Math.random() * 62;
      var rad = (deg * Math.PI) / 180;
      var baseSpd = Math.min(1080, Math.max(660, size.h * 1.15));
      var spd = baseSpd * (0.72 + Math.random() * 0.46);
      spawnProjectile(cx, cy - 6, 1, 0.5, isEn() ? "Pocket" : "小口袋", false, {
        vx: Math.cos(rad) * spd,
        vy: Math.sin(rad) * spd,
        ay: 760 + Math.random() * 240,
        spin: (Math.random() < 0.5 ? -1 : 1) * (280 + Math.random() * 380)
      });

      if (pocketCount > 0) {
        window.setTimeout(fireOne, stepMs);
      } else {
        window.setTimeout(function () {
          FX.charge.ejecting = false;
          if (pocketEl && pocketCount <= 0) pocketEl.classList.remove("is-visible");
          showHud(isEn()
            ? "Launched all " + fired + " narutomaki!"
            : "嗖嗖嗖——口袋里的 " + fired + " 颗鱼板全部射出去啦~");
        }, 180);
      }
    }
    fireOne();
  }

  if (pocketEl) {
    pocketEl.addEventListener("pointerdown", function (e) {
      if (pocketCount <= 0 || FX.charge.ejecting) return;
      if (e.button && e.button !== 0) return;
      e.preventDefault();
      FX.startCharge(pocketEl, e);
    }, { passive: false });
    pocketEl.addEventListener("pointerup", function () { FX.cancelCharge(pocketEl, true); });
    pocketEl.addEventListener("pointercancel", function () { FX.cancelCharge(pocketEl, true); });
    pocketEl.addEventListener("lostpointercapture", function () { FX.cancelCharge(pocketEl, true); });
    pocketEl.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    pocketEl.addEventListener("click", function () {
      if (FX.charge.suppressClick) { FX.charge.suppressClick = false; return; }
      if (FX.charge.ejecting) return;
      pocketEl.classList.remove("is-gulp");
      void pocketEl.offsetWidth;
      pocketEl.classList.add("is-gulp");
      showHud(isEn()
        ? "Narutomaki Pocket · " + pocketCount + " saved!"
        : "鱼板小口袋里已经藏了 " + pocketCount + " 颗鱼板啦~");
    });
  }

  function spawnProjectile(x, y, dir, anger, moodName, isBomb, customVel) {
    var el = document.createElement("button");
    el.type = "button";
    el.className = "naruto-item" + (isBomb ? " is-bomb" : "");
    el.textContent = isBomb ? "💣" : "🍥";
    el.setAttribute("aria-label", isBomb
      ? (isEn() ? "Detonate bomb" : "点爆炸弹")
      : (isEn() ? "Bounce narutomaki" : "点一下弹起鱼板"));

    var item = {
      el: el, isBomb: isBomb, x: x, y: y,
      vx: customVel && customVel.vx !== undefined ? customVel.vx : (dir * (48 + anger * 78) + (Math.random() - 0.5) * 26),
      vy: customVel && customVel.vy !== undefined ? customVel.vy : -(155 + anger * 165),
      ay: customVel && customVel.ay !== undefined ? customVel.ay : (230 + anger * 500),
      rot: 0,
      spin: customVel && customVel.spin !== undefined ? customVel.spin : (dir * (110 + anger * 340)),
      taps: 0, bounceLock: 0, justBounced: false, dead: false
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

    el.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (item.dead) return;

      if (item.isBomb) {
        item.dead = true;
        el.remove();
        FX.triggerHBomb(item.x, item.y);
        showHud(isEn()
          ? "💥 Boom! Dimensional shockwave unleashed!"
          : "💥 轰——引爆了「" + moodName + "」丢的炸弹！", "");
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
    }, { passive: false });

    el.style.transform = "translate3d(" + x + "px, " + y + "px, 0)";
    stage.appendChild(el);
    projectiles.push(item);
  }

  function handleRunnerTap(r, e) {
    e.preventDefault();
    e.stopPropagation();
    if (r.state === "dive") return;
    var now = performance.now();
    if (now - r.lastTap < 80) return;
    r.lastTap = now;

    if (r.state !== "stunned") {
      r.state = "stunned";
      r.stunTimer = 0;
      r.screamAt = 0.25 + Math.random() * 0.09;
      r.stunDuration = 2.65 + Math.random() * 0.45;
      r.screamed = false;
      r.el.classList.add("is-paused");
      r.el.classList.remove("is-fleeing", "is-screaming");
      r.inner.style.transform = "scaleX(" + r.dir + ")";
    } else {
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
      if (diveSvgData) applyRunnerVisual(r, diveSvgData);
      else if (screamSvgData) applyRunnerVisual(r, screamSvgData);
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
      var fromLeft = Math.random() < 0.5;
      var dir = fromLeft ? 1 : -1;
      var startX = fromLeft ? -w - 10 : vw + 10;
      var y = Math.round(vh * (0.24 + Math.random() * 0.38));

      var wrap = document.createElement("div");
      wrap.className = "sm-runner" + (data.hasLegs ? " has-legs" : " no-legs");
      wrap.style.width = w + "px";
      wrap.style.height = h + "px";
      var inner = document.createElement("div");
      inner.className = "sm-body";
      inner.innerHTML = data.markup;
      wrap.appendChild(inner);

      wrap.style.setProperty("--step-dur", Math.max(0.16, 0.54 - happiness * 0.32).toFixed(2) + "s");
      wrap.style.transform = "translate3d(" + startX + "px, " + y + "px, 0)";
      inner.style.transform = "scaleX(" + dir + ")";

      var runner = {
        id: ++uid, el: wrap, inner: inner, origMarkup: data.markup, origHasLegs: data.hasLegs,
        x: startX, y: y, w: w, h: h, dir: dir,
        dropX: Math.round(vw * (0.16 + Math.random() * 0.68)),
        speed: 42 + happiness * 135, fleeAccel: 220 + happiness * 460,
        anger: anger, happiness: happiness, moodName: entry.name,
        willThrowBomb: Math.random() < bombChance,
        state: "walk", pauseLeft: 0, dropped: false, lastTap: 0,
        stunTimer: 0, screamAt: 0, stunDuration: 0, screamed: false,
        diveTime: 0, vx: 0, vy: 0, ay: 0, rot: 0
      };

      wrap.addEventListener("pointerdown", function (e) { handleRunnerTap(runner, e); }, { passive: false });
      stage.appendChild(wrap);
      runners.push(runner);
    });
  }

  function tick(ts) {
    if (!lastTs) lastTs = ts;
    var dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    if (!document.hidden) {
      FX.stepQuake(dt);

      if (FX.charge.active) {
        FX.charge.t = (performance.now() - FX.charge.startTime) / 1000;
        var prog = Math.min(1, FX.charge.t / FX.CHARGE_DUR);
        if (pocketEl) {
          var vib = prog * prog * 4.5;
          var vx = (Math.random() - 0.5) * 2 * vib;
          var vy = (Math.random() - 0.5) * 2 * vib;
          var sc = 1 - prog * 0.08 + Math.sin(FX.charge.t * (10 + prog * 28)) * 0.025 * prog;
          pocketEl.style.transform = "translate3d(" + vx.toFixed(1) + "px, " + vy.toFixed(1) + "px, 0) scale(" + sc.toFixed(3) + ")";
        }
        if (FX.charge.t >= FX.CHARGE_DUR) {
          var eruptX = FX.charge.cx;
          var eruptY = FX.charge.cy;
          FX.cancelCharge(pocketEl, false);
          FX.charge.suppressClick = true;
          eruptPocket(eruptX, eruptY);
        }
      }

      FX.renderFrame(dt, applyStage2Impulse);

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
          if ((r.dir > 0 ? r.x >= r.dropX : r.x <= r.dropX) && !r.dropped) {
            r.dropped = true;
            r.state = "pause";
            r.pauseLeft = 0.42 + Math.random() * 0.22;
            r.el.classList.add("is-paused");
            spawnProjectile(r.x + r.w * 0.5, r.y + r.h * 0.35, r.dir, r.anger, r.moodName, r.willThrowBomb);
          }
        } else if (r.state === "pause") {
          r.pauseLeft -= dt;
          if (r.pauseLeft <= 0) {
            r.state = "flee";
            r.el.classList.remove("is-paused");
            spawnPuff(r.x + r.w * 0.5, r.y + r.h * 0.78);
            if (Math.random() < 0.55) r.dir = -r.dir;
            r.speed = Math.max(r.speed * 1.85, 120 + r.happiness * 145);
            r.el.classList.add("is-fleeing");
            r.el.style.setProperty("--step-dur", Math.max(0.11, 0.24 - r.happiness * 0.1).toFixed(2) + "s");
            r.inner.style.transform = "scaleX(" + r.dir + ") skewX(-10deg)";
          }
        } else if (r.state === "stunned") {
          r.stunTimer += dt;
          if (!r.screamed && r.stunTimer >= r.screamAt) {
            r.screamed = true;
            if (screamSvgData) applyRunnerVisual(r, screamSvgData);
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
          var pitch = r.vy < 0 ? 16 + (1 + r.vy / 320) * 34 : 50 + Math.min(1, r.vy / 560) * 102;
          r.rot = r.dir * pitch + Math.sin(r.diveTime * 26) * 7;
          r.el.style.transform = "translate3d(" + r.x.toFixed(1) + "px, " + r.y.toFixed(1) + "px, 0) rotate(" + r.rot.toFixed(1) + "deg)";
          if (r.y > vh + 110) { r.el.remove(); runners.splice(i, 1); }
          continue;
        } else {
          r.speed += r.fleeAccel * dt;
          r.x += r.dir * r.speed * dt;
        }

        r.el.style.transform = "translate3d(" + r.x.toFixed(1) + "px, " + r.y + "px, 0)";
        if (r.x < -r.w - 90 || r.x > vw + 90) { r.el.remove(); runners.splice(i, 1); }
      }

      for (var j = projectiles.length - 1; j >= 0; j--) {
        var n = projectiles[j];
        if (n.dead) { projectiles.splice(j, 1); continue; }
        if (n.justBounced) n.justBounced = false;
        else n.vy += n.ay * dt;
        n.x += n.vx * dt;
        n.y += n.vy * dt;
        n.rot += n.spin * dt;

        if (n.x < 20 && n.vx < 0) { n.x = 20; n.vx = -n.vx * 0.72; }
        else if (n.x > vw - 20 && n.vx > 0) { n.x = vw - 20; n.vx = -n.vx * 0.72; }

        n.el.style.transform = "translate3d(" + n.x.toFixed(1) + "px, " + n.y.toFixed(1) + "px, 0) rotate(" + n.rot.toFixed(0) + "deg)";
        if (n.y > vh + 60) { n.el.remove(); projectiles.splice(j, 1); }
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
        if (list[mi].file === "22-shocked.svg") loadStickmanSvg(list[mi]).then(function (d) { screamSvgData = d; });
        else if (list[mi].file === "08-terrified.svg") loadStickmanSvg(list[mi]).then(function (d) { diveSvgData = d; });
      }
      spawnTimer = 0.45;
      window.requestAnimationFrame(tick);
    })
    .catch(function () {});
})();
