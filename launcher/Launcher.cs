// Launcher de Metin2 Amigos
// - Lee config.json desde GitHub (direccion actual del servidor de descargas)
// - Compara el cliente local con manifest.json (tamano + SHA1) y descarga lo que falte o haya cambiado
// - Muestra si el servidor esta en linea y arranca el juego
// Compilar: csc.exe /target:winexe /out:Launcher.exe /r:System.Web.Extensions.dll Launcher.cs
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;

[assembly: System.Reflection.AssemblyTitle("Metin2 Amigos Launcher")]
[assembly: System.Reflection.AssemblyVersion("1.4.0.0")]

namespace Metin2Launcher
{
    // Ventana de opciones: edita metin2.cfg (resolucion, modo ventana, distancia de vision)
    class OptionsForm : Form
    {
        [System.Runtime.InteropServices.StructLayout(System.Runtime.InteropServices.LayoutKind.Sequential, CharSet = System.Runtime.InteropServices.CharSet.Ansi)]
        struct DEVMODE
        {
            [System.Runtime.InteropServices.MarshalAs(System.Runtime.InteropServices.UnmanagedType.ByValTStr, SizeConst = 32)] public string dmDeviceName;
            public short dmSpecVersion, dmDriverVersion, dmSize, dmDriverExtra;
            public int dmFields, dmPositionX, dmPositionY, dmDisplayOrientation, dmDisplayFixedOutput;
            public short dmColor, dmDuplex, dmYResolution, dmTTOption, dmCollate;
            [System.Runtime.InteropServices.MarshalAs(System.Runtime.InteropServices.UnmanagedType.ByValTStr, SizeConst = 32)] public string dmFormName;
            public short dmLogPixels;
            public int dmBitsPerPel, dmPelsWidth, dmPelsHeight, dmDisplayFlags, dmDisplayFrequency;
            public int dmICMMethod, dmICMIntent, dmMediaType, dmDitherType, dmReserved1, dmReserved2, dmPanningWidth, dmPanningHeight;
        }
        [System.Runtime.InteropServices.DllImport("user32.dll", CharSet = System.Runtime.InteropServices.CharSet.Ansi)]
        static extern bool EnumDisplaySettings(string deviceName, int modeNum, ref DEVMODE devMode);

        class Mode { public int W, H, Hz; public override string ToString() { return W + " x " + H; } }

        readonly string cfgPath;
        readonly List<string> lines = new List<string>();
        ComboBox cbRes, cbVis;
        CheckBox chkWindow;

        public OptionsForm(string cfgPath)
        {
            this.cfgPath = cfgPath;
            Text = "Opciones del juego";
            ClientSize = new Size(360, 230);
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MaximizeBox = MinimizeBox = false;
            StartPosition = FormStartPosition.CenterParent;
            BackColor = Color.FromArgb(24, 20, 18);
            ForeColor = Color.FromArgb(230, 220, 200);
            Font = new Font("Segoe UI", 9.5f);

            Controls.Add(new Label { Text = "Resolucion", Location = new Point(20, 24), AutoSize = true });
            cbRes = new ComboBox { Location = new Point(150, 20), Width = 180, DropDownStyle = ComboBoxStyle.DropDownList };
            Controls.Add(cbRes);
            chkWindow = new CheckBox { Text = "Jugar en ventana", Location = new Point(150, 60), AutoSize = true };
            Controls.Add(chkWindow);
            Controls.Add(new Label { Text = "Distancia de vision", Location = new Point(20, 104), AutoSize = true });
            cbVis = new ComboBox { Location = new Point(150, 100), Width = 180, DropDownStyle = ComboBoxStyle.DropDownList };
            cbVis.Items.AddRange(new object[] { "Corta (mas rapido)", "Media", "Larga" });
            Controls.Add(cbVis);

            var ok = new Button { Text = "Guardar", Location = new Point(150, 170), Size = new Size(85, 32), FlatStyle = FlatStyle.Flat, BackColor = Color.FromArgb(60, 42, 28) };
            var cancel = new Button { Text = "Cancelar", Location = new Point(245, 170), Size = new Size(85, 32), FlatStyle = FlatStyle.Flat, BackColor = Color.FromArgb(60, 42, 28) };
            ok.Click += delegate { Save(); DialogResult = DialogResult.OK; Close(); };
            cancel.Click += delegate { Close(); };
            Controls.Add(ok);
            Controls.Add(cancel);
            AcceptButton = ok;
            CancelButton = cancel;

            LoadValues();
        }

        List<Mode> GetModes()
        {
            var best = new Dictionary<string, Mode>();
            var dm = new DEVMODE();
            dm.dmSize = (short)System.Runtime.InteropServices.Marshal.SizeOf(typeof(DEVMODE));
            for (int i = 0; EnumDisplaySettings(null, i, ref dm); i++)
            {
                if (dm.dmBitsPerPel != 32 || dm.dmPelsWidth < 800 || dm.dmPelsHeight < 600) continue;
                string k = dm.dmPelsWidth + "x" + dm.dmPelsHeight;
                Mode m;
                if (!best.TryGetValue(k, out m) || dm.dmDisplayFrequency > m.Hz)
                    best[k] = new Mode { W = dm.dmPelsWidth, H = dm.dmPelsHeight, Hz = dm.dmDisplayFrequency };
            }
            var list = new List<Mode>(best.Values);
            if (list.Count == 0)
            {
                var b = Screen.PrimaryScreen.Bounds;
                list.Add(new Mode { W = b.Width, H = b.Height, Hz = 60 });
            }
            list.Sort(delegate (Mode a, Mode b2) { return a.W != b2.W ? a.W.CompareTo(b2.W) : a.H.CompareTo(b2.H); });
            return list;
        }

        string Get(string key, string def)
        {
            foreach (var l in lines)
            {
                var p = l.Split(new[] { ' ', '\t' }, StringSplitOptions.RemoveEmptyEntries);
                if (p.Length >= 2 && p[0].Equals(key, StringComparison.OrdinalIgnoreCase)) return p[1];
            }
            return def;
        }

        void Set(string key, string value)
        {
            for (int i = 0; i < lines.Count; i++)
            {
                var p = lines[i].Split(new[] { ' ', '\t' }, StringSplitOptions.RemoveEmptyEntries);
                if (p.Length >= 1 && p[0].Equals(key, StringComparison.OrdinalIgnoreCase)) { lines[i] = key + "\t\t\t\t" + value; return; }
            }
            lines.Add(key + "\t\t\t\t" + value);
        }

        void LoadValues()
        {
            // El cliente deja de leer metin2.cfg en la primera linea vacia: se descartan para que
            // ningun valor (como WINDOWED) quede detras de una y sea ignorado.
            if (File.Exists(cfgPath))
                foreach (var l in File.ReadAllLines(cfgPath))
                    if (l.Trim().Length > 0) lines.Add(l);
            var screen = Screen.PrimaryScreen.Bounds;
            int w, h;
            if (!int.TryParse(Get("WIDTH", ""), out w)) w = screen.Width;
            if (!int.TryParse(Get("HEIGHT", ""), out h)) h = screen.Height;
            var modes = GetModes();
            // En ventana la altura guardada puede ser algo menor que la de la pantalla
            bool found = false;
            foreach (var m in modes) { cbRes.Items.Add(m); if (m.W == w && m.H == h) { cbRes.SelectedItem = m; found = true; } }
            if (!found)
            {
                var cur = new Mode { W = w, H = h, Hz = 60 };
                cbRes.Items.Add(cur);
                cbRes.SelectedItem = cur;
            }
            chkWindow.Checked = Get("WINDOWED", "1") == "1";
            int vis;
            if (!int.TryParse(Get("VISIBILITY", "3"), out vis) || vis < 1 || vis > 3) vis = 3;
            cbVis.SelectedIndex = vis - 1;
        }

        void Save()
        {
            var m = (Mode)cbRes.SelectedItem;
            if (lines.Count == 0)
            {
                // Valores por defecto del cliente para un metin2.cfg nuevo
                lines.AddRange(new[] { "BPP\t\t\t\t32", "SOFTWARE_CURSOR\t\t\t0", "OBJECT_CULLING\t\t\t1", "MUSIC_VOLUME\t\t\t0.5", "VOICE_VOLUME\t\t\t1", "GAMMA\t\t\t\t1", "IS_SAVE_ID\t\t\t0", "SAVE_ID\t\t\t\t0", "PRE_LOADING_DELAY_TIME\t\t20", "DECOMPRESSED_TEXTURE\t\t0", "USE_DEFAULT_IME\t\t\t0", "SOFTWARE_TILING\t\t\t0", "SHADOW_LEVEL\t\t\t3" });
            }
            Set("WIDTH", m.W.ToString());
            Set("HEIGHT", m.H.ToString());
            Set("FREQUENCY", (m.Hz > 0 ? m.Hz : 60).ToString());
            Set("WINDOWED", chkWindow.Checked ? "1" : "0");
            Set("VISIBILITY", (cbVis.SelectedIndex + 1).ToString());
            File.WriteAllLines(cfgPath, lines.ToArray());
        }
    }

    class ManifestFile
    {
        public string path;
        public long size;
        public string sha1;
    }

    class MainForm : Form
    {
        const string ConfigUrl = "https://raw.githubusercontent.com/Jordioka/metin2-amigos/main/config.json";
        const string GameExe = "Metin2Distribute.exe";
        const string CacheFile = "launcher_cache.dat";

        // El juego se instala en una subcarpeta junto al launcher, para no mezclarse con otros archivos
        const string GameFolder = "Metin2Amigos";
        static readonly string launcherDir = AppDomain.CurrentDomain.BaseDirectory;
        readonly string baseDir = Path.Combine(launcherDir, GameFolder);
        // Archivos propios del jugador que se trasladan si venia de una instalacion antigua
        static readonly string[] UserFiles = { "metin2.cfg", "channel.inf", "mouse.cfg", "login_guardado.cfg", "launcher_cache.dat", "syserr.txt" };
        Label lblTitle, lblServer, lblStatus, lblFile;
        ProgressBar barTotal, barFile;
        Button btnPlay, btnWeb, btnRepair, btnOptions;
        string webUrl = "https://github.com/Jordioka/metin2-amigos";
        volatile bool working;

        public MainForm()
        {
            Text = "Metin2 Amigos";
            ClientSize = new Size(560, 300);
            FormBorderStyle = FormBorderStyle.FixedSingle;
            MaximizeBox = false;
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Color.FromArgb(24, 20, 18);
            ForeColor = Color.FromArgb(230, 220, 200);
            Font = new Font("Segoe UI", 9.5f);
            try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }

            lblTitle = new Label { Text = "METIN2 AMIGOS", Font = new Font("Georgia", 22f, FontStyle.Bold), ForeColor = Color.FromArgb(214, 170, 90), AutoSize = true, Location = new Point(24, 18) };
            lblServer = new Label { Text = "Servidor: comprobando...", AutoSize = true, Location = new Point(28, 70) };
            lblStatus = new Label { Text = "Preparando...", AutoSize = false, Size = new Size(504, 22), Location = new Point(28, 110) };
            barTotal = new ProgressBar { Location = new Point(28, 136), Size = new Size(504, 22) };
            lblFile = new Label { Text = "", AutoSize = false, Size = new Size(504, 20), Location = new Point(28, 166), ForeColor = Color.FromArgb(170, 160, 145) };
            barFile = new ProgressBar { Location = new Point(28, 188), Size = new Size(504, 12) };

            btnPlay = MakeButton("JUGAR", new Point(392, 232), new Size(140, 44));
            btnPlay.Font = new Font("Segoe UI", 12f, FontStyle.Bold);
            btnPlay.Enabled = false;
            btnPlay.Click += delegate { Play(); };
            btnWeb = MakeButton("Web / Registro", new Point(28, 240), new Size(112, 32));
            btnWeb.Click += delegate { try { Process.Start(webUrl); } catch { } };
            btnOptions = MakeButton("Opciones", new Point(148, 240), new Size(112, 32));
            btnOptions.Click += delegate
            {
                try { Directory.CreateDirectory(baseDir); using (var f = new OptionsForm(Path.Combine(baseDir, "metin2.cfg"))) f.ShowDialog(this); }
                catch (Exception ex) { MessageBox.Show("No se pudieron cambiar las opciones: " + ex.Message, Text); }
            };
            btnRepair = MakeButton("Reparar", new Point(268, 240), new Size(112, 32));
            btnRepair.Click += delegate { StartUpdate(true); };

            Controls.AddRange(new Control[] { lblTitle, lblServer, lblStatus, barTotal, lblFile, barFile, btnPlay, btnWeb, btnOptions, btnRepair });
            Shown += delegate { StartUpdate(false); };
        }

        Button MakeButton(string text, Point loc, Size size)
        {
            var b = new Button { Text = text, Location = loc, Size = size, FlatStyle = FlatStyle.Flat, BackColor = Color.FromArgb(60, 42, 28), ForeColor = Color.FromArgb(240, 225, 195) };
            b.FlatAppearance.BorderColor = Color.FromArgb(150, 110, 60);
            return b;
        }

        void Ui(Action a)
        {
            if (IsDisposed) return;
            try { BeginInvoke(a); } catch { }
        }

        void SetStatus(string s) { Ui(delegate { lblStatus.Text = s; }); }

        void StartUpdate(bool repair)
        {
            if (working) return;
            if (RunningClients() > 0)
            {
                if (repair)
                {
                    MessageBox.Show("Cierra todos los clientes del juego antes de reparar.", Text);
                    return;
                }
                // Ya hay clientes abiertos: no se tocan los archivos, solo se deja abrir otro.
                SetStatus("Hay " + RunningClients() + " cliente(s) abierto(s). Puedes abrir otro.");
                btnPlay.Enabled = File.Exists(Path.Combine(baseDir, GameExe));
                return;
            }
            working = true;
            btnPlay.Enabled = false;
            btnRepair.Enabled = false;
            var t = new Thread(delegate () { UpdateWorker(repair); });
            t.IsBackground = true;
            t.Start();
        }

        static WebClient NewClient()
        {
            var wc = new WebClient();
            wc.Headers[HttpRequestHeader.UserAgent] = "Metin2AmigosLauncher/1.0";
            wc.Encoding = Encoding.UTF8;
            return wc;
        }

        void UpdateWorker(bool repair)
        {
            bool ok = false;
            try
            {
                SetStatus("Leyendo configuracion...");
                var json = new JavaScriptSerializer { MaxJsonLength = int.MaxValue };
                Dictionary<string, object> cfg;
                using (var wc = NewClient())
                    cfg = json.Deserialize<Dictionary<string, object>>(wc.DownloadString(ConfigUrl + "?t=" + DateTime.UtcNow.Ticks));
                string baseUrl = ((string)cfg["base_url"]).TrimEnd('/');
                if (cfg.ContainsKey("web_url")) webUrl = (string)cfg["web_url"];
                if (!repair && TrySelfUpdate(cfg)) return;

                CheckServer(baseUrl);

                SetStatus("Comprobando archivos...");
                List<ManifestFile> files;
                using (var wc = NewClient())
                {
                    var m = json.Deserialize<Dictionary<string, object>>(wc.DownloadString(baseUrl + "/files/manifest.json?t=" + DateTime.UtcNow.Ticks));
                    files = new List<ManifestFile>();
                    foreach (Dictionary<string, object> f in (System.Collections.ArrayList)m["files"])
                        files.Add(new ManifestFile { path = (string)f["path"], size = Convert.ToInt64(f["size"]), sha1 = ((string)f["sha1"]).ToLowerInvariant() });
                }

                Directory.CreateDirectory(baseDir);
                MigrateOldInstall(files);

                var cache = repair ? new Dictionary<string, string>() : LoadCache();
                var todo = new List<ManifestFile>();
                long todoBytes = 0;
                int i = 0;
                foreach (var f in files)
                {
                    i++;
                    if (!SafePath(f.path)) continue;
                    string local = Path.Combine(baseDir, f.path.Replace('/', Path.DirectorySeparatorChar));
                    int pct = i * 100 / files.Count;
                    Ui(delegate { barTotal.Value = pct; lblFile.Text = f.path; });
                    if (!FileMatches(local, f, cache)) { todo.Add(f); todoBytes += f.size; }
                }
                SaveCache(cache);

                if (todo.Count > 0)
                {
                    long done = 0;
                    int n = 0;
                    foreach (var f in todo)
                    {
                        n++;
                        string local = Path.Combine(baseDir, f.path.Replace('/', Path.DirectorySeparatorChar));
                        SetStatus(string.Format("Descargando {0} de {1} ({2:N0} de {3:N0} MB)", n, todo.Count, done / 1048576, todoBytes / 1048576));
                        Download(baseUrl + "/files/" + EscapePath(f.path), local, f, done, todoBytes);
                        done += f.size;
                        var fi = new FileInfo(local);
                        cache[f.path] = fi.Length + "|" + fi.LastWriteTimeUtc.Ticks + "|" + f.sha1;
                        SaveCache(cache);
                    }
                }
                Ui(delegate { barTotal.Value = 100; barFile.Value = 100; lblFile.Text = ""; });
                SetStatus(todo.Count > 0 ? "Cliente actualizado. ¡Listo para jugar!" : "El cliente esta al dia. ¡Listo para jugar!");
                ok = true;
            }
            catch (Exception ex)
            {
                SetStatus("Error: " + ex.Message);
                Ui(delegate { lblFile.Text = "No se pudo actualizar. Si el juego ya esta instalado puedes jugar igualmente."; });
            }
            finally
            {
                bool canPlay = ok || File.Exists(Path.Combine(baseDir, GameExe));
                Ui(delegate { btnPlay.Enabled = canPlay; btnRepair.Enabled = true; });
                working = false;
            }
        }

        // Versiones 1.0/1.1 instalaban el juego junto al launcher. Si se detecta, se mueven a la
        // subcarpeta solo los archivos que coinciden en ruta y tamano con el manifest (y los del jugador).
        void MigrateOldInstall(List<ManifestFile> files)
        {
            if (File.Exists(Path.Combine(baseDir, GameExe)) || !File.Exists(Path.Combine(launcherDir, GameExe))) return;
            SetStatus("Moviendo el juego a la carpeta " + GameFolder + "...");
            var dirs = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var f in files)
            {
                if (!SafePath(f.path)) continue;
                string rel = f.path.Replace('/', Path.DirectorySeparatorChar);
                string src = Path.Combine(launcherDir, rel);
                string dst = Path.Combine(baseDir, rel);
                try
                {
                    var fi = new FileInfo(src);
                    if (!fi.Exists || fi.Length != f.size || File.Exists(dst)) continue;
                    Directory.CreateDirectory(Path.GetDirectoryName(dst));
                    File.Move(src, dst);
                    string d = Path.GetDirectoryName(src);
                    while (d != null && d.Length > launcherDir.TrimEnd('\\').Length) { dirs.Add(d); d = Path.GetDirectoryName(d); }
                }
                catch { }
            }
            foreach (var u in UserFiles)
            {
                try
                {
                    string src = Path.Combine(launcherDir, u), dst = Path.Combine(baseDir, u);
                    if (File.Exists(src) && !File.Exists(dst)) File.Move(src, dst);
                }
                catch { }
            }
            // Borrar las carpetas que hayan quedado vacias (las mas profundas primero)
            var list = new List<string>(dirs);
            list.Sort(delegate (string a, string b) { return b.Length.CompareTo(a.Length); });
            foreach (var d in list)
            {
                try { if (Directory.Exists(d) && Directory.GetFileSystemEntries(d).Length == 0) Directory.Delete(d); } catch { }
            }
        }

        // Si config.json anuncia una version mas nueva del launcher, la descarga y se reinicia con ella.
        bool TrySelfUpdate(Dictionary<string, object> cfg)
        {
            try
            {
                if (!cfg.ContainsKey("launcher_version") || !cfg.ContainsKey("launcher_url")) return false;
                var remote = new Version((string)cfg["launcher_version"]);
                var local = System.Reflection.Assembly.GetExecutingAssembly().GetName().Version;
                if (remote <= local) return false;

                SetStatus("Actualizando el launcher a la version " + remote + "...");
                string exe = Application.ExecutablePath;
                string tmp = exe + ".new";
                using (var wc = NewClient()) wc.DownloadFile((string)cfg["launcher_url"], tmp);
                if (new FileInfo(tmp).Length < 10000) { File.Delete(tmp); return false; }

                string cmd = Path.Combine(Path.GetTempPath(), "metin2_launcher_update.cmd");
                File.WriteAllText(cmd,
                    "@echo off\r\n" +
                    "ping -n 3 127.0.0.1 >nul\r\n" +
                    "move /y \"" + tmp + "\" \"" + exe + "\" >nul\r\n" +
                    "start \"\" \"" + exe + "\"\r\n" +
                    "del \"%~f0\"\r\n", Encoding.Default);
                Process.Start(new ProcessStartInfo("cmd.exe", "/c \"" + cmd + "\"") { WindowStyle = ProcessWindowStyle.Hidden, CreateNoWindow = true });
                Ui(delegate { Close(); });
                return true;
            }
            catch
            {
                return false; // si falla, se sigue con el launcher actual
            }
        }

        void CheckServer(string baseUrl)
        {
            try
            {
                using (var wc = NewClient())
                {
                    var st = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(wc.DownloadString(baseUrl + "/api/status"));
                    bool online = st.ContainsKey("online") && (bool)st["online"];
                    Ui(delegate
                    {
                        lblServer.Text = online ? "Servidor: EN LINEA" : "Servidor: APAGADO";
                        lblServer.ForeColor = online ? Color.FromArgb(120, 210, 120) : Color.FromArgb(230, 110, 100);
                    });
                }
            }
            catch
            {
                Ui(delegate { lblServer.Text = "Servidor: sin conexion"; lblServer.ForeColor = Color.FromArgb(230, 110, 100); });
            }
        }

        static bool SafePath(string p)
        {
            if (string.IsNullOrEmpty(p) || p.Contains("..") || p.Contains(":") || p.StartsWith("/") || p.StartsWith("\\")) return false;
            string lower = p.ToLowerInvariant();
            return !(lower == "launcher.exe" || lower == CacheFile);
        }

        static string EscapePath(string p)
        {
            var parts = p.Split('/');
            for (int k = 0; k < parts.Length; k++) parts[k] = Uri.EscapeDataString(parts[k]);
            return string.Join("/", parts);
        }

        bool FileMatches(string local, ManifestFile f, Dictionary<string, string> cache)
        {
            var fi = new FileInfo(local);
            if (!fi.Exists || fi.Length != f.size) return false;
            string key = fi.Length + "|" + fi.LastWriteTimeUtc.Ticks + "|";
            string c;
            if (cache.TryGetValue(f.path, out c) && c == key + f.sha1) return true;
            string h = Sha1(local);
            cache[f.path] = key + h;
            return h == f.sha1;
        }

        static string Sha1(string file)
        {
            using (var s = File.OpenRead(file))
            using (var sha = SHA1.Create())
                return BitConverter.ToString(sha.ComputeHash(s)).Replace("-", "").ToLowerInvariant();
        }

        void Download(string url, string local, ManifestFile f, long doneBefore, long totalBytes)
        {
            Directory.CreateDirectory(Path.GetDirectoryName(local));
            string part = local + ".part";
            var req = (HttpWebRequest)WebRequest.Create(url);
            req.UserAgent = "Metin2AmigosLauncher/1.0";
            req.Timeout = 30000;
            req.ReadWriteTimeout = 60000;
            using (var resp = (HttpWebResponse)req.GetResponse())
            using (var rs = resp.GetResponseStream())
            using (var fs = new FileStream(part, FileMode.Create, FileAccess.Write))
            using (var sha = SHA1.Create())
            {
                var buf = new byte[256 * 1024];
                long got = 0;
                int r, lastPct = -1;
                while ((r = rs.Read(buf, 0, buf.Length)) > 0)
                {
                    fs.Write(buf, 0, r);
                    sha.TransformBlock(buf, 0, r, null, 0);
                    got += r;
                    int pf = f.size > 0 ? (int)(got * 100 / f.size) : 100;
                    int pt = totalBytes > 0 ? (int)((doneBefore + got) * 100 / totalBytes) : 100;
                    if (pf != lastPct)
                    {
                        lastPct = pf;
                        Ui(delegate { barFile.Value = Math.Min(pf, 100); barTotal.Value = Math.Min(pt, 100); lblFile.Text = f.path; });
                    }
                }
                sha.TransformFinalBlock(buf, 0, 0);
                string h = BitConverter.ToString(sha.Hash).Replace("-", "").ToLowerInvariant();
                if (got != f.size || h != f.sha1) throw new IOException("Archivo corrupto al descargar: " + f.path);
            }
            if (File.Exists(local)) File.Delete(local);
            File.Move(part, local);
        }

        Dictionary<string, string> LoadCache()
        {
            var d = new Dictionary<string, string>();
            try
            {
                foreach (var line in File.ReadAllLines(Path.Combine(baseDir, CacheFile)))
                {
                    int t = line.IndexOf('\t');
                    if (t > 0) d[line.Substring(0, t)] = line.Substring(t + 1);
                }
            }
            catch { }
            return d;
        }

        void SaveCache(Dictionary<string, string> d)
        {
            try
            {
                var sb = new StringBuilder();
                foreach (var kv in d) sb.Append(kv.Key).Append('\t').Append(kv.Value).Append('\n');
                File.WriteAllText(Path.Combine(baseDir, CacheFile), sb.ToString());
            }
            catch { }
        }

        void Play()
        {
            string exe = Path.Combine(baseDir, GameExe);
            if (!File.Exists(exe)) { MessageBox.Show("No se encuentra " + GameExe, Text); return; }
            try
            {
                Process.Start(new ProcessStartInfo(exe) { WorkingDirectory = baseDir, UseShellExecute = true });
                // El launcher se queda abierto para poder lanzar mas clientes.
                SetStatus("Cliente abierto. Pulsa JUGAR otra vez para abrir otro.");
                btnPlay.Enabled = false;
                var t = new System.Windows.Forms.Timer { Interval = 2500 };
                t.Tick += delegate { t.Stop(); t.Dispose(); if (!IsDisposed) { btnPlay.Enabled = true; SetStatus("Clientes abiertos: " + RunningClients() + ". Pulsa JUGAR para abrir otro."); } };
                t.Start();
            }
            catch (Exception ex) { MessageBox.Show("No se pudo abrir el juego: " + ex.Message, Text); }
        }

        int RunningClients()
        {
            try { return Process.GetProcessesByName(Path.GetFileNameWithoutExtension(GameExe)).Length; }
            catch { return 0; }
        }

        [STAThread]
        static void Main()
        {
            ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072; // TLS 1.2
            ServicePointManager.DefaultConnectionLimit = 8;
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new MainForm());
        }
    }
}
