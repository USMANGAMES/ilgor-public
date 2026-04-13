# GitHub uchun loyiha zip: katta va maxfiy fayllarsiz.
# Ishlatish: powershell -ExecutionPolicy Bypass -File scripts/make-github-zip.ps1

$ErrorActionPreference = 'Stop'
$src = Resolve-Path (Join-Path $PSScriptRoot '..')
$folderName = 'job-hunter-global'
$stageRoot = Join-Path $env:TEMP "jhg-github-zip-$([guid]::NewGuid().ToString('N').Substring(0, 8))"
$stage = Join-Path $stageRoot $folderName
$zipOut = Join-Path ([Environment]::GetFolderPath('Desktop')) "$folderName-github-ready.zip"

$excludeDirs = @(
  'node_modules', 'dist', 'dist-ssr', 'dist-electron', 'release',
  '.git', '.idea', 'logs', 'test-results', 'playwright-report',
  'coverage', '.cursor', '.vs'
)
if (Test-Path $stageRoot) { Remove-Item $stageRoot -Recurse -Force }
New-Item -ItemType Directory -Path $stage -Force | Out-Null

$robocopyArgs = @(
  $src, $stage, '/E', '/NFL', '/NDL', '/NJH', '/NJS', '/NP'
) + @('/XD') + $excludeDirs + @('/XF', '.env')
& robocopy @robocopyArgs | Out-Null
$rc = $LASTEXITCODE
if ($rc -ge 8) { throw "robocopy xato: kod $rc" }

$hint = @"
Job Hunter Global — GitHub uchun tayyor arxiv
==========================================

1) Zipni oching — papka: $folderName

2) Maxfiy sozlamalar:
   ildizda .env.example ni ko‘ring, nusxa oling:
     copy .env.example .env   (yoki .env ni qo‘lda yarating)
   .env ni HECH QACHON GitHubga commit qilmang.

3) O‘rnatish:
   npm install
   npm --prefix server install

4) Ishga tushirish (rivojlantirish):
   npm run dev

5) GitHub:
   cd $folderName
   git init
   git branch -M main
   git add .
   git commit -m "Initial commit: Job Hunter Global"
   git remote add origin https://github.com/SIZNING_USER/SIZNING_REPO.git
   git push -u origin main

Eslatma: node_modules va build (dist) zipda yo‘q — har bir muhitda npm install qilinadi.
"@

Set-Content -Path (Join-Path $stage 'GITHUB_UCHUN_OQING.txt') -Value $hint -Encoding UTF8

if (Test-Path $zipOut) { Remove-Item $zipOut -Force }
# Zip ildizi: job-hunter-global/ (GitHub clone kabi)
Compress-Archive -Path $stage -DestinationPath $zipOut -Force

Remove-Item $stageRoot -Recurse -Force

Write-Host ""
Write-Host "[OK] Zip tayyor:" -ForegroundColor Green
Write-Host "     $zipOut"
Write-Host ""
