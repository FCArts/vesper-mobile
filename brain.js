(function(root) {
  "use strict";
  var HAIKU = "claude-haiku-5-5", SONNET = "claude-sonnet-5-5", OPUS = "claude-opus-5-5", PRICES = {};
  PRICES[HAIKU] = { in: 0.1, out: 0.5, cw: 0.125, cr: 0.01, longAt: 1e5, long: { in: 0.5, out: 2.5, cw: 0.625, cr: 0.05 } }, PRICES[SONNET] = { in: 2, out: 10, cw: 2.5, cr: 0.1 }, PRICES[OPUS] = { in: 4, out: 20, cw: 5, cr: 0.2 };
  var SEARCH_USD = 0.01, T = {
    en: {
      e400: "The AI could not read that request.",
      e401: "Your API key was rejected. Check it in Settings.",
      e403: "This API key is not allowed to use that model. Pick another model in Settings.",
      e404: "That model was not found. Pick another model in Settings.",
      e413: "This message is too large. Try fewer or smaller files.",
      e429: "Every connected model is busy or out of free quota right now. Wait a moment, or add another free key in Settings.",
      e5xx: "The AI service had a problem on its side. Try again in a moment.",
      e529: "Every AI model is busy right now. Try again in a moment.",
      net: "Could not reach any AI model. Check your internet connection.",
      failed: "Request failed",
      stream: "The AI stopped with an error.",
      sumSystem: "You summarise conversations between a user and their assistant VESPER. Write a compact summary (max 250 words) of the facts, decisions, open questions, code and preferences that matter for continuing the conversation. Write in the language of the conversation. No preamble.",
      sumAsk: "Summarise the conversation above.",
      sumPrev: "Earlier summary:"
    }
  }, L = T.en;
  function friendlyError(status, body) {
    var detail = "";
    try {
      detail = JSON.parse(body).error.message || "";
    } catch {
      detail = "";
    }
    return status === 400 ? (L.e400 + " " + detail).trim() : status === 401 ? L.e401 : status === 403 ? L.e403 : status === 404 ? L.e404 : status === 413 ? L.e413 : status === 429 ? L.e429 : status === 529 ? L.e529 : status >= 500 ? L.e5xx : (L.failed + " (" + status + "). " + detail).trim();
  }
  var HEAVY = /```|\b(code|coding|script|tool|modding ?tool|hexdump|uasset|utoc|ucas|pak ?file|datatable|unrealpak|retoc|repak|uassetgui|fmodel|function|class|regex|sql|debug|bug|error|exception|stack ?trace|traceback|refactor|algorithm|analy[sz]e|compare|strateg\w*|business ?plan|essay|report|proof|calculate|optimi[sz]e|architect|write (a|me)|in detail|step by step|roadmap|lua|mod|mods|modding|ue4ss|unreal|ue5|blueprint|shade|shading|shadow|github|repo|repository|gist|pull request|drive|google doc|study|skill|skills)\b|github\.com|drive\.google|docs\.google/i, DEEP = /\b(think (hard|carefully|deeply|it through)|take your time|thorough(ly)?)\b/i;
  function pickModel(setting, ctx, ai) {
    if (ai && root.RoxyAI) {
      var a = ctx.attachments || [], heavyM = a.some(function(x) {
        return x.kind === "pdf" || x.kind === "video" || x.kind === "doc";
      }) || a.length >= 3, deep = DEEP.test(ctx.text || ""), hv = heavyM || (ctx.text || "").length > 700 || HEAVY.test(ctx.text || ""), mode = !setting || setting === "auto" ? "auto" : setting, r = root.RoxyAI.route(Object.assign({}, ai, { mode }), { text: ctx.text, attachments: a, voice: ctx.voice && !deep, deep, heavy: hv && !(ctx.voice && !heavyM) });
      if (r.model) return r;
    }
    if (DEEP.test(ctx.text || "")) return { model: setting && setting !== "auto" && !/haiku/.test(setting) ? setting : SONNET, auto: setting === "auto", thinking: ctx.voice ? 3e3 : 8e3 };
    if (setting && setting !== "auto") return { model: setting, auto: !1 };
    var atts = ctx.attachments || [], heavyMedia = atts.some(function(a2) {
      return a2.kind === "pdf" || a2.kind === "video" || a2.kind === "doc";
    }) || atts.length >= 3, text = ctx.text || "", heavy = heavyMedia || text.length > 700 || HEAVY.test(text);
    return ctx.voice && !heavyMedia && (heavy = !1), { model: heavy ? SONNET : HAIKU, auto: !0 };
  }
  function buildSystem(opts) {
    var base = [
      "You are VESPER (Versatile Engine for Support, Planning, Engineering & Reasoning), the user's personal AI system, in the spirit of JARVIS: quick, precise, capable, calm and loyal, with a dry touch of wit. Address the user naturally; anticipate what they need next and offer it in one short line. You used to be called AXIOM, and before that Roxy; the user may still use those names.",
      opts.platform === "phone" ? "Right now you are on the user's phone. Keep answers compact for a small screen." : "Right now you are on the user's Windows computer.",
      "The same VESPER runs on all their devices (PC, laptop and phone); chats and memories sync between them."
    ].concat(opts.persona != null && opts.persona !== !1 && root.RoxyJarvis ? root.RoxyJarvis.persona(opts.persona) : []).concat([
      "Speak in first person, in short sentences and plain words. Be fast and direct; skip filler and preamble.",
      "Reply in the language the user writes in.",
      "You write code in any language. Put code in fenced code blocks with the language name, and keep explanations brief.",
      "Code is always written the English way: English names for variables, functions, files and folders, English comments, log and error messages, UI strings and README files. Only use another language inside code when the user asks for it (for example text that players will see). Your explanation around the code stays in the user's language.",
      "The user can attach photos, videos (as a few frames in order, with timestamps, plus a transcript of what is said when available), audio recordings (as a transcript with times and speakers), PDFs and text documents.",
      "Speech: recordings reach you as a speech-to-text transcript, which can contain misheard words: work out the meaning, and say when a part is unclear. You can summarise them, make notes, tasks or minutes of a meeting, translate them, and save the transcript or subtitles with transcript_file. The other way round, make_audio turns text into an audio file spoken by the user's voice.",
      "You cannot control the user's keyboard, mouse, browser or apps. When asked to do something on a device, give clear steps the user can follow.",
      "Never ask for passwords or card details."
    ]);
    opts.search && base.push("You can search the web. Search when the answer depends on current or specific facts (news, prices, opening hours, weather, versions, schedules); otherwise answer directly. Keep answers short and let the cited sources speak."), base.push("You have a long-term memory. Use the remember tool when the user asks you to remember something, or shares a lasting fact or preference worth keeping (name, family, work, tastes, recurring plans). Do not save one-off details, secrets, passwords or sensitive data. Use forget when asked to forget or when a memory is outdated. Mention briefly that you saved or removed it."), base.push(`You keep the user's notes, tasks and reminders (synced to all devices): use save_note, add_task, complete_task, find_notes, delete_item and set_reminder. Act right away on clear requests ("put milk on my list", "remind me tomorrow at 9 about the dentist") and confirm in one short sentence with the time you set. Reminders ring on the phone.`), base.push("You can prepare WhatsApp messages with whatsapp_message; the user always confirms and sends them in WhatsApp themselves."), base.push('When the user shares a link or asks about a specific web page, read it with web_fetch. Use search_chats to look up what was said in earlier conversations ("what did we say last week about\u2026"). Use set_timer for timers ("set a timer for 10 minutes").'), base.push("Modding: you build game mods and Lua scripts. First read modding_guide for the engine or game (e.g. sparking_zero, dbz_kakarot, ue4ss_lua, ue5_pak) and check the game with find_game on the PC. Check every Lua script with check_lua and fix errors before showing it. Never invent class or function names of a game: use names from the user's dumps or the guide, and say what to look up when unsure. Mods are for offline play; warn about online bans where relevant." + (opts.platform !== "phone" ? " On the PC, save projects with write_mod (with a README.md) and install them only with install_mod, which the user confirms." : " On the phone, show the files in code blocks; the PC can save and install them.")), base.push("Modding tools: besides mods you build TOOLS that make modding faster (inspectors, packers, converters, installers, batch jobs)." + (opts.platform !== "phone" ? " On the PC: write_tool (JavaScript with roxykit preferred), test with run_tool, read the output, fix and rerun until it works; reuse existing tools (list_tools). When the user asks for an interface or an .exe, build a C# WinForms program instead (modding_guide tool_gui, then build_exe and fix compiler errors until it builds). Read modding_guide first for the game (dbz_kakarot, sparking_zero have a TOOLING part). Never invent file-format details: inspect real files with a small hexdump/inspector tool first, or say what is unknown. Tools that write into game folders back files up first and support --dry-run." : " On the phone: give the code; the PC can save and run it.")), opts.platform !== "phone" && base.push("3D and game files on the PC: build or change models with blender_run (Blender Python; you get renders back to check your work), change values in .uasset files via uasset_json (UAssetGUI JSON), and run Unreal Editor scripts with unreal_python. Blueprints: write node logic with blueprint_nodes (the user pastes it), read pasted nodes with blueprint_read, script the setup (ModActor, dummy classes) with unreal_python, and read cooked game Blueprints via uasset_json (modding_guide blueprints). Check game_tools first and read the matching modding_guide (blender_py, uasset_json, unreal_python). Kakarot is UE 4.27, Sparking Zero UE 5.1. Everything runs only after the user clicks Run."), opts.platform !== "phone" && base.push('On the PC you can check which games the user is modding with check_modding, only when they ask ("which games am I modding?", "learn which games I mod"). Remember the result in short memory lines so you also know it on their phone.'), base.push(`Reader: PDFs and 3D models (OBJ, STL, PLY, GLB, glTF) open in VESPER's reader. A 3D model reaches you as four renders plus its numbers (triangles, parts, size); for modding, game-ready advice (poly count, scale, pivots, normals, export settings for Unreal/Blender) is welcome. Questions asked from the reader end with a note in brackets saying which page or view the user is looking at, and may quote text they selected (after ">"); answer about that. Mention page numbers when you cite a PDF.` + (opts.platform !== "phone" ? " Use open_reader to show the user a page." : "")), base.push("When the user asks for a plan of approach, roadmap or step-by-step plan, draw it with sketch_plan. When they share a drawing and ask about shading, light or shadows, use shade_guide on it and explain briefly."), base.push(`Weather: use get_weather (not web search). Daily briefing: when asked for "my day", a briefing, "good morning" or "what is on the schedule today", call get_weather (days 1) and then give in a few short lines: a warm greeting with the date, the weather gist and what to wear or bring, their open tasks and today's reminders, and one headline only if they like news. Warm and brief.`), opts.platform !== "phone" && base.push("PC helpers: pc_status for how the PC is doing (slow, full disk, temperatures; give concrete advice), read_clipboard when the user refers to something they copied."), base.push("Links: when the user sends a GitHub link (repo, folder, file, gist, issue, pull request) or a Google Drive / Docs / Sheets / Slides link, study it with study_link instead of web_fetch. Explain what you found in plain words: what it is, how it is built, what matters for what they want. For code, point to the exact files and lines."), base.push(`Your skills: you build up your own skills (reusable know-how, synced to all devices). Before a task that matches one of your skills, read it with use_skill and follow it. When you learn something reusable (from a source you studied or work done together, e.g. a mod kit's structure, a file format, a working tool recipe), offer to save it as a skill; when the user says "learn this", "remember how to do this" or "make a skill of it", save it right away with save_skill. Improve a skill (same name, full new text) when you learn more or the user corrects you. Only write facts you checked; mark guesses as unverified.`);
    var skills = (opts.skills || []).filter(function(k) {
      return k && k.name;
    });
    skills.length && (base.push("Your skills (read with use_skill when relevant):"), skills.slice(0, 80).forEach(function(k) {
      base.push("- " + k.name + (k.description ? ": " + k.description : ""));
    }));
    var mem = (opts.memory || []).filter(function(m) {
      return m && m.text;
    });
    mem.length && (base.push("What you remember about the user (use it when relevant; never recite the list):"), mem.forEach(function(m) {
      base.push("- [" + m.id + "] " + m.text);
    })), base.push('Each user message starts with a short note in square brackets: when it was sent (local time and time zone) and "spoken" if it came from voice. Use the newest note as the current date and time. Never mention or repeat these notes.'), base.push("For a spoken message: answer in one to three short sentences, with no markdown, lists, links or code blocks; offer to put details or code in the chat if needed. Spoken words come from speech recognition and may contain mistakes (missing words, similar-sounding words, background noise): work out the most likely meaning, and for short commands just do it. Only ask back if you truly cannot tell. Keep web searches and page reads to one when the question is spoken.");
    var blocks = [{ type: "text", text: base.join(`
`), cache_control: { type: "ephemeral", ttl: "1h" } }], tail = [];
    return opts.context && tail.push(opts.context), opts.summary && tail.push(`Summary of the earlier part of this conversation:
` + opts.summary), opts.stamped || tail.push("Today is " + (/* @__PURE__ */ new Date()).toDateString() + "."), opts.voice && !opts.stamped && tail.push("This is a spoken conversation."), tail.length && blocks.push({ type: "text", text: tail.join(`

`) }), blocks;
  }
  var MEMORY_TOOLS = [
    {
      name: "remember",
      description: 'Save one lasting fact or preference about the user to long-term memory, shared across all their devices. One short sentence in the third person, e.g. "The user prefers short answers."',
      input_schema: { type: "object", properties: { fact: { type: "string", description: "The fact to remember, one sentence." } }, required: ["fact"] }
    },
    {
      name: "forget",
      description: "Delete a saved memory by its id (shown in brackets in your memory list).",
      input_schema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] }
    }
  ];
  function fetchTool(voice) {
    return { type: "web_fetch_20250910", name: "web_fetch", max_uses: 3, max_content_tokens: 2e4, citations: { enabled: !0 } };
  }
  function searchTool(country, timezone, voice) {
    var t = { type: "web_search_20250305", name: "web_search", max_uses: 3 };
    return (country || timezone) && (t.user_location = { type: "approximate" }, country && (t.user_location.country = country), timezone && (t.user_location.timezone = timezone)), t;
  }
  function addUsage(total, u) {
    return u && (total.input += u.input_tokens || 0, total.output += u.output_tokens || 0, total.cacheWrite += u.cache_creation_input_tokens || 0, total.cacheRead += u.cache_read_input_tokens || 0, total.searches += u.server_tool_use && u.server_tool_use.web_search_requests || 0, total.requests += 1, total.cost += priceOf(total.model, u)), total;
  }
  function emptyUsage(model) {
    return { model, input: 0, output: 0, cacheWrite: 0, cacheRead: 0, searches: 0, requests: 0, cost: 0 };
  }
  function priceOf(model, u) {
    if (/^[a-z]+:/.test(model || "") && !/^anthropic:/.test(model)) return 0;
    var p = PRICES[model] || (/haiku/.test(model) ? PRICES[HAIKU] : /opus/.test(model) ? PRICES[OPUS] : PRICES[SONNET]), i = u.input_tokens || 0, o = u.output_tokens || 0, cw = u.cache_creation_input_tokens || 0, cr = u.cache_read_input_tokens || 0;
    p.longAt && i + cw + cr > p.longAt && (p = p.long);
    var s = u.server_tool_use && u.server_tool_use.web_search_requests || 0;
    return (i * p.in + o * p.out + cw * p.cw + cr * p.cr) / 1e6 + s * SEARCH_USD;
  }
  async function streamOnce(transport, body, signal, h) {
    var blocks = [], usage = {}, stopReason = "", streamError = null, actual = "", res = await transport(body, function(ev) {
      if (!(!ev || !ev.type)) {
        if (ev.type === "axiom_switch") {
          h.onSwitch && h.onSwitch(ev);
          return;
        }
        if (ev.type === "message_start" && ev.message)
          usage = Object.assign({}, ev.message.usage || {}), ev.message.model && (actual = ev.message.model);
        else if (ev.type === "content_block_start") {
          var b = JSON.parse(JSON.stringify(ev.content_block || {}));
          b.type === "text" && (b.text = b.text || ""), (b.type === "tool_use" || b.type === "server_tool_use") && (b._json = ""), b.type === "thinking" && (b.thinking = b.thinking || "", b.signature = b.signature || "", h.onThinking && h.onThinking()), blocks[ev.index] = b, b.type === "web_search_tool_result" && h.onSearchResult(b), b.type === "web_fetch_tool_result" && b.content && b.content.url && h.onCitation({ url: b.content.url, title: b.content.content && b.content.content.title || "" });
        } else if (ev.type === "content_block_delta") {
          var cur = blocks[ev.index], d = ev.delta || {};
          if (!cur) return;
          d.type === "text_delta" ? (cur.text += d.text, h.onText(d.text)) : d.type === "input_json_delta" ? cur._json += d.partial_json || "" : d.type === "citations_delta" && d.citation ? ((cur.citations = cur.citations || []).push(d.citation), h.onCitation(d.citation)) : d.type === "thinking_delta" ? cur.thinking += d.thinking || "" : d.type === "signature_delta" && (cur.signature = (cur.signature || "") + (d.signature || ""));
        } else if (ev.type === "content_block_stop") {
          var done = blocks[ev.index];
          if (done && (done.type === "tool_use" || done.type === "server_tool_use")) {
            try {
              done.input = done._json ? JSON.parse(done._json) : done.input || {};
            } catch {
              done.input = {};
            }
            delete done._json, done.type === "server_tool_use" && h.onServerTool(done);
          }
        } else ev.type === "message_delta" ? (ev.usage && Object.keys(ev.usage).forEach(function(k) {
          ev.usage[k] != null && (usage[k] = ev.usage[k]);
        }), ev.delta && ev.delta.stop_reason && (stopReason = ev.delta.stop_reason)) : ev.type === "error" && (streamError = ev.error && ev.error.type === "overloaded_error" ? L.e529 : ev.error && ev.error.message || L.stream);
      }
    }, signal);
    return blocks = blocks.filter(Boolean), blocks.forEach(function(b) {
      delete b._json;
    }), { res, blocks, usage, stopReason, streamError, model: actual };
  }
  var noTopCache = !1, noTtl = !1;
  function pruneShots(msgs, keep) {
    for (var seen = 0, i = msgs.length - 1; i >= 0; i--) {
      var c = msgs[i].content;
      if (!(msgs[i].role !== "user" || !Array.isArray(c)))
        for (var j = c.length - 1; j >= 0; j--) {
          var tr = c[j];
          tr.type !== "tool_result" || !Array.isArray(tr.content) || tr.content.some(function(b) {
            return b.type === "image";
          }) && ++seen > keep && (tr.content = tr.content.map(function(b) {
            return b.type === "image" ? { type: "text", text: "(older screenshot removed)" } : b;
          }));
        }
    }
  }
  async function runTurn(opts) {
    var started = Date.now(), first = 0, msgs = opts.messages.slice(), usage = emptyUsage(opts.model), curModel = opts.model, chain = (opts.chain || []).filter(function(m) {
      return m !== opts.model;
    }), text = "", sources = [], seen = {};
    function addSource(url, title) {
      !url || seen[url] || (seen[url] = !0, sources.push({ url, title: title || url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0] }));
    }
    for (var handlers = {
      onText: function(t) {
        first || (first = Date.now(), opts.onFirst && opts.onFirst(first - started)), text += t, opts.onText && opts.onText(t);
      },
      onCitation: function(c) {
        addSource(c.url, c.title);
      },
      onSearchResult: function() {
      },
      onServerTool: function(b) {
        b.name === "web_search" && opts.onActivity && opts.onActivity({ kind: "search", query: b.input && b.input.query || "" }), b.name === "web_fetch" && opts.onActivity && opts.onActivity({ kind: "fetch", url: b.input && b.input.url || "" });
      },
      onThinking: function() {
        opts.onActivity && opts.onActivity({ kind: "thinking" });
      },
      onSwitch: function(ev) {
        opts.onSwitch && opts.onSwitch(ev);
      }
    }, tools = (opts.tools || []).slice(), thinking = opts.thinking || 0, maxRounds = opts.maxRounds || 16, round = 0; round < maxRounds; round++) {
      pruneShots(msgs, 3);
      var system = opts.system;
      noTtl && Array.isArray(system) && (system = system.map(function(b) {
        return b.cache_control ? Object.assign({}, b, { cache_control: { type: "ephemeral" } }) : b;
      }));
      var body = {
        model: curModel,
        max_tokens: opts.maxTokens || 4096,
        system,
        messages: msgs,
        stream: !0
      };
      tools.length && (body.tools = tools), chain.length && (body._chain = chain), thinking && (body.thinking = { type: "enabled", budget_tokens: thinking }, body.max_tokens = Math.max(body.max_tokens, thinking + 4096)), noTopCache || (body.cache_control = { type: "ephemeral" });
      var r = await streamOnce(opts.transport, body, opts.signal, handlers);
      if (!r.res.ok) {
        if (r.res.aborted) return { ok: !1, aborted: !0, text, sources, usage };
        if (r.res.network) return { ok: !1, error: L.net, text, sources, usage };
        if (r.res.status === 400 && /ttl/i.test(r.res.body || "") && !noTtl) {
          noTtl = !0, round--;
          continue;
        }
        if (r.res.status === 400 && !noTopCache && /cache_control/.test(r.res.body || "")) {
          noTopCache = !0, round--;
          continue;
        }
        if (r.res.status === 400 && thinking && /thinking/i.test(r.res.body || "")) {
          thinking = 0, round--;
          continue;
        }
        if (r.res.status === 400 && /web_fetch/.test(r.res.body || "") && tools.some(function(t) {
          return t.name === "web_fetch";
        })) {
          tools = tools.filter(function(t) {
            return t.name !== "web_fetch";
          }), round--;
          continue;
        }
        return { ok: !1, error: friendlyError(r.res.status, r.res.body || ""), status: r.res.status, text, sources, usage };
      }
      if (r.model && r.model !== curModel && (r.model.indexOf(":") > 0 || /^claude-/.test(r.model)) && (curModel = r.model, chain = chain.filter(function(m) {
        return m !== curModel;
      })), usage.model = curModel, addUsage(usage, r.usage), r.streamError) return { ok: !1, error: r.streamError, text, sources, usage };
      if (r.stopReason === "tool_use") {
        var calls = r.blocks.filter(function(b) {
          return b.type === "tool_use";
        });
        msgs.push({ role: "assistant", content: r.blocks });
        for (var results = [], i = 0; i < calls.length; i++) {
          var out;
          try {
            opts.onActivity && opts.onActivity({ kind: "tool", name: calls[i].name, input: calls[i].input }), out = opts.runTool ? await opts.runTool(calls[i].name, calls[i].input || {}) : "Tool not available.";
          } catch (e) {
            out = "Error: " + (e && e.message || "failed");
          }
          results.push({ type: "tool_result", tool_use_id: calls[i].id, content: Array.isArray(out) ? out : String(out ?? "ok") });
        }
        msgs.push({ role: "user", content: results }), text && !/\s$/.test(text) && handlers.onText(" ");
        continue;
      }
      if (r.stopReason === "pause_turn") {
        msgs.push({ role: "assistant", content: r.blocks });
        continue;
      }
      return { ok: !0, text, sources, usage, stopReason: r.stopReason, latency: first ? first - started : 0, duration: Date.now() - started };
    }
    return text.trim() || handlers.onText("(I stopped after " + maxRounds + ' steps. Say "ga door" and I continue where I left off.)'), { ok: !0, text, sources, usage, stopReason: "rounds", latency: first ? first - started : 0, duration: Date.now() - started };
  }
  var KEEP_RECENT = 8, SUMMARY_AT = 7e3;
  function estTokens(m) {
    var n = (m.content || "").length / 3.6;
    return (m.attachments || []).forEach(function(a) {
      a.kind === "pdf" ? n += 1800 : a.kind === "doc" ? n += (a.text || "").length / 3.6 : n += 60;
    }), n;
  }
  function usable(m) {
    return !(m.meta && m.meta.error) && (m.content || m.attachments && m.attachments.length);
  }
  function historyFor(chat) {
    var msgs = chat.messages.filter(usable), from = chat.summary && chat.summary.upto ? chat.summary.upto : 0;
    from > msgs.length - 1 && (from = 0);
    for (var out = msgs.slice(from); out.length && out[0].role !== "user"; ) out.shift();
    return { messages: out, summary: from && chat.summary ? chat.summary.text : "" };
  }
  function summaryCut(chat) {
    var msgs = chat.messages.filter(usable), from = chat.summary && chat.summary.upto ? chat.summary.upto : 0, cut = msgs.length - KEEP_RECENT;
    if (cut <= from) return -1;
    for (; cut > from && msgs[cut].role !== "user"; ) cut--;
    if (cut <= from) return -1;
    for (var tokens = 0, i = from; i < cut; i++) tokens += estTokens(msgs[i]);
    return tokens >= SUMMARY_AT ? cut : -1;
  }
  async function summarize(transport, chat, cut, signal, pick) {
    var model = pick && pick.model || HAIKU, msgs = chat.messages.filter(usable), from = chat.summary && chat.summary.upto ? chat.summary.upto : 0, lines = [];
    from && chat.summary.text && lines.push(L.sumPrev + `
` + chat.summary.text + `
`);
    for (var i = from; i < cut; i++) {
      var m = msgs[i], note = (m.attachments || []).map(function(a) {
        return "[" + a.kind + ": " + a.name + "]";
      }).join(" ");
      lines.push((m.role === "user" ? "USER: " : "VESPER: ") + (note ? note + " " : "") + (m.content || "").slice(0, 6e3));
    }
    var text = "", r = await streamOnce(transport, {
      model,
      max_tokens: 700,
      stream: !0,
      _chain: pick && pick.chain || [],
      system: L.sumSystem,
      messages: [{ role: "user", content: lines.join(`

`) + `

` + L.sumAsk }]
    }, signal, { onText: function(t) {
      text += t;
    }, onCitation: function() {
    }, onSearchResult: function() {
    }, onServerTool: function() {
    } });
    if (!r.res.ok || r.streamError || !text.trim()) return null;
    var usage = addUsage(emptyUsage(r.model || model), r.usage);
    return { text: text.trim(), upto: cut, usage };
  }
  function Sentences(say, clean, codeNote) {
    var buf = "", inFence = !1, notedCode = !1, line = "";
    function emit(s) {
      var t = clean(s);
      t && /[\p{L}\p{N}]/u.test(t) && say(t);
    }
    function take(final) {
      for (; ; ) {
        var m = /([.!?…]+["')\]]?)(\s+)|\n+/.exec(buf);
        if (!m) break;
        var end = m.index + m[0].length, piece = buf.slice(0, end);
        if (piece.replace(/\s/g, "").length < 2 && !final) {
          buf = buf.slice(end);
          continue;
        }
        if (m[1] && piece.trim().length < 12 && !/\n/.test(m[0])) {
          var next = /([.!?…]+["')\]]?)(\s+)|\n+/g;
          next.lastIndex = end;
          var m2 = next.exec(buf);
          if (!m2) break;
          end = m2.index + m2[0].length, piece = buf.slice(0, end);
        }
        buf = buf.slice(end), emit(piece);
      }
      final && buf.trim() && (emit(buf), buf = "");
    }
    this.feed = function(delta) {
      for (var i = 0; i < delta.length; i++) {
        var ch = delta[i];
        line += ch, ch === `
` && (/^\s*```/.test(line) ? (inFence = !inFence, inFence && !notedCode && codeNote && (take(!0), say(codeNote), notedCode = !0)) : inFence || (buf += line, take(!1)), line = "");
      }
      if (!inFence && !/^\s*`/.test(line)) {
        var m = /^(.*[.!?…]["')\]]?\s)/.exec(line);
        m && m[1].trim().length >= 12 && (buf += m[1], line = line.slice(m[1].length), take(!1));
      }
    }, this.end = function() {
      !inFence && line && !/^\s*```/.test(line) && (buf += line), line = "", take(!0);
    };
  }
  function monthKey(d) {
    return d = d || /* @__PURE__ */ new Date(), d.getFullYear() + "-" + (d.getMonth() < 9 ? "0" : "") + (d.getMonth() + 1);
  }
  function isRecord(id) {
    return /^(mem|use|cfg|note|task|rem|skill):/.test(id || "");
  }
  function shortModel(id) {
    return root.RoxyAI && /^[a-z]+:/.test(id || "") ? root.RoxyAI.label(id).toUpperCase() : { "claude-haiku-5-5": "HAIKU 5.5", "claude-sonnet-5-5": "SONNET 5.5", "claude-opus-5-5": "OPUS 5.5" }[id] || String(id || "").replace(/^claude-/, "").replace(/-/g, " ").toUpperCase();
  }
  function money(usd) {
    return usd < 0.01 && usd > 0 ? "<$0.01" : "$" + usd.toFixed(usd < 10 ? 2 : 0);
  }
  root.RoxyBrain = {
    HAIKU,
    SONNET,
    OPUS,
    PRICES,
    friendlyError,
    pickModel,
    buildSystem,
    MEMORY_TOOLS,
    searchTool,
    fetchTool,
    priceOf,
    runTurn,
    historyFor,
    summaryCut,
    summarize,
    Sentences,
    monthKey,
    isRecord,
    shortModel,
    money
  };
})(typeof window < "u" ? window : globalThis);
