(function(root) {
  "use strict";
  var T = {
    plan: "PLAN OF APPROACH",
    note: "Save as note",
    tasks: "Add to my tasks",
    saved: "Saved",
    added: "Added to your tasks",
    risks: "Watch out",
    shade: "SHADING",
    guide: "Guide",
    values: "Values",
    original: "Original",
    light: "Light",
    opacity: "Opacity",
    shadowL: "shadow",
    highL: "light",
    castL: "cast shadow",
    reflectL: "reflected light",
    tones: "tones"
  };
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    return cls && (e.className = cls), text != null && (e.textContent = text), e;
  }
  function btn(text, cls) {
    var b = el("button", cls || "btn btn-outline", text);
    return b.type = "button", b;
  }
  function planText(d) {
    var lines = [d.title || "Plan"];
    return d.goal && lines.push("Goal: " + d.goal), (d.phases || []).forEach(function(p, i) {
      lines.push(""), lines.push(i + 1 + ". " + p.name + (p.duration ? " (" + p.duration + ")" : "")), (p.steps || []).forEach(function(s) {
        lines.push("   - " + s);
      });
    }), d.risks && d.risks.length && (lines.push(""), lines.push("Watch out:"), d.risks.forEach(function(r) {
      lines.push("- " + r);
    })), lines.join(`
`);
  }
  function plan(d, o) {
    o = o || {};
    var box = el("div", "vis vis-plan"), head = el("div", "vis-head");
    head.appendChild(el("span", "label", T.plan)), box.appendChild(head), d.title && box.appendChild(el("div", "plan-title", d.title)), d.goal && box.appendChild(el("div", "plan-goal", d.goal));
    var flow = el("div", "plan-flow");
    if ((d.phases || []).forEach(function(p, i) {
      var ph = el("div", "plan-phase");
      ph.style.animationDelay = i * 0.07 + "s";
      var top = el("div", "phase-top");
      top.appendChild(el("span", "phase-num", String(i + 1))), top.appendChild(el("span", "phase-name", p.name || "")), p.duration && top.appendChild(el("span", "phase-time", p.duration)), ph.appendChild(top);
      var ul = el("ul", "phase-steps");
      (p.steps || []).forEach(function(s) {
        ul.appendChild(el("li", "", s));
      }), ph.appendChild(ul), flow.appendChild(ph), i < d.phases.length - 1 && flow.appendChild(el("div", "plan-arrow"));
    }), box.appendChild(flow), d.risks && d.risks.length) {
      var r = el("div", "plan-risks");
      r.appendChild(el("span", "label", T.risks.toUpperCase()));
      var ul2 = el("ul");
      d.risks.forEach(function(x) {
        ul2.appendChild(el("li", "", x));
      }), r.appendChild(ul2), box.appendChild(r);
    }
    var acts = el("div", "vis-actions");
    if (o.onSaveNote) {
      var b1 = btn(T.note);
      b1.addEventListener("click", function() {
        o.onSaveNote(planText(d), d.title || "Plan"), b1.textContent = T.saved, b1.disabled = !0;
      }), acts.appendChild(b1);
    }
    if (o.onMakeTasks) {
      var b2 = btn(T.tasks);
      b2.addEventListener("click", function() {
        var list = [];
        (d.phases || []).forEach(function(p) {
          (p.steps || []).forEach(function(s) {
            list.push(s);
          });
        }), o.onMakeTasks(list), b2.textContent = T.added + " (" + list.length + ")", b2.disabled = !0;
      }), acts.appendChild(b2);
    }
    return acts.children.length && box.appendChild(acts), box;
  }
  var STYLE = {
    shadow: { fill: "rgba(18,16,16,0.42)", line: "rgba(18,16,16,0.85)" },
    cast: { fill: "rgba(18,16,16,0.58)", line: "rgba(18,16,16,0.95)" },
    highlight: { fill: "rgba(255,255,255,0.40)", line: "rgba(255,255,255,0.9)" },
    reflect: { fill: "rgba(247,172,77,0.22)", line: "rgba(247,172,77,0.85)" }
  }, AMBER = "rgb(247,172,77)";
  function loadImage(src) {
    return new Promise(function(resolve, reject) {
      var img = new Image();
      img.onload = function() {
        resolve(img);
      }, img.onerror = reject, img.src = src;
    });
  }
  function values(img, levels, maxEdge) {
    var s = Math.min(1, (maxEdge || 900) / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * s)), c.height = Math.max(1, Math.round(img.naturalHeight * s));
    var g = c.getContext("2d");
    g.drawImage(img, 0, 0, c.width, c.height);
    for (var d = g.getImageData(0, 0, c.width, c.height), px = d.data, i = 0; i < px.length; i += 4) {
      var l = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2], q = Math.min(levels - 1, Math.floor(l / 256 * levels)), v = Math.round(q / (levels - 1) * 235 + 10);
      px[i] = px[i + 1] = px[i + 2] = v;
    }
    return g.putImageData(d, 0, 0), c;
  }
  function drawGuide(c, img, d, alpha) {
    var g = c.getContext("2d"), W = c.width, H = c.height;
    g.clearRect(0, 0, W, H), g.drawImage(img, 0, 0, W, H), g.globalAlpha = alpha;
    var labels = [];
    if ((d.regions || []).forEach(function(r) {
      var st = STYLE[r.kind] || STYLE.shadow, pts = r.points || [];
      if (!(pts.length < 3)) {
        g.beginPath(), pts.forEach(function(p, i) {
          var x = p[0] * W, y = p[1] * H;
          i ? g.lineTo(x, y) : g.moveTo(x, y);
        }), g.closePath(), g.fillStyle = st.fill, g.fill(), g.setLineDash([6, 5]), g.lineWidth = Math.max(1.5, W / 400), g.strokeStyle = st.line, g.stroke(), g.setLineDash([]);
        var cx = 0, cy = 0;
        pts.forEach(function(p) {
          cx += p[0], cy += p[1];
        }), labels.push({ x: cx / pts.length * W, y: cy / pts.length * H, text: r.note || { shadow: T.shadowL, cast: T.castL, highlight: T.highL, reflect: T.reflectL }[r.kind] || "" });
      }
    }), d.light) {
      var lx = Math.max(0.03, Math.min(0.97, d.light.x)) * W, ly = Math.max(0.03, Math.min(0.97, d.light.y)) * H, R = Math.max(10, W / 40);
      g.strokeStyle = AMBER, g.fillStyle = AMBER, g.lineWidth = Math.max(2, W / 300), g.beginPath(), g.arc(lx, ly, R * 0.55, 0, Math.PI * 2), g.fill();
      for (var k = 0; k < 8; k++) {
        var a = k / 8 * Math.PI * 2;
        g.beginPath(), g.moveTo(lx + Math.cos(a) * R * 0.8, ly + Math.sin(a) * R * 0.8), g.lineTo(lx + Math.cos(a) * R * 1.25, ly + Math.sin(a) * R * 1.25), g.stroke();
      }
      var tx = W / 2, ty = H / 2, dx = tx - lx, dy = ty - ly, len = Math.hypot(dx, dy) || 1;
      g.setLineDash([10, 8]), g.beginPath(), g.moveTo(lx + dx / len * R * 1.6, ly + dy / len * R * 1.6), g.lineTo(lx + dx / len * Math.min(len * 0.55, R * 8), ly + dy / len * Math.min(len * 0.55, R * 8)), g.stroke(), g.setLineDash([]);
    }
    var fs = Math.max(12, Math.round(W / 50));
    g.font = "600 " + fs + 'px Geist, "Segoe UI", system-ui, sans-serif', g.textAlign = "center", g.textBaseline = "middle", labels.forEach(function(l) {
      if (l.text) {
        var w = g.measureText(l.text).width + fs;
        g.fillStyle = "rgba(18,16,16,0.82)", g.fillRect(l.x - w / 2, l.y - fs * 0.8, w, fs * 1.6), g.fillStyle = "#efe9e4", g.fillText(l.text, l.x, l.y);
      }
    }), g.globalAlpha = 1;
  }
  function shade(src, d) {
    var box = el("div", "vis vis-shade"), head = el("div", "vis-head");
    head.appendChild(el("span", "label", T.shade));
    var tabs = el("div", "vis-tabs"), modes = [["guide", T.guide], ["values", T.values], ["original", T.original]], buttons = {};
    modes.forEach(function(m) {
      var b = btn(m[1], "vis-tab");
      b.dataset.mode = m[0], buttons[m[0]] = b, tabs.appendChild(b);
    }), head.appendChild(tabs), box.appendChild(head);
    var stage = el("div", "vis-stage"), canvas = el("canvas");
    stage.appendChild(canvas), box.appendChild(stage);
    var controls = el("div", "vis-controls"), opLabel = el("label", "row-sub", T.opacity + " "), op = el("input");
    op.type = "range", op.min = "0.2", op.max = "1", op.step = "0.05", op.value = "0.85", opLabel.appendChild(op);
    var lvLabel = el("label", "row-sub", T.tones + " "), lv = el("input");
    if (lv.type = "range", lv.min = "2", lv.max = "6", lv.step = "1", lv.value = "3", lvLabel.appendChild(lv), controls.appendChild(opLabel), controls.appendChild(lvLabel), box.appendChild(controls), d.tips && d.tips.length) {
      var ul = el("ul", "vis-tips");
      d.tips.forEach(function(t) {
        ul.appendChild(el("li", "", t));
      }), box.appendChild(ul);
    }
    var img = null, mode = "guide";
    function draw() {
      if (img) {
        var s = Math.min(1, 1100 / Math.max(img.naturalWidth, img.naturalHeight));
        if (mode === "values") {
          var v = values(img, +lv.value, 1100);
          canvas.width = v.width, canvas.height = v.height, canvas.getContext("2d").drawImage(v, 0, 0);
        } else
          canvas.width = Math.round(img.naturalWidth * s), canvas.height = Math.round(img.naturalHeight * s), mode === "guide" ? drawGuide(canvas, img, d, +op.value) : canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        Object.keys(buttons).forEach(function(k) {
          buttons[k].classList.toggle("on", k === mode);
        }), opLabel.hidden = mode !== "guide", lvLabel.hidden = mode !== "values";
      }
    }
    return Object.keys(buttons).forEach(function(k) {
      buttons[k].addEventListener("click", function() {
        mode = k, draw();
      });
    }), op.addEventListener("input", draw), lv.addEventListener("input", draw), loadImage(src).then(function(i) {
      img = i, draw();
    }).catch(function() {
      stage.textContent = "\u2014";
    }), box;
  }
  var SVGNS = "http://www.w3.org/2000/svg";
  function svg(tag, attrs, parent) {
    var e = document.createElementNS(SVGNS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    return parent && parent.appendChild(e), e;
  }
  function kind(code) {
    return code === 0 || code === 1 ? "clear" : code === 2 ? "partly" : code === 3 ? "cloud" : code === 45 || code === 48 ? "fog" : code >= 71 && code <= 77 || code === 85 || code === 86 ? "snow" : code >= 95 ? "storm" : "rain";
  }
  function icon(code, day, size) {
    var k = kind(code), s = svg("svg", { viewBox: "0 0 48 48", width: size, height: size, class: "wx-icon", "aria-hidden": "true" });
    function sun(cx, cy, r) {
      var g = svg("g", { class: "wx-sun" }, s);
      if (day === !1) {
        svg("path", { d: "M" + (cx + r * 0.3) + " " + (cy - r) + "a" + r + " " + r + " 0 1 0 " + r * 0.7 + " " + r * 1.7 + "a" + r * 0.85 + " " + r * 0.85 + " 0 0 1 -" + r * 0.7 + " -" + r * 1.7 + "z" }, g);
        return;
      }
      svg("circle", { cx, cy, r }, g);
      for (var i = 0; i < 8; i++) {
        var a = i * Math.PI / 4, x1 = cx + Math.cos(a) * (r + 3), y1 = cy + Math.sin(a) * (r + 3);
        svg("line", { x1, y1, x2: cx + Math.cos(a) * (r + 6.5), y2: cy + Math.sin(a) * (r + 6.5) }, g);
      }
    }
    function cloud(dx, dy) {
      svg("path", { class: "wx-cloud", d: "M" + (12 + dx) + " " + (34 + dy) + "h22a7 7 0 0 0 0-14a10 10 0 0 0-19-2a8 8 0 0 0-3 16z" }, s);
    }
    return k === "clear" ? sun(24, 24, 9) : k === "partly" ? (sun(17, 17, 7), cloud(4, 4)) : k === "fog" ? (cloud(0, -4), [36, 41].forEach(function(y, i) {
      svg("line", { class: "wx-cloud", x1: 10 + i * 4, y1: y, x2: 38 - i * 2, y2: y }, s);
    })) : (cloud(0, -3), k === "rain" && [15, 23, 31].forEach(function(x) {
      svg("line", { class: "wx-drop", x1: x, y1: 37, x2: x - 2, y2: 43 }, s);
    }), k === "snow" && [15, 23, 31].forEach(function(x) {
      svg("circle", { class: "wx-flake", cx: x, cy: 40, r: 1.6 }, s);
    }), k === "storm" && svg("path", { class: "wx-bolt", d: "M25 32l-5 8h6l-3 7" }, s)), s;
  }
  var DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  function wmoText(code) {
    return root.RoxyJarvis ? root.RoxyJarvis.wmo(code) : String(code);
  }
  function weather(d) {
    var box = el("div", "vis vis-wx"), head = el("div", "vis-head");
    head.appendChild(el("span", "label", "WEATHER \xB7 " + String(d.place || "").toUpperCase())), box.appendChild(head);
    var now = el("div", "wx-now");
    now.appendChild(icon(d.now.code, d.now.day, 56));
    var big = el("div", "wx-big", Math.round(d.now.temp) + "\xB0");
    now.appendChild(big);
    var desc = el("div", "wx-desc");
    desc.appendChild(el("div", "wx-cond", wmoText(d.now.code).replace(/^./, function(c) {
      return c.toUpperCase();
    }))), desc.appendChild(el("div", "wx-sub", "Feels like " + Math.round(d.now.feels) + "\xB0 \xB7 wind " + Math.round(d.now.wind) + " km/h")), now.appendChild(desc), box.appendChild(now);
    var hrs = (d.hours || []).slice(0, 24);
    if (hrs.length > 2) {
      var W = 640, H = 120, padL = 8, padR = 8, top = 22, bottom = 26, temps = hrs.map(function(h) {
        return h.temp;
      }), lo = Math.min.apply(null, temps) - 1, hi = Math.max.apply(null, temps) + 1, xs = function(i) {
        return padL + i * (W - padL - padR) / (hrs.length - 1);
      }, ys = function(t) {
        return top + (1 - (t - lo) / (hi - lo || 1)) * (H - top - bottom);
      }, g = svg("svg", { viewBox: "0 0 " + W + " " + H, class: "wx-chart", preserveAspectRatio: "none", role: "img", "aria-label": "Temperature and chance of rain per hour" });
      hrs.forEach(function(h, i) {
        var p = Math.max(0, Math.min(100, h.pop || 0)), bh = p / 100 * (H - top - bottom) * 0.9;
        p > 0 && svg("rect", { class: "wx-bar", x: xs(i) - 6, y: H - bottom - bh, width: 12, height: bh, rx: 2 }, g);
      });
      var dpath = hrs.map(function(h, i) {
        return (i ? "L" : "M") + xs(i).toFixed(1) + " " + ys(h.temp).toFixed(1);
      }).join("");
      svg("path", { class: "wx-area", d: dpath + "L" + xs(hrs.length - 1) + " " + (H - bottom) + "L" + xs(0) + " " + (H - bottom) + "Z" }, g), svg("path", { class: "wx-line", d: dpath }, g), hrs.forEach(function(h, i) {
        if (!(i % 3)) {
          var tx = svg("text", { x: xs(i), y: H - 8, class: "wx-hour", "text-anchor": i === 0 ? "start" : "middle" }, g);
          tx.textContent = String(h.t).slice(11, 13);
          var tt = svg("text", { x: xs(i), y: ys(h.temp) - 7, class: "wx-temp", "text-anchor": i === 0 ? "start" : "middle" }, g);
          tt.textContent = Math.round(h.temp) + "\xB0";
        }
      });
      var legend = el("div", "wx-legend");
      legend.appendChild(el("span", "wx-key line", "temperature")), legend.appendChild(el("span", "wx-key bar", "chance of rain")), box.appendChild(g), box.appendChild(legend);
    }
    if ((d.days || []).length > 1) {
      var row = el("div", "wx-days");
      d.days.forEach(function(x, i) {
        var c = el("div", "wx-day"), dt = /* @__PURE__ */ new Date(x.date + "T12:00:00");
        c.appendChild(el("div", "wx-dname", i === 0 ? "Today" : DAYS[dt.getDay()] + " " + dt.getDate())), c.appendChild(icon(x.code, !0, 30)), c.appendChild(el("div", "wx-range", Math.round(x.max) + "\xB0 / " + Math.round(x.min) + "\xB0")), x.pop != null && c.appendChild(el("div", "wx-pop", x.pop + "%" + (x.mm ? " \xB7 " + Math.round(x.mm * 10) / 10 + " mm" : ""))), row.appendChild(c);
      }), box.appendChild(row);
    }
    return box;
  }
  function meter(label, pct, value, warnAt) {
    var r = el("div", "pc-row");
    r.appendChild(el("span", "pc-label", label));
    var bar = el("span", "pc-bar"), fill = el("span", "pc-fill"), p = Math.max(0, Math.min(100, +pct || 0));
    return fill.style.width = p + "%", warnAt && p >= warnAt && fill.classList.add("hot"), bar.appendChild(fill), r.appendChild(bar), r.appendChild(el("span", "pc-val", value)), r;
  }
  function pc(d) {
    var box = el("div", "vis vis-pc"), head = el("div", "vis-head");
    head.appendChild(el("span", "label", "PC \xB7 STATUS")), head.appendChild(el("span", "pc-uptime", "up " + (d.uptimeHours >= 48 ? Math.round(d.uptimeHours / 24) + " days" : d.uptimeHours + " h"))), box.appendChild(head), d.cpu && box.appendChild(meter("CPU", d.cpu.loadPct, (d.cpu.loadPct != null ? d.cpu.loadPct + "%" : "\u2014") + " \xB7 " + d.cpu.cores + " threads", 85)), d.memory && box.appendChild(meter("Memory", d.memory.usedPct, d.memory.usedGB + " / " + d.memory.totalGB + " GB", 88)), d.nvidia && (box.appendChild(meter("GPU", d.nvidia.loadPct, d.nvidia.loadPct + "% \xB7 " + d.nvidia.tempC + "\xB0C", 95)), box.appendChild(meter("VRAM", 100 * d.nvidia.memUsedMB / Math.max(1, d.nvidia.memTotalMB), (d.nvidia.memUsedMB / 1024).toFixed(1) + " / " + (d.nvidia.memTotalMB / 1024).toFixed(1) + " GB", 92))), (d.disks || []).forEach(function(k) {
      var used = k.sizeGB ? 100 * (k.sizeGB - k.freeGB) / k.sizeGB : 0;
      box.appendChild(meter(k.drive + (k.label ? " " + k.label : ""), used, k.freeGB + " GB free", 90));
    }), d.battery && box.appendChild(meter("Battery", d.battery.pct, d.battery.pct + "%" + (d.battery.charging ? " \xB7 charging" : "")));
    var names = [].concat(d.nvidia ? [d.nvidia.name] : d.gpus || []).concat(d.cpu && d.cpu.name ? [d.cpu.name] : []);
    if (names.length && box.appendChild(el("div", "pc-hw", names.join(" \xB7 "))), (d.topMemory || []).length) {
      var t = el("div", "pc-top");
      t.appendChild(el("div", "label", "MOST MEMORY"));
      var ul = el("ul", "");
      d.topMemory.forEach(function(p) {
        var li = el("li", "");
        li.appendChild(el("span", "", p.name)), li.appendChild(el("span", "pc-mb", p.mb >= 1024 ? (p.mb / 1024).toFixed(1) + " GB" : p.mb + " MB")), ul.appendChild(li);
      }), t.appendChild(ul), box.appendChild(t);
    }
    return box;
  }
  root.RoxyVisuals = { plan, planText, shade, values, weather, pc, wxIcon: icon };
})(typeof window < "u" ? window : globalThis);
