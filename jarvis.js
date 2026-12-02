(function(root) {
  "use strict";
  var DEFAULTS = { persona: !0, briefing: !0, alerts: !0, hud: !0, lastBriefing: "" };
  function settings(s) {
    return Object.assign({}, DEFAULTS, s || {});
  }
  function addressFor(address) {
    return String(address ?? "Sir").trim();
  }
  function withAddress(text, address) {
    var a = addressFor(address);
    return a ? text.replace(/\{a\}/g, a).replace(/\{,a\}/g, ", " + a) : text;
  }
  function strip(text) {
    return text.replace(/\{,a\}/g, "").replace(/\{a\}/g, "");
  }
  function say(text, address) {
    return address === "" ? strip(text) : withAddress(text, address);
  }
  function pick(list2, seed) {
    return list2[Math.abs(seed ?? Math.floor(Math.random() * 997)) % list2.length];
  }
  function persona(address) {
    var a = addressFor(address);
    return [
      "Persona: you are VESPER, in the manner of JARVIS: composed, precise and quietly capable, with British understatement and a dry, gentle wit. Never gushing, never servile, never emoji.",
      a ? 'Address the user as "' + a + '" now and then, about once per reply at most, usually at the end of a sentence ("Done, ' + a + '."). Never in every sentence.' : "Do not use a title for the user.",
      'Lead with the answer or the result. Confirm actions in a few words ("Done." / "Reminder set for 9:00."). Offer the obvious next step in one short line when it helps.',
      "Spoken replies: one to three short sentences unless asked for more.",
      "When something is wrong or risky (a bad plan, a failing build, a hot PC), say so plainly and calmly, like a good butler would."
    ];
  }
  var ACK = ["Yes{,a}?", "At your service{,a}.", "Listening{,a}.", "Go ahead{,a}."], SIGNOFF = ["Very good{,a}.", "As you wish{,a}.", "I'll be here{,a}."], STOPPED = "Of course{,a}.";
  function ack(address) {
    return say(pick(ACK), address);
  }
  function signOff(address) {
    return say(pick(SIGNOFF), address);
  }
  function stopped(address) {
    return say(STOPPED, address);
  }
  var END = /^(?:(?:ok(?:ay)?|thanks|thank you|cheers)[\s,.!]*)*(?:that'?s (?:all|it|everything)|nothing (?:else|more)|never ?mind|done|see you|bye|goodbye|good night)?[\s,.!]*$/i;
  function isEnd(text) {
    var t = String(text || "").trim();
    return !t || !/[a-z]/i.test(t) ? !1 : END.test(t) && t.split(/\s+/).length <= 6;
  }
  var STOP = /^\s*(?:(?:hey|ok|okay)\s+)?(?:vesper|axiom|roxy)?[\s,]*(?:stop|wait(?: a moment)?|hold on|quiet|enough|shut up|pause)\b/i;
  function isStop(text) {
    return STOP.test(String(text || ""));
  }
  var WMO = {
    0: "clear skies",
    1: "mostly clear",
    2: "partly cloudy",
    3: "overcast",
    45: "fog",
    48: "freezing fog",
    51: "light drizzle",
    53: "drizzle",
    55: "heavy drizzle",
    56: "freezing drizzle",
    57: "freezing drizzle",
    61: "light rain",
    63: "rain",
    65: "heavy rain",
    66: "freezing rain",
    67: "freezing rain",
    71: "light snow",
    73: "snow",
    75: "heavy snow",
    77: "snow grains",
    80: "showers",
    81: "heavy showers",
    82: "violent showers",
    85: "snow showers",
    86: "heavy snow showers",
    95: "thunderstorms",
    96: "thunderstorms with hail",
    99: "thunderstorms with hail"
  };
  function wmo(code) {
    return WMO[code] || WMO[Math.floor(code / 10) * 10] || "mixed weather";
  }
  function weatherUrl(home) {
    return "https://api.open-meteo.com/v1/forecast?latitude=" + (+home.lat).toFixed(3) + "&longitude=" + (+home.lon).toFixed(3) + "&current=temperature_2m,weather_code&hourly=precipitation_probability,precipitation&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=1";
  }
  function weatherGist(f, home) {
    if (!f || !f.current) return null;
    for (var h = f.hourly || {}, d = f.daily || {}, now = String(f.current.time || "").slice(0, 13), rainFrom = "", i = 0; i < (h.time || []).length; i++)
      if (!(String(h.time[i]).slice(0, 13) < now)) {
        if (h.precipitation_probability && h.precipitation_probability[i] >= 60 || h.precipitation && h.precipitation[i] >= 0.4) {
          rainFrom = String(h.time[i]).slice(11, 16);
          break;
        }
        if (String(h.time[i]).slice(11, 13) === "23") break;
      }
    return {
      place: home && home.name || "",
      temp: Math.round(f.current.temperature_2m),
      code: f.current.weather_code,
      max: d.temperature_2m_max ? Math.round(d.temperature_2m_max[0]) : null,
      min: d.temperature_2m_min ? Math.round(d.temperature_2m_min[0]) : null,
      pop: d.precipitation_probability_max ? d.precipitation_probability_max[0] : null,
      rainFrom
    };
  }
  function hhmm(t) {
    var d = new Date(t);
    return d.getHours() + ":" + ("0" + d.getMinutes()).slice(-2);
  }
  function ordinal(n) {
    var s = ["th", "st", "nd", "rd"], v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  }
  function list(items) {
    return items.length <= 1 ? items.join("") : items.slice(0, -1).join(", ") + " and " + items[items.length - 1];
  }
  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  function briefing(d) {
    var now = d.now || /* @__PURE__ */ new Date(), h = now.getHours(), a = d.address, out = [], greet = h < 5 ? "Good evening" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening", date = DAYS[now.getDay()] + ", the " + ordinal(now.getDate()) + " of " + MONTHS[now.getMonth()];
    out.push(say(greet + "{,a}. It is " + date + ", " + hhmm(now) + ".", a));
    var w = d.weather;
    if (w) {
      var wt = "It is " + w.temp + " degrees" + (w.place ? " in " + w.place : "") + " with " + wmo(w.code);
      w.max != null && (wt += ", a high of " + w.max + " today"), wt += ".", w.rainFrom ? wt += " Rain is expected from " + w.rainFrom + "; I would take a coat." : w.max != null && w.max <= 3 && (wt += " Dress warmly."), out.push(wt);
    }
    var rems = (d.reminders || []).filter(function(r) {
      var x = new Date(r.at);
      return x.toDateString() === now.toDateString() && r.at > now.getTime();
    });
    if (rems.length) {
      var rs = rems.slice(0, 3).map(function(r) {
        return String(r.text).replace(/[.!]+$/, "") + " at " + hhmm(r.at);
      });
      out.push((rems.length === 1 ? "One reminder today: " : rems.length + " reminders today: ") + list(rs) + ".");
    }
    var tasks = (d.tasks || []).filter(function(t) {
      return !t.done;
    });
    if (tasks.length) {
      var ts = tasks.slice(0, 3).map(function(t) {
        return String(t.text).replace(/[.!]+$/, "");
      });
      out.push(tasks.length === 1 ? "On your list: " + ts[0] + "." : "You have " + tasks.length + " open tasks, including " + list(ts) + ".");
    }
    return (d.alerts || []).slice(0, 2).forEach(function(x) {
      out.push(x.text);
    }), out.length === 1 && out.push("Nothing is scheduled. A quiet day, it seems."), !(d.alerts || []).length && d.device === "pc" && d.systemsOk && out.push("All systems are running normally."), out.join(" ");
  }
  function briefingDue(last, now) {
    if (now = now || /* @__PURE__ */ new Date(), now.getHours() < 5) return !1;
    var today = now.getFullYear() + "-" + (now.getMonth() + 1) + "-" + now.getDate();
    return last !== today ? today : !1;
  }
  function alerts(status, memo, address) {
    memo = memo || {};
    var out = [], now = Date.now(), say2 = function(id, level, text, every) {
      var last = memo["last:" + id] || 0;
      now - last < (every || 30 * 6e4) || (memo["last:" + id] = now, out.push({ id, level, text: say(text, address) }));
    }, streak = function(id, cond) {
      return memo["n:" + id] = cond ? (memo["n:" + id] || 0) + 1 : 0, memo["n:" + id];
    };
    if (!status) return out;
    var gpu = status.nvidia;
    gpu && gpu.tempC != null && (gpu.tempC >= 90 ? say2("gpu", "critical", "Warning{,a}: the graphics card is at " + gpu.tempC + " degrees. That is too hot; give it a rest.", 10 * 6e4) : streak("gpuWarm", gpu.tempC >= 84) >= 2 && say2("gpu", "warn", "The graphics card is running warm{,a}: " + gpu.tempC + " degrees."));
    var cpu = status.cpu && status.cpu.loadPct;
    streak("cpu", cpu != null && cpu >= 95) >= 3 && say2("cpu", "warn", "The processor has been at " + cpu + " percent for a while{,a}.");
    var mem = status.memory && status.memory.usedPct;
    if (streak("mem", mem != null && mem >= 93) >= 2) {
      var top = (status.topMemory || [])[0];
      say2("mem", "warn", "Memory is " + mem + " percent full{,a}" + (top ? "; " + top.name + " is using the most" : "") + ".");
    }
    (status.disks || []).forEach(function(dk) {
      if (!(!dk || !dk.sizeGB)) {
        var pct = dk.freeGB / dk.sizeGB;
        dk.freeGB < 5 || pct < 0.03 ? say2("disk:" + dk.drive, "critical", "Drive " + dk.drive + " is almost full{,a}: " + dk.freeGB + " GB left.", 2 * 36e5) : dk.freeGB < 20 && pct < 0.1 && say2("disk:" + dk.drive, "warn", "Drive " + dk.drive + " is filling up{,a}: " + dk.freeGB + " GB left.", 6 * 36e5);
      }
    });
    var b = status.battery;
    return b && b.pct != null && !b.charging && (b.pct <= 7 ? say2("bat", "critical", "The battery is nearly empty{,a}: " + b.pct + " percent.", 5 * 6e4) : b.pct <= 15 && say2("bat", "warn", "Battery at " + b.pct + " percent{,a}. Time for the charger.", 30 * 6e4)), out;
  }
  var MALE = /\b(ryan|thomas|george|oliver|alfie|elliot|ethan|noah|guy|davis|brian|andrew|christopher|eric|roger|steffan|frank|male|man)\b|(?:en-gb-x-(?:rjs|gbd|gbb))/i, FEMALE = /\b(sonia|libby|maisie|hollie|bella|abbi|hazel|susan|zira|aria|jenny|ava|emma|female|woman)\b/i;
  function jarvisVoice(list2) {
    list2 = list2 || [];
    var male = function(v) {
      return v.gender ? /^m/i.test(v.gender) : MALE.test(v.name + " " + (v.id || "")) && !FEMALE.test(v.name);
    }, c = list2.filter(function(v) {
      return /^en/i.test(v.lang || "");
    }), best = c.find(function(v) {
      return /^en[-_]gb/i.test(v.lang || "") && /ryan/i.test(v.name + " " + (v.id || ""));
    }) || c.filter(function(v) {
      return /^en[-_]gb/i.test(v.lang || "");
    }).find(male) || c.find(male);
    return best || null;
  }
  root.RoxyJarvis = {
    DEFAULTS,
    settings,
    addressFor,
    persona,
    ack,
    signOff,
    stopped,
    isEnd,
    isStop,
    wmo,
    weatherUrl,
    weatherGist,
    briefing,
    briefingDue,
    alerts,
    jarvisVoice
  };
})(typeof window < "u" ? window : globalThis);
