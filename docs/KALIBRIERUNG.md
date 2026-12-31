# RHEA kalibrieren

**Für die echte 600-ml-Flasche reicht der Reiter „Flasche“.** Du brauchst einen
Messbecher und Wasser. Die Systemdiagnose ist zum Testen da. Du musst die
Flasche nicht zweimal kalibrieren.

> **Beim Umstieg:** App und Firmware aktualisieren. Die bisherige Firmware
> erwartet beim Speichern noch 1.000 ml. Ein Web-Update allein reicht nicht.
> Die Flasche niemals überfüllen oder 1.000 ml angeben, wenn nur 600 ml hineinpassen.

## Flasche → Kalibrierung

1. **Flasche verbinden** wählen und warten, bis die Verbindung steht.
2. **Kalibrierung** öffnen. Bei **Flaschenvolumen (ml)** die 600 stehen lassen
   oder das tatsächliche Volumen in ganzen ml eintragen (1 bis 1.000 ml).
   Die App berechnet die Zwischenstände. Du musst keine Liste eingeben.
3. Flasche leeren, auf eine ebene Fläche stellen und **Kalibrierung starten**.
4. Bei jedem Schritt die Flasche aufrecht abstellen, loslassen und **Messpunkt
   erfassen** drücken. Erst weiterfüllen, wenn die nächste Menge erscheint.

| Schritt | Wasser dazugeben | Insgesamt in der Flasche |
| --- | ---: | ---: |
| 1 | nichts | 0 ml |
| 2 | 200 ml | 200 ml |
| 3 | 200 ml | 400 ml |
| 4 | 200 ml | 600 ml |

5. **Prüfen & speichern** drücken und die Bestätigung abwarten. Die Flasche
   speichert die Messpunkte dauerhaft. Leer und voll sind automatisch die
   Trocken- und Nassreferenz der Elektroden.
6. Zur Kontrolle eine andere bekannte Menge einfüllen, z. B. insgesamt
   300 ml. Ruhig abstellen und die Schätzung unter **Füllstand** vergleichen.
   Die Anzeige ist kein geeichter Messwert.

**Ein Fehler beim Befüllen?** Mit **… ml erneut erfassen** misst du den letzten
Punkt noch einmal. Stelle dafür genau die auf der Taste genannte Menge her.
Bei einem früheren Fehler **Abbrechen** und neu starten. Die bisher gespeicherte
Kalibrierung bleibt bis zum erfolgreichen Speichern erhalten.

## Systemdiagnose → Messlabor → Geführte Kalibrierung

Dieser Bereich ist für Administratoren sichtbar. Wähle vor dem Start in der
Systemübersicht den Modus und prüfe die Anzeige an der Kalibrierung:

- **Alles simulieren:** Zum Üben ohne Flasche. Volumen eintragen, starten und
  für jeden Punkt **Messpunkt erfassen** drücken. Der Simulator stellt die
  jeweilige Menge selbst ein. **Prüfen & speichern** speichert nur im Browser.
- **Alles live:** Echte Flasche verbinden. Die gleichen Mengen wie oben
  tatsächlich einfüllen, erfassen und speichern. Beide Ansichten verwenden
  denselben Live-Entwurf. Speichern ersetzt die Kalibrierung auf der Flasche.
- **Hybrid:** Wenn nur die Kalibrierung simuliert wird, die Sensoren aber live
  sind, braucht die App echte Rohdaten und die passende Wassermenge. Zum
  einfachen Ausprobieren stattdessen **Alles simulieren** wählen.

**Kalibrierung löschen** ist kein Schritt beim Neukalibrieren. Im Live-Modus
entfernt die bestätigte Löschung die gespeicherten Punkte und Referenzen auf
der Flasche. Bis zur nächsten Kalibrierung fehlt dann die Füllstandsschätzung.

## Wenn es nicht weitergeht

| Beobachtung | Was tun? |
| --- | --- |
| Start ist deaktiviert | Unter **Flasche** verbinden und die Geräteerkennung abwarten. Für einen Test ohne Gerät **Alles simulieren** wählen. |
| Messung läuft oder ist instabil | Flasche nicht halten oder bewegen. Die Firmware braucht 20 stabile Messungen in Folge. Nach 30 Sekunden ohne Erfolg denselben Punkt erneut erfassen. |
| Bluetooth getrennt | Mit derselben Flasche im selben Browser wieder verbinden. Ist der Entwurf noch vorhanden, zeigt die App den nächsten Schritt. Nach einem Neustart der Flasche neu beginnen. |
| Speichern scheitert | Firmwarestand, tatsächliche Gesamtmengen und Elektrodenanschlüsse prüfen. Leer und voll müssen für jede aktive Elektrode unterscheidbar sein. |
| **Sensor nach Einsetzen prüfen** erscheint | Nach einer Sensorunterbrechung aufrecht abstellen, eine plausible stabile Messung abwarten und dann bestätigen. Bei falschen Werten neu kalibrieren. |

**Beschleunigungssensor ausrichten** ist unabhängig vom Wasserstand. Nur wenn
die aufrechte Lage falsch erkannt wird, die Flasche aufrecht und ruhig halten
und **Ausrichtung erfassen & speichern** wählen. Die Füllstandspunkte bleiben erhalten.
