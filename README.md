# RHEA

Statische Website und Web-App für die experimentelle Entwicklung einer smarten
600-ml-Trinkflasche; modulare Arduino/ESP32-S3-Firmware mit kompatiblem BLE-Protokoll.
App und Website verwenden eine gemeinsame Typografie und klare responsive Layouts.
Die vorhandenen Produktbilder bleiben erhalten.

**[Kalibrierung Schritt für Schritt: Flasche und Systemdiagnose](docs/KALIBRIERUNG.md)**

## Lokal starten

Voraussetzungen: Node.js 22.16+ innerhalb 22.x oder Node 24.x, npm. Keine Framework-Migration, kein Serverkonto.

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

Die Windows-Helfer wählen eine unterstützte Node-Version. Das aktuell installierte
Node 26 wird von `superstatic@10.0.0` aus der Firebase-Toolchain noch nicht unterstützt;
die vorhandene portable 22.16.0-Laufzeit dient deshalb als lokaler Fallback.
Keine Systeminstallation wird verändert. Für npm mit dieser Laufzeit:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/run-npm.ps1 ci
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/run-npm.ps1 test
```

## Firmware und Simulation

PlatformIO Core 6.2.0, Plattform `espressif32@6.12.0`, Board XIAO ESP32-S3.

```sh
pio run -d firmware
pio run -d firmware -e all_features
```

Die Standardumgebung kompiliert den LED-Ring und den MMA8451-Treiber. Der
MMA8451 bleibt als Hardware optional; ohne angeschlossenen Sensor meldet die
Firmware `MMA ERROR`. Pinbelegung, Board und Partitionen wurden nicht geändert.
Details: [Firmwareanleitung](firmware/README.md).

Host-Simulation mit dem installierten MSVC unter Windows:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/test-firmware.ps1
```

Alternativ mit GCC, beispielsweise unter Linux:

```sh
mkdir -p tests/.build
g++ -std=c++17 -Wall -Wextra -Ifirmware/include -Itests/firmware tests/firmware/core.cpp firmware/src/processing.cpp firmware/src/storage-integrity.cpp firmware/src/storage.cpp -o tests/.build/core
tests/.build/core
g++ -std=c++17 -Wall -Wextra -Ifirmware/include -Itests/firmware tests/firmware/integration.cpp firmware/src/runtime.cpp firmware/src/processing.cpp firmware/src/led_effects.cpp firmware/src/storage-integrity.cpp firmware/src/storage.cpp -o tests/.build/runtime
tests/.build/runtime
python -m unittest discover -s tests -p 'test_*.py'
```

## Funktionsstand

Die App gliedert sich in **Heute**, **Verlauf**, **Flasche**, **Developer** und
**Notizen**.
Das persönliche Notizbuch verwendet die bisherigen lokalen Beitragsdaten weiter;
Platzhalterprofile und generierte Beispielbeiträge werden nicht mehr angezeigt.
Fließtext nutzt 16 px, Bedienelemente mindestens 14 px und sekundäre Metadaten
13 px. Die gemeinsamen Regeln stehen in [foundation.css](assets/css/foundation.css).

- Rohmessungen aller zwölf Kanäle, Firmwarezeit, EMA, Touch-Entprellung und Qualität.
- Geführte Kalibrierung mit frei wählbarem Flaschenvolumen (Standard 600 ml), automatischen Messpunkten, Wiederholung,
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

### Öffentliches Developer-Debugboard

Unter `http://127.0.0.1:4173/app` → **Developer** lassen sich Sensor,
Füllstand, Kalibrierung, Bewegung, Trink-/Nachfüllereignisse, Flaschen- und
Browser-Erinnerungen sowie LEDs unabhängig simulieren. BLE bleibt dabei eine
gemeinsame Live-Verbindung mit dem Reiter **Flasche**: eingehende Gerätepakete
werden im Board angezeigt, und im Live-Modus werden unterstützte Befehle über
dieselbe Warteschlange gesendet. Die Simulationsauswahl wird lokal im Browser
gespeichert; simulierte Vorgänge verändern keine echten Trinkdaten.

Diagnoseaktionen:

- **Diagnose-Snapshot anfordern** sendet `DIAG`.
- **Live-Rohdaten starten/stoppen** sendet `RAW ON` beziehungsweise `RAW OFF`;
  diese Einstellung ist mit dem Messreihenmodus im Reiter **Flasche** geteilt.
- Live-Nachrichten einschließlich Filterwerten, Baselines, Differenzen,
  Schwankungen, Touch-Bits und Messqualität lassen sich als CSV exportieren.
- Live-Kalibrierung nutzt `CAL START`, `CAL POINT`, `CAL SAVE`, `CAL ABORT`,
  `CAL DRY`, `CAL WET` und – nach Bestätigung – `CAL RESET`.
- Filter-, Erinnerungs- und LED-Einstellungen verwenden die entsprechenden
  `SAMPLE`, `FILTER`, `DEBOUNCE`, `TOUCH`, `GOAL`, `QUIET`, `REMINDER` und
  `LED`-Befehle des bestehenden BLE-Protokolls.

Live-Befehle können dauerhafte Flascheneinstellungen ändern. Künstliche
Sensorwerte, Bewegungen und Wasserereignisse werden nicht an die Firmware
gesendet; sie bleiben lokale Simulationen. Das Board erfindet keine Messdaten,
wenn das Gerät getrennt ist oder keine gültige Messqualität meldet.

## Dokumentation

- [Bestandsaufnahme und Umsetzungsschritte](docs/IMPLEMENTATION.md)
- [Architektur, Modelle und Speicherverhalten](docs/ARCHITECTURE.md)
- [BLE-Protokoll und Befehle](docs/PROTOCOL.md)
- [Hardware- und Messversuche](docs/EXPERIMENTS.md)
- [Abschlussbericht und offene Punkte](docs/IMPLEMENTATION_REPORT.md)
- [Lizenzen und Herkunft](docs/THIRD_PARTY.md)
- [Firebase-Interessenfunktion: Einrichtung und Übergabe](FIREBASE_SETUP.md)
- [Aktueller Anforderungsabgleich und offene Aufgaben](docs/DEVELOPMENT_STATUS.md)

## Öffentliche Interessenfunktion

Die bestehende Startseite und die Produktseite teilen einen Firestore-Zähler.
Ein Interesse entsteht erst nach separater Einwilligung und Klick. Eintrag und
Summe werden atomar aktualisiert; Rücknahme und Löschung der anonymen Kennung
sind möglich. Die App speichert weiterhin lokal und lädt kein Firebase dafür.
Die öffentlichen Werte der bestehenden Web-App wurden über die angemeldete CLI
abgerufen; die Funktion bleibt bis zur freigegebenen Cloud-Einrichtung in
[config.js](assets/js/interest/config.js) ausgeschaltet. Es wurde nichts
veröffentlicht. Die Anleitung enthält den tatsächlichen Cloud-Stand, Datenschutzprüfung, URL-Tabelle,
Kontingente und Rückweg. Keine produktiven Testdaten erzeugen.

```sh
# Zusätzlich Java 21+ erforderlich; ausschließlich demo-rhea-interest:
npm run test:firestore
npm run emulators
```

Unter Windows alternativ: `powershell -NoProfile -ExecutionPolicy Bypass -File
scripts/run-firebase.ps1 -Action test`. Die Emulatoren laufen auf Loopback und
verwenden eine eigene Konfiguration. Der Testlauf stellt den normalen Build
wieder her; ein Hosting-Predeploy-Check verweigert Emulator-Builds.

## Produktbilder und Logos

Die Shop-Galerie bietet Schwarz und Weiß mit synchroner Farbauswahl und getrennten
Stückzahlen im Demo-Warenkorb. Ältere gespeicherte Gesamtstückzahlen bleiben als
schwarze Variante erhalten. Sämtliche Produktbilder kommen jetzt aus
[website-paket/bilder](assets/images/website-paket/bilder). Alte Quelldateien bleiben
erhalten, werden aber nicht ausgeliefert. Die 3D-Ansicht im Shop lädt erst nach
Klick, unterstützt Schwarz/Weiß, Maus, Touch und Tastatur und braucht keine
externen Bibliotheken. Beim Schließen wird der iframe entladen. Modell und
Abbildungen sind Produktvisualisierungen, keine technische Validierung.

Die vorhandene grüne transparente Wortmarke bleibt die ruhige Hauptmarke in
Header, Footer und App. Die neue Datei `LOGO(Transparent-SCHRIFT).png` ist dazu
bytegleich; eine zweite Einbindung derselben Grafik ist unnötig. Vorschläge:

| Asset im Logo-Verzeichnis | Passender Einsatz |
|---|---|
| Transparente grüne Wortmarke | Navigation auf hellen Flächen, mit Abstand zu Bedienelementen |
| Schwarze transparente Wortmarke | Sehr helle, sachliche Produkt-/Dokumentansichten |
| Weiße transparente Wortmarke | Dunkler Markenbereich; den vorhandenen weichen Rand/Schleier vorher auf dem Zielhintergrund prüfen |
| Transparente Bildmarke | Größerer Abschnitt zur Marke und ihrem Namen; die feinen Details brauchen ausreichend Platz |
| Bildmarke bzw. Wortmarke mit Creme-Hintergrund | Eigenständige Markenkarte auf gleichfarbiger Fläche, sonst entsteht ein sichtbares Rechteck |
| Quadratisches Gesamtlogo | Große „Über RHEA“- oder Projektkarte, Präsentationen und Social-Vorschau |

Für ein kleines Favicon oder Navigationssymbol ist die detailreiche Illustration
ungeeignet. Dafür sollte später ein vereinfachtes, freigegebenes Signet entworfen
werden. Die Varianten wurden analysiert; zusätzliche Bildmarken wurden noch nicht
als Dekoration in die Oberfläche verteilt.
