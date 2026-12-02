(function(root) {
  "use strict";
  var G = {};
  G.ue4ss_lua = [
    "UE4SS LUA MODS (Unreal Engine 4/5 games, no editor needed)",
    "Install UE4SS (github.com/UE4SS-RE/RE-UE4SS) into <Game>/<Project>/Binaries/Win64/. Since UE4SS 3.x the files sit in Binaries/Win64/ue4ss/ (older: directly in Win64/).",
    'Mod layout: <Win64>/ue4ss/Mods/<ModName>/Scripts/main.lua  (+ optional enabled.txt in <ModName>/ to enable it, or a line "<ModName> : 1" in Mods/mods.txt).',
    "Core API:",
    '- RegisterHook("/Script/Module.Class:FunctionName", function(Context, ...) ... end)  -- params are RemoteUnrealParam: use :get(). Returns preId, postId (UnregisterHook to remove). Blueprint functions only after the BP class is loaded (hook inside NotifyOnNewObject or after ClientRestart).',
    "- RegisterKeyBind(Key.F5, { ModifierKey.CONTROL }, function() ... end)  (keybind callbacks run off the game thread: wrap game changes in ExecuteInGameThread).",
    '- FindFirstOf("ClassName"), FindAllOf("ClassName") (may return nil), StaticFindObject("/Script/Engine.Default__GameplayStatics") / full object path.',
    '- NotifyOnNewObject("/Script/Engine.Character", function(obj) ... end)',
    "- ExecuteInGameThread(fn), ExecuteWithDelay(ms, fn), LoopAsync(ms, function() ... return true end) -- return true stops the loop.",
    '- RegisterConsoleCommandHandler("cmd", function(FullCommand, Parameters) return true end)',
    '- Objects: always check obj and obj:IsValid(). Properties: obj.PropertyName (read/write). UFunctions: obj:FunctionName(args). FName("x"), FText("x"). print() goes to UE4SS.log and the console.',
    '- local UEHelpers = require("UEHelpers")  -> UEHelpers.GetPlayerController(), GetWorld(), GetGameplayStatics(), GetKismetSystemLibrary().',
    "Find class/function names: UE4SS Live View (F10 with GUI console on) or the object dumper (CTRL+J writes UE4SS_ObjectDump.txt); C++ header dump and .usmap via UE4SS keybinds (see UE4SS-settings.ini).",
    "Template:",
    'local MOD = "[MyMod]"',
    'local function log(...) print(MOD .. " " .. string.format(...) .. "\\n") end',
    "RegisterKeyBind(Key.F6, function()",
    "  ExecuteInGameThread(function()",
    '    local pc = FindFirstOf("PlayerController")',
    "    if not pc or not pc:IsValid() or not pc.Pawn:IsValid() then return end",
    "    local move = pc.Pawn.CharacterMovement",
    "    move.MaxWalkSpeed = move.MaxWalkSpeed * 1.5",
    '    log("speed %.0f", move.MaxWalkSpeed)',
    "  end)",
    "end)"
  ].join(`
`), G.ue5_pak = [
    "UE5 PAK / ASSET MODS",
    "1. Find the game's exact UE version (exe Properties > Details, the UE4SS log, or FModel). Install that Unreal Engine version from the Epic launcher.",
    "2. Look at game assets with FModel (needs the AES key if the paks are encrypted, and a .usmap mappings file for UE5 games with unversioned properties: dump it with UE4SS).",
    "3. Create a blank UE project with the SAME project name as the game's internal project (folder above Binaries/Content), recreate the same folder paths, add/replace assets with identical names.",
    '4. Project Settings > Packaging: "Use Pak File" on, "Use Io Store" on if the game ships .utoc/.ucas (most UE5 games), "Generate Chunks" on; assign assets to a chunk with a Primary Asset Label (chunk id e.g. 100).',
    "5. Package (Windows, Shipping). Take pakchunk100-Windows.pak/.utoc/.ucas from the output, rename to MyMod_P.pak/.utoc/.ucas (the _P suffix gives priority).",
    "6. Put all three in <Game>/<Project>/Content/Paks/~mods/ (create ~mods). Alternative packers: UnrealPak.exe (Engine/Binaries/Win64) or retoc for IoStore.",
    'Tip: a .bat with UnrealPak: "<UE>\\Engine\\Binaries\\Win64\\UnrealPak.exe" "%~dp0MyMod_P.pak" -create="%~dp0filelist.txt" -compress',
    "Only replace assets you need; keep a backup; game updates can break pak mods (rebuild with the new version)."
  ].join(`
`), G.ue5_blueprint = [
    "UE5 BLUEPRINT (LOGIC) MODS with UE4SS BPModLoader",
    "1. Same UE version and project name as the game (see ue5_pak).",
    "2. In the editor create Content/Mods/<ModName>/ModActor (Blueprint, parent Actor). BPModLoader spawns it when a level loads, so put your logic in its BeginPlay (check the BPModLoaderMod readme of your UE4SS version for the extra events it calls).",
    "3. To call game classes, create dummy Blueprint/C++ classes with the same path and names (generate them from the UE4SS header dump / UHT dump) so references resolve in the cooked game.",
    "4. Cook and package into its own chunk, rename the result to <ModName>.pak (+ .utoc/.ucas for IoStore games), place in <Game>/<Project>/Content/Paks/LogicMods/ (create it). UE4SS with BPModLoaderMod enabled (default) loads it.",
    '5. Lua can talk to it: FindFirstOf("ModActor_C") from a UE4SS Lua mod, then call its custom events with :EventName().'
  ].join(`
`), G.factorio = [
    "FACTORIO MODS (Lua 5.2)",
    "Folder: %APPDATA%\\Factorio\\mods\\<name>\\ (or <name>_<version>\\ or a zip <name>_<version>.zip).",
    'info.json: { "name": "my-mod", "version": "0.1.0", "title": "My Mod", "author": "VESPER", "factorio_version": "2.0", "dependencies": ["base >= 2.0"] }',
    'data.lua: prototypes via data:extend({ { type = "item", name = "...", ... } }). control.lua: runtime with script.on_event(defines.events.on_player_created, function(event) ... end), script.on_init, script.on_configuration_changed.',
    "Persistent data: `storage` in 2.0 (was `global` in 1.1). Players: game.get_player(event.player_index). Locale: locale/en/strings.cfg. Docs: lua-api.factorio.com (check the version)."
  ].join(`
`), G.gmod = [
    "GARRY'S MOD (GLua, Lua 5.1 + extras like != and //)",
    "Addon: garrysmod/addons/<name>/lua/autorun/ (shared), lua/autorun/server/, lua/autorun/client/. addon.json for Workshop.",
    'Hooks: hook.Add("PlayerSpawn", "MyAddon.Spawn", function(ply) ... end). Networking: util.AddNetworkString, net.Start/net.Send/net.Receive. SWEP: lua/weapons/<class>/shared.lua with SWEP.PrintName, SWEP:PrimaryAttack(). ENT: lua/entities/<class>/{shared,init,cl_init}.lua.',
    "Note: GLua syntax extras (!=, &&, ||, //, /* */, continue) are fine in GMod but not standard Lua; the checker may flag them."
  ].join(`
`), G.balatro = [
    "BALATRO MODS (L\xD6VE / Lua 5.1, Steamodded + Lovely)",
    'Install Lovely injector (version.dll next to Balatro.exe) and Steamodded into %AppData%\\Balatro\\Mods\\. Your mod: %AppData%\\Balatro\\Mods\\<ModName>\\ with a manifest <ModName>.json { "id": "mymod", "name": "My Mod", "author": ["Bas"], "description": "...", "prefix": "mym", "main_file": "main.lua", "version": "1.0.0", "dependencies": ["Steamodded (>=1.0.0~BETA)"] }.',
    'Joker: SMODS.Joker{ key = "bonus", loc_txt = { name = "Bonus", text = { "{C:mult}+#1#{} Mult" } }, config = { extra = { mult = 4 } }, rarity = 1, cost = 4, atlas = "mymod", pos = { x = 0, y = 0 },',
    "  loc_vars = function(self, info_queue, card) return { vars = { card.ability.extra.mult } } end,",
    "  calculate = function(self, card, context) if context.joker_main then return { mult = card.ability.extra.mult } end end }",
    'Sprites: SMODS.Atlas{ key = "mymod", path = "jokers.png", px = 71, py = 95 } with assets/1x and assets/2x folders. API changes often: check the Steamodded wiki.'
  ].join(`
`), G.cyberpunk_cet = [
    "CYBERPUNK 2077 \u2013 Cyber Engine Tweaks (Lua)",
    "Folder: <Game>/bin/x64/plugins/cyber_engine_tweaks/mods/<ModName>/init.lua",
    'registerForEvent("onInit", function() ... end), "onUpdate" (deltaTime), "onDraw" (ImGui), "onOverlayOpen"/"onOverlayClose". Game objects: Game.GetPlayer(), Game.GetStatsSystem(). Hotkeys: registerHotkey("id", "Label", function() ... end).',
    "For REDscript/TweakXL/ArchiveXL mods use those tools instead; WolvenKit for assets."
  ].join(`
`), G.zomboid = [
    "PROJECT ZOMBOID (Lua 5.1 via Kahlua)",
    "Mod: %UserProfile%\\Zomboid\\mods\\<ModName>\\mod.info (name=, id=, description=, poster=) and media/lua/{client,server,shared}/. Build 42 expects files under a 42/ subfolder (common/ for shared assets).",
    'Events: Events.OnGameStart.Add(fn), Events.OnPlayerUpdate.Add(function(player) ... end). getPlayer(), getText("IGUI_..."). Translations in media/lua/shared/Translate/EN/.'
  ].join(`
`), G.wow = [
    "WORLD OF WARCRAFT ADDONS (Lua 5.1)",
    'Interface/AddOns/<Name>/<Name>.toc: "## Interface: <current interface number>", "## Title: Name", "## SavedVariables: NameDB", then the .lua files to load.',
    'local f = CreateFrame("Frame"); f:RegisterEvent("PLAYER_LOGIN"); f:SetScript("OnEvent", function(self, event, ...) end). Slash commands: SLASH_NAME1 = "/name"; SlashCmdList.NAME = function(msg) end.'
  ].join(`
`), G.noita = [
    "NOITA MODS (Lua 5.1)",
    'Noita/mods/<name>/mod.xml (<Mod name="..." description="..."></Mod>) and init.lua with callbacks like OnPlayerSpawned(player_entity), OnWorldPostUpdate(). Append to game files with ModLuaFileAppend("data/scripts/gun/gun_actions.lua", "mods/<name>/files/actions.lua").'
  ].join(`
`), G.love = [
    "L\xD6VE (love2d) GAMES",
    'main.lua with love.load(), love.update(dt), love.draw(), love.keypressed(key). conf.lua: function love.conf(t) t.window.title = "..." end. Run: drag the folder onto love.exe.'
  ].join(`
`), G.roblox = [
    "ROBLOX (Luau)",
    'Scripts live in Roblox Studio: Script (server, ServerScriptService), LocalScript (client, StarterPlayerScripts), ModuleScript (require). Services: game:GetService("Players"), RunService, ReplicatedStorage, RemoteEvent:FireServer/OnServerEvent.',
    "Use the Luau checker dialect (types, +=, continue). Never trust the client: validate RemoteEvent input on the server."
  ].join(`
`), G.sparking_zero = [
    "DRAGON BALL: SPARKING! ZERO (Unreal Engine 5, PC only)",
    'Folders (Steam: right-click > Manage > Browse local files): the internal project is "SparkingZERO". Exe: SparkingZERO\\Binaries\\Win64\\SparkingZERO-Win64-Shipping.exe. Paks: SparkingZERO\\Content\\Paks\\.',
    'Before any mod loads, install the "UTOC Signature Bypass Patch for Sparking Zero" (Nexus Mods, by DeathChaosV2) into SparkingZERO\\Binaries\\Win64\\: the game otherwise refuses .utoc/.ucas without a valid .sig.',
    "PAK MODS (costumes, models, textures, UI, stages): IoStore, so each mod is a .pak + .utoc + .ucas triple. Name them <ModName>_P.* and put them in SparkingZERO\\Content\\Paks\\~mods\\ (create ~mods). Build them as in ue5_pak: Unreal Engine of the SAME version as the game (read it from the exe ProductVersion with find_game, or from the UE4SS log), a project named SparkingZERO, the same asset paths as in the game, cooked with IoStore on. Browse/export game assets with FModel (needs the game's AES key and a .usmap mappings file; the Sparking Zero modding community shares both).",
    "LUA MODS (gameplay tweaks, keybinds, debug): install UE4SS for Sparking Zero into SparkingZERO\\Binaries\\Win64\\, then mods go to Binaries\\Win64\\ue4ss\\Mods\\<ModName>\\Scripts\\main.lua (or Binaries\\Win64\\Mods\\ for older UE4SS). Find class and function names with the UE4SS object dump / Live View; never guess them \u2013 ask the user to dump if needed. Use RegisterHook on functions you found, ExecuteInGameThread for changes.",
    "BLUEPRINT (LOGIC) MODS: via UE4SS BPModLoader into SparkingZERO\\Content\\Paks\\LogicMods\\ (see ue5_blueprint).",
    "MUSIC/AUDIO: the community uses Reloaded II + Ryo Framework (audio replacement) instead of paks.",
    "Mod managers: Vortex has a Sparking Zero extension (pak ~mods, UE4SS Scripts, LogicMods); Unverum is also used.",
    "IMPORTANT: mods are for offline play. Using them online (ranked/player matches) risks a ban; tell the user to disable mods (move ~mods away) before playing online. Game updates can break mods and the bypass patch: update them after each patch.",
    "",
    "TOOLING (tools VESPER can build with write_tool, JavaScript + roxykit; test with run_tool):",
    '- ModInstaller: copies a mod triple (X_P.pak/.utoc/.ucas, also .sig if present) into SparkingZERO\\Content\\Paks\\~mods\\ (from kit.game("sparking zero").paks), renames to the _P suffix, refuses incomplete triples, backs up files it would overwrite, supports --dry-run and --uninstall=<name> (moves files to ~mods_disabled, never deletes).',
    "- ModsReport / ConflictCheck: lists everything in ~mods and LogicMods with sizes and dates, flags missing .utoc/.ucas partners, duplicate names and files that differ only by case; reports whether the UTOC bypass dll seems present in Binaries\\Win64 (by file name the user gives). Content-level conflicts need the asset list: only attempt that after inspecting a real .utoc with a hexdump tool, and say it is experimental.",
    "- DumpSearch: searches a UE4SS object dump (UE4SS_ObjectDump.txt, or the Live View export) for classes, functions and properties by words or regex, printing full paths ready for RegisterHook/FindFirstOf; can write a starter main.lua with RegisterHook stubs for the chosen functions. This is the fastest way to get real names for Sparking Zero Lua mods.",
    "- LuaModScaffold: creates ue4ss\\Mods\\<Name>\\Scripts\\main.lua + enabled.txt + a config.lua with options, keybinds and an in-game print of the version, then runs check_lua on it.",
    "- Wrappers for community CLI tools the user already has (ask for the path, never download them yourself): retoc (converts between legacy .pak and IoStore .utoc/.ucas; check `retoc --help` for the exact commands and the UE version flag, e.g. UE5_1) and repak (packs/unpacks .pak). A wrapper builds the command, runs it with execFileSync, checks the outputs exist and installs them with ModInstaller.",
    "- FModel export helpers: rename/organise exported files, convert exported JSON DataTables to CSV (kit.csv) for editing and back.",
    "Binary formats: IoStore .utoc/.ucas and UE5 .uasset layouts depend on the exact engine version; read the header with kit.Reader and print a kit.hexdump before relying on any offsets, and keep unknown parts byte-for-byte when writing."
  ].join(`
`), G.dbz_kakarot = [
    "DRAGON BALL Z: KAKAROT (Unreal Engine 4, PC)",
    'Folders: Steam\\steamapps\\common\\DRAGON BALL Z KAKAROT\\. The internal project is "AT". Exe in AT\\Binaries\\Win64\\. Paks: AT\\Content\\Paks\\.',
    "Engine: since the HD update the game runs on UE 4.27 (classic .pak files, no IoStore .utoc/.ucas). Older guides, projects and tool presets made for UE 4.21 are from before that update and do not match the current game. If in doubt, confirm with find_game (exe product version) or the UE4SS log.",
    "PAK MODS (data tables, textures, models, UI): put <ModName>_P.pak in AT\\Content\\Paks\\~mods\\ (create ~mods). Mods that change the same files conflict; only one wins.",
    "Data-table mods (skills, items, stats): extract the game pak, edit the .uasset tables (e.g. AT/Content/Parameter/DT_SkillTree, AT/Content/Parameter/Item/ItemTableHeal) with a uasset editor (the community uses Asset Editor by kaiheilos; UAssetGUI also works for UE 4.27), save into a folder that recreates the path under AT/, then pack the AT folder (UnrealPak from UE 4.27, or the editor's package function) into one .pak outside that folder. To add rows: copy an existing row, rename it, re-import.",
    "Browse assets with FModel (set the UE version to 4.27 for this game; supply the AES key if FModel asks).",
    'LUA MODS: UE4SS works with Kakarot (community mods use UE4SS 3.x). Install it into AT\\Binaries\\Win64\\. Depending on the UE4SS build, mods live in AT\\Binaries\\Win64\\Mods\\<ModName>\\Scripts\\main.lua (enable with "<ModName> : 1" in Mods\\mods.txt) or in the ue4ss\\Mods\\ subfolder for newer builds: find_game tells which. UE4SS bundles Lua 5.4. Ctrl+R in the UE4SS console hot-reloads Lua mods while the game runs. Get class/function names from the UE4SS object dump, never guess them.',
    "Mods are for single-player; back up your saves before testing mods that change progression.",
    "",
    "TOOLING (tools VESPER can build with write_tool, JavaScript + roxykit; test with run_tool):",
    '- PakInfo: reads the footer at the end of a .pak (search backwards for the magic 0x5A6F12E1 as u32 LE; then version, index offset and size as int64; newer versions put an encryption-key GUID and an "index encrypted" flag before the magic and compression names after it). Report version and whether the index is encrypted. Only list file names when the index is NOT encrypted (most mod paks); game paks may need the AES key, which the tool must not try to guess.',
    '- ConflictCheck: for every unencrypted pak in AT\\Content\\Paks\\~mods (kit.game("kakarot").paks + "~mods"), list the asset paths it contains and report files changed by more than one mod and which one wins (load order: later/alphabetically higher _P names usually override; say this is a rule of thumb).',
    `- PakBuilder: wraps UnrealPak.exe from the user's UE 4.2x install (ask for the engine path): writes a response file with one line per file: "<full path on disk>" "../../../AT/Content/<same relative path>", runs UnrealPak <Out>_P.pak -create=<file> with execFileSync, checks the result and installs it into ~mods with a backup. Supports --dry-run.`,
    "- ModInstaller / ModToggle: copies <Name>_P.pak into ~mods, or moves it to ~mods_disabled and back (never deletes), with backups.",
    "- DataTable helpers: convert UAssetGUI JSON exports of tables (skills, items, stats) to CSV for Excel and back (kit.csv), keeping unknown fields untouched; batch-change a column (e.g. multiply damage by 1.5) with a --dry-run diff first. If the user has UAssetGUI, a wrapper can call its command line (check its README for the exact tojson/fromjson syntax and engine version argument).",
    "- SaveBackup: copies the Kakarot save folder (ask the user where it is or search their AppData/Documents for a folder named after the game/AT) into Documents\\Vesper Mods\\_backups\\<date>.",
    "- DumpSearch / LuaModScaffold: as for Sparking Zero, for UE4SS on Kakarot (Mods\\<Name>\\Scripts\\main.lua and mods.txt for older UE4SS builds).",
    "Binary formats: .uasset and pak layouts differ between UE versions; inspect real files with kit.Reader + kit.hexdump first and keep unknown bytes unchanged."
  ].join(`
`), G.tool_gui = `TOOLS WITH A WINDOW (.exe) - C# WinForms, built with build_exe
Use this when the user wants a tool with an interface or an executable. Windows' own C# compiler (.NET Framework 4.x, csc) builds it: nothing to install. Layout: write_tool with App.cs (+ more .cs files if useful) and a README.md, entry "App.cs"; then build_exe (gui true). Fix every compiler error it reports and build again; then run_tool starts the program.
LANGUAGE LEVEL IS C# 5. Not allowed (compile errors): $"" interpolated strings (use string.Format or +), ?. and ?[] (check for null yourself), => bodies on methods/properties, property initializers (public int X { get; set; } = 1), nameof, using static, out var, tuples (a, b), pattern matching (is X x), local functions, default literal, async Main. Allowed: var, lambdas and delegate { }, LINQ, async/await in methods and handlers, generics, Task.Run.
References already added: System, System.Core, System.Data, System.Drawing, System.Windows.Forms, System.Xml(.Linq), System.IO.Compression(.FileSystem) (ZipFile), System.Web.Extensions (JavaScriptSerializer for JSON), System.Net.Http, Microsoft.CSharp.
Design: VESPER's colours, exactly as in the template (dark base, soft ink text, amber only for the main button and highlights), Segoe UI, flat buttons, a log box. Long work runs in Task.Run and writes through Log() (BeginInvoke). Remember the last folder in settings.json next to the exe. Changes to game files: back up first and keep a "Dry run" checkbox on by default. Code, names, comments and UI text in English unless the user asks otherwise. An icon: put icon.ico in the tool folder (optional).
Game folders: the user can pick them; VESPER's known games are in %APPDATA%\\VESPER\\known-games.json (JSON array of { name, dir, project, paks, ue4ssMods }) if the tool wants to offer them.
TEMPLATE (start from this and replace DoWork / the controls):
// VESPER tool template (C# 5, WinForms, .NET Framework 4.x): dark window in VESPER's colours,
// a folder picker, a log, a Run button that works in the background, drag and drop, and settings.
using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;

namespace RoxyTool
{
    static class Theme
    {
        public static readonly Color Base = Color.FromArgb(18, 16, 16);
        public static readonly Color Surface = Color.FromArgb(27, 24, 23);
        public static readonly Color Raised = Color.FromArgb(36, 31, 29);
        public static readonly Color Line = Color.FromArgb(44, 39, 37);
        public static readonly Color Muted = Color.FromArgb(154, 144, 138);
        public static readonly Color Ink = Color.FromArgb(239, 233, 228);
        public static readonly Color Amber = Color.FromArgb(247, 172, 77);
        public static readonly Font Body = new Font("Segoe UI", 10f);
        public static readonly Font Title = new Font("Segoe UI Semibold", 15f);
        public static readonly Font Mono = new Font("Consolas", 9.5f);

        public static Button MakeButton(string text, bool primary)
        {
            var b = new Button();
            b.Text = text;
            b.FlatStyle = FlatStyle.Flat;
            b.FlatAppearance.BorderColor = primary ? Amber : Line;
            b.FlatAppearance.BorderSize = 1;
            b.BackColor = primary ? Amber : Raised;
            b.ForeColor = primary ? Base : Ink;
            b.Font = Body;
            b.Height = 34;
            b.Cursor = Cursors.Hand;
            b.AutoSize = true;
            b.Padding = new Padding(10, 0, 10, 0);
            return b;
        }
    }

    class Settings
    {
        public string Folder { get; set; }
        static string FilePath() { return Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "settings.json"); }
        public static Settings Load()
        {
            try { return new JavaScriptSerializer().Deserialize<Settings>(File.ReadAllText(FilePath())) ?? new Settings(); }
            catch { return new Settings(); }
        }
        public void Save()
        {
            try { File.WriteAllText(FilePath(), new JavaScriptSerializer().Serialize(this)); } catch { }
        }
    }

    class MainForm : Form
    {
        readonly TextBox folderBox = new TextBox();
        readonly TextBox log = new TextBox();
        readonly CheckBox dryRun = new CheckBox();
        readonly Button runButton;
        readonly Settings settings = Settings.Load();

        public MainForm()
        {
            Text = "VESPER Tool";
            BackColor = Theme.Base;
            ForeColor = Theme.Ink;
            Font = Theme.Body;
            MinimumSize = new Size(640, 420);
            Size = new Size(760, 520);
            StartPosition = FormStartPosition.CenterScreen;
            AllowDrop = true;

            var layout = new TableLayoutPanel();
            layout.Dock = DockStyle.Fill;
            layout.Padding = new Padding(18);
            layout.ColumnCount = 1;
            layout.RowCount = 5;
            layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100f));
            layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            Controls.Add(layout);

            var title = new Label();
            title.Text = "VESPER Tool";
            title.Font = Theme.Title;
            title.ForeColor = Theme.Ink;
            title.AutoSize = true;
            title.Margin = new Padding(0, 0, 0, 2);
            layout.Controls.Add(title);

            var hint = new Label();
            hint.Text = "Pick a folder (or drop it on this window), then press Run.";
            hint.ForeColor = Theme.Muted;
            hint.AutoSize = true;
            hint.Margin = new Padding(0, 0, 0, 12);
            layout.Controls.Add(hint);

            var row = new FlowLayoutPanel();
            row.AutoSize = true;
            row.Dock = DockStyle.Fill;
            row.WrapContents = false;
            row.Margin = new Padding(0, 0, 0, 10);
            folderBox.Width = 460;
            folderBox.BackColor = Theme.Raised;
            folderBox.ForeColor = Theme.Ink;
            folderBox.BorderStyle = BorderStyle.FixedSingle;
            folderBox.Text = settings.Folder ?? "";
            var browse = Theme.MakeButton("Browse\u2026", false);
            browse.Click += delegate { PickFolder(); };
            row.Controls.Add(folderBox);
            row.Controls.Add(browse);
            layout.Controls.Add(row);

            log.Multiline = true;
            log.ReadOnly = true;
            log.ScrollBars = ScrollBars.Vertical;
            log.Dock = DockStyle.Fill;
            log.BackColor = Theme.Surface;
            log.ForeColor = Theme.Ink;
            log.Font = Theme.Mono;
            log.BorderStyle = BorderStyle.FixedSingle;
            layout.Controls.Add(log);

            var bottom = new FlowLayoutPanel();
            bottom.AutoSize = true;
            bottom.Dock = DockStyle.Fill;
            bottom.FlowDirection = FlowDirection.RightToLeft;
            bottom.Margin = new Padding(0, 10, 0, 0);
            runButton = Theme.MakeButton("Run", true);
            runButton.Click += async delegate { await RunAsync(); };
            dryRun.Text = "Dry run (change nothing)";
            dryRun.Checked = true;
            dryRun.AutoSize = true;
            dryRun.ForeColor = Theme.Muted;
            dryRun.Margin = new Padding(0, 8, 16, 0);
            bottom.Controls.Add(runButton);
            bottom.Controls.Add(dryRun);
            layout.Controls.Add(bottom);

            DragEnter += delegate (object s, DragEventArgs e) { if (e.Data.GetDataPresent(DataFormats.FileDrop)) e.Effect = DragDropEffects.Copy; };
            DragDrop += delegate (object s, DragEventArgs e)
            {
                var paths = (string[])e.Data.GetData(DataFormats.FileDrop);
                if (paths != null && paths.Length > 0) folderBox.Text = Directory.Exists(paths[0]) ? paths[0] : Path.GetDirectoryName(paths[0]);
            };
            FormClosing += delegate { settings.Folder = folderBox.Text; settings.Save(); };
        }

        void PickFolder()
        {
            using (var dialog = new FolderBrowserDialog())
            {
                dialog.SelectedPath = folderBox.Text;
                if (dialog.ShowDialog(this) == DialogResult.OK) folderBox.Text = dialog.SelectedPath;
            }
        }

        void Log(string line)
        {
            if (InvokeRequired) { BeginInvoke(new Action<string>(Log), line); return; }
            log.AppendText(line + Environment.NewLine);
        }

        async Task RunAsync()
        {
            var folder = folderBox.Text.Trim();
            if (!Directory.Exists(folder)) { MessageBox.Show(this, "That folder does not exist.", Text); return; }
            runButton.Enabled = false;
            log.Clear();
            var dry = dryRun.Checked;
            try
            {
                await Task.Run(delegate { DoWork(folder, dry); });
                Log("Done.");
            }
            catch (Exception ex) { Log("Error: " + ex.Message); }
            finally { runButton.Enabled = true; }
        }

        // The actual job of the tool goes here. Runs in the background: use Log() for output.
        void DoWork(string folder, bool dry)
        {
            var files = Directory.GetFiles(folder, "*", SearchOption.AllDirectories);
            Log(string.Format("{0} files in {1}{2}", files.Length, folder, dry ? " (dry run)" : ""));
            var count = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
            foreach (var f in files)
            {
                var ext = Path.GetExtension(f);
                int n;
                count.TryGetValue(ext, out n);
                count[ext] = n + 1;
            }
            foreach (var kv in count) Log(string.Format("  {0,-10} {1}", kv.Key == "" ? "(none)" : kv.Key, kv.Value));
        }
    }

    static class Program
    {
        [STAThread]
        static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new MainForm());
        }
    }
}
`, G.blender_py = `BLENDER PYTHON (bpy) with blender_run
Blender runs in the background (--background --factory-startup), so: no viewport, no selection by clicking, no addons beyond Blender's default ones. Default exporters (glTF, FBX, OBJ) are on. Check game_tools first: is Blender found?
SCRIPT SHAPE (always complete, top to bottom):
  import bpy, bmesh, math, sys
  import roxy_bpy as rx
  rx.clear_scene()                 # empty scene
  rx.set_unreal_units()            # only for things going to Unreal (metric, scale 0.01)
  ... build ...
  rx.stats()                       # prints objects and triangles
  rx.export("Name")                # Name.glb (preview), Name.fbx (Unreal settings), Name.blend
Input files from the user come after "--": args = sys.argv[sys.argv.index("--") + 1:] . Import with bpy.ops.import_scene.fbx(filepath=...), bpy.ops.import_scene.gltf(filepath=...), bpy.ops.wm.obj_import(filepath=...) (Blender 4+), or open a .blend with bpy.ops.wm.open_mainfile(filepath=...) (do this before anything else; clear_scene would undo it).
BUILDING: primitives with bpy.ops.mesh.primitive_*_add(size/radius=..., location=(x,y,z)); the new object is bpy.context.active_object. Name objects (obj.name = "Hull"). Modifiers: obj.modifiers.new("Bevel", "BEVEL"), "SUBSURF" (levels 1-2), "MIRROR", "SOLIDIFY", "ARRAY", "BOOLEAN" (set .object and .operation). Apply before export only when needed: bpy.context.view_layer.objects.active = obj; bpy.ops.object.modifier_apply(modifier="Bevel"). Smooth: bpy.ops.object.shade_smooth() (4.1+: shade_smooth_by_angle). For exact shapes use bmesh (bm = bmesh.new(); bmesh.ops.create_cube/create_uvsphere/...; bm.to_mesh(mesh)). Materials: obj.data.materials.append(rx.material("Metal", (0.6,0.6,0.65,1), metallic=1, roughness=0.3)). UVs: bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.uv.smart_project(); bpy.ops.object.mode_set(mode="OBJECT").
FOR UNREAL: Z is up, -Y forward in Blender (the FBX export converts). Sizes: after rx.set_unreal_units() one Blender unit is one centimetre in Unreal, so model in centimetres (a character about 180 units tall, a door about 210). The GLB preview shows the same numbers as file units. Pivot at the base: put the origin where Unreal should place it. Name meshes SM_<Name>, skeletal meshes SK_<Name>, materials M_<Name>. Keep game-ready poly counts (props 500-10k triangles, characters 20k-80k). For a game character edit: keep the armature untouched, name it "Armature", FBX with add_leaf_bones False (rx.export does this), and in Unreal import onto the game's skeleton.
CHECK YOUR WORK: you get four renders of the GLB. Compare with what the user asked (shape, proportions, parts present, nothing floating). If wrong, fix the script and run again (max 3 tries), then tell the user what you made and where the files are. Typical errors: "context is incorrect" (an operator needs an active/selected object: set bpy.context.view_layer.objects.active and obj.select_set(True)), KeyError on node inputs (names changed between Blender versions; check "Base Color" etc.), nothing exported (forgot rx.export).
`, G.uasset_json = `UASSET <-> JSON with uasset_json (UAssetGUI / UAssetAPI)
For values in cooked game assets: data tables (skills, items, stats, prices), curves, simple properties. Not for meshes or textures (use FModel/umodel exports + Blender for those).
STEPS: 1) The user extracts the asset with FModel (Kakarot: UE 4.27; Sparking Zero: UE 5.1 + AES key + .usmap) and gives you the .uasset path (the .uexp must be next to it). 2) uasset_json to_json with a job name and the engine ("kakarot" -> 4.27, "sparking_zero" -> 5.1; UE5 needs the .usmap set in Settings > Modding tools). 3) Read the summary (exports, rows, first row). 4) Change values with a JavaScript tool (write_tool + run_tool) that reads the JSON, changes exactly what the user wants, prints before -> after, and writes it back. 5) uasset_json from_json with out_path = the path inside the game (Kakarot: AT/Content/...; Sparking Zero: SparkingZERO/Content/...). 6) Pack the job's mod folder (see the game's guide) into <Name>_P.pak (+ .utoc/.ucas for Sparking Zero).
JSON SHAPE (UAssetAPI): { NameMap: [strings], Imports: [...], Exports: [...] }. A data table: Exports[i].$type "UAssetAPI.ExportTypes.DataTableExport, UAssetAPI" with Table.Data = rows; each row is a StructPropertyData { Name: "<RowName>", Value: [properties] }. A property: { $type: "UAssetAPI.PropertyTypes.Objects.IntPropertyData, UAssetAPI", Name: "Cost", Value: 300 } (FloatPropertyData, BoolPropertyData, StrPropertyData, NamePropertyData = FName, EnumPropertyData (EnumType + Value), ObjectPropertyData (Value is an import/export index), ArrayPropertyData / StructPropertyData (Value is a list of properties)).
RULES: never change $type, ArrayIndex or the order of properties. Every new FName you use (a new row Name, a NamePropertyData value, an enum value) must also be added to NameMap, or from_json fails or the game crashes. To add a row: deep-copy an existing row, change its Name (and add it to NameMap), then change values. JavaScript loses precision on integers above 2^53: before writing, check the JSON text for numbers with 16+ digits (/[:\\[,]\\s*-?\\d{16,}/); if there are any, change values with targeted text replacement instead of JSON.parse/stringify. Keep a copy of the original JSON (the job's source folder already has the original asset). Write JSON with JSON.stringify(data, null, 2).
ERRORS: "Failed to parse"/garbage values: wrong engine version or (UE5) wrong/missing mappings; a game update can make the mappings outdated (dump new ones). Missing .uexp: export both files from FModel.
`, G.unreal_python = `UNREAL EDITOR PYTHON with unreal_python (and cooking/packing)
ENGINE VERSIONS: Dragon Ball Z Kakarot = UE 4.27 (classic .pak). Dragon Ball Sparking Zero = UE 5.1 (IoStore: .pak + .utoc + .ucas). Install them in the Epic Games Launcher (Unreal Engine > Library > + > version). Check with game_tools.
PROJECT: a blank project named like the game's internal project so paths match: "AT" for Kakarot, "SparkingZERO" for Sparking Zero. Put mod assets under the same /Game/... folders as the game's assets they replace (exact names), or in your own folder for new assets. Enable the plugins "Python Editor Script Plugin" and "Editor Scripting Utilities" (Edit > Plugins), restart the editor once.
RUNNING: unreal_python runs UnrealEditor-Cmd.exe (UE4: UE4Editor-Cmd.exe) <project> -run=pythonscript -script=<file> headless; the editor must be CLOSED for that project. print("[roxy] ...") lines come back to you. If the commandlet fails to start, the user can run the same script from the editor instead (Output Log > Cmd > Python, or File > Execute Python Script).
PATTERNS (UE5 names; UE 4.27 has nearly all of them):
  import unreal
  tools = unreal.AssetToolsHelpers.get_asset_tools()
  # import an FBX static mesh
  t = unreal.AssetImportTask(); t.filename = r"C:\\...\\SM_Pod.fbx"; t.destination_path = "/Game/Mods/Pod"; t.automated = True; t.save = True; t.replace_existing = True
  ui = unreal.FbxImportUI(); ui.import_mesh = True; ui.import_materials = True; ui.import_as_skeletal = False; t.options = ui
  tools.import_asset_tasks([t]); print("[roxy] imported", t.imported_object_paths)
  # a skeletal mesh on the game's skeleton (character edits)
  ui.import_as_skeletal = True; ui.skeleton = unreal.load_asset("/Game/.../SKEL_xxx"); ui.skeletal_mesh_import_data.import_morph_targets = True
  # textures: same AssetImportTask with a .png/.tga and no options
  # data table from CSV: unreal.DataTableFunctionLibrary.fill_data_table_from_csv_file(unreal.load_asset("/Game/.../DT_X"), r"C:\\...\\x.csv")
  # save everything in a folder
  unreal.EditorAssetLibrary.save_directory("/Game/Mods")
  # find / rename / duplicate
  unreal.EditorAssetLibrary.list_assets("/Game/Mods", recursive=True); unreal.EditorAssetLibrary.rename_asset(a, b); unreal.EditorAssetLibrary.duplicate_asset(a, b)
Never guess the game's asset paths or skeleton names: get them from FModel (the user's export) or ask.
COOK AND PACK (not Python; make a .bat with write_tool and run it with run_tool):
  Cook: "<engine>\\Engine\\Binaries\\Win64\\UnrealEditor-Cmd.exe" "<project>.uproject" -run=cook -targetplatform=Windows -unattended   (UE 4.27: UE4Editor-Cmd.exe and -targetplatform=WindowsNoEditor). Cooked files land in <project>\\Saved\\Cooked\\<platform>\\<Project>\\Content\\...
  Kakarot pak: "<UE_4.27>\\Engine\\Binaries\\Win64\\UnrealPak.exe" "<out>\\MyMod_P.pak" -create="<filelist.txt>" where each line is "<cooked file>" "../../../AT/Content/<same path>". Into AT\\Content\\Paks\\~mods\\.
  Sparking Zero: package the project with IoStore on (Project Settings > Packaging: Use Io Store, Use Pak File, chunking as in the community guides) to get .pak/.utoc/.ucas, or convert a legacy pak to IoStore with retoc; then the triple into SparkingZERO\\Content\\Paks\\~mods\\ (with the UTOC bypass installed, see sparking_zero).
`, G.blueprints = `BLUEPRINTS: what VESPER can do, and how
LIMITS (say them honestly): Unreal's Python cannot place or wire nodes in a graph. So: (1) the setup (Blueprints, ModActor, dummy classes, variables, defaults, components, compile, save) is scripted with unreal_python + roxy_unreal; (2) node logic is written as paste text with blueprint_nodes, which the user pastes with Ctrl+V; (3) cooked game Blueprints can be READ (not opened in the editor) via uasset_json to_json, whose summary lists the class, parent, variables, functions/events with parameters and what each function calls. Big graphs: split them into a few pastes (one per event or function) and use custom events between them.
ENGINE: Kakarot UE 4.27, Sparking Zero UE 5.1. Pass engine to blueprint_nodes. Math functions differ: UE5 uses doubles (Add_DoubleDouble, Less_DoubleDouble, pin type real), UE 4.27 floats (Add_FloatFloat, Less_FloatFloat, pin type float). Never invent a function: use KismetSystemLibrary, KismetMathLibrary, GameplayStatics, KismetStringLibrary functions you know exist, or game functions from the user's dumps / the cooked Blueprint summary.
NEW LOGIC MOD (UE4SS BPModLoader):
  1. unreal_python: import roxy_unreal as ru; bp = ru.create_mod_actor("MyMod"); ru.add_variable(bp, "Enabled", "bool"); ru.refresh_and_compile(bp); ru.save(bp)
  2. blueprint_nodes for the ModActor's logic, e.g. event ReceiveBeginPlay -> calls; the user opens /Game/Mods/MyMod/ModActor, clicks in the Event Graph, Ctrl+V, Compile, Save.
  3. Package only /Game/Mods/MyMod into its own pak (chunk), rename to MyMod.pak (+ .utoc/.ucas for Sparking Zero) and put it in <Project>/Content/Paks/LogicMods/ (see ue5_blueprint and the game's guide).
USING GAME CLASSES: your Blueprint can only reference a game Blueprint if the editor has a class at the same path. 1) Export the game Blueprint with FModel and run uasset_json to_json on it (engine of the game): you get its parent, variables and functions. 2) ru.create_dummy("/Game/<same path>/<Name>", parent="<the parent>") and add the variables you need (ru.add_variable); functions you call must be added by hand in the dummy with exactly the same name, inputs and outputs (tell the user which). 3) Cast to the dummy class in your nodes. 4) Dummies must NOT be packaged: keep them out of your mod's chunk (or delete them before cooking); the real game class is used at runtime. C++ game classes (/Script/AT\u2026, /Script/SparkingZERO\u2026) need C++ stubs: UE4SS can dump UHT-compatible headers (Generate UHT compatible headers) to build them, which needs Visual Studio: advanced, explain the steps instead of doing them.
READING / FIXING: when the user pastes nodes they copied (Ctrl+C in the editor) into the chat, call blueprint_read, explain the flow in plain words, point to the exact node that is wrong, and give a fixed version with blueprint_nodes.
LUA <-> BLUEPRINT: a UE4SS Lua mod can find the ModActor with FindFirstOf("ModActor_C") and call its custom events (actor:MyEvent(args)); a Lua mod can react to a Blueprint custom event with RegisterCustomEvent("MyEvent", function(ctx, ...) end). This is often the easiest way to mix game hooks (Lua) with editor-made content (Blueprint).
AFTER PASTING: Compile; nodes with a warning: right-click > Refresh Node; a missing function means the class or name is wrong (check the dump). Positions: x grows right, y grows down; ~300 apart keeps it readable.
`;
  var TOPICS = Object.keys(G);
  root.RoxyModGuides = { topics: TOPICS, get: function(t) {
    return G[t] || null;
  } };
})(typeof window < "u" ? window : globalThis);
