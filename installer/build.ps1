# Đóng gói Windows. Số phiên bản lấy từ APP_VERSION trong app\app.js.
#   .\build.ps1               gói cập nhật nhỏ + bộ cài đầy đủ (cần app\media)
#   .\build.ps1 -UpdateOnly   chỉ gói cập nhật (~10 MB)
param([switch]$UpdateOnly, [string]$Exe = "LA English", [string]$Guid = "", [string]$Version = "")
$ErrorActionPreference = "Stop"
$here = $PSScriptRoot; $app = Join-Path (Split-Path $here) "app"
if (-not $Version) {
    if ((Get-Content "$app\app.js" -Raw -Encoding UTF8) -notmatch 'APP_VERSION = "(\d+\.\d+\.\d+)"') { throw "Không thấy APP_VERSION trong app.js" }
    $Version = $Matches[1]
}
$iscc = @("$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe", "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $iscc) { throw "Chưa cài Inno Setup 6" }
New-Item -ItemType Directory -Force "$here\build" | Out-Null
Push-Location "$here\build"
try {
    $ErrorActionPreference = "Continue"          # PyInstaller ghi nhật ký ra stderr
    python -m PyInstaller --noconfirm --onefile --noconsole --log-level WARN --name $Exe --icon "$app\assets\logo.ico" --distpath "$here\exe" --workpath .\work --specpath .\spec "$app\server.py"
    if ($LASTEXITCODE) { throw "PyInstaller lỗi (nếu báo WinError 5: hãy tắt LA English đang chạy)" }
    $def = @("/Q", "/DAppVersion=$Version", "/DAppExe=$Exe.exe"); if ($Guid) { $def += "/DAppGuid=$Guid" }
    & $iscc @def "/DUpdateOnly" "$here\LA-English.iss"; if ($LASTEXITCODE) { throw "Inno Setup lỗi (gói cập nhật)" }
    if (-not $UpdateOnly) { & $iscc @def "$here\LA-English.iss"; if ($LASTEXITCODE) { throw "Inno Setup lỗi (bộ cài đầy đủ)" } }
} finally { Pop-Location }
Get-ChildItem "$here\Output\*$Version.exe" | Select-Object Name, @{n = "MB"; e = { [math]::Round($_.Length / 1MB, 1) } }
