/* Ynklat's Newsroom — 主页全局小火柴人丢鱼板 🍥 互动 */
(function () {
  "use strict";

  if (document.body.getAttribute("data-page") !== "home") return;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var stage = document.getElementById("stickman-stage");
  var hudEl = document.getElementById("naruto-hud");
  var countEl = document.getElementById("naruto-count");
  var msgEl = document.getElementById("naruto-msg");
  if (!stage) return;

  var MANIFEST_URL = "assets/stickmen/manifest.json";
  var STICKMEN_DIR = "assets/stickmen/";
  var manifest = [];
  var svgCache = {};
  var runners = [];
  var narutos = [];
  var caught = 0;
  var uid = 0;
  var lastTs = 0;
  var spawnTimer = 0;
  var hudHideTimer = null;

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

  function updateHud(moodName) {
    if (!hudEl || !countEl || !msgEl) return;
    countEl.textContent = "🍥 " + caught;
    if (moodName) {
      var list = isEn() ? FORTUNES_EN : FORTUNES_ZH;
      var line = list[caught % list.length];
      msgEl.textContent = isEn()
        ? "Bounced! · " + line
        : "颠起了「" + moodName + "」丢的鱼板 · " + line;
      hudEl.classList.add("is-active");
      if (hudHideTimer) window.clearTimeout(hudHideTimer);
      hudHideTimer = window.setTimeout(function () {
        hudEl.classList.remove("is-active");
      }, 4200);
    }
  }

  function getStickmanHeight() {
    var rot = document.querySelector(".hero-rotator");
    if (rot) {
      var h = rot.getBoundingClientRect().height;
      if (h > 10) return Math.max(38, Math.round(h * 0.96));
    }
    return window.innerWidth <= 720 ? 40 : 46;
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

  function spawnNaruto(x, y, dir, anger, moodName) {
    var el = document.createElement("button");
    el.type = "button";
    el.className = "naruto-item";
    el.textContent = "🍥";
    el.setAttribute("aria-label", isEn() ? "Bounce narutomaki" : "点一下弹起鱼板");

    /* 抛物线抛出：先向上飞，带重力加速度慢慢到达最高点后再下落；越生气初速度和加速度越大 */
    var vy = -(155 + anger * 165);
    var ay = 230 + anger * 500;
    var vx = dir * (48 + anger * 78) + (Math.random() - 0.5) * 26;
    var spin = dir * (110 + anger * 340);

    var item = {
      el: el,
      x: x,
      y: y,
      vx: vx,
      vy: vy,
      ay: ay,
      rot: 0,
      spin: spin,
      bounceLock: 0
    };

    function handleBounce(e) {
      e.preventDefault();
      e.stopPropagation();
      var now = performance.now();
      if (now - item.bounceLock < 90) return;
      item.bounceLock = now;

      /* 在当前位置立刻绽开光晕，并直接向上弹起走轻盈抛物线（零向下滞后） */
      spawnSpark(item.x, item.y);

      item.vy = -(320 + Math.random() * 70);
      item.vx = (Math.random() - 0.5) * 110;
      item.ay = 420;
      item.spin = (Math.random() < 0.5 ? -1 : 1) * (200 + Math.random() * 180);
      item.y -= 6;
      item.justBounced = true;

      el.style.transform =
        "translate3d(" + item.x.toFixed(1) + "px, " + item.y.toFixed(1) + "px, 0) rotate(" + item.rot.toFixed(0) + "deg)";

      caught += 1;
      updateHud(moodName);
    }

    el.addEventListener("pointerdown", handleBounce, { passive: false });

    el.style.transform = "translate3d(" + x + "px, " + y + "px, 0)";
    stage.appendChild(el);
    narutos.push(item);
  }

  function spawnRunner() {
    if (!manifest.length || runners.length >= 4) return;
    var entry = manifest[Math.floor(Math.random() * manifest.length)];
    loadStickmanSvg(entry).then(function (data) {
      if (!data || document.hidden) return;
      var vw = window.innerWidth;
      var vh = window.innerHeight;
      var h = getStickmanHeight();
      var w = Math.round(h * 0.8);

      /* mood: 1(最生气/难过) ~ 50(最开心) */
      var happiness = (entry.mood - 1) / 49;
      var anger = 1 - happiness;

      var fromLeft = Math.random() < 0.5;
      var dir = fromLeft ? 1 : -1;
      var startX = fromLeft ? -w - 10 : vw + 10;
      var y = Math.round(vh * (0.24 + Math.random() * 0.38));
      var dropX = Math.round(vw * (0.16 + Math.random() * 0.68));

      /* 越开心走得/跑得越快 */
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

      stage.appendChild(wrap);
      runners.push({
        id: ++uid,
        el: wrap,
        inner: inner,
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
        state: "walk", /* walk -> pause -> flee */
        pauseLeft: 0,
        dropped: false
      });
    });
  }

  function tick(ts) {
    if (!lastTs) lastTs = ts;
    var dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    if (!document.hidden) {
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
            /* 以抛物线丢出鱼板 🍥，随后原地停顿一下 */
            spawnNaruto(r.x + r.w * 0.5, r.y + r.h * 0.35, r.dir, r.anger, r.moodName);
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

      for (var j = narutos.length - 1; j >= 0; j--) {
        var n = narutos[j];
        if (n.justBounced) {
          n.justBounced = false;
        } else {
          n.vy += n.ay * dt;
        }
        n.x += n.vx * dt;
        n.y += n.vy * dt;
        n.rot += n.spin * dt;

        /* 碰到屏幕左右边缘轻轻回弹，防止颠起后立刻飞出屏幕 */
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
          narutos.splice(j, 1);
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
      spawnTimer = 0.45;
      window.requestAnimationFrame(tick);
    })
    .catch(function () {});
})();
