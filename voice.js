(function(root) {
  "use strict";
  function pronounce(text) {
    return String(text || "").replace(/\bVESPER\b/g, "Vesper");
  }
  function xml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
  }
  function ssml(text, voice, rate) {
    var locale = (/^([a-z]{2}-[A-Z]{2})/.exec(voice || "") || [])[1] || "en-GB", body = xml(pronounce(text)), pct = Math.round(((rate || 1) - 1) * 100);
    return '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="' + locale + '"><voice name="' + xml(voice) + '"><prosody rate="' + (pct >= 0 ? "+" : "") + pct + '%">' + body + "</prosody></voice></speak>";
  }
  function Player(fetchAudio, events) {
    var queue = [], playing = null, gen = 0;
    events = events || {};
    function pump() {
      if (!(playing || !queue.length)) {
        var item = queue.shift(), my = gen;
        playing = item, item.audio.then(function(buf) {
          if (my === gen) {
            var blob = buf instanceof Blob ? buf : new Blob([buf], { type: "audio/mpeg" }), url = URL.createObjectURL(blob), a = new Audio(url);
            item.el = a, a.onended = a.onerror = function() {
              URL.revokeObjectURL(url), done(my);
            }, events.onStart && events.onStart(), a.play().catch(function() {
              done(my);
            });
          }
        }, function(err) {
          my === gen && events.onError && events.onError(err, item.text), done(my);
        });
      }
    }
    function done(my) {
      if (my === gen) {
        if (playing = null, !queue.length) {
          events.onIdle && events.onIdle();
          return;
        }
        pump();
      }
    }
    return {
      say: function(text) {
        queue.push({ text, audio: fetchAudio(text) }), pump();
      },
      stop: function() {
        if (gen++, queue = [], playing && playing.el)
          try {
            playing.el.pause();
          } catch {
          }
        playing = null;
      },
      busy: function() {
        return !!playing || queue.length > 0;
      }
    };
  }
  root.RoxyVoice = { pronounce, ssml, Player };
})(typeof window < "u" ? window : globalThis);
