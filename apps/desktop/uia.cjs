// Computer use without taking the user's mouse (Windows): apps, browser profiles, windows, and
// UI Automation. Agents read a window's real controls (names, roles, values) and press, toggle, select
// or fill them directly, the way a screen reader would. Real mouse and keyboard input is a fallback.
// Runs in its own long-lived PowerShell so it never blocks the input helper.
const { spawn, execFile } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");

const IS_WIN = process.platform === "win32";
let ps = null; let queue = Promise.resolve(); let seq = 0;

const HELPER = String.raw`
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System; using System.Runtime.InteropServices; using System.Drawing; using System.Drawing.Imaging; using System.IO;
public static class ZWin {
  [StructLayout(LayoutKind.Sequential)] public struct R { public int l, t, r, b; }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out R r);
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr dc, uint f);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  public static string Shot(long hwnd, int maxW) {
    var h = new IntPtr(hwnd); R r; GetWindowRect(h, out r);
    int w = Math.Max(1, r.r - r.l), ht = Math.Max(1, r.b - r.t);
    using (var bmp = new Bitmap(w, ht)) {
      using (var g = Graphics.FromImage(bmp)) { var dc = g.GetHdc(); PrintWindow(h, dc, 2); g.ReleaseHdc(dc); }
      double k = Math.Min(1.0, (double)maxW / w);
      using (var outBmp = new Bitmap(bmp, new Size(Math.Max(1, (int)(w * k)), Math.Max(1, (int)(ht * k)))))
      using (var ms = new MemoryStream()) {
        var enc = Array.Find(ImageCodecInfo.GetImageEncoders(), e => e.MimeType == "image/jpeg");
        var p = new EncoderParameters(1); p.Param[0] = new EncoderParameter(Encoder.Quality, 78L);
        outBmp.Save(ms, enc, p); return Convert.ToBase64String(ms.ToArray()) + "|" + r.l + "," + r.t + "," + w + "," + ht;
      }
    }
  }
  [DllImport("user32.dll")] static extern void keybd_event(byte b, byte s, uint f, UIntPtr e);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, IntPtr p);
  [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
  [DllImport("user32.dll")] static extern bool AttachThreadInput(uint a, uint b, bool f);
  [DllImport("user32.dll")] static extern bool BringWindowToTop(IntPtr h);
  // Windows blocks background processes from taking the foreground; an Alt tap and joining the current
  // foreground thread's input is the standard, reliable way to bring a window to the front.
  [StructLayout(LayoutKind.Sequential)] public struct P { public int x, y; }
  [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern bool ScreenToClient(IntPtr h, ref P p);
  [DllImport("user32.dll")] static extern IntPtr ChildWindowFromPointEx(IntPtr h, P p, uint f);
  static IntPtr Lp(int x, int y) { return (IntPtr)((y << 16) | (x & 0xFFFF)); }
  public static IntPtr Deepest(long top, int sx, int sy) {
    IntPtr cur = new IntPtr(top);
    for (int i = 0; i < 12; i++) { P p = new P(); p.x = sx; p.y = sy; ScreenToClient(cur, ref p); IntPtr c = ChildWindowFromPointEx(cur, p, 1 | 4); if (c == IntPtr.Zero || c == cur) break; cur = c; }
    return cur;
  }
  public static long PostClick(long top, int sx, int sy, int btn, int n) {
    IntPtr h = Deepest(top, sx, sy); P p = new P(); p.x = sx; p.y = sy; ScreenToClient(h, ref p);
    uint down = btn == 2 ? 0x204u : 0x201u, up = btn == 2 ? 0x205u : 0x202u; IntPtr wp = (IntPtr)(btn == 2 ? 2 : 1);
    PostMessage(h, 0x200, IntPtr.Zero, Lp(p.x, p.y));
    for (int i = 0; i < n; i++) { PostMessage(h, down, wp, Lp(p.x, p.y)); PostMessage(h, up, IntPtr.Zero, Lp(p.x, p.y)); }
    return (long)h;
  }
  public static void PostChars(long hw, string s) {
    IntPtr w = new IntPtr(hw);
    foreach (char ch in s) { if (ch == '\n') { PostMessage(w, 0x100, (IntPtr)0x0D, (IntPtr)1); PostMessage(w, 0x101, (IntPtr)0x0D, unchecked((IntPtr)(int)0xC0000001)); } else PostMessage(w, 0x102, (IntPtr)ch, (IntPtr)1); }
  }
  public static void PostKey(long hw, int vk) { IntPtr w = new IntPtr(hw); PostMessage(w, 0x100, (IntPtr)vk, (IntPtr)1); PostMessage(w, 0x101, (IntPtr)vk, unchecked((IntPtr)(int)0xC0000001)); }
  public static void PostWheel(long top, int sx, int sy, int delta) { IntPtr h = Deepest(top, sx, sy); PostMessage(h, 0x20A, (IntPtr)(delta << 16), Lp(sx, sy)); }
  public static bool Front(long hwnd) {
    var h = new IntPtr(hwnd); if (IsIconic(h)) ShowWindow(h, 9); else ShowWindow(h, 5);
    keybd_event(0x12, 0, 0, UIntPtr.Zero); keybd_event(0x12, 0, 2, UIntPtr.Zero);
    var fg = GetForegroundWindow(); uint a = GetWindowThreadProcessId(fg, IntPtr.Zero), me = GetCurrentThreadId();
    if (a != me) AttachThreadInput(me, a, true);
    BringWindowToTop(h); SetForegroundWindow(h);
    if (a != me) AttachThreadInput(me, a, false);
    return GetForegroundWindow() == h;
  }
}
"@
[ZWin]::SetProcessDPIAware() | Out-Null
$A = [System.Windows.Automation.AutomationElement]
$T = [System.Windows.Automation.TreeScope]
$C = [System.Windows.Automation.Condition]::TrueCondition
$global:Z_els = @()
function Z-Win($h) { if ($h -match '^\d+$') { return $A::FromHandle([IntPtr][long]$h) }; $ws = @($A::RootElement.FindAll($T::Children, $C) | Where-Object { $_.Current.Name -like "*$h*" }); if (-not $ws.Count) { throw "No window matching '$h'" }; foreach ($x in $ws) { if ($x.FindFirst($T::Descendants, $C)) { return $x } }; return $ws[0] }
function Z-Windows { $out = @(); foreach ($w in $A::RootElement.FindAll($T::Children, $C)) { $c = $w.Current; if (-not $c.Name -or $c.IsOffscreen) { continue }; $pn = ''; try { $pn = (Get-Process -Id $c.ProcessId -ErrorAction Stop).ProcessName } catch {}; $out += [pscustomobject]@{ hwnd = [long]$c.NativeWindowHandle; title = $c.Name; app = $pn } }; ConvertTo-Json -Compress -InputObject @($out) }
$INTERESTING = 'Button|Edit|Hyperlink|MenuItem|ListItem|TabItem|CheckBox|ComboBox|RadioButton|TreeItem|Document|MenuBar|Menu|SplitButton|Slider|Spinner|DataItem|Text|Header|HeaderItem|Image|Group|Pane'
function Z-Tree($h, $max = 220, $textToo = $true) {
  $w = Z-Win $h; $global:Z_els = @(); $lines = @(); $walker = [System.Windows.Automation.TreeWalker]::ControlViewWalker
  $stack = New-Object System.Collections.Stack; $stack.Push(@($w, 0))
  while ($stack.Count -gt 0 -and $global:Z_els.Count -lt $max) {
    $pair = $stack.Pop(); $e = $pair[0]; $d = $pair[1]
    try {
      $c = $e.Current; $type = $c.ControlType.ProgrammaticName -replace 'ControlType\.', ''
      $name = ($c.Name -replace '\s+', ' ').Trim(); if ($name.Length -gt 80) { $name = $name.Substring(0, 80) + '…' }
      $keep = ($type -match '^(Button|Edit|Hyperlink|MenuItem|ListItem|TabItem|CheckBox|ComboBox|RadioButton|TreeItem|SplitButton|Slider|DataItem|Document)$') -or ($textToo -and $type -eq 'Text' -and $name)
      if ($keep -and -not $c.IsOffscreen -and $d -gt 0) {
        $val = ''; try { $vp = $e.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern); $val = $vp.Current.Value; if ($val.Length -gt 60) { $val = $val.Substring(0, 60) + '…' } } catch {}
        $b = $c.BoundingRectangle; $global:Z_els += $e; $i = $global:Z_els.Count
        $lines += "[$i] $type" + $(if ($name) { ' "' + $name + '"' } else { '' }) + $(if ($val) { ' = "' + $val + '"' } else { '' }) + $(if (-not $c.IsEnabled) { ' (disabled)' } else { '' }) + " @$([int]$b.X),$([int]$b.Y),$([int]$b.Width)x$([int]$b.Height)"
      }
      if ($d -lt 25) { $kids = @(); $k = $walker.GetFirstChild($e); while ($k -ne $null -and $kids.Count -lt 120) { $kids += $k; $k = $walker.GetNextSibling($k) }; for ($j = $kids.Count - 1; $j -ge 0; $j--) { $stack.Push(@($kids[$j], ($d + 1))) } }
    } catch {}
  }
  $lines -join [Environment]::NewLine
}
function Z-El($i) { $e = $global:Z_els[[int]$i - 1]; if (-not $e) { throw "No element $i. Call ui again for fresh numbers." }; return $e }
function Z-Center($e) { $b = $e.Current.BoundingRectangle; "$([int]($b.X + $b.Width / 2)),$([int]($b.Y + $b.Height / 2))" }
function Z-Press($i) {
  $e = Z-El $i; $c = Z-Center $e
  foreach ($p in @([System.Windows.Automation.InvokePattern]::Pattern, [System.Windows.Automation.TogglePattern]::Pattern, [System.Windows.Automation.SelectionItemPattern]::Pattern, [System.Windows.Automation.ExpandCollapsePattern]::Pattern)) {
    try { $o = $e.GetCurrentPattern($p)
      if ($p -eq [System.Windows.Automation.InvokePattern]::Pattern) { $o.Invoke() } elseif ($p -eq [System.Windows.Automation.TogglePattern]::Pattern) { $o.Toggle() } elseif ($p -eq [System.Windows.Automation.SelectionItemPattern]::Pattern) { $o.Select() } else { if ($o.Current.ExpandCollapseState -eq 'Collapsed') { $o.Expand() } else { $o.Collapse() } }
      return "ok|$c" } catch {}
  }
  "fallback|$c"
}
function Z-At($h, $sx, $sy) {
  $w = Z-Win $h; $walker = [System.Windows.Automation.TreeWalker]::ControlViewWalker
  $best = $null; $bestA = [double]::MaxValue; $n = 0
  $stack = New-Object System.Collections.Stack; $stack.Push($w)
  while ($stack.Count -gt 0 -and $n -lt 2500) {
    $e = $stack.Pop(); $n++
    try { $b = $e.Current.BoundingRectangle } catch { continue }
    if ($b.IsEmpty -or $sx -lt $b.X -or $sy -lt $b.Y -or $sx -gt ($b.X + $b.Width) -or $sy -gt ($b.Y + $b.Height)) { continue }
    $a = $b.Width * $b.Height; if ($a -le $bestA) { $best = $e; $bestA = $a }
    $k = $walker.GetFirstChild($e); while ($k -ne $null) { $stack.Push($k); $k = $walker.GetNextSibling($k) }
  }
  if (-not $best) { return $w }; return $best
}
$global:Z_focus = $null; $global:Z_post = 0; $global:Z_top = 0
function Z-Desc($e) { try { $c = $e.Current; ($c.ControlType.ProgrammaticName -replace 'ControlType\.', '') + $(if ($c.Name) { ' "' + (($c.Name -replace '\s+', ' ').Trim() | ForEach-Object { if ($_.Length -gt 50) { $_.Substring(0, 50) + '…' } else { $_ } }) + '"' } else { '' }) } catch { 'control' } }
function Z-BgClick($h, $sx, $sy, $btn, $n) {
  $w = Z-Win $h; $global:Z_top = [long]$w.Current.NativeWindowHandle
  $e = Z-At $h $sx $sy; $global:Z_focus = $e; $d = Z-Desc $e
  $type = ''; try { $type = $e.Current.ControlType.ProgrammaticName } catch {}
  if ($btn -eq 1 -and $n -eq 1 -and $type -notmatch 'Edit|Document') {
    foreach ($p in @([System.Windows.Automation.InvokePattern]::Pattern, [System.Windows.Automation.TogglePattern]::Pattern, [System.Windows.Automation.SelectionItemPattern]::Pattern, [System.Windows.Automation.ExpandCollapsePattern]::Pattern)) {
      try { $o = $e.GetCurrentPattern($p)
        if ($p -eq [System.Windows.Automation.InvokePattern]::Pattern) { $o.Invoke() } elseif ($p -eq [System.Windows.Automation.TogglePattern]::Pattern) { $o.Toggle() } elseif ($p -eq [System.Windows.Automation.SelectionItemPattern]::Pattern) { $o.Select() } else { if ($o.Current.ExpandCollapseState -eq 'Collapsed') { $o.Expand() } else { $o.Collapse() } }
        $global:Z_post = [long][ZWin]::Deepest($global:Z_top, $sx, $sy); return "uia|$d" } catch {}
    }
  }
  $global:Z_post = [ZWin]::PostClick($global:Z_top, $sx, $sy, $btn, $n)
  "post|$d"
}
function Z-BgType($text) {
  $e = $global:Z_focus
  if ($e) { try { $vp = $e.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern); if (-not $vp.Current.IsReadOnly) { $vp.SetValue($vp.Current.Value + $text); return "uia|$(Z-Desc $e)" } } catch {} }
  if (-not $global:Z_post) { throw 'Click the field you want to type into first (click with window).' }
  [ZWin]::PostChars($global:Z_post, $text); "post|$(if ($e) { Z-Desc $e } else { 'window' })"
}
function Z-BgKey($vk) { if (-not $global:Z_post) { throw 'Click inside the window first (click with window), then send keys.' }; [ZWin]::PostKey($global:Z_post, [int]$vk); "post" }
function Z-BgScroll($h, $sx, $sy, $dir, $amount) {
  $w = Z-Win $h; $top = [long]$w.Current.NativeWindowHandle; $e = Z-At $h $sx $sy; $walker = [System.Windows.Automation.TreeWalker]::ControlViewWalker
  $cur = $e
  while ($cur -ne $null) { try { $sp = $cur.GetCurrentPattern([System.Windows.Automation.ScrollPattern]::Pattern); $amt = if ($dir -eq 'up' -or $dir -eq 'left') { [System.Windows.Automation.ScrollAmount]::LargeDecrement } else { [System.Windows.Automation.ScrollAmount]::LargeIncrement }; for ($i = 0; $i -lt [Math]::Max(1, [int]($amount / 3)); $i++) { if ($dir -eq 'left' -or $dir -eq 'right') { $sp.ScrollHorizontal($amt) } else { $sp.ScrollVertical($amt) } }; return "uia" } catch {}; $cur = $walker.GetParent($cur) }
  [ZWin]::PostWheel($top, $sx, $sy, $(if ($dir -eq 'up') { 120 * $amount } else { -120 * $amount })); "post"
}
function Z-Fill($i, $text) {
  $e = Z-El $i; $c = Z-Center $e
  try { $vp = $e.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern); $vp.SetValue($text); return "ok|$c" } catch {}
  try { $e.SetFocus() } catch {}
  "fallback|$c"
}
`;

function shell() {
  if (ps && !ps.killed && ps.exitCode === null) return ps;
  ps = spawn("powershell.exe", ["-NoLogo", "-NoProfile", "-NonInteractive", "-STA", "-Command", "-"], { windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
  ps.stdin.write(HELPER + "\n");
  ps.stdout.setEncoding("utf8");
  ps.on("exit", () => { ps = null; });
  return ps;
}
function run(code, ms = 30000) {
  const go = () => new Promise((resolve, reject) => {
    const p = shell(); const tag = `__zero_uia_${++seq}__`; let buf = "";
    const t = setTimeout(() => { p.stdout.off("data", on); reject(new Error("The window didn't respond in time.")); }, ms);
    const on = (d) => { buf += d; if (buf.includes(tag)) { clearTimeout(t); p.stdout.off("data", on); const out = buf.split(tag)[0].trim(); if (out.startsWith("ERR:")) reject(new Error(out.slice(4))); else resolve(out); } };
    p.stdout.on("data", on);
    p.stdin.write(`try { ${code} } catch { Write-Output ("ERR:" + $_.Exception.Message) }\nWrite-Output '${tag}'\n`);
  });
  queue = queue.then(go, go);
  return queue;
}
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;

/* ---------- browsers and their profiles ---------- */
const BROWSERS = [
  { id: "chrome", name: "Google Chrome", data: path.join(process.env.LOCALAPPDATA || "", "Google", "Chrome", "User Data"), exe: ["C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe", path.join(process.env.LOCALAPPDATA || "", "Google", "Chrome", "Application", "chrome.exe")] },
  { id: "edge", name: "Microsoft Edge", data: path.join(process.env.LOCALAPPDATA || "", "Microsoft", "Edge", "User Data"), exe: ["C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe", "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe"] },
  { id: "brave", name: "Brave", data: path.join(process.env.LOCALAPPDATA || "", "BraveSoftware", "Brave-Browser", "User Data"), exe: ["C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe", path.join(process.env.LOCALAPPDATA || "", "BraveSoftware", "Brave-Browser", "Application", "brave.exe")] },
];
function profiles() {
  const out = [];
  for (const b of BROWSERS) {
    const exe = b.exe.find((p) => fs.existsSync(p));
    if (!exe) continue;
    let cache = {};
    try { cache = JSON.parse(fs.readFileSync(path.join(b.data, "Local State"), "utf8")).profile?.info_cache || {}; } catch { /* not set up */ }
    const list = Object.entries(cache).map(([dir, p]) => ({ dir, name: p.name || dir, email: p.user_name || undefined, person: p.gaia_name || undefined }));
    out.push({ browser: b.id, name: b.name, exe, profiles: list });
  }
  return out;
}

/* ---------- installed apps (Start menu) ---------- */
let appCache = null;
function apps() {
  if (appCache) return appCache;
  const roots = [path.join(process.env.APPDATA || "", "Microsoft", "Windows", "Start Menu", "Programs"), path.join(process.env.ProgramData || "C:\\ProgramData", "Microsoft", "Windows", "Start Menu", "Programs")];
  const seen = new Map();
  const walk = (d, depth = 0) => { let es = []; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const e of es) { const p = path.join(d, e.name); if (e.isDirectory() && depth < 3) walk(p, depth + 1); else if (/\.(lnk|url)$/i.test(e.name) && !/uninstall|readme|help|documentation|website/i.test(e.name)) { const n = e.name.replace(/\.(lnk|url)$/i, ""); if (!seen.has(n.toLowerCase())) seen.set(n.toLowerCase(), { name: n, path: p }); } } };
  roots.forEach((r) => walk(r));
  appCache = [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
  return appCache;
}

/** Start an app, or a browser in a chosen profile at a URL. Never clicks through menus to get there. */
async function launch(a) {
  const want = String(a.app || "").toLowerCase();
  const prof = String(a.profile || "").toLowerCase();
  const bs = profiles();
  const b = bs.find((x) => want.includes(x.browser) || want.includes(x.name.toLowerCase())) || (prof || a.url ? bs.find((x) => x.browser === "chrome") || bs[0] : null);
  if (b && (want === "" || want.includes(b.browser) || want.includes(b.name.toLowerCase()) || /browser/.test(want))) {
    const p = prof ? b.profiles.find((x) => [x.name, x.email, x.person, x.dir].some((v) => v && String(v).toLowerCase() === prof)) || b.profiles.find((x) => [x.name, x.email, x.person, x.dir].some((v) => v && String(v).toLowerCase().includes(prof))) : null;
    if (prof && !p) return { error: `No ${b.name} profile matches "${a.profile}". Profiles: ${b.profiles.map((x) => `${x.name}${x.email ? ` (${x.email})` : ""}`).join(", ")}` };
    const args = [...(p ? [`--profile-directory=${p.dir}`] : []), ...(a.url ? [String(a.url)] : [])];
    spawn(b.exe, args, { detached: true, stdio: "ignore" }).unref();
    return { launched: b.name, profile: p ? `${p.name}${p.email ? ` (${p.email})` : ""}` : "default", url: a.url };
  }
  const all = await allApps();
  const alias = { calc: "calculator", notepad: "notepad", paint: "paint", explorer: "file explorer", files: "file explorer", terminal: "terminal", cmd: "command prompt", settings: "settings", outlook: "outlook", mail: "outlook" };
  const w2 = alias[want] || want;
  const hit = all.find((x) => x.name.toLowerCase() === w2) || all.find((x) => x.name.toLowerCase().startsWith(w2)) || all.find((x) => x.name.toLowerCase().includes(w2));
  if (!hit) {
    const near = all.filter((x) => w2.split(/\s+/).some((t) => t.length > 2 && x.name.toLowerCase().includes(t))).slice(0, 8).map((x) => x.name);
    return { error: `No installed app matches "${a.app}".${near.length ? ` Close matches: ${near.join(", ")}.` : " Call apps to see what is installed."}` };
  }
  const before = new Set((await windows()).map((w) => w.hwnd));
  const fg = (await run(`Add-Type -Namespace ZF -Name W -MemberDefinition '[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();' -ErrorAction SilentlyContinue; [long][ZF.W]::GetForegroundWindow()`).catch(() => "")).trim();
  // Store apps (Calculator, Photos, Outlook…) open through their AppID; classic apps through their shortcut.
  if (hit.appid) await new Promise((r) => execFile("explorer.exe", [`shell:AppsFolder\\${hit.appid}`], { windowsHide: true }, () => r()));
  else await new Promise((r) => execFile("cmd.exe", ["/c", "start", "", hit.path], { windowsHide: true }, () => r()));
  // Wait for its window, then bring it to the front so typing and keys go to it, not to Zero.
  let win = null;
  const key = hit.name.toLowerCase().split(/\s+/)[0];
  // Prefer a window titled like the app; a brand-new window otherwise. Store apps flash a splash window first,
  // so the pick must hold for two checks in a row.
  let last = null;
  for (let i = 0; i < 20 && !win; i++) {
    await new Promise((r) => setTimeout(r, 450));
    const ws = await windows();
    const pick = ws.find((w) => w.title.toLowerCase().includes(key)) || ws.find((w) => !before.has(w.hwnd) && w.title && !/^(Zero Code|@zero|PopupHost)$/.test(w.title));
    if (pick && last && pick.hwnd === last.hwnd) win = pick;
    last = pick || null;
  }
  // Splash windows are empty and close a moment later: of the windows titled like the app, take the one
  // that actually has controls in it.
  if (win) {
    await new Promise((r) => setTimeout(r, 700));
    const cands = (await windows()).filter((w) => w.title.toLowerCase().includes(key));
    let best = null, most = -1;
    for (const c of cands) {
      const n = Number(await run(`try { $A::FromHandle([IntPtr][long]${c.hwnd}).FindAll($T::Descendants, $C).Count } catch { 0 }`, 15000).catch(() => 0)) || 0;
      if (n > most) { most = n; best = c; }
    }
    if (best) win = best;
  }
  // Background: once the app is up, hand focus back to whatever the user was using; the agent works the window from behind.
  if (a.front) { if (win) await run(`[ZWin]::Front(${win.hwnd})`); }
  else if (/^\d+$/.test(fg) && fg !== "0") await run(`[ZWin]::Front(${fg})`).catch(() => {});
  return { launched: hit.name, window: win ? win.title : undefined, hwnd: win ? win.hwnd : undefined, next: win ? "It is open in the background. See it with window_screenshot {window}; read it with ui {window}; act with press/fill or click/type with window." : "It started but no window appeared yet; call windows." };
}

/** Every launchable app: Start Menu shortcuts plus Store apps (Get-StartApps), cached. */
let startCache = null;
async function allApps() {
  if (!startCache) {
    let list = [];
    try { list = JSON.parse((await run("Get-StartApps | Select-Object Name, AppID | ConvertTo-Json -Compress", 30000)) || "[]"); } catch { list = []; }
    startCache = (Array.isArray(list) ? list : [list]).filter((x) => x && x.Name && x.AppID).map((x) => ({ name: String(x.Name), appid: String(x.AppID) }));
  }
  const seen = new Set(startCache.map((x) => x.name.toLowerCase()));
  return [...startCache, ...apps().filter((x) => !seen.has(x.name.toLowerCase()))].sort((x, y) => x.name.localeCompare(y.name));
}

/* ---------- windows and UI Automation ---------- */
async function windows() { const out = await run("Z-Windows"); try { return JSON.parse(out || "[]"); } catch { return []; } }
async function tree(win) { return run(`Z-Tree ${q(win)} 220 $true`, 45000); }
const coords = (s) => { const [kind, c] = String(s).split("|"); const [x, y] = (c || "").split(",").map(Number); return { native: kind === "ok", x, y }; };
async function press(el) { return coords(await run(`Z-Press ${Number(el)}`)); }
async function fill(el, text) { return coords(await run(`Z-Fill ${Number(el)} ${q(text)}`)); }
async function front(win) { const ws = await windows(); const w = /^\d+$/.test(String(win)) ? ws.find((x) => String(x.hwnd) === String(win)) : ws.find((x) => x.title.toLowerCase().includes(String(win).toLowerCase())); if (!w) throw new Error(`No window matching "${win}".`); const ok = /True/i.test(await run(`[ZWin]::Front(${w.hwnd})`)); return { ...w, in_front: ok }; }
async function shot(win, maxW = 1280) {
  const ws = await windows();
  const w = /^\d+$/.test(String(win)) ? ws.find((x) => String(x.hwnd) === String(win)) : ws.find((x) => x.title.toLowerCase().includes(String(win).toLowerCase()));
  if (!w) throw new Error(`No window matching "${win}".`);
  const out = await run(`[ZWin]::Shot(${w.hwnd}, ${maxW})`, 20000);
  const [b64, rect] = out.split("|");
  const [x, y, width, height] = (rect || "").split(",").map(Number);
  return { image: b64, mime: "image/jpeg", window: w.title, app: w.app, rect: { x, y, width, height }, note: "This window only, captured even if it is behind others." };
}

/* ---------- background input: acts on one window, never the real mouse or keyboard ---------- */
const split = (out) => { const [how, ...rest] = String(out).trim().split("|"); return { how, target: rest.join("|") }; };
async function bgClick(win, sx, sy, button = "left", n = 1) { return split(await run(`Z-BgClick ${q(win)} ${Math.round(sx)} ${Math.round(sy)} ${button === "right" ? 2 : 1} ${n}`, 30000)); }
async function bgType(text) { return split(await run(`Z-BgType ${q(text)}`, 30000)); }
async function bgKey(vk) { return split(await run(`Z-BgKey ${Number(vk)}`, 15000)); }
async function bgScroll(win, sx, sy, dir, amount) { return split(await run(`Z-BgScroll ${q(win)} ${Math.round(sx)} ${Math.round(sy)} ${q(dir || "down")} ${Number(amount) || 3}`, 30000)); }

module.exports = { _run: (c, ms) => run(c, ms), IS_WIN, profiles, apps, allApps, launch, bgClick, bgType, bgKey, bgScroll, windows, tree, press, fill, front, shot, dispose: () => { try { ps?.kill(); } catch { /* gone */ } } };
