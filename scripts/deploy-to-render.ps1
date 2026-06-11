# PrintHub - prepare repo for Render deploy
# Run: powershell -ExecutionPolicy Bypass -File scripts/deploy-to-render.ps1

$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)

Write-Host "=== PrintHub: Render deploy prep ===" -ForegroundColor Cyan

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    Write-Host "Install Git: https://git-scm.com/download/win" -ForegroundColor Red
    exit 1
}

if (-not (Test-Path ".git")) {
    git init
    git branch -M main
    Write-Host "Git repo initialized." -ForegroundColor Green
}

$status = git status --porcelain
if ($status) {
    git add .
    git commit -m "Prepare PrintHub for Render deployment"
    Write-Host "Commit created." -ForegroundColor Green
} else {
    Write-Host "Nothing to commit." -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Next steps (need your GitHub login):" -ForegroundColor Yellow
Write-Host "1. https://github.com/new - create repo printhub-typography (Public)"
Write-Host "2. git remote add origin https://github.com/YOUR_USER/printhub-typography.git"
Write-Host "3. git push -u origin main"
Write-Host "4. https://dashboard.render.com/select-repo?type=blueprint"
Write-Host "5. Connect GitHub, pick repo, Apply"
Write-Host "6. Open site URL after deploy (5-10 min)"
Write-Host "Demo login: demo@example.com / demo1234" -ForegroundColor Cyan
