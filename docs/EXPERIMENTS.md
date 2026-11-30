# Experimentelle Validierung

Es liegen in diesem Auftrag keine realen Sensoraufnahmen vor. Simulationswerte
prüfen Software, belegen aber weder Genauigkeit noch reale BLE-Funktion.

## Ablauf

1. Elektroden, Leitungsführung, Flasche/Modul und Versorgung dokumentieren.
   Hardware-Revision, aktive Kanäle und bekannte Positionen festhalten.
2. Flasche vollständig leeren, aufrecht und ruhig abstellen, nicht berühren.
   Unter **Einblicke** verbinden und Firmwarestatus prüfen.
3. Kalibrierung starten. Standardpunkte sind Gesamtmengen 0/200/400/600/800/1000 ml.
   Bei nachgewiesener Trennbarkeit feinere Stützstellen wählen.
4. Pro Punkt die Gesamtmenge bereitstellen und bestätigen. Die Firmware verlangt
   20 stabile Zyklen. Bei Fehler letzten Punkt wiederholen oder abbrechen.
5. Erst nach vollständigem Durchlauf prüfen und speichern.
6. Anschließend eine **unabhängige** Messreihe anlegen. Name, tatsächliche Menge,
   Versuchsart und gegebenenfalls manuell geprüfte aufrechte Lage setzen.
7. Aufzeichnung starten, ausreichend lange stabile Plateaus aufnehmen, stoppen,
   CSV exportieren. Metadaten gelten für eine Aufnahme; für geänderte Füllmenge
   oder Versuchsumgebung die Aufnahme neu starten. Vorhandene Werte werden dabei
   nicht gelöscht. Maximal 12.000 Kanalwerte, danach sichtbarer Aufnahmestopp.

CSV enthält Empfangszeit, Geräte-ID, Sitzung, Firmware-Messzeit, bekannte Menge,
Versuchsart, Kanal, Filtered/Baseline/Differenz/Touch, letzten geschätzten Füllstand,
Qualität, Veraltet-Markierung, Lage, Bestätigung der Lage, Modell, Kalibrier- und
Systemstatus sowie zuletzt empfangene Beschleunigung. Die letzten Schätz- und
Beschleunigungswerte müssen nicht exakt aus demselben Zyklus wie der Rohframe
stammen. Für die erste Auswertung deshalb stabile Plateaus verwenden.
Das CSV ist eine Aufzeichnung im Arbeitsspeicher; vor Schließen der App exportieren.

## Auswertung

```sh
python scripts/analyze-measurements.py eigene-validierung.csv
```

Das Werkzeug zählt vollständige Frames mit zwölf verschiedenen Kanälen. Für
mittleren/maximalen absoluten Fehler verwendet es ausschließlich als `validation`
markierte, aktuelle `ESTIMATED`-Messungen außerhalb der Kalibrierung, mit bekannter
Wassermenge und bestätigter aufrechter Lage. Kalibrier-, unvollständige, veraltete
und lageunsichere Datensätze werden ausgeschlossen. Zusätzlich werden Streuungen
der Kanal-Differenzen innerhalb gleicher Sitzungen und Füllmengen ausgegeben.
Ohne geeignete Daten bleiben Kennzahlen `null`; es werden keine Messungen erfunden.

## Erforderliche Reihen

| Versuch | Zu prüfen |
|---|---|
| Wiederholte vollständige Befüllung/Entleerung | Hysterese, Trennbarkeit, reproduzierbare Stützstellen |
| Unabhängige Zwischenfüllstände | Abweichung, maximale Abweichung, erreichbare Auflösung |
| Lange konstante Füllstände | Baseline-Drift, Fehlklassifikation als leer |
| Einzelne Berührung, Handnähe, Feuchtigkeit | Störfestigkeit, falsche Entnahmen |
| Neigen, Trinken, Schütteln, Abstellen | Ruhezeiten, Lageachsen, Ereignisauflösung |
| Ausschütten und Verschütten | Entnahme erkennen, keine automatische Trinkbehauptung |
| Kleine und schnell folgende Schlucke | Kumulierung und Doppelbuchungen |
| Modul aus-/einsetzen | Kontaktfehler, Sensorprüfung, Neukalibrierungsbedarf |
| BLE-Abbruch, App-Neustart, Geräte-Neustart | Wiederholung, ACK, IDs, unbekannte Zeiten |
| Volle Puffer und Stromausfall | Warnungen, Grenzen der Rekonstruktion |
| Verschiedene Energieversorgungen | Sensorverhalten, LED-Strom, Brownout, Verbrauch |

Erst anhand dieser Daten Touch=Wasser-Hypothese, endgültiges Modell, Sensorlayout,
Filtergrenzen, Intervall, Unsicherheit und Messauflösung festlegen. Beschleunigung
allein kann tatsächliches Trinken nicht zweifelsfrei bestätigen.
