# Zukunftsvorbereitung

## Rohdaten und Validierung

Die Charakteristik `baea0005-...341001` liefert MPR121-Rohpakete als
`R,<Kanal>,<Filtered>,<Baseline>,<Touched>`. Die Aufnahme wird über `RAW ON`,
`RAW OFF` und `RAW INTERVAL <100..60000>` gesteuert. Das Protokoll enthält keine
festen Kalibrierwerte oder Trinkgrenzwerte. Diese müssen aus realen Messreihen
bestimmt und konfigurierbar gehalten werden.

Die App ordnet empfangene Rohwerte einer benannten Messreihe, einer Geräte-ID,
einer bekannten Wassermenge und der Kennzeichnung `Trinkversuch` oder
`Ausgeschüttet` zu. Der CSV-Export enthält UTC-Empfangszeit, Gerät, Sitzung,
Wassermenge, Messart, Kanal, gefilterten Wert, Baseline und Touchzustand.
Eine reduzierte Wassermenge wird damit nicht automatisch als Trinkereignis
interpretiert.

## Dockingstation und Modulwechsel

Zusätzliche Hardware zur physischen Ein-/Ausbau-Erkennung ist noch erforderlich.
Ohne diese Meldung kann die Firmware nur das entfernte/fehlende I2C-Gerät
diagnostizieren. Nach einem Modulwechsel ist eine erneute MPR121-Prüfung,
I2C-Verbindungsprüfung und Kalibrierungsplausibilitätsprüfung vorzusehen.

## Energiezustände

Die bestehende Firmware verwendet noch keine Sleep-Zustände. Geeignete spätere
Zustände sind:

- `ACTIVE`: Sensor-, LED- und ggf. MMA8451-Abtastung aktiv
- `CONNECTED`: höhere BLE-Übertragungsrate bei aktiver App
- `IDLE`: reduzierte Sensorrate, Touchstatus bleibt erhalten
- `LIGHT_SLEEP`: später nach Hardwareprüfung für Wartezeiten
- `DEEP_SLEEP`: nur nach Prüfung von Wake-up, BLE-Neustart und Ereignispersistenz

Sensor- und BLE-Raten sowie LED-Helligkeit müssen getrennt konfigurierbar sein.
Deep Sleep darf erst aktiviert werden, wenn relevante Touch-/Beschleunigungs-
ereignisse persistent vorhalten werden können. Ohne Batteriemess-Hardware
bleibt Akkustandsüberwachung deaktiviert.

## OTA

OTA bleibt derzeit absichtlich unimplementiert. Die vorhandene Partitionierung
und der laufende Firmwarestand werden nicht verändert. Für spätere Updates sind
Signaturprüfung, Download-/Installationszustand, Versionsprüfung, Rollback und
eine stabile Geräte-ID vorzusehen.

## Geräteverwaltung

Die ESP32-eFuse-MAC wird als lesbare zwölfstellige Geräte-ID ausgegeben:
`ID <12 HEX-Zeichen>`. Die gleiche Geräte-ID soll Kalibrier-, Einstellungs-,
Rohdaten-, Sitzungs- und späteren Ereignissätze kennzeichnen. Die App besitzt
bereits eine Technologie für mehrere BLE-Geräteverbindungen, benötigt aber noch
eine Geräteauswahl- und lokale Zuordnungsschicht.
