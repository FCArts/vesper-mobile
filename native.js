(function() {
  "use strict";
  var N = window.RoxyNative;
  if (!N) return;
  var pending = {}, listeners = {}, seq = 0;
  function call(method) {
    var args = Array.prototype.slice.call(arguments, 1);
    return new Promise(function(resolve, reject) {
      var id = "c" + ++seq;
      pending[id] = { resolve, reject };
      try {
        N[method].apply(N, [id].concat(args));
      } catch (e) {
        delete pending[id], reject(e);
      }
    });
  }
  window.RoxyBridge = {
    native: !0,
    _event: function(ev) {
      if (ev.id && pending[ev.id]) {
        var p = pending[ev.id];
        if (delete pending[ev.id], ev.ok) p.resolve(ev.data || {});
        else {
          var err = new Error(ev.error || "ERROR");
          ev.error === "CANCELLED" && (err.name = "NotAllowedError"), p.reject(err);
        }
        return;
      }
      (listeners[ev.type] || []).forEach(function(fn) {
        try {
          fn(ev.kind, ev.data || {});
        } catch (e) {
          console.error(e);
        }
      });
    },
    on: function(type, fn) {
      (listeners[type] = listeners[type] || []).push(fn);
    },
    bioAvailable: function() {
      try {
        return !!N.bioAvailable();
      } catch {
        return !1;
      }
    },
    bioCreate: function() {
      return call("bioCreate");
    },
    bioGet: function() {
      return call("bioGet");
    },
    bioDelete: function() {
      try {
        N.bioDelete();
      } catch {
      }
    },
    listen: function(lang, mode) {
      N.listenMode ? N.listenMode(lang || "", mode || "") : N.listen(lang || "");
    },
    stopListening: function() {
      N.stopListening();
    },
    cancelListening: function() {
      N.cancelListening();
    },
    speak: function(text, lang) {
      N.speak(text, lang || "");
    },
    speakAdd: function(text, lang, voice) {
      voice && N.speakAddVoice ? N.speakAddVoice(text, lang || "", voice) : N.speakAdd ? N.speakAdd(text, lang || "") : N.speak(text, lang || "");
    },
    speakVoice: function(text, lang, voice) {
      N.speakVoice ? N.speakVoice(text, lang || "", voice || "") : N.speak(text, lang || "");
    },
    voices: function() {
      try {
        return N.voices ? JSON.parse(N.voices()) : [];
      } catch {
        return [];
      }
    },
    hasAzure: !!N.azure,
    azure: function(key, region, ssml) {
      return call("azure", key, region, ssml || "");
    },
    saveFile: function(name, mime, text) {
      return call("saveFile", name, mime, text);
    },
    nativeVersion: function() {
      try {
        return N.nativeVersion ? +N.nativeVersion() : 1;
      } catch {
        return 1;
      }
    },
    otaVersion: function() {
      try {
        return N.otaVersion ? N.otaVersion() : "";
      } catch {
        return "";
      }
    },
    installUpdate: function(version, bundle, sig) {
      try {
        return !!(N.installUpdate && N.installUpdate(version, bundle, sig));
      } catch {
        return !1;
      }
    },
    restart: function() {
      N.restart && N.restart();
    },
    ready: function() {
      N.ready && N.ready();
    },
    webGet: N.webGet ? function(url, headers, max) {
      return call("webGet", url, JSON.stringify(headers || {}), Math.min(max || 0, 12 * 1048576));
    } : null,
    aiRequest: N.aiRequest ? function(method, url, headers, bodyB64) {
      return call("aiRequest", method, url, JSON.stringify(headers || {}), bodyB64 || "");
    } : null,
    httpGet: N.httpGet ? function(url, headers, max) {
      return call("httpGet", url, JSON.stringify(headers || {}), Math.min(max || 0, 25 * 1048576));
    } : null,
    ttsToFile: N.ttsToFile ? function(text, lang, voice, rate) {
      return call("ttsToFile", text, lang || "", voice || "", rate || 0);
    } : null,
    azureTranscribe: N.azureTranscribe ? function(key, region, b64, mime, name, definition) {
      return call("azureTranscribe", key, region, b64, mime, name, definition);
    } : null,
    saveBase64: N.saveBase64 ? function(name, mime, b64) {
      return call("saveBase64", name, mime, b64);
    } : null,
    findContacts: function(name) {
      return N.findContacts ? call("findContacts", name).then(function(d) {
        return d.contacts || [];
      }) : Promise.resolve([]);
    },
    setTimer: N.setTimer ? function(secs, label) {
      N.setTimer(secs, label || "");
    } : null,
    setReminders: function(list) {
      N.setReminders && N.setReminders(JSON.stringify(list || []));
    },
    ensureNotifications: function() {
      N.ensureNotifications && N.ensureNotifications();
    },
    stopSpeaking: function() {
      N.stopSpeaking();
    },
    copy: function(text) {
      N.copy(text);
    },
    openExternal: function(url) {
      N.openExternal(url);
    }
  };
})();
