(function(root) {
  "use strict";
  var AUDIO_EXT = /\.(mp3|wav|wave|m4a|aac|ogg|oga|opus|flac|weba|wma|amr|3ga|caf|aiff?)$/i, DIRECT_EXT = /\.(mp3|wav|wave|ogg|oga|opus|flac|wma|aac|amr|webm|weba)$/i, DIRECT_MIME = /^(audio\/(mpeg|mp3|wav|x-wav|wave|ogg|opus|flac|x-flac|x-ms-wma|aac|amr|webm)|video\/webm)$/i, MAX_DIRECT_MB = 150, MAX_DECODE_SEC = 45 * 60;
  function isAudio(file) {
    var t = String(file && file.type || "").toLowerCase(), n = String(file && file.name || "");
    return t.indexOf("audio/") === 0 || AUDIO_EXT.test(n);
  }
  function duration(file) {
    return new Promise(function(resolve) {
      var url = URL.createObjectURL(file), el = document.createElement(/^video\//.test(file.type || "") ? "video" : "audio"), done = !1;
      function finish(v) {
        done || (done = !0, URL.revokeObjectURL(url), resolve(v));
      }
      el.preload = "metadata", el.onloadedmetadata = function() {
        finish(isFinite(el.duration) ? el.duration : 0);
      }, el.onerror = function() {
        finish(0);
      }, setTimeout(function() {
        finish(0);
      }, 1e4), el.src = url;
    });
  }
  function readBuffer(file) {
    return file.arrayBuffer ? file.arrayBuffer() : new Promise(function(resolve, reject) {
      var r = new FileReader();
      r.onload = function() {
        resolve(r.result);
      }, r.onerror = function() {
        reject(r.error);
      }, r.readAsArrayBuffer(file);
    });
  }
  function wavFromFloat(samples, rate) {
    var n = samples.length, buf = new ArrayBuffer(44 + n * 2), dv = new DataView(buf);
    function str(o2, s2) {
      for (var i2 = 0; i2 < s2.length; i2++) dv.setUint8(o2 + i2, s2.charCodeAt(i2));
    }
    str(0, "RIFF"), dv.setUint32(4, 36 + n * 2, !0), str(8, "WAVE"), str(12, "fmt "), dv.setUint32(16, 16, !0), dv.setUint16(20, 1, !0), dv.setUint16(22, 1, !0), dv.setUint32(24, rate, !0), dv.setUint32(28, rate * 2, !0), dv.setUint16(32, 2, !0), dv.setUint16(34, 16, !0), str(36, "data"), dv.setUint32(40, n * 2, !0);
    for (var i = 0, o = 44; i < n; i++, o += 2) {
      var s = Math.max(-1, Math.min(1, samples[i]));
      dv.setInt16(o, s < 0 ? s * 32768 : s * 32767, !0);
    }
    return new Uint8Array(buf);
  }
  async function toWav(file, maxSeconds) {
    var max = maxSeconds || MAX_DECODE_SEC, d = await duration(file);
    if (d > max) throw new Error("TOO_LONG");
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC || !root.OfflineAudioContext) throw new Error("NO_DECODER");
    var ctx = new AC(), decoded;
    try {
      decoded = await ctx.decodeAudioData(await readBuffer(file));
    } catch {
      throw new Error("NO_AUDIO");
    } finally {
      try {
        ctx.close();
      } catch {
      }
    }
    if (decoded.duration > max) throw new Error("TOO_LONG");
    var rate = 16e3, len = Math.max(1, Math.ceil(decoded.duration * rate)), off = new root.OfflineAudioContext(1, len, rate), src = off.createBufferSource();
    src.buffer = decoded, src.connect(off.destination), src.start();
    var out = await off.startRendering();
    return wavFromFloat(out.getChannelData(0), rate);
  }
  function direct(file) {
    var t = String(file.type || "").toLowerCase(), n = String(file.name || "");
    return (DIRECT_MIME.test(t) || DIRECT_EXT.test(n)) && !/\.(m4a|mp4|mov|3gp|3ga|caf)$/i.test(n);
  }
  async function payload(file, opts) {
    opts = opts || {};
    var d = await duration(file);
    if (!opts.wav && direct(file) && file.size <= MAX_DIRECT_MB * 1048576)
      return { bytes: new Uint8Array(await readBuffer(file)), mime: file.type || "audio/mpeg", name: file.name || "audio", duration: d };
    var wav = await toWav(file, opts.maxSeconds);
    return { bytes: wav, mime: "audio/wav", name: String(file.name || "audio").replace(/\.[^.]+$/, "") + ".wav", duration: d || (wav.length - 44) / 32e3 };
  }
  function concatWav(list) {
    var parts = [], fmt = null, total = 0;
    if (list.forEach(function(w) {
      for (var dv2 = new DataView(w.buffer, w.byteOffset, w.byteLength), o = 12; o + 8 <= w.length; ) {
        var id = String.fromCharCode(w[o], w[o + 1], w[o + 2], w[o + 3]), size = dv2.getUint32(o + 4, !0);
        if (id === "fmt " && !fmt && (fmt = w.slice(o, o + 8 + size)), id === "data") {
          var end = Math.min(w.length, o + 8 + size);
          parts.push(w.subarray(o + 8, end)), total += end - o - 8;
          break;
        }
        o += 8 + size + (size & 1);
      }
    }), !fmt) throw new Error("not a wav");
    var out = new Uint8Array(12 + fmt.length + 8 + total), dv = new DataView(out.buffer);
    out.set([82, 73, 70, 70], 0), dv.setUint32(4, out.length - 8, !0), out.set([87, 65, 86, 69], 8), out.set(fmt, 12);
    var o2 = 12 + fmt.length;
    return out.set([100, 97, 116, 97], o2), dv.setUint32(o2 + 4, total, !0), o2 += 8, parts.forEach(function(p) {
      out.set(p, o2), o2 += p.length;
    }), out;
  }
  function wavSeconds(w) {
    var dv = new DataView(w.buffer, w.byteOffset, w.byteLength), rate = dv.getUint32(24, !0), block = dv.getUint16(32, !0);
    return rate && block ? (w.length - 44) / (rate * block) : 0;
  }
  function splitWav(w, maxSec) {
    for (var dv = new DataView(w.buffer, w.byteOffset, w.byteLength), o = 12, fmt = null, data = null; o + 8 <= w.length; ) {
      var id = String.fromCharCode(w[o], w[o + 1], w[o + 2], w[o + 3]), size = dv.getUint32(o + 4, !0);
      if (id === "fmt " && (fmt = w.slice(o, o + 8 + size)), id === "data") {
        data = w.subarray(o + 8, Math.min(w.length, o + 8 + size));
        break;
      }
      o += 8 + size + (size & 1);
    }
    if (!fmt || !data) throw new Error("not a wav");
    for (var fdv = new DataView(fmt.buffer, fmt.byteOffset, fmt.byteLength), rate = fdv.getUint32(12, !0), block = fdv.getUint16(20, !0) || 2, step = Math.max(1, Math.floor(maxSec * rate)) * block, out = [], at = 0; at < data.length; at += step) {
      var piece = data.subarray(at, Math.min(data.length, at + step)), buf = new Uint8Array(12 + fmt.length + 8 + piece.length), v = new DataView(buf.buffer);
      buf.set([82, 73, 70, 70], 0), v.setUint32(4, buf.length - 8, !0), buf.set([87, 65, 86, 69], 8), buf.set(fmt, 12), buf.set([100, 97, 116, 97], 12 + fmt.length), v.setUint32(16 + fmt.length, piece.length, !0), buf.set(piece, 20 + fmt.length), out.push({ bytes: buf, offset: at / (rate * block) });
    }
    return out;
  }
  var WHISPER_MAX_MB = 24;
  async function whisperParts(file) {
    var d = await duration(file);
    if (direct(file) && file.size <= WHISPER_MAX_MB * 1048576) return { duration: d, parts: [{ bytes: new Uint8Array(await readBuffer(file)), mime: file.type || "audio/mpeg", name: file.name || "audio.mp3", offset: 0 }] };
    var wav = await toWav(file);
    return { duration: d || (wav.length - 44) / 32e3, parts: splitWav(wav, 600).map(function(p, i) {
      return { bytes: p.bytes, mime: "audio/wav", name: "part" + (i + 1) + ".wav", offset: p.offset };
    }) };
  }
  function fromWhisper(results, dur) {
    var segs = [], texts = [], language = "";
    results.forEach(function(r) {
      var j = r.json || {};
      j.language && !language && (language = j.language), texts.push(String(j.text || "").trim()), (j.segments || []).forEach(function(s) {
        var t = String(s.text || "").trim();
        !t || s.no_speech_prob > 0.8 && (s.avg_logprob || 0) < -1 || segs.push({ t: Math.round(((s.start || 0) + r.offset) * 10) / 10, d: Math.round(((s.end || 0) - (s.start || 0)) * 10) / 10, speaker: null, text: t, locale: "" });
      });
    });
    var codes = { english: "en", german: "de", french: "fr", spanish: "es", japanese: "ja" };
    return language = codes[String(language).toLowerCase()] || String(language).slice(0, 5), { text: texts.filter(Boolean).join(" "), segments: segs, duration: dur || 0, language };
  }
  function fromAzure(j) {
    var segs = (j.phrases || []).map(function(p) {
      return { t: Math.round((p.offsetMilliseconds || 0) / 100) / 10, d: Math.round((p.durationMilliseconds || 0) / 100) / 10, speaker: p.speaker == null ? null : p.speaker, text: String(p.text || "").trim(), locale: p.locale || "" };
    }).filter(function(s) {
      return s.text;
    }), text = (j.combinedPhrases || []).map(function(c) {
      return c.text || "";
    }).join(`
`).trim() || segs.map(function(s) {
      return s.text;
    }).join(" "), counts = {};
    segs.forEach(function(s) {
      s.locale && (counts[s.locale] = (counts[s.locale] || 0) + s.text.length);
    });
    var language = Object.keys(counts).sort(function(a, b) {
      return counts[b] - counts[a];
    })[0] || "";
    return { text, segments: segs, duration: Math.round((j.durationMilliseconds || 0) / 100) / 10, language };
  }
  function clock(s, ms) {
    s = Math.max(0, s || 0);
    var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), sec = Math.floor(s % 60), f = Math.round((s - Math.floor(s)) * 1e3);
    f === 1e3 && (f = 0);
    var p = function(n, w) {
      for (n = String(n); n.length < (w || 2); ) n = "0" + n;
      return n;
    };
    return ms ? p(h) + ":" + p(m) + ":" + p(sec) + ms + p(f, 3) : (h ? h + ":" + p(m) : m) + ":" + p(sec);
  }
  function transcriptText(tr) {
    var segs = tr && tr.segments || [];
    if (!segs.length) return tr && tr.text || "";
    var speakers = {}, n = 0;
    segs.forEach(function(s) {
      s.speaker != null && !(s.speaker in speakers) && (speakers[s.speaker] = ++n);
    });
    var many = n > 1, last = null, label = "Speaker ";
    return segs.map(function(s) {
      var who = many && s.speaker != null && s.speaker !== last ? label + speakers[s.speaker] + ": " : "";
      return last = s.speaker, "[" + clock(s.t) + "] " + who + s.text;
    }).join(`
`);
  }
  function subtitles(segs, fmt) {
    var vtt = fmt === "vtt", out = (segs || []).map(function(s, i) {
      var end = s.d ? s.t + s.d : segs[i + 1] && segs[i + 1].t || s.t + 3;
      return (vtt ? "" : i + 1 + `
`) + clock(s.t, vtt ? "." : ",") + " --> " + clock(end, vtt ? "." : ",") + `
` + s.text + `
`;
    }).join(`
`);
    return vtt ? `WEBVTT

` + out : out;
  }
  function plain(text) {
    return String(text || "").replace(/```[\s\S]*?```/g, " ").replace(/`([^`]+)`/g, "$1").replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/^#{1,6}\s+/gm, "").replace(/^\s*[-*+]\s+/gm, "").replace(/(\*\*|__|\*|_|~~)(.+?)\1/g, "$2").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, `

`).trim();
  }
  function chunks(text, max) {
    max = max || 2e3;
    var out = [], cur = "", parts = String(text || "").match(/[^.!?\n]+(?:[.!?]+["')\]]*|\n+|$)/g) || [];
    return parts.forEach(function(p) {
      for (; p.length > max; ) {
        var cut = p.lastIndexOf(" ", max);
        cut < max / 2 && (cut = max), cur && (out.push(cur.trim()), cur = ""), out.push(p.slice(0, cut).trim()), p = p.slice(cut);
      }
      (cur + p).length > max && cur && (out.push(cur.trim()), cur = ""), cur += p;
    }), cur.trim() && out.push(cur.trim()), out.filter(Boolean);
  }
  root.RoxyAudio = { isAudio, duration, payload, toWav, concatWav, wavSeconds, splitWav, whisperParts, fromWhisper, fromAzure, transcriptText, subtitles, clock, plain, chunks, MAX_DECODE_SEC };
})(typeof window < "u" ? window : globalThis);
