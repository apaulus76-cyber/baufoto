BAUFOTO: AUTOMATISCHE TESTS
===========================
Die Tests starten die App in einem echten Chrome (ohne Bildschirm), simulieren die Power-Automate-Flows
mit einem kleinen lokalen Testserver und pruefen u. a.: Fotos, Upload-Warteschlange, Loeschen, Reihenfolge
(Tasten und Ziehen), Messen, Lupe, Notizen, Protokoll (Word-Datei, Nummernvergabe), Teams-Fotoansicht,
Plaene und Pins (Bild und PDF, Zoom, Abgleich ueber ein zweites Geraet), Aufgabenliste mit Protokoll,
Notiz-Vorlagen, Suche und Diktat (mit simulierter Spracherkennung).
Sie senden nichts an Teams oder SharePoint.

Einmalig (Windows/Mac/Linux, Python 3.10+):
  pip install playwright pillow python-docx
  python -m playwright install chromium
  (Node.js wird fuer die Syntaxpruefung gebraucht: nodejs.org)

Starten:
  python run_tests.py                      alle Tests
  python run_tests.py lupe                 nur Tests mit "lupe" im Namen
App-Ordner: liegt der Ordner "baufoto" neben "baufoto-tests" (oder die Tests in einem Unterordner der App),
wird er gefunden. Sonst:  APP_DIR=Pfad python run_tests.py   (Windows: set APP_DIR=Pfad)
Chrome/Edge statt Playwright-Chromium: CHROME_PATH=Pfad zur chrome.exe

Ergebnis: Am Ende steht je Test OK oder FEHLER. Exitcode 0 = alles bestanden.

AUTOMATISCH BEI GITHUB
  Ordner "baufoto-tests" im Repository als "tests" hochladen und die Datei
  ".github/workflows/test.yml" an gleicher Stelle anlegen. Danach laufen die Tests bei jedem Hochladen
  im Reiter "Actions". Ein roter Haken heisst: Vorsicht, nicht veroeffentlichen.

WAS DIE TESTS NICHT KOENNEN
  Kein iPad, kein Safari, kein Apple Pencil, kein echtes SharePoint, kein Word (nur LibreOffice/python-docx).
  Beruehrungsgesten (langes Druecken zum Ziehen, langes Tippen fuer einen Pin) sind nur mit der Maus getestet,
  der Zwei-Finger-Zoom nur mit simulierten Zeigerereignissen.
  Der PDF-Import prueft Seiten aus plan.pdf (erzeugt mit reportlab, zum Testen nicht noetig).
  Bei Fehlern, die nur auf dem Geraet auftreten, hilft nur Ausprobieren dort.
