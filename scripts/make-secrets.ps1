# Turns the TiDB connection string you copied into the three Vercel secrets.
# Copies them, ready to paste, and saves them in .env, which git ignores. Shows no secrets.
param([string]$Text = (Get-Clipboard -Raw), [string]$EnvFile = "$PSScriptRoot\..\.env", [switch]$NoCopy)

if ($Text -notmatch 'mysql://([^:@/\s''"]+):([^@/\s''"]+)@([^:/?\s''"]+)') {
  Write-Host 'No TiDB connection string found. In TiDB, copy the one that starts with mysql:// and run this again.' -ForegroundColor Yellow
  exit 1
}
$user, $password, $server = $Matches[1], $Matches[2], $Matches[3]
if ($password -match '[<>*]|PASSWORD') {
  Write-Host 'The copied text has no real password in it. Generate the password in TiDB, then copy it again.' -ForegroundColor Yellow
  exit 1
}

function New-Secret([int]$Length) {
  $letters = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  $random = [Security.Cryptography.RandomNumberGenerator]::Create()
  $bytes = New-Object byte[] $Length
  $random.GetBytes($bytes)
  -join ($bytes | ForEach-Object { $letters[$_ % $letters.Length] })
}

$lines = @(
  "DATABASE_URL=mysql://${user}:${password}@${server}/teamtracker"
  "ADMIN_PASSWORD=$(New-Secret 16)"
  "SESSION_SECRET=$(New-Secret 48)"
)
[IO.File]::WriteAllLines([IO.Path]::GetFullPath($EnvFile), $lines)
if (-not $NoCopy) { Set-Clipboard -Value ($lines -join "`r`n") }
Write-Host 'Done. All three secrets are copied. Paste them into the first Key box in Vercel.' -ForegroundColor Green
Write-Host 'They are also saved in the .env file in the project folder. Your admin password is in there.'
