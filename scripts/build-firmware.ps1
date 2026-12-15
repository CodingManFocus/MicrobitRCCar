# micro:bit 펌웨어 빌드 (Windows)
#   이 파일을 오른쪽 클릭 → "PowerShell에서 실행"
#   처음 한 번은 MakeCode 컴파일러를 내려받습니다 (인터넷 필요, 이후에는 캐시 사용)
#   MICROBIT 드라이브가 연결되어 있으면 빌드 후 자동으로 복사합니다.

$ErrorActionPreference = "Stop"
$repoRoot = Split-Path $PSScriptRoot -Parent
Set-Location (Join-Path $repoRoot "firmware")

function Pause-And-Exit($code) {
    Start-Sleep -Seconds 6
    exit $code
}

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "Node.js 가 없습니다. https://nodejs.org 에서 설치한 뒤 다시 실행하세요." -ForegroundColor Yellow
    Pause-And-Exit 1
}

if (-not (Test-Path "node_modules\.bin\mkc.cmd")) {
    Write-Host "빌드 도구 설치 중..." -ForegroundColor Cyan
    npm install --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) {
        Write-Host "빌드 도구 설치에 실패했습니다." -ForegroundColor Red
        Pause-And-Exit 1
    }
}

Write-Host "빌드 중..." -ForegroundColor Cyan
npm run build
if ($LASTEXITCODE -ne 0) {
    Write-Host "빌드에 실패했습니다. 위의 오류 메시지를 확인하세요." -ForegroundColor Red
    Pause-And-Exit 1
}

$hex = Join-Path (Get-Location) "built\binary.hex"
Write-Host ""
Write-Host "빌드 완료: $hex" -ForegroundColor Green

# MICROBIT 드라이브가 있으면 자동으로 복사
$drive = Get-CimInstance Win32_LogicalDisk -ErrorAction SilentlyContinue |
    Where-Object { $_.VolumeName -eq "MICROBIT" } |
    Select-Object -First 1

if ($drive) {
    try {
        $target = Join-Path $drive.DeviceID "maqueen-ble.hex"
        Copy-Item $hex $target -Force
        Write-Host "micro:bit 에 복사했습니다 ($target). LED에 체크 표시가 뜨면 완료입니다." -ForegroundColor Green
    }
    catch {
        Write-Host "복사에 실패했습니다. $hex 파일을 직접 MICROBIT 드라이브로 끌어다 놓으세요." -ForegroundColor Yellow
    }
}
else {
    Write-Host "micro:bit 가 연결되어 있지 않습니다. $hex 파일을 MICROBIT 드라이브로 복사하세요." -ForegroundColor DarkGray
}

Start-Sleep -Seconds 4
