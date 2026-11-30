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
sind höchstens 39 ASCII-Byte; äußere Leerzeichen und abschließendes CR/LF werden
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
| `R,0,750,800,1` | Kanal, Filtered, Baseline, Touch; Differenz ist Baseline−Filtered |
| `V,400,100,0` | Geschätzte ml, Modellunsicherheit ml, veraltet (0/1) |
| `V UNKNOWN` | Kein darstellbarer letzter Füllstand |
| `Q ESTIMATED` | Qualität; weitere Werte: UNSTABLE, UNKNOWN, SENSOR_ERROR, CAL_REQUIRED |
| `POSE 0` | 0 unbekannt, 1 aufrecht, 2 geneigt, 3 horizontal, 4 umgedreht, 5 bewegt |
| `E,00000001,U,200` | Ereignis-ID als acht Hexzeichen; U=unsichere Entnahme, R=Nachfüllung; ml |
| `T,00000001,6B0E4E80` | Dieselbe ID und Unixsekunden als Hex; 00000000 bedeutet unbekannt |
| `CAL POINT 200` | Aufnahme des 200-ml-Punkts erfolgreich abgeschlossen |
| `CAL READY` / `CAL DRAFT` / `CAL CAPTURING` / `CAL REQUIRED` | Kalibrierstatus |
| `CAL POINTS 6` | Anzahl fertig erfasster Punkte |
| `ERR ...`, `WARN ...` | Explizite Fehler bzw. Warnungen |

Rohkanäle werden aus einem Snapshot einzeln im 15-ms-Raster gesendet, ohne
blockierende Paketpausen. Ein Snapshot enthält Frame-Marker und zwölf Kanäle.
Die tatsächlich erreichbare Framerate ist daher langsamer als ein angefordertes
100-ms-Intervall. Während einer laufenden Snapshotübertragung wird kein zweiter
Snapshot eingemischt. Status/Antworten haben Vorrang. Frühe Firmwarestände
liefern Rohkanäle ohne `F`; deren Firmware-Messzeit bleibt im CSV leer.

## Befehle

| Befehl | Wirkung / Bestätigung |
|---|---|
| `PING` | `PONG` |
| `STATUS`, `STATE`, `VOLUME` | Statusfolge, Maske bzw. letzter Füllstand/Qualität |
| `DIAG` | HEAP, MINHEAP, UPTIME, Layoutdiagnose und Status |
| `LED RGB r g b` | Je 0..255, manuelle Dauerfarbe; `OK LED RGB` |
| `LED BRIGHT n` | 0..255 intern, Ausgabe mit Helligkeitsdeckel; `OK LED BRIGHT` |
| `LED OFF`, `LED AUTO` | Alles aus / automatische Signale wieder aktiv; entsprechende OK-Antwort |
| `RAW ON`, `RAW OFF` | Diagnoseübertragung an/aus; entsprechende OK-Antwort |
| `RAW INTERVAL n` | 100..60000 ms; `OK RAW n` |
| `SAMPLE n` | Sensorintervall 50..1000 ms, nicht persistent; `OK SAMPLE` |
| `MODEL ANALOG`, `MODEL BINARY`, `MODEL COMBINED` | Experimentelles Modell, nicht persistent; `OK MODEL` |
| `CAL START` | Neuer RAM-Entwurf; `OK CAL START` |
| `CAL POINT n` | Gesamtfüllmenge 0..1000; `OK CAL POINT`, später `CAL POINT n` oder Fehler |
| `CAL STATUS` | Status und Anzahl fertig erfasster Punkte |
| `CAL SAVE` | Prüfen und persistent übernehmen; `OK CAL SAVE` oder Fehler |
| `CAL ABORT` | Entwurf verwerfen, altes Modell erhalten; `OK CAL ABORT` |
| `CAL RESET` | Aktive Kalibrierung löschen; `OK CAL RESET` |
| `CAL VERIFY` | Stabilen Sensorstand nach Unterbrechung bestätigen; `OK CAL VERIFY` |
| `TIME n` | Unixsekunden 2020..2099; `OK TIME` |
| `ZONE n` | UTC-Versatz −840..840 Minuten; `OK ZONE` |
| `GOAL n` | Benutzerziel 250..6000 ml; `OK GOAL` |
| `REMINDER n` | 0=aus, sonst bis 1440 Minuten; `OK REMINDER` |
| `QUIET start end` | Lokale Minuten 0..1439; gleicher Wert deaktiviert Ruhezeiten; `OK QUIET` |
| `PROGRESS day ml` | App-bestätigte Tagesmenge; day=lokale Tage seit Unixepoch; `OK PROGRESS` |
| `DRANK ml` | Explizite Benutzerbestätigung setzt relativen Erinnerungstimer zurück; `OK DRANK` |
| `SYNC` | Pufferanzahl und `OK SYNC`; unbestätigte Ereignisse werden ohnehin wiederholt |
| `ACK 00000001` | Genau acht Hexzeichen; dauerhaft gespeichertes Ereignis entfernen; `OK ACK` |

Punkte beginnen bei 0 und steigen bis 1000 ml. Der zuletzt erfasste Punkt kann
erneut aufgenommen werden. Ein Fehler oder Abbruch ersetzt nie die aktive
Kalibrierung. `CAL RESET` ist absichtlich kein automatisch ausgeführter App-Schritt.

## Zuverlässigkeit und Zugriff

16 Befehle und 64 kurze Ausgangsmeldungen sind maximal gepuffert. Überlauf führt
zu sichtbarer Fehlermeldung und erneutem Status. Messwert-Notifications sind kein
verlustfreies Archiv; langlebige Flaschenereignisse verwenden dagegen Wiederholung
und ACK. App-Befehle laufen seriell und erwarten die passende Antwort mit Timeout.
Gleichzeitige Steuerung durch weitere BLE-Clients wird nicht unterstützt.

Die bestehende ungebondete Prototypverbindung bleibt erhalten. Physisch nahe
Clients können den schreibbaren Dienst erreichen. Parserprüfung und Queuegrenzen
sind **keine Zugriffsauthentifizierung**. Ein vollständiges Pairing-/Bonding- und
Besitzkonzept einschließlich sicherem Rücksetzen muss vor einer Produktfreigabe
festgelegt und an Hardware getestet werden; es wurde keine ungetestete
„sichere“ Kopplung behauptet.
