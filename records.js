(function(root) {
  "use strict";
  function uid() {
    return Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 5);
  }
  function monthKey(d) {
    return d = d || /* @__PURE__ */ new Date(), d.getFullYear() + "-" + (d.getMonth() < 9 ? "0" : "") + (d.getMonth() + 1);
  }
  var STOP = "the and for with that this what how you are his her she they user".split(" ");
  function wordsOf(s) {
    return String(s || "").toLowerCase().split(/[^a-z0-9\u00c0-\u024f]+/).filter(function(w) {
      return w.length > 2 && STOP.indexOf(w) < 0;
    });
  }
  function isChat(r) {
    return r && r.id && !/^(mem|use|cfg|note|task|rem|skill):/.test(r.id);
  }
  function create(store, device) {
    function all() {
      return store.all() || [];
    }
    function get(id) {
      return all().find(function(r) {
        return r.id === id;
      }) || null;
    }
    var api = {
      isChat,
      chats: function() {
        return all().filter(isChat);
      },
      /* Memory ---------------------------------------------------------------------- */
      memory: function() {
        return all().filter(function(r) {
          return /^mem:/.test(r.id) && r.text;
        }).sort(function(a, b) {
          return (a.created || 0) - (b.created || 0);
        }).map(function(r) {
          return { id: r.id.slice(4), text: r.text, created: r.created, device: r.device };
        });
      },
      // The memories most relevant to a message, at most `limit`, oldest first. Matching is by
      // shared words (ignoring short and common ones); the newest memories always stay in, so a
      // fact just saved is never missed. With no matching words it falls back to the newest ones.
      relevant: function(query, limit) {
        limit = Math.max(1, limit || 60);
        var list = api.memory();
        if (list.length <= limit) return list;
        var words = wordsOf(query), keep = {};
        list.slice(-Math.min(10, limit)).forEach(function(m) {
          keep[m.id] = !0;
        });
        var scored = list.map(function(m, i) {
          var hits = 0, mw = wordsOf(m.text);
          return words.forEach(function(w) {
            mw.indexOf(w) >= 0 && hits++;
          }), { m, i, hits };
        }).filter(function(x) {
          return x.hits > 0 && !keep[x.m.id];
        }).sort(function(a, b) {
          return b.hits - a.hits || b.i - a.i;
        }), room = limit - Object.keys(keep).length;
        scored.slice(0, Math.max(0, room)).forEach(function(x) {
          keep[x.m.id] = !0;
        });
        var rest = list.filter(function(m) {
          return !keep[m.id];
        }).slice(-Math.max(0, limit - Object.keys(keep).length));
        return list.filter(function(m) {
          return keep[m.id] || rest.indexOf(m) >= 0;
        }).slice(-limit);
      },
      remember: async function(text) {
        if (text = String(text || "").replace(/\s+/g, " ").trim().slice(0, 400), !text) return null;
        var dup = api.memory().find(function(m) {
          return m.text.toLowerCase() === text.toLowerCase();
        });
        if (dup) return dup.id;
        var id = uid();
        return await store.put({ id: "mem:" + id, kind: "memory", text, created: Date.now(), updated: Date.now(), device: device.name }), id;
      },
      editMemory: async function(id, text) {
        var r = get("mem:" + id);
        return r ? (await store.put(Object.assign({}, r, { text: String(text).trim().slice(0, 400), updated: Date.now() })), !0) : !1;
      },
      forget: async function(id) {
        return id = String(id || "").replace(/^\[|\]$/g, "").replace(/^mem:/, ""), get("mem:" + id) ? (await store.remove("mem:" + id), !0) : !1;
      },
      /* Skills: know-how VESPER builds up (from sources she studied or work done together) ----- */
      skills: function() {
        return all().filter(function(r) {
          return /^skill:/.test(r.id) && r.name && r.body;
        }).sort(function(a, b) {
          return String(a.name).localeCompare(String(b.name));
        });
      },
      findSkill: function(name) {
        var n = String(name || "").trim().toLowerCase();
        if (!n) return null;
        var list = api.skills();
        return list.find(function(r) {
          return r.name.toLowerCase() === n || r.id === "skill:" + n || r.id === n;
        }) || list.find(function(r) {
          return r.name.toLowerCase().indexOf(n) >= 0;
        }) || null;
      },
      // Same name = a better version of that skill (version goes up), otherwise a new one.
      saveSkill: async function(sk) {
        var name = String(sk.name || "").replace(/\s+/g, " ").trim().slice(0, 60), body = String(sk.body || "").trim().slice(0, 16e3);
        if (!name || !body) return null;
        var old = all().find(function(r) {
          return /^skill:/.test(r.id) && String(r.name).toLowerCase() === name.toLowerCase();
        }), rec = Object.assign({}, old || { id: "skill:" + uid(), kind: "skill", created: Date.now(), uses: 0, version: 0 }, {
          name: old ? old.name : name,
          description: String(sk.description || old && old.description || "").replace(/\s+/g, " ").trim().slice(0, 240),
          body,
          sources: function() {
            var list = old && old.sources || [];
            return String(sk.source || "").split(/\s*[\n,]\s*/).filter(Boolean).forEach(function(u) {
              u = u.slice(0, 300), list.indexOf(u) < 0 && (list = list.concat([u]));
            }), list.slice(-12);
          }(),
          version: (old && old.version || 0) + 1,
          updated: Date.now(),
          device: device.name
        });
        return await store.put(rec), { id: rec.id.slice(6), version: rec.version, updated: !!old };
      },
      usedSkill: async function(id) {
        var r = get("skill:" + String(id).replace(/^skill:/, ""));
        r && await store.put(Object.assign({}, r, { uses: (r.uses || 0) + 1, lastUsed: Date.now(), updated: Date.now() }));
      },
      removeSkill: async function(nameOrId) {
        var r = api.findSkill(nameOrId);
        return r ? (await store.remove(r.id), r.name) : !1;
      },
      /* Usage ----------------------------------------------------------------------- */
      addUsage: async function(u) {
        if (!(!u || !u.requests)) {
          var month = monthKey(), id = "use:" + device.id + ":" + month, r = get(id) || { id, kind: "usage", month, device: device.name, cost: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, searches: 0, requests: 0, byModel: {} };
          r = JSON.parse(JSON.stringify(r)), r.device = device.name, ["cost", "input", "output", "cacheRead", "cacheWrite", "searches", "requests"].forEach(function(k) {
            r[k] = (r[k] || 0) + (u[k] || 0);
          }), r.byModel = r.byModel || {}, u.model && (r.byModel[u.model] = (r.byModel[u.model] || 0) + (u.cost || 0)), r.updated = Date.now(), await store.put(r);
        }
      },
      month: function(month) {
        month = month || monthKey();
        var tot = { month, cost: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, searches: 0, requests: 0, devices: [] };
        return all().forEach(function(r) {
          !/^use:/.test(r.id) || r.month !== month || (["cost", "input", "output", "cacheRead", "cacheWrite", "searches", "requests"].forEach(function(k) {
            tot[k] += r[k] || 0;
          }), tot.devices.push({ name: r.device || "?", cost: r.cost || 0 }));
        }), tot;
      },
      limit: function() {
        var c = get("cfg:prefs");
        return c && c.monthlyLimit > 0 ? +c.monthlyLimit : 0;
      },
      setLimit: async function(usd) {
        var c = Object.assign({ id: "cfg:prefs", kind: "prefs" }, get("cfg:prefs") || {});
        c.monthlyLimit = Math.max(0, +usd || 0), c.updated = Date.now(), await store.put(c);
      },
      // 'ok' | 'near' (80%+) | 'over'
      budget: function() {
        var lim = api.limit();
        if (!lim) return { state: "ok", limit: 0, spent: api.month().cost };
        var spent = api.month().cost;
        return { state: spent >= lim ? "over" : spent >= lim * 0.8 ? "near" : "ok", limit: lim, spent };
      },
      /* Notes, tasks, reminders ------------------------------------------------------ */
      notes: function() {
        return all().filter(function(r) {
          return /^note:/.test(r.id) && r.text;
        }).sort(function(a, b) {
          return (b.updated || 0) - (a.updated || 0);
        });
      },
      tasks: function(includeDone) {
        return all().filter(function(r) {
          return /^task:/.test(r.id) && r.text && (includeDone || !r.done);
        }).sort(function(a, b) {
          return a.done - b.done || (a.due || 9e15) - (b.due || 9e15) || (a.created || 0) - (b.created || 0);
        });
      },
      reminders: function(includePast) {
        var now = Date.now();
        return all().filter(function(r) {
          return /^rem:/.test(r.id) && r.at && (includePast || !r.done && r.at > now - 6e4);
        }).sort(function(a, b) {
          return a.at - b.at;
        });
      },
      addNote: async function(text, title) {
        var id = "note:" + uid();
        return await store.put({ id, kind: "note", title: String(title || "").slice(0, 120), text: String(text).slice(0, 2e4), created: Date.now(), updated: Date.now(), device: device.name }), id.slice(5);
      },
      addTask: async function(text, due) {
        var id = "task:" + uid();
        return await store.put({ id, kind: "task", text: String(text).slice(0, 500), done: !1, due: due || 0, created: Date.now(), updated: Date.now(), device: device.name }), id.slice(5);
      },
      setTaskDone: async function(id, done) {
        var r = get("task:" + String(id).replace(/^task:/, ""));
        return r ? (await store.put(Object.assign({}, r, { done: !!done, doneAt: done ? Date.now() : 0, updated: Date.now() })), !0) : !1;
      },
      addReminder: async function(text, at) {
        var id = "rem:" + uid();
        return await store.put({ id, kind: "reminder", text: String(text).slice(0, 300), at, done: !1, created: Date.now(), updated: Date.now(), device: device.name }), id.slice(4);
      },
      // Removes a note, task or reminder by its id (with or without prefix).
      removeItem: async function(id) {
        id = String(id || "").replace(/^\[|\]$/g, "");
        var full = /^(note|task|rem):/.test(id) ? id : ["note:", "task:", "rem:"].map(function(p) {
          return p + id;
        }).find(function(x) {
          return get(x);
        });
        return !full || !get(full) ? !1 : (await store.remove(full), !0);
      },
      // Mark reminders that have fired as done (so all devices see it).
      settleReminders: async function() {
        for (var now = Date.now(), due = all().filter(function(r) {
          return /^rem:/.test(r.id) && !r.done && r.at && r.at < now - 6e4;
        }), i = 0; i < due.length; i++) await store.put(Object.assign({}, due[i], { done: !0, updated: Date.now() }));
      },
      search: function(query) {
        var words = String(query || "").toLowerCase().split(/\s+/).filter(Boolean), hit = function(t) {
          return t = t.toLowerCase(), words.every(function(w) {
            return t.indexOf(w) >= 0;
          });
        };
        return all().filter(function(r) {
          return /^(note|task|rem):/.test(r.id) ? !words.length || hit((r.title || "") + " " + (r.text || "")) : !1;
        }).sort(function(a, b) {
          return (b.updated || 0) - (a.updated || 0);
        });
      },
      handoff: function(currentId, dismissedAt) {
        var since = Math.max(Date.now() - 18e5, dismissedAt || 0), best = null;
        return api.chats().forEach(function(c) {
          !c.messages || !c.messages.length || c.id === currentId || !c.dev || c.dev.id === device.id || (c.updated || 0) <= since || (!best || c.updated > best.updated) && (best = c);
        }), best;
      }
    };
    return api;
  }
  root.RoxyRecords = { create, monthKey, isChat };
})(typeof window < "u" ? window : globalThis);
