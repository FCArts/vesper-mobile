(function(root) {
  "use strict";
  var KEYWORDS = {
    and: 1,
    break: 1,
    do: 1,
    else: 1,
    elseif: 1,
    end: 1,
    false: 1,
    for: 1,
    function: 1,
    goto: 1,
    if: 1,
    in: 1,
    local: 1,
    nil: 1,
    not: 1,
    or: 1,
    repeat: 1,
    return: 1,
    then: 1,
    true: 1,
    until: 1,
    while: 1
  };
  function LuaError(line, msg) {
    this.line = line, this.message = msg;
  }
  function lex(src) {
    var toks = [], i = 0, line = 1, n = src.length;
    if (src.charAt(0) === "#")
      for (; i < n && src.charAt(i) !== `
`; ) i++;
    function longBracket(start) {
      for (var j2 = start + 1, lvl = 0; src.charAt(j2) === "="; )
        lvl++, j2++;
      return src.charAt(j2) === "[" ? lvl : -1;
    }
    function readLong(lvl, startLine, what) {
      var close = "]" + new Array(lvl + 1).join("=") + "]";
      i += lvl + 2;
      var end = src.indexOf(close, i);
      if (end < 0) throw new LuaError(startLine, "unfinished long " + what);
      for (var k = i; k < end; k++) src.charAt(k) === `
` && line++;
      i = end + close.length;
    }
    for (; i < n; ) {
      var c = src.charAt(i);
      if (c === `
`) {
        line++, i++;
        continue;
      }
      if (c === " " || c === "	" || c === "\r" || c === "\f" || c === "\v") {
        i++;
        continue;
      }
      if (c === "-" && src.charAt(i + 1) === "-") {
        if (i += 2, src.charAt(i) === "[") {
          var l0 = longBracket(i);
          if (l0 >= 0) {
            readLong(l0, line, "comment");
            continue;
          }
        }
        for (; i < n && src.charAt(i) !== `
`; ) i++;
        continue;
      }
      var tl = line;
      if (/[A-Za-z_]/.test(c)) {
        for (var j = i; j < n && /[A-Za-z0-9_]/.test(src.charAt(j)); ) j++;
        var w = src.slice(i, j);
        i = j, toks.push({ t: KEYWORDS[w] ? w : "name", v: w, line: tl });
        continue;
      }
      if (/[0-9]/.test(c) || c === "." && /[0-9]/.test(src.charAt(i + 1))) {
        var m = /^0[xX][0-9a-fA-F]*(\.[0-9a-fA-F]*)?([pP][+-]?[0-9]+)?|^[0-9]*\.?[0-9]*([eE][+-]?[0-9]+)?/.exec(src.slice(i, i + 80)), num = m[0];
        if (!num || num === ".") throw new LuaError(tl, "malformed number");
        if (i += num.length, /[A-Za-z_]/.test(src.charAt(i)) && !/^[uUlLiI]/.test(src.charAt(i))) throw new LuaError(tl, "malformed number near '" + num + src.charAt(i) + "'");
        for (; /[uUlLiI]/.test(src.charAt(i)); ) i++;
        toks.push({ t: "number", v: num, line: tl });
        continue;
      }
      if (c === '"' || c === "'") {
        var q = c;
        for (i++; ; ) {
          if (i >= n) throw new LuaError(tl, "unfinished string");
          var d = src.charAt(i);
          if (d === "\\") {
            if (src.charAt(i + 1) === `
` && line++, src.charAt(i + 1) === "z") {
              for (i += 2; /\s/.test(src.charAt(i)); )
                src.charAt(i) === `
` && line++, i++;
              continue;
            }
            i += 2;
            continue;
          }
          if (d === `
`) throw new LuaError(tl, "unfinished string");
          if (i++, d === q) break;
        }
        toks.push({ t: "string", line: tl });
        continue;
      }
      if (c === "`") {
        for (i++; i < n && src.charAt(i) !== "`"; )
          src.charAt(i) === "\\" && i++, src.charAt(i) === `
` && line++, i++;
        if (i >= n) throw new LuaError(tl, "unfinished string");
        i++, toks.push({ t: "string", line: tl, luau: !0 });
        continue;
      }
      if (c === "[") {
        var l1 = longBracket(i);
        if (l1 >= 0) {
          readLong(l1, tl, "string"), toks.push({ t: "string", line: tl });
          continue;
        }
      }
      var three = src.substr(i, 3), two = src.substr(i, 2);
      if (three === "...") {
        toks.push({ t: "...", line: tl }), i += 3;
        continue;
      }
      if (["==", "~=", "<=", ">=", "//", "::", "<<", ">>", "..", "+=", "-=", "*=", "/=", "%=", "^=", "!="].indexOf(two) >= 0) {
        if (two === ".." && src.charAt(i + 2) === "=") {
          toks.push({ t: "..=", line: tl }), i += 3;
          continue;
        }
        toks.push({ t: two, line: tl }), i += 2;
        continue;
      }
      if ("+-*/%^#&~|<>=(){}[];:,.?".indexOf(c) >= 0) {
        toks.push({ t: c, line: tl }), i++;
        continue;
      }
      throw new LuaError(tl, "unexpected symbol near '" + c + "'");
    }
    return toks.push({ t: "<eof>", line }), toks;
  }
  function parse(toks, luau) {
    var p = 0;
    function peek(k) {
      return toks[p + (k || 0)];
    }
    function at(t2) {
      return toks[p].t === t2;
    }
    function next() {
      return toks[p++];
    }
    function near(tk) {
      return tk.t === "<eof>" ? "<eof>" : "'" + (tk.v || tk.t) + "'";
    }
    function err(msg) {
      throw new LuaError(toks[p].line, msg + " near " + near(toks[p]));
    }
    function check2(t2, what) {
      return at(t2) || err("'" + t2 + "' expected" + (what || "")), next();
    }
    function closeOf(t2, opener, line) {
      if (at(t2)) return next();
      toks[p].line === line && err("'" + t2 + "' expected"), err("'" + t2 + "' expected (to close '" + opener + "' at line " + line + ")");
    }
    function blockEnds() {
      var t2 = toks[p].t;
      return t2 === "else" || t2 === "elseif" || t2 === "end" || t2 === "until" || t2 === "<eof>";
    }
    function skipType() {
      for (var depth = 0; !at("<eof>"); ) {
        var t2 = toks[p].t;
        if (t2 === "(" || t2 === "{" || t2 === "[" || t2 === "<") depth++;
        else if (t2 === ")" || t2 === "}" || t2 === "]" || t2 === ">") {
          if (depth === 0) return;
          depth--;
        } else if (depth === 0 && (t2 === "," || t2 === "=" || t2 === ";" || KEYWORDS[t2])) return;
        next();
      }
    }
    function block() {
      for (; !blockEnds(); ) {
        if (at("return")) {
          retstat();
          return;
        }
        statement();
      }
    }
    function retstat() {
      next(), !blockEnds() && !at(";") && explist(), at(";") && next(), blockEnds() || err("'end' expected");
    }
    function statement() {
      var tk = toks[p], line = tk.line;
      switch (tk.t) {
        case ";":
          next();
          return;
        case "if":
          for (next(), expr(), check2("then"), block(); at("elseif"); )
            next(), expr(), check2("then"), block();
          at("else") && (next(), block()), closeOf("end", "if", line);
          return;
        case "while":
          next(), expr(), check2("do"), block(), closeOf("end", "while", line);
          return;
        case "do":
          next(), block(), closeOf("end", "do", line);
          return;
        case "for":
          if (next(), check2("name", " (for loop variable)"), luau && at(":") && (next(), skipType()), at("="))
            next(), expr(), check2(","), expr(), at(",") && (next(), expr());
          else {
            for (; at(","); )
              next(), check2("name"), luau && at(":") && (next(), skipType());
            check2("in", " ('=' or 'in' expected)"), explist();
          }
          check2("do"), block(), closeOf("end", "for", line);
          return;
        case "repeat":
          next(), block(), closeOf("until", "repeat", line), expr();
          return;
        case "function":
          for (next(), check2("name"); at("."); )
            next(), check2("name");
          at(":") && (next(), check2("name")), funcbody(line);
          return;
        case "local":
          if (next(), at("function")) {
            next(), check2("name"), funcbody(line);
            return;
          }
          do
            check2("name"), at("<") && (next(), check2("name"), check2(">")), luau && at(":") && (next(), skipType());
          while (at(",") && next());
          at("=") && (next(), explist());
          return;
        case "::":
          next(), check2("name"), check2("::");
          return;
        case "return":
          err("'return' must be the last statement in a block");
        case "break":
          next();
          return;
        case "goto":
          next(), check2("name");
          return;
        case "name":
          if (luau && tk.v === "continue" && (blockEnds.call(null) || !0)) {
            var nx = peek(1).t;
            if (nx !== "=" && nx !== "(" && nx !== "." && nx !== ":" && nx !== "[" && nx !== ",") {
              next();
              return;
            }
          }
          if (luau && (tk.v === "type" || tk.v === "export") && peek(1).t === "name") {
            for (var l = tk.line; !at("<eof>") && toks[p].line === l; ) next();
            return;
          }
      }
      exprstat();
    }
    function exprstat() {
      var kind = suffixedexp();
      if (at("=") || at(",")) {
        for (kind === "call" && err("syntax error"); at(","); )
          next(), suffixedexp() === "call" && err("syntax error");
        check2("="), explist();
        return;
      }
      if (luau && ["+=", "-=", "*=", "/=", "%=", "^=", "..="].indexOf(toks[p].t) >= 0) {
        next(), expr();
        return;
      }
      kind !== "call" && err(at("<eof>") || blockEnds() ? "syntax error ('=' expected)" : "'=' expected");
    }
    function funcbody(line) {
      if (luau && at("<") && (next(), skipType(), check2(">")), check2("(", " (function arguments)"), !at(")"))
        do {
          if (at("...")) {
            next(), luau && at(":") && (next(), skipType());
            break;
          }
          check2("name", " (parameter)"), luau && at(":") && (next(), skipType());
        } while (at(",") && next());
      check2(")"), luau && at(":") && (next(), skipType()), block(), closeOf("end", "function", line);
    }
    function explist() {
      for (expr(); at(","); )
        next(), expr();
    }
    function primaryexp() {
      if (at("name"))
        return next(), "var";
      if (at("(")) {
        var l = toks[p].line;
        return next(), expr(), closeOf(")", "(", l), "paren";
      }
      err("unexpected symbol");
    }
    function suffixedexp() {
      for (var kind = primaryexp(); ; ) {
        var t2 = toks[p].t;
        if (t2 === ".")
          next(), check2("name"), kind = "var";
        else if (t2 === "[") {
          var l = toks[p].line;
          next(), expr(), closeOf("]", "[", l), kind = "var";
        } else if (t2 === ":")
          next(), check2("name"), args(), kind = "call";
        else if (t2 === "(" || t2 === "string" || t2 === "{")
          t2 === "(" && (toks[p].line, toks[p - 1].line), args(), kind = "call";
        else return kind;
      }
    }
    function args() {
      if (at("string")) {
        next();
        return;
      }
      if (at("{")) {
        table();
        return;
      }
      var l = toks[p].line;
      next(), at(")") || explist(), closeOf(")", "(", l);
    }
    function table() {
      var l = toks[p].line;
      for (next(); !at("}"); ) {
        if (at("[")) {
          var l2 = toks[p].line;
          next(), expr(), closeOf("]", "[", l2), check2("="), expr();
        } else at("name") && peek(1).t === "=" && (next(), next()), expr();
        if (at(",") || at(";")) next();
        else break;
      }
      closeOf("}", "{", l);
    }
    var BIN = {
      or: 1,
      and: 2,
      "<": 3,
      ">": 3,
      "<=": 3,
      ">=": 3,
      "~=": 3,
      "==": 3,
      "|": 4,
      "~": 5,
      "&": 6,
      "<<": 7,
      ">>": 7,
      "..": 9,
      "+": 10,
      "-": 10,
      "*": 11,
      "/": 11,
      "//": 11,
      "%": 11,
      "^": 14
    };
    function simpleexp() {
      var t2 = toks[p].t;
      if (t2 === "number" || t2 === "string" || t2 === "nil" || t2 === "true" || t2 === "false" || t2 === "...") {
        next();
        return;
      }
      if (t2 === "{") {
        table();
        return;
      }
      if (t2 === "function") {
        var l = toks[p].line;
        next(), funcbody(l);
        return;
      }
      if (luau && t2 === "if") {
        for (next(), expr(), check2("then"), expr(); at("elseif"); )
          next(), expr(), check2("then"), expr();
        check2("else"), expr();
        return;
      }
      suffixedexp();
    }
    function expr(limit) {
      limit = limit || 0;
      var t2 = toks[p].t;
      for (t2 === "not" || t2 === "-" || t2 === "#" || t2 === "~" ? (next(), expr(12)) : simpleexp(), luau && at("::") && (next(), skipType()); ; ) {
        var op = toks[p].t, prec = BIN[op];
        if (!prec || prec <= limit) return;
        next(), expr(op === ".." || op === "^" ? prec - 1 : prec);
      }
    }
    if (block(), !at("<eof>")) {
      var t = toks[p].t;
      t === "end" && err("'<eof>' expected (an extra 'end')"), err("'<eof>' expected");
    }
  }
  function check(src, opts) {
    var luau = opts && opts.dialect === "luau";
    try {
      return parse(lex(String(src || "")), luau), { ok: !0 };
    } catch (e) {
      return e instanceof LuaError ? { ok: !1, line: e.line, message: e.message } : { ok: !1, line: 0, message: "checker error: " + (e && e.message) };
    }
  }
  root.RoxyLua = { check };
})(typeof window < "u" ? window : globalThis);
