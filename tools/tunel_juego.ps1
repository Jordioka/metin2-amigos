# Enciende el juego para el navegador y le abre su propio tunel de Cloudflare.
# La pagina esta en GitHub (apartado juego/); los ficheros del juego salen de este ordenador.
# Uso: clic derecho -> "Ejecutar con PowerShell" (o: pwsh -File tunel_juego.ps1). El servidor del juego tiene que estar encendido.
$ErrorActionPreference = 'Stop'
$Nav         = 'C:\Users\Usuario\Metin2_ClienteNuevo\navegador'
$Puerto      = 8092
$Cloudflared = 'C:\Program Files (x86)\cloudflared\cloudflared.exe'
$Git         = 'C:\Program Files\Git\cmd\git.exe'
$RepoDir     = Split-Path -Parent $PSScriptRoot
$StateDir    = Join-Path $env:LOCALAPPDATA 'Metin2Amigos'
$LogFile     = Join-Path $StateDir 'tunel_juego.log'
New-Item -ItemType Directory -Force $StateDir | Out-Null

# Parar solo lo que arranco este mismo guion la vez anterior
foreach ($x in @('tunel_juego.pid', 'cloudflared'), @('pasarela.pid', 'dotnet')) {
    $f = Join-Path $StateDir $x[0]
    if (Test-Path $f) { $p = Get-Process -Id (Get-Content $f) -ErrorAction SilentlyContinue; if ($p -and $p.ProcessName -eq $x[1]) { Stop-Process -Id $p.Id -Force; Start-Sleep 1 }; Remove-Item $f }
}

# Si hay una pasarela nueva preparada, se pone ahora que esta parada (la anterior queda en publica_anterior)
$pb = "$Nav\pasarela\bin"; if (Test-Path "$pb\publica_nueva\pasarela.dll") { Remove-Item "$pb\publica_anterior" -Recurse -Force -ErrorAction SilentlyContinue; Rename-Item "$pb\publica" publica_anterior; Rename-Item "$pb\publica_nueva" publica }
. "$Nav\..\entorno.ps1" | Out-Null
$dotnet = (Get-Command dotnet).Source
$a = @("`"$Nav\pasarela\bin\publica\pasarela.dll`"", '--sitio', "`"$Nav\web`"", '--recursos', "`"$Nav\_r`"", '--servidor', '192.168.1.37', '--puerto', $Puerto, '--origen', 'https://jordioka.github.io', '--tunel')
$g = Start-Process $dotnet -ArgumentList $a -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $StateDir 'pasarela.log') -RedirectStandardError (Join-Path $StateDir 'pasarela_err.log')
$g.Id | Set-Content (Join-Path $StateDir 'pasarela.pid')
$bien = $false
for ($i = 0; $i -lt 30 -and -not $bien; $i++) { Start-Sleep 1; try { Invoke-RestMethod "http://127.0.0.1:$Puerto/estado" -TimeoutSec 3 | Out-Null; $bien = $true } catch { } }
if (-not $bien) { throw 'El juego web no ha arrancado. Mira pasarela_err.log en ' + $StateDir }

Remove-Item $LogFile -ErrorAction SilentlyContinue
$t = Start-Process $Cloudflared -ArgumentList @('tunnel', '--no-autoupdate', '--logfile', "`"$LogFile`"", '--url', "http://127.0.0.1:$Puerto") -WindowStyle Hidden -PassThru
$t.Id | Set-Content (Join-Path $StateDir 'tunel_juego.pid')
$url = $null
for ($i = 0; $i -lt 60 -and -not $url; $i++) { Start-Sleep 1; if (Test-Path $LogFile) { $m = [regex]::Match((Get-Content $LogFile -Raw), 'https://[a-z0-9-]+\.trycloudflare\.com'); if ($m.Success) { $url = $m.Value } } }
if (-not $url) { throw "No se obtuvo la direccion del tunel. Revisa $LogFile" }
Write-Host "Direccion: $url"

# No se publica hasta que Cloudflare la activa de verdad
$bien = $false
for ($i = 0; $i -lt 100 -and -not $bien; $i++) {
    Start-Sleep 5
    try { $r = Invoke-RestMethod "https://cloudflare-dns.com/dns-query?name=$(([uri]$url).Host)&type=A" -Headers @{accept = 'application/dns-json'} -TimeoutSec 5; $bien = $r.Status -eq 0 -and $r.Answer } catch { }
}
if (-not $bien) { Stop-Process -Id $t.Id -Force; Write-Host 'Cloudflare no ha activado la direccion. Vuelve a probar en unos minutos.'; exit 2 }

$cfgPath = Join-Path $RepoDir 'config.json'
$cfg = Get-Content $cfgPath -Raw | ConvertFrom-Json
$cfg | Add-Member -NotePropertyName juego_url -NotePropertyValue $url -Force
($cfg | ConvertTo-Json) | Set-Content $cfgPath -Encoding utf8NoBOM
& $Git -C $RepoDir add config.json
& $Git -C $RepoDir commit -q -m 'Actualizar direccion del juego web'
for ($i = 0; $i -lt 3; $i++) { & $Git -C $RepoDir push -q; if (-not $LASTEXITCODE) { break }; & $Git -C $RepoDir pull -q --rebase; Start-Sleep 5 }
if ($LASTEXITCODE) { Write-Host 'No se ha podido subir config.json a GitHub.'; exit 3 }
Write-Host 'Juego web publicado.'
