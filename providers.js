(function(root) {
  "use strict";
  var PROVIDERS = {
    anthropic: { name: "Claude", company: "Anthropic", kind: "anthropic", free: !1, keyUrl: "https://console.anthropic.com/settings/keys", prefix: /^sk-ant-/ },
    gemini: { name: "Gemini", company: "Google", kind: "gemini", free: !0, base: "https://generativelanguage.googleapis.com/v1beta", keyUrl: "https://aistudio.google.com/apikey", prefix: /^AIza[0-9A-Za-z_-]{20,}$/ },
    groq: { name: "Groq", company: "Groq", kind: "openai", free: !0, base: "https://api.groq.com/openai/v1", keyUrl: "https://console.groq.com/keys", prefix: /^gsk_/ },
    openrouter: { name: "OpenRouter", company: "OpenRouter", kind: "openai", free: !0, base: "https://openrouter.ai/api/v1", keyUrl: "https://openrouter.ai/settings/keys", prefix: /^sk-or-/ },
    mistral: { name: "Mistral", company: "Mistral AI", kind: "openai", free: !0, base: "https://api.mistral.ai/v1", keyUrl: "https://console.mistral.ai/api-keys", prefix: null },
    cerebras: { name: "Cerebras", company: "Cerebras", kind: "openai", free: !0, base: "https://api.cerebras.ai/v1", keyUrl: "https://cloud.cerebras.ai/platform", prefix: /^csk-/ },
    nvidia: { name: "NVIDIA", company: "NVIDIA", kind: "openai", free: !0, base: "https://integrate.api.nvidia.com/v1", keyUrl: "https://build.nvidia.com/settings/api-keys", prefix: /^nvapi-/ },
    sambanova: { name: "SambaNova", company: "SambaNova", kind: "openai", free: !0, base: "https://api.sambanova.ai/v1", keyUrl: "https://cloud.sambanova.ai/apis", prefix: null }
  }, ORDER = ["anthropic", "gemini", "groq", "openrouter", "mistral", "cerebras", "nvidia", "sambanova"], HOSTS = /^(api\.anthropic\.com|generativelanguage\.googleapis\.com|api\.groq\.com|openrouter\.ai|api\.mistral\.ai|api\.cerebras\.ai|integrate\.api\.nvidia\.com|api\.sambanova\.ai)$/;
  function detectKey(key) {
    key = String(key || "").trim();
    for (var i = 0; i < ORDER.length; i++) {
      var p = PROVIDERS[ORDER[i]];
      if (p.prefix && p.prefix.test(key)) return ORDER[i];
    }
    return /^[A-Za-z0-9]{32}$/.test(key) ? "mistral" : "";
  }
  function parseModel(m) {
    m = String(m || "");
    var i = m.indexOf(":");
    return i > 0 && PROVIDERS[m.slice(0, i)] ? { provider: m.slice(0, i), id: m.slice(i + 1) } : { provider: "anthropic", id: m };
  }
  function isFree(m) {
    return parseModel(m).provider !== "anthropic";
  }
  var SKIP = /(tts|whisper|orpheus|guard|safeguard|embed|image|imagen|veo|omni|nano-banana|live|transcribe|aqa|robotics|computer-use|moderation|ocr|audio|realtime|rerank|banana|learnlm)/i;
  function versionOf(id) {
    var m = /(\d+(?:\.\d+)?)/.exec(id.replace(/gpt-oss-\d+b/, ""));
    return m ? parseFloat(m[1]) : 0;
  }
  function paramsB(id) {
    var m = /(\d{1,4})b\b/i.exec(id);
    return m ? +m[1] : 0;
  }
  function score(provider, id) {
    var s = 60, n = id.toLowerCase();
    if (provider === "gemini") {
      var v = versionOf(n);
      return /argon|ultra/.test(n) ? s = 96 : /pro/.test(n) ? s = 93 : /flash-lite/.test(n) ? s = 80 : /flash/.test(n) && (s = 89), s += Math.min(5, Math.max(0, (v - 2.5) * 1.5)), /preview|exp/.test(n) && (s -= 1), /gemma/.test(n) && (s = 62 + Math.min(10, paramsB(n) / 4)), Math.round(s);
    }
    return /kimi-k2|deepseek-(v3|r1|v4|chat)|qwen3[.\d-]*(235|480|coder)|glm-4\.[5-9]|minimax-m2/.test(n) ? s = 86 : /gpt-oss-120b/.test(n) || /mistral-large|magistral-medium/.test(n) ? s = 85 : /mistral-medium|codestral|devstral/.test(n) ? s = 81 : /qwen3/.test(n) ? s = 78 + Math.min(6, paramsB(n) / 10) : /llama-?4/.test(n) ? s = 78 : /llama-3\.3-70b|llama3\.3/.test(n) ? s = 74 : /gpt-oss-20b/.test(n) || /mistral-small|ministral|pixtral-12b/.test(n) ? s = 68 : /8b|7b|3b|1b|instant|mini|tiny/.test(n) ? s = 52 : paramsB(n) >= 100 && (s = 78), /inkling|ernie|muse/.test(n) && (s = Math.max(s, 76)), s;
  }
  function visionGuess(provider, id) {
    return provider === "gemini" ? !0 : /vision|pixtral|llama-4|scout|maverick|qwen[\d.]*-?vl|qwen3\.[5-9]|gemma-3|mistral-(medium|small)-(latest|25|3)|inkling|glm-4\.[5-9]v/i.test(id);
  }
  async function discover(provider, key, getJson) {
    var P = PROVIDERS[provider], out = [];
    if (!P || provider === "anthropic") return out;
    if (provider === "gemini") {
      var g = await getJson(P.base + "/models?pageSize=300", { "x-goog-api-key": key });
      if (g.status !== 200) throw httpError(g.status, g.json);
      (g.json.models || []).forEach(function(m) {
        var id = String(m.name || "").replace(/^models\//, "");
        !/^gemini|^gemma/.test(id) || SKIP.test(id) || (m.supportedGenerationMethods || []).indexOf("generateContent") < 0 || out.push({ id, name: m.displayName || id, vision: !0, tools: !/gemma/.test(id), ctx: m.inputTokenLimit || 0, score: score("gemini", id), fast: /lite/.test(id), docs: !/gemma/.test(id) });
      });
    } else {
      var h = provider === "openrouter" ? {} : { Authorization: "Bearer " + key }, r = await getJson(P.base + "/models", h);
      if (r.status !== 200) throw httpError(r.status, r.json);
      (r.json.data || []).forEach(function(m) {
        var id = String(m.id || "");
        if (!(!id || SKIP.test(id))) {
          var e = { id, name: m.name || id, vision: visionGuess(provider, id), tools: !0, ctx: m.context_length || m.context_window || m.max_context_length || 0, score: score(provider, id), fast: provider === "groq" || provider === "cerebras", code: /coder|codestral|devstral|kimi|qwen3-?coder/.test(id) };
          if (provider === "openrouter") {
            var pr = m.pricing || {};
            if (!(/:free$/.test(id) || +pr.prompt == 0 && +pr.completion == 0)) return;
            var sp = m.supported_parameters || [];
            e.tools = sp.indexOf("tools") >= 0;
            var mods = m.architecture && m.architecture.input_modalities || [];
            e.vision = mods.indexOf("image") >= 0;
          }
          if (provider === "mistral") {
            var cap = m.capabilities || {};
            if (cap.completion_chat === !1 || (cap.function_calling === !1 && (e.tools = !1), cap.vision === !0 && (e.vision = !0), !/latest$/.test(id) && out.some(function(x) {
              return x.id === id.replace(/-\d{4}$/, "-latest");
            }))) return;
          }
          out.push(e);
        }
      });
    }
    return out.sort(function(a, b) {
      return b.score - a.score || (b.ctx || 0) - (a.ctx || 0);
    }), out.slice(0, 40);
  }
  function httpError(status, json) {
    var e = new Error(json && json.error && (json.error.message || json.error) || "HTTP " + status);
    return e.status = status, e;
  }
  var CLAUDE = { fast: "claude-haiku-5-5", strong: "claude-sonnet-5-5" }, DEFAULTS = { gemini: ["gemini-flash-latest", "gemini-flash-lite-latest"], groq: ["openai/gpt-oss-120b"], cerebras: ["gpt-oss-120b"], mistral: ["mistral-medium-latest"], openrouter: [], nvidia: [], sambanova: [] }, cooldown = {};
  function rest(model, ms) {
    cooldown[model] = Date.now() + ms;
  }
  function resting(model) {
    return (cooldown[model] || 0) > Date.now();
  }
  function candidates(state) {
    var list = [];
    return ORDER.forEach(function(p) {
      if (!(p === "anthropic" || !state.keys[p])) {
        var cat = state.catalog && state.catalog[p], ents = cat && cat.length ? cat : (DEFAULTS[p] || []).map(function(id) {
          return { id, vision: p === "gemini", tools: !0, ctx: p === "gemini" ? 1e6 : 128e3, score: score(p, id), fast: p !== "gemini" || /lite/.test(id), docs: p === "gemini" };
        });
        ents.forEach(function(e) {
          list.push(Object.assign({ provider: p, model: p + ":" + e.id }, e));
        });
      }
    }), list;
  }
  function roleOf(ctx) {
    if (ctx.role) return ctx.role;
    var atts = ctx.attachments || [];
    return ctx.deep ? "deep" : atts.some(function(a) {
      return a.kind === "pdf";
    }) || (ctx.text || "").length > 2e4 || atts.some(function(a) {
      return a.kind === "doc" && (a.text || "").length > 3e4;
    }) ? "docs" : atts.some(function(a) {
      return a.kind === "image" || a.kind === "video" || a.kind === "model";
    }) || /\b(screen|screenshot|blender|3d|render|photo|image|picture)\b/i.test(ctx.text || "") ? "vision" : ctx.voice ? "voice" : ctx.heavy ? "code" : "chat";
  }
  function rank(role, c) {
    var s = c.score;
    if (!c.tools) return -1;
    if (role === "voice") s += (c.fast ? 25 : 0) + (c.provider === "groq" ? 8 : c.provider === "cerebras" ? 6 : 0) - (c.score < 65 ? 20 : 0);
    else if (role === "chat") s += (c.fast ? 6 : 0) + (c.provider === "gemini" && !/lite/.test(c.id) ? 4 : 0);
    else if (role === "vision") {
      if (!c.vision) return -1;
      s += c.provider === "gemini" ? 10 : 0;
    } else if (role === "docs") {
      if (c.provider !== "gemini" && (c.ctx || 0) < 2e5) return -1;
      s += c.provider === "gemini" ? 15 : 0;
    } else role === "code" ? s += (c.code ? 6 : 0) + (c.provider === "gemini" && /pro|argon/.test(c.id) ? 4 : 0) - (c.fast && c.score < 80 ? 6 : 0) : role === "deep" ? s += (c.provider === "gemini" && /pro|argon/.test(c.id) ? 8 : 0) + (/gpt-oss-120b|kimi|deepseek|qwen3/.test(c.id) ? 3 : 0) : role === "summary" && (s = 100 - Math.abs(c.score - 75) + (c.fast ? 10 : 0));
    return resting(c.model) && (s -= 1e3), s;
  }
  function route(state, ctx) {
    var role = roleOf(ctx), hasClaude = !!state.keys.anthropic, mode = state.mode || "auto", thinking = role === "deep" ? ctx.voice ? 3e3 : 8e3 : 0, claude = function(strong) {
      var set = state.claudeSetting;
      return set && set !== "auto" && !/^auto/.test(set) ? set : strong ? CLAUDE.strong : CLAUDE.fast;
    }, free = candidates(state).map(function(c) {
      return { c, s: rank(role, c) };
    }).filter(function(x) {
      return x.s >= 0;
    }).sort(function(a, b) {
      return b.s - a.s;
    }).map(function(x) {
      return x.c.model;
    }), any = candidates(state).filter(function(c) {
      return c.tools;
    }).sort(function(a, b) {
      return rank("chat", b) - rank("chat", a);
    }).map(function(c) {
      return c.model;
    }), chain = [], add = function(m) {
      m && chain.indexOf(m) < 0 && chain.push(m);
    };
    if (mode.indexOf(":") > 0 || /^claude-/.test(mode))
      add(mode), free.forEach(add), hasClaude && add(claude(!0));
    else if (mode === "claude" && hasClaude)
      add(claude(role === "code" || role === "deep" || role === "docs" || role === "vision")), free.forEach(add);
    else {
      var strongTask = role === "code" || role === "deep";
      mode === "auto" && hasClaude && strongTask && add(claude(!0)), free.forEach(add), mode !== "free" && hasClaude && add(claude(strongTask || role === "docs" || role === "vision"));
    }
    return any.forEach(add), !chain.length && hasClaude && add(claude(role !== "voice" && role !== "chat" && role !== "summary")), { model: chain[0] || "", chain: chain.slice(0, 6), role, thinking, auto: mode === "auto" || mode === "free" };
  }
  var SEARCH_FN = { name: "web_search", description: "Search the web for current or specific facts (news, prices, opening hours, versions, schedules, people). Returns results with titles, links and snippets; read a page with web_fetch for details.", input_schema: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } }, FETCH_FN = { name: "web_fetch", description: "Read a web page (text) from a link the user gave or a search result.", input_schema: { type: "object", properties: { url: { type: "string" } }, required: ["url"] } };
  function functionTools(tools) {
    var out = [];
    return (tools || []).forEach(function(t) {
      /^web_search/.test(t.type || "") ? out.push(SEARCH_FN) : /^web_fetch/.test(t.type || "") ? out.push(FETCH_FN) : t.input_schema && out.push({ name: t.name, description: t.description || "", input_schema: t.input_schema });
    }), out;
  }
  function shorten(t, max) {
    if (t = String(t || ""), t.length <= max) return t;
    var cut = t.slice(0, max), dot = cut.lastIndexOf(". ");
    return dot > max * 0.5 ? cut.slice(0, dot + 1) : cut.replace(/\s+\S*$/, "") + "\u2026";
  }
  function compactSchema(s) {
    if (Array.isArray(s)) return s.map(compactSchema);
    if (!s || typeof s != "object") return s;
    var o = {};
    return Object.keys(s).forEach(function(k) {
      o[k] = k === "description" && typeof s[k] == "string" ? shorten(s[k], 90) : compactSchema(s[k]);
    }), o;
  }
  var CORE = /^(remember|forget|save_note|find_notes|add_task|complete_task|delete_item|set_reminder|search_chats|set_timer|get_weather|web_search|web_fetch|study_link|use_skill|save_skill|look_at_screen|pc_status|read_clipboard|open_reader|whatsapp_message|make_audio|transcript_file|sketch_plan)$/;
  function compactTools(fns) {
    return fns.length > 24 && (fns = fns.filter(function(t) {
      return CORE.test(t.name);
    })), fns.map(function(t) {
      return { name: t.name, description: shorten(t.description, 240), input_schema: compactSchema(t.input_schema) };
    });
  }
  function systemText(system) {
    return system ? typeof system == "string" ? system : system.map(function(b) {
      return b.text || "";
    }).join(`

`) : "";
  }
  function docText(b) {
    return b.source && b.source.type === "text" ? (b.title ? "[Document: " + b.title + `]
` : "") + b.source.data : null;
  }
  function blocksOf(content) {
    return typeof content == "string" ? [{ type: "text", text: content }] : content || [];
  }
  function resultText(c) {
    return typeof c == "string" ? c : (c || []).map(function(b) {
      return b.type === "text" ? b.text : b.type === "document" ? docText(b) || "[PDF " + (b.title || "") + "]" : "";
    }).filter(Boolean).join(`
`);
  }
  function toOpenAI(body, opts) {
    opts = opts || {};
    var vision = opts.vision !== !1, msgs = [], sys = systemText(body.system);
    sys && msgs.push({ role: "system", content: sys }), (body.messages || []).forEach(function(m) {
      var blocks = blocksOf(m.content);
      if (m.role === "assistant") {
        var text = blocks.filter(function(b) {
          return b.type === "text";
        }).map(function(b) {
          return b.text;
        }).join(""), calls = blocks.filter(function(b) {
          return b.type === "tool_use";
        }).map(function(b) {
          return { id: b.id, type: "function", function: { name: b.name, arguments: JSON.stringify(b.input || {}) } };
        }), am = { role: "assistant", content: text || (calls.length ? null : "\u2026") };
        calls.length && (am.tool_calls = calls), msgs.push(am);
        return;
      }
      var parts = [], images = [];
      blocks.forEach(function(b) {
        if (b.type === "tool_result") {
          var c = blocksOf(b.content);
          msgs.push({ role: "tool", tool_call_id: b.tool_use_id, content: resultText(c) || (b.is_error ? "Error" : "ok") }), c.forEach(function(x) {
            x.type === "image" && images.push(x);
          });
        } else b.type === "text" ? parts.push({ type: "text", text: b.text }) : b.type === "image" ? images.push(b) : b.type === "document" && parts.push({ type: "text", text: docText(b) || '[A PDF "' + (b.title || "document") + '" was attached, but this model cannot read PDFs. Say so and suggest asking again (VESPER will use Gemini or Claude for it).]' });
      }), images.forEach(function(im) {
        vision && im.source && im.source.type === "base64" ? parts.push({ type: "image_url", image_url: { url: "data:" + im.source.media_type + ";base64," + im.source.data } }) : parts.push({ type: "text", text: "[An image was attached, but this model cannot see images.]" });
      }), parts.length && msgs.push({ role: "user", content: parts.length === 1 && parts[0].type === "text" ? parts[0].text : parts });
    });
    var req = { model: opts.id, messages: msgs, stream: opts.stream !== !1, max_tokens: Math.min(body.max_tokens || 4096, opts.maxOut || 16384) }, fns = functionTools(body.tools);
    return opts.compact && (fns = compactTools(fns)), fns.length && opts.tools !== !1 && (req.tools = fns.map(function(t) {
      return { type: "function", function: { name: t.name, description: t.description, parameters: t.input_schema } };
    }), req.tool_choice = "auto"), opts.reasoning && (req.reasoning_effort = opts.reasoning), opts.provider === "openrouter" && (req.usage = { include: !0 }), req;
  }
  function cleanSchema(s) {
    if (Array.isArray(s)) return s.map(cleanSchema);
    if (!s || typeof s != "object") return s;
    var o = {};
    return Object.keys(s).forEach(function(k) {
      k !== "$schema" && k !== "additionalProperties" && (o[k] = cleanSchema(s[k]));
    }), o;
  }
  function toGemini(body, opts) {
    opts = opts || {};
    var names = {}, contents = [];
    (body.messages || []).forEach(function(m) {
      blocksOf(m.content).forEach(function(b) {
        b.type === "tool_use" && (names[b.id] = b.name);
      });
    }), (body.messages || []).forEach(function(m) {
      var parts = [];
      blocksOf(m.content).forEach(function(b) {
        if (b.type === "text" && b.text) parts.push({ text: b.text });
        else if (b.type === "image" && b.source && b.source.type === "base64") parts.push({ inlineData: { mimeType: b.source.media_type, data: b.source.data } });
        else if (b.type === "document")
          if (b.source && b.source.type === "base64") parts.push({ inlineData: { mimeType: b.source.media_type || "application/pdf", data: b.source.data } });
          else {
            var t = docText(b);
            t && parts.push({ text: t });
          }
        else if (b.type === "tool_use") {
          var p = { functionCall: { name: b.name, args: b.input || {} } };
          b._sig && (p.thoughtSignature = b._sig), parts.push(p);
        } else if (b.type === "tool_result") {
          var c = blocksOf(b.content);
          parts.push({ functionResponse: { name: names[b.tool_use_id] || "tool", response: { result: resultText(c) || "ok" } } }), c.forEach(function(x) {
            x.type === "image" && x.source && parts.push({ inlineData: { mimeType: x.source.media_type, data: x.source.data } }), x.type === "document" && x.source && x.source.type === "base64" && parts.push({ inlineData: { mimeType: x.source.media_type || "application/pdf", data: x.source.data } });
          });
        }
      }), parts.length || parts.push({ text: "\u2026" });
      var role = m.role === "assistant" ? "model" : "user", last = contents[contents.length - 1];
      last && last.role === role ? last.parts = last.parts.concat(parts) : contents.push({ role, parts });
    });
    var req = { contents, generationConfig: { maxOutputTokens: Math.max(256, body.max_tokens || 4096) } }, sys = systemText(body.system);
    sys && (req.systemInstruction = { parts: [{ text: sys }] });
    var fns = functionTools(body.tools);
    fns.length && (req.tools = [{ functionDeclarations: fns.map(function(t) {
      return { name: t.name, description: t.description, parametersJsonSchema: cleanSchema(t.input_schema) };
    }) }]);
    var v = versionOf(opts.id || "");
    return opts.reasoning && (v >= 3 || /latest/.test(opts.id || "") ? req.generationConfig.thinkingConfig = { thinkingLevel: opts.reasoning === "high" ? "high" : "low" } : req.generationConfig.thinkingConfig = { thinkingBudget: opts.reasoning === "high" ? 8192 : 512 }), req;
  }
  function Emitter(onEvent, model) {
    var index = -1, open = null, started = !1;
    function start() {
      started || (started = !0, onEvent({ type: "message_start", message: { model, usage: { input_tokens: 0, output_tokens: 0 } } }));
    }
    function close() {
      open && (onEvent({ type: "content_block_stop", index }), open = null);
    }
    return {
      started: function() {
        return started;
      },
      text: function(t) {
        t && (start(), (!open || open.type !== "text") && (close(), index++, open = { type: "text" }, onEvent({ type: "content_block_start", index, content_block: { type: "text", text: "" } })), onEvent({ type: "content_block_delta", index, delta: { type: "text_delta", text: t } }));
      },
      tool: function(id, name, args, sig) {
        start(), close(), index++;
        var block = { type: "tool_use", id, name, input: {} };
        sig && (block._sig = sig), onEvent({ type: "content_block_start", index, content_block: block }), onEvent({ type: "content_block_delta", index, delta: { type: "input_json_delta", partial_json: typeof args == "string" ? args : JSON.stringify(args || {}) } }), onEvent({ type: "content_block_stop", index });
      },
      thinking: function() {
        start();
      },
      finish: function(stop, usage) {
        start(), close(), onEvent({ type: "message_delta", delta: { stop_reason: stop }, usage: usage || {} }), onEvent({ type: "message_stop" });
      }
    };
  }
  function uid() {
    return "toolu_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }
  async function readSSE(res, onData, signal) {
    for (var reader = res.body.getReader(), dec = new TextDecoder(), buf = ""; ; ) {
      if (signal && signal.aborted) {
        try {
          reader.cancel();
        } catch {
        }
        throw abortError();
      }
      var r = await reader.read();
      if (r.done) break;
      buf += dec.decode(r.value, { stream: !0 });
      for (var i; (i = buf.search(/\r?\n\r?\n/)) >= 0; ) {
        var chunk = buf.slice(0, i);
        buf = buf.slice(i).replace(/^\r?\n\r?\n/, "");
        var data = chunk.split(/\r?\n/).filter(function(l) {
          return l.indexOf("data:") === 0;
        }).map(function(l) {
          return l.slice(5).trim();
        }).join(`
`);
        if (data && data !== "[DONE]")
          try {
            onData(JSON.parse(data));
          } catch {
          }
      }
    }
    var tail = buf.split(/\r?\n/).filter(function(l) {
      return l.indexOf("data:") === 0;
    }).map(function(l) {
      return l.slice(5).trim();
    }).join("");
    if (tail && tail !== "[DONE]")
      try {
        onData(JSON.parse(tail));
      } catch {
      }
  }
  function abortError() {
    var e = new Error("aborted");
    return e.name = "AbortError", e;
  }
  function openaiConsumer(em) {
    var calls = {}, finish = "", usage = null;
    return {
      chunk: function(j) {
        if (j.usage && (usage = { input_tokens: j.usage.prompt_tokens || 0, output_tokens: j.usage.completion_tokens || 0 }), j.error) throw httpError(j.error.code || 500, j);
        var ch = (j.choices || [])[0];
        if (ch) {
          var d = ch.delta || ch.message || {};
          (d.reasoning || d.reasoning_content) && em.thinking(), d.content && em.text(typeof d.content == "string" ? d.content : d.content.map(function(x) {
            return x.text || "";
          }).join("")), (d.tool_calls || []).forEach(function(tc, k) {
            var key = tc.index != null ? tc.index : k, c = calls[key] || (calls[key] = { id: "", name: "", args: "" });
            tc.id && (c.id = tc.id), tc.function && tc.function.name && (c.name += tc.function.name), tc.function && tc.function.arguments && (c.args += typeof tc.function.arguments == "string" ? tc.function.arguments : JSON.stringify(tc.function.arguments));
          }), ch.finish_reason && (finish = ch.finish_reason);
        }
      },
      end: function() {
        var keys = Object.keys(calls);
        keys.forEach(function(k) {
          var c = calls[k];
          c.name && em.tool(c.id || uid(), c.name, c.args || "{}");
        });
        var stop = keys.length ? "tool_use" : finish === "length" ? "max_tokens" : "end_turn";
        em.finish(stop, usage);
      }
    };
  }
  function geminiConsumer(em) {
    var hadCall = !1, finish = "", usage = null;
    return {
      chunk: function(j) {
        if (j.error) throw httpError(j.error.code || 500, j);
        j.usageMetadata && (usage = { input_tokens: j.usageMetadata.promptTokenCount || 0, output_tokens: (j.usageMetadata.candidatesTokenCount || 0) + (j.usageMetadata.thoughtsTokenCount || 0) });
        var cand = (j.candidates || [])[0];
        if (!cand) {
          j.promptFeedback && j.promptFeedback.blockReason && em.text("(Gemini blocked this request: " + j.promptFeedback.blockReason + ")");
          return;
        }
        (cand.content && cand.content.parts || []).forEach(function(p) {
          if (p.thought) {
            em.thinking();
            return;
          }
          p.functionCall ? (hadCall = !0, em.tool(uid(), p.functionCall.name, p.functionCall.args || {}, p.thoughtSignature)) : p.text && em.text(p.text);
        }), cand.finishReason && (finish = cand.finishReason);
      },
      end: function() {
        em.finish(hadCall ? "tool_use" : finish === "MAX_TOKENS" ? "max_tokens" : "end_turn", usage);
      }
    };
  }
  async function streamFree(opts) {
    var pm = parseModel(opts.model), P = PROVIDERS[pm.provider], em = Emitter(opts.onEvent, opts.model), entry = opts.entry || {}, url, headers = { "Content-Type": "application/json" }, req, consumer;
    if (P.kind === "gemini")
      url = P.base + "/models/" + encodeURIComponent(pm.id) + ":streamGenerateContent?alt=sse", headers["x-goog-api-key"] = opts.key, req = toGemini(opts.body, { id: pm.id, reasoning: opts.reasoning }), consumer = geminiConsumer(em);
    else {
      url = P.base + "/chat/completions", headers.Authorization = "Bearer " + opts.key, pm.provider === "openrouter" && (headers["HTTP-Referer"] = "https://vesper.local", headers["X-Title"] = "VESPER");
      var reasoning = opts.reasoning && /gpt-oss|qwen3|magistral|deepseek-r|kimi/.test(pm.id) ? opts.reasoning : "";
      req = toOpenAI(opts.body, { id: pm.id, provider: pm.provider, vision: entry.vision !== !1, tools: entry.tools !== !1, reasoning, stream: !0, compact: pm.provider === "groq" || pm.provider === "cerebras", maxOut: pm.provider === "groq" || pm.provider === "cerebras" ? 8192 : 16384 }), consumer = openaiConsumer(em);
    }
    var res;
    try {
      res = await opts.http(url, { method: "POST", headers, body: JSON.stringify(req), signal: opts.signal, stream: !0 });
    } catch {
      return opts.signal && opts.signal.aborted ? { ok: !1, aborted: !0 } : { ok: !1, network: !0 };
    }
    var status = res.status;
    if (status < 200 || status >= 300) {
      var body = res.text !== void 0 && typeof res.text != "function" ? res.text : await res.text().catch(function() {
        return "";
      });
      return { ok: !1, status, body };
    }
    try {
      if (res.body && res.body.getReader) await readSSE(res, consumer.chunk, opts.signal);
      else {
        var raw = typeof res.text == "string" ? res.text : await res.text();
        /^\s*data:/m.test(raw) ? raw.split(/\r?\n\r?\n/).forEach(function(c) {
          var d = c.replace(/^data:\s*/gm, "").trim();
          if (d && d !== "[DONE]")
            try {
              consumer.chunk(JSON.parse(d));
            } catch {
            }
        }) : consumer.chunk(JSON.parse(raw));
      }
      return consumer.end(), { ok: !0 };
    } catch (e) {
      return e && e.name === "AbortError" ? { ok: !1, aborted: !0 } : e && e.status ? { ok: !1, status: e.status, body: JSON.stringify({ error: { message: e.message } }) } : em.started() ? (opts.onEvent({ type: "error", error: { type: "stream_error", message: (P.name || "The model") + " stopped with an error." } }), { ok: !0 }) : { ok: !1, network: !0 };
    }
  }
  function retryable(res) {
    if (!res || res.ok || res.aborted) return !1;
    if (res.network) return !0;
    var s = res.status, b = String(res.body || "");
    return s === 429 || s === 408 || s >= 500 || s === 404 || s === 403 || s === 401 || s === 413 || s === 400 && /quota|limit|not (found|supported)|unsupported|does not support|tool|image|context|too long|exceed|model/i.test(b);
  }
  function why(res) {
    return res.network ? "unreachable" : res.status === 429 ? /quota|limit: 0|exhausted|per day|daily/i.test(res.body || "") ? "free quota used up" : "busy" : res.status === 401 || res.status === 403 ? "key refused" : res.status === 404 ? "model not available" : res.status === 413 || /context|too long|exceed/i.test(res.body || "") ? "too large" : res.status >= 500 ? "server error" : "cannot do this";
  }
  function makeTransport(cfg) {
    return async function(body, onEvent, signal) {
      var first = body.model, list = [first].concat(cfg.chain && cfg.chain(body) || []).filter(function(m, i2, a) {
        return m && a.indexOf(m) === i2;
      });
      list = list.filter(function(m) {
        return !resting(m);
      }).concat(list.filter(resting));
      for (var last = { ok: !1, status: 400, body: JSON.stringify({ error: { message: "No AI model is connected. Add a free Gemini or Groq key (or a Claude key) in Settings." } }) }, i = 0; i < list.length; i++) {
        var model = list[i], pm = parseModel(model), sent = !1, relay = function(ev) {
          sent = !0, onEvent(ev);
        }, b = Object.assign({}, body, { model: pm.provider === "anthropic" ? pm.id : model }), res;
        if (pm.provider === "anthropic") {
          if (!cfg.key("anthropic")) continue;
          res = await cfg.anthropic(stripPrivate(b), relay, signal);
        } else {
          var key = cfg.key(pm.provider);
          if (!key) continue;
          res = await streamFree({ model, key, body: b, onEvent: relay, signal, http: cfg.http, entry: cfg.entry ? cfg.entry(model) : null, reasoning: body.thinking ? "high" : body._reasoning || "" });
        }
        if (res.ok || res.aborted || sent || !retryable(res)) return res;
        var reason = why(res);
        rest(model, reason === "free quota used up" || reason === "model not available" || reason === "key refused" ? 6 * 3600 * 1e3 : reason === "too large" ? 10 * 60 * 1e3 : reason === "cannot do this" ? 0 : 60 * 1e3), cfg.onSwitch && list[i + 1] && cfg.onSwitch(model, list[i + 1], reason), last = res;
      }
      return last;
    };
  }
  function stripPrivate(body) {
    if (!body.messages) return body;
    var b = Object.assign({}, body);
    return Object.keys(b).forEach(function(k) {
      k.charAt(0) === "_" && delete b[k];
    }), b.messages = body.messages.map(function(m) {
      return Array.isArray(m.content) ? Object.assign({}, m, { content: m.content.map(function(c) {
        if (c && c._sig) {
          var x = Object.assign({}, c);
          return delete x._sig, x;
        }
        return c;
      }) }) : m;
    }), b;
  }
  function searchUrls(q) {
    var e = encodeURIComponent(String(q || "").slice(0, 300));
    return ["https://html.duckduckgo.com/html/?q=" + e, "https://www.bing.com/search?setlang=en&q=" + e];
  }
  function decode(t) {
    return String(t || "").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&#x27;|&apos;/g, "'").replace(/&#(\d+);/g, function(m, n) {
      return String.fromCharCode(+n);
    }).replace(/&#x([0-9a-f]+);/gi, function(m, n) {
      return String.fromCharCode(parseInt(n, 16));
    }).replace(/\s+/g, " ").trim();
  }
  function parseSearch(html) {
    var out = [], m;
    html = String(html || "");
    for (var ddg = /<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>([\s\S]*?)(?=<a[^>]+class="result__a"|$)/g; (m = ddg.exec(html)) && out.length < 8; ) {
      var href = m[1].replace(/&amp;/g, "&"), u = /[?&]uddg=([^&]+)/.exec(href), url = u ? decodeURIComponent(u[1]) : href.replace(/^\/\//, "https://");
      if (!/duckduckgo\.com\/y\.js|ad_provider|ad_domain/.test(href)) {
        var sn = /class="result__snippet"[^>]*>([\s\S]*?)<\/a>/.exec(m[3]);
        out.push({ title: decode(m[2]), url, snippet: sn ? decode(sn[1]) : "" });
      }
    }
    if (out.length) return out;
    for (var bing = /<li class="b_algo"[\s\S]*?<h2[^>]*>\s*<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>([\s\S]*?)<\/li>/g; (m = bing.exec(html)) && out.length < 8; ) {
      var p = /<p[^>]*>([\s\S]*?)<\/p>/.exec(m[3]);
      out.push({ title: decode(m[2]), url: m[1].replace(/&amp;/g, "&"), snippet: p ? decode(p[1]) : "" });
    }
    return out;
  }
  function searchText(q, results) {
    return results.length ? 'Web results for "' + q + `":
` + results.map(function(r, i) {
      return i + 1 + ". " + r.title + `
   ` + r.url + (r.snippet ? `
   ` + r.snippet : "");
    }).join(`
`) + `
Read a page with web_fetch when the snippets are not enough. Mention the source sites in your answer.` : 'No results for "' + q + '". Try other words, or answer from what you know and say so.';
  }
  function pageText(html, url, max) {
    html = String(html || "");
    var title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html), body = html.replace(/<(head|script|style|noscript|svg|nav|footer|header|form|iframe)[\s\S]*?<\/\1>/gi, " ").replace(/<!--[\s\S]*?-->/g, " ").replace(/<\/(p|div|li|h[1-6]|tr|section|article|br)>|<br\s*\/?>/gi, `
`).replace(/<h([1-6])[^>]*>/gi, function(m, n) {
      return `
` + "#".repeat(+n) + " ";
    }).replace(/<li[^>]*>/gi, `
- `), text = body.split(`
`).map(decode).filter(Boolean).join(`
`).replace(/\n{3,}/g, `

`);
    return max = max || 24e3, (title ? "# " + decode(title[1]) + `
` : "") + "Source: " + url + `

` + (text.length > max ? text.slice(0, max) + `
\u2026(page cut off)` : text);
  }
  function publicUrl(u) {
    try {
      var x = new URL(u);
      if (!/^https?:$/.test(x.protocol)) return !1;
      var h = x.hostname.toLowerCase();
      if (h === "localhost" || /\.local$|\.internal$|\.lan$/.test(h) || h.indexOf(":") >= 0 || h === "[::1]") return !1;
      if (/^(\d+\.){3}\d+$/.test(h)) {
        var p = h.split(".").map(Number);
        if (p[0] === 10 || p[0] === 127 || p[0] === 0 || p[0] === 169 && p[1] === 254 || p[0] === 172 && p[1] >= 16 && p[1] < 32 || p[0] === 192 && p[1] === 168 || p[0] === 100 && p[1] >= 64 && p[1] < 128) return !1;
      }
      return !0;
    } catch {
      return !1;
    }
  }
  function label(model) {
    var pm = parseModel(model);
    if (pm.provider === "anthropic") return { "claude-haiku-5-5": "Claude Haiku", "claude-sonnet-5-5": "Claude Sonnet", "claude-opus-5-5": "Claude Opus" }[pm.id] || pm.id;
    var id = pm.id.replace(/^models\//, "").replace(/:free$/, "").split("/").pop();
    return (PROVIDERS[pm.provider].name + " \xB7 " + id).replace(/-/g, " ");
  }
  root.RoxyAI = {
    PROVIDERS,
    ORDER,
    HOSTS,
    CLAUDE,
    detectKey,
    parseModel,
    isFree,
    label,
    discover,
    score,
    route,
    roleOf,
    rest,
    resting,
    toOpenAI,
    toGemini,
    functionTools,
    searchUrls,
    parseSearch,
    searchText,
    pageText,
    publicUrl,
    streamFree,
    makeTransport,
    retryable,
    stripPrivate,
    _test: { candidates, rank, cooldown }
  };
})(typeof window < "u" ? window : globalThis);
