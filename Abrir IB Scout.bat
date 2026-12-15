@echo off
rem Abre IB Scout: prende la app si no esta prendida y la abre en Brave.
cd /d "%~dp0"
curl -s -o nul http://localhost:5174/ && goto abrir
start "IB Scout (cerrar esta ventana apaga la app)" /min cmd /c "npm run dev"
:esperar
timeout /t 1 /nobreak >nul
curl -s -o nul http://localhost:5174/ || goto esperar
:abrir
start "" "C:\Program Files\BraveSoftware\Brave-Browser\Application\brave.exe" http://localhost:5174/
