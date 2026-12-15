# 컴퓨터에서 컨트롤러 열기 (Windows)
#   이 파일을 오른쪽 클릭 → "PowerShell에서 실행"
#   (또는 터미널에서  powershell -ExecutionPolicy Bypass -File .\scripts\start-controller.ps1)

$ErrorActionPreference = "Stop"
$port = 8080

if (-not (Get-Command python -ErrorAction SilentlyContinue)) {
    Write-Host "Python이 설치되어 있지 않습니다." -ForegroundColor Yellow
    Write-Host "대신 web 폴더를 GitHub Pages / Netlify 같은 https 주소에 올려서 열어도 됩니다." -ForegroundColor Yellow
    Read-Host "Enter 로 종료"
    exit 1
}

Write-Host "http://localhost:$port/web/ 를 엽니다..." -ForegroundColor Green
Start-Process -FilePath "python" `
    -ArgumentList "-m", "http.server", "$port" `
    -WorkingDirectory (Split-Path $PSScriptRoot -Parent) `
    -WindowStyle Minimized

Start-Sleep -Seconds 1
Start-Process "http://localhost:$port/web/"

Write-Host ""
Write-Host "서버가 최소화된 창에서 실행 중입니다. 다 쓰면 그 창을 닫으세요." -ForegroundColor DarkGray
Start-Sleep -Seconds 3
