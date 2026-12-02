(function(root) {
  "use strict";
  var enc = new TextEncoder(), dec = new TextDecoder();
  function b64(buf) {
    for (var b = new Uint8Array(buf), s = "", i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768));
    return btoa(s);
  }
  function unb64(s) {
    for (var x = atob(s), o = new Uint8Array(x.length), i = 0; i < x.length; i++) o[i] = x.charCodeAt(i);
    return o;
  }
  async function keyFrom(password, salt) {
    var base = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", !1, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 31e4, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, !1, ["encrypt", "decrypt"]);
  }
  async function make(records, password, meta) {
    var payload = JSON.stringify({ records }), out = { format: "roxy-backup", version: 1, created: (/* @__PURE__ */ new Date()).toISOString(), from: meta && meta.device || "", count: records.length };
    if (password) {
      var salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), key = await keyFrom(password, salt);
      out.encrypted = { salt: b64(salt), iv: b64(iv), ct: b64(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(payload))) };
    } else
      out.records = records;
    return JSON.stringify(out);
  }
  async function read(text, password) {
    var j;
    try {
      j = JSON.parse(text);
    } catch {
      throw new Error("NOT_A_BACKUP");
    }
    if (!j || j.format !== "roxy-backup") throw new Error("NOT_A_BACKUP");
    if (j.encrypted) {
      if (!password) throw new Error("NEEDS_PASSWORD");
      try {
        var key = await keyFrom(password, unb64(j.encrypted.salt)), pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(j.encrypted.iv) }, key, unb64(j.encrypted.ct));
        return { records: JSON.parse(dec.decode(pt)).records || [], created: j.created };
      } catch {
        throw new Error("WRONG_PASSWORD");
      }
    }
    return { records: j.records || [], created: j.created };
  }
  function chatMarkdown(chat) {
    var lines = ["# " + (chat.title || "Chat"), "", "_" + new Date(chat.created || chat.updated || Date.now()).toLocaleString() + "_", ""];
    return (chat.messages || []).forEach(function(m) {
      var who = m.role === "user" ? "**You**" : "**VESPER**", atts = (m.attachments || []).map(function(a) {
        return "[" + a.kind + ": " + a.name + "]";
      }).join(" ");
      lines.push(who + (atts ? " " + atts : ""), "", m.content || "", ""), m.meta && m.meta.sources && m.meta.sources.length && (m.meta.sources.forEach(function(s, i) {
        lines.push(i + 1 + ". [" + s.title + "](" + s.url + ")");
      }), lines.push(""));
    }), lines.join(`
`);
  }
  root.RoxyBackup = { make, read, chatMarkdown };
})(typeof window < "u" ? window : globalThis);
