@echo off
cd /d "C:\Users\I759500\Desktop\Private Projekte\ToDo Widget"
start "" /B npx vite --port 5173 --strictPort
timeout /t 3 /nobreak >nul
set NODE_ENV=development
npx electron .
