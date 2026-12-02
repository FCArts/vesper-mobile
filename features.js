(function(root) {
  "use strict";
  var G = [
    ["Talking and voice", [
      ["all", "Free AI models", "VESPER thinks with the best free models (Google Gemini, Groq, OpenRouter, Mistral, Cerebras) and Claude when connected, picks the best model per task and switches over by itself when one is busy or used up.", ""],
      ["all", "Chat", "Ask anything; VESPER answers short and fast and picks the right model itself.", "Explain how RAID 1 works"],
      ["all", 'Voice mode and "Hey Jarvis"', "Talk to VESPER; after its answer it listens for your reply right away.", ""],
      ["all", "Natural voices", "Pick an English voice; with Azure, real natural voices.", ""],
      ["all", "Speech to text", "Send a recording (mp3, m4a, wav\u2026) or video: VESPER turns the speech into text with times and speakers, and makes a summary, minutes or subtitles.", "Make minutes of this recording"],
      ["all", "Text to speech", "VESPER makes an audio file of a text, spoken by the voice you picked in the settings.", "Make an mp3 of this summary so I can listen to it"],
      ["all", "Dictation", "Talk and your words appear in the message box, without being sent straight away.", ""],
      ["pc", 'Overlay for "Hey Jarvis"', "VESPER answers in a small bar on top of your apps and games, without taking your keyboard.", ""],
      ["pc", "Quick bar (Alt+Space)", "Ask from any app without opening VESPER.", ""],
      ["all", "Quick commands", '"Stop", "repeat", "new chat", time and date: instant, offline.', "What time is it?"]
    ]],
    ["Knowledge and web", [
      ["all", "Web search", "Looks up current things, with sources.", "What is the latest news about Sparking Zero?"],
      ["all", "Read web pages", "Paste a link; VESPER reads and summarises it.", ""],
      ["all", "GitHub and Google Drive", "Send a link to a repo, folder, file, issue, Doc or Drive folder; VESPER studies it and explains it.", "Study https://github.com/UE4SS-RE/RE-UE4SS and explain how Lua mods work"],
      ["all", "Own skills", "VESPER builds its own know-how from what it studies and works out with you, and uses it again later.", "Turn this into a skill"],
      ["all", "Zips, Word, PowerPoint, Excel", "Send a zip (a mod, say) or an Office file; VESPER reads the files inside.", ""],
      ["all", "Memory", "Remembers what you tell it, on all your devices.", "Remember that I want short answers"],
      ["all", "Search old chats", "Searches back through earlier chats.", "What did we say last week about UE4SS?"]
    ]],
    ["Planning and organising", [
      ["all", "Notes and tasks", "Lists and notes, synced.", "Put milk on my list"],
      ["all", "Reminders", "A notification on your phone at the right time.", "Remind me tomorrow at 9 about the dentist"],
      ["all", "Timers", "Kitchen timer and other timers.", "Set a timer for 10 minutes"],
      ["all", "Daily briefing and weather", "Weather forecast, your tasks and what to wear.", "Good morning, what is on the schedule today?"],
      ["all", "Plan of approach", "Draws a step-by-step plan you can save as tasks.", "Make a plan of approach for my first UE5 mod"],
      ["all", "WhatsApp messages", "VESPER drafts the message; you check and send it.", "Tell mum I will be late"]
    ]],
    ["Files", [
      ["all", "Photos, videos and documents", "Drop or attach photos, videos, PDFs, Word and text files.", ""],
      ["all", "PDF reader", "Read, search, zoom, dark pages; ask VESPER about the page you are on.", ""],
      ["all", "3D viewer", "View OBJ, STL, PLY, GLB and glTF; VESPER gives advice on your model.", ""],
      ["all", "Shading help", "Send a drawing; VESPER draws light and shadow over it.", "Help me with the shadows on this drawing"],
      ["pc", "Look at your screen", "When you ask, VESPER takes one look at your screen.", "Look at my screen, what does this error mean?"],
      ["pc", "Clipboard", "Works with what you just copied.", "Summarise what I just copied"]
    ]],
    ["Code and modding", [
      ["all", "Write code", "Any language; code in English by default (names, comments).", "Write a Python script that sorts my screenshots by date"],
      ["all", "Modding guides", "UE4SS Lua, UE5 pak/Blueprint, Sparking Zero, Kakarot and more.", "How do I make a costume mod for Sparking Zero?"],
      ["all", "Lua checker", "Every Lua script is checked for errors before you get it.", ""],
      ["pc", "Build and install mods", "VESPER saves the mod in the right layout and installs it after your OK.", "Make a UE4SS mod for Kakarot that logs something on F6"],
      ["pc", "Own modding tools", "VESPER writes tools, tests them (after your click) and fixes them until they work.", "Make a tool that checks whether my Sparking Zero mods are complete"],
      ["pc", "3D models with Blender", "VESPER writes a Blender script, builds the model (GLB and FBX for Unreal) and checks it itself with renders.", "Make a Saiyan space pod in Blender for Unreal"],
      ["pc", "Edit uasset files", "Turns a .uasset into JSON, changes values (stats, skills, prices) and builds it back.", "Halve the price of every skill in DT_SkillTree for Kakarot"],
      ["all", "Blueprints", "Writes Blueprint nodes you paste into Unreal, explains and fixes nodes you paste, and reads the game's Blueprints.", "Make Blueprint nodes that show a message on BeginPlay and set my health to full"],
      ["pc", "Unreal Editor scripts", "Python scripts in Unreal (4.27 for Kakarot, 5.1 for Sparking Zero): import, data tables, save.", ""],
      ["pc", "Tools as programs (.exe)", "A real Windows program with buttons and a window in VESPER\u2019s colours, with a desktop shortcut.", "Make a program with an interface that switches my Kakarot mods on and off"],
      ["pc", "What am I modding?", "Checks your mod managers for the games you are modding.", "Which games am I modding?"]
    ]],
    ["Devices", [
      ["pc", "PC status", "CPU, memory, disks, graphics card and what uses the most.", "How is my PC doing?"],
      ["all", "Sync", "Chats, memory and tasks, encrypted, on all your devices.", ""],
      ["phone", "Lock", "PIN, fingerprint or face.", ""],
      ["all", "Backup", "Everything in one file, password-protected.", ""]
    ]]
  ];
  function groups(platform) {
    return G.map(function(g) {
      return {
        title: g[0],
        items: g[1].filter(function(i) {
          return i[0] === "all" || i[0] === platform;
        }).map(function(i) {
          return { title: i[1], desc: i[2], example: i[3] };
        })
      };
    }).filter(function(g) {
      return g.items.length;
    });
  }
  function render(host, platform, onTry) {
    host.replaceChildren();
    var search = document.createElement("input");
    search.type = "search", search.className = "field feat-search", search.placeholder = "Search features", search.setAttribute("aria-label", search.placeholder), host.appendChild(search);
    var list = document.createElement("div");
    list.className = "feat-list", host.appendChild(list);
    function draw() {
      var q = search.value.trim().toLowerCase();
      if (list.replaceChildren(), groups(platform).forEach(function(g) {
        var items = g.items.filter(function(i) {
          return !q || (i.title + " " + i.desc + " " + i.example).toLowerCase().indexOf(q) >= 0;
        });
        if (items.length) {
          var h = document.createElement("div");
          h.className = "label feat-group", h.textContent = g.title.toUpperCase(), list.appendChild(h);
          var box = document.createElement("div");
          box.className = "feat-box", items.forEach(function(i) {
            var row = document.createElement("div");
            row.className = "feat-row";
            var t = document.createElement("div");
            t.className = "feat-title", t.textContent = i.title;
            var d = document.createElement("div");
            if (d.className = "feat-desc", d.textContent = i.desc, row.appendChild(t), row.appendChild(d), i.example) {
              var b = document.createElement("button");
              b.type = "button", b.className = "feat-try", b.textContent = "Try: \u201C" + i.example + "\u201D", b.addEventListener("click", function() {
                onTry(i.example);
              }), row.appendChild(b);
            }
            box.appendChild(row);
          }), list.appendChild(box);
        }
      }), !list.children.length) {
        var e = document.createElement("p");
        e.className = "feat-desc", e.textContent = "Nothing found.", list.appendChild(e);
      }
    }
    return search.addEventListener("input", draw), draw(), { focus: function() {
      search.focus();
    } };
  }
  root.RoxyFeatures = { groups, render };
})(typeof window < "u" ? window : globalThis);
