@echo off
title Fuchiball
cd /d "%~dp0"
echo Iniciando Fuchiball... no cierres esta ventana mientras uses la pagina.
start "" cmd /c "timeout /t 6 >nul & start http://localhost:3000"
npm run dev
