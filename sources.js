(function(root) {
  "use strict";
  var HOSTS = /^(github\.com|api\.github\.com|raw\.githubusercontent\.com|gist\.github\.com|gist\.githubusercontent\.com|codeload\.github\.com|objects\.githubusercontent\.com|drive\.google\.com|docs\.google\.com|drive\.usercontent\.google\.com|[a-z0-9-]+\.googleusercontent\.com)$/i;
  function allowed(url) {
    try {
      var u = new URL(url);
      return u.protocol === "https:" && HOSTS.test(u.hostname);
    } catch {
      return !1;
    }
  }
  var TEXT_EXT = /\.(txt|md|markdown|rst|adoc|json|jsonc|json5|ya?ml|toml|ini|cfg|conf|xml|csv|tsv|html?|css|scss|less|js|mjs|cjs|jsx|ts|tsx|vue|svelte|lua|luau|py|pyw|rb|php|java|kt|kts|gradle|groovy|scala|cs|csx|csproj|sln|props|targets|fs|vb|c|cc|cpp|cxx|h|hh|hpp|hxx|inl|m|mm|swift|go|rs|zig|nim|dart|r|jl|pl|pm|sh|bash|zsh|fish|ps1|psm1|psd1|bat|cmd|reg|sql|graphql|gql|proto|glsl|hlsl|shader|usf|ush|uplugin|uproject|ini|log|tex|bib|env|editorconfig|gitignore|gitattributes|dockerfile|makefile|cmake|mk|nix|lisp|el|clj|ex|exs|erl|hs|ml|mli|elm|asm|s|v|sv|vhd|tcl|awk|sed|po|pot|properties|plist|svg|ipynb|txt)$/i, TEXT_NAMES = /(^|\/)(readme|license|licence|copying|changelog|changes|authors|contributing|notice|makefile|dockerfile|procfile|gemfile|rakefile|cmakelists\.txt|\.gitignore|\.editorconfig)([^/]*)$/i, SKIP_DIRS = /(^|\/)(node_modules|vendor|dist|build|out|target|\.git|\.github\/ISSUE_TEMPLATE|__pycache__|\.venv|venv|bin|obj|\.idea|\.vs|\.vscode|Binaries|Intermediate|Saved|DerivedDataCache|\.gradle|coverage|third_party|external|deps)\//i, SKIP_FILES = /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|Cargo\.lock|poetry\.lock|composer\.lock|Gemfile\.lock|go\.sum)$|\.min\.(js|css)$|\.map$/i, MANIFEST = /(^|\/)(package\.json|tsconfig\.json|Cargo\.toml|pyproject\.toml|setup\.py|requirements\.txt|go\.mod|pom\.xml|build\.gradle|[^/]+\.csproj|[^/]+\.uplugin|[^/]+\.uproject|mod\.json|mods\.txt|manifest\.json|info\.json|modinfo\.json|[^/]+\.toc|CMakeLists\.txt|Makefile)$/i;
  function b64(bytes) {
    for (var s = "", CH = 32768, i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    return btoa(s);
  }
  function fromB64(str) {
    for (var bin = atob(str || ""), out = new Uint8Array(bin.length), i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function utf8(bytes) {
    try {
      return new TextDecoder("utf-8").decode(bytes);
    } catch {
      return "";
    }
  }
  function looksBinary(bytes) {
    for (var n = Math.min(bytes.length, 4096), bad = 0, i = 0; i < n; i++) {
      var c = bytes[i];
      if (c === 0) return !0;
      (c < 9 || c > 13 && c < 32) && bad++;
    }
    return n > 0 && bad / n > 0.08;
  }
  function size(n) {
    return n < 1024 ? n + " B" : n < 1048576 ? (n / 1024).toFixed(1) + " KB" : (n / 1048576).toFixed(1) + " MB";
  }
  function hex(bytes, n) {
    for (var lines = [], o = 0; o < Math.min(bytes.length, n || 256); o += 16) {
      for (var h = [], a = "", i = o; i < o + 16 && i < bytes.length; i++)
        h.push((bytes[i] < 16 ? "0" : "") + bytes[i].toString(16)), a += bytes[i] >= 32 && bytes[i] < 127 ? String.fromCharCode(bytes[i]) : ".";
      lines.push(("0000" + o.toString(16)).slice(-5) + "  " + h.join(" ") + "  " + a);
    }
    return lines.join(`
`);
  }
  function ext(name) {
    var m = /\.([a-z0-9]+)$/i.exec(name || "");
    return m ? m[1].toLowerCase() : "";
  }
  function isTextName(name) {
    return TEXT_EXT.test(name) || TEXT_NAMES.test(name);
  }
  function lang(name) {
    var e = ext(name), map = { js: "js", mjs: "js", cjs: "js", ts: "ts", tsx: "tsx", jsx: "jsx", py: "python", lua: "lua", cs: "csharp", cpp: "cpp", cc: "cpp", h: "cpp", hpp: "cpp", c: "c", java: "java", kt: "kotlin", json: "json", md: "markdown", yml: "yaml", yaml: "yaml", toml: "toml", ini: "ini", xml: "xml", html: "html", css: "css", sh: "bash", ps1: "powershell", bat: "bat", rs: "rust", go: "go", sql: "sql" };
    return map[e] || "";
  }
  function clip(text, max) {
    return text.length > max ? text.slice(0, max) + `
\u2026 (cut off: ` + (text.length - max) + " more characters; ask for this file alone to read the rest)" : text;
  }
  function fileBlock(path, text, max) {
    return `
### ` + path + "\n```" + lang(path) + `
` + clip(text, max) + "\n```\n";
  }
  async function inflate(bytes) {
    if (typeof DecompressionStream > "u") throw new Error("no DecompressionStream");
    var ds = new DecompressionStream("deflate-raw"), stream = new Blob([bytes]).stream().pipeThrough(ds);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  function unzip(bytes) {
    for (var dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), eocd = -1, i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--)
      if (dv.getUint32(i, !0) === 101010256) {
        eocd = i;
        break;
      }
    if (eocd < 0) throw new Error("not a zip file");
    for (var count = dv.getUint16(eocd + 10, !0), off = dv.getUint32(eocd + 16, !0), out = [], k = 0; k < count && off + 46 <= bytes.length && dv.getUint32(off, !0) === 33639248; k++) {
      var method = dv.getUint16(off + 10, !0), csize = dv.getUint32(off + 20, !0), usize = dv.getUint32(off + 24, !0), nlen = dv.getUint16(off + 28, !0), xlen = dv.getUint16(off + 30, !0), clen = dv.getUint16(off + 32, !0), loc = dv.getUint32(off + 42, !0), name = utf8(bytes.subarray(off + 46, off + 46 + nlen));
      off += 46 + nlen + xlen + clen, !/\/$/.test(name) && out.push(/* @__PURE__ */ function(name2, method2, csize2, usize2, loc2) {
        return { name: name2, size: usize2, read: async function() {
          var ln = dv.getUint16(loc2 + 26, !0), lx = dv.getUint16(loc2 + 28, !0), start = loc2 + 30 + ln + lx, data = bytes.subarray(start, start + csize2);
          if (method2 === 0) return data;
          if (method2 === 8) return inflate(data);
          throw new Error("unsupported zip compression");
        } };
      }(name, method, csize, usize, loc));
    }
    return out;
  }
  function xmlText(xml) {
    return xml.replace(/<w:tab\/>/g, "	").replace(/<\/(w:p|a:p|text:p)>/g, `
`).replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&").replace(/\n{3,}/g, `

`).trim();
  }
  async function zipText(bytes, name, budget) {
    budget = budget || 4e4;
    var entries = unzip(bytes), e = ext(name), out = "";
    if (e === "docx") {
      var doc = entries.find(function(x) {
        return x.name === "word/document.xml";
      });
      return doc ? clip(xmlText(utf8(await doc.read())), budget) : "(no text found)";
    }
    if (e === "pptx") {
      for (var slides = entries.filter(function(x) {
        return /^ppt\/slides\/slide\d+\.xml$/.test(x.name);
      }).sort(function(a, b) {
        return +/\d+/.exec(a.name.slice(16))[0] - +/\d+/.exec(b.name.slice(16))[0];
      }), s = 0; s < slides.length; s++) out += "--- Slide " + (s + 1) + ` ---
` + xmlText(utf8(await slides[s].read())) + `
`;
      return clip(out || "(no text found)", budget);
    }
    if (e === "xlsx") {
      var ss = entries.find(function(x) {
        return x.name === "xl/sharedStrings.xml";
      });
      return ss ? `Text cells of the workbook (no formulas or layout):
` + clip(xmlText(utf8(await ss.read())).replace(/\n/g, " | "), budget) : "(no text cells found)";
    }
    var total = entries.reduce(function(a, x) {
      return a + x.size;
    }, 0);
    out = "Zip with " + entries.length + " files (" + size(total) + ` unpacked):
` + entries.slice(0, 300).map(function(x) {
      return "- " + x.name + " (" + size(x.size) + ")";
    }).join(`
`) + (entries.length > 300 ? `
\u2026 and ` + (entries.length - 300) + " more" : "") + `
`;
    for (var left = budget - out.length, texts = entries.filter(function(x) {
      return isTextName(x.name) && !SKIP_DIRS.test(x.name) && !SKIP_FILES.test(x.name) && x.size < 4e5;
    }).sort(function(a, b) {
      return rank(a.name) - rank(b.name);
    }), t = 0; t < texts.length && left > 800; t++)
      try {
        var data = await texts[t].read();
        if (looksBinary(data)) continue;
        var block = fileBlock(texts[t].name, utf8(data), Math.min(12e3, left - 200));
        out += block, left -= block.length;
      } catch {
      }
    return out;
  }
  function rank(path, query) {
    var depth = (path.match(/\//g) || []).length, r, doc = /\.(md|markdown|rst|txt|adoc)$/i.test(path);
    if (depth === 0 && /^readme/i.test(path) ? r = 0 : doc && /(^|\/)(docs?|documentation|wiki|guides?)\//i.test(path) ? r = 1 + depth : MANIFEST.test(path) && depth === 0 ? r = 2 : depth === 0 && doc || /(^|\/)readme/i.test(path) && depth === 1 ? r = 3 : MANIFEST.test(path) || /(^|\/)readme/i.test(path) ? r = 8 + depth : /^(\.|LICENSE|licence|COPYING)/i.test(path.split("/").pop()) ? r = 9 : r = 5 + depth, query && query.length) {
      var low = path.toLowerCase(), hits = query.filter(function(w) {
        return low.indexOf(w) >= 0;
      }).length;
      hits && (r -= 4 + hits);
    }
    return r;
  }
  function words(q) {
    return String(q || "").toLowerCase().split(/[^a-z0-9_+#.-]+/).filter(function(w) {
      return w.length > 1;
    }).slice(0, 8);
  }
  function listing(listed) {
    if (listed.length <= 350) return listed.map(function(x) {
      return "- " + x.path + " (" + size(x.size || 0) + ")";
    }).join(`
`) + `
`;
    var dirs = {}, rootFiles = [], docs = [];
    listed.forEach(function(x) {
      var parts = x.path.split("/");
      if (parts.length === 1) rootFiles.push(x);
      else {
        var d1 = parts[0] + "/", d2 = parts.length > 2 ? parts[0] + "/" + parts[1] + "/" : null;
        dirs[d1] = (dirs[d1] || 0) + 1, d2 && (dirs[d2] = (dirs[d2] || 0) + 1);
      }
      /\.(md|markdown|rst|adoc)$/i.test(x.path) && docs.push(x);
    });
    var out = "Root files: " + rootFiles.map(function(x) {
      return x.path + " (" + size(x.size || 0) + ")";
    }).join(", ") + `

Folders (files inside):
` + Object.keys(dirs).sort().map(function(d) {
      return "- " + d + " (" + dirs[d] + ")";
    }).slice(0, 220).join(`
`) + `
`;
    return docs.length && (out += `
Documentation files (` + docs.length + `):
` + docs.slice(0, 260).map(function(x) {
      return "- " + x.path + " (" + size(x.size || 0) + ")";
    }).join(`
`) + (docs.length > 260 ? `
\u2026 and ` + (docs.length - 260) + " more" : "") + `
`), out + `(Use path for a folder's full file list, files for exact files, or query to pick files by words in their path.)
`;
  }
  async function describeFile(name, res, budget) {
    var bytes = res.bytes, type = String(res.type || "").toLowerCase(), e = ext(name);
    if (type.indexOf("pdf") >= 0 || e === "pdf")
      return bytes.length > 24 * 1048576 ? [{ type: "text", text: name + " is a PDF of " + size(bytes.length) + ": too large to read here (max 24 MB)." }] : [{ type: "document", source: { type: "base64", media_type: "application/pdf", data: b64(bytes) }, title: name.slice(0, 200) }];
    var img = /^image\/(png|jpeg|gif|webp)/.exec(type) || (/^(png|jpe?g|gif|webp)$/.test(e) ? [0, e === "jpg" ? "jpeg" : e] : null);
    if (img)
      return bytes.length > 4.5 * 1048576 ? [{ type: "text", text: name + " is an image of " + size(bytes.length) + ": too large to look at (max 4.5 MB)." }] : [{ type: "text", text: "Image " + name + ":" }, { type: "image", source: { type: "base64", media_type: "image/" + img[1], data: b64(bytes) } }];
    if (/^(zip|docx|pptx|xlsx|jar|uplugin)$/.test(e) || type.indexOf("zip") >= 0 && !isTextName(name))
      try {
        return [{ type: "text", text: "### " + name + `
` + await zipText(bytes, name, budget) }];
      } catch {
      }
    return looksBinary(bytes) ? [{ type: "text", text: name + " is a binary file (" + size(bytes.length) + (type ? ", " + type : "") + "). First bytes:\n```\n" + hex(bytes, 256) + "\n```" }] : [{ type: "text", text: fileBlock(name, utf8(bytes), budget) }];
  }
  function parse(url) {
    var u;
    try {
      u = new URL(String(url).trim());
    } catch {
      return null;
    }
    var h = u.hostname.toLowerCase(), p = u.pathname.replace(/\/+$/, "").split("/").slice(1).map(decodeURIComponent), m;
    if (h === "github.com" || h === "www.github.com") {
      if (p.length < 2) return null;
      var o = p[0], r = p[1].replace(/\.git$/, "");
      return p.length === 2 ? { kind: "gh-repo", owner: o, repo: r } : p[2] === "tree" ? { kind: "gh-tree", owner: o, repo: r, rest: p.slice(3) } : p[2] === "blob" || p[2] === "raw" ? { kind: "gh-file", owner: o, repo: r, rest: p.slice(3) } : (p[2] === "issues" || p[2] === "pull") && /^\d+$/.test(p[3] || "") ? { kind: p[2] === "pull" ? "gh-pull" : "gh-issue", owner: o, repo: r, number: +p[3] } : p[2] === "releases" ? { kind: "gh-releases", owner: o, repo: r } : { kind: "gh-repo", owner: o, repo: r };
    }
    if (h === "raw.githubusercontent.com" && p.length >= 4) return { kind: "gh-raw", owner: p[0], repo: p[1], url: u.href };
    if (h === "gist.github.com" && p.length >= 1) return { kind: "gist", id: p[p.length - 1] };
    if (h === "docs.google.com") {
      if (m = /^\/(document|spreadsheets|presentation)\/d\/([\w-]{10,})/.exec(u.pathname), m) return { kind: { document: "gdoc", spreadsheets: "gsheet", presentation: "gslides" }[m[1]], id: m[2], gid: (/[#&?]gid=(\d+)/.exec(u.href) || [])[1] || "" };
      if (m = /^\/forms\/d\/(e\/)?([\w-]{10,})/.exec(u.pathname), m) return { kind: "gform" };
    }
    if (h === "drive.google.com" || h === "drive.usercontent.google.com") {
      if (m = /\/folders\/([\w-]{10,})/.exec(u.pathname), m) return { kind: "gfolder", id: m[1] };
      if (m = /\/file\/d\/([\w-]{10,})/.exec(u.pathname) || /[?&]id=([\w-]{10,})/.exec(u.search), m) return { kind: "gfile", id: m[1] };
    }
    return null;
  }
  function isStudyUrl(url) {
    return !!parse(url);
  }
  function gh(opts) {
    var H = { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
    opts.githubToken && (H.Authorization = "Bearer " + opts.githubToken);
    async function api(path) {
      var res = await opts.fetch("https://api.github.com" + path, { headers: H, max: 8388608 });
      if (res.status === 404) {
        var e404 = new Error("not found");
        throw e404.status = 404, e404;
      }
      if (res.status === 401) throw new Error("GitHub refused the token (401). Check the GitHub token in Settings.");
      if (res.status === 403 || res.status === 429) {
        var msg = "";
        try {
          msg = JSON.parse(utf8(res.bytes)).message || "";
        } catch {
          msg = "";
        }
        throw res.status === 429 || /rate limit/i.test(msg) ? new Error("GitHub rate limit reached (60 requests an hour without a token). Add a GitHub token in Settings, or try again in an hour.") : new Error("GitHub refused access (403)" + (msg ? ": " + msg.slice(0, 200) : "") + ".");
      }
      if (!res.ok) throw new Error("GitHub answered " + res.status + ".");
      return JSON.parse(utf8(res.bytes));
    }
    async function raw(o, r, ref, path) {
      var res;
      if (opts.githubToken ? res = await opts.fetch("https://api.github.com/repos/" + o + "/" + r + "/contents/" + path.split("/").map(encodeURIComponent).join("/") + "?ref=" + encodeURIComponent(ref), { headers: Object.assign({}, H, { Accept: "application/vnd.github.raw" }), max: 24 * 1048576 }) : res = await opts.fetch("https://raw.githubusercontent.com/" + o + "/" + r + "/" + encodeURIComponent(ref).replace(/%2F/g, "/") + "/" + path.split("/").map(encodeURIComponent).join("/"), { max: 24 * 1048576 }), !res.ok) throw new Error(path + ": " + res.status);
      return res;
    }
    return { api, raw };
  }
  function notFound(o, r, opts) {
    return "GitHub says " + o + "/" + r + " does not exist" + (opts.githubToken ? " or the token has no access to it." : ". If it is a private repository, add a GitHub token in Settings (a fine-grained token with read access to that repo).");
  }
  async function splitRef(G, o, r, rest, defBranch) {
    for (var i = 1; i <= Math.min(rest.length, 4); i++) {
      var ref = rest.slice(0, i).join("/");
      if (i === 1 && ref === defBranch) return { ref, path: rest.slice(1).join("/") };
      try {
        return await G.api("/repos/" + o + "/" + r + "/commits/" + encodeURIComponent(ref) + "?per_page=1"), { ref, path: rest.slice(i).join("/") };
      } catch (e) {
        if (e.status !== 404 && e.status !== 422) throw e;
      }
    }
    return { ref: rest[0] || defBranch, path: rest.slice(1).join("/") };
  }
  async function studyRepo(t, opts) {
    var G = gh(opts), o = t.owner, r = t.repo, info;
    try {
      info = await G.api("/repos/" + o + "/" + r);
    } catch (e) {
      if (e.status === 404) return { ok: !1, text: notFound(o, r, opts) };
      throw e;
    }
    var ref = info.default_branch, focus = String(opts.path || "").replace(/^\/+|\/+$/g, "");
    if (t.rest && t.rest.length) {
      var sp = await splitRef(G, o, r, t.rest, info.default_branch);
      ref = sp.ref, focus || (focus = sp.path);
    }
    var tree = await G.api("/repos/" + o + "/" + r + "/git/trees/" + encodeURIComponent(ref) + "?recursive=1"), files = (tree.tree || []).filter(function(x) {
      return x.type === "blob";
    }), inFocus = focus ? files.filter(function(x) {
      return x.path === focus || x.path.indexOf(focus + "/") === 0;
    }) : files;
    if (focus && inFocus.length === 1 && inFocus[0].path === focus) return studyGhFile(o, r, ref, focus, opts, G);
    var budget = opts.maxChars || 6e4, head = "# GitHub: " + info.full_name + (info.private ? " (private)" : "") + `
` + (info.description ? info.description + `
` : "") + "Branch " + ref + (focus ? " \xB7 folder " + focus : "") + " \xB7 " + (info.language || "mixed") + " \xB7 \u2605 " + (info.stargazers_count || 0) + (info.license && info.license.spdx_id ? " \xB7 license " + info.license.spdx_id : "") + " \xB7 last push " + String(info.pushed_at || "").slice(0, 10) + `
` + (info.homepage ? "Homepage: " + info.homepage + `
` : "") + (tree.truncated ? `(GitHub cut the file list short: the repo is very large.)
` : ""), listed = inFocus.filter(function(x) {
      return !SKIP_DIRS.test(x.path);
    }), q = words(opts.query), out = head + `
## Files (` + inFocus.length + (inFocus.length !== listed.length ? ", " + (inFocus.length - listed.length) + " in build/vendor folders not shown" : "") + `)
` + listing(listed), left = budget - out.length, wanted;
    opts.files && opts.files.length ? wanted = opts.files.map(function(f2) {
      return f2 = String(f2).replace(/^\/+/, ""), files.find(function(x) {
        return x.path === f2 || x.path === (focus ? focus + "/" : "") + f2;
      }) || { path: f2, size: 0, missing: !0 };
    }) : wanted = listed.filter(function(x) {
      return isTextName(x.path) && !SKIP_FILES.test(x.path) && (x.size || 0) < 3e5;
    }).sort(function(a, b) {
      return rank(a.path, q) - rank(b.path, q) || (a.size || 0) - (b.size || 0);
    });
    for (var read = 0, skipped = 0, parts = [], i = 0; i < wanted.length; i++) {
      if (left < 1200) {
        skipped = wanted.length - i;
        break;
      }
      var f = wanted[i];
      if (f.missing) {
        out += `
(` + f.path + ` is not in this repo)
`;
        continue;
      }
      try {
        var res = await G.raw(o, r, ref, f.path), blocks = await describeFile(f.path, res, Math.min(14e3, left - 300));
        blocks.forEach(function(b) {
          b.type === "text" ? (out += b.text, left -= b.text.length) : (parts.push(b), left -= 2e3);
        }), read++;
      } catch {
        out += `
(` + f.path + `: could not read it)
`;
      }
    }
    return out += `
---
Read ` + read + " file" + (read === 1 ? "" : "s") + (skipped ? "; " + skipped + " more text files not read (budget). Ask for them with files: [...] or a folder with path." : ".") + `
`, { ok: !0, title: info.full_name, kind: "github", parts: [{ type: "text", text: out }].concat(parts) };
  }
  async function studyGhFile(o, r, ref, path, opts, G) {
    G = G || gh(opts);
    var res = await G.raw(o, r, ref, path), blocks = await describeFile(path, res, opts.maxChars || 6e4);
    return { ok: !0, title: o + "/" + r + "/" + path, kind: "github", parts: [{ type: "text", text: "# GitHub: " + o + "/" + r + " \xB7 " + ref + " \xB7 " + path + " (" + size(res.bytes.length) + ")" }].concat(blocks), files: [{ name: path.split("/").pop(), bytes: res.bytes, type: res.type }] };
  }
  async function studyGithub(t, opts) {
    var G = gh(opts);
    if (t.kind === "gh-repo" || t.kind === "gh-tree") return studyRepo(t, opts);
    if (t.kind === "gh-file") {
      var info;
      try {
        info = await G.api("/repos/" + t.owner + "/" + t.repo);
      } catch (e) {
        if (e.status === 404) return { ok: !1, text: notFound(t.owner, t.repo, opts) };
        throw e;
      }
      var sp = await splitRef(G, t.owner, t.repo, t.rest, info.default_branch);
      return studyGhFile(t.owner, t.repo, sp.ref, sp.path, opts, G);
    }
    if (t.kind === "gh-raw") {
      var rr = await opts.fetch(t.url, { max: 25165824 });
      if (!rr.ok) return { ok: !1, text: "GitHub answered " + rr.status + " for that file." };
      var nm = decodeURIComponent(new URL(t.url).pathname.split("/").pop());
      return { ok: !0, title: nm, kind: "github", parts: await describeFile(nm, rr, opts.maxChars || 6e4), files: [{ name: nm, bytes: rr.bytes, type: rr.type }] };
    }
    if (t.kind === "gist") {
      var g = await G.api("/gists/" + t.id), txt = "# Gist by " + (g.owner && g.owner.login || "?") + ": " + (g.description || "") + `
`, left = opts.maxChars || 6e4;
      return Object.keys(g.files || {}).forEach(function(k) {
        var f = g.files[k], b = fileBlock(k, f.content || "", Math.max(1e3, Math.min(2e4, left)));
        txt += b, left -= b.length;
      }), { ok: !0, title: "gist " + t.id, kind: "github", parts: [{ type: "text", text: txt }] };
    }
    if (t.kind === "gh-issue" || t.kind === "gh-pull") {
      var base = "/repos/" + t.owner + "/" + t.repo, it = await G.api(base + "/issues/" + t.number), txt2 = "# " + (t.kind === "gh-pull" ? "Pull request" : "Issue") + " #" + t.number + " in " + t.owner + "/" + t.repo + ": " + it.title + `
State ` + it.state + " \xB7 by " + (it.user && it.user.login) + " \xB7 " + String(it.created_at).slice(0, 10) + ((it.labels || []).length ? " \xB7 labels " + it.labels.map(function(l) {
        return l.name;
      }).join(", ") : "") + `

` + clip(it.body || "(no text)", 12e3) + `
`;
      if (it.comments) {
        var cs = await G.api(base + "/issues/" + t.number + "/comments?per_page=40");
        txt2 += `
## Comments
` + cs.map(function(c) {
          return "**" + (c.user && c.user.login) + "** (" + String(c.created_at).slice(0, 10) + `):
` + clip(c.body || "", 3e3);
        }).join(`

`);
      }
      if (t.kind === "gh-pull") {
        var fl = await G.api(base + "/pulls/" + t.number + "/files?per_page=60"), left2 = Math.max(4e3, (opts.maxChars || 6e4) - txt2.length);
        txt2 += `

## Changed files
`, fl.forEach(function(f) {
          var b = `
### ` + f.filename + " (" + f.status + ", +" + f.additions + " \u2212" + f.deletions + ")\n```diff\n" + clip(f.patch || "(binary or too large)", Math.min(8e3, Math.max(500, left2))) + "\n```\n";
          txt2 += b, left2 -= b.length;
        });
      }
      return { ok: !0, title: it.title, kind: "github", parts: [{ type: "text", text: clip(txt2, (opts.maxChars || 6e4) + 4e3) }] };
    }
    if (t.kind === "gh-releases") {
      var rel = await G.api("/repos/" + t.owner + "/" + t.repo + "/releases?per_page=8");
      return { ok: !0, title: t.owner + "/" + t.repo + " releases", kind: "github", parts: [{ type: "text", text: "# Releases of " + t.owner + "/" + t.repo + `
` + (rel.length ? rel.map(function(x) {
        return "## " + (x.name || x.tag_name) + " (" + x.tag_name + ", " + String(x.published_at).slice(0, 10) + `)
` + clip(x.body || "", 3e3) + `
Assets: ` + ((x.assets || []).map(function(a) {
          return a.name + " (" + size(a.size) + ")";
        }).join(", ") || "none");
      }).join(`

`) : "No releases.") }] };
    }
    return { ok: !1, text: "Unknown GitHub link." };
  }
  var PRIVATE = 'This file is not shared publicly. In Google Drive: Share > General access > "Anyone with the link" (Viewer), then send the link again.';
  function signInPage(res) {
    if (String(res.type || "").indexOf("text/html") < 0) return !1;
    var t = utf8(res.bytes.subarray(0, 6e4));
    return /accounts\.google\.com\/(ServiceLogin|v3\/signin|signin)/.test(t) || /<title>[^<]*(Sign in|Google Drive – Access)/i.test(t) || /You need access/i.test(t);
  }
  async function driveFile(id, opts, nameHint) {
    var res = await opts.fetch("https://drive.usercontent.google.com/download?id=" + encodeURIComponent(id) + "&export=download&confirm=t", { max: 41943040 });
    if (res.status === 404) return { ok: !1, text: "Google Drive cannot find that file (404). Check the link." };
    if (!res.ok || signInPage(res)) return { ok: !1, text: PRIVATE };
    var name = res.name || nameHint || id;
    return { ok: !0, name, res };
  }
  async function studyDrive(t, opts) {
    var budget = opts.maxChars || 6e4;
    if (t.kind === "gform") return { ok: !1, text: "Google Forms cannot be read this way. Send a screenshot or paste the questions." };
    if (t.kind === "gdoc" || t.kind === "gsheet" || t.kind === "gslides") {
      var u = t.kind === "gdoc" ? "https://docs.google.com/document/d/" + t.id + "/export?format=txt" : t.kind === "gsheet" ? "https://docs.google.com/spreadsheets/d/" + t.id + "/export?format=csv" + (t.gid ? "&gid=" + t.gid : "") : "https://docs.google.com/presentation/d/" + t.id + "/export/txt", res = await opts.fetch(u, { max: 20 * 1048576 });
      if (!res.ok || signInPage(res)) return { ok: !1, text: PRIVATE };
      var label = { gdoc: "Google Doc", gsheet: "Google Sheet (this tab as CSV)", gslides: "Google Slides (text)" }[t.kind], text = utf8(res.bytes).replace(/^﻿/, "");
      return { ok: !0, title: label, kind: "drive", parts: [{ type: "text", text: "# " + label + (res.name ? ": " + res.name : "") + `
` + clip(text, budget) }] };
    }
    if (t.kind === "gfile") {
      var f = await driveFile(t.id, opts);
      return f.ok ? { ok: !0, title: f.name, kind: "drive", parts: [{ type: "text", text: "# Google Drive file: " + f.name + " (" + size(f.res.bytes.length) + ")" }].concat(await describeFile(f.name, f.res, budget)), files: [{ name: f.name, bytes: f.res.bytes, type: f.res.type }] } : f;
    }
    if (t.kind === "gfolder") {
      var list = await driveFolder(t.id, opts);
      if (!list.ok) return list;
      var entries = list.entries, focus = String(opts.path || "").toLowerCase(), out = "# Google Drive folder" + (list.title ? ": " + list.title : "") + " (" + entries.length + ` items)
` + entries.map(function(e2) {
        return "- " + (e2.folder ? "[folder] " : "") + e2.name;
      }).join(`
`) + `
`, want = opts.files && opts.files.length ? entries.filter(function(e2) {
        return opts.files.some(function(n) {
          return String(n).toLowerCase() === e2.name.toLowerCase();
        });
      }) : entries.filter(function(e2) {
        return !e2.folder && (!focus || e2.name.toLowerCase().indexOf(focus) >= 0);
      });
      opts.files && opts.files.length || (want = want.filter(function(e2) {
        return e2.link || isTextName(e2.name) || /\.(pdf|docx|pptx|xlsx|zip|png|jpe?g|webp)$/i.test(e2.name);
      }).slice(0, 8));
      for (var left = budget - out.length, parts = [], files = [], i = 0; i < want.length && left > 1500; i++) {
        var e = want[i];
        try {
          var sub = e.link ? await studyDrive(e.link, Object.assign({}, opts, { maxChars: Math.min(15e3, left) })) : null;
          if (sub) {
            sub.ok ? sub.parts.forEach(function(p) {
              p.type === "text" ? (out += `
` + p.text, left -= p.text.length) : (parts.push(p), left -= 2e3);
            }) : out += `
(` + e.name + ": " + sub.text + ")";
            continue;
          }
          var df = await driveFile(e.id, opts, e.name);
          if (!df.ok) {
            out += `
(` + e.name + ": not readable)";
            continue;
          }
          files.push({ name: e.name, bytes: df.res.bytes, type: df.res.type }), (await describeFile(e.name, df.res, Math.min(15e3, left - 200))).forEach(function(p) {
            p.type === "text" ? (out += `
` + p.text, left -= p.text.length) : (parts.push(p), left -= 2e3);
          });
        } catch {
          out += `
(` + e.name + ": could not read it)";
        }
      }
      var folders = entries.filter(function(e2) {
        return e2.folder;
      });
      return folders.length && (out += `

Subfolders can be studied with their own link: ` + folders.map(function(e2) {
        return e2.name + " \u2192 https://drive.google.com/drive/folders/" + e2.id;
      }).join(" \xB7 ")), { ok: !0, title: list.title || "Drive folder", kind: "drive", parts: [{ type: "text", text: out }].concat(parts), files };
    }
    return { ok: !1, text: "Unknown Google link." };
  }
  async function driveFolder(id, opts) {
    var res = await opts.fetch("https://drive.google.com/embeddedfolderview?id=" + encodeURIComponent(id), { max: 4194304 });
    if (!res.ok || signInPage(res)) return { ok: !1, text: PRIVATE.replace("This file", "This folder") };
    for (var html = utf8(res.bytes), entries = [], re = /id="entry-([\w-]+)"[\s\S]*?href="([^"]+)"[\s\S]*?class="flip-entry-title">([^<]*)</g, m; m = re.exec(html); ) {
      var href = m[2].replace(/&amp;/g, "&"), name = m[3].replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim(), folder = /\/folders\//.test(href), link = null;
      if (!folder) {
        var k = parse(href);
        k && /^g(doc|sheet|slides)$/.test(k.kind) && (link = k);
      }
      entries.push({ id: m[1], name, folder, link });
    }
    var title = (/<title>([^<]*)<\/title>/.exec(html) || [])[1] || "";
    return !entries.length && /flip-entries/.test(html) ? { ok: !0, title, entries: [] } : entries.length ? { ok: !0, title: title.replace(/ - Google Drive$/, ""), entries } : { ok: !1, text: 'I could not read this Drive folder. Make sure it is shared with "Anyone with the link", or send the files themselves.' };
  }
  async function study(url, opts) {
    if (!opts || !opts.fetch) return { ok: !1, text: "Reading links is not available here." };
    var t = typeof url == "object" ? url : parse(url);
    if (!t) return { ok: !1, text: "That is not a GitHub or Google Drive link I can read. For other pages use web_fetch." };
    try {
      return /^g(h-|ist)/.test(t.kind) || t.kind === "gist" ? await studyGithub(t, opts) : await studyDrive(t, opts);
    } catch (e) {
      return { ok: !1, text: "Could not read it: " + (e && e.message ? e.message : e) };
    }
  }
  root.RoxySources = { study, parse, isStudyUrl, allowed, unzip, zipText, b64, fromB64, describeFile };
})(typeof window < "u" ? window : globalThis);
