# Colômbia 2026: baixa do portal de resultados da Registraduría (resultados.registraduria.gov.co) o resultado de
# cada município, departamento e do país, em todas as eleições que o portal listar (1º e 2º turno).
# O portal recusa servidores de nuvem, por isso roda no computador do Matheus (PowerShell no Windows):
#   cd "C:\Users\User\OneDrive\Desktop\Matheus\DEV.Sigoli\PROJETOS\SigoliTSE"
#   powershell -ExecutionPolicy Bypass -File baixar-2026.ps1
# Grava em .\Fontes-Colombia\2026\{sigla}\{codigo}.json (uns 1.200 arquivos por eleição, ~10 MB; leva uns 5 minutos).
$ErrorActionPreference = 'Stop'
$base = 'https://resultados.registraduria.gov.co'
$destino = Join-Path (Get-Location) 'Fontes-Colombia\2026'
New-Item -ItemType Directory -Force -Path $destino | Out-Null
$nom = Invoke-RestMethod "$base/json/nomenclator.json"
$nom | ConvertTo-Json -Depth 100 | Set-Content -Encoding UTF8 (Join-Path $destino 'nomenclator.json')

# códigos do país (00), dos departamentos (2 dígitos) e dos municípios (5 dígitos), procurados em todo o nomenclator
$codigos = New-Object System.Collections.Generic.HashSet[string]
function Procurar($o) {
  if ($null -eq $o) { return }
  if ($o -is [System.Collections.IEnumerable] -and -not ($o -is [string])) { foreach ($x in $o) { Procurar $x }; return }
  if ($o -is [psobject]) {
    foreach ($p in $o.PSObject.Properties) {
      if ($p.Name -eq 'co' -and "$($p.Value)" -match '^\d{2}$|^\d{5}$') { [void]$codigos.Add("$($p.Value)") }
      elseif ($p.Value -isnot [string]) { Procurar $p.Value }
    }
  }
}
Procurar $nom
[void]$codigos.Add('00')
$siglas = @($nom.elec | ForEach-Object { $_.sigla } | Where-Object { $_ }) | Select-Object -Unique
if (-not $siglas) { $siglas = @('PR') }
Write-Host "$($codigos.Count) códigos; eleições: $($siglas -join ', ')"
foreach ($s in $siglas) {
  $pasta = Join-Path $destino $s
  New-Item -ItemType Directory -Force -Path $pasta | Out-Null
  $ok = 0; $falhas = 0
  foreach ($c in $codigos) {
    $arq = Join-Path $pasta "$c.json"
    if (Test-Path $arq) { $ok++; continue }
    try { Invoke-WebRequest "$base/json/ACT/$s/$c.json" -OutFile $arq -UseBasicParsing; $ok++ } catch { $falhas++ }
    Start-Sleep -Milliseconds 150
  }
  Write-Host "$s : $ok baixados, $falhas falharam"
}
Write-Host "Pronto: $destino"
