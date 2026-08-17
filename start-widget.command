#!/bin/bash
# Startet das ToDo-Widget auf macOS per Doppelklick (Dev-Modus: Vite + Electron).
# Nach dem Auschecken einmalig ausführbar machen:  chmod +x start-widget.command
# Pfad wird aus dem Ort dieses Skripts abgeleitet — portabel, kein hartcodierter Pfad.
cd "$(dirname "$0")" || exit 1

# Vite im Hintergrund starten; PID merken, um es beim Beenden aufzuräumen.
npx vite --port 5173 --strictPort &
VITE_PID=$!
trap 'kill "$VITE_PID" 2>/dev/null' EXIT

# Kurz warten, bis der Dev-Server steht.
sleep 3

NODE_ENV=development npx electron .
