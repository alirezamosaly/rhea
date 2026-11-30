# RHEA

Statische Website und Web-App für die experimentelle Entwicklung einer smarten
1.000-ml-Trinkflasche; modulare Arduino/ESP32-S3-Firmware mit kompatiblem BLE-Protokoll.
App und Website verwenden eine gemeinsame Typografie und klare responsive Layouts.
Die vorhandenen Produktbilder bleiben erhalten.

## Lokal starten

Voraussetzungen: Node.js 22 oder neuer, npm. Keine Framework-Migration, kein Serverkonto.

```sh
npm ci
npm run build
npm test
npm run check
npm run serve
```

Öffnen: `http://127.0.0.1:4173/app`. Bluetooth, Kalibrierung und Diagnose befinden
sich unter **Flasche → Verbindung & Einrichtung**. Die Startseite liegt unter
`http://127.0.0.1:4173/`. Für Web Bluetooth Chromium und HTTPS oder localhost nutzen.
Safari unterstützt Web Bluetooth nicht. Der Browserbetrieb setzt eine geöffnete
App voraus. Der vorhandene Capacitor-Adapter bleibt für native BLE-Anbindungen
erhalten; Android-/iOS-Projekte wurden nicht erzeugt.

Der Build erzeugt ausschließlich Laufzeitdateien in `dist`. Dieses Verzeichnis
ist auch das Firebase-Hostingziel. Ein Build veröffentlicht nichts. Deployment
erfolgt ausschließlich auf ausdrückliche Anweisung. Generierte Bundles werden
nicht mehr als zweite, manuell veraltende Quellcodekopie versioniert.

Unter Windows stehen passende [VS-Code-Tasks](.vscode/tasks.json) bereit. In der
bearbeiteten Umgebung kann [run-web.ps1](scripts/run-web.ps1) auch die lokal
bereitgestellte, ignorierte portable Node-Laufzeit verwenden:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/run-web.ps1 -Action build
```

## Firmware und Simulation

PlatformIO Core 6.2.0, Plattform `espressif32@6.12.0`, Board XIAO ESP32-S3.

```sh
pio run -d firmware
pio run -d firmware -e all_features
```

Die Standardumgebung lässt MMA8451 und LED-Ring deaktiviert. `all_features`
kompiliert beide Treiber für die Buildprüfung; diese Konfiguration erst nach
Prüfung der tatsächlichen Hardware hochladen. Pinbelegung, Board und Partitionen
wurden nicht geändert. Details: [Firmwareanleitung](firmware/README.md).

Host-Simulation mit dem installierten MSVC unter Windows:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/test-firmware.ps1
```

Alternativ mit GCC, beispielsweise unter Linux:

```sh
mkdir -p tests/.build
g++ -std=c++17 -Wall -Wextra -Ifirmware/include -Itests/firmware tests/firmware/core.cpp firmware/src/processing.cpp firmware/src/storage-integrity.cpp firmware/src/storage.cpp -o tests/.build/core
tests/.build/core
g++ -std=c++17 -Wall -Wextra -Ifirmware/include -Itests/firmware tests/firmware/integration.cpp firmware/src/runtime.cpp firmware/src/processing.cpp firmware/src/storage-integrity.cpp firmware/src/storage.cpp -o tests/.build/runtime
tests/.build/runtime
python -m unittest discover -s tests -p 'test_*.py'
```

## Funktionsstand

Die App gliedert sich in **Heute**, **Verlauf**, **Flasche** und **Notizen**.
Das persönliche Notizbuch verwendet die bisherigen lokalen Beitragsdaten weiter;
Platzhalterprofile und generierte Beispielbeiträge werden nicht mehr angezeigt.
Fließtext nutzt 16 px, Bedienelemente mindestens 14 px und sekundäre Metadaten
13 px. Die gemeinsamen Regeln stehen in [foundation.css](assets/css/foundation.css).

- Rohmessungen aller zwölf Kanäle, Firmwarezeit, EMA, Touch-Entprellung und Qualität.
- Geführte Kalibrierung mit 2–12 frei gewählten Gesamtfüllmengen, Wiederholung,
  Abbruch, Wiederaufnahme nach BLE-Abbruch und integritätsgeprüfter Speicherung.
- Experimentelle analoge, binäre und kombinierte Füllstandsschätzung.
- Wasserentnahmen und Nachfüllungen, persistenter begrenzter Ereignispuffer,
  Wiederholung bis ACK und gerätespezifische Deduplizierung in der App.
- Trinkfortschritt erst nach manueller Bestätigung einer Wasserentnahme.
- Zeitabgleich, persistente Geräteeinstellungen, Ruhezeiten und autonome Erinnerungen.
- Priorisierte, zeitbegrenzte LED-Signale, Helligkeitsdeckel und expliziter Aus-Modus.
- Rohdatenvisualisierung, begrenzte Messreihen und CSV-Export; Analysewerkzeug
  für unabhängige Validierungsdaten.

Diese Funktionen sind softwareseitig implementiert und getestet. Reale
Messgenauigkeit, Trinkklassifikation und Hardwarefunktion sind **nicht validiert**.
Die grobe Standardkalibrierung kann kleine Schlucke nicht sicher auflösen.
Unbekannte oder instabile Messungen sind niemals automatisch „0 ml“.

## Dokumentation

- [Bestandsaufnahme und Umsetzungsschritte](docs/IMPLEMENTATION.md)
- [Architektur, Modelle und Speicherverhalten](docs/ARCHITECTURE.md)
- [BLE-Protokoll und Befehle](docs/PROTOCOL.md)
- [Hardware- und Messversuche](docs/EXPERIMENTS.md)
- [Abschlussbericht und offene Punkte](docs/IMPLEMENTATION_REPORT.md)
- [Lizenzen und Herkunft](docs/THIRD_PARTY.md)
