$ErrorActionPreference = "Stop"
$Root = "C:\Users\vinod R\DesignReify"
if (-not (Test-Path (Join-Path $Root "backend\app\api\registration.py"))) { throw "DesignReify backend not found at $Root" }

$Stamp = Get-Date -Format "yyyyMMdd_HHmmss"
$PatchRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$Targets = @(
  "backend\app\models\project.py",
  "backend\app\models\account_holder.py",
  "backend\app\models\transaction.py",
  "backend\app\schemas\project.py",
  "backend\app\schemas\accounting.py",
  "backend\app\api\project.py",
  "backend\app\api\accounting.py"
)
foreach ($relative in $Targets) {
  $target = Join-Path $Root $relative
  if (-not (Test-Path $target)) { throw "Required target missing: $target" }
  Copy-Item $target "$target.$Stamp.bak"
  Copy-Item (Join-Path $PatchRoot $relative) $target
}

$serviceTarget = Join-Path $Root "backend\app\services\ledger_service.py"
if (Test-Path $serviceTarget) { Copy-Item $serviceTarget "$serviceTarget.$Stamp.bak" }
Copy-Item (Join-Path $PatchRoot "backend\app\services\ledger_service.py") $serviceTarget

$registration = Join-Path $Root "backend\app\api\registration.py"
$raw = Get-Content $registration -Raw
if ($raw -notmatch "ensure_proprietor_ledger") {
  Copy-Item $registration "$registration.$Stamp.bak"
  if ($raw -notmatch "from app\.services\.email_service import send_verification_email") {
    throw "Could not locate email_service import in registration.py."
  }
  $raw = [regex]::Replace(
    $raw,
    '(from app\.services\.email_service import send_verification_email)',
    '$1' + "`r`n" + 'from app.services.ledger_service import ensure_proprietor_ledger',
    1
  )
  $raw = [regex]::Replace(
    $raw,
    '(db\.add\(user\)\s*db\.flush\(\))',
    '$1' + "`r`n        ensure_proprietor_ledger(db, user)",
    1
  )
  $raw = [regex]::Replace(
    $raw,
    '(db\.add\(new_user\)\s*db\.flush\(\))',
    '$1' + "`r`n            if assigned_role == UserRole.SUPER_ADMIN:`r`n                ensure_proprietor_ledger(db, new_user)",
    1
  )
  if ($raw -notmatch 'ensure_proprietor_ledger\(db, user\)' -or $raw -notmatch 'ensure_proprietor_ledger\(db, new_user\)') {
    throw "Could not safely insert ledger creation at both proprietor registration points. Restore registration.py from its timestamped backup."
  }
  Set-Content -Path $registration -Value $raw -Encoding utf8
}

$MigrationSource = Join-Path $PatchRoot "migrations\20261229_projects_ledgers_payments.sql"
$MigrationTarget = Join-Path $Root "backend\migrations\20261229_projects_ledgers_payments.sql"
New-Item -ItemType Directory -Force (Split-Path $MigrationTarget) | Out-Null
Copy-Item $MigrationSource $MigrationTarget

Write-Host ""
Write-Host "Backend source patch installed. Existing target files were backed up with timestamp $Stamp." -ForegroundColor Green
Write-Host "IMPORTANT: Review/run the SQL migration only after a fresh database backup:"
Write-Host "  psql -h localhost -U postgres -d YOUR_DATABASE -f `"$MigrationTarget`""
Write-Host ""
Write-Host "Then run from backend:"
Write-Host "  ..\.venv\Scripts\python.exe -m compileall app"
Write-Host "Do not start the app until the SQL migration has completed successfully."
