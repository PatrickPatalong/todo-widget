@echo off
REM ============================================================================
REM  ToDo Widget - Schnellstart (Prod-Renderer aus dist/, KEIN Vite-Dev-Server)
REM ----------------------------------------------------------------------------
REM  >>> WICHTIG: Nach JEDER Code-Aenderung MUSS   npm run build   laufen! <<<
REM  Dieser Start baut NICHT. Er laedt den vorgebauten Renderer aus dist/renderer
REM  und den kompilierten Main aus dist/main. Ohne vorherigen Build startet eine
REM  VERALTETE Version (oder gar nicht, wenn dist/ fehlt).
REM
REM  Entwicklung mit Hot-Reload:  npm run dev
REM ============================================================================
cd /d "%~dp0"
npx electron .
