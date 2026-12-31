# BLE-Protokoll 1.1

Maßgeblich ist [protocol.json](../shared/protocol.json). `npm run generate`
erzeugt die kleinen C++-/JS-Bindings; `npm run check` erkennt veraltete Kopien.
Die ursprünglichen UUIDs und Touchtexte bleiben erhalten. Prototypname:
`RHEA Touch`; kompatible Kennung `RHEA TEST V3`, zusätzliche Versionszeile `PROTO 1.1`.

| UUID | Eigenschaften | Inhalt |
|---|---|---|
| `baea0001-4f67-4f64-9b8d-773e7c341001` | Service | RHEA |
| `baea0002-4f67-4f64-9b8d-773e7c341001` | Read, Notify | Status, Ereignisse, Antworten |
| `baea0003-4f67-4f64-9b8d-773e7c341001` | Write with response | Befehle |
| `baea0004-4f67-4f64-9b8d-773e7c341001` | Read, Notify | `A,x,y,z` in mg |
| `baea0005-4f67-4f64-9b8d-773e7c341001` | Read, Notify | Frame und Rohkanäle |

Notifications sind druckbares ASCII, höchstens 20 Byte, ohne Zeilenende. Befehle
sind höchstens 64 ASCII-Byte; äußere Leerzeichen und abschließendes CR/LF werden
entfernt, eingebettete Zeilenenden/Nullbytes werden abgelehnt. Numerische Werte
werden vor der Übernahme vollständig geparst und geprüft.
Ein erfolgreicher GATT-Write allein bestätigt keine Befehlsausführung.

## Nachrichten

| Format / Beispiel | Bedeutung |
|---|---|
| `0 touched`, `11 released` | Bisherige ungefilterte Touchwechsel |
| `STATE 0x003` | Zwölf Bit; Bits 0 und 1 aktiv |
| `ID AABBCCDDEEFF` | Stabile, aus eFuse abgeleitete Geräte-ID |
| `F,00001000` | Beginn einer Rohaufnahme; Firmware-`millis()` in Hex |
| `D,0,50,3` | Kanal, Differenz (Baseline−Filtered), Schwankungsbereich des Elektrodenwerts |
| `R,0,750,800,1` | Kanal, median-/mittelwertgefiltertes MPR121-Filtered, Baseline, Touch |
| `V,400,100,0` | Geschätzte ml, Modellunsicherheit ml, veraltet (0/1) |
| `V UNKNOWN` | Kein darstellbarer letzter Füllstand |
| `Q ESTIMATED` | Qualität; weitere Werte: UNSTABLE, UNKNOWN, SENSOR_ERROR, CAL_REQUIRED |
| `POSE 0` | 0 unbekannt, 1 aufrecht, 2 geneigt, 3 horizontal, 4 umgedreht, 5 bewegt |
| `MOTION UNSET` / `MOTION X 630` / `MOTION READY` | Keine Referenz gespeichert bzw. Beschleunigungsreferenz in mg; drei Achsenwerte und gespeicherte Toleranz ±25 mg, Abschlussmarker |
| `E,00000001,U,200` | Ereignis-ID als acht Hexzeichen; U=unsichere Entnahme, R=Nachfüllung; ml |
| `T,00000001,6B0E4E80` | Dieselbe ID und Unixsekunden als Hex; 00000000 bedeutet unbekannt |
| `CAL POINT 200` | Aufnahme des 200-ml-Punkts erfolgreich abgeschlossen |
| `CAL READY` / `CAL DRAFT` / `CAL CAPTURING` / `CAL REQUIRED` | Kalibrierstatus |
| `CAL FULL 600` | Gespeichertes Flaschenvolumen in ml (nur bei geführter Kalibrierung ohne aktiven Entwurf) |
| `CAL POINTS 4` | Anzahl fertig erfasster Punkte |
| `ERR ...`, `WARN ...` | Explizite Fehler bzw. Warnungen |

Rohkanäle werden aus einem Snapshot im 15-ms-Raster gesendet: Frame-Marker `F`,
danach je Elektrode ein `D`- und das kompatible `R`-Paket. Ein Snapshot enthält
damit 25 Notifications und läuft währenddessen nicht mit der angeforderten
Aufnahmefrequenz. Während einer laufenden Übertragung wird kein zweiter Snapshot
eingemischt. Status/Antworten haben Vorrang. `DIAG` löst einen einmaligen
Snapshot über das vorhandene Rohdaten-Merkmal aus; `RAW ON` startet wiederholte
Snapshots. Die Web-Diagnose fügt `D`-Daten zu den `R`-Zeilen der CSV hinzu.
Ältere Firmwarestände liefern Rohkanäle ohne `F`/`D`; deren Firmware-Messzeit
bleibt im CSV leer und die Schwankungsspalte bleibt leer.

## Befehle

| Befehl | Wirkung / Bestätigung |
|---|---|
| `PING` | `PONG` |
| `STATUS`, `STATE`, `VOLUME` | Statusfolge, Maske bzw. letzter Füllstand/Qualität |
| `DIAG` | HEAP, MINHEAP, UPTIME, Layoutdiagnose, Status und einmaliger Sensor-Snapshot |
| `LED RGB r g b` | Je 0..255, manuelle Dauerfarbe; `OK LED RGB` |
| `LED BRIGHT n` | 0..255 intern, Ausgabe mit Helligkeitsdeckel; `OK LED BRIGHT` |
| `LED OFF`, `LED AUTO` | Alles aus / automatische Signale wieder aktiv; entsprechende OK-Antwort |
| `LED MODE OFF`, `LED MODE REMINDERS`, `LED MODE CONTINUOUS` | Aus / nur Erinnerungen / Dauerlicht mit Erinnerungsüberlagerung; `OK LED MODE` |
| `LED TOUCH 0`, `LED TOUCH 1` | Sensor-Feedback deaktivieren / aktivieren; `OK LED TOUCH` |
| `LED BASE muster rgb rgb2 helligkeit tempo richtung fortschritt` | Dauerlicht-Profil speichern, ohne den Lichtbetrieb zu ändern; `OK LED BASE` |
| `LED REMIND muster rgb rgb2 helligkeit tempo richtung fortschritt` | Unabhängiges Erinnerungsprofil speichern; `OK LED REMIND` |
| `RAW ON`, `RAW OFF` | Diagnoseübertragung an/aus; entsprechende OK-Antwort |
| `RAW INTERVAL n` | 100..60000 ms; `OK RAW n` |
| `SAMPLE n` | Sensorintervall 50..1000 ms (Standard 50); `OK SAMPLE` |
| `FILTER MEDIAN n` | Ungerade Fenstergröße 1..9 (Standard 5); `OK FILTER MEDIAN` |
| `FILTER AVERAGE n` | Gleitendes Mittel 1..10 (Standard 10); `OK FILTER AVERAGE` |
| `DEBOUNCE n` | Zustandsdauer 100..1000 ms (Standard 400); `OK DEBOUNCE` |
| `TOUCH n release` | MPR121-Touch-Schwelle 1..255, Release 0..255 und ≤ Touch; `OK TOUCH` |
| `MODEL ANALOG` | Gefilterte Elektrodenwerte als Füllstandsmodell; `OK MODEL` |
| `MODEL BINARY`, `MODEL COMBINED` | Abgelehnt (`ERR MODEL TOUCH`); Touch bleibt Diagnose |
| `CAL DRY`, `CAL WET` | 20 stabile Messungen der separaten Trocken-/Nassreferenz erfassen |
| `CAL START` | Neuer RAM-Entwurf; `OK CAL START` |
| `CAL POINT n` | Gesamtfüllmenge 0..1000; `OK CAL POINT`, später `CAL POINT n` oder Fehler |
| `CAL STATUS` | Status und Anzahl fertig erfasster Punkte |
| `CAL SAVE` | Prüfen und persistent übernehmen; `OK CAL SAVE` oder Fehler |
| `CAL ABORT` | Entwurf verwerfen, altes Modell erhalten; `OK CAL ABORT` |
| `CAL RESET` | Aktive Kalibrierung löschen; `OK CAL RESET` |
| `CAL VERIFY` | Stabilen Sensorstand nach Unterbrechung bestätigen; `OK CAL VERIFY` |
| `MOTION ALIGN x y z` | Aktuelle Beschleunigung als dreiachsige Referenz speichern; Rauschtoleranz ±25 mg, MMA8451 muss aktiv sein; `OK MOTION` |
| `TIME n` | Unixsekunden 2020..2099; `OK TIME` |
| `ZONE n` | UTC-Versatz −840..840 Minuten; `OK ZONE` |
| `GOAL n` | Benutzerziel 250..6000 ml; `OK GOAL` |
| `REMINDER n` | 0=aus, sonst bis 1440 Minuten; `OK REMINDER` |
| `QUIET start end` | Lokale Minuten 0..1439; gleicher Wert deaktiviert Ruhezeiten; `OK QUIET` |
| `PROGRESS day ml` | App-bestätigte Tagesmenge; day=lokale Tage seit Unixepoch; `OK PROGRESS` |
| `DRANK ml` | Explizite Benutzerbestätigung setzt relativen Erinnerungstimer zurück; `OK DRANK` |
| `SYNC` | Pufferanzahl und `OK SYNC`; unbestätigte Ereignisse werden ohnehin wiederholt |
| `ACK 00000001` | Genau acht Hexzeichen; dauerhaft gespeichertes Ereignis entfernen; `OK ACK` |

`CAL DRY` und `CAL WET` melden nach erfolgreicher Aufnahme `CAL DRY READY` bzw.
`CAL WET READY`; währenddessen folgt jeweils eine Bestätigung `OK CAL DRY/WET`.
Die Schwellen starten bei Touch=12/Release=6; Laufzeitänderungen gelten bis zum Neustart.
Filter-, Abtast-, Debounce- und Touch-Schwellenänderungen sind ebenfalls nicht persistent.
Geführte Punkte beginnen bei 0 und steigen streng bis zum Flaschenvolumen.
Der letzte Punkt definiert „voll“ (Standard 600 ml, Protokollgrenze 1000 ml).
Der erste und der letzte Punkt dienen zugleich als persistente Trocken-/Nassreferenz
je Elektrode. `CAL DRY`/`CAL WET` erfassen diese Referenzen auch unabhängig.
Fertigmeldungen sind `CAL DRY READY` und `CAL WET READY`. Der zuletzt erfasste
Volumenpunkt kann erneut aufgenommen werden. Ein Fehler oder Abbruch ersetzt nie
die aktive Kalibrierung. `CAL RESET` löscht beide Kalibrierungen und ist
absichtlich kein automatisch ausgeführter App-Schritt.

## Lichtprofile und Prioritäten

`STATUS` meldet `LED CONFIG 1` für die neuen Lichtfunktionen. Ältere Firmware
wird von der App nicht mit neuen Lichtbefehlen beschrieben. Der Lichtbetrieb wird
als `LED MODE OFF`, `LED MODE REMINDERS` oder `LED MODE CONTINUOUS` gemeldet;
`LED TOUCH 0/1` enthält den gespeicherten Feedbackschalter.

Beide Profile kommen in je zwei Paketen mit höchstens 20 ASCII-Bytes:
`LX B 5 30 100 1 0` (Profil, Musterindex, Helligkeit, Tempo, Richtung, Fortschritt)
und `LC B 60866e 00aaff` (Primär- und Sekundärfarbe). `B` steht für Dauerlicht,
`R` für Erinnerung. Die Musterindizes 0–7 entsprechen `SOLID`, `RAINBOW`,
`COLOR_WAVE`, `BREATHING`, `COMET`, `STATIC_GRADIENT`, `AURORA`, `PROGRESS`.
Farben sind sechsstellige Hexwerte ohne `#`; Helligkeit 0–255 (Hardwaredeckel 64),
Tempo 1–255, Richtung 0/1 und Fortschritt 0–100. Alle Muster sind für beide
Profile verfügbar. Der bisherige Befehl `LED FX` bleibt als manuelles Dauerlicht
ohne automatische Erinnerungen kompatibel.

Aus und Ruhezeiten haben Vorrang. Bei aktiven Ruhezeiten und unbekannter Uhrzeit
bleibt der Ring aus; gleiche Start-/Endzeit deaktiviert diese Sperre. Eine
Trinkerinnerung verwendet ihr eigenes Profil für fünf Sekunden und kehrt danach
zum Dauerlicht bzw. zum ausgeschalteten Ring zurück. Sie hat Vorrang vor
Touch-Feedback. Sensor-, Kalibrier- und Füllstandsereignisse erzeugen keine
zusätzlichen Lichtsignale im Erinnerungsbetrieb; ihre BLE-Meldungen bleiben aktiv.
Die bestehenden Bedingungen des Erinnerungstimers (gültige Kalibrierung, nicht
leer, Tagesziel noch nicht erreicht) bleiben erhalten.

Bei aktiviertem Feedback erzeugt jede neue Berührung von Kanal 0–11 einen
650-ms-Impuls in eigener Farbe und zugeordneter Ringposition; gleichzeitig
berührte Kanäle können gleichzeitig angezeigt werden. Gehaltene Sensoren lösen
keine endlosen Impulse aus. Feedback ist eine separate Option, auch im Modus
„nur Erinnerungen“; `OFF` und Ruhezeiten unterdrücken es ebenfalls.

Einstellungen, Profile und Feedback werden auf der Flasche gespeichert. Das
Speicherformat v2 übernimmt beide bisherigen v1-Layouts einschließlich
Kalibrierung, Ereignispuffer, IDs und Tagesfortschritt. Neue Optionen bekommen
Standardwerte (Feedback aus, Erinnerungsprofil blaues Atmen).

## Transport und Zugriff

16 Befehle und 64 kurze Ausgangsmeldungen sind maximal gepuffert. Der Status wird
auf Anfrage mit `STATUS` gesendet. Bei einem Ausgangsüberlauf verwirft die Firmware
die veraltete Ausgabewarteschlange, meldet `ERR EVENT OVERFLOW` und sendet einen
frischen Status. Messwert-Notifications sind kein verlustfreies Archiv; langlebige
Flaschenereignisse verwenden dagegen Wiederholung und ACK. App-Befehle laufen
seriell und erwarten die passende Antwort mit Timeout. Gleichzeitige Steuerung
durch weitere BLE-Clients wird nicht unterstützt.

Die bestehende ungebondete Prototypverbindung bleibt erhalten. Physisch nahe
Clients können den schreibbaren Dienst erreichen. Parserprüfung und Queuegrenzen
sind **keine Zugriffsauthentifizierung**. Ein vollständiges Pairing-/Bonding- und
Besitzkonzept einschließlich sicherem Rücksetzen muss vor einer Produktfreigabe
festgelegt und an Hardware getestet werden; es wurde keine ungetestete
„sichere“ Kopplung behauptet.
