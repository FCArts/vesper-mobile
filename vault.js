(function() {
  "use strict";
  var DB = "roxy", STORE = "kv", PBKDF2_ROUNDS = 31e4, enc = new TextEncoder(), dec = new TextDecoder();
  function db() {
    return new Promise(function(res, rej) {
      var r = indexedDB.open(DB, 1);
      r.onupgradeneeded = function() {
        r.result.createObjectStore(STORE);
      }, r.onsuccess = function() {
        res(r.result);
      }, r.onerror = function() {
        rej(r.error);
      };
    });
  }
  async function get(key) {
    var d = await db();
    return new Promise(function(res, rej) {
      var t = d.transaction(STORE, "readonly").objectStore(STORE).get(key);
      t.onsuccess = function() {
        res(t.result);
      }, t.onerror = function() {
        rej(t.error);
      };
    });
  }
  async function put(key, val) {
    var d = await db();
    return new Promise(function(res, rej) {
      var tx = d.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(val, key), tx.oncomplete = function() {
        res();
      }, tx.onerror = function() {
        rej(tx.error);
      };
    });
  }
  async function del(key) {
    var d = await db();
    return new Promise(function(res, rej) {
      var tx = d.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(key), tx.oncomplete = function() {
        res();
      }, tx.onerror = function() {
        rej(tx.error);
      };
    });
  }
  async function keys() {
    var d = await db();
    return new Promise(function(res, rej) {
      var t = d.transaction(STORE, "readonly").objectStore(STORE).getAllKeys();
      t.onsuccess = function() {
        res(t.result || []);
      }, t.onerror = function() {
        rej(t.error);
      };
    });
  }
  async function wipeAll() {
    var d = await db();
    return new Promise(function(res, rej) {
      var tx = d.transaction(STORE, "readwrite");
      tx.objectStore(STORE).clear(), tx.oncomplete = function() {
        res();
      }, tx.onerror = function() {
        rej(tx.error);
      };
    });
  }
  function rand(n) {
    return crypto.getRandomValues(new Uint8Array(n));
  }
  function b64(buf) {
    for (var bytes = new Uint8Array(buf), s = "", i = 0; i < bytes.length; i += 32768) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
    return btoa(s);
  }
  function unb64(str) {
    for (var s = atob(str), out = new Uint8Array(s.length), i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }
  async function pinKek(pin, salt) {
    var base = await crypto.subtle.importKey("raw", enc.encode(pin), "PBKDF2", !1, ["deriveKey"]);
    return crypto.subtle.deriveKey(
      { name: "PBKDF2", salt, iterations: PBKDF2_ROUNDS, hash: "SHA-256" },
      base,
      { name: "AES-GCM", length: 256 },
      !1,
      ["wrapKey", "unwrapKey"]
    );
  }
  async function prfKek(secret, salt) {
    var base = await crypto.subtle.importKey("raw", secret, "HKDF", !1, ["deriveKey"]);
    return crypto.subtle.deriveKey(
      { name: "HKDF", hash: "SHA-256", salt, info: enc.encode("roxy-vault-v1") },
      base,
      { name: "AES-GCM", length: 256 },
      !1,
      ["wrapKey", "unwrapKey"]
    );
  }
  async function wrap(dataKey2, kek) {
    var iv = rand(12), w = await crypto.subtle.wrapKey("raw", dataKey2, kek, { name: "AES-GCM", iv });
    return { iv: b64(iv), key: b64(w) };
  }
  function unwrap(wrapped, kek) {
    return crypto.subtle.unwrapKey(
      "raw",
      unb64(wrapped.key),
      kek,
      { name: "AES-GCM", iv: unb64(wrapped.iv) },
      { name: "AES-GCM", length: 256 },
      !0,
      ["encrypt", "decrypt"]
    );
  }
  function newDataKey() {
    return crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, !0, ["encrypt", "decrypt"]);
  }
  var NATIVE = window.RoxyBridge && window.RoxyBridge.native ? window.RoxyBridge : null;
  async function biometricAvailable() {
    if (NATIVE) return NATIVE.bioAvailable();
    try {
      return !window.PublicKeyCredential || !window.isSecureContext ? !1 : await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    } catch {
      return !1;
    }
  }
  function prfFirst(cred) {
    var ext = cred.getClientExtensionResults ? cred.getClientExtensionResults() : {};
    return ext && ext.prf && ext.prf.results && ext.prf.results.first ? new Uint8Array(ext.prf.results.first) : null;
  }
  async function bioGet(credId, prfSalt) {
    if (NATIVE) return unb64((await NATIVE.bioGet()).secret);
    var cred = await navigator.credentials.get({
      publicKey: {
        challenge: rand(32),
        rpId: location.hostname,
        allowCredentials: [{ type: "public-key", id: unb64(credId) }],
        userVerification: "required",
        timeout: 6e4,
        extensions: { prf: { eval: { first: prfSalt } } }
      }
    }), secret = prfFirst(cred);
    if (!secret) throw new Error("NO_PRF");
    return secret;
  }
  async function bioCreate(prfSalt) {
    if (NATIVE) return { credId: "android-keystore", secret: unb64((await NATIVE.bioCreate()).secret) };
    var cred = await navigator.credentials.create({
      publicKey: {
        challenge: rand(32),
        rp: { name: "Roxy", id: location.hostname },
        user: { id: rand(16), name: "roxy", displayName: "Roxy" },
        pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: "platform", residentKey: "preferred", userVerification: "required" },
        timeout: 6e4,
        extensions: { prf: { eval: { first: prfSalt } } }
      }
    }), ext = cred.getClientExtensionResults ? cred.getClientExtensionResults() : {};
    if (!ext.prf || ext.prf.enabled === !1) throw new Error("NO_PRF");
    var credId = b64(cred.rawId), secret = prfFirst(cred) || await bioGet(credId, prfSalt);
    return { credId, secret };
  }
  var dataKey = null, meta = null;
  async function loadMeta() {
    return meta = await get("meta") || null, meta;
  }
  async function saveMeta() {
    await put("meta", meta);
  }
  async function encryptData(obj) {
    var iv = rand(12), ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, dataKey, enc.encode(JSON.stringify(obj)));
    return { v: 2, iv, ct };
  }
  async function decryptData(box) {
    var iv = typeof box.iv == "string" ? unb64(box.iv) : box.iv, ct = typeof box.ct == "string" ? unb64(box.ct) : box.ct, pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, dataKey, ct);
    return JSON.parse(dec.decode(pt));
  }
  var HEAVY = 64 * 1024, blobIds = /* @__PURE__ */ new WeakMap(), storedBlobs = /* @__PURE__ */ new Set(), writes = 0;
  function newId() {
    for (var r = rand(9), s = "", i = 0; i < r.length; i++) s += ("0" + r[i].toString(16)).slice(-2);
    return s;
  }
  function heavyLen(field, v) {
    if (field === "data") return typeof v == "string" ? v.length : 0;
    if (Array.isArray(v)) {
      for (var n = 0, i = 0; i < v.length; i++) n += (v[i] || "").length;
      return n;
    }
    return 0;
  }
  function splitHeavy(obj) {
    var fresh = [], used = /* @__PURE__ */ new Set(), light = Object.assign({}, obj);
    return Array.isArray(obj.chats) && (light.chats = obj.chats.map(function(c) {
      if (!c || !Array.isArray(c.messages) || !c.messages.some(function(m) {
        return m && m.attachments && m.attachments.length;
      })) return c;
      var cc = Object.assign({}, c);
      return cc.messages = c.messages.map(function(m) {
        if (!m || !m.attachments || !m.attachments.length) return m;
        var mm = Object.assign({}, m);
        return mm.attachments = m.attachments.map(function(a) {
          if (!a) return a;
          var copy = null, ids = blobIds.get(a) || {};
          return ["data", "frames"].forEach(function(field) {
            var len = heavyLen(field, a[field]);
            if (!(len < HEAVY)) {
              var known = ids[field];
              if ((!known || known.len !== len) && (known = ids[field] = { id: newId(), len }), !storedBlobs.has(known.id)) {
                var payload = {};
                payload[field] = a[field], fresh.push({ id: known.id, payload });
              }
              used.add(known.id), copy = copy || Object.assign({}, a), delete copy[field], (copy.__blob = copy.__blob || {})[field] = known.id;
            }
          }), copy && blobIds.set(a, ids), copy || a;
        }), mm;
      }), cc;
    })), { light, fresh, used };
  }
  async function hydrate(obj) {
    if (!(!obj || !Array.isArray(obj.chats))) {
      var jobs = [];
      obj.chats.forEach(function(c) {
        (c && c.messages || []).forEach(function(m) {
          (m && m.attachments || []).forEach(function(a) {
            if (!(!a || !a.__blob)) {
              var refs = a.__blob, ids = {};
              delete a.__blob, Object.keys(refs).forEach(function(field) {
                var id = refs[field];
                storedBlobs.add(id), jobs.push(get("blob:" + id).then(function(box) {
                  return box ? decryptData(box) : null;
                }).then(function(p) {
                  p && p[field] != null ? (a[field] = p[field], ids[field] = { id, len: heavyLen(field, p[field]) }) : (a[field] = field === "frames" ? [] : "", a.trimmed = !0);
                }));
              }), blobIds.set(a, ids);
            }
          });
        });
      }), await Promise.all(jobs);
    }
  }
  var sweeping = null;
  async function sweep(used) {
    if (!sweeping) {
      sweeping = /* @__PURE__ */ new Set();
      try {
        for (var all = await keys(), i = 0; i < all.length; i++) {
          var k = all[i], id = typeof k == "string" && k.indexOf("blob:") === 0 ? k.slice(5) : null;
          id && !used.has(id) && !sweeping.has(id) && (await del(k), storedBlobs.delete(id));
        }
      } finally {
        sweeping = null;
      }
    }
  }
  var api = {
    biometricAvailable,
    isSetUp: async function() {
      return await loadMeta(), !!(meta && meta.lock);
    },
    lockType: function() {
      return meta ? meta.lock : null;
    },
    hasBio: function() {
      return !!(meta && meta.bio);
    },
    isUnlocked: function() {
      return !!dataKey;
    },
    lockout: function() {
      var until = meta && meta.lockUntil || 0;
      return until > Date.now() ? until - Date.now() : 0;
    },
    failedCount: function() {
      return meta && meta.failed || 0;
    },
    // First-time setup. opts: { lock: 'pin'|'bio'|'none', pin, data }
    // With 'bio' a backup pin is required as well.
    create: async function(opts) {
      if (dataKey = await newDataKey(), meta = { lock: opts.lock, failed: 0, lockUntil: 0, created: Date.now() }, opts.lock === "none")
        meta.rawKey = b64(await crypto.subtle.exportKey("raw", dataKey));
      else {
        var salt = rand(16);
        meta.pinSalt = b64(salt), meta.pinWrap = await wrap(dataKey, await pinKek(opts.pin, salt)), meta.pinLength = opts.pin.length;
      }
      await saveMeta(), await put("data", await encryptData(opts.data || {})), opts.lock === "bio" && await api.enableBio();
    },
    // Adds biometric unlock while unlocked. Throws NO_PRF or a WebAuthn error.
    enableBio: async function() {
      if (!dataKey) throw new Error("LOCKED");
      var prfSalt = rand(32), hkdfSalt = rand(16), made = await bioCreate(prfSalt);
      meta.bio = { credId: made.credId, prfSalt: b64(prfSalt), hkdfSalt: b64(hkdfSalt), wrap: await wrap(dataKey, await prfKek(made.secret, hkdfSalt)) }, meta.lock === "pin" && (meta.lock = "bio"), await saveMeta();
    },
    disableBio: async function() {
      meta && (NATIVE && NATIVE.bioDelete(), delete meta.bio, meta.lock === "bio" && (meta.lock = "pin"), await saveMeta());
    },
    unlockWithPin: async function(pin) {
      if (api.lockout()) return { ok: !1, wait: api.lockout() };
      try {
        return dataKey = await unwrap(meta.pinWrap, await pinKek(pin, unb64(meta.pinSalt))), meta.failed = 0, meta.lockUntil = 0, await saveMeta(), { ok: !0 };
      } catch {
        return meta.failed = (meta.failed || 0) + 1, meta.failed >= 5 && (meta.lockUntil = Date.now() + Math.min(9e5, 3e4 * Math.pow(2, meta.failed - 5))), await saveMeta(), { ok: !1, failed: meta.failed, wait: api.lockout() };
      }
    },
    unlockWithBio: async function() {
      if (!meta || !meta.bio) throw new Error("NO_BIO");
      var secret = await bioGet(meta.bio.credId, unb64(meta.bio.prfSalt));
      dataKey = await unwrap(meta.bio.wrap, await prfKek(secret, unb64(meta.bio.hkdfSalt))), meta.failed = 0, meta.lockUntil = 0, await saveMeta();
    },
    unlockNoLock: async function() {
      dataKey = await crypto.subtle.importKey("raw", unb64(meta.rawKey), { name: "AES-GCM" }, !0, ["encrypt", "decrypt"]);
    },
    // Change the lock while unlocked.
    setPin: async function(pin) {
      if (!dataKey) throw new Error("LOCKED");
      var salt = rand(16);
      meta.pinSalt = b64(salt), meta.pinWrap = await wrap(dataKey, await pinKek(pin, salt)), meta.pinLength = pin.length, delete meta.rawKey, meta.lock === "none" && (meta.lock = "pin"), await saveMeta();
    },
    removeLock: async function() {
      if (!dataKey) throw new Error("LOCKED");
      meta.rawKey = b64(await crypto.subtle.exportKey("raw", dataKey)), delete meta.pinWrap, delete meta.pinSalt, delete meta.bio, NATIVE && NATIVE.bioDelete(), meta.lock = "none", await saveMeta();
    },
    pinLength: function() {
      return meta && meta.pinLength || 0;
    },
    read: async function() {
      var box = await get("data");
      if (!box) return {};
      var obj = await decryptData(box);
      return await hydrate(obj), obj;
    },
    // Big attachment contents (PDFs, 3D files, photo frames) are stored once, each in its own
    // encrypted record; a normal save only re-encrypts the small rest. Much faster on a phone.
    write: async function(obj) {
      if (!dataKey) throw new Error("LOCKED");
      for (var split = splitHeavy(obj), i = 0; i < split.fresh.length; i++) {
        var f = split.fresh[i];
        sweeping && sweeping.add(f.id), await put("blob:" + f.id, await encryptData(f.payload)), storedBlobs.add(f.id);
      }
      await put("data", await encryptData(split.light)), ++writes % 25 === 1 && sweep(split.used).catch(function() {
      });
    },
    lock: function() {
      dataKey = null;
    },
    wipe: async function() {
      dataKey = null, meta = null, NATIVE && NATIVE.bioDelete(), await wipeAll();
    }
  };
  window.RoxyVault = api;
})();
