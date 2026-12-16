@echo off
chcp 65001 >nul
title KampusCep Mobil Studio (Local IDE)
cd /d "%~dp0"

if not exist "node_modules" (
  echo [1/3] Bagimliliklar kuruluyor...
  call npm install
)

if not exist "dist" (
  echo [2/3] IDE derleniyor...
  call npm run build
)

echo.
echo ========================================================
echo  KampusCep Mobil Studio baslatiliyor...
echo  Adres: http://localhost:4324
echo  Kapatmak icin Ctrl+C basin veya pencereyi kapatin.
echo ========================================================
echo.

start /b cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:4324"
call .\node_modules\.bin\vite.cmd preview --port 4324 --host
pause
