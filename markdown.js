(function(root) {
  "use strict";
  var T = {
    en: { copy: "Copy", code: " I put the code in the chat. " }
  }, L = T.en;
  function esc(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  var LANG_NAMES = {
    js: "JavaScript",
    javascript: "JavaScript",
    ts: "TypeScript",
    typescript: "TypeScript",
    jsx: "JSX",
    tsx: "TSX",
    py: "Python",
    python: "Python",
    rs: "Rust",
    rust: "Rust",
    go: "Go",
    golang: "Go",
    java: "Java",
    kt: "Kotlin",
    kotlin: "Kotlin",
    c: "C",
    cpp: "C++",
    "c++": "C++",
    cs: "C#",
    csharp: "C#",
    rb: "Ruby",
    ruby: "Ruby",
    php: "PHP",
    swift: "Swift",
    sh: "Shell",
    bash: "Bash",
    zsh: "Shell",
    shell: "Shell",
    ps1: "PowerShell",
    powershell: "PowerShell",
    pwsh: "PowerShell",
    sql: "SQL",
    html: "HTML",
    css: "CSS",
    scss: "SCSS",
    json: "JSON",
    yaml: "YAML",
    yml: "YAML",
    toml: "TOML",
    xml: "XML",
    md: "Markdown",
    markdown: "Markdown",
    lua: "Lua",
    r: "R",
    dart: "Dart",
    scala: "Scala",
    haskell: "Haskell",
    elixir: "Elixir",
    dockerfile: "Dockerfile",
    bat: "Batch",
    cmd: "Batch"
  };
  function langName(l) {
    return l = (l || "").toLowerCase(), LANG_NAMES[l] || (l ? l.toUpperCase() : "CODE");
  }
  function inline(s) {
    var codes = [];
    return s = s.replace(/`([^`\n]+)`/g, function(_, c) {
      return codes.push(c), "\0" + (codes.length - 1) + "\0";
    }), s = s.replace(/\[([^\]\n]+)\]\((https:\/\/[^\s)]+)\)/g, '<a href="$2" class="ext">$1</a>'), s = s.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>"), s = s.replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?:;]|$)/g, "$1<em>$2</em>"), s = s.replace(/\u0000(\d+)\u0000/g, function(_, i) {
      return "<code>" + codes[+i] + "</code>";
    }), s;
  }
  function blocks(text) {
    var lines = text.split(`
`), out = [], para = [], list = null;
    function flushPara() {
      para.length && (out.push("<p>" + inline(para.join("<br>")) + "</p>"), para = []);
    }
    function flushList() {
      list && (out.push("<" + list.tag + ">" + list.items.map(function(i) {
        return "<li>" + inline(i) + "</li>";
      }).join("") + "</" + list.tag + ">"), list = null);
    }
    return lines.forEach(function(raw) {
      var line = esc(raw), m;
      if (!line.trim()) {
        flushPara(), flushList();
        return;
      }
      if (m = /^\s*#{1,6}\s+(.*)$/.exec(line)) {
        flushPara(), flushList(), out.push("<h3>" + inline(m[1]) + "</h3>");
        return;
      }
      if (m = /^\s*[-*•]\s+(.*)$/.exec(line)) {
        flushPara(), (!list || list.tag !== "ul") && (flushList(), list = { tag: "ul", items: [] }), list.items.push(m[1]);
        return;
      }
      if (m = /^\s*\d+[.)]\s+(.*)$/.exec(line)) {
        flushPara(), (!list || list.tag !== "ol") && (flushList(), list = { tag: "ol", items: [] }), list.items.push(m[1]);
        return;
      }
      if (m = /^\s*&gt;\s?(.*)$/.exec(line)) {
        flushPara(), flushList(), out.push("<blockquote>" + inline(m[1]) + "</blockquote>");
        return;
      }
      flushList(), para.push(line);
    }), flushPara(), flushList(), out.join("");
  }
  function render(text) {
    for (var parts = [], langs = [], re = /```([\w+#.-]*)[^\n]*\n?([\s\S]*?)(```|$)/g, last = 0, m; (m = re.exec(text)) !== null; ) {
      m.index > last && parts.push(blocks(text.slice(last, m.index)));
      var lang = m[1] || "", code = m[2].replace(/\n$/, "");
      if (lang && langs.push(langName(lang)), parts.push(
        '<div class="code"><div class="code-head"><span class="label">' + esc(langName(lang)) + '</span><button type="button" data-copy-code>' + L.copy + "</button></div><pre><code>" + esc(code) + "</code></pre></div>"
      ), last = re.lastIndex, m[3] === "") break;
      re.lastIndex === m.index && re.lastIndex++;
    }
    return last < text.length && parts.push(blocks(text.slice(last))), { html: parts.join(""), langs };
  }
  function stableEnd(text, from) {
    for (var best = from, inFence = !1, i = 0, lineStart = 0; i <= text.length; ) {
      var nl = text.indexOf(`
`, i);
      if (nl < 0) break;
      var line = text.slice(lineStart, nl);
      /^\s*```/.test(line) ? (inFence = !inFence, !inFence && nl + 1 > best && (best = nl + 1)) : !inFence && !line.trim() && nl + 1 > best && (best = nl + 1), i = nl + 1, lineStart = i;
    }
    return best;
  }
  function paint(body, text, cache) {
    (cache.text == null || text.indexOf(cache.text) !== 0 || body.childNodes.length < (cache.nodes || 0)) && (body.replaceChildren(), cache.text = "", cache.nodes = 0, cache.langs = []);
    var end = stableEnd(text, cache.text.length);
    if (end > cache.text.length) {
      for (; body.childNodes.length > cache.nodes; ) body.removeChild(body.lastChild);
      var r = render(text.slice(cache.text.length, end));
      body.insertAdjacentHTML("beforeend", r.html), cache.langs = cache.langs.concat(r.langs), cache.text = text.slice(0, end), cache.nodes = body.childNodes.length;
    }
    for (; body.childNodes.length > cache.nodes; ) body.removeChild(body.lastChild);
    var tail = render(text.slice(cache.text.length));
    return tail.html && body.insertAdjacentHTML("beforeend", tail.html), { langs: cache.langs.concat(tail.langs) };
  }
  function speakable(text) {
    return text.replace(/```[\s\S]*?(```|$)/g, L.code).replace(/`([^`]+)`/g, "$1").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/https?:\/\/\S+/g, "").replace(/[*_#>|]+/g, "").replace(/\s+/g, " ").trim();
  }
  root.RoxyMarkdown = {
    render,
    paint,
    speakable
  };
})(typeof window < "u" ? window : globalThis);
