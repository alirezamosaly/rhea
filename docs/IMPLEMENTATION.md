# Umsetzung des Entwicklungsplans

Historischer Ablauf vom 30.11.2026. Aktueller Anforderungsabgleich und Prüfstand:
[DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md).

## Ausgangslage am 30.11.2026

Ein Git-Repository mit statischen HTML/CSS/JS-Seiten und PlatformIO-Firmware.
Keine nativen Projekte, keine ausführbare Testsuite, kein npm-Manifest und kein
reproduzierbarer Build des eingecheckten Capacitor-Bundles. Die vorhandenen
Benutzeränderungen beschränken sich auf den hinzugefügten Entwicklungsplan.
Messwerte vor Änderungen stehen in [baseline.json](baseline.json).

Der unveränderte Firmwarebuild ist erfolgreich (Release, espressif32 6.12.0):
929593 Byte Flash, 44412 Byte statischer RAM. Laufzeit-RAM und physische Funktion
sind ohne angeschlossene Hardware nicht messbar. Die Website hat bislang keinen
Buildschritt; 5438028 Byte HTML und Assets einschließlich App sind vorhanden.

Bestehende Probleme: App kennt die bereits implementierte RAW-Characteristic
nicht; Rohdaten werden mit zwölf unmittelbar folgenden Notifications und
blockierenden Wartezeiten gesendet. Sensorfehler nach dem Start werden nicht
erkannt. Sämtliche Firmwarelogik liegt im Hauptprogramm. Firebase veröffentlicht
bisher das Projektverzeichnis einschließlich Firmwarequellen. Native BLE-Adapter
sind im Bundle vorhanden, ihre Abhängigkeiten und Buildanleitung fehlen.

## Reihenfolge

1. Reproduzierbare lokale Builds, gemeinsame Protokollkonstanten und Tests.
2. Hardwarezugriff, BLE-Transport und plattformunabhängige Auswertung trennen;
   UUIDs, Touchmeldungen, Pinbelegung, Autokonfiguration und Partitionen erhalten.
3. Zeitgesteuerte Rohmessungen, Qualitätsprüfung, Entprellung, Diagnoseexport.
4. Mehrpunktkalibrierung, persistente Übernahme, vorsichtige Volumenschätzung.
5. Wasserentnahme und Nachfüllung, persistenter begrenzter Ereignispuffer,
   Wiederholung bis Bestätigung und gerätebezogene Deduplizierung in der App.
6. Optionale Bewegungssensorik, LED-Prioritäten und autonome Erinnerungen.
7. App-Bedienung ergänzen, vorhandene Daten erhalten; nur Laufzeitdateien bauen.
8. Softwaretests, Firmwarebuilds und Ressourcenvergleich; Hardwaretests offen.

## Entscheidungsgrenzen

Keine physikalischen Elektrodenpositionen, Batterieverdrahtung oder Messgenauigkeit
werden erfunden. Schwellenwerte sind ausdrücklich experimentelle Startwerte.
Wasserentnahme ist kein Beweis für Trinken; die App verlangt eine Bestätigung.
Ohne Bewegungssensor ist die Lage unbekannt. Keine Veröffentlichung, kein Upload
auf Hardware, kein OTA, keine Änderung von Partitionierung oder Bootloader.

Die beigefügten Produktbilder sind bereits im Repository vorhanden und bleiben
erhalten. Der Entwicklungsplan verlangt ausdrücklich keinen grundlegenden
Designwechsel. Neue Bedienelemente verwenden die vorhandenen Gestaltungsmittel.
