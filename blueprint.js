(function(root) {
  "use strict";
  var seed = 0;
  function guid() {
    for (var s = "", i = 0; i < 32; i++) s += "0123456789ABCDEF".charAt(Math.floor(Math.random() * 16));
    return s;
  }
  function ue5(engine) {
    return !/^4/.test(String(engine || "5"));
  }
  function objRef(cls, path, engine) {
    return ue5(engine) ? "/Script/CoreUObject." + cls + `'"` + path + `"'` : cls + "'" + path + "'";
  }
  function q(s) {
    return '"' + String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"';
  }
  var EXEC_IN = { execute: 1, exec: 1 }, EXEC_OUT = { then: 1, True: 1, False: 1, CastFailed: 1, Completed: 1 };
  function pinType(t, engine) {
    t = String(t || "wildcard");
    var cat = t, sub = "", subObj = "None";
    return t === "real" || t === "float" || t === "double" ? ue5(engine) ? (cat = "real", sub = t === "double" ? "double" : "float") : cat = "float" : /^object:/.test(t) ? (cat = "object", subObj = objRef("Class", t.slice(7), engine)) : /^class:/.test(t) ? (cat = "class", subObj = objRef("Class", t.slice(6), engine)) : /^struct:/.test(t) ? (cat = "struct", subObj = objRef("ScriptStruct", t.slice(7), engine)) : /^enum:/.test(t) && (cat = "byte", subObj = objRef("Enum", t.slice(5), engine)), "PinType.PinCategory=" + q(cat) + ",PinType.PinSubCategory=" + q(sub) + ",PinType.PinSubCategoryObject=" + subObj + ",PinType.PinSubCategoryMemberReference=(),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False" + (ue5(engine) ? ",PinType.bSerializeAsSinglePrecisionFloat=False" : "");
  }
  function toPaste(graph, opts) {
    opts = opts || {};
    var engine = opts.engine || "5.1", warnings = [], nodes = graph && graph.nodes || [], links = graph && graph.links || [], byId = {}, counters = {};
    nodes.forEach(function(n, i) {
      if (!n || !n.id) {
        warnings.push("node " + i + " has no id: skipped");
        return;
      }
      var cls = {
        event: "K2Node_Event",
        custom_event: "K2Node_CustomEvent",
        call: "K2Node_CallFunction",
        delay: "K2Node_CallFunction",
        branch: "K2Node_IfThenElse",
        sequence: "K2Node_ExecutionSequence",
        get: "K2Node_VariableGet",
        set: "K2Node_VariableSet",
        cast: "K2Node_DynamicCast",
        comment: "EdGraphNode_Comment"
      }[n.kind];
      if (!cls) {
        warnings.push("node " + n.id + ': unknown kind "' + n.kind + '": skipped');
        return;
      }
      counters[cls] = counters[cls] || 0;
      var node = { src: n, cls, name: cls + "_" + counters[cls]++, guid: guid(), pins: {}, order: [] };
      function pin(name, type, out2, value, hidden) {
        if (node.pins[name]) {
          value !== void 0 && (node.pins[name].value = value);
          return;
        }
        node.pins[name] = { name, type, out: !!out2, value, id: guid(), links: [], hidden: !!hidden }, node.order.push(name);
      }
      switch (n.kind) {
        case "event":
          pin("OutputDelegate", "delegate", !0, void 0, !1), pin("then", "exec", !0);
          break;
        case "custom_event":
          pin("OutputDelegate", "delegate", !0), pin("then", "exec", !0), Object.keys(n.inputs || {}).forEach(function(k2) {
            pin(k2, n.inputs[k2], !0);
          });
          break;
        case "call":
        case "delay":
          pin("execute", "exec", !1), pin("then", (n.kind === "delay", "exec"), !0), n.kind === "delay" && pin("Duration", "real", !1, "0.2");
          break;
        case "branch":
          pin("execute", "exec", !1), pin("Condition", "bool", !1, "true"), pin("then", "exec", !0), pin("else", "exec", !0);
          break;
        case "sequence":
          pin("execute", "exec", !1);
          for (var k = 0; k < Math.max(2, Math.min(8, n.outputs || 2)); k++) pin("then_" + k, "exec", !0);
          break;
        case "get":
          pin(n.variable, n.type || "wildcard", !0), pin("self", "object:", !1, void 0, !0);
          break;
        case "set":
          pin("execute", "exec", !1), pin("then", "exec", !0), pin(n.variable, n.type || "wildcard", !1), pin("Output_Get", n.type || "wildcard", !0), pin("self", "object:", !1, void 0, !0);
          break;
        case "cast":
          pin("execute", "exec", !1), pin("then", "exec", !0), pin("CastFailed", "exec", !0), pin("Object", "object:/Script/CoreUObject.Object", !1), pin("As" + String(n.to || "Target").split(/[./]/).pop().replace(/_C$/, ""), "object:" + (n.to || ""), !0), pin("bSuccess", "bool", !0, void 0, !0);
          break;
      }
      Object.keys(n.pins || {}).forEach(function(pn) {
        var v = n.pins[pn], name = pn === "True" && n.kind === "branch" ? "then" : pn === "False" && n.kind === "branch" ? "else" : pn;
        v && typeof v == "object" ? pin(name, v.type || node.pins[name] && node.pins[name].type || "wildcard", !!v.out, v.value) : pin(name, node.pins[name] && node.pins[name].type || guessType(v), !1, v);
      }), byId[n.id] = node;
    }), links.forEach(function(l) {
      var a = String(l[0] || "").split("."), b = String(l[1] || "").split("."), na = byId[a[0]], nb = byId[b[0]];
      if (!na || !nb) {
        warnings.push("link " + l.join(" -> ") + ": unknown node");
        return;
      }
      var pa = fix(na, a.slice(1).join(".") || "then", !0), pb = fix(nb, b.slice(1).join(".") || "execute", !1);
      if (!pa || !pb) {
        warnings.push("link " + l.join(" -> ") + ": unknown pin");
        return;
      }
      pa.links.push(nb.name + " " + pb.id), pb.links.push(na.name + " " + pa.id);
    });
    function fix(node, pinName, out2) {
      if (node.src.kind === "branch" && (pinName = pinName === "True" ? "then" : pinName === "False" ? "else" : pinName), !node.pins[pinName]) {
        var t = EXEC_IN[pinName] || EXEC_OUT[pinName] ? "exec" : "wildcard";
        node.pins[pinName] = { name: pinName, type: t, out: out2, id: guid(), links: [] }, node.order.push(pinName), node.src.kind !== "call" && warnings.push("pin " + node.src.id + "." + pinName + " is not a standard pin of a " + node.src.kind + " node");
      }
      return node.pins[pinName];
    }
    var out = [];
    return Object.keys(byId).forEach(function(id, idx) {
      var node = byId[id], n = node.src, L = [];
      if (L.push("Begin Object Class=/Script/" + (node.cls === "EdGraphNode_Comment" ? "UnrealEd" : "BlueprintGraph") + "." + node.cls + " Name=" + q(node.name)), n.kind === "event")
        L.push("   EventReference=(MemberParent=" + objRef("Class", n.class || "/Script/Engine.Actor", engine) + ",MemberName=" + q(n.event || "ReceiveBeginPlay") + ")"), L.push("   bOverrideFunction=True");
      else if (n.kind === "custom_event")
        L.push("   CustomFunctionName=" + q(n.name || "CustomEvent"));
      else if (n.kind === "call" || n.kind === "delay") {
        var fn = n.kind === "delay" ? "Delay" : n.function, cl = n.kind === "delay" ? "/Script/Engine.KismetSystemLibrary" : n.class;
        fn || warnings.push("call node " + n.id + " has no function"), L.push("   FunctionReference=(" + (n.self || !cl ? "MemberName=" + q(fn) + ",bSelfContext=True" : "MemberParent=" + objRef("Class", cl, engine) + ",MemberName=" + q(fn)) + ")");
      } else n.kind === "get" || n.kind === "set" ? L.push("   VariableReference=(MemberName=" + q(n.variable) + ",bSelfContext=True)") : n.kind === "cast" ? L.push("   TargetType=" + objRef(/^\/Game\//.test(n.to || "") ? "BlueprintGeneratedClass" : "Class", n.to || "/Script/CoreUObject.Object", engine)) : n.kind === "sequence" || n.kind === "comment" && (L.push("   NodeWidth=" + (n.w || 400)), L.push("   NodeHeight=" + (n.h || 200)), L.push("   NodeComment=" + q(n.text || "")));
      L.push("   NodePosX=" + Math.round(n.x != null ? n.x : idx * 320)), L.push("   NodePosY=" + Math.round(n.y != null ? n.y : 0)), L.push("   NodeGuid=" + node.guid), node.order.forEach(function(pn) {
        var p = node.pins[pn];
        if (p.type === "delegate") {
          L.push("   CustomProperties Pin (PinId=" + p.id + ',PinName="OutputDelegate",Direction="EGPD_Output",PinType.PinCategory="delegate",PinType.PinSubCategory="",PinType.PinSubCategoryObject=None,PinType.PinSubCategoryMemberReference=(' + (n.kind === "event" ? "MemberParent=" + objRef("Class", n.class || "/Script/Engine.Actor", engine) + ",MemberName=" + q(n.event || "ReceiveBeginPlay") : "MemberName=" + q(n.name || "CustomEvent")) + "),PinType.PinValueType=(),PinType.ContainerType=None,PinType.bIsReference=False,PinType.bIsConst=False,PinType.bIsWeakPointer=False,PinType.bIsUObjectWrapper=False,PersistentGuid=00000000000000000000000000000000,bHidden=False,bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)");
          return;
        }
        var t = p.type === "object:" ? "object:/Script/CoreUObject.Object" : p.type;
        L.push("   CustomProperties Pin (PinId=" + p.id + ",PinName=" + q(p.name) + (p.out ? ',Direction="EGPD_Output"' : "") + "," + pinType(t, engine) + (p.value !== void 0 && p.value !== null && !p.out ? ",DefaultValue=" + q(p.value) : "") + (p.links.length ? ",LinkedTo=(" + p.links.join(",") + ",)" : "") + ",PersistentGuid=00000000000000000000000000000000,bHidden=" + (p.hidden ? "True" : "False") + ",bNotConnectable=False,bDefaultValueIsReadOnly=False,bDefaultValueIsIgnored=False,bAdvancedView=False,bOrphanedPin=False,)");
      }), L.push("End Object"), out.push(L.join(`
`));
    }), { text: out.join(`
`) + `
`, warnings, nodes: Object.keys(byId).length };
  }
  function guessType(v) {
    return typeof v == "boolean" ? "bool" : typeof v == "number" ? v % 1 ? "real" : "int" : "string";
  }
  function read(text) {
    for (var nodes = [], byName = {}, pinOwner = {}, re = /Begin Object Class=([^\s]+) Name="([^"]+)"([\s\S]*?)\nEnd Object/g, m; m = re.exec(String(text || "")); ) {
      var cls = m[1].split(".").pop(), body = m[3], n = { cls, name: m[2], title: "", pins: [] }, f = /FunctionReference=\(([^\n]*)\)/.exec(body), e = /EventReference=\(([^\n]*)\)/.exec(body), v = /VariableReference=\(([^\n]*)\)/.exec(body), member = function(s) {
        var mm = /MemberName="([^"]+)"/.exec(s || "");
        return mm ? mm[1] : "";
      }, parent = function(s) {
        var mm = /MemberParent=[^']*'"?([^'"]+)"?'/.exec(s || "");
        return mm ? mm[1].split(".").pop() : "";
      };
      if (f) n.title = (parent(f[1]) ? parent(f[1]) + "::" : "") + member(f[1]) + "()";
      else if (e) n.title = "Event " + member(e[1]);
      else if (/CustomFunctionName="([^"]+)"/.test(body)) n.title = "Custom event " + /CustomFunctionName="([^"]+)"/.exec(body)[1];
      else if (v) n.title = (cls === "K2Node_VariableSet" ? "Set " : "Get ") + member(v[1]);
      else if (cls === "K2Node_IfThenElse") n.title = "Branch";
      else if (cls === "K2Node_ExecutionSequence") n.title = "Sequence";
      else if (cls === "K2Node_DynamicCast") {
        var tt = /TargetType=[^']*'"?([^'"]+)"?'/.exec(body);
        n.title = "Cast to " + (tt ? tt[1].split(".").pop() : "?");
      } else if (cls === "EdGraphNode_Comment") {
        var c = /NodeComment="([^"]*)"/.exec(body);
        n.title = "Comment: " + (c ? c[1] : "");
      } else if (cls === "K2Node_MacroInstance") {
        var mg = /MacroGraph=[^']*'"?([^'"]+)"?'/.exec(body);
        n.title = "Macro " + (mg ? mg[1].split(":").pop() : "");
      } else n.title = cls.replace(/^K2Node_/, "");
      for (var pr = /CustomProperties Pin \(([^\n]*)\)/g, pm; pm = pr.exec(body); ) {
        var ps = pm[1], pid = (/PinId=([0-9A-F]+)/.exec(ps) || [])[1], pname = (/PinName="([^"]*)"/.exec(ps) || [])[1] || "", p = { id: pid, name: pname, out: /Direction="EGPD_Output"/.test(ps), cat: (/PinCategory="([^"]*)"/.exec(ps) || [])[1] || "", def: (/DefaultValue="([^"]*)"/.exec(ps) || [])[1], hidden: /bHidden=True/.test(ps), links: [] }, lk = /LinkedTo=\(([^)]*)\)/.exec(ps);
        lk && lk[1].split(",").forEach(function(x) {
          if (x = x.trim(), x) {
            var sp = x.split(" ");
            p.links.push({ node: sp[0], pin: sp[1] });
          }
        }), n.pins.push(p), pid && (pinOwner[pid] = { node: n, pin: p });
      }
      nodes.push(n), byName[n.name] = n;
    }
    var links = [];
    nodes.forEach(function(n2) {
      n2.pins.forEach(function(p2) {
        p2.out && p2.links.forEach(function(l) {
          var o = pinOwner[l.pin];
          links.push({ from: n2.title + "." + p2.name, to: o ? o.node.title + "." + o.pin.name : l.node + ".?", exec: p2.cat === "exec" });
        });
      });
    });
    var lines = [nodes.length + " nodes:"];
    nodes.forEach(function(n2) {
      var defs = n2.pins.filter(function(p2) {
        return !p2.out && p2.def != null && p2.def !== "" && !p2.links.length && !p2.hidden;
      }).map(function(p2) {
        return p2.name + "=" + p2.def;
      });
      lines.push("- " + n2.title + (defs.length ? " (" + defs.join(", ") + ")" : ""));
    });
    var ex = links.filter(function(l) {
      return l.exec;
    }), da = links.filter(function(l) {
      return !l.exec;
    });
    return ex.length && (lines.push("Execution flow:"), ex.forEach(function(l) {
      lines.push("  " + l.from + " -> " + l.to);
    })), da.length && (lines.push("Data:"), da.forEach(function(l) {
      lines.push("  " + l.from + " -> " + l.to);
    })), { nodes, links, outline: lines.join(`
`) };
  }
  function looksLikePaste(text) {
    return /Begin Object Class=\/Script\/(BlueprintGraph|UnrealEd|AnimGraph)\./.test(String(text || ""));
  }
  root.RoxyBlueprint = { toPaste, read, looksLikePaste };
})(typeof window < "u" ? window : globalThis);
