' Startet das ToDo-Widget ohne sichtbares Konsolenfenster.
' Ruft start-widget.bat mit verborgenem Fenster auf (Prod-Renderer aus dist/, KEIN Vite).
' >>> WICHTIG: Nach JEDER Code-Aenderung MUSS  npm run build  laufen! <<<
' Pfad wird aus dem Ort dieses Skripts abgeleitet — portabel, kein hartcodierter Pfad.
Set sh  = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
sh.CurrentDirectory = scriptDir
' 0 = Fenster verbergen, False = nicht auf Beenden warten
sh.Run """" & scriptDir & "\start-widget.bat""", 0, False
