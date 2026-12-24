# En un Windows de verdad: instala la primera versión publicada y la deja actualizarse sola a la recién compilada; luego intenta engañarla con otras de mentira
param([string]$Nueva)
$ErrorActionPreference = 'Stop'
Add-Type 'using System;using System.Runtime.InteropServices;public class V{[DllImport("user32.dll")]public static extern IntPtr SendMessage(IntPtr h, uint m, IntPtr w, IntPtr l);}'
$datos = "$env:APPDATA\Atomic Log"; $log = "$datos\actualizar.log"; $cache = "$env:LOCALAPPDATA\atomic-log-updater"
$icono = "$([Environment]::GetFolderPath('Desktop'))\Atomic Log.lnk"
$exe = (Get-ChildItem "$env:LOCALAPPDATA/Programs" -Recurse -Filter 'Atomic Log.exe' | Select-Object -First 1).FullName
$dir = Split-Path $exe; $marca = "$dir\marca.txt"   # al instalar se vacía la carpeta: si desaparece, es que se ha instalado
$instalador = Get-ChildItem salida/*.exe
New-Item -ItemType Directory -Force capturas, mentira | Out-Null

function Esperar($que, $s, [scriptblock]$c) { for ($i = 0; $i -lt $s * 2; $i++) { if (& $c) { Write-Host "ok: $que ($($i / 2) s)"; return }; Start-Sleep -Milliseconds 500 }; throw "No ha pasado: $que" }
function Bien($que, $c) { if (-not $c) { throw "Mal: $que" }; Write-Host "ok: $que" }
function Version { (Get-Item $exe -ErrorAction SilentlyContinue).VersionInfo.ProductVersion }
function Procesos { @(Get-Process | Where-Object { $_.Path -eq $exe }) }
function Ventana { Procesos | Where-Object { $_.MainWindowTitle -eq 'Atomic Log' } | Select-Object -First 1 }
function Instalando { @(Get-Process | Where-Object { $_.Path -like "$cache\*" -or $_.ProcessName -like '*old-uninstaller*' }).Count -gt 0 }
function Veces($t) { if (Test-Path $log) { @(Select-String -Path $log -SimpleMatch $t -Encoding utf8).Count } else { 0 } }
function Abrir { Start-Process $exe '--remote-debugging-port=9333'; Esperar 'se abre' 40 { Ventana }; Start-Sleep 3 }
function Cerrar { [void](Ventana).CloseMainWindow(); Esperar 'se cierra' 30 { -not (Procesos) } }
function Quieta { Esperar 'acaba de instalar' 90 { -not (Instalando) }; Start-Sleep 4 }
function Pregunta($js, $foto) { $r = node preguntar.mjs $js $foto; if ($LASTEXITCODE) { throw "No contesta: $js" }; $r }
# lo que publicaría GitHub, servido desde este equipo
function Mentira($version, $suma) {
  (Get-Content salida/latest.yml -Raw) -replace '(?m)^version: .*$', "version: $version" | Set-Content mentira/latest.yml
  @{ assets = @(@{ name = $instalador.Name; digest = "sha256:$suma" }) } | ConvertTo-Json -Depth 4 | Set-Content mentira/release.json
}
$buena = (Get-FileHash $instalador -Algorithm SHA256).Hash.ToLower()
Copy-Item $instalador, "$instalador.blockmap" mentira
Mentira $Nueva $buena
$web = Start-Process python -ArgumentList '-m', 'http.server', '8099', '--bind', '127.0.0.1', '--directory', 'mentira' -PassThru -RedirectStandardError web.log
$cajaOculta = 'document.getElementById(`cambios`).hidden'
$aviso = 'document.getElementById(`novedad`).innerText'
try {
  Esperar 'servidor de mentira' 30 { try { [void](Invoke-WebRequest http://127.0.0.1:8099/latest.yml); $true } catch { $false } }
  Bien 'el instalador no pide permisos de administrador' (-not [Text.Encoding]::ASCII.GetString([IO.File]::ReadAllBytes($instalador)).Contains('requireAdministrator'))

  '--- recién instalada'
  if (Test-Path $datos) { Remove-Item $datos -Recurse -Force }
  Abrir
  Bien 'a quien la instala por primera vez no le salen las novedades' ((Pregunta $cajaOculta) -eq 'true')
  Cerrar

  '--- de la 0.2.1, la primera publicada, a esta'
  Remove-Item $datos -Recurse -Force
  Start-Process (Get-ChildItem antigua/*.exe).FullName -ArgumentList '/S' -Wait; Start-Sleep 2
  Bien 'está puesta la 0.2.1' ((Version) -like '0.2.1*')
  New-Item -ItemType Directory -Force $datos | Out-Null
  $lista = '{"version":1,"fichas":[{"id":"a","tipo":"serie","titulo":"Dark","generos":["drama"],"estado":"terminado","nota":10,"creada":1,"mod":1}],"descartes":[]}'
  [IO.File]::WriteAllText("$datos\datos.json", $lista)
  Remove-Item $icono
  $yml = "$dir\resources\app-update.yml"
  Set-Content $yml "provider: generic`nurl: http://127.0.0.1:8099`nupdaterCacheDirName: atomic-log-updater"
  Abrir
  Esperar 'la 0.2.1 baja la nueva' 90 { Test-Path "$cache\pending\update-info.json" }
  Start-Sleep 3; Cerrar
  Esperar 'la 0.2.1 se actualiza sola al cerrarla' 90 { (Version) -like "$Nueva*" }
  Quieta
  Bien 'no se vuelve a abrir' (-not (Procesos))
  Bien 'conserva los datos' ([IO.File]::ReadAllText("$datos\datos.json") -eq $lista)
  Bien 'no vuelve a poner el icono quitado' (-not (Test-Path $icono))
  Abrir
  Bien 'tras actualizarse salen las novedades' ((Pregunta $cajaOculta 'capturas/novedades.png') -eq 'false')
  [void](Pregunta 'document.querySelector(`[data-a=vale]`).click()')
  Bien 'Vale las quita' ((Pregunta $cajaOculta) -eq 'true')
  Cerrar; Abrir
  Bien 'y no vuelven a salir' ((Pregunta $cajaOculta) -eq 'true')
  Cerrar

  '--- versiones de mentira contra la app nueva'
  $env:ATOMIC_LOG_VERSIONES = 'http://127.0.0.1:8099'
  Set-Content $marca x
  Mentira '99.0.1' ('0' * 64)
  Abrir
  Esperar 'rechaza un instalador con otra suma' 90 { (Veces 'no coincide con el SHA-256') -eq 1 }
  Bien 'y lo borra' (-not (Get-ChildItem "$cache\pending" -Filter *.exe -ErrorAction SilentlyContinue))
  Cerrar; Start-Sleep 5
  Bien 'no lo instala' ((Test-Path $marca) -and (Veces 'Instalando la') -eq 0)

  Mentira '99.0.1' $buena
  Abrir
  Esperar 'baja la buena' 90 { (Veces 'La 99.0.1 está lista') -eq 1 }
  Start-Sleep 1
  $dice = Pregunta $aviso 'capturas/aviso.png'
  Bien "avisa: $dice" (("$dice" -like '*Hay versión nueva: 99.0.1. Se instala sola al cerrar*') -and ("$dice" -match 'actualizar'))
  [void][V]::SendMessage((Ventana).MainWindowHandle, 0x11, [IntPtr]::Zero, [IntPtr]::Zero)   # lo que manda Windows al apagarse
  Cerrar; Start-Sleep 5
  Bien 'mientras se apaga Windows no instala' ((Test-Path $marca) -and (Veces 'Windows se está apagando') -eq 1 -and (Veces 'Instalando la') -eq 0)

  # el instalador es el de esta versión: la 99.0.1 no llega nunca, como si fallara
  foreach ($i in 1, 2) {
    Set-Content $marca x; $antes = Veces 'La 99.0.1 está lista'
    Abrir
    Esperar "intento ${i}: lista" 90 { (Veces 'La 99.0.1 está lista') -gt $antes }
    Cerrar
    Esperar "intento ${i}: se instala sola" 90 { -not (Test-Path $marca) }
    Quieta
    Bien 'sin volver a abrirse' (-not (Procesos))
  }
  Set-Content $marca x
  Abrir
  Esperar 'se rinde con esa versión' 60 { (Veces 'ha fallado 2 veces') -ge 1 }
  Cerrar; Start-Sleep 8
  Bien 'no insiste más de dos veces' ((Test-Path $marca) -and (Veces 'Instalando la') -eq 2)
  Abrir
  Esperar 'queda el botón' 30 { "$(Pregunta $aviso)" -match '99.0.1' }
  [void](Pregunta 'document.querySelector(`[data-a=actualizar]`).click()')
  Esperar 'con el botón se instala ya' 120 { -not (Test-Path $marca) }
  Esperar 'y se vuelve a abrir' 90 { -not (Instalando) -and (Ventana) }
  Bien 'los datos siguen' ([IO.File]::ReadAllText("$datos\datos.json") -eq $lista)
  Bien 'el icono sigue quitado' (-not (Test-Path $icono))
  Bien 'sigue siendo la recién compilada' ((Version) -like "$Nueva*")
  Cerrar
  'TODO BIEN'
} catch {
  '--- servidor'; Get-Content web.log
  '--- caché'; Get-ChildItem $cache -Recurse -ErrorAction SilentlyContinue | ForEach-Object { "$($_.FullName) $($_.Length)" }
  '--- procesos'; Get-Process | Where-Object Path -like '*Atomic*' | ForEach-Object { "$($_.Id) $($_.Path)" }
  throw
} finally {
  if (Test-Path $log) { '--- registro'; Get-Content $log -Encoding utf8 }
  Stop-Process $web -ErrorAction SilentlyContinue
}
