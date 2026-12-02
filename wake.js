(function(root) {
  "use strict";
  var NAME = "(?:vesper|vespers|vespa|vasper|wesper|fesper|besper|jarvis|jarves|jarvus|nova|novah|axiom|axioms|axion|axium|akxiom|ax?ium|axe ?(?:yum|ium|iom)|action|roxy|roxie|roxi|roxey|rocksy|roksi|rocky|foxy|roxanne)", GREETING = "(?:hey|hay|hi|hello|yo|ok|okay|o\\.k\\.)", RE = new RegExp("^\\s*(?:" + GREETING + "[\\s,]*)?" + NAME + "\\b[\\s,.!?:;-]*(.*)$", "i");
  function match(text) {
    if (!text) return null;
    var t = String(text).trim(), m = RE.exec(t);
    if (!m) return null;
    var bare = !new RegExp("^\\s*" + GREETING, "i").test(t);
    if (bare && /^(rocky|foxy|roxanne|action|axe|vespa)/i.test(t)) return null;
    var command = (m[1] || "").trim();
    return { command };
  }
  root.RoxyWake = { match };
})(typeof window < "u" ? window : globalThis);
