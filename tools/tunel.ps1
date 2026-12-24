# Arranca el tunel rapido de Cloudflare hacia el servicio web de la VM
# y publica la nueva direccion en config.json del repositorio de GitHub.
# Uso: clic derecho -> "Ejecutar con PowerShell" (o: pwsh -File tunel.ps1)
$ErrorActionPreference = 'Stop'
$Cloudflared = 'C:\Program Files (x86)\cloudflared\cloudflared.exe'
$Origin      = 'http://192.168.1.37:8090'
$RepoDir     = Split-Path -Parent $PSScriptRoot
$StateDir    = Join-Path $env:LOCALAPPDATA 'Metin2Amigos'
$LogFile     = Join-Path $StateDir 'tunel.log'
$PidFile     = Join-Path $StateDir 'tunel.pid'
$Git         = 'C:\Program Files\Git\cmd\git.exe'

New-Item -ItemType Directory -Force $StateDir | Out-Null

# Parar el tunel anterior lanzado por este script, si sigue vivo
if (Test-Path $PidFile) {
    $old = Get-Content $PidFile -ErrorAction SilentlyContinue
    if ($old) {
        $p = Get-Process -Id $old -ErrorAction SilentlyContinue
        if ($p -and $p.ProcessName -eq 'cloudflared') { Stop-Process -Id $old -Force; Start-Sleep 1 }
    }
}

# Comprobar que el servicio de la VM responde
try { Invoke-RestMethod "$Origin/api/status" -TimeoutSec 5 | Out-Null }
catch { Write-Host "AVISO: el servicio web de la VM no responde. Arrancalo con: sh /root/webapi/start.sh" -ForegroundColor Yellow }

Remove-Item $LogFile -ErrorAction SilentlyContinue
$proc = Start-Process -FilePath $Cloudflared -ArgumentList @('tunnel', '--no-autoupdate', '--logfile', "`"$LogFile`"", '--url', $Origin) -WindowStyle Hidden -PassThru
$proc.Id | Set-Content $PidFile
Write-Host "Tunel arrancado (pid $($proc.Id)). Esperando direccion..."

$url = $null
for ($i = 0; $i -lt 60 -and -not $url; $i++) {
    Start-Sleep 1
    if (Test-Path $LogFile) {
        $m = [regex]::Match((Get-Content $LogFile -Raw), 'https://[a-z0-9-]+\.trycloudflare\.com')
        if ($m.Success) { $url = $m.Value }
    }
}
if (-not $url) { throw "No se obtuvo la direccion del tunel. Revisa $LogFile" }
Write-Host "Direccion del tunel: $url" -ForegroundColor Green

# Cloudflare a veces da una direccion que no llega a existir: no se publica hasta que responde (23/12/2026)
$bien = $false
for ($i = 0; $i -lt 100 -and -not $bien; $i++) {
    Start-Sleep 5
    try {
        $r = Invoke-RestMethod "https://cloudflare-dns.com/dns-query?name=$(([uri]$url).Host)&type=A" -Headers @{accept = "application/dns-json"} -TimeoutSec 5
        $bien = $r.Status -eq 0 -and $r.Answer
    } catch { }
}
if (-not $bien) { Stop-Process -Id $proc.Id -Force; Write-Host "Cloudflare no ha activado la direccion. Vuelve a probar en unos minutos." -ForegroundColor Yellow; exit 2 }

# Actualizar config.json y publicarlo
$cfgPath = Join-Path $RepoDir 'config.json'
$cfg = Get-Content $cfgPath -Raw | ConvertFrom-Json
$cfg.base_url = $url
$cfg.updated = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
($cfg | ConvertTo-Json) | Set-Content $cfgPath -Encoding utf8NoBOM
& $Git -C $RepoDir add config.json
& $Git -C $RepoDir commit -q -m "Actualizar direccion del tunel"
for ($i = 0; $i -lt 3; $i++) { & $Git -C $RepoDir push -q; if (-not $LASTEXITCODE) { break }; & $Git -C $RepoDir pull -q --rebase; Start-Sleep 5 }
if ($LASTEXITCODE) { Write-Host "NO SE HA PODIDO SUBIR config.json: los jugadores siguen con la direccion vieja. Vuelve a ejecutar esto." -ForegroundColor Red; exit 3 }
Write-Host "config.json publicado en GitHub. La web y el launcher ya usan la nueva direccion." -ForegroundColor Green
