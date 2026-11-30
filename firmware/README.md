# RHEA-Firmware

Seeed Studio XIAO ESP32-S3, Arduino, PlatformIO. Standardbuild:

```sh
pio run -d firmware
```

Die optionale Umgebung `all_features` kompiliert MMA8451 und WS2812 zur Prüfung.
Kein Upload wurde durchgeführt. Default: beide optionalen Komponenten aus.

## Bestehende Verkabelung

- MPR121: 3,3 V, gemeinsame Masse, Adresse 0x5A (ADD an GND).
- SDA: D4/GPIO5, SCL: D5/GPIO6. IRQ weiterhin unbenutzt.
- Optionaler WS2812: D1, GRB, 800 kHz, 24 LEDs; alternativ LED_COUNT=12.
- Optionaler MMA8451: gleicher I2C-Bus, Adresse 0x1D, Bereich +/-2 g.
- USB-Serial: 115200 Baud; kein Warten auf einen geöffneten Monitor.

Die MPR121-Autokonfiguration und bisherigen UUIDs/Touchtexte bleiben erhalten.
Sensorwerte werden nun alle 100 ms erfasst; Wiederherstellung eines ausgefallenen
MPR121 wird alle zwei Sekunden versucht. Letzter Füllstand bleibt bei Fehlern nur
als veraltet darstellbar. Nach Wiederherstellung ist eine explizite Sensorprüfung
oder Neukalibrierung erforderlich.

## Konfiguration

[config.h](include/config.h) enthält die vorhandene Hardwarebelegung, Featureflags,
Hardware-Revision, LED-Helligkeitsdeckel und die noch unbekannte MMA-Einbaurichtung.
`MOTION_UPRIGHT_AXIS=-1` bleibt absichtlich unbekannt, bis X/Y/Z und Vorzeichen
am realen Einbau geprüft sind. Ohne diese Information wird keine aufrechte Lage
behauptet. MMA-Ausfälle blockieren die kapazitive Sensorik und BLE nicht.

[ProcessingConfig](include/processing.h) enthält experimentelle Filter-,
Stabilitäts-, Kalibrier- und Ereignisgrenzen, aktive Elektroden sowie optionale
reale Positionen. Höhe, Winkel und Erfassungsbereich sind derzeit nicht bekannt.
Nach mechanischen/elektrischen Änderungen Hardware-Revision erhöhen und neu
kalibrieren. Für Builds ohne binäre/kombinierte Vergleichsmodelle kann
`-DRHEA_EXPERIMENTAL_MODELS=0` gesetzt werden.

## Nutzung und Diagnose

In der Web-App unter Flasche verbinden. Zuerst STATUS/PING, dann die geführte
Kalibrierung und eine unabhängige Messreihe durchführen. Alle Befehle und Pakete:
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

## Teststatus

[Softwareprüfungen und noch erforderliche Hardwaretests](VALIDIERUNG.md).
Boarddefinition, Bootloader und Partitionierung bleiben unverändert. Batterie,
Sleep, mechanische Dock-Erkennung und sichere OTA-Updates sind weiterhin offen.
