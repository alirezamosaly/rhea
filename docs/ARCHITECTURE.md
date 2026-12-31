# Architektur und technische Entscheidungen

## Struktur

| Bereich | Verantwortung |
|---|---|
| `firmware/src/main.cpp` | Arduino-Einstieg und Schedulerfreigabe |
| `firmware/src/runtime.cpp` | Komponenten koordinieren, Befehle, Kalibrierablauf, Zeit und Synchronisierung |
| `firmware/src/hardware.cpp` | MPR121/I2C, optionaler MMA8451, physische LED-Ausgabe |
| `firmware/src/processing.cpp` | Hardwareunabhängige Filter, Modelle, Bewegung, Ereignisse, Erinnerungen und LED-Prioritäten |
| `firmware/src/transport.cpp` | Bluedroid, GATT, begrenzte Warteschlangen, Wiederverbindung, Rohdatenübertragung |
| `firmware/src/storage*.cpp` | Zwei NVS-Slots, Integrität, Einstellungen, Kalibrierung, Ereignisse und ACK |
| `assets/js/ble/` | Gemeinsames Protokoll, Capacitor-Anbindung, Lebenszyklus und Befehlsbestätigungen |
| `assets/js/device-panel.js` | Kalibrierung, Diagnose und manuelle Ereignisbestätigung |
| `assets/js/bottle-simulator.js` | Isolierter, lokal gespeicherter öffentlicher Flaschen- und Erinnerungs-Simulator |
| `assets/js/device-store.js` | Dauerhafte lokale Flaschenereignisse und Deduplizierung |
| `assets/js/hydration.js` | Migration, Datum, Trinkfortschritt und idempotente Bestätigung |
| `assets/js/diagnostics.js` | Begrenzter Recorder und CSV-Schutz/Escaping |
| `assets/js/app.js` | Oberfläche, lokales Notizbuch, Statistiken und Gamification |
| `assets/js/interest/` | Getrennte UI, Zustandslogik, Konfiguration, Firebase-Adapter und atomare Interessen-Transaktion |
| `assets/js/product*.js` | Produktvarianten, Galerie, lokaler Demo-Warenkorb und Einbettung des 3D-Viewers |
| `assets/images/website-paket/` | Freigegebene WebP-Medien und eigenständiger WebGL-Viewer; nur Laufzeitassets werden kopiert |
| `shared/protocol.json` | Maßgebliche UUIDs, Größen, Protokollversion und Kanalzahl |
| `scripts/` | Reproduzierbarer Build, Prüfung, Vorschau, Metriken und CSV-Analyse |

Ein Repository und dieselben statischen URLs bleiben bestehen. Das Verschieben
aller Dateien in neue Web-Projekte hätte keinen funktionalen Nutzen. Bestehende
Produktseiten und Styles bleiben erhalten. Die benötigten freigegebenen Bilder
werden einmal ausgeliefert; ältere Quellbilder werden nicht gelöscht.

## Web-Umgebungen und Cloud-Grenze

Der Build definiert ausdrücklich `production`, `preview` oder `emulator`.
Die statische Auslieferung braucht keinen laufenden Node-Server. Produktive
Firebase-Werte stammen aus der bestehenden registrierten Web-App; die Funktion
bleibt bis zur Freigabe ausgeschaltet. Preview hat keinen Backendzugriff,
Emulator-Builds verbinden ausschließlich das lokale Demo-Projekt. Reguläre
App-/Sensor-/Hydrationsdaten bleiben unabhängig davon lokal.

Eine Interessenbekundung verknüpft ihren eigenen UID-Eintrag atomar mit der Summe.
Die Rules prüfen beide Richtungen. Öffentliche Liste oder fremde Einträge sind
nicht lesbar. Ein bloßer Besuch erstellt kein Konto. Die benannte Interessen-
Instanz verändert keine anderen App-Sitzungen; nicht anonyme Konten werden nicht
gelöscht. Der detaillierte Einrichtungs-/Release-/Rollback-Ablauf bleibt zentral
in [FIREBASE_SETUP.md](../FIREBASE_SETUP.md), der aktuelle Anforderungsstatus in
[DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md).

Die 3D-Ansicht wird nach Klick in einem nur für Skripte freigegebenen iframe
geladen. Nachrichten zur Farbwahl werden dem eigenen iframe zugeordnet und auf
bekannte Varianten begrenzt. Schließen entlädt den Kontext. WebGL-Ausfälle ändern
weder Produktdaten noch die übrige Website.

## Öffentliches Developer-Debug-Board

Der Reiter „Developer“ ist absichtlich ohne Anmeldung erreichbar. Er simuliert
BLE-Verbindung, Füllstand, Mehrpunktkalibrierung, Elektroden-Diagnose, Bewegung,
I²C-Recovery, Filterkonfiguration, Wasserereignisse, RGB-Licht und Erinnerungen.
Alle Sensordaten sind synthetisch; der Simulator speichert ausschließlich unter
`rhea-bottle-simulator-v1` im lokalen Browser und schreibt weder Firebase- noch
echte Hydrations-/Gerätedaten.

Flaschen-LED- und Browser-Erinnerung sind getrennt. Die Firmware unterdrückt
Flaschenlicht bei fehlender gültiger Füllstandsschätzung; Ruhezeit, Bewegung,
Fehler und erreichtes Ziel sind weitere Sperrgründe. Die Browser-Erinnerung
benötigt keine Füllstandsmessung, aber einen geöffneten App-Tab und ein aktiviertes
Intervall. Eine simulierte Browser-Erinnerung sendet keine Systembenachrichtigung.

## Sensorverarbeitung und Qualität

Der Hardwaretreiber übernimmt die bisherige Adafruit-Initialisierung einschließlich
Autokonfiguration und Touch-/Release-Schwellen. Die Bibliothek setzt bereits
MPR121-Filter und Hysterese; deren Register wurden nicht spekulativ verändert.
Nach Initialisierung liest die Firmware zusammenhängende Registerblöcke und prüft
jeweils die tatsächliche I2C-Leselänge. So werden fehlgeschlagene Übertragungen
nicht als scheinbar gültige Nullwerte behandelt. Eine Messung enthält zwölf
Filtered-/Baseline-Werte, Touchmaske und `millis()` zum Beginn des Messzyklus.
Die Registerblöcke werden nacheinander gelesen; dies ist keine atomare Hardwareaufnahme.

Die Abfrage läuft standardmäßig mit 20 Hz. Die zwölf MPR121-`filteredData`-Werte
durchlaufen pro Elektrode einen Medianfilter über fünf und danach einen
gleitenden Mittelwert über zehn Messungen. Alle Fenster sind zur späteren
Optimierung per BLE veränderbar. Touch-Bits und ihre individuell konfigurierbaren
MPR121-Schwellen werden ausschließlich diagnostisch verwendet; Touchstatus wird
nach 400 ms entprellt. Die bisherigen `touched`-/`released`-Nachrichten bleiben
als Diagnose kompatibel. Baseline, Differenz und Schwankungsbereich der letzten
Messwerte werden mit jedem Rohdaten-Snapshot exportiert.

Für die Schätzung werden keine Baseline- oder Touchwerte verwendet. Jede
Elektrode erhält dauerhaft gespeicherte Trocken-/Nassreferenzen aus ihren
gefilterten Werten. Die Kalibrierpunkte bei leerer und voller Flasche liefern diese
Referenzen im bestehenden geführten Ablauf; `CAL DRY` und `CAL WET` erlauben
eine getrennte Aufnahme. Der relative Elektrodenvektor wird mit dem vorhandenen
empirischen Mehrpunktmodell abgeglichen. Der dynamische MPR121-Baselinewert
bleibt Diagnoseinformation und kann deshalb nicht mehr eine Messung allein
ungültig machen. Kalibrierwerte werden auf Rauschen, Trennung, Residuum und
Stabilität geprüft; Touch-basierte Volumenmodelle sind deaktiviert.

Der Standard-Debounce für Zustandsänderungen beträgt 400 ms. Bei verfügbarer
Bewegungserkennung müssen nach erkannter Bewegung zusätzlich 1.500 ms ohne
Bewegung vergehen. Ohne Bewegungssensor entfällt nur diese Zusatzwartezeit.
I²C-Registerlesungen werden je zweimal wiederholt; nach drei fehlgeschlagenen
Messzyklen initialisiert die Firmware den MPR121 neu und versucht es danach
mindestens jede Sekunde erneut. Laufzeitparameter und Diagnosebefehle:
`SAMPLE`, `FILTER MEDIAN`, `FILTER AVERAGE`, `DEBOUNCE`, `TOUCH`, `DIAG` und
`RAW ON/OFF`.

`ProcessingConfig` enthält experimentelle Filter-, Stabilitäts-, Trennungs- und
Ereignisschwellen, aktive Kanäle und optionale reale Elektrodenpositionen.
Höhe, Umfangswinkel und Erfassungsbereich sind standardmäßig **unbekannt** (`-1`).
Vertikale Widersprüche werden nur bei eingetragenen Positionen diagnostiziert;
sie führen nicht zur unvalidierten Annahme, Touch bedeute sicher Wasser.
Nach Änderungen an Elektroden, Verkabelung oder Konfiguration muss
`HARDWARE_REVISION` erhöht und neu kalibriert werden.

Qualitäten: `ESTIMATED`, `UNSTABLE`, `UNKNOWN`, `SENSOR_ERROR`, `CAL_REQUIRED`.
Es gibt keinen behaupteten Status „hardwareseitig gültig“. Die App hält den
letzten brauchbaren Füllstand bei Fehlern nur mit Kennzeichnung „veraltet“.
Nach unterbrochener Sensorverbindung sind automatische Ereignisse gesperrt,
bis eine erfolgreiche, vom Benutzer ausgelöste Sensorprüfung oder Neukalibrierung
stattgefunden hat. Ein mechanischer Modulwechsel wird damit nicht nachgewiesen.

## Kalibrierung und Füllstandsmodell

Die Firmware sammelt pro Trocken-/Nassreferenz und Gesamtfüllmenge 20
aufeinanderfolgende stabile gefilterte Messungen. Sie berechnet Mittelwert und
Standardabweichung per Welford ohne Messwertlisten. Instabilität, Bewegung und
ein 30-Sekunden-Timeout verhindern eine stille Übernahme ungeeigneter Punkte.
Bis zu zwölf Volumenpunkte müssen von 0 bis zum gewählten Flaschenvolumen streng ansteigen; alle
Punktpaare müssen ausreichend getrennt sein.

Der Schätzer normiert die zwölf gefilterten Elektrodenwerte anhand der jeweils
gespeicherten Trocken-/Nassreferenz und projiziert den resultierenden Messvektor
auf die kalibrierten Strecken zwischen benachbarten Punkten. Dadurch wird keine lineare Beziehung
zwischen Flüssigkeitshöhe und Flaschenvolumen vorausgesetzt. Mehrdeutige Strecken
und zu große Restabweichung ergeben `UNKNOWN`.
Die ausgewiesene Unsicherheit beträgt mindestens die halbe Stützstellenweite;
sie ist eine konservative **Modellauflösung, kein gemessenes Konfidenzintervall**.
Die Anzeige rundet auf 10 ml; das belegt keine Auflösung von 10 ml.

Das Analogmodell über gefilterte Werte ist der einzige Füllstandsweg.
Binäre/kombinierte Auswahlbefehle werden abgelehnt, da Touchsignale nur der
Diagnose dienen.

Eine neue Kalibrierung bleibt zunächst ein RAM-Entwurf. `CAL SAVE` prüft das Modell
und übernimmt es erst nach erfolgreicher NVS-Speicherung. Abbruch und Fehler
erhalten das vorige Modell. Der App-Entwurf speichert Messpunktfolge und Fortschritt
gerätespezifisch; der Geräte-Status ist bei Wiederverbindung maßgeblich. Ein
unfertiger Entwurf überlebt keinen Firmware-Neustart. Die aktive Kalibrierung schon.

## Ereignisse und Zustände

Der Ablauf unterscheidet fehlende/fehlerhafte Messung, Stabilisierung, Referenz,
Änderungskandidat und bestätigte Änderung. Kalibrierung sperrt diesen Ablauf.
Der Detektor behält die Referenz bei Bewegung und bei Änderungen unterhalb der
Messauflösung; kumulierte, ausreichend große Änderungen bleiben dadurch erkennbar.
Sensorfehler, Modellwechsel und unbrauchbare Messwerte verwerfen die Kontinuität.
Nach einem Neustart wird grundsätzlich eine neue Referenz gebildet.

Eine Änderung muss die Mindeständerung **und** die Summe der beiden
Modellunsicherheiten überschreiten und stabil bleiben. Die Ereignisänderung
muss mindestens die konfigurierte Debouncezeit bestehen. Der Detektor erzeugt
`Removal` oder `Refill`. Eine Wasserentnahme ist kein Nachweis für Trinken,
auch nicht bei vorhandener Bewegungserkennung. Die App fragt Menge und Zeitpunkt
ab und erlaubt Verwerfen/Ausschütten. Nur die Bestätigung zählt für Tagesziel,
Statistik und Erfolge. Nachfüllungen zählen niemals als negative oder positive Trinkmenge.

Der Default mit 200-ml-Kalibrierschritten ist bewusst konservativ und kann kleine
oder selbst 200-ml-Änderungen zurückhalten. Feinere Punkte sind nur sinnvoll,
wenn reale Messwerte diese tatsächlich unterscheiden lassen.

## Speicherung und Synchronisierung

NVS enthält eine begrenzte Struktur mit Schema-, Hardware- und Gerätekennung,
Generationszähler und FNV-1a-Prüfsumme. Die Prüfsumme erkennt Beschädigungen;
sie ist keine kryptografische Authentifizierung. Zwei alternierende Slots
erhalten den vorigen konsistenten Stand. Eine ungültige Journaldatei sperrt
weitere Schreibvorgänge/Ereignis-IDs, damit keine zuvor vergebene ID unbemerkt
erneut verwendet wird. Ein gültiger älterer Kalibrierstand bleibt lesbar.
Eine bewusst geänderte Hardware-Revision in einem ansonsten intakten Datensatz
setzt dagegen nur die Kalibrierung zurück; Einstellungen, Ereignisse und IDs
werden erhalten und in die neue Revision übernommen.

32 Ereignisse werden persistent gehalten. Voller Speicher überschreibt nichts:
ein weiterer Datensatz bleibt vorübergehend im RAM, die Erkennung pausiert und
ein persistentes `eventGap` warnt vor möglicherweise fehlenden Folgeereignissen.
Dieser zusätzliche RAM-Datensatz überlebt keinen Stromausfall. Diese Begrenzung
wird nicht als verlustfreie Langzeitaufzeichnung ausgegeben.

Das älteste Ereignis wird alle zwei Sekunden als ID-/Mengenpaket und Zeitpaket
wiederholt. Erst nach dauerhaftem Speichern in der App folgt `ACK`. Bestätigte
IDs werden nicht wieder gebucht; Undo erhält einen Deduplizierungsschlüssel.
Bei Speicherausfall oder widersprüchlicher ID sendet die App kein ACK.
10.000 App-Ereignisse sind die Obergrenze; dann stoppt der Import sichtbar.
Keine unbemerkte automatische Historienbereinigung.

Die bisherigen Hydrationsdaten behalten ihren Schlüssel und werden migriert.
Alte `source=bottle`-Einträge stammten ausschließlich vom Demo-Knopf; sie bleiben
als `demo` erhalten und zählen künftig nicht zum echten Fortschritt. Bereits
erworbene Erfolge bleiben erhalten. Neues Trinken und der zugehörige
Deduplizierungsschlüssel werden gemeinsam gespeichert. Refill-/Entnahmedaten
bleiben davon getrennt. LocalStorage ist weiterhin die vorhandene Speicherbasis;
gleichzeitige Änderungen in mehreren Tabs sind kein datenbankseitig serialisierter
Mehrbenutzerbetrieb. Für Messversuche nur einen schreibenden App-Tab verwenden.

## Zeit, Bewegung, Licht und Energie

`TIME` synchronisiert Unixsekunden, `ZONE` den aktuellen UTC-Versatz in Minuten.
64-Bit-Uptime wird aus überlaufsicheren `millis()`-Differenzen aufgebaut. Nach
Neustart ist die absolute Zeit unbekannt; Ereigniszeit 0 wird nie nachträglich
erfunden. Der Benutzer wählt dann einen tatsächlichen Zeitpunkt. Ruhezeiten
unterdrücken Erinnerungen ohne bekannte Uhrzeit. Sind Anfang und Ende identisch,
sind Ruhezeiten deaktiviert und relative Erinnerungen möglich.
Ein offline stattfindender Wechsel Sommer-/Winterzeit ist ohne Zeitzonenregeln
nicht automatisch bekannt; erneuter App-Abgleich aktualisiert den Versatz.

Der optionale MMA8451 liefert mg einschließlich Gravitation. Achse und Vorzeichen
der aufrechten Einbaulage sind konfigurierbar, standardmäßig ist die Achse nicht
festgelegt. Ohne diese Angabe bleibt die Lage unbekannt. Dynamik, Neigung,
horizontale und umgedrehte Lage sperren die reguläre Schätzung.
Ein fehlender Sensor blockiert das System nicht. Nach einem MMA-Ausfall ist für
erneute Initialisierung derzeit ein Neustart erforderlich.

Lichtprioritäten: Fehler > Kalibrierung > Ereignis/Zielbestätigung > Erinnerung
> manuelle Dauerfarbe. Prioritäten sind über `LightArbiter::priority` anpassbar.
Niedrigere Effekte werden verworfen, höhere unterbrechen; es gibt keine wachsende
Effektwarteschlange. Effekte laufen ohne `delay` und enden zeitlich. `LED OFF`
deaktiviert auch automatische Signale; `LED AUTO` aktiviert sie wieder.
`LED RGB` ist der ausdrücklich gewählte Dauerlichtmodus. Helligkeit wird in der
Ausgabe auf `LED_BRIGHTNESS_LIMIT` begrenzt. Das ist keine elektrische Stromgarantie.

Kein Sleep, OTA oder Batteriemesswert wird vorgetäuscht. `SAMPLE` und `RAW INTERVAL`
erlauben die spätere Messung von Reaktionszeit und Energiebedarf. IRQ, Wake-up,
Batterie-ADC, Ladeelektronik und sichere Stromgrenzen erfordern Hardwareinformationen.
