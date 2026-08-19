#!/bin/bash
# =============================================================================
#  ToDo Widget - Schnellstart auf macOS (Prod-Renderer aus dist/, KEIN Vite)
# -----------------------------------------------------------------------------
#  >>> WICHTIG: Nach JEDER Code-Aenderung MUSS   npm run build   laufen! <<<
#  Dieser Start baut NICHT. Er laedt den vorgebauten Renderer aus dist/renderer
#  und den kompilierten Main aus dist/main. Ohne vorherigen Build startet eine
#  VERALTETE Version (oder gar nicht, wenn dist/ fehlt).
#
#  Nach dem Auschecken einmalig ausfuehrbar machen:  chmod +x start-widget.command
#  Entwicklung mit Hot-Reload:  npm run dev
# =============================================================================
cd "$(dirname "$0")" || exit 1
npx electron .
