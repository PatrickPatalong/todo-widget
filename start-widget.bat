@echo off
cd /d "%~dp0"
start "" /B npx vite --port 5173 --strictPort
timeout /t 3 /nobreak >nul
set NODE_ENV=development
npx electron .
