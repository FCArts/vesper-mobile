(function(root) {
  "use strict";
  var enc = new TextEncoder(), dec = new TextDecoder(), ROUNDS = 31e4, CHECK_TEXT = "roxy-sync-check-v1";
  function b64(buf) {
    for (var bytes = new Uint8Array(buf), s = "", i = 0; i < bytes.length; i += 32768) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
    return btoa(s);
  }
  function unb64(str) {
    for (var s = atob(str), out = new Uint8Array(s.length), i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }
  function rand(n) {
    return crypto.getRandomValues(new Uint8Array(n));
  }
  async function deriveKey(passphrase, salt) {
    var base = await crypto.subtle.importKey("raw", enc.encode(passphrase), "PBKDF2", !1, ["deriveKey"]);
    return crypto.subtle.deriveKey(
      { name: "PBKDF2", salt, iterations: ROUNDS, hash: "SHA-256" },
      base,
      { name: "AES-GCM", length: 256 },
      !0,
      ["encrypt", "decrypt"]
    );
  }
  async function seal(key, text) {
    var iv = rand(12), ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(text));
    return { iv: b64(iv), ct: b64(ct) };
  }
  async function open(key, iv, ct) {
    var pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv) }, key, unb64(ct));
    return dec.decode(pt);
  }
  function friendly(status, body) {
    var msg = "";
    try {
      var j = JSON.parse(body);
      msg = j.error_description || j.msg || j.message || j.error || "";
    } catch {
      msg = "";
    }
    return /invalid login credentials/i.test(msg) ? "Email or password is wrong." : /email not confirmed/i.test(msg) ? "Confirm your email address with the link in your mail first, then sign in." : /already registered|already exists/i.test(msg) ? 'There is already an account with this email address. Choose "Sign in".' : /password/i.test(msg) && /characters|weak|short/i.test(msg) ? "Choose a password of at least 8 characters." : /rate limit|too many/i.test(msg) || status === 429 ? "Too many attempts. Wait a few minutes." : status === 401 || status === 403 ? "Your session expired. Sign in again." : status >= 500 ? "Supabase has an outage. Try again later." : msg || "Request failed (" + status + ").";
  }
  function create(opts) {
    var url = opts.url.replace(/\/$/, ""), apikey = opts.apikey, A = opts.adapter, st = null, key = null, running = null, timer = null, status = { state: "off", text: "Not connected", at: 0 };
    function setStatus(state, text) {
      status = { state, text, at: Date.now() };
      try {
        A.onStatus && A.onStatus(status);
      } catch {
      }
    }
    async function http(method, path, body, auth, extraHeaders) {
      var h = { apikey, "content-type": "application/json" };
      auth && (h.authorization = "Bearer " + st.access);
      for (var k in extraHeaders || {}) h[k] = extraHeaders[k];
      var res;
      try {
        res = await fetch(url + path, { method, headers: h, body: body == null ? void 0 : JSON.stringify(body) });
      } catch {
        var err0 = new Error("No connection to Supabase. Check your internet.");
        throw err0.offline = !0, err0;
      }
      var text = await res.text();
      if (!res.ok) {
        var err = new Error(friendly(res.status, text));
        throw err.status = res.status, err;
      }
      return text ? JSON.parse(text) : null;
    }
    async function persist() {
      await A.saveState(st);
    }
    function takeSession(s) {
      st.access = s.access_token, st.refresh = s.refresh_token, st.expiresAt = Date.now() + (s.expires_in || 3600) * 1e3, s.user && (st.userId = s.user.id, st.email = s.user.email || st.email);
    }
    async function ensureSession() {
      if (!(st.access && st.expiresAt - Date.now() > 6e4)) {
        var s = await http("POST", "/auth/v1/token?grant_type=refresh_token", { refresh_token: st.refresh });
        takeSession(s), await persist();
      }
    }
    async function authed(method, path, body, headers) {
      await ensureSession();
      try {
        return await http(method, path, body, !0, headers);
      } catch (e) {
        if (e.status === 401)
          return st.expiresAt = 0, await ensureSession(), http(method, path, body, !0, headers);
        throw e;
      }
    }
    async function pull() {
      for (var changed = !1; ; ) {
        var q = "/rest/v1/chats?select=id,updated_ms,deleted,iv,ct,server_updated_at&order=server_updated_at.asc&limit=200";
        st.cursor && (q += "&server_updated_at=gt." + encodeURIComponent(st.cursor));
        for (var rows = await authed("GET", q), i = 0; i < rows.length; i++) {
          var r = rows[i], local = await A.getChat(r.id), localUpdated = local && local.updated || 0;
          if (r.deleted)
            local && localUpdated <= r.updated_ms && (await A.removeChat(r.id), changed = !0), st.dirty[r.id] && localUpdated <= r.updated_ms && delete st.dirty[r.id];
          else if (!local || r.updated_ms > localUpdated) {
            var chat;
            try {
              chat = JSON.parse(await open(key, r.iv, r.ct));
            } catch {
              continue;
            }
            chat.id = r.id, chat.updated = r.updated_ms, await A.putChat(chat), delete st.dirty[r.id], changed = !0;
          }
          st.cursor = r.server_updated_at;
        }
        if (rows.length < 200) break;
      }
      return changed;
    }
    async function push() {
      var ids = Object.keys(st.dirty);
      if (ids.length) {
        for (var rows = [], i = 0; i < ids.length; i++) {
          var id = ids[i], chat = st.dirty[id] === "del" ? null : await A.getChat(id);
          if (!chat)
            rows.push({ user_id: st.userId, id, updated_ms: Date.now(), deleted: !0, iv: null, ct: null });
          else {
            var body = {};
            Object.keys(chat).forEach(function(k) {
              k !== "id" && k !== "updated" && (body[k] = chat[k]);
            }), body.messages && root.RoxyMedia && (body = root.RoxyMedia.compactForSync(body));
            var box = await seal(key, JSON.stringify(body));
            rows.push({ user_id: st.userId, id, updated_ms: chat.updated || Date.now(), deleted: !1, iv: box.iv, ct: box.ct });
          }
        }
        for (var j = 0; j < rows.length; j += 50)
          await authed(
            "POST",
            "/rest/v1/chats?on_conflict=user_id,id",
            rows.slice(j, j + 50),
            { prefer: "resolution=merge-duplicates,return=minimal" }
          );
        ids.forEach(function(id2) {
          delete st.dirty[id2];
        });
      }
    }
    async function syncNow() {
      return !st || !key ? !1 : running || (running = async function() {
        setStatus("syncing", "Synchroniseren\u2026");
        try {
          var changed = await pull();
          if (await push(), st.lastSync = Date.now(), await persist(), setStatus("ok", "Bijgewerkt"), changed)
            try {
              A.onChange && A.onChange();
            } catch {
            }
          return changed;
        } catch (e) {
          return await persist().catch(function() {
          }), setStatus("error", e.message || "Synchroniseren mislukt."), e.status === 400 && /refresh/i.test(e.message), !1;
        } finally {
          running = null;
        }
      }(), running);
    }
    var soonTimer = null;
    function soon() {
      clearTimeout(soonTimer), soonTimer = setTimeout(syncNow, 2500);
    }
    var api = {
      status: function() {
        return status;
      },
      isConnected: function() {
        return !!(st && key);
      },
      email: function() {
        return st && st.email || "";
      },
      lastSync: function() {
        return st && st.lastSync || 0;
      },
      // Laadt eerder opgeslagen gegevens en begint met synchroniseren.
      start: async function() {
        return st = await A.loadState(), !st || !st.keyRaw || !st.refresh ? (st = null, key = null, setStatus("off", "Not connected"), !1) : (st.dirty = st.dirty || {}, key = await crypto.subtle.importKey("raw", unb64(st.keyRaw), { name: "AES-GCM" }, !0, ["encrypt", "decrypt"]), setStatus("ok", "Verbonden"), syncNow(), clearInterval(timer), timer = setInterval(syncNow, 45e3), !0);
      },
      // Step 1: create the account (first device) or sign in (next devices).
      signUp: async function(email, password) {
        var r = await http("POST", "/auth/v1/signup", { email, password });
        return !r || !r.access_token ? { needsConfirm: !0 } : (st = { email, dirty: {}, cursor: null }, takeSession(r), { needsConfirm: !1 });
      },
      signIn: async function(email, password) {
        var r = await http("POST", "/auth/v1/token?grant_type=password", { email, password });
        st = { email, dirty: {}, cursor: null }, takeSession(r);
        var keys = await http("GET", "/rest/v1/sync_keys?select=salt,check_iv,check_ct", null, !0);
        return { hasPassphrase: !!(keys && keys.length) };
      },
      // Step 2: sync password. On the first device it is set,
      // checked on the next devices. After that all existing chats come along.
      setPassphrase: async function(passphrase) {
        if (!st || !st.access) throw new Error("Log eerst in.");
        var keys = await authed("GET", "/rest/v1/sync_keys?select=salt,check_iv,check_ct"), k;
        if (keys && keys.length) {
          k = await deriveKey(passphrase, unb64(keys[0].salt));
          try {
            if (await open(k, keys[0].check_iv, keys[0].check_ct) !== CHECK_TEXT) throw new Error();
          } catch {
            throw new Error("That sync password does not match your other devices.");
          }
        } else {
          var salt = rand(16);
          k = await deriveKey(passphrase, salt);
          var check = await seal(k, CHECK_TEXT);
          await authed(
            "POST",
            "/rest/v1/sync_keys",
            { user_id: st.userId, salt: b64(salt), check_iv: check.iv, check_ct: check.ct },
            { prefer: "return=minimal" }
          );
        }
        key = k, st.keyRaw = b64(await crypto.subtle.exportKey("raw", k));
        var local = await A.listChats();
        return local.forEach(function(c) {
          (c.messages && c.messages.length || /^(mem|use|cfg|note|task|rem|skill):/.test(c.id)) && (st.dirty[c.id] = "put");
        }), await persist(), await syncNow(), clearInterval(timer), timer = setInterval(syncNow, 45e3), !0;
      },
      changed: function(id) {
        !st || !key || (st.dirty[id] = "put", persist().catch(function() {
        }), soon());
      },
      deleted: function(id) {
        !st || !key || (st.dirty[id] = "del", persist().catch(function() {
        }), soon());
      },
      syncNow,
      // Lock: key removed from memory, stored data stays.
      stop: function() {
        clearInterval(timer), clearTimeout(soonTimer), st = null, key = null;
      },
      signOut: async function() {
        clearInterval(timer);
        try {
          st && st.access && await http("POST", "/auth/v1/logout", {}, !0);
        } catch {
        }
        st = null, key = null, await A.saveState(null), setStatus("off", "Not connected");
      }
    };
    return api;
  }
  root.RoxySync = { create };
})(typeof window < "u" ? window : globalThis);
