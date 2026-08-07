' Startet das ToDo-Widget ohne sichtbares Konsolenfenster.
' Ruft start-widget.bat mit verborgenem Fenster auf (Dev-Modus: Vite + Electron).
Set sh = CreateObject("WScript.Shell")
sh.CurrentDirectory = "C:\Users\I759500\Desktop\Private Projekte\ToDo Widget"
' 0 = Fenster verbergen, False = nicht auf Beenden warten
sh.Run """C:\Users\I759500\Desktop\Private Projekte\ToDo Widget\start-widget.bat""", 0, False
