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
[assembly: System.Reflection.AssemblyVersion("1.6.0.0")]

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
        const string GameExe = "Metin2.exe";
        // Clave publica: solo se acepta lo firmado con la privada, que no sale del PC del servidor (launcher\firma.ps1)
        const string ClavePublica = "<RSAKeyValue><Modulus>9nsOHSug6gPx34DsHB5uLyITYLklBLgMcCHUS2L50WUMmMmWKydnWjk8zwY51D8wBmVwgVFNfdYMBNzMBQWJC6HXpytvNKzkKy8BjoV5U24132gBD3ww1smyxoy8fscqg4QaAIjEm8cL0I1bBf5Ui7b8Pkf1xFnpn8CnHM6YfujEHhThCs5+EilB4ipFrZexpUh7ddP853C0ybKUIglF9KFKNChUOT288wv0pLx/ABnw73Q0ziu1SXKwgTf4OWinDHM9N82nR1ckyFi+qG5IP1X7m7M15PUYy/kRWfwINAIsuyI+PKVMH1j3VvN+FOrSY29B1QsRuDISRLlYcwrAiAAft8F4i3kLh2wa/gr+JsOc4OXJu5AH1naNrW602VCT/jTecrlekNG63RutjZmn2tvQyV+K8q2SXJY8o1NGvI80gy9xOFzHhSUYzxvG9mBacYNMYrqum3+/Uonf8EJwSicTt5u7WJ5DcrsaP8mqhXbyzN39bMciVYfNB6HbQFU1</Modulus><Exponent>AQAB</Exponent></RSAKeyValue>";
        const string CacheFile = "launcher_cache.dat";

        // El juego se instala en una subcarpeta junto al launcher, para no mezclarse con otros archivos
        const string GameFolder = "Metin2Nuevo";
        // Carpeta del cliente antiguo (launcher 1.4 y anteriores)
        const string OldFolder = "Metin2Amigos", OldExe = "Metin2Distribute.exe";
        static readonly string launcherDir = AppDomain.CurrentDomain.BaseDirectory;
        readonly string baseDir = Path.Combine(launcherDir, GameFolder);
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
            btnWeb = MakeButton("Web / Registro", new Point(28, 240), new Size(112, 32));
            btnWeb.Click += delegate { try { Process.Start(webUrl); } catch { } };
            btnRepair = MakeButton("Reparar", new Point(148, 240), new Size(112, 32));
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
            bool ok = false, tocado = false;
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
                    byte[] lista = null;
                    for (int intento = 1; lista == null; intento++)
                    {
                        byte[] b = wc.DownloadData(baseUrl + "/files/manifest.json?t=" + DateTime.UtcNow.Ticks);
                        string firma = "";
                        try { firma = wc.DownloadString(baseUrl + "/files/manifest.sig?t=" + DateTime.UtcNow.Ticks); } catch (WebException) { }
                        if (Firmado(b, firma)) lista = b;
                        else if (intento >= 4) throw new IOException("la lista de archivos no lleva una firma válida. No se ha descargado nada; avisa al administrador.");
                        else { SetStatus("Hay una actualización a medio publicar, esperando..."); Thread.Sleep(4000); }
                    }
                    var m = json.Deserialize<Dictionary<string, object>>(Encoding.UTF8.GetString(lista));
                    files = new List<ManifestFile>();
                    foreach (Dictionary<string, object> f in (System.Collections.ArrayList)m["files"])
                        files.Add(new ManifestFile { path = (string)f["path"], size = Convert.ToInt64(f["size"]), sha1 = ((string)f["sha1"]).ToLowerInvariant() });
                }

                if (!files.Exists(delegate (ManifestFile f) { return f.path == GameExe; }))
                    throw new IOException("el cliente nuevo se esta subiendo; vuelve a probar en unos minutos.");
                Directory.CreateDirectory(baseDir);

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
                    long libre = new DriveInfo(Path.GetPathRoot(baseDir)).AvailableFreeSpace;
                    if (libre < todoBytes + (300L << 20))
                        throw new IOException(string.Format("no hay sitio en el disco: hacen falta {0:N1} GB libres.", (todoBytes + (300L << 20)) / 1073741824.0));
                    tocado = true;
                    long done = 0;
                    int n = 0;
                    foreach (var f in todo)
                    {
                        n++;
                        string local = Path.Combine(baseDir, f.path.Replace('/', Path.DirectorySeparatorChar));
                        SetStatus(string.Format("Descargando {0} de {1} ({2:N0} de {3:N0} MB)", n, todo.Count, done / 1048576, todoBytes / 1048576));
                        for (int intento = 1; ; intento++)
                        {
                            try { Download(baseUrl + "/files/" + EscapePath(f.path), local, f, done, todoBytes); break; }
                            catch (Exception ex)
                            {
                                if (intento >= 5) throw;
                                SetStatus("Se ha cortado la descarga, reintentando (" + ex.Message + ")");
                                Thread.Sleep(2000 * intento);
                            }
                        }
                        done += f.size;
                        var fi = new FileInfo(local);
                        cache[f.path] = fi.Length + "|" + fi.LastWriteTimeUtc.Ticks + "|" + f.sha1;
                        SaveCache(cache);
                    }
                }
                BorraPaquetesViejos(files);
                Ui(delegate { barTotal.Value = 100; barFile.Value = 100; lblFile.Text = ""; });
                SetStatus(todo.Count > 0 ? "Cliente actualizado. ¡Listo para jugar!" : "El cliente esta al dia. ¡Listo para jugar!");
                ok = true;
                Ui(OfreceBorrarAntiguo);
            }
            catch (Exception ex)
            {
                SetStatus("Error: " + ex.Message);
                Ui(delegate { lblFile.Text = "No se pudo actualizar. Pulsa Reparar para volver a intentarlo."; });
            }
            finally
            {
                // A medio actualizar no se deja jugar: habria paquetes de dos versiones.
                bool canPlay = ok || (!tocado && File.Exists(Path.Combine(baseDir, GameExe)) && !File.Exists(Path.Combine(baseDir, "a_medias")));
                try { string marca = Path.Combine(baseDir, "a_medias"); if (ok) File.Delete(marca); else if (tocado) File.WriteAllText(marca, ""); } catch { }
                Ui(delegate { btnPlay.Enabled = canPlay; btnRepair.Enabled = true; });
                working = false;
            }
        }

        // Los paquetes que ya no estan en la lista sobran: se borran solo los de recursos\p (*.paq), que son todos del launcher.
        void BorraPaquetesViejos(List<ManifestFile> files)
        {
            try
            {
                string dir = Path.Combine(baseDir, "recursos", "p");
                if (!Directory.Exists(dir)) return;
                var buenos = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                foreach (var f in files) buenos.Add(f.path);
                foreach (var f in Directory.GetFiles(dir, "*.paq")) if (!buenos.Contains("recursos/p/" + Path.GetFileName(f))) File.Delete(f);
                foreach (var f in Directory.GetFiles(dir, "*.part")) File.Delete(f);
            }
            catch { }
        }

        // El cliente antiguo ocupa unos 5 GB y ya no se usa: se pregunta una sola vez si se borra.
        void OfreceBorrarAntiguo()
        {
            try
            {
                string vieja = Path.Combine(launcherDir, OldFolder), marca = Path.Combine(baseDir, "antiguo_preguntado");
                if (!File.Exists(Path.Combine(vieja, OldExe)) || File.Exists(marca)) return;
                File.WriteAllText(marca, "");
                if (Process.GetProcessesByName(Path.GetFileNameWithoutExtension(OldExe)).Length > 0) return;
                var r = MessageBox.Show(this, "El juego nuevo ya esta instalado.\n\nEl cliente antiguo sigue en tu disco (unos 5 GB) y ya no hace falta:\n" + vieja + "\n\n¿Quieres borrarlo?", Text, MessageBoxButtons.YesNo, MessageBoxIcon.Question, MessageBoxDefaultButton.Button2);
                if (r != DialogResult.Yes) return;
                var t = new Thread(delegate () { try { Directory.Delete(vieja, true); SetStatus("Cliente antiguo borrado. ¡Listo para jugar!"); } catch (Exception ex) { SetStatus("No se pudo borrar del todo el cliente antiguo: " + ex.Message); } });
                t.IsBackground = true; t.Start();
            }
            catch { }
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
                // Sin firma valida, o si no es una version mas nueva, no se ejecuta nada.
                if (!cfg.ContainsKey("launcher_sig") || !Firmado(File.ReadAllBytes(tmp), (string)cfg["launcher_sig"])
                    || System.Reflection.AssemblyName.GetAssemblyName(tmp).Version <= local) { File.Delete(tmp); return false; }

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

        static bool Firmado(byte[] datos, string firma)
        {
            try
            {
                using (var rsa = new RSACryptoServiceProvider())
                {
                    rsa.PersistKeyInCsp = false;
                    rsa.FromXmlString(ClavePublica);
                    return rsa.VerifyData(datos, "SHA256", Convert.FromBase64String((firma ?? "").Trim()));
                }
            }
            catch { return false; }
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
            // Si quedo un trozo de antes, se sigue desde ahi
            long hay = File.Exists(part) ? new FileInfo(part).Length : 0;
            if (hay >= f.size) { File.Delete(part); hay = 0; }
            if (hay > 0) req.AddRange(hay);
            using (var resp = (HttpWebResponse)req.GetResponse())
            using (var rs = resp.GetResponseStream())
            using (var fs = new FileStream(part, FileMode.OpenOrCreate, FileAccess.ReadWrite))
            using (var sha = SHA1.Create())
            {
                var buf = new byte[256 * 1024];
                long got = 0;
                int r, lastPct = -1;
                if (resp.StatusCode != HttpStatusCode.PartialContent) { hay = 0; fs.SetLength(0); }
                while (got < hay && (r = fs.Read(buf, 0, (int)Math.Min(buf.Length, hay - got))) > 0) { sha.TransformBlock(buf, 0, r, null, 0); got += r; }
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
                if (got < f.size) throw new IOException("descarga incompleta: " + f.path);
                if (got != f.size || h != f.sha1) { fs.Dispose(); File.Delete(part); throw new IOException("Archivo corrupto al descargar: " + f.path); }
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
