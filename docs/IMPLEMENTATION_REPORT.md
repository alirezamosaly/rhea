# RHEA: Umsetzungs- und Prüfbericht

Stand: 30.11.2026. Grundlage: [Entwicklungsplan](../Development%20plan/RHEA_DEVELOPMENT_PLAN.md).
Historischer Messstand. Den aktuellen Abgleich einschließlich Firebase-Zugriff,
Bildpaket und Umgebungen enthält [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md).
Die technisch umsetzbaren Arbeiten wurden in den vorhandenen Projektdateien
durchgeführt. Es erfolgten kein Hardware-Upload, kein Deployment und keine
Änderung der Git-Historie. Der bereits vom Benutzer gestagte Entwicklungsplan
bleibt erhalten. Es wurden keine vorhandenen Mess- oder Benutzerdaten gelöscht.

## Ergebnis

Die Firmware besitzt jetzt getrennte Hardware-, Verarbeitungs-, Transport-,
Speicher- und Koordinationsmodule. Die Hauptdatei enthält nur noch den
Arduino-Einstieg. Funktionsfähige BLE-UUIDs, Gerätname, Touchtexte, MPR121-
Initialisierung, Pins, Boarddefinition, Bootloader und Partitionierung bleiben
erhalten. Zusätzliche Funktionen werden kompatibel über Protokoll 1.1 angeboten.

Implementiert wurden Signalglättung, Entprellung, Qualitäts- und Driftprüfung,
konfigurierbare Elektrodenmetadaten, Mehrpunktkalibrierung, persistente Modelle,
experimentelle Volumenschätzung, sichere Unterscheidung zwischen Entnahme und
Trinkbestätigung, Nachfüllungen, begrenzte Ereignispuffer, Wiederholung bis ACK,
optionale Bewegungssensorik, LED-Prioritäten und autonome Erinnerungen.

Die App führt durch den Kalibrierablauf, zeigt Füllstand/Qualität/Lage, zeichnet
Rohdaten auf und exportiert CSV. Wasserentnahmen werden erst nach ausdrücklicher
Bestätigung mit Menge und Zeitpunkt in den Trinkfortschritt aufgenommen. Es
gibt keine unvalidierte Behauptung, ein Sensor könne tatsächliches Trinken
zweifelsfrei erkennen. Nachfüllungen, Kalibrierung und Demo-Einträge lösen keinen
neuen Trinkfortschritt aus. Bestehende Historie und bereits erworbene Erfolge
bleiben erhalten; alte Demo-Daten werden nachvollziehbar umgekennzeichnet.

Das vorhandene Design und alle Produktbilder bleiben bestehen. Die neue
Oberfläche befindet sich unter **Einblicke → Flasche verbinden & prüfen**.
Website und App werden mit einem schlanken esbuild-Prozess gebaut; Firebase
veröffentlicht künftig ausschließlich diesen Build statt des Projektverzeichnisses.

## Messwerte

Rohwerte: [Ausgangszustand](baseline.json), [Messung nach Umsetzung](measurements.json).
Byteangaben sind unkomprimierte Größen. Der Firmwarevergleich verwendet dasselbe
Board, Framework, dieselbe Plattform und die gleiche Release-Konfiguration mit
deaktivierter optionaler Hardware. Compileroptimierungen und Partitionen wurden
nicht verändert.

| Kennzahl | Vorher | Nachher | Änderung | Änderung in % |
|---|---:|---:|---:|---:|
| Relevante Produktionsquelldateien | 18 | 36 | +18 | +100,00 % |
| Produktionscodezeilen | 5.096 | 4.636 | −460 | −9,03 % |
| Produktionsquellen, Byte | 272.441 | 279.805 | +7.364 | +2,70 % |
| Firmware-Flash, Byte | 929.593 | 947.097 | +17.504 | +1,88 % |
| Statischer Firmware-RAM, Byte | 44.412 | 48.172 | +3.760 | +8,47 % |
| BLE-/Geräte-Web-Bundle, Byte | 71.464 | 54.477 | −16.987 | −23,77 % |
| HTML und Web-Assets / fertiger Web-Build, Byte | 5.438.028 | 5.388.388 | −49.640 | −0,91 % |
| Gesamtes lokales Projekt, Byte | 86.046.682 | 268.181.861 | +182.135.179 | +211,67 % |

Die Quellenzählung umfasst HTML, CSS, JS, C++ und Header innerhalb der
Produktionsverzeichnisse. Tests, Hilfsskripte, Abhängigkeiten und Buildverzeichnisse
sind ausgeschlossen. Im Ausgangszustand war allerdings noch das generierte,
unminifizierte Bundle als Quellkopie enthalten; nachher nur dessen echte Module
und kleine generierte Protokollbindings. Die geringere Zeilenzahl ist deshalb
**kein Beweis einer gleich großen Reduktion der Geschäftslogik**. Der zusätzliche
Firmwarebedarf erklärt sich durch die implementierten Produktfunktionen.

Ein separat gebauter Zustand „nur Refactoring ohne neue Funktionen“ wurde nicht
erfasst. Der dokumentierte Zwischenbuild mit Speicherung/Kalibrierung benötigte
945.557 Byte Flash und 48.004 Byte statischen RAM. Er enthält bereits neue
Funktionen und ist kein Vergleich mit identischem Funktionsumfang.

Weitere tatsächlich ermittelte Werte:

- Build mit aktivierten optionalen Treibern: 960.081 Byte Flash, 48.364 Byte RAM.
- Eigene App-Laufzeitdateien: 100.509 Byte; eigene Website-Dateien: 71.336 Byte.
  Gemeinsam genutzte Styles, Consent und Lizenzen kommen dazu.
- Produktbilder: 5.178.540 Byte, unverändert und im Gesamtbuild nur einmal vorhanden.
- JavaScript: zwei Laufzeitabhängigkeiten und esbuild als Buildabhängigkeit;
  30 Lockfile-Einträge einschließlich optionaler Binärpakete für andere Plattformen.
  Das ist keine Aussage, dass alle 30 Pakete auf diesem Rechner installiert sind.
- Installierte Node-Abhängigkeiten: 11.732.852 Byte. Vorher kein Manifest/Lockfile;
  Abhängigkeiten des alten Bundles waren daher nicht reproduzierbar inventarisierbar.
- Firmware vorher: drei explizite Adafruit-Bibliotheken und zwei weitere
  Adafruit-Abhängigkeiten. Jetzt Standardbuild mit zwei explizit festgelegten
  Bibliotheken; vollständiger Hardwarebuild mit fünf festgelegten Bibliotheken.
  Framework-Bibliotheken BLE, Wire und Preferences sind gesondert Bestandteil
  des Arduino-Frameworks, keine zusätzlich eingeführten Drittframeworks.
- Laufzeit-RAM, Stack-Wasserstand, Rechenzeit und Energiebedarf wurden nicht an
  Hardware gemessen. `DIAG` stellt Heapinformationen für spätere Versuche bereit.

Für App und Website bestand vorher kein eigenständiger Build; deshalb ist eine
separate Vorher-Buildgröße nicht verfügbar. Die Vergleichszeile nutzt die damals
tatsächlich vorhandenen statischen Webdateien und den heutigen Gesamtbuild.

Der lokale Projektordner wächst vor allem durch reproduzierbare Prüfwerkzeuge
und zwei Firmware-Builds, nicht durch ausgelieferte Produktdateien:

| Lokaler Bereich | Byte nach Messung | Bedeutung |
|---|---:|---|
| `firmware/.pio` | 152.857.082 | Zwei Firmware-Builds und Bibliotheken |
| `.tools` | 85.119.640 | Lokale portable Node-Laufzeit; vorhandenes Node 12 war zu alt |
| `node_modules` | 11.732.852 | Web-Build-/BLE-Abhängigkeiten |
| `dist` | 5.388.388 | Generierbare Web-Auslieferung |
| `.git` | 5.335.906 | Unveränderte Versionsverwaltung |
| `.cache` | 9.684 | Lokales Buildprotokoll |

107.459.552 Byte des ausschließlich in diesem Auftrag angelegten npm-Downloadcaches
wurden nach den Prüfungen entfernt. Das ist ausdrücklich eine Bereinigung
generierbarer Dateien und **keine dauerhafte Softwareoptimierung**. Andere
benötigte Buildumgebungen und die portable Laufzeit bleiben lokal verfügbar und
werden durch die Gitignore ausgeschlossen. Die Messdatei ist eine Momentaufnahme
am Prüfzeitpunkt; später geschriebene Dokumentation und normale Cacheänderungen
können die lokale Gesamtgröße geringfügig verändern.

## Gezielte Bereinigung und funktionale Änderungen

- Entfernt: nicht reproduzierbare eingecheckte Bundle-Kopie. Ihr Ausgabeort wird
  vom Build im Hostingverzeichnis erzeugt; Quellen und Abhängigkeitslizenzen bleiben.
- Ersetzt: veraltete Asset-Verschiebe-/Lösch-Tasks und mehrfach vorhandene,
  benutzerspezifische Deployment-/Login-Aufrufe durch klare Build-/Test-/Preview-Tasks.
  Ein manueller Firebase-Deployment-Task bleibt erhalten und baut vorher.
- Zentralisiert: BLE-Konstanten und Gerätegrenzen mit generierten, prüfbaren Bindings.
- Reduziert: Ausgangswarteschlange von 128 auf 64 Kurzmeldungen, blockierende
  Rohdaten-Paketpausen entfernt, Snapshotübertragung zeitgesteuert und begrenzt.
- Neue Funktionalität: Firmware-Persistenz, Qualitätsprüfung, Kalibrierung,
  Ereignisjournal, Zeitabgleich, Modelle und App-Bedienung.
- Fehlerkorrektur: nachträglicher I2C-Ausfall wird erkannt; keine Interpretation
  als leere Flasche. BLE-Abonnements und ausstehende Befehle werden bei Abbruch
  bereinigt, verspätete Callbacks verworfen und Antworten passend zugeordnet.
- Fehlerkorrektur: mobile Navigation hat nun einen höheren Stapelrang als die
  Poppy-Statusanzeige. Diese konnte zuvor ihre Klickfläche überdecken.
- Datenkorrektheit: fehlgeschlagene Hydrationsspeicherung stellt den letzten
  gespeicherten Zustand wieder her; ein Ereignis wird vor dauerhafter Speicherung
  nicht per BLE bestätigt. CSV-Namen können keine Tabellenformeln einschleusen.

## Prüfungen

Alle folgenden Prüfungen wurden tatsächlich erfolgreich ausgeführt:

| Prüfung | Ergebnis | Aussagegrenze |
|---|---|---|
| Unveränderter Firmware-Referenzbuild | Erfolgreich | Kein Hardwaretest |
| Standardfirmware und `all_features` | Beide erfolgreich | Kein Upload |
| C++-Simulation | 17 Testgruppen erfolgreich | Gleiche Logik, simulierte Treiber |
| Runtime-Integration | Erfolgreich | Echter Befehls-/Kalibrier-/Synchronisationsablauf mit Stubs |
| JavaScript | 15 Tests erfolgreich | Protokoll, BLE-Lebenszyklus und Datenfunktionen |
| CSV-Auswertungswerkzeug | Zwei Tests erfolgreich | Ausschließlich synthetische Softwaretestdaten |
| Web-Build, Syntax, HTML-Verweise, Protokollbindings | Erfolgreich | Keine externe Veröffentlichung |
| Browser-Simulation | Verbindung, 6-Punkt-Kalibrierung, RAW, Ereignisbestätigung, Refill, Duplikat und Abbruch erfolgreich | Web-Bluetooth-Schnittstelle simuliert |
| Responsive Prüfung | 320/390/768/1280 px ohne dauerhaften Seitenüberlauf; mobile Navigation trifft die eigene Klickfläche | Lokaler Browser |
| Git-Diff-Prüfung | Keine Whitespacefehler | Windows meldet übliche LF/CRLF-Hinweise |

Im Browser wurden zwölf Rohkanäle aufgezeichnet, eine 200-ml-Entnahme auf
180 ml korrigiert und bestätigt, dass identische Ereignis-IDs und Nachfüllungen
den Fortschritt nicht erneut erhöhen. Der Kalibrierablauf erhöhte die Trinkmenge
nicht. Bei Verbindungsabbruch wurde der letzte Füllstand als veraltet markiert.
Die dabei erzeugten lokalen Simulationsereignisse wurden anschließend gezielt
entfernt. Die normale Vorschau lädt keinen Simulationsadapter.

## Implementierungsstatus

Bei **keinem** der nachfolgenden Bereiche wurde in diesem Auftrag eine reale
Hardwarevalidierung durchgeführt.

| Funktionsbereich | Status / Module | Softwareprüfung | Offene Maßnahmen |
|---|---|---|---|
| MPR121-Messung, Touch, Diagnose | Implementiert; hardware/processing/transport | Kompiliert, Filter simuliert | Reale Register-/Störtests |
| Sensorlayout | Konfigurierbar, unbekannte Positionen; ProcessingConfig | Nachbarschaftswarnung und deaktivierte Kanäle getestet | Positionen tatsächlich vermessen |
| Filter, Stabilität, Qualität | Implementiert | Impuls, Flattern, Drift, Ausfall getestet | Grenzwerte validieren |
| Kalibrierung | Implementiert; Runtime/Capture/Storage/Panel | Vollständiger Ablauf, Abbruch, Defekt, Unterscheidbarkeit, Wiederholung | Reale Reproduzierbarkeit |
| Analog/binär/kombiniert | Experimentell implementiert | Zwischenwerte, Nichtlinearität, identische Muster getestet | Primärmodell anhand realer Daten wählen |
| Füllstand und veraltete Anzeige | Implementiert | Leer/200/voll, ungültige Messung, Browser | Messauflösung und Genauigkeit bestimmen |
| Entnahme und Nachfüllung | Implementiert; EventDetector | Schwellen, Kumulierung, Doppelvermeidung, Offlinebetrieb | Stör-/Ausschüttversuche |
| Tatsächliches Trinken | Manuelle Bestätigung nutzbar | Korrektur, Zeitpunkt und Deduplizierung getestet | Automatische Klassifikation bewusst nicht freigegeben |
| MMA8451/Lage | Optional implementiert | Treiber kompiliert, Lageklassifikation simuliert | Einbaurichtung, Dynamik, Wiedereinsetzen testen |
| LED und Prioritäten | Optional implementiert; LightArbiter/hardware | Kompiliert, Prioritäten und Überlauf simuliert | Elektrische Prüfung, endgültige Effekte/Strombudget |
| Erinnerungen, Ziele, Ruhezeiten | Implementiert; Reminder/Runtime/Settings | Zielunterdrückung, Ruhezeit, unbekannte Zeit und Timerüberlauf getestet | Reale Uhrdrift, Offline-DST und Tageswechselversuche |
| BLE und Rohdaten | Kompatibel erweitert | Parser, Größen, Wiederverbindung, Cleanup und Browseradapter getestet | Echtes Telefon/ESP32, MTU und Funkstörungen |
| NVS und Ereignissynchronisierung | Implementiert; Storage | Neustart, Korruption, ACK, volle Puffer und Schreibfehler simuliert | Echte Flash-/Stromausfalltests |
| App-Daten, Historie, Statistiken | Implementiert; hydration/device-store/app | Migration, Speicherfehler, Demo, Refill, Duplikate getestet | Backupstrategie, parallele Tabs weiter begrenzen |
| Diagnose und CSV | Implementiert; Recorder/Analysewerkzeug | Begrenzung, Escaping, unabhängige Datenfilter getestet | Reale Messreihen durchführen |
| Website und Build | Bestehendes Design erhalten; esbuild/Firebase | Build, Verweise und Browser geprüft | Deployment nur auf neue Anweisung |
| Android/iOS | Gemeinsamer Capacitor-Adapter erhalten, keine nativen Projekte | Transport über Mocks getestet | Native Projekte/Berechtigungen bei Bedarf |
| Energie, Batterie, Docking | Messintervalle/Diagnose vorbereitet; kein erfundener Hardwarestatus | Kompiliert | ADC, Versorgung, IRQ/Wake-up, Kontakterkennung klären |
| OTA und Produktzugriffsschutz | Nicht implementiert; bestehender Prototypzugriff erhalten | Keine Freigabe behauptet | Signierte Updates, Wiederherstellung und Bonding-Konzept |

Die geforderten funktionalen Fälle sind über diese Prüfgruppen abgedeckt, soweit
sie softwareseitig simulierbar sind. Kritischer Akku, mechanischer Modulwechsel,
reale Sensorauflösung und echte Funkverbindungen bleiben ausdrücklich reale
Versuchsaufgaben. „Schütteln“ prüft in der Simulation die Bewegungsklassifikation;
es ist kein Nachweis einer realen Schüttelerkennung. „Trinken“ prüft die
Entnahme plus Benutzerbestätigung, keinen physiologischen Vorgang.

## Nächste Schritte nach Priorität

1. [Messplan](EXPERIMENTS.md) durchführen: insbesondere 200-ml-Stufen, wiederholte
   gleiche Füllstände, Zwischenwerte, Baseline-Langzeitverhalten und Handnähe.
2. Tatsächliche Elektrodenanordnung und MMA-Einbaurichtung eintragen; danach
   Hardware-Revision erhöhen und die Kalibrierung überprüfen.
3. Echte BLE-Verbindung und NVS-Stromausfallversuche am ESP32 mit Android/Chromium
   testen. Volle Ereignispuffer und verlorene Zeitinformationen gezielt prüfen.
4. LED-Versorgung und Batteriehardware klären, Verbrauch messen und erst daraus
   elektrische Stromgrenzen beziehungsweise geeignete Schlafzustände ableiten.
5. Vor Produktfreigabe Zugriffsschutz/Bonding, Datensicherung, gesicherte
   Zeit-/Zeitzonenverwaltung und gegebenenfalls native Hintergrundfunktionen ergänzen.

Die Softwarebasis ist für diese experimentelle Weiterentwicklung nutzbar.
Eine Hardware- oder Produktfreigabe lässt sich aus den Softwareprüfungen nicht ableiten.
