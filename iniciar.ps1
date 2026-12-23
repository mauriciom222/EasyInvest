$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (-not (Test-Path .env)) {
  $bytes = New-Object byte[] 32
  $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  $rng.GetBytes($bytes)
  $rng.Dispose()
  $db = [Convert]::ToBase64String($bytes)
  $token = Read-Host 'Token Brapi (Enter para testar sem cotacoes)' -AsSecureString
  $plain = [System.Net.NetworkCredential]::new('', $token).Password
  if ($plain -notmatch '^[a-zA-Z0-9._~-]*$') { throw 'Confira o token da Brapi.' }
  Set-Content -LiteralPath .env -Value @("DB_PASSWORD=$db","TOKEN=$plain") -Encoding ascii
}
docker compose up --build -d
if ($LASTEXITCODE -ne 0) { throw 'Confira o Docker Desktop e os logs acima.' }
Write-Host 'Aguarde a inicializacao do Java. Acesse http://localhost:3000'
