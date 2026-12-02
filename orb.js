(function(root) {
  "use strict";
  var AMBER = [247, 172, 77], INK = [239, 233, 228], orbs = [], state = "idle", since = 0, level = 0, levelTarget = 0, levelAt = 0, flick = 0, ripples = [], white = 0, nextBlink = 3 + Math.random() * 4, blinkAt = -1, look = { x: 0, y: 0, tx: 0, ty: 0 }, reduce = !1;
  try {
    reduce = root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    reduce = !1;
  }
  var raf = 0, lastDraw = 0, t0 = 0;
  // HUD rings (large orbs): accumulated angles so a change of speed never makes a ring jump
  var rotA = 0, rotB = 0, spA = 0.1, spB = -0.07, waveK = 0, TAU = Math.PI * 2;
  var RING = { idle: [0.1, -0.07], think: [2.4, -3], answer: [1, -0.6], speak: [0.5, -0.4], listen: [0.3, -0.25] };
  function arcs(g, cx, cy, r, rot, n, span) {
    for (var i = 0; i < n; i++) {
      var a0 = rot + i / n * TAU;
      g.beginPath(), g.arc(cx, cy, r, a0, a0 + span), g.stroke();
    }
  }
  function hash(i) {
    var x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }
  function create(slot) {
    var s = parseFloat(slot.getAttribute("data-orb")) || 28, wrap = document.createElement("div");
    wrap.className = "orb", wrap.style.width = s + "px", wrap.style.height = s + "px", wrap.setAttribute("aria-hidden", "true");
    var c = document.createElement("canvas"), dpr = Math.min(3, root.devicePixelRatio || 1);
    c.width = Math.round(s * dpr), c.height = Math.round(s * dpr), c.style.width = s + "px", c.style.height = s + "px", wrap.appendChild(c), slot.replaceChildren(wrap);
    for (var dots = [], y = 0; y < 7; y++) for (var x = 0; x < 7; x++) {
      var d = Math.hypot(x - 3, y - 3);
      d > 3.4 || dots.push({ x: x - 3, y: y - 3, d, a: Math.atan2(y - 3, x - 3), rest: Math.max(0.25, 1 - d / 4), seed: hash(x * 7 + y) * 100 });
    }
    var o = { wrap, canvas: c, ctx: c.getContext("2d"), s, dpr, dots };
    return orbs.push(o), draw(o, 0), o;
  }
  function rgba(col, a) {
    return "rgba(" + col[0] + "," + col[1] + "," + col[2] + "," + Math.max(0, Math.min(1, a)).toFixed(3) + ")";
  }
  function mix(a, b, k) {
    return [a[0] + (b[0] - a[0]) * k | 0, a[1] + (b[1] - a[1]) * k | 0, a[2] + (b[2] - a[2]) * k | 0];
  }
  function draw(o, t) {
    var g = o.ctx, s = o.s, dpr = o.dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0), g.clearRect(0, 0, s, s);
    var cx = s / 2, cy = s / 2, R = s / 2 - Math.max(0.5, s * 0.01), col = mix(AMBER, INK, white), live = state !== "idle", age = t - since, speed = state === "think" ? 1.6 : state === "answer" ? 1 : state === "speak" ? 1.3 : state === "listen" ? 0.7 : 0.08, head = t * speed, tickLen = Math.max(1.2, s * 0.07), tickW = Math.max(0.8, s * 0.022);
    g.lineCap = "round";
    var big = s >= 64, N = big ? 60 : 40;
    big && (tickLen = s * 0.045, tickW = Math.max(0.8, s * 0.012));
    for (var i = 0; i < N; i++) {
      var ang = i / N * Math.PI * 2 - Math.PI / 2 + (reduce ? 0 : t * 0.03), a = 0.32, rel = ((ang - head) % (Math.PI * 2) + Math.PI * 4) % (Math.PI * 2), len = big && i % 5 === 0 ? tickLen * 1.7 : tickLen;
      big && i % 5 !== 0 && (a = 0.22);
      live && !reduce ? a += Math.max(0, 1 - rel / (Math.PI * 0.6)) * 0.68 : a += 0.06 * Math.sin(t * 0.9 + i * 0.5), state === "listen" && (a += level * 0.4 * (0.5 + 0.5 * Math.sin(i * 1.7 + t * 6))), g.strokeStyle = rgba(col, a), g.lineWidth = tickW, g.beginPath(), g.moveTo(cx + Math.cos(ang) * (R - len), cy + Math.sin(ang) * (R - len)), g.lineTo(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R), g.stroke();
    }
    if (big) {
      var rH = R - s * 0.092, rA = s * 0.365, rB = s * 0.315, hair = Math.max(0.6, s * 5e-3), boost = live ? 1 : 0.62;
      // hairline dial with four cardinal notches
      g.lineCap = "butt", g.strokeStyle = rgba(col, 0.16 * boost + 0.04), g.lineWidth = hair, g.beginPath(), g.arc(cx, cy, rH, 0, TAU), g.stroke();
      g.strokeStyle = rgba(col, 0.6 * boost), g.lineWidth = Math.max(1, s * 0.012);
      for (var q = 0; q < 4; q++) {
        var qa = q * Math.PI / 2 - Math.PI / 2;
        g.beginPath(), g.moveTo(cx + Math.cos(qa) * (rH - s * 0.02), cy + Math.sin(qa) * (rH - s * 0.02)), g.lineTo(cx + Math.cos(qa) * (rH + s * 0.012), cy + Math.sin(qa) * (rH + s * 0.012)), g.stroke();
      }
      // ring A: three segmented arcs; while listening or speaking it turns into a waveform ring
      var amp = 0;
      if (waveK > 0.01 && !reduce) {
        var lvl = state === "listen" ? 0.25 + level * 1.5 : state === "speak" ? 0.35 + 0.65 * Math.abs(Math.sin(t * 2.3) * Math.sin(t * 5.1 + 1)) : 0.2;
        amp = s * 0.028 * Math.min(1.2, lvl) * waveK;
      }
      g.strokeStyle = rgba(col, 0.5 * boost + 0.25 * waveK), g.lineWidth = Math.max(1, s * 0.011);
      if (amp > 0.05) {
        g.lineJoin = "round", g.beginPath();
        for (var w = 0; w <= 96; w++) {
          var th = w / 96 * TAU, rr = rA + amp * (0.5 * Math.sin(5 * th + t * 7) + 0.3 * Math.sin(9 * th - t * 5) + 0.2 * Math.sin(14 * th + t * 11));
          w ? g.lineTo(cx + Math.cos(th) * rr, cy + Math.sin(th) * rr) : g.moveTo(cx + Math.cos(th) * rr, cy + Math.sin(th) * rr);
        }
        g.closePath(), g.stroke();
      } else arcs(g, cx, cy, rA, rotA, 3, TAU / 3 - 0.5);
      // ring B: counter-rotating short arcs and a dashed track
      g.strokeStyle = rgba(col, 0.1 * boost + 0.03), g.lineWidth = hair, g.beginPath(), g.arc(cx, cy, rB, 0, TAU), g.stroke();
      g.strokeStyle = rgba(col, (state === "think" ? 0.85 : 0.4 * boost + 0.1)), g.lineWidth = Math.max(1, s * 0.016), arcs(g, cx, cy, rB, rotB, 2, 0.7);
      g.strokeStyle = rgba(col, 0.3 * boost), g.lineWidth = Math.max(1, s * 0.016), arcs(g, cx, cy, rB, rotB + 1.25, 2, 0.08), arcs(g, cx, cy, rB, rotB + 1.5, 2, 0.08);
      g.lineCap = "round";
    }
    for (var r = ripples.length - 1; r >= 0; r--) {
      var p = (t - ripples[r].t0) / 0.9;
      if (p >= 1) {
        ripples.splice(r, 1);
        continue;
      }
      g.strokeStyle = rgba(col, (1 - p) * (ripples[r].strong ? 0.7 : 0.4)), g.lineWidth = Math.max(0.8, s * 0.02) * (1 - p * 0.6), g.beginPath(), g.arc(cx, cy, s * 0.2 + p * (R - s * 0.2), 0, Math.PI * 2), g.stroke();
    }
    var blink = 0, bl = blinkAt >= 0 ? (t - blinkAt) / 0.22 : 2;
    bl >= 0 && bl < 1 && (blink = Math.sin(bl * Math.PI));
    for (var inner = s * (big ? 0.4 : 0.46), ce = inner / 7, dr = ce * 0.3, lx = state === "idle" ? look.x * ce * 0.35 : 0, ly = state === "idle" ? look.y * ce * 0.35 : 0, k = 0; k < o.dots.length; k++) {
      var dt = o.dots[k], v;
      if (reduce) v = live ? dt.rest : dt.rest * 0.8;
      else if (state === "idle") {
        var breathe = 0.62 + 0.22 * Math.sin(t * 1.15 - dt.d * 0.8), tw = Math.pow(Math.max(0, Math.sin(t * 0.7 + dt.seed)), 24) * 0.5;
        v = dt.rest * breathe + tw;
      } else if (state === "think") {
        var orbit = t * 3.2, dx = Math.cos(orbit) * 2, dy = Math.sin(orbit) * 2, near = Math.max(0, 1 - Math.hypot(dt.x - dx, dt.y - dy) / 2.4);
        v = 0.18 + near * 0.9 + 0.12 * Math.sin(t * 4 - dt.d);
      } else if (state === "answer")
        v = 0.35 + 0.35 * Math.max(0, Math.sin(t * 3 - dt.d * 1.1)) + flick * Math.max(0, 1 - dt.d / 3.5) * 0.6;
      else if (state === "listen") {
        var wob = 0.5 + 0.5 * Math.sin(t * 7 + dt.seed);
        v = 0.25 + level * (1.1 - dt.d / 3.5) * (0.6 + 0.4 * wob) + 0.08 * Math.sin(t * 2 - dt.d);
      } else {
        var env = 0.55 + 0.45 * Math.abs(Math.sin(t * 2.3) * Math.sin(t * 5.1 + 1));
        v = 0.2 + env * Math.max(0, Math.sin(t * 7 - dt.d * 1.6)) * 0.95;
      }
      age < 0.35 && live && !reduce && (v += (1 - age / 0.35) * 0.3 * Math.max(0, 1 - dt.d / 3));
      var lid = blink * Math.max(0, 1 - Math.abs((dt.y + 3) / 6 - blink) * 2.2);
      v *= 1 - Math.min(0.9, blink * 0.85 + lid * 0.4), v = Math.max(0.06, Math.min(1, v));
      var px = cx + dt.x * ce + lx * (1 - dt.d / 4.5), py = cy + dt.y * ce + ly * (1 - dt.d / 4.5);
      g.fillStyle = rgba(col, v), g.beginPath(), g.arc(px, py, dr * (0.6 + 0.55 * v), 0, Math.PI * 2), g.fill();
    }
  }
  function visible(o) {
    if (!o.canvas.isConnected || o.wrap.offsetParent === null) return !1;
    var r = o.wrap.getBoundingClientRect();
    return r.bottom > 0 && r.right > 0 && r.top < (root.innerHeight || 9999) && r.left < (root.innerWidth || 9999);
  }
  function frame(now) {
    if (raf = 0, !document.hidden) {
      var t = (now - t0) / 1e3, busy = state !== "idle" || ripples.length || flick > 0.02 || white > 0.01 && white < 0.99, minGap = reduce ? 250 : busy ? 0 : 45;
      if (now - lastDraw >= minGap) {
        var dtSec = Math.min(0.1, (now - lastDraw) / 1e3 || 0.016);
        lastDraw = now, white += ((state === "listen" ? 1 : 0) - white) * Math.min(1, dtSec * 6), now - levelAt > 220 && (levelTarget = state === "listen" ? 0.25 + 0.25 * Math.abs(Math.sin(t * 2.7)) * Math.abs(Math.sin(t * 1.3 + 2)) : 0), level += (levelTarget - level) * Math.min(1, dtSec * 12), flick *= Math.pow(0.02, dtSec), look.x += (look.tx - look.x) * Math.min(1, dtSec * 3), look.y += (look.ty - look.y) * Math.min(1, dtSec * 3), waveK += ((state === "listen" || state === "speak" ? 1 : 0) - waveK) * Math.min(1, dtSec * 5), reduce || (spA += ((RING[state] || RING.idle)[0] - spA) * Math.min(1, dtSec * 4), spB += ((RING[state] || RING.idle)[1] - spB) * Math.min(1, dtSec * 4), rotA = (rotA + spA * dtSec) % TAU, rotB = (rotB + spB * dtSec) % TAU), state === "idle" && !reduce && t > nextBlink && (blinkAt = t, nextBlink = t + 4 + Math.random() * 7, Math.random() < 0.25 && (nextBlink = t + 0.35));
        for (var i = 0; i < orbs.length; i++) {
          var ob = orbs[i], gap = ob.s < 48 ? busy ? 33 : 90 : 0;
          now - (ob.last || 0) < gap || !visible(ob) || (ob.last = now, draw(ob, t));
        }
      }
      schedule();
    }
  }
  function schedule() {
    !raf && !document.hidden && orbs.length && (raf = root.requestAnimationFrame(frame));
  }
  function nowSec() {
    return (performance.now() - t0) / 1e3;
  }
  function mark() {
    // lets the style sheets follow the orb: current state, and a pause while the window is hidden
    var el = document.documentElement;
    el && (el.setAttribute("data-vesper-state", state), el.classList.toggle("vesper-paused", !!document.hidden));
  }
  typeof document < "u" && (t0 = performance.now(), mark(), document.addEventListener("visibilitychange", function() {
    mark(), schedule();
  }), root.addEventListener("focus", mark), root.addEventListener("pageshow", mark), root.addEventListener("pointermove", function(e) {
    if (!(e.pointerType && e.pointerType !== "mouse")) {
      var w = root.innerWidth || 1, h = root.innerHeight || 1;
      look.tx = Math.max(-1, Math.min(1, (e.clientX / w - 0.5) * 2)), look.ty = Math.max(-1, Math.min(1, (e.clientY / h - 0.5) * 2));
    }
  }, { passive: !0 }), document.addEventListener("mouseleave", function() {
    look.tx = 0, look.ty = 0;
  })), root.RoxyOrb = {
    mountAll: function() {
      var map = {};
      return document.querySelectorAll(".orb-slot[data-orb]").forEach(function(slot) {
        map[slot.id] = create(slot);
      }), schedule(), map;
    },
    setAll: function(s) {
      s !== state && (state = s, since = nowSec(), mark(), (s === "answer" || s === "speak") && ripples.push({ t0: since, strong: !1 }), schedule());
    },
    // a ring that spreads out: wake word heard, message sent
    pulse: function(strong) {
      ripples.push({ t0: nowSec(), strong: !!strong }), schedule();
    },
    // a small flicker for each piece of streamed text
    flicker: function() {
      flick = Math.min(1, flick + 0.35);
    },
    // microphone level 0..1 (phone)
    level: function(v) {
      levelTarget = Math.max(0, Math.min(1, v)), levelAt = performance.now();
    }
  };
})(typeof window < "u" ? window : globalThis);
