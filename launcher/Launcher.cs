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
[assembly: System.Reflection.AssemblyVersion("1.0.0.0")]

namespace Metin2Launcher
{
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

        readonly string baseDir = AppDomain.CurrentDomain.BaseDirectory;
        Label lblTitle, lblServer, lblStatus, lblFile;
        ProgressBar barTotal, barFile;
        Button btnPlay, btnWeb, btnRepair;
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
            btnWeb = MakeButton("Web / Registro", new Point(28, 240), new Size(140, 32));
            btnWeb.Click += delegate { try { Process.Start(webUrl); } catch { } };
            btnRepair = MakeButton("Reparar cliente", new Point(178, 240), new Size(140, 32));
            btnRepair.Click += delegate { StartUpdate(true); };

            Controls.AddRange(new Control[] { lblTitle, lblServer, lblStatus, barTotal, lblFile, barFile, btnPlay, btnWeb, btnRepair });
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
            if (Process.GetProcessesByName(Path.GetFileNameWithoutExtension(GameExe)).Length > 0)
            {
                MessageBox.Show("Cierra el juego antes de actualizar.", Text);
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
                Close();
            }
            catch (Exception ex) { MessageBox.Show("No se pudo abrir el juego: " + ex.Message, Text); }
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
