@echo off
cd /d "%~dp0"
echo Abriendo FichaBall en http://localhost:8080 ...
start "" "http://localhost:8080"
node servir.mjs
pause
