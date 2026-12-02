(function(root) {
  "use strict";
  var T = {
    en: {
      ask: "Ask VESPER about this",
      askBtn: "Ask",
      close: "Close",
      page: "Page",
      of: "of",
      find: "Find in document",
      fit: "Fit",
      dark: "Dark pages",
      askSel: "Ask about selection",
      noHits: "Not found",
      hits: function(n) {
        return n + (n === 1 ? " page" : " pages");
      },
      loading: "Opening\u2026",
      solid: "Solid",
      wire: "Wire",
      xray: "X-ray",
      spin: "Spin",
      reset: "Reset",
      tris: "triangles",
      parts: "parts",
      size: "size",
      hint3d: "Drag to turn \xB7 right-drag to move \xB7 scroll to zoom",
      askModel: "Ask VESPER about this model",
      noPdf: "Could not open this PDF."
    }
  };
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    return cls && (e.className = cls), text != null && (e.textContent = text), e;
  }
  function btn(text, cls, title) {
    var b = el("button", cls || "rv-btn", text);
    return b.type = "button", title && (b.title = title, b.setAttribute("aria-label", title)), b;
  }
  var pdfReady = null;
  function loadPdf() {
    return root.pdfjsLib ? Promise.resolve(root.pdfjsLib) : pdfReady || (pdfReady = new Promise(function(resolve, reject) {
      var s = document.createElement("script");
      s.type = "module", s.src = "pdfload.mjs";
      var t = setTimeout(function() {
        reject(new Error("pdf.js did not load"));
      }, 15e3);
      window.addEventListener("pdfjs-ready", function() {
        clearTimeout(t), resolve(root.pdfjsLib);
      }, { once: !0 }), s.onerror = function() {
        clearTimeout(t), reject(new Error("pdf.js did not load"));
      }, document.head.appendChild(s);
    }), pdfReady);
  }
  var current = null;
  function close() {
    if (current) {
      var c = current;
      current = null;
      try {
        c.destroy();
      } catch {
      }
      c.box.remove(), c.onClose && c.onClose();
    }
  }
  function open(host, o) {
    close();
    var L = T.en, box = el("div", "rv rv-" + o.kind), bar = el("div", "rv-bar"), title = el("div", "rv-title");
    title.appendChild(el("span", "rv-kind", o.kind === "pdf" ? "PDF" : "3D")), title.appendChild(el("span", "rv-name", o.name || ""));
    var meta = el("span", "rv-meta");
    title.appendChild(meta), bar.appendChild(title);
    var tools = el("div", "rv-tools");
    bar.appendChild(tools);
    var x = btn("\xD7", "rv-btn rv-close", L.close);
    x.addEventListener("click", close), bar.appendChild(x), box.appendChild(bar);
    var stage = el("div", "rv-stage");
    box.appendChild(stage);
    var ask = el("form", "rv-ask"), input = el("input", "rv-input");
    input.type = "text", input.placeholder = o.kind === "pdf" ? L.ask : L.askModel, input.setAttribute("aria-label", input.placeholder);
    var go = el("button", "btn btn-amber rv-go", L.askBtn);
    go.type = "submit", ask.appendChild(input), ask.appendChild(go), box.appendChild(ask), host.appendChild(box);
    var ctl = { box, onClose: o.onClose, destroy: function() {
    } };
    current = ctl, document.addEventListener("keydown", onKey);
    var prevDestroy;
    function onKey(e) {
      e.key === "Escape" && current === ctl && !e.defaultPrevented && document.activeElement !== input && close();
    }
    ctl.destroy = function() {
      document.removeEventListener("keydown", onKey), prevDestroy && prevDestroy();
    };
    var getContext = function() {
      return {};
    };
    if (ask.addEventListener("submit", function(e) {
      e.preventDefault();
      var q = input.value.trim();
      if (!(!q || !o.onAsk)) {
        var c = getContext();
        c.question = q, input.value = "", o.onAsk(c);
      }
    }), o.kind === "model") {
      var model = o.model;
      try {
        model || (model = root.RoxyModel.parse(o.buffer, o.name));
      } catch (err) {
        return stage.appendChild(el("div", "rv-error", err.message)), ctl;
      }
      var st = model.stats;
      meta.textContent = model.format + " \xB7 " + root.RoxyModel.fmtNum(st.triangles) + " " + L.tris + (st.meshes > 1 ? " \xB7 " + st.meshes + " " + L.parts : "");
      var canvas = el("canvas", "rv-canvas");
      stage.appendChild(canvas);
      var info = el("div", "rv-3dinfo");
      if (info.appendChild(el("div", "", L.size + " " + root.RoxyModel.fmtSize(st.size))), model.groups.length > 1) {
        var ul = el("ul", "rv-parts");
        model.groups.slice(0, 30).forEach(function(g) {
          ul.appendChild(el("li", "", g.name + " \xB7 " + root.RoxyModel.fmtNum(Math.round(g.count / 3))));
        }), info.appendChild(ul);
      }
      stage.appendChild(info), stage.appendChild(el("div", "rv-hint", L.hint3d));
      var v;
      try {
        v = root.RoxyModel.view(canvas, model, { snapshots: !0, autoRotate: !1 });
      } catch (err2) {
        return stage.replaceChildren(el("div", "rv-error", err2.message)), ctl;
      }
      prevDestroy = function() {
        v.destroy();
      };
      var seg = el("div", "rv-seg");
      [["solid", L.solid], ["wire", L.wire], ["xray", L.xray]].forEach(function(m, i) {
        var b = btn(m[1], "rv-segbtn" + (i === 0 ? " on" : ""));
        b.addEventListener("click", function() {
          seg.querySelectorAll(".rv-segbtn").forEach(function(z) {
            z.classList.toggle("on", z === b);
          }), v.setMode(m[0]);
        }), seg.appendChild(b);
      }), tools.appendChild(seg);
      var spin = btn(L.spin, "rv-btn rv-toggle"), spinning = !1;
      spin.addEventListener("click", function() {
        spinning = !spinning, spin.classList.toggle("on", spinning), v.setAutoRotate(spinning);
      }), tools.appendChild(spin);
      var rs = btn(L.reset, "rv-btn");
      return rs.addEventListener("click", function() {
        v.reset();
      }), tools.appendChild(rs), getContext = function() {
        var r = canvas.getBoundingClientRect(), w = Math.min(1024, Math.round(r.width)), h = Math.min(1024, Math.round(r.height));
        return { snapshot: v.snapshot(Math.max(256, w), Math.max(256, h)), model };
      }, ctl;
    }
    var scroller = el("div", "rv-pages");
    stage.appendChild(scroller);
    var loading = el("div", "rv-loading", L.loading);
    stage.appendChild(loading);
    var nav = el("div", "rv-nav"), pageIn = el("input", "rv-pagein");
    pageIn.type = "text", pageIn.inputMode = "numeric", pageIn.value = "1", pageIn.setAttribute("aria-label", L.page);
    var total = el("span", "rv-total", "/ \u2013");
    nav.appendChild(pageIn), nav.appendChild(total);
    var zout = btn("\u2212", "rv-btn rv-icon", "Zoom out"), zfit = btn(L.fit, "rv-btn"), zin = btn("+", "rv-btn rv-icon", "Zoom in"), find = el("input", "rv-find");
    find.type = "search", find.placeholder = L.find, find.setAttribute("aria-label", L.find);
    var findInfo = el("span", "rv-findinfo"), dark = btn("\u25D0", "rv-btn rv-icon rv-toggle", L.dark);
    tools.appendChild(nav), tools.appendChild(zout), tools.appendChild(zfit), tools.appendChild(zin), tools.appendChild(find), tools.appendChild(findInfo), tools.appendChild(dark);
    try {
      localStorage.getItem("roxy-dark-pages") === "1" && (box.classList.add("dark-pages"), dark.classList.add("on"));
    } catch {
    }
    dark.addEventListener("click", function() {
      var on = box.classList.toggle("dark-pages");
      dark.classList.toggle("on", on);
      try {
        localStorage.setItem("roxy-dark-pages", on ? "1" : "0");
      } catch {
      }
    });
    var doc = null, pages = [], scale = 1, fitMode = !0, curPage = 1, observer = null, query = "", hitPages = [], hitIdx = -1, dead = !1, selChip = btn(L.askSel, "btn btn-amber rv-selchip");
    selChip.hidden = !0, stage.appendChild(selChip);
    function baseWidth() {
      return Math.max(200, scroller.clientWidth - 32);
    }
    function layout() {
      if (doc) {
        var keep = curPage;
        pages.forEach(function(p) {
          var s = fitMode ? baseWidth() / p.w : scale;
          p.scale = s, p.div.style.width = Math.floor(p.w * s) + "px", p.div.style.height = Math.floor(p.h * s) + "px", p.div.style.setProperty("--total-scale-factor", s), p.rendered && Math.abs(p.rendered - s) > 0.01 && (p.rendered = 0, p.canvas.remove(), p.text.replaceChildren());
        }), fitMode && pages[0] && (scale = pages[0].scale), goTo(keep, !0), check();
      }
    }
    function render(p) {
      if (!(p.rendering || p.rendered === p.scale || dead)) {
        p.rendering = !0;
        var s = p.scale, dpr = Math.min(2, window.devicePixelRatio || 1);
        doc.getPage(p.n).then(function(page) {
          var vp = page.getViewport({ scale: s }), c = el("canvas", "rv-canvas-page");
          c.width = Math.floor(vp.width * dpr), c.height = Math.floor(vp.height * dpr), c.style.width = Math.floor(vp.width) + "px", c.style.height = Math.floor(vp.height) + "px";
          var task = page.render({ canvasContext: c.getContext("2d"), canvas: c, viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null });
          return task.promise.then(function() {
            if (dead || p.scale !== s) {
              p.rendering = !1;
              return;
            }
            return p.canvas && p.canvas.remove(), p.canvas = c, p.div.insertBefore(c, p.text), p.rendered = s, p.rendering = !1, page.getTextContent().then(function(tc) {
              p.text.replaceChildren();
              var tl = new root.pdfjsLib.TextLayer({ textContentSource: tc, container: p.text, viewport: vp });
              return tl.render().then(function() {
                mark(p);
              });
            });
          });
        }).catch(function() {
          p.rendering = !1;
        });
      }
    }
    function check() {
      var top = scroller.scrollTop, bottom = top + scroller.clientHeight, best = null, bestVis = -1;
      pages.forEach(function(p) {
        var y = p.div.offsetTop, h = p.div.offsetHeight;
        y + h > top - 800 && y < bottom + 800 && render(p);
        var vis = Math.min(bottom, y + h) - Math.max(top, y);
        vis > bestVis && (bestVis = vis, best = p);
      }), best && best.n !== curPage && (curPage = best.n, document.activeElement !== pageIn && (pageIn.value = String(curPage)));
    }
    function goTo(n, instant) {
      n = Math.max(1, Math.min(pages.length, n | 0));
      var p = pages[n - 1];
      p && (curPage = n, pageIn.value = String(n), scroller.scrollTo({ top: p.div.offsetTop - 12, behavior: instant ? "auto" : "smooth" }));
    }
    function zoom(f) {
      fitMode = !1, scale = Math.max(0.3, Math.min(5, scale * f)), layout();
    }
    function mark(p) {
      if (!query) {
        p.text.querySelectorAll(".rv-hit").forEach(function(s) {
          s.classList.remove("rv-hit");
        });
        return;
      }
      var q = query.toLowerCase();
      p.text.querySelectorAll("span").forEach(function(s) {
        s.classList.toggle("rv-hit", s.textContent.toLowerCase().indexOf(q) >= 0);
      });
    }
    var textCache = {};
    function pageText(n) {
      return textCache[n] ? Promise.resolve(textCache[n]) : doc.getPage(n).then(function(pg) {
        return pg.getTextContent();
      }).then(function(tc) {
        return textCache[n] = tc.items.map(function(i) {
          return i.str;
        }).join(" "), textCache[n];
      });
    }
    async function search(q) {
      if (query = q.trim(), pages.forEach(mark), !query) {
        findInfo.textContent = "", hitPages = [];
        return;
      }
      hitPages = [];
      for (var low = query.toLowerCase(), i = 1; i <= pages.length && !dead; i++) {
        var t = await pageText(i);
        t.toLowerCase().indexOf(low) >= 0 && hitPages.push(i);
      }
      q.trim() === query && (findInfo.textContent = hitPages.length ? L.hits(hitPages.length) : L.noHits, hitIdx = -1, nextHit());
    }
    function nextHit() {
      hitPages.length && (hitIdx = (hitIdx + 1) % hitPages.length, goTo(hitPages[hitIdx]), findInfo.textContent = hitIdx + 1 + "/" + hitPages.length + " \xB7 " + L.page.toLowerCase() + " " + hitPages[hitIdx]);
    }
    find.addEventListener("keydown", function(e) {
      e.key === "Enter" && (e.preventDefault(), find.value.trim() === query && hitPages.length ? nextHit() : search(find.value));
    }), find.addEventListener("search", function() {
      find.value || search("");
    }), pageIn.addEventListener("keydown", function(e) {
      e.key === "Enter" && (e.preventDefault(), goTo(parseInt(pageIn.value, 10) || 1), pageIn.blur());
    }), zin.addEventListener("click", function() {
      zoom(1.2);
    }), zout.addEventListener("click", function() {
      zoom(1 / 1.2);
    }), zfit.addEventListener("click", function() {
      fitMode = !0, layout();
    });
    var raf = 0;
    scroller.addEventListener("scroll", function() {
      raf || (raf = requestAnimationFrame(function() {
        raf = 0, check();
      })), selChip.hidden = !0;
    }, { passive: !0 }), scroller.addEventListener("wheel", function(e) {
      e.ctrlKey && (e.preventDefault(), zoom(e.deltaY < 0 ? 1.1 : 1 / 1.1));
    }, { passive: !1 });
    var ro = typeof ResizeObserver < "u" ? new ResizeObserver(function() {
      fitMode && layout();
    }) : null;
    ro && ro.observe(scroller);
    function selectionText() {
      var s = window.getSelection && window.getSelection();
      return !s || s.isCollapsed || !scroller.contains(s.anchorNode) ? "" : String(s).replace(/\s+/g, " ").trim().slice(0, 4e3);
    }
    document.addEventListener("selectionchange", onSel);
    function onSel() {
      var t = selectionText();
      if (!t) {
        selChip.hidden = !0;
        return;
      }
      var r = window.getSelection().getRangeAt(0).getBoundingClientRect(), sr = stage.getBoundingClientRect();
      selChip.style.left = Math.max(8, Math.min(sr.width - 180, r.left - sr.left)) + "px", selChip.style.top = Math.max(8, r.bottom - sr.top + 8) + "px", selChip.hidden = !1;
    }
    return selChip.addEventListener("mousedown", function(e) {
      e.preventDefault();
    }), selChip.addEventListener("click", function() {
      var t = selectionText();
      t && (input.value = "", input.focus(), input.dataset.sel = t, input.placeholder = "\u201C" + (t.length > 60 ? t.slice(0, 57) + "\u2026" : t) + "\u201D", selChip.hidden = !0);
    }), getContext = function() {
      var c = { page: curPage, pages: pages.length };
      if (input.dataset.sel)
        c.selection = input.dataset.sel, delete input.dataset.sel, input.placeholder = L.ask;
      else {
        var t = selectionText();
        t && (c.selection = t);
      }
      return c;
    }, prevDestroy = function() {
      dead = !0, ro && ro.disconnect(), document.removeEventListener("selectionchange", onSel), doc && doc.destroy();
    }, loadPdf().then(function(lib) {
      return lib.getDocument({ data: new Uint8Array(o.buffer.slice(0)), isEvalSupported: !1, standardFontDataUrl: "pdfjs/standard_fonts/" }).promise;
    }).then(function(d) {
      if (dead) {
        d.destroy();
        return;
      }
      return doc = d, total.textContent = "/ " + d.numPages, meta.textContent = d.numPages + " pages", d.getPage(1).then(function(p1) {
        for (var vp1 = p1.getViewport({ scale: 1 }), i = 1; i <= d.numPages; i++) {
          var div = el("div", "rv-page");
          div.dataset.page = i;
          var text = el("div", "textLayer");
          div.appendChild(text), div.style.setProperty("--scale-round-x", "1px"), div.style.setProperty("--scale-round-y", "1px"), scroller.appendChild(div), pages.push({ n: i, div, text, w: vp1.width, h: vp1.height, scale: 1, rendered: 0 });
        }
        loading.remove(), layout(), o.page && goTo(o.page, !0);
        var i2 = 2;
        (function next() {
          if (!(dead || i2 > d.numPages)) {
            var n = i2++;
            d.getPage(n).then(function(pg) {
              var vp = pg.getViewport({ scale: 1 }), p = pages[n - 1];
              (Math.abs(vp.width - p.w) > 1 || Math.abs(vp.height - p.h) > 1) && (p.w = vp.width, p.h = vp.height, layout()), setTimeout(next, 0);
            });
          }
        })();
      });
    }).catch(function(err) {
      loading.textContent = L.noPdf + (err && err.message ? " (" + err.message + ")" : ""), loading.classList.add("rv-error");
    }), ctl;
  }
  root.RoxyViewer = { open, close, isOpen: function() {
    return !!current;
  }, loadPdf };
})(typeof window < "u" ? window : globalThis);
