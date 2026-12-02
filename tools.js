(function(root) {
  "use strict";
  var DEFS = [
    {
      name: "password",
      description: "Make a strong random password or passphrase on this device (never sent anywhere). Choose length (8-64) and whether to use symbols. Say it once in the chat; do not store it as a memory.",
      input_schema: { type: "object", properties: { length: { type: "integer" }, symbols: { type: "boolean" } } }
    },
    {
      name: "date_math",
      description: "Work out dates: the number of days from today until a date (or since it), or a date plus/minus a number of days. Dates as YYYY-MM-DD. Use it instead of counting days in your head.",
      input_schema: { type: "object", properties: { from: { type: "string" }, to: { type: "string" }, add_days: { type: "integer" } } }
    },
    {
      name: "calculate",
      description: 'Evaluate an arithmetic expression exactly: + - * / ^, parentheses, percent (e.g. "15% of 240" is "0.15*240"), and functions sqrt, abs, round, floor, ceil, min, max. Use it for any sum the user asks for instead of working it out in your head.',
      input_schema: { type: "object", properties: { expression: { type: "string" } }, required: ["expression"] }
    },
    {
      name: "convert_units",
      description: "Convert a value between units of the same kind: length (m, km, cm, mm, mi, ft, in, yd), mass (g, kg, lb, oz), volume (l, ml, cup, tbsp, tsp, gal, fl oz), temperature (C, F, K), speed (km/h, mph, m/s), data (B, KB, MB, GB, TB). Use it instead of guessing a conversion.",
      input_schema: { type: "object", properties: { value: { type: "number" }, from: { type: "string" }, to: { type: "string" } }, required: ["value", "from", "to"] }
    },
    {
      name: "remember",
      description: 'Save one lasting fact or preference about the user to long-term memory, shared across all their devices. One short sentence in the third person, e.g. "The user prefers short answers."',
      input_schema: { type: "object", properties: { fact: { type: "string" } }, required: ["fact"] }
    },
    {
      name: "forget",
      description: "Delete a saved memory by its id (shown in brackets in your memory list).",
      input_schema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] }
    },
    {
      name: "save_note",
      description: "Save a note for the user (an idea, a list, a code, an address, anything to find back later). Synced to all their devices.",
      input_schema: { type: "object", properties: { text: { type: "string", description: "The note itself, in the user's words where possible." }, title: { type: "string", description: "Optional short title." } }, required: ["text"] }
    },
    {
      name: "find_notes",
      description: "Search the user's notes, tasks and reminders. Use an empty query to list recent ones.",
      input_schema: { type: "object", properties: { query: { type: "string" } }, required: ["query"] }
    },
    {
      name: "add_task",
      description: "Add a to-do item to the user's task list. Use one call per task.",
      input_schema: { type: "object", properties: { text: { type: "string" }, due: { type: "string", description: "Optional due date or date-time, ISO 8601 with the user's UTC offset." } }, required: ["text"] }
    },
    {
      name: "complete_task",
      description: "Mark a task as done, by its id (open tasks are listed with ids in your context; use find_notes for others).",
      input_schema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] }
    },
    {
      name: "delete_item",
      description: "Delete a note, task or reminder by its id, when the user asks for it.",
      input_schema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] }
    },
    {
      name: "set_reminder",
      description: `Set a reminder: a notification on the user's phone at the given time. Work out relative times ("tomorrow at 9", "in 20 minutes") from the current local time in your context.`,
      input_schema: { type: "object", properties: { text: { type: "string", description: "What to remind the user of, short." }, at: { type: "string", description: "ISO 8601 date-time with the user's UTC offset, e.g. 2026-10-24T09:00:00+02:00." } }, required: ["text", "at"] }
    },
    {
      name: "search_chats",
      description: "Search the user's earlier conversations with you (on all devices) for words or a topic. Returns matching snippets with dates.",
      input_schema: { type: "object", properties: { query: { type: "string", description: "A few key words." } }, required: ["query"] }
    },
    {
      name: "set_timer",
      description: "Start a countdown timer (e.g. for cooking). For a specific clock time use set_reminder instead.",
      input_schema: { type: "object", properties: { seconds: { type: "integer", description: "Length in seconds." }, label: { type: "string", description: 'Short name, e.g. "Pasta".' } }, required: ["seconds"] }
    },
    {
      name: "sketch_plan",
      description: "Draw a plan of approach for the user as a visual flow of phases with concrete steps. Use it whenever the user asks for a plan, roadmap, step-by-step approach or how to tackle a project. Keep phases 2-7, steps short and actionable. After drawing it, add at most one or two sentences of text.",
      input_schema: { type: "object", properties: {
        title: { type: "string" },
        goal: { type: "string", description: "One sentence: what success looks like." },
        phases: { type: "array", items: { type: "object", properties: { name: { type: "string" }, duration: { type: "string", description: 'Optional, e.g. "week 1" or "2 uur".' }, steps: { type: "array", items: { type: "string" } } }, required: ["name", "steps"] } },
        risks: { type: "array", items: { type: "string" }, description: "Optional pitfalls to watch." }
      }, required: ["title", "phases"] }
    },
    {
      name: "shade_guide",
      description: "Help the user shade a drawing they attached: lay a guide over their image showing the light source and where shadows, cast shadows, highlights and reflected light go. Look carefully at the forms in the image. Coordinates are fractions of the image width and height (0..1, origin top-left); outline each region with 4-12 points following the form. Pick a light direction that suits the drawing (or the one the user asks for). Also give 3-6 short practical tips (pencil grades, blending, edges). Use it when the user asks for help with shading, shadows or light on a drawing.",
      input_schema: { type: "object", properties: {
        light: { type: "object", properties: { x: { type: "number" }, y: { type: "number" } }, required: ["x", "y"], description: "Light source position as fractions of the image (may be slightly outside 0..1)." },
        regions: { type: "array", items: { type: "object", properties: {
          kind: { type: "string", enum: ["shadow", "cast", "highlight", "reflect"] },
          points: { type: "array", items: { type: "array", items: { type: "number" } } },
          note: { type: "string", description: 'Very short label, e.g. "kernschaduw".' }
        }, required: ["kind", "points"] } },
        tips: { type: "array", items: { type: "string" } }
      }, required: ["light", "regions"] }
    },
    {
      name: "modding_guide",
      description: "Read VESPER's practical modding notes before building a mod: folder layouts, APIs and packaging. Topics: blueprints (Blueprint mods: nodes to paste, scripted setup, dummy classes, reading game Blueprints), blender_py (3D models with Blender Python), uasset_json (editing .uasset values via JSON), unreal_python (Unreal Editor scripts, cooking, packing), tool_gui (how to build modding tools as .exe programs with a window), ue4ss_lua (Lua mods for Unreal Engine 4/5 games), ue5_pak (asset/pak mods), ue5_blueprint (Blueprint logic mods), sparking_zero (Dragon Ball: Sparking! ZERO), dbz_kakarot (Dragon Ball Z: Kakarot), factorio, gmod, balatro, cyberpunk_cet, zomboid, wow, noita, love, roblox.",
      input_schema: { type: "object", properties: { topic: { type: "string" } }, required: ["topic"] }
    },
    {
      name: "check_lua",
      description: 'Check Lua code for syntax errors (like luac would). Use it on every Lua script you write before giving it to the user, and fix what it reports. dialect "luau" for Roblox.',
      input_schema: { type: "object", properties: { code: { type: "string" }, dialect: { type: "string", enum: ["lua", "luau"] } }, required: ["code"] }
    },
    {
      name: "write_mod",
      desktop: "mods",
      description: "Save a mod project as files on the user's PC in Documents\\Vesper Mods\\<project>\\ with the right folder layout (e.g. for UE4SS: Scripts/main.lua; include a short README.md with install steps). Lua files are syntax-checked first; if there are errors nothing is written and you get the errors to fix, then call again. Writing again replaces files with the same path.",
      input_schema: { type: "object", properties: {
        project: { type: "string", description: 'Mod name, e.g. "FasterKi".' },
        game: { type: "string" },
        files: { type: "array", items: { type: "object", properties: { path: { type: "string", description: 'Relative path inside the project, e.g. "Scripts/main.lua".' }, content: { type: "string" } }, required: ["path", "content"] } }
      }, required: ["project", "files"] }
    },
    {
      name: "find_game",
      desktop: "mods",
      description: "Find an installed game on the user's PC (Steam and Epic) and see its engine. For Unreal games it reports the project folder, the exe product version (the UE version is often in it), whether UE4SS is installed and where its Mods folder is, the Paks folder and whether it uses IoStore (.utoc). Needed before install_mod.",
      input_schema: { type: "object", properties: { name: { type: "string", description: 'Part of the game name, e.g. "sparking zero".' } }, required: ["name"] }
    },
    {
      name: "install_mod",
      desktop: "mods",
      description: 'Install a mod project from Vesper Mods into a game found with find_game. The user sees exactly what goes where and must confirm. kind: "ue4ss" (Lua mod into UE4SS Mods, enabled automatically), "paks" (copies .pak/.utoc/.ucas from the project into Content/Paks/~mods), "logicmods" (Blueprint pak into Content/Paks/LogicMods), "folder" (copy into a sub folder of the game given in sub).',
      input_schema: { type: "object", properties: {
        project: { type: "string" },
        game_dir: { type: "string", description: "The dir reported by find_game." },
        kind: { type: "string", enum: ["ue4ss", "paks", "logicmods", "folder"] },
        sub: { type: "string" }
      }, required: ["project", "game_dir", "kind"] }
    },
    {
      name: "check_modding",
      desktop: "scanModding",
      description: "Check which games the user is modding on this PC: mod managers (Mod Organizer 2, Vortex, r2modman, Thunderstore, CurseForge, Prism Launcher), how many mods, the newest ones, when they last changed something, and which known games or modding tools are running now. Only when the user asks about their modding. Afterwards keep it in memory with remember: one short line per game they are actively modding (changed in the last few weeks), and use forget to replace an older modding memory instead of adding duplicates.",
      input_schema: { type: "object", properties: {} }
    },
    {
      name: "look_at_screen",
      desktop: !0,
      description: `Take one screenshot of the user's main screen to see what they are looking at. Only when the user explicitly asks you to look at their screen (e.g. "look at my screen", "what's on my screen", "help me with this error on screen").`,
      input_schema: { type: "object", properties: {} }
    },
    {
      name: "get_weather",
      description: "Weather and forecast (Open-Meteo). Without place: the user's home place. A card with the forecast is drawn in the chat, so in text give only the gist (now, rest of the day, rain, what to wear) in two or three short sentences. Set save_as_home when the user tells you where they live.",
      input_schema: { type: "object", properties: {
        place: { type: "string", description: 'City or village, optionally with country, e.g. "Utrecht" or "Gent, Belgi\xEB". Empty = home.' },
        days: { type: "integer", description: "1-7 days of forecast, default 3." },
        save_as_home: { type: "boolean" }
      } }
    },
    {
      name: "pc_status",
      desktop: "pcStatus",
      description: `How the user's PC is doing right now: processor load, memory, free disk space per drive, graphics card (load, temperature and video memory for NVIDIA), battery, uptime and the programs using the most memory. Read-only. Use it when asked ("how is my PC doing?", "why is my PC slow?", "how much space do I have left?"). A card with the numbers is drawn; in text give the conclusion and practical advice.`,
      input_schema: { type: "object", properties: {} }
    },
    {
      name: "read_clipboard",
      desktop: "readClipboard",
      description: 'Read the text the user copied (clipboard). Only when they refer to it ("summarise what I just copied", "summarise my clipboard", "translate what I copyde", "fix this code I copied").',
      input_schema: { type: "object", properties: {} }
    },
    {
      name: "write_tool",
      desktop: "devtools",
      description: "Build a modding TOOL for the user on their PC (a program, not a mod): e.g. a pak/utoc lister, a mod packer or installer script, a DataTable CSV converter, a batch renamer, a save backup tool, a config generator, a file-format inspector. Saved in Documents\\Vesper Mods\\_tools\\<name>\\. Prefer JavaScript (CommonJS, .js): it runs on VESPER's built-in Node.js with no install, and can use require('roxykit') (args(), games()/game(name) for game folders VESPER found, walk, backup, Reader/Writer for binary files incl. Unreal FString, hexdump, csv, result()). PowerShell (.ps1) also works; Python only if installed. When the user wants an INTERFACE or an EXECUTABLE (.exe), write it in C# WinForms instead (read modding_guide tool_gui first: C# 5 only, VESPER's colours) and then call build_exe. Include a short README.md (what it does, how to run, arguments). JS and Lua are syntax-checked; on errors nothing is saved and you get the errors to fix. Writing again replaces files with the same path. After writing, test it with run_tool.",
      input_schema: { type: "object", properties: {
        name: { type: "string", description: 'Tool name, e.g. "PakLister".' },
        description: { type: "string", description: "One sentence: what the tool does." },
        entry: { type: "string", description: 'The file to run, e.g. "index.js".' },
        files: { type: "array", items: { type: "object", properties: { path: { type: "string" }, content: { type: "string" } }, required: ["path", "content"] } }
      }, required: ["name", "entry", "files"] }
    },
    {
      name: "build_exe",
      desktop: "devtools",
      description: "Build a C# tool (made with write_tool, .cs files) into a real Windows program: <Name>.exe in the tool's bin folder, with Windows' own C# compiler (no install). gui true = a program with a window (WinForms), false = a console program. Returns compiler errors (file, line, message) to fix with write_tool, then build again. When it succeeds the user gets buttons to start it and to put a shortcut on the desktop.",
      input_schema: { type: "object", properties: { name: { type: "string" }, gui: { type: "boolean" } }, required: ["name"] }
    },
    {
      name: "run_tool",
      desktop: "devtools",
      description: "Run a tool made with write_tool, to test it or do the job. The user sees the command and must click Run (unless they allowed this tool for the session). Returns exit code, output and errors (and any kit.result() JSON). If it fails, fix the code with write_tool and run again; stop after 3 failed attempts and explain. Tools that change game files must back them up first (kit.backup) and should support a --dry-run argument; run with --dry-run first.",
      input_schema: { type: "object", properties: {
        name: { type: "string" },
        args: { type: "array", items: { type: "string" }, description: "Command line arguments." },
        timeout_seconds: { type: "integer", description: "Default 60, max 600." }
      }, required: ["name"] }
    },
    {
      name: "list_tools",
      desktop: "devtools",
      description: "List the modding tools VESPER already built on this PC (name, what it does, entry file), to reuse or improve one instead of starting over.",
      input_schema: { type: "object", properties: {} }
    },
    {
      name: "open_reader",
      desktop: "openReader",
      description: "Open the most recent PDF or 3D model of this chat in VESPER's reader next to the chat, at a given page for a PDF. Use it when you point the user to a specific page or when they ask to see/open the document or model.",
      input_schema: { type: "object", properties: { page: { type: "integer" } } }
    },
    {
      name: "game_tools",
      desktop: "gametools",
      description: "See which modding programs are on this PC: Blender, UAssetGUI, Unreal Engine versions, and the Sparking Zero .usmap mappings. Check this before planning Blender, uasset or Unreal work.",
      input_schema: { type: "object", properties: {} }
    },
    {
      name: "blender_run",
      desktop: "gametools",
      description: 'Make or change 3D models with Blender\'s Python (bpy), run in the background on the PC after the user clicks Run. Write a complete script: start with `import bpy, roxy_bpy as rx`; rx.clear_scene(), rx.material(name, color, metallic, roughness), rx.set_unreal_units(), rx.stats(), and at the end rx.export("<Name>") (writes <Name>.glb, .fbx with Unreal settings, and .blend into the job\'s out folder). Input files the user gave (FBX, OBJ, GLB, .blend) arrive as sys.argv after "--". You get back the log and four renders of the GLB, so check the result yourself and fix the script if it looks wrong (max 3 tries). Read modding_guide blender_py first for patterns and pitfalls.',
      input_schema: { type: "object", properties: {
        name: { type: "string", description: 'Job name, e.g. "Saiyan Pod" (folder in Documents\\Vesper Mods\\Blender).' },
        script: { type: "string", description: "The full Python script." },
        inputs: { type: "array", items: { type: "string" }, description: "Optional full paths of files to open or import." },
        timeout_seconds: { type: "integer", description: "Default 300, max 1200." }
      }, required: ["name", "script"] }
    },
    {
      name: "uasset_json",
      desktop: "gametools",
      description: `Turn an Unreal .uasset (with its .uexp) into JSON with UAssetGUI, or JSON back into a .uasset, after the user clicks Run. to_json copies the asset into Documents\\Vesper Mods\\Assets\\<job> (the original is never changed) and returns a summary (exports; for data tables the row names and the first row). Change values with a small JavaScript tool (write_tool + run_tool, reading and writing that JSON) rather than by hand, then from_json with out_path = the asset's path in the game (e.g. "AT/Content/Parameter/DT_SkillTree.uasset") so the mod folder has the right structure for packing. Engine: "4.27" for Kakarot, "5.1" for Sparking Zero (needs the .usmap mappings). Read modding_guide uasset_json first.`,
      input_schema: { type: "object", properties: {
        action: { type: "string", enum: ["to_json", "from_json"] },
        job: { type: "string", description: 'Job name, the same for to_json and from_json, e.g. "Kakarot skill costs".' },
        file: { type: "string", description: "to_json: full path of the .uasset (e.g. exported with FModel)." },
        engine: { type: "string", description: '"4.27", "5.1", or the game: "kakarot", "sparking_zero".' },
        json: { type: "string", description: "from_json: path of the JSON (default: <job>\\<asset name>.json)." },
        out_path: { type: "string", description: `from_json: the asset's path inside the game, e.g. "AT/Content/Parameter/DT_SkillTree.uasset".` }
      }, required: ["action", "job"] }
    },
    {
      name: "unreal_python",
      desktop: "gametools",
      description: 'Run a Python script inside the Unreal Editor (headless, -run=pythonscript) for a mod project, after the user clicks Run: import FBX models and textures, make materials, fill data tables, rename/move assets, save. Needs the game\'s engine version installed (Kakarot 4.27, Sparking Zero 5.1) and a project named like the game (AT for Kakarot, SparkingZERO for Sparking Zero). Use `import unreal`; print("[roxy] \u2026") for what you want back. Read modding_guide unreal_python first.',
      input_schema: { type: "object", properties: {
        engine: { type: "string", description: '"4.27", "5.1", or the game name.' },
        project: { type: "string", description: "Full path of the .uproject." },
        name: { type: "string", description: "Job name." },
        script: { type: "string" },
        timeout_seconds: { type: "integer", description: "Default 600, max 3600." }
      }, required: ["engine", "project", "name", "script"] }
    },
    {
      name: "make_audio",
      audio: "makeAudio",
      description: `Text to speech as a file: turn text into an audio file spoken by one of the user's voices (their voice from Settings, or a natural Azure voice if they connected one). Use it when the user wants something to listen to or to send: "read this aloud as an mp3", "make an audio file of this summary", "record this text". For reading a reply aloud right now, the app's Read aloud already does that. Write the text the way it should be spoken (no markdown, no lists or code, numbers and abbreviations as they are said). The user gets a player and the file.`,
      input_schema: { type: "object", properties: {
        text: { type: "string", description: "What should be said, up to about 30,000 characters." },
        name: { type: "string", description: 'File name without extension, e.g. "Samenvatting hoofdstuk 3".' },
        rate: { type: "number", description: "Speed, 0.7 to 1.5. Default: the user's speed setting." }
      }, required: ["text", "name"] }
    },
    {
      name: "transcript_file",
      audio: "saveTranscript",
      description: "Save the transcript of the most recent recording or video in this chat (speech to text) as a file: txt (readable, with times and speakers), srt or vtt (subtitles for a video). Use it when the user wants the transcript or subtitles as a file.",
      input_schema: { type: "object", properties: {
        format: { type: "string", enum: ["txt", "srt", "vtt"] },
        name: { type: "string", description: "Optional file name without extension." }
      }, required: ["format"] }
    },
    {
      name: "blueprint_nodes",
      description: `Write Blueprint nodes as the text Unreal copies and pastes, so the user can paste them (Ctrl+V) into a Blueprint graph. Describe the graph as nodes + links; the user gets a card with a Copy button and an outline. Node kinds: event {event:"ReceiveBeginPlay"|"ReceiveTick"|\u2026, class}, custom_event {name, inputs:{Name:type}}, call {function, class:"/Script/Engine.KismetSystemLibrary"\u2026 or self:true}, branch (outputs then = True, else = False; input Condition), sequence {outputs}, get/set {variable, type}, cast {to: class path}, delay (input Duration), comment {text}. Every node: id, x, y, pins: {PinName: default value or {type, value, out}}. links: [["fromId.outputPin", "toId.inputPin"]] (exec pins: then/execute). Use only functions and classes that really exist (engine functions from the UE docs, game classes from the user's dumps). Read modding_guide blueprints first.`,
      input_schema: { type: "object", properties: {
        title: { type: "string", description: 'What these nodes do, e.g. "Heal to full on BeginPlay".' },
        engine: { type: "string", description: '"4.27" (Kakarot) or "5.1" (Sparking Zero). Default 5.1.' },
        graph: { type: "object", properties: { nodes: { type: "array", items: { type: "object" } }, links: { type: "array", items: { type: "array", items: { type: "string" } } } }, required: ["nodes"] }
      }, required: ["title", "graph"] }
    },
    {
      name: "blueprint_read",
      description: 'Turn Blueprint node text the user copied from Unreal (starts with "Begin Object Class=/Script/BlueprintGraph\u2026") into a clear outline: nodes, default values, execution flow and data links. Use it when the user pastes nodes and asks what they do, why it fails, or how to change it.',
      input_schema: { type: "object", properties: { text: { type: "string" } }, required: ["text"] }
    },
    {
      name: "study_link",
      study: !0,
      description: "Read and study a GitHub or Google Drive link the user sends: a repo (overview, file list and the important files), a folder in a repo, a file, a gist, an issue or pull request, a Google Doc/Sheet/Slides, a Drive file (text, code, PDF, image, zip, docx, pptx) or a Drive folder. Use this instead of web_fetch for these links. For a big repo or folder, first read the overview, then ask for exactly the files you need with files (paths) or a folder with path. Tool results are not kept between messages, so for a follow-up question read the needed files again. Set save true on the PC to also save the downloaded file(s) to the user's Downloads\\Vesper folder (e.g. a mod they want to install).",
      input_schema: { type: "object", properties: {
        url: { type: "string" },
        path: { type: "string", description: 'Optional folder inside the repo (e.g. "src/scripts") or a name filter in a Drive folder.' },
        files: { type: "array", items: { type: "string" }, description: "Optional exact files to read: repo paths, or file names in a Drive folder." },
        query: { type: "string", description: 'Optional words for what the user wants to know (e.g. "lua mod hooks"): files with these words in their path are read first.' },
        save: { type: "boolean" }
      }, required: ["url"] }
    },
    {
      name: "save_skill",
      description: "Save or improve one of your own skills: reusable know-how for a kind of task (a modding workflow, a file format, how a library or tool works, the user's way of doing something), written as clear instructions for yourself. The same name replaces that skill with your improved full text (keep what still holds, add what you learned). Synced to all devices.",
      input_schema: { type: "object", properties: {
        name: { type: "string", description: 'Short, specific name, e.g. "Kakarot UE4SS Lua mods" or "Reading .utoc files".' },
        description: { type: "string", description: "One line: when to use this skill." },
        instructions: { type: "string", description: "The skill itself in markdown: when it applies, the steps, key facts and names (only verified ones), pitfalls, small code patterns, and where it came from." },
        source: { type: "string", description: 'Link(s) or "conversation" where the knowledge came from.' }
      }, required: ["name", "description", "instructions"] }
    },
    {
      name: "use_skill",
      description: "Read one of your saved skills (listed in your system prompt) before doing that kind of task.",
      input_schema: { type: "object", properties: { name: { type: "string" } }, required: ["name"] }
    },
    {
      name: "delete_skill",
      description: "Delete one of your skills when the user asks, or when it is wrong or replaced.",
      input_schema: { type: "object", properties: { name: { type: "string" } }, required: ["name"] }
    },
    {
      name: "whatsapp_message",
      description: "Prepare a WhatsApp message for the user. It is shown in the chat; the user can edit it and must confirm; then WhatsApp opens with the text ready and the user taps send. Never say it has been sent. Write the text the way the user would write it.",
      input_schema: { type: "object", properties: { to: { type: "string", description: "Contact name as the user said it, or a phone number. Empty if unknown." }, text: { type: "string" } }, required: ["text"] }
    }
  ], T = {
    en: { days: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] }
  }, WMO = {
    0: "clear",
    1: "mainly clear",
    2: "partly cloudy",
    3: "overcast",
    45: "fog",
    48: "freezing fog",
    51: "light drizzle",
    53: "drizzle",
    55: "dense drizzle",
    56: "freezing drizzle",
    57: "freezing drizzle",
    61: "light rain",
    63: "rain",
    65: "heavy rain",
    66: "freezing rain",
    67: "heavy freezing rain",
    71: "light snow",
    73: "snow",
    75: "heavy snow",
    77: "snow grains",
    80: "showers",
    81: "heavy showers",
    82: "violent showers",
    85: "snow showers",
    86: "heavy snow showers",
    95: "thunderstorm",
    96: "thunderstorm with hail",
    99: "severe thunderstorm with hail"
  };
  function wmo(code) {
    return WMO[code] || String(code);
  }
  function wind(kmh) {
    for (var b = [1, 6, 12, 20, 29, 39, 50, 62, 75, 89, 103, 118], i = 0; i < b.length; i++) if (kmh < b[i]) return i;
    return 12;
  }
  function pad(n) {
    return (n < 10 ? "0" : "") + n;
  }
  function when(ms, lang) {
    var L = T[lang] || T.en, d = new Date(ms);
    return L.days[d.getDay()] + " " + d.getDate() + " " + L.months[d.getMonth()] + " " + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }
  function day(ms, lang) {
    var L = T[lang] || T.en, d = new Date(ms);
    return L.days[d.getDay()] + " " + d.getDate() + " " + L.months[d.getMonth()];
  }
  function parseWhen(s) {
    s = String(s || "").trim();
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3], 9, 0, 0).getTime();
    var t = Date.parse(s);
    return isNaN(t) ? NaN : t;
  }
  function normalizePhone(p) {
    var plus = /^\s*\+/.test(p || ""), d = String(p || "").replace(/\D/g, "");
    return d ? plus ? d : d.indexOf("00") === 0 ? d.slice(2) : d.charAt(0) === "0" ? "31" + d.slice(1) : d : "";
  }
  function localTimeLine() {
    var d = /* @__PURE__ */ new Date(), off = -d.getTimezoneOffset(), sign = off >= 0 ? "+" : "-", tz = "";
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      tz = "";
    }
    return "Current local time: " + d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()) + " (" + ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][d.getDay()] + ", " + (tz ? tz + ", " : "") + "UTC" + sign + pad(Math.floor(Math.abs(off) / 60)) + ":" + pad(Math.abs(off) % 60) + ").";
  }
  function randomInt(n) {
    for (var c = typeof crypto < "u" && crypto ? crypto : typeof require == "function" ? require("crypto").webcrypto : null, max = 4294967296 - 4294967296 % n, buf = new Uint32Array(1); ; )
      if (c.getRandomValues(buf), buf[0] < max) return buf[0] % n;
  }
  function makePassword(length, symbols) {
    var len = Math.round(Number(length) || 20);
    if (len < 8 || len > 64) return { ok: !1, error: "length must be between 8 and 64" };
    var lower = "abcdefghijkmnopqrstuvwxyz", upper = "ABCDEFGHJKLMNPQRSTUVWXYZ", digits = "23456789", sym = "!#$%&*+-=?@^_", all = lower + upper + digits + (symbols ? sym : ""), pick = [lower, upper, digits].concat(symbols ? [sym] : []), out = [];
    for (pick.forEach(function(set) {
      out.push(set.charAt(randomInt(set.length)));
    }); out.length < len; ) out.push(all.charAt(randomInt(all.length)));
    for (var i = out.length - 1; i > 0; i--) {
      var j = randomInt(i + 1), t = out[i];
      out[i] = out[j], out[j] = t;
    }
    return { ok: !0, value: out.join("") };
  }
  function dayNumber(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || "").trim());
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3], t = Date.UTC(y, mo - 1, d), back = new Date(t);
    return back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d ? null : Math.round(t / 864e5);
  }
  function isoOf(n) {
    return new Date(n * 864e5).toISOString().slice(0, 10);
  }
  function dateMath(o) {
    if (o = o || {}, o.add_days != null && o.from) {
      var base = dayNumber(o.from);
      if (base == null) return { ok: !1, error: "from must be YYYY-MM-DD" };
      var add = Math.round(+o.add_days);
      return { ok: !0, value: isoOf(base + add), text: o.from + " " + (add >= 0 ? "+" : "") + add + " days = " + isoOf(base + add) };
    }
    if (o.to) {
      var today = /* @__PURE__ */ new Date(), now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / 864e5, from = o.from ? dayNumber(o.from) : now, target = dayNumber(o.to);
      if (from == null || target == null) return { ok: !1, error: "dates must be YYYY-MM-DD" };
      var diff = target - from, text = diff === 0 ? o.to + " is today." : diff > 0 ? diff + " days until " + o.to + "." : -diff + " days since " + o.to + ".";
      return { ok: !0, value: diff, text };
    }
    return { ok: !1, error: 'give "to" (a date) or "from" with "add_days"' };
  }
  function calculate(expr) {
    var src = String(expr || "").replace(/(\d+(?:\.\d+)?)\s*%\s*of\s*/gi, "($1/100)*").replace(/(\d+(?:\.\d+)?)\s*%/g, "($1/100)").replace(/\s+/g, ""), pos = 0, FN = { sqrt: Math.sqrt, abs: Math.abs, round: Math.round, floor: Math.floor, ceil: Math.ceil, min: Math.min, max: Math.max };
    function fail(m) {
      throw new Error(m);
    }
    function peek() {
      return src.charAt(pos);
    }
    function parseExpr() {
      for (var v2 = parseTerm(); peek() === "+" || peek() === "-"; ) {
        var op = src.charAt(pos++), r = parseTerm();
        v2 = op === "+" ? v2 + r : v2 - r;
      }
      return v2;
    }
    function parseTerm() {
      for (var v2 = parseUnary(); peek() === "*" || peek() === "/"; ) {
        var op = src.charAt(pos++), r = parseUnary();
        op === "/" && r === 0 && fail("division by zero"), v2 = op === "*" ? v2 * r : v2 / r;
      }
      return v2;
    }
    function parseUnary() {
      return peek() === "-" ? (pos++, -parseUnary()) : peek() === "+" ? (pos++, parseUnary()) : parsePow();
    }
    function parsePow() {
      var b = parseAtom();
      return peek() === "^" ? (pos++, Math.pow(b, parseUnary())) : b;
    }
    function parseAtom() {
      var c = peek();
      if (c === "(") {
        pos++;
        var v2 = parseExpr();
        return peek() !== ")" && fail("missing )"), pos++, v2;
      }
      var m = /^\d+(?:\.\d+)?/.exec(src.slice(pos));
      if (m)
        return pos += m[0].length, parseFloat(m[0]);
      var f = /^[a-z]+/.exec(src.slice(pos));
      if (f && FN[f[0]]) {
        pos += f[0].length, peek() !== "(" && fail("expected ( after " + f[0]), pos++;
        for (var args = [parseExpr()]; peek() === ","; )
          pos++, args.push(parseExpr());
        return peek() !== ")" && fail("missing )"), pos++, FN[f[0]].apply(null, args);
      }
      fail('unexpected "' + (c || "end") + '"');
    }
    if (!src) return { ok: !1, error: "empty expression" };
    try {
      var v = parseExpr();
      return pos !== src.length && fail('unexpected "' + src.charAt(pos) + '"'), isFinite(v) || fail("result is not a number"), { ok: !0, value: Math.round(v * 1e10) / 1e10 };
    } catch (e) {
      return { ok: !1, error: e.message };
    }
  }
  var UNITS = {
    length: { m: 1, km: 1e3, cm: 0.01, mm: 1e-3, mi: 1609.344, ft: 0.3048, in: 0.0254, yd: 0.9144 },
    mass: { g: 1, kg: 1e3, lb: 453.59237, oz: 28.349523125 },
    volume: { l: 1, ml: 1e-3, cup: 0.236588, tbsp: 0.0147868, tsp: 492892e-8, gal: 3.785411784, "fl oz": 0.0295735 },
    speed: { "m/s": 1, "km/h": 1 / 3.6, mph: 0.44704 },
    data: { B: 1, KB: 1024, MB: 1024 * 1024, GB: Math.pow(1024, 3), TB: Math.pow(1024, 4) }
  }, TEMP = ["c", "f", "k"];
  function unitKind(u) {
    var k = String(u || "").trim(), lower = k.toLowerCase();
    if (TEMP.indexOf(lower) >= 0) return { kind: "temp", unit: lower };
    for (var kinds = Object.keys(UNITS), i = 0; i < kinds.length; i++)
      for (var names = Object.keys(UNITS[kinds[i]]), j = 0; j < names.length; j++) if (names[j].toLowerCase() === lower) return { kind: kinds[i], unit: names[j] };
    return null;
  }
  function toTemp(v, u) {
    return u === "c" ? v : u === "f" ? (v - 32) * 5 / 9 : v - 273.15;
  }
  function fromTemp(c, u) {
    return u === "c" ? c : u === "f" ? c * 9 / 5 + 32 : c + 273.15;
  }
  function convertUnits(value, from, to) {
    var v = Number(value);
    if (!isFinite(v)) return { ok: !1, error: "no number to convert" };
    var a = unitKind(from), b = unitKind(to);
    if (!a || !b) return { ok: !1, error: 'unknown unit "' + (a ? to : from) + '"' };
    if (a.kind !== b.kind) return { ok: !1, error: a.kind + " cannot become " + b.kind };
    var out;
    a.kind === "temp" ? out = fromTemp(toTemp(v, a.unit), b.unit) : out = v * UNITS[a.kind][a.unit] / UNITS[b.kind][b.unit];
    var rounded = Math.round(out * 1e6) / 1e6;
    return { ok: !0, value: rounded, text: v + " " + from + " = " + rounded + " " + to };
  }
  function create(o) {
    var R = o.records, lang = o.lang || "en";
    async function run(name, input) {
      switch (input = input || {}, name) {
        case "password": {
          var pw = makePassword(input.length, input.symbols !== !1);
          return pw.ok ? "Password: " + pw.value : "Could not make a password: " + pw.error;
        }
        case "date_math": {
          var dm = dateMath(input);
          return dm.ok ? dm.text : "Could not work that out: " + dm.error;
        }
        case "calculate": {
          var r = calculate(input.expression);
          return r.ok ? String(r.value) : "Could not calculate that: " + r.error;
        }
        case "convert_units": {
          var c = convertUnits(input.value, input.from, input.to);
          return c.ok ? c.text : "Cannot convert: " + c.error;
        }
        case "remember": {
          var id = await R.remember(input.fact);
          return id ? "Saved as memory [" + id + "]." : "Nothing to save.";
        }
        case "forget":
          return await R.forget(input.id) ? "Memory removed." : "No memory with that id.";
        case "save_note": {
          if (!String(input.text || "").trim()) return "Empty note, nothing saved.";
          var nid = await R.addNote(input.text, input.title);
          return "Note saved [note:" + nid + "].";
        }
        case "find_notes": {
          var found = R.search(input.query).slice(0, 15);
          return found.length ? found.map(function(r2) {
            var kind = r2.id.split(":")[0], extra = kind === "task" ? (r2.done ? " (done)" : "") + (r2.due ? " due " + when(r2.due, lang) : "") : kind === "rem" ? " at " + when(r2.at, lang) + (r2.done ? " (past)" : "") : "";
            return "[" + r2.id + "] " + kind + extra + ": " + (r2.title ? r2.title + " \u2014 " : "") + String(r2.text).slice(0, 600);
          }).join(`
`) : "Nothing found.";
        }
        case "add_task": {
          if (!String(input.text || "").trim()) return "Empty task, nothing added.";
          var due = input.due ? parseWhen(input.due) : 0, tid = await R.addTask(input.text, isNaN(due) ? 0 : due);
          return "Task added [task:" + tid + "]" + (due && !isNaN(due) ? ", due " + when(due, lang) : "") + ".";
        }
        case "complete_task":
          return await R.setTaskDone(input.id, !0) ? "Task marked done." : "No task with that id.";
        case "delete_item":
          return await R.removeItem(input.id) ? "Deleted." : "Nothing with that id.";
        case "set_reminder": {
          var at = parseWhen(input.at);
          if (isNaN(at)) return "Could not read that time. Ask the user for a clear date and time.";
          if (at < Date.now() - 3e4) return "That time has already passed (now: " + when(Date.now(), lang) + "). Ask the user when they meant.";
          var rid = await R.addReminder(input.text || "Reminder", at);
          return "Reminder set [rem:" + rid + "] for " + when(at, lang) + ". It will appear as a notification on the phone.";
        }
        case "search_chats": {
          if (!o.searchChats) return "Chat search is not available here.";
          var hits = await o.searchChats(String(input.query || ""));
          return !hits || !hits.length ? "No earlier conversations mention that." : hits.slice(0, 8).map(function(h2) {
            return "[" + day(h2.ts, lang) + '] "' + h2.title + '" \u2014 ' + (h2.role === "user" ? "user" : "you") + ": " + h2.snippet;
          }).join(`
`);
        }
        case "sketch_plan":
          return o.showVisual ? !input.phases || !input.phases.length ? "A plan needs at least one phase." : (o.showVisual("plan", input), "The plan is drawn in the chat with buttons to save it as a note or add the steps to the task list. Do not repeat the plan in text; add at most one or two sentences.") : "Drawing is not available here.";
        case "shade_guide": {
          if (!o.showVisual) return "Drawing is not available here.";
          var shown = o.showVisual("shade", input);
          return shown ? "The shading guide is drawn over the user's image, with a values view (light/middle/dark tones). Explain the shading briefly in text; do not list coordinates." : "There is no drawing in this chat yet. Ask the user to attach a photo or scan of their drawing.";
        }
        case "modding_guide": {
          var g = root.RoxyModGuides && root.RoxyModGuides.get(String(input.topic || "").toLowerCase());
          return g || "No notes for that topic. Available: " + (root.RoxyModGuides ? root.RoxyModGuides.topics.join(", ") : "none") + ". Search the web for the game's modding wiki.";
        }
        case "check_lua": {
          if (!root.RoxyLua) return "The checker is not available.";
          var res = root.RoxyLua.check(String(input.code || ""), { dialect: input.dialect });
          return res.ok ? "No syntax errors." : "Syntax error at line " + res.line + ": " + res.message;
        }
        case "write_mod": {
          if (!o.mods) return "Saving mod files only works on the PC.";
          var w = await o.mods.write(input.project, input.files || [], input.game);
          return w.ok ? "Saved " + w.written.length + " files to " + w.dir + `:
` + w.written.map(function(f2) {
            return "- " + f2;
          }).join(`
`) + `
The user sees the project card with an "Open folder" button.` : `Nothing written. Fix these first:
` + (w.problems || []).map(function(p) {
            return "- " + p.path + (p.line ? " line " + p.line : "") + ": " + p.message;
          }).join(`
`);
        }
        case "find_game": {
          if (!o.mods) return "Finding games only works on the PC.";
          var fg = await o.mods.findGames(String(input.name || ""));
          return !fg || fg.error ? "Search failed: " + (fg && fg.error || "unknown") + "." : !fg.found || !fg.found.length ? 'No installed game matches "' + input.name + '" (searched ' + (fg.searched || 0) + " Steam/Epic games). Ask the user for the game folder." : JSON.stringify(fg.found, null, 1);
        }
        case "install_mod": {
          if (!o.mods) return "Installing only works on the PC.";
          var plan = await o.mods.plan(input.project, { gameDir: input.game_dir, kind: input.kind, sub: input.sub });
          if (plan.error) return plan.error;
          var yes = await o.mods.confirm({ project: input.project, dest: plan.dest, kind: input.kind });
          if (!yes) return "The user cancelled; nothing was installed.";
          var ins = await o.mods.install(input.project, { gameDir: input.game_dir, kind: input.kind, sub: input.sub });
          return ins.ok ? "Installed to " + ins.dest + " (" + ins.copied.length + " files)." : "Install failed: " + ins.message;
        }
        case "check_modding": {
          if (!o.scanModding) return "Checking mods only works on the PC.";
          var scan = await o.scanModding();
          if (!scan || scan.error) return "The scan did not work: " + (scan && scan.error || "unknown error") + ".";
          var games = [].concat(scan.games || []), running = [].concat(scan.running || []);
          if (!games.length && !running.length) return "No mod managers or modded games found on this PC (checked Mod Organizer 2, Vortex, r2modman, Thunderstore, CurseForge, Prism Launcher).";
          var lines = ["Scanned " + scan.scannedAt + "."];
          return running.length && lines.push("Running now: " + running.join(", ") + "."), games.forEach(function(g2) {
            lines.push("- " + g2.game + " via " + g2.manager + ": " + g2.mods + " mods, last change " + g2.lastChange + " (" + g2.daysAgo + " days ago). Newest: " + [].concat(g2.newest || []).join(", "));
          }), lines.join(`
`);
        }
        case "look_at_screen": {
          if (!o.captureScreen) return "Looking at the screen only works on the PC.";
          var shot = await o.captureScreen();
          return shot ? [{ type: "image", source: { type: "base64", media_type: "image/jpeg", data: shot } }, { type: "text", text: "Screenshot of the user's main screen (VESPER's own window was hidden)." }] : "Could not take a screenshot.";
        }
        case "set_timer": {
          var secs = Math.round(+input.seconds || 0);
          return secs < 1 || secs > 86400 ? "A timer must be between 1 second and 24 hours." : o.setTimer ? await o.setTimer(secs, String(input.label || "").slice(0, 60)) : "Timers are not available here.";
        }
        case "get_weather": {
          if (!o.weather) return "Weather is not available here.";
          var place = String(input.place || "").trim(), home = o.getHome ? o.getHome() : null, loc = null;
          if (place) {
            var name = place.split(",")[0].trim(), g = await o.weather("https://geocoding-api.open-meteo.com/v1/search?name=" + encodeURIComponent(name) + "&count=5&language=en&format=json");
            if (!g || g.error) return "The weather service could not be reached (" + (g && g.error || "offline") + ").";
            var res = g.results || [], hint = place.split(",").slice(1).join(",").trim().toLowerCase();
            hint && (res = res.filter(function(r2) {
              return (String(r2.country || "") + " " + String(r2.admin1 || "") + " " + String(r2.country_code || "")).toLowerCase().indexOf(hint) >= 0;
            }).concat(res));
            var r0 = res[0];
            if (!r0) return 'No place called "' + place + '" found. Ask the user to spell it or name a nearby city.';
            loc = { name: r0.name, lat: r0.latitude, lon: r0.longitude, country: r0.country || "", region: r0.admin1 || "" }, input.save_as_home && o.setHome && await o.setHome(loc);
          } else if (home && home.lat != null) loc = home;
          else return "I do not know where the user lives yet. Ask which city or village, then call get_weather with that place and save_as_home true.";
          var days = Math.max(1, Math.min(7, Math.round(+input.days || 3))), f = await o.weather("https://api.open-meteo.com/v1/forecast?latitude=" + (+loc.lat).toFixed(3) + "&longitude=" + (+loc.lon).toFixed(3) + "&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,precipitation,is_day&hourly=temperature_2m,precipitation_probability,precipitation,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,sunrise,sunset,wind_speed_10m_max&timezone=auto&forecast_days=" + days);
          if (!f || f.error || !f.current) return "The weather service could not be reached (" + (f && f.error || "no data") + ").";
          for (var c = f.current, h = f.hourly || {}, dl = f.daily || {}, now = String(c.time || "").slice(0, 13), start = Math.max(0, (h.time || []).findIndex(function(t) {
            return String(t).slice(0, 13) >= now;
          })), hours = [], hi = start; hi < Math.min((h.time || []).length, start + 24); hi++) hours.push({ t: h.time[hi], temp: h.temperature_2m[hi], pop: h.precipitation_probability ? h.precipitation_probability[hi] : null, mm: h.precipitation ? h.precipitation[hi] : 0, code: h.weather_code[hi] });
          var dd = (dl.time || []).map(function(t, i) {
            return { date: t, code: dl.weather_code[i], max: dl.temperature_2m_max[i], min: dl.temperature_2m_min[i], pop: dl.precipitation_probability_max ? dl.precipitation_probability_max[i] : null, mm: dl.precipitation_sum ? dl.precipitation_sum[i] : 0, sunrise: dl.sunrise ? dl.sunrise[i] : "", sunset: dl.sunset ? dl.sunset[i] : "", wind: dl.wind_speed_10m_max ? dl.wind_speed_10m_max[i] : null };
          }), card = { place: loc.name + (loc.country && loc.country !== "Netherlands" ? ", " + loc.country : ""), now: { temp: c.temperature_2m, feels: c.apparent_temperature, code: c.weather_code, wind: c.wind_speed_10m, day: c.is_day !== 0 }, hours, days: dd, lang };
          o.showVisual && o.showVisual("weather", card);
          var rainy = hours.slice(0, 12).filter(function(x) {
            return (x.pop || 0) >= 50 || x.mm >= 0.3;
          }).map(function(x) {
            return String(x.t).slice(11, 16);
          });
          return "Weather " + card.place + " (local time " + String(c.time).slice(11, 16) + "): now " + Math.round(c.temperature_2m) + "\xB0C (feels " + Math.round(c.apparent_temperature) + "\xB0C), " + wmo(c.weather_code, "en") + ", wind " + Math.round(c.wind_speed_10m) + " km/h (" + wind(c.wind_speed_10m) + ` Bft).
Next 12 h rain likely at: ` + (rainy.length ? rainy.join(", ") : "none") + `.
` + dd.map(function(d) {
            return d.date + ": " + wmo(d.code, "en") + ", " + Math.round(d.min) + "\u2013" + Math.round(d.max) + "\xB0C, rain " + (d.pop != null ? d.pop + "%" : "?") + " (" + d.mm + " mm), wind max " + Math.round(d.wind || 0) + " km/h, sun " + String(d.sunrise).slice(11) + "\u2013" + String(d.sunset).slice(11);
          }).join(`
`) + (input.save_as_home ? `
Saved ` + loc.name + " as the user's home place." : "") + `
The forecast card is shown; do not list all numbers.`;
        }
        case "pc_status": {
          if (!o.pcStatus) return "This only works on the PC.";
          var st = await o.pcStatus();
          return st ? (o.showVisual && o.showVisual("pc", st), JSON.stringify(st)) : "Could not read the PC status.";
        }
        case "read_clipboard": {
          if (!o.readClipboard) return "This only works on the PC.";
          var clip = String(await o.readClipboard() || "");
          return clip.trim() ? "Clipboard text (" + clip.length + ` characters):
` + clip.slice(0, 3e4) + (clip.length > 3e4 ? `
\u2026(cut)` : "") : "The clipboard is empty (or holds no text, e.g. an image).";
        }
        case "write_tool": {
          if (!o.devtools) return "Tools can only be built on the PC. On the phone, show the code in a code block.";
          var wt = await o.devtools.write(input.name, input.files || [], input.entry, input.description);
          return wt.ok ? "Saved tool " + wt.name + " (" + wt.runtime + ", entry " + wt.entry + ") in " + wt.dir + `:
` + wt.written.map(function(f2) {
            return "- " + f2;
          }).join(`
`) + `
Test it with run_tool.` : `Nothing saved. Fix these first:
` + (wt.problems || []).map(function(p) {
            return "- " + p.path + (p.line ? " line " + p.line : "") + ": " + p.message;
          }).join(`
`);
        }
        case "build_exe": {
          if (!o.devtools || !o.devtools.build) return "Programs can only be built on the PC.";
          var be = await o.devtools.build(input.name, { gui: input.gui !== !1 });
          return be.error ? "Build failed: " + be.error : be.ok ? "Built " + be.exe + (be.gui ? " (window program)" : " (console program)") + (be.warnings ? ", " + be.warnings + " warnings" : "") + ". The user has Start / Open folder / Desktop shortcut buttons. Test it with run_tool if useful (a window program just starts)." : `Compiler errors (C# 5). Fix them with write_tool and build again:
` + (be.errors && be.errors.length ? be.errors.slice(0, 30).map(function(e) {
            return "- " + e.file + " line " + e.line + ": " + e.code + " " + e.message;
          }).join(`
`) : String(be.output || "").slice(0, 4e3));
        }
        case "run_tool": {
          if (!o.devtools) return "Tools can only run on the PC.";
          var ti = await o.devtools.info(input.name);
          if (!ti) return "No tool called " + input.name + ". Use list_tools or write it first.";
          var targs = (input.args || []).map(String), go = await o.devtools.confirmRun({ name: ti.name, entry: ti.entry, runtime: ti.runtime, args: targs, dir: ti.dir, description: ti.description });
          if (!go) return "The user did not run the tool.";
          var rr = await o.devtools.run(ti.name, targs, input.timeout_seconds);
          return rr.error ? "Could not run: " + rr.error : "Exit code " + rr.code + (rr.timedOut ? " (stopped: time limit)" : "") + " after " + (rr.ms / 1e3).toFixed(1) + " s." + (rr.result ? `
Result JSON: ` + JSON.stringify(rr.result).slice(0, 4e3) : "") + `
--- output ---
` + (rr.stdout || "(none)").slice(0, 2e4) + (rr.stderr ? `
--- errors ---
` + rr.stderr.slice(0, 12e3) : "") + `
The user sees the output in the chat; summarise what matters instead of repeating it.`;
        }
        case "list_tools": {
          if (!o.devtools) return "Tools live on the PC.";
          var lt = await o.devtools.list();
          return lt.length ? lt.map(function(t) {
            return "- " + t.name + " (" + t.runtime + ", " + t.entry + ", " + String(t.updated).slice(0, 10) + "): " + (t.description || "");
          }).join(`
`) : "No tools built yet.";
        }
        case "game_tools": {
          if (!o.gametools) return "Only on the PC.";
          var gs = await o.gametools.status();
          return "Blender: " + (gs.blender || "not found") + `
UAssetGUI: ` + (gs.uassetgui || "not found (download from github.com/atenfyr/UAssetGUI releases and put it in Downloads, or pick it in Settings > Modding tools)") + `
Unreal Engine: ` + (gs.engines.length ? gs.engines.map(function(e) {
            return e.version + " (" + e.dir + ")";
          }).join(", ") : "none installed") + `
Sparking Zero .usmap mappings: ` + (gs.mappings.sparking_zero || "not set") + `
Needed engines: Kakarot UE 4.27, Sparking Zero UE 5.1 (Epic Games Launcher > Unreal Engine > Library > + > pick the version).`;
        }
        case "blender_run":
          return o.gametools ? await o.gametools.blender(String(input.name || "model"), String(input.script || ""), input.inputs || [], input.timeout_seconds) : "Blender runs on the PC.";
        case "uasset_json":
          return o.gametools ? await o.gametools.uasset(input.action, input) : "Only on the PC.";
        case "unreal_python":
          return o.gametools ? await o.gametools.unreal(input) : "Only on the PC.";
        case "make_audio": {
          if (!o.makeAudio) return "Making audio files is not available here.";
          var spoken = root.RoxyAudio ? root.RoxyAudio.plain(input.text) : String(input.text || "");
          if (!spoken) return "There is no text to speak.";
          var ma = await o.makeAudio({ text: spoken.slice(0, 3e4), name: String(input.name || "VESPER").slice(0, 80), language: input.language === "en" || input.language === "nl" ? input.language : "", rate: +input.rate || 0 });
          return !ma || !ma.ok ? "Could not make the audio: " + (ma && ma.error || "unknown error") + "." : "Made " + ma.file + " (" + (ma.seconds ? Math.floor(ma.seconds / 60) + ":" + ("0" + Math.round(ma.seconds % 60)).slice(-2) + ", " : "") + "voice " + ma.voice + ")" + (ma.where ? ", saved in " + ma.where : "") + ". The user has a player and the file in the chat; say so in one short sentence." + (spoken.length > 3e4 ? " Only the first 30,000 characters were used." : "");
        }
        case "transcript_file": {
          if (!o.saveTranscript) return "Saving transcripts is not available here.";
          var tf = await o.saveTranscript(input.format === "srt" || input.format === "vtt" ? input.format : "txt", String(input.name || "").slice(0, 80));
          return !tf || !tf.ok ? tf && tf.error || "There is no recording with a transcript in this chat." : "Saved " + tf.file + (tf.where ? " in " + tf.where : "") + " (" + tf.lines + " lines). Tell the user in one short sentence.";
        }
        case "blueprint_nodes": {
          if (!root.RoxyBlueprint) return "Blueprint support is not loaded.";
          var bp = root.RoxyBlueprint.toPaste(input.graph || {}, { engine: input.engine || "5.1" });
          if (!bp.nodes) return "No valid nodes: " + bp.warnings.join("; ");
          var outline = root.RoxyBlueprint.read(bp.text).outline;
          return o.showVisual && o.showVisual("bpnodes", { title: String(input.title || "Blueprint nodes"), engine: input.engine || "5.1", text: bp.text, outline, warnings: bp.warnings }), "Made " + bp.nodes + " nodes for UE " + (input.engine || "5.1") + ". The user has a Copy button: in the Blueprint editor, click in the graph and press Ctrl+V, then Compile; if a node shows a warning, right-click it > Refresh Node." + (bp.warnings.length ? `
Warnings: ` + bp.warnings.join("; ") : "") + `
Outline (as Unreal will read it):
` + outline + `
Do not repeat the text in your reply.`;
        }
        // VESPER's own web tools, used by the free models (Claude searches on Anthropic's servers).
        case "web_search": {
          if (!o.webSearch) return "Web search is not available here.";
          var q = String(input.query || "").trim();
          return q ? await o.webSearch(q) : "Give a search query.";
        }
        case "web_fetch": {
          if (!o.webFetch) return "Reading web pages is not available here.";
          var wu = String(input.url || "").trim();
          return !root.RoxyAI || !root.RoxyAI.publicUrl(wu) ? "That is not a public web address." : await o.webFetch(wu);
        }
        case "blueprint_read": {
          if (!root.RoxyBlueprint) return "Blueprint support is not loaded.";
          var rd = root.RoxyBlueprint.read(String(input.text || ""));
          return rd.nodes.length ? rd.outline : "No Blueprint nodes found in that text.";
        }
        case "study_link": {
          if (!o.study) return "Reading links is not available here.";
          var st = await o.study(String(input.url || ""), { path: input.path, files: Array.isArray(input.files) ? input.files.slice(0, 40) : null, query: input.query || "", save: !!input.save });
          if (!st || !st.ok) return st && st.text || "Could not read that link.";
          var parts = st.parts.slice();
          return parts.push({ type: "text", text: (st.saved && st.saved.length ? "Saved on the PC: " + st.saved.join(", ") + `
` : "") + "If this taught you something reusable (how a mod kit, file format, API or workflow works), offer to keep it as a skill (save_skill), or improve an existing one." }), parts;
        }
        case "save_skill": {
          var sk = await R.saveSkill({ name: input.name, description: input.description, body: input.instructions, source: input.source });
          return sk ? (o.onSkill && o.onSkill(input.name, sk.updated), (sk.updated ? 'Improved skill "' + input.name + '" (version ' + sk.version + ")." : 'Saved new skill "' + input.name + '".') + " Tell the user in one short sentence.") : "A skill needs a name and instructions.";
        }
        case "use_skill": {
          var found = R.findSkill(input.name);
          return found ? (R.usedSkill(found.id), "# Skill: " + found.name + " (v" + (found.version || 1) + `)
` + found.body + (found.sources && found.sources.length ? `

Sources: ` + found.sources.join(", ") : "")) : 'No skill called "' + input.name + '". Your skills: ' + (R.skills().map(function(x) {
            return x.name;
          }).join(", ") || "none yet") + ".";
        }
        case "delete_skill": {
          var gone = await R.removeSkill(input.name);
          return gone ? 'Deleted skill "' + gone + '".' : 'No skill called "' + input.name + '".';
        }
        case "open_reader": {
          if (!o.openReader) return "The reader is not available here.";
          var opened = o.openReader(input.page ? Math.max(1, Math.round(+input.page)) : 0);
          return opened ? "Opened " + opened.name + (input.page && opened.kind === "pdf" ? " at page " + input.page : "") + " in the reader." : "There is no PDF or 3D model in this chat that is stored on this device.";
        }
        case "whatsapp_message": {
          var to = String(input.to || "").trim(), contacts = [];
          if (to && /\d{6,}/.test(to.replace(/\D/g, ""))) contacts = [{ name: to, phone: normalizePhone(to) }];
          else if (to && o.findContacts) {
            try {
              contacts = await o.findContacts(to) || [];
            } catch {
              contacts = [];
            }
            contacts = contacts.map(function(c2) {
              return { name: c2.name, phone: normalizePhone(c2.phone) };
            }).filter(function(c2) {
              return c2.phone;
            });
          }
          var res = await o.confirmMessage({ to, text: String(input.text || ""), contacts });
          if (!res || !res.ok) return "The user cancelled; nothing was sent.";
          var url = "https://wa.me/" + (res.phone || "") + "?text=" + encodeURIComponent(res.text);
          return o.openUrl(url), "WhatsApp opened with the message ready" + (res.phone ? " in the chat with " + (res.name || to) : "; the user picks the contact there") + ". The user still has to press send.";
        }
      }
      return "Unknown tool.";
    }
    function context() {
      var lines = [], tasks = R.tasks(!1).slice(0, 25);
      tasks.length && (lines.push("Open tasks:"), tasks.forEach(function(t) {
        lines.push("- [task:" + t.id.slice(5) + "] " + t.text + (t.due ? " (due " + when(t.due, lang) + ")" : ""));
      }));
      var rems = R.reminders(!1).slice(0, 10);
      return rems.length && (lines.push("Upcoming reminders:"), rems.forEach(function(r) {
        lines.push("- [rem:" + r.id.slice(4) + "] " + when(r.at, lang) + ": " + r.text);
      })), lines.join(`
`);
    }
    function definitions() {
      return DEFS.filter(function(d) {
        return (!d.desktop || (d.desktop === !0 ? o.captureScreen : o[d.desktop])) && (!d.study || o.study) && (!d.audio || o[d.audio]);
      }).map(function(d) {
        var c = Object.assign({}, d);
        return delete c.desktop, delete c.study, delete c.audio, c;
      });
    }
    function skillsList() {
      return R.skills ? R.skills().map(function(x) {
        return { name: x.name, description: x.description || "" };
      }) : [];
    }
    return { definitions, run, context, skills: skillsList };
  }
  function searchChatList(chats, query) {
    var words = String(query || "").toLowerCase().split(/\s+/).filter(function(w) {
      return w.length > 1;
    });
    if (!words.length) return [];
    var out = [];
    return (chats || []).forEach(function(c) {
      !c || !c.messages || /^(mem|use|cfg|note|task|rem|skill):/.test(c.id) || c.messages.forEach(function(m) {
        var t = String(m.content || ""), low = t.toLowerCase(), score = 0;
        if (words.forEach(function(w) {
          low.indexOf(w) >= 0 && score++;
        }), !(!score || score < Math.min(2, words.length))) {
          var at = low.indexOf(words[0]);
          at < 0 && (at = 0);
          var from = Math.max(0, at - 80);
          out.push({
            chatId: c.id,
            title: c.title || "",
            ts: m.ts || c.updated || 0,
            role: m.role,
            score,
            snippet: (from ? "\u2026" : "") + t.slice(from, from + 260).replace(/\s+/g, " ") + (t.length > from + 260 ? "\u2026" : "")
          });
        }
      });
    }), out.sort(function(a, b) {
      return b.score - a.score || b.ts - a.ts;
    }), out.slice(0, 20);
  }
  function instant(text, lang) {
    var t = String(text || "").toLowerCase().replace(/[?!.,]/g, " ").replace(/\b(roxy|vesper|hey|please|now|just)\b/g, " ").replace(/\s+/g, " ").trim(), d = /* @__PURE__ */ new Date();
    if (/^(what time is it|what's the time|whats the time|what is the time|time)$/.test(t))
      return "It's " + pad(d.getHours()) + ":" + pad(d.getMinutes()) + ".";
    if (/^(what day is it( today)?|what's the date( today)?|whats the date( today)?|what is the date( today)?)$/.test(t)) {
      var full = d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
      return "It's " + full + ".";
    }
    return null;
  }
  function quickCommand(text) {
    var t = String(text || "").toLowerCase().replace(/[.,!?¿¡'"“”]/g, " ").replace(/\b(roxy|vesper|hey|ok|okay|please|just)\b/g, " ").replace(/\s+/g, " ").trim();
    return t ? /^(stop|cancel|never ?mind|be quiet|shut up|quiet)$/.test(t) ? "stop" : /^(new chat|new conversation|start over)$/.test(t) ? "new" : /^(repeat|repeat that|say that again|what did you say)$/.test(t) ? "repeat" : null : null;
  }
  function stamp(voice) {
    var d = /* @__PURE__ */ new Date(), off = -d.getTimezoneOffset(), sign = off >= 0 ? "+" : "-", tz = "";
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      tz = "";
    }
    return "[" + ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getDay()] + " " + d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()) + " " + (tz ? tz + " " : "") + "UTC" + sign + pad(Math.floor(Math.abs(off) / 60)) + ":" + pad(Math.abs(off) % 60) + (voice ? " \xB7 spoken" : "") + "]";
  }
  root.RoxyTools = { makePassword, dateMath, calculate, convertUnits, wmo, create, stamp, quickCommand, instant, searchChatList, when, day, parseWhen, normalizePhone };
})(typeof window < "u" ? window : globalThis);
