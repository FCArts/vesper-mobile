(function(root) {
  "use strict";
  var MAX_IMAGE_EDGE = 1568, MAX_FRAME_EDGE = 768, THUMB_EDGE = 240, MAX_FRAMES = 8, MAX_FILE_MB = 500, MAX_PDF_MB = 20, MAX_MODEL_MB = 60, KEEP_MODEL_MB = 25, MAX_DOC_CHARS = 3e5, TEXT_EXT = /\.(txt|md|markdown|csv|tsv|json|jsonl|xml|html?|css|js|mjs|cjs|ts|tsx|jsx|py|java|kt|c|h|cpp|hpp|cs|go|rs|rb|php|sh|bash|ps1|bat|sql|yaml|yml|toml|ini|cfg|conf|log|srt|vtt|tex|r|swift|dart|lua|env)$/, TEXT = {
    en: {
      heic: "HEIC photos can\u2019t be read here. Save the photo as JPG and try again.",
      image: "This image can\u2019t be opened.",
      video: "This video format can\u2019t be played here. Try an MP4 (H.264) video.",
      noFrames: "No frames could be read from this video.",
      size: "That file is larger than " + MAX_FILE_MB + " MB.",
      type: "VESPER can read photos, videos, audio, PDFs, Word files, text files and 3D models (OBJ, STL, PLY, GLB, glTF). This file type isn\u2019t supported.",
      noTranscriber: "Turning speech into text needs Azure Speech: add your Azure key in Settings \u203A Voice.",
      transcribeFailed: "This recording could not be turned into text.",
      noSpeech: "No speech was found in this recording.",
      tooLong: "This recording is too long to convert here. Save it as MP3 (or WAV), or keep it under 45 minutes.",
      audioIntro: function(name, dur, eng) {
        return 'Transcript of the recording "' + name + '" (' + dur + ", speech-to-text by " + eng + "; speech recognition can mishear words):";
      },
      videoSound: "What is said in the video (transcript of its sound):",
      earlierAudio: function(name) {
        return "[Earlier recording: " + name + "]";
      },
      askAudio: "Summarise this recording briefly and tell me what matters.",
      modelSize: "3D models can be up to " + MAX_MODEL_MB + " MB.",
      modelIntro: function(desc) {
        return desc + " Shown as 4 renders: three-quarter, front, side and top view:";
      },
      pdfSize: "PDFs can be up to " + MAX_PDF_MB + " MB.",
      docx: "This Word file can\u2019t be read. Save it as PDF and try again.",
      empty: "This file has no readable text.",
      earlierDoc: function(kind, name) {
        return "[Earlier " + (kind === "pdf" ? "PDF" : "document") + ": " + name + "]";
      },
      docIntro: function(name) {
        return 'Document "' + name + '":';
      },
      askDoc: "Summarise this briefly and tell me what matters.",
      earlier: function(kind, name) {
        return "[Earlier " + (kind === "video" ? "video" : "photo") + ": " + name + "]";
      },
      videoIntro: function(name, dur, n, times) {
        return 'Video "' + name + '" (' + dur + "), shown as " + n + " frames in order, at " + times + ":";
      },
      ask: "What do you see? Describe it briefly and tell me anything useful."
    }
  }, L = TEXT.en;
  function scaleTo(w, h, max) {
    var s = Math.min(1, max / Math.max(w, h));
    return { w: Math.max(1, Math.round(w * s)), h: Math.max(1, Math.round(h * s)) };
  }
  function draw(src, w, h, max, quality) {
    var d = scaleTo(w, h, max), c = document.createElement("canvas");
    c.width = d.w, c.height = d.h;
    var ctx = c.getContext("2d");
    return ctx.fillStyle = "#ffffff", ctx.fillRect(0, 0, d.w, d.h), ctx.drawImage(src, 0, 0, d.w, d.h), c.toDataURL("image/jpeg", quality);
  }
  function b64of(dataUrl) {
    return dataUrl.slice(dataUrl.indexOf(",") + 1);
  }
  function loadImage(file) {
    return new Promise(function(resolve, reject) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function() {
        resolve({ img, url });
      }, img.onerror = function() {
        URL.revokeObjectURL(url), reject(new Error("unreadable"));
      }, img.src = url;
    });
  }
  async function fromImage(file) {
    var r;
    try {
      r = await loadImage(file);
    } catch {
      throw new Error(/heic|heif/i.test(file.type + file.name) ? L.heic : L.image);
    }
    var w = r.img.naturalWidth, h = r.img.naturalHeight, full = draw(r.img, w, h, MAX_IMAGE_EDGE, 0.86), thumb = draw(r.img, w, h, THUMB_EDGE, 0.7);
    return URL.revokeObjectURL(r.url), { kind: "image", name: file.name || "photo.jpg", mime: "image/jpeg", thumb, frames: [b64of(full)] };
  }
  function once(el, ev, ms) {
    return new Promise(function(resolve, reject) {
      var t = setTimeout(function() {
        cleanup(), reject(new Error("timeout"));
      }, ms);
      function ok() {
        cleanup(), resolve();
      }
      function bad() {
        cleanup(), reject(new Error("error"));
      }
      function cleanup() {
        clearTimeout(t), el.removeEventListener(ev, ok), el.removeEventListener("error", bad);
      }
      el.addEventListener(ev, ok), el.addEventListener("error", bad);
    });
  }
  async function fromVideo(file) {
    var url = URL.createObjectURL(file), v = document.createElement("video");
    v.muted = !0, v.playsInline = !0, v.preload = "auto", v.src = url;
    try {
      await once(v, "loadeddata", 15e3);
    } catch {
      throw URL.revokeObjectURL(url), new Error(L.video);
    }
    for (var duration = isFinite(v.duration) ? v.duration : 0, count = duration > 0 ? Math.min(MAX_FRAMES, Math.max(duration < 2 ? 2 : 4, Math.ceil(duration / 3))) : 1, times = [], i = 0; i < count; i++) times.push(count === 1 ? 0 : duration * (0.05 + 0.9 * i / (count - 1)));
    for (var frames = [], kept = [], thumb = null, j = 0; j < times.length; j++)
      try {
        Math.abs(v.currentTime - times[j]) > 0.01 && (v.currentTime = times[j], await once(v, "seeked", 8e3));
        var data = draw(v, v.videoWidth, v.videoHeight, MAX_FRAME_EDGE, 0.8);
        frames.push(b64of(data)), kept.push(Math.round(times[j] * 10) / 10), thumb || (thumb = draw(v, v.videoWidth, v.videoHeight, THUMB_EDGE, 0.7));
      } catch {
      }
    if (URL.revokeObjectURL(url), !frames.length) throw new Error(L.noFrames);
    return { kind: "video", name: file.name || "video.mp4", mime: "image/jpeg", thumb, frames, times: kept, duration: Math.round(duration * 10) / 10 };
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
  function toB64(buf) {
    for (var bytes = new Uint8Array(buf), s = "", i = 0; i < bytes.length; i += 32768) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
    return btoa(s);
  }
  async function fromPdf(file) {
    if (file.size > MAX_PDF_MB * 1024 * 1024) throw new Error(L.pdfSize);
    var buf = await readBuffer(file);
    return { kind: "pdf", name: file.name || "document.pdf", mime: "application/pdf", data: toB64(buf), size: file.size };
  }
  function decodeText(buf) {
    var bytes = new Uint8Array(buf);
    try {
      return new TextDecoder("utf-8", { fatal: !0 }).decode(bytes);
    } catch {
      return new TextDecoder("windows-1252").decode(bytes);
    }
  }
  function finishDoc(name, text, size) {
    if (text = text.replace(/\r\n?/g, `
`).replace(/\u0000/g, "").replace(/^\s+/, ""), !text.trim()) throw new Error(L.empty);
    return text.length > MAX_DOC_CHARS && (text = text.slice(0, MAX_DOC_CHARS) + `
[\u2026]`), { kind: "doc", name, text, size };
  }
  async function fromText(file) {
    return finishDoc(file.name || "text.txt", decodeText(await readBuffer(file)), file.size);
  }
  async function unzipEntry(buf, wanted) {
    for (var v = new DataView(buf), u8 = new Uint8Array(buf), eocd = -1, i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--)
      if (v.getUint32(i, !0) === 101010256) {
        eocd = i;
        break;
      }
    if (eocd < 0) throw new Error("zip");
    for (var count = v.getUint16(eocd + 10, !0), p = v.getUint32(eocd + 16, !0), n = 0; n < count && v.getUint32(p, !0) === 33639248; n++) {
      var method = v.getUint16(p + 10, !0), csize = v.getUint32(p + 20, !0), nlen = v.getUint16(p + 28, !0), xlen = v.getUint16(p + 30, !0), clen = v.getUint16(p + 32, !0), local = v.getUint32(p + 42, !0), name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nlen));
      if (name === wanted) {
        var start = local + 30 + v.getUint16(local + 26, !0) + v.getUint16(local + 28, !0), data = u8.subarray(start, start + csize);
        if (method === 0) return data;
        if (method !== 8 || typeof DecompressionStream > "u") throw new Error("zip");
        var stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
        return new Uint8Array(await new Response(stream).arrayBuffer());
      }
      p += 46 + nlen + xlen + clen;
    }
    throw new Error("zip");
  }
  async function fromDocx(file) {
    var xml;
    try {
      xml = new TextDecoder().decode(await unzipEntry(await readBuffer(file), "word/document.xml"));
    } catch {
      throw new Error(L.docx);
    }
    var text = xml.replace(/<w:tab\/>/g, "	").replace(/<w:br[^>]*\/>/g, `
`).replace(/<\/w:p>/g, `
`).replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&").replace(/\n{3,}/g, `

`);
    return finishDoc(file.name || "document.docx", text, file.size);
  }
  async function fromModel(file) {
    if (file.size > MAX_MODEL_MB * 1024 * 1024) throw new Error(L.modelSize);
    if (!root.RoxyModel) throw new Error(L.type);
    var buf = await readBuffer(file), name = file.name || "model", model = root.RoxyModel.parse(buf, name), shots = root.RoxyModel.snapshots(model, 512), thumb = root.RoxyModel.snapshots(model, THUMB_EDGE, [root.RoxyModel.VIEWS[0]])[0].url, st = model.stats;
    return {
      kind: "model",
      name,
      mime: "image/jpeg",
      thumb,
      frames: shots.map(function(s) {
        return b64of(s.url);
      }),
      info: { triangles: st.triangles, vertices: st.vertices, meshes: st.meshes, size: st.size },
      format: model.format,
      desc: root.RoxyModel.describe(model, name),
      size: file.size,
      data: file.size <= KEEP_MODEL_MB * 1024 * 1024 ? toB64(buf) : ""
    };
  }
  var transcriber = null;
  function setTranscriber(fn) {
    transcriber = fn;
  }
  function friendlyAudioError(e) {
    var m = String(e && e.message || e || "");
    return m === "TOO_LONG" ? L.tooLong : m === "NO_AUDIO" || m === "NO_DECODER" ? L.transcribeFailed : m || L.transcribeFailed;
  }
  async function fromAudio(file) {
    if (!transcriber) throw new Error(L.noTranscriber);
    var tr;
    try {
      tr = await transcriber(file, { video: !1 });
    } catch (e) {
      throw new Error(friendlyAudioError(e));
    }
    if (!tr || !String(tr.text || "").trim()) throw new Error(L.noSpeech);
    return {
      kind: "audio",
      name: file.name || "recording",
      size: file.size,
      duration: tr.duration || 0,
      text: String(tr.text).slice(0, MAX_DOC_CHARS),
      segments: (tr.segments || []).slice(0, 6e3),
      engine: tr.engine || "",
      language: tr.language || ""
    };
  }
  async function addVideoSound(file, att) {
    if (!transcriber || !root.RoxyAudio) return att;
    try {
      var tr = await transcriber(file, { video: !0 });
      tr && String(tr.text || "").trim() && (att.transcript = String(tr.text).slice(0, MAX_DOC_CHARS), att.segments = (tr.segments || []).slice(0, 6e3), att.engine = tr.engine || "");
    } catch {
    }
    return att;
  }
  async function fromFile(file) {
    if (file.size > MAX_FILE_MB * 1024 * 1024) throw new Error(L.size);
    var t = (file.type || "").toLowerCase(), n = (file.name || "").toLowerCase();
    if (root.RoxyAudio && root.RoxyAudio.isAudio(file) && !/^video\//.test(t)) return fromAudio(file);
    if (t.indexOf("video/") === 0 || /\.(mp4|mov|webm|m4v|3gp|mkv)$/.test(n)) return addVideoSound(file, await fromVideo(file));
    if (t.indexOf("image/") === 0 || /\.(jpe?g|png|gif|webp|bmp|heic|heif)$/.test(n)) return fromImage(file);
    if (t === "application/pdf" || /\.pdf$/.test(n)) return fromPdf(file);
    if (/\.(obj|stl|ply|glb|gltf)$/.test(n)) return fromModel(file);
    if (/\.docx$/.test(n) || t === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") return fromDocx(file);
    if ((/\.(zip|pptx|xlsx)$/.test(n) || /zip/.test(t)) && root.RoxySources) {
      var zt;
      try {
        zt = await root.RoxySources.zipText(new Uint8Array(await readBuffer(file)), file.name || "archive.zip", MAX_DOC_CHARS);
      } catch {
        throw new Error(L.type);
      }
      return finishDoc(file.name || "archive.zip", zt, file.size);
    }
    if (t.indexOf("text/") === 0 || TEXT_EXT.test(n) || t === "application/json" || t === "application/xml") return fromText(file);
    throw new Error(L.type);
  }
  function fmtTime(s) {
    var m = Math.floor(s / 60), r = Math.round(s % 60);
    return m + ":" + (r < 10 ? "0" : "") + r;
  }
  function toBlocks(text, attachments, full) {
    var blocks = [], docsOnly = !0;
    (attachments || []).forEach(function(a) {
      if (a.kind === "pdf") {
        full && a.data ? blocks.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data: a.data }, title: a.name }) : blocks.push({ type: "text", text: L.earlierDoc("pdf", a.name) });
        return;
      }
      if (a.kind === "audio") {
        var spoken = root.RoxyAudio ? root.RoxyAudio.transcriptText(a) : a.text;
        full || spoken.length < 4e3 ? (blocks.push({ type: "text", text: L.audioIntro(a.name, fmtTime(a.duration || 0), a.engine || "speech recognition") }), blocks.push({ type: "document", source: { type: "text", media_type: "text/plain", data: spoken || "" }, title: a.name })) : blocks.push({ type: "text", text: L.earlierAudio(a.name) });
        return;
      }
      if (a.kind === "doc") {
        full || (a.text || "").length < 4e3 ? blocks.push({ type: "document", source: { type: "text", media_type: "text/plain", data: a.text || "" }, title: a.name }) : blocks.push({ type: "text", text: L.earlierDoc("doc", a.name) });
        return;
      }
      if (docsOnly = !1, a.kind === "model") {
        full && a.frames && a.frames.length ? (blocks.push({ type: "text", text: L.modelIntro(a.desc || '3D model "' + a.name + '".') }), a.frames.forEach(function(f) {
          blocks.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: f } });
        })) : blocks.push({ type: "text", text: "[Earlier 3D model: " + (a.desc || a.name) + "]" });
        return;
      }
      var hasPixels = full && a.frames && a.frames.length;
      if (!hasPixels) {
        blocks.push({ type: "text", text: L.earlier(a.kind, a.name) });
        return;
      }
      a.kind === "video" && blocks.push({ type: "text", text: L.videoIntro(a.name, fmtTime(a.duration || 0), a.frames.length, (a.times || []).map(fmtTime).join(", ")) }), a.frames.forEach(function(f) {
        blocks.push({ type: "image", source: { type: "base64", media_type: a.mime || "image/jpeg", data: f } });
      }), a.kind === "video" && a.transcript && (blocks.push({ type: "text", text: L.videoSound }), blocks.push({ type: "document", source: { type: "text", media_type: "text/plain", data: root.RoxyAudio ? root.RoxyAudio.transcriptText({ text: a.transcript, segments: a.segments }) : a.transcript }, title: a.name + " (sound)" }));
    });
    var allAudio = attachments && attachments.length && attachments.every(function(a) {
      return a.kind === "audio";
    });
    return blocks.push({ type: "text", text: text && text.trim() ? text : allAudio ? L.askAudio : docsOnly && attachments && attachments.length ? L.askDoc : L.ask }), blocks;
  }
  function kindLabel(a) {
    return a.kind === "audio" ? "AUDIO" : a.kind === "model" ? "3D" : a.kind === "pdf" ? "PDF" : a.kind === "doc" ? /\.docx$/i.test(a.name) ? "WORD" : /\.zip$/i.test(a.name) ? "ZIP" : /\.pptx$/i.test(a.name) ? "SLIDES" : /\.xlsx$/i.test(a.name) ? "EXCEL" : "TEXT" : a.kind === "video" ? "VIDEO" : "PHOTO";
  }
  function sizeLabel(bytes) {
    return bytes > 1048576 ? (bytes / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round((bytes || 0) / 1024)) + " KB";
  }
  function toApiMessages(messages, keepFull) {
    keepFull = keepFull ?? 3;
    var withMedia = [];
    messages.forEach(function(m, i) {
      m.role === "user" && m.attachments && m.attachments.length && withMedia.push(i);
    });
    var fullSet = {};
    return withMedia.slice(-keepFull).forEach(function(i) {
      fullSet[i] = !0;
    }), messages.map(function(m, i) {
      var out;
      return m.role === "user" && m.attachments && m.attachments.length ? out = { role: "user", content: toBlocks(m.content, m.attachments, !!fullSet[i]) } : out = { role: m.role, content: m.content }, m.role === "user" && m.ctx && (out.content = [{ type: "text", text: m.ctx }].concat(typeof out.content == "string" ? [{ type: "text", text: out.content || "\u2026" }] : out.content)), out;
    });
  }
  function compactForSync(chat, maxChars) {
    maxChars = maxChars || 25e5;
    for (var copy = JSON.parse(JSON.stringify(chat)), size = JSON.stringify(copy).length, i = 0; i < (copy.messages || []).length && size > maxChars; i++)
      for (var atts = copy.messages[i].attachments || [], k = 0; k < atts.length && size > maxChars; k++) {
        var a = atts[k];
        a.frames && a.frames.length && (size -= a.frames.reduce(function(n, f) {
          return n + f.length + 3;
        }, 0), a.frames = [], a.trimmed = !0), a.data && size > maxChars ? (size -= a.data.length, a.data = "", a.trimmed = !0) : a.text && a.text.length > 2e4 && (size -= a.text.length - 20004, a.text = a.text.slice(0, 2e4) + `
[\u2026]`, a.trimmed = !0);
      }
    return copy;
  }
  function bytesOf(b64) {
    for (var bin = atob(b64), u = new Uint8Array(bin.length), i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  }
  root.RoxyMedia = { bytesOf, isModelName: function(n) {
    return /\.(obj|stl|ply|glb|gltf)$/i.test(n || "");
  }, fromFile, setTranscriber, toBlocks, toApiMessages, compactForSync, fmtTime, kindLabel, sizeLabel };
})(typeof window < "u" ? window : globalThis);
