@echo off
chcp 65001 >nul
title Muhtesem Uclu - Dengeli Uclu Mano Temel Bilgisayar

cd /d "%~dp0"

echo ============================================================
echo   MUHTESEM UCLU - Dengeli Uclu (Balanced Ternary) Simulator
echo ============================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
    echo [!] Node.js bulunamadi. Tek dosyalik surum (muhtesem-uclu.html) aciliyor...
    start "" "%~dp0muhtesem-uclu.html"
    exit /b 0
)

if not exist "%~dp0node_modules" (
    echo [*] Bagimliliklar yukleniyor (npm install)...
    call npm install
)

echo [*] Yerel sunucu baslatiliyor: http://127.0.0.1:5173/
start "" cmd /c "timeout /t 2 /nobreak >nul && start http://127.0.0.1:5173/"
call npm run dev -- --host 127.0.0.1 --port 5173
