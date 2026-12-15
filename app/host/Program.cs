using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Shell;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;

namespace PlanetPal
{
    // Planet Pal is a plain reference window. It never opens, reads, hooks or sends input to the game process.
    public class Settings
    {
        public string hotkey { get; set; } = "Ctrl+Alt+P";
        public int opacity { get; set; } = 92;
        public double ovLeft { get; set; } = double.NaN;
        public double ovTop { get; set; } = double.NaN;
        public double ovWidth { get; set; } = 430;
        public double ovHeight { get; set; } = 660;
    }

    public static class Program
    {
        public const string HostName = "planetpal.app";
        public static string BaseDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "PlanetPal");
        public static string WebDir => Path.Combine(BaseDir, "web");
        public static Settings Cfg = new Settings();
        public static CoreWebView2Environment Env;

        [STAThread]
        public static void Main()
        {
            using var mutex = new Mutex(true, "PlanetPal.SingleInstance", out bool first);
            if (!first) { MessageBox.Show("Planet Pal is already running.", "Planet Pal"); return; }
            try
            {
                Directory.CreateDirectory(BaseDir);
                LoadSettings();
                ExtractWeb();
            }
            catch (Exception ex) { MessageBox.Show("Planet Pal could not prepare its files:\n" + ex.Message, "Planet Pal"); return; }
            var app = new Application { ShutdownMode = ShutdownMode.OnMainWindowClose };
            app.DispatcherUnhandledException += (s, e) => { MessageBox.Show(e.Exception.Message, "Planet Pal"); e.Handled = true; };
            app.Run(new MainWindow());
        }

        static string SettingsPath => Path.Combine(BaseDir, "settings.json");
        static void LoadSettings() { try { if (File.Exists(SettingsPath)) Cfg = JsonSerializer.Deserialize<Settings>(File.ReadAllText(SettingsPath), new JsonSerializerOptions { NumberHandling = System.Text.Json.Serialization.JsonNumberHandling.AllowNamedFloatingPointLiterals }) ?? new Settings(); } catch { Cfg = new Settings(); } }
        public static void SaveSettings() { try { File.WriteAllText(SettingsPath, JsonSerializer.Serialize(Cfg, new JsonSerializerOptions { NumberHandling = System.Text.Json.Serialization.JsonNumberHandling.AllowNamedFloatingPointLiterals })); } catch { } }

        static void ExtractWeb()
        {
            var asm = Assembly.GetExecutingAssembly();
            foreach (var name in asm.GetManifestResourceNames())
            {
                if (!name.StartsWith("web/")) continue;
                var rel = name.Substring(4).Replace('\\', '/');
                if (rel.Contains("..")) continue;
                var dest = Path.Combine(WebDir, rel.Replace('/', Path.DirectorySeparatorChar));
                Directory.CreateDirectory(Path.GetDirectoryName(dest));
                using var s = asm.GetManifestResourceStream(name);
                if (File.Exists(dest) && new FileInfo(dest).Length == s.Length && File.GetLastWriteTimeUtc(dest) >= File.GetLastWriteTimeUtc(Environment.ProcessPath)) continue;
                using var f = File.Create(dest);
                s.CopyTo(f);
            }
        }

        public static async Task<bool> InitWeb(WebView2 wv, bool overlay, Action<string> onMessage)
        {
            try
            {
                Env ??= await CoreWebView2Environment.CreateAsync(null, Path.Combine(BaseDir, "wv2"));
                await wv.EnsureCoreWebView2Async(Env);
            }
            catch (Exception ex)
            {
                MessageBox.Show("Planet Pal needs the Microsoft Edge WebView2 Runtime, which is normally part of Windows 10 and 11.\n\nInstall it from:\nhttps://developer.microsoft.com/microsoft-edge/webview2/\n\n(" + ex.Message + ")", "Planet Pal");
                return false;
            }
            var core = wv.CoreWebView2;
            core.SetVirtualHostNameToFolderMapping(HostName, WebDir, CoreWebView2HostResourceAccessKind.Allow);
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.IsZoomControlEnabled = true;
            core.NewWindowRequested += (s, e) => { e.Handled = true; OpenExternal(e.Uri); };
            core.NavigationStarting += (s, e) =>
            {
                if (Uri.TryCreate(e.Uri, UriKind.Absolute, out var u) && u.Host != HostName && (u.Scheme == "http" || u.Scheme == "https")) { e.Cancel = true; OpenExternal(e.Uri); }
            };
            core.WebMessageReceived += (s, e) => { try { onMessage(e.WebMessageAsJson); } catch { } };
            core.Navigate("https://" + HostName + "/index.html" + (overlay ? "?overlay=1" : ""));
            return true;
        }

        public static void OpenExternal(string url)
        {
            if (Uri.TryCreate(url, UriKind.Absolute, out var u) && (u.Scheme == "http" || u.Scheme == "https"))
                try { Process.Start(new ProcessStartInfo(u.AbsoluteUri) { UseShellExecute = true }); } catch { }
        }

        public static ImageSource Icon()
        {
            try { return System.Windows.Media.Imaging.BitmapFrame.Create(new Uri("pack://application:,,,/planetpal.ico")); } catch { return null; }
        }
    }

    public class MainWindow : Window
    {
        readonly WebView2 wv = new WebView2 { DefaultBackgroundColor = System.Drawing.Color.FromArgb(255, 244, 236) };
        OverlayWindow overlay;
        HwndSource src;
        const int HOTKEY_ID = 0x5050;
        bool hotkeyOk;

        [DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr hWnd, int id, uint mods, uint vk);
        [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr hWnd, int id);

        public MainWindow()
        {
            Title = "Petit Planet — Planet Pal companion";
            Width = 1320; Height = 860; MinWidth = 760; MinHeight = 480;
            WindowStartupLocation = WindowStartupLocation.CenterScreen;
            Background = new SolidColorBrush(Color.FromRgb(255, 244, 236));
            Icon = Program.Icon();
            Content = wv;
            Loaded += async (s, e) => { if (!await Program.InitWeb(wv, false, OnMessage)) Close(); };
            SourceInitialized += (s, e) =>
            {
                src = HwndSource.FromHwnd(new WindowInteropHelper(this).Handle);
                src.AddHook(WndProc);
                hotkeyOk = RegisterKey();
                if (Environment.GetEnvironmentVariable("PLANETPAL_TEST_OVERLAY") == "1") Dispatcher.BeginInvoke(new Action(ToggleOverlay), System.Windows.Threading.DispatcherPriority.ApplicationIdle);
            };
            Closed += (s, e) => { if (src != null) UnregisterHotKey(src.Handle, HOTKEY_ID); overlay?.ReallyClose(); };
        }

        IntPtr WndProc(IntPtr hwnd, int msg, IntPtr wParam, IntPtr lParam, ref bool handled)
        {
            if (msg == 0x0312 && wParam.ToInt32() == HOTKEY_ID) { ToggleOverlay(); handled = true; }
            return IntPtr.Zero;
        }

        bool RegisterKey()
        {
            if (src == null) return false;
            UnregisterHotKey(src.Handle, HOTKEY_ID);
            uint mods = 0x4000; uint vk = 0; // MOD_NOREPEAT
            foreach (var part in (Program.Cfg.hotkey ?? "").Split('+'))
            {
                var p = part.Trim();
                if (p == "Ctrl") mods |= 2; else if (p == "Alt") mods |= 1; else if (p == "Shift") mods |= 4;
                else if (p == "Space") vk = 0x20; else if (p == "`") vk = 0xC0;
                else if (p.Length == 1) vk = (uint)char.ToUpperInvariant(p[0]);
                else if (p.StartsWith("F") && int.TryParse(p.Substring(1), out int f) && f >= 1 && f <= 12) vk = (uint)(0x70 + f - 1);
            }
            return vk != 0 && RegisterHotKey(src.Handle, HOTKEY_ID, mods, vk);
        }

        void ToggleOverlay()
        {
            if (overlay == null) overlay = new OverlayWindow(this);
            if (overlay.IsVisible && overlay.IsActive) overlay.Hide();
            else overlay.ShowAndFocus();
        }

        public void SendSettings(WebView2 target)
        {
            try { target.CoreWebView2?.PostWebMessageAsJson(JsonSerializer.Serialize(new { type = "settings", hotkey = Program.Cfg.hotkey, opacity = Program.Cfg.opacity, hotkeyOk })); } catch { }
        }

        public void OnMessage(string json)
        {
            using var doc = JsonDocument.Parse(json);
            var root = doc.RootElement;
            if (root.ValueKind != JsonValueKind.Object || !root.TryGetProperty("type", out var t)) return;
            switch (t.GetString())
            {
                case "ready": SendSettings(wv); break;
                case "open": if (root.TryGetProperty("url", out var u)) Program.OpenExternal(u.GetString()); break;
                case "overlay": ToggleOverlay(); break;
                case "hideOverlay": overlay?.Hide(); break;
                case "opacity":
                    if (root.TryGetProperty("value", out var o) && o.TryGetInt32(out int op)) { Program.Cfg.opacity = Math.Clamp(op, 35, 100); Program.SaveSettings(); overlay?.ApplyOpacity(); }
                    break;
                case "hotkey":
                    if (root.TryGetProperty("value", out var h)) { Program.Cfg.hotkey = h.GetString(); hotkeyOk = RegisterKey(); Program.SaveSettings(); overlay?.UpdateTitle(); SendSettings(wv); if (!hotkeyOk) MessageBox.Show("That shortcut is already used by another program. Pick a different one.", "Planet Pal"); }
                    break;
            }
        }
    }

    public class OverlayWindow : Window
    {
        readonly WebView2 wv = new WebView2 { DefaultBackgroundColor = System.Drawing.Color.FromArgb(255, 244, 236) };
        readonly MainWindow main;
        readonly TextBlock title = new TextBlock { Foreground = Brushes.White, VerticalAlignment = VerticalAlignment.Center, Margin = new Thickness(10, 0, 0, 0), FontSize = 12, FontWeight = FontWeights.Bold };
        bool reallyClose, ready;

        [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr hWnd, int nIndex);
        [DllImport("user32.dll")] static extern int SetWindowLong(IntPtr hWnd, int nIndex, int dwNewLong);
        [DllImport("user32.dll")] static extern bool SetLayeredWindowAttributes(IntPtr hwnd, uint crKey, byte bAlpha, uint dwFlags);

        public OverlayWindow(MainWindow owner)
        {
            main = owner;
            Title = "Planet Pal overlay";
            WindowStyle = WindowStyle.None; ResizeMode = ResizeMode.CanResize; Topmost = true; ShowInTaskbar = false;
            Width = Program.Cfg.ovWidth; Height = Program.Cfg.ovHeight; MinWidth = 300; MinHeight = 260;
            var wa = SystemParameters.WorkArea;
            Left = double.IsNaN(Program.Cfg.ovLeft) ? wa.Right - Width - 24 : Math.Max(wa.Left, Math.Min(Program.Cfg.ovLeft, wa.Right - 80));
            Top = double.IsNaN(Program.Cfg.ovTop) ? wa.Top + 60 : Math.Max(wa.Top, Math.Min(Program.Cfg.ovTop, wa.Bottom - 80));
            Background = new SolidColorBrush(Color.FromRgb(255, 217, 230));
            Icon = Program.Icon();
            WindowChrome.SetWindowChrome(this, new WindowChrome { CaptionHeight = 0, ResizeBorderThickness = new Thickness(6), GlassFrameThickness = new Thickness(0), CornerRadius = new CornerRadius(0) });

            var grid = new Grid { Margin = new Thickness(5) };
            grid.RowDefinitions.Add(new RowDefinition { Height = new GridLength(28) });
            grid.RowDefinitions.Add(new RowDefinition());
            var bar = new DockPanel { Background = new SolidColorBrush(Color.FromRgb(255, 127, 168)), LastChildFill = true };
            bar.MouseLeftButtonDown += (s, e) => { if (e.ButtonState == MouseButtonState.Pressed) try { DragMove(); } catch { } };
            var close = new Button { Content = "✕", Width = 30, Background = Brushes.Transparent, Foreground = Brushes.White, BorderThickness = new Thickness(0), ToolTip = "Hide (Esc)" };
            close.Click += (s, e) => Hide();
            DockPanel.SetDock(close, Dock.Right);
            bar.Children.Add(close); bar.Children.Add(title);
            Grid.SetRow(bar, 0); Grid.SetRow(wv, 1);
            grid.Children.Add(bar); grid.Children.Add(wv);
            Content = grid;
            UpdateTitle();

            SourceInitialized += (s, e) => ApplyOpacity();
            Loaded += async (s, e) => { ready = await Program.InitWeb(wv, true, main.OnMessage); };
            Closing += (s, e) => { SavePlace(); if (!reallyClose) { e.Cancel = true; Hide(); } };
            IsVisibleChanged += (s, e) => { if (!IsVisible) SavePlace(); };
        }

        void SavePlace()
        {
            if (WindowState != WindowState.Normal) return;
            Program.Cfg.ovLeft = Left; Program.Cfg.ovTop = Top; Program.Cfg.ovWidth = Width; Program.Cfg.ovHeight = Height;
            Program.SaveSettings();
        }
        public void UpdateTitle() { title.Text = "✿ Petit Planet pal  ·  " + Program.Cfg.hotkey + " to show or hide  ·  drag here to move"; }
        public void ReallyClose() { reallyClose = true; Close(); }

        public void ApplyOpacity()
        {
            var h = new WindowInteropHelper(this).Handle;
            if (h == IntPtr.Zero) return;
            const int GWL_EXSTYLE = -20, WS_EX_LAYERED = 0x80000;
            SetWindowLong(h, GWL_EXSTYLE, GetWindowLong(h, GWL_EXSTYLE) | WS_EX_LAYERED);
            SetLayeredWindowAttributes(h, 0, (byte)(255 * Math.Clamp(Program.Cfg.opacity, 35, 100) / 100), 2);
        }

        public void ShowAndFocus()
        {
            Show(); Activate();
            wv.Focus();
            if (ready) try { wv.CoreWebView2?.PostWebMessageAsJson("{\"type\":\"focus\"}"); } catch { }
        }
    }
}
