/* Ynklat's Newsroom — 主页全屏 Canvas 特效引擎：氢弹两级爆震、阻尼余震、逐字震荡与鱼板口袋蓄力光环 */
(function () {
  "use strict";

  if (document.body.getAttribute("data-page") !== "home") return;

  var NS = window.Newsroom = window.Newsroom || {};
  var canvas = document.getElementById("fx-canvas");
  var ctx = canvas ? canvas.getContext("2d") : null;
  var bgEl = document.getElementById("bg-layer") || document.querySelector(".bg");
  var veilEl = document.getElementById("atmo-veil");
  var quakeEl = document.getElementById("quake-layer");

  var W = 0, H = 0, DPR = 1, canvasDirty = false;
  var veilTimer = null;
  var charResetTimer = null;
  var blasts = [];

  function resizeCanvas() {
    if (!canvas || !ctx) {
      W = window.innerWidth;
      H = window.innerHeight;
      return;
    }
    var cr = canvas.getBoundingClientRect();
    W = Math.round(cr.width) || window.innerWidth;
    H = Math.round(cr.height) || window.innerHeight;
    var maxDpr = W <= 900 ? 1 : 1.5;
    DPR = Math.min(window.devicePixelRatio || 1, maxDpr);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  /* 1. 柔雾次元色板切换（浅色/深色） */
  var PALETTES = [
    { stops: ["#fdf2f8", "#f2f7ff", "#f4effd"] },
    { stops: ["#fff1ec", "#fdf2f8", "#f3efff"] },
    { stops: ["#edf7ff", "#eef3ff", "#f5eeff"] },
    { stops: ["#f4ecff", "#fceef7", "#eef5ff"] },
    { stops: ["#edfaf7", "#eef6ff", "#f4f0ff"] },
    { stops: ["#feeff5", "#f6effe", "#fff5ee"] }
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
    while (next === paletteIdx) next = Math.floor(Math.random() * list.length);
    paletteIdx = next;
    var p = list[paletteIdx];
    var deg = Math.round(95 + Math.random() * 170);
    var mid = Math.round(35 + Math.random() * 30);
    bgEl.style.background =
      "linear-gradient(" + deg + "deg, " + p.stops[0] + " 0%, " + p.stops[1] + " " + mid + "%, " + p.stops[2] + " 100%)";
  }

  /* 2. 连续阻尼余震 */
  var quake = { active: false, t: 0, dur: 2.35, amp: 0, phase: 0 };
  function startQuake(amp, dur) {
    quake.active = true;
    quake.t = 0;
    quake.dur = dur;
    quake.amp = amp;
    quake.phase = Math.random() * Math.PI * 2;
  }

  function stepQuake(dt) {
    if (!quake.active || !quakeEl) return;
    quake.t += dt;
    if (quake.t >= quake.dur) {
      quake.active = false;
      quakeEl.style.transform = "";
      return;
    }
    var q = quake.t / quake.dur;
    var decay = Math.exp(-3.1 * q) * (1 - q);
    var freq = 40 - q * 26;
    var ox = Math.sin(quake.t * freq + quake.phase) * quake.amp * decay;
    var oy = Math.cos(quake.t * freq * 0.81 + quake.phase * 1.6) * quake.amp * 0.82 * decay;
    var orot = Math.sin(quake.t * freq * 0.52) * 0.8 * decay;
    quakeEl.style.transform =
      "translate3d(" + ox.toFixed(2) + "px, " + oy.toFixed(2) + "px, 0) rotate(" + orot.toFixed(3) + "deg)";
  }

  /* 3. 主页文字逐字爆震 */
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

  function shockHomepageChars(bx, by) {
    var containers = document.querySelectorAll(".hero-title, .rotator-item.is-active, .hero .lead, .site-footer .foot-row span");
    containers.forEach(splitTextNodes);
    var chars = Array.prototype.slice.call(document.querySelectorAll(".kchar"));
    if (!chars.length) return;

    var metrics = chars.map(function (ch) { return { ch: ch, r: ch.getBoundingClientRect() }; });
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
      for (var j = 0; j < chars.length; j++) chars[j].classList.add("h-hit");
    });

    if (charResetTimer) window.clearTimeout(charResetTimer);
    charResetTimer = window.setTimeout(function () {
      for (var k = 0; k < chars.length; k++) chars[k].classList.remove("h-hit");
    }, 2350);
  }

  /* 4. 鱼板小口袋长按蓄力光环与贴合进度条 */
  var CHARGE_DUR = 2.6;
  var CHARGE_COLORS = [
    "rgba(243, 168, 207, ",
    "rgba(183, 159, 240, ",
    "rgba(154, 200, 250, ",
    "rgba(130, 108, 194, ",
    "rgba(240, 142, 185, "
  ];
  var charge = {
    active: false, pointerId: null, t: 0, startTime: 0,
    cx: 0, cy: 0, w: 84, h: 44, lines: [], rings: [], ringCooldown: 0,
    suppressClick: false, ejecting: false
  };

  function makeChargeLine(randomPhase) {
    return {
      a: Math.random() * Math.PI * 2,
      outerR: 118 + Math.random() * 105,
      innerR: 22 + Math.random() * 12,
      len: 24 + Math.random() * 38,
      w: 1.3 + Math.random() * 1.6,
      speed: 0.85 + Math.random() * 0.55,
      u: randomPhase ? Math.random() : 0,
      col: CHARGE_COLORS[Math.floor(Math.random() * CHARGE_COLORS.length)]
    };
  }

  function startCharge(pocketEl, e) {
    resizeCanvas();
    var rect = pocketEl.getBoundingClientRect();
    var cr = canvas ? canvas.getBoundingClientRect() : { left: 0, top: 0 };
    charge.active = true;
    charge.pointerId = e.pointerId;
    charge.t = 0;
    charge.startTime = performance.now();
    charge.cx = rect.left + rect.width * 0.5 - cr.left;
    charge.cy = rect.top + rect.height * 0.5 - cr.top;
    charge.w = rect.width;
    charge.h = rect.height;
    charge.lines = [];
    for (var i = 0; i < 30; i++) charge.lines.push(makeChargeLine(true));
    charge.rings = [{ r: 138, maxR: 138, alpha: 0.5 }];
    charge.ringCooldown = 0.36;
    charge.suppressClick = false;
    pocketEl.classList.add("is-charging");
    if (pocketEl.setPointerCapture && e.pointerId !== undefined) {
      try { pocketEl.setPointerCapture(e.pointerId); } catch (err) {}
    }
  }

  function cancelCharge(pocketEl, fromRelease) {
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

  function drawPillProgress(c, cx, cy, pw, ph, prog) {
    var pad = 3.5;
    var w = pw + pad * 2;
    var h = ph + pad * 2;
    var r = h * 0.5;
    var halfS = Math.max(0, (w - h) * 0.5);
    var arcLen = Math.PI * r;
    var totalLen = halfS * 4 + arcLen * 2;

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
    if (rem > 0 && halfS > 0) { var d1 = Math.min(rem, halfS); c.lineTo(cx + d1, cy - r); rem -= d1; }
    if (rem > 0) { var d2 = Math.min(rem, arcLen); c.arc(cx + halfS, cy, r, -Math.PI * 0.5, -Math.PI * 0.5 + d2 / r, false); rem -= d2; }
    if (rem > 0 && halfS > 0) { var d3 = Math.min(rem, halfS * 2); c.lineTo(cx + halfS - d3, cy + r); rem -= d3; }
    if (rem > 0) { var d4 = Math.min(rem, arcLen); c.arc(cx - halfS, cy, r, Math.PI * 0.5, Math.PI * 0.5 + d4 / r, false); rem -= d4; }
    if (rem > 0 && halfS > 0) { var d5 = Math.min(rem, halfS); c.lineTo(cx - halfS + d5, cy - r); }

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
      if (rg.r <= 18) { charge.rings.splice(ri, 1); continue; }
      var ratio = rg.r / rg.maxR;
      var ra = Math.sin((1 - ratio) * Math.PI) * rg.alpha;
      ctx.beginPath();
      ctx.arc(cx, cy, rg.r, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(183, 159, 240, " + ra.toFixed(3) + ")";
      ctx.lineWidth = 1.2 + (1 - ratio) * 1.7;
      ctx.stroke();
    }

    var speedBoost = 1 + prog * 2.1;
    for (var li = 0; li < charge.lines.length; li++) {
      var ln = charge.lines[li];
      ln.u += ln.speed * speedBoost * dt;
      if (ln.u >= 1) { charge.lines[li] = makeChargeLine(false); ln = charge.lines[li]; }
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

    drawPillProgress(ctx, cx, cy, charge.w, charge.h, prog);
    ctx.restore();
  }

  /* 5. 氢弹两级爆震 */
  function triggerHBomb(bx, by) {
    resizeCanvas();
    var maxR = Math.hypot(Math.max(bx, W - bx), Math.max(by, H - by)) * 1.2;

    if (veilEl) {
      veilEl.style.setProperty("--bx", bx + "px");
      veilEl.style.setProperty("--by", by + "px");
      veilEl.classList.add("is-dim");
      if (veilTimer) window.clearTimeout(veilTimer);
      veilTimer = window.setTimeout(function () { veilEl.classList.remove("is-dim"); }, 860);
    }

    startQuake(7.5, 0.42);
    shockHomepageChars(bx, by);

    var bwPalette = ["rgba(18, 18, 22, ", "rgba(58, 60, 68, ", "rgba(130, 134, 144, ", "rgba(242, 244, 248, "];
    var rays = [];
    for (var i = 0; i < 38; i++) {
      rays.push({
        a: (Math.PI * 2 * i) / 38 + (Math.random() - 0.5) * 0.08,
        startR: 115 + Math.random() * 175,
        len: 36 + Math.random() * 68,
        w: 1.6 + Math.random() * 2.6,
        col: bwPalette[i % bwPalette.length]
      });
    }

    var diamondColors = ["#ff77b7", "#ff99c8", "#f03e3e", "#ff595e", "#ffd43b", "#ffe066", "#495057", "#adb5bd"];
    var diamonds = [];
    for (var j = 0; j < 26; j++) {
      var da = (Math.PI * 2 * j) / 26 + (Math.random() - 0.5) * 0.22;
      var spd = 170 + Math.random() * 340;
      diamonds.push({
        x: bx, y: by, vx: Math.cos(da) * spd, vy: Math.sin(da) * spd,
        size: 6 + Math.random() * 9.5, rot: da + Math.PI / 4, vr: (Math.random() - 0.5) * 10,
        col: diamondColors[j % diamondColors.length], hollow: j % 5 === 0
      });
    }

    var dustArcs = [];
    for (var m = 0; m < 10; m++) {
      dustArcs.push({
        startA: (Math.PI * 2 * m) / 10 + Math.random() * 0.25,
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
        x: bx, y: by, vx: Math.cos(sa) * sspd, vy: Math.sin(sa) * sspd,
        len: 10 + Math.random() * 18,
        col: s % 3 === 0 ? "#343a40" : (s % 3 === 1 ? "#ff8fab" : "#ffd43b")
      });
    }

    blasts.push({
      x: bx, y: by, t: 0, t1: 0.36, t2: 0.56, dur: 2.78, maxR: maxR,
      rays: rays, diamonds: diamonds, dustArcs: dustArcs, outerSparks: outerSparks,
      stage2Boomed: false, aftershocked: false
    });
  }

  function drawBlast(b, dt, onStage2Impulse) {
    if (!ctx) return;
    ctx.save();

    if (b.t < b.t1) {
      var p1 = b.t / b.t1;
      var expand = Math.min(1, p1 / 0.62);
      var easeOut = 1 - Math.pow(1 - expand, 3);
      var coreR = 8 + easeOut * 38;

      ctx.beginPath();
      ctx.arc(b.x, b.y, 14 + easeOut * 96, 0, Math.PI * 2);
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
        if (onStage2Impulse) onStage2Impulse(b.x, b.y);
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
        if (!b.aftershocked) { b.aftershocked = true; quake.amp = Math.max(quake.amp, 7.5); }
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
        d.vx *= dDrag; d.vy *= dDrag; d.vy += 24 * dt;
        d.x += d.vx * dt; d.y += d.vy * dt; d.rot += d.vr * dt;
        var sz = d.size * (1 - p * 0.35);
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.rot);
        ctx.globalAlpha = da;
        ctx.beginPath();
        ctx.moveTo(0, -sz); ctx.lineTo(sz * 0.78, 0); ctx.lineTo(0, sz); ctx.lineTo(-sz * 0.78, 0);
        ctx.closePath();
        if (d.hollow) { ctx.strokeStyle = d.col; ctx.lineWidth = 2; ctx.stroke(); }
        else { ctx.fillStyle = d.col; ctx.fill(); }
        ctx.restore();
      });

      var sDrag = Math.pow(0.08, dt);
      var sa2 = Math.max(0, 1 - Math.pow(p * 1.4, 1.2));
      if (sa2 > 0.01) {
        b.outerSparks.forEach(function (sp) {
          sp.vx *= sDrag; sp.vy *= sDrag; sp.x += sp.vx * dt; sp.y += sp.vy * dt;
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

  function renderFrame(dt, onStage2Impulse) {
    if (!ctx || (blasts.length === 0 && !charge.active && !canvasDirty)) return;
    ctx.clearRect(0, 0, W, H);
    canvasDirty = blasts.length > 0 || charge.active;
    for (var bIdx = blasts.length - 1; bIdx >= 0; bIdx--) {
      var b = blasts[bIdx];
      b.t += dt;
      if (b.t >= b.dur) { blasts.splice(bIdx, 1); continue; }
      drawBlast(b, dt, onStage2Impulse);
    }
    if (charge.active) drawChargeEffect(dt);
  }

  NS.StickmenFX = {
    CHARGE_DUR: CHARGE_DUR,
    charge: charge,
    getSize: function () { return { w: W, h: H }; },
    resizeCanvas: resizeCanvas,
    startCharge: startCharge,
    cancelCharge: cancelCharge,
    triggerHBomb: triggerHBomb,
    stepQuake: stepQuake,
    renderFrame: renderFrame
  };
})();
