# RHEA-Firmware

Seeed Studio XIAO ESP32-S3, Arduino, PlatformIO. Standardbuild:

```sh
pio run -d firmware
```

Der Standardbuild aktiviert den 16-LED-WS2812-Ring und den MMA8451-Treiber.
Der MMA8451 bleibt als Hardware optional; ohne angeschlossenen Sensor meldet die
Firmware `MMA ERROR`. Kein Upload wurde durchgeführt.

## Bestehende Verkabelung

- MPR121: 3,3 V, gemeinsame Masse, Adresse 0x5A (ADD an GND).
- SDA: D7/GPIO?, SCL: D8/GPIO?. IRQ weiterhin unbenutzt.
- WS2812-Ring: Dateneingang an XIAO D10, GRB, 800 kHz, 16 LEDs.
- Optionaler MMA8451: gleicher I2C-Bus, Adresse 0x1D, Bereich +/-2 g.
- USB-Serial: 115200 Baud; kein Warten auf einen geöffneten Monitor.

Die UUIDs und Touchtexte bleiben erhalten. CDC (16 µA), CDT (0,5 µs),
FFI (18 Samples), SFI (10 Samples) und ESI (8 ms) sind Versuchsparameter
in [config.h](include/config.h). Automatische Konfiguration und Nachregelung
sind aus. Eine Änderung dieser Parameter erfordert neue Referenzen und Volumenpunkte.
Alle 100 ms werden gefilterte ADC-Werte (keine pF) gelesen und über die letzten
fünf gültigen Auslesungen gemittelt. Touch-Bits lösen keine Füllstandsänderung aus; sie bleiben
Diagnosewerte und werden nach 400 ms entprellt. Eine Messung muss ebenfalls
mindestens 400 ms stabil sein. Ist der optionale MMA8451 vorhanden, wartet die
Schätzung nach dem Ende erkannter Bewegung weitere 1.500 ms. Ohne MMA8451 läuft
die kapazitive Sensorik unverändert weiter.

Bei `RAW ON` läuft zusätzlich eine gedrosselte Diagnose über Serial/BLE:
`MPR` meldet CDC, CDT-Code und OOR-Register (hex); `D` meldet Kanal, ADC,
Mittelwert und Baseline; `REF` die Luft-/Wasserreferenzen (−1 = fehlt).
`W` enthält den unbegrenzten und den auf 0…1 begrenzten Wasserindikator;
`NOREF` kennzeichnet fehlende oder nicht ausreichend getrennte Referenzen.
Das Volumen ergibt sich aus dem Vergleich mit den gemessenen Mehrkanalprofilen
der eingebauten Elektroden bei bekannten Volumina, nicht aus diesem Indikator allein.

Nach drei fehlgeschlagenen
Messzyklen wird der MPR121 neu initialisiert; weitere Wiederanläufe erfolgen
spätestens jede Sekunde. Nach einem Kommunikationsausfall bleibt der letzte
Füllstand nur als veraltet darstellbar. Nach Wiederherstellung ist eine
explizite Sensorprüfung oder Neukalibrierung erforderlich.

## Konfiguration

[config.h](include/config.h) enthält die vorhandene Hardwarebelegung, Featureflags,
Hardware-Revision, LED-Helligkeitsdeckel und die noch unbekannte MMA-Einbaurichtung.
`MOTION_UPRIGHT_AXIS=-1` bleibt absichtlich unbekannt, bis X/Y/Z und Vorzeichen
am realen Einbau geprüft sind. Bei aktiviertem MMA8451 kann die Ausrichtung in
der Web-App unter „Flasche → Beschleunigungssensor ausrichten“ unabhängig von
der Füllstandskalibrierung als dreiachsige Referenz erfasst und dauerhaft
gespeichert werden. Die Erfassung verwendet den Median der letzten Messwerte;
eine eindeutige Einzelachse ist nicht erforderlich. Eine Toleranz von ±25 mg
wird zusammen mit der Referenz gespeichert und unterdrückt Sensorrauschen bei
Lage- und Neigungserkennung. Ohne Referenz wird keine aufrechte Lage behauptet.
MMA-Ausfälle blockieren die kapazitive Sensorik und BLE nicht.

[ProcessingConfig](include/processing.h) enthält Filterfenster, Stabilitäts-,
Kalibrier- und Ereignisgrenzen, aktive Elektroden sowie optionale reale
Positionen. Laufzeitbefehle `SAMPLE`, `FILTER MEDIAN`, `FILTER AVERAGE`,
`DEBOUNCE` und `TOUCH` sind in der BLE-Protokolldokumentation beschrieben.
Trocken- und Nassreferenzen werden je Elektrode dauerhaft gespeichert.
`CAL DRY`/`CAL WET` erfassen Referenzen einzeln; der geführte Volumenablauf
übernimmt dafür automatisch die Messpunkte bei 0 und 1.000 ml. Höhe, Winkel und
Erfassungsbereich sind weiterhin unbekannt. Nach mechanischen/elektrischen
Änderungen Hardware-Revision erhöhen und neu kalibrieren.

Die Sensorverarbeitung wurde geändert und die Hardware-Revision auf 2 erhöht.
Vorhandene Ereignisse und Einstellungen bleiben bei der Migration erhalten;
alte Füllstandskalibrierungen werden absichtlich ungültig und müssen neu
aufgenommen werden.

## Nutzung und Diagnose

In der Web-App unter Flasche verbinden. Die Beschleunigungssensor-Ausrichtung
kann separat erfasst werden; sie verändert keine Füllstandskalibrierung.
Anschließend die geführte Füllstandskalibrierung und eine unabhängige Messreihe
durchführen. Die Diagnoseansicht
zeigt gefilterte Werte, Baselines, Differenzen, Schwankungen und Touch-Bits.
`DIAG` löst einen einmaligen Snapshot über das bestehende Rohdaten-BLE-Merkmal
aus; `RAW ON` startet eine fortlaufende Übertragung für den CSV-Export. Alle
Befehle und Pakete:
[BLE-Protokoll](../docs/PROTOCOL.md). Architektur und Einschränkungen:
[Technische Dokumentation](../docs/ARCHITECTURE.md).

Die Firmware schätzt Füllmengen aus empirischen Stützstellen. Eine Wasserentnahme
wird nicht automatisch als Trinken gebucht. Kleine Änderungen unterhalb der
Modellauflösung werden zurückgehalten. Kein Nachweis realer Messgenauigkeit.

## LED-Hardware

Vor Aktivierung Versorgung und Signalpegel am konkreten Ring prüfen. Den Ring
nicht vom XIAO-3V3-Pin versorgen. Geeignete externe Versorgung, gemeinsame Masse,
Pegelwandler sowie Widerstand/Kondensator nach Herstellerempfehlung verwenden.
Externe Versorgung nicht ungeprüft mit USB-VUSB zusammenschalten.
Der softwareseitige Helligkeitsdeckel ist keine garantierte Strombegrenzung.
`LED OFF` schaltet auch automatische Signale aus; `LED AUTO` aktiviert sie wieder.

Unter „Einstellungen → Flaschenlicht“ bzw. „Flasche → Licht & Erinnerungen“ gibt
es Aus, nur Trinkerinnerungen und Dauerlicht mit Trinkerinnerungen. Dauer- und
Erinnerungsprofil sind unabhängig; alle acht Muster sind für beide wählbar.
Erinnerungen ersetzen das Dauerlicht für fünf Sekunden. Ruhezeiten unterdrücken
alle Lichter; bei unbekannter Uhrzeit bleibt der Ring mit aktiven Ruhezeiten aus.
Die App synchronisiert die Uhr beim Verbinden. Eine einzelne Farbe wird über
das Muster „Einfarbig“ eingestellt.

Optionales Touch-Feedback zeigt bei einer neuen Berührung von Kanal 0–11 für
650 ms eine kanalspezifische Farbe und Ringposition. Gehaltene Kanäle blinken
nicht dauerhaft. Erinnerung, Ruhezeiten und Aus haben Vorrang. Feedback ist
standardmäßig deaktiviert. Alle Optionen werden in der Flasche gespeichert;
beim Update bleiben bisherige Kalibrierung, Ereignisse und Einstellungen erhalten.
Neue Funktionen benötigen ein USB-Firmwareupdate; ein Firebase-Deploy reicht
dafür nicht. Die App erkennt die Unterstützung über `LED CONFIG 1`.

## Teststatus

[Softwareprüfungen und noch erforderliche Hardwaretests](VALIDIERUNG.md).
Boarddefinition, Bootloader und Partitionierung bleiben unverändert. Batterie,
Sleep, mechanische Dock-Erkennung und sichere OTA-Updates sind weiterhin offen.
