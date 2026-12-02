(function() {
  "use strict";
  var $ = function(id) {
    return document.getElementById(id);
  }, vault = window.RoxyVault, NATIVE = window.RoxyBridge && window.RoxyBridge.native ? window.RoxyBridge : null, API = "https://api.anthropic.com/v1/messages", MODEL_NAMES = { instant: "DIRECT", auto: "AUTOMATISCH", free: "GRATIS \xB7 AUTO", claude: "CLAUDE EERST", "claude-haiku-5-5": "HAIKU 5.5", "claude-sonnet-5-5": "SONNET 5.5", "claude-opus-5-5": "OPUS 5.5" }, SYNC_URL = "https://kyxvrcheqrrnmqqjgsjd.supabase.co", SYNC_KEY = "sb_publishable_woss__EKo9I8v5TD25rOVg_DmMAMdUU", sync = null, DEFAULT_DATA = { name: "", apiKey: "", aiKeys: {}, aiCatalog: {}, model: "auto", speak: !1, wake: !0, search: !0, autolock: 6e4, chats: [], deviceId: "", deviceName: "Telefoon", handoffSeen: 0, v: 3 }, records = null, tools = null;
  function isChat(c) {
    return c && !RoxyBrain.isRecord(c.id);
  }
  function chatsOnly() {
    return state.data ? state.data.chats.filter(isChat) : [];
  }
  function device() {
    return { id: state.data.deviceId, name: state.data.deviceName || "Telefoon" };
  }
  var state = {
    data: null,
    // decrypted vault contents, only while unlocked
    chat: null,
    busy: null,
    // { controller, msg, node, firstAt }
    speaking: !1,
    listening: !1,
    hiddenAt: 0
  };
  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    return cls && (e.className = cls), text != null && (e.textContent = text), e;
  }
  function secs(ms) {
    return (ms / 1e3).toFixed(1).replace(".", ",") + "s";
  }
  function modelName(id) {
    return MODEL_NAMES[id] || (/^[a-z]+:/.test(id || "") ? RoxyAI.label(id).toUpperCase() : String(id || "").replace(/^claude-/, "").toUpperCase());
  }
  function jv() {
    return RoxyJarvis.settings(state.data && state.data.jarvis);
  }
  function jAddress() {
    return jv().persona ? "Sir" : "";
  }
  function setJ(patch) {
    state.data.jarvis = Object.assign({}, jv(), patch), save();
  }
  function hasBrain() {
    return !!(state.data && (state.data.apiKey || Object.keys(state.data.aiKeys || {}).length));
  }
  function keyFor(p) {
    return state.data ? p === "anthropic" ? state.data.apiKey || "" : (state.data.aiKeys || {})[p] || "" : "";
  }
  function show(id) {
    ["setup", "lock", "chat", "settings", "pinchange", "voice", "lists", "features"].forEach(function(s) {
      $(s).hidden = s !== id;
    }), id !== "chat" && closeDrawer();
  }
  var toastTimer;
  function toast(msg) {
    var t = $("toast");
    t.textContent = msg, t.hidden = !1, clearTimeout(toastTimer), toastTimer = setTimeout(function() {
      t.hidden = !0;
    }, 2600);
  }
  function copy(text, btn) {
    if (NATIVE) {
      if (NATIVE.copy(text), btn) {
        var o0 = btn.textContent;
        btn.textContent = "Gekopieerd", setTimeout(function() {
          btn.textContent = o0;
        }, 1200);
      }
      return;
    }
    navigator.clipboard && navigator.clipboard.writeText(text).then(function() {
      if (btn) {
        var o = btn.textContent;
        btn.textContent = "Gekopieerd", setTimeout(function() {
          btn.textContent = o;
        }, 1200);
      }
    }, function() {
    });
  }
  function fmtWait(ms) {
    var s = Math.ceil(ms / 1e3);
    return s >= 60 ? Math.ceil(s / 60) + " min" : s + " s";
  }
  var saveTimer = null;
  function save(now) {
    if (!(!state.data || !vault.isUnlocked())) {
      clearTimeout(saveTimer);
      var run = function() {
        state.data && vault.isUnlocked() && vault.write(state.data).catch(function() {
        });
      };
      now ? run() : saveTimer = setTimeout(function() {
        (window.requestIdleCallback || setTimeout)(run, { timeout: 1500 });
      }, 900);
    }
  }
  var LETTERS = ["", "", "ABC", "DEF", "GHI", "JKL", "MNO", "PQRS", "TUV", "WXYZ"];
  function Pinpad(host, opts) {
    var self = this, value = "", length = opts.length || 6, busy = !1;
    host.replaceChildren();
    var dots = el("div", "pin-dots");
    dots.setAttribute("aria-hidden", "true");
    var err = el("div", "pin-error");
    err.setAttribute("role", "alert");
    var keys = el("div", "pin-keys"), live = el("div", "sr-only");
    live.setAttribute("aria-live", "polite"), host.appendChild(dots), host.appendChild(err), host.appendChild(keys), host.appendChild(live);
    function drawDots() {
      dots.replaceChildren();
      for (var i = 0; i < length; i++) dots.appendChild(el("span", i < value.length ? "on" : ""));
      live.textContent = value.length + " van " + length + " cijfers";
    }
    function press(d) {
      if (!(busy || value.length >= length) && (err.textContent = "", dots.classList.remove("bad"), value += d, drawDots(), value.length === length)) {
        var v = value;
        setTimeout(function() {
          opts.onComplete(v, self);
        }, 90);
      }
    }
    function back() {
      busy || (value = value.slice(0, -1), drawDots());
    }
    [1, 2, 3, 4, 5, 6, 7, 8, 9].forEach(function(n) {
      var b = el("button", "pin-key");
      b.type = "button", b.appendChild(document.createTextNode(String(n))), LETTERS[n] && b.appendChild(el("small", "", LETTERS[n])), b.setAttribute("aria-label", String(n)), b.addEventListener("click", function() {
        press(String(n));
      }), keys.appendChild(b);
    });
    var left = el("button", "pin-key plain", opts.leftLabel || "");
    left.type = "button", opts.leftLabel ? left.addEventListener("click", opts.onLeft) : left.disabled = !0, opts.leftLabel || (left.style.visibility = "hidden");
    var zero = el("button", "pin-key", "0");
    zero.type = "button", zero.setAttribute("aria-label", "0"), zero.addEventListener("click", function() {
      press("0");
    });
    var del = el("button", "pin-key plain", "\u232B");
    del.type = "button", del.setAttribute("aria-label", "Wissen"), del.addEventListener("click", back), keys.appendChild(left), keys.appendChild(zero), keys.appendChild(del), this.onKey = function(e) {
      host.offsetParent !== null && (/^[0-9]$/.test(e.key) ? (press(e.key), e.preventDefault()) : e.key === "Backspace" && (back(), e.preventDefault()));
    }, document.addEventListener("keydown", this.onKey), this.reset = function() {
      value = "", drawDots();
    }, this.fail = function(msg) {
      value = "", drawDots(), dots.classList.remove("bad"), dots.offsetWidth, dots.classList.add("bad"), err.textContent = msg || "", navigator.vibrate && navigator.vibrate(120);
    }, this.message = function(msg) {
      err.textContent = msg || "";
    }, this.setLength = function(n) {
      length = n, value = "", drawDots();
    }, this.setBusy = function(b) {
      busy = b, host.classList.toggle("pin-busy", b), keys.querySelectorAll("button").forEach(function(k) {
        k.disabled = b || k === left && !opts.leftLabel;
      });
    }, this.destroy = function() {
      document.removeEventListener("keydown", self.onKey);
    }, drawDots();
  }
  function headers(key) {
    return {
      "content-type": "application/json",
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true"
    };
  }
  async function testKey(key) {
    try {
      var res = await fetch(API, { method: "POST", headers: headers(key), body: JSON.stringify({ model: RoxyBrain.HAIKU, max_tokens: 1, messages: [{ role: "user", content: "hi" }] }) });
      return res.ok ? { ok: !0 } : { ok: !1, message: RoxyBrain.friendlyError(res.status, await res.text().catch(function() {
        return "";
      })) };
    } catch {
      return { ok: !1, message: "Could not reach Claude. Check your internet connection." };
    }
  }
  function b64utf8(str) {
    for (var bytes = new TextEncoder().encode(str), bin = "", i = 0; i < bytes.length; i += 32768) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
    return btoa(bin);
  }
  async function aiHttp(url, o) {
    try {
      var r = await fetch(url, { method: o.method || "GET", headers: o.headers, body: o.body, signal: o.signal });
      return r;
    } catch (e) {
      if (o.signal && o.signal.aborted || !NATIVE || !NATIVE.aiRequest) throw e;
      var body = o.body == null ? "" : typeof o.body == "string" ? b64utf8(o.body) : RoxySources.b64(o.body), n = await NATIVE.aiRequest(o.method || "GET", url, o.headers || {}, body);
      return { status: n.status, text: n.text || "" };
    }
  }
  async function aiGetJson(url, headers2) {
    var r = await aiHttp(url, { headers: headers2 }), t = typeof r.text == "string" ? r.text : await r.text(), j = {};
    try {
      j = JSON.parse(t);
    } catch {
      j = {};
    }
    return { status: r.status, json: j };
  }
  function aiState() {
    var keys = {}, cat = {};
    return RoxyAI.ORDER.forEach(function(p) {
      keyFor(p) && (keys[p] = !0);
    }), Object.keys(state.data.aiCatalog || {}).forEach(function(p) {
      keys[p] && state.data.aiCatalog[p].models && (cat[p] = state.data.aiCatalog[p].models);
    }), { keys, catalog: cat, claudeSetting: /^claude-/.test(state.data.model) ? state.data.model : "auto" };
  }
  async function refreshCatalog(p, force) {
    var c = (state.data.aiCatalog || {})[p];
    if (!keyFor(p) || p === "anthropic") return [];
    if (!force && c && Date.now() - c.at < 12 * 3600 * 1e3 && c.models && c.models.length) return c.models;
    var models = await RoxyAI.discover(p, keyFor(p), aiGetJson);
    return state.data.aiCatalog = state.data.aiCatalog || {}, state.data.aiCatalog[p] = { at: Date.now(), models }, save(), models;
  }
  function refreshCatalogs() {
    Object.keys(state.data.aiKeys || {}).forEach(function(p) {
      refreshCatalog(p).catch(function() {
      });
    });
  }
  var lastSwitch = null, transport = RoxyAI.makeTransport({
    anthropic: function(b, onEvent, signal) {
      return claudeTransport(b, onEvent, signal);
    },
    key: keyFor,
    http: aiHttp,
    entry: function(model) {
      var pm = RoxyAI.parseModel(model), c = state.data && state.data.aiCatalog && state.data.aiCatalog[pm.provider];
      return c && c.models && c.models.find(function(m) {
        return m.id === pm.id;
      }) || null;
    },
    chain: function(b) {
      return Array.isArray(b._chain) ? b._chain : [];
    },
    onSwitch: function(from, to, why) {
      lastSwitch = { from, to, why };
    }
  });
  async function testAnyKey(key, provider) {
    if (provider = provider || RoxyAI.detectKey(key), !provider) return { ok: !1, message: "I don\u2019t recognise this key. Pick the service in Settings \u203A AI models." };
    if (provider === "anthropic") {
      var r = await testKey(key);
      return r.provider = provider, r;
    }
    try {
      var models = await RoxyAI.discover(provider, key, aiGetJson);
      return models.length ? { ok: !0, provider, models } : { ok: !1, message: RoxyAI.PROVIDERS[provider].name + " has no usable models for this key." };
    } catch (e) {
      var name = RoxyAI.PROVIDERS[provider].name;
      return { ok: !1, message: e && (e.status === 401 || e.status === 403 || e.status === 400) ? name + " does not accept this key." : "Could not reach " + name + "." };
    }
  }
  function storeKey(res, key) {
    res.provider === "anthropic" ? state.data.apiKey = key : (state.data.aiKeys = Object.assign({}, state.data.aiKeys || {}), state.data.aiKeys[res.provider] = key, state.data.aiCatalog = Object.assign({}, state.data.aiCatalog || {}), state.data.aiCatalog[res.provider] = { at: Date.now(), models: res.models });
  }
  async function claudeTransport(body, onEvent, signal) {
    body = RoxyAI.stripPrivate(body);
    var res;
    try {
      res = await fetch(API, { method: "POST", signal, headers: headers(state.data.apiKey), body: JSON.stringify(body) });
    } catch {
      return signal && signal.aborted ? { ok: !1, aborted: !0 } : { ok: !1, network: !0 };
    }
    if (!res.ok) return { ok: !1, status: res.status, body: await res.text().catch(function() {
      return "";
    }) };
    try {
      for (var reader = res.body.getReader(), decoder = new TextDecoder(), buf = ""; ; ) {
        var r = await reader.read();
        if (r.done) break;
        buf += decoder.decode(r.value, { stream: !0 });
        for (var idx; (idx = buf.indexOf(`

`)) >= 0; ) {
          var chunk = buf.slice(0, idx);
          buf = buf.slice(idx + 2);
          var line = chunk.split(`
`).find(function(l) {
            return l.indexOf("data:") === 0;
          });
          if (line) {
            var ev;
            try {
              ev = JSON.parse(line.slice(5).trim());
            } catch {
              continue;
            }
            onEvent(ev);
          }
        }
      }
    } catch {
      return signal && signal.aborted ? { ok: !1, aborted: !0 } : { ok: !1, network: !0 };
    }
    return { ok: !0 };
  }
  var recStore = {
    all: function() {
      return state.data ? state.data.chats : [];
    },
    put: async function(r) {
      if (state.data) {
        r.updated = r.updated || Date.now();
        var list = state.data.chats, i = list.findIndex(function(x) {
          return x.id === r.id;
        });
        i >= 0 ? list[i] = r : list.push(r), save(), sync && sync.changed(r.id), onRecordsChanged();
      }
    },
    remove: async function(id) {
      state.data && (state.data.chats = state.data.chats.filter(function(x) {
        return x.id !== id;
      }), save(), sync && sync.deleted(id), onRecordsChanged());
    }
  };
  function onRecordsChanged() {
    $("settings").hidden || (renderMemory(), renderUsage()), $("lists").hidden || renderLists(), syncReminders();
  }
  var lastRemSig = "", askedNotify = !1;
  function syncReminders() {
    if (!(!NATIVE || !records)) {
      var list = records.reminders(!1).map(function(r) {
        return { id: r.id, text: r.text, at: r.at };
      }), sig = JSON.stringify(list);
      sig !== lastRemSig && (lastRemSig = sig, list.length && !askedNotify && (askedNotify = !0, NATIVE.ensureNotifications()), NATIVE.setReminders(list));
    }
  }
  var warmAt = 0;
  function warm() {
    !state.data || !state.data.apiKey || Date.now() - warmAt < 45e3 || (warmAt = Date.now(), fetch("https://api.anthropic.com/v1/models?limit=1", { headers: headers(state.data.apiKey) }).catch(function() {
    }));
  }
  function confirmMessage(card) {
    return new Promise(function(resolve) {
      var b = state.busy, host = b && b.node;
      if (!host) {
        resolve({ ok: !1 });
        return;
      }
      $("voice").hidden || show("chat");
      var box = el("div", "wa-card");
      box.appendChild(el("div", "label", "WHATSAPP" + (card.to ? " \xB7 " + card.to.toUpperCase() : "")));
      var sel = null, contacts = card.contacts || [];
      contacts.length > 1 ? (sel = document.createElement("select"), sel.className = "field", contacts.forEach(function(c, i) {
        sel.appendChild(new Option(c.name + " \xB7 +" + c.phone, String(i)));
      }), box.appendChild(sel)) : contacts.length === 1 ? box.appendChild(el("div", "row-sub", contacts[0].name + " \xB7 +" + contacts[0].phone)) : box.appendChild(el("div", "row-sub", card.to ? "\u201C" + card.to + "\u201D is not in your contacts; you pick the contact in WhatsApp." : "You pick the contact in WhatsApp."));
      var ta = document.createElement("textarea");
      ta.className = "field wa-text", ta.value = card.text, ta.rows = 3, box.appendChild(ta);
      var row = el("div", "wa-actions"), ok = el("button", "btn btn-amber", "Open in WhatsApp");
      ok.type = "button";
      var no = el("button", "btn btn-ghost", "Cancel");
      no.type = "button", row.appendChild(no), row.appendChild(ok), box.appendChild(row);
      var finished = !1;
      function done(res, label) {
        finished || (finished = !0, row.replaceChildren(el("span", "row-sub", label)), ta.disabled = !0, sel && (sel.disabled = !0), b.msg.meta.wa = { to: res.name || card.to || "", text: res.text || card.text, status: res.ok ? "open" : "cancel" }, resolve(res));
      }
      ok.addEventListener("click", function() {
        var c = sel ? contacts[+sel.value] : contacts[0];
        done({ ok: !0, text: ta.value, phone: c && c.phone, name: c && c.name }, "Geopend in WhatsApp. Druk daar op verzenden.");
      }), no.addEventListener("click", function() {
        done({ ok: !1 }, "Cancelled. Nothing was sent.");
      }), b.controller.signal.addEventListener("abort", function() {
        done({ ok: !1 }, "Stopped. Nothing was sent.");
      }), host.appendChild(box);
      var boxEl = $("messages");
      boxEl.scrollTop = boxEl.scrollHeight, navigator.vibrate && navigator.vibrate(20);
    });
  }
  function activity() {
    return state.listening ? "listen" : state.busy && !state.busy.firstAt ? "think" : state.busy ? "answer" : state.speaking ? "speak" : "idle";
  }
  function refreshStatus() {
    var a = activity(), label = { idle: "READY", think: "THINKING", answer: "ANSWERING", speak: "SPEAKING", listen: "LISTENING" }[a], ctl = { think: "VESPER denkt na", answer: "VESPER antwoordt", speak: "VESPER spreekt", listen: "VESPER luistert" }[a];
    RoxyOrb.setAll(a), document.body.classList.toggle("is-listening", a === "listen"), document.body.classList.toggle("is-speaking", a === "speak"), document.body.classList.toggle("is-working", a === "think" || a === "answer");
    var ts = $("top-state");
    a === "idle" && wake.running && (label = "HEY JARVIS"), ts.textContent = label, ts.className = "state" + (a === "listen" ? " listen" : a !== "idle" ? " on" : ""), $("control-row").hidden = a === "idle", $("ctl-text").textContent = ctl || "", $("btn-send").disabled = !!state.busy, $("btn-mic").classList.toggle("listening", state.listening), refreshVoice();
  }
  function newChat() {
    state.busy && stopAll(), state.chat = { id: uid(), title: "New chat", created: Date.now(), updated: Date.now(), messages: [] }, renderMessages(), closeDrawer();
  }
  function commitChat() {
    var c = state.chat;
    if (!(!c || !c.messages.length)) {
      c.updated = Date.now(), c.dev = device();
      var list = state.data.chats, i = list.findIndex(function(x) {
        return x.id === c.id;
      });
      i >= 0 ? list[i] = c : list.push(c), save(), sync && sync.changed(c.id);
    }
  }
  function openChat(id) {
    state.busy && stopAll();
    var c = state.data.chats.find(function(x) {
      return x.id === id;
    });
    !c || !isChat(c) || (state.chat = c, $("handoff").hidden = !0, renderMessages(), closeDrawer());
  }
  function deleteChat(id) {
    state.data.chats = state.data.chats.filter(function(x) {
      return x.id !== id;
    }), save(), sync && sync.deleted(id), state.chat && state.chat.id === id && newChat(), renderChatList();
  }
  function renderChatList() {
    var box = $("chat-list");
    box.replaceChildren();
    var q = ($("chat-search").value || "").trim();
    if (q) {
      var seen = {}, any = !1;
      chatsOnly().filter(function(c) {
        return (c.title || "").toLowerCase().indexOf(q.toLowerCase()) >= 0;
      }).slice(0, 8).concat(RoxyTools.searchChatList(state.data.chats, q).map(function(h) {
        return { id: h.chatId, title: h.title, snippet: h.snippet };
      })).forEach(function(c) {
        if (!seen[c.id]) {
          seen[c.id] = !0, any = !0;
          var row = el("div", "chat-item"), open = el("button", "chat-open", c.title);
          open.type = "button", c.snippet && open.appendChild(el("span", "hit-snippet", c.snippet)), open.addEventListener("click", function() {
            $("chat-search").value = "", openChat(c.id);
          }), row.appendChild(open), box.appendChild(row);
        }
      }), any || box.appendChild(el("div", "drawer-empty", "Nothing found."));
      return;
    }
    var chats = chatsOnly().sort(function(a, b) {
      return b.updated - a.updated;
    });
    if (!chats.length) {
      box.appendChild(el("div", "drawer-empty", "Your chats will appear here."));
      return;
    }
    var today2 = /* @__PURE__ */ new Date();
    today2.setHours(0, 0, 0, 0), [["TODAY", function(c) {
      return c.updated >= today2.getTime();
    }], ["EARLIER", function(c) {
      return c.updated < today2.getTime();
    }]].forEach(function(g) {
      var items = chats.filter(g[1]);
      items.length && (box.appendChild(el("div", "label", g[0])), items.forEach(function(c) {
        var row = el("div", "chat-item" + (state.chat && state.chat.id === c.id ? " active" : "")), open = el("button", "chat-open", c.title);
        open.type = "button", open.addEventListener("click", function() {
          openChat(c.id);
        });
        var del = el("button", "chat-del", "\xD7");
        del.type = "button", del.setAttribute("aria-label", "Delete " + c.title), del.addEventListener("click", function() {
          deleteChat(c.id);
        }), row.appendChild(open), row.appendChild(del), box.appendChild(row);
      }));
    });
  }
  function openDrawer() {
    renderChatList(), $("drawer-model").textContent = "MODEL " + modelName(state.data.model), $("drawer").hidden = !1, $("scrim").hidden = !1;
  }
  function closeDrawer() {
    $("drawer").hidden = !0, $("scrim").hidden = !0;
  }
  function replyMeta(m) {
    var bits = ["VESPER"];
    return m.meta && m.meta.model && bits.push(modelName(m.meta.model)), m.meta && m.meta.lang && bits.push(m.meta.lang.toUpperCase()), m.meta && m.meta.latency && bits.push(secs(m.meta.latency)), m.meta && m.meta.activity && bits.push(m.meta.activity), bits.join(" \xB7 ");
  }
  function sourcesNode(list) {
    var box = el("div", "sources");
    return box.appendChild(el("span", "label", "SOURCES")), list.slice(0, 8).forEach(function(src, i) {
      var a = el("a", "source", i + 1 + " \xB7 " + src.title);
      a.href = src.url, box.appendChild(a);
    }), box;
  }
  function fillReply(node, m, streaming) {
    var body = node.querySelector(".reply-body"), out;
    if (streaming ? (body.querySelectorAll(".caret").forEach(function(c) {
      c.remove();
    }), out = RoxyMarkdown.paint(body, m.content || "", node._md || (node._md = {}))) : (node._md = null, out = RoxyMarkdown.render(m.content || ""), body.innerHTML = out.html), streaming) {
      var caret = el("span", "caret", "\u258D"), last = body.lastElementChild;
      last && last.classList.contains("code") ? last.querySelector("code").appendChild(caret) : last && /^(P|H3|BLOCKQUOTE)$/.test(last.tagName) ? last.appendChild(caret) : last && /^(UL|OL)$/.test(last.tagName) && last.lastElementChild ? last.lastElementChild.appendChild(caret) : body.appendChild(caret);
    }
    if (out.langs.length && m.meta && !m.meta.lang && (m.meta.lang = out.langs[0]), node.querySelector(".reply-meta").textContent = replyMeta(m), node.querySelectorAll(".reply-actions, .reply-error, .stopped-note, .sources").forEach(function(x) {
      x.remove();
    }), !streaming) {
      if (m.meta && m.meta.visuals && m.meta.visuals.length && !node.querySelector(".vis") && state.chat && m.meta.visuals.forEach(function(v) {
        var vn = visualNode(state.chat, v);
        vn && node.appendChild(vn);
      }), m.meta && m.meta.sources && m.meta.sources.length && node.appendChild(sourcesNode(m.meta.sources)), m.meta && m.meta.wa && !node.querySelector(".wa-card")) {
        var wa = el("div", "wa-card done");
        wa.appendChild(el("div", "label", "WHATSAPP" + (m.meta.wa.to ? " \xB7 " + m.meta.wa.to.toUpperCase() : ""))), wa.appendChild(el("div", "wa-sent", m.meta.wa.text)), wa.appendChild(el("div", "row-sub", m.meta.wa.status === "open" ? "Opened in WhatsApp" : "Cancelled")), node.appendChild(wa);
      }
      if (m.meta && m.meta.error) {
        var err = el("div", "reply-error", m.meta.error), retry = el("button", "", "Try again");
        retry.type = "button", retry.addEventListener("click", retryLast), err.appendChild(retry), node.appendChild(err);
        return;
      }
      if (m.meta && m.meta.stopped && node.appendChild(el("div", "stopped-note", "GESTOPT DOOR JOU")), !!m.content) {
        var acts = el("div", "reply-actions"), b1 = el("button", "", "Kopi\xEBren");
        b1.type = "button", b1.addEventListener("click", function() {
          copy(m.content, b1);
        });
        var b2 = el("button", "", "Voorlezen");
        if (b2.type = "button", b2.addEventListener("click", function() {
          speak(m.content);
        }), acts.appendChild(b1), acts.appendChild(b2), +node.dataset.index === state.chat.messages.length - 1) {
          var b3 = el("button", "", "Retry");
          b3.type = "button", b3.addEventListener("click", retryLast), acts.appendChild(b3);
        }
        node.appendChild(acts);
      }
    }
  }
  function buildMessage(m, i) {
    if (m.role === "user") {
      var w = el("div", "msg-user");
      if (m.attachments && m.attachments.length) {
        var media = el("div", "bubble-media");
        m.attachments.forEach(function(a) {
          media.appendChild(attTile(a, null));
        }), w.appendChild(media);
      }
      return m.content && w.appendChild(el("div", "bubble", m.content)), w;
    }
    var r = el("div", "reply");
    return r.dataset.index = i, r.appendChild(el("div", "reply-meta")), r.appendChild(el("div", "reply-body")), fillReply(r, m, !1), r;
  }
  var SHOW_LAST = 30;
  function renderMessages(all) {
    var box = $("messages");
    box.replaceChildren();
    var msgs = state.chat ? state.chat.messages : [], from = all ? 0 : Math.max(0, msgs.length - SHOW_LAST);
    if (from > 0) {
      var more = el("button", "show-earlier", from + " eerdere berichten tonen");
      more.type = "button", more.addEventListener("click", function() {
        var h = box.scrollHeight;
        renderMessages(!0), box.scrollTop = box.scrollHeight - h;
      }), box.appendChild(more);
    }
    for (var frag = document.createDocumentFragment(), i = from; i < msgs.length; i++) frag.appendChild(buildMessage(msgs[i], i));
    box.appendChild(frag), $("empty").hidden = msgs.length > 0, $("empty-title").textContent = "Hello, I am VESPER.", box.scrollTop = box.scrollHeight;
  }
  function nearBottom(box) {
    return box.scrollHeight - box.scrollTop - box.clientHeight < 140;
  }
  function instantReply(text, answer, voice) {
    var chat = state.chat;
    chat.messages.length || (chat.title = text.slice(0, 48));
    var u = { role: "user", content: text, ts: Date.now() }, r = { role: "assistant", content: answer, ts: Date.now(), meta: { model: "instant", latency: 1 } };
    chat.messages.push(u, r);
    var box = $("messages");
    $("empty").hidden = !0;
    var un = buildMessage(u, chat.messages.length - 2), rn = buildMessage(r, chat.messages.length - 1);
    un.classList.add("enter"), rn.classList.add("enter"), box.appendChild(un), box.appendChild(rn), box.scrollTop = box.scrollHeight, RoxyOrb.pulse(!1), commitChat(), voice ? ($("voice-reply").textContent = answer, state.followUp = !0, sayQueued(answer)) : state.data.speak && sayQueued(answer);
  }
  function findImage(chat) {
    for (var i = chat.messages.length - 1; i >= 0; i--)
      for (var atts = chat.messages[i].attachments || [], k = atts.length - 1; k >= 0; k--) if (atts[k].kind === "image" && (atts[k].frames && atts[k].frames.length || atts[k].thumb)) return { msg: i, att: k };
    return null;
  }
  function imageSrc(chat, ref) {
    var m = chat.messages[ref.msg], a = m && m.attachments && m.attachments[ref.att];
    return a ? a.frames && a.frames.length ? "data:" + (a.mime || "image/jpeg") + ";base64," + a.frames[0] : a.thumb : "";
  }
  function visualNode(chat, v) {
    if (v.type === "plan") return RoxyVisuals.plan(v.data, {
      onSaveNote: function(text, title) {
        records.addNote(text, title);
      },
      onMakeTasks: function(list) {
        list.forEach(function(t) {
          records.addTask(t, 0);
        });
      }
    });
    if (v.type === "shade") {
      var src = imageSrc(chat, v.ref);
      return src ? RoxyVisuals.shade(src, v.data) : null;
    }
    if (v.type === "weather") return RoxyVisuals.weather(v.data);
    if (v.type === "audio") return audioCard(v.data);
    if (v.type === "bpnodes") {
      var bx = el("div", "vis vis-study");
      bx.appendChild(el("span", "label", "BLUEPRINT \xB7 UE " + v.data.engine + " \xB7 " + String(v.data.title).toUpperCase()));
      var pre = el("pre", "bp-outline");
      pre.textContent = v.data.outline, bx.appendChild(pre);
      var cp = el("button", "btn btn-amber", "Copy nodes");
      return cp.type = "button", cp.addEventListener("click", function() {
        copy(v.data.text), toast("Gekopieerd. Plak op de pc in de Blueprint-graph met Ctrl+V.");
      }), bx.appendChild(cp), bx;
    }
    if (v.type === "study") {
      var box = el("div", "vis vis-study");
      box.appendChild(el("span", "label", (v.data.kind === "drive" ? "GOOGLE DRIVE" : "GITHUB") + " \xB7 BESTUDEERD"));
      var a = el("a", "study-title", v.data.title);
      return a.href = v.data.url, a.addEventListener("click", function(e) {
        e.preventDefault(), NATIVE ? NATIVE.openExternal(v.data.url) : window.open(v.data.url, "_blank");
      }), box.appendChild(a), box;
    }
    return null;
  }
  function showVisual(type, data) {
    var b = state.busy;
    if (!b || !b.node) return !1;
    var v = { type, data };
    if (type === "shade" && (v.ref = findImage(b.chat), !v.ref))
      return !1;
    (b.msg.meta.visuals = b.msg.meta.visuals || []).push(v);
    var node = visualNode(b.chat, v);
    return node && (node.classList.add("enter"), b.node.appendChild(node)), !0;
  }
  function appendTurn(b, userMsg, reply) {
    var box = $("messages"), msgs = b.chat.messages;
    if (state.chat === b.chat) {
      $("empty").hidden = !0;
      var prev = box.querySelector(".reply:last-of-type");
      prev && msgs[+prev.dataset.index] && fillReply(prev, msgs[+prev.dataset.index], !1);
      var u = buildMessage(userMsg, msgs.length - 2);
      u.classList.add("enter");
      var r = buildMessage(reply, msgs.length - 1);
      r.classList.add("enter", "waiting"), box.appendChild(u), box.appendChild(r), b.node = r, fillReply(r, reply, !0), box.scrollTop = box.scrollHeight, RoxyOrb.pulse(!1);
    }
  }
  function send(text, opts) {
    stopDictation(), opts = opts || {}, text = (text || "").trim();
    var atts = opts.attachments || (opts.voice ? [] : readyAttachments());
    if (!(!text && !atts.length || state.busy)) {
      if (!hasBrain()) {
        toast("Add an AI key in Settings first (a free Gemini or Groq key is enough).");
        return;
      }
      var bud = records.budget();
      if (bud.state === "over") {
        refreshBudget(), toast("Monthly limit reached. Raise it in Settings.");
        return;
      }
      stopSpeaking(), hideQuick();
      var quick = !atts.length && RoxyTools.instant(text);
      if (quick) {
        instantReply(text, quick, !!opts.voice);
        return;
      }
      var chat = state.chat;
      chat.messages.length || (chat.title = (text || RoxyMedia.kindLabel(atts[0]).toLowerCase().replace(/^./, function(c) {
        return c.toUpperCase();
      }).replace("Photo", "Foto") + ": " + atts[0].name).replace(/\s+/g, " ").slice(0, 48));
      var userMsg = { role: "user", content: text, ts: Date.now(), ctx: RoxyTools.stamp(!!opts.voice) };
      atts.length && (userMsg.attachments = atts), chat.messages.push(userMsg), !opts.attachments && !opts.voice && (state.pending = [], renderTray());
      var pick = RoxyBrain.pickModel(state.data.model, { text, attachments: atts, voice: !!opts.voice }, aiState()), reply = { role: "assistant", content: "", ts: Date.now(), meta: { model: pick.model } };
      chat.messages.push(reply);
      var h = RoxyBrain.historyFor(chat), controller = new AbortController(), b = state.busy = { controller, msg: reply, node: null, firstAt: 0, chatId: chat.id, chat, voice: !!opts.voice, speaker: null };
      (opts.voice || state.data.speak) && (b.speaker = new RoxyBrain.Sentences(sayQueued, RoxyMarkdown.speakable, "The code is in the chat.")), refreshStatus(), opts.voice && ($("voice-reply").textContent = "\u2026");
      var defs = tools.definitions();
      state.data.search !== !1 && defs.push(RoxyBrain.searchTool("NL", timeZone(), !!opts.voice)), defs.push(RoxyBrain.fetchTool(!!opts.voice)), RoxyBrain.runTurn({
        transport,
        model: pick.model,
        chain: pick.chain || [],
        onSwitch: function(ev) {
          state.busy === b && (reply.meta.model = ev.to);
        },
        system: RoxyBrain.buildSystem({ platform: "phone", persona: jv().persona ? "Sir" : null, memory: records.relevant(text, 60), skills: tools.skills(), voice: !!opts.voice, summary: h.summary, stamped: !0, search: state.data.search !== !1, context: tools.context() }),
        messages: RoxyMedia.toApiMessages(h.messages),
        tools: defs,
        thinking: pick.thinking || 0,
        maxTokens: opts.voice ? 600 : 8192,
        maxRounds: opts.voice ? 6 : 16,
        signal: controller.signal,
        onFirst: function(ms) {
          state.busy === b && (b.firstAt = Date.now(), b.node && b.node.classList.remove("waiting"), reply.meta.latency = ms, refreshStatus());
        },
        onText: function(t) {
          state.busy === b && (reply.content += t, reply.meta.activity && (reply.meta.activity = ""), b.speaker && b.speaker.feed(t), RoxyOrb.flicker(), paintSoon(b));
        },
        onActivity: function(a) {
          state.busy === b && (a.name === "web_search" ? a = { kind: "search" } : a.name === "web_fetch" && (a = { kind: "fetch" }), a.kind === "search" ? reply.meta.activity = "ZOEKT" : a.kind === "fetch" ? reply.meta.activity = "LEEST" : a.kind === "thinking" ? reply.meta.activity || (reply.meta.activity = "DENKT DIEP NA") : a.name === "get_weather" ? reply.meta.activity = "CHECKING THE WEATHER" : a.name === "set_timer" ? toast("Timer: " + Math.round((a.input && a.input.seconds || 0) / 60) + " min") : a.name === "remember" ? toast("Onthouden: " + String(a.input && a.input.fact || "").slice(0, 60)) : a.name === "set_reminder" ? toast("Reminder: " + String(a.input && a.input.text || "").slice(0, 60)) : a.name === "add_task" ? toast("Taak: " + String(a.input && a.input.text || "").slice(0, 60)) : a.name === "save_note" && toast("Notitie opgeslagen"), paintSoon(b));
        },
        runTool: function(name, input) {
          return tools.run(name, input);
        }
      }).then(function(r) {
        finishTurn(b, r);
      }), appendTurn(b, userMsg, reply);
    }
  }
  function timeZone() {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      return "";
    }
  }
  async function runTool(name, input) {
    if (name === "remember") {
      var id = await records.remember(input.fact);
      return id ? "Saved as memory [" + id + "]." : "Nothing to save.";
    }
    return name === "forget" ? await records.forget(input.id) ? "Memory removed." : "No memory with that id." : "Unknown tool.";
  }
  var pending = !1;
  function paintSoon(b) {
    pending || (pending = !0, requestAnimationFrame(function() {
      if (pending = !1, !(state.busy !== b || !b.node.isConnected)) {
        var box = $("messages"), stick = nearBottom(box);
        fillReply(b.node, b.msg, !0), stick && (box.scrollTop = box.scrollHeight), b.voice && ($("voice-reply").textContent = RoxyMarkdown.speakable(b.msg.content) || (b.msg.meta.activity ? "Searching\u2026" : "\u2026"));
      }
    }));
  }
  var summarizing = {};
  async function maybeSummarize(chat) {
    if (!summarizing[chat.id]) {
      var cutAt = RoxyBrain.summaryCut(chat);
      if (!(cutAt < 0)) {
        summarizing[chat.id] = !0;
        try {
          var r = await RoxyBrain.summarize(transport, chat, cutAt, null, summaryPick());
          r && state.data && (chat.summary = { upto: r.upto, text: r.text, at: Date.now() }, await records.addUsage(r.usage), state.chat === chat && !state.busy ? commitChat() : (chat.updated = Date.now(), save(), sync && sync.changed(chat.id)));
        } catch {
        }
        delete summarizing[chat.id];
      }
    }
  }
  function finishTurn(b, r) {
    if (state.busy === b) {
      var m = b.msg;
      state.busy = null, b.node && b.node.classList.remove("waiting"), m.meta.activity = "", r.usage && r.usage.model && /:|^claude-/.test(r.usage.model) && (b.msg.meta.model = r.usage.model), r.usage && r.usage.requests && records.addUsage(r.usage), r.sources && r.sources.length && (m.meta.sources = r.sources), r.ok ? (r.stopReason === "max_tokens" && (m.content += `

_(Cut off at the length limit. Ask me to continue.)_`), b.speaker && b.speaker.end()) : r.aborted ? m.meta.stopped = !0 : m.meta.error = r.error, b.node.isConnected && fillReply(b.node, m, !1);
      var box = $("messages");
      nearBottom(box) && (box.scrollTop = box.scrollHeight), state.chat && state.chat.id === b.chatId && commitChat(), r.ok && maybeSummarize(b.chat), refreshStatus(), refreshBudget(), b.voice && r.ok && !$("voice").hidden && (state.followUp = !0, !state.speaking && !queuedNative && followUpListen()), b.voice && (r.ok ? $("voice-reply").textContent = RoxyMarkdown.speakable(m.content) : r.aborted || ($("voice-reply").textContent = r.error));
    }
  }
  function retryLast() {
    if (!(state.busy || !state.chat)) {
      var msgs = state.chat.messages;
      msgs.length && msgs[msgs.length - 1].role === "assistant" && msgs.pop();
      var u = msgs.pop();
      u && u.role === "user" && send(u.content, { attachments: u.attachments || [] });
    }
  }
  function stopAll() {
    if (state.busy && state.busy.controller.abort(), stopSpeaking(), speakQ = 0, state.listening) {
      if (NATIVE) NATIVE.cancelListening();
      else if (recog)
        try {
          recog.abort();
        } catch {
        }
      state.listening = !1;
    }
    refreshStatus();
  }
  function weatherJson(url) {
    return /^https:\/\/(api|geocoding-api)\.open-meteo\.com\/v1\//.test(url) ? fetch(url).then(function(r) {
      return r.ok ? r.json() : { error: "http " + r.status };
    }, function() {
      return { error: "offline" };
    }) : Promise.resolve({ error: "bad url" });
  }
  function fillHome() {
    var h = state.data && state.data.homePlace;
    $("set-home") && ($("set-home").value = h ? h.name : "", $("home-sub").textContent = h ? "Weather and daily briefing for " + h.name + (h.region ? ", " + h.region : "") : "For the weather and your daily briefing");
  }
  function guessLang() {
    return "en-US";
  }
  function voiceFor(lang) {
    var d = state.data || {}, chosen = d[lang + "Voice"] || "", az = d.azureKey && NATIVE && NATIVE.hasAzure;
    if (/^azure:/.test(chosen)) return az ? { azure: chosen.slice(6) } : { name: "" };
    if (chosen) return { name: chosen };
    if (jv().persona) {
      if (az) {
        var ja = RoxyJarvis.jarvisVoice((d.azureVoices || []).map(function(v) {
          return { id: v.id, name: v.name || v.id, lang: v.locale, gender: v.gender };
        }));
        if (ja) return { azure: ja.id };
      }
      var jp = NATIVE ? RoxyJarvis.jarvisVoice(NATIVE.voices().filter(function(v) {
        return !v.missing;
      }).map(function(v) {
        return { id: v.name, name: v.name, lang: v.locale };
      })) : null;
      if (jp) return { name: jp.id };
    }
    if (az) {
      var f = (d.azureVoices || []).find(function(v) {
        return v.locale.indexOf("en-") === 0 && v.gender === "Female";
      });
      if (f) return { azure: f.id };
    }
    return { name: "" };
  }
  function b64bytes(b64) {
    for (var bin = atob(b64), out = new Uint8Array(bin.length), i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out.buffer;
  }
  var azurePlayer = RoxyVoice.Player(function(item) {
    var d = state.data;
    return NATIVE.azure(d.azureKey, d.azureRegion, RoxyVoice.ssml(item.t, item.v, 1)).then(function(r) {
      return b64bytes(r.b64);
    });
  }, {
    onStart: function() {
      state.speaking || (state.speaking = !0, refreshStatus());
    },
    onIdle: function() {
      queuedNative || (state.speaking = !1, refreshStatus(), state.followUp && !state.busy && followUpListen());
    },
    onError: function(err, item) {
      sayPhone(item.t, "en", "");
    }
    // no internet or key: say it with the phone voice
  });
  function sayPhone(words, lang, voiceName) {
    var text = RoxyVoice.pronounce(words), tag = "en-US";
    if (NATIVE) {
      NATIVE.speakAdd(text, tag, voiceName), queuedNative = !0;
      return;
    }
    if (window.speechSynthesis) {
      var u = new SpeechSynthesisUtterance(text);
      u.lang = tag;
      var v = speechSynthesis.getVoices().find(function(x) {
        return x.lang && x.lang.toLowerCase().indexOf(lang) === 0;
      });
      v && (u.voice = v), speakQ++, u.onstart = function() {
        state.speaking || (state.speaking = !0, refreshStatus());
      }, u.onend = u.onerror = function() {
        speakQ = Math.max(0, speakQ - 1), !speakQ && !azurePlayer.busy() && (state.speaking = !1, refreshStatus(), state.followUp && !state.busy && followUpListen());
      }, speechSynthesis.speak(u);
    }
  }
  function speak(text) {
    if (stopSpeaking(), !NATIVE && !window.speechSynthesis) {
      toast("Read-aloud does not work in this browser.");
      return;
    }
    var s = new RoxyBrain.Sentences(sayQueued, RoxyMarkdown.speakable, "The code is in the chat.");
    s.feed(String(text || "") + `
`), s.end();
  }
  function followUpListen() {
    if (state.followUp = !1, !(state.data && state.data.followUp === !1) && !($("voice").hidden || state.busy || state.listening)) {
      if (state.endAfterSpeech) {
        state.endAfterSpeech = !1, state.conversing = !1;
        return;
      }
      setTimeout(function() {
        !$("voice").hidden && !state.busy && !state.speaking && ($("voice-you").textContent = "Ik luister\u2026", voiceListen(state.conversing ? 1 : 0));
      }, 300);
    }
  }
  function stopSpeaking() {
    state.followUp = !1, speakQ = 0, azurePlayer.stop(), NATIVE ? ((state.speaking || queuedNative) && NATIVE.stopSpeaking(), queuedNative = !1) : window.speechSynthesis && speechSynthesis.cancel(), state.speaking = !1;
  }
  var speakQ = 0, queuedNative = !1;
  function sayQueued(words) {
    if (words) {
      var lang = "en", v = voiceFor(lang);
      v.azure ? azurePlayer.say({ t: words, v: v.azure }) : sayPhone(words, lang, v.name);
    }
  }
  NATIVE && NATIVE.on("tts", function(kind) {
    if (kind === "ready") {
      fillVoiceSelects();
      return;
    }
    if (kind === "start") state.speaking = !0;
    else {
      if (queuedNative = !1, azurePlayer.busy()) return;
      state.speaking = !1;
    }
    refreshStatus(), kind !== "start" && state.followUp && !state.busy && followUpListen();
  });
  function phoneVoiceLabel(v, n) {
    var code = (/-x-([a-z]{3})-/.exec(v.name) || [])[1], label = code ? "Voice " + code.toUpperCase() : /language$/.test(v.name) ? "Default" : v.name;
    return label + " \xB7 " + v.locale + (v.network ? " \xB7 online" : " \xB7 on device") + (v.quality >= 400 ? " \xB7 high quality" : "") + (v.missing ? " \xB7 still to download" : "");
  }
  function fillVoiceSelects() {
    if (!(!state.data || !$("set-voice-en"))) {
      var phone = NATIVE ? NATIVE.voices() : [], az = state.data.azureKey ? state.data.azureVoices || [] : [];
      [["en", "set-voice-en"]].forEach(function(pair) {
        var lang = pair[0], sel = $(pair[1]);
        sel.replaceChildren(), sel.appendChild(new Option("Automatisch", ""));
        var a = az.filter(function(v) {
          return v.locale.indexOf(lang) === 0;
        }).sort(function(x, y) {
          return (y.locale.indexOf(lang) === 0) - (x.locale.indexOf(lang) === 0) || (y.gender === "Female") - (x.gender === "Female");
        });
        if (a.length) {
          var g1 = document.createElement("optgroup");
          g1.label = "Natuurlijk (Azure)", a.forEach(function(v) {
            g1.appendChild(new Option(v.name + " \xB7 " + v.locale + " \xB7 " + (v.gender === "Female" ? "vrouw" : "man") + (v.multilingual ? " \xB7 meertalig" : ""), "azure:" + v.id));
          }), sel.appendChild(g1);
        }
        var p = phone.filter(function(v) {
          return v.locale.toLowerCase().indexOf(lang) === 0;
        }).sort(function(x, y) {
          return x.missing - y.missing || x.network - y.network || x.name.localeCompare(y.name);
        });
        if (p.length) {
          var g2 = document.createElement("optgroup");
          g2.label = "Telefoon", p.forEach(function(v, n) {
            g2.appendChild(new Option(phoneVoiceLabel(v, n), v.name));
          }), sel.appendChild(g2);
        }
        var cur = state.data[lang + "Voice"] || "";
        Array.prototype.some.call(sel.options, function(o) {
          return o.value === cur;
        }) || (cur = ""), sel.value = cur;
      });
      var on = !!state.data.azureKey;
      $("azure-group").hidden = !(NATIVE && NATIVE.hasAzure), $("azure-status").textContent = on ? "Connected \xB7 region " + state.data.azureRegion + ". The natural voices are in the lists above." : "Not connected. With a free Azure key VESPER gets natural voilandse vrouwenstemmen (Fenna, Colette).", $("azure-status").className = "row-sub" + (on ? " ok" : ""), $("azure-remove").hidden = !on, $("gh-status").textContent = state.data.githubToken ? "Connected" + (state.data.githubLogin ? " as " + state.data.githubLogin : "") : "No token (public repos work too).", $("gh-remove").hidden = !state.data.githubToken;
    }
  }
  async function azureConnect() {
    var st = $("azure-status"), key = $("azure-key").value.trim(), region = $("azure-region").value.trim().toLowerCase().replace(/\s+/g, "") || "westeurope";
    if (!key) {
      st.textContent = "Paste your Azure Speech key first.", st.className = "row-sub bad";
      return;
    }
    st.textContent = "Checking with Azure\u2026", st.className = "row-sub";
    try {
      var r = await NATIVE.azure(key, region, ""), list = JSON.parse(r.json).filter(function(v) {
        return /^en-(US|GB)$/.test(v.Locale) && /Neural/.test(v.VoiceType || v.ShortName);
      }).map(function(v) {
        return { id: v.ShortName, name: (v.DisplayName || v.LocalName || v.ShortName).replace(/ Multilingual$/, ""), locale: v.Locale, gender: v.Gender, multilingual: /Multilingual/.test(v.ShortName) };
      });
      state.data.azureKey = key, state.data.azureRegion = region, state.data.azureVoices = list;
      var en = list.find(function(v) {
        return /^en-/.test(v.locale) && v.gender === "Female" && v.multilingual;
      }) || list.find(function(v) {
        return /^en-/.test(v.locale) && v.gender === "Female";
      });
      en && !state.data.enVoice && (state.data.enVoice = "azure:" + en.id), save(!0), $("azure-key").value = "", fillVoiceSelects(), toast("Natuurlijke stemmen verbonden.");
    } catch (e) {
      st.textContent = /http 40[13]/.test(e && e.message || e) ? "Azure rejects this key. Is the key right, and does the region match your Speech resource?" : "Could not reach Azure. Check your internet and the region.", st.className = "row-sub bad";
    }
  }
  var Recog = window.SpeechRecognition || window.webkitSpeechRecognition, recog = null, nativeListen = null;
  NATIVE && NATIVE.on("stt", function(kind, d) {
    var l = nativeListen;
    l && (kind === "partial" ? l.onText(d.text || "", !1) : kind === "final" ? l.onText(d.text || "", !0, d.alts || []) : kind === "rms" ? l.wake || RoxyOrb.level(Math.max(0, Math.min(1, ((d.v || 0) + 2) / 10))) : kind === "error" ? l.onError(d.error || "error") : kind === "end" && (nativeListen = null, state.listening = !1, refreshStatus(), l.onEnd && l.onEnd()));
  });
  function listenErrorText(code) {
    return code === "not-allowed" ? "Give VESPER access to your microphone (Android Settings \u2192 Apps \u2192 VESPER)." : code === "no-speech" ? "I didn\u2019t hear anything. Try again." : code === "network" ? "Speech recognition needs internet. Try again." : code === "unavailable" ? "Speech recognition is not available on this phone." : code === "aborted" ? "" : "Dictation did not work. Try again.";
  }
  function listenNative(handlers) {
    stopWake(), stopSpeaking(), nativeListen = handlers, state.listening = !0, refreshStatus(), NATIVE.listen("en-US");
  }
  var dictating = null;
  function startDictation() {
    !NATIVE || state.busy || state.listening || (dictating = { quiet: 0 }, $("btn-mic").classList.add("dictating"), toast("Dicteren: praat maar. Tik op de microfoon om te stoppen."), dictateNext());
  }
  function dictateNext() {
    if (dictating) {
      var input = $("input"), before = input.value ? input.value.replace(/\s*$/, " ") : "", got = "";
      listenNative({
        onText: function(text, isFinal) {
          if (isFinal && (got = text), !!dictating) {
            var t = text;
            (!before.trim() || /[.!?]\s*$/.test(before)) && (t = t.charAt(0).toUpperCase() + t.slice(1)), input.value = before + t, autosize();
          }
        },
        onError: function(code) {
          if (code !== "no-speech" && code !== "aborted") {
            var m = listenErrorText(code);
            m && toast(m), stopDictation();
          }
        },
        onEnd: function() {
          if (dictating) {
            if (got.trim() ? dictating.quiet = 0 : dictating.quiet++, dictating.quiet >= 3) {
              stopDictation();
              return;
            }
            setTimeout(dictateNext, 80);
          }
        }
      });
    }
  }
  function stopDictation() {
    return dictating ? (dictating = null, $("btn-mic").classList.remove("dictating"), state.listening && NATIVE && NATIVE.stopListening(), !0) : !1;
  }
  function toggleMic() {
    if (!stopDictation()) {
      if (NATIVE) {
        if (state.listening) {
          NATIVE.stopListening();
          return;
        }
        if (state.busy) return;
        var input0 = $("input"), before0 = input0.value ? input0.value.replace(/\s*$/, " ") : "", finalText0 = "";
        listenNative({
          onText: function(text, isFinal) {
            isFinal && (finalText0 = text), input0.value = before0 + text, autosize();
          },
          onError: function(code) {
            var m = listenErrorText(code);
            m && toast(m);
          },
          onEnd: function() {
            if (finalText0.trim()) {
              var v = input0.value;
              input0.value = "", autosize(), send(v);
            }
          }
        });
        return;
      }
      if (state.listening) {
        recog && recog.stop();
        return;
      }
      if (!Recog) {
        toast("Dictation does not work in this browser. Use the microphone on your keyboard.");
        return;
      }
      if (!state.busy) {
        stopSpeaking(), recog = new Recog(), recog.lang = "en-US", recog.interimResults = !0, recog.continuous = !1;
        var finalText = "", input = $("input"), before = input.value ? input.value.replace(/\s*$/, " ") : "";
        recog.onresult = function(e) {
          for (var interim = "", i = e.resultIndex; i < e.results.length; i++)
            e.results[i].isFinal ? finalText += e.results[i][0].transcript : interim += e.results[i][0].transcript;
          input.value = before + finalText + interim, autosize();
        }, recog.onerror = function(e) {
          e.error === "not-allowed" || e.error === "service-not-allowed" ? toast("Give VESPER access to your microphone in the browser settings.") : e.error === "no-speech" && toast("I didn\u2019t hear anything. Try again.");
        }, recog.onend = function() {
          if (state.listening = !1, refreshStatus(), finalText.trim()) {
            var t = input.value;
            input.value = "", autosize(), send(t);
          }
        };
        try {
          recog.start(), state.listening = !0, refreshStatus();
        } catch {
          toast("Dictation could not start.");
        }
      }
    }
  }
  state.pending = [];
  var MAX_ATTACH = 6;
  function readyAttachments() {
    return state.pending.filter(function(p) {
      return p.status === "ready";
    }).map(function(p) {
      return p.att;
    });
  }
  function pendingBusy() {
    return state.pending.some(function(p) {
      return p.status === "busy";
    });
  }
  function attTile(a, onRemove) {
    var tile = el("div", "att" + (a.thumb ? "" : " doc"));
    if (a.thumb) {
      var img = document.createElement("img");
      img.src = a.thumb, img.alt = a.name, tile.appendChild(img);
    } else
      tile.appendChild(el("span", "doc-name", a.name)), tile.appendChild(el("span", "doc-size", a.size ? RoxyMedia.sizeLabel(a.size) : ""));
    if (a.kind === "video" ? tile.appendChild(el("span", "att-kind", "VIDEO " + RoxyMedia.fmtTime(a.duration || 0))) : a.kind === "model" ? tile.appendChild(el("span", "att-kind", "3D \xB7 " + (a.format || ""))) : a.thumb || tile.appendChild(el("span", "att-kind", RoxyMedia.kindLabel(a))), (a.kind === "pdf" || a.kind === "model") && a.data && (tile.classList.add("att-open"), tile.setAttribute("role", "button"), tile.tabIndex = 0, tile.setAttribute("aria-label", "Open " + a.name), tile.addEventListener("click", function(e) {
      e.target.closest(".att-x") || openViewer(a);
    })), onRemove) {
      var x = el("button", "att-x", "\xD7");
      x.type = "button", x.setAttribute("aria-label", "Remove " + a.name), x.addEventListener("click", onRemove), tile.appendChild(x);
    }
    return tile;
  }
  function renderTray() {
    var tray = $("tray");
    tray.replaceChildren(), state.pending.forEach(function(p, i) {
      var remove = function() {
        state.pending.splice(i, 1), renderTray();
      };
      if (p.status === "ready") tray.appendChild(attTile(p.att, remove));
      else if (p.status === "busy") tray.appendChild(el("div", "att busy", p.audio ? "UITSCHRIJVEN\u2026" : "LEZEN\u2026"));
      else {
        var bad = el("div", "att bad", p.error), x = el("button", "att-x", "\xD7");
        x.type = "button", x.addEventListener("click", remove), bad.appendChild(x), tray.appendChild(bad);
      }
    }), tray.hidden = state.pending.length === 0;
  }
  function addFiles(list) {
    Array.prototype.slice.call(list || []).forEach(function(f) {
      if (state.pending.length >= MAX_ATTACH) {
        toast("Up to " + MAX_ATTACH + " per message.");
        return;
      }
      var p = { status: "busy", name: f.name || "file", audio: RoxyAudio.isAudio(f) };
      state.pending.push(p), renderTray(), RoxyMedia.fromFile(f).then(function(att) {
        p.status = "ready", p.att = att, renderTray(), att.kind === "model" && openViewer(att);
      }).catch(function(e) {
        p.status = "error", p.error = e.message, renderTray();
      });
    });
  }
  function multipart(fields, file) {
    var boundary = "----Vesper" + Date.now().toString(36), enc = new TextEncoder(), parts = [];
    Object.keys(fields).forEach(function(k) {
      parts.push(enc.encode("--" + boundary + `\r
Content-Disposition: form-data; name="` + k + `"\r
\r
` + fields[k] + `\r
`));
    }), parts.push(enc.encode("--" + boundary + `\r
Content-Disposition: form-data; name="file"; filename="` + String(file.name).replace(/["\r\n]/g, "_") + `"\r
Content-Type: ` + file.mime + `\r
\r
`)), parts.push(file.bytes), parts.push(enc.encode(`\r
--` + boundary + `--\r
`));
    var len = parts.reduce(function(n, p) {
      return n + p.length;
    }, 0), out = new Uint8Array(len), o = 0;
    return parts.forEach(function(p) {
      out.set(p, o), o += p.length;
    }), { body: out, type: "multipart/form-data; boundary=" + boundary };
  }
  async function whisperFile(file) {
    for (var w = await RoxyAudio.whisperParts(file), results = [], i = 0; i < w.parts.length; i++) {
      var mp = multipart({ model: "whisper-large-v3-turbo", response_format: "verbose_json", "timestamp_granularities[]": "segment", temperature: "0" }, w.parts[i]), r = await aiHttp(RoxyAI.PROVIDERS.groq.base + "/audio/transcriptions", { method: "POST", headers: { Authorization: "Bearer " + keyFor("groq"), "Content-Type": mp.type }, body: mp.body }), t = typeof r.text == "string" ? r.text : await r.text();
      if (r.status === 429) throw new Error("Groq\u2019s free speech-to-text is used up for now (free again within the hour).");
      if (r.status >= 400) throw new Error("Groq Whisper returned error " + r.status + ".");
      results.push({ json: JSON.parse(t), offset: w.parts[i].offset });
    }
    var tr = RoxyAudio.fromWhisper(results, w.duration);
    return tr.engine = "Whisper (Groq)", tr;
  }
  async function transcribeFile(file, opts) {
    var d = state.data || {};
    if (keyFor("groq"))
      try {
        return await whisperFile(file);
      } catch (e) {
        if (e && e.message === "TOO_LONG" || !d.azureKey) throw e;
      }
    if (!d.azureKey || !NATIVE || !NATIVE.azureTranscribe)
      throw opts && opts.video ? new Error("skip") : new Error("Speech to text needs a free Groq key (Settings \u203A AI models) or an Azure key (Settings \u203A Voice).");
    var p = await RoxyAudio.payload(file), lang = "en-US", locales = ["en-US"], def = JSON.stringify({ locales, diarization: { enabled: !0, maxSpeakers: 6 }, profanityFilterMode: "None" }), r;
    try {
      r = await NATIVE.azureTranscribe(d.azureKey, d.azureRegion, RoxySources.b64(p.bytes), p.mime, p.name, def);
    } catch {
      throw new Error("Could not reach Azure. Check your internet.");
    }
    if (r.status === 401 || r.status === 403) throw new Error("Azure rejects the key for speech to text. Check the key and region in Settings \u203A Voice.");
    if (r.status === 429) throw new Error("Azure is busy or your free hours for this month are used up. Try again later.");
    if (r.status >= 400) {
      var msg = "";
      try {
        var j0 = JSON.parse(r.json);
        msg = j0.error && (j0.error.message || j0.error.code) || "";
      } catch {
        msg = "";
      }
      throw new Error("Azure could not transcribe it (" + r.status + (msg ? ": " + msg : "") + ").");
    }
    var tr = RoxyAudio.fromAzure(JSON.parse(r.json));
    return tr.engine = "Azure Speech", tr.duration || (tr.duration = p.duration), tr;
  }
  RoxyMedia.setTranscriber(transcribeFile);
  var audioFiles = {};
  async function makeAudioFile(o) {
    if (!NATIVE) return { ok: !1, error: "alleen in de app" };
    var lang = "en", v = voiceFor(lang), d = state.data || {}, rate = o.rate || d.rate || 1, parts = [], mime, ext, voice;
    try {
      if (v.azure) {
        for (var part of RoxyAudio.chunks(o.text, 2500)) {
          var r = await NATIVE.azure(d.azureKey, d.azureRegion, RoxyVoice.ssml(part, v.azure, rate));
          parts.push(new Uint8Array(b64bytes(r.b64)));
        }
        mime = "audio/mpeg", ext = ".mp3", voice = v.azure.replace(/^[a-z]{2}-[A-Z]{2}-|Neural$/g, "");
      } else {
        if (!NATIVE.ttsToFile) return { ok: !1, error: "this app version cannot make audio files yet" };
        for (var p2 of RoxyAudio.chunks(RoxyVoice.pronounce(o.text), 3500)) {
          var w = await NATIVE.ttsToFile(p2, "en-US", v.name || "", rate);
          parts.push(new Uint8Array(b64bytes(w.b64)));
        }
        mime = "audio/wav", ext = ".wav", voice = "telefoonstem";
      }
    } catch (e) {
      return { ok: !1, error: "the voice could not make it (" + (e && e.message || e) + ")" };
    }
    var bytes;
    if (ext === ".wav") bytes = parts.length > 1 ? RoxyAudio.concatWav(parts) : parts[0];
    else {
      var n = parts.reduce(function(a, b) {
        return a + b.length;
      }, 0);
      bytes = new Uint8Array(n);
      var off = 0;
      parts.forEach(function(b) {
        bytes.set(b, off), off += b.length;
      });
    }
    var file = String(o.name).replace(/[<>:"/\\|?*]/g, "").trim() + ext;
    audioFiles[file] = { bytes, mime };
    var seconds = ext === ".wav" ? RoxyAudio.wavSeconds(bytes) : bytes.length / 6e3;
    return showVisual("audio", { file, mime, seconds, voice }), { ok: !0, file, seconds, voice, where: "" };
  }
  function lastTranscript() {
    for (var msgs = state.chat && state.chat.messages || [], i = msgs.length - 1; i >= 0; i--)
      for (var list = msgs[i].attachments || [], k = list.length - 1; k >= 0; k--) {
        var a = list[k];
        if (a.kind === "audio" && (a.segments || a.text)) return { name: a.name, segments: a.segments || [], text: a.text };
        if (a.kind === "video" && a.transcript) return { name: a.name, segments: a.segments || [], text: a.transcript };
      }
    return null;
  }
  async function saveTranscript(fmt, name) {
    var t = lastTranscript();
    if (!t) return { ok: !1, error: "There is no recording or video with a transcript in this chat." };
    if (fmt !== "txt" && !t.segments.length) return { ok: !1, error: "This transcript has no times, so only txt works." };
    var text = fmt === "txt" ? RoxyAudio.transcriptText(t) : RoxyAudio.subtitles(t.segments, fmt), file = (name || String(t.name).replace(/\.[^.]+$/, "") + (fmt === "txt" ? " transcript" : "")) + "." + fmt;
    try {
      await NATIVE.saveFile(file, fmt === "txt" ? "text/plain" : fmt === "srt" ? "application/x-subrip" : "text/vtt", text);
    } catch (e) {
      return { ok: !1, error: e && e.message === "CANCELLED" ? "The user cancelled saving." : "Saving did not work." };
    }
    return { ok: !0, file, where: "", lines: text.split(`
`).length };
  }
  function audioCard(d) {
    var box = el("div", "vis vis-study vis-audio");
    box.appendChild(el("span", "label", "AUDIO \xB7 " + String(d.file).toUpperCase()));
    var f = audioFiles[d.file];
    if (f) {
      var player = document.createElement("audio");
      player.controls = !0, player.className = "audio-player", player.src = URL.createObjectURL(new Blob([f.bytes], { type: f.mime })), box.appendChild(player), box.appendChild(el("div", "row-sub", [d.seconds ? RoxyMedia.fmtTime(d.seconds) : "", d.voice ? "voice " + d.voice : ""].filter(Boolean).join(" \xB7 ")));
      var sv = el("button", "btn btn-amber", "Save");
      sv.type = "button", sv.addEventListener("click", function() {
        NATIVE.saveBase64(d.file, f.mime, RoxySources.b64(f.bytes)).then(function() {
          toast("Saved.");
        }, function(e) {
          (!e || e.message !== "CANCELLED") && toast("Saving did not work.");
        });
      }), box.appendChild(sv);
    } else box.appendChild(el("div", "row-sub", "This audio file is no longer in memory. Ask VESPER to make it again."));
    return box;
  }
  var viewing = null, lastPage = {};
  function openViewer(a, page) {
    if (!a || !a.data) {
      toast("This file is not on this phone.");
      return;
    }
    RoxyViewer.close();
    var box = $("reader");
    box.hidden = !1, viewing = a, RoxyViewer.open(box, {
      kind: a.kind,
      name: a.name,
      buffer: RoxyMedia.bytesOf(a.data).buffer,
      page: page || lastPage[a.name],
      onAsk: askFromViewer,
      onClose: function() {
        box.hidden = !0, viewing = null;
      }
    });
  }
  function alreadyInChat(a) {
    var msgs = state.chat && state.chat.messages || [];
    return msgs.some(function(m) {
      return (m.attachments || []).some(function(x) {
        return x === a || x.kind === a.kind && x.name === a.name && x.size === a.size;
      });
    });
  }
  function askFromViewer(c) {
    if (state.busy) {
      toast("VESPER is still busy.");
      return;
    }
    var a = viewing;
    if (a) {
      c.page && (lastPage[a.name] = c.page);
      var atts = [];
      alreadyInChat(a) || atts.push(a), state.pending = state.pending.filter(function(p) {
        return p.att !== a;
      }), renderTray();
      var note = a.kind === "pdf" ? '(I am reading "' + a.name + '", page ' + c.page + " of " + c.pages + ".)" : '(I am looking at the 3D model "' + a.name + '"; the picture is my current view.)';
      c.snapshot && atts.push({ kind: "image", name: "weergave " + a.name + ".jpg", mime: "image/jpeg", thumb: c.snapshot, frames: [c.snapshot.slice(c.snapshot.indexOf(",") + 1)] });
      var text = c.question + (c.selection ? `

> ` + c.selection.replace(/\n/g, " ") : "") + `

` + note;
      RoxyViewer.close(), send(text, { attachments: atts });
    }
  }
  var wake = { running: !1, blockedUntil: 0 };
  function chime() {
    try {
      var ctx = new (window.AudioContext || window.webkitAudioContext)();
      [[660, 0], [990, 0.11]].forEach(function(n) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = n[0], g.gain.setValueAtTime(1e-4, ctx.currentTime + n[1]), g.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + n[1] + 0.02), g.gain.exponentialRampToValueAtTime(1e-4, ctx.currentTime + n[1] + 0.16), o.connect(g), g.connect(ctx.destination), o.start(ctx.currentTime + n[1]), o.stop(ctx.currentTime + n[1] + 0.18);
      }), setTimeout(function() {
        ctx.close();
      }, 600);
    } catch {
    }
    navigator.vibrate && navigator.vibrate(30);
  }
  function canWake() {
    return !(!NATIVE || !state.data || state.data.wake === !1 || !vault.isUnlocked() || document.hidden || Date.now() < wake.blockedUntil || activity() !== "idle" || state.listening || nativeListen || $("chat").hidden && $("voice").hidden || !$("drawer").hidden || $("input").value.trim() || state.pending.length);
  }
  function wakeTick() {
    if (!(wake.running || !canWake())) {
      wake.running = !0;
      var heard = "", alts = [];
      nativeListen = {
        wake: !0,
        onText: function(text, isFinal, a) {
          heard = text, a && a.length && (alts = a);
        },
        onError: function(code) {
          code === "not-allowed" ? (wake.blockedUntil = Date.now() + 6e4, toast("Give VESPER access to your microphone to use \u201CHey Jarvis\u201D.")) : code === "unavailable" && (wake.blockedUntil = Date.now() + 3e5);
        },
        onEnd: function() {
          wake.running = !1, refreshStatus();
          for (var m = RoxyWake.match(heard), i = 0; !m && i < alts.length; i++) m = RoxyWake.match(alts[i]);
          m && onWakeHeard(m.command);
        }
      }, refreshStatus(), NATIVE.listen("en-US", "wake");
    }
  }
  function stopWake() {
    wake.running && nativeListen && nativeListen.wake && (NATIVE.cancelListening(), nativeListen = null, wake.running = !1);
  }
  function onWakeHeard(command) {
    if (chime(), RoxyOrb.pulse(!0), document.body.classList.remove("aura-flash"), document.body.offsetWidth, document.body.classList.add("aura-flash"), closeDrawer(), $("voice").hidden && (show("voice"), $("voice-reply").textContent = "Yes, Sir?"), warm(), state.conversing = !0, command)
      $("voice-you").textContent = "You: \u201C" + command + "\u201D", handleSpoken(command);
    else if (jv().persona) {
      var ack = RoxyJarvis.ack(jAddress());
      $("voice-reply").textContent = ack, state.followUp = !0, sayQueued(ack), setTimeout(function() {
        state.followUp && !state.speaking && !state.listening && followUpListen();
      }, 2500);
    } else
      setTimeout(function() {
        voiceListen(1);
      }, 150);
    refreshVoice();
  }
  function handleSpoken(text) {
    if (RoxyJarvis.isEnd(text) && (state.conversing || !$("voice").hidden)) {
      stopAll(), state.conversing = !1;
      var bye = jv().persona ? RoxyJarvis.signOff(jAddress()) : "Okay.";
      $("voice-reply").textContent = bye, state.endAfterSpeech = !0, state.followUp = !0, sayQueued(bye);
      return;
    }
    state.conversing = !0;
    var q = RoxyTools.quickCommand(text);
    if (q === "stop") {
      stopAll(), state.conversing = !1, $("voice-reply").textContent = jv().persona ? RoxyJarvis.stopped(jAddress()) : "Okay.";
      return;
    }
    if (q === "new") {
      newChat(), $("voice-reply").textContent = "New chat. Go ahead.", setTimeout(function() {
        voiceListen(1);
      }, 500);
      return;
    }
    if (q === "repeat") {
      var last = state.chat && state.chat.messages.slice().reverse().find(function(m) {
        return m.role === "assistant" && m.content;
      });
      last ? ($("voice-reply").textContent = RoxyMarkdown.speakable(last.content), speak(last.content)) : $("voice-reply").textContent = "I haven\u2019t said anything in this chat yet.";
      return;
    }
    send(text, { voice: !0 });
  }
  NATIVE && setInterval(wakeTick, 1200);
  async function runBriefing(force) {
    if (!(!records || !state.data)) {
      var j = jv(), today2 = force ? "x" : RoxyJarvis.briefingDue(j.lastBriefing);
      if (!(!force && (!j.briefing || !today2))) {
        force || setJ({ lastBriefing: today2 });
        var weather = null, home = state.data.homePlace;
        if (home && home.lat != null)
          try {
            weather = RoxyJarvis.weatherGist(await weatherJson(RoxyJarvis.weatherUrl(home)), home);
          } catch {
            weather = null;
          }
        var alerts = [], bat = await phoneBattery();
        bat && !bat.charging && bat.pct <= 15 && alerts.push({ text: "Battery is at " + bat.pct + " percent" + (jAddress() ? ", Sir" : "") + "." });
        var text = RoxyJarvis.briefing({ address: jAddress(), now: /* @__PURE__ */ new Date(), weather, reminders: records.reminders(), tasks: records.tasks(), alerts, device: "phone" });
        activity() === "idle" && (show("voice"), $("voice-you").textContent = "Tik op de orb om te praten.", $("voice-reply").textContent = text, refreshVoice(), sayQueued(text));
      }
    }
  }
  var batteryObj = null;
  async function phoneBattery() {
    try {
      !batteryObj && navigator.getBattery && (batteryObj = await navigator.getBattery());
    } catch {
      batteryObj = null;
    }
    return batteryObj ? { pct: Math.round(batteryObj.level * 100), charging: batteryObj.charging } : null;
  }
  function refreshHud() {
    var bar = $("hud");
    if (bar) {
      var on = jv().hud && records;
      if (bar.hidden = !on, !!on) {
        var now = Date.now(), r = records.reminders().find(function(x) {
          return x.at > now;
        }), parts = [];
        if (r) {
          var d = new Date(r.at);
          parts.push("Next: " + r.text + " \xB7 " + (d.toDateString() === (/* @__PURE__ */ new Date()).toDateString() ? "" : d.toLocaleDateString("en-GB", { weekday: "short" }) + " ") + d.getHours() + ":" + ("0" + d.getMinutes()).slice(-2));
        }
        var open = records.tasks().length;
        open && parts.push(open + (open === 1 ? " task" : " tasks")), $("hud-line").textContent = parts.join(" \xB7 ") || "No reminders planned", phoneBattery().then(function(b) {
          $("hud-bat").textContent = b ? b.pct + "%" + (b.charging ? " \u26A1" : "") : "", $("hud-bat").classList.toggle("low", !!(b && !b.charging && b.pct <= 15));
        });
      }
    }
  }
  setInterval(function() {
    !document.hidden && !$("chat").hidden && refreshHud();
  }, 3e4);
  function openVoice() {
    if (closeDrawer(), !hasBrain()) {
      toast("Add an AI key in Settings first.");
      return;
    }
    show("voice"), $("voice-you").textContent = "Tap the orb and talk.", $("voice-reply").textContent = "How can I help you, Sir?", refreshVoice(), voiceListen();
  }
  function closeVoice() {
    stopAll(), show("chat"), renderMessages();
  }
  function voiceListen(retries) {
    if (!(state.listening || state.busy)) {
      var heard = "";
      if (warm(), NATIVE) {
        listenNative({
          onText: function(text, isFinal) {
            heard = text, $("voice-you").textContent = "You: \u201C" + text + "\u201D";
          },
          onError: function(code) {
            var m = listenErrorText(code);
            $("voice-you").textContent = m || "Tik op de orb en praat.";
          },
          onEnd: function() {
            heard.trim() ? handleSpoken(heard) : retries > 0 && !$("voice").hidden && ($("voice-you").textContent = "Still listening\u2026", setTimeout(function() {
              voiceListen(retries - 1);
            }, 250));
          }
        });
        return;
      }
      if (!Recog) {
        toast("Speech recognition does not work in this browser.");
        return;
      }
      stopSpeaking(), recog = new Recog(), recog.lang = "en-US", recog.interimResults = !0, recog.onresult = function(e) {
        for (var t2 = "", i = 0; i < e.results.length; i++) t2 += e.results[i][0].transcript;
        heard = t2, $("voice-you").textContent = "You: \u201C" + t2 + "\u201D";
      }, recog.onerror = function(e) {
        var m = listenErrorText(e.error);
        m && ($("voice-you").textContent = m);
      }, recog.onend = function() {
        state.listening = !1, refreshStatus(), heard.trim() && send(heard, { voice: !0 });
      };
      try {
        recog.start(), state.listening = !0, refreshStatus();
      } catch {
      }
    }
  }
  function refreshVoice() {
    if (!$("voice").hidden) {
      var a = activity(), label = { idle: "READY", think: "THINKING", answer: "ANSWERING", speak: "SPEAKING", listen: "LISTENING" }[a], st = $("voice-state");
      st.textContent = label, st.className = "voice-state" + (a === "listen" ? " listen" : a === "idle" ? " idle" : ""), $("voice-talk").disabled = a !== "idle", $("voice-stop").disabled = a === "idle";
    }
  }
  var lockPad = null;
  function lockNow() {
    stopAll(), save(!0), sync && (sync.stop(), sync = null), stopWake(), setTimeout(function() {
      vault.lock(), state.data = null, state.chat = null, $("messages").replaceChildren(), showLock();
    }, 30);
  }
  function showLock() {
    show("lock"), $("forgot-confirm").hidden = !0;
    var hasBio = vault.hasBio();
    $("lock-bio").hidden = !hasBio, lockPad && lockPad.destroy(), lockPad = new Pinpad($("lock-pinpad"), { length: vault.pinLength() || 6, onComplete: tryPin }), updateLockout(), hasBio && setTimeout(tryBio, 250);
  }
  var lockoutTimer = null;
  function updateLockout() {
    clearInterval(lockoutTimer);
    var wait = vault.lockout();
    if (!wait) {
      $("lock-sub").textContent = "Enter your PIN", lockPad.setBusy(!1);
      return;
    }
    lockPad.setBusy(!0);
    var tick = function() {
      var w = vault.lockout();
      if (!w) {
        clearInterval(lockoutTimer), $("lock-sub").textContent = "Enter your PIN", lockPad.setBusy(!1);
        return;
      }
      $("lock-sub").textContent = "Too many wrong attempts. Try again in " + fmtWait(w) + ".";
    };
    tick(), lockoutTimer = setInterval(tick, 1e3);
  }
  async function tryPin(pin, pad) {
    pad.setBusy(!0), pad.message("");
    var res = await vault.unlockWithPin(pin);
    if (pad.setBusy(!1), res.ok) return openApp();
    if (res.wait) {
      pad.fail("Wrong PIN"), updateLockout();
      return;
    }
    var left = 5 - res.failed;
    pad.fail(left > 0 && left < 3 ? "Wrong PIN. " + left + " attempt" + (left === 1 ? "" : "s") + " left before a wait." : "Wrong PIN");
  }
  async function tryBio() {
    if (!$("lock").hidden)
      try {
        await vault.unlockWithBio(), openApp();
      } catch (e) {
        if (e && e.name === "NotAllowedError") return;
        if (e && e.message === "INVALIDATED") {
          await vault.disableBio(), $("lock-bio").hidden = !0, lockPad && lockPad.message("A new fingerprint or face was added. Open with your PIN and turn biometrics on again.");
          return;
        }
        lockPad && lockPad.message("Biometrics did not work. Use your PIN.");
      }
  }
  async function openApp() {
    try {
      var stored = await vault.read();
      state.data = Object.assign({}, DEFAULT_DATA, stored), (!stored.v || stored.v < 3) && ((stored.model === "claude-haiku-5-5" || !stored.model) && (state.data.model = "auto"), state.data.v = 3), state.data.deviceId || (state.data.deviceId = Math.random().toString(36).slice(2, 10)), save();
    } catch {
      toast("Could not open your data.");
      return;
    }
    if (records = RoxyRecords.create(recStore, { get id() {
      return state.data ? state.data.deviceId : "";
    }, get name() {
      return state.data ? state.data.deviceName || "Telefoon" : "";
    } }), tools = RoxyTools.create({
      records,
      confirmMessage,
      findContacts: NATIVE ? function(name) {
        return NATIVE.findContacts(name);
      } : null,
      openUrl: function(url) {
        NATIVE ? NATIVE.openExternal(url) : window.open(url, "_blank");
      },
      showVisual,
      searchChats: function(q) {
        return Promise.resolve(RoxyTools.searchChatList(state.data ? state.data.chats : [], q));
      },
      study: studyLink,
      webSearch,
      webFetch,
      makeAudio: NATIVE ? makeAudioFile : null,
      saveTranscript: NATIVE ? saveTranscript : null,
      onSkill: function() {
        !$("lists").hidden && listTab === "skill" && renderLists();
      },
      weather: weatherJson,
      getHome: function() {
        return state.data && state.data.homePlace || null;
      },
      setHome: function(loc) {
        return state.data.homePlace = loc, save(!0), fillHome(), Promise.resolve();
      },
      setTimer: function(secs2, label) {
        return !NATIVE || !NATIVE.setTimer ? Promise.resolve("Timers need the new VESPER app version on the phone.") : (NATIVE.setTimer(secs2, label), Promise.resolve("Timer started in the phone's clock app for " + Math.round(secs2 / 60 * 10) / 10 + " min" + (label ? " (" + label + ")" : "") + "."));
      }
    }), records.settleReminders().catch(function() {
    }), syncReminders(), warm(), refreshCatalogs(), setTimeout(function() {
      refreshHud(), runBriefing(!1);
    }, 1200), lockPad && (lockPad.destroy(), lockPad = null), clearInterval(lockoutTimer), state.hiddenAt = 0, show("chat"), newChat(), refreshStatus(), startSync(), hasBrain() ? ($("notice").hidden = !0, refreshBudget()) : ($("notice").textContent = "Add an AI key in Settings to start (a free Gemini or Groq key is enough).", $("notice").hidden = !1), checkHandoff(), pendingShare) {
      var ps = pendingShare;
      pendingShare = null, takeShare(ps);
    }
    if (pendingShortcut) {
      var sc = pendingShortcut;
      pendingShortcut = null, runShortcut(sc);
    }
    setTimeout(function() {
      window.matchMedia("(pointer: fine)").matches && $("input").focus();
    }, 50);
  }
  function onVisibility(hidden) {
    if (!(!vault.isUnlocked() || vault.lockType() === "none")) {
      if (hidden) {
        if (state.hiddenAt) return;
        state.hiddenAt = Date.now(), save(!0), state.data && +state.data.autolock == 0 && lockNow();
        return;
      }
      var limit = state.data ? +state.data.autolock : 0;
      state.hiddenAt && Date.now() - state.hiddenAt >= limit && lockNow(), state.hiddenAt = 0;
    }
  }
  document.addEventListener("visibilitychange", function() {
    onVisibility(document.hidden);
  });
  var setup = { apiKey: "", model: "auto", lock: null, pin: "", pinLen: 6, pad: null };
  function setupStep(n) {
    document.querySelectorAll(".setup .step").forEach(function(s) {
      s.hidden = s.dataset.step !== String(n);
    }), setup.at = n, n === 2 && setTimeout(function() {
      $("setup-key").focus();
    }, 40), n === "pin" && startSetupPin();
  }
  function startSetupPin() {
    setup.pin = "", $("setup-pin-title").textContent = "Choose a PIN", $("setup-pin-sub").textContent = setup.pinLen + " digits" + (setup.lock === "bio" ? " \xB7 backup if biometrics fail" : ""), $("setup-pin-len").textContent = setup.pinLen === 6 ? "4 cijfers gebruiken" : "6 cijfers gebruiken", setup.pad && setup.pad.destroy(), setup.pad = new Pinpad($("setup-pinpad"), { length: setup.pinLen, onComplete: function(v, pad) {
      if (setup.pin)
        v === setup.pin ? finishSetup() : (setup.pin = "", $("setup-pin-title").textContent = "Choose a PIN", pad.fail("The PINs did not match. Start again."));
      else {
        if (/^(\d)\1+$/.test(v) || "0123456789".indexOf(v) >= 0 || "9876543210".indexOf(v) >= 0) {
          pad.fail("Too easy to guess. Choose another.");
          return;
        }
        setup.pin = v, $("setup-pin-title").textContent = "Repeat your PIN", pad.reset();
      }
    } });
  }
  async function finishSetup() {
    setup.pad && setup.pad.setBusy(!0);
    var data = Object.assign({}, DEFAULT_DATA, { apiKey: "", aiKeys: {}, aiCatalog: {}, model: setup.model });
    setup.key && (setup.key.res.provider === "anthropic" ? data.apiKey = setup.key.key : (data.aiKeys[setup.key.res.provider] = setup.key.key, data.aiCatalog[setup.key.res.provider] = { at: Date.now(), models: setup.key.res.models }));
    try {
      if (setup.lock === "none")
        await vault.create({ lock: "none", data });
      else if (await vault.create({ lock: "pin", pin: setup.pin, data }), setup.lock === "bio")
        try {
          await vault.enableBio(), toast("Biometrics are on.");
        } catch (e) {
          toast(e && e.message === "NO_PRF" ? "This device does not support biometric encryption. Your PIN still works." : "Biometrics are not set up. You can turn them on later in Settings.");
        }
    } catch {
      toast("Setup failed. Try again."), setup.pad && setup.pad.setBusy(!1);
      return;
    }
    setup.pad && (setup.pad.destroy(), setup.pad = null), openApp();
  }
  async function initSetup() {
    show("setup"), setupStep(1);
    var bioOk = await vault.biometricAvailable();
    bioOk || ($("choice-bio").disabled = !0, $("choice-bio-sub").textContent = "Not available on this device or in this browser");
  }
  function makeSync() {
    return RoxySync.create({
      url: SYNC_URL,
      apikey: SYNC_KEY,
      adapter: {
        loadState: async function() {
          return state.data && state.data.sync ? JSON.parse(JSON.stringify(state.data.sync)) : null;
        },
        saveState: async function(s) {
          state.data && (state.data.sync = s, save());
        },
        listChats: async function() {
          return state.data ? state.data.chats.slice() : [];
        },
        getChat: async function(id) {
          return state.data && state.data.chats.find(function(x) {
            return x.id === id;
          }) || null;
        },
        putChat: async function(c) {
          if (state.data) {
            var list = state.data.chats, i = list.findIndex(function(x) {
              return x.id === c.id;
            });
            i >= 0 ? list[i] = c : list.push(c), save(), isChat(c) && state.chat && state.chat.id === c.id && !state.busy && (state.chat = c, renderMessages());
          }
        },
        removeChat: async function(id) {
          state.data && (state.data.chats = state.data.chats.filter(function(x) {
            return x.id !== id;
          }), save(), state.chat && state.chat.id === id && !state.busy && newChat());
        },
        onChange: function() {
          $("drawer").hidden || renderChatList(), onRecordsChanged(), refreshBudget(), checkHandoff();
        },
        onStatus: function() {
          renderSync();
        }
      }
    });
  }
  async function startSync() {
    sync && sync.stop(), sync = makeSync(), await sync.start(), renderSync();
  }
  var syncStep = "account";
  function fmtTime(ms) {
    var d = new Date(ms);
    return d.toTimeString().slice(0, 5);
  }
  function renderSync() {
    if (!(!sync || $("settings").hidden)) {
      var on = sync.isConnected(), st0 = sync.status(), txt = on ? st0.state === "error" ? st0.text : "Verbonden als " + sync.email() + (sync.lastSync() ? " \xB7 bijgewerkt " + fmtTime(sync.lastSync()) : "") : "Not connected. See your chats on all your devices.";
      on && st0.state === "syncing" && (txt = "Synchroniseren\u2026"), $("sync-status").textContent = txt, $("sync-status").className = "row-sub" + (on && st0.state === "error" ? " bad" : on ? " ok" : ""), $("sync-now").hidden = !on, $("sync-out-row").hidden = !on, $("sync-account").hidden = on || syncStep !== "account", $("sync-pass").hidden = on || syncStep !== "pass";
    }
  }
  async function syncAuth(kind) {
    var email = $("sync-email").value.trim(), pw = $("sync-password").value, msg = $("sync-account-msg");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      msg.textContent = "Enter a valid email address.", msg.className = "row-sub bad";
      return;
    }
    if (pw.length < 8) {
      msg.textContent = "The password must be at least 8 characters.", msg.className = "row-sub bad";
      return;
    }
    msg.textContent = kind === "up" ? "Account aanmaken\u2026" : "Inloggen\u2026", msg.className = "row-sub";
    try {
      if (kind === "up") {
        var r = await sync.signUp(email, pw);
        if (r.needsConfirm) {
          msg.textContent = "Done. Open the Supabase email and click the confirmation link. Then come back and tap Sign in.", msg.className = "row-sub ok";
          return;
        }
        $("sync-pass-intro").textContent = "Choose a sync password. It encrypts your chats before they leave your phone. Use the same one on all your devices.";
      } else {
        var r2 = await sync.signIn(email, pw);
        $("sync-pass-intro").textContent = r2.hasPassphrase ? "Enter the sync password you chose on your other device." : "Choose a sync password. It encrypts your chats before they leave your phone. Use the same one on all your devices.";
      }
      $("sync-password").value = "", msg.textContent = "", syncStep = "pass", renderSync(), setTimeout(function() {
        $("sync-passphrase").focus();
      }, 30);
    } catch (e) {
      msg.textContent = e.message, msg.className = "row-sub bad";
    }
  }
  async function syncConnect() {
    var p = $("sync-passphrase").value, msg = $("sync-pass-msg");
    if (p.length < 8) {
      msg.textContent = "Choose at least 8 characters.", msg.className = "row-sub bad";
      return;
    }
    msg.textContent = "Creating key and syncing\u2026", msg.className = "row-sub", $("sync-connect").disabled = !0;
    try {
      await sync.setPassphrase(p), $("sync-passphrase").value = "", msg.textContent = "", syncStep = "account", toast("Sync is on.");
    } catch (e) {
      msg.textContent = e.message, msg.className = "row-sub bad";
    }
    $("sync-connect").disabled = !1, renderSync();
  }
  var listTab = "task", LIST_HINT = {
    task: "Or say to VESPER: \u201Cput bread on my list\u201D.",
    note: "Of zeg: \u201Cnoteer dat de wifi-code 4821 is\u201D.",
    rem: "Or say: \u201Cremind me tomorrow at 9 about the dentist\u201D. Reminders go off on this phone, even when VESPER is closed.",
    skill: "VESPER\u2019s own know-how, on all your devices. It makes skills from links it studied and things you worked out together. Say \u201Clearn this\u201D or \u201Cmake a skill of it\u201D."
  }, featMenu = null;
  function openFeatures() {
    closeDrawer(), show("features"), featMenu || (featMenu = RoxyFeatures.render($("features-body"), "phone", function(text) {
      show("chat"), renderMessages();
      var i = $("input");
      i.value = text, i.focus(), i.dispatchEvent(new Event("input"));
    }));
  }
  function openLists(tab) {
    closeDrawer(), tab && (listTab = tab), show("lists"), renderLists();
  }
  function renderLists() {
    if (records) {
      document.querySelectorAll("#lists .tab").forEach(function(t) {
        t.setAttribute("aria-selected", String(t.dataset.tab === listTab));
      }), $("list-text").placeholder = listTab === "task" ? "Nieuwe taak" : listTab === "note" ? "Nieuwe notitie" : "Waaraan herinneren?", $("list-when").hidden = listTab !== "rem", $("list-add").hidden = listTab === "skill", $("list-hint").textContent = LIST_HINT[listTab];
      var box = $("list-body");
      if (box.replaceChildren(), listTab === "skill") {
        renderSkills(box);
        return;
      }
      var items = listTab === "task" ? records.tasks(!0) : listTab === "note" ? records.notes() : records.reminders(!0).slice().reverse();
      if (!items.length) {
        box.appendChild(el("div", "list-empty muted", "Nothing yet."));
        return;
      }
      items.forEach(function(r) {
        var row = el("div", "list-item" + (r.done ? " done" : ""));
        if (listTab === "task") {
          var cb = el("button", "check", r.done ? "\u2713" : "");
          cb.type = "button", cb.setAttribute("role", "checkbox"), cb.setAttribute("aria-checked", String(!!r.done)), cb.setAttribute("aria-label", r.text), cb.addEventListener("click", function() {
            records.setTaskDone(r.id.slice(5), !r.done);
          }), row.appendChild(cb);
        }
        var t = el("div", "list-text");
        r.title && t.appendChild(el("div", "list-title", r.title)), t.appendChild(el("div", "", r.text));
        var sub = listTab === "task" ? r.due ? "Due " + RoxyTools.when(r.due) : "" : listTab === "rem" ? RoxyTools.when(r.at) + (r.done ? " \xB7 past" : "") : new Date(r.updated || r.created).toLocaleDateString("en-GB");
        (sub || r.device) && t.appendChild(el("div", "row-sub", [sub, r.device].filter(Boolean).join(" \xB7 "))), row.appendChild(t);
        var del = el("button", "chat-del", "\xD7");
        del.type = "button", del.setAttribute("aria-label", "Verwijderen"), del.addEventListener("click", function() {
          records.removeItem(r.id);
        }), row.appendChild(del), listTab === "note" && t.addEventListener("click", function() {
          copy(r.text), toast("Gekopieerd");
        }), box.appendChild(row);
      });
    }
  }
  function renderSkills(box) {
    var list = records.skills();
    if (!list.length) {
      box.appendChild(el("div", "list-empty muted", "No skills yet. Send VESPER a GitHub or Drive link, or say \u201Cmake a skill of this\u201D once you have worked something out."));
      return;
    }
    list.forEach(function(r) {
      var row = el("div", "list-item skill-item"), t = el("div", "list-text");
      t.appendChild(el("div", "list-title", r.name)), r.description && t.appendChild(el("div", "", r.description)), t.appendChild(el("div", "row-sub", ["v" + (r.version || 1), (r.uses || 0) + "\xD7 gebruikt", (r.sources || []).length ? r.sources.length + " bron" + (r.sources.length > 1 ? "nen" : "") : ""].filter(Boolean).join(" \xB7 ")));
      var body = el("div", "skill-body md");
      body.hidden = !0, t.appendChild(body), t.addEventListener("click", function() {
        body.childNodes.length || (body.innerHTML = RoxyMarkdown.render(r.body).html, (r.sources || []).length && body.appendChild(el("div", "row-sub", "Sources: " + r.sources.join(" \xB7 ")))), body.hidden = !body.hidden;
      }), row.appendChild(t);
      var del = el("button", "chat-del", "\xD7");
      del.type = "button", del.setAttribute("aria-label", "Skill verwijderen"), del.addEventListener("click", function() {
        confirm("Skill \u201C" + r.name + "\u201D verwijderen?") && records.removeSkill(r.id);
      }), row.appendChild(del), box.appendChild(row);
    });
  }
  function fetchVia(url, opts) {
    var p = NATIVE && NATIVE.httpGet ? NATIVE.httpGet(url, opts && opts.headers, opts && opts.max) : fetch(url, { headers: opts && opts.headers || {} }).then(function(r) {
      return r.arrayBuffer().then(function(buf) {
        return { status: r.status, type: r.headers.get("content-type") || "", url: r.url, bytes: new Uint8Array(buf) };
      });
    });
    return p.then(function(r) {
      var bytes = r.bytes || (r.b64 ? RoxySources.fromB64(r.b64) : new Uint8Array(0));
      return { ok: r.status >= 200 && r.status < 300, status: r.status || 0, type: r.type || "", url: r.url || url, name: r.name || "", bytes };
    }, function(e) {
      return { ok: !1, status: 0, type: "", url, name: "", bytes: new Uint8Array(0), error: e && e.message };
    });
  }
  function webGet(url) {
    return NATIVE && NATIVE.webGet ? NATIVE.webGet(url, { "Accept-Language": "en-GB,en;q=0.9" }, 8 * 1048576).then(function(r) {
      return { status: r.status, type: r.type || "", url: r.url || url, bytes: r.b64 ? RoxySources.fromB64(r.b64) : new Uint8Array(0) };
    }) : fetch(url).then(function(r) {
      return r.arrayBuffer().then(function(buf) {
        return { status: r.status, type: r.headers.get("content-type") || "", url: r.url, bytes: new Uint8Array(buf) };
      });
    });
  }
  async function webSearch(q) {
    for (var urls = RoxyAI.searchUrls(q), i = 0; i < urls.length; i++)
      try {
        var r = await webGet(urls[i]), results = RoxyAI.parseSearch(new TextDecoder().decode(r.bytes));
        if (results.length) return RoxyAI.searchText(q, results);
      } catch {
      }
    return "Web search did not answer right now. Answer from what you know and say that you could not check it online.";
  }
  async function webFetch(url) {
    try {
      var r = await webGet(url);
      if (r.status >= 400) return "The page answered " + r.status + ".";
      if (/pdf/i.test(r.type)) return [{ type: "document", source: { type: "base64", media_type: "application/pdf", data: RoxySources.b64(r.bytes) }, title: url.split("/").pop().slice(0, 80) }, { type: "text", text: "The PDF from " + url + " is attached above." }];
      var text = new TextDecoder().decode(r.bytes);
      return /html|xml/i.test(r.type) || /^\s*</.test(text) ? RoxyAI.pageText(text, r.url || url) : "Source: " + url + `

` + text.slice(0, 24e3);
    } catch {
      return "Could not open that page.";
    }
  }
  function summaryPick() {
    var st = aiState();
    if (!Object.keys(st.keys).some(function(p) {
      return p !== "anthropic";
    })) return null;
    var r = RoxyAI.route(Object.assign({}, st, { mode: "free" }), { role: "summary" });
    return r.model ? r : null;
  }
  async function studyLink(url, opts) {
    var res = await RoxySources.study(url, { fetch: fetchVia, path: opts.path, files: opts.files, query: opts.query, githubToken: state.data.githubToken || "" });
    return res.ok && showVisual("study", { url, title: res.title || url, kind: res.kind }), opts.save && (res.saved = []), res;
  }
  async function addListItem() {
    var v = $("list-text").value.trim();
    if (v) {
      if (listTab === "task") await records.addTask(v, 0);
      else if (listTab === "note") await records.addNote(v, "");
      else {
        var at = $("list-when").value ? new Date($("list-when").value).getTime() : NaN;
        if (isNaN(at) || at < Date.now()) {
          toast("Pick a time in the future.");
          return;
        }
        await records.addReminder(v, at), toast("Reminder set for " + RoxyTools.when(at) + ".");
      }
      $("list-text").value = "", $("list-when").value = "";
    }
  }
  function money(v) {
    return RoxyBrain.money(v).replace(".", ",");
  }
  function renderMemory() {
    if (records) {
      var box = $("mem-list");
      box.replaceChildren();
      var mem = records.memory();
      if (!mem.length) {
        box.appendChild(el("div", "row-sub mem-empty", "Nothing yet. Say \u201Cremember that \u2026\u201D in a chat."));
        return;
      }
      mem.slice().reverse().forEach(function(m) {
        var row = el("div", "row"), t = el("div");
        t.appendChild(el("div", "row-title mem-text", m.text)), m.device && t.appendChild(el("div", "row-sub", m.device)), row.appendChild(t);
        var del = el("button", "btn btn-outline", "Vergeet");
        del.type = "button", del.addEventListener("click", function() {
          records.forget(m.id);
        }), row.appendChild(del), box.appendChild(row);
      });
    }
  }
  function renderUsage() {
    if (records) {
      var m = records.month(), b = records.budget();
      $("use-total").textContent = money(m.cost) + (b.limit ? " van " + money(b.limit) : "") + " \xB7 alle apparaten";
      var all = m.input + m.cacheRead + m.cacheWrite;
      $("use-detail").textContent = m.requests + " requests \xB7 " + m.searches + " searches \xB7 " + (all ? Math.round(100 * m.cacheRead / all) : 0) + "% from cache", $("use-meter-row").hidden = !b.limit, $("use-meter").firstElementChild.style.width = (b.limit ? Math.min(100, 100 * b.spent / b.limit) : 0) + "%", $("use-meter").className = "meter" + (b.state === "over" ? " over" : b.state === "near" ? " near" : ""), document.activeElement !== $("use-limit") && ($("use-limit").value = b.limit || 0);
    }
  }
  var nearWarned = !1;
  function refreshBudget() {
    if (!(!records || !state.data || !hasBrain())) {
      var b = records.budget(), n = $("notice");
      b.state === "over" ? (n.textContent = "Monthly limit of " + money(b.limit) + " reached. VESPER pauses until next month, or raise the limit in Settings.", n.hidden = !1) : (n.hidden = !0, b.state === "near" && !nearWarned && (nearWarned = !0, toast("You are at 80% of your monthly limit.")));
    }
  }
  function checkHandoff() {
    var box = $("handoff");
    if (!(!state.data || state.busy || !records)) {
      var best = records.handoff(state.chat && state.chat.id, state.data.handoffSeen);
      if (!best) {
        box.hidden = !0;
        return;
      }
      box.replaceChildren(), box.appendChild(el("span", "", "Continue \u201C" + best.title + "\u201D from " + (best.dev && best.dev.name || "your other device") + "?"));
      var go = el("button", "btn btn-amber", "Continue");
      go.type = "button", go.addEventListener("click", function() {
        state.data.handoffSeen = Date.now(), save(), box.hidden = !0, openChat(best.id);
      });
      var x = el("button", "btn btn-ghost", "\xD7");
      x.type = "button", x.setAttribute("aria-label", "Close"), x.addEventListener("click", function() {
        state.data.handoffSeen = Date.now(), save(), box.hidden = !0;
      }), box.appendChild(go), box.appendChild(x), box.hidden = !1;
    }
  }
  var QUICK = [
    ["Summarise", "Summarise this briefly:"],
    ["Vertalen (EN)", "Translate this to English. Only give the translation:"],
    ["Translate", "Translate this into English. Give only the translation:"],
    ["Explain", "Explain this simply:"],
    ["Draft reply", "Draft a short, friendly reply to this message, in the same language:"],
    ["Improve", "Improve this text: clearer and shorter, same language and tone. Give only the new text:"]
  ], pendingShare = null, pendingShortcut = null;
  function hideQuick() {
    $("quick").hidden = !0;
  }
  function showQuick() {
    var box = $("quick");
    box.replaceChildren(), QUICK.forEach(function(q) {
      var c = el("button", "chip", q[0]);
      c.type = "button", c.addEventListener("click", function() {
        var t = $("input").value.trim();
        $("input").value = "", autosize(), send(q[1] + (t ? `

"""
` + t + `
"""` : ""));
      }), box.appendChild(c);
    }), box.hidden = !1;
  }
  async function takeShare(p) {
    if (!state.data) {
      pendingShare = p;
      return;
    }
    show("chat"), newChat(), p.text && ($("input").value = p.text, autosize());
    for (var i = 0; i < (p.files || []).length; i++) {
      var f = p.files[i];
      try {
        var blob = await (await fetch(f.url)).blob();
        addFiles([new File([blob], f.name || "gedeeld", { type: f.mime || blob.type })]);
      } catch {
        toast("Could not open " + (f.name || "the file") + ".");
      }
    }
    showQuick();
  }
  window.__roxyShare = function(p) {
    takeShare(p || {});
  };
  function runShortcut(name) {
    if (!state.data) {
      pendingShortcut = name;
      return;
    }
    name === "voice" ? openVoice() : name === "new" && (show("chat"), newChat(), setTimeout(function() {
      $("input").focus();
    }, 60));
  }
  window.__roxyShortcut = function(name) {
    runShortcut(name);
  };
  function today() {
    return (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  }
  function saveFileNative(name, mime, text) {
    return new Promise(function(resolve) {
      if (!NATIVE) {
        resolve(!1);
        return;
      }
      NATIVE.saveFile(name, mime, text).then(function() {
        resolve(!0);
      }, function() {
        resolve(!1);
      });
    });
  }
  async function makeBackup() {
    var msg = $("backup-msg");
    msg.textContent = "Voorbereiden\u2026", msg.className = "row-sub";
    var text = await RoxyBackup.make(state.data.chats, $("backup-pass").value, { device: device().name }), ok = await saveFileNative("roxy-backup-" + today() + ".json", "application/json", text);
    msg.textContent = ok ? "Saved" + ($("backup-pass").value ? " (encrypted)." : " (not encrypted).") : "", msg.className = "row-sub ok", $("backup-pass").value = "";
  }
  async function restoreBackup(file) {
    var msg = $("backup-msg");
    try {
      var data = await RoxyBackup.read(await file.text(), $("backup-pass").value), n = 0;
      data.records.forEach(function(r) {
        if (!(!r || !r.id)) {
          var list = state.data.chats, i = list.findIndex(function(x) {
            return x.id === r.id;
          });
          i >= 0 && (list[i].updated || 0) >= (r.updated || 0) || (i >= 0 ? list[i] = r : list.push(r), sync && sync.changed(r.id), n++);
        }
      }), save(!0), renderMemory(), renderUsage(), msg.textContent = n ? n + " items restored." : "Everything in this backup was already there.", msg.className = "row-sub ok", $("backup-pass").value = "";
    } catch (e) {
      msg.textContent = e.message === "NEEDS_PASSWORD" ? "This backup is encrypted. Enter the password and try again." : e.message === "WRONG_PASSWORD" ? "That password does not open this backup." : "This is not an VESPER backup.", msg.className = "row-sub bad";
    }
  }
  async function exportChat() {
    if (!state.chat || !state.chat.messages.length) {
      toast("Open a chat first.");
      return;
    }
    var name = state.chat.title.replace(/[^\w\- ]+/g, "").trim().slice(0, 40) || "chat";
    await saveFileNative(name + ".md", "text/markdown", RoxyBackup.chatMarkdown(state.chat)) && toast("Chat saved.");
  }
  var WEB_VERSION = "2.1.0";
  function webVersion() {
    return WEB_VERSION;
  }
  function setToggle(btn, on) {
    btn.setAttribute("aria-checked", String(!!on));
  }
  function lockLabel() {
    var t = vault.lockType();
    return t === "bio" ? "Biometrics with PIN backup" : t === "pin" ? "PIN (" + vault.pinLength() + " digits)" : "No lock";
  }
  function renderAi() {
    var d = state.data, box = $("ai-list");
    box.replaceChildren(), RoxyAI.ORDER.forEach(function(p) {
      var P = RoxyAI.PROVIDERS[p], k = keyFor(p), models = d.aiCatalog && d.aiCatalog[p] && d.aiCatalog[p].models || [], row = el("div", "row"), left = el("div");
      left.appendChild(el("div", "row-title", P.name + (P.free ? " \xB7 gratis" : " \xB7 betaald")));
      var sub = el("div", "row-sub" + (k ? " ok" : ""), k ? "Connected \xB7 ends in " + k.slice(-4) + (models.length ? " \xB7 " + models.length + (models.length === 1 ? " model" : " models") : "") : "Not connected \xB7 ");
      if (!k) {
        var a = el("a", "", "get a key");
        a.href = P.keyUrl, a.target = "_blank", a.rel = "noopener", sub.appendChild(a);
      }
      if (left.appendChild(sub), row.appendChild(left), k) {
        var rm = el("button", "btn btn-outline", "Weg");
        rm.type = "button", rm.addEventListener("click", function() {
          p === "anthropic" ? state.data.apiKey = "" : (state.data.aiKeys = Object.assign({}, state.data.aiKeys), delete state.data.aiKeys[p], state.data.aiCatalog && delete state.data.aiCatalog[p]), save(!0), renderAi(), toast(P.name + " key removed");
        }), row.appendChild(rm);
      }
      box.appendChild(row);
    });
    var n = Object.keys(aiState().keys).length;
    $("key-status").textContent = n ? n + (n === 1 ? " service" : " services") + " connected." : "No key yet. Start with a free Gemini and Groq key.", $("key-status").className = "row-sub" + (n ? " ok" : "");
    var sel = $("set-model");
    sel.replaceChildren(new Option("Automatisch", "auto"), new Option("Alleen gratis modellen", "free"), new Option("Claude eerst", "claude"));
    var add = function(label, list) {
      if (list.length) {
        var g = document.createElement("optgroup");
        g.label = label, list.forEach(function(o) {
          g.appendChild(new Option(o[1], o[0]));
        }), sel.appendChild(g);
      }
    };
    d.apiKey && add("Claude", [["claude-haiku-5-5", "Haiku 5.5"], ["claude-sonnet-5-5", "Sonnet 5.5"], ["claude-opus-5-5", "Opus 5.5"]]), RoxyAI.ORDER.forEach(function(p) {
      if (!(p === "anthropic" || !keyFor(p))) {
        var models = d.aiCatalog && d.aiCatalog[p] && d.aiCatalog[p].models || [];
        add(RoxyAI.PROVIDERS[p].name, models.filter(function(m) {
          return m.tools;
        }).slice(0, 10).map(function(m) {
          return [p + ":" + m.id, m.name && m.name !== m.id ? m.name : m.id];
        }));
      }
    }), Array.prototype.some.call(sel.options, function(o) {
      return o.value === d.model;
    }) || sel.appendChild(new Option(modelName(d.model), d.model)), sel.value = d.model;
  }
  async function openSettings() {
    closeDrawer();
    var d = state.data;
    renderAi(), $("lock-status").textContent = lockLabel();
    var bioOk = await vault.biometricAvailable();
    setToggle($("set-bio"), vault.hasBio()), $("set-bio").disabled = !bioOk, $("bio-status").textContent = bioOk ? "Face ID or fingerprint" : "Not available on this device", $("set-pin").textContent = vault.lockType() === "none" ? "Instellen" : "Wijzigen", $("row-nolock").hidden = vault.lockType() === "none", $("set-autolock").value = String(d.autolock), $("set-autolock").disabled = vault.lockType() === "none", setToggle($("set-speak"), d.speak), fillVoiceSelects(), setToggle($("set-follow"), d.followUp !== !1), setToggle($("set-jarvis"), jv().persona), setToggle($("set-jbrief"), jv().briefing), setToggle($("set-hud"), jv().hud), setToggle($("set-search"), d.search !== !1), $("set-device").value = d.deviceName || "Telefoon", fillHome(), $("version-line").textContent = "VESPER " + webVersion() + ". New versions come as a new app (APK); there is no automatic updater.", $("backup-msg").textContent = "", renderMemory(), renderUsage(), setToggle($("set-wake"), d.wake !== !1), $("set-wake").disabled = !NATIVE;
    var nChats = chatsOnly().length;
    $("chat-count").textContent = nChats + " chat" + (nChats === 1 ? "" : "s") + ", your memory and your key on this phone", $("wipe-confirm").hidden = !0, show("settings"), renderSync();
  }
  var pc = null;
  function startPinChange(mode) {
    var needCurrent = vault.lockType() !== "none";
    pc = { mode, phase: needCurrent ? "current" : "new", len: 6, first: "" }, show("pinchange"), drawPinChange();
  }
  function drawPinChange() {
    var titles = { current: "Current PIN", new: "New PIN", confirm: "Repeat your new PIN" };
    $("pc-title").textContent = titles[pc.phase];
    var len = pc.phase === "current" ? vault.pinLength() : pc.len;
    $("pc-sub").textContent = pc.phase === "current" && pc.mode === "remove" ? "Confirm it is you" : len + " digits", $("pc-len").hidden = pc.phase !== "new", $("pc-len").textContent = pc.len === 6 ? "4 cijfers gebruiken" : "6 cijfers gebruiken", pc.pad && pc.pad.destroy(), pc.pad = new Pinpad($("pc-pinpad"), { length: len, onComplete: onPinChange });
  }
  async function onPinChange(v, pad) {
    if (pc.phase === "current") {
      pad.setBusy(!0);
      var res = await vault.unlockWithPin(v);
      if (pad.setBusy(!1), !res.ok) {
        pad.fail(res.wait ? "Too many wrong attempts. Wait " + fmtWait(res.wait) + "." : "Wrong PIN");
        return;
      }
      if (pc.mode === "remove") {
        await vault.removeLock(), endPinChange("Lock is off.");
        return;
      }
      pc.phase = "new", drawPinChange();
      return;
    }
    if (pc.phase === "new") {
      if (/^(\d)\1+$/.test(v) || "0123456789".indexOf(v) >= 0 || "9876543210".indexOf(v) >= 0) {
        pad.fail("Too easy to guess. Choose another.");
        return;
      }
      pc.first = v, pc.phase = "confirm", drawPinChange();
      return;
    }
    if (v !== pc.first) {
      pc.phase = "new", pc.first = "", drawPinChange(), pc.pad.fail("Did not match. Start again.");
      return;
    }
    pad.setBusy(!0), await vault.setPin(v), endPinChange("PIN saved.");
  }
  function endPinChange(msg) {
    pc && pc.pad && pc.pad.destroy(), pc = null, openSettings(), msg && toast(msg);
  }
  function autosize() {
    var t = $("input");
    t.style.height = "auto", t.style.height = Math.min(160, t.scrollHeight) + "px";
  }
  function wire() {
    $("setup-1-next").addEventListener("click", function() {
      setupStep(2);
    }), $("setup-2-next").addEventListener("click", async function() {
      var key = $("setup-key").value.trim(), st = $("setup-key-status"), btn = $("setup-2-next");
      if (!key) {
        st.textContent = "Paste your key first.", st.className = "hint bad";
        return;
      }
      btn.disabled = !0, btn.textContent = "Controleren\u2026", st.textContent = "Checking the key\u2026", st.className = "hint";
      var res = await testAnyKey(key);
      if (btn.disabled = !1, btn.textContent = "Verbinden", !res.ok) {
        st.textContent = res.message, st.className = "hint bad";
        return;
      }
      setup.key = { res, key }, st.textContent = "Verbonden.", st.className = "hint ok", setupStep(3);
    }), $("setup-key").addEventListener("keydown", function(e) {
      e.key === "Enter" && $("setup-2-next").click();
    }), document.querySelectorAll(".choice").forEach(function(c) {
      c.addEventListener("click", function() {
        setup.lock = c.dataset.lock, document.querySelectorAll(".choice").forEach(function(x) {
          x.setAttribute("aria-checked", String(x === c));
        }), $("setup-3-next").disabled = !1, $("setup-3-next").textContent = setup.lock === "none" ? "Open VESPER" : "Continue";
      });
    }), $("setup-3-next").addEventListener("click", function() {
      setup.lock === "none" ? finishSetup() : setupStep("pin");
    }), document.querySelectorAll(".setup [data-back]").forEach(function(b) {
      b.addEventListener("click", function() {
        setupStep(setup.at === 3 ? 2 : 1);
      });
    }), $("setup-pin-back").addEventListener("click", function() {
      setup.pad && setup.pad.destroy(), setup.pad = null, setupStep(3);
    }), $("setup-pin-len").addEventListener("click", function() {
      setup.pinLen = setup.pinLen === 6 ? 4 : 6, startSetupPin();
    }), $("lock-bio").addEventListener("click", tryBio), $("lock-forgot").addEventListener("click", function() {
      $("forgot-confirm").hidden = !1;
    }), $("forgot-cancel").addEventListener("click", function() {
      $("forgot-confirm").hidden = !0;
    }), $("forgot-wipe").addEventListener("click", async function() {
      await vault.wipe(), location.reload();
    }), $("composer").addEventListener("submit", function(e) {
      if (e.preventDefault(), pendingBusy()) {
        toast("One moment, I am still reading your photo or video.");
        return;
      }
      var t = $("input"), v = t.value;
      t.value = "", autosize(), send(v);
    }), $("input").addEventListener("input", autosize), $("input").addEventListener("keydown", function(e) {
      e.key === "Enter" && !e.shiftKey && !e.isComposing && window.matchMedia("(pointer: fine)").matches && (e.preventDefault(), $("composer").requestSubmit());
    }), $("chips").addEventListener("click", function(e) {
      var c = e.target.closest(".chip");
      if (c) {
        if (c.hasAttribute("data-briefing")) {
          send("Give me my daily briefing.");
          return;
        }
        /foutmelding/.test(c.textContent) ? ($("input").value = c.textContent + `:
`, autosize(), $("input").focus()) : send(c.textContent);
      }
    }), $("btn-stop").addEventListener("click", stopAll);
    var micHold = null, micLong = !1;
    $("btn-mic").addEventListener("pointerdown", function() {
      micLong = !1, micHold = setTimeout(function() {
        micLong = !0, dictating || startDictation();
      }, 550);
    }), ["pointerup", "pointerleave", "pointercancel"].forEach(function(ev) {
      $("btn-mic").addEventListener(ev, function() {
        clearTimeout(micHold);
      });
    }), $("btn-mic").addEventListener("contextmenu", function(e) {
      e.preventDefault();
    }), $("btn-mic").addEventListener("click", function(e) {
      if (micLong) {
        micLong = !1, e.preventDefault();
        return;
      }
      toggleMic();
    }), $("btn-lock").addEventListener("click", function() {
      if (vault.lockType() === "none") {
        toast("No lock is set. Do that in Settings.");
        return;
      }
      lockNow();
    }), $("btn-menu").addEventListener("click", openDrawer), $("btn-voice").addEventListener("click", openVoice), $("btn-voice-drawer").addEventListener("click", openVoice), $("btn-lists").addEventListener("click", function() {
      openLists();
    }), $("btn-features").addEventListener("click", openFeatures), $("features-close").addEventListener("click", function() {
      show("chat"), renderMessages();
    }), $("lists-close").addEventListener("click", function() {
      show("chat"), renderMessages();
    }), document.querySelectorAll("#lists .tab").forEach(function(t) {
      t.addEventListener("click", function() {
        listTab = t.dataset.tab, renderLists();
      });
    }), $("list-add").addEventListener("submit", function(e) {
      e.preventDefault(), addListItem();
    }), $("voice-orb").addEventListener("click", function() {
      activity() === "idle" ? voiceListen(0) : stopAll();
    }), $("voice-talk").addEventListener("click", function() {
      voiceListen(0);
    }), $("voice-stop").addEventListener("click", stopAll), $("voice-close").addEventListener("click", closeVoice), $("scrim").addEventListener("click", closeDrawer), $("btn-new").addEventListener("click", newChat), $("btn-settings").addEventListener("click", openSettings), $("messages").addEventListener("click", function(e) {
      var cb = e.target.closest("[data-copy-code]");
      cb && copy(cb.closest(".code").querySelector("pre").textContent, cb);
    }), $("settings-close").addEventListener("click", function() {
      show("chat"), renderMessages();
    }), $("set-model").addEventListener("change", function(e) {
      state.data.model = e.target.value, save(), toast("Model: " + modelName(e.target.value));
    }), $("set-key-save").addEventListener("click", async function() {
      var key = $("set-key").value.trim(), st = $("key-status");
      if (key) {
        st.textContent = "Controleren\u2026", st.className = "row-sub";
        var res = await testAnyKey(key, $("set-key-provider").value);
        if (!res.ok) {
          st.textContent = res.message, st.className = "row-sub bad";
          return;
        }
        storeKey(res, key), save(!0), $("set-key").value = "", $("set-key-provider").value = "", renderAi(), st.textContent = RoxyAI.PROVIDERS[res.provider].name + " verbonden" + (res.models ? " \xB7 " + res.models.length + (res.models.length === 1 ? " model" : " modellen") : "") + ".", st.className = "row-sub ok", $("notice").hidden = !0;
      }
    }), $("set-bio").addEventListener("click", async function() {
      if (vault.hasBio())
        return await vault.disableBio(), toast("Biometrics are off."), openSettings();
      if (vault.lockType() === "none") {
        toast("Set a PIN first as a backup.");
        return;
      }
      try {
        await vault.enableBio(), toast("Biometrics are on.");
      } catch (e) {
        toast(e && e.message === "NO_PRF" ? "This device does not support biometric encryption." : "Biometrics are not set up.");
      }
      openSettings();
    }), $("set-pin").addEventListener("click", function() {
      startPinChange("change");
    }), $("sync-signin").addEventListener("click", function() {
      syncAuth("in");
    }), $("sync-signup").addEventListener("click", function() {
      syncAuth("up");
    }), $("sync-connect").addEventListener("click", syncConnect), $("sync-passphrase").addEventListener("keydown", function(e) {
      e.key === "Enter" && syncConnect();
    }), $("sync-now").addEventListener("click", function() {
      sync && sync.syncNow();
    }), $("sync-out").addEventListener("click", async function() {
      sync && await sync.signOut(), syncStep = "account", renderSync(), toast("Signed out. Your chats stay on this phone.");
    }), $("set-nolock").addEventListener("click", function() {
      startPinChange("remove");
    }), $("pc-cancel").addEventListener("click", function() {
      endPinChange();
    }), $("pc-len").addEventListener("click", function() {
      pc.len = pc.len === 6 ? 4 : 6, drawPinChange();
    }), $("set-autolock").addEventListener("change", function(e) {
      state.data.autolock = +e.target.value, save();
    }), $("set-speak").addEventListener("click", function() {
      state.data.speak = !state.data.speak, setToggle($("set-speak"), state.data.speak), save();
    }), $("set-voice-en").addEventListener("change", function(e) {
      state.data.enVoice = e.target.value, save();
    }), $("test-en").addEventListener("click", function() {
      stopSpeaking(), sayQueued("Hello Sir, I'm VESPER. Tell me what I can do for you.");
    }), $("azure-connect").addEventListener("click", azureConnect), $("gh-save").addEventListener("click", async function() {
      var v = $("gh-token").value.trim();
      if (v) {
        $("gh-status").textContent = "Controleren\u2026";
        var r = await fetchVia("https://api.github.com/user", { headers: { Authorization: "Bearer " + v, Accept: "application/vnd.github+json" }, max: 1048576 });
        if (!r.ok) {
          $("gh-status").textContent = r.status === 401 ? "GitHub does not accept this token." : "No connection to GitHub (" + r.status + ").";
          return;
        }
        var login = "";
        try {
          login = JSON.parse(new TextDecoder().decode(r.bytes)).login || "";
        } catch {
          login = "";
        }
        state.data.githubToken = v, state.data.githubLogin = login, save(!0), $("gh-token").value = "", fillVoiceSelects(), toast("GitHub verbonden" + (login ? " als " + login : "") + ".");
      }
    }), $("gh-remove").addEventListener("click", function() {
      delete state.data.githubToken, delete state.data.githubLogin, save(!0), fillVoiceSelects();
    }), $("azure-remove").addEventListener("click", function() {
      ["azureKey", "azureRegion", "azureVoices"].forEach(function(k) {
        delete state.data[k];
      }), /^azure:/.test(state.data.enVoice || "") && (state.data.enVoice = ""), save(!0), fillVoiceSelects();
    }), $("set-follow").addEventListener("click", function() {
      state.data.followUp = state.data.followUp === !1, setToggle($("set-follow"), state.data.followUp), save();
    }), [["set-jarvis", "persona"], ["set-jbrief", "briefing"], ["set-hud", "hud"]].forEach(function(pair) {
      $(pair[0]).addEventListener("click", function() {
        var p = {};
        p[pair[1]] = !jv()[pair[1]], setJ(p), setToggle($(pair[0]), jv()[pair[1]]), refreshHud();
      });
    }), $("test-brief").addEventListener("click", function() {
      runBriefing(!0);
    });
    var searchTimer = null;
    $("chat-search").addEventListener("input", function() {
      clearTimeout(searchTimer), searchTimer = setTimeout(renderChatList, 160);
    }), $("set-search").addEventListener("click", function() {
      state.data.search = state.data.search === !1, setToggle($("set-search"), state.data.search), save();
    });
    async function saveHome() {
      var name = $("set-home").value.trim();
      if (!name) {
        delete state.data.homePlace, save(!0), fillHome();
        return;
      }
      $("home-sub").textContent = name + " opzoeken\u2026";
      var g = await weatherJson("https://geocoding-api.open-meteo.com/v1/search?name=" + encodeURIComponent(name.split(",")[0]) + "&count=1&language=en&format=json"), r = g && g.results && g.results[0];
      if (!r) {
        $("home-sub").textContent = "\u201C" + name + "\u201D not found. Is the spelling right?";
        return;
      }
      state.data.homePlace = { name: r.name, lat: r.latitude, lon: r.longitude, country: r.country || "", region: r.admin1 || "" }, save(!0), fillHome(), $("set-home").blur();
    }
    $("set-home-save").addEventListener("click", saveHome), $("set-home").addEventListener("keydown", function(e) {
      e.key === "Enter" && saveHome();
    }), $("set-device").addEventListener("change", function(e) {
      var v = e.target.value.trim();
      v && (state.data.deviceName = v, save());
    }), $("mem-add").addEventListener("click", function() {
      var v = $("mem-new").value.trim();
      v && records.remember(v).then(function() {
        $("mem-new").value = "", toast("Onthouden.");
      });
    }), $("mem-new").addEventListener("keydown", function(e) {
      e.key === "Enter" && $("mem-add").click();
    }), $("use-limit").addEventListener("change", function(e) {
      records.setLimit(+e.target.value || 0).then(refreshBudget);
    }), $("backup-make").addEventListener("click", makeBackup), $("backup-restore").addEventListener("click", function() {
      $("backup-input").click();
    }), $("backup-input").addEventListener("change", function(e) {
      e.target.files[0] && restoreBackup(e.target.files[0]), e.target.value = "";
    }), $("export-chat").addEventListener("click", exportChat), $("set-wake").addEventListener("click", function() {
      state.data.wake = state.data.wake === !1, setToggle($("set-wake"), state.data.wake), save(), state.data.wake || stopWake(), toast(state.data.wake ? "VESPER luistert naar \u201CHey Jarvis\u201D zolang de app open is." : "\u201CHey Jarvis\u201D staat uit.");
    }), $("btn-attach").addEventListener("click", function() {
      stopWake(), $("file-input").click();
    }), $("input").addEventListener("focus", function() {
      $("input").value || hideQuick();
    }), $("file-input").addEventListener("change", function(e) {
      addFiles(e.target.files), e.target.value = "";
    }), $("input").addEventListener("input", function() {
      $("input").value && stopWake();
    }), $("wipe").addEventListener("click", function() {
      $("wipe-confirm").hidden = !1;
    }), $("wipe-confirm").addEventListener("click", async function() {
      stopAll(), await vault.wipe(), location.reload();
    }), document.addEventListener("keydown", function(e) {
      e.key === "Escape" && (activity() !== "idle" ? stopAll() : closeDrawer());
    }), window.addEventListener("pagehide", function() {
      save(!0);
    }), window.__roxyBack = function() {
      return RoxyViewer.isOpen() ? (RoxyViewer.close(), !0) : $("drawer").hidden ? activity() !== "idle" ? (stopAll(), !0) : $("voice").hidden ? $("pinchange").hidden ? !$("settings").hidden || !$("lists").hidden || !$("features").hidden ? (show("chat"), renderMessages(), !0) : $("forgot-confirm").hidden ? !1 : ($("forgot-confirm").hidden = !0, !0) : (endPinChange(), !0) : (closeVoice(), !0) : (closeDrawer(), !0);
    }, window.__roxyHidden = function() {
      stopWake(), onVisibility(!0);
    }, window.__roxyShown = function() {
      onVisibility(!1), sync && sync.syncNow(), checkHandoff(), warm(), records && records.settleReminders().catch(function() {
      });
    }, $("input").addEventListener("focus", warm);
  }
  async function init() {
    if (RoxyOrb.mountAll(), wire(), !window.isSecureContext || !window.crypto || !crypto.subtle) {
      document.body.innerHTML = '<p style="padding:24px;color:#efe9e4;font-family:sans-serif">VESPER must be opened over https so it can encrypt your data.</p>';
      return;
    }
    if (NATIVE && NATIVE.ready(), !await vault.isSetUp()) return initSetup();
    if (vault.lockType() === "none")
      return await vault.unlockNoLock(), openApp();
    showLock();
  }
  init();
})();
