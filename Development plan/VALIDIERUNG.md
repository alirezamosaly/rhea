# Validierung

Der aktuelle, nachvollziehbare Prüfstand und die Ressourcenwerte stehen im
[Abschlussbericht](../docs/IMPLEMENTATION_REPORT.md).

Automatisiert geprüft werden:

- Filter, einzelne Störimpulse und instabile Sensorwerte;
- leere/volle Flasche, 200 ml, Interpolation und nichtlineare Stützstellen;
- fehlende, beschädigte und ununterscheidbare Kalibrierung;
- Baseline-Drift, Bewegung, unbekannte Lage und Sensorunterbrechung;
- Ereignisschwellen, kumulierte kleine Änderungen, Entnahme und Nachfüllung;
- Ruhezeiten, fehlende Uhrzeit, Ziele und Zeitgeberüberlauf;
- LED-Prioritäten und Ablaufzeiten;
- NVS-Neustart mit Kalibrierung, voller Puffer, ACK-Wiederholung, Schreibfehler,
  beschädigte Datensätze und gerätespezifische Zuordnung;
- tatsächlicher Runtime-Befehlsablauf mit simulierten Treibern einschließlich
  vollständiger Kalibrierung, Abbruch, Offline-Ereignissen und Sensorwiederkehr;
- App-Parser, Bestätigungen, BLE-Abbruch/Wiederverbindung, Rohdatenabonnements,
  Datenmigration, Deduplizierung, CSV und ausgeschlossene Testdaten;
- Auswertung unabhängiger Validierungsdaten mit explizit synthetischen Testdateien.

Die Tests verwenden dieselben Auswertungs- und Runtime-Implementierungen wie die
Firmware. `Preferences`, I2C/Bewegung und BLE werden im Hosttest simuliert.
Zusätzlich wurde die App mit einem simulierten Web-Bluetooth-Gerät im Browser
bedient. Das ist keine reale BLE-Hardwareprüfung.

Nicht durchgeführt: Upload, reale BLE-Verbindung, physische Kalibrierung,
Messauflösung/Wiederholgenauigkeit, Modulwechsel, LED-Strommessung, tatsächliche
MMA-Achsenprüfung, Batteriemessung oder Sleep-Tests. Erfolgreiches Kompilieren
ist kein Funktionsnachweis der Hardware. Der notwendige Versuchsplan steht in
[EXPERIMENTS.md](../docs/EXPERIMENTS.md).
